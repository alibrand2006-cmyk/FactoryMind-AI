import { useState } from 'react'
import { historySeconds, type Machine, type Sample } from './data'
const metrics = {
  rpm:['Spindle speed','rpm',25],torque:['Torque','Nm',2],wear:['Tool wear','min',1],
  air:['Air temperature','K',.25],process:['Process temperature','K',.25],
} as const
type Key=keyof Sample
export default function Trend({m,machines,pick}:{m:Machine,machines?:Machine[],pick?:(index:number)=>void}){
  const [key,select]=useState<Key>('rpm')
  const [point,set]=useState<number|null>(null)
  const [title,unit,step]=metrics[key]
  const values=m.series.map(s=>s[key])
  const max=Math.max(...values),min=Math.min(...values)
  const tick=Math.max(step,Math.ceil((max-min)/(2*step))*step)
  // Keep the zero baseline useful when a spindle stops during the two-minute window.
  const zeroBased=min===0&&max>0
  const interval=zeroBased?Math.ceil(max/(4*step))*step:tick
  const bottom=zeroBased?0:Math.max(0,Math.floor(((min+max)/2)/tick)*tick-2*tick)
  const y=(v:number)=>100-(v-bottom)*25/interval
  const end=historySeconds
  const at=point??end
  const path=values.map((v,i)=>[i*8,y(v)].join(',')).join(' ')
  const read=values[at].toLocaleString('en-US',{minimumFractionDigits:step===25||step===1?0:1})
  return <section className="fm-card fm-chart">
    <div className="fm-chart-head">
      {!machines&&<h2>{m.name}</h2>}
      <select style={machines?{width:({rpm:'9.3em',torque:'6em',wear:'7em',air:'10.6em',process:'13em'})[key]}:undefined} value={key} aria-label="Chart sensor" onChange={e=>{select(e.target.value as Key);set(null)}}>
        {(Object.keys(metrics) as Key[]).map(k=><option key={k} value={k}>{metrics[k][0]}</option>)}
      </select>
      {machines&&pick&&<select aria-label="Chart machine" value={m.name} onChange={e=>{pick(e.target.selectedIndex);set(null)}}>
        {machines.map(v=><option key={v.name}>{v.name}</option>)}
      </select>}
      <b>{at!==end?(end-at)+'s ago · ':''}{read} {unit}</b>
    </div>
    <div className="fm-plot">
      {(machines?[0,2,4]:[0,1,2,3,4]).map(i=><div key={i} style={{top:i*25+'%'}}><span>{bottom+(4-i)*interval}</span></div>)}
      <svg viewBox="0 0 960 100" aria-label={title+' over the last two simulated minutes'} preserveAspectRatio="none" onPointerLeave={()=>set(null)}
        onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();set(Math.max(0,Math.min(end,Math.round((e.clientX-r.left)*end/r.width))))}}>
        <polygon points={'0,100 '+path+' 960,100'} fill="#007d7419"/>
        <polyline points={path} stroke="#007d74" strokeWidth="1.7" vectorEffect="non-scaling-stroke" fill="none"/>
        {point!==null&&<line x1={point*8} x2={point*8} y2="100" stroke="#596570"/>}
      </svg>
      {machines&&<em style={{top:y(values[end])+'%'}}/>}
    </div>
    <div className="fm-axis">{['−2 min','−90 s','−60 s','−30 s','Now'].map(t=><span key={t}>{t}</span>)}</div>
  </section>
}
