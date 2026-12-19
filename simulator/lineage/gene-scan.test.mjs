import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../../assets/vendor/three-r147/three.min.js'
import {scanMotion,scanEnd,buildScanner} from './gene-scan.mjs'
import {sharedPorts} from './twin-ports.mjs'
import {makeTwins} from './twins.mjs'
import {followGenerations} from './succession.mjs'
import {installSolo} from './solo.mjs'
import {parentSolids,childSolids} from './paired.mjs'
import {obbDepth} from './arm-shapes.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const J=sharedPorts({...JSON.parse(read('../doublewall/quilt.json')),fixedPort:true})
const D=JSON.parse(read('../tailcopy/tailcopy.json'))
const program=installSolo(followGenerations(makeTwins(J,D,JSON.parse(read('./physics/shared.json'))),J,D,
  read('../tailcopy/tailcopy_print.gcode').split('\n'),read('../doublewall/quilt_print.gcode').split('\n')),J,D)
const stages=[...program.stages,...program.successions]
const stage=key=>stages.find(s=>s.key===key)
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' versus '+b)
const same=(p,q)=>p.forEach((x,i)=>near(x,q[i]))

test('IK starts and ends at the docked parent, with a constant 35 mm optical gap during acquisition',()=>{
  const idle=program.sample(stage('head_clear'),1)
  for(const f of [0,1]){
    const {arm}=scanMotion(f,'edge')
    same(arm.q,idle.q)
    for(const k of ['crank','grip','wrist','ext'])near(arm[k],idle[k])
  }
  for(let i=0;i<=800;i++){
    const s=scanMotion(i/800,'edge')
    const {q:[yaw,shoulder,elbow],wrist,error}=s.arm
    assert.ok(error<1e-9)
    near(yaw+wrist,0)
    assert.ok(shoulder>0&&shoulder<Math.PI/2&&elbow>0&&elbow<Math.PI/2)
    if(s.scanning){
      near(s.gapMm,35)
      assert.ok(s.target[0]>=.041-1e-8&&s.target[0]<=.072+1e-8)
      near(s.target[1],s.datum[1])
    }
  }
})

test('A single sweep crosses the same origin, detects both pads and never infers a blocked reading',()=>{
  for(let i=0;i<=240;i++){
    const f=i/240
    const a=scanMotion(f,'edge'),b=scanMotion(f,'bend'),c=scanMotion(f,'edge',true)
    assert.deepEqual(a.arm,b.arm)
    assert.deepEqual(a.arm,c.arm)
    assert.equal(c.readMm,null)
    assert.equal(c.count,0)
    for(const s of [a,b]) {
      if(!s.registered||s.count<2)assert.equal(s.readMm,null)
      if(s.readMm!==null){
        near(s.readMm,1000*(s.pads[0][0]-s.marks[0][0]))
        near(s.pads[1][0],s.pads[0][0])
        assert.ok(s.registered&&s.complete)
      }
    }
  }
  assert.equal(scanMotion(.5,'edge').readMm,null)
  assert.equal(scanMotion(.5,'bend').readMm,2.55)
  for(const f of [1,scanEnd,.79]){
    assert.equal(scanMotion(f,'edge').readMm,22.52)
    assert.equal(scanMotion(f,'bend').readMm,2.55)
  }
})

test('Rendered pads, witnesses, lens, shadow guard and line light follow the physical readout',()=>{
  const arm=new T.Group(),toolG=new T.Group()
  arm.add(toolG)
  const kit=buildScanner(T,{R3:{arm},PARTS:{toolG}},J)
  for(const site of ['edge','bend'])for(const f of [.57,.12,.74,1,.42])for(const blocked of [false,true]){
    const s=scanMotion(f,site,blocked)
    kit.pose(s,site)
    toolG.position.fromArray(s.tip);toolG.position.z+=J.arm.tools.cup
    toolG.rotation.z=s.arm.q[0]+s.arm.wrist
    arm.updateMatrixWorld(true)
    same(kit.reader.getWorldPosition(new T.Vector3()).toArray(),s.eye)
    const stripe=kit.skin.getObjectByName('Inspection light')
    assert.equal(stripe.visible,s.scanning&&!blocked)
    assert.equal(kit.reader.getObjectByName('Reader guard').visible,blocked)
    if(stripe.visible)same(stripe.getWorldPosition(new T.Vector3()).toArray().slice(0,2),s.target)
    const centres=kit.skin.getObjectByName('Tail film · contact')
    const box=new T.Box3().setFromObject(centres)
    near(box.getCenter(new T.Vector3()).x,s.pads[0][0])
    near(box.min.y,s.pads[0][1]-.0014)
    near(box.max.y,s.pads[1][1]+.0014)
    const pad=kit.skin.getObjectByName('Sensing film')
    const flex=pad.getObjectByName('Four-terminal flex · 35 × 14')
    near(flex.localToWorld(new T.Vector3(-15.125,0,0)).x,s.pads[0][0])
  }
})

test('Mounted imager and projecting tail strip clear the arm and child during pickup, scan and transfer',()=>{
  const parked=program.sample(stage('head_clear'),1)
  for(const key of ['scan','insertRight','seatLinkage','insertLeft','seatYoke','toRight','fromRight']){
    for(let i=0;i<=100;i++){
      const s=key==='scan'?{...parked,...scanMotion(i/100,'bend').arm}:program.sample(stage(key),i/100)
      const arm=parentSolids(J,s)
      const head=arm.find(m=>m.id==='tool.head')
      const [x,y,z]=head.p,hd=s.red[2]+s.q[0]+s.wrist,a=Math.cos(hd),b=Math.sin(hd)
      const optic={id:'lens',half:[.0055,.0046,.013],p:[x-.028*a+.013*b,y-.028*b-.013*a,z-.0285],r:head.r}
      const [X,Y,A]=s.red,c=Math.cos(A),d=Math.sin(A)
      const film={id:'film',half:[.0595,.0095,.0037],
        p:[X+.0465*c+.147*d,Y+.0465*d-.147*c,.094],r:[0,0,Math.sin(A/2),Math.cos(A/2)]}
      for(const m of [...arm,...childSolids(J,s)])for(const fixture of [optic,film]){
        assert.ok(obbDepth(fixture,m)<1e-7,[key,i,fixture.id,m.id].join(' '))
      }
    }
  }
})
