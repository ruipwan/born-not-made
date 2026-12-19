import test from 'node:test'
import assert from 'node:assert/strict'
import {parallelState,bayCamera,station} from './bay-layout.mjs'
import {footprint} from './port-keel.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
const pitch=2.4

test('Head print, release, deployment and seating follow a single reversible clock',()=>{
  let last=0
  for(const k of ['printLinkage','setLinkage'])for(let i=0;i<=1000;i++){
    const f=i/1000,a=parallelState(k,f)
    assert.ok(a.t>=last&&a.t<=1)
    last=a.t
    if(a.t<1)near(a.y,station.y)
    if(a.y>0)near(a.x,station.x+station.extension)
    if(a.ready){near(a.x,pitch);near(a.y,0)}
    const view=bayCamera(k,f)
    assert.ok([...view.p,...view.t,view.span].every(Number.isFinite))
  }
  near(parallelState('printLinkage',.82).t,.68)
  near(parallelState('printLinkage',1).t,parallelState('setLinkage',0).t)
  near(parallelState('setLinkage',.32).t,1)
  const seat=parallelState('setLinkage',.965)
  for(const k of ['scan','laser','tail_print','drivein','push','flood'])for(const f of [0,.5,1]){
    const a=parallelState(k,f)
    assert.equal(a.ready,true)
    near(a.x,seat.x);near(a.y,seat.y)
  }
})

test('There is space between the transfer route and the waiting base',()=>{
  const u=footprint().map(p=>p[0])
  assert.ok(station.x+station.extension+Math.max(...u)<pitch+Math.min(...u))
  assert.ok(station.y-.196>.684+.41+.11)
  const cut=bayCamera('printLinkage',1)
  assert.deepEqual(cut,bayCamera('setLinkage',0))
  cut.p[0]+=pitch
  assert.notDeepEqual(cut,bayCamera('printLinkage',1))
})

test('The free head crosses then seats with small axial pulses and no backward jump',()=>{
  let last=parallelState('setLinkage',0),cross=0,seat=0
  for(let i=1;i<=2500;i++){
    const a=parallelState('setLinkage',i/2500)
    assert.ok(a.x>=last.x && a.y<=last.y)
    assert.ok(Math.hypot(a.x-last.x,a.y-last.y)<.003)
    assert.ok(Math.abs(a.sx-1)<=.012 && Math.abs(a.sy-1)<=.012)
    if(a.phase!=='seat')near(a.sx,1)
    if(a.phase!=='cross')near(a.sy,1)
    if(a.sx>1 && last.sx<=1)seat++
    if(a.sy>1 && last.sy<=1)cross++
    last=a
  }
  assert.equal(cross,9)
  assert.equal(seat,4)
  near(last.x,pitch);near(last.y,0)
})
