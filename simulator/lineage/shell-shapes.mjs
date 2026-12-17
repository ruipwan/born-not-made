import {driveSlot} from './drive-slot.mjs?v=pair2'
// Collision surfaces in Double Wall's own z-up, metre-scale frame. The rise
// of both sills is already in quilt.json. Moving the tail moves its deck too.
async function skin(q, name) {
  if (q[name + 'F']) return q[name + 'F']
  const bytes = Uint8Array.from(atob(q[name]), c => c.charCodeAt(0))
  if (q.enc !== 'int16-gzip') return new Float32Array(bytes.buffer)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw = new Int16Array(await new Response(stream).arrayBuffer())
  return Float32Array.from(raw, x => x * q.scale)
}

// A normal offset at the two re-entrant corners of the outer skin folds
// several adjacent quilt strips back through each other. On just those arcs,
// enforce increasing distance along the 45-degree tangent (-sign*y - z)
// by averaging forward and reverse envelopes. Leave the inner gel surface,
// both end rings and the full-resolution artwork untouched.
function outerContactSurface(outer, {na,nv}) {
  const contact = outer.slice()
  const first = nv/4, last = 3*nv/8, spacing = .0003
  const forward = new Float64Array(last+1)
  for (let r = 1; r < na-1; r++) for (const sign of [-1,1]) {
    const base = 3*(r*nv + (sign>0 ? nv-1 : 0))
    const at = j => base - sign*3*j
    const x = outer[at(nv/3)]
    if (x < .042 || x > .365) continue
    let lo = -Infinity
    for (let j = first; j <= last; j++) {
      const p = at(j), t = -sign*outer[p+1]-outer[p+2]
      lo = Math.max(t,lo+spacing)
      forward[j] = lo
    }
    let hi = Infinity
    for (let j = last; j >= first; j--) {
      const p = at(j), t = -sign*outer[p+1]-outer[p+2]
      hi = Math.min(t,hi-spacing)
      const delta = (hi + forward[j] - 2*t)/4
      contact[p+1] -= sign*delta
      contact[p+2] -= delta
    }
  }
  return contact
}

// Split both triangles sharing a long edge whenever its midpoint strays
// from the source surface. Process finer levels first so every required
// midpoint also forces its ancestors to split, including across the UV seam.
function quiltMesh({na, nv}, outer, inner) {
  const v = [], i = []
  const pitch = nv + 1
  const index = p => Math.floor(p / pitch) * nv + (p % pitch) % nv
  const step = 8, first = (na - 1) % step
  if (nv % step) throw Error('Unexpected quilt circumference')
  const roots = []
  for (let row = first; row < na - 1; row += step) {
    for (let col = 0; col < nv; col += step) {
      const a = row * pitch + col, b = a + step, c = a + step * pitch
      roots.push(b, c, a, c, b, c + step)
    }
  }
  const levels = [roots]
  // Each pair of bisections halves both dimensions of a grid tile.
  for (let stride = step; stride > 1; stride /= 2) {
    for (let pass = 0; pass < 2; pass++) {
      const prev = levels.at(-1), next = new Uint32Array(prev.length * 2)
      for (let j = 0; j < prev.length; j += 3) {
        const a = prev[j], b = prev[j+1], c = prev[j+2], m = (a+b)/2
        let k = 2*j
        next[k++] = c; next[k++] = a; next[k++] = m
        next[k++] = b; next[k++] = c; next[k++] = m
      }
      levels.push(next)
    }
  }
  function side(points, flip, tolerance) {
    const split = new Uint8Array(na * nv)
    const ids = new Int32Array(na * nv).fill(-1)
    const vertex = p => {
      if (ids[p] < 0) {
        ids[p] = v.length / 3
        v.push(points[3*p], points[3*p+1], points[3*p+2])
      }
      return ids[p]
    }
    const tri = (a, b, c) => {
      const x = vertex(index(a)), y = vertex(index(b)), z = vertex(index(c))
      if (flip) i.push(x, z, y)
      else i.push(x, y, z)
    }
    // Keep both edges unabridged for the shared cuff and rolled lip.
    split.fill(1, first * nv, (first + 1) * nv)
    split.fill(1, (na - 1) * nv)
    for (let d = levels.length - 2; d >= 0; d--) {
      const list = levels[d]
      for (let j = 0; j < list.length; j += 3) {
        const a = list[j], b = list[j+1], c = list[j+2], m = index((a+b)/2)
        if (split[m]) continue
        if (d < levels.length-2 && (split[index((a+c)/2)] || split[index((b+c)/2)])) {
          split[m] = 1
          continue
        }
        const x = 3*index(a), y = 3*index(b)
        let error = 0
        for (let k = 0; k < 3; k++)
          error += (points[3*m+k] - (points[x+k]+points[y+k])/2)**2
        if (error > tolerance**2) split[m] = 1
      }
    }
    function emit(a,b,c,d) {
      const m = (a+b)/2
      if (d === levels.length-1 || !split[index(m)]) return tri(a,b,c)
      emit(c,a,m,d+1)
      emit(b,c,m,d+1)
    }
    for (let j = 0; j < roots.length; j += 3)
      emit(roots[j], roots[j+1], roots[j+2], 0)
    // Keep the few extra rows at the steep docking bend at full resolution.
    for (let r = 0; r < first; r++) for (let j = 0; j < nv; j++) {
      const a = r * pitch + j, b = a + 1, c = a + pitch
      tri(a,b,c)
      tri(b,c+1,c)
    }
    return ids
  }
  const out = side(outerContactSurface(outer, {na,nv}), false, .0025)
  const inn = side(inner, true, .0018)
  for (const r of [0, na-1]) for (let j = 0; j < nv; j++) {
    const p = r*nv+j, q = r*nv+(j+1)%nv
    if (r) i.push(out[p],out[q],inn[p], inn[p],out[q],inn[q])
    else i.push(out[p],inn[p],out[q], inn[p],inn[q],out[q])
  }
  return {v:Float32Array.from(v), i:Uint32Array.from(i)}
}

function tailMesh({tail, floor_mesh:deck}) {
  // The original loft has 151 rings of 110 vertices followed by a final
  // 220-point docking rim. Keep the slot in the keel and the entire sill.
  const n = 110, last = 150
  const v = [], i = []
  const ring = r => {
    const start = v.length / 3
    v.push(...tail.v.slice(3*r*n, 3*(r+1)*n))
    return start
  }
  // The rounded tip has coincident points. Use one apex and start with
  // the first full ring after those quantisation duplicates.
  v.push(...tail.v.slice(0,3))
  // Refine a span at its worst row until all omitted samples are within
  // 1 mm of linear interpolation. This keeps the abrupt keel cuts.
  const rows = [6]
  function loft(a,b) {
    let worst = 1e-6, mid = -1
    for (let r = a+1; r < b; r++) {
      const u = (r-a)/(b-a)
      for (let j = 0; j < 3*n; j += 3) {
        let err = 0
        for (let k = j; k < j+3; k++)
          err += (tail.v[3*n*r+k] - (1-u)*tail.v[3*n*a+k] - u*tail.v[3*n*b+k])**2
        if (err > worst) { worst = err; mid = r }
      }
    }
    if (mid < 0) rows.push(b)
    else { loft(a, mid); loft(mid, b) }
  }
  loft(6,last)
  // Resolve the aft keel and the ends of both contact lands.
  for (const r of [89,106,111,120,121]) if (!rows.includes(r)) rows.push(r)
  rows.sort((a,b)=>a-b)
  let prev = 0
  for (const r of rows) {
    const row = ring(r)
    for (let j = 0; j < n; j++) {
      const k = (j+1)%n
      if (prev) i.push(prev+j,prev+k,row+j)
      i.push(prev ? prev+k : 0, row+k, row+j)
    }
    prev = row
  }
  // Keep every vertex of the mating seam. Shared heads use the full
  // quilt edge here, with a different pitch from the 220-point cuff.
  v.push(...tail.v.slice(3*(last+1)*n))
  for (let j = 0; j < tail.t.length; j += 3) {
    const a = tail.t[j], b = tail.t[j+1], c = tail.t[j+2]
    if (Math.min(a,b,c) >= last*n) {
      const off = prev - last*n
      i.push(a+off,b+off,c+off)
    }
  }
  // The same underside is cut in the display meshes. Keep the deck
  // separate to avoid welding it to the skin at coincident vertices.
  const shell = driveSlot({v,t:i}), floor = driveSlot(deck)
  const off = shell.v.length / 3
  shell.v.push(...floor.v)
  for (const k of floor.t) shell.t.push(off + k)
  return {v:Float32Array.from(shell.v), i:Uint32Array.from(shell.t)}
}

export async function shellShapes(J) {
  const [outer, inner] = await Promise.all(['outer','inner'].map(k => skin(J.quilt,k)))
  return {head:quiltMesh(J.quilt, outer, inner), tail:tailMesh(J.hull)}
}
