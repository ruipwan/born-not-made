// Validate the pump and controller transfers inside the original chamber.
// The wet insert remains supported by gel before capture and at its new
// location. An off-centre load is constrained only on a sealed cup.
import {pairedKit} from '../mate.mjs'
import {immersion,env} from '../hydro.mjs'
import {armShapes} from '../arm-shapes.mjs'
const v=([x,y,z])=>({x,y,z}),a=({x,y,z})=>[x,y,z]
const q=([x,y,z,w])=>({x,y,z,w})
const I=q([0,0,0,1])
const gap=(u,w)=>Math.hypot(...u.map((n,i)=>n-w[i]))
export function solveTiles(R,J,head,hz,sets,models){
  const s=J.stages.find(s=>s.key==='kit'),level=J.fr.gel[s.i0]
  const w=new R.World(v([0,0,-env.g]))
  w.lengthUnit=.02
  w.timestep=1/hz
  w.numSolverIterations=10
  const steps=Math.round(hz*s.real)
  const fixed=w.createRigidBody(R.RigidBodyDesc.fixed())
  w.createCollider(R.ColliderDesc.trimesh(head.v,head.i,R.TriMeshFlags.FIX_INTERNAL_EDGES_TWO_SIDED),fixed)
  const start=pairedKit(J,'kit',0)
  const drives=sets.map((shapes,i)=>{
    const {mass,com,inertia}=models[i]
    const b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...start.tiles[i])
      .setAdditionalMassProperties(mass,v(com),v(inertia),I).setCcdEnabled(true).setCanSleep(false))
    const cols=shapes.map(x=>w.createCollider(R.ColliderDesc.cuboid(...x.half).setDensity(0).setTranslation(...x.p),b))
    const p=shapes[0],offset=[...p.p];offset[2]+=p.half[2]
    return {b,offset,cols}
  })
  const tools={}
  let worstGap=0,worstOverlap=0,worstGrip=0
  const paths=[[],[]]
  for(let j=0;j<=steps;j++){
    const frame=pairedKit(J,'kit',j/steps)
    const shapes=armShapes(J,[-.115,0,0],[frame.q0,frame.q1,frame.q2],frame.wrist,0,frame.grip,0,
      {omitBase:true,omitDrives:true,omitLinkage:true})
    for(const x of shapes){
      if(!j){
        const b=w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...x.p).setRotation(q(x.r)))
        const col=w.createCollider(R.ColliderDesc.cuboid(...x.half),b)
        tools[x.id]={b,col}
      }
      const {b,col}=tools[x.id]
      b.setNextKinematicTranslation(v(x.p));b.setNextKinematicRotation(q(x.r))
      if(x.id==='tool.lip'||x.id==='tool.cup')col.setHalfExtents(v(x.half))
    }
    for(const [i,d] of drives.entries()){
      const {b,offset}=d,m=models[i],p=a(b.translation()),vel=a(b.linvel())
      const engaged=frame.kit===1&&i===frame.kset-1
      if(engaged&&!d.joint){
        const lip=tools['tool.lip'],face=a(lip.b.translation())
        face[2]-=lip.col.halfExtents().z
        const err=gap(face,p.map((x,k)=>x+offset[k]))
        if(err>.00035)throw Error('Unseated tile '+i+' '+err)
        worstGrip=Math.max(worstGrip,err)
        d.joint=w.createImpulseJoint(R.JointData.fixed(v([0,0,-lip.col.halfExtents().z]),I,v(offset),I),lip.b,b,true)
      }else if(!engaged&&d.joint){
        w.removeImpulseJoint(d.joint,true)
        d.joint=null
      }
      const L=immersion(m,{p,fluid:'gel',v:vel,level})
      b.resetForces(true);b.resetTorques(true)
      if(!engaged&&L.apparent<=L.support){
        // Arrest residual drift with a bounded yield force.
        const r=vel.map(x=>-x*m.mass*hz)
        const amount=Math.min(1,(L.support-L.apparent)/(Math.hypot(...r)||1e-10))
        b.addForce(v(r.map((u,i)=>u*amount+(i===2?L.weight:0))),true)
        const stop=a(b.angvel()).map((u,k)=>-u*m.inertia[k]*hz)
        const bound=Math.min(1,.006*(L.support-L.apparent)/(Math.hypot(...stop)||1e-10))
        b.addTorque(v(stop.map(x=>x*bound)),true)
      }else{
        b.addForceAtPoint(v([0,0,L.buoyancy]),v(L.centre),true)
        b.addForce(v(L.drag),true)
      }
    }
    if(j)w.step()
    for(const [i,d] of drives.entries()){
      const p=a(d.b.translation())
      worstGap=Math.max(worstGap,gap(p,frame.tiles[i]))
      for(const col of d.cols)w.contactPairsWith(col,r=>w.contactPair(col,r,m=>{
        for(let h=0;h<m.numContacts();h++)worstOverlap=Math.max(worstOverlap,-m.contactDist(h))
      }))
      if(j%(hz/6)===0)paths[i].push(p.map(x=>Math.round(x*1e7)/1e7))
    }
  }
  w.free()
  if(worstGap>.0004||worstOverlap>.0001)throw Error('Kit missed '+JSON.stringify({worstGap,worstOverlap}))
  return {paths,steps,worstGap,worstOverlap,worstGrip}
}
