"""hit.py: hard parts that must not go through each other (hit.c) from Python. Units m, rad; poses 4 x 4 or 3 x 4.

    import hit
    a, b = hit.Mesh(points, triangles), hit.box(0.04, 0.04, 0.04)
    hit.dist(a, Ta, b, Tb)                              # 0: they cut each other
    arm = hit.Arm(base, origins, limits); arm.body(mesh, link)       # joints turn round z of their own frame
    arm.scene([(shell, T, ()), ...], wet=0.09)          # what stands round it
    arm.room(q); arm.move(p, q, margin); arm.plan(p, q, margin); arm.ik(tip, axis, length, q)
"""
import ctypes as C, os, shutil, subprocess, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); _l = None
dp, ip, vp, d, i = C.POINTER(C.c_double), C.POINTER(C.c_int), C.c_void_p, C.c_double, C.c_int


def lib():
    global _l
    if _l: return _l
    out = os.path.join(tempfile.mkdtemp(prefix="hit_"), "hit.so")
    for c in [[c] for c in ("gcc", "cc", "clang") if shutil.which(c)] + [[sys.executable, "-m", "ziglang", "cc"]]:
        p = subprocess.run(c + ["-O3", "-march=native", "-fno-math-errno", "-shared", "-fPIC", os.path.join(HERE, "hit.c"), "-o", out, "-lm"], capture_output=True, text=True)
        if p.returncode == 0: break
    else: raise RuntimeError("hit.c did not compile: " + p.stderr[-800:])
    _l = C.CDLL(out)
    for n, r, a in [("mesh_new", vp, [dp, ip, i]), ("mesh_dist", d, [vp, dp, vp, dp, d]), ("arm_new", vp, [i, dp, dp, dp, d]), ("arm_body", i, [vp, vp, i, dp]), ("arm_pair", None, [vp, i, i, i]), ("arm_clear", None, [vp]),
                    ("arm_ob", i, [vp, vp, dp, i]), ("arm_ob_move", None, [vp, i, dp]), ("arm_wet", None, [vp, d, i]), ("arm_fk", None, [vp, dp, dp]), ("arm_room", d, [vp, dp, d, d]), ("arm_who", None, [vp, ip]), ("arm_move", i, [vp, dp, dp, d, dp, dp]),
                    ("arm_plan", i, [vp, dp, dp, d, i, dp, i]), ("mesh_free", None, [vp]), ("field_new", vp, [dp, d, ip, d]), ("field_add", None, [vp, vp, dp]), ("field_sweep", None, [vp, vp, i]), ("field_beyond", None, [vp, i, d]), ("arm_body_at", None, [vp, i, dp]), ("arm_cone", None, [vp, d]), ("arm_inway", i, [vp, dp, vp, d]), ("arm_fold", i, [vp, dp, vp, d, d, i, dp, i, ip]), ("arm_field", None, [vp, vp, i]), ("arm_ik", i, [vp, dp, dp, d, dp, i]), ("seed", None, [C.c_ulonglong])]:
        f = getattr(_l, n); f.restype = r; f.argtypes = a
    return _l


def _d(x): x = np.ascontiguousarray(x, float); return x, x.ctypes.data_as(dp)
def pose(T): T = np.asarray(T, float); return np.ascontiguousarray(T[:3, :4]) if T.ndim == 2 else np.ascontiguousarray(T[:12])
def trans(x, y=0, z=0, yaw=0): c, s = np.cos(yaw), np.sin(yaw); return np.array([[c, -s, 0, x], [s, c, 0, y], [0, 0, 1, z], [0, 0, 0, 1.]])
I = np.eye(4)


class Mesh:
    def __init__(s, v, t): s.v = np.ascontiguousarray(v, float).reshape(-1, 3); s.t = np.ascontiguousarray(t, np.int32).reshape(-1, 3); s.h = lib().mesh_new(C.cast(C.c_void_p(s.v.ctypes.data), dp), C.cast(C.c_void_p(s.t.ctypes.data), ip), len(s.t))      # not data_as: it holds the arrays in a circle and the memory runs full
    def free(s): lib().mesh_free(s.h); s.h = None      # only when no arm and no scene holds it any more


def box(x, y, z, at=(0, 0, 0)):
    v = np.array([[a, b, c] for a in (-.5, .5) for b in (-.5, .5) for c in (-.5, .5)]) * [x, y, z] + at
    return Mesh(v, [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])


def rod(r0, r1, z0, z1, n=20):
    a = np.arange(n) * 2 * np.pi / n; v = np.vstack([np.c_[r * np.cos(a), r * np.sin(a), 0 * a + z] for r, z in ((r0, z0), (r1, z1))] + [[[0, 0, z0], [0, 0, z1]]]); t = []
    for k in range(n): m = (k + 1) % n; t += [[k, m, n + k], [m, n + m, n + k], [2 * n, m, k], [2 * n + 1, n + k, n + m]]
    return Mesh(v, t)


def dist(a, Ta, b, Tb, cut=1.0): return lib().mesh_dist(a.h, _d(pose(Ta))[1], b.h, _d(pose(Tb))[1], cut)


class Field:
    """distances to things that stand still on a grid: a guide for quick search; the exact test decides"""
    def __init__(s, lo, hi, h, obs, far=.08):
        lo = np.array(lo, float); n = (np.ceil((np.array(hi) - lo) / h).astype(np.int32) + 1).astype(np.int32); s.h = lib().field_new(lo.ctypes.data_as(dp), h, n.ctypes.data_as(ip), far)
        for m, T in obs: lib().field_add(s.h, m.h, _d(pose(T))[1])

    def beyond(s, v, axis=0): lib().field_beyond(s.h, axis, v)
    def sweep(s, g, cells): lib().field_sweep(s.h, g.h, cells)


class Arm:
    def __init__(s, base, org, lim, selfgap=0.0):
        s.n = len(org); s.keep = []; s.names = []; s.obs = []; s.lim = np.array(lim, float); s.h = lib().arm_new(s.n, _d(pose(base))[1], _d(np.concatenate([pose(o).ravel() for o in org]))[1], _d(s.lim)[1], selfgap)
    def body(s, m, link, T=I, name=""): s.keep.append(m); s.names.append(name or str(link)); b = lib().arm_body(s.h, m.h, link, _d(pose(T))[1]); assert b >= 0, "too many bodies: NL in hit.c"; return b
    def pair(s, a, b, on=True): lib().arm_pair(s.h, a, b, int(on))
    def scene(s, obs, wet=None, wetmask=~0):      # obs: (mesh, pose, bodies of the arm that may touch it, name)
        L = lib(); L.arm_clear(s.h); s.obs = obs
        for o in obs:
            k = 0
            for b in (o[2] if len(o) > 2 else ()): k |= 1 << b
            assert L.arm_ob(s.h, o[0].h, _d(pose(o[1]))[1], k) >= 0
        if wet is not None: L.arm_wet(s.h, wet, wetmask & 0x7fffffff)
    def field(s, f=None, skip=()): lib().arm_field(s.h, f.h if f else None, sum(1 << b for b in skip))
    def body_at(s, b, T): lib().arm_body_at(s.h, b, _d(pose(T))[1])
    def cone(s, c=0): lib().arm_cone(s.h, c)
    def inway(s, q, g, m=.003): return lib().arm_inway(s.h, _d(q)[1], g.h, m)
    def fold(s, q, g, gm=.003, margin=.0025, tries=20000):
        """a way out of the way of what field g holds: (poses, how many points are still in the way)"""
        o = np.zeros((4000, s.n)); b = np.zeros(1, np.int32); c = lib().arm_fold(s.h, _d(q)[1], g.h, gm, margin, tries, o.ctypes.data_as(dp), 4000, b.ctypes.data_as(ip)); return o[:c].copy(), int(b[0])
    def shift(s, i, T): lib().arm_ob_move(s.h, i, _d(pose(T))[1])
    def fk(s, q): o = np.zeros((s.n + 1, 12)); lib().arm_fk(s.h, _d(q)[1], o.ctypes.data_as(dp)); return o.reshape(-1, 3, 4)
    def room(s, q, cut=0.05, stop=0.0): return lib().arm_room(s.h, _d(q)[1], cut, stop)
    def who(s):
        w = (C.c_int * 2)(); lib().arm_who(s.h, w); a, b = w
        return "" if a < 0 else s.names[a] + " / " + ("liquid" if b == -2 else "what stands there (field)" if b == -3 else "the lean of the tool" if b == -4 else s.names[b - 160] if b >= 160 else (s.obs[b][3] if len(s.obs[b]) > 3 else str(b)))
    def move(s, p, q, margin=0.0): at, le = C.c_double(1), C.c_double(0); ok = lib().arm_move(s.h, _d(p)[1], _d(q)[1], margin, C.byref(at), C.byref(le)); return bool(ok), at.value, le.value
    def plan(s, p, q, margin=0.003, tries=20000):
        o = np.zeros((4000, s.n)); k = lib().arm_plan(s.h, _d(p)[1], _d(q)[1], margin, tries, o.ctypes.data_as(dp), 4000); return o[:k].copy() if k > 0 else None
    def ik(s, tip, axis, length, q, iters=40): q = np.array(q, float); ok = lib().arm_ik(s.h, _d(tip)[1], _d(axis)[1], length, q.ctypes.data_as(dp), iters); return q if ok else None
