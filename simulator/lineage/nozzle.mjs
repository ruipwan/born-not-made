// Target the original Lineage needle, with its folded crank and fixed stem.
export const mount=[-.010,0,.096]
export function poseForNozzle(x,y,z){
  const {atan2,hypot,sin,cos,acos,abs}=Math
  const ext=.7, crank=0, a=.150417552167292,b=.15081922954318522
  const dx=x-mount[0], dy=y-mount[1]
  const yaw=atan2(dy,dx), m=hypot(dx,dy)-.099
  const n=z+.055+.035*ext-mount[2]-.105, d=hypot(m,n)
  if(d>=a+b||d<=abs(a-b))throw Error('Nozzle out of reach at '+[x,y,z])
  const shoulder=atan2(m,n)-acos((a*a+d*d-b*b)/(2*a*d))
  const elbow=atan2(a*cos(shoulder)-n,m-a*sin(shoulder))
  return {q:[yaw,shoulder,elbow,-yaw],crank,ext}
}
