// A service aisle for the assistant lies between the two rows. Dimensions in metres.
export const station=Object.freeze({x:.88,y:1.405,extension:.98,bank:1.95})
const ease=(u,a,b)=>{const t=Math.max(0,Math.min(1,(u-a)/(b-a)));return t*t*t*(10+t*(6*t-15))}
const earlier=new Set(['approach','stack','smt','power','core','reader','carrier','boot'])
export function parallelState(key,f,pitch=2.4){
  const print=key==='printLinkage',carry=key==='setLinkage'
  const p=print?f:earlier.has(key)?0:1
  const u=carry?f:print||earlier.has(key)?0:1
  // Fold the membrane at the second workshop. Exit through its free port,
  // inflate on a release sheet and approach the hardware *along* the bore.
  const t=p<.82?.68*(p/.82):p<1?.68+.18*(p-.82)/.18:.86+.14*Math.min(1,u/.32)
  const x0=station.x+station.extension
  const x=x0+(pitch-x0)*ease(u,.738,.965)
  const y=station.y*(1-ease(u,.352,.735))
  const ready=u>=.965
  const phase=earlier.has(key)?'waiting':print?(p<.82?'printing':p<.88?'withdrawal':'release'):
    u<.32?'inflate':u<.352?'register':u<.735?'cross':u<.965?'seat':'ready'
  return {phase,t,x,y,ready,returning:ease(u,.278,.56),print,carry}
}

const pair={p:[2.735,-1.35,1.67],t:[.705,.65,.115],span:2.65}
const arm={p:[.347,-1.04,.735],t:[.24,0,.124],span:1.17}
const skin={p:[1.666,.355,.75],t:[1.07,1.405,.095],span:1.17}
const release={p:[2.39,-.295,1.17],t:[1.57,1.405,.104],span:1.63}
const open={p:[2.823,.321,.663],t:[2.068,1.405,.112],span:.88}
const across={p:[3.13,-.96,2.12],t:[2.238,.64,.087],span:1.96}
const arrival={p:[3.557,-.96,.605],t:[2.525,0,.136],span:1.07}
function blend(a,b,u){
  if(u<=0)return a
  if(u>=1)return b
  const mix=(x,y)=>x+u*(y-x)
  const vec=(x,y)=>x.map((a,i)=>mix(a,y[i]))
  return {p:vec(a.p,b.p),t:vec(a.t,b.t),span:mix(a.span,b.span)}
}
export function bayCamera(key,f,manual){
  // Always return fresh arrays. The main camera adds each generation's offset.
  let v=manual==='workshops'?pair:manual==='headbay'?skin:manual==='armbay'?arm:null
  if(!v&&key==='printLinkage'){
    v=f<.274?pair:f<.301?blend(pair,arm,ease(f,.274,.301)):
      f<.365?arm:f<.525?blend(arm,skin,ease(f,.365,.525)):
      f<.82?skin:f<.906?blend(skin,release,ease(f,.82,.906)):release
  }
  if(!v&&key==='setLinkage')v=f<.12?blend(release,open,ease(f,0,.12)):f<.245?open:
    f<.41?blend(open,across,ease(f,.245,.41)):f<.70?across:blend(across,arrival,ease(f,.70,.93))
  if(!v)return null
  return {p:[...v.p],t:[...v.t],span:v.span}
}
