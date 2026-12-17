// Offline forward simulation. Replay files have no dependency on the frame
// rate of the phone or on the direction in which the viewer scrubs time.
import R from '@dimforge/rapier3d-compat'
import {readFileSync,writeFileSync} from 'node:fs'
import {sharedPorts} from '../twin-ports.mjs'
import {makeTwins,sharedDrops} from '../twins.mjs'
import {makePaired,parentSolids,localSolids,drops as separateDrops,inside} from '../paired.mjs'
import {makeHydro,immersion,env} from '../hydro.mjs'
import {equipmentSolids} from '../fixtures.mjs'
import {shellShapes} from '../shell-shapes.mjs'
import {pairedKit,kitMass,kitSolids} from '../mate.mjs'
import {flow} from '../slices.mjs'
await R.init()
const read=name=>JSON.parse(readFileSync(new URL('../../'+name, import.meta.url)))
const reference=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const shared=process.argv.includes('--shared')
const J=shared?sharedPorts(reference):reference
const drops=shared?sharedDrops:separateDrops
const A=(shared?makeTwins:makePaired)(J,D),B=A.mate,H=A.hydro??makeHydro(J,D,A,B.job)
const shells=await shellShapes(J)
if(shared)shells.common=(await import('../twins-shell.mjs')).sharedShellShape(J)
const {hypot,cos,sin,PI,min,max,abs,round}=Math
const zero=[0,0,0],I=[0,0,0,1]
const xyz=([x,y,z])=>({x,y,z}),arr=({x,y,z})=>[x,y,z]
const quat=([x,y,z,w])=>({x,y,z,w}),rot=({x,y,z,w})=>[x,y,z,w]
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i])
const norm=a=>hypot(...a)
const precision=n=>round(n*1e7)/1e7
const data=b=>[...arr(b.translation()),...rot(b.rotation()),...arr(b.linvel())].map(precision)
const hz=120,dt=1/hz,impactHz=480
const keys=['link','yoke','left','right']
const loose=['yoke','link','left','right','base','wrist']
const pick={link:A.layout.pickup,yoke:[-.0165,0,.003],left:[0,.006,0],right:[0,-.006,0]}
const stages=shared?['seatYoke','seatLinkage','raiseLinkage','insertRight']:['liftYoke','seatYoke','liftLinkage','seatLinkage','raiseLinkage','insertRight']
const stage=k=>A.stages.find(s=>s.key===k)
const plan=(k,f)=>A.plan(stage(k),f)
const output={solver:'Rapier 3D '+R.version(),hz,impactHz,nominal:{},drops:{},summary:{}}
const summary=output.summary
Object.assign(summary,{worstGripGap:0,worstSeatGap:0,maxPenetration:0,maxLoad:0,maxGripRatio:0,grips:{},steps:0,maxTrackingError:0})
const limit={base:.0003,wrist:.0003}
function build(c0,drop=null) {
  const w=new R.World({x:0,y:0,z:-env.g})
  const dt=1/(drop?impactHz:hz)
  w.timestep=dt;w.lengthUnit=.03;w.numSolverIterations=8;w.maxCcdSubsteps=4
  const fixed=w.createRigidBody(R.RigidBodyDesc.fixed())
  const names=new Map()
  const shape=(rb,d,id)=>{
    const col=w.createCollider(d.setDensity(0).setFriction(.63).setRestitution(.01),rb)
    names.set(col.handle,id)
    return col
  }
  const line=(p,size,id)=>shape(fixed,R.ColliderDesc.cuboid(...size).setTranslation(...p),id)
  // The shared experiment uses a smaller tank, symmetric about the axle.
  const [cx,rx,ry]=shared?[.24,1.02,.61]:[.4,2.08,1.17]
  line([cx,0,env.floor-.01],[rx,ry,.01],'Glass')
  for(const s of [-1,1]){
    line([cx,s*(ry+.01),.28],[rx,.01,.31],'Glass wall')
    line([cx+s*(rx+.01),0,.28],[.01,ry+.02,.31],'Glass wall')
  }
  function kinematic(p,q=I){
    return w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...p).setRotation(quat(q)))
  }
  const proxies={},tails={},heads={}
  const box=s=>R.ColliderDesc.cuboid(...s.half)
  function follow(id,state,init=false) {
    const [x,y,a]=state.red,z=[x,y,0]
    if(init) {
      for(const key of shared?['tail']:['tail','head']){
        const {v,i}=shells[key]
        const rb=key==='tail'?tails[id]=kinematic(z,[0,0,sin(a/2),cos(a/2)]):
          heads[id]=kinematic([state.head[0],state.head[1],state.headDz],[0,0,sin(state.head[2]/2),cos(state.head[2]/2)])
        const d=R.ColliderDesc.trimesh(v,i,R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED)
        if(key==='tail')for(const part of equipmentSolids(J)){
          const col=part.round?R.ColliderDesc.cylinder(part.half[0],part.half[1])
            .setRotation(quat([0,0,Math.SQRT1_2,Math.SQRT1_2])):box(part)
          shape(rb,col.setTranslation(...part.p),id+'.'+part.id)
        }
        if(key==='head'&&id==='A'){
          // Initially both pumps and controller sets rest in the bowl,
          // within a defined yield envelope. Transfer solved separately.
          for(const part of kitSolids(J,pairedKit(J,'gel',0).tiles).flat())
            shape(rb,box(part).setTranslation(...part.p),part.id)
        }
        shape(rb,d,id+' '+key)
      }
    }else {
      tails[id].setNextKinematicTranslation(xyz(z))
      if(!shared)heads[id].setNextKinematicTranslation({x:state.head[0],y:state.head[1],z:state.headDz})
    }
    for(const s of parentSolids(J,state)){
      const name=id+'.'+s.id
      if(init){
        const rb=kinematic(s.p,s.r),col=shape(rb,box(s),name)
        proxies[name]={rb,col}
      }else{
        const {rb,col}=proxies[name]
        rb.setNextKinematicTranslation(xyz(s.p))
        rb.setNextKinematicRotation(quat(s.r))
        if(s.id==='tool.cup'||s.id==='tool.lip')col.setHalfExtents(xyz(s.half))
      }
    }
  }
  if(shared)shape(fixed,R.ColliderDesc.trimesh(shells.common.v,shells.common.i,
    R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED),'Shared bath')
  follow('A',c0,true);follow('B',c0.mate,true)
  const local=localSolids(J,c0)
  const all={}
  function body(key){
    const {p,q}=c0.physics[key],m=H[key]
    const desc=R.RigidBodyDesc.dynamic().setTranslation(...p).setRotation(quat(q))
      .setAdditionalMassProperties(m.mass,xyz(m.com),xyz(m.inertia),quat(I))
      .setCcdEnabled(true).setAngularDamping(.25).setCanSleep(key==='left'||key==='right')
    if(key==='base')desc.enabledTranslations(false,false,true).enabledRotations(true,true,false)  // wheel brakes
    const b=w.createRigidBody(desc)
    const cols=local[key].map(s=>shape(b,box(s).setTranslation(...s.p).setRotation(quat(s.r)),s.id))
    all[key]={b,cols,model:m,key,locked:false}
  }
  for(const k of loose)body(k)
  // Both feet are physically grounded first. The vacuum foot of the
  // supplied wrist seals against the glass. No overhead anchor exists.
  function pin(k,host,at,offset,frame=I){
    const a=all[k]
    const j=R.JointData.fixed(xyz(at),quat(frame),xyz(offset),quat(I))
    return w.createImpulseJoint(j,host,a.b,true)
  }
  const ws=c0.physics.wrist
  const heel=[-.028,0,-.055]
  const WA=A.seat.heading
  pin('wrist',fixed,add(ws.p,[-.028*cos(WA),-.028*sin(WA),-.055]),heel,ws.q)
  function lock(k,pose){
    const a=all[k]
    const gap=norm(sub(arr(a.b.translation()),pose.p))
    if(k==='base'||k==='wrist') {
      if(gap>limit[k])throw Error('Grounding '+k+' failed by '+gap)
    }else{
      summary.worstSeatGap=max(summary.worstSeatGap,gap)
      if(gap>.00045)throw Error('Missed seat '+k+' by '+gap)
    }
    if(a.joint)w.removeImpulseJoint(a.joint,true)
    a.b.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
    a.b.setNextKinematicTranslation(xyz(pose.p))
    a.b.setNextKinematicRotation(quat(pose.q))
    a.locked=true
  }
  function gripOffset(k,b){
    const {x,y,z,w}=b.rotation(),[a,d,h]=pick[k]
    return [a*(1-2*(y*y+z*z))+2*(x*y-z*w)*d+2*(x*z+y*w)*h,
      2*(x*y+z*w)*a+d*(1-2*(x*x+z*z))+2*(y*z-x*w)*h,
      2*(x*z-y*w)*a+2*(y*z+x*w)*d+h*(1-2*(x*x+y*y))]
  }
  function grab(k,checked=true) {
    const a=all[k],id=k==='link'||k===(shared?'left':'right')?'A':'B'
    const {rb,col}=proxies[id+'.tool.lip']
    const offset=[0,0,-col.halfExtents().z]
    const gap=norm(sub(add(arr(a.b.translation()),gripOffset(k,a.b)),add(arr(rb.translation()),offset)))
    summary.worstGripGap=max(summary.worstGripGap,gap)
    if(checked&&gap>.00045) throw Error('Missed cup '+k+' by '+gap)
    // Preserve the relative orientation when a wrist turns its payload.
    // The motor pickups are biased 6 mm toward the heavy reducers.
    const frame=a.b.rotation(),r=rb.rotation()
    const theta=2*(Math.atan2(frame.z,frame.w)-Math.atan2(r.z,r.w))
    a.joint=pin(k,rb,offset,pick[k],[0,0,sin(theta/2),cos(theta/2)])
  }
  function forces(a,c) {
    const {b,model,key:k}=a
    if(a.locked||b.isSleeping())return
    const p=arr(b.translation()),q=rot(b.rotation()),v=arr(b.linvel())
    const gel=shared||['link','yoke'].includes(k)&&inside(c,k)
    const L=immersion(model,{p,q,v,level:shared?c.level:undefined,fluid:gel?'gel':'water'})
    b.resetForces(false);b.resetTorques(false)
    if(gel&&!a.joint&&L.support>=abs(L.apparent)&&!drop&&['link','yoke'].includes(k)) {
      // Static Bingham limit. With no flow, the distributed shear field
      // balances the hydrostatic couple as well as apparent weight.
      const arrest=v.map(x=>max(-L.support/3,min(L.support/3,-x*model.mass/dt)))
      b.addForce(xyz(add(arrest,[0,0,L.weight])),true)
      return
    }
    const F=L.drag.slice()
    if(gel){
      // Project the free vertical momentum onto the yield interval.
      // Use the *predicted* velocity including drag and lift. Using last
      // step's sign toggled between rest and a gravity step in the gel.
      const required=L.apparent-F[2]-v[2]*model.mass/dt
      F[2]+=max(-L.support,min(L.support,required))
    }
    b.addForce(xyz(F),false)
    if(L.buoyancy)b.addForceAtPoint({x:0,y:0,z:L.buoyancy},xyz(L.centre),false)
    b.setAngularDamping(.25+L.fraction*3)
    if(a.joint){
      // Use the acceleration of the actual centre of mass (including yaw).
      // A post-solve contact impulse can zero linvel for a single substep
      // even when the body translates smoothly through it. The two consecutive
      // displacements give a centred estimate independent of that impulse.
      const velocity=a.lastCOM?sub(L.com,a.lastCOM).map(x=>x/dt):null
      const accel=a.lastV?sub(velocity,a.lastV).map(x=>x/dt):zero
      a.lastV=velocity;a.lastCOM=L.com
      const net=[-F[0],-F[1],L.apparent-F[2]].map((f,i)=>f+model.mass*accel[i])
      const load=norm(net)
      const pad=add(p,gripOffset(k,a.b))
      const [x,y,z]=sub(L.com,pad),[u,d]=sub(L.centre,L.com)
      const moment=hypot(y*net[2]-z*net[1]-d*L.buoyancy,z*net[0]-x*net[2]+u*L.buoyancy)
      // Optimistic bound for a circular seal with the compressive
      // resultant displaced toward its rim. No measured peel law.
      const ratio=(load+moment/flow.radius)/A.capacity
      const g=summary.grips[k]??={load:0,moment:0,ratio:0}
      g.load=max(g.load,load);g.moment=max(g.moment,moment);g.ratio=max(g.ratio,ratio)
      summary.maxGripRatio=max(summary.maxGripRatio,ratio)
      if(ratio>1)throw Error('Pad peel limit '+k+' '+JSON.stringify({g,step:summary.steps,p,accel,net,pair:summary.contactPair}))
      summary.maxLoad=max(summary.maxLoad,load)
      if(load>A.capacity)throw Error('Cup overload '+k+' '+load)
    }
  }
  function contacts(a) {
    let touch=''
    for(const col of a.cols)w.contactPairsWith(col,other=>{
      w.contactPair(col,other,m=>{
        for(let j=0;j<m.numContacts();j++){
          const d=-m.contactDist(j)
          if(d>=-.00005)touch=names.get(other.handle)
          if(d>summary.maxPenetration){
            summary.maxPenetration=d
            summary.contactPair=[names.get(col.handle),names.get(other.handle)]
          }
        }
      })
    })
    return touch
  }
  function step(c,move=true){
    if(move){
      follow('A',c);follow('B',c.mate)
      for(const k of keys){
        const a=all[k],pose=c.physics[k]
        if(c.held[k]&&!a.joint)grab(k)
        if(c.fixed[k]&&!a.locked)lock(k,pose)
        if(a.locked){
          a.b.setNextKinematicTranslation(xyz(pose.p))
          a.b.setNextKinematicRotation(quat(pose.q))
        }
      }
    }
    if(shared){
      const poses={}
      for(const [key,{b}] of Object.entries(all))poses[key]={
        p:arr(b.translation()),q:rot(b.rotation()),fluid:'gel'
      }
      A.setLevel(c,poses)
    }
    for(const a of Object.values(all))forces(a,c)
    w.step()
    summary.steps++
    if(!drop)for(const k of keys) {
      const a=all[k]
      if(a.locked)continue
      contacts(a)
      if(!a.joint)continue
      const error=norm(sub(arr(a.b.translation()),c.physics[k].p))
      summary.maxTrackingError=max(summary.maxTrackingError,error)
      if(error>.0006)throw Error('Lost contact '+k+' '+error)
    }
  }
  if(drop){
    for(const k of keys)if(k!==drop&&c0.fixed[k])lock(k,c0.physics[k])
    else if(k!==drop&&c0.held[k])grab(k)
    const a=all[drop]
    return {step,fall:()=>data(a.b),contacts:()=>contacts(a),velocity:v=>a.b.setLinvel(xyz(v),true),free:()=>w.free()}
  }
  for(let i=0;i<hz;i++)step(c0,false)
  for(const k of ['base','wrist']){
    const a=all[k]
    summary[k]={contact:contacts(a),settled:data(a.b)}
    if(k==='base')lock(k,c0.physics[k])
  }
  return {step,record:k=>data(all[k].b),free:()=>w.free()}
}
const world=build(plan(stages[0],0))
for(const k of stages){
  const s=stage(k),count=round(s.real*hz),n=k==='raiseLinkage'?0:round(s.real*4)
  const tracks=output.nominal[k]={}
  if(n)for(const key of k==='insertRight'?['left','right']:[k.endsWith('Yoke')?'yoke':'link'])tracks[key]=[world.record(key)]
  let j=1
  for(let i=1;i<=count;i++){
    const c=plan(k,i/count)
    world.step(c)
    if(j<=n&&i===round(j*count/n)){
      for(const key in tracks)tracks[key].push(world.record(key))
      j++
    }
  }
  console.log(k,summary.steps,'steps',JSON.stringify(summary.contactPair),summary.maxPenetration)
}
summary.transferSteps=summary.steps
summary.transferOverlap=summary.maxPenetration
world.free()
for(const [key,[k,f]] of Object.entries(drops)){
  const c=plan(k,f),fall=build(c,key),dt=1/impactHz
  const before=plan(k,f-dt/stage(k).real)
  fall.velocity(sub(c.physics[key].p,before.physics[key].p).map(d=>d/dt))
  const samples=[fall.fall()],contacts=['']
  const seconds=4
  for(let i=1;i<=seconds*impactHz;i++){
    fall.step(c,false)
    const actual=fall.contacts()
    if(i%(impactHz/60))continue
    const sample=fall.fall()
    let support=actual
    if(!support&&shared&&norm(sample.slice(7,10))<.0003&&i>impactHz/5){
      const net=immersion(H[key],{p:sample.slice(0,3),q:sample.slice(3,7),fluid:'gel',level:c.level})
      if(net.support>=abs(net.apparent))support='Gel'
    }
    contacts.push(support)
    samples.push(sample)
  }
  output.drops[key]={key,stage:k,f,hz:60,seconds,samples,contacts}
  console.log('drop',key,samples.at(-1),contacts.at(-1))
  fall.free()
}
if(!shared){
  const {solveTiles}=await import('./tiles.mjs')
  output.tiles=solveTiles(R,J,shells.head,hz,kitSolids(J),kitMass(J))
  summary.steps+=output.tiles.steps
  summary.maxPenetration=max(summary.maxPenetration,output.tiles.worstOverlap)
  if(summary.maxPenetration===output.tiles.worstOverlap)summary.contactPair=['Wet insert','Chamber or tool']
  summary.worstGripGap=max(summary.worstGripGap,output.tiles.worstGrip)
  summary.maxTrackingError=max(summary.maxTrackingError,output.tiles.worstGap)
}
console.log(summary)
writeFileSync(new URL(shared?'./shared.json':'./replay.json',import.meta.url),JSON.stringify(output)+'\n')
