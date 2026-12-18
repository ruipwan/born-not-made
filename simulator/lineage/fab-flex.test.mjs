import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {flexPath,flexCycle,finishedFlex,makeFlexCell,flexStack,flexContacts,hatchAt} from './fab-flex.mjs'
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const hits=(mesh,x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(mesh,false)
test('Finished flex leaves a separate exposed force and sense finger for each 9.10 mm sensor pair',()=>{
  const item=finishedFlex(T),bounds=new T.Box3().setFromObject(item)
  near(bounds.max.x-bounds.min.x,flexStack.width)
  near(bounds.max.y-bounds.min.y,flexStack.height)
  near(bounds.max.z,.118)
  near(flexContacts[0][1]-flexContacts[1][1],9.1)
  const [base,positive,negative,film]=item.children
  for(const [x,y] of flexContacts){
    for(const dx of [-.13,0,.13])for(const dy of [-.12,0,.12]){
      assert.equal(hits(film,x+dx,y+dy).length,0)
      assert.equal(hits(y>0?negative:positive,x+dx,y+dy).length,0)
      near(hits(y>0?positive:negative,x+dx,y+dy)[0].point.z,.068)
      near(hits(base,x+dx,y+dy)[0].point.z,.05)
    }
  }
  for(const [x,y] of [[0,3.06],[0,2.15],[0,-3.06],[0,-2.15]]){
    near(hits(film,x,y)[0].point.z,.118)
    near(hits(y>0?positive:negative,x,y)[0].point.z,.068)
  }
})
test('Machined boundaries are closed, separated and simple, with a 90 µm removal band',()=>{
  const side=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(a-x)*(v-y)
  for(const p of flexPath){
    near(Math.hypot(p.outside[0]-p.inside[0],p.outside[1]-p.inside[1]),.09)
    assert.ok(p.outside[1]>.02&&p.outside[1]<7&&Math.abs(p.outside[0])<17.5)
  }
  for(const k of ['inside','outside','line']){
    const q=flexPath.map(p=>p[k])
    assert.deepEqual(q[0],q.at(-1))
    for(let j=0;j<q.length-1;j++)for(let i=0;i<j-1;i++){
      const a=q[i],b=q[i+1],c=q[j],d=q[j+1]
      assert.ok(!(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0))
    }
  }
})
test('Contour, hatch and coverlay advance before all four pins touch, independent of seek order',()=>{
  const {scene,pose}=makeFlexCell(T)
  const web=scene.getObjectByName('Isolation kerfs · 90 µm'),sheet=scene.getObjectByName('Windowed adhesive coverlay')
  const probes=scene.getObjectByName('Dry continuity fixture').children.filter(o=>o.isGroup)
  assert.equal(probes.length,4)
  const a=pose(.37)
  near(web.geometry.attributes.pathArc.array.at(-1),a.totalMm,.0001)
  assert.equal(a.cutting,true)
  for(const f of [1,.968,.435,.469,.06,.666,0,.26,.27,.784,.969,.26,.999]){
    const s=pose(f)
    assert.equal(s.contact,f>=.969)
    assert.equal(s.cutting,(f>=.06&&f<.26)||(f>=.27&&f<.47))
    if(s.cleared>0)near(s.progress,1)
    if(s.laminated>0)near(s.cleared,1)
    if(s.contact){near(s.laminated,1);near(sheet.position.z,0)}
    scene.updateMatrixWorld(true)
    for(const [i,pin] of probes.entries()){
      const tip=pin.getObjectByName('Moving plunger')
      const box=new T.Box3().setFromObject(tip)
      const c=box.getCenter(new T.Vector3())
      near(c.x,flexContacts[2+i][0])
      near(c.y,flexContacts[2+i][1])
      if(s.contact)near(box.min.z,.068)
      else assert.ok(box.min.z>.068)
    }
    if(f===.26)near(s.progress,.5)
    if(f<.68)assert.equal(sheet.visible,false)
  }
  assert.deepEqual(a,pose(.37))
  assert.deepEqual(flexCycle(.06).spot,flexPath[0].line)
  const tiles=new Set()
  for(let i=0;i<28;i++){
    const {frontX,lowY}=hatchAt((i+.5)/28)
    tiles.add(frontX+','+lowY)
    assert.ok(frontX>=-17.5&&frontX<=17.5&&lowY>=-7&&lowY<=3.5)
  }
  assert.equal(tiles.size,28)
})
