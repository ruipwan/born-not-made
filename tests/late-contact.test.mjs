import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {armShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {parentSolids,makePaired,rootOf} from '../simulator/lineage/paired.mjs'
import {clearHead,correctedLevel} from '../simulator/lineage/postures.mjs'
import {makeLineage,copyPose} from '../simulator/lineage/relay.mjs'
import {shellShapes} from '../simulator/lineage/shell-shapes.mjs'
import {makeHydro} from '../simulator/lineage/hydro.mjs'
import {lateLoads} from '../simulator/lineage/late.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const program=makePaired(J,D),line=makeLineage(J,D,program)
const H=makeHydro(J,D,program,program.mate.job)
const stage=k=>line.rounds[0].find(s=>s.k===k)
const pose=(s,f)=>copyPose(line,J,D,{s,f})
const {sin,cos,hypot,abs}=Math
const {head,tail}=await shellShapes(J)
const chamber=checkMesh([{v:head.v,t:head.i},...rimSurfaces(J,true)])
const shell=checkMesh([{v:tail.v,t:tail.i},...rimSurfaces(J)])
function checks(mesh,solids,label,z=0){
  for(const body of solids)if(mesh(body,z))assert.fail(label+' hit '+body.id+' at '+body.p)
}
function frame(s,f){
  const x=s.i0+f*(s.i1-1-s.i0),i=Math.floor(x)
  const read=k=>J.fr[k][i]+(J.fr[k][i+1]-J.fr[k][i])*(x-i)
  return {q0:read('q0'),q1:read('q1'),q2:read('q2'),ext:read('ext'),
    crank:read('crank'),gel:read('gel')}
}
function tip({q0,q1,q2,ext}){
  const A=J.arm,r=A.SF+A.L1*sin(q1)+A.L2*cos(q2)+A.STEM_F
  return [J.base[0]+r*cos(q0),J.base[1]+r*sin(q0),J.base[2]+A.SZ+
    A.L1*cos(q1)-A.L2*sin(q2)+A.HEAD_BOT-A.tools.cup-ext*(A.tools.needle-A.tools.cup)]
}

test('head passes keep the print nodes and valve contact while clearing both lips',t=>{
  let before=0,count=0
  for(const k of ['print','cure','birth_a','birth_b','birth_c','birth_d']){
    const s=stage(k),n=k==='print'?5*(s.i1-1-s.i0):100
    for(let i=0;i<=n;i++){
      const f=i/n,raw=frame(s,f),p=clearHead(J,s,f,{...raw})
      const arm=a=>armShapes(J,[J.base[0],0,0],[a.q0,a.q1,a.q2],a.wrist,a.ext,0,a.crank)
      const solids=arm(p)
      if(arm(raw).some(b=>chamber(b)))before++
      checks(chamber,solids,k+' '+f)
      checks(shell,solids,k+' '+f)
      const valve=(k==='birth_a'&&f>=.17)||k==='birth_b'
      if(valve||k==='print'&&i%5===0)
        assert.ok(hypot(...tip(raw).map((v,j)=>v-tip(p)[j]))<1e-7)
      if(k==='print')assert.ok(abs(tip(p)[1])<.098)
      assert.ok(p.ext>=0&&p.ext<=1)
      count++
    }
  }
  assert.ok(before>25)
  t.diagnostic(count+' poses. Original chamber collisions at '+before+' samples.')
})

test('continuous bath displacement through cure and release without extra gel mass',()=>{
  let last,base
  for(const k of ['print','cure','birth_a','birth_b','birth_c','birth_d']){
    const s=stage(k)
    for(let i=0;i<=30;i++){
      const f=i/30,z=correctedLevel(J,s,f,frame(s,f).gel)
      if(i===0&&last!==undefined)assert.ok(abs(last-z)<1e-9)
      if(k.startsWith('birth_'))assert.ok(z<=last+1e-8)
      const {bodies}=lateLoads(line,J,D,{s,f},null,H)
      const h=bodies.find(b=>b.id==='head')
      base??=h.mass
      assert.ok(abs(h.mass-base)<1e-8)
      last=z
    }
  }
  assert.equal(last,J.fr.gel[stage('print').i0])
})

function relative([x,y,h],[u,v,a]){
  return [(u-x)*cos(h)+(v-y)*sin(h),(v-y)*cos(h)-(u-x)*sin(h),a-h]
}

test('arm-to-arm and arm-to-shell checks extend through docking and the return',t=>{
  let count=0
  for(const k of ['tail_birthb','tail_birthd','lane','unpark','drivein','prime','ballast','leave','return','join']){
    const s=stage(k),n=k==='drivein'?240:100
    for(let i=0;i<=n;i++){
      const f=i/n,c=pose(s,f),where=k+' '+f
      const {headDz,tailDz}=lateLoads(line,J,D,{s,f},c,H)
      const a=parentSolids(J,c),b=armShapes(J,c.nroot,c.cq,c.cw)
      const parent=frame=>parentSolids(J,{...c,red:relative(frame,c.red)})
      const child=frame=>armShapes(J,relative(frame,c.nroot),c.cq,c.cw)
      checks(chamber,parent(c.head),where,headDz)
      checks(shell,parent(c.red),where)
      if(c.mode===2){
        checks(shell,parent(c.tail),where,tailDz)
        checks(shell,child(c.red),where)
        checks(chamber,child([line.stride,0,0]),where)
      }
      if(hypot(...rootOf(c.red).slice(0,2).map((v,j)=>v-c.nroot[j]))<.85)
        for(const x of a)for(const y of b){
          if(abs(x.p[0]-y.p[0])>.25||abs(x.p[1]-y.p[1])>.25)continue
          if(obbDepth(x,y)>1e-6)assert.fail(where+' '+x.id+' struck '+y.id)
        }
      count++
    }
  }
  t.diagnostic(count+' paired poses')
})

test('the rolling chassis follows its axle through entry without lateral translation',()=>{
  const s=stage('drivein')
  let prev
  for(let i=0;i<=400;i++){
    const c=pose(s,i/400),[x,y,h]=c.nroot
    const axle=[x+.005*cos(h),y+.005*sin(h)]
    if(prev)assert.ok(abs((axle[0]-prev[0])*sin(h)-(axle[1]-prev[1])*cos(h))<1e-9)
    prev=axle
  }
  assert.ok(hypot(...pose(stage('unpark'),1).nroot.map((x,i)=>x-pose(s,0).nroot[i]))<1e-8)
  assert.ok(hypot(...pose(stage('prime'),0).nroot.map((x,i)=>x-pose(s,1).nroot[i]))<1e-5)
})
