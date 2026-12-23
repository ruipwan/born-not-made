"""test_hit.py: every line must say ok. The second half compares with FCL (pip install python-fcl) when it is there."""
import sys, time, numpy as np, hit
bad = 0
def say(ok, *a):
    global bad; bad += not ok; print("ok " if ok else "NO ", *a)
a, b = hit.box(1, 1, 1), hit.box(1, 1, 1)
say(abs(hit.dist(a, hit.I, b, hit.trans(1.25), 9) - .25) < 1e-12, "two boxes 0.25 apart")
say(hit.dist(a, hit.I, b, hit.trans(.99), 9) == 0, "two boxes that cut each other")
say(abs(hit.dist(a, hit.I, b, hit.trans(1.5, 0, 0, np.pi / 4), 9) - (1 - np.sqrt(.5))) < 1e-9, "a box turned by 45 degrees, edge to face")
say(abs(hit.dist(a, hit.I, b, hit.trans(2, 2, 2), 9) - np.sqrt(3)) < 1e-9, "corner to corner")
wall = hit.box(.0002, 4, 4); arm = hit.Arm(hit.I, [hit.I], [(-9, 9)]); arm.body(hit.box(.8, .02, .02, (.5, 0, 0)), 1); arm.scene([(wall, hit.trans(.5, 0, 0), ())])
p, q = [np.pi / 2], [-np.pi / 2]; say(arm.room(p) > 0 and arm.room(q) > 0, "a bar on one side of a thin wall, then on the other"); say(not arm.move(p, q)[0], "a swing through a wall of 0.2 mm is found, though both ends are free")
g = hit.Arm(hit.I, [hit.I, hit.trans(.5), hit.trans(.5)], [(-3, 3)] * 3); [g.body(hit.box(.5, .04, .04, (.25, 0, 0)), k) for k in (1, 2, 3)]; g.scene([(hit.box(.3, .1, .3), hit.trans(1.0), ())]); hit.lib().seed(3)
w = g.plan([.9, 0, 0], [-.9, 0, 0], .005); say(w is not None and all(g.move(w[k], w[k + 1], .004)[0] for k in range(len(w) - 1)), "a way round a post, free all along" + ("" if w is None else f", {len(w)} poses"))
t = np.array([.9, .3, 0.])
r = np.random.default_rng(1); org = [hit.trans(0, 0, .1), np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), hit.trans(.2), np.array([[0, 0, 1, .2], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]]), np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])]; k6 = hit.Arm(hit.I, org, [(-3, 3)] * 6); n = 0
for _ in range(200):
    q0 = r.uniform(-1.5, 1.5, 6); E = k6.fk(q0)[-1]; s = k6.ik(E[:, 3] + .1 * E[:, 2], E[:, 2], .1, q0 + r.normal(0, .2, 6))
    if s is not None: F = k6.fk(s)[-1]; n += np.linalg.norm(F[:, 3] + .1 * F[:, 2] - E[:, 3] - .1 * E[:, 2]) < 1e-4
say(n > 190, f"inverse kinematics: {n} of 200 found, within 0.1 mm")
try: import fcl
except ImportError: print("    FCL not here: comparison left out")
else:
    def blob(n): u = r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; from scipy.spatial import ConvexHull; h = ConvexHull(u); return u * r.uniform(.6, 1, (n, 1)), h.simplices
    (va, ta), (vb, tb) = blob(900), blob(700); A, B = hit.Mesh(va, ta), hit.Mesh(vb, tb); m = []
    for v, t in ((va, ta), (vb, tb)): x = fcl.BVHModel(); x.beginModel(len(t), len(v)); x.addSubModel(v, t); x.endModel(); m.append(x)
    err = 0; mis = 0; hits = 0; tm = [0, 0]
    for _ in range(400):
        R, _r = np.linalg.qr(r.normal(size=(3, 3))); R *= np.sign(np.linalg.det(R)); T = np.eye(4); T[:3, :3] = R; T[:3, 3] = r.normal(size=3) * .95
        o = fcl.CollisionObject(m[0], fcl.Transform()), fcl.CollisionObject(m[1], fcl.Transform(R, T[:3, 3])); t0 = time.time(); c = fcl.collide(*o, fcl.CollisionRequest(), fcl.CollisionResult()) > 0; f = 0 if c else fcl.distance(*o, fcl.DistanceRequest(), fcl.DistanceResult()); t1 = time.time(); e = hit.dist(A, hit.I, B, T, 9); t2 = time.time(); tm[0] += t1 - t0; tm[1] += t2 - t1
        hits += c; mis += c != (e == 0); err = max(err, 0 if c else abs(e - f))
    say(mis == 0 and err < 1e-6, f"400 places of two rough bodies against FCL: {hits} cut, {mis} answers differ, distances within {err:.1e} m; {tm[1] / .4:.2f} ms each, FCL {tm[0] / .4:.2f} ms")
sys.exit(bad > 0)
