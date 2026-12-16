# Lineage

[Full cycle](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=copies1) · [Assemble arm II](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=copies1&gen=I&stage=pickM1&f=.32) · [See the two arms](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=copies1&gen=I&stage=leave&f=.97&pause=1) · [Watch II build III](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=copies1&gen=II&stage=placeM4&f=.5) · [All four robots](https://ruipwan.github.io/born-not-made/simulator/lineage/?v=copies1&gen=IV&stage=cure&f=.8&pause=1)

The parent uses its own arm to print a folded head in the gel held by its lower lobe. The nozzle inflates the keel and pushes the rim through the mouth. A folding crank finishes the stroke. The same arm prints and releases a second piece, the new tail.

The parent briefly uncouples its head and assembles a separate arm on the glass. The child tests its wrist, folds and drives its own base into the new tail. After the ballast transfer, the original tail goes back to the parent's head. The new tail turns to meet the printed head. Generation II repeats the process for III, then III builds IV. IV starts another print before the sequence loops.

## Controls

Choose a generation with I, II, III or IV. Arm copy jumps to the first pickup. In IV it shows how III assembled IV. Drag within the timeline or use the arrow keys. Auto follows the camera framing of the reference simulations. Plan shows the entire tank and its inventory. Close views hide unused foreground parts. The Tools and assembly views reveal the mechanism through the original clear skin. Text toggles annotations. A link can specify `gen`, `stage`, stage fraction `f`, `view` and `pause=1`. A numeric `t` in playback seconds takes precedence.

## Model

- [Transparent](../transparent/) supplies the clear link treatment and the white-to-clear transition on the tail.
- [Double Wall](../doublewall/) supplies the [eight link meshes](../doublewall/arm.json), [recorded head cycle](../doublewall/quilt.json), two skins, open mouth, cuff, combination tool and [schematic head print](../doublewall/quilt_print.gcode).
- [Tail Copy](../tailcopy/) supplies the [folded tail, motion and parts](../tailcopy/tailcopy.json) and [schematic tail print](../tailcopy/tailcopy_print.gcode). The last inflation frames settle onto the Double Wall outline. No separate support, pickup tray, external arm or pusher is present.
- [relay.mjs](relay.mjs) combines the two recorded sequences. It replaces the original return to the old head with two separate docking paths. The glass floor is 15 mm below the reference plane. Each station is 1.5 m beyond the last. The waterline follows the head cycle.
- [pickup.mjs](pickup.mjs) solves the approach height, keeps the contact pad bound to the moving cup, smooths missing drive intervals and adjusts the path for loose components and the complete wrist. Each generation owns eight link nodes, motors, a battery and a combination tool. The transforms persist from loose parts to full assembly and throughout subsequent cycles.

| Pickup | Assembly | Link meshes |
| --- | --- | --- |
| M1 | Base with motors and drive | B_Fix, B_Rot |
| P | Power pack | Mount on M1 |
| M2 | Upper arm | In_1, Out_1, Join |
| M3 | Forearm | In_2, Out_2 |
| M4 | Wrist with cup, nozzle and crank | EE |

## Scope and verification

This kinematic simulation assumes one prepared set of mechanical and electrical modules per child, a supply of gel and silicone, and sufficient energy. The printed parts are soft shells. Motors, cells and electronics come from the inventory. The source records base, shoulder and elbow angles. The fourth axis is tool rotation, illustrated during commissioning and kept aligned with the pad during pickup. The timing of positioning and the two independent return paths is estimated.

The model assumes the loose parts remain in their pickup poses on glass, including the wrist resting on its tip. Grip, traction, balance, sealing, fluid behaviour and connector engagement need physical tests. The two reference estimates for the initial push are 5.25 N and 5.66 N against a rating of about 4.9 N. The original wall and tile clearance issues remain visible under Checks. The G-code files describe print envelopes and omit the detailed pleats. They are unsuitable for machine control.

Serve the repository root over HTTP. Run `node --test tests/lineage.test.mjs` to check the recorded head sequence, all five pickups, between-frame contact, ground clearance, base and pack placement, head and tail ownership at each docking, tank bounds and reverse seeks.
