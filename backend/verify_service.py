"""Offline checks for the 8.7.1 service integration. Uses a disposable database."""
from tempfile import TemporaryDirectory
from pathlib import Path
from fastapi import HTTPException
from . import maintenance as m
from .main import Reading

def verify():
    def test(value,label):
        if not value:
            raise RuntimeError(label)
        print("PASS",label)
    m.init()
    name="CNC-04"
    with m.db(True) as c:
        c.execute("INSERT INTO tickets(name,created,state,reason,completed) VALUES(?,?,'Completed','AI inspection',?)",(name,m.now(),m.now()))
    m.init()
    test(m.tickets()[0]["wear_after"] is None,"Legacy ticket preserved without a wear reset")
    key=m.create(m.New(name=name))["id"]
    test(name not in m.servicing(),"Pending stays online")
    m.change(key,m.Change(state="In Progress",revision=0,wear=153))
    test(m.servicing()=={name} and m.tickets()[0]["wear_at_start"]==153,"Service start recorded")
    s=dict(name=name,rpm=0,torque=0.0,status="Maintenance",air=302.0,process=310.0,wear=153,high=False)
    test(Reading(**s).rpm==0,"Maintenance telemetry accepted")
    try:
        Reading(**dict(s,rpm=1350))
    except ValueError:
        test(True,"Running spindle rejected while servicing")
    else:
        raise RuntimeError("Expected validation error")
    try:
        m.record([dict(name=name,prediction=1,class_1_score=.88,inputs={})],"Auto",5)
    except HTTPException as e:
        test(e.status_code==409,"Stale automatic result blocked")
    else:
        raise RuntimeError("Unexpected saved prediction")
    m.change(key,m.Change(state="Completed",revision=1,wear=153,outcome="Inspection only"))
    test(not m.servicing() and m.tickets()[0]["wear_after"]==153,"Inspection retains wear")
    key=m.create(m.New(name=name))["id"]
    m.change(key,m.Change(state="In Progress",revision=0,wear=154))
    m.change(key,m.Change(state="Completed",revision=1,wear=154,outcome="Tool replaced"))
    m.init()
    test(m.tickets()[0]["wear_after"]==0 and len(m.tickets())==3,"Replacement resets wear and keeps past tickets")
    print("8/8 service checks passed. Temporary database only.")

if __name__=="__main__":
    with TemporaryDirectory() as folder:
        m.DB=Path(folder)/"test.sqlite3"
        verify()
