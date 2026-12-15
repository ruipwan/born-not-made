import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assembly,transfer,reserves,testStroke,fk,parts,nest,grip,closedTip,packed} from '../simulator/lineage/arm.mjs'
import {
  chapters,forms,sourceX,study,aperture,entrance,program,genName,radius,outletRadius,
  TAU,AXIS,arm,at,bed,bodyPose,printX,dock,first,STATION,clamp,cursor,delivery,folded,halfGap,inflate,
  inflation,joints,halfLength,motion,plan,profile,reach,resin,rise,score,total
} from '../simulator/lineage/model.mjs'

test('One complete founder, three births and four retained arms',()=>{
  assert.equal(score[0].key,'seed')
  assert.equal(score.at(-1).key,'chorus')
  assert.ok(chapters.every((_,i)=>score.some(c=>c.act===i)))
  assert.deepEqual(score.filter(s=>!s.gen).map(s=>s.key),['seed'])
  for(const t of [0,total,first(1,'seat',true).end,0]){
    for(const tail of [true,false]){
      const body=bodyPose(t,0,tail)
      assert.equal(body.fill,1)
      assert.equal(body.x,dock(0)+(tail?-6:6))
      assert.equal(body.y,AXIS)
    }
  }
  assert.equal(score[0].start,0)
  for(const [i,s] of score.entries()){
    assert.equal(at(s.start),s)
    if(i)assert.equal(score[i-1].end,s.start)
    assert.ok(s.dt>0)
  }
  assert.equal(score.at(-1).end,total)
  let previous=score[0].end
  for(const gen of [1,2,3]){
    const all=score.filter(s=>s.gen===gen)
    const heads=all.filter(s=>!s.tail&&s.key==='print')
    const tails=all.filter(s=>s.tail&&s.key==='print')
    assert.equal(heads.length,1);assert.equal(tails.length,1)
    assert.ok(Math.min(heads[0].start,tails[0].start)>=previous)
    for(const part of [heads[0],tails[0]]){
      const order=all.filter(s=>s.tail===part.tail&&['print','cure','release','fill'].includes(s.key))
      assert.deepEqual(order.map(s=>s.key),['print','cure','release','fill'])
    }
    assert.deepEqual(all.filter(s=>s.key!=='chorus').map(s=>s.key),
      ['print','cure','release','fill','build','seat','turn','print','cure','release','fill','dock','live'])
    for(const s of all)assert.equal(s.owner,['live','chorus'].includes(s.key)?gen:gen-1)
    assert.equal(all[0].start,previous)
    assert.equal(tails[0].start,previous)
    previous=all.find(s=>s.key==='live').end
  }
})

test('Closed shells taper symmetrically to two points, opening only for passage',()=>{
  for(const id of forms.keys()){
    let prev=radius
    for(let k=1;k<=512;k++){
      const u=k/512,r=profile(u,false,id)
      assert.equal(r,profile(u,true,id))
      assert.ok(r>=0&&r<prev)
      prev=r
    }
    assert.equal(profile(0,false,id),radius)
    assert.equal(prev,0)
    const closed={open:0,scale:1}
    assert.deepEqual(aperture(total,id),closed)
    if(id===forms.length-1)continue
    for(const rear of [true,false]){
      const print=first(id+1,'print',rear),release=first(id+1,'release',rear)
      assert.deepEqual(aperture(print.end,id),closed)
      for(const t of [release.start,release.end]){
        const {open}=aperture(t,id)
        assert.equal(profile(1,false,id,open),outletRadius)
        assert.equal(profile(1,true,id,open),0)
      }
    }
    assert.deepEqual(aperture(first(id+1,'dock').end,id),closed)
  }
})

function* programHeader(p){
  const lines=program(p)
  for(let n=0;n<5;n++)yield lines.next().value
}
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

for(const gen of [1,2,3])for(const tail of [false,true]){
  const name=genName[gen]+' '+(tail?'Rear':'Front')
  test(name+' · paths, material accounting and four-axis reach',()=>{
    const p=plan(tail,true,gen),M=p.moves
    assert.match([...programHeader(p)].join(' '),new RegExp('Parent '+genName[gen-1]+' onboard arm to '+genName[gen]))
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
  test(name+' · sampled pack clears the front shell during release',()=>{
    // Reduced circular envelope only. Excludes fittings, arm, tether,
    // fluid, lip compliance and manufacturing tolerances.
    const grid=[]
    for(let j=0;j<180;j++)for(let i=0;i<=80;i++){
      const a=j*TAU/180,u=i/80,r=folded(u,a,tail,gen)+halfGap+(u*rise<=5.05?3.9:0)+resin.bead/2
      grid.push([u*rise,r*Math.cos(a),r*Math.sin(a)])
    }
    let margin=Infinity
    for(let i=0;i<=180;i++){
      const {tilt,x,y}=delivery(i/180),s=Math.sin(tilt),c=Math.cos(tilt)
      for(const [u,v,z] of grid){
        const X=x+u*c-v*s,Y=y+u*s+v*c
        if(X>halfLength(gen-1)+4)continue
        const limit=profile(clamp(X/halfLength(gen-1)),false,gen-1,1)-9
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

test('The two printed shells stay on the tool origin, roll, then dock coaxially',()=>{
  for(let gen=1;gen<4;gen++){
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

test('Assembly and carry stay within four-axis reach, including the cam law',()=>{
  for(const path of [assembly,transfer])for(let n=0;n<=3000;n++){
    const o=path(n/3000),p=o.tip,q=joints(...p)
    assert.ok(q.ok)
    const wristY=arm.y+arm.l1*Math.sin(q.a)+arm.l2*Math.sin(q.b)
    assert.ok(Math.abs(q.drop-(84+4*Math.max(0,253-wristY)))<1e-8)
    const check=fk(q)
    for(let j=0;j<3;j++)assert.ok(Math.abs(check[j]-p[j])<1e-8)
    if(o.carry)assert.deepEqual(p,o.contact)
  }
  assert.deepEqual(assembly(1).tip,transfer(0).tip)
  assert.deepEqual(transfer(0).anchor,nest)
  assert.equal(parts[3].span,-parts[5].span)
  assert.equal(parts[6].span,-parts[8].span)
  assert.ok(Math.abs(closedTip[0]-35.25-(nest[0]+grip[0]))<.005)
  assert.equal(packed.drop,84)
})
test('Direct handoff is coaxial and continuous at the wrist release',()=>{
  for(let gen=1;gen<4;gen++){
    const seat=first(gen,'seat',true)
    const when=seat.start+.83*seat.dt
    const {x,y,z,yaw}=bodyPose(when,gen,true)
    const [sx,sy,sz]=transfer(.83).anchor
    assert.equal(x,sourceX(gen)+entrance)
    assert.equal(sx+sourceX(gen),x-arm.x)
    assert.equal(sy,y+arm.y-AXIS)
    assert.equal(sz+STATION,z)
    assert.equal(yaw,0)
    const {open,scale}=aperture(when,gen-1)
    assert.equal(open,1)
    assert.ok(Math.abs((x-dock(gen-1)-6)-scale*halfLength(gen-1)-16)<1e-6)
    assert.equal(aperture(first(gen,'turn',true).end,gen-1).scale,1)
  }
})
test('No lost drives on replay, and each generation begins a new cuff',()=>{
  for(const cue of score.concat(score.slice().reverse())){
    const {sets,seated}=reserves(cue.start)
    assert.equal(sets.reduce((a,b)=>a+b,0)+seated,forms.length)
    if(cue.key==='print'){
      // During the front print the new drive is already in the rear shell.
      const holder=cue.tail?cue.owner:cue.gen
      assert.ok(sets[holder]>0)
      assert.equal(seated,holder)
    }
  }
  assert.deepEqual(reserves(total),{sets:[0,0,0,1],seated:3})
  for(let i=0;i<forms.length;i++){
    assert.equal(testStroke(i,score.at(-1).start).mark,0)
    assert.equal(testStroke(i,total).mark,1)
  }
  assert.equal(new Set(forms.map(f=>[f.half,f.power].join('-'))).size,forms.length)
})
test('An underinflated shell or missing cuff blocks descendants, never the founder',()=>{
  const ok={pressure:6.3,stiffness:1,ring:true}
  const normal=study(ok),weak=study({...ok,pressure:3}),bare=study({...ok,ring:false})
  assert.equal(normal.limit,total)
  assert.equal(at(weak.limit),first(1,'fill',true))
  assert.equal(at(bare.limit),first(1,'dock'))
  assert.deepEqual(weak.tables[0][0].at(-1),normal.tables[0][0].at(-1))
  assert.ok(weak.reason&&bare.reason)
  assert.equal(study(ok).reason,'')
})
