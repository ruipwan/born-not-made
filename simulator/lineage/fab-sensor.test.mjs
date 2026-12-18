import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {skinPoint,sensorCycle,sensorReading,makeSensorCell} from './fab-sensor.mjs'
import {flexContacts,flexStack} from './fab-flex.mjs'
import {gaugePath} from './hybrid-laser.mjs'

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' != '+b)
const cell=makeSensorCell(T)
const pick=name=>cell.scene.getObjectByName(name)
const bounds=obj=>new T.Box3().setFromObject(obj)
const center=obj=>bounds(obj).getCenter(new T.Vector3())
const nodes=name=>{
  const list=[]
  cell.scene.traverse(o=>{if(o.name===name)list.push(o)})
  return list
}
test('The mandrel keeps the interface length while the free clamp follows its tangent',()=>{
  for(const site of ['bend','edge'])for(let i=0;i<=20;i++){
    const u=i/20,{radiusMm:r,offsetMm:dx}=sensorReading(site,u)
    const path=Array.from({length:1201},(_,j)=>skinPoint(dx-13.925+27.85*j/1200,0,u))
    const length=path.slice(1).reduce((sum,p,j)=>sum+Math.hypot(p.x-path[j].x,p.z-path[j].z),0)
    near(length,27.85,2e-6)
    for(const q of path)assert.ok(Math.hypot(q.x-9,q.z+r)>=r-1e-8)
    const s=cell.pose('verify',.18+.28*u,site)
    cell.scene.updateMatrixWorld(true)
    const p=skinPoint(-25,0,s.stroke)
    const jaw=pick('Moving clamp').getWorldPosition(new T.Vector3())
    near(p.x,jaw.x);near(p.z,jaw.z)
  }
})
test('Identical travel gives different turn across the carbon path in the two locations',()=>{
  const path=gaugePath().map(([x])=>x)
  const a=sensorReading('edge',1),b=sensorReading('bend',1)
  near(a.angle,3);near(b.angle,45);near(a.travelMm,b.travelMm)
  near(a.offsetMm-b.offsetMm,19.97)
  for(const site of ['bend','edge']){
    for(const f of [.46,.11,.593,.43,.82,.992,.21,.46]){
      const r=cell.pose('verify',f,site)
      const x=skinPoint(Math.min(...path)+r.offsetMm,0,r.stroke)
      const y=skinPoint(Math.max(...path)+r.offsetMm,0,r.stroke)
      near(r.angle,180*(x.a-y.a)/Math.PI)
      near(r.travelMm,-skinPoint(-30,0,r.stroke).z)
      if(r.stroke>0)assert.ok(r.contact)
      assert.deepEqual(r,sensorCycle('probe',f,site))
    }
  }
})
test('Lamination lands on the two terminal faces and retains the interposer on withdrawal',()=>{
  const joint=nodes('Conductive bond'),term=nodes('Sensor terminal')
  assert.equal(joint.length,2)
  for(const site of ['edge','bend'])for(const f of [.2,.37,.56,.733,1,0]){
    const s=cell.pose('bond',f,site,1.3)
    cell.scene.updateMatrixWorld(true)
    const flex=pick('Four-terminal flex · 35 × 14')
    const dimensions=flexContacts.slice(0,2)
    const layer=flexStack.base+flexStack.copper
    for(const [i,t] of joint.entries()){
      const q=center(t),p=flex.localToWorld(new T.Vector3(...dimensions[i],layer))
      near(p.x,q.x);near(p.y,q.y)
      near(p.z-bounds(t).max.z,s.liftMm)
      near(bounds(t).min.z,bounds(term[i]).max.z)
    }
    const z=flex.getWorldPosition(new T.Vector3()).z
    const shoe=bounds(pick('Lamination shoe'))
    if(!s.bonded)near(shoe.min.z,z)
    else assert.ok(shoe.min.z>=z-1e-6)
    if(f>=.65)assert.equal(s.liftMm,0)
  }
})
test('The probe tips register to the four actual connector fingers while the carrier compresses',()=>{
  const tips=nodes('Contact face')
  assert.equal(tips.length,4)
  for(const site of ['edge','bend'])for(const f of [0,.125,.14,.3,.52,.75,.875,.92,1]){
    const s=cell.pose('verify',f,site)
    cell.scene.updateMatrixWorld(true)
    const flex=pick('Four-terminal flex · 35 × 14')
    for(const [i,tip] of tips.entries()){
      const t=center(tip),pad=flex.localToWorld(new T.Vector3(...flexContacts[i+2],flexStack.base+flexStack.copper))
      near(t.x,pad.x);near(t.y,pad.y)
      near(pad.z-bounds(tip).max.z,s.clearanceMm)
      assert.equal(s.contact,s.clearanceMm===0)
    }
    const p=pick('Probe carriage'),pins=pick('Pins')
    near(p.position.z-pins.position.z,s.compressionMm)
  }
})
