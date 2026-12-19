"""Local FactoryMind simulator API. The latest complete frame lives in RAM."""
from datetime import datetime, timezone
from typing import Literal
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, model_validator

from contextlib import asynccontextmanager
from .inference import Engine, Inputs, FEATURES, LOG

from . import maintenance
from .analytics import router as analytics_router

engine = Engine()

@asynccontextmanager
async def lifespan(app: FastAPI):
    maintenance.init()
    engine.load()
    yield

app = FastAPI(title="FactoryMind AI", version="8.10", lifespan=lifespan,
              description="Simulated telemetry and current-state model inference.")
app.include_router(maintenance.router)
app.include_router(analytics_router)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):51(7[3-9]|8[0-9])",
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    max_age=600,
)

class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)

class Reading(Payload):
    name: str = Field(pattern=r"^CNC-0[1-6]$")
    rpm: int = Field(ge=0)
    torque: float = Field(ge=0)
    wear: int = Field(ge=0)
    air: float = Field(gt=0)
    process: float = Field(gt=0)
    status: Literal["Inspect", "Running", "Idle", "Maintenance"]
    high: bool

    @model_validator(mode="after")
    def check_state(self):
        if (self.rpm == 0) != (self.status in ("Idle","Maintenance")):
            raise ValueError("Stopped status must match zero RPM")
        if self.status in ("Idle","Maintenance") and (self.torque or self.high):
            raise ValueError("Stopped simulator must have zero torque and no high load")
        if self.status == "Running" and self.torque >= 60:
            raise ValueError("Simulator expects Inspect at 60 Nm")
        if self.status == "Inspect" and self.torque < 56:
            raise ValueError("Simulator clears inspection below 56 Nm")
        return self

class Frame(Payload):
    seconds: int = Field(ge=0)
    paused: bool
    machines: list[Reading] = Field(min_length=6, max_length=6)

    @model_validator(mode="after")
    def unique_names(self):
        if len({m.name for m in self.machines}) != 6:
            raise ValueError("Each CNC must appear once")
        return self

app.state.latest = None

@app.get("/api/health")
async def health():
    return {"service":"FactoryMind AI","status":"ok","source":"simulation","ml_connected":engine.pipeline is not None}

@app.post("/api/telemetry")
async def receive(frame: Frame):
    summary = {
        "received_at":datetime.now(timezone.utc).isoformat(),
        "source":"simulation","seconds":frame.seconds,"paused":frame.paused,
        "count":len(frame.machines),
        "running":sum(m.rpm > 0 for m in frame.machines),
        "idle":sum(m.status=="Idle" for m in frame.machines),
        "maintenance":[m.name for m in frame.machines if m.status=="Maintenance"],
        "alerts":[m.name for m in frame.machines if m.status == "Inspect"],
    }
    app.state.latest = {**summary,"machines":frame.machines}
    return summary

def latest():
    if app.state.latest is None:
        raise HTTPException(404,"Waiting for the FactoryMind dashboard. Open the Vite app first.")
    return app.state.latest

@app.get("/api/machines")
async def machines(response: Response):
    response.headers["Cache-Control"]="no-store"
    return latest()

@app.get("/api/machines/{name}")
async def machine(name: str, response: Response):
    response.headers["Cache-Control"]="no-store"
    frame=latest()
    for m in frame["machines"]:
        if m.name == name.upper():
            return {"source":"simulation","seconds":frame["seconds"],"received_at":frame["received_at"],
                    "paused":frame["paused"],"machine":m}
    raise HTTPException(404,"Unknown machine")

@app.get("/api/model")
def model_info():
    return {"ready":engine.pipeline is not None, "error":engine.error,
            "file":"best_model.joblib","expected_features":FEATURES,
            "classes":[0,1] if engine.pipeline is not None else None}

@app.post("/api/predict")
def predict(inputs: Inputs, sample_time:int|None=None):
    if engine.pipeline is None:
        raise HTTPException(503, "Model unavailable. Check /api/model and backend logs.")
    try:
        result=engine.predict(inputs)
        if sample_time is not None:
            maintenance.record([dict(result,name="Manual")],"Manual",sample_time)
        return result
    except Exception:
        LOG.exception("Prediction failed")
        raise HTTPException(500, "Prediction failed. Check the backend terminal.") from None

class NamedSample(Payload):
    name: str = Field(pattern=r"^CNC-0[1-6]$")
    inputs: Inputs

class Batch(Payload):
    source: Literal["Auto","On demand"]|None=None
    seconds: int = Field(ge=0)
    samples: list[NamedSample] = Field(min_length=1,max_length=6)

    @model_validator(mode="after")
    def unique(self):
        if len({s.name for s in self.samples}) != len(self.samples):
            raise ValueError("Duplicate CNC name")
        return self

@app.post("/api/predict/batch")
def batch(request: Batch):
    """One pipeline call per method for the whole active fleet."""
    if engine.pipeline is None:
        raise HTTPException(503,"Model unavailable. Check /api/model.")
    if request.source is not None:
        held=maintenance.servicing()
        if any(s.name in held for s in request.samples):
            raise HTTPException(409,"Machine under maintenance. Wait for simulation sync.")
    try:
        import pandas as pd
        import math
        # Build the entire batch in the same column order as single-sample inference.
        rows=pd.DataFrame([s.inputs.values_in_order() for s in request.samples], columns=FEATURES)
        with engine.lock:
            labels=engine.pipeline.predict(rows)
            scores=engine.pipeline.predict_proba(rows)[:,1]
        results=[]
        for item,label,score in zip(request.samples,labels,scores,strict=True):
            if label not in (0,1) or not math.isfinite(score) or not 0<=score<=1:
                raise ValueError("Invalid model output")
            results.append({"name":item.name,"prediction":int(label),"class_1_score":float(score),
                            "inputs":item.inputs.model_dump()})
        if request.source is not None:
            maintenance.record(results,request.source,request.seconds)
        return {"seconds":request.seconds,"scope":"current_snapshot","results":results}
    except HTTPException:
        raise
    except Exception:
        LOG.exception("Batch classification failed")
        raise HTTPException(500,"Check model pipeline and backend logs.") from None
