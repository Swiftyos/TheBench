# 02 — Power distribution

**Purpose.** Check the site supply, the load schedule and every circuit of the container shop, and hand out the load schedule as data.

- **Project:** container-chopshop · **Revision:** A · **Status:** DRAFT · **Date:** 2026-12-25
- **Needs covered:** NEED-012 (service ≤ site limit), NEED-013 (connected load ≤ 90 kW target / 125 kW max), NEED-018 (E-stop chain for the ≤ 0.5 s safe stop), NEED-023 (roof solar, advice only), NEED-024 (circuit hardware handed to the cost roll-up).
- **Hazards touched:** 400 V and stored energy (isolation, lockable disconnect, E-stop chain), dust (enclosure rating, boundary only), lithium (isolation on alarm, from the safety case).
- **Subsystem:** power distribution. Lab file `src/bench/lab/shop/power.ts`; study `shop-power`; group `power`; name "Power distribution"; says "Checks the site supply, the load schedule and every circuit."

## 1. The design in one paragraph

NEED-012 targets 125 A and caps the design at 160 A (the preferred upgrade in §4.3). At 400 V three-phase and pf 0.9 that gives 86.6/110.9 kVA or 77.94/99.77 kW balanced. BL-01 must confirm spare capacity per phase. The 48-way door board has a main switch and lockable disconnect. The 37 example branches each have a breaker, cable, local lockable isolator and meter. Two separate 24 V supplies serve controls and safety. Roof solar is advice only. This is a screen, not wiring instructions or permission to energise.

## 2. What the Bench does today, and why it is not enough

| File | What it does | Why it does not cover a 400 V shop board |
| --- | --- | --- |
| `src/bench/lab/board/loads.ts` | `demand` checks each supply's amps, `heat` checks part temperature, `sag` (line 38) runs a transient circuit simulation to see how far the supply falls when small motors start on a battery | It is for low-voltage battery/USB circuits of a few amps on one product (a board, a robot arm, a drone). It solves a SPICE-like netlist, not a three-phase load schedule. |
| `src/bench/lab/board/wiring.ts`, `checks.ts` | Checks what is fed what, shorts, loose pins, bus addresses, LEDs; `CHECKS` list at `checks.ts:16` | Signal-level checks on the parts of one circuit board. No breakers, isolators, mains, phases or module list. |
| `src/bench/lab/board/common.ts:74` | `GAUGE` table of 6–30 AWG wires and their amps (101 A down to 0.86 A), `wireAmps`, `wireFor`; `loads.ts` uses `awg` and `leads` options | Wire gauge for battery and motor leads inside a machine, no cable sizing for a fixed installation, no voltage drop, no 3-phase formula. |
| `src/bench/lab/book/lasting.ts:546,571` | `awgAcross` turns an AWG number into a diameter; the unit parser accepts "awg 12" as a wire size | Unit conversion only. It does not pick a cable or check one. |
| `src/bench/lab/book/warm.ts:579` | `sunpanel` works out sun-panel Wh a day from panel watts × sun hours × losses, and a battery size | Off-grid solar for one load. No grid-tied 4.8 kWp array, no comparison with a 240 kWh run. |
| `src/bench/lab/book/flow.ts` | Pipes, pumps, hydro and wind power | Fluids only; nothing about cables. |
| `src/bench/studio/study.ts` | `Group` includes `"power"` (line 25); `studies(b)` (line 32) offers one power study, `wiring`, only when the machine has electronic components (line 40) | The study list is built from a `Built` machine. A shop plan is not a machine, and no study models a site service, a load schedule or a distribution board. |
| `tools.ts` `work_out` | About 120 data-book sums | None is cable ampacity, voltage drop, three-phase current, diversity, phase balance or motor starting. |
| `docs/engineering-list.md` | Lists what the Bench can work out | No row at all for power distribution, circuit load, cables or a three-phase supply. |
| `src/bench/materials/` | Prices and sources for materials, boards, parts, finishes | No cable, breaker, isolator, meter or switchgear prices. The only cable reference is material data (insulation conductivity, `rubbers.ts`). |

**Bottom line.** The Bench can check a battery-powered board and convert AWG to millimetres. It cannot answer a single one of the questions a 125–160 A three-phase container shop asks. The proposed checks are new.

## 3. What the subsystem must answer

Every finding has `id`, `name`, `value`, `limit`, `unit`, `better`, one plain sentence `says`, `how`, `sums` line by line, `fixes` worked out by code, `source` and `limits` (`src/bench/lab/finding.ts`). `ok` and `margin` come from `finding()` (`finding.ts:16`: `margin = limit/value` for "less", `value/limit` for "more"). Checks marked *advice* never count as a failure.

| Check id | Finding name | What it checks | Limit (brief default) | Unit | Better | Need |
| --- | --- | --- | --- | --- | --- | --- |
| `shop-power.connected-load` | Connected load | Sum of every module's connected kW | 125 kW (max) | kW | less | NEED-013 |
| `shop-power.connected-target` | Connected load against 90 kW target | Same sum against the target; **advice** | 90 kW (target) | kW | less | NEED-013 |
| `shop-power.diversified-load` | Diversified demand | Sum of diversified kW against service kW at the stated power factor | 77.94 kW at 125 A, 99.77 kW at 160 A | kW | less | NEED-012 |
| `shop-power.service-current` | Service current | Largest phase current from the diversified load against the service rating | `service_amps` (125 target, 160 maximum) | A | less | NEED-012 |
| `shop-power.start-current` | Worst motor start | Largest per-phase "other loads at diversified + one motor starting" current against the service rating | `service_amps` | A | less | NEED-012 |
| `shop-power.feeder-ampacity` | Feeder ampacity (worst circuit) | Worst-loaded circuit's design current against its derated cable ampacity; breaker must sit between (I_b ≤ I_n ≤ I_z) | that circuit's I_z | A | less | NEED-012 |
| `shop-power.voltage-drop` | Voltage drop (worst circuit) | Worst circuit's drop as % of its nominal voltage | 5 % power, 3 % lighting (rule to confirm) | % | less | NEED-012 |
| `shop-power.phase-balance` | Phase balance | (max − min) ÷ mean of per-phase diversified kVA | 10 % (rule to confirm) | % | less | NEED-012 |
| `shop-power.control-supply` | 24 V control and safety supply | Worst of two independent rail checks | 10 A control; 4 A safety | A | less | NEED-012 |
| `shop-power.estop-chain` | Emergency-stop chain coverage | Share of modules on the E-stop chain, with the chain ending at a monitored safety relay | 100 % | % | more | NEED-018 |
| `shop-power.module-isolators` | Lockable isolator on each module | Share of modules with a lockable isolator | 100 % | % | more | — |
| `shop-power.sub-metering` | Sub-meter on each module | Share of modules with a sub-meter | 100 % | % | more | — |
| `shop-power.door-disconnect` | Main switch and door disconnect | Two items: main switch, lockable disconnect at the door; reported as % of the two | 100 % | % | more | — |
| `shop-power.spare-ways` | Spare ways | (board ways − circuits used) ÷ board ways | 20 % (rule to confirm) | % | more | — |
| `shop-power.solar` | Roof solar | Roof kWp against NEED-023's 4 kWp; **advice**; says plainly it cannot run the shop | 4 kWp (min) | kWp | more | NEED-023 |

## 4. Inputs and parameters

Per-module settings are knobs named `<moduleId>.<field>` so `change_design` can set them, e.g. `set: { service_amps: 160, "comp-air.starter": "vsd", "form-weld.phase": "L2", "form-weld.cable_mm2": 4 }`.

| Name | Symbol | Unit | Brief default | Allowed range | Source |
| --- | --- | --- | --- | --- | --- |
| `service_amps` | I_service | A | 125 (160 maximum) | 125–160 | Brief 4.3; NEED-012; BL-01 |
| `service_volts` | U | V | 400 | 380–415 | Brief 4.3 |
| `service_phases` | — | — | 3 | fixed at 3 | Brief 4.3 |
| `pf` | cos φ | — | 0.9 | 0.80–1.00 | Derived from brief 4.3 (86.6 kVA ≈ 78 kW) — assumed, rule to confirm |
| `connected_target_kw` | — | kW | 90 | 50–125 | NEED-013 target |
| `connected_max_kw` | — | kW | 125 | 90–125 | NEED-013 limit |
| `<id>.connected_kw` | P_conn | kW | per brief 4.3 table | 0–40 | Brief 4.3 (split by module is ours, see §11) |
| `<id>.diversified_kw` | P_div | kW | per brief 4.3 table | 0 ≤ P_div ≤ P_conn | Brief 4.3 |
| `<id>.phase` | — | — | 3ph or L1/L2/L3 | 3ph, L1, L2, L3 | Shop plan (assignment ours) |
| `<id>.starter` | — | — | dol, soft, vsd, servo, none | those five | Shop plan; compressor dol, HVAC soft, spindles vsd, cobots/gantry servo |
| `start_factor_dol` | k_dol | — | 6 | 4–8 | Rule to confirm (typical direct-on-line 6–8 × full-load current) |
| `start_factor_soft` | k_soft | — | 3 | 2–4 | Rule to confirm |
| `start_factor_vsd` | k_vsd | — | 1.2 | 1.0–1.5 | Rule to confirm |
| `start_factor_servo` | k_servo | — | 1.5 | 1.2–2.0 | Rule to confirm |
| `<id>.cable_mm2` | A | mm² | per circuit | 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95 | Shop plan |
| `ampacity_a` (table by mm²) | I_z0 | A | 1.5:16, 2.5:25, 4:32, 6:41, 10:57, 16:76, 25:101, 35:125, 50:151, 70:192, 95:232 | placeholder menu | Rule to confirm against the electrician's cable table (IEC 60364-5-52 / BS 7671); not a quoted table |
| `derate` | k_d | — | 0.8 | 0.6–1.0 | Rule to confirm (grouping in tray, up to 40 °C air) |
| `<id>.length_m` | L | m | 4–16 | 1–60 | Shop plan (route length plus slack) |
| `<id>.breaker_a` | I_n | A | auto: next standard ≥ I_b | 6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160 | Shop plan; auto by default |
| `rho_cu` | ρ | Ω·mm²/m | 0.0225 | 0.0175 (20 °C) – 0.0225 (hot) | Copper resistivity; rule to confirm |
| `vd_limit_pct` | — | % | 5 | 3–5 | Rule to confirm (common 3 % lighting / 5 % other guidance) |
| `vd_lighting_limit_pct` | — | % | 3 | 1–3 | Rule to confirm |
| `imbalance_max_pct` | — | % | 10 | 2–10 | Rule to confirm |
| `panel_ways` | — | ways | 48 | 12–96 | Shop plan |
| `spare_ways_min_pct` | — | % | 20 | 10–25 | Rule to confirm |
| `<id>.estop`, `<id>.isolator`, `<id>.meter` | — | true/false | true | true/false | Brief 4.3; shop plan |
| `door_items` | — | — | [main_switch, door_disconnect] | both required | Brief 4.3 |
| `control_loads`, `safety_loads` | — | A | 6.3 A + 3.0 A = 9.3 A (table in §6) | 0–60 | Shop plan (proposed list) |
| `psu_control_24v_a`, `psu_safety_24v_a` | — | A | 10 + 4 = 14 | 2–40, 1–20 | Shop plan |
| `solar_kwp`, `solar_target_kwp`, `solar_kwh_yr` | — | kWp, kWp, kWh | 4.8, 4, 5000 | 0–10, 0–10, 0–20000 | Brief 4.3; NEED-023 |
| `run_kw`, `run_h` | — | kW, h | 30, 8 | 1–100, 1–24 | Brief 4.3 (solar comparison only) |

## 5. Outputs

`shopPower(plan: ShopPlan) → PowerResult = { findings: Finding[]; schedule: LoadSchedule; singleLine: SingleLine; plots?: Plot[] }`.

**Findings.** One per check in §3, always in the same order: failing checks first (worst margin first), then passing, advice last. Each carries at least three `sums` lines and `fixes` already evaluated.

**Load schedule as data** (what `make_files` writes as `load-schedule.csv` and what `03-air-and-thermal.md` reads):

```ts
type LoadScheduleRow = { module: string; name: string; group: GroupId; connectedKw: number; diversifiedKw: number;
  phase: "L1"|"L2"|"L3"|"3ph"; currentA: number; breakerA: number; cableMm2: number; lengthM: number;
  ampacityA: number; dropV: number; dropPct: number; starter: Starter; estop: boolean; isolator: boolean; meter: boolean };
type LoadSchedule = {
  groups: { group: GroupId; label: string; modules: number; connectedKw: number; diversifiedKw: number; kva: number }[];
  rows: LoadScheduleRow[];
  totals: { connectedKw; diversifiedKw; kva; phaseKva: { L1; L2; L3 }; maxDemandA; lineCurrentA; phaseImbalancePct };
  service: { amps; volts; kva; kw };
  heatKw: { low: number; high: number };          // diversified total × 0.6 and × 0.8 — hand-off to 03-air-and-thermal
  start: { module: string; totalA: number; factor: number } | null;
};
```

**Integration gate.** The `hvac-climate` allowance (4.5 kW connected, 2.5 diversified) cannot supply 03’s 20.35 kW cooling input even with optimistic recovery. Replacing 2.5 with 20.35 at summer duty gives 64.85 kW before other changes, not a validated demand. Re-select the equipment, feeders and protection; recalculate starts, simultaneous demand, phase currents and cost. Block site approval until the revised schedule and enforced load limits are verified.

**Hand-offs.** Send 03 the group loads: 47 − 5 HVAC − 4 outdoor compressor = 38 kW inside, or 22.8–30.4 kW at 60–80 %, 28.25 kW with 03's group shares. Keep the gross 28.2–37.6 kW proxy for comparison only. Replace the 10/5 kW HVAC allowance with actual electrical demand including fans and humidity control before closing power. Cost: 37 each of breakers, cable runs, isolators and meters, board, switches, two PSUs and safety hardware. The 37 response nodes are not the 28 physical E-stop buttons in 05. The separately protected, monitored battery cabinet (aux-batt) is **missing** here. Reserve way 38 (10/48 spare = 20.83 %); block integration pending its real load, route, protection, isolation, meter and safety response. Do not charge from general sockets. Re-run all budgets including maintained supplies.

**Single-line data.** Supply → main switch → meter → door disconnect → bus → protected branches → local isolators → meters → modules. Label edges by function, phase, current, cable and length. Show separate protected 24 V trees, monitored safety inputs and per-module safe outputs with feedback. Follow 05's stop sequence: do not drop braking power prematurely, release suspended loads or disable essential protection. Show maintained fire, alarm, escape and stop supplies and all backfeeds at isolation points. An E-stop or contactor is not maintenance isolation.

**Plots.** One plot: voltage drop % against cable length (0–20 m) for 2.5 and 4 mm² single-phase at 24.06 A, with marks at the built 13 m and at the 5 % limit; a second optional plot: diversified kVA per phase as the module count grows.

## 6. How the sums work

Everything is arithmetic over a list of at most a few hundred rows: O(n), one pass for totals and one per check. It targets under 5 ms in plain TypeScript, so **no Rust engine kernel**: no time stepping, no field solve, no matrix, nothing that works the processor hard. Heavy simulation (heat, air, structure) stays in `engine/`.

**Steps.** (1) Validate: service size present, names and ids unique, phases known, groups known, mm² in the menu, lengths > 0, 0 ≤ P_div ≤ P_conn; anything else throws an Error naming the field and never returns findings. (2) Sum connected and diversified kW per group and in total. (3) Split diversified kVA per phase: S = P ÷ pf; a `3ph` module adds S/3 to L1, L2 and L3; a single-phase module adds all S to its labelled phase. (4) Phase imbalance = 100 × (max − min) ÷ mean (zero for all-zero demand, flag idle); max-demand current = max(kVA_phase) × 1000 ÷ (U ÷ √3). Balanced line current = P_div × 1000 ÷ (√3 · U · pf). (5) Service capacity = √3 · U · I_service ÷ 1000 in kVA; service kW = that × pf. (6) Circuits: I_b = P_conn × 1000 ÷ (√3 · U · pf) for 3-phase, ÷ ((U ÷ √3) · pf) for single-phase; I_n = smallest standard breaker ≥ I_b (or the plan's breaker); I_z = ampacity(mm²) × derate; pass when I_b ≤ I_n ≤ I_z; report the worst I_b/I_z circuit and independently fail either breaker inequality anywhere, reporting the offending pair. (7) Voltage drop: ΔV = √3 · L · I_b · ρ/A (3-phase) or 2 · L · I_b · ρ/A (single-phase, there and back); % = 100 · ΔV ÷ U (or U ÷ √3); 3 % lighting, 5 % other; rank by drop divided by applicable limit. (8) Starting: for each starter subtract its diversified contribution from each phase current, add k × I_b on its supplied phase(s), then take the maximum over phases and starters; if no module has a starter the check reports an advice finding "no starter modelled" instead of passing silently. (9) Coverage: 100 × covered ÷ total for E-stop, isolator, sub-meter; 100 × items present ÷ 2 for the door disconnect. (10) Spare ways = 100 × (ways − occupied outgoing circuit positions) ÷ ways. (11) 24 V load = check each list against its own supply, report the lower margin. (12) Solar advice: compare `solar_kwp` with 4 kWp; compare `solar_kwh_yr` ÷ 365 with `run_kw` × `run_h`.

**Defaults and assumptions.** pf 0.9 constant (no harmonic currents); each three-phase load balanced within itself; cable resistance from copper resistivity at hot temperature, reactance neglected (first order on short runs); one derate factor for grouping and ambient; connected kW is taken as the electrical input at full load, so no separate motor efficiency (a real motor's FLA is often slightly higher — confirm on nameplates); breaker types and curves are not modelled, only I_n; the brief's diversified kW per group is an input, not worked out here (diversity means not all loads run at once, so the diversified figure is lower than connected). Accuracy: load figures are the brief's first-order ±30 % estimates; drop is a resistive branch estimate only (check cumulative upstream drop); ampacity is a placeholder that a qualified electrician must confirm from the installation method, grouping, ambient and the local code. Standards named without clause numbers: IEC 60364 series, BS 7671, IEC 60204-1, IEC 61439, ISO 13849-1 / IEC 62061. Every rule of thumb above is a **rule to confirm**.

### Worked example A — diversified current and phase balance (full brief schedule)

- Total diversified = 47.0 kW → S = 47 ÷ 0.9 = 52.222 kVA → line current = 52,222 ÷ (√3 × 400) = **75.38 A**.
- Per-phase diversified kVA: L1 = 16.704, L2 = 17.759, L3 = 17.759 (three-phase loads split equally; single-phase loads on their phase), mean = 17.407 kVA.
- Max-demand current = 17,759 ÷ (400 ÷ √3 = 230.94 V) = **76.90 A** (vs 125 A, margin 1.63; vs 160 A, 2.08).
- Imbalance = 100 × (17.759 − 16.704) ÷ 17.407 = **6.06 %** (limit 10 %, margin 1.65).
- Connected current = 97,500 ÷ (√3 × 400 × 0.9) = **156.37 A** (for information; connected load is checked in kW).

### Worked example B — feeder voltage drop and ampacity ("form-weld", the worst circuit)

- Welding set, single-phase on L2: 5.0 kW connected, 230.94 V phase-neutral, pf 0.9, 13 m of 4 mm², 25 A breaker.
- I_b = 5000 ÷ (230.94 × 0.9) = **24.06 A**. R per metre = 0.0225 ÷ 4 = 0.005625 Ω/m. Loop R = 2 × 13 × 0.005625 = 0.14625 Ω.
- ΔV = 24.06 × 0.14625 = **3.52 V** = 3.52 ÷ 230.94 = **1.52 %** (limit 5 %, margin 3.28). Lighting limit is 3 %; the lighting circuit reads 0.79 %.
- I_z = 32 A × 0.8 = **25.6 A**; 24.06 ≤ 25 ≤ 25.6 ✓, margin 25.6 ÷ 24.06 = **1.06**.
- If it were 2.5 mm²: R/m 0.009 → ΔV 5.63 V = 2.44 %, I_z = 20 A < 25 A → ampacity margin 0.83, fails.

### Worked example C — starting the compressor

- Compressor 11 kW, 3-phase: full-load current = 11,000 ÷ (√3 × 400 × 0.9) = **17.64 A**.
- On L2/L3 remove the compressor's diversified share: 76.900 − 6.415 = 70.485 A. DOL × 6 adds 105.85 A.
- Total **176.33 A** fails the planning limit at both 125 and 160 A (0.71 and 0.91). This is not a breaker trip prediction.
- Soft × 3 gives **123.41 A** (1.01 / 1.30). Too close to rely on without measurements.
- VSD × 1.2 gives **91.65 A**. Worst then is make-up air: 76.900 + (5.5 × 3 − 2.5) × 1000/(√3 × 400 × 0.9) = **99.35 A** (1.26 / 1.61).
- Balanced 8 kW background gives **118.68 A** DOL (1.05). Enforce ≤ 19.15 A background on **each** phase at 125 A, not a total kW cap alone. Never shed safeguards.

### Full container-chopshop schedule (37 circuits, brief numbers)

Group totals match brief 4.3 exactly; the module split inside each group is our example and is replaced by the real module list. Shown: group, circuits, connected kW, diversified kW, kVA at 0.9, heat 0.6–0.8 × (to 03).

| Group | Circuits | Connected kW | Diversified kW | kVA | Heat kW |
| --- | --- | --- | --- | --- | --- |
| Cut & machine | 4 | 16.0 | 8.0 | 8.9 | 4.8–6.4 |
| Additive (4 stations) | 4 | 6.0 | 4.0 | 4.4 | 2.4–3.2 |
| Form & weld | 4 | 14.0 | 6.0 | 6.7 | 3.6–4.8 |
| Composite (oven, extraction) | 3 | 11.5 | 5.0 | 5.6 | 3.0–4.0 |
| Electronics (placement, reflow, extraction) | 4 | 9.0 | 4.0 | 4.4 | 2.4–3.2 |
| Assembly & handling | 8 | 14.0 | 8.0 | 8.9 | 4.8–6.4 |
| Inspection & test | 4 | 4.0 | 1.5 | 1.7 | 0.9–1.2 |
| Lighting, controls, network | 3 | 2.0 | 1.5 | 1.7 | 0.9–1.2 |
| HVAC + make-up air | 2 | 10.0 | 5.0 | 5.6 | 3.0–4.0 |
| Compressor (outdoor skid) | 1 | 11.0 | 4.0 | 4.4 | 2.4–3.2 |
| **Total** | **37** | **97.5** | **47.0** | **52.2** | **28.2–37.6** |

Breakers use the next menu rating; cables are example selections, sometimes larger than the minimum. A way here means one complete outgoing circuit, not one pole. Verify actual pole space, neutral, busbar ratings and thermal limits. T6 starters: router and mill VSD; cobots, gantry, shuttle and lifts servo; both HVAC branches soft; compressor DOL; all others none for this fixture only. Confirm every motor and inhibit overlapping starts. Connected phase currents 147.55/159.09/162.46 A exceed even 160 A on L3. Require enforced per-phase sequencing and independent overload protection; diversity is not a limiter.

| Module | Name | Phase | Conn kW | Div kW | I_b A | I_n A | mm² | L m | I_z A | Drop % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cut-router | Panel router | 3ph | 5.5 | 2.80 | 8.82 | 10 | 4 | 10 | 25.6 | 0.21 |
| cut-mill | Mill tower | 3ph | 4.0 | 2.00 | 6.42 | 10 | 4 | 12 | 25.6 | 0.19 |
| cut-ex-wood | Wood dust extraction | 3ph | 3.0 | 1.50 | 4.81 | 6 | 2.5 | 8 | 20.0 | 0.15 |
| cut-ex-metal | Metal mist extraction | 3ph | 3.5 | 1.70 | 5.61 | 6 | 4 | 9 | 25.6 | 0.12 |
| add-p1 | Printer tower 1 | L1 | 1.5 | 1.00 | 7.22 | 10 | 2.5 | 10 | 20.0 | 0.56 |
| add-p2 | Printer tower 2 | L2 | 1.5 | 1.00 | 7.22 | 10 | 2.5 | 11 | 20.0 | 0.62 |
| add-p3 | Printer tower 3 | L3 | 1.5 | 1.00 | 7.22 | 10 | 2.5 | 12 | 20.0 | 0.68 |
| add-p4 | Printer tower 4 | L1 | 1.5 | 1.00 | 7.22 | 10 | 2.5 | 13 | 20.0 | 0.73 |
| form-press | Forming press | 3ph | 4.0 | 1.50 | 6.42 | 10 | 4 | 11 | 25.6 | 0.17 |
| form-weld | Welding set | L2 | 5.0 | 2.00 | 24.06 | 25 | 4 | 13 | 25.6 | 1.52 |
| form-ex | Weld fume extraction | L3 | 2.0 | 1.00 | 9.62 | 10 | 2.5 | 8 | 20.0 | 0.60 |
| form-heat | Bending heater | 3ph | 3.0 | 1.50 | 4.81 | 6 | 4 | 9 | 25.6 | 0.11 |
| comp-oven | Cure oven | 3ph | 6.0 | 2.50 | 9.62 | 10 | 4 | 14 | 25.6 | 0.33 |
| comp-ex | Composite extraction | L3 | 2.5 | 1.00 | 12.03 | 16 | 2.5 | 9 | 20.0 | 0.84 |
| comp-press | Heat press | 3ph | 3.0 | 1.50 | 4.81 | 6 | 4 | 10 | 25.6 | 0.12 |
| el-pnp | Pick-and-place | L2 | 1.5 | 0.80 | 7.22 | 10 | 2.5 | 11 | 20.0 | 0.62 |
| el-reflow | Reflow oven | 3ph | 4.5 | 2.00 | 7.22 | 10 | 4 | 12 | 25.6 | 0.21 |
| el-ex | Solder extraction | L3 | 1.0 | 0.40 | 4.81 | 6 | 1.5 | 9 | 12.8 | 0.56 |
| el-bench | Electronics bench power | L1 | 2.0 | 0.80 | 9.62 | 10 | 2.5 | 10 | 20.0 | 0.75 |
| asm-cobot1 | Cobot 1 | L1 | 1.2 | 0.65 | 5.77 | 6 | 2.5 | 12 | 20.0 | 0.54 |
| asm-cobot2 | Cobot 2 | L2 | 1.2 | 0.65 | 5.77 | 6 | 2.5 | 13 | 20.0 | 0.58 |
| asm-cobot3 | Cobot 3 | L3 | 1.2 | 0.65 | 5.77 | 6 | 2.5 | 14 | 20.0 | 0.63 |
| asm-cobot4 | Cobot 4 | L1 | 1.2 | 0.65 | 5.77 | 6 | 2.5 | 14 | 20.0 | 0.63 |
| asm-gantry | Gantry X/Z/R | 3ph | 3.6 | 2.00 | 5.77 | 6 | 4 | 10 | 25.6 | 0.14 |
| asm-lifts | Storage lifts (2) | L2 | 1.6 | 0.90 | 7.70 | 10 | 2.5 | 9 | 20.0 | 0.54 |
| asm-shuttle | Sheet loader and tray shuttle | L3 | 2.6 | 1.50 | 12.51 | 16 | 2.5 | 7 | 20.0 | 0.68 |
| asm-grip | Grippers and tool changers | L1 | 1.4 | 1.00 | 6.74 | 10 | 2.5 | 8 | 20.0 | 0.42 |
| insp-vision | Vision inspection | L1 | 1.0 | 0.40 | 4.81 | 6 | 1.5 | 8 | 12.8 | 0.50 |
| insp-cmm | Metrology bench | L2 | 1.0 | 0.40 | 4.81 | 6 | 1.5 | 9 | 12.8 | 0.56 |
| insp-thrust | Thrust test rig | L3 | 1.5 | 0.50 | 7.22 | 10 | 2.5 | 10 | 20.0 | 0.56 |
| insp-joint | Joint test rig | L1 | 0.5 | 0.20 | 2.41 | 6 | 1.5 | 11 | 12.8 | 0.34 |
| aux-light | Lighting (LED and emergency) | L2 | 0.9 | 0.90 | 4.33 | 6 | 1.5 | 14 | 12.8 | 0.79 |
| aux-sockets | Sockets and chargers | L3 | 0.4 | 0.20 | 1.92 | 6 | 1.5 | 10 | 12.8 | 0.25 |
| aux-ctrl | Controls and network | L3 | 0.7 | 0.40 | 3.37 | 6 | 1.5 | 4 | 12.8 | 0.17 |
| hvac-mua | Make-up air unit | 3ph | 5.5 | 2.50 | 8.82 | 10 | 4 | 8 | 25.6 | 0.17 |
| hvac-climate | Climate units (2-3) | 3ph | 4.5 | 2.50 | 7.22 | 10 | 4 | 8 | 25.6 | 0.14 |
| comp-air | Compressor | 3ph | 11.0 | 4.00 | 17.64 | 20 | 6 | 16 | 32.8 | 0.46 |

Worst drops: form-weld 1.52 %, comp-ex 0.84 %, aux-light 0.79 %, el-bench 0.75 %. Lowest ampacity margins I_z/I_b: form-weld 1.06, asm-shuttle 1.60, comp-ex 1.66.

24 V load list (defaults): control PSU — PLC and sensors 2.5 A, HMI and network 0.8 A, stack lights 0.4 A, valves and grippers 1.8 A, relays and coils 0.8 A = **6.3 A**; safety PSU — safety controller 0.5 A, door interlocks (4) 0.8 A, light curtains 0.6 A, E-stop relay coils 0.5 A, contactor coils 0.6 A = **3.0 A**; margins 10/6.3 = 1.59 and 4/3 = **1.33**. Check peaks, derating, fault separation and backup duration separately.

## 7. Fixes the Bench can suggest (worked out by code, each with its new margin)

| Trigger | Fix (code change) | What changes | New margin |
| --- | --- | --- | --- |
| Start current fails on DOL | `comp-air.starter = "vsd"` | worst start 176.33 → 99.35 A (worst is now make-up air) | 0.71 → 1.26 at 125 A; 1.61 at 160 A |
| Start current fails, cheaper | `comp-air.starter = "soft"` | 176.33 → 123.41 A | 0.71 → 1.01 at 125 A; 1.30 at 160 A |
| Start current fails, no starter change | add interlock limiting background to balanced 8 kW during start | 176.33 → 118.68 A | 0.71 → 1.05 at 125 A |
| Service current near limit / want margin | `service_amps = 160` | service 86.6 → 110.9 kVA, 77.94 → 99.77 kW | service current 1.63 → 2.08; diversified 1.66 → 2.12; load 1.28 unchanged; start DOL still 0.91 |
| Connected load over target or limit | drop or outsource Form & weld (14 conn / 6 div kW) | connected 97.5 → 83.5 kW; diversified 41.0 kW → 65.75 A | target advice 0.92 → 1.08; peak phase 67.52 A (1.85); gross proxy 24.6–32.8 kW |
| Phase imbalance fails | move the biggest single-phase module to another phase (try all, keep lowest) | e.g. welding set on L1 (19.47 %) → L2 | 0.51 → 1.65 |
| Feeder ampacity or drop fails | upsize that cable one menu step | e.g. welder 2.5 → 4 mm²: I_z 20 → 25.6 A, drop 2.44 → 1.52 % | ampacity 0.83 → 1.06; drop 2.05 → 3.28 |
| No spare way for new modules | add a 24-way sub-panel fed from a spare way | 49 circuits in 48 ways (−2.1 %) → 50 in 72 including feeder (22 spare; verify each board) | spare ways −0.10 → 1.53 |
| Control PSU overloaded | review 15 A control supply | 12.3 A control; safety remains 3/4 A | 0.81 → 1.22 |
| E-stop, isolator or meter missing | set `<id>.estop / .isolator / .meter = true` (wire it, fit it; never infer evidence from a flag) | 90 % or 80 % → 100 % | 0.90 → 1.00 |

## 8. Where it plugs in

- **Design model.** `src/bench/shop/` (new) holds the shop plan: box, racks, bays, modules, gantry, products/jobs, trays, utilities. Power reads one slice, `plan.utilities` (service, panel, door items, 24 V lists, solar) and `plan.modules[]` (`id, name, group, bay, connectedKw, diversifiedKw, phase, starter, cableMm2, lengthM, breakerA?, estop, isolator, meter`). The full `ShopPlan` type is shared with the other five docs (see `07-bench-integration.md`).
- **Lab.** `src/bench/lab/shop/power.ts` exports `shopPower(plan): PowerResult` and `powerFindings(plan): Finding[]`.
- **Study registry.** In `src/bench/studio/study.ts`: `{ id: "shop-power", group: "power", name: "Power distribution", says: "Checks the site supply, the load schedule and every circuit.", takes: 0.05 }`. `Group` already has `"power"` (line 25). Register this entry in `src/bench/shop/studies.ts` via `shopStudies(plan)` and `shopStudy(plan, e, id, args)` (07).
- **Tools.** `study_design { id, study: "shop-power" }` gets the findings and `data: { schedule, singleLine }`; `change_design { id, set }` takes the knobs in §4; `read_design` lists them; the shop branch of `find_fixes` must try `finding.fixes[].change`; `make_files` writes `load-schedule.csv`, `single-line.json` (and `load-schedule.md`), and refuses if any non-advice check fails. `work_out` is unchanged.
- **UI.** Findings come out of the study list in `src/bench/ui/Machine.tsx:199` (`[...loadStudies(b, plain), ...studies(b)]`, analyse mode) like every other study. The single-line diagram and schedule table need a small new SVG panel in `src/bench/ui/` (for example `Power.tsx`) shown beside the study; none exists today.

## 9. Limits: what this does not do

- Not a grid connection application, and no supply impedance or fault level: short-circuit current, breaker breaking capacity and disconnection times are not worked out (an electrician's survey, BL-01, must give them).
- No arc-flash study, no protection coordination (discrimination) study, no earthing/bonding design, no RCD selection, no surge or EMC/harmonic study of the VSDs.
- The E-stop check is coverage only (every module on a hardwired chain ending at a monitored relay), not a functional-safety calculation (ISO 13849-1 / IEC 62061 performance level), not a stop-time test (NEED-018 is measured on the real machine).
- Ampacity menu and derate are placeholders; cable sizing to IEC 60364-5-52 / BS 7671 by installation method, grouping, ambient, protective device and voltage drop must be done and signed off by a qualified electrician. The Bench does not design mains wiring for building. Do not auto-apply protection or safety changes.
- Loads are the brief's ±30 % estimates; the module split and phase assignment are examples; welder inrush, HVAC compressor locked-rotor current and simultaneous starts of two motors are not modelled (one motor starts at a time with the rest diversified).
- No thermal or transient simulation, no battery, no UPS ride-through, no motor efficiency or nameplate FLA, no harmonic currents; power factor is a single stated number.
- Solar is advice only: 4.8 kWp makes about 5,000 kWh a year (13.7 kWh a day); one 8 h run at 30 kW uses 240 kWh, so the array at full output for 8 h (38.4 kWh) covers 16 % of one run, and by the year-round average 5.7 %. **It cannot run the shop.** No simulation of shading or yield.
- Standards are named for context only (IEC 60364, BS 7671, IEC 60204-1, IEC 61439, ISO 13849-1); no clause numbers are quoted and no table is presented as verified; every rule marked "rule to confirm" needs a local code check (R-04).

## 10. Test cases T1–T8 (`tests/shopPower.test.ts`)

Proposed arithmetic fixtures, not measured results. Compare before rounding (decimal ties shown half up). Assume full coverage, monitored relay, both door items, default rails and 48 ways unless varied.

**T1 — One motor, one sum.** *Given:* one 3-phase module (compressor, 11 kW connected and diversified, 6 mm², 16 m, DOL), 125 A service, 48 ways. *Expect:* I = 11,000 ÷ (√3·400·0.9) = 17.641 A → service-current 17.64 A, margin 7.09; diversified load 11 kW, margin 7.09; connected load 11 kW, margin 11.36; start 105.85 A, margin 1.18; phase balance 0 % (margin saturates, ok); ampacity 17.64 A vs 32.8 A, breaker 20 A, margin 1.86; voltage drop √3·16·17.641·0.0225/6 = 1.833 V = 0.458 %, margin 10.91; spare ways 97.9 %; every non-advice check ok. *Proves:* the three-phase current, drop, breaker choice and start sums, each checkable on a pocket calculator.

**T2 — Three single-phase loads, one per phase.** *Given:* three printers, 1.5 kW connected / 1.0 kW diversified each, 2.5 mm², 10 / 11 / 12 m on L1 / L2 / L3, 125 A. *Expect:* phase kVA 1.111 each, imbalance 0 %; each I_b = 7.217 A; drops 0.56 / 0.62 / 0.68 %, margin 7.41; ampacity 20 vs 7.22 A, margin 2.77; service current 4.81 A; spare ways 93.75 %. Variants: all three on L1 → imbalance 300 %, margin 0.03, fails; one moved to L2 → 200 %, still fails; the fix puts them one per phase (0 %). *Proves:* single-phase current at 230.94 V, loop resistance 2L, and the balance formula.

**T3 — A mixed ten-circuit board.** *Given:* 10 modules — router (5.5/2.8, 3ph, 4 mm², 10 m, vsd), mill (4/2, 3ph, 4 mm², 12 m, vsd), oven (6/2.5, 3ph, 4 mm², 14 m), welding set (5/2, L1, 4 mm², 13 m), two servo cobots and servo storage lifts on L2 (cobot 1.2/0.65, 2.5 mm², 12 and 13 m; lifts 1.6/0.9, 2.5 mm², 9 m), printer (1.5/1.0, L3, 2.5 mm², 10 m), servo cobot (1.2/0.65, L3, 14 m) and solder extraction (1.0/0.4, L3, 1.5 mm², 9 m), 125 A, 48 ways. *Expect:* connected 28.2 kW; diversified 13.55 kW; phase kVA 4.926 / 5.148 / 4.981, imbalance 4.43 %, margin 2.26; service current 22.29 A (L2), margin 5.61; worst start asm-lifts 29.51 A, margin 4.24 (shows the start check scans every starter, not just one); worst ampacity form-weld 24.06 vs 25.6 A (25 A breaker), margin 1.06; worst drop 1.52 % (3.52 V), margin 3.28; spare ways 79.2 %. Variant: welding set on L2 → phase kVA 2.70 / 7.37 / 4.98, imbalance 92.99 %, margin 0.11, fails. *Proves:* mixed single- and three-phase worst-circuit selection, auto breaker, and a failing balance with a working fix.

**T4 — Starting the compressor.** *Given:* the T6 plan (37 modules, 47 kW diversified) with `service_amps` and `comp-air.starter` varied. *Expect:* DOL ×6 → 176.33 A, margin 0.71, fails; soft ×3 → 123.41 A, margin 1.01; VSD ×1.2 → 91.65 A for the compressor but worst becomes make-up air 99.35 A, margin 1.26; 160 A with DOL → 176.33 A, margin 0.91, still fails; 160 A + soft → margin 1.30; 160 A + VSD → 99.35 A, margin 1.61; interlock to balanced 8 kW other load with DOL → 118.68 A, margin 1.05. *Proves:* the start check takes the worst over all starter modules and the suggested fixes match these numbers.

**T5 — 24 V, E-stop chain, isolators, meters, door.** *Given:* a 10-module plan, PSUs 10 A + 4 A, default 24 V lists (6.3 + 3.0 = 9.3 A), both door items, 9 of 10 modules with e-stop, 9 with isolator, 8 with meter. *Expect:* control-supply safety 3/4 A, margin 1.33; estop-chain 90 %, margin 0.90, fails; module-isolators 90 %, fails; sub-metering 80 %, fails; door-disconnect 100 %, ok. After setting the four missing flags true: all 100 %, margin 1.00. Add a 6.0 A control load → 12.3 A vs 10 A, margin 0.81, fails; PSUs to 15 + 5 A → worst margin 1.22. Separately add 1.2 A to baseline safety: 4.2 > 4 fails despite 10.5 < 14. Remove one door item → 50 %, margin 0.50, fails. *Proves:* coverage checks fail as findings, PSU sums, advice never mixed in.

**T6 — The container chopshop as briefed.** *Given:* the 37-module schedule of §6, 125 A, pf 0.9, 48 ways. *Expect:* totals 97.5 kW connected, 47.0 kW diversified; phase kVA 16.704 / 17.759 / 17.759; line current 75.38 A; **findings:**

| Check | Value | Limit | Margin | Verdict |
| --- | --- | --- | --- | --- |
| connected-load | 97.5 kW | 125 kW | 1.28 | ok |
| connected-target (advice) | 97.5 kW | 90 kW | 0.92 | over target, advice only |
| diversified-load | 47.0 kW | 77.94 kW | 1.66 | ok |
| service-current | 76.90 A | 125 A | 1.63 | ok |
| start-current | 176.33 A | 125 A | 0.71 | **FAILS** (comp-air, DOL) — the only non-advice failure |
| phase-balance | 6.06 % | 10 % | 1.65 | ok |
| feeder-ampacity | 24.06 A | 25.6 A | 1.06 | ok (form-weld, 25 A breaker, 4 mm², 13 m) |
| voltage-drop | 1.52 % | 5 % | 3.28 | ok (form-weld, 3.52 V) |
| control-supply | 3 A safety | 4 A | 1.33 | ok |
| estop-chain, module-isolators, sub-metering, door-disconnect | 100 % | 100 % | 1.00 | ok |
| spare-ways | 22.9 % (11 of 48) | 20 % | 1.15 | ok |
| solar (advice) | 4.8 kWp | 4 kWp | 1.20 | advice; says it cannot run the shop |

For this isolated 37-circuit fixture only (not the integrated service check), expect exactly one non-advice failure (`filter(f => !f.ok && !f.advice)` = `["shop-power.start-current"]`); changing `comp-air.starter` to `vsd` leaves no failures; `schedule.rows.length === 37`; group totals equal brief 4.3 to 0.01 kW; `schedule.heatKw = { low: 28.2, high: 37.6 }`; `singleLine` has 37 breaker, 37 cable, 37 isolator, 37 sub-meter and 37 E-stop nodes. *Proves:* the isolated fixture reproduces the start screen; integration remains blocked (§5).

**T7 — Must fail loud, never pass silently.** (a) `service_amps` missing, 0 or negative → throws an Error mentioning the service amps; nothing returned. (b) module with an unknown load group → throws naming the module id and the group. (c) duplicate module id, missing name, unknown phase `"L4"`, cable size not in the menu, length ≤ 0, or diversified > connected → each throws naming the field. (d) an empty module list → throws. (e) add a 30 kW three-phase module to T6 → connected 127.5 kW vs 125 kW, margin 0.98, connected-load fails (not advice); target advice margin 0.71, still advice. (f) `form-weld.breaker_a = 32` on 4 mm² (I_z 25.6 A) → feeder-ampacity fails (breaker above I_z). (g) `comp-oven.estop = false` in T6 → estop-chain 36/37 = 97.30 %, margin 0.973, fails. (h) a plan with no starter on any module → start-current is emitted as `advice: true` and says "no starter modelled", never an ok check; (i) a 24 V supply of only 4 A (psu_control_24v_a = 4, psu_safety_24v_a = 0) → reject zero PSU rating; with 1 A safety, 3/1 fails (margin 0.33). *Proves:* bad input stops the run instead of producing "all ok", and advice is never counted.

**T8 — Time budget.** *Given:* the T6 plan, a 500-module synthetic plan, and repeated calls. *Expect:* one T6 call ≤ 5 ms; 100 T6 calls ≤ 250 ms; the 500-module plan ≤ 50 ms; the same input returns deep-equal output (pure function); `power.ts` imports nothing from `engine/` or `sim/`; study `takes` is 0.05 s or less. Record the measured time in the test comment and keep budgets at least 3× the measured time without loosening them below that after the implementation exists. *Proves:* O(n) table arithmetic, no Rust kernel needed.

## 11. Open questions the brief must settle first

1. **Real service (BL-01).** Actual amps, voltage, spare capacity, supply impedance/fault level and earthing system. Without fault level the Bench cannot check breaker breaking capacity or disconnection times.
2. **Power factor.** The brief's 86.6 kVA ≈ 78 kW implies 0.9; VSDs and welders can lower it. Confirm by meter or survey; at pf 0.8 the 47 kW demand draws 84.8 A (still under 125 A) and the 125 A service gives 69.3 kW, not 77.9 kW.
3. **The real module list (BL-04, BL-05).** Brief 4.3 gives ten group totals, not modules. Which bay holds which machine, its connected and diversified kW, its phase and its starter must come from the module design, replacing our example split.
4. **Phase availability.** Can the welding set and other big single-phase loads be wired 400 V (two- or three-phase), or must they sit on one phase? Who chooses the phase of each single-phase module?
5. **Cable routes.** Panel position (door end assumed), tray or conduit routes, lengths, ambient and grouping: needed for a real ampacity and derate and for the voltage-drop rule the local code requires.
6. **Compressor and outdoor skid (BL-02).** Separate feeder and isolator at the skid? Is the 11 kW motor DOL, soft-started or on a VSD? This decides the one failing check.
7. **24 V and E-stop detail.** One PSU or separate control and safety supplies; which devices (doors, light curtains, scanners) are on the chain; what safety performance level is wanted (ISO 13849-1) so the chain is designed, not just counted.
8. **125 A or 160 A.** Is 160 A a site offer or an upgrade request, and what does it cost? It changes nothing about the DOL start failure at 105.85 A of inrush (160 A still fails DOL; it needs a starter or interlock too).
9. **Local code (R-04).** Which code applies (BS 7671, IEC 60364, NEC or local), and who confirms the voltage-drop, derate, imbalance and spare-way rules of thumb.
10. **Roof solar connection.** Grid-tied inverter on a dedicated circuit, no battery, or something else? The brief says the grid is the supply; the schedule assumes the array does not feed the 400 V board.
11. **Heat hand-off.** Reconcile brief §4.4 with the inside-only boundary of §5. Gross electrical proxy is not cooling duty.
