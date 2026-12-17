import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {toolShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {buildWrist,buildBellows,clearanceCrank} from '../simulator/lineage/wrist-clearance.mjs'

const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const {PI,abs,hypot,min}=Math
const near=(a,b,id)=>assert.ok(abs(a-b)<1e-8,id+' '+a+' vs '+b)
const byId=shapes=>Object.fromEntries(shapes.map(s=>[s.id.slice(5),s]))

test('the linked push bar clears the fixed bridge and socket during a full wrist turn',t=>{
  let gap=Infinity
  for(let i=-1800;i<1800;i++){
    const yaw=i*PI/1800, crank=clearanceCrank(yaw)
    near(crank,clearanceCrank(yaw+2*PI),'continuous around zero')
    assert.ok(crank>=0&&crank<=1)
    const all=toolShapes(J,[0,0,0],yaw,0,-11/7,crank,0),s=byId(all)
    for(const body of all) {
      // The circular bearing is bonded to the bridge.
      if(body===s.bridge||body===s.socket||body===s.disc)continue
      for(const fixed of [s.bridge,s.socket]) {
        const d=-obbDepth(fixed,body)
        assert.ok(d>.00099,body.id+' against '+fixed.id+' at '+i/10+'°')
        gap=min(gap,d)
      }
    }
    near(s.lip.p[0],-J.arm.MAG.off*Math.cos(yaw),'cup x')
    near(s.lip.p[1],-J.arm.MAG.off*Math.sin(yaw),'cup y')
  }
  t.diagnostic('3600 yaw angles, minimum clearance '+(1000*gap).toFixed(3)+' mm')
})

test('the folding bar clears the housing and nozzle throughout the quarter turn',t=>{
  // Both faces at a mating joint must touch. Merely excluding interpenetration
  // would accept a disconnected cup neck, bearing, or needle.
  const chain=[
    'cap disc collar head stem bellows lower tip',
    'head cupAnchor cup lip',
    'head cheek pivot heel step crank return crankTip'
  ]
  let gap=Infinity,n=0
  for(const wrist of [-.55,0,.55])for(let tick=0;tick<=180;tick++){
    const f=tick/180
    const all=toolShapes(J,[.2,-.3,.09],wrist,f,1-18*f/7,f,0)
    const s=byId(all)
    for(const path of chain) {
      const p=path.split(' ')
      for(let i=1;i<p.length;i++)near(obbDepth(s[p[i-1]],s[p[i]]),0,p[i])
    }
    for(const name of ['heel','step','crank','return','crankTip']){
      for(const fixed of ['head','cap','collar','disc','cheek','bellows','stem','lower',
        'tip','cupAnchor','cup','lip','bridge','socket']){
        const d=-obbDepth(s[name],s[fixed])
        assert.ok(d>0,name+' through '+fixed+' at '+tick)
        gap=min(gap,d)
      }
    }
    n++
  }
  t.diagnostic(n+' wrist poses, smallest projected running clearance '+(1000*gap).toFixed(3)+' mm')
})

test('the rendered wrist uses the collision dimensions and the original needle trajectory',()=>{
  const g=new T.Group(),material=new T.MeshBasicMaterial()
  const cr=buildWrist(T,g,J,{cl:material,soft:material,steel:material,edgeLines:()=>{}})
  const sleeve=buildBellows(T,g,material)
  const point=new T.Vector3(),inv=new T.Quaternion()
  for(let i=0;i<=15;i++){
    const f=i/15,angle=PI*(f-.5)/3,q=(f-1)*PI/2
    g.rotation.z=angle
    cr.rotation.y=q
    sleeve.scale.z=.012+.035*f
    g.updateMatrixWorld(true)
    const s=byId(toolShapes(J,[0,0,0],angle,f,0,f,0))
    g.traverse(m=>{
      if(!m.isMesh)return
      const box=s[m.name.slice(5)]
      const p=m.geometry.attributes.position
      inv.fromArray(box.r).invert()
      for(let j=0;j<p.count;j++){
        point.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld)
        point.sub(new T.Vector3(...box.p)).applyQuaternion(inv)
        assert.ok(point.toArray().every((v,k)=>abs(v)<=box.half[k]+1e-8),m.name+' escaped collision box')
      }
    })
    const end=g.getObjectByName('tool.crankTip').localToWorld(new T.Vector3(0,0,-J.r2.crank.T/2))
    const {H,L,T:tip}=J.r2.crank
    near(hypot(end.x,end.y),.004+L*Math.cos(q)-tip*Math.sin(q),'needle reach')
    near(end.z,-H-L*Math.sin(q)-tip*Math.cos(q),'needle depth')
    const b=new T.Box3().setFromObject(sleeve)
    near(b.max.z,-.016,'stem')
    near(b.min.z,-.028-.035*f,'lower tube')
  }
})
