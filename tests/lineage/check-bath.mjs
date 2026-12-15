// node tests/lineage/check-bath.mjs
// Check the actual wet programs. All distances are in mm. The second pass
// tests mesh vertices at discrete poses, not continuous swept volumes.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {arm,axial,AXIS,bathHeight,bathLevel,bed,forms,joints,length,
  inflate,inflation,plan,profile,RAD,reach,resin,TAU,channels,manifoldEnd,ribEnd,
  seats,bodyPose,first,gap} from '../../simulator/lineage/model.mjs'
import {forward,dexRig,loadDex} from '../../simulator/lineage/dex.mjs'

const T=globalThis.THREE=createRequire(import.meta.url)('../../assets/vendor/three-r147/three.min.js')
// The only canvas used by stage.mjs before drawing is its soft sprite.
// Build the actual skins and inspect their vertex arrays on the CPU.
globalThis.document={createElement(){return {getContext(){
  return {createRadialGradient(){return {addColorStop(){}}},fillRect(){}}
}}}}
const {shell}=await import('../../simulator/lineage/skin.mjs')
await loadDex()
const rig=dexRig(new T.Group())
rig.root.position.set(arm.x,arm.y,0)
const seam=12,bathX=seam+reach,bottom=bed-3,facet=Math.cos(Math.PI/96)
const samples=process.env.DENSE==='1'?384:128
let count=0,poses=0,vertices=0,maxFK=0,maxRotation=0,maxMotor=0
const margins={},origin=new T.Vector3()
function check(name,d,where){
  if(!Number.isFinite(d))throw Error('Non-finite '+name+' at '+JSON.stringify(where))
  if(!margins[name]||d<margins[name].d)margins[name]={d,...where}
}

// The two tapered segments, bottom reinforcement and upper lip in bath().
// This is a radial distance at the given elevation, not a normal distance.
// The inscribed polygon accounts for the rendered lathe's flat facets.
function bore(low,high,level){
  const h=(low-bottom)/level
  let r=(h<14?111+8*h/14:119+3*(h-14)/(bathHeight-14))*facet
  if(low<=bottom+2)r=Math.min(r,111-2)
  if(high>=bottom+level*bathHeight-1.4)r=Math.min(r,122-1.4)
  return r
}
function toolMargins(m,q,where){
  const dx=m.x-reach,z=-m.y,c=m.c*RAD,level=bathLevel(m.z)
  const r=Math.hypot(dx,z),off=Math.hypot(dx+10*Math.cos(c),z-10*Math.sin(c))
  const top=bottom+level*bathHeight+1.4,stem=q.drop-arm.head
  // Conservative enclosing cylinders for the tool in dexRig(). Nozzle tip
  // and air port are at offsets (0,0) and (10,12) in the rotating frame.
  function tube(name,radial,a,b,radius){
    if(m.z+a>top)return
    check(name,bore(m.z+a,m.z+b,level)-radial-radius,where)
  }
  tube('needle to cup',r,0,14,1.4)
  tube('needle collar to cup',r,13.5,28,3.9)
  tube('bellows to cup',r,26,stem+3,6.55)
  tube('air port and line to cup',off,12,stem-1,3.1)
  // Nozzle can touch the current bead. The separate air line cannot.
  check('tip to cup floor',m.z-(bottom-1),where)
  check('side port above deposited layer',12-resin.bead/2,where)
  if(m.wet){
    check('gel above bead',bottom+(bathHeight-1)*level-m.z-resin.bead/2,where)
    check('gel below bead',m.z-bottom-resin.bead/2,where)
    check('bead inside gel',109*facet-r-resin.bead/2,where)
  }
}

// Baseline open wall with a conservative 9 mm allowance for its inner
// membrane. The upper lip ends before the lower one, so solve the signed
// axial section on the vertex's own ray. This is a radial margin only.
function innerRadius(x,cosA,id){
  if(x<0)return profile(-x/length(true,id),true,id)-9
  if(x<=seam)return profile(0,false,id)-9
  let lo=0,hi=1
  for(let i=0;i<16;i++){
    const u=(lo+hi)/2
    if(axial(u,cosA,false,id)<x-seam)lo=u
    else hi=u
  }
  return Math.min(profile(lo,false,id),profile(hi,false,id))-9
}

const meshes=[]
for(const [index,module] of rig.modules.entries()){
  module.traverse(o=>{
    if(!o.isMesh)return
    let a=o
    while(a!==rig.tool&&a!==rig.hoses&&a!==module)a=a.parent
    meshes.push({o,name:o.name||module.name,tool:a===rig.tool,hose:a===rig.hoses,index})
  })
}
assert.equal(Object.keys(rig.links).length,8)
function inspect(q,m,where,printRadius){
  poses++
  rig.update(q,m.c)
  rig.root.updateMatrixWorld(true)
  const X=m.x+seam,Y=m.z,Z=-m.y
  function contact(node,x,y,z){
    node.getWorldPosition(origin)
    assert.ok(Math.hypot(origin.x-x,origin.y-y,origin.z-z)<1e-7,
      'Tool frame mismatch at '+JSON.stringify(where))
  }
  contact(rig.outlet,X,Y,Z)
  contact(rig.port,X+10*Math.cos(m.c*RAD),Y+12,Z-10*Math.sin(m.c*RAD))
  const height=bottom+bathHeight*bathLevel(Y)+1.4,parent=where.child-1
  // Project each rigid module on two unit axes in the yaw plane.
  // A positive separating gap clears even triangles between the vertices.
  // Adjacent modules have shared joints. Hoses intentionally span modules.
  const ca=Math.cos(q.a),sa=Math.sin(q.a),cy=Math.cos(q.yaw),sy=Math.sin(q.yaw)
  const c20=Math.cos(20*RAD),s20=Math.sin(20*RAD)
  let base=-Infinity,fore=Infinity,upper=-Infinity,hand=Infinity,toolEnd=Infinity
  for(const {o,name,tool,hose,index} of meshes){
    const p=o.geometry.attributes.position.array,e=o.matrixWorld.elements
    vertices+=p.length/3
    const shellKey='arm inside shell',bathKey='arm outside cup',
      faceKey=index===3?'wrist to printed envelope':'other links to printed envelope'
    for(let i=0;i<p.length;i+=3){
      const a=p[i],b=p[i+1],c=p[i+2]
      const x=e[0]*a+e[4]*b+e[8]*c+e[12],y=e[1]*a+e[5]*b+e[9]*c+e[13],
        z=e[2]*a+e[6]*b+e[10]*c+e[14]
      const r=Math.sqrt((y-AXIS)**2+z*z)
      const d=innerRadius(x,r?(y-AXIS)/r:0,parent)-r
      if(!margins[shellKey]||d<margins[shellKey].d)check(shellKey,d,{...where,name,x,y,z})
      if(!hose){
        const along=cy*x-sy*z,up=c20*along+s20*y,normal=ca*along-sa*y
        if(index===0)base=Math.max(base,up)
        if(index===1)upper=Math.max(upper,normal)
        if(index===2)fore=Math.min(fore,up)
        if(index===3){
          hand=Math.min(hand,up)
          toolEnd=Math.min(toolEnd,normal)
        }
      }
      if(tool)continue  // components entering the gel are screened separately
      // Enclose all prior wet segments including bead thickness in a solid
      // cylinder. A positive gap clears even the unprinted space inside.
      const radial=Math.sqrt((x-bathX)**2+z*z)
      const face=Math.max(radial-printRadius,y-Y)-resin.bead/2
      const bath=Math.max(radial-123.4,y-height)
      if(!margins[faceKey]||face<margins[faceKey].d)check(faceKey,face,{...where,name,x,y,z})
      if(!margins[bathKey]||bath<margins[bathKey].d)check(bathKey,bath,{...where,name,x,y,z})
    }
  }
  check('base to forearm',fore-base,where)
  check('base to wrist',hand-base,where)
  check('upper arm to wrist',toolEnd-upper,where)
}

// Independently integrate the two deployed meshes. Use a periodic
// Simpson rule over the parabolic channel bows and axial trapezoids.
// Deduct the two local membrane thicknesses, 0.35 mm residue and
// 0.8 mm webs measured from the valley between adjacent channels.
function meshCapacity(outer,inner,stride,rear){
  const a=outer.position.array,b=inner.position.array,uv=outer.uv
  const sectors=stride-1,da=TAU/sectors
  assert.equal(sectors%(2*channels),0)
  const radius=(v,i)=>Math.hypot(v[3*i+1],v[3*i+2])
  function wedge(k){
    const ro=radius(a,k),ri=radius(b,k),u=uv.getX(k)
    if(u>=ribEnd||ro<=ri)return 0
    const r=(ro+ri)/2
    const j=k-(k%stride)%(sectors/channels)
    const walls=2*gap(u,r,rear).skin
    const web=radius(a,j)-radius(b,j)-walls
    const rib=u>=manifoldEnd-1e-7?.8*web*channels/(TAU*r):0
    return da*r*Math.max(0,ro-ri-walls-.35-rib)
  }
  let volume=0
  for(let k=stride;k<uv.count;k++){
    const j=k%stride
    if(j===sectors)continue
    const dx=a[3*k]-a[3*(k-stride)]
    volume+=dx*(j%2?4:2)/3*(wedge(k)+wedge(k-stride))/2
  }
  return volume/1e6
}

// Inspect both surfaces at every pressure solve. The top of a partially
// deployed oblique rim is the limiting case for local reversal in X.
let frames=0
function inspectInflation(child,rear){
  const mesh=shell(new T.Group(),rear,child)
  const [outer,inner]=mesh.root.children.map(o=>o.geometry?.attributes)
  const {uv}=outer
  let stride=1
  while(stride<uv.count&&uv.getX(stride)===0)stride++
  assert.ok(stride>2&&stride<uv.count&&uv.count%stride===0)
  const angles=Array.from({length:stride},(_,j)=>TAU*j/(stride-1))
  const cy=angles.map(Math.cos),sz=angles.map(Math.sin)
  const rows=inflate(6.3,1,rear,child)
  const sockets=mesh.root.children.find(o=>o.isGroup&&o.children.length===seats)
  assert.ok(sockets,'Missing docking inserts')
  for(const insert of [.02,.25,.5,.75,1]){
    mesh.move({position:origin.set(0,bed,0),yaw:0,tilt:Math.PI/2,release:0,
      air:inflation(rows,0),time:0,printing:null,use:0,ring:true,insert,cut:false})
    mesh.root.updateMatrixWorld(true)
    const bounds=new T.Box3().setFromObject(sockets,true)
    check('inserts above cup floor',bounds.min.y-(bottom-1),{child,rear,insert})
  }
  for(let i=0;i<rows.length;i++){
    const air=inflation(rows,i/(rows.length-1))
    mesh.move({position:origin.set(0,AXIS,0),yaw:0,tilt:0,air,time:air.seconds,
      printing:null,use:0,ring:true,insert:1,cut:false})
    const a=outer.position.array,b=inner.position.array
    let minStep=Infinity,minWall=Infinity
    for(let k=0;k<uv.count;k++){
      const p=3*k,j=k%stride
      if(k>=stride){
        const prev=p-3*stride
        minStep=Math.min(minStep,a[p]-a[prev],b[p]-b[prev])
      }
      // Radial separation cancels the shared displacement of the centre.
      // The two skins may meet at the very last vertex ring of a rear cap.
      const gap=(a[p+1]-b[p+1])*cy[j]+(a[p+2]-b[p+2])*sz[j]
      if(rear&&k>=uv.count-stride)assert.ok(gap>=-1e-6)
      else minWall=Math.min(minWall,gap)
    }
    check('forward section spacing',minStep,{child,rear,frame:i})
    check('separation of skins',minWall,{child,rear,frame:i})
    assert.ok(minStep>0&&minWall>0,'Fold inversion in '+child+' at frame '+i)
    frames++
  }
  const capacity=meshCapacity(outer,inner,stride,rear)
  console.log(child,rear?'Rear':'Front','mesh / pressure model (L)',
    capacity.toFixed(4),rows.capacityLitres.toFixed(4))
  assert.ok(Math.abs(capacity/rows.capacityLitres-1)<.01,'Mesh and charge volumes disagree')
  const pose=bodyPose(first(child,'dock').end,child,rear)
  mesh.move({...pose,position:origin.set(pose.x,pose.y,pose.z),air:inflation(rows,1),
    time:0,printing:null,use:0,ring:true,insert:1,cut:false,joined:1})
  mesh.root.updateMatrixWorld(true)
  return sockets.children.map(tab=>tab.getWorldPosition(new T.Vector3()))
}

const mates=[]
for(let child=1;child<forms.length;child++)for(const rear of [true,false]){
  const tabs=inspectInflation(child,rear)
  if(rear)mates[child]=tabs
  else for(const p of tabs){
    const pair=mates[child].filter(q=>Math.hypot(q.y-p.y,q.z-p.z)<1e-5)
    assert.equal(pair.length,1)
    assert.ok(Math.abs(p.x-pair[0].x-seam)<1e-5)
  }
  const {moves}=plan(rear,true,child)
  let last=null,printRadius=0
  // Sample uniformly by move index plus exact limits on every axis.
  const selected=new Set(),extrema=[]
  for(let n=0;n<=samples;n++)selected.add(Math.round(n*(moves.length-1)/samples))
  for(const [index,m] of moves.entries()){
    const where={child,rear,index}
    const q=joints(seam+m.x,m.z,-m.y),[x,y,z]=forward(q)
    if(!q.ok)throw Error('Outside DexArm reach at '+JSON.stringify(where))
    maxFK=Math.max(maxFK,Math.hypot(x+arm.x-m.x-seam,y+arm.y-m.z,z+m.y))
    const yaw=q.yaw/RAD,a=q.a/RAD,b=q.b/RAD,motor=m.c-yaw
    const reserve=Math.min(110-Math.abs(yaw),a,110-a,b,85-b)
    check('angular reserve (deg)',reserve,where)
    check('elbow included angle (deg)',90+a-b,where)
    check('rotary reserve (deg)',360-Math.max(Math.abs(m.c),Math.abs(motor)),where)
    check('bellows stroke reserve',Math.min(q.drop-arm.short,arm.drop-q.drop),where)
    if(last){
      maxRotation=Math.max(maxRotation,Math.abs(m.c-last.c)/m.dur)
      maxMotor=Math.max(maxMotor,Math.abs(motor-last.motor)/m.dur)
    }
    last={c:m.c,motor}
    let j=0
    for(const value of [yaw,-yaw,a,-a,b,-b,m.c,-m.c,reserve,a-b,b-a]){
      if(!extrema[j]||extrema[j].value>value)extrema[j]={value,index}
      j++
    }
    toolMargins(m,q,where)
    count++
  }
  for(const {index} of extrema)selected.add(index)
  for(const [index,m] of moves.entries()){
    printRadius=Math.max(printRadius,Math.hypot(m.x-reach,m.y))
    if(selected.has(index))inspect(joints(m.x+seam,m.z,-m.y),m,{child,rear,index},printRadius)
  }
}

console.log('Commanded points, sample poses, sampled vertices:',count,poses,vertices)
console.log('Pressure frames checked on both skins:',frames)
console.log('Peak FK error (mm), absolute C and relative wrist rates (deg/s):',
  maxFK.toExponential(3),maxRotation.toFixed(5),maxMotor.toFixed(5))
for(const [name,{d,...where}] of Object.entries(margins)){
  console.log(name,d.toFixed(3),JSON.stringify(where,(k,v)=>typeof v==='number'?+v.toFixed(3):v))
}
assert.ok(count>0&&poses>0&&vertices>0)
assert.ok(maxFK<1e-7&&maxRotation<=240+1e-7&&maxMotor<=240+1e-7)
for(const [name,{d}] of Object.entries(margins))assert.ok(d>=-1e-8,name)
