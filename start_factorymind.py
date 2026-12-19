"""Local demo launcher. Build only on source changes and keep the usual browser origin."""
from pathlib import Path
import json
import shutil
import socket
import subprocess
import sys
import time
import webbrowser
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
UI = ROOT / "frontend"
URL = "http://localhost:5173/"
STAMP = UI / "dist" / ".fm-build-89"

def sources():
    items = [p for p in UI.iterdir() if p.is_file() and p.suffix in {".ts",".js",".json",".html",".mts",".mjs"}]
    for folder in ("src","public"):
        items.extend(p for p in (UI/folder).rglob("*") if p.is_file())
    return json.dumps([(str(p.relative_to(UI)),p.stat().st_size,p.stat().st_mtime_ns) for p in sorted(items)])

def build():
    key = sources()
    if (UI/"dist/index.html").is_file() and STAMP.exists() and STAMP.read_text()==key:
        print("Using saved frontend build.")
        return
    print("Preparing frontend. First launch or source change only.",flush=True)
    npm = shutil.which("npm.cmd" if sys.platform=="win32" else "npm")
    if not npm:
        raise RuntimeError("npm was not found. Check your Node installation.")
    subprocess.run([npm,"run","build"],cwd=UI,check=True)
    STAMP.write_text(key)

def online(url):
    try:
        with urlopen(url,timeout=.4) as r:
            return r.status==200
    except OSError:
        return False

def main():
    node = shutil.which("node")
    vite = UI / "node_modules/vite/bin/vite.js"
    if not node or not vite.exists():
        raise RuntimeError("Node or frontend dependencies missing. Use the existing project folder.")
    for host,port in [("localhost",5173),("127.0.0.1",5173),("127.0.0.1",8000)]:
        try:
            with socket.create_connection((host,port),timeout=.4):
                raise RuntimeError(f"Port {port} is busy. Stop the previous local servers first.")
        except OSError:
            pass
    build()
    children=[]
    try:
        start=time.monotonic()
        children.append(subprocess.Popen([sys.executable,"-m","uvicorn","backend.main:app",
                                         "--host","127.0.0.1","--port","8000","--no-access-log"],cwd=ROOT))
        children.append(subprocess.Popen([node,str(vite),"preview","--host","localhost",
                                         "--port","5173","--strictPort"],cwd=UI))
        print("Keep this window open. Press Ctrl+C to stop both servers.",flush=True)
        opened=ready=False
        while True:
            if any(p.poll() is not None for p in children):
                raise RuntimeError("Server stopped. Read the error above.")
            if not opened and online(URL):
                opened=True
                print(f"Frontend served after {time.monotonic()-start:.2f}s. {URL}",flush=True)
                webbrowser.open(URL)
            if not ready and online("http://127.0.0.1:8000/api/health"):
                ready=True
                print(f"API responded after {time.monotonic()-start:.2f}s.",flush=True)
            time.sleep(1 if ready and opened else .25)
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
            try:
                child.wait(timeout=4)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()

if __name__=="__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Stopped.")
    except (OSError,RuntimeError,subprocess.CalledProcessError) as error:
        print(error)
        sys.exit(1)
