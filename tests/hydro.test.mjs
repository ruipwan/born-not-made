import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeHydro, env, heads, immersion, body, part } from '../simulator/lineage/hydro.mjs'
import { flow, section, motorLoad } from '../simulator/lineage/slices.mjs'
import { makeFolded } from '../simulator/lineage/folded.mjs'
import { makeMate, kitMass } from '../simulator/lineage/mate.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const program=makeFolded(J,D),mate=makeMate(J,D)
const H=makeHydro(J,D,program,mate.job)
const {abs,PI,sin,cos,sqrt}=Math
const near=(x,y,tol=1e-10)=>assert.ok(abs(x-y)<=tol,`${x} differs from ${y} by ${abs(x-y)}`)
const sum=(xs,f)=>xs.reduce((s,x)=>s+f(x),0)
const zero=[0,0,0]

test('mass budgets are positive and bolted contents do not displace twice',()=>{
  near(env.waterZ,J.read.wl[0])
  near(env.floor,J.tank.zf)
  for(const b of Object.values(H)) {
    near(b.mass,sum(b.parts,p=>p.mass))
    near(b.volume,sum(b.cells,c=>c.volume))
    assert.ok(b.parts.length&&b.parts.every(p=>p.mass>0))
    assert.ok(b.cells.every(c=>c.volume>0&&c.size.every(x=>x>0)))
    assert.ok(b.inertia.every(x=>x>0)&&b.com.every(Number.isFinite))
    const dry=immersion(b,{fluid:'air'}),wet=immersion(b,{level:1})
    near(dry.weight,b.mass*env.g)
    near(dry.force[2],-b.mass*env.g)
    near(dry.buoyancy,0);near(wet.buoyancy,b.volume*env.waterDensity*env.g)
  }
  near(H.base.parts.find(p=>p.name==='Yaw motor').volume,0)
  near(H.base.parts.find(p=>p.name==='Yaw motor').mass,.245)
  near(H.base.parts.find(p=>p.name==='Internal steel').volume,0)
  near(H.pack.mass,sum(['left','right','wrist','link','yoke','base'],id=>H[id].mass))
  near(H.parent.mass,H.head.mass+H.tail.mass)
  near(H.child.mass,H.head.mass+H.shell.mass+H.pack.mass)
  near(H.shell.mass-H.bareShell.mass,D.ballast.L*.001*(env.gelDensity-env.airDensity))
  near(H.shell.volume,H.bareShell.volume)
})

test('print mass, centres and moments come from wet moves only',()=>{
  const {link,yoke}=H, job=program.jobs.Linkage
  near(link.volume,job.volume)
  near(link.mass,job.volume*flow.density)
  near(yoke.volume,mate.job.volume)
  near(yoke.mass,mate.job.volume*flow.density)
  assert.equal(link.parts.length,7)
  assert.ok(link.cells.length<job.moves.length/4)
  for(let j=0;j<3;j++){
    const centroid=sum(job.moves,m=>m.wet?m.d*((m.a[j]+m.b[j])/2-program.layout.origin[j]):0)
    near(link.com[j],centroid*section/job.volume)
  }
  near(link.inertia[0]+link.mass*(link.com[1]**2+link.com[2]**2),program.roll.I)
  near(link.lo[2],-.0288)
  near(link.hi[2],.0288)
  // Full submersion in a gel head does not also include the tank water.
  for(const [b,p] of [[link,program.layout.origin],[yoke,mate.yoke.origin]]){
    const gel=immersion(b,{p,fluid:'gel'})
    near(gel.fraction,1)
    near(gel.buoyancy,env.gelDensity*b.volume*env.g)
    near(gel.force[2],-gel.apparent)
    near(gel.support,b.area[2]*env.yieldPa)
    assert.ok(gel.apparent>0&&gel.apparent<gel.support)
    const weak=immersion(b,{p,fluid:'gel',yieldPa:1})
    assert.ok(weak.support<weak.apparent)
    near(immersion(b,{p,fluid:'water'}).support,0)
    near(immersion(b,{p:[0,0,.33],fluid:'gel'}).support,0)
  }
})

test('rotated displacement, centre of buoyancy and passive drag',()=>{
  const cube=body('Test',[part('Box',5,zero,[2,2,2])],[4,4,4])
  const upright=immersion(cube,{level:-.5})
  near(upright.displaced,2)
  near(upright.centre[2],-.75)
  const angle=PI/8
  const tip=immersion(cube,{p:[2,3,0],q:[sin(angle),0,0,cos(angle)],level:0})
  near(tip.fraction,.5)
  near(tip.centre[0],2);near(tip.centre[1],3);near(tip.centre[2],-sqrt(2)/3)
  // Transform body [1,1,1] to the world vertical. Sum of three
  // independent uniforms on [-1,1] has E|x+y+z| = 13/16.
  const a=Math.acos(1/sqrt(3))/2
  const q=[sin(a)/sqrt(2),-sin(a)/sqrt(2),0,cos(a)]
  const tilted=immersion(cube,{q,level:0})
  near(tilted.fraction,.5);near(tilted.centre[2],-13/16/sqrt(3))
  // A nearly level floating piece must not acquire a spurious torque.
  for(const eps of [1e-5,1e-7,1e-8,1e-9,1e-11]){
    const flat=immersion(cube,{q:[eps,eps,0,1],level:0})
    near(flat.fraction,.5)
    near(flat.centre[2],-.5,1e-8)
    near(flat.centre[0],-eps/3,1e-11)
    near(flat.centre[1], eps/3,1e-11)
  }
  const v=[.3,-.1,.2]
  for(const fluid of ['water','gel']) {
    const r=immersion(H.left,{v,fluid})
    const inverse=immersion(H.left,{v:v.map(x=>-x),fluid})
    assert.ok(r.drag.every((x,i)=>x*v[i]<0))
    for(let i=0;i<3;i++)near(r.drag[i],-inverse.drag[i])
    near(r.force[2],r.drag[2]-r.apparent)
  }
  assert.throws(()=>immersion(cube,{q:[0,0,0,0]}))
})

test('supported positions, motor shaft volumes, sealed base and glass contact',()=>{
  const {base,wrist}=H
  const atBase=immersion(base,{p:[0,0,J.base[2]]})
  near(base.lo[2]+J.base[2],env.floor)
  assert.ok(atBase.apparent>0&&atBase.apparent<.6*env.g)
  const floorCentre=r=>(r.weight*r.com[0]-r.buoyancy*r.centre[0])/r.apparent
  assert.ok(floorCentre(atBase)>-.068&&floorCentre(atBase)<.078)
  const tool=immersion(wrist,{p:[0,0,program.seat.origin[2]]})
  near(wrist.lo[2]+program.seat.origin[2],env.floor)
  assert.ok(floorCentre(tool)>-J.arm.MAG.off&&floorCentre(tool)<0)
  for(const [k,i] of [['left',1],['right',2]]) {
    const b=H[k]
    near(b.mass,.257)
    near(b.lo[2]+program.drives[i].stock[2],env.floor)
    const hardware=sum(b.parts.slice(3),p=>p.volume)
    const old=motorLoad(i,0,env.waterZ,b.mass)
    near(immersion(b).apparent,old-env.waterDensity*env.g*hardware)
    const half=immersion(b,{level:-.021})
    near(half.displaced,(b.volume+.042*.038*.005)/2)
    assert.ok(half.centre[2]<-.021)
  }
  assert.ok(H.right.volume>H.left.volume)
})

// Independent waterplane clipping. Sum the signed volume beneath the
// surface over each triangular face. Partly submerged faces are split
// into a wet triangle, or the full triangle minus its dry corner.
function displacement(points,indices,waterZ) {
  let V=0
  for(let i=0;i<indices.length;i+=3) {
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
    const area=((points[b]-points[a])*(points[c+1]-points[a+1])-
      (points[c]-points[a])*(points[b+1]-points[a+1]))/2
    const [u,v,w]=[waterZ-points[a+2],waterZ-points[b+2],waterZ-points[c+2]].sort((x,y)=>y-x)
    if(u<=0)continue
    if(v<=0)V-=area*u**3/(3*(u-v)*(u-w))
    else {
      V-=area*(u+v+w)/3
      if(w<0)V+=area*w**3/(3*(u-w)*(v-w))
    }
  }
  return V
}

test('Double Wall outer grid and registered tail determine changing draft',()=>{
  const {na,nv,scale,outer}=J.quilt
  const vertices=Float64Array.from(new Int16Array(gunzipSync(Buffer.from(outer,'base64')).buffer),v=>v*scale)
  const triangles=[]
  for(let i=0;i<na-1;i++)for(let j=0;j<nv;j++) {
    const a=i*nv+j,b=i*nv+(j+1)%nv
    triangles.push(a,b,a+nv,a+nv,b,b+nv)
  }
  const {v,t}=J.hull.tail
  for(const level of [.04,.0785,.0805,.090]) {
    const expected=displacement(vertices,triangles,level)
    near(immersion(H.infant,{level}).displaced,expected,6e-10)
    near(immersion(H.head,{level}).displaced,expected,6e-10)
  }
  for(const z of [0,-.003]) {
    const p=[0,0,z]
    near(immersion(H.tail,{p}).displaced,displacement(v,t,env.waterZ-z),6e-10)
    const empty=immersion(H.bareShell,{p}),filled=immersion(H.shell,{p})
    near(empty.displaced,filled.displaced)
    assert.ok(empty.apparent>0&&filled.apparent>empty.apparent)
    assert.ok(empty.displaced<.00134,'a flooded tail only displaces its immersed material and circuits')
  }
  const free=immersion(H.infant)
  assert.ok(free.apparent<0,'without intake water the infant must rise')
  near(-free.apparent/env.g,4.73138836,2e-6)
  const low=heads(J,env.waterZ).head
  near(low.parts.at(-1).mass,J.read.gel_old_L)
  assert.ok(H.head.mass>low.mass)
  near(immersion(H.head).displaced,immersion(low).displaced)
  near(H.folded.parts.at(-1).volume,sum(kitMass(J),b=>b.volume))
})
