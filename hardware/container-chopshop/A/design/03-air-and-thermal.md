# 03 Air and thermal — heat balance, make-up air, extraction and stratification

| | |
| --- | --- |
| **Project** | container-chopshop |
| **Revision** | A |
| **Status** | DRAFT |
| **Date** | 2026-12-25 |
| **Subsystem** | Air and thermal. Lab file `src/bench/lab/shop/air.ts`, study id `shop-air` |
| **Purpose** | Keep the shop at 21 ± 3 °C and 30–55 %RH all year, capture dust and fume at every source, and show by how much the brief's cooling, make-up air and extraction are short. |
| **Needs covered** | NEED-014, NEED-015, NEED-016, NEED-020, NEED-021, NEED-028; roof data shared with 02 (NEED-023) |

This document is the design of one Bench analysis. It does not change code. Section 8 says where the code goes.

## 1. What this must answer, in one line

The box holds 26 m² of floor and 67 m³ of air. Inside it, machines making 28 kW of heat stand on two tiers, and 4,500 m³/h of dusty air is pulled out of them every hour. This analysis answers: does the shop stay cool, dry enough and warm enough at every height, and does every hood pull hard enough to catch what it is for?

## 2. What the Bench does today and why it is not enough

| Where | What it does | Why it does not cover this shop |
| --- | --- | --- |
| `src/bench/lab/heat.ts` — `boxed()` (line 78), `airIn()` (33), `settled()` (66), `cubed()`, `spreads()` | Works out how warm the air in **one closed box** settles when a few boards inside make heat. The box is cut into 2,000–5,000 cubes. Heat spreads cube to cube by a fixed mixing number (`mixing`, Cheng and others 2011), leaks through the walls (`walls`) and leaves with air pulled through slots or by a fan (`carries`). | The box has one air temperature per cube and **no forced air path**: no supply diffuser, no extract at the ceiling, no hood pulling from one place. It has no buoyancy in the flow, no zone pressure, no outside air, no humidity and no heat recovery. It is sized for a machine case of a few litres, not 67 m³ with two tiers. |
| `engine/src/solid.rs:152` — `Warm`, called through `warm_run` in `engine/src/abi.rs:143` and `Engine.warm()` (`src/bench/sim/engine.ts:76`) | The Rust solver behind `boxed()`: solves the same conduction-like heat spreading on the cube grid. | Same limits: heat creeping between cubes, not air moving. |
| `src/bench/lab/all/heat.ts` — `sources()` (20), `heatAll()` (44) | How warm **every part of one machine** gets at once, from the power each part wastes. | One object indoors at 25 °C. It does not know about a room, a rack or a second tier. |
| `src/bench/lab/all/air.ts` | The wind **around the outside** of a whole machine: forces, pressures, streamlines, from the engine's tunnel. | Air blowing over the outside of a thing, not air moving through a container. |
| `src/bench/lab/any/fire.ts`, `src/bench/lab/any/safe.ts` | Where flames and hot surfaces are in a made thing, and whether it is safe for what it is for. | Handles a candle, stove or heater beside a part. It has no ventilation, dust or room. |
| `src/bench/lab/book/warm.ts` — `wallheat` (322), `exchanger` (412), `sunpanel` (579); `src/bench/lab/book/flow.ts` — `fanFlow` (188), `pipeFlow` (109); `src/bench/lab/book/turning.ts` — `noise` (150), `together` (145) | One question each: heat through a wall and whether the warm side gets wet; a heat exchanger; a solar panel; a fan through a grille, filter or duct; a pipe or duct; how loud a thing is at a distance. | These are the right sums for the parts, and this design reuses noise directly and leaves detailed equipment sizing to separate checks. None of them sets up a room: no one adds a supply diffuser, six hoods, two tiers of sources and an envelope together. |
| `src/bench/lab/clash.ts` | Whether two parts hit each other. | Not about air at all; no part of this analysis uses it. |
| `src/bench/studio/study.ts` — `studies()` (32), `study()` (47) | The list of studies a design can be put through. A `warm` test runs `boxed()`. Group `heat` exists (`Group`, line 25). | The list is only built for machine designs (`Built`). There is no room, container or shop design. `study()` dispatches only on test kind (`frame`, `block`, `warm`, tunnel); nothing asks about a shop. |
| `docs/engineering-list.md` | Lists what the Bench can work out. Under "Heat and engines" and "Water and air" there is no row for room air, stratification, hood capture, humidity or pressure. The "Only when asked" note says "The airflow studies are started by hand". | Nothing on the list claims to do this, so nothing is missing from the list yet. |

**Gap in one sentence.** The Bench can tell how warm one closed box or one machine gets. It cannot tell how warm a 67 m³ room gets at the floor and at the ceiling, how much air each hood needs, where the air leaks to, or how wet the air is — and those four answers are what the container's ventilation turns on.

## 3. What the subsystem must answer

Every finding is checked against a limit. `better` is the direction that is good. Defaults are in Section 4 and the arithmetic behind each default is in Section 6.

| Check id | What it checks | Limit (source) | Unit | Better | Kind |
| --- | --- | --- | --- | --- | --- |
| `shop-air.cooling-capacity` | Gross simultaneous cooling duty including the reheat penalty, at 40 °C outside, against installed cooling | `coolingKw` = 30 kW (brief 4.4) | kW | less | check |
| `shop-air.winter-heating` | Total sensible heating including envelope at 0 °C outside with recovery, shop idle, against heater | `heatingKw` = 10 kW (value to confirm) | kW | less | check |
| `shop-air.makeup-air` | Make-up air supplied beyond local exhaust + general extract (air left to hold the shop positive), against the leak needed for 5 Pa | leak at 5 Pa = 81 m³/h (computed) | m³/h | more | check |
| `shop-air.general-ventilation` | General (dilution) extract as air changes per hour: extract ÷ volume | 8 ACH (brief 4.4) | 1/h | more | check |
| `shop-air.capture-<source>` | One finding for each of 6 sources: capture velocity at the source point, against the velocity its contaminant class needs | dust 1.0; welding fume 0.5; resin vapour 0.5; solder fume 0.5 m/s (assumed screens, not exposure limits) | m/s | more | check |
| `shop-air.pressure-cascade` | Smallest pressure step between neighbouring zones: electronics/assembly → corridor → dust zones | `minStepPa` = 5 Pa (value to confirm) | Pa | more | check |
| `shop-air.dust-path` | Number of ways wood, aluminium or carbon dust could reach the electronics/assembly zone (rules R1–R4 below) | 0 | count | less | check |
| `shop-air.stratification` | Top-to-bottom air temperature difference, from the engine | 4 K (NEED-028 target; limit 8 K) | K | less | check |
| `shop-air.temperature-summer` | Hottest zone mean air temperature at 40 °C outside | 24 °C (21 + 3, NEED-014 target; outer limits 15–30) | °C | less | check |
| `shop-air.temperature-winter` | Coldest zone mean air temperature at 0 °C outside | 18 °C (21 − 3, NEED-014 target) | °C | more | check |
| `shop-air.humidity-summer` | Highest zone relative humidity (RH: how full of water the air is, as a share of the most it can hold) in summer | 55 % (NEED-015 target; limit 70 %) | % | less | check |
| `shop-air.humidity-winter` | Lowest zone RH in winter | 30 % (NEED-015 target; limit 20 %) | % | more | check |
| `shop-air.compressed-air` | Weakest of free air delivery, tool pressure, dryness and receiver, each as a share of the brief's need | 100 % (NEED-021: 400 L/min, 7 bar dry, 100 L) | % of need | more | advice |
| `shop-air.noise` | Sound level 3 m from the outdoor skid: extractor fan, compressor, cooling condensers | 60 dBA (NEED-020 target; 70 local limit, to confirm) | dBA | less | advice |
| `shop-air.recovery` | Requested sensible recovery against the evidenced whole-supply fraction available from safe extract streams | 100 % of requested duty; no recovery requested needs no credit | % | more | check |

**Finding names.** "Cooling load in summer", "Winter space and make-up heating", "Make-up air beyond extract", "General ventilation", "Capture at the router (wood dust)", "Capture at the mill (aluminium dust)", "Capture at the welder", "Capture at the resin station", "Capture at solder bench 1", "Capture at solder bench 2", "Pressure cascade", "Dust path into electronics", "Top-to-bottom temperature difference", "Hottest zone in summer", "Coldest zone in winter", "Relative humidity in summer", "Relative humidity in winter", "Compressed air", "Noise at 3 m", "Recovery available".

**Pressure cascade.** Provide enclosed clean and dirty spaces, with HEPA-filtered electronics/assembly above corridor pressure and dust enclosures below corridor pressure. Target 5 Pa per step. No direct dirty discharge through the envelope. Verify inward flow at dirty openings and safe filtered discharge outdoors. An open rack cannot hold a static pressure step. Wind, doors, transfers and jets can reverse flow even when the mean pressures look right.

**Dust-path rules (count violations, 0 passes).**
- R1: no wood, aluminium or carbon cutting, milling, routing or printing module sits in a zone marked electronics/assembly.
- R2: the electronics/assembly zone touches only the corridor (or a sealed partition), never an open boundary to a dust zone; and the staircase holds: electronics above corridor, corridor above dust zones.
- R3: its supply is its own HEPA-filtered (high-efficiency particle air filter) duct from the make-up unit; no dust-zone extract air is recirculated into it.
- R4: no dirty duct, return or open path into clean spaces. Verify interlocked pass-throughs, purge and surface cleaning, including robot and tray carry-over. Recirculate only demonstrably clean air within its own zone, never process exhaust. If containment, branch flow or filter integrity is lost, inhibit operation and follow the safe stop and purge sequence in 05.

**What is handed to other studies.** Fire detection, suppression and dust-explosion rating belong to `05-safety-case.md`. The exhaust flow held here is one input to it.

## 4. Inputs and parameters

Read box dimensions and bay geometry from `plan.layout` and module locations from `plan.modules[]`. Doc 02 supplies the derived load schedule, not another editable copy. Other keys below belong to `plan.air` unless noted. Ranges are study inputs, not permission to relax a requirement.

**4.1 Box** (fixed by the container and the insulation)

| Name | Symbol | Unit | Default | Allowed | Source |
| --- | --- | --- | --- | --- | --- |
| `plan.layout.length` | L | m | 11.9 | fixed | brief 4.1 |
| `plan.layout.width` | W | m | 2.2 | fixed | brief 4.1 |
| `plan.layout.height` | H | m | 2.55 | fixed | brief 4.1 |
| derived: volume, floor, envelope | V, A_floor, A_env | m³, m², m² | 66.76, 26.18, 124.27 | — | 11.9 × 2.2 × 2.55; walls + roof + floor |

Map corridor (0.9 m centre), racks (0.65 m each), tiers 0.10–1.15 and 1.20–2.50 m and x = 0–11.9 m from 01. Require a linked air map of enclosed zones, occupied cells, partitions, transfer openings, leaks, supply splits (including HEPA), extracts and returns. These details are not established by the bay list. Missing boundaries cannot prove containment.

**4.2 Envelope and climate**

| Name | Symbol | Unit | Default | Allowed | Source |
| --- | --- | --- | --- | --- | --- |
| `envelopeU` | U | W/m²K | 0.45 | 0.25–0.60 | brief 4.4: 50 mm PIR; confirm panel data |
| `outWinter` | T_out,w | °C | 0 | −5 to 10 | brief SC-007 (0–40 °C) |
| `outSummer` | T_out,s | °C | 40 | 30–45 | brief SC-007 |
| `inC` | T_in | °C | 21 | 18–24 | centre of 21 ± 3, NEED-014 |
| `band` | — | K | 3 | fixed | NEED-014 target; outer limits 15–30 °C |
| `outMoist` | w_out | g/kg | 12 | 5–20 | **value to confirm**: a local summer design moisture (40 °C, 26 %RH) |
| `outRHWinter` | — | % | 80 | 50–95 | **value to confirm**: 0 °C, 80 %RH gives 3.0 g/kg |
| `moistureKgH` | G | kg/h | 0 | 0–3 | resin, flux, stock; first-order, to confirm |

**4.3 Air and ventilation**

| Name | Symbol | Unit | Default | Allowed | Source |
| --- | --- | --- | --- | --- | --- |
| `generalAch` | n | 1/h | 8 | 6–12 | brief 4.4: "8 air changes per hour" (one air change = the whole 66.76 m³ replaced once) |
| `recovery` | η | – | 0.75 | 0–0.85 | requested whole-supply sensible effectiveness, brief 4.4; conditional case only |
| `makeupAir` | Q_s | m³/h | 5,200 | 4,500–7,000 | derived: exhaust 4,500 + general 534 + leak 81 = 5,115, plus 1.7 % |
| `leakArea` | A_L | m² | 0.012 | 0.005–0.03 | **to confirm**: a 1 mm slot round a 12 m seam; pressure test |
| `leakCoeff` | C_d | – | 0.65 | 0.6–0.7 | sharp-edged opening (standard orifice value) |
| `stepDustCorridor` | — | Pa | 5 | 3–15 | **value to confirm**: dust-zone → corridor step |
| `stepCorridorElec` | — | Pa | 5 | 3–15 | **value to confirm**: corridor → electronics step |
| `minStepPa` | — | Pa | 5 | 5–10 | **value to confirm**: typical cascade 5–15 Pa per step |
| `supplyC` | T_s | °C | 17 | 14–20 | **to confirm**: supply air temperature after the cooling coil |
| `coilC` | T_dew | °C | 12 | 8–18 | **to confirm**: air leaves the coil saturated at this temperature (its dew point) |
| `humidifyKgH` | — | kg/h | 0 | 0–20 | not in the brief; a fix |
| `exhaust.router`, `.mill`, `.weld`, `.composite`, `.solder1`, `.solder2` | Q_e | m³/h | 1,200; 1,100; 1,000; 800; 200; 200 | dust pair 1,500–2,500; weld 800–1,200; composite 600–1,000; solder 150–250 | brief 4.4. Sum 4,500 ✓. Split of the dust figure between router and mill, and the two solder benches, are assumptions |
| `hoodArea.<src>` | A | m² | 0.05; 0.04; 0.02; 0.08; 0.005; 0.005 | from module design | **to confirm**: hood opening area |
| `hoodDist.<src>` | x | m | 0.20; 0.15; 0.10; 0.25; 0.05; 0.05 | from module design | **to confirm**: source point to hood face, from `01-layout` |
| `captureNeed.<class>` | v_req | m/s | dust 1.0; welding 0.5; resin 0.5; solder 0.5 | provisional screens | not safe design minima; verify by process and contaminant |
| `recircFlow` | R | m³/h | 12,000 | 0–24,000 | recirculating cooling units blowing low in the corridor (engine input) |
| `recircReturnUpper` | — | – | true | — | their return is taken from the upper level |

Also require per-stream approved recovery flow and effectiveness, `hepaZone` and branch fan/filter status. Unknown recovery gets zero credit for equipment selection. Targets for pressure steps are controls, not outputs. The 12,000 m³/h clean return is a trial, subject to space, cross-draught and contamination checks.
**4.4 Heat sources** (from the power study's load schedule; brief 4.3 numbers shown as defaults)

| Name | Symbol | Unit | Default | Allowed | Source |
| --- | --- | --- | --- | --- | --- |
| `diversified.cut`, `.additive`, `.form`, `.composite`, `.electronics`, `.assembly`, `.inspect`, `.lighting` | P_g | kW | 8, 4, 6, 5, 4, 8, 1.5, 1.5 (inside: 38) | from 02 | brief 4.3, 0.6–0.8 of electrical input becomes heat |
| `diversified.hvac`, `diversified.compressor` | P_g | kW | 5, 4 | — | **not internal gain**: heat rejected outdoors (skid, BL-02); see Section 9 |
| `heatShare.<group>` | f_g | – | 0.70 machines; 0.80 electronics and assembly; 1.00 lighting | 0.6–0.8 (machines) | brief 4.4; lighting all becomes heat inside |
| `coolingKw` | Q_c | kW | 30 | 10–80 | brief 4.4: "2–3 units totalling ~30 kW" |
| `coolingStandbyKw` | — | kW | 10 | 0–20 | brief 4.4 says redundant capacity for electronics; not counted in 30 |
| `heatingKw` | Q_h | kW thermal | 10 | 5–20 for trials | assumed, not the brief’s 10 kW electrical HVAC allowance |

**4.5 Outdoor skid and roof** (advice checks)

| Name | Unit | Default | Source |
| --- | --- | --- | --- |
| `compressorLpm` | L/min free air delivery (FAD) | 400 | NEED-021 |
| `compressorBar` | bar gauge | 8 (7 at the tool) | NEED-021 |
| `dewPointDry` | °C pressure dew point | 3 | "dry" = ≤ +3 °C **to confirm** |
| `receiverL` | L | 100 | NEED-021 |
| `lw.extractor`, `.compressor`, `.condenser` | dB(A) sound power each | 85, 80, 65 (two condensers) | **to confirm**: supplier labels; assumed today |
| `solar_kwp` | kWp | 4.8 | read only from `plan.utilities` (02); 24 m² × 0.20 kWp/m² |
| `solar_kwh_yr` | kWh/yr | 5,000 | 02, not a second solar finding |
| `silencerDb`, `skidEnclosureDb` | dB | 0, 0 | assumed reductions on extractor and compressor respectively |

## 5. Outputs

**Findings.** Default six-source study: 20 findings (12 system checks, 6 capture screens, 2 with `advice: true`). Use `Finding` from `src/bench/lab/finding.ts`, including `sums` as label/value string pairs, `source`, `limits` and verified fixes. For zero allowed dust paths set `ok` and `margin` explicitly (zero paths → true, 1; otherwise false, 0); the generic ratio helper cannot pass 0 against 0. Unproved containment counts as a violation. Add a failing diagnostic for missing evidence, failed solver or an opposite-band excursion not covered by the seasonal extrema. Check both ends of 18–24 °C and 30–55 %RH everywhere in both seasons regardless of setpoint. Alarm and pause outside target (SC-007); 15–30 °C, 20–70 %RH and 8 K are outer limits, not normal operation.

**Plots** (two, attached to the cooling and the stratification findings through `Finding.plots`):
1. **Temperature vs height.** x = height above the floor (m), y = °C. Lines: "Summer, corridor", "Summer, rack", "Winter, corridor", "Winter, rack", from the engine's layer means. Marks: 18 °C, 24 °C (the 21 ± 3 band) with ΔT reported separately.
2. **Heat gain and loss vs outside temperature.** x = outside temperature 0–40 °C, y = kW. Lines: "Envelope", "Make-up air (75 % recovery)", "Internal heat (default)", "Internal heat (0.6–0.8 range)" and "Cooling needed while running". Marks at x = 0 and x = 40.

**Data for `make_files`** (written into the build folder as tables, CSV and markdown):
- **Air balance sheet**: every stream (make-up supply, HEPA electronics supply, general extract, each local exhaust, envelope leak) with m³/h, temperature °C, moisture g/kg, zone and pressure Pa. Must sum to zero within ±1 %.
- **Heat balance**: every term in kW at 0, 10, 20, 21, 30, 40 °C outside, and a winter idle / winter running / summer running column: internal by group, envelope, make-up air, cooling coil, room cooling units, heating coil, latent.
- **Hood schedule**: source, contaminant class, exhaust m³/h, hood face area A, distance x, capture velocity, needed velocity, pass/fail, fix.
- **Equipment schedule**: make-up unit flow and recovery, cooling kW (plus standby), heating kW, humidifier kg/h, supply dew point, compressor skid (L/min, bar, dew point, receiver L), roof solar kWp, silencer or enclosure if the noise check needs one.

## 6. How the sums work

### 6.1 Units and properties

Lengths m, area m², volume m³, flow m³/h (m³/s in the engine), power kW (W in the engine), temperature °C, temperature difference K, moisture g of water per kg of dry air, pressure Pa. Air: ρ = 1.2 kg/m³ at about 20 °C, c_p = 1.006 kJ/kg·K dry air, water vapour c_pv = 1.86 kJ/kg·K, latent heat of water h_fg = 2,450 kJ/kg, β = 1/294 K⁻¹. Per m³: 0.335 Wh/m³K ≈ 1.2 × 1,005 ÷ 3,600. Saturation pressure from Buck's equation (kPa): p_sat = 0.61121 exp[(18.678 − T/234.5)(T/(257.14 + T))], T in °C.

### 6.2 The equations

- **Envelope** (conduction through walls, roof and floor, steady): Q_env = U · A_env · (T_out − T_in), positive = gain. A_env = 2(LW + WH + LH).
- **Internal gain**: Q_int = Σ_groups P_g · f_g. No credit for heat that a hood pulls straight out (conservative, Section 9).
- **Make-up air heat load**, the sensible heat (heat that changes temperature only) to bring outdoor air to room temperature:
  Q_ma = ṁ_da · (c_p + w_out c_pv) · (T_afterHR − T_in), ṁ_da = Q_s · 1.2 ÷ 3,600 kg/s.
- **Recovery:** T_afterHR = T_out + η(T_in − T_out). For equal specific heats and extract at room temperature, achievable η ≤ Σ(eligible extract flow × stream effectiveness) / Q_s, capped at 1 and subject to supply-side limits. Check available/requested × 100 (100 if request zero). Run requested and safe cases separately; never bank an unproved recovery credit.
- **Cooling:** h(T,w) = 1.006 T + w(2501 + 1.86 T) kJ/kg dry air, w in kg/kg. Neglect liquid condensate enthalpy. For zero internal moisture:
  Q_net = Q_int + Q_env + ṁ_da [h(T_afterHR, w_out) − h(T_in, w_supply)]. Split the air term by cooling to T_in at w_out, then removing moisture at T_in.
  For a wet coil followed by reheat, Q_coil = ṁ_da [h(T_afterHR,w_out) − h(coilC,w_supply)], Q_room = Q_int + Q_env + ṁ_da [h(supplyC,w_supply) − h(T_in,w_supply)]. Compare installed duty with positive coil and room cooling duties added. With both positive this is Q_net + reheat. Check each stage separately too. Heat recovered for reheat can save electricity but does not remove cooling duty.
- **Moisture:** at 101.325 kPa, w = 0.62198 p_v/(101.325 − p_v); RH (%) = 100 p_v/p_sat(T). Summer w_supply = min(w_out, w_sat(coilC)); require supplyC ≥ coilC. Winter bypasses cooling. Add humidifier and process kg/h divided by (ρ Q_s) to get mixed room w. Use actual zone temperatures for RH. Nonzero process moisture requires a source and removal balance including vaporisation energy; do not certify it from the zero-source sum.
- **Air balance:** Q_general = n V. Supply minus local and general extracts equals net outward leakage. For each opening use signed flow = sign(ΔP) C_d A_L √(2 |ΔP| / ρ) × 3600. Balance each zone, not just the shell. A single equivalent outside leak gives a sizing screen only.
- **Capture velocity** (plain hood, ACGIH Industrial Ventilation): v = (Q_e ÷ 3,600) ÷ (10 x² + A), Q_e in m³/h. Capture velocity is the speed of air at the source; it must be enough to carry the dust or fume to the hood before it spreads.
- **Stack pressure:** ΔP_stack = ρ g H ΔT / T_abs = 0.41 Pa for 4 K over 2.55 m. Smaller than 5 Pa but still drives flow within open spaces.
- **Buoyancy:** with z upward, add +ρ g β (T − T_ref) vertically after subtracting hydrostatic pressure. Conserve mass by pressure correction.
- **Two-zone estimate** (hand check for the engine): lower zone gets supply `Q_s` at T_s and recirculation R at T_r; lower extract E_l; transfer F = Q_s + R − E_l upward; T_L = (Q_s T_s + R T_r)/(Q_s + R) + Q_L/(0.335e-3 · (Q_s + R)); T_U = T_L + Q_U/(0.335e-3 · F).
- **Noise** (reused from `book/turning.ts`): Lp at distance r for a source standing on the ground = L_w − 20 log₁₀ r − 8; sources added by `together`.
- **Compressed air receiver**: draw-down time at full flow = V · ΔP ÷ FAD; 100 L × 1 bar ÷ 400 L/min = 0.25 min.

### 6.3 Engine kernel `room_air`

New Rust module `engine/src/room.rs`, declared in `engine/src/lib.rs`, exposed in `engine/src/abi.rs` as `room_new` / `room_run` / `room_free` and wrapped as `Engine.room(problem)` in `src/bench/sim/engine.ts`, the same pattern as `warm_run` / `Engine.warm`. No outside crates. Known-answer tests in `engine/tests/room_air.rs`.

**What it solves.** A coarse, steady, buoyant, incompressible air-and-heat solver on the container geometry. Finite volumes on a Cartesian grid (default 24 × 6 × 8 = 1,152 cells, cell 0.50 × 0.37 × 0.32 m; halves the grid for a check), staggered velocities. Momentum with a fixed turbulent viscosity, incompressibility by a pressure-correction step, temperature by upwind advection plus eddy diffusion, heat through the envelope by U on boundary faces. Pseudo-time marching until the largest temperature change per 100 steps is under 0.01 K and the mass imbalance is under 1 %. Zone pressures come from the coupled opening balances, referenced to outside; flows follow pressure. A hood's capture velocity is **not** the grid's job (a 0.2 m hood is smaller than a cell): it is the hand formula in Section 6.2, done in TypeScript. Humidity is not in the kernel either.

**Inputs** (all SI; the TS wrapper builds this from the plan, `01-layout` and `02-power`):
- geometry: `nx, ny, nz, hx, hy, hz` (m), `U` (W/m²K), `outC` (°C); zone id per cell (corridor, left/right lower/upper, electronics/assembly);
- `heat[]`: watts per cell, from the module list (bay, side, tier, x range, group, diversified kW from 02 × heatShare);
- `supply[]`: diffusers (cell, flow m³/s, temperature °C): make-up air low in the corridor, HEPA supply in the electronics/assembly zone, recirculating cooling-unit supplies low in the corridor;
- `extract[]`: extracts (cell, flow m³/s, kind): ceiling general extract, upper-tier machine hoods, lower-tier hoods, cooling-unit returns at the upper level;
- `leak[]`: outside and internal openings, area and discharge coefficient, connected zones; block solid faces, resolve sub-grid partitions with explicit flow links;
- `rho, cp, mu, beta`, eddy viscosity and thermal diffusivity, iteration cap and capacity limits per conditioning stage. Report non-convergence, not the last iterate as a pass.

**Outputs** (flat f64 list): `T[]` per cell (°C); `u[], v[], w[]` per cell (m/s); `zoneT[]` and `zoneP[]` per zone (°C, Pa above outside); `layerT[]` (mean T of each height layer, for the temperature-vs-height plot); `topMinusBottom` (K); `flowIn[], flowOut[]` per zone (m³/s); `massError`, `heatError` (the closing errors).

**Wrapper.** Use the greatest absolute top-to-bottom difference across monitored stacks and seasons, not a signed average. Use zone extrema for temperatures and RH, solved pressure differences for cascade, and the complete directed opening and duct graph for R1–R4. If equipment cannot deliver the specified supply state, report unmet duty; an ideal-temperature run is diagnostic only, not a climate pass.

**Heat map.** Join `schedule.rows` to module ids and reconcile with `schedule.groups[].diversifiedKw` from 02. Distribute watts once per module, including shared loads once only. `heatShare` belongs to 03. Replace estimates with measured room gains when available (R-05).

### 6.4 Algorithm steps in `shopAir(plan, e)`

1. Read the plan: box, layout zones, module list, load schedule, ventilation settings. If any is missing, return a failing finding that names it (see T7); never pass silently.
2. Area and volume sums. Set every default unless the plan overrides it.
3. Air balance: exhaust total, general extract, leak at 5 Pa, excess, shop pressure.
4. Heat balance by hand: Q_int, Q_env at 0 °C and 40 °C, T_afterHR, make-up load with and without recovery, heating with and without recovery, summer cooling load (sensible + latent), winter running balance.
5. Humidity: supply moisture from `coilC` or from the humidifier; RH in summer and winter; water to remove or add.
6. Capture at each source: v from Q_e, A, x; compare with the class limit; compute two trials (raise flow, bring the hood closer).
7. Cascade and dust-path rules R1–R4 on the zone graph.
8. Run `room_air` for summer and winter running, also screen winter idle. Check required versus delivered supply and recirculation states and recompute R1–R4 and RH. Constrain coil outputs; missing stage data or an infeasible supply must block approval.
9. Advice checks: compressed air, noise, solar.
10. Build findings and fixes, the two plots, and the four data tables.

### 6.5 One fully worked example — the default 52-bay shop

**Box.** Floor 11.9 × 2.2 = 26.18 m². Volume 26.18 × 2.55 = 66.76 m³ (brief says ~65 m³). Envelope 2(11.9×2.2 + 2.2×2.55 + 11.9×2.55) = 2(26.18 + 5.61 + 30.35) = 124.27 m².

**Envelope.** Winter: 0.45 × 124.27 × 21 = **1,174 W = 1.17 kW** (loss). Summer: 0.45 × 124.27 × 19 = **1,063 W = 1.06 kW** (gain). The brief says "under 1 kW either way". The winter figure is 17 % over that. A U of 0.38 would give 1.0 kW; the gap is 170 W, and thermal bridging through the steel frame is not counted, so it is a value to confirm.

**Ventilation.** General extract: 8 × 66.76 = **534 m³/h** (brief's 520 is 8 × 65). Local exhaust: 1,200 + 1,100 + 1,000 + 800 + 200 + 200 = **4,500 m³/h** ✓. Leak at 5 Pa: 0.65 × 0.012 × √(2 × 5 ÷ 1.2) × 3600 = **81.1 m³/h**. Minimum supply = 4,500 + 534 + 81 = 5,115 m³/h. Default supply 5,200 m³/h → excess **165.9 m³/h** (`shop-air.makeup-air`: 165.9 against 81.1, margin 2.05). The leak then sets the base pressure: ΔP = (1.2/2) × [165.9 ÷ 3600 ÷ (0.65 × 0.012)]² = **21.0 Pa**. This is a single shell with no relief. It cannot establish the three zone pressures. Check door force (63 N on 3 m²), leakage and controlled relief. Count HEPA supply within 5,200, never on top.

**Internal gain.** f = 0.7 for cut, additive, form, composite, inspect; 0.8 for electronics and assembly; 1.0 for lighting:
0.7×8 + 0.7×4 + 0.7×6 + 0.7×5 + 0.8×4 + 0.8×8 + 0.7×1.5 + 1.0×1.5 = 5.6 + 2.8 + 4.2 + 3.5 + 3.2 +6.4 + 1.05 + 1.5 = **28.25 kW**. Keeping lighting fixed gives 36.5 × (0.6–0.8) + 1.5 = **23.4–30.7 kW**. The all-site screen in 02 (47 × 0.6–0.8 = 28.2–37.6 kW) includes outdoor compressor and HVAC electricity. Do not add it here. Confirm exported heat, fan and duct gains; without a heat sink, even the full 38 kW could end up indoors.

**Winter, 0 °C, shop idle.** T_afterHR = 0 + 0.75 × 21 = 15.75 °C. ṁ_da = 5,200 × 1.2 ÷ 3,600 = 1.733 kg/s; c_p = 1.006 + 0.00302 × 1.86 = 1.012 kJ/kg·K. Heating = 1.733 × 1.012 × (21 − 15.75) = **9.21 kW** (with 0.335: 0.335 × 5,200 × 5.25 ÷ 1000 = 9.15 kW). Without recovery: 1.733 × 1.012 × 21 = **36.8 kW**. The brief's "30 kW → 7.5 kW" is 4,500 m³/h at 21 K (0.335 × 4,500 × 21 = 31.7 kW, 7.9 kW with 75 % recovery); the box's supply of 5,200 m³/h is 16 % more (9.21 against 7.91 kW). At full air flow idle, the heater must also cover 1.174 kW envelope loss: **10.38 kW**, margin 10/10.38 = 0.963, fails. Without recovery: **38.00 kW**. Humidification is separate.

**Winter running.** 28.25 − 1.17 − 9.21 = **17.87 kW** to remove. Full bypass would instead require 9.75 kW heating. Modulate recovery (about 26.5 % balances sensible heat), subject to supply temperature and moisture constraints.

**Summer, 40 °C.** T_afterHR = 21 + 0.25 × 19 = 25.75 °C. Outdoor moisture 12 g/kg; coil at 12 °C leaves 8.73 g/kg. h(25.75, 0.012) = 56.49 kJ/kg; h(21, 0.00873) = 43.30 kJ/kg; Δh = 13.19 kJ/kg.
Q_net = 28.25 + 1.06 + 1.733 × 13.19 = **52.18 kW**. Sensible = 28.25 + 1.06 + 1.733 × 1.02832 × 4.75 = **37.78 kW**. Water removal = 6,240 × (0.012 − 0.00872944) = **20.41 kg/h**. The water vapour term at 21 °C is 20.41 × (2501 + 1.86 × 21) / 3600 = **14.40 kW**.

Cooling the intake to 12 °C takes **38.81 kW**. Reheating it to 17 °C takes **8.86 kW**. Room units must remove another **22.23 kW**. Gross simultaneous cooling = 38.81 + 22.23 = **61.04 kW** (also 52.18 + 8.86), margin 30/61.04 = **0.492**, fails. Do not count standby against normal duty. With no recovery the net/gross pair is **77.58/86.44 kW**.

**Recovery gate.** Even if all 534 m³/h general extract is eligible, a 75 % unit on it gives only 0.75 × 534 / 5,200 = **7.70 %** whole-supply recovery. That gives **74.97/83.83 kW** net/gross cooling and **35.16 kW** winter idle heating. Confirm independent, contamination-safe recovery paths or size for zero credit. The 75 % whole-supply example is a sensitivity test, not the safe selection.

**Humidity.** Summer: 8.73 g/kg at 21 °C → p_v = 1.40 kPa ÷ p_sat(21) = 2.487 → **56.4 %** (fails 55 % by 1.4 points). At 23 °C the same air is 49.9 %; at coil 11.5 °C it is 54.6 %. Winter: w_out = 3.02 g/kg → p_v = 0.489 kPa → **19.7 %** (fails 30 %). To reach 30 % needs 4.61 g/kg: (4.61 − 3.02) × 6,240 kg/h = **9.97 kg/h** of water; 10 kg/h gives 30.0 %, 11 kg/h gives 31.1 %. These are mixed-air values only. At colder locations RH rises. Evaporating 10 kg/h takes about 6.8 kW at 2,450 kJ/kg; account for steam input or evaporative cooling and compensating heat.

**Capture** (v = Q÷3600 ÷ (10x² + A)):

| Source | Q m³/h | A m² | x m | v m/s | Needs | Result | Trials only |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Router, wood dust | 1,200 | 0.05 | 0.20 | 0.74 | 1.0 | fails (0.74 of need) | Q_e 1,620 m³/h → 1.00, or x 0.12 → 1.72 |
| Mill, aluminium dust | 1,100 | 0.04 | 0.15 | 1.15 | 1.0 | passes (1.15) | — |
| Welder, fume | 1,000 | 0.02 | 0.10 | 2.31 | 0.5 | passes (4.63) | — |
| Resin station, vapour | 800 | 0.08 | 0.25 | 0.32 | 0.5 | fails (0.63 of need) | Q_e 1,270 m³/h → 0.50, or x 0.15 → 0.73 |
| Solder bench 1 | 200 | 0.005 | 0.05 | 1.85 | 0.5 | passes (3.70) | — |
| Solder bench 2 | 200 | 0.005 | 0.05 | 1.85 | 0.5 | passes (3.70) | — |

**Stratification (two-zone hand check, ideal mixed layers, no wall gain or cross-mixing).** Heat split 55 % lower (15.54 kW) and 45 % upper (12.71 kW). Supply 5,200 m³/h at 17 °C low in corridor; recirculation 12,000 m³/h low in corridor, returned from the upper level; lower exhaust 2,250 m³/h; transfer up F = 5,200 + 12,000 − 2,250 = 14,950 m³/h. Capacity 0.335e-3 × 17,200 = 5.762 kW/K below; 0.335e-3 × 14,950 = 5.008 kW/K above. With the recirculation supply at 17.05 °C the two zones sit at **19.7 °C (lower) and 22.3 °C (upper), ΔT = 2.54 K** (mean 21 °C, margin 4 ÷ 2.5378 ≈ 1.58). **Without recirculation** the same sum gives 25.9 °C and 38.8 °C, ΔT = 12.9 K, mean 32.4 °C — the make-up air alone cannot cool the shop (to hold 21 °C it would need to be supplied at about 4.8 °C for a single mixed room). This is a heat-only diagnostic, not permission to return contaminated air. Confirm clean return capacity and rerun with actual walls, partitions, equipment and installed limits.

**Heat sweep 0–40 °C** (default, recovery 0.75, sensible; envelope slope 0.0559 kW/K, make-up slope 0.4355 kW/K, together 0.4914 kW/K):

| Outside °C | Envelope kW | Make-up air kW | Internal kW | Net cooling kW |
| --- | --- | --- | --- | --- |
| 0 | −1.17 | −9.15 | 28.25 | 17.93 |
| 10 | −0.62 | −4.79 | 28.25 | 22.84 |
| 20 | −0.06 | −0.44 | 28.25 | 27.76 |
| 21 | 0.00 | 0.00 | 28.25 | 28.25 |
| 30 | +0.50 | +3.92 | 28.25 | 32.67 |
| 40 | +1.06 | +8.27 | 28.25 | 37.59 |

**Brief check.** The sweep uses 0.335 Wh/m³K for dry air only. Use the moist-air calculation above for selection. At a cooling COP of 3 the 52.18 kW net load corresponds to 17.39 kW electric, but **61.04 kW gross needs 20.35 kW electric** before auxiliary fans and any purchased reheat. With zero credit this rises to **28.81 kW electric**. Send these alternatives and winter loads to 02 to replace, not add to, the brief’s 10 connected / 5 diversified HVAC allowance. Recheck service, starts, protection and simultaneous loads. Doc 06 prices the inadequate baseline, not these upgrades.

**Compressed air.** Receiver 100 L, 1 bar working band, 400 L/min: 100 × 1 ÷ 400 = **0.25 min = 15 s** of buffer at full draw (and 15 s at zero draw to pump back from 7 to 8 bar). Free air 400 L/min × 480 min = 192 m³ in an 8 h run. If the 4 kW compressor sat inside it would add about 3.6 kW to the cooling load; on the skid it adds none. Assume 1 bar ambient, isothermal draw and no line losses for this buffer only. At continuous demand equal to delivery there is no refill margin. For advice use pressure at the tool after losses (allow 1 bar provisionally); include a dry-air score of 100 if verified dry and 0 otherwise. Check dew point against the coldest pipe, especially outdoors at 0 °C.

**Noise.** Sound powers 85 (extractor) + 80 (compressor) + 65 + 65 (condensers) = 86.3 dB(A) together. At 3 m on hard ground: 86.3 − 20 log₁₀ 3 − 8 = **68.7 dB(A)** (advice; over 60, under 70). To reach 60 dB(A) at 3 m the total sound power must be ≤ 77.5 dB(A). A −15 dB silencer on the extractor alone gives 63.1; enclosures on extractor and compressor give 55.4 dB(A).

**Solar.** 24 m² × 0.20 = **4.80 kWp** ≥ 4 kWp ✓. At 1,042 kWh/kWp/yr: 5,000 kWh/yr. One 8 h run at 30 kW uses 240 kWh, so a year of solar is about 21 run-days; the night run is grid-fed. Recovery on the roof is not a supply.

### 6.6 Accuracy, units and what is only first-order

- No warm-up, cool-down, door-opening or frost allowance. Test capacity and recovery under actual site conditions.
- Grid and mixing accuracy unknown until compared with measured vertical profiles and refined meshes.
- No exchange of moisture through heat recovery. Check freeze protection and any cross-leakage.
- Constant density for sizing and incompressible flow; temperature affects buoyancy. Verify mass flows at actual conditions.
- The capture velocity is a free-field plain-hood formula. No cross-draughts, no arm geometry, no hood flange.
- The dry-air sweep is a shortcut, not the moist-air equipment selection.
- Pressure requires measured transfer and outside leakage areas and actual flow splits.

## 7. Fixes the Bench can suggest

These are trials, not approved fixes. Only emit numeric or string `change` records for editable, in-range changes after recalculating coupled constraints. Layout changes and unverified equipment are engineering actions. Thermal values here assume the conditional 75 % whole-supply case unless stated.

| Finding | Fix | Change | Result and margin |
| --- | --- | --- | --- |
| Summer cooling | Test larger plant | `coolingKw`: 30 → 65 | 65 / 61.04 = 1.06; does not resolve humidity or prove recovery |
| Summer cooling | Test higher recovery if evidenced | `recovery`: 0.75 → 0.80 | 59.34 kW gross; winter heating 8.54 kW |
| Summer cooling | Reduce actual module duty via 02 and 04 | 2 kW less assembly | 1.6 kW less room heat, subject to throughput |
| Summer humidity | Test a warmer setpoint within fixed limits | `inC`: 21 → 23 | mixed 49.9 %, gross 60.06 kW; check hottest zone |
| Summer humidity | Colder coil | `coilC`: 12 → 11.5 or 11 | mixed 54.6 or 52.8 %; gross 63.18 or 65.29 kW |
| Relative humidity in winter | Add a humidifier to the make-up unit | `humidifyKgH`: 0 → 11 | 31.1 %, margin 1.04 (10 kg/h gives 30.03 %) |
| Winter heating | Larger heater | `heatingKw`: 10 → 12 | 12 / 10.38 = 1.16, before humidification or start-up |
| Make-up air | Track proven exhaust and relieve excess | size from actual flows | verify all pressures, fan power and thermal loads |
| Router | Move hood closer | `hoodDist.router`: 0.20 → 0.12 | 1.72 m/s; recheck collision and containment |
| Resin station | Move hood closer | `hoodDist.composite`: 0.25 → 0.15 | 0.73 m/s (1.46); verify by sampling |
| Top-to-bottom temperature difference | Move a hot module to the lower tier | 3 kW upper → lower | ΔT 2.54 → 1.94 K, margin 2.06 |
| Top-to-bottom temperature difference | More low-level recirculation | `recircFlow`: 12,000 → 16,000 | re-run the engine; ΔT falls about 20 % |
| Pressure cascade | Balance branch flows and seal partitions | engineering review | rerun pressure network, then measure |
| Dust path | Install and prove dedicated HEPA supply | engineering review | addresses R3 only |
| Noise at 3 m | Silencer on the extractor, enclosure on the skid | `silencerDb`: 15, `skidEnclosureDb`: 15 | 55.4 dB(A), margin 60 ÷ 55.4 = 1.08 |

The higher hood flows in §6.5 are counterfactuals: the dust pair would reach 2,720 and resin 1,270 m³/h, outside §4.3. Together they raise local exhaust to 5,390 and minimum supply to about 6,005 m³/h. Do not offer them as stand-alone fixes. At baseline, below 5,115 misses the 5 Pa screen; below 5,034 reverses net leakage.

## 8. Where it plugs in

- **Lab file**: `src/bench/lab/shop/air.ts`. Exports `shopAir(plan: ShopPlan, e: Engine, opts?: { grid?: [number, number, number]; season?: "winter" | "summer" }): { findings: Finding[]; plots: NonNullable<Finding["plots"]>; files: ShopAirFiles }`. Type `ShopPlan` lives in `src/bench/shop/` (written by the shop plan owner; this module reads only: box, zones, modules, load schedule, ventilation and skid fields). Light helpers exported for tests: `heatBalance()`, `airBalance()`, `captureAt()`, `saturationW()`, `humidityAt()`. Omit `season` for both. A single-season result cannot clear year-round operation.
- **Engine**: `engine/src/room.rs` (`room_air`), `engine/src/abi.rs` (`room_new`, `room_run`, `room_free`), `src/bench/sim/engine.ts` (`Engine.room`), built with `sh scripts/build-engine.sh`; `engine/tests/room_air.rs` holds the known answers.
- **Study registry**: `shopStudies(plan)` and `shopStudy(plan, e, id, args)` in `src/bench/shop/studies.ts` via `isShop`, per 07. Register `shop-air`, group `heat`, name “Air and heat”, `takes: 0.3`. Leave machine dispatch separate.
- **Tools** (`src/bench/studio/tools.ts`): no new tool name needed. `study_design` with the shop design runs `shop-air` and returns findings plus the two plots. `change_design` accepts the knobs in Section 4 (`coolingKw`, `recovery`, `makeupAir`, `inC`, `coilC`, `humidifyKgH`, `exhaust.<src>`, `hoodDist.<src>`, `recircFlow`, `stepCorridorElec`, `compressorLpm`, `receiverL`, `silencerDb` …). `read_design` lists them with their allowed ranges. `find_fixes` reads the `fixes[].change` records. `make_files` writes the four tables of Section 5. `work_out` is not called: no book sum is asked for by name.
- **Screen**: the study card under the `heat` group shows the 20 findings; the shop view gets an **Air and heat** panel: heat-balance table, air-balance table, the temperature-vs-height plot beside a scaled container cross-section (two racks, corridor, supply arrows low, extract arrows at ceiling and upper tier), the hood map over the bays coloured by capture margin, and the heat sweep plot. The existing `Plot` / `Finding.plots` renderer and the `Sheet` slice view are reused.

## 9. Limits and assumptions

**Not covered.**
- Duct sizing, fan curves and filter pressure drop: the mechanical layout hands `fanFlow` and `pipeFlow` the duct and filter; this study says only the flow each hood needs. A first-order fan power for the make-up unit at about 1 kPa total is 1.44 m³/s × 1,000 Pa ÷ 0.7 = 2.1 kW, to confirm.
- Fire, smoke detection, suppression, explosion relief and the explosion rating of the dust collectors (R-06): `05-safety-case.md`.
- Time-dependent effects: warm-up, door opening, a fault that stops extraction. An extraction failure (T7) fails the capture findings; a full transient needs the engine run with time steps, not this study.
- Outdoor wind pressure on the doors, stack effect of the door opening, and the 3D path of dust between racks. Section views only.
- Thermal bridging of the steel frame and roof solar gain: a roof skin at 60 °C on a 40 °C day would add 0.45 × 26.18 × (60 − 40) = 0.24 kW; not in the default load.
- Latent detail: no transient moisture, no sorption by wood or resin, no fog or condensation on cold surfaces.
- Dehumidifier type and its own power; whether the make-up unit's cooling coil can be shared with the room cooling units.
- Noise inside the container during a run (nobody is inside), and whether the 60 dBA at 3 m applies at the boundary (R-03).

**Needs a qualified HVAC/process engineer, a smoke test or a real measurement.**
- Whether any general extract is clean enough for recovery. Keep incompatible dust and fume systems separate. Require specialist approval for indirect recovery; no dirty recirculation or shared collector. Verify performance under fouling, frost and filter loading.
- For NEED-016 require no visible escape in smoke tests and sampled exposures below applicable limits, with robot motion and simultaneous sources. Enclose high-energy dust sources; simple hood velocities cannot prove capture. Map every actual source including carbon, printing and reflow; add checks beyond the six illustrative branches. Confirm wood, aluminium and carbon isolation, explosion protection, noise at 3 m from the container and fault interlocks with 05. Log temperature and RH in summer and winter for 72 h each at three heights per critical location (014/015/028).
- Design outdoor moisture content, airtightness (leak area, by pressure test), actual heat share of each module (R-05), actual cooling-unit capacity and energy efficiency ratio.
- Hood distances, hood areas, diffuser and extract positions after the layout fixes the bays (T5/T6 numbers depend on them).
- Noise: sound power labels from the chosen extractor, compressor and condensers.
- Confirm with a structural/fire engineer: pressure the doors must hold (21 Pa default = 63 N on a 3 m² leaf), and pressure stabilisers if the excess supply is not wanted as pressure.

**Assumptions and sources.**
- Brief 4.1 (box), 4.3 (load table, solar), 4.4 (ventilation numbers, U, 21 ± 3 °C, 30–55 %RH, 4 K, 4,500 m³/h) and the needs table (limits).
- Air properties and the psychrometric relations: standard moist-air relations (listed in Section 6.1); saturation from Buck's equation.
- Plain hood relation: ACGIH Industrial Ventilation. Velocity thresholds here are assumptions, not verified contaminant limits.
- Heat share 0.6–0.8 from brief 4.4. The per-group defaults (0.7 / 0.8 / 1.0) are a first-order choice.
- "Dry" compressed air = pressure dew point +3 °C (standard refrigerant dryer, to confirm).
- Standards named, for the engineer to apply without this document quoting them: HSE EH40 (WELs), ACGIH Industrial Ventilation, NFPA 652/654 (dust; R-04), IEC 60079-10-2 (hazardous-area classification for dust — not designed here, handed to safety), ASHRAE Handbook — Fundamentals (psychrometrics, infiltration), HSE HSG258 (LEV design and commissioning). No clause numbers are quoted.
- Every default marked **to confirm** is a value the brief did not give.

## 10. Test cases T1–T8 — `tests/shopAir.test.ts`

Proposed tests, not executed results. Use the existing machine test engine loader for T5, T6 and T8. T1–T4 and T7 can exercise arithmetic and validation separately. Unless stated, compare calculated numbers within 1 %, but apply pass/fail limits before rounding. T1–T3 use the requested recovery explicitly, not an inferred available value.

**T1 — Box and winter idle.** At 11.9 × 2.2 × 2.55 m expect 66.759 m³ and 124.27 m². At U = 0.45, 0/21 °C, 80 % outdoor RH, 5,200 m³/h and η = 0.75 expect 1,174 W loss, 15.75 °C after recovery and 9.21 kW make-up heating. `shop-air.winter-heating` = 10.38 kW against 10, fails (0.963). Without recovery: 36.82 + 1.17 ≈ 38.00 kW.

**T2 — Summer cooling and water.** At 40/21 °C, 12 g/kg outside, 12 °C coil and 17 °C supply with η = 0.75 expect 28.25 kW internal (23.4–30.7 sensitivity), 1.06 envelope, 25.75 °C after recovery. Net 37.78 + 14.40 = 52.18 kW. Check 20.41 kg/h condensate and 56.39 %RH at 21 °C (fails). `shop-air.cooling-capacity` = 38.81 + 22.23 = 61.04 kW against 30, fails (0.492). Show at least eight sum lines. With only 534 m³/h eligible at 75 %, recovery finding ≈ 10.27 % of request, fails; gross 83.83 kW.

**T3 — Winter moisture.** Use T1 with unrounded w = 3.01607 g/kg. At 0, 10 and 11 kg/h expect 19.66, 30.029 and 31.063 %RH respectively at 21 °C (±0.01 percentage point). Required water 9.97 kg/h. Test the 11 kg/h trial with its energy debit. At recovery 0.80/0.85 expect make-up heating 7.36/5.52 kW and total 8.54/6.70 kW.

**T4 — Air balance and capture at every source.** *Given* default exhausts (1,200; 1,100; 1,000; 800; 200; 200), general 8 ACH, leak area 0.012 m², supply 5,200. *Expect*: exhaust 4,500; general 534; leak at 5 Pa 81.1; excess 165.9; base pressure 21.0 Pa; no cascade inferred; `shop-air.makeup-air` margin 2.05; `shop-air.general-ventilation` value 8.0 ACH, ok; capture router 0.74 m/s fail (margin 0.74), mill 1.15 pass (1.15), welder 2.31 pass (4.63), resin 0.32 fail (0.63), solder 1.85 pass (3.70); out-of-range flow trials give router 1,620 → 1.00 and resin 1,270 → 0.50; reject these as stand-alone fixes. At 0.12 and 0.15 m instead, expect 1.72 and 0.73 m/s. Flag loss of containment independently of speed.

**T5 — Two-layer benchmark.** Use §6.5 with insulated walls, fixed return supply, prescribed flows and perfectly mixed layers. Upper exits are 2,250 local + 534 ceiling + 166 leakage + R. For R = 12,000 and 0 the analytic reference pairs are (19.73, 22.27) and (25.92, 38.78) °C. Expect ΔT 2.54 K (margin 1.58) and 12.86 K (0.31). Test these against a forced mixed-layer fixture, not as exact answers for free buoyant jets. In the 24 × 6 × 8 spatial run report deviation; require mass closure within 1 %, energy within 2 %, no invented heat sink, and 0.41 Pa stack pressure at 4 K over 2.55 m as a separate unit check.

**T6 — Shared 52-bay plan.** Join 01/02 through `src/bench/shop/reference.ts`. With the brief’s group loads, reproduce T1–T4 as conditional screens. Winter running surplus 17.87 kW with recovery. Without approved recovery, expect 86.44 kW gross summer and 38.00 kW winter idle required; both fail, as does recovery. Four of six illustrative hood velocities clear the screen. Check 20 base findings with `how`, `source`, ≥3 sum pairs, failures first. Report actual seasonal zone extrema, RH, maximum absolute ΔT and pressure steps against §3; never demand a climate pass from undersized equipment. Require T5 closure per solve. Missing partitions, links or supply splits must instead give explicit failed diagnostics. In a separate sealed test network with verified HEPA, no dirty paths and solved clean/corridor/dirty pressures +10/+5/0 Pa, expect cascade 5 Pa and dust-path 0 passing. Opening a bypass must fail.

**T7 — Failure cases that fail loudly and never pass silently.**
- (a) Missing schedule, group share, recovery evidence or non-converged engine: fail the affected check or diagnostic by name. Do not replace missing evidence with a passing default.
- (b) Exhaust greater than make-up: `makeupAir` 4,800 < 5,115 → `makeup-air` value −234 m³/h, ok false, says the shop would run below outside pressure and pull dust in through the cracks.
- (c) Extraction failed: fan running false (exhaust 0) → every capture finding value 0, ok false; the cooling and RH findings still computed; study says the run must pause.
- (d) Dust path: a carbon-cutting module moved into the electronics zone, or a cascade step set negative (dust above corridor, or electronics below corridor), or `hepaZone` false → `shop-air.dust-path` ≥ 1, ok false, names the rule broken (R1, R2 or R3).
- (e) Conditional T2: 30 kW fails; 63 kW passes the capacity screen (1.032). At 45 °C and the same moisture, 63.55 kW gross is needed, so 63 fails. Compare before rounding.
- (f) Receiver too small: `receiverL` 50 → `compressed-air` value 50 %, ok false (advice), says 15 → 7.5 s of buffer at full draw.
*Proves*: bad inputs give a fail, not a pass.

**T8 — Performance budget.** *Given* the default grid 24 × 6 × 8 = 1,152 cells and the two seasonal solves. *Expect*: one `room_air` solve ≤ 100 ms in wasm on the build laptop and ≤ 40 ms native; both solves plus all arithmetic in `shopAir` ≤ 0.3 s (the registry `takes`); halving the cell size (48 × 12 × 16) changes top-to-bottom ΔT by < 10 % and takes ≤ 1 s; the 0–40 °C sweep (41 points) ≤ 5 ms because it is arithmetic only. Record machine, build and timings; these are unverified budgets. Fail on non-convergence. Use the nonzero T5 gradient for refinement; compare matched physical heights. `engine/tests/room_air.rs` holds the known answers: uniform temperature with no heat and supply at room temperature (to 1e-6); single well-mixed adiabatic outlet T = T_s + Q ÷ (ṁ c_p) to 2 %; hydrostatic stack 0.41 Pa to 2 %; mirrored geometry gives a mirrored field; halving cell spacing changes ΔT by < 10 %.

## 11. Open questions and what the brief must settle first

1. **Where the heat recovery takes its heat from** (clean general extract 534 m³/h, or dust-laden exhaust 4,500 m³/h through a plate, run-around or double-wall exchanger). This decides whether 75 % is real. Needs an HVAC engineer and BL-02 (skid allowed?).
2. **Design outdoor moisture content** for summer and winter. The brief gives 0–40 °C only. The 14.4 kW vapour load and the 10 kg/h humidifier both hang on it.
3. **Electronics and assembly boundaries**: locate both sealed partitions and dedicated HEPA supplies in the layout. Prove airflow and return paths during transfers.
4. **Cooling and power.** Obtain separate rated duties and electric inputs for cooling, fans, heat, reheat, standby and drying at the site extremes. Reclose 02 and 06 before selecting plant.
5. **Compressor and collectors on an outdoor skid (BL-02)**: keeps 4 kW of compressor heat and the noise outside; the noise figures here assume labels that quotes must confirm.
6. **Hood positions and source-to-hood distances** for the router, mill, welder, resin and solder stations, from module design — the router and resin station fail capture at the placed distances assumed here.
7. **Heat share per module** (R-05): the 0.6–0.8 rule and the 0.7 / 0.8 / 1.0 defaults are first-order; per-module watts would replace the rule.
8. **Heating coil size** (10 kW default) and whether the make-up unit must heat during a fault or only at start-up: in a running shop the machines already overheat the space in winter.
9. **Airtightness and pressure.** The default 21 Pa assumes the 1 mm leak area and the 5,200 m³/h supply; a door leaf feels 63 N. If the shop should sit at 5–10 Pa, the excess supply must drop or be relieved.
10. **Indoor humidity sources** (resin, flux, stock) are taken as zero; if they are more than about 2 kg/h the summer dehumidification need rises by that amount.
