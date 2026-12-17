// Run node --test simulator/lineage/seam.test.mjs with Node 22.3+.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedCuff,sharedShellShape} from './twins-shell.mjs'
import {sharedPorts} from './twin-ports.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const shell=sharedShellShape(J),tail=sharedPorts(J).hull.tail
const point=(v,i)=>[v[3*i],v[3*i+1],v[3*i+2]]
const pair=(a,b)=>Math.min(a,b)*1e6+Math.max(a,b)
function edges({t,outer=t.length}){
  const all=new Map()
  for(let k=0;k<outer;k++){
    const a=t[k],b=t[k%3===2?k-2:k+1],id=pair(a,b)
    all.set(id,all.has(id)?null:[a,b])
  }
  return all
}
const headEdges=edges(shell)
test('All 240 mating edges per side, before subdivision for the axle slot',()=>{
  const half=sharedCuff(J)
  const path=half.concat(half.slice(0,-1).reverse().map(([x,y,z])=>[x,-y,z]))
  assert.equal(path.length,241)
  function check({v},all,points){
    let prev
    for(const [x,y,z] of points){
      let i=0
      while(i<v.length&&(Math.abs(v[i]-x)>1e-7||Math.abs(v[i+1]-y)>1e-7||Math.abs(v[i+2]-z)>1e-7))i+=3
      assert.ok(i<v.length,'Missing cuff vertex')
      if(prev!=null)assert.ok(all.has(pair(prev,i/3)),'Missing cuff edge')
      prev=i/3
    }
  }
  check(tail,edges(tail),path)
  check(shell,headEdges,path)
  check(shell,headEdges,path.map(([x,y,z])=>[.48-x,-y,z]))
})
test('All four sill corners turn less than five degrees into the cheek',()=>{
  const rim=[...headEdges.values()].filter(Boolean).flatMap(([a,b])=>[[a,b],[b,a]])
  const p=i=>point(shell.v,i),turns=[]
  for(const [a,b] of rim){
    if(Math.abs(p(a)[2]-J.hull.dock[29])>1e-7||p(b)[2]<=p(a)[2])continue
    const [c]=rim.find(([i,j])=>a===j&&i!==b)
    const u=p(a).map((x,i)=>x-p(c)[i]),v=p(b).map((x,i)=>x-p(a)[i])
    const dot=u.reduce((s,x,i)=>s+x*v[i],0)/(Math.hypot(...u)*Math.hypot(...v))
    turns.push(Math.acos(Math.min(1,dot))*180/Math.PI)
  }
  assert.equal(turns.length,4)
  assert.ok(turns.every(x=>x<5),JSON.stringify(turns))
})
