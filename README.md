# Born, Not Made

One robot prints another inside the body, in gel, and gives birth in water. Speculative design: a robot giving birth to another.
MAS thesis, Ruipeng Wang, MIT Media Lab, 2026.

Live site: https://ruipwan.github.io/born-not-made/

| Tab | Path | What it is |
|---|---|---|
| Trunk | `index.html#trunk` | Why: soft robotics meets artificial life, under the umbrella of reproduction |
| Branches | `index.html#branches` | Side readings: matrix, cyberfeminism, artificial womb, labour |
| Build | `build/` | Parametric teardown: every part, spec, tolerance and source |
| [Chips](https://ruipwan.github.io/born-not-made/#electronics) | [`electronics/`](electronics/) | Shared-head cutaway, laser fabrication versus modular assembly, and a gate sensor placement experiment |
| Simulator | `simulator/` | Stage 3 console: dock under water, place the kit, print from G-code, push and inflate, swim. Data: `stage3.json`, `stage3_print.gcode` (from `bnm_design/stage3/physics.py`). Stage 2 kept in `simulator/old_/stage2/` |
| [Lineage](https://ruipwan.github.io/born-not-made/#lineage) (Simulator) | [`simulator/lineage/`](simulator/lineage/) | [Hybrid](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=hybrid2) adds two lift-and-seat operations, dry laser writing, film transfer, a gate comparison and a handoff. [Two tails](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2) print a folded linkage and a U-shaped motor seat in their own gel chambers. They assemble a child on one wheeled base. Forces shows the contact model, buoyancy and four suction-release tests. Three births lead to IV building arm V. In [Shared head](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared12) two tails dock to opposite ports of one mirrored Double Wall head. In each of four rounds the two arms assemble a child. They print and release the next head and tail, then the child takes over the left side. [Single arm](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1) · [Eleven batches](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1) |
| Society (Simulator) | `society/` | A fixed number of tailed ones (1 to 6, default 3), each a quilted head and a tail with the DexArm, and the generations born from the tailed ones. Bodies without a tail swim out, read light, stream and crowd, and come back to tell; two robots within the talk radius talk in turns. A tailed one keeps what is told as lines; with enough lines of enough kinds the tailed one prints the next generation folded in gel and gives birth in the simple version's way, the pump filling the newborn as the arm pushes. Traits (speed, sense, light, memory, endurance) and shape are composed from what was told. The dialogue is composed locally in `society/talk.js` (no language model), after the dialogue model of Raised by many. Lineage panel, dialogue log, Film camera. `?seed=` fixes a run |
| Eating parts (Simulator) | `eating/` | The earlier Society page. Population in 3D, simplified bodies in one tank under a dense grid of small spot lights. Robots eat parts: real small electronic parts at true size (Bergsonne style tiles, motors, cells, antennas, LEDs) in thin floating collars, a fixed set scattered at the start; a 3 DOF arm in the tail picks them through the mouth and sets them into the newborn's wall during the print. The parts decide what each body can do, and the Core parts on the water limit the heads. Tails reproduce too: a tail on gel prints a new tail whole, folded flat in its head like a newborn head, and gives birth to it through the mouth; a free tail assembles a DexArm from four floating modules (a finite supply) and sets it in. Two scenes: in Scene 1 the pool holds all there is; in Scene 2 a plain pipe adds one part or arm module every 15 s (`?scene=2`). The archives stay under `society/`: earlier touch and birth version kept in `society/touch_/`, earlier 2D model in `society/old_/` |
| Academia Research | [`index.html#academia`](https://ruipwan.github.io/born-not-made/#academia) / [`academia/`](https://ruipwan.github.io/born-not-made/academia/) | Image-led reference atlas: universities, labs, artistic works, research keywords, project relevance, and PhD pathways |

Everything is static HTML and JavaScript (three.js r147 from jsDelivr). No build step.
Run locally with any static server, for example `python3 -m http.server` in this folder.

`simulator/scene_glb.txt` is the Blender scene (DexArm version, printing pose) exported as glTF and base64 encoded.
`build/data/*.json` holds the part list, physics numbers and sources used by the Build page.

## Updating Academia Research

Entries live in `academia/data.js` as the `window.ACADEMIA_REFERENCES` array. Each entry includes school, lab, researchers, a specific project, externally hosted and credited artwork image (when a reliable one is available), links to the project, research lab and doctoral programme, relevance to *Born, Not Made* / *Baby Robot*, keywords and a dated admissions note. The page is generated client-side by `academia/render.js` and embedded as the `Academia Research` tab in `index.html`. Entries with a missing/blocked image render a typographic fallback instead of a broken icon. Recheck changing admissions dates before relying on them.

### Shared-head electronics study

Open `#electronics` or serve `electronics/` from the site root. The page uses the existing Three.js build, Double Wall source meshes, Lineage arm frames and shared gate geometry. The processor carrier and trace layout are proposals. The gate plot compares local turning angles, without predicting resistance, sealing, strain or fatigue.

Run `node --test electronics/study.test.mjs simulator/lineage/seam.test.mjs` with Node 22.3 or later. The tests check the plot against sampled vertices, the open and closed limits, angular continuity at the sill and the 240 contact edges per side.

### Hybrid simulation

Serve the site root and open `simulator/lineage/?v=hybrid2`. Use `stage=core`, `reader`, `boot`, `probe`, `laser`, `bond`, `verify` or `flood` with `gen=I` through `IV`. The existing `f`, `pause`, `text` and camera options still apply. The main page embeds this mode by default. The earlier two-head and shared-head studies remain available.

The child carries the same two module objects on its base through the handoff. The 21 mm packages represent compact electronics, distinct from the full-size board concept in Chips. Default inheritance starts with an edge strip. At half opening, a local turn below the illustrative 10° threshold selects the fold for the child. Use `founder=fold` to start with that layout. At Child test, Test outer edge repeats the same opening at the less responsive site and holds the transfer. Restore fold resumes the normal sequence.

Use `stage=core&bench=wide` for a single view of the transfer or `stage=reader&bench=pins` for a slow section through the first contact row. Run `fault=leak` or `fault=shim` at either station. A leak leaves the part on its stand. A 0.55 mm short stroke compresses the six pins by 0.65 mm but leaves the gasket and catches open. Retry replays from a supported position. The older `hybrid1` URL still opens the updated model.

The lift test compares ideal suction at a 12 mm effective diameter and 22 kPa pressure difference with twice the assumed weight of each module (6.2 g and 5.8 g). The seated lid sits at 98.6 mm, 1.4 mm below the yoke. The contact section follows the two moving solids. The internal electrical paths are schematic.

An external dry fixture patterns the film, applies a clear cover and touches both pads. The gate fixture anchors one end. The other end slides under a guide to keep 27.85 mm of film on the gate as it opens. The bend test at 59.7 mm compares a local turn of 1.1° at the edge with 83.9° at the fold. The separate Chips study follows four fixed segments of the gate instead. These are geometric angles, independent of any assumed electrical calibration.

The chips, drives, dry station, transfer between stations, lead attachment and data link are supplied or assumed. No bench measurements establish adhesion, suction under lateral load, contact force, leakage, electrical response or film fatigue. The existing mechanical export, loads and dynamic replay exclude the additional hardware. The bench motions and their durations are illustrative.

Run `node --test simulator/lineage/*.test.mjs electronics/study.test.mjs` from the site root.
