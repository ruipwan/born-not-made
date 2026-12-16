import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import THREE from '../assets/vendor/three-r147/three.min.js'
import { sampleTail } from '../simulator/lineage/relay.mjs'
import { sliceArm } from '../simulator/lineage/slices.mjs'
import { makeProgram, sampleProgram } from '../simulator/lineage/fabricate.mjs'
import { printPose } from '../simulator/lineage/reach.mjs'

const read = name => JSON.parse(readFileSync(new URL('../simulator/' + name, import.meta.url)))
const { abs, max, min, sqrt, hypot, cos, sin } = Math

// Motor-local metres, origin on the flat pickup face, same dimensions as
// buildOrgans(). The horizontal reducers and encoders use enclosing boxes.
// The signed max of axial and transverse gaps is a conservative separation
// between a vertical tool cylinder [lo,hi] and each solid.
function clearance(i, x, y, lo, hi, radius) {
  function box(cy, cz, hx, hy, hz) {
    const dx = abs(x) - hx, dy = abs(y - cy) - hy
    const side = max(dx,dy) <= 0 ? max(dx,dy) : sqrt(max(0,dx)**2 + max(0,dy)**2)
    return max(lo-cz-hz, cz-hz-hi, side-radius)
  }
  function cylinder(cz, r, hz) {
    return max(lo-cz-hz, cz-hz-hi, sqrt(x*x + y*y)-r-radius)
  }
  if (i === 0) {
    return min(box(0,-.035,.021,.021,.020), cylinder(-.007,.025,.007),
      cylinder(-.0575,.011,.0015))
  }
  const side = i === 1 ? 1 : -1
  return min(box(0,-.021,.021,.019,.021), box(side*.028,-.021,.024,.007,.024),
    box(-side*.0215,-.021,.011,.0015,.011))
}

test('sampled nozzle and pickup cup clear the three arm drives except for intended contact', t => {
  const J = read('doublewall/quilt.json'), D = read('tailcopy/tailcopy.json')
  const loose = sampleTail(D,590,J.tank.zf)
  const jobs = sliceArm(THREE,J,D,read('doublewall/arm.json'),loose)
  const program = makeProgram(J,D,jobs,loose)
  const { drives, heading } = program, A = J.arm
  const c = cos(heading), s = sin(heading)
  const contacts = new Set()
  let samples = 0, worst = Infinity, witness = '', worstTracking = 0

  function check(pose, centers, key, step, picking, target, held) {
    samples++
    // Independently evaluate the tool in tank coordinates. In particular,
    // interpolating two valid joint poses can cut through a seated motor.
    const { red, q, wrist, ext } = pose
    const deg = Math.PI/180
    assert.ok(abs(q[0])<=110*deg && q[1]>=0 && q[1]<=110*deg &&
      q[2]>=0 && q[2]<=85*deg && abs(wrist)<=Math.PI, key+' joint limit at '+step)
    const h = red[2]+q[0], r = A.SF+A.STEM_F+A.L1*sin(q[1])+A.L2*cos(q[2])
    const x = red[0]+J.base[0]*cos(red[2])+r*cos(h)
    const y = red[1]+J.base[0]*sin(red[2])+r*sin(h)
    const z = J.base[2]+A.SZ+A.HEAD_BOT+A.L1*cos(q[1])-A.L2*sin(q[2])
    const stem = A.tools.cup + (A.tools.needle-A.tools.cup)*ext
    const lip = A.tools.cup-.008-.007*(pose.grip??1)
    const cupX = x-A.MAG.off*cos(h+wrist), cupY = y-A.MAG.off*sin(h+wrist)
    if (target) worstTracking = max(worstTracking,hypot(x-target[0],y-target[1],z-stem-target[2]))
    if (held) {
      const [mx,my,mz] = centers[picking]
      worstTracking = max(worstTracking,hypot(cupX-mx,cupY-my,z-lip-mz))
      contacts.add(picking)
    }
    for (let i=0; i<centers.length; i++) {
      const [mx,my,mz] = centers[i], dx = x-mx, dy = y-my, dz = z-mz
      if (abs(dx)>.1 || abs(dy)>.1 || dz-stem>.01) continue
      const u = dx*c+dy*s, v = dy*c-dx*s
      const cupU = (cupX-mx)*c+(cupY-my)*s, cupV = (cupY-my)*c-(cupX-mx)*s
      // Enclose the tapered tip, lower tube, bellows, and head separately.
      const nozzle = min(
        clearance(i,u,v,dz-stem,dz-stem+.017,.0014),
        clearance(i,u,v,dz-stem+.017,dz-stem+.027,.0035),
        clearance(i,u,v,dz-stem+.027,dz,.0068),
        clearance(i,u,v,dz,dz+A.HEAD.h,hypot(A.HEAD.f,A.HEAD.w)/2))
      const cup = min(clearance(i,cupU,cupV,dz-lip,dz-lip+.012,.0075),
        clearance(i,cupU,cupV,dz-lip+.012,dz,.002))
      // A suction cup can touch the selected pickup face. It cannot
      // penetrate it. The nozzle must stay clear even during the transfer.
      if (picking === i) assert.ok(cup >= -1e-9, key+' cup overlap at '+step)
      const gap = picking === i ? nozzle : min(nozzle,cup)
      if (gap < worst) {
        worst = gap
        witness = key+' sample '+step+' near '+drives[i].name
      }
    }
  }

  for (const stage of program.stages) {
    const { id, key, start, end } = stage
    if (id) {
      const centers = drives.map((m,i)=>i<stage.inserted ? m.target : m.stock)
      for (let j=start; j<end; j++) {
        const { a, b } = jobs[id].moves[j]
        const n = max(1,Math.ceil(hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.0008))
        for (let k=0; k<=n; k++) {
          const p = a.map((x,i)=>x+(b[i]-x)*k/n)
          check(printPose(id,p),centers,key,j,undefined,p)
        }
      }
    }
    // 1,001 evenly spaced samples per transition or insertion. Deposition
    // and lifts above were sampled spatially every 0.8 mm or less.
    for (let k=0; k<=1000; k++) {
      const f = (stage.approach ? .2 : 1)*k/1000
      const pose = sampleProgram(J,program,stage,f), { fab } = pose
      check(pose,fab.drives,key,f,fab.cup ? stage.motor : undefined,undefined,fab.vac && stage.motor!==undefined)
    }
  }
  assert.equal(contacts.size,3)
  assert.ok(worstTracking < 1e-8, 'tool tracking error '+worstTracking+' m')
  assert.ok(Number.isFinite(worst) && worst>0, witness+' gap '+worst+' m')
  t.diagnostic(samples+' tool evaluations, smallest sampled gap '+(1000*worst).toFixed(3)+' mm at '+witness)
})
