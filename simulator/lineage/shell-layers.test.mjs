import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixedShape} from './fixed-shell.mjs'
import {sectionRings} from './shell-layers.mjs'

const shape=fixedShape({tank:{zf:-.015}})
const z0=shape.v[2]
function area(ring){
  let sum=0,[x,y]=ring.at(-1)
  for(const [a,b] of ring){
    sum+=x*b-y*a
    x=a;y=b
  }
  return sum*.5
}
function volume({v,i}){
  // Independently integrate X times the projected area over every triangle.
  let sum=0
  for(let k=0;k<i.length;k+=3){
    const a=3*i[k],b=3*i[k+1],c=3*i[k+2]
    const projected=(v[b+1]-v[a+1])*(v[c+2]-v[a+2])-(v[b+2]-v[a+2])*(v[c+1]-v[a+1])
    sum+=projected*(v[a]+v[b]+v[c])/6
  }
  return sum
}

test('Sections interpolate sloping faces, resolve shared vertices and never bridge an open edge',()=>{
  const tetra={v:[0,0,0, 1,0,0, 0,1,0, 0,0,1],i:[0,2,1, 0,1,3, 1,2,3, 2,0,3]}
  for(const z of [0,.125,.5,.875]){
    const rings=sectionRings(tetra,z)
    assert.equal(rings.length,1)
    assert.equal(rings[0].length,3)
    assert.equal(Math.abs(area(rings[0])),(1-z)**2/2)
  }
  for(const z of [-.01,1,1.5])assert.deepEqual(sectionRings(tetra,z),[])
  assert.throws(()=>sectionRings({...tetra,i:tetra.i.slice(0,-3)},.5),/open/)
})

test('The 60 mm section separates two cheeks and preserves both bores through each curved channel',()=>{
  const z=z0+.060
  const wall=sectionRings(shape,z)
  assert.equal(wall.length,2)
  assert.ok(wall.every(ring=>ring.every(([,y])=>Math.abs(y)>.13&&y*ring[0][1]>0)))
  assert.equal(shape.channels.length,2)
  for(const tube of shape.channels){
    const rings=sectionRings(tube,z),areas=rings.map(area)
    assert.equal(rings.length,4)
    assert.equal(areas.filter(a=>a>0).length,2)
    assert.ok(areas.reduce((a,b)=>a+b)<0)
    assert.equal(sectionRings(tube,z0+.12).length,0)
  }
})

test('All half-millimetre planes close, and integrated shell and channel sections reproduce their mesh volumes',()=>{
  let height=0
  for(let k=2;k<shape.v.length;k+=3)height=Math.max(height,shape.v[k]-z0)
  const step=.0005,count=Math.ceil(height/step-1e-4)
  for(const mesh of [shape,...shape.channels]){
    let integral=0
    for(let k=0;k<count;k++){
      const rings=sectionRings(mesh,z0+k*step)
      if(mesh===shape)assert.ok(rings.length>0)
      for(const ring of rings)integral-=area(ring)*step
    }
    const ratio=integral/volume(mesh)
    assert.ok(Math.abs(1-ratio)<.002,'section/mesh volume ratio '+ratio)
  }
})
