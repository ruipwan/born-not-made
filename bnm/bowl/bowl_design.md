# Born, Not Made: the bowl head, a design study with numbers

20 December 2026. Scripts: `bowl.py` (geometry, arm, hydrostatics), `analyze.py` (every calculation, writes `bowl_design.json`), `figures.py` (the eight figures). Run `python3 analyze.py` and then `python3 figures.py`; together they take about 20 seconds. The repo was only read.

## In short

The direction holds. A fore and aft symmetric bowl whose two ends are the same opening, the docking opening of the tail, passes every test I could compute, and it beats both alternatives. Three things came out differently from what was expected and are worth knowing first.

1. **The newborn has to leave soft and early, at about 18 percent of its air.** Only the keel band and the middle third of the floor are filled. In that state it is a raft 441 x 190 mm that still bends over the sill, passes the port with 16.6 mm a side, and floats level outside. At 25 percent it is already 7.6 mm too wide a side for the sill; the limit is 21 percent. A rigid body of the same weight would put its whole 24.8 N on the sill and need 9.7 N of push, twice the payload of the arm. So "leaves partly inflated and grows outside" is what the numbers require.
2. **The low sill is what makes the birth work.** The sill of a docking face stands 105 mm high, 5.3 mm over the gel with the print in. The old lip stands 43 mm over it. Pushed from the stern the raft needs at most 3.8 N (payload 4.9 N, margin 1.3); over the old lip the same body needs 6.7 N (margin 0.7). Using the docking face as the mouth is where the gain comes from.
3. **One arm cannot print this newborn alone.** The folded pack is 174.5 mm long and the far corners lie 37 mm past the reach of one arm. Two arms, each printing its half of a pack in the middle, reach with 26 mm to spare and halve the print time (15.9 h to 7.9 h). A single tail can still do it by printing from each port in turn.

One caveat on the form. I could not see the pink drawing, only its description. I read it as: the line runs down the docking seam, which leans back as the white plane does, then under the head, then up again past the mouth. That gives port planes that lean out, the top further out than the sill. This is the opposite lean to the present mouth (28 degrees in). Please confirm the lean direction; the table in section 2 gives the numbers for both.

## 1. What was read from the page

From `simulator/doublewall/quilt.json` and `index.html`. Frame of the page: x toward the mouth, y to port, z up, meters, z = 0 on the inner floor, docking plane at x = 32 mm.

| Quantity | Value |
|---|---|
| Water level | 80.5 mm over the inner floor; tank floor at minus 15 mm, so 95.5 mm of water (the "96 mm") |
| Gel level | 80.5 mm without the print, 99.7 mm with it |
| Walls at the docking plane | 105 mm high, 24.5 mm over the water; rising floor 80 mm long |
| Docking opening (the ring in the tail face) | 308 mm wide, sill 223 mm wide at 105 mm, top at 330 mm, so 225 mm high; perimeter 958 mm |
| Old mouth | 227 x 207 mm, leaning in 28 degrees, lip at x 443, z 143 mm |
| Old head | 411 mm long, 308 mm wide inside, top at 330 mm inside, keel 12 mm under the floor |
| Arm base | 147 mm behind the docking plane, 5 mm over the floor; shoulder 22 mm forward and 127 mm up; links 150.4 and 150.8 mm; stem 55 to 90 mm |
| Arm ranges and payload | yaw 110, J1 0 to 110, J2 0 to 85 degrees (as in `pentest.py`); 500 g, 4.9 N |
| Folded pack | 149 x 194 x 79 mm, 18 layers of 4.4 mm |
| Old newborn | 0.408 m2 of face, 1.57 kg of silicone, 4.27 L of air, 0.41 L of gel in the gaps, kit 26 g |
| Quilt | Dragon Skin 30, 6.31 kPa, lip circuit 9 kPa, about 15 mm thick |
| White plane | x = minus 20 mm minus 0.25 z in the frame of the tail: leans back 14 degrees |

From this I computed the tool tip map of the arm (figure 4): the tip reaches from 120 to 400 mm from the base axis, and at the middle of the bowl from the floor up to 164 mm.

## 2. The bowl

Frame of the bowl: origin at the middle, on the inner floor, x fore and aft. All of it is in `bowl_design.json` under `bowl`, with the formulas.

| Parameter | Value | Why |
|---|---|---|
| Sill to sill | 411 mm | the present head length; gives two arms 100 mm of overlap |
| Sill height | 105 mm | the wall of the tail; the lowest that keeps the gel in (5.3 mm over it) |
| Rising floor at each end | a half cosine 100 mm long, level at the floor and level again on the sill | a smooth hump costs 3.8 N of push; the upright wall of the page 4.2 N |
| Flat floor | 211 mm | the pack (174.5 mm) lies on it |
| Port outline | the docking ring of the tail, unchanged | one opening for docking and birth |
| Port slant | leans out 14 degrees (k = 0.25): top 56 mm further out than the sill | parallel to the white plane; reading of the pink line |
| Inner width | 308 mm, outside 338 mm | the tail; a wider cast no longer fits the 340 mm of the H2S |
| Roof | 330 mm inside at the ports, a crown of 12 mm at the middle; 371.5 mm outside over the keel | one calm arch between the two hoods |
| Length at the roof | 553.5 mm outside | sill to sill plus the two hoods |
| Wall | 15 mm inflated; keel 14.5 mm under the floor | as the page |
| Face area, mass | 0.515 m2; 1.98 kg of silicone; 2.25 kg free, 2.52 kg at the exit with the gel in its gaps | 26 percent more face than the old head |

**What changes on the tail:** only the face. It is cut on a plane leaning back 14 degrees through the top of its front wall, so its top edge moves 56 mm back. The outline seen along x, the front wall, the nine magnets (same y and z) and the nipple stay. The folded arm stays behind the leaning face: its low end by 43 mm, the elbow center by 62 mm (the link is about 25 mm thick there). A tail prepared this way docks to either port, turned half a turn for the second one.

**The slant, both directions:**

| Port plane | Face area | Newborn | Roof length inside | Pack | Top of the tail face | Elbow behind the face | Print, one arm |
|---|---|---|---|---|---|---|---|
| leans in 28 degrees (old mouth) | 0.359 m2 | 1.58 kg | 172 mm | 170 x 190 x 79 | 119 mm forward | 199 mm | 11.1 h |
| upright | 0.466 m2 | 2.04 kg | 411 mm | 170 x 190 x 79 | 0 | 106 mm | 14.4 h |
| **leans out 14 degrees** | 0.515 m2 | 2.25 kg | 523 mm | 174.5 x 190 x 79 | 56 mm back | 62 mm | 15.9 h |
| leans out 22 degrees | 0.544 m2 | 2.38 kg | 591 mm | 197 x 190 x 79 | 90 mm back | 36 mm | 16.8 h |
| leans out 34 degrees (to the arm tower) | 0.599 m2 | 2.62 kg | 715 mm | 238 x 190 x 79 | 152 mm back | minus 12 mm | 18.5 h |

Leaning in makes the lightest newborn but leaves only 172 mm of roof and makes the tail 119 mm longer on top (it is already longer than the printer). Leaning out further than about 20 degrees lets the folded arm stand outside its own tail and makes the pack longer than the flat floor. Fourteen degrees is the calm middle and matches the white plane already on the page. An upright port is 10 percent cheaper in silicone and is the fallback if the hood is not wanted.

Figure 1 shows the three views; figure 8 shows the pink line over the old outline and over the bowl.

## 3. The exit

### Fold and pack

Laid flat (roof pressed onto the floor, creased along the widest line), Z folded 3 across so the floor third lies at the bottom, then the two ends folded over the middle third. Both ports and both valves end up on top in the middle, and either end can leave first. Flat 523.5 x 569 mm, pack **174.5 x 190 x 79 mm**, 18 layers, 17 mm to each lobe wall and 17 mm of gel over it.

One arm reaches every layer of a pack only between 186 and 396 mm from its base. With the pack starting where the hump leaves the floor, its far corners lie at 433 mm: **37 mm short**; the longest pack one arm can print there is 136.5 mm. With two arms and the pack in the middle each arm prints its half, farthest point 370 mm, 26 mm to spare.

### Inflation zones and the passage through the port

The wall fills in six zones, in this order. A zone that has filled is at pressure and keeps its form.

| Zone | Air | Cumulative | State of the body after it | Size (L x W x H) |
|---|---|---|---|---|
| none | 0 | 0 | pack | 174.5 x 190 x 79 mm |
| keel band (spine) | 0.32 L | 6 percent | a strip on a stiff keel, the ends unfolded | 441 x 190 x 151 |
| floor third | 0.66 L | **18 percent** | **raft**, walls and roof folded on top | 441 x 190 x 142 |
| lower walls (bilge) | 1.11 L | 39 percent | dish: an open bowl, a boat | 441 x 338 x 163 |
| port rims (hoops) | 0.42 L | 47 percent | the ports stand: it can dock | 554 x 338 x 360 |
| upper walls | 1.17 L | 68 percent | | 554 x 338 x 360 |
| roof | 1.71 L | 100 percent | closed: it can hold gel and a print | 554 x 338 x 372 |

Total air 5.39 L. The port is 223 mm wide at the sill, 308 mm wide from 35 mm above it, 225 mm high.

| Air fraction | Section in the port | Clear a side | Clear above | Passes |
|---|---|---|---|---|
| 0 | 190 x 79 mm | 16.6 mm | 146 mm | yes, but it sinks (minus 1.6 N) |
| 6 percent | 190 x 46 | 16.6 | 179 | yes; floats awash (1.6 N of reserve) |
| **18 percent** | 190 x 37 | **16.6** | 188 | **yes; floats level, 8.1 N of reserve** |
| 25 percent | 238 x 78 | minus 7.6 | 147 | no |
| 50, 75, 100 percent | 338 x 360 and more | minus 169 | minus 135 and more | no |

**Exit fraction: 18 percent** (keel band and floor third). The largest fraction that still passes with 5 mm a side is 21 percent. Sizes between two stages are interpolated; only the stages are designed states.

### The crossing of the sill

The filled floor and keel carry a push of 23 N along the body, but they wrinkle at 0.12 N m, a twentieth of the 1.36 N m a rigid board balanced on the sill would need. So the raft lies over the sill like a heavy cloth and bridges about 65 mm. I modeled it as a strip without bending stiffness moved along its path: afloat in the gel (draft 30 mm), up the hump, over the sill, down the rolled edge, afloat in the water. It carries its weight where no liquid does (56 N per meter), rubs on the wall at friction 0.3, and drags 25 Pa of gel on its wetted underside. Figure 3 shows the curves.

| Case | Largest push at the stern | Margin on 4.9 N |
|---|---|---|
| **Bowl, sill 105 mm, smooth hump, friction 0.3** | **3.75 N** | **1.31** |
| the same, friction 0.1 (gel film as a lubricant) | 3.09 N | 1.59 |
| the same, friction 0.5 | 4.46 N | 1.10 |
| the same, gel yield stress 9 Pa instead of 25 | 2.14 N | 2.29 |
| sill 105 mm, upright wall of the page | 4.17 N | 1.18 |
| sill 115 mm | 4.24 N | 1.16 |
| sill 125 mm | 4.91 N | 1.00 |
| old lip, 143 mm, ramp of 51 degrees | 6.69 N | 0.73 |
| rigid body (upper bound) | 9.67 N | 0.51 |

Three consequences.

- **Push, do not pull, at the start.** Drawn by the bow the whole body is in tension and the rope friction over the crest multiplies the gel drag behind it: 7.6 N. Pushed from the stern it is 3.75 N.
- **The gel head helps but does not deliver.** The gel stands 19 mm over the water, which is worth 1.07 N of drive once the bow hangs outside. That is not enough by itself; the body runs out alone only for its last 8 percent. Topping the gel up to the sill first changes nothing (3.74 N).
- **Most of the force is gel drag.** That number rests on the 25 Pa the page assumes; with the 9 Pa of the cited 0.2 percent Carbopol the margin is 2.3.

**Where the arm pushes, and how far.** At push height (12 mm under the gel surface) the tip of arm A moves between x = minus 158.5 and plus 43.5 mm. The unfolded raft lies from sill to sill with its stern on the hump of port A, nearer than the tip can come. So: first the cup on the valve boss 62 mm ahead of the stern, stroke 202 mm; then let go, come back and push the stern itself, stroke 62 mm. Total **264 mm**, after which 264 mm of the body is outside and 177 mm still inside, with 1.55 N of push left to give.

**The last 177 mm.** With two tails, the second tail has let go of its port and waits outside (figure 2). Its cup takes the bow and draws the rest while it backs away: at most 3.3 N, margin 1.5. It is then already beside the newborn, which is the start of the accompaniment. With one tail only, the parent backs away 197 mm on the wheels of the tail, as the page already does for 68 mm.

### The sill, the water and the trim of the parent

- At rest the sill stands 24.5 mm over the water and 5.3 mm over the gel.
- Load on the sill: 6.1 N while pushed, 10.7 N while the second arm draws the rest. As a column of quilt cells (pressure times cell section, the way the page sizes the keel) the end wall carries 21.1 N at 6.3 kPa and 30.1 N at 9 kPa. With the load doubled that is 101 percent at 6.3 kPa and 71 percent at 9 kPa: **the two end walls should be on the 9 kPa circuit**, as the lip is now.
- The parent does not float. The head rests on the tank floor with 11.2 N and the tail with 15.4 N. The sill load makes a tipping moment of 1.07 N m about the front end of the flat keel, against 9.05 N m of holding moment with the tail docked (1.18 N m for a head alone). So the trim change is zero and the sill stays 24.5 mm over the water. If the parent did float, the same load would trim it 1.2 degrees and dip the sill 6.6 mm, still above the water.

## 4. Two arms

With a tail at each port the arm bases stand at x = minus 352.5 and plus 352.5 mm, 705 mm apart. Each tip reaches 253 mm past its own sill.

- **Overlap zone** (both tips): in the middle of the bowl, 100 mm long from the floor up to 60 mm, 92 mm long at 80 mm, 84 at 100 mm, 68 at 120 mm, nothing above 164 mm; about 300 mm wide (wall to wall); 2.8 L.
- **At rest** the folded arms are 511 mm apart.
- **Collision:** the two heads (30 mm deep, 40 mm wide) can meet inside a zone 77.5 mm each side of the middle. Rule: only one head inside that zone at a time, or the two on opposite sides of the centerline. A hand over is one head holding still while the other comes to it.

| Sill to sill | 330 | 350 | 370 | 390 | **411** | 430 | 450 | 470 | 490 | 510 mm |
|---|---|---|---|---|---|---|---|---|---|---|
| Overlap on the centerline | 180 | 156 | 140 | 116 | **100** | 76 | 60 | 36 | 20 | 0 mm |

An overlap that takes a tile set or a small board (80 mm) needs 426 mm or less. No contact is possible at all only from 566 mm, where there is also no overlap. The present 411 mm is right: 100 mm of overlap and a flat floor long enough for the pack. I would not change the length.

**Which tasks need two arms (Occam):**

| Task | Arms | Reason |
|---|---|---|
| Placing component tiles on a board | 1 | The board lies on the flat floor, which takes the press. The gel alone would not: 25 Pa on both faces of a 60 x 80 mm board holds 0.24 N. |
| Holding a flexible board | 1 | Lay it flat and print the pocket over it, as the kit tiles are done now. Two arms only if it must be bent into a curved pocket. |
| Motor into a printed link against a snap fit | 2 | The bowl is soft and the gel yields. The only two hard things in the bowl are the two tool heads, so the snap force has to close between them. The snap must close under about 3 N (margin 1.5), or be a slide and turn lock. A motor of 280 to 400 g is inside the payload. |
| Joining two arm links | 2 | Each link must be held in position and direction while the joint closes; one cup holds one body. |
| Lifting a finished arm into a new tail shell | not by lifting | A DexArm weighs 23.5 N; two arms lift 9.8 N. Sliding it costs 7.1 N at friction 0.3 (inside two arms, margin 1.4), but the 105 mm front wall of the tail is in the way, and the arm base of a tail docked opposite lies 305 mm past the reach. Build the new arm link by link, each piece under 400 g. Its last move into the shell is an open point. |
| Printing the next head | 2, or 1 from both ports in turn | See section 3. |
| Birth | 1 with the parent backing away, or 2 with a hand over | See section 3. |

So two arms are truly needed for anything that closes a force (snap fits, joints) and for printing this newborn in one docking. They are not needed for placing or holding.

Open from the page and not changed by the bowl: near its base the arm holds the tool tip at most 63 mm high, under the 105 mm walls at the docking plane. Figure 1 shows it: the reach of each tip is cut in two by the hump.

## 5. Growth outside

From 18 percent to full the body takes 4.40 L more air (4.68 L of free air at 6.3 kPa, 28 J of work). Figure 6.

| Stage | Air | L x W x H | Floats as | Draft | Encloses |
|---|---|---|---|---|---|
| raft (birth) | 18 percent, 1.0 L | 441 x 190 x 142 mm | raft, deck 10 mm over the water | 30 mm | 3 L |
| dish | 39 percent, 2.1 L | 441 x 338 x 163 | boat, dry inside | 50 mm | 11 L |
| hoops | 47 percent, 2.5 L | 554 x 338 x 360 | boat | 50 mm | 40 L |
| upper walls | 68 percent, 3.7 L | 554 x 338 x 360 | boat | 50 mm | 40 L |
| closed | 100 percent, 5.4 L | 554 x 338 x 372 | boat | 50 mm | 40 L |

The displaced volume does not grow: it equals the weight, 2.52 L at birth and 2.25 L once the gel in the gaps has washed out. What grows is the body above the water. Free, the bowl floats with its inner floor 36 mm under the water surface, its keel 45 mm clear of the tank floor and its sills 69 mm over the water. It floats level because it is symmetric fore and aft; no trim ballast is needed.

**Pump.** One diaphragm pump of 0.3, 0.5 or 1 L/min would fill the rest in 15.6, 9.4 or 4.7 minutes if it ran without stopping. The mp6 of the page (12 mL a minute) would take 6.5 hours. So with a diaphragm pump the physics sets no pace; the pace can come from a rule.

**Rule, tied to learning.** The body holds as much air as the memory holds experience:

air fraction = 0.18 + 0.82 x episodes stored / episodes the memory can hold

An episode is one stored record of something the newborn's own model did not predict. With 1000 episodes to a full memory (assumed), each episode is worth 4.7 mL of air, 0.56 s of a 0.5 L/min pump; the rest of the time the pump drives the jet. The zones fill in the fixed order, so the meaning is built in: at 39 percent it is a boat, at 47 percent it can dock, at 100 percent it can carry gel and give birth. Near the parent more is new per minute, so it grows faster in company and slower alone, without a second rule. With assumed rates of 3 episodes a minute with the parent and 0.75 alone: closed after 5.6 hours in company, 22 hours alone, 7.3 hours if it goes off alone a third of each hour.

## 6. Variation between newborns that still dock

**Fixed:** the two ports (ring outline, sill 105 mm, slant, cuff with nine steel disks, valve block), the floor datum, and the keel depth (the tank floor is 15 mm under the floor of a docked body).

**Free:** sill to sill 351 to 431 mm (at 431 two arms still overlap 76 mm; under about 350 the pack leaves the flat floor), inner half width of the belly 154 to 178 mm, crown 0 to 60 mm, the widest section up to 50 mm fore or aft, the quilt pattern, and local windows, membranes and bumps.

**Rule from sensors to form:**

1. One tile per sensor on top of the four of the kit; the floor grows 10 mm per tile: sill to sill = 351 mm + 10 mm x tiles, at most 431 mm.
2. Each camera raises the crown 18 mm; a light sensor takes it back 12 mm to a flat top window.
3. Each microphone widens the belly 6 mm a side, each flow sensor 4 mm.
4. The widest section moves 25 mm toward the end with more sensors, at most 50 mm.
5. Each sensor leaves its mark where it sits: camera a flat clear window 30 mm across on the flank, microphone a thin membrane 20 mm across, flow sensor a nose bump 40 mm across and 12 mm proud under a sill, light sensor a flat window 24 mm across on top.

| Newborn | Sensors | Sill to sill | Width | Height | Crown | Widest at | Mass | Draft | Pack |
|---|---|---|---|---|---|---|---|---|---|
| Watcher | 2 cameras fore | 411 mm | 338 | 408 | 48 | 0 | 2.35 kg | 52 mm | 174 x 200 x 79 |
| Listener | 2 microphones amidships, 1 fore | 421 | 374 | 372 | 12 | plus 25 | 2.38 | 49 | 178 x 200 x 79 |
| Feeler | 2 flow fore, 1 aft | 421 | 362 | 372 | 12 | plus 25 | 2.36 | 49 | 178 x 196 x 79 |
| Sun seeker | light on top, microphone aft | 411 | 350 | 360 | 0 | minus 25 | 2.26 | 50 | 174 x 190 x 79 |
| Generalist | one of each | 431 | 358 | 378 | 18 | plus 50 | 2.42 | 49 | 181 x 197 x 79 |

All five keep the sills 66 to 70 mm over the water, trim under half a degree, and dock. Figure 7 draws them at one scale.

Honest note: the sensors weigh grams against a body of 2.3 kg, so they do not force the form through weight or buoyancy. The rule is a convention that makes the sensing readable in the form. What is physics is the fixed list. Two of the five packs are 200 mm wide, which leaves only 12 mm to each lobe wall; a belly wider than about 172 mm inside needs a lobe a little wider than 224 mm.

## 7. The alternatives

Figure 5.

| | A. Bowl with two identical ports | a. Open top bowl, out over the rim | b. Present head, front mouth, plus a second docking face |
|---|---|---|---|
| Can the newborn get out | raft through the port, 16.6 mm a side; climb of 5.3 mm; push 3.75 N, margin 1.3 | no limit on width, but lifting over the rim is 24.7 N, five times the payload; floating it over needs 2.5 L more gel (the tail stores 1.0 L) | flat raft is 14 mm too wide a side at the lip (cupped: 3.5 mm clear); climb of 43 mm; push 6.7 N, margin 0.7 |
| Does water stay out | two sills, 24.5 mm over the water; each port is sealed by a tail or open above its sill | a lowered sector lets the gel (19 mm over the water) run out and brings a set part down again, against the standing rule | three sills to keep over the water |
| Parts and actions | 2 openings of 1 kind, 1.92 m of rim, 18 steel disks; birth in 3 actions | 1 opening, 1.44 m of rim; the tail seals on the sill only | 3 openings of 2 kinds, 2.65 m of rim; birth in 4 actions |
| Two arms | yes, 100 mm of overlap | yes, and open from above | only with the second tail on a flank, at a right angle |
| One calm form | the same from both ends | a dish; arms and gel bare under the lamp | a T, not symmetric; the flank port cuts the arch of the quilt |

The open top bowl is the simplest object and costs 43 percent of the face. It fails on the exit (the lift), on the gel (it dries and gathers dust) and on the structure (walls as cantilevers instead of arches). It does not vanish, though: **it is the recommended bowl at 39 percent of its growth.** The newborn is an open bowl in its youth and closes its roof as it matures.

## Recommendation

Build the head as a **fore and aft symmetric quilted bowl, sill to sill 411 mm, with two identical ports that are the docking opening of the tail, sills 105 mm over the floor, the port planes leaning out 14 degrees, the rising floors as smooth humps 100 mm long.** A port with a tail on it is sealed; a port without one is the mouth.

Birth: fill the keel band and the floor third (**18 percent**), push the raft over the sill with arm A in two strokes (at most 3.75 N), let the second tail draw the last 177 mm or let the parent back away 197 mm, then let the body grow outside by the memory rule: boat at 39 percent, able to dock at 47 percent, closed at 100 percent. Put the two end walls on the 9 kPa circuit. Print the pack in the middle with two arms, or from each port in turn with one.

**Numbers for the simulator** are under `simulator` in `bowl_design.json`: frame, water and gel levels, both arm bases, the port (sill, slant, top, normal), pack position and size for one and two arms, the birth order with tip positions and strokes, the path the underside of the raft follows over the sill (`_path`), the force curves (`_cross_curve`), the free float state, the growth stages, and the reach map of the tool tip (`reach_rz`). The bowl itself is under `bowl`, with formulas, the ring outline and sampled profiles.

## What is assumed, computed, and needs a bench test

**Assumed**
- The cell depths by zone (10 to 14.8 mm) and a keel band of two 20 mm tubes; the total air follows the page (10.5 L per m2 of face).
- The zones fill one after another; a zone not yet filled lies limp and folded on the filled part.
- Friction 0.3; the gel as a liquid of density 1000 with 25 Pa of drag on the wetted underside.
- The raft as a strip of even weight and no bending stiffness on a fixed path. Its turned up ends, its wrinkles and the gel it drags along are not modeled.
- The arm joint ranges as in `pentest.py`, taken as independent; stem 55 to 90 mm.
- Silicone mass, gel film and gel in the gaps scale with the face area from the page.
- Sensor masses and feature sizes; pump flow; 1000 episodes to a full memory; the episode rates.
- The reading of the pink line (the lean direction of the ports).

**Computed**
- Bowl geometry, face area, mass, center of mass, pack size.
- Port clearances at every stage and fraction.
- Force and sill load over the crossing, with a rigid body as the upper bound.
- The reach map and the overlap of two arms for ten bowl lengths.
- Draft, trim and sill height of the free bowl; the parent on the floor under the sill load.
- Growth volumes and times; the five varied newborns.

**Needs a bench test**
1. A quilted floor panel 441 x 190 mm with its keel at 6.3 kPa: can it be pushed from its end through the gel and up the hump without folding sideways?
2. The same panel over a 105 mm quilted sill out of Carbopol into water: the force in newtons and the true friction. The margin of 1.3 rests on two estimates (friction and gel yield stress).
3. Do the limp walls and roof stay on the raft through the port (16.6 mm a side)?
4. Unfolding outside in water, zone by zone, without one zone trapping a fold of the next.
5. The port cuff leaning 14 degrees on the magnets of a leaning tail face: seat, seal and tilt release.
6. Two arms in one bowl: the overlap zone as computed, the hand over of a tile set, a snap fit closed between two cups under 3 N; the hold of the cup against a 3.3 N pull along the raft.
7. Two halves of one pack printed by two arms (or from two dockings): does the seam bond?
8. A diaphragm pump that feeds air in metered doses and drives the jet between doses.

**Not solved here**
- One arm alone cannot print the pack in one docking (37 mm short).
- The finished arm into a new tail shell.
- The tool tip crossing the 105 mm walls near the arm base (open on the page already).

## Files

| File | What |
|---|---|
| `bowl_design.md` | this report |
| `bowl_design.json` | every number, the formulas, the simulator block |
| `bowl.py`, `analyze.py`, `figures.py` | the scripts |
| `fig1_bowl_views.png` | side, plan and end views with both tails, waterline, gel, reach of both arms |
| `fig2_exit_sequence.png` | the exit in four frames |
| `fig3_port_passage_and_force.png` | body section in the port by air fraction; force over the crossing; largest push by case |
| `fig4_two_arm_reach.png` | the two reach envelopes and the overlap against bowl length |
| `fig5_alternatives.png` | the three alternatives |
| `fig6_growth.png` | the growth stages, the time course, the size by stage |
| `fig7_five_newborns.png` | the five varied newborns at one scale |
| `fig8_pink_curve.png` | the pink U over the old outline, and the bowl on the same tail |
