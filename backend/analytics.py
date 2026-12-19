"""Read-only aggregates using UTC record times, independent of simulation resets."""
from datetime import datetime, timezone, timedelta
from typing import Literal
from fastapi import APIRouter, Query
from .maintenance import db

router=APIRouter()
WINDOWS={"1h":(60,30),"24h":(1440,24),"7d":(10080,28),"30d":(43200,30)}
NAMES=[f"CNC-{i:02d}" for i in range(1,7)]

def summarize(window,machine=None,at=None):
    minutes,count=WINDOWS[window]
    end=(at or datetime.now(timezone.utc)).astimezone(timezone.utc).replace(microsecond=0)
    start=end-timedelta(minutes=minutes)
    width=minutes*60//count
    since=start.isoformat()
    until=end.isoformat()
    names=[machine] if machine else NAMES
    rows={name:dict(name=name,checks=0,positive=0,peak=None,pending=0,working=0,closed=0,replaced=0) for name in names}
    buckets=[dict(start=(start+timedelta(seconds=i*width)).isoformat(),checks=0,positive=0,mean=None) for i in range(count)]
    marks=','.join('?' for _ in names)
    params=(since,until,*names)
    with db() as c:
        c.execute("BEGIN")
        query=f"""SELECT name, MIN(?,CAST((unixepoch(created)-?)/? AS INTEGER)) AS slot,
            count(*) AS checks,sum(prediction) AS positive,sum(class_1_score) AS total,max(class_1_score) AS peak
            FROM predictions WHERE created>=? AND created<=? AND name IN ({marks}) AND source IN ('Auto','On demand')
            GROUP BY name,slot"""
        # strftime also works with older SQLite installations.
        query=query.replace("unixepoch(created)","CAST(strftime('%s',created) AS INTEGER)")
        for entry in c.execute(query,(count-1,int(start.timestamp()),width,*params)):
            item=rows[entry['name']]
            b=buckets[entry['slot']]
            for key in ('checks','positive'):
                item[key]+=entry[key]
                b[key]+=entry[key]
            b['mean']=(b['mean'] or 0)+entry['total']
            item['peak']=max(item['peak'] or 0,entry['peak'])
        for b in buckets:
            if b['checks']:
                b['mean']/=b['checks']
        for t in c.execute(f"""SELECT t.name,t.state,t.completed,s.outcome
            FROM tickets t LEFT JOIN service_log s ON s.ticket=t.id
            WHERE t.name IN ({marks})""",names):
            row=rows[t['name']]
            if t['state']=='Pending':
                row['pending']+=1
            elif t['state']=='In Progress':
                row['working']+=1
            elif t['completed'] and since<=t['completed']<=until:
                row['closed']+=1
                row['replaced']+=int(t['outcome']=='Tool replaced')
    totals={k:sum(item[k] for item in rows.values()) for k in ('checks','positive','pending','working','closed','replaced')}
    return dict(window=window,scope=machine or "All machines",start=since,end=until,
                interval=width,totals=totals,machines=list(rows.values()),trend=buckets)

@router.get("/api/analytics")
def analytics(window:Literal['1h','24h','7d','30d']='24h',machine:str|None=Query(None,pattern=r'^CNC-0[1-6]$')):
    return summarize(window,machine)
