# Lineage

[View the performance](https://ruipwan.github.io/born-not-made/simulator/lineage/) · [Open the project tab](https://ruipwan.github.io/born-not-made/#lineage)

A five-minute study for *Born, Not Made* by Ruipeng Wang. An external rig makes the first pair of shells. Each subsequent head and tail comes from the preceding robot's gel chamber. Each new tail receives an arm from a separate dry workstation. Three finished bodies remain in the tank.

## Viewing

Drag to orbit, double-click to return to Film, or choose Tank, Section or Detail. Space plays and pauses. The arrow keys step three seconds. The bracket keys step between actions. H hides the interface and F enters full screen. In a gallery, [clean playback](https://ruipwan.github.io/born-not-made/simulator/lineage/?clean=1) loops the sequence. Add `?pause=1&t=118.5` for a paused start at the second tail.

Study opens the inflation controls, both toolpaths and the references. At 3 kPa the distant folds stay partly closed. Removing the cuff eliminates the extra deposition passes and the insert seats. The model stops at an unsuccessful dock. Reset restores the proposed configuration. These stop conditions are design choices.

Serve the repository root over HTTP. There is no build step. The renderer uses the existing Three.js r147 and OrbitControls under `assets/vendor/`. Run `node --test tests/lineage.test.mjs` from the root for the model checks.

## Design and evidence

The installation has two separate working fluids. Water surrounds the robot. A smaller vessel inside its head holds a yield-stress support bath. This distinction follows [rapid liquid printing of pneumatic actuators](https://doi.org/10.1016/j.addma.2021.101860), the [MIT Self-Assembly Lab demonstration](https://selfassemblylab.mit.edu/liquid-printed-pneumatics) and [published work on embedded PDMS](https://doi.org/10.1021/acsbiomaterials.6b00170).

| Item | Source or status |
|---|---|
| Reference elastomer | [Smooth-On Dragon Skin 30](https://www.smooth-on.com/products/dragon-skin-30/). Published mixed viscosity 20 Pa·s, density 1.08 g/cm³, working time 45 minutes, cure time 16 hours. Compatibility with this bath and this print duration is untested. |
| Reference bath | [Bhattacharjee et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643780/) measured a 9 Pa yield stress and a 64 Pa shear modulus for a particular 0.2% Carbopol gel. The shader uses their ratio as an illustrative threshold around the stem. No bulk flow or cure reaction is solved. |
| Dispensing | A and B remain separate until a replaceable static mixer, following the principle of [two-component dispensing](https://www.nordson.com/en/Products/Industrial-Coating-Solutions-Products/2K-Dispensing-Valve). A dry port beside the nozzle couples to a flexible air line. A pneumatic three-port valve selects supply or exhaust. A separate return path must evacuate trapped gel before inflation. |
| Tank and geometry | Proposed 3.60 × 2.64 m basin with 102 mm water depth. A head is 366 mm long on its lower edge and a tail 342 mm. The two collar planes are 12 mm apart when latched. Nine inserts are supplied parts. |
| Fold pattern | Eighteen radial petals, seven axial folds, two closed skin paths per layer and 36 ties per web layer. End seals close the wall. Shared bands near the ends allow air to communicate between channels. A final set of concentric passes closes the tail. |
| Arm | Proposed 160 and 176 mm links and a telescoping stem. Yaw, shoulder and elbow place the tip. A separate rotary wrist clocks the outlet. The dry station illustrates fabrication and assembly of the chassis, upper link, forearm and wrist. PETG is an assumption following the [earlier print study](../simple/print/PRINT_PLAN.md). It receives motors and hardware from stock. Stiffness, torque and sealing remain untested. |
| Inflation | The 6.3 kPa starting value is inherited from the previous quilt study. The pressure and opening model is a design hypothesis. [Models of connecting tubes and pneumatic actuators](https://pmc.ncbi.nlm.nih.gov/articles/PMC8317855/) explain why a distributed response matters. |

### What the code computes

- `model.mjs` generates the folded contours, volume and time estimates, arm inverse kinematics, deployment path, pressure history and event sequence.
- `skin.mjs` evaluates the same folded mid-surface used by the path planner. Each axial band follows its own pressure history. The vertices remain on one indexed grid as the layers unfold. A smooth spindle and staggered highlights represent the deployed shell.
- `mechanism.mjs` uses rigid parts that move from rack coordinates to joint coordinates. The head and tail programs share the same end effector. A cradle and a flexible line accompany the pack through the mouth.
- `performance.mjs` composes the three generations and changes cameras. `stage.mjs` draws the water reflection, light shafts and audience. `app.mjs` handles playback, inspection and export.

Each of 24 stations exchanges pressure with its neighbours through an effective resistance. The inlet ramps up against a closed distal end. Opening follows a damped second-order response to local gauge pressure, crease resistance and a depth-dependent load on the lower arc. The flow term changes with opening. The integrator runs at 360 steps per model second and stores 30 samples per second. The coefficients are uncalibrated. A mean opening below 94% or any station below 85% stops the cycle.

The surface is an interpolation between folded and deployed shapes with section-wise extension, bending and wrinkling. It cannot determine burst pressure, strains at seams, leakage, material fatigue or free-swimming stability. Transit, heave and docking are prescribed. The insert installation, mixer service, drain and placement of external supplies are abbreviated. The design does not assume self-production of motors, electronics, gas or silicone.

### Motion study

The head and tail files are generated on demand under **Study → Toolpaths**. The preview and the download read the same ordered moves. Film samples matching angular sectors on successive layers. Follow at 1:1 uses the program clock. The dry station has a separate visual model.

| Word | Meaning |
|---|---|
| X, Y, Z | Millimetres forward, to port and up, relative to the head's docking plane and the tank floor |
| C | Absolute outlet yaw about Z, degrees |
| G93 F | Inverse minutes for this move, including the assumed rotary speed limit |
| ON, OFF, V | Comment fields with the simulated valve state and cumulative nominal volume in mm³ |

The 1.65 mm round bead at 24 mm/s corresponds to about 51 mm³/s when the outlet runs at full speed. A Newtonian estimate for a 9.2 mm straight bore gives about 52 kPa before mixer, supply and entrance losses. That estimate concerns dispensing only. The air supply has its own circuit.

The programs use [generic coordinated moves and inverse time](https://www.linuxcnc.org/docs/html/gcode/g-code.html). [Rotrics documents a distinct rotary protocol](https://manual.rotrics.com/get-start/rotary-module). These files contain no actual valve actuation, safe entry, homing or machine calibration. Do not send them directly to hardware.

### What still needs physical tests

1. Print a cuff and several adjacent wall folds. Measure the gap and inspect for trapped gel, unwanted fusion and seam leakage. The normal-spacing screen is local. It cannot detect every interference. [Embedded printing research](https://pmc.ncbi.nlm.nih.gov/articles/PMC9937427/) documents how the nozzle and neighbouring passes affect filament shape.
2. Measure the flow pressure and test fresh mixing, interrupted passes and adhesion across the working-time limit. At the assumed speeds a shell takes roughly eleven hours to deposit. The cure hold begins after the last pass in this study.
3. Verify drainage, the separate air coupling, the crease response and the nine insert seats under a measured load. The drawing omits internal valve and drain details.
4. Check the full moving envelope with hoses, wrist, tooling, carrier and actual glass. Automated tests check every programmed tool-centre position and sample the folded surface against a simplified parent envelope. They do not certify swept-volume clearance, actuator torque, watertightness or autonomous reproduction.
