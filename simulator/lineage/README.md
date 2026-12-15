# Lineage

[View the performance](https://ruipwan.github.io/born-not-made/simulator/lineage/) · [Open the project tab](https://ruipwan.github.io/born-not-made/#lineage)

In this 5 min 12 s performance for *Born, Not Made*, a single robot is alive at the start. Its four-axis arm reaches from the rear shell into the gel chamber in the front shell. Three successive births leave four bodies in the tank. The last body begins a ring, then the three older bodies each begin one too.

| Start | Action |
|---|---|
| [00:00](https://ruipwan.github.io/born-not-made/simulator/lineage/) | I deposits the reinforced cuff, folded walls and seals of II’s rear shell in its own gel chamber. |
| [00:42](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=42) | I makes a second arm, alternating printed frame sections with placement of stored drives. |
| [01:03](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=63) | I draws back its front shell and carries the folded arm into the inflated rear shell of II. |
| [01:21](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=81) | I prints the front shell. II docks its two halves and opens its new arm. |
| [02:12](https://ruipwan.github.io/born-not-made/simulator/lineage/?parent=II) | II makes III with the arm it received. |
| [03:43](https://ruipwan.github.io/born-not-made/simulator/lineage/?parent=III) | III makes IV. |
| [04:57](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=297.1) | All four retained arms trace new contours. |

## Viewing

Drag to orbit, double-click to return to Film, or choose Tank, Section or Detail. Space plays and pauses. The arrow keys step three seconds. The bracket keys step between actions. H hides the interface and F enters full screen. In a gallery, [clean playback](https://ruipwan.github.io/born-not-made/simulator/lineage/?clean=1) loops the sequence. Add `?pause=1&t=68&view=section` to inspect the wrist contact during the first handoff.

Study opens the inflation controls, both toolpaths and the references. At 3 kPa the distant folds stay partly closed. Removing the cuff eliminates the extra deposition passes and the insert seats. The model stops at an unsuccessful dock. Reset restores the proposed configuration. These stop conditions are design choices.

Serve the repository root over HTTP. There is no build step. The renderer uses the existing Three.js r147 and OrbitControls under `assets/vendor/`. Run `node --test tests/lineage.test.mjs` from the root for the model checks.

For the additional geometry checks, run `node tests/lineage/check-bath.mjs` and `node tests/lineage/check-arm.mjs` from the project root. The first samples nozzle, side valve and forearm clearances at the six shell programs’ waypoints. The second loads the Three.js meshes without a GPU, checks the gel chamber against the inner skin, samples pickup and transfer, and checks contact at the handoff. Set `DENSE=1` for a finer time grid. The reported radial margins are samples at nominal pressure. They cannot prove continuous clearance or a usable mechanical tolerance.

## Design and evidence

The installation has two separate working fluids. Water surrounds the robot. A flexible pocket inside its front shell holds a yield-stress support bath. During printing, the pocket starts at 72% of its height. The parent returns stored gel as the layers rise, keeping the upper links clear of the lip. This distinction follows [rapid liquid printing of pneumatic actuators](https://doi.org/10.1016/j.addma.2021.101860), the [MIT Self-Assembly Lab demonstration](https://selfassemblylab.mit.edu/liquid-printed-pneumatics) and [published work on embedded PDMS](https://doi.org/10.1021/acsbiomaterials.6b00170).

| Item | Source or status |
|---|---|
| Reference elastomer | [Smooth-On Dragon Skin 30](https://www.smooth-on.com/products/dragon-skin-30/). Published mixed viscosity 20 Pa·s, density 1.08 g/cm³, working time 45 minutes, cure time 16 hours. Compatibility with this bath and this print duration is untested. |
| Reference bath | [Bhattacharjee et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643780/) measured a 9 Pa yield stress and a 64 Pa shear modulus for a particular 0.2% Carbopol gel. The shader uses their ratio as an illustrative threshold around the stem. No bulk flow or cure reaction is solved. |
| Dispensing | A and B remain separate until a replaceable static mixer, following the principle of [two-component dispensing](https://www.nordson.com/en/Products/Industrial-Coating-Solutions-Products/2K-Dispensing-Valve). A dry port beside the nozzle couples to a flexible air line. A pneumatic three-port valve selects supply or exhaust. A separate return path must evacuate trapped gel before inflation. |
| Tank and geometry | Proposed 4.68 × 2.94 m basin with 186 mm water depth. The four closed bodies measure 964, 1036, 908 and 996 mm from tip to tip. The two collar planes are 12 mm apart when latched. Nine inserts are supplied parts. |
| Fold pattern | Eighteen radial pleats, seven axial folds, two closed skin paths per layer and 36 ties per web layer. End seals close the wall. Shared bands near the ends allow air to communicate between channels. A final set of concentric passes closes the rear tip. |
| Arm | A proposed base yaw, shoulder, elbow and rotary wrist drive 160 and 176 mm links. In the working pose a passive cam links stem travel to wrist height. The tip has a wet passage, a separate air connection and a folding pickup lug. |
| Inflation | The 6.3 kPa starting value is inherited from the previous quilt study. The pressure and opening model is a design hypothesis. [Models of connecting tubes and pneumatic actuators](https://pmc.ncbi.nlm.nih.gov/articles/PMC8317855/) explain why a distributed response matters. |

### What is inherited

I starts with its own working arm and a finite supply of material, power, support gel and four spare drive sets. The rendering represents these reserves schematically. At each birth, a parent forms a new chassis, places a drive and shoulder, lays a link cheek, places a motor and closes the other cheek. It repeats that sequence for the forearm. The assembly assumes stiff inserts, captive pockets and an integrated wrist catch. It still requires physical validation of stiffness, cure, release and sealing.

The parent opens one tip temporarily to release each folded shell under an assumed pressure pulse. The parent's pneumatic port feeds the cuff through a flexible line. For arm transfer, the parent contracts its front shell to 210 mm while facing the open ring of the new rear shell. The shoulder of the packed assembly rises from 138 to 190 mm, travels through the two openings, then settles into the new shell at 138 mm. The wrist releases and retracts. The rear shell turns and meets the front shell. The new arm unfolds. The parent's original arm stays in its body.

Each birth consumes a spare drive set and the remaining sets go into the new body. IV has one spare at the end. All four still have operational arms. The final four traces are the first contour only. A continuous process would need more material, energy and drive sets. The model has no assistance or delivery of parts from outside the first body.

The two halves of each body mirror one another across the coupling. The mid-surface radius at fractional distance `u` from the ring is `172 × (1 − uᵖ)` mm. It has zero slope at the ring and reaches zero at each tip. Each generation varies only the half-length and the exponent. The temporary outlet expands to a nominal radius of 122 mm for transfer, then closes. This motion assumes a flexible seal. The model does not solve the mechanics of the seal.

### What the code computes

- `model.mjs` generates the folded contours, volume and time estimates, arm inverse kinematics, deployment path, pressure history and event sequence.
- `skin.mjs` evaluates the same folded mid-surface used by the path planner. Each axial band follows its own pressure history. The vertices remain on one indexed grid as the layers unfold. A smooth spindle and staggered highlights represent the deployed shell.
- `arm.mjs` defines the sequence, tool contacts, stow posture and finite inventory. The working drop D at wrist height H follows D = 84 + 4 max(0, 253 − H) in mm. The transport lock disengages that cam during folding.
- `mechanism.mjs` uses the same part frames during assembly, transfer, turning and operation. A child takes the folded copy and the remaining sealed components.
- `performance.mjs` composes the four generations and changes cameras. `stage.mjs` draws the water reflection, light shafts and audience. `app.mjs` handles playback, inspection and export.

Each of 24 stations exchanges pressure with its neighbours through an effective resistance. The inlet ramps up against a closed distal end. Opening follows a damped second-order response to local gauge pressure, crease resistance and a depth-dependent load on the lower arc. The flow term changes with opening. The integrator runs at 360 steps per model second and stores 30 samples per second. The coefficients are uncalibrated. A mean opening below 94% or any station below 85% stops the cycle.

The surface is an interpolation between folded and deployed shapes with section-wise extension, bending and wrinkling. It cannot determine burst pressure, strains at seams, leakage, material fatigue or free-swimming stability. Transit, heave and docking are prescribed. The insert installation, mixer life, feed pockets, drainage and gel recovery are abbreviated. There is no validated mass, energy or buoyancy budget. The design does not assume self-production of motors, electronics, gas or silicone.

### Motion study

The front and rear shell files are generated on demand under **Study → Toolpaths**. The preview and the download read the same ordered moves. Film samples matching angular sectors on successive layers. Follow at 1:1 uses the program clock. The export identifies the parent and child. It covers the folded wet shell and cuff only. Frame buildup and arm pickup are separate choreography.

| Word | Meaning |
|---|---|
| X, Y, Z | Millimetres forward, to port and up, relative to the front shell’s docking plane and the tank floor |
| C | Absolute outlet yaw about Z, degrees |
| G93 F | Inverse minutes for this move, including the assumed rotary speed limit |
| ON, OFF, V | Comment fields with the simulated valve state and cumulative nominal volume in mm³ |

The 1.65 mm round bead at 24 mm/s corresponds to about 51 mm³/s when the outlet runs at full speed. A Newtonian estimate for a 9.2 mm straight bore gives about 52 kPa before mixer, supply and entrance losses. That estimate concerns dispensing only. The air supply has its own circuit.

The programs use [generic coordinated moves and inverse time](https://www.linuxcnc.org/docs/html/gcode/g-code.html). [Rotrics documents a distinct rotary protocol](https://manual.rotrics.com/get-start/rotary-module). These files contain no actual valve actuation, safe entry, homing or machine calibration. Do not send them directly to hardware.

### What still needs physical tests

1. Print a cuff and several adjacent wall folds. Measure the gap and inspect for trapped gel, unwanted fusion and seam leakage. The normal-spacing screen is local. It cannot detect every interference. [Embedded printing research](https://pmc.ncbi.nlm.nih.gov/articles/PMC9937427/) documents how the nozzle and neighbouring passes affect filament shape.
2. Measure the flow pressure and test fresh mixing, interrupted passes and adhesion across the working-time limit. At the assumed speeds a shell takes roughly eleven hours to deposit. The cure hold begins after the last pass in this study.
3. Verify drainage, the separate air coupling, the crease response and the nine insert seats under a measured load. The drawing omits internal valve and drain details.
4. Check the full moving envelope with hoses, wrist, sealed drives and the actual basin. Automated tests check every programmed tool-centre position and sample the folded surface against a simplified parent envelope. They do not certify swept-volume clearance, actuator torque, watertightness or autonomous reproduction.
