// Digital twin of the original parallelogram. Use joint interpolation on
// free travels, and Cartesian interpolation only while the tool is in contact.
import {arm,PI,TAU,RAD,mix,clamp,ramp,entrance,forms,first,progress as P,joints,printDrop} from './model.mjs'
import {forward} from './dex.mjs'
export const packed={yaw:0,a:1*RAD,b:70*RAD,drop:77,ok:true}
export const ready=[136,197,0],aside=[215,216,135],plug=[186,218,8]
export const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
export const pivot=168,bank=391
export const parts=[
  {label:'Base · yaw drive',pad:[210,238,52],shift:[0,-12,0]},
  {label:'Upper linkage',pad:[151,238,-48],shift:[33,52,0]},
  {label:'Forearm',pad:[174,238,52],shift:[72,18,0]},
  {label:'Rotary wrist',pad:[197,238,-48],shift:[0,-37,0]}
]
export const staging=(f,i)=>ramp(f,.12+.2*i,.16+.2*i)
export function assembly(f){
  const i=clamp(Math.floor((f-.1)/.2),0,3)
  const part=parts[i],k=clamp((f-.1)/.2-i)
  const last=i?parts[i-1].pad:plug
  const approach=ramp(k,0,.33)
  const phase=TAU*ramp(k,.36,.90)
  const size=7*ramp(k,.28,.36)*(1-ramp(k,.90,1))
  const tip=blend(last,part.pad,i?approach:ramp(k,.12,.33))
  if(i){
    tip[0]+=30*Math.sin(PI*approach)
    tip[1]+=15*Math.sin(PI*approach)
  }else{
    tip[1]=mix(plug[1],253,ramp(k,0,.12))-15*ramp(k,.235,.33)
  }
  tip[0]+=size*Math.cos(phase)
  tip[2]+=size*Math.sin(phase)*(i%2?-1:1)
  return {tip,i,label:part.label,phase,wet:k>=.36&&k<=.90}
}
// A guided, horizontal transfer. The weight of the drive train stays
// on the internal shoe, never on the nozzle. The receiver rotates the
// cartridge about its mid-height only after it has cleared the lip.
export function transfer(k){
  const s=ramp(k,.12,.63),a=ramp(k,.65,.96)
  const tilt=-PI/2*(1-a)
  const centre=mix(bank-pivot,entrance-arm.x,s)
  // Dip the wide end of the base only once the last joint has
  // cleared the parent's lower lip. Roll inside the receiving shell.
  const advance=41*ramp(s,.94,1)*(1-ramp(a,0,.62))
  const dip=28*ramp(s,.93,1)*(1-ramp(a,0,.47))
  const lift=22*(1-ramp(k,.055,.12))
  const anchor=[centre-pivot*Math.sin(tilt)+advance,arm.y+pivot*(1-Math.cos(tilt))-dip-lift,0]
  const tip=blend(parts.at(-1).pad,[185,219,-102],ramp(k,0,.12))
  tip[1]=parts.at(-1).pad[1]+5*ramp(k,0,.016)-24*ramp(k,.06,.12)
  tip[0]+=39*s
  return {anchor,tilt,tip,s}
}
export function posture(q0,q1,f){
  const out={ok:q0.ok&&q1.ok}
  for(const key of ['yaw','a','b','drop'])out[key]=mix(q0[key],q1[key],f)
  return out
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
  const [x,y,z]=forward(q)
  return [x+arm.x,y+arm.y,z]
}
export const short=t=>joints(...t,arm.short)
const tool=m=>joints(12+m.x,m.z,-m.y,printDrop(m.z))
const rest=short(ready),safe=short(aside)
export function command(cue,f,cur,last,next){
  let q=rest,c=0
  switch(cue.key){
    case 'seed':
      q=posture(rest,tool(next),ramp(f,.39,1));c=next.c*ramp(f,.39,1);break
    case 'print':
      q=tool(cur);c=cur.c;break
    case 'cure': {
      const raised=short([Math.max(114,last.x+12),187,-last.y])
      q=f<.39?posture(tool(last),raised,ramp(f,0,.39)):posture(raised,safe,ramp(f,.39,.86))
      c=last.c*(1-ramp(f,0,.52));break
    }
    case 'release':
      q=posture(safe,short(plug),ramp(f,.82,1));break
    case 'fill':
      q=f<.94?posture(short(plug),safe,ramp(f,.78,.91)):
        posture(safe,cue.tail?short(plug):rest,ramp(f,.98,1));break
    case 'build': {
      const step=assembly(f)
      q=short(step.tip)
      // Circular gasket bead. Keep the side port parked away from the work.
      c=0
      break
    }
    case 'seat':
      q=short(transfer(f).tip);break
    case 'turn':
      q=posture(short(transfer(1).tip),tool(next),ramp(f,.48,1));c=next.c*ramp(f,.48,1);break
    case 'live':
      if(next){q=posture(rest,tool(next),ramp(f,.6,1));c=next.c*ramp(f,.6,1)}
      break
  }
  return {q,tip:fk(q),c}
}