import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {gaugePath,makeLaserCell} from './gene-laser.mjs'
import {registration} from './gene-write.mjs'
import {sensorReading} from './fab-sensor.mjs'

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,a+' != '+b)
const cell=makeLaserCell(T)
const part=name=>cell.scene.getObjectByName(name)
const box=name=>new T.Box3().setFromObject(part(name))
const center=name=>box(name).getCenter(new T.Vector3())
const variants=['edge','bend'].flatMap(parent=>['edge','bend'].map(child=>({
  parent,child,changed:parent!==child,sourceMm:parent==='edge'?22.52:2.55,targetMm:child==='edge'?22.52:2.55
})))
function read(k,f,gene,aspect=1.75){
  const pose=cell.poseGene(k,f,gene,aspect)
  cell.scene.updateMatrixWorld(true)
  cell.camera.updateMatrixWorld(true)
  return pose
}

test('Film registration physically indexes one blank on a stationary bed, with no change in a copy',()=>{
  for(const gene of variants){
    let last=gene.sourceMm
    for(let i=0;i<=40;i++){
      const r=read('mutate',i/40,gene)
      near(r.registerMm,registration(i/40,gene).registerMm)
      assert.equal(r.progress,0)
      assert.equal(r.laminated,0)
      assert.equal(r.contact,false)
      assert.ok(!part('Carbonized track · bend').visible&&!part('Carbonized track · edge').visible)
      const bed=box('Tail strip'),film=box('Registered precursor')
      near(bed.min.x,-30);near(bed.max.x,37)
      near(film.max.x-film.min.x,27.85)
      assert.ok(film.min.x>bed.min.x&&film.max.x<bed.max.x)
      near(film.min.z-bed.max.z,r.liftMm)
      for(const s of [-1,1]){
        const q=center('Registered terminal '+s)
        const fid=center('Tail fiducial '+s)
        near(fid.x,9);near(fid.y,8*s)
        near(q.x-fid.x,r.registerMm);near(q.y,s*4.55)
        near(q.x-(film.max.x+film.min.x)*.5,11.55)
      }
      if(!gene.changed){
        assert.equal(r.liftMm,0);near(r.registerMm,gene.sourceMm)
      }else{
        assert.ok((r.registerMm-last)*(gene.targetMm-gene.sourceMm)>=-1e-8)
        if(i/40>=.31&&i/40<=.66)near(r.liftMm,1.08)
      }
      last=r.registerMm
    }
    near(last,gene.targetMm)
  }
})

test('The registered trace, moving lens, probe tips and the downstream tail model use one pad pair',()=>{
  const path=gaugePath()
  for(const gene of variants){
    const dx=sensorReading(gene.child,1).offsetMm
    for(const f of [0,.08,.23,.38,.63,.95,.999]){
      const r=read('laser',f,gene)
      near(r.dx,dx)
      const beam=part('Objective').position
      near(beam.x,r.focus[0]);near(beam.y,r.focus[1])
      const track=part('Carbonized track · bend')
      near(track.position.x,dx)
      assert.ok(track.visible&&!part('Carbonized track · edge').visible)
      if(f===.08||f===.63){
        const end=f===.08?path[0]:path.at(-1)
        near(beam.x,dx+end[0]);near(beam.y,end[1])
        const pad=box('Registered terminal '+Math.sign(end[1]))
        assert.ok(beam.x>pad.min.x&&beam.x<pad.max.x&&beam.y>pad.min.y&&beam.y<pad.max.y)
      }
      if(r.contact)for(const s of [-1,1]){
        const t=part('Spring contact '+s).getWorldPosition(new T.Vector3())
        const p=box('Registered terminal '+s)
        near(t.x,dx+11.55);near(t.y,s*4.55);near(t.z,p.max.z)
      }
    }
  }
})

test('Carriage clears the rollers, and re-seeking cannot accumulate translations on the sealing web',()=>{
  for(const gene of variants){
    for(const f of [.88,.73,.945,.8,.79,.999,.79]){
      const {dx,laminated}=read('laser',f,gene)
      const w=part('Silicone cover')
      near(w.position.x,dx)
      near(w.geometry.attributes.position.getX(0),-13.8)
      const roller=part('Cover carriage')
      near(roller.position.x,dx-13.8+23.7*laminated)
      for(const p of part('Precursor jaws').children.filter(o=>o.name==='Registration finger')){
        const b=new T.Box3().setFromObject(p)
        assert.ok(b.max.y< -9.25||b.min.y>9.25)
      }
    }
    cell.pose(.81,'edge',1.75)
    assert.equal(part('Vacuum bed').visible,true)
    assert.equal(part('Tail film datum plate').visible,false)
    assert.equal(part('Precursor jaws').visible,false)
    near(part('Silicone cover').position.x,0)
    near(part('Carbonized track · edge').position.x,0)
  }
})

test('The film, both contact pads and registration slide fit the inspection lens on tall and wide screens',()=>{
  for(const gene of variants)for(const aspect of [.42,.82,1.85,2.36])
    for(const [k,f] of [['mutate',.01],['mutate',.58],['mutate',.88],['laser',.32]]){
      read(k,f,gene,aspect)
      const film=box('Registered precursor')
      if(k==='mutate'){
        const slide=box('Registration slide')
        for(const x of [slide.min.x,slide.max.x])for(const y of [slide.min.y,slide.max.y]){
          const point=new T.Vector3(x,y,slide.max.z).project(cell.camera)
          assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1)
        }
      }
      for(const x of [film.min.x,film.max.x])for(const y of [-7,7]){
        const point=new T.Vector3(x,y,film.max.z).project(cell.camera)
        assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1)
      }
    }
})
