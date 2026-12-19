"""Run from the project root after starting the local API, using python -m backend.verify_model."""
import json
from math import isclose
from urllib.request import Request, urlopen
from pathlib import Path
import joblib
import pandas as pd

def check():
    model=joblib.load(Path(__file__).resolve().parents[1]/"models"/"best_model.joblib")
    for grade in ["L","M","H"]:
        for rpm,torque in [(1474,41.7),(1355,66.8)]:
            raw={"product_type":grade,"air":299.5,"process":313.7,"rpm":rpm,"torque":torque,"wear":84}
            df=pd.DataFrame([{"Torque [Nm]":torque,"Rotational speed [rpm]":rpm,
                "Air temperature [K]":299.5,"Type":grade,"Tool wear [min]":84,
                "Process temperature [K]":313.7}])[list(model.feature_names_in_)]
            req=Request("http://127.0.0.1:8000/api/predict",data=json.dumps(raw).encode(),
                        headers={"Content-Type":"application/json"})
            with urlopen(req,timeout=30) as res:
                reply=json.load(res)
            score=float(model.predict_proba(df)[0,list(model.classes_).index(1)])
            if int(model.predict(df)[0])!=reply["prediction"] or not isclose(score,reply["class_1_score"],abs_tol=1e-10):
                raise RuntimeError(f"API mismatch for {grade} at {rpm} rpm")
            print(f"PASS {grade} {rpm} rpm | class {reply['prediction']} | class 1 score {score:.4f}")
    print("6/6 checks passed. Local pipeline matches FastAPI.")

if __name__=="__main__":
    check()
