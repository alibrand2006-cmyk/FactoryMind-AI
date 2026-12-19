"""Compare the running batch endpoint to the original single-sample endpoint."""
import json
import math
from urllib.request import Request, urlopen

def send(path,body):
    req=Request("http://127.0.0.1:8000/api/predict"+path,
                data=json.dumps(body).encode(),headers={"Content-Type":"application/json"})
    with urlopen(req,timeout=30) as res:
        return json.load(res)

def main():
    samples=[]
    for product in "LMH":
        for rpm,torque in [(1474,41.7),(1355,66.8)]:
            samples.append({"name":f"CNC-{len(samples)+1:02d}",
                            "inputs":dict(product_type=product,air=299.5,process=313.7,rpm=rpm,torque=torque,wear=84)})
    batch=send("/batch",{"seconds":1,"samples":samples})
    for item,row in zip(samples,batch["results"],strict=True):
        single=send("",item["inputs"])
        if (item["name"]!=row["name"] or item["inputs"]!=row["inputs"]
            or single["prediction"]!=row["prediction"]
            or not math.isclose(single["class_1_score"],row["class_1_score"],abs_tol=1e-9)):
            raise RuntimeError(f"Mismatch for {item['name']}")
        print(f"PASS {item['name']} {item['inputs']['product_type']} | class {row['prediction']} | {row['class_1_score']:.2%}")
    print("6/6 checks passed. Batch predictions match single predictions.")

if __name__=="__main__":
    main()
