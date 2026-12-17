import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makeLineage,copyPose} from '../simulator/lineage/relay.mjs'
import {makePaired,applyDrop,parentSolids,childSolids,toWorld,drops,pairTrace} from '../simulator/lineage/paired.mjs'
import {pairedKit} from '../simulator/lineage/mate.mjs'
import {env,immersion,makeHydro} from '../simulator/lineage/hydro.mjs'
import {obbDepth} from '../simulator/lineage/arm-shapes.mjs'
const read=n=>JSON.parse(readFileSync(new URL('../simulator/'+n,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const r=read('lineage/physics/replay.json')
const program=makePaired(J,D,r),line=makeLineage(J,D,program)
const H=makeHydro(J,D,program,program.mate.job)
const sample=(k,f,g=0)=>copyPose(line,J,D,{s:line.rounds[g].find(s=>s.key===k),f})
const {abs,hypot,max,min}=Math
const gap=(p,q)=>hypot(...p.map((v,i)=>v-q[i]))
const low=({p,r:[x,y,z,w],half:[a,b,c]})=>
  p[2]-a*abs(2*(x*z-y*w))-b*abs(2*(y*z+x*w))-c*abs(1-2*(x*x+y*y))
const seat={link:program.layout.pickup,yoke:[-.0165,0,.003],left:[0,.006,0],right:[0,-.006,0]}
test('recording starts with glass contact and actual pickup, with a force and moment margin',()=>{
  const s=r.summary
  assert.equal(s.base.contact,'Glass')
  assert.equal(s.wrist.contact,'Glass')
  assert.equal(s.transferSteps, r.hz + Object.keys(r.nominal).reduce((n,k)=>n+Math.round(program.stages.find(s=>s.key===k).real*r.hz),0))
  assert.equal(s.steps,s.transferSteps+Object.values(r.drops).reduce((n,x)=>n+x.seconds*r.impactHz,0)+r.tiles.steps)
  assert.ok(s.maxPenetration<.0001&&s.maxTrackingError<.00005)
  assert.ok(s.worstGripGap<.00005&&s.worstSeatGap<.00005)
  for(const key of Object.keys(drops)) {
    const g=s.grips[key]
    assert.ok(g.ratio<1&&g.load>0&&g.moment>0)
    assert.ok(g.load>=H[key].mass*env.g-1e-6)
  }
})
test('both cups remain in physical contact through interpolation, including reverse seeks',t=>{
  let error=0,overlap=0,n=0
  for(const k of Object.keys(r.nominal)){
    for(let j=512;j>=0;j--){
      const c=sample(k,j/512)
      const child=childSolids(J,c)
      for(const [id,on] of Object.entries(c.held))if(on){
        const donor=id==='yoke'||id==='left'?c.mate:c
        const pad=parentSolids(J,donor).find(p=>p.id==='tool.lip')
        const p=toWorld([{p:seat[id],r:[0,0,0,1]}],c.physics[id])[0].p
        error=max(error,gap(p,[pad.p[0],pad.p[1],pad.p[2]-pad.half[2]]))
        overlap=max(overlap,...child.map(b=>obbDepth(pad,b)))
        n++
      }
    }
  }
  t.diagnostic(n+' interpolated grasps, worst centre error '+(error*1000).toFixed(4)+' mm, lip compression '+(overlap*1000).toFixed(4)+' mm')
  assert.ok(error<.0001&&overlap<.0001&&n>1500)
})
test('without suction all four bodies accelerate, enter water and settle on the glass',t=>{
  for(const [key,[k,f]] of Object.entries(drops)){
    const c=sample(k,f),clip=r.drops[key],body=c.physics[key]
    assert.ok(c.held[key]&&!c.fixed[key])
    const start=body.p
    const other=key==='left'?'right':key==='right'?'left':null
    const alias={left:'left.',right:'right.',link:'link.',yoke:'yoke.'}[key]
    let bottom=1
    for(let i=0;i<=clip.hz*clip.seconds*2;i++){
      const time=i/(2*clip.hz)
      applyDrop(c,clip,time)
      if(other)assert.ok(c.held[other])
      assert.ok(!c.held[key]&&body.p.every(Number.isFinite))
      if(i===0)assert.ok(gap(start,body.p)<.0001)
      if(i===4)assert.ok(abs(body.v[2]+env.g*time)<.04)
      const solids=childSolids(J,c).filter(s=>s.id.startsWith(alias))
      bottom=min(...solids.map(low))
      assert.ok(bottom>=env.floor-.00012,key+' below glass by '+(env.floor-bottom))
    }
    assert.equal(body.contact,'Glass')
    assert.ok(immersion(H[key],body).buoyancy>0)
    assert.ok(abs(bottom-env.floor)<.0001&&hypot(...body.v)<.0001)
    t.diagnostic(key+' settled at '+(bottom*1000).toFixed(3)+' mm')
  }
})
test('controller and pump follow the independently solved tile paths',()=>{
  const c=r.tiles
  assert.ok(c.worstGrip<.00005&&c.worstGap<.00005&&c.worstOverlap<.0001)
  c.paths.forEach((path,i)=>path.forEach((p,j)=>{
    assert.ok(gap(p,pairedKit(J,'kit',j/(path.length-1)).tiles[i])<.00005)
  }))
})
test('each family can print from both joined chambers and seat both drives before opening',()=>{
  for(let g=0;g<4;g++){
    const wet=sample('printLinkage',.26,g)
    assert.ok(wet.fab.docked&&wet.mate.fab.docked&&wet.mate.fab.volume>0&&wet.fab.volume>0)
    assert.ok(wet.headDz===0&&wet.mate.headDz===0)
    const dual=sample('insertRight',.55,g)
    assert.ok(dual.held.left&&dual.held.right&&dual.fixed.link&&dual.fixed.yoke)
    assert.ok(dual.headDz<0&&dual.mate.headDz<0)
    const child=sample('park',.5,g)
    assert.equal(child.installed.length,5)
    assert.ok(child.toolOn&&child.mate.fab.docked)
    if(g<3){
      const lane=sample('lane',1,g)
      assert.ok(lane.nroot&&lane.installed.length===5)
    }
  }
  const trace=pairTrace(program)
  assert.match(trace,/TAIL A/)
  assert.match(trace,/TAIL B/)
  assert.match(trace,/; Yoke Z-plane/)
  assert.doesNotMatch(trace,/NaN|undefined/)
})
