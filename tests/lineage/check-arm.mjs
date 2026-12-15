// Run node tests/lineage/check-arm.mjs or DENSE=1 node tests/lineage/check-arm.mjs.
// The actual scene graph and CAD vertices run on the CPU at nominal inflation.
// Radial gaps are along rays from the body axis. They are not Euclidean swept
// distances. This test cannot certify dynamic clearance, grip or joint loads.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {arm,forms,first,bodyPose,plan,STATION,AXIS,sourceX,dock,profile,entrance,
  outletRadius,inflate,inflation,TAU,axial,reach,resin,halfGap,N,folded,rise,ramp} from '../../simulator/lineage/model.mjs'
import {short,ready,command,transfer} from '../../simulator/lineage/arm.mjs'
import {loadDex} from '../../simulator/lineage/dex.mjs'
const T=globalThis.THREE=createRequire(import.meta.url)('../../assets/vendor/three-r147/three.min.js')
// stage.mjs makes one soft light sprite before creating a context.
globalThis.document={createElement(){return {getContext(){return {createRadialGradient(){return {addColorStop(){}}},fillRect(){}}}}}}
const {machine}=await import('../../simulator/lineage/mechanism.mjs')
const {shell,bath}=await import('../../simulator/lineage/skin.mjs')
await loadDex()
const V=(...x)=>new T.Vector3(...x)
const dense=process.env.DENSE==='1'
const scene=new T.Scene(),bots=forms.map((_,i)=>machine(scene,i))
const feet=bots.map(({rig})=>scene.children[scene.children.indexOf(rig.root)+1])
const ref=short(ready)
const stats={}
let maxError=0,points=0
function min(name,d,id,part,at){
 if(!Number.isFinite(d))throw Error('Nonfinite distance '+name)
 if(!stats[name]||d<stats[name].d)stats[name]={d,id,part,at}
}
function pose(id,t,tail){
 const p=bodyPose(t,id,tail)
 p.position=V(p.x,p.y,p.z)
 return p
}
function update(id,t,build,seat,live,q=ref,c=0){
 const {rig,update}=bots[id]
 const p=update({tail:pose(id,t,true),build,seat,live,q,c,working:true})
 rig.root.updateMatrixWorld(true)
 const tip=rig.outlet.getWorldPosition(V())
 maxError=Math.max(maxError,tip.distanceTo(p.tip),rig.port.getWorldPosition(V()).distanceTo(p.port))
 return p
}
function vertices(root,fn,stride=1,inverse){
 const m=new T.Matrix4()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const p=o.geometry.attributes.position
  const e=(inverse?m.multiplyMatrices(inverse,o.matrixWorld):o.matrixWorld).elements
  const part=o.name||o.parent.name||'foot'
  for(let i=0;i<p.count;i+=stride){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   fn(x*e[0]+y*e[4]+z*e[8]+e[12],x*e[1]+y*e[5]+z*e[9]+e[13],x*e[2]+y*e[6]+z*e[10]+e[14],part)
  }
 })
}
// Evaluate the inflated inner mesh, with the same nine-sector indexing
// and port orientation used in the scene. Interpolate each generator at
// x, then intersect their connecting chord with the current radial ray.
function inner(id,tail,air=inflation(inflate(6.3,1,tail,id),1),wall=shell(new T.Group(),tail,id)){
 wall.move({position:V(),yaw:0,tilt:0,release:1,air,
   time:0,printing:null,use:1,ring:true,insert:1,cut:false,joined:1})
 const geo=wall.root.children[1].geometry,p=geo.attributes.position.array
 const tex=geo.attributes.uv,n=1/tex.getY(1),cols=Math.round(n)
 const rows=tex.count/(cols+1)-1,stride=3*(cols+1)
 assert.ok(Number.isInteger(rows)&&rows>10,'Unexpected shell geometry')
 function point(j,x){
  let lo=0,hi=rows
  while(hi-lo>1){
   const m=(lo+hi)>>1
   if(p[m*stride+j*3]>x)hi=m
   else lo=m
  }
  const a=lo*stride+j*3,b=a+stride
  const w=Math.min(1,Math.max(0,(x-p[a])/(p[b]-p[a])))
  return [p[a+1]+w*(p[b+1]-p[a+1]),p[a+2]+w*(p[b+2]-p[a+2])]
 }
 // The two seam cords are circles at complete inflation. Read the
 // profile from the rendered octagon and bound each magnetic seat.
 const cords=wall.root.children.slice(4,6).map(m=>{
  const pts=m.geometry.attributes.position
  const x=(pts.getX(2)+pts.getX(6))/2,y=(pts.getY(0)+pts.getY(4))/2
  return {x,y,r:pts.getX(2)-x}
 })
 const tabs=wall.root.children[3].children
 function lining(x,y,z){
  const radius=Math.hypot(y,z)
  if(radius<1e-5)return Infinity
  const f=((Math.atan2(z,y)/TAU+1)%1)*cols,j=Math.floor(f)
  if(!tail&&x>axial(1,y/radius,false,id))return Infinity
  const [y0,z0]=point(j,x),[y1,z1]=point(j+1,x)
  const d0=y*z0-z*y0,d1=y*z1-z*y1
  if(d0===d1)return -radius
  const w=d0/(d0-d1)
  return Math.hypot(y0+(y1-y0)*w,z0+(z1-z0)*w)-radius
 }
 function hardware(x,y,z,part,at){
  const radial=Math.hypot(y,z)
  for(const c of cords)min('cuff cord',Math.hypot(x-c.x,radial-c.y)-c.r,id,part,at)
  for(const tab of tabs){
   const gap=Math.hypot(y-tab.position.y,z-tab.position.z)-tab.scale.y*12.3
   min('cuff inserts',Math.max(gap,Math.abs(x)-6),id,part,at)
  }
 }
 return {lining,hardware}
}
const walls=forms.map((_,i)=>[false,true].map(t=>inner(i,t)))
function checkWall(name,id,tail,x,y,z,part,at){
 const {lining,hardware}=walls[id][+tail]
 const d=lining(x,y,z)
 if(d===Infinity)return
 min(name,d,id,part,at)
 if(part==='Flexible supplies')min('supply hose in body',d,id,name,at)
 if(x<18&&y*y+z*z>155**2)hardware(x,y,z,part,at)
}
function inBody(name,id,x,y,z,part,at){
 const dx=x-dock(id)
 checkWall(name,id,dx<0,Math.abs(dx)-6,y-AXIS,dx<0?STATION-z:z-STATION,part,at)
}
function housingTest(id){
 const group=new T.Group(),put=bath(group)
 for(const level of [.011,.25,.5,.72,1]){
  put(dock(id)+6+reach,STATION,level,level,null,false)
  group.updateMatrixWorld(true)
  vertices(group,(x,y,z,part)=>inBody('gel chamber in front',id,x,y,z,part,level))
 }
 const t=id?first(id,'live').end:0
 update(id,t,1,1,1)
 const root=bots[id].rig.root
 const foot=feet[id]
 assert.ok(foot.visible&&foot.position.distanceTo(root.position)<1e-8,'Check footing selection')
 foot.updateMatrixWorld(true)
 vertices(foot,(x,y,z,part)=>inBody('base in rear',id,x,y,z,part,0))
}
// The empty socket expands inside the inflated receiver. Check that it
// does not emerge through a still-folded wall before it reaches full size.
function deploymentTest(id){
 const cue=first(id,'fill',true),airTable=inflate(6.3,1,true,id)
 const wall=shell(new T.Group(),true,id),foot=feet[id]
 let seen=false
 for(let i=0;i<airTable.length;i++){
  const f=i/(airTable.length-1),t=cue.start+cue.dt*.86*f
  const tail=pose(id,t,true)
  tail.air=inflation(airTable,f)
  bots[id].update({tail,build:0,seat:0,live:0,q:ref,c:0})
  if(!foot.visible)continue
  if(tail.air.mean>=1&&seen)break
  seen=true
  const {lining}=inner(id,true,tail.air,wall)
  foot.updateMatrixWorld(true)
  vertices(foot,(x,y,z,part)=>{
   const gap=lining(x-tail.x,y-tail.y,z-tail.z)
   min('socket in filling receiver',gap,id,part,tail.air.mean)
  })
 }
 assert.ok(seen,'No receiver socket deployed')
}
function handlingTest(id){
 const parent=id-1,child=bots[id].rig.root
 for(const key of ['build','seat','turn','live']){
  const cue=first(id,key,key!=='live')
  const n=dense?100:36
  const next=key==='turn'?plan(false,true,id,true).moves[0]:null
  for(let i=key==='build'?1:0;i<=n;i++){
   const f=i/n,t=cue.start+cue.dt*f
   if(key!=='live'){
    const task=command(cue,f,null,null,next)
    assert.ok(task.q.ok,key+' unreachable at '+f)
    const par=update(parent,t,1,1,1,task.q,task.c)
    if(key==='seat'){
     const [x,y,z]=transfer(f).tip
     assert.ok(par.tip.distanceTo(V(sourceX(id)+x,y,STATION+z))<1e-7)
    }
    vertices(bots[parent].rig.root,(x,y,z,part)=>inBody('parent during '+key,parent,x,y,z,part,f),dense?3:13)
   }
   update(id,t,key==='build'?f:1,key==='seat'?f:key==='build'?0:1,key==='live'?ramp(f,.03,.59):0)
   if(key==='turn'){
    const p=pose(id,t,true),r=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,p.yaw,p.tilt,'YZX'))
    const inverse=r.setPosition(p.position).invert()
    vertices(child,(x,y,z,part)=>{
     if(x>=0)checkWall('arm in turned rear',id,true,x,y,z,part,f)
    },dense?2:13,inverse)
   }else if(key==='live'){
    vertices(child,(x,y,z,part)=>inBody('arm activation',id,x,y,z,part,f),dense?2:13)
   }else{
    vertices(child,(x,y,z,part)=>{
     if(x<=dock(parent)+6+forms[parent].front)
      inBody('incoming arm during '+key,parent,x,y,z,part,f)
     const dx=x-sourceX(id)-entrance
     if(dx>=0)checkWall('receiver lining',id,true,dx,y-AXIS,z-STATION,part,f)
    },dense?2:9)
   }
  }
 }
}
function transferTest(id){
 const cue=first(id,'seat',true),n=dense?100:20
 const parentLip=dock(id-1)+6+forms[id-1].front
 const receiver=sourceX(id)+entrance
 const root=bots[id].rig.root
 for(let i=0;i<=n;i++){
  const f=.12+.51*i/n
  update(id,cue.start+cue.dt*f,1,f,0)
  vertices(root,(x,y,z,part)=>{
   // Full-length narrow cylinder under the slanted rim, reserving
   // 10 mm from the mid-surface for the skin, lip and uncertainty.
   if(x<=parentLip+5)min('folded radial',outletRadius-10-Math.hypot(z-STATION,y-AXIS),id,part,f)
   if(i===n)min('rotation entry',x-receiver,id,part,f)
  },i===0||i===n||dense?1:13)
 }
 for(let i=0;i<=2*n;i++){
  const f=.35+.65*i/(n*2)
  update(id,cue.start+cue.dt*f,1,f,0)
  const foot=feet[id]
  foot.updateMatrixWorld(true)
  const plate=new T.Box3().setFromObject(foot,true)
  assert.ok(foot.visible&&Number.isFinite(plate.max.y))
  vertices(root,(x,y,z,part)=>{
   // Within the socket footprint all parts must clear its upper face.
   // B_Fix is intended to touch this face only on the final approach.
   if(x>plate.min.x-1&&x<plate.max.x+1&&z>plate.min.z-1&&z<plate.max.z+1){
    if(part==='B_Fix'&&f>=.96)assert.ok(y>=plate.max.y-1e-6,'Base below top plate')
    else min('arm above socket',y-plate.max.y,id,part,f)
   }
   if(f>=.63)min('clear of parent',x-parentLip,id,part,f)
   if(x<receiver)return
   const r=Math.hypot(z-STATION,y-AXIS)
   min('receiver bore',profile(Math.min(1,(x-receiver)/forms[id].rear),true,id)-10-r,id,part,f)
  },dense?1:3)
 }
 const p=update(id,cue.end,1,1,0)
 assert.ok(feet[id].position.distanceTo(p.base)<1e-8,'Socket did not meet base')
 assert.ok(p.base.distanceTo(V(receiver-arm.x,arm.y,STATION))<1e-8,'Base registration after transfer')
}
// Sample the compact two-skin shell and fittings before any inflation.
// Also bound the whole packed print by a solid cylinder, including the
// wet cuff's three extra passes and half a bead on either end.
function releaseTest(id,tail){
 const parent=id-1,cue=first(id,'release',tail)
 const skin=shell(new T.Group(),tail,id)
 skin.move({position:V(),yaw:0,tilt:0,release:1,air:inflation(inflate(6.3,1,tail,id),0),
  time:0,printing:null,use:1,ring:true,insert:1,cut:false,joined:0})
 skin.root.updateMatrixWorld(true)
 let radius=0,lo=-resin.bead/2,hi=rise+resin.bead/2
 vertices(skin.root,(x,y,z)=>{
  radius=Math.max(radius,Math.hypot(y,z))
  lo=Math.min(lo,x);hi=Math.max(hi,x)
 })
 for(let j=0;j<N;j++)for(let k=0;k<=84;k++){
  const u=k/84
  radius=Math.max(radius,folded(u,TAU*j/N,tail,id)+halfGap+(u*rise<=4.15?3.9:0)+resin.bead/2)
 }
 const n=dense?100:32
 for(let i=0;i<=n;i++){
  const f=i/n,t=cue.start+cue.dt*f,p=pose(id,t,tail)
  const {q,c}=command(cue,f)
  assert.ok(q.ok,'Release is unreachable')
  update(parent,t,1,1,1,q,c)
  skin.root.rotation.set(0,p.yaw,p.tilt,'YZX')
  skin.root.position.copy(p.position)
  skin.root.updateMatrixWorld(true)
  vertices(skin.root,(x,y,z,part)=>inBody('compact shell',parent,x,y,z,part,f),dense?17:59)
  const inv=skin.root.matrixWorld.clone().invert()
  vertices(bots[parent].rig.root,(x,y,z,part)=>{
   const d=Math.max(lo-x,x-hi,Math.hypot(y,z)-radius)
   min('arm to compact print',d,id,part,f)
  },dense?2:5,inv)
 }
}
function dryTravel(id,tail,M){
 const parent=id-1,keys=['cure','fill']
 if(tail)keys.push(parent?'live':'seed')
 for(const key of keys){
  const start=key==='seed'||key==='live'
  const cue=start?first(parent,key):first(id,key,tail)
  const n=dense?80:32
  for(let i=0;i<=n;i++){
   const f=i/n,t=cue.start+cue.dt*f
   const {q,c}=command(cue,f,null,M.at(-1),M[0])
   assert.ok(q.ok,key+' travel is unreachable')
   update(parent,t,1,1,key==='live'?ramp(f,.03,.59):1,q,c)
   vertices(bots[parent].rig.root,(x,y,z,part)=>inBody('free motion during '+key,parent,x,y,z,part,f),dense?5:17)
  }
 }
}
function printTest(id,tail){
 const cue=first(id,'print',tail),M=plan(tail,true,id).moves
 const parent=id-1,root=bots[parent].rig.root
 dryTravel(id,tail,M)
 const stride=dense?47:503
 for(let i=0;i<M.length;i+=stride){
  const move=M[i],{q,c}=command(cue,0,move)
  assert.ok(q.ok,'Unreachable print command '+i)
  update(parent,cue.start,1,1,1,q,c)
  const actual=bots[parent].rig.outlet.getWorldPosition(V())
  const target=V(dock(parent)+6+move.x,move.z,STATION-move.y)
  maxError=Math.max(maxError,actual.distanceTo(target))
  points++
  if(i%(stride*10)===0)vertices(root,(x,y,z,part)=>{
   if(part==='Flexible supplies'||Math.abs(x-dock(parent))<28)inBody('printing near seam',parent,x,y,z,part,i)
   const dx=x-dock(parent),h=y-AXIS
   const u=Math.max(0,Math.abs(dx)-6)/axial(1,1,dx<0,parent)
   if(u>1)return
   const bore=profile(u,dx<0,parent)-9
   min('operating wall estimate',bore-Math.hypot(h,z-STATION),parent,part,i)
  },dense?2:19)
 }
}
for(const id of forms.keys())housingTest(id)
for(let id=1;id<forms.length;id++){
 deploymentTest(id)
 transferTest(id)
 handlingTest(id)
 for(const tail of [true,false]){releaseTest(id,tail);printTest(id,tail)}
}
console.log({points,maxError,stats})
assert.ok(maxError<1e-7,'Nozzle registration')
for(const [name,{d}] of Object.entries(stats))assert.ok(d>0,'Potential interference at '+name)
