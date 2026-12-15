// From the project root run node tests/lineage/check-arm.mjs
// Optional: DENSE=1 increases sample count. This reads the current renderer files directly.
// This is a geometric regression check at nominal inflation only. It does not measure
// continuous swept volume, reaction forces, actuator torque, grip strength or sealing.
import {createRequire} from 'node:module'
const root=new URL('../../',import.meta.url)
const load=name=>import(new URL('simulator/lineage/'+name+'.mjs',root))
const T=globalThis.THREE=createRequire(new URL('app.js',root))('./assets/vendor/three-r147/three.min.js')
// The stage uses one canvas soft sprite before the camera is constructed.
// We evaluate CPU-side geometry and do not create a WebGL context.
globalThis.document={createElement(){return {getContext(){return {createRadialGradient(){return {addColorStop(){}}},fillRect(){}}}}}}
const {joints,forms,STATION,AXIS,first,bodyPose,reach,sourceX,aperture,inflate,inflation}=await load('model')
const {assembly,transfer,parts,packed}=await load('arm')
const {machine}=await load('mechanism')
const {shell,bath}=await load('skin')
const V=(...a)=>new T.Vector3(...a)
const scene=new T.Scene(),bots=forms.map((_,id)=>machine(scene,id))
const hulls=new T.Scene(),shells=forms.map((_,id)=>[false,true].map(tail=>({
  mesh:shell(hulls,tail,id),air:inflation(inflate(6.3,1,tail,id),1)
})))
const dense=process.env.DENSE==='1'
const summary={}
function min(name,v,detail){
 if(!Number.isFinite(v))throw Error('non-finite '+name+' '+JSON.stringify(detail))
 if(!summary[name] || v<summary[name].value)summary[name]={value:v,...detail}
}
function step(i,key,f){
 const turning=key==='turn',seating=key==='seat',building=key==='build'
 const seat=turning?1:seating?f:0,build=building?f:1
 // The turn inspection is for the turned child's own arm only.
 const tip=building?assembly(f).tip:transfer(seat).tip
 const cue=first(i,key,true),t=cue.start+cue.dt*f
 const ts=[i-1,i].map(n=>bodyPose(t,n,true))
 ts.forEach(q=>q.position=V(q.x,q.y,q.z))
 const par=bots[i-1].update({time:t,tail:ts[0],parentReady:1,build:1,seat:1,live:1,used:build,q:joints(...tip),c:180,working:true,loading:1})
 const child=bots[i].update({time:t,tail:ts[1],parentReady:1,build,seat,live:0,used:0,q:packed,c:0,working:false,loading:1})
 scene.updateMatrixWorld(true)
 return {par,child,tip,parent:scene.children[i-1],offspring:scene.children[i],t,x0:sourceX(i),x1:ts[1].x,L:forms[i-1].half*aperture(t,i-1).scale}
}
function draw(id,tail,t) {
 const {mesh,air}=shells[id][+tail],pos=bodyPose(t,id,tail)
 mesh.move({...pos,position:V(pos.x,pos.y,pos.z),air,time:t,printing:null,use:1,ring:true,insert:1,cut:false,
  ...(tail?{scale:1,open:0}:aperture(t,id))})
 mesh.root.updateMatrixWorld(true)
 const vertices=mesh.root.children[1].geometry.attributes.position.array
 if(vertices.length!==3*81*181)throw Error('Update R/A grid dimensions for this skin version')
 return vertices
}
// At the point's axial station, interpolate each bounding longitudinal
// curve, then solve the zero cross product against the radial direction.
// This measures radial margin, not the closest 3-D Euclidean distance.
function radial(A,x,y,z){
 const n=180,S=n+1,R=80
 function point(j){
  let lo=0,hi=R
  while(hi-lo>1){
   const m=(lo+hi)>>1
   if(A[(m*S+j)*3]>x)hi=m
   else lo=m
  }
  const k=(lo*S+j)*3,l=k+S*3,f=Math.max(0,Math.min(1,(x-A[k])/(A[l]-A[k])))
  const py=A[k+1]+(A[l+1]-A[k+1])*f,pz=A[k+2]+(A[l+2]-A[k+2])*f
  return [y*pz-z*py,py,pz]
 }
 let lo=0,hi=n,o=point(0),b=o
 if(o[0]>0){lo=n/2;o=point(lo)}else{hi=n/2;b=point(hi)}
 // Check the complete radial section across the angular
 // seam explicitly when the nominal 180-degree bracket is ambiguous.
 if(o[0]>0||b[0]<0){
  lo=0;o=point(0)
  while(lo<n){
   hi=lo+1;b=point(hi)
   if(o[0]<=0&&b[0]>=0)break
   o=b;lo=hi
  }
  if(lo===n)throw Error('radial bracket unavailable near x='+x)
 }
 while(hi-lo>1){
   const m=(hi+lo)>>1,q=point(m)
   if(q[0]>0){hi=m;b=q}else{lo=m;o=q}
 }
 const f=-o[0]/(b[0]-o[0])
 return Math.hypot(o[1]+f*(b[1]-o[1]),o[2]+f*(b[2]-o[2]))
}
function walk(part,fn,inverse=null){
 part.traverseVisible(o=>{
  if(!o.isMesh)return
  const p=o.geometry.attributes.position
  const clips=o.material.clippingPlanes
  const e=(inverse?new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld):o.matrixWorld).elements
  for(let k=0;k<p.count;k++){
   const a=p.getX(k),b=p.getY(k),c=p.getZ(k)
   const x=a*e[0]+b*e[4]+c*e[8]+e[12],y=a*e[1]+b*e[5]+c*e[9]+e[13],z=a*e[2]+b*e[6]+c*e[10]+e[14]
   if(!inverse&&clips?.some(pl=>pl.constant<5000&&pl.normal.x*x+pl.normal.y*y+pl.normal.z*z+pl.constant<0))continue
   fn(x,y,z)
  }
 })
}
// The folded toolpath and a working wrist must both fit inside the
// sealed spindle, including the flared foot and the moving upper rim.
function chamber(){
 const group=new T.Group(),update=bath(group)
 for(const id of forms.keys()){
  const v=draw(id,false,id?first(id,'live').end:0)
  for(const level of [.011,.25,.5,.72,1]){
   update(reach,0,level,level,null,false)
   group.updateMatrixWorld(true)
   walk(group,(x,Y,z)=>{
    const y=Y-AXIS,r=Math.hypot(y,z)
    if(r<1e-6)return
    const d=radial(v,x,y,z)-r
    if(!summary.chamber||d<summary.chamber.value)min('chamber',d,{id,level,x,y,z})
   })
  }
 }
}
function scan(i,key,f){
 const {par,child,tip,parent,offspring,t,x0,x1,L}=step(i,key,f)
 const turning=key==='turn'
 const childtail=draw(i,true,t)
 const own=turning?shells[i][1].mesh.root.matrixWorld.clone().invert():null
 const tail=turning?null:draw(i-1,true,t),head=turning?null:draw(i-1,false,t)
 const desc={i,f}
 if(!turning){
  const reach=336-Math.hypot(Math.hypot(tip[0]+76,tip[2])-32,tip[1]+par.q.drop-138)
  min('IK extension reserve',reach,{...desc,key,tip})
  if(!par.q.ok||par.tip.distanceTo(V(x0+tip[0],tip[1],STATION+tip[2]))>1e-6)throw Error('IK closure '+i+' '+f)
  if(key==='seat'&&transfer(f).carry&&par.tip.distanceTo(child.grip)>1e-6)throw Error('grip mismatch '+i+' '+f)
 }
 for(const [holder,label] of [[parent,'parent'],[offspring,'child']]){
  if(turning&&label==='parent')continue
  for(const [j,part] of holder.children.entries())walk(part,(X,Y,Z)=>{
   const x=turning?X:X-x0,y=turning?Y:Y-AXIS,z=turning?Z:Z-STATION
   const r=Math.hypot(y,z)
   if(r<1e-6)return
   // Avoid evaluating deep interior samples in the wide central chamber.
   if(r<78&&(turning?x<160:x>-160&&x+x0-x1<160))return
   if(turning&&x<0)return
   if(!turning&&x>L+12&&x+x0-x1<0)return
   const limit=turning?radial(childtail,x,y,z):x<6?radial(tail,-x,y,-z):
    x<L+12?radial(head,x-12,y,z):radial(childtail,x+x0-x1,y,z)
   const margin=limit-r
   const where=key+' '+label+(j===0?' base':' links and hoses')
   if(!summary[where]||summary[where].value>margin)min(where,margin,{...desc,part:j,x,y,z})
   if(key==='seat'&&x>L-25&&x<L+12&&label==='child'){
    min('outlet',margin,{...desc,part:j,x,y,z})
    min('R110 reference outlet',110-r,{...desc,part:j,x,y,z})
   }
  },own)
 }
}

// Check each incoming motor against the faces that have actually been
// deposited beforehand. Negative means a motor intrudes into a plate.
function forks(){
 for(const [motor,plates,r,d] of [[4,[3],19,12],[7,[3,5,6],13,16]]){
  for(let n=0;n<=200;n++){
   const f=(motor+n/200)/parts.length
   const {offspring}=step(1,'build',f)
   const centre=offspring.children[motor].getWorldPosition(V())
   for(const index of plates)walk(offspring.children[index],(x,y,z)=>{
    const h=Math.abs(z-centre.z)-d,s=Math.hypot(x-centre.x,y-centre.y)-r
    const dist=Math.max(s,h)
    const name='motor '+motor+' vs existing side plates'
    if(!summary[name]||dist<summary[name].value)min(name,dist,{f,part:index})
   })
  }
 }
}
function axisClearance(h){
 if(h<0||h>100)return 0
 return h>89.5?9.5:h>68.5?13:h>51.5?10:h>42.5?10:h>25.5?5.6:h>20.5?5.7:h>8.5?2.1:.98
}
// Coarse coaxial envelope of central nozzle. This intentionally excludes
// the side valve and does not classify intended gripping contacts.
function toolSweep(){
 for(let n=0;n<=1000;n++){
  const f=n/1000
  const {offspring,par}=step(1,'build',f)
  const A=assembly(f).i
  for(const [j,part] of offspring.children.entries()){
   if(A===j)continue
   walk(part,(x,y,z)=>{
    const R=axisClearance(y-par.tip.y)
    if(!R)return
    const dist=Math.hypot(x-par.tip.x,z-par.tip.z)-R
    const key='nozzle envelope vs other components'
    if(!summary[key]||dist<summary[key].value)min(key,dist,{f,step:A,part:j})
   })
  }
 }
}
chamber()
forks()
toolSweep()
for(const [key,span] of [['seat',dense?128:48],['build',dense?250:80],['turn',dense?90:36]]){
 for(let i=1;i<forms.length;i++)for(let k=0;k<=span;k++)scan(i,key,k/span)
}
if(Object.values(summary).some(s=>s.value<0))process.exitCode=1
console.log('Minimum radial or component margins in mm. Samples only.')
for(const [name,{value,...entry}] of Object.entries(summary)){
 console.log(name, value.toFixed(3), JSON.stringify(entry,(k,v)=>typeof v==='number'?+v.toFixed(4):v))
}
