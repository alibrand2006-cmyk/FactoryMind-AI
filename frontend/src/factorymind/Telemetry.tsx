import { useEffect, useState } from 'react'
import { snapshot } from './data'
import './telemetry.css'

const api='/api'
export function frame(paused:boolean){
  const {seconds,machines}=snapshot()
  return {seconds,paused,machines:machines.map(({name,rpm,torque,wear,air,process,status,high})=>
    ({name,rpm,torque,wear,air,process,status,high}))}
}

export function Telemetry({paused}:{paused:boolean}){
  const [state,set]=useState('Connecting')
  useEffect(()=>{
    let active=true
    let timer=0
    const controller=new AbortController()
    async function send(){
      if(!active)return
      const request=new AbortController()
      const cancel=()=>request.abort()
      controller.signal.addEventListener('abort',cancel,{once:true})
      const timeout=window.setTimeout(cancel,3000)
      let delay=paused?3000:1000
      try{
        const body=frame(paused)
        const response=await fetch(api+'/telemetry',{method:'POST',signal:request.signal,
          headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
        if(!response.ok){
          if(active)set(response.status===422?'Data rejected':'API error')
          delay=4000
        }else{
          const ack=await response.json()
          if(active)set(ack.count===6&&ack.source==='simulation'&&ack.seconds===body.seconds?'API online':'Invalid reply')
        }
      }catch{
        if(active)set('API offline')
        delay=4000
      }finally{
        window.clearTimeout(timeout)
        controller.signal.removeEventListener('abort',cancel)
        if(active)timer=window.setTimeout(send,delay)
      }
    }
    void send()
    return ()=>{active=false;controller.abort();window.clearTimeout(timer)}
  },[paused])
  return <a className="fm-api" data-ready={state==='API online'} href={api+'/machines'} target="_blank" rel="noreferrer"
    title="Open the most recent sensor snapshot"><i/>{state}</a>
}
