import { useEffect,useState } from 'react'
import { Download, RefreshCw, Printer } from 'lucide-react'
import './analytics.css'

type Totals={checks:number,positive:number,pending:number,working:number,closed:number,replaced:number}
type Row=Totals & {name:string,peak:number|null}
type Bin={start:string,mean:number|null,checks:number,positive:number}
type Report={start:string,end:string,interval:number,scope:string,window:string,totals:Totals,machines:Row[],trend:Bin[]}
const pct=(v:number|null)=>v===null?'—':(100*v).toFixed(1)+'%'
const num=(n:number)=>n.toLocaleString('en-US')
const time=(v:string)=>new Date(v).toLocaleString('en-GB',{month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const windows=['1h','24h','7d','30d']
const names=Array.from({length:6},(_,i)=>'CNC-0'+(i+1))

export function csv(r:Report){
  const rows=[
    ['Scope',r.scope],['From UTC',r.start],['To UTC',r.end],
    ['Source','Simulated fleet checks only. Positive checks are not distinct failures.'],
    [],['Machine','Checks','Flagged checks','Flagged checks (%)','Peak failure score','Pending now','In progress now','Completed in period','Tools replaced'],
    ...r.machines.map(m=>[m.name,m.checks,m.positive,m.checks?m.positive/m.checks:'',m.peak??'',m.pending,m.working,m.closed,m.replaced]),
    [],['Bucket start UTC','Seconds','Checks','Flagged checks','Average failure score'],
    ...r.trend.map(t=>[t.start,r.interval,t.checks,t.positive,t.mean??''])
  ]
  return rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
}
function download(r:Report){
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv(r)],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url;a.download='FactoryMind_'+r.scope.replace(' ','_')+'_'+r.window+'_'+r.end.slice(0,10)+'.csv'
  a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function Trend({report:r}:{report:Report}){
  const [hover,point]=useState<number|null>(null)
  const [share,mode]=useState(false)
  const values=r.trend.map(t=>share?(t.checks?t.positive/t.checks:null):t.mean)
  const last=values.reduce<number>((at,v,i)=>v===null?at:i,-1)
  const selected=hover??last
  const b=r.trend[selected]
  return <section className="fm-card an-trend">
    <div className="an-head"><h2>{share?"Flagged checks (%)":"Average failure score"}</h2><select aria-label="Trend metric" value={share?'share':'mean'} onChange={e=>mode(e.target.value==='share')}>
      <option value="mean">Average failure score</option><option value="share">Flagged checks (%)</option>
    </select></div>
    <div className="an-read">{b?<><b>{pct(values[selected])}</b> · {time(b.start)} to {time(new Date(Date.parse(b.start)+r.interval*1000).toISOString())} · {num(b.checks)} checks · {num(b.positive)} flagged</>:'No fleet predictions saved for this selection.'}</div>
    <div className="an-grid" onMouseLeave={()=>point(null)}>
      {[100,75,50,25,0].map(v=><div key={v} style={{bottom:v+'%'}}><span>{v}%</span></div>)}
      {values.map((v,i)=><button key={i} className={i===selected?'on':''} aria-label={time(r.trend[i].start)+' · '+(v===null?'No samples':pct(v))}
        onFocus={()=>point(i)} onClick={()=>point(i)} onMouseEnter={()=>point(i)} onBlur={()=>point(null)}>
        {v===null?<em/>:<span style={{height:Math.max(.8,100*v)+'%'}}/>}
      </button>)}
    </div>
    <div className="an-axis"><span>{time(r.start)}</span><span>{time(r.end)}</span></div>
    <small>{share?'Flagged checks ÷ all checks.':'Average AI score across all checks, including unflagged ones.'} Grey means no data. Each bar covers {r.interval>=3600?(r.interval/3600)+" h":(r.interval/60)+" min"}.</small>
  </section>
}
function ReportBody({r,inspect,work}:{r:Report,inspect:(i:number)=>void,work:()=>void}){
  const t=r.totals
  const open=t.pending+t.working
  const cards=[['Total AI checks',num(t.checks)],['Flagged checks',num(t.positive)],['Flagged checks (%)',pct(t.checks?t.positive/t.checks:null)],['Open tickets now',num(open)],['Tools replaced',num(t.replaced)]]
  return <>
    <section className="fm-card an-kpis">{cards.map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</section>
    <div className="an-mid">
      <Trend report={r}/>
      <section className="fm-card an-work"><h2>Maintenance</h2>
        <small>Current workload</small>
        <p>Pending <b>{t.pending}</b></p><p>In progress <b>{t.working}</b></p>
        <small>In selected period</small>
        <p>Completed <b>{t.closed}</b></p><p>Tools replaced <b>{t.replaced}</b></p>
        <button onClick={work}>Open register ↗</button>
      </section>
    </div>
    <section className="fm-card an-table"><h2>Machine breakdown</h2>
      <div><table><thead><tr>{['Machine','Checks','Flagged checks','Flagged checks (%)','Peak failure score','Open now','Completed','Tools replaced'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{r.machines.map(m=><tr key={m.name}>
        <td><button onClick={()=>inspect(names.indexOf(m.name))}>{m.name} ↗</button></td>
        <td>{num(m.checks)}</td><td>{num(m.positive)}</td>
        <td><div className="an-share">{m.checks>0&&<span><i style={{width:100*m.positive/m.checks+'%'}}/></span>}{pct(m.checks?m.positive/m.checks:null)}</div></td>
        <td>{pct(m.peak)}</td><td>{m.pending+m.working}</td><td>{m.closed}</td><td>{m.replaced}</td>
      </tr>)}</tbody></table></div>
    </section>
    <small>Simulated fleet data · Auto and on-demand checks only. Each AI flag counts once per check. Repeated flags can refer to the same issue. Scores describe current readings only.</small>
  </>
}
export default function Analytics({inspect,work}:{inspect:(i:number)=>void,work:()=>void}){
  const [period,setPeriod]=useState('1h')
  const [machine,select]=useState('')
  const [revision,bump]=useState(0)
  const [report,save]=useState<Report|null>(null)
  const [error,fail]=useState(false)
  useEffect(()=>{
    const stop=new AbortController()
    let timer=0
    async function read(){
      const params=new URLSearchParams({window:period})
      if(machine)params.set('machine',machine)
      try{
        const res=await fetch('/api/analytics?'+params,{cache:'no-store',signal:stop.signal})
        if(!res.ok)throw Error()
        const r:Report=await res.json()
        if(!stop.signal.aborted){save(r);fail(false)}
      }catch{if(!stop.signal.aborted)fail(true)}
      finally{if(!stop.signal.aborted)timer=window.setTimeout(()=>{if(!document.hidden)void read();else timer=window.setTimeout(read,30000)},30000)}
    }
    void read()
    return ()=>{stop.abort();window.clearTimeout(timer)}
  },[period,machine,revision])
  return <div className="an">
    <div className="an-head"><h1>Analytics</h1>
      <select aria-label="Analytics machine" value={machine} onChange={e=>{select(e.target.value);save(null);fail(false)}}><option value="">All machines</option>{names.map(n=><option key={n}>{n}</option>)}</select>
      <select aria-label="Time range" value={period} onChange={e=>{setPeriod(e.target.value);save(null);fail(false)}}>{windows.map(w=><option key={w} value={w}>Last {w}</option>)}</select>
      <button title="Refresh" aria-label="Refresh" onClick={()=>bump(n=>n+1)}><RefreshCw size={15}/></button>
      <button disabled={!report} onClick={()=>window.print()}><Printer size={15}/> Print</button>
      <button className="an-export" disabled={!report} onClick={()=>report&&download(report)}><Download size={15}/> CSV</button>
    </div>
    {error&&<p role="alert">Analytics API unavailable. {report?'Showing the last saved snapshot.':'Check the backend and refresh.'}</p>}
    {report?<><small>{report.scope} · {time(report.start)} – {time(report.end)} · Local time · Refreshes every 30 s</small>
      <ReportBody key={machine+period} r={report} inspect={inspect} work={work}/></>:!error&&<p>Reading SQLite history…</p>}
  </div>
}
