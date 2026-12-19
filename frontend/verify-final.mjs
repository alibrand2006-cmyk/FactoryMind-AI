import assert from 'node:assert/strict'
import {start,step,setLoad,historySeconds} from './src/factorymind/data.ts'
import {cycle,period,reach,forearm,shoulderY,beltZ} from './src/factorymind/cycle.ts'
import {frameBudget} from './src/factorymind/frameBudget.ts'

let state=start()
const prior=state.machines[0].wear
for(let n=0;n<3600;n++){
  if(n===30||n===90)state=setLoad(state,0,n===30)
  state=step(state)
  assert.equal(state.seconds,n+1)
  assert.equal(state.machines.length,6)
  for(const m of state.machines){
    assert.equal(m.series.length,historySeconds+1)
    for(const k of ['rpm','air','process','torque','wear']){
      assert(Number.isFinite(m[k])&&m[k]>=0)
      assert.equal(m.series.at(-1)[k],m[k])
    }
    if(m.status==='Running')assert(m.torque<60)
    if(m.status==='Inspect')assert(m.torque>=56)
  }
  assert.equal(state.machines[5].rpm,0)
  if(n===75)assert.equal(state.machines[0].status,'Inspect')
  if(n===145)assert.equal(state.machines[0].status,'Running')
}
assert.equal(state.machines[0].wear,prior+60)
console.log('PASS 3600 simulation ticks, load changes, bounded chart history and tool wear')
for(let i=0;i<=880;i++){
  const t=i*period/880,p=cycle(t)
  const r=reach*Math.cos(p.shoulder)+forearm*Math.cos(p.shoulder+p.elbow)
  const y=shoulderY+reach*Math.sin(p.shoulder)+forearm*Math.sin(p.shoulder+p.elbow)-.64
  assert(Math.abs(r*Math.cos(p.yaw)-beltZ)<1e-6)
  if(t>=2.45&&t<=5.95)assert(Math.abs(p.py-y)<1e-6&&Math.abs(p.px-r*Math.sin(p.yaw))<1e-6)
}
console.log('PASS 881 robot cycle samples including gripper alignment during transfer')
function run(...parts){
  const sample=frameBudget()
  let t=0
  sample(t,true)
  for(const [dt,n,visible=true] of parts)
    for(let i=0;i<n;i++){t+=dt;if(sample(t,visible))return t}
  return 0
}
assert.equal(run([33,1000]),0)
assert.equal(run([42,1000]),0)
assert.equal(run([50,79]),0)
assert.equal(run([50,80]),4000)
assert.equal(run([50,40],[32,65],[50,40]),0)
assert.equal(run([50,40],[50,200,false],[50,40]),0)
assert.equal(run([50,40],[2000,1],[50,40]),0)
console.log('PASS 7 synthetic frame pacing cases (not a GPU benchmark)')
