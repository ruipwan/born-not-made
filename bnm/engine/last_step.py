"""last_step.py: the last step of the birth on the Whole process page, computed with skin.c. An example of a full scene.
The newborn is out except for its rear end (frame 72 of the page), the arm has let go. The parent backs away 199 mm. Does the newborn stay? If not, how hard must it be pulled?
python3 last_step.py FRICTION [half] [lighter]     half: half the time step; lighter: the electronics as light under water as in the first version of this test (an error, kept to compare)
Needs last_step_scene.npz: printed form, start, triangles, distance field of the head.

Result of 23 Dec 2026, parent 199 mm back:
    friction   newborn goes back with it   it comes free at an outward pull of
    0.02       203 mm                      2.5 N
    0.1        201 mm                      2.6 N
    0.3        200 mm                      3.4 N
    0.3 half   199 mm                      2.1 N
So it does not stay behind. The pull is only known as 2 to 3.5 N: half the time step moves it by more than friction does. While the parent
backs away no skin passes through itself; during the pull 2 to 10 single places do (sharp folds, edge on edge)."""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin

mu = float(sys.argv[1]); half = "half" in sys.argv; light = "lighter" in sys.argv
Z = np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "last_step_scene.npz")); rest, start, tris = Z["rest"], Z["start"], Z["tris"]; NU, NV, LIP = 49, 64, 0.283
head = skin.Solid(Z["sd"], *Z["grid"], mirror=True)
# the electronics, 98 g, lie in the lower wall at the stations 16 to 27
pod = [u * NV + w for u in range(16, 28) for w in range(NV) if min(w, NV - w) < 6]; extra = np.zeros(len(rest)); extra[pod] = 0.098 * (0.074 if light else 1) / len(pod)
T0, T1, T2, T3 = 2.0, 11.95, 13.0, 29.0      # the parent starts, stands still again; the pull starts and grows by 0.3 N a second
r = skin.run(rest, tris, start, end=T3, frames=116, E=0.6e6, thickness=0.0026, seam=0.12, bend=0.25, mu=mu, dt=5e-5 if half else 1e-4, extra=extra, air=[(0, 0.003263)], solid=head,
             solid_path=[(0, 0, 0, 0), (T0, 0, 0, 0), (T1, -0.199, 0, 0)], force=[(0, 0, 0, 0), (T2, 0, 0, 0), (T3, 0.3 * (T3 - T2), 0, 0)], water=0.0805, region=(LIP, 0.103), floor=-0.013, drag=8, dragl=20)
t, com = r["t"], r["com"][:, 0]; at = lambda q: int(np.argmin(abs(t - q))); back = np.interp(t, [0, T0, T1], [0, 0, -0.199]); lo = r["lo"][:, 0]; pull = np.clip(0.3 * (t - T2), 0, None)
a, b = at(T0), at(T2); rel = com - back; go = np.flatnonzero((t > T2) & (rel - rel[b] > 0.01)); free = np.flatnonzero(lo - back > LIP)
print(json.dumps(dict(friction=mu, half=half, lighter=light, moved_with_parent_mm=round(1000 * (com[a] - com[b]), 1), slid_out_mm=round(1000 * (rel[b] - rel[a]), 1), pull_when_it_has_slid_10_mm_N=round(float(pull[go[0]]), 2) if len(go) else None,
                      pull_when_free_N=round(float(pull[free[0]]), 2) if len(free) else None, volume_L=[round(float(q), 3) for q in (r["V_L"][a], r["V_L"][b])], pressure_Pa=round(float(r["p_Pa"][b])), crossings=[r.end["crossings_start"], r.end["crossings_most"]],
                      crossings_at_10_s=int(r["cross"][at(10)]), warnings=r.sound())), flush=True)
np.save(os.path.join(os.environ.get("OUT", "/tmp"), "last_step_%g%s%s.npy" % (mu, "_half" if half else "", "_lighter" if light else "")), r.x)
