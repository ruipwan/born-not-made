# Born, Not Made: sources for the whole process tab

Chips, arms, shells, birth, parenting. Research compiled 20 Dec 2026 for the simulator tab that runs the whole chain as hard science fiction.

## How to read this file

Every source below was opened during this session (the PDF downloaded and read, or the page fetched). Page numbers are PDF page numbers unless a printed page is named. A source marked **UNVERIFIED** could not be opened, or the specific number could not be found in the opened text. Numbers are taken from the source itself. Where a number is my own arithmetic it is labeled **COMPUTED**, and where it is a working assumption it is labeled **ASSUMED**.

Two corrections to the brief, found while reading the primary sources:

1. Muth et al. 2014 (embedded 3D printing in Ecoflex) printed a **carbon grease** ink, not liquid metal. Liquid gallium indium appears only as an alternative channel fill in the matching patent. See A2.
2. The DexArm's 0.05 mm figure is **repeatability**. Rotrics separately states 0.1 mm (100 micron) **precision**. See A5 and B.

---

## A. Making the electronics

### A1. MIT Center for Bits and Atoms: discretely assembled electronics

**A1.1 Popescu, Mahale, Gershenfeld, "Digital materials for digital printing", 2006.** IS&T Digital Fabrication conference (NIP22). PDF: https://cba.mit.edu/docs/papers/06.09.digital_materials.pdf
The origin of the "digital material" idea. A digital material is a discrete set of components joined in discrete relative positions. Because the joints constrain position, local placement errors do not pile up into the global shape (abstract, p1). Fig. 2 shows GIK press-fit structures at meter, centimeter, millimeter (celluloid) and micrometer (Kapton) scales (p1).

**A1.2 Langford, "Electronic Digital Materials", MS thesis, MIT Media Arts and Sciences, Aug 2014.** https://cba.mit.edu/docs/theses/14.08.Langford.pdf
- Part types (abstract, p3). Conducting and insulating parts alone make electrical networks. A third, resistive part type is enough for "any passive electronic component", including antennas and matching networks. With four semiconducting part types, the thesis suggests diodes and transistors could be assembled.
- Lattice pitch is 0.05 in (1.27 mm), chosen to match SOIC lead spacing (p28). A smaller variant has 0.020 in features.
- One loop of an assembled inductor is about 3 nH at P = 1.27 mm (p48).
- Parts were made from 254 µm garolite and brass. Punching 5 mm × 2 mm parts out of 254 µm garolite takes about 1 kN (p33).
- Silicon parts were diced from standard 500 µm wafers. Every part fractured brittlely when slots were cut by one method (pp36 to 39).
- Active devices (section 5.1, pp61 to 65): a Schottky diode was attempted by press fit, with one success and one failed insertion (Fig. 5-3). The MOSFET is a schematic only (Fig. 5-2). **The transistor was never assembled.** That gap is the honest edge of the real work.

**A1.3 Langford, Ghassaei, Gershenfeld, "Automated assembly of electronic digital materials", Proc. ASME MSEC 2016, paper MSEC2016-8627.** https://cba.mit.edu/docs/papers/16.07.msec.stapler.pdf
- Parts are slotted GIK pieces joined by **press fit**. Insertion force is tuned to balance ease of insertion against joint strength (p3). Insulator is garolite (FR4 class). Conductor is brass, with tin-plated phosphor bronze proposed as the ideal (p3).
- Lattice pitch is 1.27 mm (SOIC pitch) (p3). A hand-assembled LED blinker circuit is shown (Fig. 2). An assembled LC resonator works at 58 MHz with Q = 4.5 (p3, Fig. 3).
- The "stapler assembler" (pp4 to 5) has a 4-axis gantry (X, Y, Z, rotation C) carrying two toolheads. Parts are stored in a removable magazine of up to 100 parts, so there is no trip to a part supply between placements. The gantry has 5 µm microstep resolution, a 50 mm/s maximum speed, 70 N linear force, and repeatability better than 25 µm. The placement blade is 0.25 mm thick.
- Measured maximum deposition rate is **0.72 Hz**, with 1 Hz possible after tuning (p5). An earlier voxel assembler by Hiller et al. placed about 2 Hz (p2).
- Error correction (pp4, 7): in theory the assembler can accept a positioning error of half the lattice pitch (0.635 mm). It actually tolerated 0.5 mm in X and Y. **The lattice makes the part more accurate than the machine.** This is the key fact for a 0.05 mm repeatability DexArm.
- Joint conductance of a 100-part conductive block rose from about 120 S to about 220 S with load cycling (p6, Fig. 9).

**A1.4 Langford, "Discrete Robotic Construction", PhD thesis, MIT Media Arts and Sciences, Aug 2019.** https://cba.mit.edu/docs/theses/19.09.Langford.pdf
- Abstract (p3): a small set of interchangeable building blocks gives "structure, mechanism, actuation, circuitry, and computation in a single process", including machines that can assemble themselves.
- Parts are 254 µm phosphor bronze cut by wire EDM with 150 µm wire (p37). Flexure parts are laminated from 100 µm brass and 25.4 µm Kapton (p46).
- Two flexural part types can assemble any planar pin-jointed mechanism (pp40 to 42). The first flexure hinge failure came after 16 hours at 20 Hz, or 1.16 million cycles (p48).
- Actuator choice (pp51 to 53): electrostatic would need about 150 V for 5 mN. Piezo bimorph gives about 300 mN and about 200 µm. The **Lorentz force actuator** was chosen: a coil part plus a magnet part spanning two lattice cells, with a 2 mm stroke. A later coil has 320 turns of 40 AWG wire (p54). Output is 42 mN, at which the coil reaches 67 °C (p57).
- **Walking motor** (chapter 6, pp63 to 66): five part types (nodes, rigid struts, flexible struts, magnet parts, coil parts). Maximum speed is 25 mm/s (p65). A stack transfers 79% of a single actuator's blocked force to the rotor at peak (p66).
- Ribosomes assemble at about 1 Hz (p22). That puts the 0.72 Hz stapler at a biological rate per assembler.

**A1.5 Fredin, Zemanek, Blackburn, Strand, Abdel-Rahman, Rowles, Gershenfeld, "Discrete Integrated Circuit Electronics (DICE)", IEEE HPEC 2020.** DOI 10.1109/HPEC43674.2020.9286236. PDF: https://cba.mit.edu/docs/papers/20.09.DICE.pdf
- Idea (p1): assemble computers from bought microcontroller dies in 3D, "a cross between pick-and-place and 3D printing". Roughly 3,000 SAMD51 nodes would match an Intel Core i7's compute, at about 30% more power (p1).
- Tiny-DICE (p3): a SAMD51J20 in a 3.5 × 3.6 mm WLCSP on a six-layer HDI board with 100 µm traces and blind vias. The node is **4.5 × 9.0 mm**, joined by 6-pin Molex SlimStack mezzanine connectors.
- Assembler (p3): XYZ plus rotation, NEMA 17 steppers on GT2 belts, 5 µm resolution, **about 50 µm repeatability**, 50 mm/s. The tool grips the part through a mating SlimStack connector, and a 35 N linear servo pin pushes it off.
- Limits (p3): the connectors' self-alignment, and no support under upward-facing connectors.

**A1.6 Fredin, "Assembling Integrated Electronics", MS thesis, MIT MAS, Sept 2021.** https://cba.mit.edu/docs/theses/21.09.fredin.pdf
Abstract (p3): testing showed "the mechanical limitations of commercial connectors". That pushed the work back to digital material substrates (conducting and insulating parts that route signals to processing nodes). The thesis also introduces modular superelastic flexures for the assembly machines. Package pitches summarized on p24: SOIC 1.27 mm, QFN 0.5 mm, WLCSP 0.4 mm.

**A1.7 Abdel-Rahman, Cameron, Jenett, Smith, Gershenfeld, "Self-replicating hierarchical modular robotic swarms", Communications Engineering 1:35 (2022).** DOI 10.1038/s44172-022-00034-3. PDF: https://cba.mit.edu/docs/papers/22.11.Nature.pdf
- Robots that make more robots (recursive) and bigger robots (hierarchical) out of the same voxels they build with (abstract, p1).
- Voxel (p3): a cuboctahedral unit cell with six faces of laminated PCB plus an acetal overlay. Intravoxel connections are soldered and reinforced with epoxy. The cube is **101.6 mm (4 in)** on a side. Each face joins its neighbor with a pair of 4.7625 × 3.175 mm magnets, and each face carries three circuits: power, ground and one serial line.
- Active voxels (p3): a control and power voxel with an ESP32 and battery, and elbow actuators each with an ATtiny412 board.
- Carrier robot (p4, Fig. 2): an inchworm with two grippers that register to the lattice. It carries one voxel per time step. Self-replication is shown in Fig. 3A and Movie S2.
- Fig. 1 (p3) compares assembly throughput to biological self-assembly. Only with self-replication **and** hierarchy did the robots' throughput scale like biology's.

**"Assemblers that assemble assemblers".** A1.4 (self-assembling machines from the part set) and A1.7 (recursive self-replication) are the CBA's first-hand claims. No separate CBA paper with that exact phrase was opened.

### A2. Desktop routes to a circuit board, simple to advanced

**A2.1 PCB milling (Fab Academy / CBA practice).** Neil Gershenfeld's Fab Academy "electronics production" class page: https://academy.cba.mit.edu/classes/electronics_production/index.html
- End mills are 0.010 in, 1/64 in (0.0156 in, about 0.4 mm) and 1/32 in. The design rule is "(15, 5 mils)" for width and spacing, and the page does not say which number is which. Copper is 17.5 µm (0.5 oz), 35 µm (1 oz) or 70 µm (2 oz). The substrate is FR1 phenolic paper. The page also lists fiber, galvo fiber and UV lasers as alternatives.
- **Roland SRM-20** (maker's page https://www.rolanddga.com/products/3d/srm-20-small-milling-machine): work area 203.2 × 152.4 × 60.5 mm, spindle 3,000 to 7,000 rpm, mechanical resolution 0.000998594 mm/step, feed 6 to 1800 mm/min.
- **The brief's "0.4 mm traces" figure is the 1/64 in tool diameter, not a stated trace width.** The class page gives the 15/5 mil rule.

**A2.2 Fiber laser ablation of copper on FR1.**
- CBA class page by a student (VanWyk, MIT 863.15, CBA section): https://fab.cba.mit.edu/classes/863.15/section.CBA/people/VanWyk/Week5LaserPCB.html. The machine is a Trotec Speedy 100 flexx with both CO2 and fiber sources. On double-sided FR1, the **smallest reliable trace and space was 7 mil (about 0.18 mm)**. At 5 to 6 mil traces delaminate or break, and below 3 mil they are destroyed. Native resolution is 1 mil.
- Fab Academy 2015 doc: https://fabacademy.org/2015/doc/fiber-laser-cutting-pcb.html. Same Trotec with a 30 W fiber source and a 60 W CO2 source. Copper engraving used power 80, speed 20, 20,000 Hz, 9 passes, at 1000 dpi. Holes are 0.55 mm and are cut with CO2. No trace width is given.
These are student documentation pages, so they are first-hand but not peer reviewed.

**A2.3 Laser induced graphene (LIG). Lin, Peng, Liu, Ruiz-Zepeda, Ye, Samuel, Yacaman, Yakobson, Tour, "Laser-induced porous graphene films from commercial polymers", Nature Communications 5:5714 (2014).** DOI 10.1038/ncomms6714. Opened at https://pmc.ncbi.nlm.nih.gov/articles/PMC4264682
- CO2 laser at 10.6 µm with pulses of about 14 µs. The substrate is Kapton polyimide 127 µm thick (Methods).
- The power threshold is 2.4 W at 3.5 in/s. Below it the film stays insulating, above 90 MΩ/□ (Results, Fig. 3a). Sheet resistance is under 35 Ω/□ at 2.4 W and **under 15 Ω/□ at 5.4 W**, about 25 S/cm (Fig. 3b).
- The beam is about 120 µm, and interdigitated electrodes were about 300 µm apart (Methods, Fig. 4). Micro-supercapacitors reach over 4 mF/cm² (abstract, Fig. 4f).
For the fiction: the robot's laser can draw resistive traces, heaters, strain and touch sensors, and supercapacitors straight onto a polyimide film. LIG is far too resistive for power wiring.

**A2.4 LaserFactory. Nisser, Liao, Chai, Adhikari, Hodges, Mueller, "LaserFactory: A Laser Cutter-based Electromechanical Assembly and Fabrication Platform to Make Functional Devices & Robots", CHI 2021.** DOI 10.1145/3411764.3445692. PDF: https://par.nsf.gov/servlets/purl/10283479
- An add-on for the laser head (pp4 to 5): a 3 mL syringe of silver paste with an 18 gauge needle, and a second 3 mL syringe used as a suction pick-and-place tool. One small pneumatic pump drives both through solenoid valves. The pick-and-place moves vertically on a NEMA 14 lead screw with a sprung potentiometer for contact sensing.
- Traces (pp5 to 6): silver dispensed into 0.75 mm laser-engraved channels gives a **0.75 mm minimum trace**. The minimum gap is 0.8 mm with refrigerated paste. That supports SMD pin spacing down to **1.55 mm** (2.3 mm at room temperature). Traces reach 3.2 Ω/m after **laser soldering** with the defocused CO2 beam, which takes about 5 minutes against 2 hours in an oven (p6).
- Parts (p6): a component needs at least a 3 × 3 mm flat top for the 2.5 mm suction nozzle. It must weigh under 65 g and stand under 27 mm. The smallest SMD resistor handled was size 2010.
- Fig. 2e (p5): the finished quadcopter "lifts directly off from the platform".
This is the closest real precedent for one machine that cuts structure, draws circuits, places parts, and releases a flying robot.

**A2.5 Aerosol jet (Optomec Aerosol Jet 200 spec sheet).** Opened at a university-hosted copy: https://boisestate.edu/coen-imfl/wp-content/uploads/sites/690/2023/12/AJ_200_specsheet.pdf
Line width is **10 µm** minimum (10 to 200 µm with the fine feature head). Ink viscosity is 1 to 1000 cP (pneumatic atomizer), standoff is up to 5 mm, and motion accuracy is ±25 µm. The sheet gives no conductivity relative to bulk.
**Conductivity of printed silver relative to bulk:** Langford et al. 2016 (A1.3, p1) state that conductive ink formulations are "one to two orders of magnitude less conductive than bulk metal" and usually need a post bake. That is their statement in a 2016 paper and should be checked against a current ink datasheet before the tab quotes it.

**A2.6 Embedded printing of soft sensors in silicone. Muth, Vogt, Truby, Mengüç, Kolesky, Wood, Lewis, "Embedded 3D Printing of Strain Sensors within Highly Stretchable Elastomers", Advanced Materials 26(36):6307 to 6312 (2014).** DOI 10.1002/adma.201400334. Record: https://dash.harvard.edu/entities/publication/73120379-12bf-6bd4-e053-0100007fdf3b
- The paper's body is paywalled and was **not opened**, so its own figures are UNVERIFIED.
- The matching patent by the same inventors, US10151649B2 (filed 2014-11-17, priority 2013-11-18), https://patents.google.com/patent/US10151649B2/en, gives the example values. The ink is **carbon grease** (about 20 to 22 wt% carbon black in silicone oil). The matrix is **Ecoflex 00-30** thickened with Thi-Vex. The nozzle is 410 µm inner diameter, and print speeds were 0.5 to 4 mm/s. Response stays consistent to about **400% strain**, and failure comes at about 700 to 800%. The gauge factor is about −3.8 ± 0.6. Eutectic gallium indium (75/25 wt%) is named only as a channel infill option.
- This is the most directly relevant real process for Born, Not Made. It runs **in the same kind of gel and silicone the head already uses**, so the head can print its own touch and stretch sensors into the next shell.

### A3. Toward making the chip itself

**A3.1 Semiconductor-free printed logic. Cañada, Velásquez-García, "Semiconductor-free, monolithically 3D-printed logic gates and resettable fuses", Virtual and Physical Prototyping 19(1), 2024.** DOI 10.1080/17452759.2024.2404157. Abstract opened at DOAJ: https://doaj.org/article/a420d9fc2ea44fb89eaddc8c903b7042
- Abstract: the authors call these the first active electronics fully 3D printed by material extrusion. The material is copper-reinforced PLA, and switching works through a positive temperature coefficient effect in narrow printed traces.
- The full paper did not load (publisher error, and the DSpace copy refused download), so the paper's own figures are **UNVERIFIED**. The MIT News article (Oct 15, 2024), https://news.mit.edu/2024/mit-team-takes-major-step-toward-fully-3d-printed-active-electronics-1015, reports no deterioration after **4,000 switching cycles**. It reports smallest printed switches of a few hundred microns, a device about 10 mm wide, and use for simple jobs like switching a motor on and off. This is the institution's news page, not the paper.

**A3.2 Printed solenoids and a printed motor (same group).**
- Cañada, Kim, Velásquez-García, "Three-dimensional, soft magnetic-cored solenoids via multi-material extrusion", Virtual and Physical Prototyping 19(1), 2024. DOI 10.1080/17452759.2024.2310046. Abstract at https://doaj.org/article/c59cf538b8394932b799a785ea171e78. Copper-doped PLA windings, a PLA dielectric, and a core of metal-particle-doped nylon or PLA, printed on a custom filament plus pellet printer. Fields are Gauss level and about 3× the best earlier printed solenoids. Currents are tens of mA, the size is about 33% smaller, and the parts are proposed for in-space manufacturing.
- Cañada, Bigelow, Velásquez-García, "Fully 3D-Printed Electric Motor Manufactured via Multi-Modal, Multi Material Extrusion", Virtual and Physical Prototyping, 2026. DOI 10.1080/17452759.2026.2613185. **Only the MIT News article was opened** (Feb 18, 2026): https://news.mit.edu/index.php/2026/3d-printing-platform-rapidly-produces-complex-electric-machines-0218. It is a **linear** motor made from five materials, including conductive and hard magnetic ones. The magnets are magnetized after printing. Printing took about 3 hours, materials cost about $0.50, and no torque or force numbers are given. The paper itself is UNVERIFIED.

**A3.3 The best printed processors.**
- **PlasticARM.** Biggs, Myers, Kufel, Ozer, Craske, Sou, Ramsdale, Williamson, Price, White, "A natively flexible 32-bit Arm microprocessor", Nature 595:532 to 536 (2021). DOI 10.1038/s41586-021-03625-w. Opened at nature.com. A Cortex-M0+ derivative on 0.8 µm n-type IGZO TFTs (PragmatIC FlexLogIC) on polyimide under 30 µm thick. **18,334 NAND2-equivalent gates and 56,340 devices** in 59.2 mm². It runs **up to 29 kHz at 3 V** (40 kHz at 4.5 V) and draws **21 mW**, over 99% of it static. Memory is 456 bytes of ROM and 128 bytes of RAM (Results, Conclusions. Table 1 was not in the extracted text).
- **Flex-RV.** Ozer, Kufel, Prakash, ..., Reddi, "Bendable non-silicon RISC-V microprocessor", Nature (2024). DOI 10.1038/s41586-024-07976-y. PDF: https://par.nsf.gov/servlets/purl/10572433. Built in 0.6 µm IGZO FlexIC on a 30 µm polyimide, 200 mm wafer. The core is **17.5 mm²** with **12,596 NAND2-equivalent gates**. It runs at **60 kHz** on **5.8 mW at 3 V** and works bent to under a 5 mm radius (abstract p1, p4). The test chip is 9 × 6 mm (p4).
- Both are made in a **wafer fab** (PragmatIC's FlexLogIC line), not on a desktop. The fictional step is putting that thin-film process inside the colony.

**A3.4 Home-made silicon. Sam Zeloof, "Z2", blog post Aug 12, 2021 (updated Nov 28, 2021).** http://sam.zeloof.xyz/second-ic/
A "10µm polysilicon gate" process. Each chip is a 10 × 10 array of **100 NMOS transistors**, and 15 chips were made. Vth is 1.1 V and the on/off ratio is 4.3e6. The flow has 8 steps on bought wafers that already carry 10 nm gate oxide and 300 nm polysilicon. Tools: hotplate, tube furnace, maskless photolithography, vacuum metal deposition. At least one chip was fully functional and two were about 80% working.
**Atomic Semi:** atomicsemi.com now redirects to **fab2.com** (opened). The page names Sam Zeloof and Jim Keller as founders and describes building "chips, fabs, tools, and components". It lists an Austin chip fab (120K sq ft), a Lockhart "fab fab", and a San Francisco "garage fab". No feature size or turnaround is stated.

**A3.5 What must still be bought. Raspberry Pi Compute Module 5.** Product page https://www.raspberrypi.com/products/compute-module-5/: Broadcom BCM2712, quad Cortex-A76 at 2.4 GHz, 2 to 16 GB LPDDR4-4267, 55 × 40 × 4.7 mm. Raspberry Pi's launch post (https://www.raspberrypi.com/news/introducing-raspberry-pi-5/) says BCM2712 is "a new 16-nanometer application processor". The companion RP1 I/O chip is on TSMC 40LP.
A 16 nm SoC needs a lithography and process line far beyond the Z2's 10 µm or Flex-RV's 0.6 µm. **COMPUTED:** 10 µm / 16 nm ≈ 600× smaller linear features, about 390,000× by area.

**A3.6 The honest ladder (synthesis of A1 to A3).**

| Rung | What the colony makes | Machine | Real numbers (source) |
|---|---|---|---|
| 0 | Board outlines and structure | Laser or mill | SRM-20, 1/64 in tool (A2.1) |
| 1 | Copper boards | Fiber laser on FR1 | 0.18 mm reliable trace and space (A2.2) |
| 2 | Soft sensors in the shell | Same gel dispenser | Carbon grease in Ecoflex, 410 µm nozzle, 400% strain (A2.6) |
| 3 | Resistive traces, heaters, touch pads | CO2 laser on polyimide (LIG) | under 15 Ω/□, 120 µm beam (A2.3) |
| 4 | Silver traces and placed parts, then fly away | Laser plus dispenser plus suction | 0.75 mm traces, 1.55 mm pitch, 65 g parts (A2.4) |
| 5 | Assembled passives and interconnect on a lattice | Press-fit part assembler | 1.27 mm pitch, 0.72 Hz, 58 MHz LC (A1.3) |
| 6 | Coils, solenoids, slow logic switches | Multi-material extrusion | Gauss-level solenoids, 4,000 cycle switches (A3.1, A3.2) |
| 7 (fiction with footing) | A flexible 32-bit core made in place | Thin-film IGZO line | 12,596 gates, 60 kHz, 5.8 mW (A3.3) |
| Bought | Application processor | TSMC-class fab | BCM2712, 16 nm (A3.5) |

The most plausible fictional bridge mixes two real precedents. First, the colony **places bought dies or tiles** the way DICE does (A1.5): it cannot make a 16 nm SoC, but it can build a lattice computer from many small bought cores. Second, it makes **its own slow flexible core** of Flex-RV class (12,596 gates, 60 kHz) for the newborn's reflexes. A newborn whose "brain" runs at 60 kHz while the parent's runs at 2.4 GHz is a faithful contrast. It also matches the real gap between a printed core and a bought one.

### A4. Modular sensor tiles

**Bergsonne Tiles.** https://bergsonne.io/tiles (opened)
- Bodies are **T44, 4.0 × 4.0 mm**, with 10, 12 or 14 pads. **T48 is 4.0 × 8.0 mm** with 16 or 22 pads. Pad pitch is **0.8 mm**, height 1.0, 1.5 or 2.0 mm, and the tiles are epoxy overmolded.
- Joining: surface mount with pads on the left and right edges (plus top and bottom on larger variants), attached by **solder or conductive adhesive**. The page says tiles can be removed and reused. Snap-in sockets and breadboard adapters exist, and carriers are single sided with 0.4 mm traces.
- Common pinout: pad 1 GND, pads 4 and 5 SCL and SDA (I²C/I3C), pad 10 VDD.
- Families: Core (microcontrollers. The example is CORE.ST.L4.1, STM32 class at 1.8 to 3.6 V), Sense, Drive, Link, Power, Store, Display. Tiles ship on 12 mm tape on 7 in reels, 200 per reel. **They are made for pick-and-place.**
- For the tab: a Bergsonne tile is about 4 mm. A DICE node is 4.5 × 9 mm, a GIK part sits on a 1.27 mm lattice, and an Abdel-Rahman voxel is 101.6 mm. That is a real size ladder of modular electronics across almost two orders of magnitude.
- Comparable systems: the magnetic, hermaphroditic face connectors of A1.7 are the primary example of magnet-joined modules found here. Castellated modules, Qwiic and Grove were not researched further, per the brief.

### A5. Does board assembly need two arms?

**What one small arm can and cannot do.**
- **DexArm** (Rotrics product page https://www.rotrics.com/products/dexarm and manual https://manual.rotrics.com/product-overview/product-profile): four degrees of freedom, 500 g payload, **0.05 mm repeatability**, "precise to 100 micron". The working area is larger than 220 × 220 × 270 mm. The distributor datasheet (mybotshop.de, https://www.mybotshop.de/Datasheet/Datasheet_DexArm_MakerKit.pdf) adds 2.4 kg and 150 mm/s print speed.
- **Desktop pick-and-place reference, Opulo LumenPnP v3.1 brochure** (https://cdn.shopify.com/s/files/1/0570/4256/7355/files/LumenPnP-v3.1-brochure.pdf): minimum part **0402**, minimum lead pitch **0.4 mm**, BGA 0.8 mm, 25 g, 20 mm tall. It places **875 parts per hour with vision** (1290 without). Opulo's design guide gives no accuracy number in mm. Neither source gives an IPC placement tolerance for 0402, 0603 or QFN, so **a first-hand tolerance number was not verified**.
- CBA comparison: the DICE assembler places 0.4 mm-pitch WLCSP-based nodes with about 50 µm repeatability (A1.5). The stapler has better than 25 µm repeatability but tolerates 0.5 mm error because the lattice self-aligns parts (A1.3). **The conclusion for the fiction:** a DexArm-class arm (0.05 mm repeatability, 0.1 mm precision) is in the same repeatability class as the DICE assembler. It is enough for **lattice or tile assembly** (Bergsonne 0.8 mm pitch, GIK 1.27 mm pitch) with machine vision and self-aligning features. Bare 0402 passives and 0.4 mm QFNs sit at the edge.

**Where a second arm helps.** No primary quantitative study of dual-arm versus single-arm electronics assembly was found and opened. Real anchors:
- ABB markets YuMi IRB 14000 as a dual-arm robot for "small parts assembly" (datasheet https://library.e.abb.com/public/ac2e1166cbf04ed192493bad15b6bca3/IRB%2014000_YuMi_DualArm-datasheet_digital_20210331.pdf, p1). Specs: 14 axes, 559 mm reach, 500 g payload per arm, 0.02 mm pose repeatability, 1,500 mm/s.
- LaserFactory needed compliance and contact force sensing on its single placement axis (A2.4, p5). DICE needed a 35 N pin to push a part off a connector-gripped tool (A1.5, p3). Press-fit and connector joins both need a reaction force. **Design reasoning, not a sourced result:** one arm fixtures or backs up the board while the other presses. The bowl head's two docking points therefore matter most for press-fit and connector work. Soldered or adhesive tile placement (Bergsonne) is a one-arm job.
- Occam's split for the tab: one arm for dispensing, LIG drawing and tile placement. Two arms for press-fit lattice assembly, connector mating, flexible board handling, and handing a part over.

---

## B. Two arms assemble an arm

### B1. The DexArm itself (what the colony copies)
Four degrees of freedom, 500 g payload, 0.05 mm repeatability, 0.1 mm precision, working area larger than 220 × 220 × 270 mm (Rotrics product page). 2.4 kg and 150 mm/s (distributor datasheet). The Rotrics manual says the motor port drives a "4-wire stepper motor".
**UNVERIFIED:** total motor count, NEMA frame size, maximum reach (often quoted as 320 mm), and whether it has encoders. No Rotrics page opened here states them.

### B2. What can be printed, and how
- **Rigid parts printed in a gel bath. Hajash, Sparrman, Guberan, Laucks, Tibbits, "Large-Scale Rapid Liquid Printing", 3D Printing and Additive Manufacturing 4(3):123 to 132 (2017).** DOI 10.1089/3dp.2017.0037. Open copy: https://dspace.mit.edu/handle/1721.1/122801
  - The deposition system is a two-part pneumatic gun, pressure regulator, cartridges, **static mixing nozzle** and a custom tip (Fig. 3, p6). It is almost exactly the Born, Not Made head at larger scale. They mostly used about 400 mL cartridges in 1:1, 1:2 and 1:4 ratios, and 1500 mL 1:1 for furniture (p5).
  - The machine prints a 10 × 4 × 5 in structure in 29 s at up to 50 mm/s (Fig. 2B caption).
  - The bath is carbomer 940 gel brought to pH 7. A 0.25% w/v gel suspends nothing tested, and 1.0% w/v suspends a lead sphere at 11.34 g/cm³ (p6).
  - Rigid urethane plastic: one resin with a 30 s working time and 5 min cure, another with 7 min working time and more than an hour of cure (p7). Fast cure makes later paths bond worse, like a cold joint.
  - **Nozzle and cartridge replacement** (p6): the control platform calculates when to replace the cartridge from toolpath length, flow rate, viscosity and cartridge size, then goes to a refill coordinate and re-zeroes the nozzle. This is a real precedent for the swap logic in section C.
- **Epoxy in Carbopol. Zhong, Minori, Wu, Yang, Islam, Yao, "EpoMemory: Multi-state Shape Memory for Programmable Morphing Interfaces", CHI 2023.** DOI 10.1145/3544548.3580638. PDF: https://par.nsf.gov/servlets/purl/10432202
  - Epoxy was extruded into a **1% w/v Carbopol** bath with a Hyrel System 30M printer. The bath supports the uncured epoxy and washes off with water. A printed spherical shell is shown (p5, Fig. 10).
  - The crosslinker to resin ratio tunes the glass transition, so parts morph at 40 °C to 90 °C (abstract). Molded samples gel for 24 h at room temperature, then cure 5 h at 100 °C (p4).
  - So a stiff printed link is possible in the same bath, but epoxy cure is slow. A printed arm link would take a day or more before it bears load.
- **Flexures instead of bearings.** BYU Compliant Mechanisms Research Group page (https://compliantmechanisms.byu.edu/about-compliant-mechanisms): flexures cut part count and reduce "backlash and wear", friction and lubrication. They "cannot produce a continuous rotational motion" and must be designed for fatigue. CBA's laminated flexure hinges survived 1.16 million cycles (A1.4, p48).
  - Consequence: a printed arm joint can be a flexure for a limited angle (gripper, wrist tilt). A continuously rotating base still needs a bearing or a bought motor.
- **Printed actuators.** Solenoids at Gauss level and tens of mA, and a fully printed linear motor (A3.2). CBA assembled Lorentz actuators at 42 mN and a walking motor at 25 mm/s (A1.4). None comes close to a NEMA 17 stepper. A printed arm in the tab would be a slow, weak arm. **That is honest, and it fits the newborn story.**

**What cannot be printed (for a DexArm-class arm), summarized.** Stepper motors (printed motors exist only as low-force linear demonstrators), precision bearings (flexures cover limited-angle joints only), the steel lead screw and belts, encoders, and the controller board beyond the ladder in A3.6. Neodymium magnets are made in an industrial process. The printed motor of A3.2 used hard magnetic **filled** material magnetized after printing.

### B3. Robots assembling robots
- **Brodbeck, Hauser, Iida, "Morphological Evolution of Physical Robots through Model-Free Phenotype Development", PLoS ONE 10(6):e0128444 (2015).** DOI 10.1371/journal.pone.0128444. Opened at https://pmc.ncbi.nlm.nih.gov/articles/PMC4474803/
  - The mother robot is a UR5 6-DOF arm with a pneumatic two-finger gripper and a hot melt glue extruder at 165 °C. Active cubes are 6 cm and 160 g (servo, Arduino Pro Mini, Bluetooth, LiPo). Passive cubes are 3 cm and 30 g. Each genome has one to five modules, and the gripper limit is 550 g (Materials and Methods).
  - Ten generations of ten agents per run, about 500 agents across five experiments. Fitness rose by over 40% in every experiment. For example, Exp 1d went from 2.8 to 6.7 cm/s (Table 2, Fig. 4).
  - This is a single arm doing all the building, a real precedent for the "one arm is enough for coarse modules" branch.
- **Abdel-Rahman et al. 2022** (A1.7): robots that build copies of themselves from voxels.

---

## C. Feeding the two part silicone

### C1. Sourced facts
- **Taobao listings.** Both links were tried once each through the fetch tool, and both need login (not fetched, per the brief). The mixer data given by the artist from the listing image: **F2 MB3.2-16S**, 16 elements, ID 3.2 mm, OD 4.8 mm, length 77 mm, outlet 1 mm, 15 mm bayonet, 1:1.
- **The original this mixer copies. medmix "MIXPAC Systems for Adhesives" brochure (© 2021, edition 12.2021).** Opened at https://www.ellsworth.com/globalassets/literature-library/manufacturer/medmix/medmix-brochure-mixpac-systems-for-adhesives.pdf. The MIXPAC B-System mixer table (p13) lists **MBH 03-16S: 16 elements, inner diameter 3.2 mm, waste volume 0.59 mL**. The D and L tip versions hold 0.63 mL. MBH 03-12 (12 elements) holds 0.49 mL. The B-System includes 50 mL 1:1 cartridges (p12 onward), so the Taobao "MB3.2-16S" matches the MIXPAC MBH 03-16S naming and geometry. **0.59 mL is the dead volume used below.**
- **Kenics-type helical mixer pressure drop in laminar flow.**
  - Chen, S. J., "In-Line, Continuous Mixing and Processing of Cosmetic Products", Journal of the Society of Cosmetic Chemists 24(10), Oct 1973, pp. 647 to 648 (pages 37 to 38 of the online issue): https://library.scconline.org/v024n10/38. For laminar flow (Re below about 10), the mixer pressure drop is K_OL times the empty pipe drop. Table I gives **K_OL = 5.79 (1 in), 5.70 (2 in), 5.08 (4 in), 4.88 (12 in)**. The worked example uses 2 in, 24 elements, K = 5.70. The page does not name the manufacturer, so the "Kenics" attribution is not confirmed from the opened text, though the element description fits.
  - AIChE CEP, "Employ Static Mixers for Process Intensification", March 2018 (no author shown on the opened page): https://aiche.org/resources/publications/cep/2018/march/employ-static-mixers-process-intensification. It says "for Reynolds numbers less than ten, the pressure drop with helical static mixers is about six times that in an open conduit."
  - NOV Chemineer, Kenics Bulletin 800 (https://assets.nov.com/NCP4N68N/at/qed4zv-a3zqkg-ez3c19/Kenics_Bulletin_800_v03.pdf, p7) says the KM element produces residence time distributions "approaching plug flow". That matters for how evenly the mixer contents age. The bulletin gives no numeric K.
  - The German primary source, Pahl and Muschelknautz 1982, is cited by Alberini et al. (Chem. Eng. Res. Des. 194, 2023, p5, opened) but was **not opened**: UNVERIFIED.
  - **Used below: K = 6** (ASSUMED, from the two sources above). For a 3.2 mm disposable mixer the true factor could differ, because the elements fit loosely.
- **Silicones (Smooth-On product pages, opened 20 Dec 2026):**

| Product | Mixed viscosity | Pot life | Cure | Hardness | SG |
|---|---|---|---|---|---|
| Dragon Skin 10 Medium | 23,000 cps | 20 min | 5 h | 10A | 1.07 |
| Dragon Skin 30 | 20,000 cps | 45 min | 16 h | 30A | 1.08 |
| Ecoflex 00-30 | 3,000 cps | 45 min | 4 h | 00-30 | 1.07 |

  URLs: https://www.smooth-on.com/products/dragon-skin-10-medium/ , https://www.smooth-on.com/products/dragon-skin-30/ , https://www.smooth-on.com/products/ecoflex-00-30/ . All are 1A:1B by weight or volume.
- **Dispensers for 50 mL cartridges.** Nordson EFD Equalizer (P/N 7360152) data sheet: https://res.cloudinary.com/iwh/image/upload/q_auto,g_center/assets/1/26/Nordson7360152_Data_Sheet.pdf. It is a pneumatic tool for **50 mL 1:1 and 2:1** cartridges, with an air cylinder rated **0 to 7.0 bar (0 to 100 psi)**, weighing 298 g, and is used with EFD electropneumatic dispensers. Its cylinder bore and output force are not stated. For scale, Nordson's larger multi-ratio pneumatic 2K guns list 222 kg (490 lb) force with a 63.5 mm cylinder and 499 kg (1100 lb) with a 101.6 mm cylinder (data sheet 7661033). The MIXPAC dispenser overview PDF was opened, but its thrust numbers are in a font that did not extract: **UNVERIFIED**.
- **Shear thinning.** No first-hand rheology curve for Dragon Skin was found. The calculation treats the silicones as Newtonian at the listed viscosity (ASSUMED). Any mild shear thinning would lower the real pressures, so the numbers below are conservative.

### C2. Computations (all COMPUTED, inputs marked)

Inputs: bead diameter 1.5 mm, bead speed 17 mm/s, round bead (ASSUMED). Mixer ID 3.2 mm (listing). Mixing section length 60 mm (ASSUMED, the 77 mm total minus bayonet and tip). Tip taper 3.2 mm to 1.0 mm over 10 mm (ASSUMED). Straight 1.0 mm outlet 5 mm long (ASSUMED). Waste volume 0.59 mL (MIXPAC MBH 03-16S).

**1. Flow rate.** Q = (π/4) × (1.5 mm)² × 17 mm/s = 1.767 mm² × 17 mm/s = **30.0 mm³/s = 0.030 mL/s = 1.80 mL/min**.

**2. Mean residence time in the mixer.** t = 0.59 mL / 0.030 mL/s = **19.6 s**.
One 50 mL cartridge lasts 50 / 1.80 = **27.7 min** of continuous bead.

**3. Pot life against residence time.** While flowing, material spends about 20 s in the mixer, about 60× shorter than Dragon Skin 10's 20 min pot life and about 140× shorter than the 45 min of Dragon Skin 30 and Ecoflex 00-30. Plug-like flow (Kenics bulletin) means little material lingers much longer than the mean. The risk is **idle time**. Once a pause approaches the pot life (20 min for DS10 Medium, 45 min for DS30), the 0.59 mL in the mixer starts to gel. Swap rule for the simulation (design rule, not sourced): purge about 0.6 mL (about 20 s of flow) after any pause beyond roughly half the pot life. Swap the mixer if the pause exceeded the pot life. Each swap wastes 0.59 / 50 = **1.2%** of a cartridge.

**4. Reynolds number.** Mean velocity in the mixer is Q / A = 30.0 mm³/s / 8.04 mm² = 3.7 mm/s. Re = ρvD/μ = 1070 × 0.0037 × 0.0032 / 23 ≈ **5.6 × 10⁻⁴**. Deep creeping flow, so the K ≈ 6 laminar regime applies.

**5. Pressure drop (Hagen Poiseuille, ΔP = 128 μ L Q / (π D⁴); tapered tip integrated for a linear cone).**

| Section | Dragon Skin 10 (23 Pa·s) | Dragon Skin 30 (20 Pa·s) | Ecoflex 00-30 (3 Pa·s) |
|---|---|---|---|
| Empty 3.2 mm tube, 60 mm | 16.1 kPa | 14.0 kPa | 2.1 kPa |
| Mixer, K = 6 × empty | 96.7 kPa | 84.0 kPa | 12.6 kPa |
| Taper 3.2 to 1.0 mm, 10 mm | 41.4 kPa | 36.0 kPa | 5.4 kPa |
| Outlet 1.0 mm, 5 mm | 140.8 kPa | 122.4 kPa | 18.4 kPa |
| **Total** | **279 kPa (2.8 bar)** | **242 kPa (2.4 bar)** | **36 kPa (0.36 bar)** |

Worked example, DS10 empty tube: 128 × 23 Pa·s × 0.060 m × 3.00e-8 m³/s / (π × (3.2e-3 m)⁴) = 5.31e-6 / 3.29e-10 = 16.1 kPa.
The 1 mm outlet carries about half the total. Every extra 5 mm of 1 mm bore adds about 141 kPa for DS10. Wall shear rate at the outlet is 32Q/(πD³) ≈ **306 s⁻¹**, and about 9 s⁻¹ inside the mixer.

**6. Pusher force on a 50 mL 1:1 cartridge.** The barrel bore was not found in a primary source. ASSUMED: two 25 mL barrels with about 95 mm of piston stroke each, giving 25,000 / 95 = 263 mm² per piston and **526 mm² total**. Both pistons push into the same downstream pressure, so
F = ΔP × A = 279 kPa × 526 mm² = **147 N** for DS10, **128 N** for DS30 and **19 N** for Ecoflex 00-30, plus piston seal friction (not sourced. Allow tens of newtons).
Piston speed = 30.0 mm³/s / 526 mm² = **0.057 mm/s**.

**7. Can a NEMA 17 lead screw pusher do it?** F = 2π η T / lead. With η = 0.3 (ASSUMED, trapezoidal screw) and T = 0.2 to 0.3 N·m of usable running torque (ASSUMED, typical NEMA 17. No datasheet was opened):
- T8 × 2 mm lead: **188 to 283 N**, enough for DS10 with margin. Speed needed is 0.057 / 2 = 0.029 rev/s ≈ 1.7 rpm, trivially slow.
- T8 × 8 mm lead (common 3D printer screw): **47 to 71 N**, **not enough** for DS10 or DS30 without a gearbox. It is enough for Ecoflex.
Verdict: a NEMA 17 with a 2 mm lead screw, or any NEMA 17 with about 5:1 reduction, can feed Dragon Skin through this mixer at this bead.

**8. Can a small air source do it?** If air acts directly on the pistons (as in the Nordson Equalizer class of tool), the needed air pressure is roughly the fluid pressure plus seal friction: about **3 to 4 bar for DS10 and DS30**, under 1 bar for Ecoflex. That is inside the Equalizer's 0 to 7 bar rating. It needs a real compressor or regulated line, not a fish tank pump. Air is compressible, so flow lags start and stop commands. That is why RLP re-zeroes the nozzle at each refill and why the lead screw is the better choice for start and stop accuracy (reasoning, not sourced).

---

## D. Growth after birth, and parenting

- **Growing after release. Hawkes, Blumenschein, Greer, Okamura, "A soft robot that navigates its environment through growth", Science Robotics 2(8):eaan3028 (2017).** DOI 10.1126/scirobotics.aan3028. Opened at https://escholarship.org/content/qt3nx45751/qt3nx45751.pdf
  Thin polyethylene is stored on a reel in the base and everts at the tip under internal pressure. The robot grew from **28 cm to 72 m**, limited by the membrane on the spool, and reached up to **10 m/s** over short distances (Results). Fig. 2C plots lengthening against pressure above a **yield pressure**, with the axis to about 20 kPa. Below yield there is no growth.
  For the tab: a newborn released partly inflated, with folded or stored skin, grows when its internal pressure passes a yield threshold. That is real pressure-driven growth. The specific case of an inflatable released partly inflated and expanding later was not found as its own primary paper.
- **Swimming beside the parent. Weihs, "The hydrodynamics of dolphin drafting", Journal of Biology 3(2):8 (2004).** DOI 10.1186/jbiol2. Opened at https://pmc.ncbi.nlm.nih.gov/articles/PMC416558
  A coasting neonate in echelon (within about 10 cm of the mother's flank, near the dorsal fin) can gain **up to 90%** of the thrust needed to keep pace at up to 2.4 m/s (abstract). Compared with spinner dolphin field photos, savings are **up to about 60%** (Table 5 maximum 0.62). For fully grown, actively swimming calves the benefit falls to about **20% at best**. The model's best spot is oblique behind the mother's widest point. It is a slender-body model checked against 10 mother and calf pairs.
  This gives the parenting stage a real, shrinking dependency curve: about 90% help at birth, about 20% when grown.
- **Teaching, strict definition. Caro, Hauser, "Is there teaching in nonhuman animals?", Quarterly Review of Biology 67(2):151 to 174 (1992).** DOI 10.1086/417553. PubMed 1635977 (abstract opened).
  The abstract says they derive "a simple operational definition of teaching". It separates teaching from social learning without active participation by instructors, and names two forms: "opportunity teaching" and "coaching". It says the instructor needs neither sensitivity to the pupil's changing skill nor mental-state attribution. **The full criteria** (behavior modified only in the presence of a naive individual, at a cost or no immediate benefit to the teacher, with the pupil learning faster) **are in the paywalled body and are UNVERIFIED here.**
- **Teaching in meerkats. Thornton, McAuliffe, "Teaching in wild meerkats", Science (2006).** The paper did not load (publisher error). The University of Cambridge news page (14 July 2006, https://www.cam.ac.uk/research/news/wild-meerkats-school-their-young) was opened. Helpers kill or disable prey (removing scorpion stings) for pups under 90 days old. They move from dead to disabled to live prey as pups age, judging age by the pup's begging call, and they retrieve and re-disable prey that escapes. The commonly cited volume and pages (313:227 to 229) are **UNVERIFIED**.
  For the tab: a parent that hands the newborn progressively "livelier" tasks (first a fixed target, then a slow one, then a free one), adjusted to the newborn's skill signal, is a direct robotic analog of this staged teaching.

---

## Summary table

| Step | Most grounded real method | Fictional stretch | Key sources |
|---|---|---|---|
| 1. Boards | Fiber laser on FR1 (0.18 mm reliable trace and space) or SRM-20 milling (1/64 in tool, 15/5 mil rule) | The robot runs the laser and swaps stock itself | Fab Academy electronics production. CBA 863.15 laser PCB page. Roland SRM-20 |
| 2. Circuits on the robot's own body | LaserFactory: dispensed silver, laser soldered, 0.75 mm traces, suction pick-and-place, quadcopter flies off the bed | The same add-on mounted on a tail arm, underwater, in gel | Nisser et al., CHI 2021 |
| 3. Sensors in the shell | Embedded printing of carbon grease in Ecoflex (400% strain). LIG on polyimide (under 15 Ω/□) | Sensor layout differs per child and defines its shape | Muth et al. 2014 and US10151649B2. Lin et al. 2014 |
| 4. Assembling electronics from parts | CBA press-fit digital materials: 1.27 mm lattice, 0.72 Hz, self-alignment tolerates 0.5 mm error. DICE nodes 4.5 × 9 mm. Bergsonne tiles 4 × 4 mm, 0.8 mm pitch | An assembled transistor (never built. A MOSFET was only sketched) | Langford 2014, 2016, 2019. Fredin et al. 2020. bergsonne.io |
| 5. The chip | Bought dies (DICE strategy). Raspberry Pi CM5 (BCM2712, 16 nm) cannot be made in place | A colony-made flexible core of Flex-RV class (12,596 gates, 60 kHz, 5.8 mW) or PlasticARM (18,334 gates, 29 kHz, 21 mW) | Ozer et al., Nature 2024. Biggs et al., Nature 2021. Raspberry Pi |
| 6. Simple printed logic and coils | PTC copper-PLA logic (4,000 cycles, per MIT News). Gauss-level printed solenoids | Printed switches replacing a motor driver | Cañada and Velásquez-García 2024 (two papers) |
| 7. One arm or two | DexArm 0.05 mm repeatability is in DICE assembler class (about 50 µm). LumenPnP handles 0402 and 0.4 mm pitch | Two arms for press-fit and connector mating, one for dispensing and tile placement | Rotrics. Fredin et al. 2020. Opulo. ABB YuMi |
| 8. Building an arm | Rigid urethane or epoxy printed in Carbopol (RLP 2017, EpoMemory 2023). Flexure joints (1.16 M cycles) | Printed linear motor and solenoids in place of steppers. Motors, bearings, screws still bought | Hajash et al. 2017. Zhong et al. 2023. Langford 2019. Cañada et al. 2026 (news only) |
| 9. Robots build robots | UR5 mother robot glues modules, 10 generations, over 40% fitness gain. CBA voxel robots self-replicate | A soft mother doing it in a tank | Brodbeck, Hauser, Iida 2015. Abdel-Rahman et al. 2022 |
| 10. Feeding silicone | MIXPAC-type MBH 03-16S mixer (0.59 mL). 1.8 mL/min bead, 20 s residence. 2.4 to 2.8 bar. 130 to 150 N pusher. NEMA 17 with 2 mm lead works | Automatic purge and mixer swap at the refill pose | medmix brochure. Chen 1973. AIChE CEP 2018. Smooth-On. Nordson Equalizer. RLP 2017 |
| 11. Birth and growth | Pressure-driven eversion growth, 28 cm to 72 m, above a yield pressure | Newborn released partly inflated, grows its own skin later | Hawkes et al. 2017 |
| 12. Parenting | Echelon drafting: up to 90% thrust saved at birth, about 20% when grown. Staged teaching in meerkats | The parent's help curve fades on the same schedule. Staged "live prey" tasks | Weihs 2004. Caro and Hauser 1992 (abstract only). Thornton and McAuliffe 2006 (via Cambridge news) |

## UNVERIFIED items

- Muth et al. 2014 paper body (values taken from the inventors' patent instead).
- Cañada and Velásquez-García 2024 logic paper body (abstract from DOAJ. Numbers from MIT News).
- Cañada, Bigelow, Velásquez-García 2026 motor paper (MIT News only).
- Pahl and Muschelknautz 1982 (cited, not opened).
- MIXPAC manual and pneumatic dispenser thrust values (PDF digits did not extract).
- DexArm motor count, NEMA size, encoders, maximum reach.
- Caro and Hauser 1992 full criteria. Thornton and McAuliffe 2006 volume, pages and paper text.
- IPC or manufacturer placement tolerance numbers for 0402, 0603 and QFN.
- 50 mL 1:1 cartridge barrel bore (an assumed 95 mm stroke was used).
- Both Taobao listings (login wall. Mixer data taken from the artist's description of the listing image).
