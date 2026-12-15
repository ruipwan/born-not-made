// Internal arm motion in the parent's tail frame (+Y vertical).
// The same Cartesian targets drive the nozzle, the pickups and the camera.
// Component geometry is installed on the very joints that later run the cycle.
import {arm,PI,TAU,RAD,mix,clamp,ramp,entrance,forms,first,progress as P} from './model.mjs'
export const packed={yaw:0,a:151*RAD,b:-7*RAD,drop:arm.drop,ok:true}
export const nest=[82,138,0],grip=[-102,0,0],ready=[80,189,0]
export const add=(a,b)=>a.map((v,i)=>v+b[i])
export const blend=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f))
const ex=nest[0]-arm.l1*Math.cos(packed.a),ey=arm.y+arm.l1*Math.sin(packed.a)
const wx=ex-arm.l2*Math.cos(packed.b),wy=ey+arm.l2*Math.sin(packed.b)
const head=[wx-arm.wrist,wy-arm.drop,0]
export const parts=[
  {label:'Base seal',at:[82,72,0]},
  {label:'Yaw drive',at:[82,99,0],from:[57,152,-100],lift:20},
  {label:'Shoulder',at:nest,from:[23,157,95],lift:22},
  {label:'Upper link · inner',at:nest,to:[ex,ey,0],span:-31.5},
  {label:'Elbow',at:[ex,ey,0],from:[165,159,93],lift:19},
  {label:'Upper link · outer',at:[ex,ey,0],to:nest,span:31.5},
  {label:'Forearm · outer',at:[ex,ey,0],to:[wx,wy,0],span:20.5},
  {label:'Wrist & nozzle',at:[wx,wy,0],from:[151,187,-98],lift:13},
  {label:'Forearm · inner',at:[wx,wy,0],to:[ex,ey,0],span:-20.5},
  {label:'Inherited stock',at:[110,129,68],from:[95,160,93],lift:21}
]
export const closedTip=head
export const stow=(id)=>parts[id].from.map((x,i)=>i===0?x-139:id===1&&i===1?170:x)
const latch=add(nest,grip)
const high=[74,213,0]
const lift=(p,n)=>add(p,[0,n,0])
export function transfer(k){
  const raise=ramp(k,.14,.31),slide=ramp(k,.31,.76),lower=ramp(k,.66,.83)
  const anchor=[mix(nest[0],entrance-arm.x,slide),138+52*(raise-lower),0]
  const contact=add(anchor,grip)
  const release=ramp(k,.9,1)
  const tip=blend(contact,high,release)
  tip[1]+=28*Math.sin(PI*release)
  return {anchor,tip,contact,carry:k<=.9}
}
// Parametric tool centre for the wet chassis seal and rib laminations.
// The ribs bridge stiff inserts. Packaging and cure time are abbreviated.
function trace(part,f){
  if(!part.to)return [82+57*Math.cos(f*TAU*2),70+22*f,57*Math.sin(f*TAU*2)]
  const p=blend(part.at,part.to,f)
  p[1]+=14+(part.span===-20.5?3*f:0)
  p[2]=part.span
  return p
}
function sequence(i,f){
  const part=parts[i]
  if(!part.from){
    const k=ramp(f,.12,.9)
    return {tip:trace(part,k),k,dy:0,wet:f>=.12&&f<=.9}
  }
  const k=ramp(f,.24,.71)
  const dy=(i===4?5:i===7?9:19)*(ramp(f,.14,.32)-ramp(f,.61,.81))
  const tip=lift(blend(part.from,part.at,k),part.lift+dy)
  return {tip,k,dy,wet:false}
}
export function assembly(f){
  const i=Math.min(parts.length-1,Math.floor(f*parts.length))
  const local=clamp(f*parts.length-i)
  const current=sequence(i,local)
  const prev=i===0?high:sequence(i-1,1).tip
  const next=i===parts.length-1?latch:sequence(i+1,0).tip
  let tip=current.tip
  if(local<.12){
    const k=i===0?ramp(local,0,.12):.5+.5*ramp(local,0,.12)
    tip=blend(prev,tip,k);tip[1]+=Math.min(19,Math.max(0,236-tip[1]))*Math.sin(PI*k)
  }
  if(local>.9){
    if(i===parts.length-1){
      const mid=[latch[0],158,68]
      tip=local<.95?blend(tip,mid,ramp(local,.9,.95)):blend(mid,next,ramp(local,.95,1))
      return {...current,i,tip,label:parts[i].label}
    }
    const k=.5*ramp(local,.9,1)
    tip=blend(tip,next,k);tip[1]+=Math.min(19,Math.max(0,236-tip[1]))*Math.sin(PI*k)
  }
  return {...current,i,tip,label:parts[i].label}
}
export function posture(q,live){
  const v={...q}
  for(const key of ['yaw','a','b','drop'])v[key]=mix(packed[key],q[key],live)
  return v
}
// One packet represents one set of sealed electronics and drives.
// A parent's arm never leaves its base. Only uncommitted sets pass on.
export function reserves(time){
  const sets=Array(forms.length).fill(0)
  let seated=0
  for(let i=1;i<forms.length;i++){
    const load=P(time,i,'build',true)
    if(load<1){sets[i-1]=forms.length-seated;return {sets,seated}}
    seated++
  }
  sets[forms.length-1]=1
  return {sets,seated}
}
export function testStroke(id,now){
  // Every body repeats the first contour. The youngest begins.
  const f=clamp((now-first(forms.length-1,'chorus',true).start-(forms.length-id-1)*1.72)/8)
  return {phase:f,approach:ramp(f,0,.18),mark:clamp((f-.18)/.82)}
}
export function fk(q){
  const r=arm.wrist+arm.l1*Math.cos(q.a)+arm.l2*Math.cos(q.b)
  return [arm.x+r*Math.cos(q.yaw),arm.y+arm.l1*Math.sin(q.a)+arm.l2*Math.sin(q.b)-q.drop,-r*Math.sin(q.yaw)]
}


// Command relative to the tail seam. One tip throughout the cycle.
export function command(cue,f,cur,last,next){
  const toBead=m=>[12+m.x,m.z,-m.y]
  const out={tip:ready,c:0}
  const initial=[7,231,0]
  switch(cue.key){
    case 'seed':
      out.tip=blend(ready,toBead(next),ramp(f,.39,1))
      out.c=next.c*ramp(f,.4,1)
      out.tip[2]+=26*Math.sin(TAU*f)*Math.sin(PI*f)
      break
    case 'print':
      out.tip=toBead(cur);out.c=cur.c;break
    case 'cure':
      out.tip=toBead(last);out.tip[1]+=18*ramp(f,0,.32)
      out.tip=blend(out.tip,initial,ramp(f,.35,.96));out.c=last.c*(1-ramp(f,0,.93))
      break
    case 'release':
      out.tip=blend(initial,[197,169,0],ramp(f,.51,1));break
    case 'fill':
      out.tip=blend([197,169,0],cue.tail?high:ready,ramp(f,.68,1));out.c=cue.tail?180*ramp(f,.7,1):0;break
    case 'build':
      out.tip=assembly(f).tip;out.c=180;break
    case 'seat':
      out.tip=transfer(f).tip;out.c=180;break
    case 'turn':
      out.tip=blend(high,toBead(next),ramp(f,.59,1));out.c=mix(180,next.c,ramp(f,.08,.95));break
    case 'live':
      if(next){out.tip=blend(ready,toBead(next),ramp(f,.6,1));out.c=next.c*ramp(f,.6,1)}
      break
  }
  return out
}
