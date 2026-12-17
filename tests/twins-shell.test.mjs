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
      ids.every(j=>v[3*j+1]<-.218)||ids.every(j=>v[3*j+1]>.218))
  }
  assert.equal(edges.size,0)
})

test('gel, submerged hardware and deposited material account for displacement exactly once',()=>{
  const program=makeTwins(J,D),H=makeHydro(J,D,program,program.mate.job)
  const {physics}=program.sample(program.stages[0],0)
  const rows=['base','left','right','wrist'].map(id=>immersion(H[id],physics[id]))
  const start=sharedLoad(J,H,program)
  near(start.weight,start.parts.reduce((m,p)=>m+p.mass,0)*env.g)
  near(start.volumes.inside,.0193541413)
  near(start.volumes.outside,.0206565833)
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
