# The way out of the tab "Whole process (correct unfolding)" (`simulator/whole-unfold`), 23 Dec 2026
Everything is one run of the project's soft body engine, from the folded pack to the floating body. `engine/` is the exact version that made the data: `bnm/engine` at 264954d plus a level in the head that changes (lz1, lzt0, lzt1), a floor that rises (`cushion`), and air chambers in one skin (`chambers`). Not yet merged into `bnm/engine`, which has changed since (3 places conflict).

    python3 pulls.py head .1 H                                                    # 19 s: a little air, two pulls of the arm
    A="mu=.1 deg=18 b0=0 b1=8 m0=0 m1=8 e0=0 e1=8 fill=.88 c0=5 c1=16 l0=6 l1=14 end=24"
    python3 slide.py p_H.npz 95 H $A                                              # air, rising floor, slides out
    python3 pulls.py tail .2 T va=.09                                             # only its frame 0, the pack, is used
    python3 slide.py p_T.npz 0 T0 body=tail deg=18 mu=.1 b0=0 b1=8 m0=0 m1=8 e0=0 e1=8 fill=.92 c0=6 c1=17 l0=7 l1=15 end=26
    python3 export_page.py                                                        # birth.json/.bin, birth_tail.json/.bin (paths OUT, OLD inside)

Results: pull 3.0 N at most; skin 2.2 mm (tail 3.2 mm) into the wall at most; through itself in 23 single places at most while the folds open, 0 on the way out from 1 s on (tail: up to 47). Half the time step: comes out the same way, the resting place differs by 4 cm on average. Friction 0.2: comes out too, turns 45 degrees.
Mistake found on the way: the rising floor had a step of 9 mm at the lip (an error in the scene, not a property of the design). Every earlier "it jams at the port" with a rising floor comes from that step.
Assumed: the program of the hand and of the floor; the floor is a moving surface, not a skin; about 30 L under it as drawn.
