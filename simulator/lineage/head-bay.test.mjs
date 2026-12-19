import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../../assets/vendor/three-r147/three.min.js'
import {bayPose,headBay} from './head-bay.mjs'
import {fixedShape,widthAt,portX} from './fixed-shell.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const group=new T.Group(),cell=headBay(T,J,group)
const sheet=cell.membrane.children[0].geometry,point=sheet.getAttribute('position')
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b)

test('One tool follows both film faces over every pass and lifts before the pneumatic feed starts',()=>{
  const p=new T.Vector3()
  let count=0
  for(let i=0;i<=540;i++){
    const t=.86*i/540
    const s=cell.pose(t)
    assert.ok(s.w<=J.arm.L1+J.arm.L2)
    cell.tool.getWorldPosition(p)
    near(p.distanceTo(new T.Vector3(...s.tip)),0)
    near(cell.membrane.position.x,s.dx)
    near(s.feed,s.dx)
    if(t<=.74)near(s.dx,0)
    else assert.ok(p.z>.12)
    if(t<=.68)assert.ok(p.z<.0805)
    assert.ok(sheet.drawRange.count>=count)
    count=sheet.drawRange.count
    near(count,cell.membrane.children[1].geometry.drawRange.count)
  }
  near(count,sheet.index.count)
  near(bayPose(.86).dx,.98)
  near(bayPose(.74).inflate,0)
  assert.ok(bayPose(.86).inflate>0 && bayPose(.86).inflate<1)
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
  assert.equal(cell.carrier,undefined)
  assert.equal(group.getObjectByName('Sliding release cassette'),undefined)
  const packet=new T.Box3().setFromObject(cell.membrane)
  near(packet.min.z,J.tank.zf)
  assert.ok(packet.max.z<.0805)
  assert.ok(Math.max(-packet.min.y,packet.max.y)<widthAt(J.tank.zf)-.008)
})


test('The two contacts push from behind in four pulses, then retract independently of the film',()=>{
  const contacts=cell.feed.children.filter(o=>o.name==='Compliant contact')
  assert.equal(contacts.length,2)
  assert.ok(contacts[0].position.y*contacts[1].position.y<0)
  let last=0,previousSpeed=0,rising=false,peaks=0
  for(let j=0;j<=60;j++){
    const phase=cell.pose(.74+j*.002),d=phase.dx
    const speed=d-last
    assert.ok(speed>=0)
    if(!rising&&speed>previousSpeed)rising=true
    if(rising&&speed<previousSpeed){peaks++;rising=false}
    last=d
    previousSpeed=speed
    for(const toe of contacts){
      const front=new T.Box3().setFromObject(toe).max.x
      near(front,point.getX(0)+cell.membrane.position.x)
    }
    // No moving support underneath the work. The sleeves touch only its rear plane.
    const box=new T.Box3().setFromObject(cell.feed)
    assert.ok(box.max.x<=point.getX(0)+d+1e-7)
    near(box.min.z,J.tank.zf)
  }
  assert.equal(peaks,4)
  const end=cell.pose(.91)
  near(end.dx,.98)
  near(end.feed,0)
  for(const toe of contacts)near(toe.position.x,.094)
})

test('Leading edge inflates first while both skins clear the fixed aperture and stay supported',()=>{
  const n=point.count/2,stride=109
  const highest=c=>{
    let z=-Infinity
    for(let j=c;j<n;j+=stride)z=Math.max(z,point.getZ(j))
    return z
  }
  cell.pose(.74)
  const initial=highest(0)
  for(let i=0;i<=52;i++){
    const s=cell.pose(.74+.26*i/52)
    const minima=new Float64Array(stride).fill(Infinity)
    let gap=Infinity
    for(let j=0;j<point.count;j++){
      const x=point.getX(j)+s.dx,y=point.getY(j),z=point.getZ(j)
      minima[j%stride]=Math.min(minima[j%stride],z)
      if(x<.48-portX(z))assert.ok(Math.abs(y)<widthAt(z)-.008)
      if(j<n)gap=Math.min(gap,Math.hypot(y-point.getY(j+n),z-point.getZ(j+n)))
    }
    for(const low of minima)near(low,J.tank.zf)
    assert.ok(gap>.00309)
    if(i>=24)near(cell.membrane.position.x,.98)
  }
  cell.pose(.86)
  near(highest(0),initial)
  assert.ok(highest(stride-1)>highest(54)+.05&&highest(54)>initial+.01)
  // Scrubbing back from the fully open state must produce the same shape.
  const sample=new Float32Array(point.array)
  cell.pose(1)
  cell.pose(.86)
  assert.deepEqual(point.array,sample)
})

test('The two unfolded faces register at all 109 sections with the stationary head',()=>{
  cell.pose(1)
  const p=fixedShape(J),n=point.count/2,spa=p.v.length/6,columns=spa/p.sectionSize
  const rows=n/columns
  assert.equal(columns,109)
  assert.ok(Number.isInteger(rows)&&(rows-1)%2===0)
  for(let side=0;side<2;side++)for(let k=0;k<columns;k++){
    const c=side*spa+k*p.sectionSize
    for(const [i,j] of [[0,0],[rows-1,p.sectionSize-1],[(rows-1)/2,(p.sectionSize-1)/2]]){
      const a=side*n+i*columns+k
      near(point.getX(a),p.v[3*(c+j)])
      near(point.getY(a),p.v[3*(c+j)+1])
      near(point.getZ(a),p.v[3*(c+j)+2])
    }
  }
})
