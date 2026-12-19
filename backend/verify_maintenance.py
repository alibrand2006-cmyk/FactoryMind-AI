"""Run in a separate terminal with python -m backend.verify_maintenance."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from fastapi import HTTPException
from . import maintenance as m

def check(value, title):
    if not value:
        raise RuntimeError(title)
    print("PASS",title)

def verify():
    m.init()
    def add(label=1,name="CNC-01",source="Auto"):
        m.record([dict(name=name,inputs=dict(product_type="M",rpm=1355,torque=66.8,wear=84,air=299.5,process=313.7),
                       prediction=label,class_1_score=.75 if label else .04)],source,10)
    add(1,"Manual","Manual")
    check(not m.tickets(),"manual sample creates no ticket")
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda _:add(),range(28)))
    check(len(m.tickets())==1,"28 repeated alerts create one ticket")
    row=m.tickets()[0]
    key=row["id"]
    try:
        m.create(m.New(name="CNC-01"))
    except HTTPException as e:
        check(e.status_code==409,"duplicate manual ticket rejected")
    else:
        raise RuntimeError("Duplicate ticket accepted")
    m.change(key,m.Change(state="In Progress",revision=0,due="2027-01-01T12:00:00+05:00",notes="Checked"))
    check(m.tickets()[0]["due"]=="2027-01-01T07:00:00+00:00","local date converted to UTC")
    try:
        m.change(key,m.Change(state="Completed",revision=0))
    except HTTPException as e:
        check(e.status_code==409,"stale edits rejected")
    else:
        raise RuntimeError("Stale update accepted")
    m.change(key,m.Change(state="Completed",revision=1,notes="Resolved"))
    add()
    check(len(m.tickets())==1 and m.tickets()[0]["state"]=="Completed","persistent signal does not reopen")
    add(0);add()
    check(len(m.tickets())==2,"new failure after clear creates another ticket")
    m.init()
    check(m.tickets()[1]["notes"]=="Resolved","saved records survive initialization")
    page=m.history("CNC-01",None)
    next_page=m.history("CNC-01",page["items"][-1]["id"])
    check(page["more"] and len(page["items"])==25 and len(next_page["items"])==6,"machine history and pagination")
    print("9/9 checks passed. Temporary database only.")

if __name__=="__main__":
    with TemporaryDirectory() as folder:
        m.DB=Path(folder)/"test.sqlite3"
        verify()
