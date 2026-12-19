"""Local API integration test. Never connects to the running dashboard server."""
import json
import math
import socket
import statistics
import threading
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.request import Request, build_opener, ProxyHandler

import uvicorn
from . import maintenance
from .main import app, engine

def expect(ok, message):
    if not ok:
        raise RuntimeError(message)

def verify(port):
    client=build_opener(ProxyHandler({}))
    def api(path,body=None,status=200):
        req=Request(f'http://127.0.0.1:{port}/api/'+path,
                    data=json.dumps(body).encode() if body is not None else None,
                    headers={'Content-Type':'application/json'})
        try:
            with client.open(req,timeout=40) as r:
                code,result=r.status,json.load(r)
        except HTTPError as exc:
            with exc:
                code,result=exc.code,json.load(exc)
        expect(code==status,f'{path} expected {status}, got {code}: {str(result)[:220]}')
        return result
    model=api('model')
    expect(api('health')['ml_connected'] and model['ready'] and model['classes']==[0,1],str(model))
    print('PASS API and local model ready')
    api('machines',status=404)
    names=[f'CNC-{i:02d}' for i in range(1,7)]
    fleet=[dict(name=n,rpm=1450,air=300.0,process=310.0,torque=41.0,wear=84,
                high=False,status='Running') for n in names]
    fleet[3].update(status='Inspect',torque=60.0)
    fleet[5].update(status='Idle',rpm=0,torque=0.0)
    frame=dict(machines=fleet,seconds=12,paused=False)
    result=api('telemetry',frame)
    expect(result['running']==5 and result['idle']==1 and result['alerts']==['CNC-04'],'Telemetry counts')
    expect(api('machines/CNC-04')['machine']==fleet[3],'Sensor mismatch')
    api('telemetry',dict(frame,machines=[fleet[0]]*6),422)
    api('telemetry',dict(frame,machines=fleet[:5]+[dict(fleet[-1],rpm=1)]),422)
    expect(api('machines')['machines']==fleet,'Invalid telemetry changed state')
    print('PASS six-machine telemetry, idle state and invalid frame rejection')
    import pandas as pd
    samples=[]
    for grade in 'LMH':
        for speed,torque in [(1474,41.7),(1355,66.8)]:
            raw=dict(product_type=grade,air=299.5,process=313.7,rpm=speed,torque=torque,wear=84)
            samples.append(dict(name=names[len(samples)],inputs=raw))
    body=dict(seconds=15,samples=samples)
    results=api('predict/batch',body)['results']
    for sample,row in zip(samples,results,strict=True):
        raw=sample['inputs']
        one=api('predict',raw)
        original={'Type':raw['product_type'],'Air temperature [K]':raw['air'],
                  'Process temperature [K]':raw['process'],'Rotational speed [rpm]':raw['rpm'],
                  'Torque [Nm]':raw['torque'],'Tool wear [min]':raw['wear']}
        df=pd.DataFrame([original])[list(engine.pipeline.feature_names_in_)]
        label=int(engine.pipeline.predict(df)[0])
        score=float(engine.pipeline.predict_proba(df)[0,1])
        expect(row['name']==sample['name'],'Batch order')
        for reply in (one,row):
            expect(reply['inputs']==raw and reply['prediction']==label and
                   math.isclose(reply['class_1_score'],score,rel_tol=1e-9,abs_tol=1e-10),'Model parity '+sample['name'])
        print(f"PASS {row['name']} {raw['product_type']} direct / single / batch | class {label} | {score:.2%}")
    api('predict',dict(raw,rpm=0),422)
    api('predict',dict(raw,product_type='X'),422)
    api('predict/batch',dict(body,samples=[samples[0]]*2),422)
    expect(not api('history')['items'],'Validation-only requests logged')
    print('PASS invalid inputs and duplicate rejection')
    # Select two samples by the real model response, never force model output.
    positive=next((s for s,r in zip(samples,results) if r['prediction']==1),None)
    clear=next((s for s,r in zip(samples,results) if r['prediction']==0),None)
    expect(positive and clear,'Expected both classes among the six reference inputs. Check selected model.')
    api('predict?sample_time=20',positive['inputs'])
    expect(not api('maintenance') and api('analytics')['totals']['checks']==0,'Manual test leaked into fleet')
    def send(s,t,status=200):
        return api('predict/batch',dict(seconds=t,source='Auto',samples=[dict(s,name='CNC-04')]),status)
    send(positive,25)
    send(positive,30)
    tickets=api('maintenance')
    expect(len(tickets)==1 and tickets[0]['state']=='Pending' and tickets[0]['name']=='CNC-04','Duplicate tickets')
    path='maintenance/'+str(tickets[0]['id'])
    api(path,dict(state='In Progress',revision=0,wear=84))
    send(positive,35,409)
    api(path,dict(state='Completed',revision=0,wear=84),409)
    api(path,dict(state='Completed',revision=1,wear=84,outcome='Tool replaced'))
    expect(api('maintenance')[0]['wear_after']==0,'Tool replacement')
    send(positive,40)
    expect(len(api('maintenance'))==1,'Persistent alert reopened')
    send(clear,45)
    send(positive,50)
    expect(len(api('maintenance'))==2,'Missing new episode')
    print('PASS auto-ticket, deduplication, service blocking, revision conflict, replacement and re-arm')
    for w in ['1h','24h','7d','30d']:
        totals=api('analytics?window='+w)['totals']
        expect(totals==dict(checks=5,positive=4,pending=1,working=0,closed=1,replaced=1),str(totals))
    expect(api('analytics?machine=CNC-02')['totals']['checks']==0,'Machine filter')
    expect(len(api('history?name=CNC-04')['items'])==5,'History accounting')
    api('analytics?window=bad',status=422)
    print('PASS analytics windows, machine filtering and saved history')
    timings=[]
    for _ in range(10):
        start=time.perf_counter()
        api('predict/batch',body)
        timings.append((time.perf_counter()-start)*1000)
    print(f'INFO 10 warm six-sample HTTP batches | median {statistics.median(timings):.1f} ms | max {max(timings):.1f} ms')
    if max(timings)>=5000:
        print('WARNING A batch reached the 5-second auto-check interval.')

def main():
    with TemporaryDirectory(prefix='fm810-') as tmp, socket.socket() as sock:
        maintenance.DB=Path(tmp)/'temporary.sqlite3'
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
        server=uvicorn.Server(uvicorn.Config(app,host='127.0.0.1',port=port,access_log=False,log_level='warning'))
        worker=threading.Thread(target=server.run,kwargs={'sockets':[sock]},daemon=True)
        begin=time.perf_counter()
        worker.start()
        try:
            while not server.started:
                expect(worker.is_alive() and time.perf_counter()-begin<120,'Temporary API startup failed')
                time.sleep(.05)
            print(f'INFO Test server startup including model load {time.perf_counter()-begin:.2f}s')
            verify(port)
        finally:
            server.should_exit=True
            worker.join(15)
            expect(not worker.is_alive(),'Test server shutdown timeout')
    print('PASS temporary API stopped and test database removed')

if __name__=='__main__':
    main()
