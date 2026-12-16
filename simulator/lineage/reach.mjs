// Tail Copy link lengths, metres and radians. The tail base is fixed
// relative to the head throughout every bead, including the first one.
const {sin,cos,hypot,acos,atan2,min,max}=Math
const upper=.150417552167292, fore=.15081922954318522

export function solveTip([x,y,z],ext=0,heading=null,grip=1,red=[0,0,0]){
  const u=hypot(x+.115,y)-.099,v=z-.055+.035*ext,d=hypot(u,v)
  const q0=atan2(y,x+.115)
  const q1=atan2(u,v)-acos(min(1,max(-1,(upper**2+d*d-fore**2)/(2*upper*d))))
  const q2=atan2(upper*cos(q1)-v,u-upper*sin(q1))
  const r=.099+upper*sin(q1)+fore*cos(q2)
  const error=hypot(-.115+r*cos(q0)-x,r*sin(q0)-y,upper*cos(q1)-fore*sin(q2)-v)
  return {red,q:[q0,q1,q2],ext,wrist:heading===null?0:heading-q0,grip,error}
}
export const printPose=(_id,p)=>solveTip(p,1)
export const gate=[.206,0,.140]
export const poised=()=>solveTip(gate)
