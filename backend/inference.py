"""Score a snapshot with the project's locally trained, trusted pipeline."""
from pathlib import Path
from typing import Literal
from threading import Lock
import logging
import math

from pydantic import BaseModel, ConfigDict, Field

ROOT = Path(__file__).resolve().parents[1]
FEATURES = ["Type", "Air temperature [K]", "Process temperature [K]",
            "Rotational speed [rpm]", "Torque [Nm]", "Tool wear [min]"]
LOG = logging.getLogger("uvicorn.error")

class Inputs(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    product_type: Literal["L","M","H"]
    air: float = Field(gt=0)
    process: float = Field(gt=0)
    rpm: int = Field(gt=0, description="Idle machines are excluded")
    torque: float = Field(ge=0)
    wear: int = Field(ge=0)

    def values_in_order(self):
        return [self.product_type,self.air,self.process,self.rpm,self.torque,self.wear]

    def frame(self):
        import pandas as pd
        return pd.DataFrame([self.values_in_order()],columns=FEATURES)

class Engine:
    def __init__(self):
        self.pipeline = None
        self.error = None
        self.lock = Lock()

    def load(self):
        self.pipeline = None
        self.error = None
        try:
            import joblib
            # Never load a model supplied by an HTTP request.
            pipeline = joblib.load(ROOT / "models" / "best_model.joblib")
            if list(pipeline.feature_names_in_) != FEATURES:
                raise ValueError("Expected the six original input columns including Type")
            if list(pipeline.classes_) != [0,1]:
                raise ValueError("Expected binary classes [0, 1]")
            # Exercise all three product types in one batch before serving requests.
            import pandas as pd
            probe = pd.DataFrame([[product,300.0,310.0,1450,42.0,80] for product in "LMH"],
                                 columns=FEATURES)
            labels = pipeline.predict(probe)
            probabilities = pipeline.predict_proba(probe)
            if len(labels) != 3 or probabilities.shape != (3,2):
                raise ValueError("Incomplete model warm-up")
            for label, score in zip(labels, probabilities[:,1]):
                if label not in (0,1) or not math.isfinite(score) or not 0 <= score <= 1:
                    raise ValueError("Invalid model output")
            self.pipeline = pipeline
            LOG.info("FactoryMind model ready. Six inputs and three product types checked.")
        except Exception as exc:
            self.error = f"{type(exc).__name__}: {str(exc)[:250]}"
            LOG.exception("Model unavailable. Telemetry still works.")

    @staticmethod
    def _run(model, inputs):
        row = inputs.frame()
        label = int(model.predict(row)[0])
        score = float(model.predict_proba(row)[0,1])
        if label not in (0,1) or not math.isfinite(score) or not 0 <= score <= 1:
            raise ValueError("Invalid prediction")
        return {"prediction":label,"class_1_score":score,"inputs":inputs.model_dump(),
                "model":"best_model.joblib","scope":"current_snapshot"}

    def predict(self, inputs):
        with self.lock:
            return self._run(self.pipeline,inputs)
