# 05 — Safety case

**Purpose.** A design-stage safety case for the container cell: an inventory of hazards, the safety functions with their required performance level, a stop-time budget, the forbidden-use guards and a list of what must be true before the first unattended run.

- **Project:** container-chopshop · **Revision:** A · **Status:** DRAFT · **Date:** 2026-12-25
- **Needs covered:** NEED-017 (fire detection ≤ 60 s, auto isolate and suppress), NEED-018 (safe stop ≤ 0.5 s after e-stop, interlock or power loss), NEED-014/016 (extraction-failure interlock only — capture and exposure are the air doc's), NEED-011 (clear walkway), NEED-022 (finished product fits the door), NEED-019/029 (module removal masses), NEED-020 (noise, as a hazard row only).
- **Hazards touched:** hazard families in brief 4.7 — the hazard inventory is the heart of this document.
- **Subsystem:** safety case. Lab file `src/bench/lab/shop/safety.ts`; study `shop-safety`; group `risk`; name "Safety case"; says "Checks the hazards, the safety chain and that a stop is fast enough."
- **This is a screening check, not a certification.** It catches missing items early. A qualified safety engineer writes and signs the real safety file for the cell.

## 1. The safety case in one paragraph

Nobody may be inside while armed. Screen the whole cell and its interfaces, including outdoor equipment, loading, service, foreseeable misuse and loss of utilities. The register below is a starting list, not proof of coverage. An absent test, unsupported claim or unresolved hazard blocks release. No setting, recommendation or automatic fix can supply evidence.

## 2. What the Bench does today, and why it is not enough

| File | What it does | Why it does not cover an industrial machine cell |
| --- | --- | --- |
| `src/bench/lab/risk/hazards.ts` | `hazards(b)` builds a list of dangers for a `Built` machine (spinning blades, falling, battery fire, pinch, mains shock…), each with the three ISO 12100 steps (design out, guard, warn) and a risk level from a severity and a chance over "250 outings in five years". Levels come from the MIL-STD-882E risk table (`riskLevel`). | Built by pattern-matching the names of parts in a hobby machine. The chances and the `leaves` factors are nominal. No safety functions, no PL or category, no stop time, no interlocks, no fire detection time, no locked-door arming, no LOTO. Its findings carry `advice: true` only. |
| `src/bench/lab/risk/scores.ts`, `rows.ts` | Failure modes and effects: 1–10 scores for how bad, how often and how hidden, ranked with the AIAG/VDA action-priority table (`actionPriority`). | That is an FMEA for parts breaking down (a hinge, a motor, a charger), not a machinery safety case. It has no notion of a protective circuit or of performance level. |
| `src/bench/lab/risk/trees.ts` | Fault trees (`faultTree`, `trees`): any-of / all-of gates over part failure rates. | Useful later for one function (chance the e-stop chain fails on demand). No PLr, no stopping times, no dust or fire zones. |
| `src/bench/lab/any/safe.ts`, `fire.ts` | "Safe for what it's for": candle and hot-flue burn distances, food-contact table, small parts a child could swallow, cord length, pool of liquid fuel, mains-with-water. `fire.ts` measures how hot a flame makes a wall and how hot things get over a candle. | A consumer-product screening for small household things. Its mains check refuses high voltage outright (`safe.ts`, the volts test); it knows nothing of 400 V panels, servo drives, dust explosions, welding UV, laser enclosures, or fire suppression. |
| `src/bench/studio/study.ts` | Wires four studies into group `risk`: `safe` ("Safe for what it's for"), `wrong` (FMEA), `harm` (`hazards`), `lasts` (fault trees). All take a `Built` machine from `studies(b)`. | A shop plan is not a `Built` machine. No plan, bay, module, corridor, E-stop or utility exists in the model. |
| `tests/benchRisk.test.ts`, `tests/benchSafe.test.ts` | Hold ISO 286 fits, ISO 2768, tolerance stacks, the MIL-STD-882E table, the AIAG/VDA table, hot-flue measurements, the food table and a set of small bad-in-one-way things. | Nothing about machinery safety functions, stop times, fire detection or interlock logic. |
| `docs/engineering-list.md` | Row 43 "What could hurt somebody", row 196 "What could go wrong", row 195 "How likely it is to keep working". | Three rows, all for small machines. No row for safety functions, performance level, stop time, dust zones, confined space or fire detection. |
| `02-power-distribution.md` | Its `shop-power.estop-chain` is coverage only: share of modules on a hardwired chain ending at a monitored relay (its §9 says so). | It counts wires. It does not judge whether a circuit is good enough for its hazard, how fast a stop is, or what the hazards are. |

**Bottom line.** The Bench can list consumer hazards and score parts. Nothing in `src/` knows what a safety function is, what a performance level is, or how long a router takes to stop. `src/bench/shop/` and `src/bench/lab/shop/` do not exist yet.

## 3. What the subsystem must answer

An interlock prevents start or requests a safe stop. Emergency stop is complementary protection, not isolation or a substitute for guarding. For entry, park safely, isolate and lock out every energy source (including backfeeds), apply each entrant's personal lock, restrain gravity axes and suspended work, discharge stored energy, cool, and verify isolation and atmosphere before entry. Keep escape possible from inside. Guard locking must prevent access until safe. Require a personnel key or equivalent, presence checks and a clear-cell inspection covering blind spots. Reset outside after clearance; reset, door closure or power return must never restart motion. Require deliberate restart after fault clearance, state and workpiece checks (SC-006).

Every finding has `id`, `name`, `value`, `limit`, `unit`, `better`, one sentence `says`, `how`, `sums` line by line, `fixes` worked out by code, `source` and `limits` (`src/bench/lab/finding.ts`; `ok` and `margin` come from `finding()`). *Advice* findings never count as a failure.

| Check id | Finding name | What it checks | Limit (brief default) | Unit | Better | Need |
| --- | --- | --- | --- | --- | --- | --- |
| `shop-safety.hazards` | Worst residual risk | Highest residual score in the hazard log (severity × likelihood after the controls that are actually present) | `residual_max` = 8 | of 20 for risk score | less | 4.7, 016 |
| `shop-safety.hazards.open` | Open hazards | Share with all required controls verified; also report open count (must be zero) | 100 | % | more | 4.7 |
| `shop-safety.stop` | Stop-time budget | Largest total of detection + logic + output + motion over every counted module and every trigger (e-stop, interlock, power loss) | `stop_max_ms` = 500 | ms | less | 018 |
| `shop-safety.estop-cover` | E-stop coverage | Share with a defined response on the monitored safety system, including necessary protection retained | 100 | % | more | 018 |
| `shop-safety.estop-reach` | Farthest point from an E-stop | Maximum of uncovered end distances and half the largest internal gap between E-stop devices along the 11.9 m corridor (the walk to the nearest button from the worst spot) | `estop_far_m` = 10 (screening rule, confirm) | m | less | 018 |
| `shop-safety.interlocks` | Interlocks fitted | Share of the required interlocks (door interlock, locked-door arming, presence detection, airflow switch, fire chain, battery cabinet, guards, hot-surface cut-out, air dump) present in the plan as a function with a circuit | 100 | % | more | 017, 018 |
| `shop-safety.detect` | Fire detection time | Time for smoke or heat to reach a detector, be answered and be confirmed, to the alarm | `detect_max_s` = 60 | s | less | 017 |
| `shop-safety.isolate` | Alarm to power isolated | Fire panel output + contactor drop-out time | `isolate_max_s` = 5 (screening rule) | s | less | 017 |
| `shop-safety.fire-chain` | Fire chain items | Share of 7 chain items present: smoke detection lower and upper zone, alarm out, automatic isolation, suppression lower and upper zone, fire panel and suppression on a maintained supply | 100 | % | more | 017 |
| `shop-safety.plr.<function>` | Safety function evidence | Required target documented and validated for the entire function, including coverage; one finding each | 100 | % | more | 018, 4.7 |
| `shop-safety.forbidden` | Forbidden-use guards | Share of 6 guards in place: no person-inside-while-armed mode, filter monitor, cabinet-only charging, tamper-proof interlocks, every product fits the door, no food or textile work | 100 | % | more | 4.7 |
| `shop-safety.door-gauge` | Product envelope | Maximum of width/2.3, height/2.5 and length/6 (metres); separately flag target 2.2 × 2.4 × 3 and prove clear removal route | 100 | % | less | 022 |
| `shop-safety.upper-mass` | Upper-tier slide-out module mass | Heaviest module that slides out on the upper tier | `upper_mass_max_kg` = 120 (target 80) | kg | less | 029 |
| `shop-safety.piece-mass` | Heaviest single piece for service | Largest piece any module breaks down into | 250 | kg | less | 019 |
| `shop-safety.walkway` | Clear walkway, modules stowed | Corridor width left clear with every module stowed | `walkway_min_mm` = 500 (target 600) | mm | more | 011 |
| `shop-safety.loto` | Lock-out kit | Share of 7 LOTO items in place: lockable main disconnect, lockable isolator per module, lockable air isolator, air dump, hasp and padlocks, written procedure, gravity-axis prop | 100 | % | more | SC-005 |
| `shop-safety.first-run` | Before the first unattended run | Share of the 16 checklist items already evidenced at design stage | 100 | % | more | SC-001 |

The `laser` function (and its hazard row) only exists when the plan contains a module of type `laser`. With no laser fitted the study says so in the checklist instead ("if a laser is added later, an interlocked Class 1 enclosure is required").

## 4. Inputs and parameters

Knobs are named so `change_design` can set them: `set: { "cut-router.brake": true, "fire.category": 4, stop_max_ms: 400 }`. Per-module knobs are `<moduleId>.<field>`.

| Name | Symbol | Unit | Brief default | Allowed range | Source |
| --- | --- | --- | --- | --- | --- |
| `stop_max_ms` | t_max | ms | 500 | 100–500 | NEED-018 |
| `t_detect_ms` | t_d | ms | 20 | 5–100 | E-stop contact + safety-relay input; nominal, replace with measured |
| `t_logic_ms` | t_l | ms | 25 | 10–100 | Safety relay / controller response; nominal |
| `t_output_ms` | t_o | ms | 30 | 10–100 | Contactor drop-out or drive disable; nominal |
| `t_brake_ms` | t_b | ms | 120 | 30–400 | Spring-applied brake engage to standstill; nominal, use maker's data |
| `<id>.motion` | — | — | per type (§6) | `reached`, `enclosed`, `none` | Shop plan |
| `<id>.stopCat` | — | — | 0 or 1 | 0, 1 | IEC 60204-1 stop category; shop plan |
| `<id>.brake` | — | — | per type | true, false | Shop plan (spring brake on the axis) |
| `<id>.rampMs` | t_ramp | ms | per type | 30–2000 | Controlled stop (category 1) time; maker's data |
| `<id>.coastMs` | t_coast | ms | per type | 0–5000 | Time to standstill after power is removed; maker's data |
| `<id>.estop`, `<id>.contactor` | — | true/false | true | true/false | Shop plan (from power study) |
| `<id>.massKg`, `<id>.maxPieceKg`, `<id>.tier`, `<id>.slidesOut` | m | kg, m | from 01 layout | — | `01-layout-and-reach.md`; ours are placeholders |
| `corridor_m`, `corridor_clear_m` | L, c | m | 11.9, 0.9 | 8–12, 0–1.2 | Brief 4.1, 4.2 |
| `estops` | — | list | door + 13 bay columns × 2 sides + far end (28) | `{ id, atM }` | Shop plan; our proposal |
| `estop_far_m` | — | m | 10 | 3–10 | Project walk screen only. Check actual accessibility, height, obstacles and operator positions separately under ISO 13850. |
| `safety.relay` | — | — | `monitored` | `monitored`, `none` | Shop plan; power study's 24 V list has the relay |
| `safety.functions[].rating` | S, F, P | 1, 2 | assessment required | S 1–2, F 1–2, P 1–2 | Risk graph (§6) |
| `<fn>.category` | — | — | per design | `B`, 1, 2, 3, 4 | Shop plan; architecture proposal only |
| `residual_max` | — | of 20 | 8 | 4–8 | Our tolerance (see §6) |
| `detect_max_s`, `smoke_grow_s`, `detector_response_s`, `confirm_s` | — | s | 60, 25, 15, 5 | 10–60, 5–120, 3–30, 0–15 | NEED-017; the three terms nominal |
| `isolate_max_s`, `panel_output_s`, `contactor_dropout_s`, `suppress_delay_s` | — | s | 5, 0.1, 0.03, 0.5 | 1–30, 0.02–0.5, 0.01–0.1, 0–30 | Screening; fire engineer confirms |
| `safety.fire` (7 flags) | — | true/false | all true in the T6 plan | — | Shop plan (T5 turns one off) |
| `door_w_m`, `door_h_m` | — | m | 2.3, 2.5 | 1.5–2.3, 1.8–2.5 | NEED-022 limit (target 2.2 × 2.4) |
| `upper_mass_max_kg`, `piece_mass_max_kg` | — | kg | 120, 250 | 60–120, 100–250 | NEED-029 limit, NEED-019 limit |
| `walkway_min_mm` | — | mm | 500 | 500–900 | NEED-011 limit (target 600) |
| `safety.charging` | — | — | `cabinet-only` | `cabinet-only`, `loose` | Brief 4.7 |
| `safety.loto` (7 flags) | — | true/false | all true except `procedure` | — | Brief 4.3; shop plan |
| `safety.operation.personInsideWhileArmed` | — | true/false | false | — | Brief 4.7 (must be false) |
| `safety.facts` | — | true/false | see §6 | — | Shop plan: dustRating, cfFilter, housekeeping, weldingCurtain, hepaPositive, overTempCutout, springBrakes, acousticLining, noiseSurvey, buddyRule, drawerStops, liftAssist, servicePlatform, isolatorsAll, airIsolator, elv24, electricianOnly, … |
| `safety.checklist` (evidence flags) | — | true/false | measured/signed items false | — | Filled in at commissioning |

### The safety-function record the plan carries

Record each function's id, name, hazard ids, modes, trigger, safe state, response deadline, restart conditions, covered modules and zones. Include the risk assessment and applicable standard, required target, proposed architecture, components, calculated performance, validation results and responsible reviewer with dated evidence for this revision. Missing circuit or absent coverage fails. A design proposal is not a test.

The rest of the safety slice of `ShopPlan` (shared with the other five docs, see `07-bench-integration.md`): `safety.relay`, `safety.estops[]`, `safety.functions[]`, `safety.fire{7 flags}`, `safety.charging`, `safety.loto{7 flags}`, `safety.operation`, `safety.facts{}`, `safety.checklist{}`; plus per module `type`, `tier`, `slidesOut`, `massKg`, `maxPieceKg`, `estop`, `contactor`, `stopCat`, `brake`, `rampMs`, `coastMs`, `motion`, and `products[{ id, name, widthM, heightM, lengthM, food?, textile? }]`.

## 5. Outputs

`shopSafety(plan: ShopPlan) → SafetyResult = { findings: Finding[]; hazardLog: HazardRow[]; functions: FunctionRow[]; stopBudget: BudgetRow[]; fireChain: ChainRow[]; forbidden: ForbiddenRow[]; checklist: ChecklistItem[] }`; `safetyFindings(plan)` returns the `Finding[]` alone. Findings: failing checks first (worst margin first), then passing checks, then advice last.

**The safety file written by `make_files`** (refused if any non-advice check fails, like every other check):

| File | Contents |
| --- | --- |
| `safety/hazard-log.csv` | `id, hazard, modules, severity, initial_likelihood, initial_score, control, by_function_or_fact, done,  residual_likelihood, residual_score, above_tolerance, status` — one row per control, hazard repeated (the columns of the micro-duck `hazards.csv` plus scores) |
| `safety/safety-functions.csv` | `id, name, hazard_ids, S, F, P, plr, category, device, pl, passes, margin, evidence, covers` |
| `safety/stop-budget.csv` | `module, type, motion, stop_cat, trigger, t_detect_ms, t_logic_ms, t_output_ms, t_motion_ms, total_ms, limit_ms, passes` |
| `safety/before-first-run.md` | the 16-item checklist with each item's status (`design`, `test`, `sign`), what is still missing and who signs; a plain-words cover note ending "not a certification — a qualified safety engineer signs the real safety file" |
| `safety/fire-chain.csv`, `safety/forbidden.csv` | the 7 fire-chain items and 6 forbidden-use guards with in-place flag and where they come from |

### The before-first-run checklist ("what must be true before the first unattended run")

Sixteen design, test and sign-off items. Require traceable reports and signatures against this revision; invalidate affected evidence on changes. Both LOTO and first-run completion are mandatory gates. Never let the model write test results, lower requirements or approve a run.

| # | Kind | Item | T6 as drawn |
| --- | --- | --- | --- |
| D1 | design | Hazard log complete and all controls verified, worst residual ≤ 8 | open |
| D2 | design | Every required safety function validated | missing evidence for all ten |
| D3 | design | Stop-time budget ≤ 500 ms on measured stopping data, not nominal | missing input: stop fails (555 ms) and not measured |
| D4 | design | All moving equipment has data for every trigger | missing enclosed machinery times |
| D5 | design | Lock-out kit complete: lockable main, module and air isolators, hasp and padlocks, air dump, gravity-axis prop, written procedure | missing input: loto.procedure |
| E1 | test | Stop time measured on every moving module at worst load; study re-run with the measured numbers | open |
| E2 | test | E-stop test: every E-stop device stops every counted module within the budget (one sheet per device) | open |
| E3 | test | Interlock defeat test: door interlock, locked-door arming and presence detection each trip the chain and are logged | open |
| E4 | test | Airflow switch test: blocked or failed extraction stops the cutting, welding, fume and heating modules and raises the alarm | open |
| E5 | test | Specialist test with approved stimuli at worst sources, both tiers and cabinet: verify alarm, remote notice, process shutdown, maintained supplies and simulated release into a test load. Require separate suppression acceptance and containment evidence. | open |
| E6 | test | Guard reach-over check measured against the ISO 13855 / ISO 13857 distances for each opening and pinch point | open |
| S1 | sign | Written risk assessment and the safety file signed by a qualified safety engineer | open |
| S2 | sign | Lock-out procedure written, demonstrated and signed by every person who enters the cell | open |
| S3 | sign | Emergency plan: rescue of a person inside, lone-working rule, fire brigade called and access agreed | open |
| S4 | sign | Noise survey (NEED-020) done and hearing-protection zones marked | open |
| S5 | sign | Induction: everyone who arms the cell has been shown the forbidden uses and signed the list | open |

Plots: one plot of stop time per moving module type against the 500 ms line (bars are drawn by the UI panel, not `Finding.plots`); optional line plot of residual risk score before and after controls per hazard.

## 6. How the sums work

**Why TypeScript, no engine kernel.** The whole study is one pass over at most 38 modules, 15 hazard rows, 11 functions and 3 triggers: a few hundred additions and comparisons, O(n), no time stepping, no field solve, no matrix. Heavy simulation (heat, air, structure) stays in `engine/`. Budget in T8: median under 3 ms and maximum under 20 ms, `takes: 0.01` in the study list.

Reject missing modules, unknown types, duplicate ids, invalid numbers or relaxed limits. Generate the required hazards and functions from the equipment and cell, not just supplied records. Missing evidence fails by name. Evaluate every trigger on every moving item. Check the fire chain, forbidden uses, removal route, masses, LOTO and checklist independently.

**Hazard priority.** S = 1 minor, 2 lost time, 3 lasting injury, 4 potentially fatal. L = 1–5 from rare to frequent. Use S × L only to prioritise review. §6's provisional initial scores are illustrative, not annual probabilities. Carry the initial score until a documented reassessment validates controls. Never multiply guessed reduction factors. Above 8 fails, but ≤ 8 never excuses a missing control or establishes tolerability.

**Required performance.** Determine PLr for each machinery function from competent assessment and applicable machine-specific requirements. For example, using the conventional ISO 13849-1 risk graph without adjustments, serious injury, frequent exposure and little chance to avoid harm (S2 F2 P2) indicates e, not d. Assess people’s actual exposure; unattended hours alone do not determine F. Category alone gives no achieved PL. Require architecture, component reliability, diagnostics, common cause, systematic and software measures, calculation and validation (ISO 13849-1/-2). Compare ordered levels, not ratios. Return 100 % only for evidenced compliance, otherwise 0 %. Apply local fire rules to detection and suppression and assess machinery shutdown separately.

**Stop-time budget (IEC 60204-1 stop categories).** *Category 0*: power is removed at once and the axis coasts or a spring brake stops it (uncontrolled). *Category 1*: the drives are kept powered to stop the axis in a controlled way, then power is removed. *Category 2* is a controlled stop with power left on; not used here for emergency stops. Terms (ms): `t_detect` 20 (button or guard to relay input), `t_logic` 25 (relay/controller responds), `t_output` 30 (contactor drops, valve dumps, drive disabled), `t_motion` = the module's own time.

- E-stop or interlock, category 1: detection + logic + drive response + ramp. Here rampMs includes drive response. Verify subsequent power removal separately.
- E-stop or interlock, category 0: `t = t_detect + t_logic + t_output + (brake ? t_brake_ms : coastMs)`.
- Power loss: time from loss to effective power removal/brake command (assume 30 ms including dropout and any hold-up for this example only) + brake-to-rest or coast. Include any sensing, stored bus energy and actuation delay in measured totals. Never assume drive braking survives loss of power.
- Module with `motion: "none"` (heaters, welds, light, the battery cabinet): only the contactor opens, `t = t_detect + t_logic + t_output` = 75 ms; power loss 30 ms. A hot surface does not stop getting hot when power is cut — that is the hot-surface function's job.
- Enclosed motion still counts under SC-006. Missing times block acceptance. If protective ventilation must continue, resolve the conflict by formal requirements and fire review before operation, not by silently excluding fans.

Module-type defaults (ours; placeholders for measured data — confirm with the maker's stopping-time figure and a real measurement):

| Type | Motion | Cat | Brake | Ramp ms | Coast ms | E-stop ms | Power loss ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| router | reached | 0 | no | — | 480 | **555** | **510** |
| thrust-rig | reached | 0 | no | — | 280 | 355 | 310 |
| gantry | reached | 1 | yes | 300 | — | 345 | 150 |
| mill, shuttle | reached | 1 | yes | 250 | — | 295 | 150 |
| lift | reached | 1 | yes | 200 | — | 245 | 150 |
| press, heat-press (cat 0); cobot, pick-place, reflow (cat 1) | reached | 0, 1 | yes | 150 | — | 195 | 150 |
| joint-rig | reached | 1 | yes | 120 | — | 165 | 150 |
| printer | reached | 1 | yes | 100 | — | 145 | 150 |
| gripper | reached | 1 | yes | 80 | — | 125 | 150 |
| welder, heater, oven, bench, vision, cmm, lighting, sockets, controls, battery | none | 0 | — | — | — | 75 | 30 |
| dust-extractor, fume-extractor, mua, hvac, compressor | enclosed | TBD | TBD | — | — | unknown | unknown |

Press brakes use 75 + 120 = 195 ms, not the ramp. Verify dynamic brake rating, wear and load retention, including loss of vacuum and air. Dump only after loads are safe. At 1.5 m/s the gantry travels 67.5 mm during 45 ms of response alone. Validate stopping distance, guard positioning and escape separately; 500 ms is not a clearance.

**Detection and fire chain.** Detection time = `smoke_grow_s` (smoke or heat reaches the detector, 25 s) + `detector_response_s` (detector and panel answer, 15 s) + `confirm_s` (two-detector confirmation, 5 s) = 45 s. Alarm to power isolated = `panel_output_s` 0.1 + `contactor_dropout_s` 0.03 = 0.13 s. Suppressant release = 0.5 + 0.1 = 0.6 s after alarm (shown in `sums`, not a check). Fire chain = the 7 items above; each counts only when the `fire` function exists with a circuit and its flag is true, so a plan without the fire function scores 0 of 7; `fire-chain` is the share present.

The 0.13 s is only a switching estimate, not verified isolation. The release sum is illustrative, not an approved delay. Confirm shutdown sequencing with braking, pre-discharge warning, escape, ventilation, pressure relief, containment, maintained alarm and emergency response. A smoke alarm cannot provide explosion protection.

### Worked example A — the fire function from hazard to verdict

A monitored detector loop and a relay output do not prove redundancy or any PL. Require the fire specialist's approved cause-and-effect schedule and tests including loss of mains and detector faults. Check smoke, heat and battery alarms, automatic process isolation, remote escalation, suppression compatibility and re-ignition. Never assume a single agent suits combustible metals, wood, electrical equipment and lithium cells. No unattended charging without an approved dedicated cabinet and strategy.

### Worked example B — the stop-time budget for the router

- `cut-router`: category 0, no brake, `coastMs` 480 — the spindle is only stopped by friction once the contactor opens.
- E-stop: 20 + 25 + 30 + 480 = **555 ms**; margin 500 ÷ 555 = **0.90** → `shop-safety.stop` **fails** (value 555, limit 500).
- Power loss: 30 + 480 = **510 ms**; margin 500 ÷ 510 = **0.98** → fails too.
- Fix 1, `cut-router.brake = true`: 20 + 25 + 30 + 120 = **195 ms** (margin 2.56); power loss 30 + 120 = 150 ms (3.33). The worst timed module is then the thrust-rig at 355 ms (1.41); worst power loss 310 ms (1.61).
- Fix 2, `cut-router.stopCat = 1`, `cut-router.rampMs = 300` (drive braking): 20 + 25 + 300 = **345 ms** (1.45); without an independent brake power loss remains 510 ms and **fails**.

### The full container-chopshop as briefed (T6 plan)

Fixture: 37 branches in 02 plus proposed aux-batt. Count 38 response records, **not** 38 installed circuits or occupied bays. Verify real device and bay counts separately, including clusters. The cabinet supply is missing. Of 38 records, 20 have motion times, 10 represent static loads and 8 enclosed drives lack times. Check these classifications against actual equipment. No laser.

| Check | Value | Limit | Margin | Verdict |
| --- | --- | --- | --- | --- |
| hazards / hazards.open | 20 worst; 0 % verified (14 open) | 8 / 100 % | 0.40 / 0 | **FAILS** |
| stop | 555 ms (router; power loss 510 ms) | 500 ms | 0.90 | **FAILS** |
| estop-cover | 37/38 = 97.37 % at best; cabinet unresolved | 100 % | 0.97 | **FAILS** |
| estop-reach | 0.7625 m (assume x = 0, 1.375 to 10.375 every 0.75 on both sides, 11.9) | 10 m | 13.11 | walk screen only |
| interlocks | 100 % (9 of 9) | 100 % | 1.00 | ok |
| detect | 45 s (25 + 15 + 5) | 60 s | 1.33 | ok |
| isolate | 0.13 s (0.1 + 0.03) | 5 s | 38.46 | ok |
| fire-chain | 100 % (7 of 7) | 100 % | 1.00 | ok |
| plr.* | 0 % evidenced for each of ten required functions | 100 % | 0 | **FAILS** |
| forbidden | 100 % (6 of 6) | 100 % | 1.00 | ok |
| door-gauge | 30.43 % (synthetic maximum width 0.70 m, height 0.75 m and length 1.20 m) | 100 % | 3.29 | dimensions only |
| upper-mass | 75 kg (printer tower, under the 80 kg target) | 120 kg | 1.60 | ok |
| piece-mass | 240 kg (mill base; next 175 kg forming press) | 250 kg | 1.04 | ok |
| walkway | 900 mm (corridor 0.9 m, modules stowed; target 600) | 500 mm | 1.80 | ok |
| loto | 85.71 % (6 of 7; procedure missing) | 100 % | 0.86 | **FAILS** |
| first-run | 0 of 16 | 100 % | 0 | **FAILS** |

Coverage percentages for interlocks, fire items and forbidden uses count proposed features only. Assume all listed features in this fixture, including a proposed safety-rated arming circuit, not an ordinary scheduler permit. They cannot override failed evidence checks. The walkway is a synthetic unobstructed example; require ≥ 600 mm clear for SC-005 and prove safe egress even during service.

Provisional hazard priorities. No verified reductions in this fixture.

| Hazard | Modules that bring it | S | Initial = current |
| --- | --- | --- | --- |
| dust-wood-al | router, mill, dust-extractor | 4 | 20 |
| dust-cf | router, mill, dust-extractor | 3 | 15 |
| vapour-resin | oven, heat-press, fume-extractor | 3 | 15 |
| fume-weld | welder, heater, fume-extractor | 3 | 15 |
| fume-solder | pick-place, reflow, bench | 2 | 10 |
| lithium | battery, sockets | 4 | 16 |
| electric | all (cell) | 4 | 16 |
| air | compressor, gripper | 3 | 12 |
| hot | oven, reflow, heater, heat-press, printer | 2 | 10 |
| robot | cobot, gantry, lift, shuttle, gripper, press | 4 | 16 |
| rotating | router, mill, thrust-rig | 4 | 16 |
| noise | router, mill, dust-extractor, compressor, thrust-rig | 2 | 10 |
| confined | all (cell) | 4 | 16 |
| falling | any upper-tier slide-out module | 3 | 12 |

## 7. Changes to review, not automatic fixes

- Validate a dynamically rated brake for both router paths (§6). Obtain missing rundown measurements. Test at worst speed, inertia, payload, wear and supply conditions with uncertainty included. Verify gravity locking, state save and fault notification on mains loss.
- Check monitored inputs for fault masking and single faults. Never substitute a software flag for a guard. A door-only button leaves 11.9 m uncovered; adding a far button cuts the walk to 5.95 m, not proof of accessibility.
- Prove airflow and filters at each active source before start and continuously. Failure or bypass inhibits operation, stops affected hazards safely, alarms and latches out restart. Segregate wood, combustible metals and conductive carbon waste. Require a dust hazard analysis, ignition control, bonding, explosion protection and isolation. Review resin vapours, welding UV, supported service lifts and confined-space rescue separately.
- Review cabinet, maintained circuits and suppression with the electrician and fire authority. Resolve every missing checklist item with evidence, never by changing a flag.

## 8. Where it plugs in

- **Design model.** New `src/bench/shop/` holds the shop plan (box, racks, bays, modules, gantry, products/jobs, trays, utilities) with the `safety` slice and per-module fields of §4. The full `ShopPlan` type is shared with the other five docs (`07-bench-integration.md`). Safety reads `plan.modules[]`, `plan.products[]`, `plan.bays.length`, `plan.corridor`, `plan.utilities.door`, `plan.safety`. Nothing is written back.
- **Lab.** `src/bench/lab/shop/safety.ts` exports `shopSafety(plan): SafetyResult` and `safetyFindings(plan): Finding[]`. The hazard table, function requirements, module-type defaults and risk graph are tables in the same file (or `safety.tables.ts` beside it).
- **Study registry.** In `src/bench/studio/study.ts`: `{ id: "shop-safety", group: "risk", name: "Safety case", says: "Checks the hazards, the safety chain and that a stop is fast enough.", takes: 0.01 }`. `Group` already has `"risk"`. Register in `src/bench/shop/studies.ts` through `shopStudies(plan)` and `shopStudy(plan, e, id, args)` (07).
- **Tools.** `study_design { id, study: "shop-safety" }` returns the findings and `data: { hazardLog, functions, stopBudget, fireChain, forbidden, checklist }`. `change_design { id, set }` takes the §4 knobs; `read_design` lists them; `find_fixes` and `autofix.ts:98` must not auto-apply safety changes or edit evidence. `make_files` (tools.ts:353) writes the safety file of §5 and refuses if any non-advice check fails. `work_out` is unchanged. Use the shared `study_design` route only.
- **UI.** Findings come out of the study list like every other study (`src/bench/ui/Machine.tsx`, which lists `[...loadStudies(b, plain), ...studies(b)]`). A small new panel `src/bench/ui/Safety.tsx` beside it shows the hazard log (score as drawn → residual, 4 × 5 colour grid), the PLr-vs-PL table per function, the stop-budget bars against the 500 ms line and the before-first-run checklist. None of this exists today.
- **Hands-off.** Air capture and exposure sampling are `03-air-and-thermal.md`; the single line, breakers and the 24 V safety supply are `02-power-distribution.md`; cycle times, trays and masses come from `01-layout-and-reach.md` and `04-throughput-and-storage.md`; circuit hardware counts for cost are passed to `06-cost-rollup.md`.

## 9. Limits: what this does not do

- **Not a certification.** It is a design-stage screening. It does not produce a CE/UKCA technical file, a declaration or a signed risk assessment; a qualified safety engineer writes and signs the real safety file, and a third party may need to be involved for the container as a machine.
- No component reliability or fault analysis here; validation remains mandatory.
- No safety credit for an ordinary PLC arming permit or unverified software.
- **No fire engineering.** Detector spacing, coverage per unit area, smoke tests, suppressant quantity and concentration, room-integrity test, pre-discharge delay, pressure relief, and the dust explosion venting of the collector are for a fire engineer and a dust specialist (R-06, R-02). The 25 / 15 / 5 s detection terms and the 0.5 s release delay are nominal.
- **No ATEX / dust zone classification details.** The hazard rows name dust as combustible; assigning zones (IEC 60079-10-2), ignition-source schedules and equipment marking is specialist work.
- **No exposure limits.** HSE EH40 workplace exposure limits, air sampling and LEV thorough examination (NEED-016) are the air doc's and a competent occupational hygienist's. Require verified interlock coverage and E4, not a switch alone.
- **No stop-time measurement.** The millisecond terms are nominal. NEED-018 only closes with a measured stop-time test on every moving module (with a stop-time meter and the worst load) and a re-run of this study with the measured numbers.
- **No noise measurement, no insurance, no permitting, no emergency planning.** Noise is a hazard row; NEED-020 is measured on site.
- **The 4 × 5 scale and the tolerance of 8 are ours.** They are judgement, not data.
- **Assumptions.** The cell is entered only at the door end; the door opens from inside; one person at a time inside; the fire panel, alarm and suppression release stay on a maintained (battery-backed) supply when process power is cut; the arm and gantry have spring brakes on every gravity axis; the battery cabinet is the only place a lithium battery is charged; the outdoor compressor is on its own lockable isolator.
- Confirm applicable editions with the local authority (R-04). Review ISO 12100, ISO 13849-1/-2, ISO 13850, ISO 14119, ISO 14118, ISO 13855/13857, IEC 60204-1 and robot integration under ISO 10218-1/-2. A collaborative arm does not make this a collaborative cell. Check IEC 60079 hazardous areas, local exposure rules and NFPA 660 where adopted (consolidates older NFPA 652/654 and metal dust guidance). No compliance claim.

## 10. Test cases T1–T8 (`tests/shopSafety.test.ts`)

Proposed fixtures, not test reports. Each variant starts from its stated baseline.

**T1 — One hand-checkable sum: the router stop budget.** *Given:* a plan with one `router` module (category 0, no brake, `coastMs` 480), defaults `t_detect_ms` 20, `t_logic_ms` 25, `t_output_ms` 30, `t_brake_ms` 120, `stop_max_ms` 500. *Expect:* `shop-safety.stop` value **555 ms** = 20 + 25 + 30 + 480, limit 500, margin **0.90**, fails; power-loss row 30 + 480 = **510 ms** (0.98); with `router.brake = true`: 20 + 25 + 30 + 120 = **195 ms** (2.56) and power loss 30 + 120 = **150 ms** (3.33); with `router.stopCat = 1`, `router.rampMs = 300`: 20 + 25 + 300 = **345 ms** (1.45); without the brake, power loss still fails at 510 ms. Reject `stop_max_ms = 600`; add a `heater` module and its row reads 75 ms and 30 ms power loss (the worst is still 555 ms); `detect` reads 25 + 15 + 5 = **45 s** (1.33). *Proves:* the stop-time addition and the three trigger formulas, each on a pocket calculator.

**T2 — Router hazards.** For a lower-tier router expect wood/metal dust, carbon dust, electric, rotating, noise and confined rows. Without evidence all six remain open, worst 4 × 5 = 20. Verify five control sets → 5/6 = 83.33 % still fails. A documented reassessment S4 L2 gives 8, but cannot close the remaining missing control.

**T3 — Performance.** S2 F2 P2 example → e. Missing evidence, software-only permit, category 4 alone and validated d all fail. A synthetic validated e dossier covering the entire required function gives 100 %. Changing its circuit invalidates evidence.

**T4 — The E-stop chain across a few modules.** *Given:* five modules (router, mill, gantry, cobot, printer), `asm-cobot1.estop = false`, one E-stop device at the door (`atM` 0) of a 11.9 m corridor. *Expect:* `estop-cover` 4 of 5 = **80 %** (0.80) fails; `estop-reach` 11.9 m vs 10 → margin **0.84** fails; stop 555 ms (0.90) fails; fixes: set `asm-cobot1.estop = true` → 100 % (1.00); add `{ id: "estop-far", atM: 11.9 }` → 5.95 m (1.68); `cut-router.brake = true` → 195 ms, worst gantry 345 ms (1.45). With `relay = "none"`: coverage 0 %, fails with "the chain does not end at a monitored safety relay". *Proves:* coverage, farthest-walk sum and the fixes.

**T5 — Interlocks.** Remove airflow from T6: 8/9 = 88.89 %, fails. Restore a proposed switch: count 100 %, validation still missing. Simulate bypass or loss during a run: E4 stays open unless safe shutdown, alarm and restart inhibition are demonstrated. Remove upper detection → 6/7 = 85.71 %, fails. Remove fire function → 0/7.

**T6 — Integrated screen.** Assert every §6 row, 28 buttons, ten uncovered evidence checks and no laser finding. Assert 20 timed moving, 10 static and 8 missing enclosed motion budgets. Adding the router brake reduces worst known time to 355 ms but cannot pass missing budgets. Adding category labels leaves evidence unchanged. No release or automatic approval.

**T7 — Negative and boundary cases.** Reject empty lists, unknown equipment, nonfinite values, missing required trigger inputs on a timed axis and relaxed limits. Missing enclosed times produce a blocking incomplete-budget finding. Router coast 425 ms → 500 ms passes timing alone; 426 → 501 fails. Smoke growth 40/41 s → 60/61 s pass/fail. Loose charging or person-inside mode → 5/6 fails. Width 2.4 m, height 2.6 m or length 6.1 m separately fail. Upper drawer 130 kg, piece 280 kg and clear path 450 mm fail. At 550 mm NEED-011 passes its floor but SC-005 fails.

**T8 — Performance and time budget.** *Given:* the T6 plan, 200 warm-up runs then 1,000 timed runs of `shopSafety`. *Expect:* every run returns the same failing ids and missing evidence; median run time **< 3 ms** and max **< 20 ms** (budget and generous CI headroom; the study is ~500 arithmetic operations over 38 modules, 14 hazards × 4 controls, 10 functions, 20 × 3 budget rows), no engine call, no I/O; registry entry `takes: 0.01` so the quick `study_design` list includes it. *Proves:* the study is pure rule arithmetic and fast enough to run on every change.

## 11. Open questions and what the brief must settle first

1. **Which processes are in, first (BL-05, U-07):** is a laser cutter, composites (resin), PCB reflow, welding or sheet-metal work in the first build? That decides which of the `laser`, `air-dump`, `hot`, `battery` functions and hazard rows are required and whether the `cut-laser` module exists.
2. **Robot (U-06, R-04):** which arm, end tool, payload and integration requirements? No occupied armed mode.
3. **Suppression and fire strategy (R-02):** clean agent or water mist, by whom sized, how the 67 m³ box is made gas-tight, pre-discharge delay for an unattended cell, and whether the local fire authority accepts a sealed container with an unattended lithium store.
4. **Dust (R-06):** who confirms the explosion-rated collector, venting and zone classification; is the dust collector indoor or on the outdoor skid (BL-02)?
5. **Who signs:** a named qualified safety engineer for the cell; whether the container as a machine needs a third-party assessment or CE/UKCA marking; the outcome of the standards review (R-04).
6. **Emergency plan:** lone-working rule, rescue plan for a person inside a 67 m³ box with one door, fire brigade access and whether they will attend an unattended alarm.
7. **The 38th module:** `aux-batt` (fire-rated lithium charging cabinet with interlock, heat alarm and vent) is not among the 37 circuits of `02-power-distribution.md`; the power doc must add one circuit (11 spare ways exist) and the layout doc must give it a bay. Its size, mass and maker are not set.
8. **Module masses, tiers and which modules slide out** are placeholders here; `01-layout-and-reach.md` must supply `massKg`, `maxPieceKg`, `tier` and `slidesOut` for all 38 modules before T6's masses mean anything.
9. **Stopping data:** each module maker's stopping time, brake or drive-braking choice, and the worst-load test; until then §6's millisecond table is a placeholder.
10. **Who owns each checklist item** on the before-first-run list and what evidence (measurement report, test sheet, signature) closes it.
