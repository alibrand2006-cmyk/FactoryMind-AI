import { useEffect, useState, type FormEvent } from 'react'
import type { Machine } from './data'
import type { Monitor, RecordRow } from './usePredictions'
import './prediction.css'

type Props={p:Monitor,seconds:number}
function TypeOptions(){
  return <><option value="">Choose type</option><option value="L">L · Low</option><option value="M">M · Medium</option><option value="H">H · High</option></>
}
function Grade({p,i,name}:{p:Monitor,i:number,name:string}){
  return <select aria-label={name+' product type'} value={p.types[i]} onChange={e=>p.assign(e.target.value,i)}><TypeOptions/></select>
}
function clock(s:number){
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
function ScoreBar({r}:{r:RecordRow}){
  const pct=(r.class_1_score*100).toFixed(2)+'%'
  return <div className="ai-score" data-class={r.prediction}><span><i style={{width:pct}}/></span><b>{pct}</b></div>
}
function Verdict({r}:{r:RecordRow}){
  return <strong className="ai-verdict" data-class={r.prediction}>{r.prediction?'Failure flagged':'No failure flagged'}</strong>
}
function Details({r}:{r:RecordRow}){
  const v=r.inputs
  return <small>Type {v.product_type} · {v.rpm} rpm · {v.torque} Nm · {v.wear} min · Air {v.air} K · Process {v.process} K</small>
}
export default function Prediction({m,index,p,seconds,open}:Props & {m:Machine,index:number,open:()=>void}){
  const r=m.rpm?p.latest[m.name]:undefined
  return <section className="fm-card ai ai-panel">
    <div><h2>AI model · {m.name}</h2><small>Current sample classification</small></div>
    {m.rpm===0?<small>{m.status} · no inference at zero RPM</small>:<>
      <Grade p={p} i={index} name={m.name}/>
      <button className="ai-primary" disabled={!p.types[index]||p.busy} onClick={()=>void p.run('On demand',index)}>Run model</button>
      {r?<div><Verdict r={r}/><ScoreBar r={r}/><small>Failure score · {seconds-r.seconds}s ago · {r.source}</small></div>:<small>{p.types[index]?'Waiting for a model check':'Select the simulated product type'}</small>}
    </>}
    <button onClick={open}>AI Predictions ↗</button>
    {r&&<div className="ai-detail"><Details r={r}/></div>}
    {p.error&&<small className="ai-error">{p.error} · Showing saved results only</small>}
  </section>
}

const fields=[['rpm','Speed (rpm)',1,1],['torque','Torque (Nm)',0,'any'],['wear','Wear (min)',0,1],['air','Air (K)',.01,'any'],['process','Process (K)',.01,'any']] as const
function Manual({p}: {p:Monitor}){
  const r=p.history.find(row=>row.source==='Manual')
  const [values,edit]=useState(['1474','41.7','84','299.5','313.7'])
  const [type,select]=useState('')
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const [rpm,torque,wear,air,process]=values.map(Number)
    void p.run('Manual',undefined,{product_type:type,rpm,torque,wear,air,process})
  }
  return <section className="fm-card ai-box">
    <h2>Manual test</h2><small>Independent sample · does not change factory sensors or alerts</small>
    <form onSubmit={submit}>
      <label>Product<select required value={type} onChange={e=>select(e.target.value)}><TypeOptions/></select></label>
      {fields.map(([key,label,min,step],i)=><label key={key}>{label}<input required type="number" min={min} step={step} value={values[i]} onChange={e=>{const value=e.target.value;edit(prev=>prev.map((v,n)=>n===i?value:v))}}/></label>)}
      <button className="ai-primary" disabled={p.busy||!type}>Run test</button>
    </form>
    {r&&<div className="ai-result"><small>Last manual result</small><Verdict r={r}/><ScoreBar r={r}/><Details r={r}/></div>}
  </section>
}

export function Predictions({p,machines,seconds,inspect}:Props & {machines:Machine[],inspect:(i:number)=>void}){
  const [filter,setFilter]=useState('')
  const [pages,move]=useState<number[]>([])
  const [rows,show]=useState<(RecordRow & {created:string})[]>([])
  const [hasMore,more]=useState(false)
  const [issue,warn]=useState('')
  const [retry,refresh]=useState(0)
  const before=pages[pages.length-1]
  const signal=before?0:p.history[0]?.id
  useEffect(()=>{
    const stop=new AbortController()
    const q=new URLSearchParams()
    if(filter)q.set('name',filter)
    if(before)q.set('before',String(before))
    async function read(){
      try{
        const res=await fetch('/api/history?'+q,{signal:stop.signal,cache:'no-store'})
        if(!res.ok)throw Error()
        const page=await res.json()
        if(!stop.signal.aborted){show(page.items);more(page.more);warn('')}
      }catch{if(!stop.signal.aborted)warn('Cannot read SQLite history. Check the backend.')}
    }
    void read()
    return ()=>stop.abort()
  },[filter,before,signal,retry])
  return <div className="ai ai-page">
    <div className="fm-title"><h1>AI Predictions</h1>
      <button onClick={()=>void p.run('On demand')} disabled={p.busy||!p.types.some(Boolean)}>{p.busy?'Checking…':'Check fleet'}</button>
    </div>
    <section className="fm-card">
      <div className="ai-tools">
        <div><h2>Tuned Random Forest</h2><small>Current readings · AI flags describe this sample only</small></div>
        <label>Set all active <select value="" onChange={e=>{if(e.target.value)p.assign(e.target.value)}}><TypeOptions/></select></label>
        <label><input type="checkbox" checked={p.auto} onChange={e=>p.toggle(e.target.checked)}/> Auto · 5 s</label>
      </div>
      {p.error&&<p role="alert" className="ai-error">{p.error} · Previous results retained</p>}
      <div className="ai-scroll"><table><thead><tr><th>Machine</th><th>Torque rule</th><th>Product</th><th>Model result</th><th>Failure score</th><th>Checked</th></tr></thead>
        <tbody>{machines.map((m,i)=>{
          const r=m.rpm?p.latest[m.name]:undefined
          return <tr key={m.name}>
            <td><button className="ai-link" onClick={()=>inspect(i)}>{m.name} ↗</button></td>
            <td className={m.status==='Inspect'?'ai-notice':''}>{m.status==='Running'?'Clear':m.status}</td>
            <td>{m.rpm?<Grade p={p} i={i} name={m.name}/>:'—'}</td>
            <td>{r?<Verdict r={r}/>:!m.rpm?m.status+' · skipped':p.types[i]?'Pending':'Select type'}</td>
            <td>{r?<ScoreBar r={r}/>:'—'}</td><td>{r?clock(r.seconds):'—'}</td>
          </tr>
        })}</tbody></table></div>
      <div className="ai-foot">{p.frozen?'Simulation paused':p.auto?'Auto checks enabled':'On demand'} · Simulation time {clock(seconds)} · Torque rule alerts at 60 Nm and clears below 56 Nm. Model results use all six inputs.</div>
    </section>
    <Manual p={p}/>
    <section className="fm-card">
      <div className="ai-tools"><div><h2>Prediction history</h2><small>SQLite archive · local date and time · 25 records per page</small></div>
        <select aria-label="History filter" value={filter} onChange={e=>{setFilter(e.target.value);move([]);show([]);more(false)}}><option value="">All sources</option>{machines.map(m=><option key={m.name}>{m.name}</option>)}<option>Manual</option></select>
      </div>
      {issue?<p className="ai-error">{issue}</p>:rows.length?<div className="ai-scroll"><table><thead><tr><th>Saved / Sim time</th><th>Source</th><th>Input sample</th><th>Model result</th><th>Failure score</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.created).toLocaleString()}<small>{clock(r.seconds)}</small></td><td>{r.name}{r.name!=='Manual'&&<small>{r.source}</small>}</td><td><Details r={r}/></td><td><Verdict r={r}/></td><td><ScoreBar r={r}/></td></tr>)}</tbody></table></div>:<div className="ai-foot">No checks recorded for this selection.</div>}
      <div className="ai-tools">
        <button disabled={!pages.length} onClick={()=>{move(a=>a.slice(0,-1));show([]);more(false)}}>Newer</button>
        <button disabled={!hasMore||!rows.length} onClick={()=>{move(a=>[...a,rows[rows.length-1].id]);show([]);more(false)}}>Older</button>
        <button onClick={()=>{move([]);refresh(n=>n+1)}}>Latest</button>
      </div>
    </section>
  </div>
}
