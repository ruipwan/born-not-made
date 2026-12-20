// Original hybrid6 dexterous linkage, lengths in metres, axes in radians.
// A rigidly seated base. The child carries the compliant pocket behind it.
export const mount=[-.115,0,.090]
export function contact(x,z){
  const {sin,cos,PI,atan2,hypot,acos}=Math
  const u=Math.min(1,Math.max(0,(x-.240)/.310))
  const pitch=.30*u*u
  const r=.047+.014+.106*u**2.15
  const tx=x-r*cos(pitch),tz=z-r*sin(pitch)
  const heading=(PI*.536)*(1-u)**1.34
  const hx=tx-.124*cos(heading)-mount[0],hy=-.124*sin(heading),hz=tz+.045-mount[2]
  const a=.150417552167292,b=.15081922954318522
  const yaw=atan2(hy,hx),m=hypot(hx,hy)-.099,n=hz-.105,d=hypot(m,n)
  if(d>=a+b)throw Error('Out of reach at '+x+' '+d)
  const shoulder=atan2(m,n)-acos((a*a+d*d-b*b)/(2*a*d))
  const elbow=atan2(a*cos(shoulder)-n,m-a*sin(shoulder))
  return {q:[yaw,shoulder,elbow,heading-yaw],p:[tx,0,tz],pitch,r,d}
}
