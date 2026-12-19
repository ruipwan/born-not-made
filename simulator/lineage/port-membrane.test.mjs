import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixedShape,portX,portSlope} from './fixed-shell.mjs'
import {sectionRings} from './shell-layers.mjs'
import {dock} from './port-keel.mjs'

const shape=fixedShape({tank:{zf:dock.deck}})
const {webs}=shape
const dist=(v,a,b)=>Math.hypot(...[0,1,2].map(k=>v[3*a+k]-v[3*b+k]))

test('The untrimmed aperture closes directly across the two sheets, sharing every edge',()=>{
  const {v,i,sectionSize:m,outer,seal}=shape,n=v.length/6
  assert.equal(n,m*109)
  const ends=i.subarray(2*outer,i.length-seal)
  assert.equal(ends.length,2*(m-1)*6)
  for(const a of ends)assert.ok(a%n<m||a%n>=n-m)
  for(let j=0;j<m;j++){
    for(const k of [j,n-m+j]){
      const [x,y,z]=v.subarray(3*k,3*k+3)
      assert.equal(v[3*(n+k)],x)
      assert.ok(Math.abs(dist(v,k,n+k)-.008)<1e-7)
      assert.ok(Math.abs((k<m?x:.48-x)-portX(z===Math.fround(dock.deck)?dock.deck:z))<1e-7)
      if(z<.10)assert.ok(Math.abs(y)>.146)
    }
  }
  // Verify opposite winding across all connections including both
  // end faces, the two deck contacts and the crown.
  const edges=new Set()
  for(let j=0;j<i.length;j++){
    const a=i[j],b=i[j%3===2?j-2:j+1],key=a*(2*n)+b
    assert.ok(a!==b&&!edges.has(key))
    edges.add(key)
  }
  for(const key of edges)assert.ok(edges.has((key%(2*n))*(2*n)+Math.floor(key/(2*n))))
  assert.equal(2*n-edges.size/2+i.length/3,2)
})

test('Each side has one broad continuous turn from the deck to the crown',()=>{
  const base=dock.deck,h=.354-base
  let prev=-Infinity
  for(let i=1;i<500;i++){
    const z=base+h*(i/500)**2,slope=portSlope(z)
    assert.ok(slope>prev)
    assert.ok(Math.abs((portX(z+1e-10)-portX(z-1e-10))/2e-10-slope)<1e-5)
    prev=slope
  }
  const run=portX(base)-portX(base+1e-8)
  assert.ok(run**2/(2e-8)>.029)
  assert.ok(portSlope(base)<-1000&&portSlope(.354)>.5)
})

test('The film has measurable relief that vanishes at the joint, with ties at the troughs',()=>{
  const {v,sectionSize:m}=shape,n=v.length/6
  let peak=0
  for(let j=0;j<m*109;j++){
    const d=dist(v,j,j+n)
    assert.ok(d>=.0079999&&d<=.0093401)
    if(j<m||j>=108*m||v[3*j+2]<.081)assert.ok(d<.0080001)
    peak=Math.max(peak,d)
  }
  assert.ok(peak>.0093)
  assert.ok(webs.count>80)
  // The two ends of every through-thickness edge sit on the two sheets.
  for(let j=0;j<webs.v.length/3;j+=4){
    for(const a of [j,j+1]){
      const b=2*j+3-a,d=dist(webs.v,a,b)
      assert.ok(d>.00799&&d<.0081)
      assert.ok(webs.v[3*b+2]>=.1)
      const p=webs.v[3*a],q=webs.v[3*b]
      assert.ok(Math.abs(p-q)<1e-7)
    }
  }
})

test('Each short tie encloses a positive solid, with no open sides or zero-length ends',()=>{
  const {v,i,count}=webs,n=v.length/3,edges=new Set()
  const parent=Array.from({length:n},(_,j)=>j)
  function root(a){
    while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a]}
    return a
  }
  const volumes=new Map()
  for(let j=0;j<i.length;j++){
    const a=i[j],b=i[j%3===2?j-2:j+1]
    const key=a*n+b
    assert.ok(!edges.has(key))
    edges.add(key)
    parent[root(a)]=root(b)
  }
  for(const edge of edges)assert.ok(edges.has((edge%n)*n+Math.floor(edge/n)))
  for(let j=0;j<i.length;j+=3){
    const a=3*i[j],b=3*i[j+1],c=3*i[j+2],id=root(i[j])
    const nz=(v[b]-v[a])*(v[c+1]-v[a+1])-(v[b+1]-v[a+1])*(v[c]-v[a])
    volumes.set(id,(volumes.get(id)||0)+nz*(v[a+2]+v[b+2]+v[c+2])/6)
  }
  assert.equal(volumes.size,count)
  assert.equal(n-edges.size/2+i.length/3,count*2)
  for(const volume of volumes.values())assert.ok(volume>1e-10)
})

test('Layer sections below the deck resolve both skins, above it the webs stop clear of the gel',()=>{
  const rings=(mesh,mm)=>sectionRings(mesh,dock.deck+mm*.001)
  for(const h of [-80,-60,-40,-30,-10])assert.equal(rings(shape.keel,h).length,2)
  assert.equal(rings(shape.keel,-90).length,1)
  assert.equal(rings(shape.keel,1).length,0)
  assert.equal(rings(webs,95).length,0)
  // A horizontal cut through the gap between the ribs is also empty.
  assert.equal(rings(webs,170).length,0)
  for(const h of [180,210,320])assert.ok(rings(webs,h).length>0)
})
