import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {modules,carry,probeTravel,opening} from './bench-cycle.mjs'
import {bays,feedLift,trayDrop} from './bench-chassis.mjs'
import {inheritance} from './hybrid-program.mjs'
import {filmPose} from './hybrid-skin.mjs'
const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const near=(x,y,t=1e-7)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y)
test('Pin contact alone cannot release vacuum or enable the next assembly',()=>{
  for(const m of modules){
    for(const f of [.807,.85,1]){
      const bad=carry(m,f,'shim')
      assert.equal(bad.blocked,true)
      assert.equal(bad.supported,'cup')
      assert.equal(bad.held,true)
      assert.equal(bad.locked,false)
      near(1000*(bad.position[2]-m.seat[2]),.55)
      near(bad.seatState.pinCompressionMm,.65)
      near(bad.seatState.gasketCompressionMm,0)
      assert.ok(bad.seatState.latchOpenMm>.5)
    }
    const fixed=carry(m,.809)
    assert.equal(fixed.supported,'seat')
    assert.ok(fixed.seatState.latched&&fixed.locked)
    near(fixed.seatState.pinCompressionMm,1.2)
    near(fixed.seatState.gasketCompressionMm,.3)
  }
})
test('A leaking pad cannot remove a component from the raised tray',()=>{
  for(const m of modules){
    const bad=carry(m,.68,'leak')
    assert.ok(bad.suction<bad.weight&&bad.blocked&&!bad.held)
    assert.equal(bad.supported,'tray')
    assert.deepEqual(bad.position,m.stock)
    assert.ok(carry(m,.35).held)
  }
})
test('Recesses clear the yaw disk and keep the retracted nozzle above its plane',()=>{
  for(const [i,m] of modules.entries()){
    const b=bays[i]
    near(100-1000*m.seat[2],1.4)
    near(b.floor+10.5+5,1000*m.seat[2])
    assert.ok(Math.hypot(Math.abs(b.x)-13,Math.abs(b.y)-13)>53)
    const samples=Array.from({length:1001},(_,i)=>carry(m,i/1000))
    const clearance=Math.min(...samples.filter(p=>p.phase>=.665&&p.phase<=.885).map(p=>p.clearance))
    near(clearance,.001)
    for(const p of samples){
      if(p.supported==='cup')assert.ok(p.held)
      if(p.locked)assert.ok(p.seatState.latched)
      if(p.phase>.88)near(p.pressure,0)
    }
  }
})
test('Five telescoping sleeves never separate or lose contact with a tray',()=>{
  const s=new T.Group(),floor=J.tank.zf
  for(const m of modules){
    const lift=feedLift(T,s,0,0,floor,m.stock[2])
    for(const t of [0,.07,.5,.9,1,.12]){
      lift.pose(t);s.updateMatrixWorld(true)
      const bounds=lift.g.children.map(c=>new T.Box3().setFromObject(c))
      near(bounds[0].min.z,floor)
      near(bounds.at(-1).max.z,m.stock[2]-.0105-t*trayDrop)
      for(let i=0;i<bounds.length-1;i++)assert.ok(bounds[i].max.z+1e-7>=bounds[i+1].min.z)
    }
  }
})
test('Strip readout follows the same 27.85 mm arc and both leads are in contact throughout measurement',()=>{
  const history=inheritance(J)
  for(const site of ['edge','bend'])for(let i=0;i<=100;i++){
    const t=i/100,x=opening(t),read=history.read(site,x)
    const strip=filmPose(J,x,site)
    near(strip.slipMm,read.slipMm,.00005)
    let length=0
    for(let k=1;k<read.span.length;k++)length+=Math.hypot(...read.span[k].map((a,i)=>a-read.span[k-1][i]))
    near(length,27.85,.00005)
    if(x>0)near(probeTravel(t),1)
  }
})
