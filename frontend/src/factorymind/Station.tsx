import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Clone, useGLTF } from '@react-three/drei'
import type { Group } from 'three'
import { cycle, beltZ, reach, forearm, shoulderY, period } from './cycle'

export function Station({offset,paused}:{offset:number,paused:boolean}){
  const base=useGLTF('/models/fm893/base.glb')
  const feed=useGLTF('/models/fm893/feed.glb')
  const upper=useGLTF('/models/fm893/upper.glb')
  const lower=useGLTF('/models/fm893/lower.glb')
  const wrist=useGLTF('/models/fm893/wrist.glb')
  const jaw=useGLTF('/models/fm893/jaw.glb')
  const part=useGLTF('/models/fm893/part.glb')
  const turn=useRef<Group>(null!), arm=useRef<Group>(null!), link=useRef<Group>(null!)
  const level=useRef<Group>(null!), tool=useRef<Group>(null!), load=useRef<Group>(null!)
  const left=useRef<Group>(null!),right=useRef<Group>(null!)
  const time=useRef(offset)
  useFrame((_,dt)=>{
    if(!paused) time.current=(time.current+Math.min(dt,.09))%period
    const p=cycle(time.current)
    turn.current.rotation.y=p.yaw
    arm.current.rotation.x=-p.shoulder
    link.current.rotation.x=-p.elbow
    level.current.rotation.x=p.shoulder+p.elbow
    tool.current.rotation.y=-p.yaw
    left.current.position.x=-p.gap
    right.current.position.x=p.gap
    load.current.position.set(p.px,p.py,beltZ)
  })
  return <>
    <Clone object={feed.scene} position={[0,0,beltZ]}/>
    <Clone object={base.scene}/>
    <group ref={load}><Clone object={part.scene}/></group>
    <group ref={turn} position={[0,shoulderY,0]}>
      <group ref={arm}>
        <Clone object={upper.scene}/>
        <group ref={link} position={[0,0,reach]}>
          <Clone object={lower.scene}/>
          <group ref={level} position={[0,0,forearm]}>
            <group ref={tool}>
              <Clone object={wrist.scene}/>
              <group ref={left}><Clone object={jaw.scene}/></group>
              <group ref={right}><Clone object={jaw.scene}/></group>
            </group>
          </group>
        </group>
      </group>
    </group>
  </>
}
