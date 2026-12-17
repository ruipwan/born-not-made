import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {engagement} from '../simulator/lineage/dock-finish.mjs'
import {lensSites,progress,cellsPerSide} from '../simulator/lineage/gel-lenses.mjs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {followGenerations,pitch,fourTrace,toolMode} from '../simulator/lineage/succession.mjs'
import {makeLineage,copyPose,locate,startTime} from '../simulator/lineage/relay.mjs'
import {childSolids,parentSolids} from '../simulator/lineage/paired.mjs'
const file=n=>readFileSync(new URL('../simulator/'+n,import.meta.url),'utf8')
const J=sharedPorts(JSON.parse(file('doublewall/quilt.json'))),D=JSON.parse(file('tailcopy/tailcopy.json'))
const replay=JSON.parse(file('lineage/physics/shared.json'))
const code=file('tailcopy/tailcopy_print.gcode').split('\n')
const contours=file('doublewall/quilt_print.gcode').split('\n')
const program=followGenerations(makeTwins(J,D,replay),J,D,code,contours)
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
test('four transfers, each assembled child continues as the next printer with the same partner',()=>{
  assert.deepEqual(line.rounds.map(r=>r.length),[23,23,23,23])
  for(const [g,round] of line.rounds.entries()){
    const end=round.at(-1),a=sample(end,1)
    assert.equal(a.installed.length,5)
    assert.equal(end.k,'flood')
    assert.equal(a.pass.dome.open,1)
    assert.equal(a.pass.dome.fill,1)
    close([a.pass.dome.dx,a.pass.dome.lift],[pitch,0])
    assert.equal(a.pass.mounted,true)
    // The final pair also has to match the starting pose of a fresh cycle.
    const next=locate(line,g===3?0:end.d0+end.disp)
    assert.equal(next.s.g,(g+1)%4)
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

test('each chamber is printed after the child exits, released, seated and filled in order',()=>{
  for(const round of line.rounds){
    const pose=(k,f)=>sample(round.find(s=>s.k===k),f)
    for(const k of ['approach','unfold','park','clear','exit'])assert.ok(!pose(k,.8).pass?.dome)
    assert.equal(pose('head_print',0).pass.dome.print,0)
    assert.equal(pose('head_cure',.3).pass.dome.print,1)
    let progress=0
    for(const k of ['head_print','head_cure','head_pull','head_clear','tail_print','tail_cure',
      'tail_birth','drivein','join','push','meet','flood']){
      for(let i=0;i<=30;i++){
        const c=pose(k,i/30),p=c.pass,h=p.dome
        assert.ok(h.print>=progress)
        progress=h.print
        if(h.out>0&&h.out<1)assert.equal(p.gate,1)
        if(h.open>0){
          assert.equal(h.out,1)
          assert.notEqual(c.mate.holding,'Head')
        }
        if(p.ink>0)assert.equal(h.open,1)
        if(k!=='flood')assert.equal(h.fill,0)
        if(h.fill>0){
          assert.ok(p.mounted&&c.mate.fab.docked)
          close([h.dx,h.lift],[pitch,0])
        }
      }
    }
    assert.equal(pose('flood',1).pass.dome.fill,1)
  }
})

test('all 55 head layers trace the original envelope with the nozzle below the gel',()=>{
  const {moves,layers,time}=program.headPath
  assert.equal(layers,55)
  const stage=line.rounds[0].find(s=>s.k==='head_print')
  let count=0
  for(const m of moves){
    if(!m.wet)continue
    const c=sample(stage,.12+.8*(m.t+m.end)/(2*time))
    assert.ok(c.pass.stroke.flow)
    assert.ok(c.pass.dome.clip<=c.level&&c.level<=.088)
    assert.ok(c.nroot[1]<-.3)
    close(c.pass.stroke.tip,m.a.map((v,i)=>(v+m.b[i])/2))
    count++
  }
  assert.equal(count,4970)
  close([sample(stage,1).pass.dome.volume],[program.shell.volumes.wall-program.shell.volumes.air])
})

test('B clears the pin cap on both rotations and holds the same patch through withdrawal',()=>{
  const stage=line.rounds[0].find(s=>s.k==='head_pull')
  let passes=0,prev=false,holds=0
  for(let i=0;i<=850;i++){
    const c=sample(stage,i/850),h=c.pass.dome,b=c.mate
    const angle=b.wrist*180/Math.PI
    const raised=angle>=120&&angle<=165
    if(!prev&&raised)passes++
    prev=raised
    if(!raised&&!b.fab.vac)continue
    const solids=parentSolids(J,b)
    const part=id=>solids.find(a=>a.id===id)
    if(raised)assert.ok(obbDepth(part('tool.crank'),part('link.F+.cap'))<-.001)
    if(b.fab.vac){
      const lip=part('tool.lip')
      close(lip.p,[h.x+.225,0,h.z+.0785+lip.half[2]],.000003)
      holds++
    }
  }
  assert.equal(passes,2)
  assert.ok(holds>350)
})

test('the scrubber covers every step up to the final refill',()=>{
  for(const [g,round] of line.rounds.entries()){
    const chapters=line.tracks[g]
    assert.deepEqual(chapters.map(s=>s.name),['Print','Assemble','Test','Exit','Head','Open','Tail','Seat','Relay'])
    for(const s of round){
      const chapter=chapters[s.local]
      assert.ok(s.d0>=chapter.d0&&s.d0+s.disp<=chapter.d0+chapter.disp)
      const mid=locate(line,s.d0+s.disp/2)
      assert.equal(mid.s,s)
      close([mid.f],[.5])
    }
  }
  assert.equal(locate(line,line.total-.0001).s.k,'flood')
})

test('only the linkage and yoke run together, and B is parked for both shell prints',()=>{
  for(const round of line.rounds){
    let together=false
    const shells=new Set()
    for(const s of round)for(let i=0;i<=48;i++){
      const c=sample(s,i/48),b=c.mate
      const aMode=toolMode(c),bMode=toolMode(b)
      if(bMode==='structural ink'){
        assert.equal(s.k,'printLinkage')
        if(aMode==='structural ink')together=true
      }
      if(s.k==='head_print'||s.k==='tail_print'){
        assert.equal(bMode,'closed')
        assert.equal(b.fab.docked,false)
        assert.equal(b.ext,0)
        assert.ok(!b.fab.head&&!c.fab.head)
        assert.equal(c.pass.stroke.arm,'A')
        assert.equal(aMode,c.pass.stroke.flow?'silicone':'closed')
        if(c.pass.stroke.flow)shells.add(s.k)
      }else assert.notEqual(aMode,'silicone')
    }
    assert.ok(together)
    assert.deepEqual([...shells],['head_print','tail_print'])
  }
})

test('the exported head and tail paths have exactly one extrusion owner',()=>{
  const trace=fourTrace(program)
  for(const [key,path] of [['head_print',program.headPath],['tail_print',program.foldPath]]){
    const stage=program.successions.find(s=>s.key===key)
    const block=trace.split('M0 ; '+stage.name+'\n')[1].split('M0 ;')[0]
    const lines=block.split('\n').filter(s=>/^G[01] /.test(s))
    assert.equal(lines.length,path.moves.length)
    assert.ok(lines.every(l=>l.includes(' ; A Q ')&&!l.includes(' ; B ')))
  }
})


test('only a seated tail covers a cuff, including the brief contact after extraction',()=>{
  for(const round of line.rounds){
    const contact=(key,f)=>{
      const c=sample(round.find(s=>s.key===key),f)
      const {parent,left,right}=engagement(c.mate.red,c.pass)
      return [parent,left,right]
    }
    close(contact('printLinkage',.26),[1,0,0])
    close(contact('clear',1),[0,0,0])
    close(contact('head_pull',1),[0,0,1])
    close(contact('head_clear',0),[0,0,1])
    close(contact('tail_print',.8),[0,0,0])
    close(contact('push',.5),[0,1,0])
    close(contact('flood',.9),[0,1,1])
    close(contact('approach',0),[1,0,0])
  }
  const pass={dome:{open:1,dx:1.24},tail:[1.24,0,2*Math.PI]}
  assert.equal(engagement([0,0,0],pass).left,1)
  assert.equal(engagement([0,0,0],{...pass,tailDz:.012}).left,0)
  assert.equal(engagement([0,0,0],{...pass,tail:[1.24,0,Math.PI]}).left,0)
  close([engagement([.4845,0,Math.PI]).parent],[.5])
})

test('the compound skin follows each print path and the generations inherit one pair of cells at a time',()=>{
  const sites=lensSites(J.hull.tail.v)
  assert.equal(sites.length,cellsPerSide(4))
  assert.equal(sites.length,new Set(sites.map(p=>p.slice(0,3).join())).size)
  for(const [x,y,z,r] of sites){
    assert.ok(z>.065&&x<-.094&&y>=-1e-6&&r>.004&&r<.03)
  }
  for(const [g,round] of line.rounds.entries()){
    assert.equal(cellsPerSide(g+1),cellsPerSide(g)+1)
    for(const k of ['printLinkage','head_print','tail_print']){
      const stage=round.find(s=>s.key===k)
      const peak=[0,0]
      for(let i=0;i<=48;i++){
        const c=sample(stage,i/48)
        const a=progress(c,program.jobs.Linkage.volume),b=progress(c.mate,program.mate.job.volume)
        assert.ok(a>=0&&a<=1.000001&&b>=0&&b<=1.000001)
        if(k!=='printLinkage')assert.equal(b,0)
        peak[0]=Math.max(peak[0],a)
        peak[1]=Math.max(peak[1],b)
      }
      assert.ok(peak[0]>.75)
      if(k==='printLinkage')assert.ok(peak[1]>.6)
    }
  }
})
