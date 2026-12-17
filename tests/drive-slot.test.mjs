import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'
import {armShapes} from '../simulator/lineage/arm-shapes.mjs'
import T from '../assets/vendor/three-r147/three.min.js'
import {driveSlot,slot,slotOnFold} from '../simulator/lineage/drive-slot.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {makeLineage,copyPose} from '../simulator/lineage/relay.mjs'
import {makePaired} from '../simulator/lineage/paired.mjs'
import {makeHydro,immersion} from '../simulator/lineage/hydro.mjs'
import {lateLoads} from '../simulator/lineage/late.mjs'

const data=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=data('doublewall/quilt.json'),D=data('tailcopy/tailcopy.json')
const A=makePaired(J,D),H=makeHydro(J,D,A,A.mate.job),L=makeLineage(J,D,A)
const {tail}=await shellShapes(J)
const rendered=[driveSlot(J.hull.tail),driveSlot(J.hull.floor_mesh),...rimSurfaces(J)]
const colliders=[{v:tail.v,t:tail.i}]

// The centre of the floor reaction is the moment of gravity less the
// buoyancy moment, divided by the remaining normal load.
function reaction(b,p){
  const r=immersion(b,{p})
  assert.ok(r.apparent>0)
  return r.com.map((x,i)=>(x*r.weight-r.centre[i]*r.buoyancy)/r.apparent)
}

test('glass contacts under the open tail bracket its effective centre of load',()=>{
  const [x,y]=reaction(H.bareShell,[0,0,J.tank.zf-slot.keel])
  assert.ok(Math.abs(y)<1e-6)
  for(const [{v}] of [rendered,colliders]){
    const contacts=[]
    for(let i=0;i<v.length;i+=3){
      assert.ok(v[i+2]>=slot.keel-1e-8)
      if(v[i+2]<slot.keel+1e-8)contacts.push(v.slice(i,i+3))
    }
    assert.ok(contacts.some(([u])=>u<x-.04))
    for(const side of [-1,1])assert.ok(contacts.some(([u,y])=>u>x+.03&&y*side>=slot.half-1e-7))
  }
})

test('mounted reference poses carry their static loads inside the skid contact polygon',()=>{
  const pads=H.base.parts.filter(p=>p.name.includes('skid'))
  const xs=pads.map(p=>J.base[0]+p.com[0]),ys=pads.map(p=>p.com[1])
  for(const b of [H.base,H.pack,H.tail,H.parent,H.child]){
    const [x,y]=reaction(b,b===H.base||b===H.pack?J.base:[0,0,0])
    assert.ok(x>Math.min(...xs)&&x<Math.max(...xs),b.name+' pitch support')
    assert.ok(y>Math.min(...ys)&&y<Math.max(...ys),b.name+' roll support')
  }
})

test('the chassis clears the deck and the actual tail on entry, mounting and departure',t=>{
  const before=checkMesh([J.hull.tail,J.hull.floor_mesh])
  const meshes=[checkMesh(colliders),checkMesh(rendered)]
  let frames=0,oldHits=0
  const keys=['drivein','prime','ballast','leave','return','join','relay_gel']
  for(const k of keys) {
    const s=L.rounds[0].find(s=>s.k===k)
    const n=k==='drivein'?160:32
    for(let i=0;i<=n;i++){
      const st={s,f:i/n},c=copyPose(L,J,D,st)
      const z=lateLoads(L,J,D,st,c,H).tailDz
      const [x,y,h]=c.tail,[u,v,a]=c.nroot
      const r=[(u-x)*Math.cos(h)+(v-y)*Math.sin(h),(v-y)*Math.cos(h)-(u-x)*Math.sin(h),a-h]
      const solids=armShapes(J,r,c.cq,c.cw)
      const wheels=solids.filter(b=>b.id.endsWith('.wheel'))
      assert.equal(wheels.length,2)
      for(const b of wheels)assert.ok(Math.abs(b.p[2]-b.half[2]-J.tank.zf)<1e-8)
      if(k==='drivein'&&solids.some(b=>before(b,z)))oldHits++
      for(const body of solids)for(const hit of meshes){
        if(hit(body,z))assert.fail(k+' '+st.f+' struck '+body.id+' at '+body.p)
      }
      if(i===n)assert.ok(Math.abs(r[0]-.080-slot.stop)<1e-7)
      frames++
    }
  }
  assert.ok(oldHits>10)
  t.diagnostic(frames+' whole-arm poses on both meshes. Original deck interfered at '+oldHits+' of the 161 entry poses.')
})

test('the last 8 mm of travel lift the deck 3 mm on the upper surface of the footplate',t=>{
  const s=L.rounds[0].find(s=>s.k==='drivein')
  // Each turn-up has two edge points at every station, beginning
  // directly on the stop face. Interpolate between adjacent vertices.
  let peak=0
  for(const side of [-1,1]){
    const v=rendered[1].v,land=[]
    for(let i=0;i<v.length;i+=3)if(v[i]>=slot.stop&&v[i]<slot.stop+slot.run+1e-5&&v[i+1]*side>.04&&v[i+2]>=.005)
      if(land.at(-1)?.[0]!==v[i])land.push([v[i],v[i+2]])
    assert.ok(land.length>2)
    assert.ok(Math.abs(land.at(-1)[0]-land[0][0]-.008)<1e-8)
    assert.ok(Math.abs(land.at(-1)[1]-land[0][1]-.003)<1e-8)
    // Ideal quasi-static push on both lands from virtual work. This
    // excludes rolling losses and is not a claim about tyre adhesion.
    for(let i=1;i<land.length;i++){
      const [x0,z0]=land[i-1],[x1,z1]=land[i]
      const p=[0,0,J.base[2]-(z0+z1)/2]
      const load=immersion(H.bareShell,{p}).apparent
      peak=Math.max(peak,load*(z1-z0)/(x1-x0))
    }
    let checked=0
    for(let j=0;j<=160;j++){
      const st={s,f:.85+j/160*.15},c=copyPose(L,J,D,st)
      const x=c.tail[0]-c.nroot[0]-.080
      if(x>slot.stop+slot.run)continue
      const z=lateLoads(L,J,D,st,c,H).tailDz
      const next=land.findLastIndex(p=>p[0]<x)+1,i=Math.max(1,Math.min(next,land.length-1))
      const [x0,z0]=land[i-1],[x1,z1]=land[i]
      const contact=z+z0+(z1-z0)*(x-x0)/(x1-x0)
      assert.ok(Math.abs(contact-J.base[2])<2e-6)
      if(z<0&&z>-.003)checked++
    }
    assert.ok(checked>15)
  }
  assert.ok(peak>6&&peak<7)
  t.diagnostic('Ideal horizontal push peaks at '+peak.toFixed(2)+' N.')
})

test('both printed skins keep the same open hem while unfolding',()=>{
  const na=6,nv=24
  const grid=new T.CylinderGeometry(.15,.15,.36,nv,na-1,true)
    .rotateZ(Math.PI/2).translate(-.1,0,.15)
  const source=grid.attributes.position.array
  const goal=[]
  for(let i=0;i<na;i++)for(let j=0;j<nv;j++){
    const k=3*(i*(nv+1)+j)
    goal.push(...source.subarray(k,k+3))
  }
  const outer=new T.Mesh(grid),inner=new T.Mesh(grid.clone())
  const K={na,nv,goal,outer,inner,grp:new T.Group(),caps:[],M:{capM:outer.material}}
  slotOnFold(T,K,[0,0,0])
  const hem=K.grp.children[0].geometry
  assert.ok(hem.index.count>0)
  for(const stretch of [.35,.7,1]){
    for(const mesh of [outer,inner]){
      const a=mesh.geometry.attributes.position
      for(let j=0;j<source.length;j+=3)
        a.setXYZ(j/3,stretch*source[j],source[j+1],source[j+2]+(mesh===inner ? .002 : 0))
    }
    K.updateSlot()
    for(const g of [outer.geometry,inner.geometry,hem]){
      const {position,normal,uv}=g.attributes
      if(uv)assert.equal(uv.count,position.count)
      assert.equal(normal.count,position.count)
      assert.ok(normal.array.every(Number.isFinite))
      let back=0,sides=0
      for(const i of g.index.array){
        assert.ok(i<position.count)
        const x=position.getX(i)/stretch,y=Math.abs(position.getY(i)),z=position.getZ(i)
        assert.ok(z>=slot.height||x<=slot.stop+1e-6||y>=slot.half-1e-6)
        if(g===hem){
          if(Math.abs(x-slot.stop)<1e-6&&y<=slot.half+1e-6)back++
          else if(Math.abs(y-slot.half)<1e-6&&x>=slot.stop-1e-6)sides++
          else assert.fail('hem detached from the lower cut')
        }
      }
      if(g===hem)assert.ok(back&&sides)
    }
  }
})
