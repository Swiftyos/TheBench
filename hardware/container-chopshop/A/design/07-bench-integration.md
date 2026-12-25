# 07 — Bench integration: the shop in the UI and the MCP tools

- **Project:** container-chopshop, revision A — what the Bench must add to design the shop in the brief (`../brief.md`).
- **Date:** 2026-12-25
- **Status:** DRAFT — for the Bench owner to review before any code is written.
- **Ties together:** `01-layout-and-reach.md`, `02-power-distribution.md`, `03-air-and-thermal.md`, `04-throughput-and-storage.md`, `05-safety-case.md`, `06-cost-rollup.md`.
- **One line:** make a shop one kind of Bench design, put the six missing studies behind it, and let the same toolbox show them on the page, to the small model and to any other AI over MCP.

The Bench already has one toolbox with three doors. The buttons on the page, the small model on this Mac and any other AI that connects over MCP all call the same tools, and a tool is described once (`src/bench/tools/tool.ts`). This document keeps to that rule: one new kind of design, six new studies, two new Rust kernels, three new tool names. Everything else is a change to an existing tool.

## 1. The six studies at a glance

| No. | Study | Study id | Group | Lab file | Heavy sums | Time |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Layout and reach | `shop-layout` | `space` (new) | `src/bench/lab/shop/layout.ts` | Rust `shop_reach` | ~0.5 s |
| 02 | Power distribution | `shop-power` | `power` | `src/bench/lab/shop/power.ts` | none — arithmetic | ~0.05 s |
| 03 | Air and heat | `shop-air` | `heat` | `src/bench/lab/shop/air.ts` | Rust `room_air` | ~0.3 s |
| 04 | Production run | `shop-run` | `making` | `src/bench/lab/shop/run.ts` | none — small simulator | ~0.01 s |
| 05 | Safety case | `shop-safety` | `risk` | `src/bench/lab/shop/safety.ts` | none — rules and tables | ~0.01 s |
| 06 | Shop cost | `shop-cost` | `cost` (new) | `src/bench/lab/shop/cost.ts` | none — arithmetic | ~0.05 s |

Times are proposed registry estimates, not measurements. Each lab file returns `Finding[]` in the one shape every analysis already hands back (`src/bench/lab/finding.ts`), plus plots or data where the study has them. Each doc's Section 3 lists its checks and their stable ids (for example `shop-power.start-current`).

Two kernels are new and live in the Rust engine, as the project rules require for anything that works the processor hard:

- `shop_reach` in `engine/src/reach.rs`, called as `Engine.shopReach(job)` from `src/bench/sim/engine.ts`. It sweeps arm poses over every pick point and collision-checks every transfer path.
- `room_air` in `engine/src/room.rs`, called as `Engine.room(job)`. It solves heat and buoyant air on a coarse grid of the container to get the top-to-bottom temperature difference, coarse flow patterns and zone pressure differences. Use 03’s separate hood screens and commissioning tests; grid velocities do not demonstrate capture or containment.

Both are exported through `engine/src/abi.rs`, built only with `sh scripts/build-engine.sh`, and tested in `engine/tests/reach.rs` and `engine/tests/room_air.rs`. `src/bench/sim/engine.wasm` is rebuilt by that script and never edited by hand.

Power, the production run, the safety case and cost are light arithmetic, tables and a small deterministic event list. They stay in TypeScript. Their docs say why the engine rule is not triggered.

## 2. A shop is one new kind of design

The store already keeps three kinds of plan side by side (`Store` in `src/bench/studio/tools.ts`): the general `Plan`, `ChipPlan` and `RadioPlan`, each recognised by a guard such as `isChip`. A shop joins them:

- New `src/bench/shop/` holds the shop plan type `ShopPlan` and its defaults. `isShop(p)` is the guard. Extend `Store.read/write`, memory and disk persistence for `ShopPlan`, retaining `name` and `ask`. `Kept` is listing metadata, not a plan union. The existing `Shop` type represents the tool environment. Route shop ids through the toolbox wrapper before generic machine handling, exclude them from `find`, and reject unsupported actions explicitly.
- `src/bench/shop/plan.ts` — types and defaults.
- `src/bench/shop/layout.ts` — the bay grid (`grid(plan)`) and the reach job (`job(plan)`).
- `src/bench/shop/ledger.ts` — the shared budgets (Section 3).
- `src/bench/shop/reference.ts` — the reference 52-bay shop used by every T6 test, the UI demo and `start_shop`.
- `src/bench/shop/studies.ts` — `shopStudies(plan)`, `shopStudy(plan, e, id, args)`.

`studies()` and `study()` in `src/bench/studio/study.ts` take a `Built` machine today. Rather than bending a machine into a shop, the shop studies sit in their own list and the studio picks between them through `isShop(plan)`. This is the "shop branch" that docs 02, 03, 05 and 06 ask for.

The plan holds knobs and records only. Nothing worked out is ever stored in it. Every slice has one owner:

| Slice | Owner | Holds | Example knob |
| --- | --- | --- | --- |
| `layout` | 01 | box, racks, bay grid, gantry, arm, trays | `armReach`, `armPayload`, `liftZ1`, `tTool` |
| `modules[]` | 01 (shared) | physical inventory, linked by id to 02 circuits, 04 resources and 05 safety records; never assume one circuit per bay | `comp-air.diversified_kw`, `comp-air.starter` |
| `utilities` | 02 | service amps, power factor, panel ways, door items, 24 V lists, solar | `service_amps`, `panel_ways` |
| `air` | 03 | outside 0/40 °C, recovery, cooling kW, make-up air, exhaust per source | `coolingKw`, `recovery`, `exhaust.router` |
| `run` | 04 | products, operation lists, jobs, hours, trays, changeover rule | `shop.runHours`, `trays`, `jobCount.drone` |
| `safety` | 05 | module stop fields, E-stop list, safety functions, fire chain, forbidden uses | `safety.relay`, `estop_far_m` |
| `costing` | 06 | priced lines, quotes, maturity, rates, ceiling | `buildCeilingUsd`, `maturity` |

The `Group` union in `src/bench/studio/study.ts` (line 25) gains `"space"` and `"cost"`. The page's own copy of the group list in `src/bench/ui/Lenses.tsx` (line 18 and the `KINDS` labels) gains "Space" and "Cost" in the same change.

## 3. Study order and the shared ledger

The brief's design loop (Section 8) is a loop against shared budgets. The ledger is where it closes. One function, `ledger(plan, e)` in `src/bench/shop/ledger.ts`, runs the studies in dependency order and collects one row per budget:

`inventory validation → layout → power → air → utility reconciliation → run → safety → cost`

- Layout first: it fixes bays and transfer times.
- Power next: the load schedule gives the air study its heat input.
- Air after power: needs the heat.
- Compare 03’s required plant with 02’s installed ratings. Do not silently resize. Flag shortfalls and rerun the entire ledger on any proposed change. Recompute indoor loads if heat sources move.
- Run after layout: needs transfer times and reachable stations.
- Safety after layout, power and air: needs masses, the E-stop chain and the extraction state.
- Cost last: needs masses, circuits, run hours and kits.

| Budget | Targets and limits (see brief NEED table) | Read from |
| --- | --- | --- |
| Bays and reach | 52 planned, target 48, floor 40; reach 0.20 m (floor 0.05); walkway 600 mm (floor 500); door gauge | `shop-layout.bay-count`, `.bay-fit`, `.reach-corner`, `.walkway`, `.door-gauge` |
| Masses | ~5 t rack and machines; module piece ≤ 250 kg; upper slide-out target 80 kg (max 120); arm payload | `shop-layout.payload-arm`, `.module-removal`, `.upper-service` |
| Power | service target 125 A (160 A maximum subject to site capacity); connected ≤ 90 kW target, 125 kW max; diversified; worst drop | `shop-power.service-current`, `.connected-load`, `.connected-target`, `.diversified-load`, `.voltage-drop`, `.start-current` |
| Heat and air | cooling ≥ load; target 21 ± 3 °C and RH 30–55 % (limits 15–30 °C, 20–70 %); airflow and pressure balance; ΔT target ≤ 4 K (max 8); capture pass | `shop-air.cooling-capacity`, `.temperature-summer`, `.humidity-summer`, `.makeup-air`, `.stratification`, `.capture-*` |
| Shift time | target mix by 480 min; separately prove ≥ 8 h unattended; trays used ≤ capacity (target 40, min 20); changeover target ≤ 120 min (max 480); 100 % automatic for demo | `shop-run.finish`, `.transfers`, `.trays`, `.trays.capacity`, `.changeover`, `.handoff` |
| Safety | stop ≤ 500 ms; detect ≤ 60 s; every function PL ≥ PLr; no residual hazard above tolerance | `shop-safety.stop`, `.detect`, `.plr.<function>`, `.hazards.open`, `.interlocks` |
| Cost | build expected and high ≤ ceiling; run cost; cost per kit | `shop-cost.ceiling-expected`, `.ceiling-high`, `.run-cost`, `.cost-per-kit` |

Each of the seven budgets groups multiple checks. Copy each checked row from its Finding (used = value, note = says); keep the id, unit, direction, limit, margin, ok and advice flag. Distinguish target misses from breaches of absolute limits. For zero allowed violations compare counts directly (margin 1 at zero, 0 otherwise); the generic ratio helper fails 0 against 0. Unchecked, stale and unresolved rows need explicit status, reason and nullable numbers in the wire schema. Never infer readiness from advice or missing data. Block dependent results when inputs fail, but retain independent diagnostic screens.

**Hand-offs to wire up.** Each doc names what it gives and takes. These are the wires the build must test (I3 in Section 9):

| From | To | What |
| --- | --- | --- |
| 01 layout | 04 run | bay centres, per-pair transfer times, reachable moves |
| 01 layout | 03 air, 05 safety, 06 cost | module map, tier heights, masses, hood distances |
| 02 power | 03 air | indoor group loads only, 38 kW → 28.25 kW heat per 03 |
| 03 air | 02 power | gross cooling 61.04 kW at optimistic recovery → 20.35 kW electric at COP 3 before fans and purchased reheat |
| 02 power | 05 safety, 06 cost | E-stop chain and 24 V safety list; circuits, breakers, cables |
| 04 run | 06 cost | run hours, kits per run, station busy hours |
| 05 safety | 02 power | the battery cabinet circuit (`aux-batt`) |

**Integration blockers.** Keep the isolated T6 fixtures as regression cases, not evidence of a complete 52-bay installation.

1. Map 51 layout modules to 37 circuits, 38 safety responses including unresolved `aux-batt`, and 28 physical buttons. Reconcile the 38-device cost allowance and all unassigned stations (including harness, assembly and test). Require explicit links or documented exclusions.
2. The climate circuit allows only 4.5 kW connected; even optimistic cooling exceeds it. Without recovery 03 projects 86.44 kW cooling, 28.81 kW electric. Recheck capture, airflow, starting currents, service, heat and the cost of the revised plant. The 47 kW diversified fixture is not an operating forecast.
3. Allowing 1 m at each end gives 52 bays. With 1 m total, only 48 of 56 meet the inset-edge rail test. Confirm the intended end zones and actual pick envelope.
4. A 36.4 kg sheet exceeds a 35 kg arm even before tooling. Check loader net payload, height, width and the whole transfer path. Rated capacity alone does not clear it.
5. The 20 s timing fixture does not certify physical moves. Use layout routes, payloads and collision results for integrated runs. Report missing evidence as blocked, not zero travel. Reconcile actual elapsed time, completed jobs and stock with 06.

The module cycle times in doc 04, the module masses in doc 01 and the price table in doc 06 are labelled illustrative. They are replaced by the PRD's numbers; the tests keep them in one file (`src/bench/shop/reference.ts`) so replacing them touches nothing else.

## 4. The tool surface

Three new tool names. Eight existing tools gain a shop branch. `work_out`, `run_in_simulator` and `improve_design` stay as they are. All tools are declared once in `src/bench/studio/tools.ts`.

| Tool | Change | Takes | Returns | When a model calls it |
| --- | --- | --- | --- | --- |
| `catalogue` | adds the `shop` kind | — | kinds and their parts | first look |
| `start_shop` | **new** | `{ words, container?, serviceAmps?, modules?, jobs? }` | `{ id, say, ledger }` | the first ask about a factory |
| `read_design` | shop-specific reader | `{ id }` | knobs, ledger, measures | before changing anything |
| `change_design` | accepts shop knobs | `{ id, set }` | what changed, which studies went stale | apply a fix or answer "what if" |
| `check_design` | shop branch runs all six studies in order | `{ id }` | ledger, findings, what to do next | after every change |
| `study_design` | six new study ids and their extra arguments | `{ id, study, ...args }` | findings, plots, data | one subsystem in depth |
| `schedule_run` | **new** | `{ id, jobs, runHours?, transferSec?, trays?, changeoverSwap?, copy? }` | findings, finish, transfers, trays, timeline, plot | try another job list without editing the saved design |
| `find_fixes` | collects fixes from all six studies, each tried | `{ id }` | plain sentence + `change` + new margin | to close failures |
| `record_quote` | **new** | `{ id, lines: [{ lineId, low, expected, high, source }] }` | totals, ceiling margins, lines still unpriced | when a real supplier quote arrives |
| `look_at_design` | shop views, listed below | `{ id, view }` | image pieces | to see the layout, single line, air, run |
| `make_files` | writes the shop pack, listed below | `{ id }` | folder and file names | the hand-off pack |
| `work_out`, `run_in_simulator`, `improve_design` | unchanged | — | — | — |

**Study arguments.** `study_design { id, study }` works alone for every shop study. Optional: `shop-air` takes `season: "winter" | "summer"`; `shop-run` takes `jobs`, `trays`; `shop-cost` takes `maturity`, `buildCeilingUsd`; `shop-layout` takes `modules`; `shop-power` takes `serviceAmps`.

Extend the existing input schemas, including `study_design` (currently only `id` and `study`) and `look_at_design` (`view` is new). Validate overrides on a temporary plan; never persist a what-if. Use the shared study route rather than standalone study tools.

**Answer shape.** Every tool answers with `Said` from `src/bench/tools/tool.ts`: `say` is plain words for a person or a model, `data` is the same facts for a program, `pieces` carries pictures and links, `failed: true` comes with the thing to do about it. Findings are always `Finding` objects, but unresolved rows and study-specific data need shop renderers. Tool table returns describe internal results; MCP serializes them according to transport settings.

**Shop views in `look_at_design`.** `cross_section` (the two tiers and corridor, module boxes, reach markers), `rack_elevation` (bay grid with fill and masses), `reach_envelope` (worst-first pick points coloured by margin), `single_line` (from `shop-power` data), `air_balance` (supply, extract, pressures, temperature vs height), `run_chart` (shift timeline and station utilisation). Each returns an image piece, as `look_at_design` does today.

**Shop pack in `make_files`.** Layout: `layout.csv`, `modules.csv`, `transfers.csv`, `layout.svg`. Power: `load-schedule.csv`, `single-line.json`, `load-schedule.md`. Air: air balance, heat balance, hood schedule, equipment schedule. Run: run-plan and tray sheets. Safety: `safety/hazard-log.csv`, `safety-functions.csv`, `stop-budget.csv`, `fire-chain.csv`, `forbidden.csv`, `before-first-run.md`. Cost: `docs/cost-bom.csv`, `docs/cost-summary.csv`, `docs/operating-cost.csv`. Run all checks first. Refuse a build pack for any non-advice failure, blocked dependency, missing required evidence or unresolved mandatory budget, including NEED-024. Keep diagnostic reports visible without issuing build instructions.

## 5. MCP plumbing — what changes where

- `scripts/bench-mcp.ts` builds `toolbox(...)` and hands it to `main`. New tools appear on their own once they are in `toolbox()`. No code change there.
- The Mac app carries the same toolbox (`docs/mcp.md`). Test storage round trips and tool exposure in both builds; do not assume filtered menus include new tools.
- `src/bench/mcp/info.ts`: `INFO.says` adds one sentence about shops; `HOW` adds the shop path: `start_shop → check_design → find_fixes → schedule_run → make_files`.
- `docs/mcp.md`: rows for `start_shop`, `schedule_run`, `record_quote`; new wording for `catalogue`, `check_design`, `study_design`, `look_at_design`, `make_files`; a short "for shops" example in the small-models section.
- `docs/engineering-list.md`: six new — or newly covered — topics with their tests: layout and reach across bays, power distribution, room air and heat, production run, industrial safety case, facility cost.
- Rebuild the single-file program with `sh scripts/build-mcp.sh`; `node dist-mcp/bench-mcp.mjs tools` must list the three new names (I6).

## 6. UI — what the person sees on the page

The page already has the frame — the name, four ways to look at the thing across the top, the thing in the middle, a line to type in (comment at the top of `src/bench/Bench.tsx`) — a study list and a findings card per study (`src/bench/ui/Analyse.tsx`, `src/bench/ui/Machine.tsx`) and a filter strip by kind of check (`src/bench/ui/Lenses.tsx`). A shop plugs into those.

| Piece | Shows | Data | Where |
| --- | --- | --- | --- |
| Shop view | container cut-away in 3D: racks, bays, modules, gantry and arm, reach markers coloured by margin | layout study; the reference `job(plan)` | fifth top view beside the four today |
| Ledger strip | seven budgets as bars: bays and reach, masses, power, heat and air, shift time, safety, cost | `ledger(plan, e)` rows | across the top of the shop view |
| Checks list | the six studies grouped under Space, Power, Heat, Making, Risk, Cost; worst first; each finding's plain sentence | `Finding[]` | `Analyse.tsx`; `KINDS` in `Lenses.tsx` gains Space and Cost |
| Diagrams tab | single-line, temperature vs height and the season plots, shift timeline and utilisation bars, hazard and PL table, stop budget, cost drivers | `data` and `plots` of the studies | new `src/bench/ui/Shop.tsx` beside the existing diagram code |
| Shift player | scrub to the later of the deadline and finish, marking minute 480 in the reference shift: queues per station, trays in use, where the arm is | `shop-run` timeline | inside the shop view |
| Fix buttons | each finding's fixes offer "Try it": margin before and after, and what it does to the ledger; "Keep" applies it | `fixes[].change` through the same `find_fixes` machinery (new shop adapter; never change safety evidence) | on each finding card |
| Pack tab | the files `make_files` wrote | file names from the tool | beside the existing papers |

Rules for the page: it computes nothing. Every number on screen is a Finding or a study's `data`. The colour steps for margin reuse `STEPS` and `stepOf` in `Lenses.tsx` (falls short, only just, some to spare, plenty). A budget with no value yet — the cost ceiling today — is grey and says "No ceiling set", never green. Buttons call the same toolbox as MCP, so the page and an AI cannot drift apart.

## 7. One worked conversation over MCP

1. Person: "Can one container make drone frames, humanoid link sets and a furniture kit in 8 hours on a 125 A supply?"
2. `start_shop` with the words and the site limits → id `chopshop`, a first ledger, and checks not yet run shown as grey.
3. `check_design` → blocked. The layout misses clearance and payload checks. Compressor start reaches 176.33 A. Cooling and two capture screens fail. The router takes 555 ms on E-stop and 510 ms on power loss; ten safety functions lack validation. The ceiling is unset.
4. `find_fixes` → preview a compressor drive and a longer arm.
5. `change_design` then recheck → the drive improves the isolated start check. A 1.35 m arm clears only the inset reach target. Show remaining failures and dependencies.
6. `schedule_run` → integrated run blocked. In an explicitly synthetic comparison, one of each kit takes 411 min; the five-drone target takes 505 min 40 s (six of seven jobs by 480 min). Neither proves eight hours unattended.
7. `look_at_design` → inspect the cross-section.
8. `make_files` → refuse the build pack and list blockers. A quote can update prices, not clear physical or safety checks.

## 8. Build order and gates

Each phase ends with the study's own tests green (its doc's T1–T8), `pnpm test` under its 2-minute limit, and the integration cases that touch it.

| Phase | Build | Done when | A person can then ask |
| --- | --- | --- | --- |
| P0 | `src/bench/shop/` plan, ledger, reference shop; `isShop`; `Group` and `KINDS` gain Space and Cost; `start_shop`, `read_design` | start/read subset of I1 and I2 passes; ledger shows grey rows for studies not built | "Start a shop from these limits" |
| P1 | layout lab + `shop_reach` kernel + `engine/tests/reach.rs` | `tests/shopLayout.test.ts` T1–T8 | "Is every bay reachable and clear?" |
| P2 | power lab | `tests/shopPower.test.ts` T1–T8 | "Does it fit the supply?" |
| P3 | air lab + `room_air` kernel | `tests/shopAir.test.ts` T1–T8 | "Will it stay cool and clean?" |
| P4 | run lab + `schedule_run` | `tests/shopRun.test.ts` T1–T8 | "Does the demo finish in 8 hours?" |
| P5 | safety lab | `tests/shopSafety.test.ts` T1–T8 | "Is the safety case sound?" |
| P6 | cost lab + `record_quote` | `tests/shopCost.test.ts` T1–T8 | "What will it cost, and how sure are we?" |
| P7 | `check_design`, `find_fixes`, `look_at_design`, `make_files` shop branch; `info.ts`, `docs/mcp.md`, `docs/engineering-list.md`; rebuild MCP | I1–I6, I8 pass | the whole flow over MCP |
| P8 | Shop view, ledger strip, diagrams tab, shift player, fix buttons, pack tab | I7 passes; `check-look` on real pictures | the whole flow on the page |

Run `node scripts/judge/judge.mjs --mine <changed files>` at P7 to see that the Bench as a whole got no worse (for example download size after the wasm grows).

## 9. Integration test cases

Proposed file `tests/shopIntegration.test.ts`, with the MCP case beside the existing MCP tests and the page case driven the way the page tests are. Eight cases, increasing complexity.

- **I1 — The menu.** Given a fresh `toolbox(from)` with a test store: every tool name is present once, every schema is an object with no unknown required field, `shopStudies(referenceShop())` returns six studies each with id, group, name, says and takes, and the three new tool names are listed by `tools`. Proves the registry is wired.
- **I2 — One round trip.** `start_shop` → `check_design` → `study_design("shop-power")`. The findings equal a direct call to `shopPower(plan)` field by field; every ledger row's used, limit and ok equal its source Finding by id. Proves one source of numbers.
- **I3 — Hand-offs.** Assert the counts and mismatches in §3, 28.25 kW indoor heat and the climate circuit shortfall. Verify a separate valid route fixture consumes layout timings. Missing routes block integration. Check 06’s eight-hour comparison ($703.27) separately from 30,340 s ($713.92) at the same assumed rates.
- **I4 — Fix round trip.** Preview without mutation. Apply a drive to the isolated 02 fixture: worst start becomes 99.35 A. Rerun dependencies, report regressions and retain unresolved checks. No automatic edits to evidence.
- **I5 — End to end.** All six studies report results or explicit blockers. Match isolated T6 expectations only with their stated inputs. The joined reference remains blocked even after local fixes. Compare deterministic data on repeat; target ≤ 5 s warm.
- **I6 — MCP.** Build with `sh scripts/build-mcp.sh`; verify all three names with `node dist-mcp/bench-mcp.mjs tools`. With data enabled and sufficient room, check text in `content`, machine results in `structuredContent` and an image for the cross-section. Test error mapping to `isError` and text-only mode separately.
- **I7 — On the page.** Open the reference shop fixture: the ledger shows seven budget groups, the group strip includes Space and Cost, every study card renders, no console errors, a screenshot is saved and judged by eye with `check-look`.
- **I8 — Failures and limits.** Unknown study id, unknown design id, a study with missing inputs (no load schedule for air), unpriced cost lines, ceiling unset: each returns `failed: true` or a grey row with a plain sentence, never a green pass and never a stack trace. A spy on `Engine` confirms power, run, safety and cost call no kernel. `make_files` refuses the as-briefed failing shop and names the failing checks.

## 10. Traceability: need → study → tests

| Needs | Study | Main checks | Test file |
| --- | --- | --- | --- |
| 025, 007, 026, 006, 027, 011, 022, 019, 029 | `shop-layout` | bay-count, coverage, reach-corner, payload-arm, payload-sheet, cycle, walkway, door-gauge, module-removal, upper-service | `tests/shopLayout.test.ts` + `engine/tests/reach.rs` |
| 012, 013, 023 | `shop-power` | service-current, connected-load, connected-target (advice), diversified-load, start-current, voltage-drop, phase-balance, estop-chain, solar (advice) | `tests/shopPower.test.ts` |
| 014, 015, 016, 028, 020, 021 | `shop-air` | cooling-capacity, temperature-summer/winter, humidity-summer/winter, makeup-air, capture-*, pressure-cascade, recovery, dust-path, stratification, compressed-air (advice), noise (advice) | `tests/shopAir.test.ts` + `engine/tests/room_air.rs` |
| 001, 002, 008, 009, 010, 027 | `shop-run` | finish, transfers, trays, changeover, handoff, bottleneck (advice) | `tests/shopRun.test.ts` |
| 017, 018, 016, 011, 019, 022, 029 | `shop-safety` | stop, detect, isolate, fire-chain, plr.*, estop-cover, interlocks, hazards.open, forbidden, door-gauge, loto, first-run | `tests/shopSafety.test.ts` |
| 024, 002, 012 | `shop-cost` | ceiling-expected, ceiling-high, run-cost, cost-per-kit, unpriced-lines, quoted-share (advice) | `tests/shopCost.test.ts` |

Needs 003, 004 and 005 — panel routing envelope, metal machining envelope and accuracy — are per-machine requirements. Require separate machine evidence (test cut, test block and measured coupon). No shop screen proves them. Needs 021, 020 and 023 are covered as advice or small checks, as their docs say.

## 11. What the Bench still does not promise

- It is a design-stage screen. It is not a certified safety file, not sign-off by a qualified safety engineer or electrician, and not a stamped drawing set.
- Frame strength is the existing strength study on the parts, not a coupled structural FEA of the loaded container. Floor rating and anchoring stay a site survey item (brief R-01).
- The air model is a coarse grid, not a detailed CFD study. Dust explosion zoning, suppression design and exposure limits need a specialist and a real smoke test.
- Prices are placeholders until quotes arrive; `record_quote` and the unpriced-lines check make that visible, never hidden.
- Illustrative module cycle times, module masses and prices must be replaced from the PRD.

## 12. Decisions for the Bench owner

1. Store a shop as a fourth plan variant in the same store (recommended) or give it its own store.
2. Add `space` and `cost` to `Group` and `KINDS` (recommended) rather than filing layout under `making` and cost under `life`.
3. Keep the menu at three new names: `start_shop`, `schedule_run`, `record_quote`. No standalone read-only study tools.
4. Settle blockers 1–5 of Section 3 before coding the affected tests.
5. Keep one `reference.ts` fixture for the reference shop so the six T6 tests, the integration tests and the page demo share one shop.
