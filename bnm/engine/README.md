# The small engine of Born, Not Made

One C file for soft silicone bodies: stretching, wrinkling, bending, air inside, gel or water outside, weight, contact with a hard body and between skins, friction, threads of a quilted wall. Made for this project, so it does nothing else: no picture, no editor.

| File | What it is |
|---|---|
| `skin.c` | the engine. Its options and their defaults stand at the top of `main()` |
| `skin.py` | the way to use it: numpy arrays in, positions out |
| `test_skin.py` | comparison with textbook values, about a minute |
| `last_step.py`, `last_step_scene.npz` | a full scene as an example: the last step of the birth on the Whole process page |

## Get it

```
git clone --depth 1 --filter=blob:none --sparse -b workdata https://github.com/ruipwan/born-not-made work && cd work && git sparse-checkout set bnm/engine
cd bnm/engine && python3 test_skin.py        # every line must say ok
```

If the clone is refused, the repository has become private: connect it first (add_repo, owner ruipwan, repo born-not-made).

## Use it

```python
import sys; sys.path.insert(0, "work/bnm/engine")          # the folder of skin.py; needed, because some work environments do not look there by themselves
import skin
r = skin.run(rest, tris, start=start, end=20, frames=200,   # printed form, triangles, first place; seconds, frames
             E=0.6e6, thickness=0.0026, bend=0.25,          # silicone; 0.25: two loose layers of a double wall
             air=[(0, 0.0), (10, 0.003)],                   # air goes in: 0 to 3 L in 10 s
             solid=skin.Solid.of(distance, lo, hi, 0.0025), # hard parent body as signed distance
             solid_path=[(0, 0, 0, 0), (20, -0.2, 0, 0)],   # and how it moves
             mu=0.3, water=0.08)
print(r.sound())                                            # empty list: nothing speaks against the result
skin.to_page(r.x, 49, 64, "birth.bin")                      # the form in which the page plays a birth
```

Several bodies in one scene, each with its own air: stack points and triangles and give a list of airs. Quilted wall: `ties` (pairs of points) and `tie_length`. Electronics: `extra`, mass per point. An arm that holds or pushes: `handle` and `handle_path`.

Added 23 Dec 2026: a closed body can be filled with water (`air_mode` as a list, `"water"`: m3 of water, its weight presses), and `nh0=n` holds the first n points of `handle` where they are with any force, while the others follow `handle_path` with at most `hf` N. Example: `bnm/light/cord/lock.py`.

## Rules

1. The start must be possible: not inside out, no skin through itself. The engine refuses it otherwise. The drawn unfolding of the Whole process page (frames 0 to 33) is not a possible start.
2. A result counts only if `r.sound()` is empty or its lines do not touch the question, and if half the time step says the same: `skin.halve(...)`.
3. Friction (0.3) and stiffness (0.6 MPa) are assumptions until they are measured. Show the answer for 0.1 and 0.3.
4. What the page shows comes from the computed positions. A path that is only drawn is called drawn.
5. After a change of `skin.c`: `test_skin.py`, then push to this folder.

## What it can not do

Flow and waves of the water, sticking, tearing, curing, swelling of the material, a body inside the air of another body. Water pushes back only by its static pressure and a simple brake. Motion is right when it is slow; the engine makes very light points heavier to keep the step size, and reports it. Contact is tested between points and triangles: where two sharp folds meet edge on edge, single places can still cut. The engine counts them in every frame (`r["cross"]`).

## What to take for the rest

- Rigid parts (arms, motors, picks, docking): MuJoCo.
- The light version, live in the browser: its own `bnm/light/line.c`. For tests run it with 3600 small steps a second or more; with the 900 of the live page the body stands 11 to 21 % too low (measured on the One line page of 23 Dec 2026).
- Blender, Unreal, TouchDesigner: light and camera only, fed with computed positions.

# Hard parts: hit.c, hit.py (23 Dec 2026)

A second small engine beside skin.c, for everything that must not go through anything: arms, shells, parts, motors. It works on the real triangle meshes, not on boxes.

What it does: distance between two meshes (tree of boxes); a chain of joints with bodies on its links (`Arm`); the room of a pose; **a whole movement between two poses, followed without gaps** (`move`: each pair of things is halved in time until it can not touch any more, so a thin wall between two free poses is found); a way round things (`plan`); joint angles for a point and an axis (`ik`); a way to fold up (`fold`). A part in the hand, a crank or a nozzle that slides out are bodies of the arm like all others (`body`, `body_at`). `Field` is a grid of distances for quick search only; what counts is always the exact test.

    python3 bnm/engine/test_hit.py        # boxes, a thin wall, a post, joint angles, 400 places against FCL

## The gate, a rule for every page with a moving machine

Do not push a page before the path **that the page itself plays** has gone through `move`, piece by piece, against all that stands there at that time, and the count of cuts is 0 or each one left is named. Never judge by a few sampled points, by boxes, or by a clearance formula: that is how the first ECO62 page went out with 799 poses inside the shells while its text said that every link was free.

The page may not correct the path afterwards. If it needs another pose, the pose goes into the path and through the gate again.

`eco62/` holds the example: `tasks.cjs` (what the arms must do), `plan.py` and `run3.py` (the path), `export.py` (the file the page plays), `gate.cjs` and `gate.py` (the gate). The scripts carry absolute paths of the container they ran in, /tmp/eco.
