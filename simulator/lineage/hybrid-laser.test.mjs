import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {gaugePath,makeLaserCell} from './hybrid-laser.mjs'

test('Both meanders stay inside the 27.85 × 14 mm foil and reach opposite exposed pads',()=>{
  for(const site of ['bend','edge']){
    const path=gaugePath(site),sign=site==='bend'?1:-1
    for(const [x,y] of path){
      assert.ok(Math.abs(x)+.235<27.85/2 && Math.abs(y)+.235<14/2)
    }
    assert.ok(path[0][1]*sign<0 && path.at(-1)[1]*sign>0)
    for(const [x,y] of [path[0],path.at(-1)]){
      assert.ok(x>9.9 && Math.abs(x-11.55)<1.25 && Math.abs(Math.abs(y)-4.55)<1.4)
    }
  }
})

test('Patterning, cover and two-pin contact remain ordered after arbitrary seeks',()=>{
  const cell=makeLaserCell(T)
  for(const site of ['bend','edge']){
    const snapshot=cell.pose(.41,site,1.8)
    for(const f of [.41,1,.5,.987,.723,.91,.08,0,.97,.51,.02,.83]){
      const state=cell.pose(f,site,.7)
      assert.ok(state.progress===1 || state.laminated===0)
      assert.ok(!state.contact || state.laminated===1)
      assert.equal(state.contact,f>=.984)
      cell.scene.updateMatrixWorld()
      cell.scene.traverseVisible(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
    }
    assert.deepEqual(cell.pose(.41,site,1.8),snapshot)
    for(const aspect of [.65,1,1.8,2.7]){
      for(const f of [0,.2,.4,.6,.8,1]){
        cell.pose(f,site,aspect)
        cell.camera.updateMatrixWorld()
        for(const x of [-13.925,13.925])for(const y of [-7,7]){
          const p=new T.Vector3(x,y,.22).project(cell.camera)
          assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1)
        }
      }
    }
  }
})

test('The objective and the material front follow the same arc length without an emissive beam',()=>{
  const c=makeLaserCell(T),head=c.scene.getObjectByName('Objective')
  for(const site of ['edge','bend']){
    const path=gaugePath(site)
    let distance=0
    const lengths=path.map(([x,y],i)=>{
      if(i)distance+=Math.hypot(x-path[i-1][0],y-path[i-1][1])
      return distance
    })
    for(let i=0;i<path.length;i++){
      const {focus}=c.pose(.08+.55*lengths[i]/distance,site)
      assert.ok(Math.hypot(focus[0]-path[i][0],focus[1]-path[i][1])<1e-8)
      assert.equal(head.position.x,focus[0])
      assert.equal(head.position.y,focus[1])
      assert.ok(head.position.z>.355)
    }
    c.scene.traverse(n=>{
      assert.ok(!n.isPointLight)
      if(n.isMesh)assert.notEqual(n.material.blending,T.AdditiveBlending)
    })
  }
})

test('The cover unrolls without stretching or entering the foil, leaving both pads clear',()=>{
  const c=makeLaserCell(T),web=c.scene.getObjectByName('Silicone cover')
  const a=new T.Vector3(),b=new T.Vector3()
  for(const f of [.698,.72,.74,.76,.79,.802,.83,.88,.907,.921,.96,1,.77]){
    c.pose(f)
    const pos=web.geometry.attributes.position
    let length=0
    a.fromBufferAttribute(pos,0)
    for(let i=2;i<pos.count;i+=2){
      b.fromBufferAttribute(pos,i)
      length+=a.distanceTo(b)
      assert.ok(b.z>=.22+.015+.115/2-1e-6)
      a.copy(b)
    }
    assert.ok(Math.abs(length-23.7)<.001)
    if(f>=.92){
      assert.ok(Math.abs(a.x-9.9)<1e-6)
      for(const s of [-1,1]){
        const terminal=c.scene.getObjectByName('Terminal '+s)
        assert.ok(new T.Box3().setFromObject(terminal).min.x>a.x)
      }
    }
  }
})

test('Sleeves compress after touchdown while the contact tips stay on the terminals',()=>{
  const c=makeLaserCell(T),carrier=c.scene.getObjectByName('Two-wire test fixture')
  let height=Infinity
  for(const f of [.963,.98,.984,.988,.992,.998,1]){
    const {contact}=c.pose(f)
    c.scene.updateMatrixWorld(true)
    assert.ok(carrier.position.z<=height)
    height=carrier.position.z
    for(const side of [-1,1]){
      const pad=new T.Box3().setFromObject(c.scene.getObjectByName('Terminal '+side))
      const tip=new T.Box3().setFromObject(c.scene.getObjectByName('Spring contact '+side))
      assert.ok(tip.min.x>pad.min.x&&tip.max.x<pad.max.x)
      assert.ok(tip.min.y>pad.min.y&&tip.max.y<pad.max.y)
      assert.ok(contact?Math.abs(tip.min.z-pad.max.z)<1e-6:tip.min.z>pad.max.z)
    }
  }
  assert.ok(Math.abs(height-(.355-.36))<1e-6)
})
