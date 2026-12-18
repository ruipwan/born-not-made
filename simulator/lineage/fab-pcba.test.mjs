import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {boardLayout,makePCBA,layerNames} from './fab-pcba.mjs'

const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const bounds=node=>new T.Box3().setFromObject(node)
test('Six bottom terminals register with the cartridge grid and their own escape vias',()=>{
  for(const key of ['core','reader']){
    const {lands,vias}=boardLayout(key)
    assert.deepEqual(lands.map(p=>p.net),['GND','VIN','SCL','SDA',...(key==='core'?['IO1','IO2']:['S−','S+'])])
    assert.deepEqual(lands.map(p=>[p.x,p.y]),[-3.75,0,3.75].flatMap(x=>[-2.2,2.2].map(y=>[x,y])))
    for(const p of lands)for(const [x,y] of [p.to,...(p.route?[p.route.at(-1)]:[])]){
      assert.ok(vias.some(q=>q.x===x&&q.y===y&&q.net===p.net))
    }
    for(const [i,a] of vias.entries())for(const b of vias.slice(i+1)){
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=.375-1e-8)
    }
  }
})
test('Package bodies, plated leads and the status lamp clear adjacent bodies',()=>{
  for(const key of ['core','reader']){
    const {parts}=boardLayout(key)
    assert.equal(new Set(parts.map(p=>p.ref)).size,parts.length)
    const lamp={ref:'LED',x:-7.04,y:7.04,w:1.3,d:1.18}
    for(const a of parts){
      assert.ok(Math.abs(a.x)+a.w/2<8.2&&Math.abs(a.y)+a.d/2<8.2&&a.h<1.5)
      if(a.kind==='qfp')assert.equal(a.pads.length,4*a.n)
      for(const b of [...parts,lamp])if(a!==b)for(const f of [a,...a.pads]){
        assert.ok(Math.max(Math.abs(f.x-b.x)-(f.w+b.w)/2,Math.abs(f.y-b.y)-(f.d+b.d)/2)>.02,a.ref+' / '+b.ref)
      }
    }
  }
})
test('Board stack returns to the cartridge datum after a section or reverse population seek',()=>{
  for(const key of ['core','reader']){
    const {group,pose,layers}=makePCBA(T,key,true)
    assert.deepEqual(layers.map(q=>q.name),layerNames)
    near(bounds(group).min.z,-.74)
    near(bounds(group).max.x,8.62)
    near(bounds(group).min.x,-8.62)
    pose({explode:1,populate:0})
    near(bounds(group).min.z,-5.54)
    assert.ok(!group.getObjectByName('L1').visible)
    for(let i=1;i<layers.length;i++)assert.ok(bounds(layers[i-1]).min.z>bounds(layers[i]).max.z)
    pose()
    near(bounds(group).min.z,-.74)
    group.traverse(node=>{
      if(node.isMesh)assert.ok(node.userData.electronics&&node.geometry.attributes.position.array.every(Number.isFinite))
    })
    assert.ok(group.getObjectByName('L1').visible)
  }
})
test('Inductor feet seat on the two paste lands and the vacuum tool sees a flat 1.445 mm top',()=>{
  const {group,pose}=makePCBA(T,'core',true),L1=group.getObjectByName('L1')
  const paste=group.getObjectByName('L1 terminal paste · tin')
  const ref=bounds(L1)
  near(ref.min.z,bounds(paste).max.z)
  near((ref.min.x+ref.max.x)/2,.65)
  near((ref.min.y+ref.max.y)/2,5.6)
  L1.position.z=1
  near(bounds(L1).min.z-bounds(paste).max.z,1)
  L1.position.z=0;pose();group.updateMatrixWorld(true)
  const hit=new T.Raycaster(new T.Vector3(.65,5.6,2.1),new T.Vector3(0,0,-1)).intersectObject(L1,true)
  near(hit[0].point.z,1.445)
})
test('Both installed PCBs meet the casing shelf and clear the optical lid',async()=>{
  const {hardware}=await import('./bench-hardware.mjs')
  const h=hardware(T,true)
  for(const key of ['core','reader']){
    const re=key==='core'?'Controller':'Sensor reader'
    const {g}=h.capsule(new T.Scene(),{key,name:re})
    const pcb=g.getObjectByName(re+' PCBA')
    g.updateMatrixWorld(true)
    const b=bounds(pcb)
    near(b.min.z,-.00308)
    near(b.max.x-b.min.x,.01724)
    assert.ok(b.max.z<-.000748)
  }
})
test('Placed power stage clears all five MLCC bodies throughout the transfer',async()=>{
  const {boardPose}=await import('./fab-board.mjs')
  const {parts}=boardLayout()
  const block=parts.find(p=>p.ref==='L1')
  const caps=parts.filter(p=>/^C[1-5]$/.test(p.ref))
  assert.equal(caps.length,5)
  for(let i=0;i<=100;i++){
    const {slide,lift,retreat}=boardPose('smt',i/100)
    for(const c of caps)assert.ok(Math.abs(block.x+slide-c.x)>(block.w+c.w)/2||lift+.098>c.h)
    if(retreat>0){near(lift,0);near(slide,0)}
  }
})
