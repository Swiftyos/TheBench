# What the Bench can work out

An engineer has a long list of things to think about. This is that list, and how far the Bench really gets with each one. It was checked on 24 December 2026, by reading the code and the tests, and by working out over 60 of the sums again by hand.

**How sure:**

| | What it means |
| --- | --- |
| Tested | It works for anything of its kind, and its answers are compared with published or exact ones |
| One design only | It works, but only for one kind of design |
| Words only | Advice, a table of facts or a rule of thumb. No published answer settles whether it's right |
| Missing | Nothing works it out |

Tested doesn't mean right for everything. Each answer says what it leaves out.

**Does every design get it?**

| | What it means |
| --- | --- |
| Yes | Every design it fits gets it, and nobody has to ask |
| Only when asked | For a sum, an AI app has to ask, with the `work_out` tool in [mcp.md](mcp.md). No button on the screen does it yet. The airflow studies are started by hand |
| No | It works, but a design gets it only where the table says so, and nobody can ask for it |

<!-- tally -->
Of 127 topics, 96 are tested, 1 works for one kind of design only, 11 are words only and 19 are missing. A design gets 17 of them by itself. Another 79 wait until somebody asks, and the last 31 no design can count on.
<!-- /tally -->

Short names such as `beam` are sums. They're in `src/bench/lab/hand.ts`, `life.ts` and `book/`. Names such as `benchLife` are tests: `tests/benchLife.test.ts`. The ones that end in `.rs` are in `engine/tests/`. The Bench can also do sums that aren't on this list, such as springs, lead screws, keys, snap hooks, insulation and solar panels.

The tables come from `src/bench/lab/book/covers.ts`. After a change there, run `WRITE=1 pnpm exec vitest run tests/benchCovers.test.ts` to write them again. That test fails when the tables are out of step, when something they name isn't there, or when a topic marked as tested isn't held to an answer.

<!-- tables -->
## Starting out

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Changing one unit into another | Tested | `units` | NIST's table of units (SP 811, B.8) and the American wire sizes. In `benchLasting` | Only when asked. The numbers in a request are changed by themselves. |
| Making sure the units in a sum belong together | Tested | `units` | OpenStax University Physics 1.4: sums that could be right, and sums that can't be. In `benchLasting` | Only when asked. |
| Testing a small model first, with groups of numbers that have no units | Missing | Nothing | Nothing | No. Only pumps can be worked out from a smaller one (`pumpspeed`). |
| Reading what a thing has to do, in numbers | Tested | `src/bench/studio/brief.ts`, `src/bench/studio/checks.ts` | Requests read by hand: 10 km up has to become at least 10,000 m. In `benchIdeas.words` and `benchChecks` | Yes. Each number is then checked on the design. It says which ones it can't check. |
| Writing down what it has to do, and how to check each point | Words only | `src/bench/machine/papers/brief.ts` | Nothing published | Yes. It's in every design's folder, in `docs/requirements.csv` and `docs/tests.csv`. Food only gets its recipe. |
| Choosing between whole ideas | One design only | `src/bench/air/concept.ts` | What 24 real aircraft weigh. In `airSizing` | No. Aircraft get it by themselves: each layout is sized for the job, and the best one wins. Anything else gets one idea. |
| What could hurt somebody | Tested | `src/bench/lab/risk/hazards.ts`, `src/bench/lab/any/safe.ts` | The risk table in MIL-STD-882E, and a wall next to a hot flue that somebody measured. In `benchRisk` and `benchSafe` | Yes. It only knows the dangers on its own list. It can't check whether a baby could fall out or get stuck, so cots, high chairs and stair gates get a plain no. |

## Sizes and fits

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| How far off home tools cut and print, and whether the parts still go together | Tested | `src/bench/lab/stack/fits.ts`, `src/bench/lab/stack/sizes.ts` | Small machines whose answer is known beforehand. In `benchRisk` | Yes. Printers, lasers and drills go by published figures. Hand saws, routers and castings are a fair guess. |
| Small errors adding up along a row of parts | Tested | `src/bench/lab/stack/chains.ts` | Worked examples by Wevolver and Accendo, and an exact sum of chances. In `benchRisk` | No. The fit check uses it for two parts at a time. Nobody can ask for a longer row yet. |
| How far off a size may be when the drawing doesn't say | Tested | `src/bench/lab/stack/sizes.ts` | The table in ISO 2768-1. In `benchRisk` | No. Drawings name the class, such as ISO 2768-m. Nobody can ask for the numbers behind it yet. |
| Holes for screws and bolts | Tested | `src/bench/core/shop/fixings.ts`, `src/bench/lab/stack/screws.ts` | ISO 273's close and medium holes, and Fabory's and Eurocode 5's holes for wood screws. In `coreShop` and `benchRisk` | Yes. It looks for a hole for every screw, and says when there isn't one. |
| How hard a screw thread holds | Tested | `thread` | Roymech's thread sums, and Eurocode 5 for screws in wood. In `benchLife` | Only when asked. |
| Fits by their letters, such as H7/g6 | Tested | `src/bench/lab/stack/sizes.ts` | 264 limits in ISO 286. In `benchRisk` | No. Nobody can ask for one yet. |
| Rings and bearings pressed on tight | Tested | `pressfit` | Shigley 3-110 and 3-117. In `benchLife` | Only when asked. |
| How smooth a face has to be, and how to get it there | Tested | `finish` | Groover's sum for turning, DIN 5425-1, SKF, and prints that somebody measured. In `benchLasting` | Only when asked. Drawings don't say how smooth a face has to be yet. |

## Standing still and moving

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Standing up without tipping over | Tested | `src/bench/lab/any/stand.ts` | Tipping angles worked out exactly. In `benchStand` | No. Things made from scratch get it by themselves. Some ready-made things, such as a lamp, have a sum of their own. A ready-made chair or stool is only stood up in the simulator, where nobody leans on it. |
| How things fall, slide, roll, turn and hit each other | Tested | `engine/src/motion.rs` | About 30 cases, nearly all exact, such as a box sliding down a slope. In `motion.rs` | Yes. Every design is run in the simulator, once nothing else is wrong with it. |
| Swinging and bouncing in its own time | Tested | `mounts`, `engine/src/motion.rs` | The exact swing of a hanging rod, and examples from Rao and Thomson. In `benchTurning` and `motion.rs` | Only when asked. The simulator swings things as they would, but doesn't say how long a swing takes. |
| Balancing something that turns | Tested | `balance`, `tryweight` | ISO 21940-11 through two calculators, and a university's worked examples. In `benchTurning` | Only when asked. |
| The notes a frame rings at | Tested | `engine/src/frame.rs` | Blevins' and Rayleigh's sums for bars. In `frame.rs` | No. Ready-made machines with a strength test get it by themselves. Nobody can ask for it yet. |
| Soft feet that keep the shaking in | Tested | `mounts` | Rao, Thomson and the US Army's manual TM 5-805-4. In `benchTurning` | Only when asked. |
| Shaking at any speed, a floor that shakes, and shafts that whip | Tested | `engine/src/shake.rs`, `src/bench/sim/shake.ts` | NAFEMS tests 5H and 5R, Rao, Thomson, Vierck and Irvine. In `shake.rs` and `benchTurning` | No. Nothing uses it yet. |
| How much shaking is too much for a machine | Tested | `shaking` | ISO 10816-1's bands, and Newport's and Sensemore's conversions. In `benchTurning` | Only when asked. |
| How loud it is, and what that does to ears | Tested | `noise`, `ears`, `quietbox` | Tables from HSE, NIOSH and the Ministry of Defence, and TM 5-805-4. In `benchTurning` | Only when asked. For the one box that somebody measured, `quietbox` promises 10 to 24% too much. |

## Strength

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Frames, with loose or stiff corners | Tested | `engine/src/frame.rs`, `engine/src/struts.rs` | A shelf, a portal frame, and the ten-bar truss that many people have solved. In `frame.rs` and `struts.rs` | No. Ready-made machines with a strength test get it by themselves. Nobody can ask for it yet. |
| Stress and stretch in a solid part | Tested | `engine/src/field.rs` | A pulled bar, a bent bar, Peterson's plate with a hole, and what CalculiX says about a plate and a bracket. In `field.rs` and `side.rs` | No. Ready-made machines with a strength test get it by themselves, and so do printed arms and legs that carry a load. |
| Bending | Tested | `beam` | Shigley 4-10 and 4-13, and the standard formulas. In `benchLife` | Only when asked. Things made from scratch get their thickness from a bending sum of their own. |
| How far a bar sags | Tested | `beam` | Shigley 4-10 and 4-13, and the standard formulas. In `benchLife` | Only when asked. |
| How steeply a bent bar leans at its ends | Missing | Nothing | Nothing | No. |
| Twisting | Tested | `shaft`, `engine/src/frame.rs` | Shigley 7-1, and Timoshenko and Goodier's table for flat bars. In `benchLife` and `frame.rs` | Only when asked. |
| Thin pipes and tanks | Tested | `tank` | Worked examples for ASME VIII-1. In `benchWarm` | Only when asked. |
| Thick pipes and rings | Tested | `pressfit`, `tank` | Shigley 3-110 and 3-117, and Lamé's exact answer. In `benchLife` and `benchWarm` | Only when asked. |
| Domes and round ends | Tested | `dome`, `tank` | Megyesy's handbook, Timoshenko and Gere, and worked examples for ASME VIII-1. In `benchWarm` | Only when asked. |
| Flat plates, round and square | Tested | `plate` | Timoshenko's tables and Machinery's Handbook. In `benchWarm` | Only when asked. Plates with holes or ribs aren't covered. |
| Legs that bow out sideways | Tested | `column`, `engine/src/frame.rs` | Shigley 4-108 and 4-109, and Euler's exact answer. In `benchLife` and `frame.rs` | Only when asked. |
| Stress that piles up at holes, steps and corners | Tested | `shaft`, `src/bench/lab/life.ts`, `engine/src/field.rs` | Peterson's and Shigley's charts, and what CalculiX says about a hole and a rounded corner. In `benchLife`, `field.rs` and `side.rs` | Only when asked. A design's part is judged by its stress averaged over 2 mm. Beside a hole that's 10 to 40% less than the highest, and the smaller the hole the more it leaves out. |
| The ways a part gives out: worn by use, sagging for years, or a knock | Tested | `fatigue`, `creep`, `drop` | Shigley, makers' creep charts, and the University of New Mexico on knocks. In `benchLife` | Only when asked. |
| Brittle things pulled two ways at once | Missing | Nothing | Nothing | No. |
| A crack that grows until the part snaps | Tested | `prove` | Atlas of Engineering's exercises 5 and 18, MIT 2.002, and a cracked plate worked out on Wikipedia. In `benchLasting` | Only when asked. |
| Bending and twisting at once | Tested | `shaft`, `engine/src/field.rs` | Shigley 7-1 and 7-5. In `benchLife` and `field.rs` | Only when asked. |
| The biggest and smallest stress at a spot, and which way they run | Missing | Nothing | Nothing | No. |
| Loads that come back thousands of times | Tested | `fatigue`, `life` | Shigley 6-1 to 6-63, and ASTM E1049's way of counting a jumbled load. In `benchLife` | Only when asked. Machines that record the loads on their joints get it by themselves. |
| How much strength to keep in hand | Tested | `src/bench/materials/rules.ts` | Printed strengths divided by hand, such as steel's 235 by 1.67. In `benchMaterials` | Yes. There's one rule for each family of materials. |

## Heat and engines

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Where heat and work go | Tested | `warmup`, `heats`, `squeezegas` | OpenStax College Physics, Cengel and Boles, and NIST's tables. In `benchWarm` | Only when asked. Cases with electronics in them get a heat check of their own by themselves. |
| The most that any fridge or engine could do | Tested | `heatpump`, `steamcycle` | Carnot's exact limit, and OpenStax 15.5. In `benchWarm` and `benchCovers` | Only when asked. |
| How much heat steam carries, and how much of it can do work | Tested | `boil`, `steam`, `steamcycle` | The check values of IAPWS-IF97, and Cengel's steam tables. In `benchWarm` | Only when asked. |
| Petrol and diesel engines | Tested | `pistonengine` | Cengel and Boles 9-2 and 9-3, and what Honda, Yanmar and Kohler say theirs give. In `benchWarm` | Only when asked. What a real one gives is a fair guess. For Kohler's, which it wasn't set by, it's 13% low. |
| Steam engines, all the way round | Tested | `steamcycle` | Cengel and Boles 10-1, and Moran and Shapiro 8.1 and 8.2. In `benchWarm` | Only when asked. |
| Gas turbines | Tested | `gasturbine`, `engine/src/aero.rs` | Cengel and Boles 9-5 to 9-7, and a JetCat model engine's data sheet. In `benchWarm` and `aero.rs` | Only when asked. |
| Fridges and heat pumps | Tested | `heatpump`, `peltier` | Data sheets from Secop, Stiebel Eltron, Tecalor, Ferrotec and Hebei. In `benchWarm` | Only when asked. What a real one does comes out within 13% of those sheets. |
| What the gas does on its way round a fridge | Missing | Nothing | Nothing | No. |
| Passing heat from one flow to another | Tested | `exchanger` | Incropera 11.1, 11.3 and 11.4, Cengel 11-9 and Geankoplis 4.5-4. In `benchWarm` | Only when asked. |

## Water and air

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| How heavy and how thick water and air are | Tested | `src/bench/lab/book/flow.ts` | IAPWS and Kell for water, the standard atmosphere of 1976 for air. In `benchFlow` | Only when asked. Every sum about flow uses them. Oil is one common sort, and only a fair guess. |
| Flow through a pipe, a hole or a jet | Tested | `pipeflow`, `hammer`, `drain`, `jet` | Crane TP-410, Cengel and Cimbala, de Nevers and Subramanya. In `benchFlow` | Only when asked. How far a jet reaches is a fair guess. |
| Pipes that branch and join | Tested | `src/bench/sim/pipes.ts`, `engine/src/pipes.rs` | EPANET's own answer for its example network, and Hardy Cross by hand. In `benchFlow` and `pipes.rs` | No. Nothing uses it yet. |
| Smooth flow or tumbling flow | Tested | `pipeflow`, `skinlayer` | Exact answers for smooth flow, and Colebrook's rule for the rest. In `benchFlow` | Only when asked. |
| The slow layer next to a surface | Tested | `skinlayer` | Anderson 4.7 to 4.9, and Subramanya 8.6 to 8.15. In `benchFlow` | Only when asked. |
| Fast gas through a nozzle or a hole | Tested | `nozzle`, `airhole` | Cengel and Cimbala 12-5 and 12-6, Anderson 10.1 to 10.5, and NACA report 1135. In `benchFlow` | Only when asked. |
| Fast gas that rubs or warms up along a pipe | Missing | Nothing | Nothing | No. |
| A shock straight across the flow | Tested | `shock` | NACA report 1135, and Anderson 3.4. In `benchFlow` | Only when asked. |
| Slanting shocks, and air that spreads round a corner | Tested | `wedge`, `corner` | NASA Glenn's study of a wedge, and Cengel and Cimbala 12-10 and 12-11. In `benchFlow` | Only when asked. |
| Balls and round bars in a stream | Tested | `drag`, `fall`, `engine/src/fluid.rs` | Clift, Grace and Weber, Williamson, and Nakka's parachutes. In `benchFlow` and `fluid.rs` | Only when asked. |
| How hard air and water push back | Tested | `drag`, `windpush` | Hoerner, a published drag library, and EN 1991-1-4 for signs. In `benchFlow` | Only when asked. Model planes and rockets have a wind tunnel of their own to run. |
| Water wheels and wind turbines | Tested | `hydro`, `windpower` | Cengel and Cimbala 14-14, Masters 6.10, and Betz's exact limit. In `benchFlow` | Only when asked. |
| Pumps | Tested | `pump`, `suction`, `pumpspeed` | Maurer 7.3, Schaschke 9.10, Crane 7.32 to 7.34, and de Nevers 10.2. In `benchFlow` | Only when asked. |
| Which kind of wheel a pump needs | Tested | `wheelkind` | Wassgren, Cengel and Cimbala 14-9, and Fox and McDonald 10.6. In `benchFlow` | Only when asked. |
| The shape of the blades in a pump or a turbine | Missing | Nothing | Nothing | No. |

## Wings

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| How much a wing lifts and how much it drags | Tested | `wing` | Anderson 5.2, Cengel and Cimbala 11-5, and the Cessna 172's handbook. In `benchFlow` | Only when asked. Aircraft drawn up from a mission get a check like it by themselves. |
| The pressure over a wing | Tested | `engine/src/euler.rs` | Lamb's egg, and a NACA 0012 at Mach 0.8. In `euler.rs` | Only when asked. Only for designs with wings, and it takes about 15 seconds. It puts the shock at Mach 0.8 a little too far forward. |
| The point a wing's lift swings about | Tested | `balancepoint` | Raymer's method, Model Aviation's sum, and the engine's own wing. In `benchFlow` | Only when asked. Aircraft drawn up from a mission get it by themselves. |
| Where on a wing section the lift acts | Tested | `wing` | Exact: a quarter of the way back on a flat board, and halfway on a curved one that lies level. In `benchCovers` | Only when asked. |
| Wings faster than sound | Tested | `fastwing`, `engine/src/euler.rs` | Anderson 9.11, Ackeret's exact line, and Stewart's delta wings. In `benchFlow` and `euler.rs` | Only when asked. |
| How the lift is spread along a wing | Tested | `engine/src/aero.rs` | NACA report 572, tables II and III. In `benchCovers` and `aero.rs` | No. Aircraft drawn up from a mission get it by themselves. Nobody can ask for it yet. |

## Tanks

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Walls and ends by the rule books | Tested | `tank` | Worked examples for ASME VIII-1, and an air receiver by EN 13445-3. In `benchWarm` | Only when asked. By the European book it does only the wall and round ends, and only the wall is held to a published answer. |
| Holes and pipe necks in a tank | Tested | `opening` | Paget Equipment's sample sum, and Power Engineering 2A1, example 20. In `benchWarm` | Only when asked. |
| Bolted lids and rings | Tested | `flange`, `gasket` | Pressure Vessel Engineering's worked flange, ASME's appendix 2 by hand, and Garlock. In `benchWarm` | Only when asked. Only one published flange was found to hold it to. |
| Legs, saddles and brackets on a tank | Missing | Nothing | Nothing | No. |
| Sorting a tank's stresses into kinds | Missing | Nothing | Nothing | No. |
| Adding up all the loads on a tank at once | Missing | Nothing | Nothing | No. |

## Materials

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Plain steel | Words only | `src/bench/materials/metals.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has mild steel, box section, galvanised sheet, spring steel and silver steel. |
| Low-alloy and alloy steel | Missing | Nothing | Nothing | No. Only `preheat` knows one, for welding it. |
| Stainless steel | Words only | `src/bench/materials/metals.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has 304 and 316. |
| Cast iron | Missing | Nothing | Nothing | No. |
| Nickel alloys | Missing | Nothing | Nothing | No. |
| Zinc alloys for casting | Missing | Nothing | Nothing | No. |
| Copper, brass and bronze | Words only | `src/bench/materials/softmetals.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has six kinds. |
| Aluminium | Words only | `src/bench/materials/metals.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has 6082, extrusions, 5083, 1050 and 7075. |
| Titanium | Words only | `src/bench/materials/softmetals.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has grade 5. |
| Plastics | Words only | `src/bench/materials/plastics.ts` | Every number has the page it came from. In `benchMaterials` | Yes. The library has sheets, bars and films. Prints are in `prints.ts`. |
| Where a piece of material came from | Missing | Nothing | Nothing | No. |
| Rust, and two metals that eat each other | Tested | `rust`, `unlike` | EN 1993-5, ISO 9224 and MIL-STD-889. In `benchLasting` | Only when asked. Materials that wouldn't last outdoors are left out by themselves. |

## Machine parts

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Bolts and screws under load | Tested | `bolt`, `boltgroup` | Shigley 8-7, 8-12, 8-47, 8-53 and 8-69. In `benchLife` | Only when asked. Designs worked out from their jobs check every bolt by themselves. |
| Bearings, and how long they last | Tested | `bearing`, `roller`, `bush` | Examples from JTEKT, NSK and Shigley, and ISO 281. In `benchLife` and `benchTurning` | Only when asked. |
| Rubbing, gripping and slipping | Tested | `slip`, `capstan` | Engineering ToolBox, RMIT's exercises, and the exact sum for a rope round a post. In `benchTurning` | Only when asked. The simulator has rubbing in it all the time. Only `bush` says how fast something wears away. |
| Gears | Tested | `gear`, `geartrain`, `planetary`, `rack`, `worm` | Shigley 14-2 and 14-3, KHK, CodeCogs, Firgelli and NPTEL. In `benchLife` and `benchTurning` | Only when asked. |
| Seals | Tested | `oring`, `lipseal` | Machinery's Handbook, Parker, Freudenberg and SKF. In `benchWarm` | Only when asked. The gap a ring can bridge was set from the same table it's compared with. |
| Which rubber stands up to what | Words only | `rubber` | Nothing published | Only when asked. It looks it up in a table. |
| Joining the ends of two shafts | Tested | `coupling` | KTR, Lovejoy, Timken, and Elesa and Ganter. In `benchTurning` | Only when asked. |
| Cams | Tested | `cam` | Machinery's Handbook, and exact sums. In `benchTurning` | Only when asked. |
| Clutches and brakes | Tested | `clutch`, `bandbrake`, `stopping` | CodeCogs, Dunn, Bhandari and OpenStax. In `benchTurning` | Only when asked. |
| Pulleys, belts, chains and ropes | Tested | `belt`, `chain`, `hoist` | Shigley 17-2, Machinery's Handbook, Tsubaki, and Crosby and Lobben on hoists. In `benchLife` and `benchTurning` | Only when asked. |
| Which kind of drive to use | Words only | `whichdrive`, `whichslide` | Nothing published | Only when asked. It works out every kind and puts them in order. No published answer settles which is best. |

## Quality, chance and planning

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Running a quality system | Words only | `src/bench/machine/papers/brief.ts` | Nothing published | Yes. Every design's folder has a list of tests to do, except for food. There's nothing beyond that. |
| Trying out settings in a planned way | Tested | `trials` | Box, Hunter and Hunter's pilot plant, Montgomery, and NIST's handbook. In `benchLasting` | Only when asked. |
| Watching for a process that drifts | Tested | `batch` | NIST 6.3.2.2 and 6.3.3.1, and Oregon State's boards. In `benchLasting` | Only when asked. |
| How many come out too big or too small | Tested | `outside` | NIST 6.1.6, OpenStax 6.2, and Oregon State's boards. In `benchLasting` | Only when asked. |
| The odds that so many out of so many fail | Tested | `sure`, `enough` | NIST 7.2.4.1, an overbooked plane, and tables of tests without a failure. In `benchLasting` | Only when asked. |
| Things that break now and then, by chance | Tested | `spares` | A published table of spares, and exact sums. In `benchLasting` | Only when asked. |
| How likely it is to keep working | Tested | `src/bench/lab/risk/trees.ts`, `src/bench/lab/risk/lasting.ts` | NASA's fault trees, and published fits of how long things lasted. In `benchRisk` | Yes. Anything with something in it to break down. How often each part fails is mostly a fair guess, so the chances are too. |
| What could go wrong, and what to do about it first | Tested | `src/bench/lab/risk/rows.ts`, `src/bench/lab/risk/scores.ts` | The car makers' table of what comes first (AIAG and VDA). In `benchRisk` | Yes. |
| Sharing the work between people and machines | Tested | `order` | Two problems from PSPLIB, whose shortest plans are known: 43 and 47 days. In `benchLasting` | Only when asked. |
| Which jobs hold up all the rest | Tested | `order` | Hendrickson 10-2 and 10-3, and Hillier and Lieberman. In `benchLasting` | Only when asked. |
| A chart with a bar for every job | Missing | Nothing | Nothing | No. `order` works out when each job starts and ends, but nothing draws it. |
| Printing a part to try it out | Tested | `src/bench/machine/papers/bed.ts`, `engine/src/mesh.rs` | The props under a table with one leg, and a wall 1.2 mm thick. In `benchPapers` and `mesh.rs` | Yes. Anything that's printed gets it. |
| Doing the same job for less money | Tested | `worth` | Published examples: a burger, a car, a pen and a pencil. In `benchLasting` | Only when asked. |

## Joining, checking and coating

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Settings for each way of welding | Tested | `welding`, `preheat` | Miller, ESAB, AWS D1.1, and EN 1011-2 from four sources. In `benchLasting` | Only when asked. |
| How strong a weld in a corner is | Tested | `weld` | Shigley 9-1, 9-9, 9-17 and 9-25. In `benchLife` | Only when asked. |
| How strong the other kinds of weld are | Missing | Nothing | Nothing | No. The signs for edge to edge, plug and spot welds are there. How strong they are isn't. |
| The signs for welds and smooth faces on a drawing | Tested | `src/bench/machine/papers/marks.ts` | The sizes in ISO 1302, and ISO 2553's signs read out in words. In `benchLasting` | No. No drawing uses them yet. |
| Faults in a weld, and which ones matter | Tested | `weldcheck` | The limits in ISO 5817. In `benchLasting` | Only when asked. |
| Keeping records of welds and who made them | Missing | Nothing | Nothing | No. |
| Finding cracks by eye, dye, magnet, sound and X-ray | Tested | `findfault` | NASA-STD-5009's table 2, and the FAA's trials by eye. In `benchLasting` | Only when asked. |
| Painting | Tested | `paint` | World of Corrosion's paint systems, and a paint maker's data sheet. In `benchLasting` | Only when asked. |
| Coating steel with zinc | Tested | `zinc`, `sendaway` | American, Australian and British galvanizers' tables, and ISO 1461. In `benchLasting` | Only when asked. |
| Hard chrome | Tested | `sendaway` | A worn rod built up again, worked out by mechcodex, and ASTM B850's hours in the oven. In `benchLasting` | Only when asked. |
| Lining with rubber | Words only | `sendaway` | Nothing published | Only when asked. It gives the usual thickness and corners. |
| What the words of metalworking mean | Missing | Nothing | Nothing | No. |
<!-- /tables -->

## Shops

| Topic | How sure | What works it out | What it's held to | Does every design get it? |
| --- | --- | --- | --- | --- |
| Layout and reach across bays | Tested | `src/bench/lab/shop/layout.ts`, `engine/src/reach.rs` | The 4 × 13 bay grid, the reach kernel's known answers in `engine/tests/reach.rs`, and the brief's clearances. In `tests/shopLayout.test.ts` | Only when asked: shop designs, through `start_shop` and `check_design`. |
| Power distribution | Tested | `src/bench/lab/shop/power.ts` | The reference 37-circuit chopshop schedule and the brief's supply limits. In `tests/shopPower.test.ts` | Only when asked: shop designs. |
| Room air and heat | Tested | `src/bench/lab/shop/air.ts`, `engine/src/room.rs` | The room-air kernel's known answers in `engine/tests/room_air.rs` and the heat balance from the brief. In `tests/shopAir.test.ts` | Only when asked: shop designs. |
| Production run | One design only | `src/bench/lab/shop/run.ts` | The reference shift and its fixtures; cycle times are illustrative. In `tests/shopRun.test.ts` | Only when asked: shop designs, through `schedule_run`. |
| Industrial safety case | Words only | `src/bench/lab/shop/safety.ts` | The stop budget arithmetic and the brief's limits; missing evidence fails by name. In `tests/shopSafety.test.ts` | Only when asked: shop designs. A design screen, not a certification. |
| Facility cost | Words only | `src/bench/lab/shop/cost.ts` | Price placeholders until quotes arrive; `record_quote` marks quoted lines. In `tests/shopCost.test.ts` | Only when asked: shop designs. |

## What's missing

Nothing works these out:

<!-- missing -->
- **Starting out**: testing a small model first, with groups of numbers that have no units.
- **Strength**: how steeply a bent bar leans at its ends; brittle things pulled two ways at once; the biggest and smallest stress at a spot, and which way they run.
- **Heat and engines**: what the gas does on its way round a fridge.
- **Water and air**: fast gas that rubs or warms up along a pipe; the shape of the blades in a pump or a turbine.
- **Tanks**: legs, saddles and brackets on a tank; sorting a tank's stresses into kinds; adding up all the loads on a tank at once.
- **Materials**: low-alloy and alloy steel; cast iron; nickel alloys; zinc alloys for casting; where a piece of material came from.
- **Quality, chance and planning**: a chart with a bar for every job.
- **Joining, checking and coating**: how strong the other kinds of weld are; keeping records of welds and who made them; what the words of metalworking mean.
<!-- /missing -->

These gaps matter more than most of those:

- **Designs don't ask for the sums.** The Bench can balance a wheel, size a weld or say how fast steel rusts. A design with a fast wheel, a weld or bare steel in it still doesn't get those answers until somebody asks.
- **Some finished work isn't used.** Shaking at any speed, pipes that branch, letter fits and the signs for welds are tested, and nothing calls for them.
- **The sums know 136 of the library's 175 materials.** The other 39 are mostly cloth and cord. Nobody prints one of the figures they need, and the answer says which one.
- **`glue` isn't held to any published answer.** Neither is which drive to use.

## Answers to watch

These came out wrong on 24 December 2026, through the tools that AI apps use. Take a line away once it's fixed.

- **"An RC plane"** fails the Bench's own check. Its elevator is drawn in two pieces, so it can't be made as one part.
- **"A stand for a 400 mm globe"** comes out as a stand 150 mm long. It does say that it couldn't tell what the 400 mm was about, but it calls the stand finished.
