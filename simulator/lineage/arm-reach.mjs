// Original hybrid6 linkage. All lengths in metres, all angles in radians.
// This datum is bolted into the dry bay. It never follows the child.
export const mount=[-.010,0,.096]

export function contact(x,z,gap=0){
  const {cos,sin,hypot,PI,acos,atan2}=Math
  const u=Math.min(1,Math.max(0,(x-.240)/.310))
  const pitch=.30*u*u
  // The pin centre sits 0.85 mm behind the exposed face of the 7.15 mm
  // soft seat on the 47 mm rear land. Positive gap unseats it axially.
  const r=.055
  const tx=x-(r+gap)*cos(pitch),tz=z-(r+gap)*sin(pitch)

  // Rotate the existing wrist as it comes round the capsule. Its original
  // hinged 120 mm crank opens the last 6.5 degrees to clear the inner shell.
  const heading=92*PI/180*(1-u)**1.15
  const tilt=6.5*PI/180*(1-u)**1.35
  const crank=1-tilt/(PI/2)
  const reach=.004+.120*cos(tilt)+.015*sin(tilt)
  const hx=tx-reach*cos(heading)-mount[0]
  const hy=-reach*sin(heading)-mount[1]
  const hz=tz+.030+.015*cos(tilt)-.120*sin(tilt)-mount[2]

  const a=.150417552167292,b=.15081922954318522
  const yaw=atan2(hy,hx),m=hypot(hx,hy)-.099,n=hz-.105,d=hypot(m,n)
  if(d>=a+b||d<=Math.abs(a-b))throw Error('Out of reach at '+x+' '+d)
  const shoulder=atan2(m,n)-acos((a*a+d*d-b*b)/(2*a*d))
  const elbow=atan2(a*cos(shoulder)-n,m-a*sin(shoulder))
  return {q:[yaw,shoulder,elbow,heading-yaw],p:[tx,0,tz],pitch,r,d,crank}
}
