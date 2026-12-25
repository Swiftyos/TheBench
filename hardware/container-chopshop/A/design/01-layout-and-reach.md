# 01 — Layout and reach

**Purpose.** Find where every bay sits in the container chopshop, whether its module fits, whether the gantry arm can reach it and move parts between bays without hitting anything, and how long each transfer takes.

- **Project:** container-chopshop · **Revision:** A · **Status:** DRAFT · **Date:** 2026-12-25
- **Document:** 01 of 07. Subsystem: layout and reach. Study id `shop-layout`.
- **Needs covered:** NEED-007 (bay coverage), NEED-026 (reach margin), NEED-027 (transfer cycle time), NEED-025 (bay count), NEED-011 (walkway), NEED-022 (finished product through door), NEED-019 (module piece mass), NEED-029 (upper-tier slide-out mass), NEED-006 (payload). Feeds NEED-003 (sheet size) and NEED-009 (trays).
- **Needs not covered here:** power (NEED-012/013, doc 02), air and heat (NEED-014/015/028, doc 03), transfer counts and storage (NEED-002/009, doc 04), safety (NEED-017/018, doc 05), cost (NEED-024, doc 06).

## 1. The answer in one box

**Not ready for a build.** These are hand calculations for a proposed study, not results from running the Bench. Several individual checks have candidate fixes. The sheet path, loaded transfers and service access remain open.

| | Brief numbers | Candidate changes or limits |
| --- | --- | --- |
| Bays | 52 (13 positions × 2 sides × 2 tiers) | 52 |
| 50 mm inset corner reach margin (NEED-026, target 0.20 m) | **0.158 m — short of target**, above the 0.05 m floor | 0.208 m with a 1.35 m arm (or a 1.7 m Z stroke, or pick rows 0.20 m off the tier ends) |
| Router envelope in its bay (clearance ≥ 0.020 m) | **0.000 m — touches the top beam** (2.40 m tall in a 2.40 m two-tier column) | 0.020 m with a 2.38 m router |
| Arm payload vs the heaviest tray lift (14.5 kg) | **12 kg arm — 0.83×, fails** | 20 kg arm — 1.38× |
| Transfer time, reference 6 m move (NEED-027, target 20 s) | 16.75 s — passes (1.19×) | 16.75 s |
| Transfer time with a tool change | **24.75 s — above target**, within the 30 s limit | 19.95 s if the tool change takes ≤ 3.2 s |
| 36.4 kg ply sheet | **an arm rated 20–35 kg cannot lift it**; a 50 kg vacuum sheet loader does (1.37×) | 50 kg **net** loader assumed; path unproved |
| Other screens | 52/52 nominal hand-offs in radial range; door side gap 70 mm; heaviest piece 210 kg, upper module 62 kg | Tray bottom gap only 25 mm vs 30 mm required. The 900 mm aisle is gross, not measured clear width. |

Everything is first-order geometry and arithmetic. No quote, no measurement, no 6-axis robot control software is behind these numbers.

## 2. What the Bench does today, and why it is not enough

Language used in this document: a **bay** is one slot in a rack, 0.75 m wide × 0.65 m deep × 1.05 or 1.30 m tall. A **tier** is one row of bays (lower or upper). The **gantry** is a beam on rails down the middle of the container carrying a lift carriage and a turning base (**R**, rotary base); the **arm** is the 6-axis robot on the base. **Reach** is how far the arm's tool point (the **TCP**, tool centre point) can be from its shoulder. **Clearance** is the empty gap between two solid things.

| File | What it does | Why it does not cover a room-sized cell |
| --- | --- | --- |
| `src/bench/lab/clash.ts` (`clashes`, `travels`, `recorded`) | Swings each joint of one designed machine through its travel and in poses from its own job, and reports two parts that share space. Shapes come from `src/bench/geometry.ts` (one mesh kernel). Pairs that are meant to touch are skipped by name lists (`PAIRED`, `GIVES`). | One `Built` machine only (items, links, joints from `src/bench/machine/model.ts`). No room, no fixed obstacle that is not a machine part, no second machine, no bay grid, no carried load, no reach envelope, no time. A rack and a gantry are not modelled as parts it can read. |
| `src/bench/sim/engine.ts` (`Engine`) | Rust physics in WebAssembly: `frame` (frames), `warm` (heat grid), `Tunnel`/`Euler` (air), `wing`, `field`, and the motion simulator `Sim` (bodies, hinges, slides, motors, contact). | No inverse kinematics, no reach test, no swept-path clearance against a set of boxes, no cycle-time model, no multi-station cell. |
| `src/bench/lab/stack.ts` (`fits`, `making` in `stack/fits.ts`, `chains.ts`) | Tolerance stack-ups and print/saw accuracy for parts that come out a little wrong; "will it still fit". | Answers millimetre misfit between mating parts, not whether a module fits a bay or a product fits a door. |
| `src/bench/machine/model.ts` (`Item`, `Link`, `Machine`, `Built`) | One machine in millimetres: parts as printed/cut solids, links and joints, a drive list, a test list. | No shop, box, rack, bay, module, gantry or transfer. `src/bench/shop/` does not exist yet. |
| `src/bench/studio/study.ts` (`Group`, `studies(b)`, `study()`) | Lists the studies for a `Built` machine and dispatches by id (`room`, `fit`, `wiring`, …). `Group` is `strength\|air\|heat\|making\|life\|power\|control\|risk`. | No `space` group, no study that takes a shop plan, nothing that reads a bay grid. `src/bench/ui/Lenses.tsx` has its own group list (`KINDS`). |
| `src/bench/lab/whole.ts`, `src/bench/studio/plan.ts` | Brings a design together and checks it against what was asked. | Same single-machine model. |
| `docs/engineering-list.md` | 127 topics the Bench can work out. | No row for room layout, bay count, robot reach, transfer cycle time, or a multi-station cell. The only layout row is `air/concept.ts`, which sizes aircraft layouts only. |

In short: the Bench can check that a machine's own parts do not hit each other. It cannot yet lay out a box with two racks, 52 bays and a gantry, test reach against a 1.4 m lift stroke, or time a transfer.

## 3. What the subsystem must answer

Each check becomes one `Finding` with id `shop-layout.<short-name>`. `value` is what the design measures, `limit` is what it is held to, `better` says which way is good, `margin = value/limit` (more) or `limit/value` (less), and `ok = margin ≥ 1`. Where the brief gives a **target** and a **floor** (its limit column), the finding is held to the target unless the "limit from" column says otherwise; `says` names the floor so a miss reads honestly. The T6 column is illustrative inputs in the default fixture of section 10 (T6).

| Check id | What it measures | T6 | Limit | Unit | Better | Brief target / floor | Limit from |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `shop-layout.bay-count` | Bays on the two racks | 52 | 48 | bays | more | 48 / 40 (NEED-025) | target |
| `shop-layout.rail-span` | Bay positions the 10 m X rail covers end to end (of 13) | 13 | 13 | positions | more | 100 % bays (NEED-007) | all positions |
| `shop-layout.bay-fit` | Smallest gap between any module envelope and its bay walls | 0.000 | 0.020 | m | more | — | handling allowance |
| `shop-layout.reach-corner` | Reach margin at the worst 50 mm inset corner of a bay | 0.158 | 0.20 | m | more | 0.2 / 0.05 (NEED-026) | target |
| `shop-layout.coverage` | Bays whose declared pick/place points pass the radial screen with ≥ 0.20 m margin | 100 | 100 | % | more | 100 / 100 (NEED-007) | target |
| `shop-layout.dead-zone` | Distance from shoulder to nearest hand-off | 0.695 | 0.25 | m | more | — (NEED-007) | inner reach |
| `shop-layout.collision` | Minimum transfer gap including arm and load | ≤ 0.025 (fails static screen) | 0.030 | m | more | — (brief §8 step 2) | handling allowance |
| `shop-layout.payload-arm` | Arm rated payload vs the heaviest routine lift (12 kg loaded tray + 2.5 kg gripper) | 12.0 | 14.5 | kg | more | 25 / 10 (NEED-006) | lift needed |
| `shop-layout.payload-sheet` | Lift available for a 2440 × 1220 × 18 mm ply sheet vs its mass | 50.0 | 36.44 | kg | more | 25 / 10 (NEED-006), 2440 × 1220 (NEED-003) | sheet mass |
| `shop-layout.cycle` | Reference transfer time: pick, 6 m along the rail, place | 16.75 | 20 | s | less | 20 / 30 (NEED-027) | target |
| `shop-layout.tool-change` | Reference transfer time when the move includes a tool change | 24.75 | 20 | s | less | 20 / 30 (NEED-027) | target |
| `shop-layout.walkway` | Clear corridor width with modules stowed | ≤ 900 (open) | 600 | mm | more | 600 / 500 (NEED-011) | target |
| `shop-layout.door-gauge` | Smallest side clearance of the target product through the door opening | 0.07 | 0.05 | m | more | 2.2 W × 2.4 H × 3.0 L / 2.3 × 2.5 × 6.0 (NEED-022) | handling allowance |
| `shop-layout.module-removal` | Heaviest single piece of any module | 210 | 250 | kg | less | 250 (NEED-019) | target |
| `shop-layout.upper-service` | Heaviest upper-tier slide-out module | 62 | 80 | kg | less | 80 / 120 (NEED-029) | target |
| `shop-layout.sheet-column` (advice) | Clear height at the router column vs the tallest upright sheet | 2.40 | 2.44 | m | more | 2440 limit (NEED-003) | sheet length |
| `shop-layout.corridor-gauge` (advice) | Gap between the rack ends a rigid product can pass vs the target product width | 0.90 | 2.20 | m | more | 2.2 W (NEED-022) | target width |

Advice findings (`advice: true`) do not count as failures; they are things to settle or to do before building. These two warnings do not waive NEED-003 or NEED-022. Block release until the process and exit paths are checked. A check with no inputs (no bay grid, no pick points, no transfer list, no module list) fails loud or comes back as advice saying what is missing.

## 4. Inputs and parameters

The shop plan lives in the new design model module `src/bench/shop/`: `plan.ts` (types `ShopPlan`, `Bay`, `Module`, `Gantry`, `Transfer`, `Product`, `Tray`) and `layout.ts` (pure geometry: bay grid, obstacles, pick points, the kernel job). Layout knobs sit in `shop.layout` and every one can be changed by `change_design` by its knob name. "Brief" means the number is printed in the brief; "assumed" means this document chose it and no source exists yet.

| Knob | Symbol | Unit | Brief default | Allowed range | Source |
| --- | --- | --- | --- | --- | --- |
| `innerL` `innerW` `innerH` | L, W, H | m | 11.9, 2.2, 2.55 | ±0.1 (fixed by brief §4.1) | brief §4.1 (insulated box) |
| `doorW` `doorH` | — | m | 2.34, 2.58 | fixed | brief §4.1 |
| `doorClear` | c_d | m | 0.05 | 0.02–0.10 | assumed handling allowance each side |
| `corridorW` | c | m | 0.90 | 0.75–1.00 | brief §4.2 |
| `rackD` | r | m | 0.65 | must give c + 2r = W | brief §4.2 |
| `endZone` | e | m | 1.00 (each end) | 0.5–1.2 | brief §4.2 ("1.0 m end zones" = 1.0 m each end; see §11) |
| `bayW` | b | m | 0.75 | 0.60–0.90 | brief §4.2 |
| `tierLowZ0` `tierLowZ1` | z | m | 0.10, 1.15 | floor 0.05–0.20, any 0.05 step | brief §4.2 (1.05 clear) |
| `tierUpZ0` `tierUpZ1` | z | m | 1.20, 2.50 | any 0.05 step | brief §4.2 (1.30 clear, shelf beam 0.05) |
| `shelfStep` | — | m | 0.05 | 0.05 | brief §4.2 |
| `bayClear` | c_b | m | 0.02 | 0.01–0.05 | assumed |
| `railX0` `railX1` | — | m | 0.95, 10.95 (10 m) | inside the box | brief §4.2 (rail 10 m, centred) |
| `railV` `railA` | v_x, a_x | m/s, m/s² | 1.5, 2.0 | v 1.0–2.0, a 0.5–4.0 | v brief; a assumed |
| `liftZ0` `liftZ1` | — | m | 0.60, 2.00 (1.4 m stroke) | 0.05 step | stroke brief; ends assumed (§6) |
| `liftV` `liftA` | v_z, a_z | m/s, m/s² | 0.5, 1.0 | v 0.3–1.0, a 0.5–2.0 | v brief; a assumed |
| `yawMax` `yawV` `yawA` | — | °, °/s, °/s² | 180, 120, 240 | — | ±180° brief; speeds assumed |
| `armReach` | R | m | 1.30 | 1.0–1.8 | brief §4.2 |
| `armMinReach` | r_min | m | 0.25 | 0.15–0.40 | assumed (inner dead zone) |
| `armUpper` `armLower` | L1, L2 | m | 0.65, 0.65 | L1 + L2 = R | assumed |
| `armPayload` | m_a | kg | 12 (20 preferred) | 10–35 | brief §4.2 |
| `gripperKg` | m_g | kg | 2.5 | 1.5–4.0 | assumed |
| `sheetLoaderKg` | m_L | kg | 50 (0 = none) | 0 or 40–80 | net after head; brief §4.2 says "vacuum sheet loader" |
| `sheetHeadKg` | m_h | kg | 5.0 | 3–8 | assumed vacuum head |
| `sheetLen` `sheetWid` `sheetThk` `sheetDensity` | — | m, m, m, kg/m³ | 2.44, 1.22, 0.018, 680 | fixed | sheet brief §4.2; 680 kg/m³ gives the brief's ~36 kg |
| `trayW` `trayD` `loadH` | — | m | 0.60, 0.45, 0.35 | w 0.4–0.7 | assumed |
| `trayMaxKg` `trayTareKg` | — | kg | 12, 1.5 | — | brief §4.2 ("trays ≤ 12 kg"); tare assumed |
| `trayGap` `pickRise` | — | m | 0.02, 0.20 | — | assumed (tray 20 mm behind rack face; pick point this high above bay floor) |
| `traysPerBay` | — | trays | 1 | 1–8 | one accessible position assumed; require a fit and reach check before increasing |
| `tPick` `tStow` `tDeploy` `tPlace` `tTool` | — | s | 4, 2, 2, 4, 8 | 1–10 | assumed (brief: 15–25 s per transfer); doc 04 uses a separate 20 s benchmark |
| `refDx` | d_ref | m | 6.0 | 3–9 | brief §4.2 ("move up to 6 m") |
| `toolInset` | — | m | 0.05 | 0.03–0.10 | assumed (tool centre kept this far from bay walls) |
| `collisionClear` | c_s | m | 0.03 | 0.02–0.05 | assumed handling allowance |
| `walkwayMin` | — | mm | 600 | fixed | NEED-011 target |
| `productW` `productH` `productL` | — | m | 2.2, 2.4, 3.0 | fixed | NEED-022 target |
| `pieceMax` `upperMax` | — | kg | 250, 80 | fixed | NEED-019, NEED-029 targets |
| `routerH` `routerW` `routerD` | — | m | 2.40, 0.70, 0.50 | — | brief §4.2 ("~0.7 × 0.5 × 2.4") |

Modules (`shop.modules[]`) each carry: id, bay (one bay id, or two for a merged column), envelope w × d × h, mass kg, piece masses kg, and a list of hand-off points {bay, x, y, z, role}. A hand-off point is where the gripper meets the tray or part. The default is the tray centre: 0.45 + 0.45/2 + 0.02 = 0.695 m from the corridor centreline (lateral), bay centre in x, and `pickRise` above the bay floor (z = 0.30 lower tier, 1.40 upper tier). Modules are placeholders from brief §4.2 until measurements replace them (see the T6 table in §10): router 700 kg, mill 480 kg, oven 380 kg, electronics 140 kg, tool rack 110 kg, printer 62 kg each, inspection 45 kg, tray rack 41 kg gross allowance each including an empty tray where fitted (40 trays in 41 racks).

## 5. Outputs

- **Findings:** the 15 checks plus 2 advice findings of section 3, ids `shop-layout.*`, worst first (the lab sorts by margin). Each has `says`, `how`, `sums` line by line, `source`, `limits`, and `fixes` to be retested. `shop-layout.reach-corner` and `shop-layout.coverage` carry `pairs` for the worst point, `shop-layout.collision` carries `pairs` of blocking obstacle and load, worst first.
- **How the sentences read (examples):** "The worst bay corner sits 1.142 m from the shoulder, inside the 1.30 m reach by 0.158 m: short of the 0.20 m target, above the 0.05 m floor." · "All 52 bays pass the radial screen at their hand-off points; the closest has 0.543 m to spare." · "The tallest module is the router at 2.40 m in a 2.40 m two-tier column: it touches the top beam, 0.000 m gap against 0.020 m asked." · "A 6 m transfer takes 16.75 s: 4.75 s of travel plus 12 s of pick and place."
- **Plots:** (1) reach margin against bay position for all 52 hand-off points and the 4 corner points per bay, with marks at 0.20 and 0.05 m; (2) transfer time against rail distance (six curves: same tier/same side, other tier or side, and with a tool change).
- **Table columns for `make_files`:**

| File | Columns |
| --- | --- |
| `layout.csv` | bay id, side (A/B), tier (L/U), k (0–12), x0, x1, y0, y1, z0, z1 (m), module id, module kg, pick x, y, z (m) |
| `modules.csv` | module id, bay ids, w, d, h (m), mass kg, piece masses kg, tier, merged column (yes/no) |
| `transfers.csv` | from bay, to bay, rail distance m, lift m, base turn °, time s, travel s, tool change (yes/no), clear m, blocked (yes/no), blocking pair |

- **Diagram data for the page:** the bay map as a 4 × 13 grid (rows AL, AU, BL, BU; columns 00–12) coloured by check state, and the cross-section bands (table in §6) drawn to scale.
- **Data for `make_files`:** `layout.csv` (bay id, side, tier, k, x0, x1, y0, y1, z0, z1, module id, module kg, pick x, y, z); `modules.csv` (id, bays, envelope, kg, piece list, upper/lower); `transfers.csv` (from bay, to bay, distance, time, with/without tool change); `layout.svg` (cross-section and bay map). `make_files` runs the study first and writes nothing for a layout that fails a check.

## 6. How the sums work

### 6.1 The box, the racks and the bay grid (TypeScript, closed form)

- Frontage F = L − 2e = 11.9 − 2 × 1.0 = 9.9 m.
- Positions per row n = floor(F / b) = floor(9.9 / 0.75) = 13; spare = 9.9 − 13 × 0.75 = 0.15 m, split 0.075 m each end.
- Bay grid runs x = 1.0 + 0.075 = 1.075 m to 10.825 m. Position k spans [1.075 + 0.75k, 1.825 + 0.75k]; centre x_k = 1.45 + 0.75k, k = 0…12 (1.45 … 10.45 m).
- Bays = n × 2 sides × 2 tiers = 52. Check c + 2r = 0.90 + 1.30 = 2.20 = W.
- Cross-section bands (y from the corridor centreline; side A is +y, side B is −y):

| y band (m) | Width (m) | What is there |
| --- | --- | --- |
| −1.10 … −0.45 | 0.65 | side B rack: lower tier z 0.10–1.15, upper tier z 1.20–2.50 |
| −0.45 … +0.45 | 0.90 | corridor; the gantry beam, lift carriage and base run on y = 0 |
| +0.45 … +1.10 | 0.65 | side A rack, same tiers |
| z 2.50–2.55 / z 1.15–1.20 / z 0–0.10 | 0.05 / 0.05 / 0.10 | top beam + ceiling gap / shelf beam / bottom shelf (shelf beam left out at a merged column) |

Cross-section, looking down the container (side A on the right):

```
y = -1.10      -0.45   0   +0.45      +1.10   (m)
  +--------------+-----+-----+--------------+  z = 2.55 ceiling
  | upper tier B |     |     | upper tier A |  1.20 - 2.50  (13 bays each side)
  |==============|     |     |==============|  1.15 - 1.20  shelf beam (left out at a merged column)
  | lower tier B |  corridor | lower tier A |  0.10 - 1.15  (13 bays each side)
  +--------------+-----+-----+--------------+  z = 0.10 bottom shelf
  |__________________________________________|  z = 0 floor
                     ^
                     gantry on the centreline y = 0; shoulder z = 0.60 ... 2.00
```

- Bay ids: side (A, B) + tier (L lower, U upper) + two-digit position, e.g. `AL02`, `BU10`.
- Rail covers the grid: outermost permitted pick x = 1.075 + 0.05 = 1.125 ≥ 0.95 and 10.825 − 0.05 = 10.775 ≤ 10.95 → 0.175 m to spare each end, 13 of 13 positions.
- Module fit: clearance = min((b − w)/2, r − d, tier clear − h) (a merged column uses 2.50 − 0.10 = 2.40 m clear). Worst module is the router: min(0.025, 0.15, 2.40 − 2.40) = 0.000 m.
- Gross walkway = c = 0.90 m with modules stowed (no module may stand in front of y = ±0.45; `bay-fit` enforces r − d ≥ 0.02). Subtract intrusions including parked robot, uprights, controls and services along the entire entry and escape route. Prove ≥ 600 mm stowed (SC-005) and separate safe access during removal.
- Door gauge = min((doorW − productW)/2, doorH − productH) = min((2.34 − 2.2)/2, 2.58 − 2.4) = min(0.07, 0.18) = 0.07 m.
- Corridor gauge (advice) = c = 0.90 m against the 2.2 m target product width: a rigid product wider than the corridor cannot pass the rack ends.
- Piece mass = max over every module's piece list = 210 kg (oven); upper slide-out = max kg among modules on the upper tier = 62 kg (printer).

### 6.2 Reach: `shop_reach` kernel in the Rust engine (`engine/src/reach.rs`)

Why an engine kernel: the study sweeps 52 bays × 4 corner points + 52 hand-off points for reach, and every transfer path in 20 mm steps for collision and clearance, many times over when `find_fixes` tries knob changes. That is many thousands of poses and segment-box tests, so it goes in Rust (brief §8: anything that works the processor hard runs in the engine). TypeScript builds the job and turns the answer into findings.

- **Signature.** ABI: `shop_reach_run(p: *const f64, n: usize) -> usize` in `engine/src/abi.rs`, declared `pub mod reach;` in `engine/src/lib.rs`. TypeScript: `Engine.shopReach(job: ReachJob): ReachAnswer` in `src/bench/sim/engine.ts`, next to `frame` and `warm`. Known-answer tests in `engine/tests/reach.rs`: compare closed forms before display rounding to 1e-9.
- **Inputs (`ReachJob`).** `rail` {x0, x1, v, a}; `lift` {z0, z1, v, a}; `base` {yawMax, v, a}; `arm` {reach, minReach, upper, lower}; `box` {x0, x1, y0, y1, z0, z1}; `racks` (2: corridor face y, back y, tier floors and ceilings, beam z); `bays` [{id, side, tier, k, x0, x1, z0, z1, mergedColumn}]; `obstacles` [{name, lo, hi}] (module envelopes, shelf beams except at merged columns, box walls, floor, ceiling); `points` [{bay, x, y, z, role: pick|place|tool|handoff}]; `loads` [{w, d, h, kg}]; `transfers` [{from, to, load, toolChange}]; `times` {pick, stow, deploy, place, tool}; `clearance` (m).
- **Outputs (`ReachAnswer`).** Per point, worst first: `dist`, `margin = reach − dist`, `reachable`, `by` (which limit blocks: "reach 1.30 m", "Z stroke top 2.00 m", "Z stroke bottom 0.60 m", "inner dead zone 0.25 m", or a bay-opening pair like ["arm line", "bay BU10 side wall"]). Per transfer: `time` and its parts (`tX`, `tZ`, `tR`), `clear` (smallest clearance, m; negative means overlap), `blocked`, `pair` [load or link, obstacle], `at` (distance along the path). Counts: points, unreachable, blocked transfers, over-time transfers. A sorted worst-first list of the 20 tightest points and transfers.

**What runs, in order.** (1) TypeScript builds the bay grid from the knobs and names every bay. (2) It turns the 4 inset back corners (two x ends × two heights) of every bay and every declared hand-off point into `points`. (3) It turns solid module parts around declared docking openings (unbroken envelopes if unknown), shelf beams (except merged columns), floor, ceiling and walls into `obstacles`. (4) It writes the transfer list (job moves, or the reference move and its tool-change twin). (5) One call, `e.shopReach(job)`: the kernel loops over points for distance and margin, then over transfers for path clearance and time, keeping the worst first. (6) The lab turns the answer into the findings of section 3 (findings with code already set, engine answers plugged in) and runs the light checks in TypeScript. (7) If a finding fails, `find_fixes` changes one knob at a time from the list in section 7, calls again, and keeps the changes that close the check.

**Reach sum.** The shoulder sits on the corridor centreline at any rail x and any height z_s in [liftZ0, liftZ1]. For a point (x_p, y_p, z_p):

- shoulder height chosen best: s = min(liftZ1, max(liftZ0, z_p)); x_shoulder = min(x1, max(x0, x_p));
- distance d = √((y_p)² + (z_p − s)² + (x_p − x_shoulder)²); margin = R − d;
- reachable if d ≤ R and d ≥ r_min and the straight line from shoulder to point crosses the rack face plane (|y| = 0.45) inside the bay opening with `toolInset` to spare. Otherwise the point is blocked and the kernel names the limit.

This is only a radial and opening screen. A failed inner-radius test at the closest shoulder may admit another shoulder pose. Coverage counts all 52 nominal bay centres, one per bay including both halves of a merged column. Actual service requires valid hand-offs, approach paths and load ratings, not just this percentage.

**Collision sum.** Model extraction, concurrent X/Z/turn travel and insertion, including the tool-change detour if present. Keep the tray level and axis-aligned by wrist compensation. At a centreline TCP the shoulder needs an offset to stay outside the inner radius. Require a continuous shoulder and elbow path, not the better elbow at each sample. Test the tray box and both arm capsules (radius 0.06 m) against solids, excluding only designed contacts. A gap below 0.030 m blocks a move; zero means touch, negative means overlap. A 20 mm translation step can miss 10 mm of approach for a translating box; it gives no such bound for rotating links. Require a sweep bound or flag clearance unverified. Without docking geometry or a continuous pose, never return a path pass.

**Worked example — the worst bay corner (NEED-026).** Take the tier bottom on side A: y_p = 0.45 + 0.65 − 0.05 = 1.05 m (50 mm inside the back wall), z_p = 0.10 + 0.05 = 0.15 m. The lowest the shoulder can go is z_s = 0.60 m, so the vertical gap is 0.45 m. With R = 1.30 m:

1. d = √(1.05² + 0.45²) = √(1.1025 + 0.2025) = √1.305 = 1.14237 m
2. margin = 1.30 − 1.14237 = **0.15763 m**; margin ratio = 0.15763 / 0.20 = 0.788 → below target, above the 0.05 m floor. The tier top is the same by symmetry: z_p = 2.50 − 0.05 = 2.45 m, shoulder capped at 2.00 m, gap 0.45 m, same 0.15763 m.
3. The brief's own sum, at the bare back wall (no inset) and shoulder level: 1.30 − 1.10 = 0.20 m exactly. But the shoulder cannot be level at the tier ends: the bare corner at z = 0.10 gives d = √(1.10² + 0.50²) = √1.46 = 1.20830, margin 0.09170 m.
4. Candidate changes for the **inset** check only: (a) `armReach` 1.35 → margin 1.35 − 1.14237 = 0.20763 m (needed: 1.14237 + 0.20 = 1.34237); (b) `liftZ0` 0.45, `liftZ1` 2.15 (stroke 1.7 m): gap 0.30 m, d = √(1.05² + 0.30²) = √1.1925 = 1.09202, margin 0.20798 m; (c) keep pick rows within 0.20 m of the tier ends free: worst point z = 0.30 / 2.30, gap 0.30, same 0.20798 m; (d) rows at the tier ends inset 0.10 m from the back wall: y_p = 1.00, d = √(1.00² + 0.45²) = √1.2025 = 1.09659, margin 0.20341 m. For the bare NEED-026 corner, even 1.35 m gives just 0.14170 m. Keep that check open: require R ≥ √1.46 + 0.20 = 1.40831 m (rounded up) or an agreed smaller operating envelope. Resize the links with R.

**Worked example — hand-off points and coverage (NEED-007).** Hand-off point lateral 0.695 m, z = 0.30 lower tier: shoulder 0.60, d = √(0.695² + 0.30²) = √(0.48303 + 0.09) = √0.57303 = 0.75698, margin 0.54302 m. Upper tier: z = 1.40 = shoulder, d = 0.695, margin 0.605 m. All 52 bays pass → coverage 100 / 100 → margin 1.000. Nearest hand-off: 0.695/0.25 = 2.78. Side gap (0.75 − 0.60)/2 = 0.075 m, corridor side gap 0.225 m, rear gap 0.18 m. But the tray bottom clears the nominal shelf by only 0.20 − 0.35/2 = **0.025 m**. A 30 mm rack base would even overlap the tray by 5 mm. Move the centre up to at least 0.235 m above the bay floor for that base and recheck all poses and times.

**Worked example — transfer time (NEED-027).** Trapezoid move time: t = d/v + v/a when d ≥ v²/a (long move), else t = 2√(d/a) (short move, never reaches full speed). A transfer's handling time is tPick + tStow + tDeploy + tPlace = 4 + 2 + 2 + 4 = 12 s, added to the travel time; the axes run together so travel = max(tX, tZ, tR); a tool change adds tTool.

Reference move: pick at AL02 (x = 2.95, z = 0.30, shoulder 0.60) → place at BU10 (x = 8.95, z = 1.40, shoulder 1.40): 6 m along the rail, 0.80 m of shoulder lift, 180° of base.

1. Rail: v²/a = 1.5²/2.0 = 1.125 m ≤ 6 → tX = 6/1.5 + 1.5/2.0 = 4 + 0.75 = 4.75 s. (Short-move branch check: 0.5 m → 2√(0.5/2.0) = 1.00 s; and v²/a = 1.125 m.)
2. Lift: v²/a = 0.5²/1.0 = 0.25 m ≤ 0.80 → tZ = 0.8/0.5 + 0.5/1.0 = 1.6 + 0.5 = 2.1 s.
3. Base: v²/a = 120²/240 = 60° ≤ 180° → tR = 180/120 + 120/240 = 1.5 + 0.5 = 2.0 s.
4. Travel = max(4.75, 2.1, 2.0) = 4.75 s. Time = 12 + 4.75 = **16.75 s** → margin 20 / 16.75 = 1.194.
5. With a tool change: 16.75 + 8 = **24.75 s** → margin 20 / 24.75 = 0.808 (within the 30 s limit). To stay within 20 s the tool change may take at most 20 − 16.75 = 3.25 s; `tTool` 3.2 gives 19.95 s (margin 1.003), 3.0 gives 19.75 s (1.013).

Transfer time against rail distance (seconds; "other side/tier" = 0.80 m lift and 180° base; last column adds an 8 s tool change). This table is handed to doc 04.

| Rail distance (m) | tX (s) | Same side, same tier | Other side and tier | With tool change |
| --- | --- | --- | --- | --- |
| 0.75 | 1.22 | 13.22 | 14.10 | 22.10 |
| 1.5 | 1.75 | 13.75 | 14.10 | 22.10 |
| 3.0 | 2.75 | 14.75 | 14.75 | 22.75 |
| 4.5 | 3.75 | 15.75 | 15.75 | 23.75 |
| 6.0 | 4.75 | 16.75 | 16.75 | 24.75 |
| 9.0 | 6.75 | 18.75 | 18.75 | 26.75 |

Over all 52 × 52 = 2,704 ordered bay-to-bay moves (hand-off points, no tool change): mean 15.08 s, median 14.75 s, 95th percentile 17.75 s, shortest 12.00 s (same bay), longest 18.75 s (end to end, 9.0 m); none over 20 s. With an 8 s tool change 2,652 of 2,704 go over 20 s, longest 26.75 s. These are timing-only estimates; repositioning between moves, path feasibility and tool detours are not included. At the unrounded mean, an 8 h run (28,800 s) fits 1,909 transfers; at 20 s, 1,440; at 25 s, 1,152.

**Worked example — payloads (NEED-006).**

- Routine lift: loaded tray 12 kg + gripper 2.5 kg = 14.5 kg. 12 kg arm: 12 / 14.5 = 0.828, fails (if 10 kg is net, 12 − 2.5 = 9.5 kg also misses that floor). 20 kg arm: 20 / 14.5 = 1.379, passes (still short of NEED-006's 25 kg target); 25 kg arm: 1.724 for this lift, but a 25 kg net target would require 27.5 kg gross.
- Ply sheet: 2.44 × 1.22 × 0.018 = 0.05358 m³; × 680 kg/m³ = **36.436 kg**. With no loader: 12 − 5 = 7 kg → 0.192. A 35 kg arm with a 5 kg vacuum head: 30 / 36.436 = 0.823; even bare, 35 / 36.436 = 0.961. An arm that lifts the sheet itself needs ≥ 36.436 + 5 = 41.44 kg, outside the brief's 20–35 kg range. A 50 kg net vacuum sheet loader: 50 / 36.436 = 1.372, passes. If 50 kg includes the head, compare 50/41.436 = 1.207.
- **Sheet route unresolved.** With the long edge vertical, 2.44 m exceeds 2.40 m clear; the other edge needs 1.22 m across a 0.75 m column. Turning the sheet landscape requires 2.44 m along the rack, at least four pitches before tooling. The 2.38 m router fix clears its beam but cannot enclose this cut. Show continuous feed or redesign the rack and loader, including clamps, guarding and stock staging. Test the 2440 × 1220 mm minimum and 2500 × 1250 target separately. Neither tilting nor removing a beam alone proves fit.

**Only first-order.** The reach envelope is a sphere with an inner dead zone; wrist orientation, joint limits and singularities are not modelled. The lift stroke ends (0.60 / 2.00 m) are assumed, not from the brief. The payload rating is taken to hold over the whole envelope (the real proof is a load test at full reach). Collision uses boxes for the load and two capsules for the arm, not the real link shapes; hoses, cables, the gantry beam and the carriage are assumed to stay inside the corridor envelope. The travel time is a trapezoid; servo tuning, settling, grip and release delays are the assumed `tPick`…`tPlace`. No deflection, no thermal growth, no tolerance stack on the bay grid (±5 mm shelf pins would show as clearance, not modelled).

## 7. Candidate fixes to test in the Bench

| Finding | Plain sentence | Change (knob → value) | Result |
| --- | --- | --- | --- |
| `shop-layout.bay-fit` | "Make the router 20 mm shorter so it clears the top beam." | `routerH` 2.40 → 2.38 | clearance 0.020 m, margin 1.000 |
| `shop-layout.reach-corner` | "Fit a 1.35 m arm, or lengthen the Z stroke to 1.7 m, or keep the top and bottom 0.20 m of each tier free of pick points." | `armReach` 1.30 → 1.35; or `liftZ0` 0.45, `liftZ1` 2.15; or inset the tier-end pick rows 0.20 m | margin 0.20763 (1.038); 0.20798 (1.040); 0.20798 (1.040) |
| `shop-layout.reach-corner` | "At the back wall, keep tier-end pick rows 0.10 m in from the back." | pick rows at tier ends: y 1.05 → 1.00 | margin 0.20341 (1.017) |
| `shop-layout.payload-arm` | "Use the 20 kg arm; 25 kg if you want NEED-006's target too." | `armPayload` 12 → 20 (or 25) | margin 1.379 (or 1.724) |
| `shop-layout.payload-sheet` | "Fit the vacuum sheet loader on the gantry; no arm in the 20–35 kg range lifts a 36 kg sheet." | `sheetLoaderKg` 0 → 50 | margin 1.372 |
| `shop-layout.tool-change` | "Make the tool change take 3.2 s or less for this 6 m move; even 3.2 s fails at 9 m." | `tTool` 8 → 3.2 (or 3.0) | 19.95 s (1.003) or 19.75 s (1.013) |
| `shop-layout.upper-service` | "Keep the mill and oven on the lower tier." (if a heavy module is put upstairs) | move module to a lower bay | 80 / mass |
| `shop-layout.rail-span` | "Keep 1.0 m end zones; 14 positions need a rail 10.4 m long." | `endZone` → 1.0 | 13 / 13 |
| `shop-layout.sheet-column` (advice) | Reserve a multi-bay feed path and recheck the grid. | redesign | open |
| `shop-layout.corridor-gauge` (advice) | "Send anything wider than the 0.90 m corridor out flat-packed on trays." | — | — |

## 8. Where it plugs in

- **Model:** `src/bench/shop/plan.ts` (Shop types), `src/bench/shop/layout.ts` (`grid(plan)`, `obstacles(plan)`, `job(plan): ReachJob`).
- **Lab:** `src/bench/lab/shop/layout.ts` exports `layout(shop: ShopPlan, e: Engine): LayoutResult` — returns `{ findings, plots, diagram }` (finding ids `shop-layout.*`). Light checks (bay count, rail span, bay fit, dead zone, payloads, walkway, door, corridor, piece and upper masses, advice) are TypeScript; reach, collision and time come from `e.shopReach(job)`.
- **Study registry** (`src/bench/studio/study.ts`): `Group` gains `"space"`; entry `{ id: "shop-layout", group: "space", name: "Layout and reach", says: "Checks every bay is reachable, clear and fits its module.", takes: 0.5 }`. Register it in `src/bench/shop/studies.ts` via `shopStudies(plan)` and `shopStudy(plan, e, id, args)` (07).
- **Tools:** `study_design` (id `shop-layout`; estimated ~0.5 s, returns findings and the transfer table); `read_design` (lists the `shop.layout` knobs with values and ranges); `change_design` (changes any knob in section 4 by name, e.g. `armReach`, `armPayload`, `liftZ1`, `tTool`, `routerH`, `sheetLoaderKg`); `find_fixes` (tries the changes of section 7 and reports the ones that close the check); `make_files` (writes `layout.csv`, `modules.csv`, `transfers.csv`, `layout.svg`, and refuses a failing layout). Use the shared shop tools in 07.
- **UI:** the study row appears in the analysis list (`src/bench/ui/Analyse.tsx`, fed by `useStudies`); the lens strip (`src/bench/ui/Lenses.tsx`, `KINDS`) gains a "Space" entry if the shop is shown there. New view (proposed; 07 confirms): a shop panel `src/bench/ui/Shop.tsx` showing the 4 × 13 bay map coloured by state, the cross-section, and the arm reaching into a selected bay. `src/bench/ui/view` of the machine does not read a shop plan today.
- **Other studies:** layout hands out the numbers listed in the hand-over table below.

**Hand-over to the other documents.**

| Goes to | What layout gives |
| --- | --- |
| 04 throughput and storage | Bay centres x_k = 1.45 + 0.75k (k 0…12), tiers z 0.10 / 1.20, hand-off point (x_k, ±0.695, 0.30 or 1.40); the transfer-time table and the 2,704-move statistics in §6 (mean 15.08 s, max 18.75 s, max with tool change 26.75 s); 41 tray positions, 40 trays; tool time is added once per affected move. |
| 06 cost roll-up, and floor load | 51 modules, 3.784 t (lower tier 2.671 t, upper tier 1.113 t), heaviest piece 210 kg; add the rack frame (~1.2 t) to reach the brief's ~5 t; 5 t over 26.2 m² is 191 kg/m² before stock, handling plant and other unlisted loads. The 1,216 kg frame balance is not a structural estimate. |
| 05 safety case | Nominal travel region, not a swept or safe boundary: corridor y −0.45…+0.45, x 1.0…10.9, z 0.10…2.50, plus entry into each bay to y = ±0.92; arm reach zone 1.30 m from the shoulder; pinch gaps: tray side to bay wall 0.075 m, tray to rack face 0.02 m; slide-out envelope: a module pulled 0.50 m into the corridor leaves 0.40 m of walkway (the 0.90 m walkway holds only with modules stowed); people enter only through the 1.0 m end zone at the door; exit limits: corridor 0.90 m, door 2.34 × 2.58 m; the 0.20 m reach margin zone is not a guarded boundary, it is a reach reserve. |
| 03 air and thermal | Corridor cross-section 0.90 × 2.40 = 2.16 m² and volume 9.9 × 0.90 × 2.40 = 21.4 m³ of the 66.8 m³ inner volume; the upper tier (1.20–2.50) holds 4 printers, inspection and 20 tray bays (heat source positions by bay id); supply low in the corridor is below z = 0.60 (shoulder stroke bottom); extract at the ceiling 2.50–2.55 and at the upper tier. |

## 9. Limits

- **Not covered:** rack and gantry frame strength, stiffness and vibration (a frame study or doc 05; the brief's load estimate is unverified); container floor rating and anchoring (R-01); servo dynamics, settling and look-ahead; full 6-axis kinematics, wrist orientation and singularities; exact link shapes, cable and hose dress packs; the gantry beam and carriage shape; tolerance stack on the bay grid; air, dust, heat, fire, power, noise; module process envelopes (e.g. whether the router really takes a 2440 mm sheet, NEED-003); ergonomics of reaching the upper tier (work at height); the tool and gripper design; the control software that avoids obstacles in practice.
- **Needs a real test or a qualified person:** reach and collision confirmed against the robot supplier's reach drawing and a dry run of the built cell (the brief's rule: build the gantry as a stand-alone test article first); a full-reach load test for NEED-006; a timed dry run for NEED-027; a structural check of the rack for the floor and the 5 t load (structural engineer, R-01); the safety case under the standards the brief names (ISO 12100 risk assessment, ISO 13849 safety control, IEC 60204-1 electrical, ISO 10218-1/-2 industrial robots, ISO/TS 15066 collaborative operation, and for the cell boundary ISO 14120 guards, ISO 14119 interlocking devices) — names only, no clause numbers are claimed here; container box dimensions to ISO 668 / ISO 1496-1 and the door gauge checked on the real container.
- **Assumptions:** shoulder on the corridor centreline with the stated 0.60–2.00 m stroke range; spherical reach envelope with an inner dead zone of 0.25 m; rated payload holds everywhere in the envelope; modules sit wholly inside their bays; shelf beams exist everywhere except at merged columns; trays are picked by their centre and carried axis-aligned; the lift carriage, beam and cables stay within the corridor rectangle; transfers move one load at a time.
- **What would change the answers most:** real module envelopes and masses; a real arm datasheet (reach, dead zone, rating at reach, wrist size); the lift stroke ends; the tool-change time; the end-zone reading.

## 10. Test cases (proposed file `tests/shopLayout.test.ts`, engine tests in `engine/tests/reach.rs`)

The T6 fixture (`shop.layout` defaults plus this module set, 51 modules over 52 bays): AL00 tool rack (0.70 × 0.60 × 1.00, 110 kg, pieces 70 + 40); AL01 + AU01 panel router, merged column (0.70 × 0.50 × 2.40, 700 kg, pieces 180 + 160 + 140 + 120 + 100); AL02 mill (0.70 × 0.60 × 1.00, 480 kg, pieces 200 + 120 + 90 + 70); AL03 oven (0.70 × 0.60 × 1.00, 380 kg, pieces 210 + 100 + 70); BL00 electronics bench (0.70 × 0.60 × 0.95, 140 kg, pieces 90 + 50); AU02, AU03, AU04, BU04 printer towers (0.65 × 0.60 × 1.15, 62 kg each); AU05 inspection bench (0.70 × 0.55 × 1.00, 45 kg); the other 41 bays tray racks (0.70 × 0.62 × 1.00 lower, 1.20 upper; 41 kg allowance per rack, one tray position each). Treat each single-piece module as one piece. Transfer list: the reference move AL02 → BU10 without and with a tool change.

Bay map of the fixture (tool = tool rack, R = router column half, M = mill, O = oven, E = electronics, P = printer, I = inspection; every other bay = tray rack):

```
pos   00   01   02   03   04   05   06   07   08   09   10   11   12
AL    tool  R    M    O   tray tray tray tray tray tray tray tray tray
AU   tray   R    P    P    P    I   tray tray tray tray tray tray tray
BL    E   tray tray tray tray tray tray tray tray tray tray tray tray
BU   tray tray tray tray  P   tray tray tray tray tray tray tray tray
```

| Case | Given | Expect (use unrounded formulas; round only for display) | Proves |
| --- | --- | --- | --- |
| **T1 Bay grid** | L 11.9, e 1.0 each end, b 0.75, c 0.90, r 0.65, W 2.2 | frontage 9.9; n 13; spare 0.15; start 1.075; x_0 1.45, x_12 10.45; bays 52; `bay-count` value 52, margin 52/48 = 1.083; rail cover 1.125 ≥ 0.95 and 10.775 ≤ 10.95 (0.175 spare); c + 2r = 2.2 | The brief's 52-bay count comes from 1.0 m end zones at each end; rail and grid line up |
| **T2 Reach at the corner** | R 1.30, stroke 0.60–2.00, corner (1.05, 0.15) and (2.45) | d 1.14237, margin 0.15763, margin ratio 0.788, `ok` false; bare corner (1.10, 0.10) margin 0.09170; fixes: reach 1.35 → 0.20763; stroke 0.45–2.15 → 0.20798; tier-end rows 0.20 m in → 0.20798; back rows 0.10 m in → 0.20341; kernel matches hand sums to 1e-9 | The reach formula and the brief's reach claim's hidden vertical gap |
| **T3 Payloads** | tray 12 kg, gripper 2.5, arm 12/20/25 kg; sheet 2.44 × 1.22 × 0.018 × 680 | routine lift 14.5; 12 kg → 0.828 fails; 20 → 1.379; 25 → 1.724; sheet 36.436 kg; no loader 7 kg → 0.192; 35 kg arm + 5 kg head 0.823 (bare 0.961); loader 50 → 1.372; arm needed 41.44 kg; changing `armPayload` to 35 leaves `payload-sheet` failing with no loader | NEED-006 and that the brief's 20–35 kg arm option cannot lift the sheet |
| **T4 Transfer time** | reference move 6 m, 0.80 m lift, 180°, tPick 4, tStow 2, tDeploy 2, tPlace 4 | tX 4.75, tZ 2.10, tR 2.00, travel 4.75, time 16.75, margin 1.194; with tool 8 → 24.75, margin 0.808, `ok` false; `tTool` 3.2 → 19.95 (1.003); short branch tX(0.5) = 1.00, tZ(0.25) = 1.00; table rows of §6 match | The cycle model, both trapezoid branches, the tool-change overrun and its fix |
| **T5 Collision and obstacles** | Empty opening; then 0.72 m tray; then full-front module | 0.60 m tray side gap 0.075 m but bottom 0.025 m: blocked. Wider tray side gap 0.015 m: blocked. Solid front: overlap, name obstacle. Control: isolated tray box with rise 0.25 and empty opening clears shelf by 0.075 m. Retain timing on failure. Missing paths never pass. | Separate static gaps from full path checks |
| **T6 Full grid** | Fixture above | Nine screens pass: 52 bays, rail 13/13, nominal coverage 52/52, dead-zone ratio 2.78, net loader ratio 1.372, cycle 16.75 s, door gap 0.07 m, pieces 210 kg, upper 62 kg. Five fail: bay-fit 0, inset reach 0.15763, tray clearance ≤ 0.025, arm 12/14.5, tool move 24.75 s. Stowed walkway unverified. Flag sheet and exit warnings. Shorter router, 1.35 m reach, 20 kg arm and 3.2 s tool swap only clear their individual screens. | No integrated pass |
| **T7 Failure cases** | (a) one bay has no pick point; (b) a transfer names bay index 52; (c) `armReach` 0 or NaN, `railX1` < `railX0`; (d) a 0.80 m wide module in a 0.75 m bay; (e) the 480 kg mill swapped into AU06; a piece of 260 kg; (f) `endZone` 0.5 each end; (g) kernel-only R 0.80, links 0.40 each, bypass UI range | (a) coverage 51/52 = 98.08 %, margin 0.981, fails and names the bay; (b) throws "transfer 0: no bay 52"; (c) throws, no finding returned; (d) bay-fit −0.025 m, margin −1.25, fails; (e) upper-service 80/480 = 0.167 fails; module-removal 250/260 = 0.962 fails; (f) 14 positions, 56 bays (bay-count 1.167 still passes) but rail-span 12/14 = 0.857 fails: inset edges of positions 0 and 13 are 0.20 m outside the rail; (g) coverage 0 % and reach-corner −0.3424 m | Wrong or missing inputs fail loud or fail; none passes silently |
| **T8 Time budget** | the T6 grid with all ordered pairs run three times with the engine loaded | whole study ≤ 2.0 s on the test machine (registry says `takes: 0.5`); the one `shopReach` call (260 reach points, 2,704 transfers) ≤ 0.3 s; two runs give bit-identical numbers; test reads the engine from `src/bench/sim/engine.wasm` and fails clearly if it is missing | Proposed performance target on every knob change and inside `find_fixes` |

## 11. Open questions — what the brief must settle first

1. **End zones.** "11.9 m less 1.0 m end zones = 9.9 m" only works as 1.0 m at each end (11.9 − 2.0 = 9.9; 13 positions; 52 bays; rail covers all 13). Read as 1.0 m total it gives 10.9 m, 14 positions, 56 bays — and a 10 m rail misses the outer two positions by 0.20 m each. Confirm 1.0 m each end.
2. **Worst-corner definition.** Is the pick point the hand-off point (0.695 m lateral, margin 0.543 m) or any point to the back wall (1.05 m lateral with the 50 mm tool inset, margin 0.158 m)? With the brief's 1.3 m arm and 1.4 m Z stroke the back-wall corner at the tier ends misses the 0.20 m target. Choose: 1.35 m arm, 1.7 m Z stroke, or tier-end rows kept 0.20 m off the tier ends.
3. **Arm payload.** 12 kg is not enough for a 12 kg loaded tray plus a gripper (14.5 kg). Confirm the 20 kg option (brief "20 kg preferred"), and whether NEED-006's 25 kg target means a 25 kg arm.
4. **Sheet handling.** The 20–35 kg arm option in §4.2 cannot lift a 36.4 kg sheet (35 kg bare = 0.96 of the mass; with a 5 kg vacuum head 0.82). Confirm the dedicated vacuum sheet loader (≥ 37 kg net for this stock; 50 kg assumed). Also the 2.44 m upright sheet is taller than the 2.40 m merged bay: confirm the router column stands on its own floor with clear height ≥ 2.44 m, and enough horizontal feed width (§6).
5. **Tool-change budget.** Is a 20 s target meant for moves with a tool change too? That leaves 3.25 s for the change on a 6 m move; otherwise 24.75 s sits inside the brief's 25 s estimate and its 30 s floor.
6. **What leaves through the door.** NEED-022's 2.2 m wide product cannot pass the 0.90 m corridor between the rack ends; only flat-packed kits on trays (≤ 0.60 m wide) can. Confirm that a "finished product" here means a flat-packed kit (SC-002 says the stool is assembled by hand outside), and whether a rigid product may ever be assembled inside.
7. **Real modules.** The brief gives shapes for the router only ("~0.7 × 0.5 × 2.4 m") and a total of ~5 t. Module envelopes, masses and piece breakdowns used here are placeholders; doc 04 and doc 06 must supply them, and the mode of tray storage per bay (one assumed).
8. **Missing machine data.** Rail, lift and base acceleration, base slew speed, arm inner dead zone, gripper mass and tray tare are assumed; get them from the bought cores (servo and robot datasheets) before L2. Confirm that the ±180° rotary base is soft-limited so a side-to-side move (exactly 180°) is not run at an end stop, and whether removing the shelf beam at the router column is acceptable to the rack frame.
