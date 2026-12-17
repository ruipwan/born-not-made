import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parentSolids,childSolids} from '../simulator/lineage/paired.mjs'
import {motorShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {solveTip} from '../simulator/lineage/reach.mjs'
import {twinDrives,twinDrivePose} from '../simulator/lineage/twins-drives.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'

const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const D=JSON.parse(readFileSync(new URL('../simulator/tailcopy/tailcopy.json',import.meta.url)))
const P=makeTwins(J,D),pickup=P.stages.find(s=>s.key==='insertRight')
const {hypot,abs,PI}=Math
const yaw=-PI/2
const withoutDrives=c=>childSolids(J,c).filter(p=>!p.id.startsWith('left.')&&!p.id.startsWith('right.'))
const child=withoutDrives(P.plan(pickup,0))
const item=(a,id)=>a.find(s=>s.id===id)
const distance=(a,b)=>hypot(...a.map((x,i)=>x-b[i]))

test('left arm clears both the top magnet and the seated linkage before collecting the motor',t=>{
  const stage=P.stages.find(s=>s.key==='seatLinkage')
  const cuff=checkMesh(rimSurfaces(J))
  for(let j=0;j<=400;j++){
    const a=parentSolids(J,P.plan(stage,j/400))
    for(const x of a)if(cuff(x))assert.fail(x.id+' hit the cuff at '+j/400)
  }
  // The released pad crosses the diagonal at an oblique angle. The old
  // collision window occupied less than one thousandth of the stage.
  let gap=1
  for(let j=0;j<=400;j++){
    const c=P.plan(stage,.95+j*.000075)
    const lip=item(parentSolids(J,c),'tool.lip'),rail=item(childSolids(J,c),'link.CF')
    gap=Math.min(gap,-obbDepth(lip,rail))
  }
  assert.ok(gap>.001)
  t.diagnostic('Minimum sampled pad-to-CF clearance '+(gap*1000).toFixed(3)+' mm')
})

test('parked drives clear both prints, the chassis and the two printing arms',t=>{
  const parked=twinDrives.flatMap(({stock},i)=>motorShapes(i+1,stock,yaw))
  let gap=Infinity
  for(const stage of P.stages.slice(0,pickup.step))for(let j=0;j<=50;j++){
    const c=P.plan(stage,j/50)
    for(const x of [...withoutDrives(c),...parentSolids(J,c),...parentSolids(J,c.mate)])for(const y of parked){
      if(abs(x.p[0]-y.p[0])>.25||abs(x.p[1]-y.p[1])>.25||abs(x.p[2]-y.p[2])>.25)continue
      const d=-obbDepth(x,y)
      assert.ok(d>.005,stage.key+' '+x.id+' near '+y.id+' at '+j/50)
      gap=Math.min(gap,d)
    }
  }
  t.diagnostic('Minimum sampled parking clearance '+(gap*1000).toFixed(2)+' mm')
})

test('mirrored drives start on the floor and each pad makes contact before lifting',()=>{
  const rest=solveTip([.123,0,.130],0,0,0)
  for(const f of [0,1]){
    const {a,b}=twinDrivePose(f)
    for(const p of [a,b]){
      assert.ok(distance(p.q,rest.q)<1e-10&&abs(p.wrist)<1e-10&&p.grip===0)
    }
  }
  for(let j=0;j<=500;j++){
    const f=j/500,s=twinDrivePose(f)
    assert.equal(s.held,f>=.28&&f<.74)
    assert.equal(s.fixed,f>=.74)
    assert.ok(abs(s.left[0]+s.right[0]-.480)<1e-10)
    assert.ok(abs(s.left[2]-s.right[2])<1e-10&&abs(s.left[1]-s.right[1])<1e-10)
    for(const [i,id,p] of [[1,'left',s.a],[2,'right',s.b]]){
      assert.ok(p.error<1e-8)
      assert.deepEqual(p.red,i===1?[0,0,0]:[.48,0,PI])
      if(f<=.30)assert.ok(distance(s[id],twinDrives[i-1].stock)<1e-9)
      if(f>=.72)assert.ok(distance(s[id],twinDrives[i-1].target)<1e-9)
      const drive=motorShapes(i,s[id],yaw)
      const foot=item(drive,id+'.foot')
      const floor=foot.p[2]-foot.half[2]
      assert.ok(floor>=J.tank.zf-1e-9)
      if(!s.held&&!s.fixed)assert.ok(abs(floor-J.tank.zf)<1e-9)
      if(s.held){
        const lip=item(parentSolids(J,p),'tool.lip')
        const [x,y,z]=s[id],offset=i===1?.006:-.006
        assert.ok(distance([x+offset,y,z],[lip.p[0],lip.p[1],lip.p[2]-lip.half[2]])<1e-8)
      }
      if(f>=.72){
        assert.ok(abs(obbDepth(foot,item(child,'yoke.'+id)))<1e-9)
        const cap=item(child,i===1?'link.A-.cap':'link.AB')
        assert.ok(abs(obbDepth(item(drive,id+'.output'),cap))<1e-9)
      }
    }
  }
})

test('both arms retract clear of the installed parts and each other',t=>{
  let closest=1,needle=1
  const cuff=checkMesh(rimSurfaces(J)),wall=checkMesh([sharedShellShape(J)])
  const check=(x,y)=>{
    if(abs(x.p[0]-y.p[0])>.25||abs(x.p[1]-y.p[1])>.25||abs(x.p[2]-y.p[2])>.25)return 1
    const gap=-obbDepth(x,y)
    if(gap < -1e-8)assert.fail(x.id+' crossed '+y.id+' by '+(-gap)+' m')
    return gap
  }
  for(let j=0;j<=400;j++){
    const s=P.plan(pickup,j/400),a=parentSolids(J,s),b=parentSolids(J,s.mate)
    // Check both against the cuff in their own local coordinates.
    for(const x of [...a,...parentSolids(J,{...s.mate,red:[0,0,0]})]){
      if(cuff(x))assert.fail(x.id+' hit the rear cuff at '+j/400)
    }
    const motors=[...motorShapes(1,s.physics.left.p,yaw),...motorShapes(2,s.physics.right.p,yaw)]
    for(const x of [...a,...b,...motors])if(wall(x))assert.fail(x.id+' hit the wall at '+j/400)
    for(const x of motors)for(const y of child)check(x,y)
    for(const x of a)for(const y of b)check(x,y)
    for(const x of [...a,...b]){
      for(const y of child)closest=Math.min(closest,check(x,y))
      for(const y of motors){
        const d=check(x,y)
        if(x.id==='tool.tip')needle=Math.min(needle,d)
      }
    }
  }
  assert.ok(closest>.010&&needle>.005)
  t.diagnostic('Smallest sampled donor to child gap '+(1000*closest).toFixed(2)+' mm, needle to motor '+(1000*needle).toFixed(2)+' mm')
})
