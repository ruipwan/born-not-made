import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import THREE from '../assets/vendor/three-r147/three.min.js'
import {folded, linkageNodes, linkageLayout, linkageLayers, profile, pins} from '../simulator/lineage/linkage.mjs'
import {createLinkMesh} from '../simulator/lineage/linkmesh.mjs'
import {flow, section, gelLevel} from '../simulator/lineage/slices.mjs'
import {solveTip} from '../simulator/lineage/reach.mjs'

const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const {nodes,origin,pickup,size}=linkageLayout(J), layers=linkageLayers(J)
const {min,max,hypot,sin,cos,PI,abs}=Math
const near=(x,y,e=1e-9)=>assert.ok(abs(x-y)<=e,x+' vs '+y)
const gelPoint=p=>p.map((v,i)=>v+origin[i])
const edges=layer=>layer.chains.flatMap(row=>row.slice(1).map((p,i)=>[row[i],p]))

function distance([x,y],[a,b],[c,d]){
  const u=c-a,v=d-b,r=max(0,min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)))
  return hypot(x-a-r*u,y-b-r*v)
}
function crosses(a,b,c,d){
  const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
  return turn(a,b,c)*turn(a,b,d)<-1e-22 && turn(c,d,a)*turn(c,d,b)<-1e-22
}
test('deposited profile fits the seven assembled solids and reaches the suction land',t=>{
  const {group}=createLinkMesh(THREE,new THREE.MeshStandardMaterial(),J)
  assert.equal(group.children.length,7)
  const box=new THREE.Box3().setFromObject(group,true)
  box.getSize(new THREE.Vector3()).toArray().forEach((v,i)=>near(v,size[i],1e-7))
  let solid=0, beadLength=0
  for(const {geometry:g} of group.children){
    const p=i=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
    let v=0
    for(let i=0;i<g.index.count;i+=3)v+=p(i).dot(p(i+1).cross(p(i+2)))/6
    assert.ok(v>0)
    solid+=v
  }
  assert.equal(layers.length,48)
  const lo=box.min.toArray(),hi=box.max.toArray(),r=[flow.width/2,flow.width/2,flow.height/2]
  for(const [i,layer] of layers.entries()){
    near(layer.z,(i-23.5)*flow.height)
    assert.ok(layer.chains.length)
    for(const row of layer.chains)for(const p of row){
      near(p[2],layer.z)
      assert.ok(p.every((v,j)=>v-r[j]>=lo[j]-1e-7 && v+r[j]<=hi[j]+1e-7))
      const {q,error}=solveTip(gelPoint(p),1)
      assert.ok(error<1e-8 && abs(q[0])<=110*PI/180 && q[1]>=0 && q[1]<=110*PI/180 && q[2]>=0 && q[2]<=85*PI/180)
    }
    for(const [a,b] of edges(layer))beadLength+=hypot(b[0]-a[0],b[1]-a[1])
  }
  const volume=beadLength*section
  assert.ok(abs(volume-solid)<solid*.05)
  t.diagnostic((1e6*volume).toFixed(2)+' mL on path, '+(1e6*solid).toFixed(2)+' mL in the seven closed meshes')
  // The cup seals on the top CF flange below the highest caps.
  const face=layers.find(l=>abs(l.z+flow.height/2-pickup[2])<1e-9)
  const lines=edges(face)
  for(let i=0;i<180;i++){
    const a=i*PI/90, p=[pickup[0]+flow.radius*cos(a),pickup[1]+flow.radius*sin(a)]
    assert.ok(lines.some(([a,b])=>distance(p,a,b)<flow.width/2))
  }
})

test('every shaft and rail eye stays separate throughout deposition',t=>{
  let gap=Infinity
  for(const [k,layer] of layers.entries()){
    const depth=min(k,47-k)
    if(depth<5||depth>=17) continue
    const strokes=edges(layer)
    for(const {id,sign} of pins){
      if(sign*layer.z<0) continue
      const centre=nodes[id]
      let shaft=0, eye=Infinity
      for(const [a,b] of strokes){
        const reach=p=>hypot(p[0]-centre[0],p[1]-centre[1])
        const outer=max(reach(a),reach(b))+flow.width/2
        if(outer<profile.shaft+1e-9)shaft=max(shaft,outer)
        else eye=min(eye,distance(centre,a,b)-flow.width/2)
      }
      near(shaft,profile.shaft)
      near(eye,profile.bore)
      gap=min(gap,eye-shaft)
    }
  }
  // Distinct section types: cap, stem, flange, web, bridge and upper mates.
  for(const k of [0,3,5,7,20,31,33,43,45]){
    const lines=edges(layers[k])
    for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
      if(crosses(...lines[i],...lines[j]))assert.fail('Crossing strokes in layer '+k)
    }
  }
  near(gap,.002)
  t.diagnostic((1000*gap).toFixed(2)+' mm nominal radial clearance, before cure and tolerances')
})

test('fold to first extension preserves the link lengths and clears all other members on the same level',t=>{
  const pairs=[['AC','BD'],['CF','EG'],['AB','FG']]
  for(const a of ['AB','FG'])for(const b of ['CD','CE','DE'])pairs.push([a,b])
  let gap=Infinity
  for(let k=0;k<=1000;k++){
    const angle=folded.map((v,i)=>v+((i?25:20)*PI/180-v)*k/1000)
    const n=linkageNodes(J,...angle)
    for(const [a,b] of ['AC','BD','CF','EG'])
      near(hypot(n[a][0]-n[b][0],n[a][1]-n[b][1]),'AB'.includes(a)?J.arm.L1:J.arm.L2)
    for(const [[i,j],[p,q]] of pairs){
      const a=n[i],b=n[j],c=n[p],d=n[q]
      assert.ok(!crosses(a,b,c,d))
      gap=min(gap,min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))-profile.width)
    }
  }
  assert.ok(gap>.008)
  t.diagnostic((1000*gap).toFixed(3)+' mm minimum same-layer gap in 1,001 samples')
})

// Bound every quad of both original skins, including their end membranes.
// Test an entire swept box for each straight move, not only endpoint poses.
test('the folded envelope lifts and leaves the original cuff in one pass',t=>{
  const {quilt:Q}=J
  const skin=name=>{
    const bytes=gunzipSync(Buffer.from(Q[name],'base64'))
    return Array.from({length:Q.na*Q.nv},(_,i)=>[0,1,2].map(j=>Q.scale*bytes.readInt16LE(6*i+2*j)))
  }
  const inner=skin('inner'), outer=skin('outer')
  const lo=size.map((w,i)=>[.178,0,.048][i]-w/2),hi=lo.map((v,i)=>v+size[i])
  const lift=.174-gelPoint(pickup)[2]
  near(lift,.1032)
  assert.ok(hi[2]<gelLevel && lo[0]>J.read.dock_x)
  const top=hi[2]+lift,bottom=lo[2]+lift
  near(bottom-J.outline.wall.H,.0174)
  const sweeps=[[lo,[hi[0],hi[1],top]],[[lo[0]-.31,lo[1],bottom],[hi[0],hi[1],top]]]
  let gap=Infinity
  function panel(a,b,c,d){
    const x=[0,1,2].map(i=>min(a[i],b[i],c[i],d[i]))
    const y=[0,1,2].map(i=>max(a[i],b[i],c[i],d[i]))
    for(const [l,h] of sweeps)gap=min(gap,hypot(...x.map((v,i)=>max(0,v-h[i],l[i]-y[i]))))
  }
  const w=Q.nv
  for(let k=0;k<Q.na;k++)for(let j=0;j<w;j++){
    const a=k*w+j,b=k*w+(j+1)%w
    if(k===0||k===Q.na-1)panel(inner[a],inner[b],outer[a],outer[b])
    if(k<Q.na-1)for(const s of [outer,inner])panel(s[a],s[b],s[a+w],s[b+w])
  }
  assert.ok(gap>.011)
  t.diagnostic((1000*gap).toFixed(3)+' mm conservative clearance against the stationary quilt')
})
