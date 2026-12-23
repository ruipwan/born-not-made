"""skin.py: the small engine of Born, Not Made (skin.c) from Python, with numpy arrays.
Units m, kg, s, N, Pa. z is up. Needs numpy and a C compiler (gcc or cc, else: pip install ziglang).

    import skin
    r = skin.run(rest, tris, start=start, end=10, frames=100, E=0.6e6, thickness=0.0026,
                 air=[(0, 0.003)],                            # a closed amount of air: 3 L. With air_mode="pressure": Pa
                 solid=skin.Solid.of(fn, lo, hi, h),          # signed distance of a hard body, positive outside
                 solid_path=[(0, 0, 0, 0), (20, -0.2, 0, 0)], mu=0.3, water=0.08)
    r.x (frames, points, 3)   r["V_L"], r["com"], r["solid_N"] (one value per frame)   r.end (summary)   r.sound() (what speaks against it)

rest is the printed form, start the place at the beginning, tris the triangles, seen from outside against the clock.
Several bodies in one scene: stack their points and triangles; every closed one has air of its own.
"""
import json, os, shutil, subprocess, sys, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
_exe = None


def build():
    """compile skin.c once; returns the path of the program"""
    global _exe
    src = os.path.join(HERE, "skin.c")
    if _exe and os.path.exists(_exe): return _exe
    d = tempfile.mkdtemp(prefix="skin_"); out = os.path.join(d, "skin")
    for c in [[c] for c in ("gcc", "cc", "clang") if shutil.which(c)] + [[sys.executable, "-m", "ziglang", "cc"]]:
        p = subprocess.run(c + ["-O3", "-march=native", "-ffast-math", src, "-o", out, "-lm"], capture_output=True, text=True)
        if p.returncode == 0: _exe = out; return out
    raise RuntimeError("skin.c did not compile: " + p.stderr[-800:])


def volume(x, tris):
    a, b, c = (x[tris[:, i]] for i in range(3)); return float(np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6)


def closed(tris):
    """True if every edge belongs to two triangles that run through it in opposite directions"""
    e = np.vstack([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]); f = {tuple(q) for q in e.tolist()}
    return len(f) == len(e) and all((b, a) in f for a, b in f)


def bodies(tris, n):
    """the pieces that hang together: a number for every triangle, in the order of their first point"""
    q = np.arange(n)
    while True:
        m = q[tris].min(1); new = q.copy(); np.minimum.at(new, tris.ravel(), np.repeat(m, 3)); new = new[new]
        if (new == q).all(): break
        q = new
    return np.unique(q[tris[:, 0]], return_inverse=True)[1]


def refine(tris, *fields):
    """every triangle into four; fields: arrays (points, 3), such as rest and start"""
    n = len(fields[0]); mid = {}; new = []
    def m(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: mid[k] = n + len(mid)
        return mid[k]
    for a, b, c in tris.tolist(): ab, bc, ca = m(a, b), m(b, c), m(c, a); new += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
    k = np.array(list(mid.keys())); return (np.array(new, np.int32),) + tuple(np.vstack([f, 0.5 * (f[k[:, 0]] + f[k[:, 1]])]) for f in fields)


class Solid:
    """a hard body as signed distance on a grid (x, y, z), positive outside. mirror: only the half y >= 0 is stored"""
    def __init__(s, sd, x0, y0, z0, h, mirror=False): s.sd = np.asarray(sd, np.float32); s.g = (x0, y0, z0, h); s.mirror = mirror

    @classmethod
    def of(cls, fn, lo, hi, h, mirror=False):
        """fn(points (n, 3)) gives the signed distance; lo, hi: the corners of the grid, h: its step"""
        ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
        return cls(np.asarray(fn(P.reshape(-1, 3))).reshape(P.shape[:3]), lo[0], lo[1], lo[2], h, mirror)


class Result:
    def __init__(s, x, log, end, note): s.x, s.log, s.end, s.note = x, log, end, note

    def __getitem__(s, key): return np.array([q[key] for q in s.log])

    def sound(s):
        """what speaks against the result; an empty list is good"""
        w = []; e = s.end
        if not e.get("done"): w.append("the run broke off")
        if e.get("crossings_most", 0): w.append("the skin passes through itself, at most in %d places" % e["crossings_most"])
        if e.get("deepest_in_solid_mm", 0) > 2: w.append("the skin reaches %.1f mm into the solid" % e["deepest_in_solid_mm"])
        if e.get("inertia_kg", 0) > 1.5 * e.get("mass_kg", 1): w.append("inertia is %.1f times the mass: fine for slow motion, wrong for fast motion" % (e["inertia_kg"] / e["mass_kg"]))
        n = sum(q["too_fast"] for q in s.log) / (e.get("steps", 1) * s.x.shape[1])
        if n > 1e-5: w.append("%.3f %% of all steps of a point ran into the speed limit: fast motion is shown too slow" % (100 * n))
        return w


def _table(airs, solid, force, handle):
    """tracks of (t, values...) with times of their own to one timetable; between the times everything runs straight"""
    tr = [([1, 2, 3], solid), ([4, 5, 6], force), ([7, 8, 9, 10], handle)] + [([11 + i], a) for i, a in enumerate(airs)]
    T = sorted({float(r[0]) for _, w in tr if w is not None for r in w}) or [0.0]; out = np.zeros((len(T), 11 + len(airs))); out[:, 0] = T; out[:, 10] = 1
    for c, w in tr:
        if w is None: continue
        w = np.array([list(r) + [1.0] * (1 + len(c) - len(r)) for r in w], float)
        for j, col in enumerate(c): out[:, col] = np.interp(T, w[:, 0], w[:, 1 + j])
    return out


def run(rest, tris, start=None, *, end, frames=100, E=0.6e6, thickness=0.0026, rho=1080, mu=0.3, dt=1e-4, air=None, air_mode="amount", solid=None, solid_path=None, force=None,
        handle=None, handle_path=None, ties=None, tie_length=None, extra=None, water=None, region=None, cushion=None, chambers=None, allow_crossing=False, keep=None, **options):
    """air: [(t, value)], m3 of a closed amount (its volume without overpressure) or, with air_mode "pressure", Pa, or, with air_mode "water", m3 of water (its weight presses). air_mode may be a list, one for each body. For several closed bodies a list of such tracks, None for a body that is open to the room.
    solid_path, force: [(t, x, y, z)]; the force acts on the whole. handle: indices of points that are pulled along handle_path [(t, x, y, z, on)], on = 0 lets go.
    ties: pairs of points joined by a thread of tie_length (quilted walls). extra: mass per point in kg that sits inside the wall or the body (electronics): it weighs in full, the body around it already pushes the water aside.
    water: level z. region: (x, z), for places with x below it, seen from the solid, the liquid stands at z (gel in the head).
    cushion: (low, high, x0, y0, h), two height fields (x, y) of the floor of the solid; it rises between the options cu0 and cu1 and sinks between cu2 and cu3.
    options go to skin.c as they are, for example bend=0.25, seam=0.12, wr=0.02, drag=8, hf=5, floor=-0.01, g=9.81. keep: path for the frames file."""
    rest = np.ascontiguousarray(rest, float); tris = np.ascontiguousarray(tris, np.int32); start = rest if start is None else np.ascontiguousarray(start, float); N = len(rest)
    part = bodies(tris, N); shut = [closed(tris[part == b]) for b in range(part.max() + 1)]; num = np.cumsum(shut) - 1; body = np.where(np.array(shut)[part], num[part], -1).astype(np.int32); nB = int(sum(shut))
    for b in range(nB):
        if volume(rest, tris[body == b]) <= 0: raise ValueError("printed form %d is inside out: turn its triangles round" % b)
        if volume(start, tris[body == b]) < 0: raise ValueError("body %d starts inside out against its printed form (left and right exchanged?)" % b)
    if chambers is not None:      # (chamber of every triangle, [(ring of points, chamber that the ring runs round against the clock seen from outside of it, the other)])
        body = np.asarray(chambers[0], np.int32).copy(); nB = int(body.max()) + 1
    airs = [air] if air is not None and np.ndim(air[0]) == 1 and np.ndim(air[0][0]) == 0 else list(air or [])
    if len(airs) > nB: raise ValueError("%d airs for %d closed bodies: a skin with a hole can not hold air" % (len(airs), nB))
    airs += [None] * (nB - len(airs)); ms_ = [air_mode] * nB if isinstance(air_mode, str) else list(air_mode); mode = np.array([0 if a is None else {"amount": 1, "pressure": 2, "water": 3}[k] for a, k in zip(airs, ms_)], np.int32)
    tb = _table(airs, solid_path, force, handle_path); hd = np.zeros(0, np.int32) if handle is None else np.asarray(handle, np.int32); ex = np.zeros(N) if extra is None else np.asarray(extra, float)
    ti = np.zeros((0, 2), np.int32) if ties is None else np.ascontiguousarray(ties, np.int32); tl = np.broadcast_to(np.asarray(0.0 if tie_length is None else tie_length, float), len(ti)).copy()
    d = tempfile.mkdtemp(prefix="skinrun_"); sf, ff = os.path.join(d, "scene.bin"), keep or os.path.join(d, "frames.bin"); G = solid.sd.shape if solid is not None else (0, 0, 0)
    with open(sf, "wb") as w:
        w.write(np.array([0x4E494B53, 1, N, len(tris), *G, int(bool(solid is not None and solid.mirror)), len(tb), len(hd), nB, len(ti)], np.int32).tobytes())
        for a in (rest, start, ex, tris, body, mode, hd, ti, tl, tb): w.write(a.tobytes())
        if solid is not None: w.write(np.array(solid.g, float).tobytes()); w.write(solid.sd.tobytes())
    if chambers is not None:
        with open(sf + ".walls", "wb") as w:
            w.write(np.int32(len(chambers[1])).tobytes())
            for ring, a_, b_ in chambers[1]: w.write(np.array([len(ring), a_, b_], np.int32).tobytes()); w.write(np.asarray(ring, np.int32).tobytes())
    if cushion is not None:
        lo_, hi_, x0_, y0_, h_ = cushion
        with open(sf + ".cushion", "wb") as w: w.write(np.array(lo_.shape, np.int32).tobytes()); w.write(np.array([x0_, y0_, h_], float).tobytes()); w.write(np.ascontiguousarray(lo_, np.float32).tobytes()); w.write(np.ascontiguousarray(hi_, np.float32).tobytes())
    opt = dict(end=end, frames=frames, E=E, t=thickness, rho=rho, mu=mu, dt=dt)
    if water is not None: opt["zw"] = water
    if region is not None: opt["lx"], opt["lz"] = region
    opt.update(options); cmd = [build(), sf, ff]
    for k, val in opt.items(): cmd += ["-" + k, repr(float(val)) if isinstance(val, (float, np.floating)) else str(val)]
    p = subprocess.run(cmd, capture_output=True, text=True); L = [json.loads(q) for q in p.stdout.splitlines() if q.startswith("{")]
    if not L: raise RuntimeError(p.stderr[-600:])
    end_ = L.pop() if "done" in L[-1] else {"done": False}; x = np.fromfile(ff, np.float32).reshape(-1, N, 3)[:len(L)]; shutil.rmtree(d, ignore_errors=True)
    if nB == 1:
        for q in L: q["V_L"], q["p_Pa"] = q["V_L"][0], q["p_Pa"][0]
    if end_.get("crossings_start", 0) and not allow_crossing: raise ValueError("the start passes through itself in %d places: no engine can compute that rightly (allow_crossing=True to go on)" % end_["crossings_start"])
    return Result(x, L, end_, p.stderr.strip())


def halve(rest, tris, start=None, *, dt=1e-4, **k):
    """the same run with half the time step: (first result, second result, largest and mean distance of the last frames in m). A result counts only if this is small against what is asked"""
    a = run(rest, tris, start, dt=dt, **k); b = run(rest, tris, start, dt=dt / 2, **k); d = np.linalg.norm(a.x[-1] - b.x[-1], axis=1); return a, b, float(d.max()), float(d.mean())


def to_page(frames, nu, nv, path, q=2e-5):
    """frames of a body of nu stations x nv ring points (its first nu * nv points) as int16 for the site, the form of simulator/whole/birth.bin"""
    a = np.asarray(frames)[:, :nu * nv].reshape(-1, nu, nv, 3); np.round(a / q).astype("<i2").tofile(path); return a.shape
