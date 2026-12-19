import {station} from './bay-layout.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildKeel,depth,displacement,dock,footprint,waterCheck,waterFootprint} from './port-keel.mjs'
import {sharedPorts} from './twin-ports.mjs'
import {sharedLoad,sharedShellShape} from './twins-shell.mjs'
import {sectionRings} from './shell-layers.mjs'
import {env} from './hydro.mjs'
import T from '../../assets/vendor/three-r147/three.min.js'
import {driveGlass,fitKeel} from './port-surface.mjs'
import {driveSlot,slot} from './drive-slot.mjs'
import {lineTail} from './dock-finish.mjs'
import {portCuff} from './fixed-shell.mjs'

const model=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const J=sharedPorts({...model,fixedPort:true}),head=sharedShellShape(J)
const keel=buildKeel()
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)

test('The two sides of the submerged double wall are closed and wound in opposite directions',()=>{
  const {v,i,outer}=keel,n=v.length/3
  function signedVolume(start,end){
    const directed=new Set(),nodes=new Set()
    let volume=0
    for(let j=start;j<end;j+=3){
      const p=i[j],q=i[j+1],r=i[j+2]
      for(const [l,h] of [[p,q],[q,r],[r,p]]){
        const key=l*n+h
        assert.ok(!directed.has(key),'Duplicate directed edge')
        directed.add(key)
        nodes.add(l)
      }
      const a=3*p,b=3*q,c=3*r
      const det=(k,l)=>(v[b+k]-v[a+k])*(v[c+l]-v[a+l])-(v[b+l]-v[a+l])*(v[c+k]-v[a+k])
      const nz=det(0,1)
      assert.ok(Math.hypot(nz,det(1,2),det(2,0))>1e-11)
      volume+=nz*(v[a+2]+v[b+2]+v[c+2])/6
    }
    for(const key of directed)assert.ok(directed.has((key%n)*n+Math.floor(key/n)),'Open edge')
    assert.equal(nodes.size-directed.size/2+(end-start)/3,2)
    return volume
  }
  const skin=signedVolume(0,outer),voidVolume=signedVolume(outer,i.length)
  assert.ok(skin>0&&voidVolume<0&&skin+voidVolume>0)
  near(skin,keel.envelope)
  near(skin+voidVolume,keel.wall)
})

test('The keel meets both flanks at deck height and leaves the glass wheel track unobstructed',()=>{
  near(J.tank.zf,dock.deck)
  assert.equal(head.keel.v.length,keel.v.length)
  const {v}=head.keel
  let top=-Infinity,bottom=Infinity
  for(let j=2;j<v.length;j+=3){
    top=Math.max(top,v[j])
    bottom=Math.min(bottom,v[j])
  }
  near(top,J.tank.zf)
  near(bottom,dock.deck-depth)
  assert.ok(bottom-dock.bottom>.033)
  assert.ok(dock.deck-dock.glass-(dock.water+dock.wave)>.0189)
  const edge=footprint()
  near(Math.min(...edge.map(([x])=>x)),.020)
  near(Math.max(...edge.map(([x])=>x)),.460)
  const feet=new Set()
  for(let j=0;j<head.outer;j++){
    const p=head.i[j]*3
    if(Math.abs(head.v[p+2]-top)<1e-7)feet.add(head.v[p]+','+head.v[p+1])
  }
  assert.equal(feet.size,218)
  const lands=edge.filter(([x,y])=>x>=.047-1e-8 && x<=.433+1e-8)
  assert.equal(lands.length,feet.size)
  for(const [x,y] of lands){
    near(Math.abs(y),.159)
    assert.ok(feet.has(Math.fround(x)+','+Math.fround(y)),'Wall foot gap at '+[x,y])
  }
})

for(const rear of [false,true])test('Glass cutouts coincide with all '+(rear?9:5)+' sealed bases',()=>{
  const tank={x0:-1,x1:11,y0:-1,y1:rear?station.bank:1},stride=2.4,count=5
  const deck=driveGlass(T,new T.Scene(),tank,stride,count,rear?station:null)
  const p=deck.geometry.attributes.position,top=new Set()
  near(deck.position.z,dock.deck-dock.glass)
  let area=0
  for(let j=0;j<p.count;j+=3){
    const a=j,b=j+1,c=j+2
    if([a,b,c].some(k=>Math.abs(p.getZ(k)+deck.position.z-dock.deck)>1e-8))continue
    for(const k of [a,b,c])top.add(p.getX(k)+','+p.getY(k))
    area+=((p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-
           (p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a)))/2
  }
  let expected=(tank.x1-tank.x0)*(tank.y1-tank.y0)
  const edge=footprint()
  for(let i=0;i<edge.length;i++){
    const [x,y]=edge[i],[u,v]=edge[(i+1)%edge.length]
    expected-=(rear?2*count-1:count)*(x*v-y*u)/2
    if(rear)for(let bay=0;bay<count-1;bay++)assert.ok(top.has(Math.fround(x+bay*stride+station.x)+','+Math.fround(y+station.y)))
    for(let bay=0;bay<count;bay++)assert.ok(top.has(Math.fround(x+bay*stride)+','+Math.fround(y)))
  }
  near(area,expected,1e-6)
})

test('The rendered underside contains only the two closed sheets, with no raised trim',()=>{
  const group=new T.Group()
  fitKeel(T,group,head.keel,[])
  assert.deepEqual(group.children.map(o=>o.name),['Lower lining','Immersed double wall'])
  const {v,i,outer}=head.keel
  for(const [k,mesh] of group.children.entries()){
    const g=mesh.geometry
    assert.equal(g.attributes.position.array,v)
    assert.deepEqual(g.index.array,k===0?i.subarray(outer):i.subarray(0,outer))
    assert.equal(mesh.children.length,0)
    let highest=-Infinity
    for(const index of g.index.array)highest=Math.max(highest,v[index*3+2])
    near(highest,dock.deck-(k===0?.006:0))
    assert.ok(mesh.material.transparent&&!mesh.material.depthWrite)
  }
})

test('The crown descends in one arc from the head apex through the tail, with no saddle at the joint',()=>{
  const {tail,stations,tailEnd}=J.hull,m=head.sectionSize
  const ring=tailEnd.length/3
  const points=[]
  // Walk from the welded tail pole to the head, sharing the joint just once.
  const add=(v,j)=>{
    near(v[3*j+1],0)
    points.push([v[3*j],v[3*j+2]])
  }
  for(let k=0;k<stations.length-1;k++)add(tail.v,k*ring+ring/2)
  const join=points.length
  for(let k=0;k<=54;k++)add(head.v,k*m+(m-1)/2)
  const slopes=points.slice(1).map(([x,z],k)=>{
    assert.ok(x>points[k][0]&&z>points[k][1])
    return (z-points[k][1])/(x-points[k][0])
  })
  for(let k=1;k<slopes.length;k++)assert.ok(slopes[k]<slopes[k-1],'Crown bends back at '+k)
  // The neighbouring chords differ by less than a quarter degree.
  assert.ok(Math.atan(slopes[join-1])-Math.atan(slopes[join])<Math.PI/720)
})

test('The slotted tail is closed across the two skins and registers at both docking faces',()=>{
  const {v,t}=driveSlot(J.hull.tail)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setIndex(t)
  const wall=new T.Mesh(g,new T.MeshStandardMaterial())
  const lining=lineTail(T,wall)
  assert.equal(lineTail(T,wall),lining)
  assert.equal(wall.children.length,1)
  const q=lining.geometry.attributes.position.array,n=q.length/6
  assert.deepEqual(q.subarray(0,3*n),g.attributes.position.array)
  const records=new Map()
  const coord=k=>q.slice(3*k,3*k+3)
  for(let i=0;i<n;i++){
    records.set(coord(i).join(),i)
    const [x,y,z]=coord(n+i)
    assert.ok(z>=slot.keel-1e-7)
    if(z<slot.height&&x>slot.stop+1e-7)assert.ok(Math.abs(y)>=slot.half-1e-7)
  }
  const inner=portCuff(J,.008)
  for(const [k,[x,y,z]] of portCuff(J).entries()){
    for(const s of [1,-1]){
      const i=records.get([x,s*y,z].join())
      assert.ok(i!=null,'Missing joint at '+[x,s*y,z])
      const [X,Y,Z]=inner[k]
      const p=coord(n+i)
      assert.deepEqual([...p],[X,s*Y||0,Z])
    }
  }
  // Each boundary segment is closed by a pair of triangles. In
  // particular the short turn at the slot must never fold through itself.
  const caps=lining.geometry.index.array.subarray(t.length)
  const normal=k=>{
    const points=Array.from(caps.subarray(k,k+3),i=>new T.Vector3().fromArray(q,3*i))
    return T.Triangle.getNormal(...points,new T.Vector3())
  }
  for(let i=0;i<caps.length;i+=6)assert.ok(normal(i).dot(normal(i+3))>.95)
  const indices=t.concat([...lining.geometry.index.array]),edges=new Set()
  for(let j=0;j<indices.length;j++){
    const a=indices[j],b=indices[j%3===2?j-2:j+1],key=a*2*n+b
    assert.ok(a!==b&&!edges.has(key))
    edges.add(key)
  }
  for(const key of edges)assert.ok(edges.has((key%(2*n))*2*n+Math.floor(key/(2*n))))
  assert.equal(2*n-edges.size/2+indices.length/3,2)
})

test('Freeboard is 30 mm at rest. Wave risk begins 3 mm before the static spill level',()=>{
  const rest=waterCheck()
  near(rest.water,J.WL)
  near(rest.freeboard,.030)
  near(rest.clearance,.027)
  for(const [delta,wet,spill] of [[-10,false,false],[0,false,false],[26.99,false,false],
    [27,false,true],[29.99,false,true],[30,true,true],[41,true,true]]){
    const s=waterCheck(delta)
    assert.equal(s.wet,wet)
    assert.equal(s.spill,spill)
    near(s.clearance,dock.deck-s.water-dock.wave)
  }
})

// Integrate sections of the actual outer triangles independently from
// the frustum formula. The sealed inner space also displaces water.
function integrated(water){
  const shell={v:keel.v,i:keel.i.subarray(0,keel.outer)}
  const count=512,h=(water-dock.deck+depth)/count
  let volume=0
  for(let k=0;k<count;k++){
    const loops=sectionRings(shell,water-h*(k+.5))
    assert.equal(loops.length,1)
    const loop=loops[0]
    let [x,y]=loop.at(-1)
    for(const [X,Y] of loop){
      volume+=(y*X-x*Y)*h*.5
      x=X;y=Y
    }
  }
  return volume
}

test('Displacement follows the measured outer envelope up to the underside of the deck',()=>{
  near(displacement(dock.bottom),0)
  near(displacement(dock.deck+.010),keel.envelope)
  for(const level of [-.09,dock.water,dock.water+dock.wave,dock.deck]){
    near(displacement(level),integrated(level),5e-8)
  }
  assert.ok(keel.wet>0&&keel.wet<keel.envelope)
})

test('The projected water boundary tracks the sliced hull throughout the wave allowance',()=>{
  const shell={v:keel.v,i:keel.i.subarray(0,keel.outer)}
  for(const level of [dock.water-dock.wave,dock.water,dock.water+dock.wave]){
    const [ring]=sectionRings(shell,level)
    for(const [x,y] of waterFootprint(level)){
      assert.ok(ring.some(([a,b])=>Math.hypot(x-a,y-b)<.0001),'Water boundary mismatch above 0.1 mm')
    }
  }
})

test('Internal fill and occupied volume cannot change the external buoyancy of a fixed bay',()=>{
  for(const [occupied,fill] of [[0,undefined],[.001,.066],[.002,.0805]]){
    const load=sharedLoad(J,{},{area:.14,initialDisplaced:0},[{fluid:'gel',displaced:occupied}],fill)
    near(load.volumes.keelWet,keel.wet)
    near(load.volumes.keelEnvelope,keel.envelope)
    near(load.displaced,keel.wet)
    near(load.buoyancy,keel.wet*env.waterDensity*env.g)
    near(load.apparent,load.weight-load.buoyancy)
  }
})

test('Profile has a low pole and two fixed, swept jambs that return to the deck',()=>{
  const {v,sectionSize:m}=head
  const tip=J.hull.tail.v.slice(0,3)
  near(tip[0],-.472);near(tip[1],0);near(tip[2],.101)
  const side=portCuff(J)
  const extremum=Math.min(...side.map(p=>p[0]))
  assert.ok(extremum<-.066&&extremum>-.069)
  const gap=.80+extremum-(.48-extremum)-.168
  assert.ok(gap>.016,'No turning room for both wheels')
  near(v[0],.047);near(v[3*108*m],.433,3e-8)
  near(v[3*((m-1)/2)],.083)
  for(let j=0;j<m;j++)near(v[3*j]+v[3*(108*m+j)],.480,5e-8)
  const sideX=z=>side.reduce((a,b)=>Math.abs(a[2]-z)<Math.abs(b[2]-z)?a:b)[0]
  assert.ok(sideX(.11)<-.055 && sideX(.25)<-.001)
  assert.ok(sideX(.32)>.040 && sideX(.32)<.063)
})

import {flankSection,profileGeometry} from './profile-cut.mjs'
import {sideCut} from './side-landing.mjs'
test('Side returns are closed on both sides of each mouth and stay clear of the wheel channel',()=>{
  const {v,i,volume}=head.lands,edges=new Set(),n=v.length/3
  assert.ok(volume>0)
  for(let a=0;a<v.length;a+=3){
    assert.ok(Math.abs(v[a+1])>=slot.half+.002)
    assert.ok(v[a+2]>=dock.deck-1e-8&&v[a+2]<-.011)
  }
  for(let k=0;k<i.length;k++){
    const a=i[k],b=i[k%3===2?k-2:k+1]
    assert.ok(a!==b&&!edges.has(a*n+b))
    edges.add(a*n+b)
  }
  for(const e of edges)assert.ok(edges.has((e%n)*n+Math.floor(e/n)))
  assert.equal(n-edges.size/2+i.length/3,8)
  for(const y of [0,slot.half,-slot.half])assert.deepEqual(flankSection(head.lands,()=>y),[])
})
test('The actual tail, membrane and base touch in every sampled flank cut',()=>{
  const {v,t}=driveSlot(J.hull.tail),g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(t)
  const wall=new T.Mesh(g,new T.MeshStandardMaterial())
  const liner=lineTail(T,wall).geometry
  const tail={v:liner.attributes.position.array,i:[...t,...liner.index.array]}
  for(const c of [1,-1]){
    for(const y of [.095,.110,sideCut,.145,.150]){
      const cut=m=>flankSection(m,()=>y*c)
      const bands=cut(head.lands)
      assert.equal(bands.length,2)
      const tailFoot=cut(tail).flat().filter(([x,z])=>z<0)
      const end=Math.max(...tailFoot.map(p=>p[0]))
      const joint=bands.find(r=>r[0][0]<.1)
      near(end,Math.min(...joint.map(p=>p[0])))
      const bottom=a=>Math.min(...a.filter(([x])=>Math.abs(x-end)<1e-7).map(p=>p[1]))
      near(bottom(tailFoot),bottom(joint))
      const contact=joint.filter(([x,z])=>Math.abs(z-dock.deck)<1e-7)
      const keelFace=cut(head.keel).flat().filter(([x,z])=>Math.abs(z-dock.deck)<1e-7)
      assert.ok(Math.max(...contact.map(p=>p[0]))>=Math.min(...keelFace.map(p=>p[0]))+.007)
      const far=bands.find(r=>r!==joint)
      near(.48-end,Math.max(...far.map(p=>p[0])),5e-8)
    }
  }
  const end=d=>Math.max(...d.tail.flat().filter(([x,z])=>z<0).map(p=>p[0]))
  near(end(profileGeometry(head,wall)),head.lands.start)
  near(end(profileGeometry(head,wall,true)),slot.stop)
})
