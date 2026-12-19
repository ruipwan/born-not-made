// The four fixed head cells share the arm line's glass datum. SI units.
export const station=Object.freeze({x:.88,y:1.405,extension:.98,bank:1.95})
const clamp=u=>Math.max(0,Math.min(1,u))
const ease=(u,a,b)=>{const t=clamp((u-a)/(b-a));return t*t*t*(10+t*(6*t-15))}
const earlier=new Set(['approach','stack','smt','power','core','reader','carrier','boot'])
// Advance a little on each pressure pulse. A small overlap between pulses
// maintains compression on the back of the pleats without a return stroke.
export function pressure(t,n){
  const q=clamp(t)*n
  const i=Math.floor(q),f=q-i
  return .33*clamp(t)+.67*(i+ease(f,0,1))/n
}
// Inflation in the two lower lands alternates the contact pressure on
// glass. The prescribed travel assumes directional friction at that seam.
// Only a small elastic response is transmitted to the inflated shell.
function walk(t,n,length){
  const p=clamp(t),q=ease(p,0,1)
  const a=.71*p+.29*q
  const travel=length*(.54*q+.46*pressure(a,n))
  const pulse=.011*Math.sin(2*Math.PI*n*a)*Math.sin(Math.PI*p)**2
  return {travel,stretch:1+pulse}
}
export function parallelState(key,f,pitch=2.4){
  const print=key==='printLinkage',carry=key==='setLinkage'
  const p=print?f:earlier.has(key)?0:1
  const u=carry?f:print||earlier.has(key)?0:1
  const t=p<.82?.68*(p/.82):p<1?.68+(p-.82):.86+.14*Math.min(1,u/.32)
  const x0=station.x+station.extension
  const lateral=walk((u-.352)/.383,9,station.y)
  const axial=walk((u-.738)/.227,4,pitch-x0)
  const x=x0+axial.travel, y=station.y-lateral.travel
  const ready=u>=.965
  const phase=earlier.has(key)?'waiting':print?(p<.82?'printing':p<.88?'withdrawal':p<.935?'press':'emerge'):
    u<.32?'inflate':u<.352?'register':u<.735?'cross':u<.965?'seat':'ready'
  return {phase,t,x,y,ready,sx:axial.stretch,sy:lateral.stretch,print,carry}
}

const pair={p:[2.735,-1.35,1.67],t:[.705,.65,.115],span:2.65}
const arm={p:[.347,-1.04,.735],t:[.24,0,.124],span:1.17}
const skin={p:[1.666,.355,.75],t:[1.07,1.405,.095],span:1.17}
const release={p:[1.997,.124,.577],t:[1.266,1.405,.108],span:1.20}
function blend(a,b,u){
  if(u<=0)return a
  if(u>=1)return b
  const mix=(x,y)=>x+u*(y-x)
  const vec=(x,y)=>x.map((a,i)=>mix(a,y[i]))
  return {p:vec(a.p,b.p),t:vec(a.t,b.t),span:mix(a.span,b.span)}
}
const rising={p:[2.758,.164,.634],t:[1.966,1.405,.146],span:1.212}
const open={p:[2.785,.266,.627],t:[2.088,1.405,.152],span:1.254}
export function bayCamera(key,f,manual){
  // Follow the leading edge in the ejection shot, then move with the
  // growing arch across the glass. The aperture and stations never move.
  let v=manual==='workshops'?pair:manual==='headbay'?skin:manual==='armbay'?arm:null
  if(!v&&key==='printLinkage'){
    v=f<.274?pair:f<.301?blend(pair,arm,ease(f,.274,.301)):
      f<.365?arm:f<.525?blend(arm,skin,ease(f,.365,.525)):
      f<.80?skin:f<.88?blend(skin,release,ease(f,.80,.88)):
      blend(release,rising,.58*ease(f,.88,1)+.42*clamp((f-.88)/.12))
  }
  if(!v&&key==='setLinkage'){
    const x=2.10+.54*clamp((f-.738)/.227),y=station.y*(1-clamp((f-.352)/.383))
    const track={p:[x+1.016,y-1.342,1.23],t:[x,y,.13],span:1.60}
    const arrival={p:[3.557,-.96,.605],t:[2.605,0,.136],span:1.288}
    v=f<.175?blend(rising,open,ease(f,0,.175)):f<.352?blend(open,track,ease(f,.2,.352)):
      blend(track,arrival,ease(f,.71,.95))
  }
  if(!v)return null
  return {p:[...v.p],t:[...v.t],span:v.span}
}
