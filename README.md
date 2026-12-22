# Born, Not Made

One robot prints another inside the body, in gel, and gives birth in water. Speculative design: a robot giving birth to another.
MAS thesis, Ruipeng Wang, MIT Media Lab, 2026.

[Live site](https://bornnotmade.ai/)

| Tab | Path | What it is |
|---|---|---|
| [The Exhibition](https://bornnotmade.ai/#exhibition) | `exhibition/` | A tour through the room and a performance in five chapters |
| [Video](https://bornnotmade.ai/#video) | `video/` | The social media film, 57 s |
| Branches | `index.html#branches` | Side readings: matrix, cyberfeminism, artificial womb, labour |
| Build | `build/` | Parametric teardown: every part, spec, tolerance and source |
| [Chips](https://ruipwan.github.io/born-not-made/#electronics) | [`electronics/`](electronics/) | Laser fabrication, modular assembly and tail sensing. Includes the archived gate study. |
| Simulator | `simulator/` | Stage 3 console: dock under water, place the kit, print from G-code, push and inflate, swim. Data: `stage3.json`, `stage3_print.gcode` (from `bnm_design/stage3/physics.py`). Stage 2 kept in `simulator/old_/stage2/` |
| [Lineage](https://bornnotmade.ai/#lineage) (Archive) | [`simulator/lineage/`](simulator/lineage/) | [Fixed shell](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=hybrid6&view=form) · [Hybrid](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=hybrid6) opens on two stations building an arm and a new head in parallel. Earlier studies follow. [Two tails](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=pair2) print a folded linkage and a U-shaped motor seat in their own gel chambers. They assemble a child on one wheeled base. Forces shows the contact model, buoyancy and four suction-release tests. Three births lead to IV building arm V. In [Shared head](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=shared12) two tails dock to opposite ports of one mirrored Double Wall head. In each of four rounds the two arms assemble a child. They print and release the next head and tail, then the child takes over the left side. [Single arm](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=fold1) · [Eleven batches](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=well1) |
| Society (Simulator) | `society/` | A fixed number of tailed ones (1 to 6, default 3), each a quilted head and a tail with the DexArm, and the generations born from the tailed ones. Bodies without a tail swim out, read light, stream and crowd, and come back to tell; two robots within the talk radius talk in turns. A tailed one keeps what is told as lines; with enough lines of enough kinds the tailed one prints the next generation folded in gel and gives birth in the simple version's way, the pump filling the newborn as the arm pushes. Traits (speed, sense, light, memory, endurance) and shape are composed from what was told. The dialogue is composed locally in `society/talk.js` (no language model), after the dialogue model of Raised by many. Lineage panel, dialogue log, Film camera. `?seed=` fixes a run |
| Eating parts (Simulator) | `eating/` | The earlier Society page. Population in 3D, simplified bodies in one tank under a dense grid of small spot lights. Robots eat parts: real small electronic parts at true size (Bergsonne style tiles, motors, cells, antennas, LEDs) in thin floating collars, a fixed set scattered at the start; a 3 DOF arm in the tail picks them through the mouth and sets them into the newborn's wall during the print. The parts decide what each body can do, and the Core parts on the water limit the heads. Tails reproduce too: a tail on gel prints a new tail whole, folded flat in its head like a newborn head, and gives birth to it through the mouth; a free tail assembles a DexArm from four floating modules (a finite supply) and sets it in. Two scenes: in Scene 1 the pool holds all there is; in Scene 2 a plain pipe adds one part or arm module every 15 s (`?scene=2`). The archives stay under `society/`: earlier touch and birth version kept in `society/touch_/`, earlier 2D model in `society/old_/` |
| Academia Research | [`index.html#academia`](https://ruipwan.github.io/born-not-made/#academia) / [`academia/`](https://ruipwan.github.io/born-not-made/academia/) | Image-led reference atlas: universities, labs, artistic works, research keywords, project relevance, and PhD pathways |

Everything is static HTML and JavaScript (three.js r147 from jsDelivr). No build step.
Run locally with any static server, for example `python3 -m http.server` in this folder.

`simulator/scene_glb.txt` is the Blender scene (DexArm version, printing pose) exported as glTF and base64 encoded.
`build/data/*.json` holds the part list, physics numbers and sources used by the Build page.

## Updating Academia Research

Entries live in `academia/data.js` as the `window.ACADEMIA_REFERENCES` array. Each entry includes school, lab, researchers, a specific project, externally hosted and credited artwork image (when a reliable one is available), links to the project, research lab and doctoral programme, relevance to *Born, Not Made* / *Baby Robot*, keywords and a dated admissions note. The page is generated client-side by `academia/render.js` and embedded as the `Academia Research` tab in `index.html`. Entries with a missing/blocked image render a typographic fallback instead of a broken icon. Recheck changing admissions dates before relying on them.

### Lineage archive and electronics

Serve the root and open [Lineage](simulator/lineage/?v=hybrid6). The Shell button isolates the same dual-wall arch used in the working scene. Drag to orbit, press Escape to return. The Port camera stays still during exit. Data opens the detailed readouts. Use [Chips](electronics/) to compare modular assembly and laser fabrication.

The four rounds model I → II through IV → V. Each opens with a two-tail arm station and an independent single-tail head printer in a second row. [Both](simulator/lineage/?v=hybrid6&view=workshops) shows the two stations on the same clock. [Arm](simulator/lineage/?v=hybrid6&view=armbay) follows the folded linkage and motor seat. [Head](simulator/lineage/?v=hybrid6&view=headbay&stage=printLinkage&f=.57) follows the folded double membrane. The assistant leaves after printing its part of the arm. The builder then makes the tail alone.

A sealed lower wall is provided at each bay, spaced 2.4 m apart. The newly printed upper membrane unfolds on a carrier and transfers horizontally along the glass to the next lower wall. Both openings keep their position throughout use. The new tail carries the arm through the fixed opening. The next round starts from the joined body.

[Shell](simulator/lineage/?v=hybrid6&view=form) uses a single meridian from the rounded foot to the crown. The end rings of the clear double wall and the white tail share the same vertices. The two swept gel passages sit within the wall. The nominal bore is 2.90 mm, with 4.50 mm outer diameter and flared ends. The [layer viewer](simulator/lineage/?v=hybrid6&view=form&shell=layers&z=60) intersects the indexed meshes at 0.5 mm increments above or below the drive surface. These sections describe shape only. They leave supports, material strain, flow and the connection through the sealing surface unresolved.

The upper membrane has 32 shallow longitudinal lobes and short internal ties. Both skins end flush at each opening and meet the lower wall at the glass plane. A closed double wall extends 92 mm below the glass through a matching cutout. The bath and its floor sit lower relative to the drive surface, keeping the original nominal water depth. Only the submerged housing displaces bath water. The drive and work area stay on a raised glass track. The [water section](simulator/lineage/?v=hybrid6&view=form&shell=water) compares the 30 mm freeboard with a 3 mm crest allowance. [Raise the water by 30 mm](simulator/lineage/?v=hybrid6&view=form&shell=water&rise=30) to reach the sill in the diagnostic. This does not change the operating cycle. The support gel is assumed to be locally confined. The section cannot predict splashing, leaks, gel loss, stress or the strength of the deck and its seals.

In [Gene](simulator/lineage/?v=hybrid6&stage=scan), one dimension survives the loss of the digital file. The wrist measures the longitudinal distance between paired fiducials and the centres of the contact pads on its own tail. Detection uses the geometry swept by an ideal optical line. **Erase file** replays the scan. **Block reader** halts a cycle without a measurement.

The first sample bends by 3°. Below the 10° cutoff the fixture moves the origin from 22.52 to 2.55 mm before exposing an identical pattern on fresh film. This is a directed change to placement. **Copy unchanged** followed by **Test position** demonstrates a failed handoff. The relocated sample bends by 45° and [generation II](simulator/lineage/?v=hybrid6&gen=II&stage=scan&erase=1) reads 2.55 mm from its body. The sequence is deterministic for timeline scrubbing. The two sites, bending model and threshold are design assumptions.

Append `&stage=KEY`, `&gen=II`, `&f=.5` or `&pause=1` to the hybrid URL.

| Stage | Operation |
| --- | --- |
| `stack`, `smt`, `power` | Supplier view. Inspect four copper layers, the final inductor placement and an illustrative 5 V to 3.3 V buck converter. Reflow and inspection happen off screen. |
| `core`, `reader`, `carrier`, `boot` | One wrist places two supplied boards. Each socket has four shared and two local contacts. Try `&bench=pins` or `&bench=wide` during placement. |
| `printLinkage`, `setLinkage` | The arm prints alongside the head. [Unfold and transfer](simulator/lineage/?v=hybrid6&stage=setLinkage&f=.1) the upper wall while the linkage sets. |
| `exit` | The assembled linkage leaves the front station. Use `&view=port` for the opening. |
| `probe`, `scan`, `mutate` | Bend the parent's sample, read back the strip and register the next film. |
| `laser`, `flex`, `bond` | Pattern a carbon sensor, isolate copper on a separate flexible board and join their pads. The external bench operates dry. |
| `tail_print`, `drivein`, `push` | [Print the tail](simulator/lineage/?v=hybrid6&stage=tail_print), [fit the arm](simulator/lineage/?v=hybrid6&stage=drivein) and [dock to the waiting head](simulator/lineage/?v=hybrid6&stage=push). |
| `verify`, `flood` | Check the child sample and pass control. A 10° local turn is the chosen cutoff. |

Choose `fault=leak` or `fault=shim` on a placement. The leak prevents pickup. A 0.55 mm short stroke makes pin contact but leaves the catches open. Retry returns to a supported pose. The lift check compares ideal suction at 12 mm effective diameter and 22 kPa pressure difference against twice the assumed weight of each module (6.2 g and 5.8 g). Test stiff edge pauses the handoff at 3° of local turn. Restore flexure repeats the test at 45°. These are model outputs.

The installation supplies the sealed lower walls, stock, modules, motors and dry bench. The head printer models a toolpath, a prescribed unfolding motion and a guided transfer over glass. Actuation of the carrier, inflation pressure, release and bonding to the base are assumptions. Transfer to the tail, the data link and power-up are assumed. The board is a layout study with an ideal continuous-conduction example. Manufacturing files, electrical and thermal validation, gel retention at an open port, joint calibration, load and hydrodynamic checks, sealing and film fatigue remain open. The motion trace is for inspection only. The simulation runs on a compressed timeline.

Older hybrid links open the fixed version. The previous moving-gate experiment remains at `?v=hybrid2&legacy=1`. Film Studies retains its separate camera score and source model.

Run `node --test simulator/lineage/*.test.mjs electronics/study.test.mjs` from the site root with Node 22 or later.
