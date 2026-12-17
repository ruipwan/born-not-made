import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import T from '../assets/vendor/three-r147/three.min.js'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {makePaired} from '../simulator/lineage/paired.mjs'
import {flow, gelLevel} from '../simulator/lineage/slices.mjs'

const J = JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json', import.meta.url)))
const {head,tail} = await shellShapes(J)
const {quilt:q} = J
const unpack = name => {
  const bytes = gunzipSync(Buffer.from(q[name],'base64'))
  return Float32Array.from({length:bytes.length/2}, (_,j)=>bytes.readInt16LE(j*2)*q.scale)
}
const outerF = unpack('outer'), innerF = unpack('inner')
const vec = a => new T.Vector3().fromArray(a)
const triangles = ({v,i}) => {
  const pts = Array.from({length:v.length/3},(_,j)=>new T.Vector3().fromArray(v,3*j))
  return Array.from({length:i.length/3},(_,j)=>
    new T.Triangle(pts[i[3*j]],pts[i[3*j+1]],pts[i[3*j+2]]))
}
const hull = triangles(head), aft = triangles(tail)
const bounds = t => new T.Box3().setFromPoints([t.a,t.b,t.c])

test('raw and already unpacked Double Wall surfaces give identical metre-scale colliders',async()=>{
  const unpacked = {quilt:{na:q.na,nv:q.nv,innerF,outerF},hull:J.hull}
  assert.deepEqual(await shellShapes(unpacked),{head,tail})
  assert.ok(hull.length < 32000 && aft.length < 12000)
  for (const shape of [head,tail]) {
    assert.ok(shape.v instanceof Float32Array && shape.i instanceof Uint32Array)
    assert.ok(shape.v.every(Number.isFinite) && shape.i.every(j=>j<shape.v.length/3))
  }
})

test('no degenerate or doubled triangles, one open cuff and three clean boundaries on the cut deck',()=>{
  for (const [shape,tris,loops] of [[head,hull,0],[tail,aft,4]]) {
    const edges = new Set(), {i,v} = shape, width = v.length/3
    for (const t of tris) assert.ok(t.getArea() > 1e-12)
    for (let j=0;j<i.length;j++) {
      const a=i[j], b=i[j%3===2?j-2:j+1]
      assert.ok(!edges.has(a*width+b))
      edges.add(a*width+b)
    }
    // Every exposed half edge must belong to a closed boundary, with
    // no T junction, free endpoint or duplicate outgoing edge.
    const boundary=new Map()
    for (const edge of edges) {
      const a=Math.floor(edge/width),b=edge%width
      if (!edges.has(b*width+a)) {
        assert.ok(!boundary.has(a))
        boundary.set(a,b)
      }
    }
    let count=0
    while(boundary.size){
      const start=boundary.keys().next().value
      let p=start
      do {
        assert.ok(boundary.has(p))
        const next=boundary.get(p)
        boundary.delete(p)
        p=next
      }while(p!==start)
      count++
    }
    assert.equal(count,loops)
  }
  // Sweep the free central aperture through the docking ring and oblique
  // front lip. A filled cap or a convex hull would obstruct this ray.
  const axis = new T.Ray(vec([.010,0,.215]),vec([1,0,0])), hit=new T.Vector3()
  for (const t of [...hull,...aft])
    assert.equal(axis.intersectTriangle(t.a,t.b,t.c,false,hit),null)
  const floorRay = new T.Ray(vec([.178,0,.08]),vec([0,0,-1]))
  const floor = hull.filter(t=>floorRay.intersectTriangle(t.a,t.b,t.c,false,hit) && Math.abs(hit.z)<1e-6)
  assert.ok(floor.length)
})

const cell=.010
const key = (x,y,z)=>x+512*y+512*512*z
function binsFor(tris,tolerance) {
  const bins = new Map()
  for (const t of tris) {
    const box = bounds(t).expandByScalar(tolerance)
    const a=box.min.divideScalar(cell).floor(), b=box.max.divideScalar(cell).floor()
    for (let x=a.x;x<=b.x;x++) for (let y=a.y;y<=b.y;y++) for (let z=a.z;z<=b.z;z++) {
      const id=key(x,y,z)
      if (!bins.has(id)) bins.set(id,[])
      bins.get(id).push(t)
    }
  }
  return bins
}

test('non-adjacent quilt strips do not cross at the two recessed corners',()=>{
  const ray = new T.Ray(), hit = new T.Vector3(), normal = new T.Vector3()
  function crosses(a,b,tri) {
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    if (Math.abs(tri.getNormal(normal).dot(ray.direction))<1e-10) return false
    return ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit) &&
      hit.distanceToSquared(a)<=b.distanceToSquared(a)
  }
  const pierces = (s,t)=>crosses(s.a,s.b,t)||crosses(s.b,s.c,t)||crosses(s.c,s.a,t)
  const boxes = new Map(hull.map(t=>[t,bounds(t)]))
  for (const list of binsFor(hull,0).values()) {
    for (let i=0;i<list.length;i++) for (let j=0;j<i;j++) {
      const s=list[i], t=list[j]
      if (!boxes.get(s).intersectsBox(boxes.get(t))) continue
      const points=[s.a,s.b,s.c]
      if (points.includes(t.a)||points.includes(t.b)||points.includes(t.c)) continue
      if (pierces(s,t)||pierces(t,s)) assert.fail('Intersecting quilt strips near '+s.a.toArray())
    }
  }
})

// Use triangle distances, including the interiors of long faces. Query
// all original samples in bins padded by the allowed error.
function distanceTo(tris, tolerance) {
  const bins = binsFor(tris,tolerance), nearest = new T.Vector3()
  return points=>{
    const p = new T.Vector3(), idx = new T.Vector3()
    let worst=0
    for (let j=0;j<points.length;j+=3) {
      p.fromArray(points,j)
      idx.copy(p).divideScalar(cell).floor()
      let d=Infinity
      for (const t of bins.get(key(idx.x,idx.y,idx.z))??[]) {
        d=Math.min(d,p.distanceToSquared(t.closestPointToPoint(p,nearest)))
        if (d===0) break
      }
      worst=Math.max(worst,d)
    }
    return Math.sqrt(worst)
  }
}
test('the displayed skin, sill, keel and deck stay near their collision surfaces', t=>{
  const front=distanceTo(hull,.004), rear=distanceTo(aft,.001)
  const errors=[front(outerF),front(innerF),rear(driveSlot(J.hull.tail).v),rear(driveSlot(J.hull.floor_mesh).v)]
  t.diagnostic('Worst source vertex to triangle distance (mm), outer / inner / tail / deck = '+
    errors.map(x=>(x*1000).toFixed(3)).join(' / '))
  assert.ok(errors.every((x,j)=>x<[.0036,.0029,.0007,1e-7][j]))
})

// Bound every point of a straight sweep by triangle-box separation.
function gap(tris,box) {
  let g=Infinity
  for (const tri of tris) {
    const b=bounds(tri), delta=b.min.clone().sub(box.max).max(box.min.clone().sub(b.max))
    g=Math.min(g,delta.max(new T.Vector3()).length())
  }
  return g
}

const D = JSON.parse(readFileSync(new URL('../simulator/tailcopy/tailcopy.json', import.meta.url)))
const A = makePaired(J,D), B=A.mate
for (const [key,step,job,size] of [
  ['link','liftLinkage',A.jobs.Linkage,A.layout.size],
  ['yoke','liftYoke',B.job,B.yoke.size]
]) test(key+' clears its own gel chamber throughout printing, lift and withdrawal', t=>{
  const stage = A.stages.find(s=>s.key===step)
  function boxAt(f,frame) {
    const state=A.plan(stage,f)
    const [x,y,h]=(key==='link'?state:state.mate)[frame]
    const p=vec(state.physics[key].p)
    if (key==='link') p.add(vec([...A.layout.c,0]))
    p.sub(vec([x,y,0])).applyAxisAngle(vec([0,0,1]),-h)
    return new T.Box3().setFromCenterAndSize(p,vec(size))
  }
  // The complete bead, including its radius and layer height, must fit
  // in the box. Convexity also covers the interior of every stroke.
  const radius = vec([flow.width/2,flow.width/2,flow.height/2])
  const wet = boxAt(0,'head')
  assert.ok(wet.max.z<gelLevel)
  wet.min.add(radius)
  wet.max.sub(radius)
  wet.expandByScalar(1e-8)
  for (const {a,b,wet:on} of job.moves) if (on)
    assert.ok(wet.containsPoint(vec(a)) && wet.containsPoint(vec(b)))
  // At .54 the ascent is complete. At .77 the payload and tail have
  // withdrawn together, still at constant height and heading.
  const up=boxAt(0,'head').union(boxAt(.54,'head'))
  const carry=boxAt(0,'red').union(boxAt(.54,'red')).union(boxAt(.77,'red'))
  const back=boxAt(.54,'head').union(boxAt(.77,'head'))
  const gaps=[gap(hull,up),gap(aft,carry),gap(hull,back)]
  t.diagnostic('Conservative minimum clearance (mm), head lift / tail / head withdrawal = '+
    gaps.map(x=>(x*1000).toFixed(3)).join(' / '))
  assert.ok(gaps.every((g,j)=>g>[.009,.091,.011][j]))
})
