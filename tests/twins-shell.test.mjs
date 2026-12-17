import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {rimSurfaces} from './support/check-mesh.mjs'
import {cuffGap} from './support/cuff-clearance.mjs'
import {sharedShellShape,sharedLoad} from '../simulator/lineage/twins-shell.mjs'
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
  const dock=J.hull.dock[0],mid=.24
  let widest=0
  for(let k=0;k<v.length;k+=3){
    const x=Math.abs(v[k]-mid),y=Math.abs(v[k+1])
    assert.ok(x<=mid-dock+1e-7)
    assert.ok(y<=.1780001)
    if(v[k+2]<=.14)assert.ok(y<=.178-.021*(x/(mid-dock))**2+1e-7)
    widest=Math.max(widest,y)
  }
  assert.ok(Math.abs(widest-.178)<1e-7)
  // The clockwise fill loop must be convex without a reverse fold or a spur.
  for(let k=0;k<loop.length;k++){
    const [x,y]=loop[k],[a,b]=loop[(k+1)%loop.length],[u,w]=loop[(k+2)%loop.length]
    assert.ok((a-x)*(w-b)-(b-y)*(u-a)<=1e-12)
  }
})

test('gel, submerged hardware and deposited material account for displacement exactly once',()=>{
  const program=makeTwins(J,D),H=makeHydro(J,D,program,program.mate.job)
  const {physics}=program.sample(program.stages[0],0)
  const rows=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  const start=sharedLoad(J,H,program)
  near(start.weight,start.parts.reduce((m,p)=>m+p.mass,0)*env.g)
  near(start.volumes.inside,.0127602083)
  near(start.volumes.outside,.0135765465)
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

test('the 296 mm crown follows both original Double Wall skins and keeps the low shoulder',()=>{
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
      const run=J.quilt.outerF[first+210]-J.quilt.outerF[pt]
      const added=Math.min(.008,.75*Math.max(0,run))
      for(const a of [.441-x-added,x+.039+added])for(const b of [y*1.425,-y*1.425])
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
  for(let j=0;j<t.length;j++){
    const a=t[j],b=t[j%3===2?j-2:j+1]
    if(Math.min(v[3*a+2],v[3*b+2])<.14)continue
    if(right?Math.min(v[3*a],v[3*b])<.30:Math.max(v[3*a],v[3*b])>.18)continue
    const key=Math.min(a,b)*1e6+Math.max(a,b)
    if(!open.delete(key))open.set(key,[a,b])
  }
  return [...open.values()].filter(([a,b])=>Math.min(v[3*a],v[3*b])>0)
    .map(([a,b])=>[point(a),point(b)].sort((a,b)=>a[1]-b[1]||a[2]-b[2]).flat())
    .sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[4]-b[4]||a[5]-b[5])
}

test('both docked tails share every upper edge with the head in XYZ',async()=>{
  const cut=sharedPorts(J),{tail,tailRim}=cut.hull
  const shell=sharedShellShape(cut),outer={v:shell.v,t:shell.i.subarray(0,shell.outer)}
  assert.equal(sharedPorts(cut),cut)
  assert.equal(J.hull.tailRim,undefined)
  assert.equal(cut.magnets.length,4)
  const edges=seam(tail)
  assert.equal(edges.length,154)
  for(const side of [false,true]){
    const head=seam(outer,side)
    assert.equal(head.length,edges.length)
    for(const [i,edge] of edges.entries())for(const [k,x] of edge.entries())
      assert.ok(Math.abs(x-head[i][k])<3e-8,'mismatched edge '+i)
  }
  const start=tail.v.length-tailRim.length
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

test('the tail loft leaves the wheel slot and all lower drive datums untouched',()=>{
  const {v,t}=sharedPorts(J).hull.tail,raw=J.hull.tail.v
  for(let p=0;p<151*110*3;p+=3){
    if(raw[p]>-.030&&raw[p+2]>.120)continue
    near(v[p],raw[p]);near(v[p+1],raw[p+1]);near(v[p+2],raw[p+2])
  }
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
