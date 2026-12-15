# Lineage

[View the performance](https://ruipwan.github.io/born-not-made/simulator/lineage/) · [Open the project tab](https://ruipwan.github.io/born-not-made/#lineage)

In this 5 min 12 s performance for *Born, Not Made*, a single robot is alive at the start. Its four-axis arm reaches from the rear shell into the gel chamber in the front shell. Three successive births leave four bodies in the tank. The last body begins a ring, then the three older bodies each begin one too.

| Start | Action |
|---|---|
| [00:00](https://ruipwan.github.io/born-not-made/simulator/lineage/) | After a seven-second introduction, I deposits the cuff, folded walls and seals of II’s rear shell in its own gel chamber. |
| [00:42](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=42) | I prints four locating rings while its onboard carriage seats stored modules. |
| [01:03](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=63) | I passes the folded arm through its permanent opening and rotates the base into the rear socket of II. |
| [01:21](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=81) | I prints the front shell. II docks its two halves and opens its new arm. |
| [02:12](https://ruipwan.github.io/born-not-made/simulator/lineage/?parent=II) | II makes III with the arm it received. |
| [03:43](https://ruipwan.github.io/born-not-made/simulator/lineage/?parent=III) | III makes IV. |
| [04:57](https://ruipwan.github.io/born-not-made/simulator/lineage/?t=297.1) | All four retained arms trace new contours. |

## Viewing

Drag to orbit, double-click to return to Film, or choose Tank, Section or Detail. Space plays and pauses. The arrow keys step three seconds. The bracket keys step between actions. H hides the interface and F enters full screen. In a gallery, [clean playback](https://ruipwan.github.io/born-not-made/simulator/lineage/?clean=1) loops the sequence. Add `?pause=1&t=68&view=section` to inspect the first handoff.

Study opens the inflation controls, both toolpaths and the references. At 3 kPa the distant folds stay partly closed. Removing the cuff eliminates the extra deposition passes and the insert seats. The model stops at an unsuccessful dock. Reset restores the proposed configuration. These stop conditions are design choices.

Serve the repository root over HTTP. The simulation runs without a build step. It loads Three.js r147 and OrbitControls from `assets/vendor/` and the eight DexArm meshes from [Quilted](../doublewall/arm.json).

## Design and evidence

The installation has two separate working fluids. Water surrounds the robot. A flexible pocket inside its front shell holds a yield-stress support bath. During printing, the pocket starts at 72% of its height. The parent returns stored gel as the layers rise, keeping the upper links clear of the lip. This distinction follows [rapid liquid printing of pneumatic actuators](https://doi.org/10.1016/j.addma.2021.101860), the [MIT Self-Assembly Lab demonstration](https://selfassemblylab.mit.edu/liquid-printed-pneumatics) and [published work on embedded PDMS](https://doi.org/10.1021/acsbiomaterials.6b00170).

| Item | Source or status |
|---|---|
| Reference elastomer | [Smooth-On Dragon Skin 30](https://www.smooth-on.com/products/dragon-skin-30/). Published mixed viscosity 20 Pa·s, density 1.08 g/cm³, working time 45 minutes, cure time 16 hours. Compatibility with this bath and this print duration is untested. |
| Reference bath | [Bhattacharjee et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4643780/) measured a 9 Pa yield stress and a 64 Pa shear modulus for a particular 0.2% Carbopol gel. The shader uses their ratio as an illustrative threshold around the stem. No bulk flow or cure reaction is solved. |
| Dispensing | A and B remain separate until a replaceable static mixer, following the principle of [two-component dispensing](https://www.nordson.com/en/Products/Industrial-Coating-Solutions-Products/2K-Dispensing-Valve). A dry port beside the nozzle couples to a flexible air line. A pneumatic three-port valve selects supply or exhaust. A separate return path must evacuate trapped gel before inflation. |
| Inflation | The 6.3 kPa starting value is inherited from the previous quilt study. The pressure and opening model is a design hypothesis. [Models of connecting tubes and pneumatic actuators](https://pmc.ncbi.nlm.nih.gov/articles/PMC8317855/) explain why a distributed response matters. |

## Body and transfer

The profile follows the open version of Lineage. A rounded rear cap meets an open front at a common 196 mm radius. The upper edge of the outlet ends 94 mm behind the lower edge. The nominal diameter at the middle surface is 276 mm. The opening stays open through printing, transfer and docking. Each generation varies slightly in length and curvature.

| Generation | Rear depth | Front length to lower lip | Crown increment | Spare drive sets upon activation |
|---|---:|---:|---:|---:|
| I | 380 mm | 410 mm | 16 mm | 4 |
| II | 386 mm | 423 mm | 14 mm | 3 |
| III | 371 mm | 404 mm | 18 mm | 2 |
| IV | 378 mm | 415 mm | 17 mm | 1 |

The first robot starts with its own arm, sealed components, power, gel and silicone. Each parent prints a rear shell, drains its bath, advances the folded shell on an internal slide and charges the wall through a hose. Its wrist then deposits locating rings while the onboard carriage stages a base drive, upper linkage, forearm and rotary wrist. The folded assembly passes through the opening. The receiving socket rises after the wrist housing clears it. The rear shell turns on its rollers to meet the new front shell. Nine inserts lock their reinforced cuffs. Their angular offset of 20° leaves room for the upper linkage.

The new body receives the unused drive sets. The parent keeps its arm. In the last scene the four arms each trace the beginning of a coupling. Further births require consumables and a complete spare set in the active body. The simulation tracks sets as inventory. Motor manufacture, packaging of the remaining parts, the feed mechanism, power storage and fluid recovery remain open engineering questions.

The basin measures 4.68 × 2.94 m. Its floor and waterline are at −44 and +6 mm in drawing coordinates, with the body axis at 211 mm. At this 50 mm depth the founder's lower outlet lip sits about 61 mm above the surface. Each body rides on its own rollers as in [Tail Copy](../tailcopy/). The motor sets make free flotation at the chosen waterline implausible. The reported wheel load counts 2.4 kg per arm or spare set, less the buoyancy of the level shell. This gives about 115 N for I before its first print. Chassis mass, gel, pod displacement, inertia, reaction torque, traction and tipping are excluded.

## Double-wall toolpath and air budget

- `model.mjs` lays an inner and outer contour with 11.7 mm radial separation, eighteen circumferential pleats and seven axial folds. It adjusts layer spacing to the steepest profile and varies deposited volume with the swept strip. The reinforced cuff extends through the first 4.15 mm of the 68 mm folded height.
- The cuff opens into a common annular air space. The inlet sits at 7/84 of the folded height, ahead of the first of 72 webs at 8/84. Webs stop before the distal seal. The rear cap ends with one central pass of radius 0.6 mm. The front seal closes the wall around the open bore.
- `pneumatics.mjs` advances 24 axial volumes with an implicit isothermal gas balance. A single source supplies up to 1.5 L/min at ambient pressure with an assumed linear decline to zero flow at 40 kPa. The regulator defaults to 6.3 kPa gauge. Residual air occupies 2% of full capacity. Hydrostatic loading and assumed crease stiffness set each opening threshold. The controller budgets 1.4 times the ideal charge duration. Mean opening below 99.5% or any station below 96% stops the sequence.
- `skin.mjs` deforms both skins on a shared parameter grid according to the opening history. The prescribed folds, bow and longitudinal extension approximate deployment. Computing strain, wrinkles under load, burst pressure, gel flow and seam fatigue would require separate constitutive models and experiments.

| Generation II, default settings | Rear | Front |
|---|---:|---:|
| Coordinated moves | 165,573 | 139,234 |
| Metered silicone | 317.66 mL | 336.37 mL |
| Program time, excluding cure | 8.76 h | 8.71 h |
| Estimated deployed skin thickness | 0.242 mm | 0.258 mm |
| Usable wall capacity | 4.664 L | 5.293 L |
| Air delivered at ambient pressure | 4.861 L | 5.517 L |
| Inflation window | 272 s | 309 s |

The film compresses these times into 41 cues over 312 seconds. A single batch of the reference material would exceed its working time. The study assumes mixing at the point of deposition and a 16-hour cure hold after the last pass. Bonding between early and late layers, mixer life, trapped gel, neighbouring passes and cuff leakage need printed samples. [Embedded printing research](https://pmc.ncbi.nlm.nih.gov/articles/PMC9937427/) describes how the nozzle and nearby passes affect the filament.

## Four-axis arm

`dex.mjs` uses the parallelogram dimensions in [Quilted](../doublewall/quilt.json). The links measure 150.42 and 150.82 mm. The inverse solver chooses base yaw, shoulder and elbow angles within joint limits, and a fourth drive sets outlet rotation. A proposed passive cam shortens the stem from 90 to 55 mm as the layer rises, with a further 22 mm of fixed head offset. The geometry of the cam and the transfer lock still need prototyping.

`arm.mjs` describes the print, assembly and stow postures. `mechanism.mjs` carries the same link geometry from the carriage into the new body. `performance.mjs` sequences the generations and film cameras. `stage.mjs` renders the tank and lighting, and `app.mjs` handles playback, study controls and export.

### Motion study

The front and rear shell files are generated on demand under **Study → Toolpaths**. The preview and the download read the same ordered moves. Film samples matching angular sectors on successive layers. Follow at 1:1 uses the program clock. The export identifies the parent and child. It covers the folded wet shell and cuff only. Assembly and transfer are separate sequences.

| Word | Meaning |
|---|---|
| X, Y, Z | Millimetres forward, to port and up, relative to the front shell’s docking plane and a fixture datum 44 mm above the tank floor |
| C | Absolute outlet yaw about Z, degrees |
| G93 F | Inverse minutes for this move, including the assumed rotary speed limit |
| ON, OFF, V | Comment fields with the simulated valve state and cumulative nominal volume in mm³ |

The 1.65 mm round bead at 24 mm/s corresponds to about 51 mm³/s when the outlet runs at full speed. A Newtonian estimate for a 9.2 mm straight bore gives about 52 kPa before mixer, supply and entrance losses. That estimate concerns dispensing only. The air supply has its own circuit.

The programs use [generic coordinated moves and inverse time](https://www.linuxcnc.org/docs/html/gcode/g-code.html). [Rotrics documents a distinct rotary protocol](https://manual.rotrics.com/get-start/rotary-module). These files contain no actual valve actuation, safe entry, homing or machine calibration. Do not send them directly to hardware.

## Reproduce the checks

Run these commands from the repository root with Node.js. The dense checks run in a shell that supports environment variable prefixes.

```sh
node --test tests/lineage*.test.mjs
DENSE=1 node --test tests/lineage-air.test.mjs
DENSE=1 node tests/lineage/check-bath.mjs
DENSE=1 node tests/lineage/check-arm.mjs
```

The six shell programs contain 914,421 moves. The tests check exported coordinates, dosing, reachability, gas balance, failure interlocks, inventory and timing. Dense runs check 5,538 combinations of pressure, stiffness and shell, compare air capacity with integrated mesh volume and sample the rendered arm through each transfer.

Nominal radial clearance after a 10 mm wall allowance is about 3.0 mm at the opening and can fall to 1.3 mm at the receiver. These are discrete geometric samples. Flex, assembly error and hoses could consume the margins. The checks cannot establish continuous clearance, reliable module engagement or a stable autonomous machine under load.
