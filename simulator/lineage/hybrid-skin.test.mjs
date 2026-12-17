import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {filmPose,makeSkin} from './hybrid-skin.mjs'
import {sharedShellShape} from './twins-shell.mjs'
import {liftLead} from './lead-lip.mjs'
import {zones} from '../../electronics/study.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)
function byName(skin,name){
  const list=[]
  skin.group.traverse(o=>{if(o.name===name)list.push(o)})
  return list
}
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]))

test('The free end slides on the posed shell while the outer pad stays registered and foil length stays constant',()=>{
  const {v}=sharedShellShape(J),ids=[]
  for(let i=0;i<v.length/2;i+=3)
    if(v[i]===Math.fround(.448)&&v[i+2]===Math.fround(.0805)&&v[i+1]>=0&&v[i+1]<.111401)
      ids.push(i)
  ids.sort((a,b)=>v[a+1]-v[b+1])
  assert.equal(ids.length,17)
  for(const f of [0,.24,.5,.9,1]){
    const posed=sharedShellShape(J,f)
    for(const site of ['bend','edge']){
      const {at,cuts,spanMm,slipMm,end}=filmPose(J,f,site)
      const [start,anchor]=zones[site]
      const world=i=>Array.from(posed.v.slice(ids[i],ids[i]+3))
      // Cross-check each fold in the sliding coordinates against the
      // independent vertex positions in the actual deformed chamber.
      for(let i=0;i<ids.length;i++)close(distance(at(cuts[i]),world(i)),0)
      close(distance(at(13.925),world(anchor)),0)
      close(distance(at(end),world(16)),0)
      const span=Array.from({length:4},(_,j)=>distance(world(start+j),world(start+j+1)))
        .reduce((d,v)=>d+v*1000,0)
      close(spanMm,span,.0001)
      close(27.85-span,slipMm,.0001)
      if(f===.5)close(slipMm,site==='bend'?3.64031:-1.65032,.0001)
      const marks=[-13.925,...cuts.filter(x=>Math.abs(x)<13.925),13.925]
      const path=marks.slice(1).reduce((sum,x,i)=>sum+distance(at(x),at(marks[i]))*1000,0)
      close(path,27.85)
    }
  }
})

test('Press carries the film through contact and withdraws without shifting it',()=>{
  const skin=makeSkin(T,J)
  const press=skin.group.getObjectByName('Transfer press')
  const shoe=press.getObjectByName('Clear vacuum shoe')
  const geom=skin.group.getObjectByName('Resistive track').geometry
  const pos=geom.attributes.position
  for(const site of ['bend','edge']){
    for(const attach of [0,.25,.43,.63,1,.89,.4]){
      skin.pose(0,site,attach)
      skin.group.updateMatrixWorld(true)
      const [x,y,z]=skin.center(0,site,attach)
      if(attach>=.43)close(x,.448)
      const p=shoe.localToWorld(new T.Vector3(-.001,0,0))
      close(p.y,y)
      close(p.z,z)
      if(attach<=.63)close(p.x,x+.00021)
      else assert.ok(p.x>x+.00021)
      assert.equal(press.visible,attach<1)
      assert.ok(geom.drawRange.count>0)
      for(let i=0;i<geom.drawRange.count;i++)close(pos.getX(i),x+.00015)
    }
    skin.pose(.5,site,1)
    const snapshot=pos.array.slice(0,3*geom.drawRange.count)
    for(const f of [0,.91,1,.14,.5]){
      skin.pose(f,site,1)
      assert.ok(pos.array.every(Number.isFinite))
    }
    assert.deepEqual(pos.array.slice(0,3*geom.drawRange.count),snapshot)
    const lifted=liftLead(new Float32Array(3),skin.center(0,site),1)
    skin.center(0,site,1,1).forEach((v,k)=>close(v,lifted[k]))
  }
})

test('The two spring pins seat on the stationary contact faces and retract clear',()=>{
  const skin=makeSkin(T,J)
  const probes=byName(skin,'Probe tip')
  const pads=byName(skin,'Sense contact')
  assert.equal(probes.length,2)
  assert.equal(pads.length,2)
  for(const site of ['edge','bend']){
    for(const [f,probe] of [[0,0],[0,.45],[0,.85],[0,1],[.5,1],[0,.90],[0,.02],[0,0]]){
      const sample=skin.pose(f,site,1,0,probe)
      skin.group.updateMatrixWorld(true)
      close(sample.terminal[0],.4498)
      close(sample.terminal[1],.1125)
      assert.equal(sample.contact,probe>=.85)
      close(sample.compressionMm,.5*Math.max(0,(probe-.85)/.15))
      for(let i=0;i<2;i++){
        const p=new T.Box3().setFromObject(probes[i])
        const s=new T.Box3().setFromObject(pads[i])
        const a=p.getCenter(new T.Vector3()),b=s.getCenter(new T.Vector3())
        close(a.y,b.y)
        close(a.z,b.z)
        close(p.min.x-s.max.x,sample.gapMm/1000)
      }
    }
  }
})

test('Both lead centrelines retain their cut length along the opening',()=>{
  const skin=makeSkin(T,J)
  const leads=byName(skin,'Insulated service lead')
  assert.equal(leads.length,2)
  for(const site of ['edge','bend'])for(const f of [0,.25,.5,.75,1]){
    skin.pose(f,site)
    for(const {geometry} of leads){
      let previous,d=0
      for(let i=0;i<=geometry.drawRange.count/(6*10);i++){
        const p=new T.Vector3()
        for(let j=0;j<10;j++)p.add(new T.Vector3().fromBufferAttribute(geometry.attributes.position,10*i+j))
        p.divideScalar(10)
        if(previous)d+=previous.distanceTo(p)*1000
        previous=p
      }
      close(d,site==='edge'?9.08:48.36,.0002)
    }
  }
})

test('No track triangle bridges a crease as material facets slide past it',()=>{
  const skin=makeSkin(T,J)
  const g=skin.group.getObjectByName('Resistive track').geometry
  const point=i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i)
  const u=i=>12*g.attributes.uv.getX(i)
  for(const site of ['edge','bend'])for(const f of [.05,.239,.5,.765,.987,1]){
    const {at}=skin.pose(f,site)
    // A triangle contained within a single facet has its centroid on
    // that same facet. Checking mid-face also catches missed splits.
    for(let j=0;j<g.drawRange.count;j+=3){
      const centre=point(j).add(point(j+1)).add(point(j+2)).divideScalar(3)
      const mid=at((u(j)+u(j+1)+u(j+2))/3,0,.15)
      close(centre.x,mid[0])
      close(centre.y,mid[1])
    }
  }
})
