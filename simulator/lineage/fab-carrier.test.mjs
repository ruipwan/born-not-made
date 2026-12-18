import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {bays} from './bench-chassis.mjs'
import {carrierNets as nets,carrierPhase,carrierSize,carrierScrews,returnFences,makeCarrierCell} from './fab-carrier.mjs'
import {flexContacts} from './fab-flex.mjs'
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const distance=([x,y],[a,b],[c,d])=>{
  const u=c-a,v=d-b
  const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)))
  return Math.hypot(x-a-t*u,y-b-t*v)
}
const edges=n=>n.paths.flatMap(({points,width,layer})=>points.slice(1).map((b,i)=>({name:n.name,a:points[i],b,r:width*.5,layer})))
test('Lands match the two original receivers and the J4 pitch matches the engraved interposer',()=>{
  const lands=nets.flatMap(n=>n.lands)
  assert.equal(lands.length,12)
  for(const b of bays)for(const dx of [-3.75,0,3.75])for(const dy of [-2.2,2.2]){
    assert.ok(lands.some(([x,y])=>Math.abs(b.y+2+dy-x)<1e-7&&Math.abs(-b.x-55-dx-y)<1e-7))
  }
  const fingers=flexContacts.slice(2).map(p=>p[1]).sort((a,b)=>a-b)
  const positions=nets.slice(-2).flatMap(n=>n.paths.slice(2).map(p=>p.points[1][0]-28.5))
  assert.deepEqual(positions,fingers)
  assert.ok(carrierSize.width/2+55<67)
  assert.ok(55-carrierSize.width/2>25)
  assert.ok(carrierSize.length/2-2<81&&carrierSize.length/2-2<71)
  assert.ok(carrierSize.thickness<1.88)
})
test('Every bus branch connects through vias and avoids copper on other nets',()=>{
  const lines=nets.flatMap(edges)
  for(const net of nets){
    const top=edges(net).filter(p=>p.layer===1)
    for(const branch of net.paths.slice(1)){
      const [x,y]=branch.points[0]
      assert.ok(top.some(({a,b})=>distance([x,y],a,b)<1e-7))
      for(const [u,v] of branch.points)assert.ok(net.vias.some(p=>p.x===u&&p.y===v))
    }
    for(const line of lines.filter(p=>p.name!==net.name)){
      for(const {x,y} of net.vias)assert.ok(distance([x,y],line.a,line.b)>.32+line.r+.1)
      for(const point of net.lands)assert.ok(distance(point,line.a,line.b)>.77+line.r+.1)
      for(const piece of edges(net).filter(p=>p.layer===line.layer)){
        const dx=piece.b[0]-piece.a[0],dy=piece.b[1]-piece.a[1]
        for(let i=0,N=Math.ceil(Math.hypot(dx,dy)*10);i<=N;i++){
          assert.ok(distance([piece.a[0]+dx*i/N,piece.a[1]+dy*i/N],line.a,line.b)>line.r+piece.r+.1)
        }
      }
    }
  }
})
test('Section plane removes material optically without separating the two mounted modules',()=>{
  const cell=makeCarrierCell(T)
  for(const f of [0,.21,.55,.68,.98,.16]){
    cell.pose(f,16/9)
    const [core,plug,reader,socket]=cell.plugs.map(m=>new T.Box3().setFromObject(m))
    near(core.min.z,1.5)
    near(reader.min.z,1.5)
    near(plug.min.z,0);near(socket.min.z,0)
    near(core.max.z,10.5);near(reader.max.z,10.5)
    assert.ok(cell.camera.matrix.elements.every(Number.isFinite))
    assert.ok(carrierPhase(f).cutMm>0)
  }
})

test('All routing and return fences clear the mounting bosses',()=>{
  const copper=nets.flatMap(edges)
  for(const row of returnFences){
    const x=row[0],end=row.at(-1)
    copper.push({a:[x,6.15],b:[x,9.82],r:.27},{a:[x,9.82],b:[end,9.82],r:.27})
    for(const u of row)assert.ok(Math.abs(u-28.5)>4.2)
  }
  for(const screw of carrierScrews)for(const {a,b,r} of copper)
    assert.ok(distance(screw,a,b)>1.78+r+.15)
})
