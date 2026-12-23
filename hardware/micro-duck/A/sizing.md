# SIZ — Engineering calculations

Project: micro-duck (MD-01) — Option A 14-powered-DOF QDD stair-walking family duck
Document ID: MDUCK-SIZ-A-001
Revision: A
Issue date: 2026-12-20
Prepared by: robot-sizing worker (n8n Loop subagent) for coordinator review
Issue status: DRAFT

## 1. Basis and references

**Sources (all local, revision A, read 2026-12-20):**

- **B1** — [brief.md](brief.md), MDUCK-CON-A-001 Rev A issue 2 (CON rev A issue 2), 2026-12-20: Option A geometry and mass, §7.1 stair geometry, §7.2 stair energy/torque, §7.3 mass budget, §7.4 jump benchmark, §7.5 one-hour energy, §7.6 character layer, §7.7 emotion vocabulary, EXP-01..EXP-05 planned and NOT RUN.
- **B2** — [requirements.csv](requirements.csv), working copy Rev A, 2026-12-20, REQ-001..REQ-063; used REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-010, REQ-011, REQ-019, REQ-020, REQ-021, REQ-024, REQ-026, REQ-028, REQ-029, REQ-030, REQ-031, REQ-032, REQ-033, REQ-034, REQ-035, REQ-038, REQ-041, REQ-049, REQ-062, REQ-063.
- **B3** — [architecture.md](architecture.md), MDUCK-ARC-A-001 Rev A, 2026-12-20: subsystem allocations, mass 6.48 kg, 24 V average 5.1 A and peak 21.2 A, bus window 18.0–25.2 V, rail limits, state S0..S9, OPEN-01..OPEN-15.
- **B4** — [interfaces.csv](interfaces.csv): I-01..I-33 and joint frames J1..J10; 14 powered DOF plus passive ankle roll, pin/bus allocations.
- **B5** — [hazards.csv](hazards.csv): HAZ-001..HAZ-029 and planned TEST-001..TEST-029 (not executed).
- **B6** — [progress.csv](progress.csv) and [invocations.jsonl](invocations.jsonl): route initialised 2026-12-20; robot-concept REVIEW, robot-requirements DRAFT, robot-standards BLOCKED, robot-architecture REVIEW; no acceptance recorded.
- **B7** — Figures: [figures/stair-geometry-check.svg](figures/stair-geometry-check.svg), [figures/architecture-block-diagram.svg](figures/architecture-block-diagram.svg), [figures/concept-A-qdd-duck.svg](figures/concept-A-qdd-duck.svg), [figures/character-emotion-sheet.svg](figures/character-emotion-sheet.svg).
- **B8** — Process guidance only: .agents/skills/robot-sizing/SKILL.md, .agents/skills/robot-process/SKILL.md, references.md (NIST SP 811 unit style, NASA Systems Engineering Handbook verification language); no standards conformity is claimed.
- **B9** — This phase's reproducible evidence: [sizing/calc_sizing.py](sizing/calc_sizing.py), [sizing/results.json](sizing/results.json), [sizing/results.csv](sizing/results.csv), [sizing/boundary-load-case-sketch.svg](sizing/boundary-load-case-sketch.svg).

**Assumptions (ASM-S; estimates, not measurements and not vendor data):**

| ID | Assumption | Basis / sensitivity |
|---|---|---|
| ASM-S01 | Mass cases: working 6.50 kg, upper 6.67 kg, ceiling 7.50 kg, architecture allocation 6.48 kg; payload 0 kg | REQ-010, brief §7.3, architecture §5; all torques scale linearly with mass |
| ASM-S02 | Stair 180 mm rise × 280 mm going, nosing radius ≤15 mm, 10° tiptoe allowance | REQ-005/008, ASM-01; EXP-02 survey NOT RUN |
| ASM-S03 | Single-leg stair push load share f = 0.7, hip/knee lever ℓ = 0.14 m, ankle lever 0.05–0.08 m, dynamic factor 1.5–2.0 | Brief §7.2, REQ-030/031; no gait measurement |
| ASM-S04 | RMS duty profiles: stair step 4 s with 25% at quasi-static push and 7.5% at 2.0× dynamic peak; mixed hour = 50 min walk + 10 min idle, walk cycle 60% at 0.40×, 30% at 0.64×, 10% at 1.50× static push; neck 20% animated at 0.30 Nm and 80% holding; tail 10% active at 0.05 Nm and 90% holding; hip yaw 10% turning duty | Assumed duty; no telemetry exists. Sensitivity in §5: 15% dynamic share raises working mixed-hour RMS from 3.85 to 5.17 Nm |
| ASM-S05 | COM height h = 0.243 m, from brief mass allocation with assumed item heights (battery 0.27 m, hip QDD 0.305 m, knee 0.172 m, ankle 0.06 m, leg structure 0.17 m, feet 0.02 m, torso 0.33 m, head 0.42 m, electronics 0.20–0.42 m, neck 0.35 m) | Allocation estimate, not CAD; sensitivity 0.20–0.28 m |
| ASM-S06 | Foot friction μ = 0.60, effective turn friction radius 0.045 m, yaw radius of gyration 0.09 m, stop decel 1.0 m/s², reaction travel at 0.3 m/s for 200 ms = 0.06 m | Assumed; friction test on wood/carpet pending TEST-005/006 |
| ASM-S07 | Leg moving mass 1.905 kg/leg (structure/feet half 0.705 + actuators half 1.20), leg length 0.28 m, swing abduction 25° in 0.3 s; head 0.40 kg (adverse 0.48 kg, +20%), COM radius 30 mm, roll inertia 0.0006 kg·m², 20° in 0.2 s, friction 0.02 Nm | Brief §7.6, REQ-019; estimates |
| ASM-S08 | Tail moving mass 0.02 kg, length 0.10–0.12 m (nominal calculation 0.11 m), rod inertia bound (mL²/3) and tip-concentrated bound (mL²), spring/damper 0.02–0.03 Nm | REQ-021; estimates |
| ASM-S09 | Electrical: 6S 90–100 Wh pack, 22.2 V nominal, 4.0–4.5 Ah; voltage window 19.8–25.2 V (3.3–4.2 V/cell) used as sizing basis; architecture 18.0 V floor tested as adverse; pack-side efficiency 0.75–0.85 from brief §7.5; DC-DC rail efficiency 0.90 assumed for 12 V, 5 V and 6–8 V rails; inrush example uses assumed 1.2 mF bus capacitance and 50 mΩ wiring/pack resistance | Task sizing basis, REQ-034/035, architecture §2/§5; converter and inrush values are placeholders |
| ASM-S10 | All candidate actuator classes (Q1, Q2, Q3, S1, S2) are requirement-level placeholder classes, not vendor ratings; no vendor datasheet or continuous torque/speed curve was available; component selection is WITHHELD | Robot-sizing evidence check; missing curves are unknowns, not passes |
| ASM-S11 | Recompute of neck roll uses I = 0.0006 kg·m², bang-bang 20° in 0.2 s and 0.02 Nm friction; servo rotor inertia reflected through an unknown gear ratio is excluded | Brief §7.6 gives 0.07 Nm; discrepancy reported in §3.8 |
| ASM-S12 | Digital-only phase: no build, purchase, powering, charging or physical test; EXP-01..EXP-05 and TEST-001..TEST-029 are NOT RUN | REQ-063 |

## 2. Basis and load cases

![Sizing boundary and load-case sketch](sizing/boundary-load-case-sketch.svg)

*Figure SIZ-1 — MDUCK-SIZ-A-001 Rev A, schematic only (not to scale): left, stair free body, 120×80 mm support patch, COM, margins and geometry closure; right, power/energy boundary from 6S pack to 24 V, 12 V, 5 V and 6–8 V rails. Assumptions are labelled on the sketch and in §1.*

**Coordinate and joint convention:** robot frame +X forward, +Y left, +Z up, origin at pelvis centre as in architecture.md; J1 hip yaw, J2 hip roll, J3 hip pitch, J4 knee pitch, J5 ankle pitch, J6 passive ankle roll, J7 neck pan, J8 neck tilt, J9 neck roll, J10 tail wag (interfaces.csv). Powered axes = 10 leg (J1..J5 left and right) + 3 neck + 1 tail = 14; J6 is passive elastomer/spring, 0 powered DOF (REQ-002/003). Left/right pitch axes are mirrored per architecture D-08.

**Duty and simultaneous extremes:** one-hour mixed use at 0.1–0.3 m/s on wood, tile and low-pile carpet (REQ-026), 1 h untethered with character animation (REQ-034), stair sorties of ≥3 steps at 2–4 s/step = 6–12 s per 3 steps (REQ-008), celebratory bounces 5–10 mm at ≤1.5 Hz flat floor only (REQ-024), Jetson 7–25 W with 15 W nominal in the energy model (REQ-039/041), ambient 15–30 °C (REQ-053). The sizing corner is working 6.50 kg, upper 6.67 kg and ceiling 7.50 kg; 19.8 V low pack, 25.2 V full pack; winding stop 80 °C, EXP-03 pass limit 70 °C; head interior derate 45 °C, Jetson limit 85 °C.

| Case | Description | Equation / input | Working 6.50 kg | Upper 6.67 kg | Ceiling 7.50 kg | Limiting REQ |
|---|---|---|---|---|---|---|
| LC-1 | Neutral flat-floor stance, hip 305 mm, knee 37.7°, half weight per leg | M_stand = (m g / 2) L sin(φ/2) | 1.441 Nm per leg | 1.479 Nm | 1.663 Nm | REQ-003, REQ-007, REQ-032 |
| LC-2 | Stair geometry closure, flat swing foot on 180 mm tread, knee ≤140° | d = 2L cos(φ/2); H_req = 180 + 40 + d | H_req 315.77 mm; straight H 320.0 mm (+4.23 mm); 10° tiptoe H 333.9 mm (+18.13 mm) | Same geometry | Same geometry | REQ-004, REQ-005, REQ-006 |
| LC-3 | Quasi-static single-leg stair push and continuous stair hold | M_push = f m g ℓ = 0.7 m g (0.14 m) | 6.249 Nm | 6.412 Nm | 7.210 Nm | REQ-030, REQ-032, REQ-049 |
| LC-4 | Dynamic stair/walk peak, 1.5–2.0 × LC-3 | M_peak = (1.5–2.0) M_push | 9.37–12.50 Nm | 9.62–12.82 Nm | 10.82–14.42 Nm | REQ-030 |
| LC-5 | Fault/power-loss hold and fold: backdrive ≤0.5 Nm against static stair moment; flat-floor fold energy | E_fold = m g Δh; W_friction = 2 × 0.5 Nm × ΣΔθ | Hold 6.249 Nm vs 0.5 Nm backdrive; E_grav 9.88 J, friction 3.01 J, residual 6.88 J, v_eq 1.45 m/s | Hold 6.412 Nm | Hold 7.210 Nm | REQ-033, REQ-049, HAZ-007 |
| LC-6 | Single-support roll, turn in place, tiptoe ankle push | Roll static m g (0.025 m) plus swing; yaw friction plus inertia; ankle 0.7 m g (0.08 m) × 2.0 | Roll peak 3.67 Nm; yaw peak 2.05 Nm; ankle peak 7.14 Nm | Roll 3.76 Nm; yaw 2.11 Nm; ankle 7.33 Nm | Roll 4.23 Nm; yaw 2.37 Nm; ankle 8.24 Nm | REQ-007, REQ-011, REQ-031 |
| LC-7 | Push, tipping and stopping on the 120×80 mm single-foot support patch | F_tip = m g d / h; KE = ½ m v²; stop d = v²/(2a) + v t_react | Edge F 10.48 N, 15 mm-reserve F 6.55 N; tip E 0.208 J vs KE 0.292 J; stop 0.105 m in 0.5 m (margin 0.395 m) | Edge F 10.76 N; KE 0.300 J | Edge F 12.10 N; KE 0.337 J | REQ-007, REQ-024, REQ-028, REQ-029 |
| LC-8 | Character pose hold and motion: neck pan/tilt/roll, tail wag | Static m g r; dynamic factor 2–3; roll inertia; tail inertia | Neck static 0.118 Nm, dynamic 0.235–0.353 Nm, roll 0.041 Nm; tail static 0.0108 Nm, peak 0.046–0.086 Nm | Neck adverse (head 0.48 kg) static 0.141 Nm, dynamic up to 0.424 Nm | Same adverse head bound | REQ-019, REQ-021, REQ-038 |

## 3. Calculation record

All calculations are reproduced by [sizing/calc_sizing.py](sizing/calc_sizing.py); full numeric outputs are in [sizing/results.json](sizing/results.json) and [sizing/results.csv](sizing/results.csv). SI units are used internally; torque is reported in N·m (Nm), force in N, energy in J or Wh, power in W, speed in rad/s with rpm in parentheses.

### 3.1 Stair geometry

For equal thigh and shank L = 0.140 m and knee flexion φ = 140°:

- d = 2 L cos(φ/2) = 2 × 0.140 m × cos 70° = 0.09577 m = **95.77 mm**.
- H_req = R + h_ankle + d = 0.180 m + 0.040 m + 0.09577 m = 0.31577 m = **315.77 mm**.
- Straight-leg stance H_max = 2 × 0.140 m + 0.040 m = 0.320 m = 320.0 mm; extension margin = 320.0 − 315.77 = **4.23 mm**.
- Tiptoe allowance 10° with 80 mm toe lever: ΔH = 0.080 m × sin 10° = 0.01389 m = 13.89 mm; H = 320.0 + 13.89 = **333.9 mm**; margin over H_req = **18.13 mm** (matches brief §7.1 values 315.8 mm, 4.2 mm, 13.9 mm, 18 mm).
- Knee angle at H = 320 mm with foot flat on the upper tread: hip-to-ankle vertical distance = 320 − 180 − 40 = 100 mm; φ = 2 arccos(100/280) = **138.2°**. At H_req, φ = 140.0°. At neutral flat floor H = 305 mm, hip-to-ankle = 265 mm; φ = **37.7°**.
- Law-of-cosines cross-check: d = L √(2(1 − cos 40°)) = 0.140 × 0.68404 = 0.095766 m, identical to 95.77 mm. Swing-foot clearance ≥5 mm and 180 pose checks require EXP-01, which is NOT RUN; this calculation only proves static reach closure.

### 3.2 Stair energy, torque and RMS duty

- Step potential energy E = m g R = 6.50 kg × 9.81 m/s² × 0.180 m = **11.48 J/step**; electrical at end-to-end efficiency 0.75: E/η = 11.48/0.75 = **15.30 J/step**; 3 steps = 34.43 J mechanical, **45.91 J electrical**; average power per step at 4 s/2 s = 15.30/4 = **3.83 W** and 15.30/2 = **7.65 W** (matches brief 3.8–7.7 W; energy does not size drives, torque and balance do). At ceiling mass 7.50 kg: E = 13.24 J/step.
- Quasi-static stair push: M_push = f m g ℓ = 0.7 × 6.50 kg × 9.81 m/s² × 0.14 m = **6.249 Nm** working; 0.7 × 6.67 × 9.81 × 0.14 = **6.412 Nm** upper; 0.7 × 7.50 × 9.81 × 0.14 = **7.210 Nm** ceiling.
- Dynamic peak: ×1.5–2.0 gives **9.37–12.50 Nm** working, **9.62–12.82 Nm** upper, **10.82–14.42 Nm** ceiling. Peak duration assumed 0.2–0.5 s per transition; quasi-static push 1–2 s per step; EXP-03 requires holding ≥12 Nm for ≥2 s; a held stair pose is a continuous duty, not a peak (see §3.7).
- Stair RMS (ASM-S04: 25% at M_push + 7.5% at 2.0 M_push per 4 s step): RMS = √(0.25 M_push² + 0.075 (2 M_push)²) = 0.7416 M_push = **4.63 Nm** working, **4.76 Nm** upper, **5.35 Nm** ceiling. The 4–6 Nm continuous placeholder class is therefore marginal at the top and fails at its 4 Nm lower bound before any derating.
- Mixed-hour RMS (ASM-S04: 50 min walk at 0.40/0.64/1.50 multipliers of M_push with fractions 60/30/10%, plus 10 min idle at 1.441 Nm): RMS_walk = M_push √(0.60×0.40² + 0.30×0.64² + 0.10×1.50²) = 0.6662 M_push; hourly RMS = **3.85 Nm** working, **3.95 Nm** upper, **4.44 Nm** ceiling.
- Speed demand: stair knee 140° in ~1.0 s average 2.44 rad/s, peak 3.67 rad/s (35 rpm); flat-floor walking swing 60° in 0.20 s average 5.24 rad/s, peak **7.85 rad/s (75 rpm)** at the knee and 3.27 rad/s (31 rpm) at the hip; ankle 1.31 rad/s (12.5 rpm); hip roll 2.18 rad/s (21 rpm); hip yaw 2.36 rad/s (22.5 rpm). Motor speed = G × output speed (G = 1 for the direct-drive architecture allocation). No candidate speed curve exists, so the speed/thermal check is WITHHELD for all classes. Thermal validation requires EXP-03 (6.3 Nm 50% duty for 60 s, ≤70 °C; 10 Nm hold 5 s ×10 cycles; stop >80 °C) and vendor winding resistance, torque constant and thermal resistance, none of which are available.

### 3.3 Per-axis table (14 powered joints plus passive ankle roll L/R)

All values are calculated demands with ASM-S03..S08; no measured or vendor-rated performance is claimed. W/U/C = working 6.50 kg / upper 6.67 kg / ceiling 7.50 kg (neck adverse uses head 0.48 kg, +20%; tail bounded by the 0.02 kg moving-mass limit). Candidate classes are placeholders; selection is WITHHELD.

| Joint (powered count) | Placeholder class and limiting REQ | Peak torque W/U/C (Nm) | Peak duration | RMS duty at speed W/U/C (Nm) | Speed demand and thermal check | Holding load W/U/C (Nm) | Backdrive / reflected inertia on loss of power | Status |
|---|---|---|---|---|---|---|---|---|
| Hip pitch L (1 of 2) | Q1 placeholder 15–20 Nm peak / 4–6 Nm cont, 0.35 kg; REQ-030/032/033 | 12.50 / 12.83 / 14.42 | Dynamic 0.2–0.5 s; push 1–2 s/step; hold continuous | 4.63 / 4.76 / 5.35 stair; 3.85 / 3.95 / 4.44 mixed hour | 3.27 rad/s (31 rpm) walk; speed curve missing; EXP-03 thermal NOT RUN | 6.25 / 6.41 / 7.21 | Backdrive ≤0.5 Nm < 6.25 Nm hold; J_ref = J_m G² ≤ 4.2e-4 kg·m² WITHHELD (J_m, G missing) | WITHHELD |
| Hip pitch R (1 of 2) | Same Q1 class; mirrored axis per architecture D-08 | 12.50 / 12.83 / 14.42 | Same | 4.63 / 4.76 / 5.35 stair; 3.85 / 3.95 / 4.44 mixed hour | 3.27 rad/s; speed curve missing | 6.25 / 6.41 / 7.21 | Same; J_ref WITHHELD | WITHHELD |
| Knee pitch L (1 of 2) | Q1 placeholder 15–20 Nm peak / 4–6 Nm cont, 0.35 kg; REQ-030/032/033/004 | 12.50 / 12.83 / 14.42 | Dynamic 0.2–0.5 s; 140° stair flexion; hold continuous | 4.63 / 4.76 / 5.35 stair; 3.85 / 3.95 / 4.44 mixed hour | 7.85 rad/s (75 rpm) peak walk; 3.67 rad/s stair; speed curve missing; EXP-03 NOT RUN | 6.25 / 6.41 / 7.21 | Backdrive ≤0.5 Nm cannot hold 6.25–7.21 Nm; relies on powered torque or 145° hard stop geometry; J_ref WITHHELD | WITHHELD |
| Knee pitch R (1 of 2) | Same Q1 class; mirrored axis | 12.50 / 12.83 / 14.42 | Same | 4.63 / 4.76 / 5.35 stair; 3.85 / 3.95 / 4.44 mixed hour | 7.85 rad/s; speed curve missing | 6.25 / 6.41 / 7.21 | Same; J_ref WITHHELD | WITHHELD |
| Hip roll L (1 of 2) | Q2 placeholder 5–10 Nm peak / 1.5–3 Nm cont, 0.15 kg arch; REQ-007/033 | 3.67 / 3.76 / 4.23 | 0.2–0.3 s swing; stance hold continuous | 1.84 / 1.89 / 2.12 | 2.18 rad/s (21 rpm); speed curve missing; thermal curve missing | 1.59 / 1.64 / 1.84 | Backdrive ≤0.5 Nm < 1.59–1.84 Nm moment; J_ref WITHHELD | WITHHELD |
| Hip roll R (1 of 2) | Same Q2 class; mirrored | 3.67 / 3.76 / 4.23 | Same | 1.84 / 1.89 / 2.12 | 2.18 rad/s; speed curve missing | 1.59 / 1.64 / 1.84 | Same; J_ref WITHHELD | WITHHELD |
| Hip yaw L (1 of 2) | Q2 placeholder 5–10 Nm peak / 1.5–3 Nm cont, 0.15 kg arch; REQ-011/033 | 2.05 / 2.11 / 2.37 | Turn 0.3–1.0 s; 10% duty | 0.65 / 0.67 / 0.75 | 2.36 rad/s (22.5 rpm); speed curve missing | 1.72 / 1.77 / 1.99 | Friction turn torque 1.72 Nm > backdrive 0.5 Nm; J_ref WITHHELD | WITHHELD |
| Hip yaw R (1 of 2) | Same Q2 class; mirrored | 2.05 / 2.11 / 2.37 | Same | 0.65 / 0.67 / 0.75 | 2.36 rad/s; speed curve missing | 1.72 / 1.77 / 1.99 | Same; J_ref WITHHELD | WITHHELD |
| Ankle pitch L (1 of 2) | Q3 placeholder 6–10 Nm peak / 2–4 Nm cont; mass 0.20 kg brief vs 0.10 kg arch; REQ-031/032/033 | 7.14 / 7.33 / 8.24 | Push-off 0.5–1 s; dynamic 0.2 s; hold continuous | 1.36 / 1.39 / 1.57 mixed hour; 2.65 / 2.72 / 3.06 stair | 1.31 rad/s (12.5 rpm); speed/thermal curve missing | 3.57 / 3.66 / 4.12 | Backdrive ≤0.5 Nm < 3.57–4.12 Nm stair push; J_ref WITHHELD | WITHHELD |
| Ankle pitch R (1 of 2) | Same Q3 class; mirrored | 7.14 / 7.33 / 8.24 | Same | 1.36 / 1.39 / 1.57 mixed hour; 2.65 / 2.72 / 3.06 stair | 1.31 rad/s; speed/thermal curve missing | 3.57 / 3.66 / 4.12 | Same; J_ref WITHHELD | WITHHELD |
| Ankle roll L (passive, 0 powered DOF) | Passive elastomer/spring Q4, ±15° spring-return; REQ-003/031 | 1.59 / 1.64 / 1.84 | Static/cyclic, no actuator | 0 / 0 / 0 (passive) | 0 rad/s; deflection 4.6–9.1° at 1.59 Nm for assumed 10–20 Nm/rad stiffness | 1.59 / 1.64 / 1.84 | No actuator, no reflected inertia; spring return, no backdrive motor | Passive concept PASS; stiffness/end-stop unverified |
| Ankle roll R (passive, 0 powered DOF) | Same passive Q4 | 1.59 / 1.64 / 1.84 | Same | 0 / 0 / 0 (passive) | Same; stiffness assumed | 1.59 / 1.64 / 1.84 | Same | Passive concept PASS; test needed |
| Neck pan (1) | S1 placeholder 50 g smart servo stall ≥0.45–0.50 Nm at 6–8 V; REQ-019/023 | 0.353 / 0.424 / 0.424 | Emotion move 0.2–1.0 s; pose hold continuous | 0.171 / 0.205 / 0.205 | 3.14 rad/s (30 rpm) peak for 120°/s average; speed/continuous curve missing | 0.118 / 0.141 / 0.141 | Gear backdrive and reflected rotor inertia unknown; head drop 0.118 Nm on power loss; pinch TEST-002 | WITHHELD |
| Neck tilt (1) | S1 placeholder 50 g servo stall ≥0.45–0.50 Nm; REQ-019 | 0.353 / 0.424 / 0.424 | Same | 0.171 / 0.205 / 0.205 | 3.14 rad/s (30 rpm); curves missing | 0.118 / 0.141 / 0.141 | Same; backdrive/J_ref unknown | WITHHELD |
| Neck roll (1) | S1 placeholder 50 g servo; REQ-019 | 0.041 / 0.049 / 0.049 recomputed (brief 0.07) | 20° in 0.2 s; hold continuous | 0.171 / 0.205 / 0.205 (worst-case neck assumption) | 3.49 rad/s (33.3 rpm) peak; curves missing | 0.118 / 0.141 / 0.141 | Same; stair mode roll locked 0° (REQ-023) | WITHHELD |
| Tail wag (1) | S2 placeholder 40 g micro servo stall ≥0.08–0.12 Nm; REQ-021/033 | 0.086 / 0.086 / 0.086 (low bound 0.046) | Wag 1.5–3 Hz; 10% active assumed; hold spring-centred | 0.019 / 0.019 / 0.019 | 9.87 rad/s peak (94.2 rpm; 565°/s) at 3 Hz; 4.94 rad/s at 1.5 Hz; speed curve missing | 0.011 / 0.011 / 0.011 | Spring centres tail; servo backdrive unknown; tip KE ≤0.01 J; tip speed limit conflict at L >101.3 mm | WITHHELD |

### 3.4 Overturning, support polygon, push and stopping (separate from joint torque)

The single-foot support patch is 120 mm × 80 mm, i.e. ±60 mm longitudinally and ±40 mm laterally from the foot centre (foot geometry REQ-003). A 15 mm static margin target (REQ-007) therefore allows at most **±45 mm longitudinal** and **±25 mm lateral** COM offset (15 mm inside the 60/40 mm half-dimensions). With assumed COM height h = 0.243 m (ASM-S05):

- Tipping force at the support edge: F_tip = m g d / h = 6.50 × 9.81 × 0.040 / 0.243 = **10.48 N** working (10.76 N upper, 12.10 N ceiling). At the 15 mm reserved margin (d = 0.025 m): F = 6.50 × 9.81 × 0.025 / 0.243 = **6.55 N** working (6.72 N upper). Sensitivity h = 0.20–0.28 m gives edge 12.75–9.11 N and 15 mm-reserve 7.97–5.69 N.
- Tipping energy to the edge: E_tip = m g (√(h² + d²) − h) = 6.50 × 9.81 × (√(0.243² + 0.040²) − 0.243) = **0.208 J**; to the 15 mm reserve edge (d = 0.025 m) = **0.082 J**.
- Walking kinetic energy: KE = ½ m v² = 0.5 × 6.50 × 0.30² = **0.292 J** (0.300 J upper, 0.337 J ceiling). KE/tip-energy = **1.40**, so an unimpeded 0.3 m/s motion or trip can carry the COM past the single-foot tipping edge even though the static margin is 15 mm; this must be controlled by gait, protective stop and push recovery (TEST-005/006), not by actuator torque alone.
- Stopping: with assumed 1.0 m/s² deceleration, distance v²/(2a) = 0.045 m plus 0.20 s reaction travel 0.060 m = **0.105 m** total, leaving 0.395 m of the 0.5 m protective separation (REQ-029); stop force 6.50 N, stop power 1.95 W, required friction μ = 6.50/(6.50 × 9.81) = 0.102. These are estimates; perception latency and surface friction are TEST-005/017/029 inputs.
- Push recovery bound: F_tip at the 15 mm margin is small (6.55 N at COM height); a child push can exceed it. REQ-028 remains OPEN for push force/recovery displacement; TEST-005/018 must quantify push, pick-up and fall energy (6.5 kg falling up to 0.5 m ≈ 32 J; 7.5 kg ceiling ≈ 37 J).

### 3.5 Rail and power balance at voltage extremes

Electrical basis (ASM-S09): pack 6S 90–100 Wh, 4.0–4.5 Ah, 22.2 V nominal; sizing bus window **19.8–25.2 V** (3.3–4.2 V/cell); architecture window 18.0–25.2 V is flagged as a conflict and checked as adverse. Pack limits: 15 A continuous, 25 A pulse (REQ-035); application derating 80% = **12 A continuous / 20 A pulse**. Converter efficiency assumed 0.90 per rail (loss = P_out(1/η − 1)); actual converter and fuse specs are pending robot-electronics.

| Rail / load | Regulated output | Limit and utilisation | Output power | Conversion loss at η 0.90 | Input current at 19.8 V / 22.2 V / 25.2 V | Check / note |
|---|---|---|---|---|---|---|
| 12 V rail (compute stack, carrier, audio, fans per architecture) | 12 V × 1.6 A | 2.0 A limit, 80.0% used, 80% derated 1.6 A, **0.0 A margin** | 19.2 W | 2.13 W (P_in 21.33 W) | 1.077 / 0.961 / 0.847 A | Zero margin at 80% derating; heavy 25 W Jetson mode not separately allocated; conflict C-05 |
| 5 V rail (eye ring ≤0.35 A, iris display, sensors, audio) | 5 V × 1.0 A | 2.0 A limit, 50.0% used, derated 1.6 A, +0.60 A margin | 5.0 W | 0.56 W (P_in 5.56 W) | 0.281 / 0.250 / 0.220 A | Pass; ring firmware cap 0.35 A = 1.75 W matches REQ-017 |
| 6–8 V servo rail worst case at 8 V (3 neck servos stall 3×1.5 A + tail 0.8 A) | 8 V × 5.3 A | 6.0 A limit, 88.3% used, derated 4.8 A, **−0.50 A margin** | 42.4 W (31.8 W at 6 V) | 4.71 W (P_in 47.11 W) | 2.379 / 2.122 / 1.869 A | Fails 80% derating and has only 0.7 A raw margin; simultaneous stall is fault-limited by safety MCU; conflict C-05 |
| 24 V leg bus, architecture average allocation | 3.5 A of 5.1 A total | 15 A cont, 80% derated 12 A | 77.7 W at 22.2 V (69.3 W at 19.8 V, 88.2 W at 25.2 V) | Included in pack efficiency | Architecture total 5.1 A → 100.98 / 113.22 / 128.52 W | Contradicts brief motion 15–20 W and REQ-034; conflict C-02 |
| 24 V bus total, architecture average | 5.1 A (legs 3.5 + compute 0.9 + servos/eye/audio 0.5 + losses 0.2) | 15 A cont; 5.1 A = 42.5% of 12 A derated, passes current but fails energy | 113.22 W at 22.2 V | — | Pack-side 5.1 A | Runtime at 80% DoD 0.64–0.71 h at 22.2 V (38–42 min); 0.71–0.79 h at 19.8 V; 0.56–0.62 h at 25.2 V; requires 141.5 Wh pack at 80% DoD; conflict C-02 |
| 24 V bus peak, architecture allocation | 21.2 A (legs 18.0 + compute 1.2 + servos 1.5 + losses 0.5) | 25 A pulse; 21.2 A = 84.8% raw (3.8 A margin), 80% derated 20 A **fails by 1.2 A** | 470.6 W at 22.2 V; 508.8 W at 24 V | — | 21.2 A fixed; constant-power equivalent 25.70 A at 19.8 V, 22.92 A at 22.2 V, 20.19 A at 25.2 V, 28.27 A at 18.0 V | Exceeds 25 A pulse at 19.8 V if power is held; below 20 A derating even at 24 V; conflict C-03 |
| Walking peak from brief (150–250 W) | — | 15 A cont; 12 A derated | 150–250 W | — | At 19.8 V 7.58–12.63 A; at 25.2 V 5.95–9.92 A | 250 W at 19.8 V exceeds 12 A derated by 0.63 A; battery current limit or power cap needed |
| Jetson Orin Nano Super 8 GB | 7–25 W modes, 15 W nominal | REQ-039/041; module ≤85 °C EXP-04 NOT RUN | 15 W nominal, 25 W heavy, 7 W low | Included in 12 V/5 V rails | Load impact in §3.6 | No thermal measurement; head/torso thermal budgets open |
| Inrush (assumed 1.2 mF, 50 mΩ) | 25.2 V hot-plug | Fuse/BMS not sized | Capacitor energy 0.5 C V² = 0.381 J | — | Unmitigated peak 25.2/0.05 = 504 A, τ = 60 µs; 22 Ω precharge → 1.15 A, τ = 26.4 ms, 5τ = 132 ms | Illustrative only; precharge/soft-start mandatory; C and R pending BOM, TEST-024/027 |
| Regeneration / braking | Flat-floor stop | 10 stops/h = 2.92 J = 0.0019% of hour energy | KE/stop 0.292–0.337 J | — | 5° slope over 1 m = 5.56 J potential | Small; bus over-voltage clamp needed at full pack; no autonomous stair descent (REQ-009) |

Converter losses (12 V 2.13 W, 5 V 0.56 W, servo rail up to 4.71 W at 8 V) are included once in rail input power and in the 0.75–0.85 end-to-end pack efficiency; they are not double-counted in the leg mechanical power. Architecture note: 12 V rail lists audio/fans and 5 V rail also lists audio 0.25 A, an allocation double-count risk to resolve in robot-electronics.

### 3.6 One-hour energy and pack sizing

Using REQ-034/brief §7.5 output model: P_out = 35.6–36.1 W at the 15 W Jetson profile (15 W Jetson/carrier + 2–3 W audio/interaction + 15–20 W motion + 0.3–0.8 W character animation); low-power 7 W Jetson case P_out = 27.6–28.1 W; heavy case P_out = 65 W (25 W Jetson + continuous walking + character).

- Pack-side power P_pack = P_out / η with η = 0.75–0.85: nominal **41.88–48.13 W**; low **32.47–37.47 W**; heavy **76.47–86.67 W**. At 22.2 V nominal this is **1.89–2.17 A** average (nominal), 1.46–1.69 A low, 3.44–3.90 A heavy.
- Average pack current at voltage extremes: nominal at 19.8 V **2.12–2.43 A**, at 25.2 V **1.66–1.91 A**; heavy at 19.8 V **3.86–4.38 A**, at 25.2 V 3.03–3.44 A; low at 19.8 V 1.64–1.89 A, at 25.2 V 1.29–1.49 A. All average currents are far below 15 A continuous and 12 A derated.
- One-hour energy: nominal **41.9–48.1 Wh** pack-side, i.e. **41.9–53.5%** of a 90–100 Wh pack at 1 h (DoD 0.42–0.54). At ≤80% DoD usable 72–80 Wh, runtime is **1.50–1.91 h** nominal, **1.92–2.46 h** low-power, **0.83–1.05 h** heavy.
- Pack required at 80% DoD: nominal **52.4–60.2 Wh** (within the 90–100 Wh pack and the 50–60 Wh typical case); heavy **95.6–108.3 Wh**, so a 100 Wh pack passes only if end-to-end efficiency ≥ 65/80 = 0.8125, while 90 Wh fails and η = 0.75 fails even at 100 Wh; **load shedding or efficiency improvement is required for the heavy 1 h case**. At 100% DoD heavy draws 76.5–86.7% of a 100 Wh pack but exceeds a 90 Wh pack (85–96%).
- Structure of the hour: a 3-step stair sortie is only 34.4 J mechanical / 45.9 J electrical (12.8 mWh electrical), about 0.03% of the 41.9–48.1 Wh hour; motion power is dominated by continuous walking, holding and perception, not stair potential energy. Character layer +0.3–0.8 Wh/h (0.7–1.9%) is consistent with brief §7.6.
- Architecture consistency (C-01..C-06, detailed in §5): architecture mass 6.48 kg vs brief 6.50 kg (SYS-03 QDD 2.20 kg vs brief 2.59 kg; ankle 2×0.10 vs 2×0.20 kg) and +0.02 kg margin are allocation-dependent; architecture average 5.1 A = 113.2 W at 22.2 V is 2.35× the nominal model average upper bound 2.17 A and gives 38–42 min at 80% DoD (0.64–0.71 h), conflicting with REQ-034 ≥60 min; architecture peak 21.2 A fails derated pulse and low-voltage pulse; architecture bus floor 18.0 V vs sizing 19.8 V; architecture 12 V and servo rails have zero/negative 80% derating margin.

### 3.7 Holding, backdrive, reflected inertia and fold energy on power loss

- Leg static holding moments are 6.25/6.41/7.21 Nm at the hip/knee stair push pose, 1.44/1.48/1.66 Nm per leg in neutral flat stance, 1.59–1.84 Nm hip roll, 1.72–1.99 Nm hip yaw turn friction, 3.57–4.12 Nm ankle stair push. The REQ-033 backdrive limit **0.50 Nm** is 2.9–14.4× smaller than these moments. Therefore: (a) QDD joints cannot hold a stair pose by backdrive torque alone; (b) a held stair pose under REQ-049 requires **continuous** torque ≥6.25 Nm working / 7.21 Nm ceiling, exceeding the 4–6 Nm continuous placeholder class at the lower and middle ratings and with no vendor curve; (c) reliance on the 145° knee hard stop (outside the 140° design limit) or another mechanical stair-hold geometry must be demonstrated in CAD/simulation and TEST-007, and is currently unverified.
- Flat-floor power-loss fold: assumed hip drop 0.305 → 0.150 m gives gravitational energy m g Δh = 6.50 × 9.81 × 0.155 = **9.88 J**. Friction at 0.5 Nm over knee 102.3° (1.785 rad), hip 50° (0.873 rad) and ankle 20° (0.349 rad) across two legs dissipates only 2 × 0.5 × (1.785 + 0.873 + 0.349) = **3.01 J**, leaving **6.88 J** kinetic, equivalent to **1.45 m/s** whole-body drop speed if impacts are ignored. This contradicts the architecture assumption A-4 that backdrive ≤0.5 Nm alone yields a controlled fold; a torque-limited controlled descent while power remains, mechanical damping/compliance, or geometry that lowers the drop is required (TEST-007, TEST-004, HAZ-004/007).
- Reflected inertia: REQ-033 requires J_ref ≤ **4.2×10⁻⁴ kg·m²** per joint (0.0125/30 from the geared comparator). For reduction G, J_ref = J_motor G² (plus output-stage inertia); allowable motor inertia at G = 1 is ≤4.2e-4 kg·m², at G = 6 is ≤1.17e-5 kg·m², at G = 10 is ≤4.2e-6 kg·m². No vendor rotor inertia or G is available, so compliance is **WITHHELD**. At stair knee peak speed 3.67 rad/s, the stored-energy bound is ½ × 4.2e-4 × 3.67² = **0.00282 J** for QDD versus ½ × 0.0125 × 3.67² = **0.084 J** for the 50–100:1 geared Option C comparator (29.8× larger), supporting the QDD direction for pinch energy but needing measurement (EXP-03, TEST-001/004).
- Passive ankle roll: no actuator or reflected inertia; placeholder stiffness 10–20 Nm/rad gives 4.6–9.1° deflection at 1.59 Nm, inside ±15°, but elastomer stiffness, damping and end-stop loads are unmeasured (TEST-004/006). Tail: spring centres and damps the tail; gear backdrive unknown; static torque 0.0108 Nm, tip speed/KE checked in §3.3 and §5.

### 3.8 Independent cross-check and discrepancy report

Independent recomputation from the saved script (not copied from the brief):

- Stair push torque: M = f m g ℓ = 0.7 × 6.50 × 9.81 × 0.14 = **6.249 Nm** vs brief §7.2 **6.3 Nm**; discrepancy **0.051 Nm (0.8%)**, attributable to rounding in the brief; no material discrepancy. Upper/ceiling recompute gives 6.412/7.210 Nm.
- Required hip height: H_req = 0.180 + 0.040 + 2(0.140)cos 70° = **315.77 mm** vs brief **315.8 mm**; discrepancy **0.034 mm (0.01%)**, rounding only; law-of-cosines alternative gives the same 95.77 mm leg closure.
- Stair energy: 6.50 × 9.81 × 0.180 = **11.48 J/step** mechanical and 15.30 J electrical at η = 0.75, 3.83–7.65 W at 2–4 s/step; matches brief 11.48 J, 15.3 J and 3.8–7.7 W within 0.03 W; 3-step electrical 45.91 J.
- Neck roll: recomputed 0.0006 kg·m² × 34.9 rad/s² = 0.021 Nm inertial + 0.020 Nm friction = **0.041 Nm** vs brief §7.6 **0.07 Nm**; discrepancy **0.029 Nm (41%)**. The brief value is conservative and still far below the 0.45–0.50 Nm stall class; the difference is likely a different assumed inertia or trapezoidal acceleration plus unquantified servo rotor inertia, which must be added from the vendor curve before sign-off.
- One-hour energy cross-check: 35.6–36.1 Wh output / η 0.75–0.85 = 41.9–48.1 Wh pack-side; 80% DoD requires 52.4–60.2 Wh, consistent with brief 53–60 Wh typical; heavy 65 W = 76.5–86.7 Wh pack-side, requiring 95.6–108.3 Wh nominal at 80% DoD. Architecture 5.1 A average = 113.2 W at 22.2 V and 113.2 Wh/1 h, 2.35× the upper nominal average current — a real conflict, not a rounding difference.
- Mass sum: brief allocation sums to **6.50 kg**; architecture rows sum to **6.48 kg**; difference 0.02 kg comes from different allocations (QDD 2.20 vs 2.59 kg, ankle 0.10 vs 0.20 kg, neck/tail placement). Recomputed joint torque scales +2.6% at upper mass and +15.4% at ceiling mass relative to working.

## 4. Candidate comparison

Each candidate is a **placeholder class** (no vendor datasheet or continuous torque/speed curve exists; no vendor value is invented). Rating source is the requirement or architecture placeholder only. Derating basis is 80% of the requirement/placeholder peak and continuous limits (20% application margin), with peak allowed only for the stated short duration; stall is never treated as a continuous rating. Selection is **WITHHELD** for every candidate until dated vendor curves, winding thermal data and EXP-03 bench data exist.

| Case / component candidate | Limiting REQ | Rating source | Derating basis | Demand (W / U / C) | Capacity after derating | Margin (demand to capacity) | Limiting failure | Selection |
|---|---|---|---|---|---|---|---|---|
| Class Q1 hip/knee pitch, stair push + dynamic peak + 1 h mixed | REQ-030, REQ-032, REQ-049 | Requirement placeholder 15–20 Nm peak / 4–6 Nm cont, 0.35 kg; no vendor curve | 80% cont = 3.2–4.8 Nm; 80% peak = 12–16 Nm; peak ≤2 s | Hold 6.25 / 6.41 / 7.21 Nm; dynamic 9.37–12.50 / 9.62–12.82 / 10.82–14.42 Nm; stair RMS 4.63 / 4.76 / 5.35 Nm; mixed RMS 3.85 / 3.95 / 4.44 Nm | 3.2–4.8 Nm cont; 12–16 Nm peak | Cont: −3.05 to −1.45 Nm working; peak: +2.63 to −0.50 Nm working at 12–16, ceiling +1.58 to −2.42 Nm; raw 15–20 Nm gives +0.58 to +5.58 Nm at ceiling peak | Continuous stair hold 6.25–7.21 Nm exceeds 4–6 Nm class; lower derated peak fails working/upper; no thermal curve | WITHHELD |
| Class Q2 hip roll / hip yaw, single support and turn | REQ-007, REQ-011, REQ-033 | Architecture 0.15 kg class only; 5–10 Nm peak / 1.5–3 Nm cont assumed placeholder | 80% peak = 4–8 Nm; 80% cont = 1.2–2.4 Nm | Roll peak 3.67 / 3.76 / 4.23 Nm, RMS 1.84 / 1.89 / 2.12 Nm; yaw peak 2.05 / 2.11 / 2.37 Nm, RMS 0.65 / 0.67 / 0.75 Nm | 4–8 Nm peak; 1.2–2.4 Nm cont | Roll peak +0.33 to +3.77 Nm (ceiling −0.23 Nm at 4 Nm lower); roll cont −0.64 to +0.27 Nm; yaw peak +1.63 to +5.95 Nm, yaw cont +0.45 to +1.75 Nm | Placeholder class not requirement-derived; roll continuous fails lower bound and is marginal at ceiling; no curve | WITHHELD |
| Class Q3 ankle pitch, stair push + tiptoe + stance | REQ-031, REQ-032 | REQ peak 6–10 Nm; 2–4 Nm cont assumed placeholder; mass conflict 0.20 vs 0.10 kg | 80% peak = 4.8–8 Nm; 80% cont = 1.6–3.2 Nm | Peak 7.14 / 7.33 / 8.24 Nm; mixed RMS 1.36 / 1.39 / 1.57 Nm; stair RMS 2.65 / 2.72 / 3.06 Nm; stair hold 3.57 / 3.66 / 4.12 Nm | 4.8–8 Nm peak; 1.6–3.2 Nm cont | Peak −2.34 to +0.86 Nm working; ceiling −0.24 Nm at 8 Nm lower and +1.76 Nm at 10 Nm raw; RMS +0.24 to +1.84 Nm; hold +0.37 to −0.92 Nm | Peak needs upper half of class; hold exceeds assumed 2–4 Nm cont at upper/ceiling; continuous curve missing | WITHHELD |
| Class S1 neck pan/tilt/roll, pose hold and roll 20° in 0.2 s | REQ-019, REQ-023 | REQ stall ≥0.45–0.50 Nm at 6–8 V, 45–55 g; no continuous/speed curve | 80% stall = 0.36–0.40 Nm used only as peak proxy; stall not a continuous rating | Static 0.118 Nm (adverse 0.141); dynamic pan/tilt 0.235–0.353 Nm working, up to 0.424 Nm adverse; roll 0.041–0.049 Nm; RMS 0.171–0.205 Nm | 0.36–0.40 Nm stall-derived peak proxy; continuous unknown | Working dynamic +0.007 to +0.047 Nm; adverse −0.024 to −0.064 Nm; continuous unknown; speed ≥90–120°/s required, peak 3.14–3.49 rad/s | Stall is not thermal/speed rating; adverse head +20% fails lower stall proxy; rotor inertia/backdrive unknown | WITHHELD |
| Class S2 tail, ±30° at 1.5–3 Hz | REQ-021 | REQ stall ≥0.08–0.12 Nm, ≈40 g; no continuous/speed curve | 80% stall = 0.064–0.096 Nm peak proxy | Static 0.011 Nm; peak 0.046–0.086 Nm; RMS 0.019 Nm; tip speed 1.09 m/s at 110 mm/3 Hz | 0.064–0.096 Nm peak proxy; speed unknown | Peak +0.010 to +0.050 Nm at upper stall; lower stall −0.022 Nm for tip-concentrated bound; tip speed +8.5% over 1.0 m/s at 110 mm | Length-speed conflict: 120 mm at 3 Hz gives 1.18 m/s >1.0 m/s; continuous/speed curves missing | WITHHELD |
| Alternative geared Option C (comparison only, not selected) | REQ-033, HAZ-001/004 | Brief Option C: 50–100:1 gearing, J ≈ 0.0125 kg·m², η 30–50%, non-backdrivable | No vendor curve; thermal/backlash missing | Same joint torque demands; E_ref at 3.67 rad/s = 0.084 J vs QDD bound 0.00282 J | Torque magnitude could pass but reflected inertia is 29.8× the 4.2e-4 limit; efficiency raises current 1.5–2× | Fails reflected-inertia and stored-energy bound; efficiency/battery conflict | Non-backdrivable stored energy and high pinch force; no fail-safe release | WITHHELD / not preferred |

## 5. Sensitivity and recommendation

**Controlling assumptions and adverse results**

- **Mass corner (ASM-S01):** torque, current and RMS all scale with mass. Ceiling 7.50 kg raises stair static 6.25 → 7.21 Nm (+15.4%), dynamic peak 12.50 → 14.42 Nm (+15.4%) and stair RMS 4.63 → 5.35 Nm. At the ceiling, the raw 15 Nm lower class peak has only 0.58 Nm (4%) margin and 4–6 Nm continuous fails decisively for a held stair pose (7.21 Nm). Upper 6.67 kg gives 6.41 Nm static, 12.82 Nm dynamic peak (+2.6%).
- **RMS duty profile (ASM-S04):** raising the dynamic-peak share from 10% to 15% in the walk cycle increases working mixed-hour RMS from 3.85 to 5.17 Nm, which exceeds even the 4.8 Nm derated upper continuous bound and the 4–6 Nm raw class at its lower half. The assumed duty profile is therefore a leading uncertainty; EXP-04 and simulation are required before selecting continuous ratings.
- **COM height and support (ASM-S05):** h = 0.20–0.28 m gives tipping edge force 12.75–9.11 N and 15 mm-reserve force 7.97–5.69 N. The low push threshold (~6.6 N at h = 0.243 m) is an adverse result for a family-proximity robot; static margin alone does not prevent a 0.3 m/s tip (KE 0.292 J > edge tip energy 0.208 J). This is separate from joint torque and must be resolved with gait/push-recovery simulation and TEST-005/006/017, not with bigger motors.
- **Architecture conflicts (C-01..C-06):** (C-01) mass 6.48 kg allocation vs 6.50 kg brief sum and +0.02 kg margin; SYS-03 2.20 vs 2.59 kg; (C-02) 24 V average 5.1 A = 113.2 W at 22.2 V, giving 38–42 min at 80% DoD and requiring 141.5 Wh pack, contradicting REQ-034 ≥60 min and the 35.6–36.1 Wh model; (C-03) 24 V peak 21.2 A fails 80% pulse derating (20 A) and at 19.8 V constant power is 25.70 A > 25 A pulse (28.27 A at 18.0 V); (C-04) architecture bus floor 18.0 V vs sizing basis 19.8 V; (C-05) 12 V rail 1.6 A is exactly 80% of 2.0 A with zero margin, 6–8 V servo rail 5.3 A is 88% of 6.0 A and fails 80% derating, and 5 V passes at 50%; (C-06) heavy 1 h case 65 W needs 95.6–108.3 Wh at 80% DoD, so 100 Wh passes only if η ≥ 0.8125 and 90 Wh fails.
- **Power-loss fold (LC-5):** backdrive ≤0.5 Nm friction dissipates ≈3.0 J of the 9.9 J flat-floor drop, leaving ≈6.9 J and 1.45 m/s equivalent speed; the architecture assumption of a controlled fold without powered torque-limited descent or extra damping is not supported.
- **Tail length/frequency:** at 3 Hz and ±30°, tip speed is 0.987 m/s at 100 mm, 1.086 m/s at 110 mm and 1.184 m/s at 120 mm; the 1.0 m/s REQ-021 limit requires effective moving length ≤101.3 mm or frequency derating to ≤2.53 Hz at 120 mm. This is a requirement/geometry conflict to resolve in CAD and TEST-003.
- **Neck roll recompute:** 0.041 Nm vs brief 0.07 Nm (41% difference); servo rotor inertia through the gear ratio is unknown and could dominate. Adverse head 0.48 kg dynamic demand 0.424 Nm exceeds the 0.36–0.40 Nm 80%-stall proxy.
- **Voltage/efficiency extremes:** at 19.8 V all currents rise 10–12% over 22.2 V; converter efficiency and pack resistance are assumed; at 25.2 V and full pack regeneration from a 5° slope over 1 m is only 5.56 J but still needs a bus clamp. Inrush example 504 A / 0.381 J without precharge is illustrative pending BOM.

**Validity limits:** all numbers are analytical estimates from requirement/brief values and ASM-S assumptions; no vendor curve, CAD mass property, gait simulation, bench test or measured COM/friction exists. Selecting any actuator on these numbers would treat missing continuous torque/speed, thermal, backdrive and rotor-inertia data as passes; this is not permitted.

**Recommendation:** do not release actuator selection or robot-cad as final. Hold component selection **WITHHELD**. Return C-01..C-06 to robot-architecture/requirements for reconciliation (especially 5.1 A average vs 1.9–2.2 A model average, 21.2 A peak vs 20 A derated/25 A raw, rail margins and 18.0/19.8 V floor), resolve tail length-speed and neck-roll/head-mass corners, and require dated vendor datasheets with continuous torque-speed, thermal, rotor inertia and backdrive curves plus EXP-03 bench evidence before selection. Next measurement/decision: EXP-02 stair survey (rise/going/nosing/surface) and EXP-01 zero-power geometry mock-up are the first physical-adjacent inputs (still digital planning until owner authorises); before robot-cad, obtain the architecture conflict disposition and one candidate actuator curve set for Q1/Q2/Q3/S1/S2.

## 6. Review and open actions

**Checks performed in this phase:** calculations reproduced by running `python3 sizing/calc_sizing.py` from hardware/micro-duck/A (standard library only; writes results.json, results.csv and boundary-load-case-sketch.svg); SVG validated with `xmllint --noout sizing/boundary-load-case-sketch.svg` (well-formed XML, exit 0); structure validated with `python3 .agents/skills/robot-process/project.py validate hardware/micro-duck/A robot-sizing` from workspace root (format/schema only, result reported to coordinator). No human review, physical build, powering or test has occurred; EXP-01..EXP-05 and TEST-001..TEST-029 are NOT RUN (REQ-063). Review status is pending; this document is DRAFT and not an approval.

**Validation tests named (planned IDs only, not executed):**

| Planned test / experiment | REQ / HAZ link | Purpose for this sizing record |
|---|---|---|
| EXP-01 zero-power stair geometry mock-up | REQ-003/004/005/006, HAZ-006 | Verify 180 mm rise, 280 mm going, 140° knee, 180 pose checks, ≥5 mm swing clearance, 15 mm COM margin, tip force ≥20 N; measure h_COM and friction |
| EXP-02 stair tape survey | REQ-005/008, ASM-01, HAZ-006 | Confirm actual home rise/going/nosing/surface before requirements freeze |
| EXP-03 actuator bench (single actuator, planned in REQ-030/032/033) | REQ-030/032/033, HAZ-001/004/012 | Hold ≥12 Nm for ≥2 s; 6.3 Nm 50% duty 60 s winding ≤70 °C; 80 °C stop; backdrive ≤0.5 Nm; torque ripple ≤20%; measure rotor inertia/thermal constants |
| EXP-04 desk power profiling | REQ-034/039/041, HAZ-027 | Verify 35.6–36.1 Wh/h at 15 W profile, heavy 65 W case, converter losses, average/peak currents |
| EXP-05 desk/USB emotion readability | REQ-016/018/038, HAZ-002/021 | Check eye/head/tail display duty, head thermal derate and neck/tail animation loads |
| TEST-001 leg gap/pinch and current-limited stop | REQ-050/033, HAZ-001 | Confirm joint pinch force with 15–20 Nm and 0.5 Nm backdrive |
| TEST-002 neck gap/probe and stall torque | REQ-019/050, HAZ-002 | Verify neck shroud ≤4 mm and measured servo stall/backdrive |
| TEST-003 tail tip speed, KE and pinch gap | REQ-021/050, HAZ-003 | Verify ≤1.0 m/s and ≤0.01 J; resolve tail length/frequency conflict |
| TEST-004 foot pinch force and obstacle release | REQ-033/049/054, HAZ-004 | Verify foot release/backdrive on power loss and under-foot load |
| TEST-005 flat-floor tipping, push and fall impact | REQ-007/026/028, HAZ-005 | Measure F_tip (~6.6–10.5 N estimate), KE 0.29 J, stop distance 0.105 m |
| TEST-006 stair ascent stability/tip/slide | REQ-005/006/007/008, HAZ-006 | Verify 3-step ascent, COM margin ≥15 mm, swing clearance ≥5 mm, 2–4 s/step |
| TEST-007 hold-failure/power-loss stair test | REQ-033/049/009, HAZ-007 | Verify stair hold under torque or hard-stop geometry, no free release, fold energy |
| TEST-008 restart-after-fault | REQ-047/048/049, HAZ-008 | Verify latched adult reset and enable chain |
| TEST-012 surface-temperature mapping | REQ-032/038/041, HAZ-012 | Map winding/head/charge-port touch temperatures |
| TEST-018 pick-up/tilt/load collapse | REQ-010/028/049, HAZ-018 | Verify no rider/load collapse and safe fold |
| TEST-022 wedge/stall detection | REQ-046/032/049, HAZ-022 | Verify stall current/timeout and 80 °C stop |
| TEST-026 heartbeat/Wi-Fi-loss test | REQ-046/047/049, HAZ-026 | Verify watchdog timeout and safe state on flat floor and stairs |
| TEST-027 thermal-throttle 1 h soak | REQ-041/032, HAZ-027 | Verify Jetson ≤85 °C and winding ≤70 °C with logged throttling |

**Open actions (pending, not closed):**

| ID | Open item | Impact | Responsible role | Due gate |
|---|---|---|---|---|
| SIZ-OPEN-01 | Obtain dated vendor curves/datasheets for Q1/Q2/Q3/S1/S2: continuous torque-speed, winding thermal, rotor inertia, reduction G, backdrive | All selections WITHHELD; cannot verify REQ-030/031/032/033/019/021 | Electrical/mechanical lead | before robot-cad / quotes |
| SIZ-OPEN-02 | Reconcile architecture C-01 mass 6.48 vs 6.50 kg, SYS-03 2.20 vs 2.59 kg, +0.02 kg margin | Torque/current/mass ceiling margins | Systems/mechanical lead | architecture revision / robot-cad |
| SIZ-OPEN-03 | Reconcile architecture C-02: 5.1 A average = 113 W vs 1.89–2.17 A model average and 38–42 min runtime | Pack 90–100 Wh cannot meet REQ-034 with 5.1 A; architecture or energy model must change | Electrical lead | before robot-electronics / CAD |
| SIZ-OPEN-04 | Resolve C-03/C-04 peak 21.2 A vs 25 A pulse at 19.8 V and 18.0 V floor; define current/power limit | BMS pulse rating and wiring/current limit | Electrical lead | robot-electronics / EXP-04 |
| SIZ-OPEN-05 | Resolve C-05 rail margins: 12 V zero margin, 6–8 V rail 88% and low-voltage inputs; resolve audio double-count | Converter/fuse selection and servo supply | Electrical lead | robot-electronics |
| SIZ-OPEN-06 | Resolve C-06 heavy 65 W 1 h requires 95.6–108.3 Wh at 80% DoD; define load shedding | Heavy-case runtime <60 min at η < 0.81 | Systems/electrical lead | robot-requirements / EXP-04 |
| SIZ-OPEN-07 | Verify stair hold on power loss/fault: continuous 6.25–7.21 Nm vs 4–6 Nm class and backdrive 0.5 Nm; 145° hard stop geometry; fold 9.9 J vs 3.0 J friction | REQ-033/049, HAZ-007; potential free release | Controls/mechanical lead | robot-simulation / TEST-007 |
| SIZ-OPEN-08 | Resolve tail effective length ≤101.3 mm at 3 Hz or frequency derate; measure tail tip speed/KE | REQ-021 conflict | Mechanical/controls lead | robot-cad / TEST-003 |
| SIZ-OPEN-09 | Confirm h_COM, foot friction μ, swing and duty profiles by CAD/simulation/EXP-01/EXP-04 | Overturning 6.6 N, stop distance, RMS duty sensitivity | Mechanical/controls lead | robot-cad / EXP-01/04 |
| SIZ-OPEN-10 | Confirm neck roll rotor inertia/gear ratio and adverse head 0.48 kg; verify 0.041 vs 0.07 Nm and stall proxy | REQ-019/023, HAZ-002 | Mechanical/electrical lead | quotes / TEST-002 |
| SIZ-OPEN-11 | Size precharge/soft-start and inrush/fuse coordination; confirm bus capacitance and wiring resistance | 504 A illustrative inrush, 0.381 J | Electrical lead | robot-electronics / TEST-024 |
| SIZ-OPEN-12 | Run planned tests EXP-01..EXP-05 and TEST-001..TEST-029 after owner authorisation; no physical work in this phase | All estimates unverified; REQ-063 | Test engineer | robot-verification |

## 7. Revision history

| Issue | ISO date | Author | Change reason | Affected items |
|---|---|---|---|---|
| A | 2026-12-20 | robot-sizing worker (n8n Loop subagent) | First issue: Option A 14-DOF sizing basis, load cases, per-axis table, candidate comparison with selection WITHHELD, overturning/stopping, rail/power balance, one-hour/pack sizing, independent cross-check, architecture conflicts and open actions | sizing.md; sizing/calc_sizing.py; sizing/results.json; sizing/results.csv; sizing/boundary-load-case-sketch.svg |
