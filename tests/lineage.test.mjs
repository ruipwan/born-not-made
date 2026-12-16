import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { names, makeLineage, locate, startTime, sampleTail, copyPose } from '../simulator/lineage/relay.mjs'

const read = file => readFileSync(new URL('../simulator/' + file, import.meta.url), 'utf8')
const data = JSON.parse(read('doublewall/quilt.json'))
const page = read('lineage/index.html')
const quilt = read('doublewall/index.html')
const clear = read('transparent/index.html')
const copy = JSON.parse(read('tailcopy/tailcopy.json'))
import THREE from '../assets/vendor/three-r147/three.min.js'
import {sliceArm,flow,section,motorLoad} from '../simulator/lineage/slices.mjs'
import {makeProgram,stageTime,elapsed,trace} from '../simulator/lineage/fabricate.mjs'
import {printPose} from '../simulator/lineage/reach.mjs'
const loose=sampleTail(copy,590,data.tank.zf)
const jobs=sliceArm(THREE,data,copy,JSON.parse(read('doublewall/arm.json')),loose)
const program=makeProgram(data,copy,jobs,loose)
const line = makeLineage(data,copy,program)
const near = (x,y,eps=1e-9) => assert.ok(Math.abs(x-y) <= eps, x + ' vs ' + y)
const stage = (g,k) => line.rounds[g].find(s=>s.k===k)

test('the two original skins, cuff, texture, arm meshes and G-code are used directly', () => {
  for (const f of ['arm.json','quilt.json','quilt_print.gcode']) assert.ok(page.includes('("../doublewall/'+f+'")'))
  for (const f of ['tailcopy.json','tailcopy_print.gcode']) assert.ok(page.includes('("../tailcopy/'+f+'")'))
  assert.ok(read('tailcopy/tailcopy_print.gcode').includes('SCHEMATIC'))
  assert.ok(page.includes('img.src = "../doublewall/" + Q.tex'))
  assert.ok(read('doublewall/quilt_print.gcode').includes('SCHEMATIC'))
  assert.deepEqual(Object.keys(JSON.parse(read('doublewall/arm.json')).parts).sort(),
    ['B_Fix','B_Rot','EE','In_1','In_2','Join','Out_1','Out_2'])
  for (const face of ['outer','inner']) {
    const q = data.quilt
    const buf = gunzipSync(Buffer.from(q[face],'base64'))
    assert.equal(buf.length, q.na*q.nv*3*2)
  }
})

test('the visible arm and individual drives use the reference materials and the recorded mechanism', () => {
  const between = (s,a,b) => s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))
  const arm = s => between(s,'function oneHead()','  const low = new THREE.Group();')
  assert.ok(arm(page).length > 1200)
  assert.equal(arm(page),arm(quilt))
  const material = s => s.match(/function buildArm\([^)]*\) \{\s*(const mat = .*?;)/)[1]
  assert.equal(material(page),material(clear))
  const fade = s => s.match(/const REAR = \{ k: (.+?), c: (.+?), band: ([\d.]+)/).slice(1)
  assert.deepEqual(fade(page),fade(clear))
  const body = s => between(s,'function buildQuilt()', 'function buildNewborn()')
  assert.equal(body(page).replace('"../doublewall/" + Q.tex','Q.tex'),body(quilt))
  assert.ok(page.includes('const link = rigs[0].PARTS["A_"+n].clone()'))
  assert.ok(page.includes("setWorld(P['A_'+n],W[n])"))
  assert.ok(!page.includes('D.tray') && !page.includes('TC.tray'))
  assert.deepEqual(copy.order.flatMap(k=>copy.parts[k].links||[]).sort(),
    Object.keys(JSON.parse(read('doublewall/arm.json')).parts).sort())
})

test('four arms fabricated and assembled, three births, four head prints, one continuous clock and grouped timeline', () => {
  const head = data.stages.slice(0,11)
  const tail = copy.stages.slice(0,28)
  assert.equal(names.length,4)
  assert.equal(line.sequence.length,402)
  let n=0,seconds=0,total=0
  for (const [g,round] of line.rounds.entries()){
    const stages = round.filter(s=>s.source==='head')
    assert.deepEqual(stages.map(s=>s.key),head.slice(1,g===3?6:11).map(s=>s.key))
    assert.deepEqual(round.filter(s=>s.source==='tail').map(s=>[s.i0,s.i1,s.real]),
      [...tail.slice(8,24),...(g===3?[]:[...tail.slice(0,8),...tail.slice(24)])].map(s=>[s.i0,s.i1+1,s.real]))
    for(const s of round){
      const slot=line.tracks[g][s.local]
      assert.ok(s.d0>=slot.d0 && s.d0+s.disp<=slot.d0+slot.disp+1e-8)
      near(s.d0,total); near(s.r0,seconds)
      if(s.source==='head'){
        const src=head.find(h=>h.key===s.key)
        for(const k of ['disp','real','i0','i1']) near(s[k],src[k])
        for(let i=s.i0;i<s.i1;i++){
          const f=(i-s.i0)/(s.i1-s.i0), hit=locate(line,s.d0+s.disp*f)
          assert.equal(hit.s,s); near(hit.f,f)
          for(const k of ['q0','q1','q2','crank','nbi','rimx','pbar','ext','pr','gel','front'])
            assert.ok(Number.isFinite(data.fr[k][i]))
          n++
        }
      }
      total+=s.disp; seconds+=s.real
    }
  }
  assert.equal(n,3*(2376-120)+1486-120)
  near(line.total,total); near(line.real,seconds)
})

const at=(g,k,f)=>copyPose(line,data,copy,{s:stage(g,k),f})
test('three deliveries follow the original keel, rim stroke, folding crank, withdrawal and independent docking', () => {
  const F=data.fr
  for (let g=0;g<3;g++) {
    const push=stage(g,'birth_b'), extension=stage(g,'birth_c'), retreat=stage(g,'birth_d')
    const stroke=F.rimx.slice(push.i0,extension.i1)
    assert.ok(stroke.every((v,i) => !i || v>=stroke[i-1]))
    assert.ok(F.air.slice(push.i0,push.i1).every(Boolean))
    assert.equal(F.crank[push.i0],0); assert.equal(F.crank[extension.i1-1],1)
    assert.ok(stroke.at(-1)-stroke[0]>.29)
    assert.ok(F.tdx[retreat.i1-1]<F.tdx[retreat.i0])
    assert.ok(F.rimx[retreat.i1-1]>data.mouth.lip[0])
    const next=line.rounds[g+1][0], end=stage(g,'relay_gel')
    near(end.d0+end.disp,next.d0)
    const before=at(g,'relay_gel',1)
    assert.deepEqual(before.installed,copy.order)
    near(before.tail[0]+end.dx,next.dx)
    near(before.nroot[0]+end.dx,next.dx+data.base[0])
    near(end.dx+data.read.nb_dock_tdx+before.nbx,next.dx)
    near(before.head[0],before.red[0]); near(before.head[1],before.red[1])
    assert.deepEqual(line.old[g],[end.dx+before.red[0],before.red[1]])
    assert.ok(before.tail[0]-before.red[0]>2)
    for(const j of [0,1,2]) near(before.cq[j],line.home[j])
    near(before.gn,F.gn[line.mount])
  }
})

test('reject a missing wrist or misaligned child base', () => {
  const last=copy.fr[line.last], fr=copy.fr.slice()
  fr[line.last]={...last,nroot:[last.nroot[0]+.005,...last.nroot.slice(1)]}
  assert.throws(()=>makeLineage(data,{...copy,fr},program),/independently assembled/)
  fr[line.last]={...last,parts:{...last.parts,M4:[...last.parts.M4.slice(0,4),1]}}
  assert.throws(()=>makeLineage(data,{...copy,fr},program),/independently assembled/)
})

test('separate arm, permanent power pack and non-overlapping parked bodies on every return', () => {
  const q=data.quilt, raw=gunzipSync(Buffer.from(q.outer,'base64'))
  let right=-Infinity, halfWidth=0
  for(let i=0;i<raw.length;i+=6){
    right=Math.max(right,raw.readInt16LE(i)*q.scale)
    halfWidth=Math.max(halfWidth,Math.abs(raw.readInt16LE(i+2)*q.scale))
  }
  const {hypot,cos,sin}=Math
  for(const [x,y] of line.old){
    assert.ok(x+right<line.x1 && y+halfWidth<line.y1)
  }
  const hull=data.hull.tail.v
  const contour=[]
  for(let i=0;i<hull.length;i+=3*110) for(const j of [0,27,55,83])
    contour.push(hull.slice(i+j*3,i+j*3+2))
  for(const s of line.sequence){
    assert.ok(s.dx+right<line.x1)
    if(s.source==='head')continue
    for(let i=0;i<=24;i++){
      const c=at(s.g,s.k,i/24)
      for(const [x,y,r] of c.mode===2?[c.red,c.tail]:[c.red]){
        for(const [a,b] of contour){
          const px=s.dx+x+a*cos(r)-b*sin(r), py=y+a*sin(r)+b*cos(r)
          assert.ok(px>line.x0 && px<line.x1 && Math.abs(py)<line.y1)
          if(s.g)assert.ok(px>line.old[s.g-1][0]+right)
        }
      }
      if(c.installed.includes('P')){
        const [x,y,r]=c.nroot
        near(c.parts.P[0],x+.113*cos(r),.00001)
        near(c.parts.P[1],y+.113*sin(r),.00001)
        near(hypot(c.parts.P[0]-x,c.parts.P[1]-y),.113,.00001)
      }
      if(c.x>=1849){
        near(c.nroot[0],c.tail[0]+data.base[0]*cos(c.tail[2]))
        near(c.nroot[1],c.tail[1]+data.base[0]*sin(c.tail[2]))
      }
    }
  }
})

test('all five pickups follow the same cup between frames and stay above the glass', () => {
  const {hypot,cos,sin}=Math, A=data.arm, floor=data.tank.zf
  const tip=(q,r)=>{
    const [a,b,c]=q, reach=A.SF+A.L1*sin(b)+A.L2*cos(c)+A.STEM_F
    return [r[0]+data.base[0]*cos(r[2])+reach*cos(a+r[2]),
      r[1]+data.base[0]*sin(r[2])+reach*sin(a+r[2]),
      data.base[2]+A.SZ+A.L1*cos(b)-A.L2*sin(c)+A.HEAD_BOT-A.tools.cup]
  }
  const bottom={M1:floor-data.base[2],P:0,M2:.1105013941,M3:.0658190569,
    M4:tip(copy.parts.M4.q,[0,0,0])[2]-data.base[2]}
  const seen=[],still=sampleTail(copy,0,floor),before=JSON.stringify(copy.fr)
  let prev=still,held=0
  for(let n=0;n<=2009*32;n++){
    const c=sampleTail(copy,n/32,floor), t=tip(c.q,c.red),h=c.red[2]+c.q[0]
    assert.ok(c.installed.length>=prev.installed.length)
    if(c.installed.length>prev.installed.length)seen.push(c.installed.at(-1))
    let count=0
    for (const id of copy.order){
      const [x,y,z,a,state]=c.parts[id],p=prev.parts[id]
      if(id==='M1' && state<=1)near(z,data.base[2])
      if(state===0) for(const j of [0,1,2,3])near(c.parts[id][j],still.parts[id][j])
      if(state<=1)assert.ok(z+bottom[id]>=floor-1e-8)
      if(state!==p[4])assert.ok(hypot(x-p[0],y-p[1],z-p[2])<.000062)
      if(state!==1)continue
      held++;count++
      const pad=copy.parts[id].items[1], [u,v,w]=pad.c
      near(x+u*cos(a)-v*sin(a),t[0]-A.MAG.off*cos(h))
      near(y+u*sin(a)+v*cos(a),t[1]-A.MAG.off*sin(h))
      near(z+w+pad.s[1]/2,t[2]+A.MAG.P)
    }
    assert.ok(count<=1)
    prev=c
  }
  assert.equal(held,5*135*32)
  assert.deepEqual(seen,copy.order)
  assert.equal(JSON.stringify(copy.fr),before)
  for(let g=0;g<3;g++){
    assert.ok(at(g,'fold',.45).cw>.30)
    for(const id of copy.order){
      assert.equal(at(g,'carry'+id,.4).parts[id][4],1)
      assert.ok(at(g,'place'+id,.99).installed.includes(id))
    }
  }
})

test('direct links and reverse seeks resolve to the same recorded pose',()=>{
  for(const s of [...line.sequence].reverse()){
    const params=new URLSearchParams({gen:names[s.g],stage:s.k,f:'.615'})
    const t=startTime(line,params), hit=locate(line,t)
    assert.equal(hit.s,s); near(hit.f,.615)
    assert.equal(locate(line,startTime(line,new URLSearchParams({t}))).s,s)
  }
  assert.equal(locate(line,startTime(line,new URLSearchParams('gen=III&stage=birth_c'))).s.g,2)
  assert.equal(locate(line,-1).f,0); assert.equal(locate(line,line.total).f,1)
})

test('the display retains original open engineering issues',()=>{
  const open=data.checks.filter(c=>!c.ok)
  assert.ok(open.some(c=>c.name.includes('5.25 N')))
  assert.ok(open.some(c=>c.name.includes('docking plane')))
  assert.ok(open.some(c=>c.name.includes('7.8 mm')))
  assert.ok(page.includes('J.checks.filter'))
})


function actualTip(c) {
  const {cos,sin}=Math,A=data.arm
  const [x,y,h]=c.red,[q0,q1,q2]=c.q
  const r=A.SF+A.L1*sin(q1)+A.L2*cos(q2)+A.STEM_F
  return [x+data.base[0]*cos(h)+r*cos(h+q0),y+data.base[0]*sin(h)+r*sin(h+q0),
    data.base[2]+A.SZ+A.L1*cos(q1)-A.L2*sin(q2)+A.HEAD_BOT-A.tools.cup-(c.ext||0)*(A.tools.needle-A.tools.cup)]
}
test('contours use the reference FK and accumulate volume only along wet segments',()=>{
  let volume=0
  for(const [id,job] of Object.entries(jobs)){
    let length=0,time=0,count=0,prev
    assert.ok(job.marks.length>10)
    for(const m of job.moves){
      if(prev)assert.deepEqual(m.a,prev)
      near(m.t,time);near(m.length,length);assert.equal(m.bead,count)
      const d=Math.hypot(...m.b.map((x,k)=>x-m.a[k]))
      if(m.wet){length+=d;count+=6;near(m.a[2],m.b[2])}
      const peak=Math.min(m.wet?flow.feed:flow.travel,Math.sqrt(flow.accel*d))
      time+=d/peak+peak/flow.accel
      assert.ok(m.b[2]>=data.tank.zf+flow.height/2-1e-9)
      for(let i=0,n=Math.ceil(d/.002);i<=n;i++){
        const p=m.a.map((x,k)=>x+(m.b[k]-x)*i/n)
        const c=printPose(id,p)
        actualTip(c).forEach((v,k)=>near(v,p[k]))
      }
      prev=m.b
    }
    near(job.length,length);near(job.time,time);near(job.volume,length*section)
    assert.equal(job.beads.length,count)
    volume+=job.volume
  }
  near(volume,program.volume)
})
test('every drive travels with the same physical cup, then remains seated while the housing closes',()=>{
  const {cos,sin}=Math
  for(const s of line.rounds[0].filter(s=>s.motor!==undefined)){
    const drive=program.drives[s.motor],A=data.arm
    assert.ok(drive.mass*9.81+drive.mass*flow.accel<program.capacity)
    for(let i=0;i<=500;i++){
      const f=i/500,c=at(0,s.k,f),h=c.red[2]+c.q[0]+c.wrist
      assert.ok(Math.abs(c.wrist)<=Math.PI)
      const part=c.fab.drives[s.motor],tip=actualTip(c)
      if(c.fab.vac){
        near(tip[0]-A.MAG.off*cos(h),part[0]);near(tip[1]-A.MAG.off*sin(h),part[1])
        near(tip[2]+A.MAG.P,part[2]);near(h,program.heading)
      }else assert.deepEqual(part,f<.30?drive.stock:drive.target)
    }
  }
})
test('every parent starts with raw inserts, finishes all strokes, assembles, parks and only then prints the head',()=>{
  for(const [g,round] of line.rounds.entries()){
    const keys=round.map(s=>s.k)
    const order=['approach','printM4','setM4','liftM4','placeBatchM4','redockM4','printM3','printM3b','printM3c','printM2',
      'printP','printSeat','printM1','green','placeBatchM1','insertYaw','printHub','printCap','placeBatchCap','insertLeft','insertRight','printLid','armCure','openWork','pickM1','placeP','placeM2','placeM3','placeM4','fold','park','resume','gel','print','cure']
    if(g<3)order.push('birth_b','tail_print','tail_birthb','unpark','drivein','join')
    for(const [i,k] of order.entries())assert.ok(keys.indexOf(k)>(i?keys.indexOf(order[i-1]):-1))
    let counts=program.empty,volume=0
    for(const s of round.filter(s=>s.source==='fab')){
      for(let i=0;i<=64;i++){
        const f=i/64,c=at(g,s.k,f)
        near(stageTime(s,elapsed(s,f)),f)
        assert.ok(c.early);assert.equal(c.mode,0)
        assert.ok(c.fab.volume>=volume-1e-12)
        for(const id in counts)assert.ok(c.fab.counts[id]>=counts[id])
        if(c.fab.head)actualTip(c).forEach((x,k)=>near(x,c.fab.head.tip[k]))
        volume=c.fab.volume;counts=c.fab.counts
      }
    }
    near(volume,program.volume)
    for(const id in counts)assert.equal(counts[id],jobs[id].moves.length)
    const w=at(g,'park',1)
    assert.deepEqual(w.nroot,line.waiting.nroot)
    if(g<3){
      assert.deepEqual(at(g,'tail_print',.5).nroot,w.nroot)
      assert.deepEqual(at(g,'unpark',0).nroot,w.nroot)
      const back=at(g,'unpark',1),seat=at(g,'drivein',0)
      back.nroot.forEach((x,i)=>near(x,seat.nroot[i],1e-5))
    }
  }
})
test('the tip, parent base and new arm stay continuous at manufacturing handoffs',()=>{
  const r=line.rounds[1]
  for(let j=1;j<r.length && r[j].source!=='head';j++){
    const prev=at(1,r[j-1].k,1),next=at(1,r[j].k,0)
    actualTip(prev).forEach((x,i)=>near(x,actualTip(next)[i],.0001))
    prev.red.slice(0,2).forEach((x,i)=>near(x,next.red[i],.0001))
    if(next.fab)for(const id of copy.order)assert.deepEqual(prev.parts[id],next.parts[id])
    if(prev.nroot&&next.nroot)prev.nroot.forEach((x,i)=>near(x,next.nroot[i],.0001))
  }
})

test('the sealed motor load increases as the motor clears the waterline',()=>{
  const line=data.read.wl[0]
  program.drives.forEach((m,i)=>{
    const dry=motorLoad(i,.192,line,m.mass)
    near(dry,9.81*m.mass)
    let prev=0
    for(let z=m.stock[2];z<=.192;z+=.001){
      const f=motorLoad(i,z,line,m.mass)
      assert.ok(f>=prev-1e-10 && f<=dry+1e-10);prev=f
    }
    assert.ok(motorLoad(i,m.stock[2],line,m.mass)<dry)
  })
})

test('schematic path exports four joints, base and cumulative volume through all drive insertions',()=>{
  const text=trace(program)
  assert.ok(text.includes('SCHEMATIC ONLY'))
  assert.ok(!/NaN|undefined|Infinity/.test(text))
  for(const m of program.drives){
    const contact=text.split('\n').find(l=>l.startsWith('; insert'+m.name+' ') && l.endsWith(' V 1'))
    assert.ok(Number(contact.split(' Q ')[1].split(' ')[3])>0)
  }
  let e=0
  for(const row of text.split('\n')){
    if(!row.startsWith('G'))continue
    assert.ok(row.includes(' Q ')&&row.includes(' B '))
    const v=Number(row.match(/ E([\d.]+)/)[1])
    if(row.startsWith('G0'))near(v,e)
    else assert.ok(v>=e)
    e=v
  }
  near(e,program.volume*1e6,1e-6)
})

test('a normal-force check alone misses three off-centre lifts',()=>{
  const checks=program.checks
  assert.deepEqual(Object.keys(checks).filter(id=>!checks[id].balanced),['M2','M1','Cap'])
  for(const j of Object.values(jobs)){
    const c=checks[j.id]
    assert.ok(c.weight < program.capacity && c.cover>0 && c.wall>0)
    near(c.limit,(program.capacity-c.weight)*flow.radius)
    near(c.moment,c.weight*c.offset)
  }
  assert.ok(checks.M1.moment>.170 && checks.M1.limit<.019)
  assert.ok(checks.P.moment<.001)
})

test('flush lands do not cross the adjoining section plane in the assembled frame',()=>{
  for(const [lower,upper] of [['M1','Hub'],['Hub','Cap'],['Cap','Lid'],['M3','M3b'],['M3b','M3c']]){
    const a=jobs[lower],b=jobs[upper]
    near(a.target[2],b.target[2]-b.thickness)
  }
  for(const job of Object.values(jobs)){
    const last=job.marks.at(-1)
    near(job.origin[2],last.z+flow.height/2)
  }
})
