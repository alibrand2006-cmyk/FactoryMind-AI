"""Run from the project root. No dependency installs or requests to the live API."""
import json
import os
import shutil
import struct
import subprocess
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parent
UI=ROOT/'frontend'

def assets():
    models=UI/'public/models'
    for part in ('fm894/wide','fm894/aisle','fm833/rotor',*('fm893/'+n for n in
                 ['mill','base','feed','upper','lower','wrist','jaw','part'])):
        path=models/(part+'.glb')
        with path.open('rb') as f:
            magic,v,size,n,kind=struct.unpack('<4sIII4s',f.read(20))
            if (magic,v,size,kind)!=(b'glTF',2,path.stat().st_size,b'JSON'):
                raise ValueError('Unexpected GLB header '+part)
            scene=json.loads(f.read(n))
        if not scene.get('meshes') or not scene.get('scenes'):
            raise ValueError('Missing geometry '+part)
        if part.startswith('fm894/'):
            prim=[p for m in scene['meshes'] for p in m['primitives']]
            tris=sum(scene['accessors'][p['indices']]['count']//3 for p in prim)
            print(f'{part} | {tris} hall triangles | {len(prim)} primitives')
    for image in ['overview','aisle']:
        data=(models/'fm893'/(image+'.jpg')).read_bytes()
        if not (data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')):
            raise ValueError('Incomplete floor texture '+image)
    print('PASS 11 GLB headers and mesh records, 2 JPEG signatures')

def main():
    report=ROOT/('FactoryMind_810_'+datetime.now().strftime('%Y%m%d_%H%M%S_%f')+'.txt')
    node=shutil.which('node')
    npm=shutil.which('npm.cmd' if os.name=='nt' else 'npm')
    def run(cmd,cwd=ROOT,timeout=240):
        if not cmd[0]:
            raise RuntimeError('Missing Node.js or npm. Check PATH.')
        env=dict(os.environ,PYTHONIOENCODING='utf-8',PYTHONUNBUFFERED='1',NO_COLOR='1')
        p=subprocess.run(cmd,cwd=cwd,env=env,timeout=timeout,stdout=subprocess.PIPE,
                         stderr=subprocess.STDOUT,encoding='utf-8',errors='replace')
        log(p.stdout.rstrip())
        if p.returncode:
            raise RuntimeError(f'Exit code {p.returncode} from {Path(cmd[0]).name}')
    def frontend_build():
        if not (UI/'package.json').is_file() or not (UI/'node_modules/vite').is_dir():
            raise RuntimeError('Missing existing frontend project or node_modules/vite')
        with TemporaryDirectory(prefix='fm810-ui-') as temp:
            dest=Path(temp)/'build'
            run([npm,'run','build','--','--outDir',str(dest)],UI,600)
            if not (dest/'index.html').is_file() or not (dest/'models/fm894/wide.glb').is_file():
                raise RuntimeError('Build output missing index.html or 3D assets')
    def sim(file):
        if not node:
            raise RuntimeError('Node not found')
        major=int(subprocess.check_output([node,'-p','process.versions.node.split(".")[0]'],text=True))
        flags=['--experimental-strip-types'] if major in (22,23) else []
        run([node,*flags,file],UI)
    steps=[
        ('3D assets',assets),
        ('Maintenance records',lambda:run([sys.executable,'-m','backend.verify_maintenance'])),
        ('Machine service',lambda:run([sys.executable,'-m','backend.verify_service'])),
        ('Analytics',lambda:run([sys.executable,'-m','backend.verify_analytics'])),
        ('Simulation service',lambda:sim('verify-service.mjs')),
        ('Simulation, robot and frame logic',lambda:sim('verify-final.mjs')),
        ('Local model and isolated HTTP workflow',lambda:run([sys.executable,'-m','backend.verify_final'])),
        ('Frontend production build',frontend_build)]
    failed=[]
    with report.open('x',encoding='utf-8') as f:
        def log(text):
            print(text,flush=True)
            print(text,file=f,flush=True)
        log('FactoryMind AI 8.10 | '+datetime.now().isoformat(timespec='seconds'))
        log('Temporary databases only. This test does not measure browser GPU performance.')
        for i,(title,task) in enumerate(steps,1):
            log(f'\n[{i}/{len(steps)}] {title}')
            start=time.perf_counter()
            try:
                task()
            except Exception:
                failed.append(title)
                log('FAIL '+title+'\n'+traceback.format_exc())
            else:
                log(f'PASS {title} ({time.perf_counter()-start:.1f} s)')
        log(f'\nRESULT {len(steps)-len(failed)}/{len(steps)} groups passed')
        if failed:
            log('FAILED | '+' | '.join(failed))
        log('Report saved in the project folder: '+report.name)
    return int(bool(failed))

if __name__=='__main__':
    sys.exit(main())
