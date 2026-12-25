# Container Chopshop — design brief

- **Project:** container-chopshop — a robotic microfactory inside one 40 ft high-cube shipping container
- **Date:** 2026-12-25
- **Revision:** A
- **Status:** DRAFT — scope, priorities and hard limits not yet confirmed by the maker
- **Revision note:** A, issue 2 (2026-12-25): stacked two-tier station layout and central X/Z/R transfer axis added from SRC-05
- **Decision requested:** confirm the mission, the ranked trade-offs and the first demonstration below before 002-eng-prd starts

**Mission.** One insulated 40 ft high-cube container on a three-phase grid site, fitted with equipment we design ourselves to fit it, makes bespoke products on demand — from flat-pack furniture to drone structures to humanoid robot structures — in lights-out runs with robot material handling, from bought-in motors, batteries and actuators.

## 1. Basis and what the maker said

- **SRC-01** (2026-12-25): a shipping-container manufacturing facility that could create anything from drones to humanoid robots. Asks what equipment fits, heating and ventilation, power distribution, and how to make it fully robotic.
- **SRC-02** (2026-12-25, answers): fabricate structure and assemble — motors, batteries and actuators are bought in. Both a drone and a humanoid from day one in the same container. Fixed site, three-phase grid. One 40 ft high cube. Lights-out production with autonomous material handling. Budget not yet set.
- **SRC-03**: "The ideal is we design our own custom equipment for the container."
- **SRC-04**: "make everything from furniture through to humanoid robotics and everything in between. A true custom chopshop style system."
- **SRC-05**: if fully robotic, we need not think in 2D at human height — machines can be stacked on top of each other, with a robot arm on a central axis moving down the container between stations.
- **SRC-06**: maker's suggested design sequence — rough machine sizing, robot access to all machines, power distribution, cooling and ventilation, parts storage and supplies, then raise design fidelity bit by bit.

Gaps carried forward and not invented: humanoid height, drone class, throughput, launch process list, outdoor skid permission, budget, single never-traded goal.

Every number in this brief is a first-order estimate done by hand for sizing only. No quotes, no measurements.

## 2. User story, alternative, demonstration and scope

**User story.** A designer sends a CAD recipe for a custom product — a flat-pack stool, a drone frame set, a humanoid arm. Raw stock goes into a tray and the recipe is queued. The container runs with the doors closed and builds the kit. A person unpacks it, checks it and either assembles it or ships it.

**Alternative today.** A workshop with separate machines, one operator per machine, and a building around them. A garage or trailer fit-out is cheaper but not lights-out, and no off-the-shelf container workshop spans furniture to robots.

**First demonstration (proposed, for correction).** Stock trays loaded and a recipe queued before closing. One unattended 8 h run makes: one flat-pack furniture kit (plywood stool or side table), one drone frame kit, and one humanoid link set (machined links, printed shells, harnesses). In the morning the parts are inspected, the stool assembles by hand in 30 minutes, and the drone frame and humanoid links are measured against the drawings. Nobody opened the doors during the run.

**Eventual scope.** Bespoke one-offs and small batches: furniture, drone structures, humanoid structures, and "everything in between" (rovers, enclosures, brackets, machines). Each new product reuses the same process modules and recipes, not new machinery.

**Non-goals (proposed).** No upholstery or textile work, no paint, plating or powder coat (send out), no battery cell assembly, no motor winding or chip-level electronics, no mass production line, no finished object wider than 2.2 m or taller than 2.4 m (the door).

## 3. Scenarios

| ID | Scenario | Conditions and sequence | Duration | Success | On failure |
| --- | --- | --- | --- | --- | --- |
| SC-001 | Overnight lights-out run | Doors closed, interlocks armed, trays loaded, recipe queued. Scheduler starts; transfer robot moves trays to stations; machines cut, print and mill; robot moves work between stations; vision inspects every part; kits go to outbound trays. | 8–12 h | All kits complete and pass, zero door openings, zero manual interventions | Cell pauses in a safe stop, sends a notice, lists finished and unfinished parts; waits for a person to clear it |
| SC-002 | Furniture job | Designer sends flat-pack panel CAD (18 mm ply or MDF). Router cuts panels and holes; robot kitted; flat pack goes outbound. | ≤ 4 h | Panels within ±0.5 mm, kit complete with hardware, one person assembles it by hand in ≤ 30 min | Bad panel scrapped and logged; auto re-cut if stock remains |
| SC-003 | Drone build | Bought motors, ESCs, flight controller, battery. Frame cut from composite or aluminium plate, mounts printed, harness made, unit assembled, bench thrust test. | First unit ≤ 1 working day | Frame within drawing, bench thrust test passes, outdoor flight test passes | Failed part flagged and quarantined; fault logged |
| SC-004 | Humanoid build | Bought actuators, batteries. Aluminium links milled, shells printed, harnesses made, subassemblies built on a jig, hang test with joint sweep. | First unit ≤ 2 working days (two overnight runs) | Every joint reaches full range under load, mass within budget, unit stands on the test rig | Joint stall or overload stops the cell; part flagged |
| SC-005 | Human entry: loading, setup, maintenance | Cell halted and locked out, robot parked at the door end. Person opens door, loads trays, slides modules out for service, swaps tools, clears fault, closes door, re-arms. | ≤ 30 min typical | Corridor ≥ 600 mm clear, no exposure to stored energy or hot surfaces | Entry during a run trips the interlock and stops the cell |
| SC-006 | Fault or power loss | Mains lost or a module faults mid-run. | Instant | All motion stops ≤ 0.5 s, gravity axes locked, state saved, notice sent; resumes from last completed step on restart | No part damage or unsafe state; otherwise stop and flag |
| SC-007 | Climate | Outside 0–40 °C, all year. | Continuous | Inside 21 ± 3 °C, 30–55 %RH, extraction and make-up air running | Alarm and pause if out of range |
| SC-008 | Fire or battery thermal event | Smoke, heat or battery cabinet alarm. | ≤ 60 s to alarm | Power isolated, alarm raised, suppression fires, fire kept inside the container | Manual fire brigade call if not contained |
| SC-009 | New product family | A product never built before (e.g. a rover chassis) with a CAD recipe. | First accepted part in ≤ 1 working shift | Dry-run reach and fixture plan passes, first article accepted, no new machinery bought | Out-of-envelope part flagged before any cutting |

## 4. Constraints, numbers and trade-offs

### 4.1 The box (basis for every equipment size)

- 40 ft high cube: inside 12.03 × 2.35 × 2.70 m = 76.4 m³, 28.3 m² floor.
- After insulation (~60 mm walls and roof, 25 mm floor): about 11.9 × 2.2 × 2.55 m = 26 m² floor, 67 m³. The 2.2 m inner width and 2.55 m inner height set the design frame: stations become tall towers on two tiers either side of a central transfer axis (Section 4.2).
- Door opening about 2.34 m wide × 2.58 m high: the finished-product limit (NEED-022).
- Weight: ISO container payload ~26–28 t; floor rating and anchoring to confirm (R-01). Heavy modules sit on a steel subframe and are rated for floor loading.

### 4.2 Stacked three-dimensional layout and central transfer axis

Maker direction (SRC-05): the shop does not need to be laid out at human height in 2D. Because no person works at a bench during a run, stations stack vertically and a robot on a central axis travels down the container moving parts between them.

**Cross-section** (2.2 m wide × 2.55 m high):

- Centre corridor 0.9 m wide between station faces.
- Two racks, 0.65 m deep each (0.9 + 0.65 + 0.65 = 2.2 m).
- Two tiers per rack: lower 0.10–1.15 m (1.05 m clear), upper 1.20–2.50 m (1.30 m clear); shelves adjustable in 50 mm steps.
- Frontage: 11.9 m less 1.0 m end zones = 9.9 m of bays per side per tier. At 0.75 m bay width: 13 bays × 2 sides × 2 tiers = **52 bays** of 0.75 × 0.65 × 1.05–1.30 m (some bays are tray storage, not machines).

**Tower modules, not benches.** Each station is shaped for the robot: vertical panel router (sheet stood upright, ~0.7 × 0.5 × 2.4 m), compact 5-axis mill tower on the lower tier, printer towers, vertical tray racks, tall cure oven.

**Central transfer axis.** A self-supporting steel gantry down the centre line: X rail 10 m at 1.5 m/s, Z lift carriage with 1.4 m travel at 0.5 m/s, rotary base R (±180°), carrying one 6-axis arm (1.3 m reach, 12 kg class; 20 kg preferred).

- Reach check: worst bay corner is 0.45 m (half corridor) + 0.65 m (rack) = 1.10 m lateral; the Z carriage sets the height, so a 1.3 m arm has ≥ 0.2 m margin.
- Cycle check: one transfer (pick, move up to 6 m along the rail, place) ≈ 15–25 s → ~1,100–1,900 transfers per 8 h run; the demo needs ~100–300.
- Sheet mass check: an 18 mm, 2.44 × 1.22 m ply sheet is ~36 kg, too heavy for a 12 kg arm. Sheets go to a dedicated vacuum sheet loader on the gantry, or the arm is uprated to 20–35 kg. Everything else moves on trays ≤ 12 kg.

**Structure and loads.** A bolted steel rack frame inside the container carries both tiers; it is not hung from the roof or walls (the roof is thin, the walls carry little). Base plates spread loads onto the floor cross-members. Frame plus machines estimate ~5 t against ~26–28 t payload, but floor rating and anchoring must be confirmed (R-01).

**Heat.** Warm air rises and the upper tier sits next to its own machines: supply cool air low in the corridor, extract at the ceiling and locally at upper-tier machines; check the top-to-bottom difference (NEED-028).

**Service.** The robot parks at the door end; modules slide out as drawers into the 0.9 m corridor. Heavy machines (mill, oven) stay on the lower tier. Top-tier slide-out modules keep under 80 kg or get a lift assist. People enter only at the door end in setup mode (SC-005).

### 4.3 Power (first-order, ±30 %)

| Load group | Connected kW | Diversified kW |
| --- | --- | --- |
| Cut & machine (router, mill, extraction) | 16 | 8 |
| Additive (4 stations) | 6 | 4 |
| Form & weld | 14 | 6 |
| Composite (oven, extraction) | 11.5 | 5 |
| Electronics (placement, reflow, extraction) | 9 | 4 |
| Assembly & handling (3–4 cobots, gantry/rail, storage lifts, grippers) | 14 | 8 |
| Inspection & test | 4 | 1.5 |
| Lighting, controls, network | 2 | 1.5 |
| HVAC + make-up air | 10 | 5 |
| Compressor (outdoor skid) | 11 | 4 |
| **Total** | **97.5** | **47** |

- 400 V three-phase, 125 A = 86.6 kVA ≈ 78 kW: fits the 47 kW diversified load but not everything at once. Target 160 A (111 kVA) for starting margin; 125 A is the minimum; site service is a blocker (BL-01).
- Distribution: main switch and lockable disconnect at the door, separate protected circuits per module, 24 V safety and control bus, emergency-stop chain across every module, sub-metering per module.
- Roof solar: 29.7 m² gross, ~24 m² usable = ~4.8 kWp = ~5,000 kWh/yr. An 8 h run at ~30 kW uses ~240 kWh. Solar covers only about a tenth of one day — it cannot run the shop; grid is the supply.

### 4.4 Heat and ventilation (first-order)

- Insulated volume ~65 m³. General ventilation 8 air changes per hour ≈ 520 m³/h.
- Local exhaust at every source: wood and aluminium dust 1,500–2,500 m³/h, welding fume ~1,000, composite/resin ~800, soldering ~200 per bench. Total exhaust ~4,500 m³/h → make-up air unit with heat recovery (75 % recovery cuts 30 kW winter heating load to ~7.5 kW).
- Internal heat: machines turn 60–80 % of electrical input into heat. At a full 48 kW diversified load that is ~25–35 kW of cooling needed — 2–3 units totalling ~30 kW cooling, with redundant capacity for the electronics zone. Insulation gain/loss (50 mm PIR, U ≈ 0.45 W/m²K) is under 1 kW either way.
- Stacking adds stratification: supply cool air at low level in the corridor, extract at the ceiling and at upper-tier machines; top-to-bottom difference accepted up to 4 K (NEED-028).
- Control: 21 ± 3 °C, 30–55 %RH. Slightly positive pressure in the electronics and assembly zones with HEPA supply air; wood/Al/carbon dust must never cross into electronics. Dust collectors are explosion-rated for wood and aluminium dust (R-06).
- Fire: smoke and heat detection; clean-agent or water-mist suppression; lithium battery storage in a dedicated fire-rated cabinet; automatic power isolation on alarm (SC-008).

### 4.5 What "custom equipment" means here

Design ourselves: the two-tier rack, frames, enclosures, tower modules, motion axes and rails, the X/Z/R gantry, fixturing, tool changers, tray and storage system, controls, the job scheduler, and the safety chain. Buy the proven cores: spindles, servo motors and drives, robot arms or robot joints, cameras, PLC/industrial PC, sensors, safety relays and scanners, extraction fans, compressor, heat pump. Designing a spindle or a robot arm from scratch is not assumed for revision A — confirm (U-06).

### 4.6 Ranked trade-offs (proposed, to confirm)

1. **Fits one 40 ft container and ≤ 160 A three-phase** — the never-traded premise.
2. **Lights-out with autonomous handling** — the point of the project.
3. **Breadth: furniture + drones + humanoids from day one** — traded against depth per process: container-sized custom modules have smaller envelopes than dedicated shop machines (e.g. mill envelope ~600 × 400 × 300 mm instead of a full machining centre). Stacking doubles the station frontage — 52 bays on two tiers instead of about 26 on one — at the cost of a rack, a service plan and stratification control.
4. **Custom equipment** — traded against schedule and the safety case per module.
5. **Budget** — not yet set; enters as a blocker.

**Hardest trade.** "Bespoke anything" means new fixtures and recipes for every job, while lights-out automation only pays off on repeatable recipes. Resolution proposed: automate the machine-side steps (loading, transfer, cutting, printing, inspection, kitting) from a recipe, and let a person do only the once-per-job setup (tray loading, fixture choice, final assembly). A job that needs no person inside is a job the scheduler can re-plan; SC-009 checks the boundary.

### 4.7 Hazards and forbidden uses

- **Forbidden:** any person inside while the cell is armed; running with extraction failed or filters bypassed; unattended charging of loose lithium batteries (cabinet only); defeating or reaching over interlocks; products wider or taller than the door; food or textile work.
- **Hazards:** wood and aluminium dust (combustible/explosive), carbon fibre dust (conductive, respiratory), resin and solvent vapours (sensitising), welding fume and UV, soldering fume, laser radiation (Class 1 enclosure if a laser is fitted), lithium thermal runaway, 400 V and stored energy, compressed air, hot oven and heated beds, robot pinch and crush, rotating tools, noise, confined space, falling objects and work at height when servicing the upper tier.

## 5. Candidate needs

| NEED | Scn | Outcome | Measure | Dir | Target | Limit | Pri | Reason | Proposed check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| NEED-001 | SC-001 | Unattended run length | h with no door opening | min | 12 | 8 | must | SRC-02 | Timed run, door log |
| NEED-002 | SC-001 | Work per 8 h run | kits | min | 1 humanoid link set + 5 drone frames + 1 furniture kit | 1 humanoid link set | should | SRC-02, SRC-04 | Dry run with cycle-time log; confirm in PRD |
| NEED-003 | SC-002 | Panel routing envelope | mm | min | 2500 × 1250 | 2440 × 1220 | must | Flat-pack sheet | Test cut |
| NEED-004 | SC-003, SC-004 | Metal machining envelope | mm | min | 600 × 400 × 300 | 450 × 300 × 200 | must | Humanoid links, drone brackets | Test block |
| NEED-005 | SC-004 | Metal machining accuracy | mm | max | ±0.05 | ±0.10 | should | Joint bores and alignment | Coupon on CMM |
| NEED-006 | SC-001 | Robot payload per lift | kg | min | 25 | 10 | must | Sheet, kit and link handling | Load test at full reach |
| NEED-007 | SC-001 | Station coverage by transfer robot | % of bays | min | 100 | 100 | must | All 52 bays auto-served | Reach and layout study |
| NEED-008 | SC-001 | Transfers done without a person | % of transfers | min | 100 | 90 | must | SRC-02 | Run log of manual interventions |
| NEED-009 | SC-001 | Stock and work-in-progress storage | trays | min | 40 | 20 | must | One 8 h run | Layout count |
| NEED-010 | SC-005, SC-009 | Recipe changeover between families | h | max | 2 | 8 | should | Chopshop flexibility | Timed changeover |
| NEED-011 | SC-005 | Clear walkway with modules stowed | mm | min | 600 | 500 | must | Loading and maintenance | Layout drawing |
| NEED-012 | SC-001 | Electrical service | A at 400 V 3ph | max | 125 | 160 | must | Site grid | Load schedule, site survey |
| NEED-013 | SC-001 | Connected load | kW | max | 90 | 125 | must | Grid feed size | Load schedule |
| NEED-014 | SC-007 | Internal temperature, outside 0–40 °C | °C | range | 21 ± 3 | 15–30 | must | Electronics, robots, resin | 72 h logging, summer and winter |
| NEED-015 | SC-007 | Relative humidity | %RH | range | 30–55 | 20–70 | must | Electronics, wood, resin | Logger |
| NEED-016 | SC-001, SC-007 | Fume and dust capture | pass/fail | — | No visible escape, exposure below limits | Same | must | Health | Smoke test and air sampling |
| NEED-017 | SC-008 | Fire detection and suppression | s | max | Alarm ≤ 60, auto isolate and suppress | Same | must | Li-ion, dust | Smoke test and design review |
| NEED-018 | SC-006 | Safe stop | s | max | Motion stopped ≤ 0.5 after e-stop, interlock or power loss | Same | must | Safety | Measured stop-time test |
| NEED-019 | SC-005 | Module removal through door | kg per piece | max | Every module breaks down to ≤ 250 kg pieces | — | should | Site assembly and swaps | Design review |
| NEED-020 | SC-001 | Noise outside container | dBA at 3 m | max | 60 | 70 (confirm local limit) | should | Site | Sound meter |
| NEED-021 | SC-001 | Compressed air | bar, L/min | min | 7 bar dry, 400 L/min, 100 L receiver | — | should | Tools, actuators, printers | Flow test |
| NEED-022 | SC-001 | Finished product fits door | m | max | 2.2 W × 2.4 H × 3.0 L | 2.3 W × 2.5 H × 6.0 L | must | Door opening | Door gauge |
| NEED-023 | SC-001 | Roof solar contribution | kWp | min | 4 | 0 | could | Roof area | Roof fit check |
| NEED-024 | all | Build cost ceiling | USD | max | TBD | TBD | must | Budget unset (BL-03) | Maker sets |
| NEED-025 | SC-001 | Station bays on the two-tier rack | bays | min | 48 | 40 | should | 52 planned | Layout check |
| NEED-026 | SC-001 | Transfer arm reach margin at worst bay corner | m | min | 0.2 | 0.05 | must | 1.10 m lateral, Z sets height | Reach study |
| NEED-027 | SC-001 | Transfer cycle time | s per move | max | 20 | 30 | should | ~1,100–1,900 moves per run | Timed dry run |
| NEED-028 | SC-007 | Top-to-bottom air temperature difference | K | max | 4 | 8 | should | Upper-tier heat, stratification | 72 h logging at three heights |
| NEED-029 | SC-005 | Upper-tier slide-out module mass | kg | max | 80 | 120 | should | Two-person or lift service | Design review |

**Qualitative pass criteria.**
- QC-01: a product family never built before goes from CAD recipe to first accepted part in one working shift (SC-009).
- QC-02: a job queued at closing is finished by opening with nobody inside (SC-001).
- QC-03: the people who run it need no trade skill beyond loading trays and pressing start (SC-005).

## 6. Unknowns

| ID | Question | Impact | Evidence needed | Who decides | Type |
| --- | --- | --- | --- | --- | --- |
| BL-01 | Site service: voltage, amperage, spare capacity | Equipment list and cost | Electrician site survey | Maker / site owner | Blocker |
| BL-02 | Is an outdoor utility skid (compressor, dust extraction, condenser, suppression) allowed? | Floor, heat, noise | Site plan and permission | Maker | Blocker |
| BL-03 | Budget ceiling for fit-out including failed iterations | Module quality, robot count, scope | Maker | Maker | Blocker |
| BL-04 | Humanoid scale, drone class, furniture types for the first demo | Machine envelopes, power | Maker decision | Maker | Blocker |
| BL-05 | Launch processes: welding, composites, PCB assembly, sheet metal? | HVAC, power, space, safety | Maker decision | Maker | Blocker |
| U-06 | Custom scope: build machine modules around bought cores, or also design spindles, arms and drives from scratch? | Schedule, cost, risk | Maker decision | Maker | Blocker |
| U-07 | Where "anything" stops: upholstery, paint, large steel, battery packs | Equipment list boundary | Maker decision | Maker | Research |
| R-01 | Container floor rating and anchoring rules | Foundation, heavy module placement | Container certificate, structural engineer | Engineer | Research |
| R-02 | Permitting and fire code for a container workshop, Li-ion storage, dust | Layout and suppression choice | Local authority | Maker | Research |
| R-03 | Noise limit at site boundary | Enclosure and extraction design | Local ordinance | Maker | Research |
| R-04 | Standards for custom machines: ISO 12100 risk assessment, ISO 13849 safety control, IEC 60204-1 electrical, ISO 10218-1/2 robots, ISO/TS 15066 collaborative, NFPA 652/654 dust (or local) | Design requirements per module | Standards review | Engineer | Research |
| R-05 | Cycle time and heat loss per module | Throughput and cooling target | Module model in 003 | Engineer | Research |
| R-06 | Wood dust explosion risk, aluminium and carbon dust handling | Extraction design | Specialist advice | Engineer | Research |

## 7. Questions for 002-eng-prd

1. What is the smallest set of process modules that covers flat-pack furniture, drone structures and humanoid structures, and what floor area and power does each take?
2. What are the measured cycle time and heat output of each module, and therefore the realistic work per 8 h run?
3. Does the stacked two-tier rack with an X/Z/R gantry arm pass the reach, payload, cycle, structure, heat and service checks — and how are sheets (36 kg) and upper-tier modules handled?
4. What site electrical service, outdoor skid and fire strategy are required, and what do they cost?
5. What are the dust, fume and make-up air requirements by contaminant, and the thermal control to hold 21 ± 3 °C and 30–55 %RH?
6. What safety case does each custom module need under the applicable standards (ISO 12100, ISO 13849, IEC 60204-1, ISO 10218, NFPA 652/654)?
7. What is the first product demo and what acceptance test proves the container works end to end?

## 8. Design approach

Maker's suggested order (SRC-06): rough machine sizing → robot access to every machine → power distribution → cooling and ventilation → storage and supplies → raise fidelity bit by bit. That is the right spine. The one correction: it is a loop against shared budgets, not a one-way chain — a module that grows breaks power, heat, space and reach, so every pass re-closes the same ledger.

**The ledger (shared budgets from Section 4):** 52 bays of 0.75 × 0.65 × 1.05–1.30 m · connected 98 kW, diversified 47 kW · service 125–160 A at 400 V three-phase · 25–35 kW heat to reject · ~4,500 m³/h exhaust · ~5 t rack and machines on the floor · 15–25 s per transfer · cost TBD (BL-03).

**The loop.**

0. Fix the box and limits (Section 4.1). They are the only fixed numbers.
1. Products → process list → module: what parts each product needs, which process makes each part, and that process sized to one bay. The bay is the unit of design, not a catalogue machine.
2. Bay grid and reach model together, as one geometry problem: two tiers, 0.9 m corridor, X/Z/R gantry and arm. Test every pick and place point, tool change and tray for reach margin and collision.
3. Utilities ledger: load schedule → single-line power distribution (service → main switch → per-module breaker → 24 V safety chain); heat balance → cooling and make-up air; air balance → extraction at each station.
4. Storage and cycle time: trays per run, work in progress, stock volume; transfer count and module cycle time — find the bottleneck.
5. Close the budgets. If a module exceeds its share: shrink the module, drop a process, or change a limit and redo 2–4.
6. Detail, build and commission (Levels L3–L4 below).

**Fidelity gates.** Each level must close the same ledger before the next starts.

| Level | Name | Model | Gate to pass |
| --- | --- | --- | --- |
| L0 | Order of magnitude (this brief) | hand numbers, ledger | every budget stated; every unknown has an owner |
| L1 | Concept (003-eng-concepts) | four whole-system concepts; envelope block diagrams; kinematic reach line model; trade study | every concept closes space, power and reach; one recommended, or requirements revised |
| L2 | Preliminary | parametric 3D master model (container, rack, bays, arm envelope); single-line electrical drawing; load schedule; heat and air balance; cycle-time model; quotes ±30 % | every module fits its bay and its utility share; every pick point reachable with ≥ 0.2 m margin; every NEED allocated to a subsystem or test |
| L3 | Detail | CAD of each module, drawings, BOM and quotes, controls architecture, risk assessment and safety circuits, factory acceptance test plan | design review passed; BOM cost within ceiling; safety case per module |
| L4 | Build and commission | module factory acceptance tests, install, integrated lights-out trial (SC-001) | first demo accepted against the NEEDs |

**Rules that keep it honest.**

- One parametric master model (FreeCAD or CadQuery) is the source of truth for geometry; scripts or sheets hold the ledger.
- Build the riskiest module first (the X/Z/R gantry or the mill tower) as a stand-alone test article before any container fit-out.
- Every number carries a source or a test; nothing is quoted without a basis.
- Anything that works the processor hard — thermal, air, structural — runs in the engine.
