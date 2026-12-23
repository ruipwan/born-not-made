// A body stores its mounting distance mechanically. The reader has no
// access to the parent's placement file. Dimensions in millimetres.
import {scanEnd,scanMotion} from './gene-scan.mjs'
import {sensorReading} from './fab-sensor.mjs'
import {registration} from './gene-write.mjs'
export const minBend=10
const layouts=['edge','bend']
export const filmOffset=site=>+(11.55-9+sensorReading(site,0).offsetMm).toFixed(2)
const decode=mm=>Number.isFinite(mm)&&layouts.find(site=>Math.abs(mm-filmOffset(site))<.001)

// Both templates are derived from the same trace. This is an explicit,
// directed variant. A low turn lets the fixture try the other registration.
export function decide(readMm,prior,copyOnly=false){
  const parent=decode(readMm)
  if(!parent)return null
  const change=!copyOnly&&prior.angle<minBend&&parent==='edge'
  const targetMm=change?filmOffset('bend'):readMm
  const selected={parent,sourceMm:readMm,targetMm,changed:change,copyOnly}
  // Decode the actual final stop of the dry fixture, in material coordinates.
  const written=registration(1,selected).registerMm
  const child=decode(written)
  if(!child)throw Error('Writing origin is outside both modelled positions')
  return {...selected,child}
}
function generation(site,copyOnly=false){
  const prior=sensorReading(site,1)
  const observed=scanMotion(scanEnd,site)
  const gene=decide(observed.readMm,prior,copyOnly)
  if(!gene)throw Error('No valid registration on the parent')
  const check=sensorReading(gene.child,1)
  return {gene,prior,parent:gene.parent,child:gene.child,check,ready:check.angle>=minBend}
}
export function compileHistory(founder){
  // Precompute the deterministic trajectory for random access. Writing and
  // the next arm's optical acquisition are distinct, testable operations.
  const rounds=[]
  let site=founder
  for(let i=0;i<4;i++){
    const next=generation(site)
    if(!next.ready)throw Error('Child sample failed to reach the handoff threshold')
    rounds.push(next)
    site=next.child
  }
  const files=rounds.map(({gene,prior})=>({placement:gene.sourceMm,lastTest:prior.angle}))
  const read=(site,f)=>sensorReading(site,Math.max(0,Math.min(1,2*f)))
  return {rounds,threshold:minBend,files,read}
}
export function genePose(history,s,f){
  const g=s.g||0,stored=history.rounds[g],blocked=history.blind===g
  const record=history.copyOnly===g?generation(stored.parent,true):stored
  const scan=s.key==='scan'?scanMotion(f,record.parent,blocked):null
  const gene=scan?decide(scan.readMm,record.prior,!!record.gene.copyOnly):record.gene
  return {record,scan,gene,erased:!history.files[g]}
}
