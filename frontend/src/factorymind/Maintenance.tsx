import { TriangleAlert, Activity, ArrowRight } from 'lucide-react'
import {useEffect,useState,type FormEvent} from 'react'
import {snapshot,syncWork} from './data'
import './maintenance.css'

export const api='/api'
const names=snapshot().machines.map(m=>m.name)
type Ticket={
 id:number,name:string,created:string,reason:string,state:'Pending'|'In Progress'|'Completed',
 due:string|null,notes:string,started:string|null,completed:string|null,revision:number,score:number|null,wear_at_start:number|null,wear_after:number|null,outcome:string|null
}
const stamp=(v:string|null)=>v?new Date(v).toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Unscheduled'
function local(v:string|null){
  if(!v)return ''
  const t=new Date(v)
  return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export function useTickets(){
  const [items,set]=useState<Ticket[]>([])
  const [state,mark]=useState('Loading')
  const [version,bump]=useState(0)
  useEffect(()=>{
    const stop=new AbortController()
    let timer=0, failures=0
    async function sync(){
      try{
        const res=await fetch(api+'/maintenance',{cache:'no-store',signal:stop.signal})
        if(!res.ok)throw Error()
        const list:Ticket[]=await res.json()
        if(!stop.signal.aborted){syncWork(list);set(list);mark('Ready');failures=0}
      }catch{if(!stop.signal.aborted){failures++;mark(failures<4?'Loading':'Offline')}}
      if(!stop.signal.aborted)timer=window.setTimeout(sync,failures>0&&failures<=12?500:5000)
    }
    void sync()
    return ()=>{stop.abort();window.clearTimeout(timer)}
  },[version])
  return {items,state,refresh:()=>bump(n=>n+1)}
}
type Store=ReturnType<typeof useTickets>
function Editor({ticket,machine,close,done}:{ticket:Ticket|null,machine:string,close:()=>void,done:()=>void}){
  const [phase,phaseTo]=useState<string>(ticket?.state??'Pending')
  const [busy,setBusy]=useState(false)
  const [error,fail]=useState('')
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    const time=String(data.get('due')||'')
    const changes=ticket?{state:data.get('state'),revision:ticket.revision,wear:snapshot().machines[names.indexOf(ticket.name)].wear,outcome:data.get('outcome')||'Inspection only'}:{name:data.get('name')}
    setBusy(true);fail('')
    try{
      const response=await fetch(api+'/maintenance'+(ticket?'/'+ticket.id:''),{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...changes,notes:data.get('notes'),due:time?new Date(time).toISOString():null})})
      if(!response.ok){
        const detail=(await response.json()).detail
        throw Error(typeof detail==='string'?detail:'Check the form fields.')
      }
      done()
    }catch(err){fail(err instanceof TypeError?'Cannot reach the API':err instanceof Error?err.message:'Could not save')}
    finally{setBusy(false)}
  }
  return <form className="fm-card work-edit" onSubmit={submit}>
    <h2>{ticket?'Ticket #'+ticket.id+' · '+ticket.name:'New inspection'}</h2>
    {ticket?<label>Status<select name="state" value={phase} onChange={e=>phaseTo(e.target.value)}>
      <option>{ticket.state}</option><option>{ticket.state==='Pending'?'In Progress':'Completed'}</option>
    </select></label>:<label>Machine<select name="name" defaultValue={machine||names[0]}>{names.map(n=><option key={n}>{n}</option>)}</select></label>}
    {phase==='Completed'&&<label>Work performed<select required name="outcome" defaultValue="">
      <option disabled value="">Choose outcome</option>
      <option value="Inspection only">Inspection only · keep wear</option>
      <option value="Tool replaced">Tool replaced · reset wear</option>
    </select></label>}
    {ticket&&<small className="work-hint">{phase==='In Progress'?'This CNC will stop. Wear and AI checks pause until completion.':phase==='Completed'?'Resume at baseline load. Only a replacement resets tool wear.':'Scheduling alone does not stop a CNC.'}</small>}
    <label>Schedule · local time<input name="due" type="datetime-local" defaultValue={local(ticket?.due??null)}/></label>
    <label>Work notes<textarea name="notes" rows={2} maxLength={800} defaultValue={ticket?.notes??''} placeholder="Inspection findings or work completed"/></label>
    <div><button type="button" disabled={busy} onClick={close}>Cancel</button><button className="ai-primary" disabled={busy}>{busy?'Saving…':'Save ticket'}</button></div>
    {error&&<p role="alert" className="ai-error">{error}</p>}
  </form>
}
export function Inspection({store,flagged,checked,error,review,predictions}:{
  store:Store,flagged:string[],checked:number,error:string,review:(name:string)=>void,predictions:()=>void
}){
  const open=store.items.filter(t=>t.state!=='Completed')
  const ai=open.filter(t=>t.reason==='AI inspection')
  const ticket=ai.find(t=>flagged.includes(t.name))??ai[0]??open[0]
  const ready=store.state==='Ready'
  const isAI=ticket?.reason==='AI inspection'
  const servicing=ready&&ticket?.state==='In Progress'
  const warning=ready&&!servicing&&(isAI||flagged.length>0)
  const title=!ready||servicing?'Maintenance':ticket&&!isAI?'Maintenance':'AI inspection'
  const label=!ready?store.state:ticket?.name??flagged[0]??(error?'Check API':checked?'No flags':'No checks')
  const detail=!ready?'Waiting for ticket sync':ticket?
    ticket.state==='In Progress'?'Service in progress':isAI?flagged.includes(ticket.name)?'Failure flagged':'AI inspection pending':'Manual inspection pending'
    :flagged.length?'Latest check flagged':error?'Prediction unavailable':checked?checked+' machines checked':'Select product types'
  return <section className="fm-card inspection" data-alert={warning} data-service={servicing}>
    <div><h2>{warning?<TriangleAlert size={19}/>:<Activity size={18}/>}{title}</h2>
      {ready&&<button className="all-tickets" onClick={()=>review('')}>{open.length} open ticket{open.length===1?'':'s'}</button>}</div>
    <div className="finding"><strong>{label}</strong><span>{detail}</span></div>
    <button disabled={!ready} onClick={()=>ticket?review(ticket.name):predictions()}>{ticket?'Review ticket':'AI Predictions'} <ArrowRight size={16}/></button>
  </section>
}
export function Maintenance({store,inspect,initialMachine=''}:{store:Store,inspect:(i:number)=>void,initialMachine?:string}){
  const [status,filter]=useState('Open')
  const [machine,select]=useState(initialMachine)
  const [edit,set]=useState<Ticket|'new'|null>(null)
  const [message,notify]=useState('')
  const rows=store.items.filter(t=>(!machine||t.name===machine)&&(status==='All'||(status==='Open'?t.state!=='Completed':t.state===status)))
  const phases=['Pending','In Progress','Completed']
  return <div className="ai ai-page work">
    <div className="fm-title"><h1>Maintenance</h1><button disabled={!!edit||store.state!=='Ready'} onClick={()=>{set('new');notify('')}}>+ New inspection</button></div>
    <section className="fm-card work-totals">{phases.map(s=><button key={s} onClick={()=>filter(s)} aria-pressed={status===s}>{s}<b>{store.state==='Ready'?store.items.filter(t=>t.state===s).length:'—'}</b></button>)}</section>
    {edit&&<Editor ticket={edit==='new'?null:edit} machine={machine} close={()=>set(null)} done={()=>{set(null);filter('All');select('');notify('Ticket saved · simulation sync requested');store.refresh()}}/>}
    {message&&<small role="status">{message}</small>}
    <section className="fm-card">
      <div className="ai-tools"><div><h2>Inspection register</h2><small>AI failure results open one ticket per machine. Torque alerts and manual model tests are excluded.</small></div>
        <select aria-label="Filter by machine" value={machine} onChange={e=>select(e.target.value)}><option value="">All machines</option>{names.map(n=><option key={n}>{n}</option>)}</select>
        <select aria-label="Filter by status" value={status} onChange={e=>filter(e.target.value)}>{['Open','All',...phases].map(s=><option key={s}>{s}</option>)}</select>
      </div>
      {store.state!=='Ready'?<p className="ai-foot">{store.state==='Loading'?'Loading tickets…':'Maintenance API offline. Retrying…'}</p>:!rows.length?<div className="ai-foot">No tickets match this view.</div>:
      <div className="ai-scroll"><table><thead><tr><th>Ticket</th><th>Machine</th><th>Origin</th><th>Schedule · local</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>{rows.map(t=><tr key={t.id}>
        <td>#{t.id}<small>{stamp(t.created)}</small></td>
        <td><button className="ai-link" onClick={()=>inspect(names.indexOf(t.name))}>{t.name} ↗</button></td>
        <td>{t.reason}{t.score!==null&&<small>Failure score · {(100*t.score).toFixed(2)}%</small>}</td>
        <td>{stamp(t.due)}<details><summary>Record</summary><small>Started · {t.started?stamp(t.started):'—'}<br/>Completed · {t.completed?stamp(t.completed):'—'}</small>{t.outcome&&<small>{t.outcome} · Wear {t.wear_at_start} → {t.wear_after} min</small>}<p>{t.notes||'No notes'}</p></details></td>
        <td><strong data-phase={t.state}>{t.state}</strong>{t.state==='In Progress'&&<small>Spindle stopped · {t.wear_at_start??snapshot().machines[names.indexOf(t.name)].wear} min wear</small>}{t.outcome&&<small>{t.outcome}</small>}</td>
        <td>{t.state!=='Completed'?<button disabled={!!edit} onClick={()=>{set(t);notify('');window.scrollTo(0,0)}}>Update</button>:'Closed'}</td>
      </tr>)}</tbody></table></div>}
      <div className="ai-foot">A completed AI alert re-arms after a no-failure reading. Tickets require manual closure.</div>
    </section>
  </div>
}
