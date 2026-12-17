import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {buildSharedShell,sharedShellShape,cutX} from '../simulator/lineage/twins-shell.mjs'

const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const make=()=>buildSharedShell(T,new T.Group(),J,{clayMat:()=>new T.MeshStandardMaterial(),clip:[]})
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const same=(a,b)=>assert.ok(bytes(a).equals(bytes(b)))
const rest=sharedShellShape(J)

test('both moving lips remain capped, clear of the glass and within the cuff',()=>{
  for(const gate of [.002,.4,.83,1]){
    const {v,i,uv}=sharedShellShape(J,gate),n=v.length/3,edges=new Set()
    assert.equal(uv.length,2*n)
    for(let k=0;k<i.length;k++){
      const a=i[k],b=i[k%3===2?k-2:k+1]
      if(!edges.delete(b*n+a)){
        assert.ok(!edges.has(a*n+b))
        edges.add(a*n+b)
      }
      if(k%3)continue
      const A=a*3,B=b*3,C=i[k+2]*3
      const x=v[B]-v[A],y=v[B+1]-v[A+1],z=v[B+2]-v[A+2]
      const u=v[C]-v[A],w=v[C+1]-v[A+1],r=v[C+2]-v[A+2]
      assert.ok(Math.hypot(y*r-z*w,z*u-x*r,x*w-y*u)>1e-12)
      assert.ok(v[A+2]>=J.tank.zf-1e-8)
      assert.ok(v[A]<=.48-cutX(v[A+2])+1e-7)
      if(Math.abs(v[A+1])<=.1114&&v[A+2]<=J.hull.dock[29])
        assert.ok(v[A]<=Math.fround(.48-J.hull.dock[0]))
    }
    assert.equal(edges.size,0)
  }
})

test('open lips and arch clear the rolling chassis and bowed arm down to the glass',()=>{
  const shape=sharedShellShape(J,1),{v,i}=shape
  assert.deepEqual(shape.loop,rest.loop)
  // Conservative boxes covering the exit path. A triangle must lie
  // entirely outside at least one face of each swept box.
  for(let k=0;k<i.length;k+=3){
    const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3
    if(Math.max(v[a],v[b],v[c])<.38)continue
    const lo=Math.min(v[a+1],v[b+1],v[c+1]),hi=Math.max(v[a+1],v[b+1],v[c+1])
    const z=Math.min(v[a+2],v[b+2],v[c+2])
    assert.ok(z>.16||lo>.103||hi<-.103)
    assert.ok(z>.322||lo>.03||hi<-.03)
  }
  same(v,sharedShellShape(J,1.5).v)
})

test('live opening reuses its geometry, agrees with collision samples and closes exactly',()=>{
  const chamber=make(),{shape,outer,inner,rim,top,open}=chamber
  const geos=[outer,inner,rim].map(m=>m.geometry)
  const closed=shape.v,surface=top.geometry.attributes.position.array.slice()
  let cache,clear=0
  for(let k=1;k<=20;k++){
    open(k/20)
    if(k===1)cache=shape.v
    assert.equal(cache,shape.v)
    let gap=Infinity
    const d=shape.v.length/2
    for(let p=0;p<d;p+=3){
      const {v}=shape
      if(v[p]<.38||v[p+2]>.1063||Math.abs(v[p+1])>.11139)continue
      gap=Math.min(gap,Math.abs(v[p+1]))
      assert.ok(v[p+d]>.386&&v[p]-v[p+d]>.00599)
      assert.equal(v[p+1],v[p+d+1])
      assert.equal(v[p+2],v[p+d+2])
    }
    assert.ok(gap>clear&&gap-clear<.009)
    clear=gap
  }
  assert.ok(clear>.103)
  for(const gate of [.7,0,.3,1,-.5]){
    open(gate)
    const sample=sharedShellShape(J,gate)
    same(shape.v,sample.v)
    same(shape.i,sample.i)
    same(shape.uv,sample.uv)
    same(top.geometry.attributes.position.array,surface)
    let cursor=0
    for(const geo of geos){
      assert.equal(geo.attributes.position.array,shape.v)
      same(geo.index.array,sample.i.subarray(cursor,cursor+geo.index.count))
      cursor+=geo.index.count
      const reference=geo.clone()
      reference.computeVertexNormals()
      same(geo.attributes.normal.array,reference.attributes.normal.array)
      reference.dispose()
    }
    assert.equal(cursor,shape.i.length-shape.seal)
    assert.equal(shape.v,gate>0?cache:closed)
  }
  same(shape.v,rest.v)
  same(shape.i,rest.i)
})
