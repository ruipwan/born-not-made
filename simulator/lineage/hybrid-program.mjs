// A hybrid birth uses the existing mechanical score, plus pauses at four
// exact hand-off poses. The parent arm is solved in its own tail frame.
import {sharedShellShape} from './twins-shell.mjs?v=round12'
import {gateSection} from '../../electronics/study.mjs'
import {modules,carry,phase,gauge,opening,probeTravel,pickSeconds} from './bench-cycle.mjs'
export {modules,carry,opening} from './bench-cycle.mjs'
export const acceptance=10
export function inheritance(J,count=4,founder='edge'){
  const section=gateSection(J,sharedShellShape(J),sharedShellShape(J,1))
  const read=(site,f)=>gauge(section(f),site)
  let current=founder
  const rounds=Array.from({length:count},()=>{
    const parent=current,prior=read(parent,.5)
    // The child receives only a location and the reference bend, never
    // a whole recording. Seeking directly to a later generation is pure.
    if(prior.angle<acceptance)current=parent==='edge'?'bend':'edge'
    const check=read(current,.5)
    return {parent,child:current,prior,check,ready:check.angle>=acceptance}
  })
  return {read,rounds,threshold:acceptance}
}
const additions={
  approach:[
    ['core','Chips','Compute module','Arm A moves the sealed controller from its tray to the child’s chassis.',pickSeconds],
    ['reader','Chips','Sensor reader','A seats the second module on the opposite corner of the same chassis.',pickSeconds],
    ['boot','Chips','Two modules seated','The controller requests a response from the reader.',3.5]],
  clear:[
    ['probe','Sense','Parent gate','Sample the parent’s strip at a repeatable opening.',9]],
  head_clear:[
    ['laser','Laser','Write the sensor','An external dry station patterns the flexible film.',13],
    ['bond','Bond','Fit the sensor','A transfer press lays the film onto the new head.',6]],
  push:[['verify','Check','The child tests its gate','The new reader compares the bend with its inherited threshold.',10]]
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
      c.pick=carry(m,f,history.fault&&history.fault.n===s.n?history.fault.kind:null)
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
    const probeStroke=(probe||verify)?probeTravel(f):0
    const contact=probeStroke>.85
    const read=history.read(site,gate)
    c.hybrid={...record,gate,site,trial,check,probeStroke,contact,reading:read,acceptance,
      ready:check.angle>=acceptance&&((verify&&f>=.46)||s.key==='meet'||s.key==='flood'),
      cassetteDown:s.key==='boot'?phase(f,.04,.89):m||s.key==='approach'?0:1}
    return c
  }
}
