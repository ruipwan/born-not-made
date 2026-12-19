// The score describes supplied parts, on-board operations and dry bench tests
// separately. The two geometry thresholds below are design choices.
import {carry,modules,phase,pickSeconds} from './bench-cycle.mjs'
import {sensorCycle,sensorReading} from './fab-sensor.mjs'
import {minBend,compileHistory,genePose} from './gene-cycle.mjs'
export {minBend}
export const cells=['stack','smt','power','carrier','probe','scan','mutate','laser','flex','bond','verify']
const steps={
  approach:[
    ['stack','PCB','Four copper layers','Supplier section through the controller PCB.',9],
    ['smt','PCB','Place L1','Place the last inductor on printed solder paste.',7],
    ['power','PCB','Power stage','Inspect the regulator, decoupling and output filter.',8],
    ['core','Modules','Controller','Seat the controller on the child chassis.',pickSeconds],
    ['reader','Modules','Reader','Seat the analogue front end.',pickSeconds],
    ['carrier','Modules','Carrier board','Follow the contacts into the shared backbone.',10],
    ['boot','Modules','Power check','Enable both modules.',3.5]],
  clear:[['probe','Test','Parent sample','Bend a sample of the parent tail laminate.',8]],
  head_clear:[
    ['scan','Gene','Read the parent','The arm locates a reference pair and reads two terminals on its own tail.',12],
    ['mutate','Gene','Register the film','Apply the placement rule before laser writing.',8],
    ['laser','Flex','Carbon track','Write the sensing element.',12],
    ['flex','Flex','Copper isolation','Remove copper around the interconnect.',13],
    ['bond','Flex','Contact pads','Join the sensor to the flex circuit.',7]],
  push:[['verify','Test','Child sample','Check the new tail laminate.',10]]
}
export function installFab(program,J,founder='edge'){
  const original={...program}
  const history=compileHistory(founder)
  const {read}=history
  const add=score=>score.flatMap(s=>[
    {...s,disp:s.key==='approach'?4:Math.max(2,s.disp*(s.key==='printLinkage'?.72:.61))},
    ...(steps[s.key]||[]).map(([key,group,name,text,disp])=>
      ({...s,key,k:key,group,name,text,disp,real:disp,hold:s}))
  ])
  Object.assign(program,{original,history,stages:add(original.stages),successions:add(original.successions)})
  program.sample=(s,f)=>{
    const g=s.g||0,base=s.hold?{...s.hold,g,dx:s.dx}:s
    const c=original.sample(base,s.hold?1:f)
    const m=modules.find(m=>s.key===m.key)
    if(m){
      c.pick=carry(m,f,history.fault?.n===s.n?history.fault?.kind:null)
      Object.assign(c,c.pick.arm)
      c.fab.vac=c.pick.held
    }
    const {record,scan,gene,erased}=genePose(history,s,f)
    if(scan){
      Object.assign(c,scan.arm)
      c.scan=scan
      c.fab.vac=false
    }
    const verify=s.key==='verify',trial=verify&&history.control===g
    const site=trial?'edge':['probe','scan'].includes(s.key)?record.parent:record.child
    const check=trial?read(site,.5):record.check
    const reading=['bond','probe','verify'].includes(s.key)?sensorCycle(s.key,f,site):null
    const early=['approach','stack','smt','power','core','reader','carrier'].includes(s.key)
    c.hybrid={...record,gene,erased,site,trial,check,reading,acceptance:minBend,gate:0,
      ready:check.angle>=minBend&&((verify&&f>=.46)||s.key==='meet'||s.key==='flood'),
      cassetteDown:s.key==='boot'?phase(f,.04,.89):early?0:1}
    if(c.pass)c.pass.gate=0
    return c
  }
}
// First-order steady-state continuous-conduction example only.
// Ripple ignores ESR and parasitics. Dropouts, startup and thermal limits
// are excluded. Status is never treated as a board qualification result.
export function supply({vin=5,vout=3.3,inductance=2.2e-6,hz=2.0e6,cap=22e-6,load=.65}={}){
  if(!(vout>0&&vin>vout&&inductance>0&&cap>0&&hz>0&&load>=0))return {valid:false}
  const duty=vout/vin,delta=(vin-vout)*duty/(hz*inductance),bottom=load-delta/2
  return {vin,vout,duty,delta,load,bottom,peak:load+delta/2,ripple:delta/(8*cap*hz),valid:bottom>0,hz}
}
