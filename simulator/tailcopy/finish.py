"""Tail copy, 10 Dec 2026, a quick visual pass on the run of 23 Nov (a post process on tailcopy.json, no rerun of build.py):
the head prints a new TAIL as before; a larger tank so nothing stands at a glass wall; no rack in the parent's tail; one head
on the arm (pneumatic: it prints, and it picks by suction), no tool change; no holder pick and no tile set; and the run is
finished: the new tail, with its arm, drives to the old head and docks to it. The added drives are kinematic and not yet
checked for overlap; a physically checked run is to follow."""
import json, math, re
T = json.load(open('tailcopy.json'))
if T.get('finish'): raise SystemExit('restore tailcopy.json from git first')
fr = T['fr']
# ---- a larger tank
tk = T['tank']; tk.update(x0=-1.62, x1=1.50, y1=0.56); g = tk['glass']
tk['inner_mm'] = [round((tk['x1'] - tk['x0'] - 2 * g) * 1000), round((2 * tk['y1'] - 2 * g) * 1000), tk['inner_mm'][2]]
tk['name'] = f"made to order (estimate): {tk['x1'] - tk['x0']:.2f} x {2 * tk['y1']:.2f} m outside, {tk['inner_mm'][0] / 1000:.2f} x {tk['inner_mm'][1] / 1000:.2f} m inside"
# ---- less: no rack, the run cut after the new tail has its arm, no holder and no tile set
T['parframe'] = [b for b in T['parframe'] if not (b['g'] == 'box' and b['c'][2] > 0.1)]
keys = [s['key'] for s in T['stages']]; cut = keys.index('turnNew'); T['stages'] = T['stages'][:cut]; fr[:] = fr[:T['stages'][-1]['i1'] + 1]
T['fseat']['items'] = [b for b in T['fseat']['items'] if b['m'] != 'seat']
for pid in ('H', 'TS'):
    if pid in T['order']: T['order'].remove(pid)
    T['parts'].pop(pid, None)
    for f in fr: f['parts'].pop(pid, None)
# ---- one head on the arm
for f in fr: f['tool'] = 1
# ---- the end: the parent gives way, the new tail drives to the old head and docks
sm = lambda u: u * u * (3 - 2 * u)
def bez(P, u):
    P = [list(p) for p in P]
    while len(P) > 1: P = [[a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u] for a, b in zip(P, P[1:])]
    return P[0]
def run(P, n, face=math.pi, y0=None, y1=None):
    """n poses along a Bezier line, the heading along the travel (face = pi: driven face first), blended to y0 and y1 at the ends"""
    out = []
    for i in range(n):
        u = sm(i / (n - 1)); p = bez(P, u); q = bez(P, min(1, u + 1e-3)); r = bez(P, max(0, u - 1e-3)); yaw = math.atan2(q[1] - r[1], q[0] - r[0]) + (0 if face == math.pi else math.pi)
        out.append([p[0], p[1], yaw])
    return out
def unwrap(seq, a0):
    o = []; a = a0
    for x, y, w in seq: d = (w - a + math.pi) % (2 * math.pi) - math.pi; a += d; o.append([x, y, a])
    return o
def spin(x, y, a, b, n): return [[x, y, a + (b - a) * sm(i / (n - 1))] for i in range(n)]
last = fr[-1]; P0 = last['F'][2:5]; R0 = last['red']; HD = last['head']; FPS = T['fps']
def add(key, name, short, disp, real, text, tail=None, parent=None, arm=None):
    n = int(disp * FPS); i0 = len(fr); base = fr[-1]
    for i in range(n):
        f = json.loads(json.dumps(base)); f['pen'] = 0.0
        if tail: p = tail[min(len(tail) - 1, round(i * (len(tail) - 1) / (n - 1)))]; f['F'][2:5] = [round(v, 4) for v in p]; f['nroot'] = [round(p[0] - 0.115 * math.cos(p[2]), 4), round(p[1] - 0.115 * math.sin(p[2]), 4), round(p[2], 4)]
        if parent: p = parent[min(len(parent) - 1, round(i * (len(parent) - 1) / (n - 1)))]; f['red'] = [round(v, 4) for v in p]
        fr.append(f)
    T['stages'].append(dict(key=key, name=name, short=short, disp=disp, real=real, i0=i0, i1=len(fr) - 1, text=text))
# the parent gives way to port, beside the centre line
par = unwrap(run([[R0[0], R0[1]], [R0[0] + 0.12, 0.0], [0.30, 0.37], [0.47, 0.37]], 50, face=0.0), R0[2])
par[-1][2] = par[0][2]; par = [[p[0], p[1], par[0][2] + (p[2] - par[0][2]) * (1 - sm(max(0, (i - 35) / 14)))] for i, p in enumerate(par)]
add('giveway', 'The parent gives way', 'Gives way', 5, 60, 'The parent drives to port and leaves the centre line free. It keeps its place in the tank; its old head now goes to the new tail.', parent=par)
# the new tail drives face first down the centre, into the starboard lane past the old head, and turns round behind it
XT, YT = HD[0] - 0.45, -0.11
leg1 = unwrap(run([[P0[0], P0[1]], [0.0, 0.0], [-0.25, -0.125], [-0.6, -0.125], [XT, YT]], 110), P0[2])
aim = math.atan2(HD[1] - YT, (HD[0] - 0.24) - XT)
leg2 = spin(XT, YT, leg1[-1][2], 2 * math.pi + aim, 45)
add('tohead', 'The new tail drives to the old head', 'To the head', 11, 180, 'On the wheels of its drive frame, powered from its pack, the new tail drives down the centre line, takes the starboard lane past the old head and stops behind it.', tail=leg1)
add('turn', 'It turns round', 'Turns', 5, 60, 'It turns on the spot until its open face looks at the rear cuff of the old head.', tail=leg2)
leg3 = [[XT + (HD[0] - 0.24 - XT) * sm(i / 29), YT + (HD[1] - YT) * sm(i / 29), 2 * math.pi + aim] for i in range(30)] + spin(HD[0] - 0.24, HD[1], 2 * math.pi + aim, 2 * math.pi, 25) + [[HD[0] - 0.24 + 0.24 * sm(i / 34), HD[1], 2 * math.pi] for i in range(35)]
add('join', 'It docks to the head', 'Docks', 9, 120, "It drives onto the line of the old head, straightens and closes the last 240 mm: the nine magnets of its face meet the steel disks of the head's cuff, as the parent's tail was docked. A tail born from this head, with an arm of its own, now carries the head: a whole body again.", tail=leg3)
add('end', 'Whole again', 'Whole', 4, 60, 'Two tails, each with its arm. The new one has the head and its gel and can print the next; the parent waits for a head of its own.')
# ---- words
SUB = [(r'at the starboard glass', 'on the starboard side'), (r'at the port glass', 'on the port side'), (r'at the tank edge', 'in the tank'), (r' Tool change in the tail: print needle off, holder on\.', ''), (r'The needle prints', 'The one head of the arm prints'), (r'; it has no tool and no sensors yet', '')]
def walk(o):
    if isinstance(o, str):
        for a, b in SUB: o = re.sub(a, b, o)
        return o
    if isinstance(o, list): return [walk(v) for v in o]
    if isinstance(o, dict): return {k: (v if k in ('outer', 'inner', 'data', 'th', 'puff', 'wall') else walk(v)) for k, v in o.items()}
    return o
for k in ('stages', 'checks', 'notes', 'text'): T[k] = walk(T[k])
drop = ('tile', 'Tile', 'pocket', 'takes a holder', 'holder from the tray', 'rack')
T['checks'] = [dict(group='Bodies', name='The added end (the parent gives way, the new tail drives to the old head and docks) checked for overlap and drive', ok=False, value='not yet: drawn kinematically on 10 Dec 2026; a checked run is to follow')] + [c for c in T['checks'] if not any(w in c['name'] for w in drop)]
T['notes'] = ["10 Dec 2026, a quick visual pass: a larger tank so nothing stands at a glass wall; no rack in the parent's tail; one head on the arm and no tool change (pneumatic: pressure prints the silicone, suction picks and lets go); no holder pick and no tile set; and the run now ends with the new tail docked to the old head. The added drives are kinematic and not yet checked; the pick stages still show the earlier magnet holder."] + [n for n in T['notes'] if 'tile set' not in n.lower()]
T['text']['handover'] = T['text']['handover'].split(' The new tail turns to the tray')[0] + ' The parent gives way, and the new tail drives to the old head and docks to it.'
T['finish'] = True
json.dump(T, open('tailcopy.json', 'w'), separators=(',', ':'))
print(len(T['stages']), len(fr), [(s['key'], s['i0'], s['i1']) for s in T['stages'][-6:]], 'turn at', XT, YT, 'aim', round(aim, 3))
