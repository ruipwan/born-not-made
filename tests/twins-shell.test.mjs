import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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

test('both openings follow the 28 degree cut on the last ring of each Double Wall skin',()=>{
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
      for(const a of [x+.039,.441-x])for(const b of [y*1.425,-y*1.425])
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
  for(const k of rim){
    const x=v[k*3],z=v[k*3+2]
    if(z>.32)assert.ok(Math.abs(x-.24)<.151&&Math.abs(x-.24)>.139)
  }
})

test('both tail rims follow the opposing cut and leave the lower wheel opening unchanged',async()=>{
  const {sharedPorts}=await import('../simulator/lineage/twin-ports.mjs')
  const {shellShapes}=await import('../simulator/lineage/shell-shapes.mjs')
  const cut=sharedPorts(J),{tail,tailRim,dock}=cut.hull
  assert.equal(sharedPorts(cut),cut)
  assert.equal(J.hull.tailRim,undefined)
  assert.equal(cut.magnets.length,4)
  const slope=Math.tan(28*Math.PI/180),z0=.143+.034/slope
  const edge=z=>.032-Math.max(z-z0,0)*slope
  const n=tail.v.length-dock.length
  let tilted=0
  for(let i=0;i<dock.length;i+=3){
    const z=dock[i+2]
    near(tailRim[i]+.00225,edge(z))
    near(tail.v[n+i],edge(tail.v[n+i+2]))
    if(z>z0){
      assert.ok(tailRim[i]<.032-.00225)
      tilted++
    }
  }
  assert.ok(tilted>70)
  for(let i=0;i<tail.v.length;i+=3){
    const z=tail.v[i+2]
    if(z<=z0)near(tail.v[i],J.hull.tail.v[i])
    near(z,J.hull.tail.v[i+2])
    near(tail.v[i+1],J.hull.tail.v[i+1])
  }
  // The decimated collision surface must not close the new aperture.
  const {tail:proxy}=await shellShapes(cut)
  for(let p=0;p<proxy.v.length;p+=3)assert.ok(proxy.v[p]<edge(proxy.v[p+2])+1e-7)
  for(const {c} of cut.magnets)assert.ok(c[2]+.0095<z0)
})
