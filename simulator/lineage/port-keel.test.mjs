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
  for(const [x,y] of edge){
    if(Math.abs(y)<.147-1e-8)continue
    assert.ok(feet.has(Math.fround(x)+','+Math.fround(y)),'Wall foot gap at '+[x,y])
  }
})

test('All five actual glass cutouts coincide with the rim without a face covering any opening',()=>{
  const tank={x0:-1,x1:11,y0:-1,y1:1},stride=2.4,count=5
  const deck=driveGlass(T,new T.Scene(),tank,stride,count)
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
    expected-=count*(x*v-y*u)/2
    for(let bay=0;bay<count;bay++)assert.ok(top.has(Math.fround(x+bay*stride)+','+Math.fround(y)))
  }
  near(area,expected,1e-6)
})

test('Both lower seam rolls clear the glass and remain below every wheel contact',()=>{
  const group=new T.Group(),cut=footprint()
  fitKeel(T,group,head.keel,[])
  const seams=group.children.filter(mesh=>mesh.name==='Lower rolled seam')
  assert.equal(seams.length,2)
  const corners=group.children.filter(mesh=>mesh.name==='Corner bond')
  assert.equal(corners.length,4)
  // Each bay uses the same translated polygon, checked against the
  // extruded glass above. Cast a horizontal ray through each seam vertex.
  for(const mesh of [...seams,...corners]){
    const p=mesh.geometry.attributes.position
    assert.ok(p.count>0)
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
      if(mesh.name==='Corner bond'){
        assert.ok(Math.abs(y)>.138)
        if(z>=dock.deck)continue
      }else assert.ok(z<dock.deck-.0003,'Seam fouls the deck contact plane')
      let inside=false,[a,b]=cut.at(-1)
      for(const [c,d] of cut){
        if((d>y)!==(b>y)&&x<c+(a-c)*(y-d)/(b-d))inside=!inside
        a=c;b=d
      }
      assert.ok(inside,'Seam crosses a glass cutout at '+[x,y,z])
    }
  }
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
