"""Local SQLite store for simulation results and maintenance tickets."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
import json
import sqlite3

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

import os
DB=Path(os.environ.get("FACTORYMIND_DB", Path(__file__).resolve().parents[1] / "data" / "factorymind_87.sqlite3"))
router=APIRouter(prefix="/api")
def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

@contextmanager
def db(write=False):
    with closing(sqlite3.connect(DB,timeout=8)) as c:
        c.row_factory=sqlite3.Row
        c.execute("PRAGMA foreign_keys=ON")
        with c:
            if write:
                c.execute("BEGIN IMMEDIATE")
            yield c

def init():
    DB.parent.mkdir(parents=True,exist_ok=True)
    with db() as c:
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript("""
          CREATE TABLE IF NOT EXISTS service_log(
            ticket INTEGER PRIMARY KEY REFERENCES tickets(id),
            wear_at_start INTEGER NOT NULL, outcome TEXT, wear_after INTEGER);
          CREATE TABLE IF NOT EXISTS predictions(
            id INTEGER PRIMARY KEY, created TEXT NOT NULL, seconds INTEGER NOT NULL,
            name TEXT NOT NULL, source TEXT NOT NULL, inputs TEXT NOT NULL,
            prediction INTEGER NOT NULL, class_1_score REAL NOT NULL);
          CREATE INDEX IF NOT EXISTS by_machine ON predictions(name,id DESC);
          CREATE TABLE IF NOT EXISTS tickets(
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, created TEXT NOT NULL, reason TEXT NOT NULL,
            state TEXT NOT NULL DEFAULT 'Pending', due TEXT, notes TEXT NOT NULL DEFAULT '',
            started TEXT, completed TEXT, revision INTEGER NOT NULL DEFAULT 0,
            trigger_id INTEGER REFERENCES predictions(id));
          CREATE UNIQUE INDEX IF NOT EXISTS one_open ON tickets(name) WHERE state!='Completed';
        """)

def record(rows,source,seconds):
    stamp=now()
    with db(True) as c:
        for row in rows:
            name=row['name']
            if source!='Manual' and c.execute("SELECT 1 FROM tickets WHERE name=? AND state='In Progress'",(name,)).fetchone():
                raise HTTPException(409,"Maintenance started. Retry with the current running fleet.")
            prior=c.execute("SELECT prediction FROM predictions WHERE name=? ORDER BY id DESC LIMIT 1",(name,)).fetchone()
            key=c.execute("""INSERT INTO predictions(created,seconds,name,source,inputs,prediction,class_1_score)
              VALUES(?,?,?,?,?,?,?)""",(stamp,seconds,name,source,json.dumps(row['inputs']),row['prediction'],row['class_1_score'])).lastrowid
            # A continuous positive episode must not recreate a just-completed ticket.
            if source!='Manual' and row['prediction']==1 and (not prior or prior[0]==0):
                c.execute("""INSERT INTO tickets(name,created,reason,trigger_id)
                  SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM tickets WHERE name=? AND state!='Completed')""",
                  (name,stamp,"AI inspection",key,name))

@router.get("/history")
def history(name:str|None=Query(None,pattern=r"^(Manual|CNC-0[1-6])$"),before:int|None=Query(None,gt=0)):
    sql="SELECT * FROM predictions WHERE 1=1"
    args=[]
    if name:
        sql+=" AND name=?"
        args.append(name)
    if before:
        sql+=" AND id<?"
        args.append(before)
    with db() as c:
        results=c.execute(sql+" ORDER BY id DESC LIMIT 26",args).fetchall()
    return {"items":[dict(dict(r),inputs=json.loads(r["inputs"])) for r in results[:25]],"more":len(results)>25}

class Work(BaseModel):
    model_config=ConfigDict(extra="forbid",strict=True)
    notes:str=Field(default="",max_length=800)
    due:str|None=None

    def scheduled(self):
        if self.due is None:
            return None
        try:
            when=datetime.fromisoformat(self.due)
            if when.tzinfo is None:
                raise ValueError()
            return when.astimezone(timezone.utc).isoformat(timespec="seconds")
        except (ValueError,OverflowError):
            raise HTTPException(422,"Schedule must include a time zone.") from None

class New(Work):
    name:str=Field(pattern=r"^CNC-0[1-6]$")

class Change(Work):
    state:Literal["Pending","In Progress","Completed"]
    revision:int=Field(ge=0)
    wear:int|None=Field(default=None,ge=0)
    outcome:Literal["Inspection only","Tool replaced"]="Inspection only"

@router.get("/maintenance")
def tickets():
    with db() as c:
        return [dict(r) for r in c.execute("""SELECT t.*,p.class_1_score AS score,
            s.wear_at_start,s.outcome,s.wear_after FROM tickets t
          LEFT JOIN service_log s ON s.ticket=t.id
          LEFT JOIN predictions p ON p.id=t.trigger_id
          ORDER BY t.state='Completed',t.due IS NULL,t.due,t.id DESC""")]

@router.post("/maintenance",status_code=201)
def create(body:New):
    try:
        with db(True) as c:
            key=c.execute("INSERT INTO tickets(name,created,reason,due,notes) VALUES(?,?,?,?,?)",
                          (body.name,now(),"Manual inspection",body.scheduled(),body.notes.strip())).lastrowid
            return {"id":key}
    except sqlite3.IntegrityError:
        raise HTTPException(409,"This machine already has an open ticket.") from None

@router.post("/maintenance/{ticket}")
def change(ticket:int,body:Change):
    paths={"Pending":{"Pending","In Progress"},"In Progress":{"In Progress","Completed"},"Completed":set()}
    with db(True) as c:
        old=c.execute("SELECT * FROM tickets WHERE id=?",(ticket,)).fetchone()
        if not old:
            raise HTTPException(404,"Unknown ticket.")
        if old["revision"]!=body.revision:
            raise HTTPException(409,"Ticket changed. Close and reopen the editor.")
        if body.state not in paths[old["state"]]:
            raise HTTPException(409,"Invalid maintenance status change.")
        if body.outcome=="Tool replaced" and body.state!="Completed":
            raise HTTPException(422,"Record a replacement only on completion.")
        if body.state in ("In Progress","Completed") and body.wear is not None:
            c.execute("INSERT OR IGNORE INTO service_log(ticket,wear_at_start) VALUES(?,?)",(ticket,body.wear))
        if body.state=="Completed":
            if body.outcome=="Tool replaced" and not c.execute("SELECT 1 FROM service_log WHERE ticket=?",(ticket,)).fetchone():
                raise HTTPException(422,"Missing start wear. Refresh and try again.")
            c.execute("""UPDATE service_log SET outcome=?,wear_after=CASE WHEN ?='Tool replaced'
                      THEN 0 ELSE wear_at_start END WHERE ticket=?""",(body.outcome,body.outcome,ticket))
        started=old["started"] or (now() if body.state=="In Progress" else None)
        completed=now() if body.state=="Completed" else None
        c.execute("""UPDATE tickets SET state=?,due=?,notes=?,started=?,completed=?,revision=revision+1
          WHERE id=?""",(body.state,body.scheduled(),body.notes.strip(),started,completed,ticket))
        return {"id":ticket,"state":body.state}

def servicing():
    with db() as c:
        return {r[0] for r in c.execute("SELECT name FROM tickets WHERE state='In Progress'")}
