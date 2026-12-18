import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedPorts} from './twin-ports.mjs'
import {sharedCuff,sharedShellShape,sharedArea,sharedLoad} from './twins-shell.mjs'
import {driveSlot} from './drive-slot.mjs'
const model=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const J=sharedPorts({...model,fixedPort:true})
const head=sharedShellShape(J),rim=sharedCuff(J)
const end=rim.concat(rim.slice(0,-1).reverse().map(([x,y,z])=>[x,-y,z]))
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b)
const d=(a,b)=>a.map((x,j)=>x-b[j])
const norm=v=>Math.hypot(...v)
const key=(a,b)=>Math.min(a,b)*1e6+Math.max(a,b)
test('No crosspiece, moving leaf or raised sill anywhere in the four-axis exit lane',()=>{
  const {v}=head
  for(let i=0;i<v.length;i+=3){
    const y=Math.abs(v[i+1]),z=v[i+2]
    if(z<.200)assert.ok(y>=.13599)
    if(z<.262)assert.ok(y>.120)
    if(y<.025)assert.ok(z>.329)
    assert.ok(z>=J.tank.zf-1e-7)
  }
  const rest=v.slice(),command=head.animate()
  for(const f of [1,.2,0,.75]){
    command(f)
    assert.deepEqual(head.v,rest)
    assert.deepEqual(sharedShellShape(J,f).v,rest)
  }
})
test('The arch has a continuous rounded cuff and mates with the slotted tail at both ends',()=>{
  for(let j=1;j<end.length-1;j++){
    const a=d(end[j],end[j-1]),b=d(end[j+1],end[j])
    const dot=a.reduce((s,x,i)=>s+x*b[i],0)
    const turn=Math.acos(Math.min(1,dot/(norm(a)*norm(b))))
    assert.ok(turn<.0699,'Turn at '+j+' is '+turn*180/Math.PI+'°')
  }
  const seam=(p,a)=>Math.abs(p[0]-a[0])+Math.abs(p[1]-a[1])+Math.abs(p[2]-a[2])<1e-7
  function verify({v,t,outer=t.length},points) {
    const edges=new Set(),verts=new Set()
    for(let k=0;k<outer;k++){
      const i=t[k],j=t[k%3===2?k-2:k+1]
      verts.add(i);edges.add(key(i,j))
    }
    const ring=[...verts].filter(i=>Math.abs(v[3*i]-.24)>.16).map(i=>[i,v.slice(3*i,3*i+3)])
    const vertex=points.map(p=>ring.find(([i,a])=>seam(p,a))?.[0])
    for(let k=1;k<points.length;k++){
      const a=vertex[k-1],b=vertex[k]
      if(edges.has(key(a,b)))continue
      // The slot plane subdivides one edge on either side of the roof.
      // Both new triangles must retain an identical point on that edge.
      const p=points[k-1],q=points[k]
      assert.ok(ring.some(([i,m])=>edges.has(key(a,i))&&edges.has(key(i,b))
        && Math.abs(norm(d(p,m))+norm(d(q,m))-norm(d(p,q)))<1e-8),'Open seam at edge '+k)
    }
  }
  verify(driveSlot(J.hull.tail),end)
  verify(head,end)
  verify(head,end.map(([x,y,z])=>[.48-x,-y,z]))
})
test('Two closed skins and rolled rims form a manifold with positive volume',()=>{
  const {v,t}=head,edges=new Set()
  let volume=0
  for(let k=0;k<t.length;k+=3){
    const a=t[k],b=t[k+1],c=t[k+2]
    for(const [l,r] of [[a,b],[b,c],[c,a]]){
      assert.ok(!edges.has(l*1e6+r))
      if(!edges.delete(r*1e6+l))edges.add(l*1e6+r)
    }
    const p=3*a,q=3*b,r=3*c
    const det=(i,j)=>(v[q+i]-v[p+i])*(v[r+j]-v[p+j])-(v[q+j]-v[p+j])*(v[r+i]-v[p+i])
    const nx=det(1,2)
    assert.ok(Math.hypot(nx,det(2,0),det(0,1))>1e-10)
    volume+=nx*(v[p]+v[q]+v[r])/6
  }
  assert.equal(edges.size,0)
  const {volumes}=sharedLoad(J,{}, {initialDisplaced:0},[])
  near(volumes.wall,volume,1e-9)
  assert.ok(volumes.air>0&&volumes.outside>volumes.inside&&volumes.inside>0)
  near(sharedArea(J),Math.abs(head.loop.reduce((s,[x,y],i,loop)=>{
    const [X,Y]=loop[(i+1)%loop.length]
    return s+x*Y-y*X
  },0))*.5)
})
