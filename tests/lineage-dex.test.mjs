import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {arm,forward,solve,loadDex,dexRig} from '../simulator/lineage/dex.mjs'

const T=globalThis.THREE=createRequire(import.meta.url)('../assets/vendor/three-r147/three.min.js')
const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name+'.json',import.meta.url),'utf8'))
const raw=read('doublewall/arm').parts,A=read('doublewall/quilt').arm
const modules=read('tailcopy/tailcopy').parts,keys=['M1','M2','M3','M4']
const vector=p=>new T.Vector3(...p)
const pos=o=>o.getWorldPosition(new T.Vector3())
const rx=t=>new T.Matrix4().makeRotationX(t),rz=t=>new T.Matrix4().makeRotationZ(t)
const translation=p=>new T.Matrix4().makeTranslation(p.x,p.y,p.z)
const deg=Math.PI/180
const pose=(angles,drop=arm.drop)=>({yaw:angles[0],a:angles[1],b:angles[2],drop})
const close=(p,q,eps=1e-8)=>assert.ok(p.distanceTo(q)<eps,p.toArray()+' vs '+q.toArray())
await loadDex()

// Compute reference matrices in the original Z-up, metre-based CAD frame
// from tailcopy/armfk.py. Convert to tank coordinates only after posing.
function reference(q){
  const S=vector(A.S),E=vector(A.E),W=vector(A.W)
  const around=(p,t)=>translation(p).multiply(rx(t)).multiply(translation(p.clone().negate()))
  const a=q.a-A.A_REST,b=q.b-A.B_REST
  const upper=around(S,a),e=E.clone().applyMatrix4(upper)
  const shift=translation(e.clone().sub(E))
  const fore=shift.clone().multiply(around(E,b)),w=W.clone().applyMatrix4(fore)
  const base=rx(-Math.PI/2).multiply(rz(Math.PI/2)),yaw=base.clone().multiply(rz(q.yaw))
  const maps={
    B_Fix:new T.Matrix4(),B_Rot:new T.Matrix4(),In_1:upper,Join:shift,In_2:fore,
    Out_1:around(vector(A.O1).sub(E).add(S),a),
    Out_2:shift.clone().multiply(around(vector(A.O2),b)),EE:translation(w.clone().sub(W))
  }
  for(const [name,m] of Object.entries(maps))m.premultiply(name==='B_Fix'?base:yaw)
  const turn=p=>p.applyMatrix4(yaw).multiplyScalar(1000)
  const tcp=w.clone().add(vector([0,-A.STEM_F,-q.drop/1000]))
  return {maps,shoulder:turn(S),elbow:turn(e),wrist:turn(w),tip:turn(tcp)}
}

test('All eight CAD parts follow the original pivots and parallelogram through the four assembly poses',()=>{
  const rig=dexRig(new T.Scene())
  assert.equal(arm.short,1000*A.tools.cup-1000*A.HEAD_BOT)
  assert.equal(arm.drop,1000*A.tools.needle-1000*A.HEAD_BOT)
  assert.deepEqual(Object.keys(rig.links).sort(),Object.keys(raw).sort())
  for(const [name,geometry] of Object.entries(raw)){
    const indices=rig.links[name].geometry.index.array
    assert.ok(Buffer.from(indices.buffer).equals(Buffer.from(geometry.i,'base64')),name)
  }
  const samples=[pose([0,A.A_REST,A.B_REST]),...keys.map(k=>pose(modules[k].q,arm.short)),
    pose([-110*deg,0,85*deg]),pose([110*deg,110*deg,0])]
  for(const q of samples){
    const ref=reference(q),points=rig.update(q)
    rig.root.updateMatrixWorld(true)
    close(pos(rig.links.In_1.parent),ref.shoulder)
    for(const k of ['elbow','wrist','tip'])close(points[k],ref[k])
    close(vector(forward(q)),ref.tip)
    for(const [name,part] of Object.entries(raw)){
      const vertices=new Float32Array(Uint8Array.from(Buffer.from(part.p,'base64')).buffer)
      const mesh=rig.links[name],p=mesh.geometry.attributes.position
      assert.equal(p.count*3,vertices.length)
      const expected=new T.Vector3(),actual=new T.Vector3()
      let peak=0
      for(let j=0;j<p.count;j++){
        expected.fromArray(vertices,3*j).applyMatrix4(ref.maps[name]).multiplyScalar(1000)
        actual.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
        peak=Math.max(peak,actual.distanceTo(expected))
      }
      assert.ok(peak<.00005,name+' vertex error '+peak+' mm')
    }
  }
})

test('Each handling module moves independently and contact points follow its measured pose',()=>{
  const rig=dexRig(new T.Scene())
  rig.root.position.set(360,225,-70)
  rig.root.rotation.set(0,Math.PI,-Math.PI/2,'YZX')
  for(const [i,k] of keys.entries()){
    const m=rig.modules[i],spec=modules[k]
    const links=Object.keys(rig.links).filter(name=>m.getObjectByName(name))
    assert.deepEqual(links.sort(),spec.links.slice().sort())
    const q=pose(spec.q,arm.short),ref=reference(q)
    // The steel pickup pad is registered to one link in its mating pose.
    const pad=spec.items.find(o=>o.m==='steel'&&o.link)
    const contact=vector(pad.c).applyMatrix4(rx(-Math.PI/2)).multiplyScalar(1000)
    const local=contact.clone().multiplyScalar(.001).applyMatrix4(ref.maps[pad.link].clone().invert())
      .applyMatrix4(rx(-Math.PI/2).multiply(rz(Math.PI/2))).multiplyScalar(1000)
    for(const f of [1,.5,0]){
      m.position.set(20*f,-16*f,48*f)
      m.rotation.y=-.26*f
      const shift=new T.Matrix4().compose(m.position,m.quaternion,m.scale)
      const state=rig.update(q,79)
      rig.root.updateMatrixWorld(true)
      close(rig.links[pad.link].localToWorld(local.clone()),
        contact.clone().applyMatrix4(shift).applyMatrix4(rig.root.matrixWorld))
      for(const [key,object] of [['elbow',rig.links.Join.parent],['wrist',rig.links.EE.parent],
        ['tip',rig.outlet],['port',rig.port]]){
        close(state[key].applyMatrix4(rig.root.matrixWorld),pos(object))
      }
    }
  }
})

test('Rotating C moves only the pneumatic connection around the true nozzle centre',()=>{
  const rig=dexRig(new T.Scene())
  for(const yaw of [-1.2,.6])for(const drop of [arm.short,95,arm.drop]){
    const q=pose([yaw,.75,.61],drop),target=reference(q).tip
    for(const c of [-301,-90,0,45,90,180,359]){
      const {tip,port}=rig.update(q,c)
      close(tip,target)
      close(pos(rig.outlet),target)
      close(pos(rig.tool),target.clone().add(vector([0,drop-arm.head,0])))
      close(port,target.clone().add(vector([10*Math.cos(c*deg),12,-10*Math.sin(c*deg)])))
      close(pos(rig.port),port)
      for(const end of [rig.outlet,rig.port]){
        const actualEnd=new T.Box3().setFromObject(end).min.y
        assert.ok(Math.abs(actualEnd-pos(end).y)<1e-6)
      }
    }
  }
})

test('Inverse kinematics includes the hard stops and reports inaccessible targets',()=>{
  const bounded=q=>Math.abs(q.yaw)<=110*deg&&q.a>=0&&q.a<=110*deg&&q.b>=0&&q.b<=85*deg&&
    q.drop>=arm.short&&q.drop<=arm.drop
  for(const yaw of [-110,-30,0,74,110])for(let a=0;a<=110;a+=5)for(let b=0;b<=85;b+=5){
    for(const drop of [arm.short,arm.drop]){
      const target=forward(pose([yaw*deg,a*deg,b*deg],drop)),q=solve(...target,drop)
      assert.ok(q.ok&&bounded(q))
      close(vector(forward(q)),vector(target))
    }
  }
  const outside=forward(pose([111*deg,.6,.3]))
  for(const args of [[1000,0,0],[0,0,0],outside,[200,0,0,76],[200,0,0,113],[NaN,0,0]]){
    const q=solve(...args)
    assert.ok(!q.ok&&bounded(q))
    assert.ok(forward(q).every(Number.isFinite))
  }
})
