import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {followGenerations,pitch} from '../simulator/lineage/succession.mjs'
import {makeLineage,copyPose,locate,startTime} from '../simulator/lineage/relay.mjs'
import {childSolids,parentSolids} from '../simulator/lineage/paired.mjs'
const file=n=>readFileSync(new URL('../simulator/'+n,import.meta.url),'utf8')
const J=JSON.parse(file('doublewall/quilt.json')),D=JSON.parse(file('tailcopy/tailcopy.json'))
const replay=JSON.parse(file('lineage/physics/shared.json'))
const code=file('tailcopy/tailcopy_print.gcode').split('\n')
const program=followGenerations(makeTwins(J,D,replay),J,D,code)
const line=makeLineage(J,D,program)
const sample=(s,f)=>copyPose(line,J,D,{s,f})

function close(a,b,epsilon=1e-8){
  assert.equal(a.length,b.length)
  assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<epsilon,JSON.stringify({a,b}))
}
function match(prior,next){
  assert.equal(prior.length,next.length)
  for(const a of prior){
    const b=next.find(s=>s.id===a.id)
    assert.ok(b,a.id)
    close(a.p,[pitch+b.p[0],...b.p.slice(1)])
    close(a.half,b.half)
    // Opposite quaternion signs represent the same rotation.
    const dot=a.r.reduce((n,x,i)=>n+x*b.r[i],0)
    assert.ok(Math.abs(Math.abs(dot)-1)<1e-8,a.id+' orientation '+dot)
  }
}
test('three transfers, each assembled child continues as the next printer with the same partner',()=>{
  assert.deepEqual(line.rounds.map(r=>r.length),[16,16,16,9])
  for(const [g,round] of line.rounds.entries()){
    const end=round.at(-1),a=sample(end,1)
    assert.equal(a.installed.length,5)
    if(g===3){assert.equal(end.k,'park');break}
    assert.equal(end.k,'join')
    assert.equal(a.pass.mounted,true)
    const next=locate(line,end.d0+end.disp)
    assert.equal(next.s.g,g+1)
    assert.equal(next.s.k,'approach')
    const b=copyPose(line,J,D,next)
    close(a.pass.tail,[pitch,0,0])
    close(a.nroot,[pitch+J.base[0],0,0])
    close([...a.cq,a.cw],[...b.q,b.wrist])
    close(a.mate.red,[pitch+b.mate.red[0],...b.mate.red.slice(1)])
    match(childSolids(J,a),parentSolids(J,b))
    match(parentSolids(J,a.mate),parentSolids(J,b.mate))
  }
})
test('both wrists, seal, child and base are continuous at every stage boundary',()=>{
  const signature=c=>[...c.q,c.wrist,...c.mate.q,c.mate.wrist,...c.mate.red,
    ...c.nroot,...c.origin,...c.cq,c.cw,c.pass?.gate??0]
  for(const [i,s] of line.rounds[0].slice(1).entries()){
    close(signature(sample(line.rounds[0][i],1)),signature(sample(s,0)),1e-6)
  }
})
test('the 18-layer Tail Copy path runs in gel after the child clears the lip',()=>{
  const {moves,layers,time}=program.foldPath
  assert.equal(layers,18)
  const stage=line.rounds[0].find(s=>s.k==='tail_print')
  let count=0
  for(const m of moves){
    if(!m.wet)continue
    const c=sample(stage,.12+.8*(m.t+m.end)/(2*time))
    assert.equal(c.pass.stroke.flow,true)
    assert.ok(c.pass.stroke.tip[2]<c.level&&c.level<=.088)
    assert.ok(c.physics.base.fluid==='water'&&c.nroot[1]<-.3)
    close(c.pass.stroke.tip,m.a.map((v,i)=>(v+m.b[i])/2))
    count++
  }
  assert.equal(count,180)
  close([sample(stage,1).pass.volume],[program.hydro.bareShell.parts[0].volume])
})
test('seeking backwards restores the same bodies and closes the lip',()=>{
  function at(gen,stage,f){
    const st=locate(line,startTime(line,new URLSearchParams({gen,stage,f})))
    const c=copyPose(line,J,D,st)
    return {g:st.s.g,b:c.physics,tip:c.origin,gate:c.pass?.gate??0}
  }
  const before=at('II','seatYoke',.4)
  assert.equal(at('III','exit',.5).gate,1)
  assert.equal(at('IV','unfold',.5).gate,0)
  assert.equal(before.g,1)
  assert.deepEqual(at('II','seatYoke',.4),before)
})
test('the deposited tail passes through the open cuff without losing material',()=>{
  const birth=line.rounds[0].find(s=>s.k==='tail_birth')
  const skin=program.hydro.bareShell.parts[0]
  for(let i=0;i<=200;i++){
    const {pass}=sample(birth,i/200)
    close([pass.volume/skin.volume+pass.released],[1])
    if(pass.released>0&&pass.released<1)assert.equal(pass.gate,1)
  }
})
