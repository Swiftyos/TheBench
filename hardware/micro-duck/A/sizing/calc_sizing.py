#!/usr/bin/env python3
"""micro-duck Option A robot-sizing calculator (reproducible, standard library only).

Inputs are requirement- or brief-level values and explicitly labelled assumptions.
No vendor datasheet values are asserted; candidate classes are placeholders and
selection is WITHHELD wherever continuous torque/speed curves are missing.

Run:  python3 sizing/calc_sizing.py   (from hardware/micro-duck/A or anywhere)
Outputs (same directory): results.json, results.csv, boundary-load-case-sketch.svg
"""
from __future__ import annotations
import csv, json, math
from pathlib import Path

HERE = Path(__file__).resolve().parent
G = 9.81  # m/s^2

# ---- Requirement / brief inputs -------------------------------------------------
M_WORK, M_UPPER, M_CEIL = 6.50, 6.67, 7.50   # kg (REQ-010)
M_ARCH = 6.48                                  # kg (architecture.md section 5)
M_ARCH_PARTS = {"SYS-01":0.96,"SYS-02":1.20,"SYS-03":2.20,"SYS-04":1.10,"SYS-05":0.34,"SYS-06":0.08,"SYS-07":0.40,"SYS-08":0.09,"SYS-09":0.11}
M_CLASSES = {"working": M_WORK, "upper": M_UPPER, "ceiling": M_CEIL}

L = 0.140            # m thigh = shank (REQ-003)
ANKLE_H = 0.040      # m ankle axis above sole (REQ-003)
FOOT_L, FOOT_W = 0.120, 0.080  # m (REQ-003)
HIP_MIN, HIP_MAX = 0.300, 0.320 # m working hip height (REQ-003)
HIP_NOM = 0.305      # m nominal standing (REQ-003)
STAIR_R, STAIR_G = 0.180, 0.280 # m rise / going (REQ-005/008)
KNEE_DESIGN_DEG, KNEE_STOP_DEG = 140.0, 145.0
F_SHARE, LEVER = 0.70, 0.140   # single-leg stair push load share and lever (REQ-030)
DYN_LO, DYN_HI = 1.5, 2.0
V_WALK = 0.30        # m/s (REQ-026)
BACKDRIVE_MAX = 0.50 # Nm (REQ-033)
J_REF_MAX = 4.2e-4   # kg m^2 per joint (REQ-033)
G_EARED = 0.0125     # kg m^2 geared comparator (REQ-033)
V_MIN, V_NOM, V_MAX = 19.8, 22.2, 25.2  # V (task sizing basis: 6S 3.3-4.2 V/cell)
V_ARCH_FLOOR = 18.0  # V (architecture.md S1/S9/SYS-04: flag)
I_PACK_CONT, I_PACK_PULSE = 15.0, 25.0 # A (REQ-035)
DERATE = 0.80        # application derating basis (20% margin on continuous/pulse limits)

# ---- Geometry -------------------------------------------------------------------
def knee_deg_from_d(d):
    return math.degrees(2.0 * math.acos(max(-1.0, min(1.0, d / (2.0 * L)))))

phi = math.radians(KNEE_DESIGN_DEG)
d_140 = 2.0 * L * math.cos(phi / 2.0)                  # hip-to-ankle distance at 140 deg
d_140_law = L * math.sqrt(2.0 * (1.0 - math.cos(math.radians(180.0 - KNEE_DESIGN_DEG))))
H_req = STAIR_R + ANKLE_H + d_140
margin_straight = HIP_MAX - H_req
tiptoe_add = 0.080 * math.sin(math.radians(10.0))        # brief 7.1: 80 mm toe lever
H_tiptoe = HIP_MAX + tiptoe_add
margin_tiptoe = H_tiptoe - H_req
knee_at_Hmax_stair = knee_deg_from_d(HIP_MAX - STAIR_R - ANKLE_H)
knee_at_Hreq_stair = knee_deg_from_d(H_req - STAIR_R - ANKLE_H)
knee_flat_nom = knee_deg_from_d(HIP_NOM - ANKLE_H)

geometry = {
    "d_140_mm": round(d_140 * 1000, 3),
    "d_140_law_of_cosines_mm": round(d_140_law * 1000, 3),
    "H_req_mm": round(H_req * 1000, 2),
    "straight_leg_H_mm": HIP_MAX * 1000,
    "straight_margin_mm": round(margin_straight * 1000, 2),
    "tiptoe_add_mm": round(tiptoe_add * 1000, 2),
    "H_tiptoe_mm": round(H_tiptoe * 1000, 1),
    "tiptoe_margin_mm": round(margin_tiptoe * 1000, 2),
    "knee_deg_at_H320_flat_on_upper_tread": round(knee_at_Hmax_stair, 1),
    "knee_deg_at_H315p8_flat_on_upper_tread": round(knee_at_Hreq_stair, 1),
    "knee_deg_neutral_flat_H305": round(knee_flat_nom, 1),
}

# ---- Mass / COM estimate (assumed component heights, labelled ESTIMATE) ---------
# Heights above ground are assumed from allocation; sensitivity 0.20-0.28 m.
com_items = [
    # name, mass kg, z m (assumed)
    ("battery_pack", 0.80, 0.27),
    ("hip_yaw_roll_QDD", 0.60, 0.305),
    ("hip_pitch_QDD", 0.70, 0.305),
    ("knee_pitch_QDD", 0.70, 0.172),
    ("ankle_pitch_QDD", 0.40, 0.06),
    ("leg_structure_covers", 1.05, 0.17),
    ("feet", 0.36, 0.02),
    ("torso_pelvis", 0.66, 0.33),
    ("head", 0.40, 0.42),
    ("tail_and_wing_caps", 0.04, 0.28),
    ("jetson_carrier", 0.28, 0.30),
    ("camera_audio", 0.10, 0.42),
    ("safety_power_board", 0.10, 0.28),
    ("harness", 0.12, 0.20),
    ("neck_servos", 0.15, 0.35),
    ("tail_servo", 0.04, 0.28),
]
com_mass = sum(i[1] for i in com_items)
h_com = sum(i[1] * i[2] for i in com_items) / com_mass

# ---- Static stair push, dynamic peaks, RMS --------------------------------------
def push_static(m):
    return F_SHARE * m * G * LEVER

def dyn_peak(m, factor=DYN_HI):
    return push_static(m) * factor

# Stair sortie RMS profile (ASSUMED): per 4 s step, 1.0 s (25%) quasi-static push at
# static torque, 0.3 s (7.5%) dynamic peak at 2.0x static, remainder unloaded.
F_PUSH, F_DYN = 0.25, 0.075
def rms_stair(m):
    ts, tp = push_static(m), dyn_peak(m, DYN_HI)
    return math.sqrt(F_PUSH * ts**2 + F_DYN * tp**2)

# Flat-floor stance holding torque per leg (symmetric, half weight per leg)
theta_thigh = math.radians(knee_flat_nom / 2.0)
def stance_hold(m):
    return (m * G / 2.0) * L * math.sin(theta_thigh)

# Mixed-hour RMS profile (ASSUMED): 50 min walking + 10 min idle (REQ-034).
# Walk cycle multipliers on static stair push: 60% at 0.40, 30% at 0.64, 10% at 1.50.
def rms_mixed_hour(m):
    ms = push_static(m)
    rms_walk = ms * math.sqrt(0.60 * 0.40**2 + 0.30 * 0.64**2 + 0.10 * 1.50**2)
    mh = stance_hold(m)
    return math.sqrt((50.0 / 60.0) * rms_walk**2 + (10.0 / 60.0) * mh**2)

# ---- Per-axis derived quantities ------------------------------------------------
# Leg moving mass per leg estimate: leg structure+feet half (1.41/2) + leg actuators half (2.40/2)
m_leg = 1.41 / 2.0 + 2.40 / 2.0
L_leg = 0.28
I_leg = m_leg * L_leg**2 / 3.0
swing_abduct = math.radians(25.0)
t_swing = 0.30
alpha_swing = 4.0 * swing_abduct / t_swing**2
T_swing_inertia = I_leg * alpha_swing
T_swing_grav = m_leg * G * (0.5 * L_leg * math.sin(swing_abduct))
def hip_roll_static(m):
    return m * G * 0.025          # COM at 25 mm offset (15 mm margin inside 80 mm foot)
def hip_roll_peak(m):
    scale = m / M_WORK
    return hip_roll_static(m) + scale * (T_swing_inertia + T_swing_grav)
def hip_roll_rms(m):
    scale = m / M_WORK
    p = hip_roll_static(m)
    pk = hip_roll_peak(m)
    rw = math.sqrt(0.60 * p**2 + 0.30 * (2.0 * scale)**2 + 0.10 * pk**2)
    return math.sqrt((50.0 / 60.0) * rw**2)

mu_turn = 0.60
r_foot_fric = 0.045
k_yaw = 0.09
turn_angle = math.radians(90.0)
turn_time = 1.0
I_yaw = M_WORK * k_yaw**2
def hip_yaw_friction(m):
    return 2.0 * mu_turn * (m * G / 2.0) * r_foot_fric
def hip_yaw_peak(m):
    scale = m / M_WORK
    fric = hip_yaw_friction(m)
    alpha = 4.0 * turn_angle / turn_time**2
    return fric + scale * I_yaw * alpha
def hip_yaw_rms(m):
    return math.sqrt(0.10 * hip_yaw_peak(m)**2)  # assumed 10% duty turning

def ankle_static(m, lever=0.080):
    return F_SHARE * m * G * lever
def ankle_peak(m):
    return 2.0 * ankle_static(m)
def ankle_rms_stair(m):
    ms, mp = ankle_static(m), ankle_peak(m)
    return math.sqrt(F_PUSH * ms**2 + F_DYN * mp**2)
def ankle_rms_hour(m):
    ms = ankle_static(m)
    rw = ms * math.sqrt(0.60 * 0.25**2 + 0.10 * 1.0**2 + 0.30 * 0.10**2)
    return math.sqrt(0.99 * rw**2 + 0.01 * ankle_rms_stair(m)**2)

M_HEAD = 0.40
HEAD_ADVERSE = 0.48  # +20% upper bounded tolerance (REQ-019 says +/-15-20%)
r_head = 0.03
neck_static = M_HEAD * G * r_head
neck_dyn_lo, neck_dyn_hi = 2.0 * neck_static, 3.0 * neck_static
neck_static_adv = HEAD_ADVERSE * G * r_head
neck_dyn_hi_adv = 3.0 * neck_static_adv
I_head_roll = 0.0006
roll_angle, roll_time = math.radians(20.0), 0.20
alpha_roll = 4.0 * roll_angle / roll_time**2
T_roll_inertia = I_head_roll * alpha_roll
T_roll_friction = 0.020
T_roll_total = T_roll_inertia + T_roll_friction
neck_speed_peak_roll = 2.0 * roll_angle / roll_time
neck_rms = math.sqrt(0.20 * 0.30**2 + 0.80 * neck_static**2)
neck_rms_adv = math.sqrt(0.20 * 0.36**2 + 0.80 * neck_static_adv**2)

M_TAIL = 0.020
TAIL_L = 0.110
TAIL_L_MIN, TAIL_L_MAX = 0.100, 0.120
tail_static = M_TAIL * G * 0.055
tail_freq = 3.0
tail_amp = math.radians(30.0)
tail_omega = 2.0 * math.pi * tail_freq
tail_alpha = tail_amp * tail_omega**2
I_tail_rod = M_TAIL * TAIL_L**2 / 3.0
I_tail_tip = M_TAIL * TAIL_L**2
T_tail_inertia_rod = I_tail_rod * tail_alpha
T_tail_inertia_tip = I_tail_tip * tail_alpha
T_tail_spring_damper = 0.03
tail_peak_low = tail_static + T_tail_inertia_rod + 0.02
tail_peak_high = tail_static + T_tail_inertia_tip + T_tail_spring_damper
tail_tip_speed = tail_omega * tail_amp * TAIL_L
def tail_tip_speed_at(L):
    return tail_omega * tail_amp * L
tail_L_max_for_1ms = 1.0 / (tail_omega * tail_amp)
tail_rms = math.sqrt(0.10 * 0.05**2 + 0.90 * tail_static**2)
tail_speed_peak = tail_omega * tail_amp
tail_speed_peak_15 = 2.0 * math.pi * 1.5 * tail_amp

# ---- Overturning / support polygon / push / stopping ---------------------------
def tip_force(m, edge_offset, h):
    return m * G * edge_offset / h
def tip_energy(m, edge_offset, h):
    return m * G * (math.sqrt(h**2 + edge_offset**2) - h)
support_single_half_w = FOOT_W / 2.0  # 0.040 m
support_single_half_l = FOOT_L / 2.0  # 0.060 m
margin_target = 0.015
max_lateral_off = support_single_half_w - margin_target  # 0.025 m
max_long_off = support_single_half_l - margin_target    # 0.045 m
ke_walk = 0.5 * M_WORK * V_WALK**2
ke_walk_upper = 0.5 * M_UPPER * V_WALK**2
ke_walk_ceil = 0.5 * M_CEIL * V_WALK**2
F_tip_edge_work = tip_force(M_WORK, support_single_half_w, h_com)
F_tip_margin_work = tip_force(M_WORK, max_lateral_off, h_com)
E_tip_work = tip_energy(M_WORK, support_single_half_w, h_com)
E_margin_work = tip_energy(M_WORK, max_lateral_off, h_com)
F_tip_edge_upper = tip_force(M_UPPER, support_single_half_w, h_com)
F_tip_margin_upper = tip_force(M_UPPER, max_lateral_off, h_com)
F_tip_edge_ceil = tip_force(M_CEIL, support_single_half_w, h_com)
# push at COM height; deceleration / stop
a_stop = 1.0  # m/s^2 assumed comfortable stop
d_stop = V_WALK**2 / (2.0 * a_stop)
t_react = 0.20
d_react = V_WALK * t_react
d_stop_total = d_stop + d_react
F_stop = M_WORK * a_stop
mu_stop = F_stop / (M_WORK * G)
P_stop = F_stop * V_WALK
# 5 degree slope potential over 1 m
slope = math.radians(5.0)
E_slope_1m = M_WORK * G * math.sin(slope) * 1.0

# ---- Power, energy, rails, voltage extremes ------------------------------------
E_PACK_MIN, E_PACK_MAX = 90.0, 100.0
DOD = 0.80
E_USABLE_MIN, E_USABLE_MAX = E_PACK_MIN * DOD, E_PACK_MAX * DOD
ETA_LO, ETA_HI = 0.75, 0.85
P_OUT_NOM_LO, P_OUT_NOM_HI = 35.6, 36.1
P_OUT_HEAVY = 65.0
P_OUT_LOW = P_OUT_NOM_LO - 8.0  # Jetson 15 -> 7 W
def pack_range(p_lo, p_hi):
    return p_lo / ETA_HI, p_hi / ETA_LO
P_PACK_NOM = pack_range(P_OUT_NOM_LO, P_OUT_NOM_HI)
P_PACK_HEAVY = pack_range(P_OUT_HEAVY, P_OUT_HEAVY)
P_PACK_LOW = pack_range(P_OUT_LOW, P_OUT_NOM_HI - 8.0)
def cur(P, V): return P / V
def runtime(E_lo, E_hi, P_lo, P_hi):
    return E_lo / P_hi, E_hi / P_lo  # h

# Architecture allocations
I_ARCH_AVG, I_ARCH_PEAK = 5.1, 21.2
P_ARCH_AVG = {v: I_ARCH_AVG * v for v in (V_MIN, V_NOM, V_MAX, V_ARCH_FLOOR)}
P_ARCH_PEAK = {v: I_ARCH_PEAK * v for v in (V_MIN, V_NOM, V_MAX, V_ARCH_FLOOR)}
P_PEAK_AT_24 = I_ARCH_PEAK * 24.0
I_ARCH_PEAK_CONSTP = {v: P_PEAK_AT_24 / v for v in (V_MIN, V_NOM, V_MAX, V_ARCH_FLOOR)}
P_ARCH_AVG_AT_24 = I_ARCH_AVG * 24.0
runtime_arch = {
    "at_19p8_80pct": runtime(E_USABLE_MIN, E_USABLE_MAX, P_ARCH_AVG[V_MIN], P_ARCH_AVG[V_MIN]),
    "at_22p2_80pct": runtime(E_USABLE_MIN, E_USABLE_MAX, P_ARCH_AVG[V_NOM], P_ARCH_AVG[V_NOM]),
    "at_25p2_80pct": runtime(E_USABLE_MIN, E_USABLE_MAX, P_ARCH_AVG[V_MAX], P_ARCH_AVG[V_MAX]),
    "required_pack_wh_at_80pct_22p2": P_ARCH_AVG[V_NOM] / DOD,
    "required_pack_wh_at_100pct_22p2": P_ARCH_AVG[V_NOM],
}
# Rails
rails = {}
for name, vout, iout, eta, limit in [
    ("12V", 12.0, 1.6, 0.90, 2.0),
    ("5V", 5.0, 1.0, 0.90, 2.0),
    ("servo_6_8V_at_8V", 8.0, 5.3, 0.90, 6.0),
]:
    pout = vout * iout
    pin = pout / eta
    rails[name] = {
        "vout_V": vout, "iout_A": iout, "pout_W": round(pout, 2),
        "eta_assumed": eta, "pin_W": round(pin, 3), "loss_W": round(pin - pout, 3),
        "input_A_at_19p8": round(pin / V_MIN, 3),
        "input_A_at_22p2": round(pin / V_NOM, 3),
        "input_A_at_25p2": round(pin / V_MAX, 3),
        "current_limit_A": limit,
        "utilisation_pct": round(100.0 * iout / limit, 1),
        "derated_80pct_A": limit * DERATE,
        "derated_margin_A": round(limit * DERATE - iout, 2),
    }
# Inrush illustrative (assumed C and R, pending BOM)
C_BUS = 1.2e-3
R_BUS = 0.050
R_PRECHARGE = 22.0
inrush = {
    "C_bus_assumed_F": C_BUS, "R_bus_assumed_ohm": R_BUS,
    "E_cap_at_25p2_J": round(0.5 * C_BUS * V_MAX**2, 3),
    "I_peak_no_precharge_A": round(V_MAX / R_BUS, 1),
    "tau_no_precharge_ms": round(R_BUS * C_BUS * 1000, 3),
    "I_precharge_initial_A": round(V_MAX / R_PRECHARGE, 2),
    "tau_precharge_ms": round(R_PRECHARGE * C_BUS * 1000, 1),
    "t_5tau_precharge_ms": round(5 * R_PRECHARGE * C_BUS * 1000, 1),
}
regen = {
    "KE_stop_working_J": round(ke_walk, 3),
    "KE_stop_upper_J": round(ke_walk_upper, 3),
    "KE_stop_ceiling_J": round(ke_walk_ceil, 3),
    "10_stops_J": round(10 * ke_walk, 2),
    "share_of_hour_energy_pct": round(100.0 * 10 * ke_walk / (P_PACK_NOM[0] * 3600.0), 4),
    "5deg_1m_potential_J": round(E_slope_1m, 2),
}

# ---- Power-loss holding / fold energy -------------------------------------------
fold_drop_h = HIP_NOM - 0.150
E_fold_grav = M_WORK * G * fold_drop_h
dtheta_knee_fold = math.radians(KNEE_DESIGN_DEG - knee_flat_nom)
dtheta_hip_fold = math.radians(50.0)
dtheta_ankle_fold = math.radians(20.0)
W_friction_fold = 2 * BACKDRIVE_MAX * (dtheta_knee_fold + dtheta_hip_fold + dtheta_ankle_fold)
E_fold_kin = max(0.0, E_fold_grav - W_friction_fold)
v_fold_equiv = math.sqrt(2.0 * E_fold_kin / M_WORK)
# Joint reflected inertia energy bound
omega_knee_stair_peak = 1.5 * math.radians(140.0) / 1.0  # rad/s
J_energy_bound = 0.5 * J_REF_MAX * omega_knee_stair_peak**2
J_energy_geared = 0.5 * G_EARED * omega_knee_stair_peak**2

# ---- Per-axis rows --------------------------------------------------------------
axes = []
def add_axis(joint, count, cls, req, peak_w, peak_u, peak_c, duration, rms_w, rms_u, rms_c,
             speed_peak, speed_rpm, holding_w, holding_u, holding_c, inertia_note, selection):
    axes.append({
        "joint": joint, "count": count, "candidate_class": cls, "limiting_req": req,
        "peak_demand_Nm_working": round(peak_w, 3), "peak_demand_Nm_upper": round(peak_u, 3),
        "peak_demand_Nm_ceiling": round(peak_c, 3), "peak_duration_s": duration,
        "rms_Nm_working": round(rms_w, 2), "rms_Nm_upper": round(rms_u, 2),
        "rms_Nm_ceiling": round(rms_c, 2), "speed_peak_rad_s": round(speed_peak, 2),
        "speed_peak_rpm": round(speed_rpm, 1), "holding_load_Nm_working": round(holding_w, 3),
        "holding_load_Nm_upper": round(holding_u, 3), "holding_load_Nm_ceiling": round(holding_c, 3),
        "backdrive_reflected_inertia": inertia_note, "selection": selection,
    })

xs = [M_WORK, M_UPPER, M_CEIL]
scale = [1.0, M_UPPER / M_WORK, M_CEIL / M_WORK]
# Hip pitch / knee pitch (pitch pair combined rows? separate rows per joint name, count 2 each)
pitch_vals = [push_static(m) for m in xs]
pitch_peaks = [dyn_peak(m) for m in xs]
pitch_rms_s = [rms_stair(m) for m in xs]
pitch_rms_m = [rms_mixed_hour(m) for m in xs]
speed_knee_walk = 1.5 * math.radians(60.0) / 0.20   # rad/s peak (assumed swing)
speed_knee_stair = 1.5 * math.radians(140.0) / 1.0
speed_hip_walk = 1.5 * math.radians(25.0) / 0.20
for joint, sp in [("Hip pitch L/R", speed_hip_walk), ("Knee pitch L/R", max(speed_knee_walk, speed_knee_stair))]:
    add_axis(joint, 2, "Q1 placeholder 15-20 Nm peak / 4-6 Nm cont (0.35 kg)", "REQ-030/032/033",
             pitch_peaks[0], pitch_peaks[1], pitch_peaks[2],
             "dynamic 0.2-0.5 s; quasi-static push 1-2 s/step; EXP-03 12 Nm for >=2 s; stair hold continuous",
             pitch_rms_s[0], pitch_rms_s[1], pitch_rms_s[2], sp, sp * 60 / (2 * math.pi),
             pitch_vals[0], pitch_vals[1], pitch_vals[2],
             "J_ref=J_m*G^2 <=4.2e-4 kg m^2 (WITHHELD: J_m,G missing); backdrive<=0.5 Nm < 6.25 Nm hold; stair hold needs powered torque or hard stop",
             "WITHHELD - no vendor continuous torque/speed curve; stair hold 6.25-7.21 Nm > 4-6 Nm cont class")
# Hip roll
hr_peak = [hip_roll_peak(m) for m in xs]
hr_rms = [hip_roll_rms(m) for m in xs]
hr_static = [hip_roll_static(m) for m in xs]
speed_roll_hip = 1.5 * math.radians(25.0) / 0.30
add_axis("Hip roll L/R", 2, "Q2 placeholder 5-10 Nm peak / 1.5-3 Nm cont (0.15 kg)", "REQ-030 class / REQ-033",
         hr_peak[0], hr_peak[1], hr_peak[2], "swing/shift 0.2-0.3 s; stance hold continuous",
         hr_rms[0], hr_rms[1], hr_rms[2], speed_roll_hip, speed_roll_hip * 60 / (2 * math.pi),
         hr_static[0], hr_static[1], hr_static[2],
         "J_ref=J_m*G^2 <=4.2e-4 kg m^2 (WITHHELD); backdrive<=0.5 Nm < 1.59-1.84 Nm static moment",
         "WITHHELD - class is placeholder; derated continuous and ceiling peak marginal")
# Hip yaw
hy_peak = [hip_yaw_peak(m) for m in xs]
hy_rms = [hip_yaw_rms(m) for m in xs]
speed_yaw = 1.5 * math.radians(90.0) / 1.0
add_axis("Hip yaw L/R", 2, "Q2 placeholder 5-10 Nm peak / 1.5-3 Nm cont (0.15 kg)", "REQ-011 class / REQ-033",
         hy_peak[0], hy_peak[1], hy_peak[2], "turn 0.3-1.0 s; intermittent 10% duty",
         hy_rms[0], hy_rms[1], hy_rms[2], speed_yaw, speed_yaw * 60 / (2 * math.pi),
         hip_yaw_friction(xs[0]), hip_yaw_friction(xs[1]), hip_yaw_friction(xs[2]),
         "J_ref=J_m*G^2 <=4.2e-4 kg m^2 (WITHHELD); friction turn torque 1.72 Nm > backdrive 0.5 Nm",
         "WITHHELD - placeholder class; vendor curve absent")
# Ankle pitch
an_peak = [ankle_peak(m) for m in xs]
an_rms_s = [ankle_rms_stair(m) for m in xs]
an_rms_h = [ankle_rms_hour(m) for m in xs]
an_static = [ankle_static(m) for m in xs]
speed_ankle = max(1.5 * math.radians(10.0) / 0.5, 1.5 * math.radians(10.0) / 0.20)
add_axis("Ankle pitch L/R", 2, "Q3 placeholder 6-10 Nm peak / 2-4 Nm cont (0.20 kg brief; 0.10 kg arch)", "REQ-031/032/033",
         an_peak[0], an_peak[1], an_peak[2], "push-off 0.5-1 s; dynamic 0.2 s; hold continuous",
         an_rms_h[0], an_rms_h[1], an_rms_h[2], speed_ankle, speed_ankle * 60 / (2 * math.pi),
         an_static[0], an_static[1], an_static[2],
         "J_ref=J_m*G^2 <=4.2e-4 kg m^2 (WITHHELD); backdrive<=0.5 Nm < 3.57-4.12 Nm stair push",
         "WITHHELD - continuous curve missing; peak 7.1-8.2 Nm needs upper class; mass conflict 0.10 vs 0.20 kg")
# Passive ankle roll row (not powered)
add_axis("Ankle roll L/R (passive)", 2, "Passive elastomer/spring, 0 powered DOF (Q4)", "REQ-003/031",
         1.59, 1.64, 1.84, "static/cyclic; no actuator",
         0.0, 0.0, 0.0, 0.0, 0.0,
         1.59, 1.64, 1.84,
         "No actuator, no reflected inertia; spring-return +-15 deg; placeholder stiffness 10-20 Nm/rad gives 4.6-9.1 deg at 1.59 Nm (ASSUMED, test needed)",
         "PASS as passive concept; stiffness/end-stop to be verified (TEST-004/006)")
# Neck pan / tilt / roll
for j in ["Neck pan", "Neck tilt", "Neck roll"]:
    if j == "Neck roll":
        pk_w, pk_u, pk_c = T_roll_total, T_roll_total * (HEAD_ADVERSE/M_HEAD), T_roll_total * (HEAD_ADVERSE/M_HEAD)
        rw, ru, rc = neck_rms, neck_rms_adv, neck_rms_adv
        holdw, holdu, holdc = neck_static, neck_static_adv, neck_static_adv
        sp_deg = 100.0
    else:
        pk_w, pk_u, pk_c = neck_dyn_hi, neck_dyn_hi * (HEAD_ADVERSE/M_HEAD), neck_dyn_hi * (HEAD_ADVERSE/M_HEAD)
        rw, ru, rc = neck_rms, neck_rms_adv, neck_rms_adv
        holdw, holdu, holdc = neck_static, neck_static_adv, neck_static_adv
        sp_deg = 120.0
    if j == "Neck roll":
        sp_rad = neck_speed_peak_roll  # 20 deg in 0.2 s triangular profile = 3.49 rad/s peak
    else:
        sp_rad = math.radians(sp_deg) * 1.5  # peak = 1.5x average assumed
    add_axis(j, 1, "S1 placeholder 50 g smart servo stall >=0.45-0.50 Nm at 6-8 V (45-55 g)", "REQ-019/023/033",
             pk_w, pk_u, pk_c, "emotion move 0.2-1.0 s; pose hold continuous",
             rw, ru, rc, sp_rad, sp_rad * 60 / (2 * math.pi),
             holdw, holdu, holdc,
             "Gear train/backdrive unknown; rotor + gear ratio missing; head drop 0.118 Nm on power loss -> pinch TEST-002",
             "WITHHELD - continuous torque/speed/backdrive curves missing; stall only")
# Tail
add_axis("Tail wag", 1, "S2 placeholder 40 g micro servo stall >=0.08-0.12 Nm", "REQ-021/033",
         tail_peak_high, tail_peak_high, tail_peak_high,
         "wag 1.5-3 Hz; 10% active assumed; hold spring-centred",
         tail_rms, tail_rms, tail_rms, tail_speed_peak, tail_speed_peak * 60 / (2 * math.pi),
         tail_static, tail_static, tail_static,
         "Spring centres tail; gear backdrive unknown; tip KE <=0.01 J at <=1.0 m/s; L 0.12 m at 3 Hz = 1.19 m/s FAIL",
         "WITHHELD - continuous/speed curves missing; tip-speed vs length conflict")

# Expand paired L/R rows into individual joint rows (14 powered + 2 passive)
expanded = []
for row in axes:
    j = row["joint"]
    if j.endswith("L/R"):
        for side in ("L", "R"):
            r = dict(row)
            r["joint"] = j[:-3] + side
            r["count"] = 1
            expanded.append(r)
    elif "L/R" in j:
        for side in ("L", "R"):
            r = dict(row)
            r["joint"] = j.replace("L/R", side)
            r["count"] = 1
            expanded.append(r)
    else:
        expanded.append(row)
axes = expanded

# ---- Candidate comparison table rows -------------------------------------------
candidates = [
    {"class":"Q1 hip/knee pitch","limiting_req":"REQ-030/032","case":"Stair push + dynamic peak + 1 h mixed",
     "rating_source":"Requirement placeholder only (no vendor datasheet/curve)","derating_basis":"80% of 4-6 Nm cont = 3.2-4.8 Nm; 80% of 15-20 Nm peak = 12-16 Nm; peak <=2 s",
     "demand":"6.25-7.21 Nm quasi-static hold; 9.37-14.42 Nm dynamic peak; RMS 3.85-5.35 Nm",
     "capacity":"3.2-4.8 Nm derated cont; 12-16 Nm derated peak",
     "margin":"Cont: -2.6 to -0.6 Nm at working (FAIL all but top corner); peak: +2.6 to +1.6 Nm working, +0.4 to +1.6 Nm ceiling (PASS top, FAIL lower derated)",
     "limiting_failure":"Continuous stair hold 6.25-7.21 Nm exceeds 4-6 Nm class; thermal curve missing","selection":"WITHHELD"},
    {"class":"Q2 hip roll/yaw","limiting_req":"REQ-030 class/REQ-033","case":"Single-support roll, turn in place",
     "rating_source":"Architecture 0.15 kg class only; rating assumed placeholder","derating_basis":"80% of 5-10 Nm peak = 4-8 Nm; 80% of 1.5-3 Nm cont = 1.2-2.4 Nm",
     "demand":"Roll peak 3.67-4.23 Nm, RMS 1.84-2.13 Nm; yaw peak 2.05-2.37 Nm, RMS 0.65-0.75 Nm",
     "capacity":"4-8 Nm derated peak; 1.2-2.4 Nm derated cont",
     "margin":"Roll peak +0.33 to +3.77 Nm (ceiling lower fails); roll cont -0.64 to +0.27 Nm (lower fails); yaw +1.6 to +5.6 Nm",
     "limiting_failure":"Placeholder class not requirement-derived; roll continuous marginal at ceiling","selection":"WITHHELD"},
    {"class":"Q3 ankle pitch","limiting_req":"REQ-031/032","case":"Stair push, tiptoe, flat stance",
     "rating_source":"REQ-031 peak only; continuous assumed placeholder","derating_basis":"80% of 6-10 Nm peak = 4.8-8 Nm; 80% of 2-4 Nm cont = 1.6-3.2 Nm",
     "demand":"Peak 7.14-8.24 Nm; hourly RMS 1.36-1.57 Nm; stair hold 3.57-4.12 Nm",
     "capacity":"4.8-8 Nm derated peak; 1.6-3.2 Nm derated cont",
     "margin":"Peak -2.34 to +0.86 Nm (lower fails); cont RMS +0.24 to +1.84 Nm (pass); hold +0.38 to -0.92 Nm (ceiling fails)",
     "limiting_failure":"Peak 7.1-8.2 Nm needs upper half of class; mass conflict 0.10 vs 0.20 kg","selection":"WITHHELD"},
    {"class":"S1 neck pan/tilt/roll","limiting_req":"REQ-019/023","case":"Head pose hold, roll 20 deg in 0.2 s",
     "rating_source":"REQ-019 stall >=0.45-0.50 Nm at 6-8 V; no continuous/speed curve","derating_basis":"80% of stall = 0.36-0.40 Nm used as peak proxy (stall is not continuous rating)",
     "demand":"Static 0.118 Nm (adverse 0.141); dynamic 0.235-0.353 Nm (adverse 0.424); roll profile 0.041 Nm recomputed (brief 0.07); RMS 0.171 Nm",
     "capacity":"0.36-0.40 Nm stall-derived peak proxy; continuous unknown",
     "margin":"Dynamic adverse -0.064 to +0.024 Nm at lower/upper stall; working passes; continuous unknown",
     "limiting_failure":"Stall is not a thermal/speed rating; reflected rotor inertia and backdrive unknown","selection":"WITHHELD"},
    {"class":"S2 tail","limiting_req":"REQ-021","case":"Wag +-30 deg at 1.5-3 Hz",
     "rating_source":"REQ-021 stall >=0.08-0.12 Nm; no continuous/speed curve","derating_basis":"80% of stall = 0.064-0.096 Nm peak proxy",
     "demand":"Static 0.011 Nm; peak 0.046-0.086 Nm; RMS 0.019 Nm; tip speed 1.085 m/s at 110 mm/3 Hz",
     "capacity":"0.064-0.096 Nm stall-derived proxy; speed unknown",
     "margin":"Peak +0.018 to +0.050 Nm at upper stall; lower stall fails tip-concentrated case; tip speed +8.5% over 1.0 m/s limit at 110 mm",
     "limiting_failure":"Length-speed conflict at 3 Hz; continuous/speed curves missing","selection":"WITHHELD"},
]

results = {
    "meta": {
        "document": "MDUCK-SIZ-A-001", "revision": "A", "issue_date": "2026-12-20",
        "units": "SI internally; torque Nm, force N, energy J, power W, energy Wh, speed rad/s and rpm",
        "note": "All candidate classes are placeholders; no vendor datasheet/curve values are asserted; selection WITHHELD",
    },
    "inputs": {
        "masses_kg": M_CLASSES, "mass_arch_kg": M_ARCH, "g_m_s2": G,
        "leg_L_m": L, "ankle_h_m": ANKLE_H, "foot_m": [FOOT_L, FOOT_W],
        "hip_m": [HIP_MIN, HIP_MAX], "stair_m": [STAIR_R, STAIR_G],
        "knee_deg": [KNEE_DESIGN_DEG, KNEE_STOP_DEG],
        "push_factor": F_SHARE, "lever_m": LEVER, "dynamic_factor": [DYN_LO, DYN_HI],
        "walk_speed_m_s": V_WALK, "backdrive_max_Nm": BACKDRIVE_MAX, "J_ref_max_kg_m2": J_REF_MAX,
        "bus_V": [V_MIN, V_NOM, V_MAX], "arch_bus_floor_V": V_ARCH_FLOOR,
        "pack_A": [I_PACK_CONT, I_PACK_PULSE], "pack_Wh": [E_PACK_MIN, E_PACK_MAX],
        "DoD": DOD, "eta_pack": [ETA_LO, ETA_HI],
    },
    "geometry": geometry,
    "mass_com": {
        "assumed_com_height_m": round(h_com, 3), "sum_mass_kg": round(com_mass, 2),
        "sensitivity_h_m": [0.20, 0.28],
        "architecture_total_kg": round(sum(M_ARCH_PARTS.values()), 2),
        "brief_total_kg": M_WORK,
        "conflict": "Architecture allocates 6.48 kg (SYS-03 QDD 2.20 kg vs brief 2.59 kg; ankle 2x0.10 vs 2x0.20 kg) and claims +0.02 kg margin to 6.50 kg; brief working budget sums to 6.50 kg (zero margin to target).",
    },
    "load_cases": {
        "stair_push_static_Nm": {k: round(push_static(m), 3) for k, m in M_CLASSES.items()},
        "stair_dynamic_peak_Nm": {k: [round(push_static(m)*DYN_LO, 2), round(push_static(m)*DYN_HI, 2)] for k, m in M_CLASSES.items()},
        "stance_hold_Nm_per_leg": {k: round(stance_hold(m), 3) for k, m in M_CLASSES.items()},
        "stair_rms_Nm": {k: round(rms_stair(m), 2) for k, m in M_CLASSES.items()},
        "mixed_hour_rms_Nm": {k: round(rms_mixed_hour(m), 2) for k, m in M_CLASSES.items()},
        "stair_energy_J_per_step": round(M_WORK * G * STAIR_R, 2),
        "stair_energy_electrical_J_per_step_eta075": round(M_WORK * G * STAIR_R / 0.75, 2),
        "stair_energy_3steps_J_mech": round(3 * M_WORK * G * STAIR_R, 2),
        "stair_avg_power_W_per_step_at_4s_2s": [round(M_WORK * G * STAIR_R / 0.75 / 4.0, 2), round(M_WORK * G * STAIR_R / 0.75 / 2.0, 2)],
        "stair_energy_electrical_3steps_J_eta075": round(3 * M_WORK * G * STAIR_R / 0.75, 2),
    },
    "overturning": {
        "single_foot_half_width_m": support_single_half_w, "single_foot_half_length_m": support_single_half_l,
        "margin_target_m": margin_target, "max_lateral_com_offset_m": max_lateral_off, "max_long_com_offset_m": max_long_off,
        "h_com_m": round(h_com, 3),
        "tip_force_edge_working_N": round(F_tip_edge_work, 2),
        "tip_force_15mm_margin_working_N": round(F_tip_margin_work, 2),
        "tip_force_edge_upper_N": round(F_tip_edge_upper, 2),
        "tip_force_15mm_margin_upper_N": round(F_tip_margin_upper, 2),
        "tip_force_edge_ceiling_N": round(F_tip_edge_ceil, 2),
        "tip_energy_to_edge_J": round(E_tip_work, 3),
        "tip_energy_15mm_reserve_J": round(E_margin_work, 3),
        "KE_walk_working_J": round(ke_walk, 3), "KE_walk_upper_J": round(ke_walk_upper, 3), "KE_walk_ceiling_J": round(ke_walk_ceil, 3),
        "KE_over_tip_energy_ratio": round(ke_walk / E_tip_work, 2),
        "stop_decel_assumed_m_s2": a_stop, "stop_distance_m": round(d_stop, 3),
        "reaction_travel_m": round(d_react, 3), "total_stop_travel_m": round(d_stop_total, 3),
        "available_0p5m_margin_m": round(0.5 - d_stop_total, 3),
        "stop_force_N": round(F_stop, 2), "required_mu": round(mu_stop, 3), "stop_power_W": round(P_stop, 2),
        "sensitivity_tip_force_edge_N_h020_h028": [round(tip_force(M_WORK, support_single_half_w, 0.20), 2), round(tip_force(M_WORK, support_single_half_w, 0.28), 2)],
        "sensitivity_tip_force_15mm_N_h020_h028": [round(tip_force(M_WORK, max_lateral_off, 0.20), 2), round(tip_force(M_WORK, max_lateral_off, 0.28), 2)],
    },
    "power_energy": {
        "P_out_nominal_W": [P_OUT_NOM_LO, P_OUT_NOM_HI], "P_out_low_W": [P_OUT_LOW, P_OUT_NOM_HI - 8.0], "P_out_heavy_W": P_OUT_HEAVY,
        "P_pack_nominal_W": [round(x, 2) for x in P_PACK_NOM],
        "P_pack_low_W": [round(x, 2) for x in P_PACK_LOW],
        "P_pack_heavy_W": [round(x, 2) for x in P_PACK_HEAVY],
        "pack_required_Wh_80pct": {"nominal": [round(P_PACK_NOM[0] / DOD, 1), round(P_PACK_NOM[1] / DOD, 1)],
                                    "heavy": [round(P_PACK_HEAVY[0] / DOD, 1), round(P_PACK_HEAVY[1] / DOD, 1)],
                                    "low": [round(P_PACK_LOW[0] / DOD, 1), round(P_PACK_LOW[1] / DOD, 1)]},
        "runtime_h_at_80pct": {"nominal": [round(x, 2) for x in runtime(E_USABLE_MIN, E_USABLE_MAX, P_PACK_NOM[0], P_PACK_NOM[1])],
                               "heavy": [round(x, 2) for x in runtime(E_USABLE_MIN, E_USABLE_MAX, P_PACK_HEAVY[0], P_PACK_HEAVY[1])],
                               "low": [round(x, 2) for x in runtime(E_USABLE_MIN, E_USABLE_MAX, P_PACK_LOW[0], P_PACK_LOW[1])]},
        "avg_current_A": {
            "nominal": {str(v): [round(cur(P_PACK_NOM[0], v), 2), round(cur(P_PACK_NOM[1], v), 2)] for v in (V_MIN, V_NOM, V_MAX)},
            "heavy": {str(v): [round(cur(P_PACK_HEAVY[0], v), 2), round(cur(P_PACK_HEAVY[1], v), 2)] for v in (V_MIN, V_NOM, V_MAX)},
            "low": {str(v): [round(cur(P_PACK_LOW[0], v), 2), round(cur(P_PACK_LOW[1], v), 2)] for v in (V_MIN, V_NOM, V_MAX)},
        },
        "used_DoD_at_1h_90_100Wh_pct": {
            "nominal": [round(100.0 * P_PACK_NOM[0] / E_PACK_MAX, 1), round(100.0 * P_PACK_NOM[1] / E_PACK_MIN, 1)],
            "heavy": [round(100.0 * P_PACK_HEAVY[0] / E_PACK_MAX, 1), round(100.0 * P_PACK_HEAVY[1] / E_PACK_MIN, 1)],
        },
        "rails": rails,
        "inrush_assumed": inrush,
        "regen": regen,
        "events": {"0p5m_sep_available_m": 0.5, "stop_travel_m": round(d_stop_total, 3), "slope_limit_deg": 5.0},
    },
    "architecture_consistency": {
        "arch_mass_allocation_kg": round(sum(M_ARCH_PARTS.values()), 2), "arch_mass_parts": M_ARCH_PARTS,
        "brief_working_mass_kg": M_WORK, "arch_margin_to_6p5_kg": round(M_WORK - M_ARCH, 2),
        "qdd_alloc_kg": M_ARCH_PARTS["SYS-03"], "brief_actuators_kg": 2.59,
        "arch_avg_A": I_ARCH_AVG, "arch_peak_A": I_ARCH_PEAK,
        "arch_avg_power_W": {str(v): round(p, 1) for v, p in P_ARCH_AVG.items()},
        "arch_peak_power_W": {str(v): round(p, 1) for v, p in P_ARCH_PEAK.items()},
        "arch_peak_at_24V_W": round(P_PEAK_AT_24, 1),
        "arch_peak_current_constP_A": {str(v): round(i, 2) for v, i in I_ARCH_PEAK_CONSTP.items()},
        "arch_runtime": {k: [round(x, 2) for x in v] if isinstance(v, tuple) else round(v, 1) for k, v in runtime_arch.items()},
        "nominal_avg_current_A_at_22p2": [round(cur(P_PACK_NOM[0], V_NOM), 2), round(cur(P_PACK_NOM[1], V_NOM), 2)],
        "arch_avg_exceeds_nominal_by_factor": round(I_ARCH_AVG / cur(P_PACK_NOM[1], V_NOM), 2),
        "pack_cont_derated_A": I_PACK_CONT * DERATE, "pack_pulse_derated_A": I_PACK_PULSE * DERATE,
        "peak_margin_raw_A": round(I_PACK_PULSE - I_ARCH_PEAK, 2),
        "peak_margin_derated_A": round(I_PACK_PULSE * DERATE - I_ARCH_PEAK, 2),
        "peak_current_at_19p8_constP_A": round(I_ARCH_PEAK_CONSTP[V_MIN], 2),
        "peak_current_at_18p0_constP_A": round(I_ARCH_PEAK_CONSTP[V_ARCH_FLOOR], 2),
        "walking_peak_current_A_150_250W_at_19p8": [round(150/V_MIN, 2), round(250/V_MIN, 2)],
        "walking_peak_current_A_150_250W_at_25p2": [round(150/V_MAX, 2), round(250/V_MAX, 2)],
        "conflicts": [
            "Mass: architecture 6.48 kg vs brief/REQ-010 6.50 kg working; SYS-03 QDD 2.20 vs brief 2.59 kg; +0.02 kg margin is allocation-dependent.",
            "24 V average: 5.1 A = 113.2 W at 22.2 V; 1 h needs 113.2 Wh (141.5 Wh pack at 80% DoD) vs REQ-034 35.6-36.1 Wh and 90-100 Wh pack; runtime at 80% DoD 0.64-0.71 h (38-42 min) at 22.2 V.",
            "24 V peak: 21.2 A at 24 V = 508.8 W; 25 A raw pulse margin 3.8 A (15.2%), 80% derated 20 A fails by 1.2 A; at 19.8 V constant power 25.70 A exceeds 25 A; at 18.0 V 28.27 A.",
            "Bus floor: architecture 18.0-25.2 V vs sizing basis 19.8-25.2 V (6S 3.3-4.2 V/cell); currents +10% at 18.0 V.",
            "Rails: 12 V 1.6 A vs 2.0 A is exactly 80% (zero derate margin); servo 5.3 A vs 6.0 A is 88% (derated 4.8 A fails by 0.5 A); 5 V 1.0 A is 50% (pass).",
            "Heavy case: 65 W output = 76.5-86.7 W pack; at 80% DoD needs 95.6-108.3 Wh, so 100 Wh pack only passes if eta>=0.81; 90 Wh fails; load shedding needed.",
        ],
    },
    "power_loss": {
        "fold_drop_h_m": round(fold_drop_h, 3), "gravitational_energy_J": round(E_fold_grav, 2),
        "friction_dissipation_J_at_0p5Nm": round(W_friction_fold, 2),
        "residual_kinetic_energy_J": round(E_fold_kin, 2), "equivalent_speed_m_s": round(v_fold_equiv, 2),
        "reflected_inertia_energy_bound_J": round(J_energy_bound, 5),
        "reflected_inertia_energy_geared_C_J": round(J_energy_geared, 4),
        "geared_to_QDD_ratio": round(G_EARED / J_REF_MAX, 1),
        "note": "Backdrive <=0.5 Nm cannot hold 6.25 Nm stair pose; fold friction dissipates only ~3 J of ~9.9 J gravitational drop.",
    },
    "per_axis": axes,
    "candidates": candidates,
    "sensitivity": {},
}

# Fill sensitivity with a few key numbers used in section 5
results["sensitivity"] = {
    "com_height_m_0p20_tip_force_edge_N": round(tip_force(M_WORK, support_single_half_w, 0.20), 2),
    "com_height_m_0p28_tip_force_edge_N": round(tip_force(M_WORK, support_single_half_w, 0.28), 2),
    "com_height_m_0p20_tip_force_15mm_N": round(tip_force(M_WORK, max_lateral_off, 0.20), 2),
    "com_height_m_0p28_tip_force_15mm_N": round(tip_force(M_WORK, max_lateral_off, 0.28), 2),
    "mass_ceiling_torque_Nm": round(push_static(M_CEIL), 2),
    "mass_ceiling_peak_Nm": round(dyn_peak(M_CEIL), 2),
    "tail_length_max_m_for_1m_s_at_3Hz": round(tail_L_max_for_1ms, 4),
    "tail_tip_speed_m_s_L100_L110_L120": [round(tail_tip_speed_at(L), 3) for L in (0.10, 0.11, 0.12)],
    "tail_freq_max_Hz_at_L120": round(1.0 / (2 * math.pi * tail_amp * 0.12), 2),
    "neck_roll_recomputed_Nm": round(T_roll_total, 3),
    "neck_roll_brief_Nm": 0.07,
    "neck_roll_discrepancy_Nm": round(0.07 - T_roll_total, 3),
    "stair_torque_recomputed_Nm": round(push_static(M_WORK), 2),
    "stair_torque_brief_Nm": 6.3,
    "stair_torque_discrepancy_Nm": round(6.3 - push_static(M_WORK), 2),
    "stair_energy_recomputed_J": round(M_WORK * G * STAIR_R, 2),
    "stair_energy_sensitivity_7p5kg_J": round(M_CEIL * G * STAIR_R, 2),
    "H_req_recomputed_mm": round(H_req * 1000, 2),
    "H_req_brief_mm": 315.8,
    "H_req_discrepancy_mm": round(315.8 - H_req * 1000, 3),
    "heavy_runtime_at_eta075_h": round(E_USABLE_MIN / P_PACK_HEAVY[1], 2),
    "heavy_runtime_at_eta085_h": round(E_USABLE_MAX / P_PACK_HEAVY[0], 2),
    "architecture_avg_runtime_at_22p2_h": [round(x, 2) for x in runtime_arch["at_22p2_80pct"]],
}

(HERE / "results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")

# CSV of per-axis results
csv_fields = list(axes[0].keys())
with (HERE / "results.csv").open("w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=csv_fields, quoting=csv.QUOTE_ALL)
    w.writeheader()
    for row in axes:
        w.writerow(row)

# ---- Boundary / load-case sketch SVG ------------------------------------------
def f(x): return f"{x:.1f}"
svg = f'''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1180" height="760" viewBox="0 0 1180 760" role="img" aria-label="micro-duck sizing boundary and load-case sketch">
  <title>micro-duck MDUCK-SIZ-A-001 Rev A — sizing boundary and load-case sketch (schematic, not to scale)</title>
  <style>
    text {{ font-family: -apple-system, Helvetica, Arial, sans-serif; fill: #1b1f23; }}
    .t {{ font-size: 14px; }} .s {{ font-size: 11px; fill: #4a5158; }}
    .h {{ font-size: 16px; font-weight: 700; }} .b {{ font-size: 12px; font-weight: 700; }}
    .dash {{ stroke-dasharray: 5 4; fill: none; }}
    .arrow {{ marker-end: url(#ah); stroke: #b3261e; stroke-width: 2; fill: none; }}
    .force {{ marker-end: url(#ahb); stroke: #1f5fa8; stroke-width: 2.5; fill: none; }}
  </style>
  <defs>
    <marker id="ah" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#b3261e"/></marker>
    <marker id="ahb" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#1f5fa8"/></marker>
  </defs>
  <rect x="8" y="8" width="1164" height="744" rx="10" fill="#fbfcfd" stroke="#c9d1d9"/>
  <text x="28" y="36" class="h">micro-duck Option A — sizing boundary and load-case sketch</text>
  <text x="28" y="56" class="s">MDUCK-SIZ-A-001 Rev A · 2026-12-20 · schematic (not to scale) · assumptions labelled · no measured data</text>

  <!-- LEFT: stair free body -->
  <rect x="24" y="76" width="548" height="644" rx="8" fill="#ffffff" stroke="#d7dee5"/>
  <text x="40" y="100" class="b">A. Stair geometry, support polygon and free body (REQ-003/005/007/008)</text>

  <!-- stair steps -->
  <path d="M 60 640 L 200 640 L 200 520 L 340 520 L 340 400 L 480 400 L 480 280 L 548 280" fill="none" stroke="#8a949e" stroke-width="2"/>
  <rect x="60" y="640" width="488" height="18" fill="#eaeef1"/>
  <text x="70" y="682" class="s">rise R = 180 mm · going G = 280 mm · ≥3 steps · quasi-static 2–4 s/step</text>

  <!-- leg on step: hip at (300, 300) scaled: 140 mm = 110 px, foot 120x80 -->
  <!-- stance foot on upper tread y=400, foot height ~14px; ankle 40mm above sole = 31px -->
  <!-- make simple two-link leg from hip (330, 250) to knee (395, 350) to ankle (330, 445)? use scale 0.8 px/mm -->
  <line x1="330" y1="250" x2="398" y2="352" stroke="#1b1f23" stroke-width="7" stroke-linecap="round"/>
  <line x1="398" y1="352" x2="330" y2="445" stroke="#1b1f23" stroke-width="7" stroke-linecap="round"/>
  <circle cx="330" cy="250" r="9" fill="#e07b00" stroke="#1b1f23" stroke-width="2"/>
  <circle cx="398" cy="352" r="9" fill="#e07b00" stroke="#1b1f23" stroke-width="2"/>
  <circle cx="330" cy="445" r="8" fill="#f2c94c" stroke="#1b1f23" stroke-width="2"/>
  <!-- foot on tread y=400 -->
  <rect x="276" y="386" width="108" height="14" rx="5" fill="#f2994a" stroke="#1b1f23" stroke-width="2"/>
  <text x="338" y="242" class="s">hip (H = 315.8–320 mm)</text>
  <text x="405" y="345" class="s">knee ≤140° (stop 145°)</text>
  <text x="338" y="462" class="s">ankle axis 40 mm</text>
  <text x="240" y="378" class="s">foot 120 × 80 mm</text>
  <!-- COM -->
  <circle cx="330" cy="190" r="7" fill="#1f5fa8"/>
  <line x1="330" y1="190" x2="330" y2="380" class="dash" stroke="#1f5fa8"/>
  <text x="342" y="186" class="s">COM (assumed h=0.243 m)</text>
  <line x1="330" y1="190" x2="330" y2="245" class="force"/>
  <text x="270" y="218" class="s">W = m g</text>
  <text x="205" y="204" class="s">6.50 kg → 63.8 N</text>
  <!-- support polygon and margin -->
  <rect x="276" y="386" width="108" height="14" fill="none" stroke="#1f5fa8" stroke-width="1.5" class="dash"/>
  <text x="392" y="398" class="s">support patch 120×80</text>
  <text x="392" y="414" class="s">single foot: ±40 mm half-width</text>
  <text x="392" y="430" class="s">COM offset ≤25 mm keeps 15 mm margin</text>
  <!-- torque arc at knee -->
  <path d="M 376 330 A 28 28 0 0 1 418 348" fill="none" stroke="#b3261e" stroke-width="2" marker-end="url(#ah)"/>
  <text x="430" y="322" class="s">M_push = 0.7 m g ℓ = 6.25 Nm</text>
  <text x="430" y="338" class="s">dynamic 1.5–2.0× → 9.4–12.5 Nm</text>

  <!-- geometry equations box -->
  <rect x="44" y="492" width="508" height="104" rx="6" fill="#f6f8fa" stroke="#d7dee5"/>
  <text x="56" y="512" class="b">Geometry closure (brief §7.1 recomputed):</text>
  <text x="56" y="532" class="t">d = 2L cos(φ/2) = 2×140×cos70° = 95.8 mm</text>
  <text x="56" y="552" class="t">H_req = 180 + 40 + 95.8 = 315.8 mm; straight leg 320.0 mm (+4.2 mm)</text>
  <text x="56" y="572" class="t">10° tiptoe +13.9 mm → 333.9 mm (+18.1 mm); neutral H=305 mm</text>
  <text x="56" y="590" class="s">Swing clearance ≥5 mm, nosing ≤15 mm and 180 poses are verified by EXP-01 (NOT RUN).</text>

  <!-- tip-over callout -->
  <rect x="44" y="608" width="508" height="92" rx="6" fill="#fff7f5" stroke="#e6b8ae"/>
  <text x="56" y="628" class="b">Overturning / push (separate from joint torque):</text>
  <text x="56" y="648" class="t">F_tip = m g d / h = 63.8×0.040/0.243 = 10.5 N (edge); 6.6 N preserves 15 mm margin</text>
  <text x="56" y="668" class="t">KE(0.3 m/s) = ½×6.5×0.3² = 0.29 J vs tip energy to edge 0.21 J</text>
  <text x="56" y="686" class="s">h_COM is an allocation estimate (±0.04 m); TEST-005/006 must measure push and stair stability.</text>

  <!-- RIGHT: power boundary -->
  <rect x="592" y="76" width="564" height="644" rx="8" fill="#ffffff" stroke="#d7dee5"/>
  <text x="608" y="100" class="b">B. Power and energy boundary at voltage extremes (REQ-034/035/041)</text>

  <!-- pack -->
  <rect x="620" y="150" width="166" height="112" rx="8" fill="#e8f1fb" stroke="#1f5fa8" stroke-width="2"/>
  <text x="634" y="176" class="b">6S Li-ion pack</text>
  <text x="634" y="196" class="t">90–100 Wh · 4.0–4.5 Ah</text>
  <text x="634" y="214" class="t">19.8–25.2 V (22.2 nom)</text>
  <text x="634" y="232" class="t">15 A cont / 25 A pulse</text>
  <text x="634" y="250" class="s">≈0.80 kg · BMS + fuse</text>
  <!-- bus -->
  <line x1="786" y1="206" x2="852" y2="206" stroke="#1b1f23" stroke-width="3"/>
  <text x="792" y="196" class="s">24 V bus</text>
  <text x="792" y="228" class="s">fused</text>
  <rect x="852" y="170" width="120" height="72" rx="6" fill="#fff3e0" stroke="#e07b00" stroke-width="2"/>
  <text x="864" y="194" class="b">24 V bus</text>
  <text x="864" y="212" class="s">18.0–25.2 V arch</text>
  <text x="864" y="228" class="s">19.8–25.2 V basis</text>

  <!-- converters and rails -->
  <rect x="620" y="310" width="150" height="86" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="632" y="332" class="b">12 V rail</text>
  <text x="632" y="350" class="t">1.6 A / 2.0 A limit</text>
  <text x="632" y="368" class="s">19.2 W out · η≈0.90</text>
  <text x="632" y="384" class="s">input 0.85–1.08 A</text>

  <rect x="620" y="414" width="150" height="86" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="632" y="436" class="b">5 V rail</text>
  <text x="632" y="454" class="t">1.0 A / 2.0 A limit</text>
  <text x="632" y="472" class="s">5.0 W out · η≈0.90</text>
  <text x="632" y="488" class="s">input 0.22–0.28 A</text>

  <rect x="620" y="518" width="150" height="86" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="632" y="540" class="b">6–8 V servo rail</text>
  <text x="632" y="558" class="t">5.3 A / 6.0 A limit</text>
  <text x="632" y="576" class="s">42.4 W at 8 V · η≈0.90</text>
  <text x="632" y="592" class="s">input 1.87–2.38 A</text>

  <!-- loads -->
  <rect x="840" y="300" width="300" height="104" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="852" y="322" class="b">Jetson Orin Nano Super 8 GB</text>
  <text x="852" y="340" class="t">7–25 W modes · 15 W nominal</text>
  <text x="852" y="358" class="s">carrier/sensors/audio/character</text>
  <text x="852" y="376" class="s">15 W profile total output 35.6–36.1 W</text>
  <text x="852" y="394" class="s">heavy 65 W · EXP-04 NOT RUN</text>

  <rect x="840" y="424" width="300" height="96" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="852" y="446" class="b">Legs (10 QDD, direct 24 V)</text>
  <text x="852" y="464" class="t">Architecture avg 3.5 A / peak 18.0 A</text>
  <text x="852" y="482" class="s">= 77.7 W avg at 22.2 V vs brief 15–20 W motion</text>
  <text x="852" y="500" class="s">stair energy 15.3 J/step → 3.8–7.7 W average</text>

  <rect x="840" y="540" width="300" height="92" rx="6" fill="#f6f8fa" stroke="#8a949e"/>
  <text x="852" y="562" class="b">Character + services</text>
  <text x="852" y="580" class="t">neck 3×50 g · tail 40 g · eye ring ≤0.35 A</text>
  <text x="852" y="598" class="s">iris display 1.28 in · camera · audio</text>
  <text x="852" y="616" class="s">character energy +0.3–0.8 W (+0.3–0.8 Wh/h)</text>

  <!-- connectors -->
  <line x1="770" y1="353" x2="840" y2="353" stroke="#8a949e" stroke-width="1.5" class="dash"/>
  <line x1="770" y1="458" x2="840" y2="458" stroke="#8a949e" stroke-width="1.5" class="dash"/>
  <line x1="770" y1="562" x2="840" y2="562" stroke="#8a949e" stroke-width="1.5" class="dash"/>
  <line x1="912" y1="242" x2="912" y2="300" stroke="#1b1f23" stroke-width="2"/>
  <line x1="912" y1="404" x2="912" y2="424" stroke="#8a949e" stroke-width="1.5" class="dash"/>
  <line x1="972" y1="242" x2="972" y2="540" stroke="#8a949e" stroke-width="1.5" class="dash"/>

  <!-- balance box -->
  <rect x="608" y="632" width="532" height="70" rx="6" fill="#fff7f5" stroke="#e6b8ae"/>
  <text x="620" y="652" class="b">Flagged conflicts (see §5):</text>
  <text x="620" y="670" class="s">• 5.1 A avg = 113 W at 22.2 V → 38–42 min at 80% DoD, not 60 min (REQ-034)</text>
  <text x="620" y="686" class="s">• 21.2 A peak = 509 W at 24 V → 25.7 A at 19.8 V &gt; 25 A pulse; 12 V rail at 80% limit</text>
</svg>
'''
(HERE / "boundary-load-case-sketch.svg").write_text(svg, encoding="utf-8")

print("wrote", HERE / "results.json", HERE / "results.csv", HERE / "boundary-load-case-sketch.svg")
