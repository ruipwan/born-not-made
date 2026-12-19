import test from 'node:test'
import {fixedShape} from './fixed-shell.mjs'
import T from '../../assets/vendor/three-r147/three.min.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sharedPorts} from './twin-ports.mjs'
import {makeTwins} from './twins.mjs'
import {followGenerations} from './succession.mjs'
import {installSolo,turnAround} from './solo.mjs'
import {parentSolids,childSolids} from './paired.mjs'
import {obbDepth} from './arm-shapes.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const J=sharedPorts({...JSON.parse(read('../doublewall/quilt.json')),fixedPort:true})
const D=JSON.parse(read('../tailcopy/tailcopy.json'))
const program=installSolo(followGenerations(makeTwins(J,D,JSON.parse(read('./physics/shared.json'))),J,D,
  read('../tailcopy/tailcopy_print.gcode').split('\n'),read('../doublewall/quilt_print.gcode').split('\n')),J,D)
const stages=[...program.stages,...program.successions]
const get=(key,f,g=0)=>program.sample({...stages.find(s=>s.key===key),g},f)
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,a+' versus '+b)
const same=(a,b,t)=>a.forEach((v,j)=>near(v,b[j],t))
const toWorld=(p,g)=>[p[0]+g*program.stride,p[1],p[2]]

test('The same assistant travels and extrudes during arm printing only',()=>{
  for(let g=0;g<4;g++){
    const parked=get('printLinkage',1,g).mate
    if(g)same(toWorld(get('approach',0,g).mate.red,g),toWorld(get('flood',1,g-1).mate.red,g-1))
    assert.ok(get('printLinkage',.22,g).mate.fab.head)
    assert.ok(get('printLinkage',.26,g).fab.head)
    for(const s of stages)for(const f of [0,.29,.50,.79,1]){
      const c=get(s.key,f,g),b=c.mate
      assert.equal(b.fab.vac,false)
      assert.ok(!b.air&&!b.holding)
      assert.deepEqual(c.head,[0,0,0])
      assert.equal(c.headDz,0)
      const dome=c.pass?.dome||c.soloDome
      assert.equal(dome.dx,program.stride)
      assert.equal(dome.lift,0)
      assert.equal(dome.open,1)
      assert.equal(c.pass?.gate||0,0)
      if(s.key==='printLinkage')continue
      assert.ok(!b.fab.head&&!b.fab.docked)
      same(b.q,parked.q)
      const offset=s.key==='approach'&&g?1:0
      same(toWorld(b.red,offset),parked.red)
    }
    const end=get('flood',1,g)
    same(end.pass.tail,[program.stride,0,0])
    same(end.cq,get('approach',0,g).q)
    near(end.nroot[0],program.stride+J.base[0])
  }
})
test('The near and far drives arrive separately, with the same cup taking all four transfers',()=>{
  const nearSite=[0,0,0],farSite=[.48,0,Math.PI]
  for(const [key,id,site] of [['seatYoke','yoke',farSite],['seatLinkage','link',nearSite],
    ['insertLeft','left',nearSite],['insertRight','right',farSite]]){
    const pick=get(key,.49)
    same(pick.red,site)
    assert.ok(pick.fab.vac&&pick.held[id])
    assert.equal(Object.values(pick.held).filter(Boolean).length,1)
    assert.equal(pick.physics[id].contact,'Cup A')
    assert.ok(get(key,1).fixed[id])
  }
  for(let i=0;i<=20;i++){
    const f=i/20
    same(get('insertLeft',f).physics.right.p,get('insertLeft',0).physics.right.p)
    same(get('insertRight',f).physics.left.p,get('insertLeft',1).physics.left.p)
  }
  assert.equal(program.replay.drops.left.stage,'insertLeft')
  assert.equal(program.replay.drops.right.stage,'insertRight')
})
test('The axle follows straight strokes and zero-radius pivots with a clear tank margin',()=>{
  const pivot=p=>[p[0]-.110*Math.cos(p[2]),p[1]-.110*Math.sin(p[2]),p[2]]
  const a=pivot(turnAround(J,0))
  let prev=a
  for(let i=1;i<=1000;i++){
    const p=pivot(turnAround(J,i/1000))
    const x=p[0]-prev[0],y=p[1]-prev[1]
    near(-x*Math.sin(p[2])+y*Math.cos(p[2]),0)
    if(Math.abs(p[2]-prev[2])>1e-9)near(Math.hypot(x,y),0)
    // A bounding circle includes the rear tip and the crank in transit.
    assert.ok(p[0]-.34>-.78&&Math.abs(p[1])+.34<1.10)
    if(p[2]!==0&&p[2]!==Math.PI)
      assert.ok(p[0]<-.34||p[0]>.82||p[1]<-.53)
    prev=p
  }
  same(turnAround(J,1),[.48,0,Math.PI])
})
test('Parent arm envelopes clear the waiting child through outbound and return trips',()=>{
  for(const key of ['toYoke','fromYoke','toRight','fromRight']){
    for(let j=0;j<=40;j++){
      const c=get(key,j/40)
      assert.ok(!c.fab.vac&&!c.air)
      const parts=childSolids(J,c)
      for(const a of parentSolids(J,c))for(const b of parts){
        if(a.p.some((x,i)=>Math.abs(x-b.p[i])>.32))continue
        assert.ok(obbDepth(a,b)<1e-6,[key,j,a.id,b.id].join(' '))
      }
    }
  }
})
test('The moving air probe clears the rounded roof during the near drive pickup',()=>{
  // Evaluate the actual roof mesh, including both skins and lip, at
  // each corner of the probe's oriented envelope. Reject triangles by
  // their bounding box before calculating the point-to-triangle distance.
  const {v,i:idx}=fixedShape(J),tris=[]
  const point=i=>new T.Vector3().fromArray(v,3*i)
  for(let j=0;j<idx.length;j+=3){
    const tri=new T.Triangle(point(idx[j]),point(idx[j+1]),point(idx[j+2]))
    const bounds=new T.Box3().setFromPoints([tri.a,tri.b,tri.c]).expandByScalar(.003)
    if(bounds.max.z>.19)tris.push({tri,bounds})
  }
  const q=new T.Vector3()
  for(let i=0;i<=40;i++){
    const c=get('insertLeft',.09+i*.0025)
    const arm=parentSolids(J,c)
    const bar=arm.find(p=>p.id==='tool.return')
    const [x,y,z,w]=bar.r
    for(let j=0;j<8;j++){
      const [u,v,k]=bar.half.map((a,t)=>(j&(1<<t))?a:-a)
      const h=2*(y*k-z*v),r=2*(z*u-x*k),l=2*(x*v-y*u)
      const px=bar.p[0]+u+w*h+y*l-z*r
      const py=bar.p[1]+v+w*r+z*h-x*l
      const pz=bar.p[2]+k+w*l+x*r-y*h
      const p=new T.Vector3(px,py,pz)
      for(const {tri,bounds} of tris){
        if(!bounds.containsPoint(p))continue
        assert.ok(tri.closestPointToPoint(p,q).distanceTo(p)>.003,'Probe within 3 mm of the roof')
      }
    }
  }
})
