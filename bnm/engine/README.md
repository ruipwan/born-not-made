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
