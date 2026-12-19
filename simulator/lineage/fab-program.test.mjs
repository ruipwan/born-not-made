import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedPorts} from './twin-ports.mjs'
import {makeTwins} from './twins.mjs'
import {followGenerations} from './succession.mjs'
import {installSolo} from './solo.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const J=sharedPorts({...JSON.parse(read('../doublewall/quilt.json')),fixedPort:true})
const D=JSON.parse(read('../tailcopy/tailcopy.json'))
const program=installSolo(followGenerations(makeTwins(J,D,JSON.parse(read('./physics/shared.json'))),J,D,
  read('../tailcopy/tailcopy_print.gcode').split('\n'),read('../doublewall/quilt_print.gcode').split('\n')),J,D)
import {installFab,supply} from './fab-program.mjs'
installFab(program,J)
const stages=[...program.stages,...program.successions]
const pose=(key,f,g=0)=>program.sample({...stages.find(s=>s.key===key),g},f)
test('The integrated dry bench and arm stages preserve both apertures and the single-tail rule',()=>{
  assert.equal(stages.length,39)
  for(let g=0;g<4;g++){
    for(const {key} of stages)for(const f of [0,.23,.52,.99]){
      const c=pose(key,f,g),dome=c.pass?.dome||c.soloDome
      assert.deepEqual(c.head,[0,0,0])
      assert.equal(dome.dx,program.stride)
      assert.equal(dome.lift,0)
      assert.equal(c.hybrid.gate,0)
      assert.ok(!c.mate.fab.vac&&!c.mate.holding)
      if(key!=='printLinkage')assert.ok(!c.mate.fab.head&&!c.mate.fab.docked)
    }
  }
})
test('Hand off the successful bend location and pause on a stiff sample',()=>{
  assert.equal(pose('probe',.5).hybrid.site,'edge')
  for(let g=0;g<4;g++){
    const h=pose('verify',.5,g).hybrid
    assert.ok(h.ready)
    assert.equal(h.site,'bend')
    assert.equal(h.check.angle,45)
    if(g)assert.equal(pose('probe',.5,g).hybrid.site,'bend')
    program.history.control=g
    assert.ok(Math.abs(pose('verify',.5,g).hybrid.check.angle-3)<1e-9)
    assert.ok(!pose('verify',.5,g).hybrid.ready)
    delete program.history.control
  }
})
test('Power readout uses a continuous conduction example within its domain',()=>{
  const x=supply()
  assert.ok(x.valid)
  assert.ok(Math.abs(x.delta-.255)<1e-9&&Math.abs(x.peak-.7775)<1e-9)
  assert.equal(supply({vin:3}).valid,false)
  assert.equal(supply({load:.001}).valid,false)
})

test('Scan, index, write, validate and inherit one physical coordinate across four rounds',()=>{
  let offset=22.52
  for(let g=0;g<4;g++){
    const approach=pose('scan',.1,g),done=pose('scan',.8,g)
    assert.equal(approach.scan.readMm,null)
    assert.equal(approach.hybrid.gene,null)
    assert.equal(done.scan.count,2)
    assert.equal(done.scan.readMm,offset)
    assert.equal(done.hybrid.gene.changed,g===0)
    assert.equal(done.hybrid.gene.sourceMm,offset)
    for(const stage of ['mutate','laser','bond','verify','meet','flood']){
      const h=pose(stage,.6,g).hybrid
      assert.equal(h.gene.targetMm,2.55)
      assert.equal(h.gene.child,h.site)
      if(stage==='flood')assert.ok(h.ready)
    }
    offset=done.hybrid.gene.targetMm
  }
})
test('Erased placement, missed scan and an unchanged test sample are distinct',()=>{
  const h=program.history
  h.files[0]=null
  const observed=pose('scan',.9)
  assert.ok(observed.hybrid.erased)
  assert.equal(observed.hybrid.gene.sourceMm,22.52)
  h.blind=0
  assert.equal(pose('scan',.9).hybrid.gene,null)
  delete h.blind
  h.copyOnly=0
  assert.equal(pose('laser',.6).hybrid.gene.targetMm,22.52)
  const check=pose('verify',.6).hybrid
  assert.equal(check.ready,false)
  assert.ok(Math.abs(check.check.angle-3)<1e-6)
  assert.ok(!pose('meet',.1).hybrid.ready)
  delete h.copyOnly
  assert.ok(pose('meet',.1).hybrid.ready)
})
