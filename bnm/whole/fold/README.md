# The fold engine (23 Dec 2026)

24 Dec 2026: the way in use is now in the folder open/, where the newborn has its two openings. What follows describes the closed body, not used any more; run.py and mesh.py are still shared.

Computes the newborn head of the Whole process page as one soft sheet with printed folds: opening in the gel, the way out over the lip, growing up. Output: `simulator/whole/fold.json` and `fold.bin` on main.

Run, about 25 minutes on two cores (the way in use since 23 Dec, midday):

    gcc -O3 -march=native -ffast-math -fopenmp shell.c -o shell5 -lm
    python3 bud.py u4 68 70 .28 .62 6                # folds the full form to a narrow bud; its frame 12 is the start: u4b.npz (x, tp)
    RAFT=.045,.045 GAM=68 PAD=.06 PEEL0=.39 PEELW=.14 python3 way.py air1 u4b.npz x6 .05 7 400 .6 .25     # out: air little by little, soft push from behind, bowl as slide
    RAFT=.045,.045 GAM=68 PEEL0=.39 PEELW=.14 FUX=<mean x of x6> python3 grow2.py x6.npz g1 10 .6 400       # growing up, the bonds let go
    python3 export3.py g1.npz                        # writes fold.json, fold.bin; then node check.mjs . in simulator/whole

Older ways, not used any more: cord (air, tow, export.py), swelling floor (slide, slide2, slide3, export2.py).

Paths at the head of mesh.py and run.py: the repository, and soft/prep3.npz (distance field of the head).

What it holds: stretch 2 x 0.37 mm at 1 MPa; folds 0.2 N per radian; wall with air, moment p h^2 / 2; weight 1.158 kg; pressure of the water; closed air volume; contact with itself, the head, the tank floor; friction 0.2. Extended position based dynamics, one pass per step of 0.25 to 0.3 ms.

What was learned
- Bonds between neighbouring folds (shares fg, fl of the full distance) keep the bud narrow; without them the folded body spreads flat.
- If the bonds let go right at the lip (x 0.285) the body widens under the roof of the head and one bump hooks on the lip. If they let go past the roof (x 0.39 to 0.53) the last part slips out by itself. Largest push 2.0 N.
- Air alone, with the stern against the back wall, turns the bud sideways: it needs the soft push on the axis.
- A fold as thin as the skin falls flat. The wall alone cannot hold the water out: the hollow is closed and holds the air.
- Without the stiff raft under the pod the pod hangs behind the lip.
- Pushing does not work (stern, raft edge, short pack: three ways tried). Pulling at the front edge of the raft works, 4.5 N or less.
- A slope alone is not enough: at 18 degrees and friction 0.2 it stops at 44 percent, at 25 degrees and 0.1 at 60 percent, when the widest part sits in the port. A soft crest that follows the stern on the slope takes the rest out without crumpling (0.05, 34 degrees). The swelling is a prescribed plane plus a soft wall, not a computed skin.
- Backing the parent away while the stern still lies on the lip takes the newborn along.

Left out or drawn: at the limp tips the water pressure fades out (else thin mesh passes through itself); the first swelling of the printed pack; the last nine frames meet the exact full form; the arm is only a wall at x -0.285. Self crossing of the sheet is not zero in the tightest folds.
