import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import T from '../../assets/vendor/three-r147/three.min.js'
import {buildWrist,buildBellows} from './wrist-clearance.mjs'
import {bellProfile,fitWrist} from './bench-wrist.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0000001,`${a} ≠ ${b}`)
const bounds=o=>new T.Box3().setFromObject(o,true)
function fixture(){
  const g=new T.Group(),cup=new T.Group(),low=new T.Group(),cl=new T.MeshStandardMaterial()
  const cylinder=(parent,r1,r2,top,bottom,off=0,open=false)=>{
    const m=new T.Mesh(new T.CylinderGeometry(r1,r2,top-bottom,20,1,open)
      .rotateX(Math.PI/2).translate(off,0,(top+bottom)/2),cl)
    parent.add(m)
    return m
  }
  g.add(cup,low)
  cylinder(low,.0014,.0009,-.038,-.055)
  cylinder(cup,.002,.002,0,-.035,-.028)
  const ring=cylinder(cup,.004,.0075,-.035,-.047,-.028,true)
  const sleeve=buildBellows(T,g,cl)
  buildWrist(T,g,J,{cl,soft:cl,steel:cl,edgeLines(){}})
  const pose=fitWrist(T,{HEAD1:{h:{g}}},J)
  const mesh=name=>g.getObjectByName(name)
  function drive(stroke,compression,extrude){
    cup.scale.z=1+stroke/47
    low.position.z=-.035*extrude
    sleeve.scale.z=.012+.035*extrude
    pose(compression)
    g.updateMatrixWorld(true)
  }
  return {g,ring,mesh,drive}
}
test('Measured vacuum rim, nozzle and deforming skirt stay coincident with their datums',()=>{
  const {ring,mesh,drive}=fixture()
  assert.ok(ring.userData.metrology&&!ring.material.colorWrite&&!ring.material.depthWrite)
  for(const stroke of [-7,0,11,10.61,5,0])for(const compression of [0,.39,.60,.75,0]){
    drive(stroke,compression,0)
    const skirt=bounds(mesh('Vacuum skirt')),contact=bounds(ring)
    near(skirt.min.z,contact.min.z)
    near(skirt.min.z,-.047-stroke/1000)
    near(skirt.max.z,skirt.min.z+(.01021-compression/1000))
    near(skirt.max.x-skirt.min.x,.015)
    near((skirt.max.x+skirt.min.x)/2,-.028)
    near(bounds(mesh('Feed needle')).min.z,-.055)
    const piston=bounds(mesh('Sliding vacuum stem'))
    near(piston.max.z,-.0236)
    assert.ok(piston.min.z<piston.max.z)
    const land=bellProfile(compression).filter(([,z])=>z===0).map(([r])=>r)
    near(Math.max(...land)-Math.min(...land),.74)
  }
})
test('Corrugated boot stays on both ferrules during the plunge and sibling wrists deform independently',()=>{
  const a=fixture(),b=fixture()
  assert.notEqual(a.mesh('Vacuum skirt').geometry,b.mesh('Vacuum skirt').geometry)
  assert.equal(a.mesh('Feed needle').geometry,b.mesh('Feed needle').geometry)
  b.drive(0,0,0)
  for(const plunge of [0,.2,1,.6,0]){
    a.drive(10.61,.39,plunge)
    const boot=bounds(a.mesh('Corrugated shroud'))
    near(boot.max.z,bounds(a.mesh('Feedthroughs')).min.z)
    near(boot.min.z,bounds(a.mesh('Needle chuck')).max.z)
    near(bounds(a.mesh('Feed needle')).min.z,-.055-.035*plunge)
    near(bounds(b.mesh('Vacuum skirt')).max.z,-.047+.01021)
  }
})
