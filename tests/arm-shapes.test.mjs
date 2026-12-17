import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import { armShapes, linkageShapes, placeLinkage, motorShapes, toolShapes, obbDepth } from '../simulator/lineage/arm-shapes.mjs'
import { makePaired, parentSolids, childSolids } from '../simulator/lineage/paired.mjs'
import { createLinkMesh } from '../simulator/lineage/linkmesh.mjs'
import { fitFolded } from '../simulator/lineage/foldview.mjs'
import { folded, rails, profile } from '../simulator/lineage/linkage.mjs'
import { armFrames, flow } from '../simulator/lineage/slices.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=read('doublewall/quilt.json'), D=read('tailcopy/tailcopy.json')
const program=makePaired(J,D)
const { PI, sin, cos, abs, min, hypot }=Math
const at=(shapes,id)=>{
  const item=shapes.find(s=>s.id===id)
  assert.ok(item,'missing '+id)
  return item
}
const near=(a,b,where='')=>assert.ok(abs(a-b)<1e-9,where+' '+a+' vs '+b)
function bottom({p,r:[x,y,z,w],half:[a,b,c]}) {
  return p[2]-a*abs(2*(x*z-y*w))-b*abs(2*(y*z+x*w))-c*abs(1-2*(x*x+y*y))
}
const quaternion=s=>new T.Quaternion().fromArray(s.r)
const xyz=s=>new T.Vector3().fromArray(s.p)
function localPoint(s,x,y,z) {
  return new T.Vector3(x,y,z).applyQuaternion(quaternion(s)).add(xyz(s))
}

test('all installed boxes have stable IDs and meet the actual floor, drive and tool datums',()=>{
  const root=[.400,.420,PI], q=[0,.46,.41]
  const installed=armShapes(J,root,q)
  const moved=armShapes(J,[-.2,.1,-.4],[1.7,.9,.5],.32,.67,-11/7,.29)
  const ids=items=>items.map(v=>v.id)
  assert.deepEqual(ids(installed),ids(moved))
  assert.equal(new Set(ids(installed)).size,installed.length)
  for(const a of [...installed,...moved]){
    assert.ok(a.p.every(Number.isFinite)&&a.half.every(v=>v>0))
    near(hypot(...a.r),1,a.id)
  }
  for(const side of ['left','right']) {
    for(const id of ['wheel','front','rear']) near(bottom(at(installed,'base.'+side+'.'+id)),J.tank.zf)
    near(obbDepth(at(installed,side+'.foot'),at(installed,'yoke.'+side)),0)
    near(obbDepth(at(installed,side+'.output'),at(installed,side==='left'?'link.A-.cap':'link.AB')),0)
    const i=side==='left'?1:2,drive=program.drives[i]
    const loose=motorShapes(i,drive.stock,PI)
    near(Math.min(...loose.map(bottom)),J.tank.zf)
    for(const a of motorShapes(i,drive.target,PI)){
      const mounted=at(installed,a.id)
      near(xyz(mounted).distanceTo(xyz(a)),0,a.id)
      near(abs(quaternion(a).dot(quaternion(mounted))),1,a.id)
    }
  }
  const {origin,heading}=program.seat
  const loose=toolShapes(J,origin,heading,0,-8/7,1)
  near(bottom(at(loose,'tool.lip')),J.tank.zf)
  near(bottom(at(loose,'tool.tip')),J.tank.zf)
  assert.ok(loose.every(a=>bottom(a)>=J.tank.zf-1e-10))
})

test('needle, suction lip and crank track distinct contact points through all four axes',()=>{
  const A=J.arm,[x,y,b]=[.125,.489,.64], [yaw,q1,q2]=[-.74,.91,.4]
  const radius=A.SF+A.L1*sin(q1)+A.L2*cos(q2)+A.STEM_F
  const X=x+radius*cos(b+yaw),Y=y+radius*sin(b+yaw)
  const z=J.base[2]+A.SZ+A.L1*cos(q1)-A.L2*sin(q2)+A.HEAD_BOT
  const {H,L,T:needle}=J.r2.crank
  for(const wrist of [0,1.8,-PI])for(const e of [0,.3,1])for(const grip of [-11/7,0,1]) {
    const shapes=armShapes(J,[x,y,b],[yaw,q1,q2],wrist,e,grip,e)
    const angle=b+yaw+wrist
    const tip=at(shapes,'tool.tip'), cup=at(shapes,'tool.lip')
    near(tip.p[0],X);near(tip.p[1],Y)
    near(bottom(tip),z-A.tools.cup-(A.tools.needle-A.tools.cup)*e)
    near(cup.p[0],X-A.MAG.off*cos(angle));near(cup.p[1],Y-A.MAG.off*sin(angle))
    near(bottom(cup),z-.047+grip*.007)
    const theta=PI/2*(1-e),reach=.004+L*cos(theta)+needle*sin(theta)
    const end=localPoint(at(shapes,'tool.crankTip'),0,0,-needle/2)
    near(end.x,X+reach*cos(angle));near(end.y,Y+reach*sin(angle))
    near(end.z,z-H+L*sin(theta)-needle*cos(theta))
  }
})

test('every printed mesh vertex stays inside the rolling and deployed collision envelopes',t=>{
  const {group,pose}=createLinkMesh(T,new T.MeshBasicMaterial(),J)
  let count=0
  for(const [q1,q2,h,tilt] of [[...folded,PI,0],[...folded,PI,.79],[.51,.43,1.23,PI/2],[.98,.22,-.9,PI/2]]){
    const anchor=[.378,.42,.132]
    pose(q1,q2)
    group.matrix.makeRotationZ(h-PI).multiply(new T.Matrix4().makeRotationX(tilt))
    group.matrix.setPosition(...anchor)
    group.updateMatrixWorld(true)
    const shapes=placeLinkage(linkageShapes(J,q1,q2),anchor,h,tilt)
    const volumes=shapes.map(s=>({centre:xyz(s),inv:quaternion(s).invert(),half:s.half}))
    const p=new T.Vector3(),v=new T.Vector3()
    for(const mesh of group.children) {
      const positions=mesh.geometry.attributes.position
      for(let i=0;i<positions.count;i++){
        p.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld)
        assert.ok(volumes.some(({centre,inv,half})=>{
          v.subVectors(p,centre).applyQuaternion(inv)
          return abs(v.x)<=half[0]+1e-7&&abs(v.y)<=half[1]+1e-7&&abs(v.z)<=half[2]+1e-7
        }),mesh.name+' vertex '+i)
        count++
      }
    }
  }
  t.diagnostic(count+' transformed vertices in four poses')
})

test('separating axes handle touching, skew edges and nearly parallel boxes',()=>{
  const a={p:[0,0,0],r:[0,0,0,1],half:[1,.1,.1]}, b={...a,p:[1.94,0,0]}
  near(obbDepth(a,b),.06)
  b.p=[2,0,0]
  near(obbDepth(a,b),0)
  b.r=[0,0,1e-13,1]
  near(obbDepth(a,b),0)
  b.p=[0,.26,-.26]
  b.r=new T.Quaternion().setFromEuler(new T.Euler(PI/4,0,PI/4)).toArray()
  near(obbDepth(a,b),obbDepth(b,a))
  assert.ok(obbDepth(a,b)<0)
})

test('renderer and collision frames agree on shafts, wheel hubs and drive seats during handoff',()=>{
  const arm=new T.Group(),yaw=new T.Group(),base=new T.Group(),toolG=new T.Group()
  arm.add(base,yaw,toolG)
  base.matrixAutoUpdate=yaw.matrixAutoUpdate=false
  const material=new T.MeshBasicMaterial()
  const drives=[base,yaw,yaw].map(parent=>{
    const g=new T.Group()
    for(let i=0;i<3;i++)g.add(new T.Mesh(new T.BoxGeometry(),material))
    parent.add(g)
    return g
  })
  const modules=Object.fromEntries(D.order.map(k=>[k,{items:[],links:[]}]))
  const rig={PARTS:{A_B_Rot:{},toolG},R3:{arm},ORG:{base,yaw},modules,drives,HEAD1:{h:{set(){}}}}
  const update=fitFolded(T,rig,J,program,material,()=>{})
  const mounted=arm.getObjectByName('Printed yoke')
  const hubs=base.children.filter(m=>m.geometry?.type==='CylinderGeometry')
  assert.equal(hubs.length,2)
  for(const [key,f] of [['insertRight',.49],['insertRight',.6],['takeTool',.35],['park',.56]]){
    const c=program.sample(program.stages.find(s=>s.key===key),f)
    // Exercise the free-body rotation path about the actual pickup face.
    if(f===.49)c.physics.left.q=new T.Quaternion().setFromEuler(new T.Euler(.2,-.3,2.8)).toArray()
    const [x,y,yawAngle]=c.nroot
    const root=new T.Matrix4().makeRotationZ(yawAngle).setPosition(x,y,J.base[2])
    const W=armFrames(T,J,root,c.cq)
    base.matrix.copy(W.B_Fix)
    yaw.matrix.copy(W.B_Rot)
    toolG.position.fromArray(c.physics.wrist.p)
    toolG.quaternion.fromArray(c.physics.wrist.q)
    update(c.cq,c)
    arm.updateMatrixWorld(true)
    const solids=childSolids(J,c)
    const matches=(mesh,id)=>{
      const s=at(solids,id),p=mesh.getWorldPosition(new T.Vector3())
      near(p.distanceTo(xyz(s)),0,id)
      const vertices=mesh.geometry.attributes.position
      const inv=quaternion(s).invert(),v=new T.Vector3()
      for(let i=0;i<vertices.count;i++){
        v.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).sub(p).applyQuaternion(inv)
        assert.ok(abs(v.x)<=s.half[0]+1e-8&&abs(v.y)<=s.half[1]+1e-8&&abs(v.z)<=s.half[2]+1e-8,id)
      }
    }
    for(const [j,side] of ['left','right'].entries()){
      matches(hubs[j],'base.'+side+'.axle')
      const extras=drives[j+1].children.slice(3)
      for(const [i,part] of ['input','sense','output','foot'].entries())matches(extras[i],side+'.'+part)
    }
    for(const [j,part] of ['left','spine','right'].entries())matches(mounted.children[j],'yoke.'+part)
  }
})

test('the seven moving linkage members clear each other outside their own bores',t=>{
  // Rails have closed external bounds, so their own captured pins enter
  // those bounds. Their actual radial clearance is checked separately.
  near(profile.bore-profile.shaft,.002,'running clearance')
  const plates=['AB','CDE','FG']
  const topology=linkageShapes(J,...folded).map(s=>{
    const name=s.id.split('.')[1],rail=rails.find(r=>r.span===name)
    const body=rail?.span??plates.find(p=>p.includes(name[0]))
    const pin=s.id.endsWith('.pin')?name:null
    return {body,pin,rail}
  })
  const captured=(a,b)=>a.pin&&b.rail&&b.rail.span.includes(a.pin[0])&&
    (b.rail.z<0)===(a.pin[1]==='-')
  const pairs=[]
  for(const [i,a] of topology.entries())for(let j=0;j<i;j++){
    const b=topology[j]
    if(a.body!==b.body&&!captured(a,b)&&!captured(b,a))pairs.push([i,j])
  }
  let gap=Infinity
  for(const stage of program.stages)for(let i=0;i<=24;i++) {
    const c=program.sample(stage,i/24)
    for(const q of [c.q,c.mate.q,c.cq]) {
      const member=linkageShapes(J,q[1],q[2])
      for(const [a,b] of pairs)gap=min(gap,-obbDepth(member[a],member[b]))
    }
  }
  near(gap,.0024,'cap to flange')
  t.diagnostic('Pin-to-bore radial gap 2.0 mm, minimum sampled external separation '+(gap*1000).toFixed(2)+' mm')
})

// Broad phase against the axis-aligned projections of each oriented box.
// Components rigidly attached within a module have a common group. Check
// mating faces between modules even when the controller declares a latch.
function bounds(a,robot) {
  const [x,y,z,w]=a.r,[u,v,k]=a.half
  const hx=u*abs(1-2*(y*y+z*z))+v*abs(2*(x*y-z*w))+k*abs(2*(x*z+y*w))
  const hy=u*abs(2*(x*y+z*w))+v*abs(1-2*(x*x+z*z))+k*abs(2*(y*z-x*w))
  const z0=bottom(a)
  const part=a.id.split('.')[0]
  const group=robot+(part==='yaw'?'base':part)
  return {a,robot,group,x0:a.p[0]-hx,x1:a.p[0]+hx,y0:a.p[1]-hy,y1:a.p[1]+hy,z0,z1:2*a.p[2]-z0}
}
test('both donors, loose parts, child and glass clear along the paired assembly path',t=>{
  let count=0,checks=0,landed=false,lastBead=0
  const gap={A:Infinity,B:Infinity}
  for(const stage of program.stages) {
    // Finer spacing over the two simultaneous shaft insertions. They pass
    // near the edges of the upper CF member for only a fraction of a beat.
    const fitting=stage.key==='insertRight', n=fitting?1200:100, pad=fitting?.012:0
    for(let step=0;step<=n;step++) {
      const f=step/n,c=program.sample(stage,f), child=childSolids(J,c)
      const boxes=[
        ...parentSolids(J,c).map(a=>bounds(a,'A')),
        ...parentSolids(J,c.mate).map(a=>bounds(a,'B')),
        ...child.map(a=>bounds(a,'C'))
      ].sort((a,b)=>a.x0-b.x0)
      count++
      if(c.toolOn){
        near(obbDepth(at(child,'link.F.eye'),at(child,'tool.socket')),0,'F eye on socket')
        landed=true
      }
      for(let i=0;i<boxes.length;i++){
        const a=boxes[i]
        if(a.z0<J.tank.zf-1e-8)assert.fail(stage.key+' '+a.a.id+' below glass')
        for(let j=i+1;j<boxes.length&&boxes[j].x0<=a.x1+pad;j++) {
          const b=boxes[j]
          if(a.group===b.group||a.y1+pad<b.y0||b.y1+pad<a.y0||a.z1+pad<b.z0||b.z1+pad<a.z0)continue
          const depth=obbDepth(a.a,b.a)
          checks++
          if(fitting&&(a.group==='Clink'||b.group==='Clink')){
            const other=a.group==='Clink'?b:a
            if(other.robot!=='C')gap[other.robot]=min(gap[other.robot],-depth)
          }
          if(depth<=1e-8)continue
          // The last toolpath point is at the bead centreline. The closed
          // nozzle retracts through the remaining half-layer at cure start.
          if(stage.key==='setLinkage'&&f<.1&&[a,b].some(p=>p.group==='Atool'&&p.a.id==='tool.tip')&&
            [a,b].some(p=>p.group==='Clink'&&p.a.id==='link.E+.cap')&&depth<=flow.height/2+1e-8){
            lastBead=Math.max(lastBead,depth)
            continue
          }
          assert.fail(stage.key+' '+f+' '+a.robot+'.'+a.a.id+' vs '+b.robot+'.'+b.a.id+
            ' penetration '+(depth*1000)+' mm')
        }
      }
    }
  }
  assert.ok(landed&&checks>0)
  near(lastBead,flow.height/2)
  for(const room of Object.values(gap))assert.ok(room>.007&&Number.isFinite(room))
  t.diagnostic(count+' frames, '+checks+' OBB pair checks. Minimum donor-to-linkage separations while fitting drives '+
    Object.values(gap).map(d=>(d*1000).toFixed(2)+' mm').join(' and '))
})
