import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {flow} from '../simulator/lineage/slices.mjs'
import {parentSolids,childSolids,applyDrop} from '../simulator/lineage/paired.mjs'
import {obbDepth} from '../simulator/lineage/arm-shapes.mjs'

const read=n=>JSON.parse(readFileSync(new URL('../simulator/'+n,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const replay=read('lineage/physics/shared.json'),P=makeTwins(J,D,replay)
const stage=key=>P.stages.find(s=>s.key===key)
const box=(shapes,id)=>shapes.find(b=>b.id===id)
const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]))
const face={link:'link.CF',yoke:'yoke.spine',left:'left.case',right:'right.case'}
const donor=(c,k)=>k==='link'||k==='left'?c:c.mate

test('both needle openings follow the top of the filament and smoothly withdraw',()=>{
  const s=stage('printLinkage')
  const finished=childSolids(J,P.sample(stage('setLinkage'),0))
  for(const [key,job] of [['link',P.jobs.Linkage],['yoke',P.mate.job]]){
    const start=.2,end=.2+.8*job.time/s.run
    for(let i=0;i<=100;i++){
      const f=start+(end-start)*i/100
      const arm=donor(P.sample(s,Math.min(f,end-1e-12)),key)
      const {tip,move,t}=arm.fab.head
      const needle=box(parentSolids(J,arm),'tool.tip')
      const xyz=move.a.map((v,j)=>v+(move.b[j]-v)*t)
      xyz[2]+=flow.height/2
      assert.ok(distance(xyz,tip)<1e-9)
      const world=key==='link'?tip:[.480-tip[0],-tip[1],tip[2]]
      assert.ok(distance(world,[needle.p[0],needle.p[1],needle.p[2]-needle.half[2]])<1e-9)
    }
    for(const edge of [start,end]){
      const before=donor(P.sample(s,edge-1e-10),key)
      const after=donor(edge<1?P.sample(s,edge+1e-10):P.sample(stage('setLinkage'),0),key)
      assert.ok(distance(before.q,after.q)<1e-7)
      assert.ok(Math.abs(before.wrist-after.wrist)<1e-7)
    }
    const needle=box(parentSolids(J,donor(P.sample(s,end),key)),'tool.tip')
    const cap=box(finished,key==='link'?'link.E+.cap':'yoke.right')
    assert.ok(Math.abs(obbDepth(needle,cap))<1e-8)
  }
})

test('sampled suction pads stay on the carried faces between Rapier keyframes',t=>{
  for(const [name,tracks] of Object.entries(replay.nominal)){
    const s=stage(name)
    for(const [key,track] of Object.entries(tracks)){
      const n=track.length-1
      let worst=0,count=0
      for(let i=0;i<=8*n;i++){
        const c=P.sample(s,i/(8*n)),body=c.physics[key]
        if(c.fixed[key])continue
        if(i%8===0){
          const raw=track[i/8]
          assert.ok(distance(body.p,raw)<1e-10)
          assert.ok(distance(body.v,raw.slice(7))<1e-10)
        }
        assert.ok(Math.abs(Math.hypot(...body.q)-1)<1e-9)
        if(!c.held[key])continue
        const lip=box(parentSolids(J,donor(c,key)),'tool.lip')
        const part=box(childSolids(J,c),face[key])
        worst=Math.max(worst,Math.abs(obbDepth(lip,part)))
        count++
      }
      assert.ok(count>0)
      assert.ok(worst<.00002,key+' pad deviation '+worst+' m')
      t.diagnostic(key+' pad, '+count+' poses, worst deviation '+(1000*worst).toFixed(4)+' mm')
    }
  }
})

test('loss of suction uses the recorded release clip independently of transfer smoothing',()=>{
  for(const [key,clip] of Object.entries(replay.drops)){
    const c=P.sample(stage(clip.stage),clip.f)
    assert.ok(c.held[key])
    for(let i=0;i<clip.samples.length;i++){
      applyDrop(c,clip,i/clip.hz)
      assert.ok(!c.held[key]&&!donor(c,key).fab.vac)
      assert.ok(distance(c.physics[key].p,clip.samples[i])<1e-9)
      assert.ok(distance(c.physics[key].v,clip.samples[i].slice(7))<1e-9)
    }
  }
})
