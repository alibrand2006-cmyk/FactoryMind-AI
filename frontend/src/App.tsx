import { Maintenance, Inspection, useTickets } from './factorymind/Maintenance'
import { usePredictions } from './factorymind/usePredictions'
import Prediction, { Predictions } from './factorymind/Prediction'
import { Telemetry } from './factorymind/Telemetry'
import { lazy, memo, Suspense, useEffect, useState, useCallback, useSyncExternalStore } from 'react'
import { ChartColumn, Wrench, Activity, House, Box, Cpu, ArrowUpRight, ArrowLeft, RotateCcw, Maximize, Minimize, Pause, Play } from 'lucide-react'

import Trend from './factorymind/Trend'
import { snapshot, subscribe, update, step, resetSimulation, setLoad, type View } from './factorymind/data'
import './factorymind/dashboard.css'
import './factorymind/industrial.css'

const Analytics=lazy(()=>import('./factorymind/Analytics'))
const Scene=memo(lazy(()=>import('./factorymind/Scene')))
const nav = [['Overview',House],['3D Factory',Box],['Machines',Cpu],['AI Predictions',Activity],['Maintenance',Wrench],['Analytics',ChartColumn]] as const
export default function App(){
  const [view,go]=useState<View|'AI Predictions'|'Maintenance'|'Analytics'>('Overview')
  const [ticketMachine,filterTickets]=useState('')
  const [expanded,expand]=useState(false)
  const [chart,selectChart]=useState(3)
  const [index,pick]=useState(3)
  const [paused,pause]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [session,restart]=useState(0)
  const [reset,refresh]=useState(0)
  const [closeUp,focusTool]=useState(false)
  const [frozen,freeze]=useState(false)
  const tickets=useTickets()
  const ready=tickets.state==='Ready'
  const p=usePredictions(frozen||!ready)
  const openCount=tickets.items.filter(t=>t.state!=='Completed').length
  const review=(name='')=>{filterTickets(name);go('Maintenance')}
  const flagged=Object.values(p.latest).filter(r=>r.prediction===1).map(r=>r.name)
  const {seconds,machines}=useSyncExternalStore(subscribe,snapshot)
  useEffect(()=>{
    if(frozen||!ready)return
    const timer=window.setInterval(()=>{
      if(!document.hidden)update(step(snapshot()))
    },1000)
    return ()=>window.clearInterval(timer)
  },[frozen,ready])
  const clock=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  const counts = [
  ['Machines',machines.length],['Running',machines.filter(m=>m.rpm>0).length],
  ['Idle',machines.filter(m=>m.status==='Idle').length],['Maintenance',machines.filter(m=>m.status==='Maintenance').length],['Torque alerts',machines.filter(m=>m.status==='Inspect').length],
] as const

  const m=machines[index], home=view==='Overview', solo=view==='Machines'
  const choose=useCallback((i:number)=>{focusTool(false);pick(i);go('Machines');refresh(n=>n+1)},[])
  useEffect(()=>{
    if(view!=='Overview')expand(false)
    if(view!=='Maintenance')filterTickets('')
    window.scrollTo(0,0)
    document.title='FactoryMind AI | '+view
    function escape(e:KeyboardEvent){if(e.key==='Escape'){expand(false);if(solo)go('3D Factory')}}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[view,solo])
  return <div className="fm industrial">
    <aside className="rail">
      <div className="fm-brand"><svg width="24" height="25" viewBox="0 0 24 25" fill="#12b8ab"><path d="M1 2h22l-3 6H8v3h10l-3 6H8v7H1Z"/></svg>FactoryMind <small>AI</small></div>
      <nav aria-label="Main navigation">{nav.map(([key,Icon])=><button key={key} aria-current={view===key?'page':undefined} onClick={()=>go(key)}><Icon size={18}/>{key}{key==='Maintenance'&&ready&&openCount>0&&<span className="ticket-count">{openCount}</span>}</button>)}</nav>
      <div className="fm-user"><span>AA</span> Ali Abbas</div>
    </aside>
    <div className="fm-body">
      <header>{home&&<h1>Operations overview</h1>}<div className="plant">Plant 01 <span>/</span> Machining Hall</div> {ready?<Telemetry paused={frozen}/>:<strong className="fm-amber">{tickets.state==='Loading'?'Connecting to API…':'API offline · retrying'}</strong>} <small className="fm-clock"><i className={frozen||!ready?'held':''}/> {frozen||!ready?'Paused':'Simulation'} <b>{clock}</b></small>
        <button className="fm-run" type="button" onClick={()=>freeze(v=>!v)}>{frozen?<Play size={14}/>:<Pause size={14}/>}{frozen?'Resume simulation':'Pause simulation'}</button>
        <button className="fm-run" title="Reset simulation and current results. Saved records and product selections are kept." onClick={()=>{p.reset();resetSimulation();restart(n=>n+1);freeze(false)}} aria-label="Reset simulation"><RotateCcw size={14}/>Reset</button></header>
      <main className={home?'overview':''}>
        {view==='Analytics'?<Suspense fallback={<p>Loading analytics…</p>}><Analytics inspect={choose} work={()=>go('Maintenance')}/></Suspense>:view==='Maintenance'?<Maintenance initialMachine={ticketMachine} store={tickets} inspect={choose}/>:view==='AI Predictions'?<Predictions key={session} p={p} machines={machines} seconds={seconds} inspect={choose}/>:<>
        {!home&&<div className="fm-title"><h1>{solo?m.name:'3D Factory'}</h1>
          <button onClick={()=>go(solo?'3D Factory':'Overview')}><ArrowLeft size={16}/>{solo?'Back to factory':'Overview'}</button></div>}
        {home&&<section className="fm-card metrics">{counts.map(([title,value])=><div key={title}><i/>{title}<strong>{String(value).padStart(2,'0')}</strong></div>)}</section>}
        <div className={'fm-row '+(home?(expanded?'home expanded':'home'):solo?'solo':'floor')}>
          <section className="fm-card fm-stage">
            <div className="fm-bar"><h2>{home&&<i/>}{solo?'Vertical machining center':'Factory floor'}</h2>
              {solo&&<button className="fm-motion" type="button" aria-pressed={closeUp} onClick={()=>focusTool(v=>!v)}>{closeUp?'Full CNC':'Spindle view'}</button>}
              {!frozen&&(!solo||m.rpm>0)&&<button className="fm-motion" type="button" onClick={()=>pause(p=>!p)}>{paused?<Play size={14}/>:<Pause size={14}/>}{paused?'Resume motion':'Pause motion'}</button>}
              {!home&&<select aria-label="Choose machine" value={solo?String(index):''} onChange={e=>e.target.value===''?go('3D Factory'):choose(Number(e.target.value))}>
                <option value="">All machines</option>{machines.map((v,i)=><option key={v.name} value={i}>{v.name}</option>)}
              </select>}
              {home&&<>
                <button onClick={()=>go('3D Factory')}>Open 3D factory <ArrowUpRight size={16}/></button>
                <button aria-label={expanded?'Exit expanded view':'Expand factory'} aria-pressed={expanded} onClick={()=>expand(v=>!v)}>{expanded?<Minimize size={17}/>:<Maximize size={17}/>}</button>
              </>}
              <button className={home?'reset-view':''} aria-label="Reset camera" title="Reset camera" onClick={()=>{focusTool(false);refresh(n=>n+1)}}><RotateCcw size={15}/></button>
            </div>
            <div className="fm-viewport"><Suspense fallback={<p className="fm-error">Loading 3D viewer…</p>}><Scene view={view} index={index} reset={reset} choose={choose} paused={paused||frozen||!ready} detail={solo&&closeUp}/></Suspense>{solo&&closeUp&&<span className="fm-scale">{m.rpm?(paused||frozen)?'Motion paused':'Spindle · 1/24 speed':m.status==='Maintenance'?'Spindle · Maintenance':'Spindle · Idle'}</span>}</div>
          </section>
          {solo&&<section className="fm-card fm-list"><h2>Sensor readings <small className="fm-sample">SIM · 1 s</small></h2>
            <div className="fm-load">Load
              <select aria-label="Simulated machine load" disabled={!m.rpm||frozen} value={!m.rpm?m.status:m.high?'High':'Base'} onChange={e=>update(setLoad(snapshot(),index,e.target.value==='High'))}>
                {m.rpm?<><option value="Base">Baseline</option><option value="High">High load</option></>:<option value={m.status}>{m.status}</option>}
              </select>
            </div>
            {[['Spindle speed',m.rpm.toLocaleString('en-US')+' rpm'],['Torque',m.torque.toFixed(1)+' Nm'],['Tool wear',m.wear+' min'],['Air temperature',m.air.toFixed(1)+' K'],['Process temperature',m.process.toFixed(1)+' K'],['Torque rule',m.status==='Running'?'Clear':m.status]].map(([k,v])=><div key={k}>{k}<b className={v==='Inspect'?'fm-amber':''}>{v}</b></div>)}
            {m.status==='Maintenance'?<button className="work-banner" onClick={()=>review(m.name)}>Service active · Open ticket ↗</button>:<p className="fm-rule">Demo alert at 60 Nm · clears below 56 Nm</p>}
          </section>}
        </div>
        {solo&&<Prediction key={index+":"+session} m={m} seconds={seconds} index={index} p={p} open={()=>go('AI Predictions')}/> }
        {home&&<div className="instruments">
          <Inspection store={tickets} flagged={flagged} checked={Object.keys(p.latest).length} error={p.error} review={review} predictions={()=>go('AI Predictions')}/>
          <section className="fm-card roster"><h2>Machine status</h2>
            <div>{machines.map((v,i)=><button key={v.name} onClick={()=>choose(i)}>{v.name}<span className={v.status}><i/>{v.status}</span></button>)}</div>
          </section>
          <Trend m={machines[chart]} machines={machines} pick={selectChart}/>
        </div>}
        {solo&&<Trend key={index} m={m}/>}
        </>}
      </main>
    </div>
  </div>
}
