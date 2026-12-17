import test from 'node:test'
import assert from 'node:assert/strict'
import T from '../assets/vendor/three-r147/three.min.js'
import {readFileSync} from 'node:fs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {rimSurfaces} from './support/check-mesh.mjs'
import {cuffGap} from './support/cuff-clearance.mjs'
import {angle,cutX,sharedShellShape,sharedLoad,sharedArea} from '../simulator/lineage/twins-shell.mjs'
import {env,immersion,makeHydro} from '../simulator/lineage/hydro.mjs'
import {makeTwins,gelLevel} from '../simulator/lineage/twins.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)

test('both membranes form one closed solid clear of the working volume and glass',()=>{
  const {v,i,level}=sharedShellShape(J)
  near(level,gelLevel)
  const edges=new Set(),n=v.length/3
  for(let k=0;k<i.length;k++){
    const a=i[k],b=i[k%3===2?k-2:k+1]
    if(!edges.delete(b*n+a)){
      assert.ok(!edges.has(a*n+b))
      edges.add(a*n+b)
    }
    if(k%3)continue
    const ids=[a,b,i[k+2]]
    assert.ok(ids.every(j=>v[3*j+2]>=J.tank.zf-1e-8))
    assert.ok(ids.every(j=>v[3*j]<.044)||ids.every(j=>v[3*j]>.436)||
      ids.every(j=>v[3*j+1]<-.147)||ids.every(j=>v[3*j+1]>.147)||
      ids.every(j=>v[3*j+2]>=.14))
  }
  assert.equal(edges.size,0)
})

test('the sealed floor and curved head stay within the two cuffs',()=>{
  const {v,loop}=sharedShellShape(J)
  const mid=.24
  let widest=0
  for(let k=0;k<v.length;k+=3){
    const x=Math.abs(v[k]-mid),y=Math.abs(v[k+1])
    const dock=cutX(v[k+2])
    assert.ok(x<=mid-dock+1e-7,[x,mid-dock,v[k+2]].join())
    assert.ok(y<=.1780001)
    if(v[k+2]<=.14)assert.ok(y<=.178-.021*(x/(mid-dock))**2+1e-7)
    widest=Math.max(widest,y)
  }
  assert.ok(Math.abs(widest-.178)<1e-7)
  // The recessed gate makes the contour concave. Triangulating the
  // actual fill surface must cover it once, including both end returns.
  const points=loop.map(p=>new T.Vector2(...p))
  assert.ok(T.ShapeUtils.isClockWise(points))
  const faces=T.ShapeUtils.triangulateShape(points,[])
  let sum=0
  for(const ids of faces){
    const a=T.ShapeUtils.area(ids.map(i=>points[i]))
    assert.ok(a>0)
    sum+=a
  }
  near(sum,sharedArea(J))
})

test('gel, submerged hardware and deposited material account for displacement exactly once',()=>{
  const program=makeTwins(J,D),H=makeHydro(J,D,program,program.mate.job)
  const {physics}=program.sample(program.stages[0],0)
  const rows=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  const start=sharedLoad(J,H,program)
  near(start.weight,start.parts.reduce((m,p)=>m+p.mass,0)*env.g)
  near(start.volumes.inside,.01385561414)
  near(start.volumes.outside,.01482871798)
  near(start.volumes.gel+rows.reduce((v,p)=>v+p.displaced,0),start.volumes.inside)
  near(start.buoyancy+rows.reduce((f,p)=>f+p.buoyancy,0),start.volumes.outside*env.waterDensity*env.g)
  const half=program.jobs.Linkage.volume/2
  const next=sharedLoad(J,H,program,[...rows,{displaced:half}])
  near(start.mass,next.mass)
  near(next.volumes.inside-start.volumes.inside,half)
  near(start.displaced-next.displaced,half)
})

test('fill level follows the immersed assembly without gaining or losing gel',()=>{
  const program=makeTwins(J,D)
  const {loop}=sharedShellShape(J)
  const area=Math.abs(loop.reduce((sum,[x,y],i)=>{
    const [X,Y]=loop[(i+1)%loop.length]
    return sum+x*Y-y*X
  },0))*.5
  assert.ok(Math.abs(area-program.area)<.000001)
  let lo=gelLevel,hi=gelLevel
  for(const stage of program.stages)for(let i=0;i<=20;i++){
    const c=program.sample(stage,i/20)
    let v=0
    for(const [id,item] of Object.entries(c.physics)){
      near(item.level,c.level)
      if(!c.link.ready&&id==='link')v+=c.fab.volume
      else if(!c.yokeReady&&id==='yoke')v+=c.mate.fab.volume
      else v+=immersion(program.hydro[id],item).displaced
    }
    near((c.level-gelLevel)*program.area,v-program.initialDisplaced)
    lo=Math.min(lo,c.level);hi=Math.max(hi,c.level)
  }
  assert.ok(hi>gelLevel+.0007&&lo<gelLevel-.0005)
})

test('the 296 mm crown follows both original Double Wall skins and retains the original height',()=>{
  const {v,i,outer}=sharedShellShape(J)
  const n=v.length/6,seen=new Set(),rim=i.subarray(2*outer)
  const point=(x,y,z)=>[x,y,z].map(a=>Math.round(Math.fround(a)*1e6)).join(',')
  for(const k of rim)seen.add(point(v[k*3],v[k*3+1],v[k*3+2]))
  const {na,nv}=J.quilt,first=3*(na-1)*nv
  for(const [side,key] of [[0,'outerF'],[1,'innerF']]){
    const grid=J.quilt[key]
    for(let j=0;j<=70;j++){
      const pt=first+3*j
      const [x,y,z]=grid.slice(pt,pt+3)
      const a0=cutX(J.quilt.outerF[pt+2])+J.quilt.outerF[pt]-x
      for(const a of [a0,.48-a0])for(const b of [y*1.425,-y*1.425])
        assert.ok(seen.has(point(a,b,z)),key+' '+j+' at '+[a,b,z])
    }
    // A vertical dock row, a flat cap or a cut through the centre will fail.
    let high=0
    for(let k=n*side;k<n*(side+1);k++){
      const [x,y,z]=v.subarray(3*k,3*k+3)
      if(z>.20&&Math.abs(y)<.00001){assert.ok(z>(side ? .327 : .338));high++}
    }
    assert.ok(high>100)
  }
  const peaks=[]
  for(const k of rim){
    const x=v[k*3],z=v[k*3+2]
    if(z>.32)assert.ok(Math.abs(x-.24)<.161&&Math.abs(x-.24)>.147)
    if(z>.339&&v[k*3+1]===0)peaks.push(x)
  }
  assert.ok(Math.abs(Math.max(...peaks)-Math.min(...peaks)-.2962)<1e-6)
})

// Compare actual boundary edges rather than a projected silhouette. An
// unsampled notch, a split triangle or a width mismatch must fail too.
function seam({v,t},right=false){
  const open=new Map()
  function point(i){
    const [x,y,z]=v.slice(3*i,3*i+3)
    const p=right?[.48-x,-y,z]:[x,y,z]
    return p
  }
  // The low seam is an interior edge on the head where the gate
  // returns meet the flanks. Count that edge once, from either face.
  const onCut=i=>v[3*i+2]>=-.0120001&&
    Math.abs((right ? .48-v[3*i] : v[3*i])-cutX(v[3*i+2]))<5e-8
  for(let j=0;j<t.length;j++){
    const a=t[j],b=t[j%3===2?j-2:j+1]
    if(!onCut(a)||!onCut(b))continue
    const key=Math.min(a,b)*1e6+Math.max(a,b)
    open.set(key,[a,b])
  }
  return [...open.values()]
    .map(([a,b])=>[point(a),point(b)].sort((a,b)=>a[1]-b[1]||a[2]-b[2]).flat())
    .sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[4]-b[4]||a[5]-b[5])
}

test('both docked tails share every edge with the head from crown to keel',async()=>{
  const cut=sharedPorts(J),{tail,tailRim}=cut.hull
  const shell=sharedShellShape(cut),outer={v:shell.v,t:shell.i.subarray(0,shell.outer)}
  assert.equal(sharedPorts(cut),cut)
  assert.equal(J.hull.tailRim,undefined)
  assert.equal(cut.magnets.length,4)
  const edges=seam(tail)
  assert.equal(edges.length,240)
  near(angle,23*Math.PI/180)
  const xs=edges.flatMap(e=>[e[0],e[3]])
  assert.ok(Math.abs(.48-2*Math.min(...xs)-.594351108)<1e-7)
  assert.ok(Math.abs(.48-2*Math.max(...xs)-.2962)<1e-7)
  for(const side of [false,true]){
    const head=seam(outer,side)
    assert.equal(head.length,edges.length)
    for(const [i,edge] of edges.entries())for(const [k,x] of edge.entries())
      assert.ok(Math.abs(x-head[i][k])<4e-8,'mismatched edge '+i)
  }
  const start=tail.v.length-tailRim.length-3
  for(let i=0;i<tailRim.length;i+=3){
    near(tailRim[i]+.0016,tail.v[start+i])
    near(tailRim[i+1],tail.v[start+i+1])
    near(tailRim[i+2],tail.v[start+i+2])
  }
  const surfaces=[driveSlot(tail),driveSlot(cut.hull.floor_mesh),...rimSurfaces(cut)]
  assert.ok(Math.abs(cuffGap(shell,surfaces))<1e-7)
  const {tail:proxy}=await shellShapes(cut)
  assert.ok(Math.abs(cuffGap(shell,[{v:proxy.v,t:proxy.i}]))<1e-7)
})

test('the tail loft preserves the drive and ends at the sloping waterline',()=>{
  const cut=sharedPorts(J),{v,t}=cut.hull.tail,raw=J.hull.tail.v
  assert.deepEqual(cut.hull.floor_mesh,J.hull.floor_mesh)
  assert.deepEqual(v.slice(0,107*110*3),raw.slice(0,107*110*3))
  for(let i=0;i<v.length;i+=3)assert.ok(v[i]<=cutX(v[i+2])+1e-7)
  const {x0,dx,b}=cut.scene.wp_tail
  assert.equal(b.length,64)
  assert.ok(b.every(y=>y>=0&&y<.16))
  near(x0+dx*63,cutX(J.WL))
  assert.ok(Math.abs(b.at(-1)-.14653)<1e-5)
  // Reject adjacent triangles turned back through an upper flank.
  const normals=new Map()
  for(let j=0;j<t.length;j+=3){
    const ids=t.slice(j,j+3)
    if(ids.some(i=>v[3*i+2]<.14||v[3*i]<-.15))continue
    const [a,b,c]=ids.map(i=>v.slice(3*i,3*i+3))
    const [x,y,z]=b.map((v,i)=>v-a[i]),[u,w,h]=c.map((v,i)=>v-a[i])
    const n=[y*h-z*w,z*u-x*h,x*w-y*u]
    assert.ok(Math.hypot(...n)>1e-13)
    for(let k=0;k<3;k++){
      const i=ids[k],l=ids[(k+1)%3],p=normals.get(l*1e6+i)
      if(p)assert.ok(n.reduce((s,v,k)=>s+v*p[k],0)>0)
      else normals.set(i*1e6+l,n)
    }
  }
})
