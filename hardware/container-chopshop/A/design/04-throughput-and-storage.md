# 04 — Throughput and Storage

**Purpose:** run one unattended production shift in a light discrete-event model and check it finishes inside 8 h with the trays, transfers and changeovers the brief allows.

| | |
| --- | --- |
| Project | Container chopshop, option A (52-bay cell) |
| Revision | DRAFT, 2026-12-25 |
| Needs covered | NEED-001, NEED-002, NEED-006, NEED-008, NEED-009, NEED-010, NEED-027; SC-001, SC-005 |
| Owns | Lab file `src/bench/lab/shop/run.ts`, study `shop-run`, model code `src/bench/shop/` |

## 1. Purpose

The proposed first demonstration is one link set, **one** drone frame kit and one furniture kit in 8 h. NEED-002 instead targets **five** drone frames alongside the two other kits, with one link set as its minimum. NEED-001 calls for at least 8 h unattended, targeting 12 h. Completing work early is not proof of unattended operation for that long. NEED-009 asks for **at least** 20 tray places, targeting 40. NEED-010 targets ≤ 120 min per family change, limit 480 min. The illustrative schedule below fits one frame but misses the five-frame target. Neither case proves the installed cell can run.

## 2. What the Bench does today

| File | What it does | Why it is not enough |
| --- | --- | --- |
| `src/bench/lab/book/schedule.ts` | Critical-path schedule: steps with hands, machines, minutes, wait and after. | No shared robot, no trays, no buffers, no per-move transfer time, no family changeover. |
| `src/bench/lab/book/flow.ts` | Fluid, air and oil sums: pipes, pumps, fans, drag. | Rates of flow, not trays waiting for a robot. |
| `src/bench/machine/play.ts` | `Sim` runs one job through a simulated machine and records it. | One machine, one job. No station queues, sharing or storage. |
| `docs/engineering-list.md` | Planning has `order` (job shop, PSPLIB), `batch`, `trials`. | Nothing on queueing, bottleneck, trays or changeover. |

`src/bench/shop/` does not exist yet. This document designs it.

## 3. What the study must answer

Every check is a `Finding` (see `src/bench/lab/finding.ts`) with a stable id.

| Check id | Finding name | Limit | Unit | Better |
| --- | --- | --- | --- | --- |
| `shop-run.finish` | Finishing in the shift | 480 (`runHours × 60`) | min | less |
| `shop-run.transfers` | Robot busy time, including repositioning | 28,800 (= `runHours × 3600`; 1,440 uniform 20 s moves with no other work) | s | less |
| `shop-run.trays` | Required inventory including queued work | available = min(trays, accessible slots), default 40 | trays | less |
| `shop-run.changeover` | Family changeover | 120 | min | less |
| `shop-run.handoff` | Every move carried and in reach | planned moves (operations + jobs in fixtures) | moves | more |
| `shop-run.bottleneck` | The bottleneck | advice (value is % busy) | % | less |
| `shop-run.station-load` | "<station> load" (one per station) | advice (value is % busy) | % | less |

Check capacity separately under `shop-run.trays.capacity` (more, target 40, minimum 20), even for small queues. Report completed kits by type against both mixes. For NEED-008 measure automatic moves / actual moves (100 % target, 90 % limit). The demonstration requires **zero** interventions and door openings. Count these from logs, not unfinished jobs. Missing inputs fail or return “not checked”; a stopped run cannot pass on its shorter elapsed time.

## 4. Inputs and parameters

### 4.1 Knobs (names for `change_design`)

| Knob | Symbol | Unit | Default | Range | Source |
| --- | --- | --- | --- | --- | --- |
| `shop.runHours` | `runHours` | h | 8 | 1–24 | NEED-001, SC-001 |
| `shop.transferSec` | `transferSec` | s | 20 | > 0 | uniform benchmark only, NEED-027 target |
| `shop.trays` | `trays` | trays | 40 | 1–200 | NEED-009 |
| `shop.storageBays` | `storageBays` | bays | 41 | 0–52 | from doc 01: 52 minus 11 occupied pitches |
| `shop.traysPerBay` | `traysPerBay` | trays | 1 | 1–8 | open question (section 11) |
| `shop.buffer` | `buffer` | trays | 2 | 1–6 | input buffer per station |
| `shop.armKg` | `armKg` | kg | 12 | 10–35 | alias of layout armPayload; brief 4.2, 12 kg class |
| `shop.changeoverSwap` | `changeoverSwap` | text | `parallel` | `parallel` or `serial` | this study |
| `shop.changeoverScale` | `changeoverScale` | × | 1 | 0.1–2 | hot-swap fixture fix |
| `shop.copy.<type>` | copy | stations | per plan | 1–4 | add or duplicate a station |
| `shop.changeoverMin.<type>` | — | min | per plan | 0–240 | module table |
| `shop.jobCount.<product>` | — | jobs | 1/5/1 | 0–20 | NEED-002 |
| `shop.ops.<product>` | — | list | per table | any | operation list |
| `shop.job.<i>.trayKg` | `trayKg` | kg | 5–9 | 0.1–12 | loaded incl. tare, brief 4.2, trays ≤ 12 kg |

Integrated runs require an explicit timed and cleared route for every move, including storage, buffers, repositioning and tools. Missing or blocked pairs stop the run. Do not replace them with 20 s. Check each loaded move against NEED-027 (20 s target, 30 s limit). Standalone timing fixtures explicitly assume clear routes and uniform 20 s service including repositioning unless specified.

### 4.2 Module plan (standalone scheduler fixture, not a second layout)

| Type | Count | Changeover min | Type | Count | Changeover min |
| --- | --- | --- | --- | --- | --- |
| router | 1 | 20 | harness | 1 | 15 |
| mill | 1 | 45 | assembly | 2 | 20 |
| printer | 2 | 15 | inspect | 1 | 10 |
| oven | 1 | 30 | test | 1 | 10 |

These ten logical resources need at least eleven bays with a double-height router. Doc 01 has four printers, electronics and a tool rack, but does not locate dedicated harness, assembly or test stations. **Block an integrated run** until these functions, input buffers, outbound shelves and utilities have physical assignments. Recount storage after any reallocation. Forty trays and 41 nominal places are the starting budget, not guaranteed usable storage.
### 4.3 Product and operation-list format

A job is one tray: `{ id, product, family, trayKg, ops: [{ station, minutes, name }] }`.
`station` must be a module type in the plan. `family` picks the changeover group. Operations run in list order.

### 4.4 Example: a drone frame (example data, not from the brief)

| # | Station | Minutes | Name |
| --- | --- | --- | --- |
| 1 | router | 10 | Cut frame plate |
| 2 | oven | 12 | Cure frame plate |
| 3 | printer | 12 | Print 4 motor mounts |
| 4 | mill | 7 | Mill arm clamps |
| 5 | harness | 8 | Cut and crimp harness |
| 6 | mill | 7 | Mill landing bosses |
| 7 | harness | 6 | Sleeve and label harness |
| 8 | assembly | 10 | Assemble frame |
| 9 | assembly | 8 | Fit motors and harness |
| 10 | inspect | 4 | Vision inspect frame |
| 11 | test | 8 | Bench thrust test |

Drone chain = 92 min. T6 uses the following exact operation order (times in minutes; repeat each listed group consecutively). One tray per job, loaded masses 9, 5 and 8 kg respectively for humanoid, drone and furniture.

- Humanoid: printer 9 × 4; mill 5 × 8; oven 12; harness 6, 5, 4; assembly 7 × 5; inspect 3, 3, 4; test 8 × 2. Total 26 ops, 36 + 40 + 12 + 15 + 35 + 10 + 16 = 164 min.
- Furniture: router 6, 6, 4, 4, 4, 4, 4, 3, 3, 5; printer 10; assembly 8, 6; inspect 5. Total 14 ops, 43 + 10 + 14 + 5 = 72 min.

These are synthetic workloads. Fitting motors and thrust testing exceed the frame-kit demo. A complete sheet is neither an 8 kg tray nor a 0.60 × 0.45 m part. Add actual sheet-loader, split-kit, return, waste and inspection steps before predicting production.

## 5. Outputs

- **Findings:** the checks of section 3, in plan order, with sums, fixes, source and limits.
- **Plot:** one plot per run. A timeline strip: x = minutes from shift start, y = station row, one line per station with block marks for each operation and changeover, plus marks at 480 min and at each job finish. A utilisation bar chart: one line per station, share of run busy, marks at 100 %.
- **Timeline data:** `timeline[]` = `{ station, kind: "run" | "changeover", job, start, end }`.
- **Schedule data:** `moves[]` = `{ job, from, to, start, end }`; finish time and wait per job; queue high-water and longest wait per station.
- **`make_files`:** two new sheets in the package. Run plan: job list, operation table, start and finish per job, changeovers, per-station load. Tray sheet: tray id per job, mass, where it sits at the start, and the peak count against 40.

## 6. How the sums work

### 6.1 The model

Step between delivery, completion, release and changeover events. Use integer milliseconds (round durations up once) so a 16.75 s layout move is not truncated. Report seconds or minutes.

### 6.2 Scheduling algorithm

1. **Validate.** Require nonempty jobs and operations, known stations, finite positive durations and valid quantities. Require loaded tray including tare ≤ 12 kg and tray + 2.5 kg gripper ≤ arm rating at reach. Bad input fails validation and finish; remaining checks are unassessed.
2. **Trays.** Load trays in job order into storage bays, up to `min(trays, accessible slots)`. Jobs left over never start.
3. **Campaigns.** Group jobs into family campaigns in the order the families first appear in the job list. First family starts set up. All jobs of one family run before the next campaign.
4. **Family changeover.** Before a new campaign, each physical copy of a station type used by both families changes over. In `parallel` mode every station swaps at once and the line stops for the longest station changeover; in `serial` mode the shared robot swaps one at a time and the line stops for the sum. Assume unused types return ready without setup; otherwise track their last family. During the stop no job moves.
5. **Loading.** Respect any fixture release times. Reserve a buffer slot at dispatch; free the source on pickup. Repeated operations at the same station still require an explicit handling cycle to re-fixture.
6. **Robot.** One move at a time. Prefer finished jobs (earliest ready, then job index), then storage (job order). Choose the first eligible job with a free destination slot. Pick the least occupied eligible station copy (running + waiting + reserved, plan order breaks ties), unless the recipe assigns a copy. Validate the selected route before moving. A blocked campaign with no future event fails as a deadlock.
7. **Station picks a tray** from its input buffer in arrival order (job index breaks ties). It runs for its minutes, then the tray sits finished until the robot picks it up.
8. **After the last operation** the tray goes to the reserved original storage slot as outbound stock; never reuse it during the shift. The **finish time** is the end of the last move.
9. **Tie-break.** At each timestamp apply all completions and deliveries, measure queues, start ready stations in plan order, dispatch one robot move, then start any station freed by pickup. Continue beyond the deadline to measure overruns. Count on-time jobs separately.

### 6.3 Metrics

- Station busy = processing + its own changeover minutes; share = busy ÷ finish time × 100. Bottleneck = highest share.
- Queue high-water: trays in a station's input buffer counted on arrival; longest wait = longest time a tray sits in a buffer.
- Transfers = operations + jobs (one move in, one between each pair, one out). Add other moves explicitly. Robot busy = sum of service times plus any serial swaps; do not count them twice.

### 6.4 Accuracy and what it ignores

No breakdowns; no random failures; no stock running out. Times are example values until the brief supplies real ones.

### 6.5 Worked example (T4, two jobs, one router, one mill, 20 s moves)

Both jobs, same family: router 10 min then mill 8 min. Default `buffer` = 2.

| Time (s) | Event |
| --- | --- |
| 0–20 | Robot moves drone-1 storage → router |
| 20 | Router starts drone-1 (ends 620). Robot moves drone-2 storage → router (20–40); drone-2 waits, queue high-water 1 |
| 620–640 | Robot moves drone-1 router → mill; router starts drone-2 (620–1220) |
| 640–1120 | Mill runs drone-1 |
| 1120–1140 | Robot moves drone-1 mill → out |
| 1220–1240 | Robot moves drone-2 router → mill |
| 1240–1720 | Mill runs drone-2 |
| 1720–1740 | Robot moves drone-2 mill → out. **Finish = 1740 s = 29 min** |

Sums: drone-1 = 20 (in) + 600 (router) + 20 (move) + 480 (mill) + 20 (out) = 1140 s. drone-2 starts the router at 620 s: 620 + 600 + 20 + 480 + 20 = 1740 s = 29 min. 6 transfers; router busy 20 min; mill busy 16 min; 0 changeovers.

## 7. Fixes the Bench suggests

Compare only schedules for the same demand and valid layout. These are conditional calculations, not tested fixes.

| Change | Timing for the T6 schedule | Consequence |
| --- | --- | --- |
| Halve both parallel stops | 505 min 40 s − 32 min 30 s = **473 min 10 s** | Within 480 min only if independent fixture swaps are feasible |
| Four drones | 482 min, 90 transfers | Still late and below target quantity |
| Six drones | 529 min 20 s, 114 transfers | Late |
| One drone | 411 min, 54 transfers | First-demo quantity only |
| Duplicate a station | Reassign bays and routes, then reschedule | No credit without a new feasible schedule |


For T5b, adding five trays alone cannot overcome 41 slots. With 45 usable slots **and** 45 trays the uniform test takes 45 min 40 s.

## 8. Where it plugs in

- **Lab:** `src/bench/lab/shop/run.ts` exports `runShop(input): RunResult` with findings and the timeline for the plot.
- **Model code:** `src/bench/shop/` gains plan, jobs, trays and the scheduler (box, racks, bays, modules, gantry come from the other studies; this study uses modules, bays and the gantry's reach/time table).
- **Registry (`src/bench/shop/studies.ts`):** `{ id: "shop-run", group: "making", name: "Production run", says: "Runs the shop for a shift and checks it finishes unattended", takes: 0.01 }`. Dispatch by study id through `shopStudy(plan, e, id, args)`, not by group.
- **Tools:** `study_design` (study `shop-run`) runs the selected queue. New tool `schedule_run`: takes `{ id, jobs, runHours?, transferSec?, trays?, changeoverSwap?, copy? }` and returns `{ findings, finishMin, transfers, traysPeak, timeline, plot }`. `change_design` accepts the `shop.*` knobs; `find_fixes` passes the fix candidates; `make_files` adds the run-plan and tray sheets; `look_at_design` with `view: "run_chart"` draws the timeline and bar chart.
- **UI:** the Making group panel gets a station-by-station timeline strip with the 480 min limit mark and a utilisation bar chart; the bottleneck bar is highlighted.

## 9. Limits

- Not covered: real machine reliability, breakdowns, tool wear, operator setup beyond changeover, stock supply, robot speed between moves, tray cleaning, quality rejects.
- Example cycle and changeover times are illustrative; a real factory acceptance test must time one of each operation and one family changeover with the doors shut.
- `parallel` changeover assumes each module can change its own fixture; with one robot doing every swap the sum is 180 min for humanoid → drone, which fails NEED-010.
- Sources: brief sections 2, 3, 4, 5, 8; `docs/engineering-list.md`; `src/bench/lab/finding.ts`; `src/bench/studio/study.ts`; hand schedules below.

## 10. Test cases (file `tests/shopRun.test.ts`)

All cases are proposed tests, not measurements. Unless stated otherwise use uniform routes (§4.1), one family, 5 kg loaded trays, buffer 2, one copy per named type and 40 trays in 41 slots. Bulk cases supply explicit jobs, not a single product-count knob.
| Case | Name | Given | Expect | Proves |
| --- | --- | --- | --- | --- |
| T1 | One product, one station | 1 job, router 30 min, 20 s moves | Finish 1840 s = 30.667 min (20 + 1800 + 20); 2 transfers; router 97.8 %; tray 1 of 40; queue high-water 1 | Start and end times count the robot on both ends |
| T2 | Two stations in series | 1 job, router 20 min → printer 10 min | Moves 0–20, 1220–1240, 1840–1860 s; finish 1860 s = 31 min (20 + 1200 + 20 + 600 + 20); 3 transfers; router 20 min, printer 10 min | The robot move between stations is sequenced |
| T3 | Two operations with layout move times | 1 job, router 3 min → mill 2 min; layout times 15, 25 and 20 s | Moves 0–15, 195–220, 340–360 s; finish 360 s = 6 min; 3 transfers; handoff 3 of 3 | Layout pair times are used, not only the default |
| T4 | Two jobs share one station and robot | 2 drone jobs, each router 10 then mill 8 min | Finish 1740 s = 29 min; 6 transfers; router 20 min, mill 16 min; queue high-water 1; 0 changeovers | Queueing, robot serialisation and tie-breaks |
| T5 | The 40-tray limit and storage | One 1 min router operation per job. (a) 38 jobs, 40 trays, 41 slots (b) 45 jobs, 40 trays (c) 38 jobs, 32 storage slots | (a) passes: 38 of 40 trays, finish 2320 s = 38.667 min, 76 transfers (b) trays fails 45 > 40, 5 jobs never start (c) trays fails 38 > 32, 6 never start. 45 trays and 45 slots → finish 45.7 min | Trays one per job; storage caps trays; failure is loud |
| T6 | Target mix | §4.2 and §4.4; release rule below | 505 min 40 s, 102 transfers, 7 trays; finish fails | Campaign arithmetic vs 8 h |
| T7 | Failures must fail loud | (a) no operations (b) station "welder" (c) unreachable move (d) trays exhausted (e) run over 8 h (f) changeover over 2 h (g) overload or missing route | See below; every sub-case has a failing check and no silent pass | Bad input never passes |
| T8 | 100-job performance | 100 explicit jobs, each router 2, mill 2, printer 1, inspect 1 min, release every 480 s from zero, 100 trays and 25 synthetic four-slot racks | Each chain 360 + 5 × 20 = 460 s. Finish 99 × 480 + 460 = 47,980 s, late; 500 transfers, 400 operations, identical schedules on repeat; target < 100 ms on named test hardware | Speed and determinism, not cell capacity |

### T6 expected numbers (hand-checkable release schedule)

Run humanoid, five drones, then furniture. Use all copies in §4.2 for fixture changes, pin operations to copy 1 of each type, and release successive drones 1,420 s apart relative to the start of their campaign. This is a **chosen** spacing for a reproducible non-overlapping schedule, not the fastest possible policy. Use 20 s service for each move, no extra tool detours, parallel changes. Total 26 + 5 × 11 + 14 = 95 operations; 7 in + 88 between + 7 out = 102 moves.

For each drone the twelve move starts relative to release are 0, 620, 1360, 2100, 2540, 3040, 3480, 3860, 4480, 4980, 5240 and 5740 s. Their remainders modulo 1420 are distinct multiples of 20, so robot slots do not overlap. Mill starts are 940 s apart within a job and 480 s across jobs (420 s cuts); harness starts have the same separation with at most 480 s work. Both assembly operations together occupy 1100 s including the intervening move; each remaining station needs at most 720 s. No queueing beyond immediate hand-off.

| Quantity | Value | Limit | Margin |
| --- | --- | --- | --- |
| Finish | 30,340 s = 8 h 25 min 40 s | 480 min | 0.949 (fail) |
| Transfers | 102 | 1440 uniform moves | 14.12 |
| Robot busy | 2040 s = 34 min (6.7 %) | 28,800 s | 14.12 |
| Trays | 7 | 40 | 5.714 |
| Changeover | 45 min (humanoid → drone), 20 min (drone → furniture) | 120 | 2.667 |
| Handoff | 102 scheduled, maximum 9 + 2.5 = 11.5 kg | 102 | 1 (synthetic routes only) |
| Busiest station | assembly-1: 35 + 90 + 14 + 40 = 179 min (35.4 %) | advice | — |
| Queue | high-water 1 before immediate start; wait 0 | — | — |
| Jobs on time | 6 of 7 (furniture late) | 7 | fail |

Humanoid 164 + 27/3 = 173 min. After 45 min the drone campaign starts at minute 218. Each drone needs 92 + 12/3 = 96 min. The fifth returns at 218 × 60 + 4 × 1420 + 5760 = 24,520 s. Add 20 min change and 72 + 15/3 = 77 min furniture. The first-demo quantity removes four intervals: 30,340 − 5680 = 24,660 s = 411 min.

Processing totals 164 + 5 × 92 + 72 = 696 station-minutes. Humanoid → drone swaps: mill 45 + printers 30 + oven 30 + harness 15 + assembly 40 + inspection 10 + test 10 = 180 station-minutes. Drone → furniture: router 20 + printers 30 + assembly 40 + inspection 10 = 100. Parallel elapsed stops are 45 + 20 = 65 min; serial stops total 280 min.

### T7 expected results

| Sub-case | Given | Expected failing check |
| --- | --- | --- |
| (a) No operations | job with `ops: []` | Validation fails: "no operations for drone"; `shop-run.finish` fails and the other checks are "not checked" |
| (b) Unknown station | op station "welder" | Validation fails: "unknown station type welder", listing the plan's types |
| (c) Unreachable move | layout reach false for router-1 → printer-1 on the T2 job | `shop-run.handoff` fails: 1 reachable of 3 moves, names move 2; run stops; `shop-run.finish` fails |
| (d) Trays exhausted | 45 jobs, 40 trays | `shop-run.trays` fails 45 > 40, 5 jobs never start; `shop-run.finish` fails with five unstarted jobs |
| (e) Over 8 h | 10 drones with T6 spacing | Finish 30,340 + 5 × 1420 = 37,440 s = 624 min (margin 0.769); 162 moves planned. Drones 9 and 10 and furniture unfinished at 480 min. |
| (f) Changeover over 2 h | T6 with mill swap 150 min | 150 > 120 (0.8); finish 610 min 40 s. Normal swaps in serial mode: 180 > 120 (0.667), finish 720 min 40 s. |
| (g) Payload or missing route | T2 with 10 kg tray on 12 kg arm; separately omit the last route in integrated mode | 12.5 kg gross fails validation; missing route fails handoff and finish, no default substitution. |

T8 isolates scheduling cost. Its nominal slots do not establish that four loaded trays fit one physical bay.

## 11. Open questions for the brief

1. What are the real operation lists and cycle minutes for the three products? Every time in section 4.4 is example data.
2. What is a "recipe changeover": does each module swap its own fixture (parallel, 45 min), or does the shared robot do every swap (serial, 180 min, fails NEED-010)?
3. How many trays fit one storage bay (41 bays with one tray each assumed), and where do station input buffers stand?
4. Must trays be loaded into storage at the start of the shift, or may stock be loaded from outside (one tray per job assumed)?
5. How much reserve is required? Can earlier releases or independent fixture changes meet the target after actual routes are timed?

## Hand-offs

- **From layout:** bay centre per station, reach table, per-pair transfer times including tool and repositioning data, storage bay count.
- **From power:** which station copies can exist at once; station power so busy hours become kWh.
- **To cost:** T6 queue takes 30,340 s (8.428 h), six jobs by 8 h and seven at completion. Seven trays of 40, 102 moves, 696 processing minutes, 976 station-minutes including swaps (16.267 station-hours), robot 0.567 h, line stopped 65 min. Do not price this as seven kits per 8 h.
- **To safety:** require zero door opens and interventions, verified by logs. Stop on missing tray, blocked or unknown route, overload or deadlock.
