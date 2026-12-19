import {test} from 'node:test'
import assert from 'node:assert/strict'
import {longitudinal,waterGauge} from './water-section.mjs'
import {fixedShape} from './fixed-shell.mjs'
import {dock,depth,buildKeel} from './port-keel.mjs'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
test('The centre plane cuts two independent closed belly skins and leaves the tyres a flat approach',()=>{
  const body=buildKeel(),copy=body.v.slice()
  const rings=longitudinal(body)
  assert.deepEqual(body.v,copy)
  assert.equal(rings.length,2)
  const bounds=r=>[Math.min(...r.map(([x])=>x)),Math.max(...r.map(([x])=>x)),
    Math.min(...r.map(([,z])=>z)),Math.max(...r.map(([,z])=>z))]
  const [a,b]=rings.map(bounds).sort((a,b)=>a[0]-b[0])
  near(a[0],.020);near(a[1],.460);near(a[2],dock.deck-depth);near(a[3],dock.deck)
  near(b[0]-a[0],.008);near(a[1]-b[1],.008);near(b[2]-a[2],.008);near(a[3]-b[3],.006)
  assert.ok(a[2]>dock.bottom&&a[2]<dock.water)
})
test('The longitudinal cut through the top membrane remains above the dry passage',()=>{
  const shell=fixedShape({tank:{zf:dock.deck}})
  const cuts=longitudinal(shell)
  assert.ok(cuts.length>0)
  for(const r of cuts)assert.ok(r.length>2&&r.every(([x,z])=>Number.isFinite(x)&&z>.25))
})
test('Wave run-up and full overtopping have separate thresholds and reset independently',()=>{
  const base=waterGauge(0)
  near(base.water,dock.water);near(base.freeboard,.03);near(base.clearance,.027)
  for(let d=-50;d<=55;d++){
    const s=waterGauge(d)
    near(s.freeboard,.03-.001*d)
    near(s.clearance,s.freeboard-dock.wave)
    assert.equal(s.spill,d>=27)
    assert.equal(s.wet,d>=30)
  }
  assert.notEqual(waterGauge(26).status,waterGauge(27).status)
  assert.notEqual(waterGauge(29).status,waterGauge(30).status)
  assert.deepEqual(waterGauge(0),base)
})
