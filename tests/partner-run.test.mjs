import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {partnerMotion} from '../simulator/lineage/partner-run.mjs'
import {childMotion} from '../simulator/lineage/descend.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {parentSolids,childSolids} from '../simulator/lineage/paired.mjs'
import {armShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {equipmentSolids} from '../simulator/lineage/fixtures.mjs'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=read('doublewall/quilt.json'),D=read('tailcopy/tailcopy.json')
const P=makeTwins(J,D),park=P.plan(P.stages.find(s=>s.key==='park'),1),stock=P.plan(P.stages[0],0)
const {sin,cos,abs,min,max,PI,hypot}=Math
const stages=['clear','exit','tail_print','tail_cure','tail_birth','drivein','join']
const duration={clear:70,exit:100,tail_cure:60}
const mm=g=>(g*1000).toFixed(2)

test('the partner reverses on its wheel axle, clears the exit and docks without side slip',t=>{
  let peak=0,prev=[.48,0,PI]
  for(const k of stages){
    const n=duration[k]?4000:20
    let last
    for(let i=0;i<=n;i++){
      const p=partnerMotion(J,k,i/n),[x,y,h]=p
      if(!i)assert.ok(hypot(...p.map((v,j)=>v-prev[j]))<1e-10,k)
      const d=J.base[0]+.005,ax=x+d*cos(h),ay=y+d*sin(h)
      if(last){
        const dx=ax-last.ax,dy=ay-last.ay,mid=(h+last.h)/2,dh=h-last.h
        assert.ok(abs(dx*sin(mid)-dy*cos(mid))<1e-8,k+' lateral slip')
        const speed=hypot(dx,dy)+.080*abs(dh)
        if(!duration[k])assert.ok(speed<1e-10)
        else peak=max(peak,speed*n/duration[k])
      }
      last={ax,ay,h}
      prev=p
    }
    if(k==='clear')assert.ok(abs(prev[1]-.59)<1e-9)
  }
  assert.ok(hypot(prev[0]-2.28,prev[1],prev[2]-PI)<1e-10)
  assert.ok(peak<.080)
  t.diagnostic('Peak wheel speed '+mm(peak)+' mm/s')
})

function bounds(solids){
  const box=new T.Box3()
  for(const {p,r,half} of solids){
    const local=new T.Box3().setFromCenterAndSize(new T.Vector3(),new T.Vector3(...half).multiplyScalar(2))
    box.union(local.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion(...r))).translate(new T.Vector3(...p)))
  }
  return box
}
const place=(box,[x,y,h])=>box.clone().applyMatrix4(new T.Matrix4().makeRotationZ(h)).translate(new T.Vector3(x,y,0))
const gap=(a,b)=>max(a.min.x-b.max.x,b.min.x-a.max.x,a.min.y-b.max.y,b.min.y-a.max.y)

test('the tail, stores, magnets and resting arm pass the four loaded chambers and the rolling child',t=>{
  const shell=sharedShellShape(J),wall=checkMesh([shell])
  const chamber=new T.Box3().setFromArray(shell.v)
  const surfaces=[driveSlot(J.hull.tail),driveSlot(J.hull.floor_mesh),...rimSurfaces(J)]
  const own=checkMesh(surfaces),stores=equipmentSolids(J)
  const arm=red=>parentSolids(J,{...park.mate,red})
  const home=arm([0,0,0]),hull=bounds(stores)
  for(const {v} of surfaces)hull.union(new T.Box3().setFromArray(v))
  for(const a of home){
    assert.ok(!own(a),a.id+' struck its own tail')
    for(const b of stores)assert.ok(obbDepth(a,b)<0,a.id+' struck '+b.id)
  }
  const robot=hull.clone().union(bounds(home))
  const parked=childSolids(J,park),loaded=childSolids(J,stock)
  chamber.union(bounds(parked)).union(bounds(loaded))
  const left=place(hull,park.red).union(bounds(parentSolids(J,park)))
  let bend=Infinity,child=Infinity,port=Infinity
  for(const k of stages){
    const n=k==='tail_print'||k==='tail_birth'?1:320
    for(let i=0;i<=n;i++){
      const f=i/n,p=partnerMotion(J,k,f),[x,y,h]=p,body=place(robot,p)
      assert.ok(body.max.y<1.10&&body.min.y> -1.10,k+' tank')
      // All distinct chamber offsets in the three runs of a four-generation sequence.
      for(let j=-2;j<=3;j++){
        const dx=j*1.8,head=place(chamber,[dx,0,0]),d=gap(body,head)
        if(abs(h-PI)>1e-8)bend=min(bend,d)
        if(d>0||!duration[k])continue // Stationary partner poses were checked at the preceding endpoint.
        // The rim touches the port. Only the arm may enter the chamber.
        assert.ok((j===0||j===1)&&gap(place(hull,p),head)>-1e-7,k+' tail touched a wall')
        for(const a of arm([x-dx,y,h])){
          assert.ok(!wall(a),k+' '+a.id+' hit the port')
          for(const b of j===0?parked:loaded){
            if(abs(a.p[0]-b.p[0])>.25||abs(a.p[1]-b.p[1])>.25||abs(a.p[2]-b.p[2])>.25)continue
            port=min(port,-obbDepth(a,b))
          }
        }
      }
      if(k==='clear'){
        assert.ok(gap(body,left)>0,'the two parents overlap')
        continue
      }
      const c=childMotion(J,k,f)
      const other=bounds(armShapes(J,c.root,c.q))
      if(c.mounted){
        const [u,v,a]=c.root
        other.union(place(hull,[u-J.base[0]*cos(a),v-J.base[0]*sin(a),a]))
      }
      child=min(child,gap(body,other))
    }
  }
  assert.ok(Number.isFinite(bend+port+child)&&bend>0&&port>0&&child>0)
  t.diagnostic('Sampled clearances in mm, bends '+mm(bend)+', port hardware '+mm(port)+', moving child '+mm(child))
})
