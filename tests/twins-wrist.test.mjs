import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {fitFolded} from '../simulator/lineage/foldview.mjs'
import {armFrames} from '../simulator/lineage/slices.mjs'
import {armShapes,toolShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {makeTwinWrist} from '../simulator/lineage/twins-wrist.mjs'
import {folded} from '../simulator/lineage/linkage.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {parentSolids,childSolids} from '../simulator/lineage/paired.mjs'
import {immersion,makeHydro} from '../simulator/lineage/hydro.mjs'
import {solveTip} from '../simulator/lineage/reach.mjs'

const load=n=>JSON.parse(readFileSync(new URL('../simulator/'+n,import.meta.url)))
const J=load('doublewall/quilt.json')
const D=load('tailcopy/tailcopy.json'),P=makeTwins(J,D)
const {abs,hypot,PI,min,max}=Math
const root=[.24,0,-PI/2],rad=PI/180,mm=x=>(1000*x).toFixed(2)
const {seat,sample}=makeTwinWrist(J)
const near=(a,b,msg)=>assert.ok(abs(a-b)<1e-8,msg+' '+a+' vs '+b)

function bounds(s) {
  const [x,y,z,w]=s.r,[a,b,c]=s.half
  const span=[
    a*abs(1-2*y*y-2*z*z)+b*abs(2*(x*y-z*w))+c*abs(2*(x*z+y*w)),
    a*abs(2*(x*y+z*w))+b*abs(1-2*x*x-2*z*z)+c*abs(2*(y*z-x*w)),
    a*abs(2*(x*z-y*w))+b*abs(2*(y*z+x*w))+c*abs(1-2*x*x-2*y*y)
  ]
  return {...s,span,id:s.id,group:s.id.split('.')[0]}
}
function gap(a,b) {
  // A separating axis with more than 20 mm clearance needs no narrow pass.
  for(let j=0;j<3;j++)if(abs(a.p[j]-b.p[j])>a.span[j]+b.span[j]+.02)return .02
  return -obbDepth(a,b)
}

test('the wrist starts on glass, clears both build zones and stays still until latched',()=>{
  const stage=sample(0)
  assert.deepEqual(stage.nroot,root)
  assert.deepEqual(stage.cq,[0,...folded])
  const loose=toolShapes(J,seat.origin,seat.heading,0,stage.toolGrip,stage.toolCrank)
  for(const s of loose.map(bounds)){
    if(s.id==='tool.lip'||s.id==='tool.tip')near(s.p[2]-s.span[2],J.tank.zf,s.id)
    // The yoke centre travels from y=0 to -24 mm. Even a yawed corner
    // of the full 50 by 174 mm blank stays clear of the waiting tool.
    assert.ok(s.p[1]+s.span[1]<-.024-hypot(.025,.087))
    assert.ok(s.p[0]-s.span[0]>.16)
  }
  for(const f of [0,.15,.29,.44,.46999,.47,.49,.51]){
    const c=sample(f)
    c.origin.forEach((x,i)=>near(x,seat.origin[i],'pickup'))
    near(c.heading,seat.heading,'heading')
    assert.equal(c.toolOn,f>=.47)
  }
  const end=sample(1)
  assert.ok(end.toolOn)
  near(end.cq[0],0,'return yaw')
  near(end.cq[1],0,'return shoulder')
  near(end.cq[2],71.5*rad,'return elbow')
  near(end.cw,0,'return wrist')
})

test('the child collects its own wrist and folds with both parent arms parked',t=>{
  const parents=[[0,0,0],[.48,0,PI]].flatMap(red=>
    parentSolids(J,solveTip([.123,0,.130],0,0,0,red))).map(bounds)
  const n=1000
  let wall=Infinity,donor=Infinity,battery=Infinity,previous,maxAngle=0
  for(let i=0;i<=n;i++) {
    const c=sample(i/n),{nroot,cq,cw,toolOn,toolGrip,toolCrank}=c
    assert.deepEqual(nroot,root)
    assert.ok(abs(cq[0])<=110*rad&&cq[1]>=0&&cq[1]<=110*rad&&cq[2]>=0&&cq[2]<=85*rad)
    const angles=[...cq,cw]
    if(previous)angles.forEach((v,k)=>assert.ok(abs(v-previous[k])<.02,'joint jump '+i))
    previous=angles;maxAngle=max(maxAngle,abs(cw))
    const shapes=armShapes(J,nroot,cq,cw,0,toolGrip,toolCrank,{omitTool:!toolOn})
    if(!toolOn)shapes.push(...toolShapes(J,c.origin,c.heading,0,toolGrip,toolCrank))
    const pieces=shapes.map(bounds)
    const at=id=>pieces.find(a=>a.id===id)
    const pad=at('tool.socket'),eye=at('link.F.eye')
    if(toolOn) {
      near(gap(pad,eye),0,'unseated wrist')
      const tip=at('tool.tip')
      near(tip.p[0],c.origin[0],'tip x')
      near(tip.p[1],c.origin[1],'tip y')
      near(tip.p[2]-tip.span[2],c.origin[2]-J.arm.tools.cup,'tip z')
    }
    for(const a of pieces) {
      wall=min(wall,.195-abs(a.p[0]-.24)-a.span[0],.218-abs(a.p[1])-a.span[1])
      assert.ok(a.p[2]-a.span[2]>=J.tank.zf-1e-9,a.id+' below floor')
      for(const b of parents)donor=min(donor,gap(a,b))
      if(a.group!=='tool')continue
      for(const b of pieces){
        if(b.group==='tool')continue
        const d=gap(a,b)
        assert.ok(d>=-1e-9,a.id+' inside '+b.id+' at '+i)
        if(b.id==='base.battery')battery=min(battery,d)
      }
    }
  }
  assert.ok(maxAngle>.18&&donor>.01&&wall>.003&&battery>.002)
  t.diagnostic('Minimum sampled clearance in mm, parents '+mm(donor)+', walls '+mm(wall)+', battery '+mm(battery))
})

test('installed mass stays on the supports through both transfers and the wrist test',t=>{
  const H=makeHydro(J,D,P,P.mate.job)
  let margin=Infinity,loadMin=Infinity,nearest=Infinity
  for(const s of P.stages)for(let i=0;i<=400;i++){
    const c=P.plan(s,i/400)
    let load=0,mx=0,my=0
    for(const [key,pose] of Object.entries(c.physics)){
      if(key!=='base'&&!c.fixed[key]&&!(key==='wrist'&&c.toolOn))continue
      const {weight,buoyancy,com,centre}=immersion(H[key],pose)
      load+=weight-buoyancy
      mx+=weight*(com[0]-root[0])-buoyancy*(centre[0]-root[0])
      my+=weight*com[1]-buoyancy*centre[1]
    }
    loadMin=min(loadMin,load)
    margin=min(margin,.063-abs(mx/load),.078+my/load,.068-my/load)
    if(s.key==='unfold'){
      // The deck stays still. The spindle, bearing, yoke and drives
      // turn together, including in the collision inspector.
      const installed=armShapes(J,c.nroot,c.cq,c.cw,0,c.toolGrip,c.toolCrank,{omitTool:!c.toolOn})
      const proxies=new Map(childSolids(J,c).map(a=>[a.id,a]))
      for(const a of installed){
        const b=proxies.get(a.id)
        near(hypot(...a.p.map((v,j)=>v-b.p[j])),0,a.id+' centre')
        near(abs(a.r.reduce((d,v,j)=>d+v*b.r[j],0)),1,a.id+' rotation')
      }
      near(obbDepth(proxies.get('link.AB'),proxies.get('base.key')),0,'key contact')
    }
    if(s.key==='seatYoke'||s.key==='seatLinkage'||s.key==='insertRight'){
      const parts=childSolids(J,c),wrist=parts.filter(p=>p.id.startsWith('tool.')).map(bounds)
      const moving=[...parentSolids(J,c),...parentSolids(J,c.mate),
        ...parts.filter(p=>!p.id.startsWith('tool.'))].map(bounds)
      for(const a of wrist)for(const b of moving)nearest=min(nearest,gap(a,b))
    }
  }
  t.diagnostic('Minimum support margin '+mm(margin)+' mm, minimum normal '+loadMin.toFixed(3)+' N')
  assert.ok(nearest>.01&&margin>.018&&loadMin>3)
})

test('yaw rotates the rendered motor feet, yoke, bearing and wrist socket exactly once',()=>{
  const arm=new T.Group(),base=new T.Group(),yaw=new T.Group(),toolG=new T.Group()
  arm.add(base,yaw,toolG)
  base.matrixAutoUpdate=yaw.matrixAutoUpdate=false
  const material=new T.MeshBasicMaterial()
  const drives=[base,yaw,yaw].map(parent=>{
    const group=new T.Group()
    for(let i=0;i<3;i++)group.add(new T.Mesh(new T.BoxGeometry(),material))
    parent.add(group)
    return group
  })
  const modules=Object.fromEntries(D.order.map(k=>[k,{items:[],links:[]}]))
  const rig={PARTS:{A_B_Rot:{},toolG},R3:{arm},ORG:{base,yaw},modules,drives,HEAD1:{h:{set(){}}}}
  const update=fitFolded(T,rig,J,P,material,()=>{})
  const yoke=arm.getObjectByName('Printed yoke')
  const socket=arm.children.find(g=>g.children.some(m=>m.position.x===-.0695))
    .children.find(m=>m.position.x===-.0695)
  const components=[
    [drives[1].children.at(-1),'left.foot'],[drives[2].children.at(-1),'right.foot'],
    [yoke.children[1],'yoke.spine'],[socket,'tool.socket'],
    [yaw.children.find(m=>m.geometry?.parameters.radiusTop===.008),'base.bearing'],
    [yaw.children.at(-1),'base.key'],[arm.getObjectByName('FG'),'link.F.eye']
  ]
  const frame=new T.Matrix4().makeRotationZ(root[2]).setPosition(root[0],root[1],J.base[2])
  const stage=P.stages.find(s=>s.key==='unfold')
  for(const f of [0,.07,.38,.47,.6,.73,.87,1]){
    const c=P.plan(stage,f),m=armFrames(T,J,frame,c.cq)
    base.matrix.copy(m.B_Fix)
    yaw.matrix.copy(m.B_Rot)
    toolG.position.fromArray(c.origin)
    toolG.rotation.z=c.heading
    update(c.cq,c)
    arm.updateMatrixWorld(true)
    const proxies=new Map(childSolids(J,c).map(a=>[a.id,a]))
    for(const [mesh,id] of components){
      const centre=mesh.getWorldPosition(new T.Vector3())
      near(centre.distanceTo(new T.Vector3().fromArray(proxies.get(id).p)),0,id+' at '+f)
    }
  }
})
