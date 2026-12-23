# ARC — System architecture

Project: micro-duck (MD-01) — Option A 14-powered-DOF QDD knee-high stair-walking family duck
Document ID: MDUCK-ARC-A-001
Revision: A
Issue date: 2026-12-20
Prepared by: robot-architecture worker (assigned subagent), for coordinator review
Issue status: DRAFT

## 1. Basis and references

| Ref | Title / ID | Revision, date | Path | Use in this document |
|---|---|---|---|---|
| B1 | micro-duck brief (CON rev A issue 2) | Rev A, issue 2 | brief.md | Geometry Option A, actuator/character data, rail limits, open actions |
| B2 | Requirements register REQ-001..REQ-063 | Rev A working copy | requirements.csv | Every SYS-xx and I-xx maps to REQ IDs below |
| B3 | Hazard register HAZ-001..HAZ-029 (planned TEST-001..029) | Rev A working copy | hazards.csv | Hazard links and safe-state rationale |
| B4 | Standards register STD-001..STD-013 | Rev A working copy | standards.csv | Reference only; copies not accessed (paid/access-controlled), no conformity claimed |
| B5 | Figures (existing reference figures) | Rev A | figures/ | Style basis for the block diagram |
| B6 | Process templates architecture.md / interfaces.csv | Rev A | .agents/skills/robot-process/templates/ | Structure only |
| F1 | ARC-A block diagram | Rev A, 2026-12-20 | figures/architecture-block-diagram.svg | Embedded in §2; interface IDs match interfaces.csv |

Assumptions (A-series; none is a measured result):
- A1 Mass, current, energy, thermal and cost allocations in §5 are architecture ESTIMATES only; nothing was built, powered or measured (REQ-063).
- A2 Vendor specifications are taken only where brief/requirements state them; all other values are allocations to be confirmed by robot-sizing, quotes (ACT-CON) or EXP tests.
- A3 Provisional joint ranges not stated in REQ/B1 are architecture allocations and are OPEN pending EXP-02 stair survey and robot-sizing.
- A4 No fail-safe brake is assumed on any joint (REQ-033). Power loss relies on back-drive ≤0.5 Nm and geometry (stair hold, flat-floor fold).
- A5 Standards editions and clauses are not quoted from copies; standards.csv access gaps are logged, not resolved here.

## 2. System boundary and decomposition

![ARC-A block diagram: micro-duck subsystem decomposition and interfaces](figures/architecture-block-diagram.svg)

*Figure F1 — MDUCK-ARC-A-001 Rev A. Boxes are SYS-xx/ASM-xxx; arrows are I-xx and appear identically in interfaces.csv and §4. Colour = interface class (power, data, mechanical, protective, thermal, human/charging). Estimates only, not measured.*

Boundary: the robot MD-01 comprises SYS-01..SYS-10 (14 powered DOF: 10 leg + 3 neck + 1 tail). External entities EXT-01 adult operator/maintainer, EXT-02 household persons and pets, EXT-03 supervised 24 V charger, EXT-04 indoor floor/stair/room-air environment, EXT-05 home Wi-Fi / signed OTA source. Nothing in EXT-05 reaches SYS-06 (I-30 terminates at SYS-05).

| SYS | Subsystem | Assemblies (ASM) | Primary function | Interfaces | REQs |
|---|---|---|---|---|---|
| SYS-01 | Structure, shell and thermal path | ASM-101 pelvis/torso frame; ASM-102 shells, covers, droid trim, MD-01 identity plate; ASM-126 harness | Carries SYS-02..SYS-09; chamfers ≥R3 (head ≥R5); vents clear of trim and wing caps | I-19, I-20, I-23, I-24, I-25, I-26, I-31 | REQ-001, 010, 014, 015, 050, 054 |
| SYS-02 | Leg mechanism and feet | ASM-103 left leg; ASM-104 right leg; ASM-105 feet/contact sensors | 5 powered DOF per leg + passive ankle roll; thigh 140 mm, shank 140 mm, foot 120×80 mm, ankle axis 40 mm above sole, hip 300–320 mm | I-20, I-21, I-22, I-33 | REQ-002, 003, 004, 005, 006, 007, 054 |
| SYS-03 | Leg actuation and drivers | ASM-106 4× hip/knee pitch QDD (0.35 kg); ASM-107 4× hip roll/yaw QDD (0.15 kg); ASM-108 2× ankle pitch QDD; ASM-109 10 drivers with torque/current sensing | Torque-dense actuation, back-drive ≤0.5 Nm, winding-temperature sensing; no fail-safe brake assumed | I-01, I-09, I-13, I-21, I-31 | REQ-030, 031, 032, 033, 049 |
| SYS-04 | Power, battery and charging | ASM-110 6S Li-ion 90–100 Wh pack + BMS; ASM-111 power board; ASM-112 charge port / power switch | 24 V bus 18.0–25.2 V (22.2 V nom); 12 V, 5 V, 6–8 V servo rails; fuses, current sense, load shedding; drive disabled while charging | I-01, I-02, I-03, I-07, I-08, I-25 | REQ-034, 035, 036, 037, 048 |
| SYS-05 | Compute, perception and audio | ASM-113 compute stack (0.28 kg); ASM-114 camera + mechanical shutter; ASM-115 6-mic array + mute, speaker | Jetson Orin Nano Super 8 GB 7–25 W (15 W nominal); local-first perception, voice, emotion service SYS-10 hosted here | I-02, I-09, I-10, I-11, I-17, I-19, I-28, I-29, I-30 | REQ-016, 018, 026, 028, 029, 039, 040, 041, 043, 044, 045 |
| SYS-06 | Safety and supervisory control | ASM-116 safety MCU; ASM-117 e-stop / adult-reset panel; ASM-118 IMU, foot-contact and temperature sensors | Independent of Jetson; monitor, watchdog + heartbeat, enable chain, e-stop latch, eye override, stair lock | I-03, I-04, I-05, I-06, I-13, I-14, I-15, I-16, I-26, I-27, I-33 | REQ-023, 032, 046, 047, 048, 049 |
| SYS-07 | Head and 3-DOF neck | ASM-119 U-yoke clevis; ASM-120 3 neck servos (≈50 g each); ASM-121 head shell, lens glass, brow vanes, 2 passive antennae (tips ≤490 mm) | Pan ±70°, tilt −25°/+35°, roll ±20°; head 0.40 kg; stair mode roll 0° | I-05, I-10, I-15, I-18, I-23 | REQ-001, 014, 019, 020 |
| SYS-08 | Expressive eye | ASM-122 LED ring 24–35 LEDs (≤0.35 A at 5 V) around 1.28 in round 240×240 iris display (SPI) behind lens glass | Emotion display; fault pattern forced by SYS-06 | I-04, I-14, I-17, I-18 | REQ-017, 018, 038, 049 |
| SYS-09 | Tail and passive elements | ASM-123 1-DOF tail ±30°, spring-damped, ≈100–120 mm, moving mass ≤0.02 kg; ASM-124 2 passive wing caps | Expressive tail; stair mode centred and locked; compliant wing caps | I-06, I-11, I-16, I-24 | REQ-021, 022, 049 |
| SYS-10 | Emotion/animation service | ASM-125 software on SYS-05 (not a separate compute node) | 50 Hz state machine, eye ≥30 fps, ring ≥50 Hz; yields on fault | I-32 (hosted on SYS-05), overridden by I-14 | REQ-016, 018, 023, 024, 025 |

## 3. Operating states and transitions

State IDs S0..S9. Protective functions in every state: SYS-06 holds enable authority (I-03, I-13, I-15, I-16); SYS-05 has no enable authority. No fail-safe brake is assumed, so motion ends by controlled ramp-down (torque-limit decay) or, on power loss, by back-drive ≤0.5 Nm (REQ-033).

| State | Entry trigger / guard | Power | Motion (legs, neck, tail) | Signals / UI | Protective function | Exit / recovery authority |
|---|---|---|---|---|---|---|
| S0 Off / unpowered | Power switch off (I-08); pack disconnected | 24 V de-energised; all rails off | Unpowered; joints back-drive ≤0.5 Nm; flat-floor fold or stair hold by geometry | No eye/audio | SYS-06 unpowered; e-stop latch state mechanical | SYS-04: switch to S1 |
| S1 Boot / self-test | SYS-04 24 V valid 18.0–25.2 V; SYS-06 starts before Jetson; self-test of drivers, sensors, e-stop loop, watchdog | 24 V, 12 V, 5 V up; actuator bus gated off (I-03, I-13) | Legs disabled (zero torque); neck/tail held neutral or relaxed per SYS-06 | Eye ring amber boot test; iris boot; audio self-test | SYS-06 confirms e-stop not latched, no driver fault, temperatures below limit before any enable | SYS-06 → S2 on pass; → S8 on any failed check |
| S2 Idle / standby | Self-test pass; Jetson heartbeat present (I-09, I-13 status) | All rails up; Jetson 15 W nominal; actuator bus enabled but torque 0 | Legs torque-hold stance; neck/tail neutral; emotion service SYS-10 active on SYS-05 | Eyes open neutral; local-only processing | SYS-06 monitors heartbeat, e-stop, temperature, tilt, foot contact | SYS-05 request → S3; operator power off → S6; fault → S4/S5/S7/S8 |
| S3 Interaction / flat-floor locomotion | SYS-10 emotion command or operator motion request; floor slope ≤5°, charge plug absent | Jetson 15 W; servo rails 6–8 V on | 10 leg DOF walk 0.1–0.3 m/s; bounces only on flat floor 5–10 mm at ≤1.5 Hz; neck/tail expressive | Eye ≥30 fps, ring ≥50 Hz; voice/touch (I-28) | SYS-06 supervises hard limits; on power loss S9; on e-stop S4; on person/pet <0.5 m S4 (REQ-029) | SYS-05 stop → S2; SYS-06 stop → S4; low SoC warning → S5; stair authorisation → S5b |
| S4 Protective stop (commanded / e-stop / person / sensor loss) | E-stop I-27, watchdog loss, person or pet <0.5 m (I-29) or sensor loss (I-33) | SYS-06 de-asserts enable via I-03, I-13, I-15, I-16; actuator 24 V removed or limited; logic rails retained | Legs ramp to zero or fold protected; neck/tail driven to neutral then relaxed; stair mode: roll 0°, tail centred locked | Eye ring amber/red ≤100 ms, iris fault icon (I-04/I-14), audio cue | SYS-06 outranks SYS-05; e-stop latches until adult reset (ASM-117); S10 emotion service stops | Adult-only reset + e-stop release → S1; power loss → S9 |
| S5 Low battery (20% / 10% SoC) | BMS/telemetry I-03 reports 20% then 10% SoC | Load shedding staged: eye ring dim, Jetson power capped toward 7 W; at 10% controlled shutdown armed | Voice warning, sleepy slow blink, drooped head; at 10% no stair ascent, walk limited then stop | Audio and eye warning; SoC shown | SYS-06 keeps protective stop and stair hold available; graceful shutdown before under-voltage cut | Charger attached → S6 (charge); SoC recovers out of band → S2 |
| S6 Charging | EXT-03 supplied 24 V charger on USB-C port (I-07); supervised by EXT-01 | Charge path enabled; drive permanently disabled while charging (REQ-036); 24 V actuator bus off | Legs disabled, robot resting; neck/tail neutral | Slow blink, charge indication | SYS-06 interlocks drive-off while charger present; supervised only | Charger removed by adult → S1 |
| S7 Thermal fault | Driver/winding >80 °C (REQ-032), head interior above threshold (REQ-038) | Torque and brightness derate first; sustained exceedance removes actuator power | Legs torque-limited then disabled; neck/tail neutral; eye brightness derated then fault pattern | Eye ring amber/red ≤100 ms, iris fault icon, audio | SYS-06 trips on hard threshold >80 °C independently of SYS-05; back-drive holds stair pose by geometry | Cooldown below reset threshold + adult reset → S1 |
| S8 Watchdog / heartbeat loss (Jetson or safety MCU) | SYS-06 misses Jetson heartbeat; or SYS-06 watchdog not serviced | Actuator enable de-asserted; eye-ring override driven | Legs controlled stop or stair hold; neck/tail to neutral; emotion layer frozen | Eye ring amber/red ≤100 ms, iris fault icon, audio cue | Independent SYS-06 watchdog; Jetson cannot enable or override; SYS-06 fault output falls to de-energised | Adult reset → S1; persistent → S9 |
| S9 Power loss / brown-out | Pack removed, fuse, BMS cut-off, 24 V below 18.0 V | All 24 V and 12 V/5 V rails collapse; no fail-safe brake | Joints back-drive ≤0.5 Nm: stair hold by geometry (knee at stop/tail locked by spring), flat floor folds slowly (REQ-033) | Display extinguished | No powered stop available; mechanical stops, ≥R5 head chamfers and passive tail/wing compliance limit injury; no free release | Re-power → S0/S1 |
| S5b Stair mode (supervised ascent) | Adult authorises on flat floor via I-28; EXP-02 survey recorded; treads 180×280 mm | 24 V pulse capability ≥25 A reserved; Jetson 15–25 W | 5 DOF per leg quasi-static step; hip 315.8 mm target; roll 0° locked; tail centred and locked; no autonomous descent (REQ-009) | Eye calm/attentive; voice confirmation | SYS-06 enforces roll/tail lock and abort-to-S4 on tilt, stall, sensor loss, low battery, e-stop | Adult authorisation exit to S2; any fault → S4 |

Transitions summary: S0→S1→S2; S2↔S3; S2/S3/S5b→S4 on any protective trigger; S3→S5 on SoC; S2→S6 on charger; any→S7/S8 on thermal/heartbeat; any→S9 on power loss; S4/S7/S8→S1 only by adult reset. SYS-05 and SYS-10 may request transitions but cannot exit S4, S6, S7 or S8.

## 4. Interface allocation

Full rows are in interfaces.csv (33 rows I-01..I-33, each one mating pair, both sides agreeing with Figure F1).

| I | Side A | Side B | Class | Summary | Safe state |
|---|---|---|---|---|---|
| I-01 | SYS-04 | SYS-03 | electrical power | Fused 24 V actuator bus, 18.0–25.2 V, ≥15 A cont / ≥25 A pulse | De-energised by I-03 enable removal |
| I-02 | SYS-04 | SYS-05 | electrical power | Regulated 12 V and 5 V rails to compute stack | Jetson held in reset; rails shed in S5 |
| I-03 | SYS-06 | SYS-04 | protective / electrical | Actuator-power enable + BMS SoC/current telemetry | Enable de-asserted (0 V) = actuator power removed/limited |
| I-04 | SYS-06 | SYS-08 | protective / data | Iris fault-pattern override, ≤100 ms | Fault icon held until adult reset |
| I-05 | SYS-06 | SYS-07 | protective / data | Neck enable and safe-state command | Neck neutral, drive disabled |
| I-06 | SYS-06 | SYS-09 | protective / data | Tail lock/enable command | Tail centred and locked (hold) |
| I-07 | EXT-03 | SYS-04 | human / charging | Supervised 24 V charge input via USB-C port | Charge path off; drive disabled |
| I-08 | EXT-01 | SYS-04 | human / power | Physical power switch | De-energised |
| I-09 | SYS-05 | SYS-03 | data | Motion command and driver telemetry bus | Command zeroed; drivers disabled by I-13 |
| I-10 | SYS-05 | SYS-07 | electrical / data | Neck smart-servo bus and 3-servo daisy chain | Bus idle; servos de-energised via I-15 |
| I-11 | SYS-05 | SYS-09 | electrical / data | Tail smart-servo bus | Bus idle; servo de-energised via I-16 |
| I-12 | SYS-05 | SYS-06 | data | Telemetry/status to safety MCU (one-way, no enable authority) | No authority; SYS-06 ignores on fault |
| I-13 | SYS-06 | SYS-03 | protective / electrical | Per-driver enable chain + driver fault/temperature feedback | Enable low; drivers disabled |
| I-14 | SYS-06 | SYS-08 | protective / data | Eye-ring override amber/red, ≤100 ms | Override held until adult reset |
| I-15 | SYS-06 | SYS-07 | protective power | Safety-gated 6–8 V neck servo supply | Supply removed |
| I-16 | SYS-06 | SYS-09 | protective power | Safety-gated tail servo supply | Supply removed; spring centres tail |
| I-17 | SYS-05 | SYS-08 | data / electrical | SPI iris display, LED-ring data, camera CSI | Display blanked; ring dark |
| I-18 | SYS-08 | SYS-07 | thermal | Display/LED heat conduction into head shell | Passive conduction |
| I-19 | SYS-05 | SYS-01 | thermal | Jetson heat spreader to chassis thermal path | Passive conduction |
| I-20 | SYS-01 | SYS-02 | mechanical | Pelvis frame to leg hip mounts (4-bolt pattern) | Static carry |
| I-21 | SYS-02 | SYS-03 | mechanical / motion | QDD output shaft to leg link/harmonic hub | Joint back-drives ≤0.5 Nm |
| I-22 | SYS-02 | EXT-04 | mechanical | Foot sole contact patch 120×80 mm | Friction/gravity hold |
| I-23 | SYS-01 | SYS-07 | mechanical | Torso/neck base clevis mount | Static carry |
| I-24 | SYS-01 | SYS-09 | mechanical | Rear tail pivot bracket mount | Static carry |
| I-25 | SYS-01 | SYS-04 | mechanical | Battery cradle and power-board mounts | Static carry |
| I-26 | SYS-01 | SYS-06 | mechanical | Safety board and e-stop panel mounts | Static carry |
| I-27 | EXT-01 | SYS-06 | protective / human | Physical e-stop button + latched adult-reset panel | Latched stop; reset only by adult |
| I-28 | EXT-01 | SYS-05 | human | Voice/touch interface and stair authorisation | No authority in S4/S6/S7/S8 |
| I-29 | EXT-02 | SYS-05 | human / data | Perception field of regard on persons and pets | Protective stop before 0.5 m |
| I-30 | EXT-05 | SYS-05 | data | Signed OTA packages; never reaches SYS-06 | Update rejected unless signed |
| I-31 | SYS-03 | EXT-04 | thermal | Rejected heat to room air via chassis vents | Passive convection |
| I-32 | SYS-10 | SYS-05 | data | Internal emotion API (hosted; yields on I-14 override) | Yields within ≤100 ms |
| I-33 | SYS-02 | SYS-06 | data | Foot-contact and leg sensor feedback to safety MCU | Sensors fail-safe to "no contact" → S4 |

Joint frames and conventions (both sides agree; robot frame: +X forward, +Y left, +Z up; origin at pelvis centre, ground contact z = 0 at hip height 315 mm nominal):

| Joint | Parent → child | Origin (both sides) | Positive direction | Range (design) | Output axis / reduction | Mounting / pin convention |
|---|---|---|---|---|---|---|
| J1 hip yaw L/R | pelvis → hip roll link | Hip yaw axis ∩ hip roll axis, 80 mm lateral of pelvis centreline | +yaw = left turn (CCW seen from +Z) both sides | ±45° provisional OPEN | QDD output +Z, direct drive | 4×M3 on 16 mm PCD; motor pins 1=+24V 2=GND 3=ENC_A 4=ENC_B 5=ENC_Z 6=TEMP (provisional) |
| J2 hip roll L/R | hip yaw link → thigh | Hip roll axis ∩ hip pitch axis | +roll = abduction away from body for both legs | ±25° provisional OPEN | QDD output +X, direct drive | same 16 mm PCD; pins as J1 |
| J3 hip pitch L/R | thigh → shank | Hip pitch axis, offset 140 mm thigh length to knee | +pitch = thigh swings forward | −80° to +110° provisional OPEN | QDD output +Y (left), −Y mirrored; 15–20 Nm peak | 4×M3 20 mm PCD; pins 1=+24V 2=GND 3=ENC_A 4=ENC_B 5=ENC_Z 6=TEMP |
| J4 knee pitch L/R | thigh → shank | Knee pitch axis | +pitch = flexion (heel toward pelvis) | 0° to 140° design, 145° hard stop (REQ-004) | 0.35 kg QDD, output +Y | 4×M3 20 mm PCD; pins as J3 |
| J5 ankle pitch L/R | shank → foot | Ankle pitch axis 40 mm above sole | +pitch = toe down | ±40° provisional OPEN | 6–10 Nm QDD, output +Y | 4×M3 16 mm PCD; pins as J3 |
| J6 ankle roll L/R (passive) | foot → sole | Roll axis through foot centre | +roll = eversion | ±15° passive, spring-return | Passive elastomer/spring, no actuator | TPU bushing; no pins |
| J7 neck pan | SYS-01 → neck yoke | Neck base centre, yaw axis | +pan = look left | ±70° (REQ-019) | Smart servo 50 g, bus TTL | Servo bus 3-pin: 1=DATA 2=+6–8V 3=GND; horn 4×M2 |
| J8 neck tilt | yoke → head | Tilt axis at yoke ears | +tilt = up / perky | −25° droop to +35° perky (REQ-019) | Smart servo 50 g | as J7 |
| J9 neck roll | head → eye module | Roll axis through head centre | +roll = right ear toward shoulder | ±20° (REQ-019); stair mode 0° | Smart servo 50 g | as J7 |
| J10 tail wag | SYS-01 → tail base | Tail pivot at rear, yaw axis | +wag = tip moves left | ±30° (REQ-021); stair mode locked 0° | Micro servo ≈40 g, spring-damped | 3-pin: 1=DATA 2=+6–8V 3=GND; 1× horn screw |

Bus conventions: neck/tail smart-servo buses (I-10, I-11) half-duplex TTL, pin 1 DATA, pin 2 servo +6–8 V (gated by I-15/I-16), pin 3 GND; daisy chain order pan → tilt → roll; tail alone. QDD motor/driver buses (I-01, I-09, I-13): 2-pin keyed 24 V actuator power (1=+24V, 2=24VGND); 6-pin signal (1=ENABLE, 2=ENABLE_N redundant, 3=GND, 4=CAN_H, 5=CAN_L, 6=shield); enable active-high 3.3 V from SYS-06, de-asserted = 0 V. Star routing from ASM-111 to each driver; no daisy chaining of 24 V. All pinouts are architecture allocations, OPEN to robot-electronics.

## 5. Resource budgets

All values are ESTIMATES from brief/requirements or architecture allocations; NOT MEASURED (REQ-063).

| Case | Source | Allocation | Total | Limit | Signed margin | Units |
|---|---|---|---|---|---|---|
| Mass: working case | B1, REQ-010 | SYS-01 0.96; SYS-02 legs/feet 1.20; SYS-03 QDD 4×0.35 + 4×0.15 + 2×0.10 = 2.20; SYS-04 pack 0.80 + board/harness 0.30; SYS-05 0.28 + 0.06; SYS-06 0.08; SYS-07 0.40; SYS-08 0.09; SYS-09 0.11 (tail servo ≈0.04) | 6.48 | 6.50 | +0.02 | kg |
| Mass: upper case | B1, REQ-010 | same allocation with tolerance allowance held in SYS-01 | 6.48 | 6.67 | +0.19 | kg |
| Mass: ceiling | B1, REQ-010 | same allocation | 6.48 | 7.50 | +1.02 | kg |
| 24 V rail current, average (flat-floor walk + interaction) | B1, REQ-035 | legs 3.5; compute via rails 0.9; servos/eye/audio 0.5; losses 0.2 | 5.1 | 15 | +9.9 | A |
| 24 V rail current, peak (stair step + recovery) | B1, REQ-035 | legs 18.0; compute 1.2; servos/expressive 1.5; losses 0.5 | 21.2 | 25 | +3.8 | A |
| 24 V bus voltage window | B1 | 6S Li-ion 18.0–25.2, nom 22.2 | 18.0–25.2 | 18.0–25.2 | 0 (window) | V |
| 12 V rail current | Architecture allocation (OPEN) | compute stack + audio + fans 1.6 | 1.6 | 2.0 | +0.4 | A |
| 5 V rail current | B1 (eye ring ≤0.35 A), REQ-017 | eye ring 0.35; iris display 0.15; sensors 0.25; audio 0.25 | 1.00 | 2.00 | +1.00 | A |
| 6–8 V servo rail current | REQ-019, 021, architecture allocation (OPEN) | neck 3×1.5 stall; tail 0.8 | 5.3 | 6.0 | +0.7 | A |
| Jetson power | B1, REQ-039, 041 | nominal 15 W; heavy case 25 W | 15 | 25 | +10 | W |
| Pack energy, mixed-use hour | B1, REQ-034, 035 | 50 min walk/play + 10 min idle ≈ 60 Wh usable of 80% DoD | 60 | 72–80 | +12 (at 90 Wh pack) | Wh |
| Winding temperature | REQ-032 | design target 60; trip >80 | 60 | 70 | +10 | °C |
| Head thermal (display/LED) | REQ-038, EXP-05 pending | allocation pending EXP-05; ring ≤0.35 A at 5 V = 1.75 W max, brightness derated | open | head budget OPEN | OPEN | °C / W |
| Fault override latency | REQ-049, REQ-023 | SYS-06 → eye ring/iris ≤50 ms allocated | 50 | 100 | +50 | ms |
| Protective stop distance | REQ-029 | reaction 200 ms at 1.0 m/s = 0.20 m; stop trigger at 0.5 m | 0.20 | 0.50 | +0.30 | m |
| Emotion service CPU | REQ-018 | 50 Hz tick, eye ≥30 fps, ring ≥50 Hz; <5% of one core | <5 | 100 | +95 | % of one core |
| Parts cost (qty 1, high end) | REQ-057, B1 | actuation 2900; compute 700; power 600; structure 800; head/eye 400; safety 200; tail 100; wiring 300; contingency 600 | 6,600 | 7,200 | +600 | US$ |

Notes: REQ-035 states pack ≈0.80 kg, used above. Actuator and structural masses are allocations pending robot-sizing and quotes; budget margin is thin (+0.02 kg working case) and is a coupling risk (RK-1). Cost allocation uses no quotes (ACT-CON quote actions OPEN); brief concept high end $7,400 exceeds REQ-057 target $7,200, so the target is the limit and the gap is tracked in OPEN-09.

## 6. Design decisions

| ID | Decision | Alternatives considered | Rationale | Coupling risk | Verification hook |
|---|---|---|---|---|---|
| D-01 | Independent SYS-06 safety MCU with hardware enable chain to drivers and gated servo supplies; Jetson is advisory only | Jetson-only supervision; smart drivers with built-in STO | REQ-046/047/048; Jetson failure or OTA corruption cannot energise actuators | Enable wiring routed via SYS-01 harness (I-13) is a single-point common-cause risk; route two channels | Fault-injection TEST: open heartbeat, short enable, stuck e-stop |
| D-02 | E-stop latches and removes/limits actuator power; reset adult-only on ASM-117 | Soft stop only; auto-reset | REQ-048; simple electromechanical chain | Reset accidental actuation; panel placement | E-stop functional test; reset-by-child reach check |
| D-03 | No fail-safe brake; power loss relies on back-drive ≤0.5 Nm, stair geometry hold and flat-floor fold | Powered brakes; mechanical locks | REQ-033 mass budget; brakes add mass and failure modes | Stair hold depends on EXP-02 geometry and friction; back-drive speed not yet characterised | Power-cut drop test at stair pose; back-drive torque measurement |
| D-04 | Stair mode software lock of neck roll to 0° and tail to centred/locked, enforced by SYS-06 (I-05, I-06), plus no autonomous descent | Free expressive motion on stairs | REQ-009, 019, 021; keeps COM and asymmetric mass predictable | Lock command failure; adult authorisation flow | Stair-mode entry test; descent refusal test |
| D-05 | SYS-06 owns eye-ring and iris fault override ≤100 ms; SYS-10 yields | Emotion layer renders faults | REQ-023, 049; EMO-10 fault override; ensures fault indication even if Jetson is hung | Display/LED bus shared with normal frames (I-17) | Latency measurement with hung Jetson |
| D-06 | 24 V actuator bus direct from pack, separate regulated 12 V, 5 V and safety-gated 6–8 V rails | Single rail with per-load converters | REQ-035 ≥15 A/≥25 A; isolation of servo noise | Inrush and voltage sag during stair pulses couples to Jetson rail | Load-step transient test |
| D-07 | 10 drivers with per-driver enable and temperature/current sensing back to SYS-06 | Centralised single drive stage | REQ-032, 046; per-joint fault isolation | Harness mass (ASM-126) and connector count | Loop check per driver; thermal trip test |
| D-08 | Four-bolt output mounts and pinned connector keying defined per joint; mirrored left/right pitch axes | Symmetric non-mirrored axes | Clear sign conventions and assembly poka-yoke | Mirroring errors in firmware sign | Joint zero/limit calibration and sign check (REQ-059) |
| D-09 | Emotion service SYS-10 hosted as low-priority process on SYS-05 | Dedicated MCU | Mass/cost; <5% core | Jetson power mode changes (7–25 W) affect frame timing | 1 h mixed-use soak at 15 W and 25 W |
| D-10 | Local-first processing; OTA only through I-30 and unidirectional isolation from SYS-06 | Cloud processing; remote telemetry | REQ-044, 045; privacy | Signed update may still alter SYS-05 motion; safety chain unaffected | Unsigned/tampered update rejection test |
| D-11 | HAZ-026 watchdog/heartbeat chain: SYS-06 independent watchdog + Jetson heartbeat monitor, both leading to S4/S8 | Jetson heartbeat only | REQ-047; single-point failure of Jetson covered | False-positive heartbeat timeout during boot or load | Timeout injection; boot ordering test |
| D-12 | Modular leg actuators with 4×M3 pattern, target hand-tool replacement ≤30 min | Integrated leg module | REQ-056 serviceability | Connector accessibility; harness slack | Mock-up service time trial |

## 7. Review and open actions

Checks performed in this phase: block diagram figures/architecture-block-diagram.svg validated with xmllint --noout (well-formed XML, exit 0); architecture.md and interfaces.csv validated with python3 .agents/skills/robot-process/project.py validate hardware/micro-duck/A robot-architecture (structure only). No content review, human approval, build, power-up or test has occurred (REQ-063).

| ID | Open item | Linked REQ / HAZ | Responsible role | Due gate |
|---|---|---|---|---|
| OPEN-01 | Provisional joint ranges and limits (hip yaw ±45°, roll ±25°, pitch −80/+110°, ankle ±40°) not yet derived from stair kinematics | REQ-003, 004, 005, HAZ-001 | mechanical engineer | robot-sizing / EXP-02 |
| OPEN-02 | Back-drive speed and stair-hold behaviour on power loss unverified; no fail-safe brake assumed | REQ-033, HAZ-007 | systems engineer | simulation → verification TEST |
| OPEN-03 | E-stop and protective stop chain design detail (ISO 13850 / IEC 60204-1 access gaps) | REQ-048, 049, HAZ-024 | safety engineer | robot-electronics / standards review |
| OPEN-04 | Watchdog/heartbeat timeouts and boot ordering not yet numerically fixed | REQ-047, HAZ-026 | firmware lead | robot-sizing |
| OPEN-05 | Stair descent policy not recorded; robot refuses descent by default | REQ-009, HAZ-007 | project owner | human decision before stair tests |
| OPEN-06 | Ankle QDD mass (assumed 0.10 kg each), leg structure mass and pack integration are estimates; working-case margin only +0.02 kg | REQ-010, 030, 031 | mechanical lead | quotes + robot-sizing |
| OPEN-07 | Current allocations per rail and 24 V pulse profile not derived from motor constants | REQ-035, 041 | electrical lead | robot-sizing / robot-electronics |
| OPEN-08 | Head thermal budget and display/LED derate thresholds pending EXP-05 | REQ-038, HAZ-026 | thermal/electronics lead | EXP-05 |
| OPEN-09 | Parts cost: brief concept high end $7,400 vs REQ-057 target $7,200; allocations are estimates with no quotes | REQ-057 | project owner + procurement | quotes (ACT-CON) |
| OPEN-10 | Person/pet detection performance for stop before 0.5 m and sensor-failure detection not demonstrated | REQ-029, HAZ-001 | perception engineer | robot-simulation / verification |
| OPEN-11 | Pinouts, connector keying and harness routing are architecture allocations only | REQ-046, 050, HAZ-001, HAZ-002 | electronics engineer | robot-electronics (wiring.csv) |
| OPEN-12 | Stair survey EXP-02 (tread rise/going, nosing, surface, handrail) not performed | REQ-005, 008, HAZ-007 | test engineer | EXP-02 before stair mode release |
| OPEN-13 | Pinch/gap compliance (≤4 mm gaps or guarded) and finger-probe analysis not completed | REQ-050, HAZ-001, HAZ-002 | mechanical/safety engineer | robot-cad / verification |
| OPEN-14 | Standards copies for STD-001..STD-013 largely blocked (paid); no conformity claimed | REQ-029, 048, 052 | standards lead | before design freeze |
| OPEN-15 | Wet-use, noise and disposal requirements not yet allocated to hardware controls | REQ-051, 052, 058, HAZ-028, HAZ-029 | systems engineer | robot-requirements review |

## 8. Revision history

| Issue | ISO date | Author | Change reason | Affected items |
|---|---|---|---|---|
| A | 2026-12-20 | robot-architecture worker | First issue: subsystem decomposition SYS-01..SYS-10, ASM-101..ASM-126, interface allocation I-01..I-33, state traces S0..S9, budgets, decisions, opens | architecture.md, interfaces.csv, figures/architecture-block-diagram.svg |
