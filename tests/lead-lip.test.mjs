import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {liftLead} from '../simulator/lineage/lead-lip.mjs'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {childSolids,parentSolids} from '../simulator/lineage/paired.mjs'
import {equipmentSolids} from '../simulator/lineage/fixtures.mjs'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'

const read=n=>JSON.parse(readFileSync(new URL('../simulator/'+n,import.meta.url)))
const J=sharedPorts(read('doublewall/quilt.json')),D=read('tailcopy/tailcopy.json')
const program=makeTwins(J,D),start=program.plan(program.stages[0],0)
const stock=childSolids(J,start),shell=sharedShellShape(J),rest=shell.v
const up=liftLead(new Float32Array(rest.length),rest,1)
const hit=checkMesh([shell])
const local=(body,axis)=>new T.Vector3(...axis)
  .applyQuaternion(new T.Quaternion(...body.r).invert()).toArray()
const extent=(body,axis)=>local(body,axis).reduce((sum,v,i)=>sum+Math.abs(v)*body.half[i],0)

test('the moving lower wall keeps the heel on glass, the crown unchanged and the rear arm clear',()=>{
  const V=up.slice()
  for(const f of [.73,.04,.5,1,0]){
    liftLead(V,rest,f)
    let floor=Infinity
    for(let i=0;i<V.length;i+=3){
      assert.equal(V[i],rest[i])
      assert.equal(V[i+1],rest[i+1])
      const z=V[i+2],base=rest[i+2]
      floor=Math.min(floor,z)
      assert.ok(z>=base&&z<=base+.160001)
      assert.ok(Math.abs(z-base-f*(up[i+2]-base))<1e-7)
      if(base>=.270||rest[i]<=.155)assert.equal(z,base)
    }
    assert.ok(Math.abs(floor-J.tank.zf)<1e-7)
  }
  assert.deepEqual(V,rest)
  // A's tail, dock magnets and home arm never enter a moving triangle.
  let first=Infinity
  const p=new T.Vector3(),u=p.clone(),v=p.clone(),n=p.clone()
  function area(points,a,b,c){
    p.fromArray(points,a)
    return u.fromArray(points,b).sub(p).cross(v.fromArray(points,c).sub(p))
  }
  for(let i=0;i<shell.t.length;i+=3){
    const a=3*shell.t[i],b=3*shell.t[i+1],c=3*shell.t[i+2]
    if(up[a+2]===rest[a+2]&&up[b+2]===rest[b+2]&&up[c+2]===rest[c+2])continue
    first=Math.min(first,rest[a],rest[b],rest[c])
    // Only Z changes. The triangle's oriented area vector is therefore
    // affine in f, so positive alignment at both ends rules out a flip.
    n.copy(area(rest,a,b,c))
    assert.ok(n.dot(area(up,a,b,c))>0)
  }
  for(const {v} of [driveSlot(J.hull.tail),driveSlot(J.hull.floor_mesh),...rimSurfaces(J)])
    for(let i=0;i<v.length;i+=3)assert.ok(v[i]<first)
  for(const b of [...parentSolids(J,start),...equipmentSolids(J)]){
    assert.ok(b.p[0]+extent(b,[1,0,0])<first,b.id)
    assert.ok(!hit(b),b.id)
  }
})

test('the lifted lip slides over every supplied part and lowers around the complete set',t=>{
  const raised=checkMesh([{v:up,t:shell.t}])
  assert.ok(stock.some(b=>b.id==='base.bearing'))
  for(const name of ['tool','right','left'])assert.ok(stock.some(b=>b.id.startsWith(name+'.')))
  let xmax=-Infinity
  for(let i=0;i<up.length;i+=3)xmax=Math.max(xmax,up[i])
  for(const b of stock){
    const [x,y,z]=b.p
    // The entire lift happens before the closest hardware enters the
    // moving head's X bounds. The last 520 mm use the fully lifted mesh.
    assert.ok(x+.520-extent(b,[1,0,0])>xmax,b.id)
    const sweep={...b,p:[x,y,z],half:b.half.map(v=>v+.0015)}
    for(let mm=0;mm<=520;mm++){
      sweep.p[0]=x+mm*.001
      // Half a step of extra extent covers the interval on either side.
      assert.ok(!raised(sweep),b.id+' at '+mm+' mm before docking')
    }
    // Every point on every triangle travels only vertically, by 0–160 mm.
    // The original mesh must miss the entire reverse sweep of each box.
    const axis=local(b,[0,0,1])
    const lowering={...b,p:[x,y,z-.080],half:b.half.map((v,i)=>v+.0015+.080*Math.abs(axis[i]))}
    assert.ok(!hit(lowering),b.id+' during descent')
  }
  t.diagnostic(stock.length+' stock boxes, 521 positions and a continuous vertical sweep')
})
