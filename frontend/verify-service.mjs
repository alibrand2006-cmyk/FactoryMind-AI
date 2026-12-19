// Standalone simulator checks for Node 24+ using disposable in-memory storage.
import assert from 'node:assert/strict'
import {snapshot,update,step,syncWork,setLoad,resetSimulation} from './src/factorymind/data.ts'
const mem=new Map()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)
}})
const cnc=i=>snapshot().machines[i-1]
const tick=n=>{for(let j=0;j<n;j++)update(step(snapshot()))}
const row={name:'CNC-04',id:2,state:'Pending',wear_at_start:null,wear_after:null}
syncWork([row])
assert(cnc(4).rpm>0)
update(setLoad(snapshot(),3,true))
tick(10)
const wear=cnc(4).wear
const heat=cnc(4).process
const other=cnc(1).wear
const hold={...row,state:'In Progress',wear_at_start:wear}
syncWork([hold])
assert.equal(cnc(4).status,'Maintenance')
assert.equal(cnc(4).rpm+cnc(4).torque,0)
update(setLoad(snapshot(),3,true))
assert(!cnc(4).high)
tick(120)
assert.equal(cnc(4).wear,wear)
assert(cnc(4).process<heat)
assert.equal(cnc(1).wear,other+2)
assert.equal(cnc(6).status,'Idle')
console.log('PASS CNC-04 stopped and cooled while CNC-01 kept running')
resetSimulation()
assert.equal(cnc(4).status,'Maintenance')
syncWork([{...hold,state:'Completed',wear_after:wear}])
assert(cnc(4).rpm>0&&!cnc(4).high)
assert.equal(cnc(4).wear,wear)
console.log('PASS reset during service and inspection-only restart')
syncWork([{...hold,id:3}])
const done={...hold,id:3,state:'Completed',wear_after:0}
syncWork([done])
assert.equal(cnc(4).wear,0)
for(let j=0;j<12;j++){tick(5);syncWork([done])}
assert.equal(cnc(4).wear,1)
resetSimulation()
assert.equal(cnc(4).wear,1)
console.log('PASS replacement, repeated sync and wear persistence')
syncWork([done,{...hold,id:4,name:'CNC-06'}])
assert.equal(cnc(6).status,'Maintenance')
syncWork([done,{...done,id:4,name:'CNC-06'}])
assert.equal(cnc(6).status,'Idle')
console.log('PASS idle machine stays idle after service')
