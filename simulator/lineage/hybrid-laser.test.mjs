import {test} from 'node:test'
import assert from 'node:assert/strict'
import T from '../../assets/vendor/three-r147/three.min.js'
import {gaugePath,makeLaserCell} from './hybrid-laser.mjs'

test('Both meanders stay inside the 27.85 × 14 mm foil and reach opposite exposed pads',()=>{
  for(const site of ['bend','edge']){
    const path=gaugePath(site),sign=site==='bend'?1:-1
    for(const [x,y] of path){
      assert.ok(Math.abs(x)+.235<27.85/2 && Math.abs(y)+.235<14/2)
    }
    assert.ok(path[0][1]*sign<0 && path.at(-1)[1]*sign>0)
    for(const [x,y] of [path[0],path.at(-1)]){
      assert.ok(x>9.9 && Math.abs(x-11.55)<1.25 && Math.abs(Math.abs(y)-4.55)<1.4)
    }
  }
})

test('Patterning, cover and two-pin contact remain ordered after arbitrary seeks',()=>{
  const cell=makeLaserCell(T)
  for(const site of ['bend','edge']){
    const snapshot=cell.pose(.41,site,1.8)
    for(const f of [.41,1,.5,.987,.723,.91,.08,0,.97,.51,.02,.83]){
      const state=cell.pose(f,site,.7)
      assert.ok(state.progress===1 || state.laminated===0)
      assert.ok(!state.contact || state.laminated===1)
      assert.equal(state.contact,f>=.984)
      cell.scene.updateMatrixWorld()
      cell.scene.traverseVisible(node=>assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
    }
    assert.deepEqual(cell.pose(.41,site,1.8),snapshot)
    for(const aspect of [.65,1,1.8,2.7]){
      for(const f of [0,.2,.4,.6,.8,1]){
        cell.pose(f,site,aspect)
        cell.camera.updateMatrixWorld()
        for(const x of [-13.925,13.925])for(const y of [-7,7]){
          const p=new T.Vector3(x,y,.22).project(cell.camera)
          assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1)
        }
      }
    }
  }
})
