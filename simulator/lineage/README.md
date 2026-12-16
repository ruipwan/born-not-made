# Lineage

[Start on the first layer](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fab1) · [Place the yaw motor](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fab1&stage=insertYaw&f=.25) · [Assemble arm II](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fab1&stage=pickM1&f=.32) · [II makes III](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fab1&gen=II&stage=printSeat&f=.5)

Generation I starts with its own working four-axis arm. Its head is parked beside it. The wrist traces the base floor, prints the other modules and returns to form the three motor seats. The same wrist takes sealed drives from the tank floor with its offset cup and resumes printing around each set of inserts.

After cure, the parent guides the wheeled base along the glass. It fits the pack, upper arm, forearm and wrist in sequence. The separate arm tests its fourth axis, folds and moves aside on its wheels.

The parent returns to its head and prints a folded double-walled head and tail in sequence. Air opens the keel. The nozzle and folding crank push on the rim. The waiting arm drives into the new cuff, takes ballast and joins its own head. Both robots keep their arms. After three complete births, generation IV builds arm V and starts its head. Playback loops after that cure.

## Controls

Choose a parent with I, II, III or IV. **Print arm** and **Assemble** jump to the two work phases. **Feed** switches fabrication to the process clock at the selected multiplier. This includes the long setting and curing holds. Turn it off for compressed playback. Drag the timeline or use the arrow keys. **Auto** follows the wrist. **Plan** shows the tank. **Text** turns on stage descriptions.

Below the viewport, **Save the schematic arm trace** exports the local tool paths, per-arm cumulative volume in mL, feed ceilings in mm/min, four joint angles, needle length and mobile chassis pose. Drive transfers and approaches are sampled in comments. This is a review file. It cannot operate a printer. It omits machine-specific transforms, valve dynamics, controller commands and interlocks.

## Geometry and process

| Assembly order | Structure traced by the nozzle | Supplied hardware |
| --- | --- | --- |
| M1 | B_Fix, B_Rot, crosshatched floor, bearing pedestal, opposed seats and shroud | Three drive units with reducers and encoders, control board, running gear |
| P | Power housing and flat lid | Three sealed cells |
| M2 | In_1, Out_1, Join | Contact surfaces |
| M3 | In_2, Out_2 | Contact surfaces |
| M4 | EE and tool collar | Rotary tool, cup, valve, nozzle and crank |

[Transparent](../transparent/) provides the clear arm and tail treatment. [Double Wall](../doublewall/) supplies the [link meshes](../doublewall/arm.json), [head motion](../doublewall/quilt.json), skins, opening and [schematic head trace](../doublewall/quilt_print.gcode). [Tail Copy](../tailcopy/) provides the [folded tail and handling data](../tailcopy/tailcopy.json) and [schematic tail trace](../tailcopy/tailcopy_print.gcode). No other arm, rack or overhead mechanism participates.

- [slices.mjs](slices.mjs) sections the eight meshes in the same coordinate frames used by the renderer. It joins contour fragments, reserves space for drives and the tool, adds infill and selects nearby contour endpoints. The floor is 15 mm below the datum. Each working position is 1.5 m farther along the tank.
- [reach.mjs](reach.mjs) solves base yaw, shoulder and elbow for a level tool on a moving chassis. [fabricate.mjs](fabricate.mjs) rotates the wrist to preserve drive orientation, carries each insert through the waterline and resumes at the next layer. [beads.mjs](beads.mjs) draws the deposited part of each path up to the current tip. On completion the original smooth CAD envelope represents the printed part for assembly.
- [pickup.mjs](pickup.mjs) keeps each handling pad on the cup between recorded frames. The heavy drive base remains on the glass. [relay.mjs](relay.mjs) parks the new arm clear of the opening, brings it back for docking and preserves every arm across generations and reverse seeks.

## Numerical assumptions

Lengths are in metres and times in seconds in the solver. The assumed bead is 1.8 mm wide and 1.2 mm high with a stadium section. Volume is the open-valve path length times the section area. Only deposited contours and explicit infill count. Overlap and shrinkage are unresolved. Each straight move starts and ends at rest, with a triangular or trapezoidal velocity profile capped at 18 mm/s for deposition and 45 mm/s for travel, at 110 mm/s². Material flow scales with speed. The green hold is 20 minutes and the final hold four hours. These are scenario inputs.

The model assigns 245 g to the yaw drive and 257 g to each opposed drive. The instantaneous apparent weight is gravity times mass minus displaced water mass, using the submerged portions of the case, reducer and encoder. A 7.5 mm radius cup at an assumed 41 kPa pressure differential and 65% effective seal gives about 4.71 N of normal holding force. The dry mass and an acceleration allowance bound the single-drive check. The enclosure weight stays on its wheels. Grip shear, bending moment, floor slip, steering, hose drag and motor torque still need measurement.

## What needs a physical test

The case study assumes finite stock, an isolated feed for the structural ink, local support medium around the inserts, sufficient green strength for exposed layers, release of the support, sealing of the rotary interfaces and working electrical connections. The loose tool and small inserts are assumed to stay in register. No material formulation, curing process or fluid-structure interaction has been validated for this tank. Accumulating the printed paths does not establish that a joint will turn after cure.

[Print and Place](https://hpi.de/baudisch/projects/print-and-place.html) is a precedent for alternating deposition and placement. [Nonplanar 3D Printing of Epoxy Using Freeform Reversible Embedding](https://doi.org/10.1002/admt.202201542) describes a support bath and thermal cure. The open tank would require a compatible process for the electronics, seals and structural ink. The flexible skins retain the original silicone model.

The reference estimates for the head and tail push are 5.25 N and 5.66 N against approximately 4.9 N available. The reference wall and first tile seat clearances also remain open. The motion continues to show the intended sequence even at these unresolved loads.

## Verification

Serve the repository root over HTTP. Run `node --test tests/*.mjs tests/*.cjs`. The suite checks wet and dry moves, tool tracking, sampled motor clearances, vacuum contact, water displacement, grounded transport, inter-stage continuity, assembly order, independent identity, docking positions, reverse seeks and the review trace. Sampled separation is a model check. It does not cover manufacturing tolerances or every possible contact.
