import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  TAU,AXIS,arm,at,bed,bodyPose,printX,dock,first,STATION,clamp,cursor,delivery,folded,halfGap,inflate,
  inflation,joints,length,motion,plan,profile,reach,resin,rise,score,total
} from '../simulator/lineage/model.mjs'

test('Three complete births, both copies use the newly assembled arm',()=>{
  assert.equal(score[0].start,0)
  for(const [i,s] of score.entries()){
    assert.equal(at(s.start),s)
    if(i)assert.equal(score[i-1].end,s.start)
    assert.ok(s.dt>0)
  }
  assert.equal(score.at(-1).end,total)
  let previous=-1
  for(const gen of [0,1,2]){
    const all=score.filter(s=>s.gen===gen)
    const heads=all.filter(s=>!s.tail&&s.key==='print')
    const tails=all.filter(s=>s.tail&&s.key==='print')
    assert.equal(heads.length,1);assert.equal(tails.length,1)
    assert.ok(Math.min(heads[0].start,tails[0].start)>=previous)
    for(const part of [heads[0],tails[0]]){
      const order=all.filter(s=>s.tail===part.tail&&['print','cure','release','fill'].includes(s.key))
      assert.deepEqual(order.map(s=>s.key),['print','cure','release','fill'])
    }
    const ordered=['turn','links','build','seat','dock','live'].map(key=>all.find(s=>s.key===key).start)
    assert.deepEqual(ordered,ordered.slice().sort((a,b)=>a-b))
    previous=all.find(s=>s.key==='live').end
  }
})

test('Time-resolved flow, low pressure and fold resistance change the result',()=>{
  const normal=inflate(),low=inflate(3),stiff=inflate(6.3,1.35)
  const a=inflation(normal,.32)
  assert.ok(a.p[0]>a.p[23]&&a.y[0]>a.y[23])
  assert.ok(inflation(stiff,.32).mean<a.mean)
  assert.ok(inflation(normal,1).mean>.99)
  assert.ok(inflation(low,1).mean<.7)
  assert.equal(inflation(normal,0).mean,0)
  assert.deepEqual(inflation(normal,.32),a)
  for(const row of normal) for(const p of row.p)assert.ok(p>=0&&p<=6.3)
})

for(const tail of [false,true]){
  const name=tail?'Tail':'Head'
  test(name+' · paths, material accounting and four-axis reach',()=>{
    const p=plan(tail),M=p.moves
    const roles=new Set()
    let lastVolume=0,clock=0,biggest=0,maxErr=0,peakTurn=0
    for(const [i,m] of M.entries()){
      assert.ok(m.s>clock&&m.vol>=lastVolume)
      if(!m.wet)assert.equal(m.vol,lastVolume)
      if(i)assert.ok(Math.abs(m.c-M[i-1].c)<=240*m.dur+.012)
      clock=m.s;lastVolume=m.vol;roles.add(m.role)
      peakTurn=Math.max(peakTurn,Math.abs(m.c))
      biggest=Math.max(biggest,Math.hypot(m.x-reach,m.y))
      // 12 mm between the two local origins at the dock.
      const q=joints(m.x+12,m.z,-m.y)
      assert.ok(q.ok,'unreachable point '+i)
      const r=arm.wrist+arm.l1*Math.cos(q.a)+arm.l2*Math.cos(q.b)
      const x=arm.x+r*Math.cos(q.yaw)-12,y=r*Math.sin(q.yaw)
      const z=arm.y+arm.l1*Math.sin(q.a)+arm.l2*Math.sin(q.b)-q.drop
      maxErr=Math.max(maxErr,Math.hypot(m.x-x,m.y-y,m.z-z))
      if(i%503===0){
        assert.equal(cursor(p,0,m.s).i,i)
        assert.match(motion(m),/^G1 X[-.\d]+ Y[-.\d]+ Z[-.\d]+ C[-.\d]+ F[.\d]+ ; (ON|OFF) V/)
      }
    }
    assert.ok(biggest+resin.bead/2<106&&peakTurn<360)
    assert.ok(maxErr<1e-7)
    assert.ok(Math.abs(p.dist*Math.PI*(resin.bead/2)**2-p.volume)<1e-5)
    assert.ok(p.checks.neck<1.06&&p.checks.minGap>resin.bead)
    assert.ok(roles.has('Inner skin')&&roles.has('Outer skin')&&roles.has('Web')&&roles.has('Cuff')&&roles.has('Seal'))
    assert.equal(roles.has('Cap'),tail)
    assert.equal(M[0].z,bed);assert.equal(M.at(-1).z,bed+rise)
    let old=-1
    for(let j=0;j<=1500;j++){
      const c=cursor(p,j/1500);assert.ok(c.s>=old);old=c.s
    }
    assert.equal(cursor(p,1).i,M.length-1)
    console.log(name,M.length,'moves, envelope radius',biggest.toFixed(2),'mm, maximum TCP error',maxErr.toExponential(3),'mm')
  })
  test(name+' · sampled pack clears the ideal head during release',()=>{
    // Reduced circular envelope only. Excludes fittings, arm, tether,
    // fluid, lip compliance and manufacturing tolerances.
    const grid=[]
    for(let j=0;j<180;j++)for(let i=0;i<=80;i++){
      const a=j*TAU/180,u=i/80,r=folded(u,a,tail)+halfGap+(u*rise<=5.05?3.9:0)+resin.bead/2
      grid.push([u*rise,r*Math.cos(a),r*Math.sin(a)])
    }
    let margin=Infinity
    for(let i=0;i<=180;i++){
      const {tilt,x,y}=delivery(i/180),s=Math.sin(tilt),c=Math.cos(tilt)
      for(const [u,v,z] of grid){
        const X=x+u*c-v*s,Y=y+u*s+v*c
        if(X>length(false)+4)continue
        const limit=profile(clamp(X/length(false)),false)-9
        margin=Math.min(margin,limit-Math.hypot(Y-AXIS,z))
      }
    }
    console.log(name,'sampled radial margin',margin.toFixed(2),'mm')
    assert.ok(margin>2)
  })
}
test('Disabling the cuff removes its extrusion passes',()=>{
  const p=plan(false,false)
  assert.ok(!p.moves.some(m=>m.role==='Cuff'))
})

test('The printed head and tail stay on the tool origin, roll, then dock coaxially',()=>{
  for(let gen=0;gen<3;gen++){
    for(const tail of [true,false]){
      const cue=first(gen,'print',tail)
      for(const t of [cue.start, cue.end-.01,first(gen,'cure',tail).end]){
        const pose=bodyPose(t,gen,tail)
        assert.ok(Math.abs(pose.x-printX(gen,tail))<1e-8)
        assert.equal(pose.z,STATION)
        assert.equal(pose.y,bed)
        assert.equal(pose.tilt,Math.PI/2)
      }
      if(gen)for(let i=0;i<=120;i++){
        const s=first(gen,'release',tail),exit=delivery(i/120)
        const p=bodyPose(s.start+s.dt*i/120,gen,tail)
        assert.ok(Math.abs(p.x-dock(gen-1)-6-exit.x)<1e-7)
        assert.ok(Math.abs(p.y-exit.y)<1e-7)
      }
    }
    const time=first(gen,'dock').end
    const h=bodyPose(time,gen,false),t=bodyPose(time,gen,true)
    assert.equal(h.x-t.x,12);assert.equal(h.z,t.z);assert.equal(h.y,t.y)
    assert.equal(h.yaw,0);assert.equal(t.yaw,Math.PI)
  }
})
