import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {makePaired,parentSolids,childSolids} from '../simulator/lineage/paired.mjs'
import {pairedHome,pairedGel,pairedKit,kitMass,kitSolids} from '../simulator/lineage/mate.mjs'
import {stageTime} from '../simulator/lineage/fabricate.mjs'
import {flow,section,gelLevel} from '../simulator/lineage/slices.mjs'
import {immersion} from '../simulator/lineage/hydro.mjs'
import {obbDepth} from '../simulator/lineage/arm-shapes.mjs'

const read=path=>JSON.parse(readFileSync(new URL('../simulator/'+path,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json'),A=J.arm
const program=makePaired(J,D),{mate:B,stages}=program
const {abs,hypot,min,max,sin,cos,PI}=Math
const add=(p,q)=>p.map((v,i)=>v+q[i])
const distance=(a,b)=>hypot(...a.map((v,j)=>v-b[j]))
const close=(a,b,e=1e-8)=>assert.ok((Array.isArray(a)?distance(a,b):abs(a-b))<e,a+' vs '+b)
const stage=k=>stages.find(s=>s.key===k)
const sample=(k,f)=>B.sample(stage(k),f)

// Reconstruct the physical tip and offset lip from joint coordinates.
// This deliberately does not call the inverse solver.
function tool({red:[x,y,h],q:[u,v,w],grip,wrist,ext}){
  const axis=h+u,r=A.SF+A.L1*sin(v)+A.L2*cos(w)+A.STEM_F
  const X=x+J.base[0]*cos(h)+r*cos(axis),Y=y+J.base[0]*sin(h)+r*sin(axis)
  const Z=J.base[2]+A.SZ+A.L1*cos(v)-A.L2*sin(w)+A.HEAD_BOT-A.tools.cup
  return {
    tip:[X,Y,Z-(A.tools.needle-A.tools.cup)*ext],
    cup:[X-A.MAG.off*cos(axis+wrist),Y-A.MAG.off*sin(axis+wrist),Z+.008+.007*grip]
  }
}
function limits({q:[a,b,c],wrist,ext}){
  const d=PI/180
  assert.ok(abs(a)<=110*d&&b>=0&&b<=110*d&&c>=0&&c<=85*d)
  assert.ok(abs(wrist)<=PI&&ext>=0&&ext<=1)
}

test('both arms share the deposition clock, with B inside its own gel on every stroke',t=>{
  const {job,yoke,dock}=B,s=stage('printLinkage')
  const printed=job.volume,solid=yoke.boxes.reduce((v,{size:[x,y,z]})=>v+x*y*z,0)
  assert.ok(abs(printed-solid)<.01*solid&&job.time+12<s.run)
  assert.ok(B.checks.Yoke.balanced&&B.checks.Yoke.cover>0&&B.checks.Yoke.wall>0)
  let worst=0
  for(const m of job.moves){
    const f=stageTime(s,s.approach+m.t+m.duration/2)
    const b=B.sample(s,f)
    assert.ok(b.fab.docked&&b.fab.head.move===m&&!b.fab.vac)
    limits(b)
    const mid=m.a.map((x,i)=>(x+m.b[i])/2)
    worst=max(worst,distance(tool(b).tip,[dock[0]-mid[0],dock[1]-mid[1],mid[2]]))
    close(b.fab.volume,section*(m.length+(m.wet?m.d/2:0)),1e-12)
    if(m.wet){
      assert.ok(mid[2]+flow.height/2<gelLevel)
      // No diagonal joins across the open shoulder slot.
      assert.ok(abs(m.a[0]-m.b[0])<1e-9||abs(m.a[1]-m.b[1])<1e-9)
      assert.ok(yoke.boxes.some(({offset,size})=>mid.every((v,j)=>{
        const local=[dock[0]-yoke.origin[0]-offset[0],dock[1]-yoke.origin[1]-offset[1],yoke.origin[2]+offset[2]]
        return abs(v-local[j])<=size[j]/2+1e-9
      })))
    }
  }
  assert.ok(worst<1e-8)
  close(B.sample(s,1).fab.volume,printed)
  t.diagnostic(job.moves.length+' nozzle moves, maximum world error '+worst+' m')
})

test('the second cup carries only its yoke and the positive-Y drive, then returns home',()=>{
  let last,departed=0,returned=0
  const holds=new Set()
  for(const s of stages)for(let j=0;j<=200;j++){
    const f=j/200,b=B.sample(s,f),{cup}=tool(b)
    limits(b)
    if(last){
      if(!j)for(const k of ['q','wrist','grip','ext','yoke','drive','red','head','level'])close(last[k],b[k])
      if(last.fab.docked!==b.fab.docked)b.fab.docked?returned++:departed++
    }
    last=b
    if(b.fab.vac){
      holds.add(s.key)
      if(b.holding==='Yoke')close(cup,add(b.yoke,[-.0165,0,.003]))
      else{
        assert.equal(b.holding,'Left')
        const c=program.plan(s,f)
        assert.ok(c.held.right&&c.held.left)
        close(cup,add(c.fab.drives[1],[0,-.006,0]))
        close(tool(c).cup,add(c.fab.drives[2],[0,.006,0]))
      }
    }else{
      close(b.yoke,b.fab.landed.length?B.yoke.target:B.yoke.origin)
      assert.ok(distance(b.drive,B.drive.stock)<1e-8||distance(b.drive,B.drive.target)<1e-8)
    }
    if(s.key==='liftYoke'&&!b.fab.docked)assert.ok(b.yoke[2]-.003>J.outline.wall.H)
  }
  assert.deepEqual([...holds],['liftYoke','seatYoke','insertRight'])
  assert.equal(departed,1)
  assert.equal(returned,1)
  close(B.drive.stock[2]-.047,J.tank.zf)
  close(B.drive.target[2]-.047,B.yoke.target[2]+.003)
  close(sample('unfold',1).red,B.dock)
  close(last.q,pairedHome(J).q)
})

test('paired arm and yoke clear the other parent and the turning linkage',t=>{
  let gap=Infinity
  // Keep the complete shoulder turn and both drive paths. Ignore distant
  // pairs using circumspheres before applying the 15 separating axes.
  const radii=a=>a.map(s=>({...s,radius:hypot(...s.half)}))
  for(const k of ['liftYoke','seatYoke','seatLinkage','raiseLinkage','insertRight','unfold']){
    for(let i=0;i<=100;i++){
      const c=program.plan(stage(k),i/100),p=radii(parentSolids(J,c.mate))
      const child=childSolids(J,c),yoke=radii(child.filter(x=>x.id.startsWith('yoke.')))
      const other=radii(parentSolids(J,c)),links=radii(child.filter(x=>x.id.startsWith('link.')))
      for(const [u,v] of [[p,other],[p,links],[yoke,links]]){
        for(const a of u)for(const b of v){
          const rr=a.radius+b.radius+.012
          if(abs(a.p[0]-b.p[0])>rr||abs(a.p[1]-b.p[1])>rr||abs(a.p[2]-b.p[2])>rr)continue
          const d=-obbDepth(a,b)
          if(d<=0)assert.fail(k+' #'+i+' '+a.id+' vs '+b.id)
          gap=min(gap,d)
        }
      }
    }
  }
  assert.ok(gap>.001)
  t.diagnostic((gap*1000).toFixed(3)+' mm minimum projected clearance')
})

test('two floor-staged tile sets stay attached to the raised wrist through each transfer',()=>{
  const stock=pairedKit(J,'gel',1).tiles,seated=pairedKit(J,'change',0).tiles
  const {i0}=J.stages.find(s=>s.key==='change')
  const tile=id=>J.kit.parts.find(p=>p.id===id)
  const parts=[tile('mp6'),tile('lipo')]
  close(stock[0][2]-parts[0].size[2]/2-.006-.0011,0)
  close(stock[1][2]-J.kit.sets[1].half[2],0)
  const low=min(...program.jobs.Linkage.marks.map(l=>l.z))-flow.height/2
  for(const [i,p] of stock.entries())assert.ok(p[2]+J.kit.sets[i].half[2]<low)
  const moved=new Set()
  for(let j=0;j<=600;j++){
    const f=j/600
    const safe=tool({...pairedHome(J),q:pairedGel(J,f)})
    assert.ok(safe.tip[2]>J.outline.wall.H)
    const {q0,q1,q2,grip,wrist,tiles,vac,kset,kit}=pairedKit(J,'kit',f)
    const pose={red:[0,0,0],q:[q0,q1,q2],ext:0,grip,wrist}
    limits(pose)
    if(!j)close(pose.q,pairedGel(J,1))
    if(j===600)close(pose.q,['q0','q1','q2'].map(k=>J.fr[k][i0]))
    const {tip,cup}=tool(pose)
    assert.ok(min(tip[0],cup[0])>J.outline.wall.xe)
    for(const [i,p] of tiles.entries()){
      if(vac&&i===kset-1){
        moved.add(kset)
        const component=parts[i]
        close(cup,add(add(p,component.rel),[0,0,component.size[2]/2]))
      }else close(p,i<kset-1||i===kset-1&&kit===2?seated[i]:stock[i])
    }
  }
  assert.deepEqual([...moved],[1,2])
})

test('both supplied sets have independent mass, displacement, floor and tool contacts',()=>{
  const models=kitMass(J)
  close(models[0].mass+models[1].mass,J.kit.mass,1e-12)
  const stock=pairedKit(J,'gel',0).tiles
  for(const [i,shapes] of kitSolids(J,stock).entries()){
    close(min(...shapes.map(s=>s.p[2]-s.half[2])),0)
    const m=models[i],load=immersion(m,{p:stock[i],fluid:'gel'})
    assert.ok(m.inertia.every(v=>v>0))
    assert.ok(load.buoyancy>0&&load.apparent>0&&load.apparent<load.support)
    close(load.displaced,m.volume)
    assert.ok(load.weight+load.support<B.capacity)
  }
  for(let i=0;i<=200;i++){
    const {q0,q1,q2,wrist,grip,tiles}=pairedKit(J,'kit',i/200)
    const [u,v]=kitSolids(J,tiles)
    const tools=parentSolids(J,{q:[q0,q1,q2],red:[0,0,0],wrist,grip,crank:0,ext:0})
      .filter(s=>s.id.startsWith('tool.'))
    for(const [a,b] of [[u,v],[[...u,...v],tools]])for(const x of a)for(const y of b)
      assert.ok(obbDepth(x,y)<=1e-9,'Kit '+i+' '+x.id+' vs '+y.id)
  }
})
