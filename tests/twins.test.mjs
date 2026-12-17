import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {makeTwins,sharedTrace} from '../simulator/lineage/twins.mjs'
import {makeLineage,locate,startTime} from '../simulator/lineage/relay.mjs'
import {immersion} from '../simulator/lineage/hydro.mjs'
import {applyDrop} from '../simulator/lineage/paired.mjs'

const read=f=>JSON.parse(readFileSync(new URL('../simulator/'+f+'.json',import.meta.url)))
const J=read('doublewall/quilt'),D=read('tailcopy/tailcopy'),r=read('lineage/physics/shared')
const program=makeTwins(J,D,r),line=makeLineage(J,D,program)
const {stages,sample}=program
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const vector=c=>[...c.q,c.wrist,c.grip,c.ext,c.crank]
test('opposed tails share one arm cycle and stay attached across all handoffs',()=>{
  assert.equal(line.rounds.length,1)
  assert.deepEqual(line.sequence.map(s=>s.key),stages.map(s=>s.key))
  assert.equal(line.old.length,0)
  for(const [i,s] of stages.entries()){
    const ref=locate(line,startTime(line,new URLSearchParams('stage='+s.key+'&f=.32')))
    assert.equal(ref.s.key,s.key)
    assert.ok(Math.abs(ref.f-.32)<1e-10)
    for(const f of [0,.24,.52,.71,1]){
      const c=sample(s,f)
      assert.deepEqual(c.red,[0,0,0])
      assert.deepEqual(c.mate.red,[.48,0,Math.PI])
      assert.deepEqual(c.nroot,[.24,.036,-Math.PI/2])
      assert.ok(c.error<1e-7&&c.mate.error<1e-7)
      assert.ok(c.fab.docked&&c.mate.fab.docked)
    }
    if(!i)continue
    const a=sample(stages[i-1],1),b=sample(s,0)
    for(const [l,h] of [[a,b],[a.mate,b.mate]]){
      assert.ok(distance(vector(l),vector(h))<1e-6,s.key+' joint discontinuity')
    }
    for(const [id,state] of Object.entries(b.physics)){
      const prev=a.physics[id]
      assert.ok(distance(prev.p,state.p)<.0001,s.key+' position '+id)
      assert.ok(Math.abs(prev.q.reduce((v,x,j)=>v+x*state.q[j],0))>.999999,s.key+' rotation '+id)
    }
  }
  const both=sample(stages[1],.24),drives=sample(stages[6],.51),child=sample(stages.at(-1),1)
  assert.ok(both.fab.volume>0&&both.mate.fab.volume>0)
  assert.ok(drives.held.left&&drives.held.right&&drives.fab.vac&&drives.mate.fab.vac)
  assert.ok(child.toolOn&&child.installed.length===5&&child.installed.includes('M4'))
})
test('recorded seating precision and support of all four released parts',()=>{
  const a=r.summary
  assert.equal(a.wrist.contact,'Glass')
  assert.equal(a.base.contact,'Glass')
  assert.ok(a.maxGripRatio<1&&a.maxGripRatio>0)
  assert.ok(a.maxPenetration<.0001&&a.maxTrackingError<.0001)
  assert.ok(a.worstGripGap<.00005&&a.worstSeatGap<.00005)
  assert.equal(a.steps,a.transferSteps+Object.values(r.drops).reduce((n,d)=>n+d.seconds*r.impactHz,0))
  for(const [key,d] of Object.entries(r.drops)){
    const c=sample(stages.find(s=>s.key===d.stage),d.f)
    applyDrop(c,d,d.seconds)
    program.setLevel(c)
    const b=c.physics[key]
    const load=immersion(program.hydro[key],b)
    assert.ok(Math.hypot(...b.v)<.0003)
    assert.ok(b.p[2]<d.samples[0][2]-.05)
    if(key==='link'||key==='yoke'){
      assert.equal(b.contact,'Gel')
      assert.ok(load.support>=Math.abs(load.apparent))
    }else{
      assert.equal(b.contact,'Glass')
      assert.ok(load.apparent>load.support)
    }
  }
})
test('export interleaves both nozzle clocks and keeps extrusion axes independent',()=>{
  const out=sharedTrace(program),E={A:0,B:0}
  let last=-1,n=0
  assert.doesNotMatch(out,/undefined|NaN|Infinity/)
  for(const l of out.split('\n')){
    if(!l.startsWith('G'))continue
    const [,e,id,time]=l.match(/ E([\d.]+) F\d+ ; ([AB]) t ([\d.]+) Q /)
    assert.ok(+e>=E[id]&&+time>=last)
    last=+time;E[id]=+e;n++
  }
  assert.equal(n,program.jobs.Linkage.moves.length+program.mate.job.moves.length+2)
  assert.ok(Math.abs(E.A-program.jobs.Linkage.volume*1e6)<.00001)
  assert.ok(Math.abs(E.B-program.mate.job.volume*1e6)<.00001)
})
