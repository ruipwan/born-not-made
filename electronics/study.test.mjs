import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sharedShellShape} from '../simulator/lineage/twins-shell.mjs'
import {gateSection,measure} from './study.mjs'
const J=JSON.parse(readFileSync(new URL('../simulator/doublewall/quilt.json',import.meta.url)))
const closed=sharedShellShape(J), open=sharedShellShape(J,1)
const section=gateSection(J,closed,open)
test('Section tracks the sampled material points on the moving leaf',()=>{
  const ids=[]
  for(let a=0;a<closed.v.length/2;a+=3){
    const [x,y,z]=closed.v.subarray(a,a+3)
    if(Math.abs(x-.448)<1e-6 && Math.abs(z-.0805)<1e-6 && y>=0 && y<=.111401)ids.push(a)
  }
  ids.sort((a,b)=>closed.v[a+1]-closed.v[b+1])
  for(const f of [.1,.3,.5,.64,.9,1]){
    const actual=sharedShellShape(J,f),row=section(f)
    assert.equal(ids.length,17)
    for(const [i,k] of ids.entries()){
      const [y,dx]=row[i]
      assert.ok(Math.abs(y-actual.v[k+1]*1000)<.0001)
      assert.ok(Math.abs(dx+actual.v[k]*1000-448)<.0001)
    }
  }
})
test('Changing the patch keeps its flat width and the same gate opening',()=>{
  for(const site of ['edge','bend']){
    const flat=measure(section(0),site)
    assert.equal(flat.angle,0)
    assert.ok(Math.abs(flat.span.at(-1)[0]-flat.span[0][0]-27.85)<.0001)
  }
  let gap=-1
  for(let i=0;i<=100;i++){
    const row=section(i/100),a=measure(row,'bend'),b=measure(row,'edge')
    assert.ok(a.gap>gap && a.gap===b.gap)
    assert.ok(a.angle>=b.angle && a.angle<180)
    gap=a.gap
  }
  assert.equal(gap.toFixed(1),'206.8')
  assert.equal(measure(section(.5),'edge').angle.toFixed(1),'1.1')
  assert.equal(measure(section(.5),'bend').angle.toFixed(1),'79.5')
  assert.equal(measure(section(.5),'bend').gap.toFixed(1),'59.7')
})
