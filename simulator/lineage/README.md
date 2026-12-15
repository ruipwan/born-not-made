# Lineage

[Run the simulation](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=relay1) · [Inspect the push](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=relay1&gen=I&stage=birth_c&f=0.65&pause=1) · [See all four heads](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=relay1&gen=IV&stage=cure&f=0.8&pause=1)

The clear arm places the electronic tiles and prints a folded head in the gel held by the lower lobe. Air enters the keel first. The same tool pushes on the rim and its folding crank finishes the stroke. The double wall opens beyond the lip. The tail then releases the parent, moves around it and docks with the new head.

This version follows the [Double Wall](../doublewall/) relay. Each new generation inherits **one shared tail and arm**. Three heads remain at the side of the tank while the fourth prints again. The animation stops short of a fifth birth and loops.

## Reference data

- [Transparent](../transparent/) supplies the transition from white to clear at the tail. Both original pages use the same clear material for the arm links.
- [Double Wall](../doublewall/) supplies the renderer, camera views, geometry, cuff, nozzle, folding crank and single-cycle motion. The page loads its [arm meshes](../doublewall/arm.json), [quilt and frame data](../doublewall/quilt.json), [surface texture](../doublewall/quilt_tex.png) and [schematic print envelope](../doublewall/quilt_print.gcode) directly.
- [relay.mjs](relay.mjs) indexes each recorded cycle from the position of the previous docking face. Subsequent cycles start with the original unfolding motion because the preceding relay has already docked the tail. The six pressure circuits, two skins, lip and articulated arm retain the recorded dimensions. No external support or additional pusher participates.
- The basin keeps its width, water depth and section. The far wall moves by two docking intervals to fit four generations. The original light follows the active station. Plan shows the full tank. The clock shows compressed process time.

## Controls

Choose I, II, III or IV to move between generations. Drag within the current cycle or use the left and right arrow keys. Auto follows the recorded action. Side, Section, Tools, Print, Mouth, Tail, Plan, Newborn and Kit retain the original views. Text toggles annotations. Deep links accept `gen=II`, `stage=birth_b`, `f=0.6`, `pause=1` and `view=section`. A numeric `t` in playback seconds takes precedence.

## Limits

The replay assumes sufficient silicone, gel, electronics and power for each print. It does not model a supply system, a new motor or a copy of the tail. Recorded forces and pressures come from the reference calculation. The Checks panel retains its open results, including a 5.25 N initial push against a 4.9 N rating, interference at the docking wall and the first tile seat. The downloaded G-code describes a folded envelope and omits the pleat flanks. It is unsuitable for direct machine control.

Serve the repository root over HTTP. Run `node --test tests/lineage.test.mjs` from that root to check reference fidelity, frame indexing, docking continuity, head positions, tank clearance and direct links. These checks cover the replay and its geometry. They cannot establish actuator performance or reliable material behaviour in a physical prototype.
