import { frameBudget } from './frameBudget'
import { Component, Suspense, useSyncExternalStore, useEffect, useLayoutEffect, useMemo, useState, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Clone, OrbitControls, useGLTF, Html } from '@react-three/drei'
import { Vector3, CanvasTexture, PerspectiveCamera, SRGBColorSpace } from 'three'
import { Drive } from './Drives'
import { Station } from './Station'
import { Concrete, Contact, Reflections } from './Finish'
import { snapshot, subscribe, type View } from './data'

type Props={view:View, index:number, choose:(i:number)=>void, reset:number,paused:boolean,detail:boolean}
// Start independent GLBs together, using the same loader cache as each component.
for(const path of ['fm894/wide','fm893/mill','fm833/rotor',
  'fm893/base','fm893/feed','fm893/upper','fm893/lower','fm893/wrist','fm893/jaw','fm893/part']){
  useGLTF.preload('/models/'+path+'.glb')
}
const machines=snapshot().machines
type Anchors={current:(HTMLButtonElement|null)[]}
function cell(i:number,wide:boolean):[number,number,number]{
  return wide?[(i%3-1)*5.75,0,i<3?0:-8.1]:[i<3?-3.94:3.94,0,-5.8*(i%3)]
}

// The DOM lives outside WebGL so paused motion never hides an active status.
function Tag({i,choose,anchors}:{i:number,choose:Props['choose'],anchors:Anchors}){
  const status=useSyncExternalStore(subscribe,()=>snapshot().machines[i].status)
  return <button ref={node=>{anchors.current[i]=node}} className="fm-flag"
    hidden={status!=='Inspect'&&status!=='Maintenance'} data-state={status}
    onClick={()=>choose(i)}>{machines[i].name} <span>· {status}</span></button>
}
function ProjectTags({wide,anchors}:{wide:boolean,anchors:Anchors}){
  const points=useMemo(()=>machines.map((_,i)=>{
    const [x,,z]=cell(i,wide)
    return new Vector3(x,2.76,z)
  }),[wide])
  const point=useMemo(()=>new Vector3(),[])
  const invalidate=useThree(s=>s.invalidate)
  useLayoutEffect(()=>{invalidate();return subscribe(()=>invalidate())},[invalidate,wide])
  useFrame(({camera,size})=>{
    camera.updateMatrixWorld()
    points.forEach((anchor,i)=>{
      const node=anchors.current[i]
      if(!node)return
      point.copy(anchor).project(camera)
      const x=Math.round((1+point.x)*size.width/2)
      const y=Math.round((1-point.y)*size.height/2)
      const visible=point.z<1&&point.z> -1&&x>0&&x<size.width&&y>0&&y<size.height+16
      const pos='translate3d('+Math.max(79,Math.min(size.width-79,x))+'px,'+Math.max(49,y)+'px,0) translate(-50%,-100%)'
      if(node.style.transform!==pos)node.style.transform=pos
      const visibility=visible?'visible':'hidden'
      if(node.style.visibility!==visibility)node.style.visibility=visibility
    })
  })
  return null
}
function Camera({view,reset,detail}:Pick<Props,'view'|'reset'|'detail'>){
  const {camera,size,invalidate}=useThree()
  const solo=view==='Machines', wide=view==='Overview'
  const z=detail ? .44:solo?0:-3.5, y=detail?1.39:solo?1.33:wide?1.55:1.38, x=detail ? .07:0
  useLayoutEffect(()=>{
    if(!(camera instanceof PerspectiveCamera))return
    const aspect=size.width/Math.max(1,size.height)
    camera.fov=2*Math.atan(Math.max(detail ? .236 : solo ? .197 : wide ? .245 : .285,(solo ? .30 : wide ? .978 : .835)/aspect))*180/Math.PI
    if(detail)camera.position.set(.46,1.51,2.82)
    else camera.position.set(solo?3.45:0,solo?2.6:wide?5.1:5.88,solo?10.3:wide?14.6:14.45)
    camera.lookAt(x,y,z)
    camera.updateProjectionMatrix()
    invalidate()
  },[camera,invalidate,size.width,size.height,solo,wide,x,y,z,reset,detail])
  return <OrbitControls key={view+reset+String(detail)} target={[x,y,z]} enablePan={false} enableDamping={false}
    minDistance={detail?1.65:solo?4.2:6} maxDistance={detail?4:solo?18:19} maxPolarAngle={detail?1.7:1.54}
    minPolarAngle={detail?1.33:solo ? .15 : 1.325} minAzimuthAngle={detail?-.52:solo?-Infinity:-.48} maxAzimuthAngle={detail ? .52:solo?Infinity:.48}/>
}

function MachineBody({i,paused}:{i:number,paused:boolean}){
  const {scene}=useGLTF('/models/fm893/mill.glb')
  const plate=useMemo(()=>{
    const c=document.createElement('canvas')
    c.width=512;c.height=128
    const ctx=c.getContext('2d')!
    ctx.fillStyle='#f5fafa';ctx.font='bold 111px Arial';ctx.textAlign='center'
    ctx.fillText(machines[i].name,256,103)
    const t=new CanvasTexture(c)
    t.colorSpace=SRGBColorSpace
    return t
  },[i])
  useLayoutEffect(()=>()=>plate.dispose(),[plate])
  return <>
    <Clone object={scene}/>
    <Drive i={i} paused={paused}/>
    <mesh position={[-1.58,1.866,1.116]}><planeGeometry args={[.82,.205]}/><meshBasicMaterial map={plate} transparent/></mesh>
    <Contact w={4.14} d={2.15}/>
  </>
}

function WatchFrames({reduce}:{reduce:()=>void}){
  const sample=useMemo(()=>frameBudget(),[])
  const done=useRef(false)
  useFrame(()=>{
    if(!done.current&&sample(performance.now(),!document.hidden)){
      done.current=true
      reduce()
    }
  })
  return null
}

function MotionClock(){
  const invalidate=useThree(s=>s.invalidate)
  useEffect(()=>{
    const timer=window.setInterval(()=>{if(!document.hidden)invalidate()},1000/30)
    return ()=>window.clearInterval(timer)
  },[invalidate])
  return null
}

function Room({wide,paused}:{wide:boolean,paused:boolean}){
  const hall=useGLTF(wide?'/models/fm894/wide.glb':'/models/fm894/aisle.glb')
  const cells=wide?[[9.78,-.32,1.68],[-9.78,-.32,-1.68]]:[[6.95,.12,1.56],[-6.95,.12,-1.56]]
  return <>
    <Clone object={hall.scene}/>
    <Concrete wide={wide}/>
    {cells.map(([x,z,angle],i)=><group key={i} position={[x,0,z]} rotation-y={angle}>
      <Contact w={1} d={1}/>
      <group position={[0,0,1.46]}><Contact w={4.9} d={.95}/></group>
      <Station offset={i===0?3.6:0} paused={paused}/>
    </group>)}

  </>
}

function FirstFrame(){
  useEffect(()=>{
    if(performance.getEntriesByName('FactoryMind initial 3D').length)return
    let frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>{
        const mark=performance.mark('FactoryMind initial 3D')
        console.info('[FactoryMind] First 3D scene mounted + two animation frames since navigation:',Math.round(mark.startTime),'ms')
      })
    })
    return ()=>cancelAnimationFrame(frame)
  },[])
  return null
}

function Models({view,index,choose,paused,anchors,reduce}:Props & {anchors:Anchors,reduce:(()=>void)|undefined}){
  const solo=view==='Machines', wide=view==='Overview'
  return <>
    <FirstFrame/>
    {!solo&&!paused&&reduce&&<WatchFrames key={view} reduce={reduce}/>}
    {!solo&&<ProjectTags wide={wide} anchors={anchors}/>}
    {!paused&&(!solo||machines[index].rpm>0)&&<MotionClock/>}
    {solo?<mesh rotation-x={-Math.PI/2}><planeGeometry args={[100,100]}/><meshStandardMaterial color="#d8dade"/></mesh>:<Room wide={wide} paused={paused}/>}
    {machines.map((m,i)=>solo&&i!==index?null:
      <group key={m.name} position={solo?[0,0,0]:cell(i,wide)}
        onClick={e=>{e.stopPropagation();if(!solo&&e.delta<5)choose(i)}}>
        <MachineBody i={i} paused={paused}/>
      </group>)}
  </>
}
class Boundary extends Component<{children:ReactNode}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<p className="fm-error">3D unavailable. Check WebGL and public/models/fm82 through public/models/fm894, then reload.</p>:this.props.children}
}
export default function Scene(props:Props){
  const anchors=useRef<(HTMLButtonElement|null)[]>([])
  // One fallback per mounted scene avoids oscillation. Text, controls, stills
  // and the single-machine inspector always stay at full resolution.
  const [limited,setLimited]=useState(false)
  const low=limited&&!props.paused&&props.view!=='Machines'
  return <Boundary><Canvas frameloop="demand" dpr={low?0.85:1} gl={{antialias:true,toneMapping:0}} camera={{near:.05,far:95}}>
    <color attach="background" args={[props.view==='Machines'?'#ebecee':'#d3e2eb']}/>
    <Reflections/>
    {props.view==='Machines'&&<pointLight position={[.08,1.96,.93]} intensity={.48} distance={1.58} decay={1.4} color="#fcf5dd"/>}
    <hemisphereLight args={['#ffffff','#b5aea4',1.08]}/>
    <directionalLight position={props.view==='Machines'?[-5,8,5]:[-9,7,4]} color="#fff6eb" intensity={props.view==='Machines'?1.9:2.24}/>
    <directionalLight position={[6,4,-3]} color="#e6efff" intensity={props.view==='Machines' ? .87:1.04}/>
    {props.view!=='Machines'&&<directionalLight position={[1,2,8]} color="#f4fbff" intensity={.42}/>}
    <Camera view={props.view} reset={props.reset} detail={props.detail}/>
    <Suspense fallback={<Html center><span className="fm-loading" role="status">Preparing factory floor…</span></Html>}><Models {...props} anchors={anchors} reduce={limited?undefined:()=>setLimited(true)}/></Suspense>
  </Canvas>
    {props.view!=='Machines'&&<div className="floor-tags">{machines.map((m,i)=>
      <Tag key={m.name} i={i} choose={props.choose} anchors={anchors}/>)}</div>}
  </Boundary>
}
