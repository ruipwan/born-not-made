import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import THREE from '../assets/vendor/three-r147/three.min.js'
import { sampleTail } from '../simulator/lineage/relay.mjs'
import { flow, sliceArm } from '../simulator/lineage/slices.mjs'
import { makeProgram, sampleProgram, stageTime } from '../simulator/lineage/fabricate.mjs'

const read = name => JSON.parse(readFileSync(new URL('../simulator/' + name, import.meta.url)))
const { abs, min, max, hypot } = Math

// Bound both triangles of each lower quilt panel by their highest vertex.
// Testing the entire XY footprint gives a conservative floor height even on
// the curved part of the well. Extend it back to the cuff for withdrawal.
function lowerShell(J) {
  const { inner, scale, na, nv } = J.quilt
  const bytes = gunzipSync(Buffer.from(inner, 'base64'))
  const v = Float64Array.from({length: na*nv*3}, (_,i) => bytes.readInt16LE(i*2)*scale)
  const panels = []
  for (let i=0; i<na-1; i++) for (let j=0; j<nv; j++) {
    const a = (i*nv+j)*3, b = (i*nv+(j+1)%nv)*3, c = a+3*nv, d = b+3*nv
    const low = k => min(v[a+k],v[b+k],v[c+k],v[d+k])
    const high = k => max(v[a+k],v[b+k],v[c+k],v[d+k])
    if (low(2) <= J.outline.wall.zs)
      panels.push({x0:low(0), x1:high(0), y0:low(1), y1:high(1), top:high(2)})
  }
  return (x0,x1,y0,y1) => {
    let floor = -Infinity, sill = -Infinity
    for (const p of panels) {
      if (p.x0>x1 || p.y0>y1 || p.y1<y0) continue
      if (p.x1>=x0) floor = max(floor,p.top)
      if (p.x1>=J.read.dock_x) sill = max(sill,p.top)
    }
    assert.ok(Number.isFinite(floor) && Number.isFinite(sill))
    return { floor, sill }
  }
}

// The renderer interpolates these widths in z, then along x. Each cell
// is bounded below by its narrowest corner, including the 1.5% inset.
function halfWidth(g,x0,x1,z0,z1) {
  assert.ok(x0>=g.x[0] && x1<=g.x.at(-1) && z0>=g.z[0] && z1<=g.z.at(-1))
  let width = Infinity
  for (let i=1; i<g.x.length; i++) if (g.x[i]>=x0 && g.x[i-1]<=x1)
    for (let j=1; j<g.z.length; j++) if (g.z[j]>=z0 && g.z[j-1]<=z1)
      width = min(width,g.hw[j-1][i-1],g.hw[j-1][i],g.hw[j][i-1],g.hw[j][i])
  return width*.985
}

test('every arm batch sets inside the joined head gel and clears the rear sill before undocking', t => {
  const J = read('doublewall/quilt.json'), D = read('tailcopy/tailcopy.json')
  const loose = sampleTail(D,590,J.tank.zf)
  const jobs = sliceArm(THREE,J,D,read('doublewall/arm.json'),loose)
  const program = makeProgram(J,D,jobs,loose), support = lowerShell(J)
  const sample = (s,f) => sampleProgram(J,program,s,f)
  const joined = ({red,head,fab}) => fab.docked && red.every((x,i) => abs(x-head[i])<1e-9)
  assert.ok(joined(sample(program.stages[0],0)), 'head and tail must start together')
  assert.deepEqual(program.stages.filter(s => s.id).map(s => s.id), Object.keys(jobs))
  let side = Infinity, surface = Infinity, bottom = Infinity, exit = Infinity, beads = 0
  for (const job of Object.values(jobs)) {
    const { id, origin, moves } = job
    const print = program.stages.find(s => s.id===id)
    const hold = program.stages.find(s => s.piece===id && s.wait)
    const lift = program.stages.find(s => s.piece===id && s.lift)
    const dock = program.stages.find(s => s.piece===id && s.redock)
    assert.ok(joined(sample(print,0)) && joined(sample(dock,1)),id+' docking')
    const lo = [Infinity,Infinity,Infinity], hi = lo.map(x => -x)
    const radius = [flow.width/2, flow.width/2, flow.height/2]
    let level = Infinity
    for (const m of moves) if (m.wet) {
      // Probe each valve opening, including the shortest strokes. Endpoints
      // plus the bead radii bound the full swept segment in the head frame.
      const pose = sample(print,stageTime(print,print.approach+m.t+m.duration/2))
      assert.ok(joined(pose) && pose.fab.head?.move===m,id+' undocked or missing bead '+beads)
      level = min(level,pose.level)
      for (let i=0; i<3; i++) {
        lo[i] = min(lo[i],m.a[i]-radius[i],m.b[i]-radius[i])
        hi[i] = max(hi[i],m.a[i]+radius[i],m.b[i]+radius[i])
      }
      beads++
    }
    for (const f of [0,.5,1]) {
      const pose = sample(hold,f)
      assert.ok(joined(pose) && !pose.fab.head,id+' setting')
      level = min(level,pose.level)
    }
    const [x0,y0,z0] = lo, [x1,y1,z1] = hi
    assert.ok(x0>J.read.dock_x && level<=J.hull.gel.z.at(-1),id+' outside the head well')
    const { floor, sill } = support(x0,x1,y0,y1)
    side = min(side,halfWidth(J.hull.gel,x0,x1,z0,z1)-max(-y0,y1))
    surface = min(surface,level-z1)
    bottom = min(bottom,z0-floor)
    assert.ok(min(side,surface,bottom)>0,id+' bead envelope exceeds the gel')
    assert.ok(abs(origin[2]-z1)<1e-9 && abs(job.thickness-(z1-z0))<1e-9,id+' pickup height')

    let picked = false, crossed = false, clear = false
    for (let k=0; k<=400; k++) {
      const pose = sample(lift,k/400), { carried, vac } = pose.fab
      if (!carried) {
        assert.ok(!picked && joined(pose),id+' left before pickup')
        continue
      }
      const [x,y,z,yaw] = carried
      assert.ok(vac && abs(yaw)<1e-9 && z>=z1-1e-9,id+' lost grip')
      if (!picked) assert.ok(hypot(x-origin[0],y-origin[1],z-z1)<1e-9,id+' pickup jump')
      picked = true
      const dx = x-origin[0]
      clear = x1+dx<J.read.dock_x
      if (!clear) assert.ok(abs(y-origin[1])<1e-9 && dx<=1e-9,id+' moved sideways in the cuff')
      if (!joined(pose) || dx < -1e-9) {
        exit = min(exit,z-(z1-z0)-sill)
        assert.ok(exit>0,id+' bottom below the rear sill at sample '+k)
        if (!clear && x0+dx<=J.read.dock_x) crossed = true
      }
    }
    assert.ok(crossed && clear,id+' did not pass through the cuff')
  }
  assert.ok(beads>0)
  const mm = x => (1000*x).toFixed(2)+' mm'
  t.diagnostic(beads+' wet moves, conservative clearances at wall '+mm(side)+
    ', surface '+mm(surface)+', floor '+mm(bottom)+', rear sill '+mm(exit))
})
