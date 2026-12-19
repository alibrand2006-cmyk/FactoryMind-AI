import { useFrame } from '@react-three/fiber'
import { useGLTF, Clone } from '@react-three/drei'
import { useRef, useMemo, useLayoutEffect, useSyncExternalStore } from 'react'
import { CanvasTexture, type Group, type MeshBasicMaterial, type SpriteMaterial } from 'three'
import { snapshot, subscribe } from './data'

// Display speed reduced by 24x to avoid temporal aliasing at 30 fps.
export function drive(i:number,seconds:number,paused:boolean){
  const m=snapshot().machines[i]
  const amber=m.status==='Inspect'
  const held=m.status==='Maintenance'
  return {
    radiansPerSecond:m.rpm*Math.PI/720,
    level:held?1:!m.rpm?0:amber&&!paused ? .12+.88*(.5+.5*Math.cos(seconds*2*Math.PI/1.5)):1,
    color:held?'#58c6ff':amber?'#ffad19':'#20f18c',
    y:held?2.696:amber?2.593:2.49
  }
}
export function Drive({i,paused}:{i:number,paused:boolean}){
  const {scene}=useGLTF('/models/fm833/rotor.glb')
  const shaft=useRef<Group>(null!)
  const lens=useRef<MeshBasicMaterial>(null!)
  const glow=useRef<SpriteMaterial>(null!)
  const elapsed=useRef(0)
  useSyncExternalStore(subscribe,()=>snapshot().machines[i].status)
  const initial=drive(i,0,paused)
  const halo=useMemo(()=>{
    const c=document.createElement('canvas')
    c.width=c.height=64
    const ctx=c.getContext('2d')!
    const g=ctx.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'white');g.addColorStop(.31,'rgba(255,255,255,.47)');g.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
    return new CanvasTexture(c)
  },[])
  useLayoutEffect(()=>()=>halo.dispose(),[halo])
  useFrame((_,dt)=>{
    if(!paused)elapsed.current+=Math.min(dt,.09)
    const p=drive(i,elapsed.current,paused)
    if(!paused)shaft.current.rotation.y=(shaft.current.rotation.y+Math.min(dt,.09)*p.radiansPerSecond)%(2*Math.PI)
    lens.current.opacity=p.level
    glow.current.opacity=p.level*.72
  })
  return <>
    <group position={[.07,1.69,.44]} ref={shaft}><Clone object={scene}/></group>
    <group position={[1.72,initial.y,.32]}>
      <mesh>
        <cylinderGeometry args={[.076,.076,.084,16]}/>
        <meshBasicMaterial ref={lens} transparent opacity={initial.level} color={initial.color} toneMapped={false}/>
      </mesh>
      <sprite scale={[.54,.54,1]} position={[0,0,.085]}>
        <spriteMaterial ref={glow} map={halo} color={initial.color} transparent opacity={initial.level*.72} depthWrite={false} toneMapped={false}/>
      </sprite>
    </group>
  </>
}
