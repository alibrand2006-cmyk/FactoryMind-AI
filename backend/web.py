"""Single-origin deployment entrypoint. Register API routes before the web UI."""
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi import HTTPException
from .main import app, engine

@app.get("/ready", include_in_schema=False)
def ready():
    if engine.pipeline is None:
        raise HTTPException(503, "Model unavailable")
    return {"ready": True}

ui = Path(__file__).resolve().parents[1] / "frontend" / "dist"
app.mount("/", StaticFiles(directory=ui, html=True), name="dashboard")
