import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {carry,modules,opening,inheritance,installHybrid,acceptance} from './hybrid-program.mjs'
import {describe} from './hybrid-caption.mjs'
import {solveTip} from './reach.mjs?v=fold1'
const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const near=(v,u)=>assert.ok(Math.abs(v-u)<1e-7,v+' vs '+u)
test('A returns to park, reaches both seats, and maintains contact while carrying each lid',()=>{
  const home=solveTip([.123,0,.130],0,0,0)
  for(const m of modules){
    for(const t of [0,1]){
      const {arm}=carry(m,t)
      arm.q.forEach((a,i)=>near(a,home.q[i]))
      near(arm.grip,0)
      near(arm.wrist,home.wrist)
    }
    for(let i=0;i<=1000;i++){
      const f=i/1000,{arm,cup,position,held}=carry(m,f)
      assert.ok(arm.error<1e-9)
      const [a,b,c]=arm.q
      const r=.099+J.arm.L1*Math.sin(b)+J.arm.L2*Math.cos(c)
      near(-.115+r*Math.cos(a)-J.arm.MAG.off,cup[0])
      near(r*Math.sin(a),cup[1])
      near(.055+J.arm.L1*Math.cos(b)-J.arm.L2*Math.sin(c)+.008+.007*arm.grip,cup[2])
      near(a+arm.wrist,0)
      if(held)position.forEach((x,i)=>near(x,cup[i]))
      else assert.deepEqual(position,f<.295?m.stock:m.seat)
      if(held&&Math.abs(position[0]-m.stock[0])>1e-7&&Math.abs(position[0]-m.seat[0])>1e-7)
        assert.ok(position[2]>.14)
    }
    assert.ok(m.stock[2]-.0105>J.read.wl[0])
    near(m.seat[2]-.009-.0015,.0881)
  }
})
test('At equal gap, the first parent changes sites and subsequent generations keep the fold',()=>{
  const {rounds}=inheritance(J)
  assert.deepEqual(rounds.map(r=>r.parent),['edge','bend','bend','bend'])
  const {prior,check}=rounds[0]
  near(prior.gap,check.gap)
  assert.ok(prior.angle<acceptance&&check.angle>=acceptance)
  assert.ok(rounds.every(r=>r.ready&&r.child==='bend'))
  assert.ok(inheritance(J,4,'bend').rounds.every(r=>r.parent===r.child))
  assert.deepEqual([0,.5,1].map(opening),[0,.5,0])
})
test('Original mechanical indices survive the new cuts and the control is reversible',()=>{
  const program={
    stages:['approach','printLinkage'].map((key,step)=>({key,step,disp:4})),
    successions:['clear','head_clear','push','flood'].map((key,i)=>({key,step:2+i,disp:4,pass:true})),
    sample:(s,f)=>({pass:s.pass?{gate:0}:null,fab:{vac:false},pose:[s.step,f]})
  }
  installHybrid(program,J)
  assert.equal(program.original.stages.length,2)
  const score=[...program.stages,...program.successions]
  assert.deepEqual(score.map(s=>s.key),['approach','core','reader','boot','printLinkage','clear','probe','head_clear','laser','bond','push','verify','flood'])
  for(const s of score)for(const g of [3,0,1,2])for(const f of [.999,.65,.3,0]){
    const c=program.sample({...s,g},f)
    assert.deepEqual(c.pose,[s.step,s.hold?1:f])
    const d=describe({copy:c,st:{s:{...s,g},f},k:s.key})
    assert.doesNotMatch(d.caption||' ',/undefined|NaN/)
  }
  const step={...score.find(s=>s.key==='verify'),g:0}
  const pick={...score.find(s=>s.key==='core'),g:0,n:1}
  for(const kind of ['leak','shim']){
    program.history.fault={kind,n:1}
    const c=program.sample(pick,.9)
    assert.ok(c.pick.blocked&&!c.hybrid.ready)
    assert.match(describe({copy:c,st:{s:pick,f:.9},k:pick.key}).caption,kind==='leak'?/Vacuum leak/:/Short stroke/)
  }
  delete program.history.fault
  assert.equal(program.sample(step,.454).hybrid.ready,false)
  assert.equal(program.sample({...score.at(-1),g:0},0).hybrid.ready,true)
  const before=program.sample(step,.52)
  program.history.control=0
  const trial=program.sample(step,.52)
  near(before.hybrid.reading.gap,trial.hybrid.reading.gap)
  assert.ok(before.hybrid.ready&&!trial.hybrid.ready)
  assert.equal(trial.hybrid.site,'edge')
  assert.ok(program.sample({...step,g:1},.52).hybrid.ready)
  delete program.history.control
  assert.deepEqual(program.sample(step,.52),before)
})
