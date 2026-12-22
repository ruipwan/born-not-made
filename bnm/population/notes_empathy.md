Population, contact as information, 22 Dec 2026.
Model: population_learn.js. Field: population_core.js. Study: learn_study.mjs, seeds 11 to 18. Text of the page: gen_empathy_text.py reads learn.json.
Settings changed during development on seeds 1 and 2, then fixed: the first touch rule was too easy (0.8 after 20 touches), founders got 300 earlier touches, visits every 2 h instead of 4 h, newborns rehearse all the time, memory 128 with random replacement instead of the last 64.
Independent: seeds 31 to 33 (independent_seeds.mjs a), empathy recomputed in numpy (independent_empathy.py, 0.516 against 0.523, 120 robots).
Not in the repo folder: the blurb of the Population tab in the top level index.html still describes the mix only.
