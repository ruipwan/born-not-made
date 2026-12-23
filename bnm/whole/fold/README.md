# The fold engine (23 Dec 2026)

Computes the newborn head of the Whole process page as one soft sheet with printed folds: opening in the gel, the way out over the lip, growing up. Output: `simulator/whole/fold.json` and `fold.bin` on main.

Run, about 15 minutes on two cores:

    gcc -O3 -march=native -ffast-math -fopenmp shell.c -o shell5 -lm        # the solver
    python3 fold.py 68 74 r1 -1 .8 .3 .3,.8 1.7      # folds the full form (Miura, 65 to 74 degrees), the raft stays flat -> r1.npz
    python3 place.py r1 L4 20 .8 .1                  # lays it into the head, 20 L of air
    python3 way.py out L4.npz o3                     # the same body on open water
    python3 way.py press o3.npz p3 .69,.10,.21,5     # pressed together to a pack of 5 L: the start state
    python3 way.py slide p3.npz q1 18 .2             # 1. raft first, little air; the floor of the parent becomes a slope. Used: the first 21 frames, kept as q1a.npz
    python3 way.py slide2 q1a.npz q2 25 .1           # 2. more air, steeper slope, wet with gel: slides out bow first, stops at 60 percent. Used: 25 frames, q2a.npz
    python3 way.py slide3 q2a.npz q3 34 .05 .20 6    # 3. the crest of the swelling follows the stern and squeezes the rest out
    python3 grow.py q3.npz h8 11                     # 4. growing up on open water, 20 to 78 L
    python3 export2.py h8.npz                        # writes fold.json, fold.bin; then node check.mjs . in simulator/whole

The older way with a cord (way.py air, tow; export.py) is kept, not used any more.

Paths at the head of mesh.py and run.py: the repository, and soft/prep3.npz (distance field of the head).

What it holds: stretch 2 x 0.37 mm at 1 MPa; folds 0.2 N per radian; wall with air, moment p h^2 / 2; weight 1.158 kg; pressure of the water; closed air volume; contact with itself, the head, the tank floor; friction 0.2. Extended position based dynamics, one pass per step of 0.25 to 0.3 ms.

What was learned
- A fold as thin as the skin falls flat. The wall alone cannot hold the water out: the hollow is closed and holds the air.
- Without the stiff raft under the pod the pod hangs behind the lip.
- Pushing does not work (stern, raft edge, short pack: three ways tried). Pulling at the front edge of the raft works, 4.5 N or less.
- A slope alone is not enough: at 18 degrees and friction 0.2 it stops at 44 percent, at 25 degrees and 0.1 at 60 percent, when the widest part sits in the port. A soft crest that follows the stern on the slope takes the rest out without crumpling (0.05, 34 degrees). The swelling is a prescribed plane plus a soft wall, not a computed skin.
- Backing the parent away while the stern still lies on the lip takes the newborn along.

Left out or drawn: at the limp tips the water pressure fades out (else thin mesh passes through itself); the first swelling of the printed pack; the last nine frames meet the exact full form; the arm is only a wall at x -0.285. Self crossing of the sheet is not zero in the tightest folds.
