import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixedShape,portX,portSlope} from './fixed-shell.mjs'
import {sectionRings} from './shell-layers.mjs'
import {dock} from './port-keel.mjs'

const shape=fixedShape({tank:{zf:dock.deck}})
const {webs}=shape
// In metres. The sealed land houses two channels, and the air gap tapers
// from the middle of the dome to the pressed ends.
const land=.008,rim=.0043,dome=.0142
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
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
      const d=dist(v,k,n+k)
      assert.ok(d>=rim-1e-7 && d<=land+1e-7)
      if(z<=shape.level)near(d,land)
      if(z>=.216)near(d,rim)
      assert.ok(Math.abs((k<m?x:.48-x)-portX(z===Math.fround(dock.deck)?dock.deck:z))<1e-7)
      if(z<.10)assert.ok(Math.abs(y)>.158)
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

test('Longer crown and straight gel passages leave both end bonds flush',()=>{
  const {channels,v,sectionSize:m}=shape,q=(m-1)/2
  near(v[3*((108*m)+q)]-v[3*q],.314)
  near(v[3*q+2],.354)
  near(v[3*(54*m+q)+2],.3651)
  assert.equal(channels.length,2)
  for(const {path} of channels){
    assert.ok(path.length>100)
    for(const [x,y,z] of path){
      near(y,path[0][1])
      near(z,.073)
      assert.ok(x>portX(z) && x<.48-portX(z))
    }
  }
})

test('Both faces stay fair across every internal tie and along the roof',()=>{
  const {v,sectionSize:m}=shape,n=v.length/6
  for(const skin of [0,n]){
    // Accumulate the direction changes in the transverse section. Small
    // corrugations are easy to miss at the silhouette but add many turns.
    for(let i=0;i<=108;i++){
      let previous,reverse=0
      for(let j=1;j<m;j++){
        const k=3*(skin+i*m+j)
        const a=Math.atan2(v[k+2]-v[k-1],v[k+1]-v[k-2])
        if(previous!=null){
          const delta=Math.atan2(Math.sin(a-previous),Math.cos(a-previous))
          assert.ok(Math.abs(delta)<2*Math.PI/180)
          reverse+=Math.max(0,-delta)
        }
        previous=a
      }
      assert.ok(reverse<Math.PI/180,'ripples in section '+i)
    }
    // Every longitudinal strip is mirror symmetric with a single broad
    // rise or a flat datum. The roof never acquires a local trough.
    for(let j=0;j<m;j++){
      for(let i=1;i<=54;i++){
        const k=3*(skin+i*m+j),z=v[k+2]
        near(z,v[3*(skin+(108-i)*m+j)+2])
        if(j===(m-1)/2)assert.ok(z>=v[k-3*m+2]-1e-7)
      }
    }
  }
})

test('The central air gap increases smoothly, and every tie joins the two skins',()=>{
  const {v,sectionSize:m}=shape,n=v.length/6
  for(let i=0;i<=108;i++)for(let j=0;j<m;j++){
    const k=i*m+j, d=dist(v,k,k+n)
    assert.ok(d>=rim-1e-7&&d<=dome+1e-7)
    if(v[3*k+2]<=shape.level)near(d,land)
    if(i>0&&i<=54)assert.ok(d>=dist(v,k-m,k+n-m)-1e-7)
    if(i===54&&j===(m-1)/2)near(d,dome)
  }
  assert.ok(webs.count>80)
  // Resolve each tie endpoint against the actual surface triangle edge.
  // Project each endpoint into the YZ meridian, then check all three axes.
  for(let j=0;j<webs.v.length/3;j+=4)for(const a of [j,j+1]){
    const b=2*j+3-a,d=dist(webs.v,a,b)
    assert.ok(d>=rim-1e-7&&d<=dome+1e-7&&webs.v[3*b+2]>=.1)
    near(webs.v[3*a],webs.v[3*b])
    const outerZ=webs.v[3*a+2],outerY=webs.v[3*a+1]
    const half=(m-1)/2
    let match=false
    for(let i=1;i<108 && !match;i++){
      const start=i*m,end=start+half
      if(outerZ>v[end*3+2]+1e-7)continue
      let lo=start,hi=end
      while(hi-lo>1){
        const mid=(lo+hi)>>1
        if(v[mid*3+2]<outerZ)lo=mid
        else hi=mid
      }
      const dy=v[hi*3+1]-v[lo*3+1],dz=v[hi*3+2]-v[lo*3+2]
      const t=((Math.abs(outerY)-v[lo*3+1])*dy+(outerZ-v[lo*3+2])*dz)/(dy*dy+dz*dz)
      const sample=(side,c)=>v[3*(lo+side)+c]*(1-t)+v[3*(hi+side)+c]*t
      if(Math.abs(sample(0,0)-webs.v[3*a])>1e-6 || Math.abs(sample(0,1)-Math.abs(outerY))>1e-6)continue
      near(sample(0,2),outerZ,1e-6)
      near(sample(n,1),Math.abs(webs.v[3*b+1]),1e-6)
      near(sample(n,2),webs.v[3*b+2],1e-6)
      match=true
    }
    assert.ok(match,'tie misses film at '+a)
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
  for(const h of [123,154,185,216,246,274,300,320,341])assert.ok(rings(webs,h).length>0)
})
