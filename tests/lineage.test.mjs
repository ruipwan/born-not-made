import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { names, makeLineage, locate, startTime } from '../simulator/lineage/relay.mjs'

const read = file => readFileSync(new URL('../simulator/' + file, import.meta.url), 'utf8')
const data = JSON.parse(read('doublewall/quilt.json'))
const page = read('lineage/index.html')
const quilt = read('doublewall/index.html')
const clear = read('transparent/index.html')
const line = makeLineage(data)
const near = (x,y,eps=1e-9) => assert.ok(Math.abs(x-y) <= eps, x + ' vs ' + y)
const stage = (g,k) => line.rounds[g].find(s=>s.k===k)

test('the two original skins, cuff, texture, arm meshes and G-code are used directly', () => {
  for (const f of ['arm.json','quilt.json','quilt_print.gcode']) assert.ok(page.includes('("../doublewall/'+f+'")'))
  assert.ok(page.includes('img.src = "../doublewall/" + Q.tex'))
  assert.ok(read('doublewall/quilt_print.gcode').includes('SCHEMATIC'))
  assert.deepEqual(Object.keys(JSON.parse(read('doublewall/arm.json')).parts).sort(),
    ['B_Fix','B_Rot','EE','In_1','In_2','Join','Out_1','Out_2'])
  for (const face of ['outer','inner']) {
    const q = data.quilt
    const buf = gunzipSync(Buffer.from(q[face],'base64'))
    assert.equal(buf.length, q.na*q.nv*3*2)
  }
})

test('the visible arm and individual drives use the reference materials and the recorded mechanism', () => {
  const between = (s,a,b) => s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))
  const arm = s => between(s,'function oneHead()','function buildBaby()')
  assert.ok(arm(page).length > 4000)
  assert.equal(arm(page),arm(quilt))
  const material = s => s.match(/function buildArm\(\) \{\s*(const mat = .*?;)/)[1]
  assert.equal(material(page),material(clear))
  const fade = s => s.match(/const REAR = \{ k: (.+?), c: (.+?), band: ([\d.]+)/).slice(1)
  assert.deepEqual(fade(page),fade(clear))
  const body = s => between(s,'function buildQuilt()', 'function buildNewborn()')
  assert.equal(body(page).replace('"../doublewall/" + Q.tex','Q.tex'),body(quilt))
  assert.equal(between(page,'function evalState(T)', 'return S;'), between(quilt,'function evalState(T)', 'return S;'))
})

test('all four print sequences retain the timing and original frames', () => {
  const keys = data.stages.slice(0,16).map(s=>s.key)
  assert.equal(names.length,4)
  assert.equal(line.sequence.length,51)
  assert.deepEqual(line.rounds.map(row => row.map(s=>s.k)),
    [keys,keys.slice(1),keys.slice(1),keys.slice(1,6)])
  let total=0, seconds=0, n=0
  for (const s of line.sequence) {
    const source=data.stages.find(x=>x.key===s.k)
    for (const p of ['i0','i1','real','disp']) assert.equal(s[p],source[p])
    near(s.d0,total); near(s.r0,seconds)
    for (let i=s.i0;i<s.i1;i++) {
      const f=(i-s.i0)/(s.i1-s.i0)
      const hit=locate(line,total+s.disp*f)
      assert.equal(hit.s,s); near(hit.f,f)
      for (const k of ['q0','q1','q2','crank','nbi','rimx','pbar','ext','pr','gel','front'])
        assert.ok(Number.isFinite(data.fr[k][i]))
      n++
    }
    total+=s.disp; seconds+=s.real
  }
  assert.equal(n, 3092 + 2*(3092-120) + 1486-120)
  near(total,line.total); near(seconds,line.real)
})

test('three deliveries follow the original keel, rim stroke, folding crank, withdrawal and relay', () => {
  const F=data.fr
  for (let g=0;g<3;g++) {
    const push=stage(g,'birth_b'), extension=stage(g,'birth_c'), retreat=stage(g,'birth_d')
    const stroke=F.rimx.slice(push.i0,extension.i1)
    assert.ok(stroke.every((v,i) => !i || v>=stroke[i-1]))
    assert.ok(F.air.slice(push.i0,push.i1).every(Boolean))
    assert.equal(F.crank[push.i0],0); assert.equal(F.crank[extension.i1-1],1)
    assert.ok(stroke.at(-1)-stroke[0]>.29)
    assert.ok(F.tdx[retreat.i1-1]<F.tdx[retreat.i0])
    assert.ok(F.rimx[retreat.i1-1]>data.mouth.lip[0])
    const next=line.rounds[g+1][0], end=stage(g,'relay_gel')
    near(end.d0+end.disp,next.d0)
    near(end.dx+F.tdx[end.i1-1],next.dx,.00005)
    near(end.dx+data.read.nb_dock_tdx+F.nbx[end.i1-1],next.dx)
    for(const k of ['q0','q1','q2','ext','crank']) near(F[k][end.i1-1], F[k][next.i0],.0001)
    assert.deepEqual(line.old[g],[end.dx+F.hdx[end.i1-1],F.hdy[end.i1-1]])
  }
})

test('an inconsistent terminal docking pose is rejected', () => {
  const fr={...data.fr,tdx:data.fr.tdx.slice()}
  fr.tdx[line.mount]+=.005
  assert.throws(()=>makeLineage({...data,fr}),/docking pose/)
})

test('the swept tail stays ahead of older parked heads in later cycles and in the basin', () => {
  const q=data.quilt, raw=gunzipSync(Buffer.from(q.outer,'base64'))
  let right=-Infinity, halfWidth=0
  for(let i=0;i<raw.length;i+=6) {
    right=Math.max(right,raw.readInt16LE(i)*q.scale)
    halfWidth=Math.max(halfWidth,Math.abs(raw.readInt16LE(i+2))*q.scale)
  }
  const tailMin=Math.min(...data.hull.tail.v.filter((_,i)=>i%3===0))
  for(const s of line.sequence) {
    assert.ok(s.dx+right<line.x1)
    for(let i=s.i0;i<s.i1;i++){
      const x=s.dx+data.fr.tdx[i]+data.fr.dock[i]+tailMin
      assert.ok(x>data.tank.x0)
      if(s.g) assert.ok(x>line.old[s.g-1][0]+right)
    }
  }
  for(const [x,y] of line.old) {
    assert.ok(x+right<line.x1)
    assert.ok(y+halfWidth<data.tank.y1)
  }
})

test('direct links and reverse seeks resolve to the same recorded pose',()=>{
  for(const s of [...line.sequence].reverse()){
    const params=new URLSearchParams({gen:names[s.g],stage:s.k,f:'.615'})
    const t=startTime(line,params), hit=locate(line,t)
    assert.equal(hit.s,s); near(hit.f,.615)
    assert.equal(locate(line,startTime(line,new URLSearchParams({t}))).s,s)
  }
  assert.equal(locate(line,startTime(line,new URLSearchParams('gen=III&stage=birth_c'))).s.g,2)
  assert.equal(locate(line,-1).f,0); assert.equal(locate(line,line.total).f,1)
})

test('the display retains original open engineering issues',()=>{
  const open=data.checks.filter(c=>!c.ok)
  assert.ok(open.some(c=>c.name.includes('5.25 N')))
  assert.ok(open.some(c=>c.name.includes('docking plane')))
  assert.ok(open.some(c=>c.name.includes('7.8 mm')))
  assert.ok(page.includes('J.checks.filter'))
})
