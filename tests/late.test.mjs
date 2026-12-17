import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makePaired } from '../simulator/lineage/paired.mjs'
import { makeLineage, copyPose } from '../simulator/lineage/relay.mjs'
import { armShapes } from '../simulator/lineage/arm-shapes.mjs'
import { env, makeHydro, immersion } from '../simulator/lineage/hydro.mjs'
import { lateLoads, paceGlide, outlines } from '../simulator/lineage/late.mjs'

const data=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=data('doublewall/quilt.json'),D=data('tailcopy/tailcopy.json')
const P=makePaired(J,D),H=makeHydro(J,D,P,P.mate.job)
const L=paceGlide(makeLineage(J,D,P))
const stage=(k,g=0)=>L.rounds[g].find(s=>s.k===k)
const run=(s,f,c)=>lateLoads(L,J,D,{s,f},c,H)
const at=(k,f)=>run(stage(k),f)
const get=(s,id)=>s.bodies.find(b=>b.id===id)
const eq=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' ≠ '+b)
const unpack=x=>new Int16Array(gunzipSync(Buffer.from(x,'base64')).buffer)

test('late plan envelopes enclose the outer vertices and complete folded arm',()=>{
  const contains=(poly,x,y)=>{
    let a=poly.at(-1)
    for(const b of poly){
      assert.ok((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])>=-1e-10)
      a=b
    }
  }
  const q=unpack(J.quilt.outer),v=J.hull.tail.v
  for(let i=0;i<q.length;i+=3)contains(outlines.head,q[i]*J.quilt.scale,q[i+1]*J.quilt.scale)
  for(let i=0;i<v.length;i+=3)contains(outlines.tail,v[i],v[i+1])
  for(const {p,r:[x,y,z,w],half:[a,b,c]} of armShapes(J,[0,0,0],L.waiting.cq)){
    for(const i of [-a,a])for(const j of [-b,b])for(const k of [-c,c]){
      contains(outlines.pack,
        p[0]+i*(1-2*y*y-2*z*z)+2*j*(x*y-w*z)+2*k*(x*z+w*y),
        p[1]+2*i*(x*y+w*z)+j*(1-2*x*x-2*z*z)+2*k*(y*z-w*x))
    }
  }
})

test('sampled sweeps check docked B, previous parents, standalone arm, walls and child',t=>{
  let min=Infinity,count=0
  for(const s of L.sequence)if(s.source!=='fab'){
    const n=['drivein','return','lane','unpark'].includes(s.k)?192:32
    for(let i=0;i<=n;i++){
      const r=run(s,i/n)
      count++
      min=Math.min(min,r.minGap)
      assert.ok(r.ok,s.k+' '+i+' '+r.pair.join(' / ')+' '+r.minGap)
      for(const b of r.bodies){
        eq(b.parts.reduce((x,p)=>p.mass+x,0),b.mass)
        eq(b.weight,b.mass*env.g)
        assert.ok(b.normal>=0&&b.support>=0&&b.drive>=0&&b.buoyancy>=0)
        assert.ok([...b.p,...b.v,...b.drag].every(Number.isFinite))
      }
    }
  }
  assert.ok(min>.00095)
  t.diagnostic(count+' samples over '+L.rounds.length+' generations, tightest external plan gap '+(min*1000).toFixed(3)+' mm')
  // Move the free arm into the parked mate. A missing collision check
  // would allow both solids to occupy this same place.
  const s=stage('lane'),f=.4,c=copyPose(L,J,D,{s,f})
  const clash=run(s,f,{...c,nroot:[.95,.88,Math.PI]})
  assert.ok(!clash.ok&&clash.minGap<-.05)
})

test('kit pickup is supported in gel, mass follows the pockets through cure',()=>{
  const first=at('kit',.2),second=at('kit',.7)
  assert.equal(get(first,'pump').contact,'Cup A')
  assert.equal(get(second,'controller').contact,'Cup A')
  const cured=at('cure',1),start=at('birth_a',0)
  let m=get(cured,'infant').mass
  for(const k of ['pump','controller']){
    const body=get(cured,k)
    assert.ok(body.support>0&&body.yieldLimit>=body.support)
    m+=body.mass
    assert.equal(get(start,k),undefined)
  }
  eq(m,get(start,'infant').mass)
  assert.ok(get(start,'infant').support<=get(start,'infant').yieldLimit)
})

// Signed volume under a plane by clipping every outer triangle. For a
// submerged triangle, projected area times mean depth gives its integral.
// A partially wet triangle is split on its two waterline crossings.
function waterVolume(K,O,z) {
  function corner(i,j){
    const p=3*(K.nv*i+j%K.nv)
    return [O[p]*K.scale,O[p+1]*K.scale,z-O[p+2]*K.scale]
  }
  function integrate(a,b,c){
    const q=[]
    let u=c
    for(const v of [a,b,c]){
      if((u[2]>0)!==(v[2]>0)){
        const t=u[2]/(u[2]-v[2])
        q.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,0])
      }
      if(v[2]>0)q.push(v)
      u=v
    }
    let result=0
    for(let i=2;i<q.length;i++){
      const [x,y,z]=q[0],[l,m,n]=q[i-1],[p,r,t]=q[i]
      result+=((l-x)*(r-y)-(m-y)*(p-x))*(z+n+t)/6
    }
    return result
  }
  let V=0
  for(let i=0;i<K.na-1;i++)for(let j=0;j<K.nv;j++){
    const a=corner(i,j),b=corner(i,j+1),c=corner(i+1,j),d=corner(i+1,j+1)
    V+=integrate(a,b,c)+integrate(c,b,d)
  }
  return Math.abs(V)
}

test('lip release has a gravity transient and follows displaced volume of the actual changing skin',()=>{
  const K=J.nbk,s=stage('birth_d'),d=unpack(K.data),o=new Int16Array(K.na*K.nv*3)
  const f=k=>(k-J.fr.nbi[s.i0])/(J.fr.nbi[s.i1-1]-J.fr.nbi[s.i0])
  const prior=run(s,f(225)),fall=run(s,f(226.06)),settled=run(s,f(227))
  assert.ok(prior.review&&get(prior,'infant').lipDemand>J.r2.lip.load_N)
  assert.ok(fall.dz<0&&get(fall,'infant').v[2]<0)
  assert.ok(settled.dz<-.023&&get(settled,'infant').normal===0)
  for(let i=0;i<=260;i++){
    for(let n=0;n<o.length;n++)o[n]+=d[i*o.length+n]
    if(i<227)continue
    const r=run(s,f(i))
    const m=waterVolume(K,o,r.waterZ-r.dz)*env.waterDensity
    eq(m,H.infant.mass,.005)
    for(let j=2;j<o.length;j+=3)assert.ok(o[j]*K.scale+r.dz>=r.floor)
  }
  eq(at('birth_d',1).dz,at('free',0).dz)
  assert.ok(at('free',0).dz>.055)
})

test('dry head cannot rest, glide respects jet limit, water intake precedes gel exchange',()=>{
  assert.ok(immersion(H.infant).apparent < -46)
  let clock=0
  for(const s of L.sequence){eq(s.r0,clock);clock+=s.real}
  eq(clock,L.real)
  let previous=-Infinity,pressure=0
  for(const k of ['free','position'])for(let i=0;i<=100;i++){
    const r=at(k,i/100),b=get(r,'infant')
    assert.ok(r.glideX>=previous-1e-9)
    previous=r.glideX
    if(b.jetLimit){
      eq(b.weight,b.buoyancy,1e-7)
      eq(b.normal,0)
      assert.ok(b.drive<=b.jetLimit)
      pressure=Math.max(pressure,b.drive)
    }
  }
  assert.ok(pressure>5e-6)
  eq(previous+J.read.nb_dock_tdx,L.stride)
  const rest=at('position',1),b=get(rest,'infant')
  eq(rest.dz-.01395,J.tank.zf)
  assert.ok(b.normal>.96&&b.normal<1.01&&b.parts.at(-1).mass>4.9)
  const end=get(at('relay_gel',1),'infant')
  assert.equal(end.contact,'Dock')
  assert.ok(!end.parts.some(p=>p.name==='Water in bowl'))
  assert.ok(end.parts.some(p=>p.name==='Replacement gel'&&p.mass>5.3))
  const impossible=run({...stage('free'),real:60},.5)
  assert.equal(impossible.ok,false)
})

test('new tail sinks, contacts glass, transfers reaction to axle and takes ballast',()=>{
  const s=stage('tail_birthd'),during=run(s,.5065),after=at('aside',.5)
  const loose=get(after,'shell')
  assert.equal(get(during,'shell').contact,'Sinking')
  assert.ok(get(during,'shell').v[2]<0&&during.tailDz<0)
  eq(after.tailDz-.012,J.tank.zf)
  eq(loose.normal,loose.weight-loose.buoyancy)
  assert.ok(loose.normal>7.8)
  eq(at('lane',.5).headDz-.01395,J.tank.zf)
  const mounted=at('drivein',1),full=at('ballast',1)
  eq(mounted.tailDz,0)
  eq(get(mounted,'shell').normal,0)
  eq(get(mounted,'pack').normal,get(after,'pack').normal+get(mounted,'shell').support)
  eq(get(full,'shell').mass,H.shell.mass)
  eq(get(full,'pack').normal-get(mounted,'pack').normal,(H.shell.mass-loose.mass)*env.g)
  eq(at('return',1).headDz,0)
})
