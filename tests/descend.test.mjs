import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {childMotion} from '../simulator/lineage/descend.mjs'
import {makeTwinWrist} from '../simulator/lineage/twins-wrist.mjs'
import {armShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {equipmentSolids} from '../simulator/lineage/fixtures.mjs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {childSolids} from '../simulator/lineage/paired.mjs'
import {followGenerations,pitch} from '../simulator/lineage/succession.mjs'
import {immersion} from '../simulator/lineage/hydro.mjs'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {driveSlot,slot} from '../simulator/lineage/drive-slot.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'
import {solveTip} from '../simulator/lineage/reach.mjs'

const load=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=sharedPorts(load('doublewall/quilt.json')),D=load('tailcopy/tailcopy.json')
const {PI,sin,cos,hypot,abs,min,max}=Math
const program=makeTwins(J,D)
const n=500,home=solveTip([.123,0,.130],0,0,0).q
const near=(a,b)=>assert.ok(abs(a-b)<1e-9,a+' vs '+b)
const axle=([x,y,h])=>[x+.005*cos(h),y+.005*sin(h),h]
const printing=['head_print','head_cure','head_pull','head_clear','tail_print','tail_cure','tail_birth']
const still=['clear',...printing,'meet','flood']

test('each travel leg starts at the previous pose and rolls around the wheel axle',t=>{
  const park=makeTwinWrist(J).sample(1)
  let prev={root:park.nroot,q:park.cq,mounted:false},peak=0
  for(const k of ['clear','exit',...printing,'drivein','join','push','meet','flood']){
    const start=childMotion(J,k,0)
    start.q.forEach((v,j)=>near(v,prev.q[j]))
    start.root.forEach((v,j)=>near(v,prev.root[j]))
    assert.equal(start.mounted,prev.mounted)
    for(let i=1;i<=n;i++){
      const c=childMotion(J,k,i/n)
      if(still.includes(k))assert.deepEqual(c,start)
      const [x,y,h]=axle(c.root),[u,v,a]=axle(prev.root)
      // The centre of the axle has no lateral motion. Each tyre rolls
      // forwards or backwards, including during opposite-wheel turns.
      near((x-u)*sin(h)-(y-v)*cos(h),0)
      const advance=(x-u)*cos(h)+(y-v)*sin(h)
      for(const side of [-1,1]){
        const roll=advance+side*.080*(h-a)
        peak=max(peak,abs(roll)*n/(k==='push'?150:k==='join'?120:100))
      }
      assert.ok(c.q[1]>=0&&c.q[1]<=110*PI/180&&c.q[2]>=0&&c.q[2]<=85*PI/180)
      c.q.forEach((q,j)=>assert.ok(abs(q-prev.q[j])<.04))
      prev=c
    }
  }
  assert.ok(peak<.030)
  assert.deepEqual(prev.q,home)
  prev.root.forEach((v,j)=>near(v,[pitch+J.base[0],0,0][j]))
  t.diagnostic('Peak tyre speed '+(1000*peak).toFixed(2)+' mm/s')
})

function checkClearance(arm,obstacles) {
  for(const a of arm)for(const b of obstacles){
    const r=a.radius+b.radius+.001
    if(abs(a.p[0]-b.p[0])>r||abs(a.p[1]-b.p[1])>r||abs(a.p[2]-b.p[2])>r)continue
    if(obbDepth(a,b)>-.001)assert.fail(a.id+' too close to '+b.id)
  }
}
function bounds(s){
  const [x,y,z,w]=s.r,[a,b,c]=s.half
  const dx=a*abs(1-2*y*y-2*z*z)+b*abs(2*(x*y-z*w))+c*abs(2*(x*z+y*w))
  const dz=a*abs(2*(x*z-y*w))+b*abs(2*(y*z+x*w))+c*abs(1-2*x*x-2*y*y)
  return {...s,radius:hypot(...s.half),dx,dz}
}

test('all arm solids pass the open lip, the arched roof and the next chamber',()=>{
  const closed=checkMesh([sharedShellShape(J)]),open=checkMesh([sharedShellShape(J,1)])
  const parent=armShapes(J,[J.base[0],0,0],home).map(bounds)
  const stock=childSolids(J,program.plan(program.stages[0],0)).map(bounds)
  for(const k of ['exit','drivein','join','push','meet','flood'])for(let i=0;i<=n;i++){
    const f=i/n,{root,q}=childMotion(J,k,f)
    const arm=armShapes(J,root,q).map(bounds),gate=k==='exit'&&f>=.12&&f<=.88
    const at=k+' '+f
    if(k==='exit')checkClearance(arm,parent)
    checkClearance(arm.filter(a=>a.id.startsWith('tool.')),arm.filter(a=>a.id.startsWith('base.')))
    for(const b of arm){
      const [x,y,z]=b.p
      assert.ok(z-b.dz>=J.tank.zf-1e-9,b.id+' below glass at '+at)
      if(b.id.endsWith('.wheel'))near(z-b.dz,J.tank.zf)
      const padded={...b,half:b.half.map(d=>d+.001)}
      if((gate?open:closed)(padded))assert.fail(b.id+' hit departing chamber at '+at)
      if(k==='join'||k==='push'||k==='meet'||k==='flood'){
        const headX=k==='join'?1.24:root[0]-J.base[0]
        if(closed({...b,p:[x-headX,y,z]}))assert.fail(b.id+' hit next chamber at '+at)
        checkClearance([{...b,p:[x-pitch,y,z]}],stock)
      }
      // Until both leaves have folded, stay clear of their entire sweep.
      if(k==='exit'&&!gate&&z-b.dz<=J.hull.dock[29])assert.ok(x+b.dx<.386||x-b.dx>.448,at+' '+b.id)
    }
  }
})

test('the arm bows under the new tail magnets and the rear plate lifts the deck',async t=>{
  const shell=checkMesh([driveSlot(J.hull.tail),driveSlot(J.hull.floor_mesh),...rimSurfaces(J)])
  const stores=equipmentSolids(J).map(bounds)
  const {tail}=await shellShapes(J),collider=checkMesh([{v:tail.v,t:tail.i}])
  let lifting=0
  for(let i=0;i<=n;i++){
    const f=i/n,{root:[x,y,h],q,tailDz,mounted}=childMotion(J,'drivein',f)
    assert.equal(mounted,f>=.92)
    const local=[.80-x,-y,h-PI]
    const distance=local[0]-.080-slot.stop
    if(mounted)near(distance,0)
    if(distance>=slot.run)near(tailDz+slot.keel,J.tank.zf)
    else if(distance>1e-9){
      const u=distance/slot.run
      near(tailDz+.003*u**3*(10+u*(-15+6*u)),0)
      lifting++
    }else near(tailDz,0)
    const arm=armShapes(J,local,q).map(bounds)
    checkClearance(arm,stores.map(b=>({...b,p:[b.p[0],b.p[1],b.p[2]+tailDz]})))
    for(const b of arm){
      if(shell(b,tailDz)||collider(b,tailDz))assert.fail(b.id+' struck tail at '+f)
    }
  }
  assert.ok(lifting>10)
  t.diagnostic(lifting+' samples while climbing the deck ramps')
})

test('the moving collision bodies follow the arm and its static load stays inside the skids',t=>{
  const file=new URL('../simulator/tailcopy/tailcopy_print.gcode',import.meta.url)
  const contours=new URL('../simulator/doublewall/quilt_print.gcode',import.meta.url)
  const paths=[file,contours].map(u=>readFileSync(u,'utf8').trim().split(/\r?\n/))
  const P=followGenerations(program,J,D,...paths)
  let margin=Infinity,normal=Infinity
  for(const s of P.successions)for(let i=0;i<=100;i++){
    const c=P.sample(s,i/100),[x,y,h]=c.nroot
    const expected=new Map(armShapes(J,c.nroot,c.cq).map(b=>[b.id,b]))
    for(const a of childSolids(J,c)){
      const b=expected.get(a.id)
      near(hypot(...a.p.map((v,j)=>v-b.p[j])),0)
      near(abs(a.r.reduce((d,v,j)=>d+v*b.r[j],0)),1)
      expected.delete(a.id)
    }
    assert.equal(expected.size,0)
    // Check installed weight and buoyancy in the rolling frame. Include
    // the empty shell once seated, without assuming any ballast transfer.
    const loads={...c.physics}
    if(c.pass.mounted)loads.bareShell={p:[...c.pass.tail.slice(0,2),c.pass.tailDz],
      q:[0,0,sin(h/2),cos(h/2)]}
    let sum=0,mx=0,my=0
    for(const [id,pose] of Object.entries(loads)){
      const {weight,buoyancy,com,centre}=immersion(P.hydro[id],pose)
      sum+=weight-buoyancy
      mx+=(com[0]-x)*weight-(centre[0]-x)*buoyancy
      my+=(com[1]-y)*weight-(centre[1]-y)*buoyancy
    }
    const forward=(mx*cos(h)+my*sin(h))/sum,side=(my*cos(h)-mx*sin(h))/sum
    margin=min(margin,.078-forward,.068+forward,.063-abs(side))
    normal=min(normal,sum)
  }
  assert.ok(margin>.020&&normal>12)
  t.diagnostic('Static margin '+(margin*1000).toFixed(2)+' mm, normal '+normal.toFixed(3)+' N')
})
