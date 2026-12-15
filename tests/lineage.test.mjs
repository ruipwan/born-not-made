import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assembly,transfer,reserves,testStroke,fk,parts,command,short,bank,packed} from '../simulator/lineage/arm.mjs'
import {
  chapters,forms,sourceX,study,axial,entrance,program,genName,radius,outletRadius,
  TAU,AXIS,arm,at,bed,bodyPose,printX,dock,first,STATION,clamp,cursor,delivery,folded,halfGap,inflate,
  inflation,joints,length,motion,plan,profile,reach,resin,rise,score,total,
  displacement,supportLoad,WATER,FLOOR,N,channels,flow,gap,RAD,manifoldEnd,ribEnd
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

test('Permanent oblique opening, shared cuff and closed rear',()=>{
  for(const id of forms.keys()){
    assert.equal(profile(0,false,id),radius)
    assert.equal(profile(0,true,id),radius)
    assert.equal(profile(1,false,id),outletRadius)
    assert.ok(Math.abs(profile(1,true,id))<1e-9)
    assert.equal(axial(1,-1,false,id)-axial(1,1,false,id),94)
    for(let k=1;k<=512;k++){
      const u=k/512
      assert.ok(profile(u,false,id)>=outletRadius)
      assert.ok(axial(u,1,false,id)>axial(u-1/512,1,false,id))
    }
  }
})

test('The dry estimate fails at a submerged lip and flooding reduces displacement in deeper water',()=>{
  for(const id of forms.keys()){
    const s=displacement(id),low=displacement(id,WATER-10),high=displacement(id,WATER+s.lip/2)
    assert.ok(s.lip>0&&Math.abs(low.lip-s.lip-10)<1e-8)
    assert.ok(s.dry>low.dry&&s.dry>=s.flooded&&s.flooded>0)
    assert.ok(high.dry>s.dry&&high.dry>high.flooded)
    assert.equal(displacement(id,WATER+s.lip+.01).dry,null)
    assert.equal(displacement(id,FLOOR).flooded,0)
  }
})

test('The wheels carry a positive static load even with the largest dry displacement',()=>{
  // Each retained arm and each sealed spare set contributes 2.4 kg.
  // For this screen one litre of fresh water displaces one kg.
  for(let id=0;id<forms.length;id++){
    const {dry}=displacement(id)
    const when=id?first(id,'live').end:0
    const spares=reserves(when).sets[id]
    const empty=supportLoad(id),loaded=supportLoad(id,spares)
    assert.equal(empty.armKg,2.4)
    assert.ok(Math.abs(loaded.armKg-2.4*(1+spares))<1e-9)
    for(const {armKg,normalN} of [empty,loaded]){
      assert.ok(normalN>0)
      assert.ok(Math.abs(normalN+9.81*dry-9.81*armKg)<1e-8)
    }
    assert.ok(loaded.normalN>empty.normalN)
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

for(const gen of [1,2,3])for(const tail of [false,true]){
  const name=genName[gen]+' '+(tail?'Rear':'Front')
  test(name+' · paths, material accounting and four-axis reach',()=>{
    const p=plan(tail,true,gen),M=p.moves
    const lines=program(p),header=[]
    let line=lines.next().value
    while(line.startsWith(';')){
      header.push(line)
      line=lines.next().value
    }
    assert.match(header.join(' '),new RegExp('Parent '+genName[gen-1]+' onboard arm to '+genName[gen]))
    assert.match(header.join(' '),/SIMULATION ONLY/)
    assert.ok(header.join(' ').includes((-FLOOR)+' mm above tank floor'))
    assert.equal(line,'G21 G90 G93')
    const roles=new Set()
    let lastVolume=0,clock=0,biggest=0,maxErr=0,peakTurn=0,prevMotor=0,wetDistance=0
    for(const [i,m] of M.entries()){
      assert.ok(m.s>clock&&m.vol>=lastVolume)
      assert.ok(Math.abs(m.s-clock-m.dur)<1e-9)
      if(!m.wet)assert.equal(m.vol,lastVolume)
      if(m.wet)assert.ok(m.vol>lastVolume&&m.vol-lastVolume<=flow*m.dur+.001)
      // Read the exported inverse feed, including rounding. Material and
      // valve state are annotations in this controller-neutral study.
      line=lines.next().value
      const cmd=line.match(/^G1 X([-\d.]+) Y([-\d.]+) Z([-\d.]+) C([-\d.]+) F([\d.]+) ; (ON|OFF) V([\d.]+) /)
      assert.ok(cmd&&+cmd[1]===m.x&&+cmd[2]===m.y&&+cmd[3]===m.z&&+cmd[4]===m.c)
      assert.equal(cmd[6],m.wet?'ON':'OFF')
      assert.equal(+cmd[7],m.vol)
      const duration=60/+cmd[5]
      assert.ok(Number.isFinite(duration)&&Math.abs(60/m.dur-+cmd[5])<.001001)
      clock=m.s;lastVolume=m.vol;roles.add(m.role)
      biggest=Math.max(biggest,Math.hypot(m.x-reach,m.y))
      // 12 mm between the two local origins at the dock.
      const q=joints(m.x+12,m.z,-m.y)
      assert.ok(q.ok,'unreachable point '+i)
      const [x,y,z]=fk(q)
      maxErr=Math.max(maxErr,Math.hypot(m.x+12-x,m.z-y,m.y+z))
      const motor=m.c-q.yaw/RAD
      peakTurn=Math.max(peakTurn,Math.abs(m.c),Math.abs(motor))
      if(i){
        const prev=M[i-1]
        const d=Math.hypot(m.x-prev.x,m.y-prev.y,m.z-prev.z)
        if(m.wet)wetDistance+=d
        assert.ok(d<=(m.wet?resin.rate:48)*duration+1e-8)
        assert.ok(Math.max(Math.abs(m.c-prev.c),Math.abs(motor-prevMotor))<=240*duration+1e-8)
      }
      prevMotor=motor
      if(i%503===0){
        assert.equal(cursor(p,0,m.s).i,i)
        assert.equal(line,motion(m))
      }
    }
    assert.deepEqual([...lines],['G94','M2'])
    assert.ok(biggest+resin.bead/2<106&&peakTurn<360)
    assert.ok(maxErr<1e-7)
    assert.ok(Math.abs(p.dist-wetDistance)<1e-6)
    assert.ok(p.film>0&&p.volume>p.film&&p.volume<p.dist*Math.PI*(resin.bead/2)**2)
    const meanFilm=p.film/(2*p.checks.deployed)
    assert.ok(Math.abs(meanFilm-gap(.5,profile(.5,tail,gen),tail).skin)<.02)
    assert.ok(Math.abs(p.volume-lastVolume)<.001)
    assert.ok(p.checks.neck<1.06&&p.checks.minGap>resin.bead)
    assert.ok(roles.has('Inner skin')&&roles.has('Outer skin')&&roles.has('Web')&&roles.has('Cuff')&&roles.has('Seal'))
    assert.equal(roles.has('Cap'),tail)
    // The paired passes may run in either direction. Each must close
    // independently, with material extruded along both walls.
    const radial=m=>Math.hypot(m.x-reach,m.y)
    let quilted=0,previousZ=-Infinity
    for(const layer of p.layers){
      assert.ok(M[layer.inner].z>previousZ)
      previousZ=M[layer.inner].z
      for(const start of [layer.inner,layer.outer]){
        const a=M[start],b=M[start+N]
        assert.ok(!a.wet&&b.wet&&a.x===b.x&&a.y===b.y&&a.z===b.z)
      }
      let ties=0
      for(let k=layer.inner+N+1;k<layer.outer;k++){
        if(M[k].role!=='Web')continue
        ties++
        assert.ok(M[k].wet&&!M[k-1].wet)
        assert.ok(Math.abs(radial(M[k])-radial(M[k-1])-2*halfGap)<.002)
      }
      assert.equal(ties,layer.u>=manifoldEnd&&layer.u<ribEnd?channels:0)
      if(ties)quilted++
      for(let j=1;j<=N;j++){
        const inside=M[layer.inner+j],outside=M[layer.outer+N-j]
        assert.ok(inside.wet&&M[layer.outer+j].wet)
        assert.ok(Math.abs(Math.hypot(inside.x-outside.x,inside.y-outside.y)-2*halfGap)<.002)
        if(!tail)assert.ok(radial(inside)>resin.bead/2)
      }
    }
    assert.ok(quilted>0)
    if(tail){
      const cap=M.slice(p.layers.at(-1).outer+N+1)
      assert.ok(cap.length>0&&cap.every(m=>m.role==='Cap'&&radial(m)<resin.bead/2))
    }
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
        if(X>length(false,gen-1)+4)continue
        // Bound all angles by the shortest generator and allow 10 mm
        // for the inner wall, ribs and rolled edge.
        const limit=Math.min(radius,profile(clamp(X/axial(1,1,false,gen-1)),false,gen-1))-10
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
      for(let i=0;i<=120;i++){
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

test('Assembly and guide motions stay within the short-stem workspace',()=>{
  for(const path of [assembly,transfer])for(let n=0;n<=3000;n++){
    const f=n/3000
    const p=path(f).tip,q=short(p)
    assert.ok(q.ok)
    assert.equal(q.drop,arm.short)
    const check=fk(q)
    for(let j=0;j<3;j++)assert.ok(Math.abs(check[j]-p[j])<1e-8)
    const cmd=command(first(1,path===assembly?'build':'seat',true),f)
    assert.ok(Math.abs(cmd.c)<=360&&Math.abs(cmd.c-cmd.q.yaw/RAD)<=360)
    assert.deepEqual(cmd.tip,check)
  }
  assert.deepEqual(assembly(1).tip,transfer(0).tip)
  assert.equal(transfer(0).anchor[0],bank)
  assert.equal(parts.length,4)
  assert.equal(packed.drop,arm.short)
  assert.equal(transfer(.63).tilt,-Math.PI/2)
  assert.ok(Math.abs(transfer(1).tilt)<1e-9)
})
test('Carrier rotates inside the rear shell and meets the base without a jump',()=>{
  for(let gen=1;gen<4;gen++){
    const when=first(gen,'seat',true).end
    const {x,y,z,yaw}=bodyPose(when,gen,true)
    const [sx,sy,sz]=transfer(1).anchor
    assert.equal(x,sourceX(gen)+entrance)
    assert.equal(sx+sourceX(gen),x-arm.x)
    assert.equal(sy,y+arm.y-AXIS)
    assert.equal(sz+STATION,z)
    assert.equal(yaw,0)
    assert.ok(x-dock(gen-1)-6>length(false,gen-1))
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
  assert.equal(new Set(forms.map(f=>[f.front,f.rear].join('-'))).size,forms.length)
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

test('A nearly deployed body still waits for the release threshold',()=>{
  const settings={pressure:4.3,stiffness:1,ring:true}
  const partial=study(settings),ready=study({...settings,pressure:4.4})
  const rear=inflation(partial.tables[1][1],1)
  assert.ok(rear.mean>.94&&rear.mean<.995)
  assert.equal(at(partial.limit),first(1,'fill',true))
  assert.equal(ready.limit,total)
  for(const table of ready.tables.slice(1).flat())assert.ok(inflation(table,1).mean>=.995)
})
