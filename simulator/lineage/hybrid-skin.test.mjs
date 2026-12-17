import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {filmPose,makeSkin} from './hybrid-skin.mjs'
import {sharedShellShape} from './twins-shell.mjs'
import {liftLead} from './lead-lip.mjs'
import {zones} from '../../electronics/study.mjs'

const J=JSON.parse(readFileSync(new URL('../doublewall/quilt.json',import.meta.url)))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)

test('Film follows the same five vertices across four moving gate facets',()=>{
  const {v}=sharedShellShape(J),ids=[]
  for(let i=0;i<v.length/2;i+=3)
    if(v[i]===Math.fround(.448)&&v[i+2]===Math.fround(.0805)&&v[i+1]>=0&&v[i+1]<.111401)
      ids.push(i)
  ids.sort((a,b)=>v[a+1]-v[b+1])
  assert.equal(ids.length,17)
  for(const f of [0,.24,.51,.9,1]){
    const posed=sharedShellShape(J,f)
    for(const site of ['bend','edge']){
      const {at}=filmPose(J,f,site)
      for(let i=0;i<=4;i++){
        const idx=ids[zones[site][0]+i],xyz=at((i-2)*27.85/4)
        xyz.forEach((v,k)=>close(v,posed.v[idx+k]))
      }
    }
  }
})

test('Press supports the film through contact and retracts independently',()=>{
  const skin=makeSkin(T,J)
  const press=skin.group.getObjectByName('Transfer press')
  const shoe=press.getObjectByName('Clear vacuum shoe')
  const pos=skin.group.getObjectByName('Resistive track').geometry.attributes.position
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
      for(let i=0;i<pos.count;i++)close(pos.getX(i),x+.00015)
    }
    skin.pose(.5,site,1)
    const snapshot=pos.array.slice()
    for(const f of [0,.91,1,.14,.5]){
      skin.pose(f,site,1)
      assert.ok(pos.array.every(Number.isFinite))
    }
    assert.deepEqual(pos.array,snapshot)
    const lifted=liftLead(new Float32Array(3),skin.center(0,site),1)
    skin.center(0,site,1,1).forEach((v,k)=>close(v,lifted[k]))
  }
})
