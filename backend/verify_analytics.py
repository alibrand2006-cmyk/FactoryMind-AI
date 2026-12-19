from tempfile import TemporaryDirectory
from datetime import datetime,timezone,timedelta
from pathlib import Path
from . import maintenance as m
from .analytics import summarize

def check(ok,label):
    if not ok:
        raise AssertionError(label)
    print('PASS',label)

def verify():
    m.init()
    end=datetime.now(timezone.utc).replace(microsecond=0)
    def report(w='1h',name=None):
        return summarize(w,name,end)
    check(all(b['mean'] is None for b in report()['trend']),'Empty history is not zero risk')
    with m.db(True) as c:
        for name,age,score,source in [
          ('CNC-01',20,.1,'Auto'),('CNC-04',30,.8,'Auto'),('CNC-04',0,.9,'On demand'),
          ('Manual',0,1,'Manual'),('CNC-04',3601,.4,'Auto'),('CNC-01',3600,0,'Auto')]:
            stamp=(end-timedelta(seconds=age)).isoformat()
            c.execute("INSERT INTO predictions(created,seconds,name,source,inputs,prediction,class_1_score) VALUES(?,0,?,?,'{}',?,?)",
                      (stamp,name,source,int(score>=.5),score))
        c.execute("INSERT INTO tickets(name,created,reason,state,completed) VALUES('CNC-04',?,'AI','Completed',?)",(end.isoformat(),end.isoformat()))
        c.execute("INSERT INTO service_log VALUES(1,83,'Tool replaced',0)")
        c.execute("INSERT INTO tickets(name,created,reason) VALUES('CNC-01',?,'Manual')",((end-timedelta(days=4)).isoformat(),))
    r=report()
    check(r['totals']['checks']==4 and r['totals']['positive']==2,'Time boundaries and manual exclusion')
    check(r['trend'][0]['mean']==0 and abs(r['trend'][-1]['mean']-.6)<1e-8,'Weighted mean and genuine zero')
    check(r['totals']['closed']==1 and r['totals']['replaced']==1,'Tool replacement counted once')
    check(r['totals']['pending']==1,'Older open work still visible')
    check(report('1h','CNC-04')['totals']['checks']==2,'CNC filter')
    check(report('1h','CNC-06')['machines'][0]['peak'] is None,'Unscored machine')
    check(all(report(w)['totals']['checks']==5 for w in ('24h','7d','30d')),'Longer windows')
    print('8/8 analytics checks passed. Temporary database only.')

if __name__=='__main__':
    with TemporaryDirectory() as folder:
        m.DB=Path(folder)/'test.sqlite3'
        verify()
