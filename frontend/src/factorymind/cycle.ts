// Coordinates in metres. The workpiece origin is its bottom face.
export const reach = 1.46
export const forearm = 1.32
export const beltZ = 1.46
export const shoulderY = .74
export const period = 8.8
function ease(t:number,a:number,b:number){
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return k*k*k*(10+k*(-15+6*k))
}
export function cycle(seconds:number){
  const t=seconds%period
  const f=(a:number,b:number)=>ease(t,a,b)
  const carry=f(3.35,5.05)
  const x=-.94+1.88*(carry-f(7,8.8))
  const lift=f(2.45,3.35)-f(5.05,5.95)
  const height=.9+.65*(1-f(1.35,2.2)+lift+f(6.2,7))
  const gap=.35-.095*(f(2.2,2.45)-f(5.95,6.2))
  const px=-2.17+1.23*f(0,1.35)+1.88*carry+1.23*f(6.2,7.6)
  const py=.9+.65*lift
  const r=Math.hypot(x,beltZ), h=height+.64-shoulderY
  const elbow=-Math.acos((r*r+h*h-reach**2-forearm**2)/(2*reach*forearm))
  const shoulder=Math.atan2(h,r)-Math.atan2(forearm*Math.sin(elbow),reach+forearm*Math.cos(elbow))
  return {yaw:Math.atan2(x,beltZ),shoulder,elbow,px,py,gap}
}
