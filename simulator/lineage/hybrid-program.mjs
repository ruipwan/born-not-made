// A hybrid birth uses the existing mechanical score, plus pauses at four
// exact hand-off poses. The parent arm is solved in its own tail frame.
import {solveTip} from './reach.mjs?v=fold1'
import {clearanceCrank} from './wrist-clearance.mjs?v=pair2'
import {sharedShellShape} from './twins-shell.mjs?v=round12'
import {gateSection,measure} from '../../electronics/study.mjs'
const phase=(t,a,b)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u**3*(10+u*(-15+u*6))
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const modules=[
  {key:'core',name:'Compute',stock:[.085,-.092,-.0045],seat:[.185,-.020,.1095]},
  {key:'reader',name:'Reader',stock:[.085,-.047,-.0045],seat:[.185,.088,.1095]}
]
export const acceptance=10
export const opening=f=>.5*(phase(f,.08,.44)-phase(f,.62,.97))
export function carry(m,f){
  // Points refer to the centre of the top face, in metres. Approach and
  // withdraw vertically. The nozzle is shorter than the extended cup.
  const {stock,seat}=m
  const high=p=>[p[0],p[1],.143]
  const held=f>=.24&&f<.8
  const stow=[.095,0,.138]
  const knots=[[0,stow],[.11,high(stock)],[.24,stock],[.29,stock],
    [.46,high(stock)],[.65,high(seat)],[.77,seat],[.82,seat],[.90,high(seat)],[1,stow]]
  const i=knots.findIndex(([t],i)=>i>0&&f<=t)
  const [a,A]=knots[i-1],[b,B]=knots[i]
  const cup=mix(A,B,phase(f,a,b))
  const extend=phase(f,0,.11)-phase(f,.90,1)
  const arm=solveTip([cup[0]+.028,cup[1],cup[2]-.008+.011*extend],0,0,-11/7*extend)
  arm.crank=clearanceCrank(arm.wrist)
  return {arm,held,cup,position:held?cup:f<.24?stock:seat}
}

export function inheritance(J,count=4,founder='edge'){
  const section=gateSection(J,sharedShellShape(J),sharedShellShape(J,1))
  const read=(site,f)=>measure(section(f),site)
  let current=founder
  const rounds=Array.from({length:count},()=>{
    const parent=current,prior=read(parent,.5)
    // The child receives only a location and the reference bend, never
    // a whole recording. Seeking directly to a later generation is pure.
    if(prior.angle<acceptance)current=parent==='edge'?'bend':'edge'
    const check=read(current,.5)
    return {parent,child:current,prior,check,ready:check.angle>=acceptance}
  })
  return {read,rounds}
}
const additions={
  approach:[
    ['core','Chips','Compute module','Arm A moves the sealed controller from its tray to the child’s chassis.',8.5],
    ['reader','Chips','Sensor reader','A seats the second module on the opposite corner of the same chassis.',8.5],
    ['boot','Chips','Two modules seated','The controller requests a response from the reader.',3.5]],
  clear:[
    ['probe','Sense','Parent gate','Sample the parent’s strip at a repeatable opening.',6]],
  head_clear:[
    ['laser','Laser','Write the sensor','An external dry station patterns the flexible film.',11],
    ['bond','Bond','Fit the sensor','A transfer press lays the film onto the new head.',6]],
  push:[['verify','Check','The child tests its gate','The new reader compares the bend with its inherited threshold.',7]]
}
export function installHybrid(program,J,founder='edge'){
  const original={...program}
  const history=inheritance(J,4,founder)
  const insert=stages=>stages.flatMap(s=>[
    {...s,disp:s.key==='approach'?2.4:Math.max(1.6,s.disp*.44)},
    ...(additions[s.key]||[]).map(([key,group,name,text,disp])=>
      ({...s,key,k:key,group,name,text,disp,real:disp,hold:s}))
  ])
  program.original=original
  program.history=history
  program.stages=insert(original.stages)
  program.successions=insert(original.successions)
  program.sample=(s,f)=>{
    const c=original.sample(s.hold||s,s.hold?1:f)
    const m=modules.find(m=>s.key===m.key)
    if(m){
      c.pick=carry(m,f)
      Object.assign(c,c.pick.arm)
      c.fab.vac=c.pick.held
    }
    const g=s.g||0,record=history.rounds[g]
    const probe=s.key==='probe',verify=s.key==='verify'
    if(probe)c.pass.gate=opening(f)
    const gate=verify?opening(f):c.pass?.gate||0
    const trial=verify&&history.control===g
    const site=trial?'edge':probe?record.parent:record.child
    const check=trial?history.read(site,.5):record.check
    if(g>0&&!history.rounds[g-1].ready)throw Error('Previous gate failed its bend test')
    c.hybrid={...record,gate,site,trial,check,ready:check.angle>=acceptance,acceptance,reading:history.read(site,gate)}
    return c
  }
}
