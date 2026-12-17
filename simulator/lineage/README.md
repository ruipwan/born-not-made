# Lineage

## Shared head

[Play the study](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10) · [Parallel deposition](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=printLinkage&f=.26&pause=1) · [Fit the drives](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=insertRight&f=.62&pause=1) · [First independent reach](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=unfold&f=.46&pause=1)

The founders share one chamber. In each of four rounds both four-axis arms print in the gel. B seats the motor yoke, A fits the folded linkage, and the two arms install the drives together. The child retrieves its wrist, folds and rolls through the right opening.

A alone prints the next head and tail in the same bath. Between prints, B draws the cured head through the seal. The head opens on the glass. B withdraws before A starts the tail. The child backs into the tail, docks to the new head and advances it over the next set of parts. B returns to the other side. The new head fills, and the child becomes A. Each round has 23 stages, including the final handoff after IV.

[Head print](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=head_print&f=.6&pause=1) · [Release](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=head_pull&f=.5&pause=1) · [Tail](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&stage=tail_birth&f=.72&pause=1) · [Handoff](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&gen=IV&stage=flood&f=.98&pause=1)

### Compound eye

[Watch four generations](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&skin=compound) · [Inspect the membrane](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared10&skin=compound&view=skin&stage=printLinkage&f=.265&pause=1)

Switch **Compound eye** on or off to compare both skins at the same instant. **Skin** frames the active left tail. **Auto** returns to the full sequence.

Each child inherits the previous pattern and adds one lens on each flank. The original right partner keeps its own pattern. A wave crosses the cells as that tail deposits material. The linkage and motor seat have separate extrusion counters. During both shell prints the wave travels only on A.

[gel-lenses.mjs](gel-lenses.mjs) anchors the cells to the tail loft. A surface shader recesses the valleys by up to 2.4 mm within the existing collision envelope. The optical response is a visual model driven by deposited volume. This study does not solve local pressure, optical transmission or a new manufacturing path for the cells.

### Geometry and motion

- [dock-finish.mjs](dock-finish.mjs) blends the two finishes at a seated joint. The end faces and cord reappear as a tail pulls away. The gate, double membrane and solid contact mesh keep their original positions.
- [twins-shell.mjs](twins-shell.mjs) uses the last ring on both original [Double Wall surfaces](../doublewall/quilt.json). The crown spans 296.2 mm. The two mirrored seams run 23° from vertical all the way to the keel, where the span is 594.4 mm. The gate sits inside those flanks so the wheels can pass. [twin-ports.mjs](twin-ports.mjs) fits each translucent white tail directly to the 240 edges of its matching cuff. The two sides separate along the fore–aft axis. The four magnetic tabs follow the slope. The spacing between the arms remains 480 mm. The tail uses the same profile for its moving skin, final mesh and collision geometry. The mouth is widened laterally by a factor of 1.425 that tapers to 1 at the centre to clear both elbows. The lower seal opens at the glass. Gel starts at 80.5 mm and a volume balance tracks the immersed components and both prints.
- [succession.mjs](succession.mjs) replays the original [55 head layers](../doublewall/quilt_print.gcode) and [18 tail layers](../tailcopy/tailcopy_print.gcode). Each file describes the folded envelope. [offspring.mjs](offspring.mjs) registers the outer and inner walls to the reference fold keys, including the transition from the 82.5 mm print height to the packed thickness before pickup. The moving slot and the leading lip use the visible triangles to check clearance against the floor and the next set of drives.
- [twins.mjs](twins.mjs) supplies the synchronized assembly trace. Each arm has its own extrusion counter and coordinate frame. B faces back from the 480 mm dock. [partner-run.mjs](partner-run.mjs) and [descend.mjs](descend.mjs) follow the same B and successive children between positions 2.4 m apart.

### Limits

The wheeled bases, batteries, motors, electronics and wrists start on the glass. Additional feedstock, air and refill gel are assumed supplies. The program does not close the material budget or simulate making the electronics. Wheel commands, inflation, leading-lip deflection and gel refill are prescribed. The force panel interpolates the new head's displaced volume during deployment. It does not solve fluid flow or the elasticity of the skins. The four-axis download is a schematic for inspection only.

- [shared.json](physics/shared.json) records 23,210 settling and transfer steps at 120 Hz and 7,680 release steps at 480 Hz. For the assumed 65 Pa yield stress, the gel arrests the linkage and yoke after loss of suction. Both motors sink to the glass. Peak sampled contact overlap in this recording is 0.032 mm. Approximate contact shapes, sampled trajectories and the smaller interpolation errors in the browser are separate sources of uncertainty.
- The arm joints follow commanded positions. Rapier solves the loose rigid parts until their latches engage. The release tests interrupt one pickup at a time. The estimated maximum suction demand, including bending moment, is about 71% of the assumed limit. Neither the seals nor curing the structural ink in this gel have been tested on hardware.

## Paired tails

[Start](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2) · [Print in both chambers](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2&stage=printLinkage&f=.26&pause=1) · [Seat the motors](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2&stage=insertRight&f=.48&forces=1&pause=1) · [Lose suction](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2&drop=link)

Each parent stays joined to its own gel chamber during deposition. A prints the linkage in its folded pose. B prints a U-shaped yoke in a second chamber. The yoke goes onto the supplied drive base first, leaving room for the shoulder. A seats the linkage. Both arms pick up a drive from the glass and install the pair together. The child unfolds and retrieves its own wrist. The double-walled head and tail follow. Each new generation meets a prepared partner at the next station.

Each station also supplies the base, battery, drives, wrist, electronics, ink and gel. Moving 600 g of the steel allowance into the base keeps its wheels on the glass before the drives are fitted. This is a design assumption. The structural parts are printed. The motors and electronics come from stock.

### Inspect the model

**Forces** displays mass, weight, displaced water or gel, buoyancy and support. **Colliders** overlays the contact shapes during assembly. Each **Drop test** stops the parent arms at one specific transfer and releases one part. **Return** restores the timeline. The downloadable trace records two local frames for inspection. It is unsuitable for driving hardware.

- [paired.mjs](paired.mjs) and [mate.mjs](mate.mjs) coordinate the two four-axis arms. Joint motion is prescribed. A spring model turns the shoulder. [arm-shapes.mjs](arm-shapes.mjs) and [shell-shapes.mjs](shell-shapes.mjs) define collision geometry for the rigid assemblies and chamber surfaces.
- [hydro.mjs](hydro.mjs) estimates mass, buoyant force and moment, fluid resistance and gel support. Gravity is 9.81 m/s². Adhesion, gel yield, seal quality, drag and friction require measurements.
- [physics/bake.mjs](physics/bake.mjs) and [physics/tiles.mjs](physics/tiles.mjs) run Rapier 3D offline. The browser interpolates [replay.json](physics/replay.json) for scrubbing and playback. The recording includes 29,718 assembly steps at 120 Hz, 9,000 insert steps and 7,680 drop steps at 480 Hz. All four released parts settle on the glass. Peak sampled overlap in the rigid solver is 0.057 mm, including the wet inserts. The browser interpolation has its own contact tests. These samples cannot exclude every collision between frames.
- [late.mjs](late.mjs) checks the later stages with a reduced buoyancy, support and drag model. Inflation and wheel paths follow the reference motion. The head may need about 17 N of vertical support just before release. How the lip, arm and gel share that load remains unresolved. The glide assumes a passive intake admits about 4.9 kg of trim water. Full fluid flow, soft-wall contact, motor torque and the valve still need validation. The drive now enters a slot in the deck and transfers load across the last 8 mm. The wheel traction needed to lift the shell remains an estimate. The embedded electronics follow prescribed pockets on the deforming membrane during delivery.

### Reproduce the recording

From the repository root, with Node.js 24 and npm installed, run the following commands. The bake command regenerates both recordings. The static site loads the recording for the selected study.

```sh
cd simulator/lineage/physics
npm ci --ignore-scripts
npm run bake
cd ../../..
node --test --test-concurrency=2 tests/*.mjs tests/*.cjs
```

## Folded linkage (single parent)

[Start in the joined parent](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1) · [Print inside the gel](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1&stage=printLinkage&f=.72&pause=1) · [Extract](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1&stage=liftLinkage&f=.32) · [Turn the shoulder](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1&stage=raiseLinkage) · [First movement](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1&stage=unfold) · [II makes III](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1&gen=II&stage=printLinkage&f=.52)

The parent deposits the whole linkage in one gel bath. Its head and tail stay together for printing, curing and the initial lift. A single departure takes the folded assembly to a supplied wheeled base. After the mother withdraws its cup, the shoulder rolls upright in the socket. The mother seats two sealed drives. The new arm opens under its own power, turns on its wheels and collects its own wrist from the glass. It folds to wait for the two double-walled shells. Each child carries this same mechanism into the next cycle.

Use **Print arm**, **Assemble** and **Unfold** to jump to the three actions. The **Original** link switches to the earlier fabrication sequence. The generation selector, cameras, timeline, Feed clock and downloadable schematic trace work in either sequence.

### What is made

| In the gel | Already at each station |
| --- | --- |
| Two upper beams, two forearm beams, shoulder plate, elbow plate and wrist plate. Captive pins belong to their respective plates. | Battery, yaw motor, wheels, controller, spring socket and base as one unit. Two separate sealed drives and a combined rotary wrist, cup, valve, crank and nozzle. |
| The original folded head and folded tail with openings, webs and pneumatic channels | Stock inserts and the material and energy needed to start the next cycle. |

The station has no external arm or lifting frame. Its parts lie on the tank floor. The model assumes supplies at each generation’s working position. Only the supplies for the active build are drawn.

### Mechanical model

- [linkage.mjs](linkage.mjs) uses the original Double Wall axes. In the 7° / 83° pose the envelope is 109.71 × 199.70 × 57.60 mm. The separation between beam and plate is 3.6 mm, between beam and retaining cap 2.4 mm. A 10 mm shaft inside a 14 mm bore leaves 2 mm of radial clearance. A 16 mm cap overlaps the bore by just 1 mm on each side. Backlash, shrinkage, shaft strength and gel removal are open questions.
- The deposition path uses 48 layers, 1.2 mm high and 1.8 mm wide, with the valve closed between separate contours. The estimated deposited volume is 144 mL. The seven solids in [linkmesh.mjs](linkmesh.mjs) enclose about 148 mL. These differ because the path estimate omits bead spreading and full corner fill. The reference beam centre lines stay with the same arm through extraction, deployment and later generations.
- The assumed 1,150 kg/m³ density gives 166 g from the print path. With a rigid fold, a 7.93 mm pickup offset needs 12.9 N·mm against an optimistic 23.1 N·mm static limit. Gel adhesion, fluid drag and a way to hold the joints folded remain unverified. The cup rises by 103.2 mm before the tail backs away. The conservative swept envelope clears the sampled Double Wall shell by 11.55 mm. This measures clearance to the fixed shell only.
- [folded.mjs](folded.mjs) integrates a proposed passive socket at 1 ms steps. The gravitational moment comes from the printed centre of mass, inertia from the open-valve segments. A 0.205 N·m initial preload, 0.068 N·m/rad spring rate and 0.090 N·m·s/rad damping are design inputs. The predicted rotation takes 2.65 s. A latch stops the turn at 90°. The two motor pads clear the turning links and receive the drives after rotation. The motor transmission and latch engagement are assumptions.
- The wrist starts with its own cup on the glass. After unfolding, the child turns its base 110° and lowers the wrist plate vertically onto the tool. The child lifts the tool, tests wrist rotation and folds into the original waiting pose. This sequence assumes coupling, power, traction, a primed vacuum supply and a retractable wrist cup. The wheels and housing are supplied, so this mode replicates a mechanical linkage and body with finite hardware stock.
- The clear material is a visualization. The model prescribes curing time and gel level. It cannot establish wet modulus, sealing, motor torque, fatigue life, support release or a safe material process. Reference limits on the original soft-shell stroke remain visible in Checks. The exported trace is for review only.

## Original eleven-batch sequence

[Start with head and tail joined](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1) · [First part in gel](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1&stage=printM4&f=.65&pause=1) · [Place the yaw motor](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1&stage=insertYaw&f=.25) · [Assemble arm II](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1&stage=pickM1&f=.32) · [II makes III](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1&gen=II&stage=printSeat&f=.5)

Each generation starts with its head and tail joined. Its own four-axis arm reaches into the head. A full base standing about 165 mm tall cannot fit under the gel surface. The parent makes eleven batches at full scale in the same well, starting with the wrist collar. The arm valve opens only while docked.

Each part sets inside the gel. The wrist cup lifts it above the rear sill. The tail backs out, places the solid piece, fits any drives due at this stage, then returns to the same head. The base is built up in sections around a yaw drive and two opposed drives. The fourth axis comes with the supplied wrist hardware. All transfers and assembly outside the head occur with flow off.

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

- [slices.mjs](slices.mjs) sections the eight meshes in the same coordinate frames used by the renderer. It joins contour fragments, reserves space for drives and the tool and adds flush suction lands on the last slice. The battery bracket lip is shortened by 2.8 mm so the two beads meet at the base instead of overlapping. The floor is 15 mm below the datum. Each working position is 1.5 m farther along the tank.
- [reach.mjs](reach.mjs) solves yaw, shoulder and elbow for a level tool. The chassis stays fixed during deposition. [fabricate.mjs](fabricate.mjs) checks the envelope of each batch against the head gel grid, rotates the wrist to preserve drive orientation and models each transfer through the waterline. [beads.mjs](beads.mjs) draws the deposited part of each path up to the current tip. On completion the original smooth CAD envelope represents the printed part for assembly.
- [pickup.mjs](pickup.mjs) keeps each handling pad on the cup between recorded frames. The heavy drive base remains on the glass. [relay.mjs](relay.mjs) parks the new arm clear of the opening, brings it back for docking and preserves every arm across generations and reverse seeks.

## Numerical assumptions

Lengths are in metres and times in seconds in the solver. The assumed bead is 1.8 mm wide and 1.2 mm high with a stadium section. Volume is the open-valve path length times the section area. Only deposited contours and explicit infill count. Overlap and shrinkage are unresolved. Each straight move starts and ends at rest, with a triangular or trapezoidal velocity profile capped at 18 mm/s for deposition and 45 mm/s for travel, at 110 mm/s². Material flow scales with speed. The green hold is 20 minutes and the final hold four hours. These are scenario inputs.

The model assigns 245 g to the yaw drive and 257 g to each opposed drive. The instantaneous apparent weight is gravity times mass minus displaced water mass, using the submerged portions of the case, reducer and encoder. A 7.5 mm radius cup at an assumed 41 kPa pressure differential and 65% effective seal gives about 4.71 N of normal holding force. The dry mass and an acceleration allowance bound the single-drive check. The assembled base travels on wheels. The model assumes 18 mm of cup travel, from 15 mm above the short needle tip to 3 mm below it. Grip shear, floor slip, steering, hose drag and motor torque need measurement.

The critical step is lifting a part out of the well. A single cup can hold the estimated weight axially but can still tip. For weight W, horizontal offset e, centred suction F and cup radius r, the simplified dry static check compares W × e with (F − W) × r. The latter assumes the full rim reaction can move to the cup edge. This optimistic model omits acceleration, gel adhesion and hose forces. It uses the deposited length centroid and uniform density. Three moves exceed the estimate and remain visible for inspection.

| Batch | Required moment (N·mm) | Estimated available (N·mm) |
| --- | ---: | ---: |
| Base plate | 171.1 | 18.7 |
| Upper arm | 45.9 | 29.8 |
| Drive seats | 37.9 | 27.7 |

The gel level rises from 80.5 to 96 mm before fabrication. This is a prescribed level. It does not model displacement or flow. The first pass uses the same well as the others.

## What needs a physical test

The case study assumes finite stock, an isolated feed for the structural ink, sufficient green strength for extraction, release from the gel, successful bonding between sections, sealing of the rotary interfaces and working electrical connections. The loose tool and small inserts are assumed to stay in register. No material formulation, curing process or fluid-structure interaction has been validated for this tank. Accumulating the printed paths does not establish that a joint will turn after cure.

The clear appearance follows the Transparent reference. [MIT’s rapid liquid printing research](https://dspace.mit.edu/entities/publication/de325c0b-56d2-4aa3-8156-40aa86f6c380) describes photo- and chemically cured materials. [Embedded epoxy](https://pmc.ncbi.nlm.nih.gov/articles/PMC10508874/) has produced stiff lattices in Carbopol. That experiment used about 12 hours at 65 °C and a salt wash. Neither that cycle nor solvent precipitation of [PLA](https://doi.org/10.1021/acsami.3c00149) or [PMMA](https://doi.org/10.1016/j.addma.2020.101358) establishes a clear, load-bearing part in this robot’s open gel. The flexible skins retain the original silicone model.

The reference estimates for the head and tail push are 5.25 N and 5.66 N against approximately 4.9 N available. The reference wall and first tile seat clearances also remain open. The motion continues to show the intended sequence even at these unresolved loads.

## Dry printing study

This alternative is a design study. The playback above keeps the original single parent. A specialist body could have the same four-axis mechanism over a small dry print bed above the waterline. Its gel-printing partner would make the compliant skins. Both types would need a route to producing a successor of either type, including the dry chamber and each tool. A fixed supply of specialised robots leaves a dependency on that founding stock.

The first test uses the actual outer forearm link, Out_2, in [arm.json](../doublewall/arm.json). Put its local +X axis up and align the length across the body. [The geometry test](../../tests/lineage-dry.test.mjs) compares both orientations, summing the horizontal projections of downward triangles whose normal falls within 45° of vertical down, excluding triangles entirely within the first 0.25 mm. This screens faces for inspection. It does not predict support volume or certify printability.

| Orientation | Flagged projection | Highest flagged point |
| --- | ---: | ---: |
| Stored mesh, Z up | 3,434.5 mm² | 65.02 mm |
| Side, X up | 41.9 mm² | 0.50 mm |

The side orientation occupies 27.08 × 161.98 × 24.50 mm. A trial area of 45 × 180 mm at z = 110 mm stands 29.5 mm above the model’s still water. With the original short tip offset, all 216,476 samples on a 1 mm grid across 25 mm of build height are reachable. This omits the hot end envelope, wiring, head shell, splashing, thermal isolation, accuracy and bed release. These tests apply to one link.

1. Slice the flat link first with supports off. Inspect the bottom half millimetre and both bores. Compare fit on pins, deflection under the intended load and layer separation after immersion.
2. Test a removable shipping restraint on a dummy joint in a dry head. Use [PVA or BVOH](https://help.prusa3d.com/article/water-soluble-materials-pva-bvoh_162860) sparingly. If only the interface dissolves, the solid support still needs a removal path. Provide an open rinse path and keep the filament dry.
3. Transfer the restrained part while dry, seat it mechanically and admit water to an isolated rinse pocket. Capture the spent solution. Compare against an unrestrained part at the same temperature and flow. Measure drift, release time and joint breakaway torque. Confirm that the joint moves freely before loading it. [Sequential Support](https://hcie.csail.mit.edu/research/sequential-support/sequential-support.html) demonstrates time-dependent dissolution. A load-bearing robot joint still needs its own tests.

## Verification

Serve the repository root over HTTP. Run `node --test tests/*.mjs tests/*.cjs`. The suite checks wet and dry moves, tool tracking, sampled motor clearances, vacuum contact, water displacement, grounded transport, inter-stage continuity, assembly order, independent identity, docking positions, reverse seeks and the review trace. Sampled separation is a model check. It does not cover manufacturing tolerances or every possible contact.
