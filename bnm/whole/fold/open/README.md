# The open newborn (24 Dec 2026): in use for the Whole process page

The newborn is a small copy of the parent, so it has the same two eye shaped openings, front and rear, from the folded state on. The earlier folder above computed it closed; that was wrong. Here the sheet is an open tube: 141 stations by 192 points, no lids. Air stands only in the double wall. Water and gel stand on both sides of it and run in and out through the openings.

Run (two cores, about 45 minutes in all):

    gcc -O3 -march=native -ffast-math -fopenmp open8.c -o open8 -lm
    KB=5 SCALE=.50,.52,.27 python3 obud.py k7 70 78.5 .39 .51 6.2      # design step: the full form is folded (Miura, 48 seams, 28 zigzag rows) toward its own small copy; k7.tab holds 13 tight shapes on the way
    python3 opress.py ...                                             # p7.npz: the folded form as printed, without air, lying in the bowl under the gel
    bash chain.sh                                                     # w20: air little by little, it floats, soft push at the lower lip of the rear opening, over the lip, bow first
    bash chain2.sh                                                    # g21: the parent backs away, the folds let go from bow to stern, full grown, stands by itself
    KB=5 python3 oexport.py OUTDIR/ w20:0:49 g21                      # fold.json, fold.bin; then node check.mjs . in simulator/whole

Engine: open8.c (position based dynamics, one pass per step of 0.25 ms). open.c to open7.c are the steps on the way.

What it holds: two skins of 0.37 mm at 1 MPa; a printed fold is the skin alone, 0.03 N per radian; wall with air of 5 kPa, 5.8 mm thick while folded and 14.5 mm when full, moment at most p h^2 / 2, stiffness E t h^2 / 2; weight 1.158 kg; water and gel on both faces, trapped gel, buoyancy of the wall; contact with itself and with the head; friction 0.05 in the gel, 0.2 outside.

While folded the pleats are pressed against each other by the air and held in points: the wall is taken as one firm slab, 26 mm thick (its stiffness is assumed). In the engine: distances between seams, round and along, and chords between patches, both read from the table of tight shapes at the share fu by which each ring has let go.

What was learned
- Openings: without the firm slab the openings fall shut as soon as the body leaves the gel.
- 56 zigzag rows hook on the lip, 28 do not.
- The gel that stands inside runs back into the bowl by itself: 4.6 L while the body lies in the gel, 1.1 L when it floats, about 1 L of gel and water at the end.
- The points must hold until the body is past the roof of the head.
- Numerics: with one pass per step the full wall was about ten times too soft, and the grown body fell flat. With more inertia at the same weight (column ms, up to 40) the step meets the true stiffness. Then the full grown body stands by itself at 5 kPa and sinks in by about 5 cm.
- ogrow.py: the schedule keeps the last value of a column, so every row that lies between two values of a ramp must carry the value.

Drawn, not computed: the last step from the standing body to the exact form; the folds are drawn rounder and shallower (oexport.py, calm). One small crease of five points stays at the lower lip of the front opening (triangles that turned over while folded); the picture draws it out (oexport.py, mend).
