import { useLayoutEffect,useMemo } from 'react'
import { TextureLoader, CanvasTexture, SRGBColorSpace, EquirectangularReflectionMapping } from 'three'
import { useLoader, useThree } from '@react-three/fiber'

function make(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d')!)
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  return map
}

// A low resolution studio environment supplies reflections without an external HDR download.
export function Reflections(){
  const scene=useThree(s=>s.scene)
  useLayoutEffect(()=>{
    const env=make(512,256,c=>{
      const grad=c.createLinearGradient(0,0,0,256)
      for(const [at,tint] of [[0,'#879099'],[.32,'#dfe6ea'],[.5,'#8c979e'],[.56,'#414950'],[1,'#a3a5a4']] as const){
        grad.addColorStop(at,tint)
      }
      c.fillStyle=grad;c.fillRect(0,0,512,256)
      for(let i=0;i<16;i++){
        const x=i*32
        c.fillStyle='#313c43';c.fillRect(x,80,3,56)
        c.fillStyle='#f6fcff';c.fillRect(x+3,83,27,24);c.fillRect(x+3,109,27,17)
        c.fillStyle='#ffffff';c.fillRect(x,42,26,10)
        if(i%4===1||i%4===2){
          c.fillStyle='#cfdfeb';c.fillRect(x,58,28,17)
          c.fillStyle='#51636d';c.fillRect(x+12,58,2,17)
        }
      }
    })
    env.mapping=EquirectangularReflectionMapping
    scene.environment=env
    scene.environmentIntensity=.55
    return ()=>{scene.environment=null;env.dispose()}
  },[scene])
  return null
}

// Lighting baked against stationary fixtures only. Moving arms and parts stay live.
const floorMap=(wide:boolean)=>'/models/fm893/'+(wide?'overview':'aisle')+'.jpg'
useLoader.preload(TextureLoader,floorMap(true))
export function Concrete({wide}:{wide:boolean}){
  const map=useLoader(TextureLoader,floorMap(wide))
  const gl=useThree(s=>s.gl)
  useLayoutEffect(()=>{
    map.colorSpace=SRGBColorSpace
    map.anisotropy=Math.min(4,gl.capabilities.getMaxAnisotropy())
    map.needsUpdate=true
  },[map,gl])
  return <mesh position={[0,.003,0]} rotation-x={-Math.PI/2}>
    <planeGeometry args={[wide?29:24,36]}/>
    <meshStandardMaterial map={map} roughness={.34} metalness={.12}/>
  </mesh>
}
export function Contact({w,d}:{w:number,d:number}){
  const map=useMemo(()=>make(128,128,c=>{
    c.filter='blur(9px)';c.fillRect(19,19,90,90)
    c.filter='blur(3px)';c.fillRect(23,23,82,82)
  }),[])
  useLayoutEffect(()=>()=>map.dispose(),[map])
  return <mesh rotation-x={-Math.PI/2} position={[.04,.009,.035]}>
    <planeGeometry args={[w*1.5,d*1.55]}/><meshBasicMaterial map={map} transparent opacity={.61} depthWrite={false}/>
  </mesh>
}
