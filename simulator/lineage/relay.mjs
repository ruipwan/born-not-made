// A lineage indexes the recorded Double Wall frames. Each cycle's reference
// plane is the previous newborn's docking face, in metres along the tank.
export const names = ['I', 'II', 'III', 'IV']

export function makeLineage(data) {
  const { stages, fr, read } = data
  const byKey = new Map(stages.map(s => [s.key, s]))
  const cycle = stages.slice(0, stages.indexOf(byKey.get('relay_gel')) + 1)
  const mount = byKey.get('relay_gel').i1 - 1
  const stride = read.nb_dock_tdx + fr.nbx[mount]
  const parked = [fr.hdx[mount], fr.hdy[mount]]
  const first = byKey.get('gel').i0
  const delta = Math.hypot(fr.tdx[mount] - stride, fr.tdy[mount])
  if (delta > 0.00005 || ['q0','q1','q2','crank','ext'].some(k =>
      Math.abs(fr[k][mount] - fr[k][first]) > 0.0001)) {
    throw new Error('The final docking pose does not match the next arm start')
  }
  const sequence = [], rounds = []
  let total = 0, real = 0
  for (let g = 0; g < names.length; ++g) {
    const round = []
    for (const s of cycle) {
      if (g && s.key === 'dock') continue // the previous relay already docked
      const stage = { ...s, n: sequence.length + 1, k: s.key, g,
        dx: g * stride, d0: total, r0: real, local: round.length }
      round.push(stage)
      sequence.push(stage)
      total += s.disp
      real += s.real
      // Show that IV can print. Leave its folded successor inside.
      if (g === names.length - 1 && s.key === 'cure') break
    }
    rounds.push(round)
  }
  const old = names.slice(1).map((_, g) => [g * stride + parked[0], parked[1]])
  return { sequence, rounds, total, real, stride, old, mount, delta,
    // Extend only the far end to keep the recorded distances and clearance.
    x1: data.tank.x1 + stride * (names.length - 2) }
}

export function locate(line, t) {
  let i = line.sequence.findIndex(s => t < s.d0 + s.disp)
  if (i < 0) i = line.sequence.length - 1
  const s = line.sequence[i]
  const f = Math.max(0, Math.min(1, (t - s.d0) / s.disp))
  return { i, s, f, tau: f * s.real }
}

export function startTime(line, params) {
  const t = Number(params.get('t'))
  if (params.has('t') && Number.isFinite(t)) return Math.max(0, Math.min(t, line.total - 0.001))
  const key = params.get('gen') || params.get('parent') || 'I'
  const g = Math.min(names.length - 1, Math.max(0, names.indexOf(key.toUpperCase()), (+key || 1) - 1))
  const round = line.rounds[Math.floor(g)] || line.rounds[0]
  const stage = round.find(s => s.k === params.get('stage')) || round[0]
  const f = Math.min(0.99999, Math.max(0, Number(params.get('f')) || 0))
  return stage.d0 + f * stage.disp
}
