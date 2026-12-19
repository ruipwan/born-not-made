import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../../assets/vendor/three-r147/three.min.js'
import {bayPose,headBay} from './head-bay.mjs'
import {fixedShape,widthAt} from './fixed-shell.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const group=new T.Group(),cell=headBay(T,J,group)
const sheet=cell.membrane.children[0].geometry,point=sheet.getAttribute('position')
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)

test('One tool follows both film faces over every pass and lifts before the carrier starts',()=>{
  const p=new T.Vector3()
  let count=0
  for(let i=0;i<=540;i++){
    const t=.86*i/540
    const s=cell.pose(t)
    assert.ok(s.w<=J.arm.L1+J.arm.L2)
    cell.tool.getWorldPosition(p)
    near(p.distanceTo(new T.Vector3(...s.tip)),0)
    for(const o of [cell.carrier,cell.membrane])near(o.position.x,s.dx)
    if(t<=.74)near(s.dx,0)
    else assert.ok(p.z>.12)
    if(t<=.68)assert.ok(p.z<.0805)
    assert.ok(sheet.drawRange.count>=count)
    count=sheet.drawRange.count
    near(count,cell.membrane.children[1].geometry.drawRange.count)
  }
  near(count,sheet.index.count)
  near(bayPose(.86).dx,.98)
  near(bayPose(.86).inflate,0)
  const passes=new Set()
  for(let i=0;i<1000;i++){
    const s=cell.pose(.68*i/1000)
    if(s.u<.05||s.u>.95||passes.has(s.i))continue
    const idx=sheet.index.array.subarray(sheet.drawRange.count-36,sheet.drawRange.count)
    const d=Math.min(...Array.from(idx,j=>Math.hypot(point.getX(j)-s.tip[0],point.getY(j)-s.tip[1],point.getZ(j)-s.tip[2])))
    assert.ok(d<.002,'course ends outside the slit die at pass '+s.i)
    passes.add(s.i)
  }
  assert.equal(passes.size,54)
})

test('The two faces and flanges close a pleated cavity without duplicate or open edges',()=>{
  cell.pose(.68)
  const edges=new Set(),n=point.count
  for(const k of [0,1,3]){
    const idx=cell.membrane.children[k].geometry.index.array
    for(let j=0;j<idx.length;j++){
      const a=idx[j],b=idx[j%3===2?j-2:j+1]
      const key=a*n+b
      assert.ok(!edges.has(key))
      edges.add(key)
    }
  }
  for(const key of edges)assert.ok(edges.has(key%n*n+Math.floor(key/n)))
  for(const tube of cell.membrane.children.slice(4)){
    assert.equal(tube.geometry.drawRange.count,tube.geometry.index.count)
    assert.ok(tube.geometry.attributes.position.array.every(Number.isFinite))
  }
  const carrier=new T.Box3().setFromObject(cell.carrier)
  const packet=new T.Box3().setFromObject(cell.membrane)
  near(carrier.min.z,J.tank.zf)
  near(carrier.max.z,packet.min.z)
  assert.ok(packet.max.z<.0805)
  assert.ok(Math.max(-carrier.min.y,carrier.max.y)<widthAt(J.tank.zf)-.008)
})

test('Deployment remains seated and clear of the cassette, with distinct skins throughout',()=>{
  const n=point.count/2
  for(let i=0;i<=24;i++){
    const s=cell.pose(.86+.14*i/24)
    let lowest=1,overTray=1,gap=1
    for(let j=0;j<point.count;j++){
      const x=point.getX(j),y=point.getY(j),z=point.getZ(j)
      lowest=Math.min(lowest,z)
      if(x>=.063&&x<=.337&&Math.abs(y)<=.125)overTray=Math.min(overTray,z)
      if(j<n)gap=Math.min(gap,Math.hypot(y-point.getY(j+n),z-point.getZ(j+n)))
    }
    assert.ok(lowest>=J.tank.zf-1e-7)
    if(s.inflate<.8)near(lowest,-.00935)
    assert.ok(overTray>=-.009351)
    assert.ok(gap>.00309)
    near(cell.membrane.position.x,.98)
  }
  cell.pose(1)
  const p=fixedShape(J),every=point.count/2/385
  for(let k=0;k<every;k++){
    const c=k*p.sectionSize
    for(const [i,j] of [[0,0],[384,p.sectionSize-1],[192,(p.sectionSize-1)/2]]){
      const a=i*every+k
      near(point.getX(a),p.v[3*(c+j)])
      near(point.getY(a),p.v[3*(c+j)+1])
      near(point.getZ(a),p.v[3*(c+j)+2])
    }
  }
})
