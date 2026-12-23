// Tail Copy positions are metres, Z up. Keep the parent tool and each
// gripped part in one rigid transform, including between recorded frames.
// Geometry from doublewall/quilt.json and tailcopy/armfk.py.
const L1 = .150417552167292, L2 = .15081922954318522
const baseX = -.115, stem = .022 + .077
const tipDatum = .005 + .127 - .022 - .055
const behind = .028, insertion = .015
const { sin, cos, atan2, hypot, acos, min, max, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ease(i, a, b) {
  const t = max(0, min(1, (i - a) / (b - a)))
  return t * t * t * (10 + t * (6 * t - 15))
}
const reach = q => stem + L1 * sin(q[1]) + L2 * cos(q[2])
const tipZ = q => tipDatum + L1 * cos(q[1]) - L2 * sin(q[2])

// Same elbow branch as the recorded parent. The wrist stays level.
function solve(q, r, z) {
  const u = r - stem, v = z - tipDatum, d = hypot(u, v)
  const c = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)
  q[1] = atan2(u, v) - acos(max(-1, min(1, c)))
  q[2] = atan2(L1 * cos(q[1]) - v, u - L1 * sin(q[1]))
}

function mount(out, module, red, q, z) {
  const h = red[2] + q[0], yaw = h - module.items[0].yaw
  const pad = module.items[1], [x, y, pz] = pad.c
  const r = reach(q) - behind
  out[0] = red[0] + baseX * cos(red[2]) + r * cos(h) - x * cos(yaw) + y * sin(yaw)
  out[1] = red[1] + baseX * sin(red[2]) + r * sin(h) - x * sin(yaw) - y * cos(yaw)
  out[2] = z + insertion - pz - pad.s[1] / 2
  out[3] = yaw
}

// Mesh minima in each part's handling pose. The fourth module includes
// its own short nozzle below the bare EE mesh. M1 rolls on its own wheels.
const low = { P: 0, M2: .1105013941, M3: .0658190569 }
const picks = { M1: 653, P: 883, M2: 1113, M3: 1343, M4: 1573 }
// The recorded drive drops short straight runs at five stage boundaries.
// Use the stationary portions on either side of the cut for those runs.
const runs = [[1199, 1215], [1269, 1280], [1429, 1445], [1499, 1510], [1659, 1675]]

export function adjustGrip(D, i, red, q, parts, floor = -.015) {
  const frames = D.fr, j = Math.floor(i), f = frames[j], g = frames[j + 1] || f
  if (i < 590) {
    const a = f.red[2], d = g.red[2] - a
    red[2] = atan2(sin(a), cos(a)) + (i - j) * atan2(sin(d), cos(d))
  }
  for (const [a, b] of runs) {
    if (i >= a && i <= b) red[0] = mix(frames[a].red[0], frames[b].red[0], ease(i, a, b))
  }
  // Leave the power pack's approach clear of the loose upper arm.
  // Follow M2's new floor position on the straight approach and retreat.
  const side = .110
  red[1] -= side * ease(i, 1081, 1094) * (1 - ease(i, 1152, 1166))

  // Use the recorded dwell to straighten the pack lift over 16 frames.
  if (i >= 963 && i <= 979) {
    for (let n = 1; n < 3; ++n) q[n] = mix(frames[963].q[n], frames[979].q[n], ease(i, 963, 979))
  }
  // With the complete nozzle on M4 the old low carry clips the tank
  // and the parent's cuff. Bring it 32 mm farther out for this turn.
  if (i >= 1607 && i <= 1655) {
    const carry = [0, 0, 0]
    solve(carry, .231, .073)
    const enter = ease(i, 1607, 1616), exit = ease(i, 1642, 1655)
    for (let n = 0; n < 3; ++n) q[n] = mix(mix(frames[1607].q[n], carry[n], enter), frames[1655].q[n], exit)
  }

  // Keep the tail clear of the battery bracket. Back up along the pad
  // heading and extend the arm equally so M1 still lands on its mark.
  const bump = (a, b, c, d) => ease(i, a, b) * (1 - ease(i, c, d))
  const back = .066 * bump(720, 731, 823, 830)
  const heading = frames[788].q[0]
  red[0] -= back * cos(heading)
  red[1] -= back * sin(heading)
  // Hold the upper arm farther forward while clearing the parent cuff.
  const fore = .066 * bump(720, 731, 800, 819) + .050 * bump(1144, 1154, 1216, 1229)
  if (fore) solve(q, reach(q) + fore, tipZ(q))

  // Local detours during turns, before recomputing the held transforms.
  red[0] -= .022 * bump(1070, 1075, 1081, 1088)
          + .047 * bump(1411, 1417, 1431, 1445)
          + .041 * (bump(1537, 1544, 1548, 1554) + bump(1598, 1605, 1622, 1630))
          + .060 * bump(1642, 1649, 1661, 1675)
          + .025 * (bump(823, 830, 835, 842) + bump(1165, 1170, 1173, 1179) + bump(1513, 1518, 1522, 1528))
          + .023 * (bump(1182, 1186, 1191, 1197) + bump(1282, 1287, 1292, 1298))
  for (const id in picks) {
    const grasp = picks[id], module = D.parts[id], part = parts[id]
    if (!part) continue
    if (part[4] === 5 && id === 'P') {
      // Once latched, the pack follows the child base through yaw wraps.
      const root = f.nroot, next = g.nroot, t = i - j
      const h = mix(root[2], next[2], t)
      part[0] = mix(root[0], next[0], t) + .113 * cos(h)
      part[1] = mix(root[1], next[1], t) + .113 * sin(h)
      part[3] = h - 1.5 * PI
      continue
    }
    if (part[4] === 0 || (i >= grasp - 14 && i <= grasp + 13)) {
      const bottom = id === 'M4' ? tipZ(module.q) - .005 : low[id]
      const rest = id === 'M1' ? .005 : floor - bottom
      const pad = module.items[1], z = rest + pad.c[2] + pad.s[1] / 2 - insertion
      if (part[4] === 0) {
        const still = frames[grasp - 1]
        mount(part, module, still.red, still.q, z)
        if (id === 'M2') part[1] -= side
      }
      // Descend vertically to the floor-supported part, pause to engage,
      // and return to the recorded lift height before the drive begins.
      const a = grasp - 14, b = grasp + 13
      if (i >= a && i <= b) {
        const down = mix(tipZ(frames[a].q), z, ease(i, a, grasp - 4))
        solve(q, reach(q), mix(down, tipZ(frames[b].q), ease(i, grasp, b)))
      }
    }
    // The base now contains three heavy drives. Keep its wheels on
    // the glass. The cup guides it in XY without lifting its weight.
    if (id==='M1' && part[4]===1) {
      const pad=module.items[1]
      solve(q,reach(q),.005+pad.c[2]+pad.s[1]/2-insertion)
    }
    if (part[4] === 1) mount(part, module, red, q, tipZ(q))
  }
}
