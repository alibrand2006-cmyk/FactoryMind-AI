export type View = 'Overview'|'3D Factory'|'Machines'
export type Sample = {rpm:number,torque:number,wear:number,air:number,process:number}
export type Machine = Sample & {
  name:string, status:'Inspect'|'Running'|'Idle'|'Maintenance', serviceKey:string, series:Sample[],
  high:boolean, load:number, heat:number, noise:number, wearSeconds:number
}
export type Snapshot = {seconds:number, machines:Machine[]}
export const historySeconds=120
const seeds=[
  [1475,41.6,82,299.8,309.9],[1390,46.1,104,300.4,310.5],
  [1518,37.9,57,301.1,311.2],[1340,62.7,153,302.2,310.8],
  [1432,43.8,91,300.9,310.3],[0,0,119,299.4,300.5],
]
const tenth=(x:number)=>Math.round(x*10)/10
// Repeatable demo signals, not a calibrated physical model or an ML prediction.
function sample(i:number,t:number,load:number,heat:number,noise:number,wearSeconds:number):Sample {
  const [rpm,torque,wear,air,process]=seeds[i]
  const ambient=.24*Math.sin(t/29+i)+.11*Math.sin(t/8+i*2)
  return {
    rpm:rpm?Math.round(rpm-123*load-63*noise+6*Math.sin(t*2.1+i)):0,
    torque:rpm?tenth(torque+26*load+6*noise):0,
    wear:wear+Math.floor(Math.max(0,wearSeconds)/60),
    air:tenth(air+ambient),
    process:tenth(process+ambient+heat*4.2+(rpm ? .15*Math.sin(t/5+i):0)),
  }
}
// Illustrative UI rule with hysteresis. No real equipment limits are implied.
function classify(s:Sample,wasAlert:boolean):Machine['status']{
  if(!s.rpm)return 'Idle'
  return s.torque>=(wasAlert?56:60)?'Inspect':'Running'
}
function advance(m:Machine,i:number,t:number):Machine {
  if(m.status==='Maintenance'){
    const ambient=sample(i,t,0,0,0,0).air
    const s={rpm:0,torque:0,wear:m.wear,air:ambient,process:tenth(ambient+(m.process-ambient)*.97)}
    return {...m,...s,series:[...m.series.slice(-historySeconds),s]}
  }
  const load=m.load+((m.high?1:0)-m.load)*.29
  const heat=m.heat+(load-m.heat)*.064
  const raw=Math.sin((i+1)*713.9+t*19.593)*43758.5453
  const noise=m.noise*.74+(raw-Math.floor(raw)-.5)*.48
  const wearSeconds=m.wearSeconds+(m.rpm?1:0)
  const s=sample(i,t,load,heat,noise,wearSeconds)
  if(m.serviceKey)s.wear=Math.floor(wearSeconds/60)
  return {...m,...s,noise,load,heat,wearSeconds,status:classify(s,m.status==='Inspect'),
    series:[...m.series.slice(-historySeconds),s]}
}
export function start():Snapshot{
  const machines=seeds.map((_,i)=>{
    const s=sample(i,-historySeconds,0,0,0,0)
    let m:Machine={...s,serviceKey:'',name:'CNC-0'+(i+1),series:[s],status:classify(s,false),
      high:false,load:0,heat:0,noise:0,wearSeconds:-historySeconds}
    for(let t=1-historySeconds;t<=0;t++)m=advance(m,i,t)
    return m
  })
  return {seconds:0,machines}
}
export function step(prev:Snapshot):Snapshot{
  const seconds=prev.seconds+1
  return {seconds,machines:prev.machines.map((m,i)=>advance(m,i,seconds))}
}
export function setLoad(prev:Snapshot,index:number,high:boolean):Snapshot{
  return {...prev,machines:prev.machines.map((m,i)=>i===index&&m.rpm?{...m,high}:m)}
}
let current=start()
const listeners=new Set<()=>void>()
export const snapshot=()=>current
export function subscribe(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}
export function update(next:Snapshot){
  for(const m of next.machines){
    if(m.serviceKey&&m.status!=='Maintenance'&&m.rpm){
      try{localStorage.setItem('fm.runtime.'+m.name,JSON.stringify({key:m.serviceKey,elapsed:m.wearSeconds}))}catch{/* private storage */}
    }
  }
  current=next
  listeners.forEach(fn=>fn())
}

// A completed service is applied exactly once per ticket, not on every poll.
type Work={name:string,id:number,state:string,wear_at_start:number|null,wear_after:number|null}
let register:Work[]=[]
function restore(m:Machine,i:number,seconds:number):Machine{
  const rows=register.filter(r=>r.name===m.name)
  const active=rows.find(r=>r.state==='In Progress')
  const closed=rows.filter(r=>r.state==='Completed'&&r.wear_after!=null).sort((a,b)=>b.id-a.id)[0]
  const row=active??closed
  if(!row)return m
  const key=m.name+'-'+row.id+'-'+row.state
  if(m.serviceKey===key)return m
  let elapsed=(active?(active.wear_at_start??m.wear):row.wear_after??m.wear)*60
  if(!active){
    try{
      const saved=JSON.parse(localStorage.getItem('fm.runtime.'+m.name)||'null')
      if(saved?.key===key&&Number.isSafeInteger(saved.elapsed)&&saved.elapsed>=elapsed)elapsed=saved.elapsed
    }catch{/* local persistence optional */}
  }
  const wear=Math.floor(elapsed/60)
  const s=active?{rpm:0,torque:0,wear,air:m.air,process:m.process}:
    {...sample(i,seconds,0,0,0,0),wear}
  const series=seconds===0?Array.from({length:historySeconds+1},()=>s):[...m.series.slice(0,-1),s]
  return {...m,...s,high:false,noise:0,load:0,heat:0,wearSeconds:elapsed,serviceKey:key,series,
    status:active?'Maintenance':classify(s,false)}
}
export function syncWork(rows:Work[]){
  register=rows
  const next=current.machines.map((m,i)=>restore(m,i,current.seconds))
  if(next.some((m,i)=>m!==current.machines[i]))update({...current,machines:next})
}
export function resetSimulation(){
  const base=start()
  update({...base,machines:base.machines.map((m,i)=>restore(m,i,0))})
}
