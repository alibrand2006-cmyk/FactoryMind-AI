// Observe rendered frames, not timer ticks. No React updates during steady motion.
export function frameBudget(){
  let start=-1,last=-1,count=0,slow=0
  return (now:number,visible:boolean)=>{
    if(!visible||last<0||now-last>1000){
      start=now
      last=visible?now:-1
      count=0
      slow=0
      return false
    }
    last=now
    count++
    const elapsed=now-start
    if(elapsed<2000)return false
    slow=count*1000/elapsed<23?slow+1:0
    start=now
    count=0
    return slow>=2
  }
}
