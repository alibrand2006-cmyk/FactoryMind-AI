import { useCallback, useEffect, useRef, useState } from 'react'
import { snapshot, subscribe, type Sample } from './data'

export type Inputs=Sample & {product_type:string}
type Named={name:string,inputs:Inputs}
export type Score=Named & {prediction:0|1,class_1_score:number}
export type RecordRow=Score & {source:string,seconds:number,id:number}
const endpoint='/api/predict'
const preference='factorymind.products.v1'
function empty():string[]{
  try{
    const saved=JSON.parse(localStorage.getItem(preference)||'[]')
    return snapshot().machines.map((m,i)=>m.rpm&&['L','M','H'].includes(saved[i])?saved[i]:'')
  }catch{return Array<string>(6).fill('')}
}
export function batchInputs(types:string[],only?:number){
  const {machines,seconds}=snapshot()
  const samples:Named[]=[]
  machines.forEach(({rpm,torque,wear,air,process,name},i)=>{
    if(rpm>0&&types[i]&&(only===undefined||only===i)){
      samples.push({name,inputs:{product_type:types[i],rpm,torque,wear,air,process}})
    }
  })
  return {seconds,samples}
}
export function usePredictions(frozen:boolean){
  const [types,setTypes]=useState(empty)
  useEffect(()=>{
    try{localStorage.setItem(preference,JSON.stringify(types))}catch{/* Storage may be disabled. */}
  },[types])
  const [history,save]=useState<RecordRow[]>([])
  const [latest,store]=useState<Record<string,RecordRow>>({})
  const [auto,toggle]=useState(true)
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const active=useRef<AbortController|null>(null)
  const sequence=useRef(0)
  const cancel=useCallback(()=>{
    active.current?.abort()
    active.current=null
  },[])
  useEffect(()=>cancel,[cancel])
  useEffect(()=>{
    let keys=snapshot().machines.map(m=>m.serviceKey)
    return subscribe(()=>{
      const fleet=snapshot().machines
      if(!fleet.some((m,i)=>keys[i]!==m.serviceKey))return
      const changed=fleet.filter((m,i)=>keys[i]!==m.serviceKey)
      keys=fleet.map(m=>m.serviceKey)
      cancel();wait(false);report('')
      store(prev=>{
        const next={...prev}
        for(const m of changed)delete next[m.name]
        return next
      })
    })
  },[cancel])
  function reset(){
    cancel();wait(false);report('');save([]);store({})
  }
  function assign(type:string,index?:number){
    cancel();wait(false);report('')
    setTypes(prev=>prev.map((v,i)=>(index===undefined||index===i)&&snapshot().machines[i].rpm>0?type:v))
    store(prev=>{
      if(index===undefined)return {}
      const next={...prev}
      delete next[snapshot().machines[index].name]
      return next
    })
  }
  const run=useCallback(async(source:'Auto'|'On demand'|'Manual',only?:number,custom?:Inputs)=>{
    if(active.current)return
    const {seconds,samples}=batchInputs(types,only)
    if(!custom&&!samples.length)return
    const controller=new AbortController()
    active.current=controller
    wait(true);report('')
    const timer=window.setTimeout(()=>controller.abort(),15000)
    try{
      const res=await fetch(endpoint+(custom?'?sample_time='+seconds:'/batch'),{
        method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify(custom??{seconds,samples,source})})
      if(!res.ok)throw Error(res.status===503?'Model unavailable · check /api/model':res.status===422?'Invalid sensor inputs':'Prediction API · HTTP '+res.status)
      const data=await res.json()
      if(active.current!==controller)return
      const rows:Score[]=custom?[{...data,name:'Manual'}]:data.results
      if(!Array.isArray(rows)||rows.length!==(custom?1:samples.length)||
        rows.some((r,i)=>!r.inputs||(!custom&&r.name!==samples[i].name)||
        ![0,1].includes(r.prediction)||!Number.isFinite(r.class_1_score)||r.class_1_score<0||r.class_1_score>1))
        throw Error('Unexpected model response')
      const entries=rows.map(r=>({...r,seconds,source,id:++sequence.current}))
      save(prev=>[...entries,...prev].slice(0,200))
      if(!custom)store(prev=>({...prev,...Object.fromEntries(entries.map(r=>[r.name,r]))}))
    }catch(e){
      if(active.current===controller)report(controller.signal.aborted?'Prediction timed out':e instanceof TypeError?'Prediction API offline':e instanceof Error?e.message:'Prediction failed')
    }finally{
      window.clearTimeout(timer)
      if(active.current===controller){active.current=null;wait(false)}
    }
  },[types])
  useEffect(()=>{
    if(!auto||frozen||!types.some(Boolean))return
    const check=()=>{if(!document.hidden)void run('Auto')}
    const first=window.setTimeout(check,150)
    const interval=window.setInterval(check,5000)
    return ()=>{window.clearTimeout(first);window.clearInterval(interval)}
  },[auto,frozen,run,types])
  return {types,assign,history,latest,auto,toggle,busy,error,run,reset,frozen}
}
export type Monitor=ReturnType<typeof usePredictions>
