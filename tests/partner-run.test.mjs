import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import T from '../assets/vendor/three-r147/three.min.js'
import {partnerMotion,pitch} from '../simulator/lineage/partner-run.mjs'
import {childMotion} from '../simulator/lineage/descend.mjs'
import {sharedPorts} from '../simulator/lineage/twin-ports.mjs'
import {makeTwins} from '../simulator/lineage/twins.mjs'
import {angle,sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {parentSolids,childSolids} from '../simulator/lineage/paired.mjs'
import {armShapes,obbDepth} from '../simulator/lineage/arm-shapes.mjs'
import {equipmentSolids} from '../simulator/lineage/fixtures.mjs'
import {driveSlot} from '../simulator/lineage/drive-slot.mjs'
import {cuffGap} from './support/cuff-clearance.mjs'
import {checkMesh,rimSurfaces} from './support/check-mesh.mjs'

const read=name=>JSON.parse(readFileSync(new URL('../simulator/'+name,import.meta.url)))
const J=sharedPorts(read('doublewall/quilt.json')),D=read('tailcopy/tailcopy.json')
const P=makeTwins(J,D),park=P.plan(P.stages.find(s=>s.key==='park'),1),stock=P.plan(P.stages[0],0)
const {sin,cos,abs,min,max,PI,hypot}=Math
const stations={
  clear:1.12,exit:1.12,head_print:1.12,head_cure:.51,head_pull:1.72,
  head_clear:pitch+1.06,tail_print:pitch+1.06,tail_cure:pitch+1.06,
  tail_birth:pitch+1.06,drivein:pitch+1.06,join:pitch+1.06,push:pitch+1.06,
  meet:pitch+.48,flood:pitch+.48
}
const duration={clear:70,head_cure:60,head_clear:300,meet:60}
const mm=g=>(g*1000).toFixed(2)

test('B follows its axle around the next stock and returns to the right cuff',t=>{
  let peak=0,prev=[.48,0,PI],lane=0
  assert.equal(pitch,2.4)
  for(const [k,end] of Object.entries(stations)){
    // The coordinated pull sets its own travel clock and tool pose.
    const n=duration[k]?6500:20
    let last
    for(let i=0;i<=n;i++){
      const p=partnerMotion(J,k,i/n),[x,y,h]=p
      if(!i)assert.ok(hypot(...p.map((v,j)=>v-prev[j]))<1e-10,k)
      const d=J.base[0]+.005,ax=x+d*cos(h),ay=y+d*sin(h)
      if(k==='head_clear')lane=max(lane,ay)
      else assert.ok(abs(ay)<1e-9,k+' turned early')
      if(last){
        const dx=ax-last.ax,dy=ay-last.ay,mid=(h+last.h)/2,dh=h-last.h
        assert.ok(abs(dx*sin(mid)-dy*cos(mid))<1e-8,k+' lateral slip')
        const speed=hypot(dx,dy)+.080*abs(dh)
        if(duration[k])peak=max(peak,speed*n/duration[k])
        else if(k!=='head_pull')assert.ok(speed<1e-10,k+' drift')
      }
      last={ax,ay,h}
      prev=p
    }
    assert.ok(hypot(prev[0]-end,prev[1],prev[2]-PI)<1e-10,k+' dock')
  }
  assert.ok(lane>.5&&peak<.080)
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

// Keep the long hull aligned with the axle on bends. A world-axis
// bounding box fills the space between the bow and the inside wheel.
function oriented(box,[x=0,y=0,h=0]=[]){
  const centre=box.getCenter(new T.Vector3()).applyAxisAngle(new T.Vector3(0,0,1),h)
  return {p:[x+centre.x,y+centre.y,centre.z],r:[0,0,sin(h/2),cos(h/2)],
    half:box.getSize(new T.Vector3()).multiplyScalar(.5).toArray()}
}

test('B clears the waiting child, the released head, each kit and the glass',t=>{
  const shell=sharedShellShape(J),wall=checkMesh([shell])
  const chamber=new T.Box3().setFromArray(shell.v)
  const surfaces=[driveSlot(J.hull.tail),driveSlot(J.hull.floor_mesh),...rimSurfaces(J)]
  const dockedGap=cuffGap(shell,surfaces,true)
  assert.ok(abs(dockedGap)<1e-7)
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
  const left=place(hull,park.red).union(bounds(parentSolids(J,park)))
  const parts=bounds(loaded),kit=oriented(parts,[pitch,0,0])
  // The enclosing box fills the cutaway under the crown. Project all
  // hull vertices and equipment corners onto the new right cuff normal.
  const nx=cos(angle),nz=sin(angle)
  let support=-Infinity
  for(let i=0;i<shell.v.length;i+=3)
    support=max(support,(1.24+shell.v[i])*nx+shell.v[i+2]*nz)
  const points=surfaces.flatMap(m=>Array.from(m.v))
  for(const {p,r,half} of [...home,...stores]){
    const q=new T.Quaternion(...r),c=new T.Vector3(...p)
    for(const a of [-1,1])for(const b of [-1,1])for(const d of [-1,1])
      points.push(...new T.Vector3(a*half[0],b*half[1],d*half[2]).applyQuaternion(q).add(c).toArray())
  }
  function planeGap([x,,h]){
    const u=nx*cos(h),w=-nx*sin(h)
    let d=Infinity
    for(let i=0;i<points.length;i+=3)d=min(d,u*points[i]+w*points[i+1]+nz*points[i+2])
    return nx*x+d-support
  }
  const released=place(chamber,[1.24,0,0]),arrived=place(chamber,[pitch,0,0])
  const waiting=childMotion(J,'exit',1),waitBox=bounds(armShapes(J,waiting.root,waiting.q))
  let bend=Infinity,child=Infinity,port=Infinity,stockGap=Infinity
  const wheels=home.filter(a=>a.id.endsWith('.wheel'))
  assert.equal(wheels.length,2)
  for(const a of wheels)assert.ok(abs(a.p[2]-a.half[2]-J.tank.zf)<1e-9)
  for(const k of Object.keys(stations)){
    const n=k==='head_clear'?1000:duration[k]||k==='exit'?320:20
    for(let i=0;i<=n;i++){
      const f=i/n,p=partnerMotion(J,k,f),[x,y,h]=p,body=place(robot,p)
      assert.ok(body.max.y<1.10&&body.min.y> -1.10,k+' tank')
      assert.ok(body.min.z>=J.tank.zf-1e-9,k+' below glass')
      assert.ok(gap(body,left)>0,k+' two parents overlap')
      // A retained arm and a yet unused set of parts bound every other
      // station in all three transfers. Both lie outside this travel lane.
      assert.ok(body.min.x>chamber.max.x-pitch&&body.max.x<2*pitch+parts.min.x)
      const final=k==='meet'||k==='flood'
      if(!final)stockGap=min(stockGap,-obbDepth(oriented(robot,p),kit))
      if(k==='head_clear'&&abs(h-PI)>1e-8)
        bend=min(bend,planeGap(p))
      // A cuff may touch the wall. The arm alone enters its opening.
      const contacts=[[0,chamber,k==='clear'?parked:[]]]
      if(k==='head_clear')contacts.push([1.24,released,[]])
      if(final)contacts.push([pitch,arrived,loaded])
      for(const [dx,head,items] of contacts){
        if(gap(body,head)>0)continue
        // With the ports aligned, reversing B translates every tested
        // triangle by the same axial amount. Use boxes only off-axis.
        const clearance=abs(h-PI)<1e-10&&abs(y)<1e-10
          ?dockedGap+x-dx-.48:gap(place(hull,p),head)
        assert.ok(clearance>=-1e-7,k+' tail entered the wall')
        for(const a of arm([x-dx,y,h])){
          assert.ok(!wall(a),k+' '+a.id+' hit the port')
          for(const b of items){
            if(abs(a.p[0]-b.p[0])>.25||abs(a.p[1]-b.p[1])>.25||abs(a.p[2]-b.p[2])>.25)continue
            port=min(port,-obbDepth(a,b))
          }
        }
      }
      if(k==='clear')continue
      if(k==='exit'){
        const c=childMotion(J,k,f)
        child=min(child,gap(body,bounds(armShapes(J,c.root,c.q))))
      }else if(k.startsWith('head_')){
        child=min(child,gap(body,waitBox))
      }else{
        // During tail formation and approach the new printer stays to
        // the left of the next right cuff. At meet it is seated on A.
        const other=final?place(left,[pitch,0,0]):arrived
        child=min(child,gap(body,other))
      }
    }
  }
  assert.ok(Number.isFinite(bend+port+child+stockGap))
  assert.ok(bend>.045&&stockGap>.045&&port>0&&child>.02,JSON.stringify({bend,stockGap,port,child}))
  t.diagnostic('Sampled clearances in mm, released head '+mm(bend)+', next kit '+mm(stockGap)+
    ', port hardware '+mm(port)+', moving child '+mm(child))
})
