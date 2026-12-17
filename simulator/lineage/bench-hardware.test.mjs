import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {hardware,seating} from './bench-hardware.mjs'
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const bounds=obj=>new T.Box3().setFromObject(obj)

test('Both cartridges register to a common lid and six actual contact faces',()=>{
  const h=hardware(T),scene=new T.Scene()
  const seat=h.socket(scene,'Controller seat',0,0,0)
  near(bounds(seat).min.z*1e3,-1.5)
  for(const key of ['core','reader']){
    const {g,signal}=h.capsule(scene,{key,name:key==='core'?'Compute':'Reader'})
    near(bounds(g).min.z*1e3,-9)
    near(bounds(g).max.z,0)
    g.position.z=.009
    assert.ok(!signal.visible)
    g.traverse(o=>{if(o.isMesh)assert.ok(o.userData.electronics)})
    const contact=g.getObjectByName('Sealed cassette · contact')
    const p=contact.geometry.attributes.position
    const base=[]
    for(let i=0;i<p.count;i++)if(p.getZ(i)===-9)base.push([p.getX(i),p.getY(i)])
    for(const x of [-3.75,0,3.75])for(const y of [-2.2,2.2])
      assert.ok(base.some(([a,b])=>Math.abs(Math.hypot(a-x,b-y)-.812)<1e-6))
  }
})
test('Spring pins and seal follow the remaining gap under forward and reverse scrubbing',()=>{
  const h=hardware(T),scene=new T.Scene()
  const seat=h.socket(scene,'Reader seat',0,0,0)
  const spare=h.socket(scene,'Compute seat',0,0,0)
  const probes=seat.getObjectByName('Six live contacts')
  const ring=seat.getObjectByName('Compression seal')
  const tip=spare.getObjectByName('Six live contacts')
  const tray=h.socket(scene,'Reader tray',0,0,0)
  assert.equal(tray.getObjectByName('Six live contacts'),undefined)
  for(const gap of [.55,1.2,.75,.08,.021,.012,0,.55,0,1.2]){
    const r=seat.userData.seat(1-gap/1.2)
    scene.updateMatrixWorld(true)
    near(bounds(probes).max.z*1000,gap)
    near(bounds(tip).max.z*1000,1.2)
    near(bounds(ring).max.z*1000,Math.min(.3,gap))
    near(bounds(ring).min.z*1000,-.9)
    if(gap===.55){
      near(r.pinCompressionMm,.65)
      near(r.gasketCompressionMm,0)
      assert.ok(!r.latched&&r.latchOpenMm>.5)
    }
    if(!gap){
      assert.ok(r.latched)
      near(r.latchOpenMm,0)
      near(r.gasketCompressionMm,.3)
    }
  }
})
test('The opposed return hooks clear the full width of the lead-in',()=>{
  // At each station along the stroke, sample an independent set of XZ
  // cross-sections through the short edge of the inside face of the hook.
  for(let j=0;j<=1200;j++){
    const gap=j*.001
    const {latchOpenMm,latched}=seating(1-gap/1.2)
    const a=Math.asin(latchOpenMm/6)
    for(let i=1015;i<=1680;i+=5){
      const z=i*.001,b=z-gap
      if(b<.02)continue
      const tip=9.97+.50*Math.min(1,Math.max(0,(z-1.183)/.447))
      const x=10.93-(10.93-tip)*Math.cos(a)+5.255*Math.sin(a)
      const heel=b<=.61?9.66+.78*(b-.02)/.59:b<=.96?10.44:
        b<=1.007?10.44-.65*(b-.96)/.047:9.79
      assert.ok(x>=heel-1e-7)
    }
    if(latched)assert.ok(gap<.022&&latchOpenMm===0)
  }
})
