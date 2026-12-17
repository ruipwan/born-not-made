// Pose of the right partner's dock in the departing chamber's frame.
// The body drives backwards on both bends, then forwards to dock.
const {PI,atan2,cos,sin,min,max}=Math
const start=.48,next=start+1.80,lane=.59,clear=1.38,wait=2.90
const ease=t=>t*t*t*(10+t*(-15+6*t))

export function partnerMotion(J,k,f){
  const u=ease(min(1,max(0,f)))
  if(k==='tail_print')return [wait,0,PI]
  if(k==='tail_cure')return [wait+(next-wait)*u,0,PI]
  if(k==='tail_birth'||k==='drivein'||k==='join')return [next,0,PI]
  if(k!=='clear'&&k!=='exit')return [start,0,PI]

  // Begin each bend after the whole arm clears the port. Prescribe the
  // axle path y(x) and take its tangent so neither wheel slides sideways.
  const leaving=k==='clear',end=leaving?clear:wait,begin=leaving?start:clear
  const lead=-(J.base[0]+.005),span=.63
  const x=begin+lead+(end-begin)*u
  const t=min(1,max(0,1+(x-end-lead)/span))
  const dy=leaving?lane:-lane,y=(leaving?0:lane)+dy*ease(t)
  const a=atan2(dy*30*t*t*(1-t)**2,span)
  return [x-lead*cos(a),y-lead*sin(a),PI+a]
}
