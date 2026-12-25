// Power distribution for a shop plan: checks the site supply, the load schedule and every circuit.
// Everything is O(n) table arithmetic in plain TypeScript; no time stepping, field solve or matrix is needed.
import { finding, type Finding } from "../finding";
import { AMPACITY, BREAKERS, CABLE_MENU, DEFAULT_CONTROL_LOADS, DEFAULT_SAFETY_LOADS, defaultUtilities, GROUP_LABELS, POWER_GROUPS, type DoorItem, type GroupId, type LoadEntry, type Phase, type PowerModule, type ShopPlan, type Starter } from "../../shop/plan";

const S3 = Math.sqrt(3);
const PH: ("L1" | "L2" | "L3")[] = ["L1", "L2", "L3"];
const STARTERS: Starter[] = ["dol", "soft", "vsd", "servo", "none"];
const PHASES: Phase[] = ["L1", "L2", "L3", "3ph"];
const REQUIRED_DOORS: DoorItem[] = ["main_switch", "door_disconnect"];

const round = (x: number, d: number) => {
  const f = 10 ** d;
  return Math.round((x + Math.sign(x) * 1e-12) * f) / f;
};
const r6 = (x: number) => round(x, 6);
const r4 = (x: number) => round(x, 4);
const f2 = (x: number) => (Number.isFinite(x) ? (Math.abs(x) < 0.005 ? 0 : x).toFixed(2) : "∞");

type Cfg = {
  service_volts: number;
  service_amps: number;
  pf: number;
  connected_target_kw: number;
  connected_max_kw: number;
  start_factor_dol: number;
  start_factor_soft: number;
  start_factor_vsd: number;
  start_factor_servo: number;
  derate: number;
  rho_cu: number;
  vd_limit_pct: number;
  vd_lighting_limit_pct: number;
  imbalance_max_pct: number;
  panel_ways: number;
  spare_ways_min_pct: number;
  door_items: DoorItem[];
  control_loads: LoadEntry[];
  safety_loads: LoadEntry[];
  psu_control_24v_a: number;
  psu_safety_24v_a: number;
  solar_kwp: number;
  solar_target_kwp: number;
  solar_kwh_yr: number;
  run_kw: number;
  run_h: number;
  estop_relay_monitored: boolean;
  start_interlock_kw: number;
  feeder_ways: number;
  ampacity_a: Record<string, number>;
};

type Mod = PowerModule & { starter: Starter; estop: boolean; isolator: boolean; meter: boolean };

export type LoadScheduleRow = {
  module: string;
  name: string;
  group: GroupId;
  connectedKw: number;
  diversifiedKw: number;
  phase: Phase;
  currentA: number;
  breakerA: number;
  cableMm2: number;
  lengthM: number;
  ampacityA: number;
  dropV: number;
  dropPct: number;
  starter: Starter;
  estop: boolean;
  isolator: boolean;
  meter: boolean;
};

export type LoadSchedule = {
  groups: { group: GroupId; label: string; modules: number; connectedKw: number; diversifiedKw: number; kva: number }[];
  rows: LoadScheduleRow[];
  totals: {
    connectedKw: number;
    diversifiedKw: number;
    kva: number;
    phaseKva: { L1: number; L2: number; L3: number };
    maxDemandA: number;
    lineCurrentA: number;
    phaseImbalancePct: number;
  };
  service: { amps: number; volts: number; kva: number; kw: number };
  heatKw: { low: number; high: number };
  start: { module: string; totalA: number; factor: number } | null;
};

export type SingleLineNodeKind = "supply" | "main-switch" | "meter" | "door-disconnect" | "bus" | "breaker" | "cable" | "isolator" | "sub-meter" | "module" | "psu" | "control-load" | "safety-load" | "safety-relay" | "estop" | "safe-output" | "maintained-supply";

export type SingleLineNode = {
  id: string;
  kind: SingleLineNodeKind;
  label: string;
  module?: string;
  phase?: Phase;
  rating?: number;
  detail?: string;
};

export type SingleLineEdge = {
  from: string;
  to: string;
  fn: string;
  phase?: Phase;
  currentA?: number;
  cableMm2?: number;
  lengthM?: number;
  breakerA?: number;
  label: string;
};

export type SingleLine = { nodes: SingleLineNode[]; edges: SingleLineEdge[]; notes: string[] };

export type PowerPlot = NonNullable<Finding["plots"]>[number];

export type PowerResult = {
  findings: Finding[];
  schedule: LoadSchedule;
  singleLine: SingleLine;
  plots?: PowerPlot[];
};

export type PowerChange = Record<string, number | string | boolean | string[] | LoadEntry[] | null | undefined>;

type CalcRow = {
  m: Mod;
  ib: number;
  inA: number;
  iz: number;
  dv: number;
  dp: number;
  dropLimit: number;
  lighting: boolean;
  divP: { L1: number; L2: number; L3: number };
  row: LoadScheduleRow;
};

type Offender = { row: CalcRow; kind: "over-iz" | "under-ib"; value: number; limit: number; margin: number };

type AmpState = { ok: boolean; worst: CalcRow; value: number; limit: number; offenders: Offender[] };
type DropState = { worst: CalcRow; value: number; limit: number; margin: number };
type StartState = { module: string; totalA: number; factor: number } | null;

type Metrics = {
  cfg: Cfg;
  mods: Mod[];
  calc: CalcRow[];
  rows: LoadScheduleRow[];
  groups: LoadSchedule["groups"];
  totalConn: number;
  totalDiv: number;
  phaseKva: { L1: number; L2: number; L3: number };
  phaseCur: { L1: number; L2: number; L3: number };
  maxDemandA: number;
  lineCurrentA: number;
  imbalancePct: number;
  idle: boolean;
  serviceKva: number;
  serviceKw: number;
  start: StartState;
  amp: AmpState;
  drop: DropState;
  controlTotal: number;
  safetyTotal: number;
  controlMargin: number;
  safetyMargin: number;
  estopCovered: number;
  isolatorCovered: number;
  meterCovered: number;
  missingEstop: string[];
  missingIsolator: string[];
  missingMeter: string[];
  waysOccupied: number;
};

function normalizeLoads(v: unknown, fallback: LoadEntry[], field: string): LoadEntry[] {
  if (v === undefined) return fallback.map((x) => ({ ...x }));
  if (Array.isArray(v)) {
    return v.map((e, i) => {
      if (!e || typeof e !== "object") throw new Error(field + "[" + i + "]: each load needs a name and amps");
      const name = (e as { name?: unknown }).name;
      const amps = (e as { amps?: unknown }).amps;
      if (typeof name !== "string" || !name.trim()) throw new Error(field + "[" + i + "]: name is missing");
      if (typeof amps !== "number" || !Number.isFinite(amps) || amps < 0) throw new Error(field + "[" + i + "] (" + name + "): amps must be 0 or more");
      return { name, amps };
    });
  }
  if (v && typeof v === "object") {
    return Object.entries(v as Record<string, unknown>).map(([name, amps]) => {
      if (typeof amps !== "number" || !Number.isFinite(amps) || amps < 0) throw new Error(field + " (" + name + "): amps must be 0 or more");
      return { name, amps };
    });
  }
  throw new Error(field + ": must be a list of loads");
}

function resolve(plan: ShopPlan): Cfg {
  if (!plan || typeof plan !== "object") throw new Error("plan: missing shop plan");
  if (!Array.isArray(plan.modules)) throw new Error("modules: missing module list");
  if (plan.modules.length === 0) throw new Error("modules: the module list is empty");
  const rawU = plan.utilities;
  if (!rawU || typeof rawU !== "object") throw new Error("utilities: missing utilities settings");
  const ru = rawU as Record<string, unknown>;
  const sa = ru.service_amps;
  if (typeof sa !== "number" || !Number.isFinite(sa) || sa <= 0) {
    throw new Error("service amps (service_amps) must be a positive number; got " + String(sa));
  }
  if (ru.service_phases !== undefined && ru.service_phases !== 3) throw new Error("service_phases: the service is fixed at 3 phases");
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(ru)) if (v !== undefined) clean[k] = v;
  const d = defaultUtilities() as Record<string, unknown>;
  const u: Record<string, unknown> = { ...d, ...clean };

  const pos = (key: string, v: unknown, allowZero = false): number => {
    if (typeof v !== "number" || !Number.isFinite(v) || (allowZero ? v < 0 : v <= 0)) {
      throw new Error(key + " must be " + (allowZero ? "0 or more" : "greater than 0") + "; got " + String(v));
    }
    return v;
  };

  const service_volts = pos("service_volts", u.service_volts);
  const pf = pos("pf (power factor)", u.pf);
  if (pf > 1) throw new Error("pf (power factor) must be 1 or less; got " + String(pf));
  const connected_target_kw = pos("connected_target_kw", u.connected_target_kw);
  const connected_max_kw = pos("connected_max_kw", u.connected_max_kw);
  const start_factor_dol = pos("start_factor_dol", u.start_factor_dol);
  const start_factor_soft = pos("start_factor_soft", u.start_factor_soft);
  const start_factor_vsd = pos("start_factor_vsd", u.start_factor_vsd);
  const start_factor_servo = pos("start_factor_servo", u.start_factor_servo);
  const derate = pos("derate", u.derate);
  if (derate > 1) throw new Error("derate must be 1 or less; got " + String(derate));
  const rho_cu = pos("rho_cu", u.rho_cu);
  const vd_limit_pct = pos("vd_limit_pct", u.vd_limit_pct);
  const vd_lighting_limit_pct = pos("vd_lighting_limit_pct", u.vd_lighting_limit_pct);
  const imbalance_max_pct = pos("imbalance_max_pct", u.imbalance_max_pct);
  const panel_ways = pos("panel_ways", u.panel_ways);
  if (!Number.isInteger(panel_ways)) throw new Error("panel_ways must be a whole number; got " + String(panel_ways));
  const spare_ways_min_pct = pos("spare_ways_min_pct", u.spare_ways_min_pct, true);
  if (spare_ways_min_pct > 100) throw new Error("spare_ways_min_pct must be 100 or less");
  if (!Array.isArray(u.door_items)) throw new Error("door_items: must be a list");
  const door_items: DoorItem[] = [];
  for (const x of u.door_items) {
    if (x !== "main_switch" && x !== "door_disconnect") throw new Error('door_items: unknown item "' + String(x) + '"');
    if (!door_items.includes(x)) door_items.push(x);
  }
  const control_loads = normalizeLoads(u.control_loads, DEFAULT_CONTROL_LOADS, "control_loads");
  const safety_loads = normalizeLoads(u.safety_loads, DEFAULT_SAFETY_LOADS, "safety_loads");
  const psu_control_24v_a = pos("psu_control_24v_a (24 V control PSU rating)", u.psu_control_24v_a);
  const psu_safety_24v_a = pos("psu_safety_24v_a (24 V safety PSU rating)", u.psu_safety_24v_a);
  const solar_kwp = pos("solar_kwp", u.solar_kwp, true);
  const solar_target_kwp = pos("solar_target_kwp", u.solar_target_kwp, true);
  const solar_kwh_yr = pos("solar_kwh_yr", u.solar_kwh_yr, true);
  const run_kw = pos("run_kw", u.run_kw);
  const run_h = pos("run_h", u.run_h);
  if (typeof u.estop_relay_monitored !== "boolean") throw new Error("estop_relay_monitored must be true or false");
  const start_interlock_kw = pos("start_interlock_kw", u.start_interlock_kw ?? 0, true);
  const feederWaysRaw = u.feeder_ways ?? 0;
  if (typeof feederWaysRaw !== "number" || !Number.isInteger(feederWaysRaw) || feederWaysRaw < 0) throw new Error("feeder_ways must be a whole number of 0 or more");
  const feeder_ways = feederWaysRaw;

  const amp: Record<string, number> = {};
  for (const [k, v] of Object.entries(AMPACITY)) amp[k] = v;
  if (ru.ampacity_a !== undefined) {
    if (!ru.ampacity_a || typeof ru.ampacity_a !== "object" || Array.isArray(ru.ampacity_a)) throw new Error("ampacity_a must be a table by mm²");
    for (const [k, v] of Object.entries(ru.ampacity_a as Record<string, unknown>)) {
      if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) throw new Error("ampacity_a[" + k + "] must be greater than 0");
      amp[String(Number(k))] = v;
    }
  }

  return {
    service_volts,
    service_amps: sa,
    pf,
    connected_target_kw,
    connected_max_kw,
    start_factor_dol,
    start_factor_soft,
    start_factor_vsd,
    start_factor_servo,
    derate,
    rho_cu,
    vd_limit_pct,
    vd_lighting_limit_pct,
    imbalance_max_pct,
    panel_ways,
    spare_ways_min_pct,
    door_items,
    control_loads,
    safety_loads,
    psu_control_24v_a,
    psu_safety_24v_a,
    solar_kwp,
    solar_target_kwp,
    solar_kwh_yr,
    run_kw,
    run_h,
    estop_relay_monitored: u.estop_relay_monitored as boolean,
    start_interlock_kw,
    feeder_ways,
    ampacity_a: amp,
  };
}

function normalizeModules(plan: ShopPlan): Mod[] {
  const seen = new Set<string>();
  return plan.modules.map((m, i) => {
    if (!m || typeof m !== "object") throw new Error("modules[" + i + "]: must be an object");
    const id = m.id;
    if (typeof id !== "string" || !id.trim()) throw new Error("modules[" + i + "]: id is missing");
    if (seen.has(id)) throw new Error('duplicate module id "' + id + '"');
    seen.add(id);
    if (typeof m.name !== "string" || !m.name.trim()) throw new Error('module "' + id + '": name is missing');
    if (!Object.hasOwn(GROUP_LABELS, m.group)) {
      throw new Error('module "' + id + '": unknown load group "' + String(m.group) + '"');
    }
    if (!PHASES.includes(m.phase)) {
      throw new Error('module "' + id + '": unknown phase "' + String(m.phase) + '" (use 3ph, L1, L2 or L3)');
    }
    const starter: Starter = m.starter ?? "none";
    if (!STARTERS.includes(starter)) throw new Error('module "' + id + '": unknown starter "' + String(m.starter) + '"');
    if (!(CABLE_MENU as readonly number[]).includes(m.cableMm2)) {
      throw new Error('module "' + id + '": cable size (cableMm2) ' + String(m.cableMm2) + " mm² is not in the menu");
    }
    if (typeof m.lengthM !== "number" || !Number.isFinite(m.lengthM) || m.lengthM <= 0) {
      throw new Error('module "' + id + '": length (lengthM) must be greater than 0');
    }
    if (typeof m.connectedKw !== "number" || !Number.isFinite(m.connectedKw) || m.connectedKw < 0) {
      throw new Error('module "' + id + '": connectedKw must be 0 or more');
    }
    if (typeof m.diversifiedKw !== "number" || !Number.isFinite(m.diversifiedKw) || m.diversifiedKw < 0) {
      throw new Error('module "' + id + '": diversifiedKw must be 0 or more');
    }
    if (m.diversifiedKw > m.connectedKw + 1e-12) {
      throw new Error('module "' + id + '": diversifiedKw (' + m.diversifiedKw + ") cannot be greater than connectedKw (" + m.connectedKw + ")");
    }
    if (m.breakerA !== undefined) {
      if (typeof m.breakerA !== "number" || !(BREAKERS as readonly number[]).includes(m.breakerA)) {
        throw new Error('module "' + id + '": breaker rating (breaker_a) ' + String(m.breakerA) + " is not a standard breaker");
      }
    }
    for (const flag of ["estop", "isolator", "meter"] as const) {
      const v = m[flag];
      if (v !== undefined && typeof v !== "boolean") throw new Error('module "' + id + '": ' + flag + " must be true or false");
    }
    return {
      ...m,
      starter,
      estop: m.estop !== false,
      isolator: m.isolator !== false,
      meter: m.meter !== false,
    } as Mod;
  });
}

const isLighting = (m: PowerModule) => /light|emergency/i.test(m.id + " " + m.name);

function core(plan: ShopPlan): Metrics {
  const cfg = resolve(plan);
  const mods = normalizeModules(plan);
  const u = cfg.service_volts;
  const vph = u / S3;
  const pf = cfg.pf;

  const phaseKva = { L1: 0, L2: 0, L3: 0 };
  const phaseCur = { L1: 0, L2: 0, L3: 0 };
  const calc: CalcRow[] = [];
  const rows: LoadScheduleRow[] = [];
  let totalConn = 0;
  let totalDiv = 0;

  for (const m of mods) {
    totalConn += m.connectedKw;
    totalDiv += m.diversifiedKw;
    const ib = m.phase === "3ph" ? (m.connectedKw * 1000) / (S3 * u * pf) : (m.connectedKw * 1000) / (vph * pf);
    let inA: number;
    if (m.breakerA !== undefined) inA = m.breakerA;
    else {
      const found = BREAKERS.find((b) => b >= ib - 1e-12);
      if (found === undefined) throw new Error('module "' + m.id + '": design current ' + f2(ib) + " A needs a breaker larger than the menu");
      inA = found;
    }
    const baseAmp = cfg.ampacity_a[String(m.cableMm2)];
    if (baseAmp === undefined) throw new Error('module "' + m.id + '": no ampacity for cable ' + m.cableMm2 + " mm²");
    const iz = baseAmp * cfg.derate;
    const dv = m.phase === "3ph" ? (S3 * m.lengthM * ib * cfg.rho_cu) / m.cableMm2 : (2 * m.lengthM * ib * cfg.rho_cu) / m.cableMm2;
    const dp = (100 * dv) / (m.phase === "3ph" ? u : vph);
    const lighting = isLighting(m);
    const dropLimit = lighting ? cfg.vd_lighting_limit_pct : cfg.vd_limit_pct;

    const divKva = m.diversifiedKw / pf;
    const divP = { L1: 0, L2: 0, L3: 0 };
    if (m.phase === "3ph") {
      for (const p of PH) {
        phaseKva[p] += divKva / 3;
        divP[p] = divKva / 3;
      }
    } else {
      phaseKva[m.phase] += divKva;
      divP[m.phase] = divKva;
    }
    for (const p of PH) phaseCur[p] = (phaseKva[p] * 1000) / vph;

    const row: LoadScheduleRow = {
      module: m.id,
      name: m.name,
      group: m.group,
      connectedKw: m.connectedKw,
      diversifiedKw: m.diversifiedKw,
      phase: m.phase,
      currentA: r4(ib),
      breakerA: inA,
      cableMm2: m.cableMm2,
      lengthM: m.lengthM,
      ampacityA: r4(iz),
      dropV: r4(dv),
      dropPct: Math.round((dp + 1e-9) * 100) / 100,
      starter: m.starter,
      estop: m.estop,
      isolator: m.isolator,
      meter: m.meter,
    };
    calc.push({ m, ib, inA, iz, dv, dp, dropLimit, lighting, divP, row });
    rows.push(row);
  }

  const groups = POWER_GROUPS.map((g) => {
    const inGroup = calc.filter((c) => c.m.group === g.id);
    if (!inGroup.length) return null;
    const connectedKw = inGroup.reduce((s, c) => s + c.m.connectedKw, 0);
    const diversifiedKw = inGroup.reduce((s, c) => s + c.m.diversifiedKw, 0);
    return { group: g.id, label: g.label, modules: inGroup.length, connectedKw: r4(connectedKw), diversifiedKw: r4(diversifiedKw), kva: r4(diversifiedKw / pf) };
  }).filter((g): g is NonNullable<typeof g> => g !== null);

  const maxKva = Math.max(phaseKva.L1, phaseKva.L2, phaseKva.L3);
  const minKva = Math.min(phaseKva.L1, phaseKva.L2, phaseKva.L3);
  const meanKva = (phaseKva.L1 + phaseKva.L2 + phaseKva.L3) / 3;
  const idle = meanKva <= 1e-12;
  const imbalancePct = idle ? 0 : (100 * (maxKva - minKva)) / meanKva;
  const maxDemandA = (maxKva * 1000) / vph;
  const lineCurrentA = (totalDiv * 1000) / (S3 * u * pf);
  const serviceKva = (S3 * u * cfg.service_amps) / 1000;
  const serviceKw = serviceKva * pf;

  const interlockA = cfg.start_interlock_kw > 0 ? (cfg.start_interlock_kw * 1000) / (S3 * u * pf) : 0;
  let start: StartState = null;
  for (const c of calc) {
    const st = c.m.starter;
    if (st === "none") continue;
    const factor = st === "dol" ? cfg.start_factor_dol : st === "soft" ? cfg.start_factor_soft : st === "vsd" ? cfg.start_factor_vsd : cfg.start_factor_servo;
    const add = factor * c.ib;
    const cur = { L1: 0, L2: 0, L3: 0 };
    for (const p of PH) cur[p] = interlockA > 0 ? interlockA : phaseCur[p] - (c.divP[p] * 1000) / vph;
    if (c.m.phase === "3ph") for (const p of PH) cur[p] += add;
    else cur[c.m.phase] += add;
    const totalA = Math.max(cur.L1, cur.L2, cur.L3);
    if (!start || totalA > start.totalA) start = { module: c.m.id, totalA, factor };
  }

  let worstAmp = calc[0];
  for (const c of calc) if (c.ib / c.iz > worstAmp.ib / worstAmp.iz) worstAmp = c;
  const offenders: Offender[] = [];
  for (const c of calc) {
    if (c.inA > c.iz + 1e-9) offenders.push({ row: c, kind: "over-iz", value: c.inA, limit: c.iz, margin: c.iz / c.inA });
    if (c.ib > c.inA + 1e-9) offenders.push({ row: c, kind: "under-ib", value: c.ib, limit: c.inA, margin: c.inA / c.ib });
  }
  offenders.sort((a, b) => a.margin - b.margin);
  const amp: AmpState = offenders.length ? { ok: false, worst: worstAmp, value: offenders[0].value, limit: offenders[0].limit, offenders } : { ok: true, worst: worstAmp, value: worstAmp.ib, limit: worstAmp.iz, offenders };

  let dropWorst = calc[0];
  for (const c of calc) if (c.dp / c.dropLimit > dropWorst.dp / dropWorst.dropLimit) dropWorst = c;
  const drop: DropState = {
    worst: dropWorst,
    value: dropWorst.dp,
    limit: dropWorst.dropLimit,
    margin: dropWorst.dropLimit / Math.max(1e-12, dropWorst.dp),
  };

  const controlTotal = cfg.control_loads.reduce((s, x) => s + x.amps, 0);
  const safetyTotal = cfg.safety_loads.reduce((s, x) => s + x.amps, 0);
  const controlMargin = cfg.psu_control_24v_a / Math.max(1e-12, controlTotal);
  const safetyMargin = cfg.psu_safety_24v_a / Math.max(1e-12, safetyTotal);

  const missingEstop = mods.filter((m) => !m.estop).map((m) => m.id);
  const missingIsolator = mods.filter((m) => !m.isolator).map((m) => m.id);
  const missingMeter = mods.filter((m) => !m.meter).map((m) => m.id);
  const estopCovered = mods.length - missingEstop.length;
  const isolatorCovered = mods.length - missingIsolator.length;
  const meterCovered = mods.length - missingMeter.length;

  return {
    cfg,
    mods,
    calc,
    rows,
    groups,
    totalConn,
    totalDiv,
    phaseKva,
    phaseCur,
    maxDemandA,
    lineCurrentA,
    imbalancePct,
    idle,
    serviceKva,
    serviceKw,
    start,
    amp,
    drop,
    controlTotal,
    safetyTotal,
    controlMargin,
    safetyMargin,
    estopCovered,
    isolatorCovered,
    meterCovered,
    missingEstop,
    missingIsolator,
    missingMeter,
    waysOccupied: mods.length + cfg.feeder_ways,
  };
}

const groupSums = (m: Metrics): [string, string][] => m.groups.map((g) => [g.label, f2(g.connectedKw) + " kW connected, " + f2(g.diversifiedKw) + " kW diversified"] as [string, string]);

function dropPlot(cfg: Cfg): PowerPlot {
  const u = cfg.service_volts;
  const vph = u / S3;
  const amps = 24.06;
  const line = (mm2: number) => {
    const at: [number, number][] = [];
    for (let L = 0; L <= 20; L++) {
      const dv = (2 * L * amps * cfg.rho_cu) / mm2;
      at.push([L, r4((100 * dv) / vph)]);
    }
    return { name: mm2 + " mm² single-phase", at };
  };
  return {
    name: "Voltage drop against cable length",
    x: "Cable length (m)",
    y: "Voltage drop (%)",
    lines: [line(2.5), line(4)],
    marks: [
      { x: 13, says: "Built 13 m run" },
      { y: cfg.vd_limit_pct, says: cfg.vd_limit_pct + " % limit" },
    ],
  };
}

function rawFindings(m: Metrics): Finding[] {
  const { cfg } = m;
  const mk = (o: Omit<Finding, "ok" | "margin">): Finding => finding({ ...o, value: r6(o.value), limit: r6(o.limit) });
  const out: Finding[] = [];

  {
    const ok = m.totalConn <= cfg.connected_max_kw;
    out.push(
      mk({
        id: "shop-power.connected-load",
        name: "Connected load",
        value: m.totalConn,
        limit: cfg.connected_max_kw,
        unit: "kW",
        better: "less",
        says: "The " + m.mods.length + " modules add up to " + f2(m.totalConn) + " kW connected, " + (ok ? "within" : "over") + " the " + f2(cfg.connected_max_kw) + " kW limit.",
        how: "Summed every module's connected kW and compared the total with the site limit.",
        sums: [...groupSums(m), ["Total connected", f2(m.totalConn) + " kW against " + f2(cfg.connected_max_kw) + " kW limit"], ["Margin", f2(cfg.connected_max_kw / Math.max(1e-12, m.totalConn)) + "× (1.00 is at the limit)"]],
        source: "Brief §4.3; NEED-013",
        limits: "Connected kW is the electrical input at full load from the brief's ±30 % estimates; no motor efficiency is added.",
      }),
    );
  }

  {
    const margin = cfg.connected_target_kw / Math.max(1e-12, m.totalConn);
    const ok = m.totalConn <= cfg.connected_target_kw;
    out.push(
      mk({
        id: "shop-power.connected-target",
        name: "Connected load against 90 kW target",
        value: m.totalConn,
        limit: cfg.connected_target_kw,
        unit: "kW",
        better: "less",
        advice: true,
        says: ok
          ? "Connected load is " + f2(m.totalConn) + " kW, within the " + f2(cfg.connected_target_kw) + " kW target (" + f2(margin) + "×)."
          : "Connected load is " + f2(m.totalConn) + " kW against the " + f2(cfg.connected_target_kw) + " kW target (" + f2(margin) + "×). This is advice only and does not fail the design.",
        how: "Compared the connected total with the target; a miss is advice, not a failure.",
        sums: [...groupSums(m), ["Total connected", f2(m.totalConn) + " kW against " + f2(cfg.connected_target_kw) + " kW target"], ["Margin", f2(margin) + "×"]],
        source: "Brief §4.3; NEED-013",
        limits: "A target miss is advice only. The connected limit is checked separately.",
      }),
    );
  }

  {
    const ok = m.totalDiv <= m.serviceKw + 1e-12;
    out.push(
      mk({
        id: "shop-power.diversified-load",
        name: "Diversified demand",
        value: m.totalDiv,
        limit: m.serviceKw,
        unit: "kW",
        better: "less",
        says: "Diversified demand is " + f2(m.totalDiv) + " kW, " + (ok ? "within" : "over") + " the " + f2(m.serviceKw) + " kW a " + f2(cfg.service_amps) + " A service gives at pf " + f2(cfg.pf) + ".",
        how: "Summed every module's diversified kW and compared with service kVA × power factor.",
        sums: [
          ...m.groups.map((g) => [g.label + " diversified", f2(g.diversifiedKw) + " kW"] as [string, string]),
          ["Total diversified", f2(m.totalDiv) + " kW"],
          ["Service capacity", f2(m.serviceKva) + " kVA × pf " + f2(cfg.pf) + " = " + f2(m.serviceKw) + " kW"],
          ["Margin", f2(m.serviceKw / Math.max(1e-12, m.totalDiv)) + "×"],
        ],
        source: "Brief §4.3; NEED-012",
        limits: "Diversified kW is an input from the brief, not worked out here; one power factor is assumed and harmonics are ignored.",
      }),
    );
  }

  {
    const ok = m.maxDemandA <= cfg.service_amps + 1e-9;
    out.push(
      mk({
        id: "shop-power.service-current",
        name: "Service current",
        value: m.maxDemandA,
        limit: cfg.service_amps,
        unit: "A",
        better: "less",
        says: "The busiest phase draws " + f2(m.maxDemandA) + " A at diversified demand, " + (ok ? "within" : "over") + " the " + f2(cfg.service_amps) + " A service.",
        how: "Split diversified kVA on each phase, took the busiest phase and divided by U ÷ √3.",
        sums: [
          ["L1 current", f2(m.phaseCur.L1) + " A"],
          ["L2 current", f2(m.phaseCur.L2) + " A"],
          ["L3 current", f2(m.phaseCur.L3) + " A"],
          ["Largest phase", f2(m.maxDemandA) + " A against " + f2(cfg.service_amps) + " A"],
          ["Balanced line current", f2(m.lineCurrentA) + " A"],
          ["Margin", f2(cfg.service_amps / Math.max(1e-12, m.maxDemandA)) + "×"],
        ],
        source: "IEC 60364 three-phase current; brief §4.3",
        limits: "Assumes each three-phase load is balanced within itself and one power factor; no harmonics.",
      }),
    );
  }

  {
    if (!m.start) {
      const f = mk({
        id: "shop-power.start-current",
        name: "Worst motor start",
        value: 0,
        limit: cfg.service_amps,
        unit: "A",
        better: "less",
        advice: true,
        says: "There is no starter modelled on any module, so starting current could not be checked.",
        how: "Looked for a motor starter on every module; none was modelled.",
        sums: [
          ["Starters", "none"],
          ["Service rating", f2(cfg.service_amps) + " A"],
          ["Worst start", "not worked out — no starter modelled"],
        ],
        source: "Brief §4.3; NEED-012",
        limits: "Starting current is only checked for a module with a modelled starter; one motor starts at a time.",
      });
      f.ok = false;
      f.margin = 0;
      out.push(f);
    } else {
      const ok = m.start.totalA <= cfg.service_amps + 1e-9;
      const worstRow = m.calc.find((c) => c.m.id === m.start!.module)!;
      const added = m.start.factor * worstRow.ib;
      const other = m.start.totalA - added;
      out.push(
        mk({
          id: "shop-power.start-current",
          name: "Worst motor start",
          value: m.start.totalA,
          limit: cfg.service_amps,
          unit: "A",
          better: "less",
          says: "The worst motor start is " + m.start.module + " at " + f2(m.start.totalA) + " A (" + f2(m.start.factor) + "× full-load current), " + (ok ? "within" : "over") + " the " + f2(cfg.service_amps) + " A service.",
          how: "Took each starter's full-load current, removed its diversified share and added its starting multiple; took the worst over all starters and phases.",
          sums: [
            ["Worst starter", m.start.module + ": " + f2(m.start.factor) + " × " + f2(worstRow.ib) + " A = " + f2(added) + " A"],
            ["Other loads on that phase", f2(other) + " A" + (cfg.start_interlock_kw > 0 ? " (balanced " + f2(cfg.start_interlock_kw) + " kW interlock)" : " at diversified demand")],
            ["Worst total", f2(m.start.totalA) + " A against " + f2(cfg.service_amps) + " A"],
            ["Margin", f2(cfg.service_amps / Math.max(1e-12, m.start.totalA)) + "×"],
          ],
          source: "Brief §4.3; NEED-012; starting multiples are rules to confirm",
          limits: "One motor starts at a time with the rest at diversified demand. This is not a breaker trip prediction; welder inrush, locked-rotor HVAC current and two motors starting together are not modelled.",
        }),
      );
    }
  }

  {
    const worst = m.amp.worst;
    const off = m.amp.offenders[0];
    let says: string;
    if (!off) {
      says = "The worst-loaded circuit is " + worst.m.id + ": " + f2(worst.ib) + " A design current on " + f2(worst.iz) + " A derated cable with a " + worst.inA + " A breaker (Ib ≤ In ≤ Iz).";
    } else if (off.kind === "over-iz") {
      says = "Circuit " + off.row.m.id + " has a " + off.row.inA + " A breaker above its " + f2(off.row.iz) + " A derated cable ampacity (In > Iz).";
    } else {
      says = "Circuit " + off.row.m.id + " draws " + f2(off.row.ib) + " A through a " + off.row.inA + " A breaker that is too small (Ib > In).";
    }
    const sums: [string, string][] = [
      ["Worst-loaded circuit", worst.m.id + ": Ib " + f2(worst.ib) + " A, In " + worst.inA + " A, Iz " + f2(worst.iz) + " A (" + worst.m.cableMm2 + " mm² × " + f2(cfg.derate) + " derate = " + f2(worst.iz) + " A)"],
      ["Breaker rule", "Ib ≤ In ≤ Iz; In is the next standard rating at or above Ib unless the plan sets one"],
      ["Circuits checked", String(m.calc.length)],
    ];
    if (off) sums.push(["Offending pair", off.row.m.id + ": " + (off.kind === "over-iz" ? "In " + off.row.inA + " A > Iz " + f2(off.row.iz) + " A" : "Ib " + f2(off.row.ib) + " A > In " + off.row.inA + " A")]);
    sums.push(["Worst margin", f2(m.amp.limit / Math.max(1e-12, m.amp.value)) + "×"]);
    out.push(
      mk({
        id: "shop-power.feeder-ampacity",
        name: "Feeder ampacity (worst circuit)",
        value: m.amp.value,
        limit: m.amp.limit,
        unit: "A",
        better: "less",
        says,
        how: "Worked out full-load current, the next standard breaker and derated cable ampacity for every circuit, then checked Ib ≤ In ≤ Iz.",
        sums,
        source: "IEC 60364-5-52 / BS 7671 (placeholder ampacity menu); NEED-012",
        limits: "Ampacity menu and derate are placeholders to confirm with a qualified electrician; breaker curves, breaking capacity and disconnection times are not modelled.",
      }),
    );
  }

  {
    const w = m.drop.worst;
    const ok = w.dp <= w.dropLimit + 1e-9;
    const plot = dropPlot(cfg);
    out.push(
      mk({
        id: "shop-power.voltage-drop",
        name: "Voltage drop (worst circuit)",
        value: w.dp,
        limit: w.dropLimit,
        unit: "%",
        better: "less",
        says: "The worst voltage drop is " + w.m.id + " at " + f2(w.dp) + " % (" + f2(w.dv) + " V), " + (ok ? "within" : "over") + " its " + f2(w.dropLimit) + " % " + (w.lighting ? "lighting" : "power") + " limit.",
        how: "Worked out ΔV = √3·L·Ib·ρ/A for three-phase or 2·L·Ib·ρ/A for single-phase and ranked by drop divided by the limit.",
        sums: [
          ["Worst circuit", w.m.id + ": " + f2(w.dv) + " V = " + f2(w.dp) + " % of " + f2(w.m.phase === "3ph" ? cfg.service_volts : cfg.service_volts / S3) + " V"],
          ["Cable loop", (w.m.phase === "3ph" ? "√3 × " : "2 × ") + w.m.lengthM + " m × " + f2(w.ib) + " A × " + cfg.rho_cu + " Ω·mm²/m ÷ " + w.m.cableMm2 + " mm²"],
          ["Limit", f2(w.dropLimit) + " % (" + (w.lighting ? "lighting" : "power") + ")"],
          ["Margin", f2(w.dropLimit / Math.max(1e-12, w.dp)) + "×"],
        ],
        source: "IEC 60364-5-52; 3 % lighting / 5 % other are rules to confirm",
        limits: "Resistive branch estimate at hot copper resistivity; reactance neglected; check cumulative upstream drop.",
        plots: [plot],
      }),
    );
  }

  {
    const ok = m.imbalancePct <= cfg.imbalance_max_pct + 1e-9;
    out.push(
      mk({
        id: "shop-power.phase-balance",
        name: "Phase balance",
        value: m.imbalancePct,
        limit: cfg.imbalance_max_pct,
        unit: "%",
        better: "less",
        says: m.idle
          ? "There is no diversified load, so the phases are idle and balanced (0 %)."
          : "The phases are " + f2(m.imbalancePct) + " % out of balance, " + (ok ? "within" : "over") + " the " + f2(cfg.imbalance_max_pct) + " % limit (L1 " + f2(m.phaseKva.L1) + ", L2 " + f2(m.phaseKva.L2) + ", L3 " + f2(m.phaseKva.L3) + " kVA).",
        how: "Split diversified kVA on each phase: a three-phase module adds S/3 to each phase, a single-phase module adds all S to its labelled phase; imbalance is 100 × (max − min) ÷ mean.",
        sums: [
          ["L1 diversified kVA", f2(m.phaseKva.L1) + " kVA"],
          ["L2 diversified kVA", f2(m.phaseKva.L2) + " kVA"],
          ["L3 diversified kVA", f2(m.phaseKva.L3) + " kVA"],
          ["Mean", f2((m.phaseKva.L1 + m.phaseKva.L2 + m.phaseKva.L3) / 3) + " kVA" + (m.idle ? " (idle)" : "")],
          ["Imbalance", f2(m.imbalancePct) + " % against " + f2(cfg.imbalance_max_pct) + " % (margin " + f2(cfg.imbalance_max_pct / Math.max(1e-12, m.imbalancePct)) + "×)"],
        ],
        source: "Rule to confirm; NEED-012",
        limits: "Only diversified kVA is balanced; each three-phase load is assumed balanced within itself.",
      }),
    );
  }

  {
    const controlWorst = m.controlMargin <= m.safetyMargin;
    const railName = controlWorst ? "control" : "safety";
    const railLoad = controlWorst ? m.controlTotal : m.safetyTotal;
    const railPsu = controlWorst ? cfg.psu_control_24v_a : cfg.psu_safety_24v_a;
    const railMargin = controlWorst ? m.controlMargin : m.safetyMargin;
    const ok = railMargin >= 1;
    out.push(
      mk({
        id: "shop-power.control-supply",
        name: "24 V control and safety supply",
        value: railLoad,
        limit: railPsu,
        unit: "A",
        better: "less",
        says: "The 24 V " + railName + " supply draws " + f2(railLoad) + " A from its " + f2(railPsu) + " A supply (" + (ok ? "margin " + f2(railMargin) + "×" : "over its supply, margin " + f2(railMargin) + "×") + "); the other rail is checked separately.",
        how: "Summed each 24 V load list, divided its PSU rating by the load, and reported the lower margin of the two independent rails.",
        sums: [
          ["Control loads", m.cfg.control_loads.map((x) => x.name + " " + f2(x.amps) + " A").join(" + ") + " = " + f2(m.controlTotal) + " A" + (m.cfg.control_loads.length ? "" : " (none)")],
          ["Control PSU", f2(cfg.psu_control_24v_a) + " A → margin " + f2(m.controlMargin) + "×"],
          ["Safety loads", m.cfg.safety_loads.map((x) => x.name + " " + f2(x.amps) + " A").join(" + ") + " = " + f2(m.safetyTotal) + " A" + (m.cfg.safety_loads.length ? "" : " (none)")],
          ["Safety PSU", f2(cfg.psu_safety_24v_a) + " A → margin " + f2(m.safetyMargin) + "×"],
          ["Worst rail", railName + ": " + f2(railLoad) + " A against " + f2(railPsu) + " A"],
        ],
        source: "Shop plan; brief §4.3",
        limits: "Check peaks, derating, fault separation and backup duration separately.",
      }),
    );
  }

  {
    const total = m.mods.length;
    const pct = cfg.estop_relay_monitored ? (100 * m.estopCovered) / total : 0;
    const ok = pct >= 100 - 1e-9;
    out.push(
      mk({
        id: "shop-power.estop-chain",
        name: "Emergency-stop chain coverage",
        value: pct,
        limit: 100,
        unit: "%",
        better: "more",
        says: !cfg.estop_relay_monitored
          ? "The E-stop chain does not end at a monitored safety relay, so coverage counts as 0 % (" + m.estopCovered + " of " + total + " modules wired)."
          : ok
            ? "All " + total + " modules are on the E-stop chain, ending at a monitored safety relay."
            : m.estopCovered + " of " + total + " modules are on the E-stop chain (" + f2(pct) + " %); missing: " + m.missingEstop.join(", ") + ".",
        how: "Counted modules on the E-stop chain, required the chain to end at a monitored safety relay, and took 100 × covered ÷ total.",
        sums: [
          ["Modules on E-stop chain", m.estopCovered + " of " + total],
          ["Missing modules", m.missingEstop.length ? m.missingEstop.join(", ") : "none"],
          ["Monitored safety relay", cfg.estop_relay_monitored ? "yes" : "no"],
          ["Coverage", f2(pct) + " % against 100 %"],
        ],
        source: "Brief §4.3; NEED-018",
        limits: "Coverage only, not a functional-safety calculation (ISO 13849-1 / IEC 62061) or a stop-time test.",
      }),
    );
  }

  {
    const total = m.mods.length;
    const pct = (100 * m.isolatorCovered) / total;
    out.push(
      mk({
        id: "shop-power.module-isolators",
        name: "Lockable isolator on each module",
        value: pct,
        limit: 100,
        unit: "%",
        better: "more",
        says: m.missingIsolator.length === 0 ? "All " + total + " modules have a lockable isolator." : m.isolatorCovered + " of " + total + " modules have a lockable isolator (" + f2(pct) + " %); missing: " + m.missingIsolator.join(", ") + ".",
        how: "Counted modules with a lockable isolator and took 100 × covered ÷ total.",
        sums: [
          ["Modules with isolator", m.isolatorCovered + " of " + total],
          ["Missing isolator", m.missingIsolator.length ? m.missingIsolator.join(", ") : "none"],
          ["Coverage", f2(pct) + " % against 100 %"],
        ],
        source: "Brief §4.3; hazards touched: isolation",
        limits: "A checklist count only; it does not prove the isolator is fitted, lockable or correctly rated.",
      }),
    );
  }

  {
    const total = m.mods.length;
    const pct = (100 * m.meterCovered) / total;
    out.push(
      mk({
        id: "shop-power.sub-metering",
        name: "Sub-meter on each module",
        value: pct,
        limit: 100,
        unit: "%",
        better: "more",
        says: m.missingMeter.length === 0 ? "All " + total + " modules have a sub-meter." : m.meterCovered + " of " + total + " modules have a sub-meter (" + f2(pct) + " %); missing: " + m.missingMeter.join(", ") + ".",
        how: "Counted modules with a sub-meter and took 100 × covered ÷ total.",
        sums: [
          ["Modules with sub-meter", m.meterCovered + " of " + total],
          ["Missing sub-meter", m.missingMeter.length ? m.missingMeter.join(", ") : "none"],
          ["Coverage", f2(pct) + " % against 100 %"],
        ],
        source: "Brief §4.3; NEED-024 (hardware hand-off)",
        limits: "A checklist count only; meter accuracy, placement and data collection are not checked.",
      }),
    );
  }

  {
    const present = REQUIRED_DOORS.filter((x) => cfg.door_items.includes(x));
    const missing = REQUIRED_DOORS.filter((x) => !cfg.door_items.includes(x));
    const pct = (100 * present.length) / REQUIRED_DOORS.length;
    out.push(
      mk({
        id: "shop-power.door-disconnect",
        name: "Main switch and door disconnect",
        value: pct,
        limit: 100,
        unit: "%",
        better: "more",
        says: missing.length === 0 ? "The board has both a main switch and a lockable disconnect at the door." : "The board is missing " + missing.join(" and ") + " (" + f2(pct) + " % of the two items).",
        how: "Checked the two required door items against the plan and took 100 × present ÷ 2.",
        sums: [
          ["Main switch", cfg.door_items.includes("main_switch") ? "present" : "missing"],
          ["Door disconnect", cfg.door_items.includes("door_disconnect") ? "present" : "missing"],
          ["Items present", present.length + " of 2"],
        ],
        source: "Brief §4.3; hazard: 400 V isolation",
        limits: "Item presence only; lockability, position, ratings and wiring are not proven here.",
      }),
    );
  }

  {
    const ways = cfg.panel_ways;
    const used = m.waysOccupied;
    const spare = ways - used;
    const pct = (100 * spare) / ways;
    const ok = pct >= cfg.spare_ways_min_pct - 1e-9;
    out.push(
      mk({
        id: "shop-power.spare-ways",
        name: "Spare ways",
        value: pct,
        limit: cfg.spare_ways_min_pct,
        unit: "%",
        better: "more",
        says: "The " + ways + "-way board has " + spare + " spare ways after " + used + " outgoing circuit positions (" + f2(pct) + " %), " + (ok ? "meeting" : "below") + " the " + f2(cfg.spare_ways_min_pct) + " % minimum.",
        how: "Took 100 × (board ways − occupied outgoing circuit positions) ÷ board ways.",
        sums: [
          ["Panel ways", String(ways)],
          ["Occupied outgoing positions", String(used) + (m.cfg.feeder_ways ? " (" + m.mods.length + " circuits + " + m.cfg.feeder_ways + " feeder)" : "")],
          ["Spare ways", spare + " of " + ways + " = " + f2(pct) + " %"],
          ["Minimum", f2(cfg.spare_ways_min_pct) + " % (margin " + f2(pct / Math.max(1e-12, cfg.spare_ways_min_pct)) + "×)"],
        ],
        source: "Shop plan; rule to confirm",
        limits: "A way means one complete outgoing circuit, not one pole; verify pole space, neutral, busbar ratings and thermal limits.",
      }),
    );
  }

  {
    const daily = cfg.solar_kwh_yr / 365;
    const runE = cfg.run_kw * cfg.run_h;
    const shareAvg = (100 * daily) / runE;
    const shareFull = (100 * cfg.solar_kwp * cfg.run_h) / runE;
    out.push(
      mk({
        id: "shop-power.solar",
        name: "Roof solar",
        value: cfg.solar_kwp,
        limit: cfg.solar_target_kwp,
        unit: "kWp",
        better: "more",
        advice: true,
        says:
          "Roof solar is " +
          f2(cfg.solar_kwp) +
          " kWp against the " +
          f2(cfg.solar_target_kwp) +
          " kWp target. It makes about " +
          f2(daily) +
          " kWh a day (" +
          f2(cfg.solar_kwh_yr) +
          " kWh a year); one " +
          f2(cfg.run_h) +
          " h run at " +
          f2(cfg.run_kw) +
          " kW uses " +
          f2(runE) +
          " kWh, so it cannot run the shop (" +
          f2(shareAvg) +
          " % of one run by year-round average, " +
          f2(shareFull) +
          " % at full output for the run).",
        how: "Compared roof kWp with the target, then compared solar kWh a year ÷ 365 with run_kw × run_h.",
        sums: [
          ["Roof array", f2(cfg.solar_kwp) + " kWp against " + f2(cfg.solar_target_kwp) + " kWp target"],
          ["Yearly yield", f2(cfg.solar_kwh_yr) + " kWh/yr = " + f2(daily) + " kWh/day"],
          ["One run", f2(cfg.run_kw) + " kW × " + f2(cfg.run_h) + " h = " + f2(runE) + " kWh"],
          ["Share of one run", f2(shareAvg) + " % by daily average; " + f2(shareFull) + " % at full output for the run"],
        ],
        source: "Brief §4.3; NEED-023",
        limits: "Advice only. It cannot run the shop; no shading or yield simulation, and the array is assumed not to feed the 400 V board.",
      }),
    );
  }

  return out;
}

/** Apply a set of shop knobs (the same keys change_design takes) to a copy of the plan. Never mutates the plan. */
export function applyPowerChange(plan: ShopPlan, set: PowerChange): ShopPlan {
  const modules = plan.modules.map((m) => ({ ...m }));
  const uIn = (plan.utilities ?? {}) as Record<string, unknown>;
  const utilities: Record<string, unknown> = { ...uIn };
  if (Array.isArray(uIn.door_items)) utilities.door_items = [...(uIn.door_items as unknown[])];
  if (Array.isArray(uIn.control_loads)) utilities.control_loads = (uIn.control_loads as { name: string; amps: number }[]).map((x) => (x && typeof x === "object" ? { ...x } : x));
  if (Array.isArray(uIn.safety_loads)) utilities.safety_loads = (uIn.safety_loads as { name: string; amps: number }[]).map((x) => (x && typeof x === "object" ? { ...x } : x));
  if (uIn.ampacity_a && typeof uIn.ampacity_a === "object") utilities.ampacity_a = { ...(uIn.ampacity_a as Record<string, number>) };
  const next: ShopPlan = { ...plan, modules, utilities: utilities as ShopPlan["utilities"] };

  const modMap: Record<string, string> = {
    connected_kw: "connectedKw",
    diversified_kw: "diversifiedKw",
    cable_mm2: "cableMm2",
    length_m: "lengthM",
    breaker_a: "breakerA",
    phase: "phase",
    starter: "starter",
    estop: "estop",
    isolator: "isolator",
    meter: "meter",
    name: "name",
    group: "group",
    bay: "bay",
  };
  const utilAlias: Record<string, string> = {
    serviceAmps: "service_amps",
    serviceVolts: "service_volts",
    pf: "pf",
    panelWays: "panel_ways",
    connectedTargetKw: "connected_target_kw",
    connectedMaxKw: "connected_max_kw",
  };
  const numericModFields = new Set(["connectedKw", "diversifiedKw", "cableMm2", "lengthM", "breakerA"]);

  for (const [rawKey, rawVal] of Object.entries(set)) {
    if (rawVal === undefined) continue;
    if (rawKey.includes(".")) {
      const i = rawKey.indexOf(".");
      const id = rawKey.slice(0, i);
      const field = rawKey.slice(i + 1);
      const mod = modules.find((m) => m.id === id);
      if (!mod) throw new Error('change_design: unknown module "' + id + '"');
      const prop = modMap[field] ?? field;
      let val: unknown = rawVal;
      if (typeof rawVal === "string") {
        if (rawVal === "true") val = true;
        else if (rawVal === "false") val = false;
        else if (numericModFields.has(prop) && rawVal.trim() !== "" && !Number.isNaN(Number(rawVal))) val = Number(rawVal);
      }
      (mod as Record<string, unknown>)[prop] = val;
    } else {
      const key = utilAlias[rawKey] ?? rawKey;
      let val: unknown = rawVal;
      if (key === "door_items" && typeof rawVal === "string")
        val = rawVal
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      utilities[key] = val;
    }
  }
  return next;
}

function buildSingleLine(m: Metrics): SingleLine {
  const { cfg } = m;
  const nodes: SingleLineNode[] = [];
  const edges: SingleLineEdge[] = [];
  const node = (n: SingleLineNode) => {
    nodes.push(n);
  };
  const edge = (e: SingleLineEdge) => {
    edges.push(e);
  };

  node({ id: "supply", kind: "supply", label: "Site supply " + cfg.service_amps + " A, " + cfg.service_volts + " V three-phase", detail: f2(m.serviceKva) + " kVA" });
  node({ id: "main-switch", kind: "main-switch", label: "Main switch (lockable)", detail: "isolation point" });
  node({ id: "main-meter", kind: "meter", label: "Main meter" });
  node({ id: "door-disconnect", kind: "door-disconnect", label: "Lockable disconnect at the door" });
  node({ id: "bus", kind: "bus", label: cfg.panel_ways + "-way distribution board", detail: m.mods.length + " protected branches" });
  edge({ from: "supply", to: "main-switch", fn: "supply", phase: "3ph", label: "Supply · 3ph · " + cfg.service_amps + " A · " + cfg.service_volts + " V" });
  edge({ from: "main-switch", to: "main-meter", fn: "meter", phase: "3ph", currentA: cfg.service_amps, label: "Main meter · 3ph · " + cfg.service_amps + " A" });
  edge({ from: "main-meter", to: "door-disconnect", fn: "isolation", phase: "3ph", currentA: cfg.service_amps, label: "Door disconnect · 3ph · " + cfg.service_amps + " A" });
  edge({ from: "door-disconnect", to: "bus", fn: "bus", phase: "3ph", currentA: cfg.service_amps, label: "Busbar · 3ph · " + cfg.service_amps + " A" });

  for (const c of m.calc) {
    const id = c.m.id;
    const phaseLabel = c.m.phase === "3ph" ? "3ph" : c.m.phase;
    const branchLabel = "protected branch · " + phaseLabel + " · " + f2(c.ib) + " A · " + c.m.cableMm2 + " mm² · " + c.m.lengthM + " m";
    node({ id: "breaker-" + id, kind: "breaker", label: id + " breaker " + c.inA + " A", module: id, phase: c.m.phase, rating: c.inA });
    node({ id: "cable-" + id, kind: "cable", label: c.m.cableMm2 + " mm² cable, " + c.m.lengthM + " m", module: id, phase: c.m.phase, rating: c.m.cableMm2, detail: f2(c.iz) + " A derated" });
    node({ id: "isolator-" + id, kind: "isolator", label: "Lockable isolator: " + c.m.name, module: id, phase: c.m.phase });
    node({ id: "sub-meter-" + id, kind: "sub-meter", label: "Sub-meter: " + c.m.name, module: id, phase: c.m.phase });
    node({ id: "module-" + id, kind: "module", label: c.m.name, module: id, phase: c.m.phase, detail: f2(c.m.diversifiedKw) + " kW diversified" });
    edge({ from: "bus", to: "breaker-" + id, fn: "protected branch", phase: c.m.phase, currentA: r4(c.ib), breakerA: c.inA, label: branchLabel });
    edge({ from: "breaker-" + id, to: "cable-" + id, fn: "breaker to cable", phase: c.m.phase, currentA: r4(c.ib), cableMm2: c.m.cableMm2, lengthM: c.m.lengthM, breakerA: c.inA, label: branchLabel });
    edge({ from: "cable-" + id, to: "isolator-" + id, fn: "isolator", phase: c.m.phase, cableMm2: c.m.cableMm2, lengthM: c.m.lengthM, currentA: r4(c.ib), label: "Cable · " + phaseLabel + " · " + f2(c.ib) + " A · " + c.m.cableMm2 + " mm² · " + c.m.lengthM + " m" });
    edge({ from: "isolator-" + id, to: "sub-meter-" + id, fn: "sub-meter", phase: c.m.phase, currentA: r4(c.ib), label: "Isolator to sub-meter · " + phaseLabel + " · " + f2(c.ib) + " A" });
    edge({ from: "sub-meter-" + id, to: "module-" + id, fn: "load", phase: c.m.phase, currentA: r4(c.ib), label: "Sub-meter to module · " + phaseLabel + " · " + f2(c.ib) + " A" });
  }

  node({ id: "safety-relay", kind: "safety-relay", label: cfg.estop_relay_monitored ? "Monitored safety relay" : "Safety relay (not monitored)" });
  for (const m2 of m.mods) {
    const id = m2.id;
    node({ id: "estop-" + id, kind: "estop", label: "E-stop input: " + m2.name, module: id });
    node({ id: "safe-output-" + id, kind: "safe-output", label: "Safe output with feedback: " + m2.name, module: id });
    edge({ from: "safety-relay", to: "estop-" + id, fn: "estop-chain", label: "E-stop chain · " + id });
    edge({ from: "estop-" + id, to: "safe-output-" + id, fn: "safe-output", label: "Safe output · " + id + " (brakes held, suspended loads held, protection kept)" });
    edge({ from: "safe-output-" + id, to: "safety-relay", fn: "feedback", label: "Feedback · " + id });
  }

  node({ id: "psu-control", kind: "psu", label: "24 V control supply " + cfg.psu_control_24v_a + " A", rating: cfg.psu_control_24v_a });
  node({ id: "psu-safety", kind: "psu", label: "24 V safety supply " + cfg.psu_safety_24v_a + " A", rating: cfg.psu_safety_24v_a });
  cfg.control_loads.forEach((load, i) => {
    const nid = "control-load-" + i;
    node({ id: nid, kind: "control-load", label: load.name + " " + f2(load.amps) + " A", rating: load.amps });
    edge({ from: "psu-control", to: nid, fn: "control-24v", currentA: load.amps, label: "Protected 24 V control · " + load.name + " · " + f2(load.amps) + " A" });
  });
  cfg.safety_loads.forEach((load, i) => {
    const nid = "safety-load-" + i;
    node({ id: nid, kind: "safety-load", label: load.name + " " + f2(load.amps) + " A", rating: load.amps });
    edge({ from: "psu-safety", to: nid, fn: "safety-24v", currentA: load.amps, label: "Protected 24 V safety · " + load.name + " · " + f2(load.amps) + " A" });
    edge({ from: nid, to: "safety-relay", fn: "monitored-safety-input", label: "Monitored safety input · " + load.name });
  });

  node({ id: "maintained-fire", kind: "maintained-supply", label: "Maintained fire alarm and suppression supply" });
  node({ id: "maintained-alarm", kind: "maintained-supply", label: "Maintained alarm supply" });
  node({ id: "maintained-escape", kind: "maintained-supply", label: "Maintained escape lighting supply" });
  node({ id: "maintained-stop", kind: "maintained-supply", label: "Maintained stop / safety supply" });
  for (const id of ["maintained-fire", "maintained-alarm", "maintained-escape", "maintained-stop"]) {
    edge({ from: "bus", to: id, fn: "maintained-supply", label: "Maintained supply · keep live at isolation" });
  }

  const notes = [
    "Supply → main switch → meter → door disconnect → bus → protected branch (breaker, cable) → local lockable isolator → sub-meter → module.",
    "Stop sequence keeps braking power, suspended loads and essential protection; an E-stop or contactor is not maintenance isolation.",
    "24 V control and safety trees are separately protected; safety inputs are monitored with per-module safe outputs and feedback.",
    "Maintained fire, alarm, escape and stop supplies and all backfeeds are shown at their isolation points.",
    "This is a design screen, not wiring instructions or permission to energise.",
  ];
  return { nodes, edges, notes };
}

function buildSchedule(m: Metrics): LoadSchedule {
  const { cfg } = m;
  return {
    groups: m.groups,
    rows: m.rows,
    totals: {
      connectedKw: r4(m.totalConn),
      diversifiedKw: r4(m.totalDiv),
      kva: r4(m.totalDiv / cfg.pf),
      phaseKva: { L1: r4(m.phaseKva.L1), L2: r4(m.phaseKva.L2), L3: r4(m.phaseKva.L3) },
      maxDemandA: r4(m.maxDemandA),
      lineCurrentA: r4(m.lineCurrentA),
      phaseImbalancePct: r4(m.imbalancePct),
    },
    service: { amps: cfg.service_amps, volts: cfg.service_volts, kva: r4(m.serviceKva), kw: r4(m.serviceKw) },
    heatKw: { low: r4(m.totalDiv * 0.6), high: r4(m.totalDiv * 0.8) },
    start: m.start ? { module: m.start.module, totalA: r4(m.start.totalA), factor: m.start.factor } : null,
  };
}

const ORDER = [
  "shop-power.connected-load",
  "shop-power.connected-target",
  "shop-power.diversified-load",
  "shop-power.service-current",
  "shop-power.start-current",
  "shop-power.feeder-ampacity",
  "shop-power.voltage-drop",
  "shop-power.phase-balance",
  "shop-power.control-supply",
  "shop-power.estop-chain",
  "shop-power.module-isolators",
  "shop-power.sub-metering",
  "shop-power.door-disconnect",
  "shop-power.spare-ways",
  "shop-power.solar",
];

const groupPick = (m: Metrics) => {
  const withConn = m.groups.filter((g) => g.connectedKw > 0).sort((a, b) => b.connectedKw - a.connectedKw);
  return withConn.find((g) => g.group === "form") ?? withConn[0] ?? null;
};

function attachFixes(plan: ShopPlan, findings: Finding[]): void {
  const probe = (change: PowerChange, id: string): Finding | null => {
    try {
      const patched = applyPowerChange(plan, change);
      const mm = core(patched);
      return rawFindings(mm).find((x) => x.id === id) ?? null;
    } catch {
      return null;
    }
  };

  let m0: Metrics | null = null;
  const metrics = () => (m0 ??= core(plan));

  for (const f of findings) {
    const fixes: NonNullable<Finding["fixes"]> = [];
    const add = (change: PowerChange, label: (after: Finding) => string) => {
      const after = probe(change, f.id);
      if (!after) return;
      if (!(after.margin > f.margin + 1e-9)) return;
      fixes.push({
        says: label(after) + " New margin " + f2(after.margin) + "× (was " + f2(f.margin) + "×).",
        change: change as Record<string, number | string>,
        margin: after.margin,
      });
    };

    if (f.id === "shop-power.connected-load" || f.id === "shop-power.connected-target") {
      if (!f.ok) {
        const m = metrics();
        const picked = groupPick(m);
        if (picked) {
          const change: PowerChange = {};
          for (const c of m.calc)
            if (c.m.group === picked.group) {
              change[c.m.id + ".connected_kw"] = 0;
              change[c.m.id + ".diversified_kw"] = 0;
            }
          add(change, (after) => "Drop or outsource " + picked.label + " (" + f2(picked.connectedKw) + " kW connected, " + f2(picked.diversifiedKw) + " kW diversified): connected load becomes " + f2(after.value) + " kW.");
        }
      }
    } else if (f.id === "shop-power.diversified-load") {
      if (!f.ok) {
        const m = metrics();
        if (m.cfg.service_amps < 160) add({ service_amps: 160 }, (after) => "Raise the service from " + m.cfg.service_amps + " A to 160 A: diversified capacity becomes " + f2(after.limit) + " kW.");
      }
    } else if (f.id === "shop-power.service-current") {
      const m = metrics();
      if ((!f.ok || f.margin < 1.8) && m.cfg.service_amps < 160) {
        add({ service_amps: 160 }, () => "Raise the service from " + m.cfg.service_amps + " A to 160 A.");
      }
    } else if (f.id === "shop-power.start-current") {
      const m = metrics();
      if (!f.ok && m.start) {
        const worst = m.calc.find((c) => c.m.id === m.start!.module)!;
        const id = worst.m.id;
        const st = worst.m.starter;
        if (st !== "vsd") add({ [id + ".starter"]: "vsd" }, (after) => "Change " + id + " starter from " + st + " to vsd: worst motor start becomes " + f2(after.value) + " A.");
        if (st === "dol") add({ [id + ".starter"]: "soft" }, (after) => "Change " + id + " starter from dol to soft: worst motor start becomes " + f2(after.value) + " A.");
        if (m.cfg.start_interlock_kw === 0) {
          add({ start_interlock_kw: 8 }, (after) => "Add a start interlock limiting other loads to a balanced 8 kW during any motor start: worst motor start becomes " + f2(after.value) + " A.");
        }
      }
    } else if (f.id === "shop-power.feeder-ampacity") {
      const m = metrics();
      if (!f.ok && m.amp.offenders.length) {
        const off = m.amp.offenders[0];
        const c = off.row;
        const id = c.m.id;
        const idx = (CABLE_MENU as readonly number[]).indexOf(c.m.cableMm2);
        if (idx >= 0 && idx < CABLE_MENU.length - 1) {
          const next = CABLE_MENU[idx + 1];
          add({ [id + ".cable_mm2"]: next }, (after) => "Upsize " + id + " cable from " + c.m.cableMm2 + " to " + next + " mm²: ampacity margin becomes " + f2(after.margin) + "×.");
        }
        if (off.kind === "under-ib") {
          const bigger = BREAKERS.find((b) => b >= c.ib - 1e-12);
          if (bigger !== undefined && bigger !== c.inA) {
            add({ [id + ".breaker_a"]: bigger }, (after) => "Fit a " + bigger + " A breaker on " + id + ": ampacity margin becomes " + f2(after.margin) + "×.");
          }
        }
      }
    } else if (f.id === "shop-power.voltage-drop") {
      const m = metrics();
      if (!f.ok) {
        const c = m.drop.worst;
        const id = c.m.id;
        const idx = (CABLE_MENU as readonly number[]).indexOf(c.m.cableMm2);
        if (idx >= 0 && idx < CABLE_MENU.length - 1) {
          const next = CABLE_MENU[idx + 1];
          add({ [id + ".cable_mm2"]: next }, (after) => "Upsize " + id + " cable from " + c.m.cableMm2 + " to " + next + " mm²: voltage drop becomes " + f2(after.value) + " % (was " + f2(f.value) + " %).");
        }
      }
    } else if (f.id === "shop-power.phase-balance") {
      const m = metrics();
      if (!f.ok) {
        const single = m.calc.filter((c) => c.m.phase !== "3ph");
        if (single.length) {
          let bestSingle: { change: PowerChange; after: Finding; desc: string } | null = null;
          for (const c of single) {
            for (const p of PH) {
              if (p === c.m.phase) continue;
              const change: PowerChange = { [c.m.id + ".phase"]: p };
              const after = probe(change, f.id);
              if (!after) continue;
              if (!bestSingle || after.margin > bestSingle.after.margin + 1e-12 || (Math.abs(after.margin - bestSingle.after.margin) <= 1e-12 && after.value < bestSingle.after.value)) {
                bestSingle = { change, after, desc: c.m.id + " from " + c.m.phase + " to " + p };
              }
            }
          }
          const track = { L1: 0, L2: 0, L3: 0 };
          for (const c of m.calc) if (c.m.phase === "3ph") for (const p of PH) track[p] += c.m.diversifiedKw / m.cfg.pf / 3;
          const sorted = single.map((c, idx) => ({ c, idx, kva: c.m.diversifiedKw / m.cfg.pf })).sort((a, b) => b.kva - a.kva || a.idx - b.idx);
          const greedy: PowerChange = {};
          const moved: string[] = [];
          for (const s of sorted) {
            const minVal = Math.min(track.L1, track.L2, track.L3);
            const tied = PH.filter((p) => track[p] <= minVal + 1e-9);
            const chosen = tied.includes(s.c.m.phase as "L1" | "L2" | "L3") ? (s.c.m.phase as "L1" | "L2" | "L3") : tied[0];
            track[chosen] += s.kva;
            if (chosen !== s.c.m.phase) {
              greedy[s.c.m.id + ".phase"] = chosen;
              moved.push(s.c.m.id + " to " + chosen);
            }
          }
          let greedyAfter: Finding | null = null;
          if (moved.length) greedyAfter = probe(greedy, f.id);

          if (bestSingle && bestSingle.after.ok) {
            add(bestSingle.change, (after) => "Move " + bestSingle!.desc + ": phase imbalance becomes " + f2(after.value) + " % (was " + f2(f.value) + " %).");
          } else if (greedyAfter && greedyAfter.margin > Math.max(f.margin, bestSingle?.after.margin ?? -Infinity) + 1e-12) {
            add(greedy, (after) => "Move " + moved.join(", ") + " to balance the phases: phase imbalance becomes " + f2(after.value) + " % (was " + f2(f.value) + " %).");
          } else if (bestSingle) {
            add(bestSingle.change, (after) => "Move " + bestSingle!.desc + ": phase imbalance becomes " + f2(after.value) + " % (was " + f2(f.value) + " %).");
          }
        }
      }
    } else if (f.id === "shop-power.control-supply") {
      const m = metrics();
      if (!f.ok) {
        const steps = [2, 3, 4, 5, 10, 15, 20, 40];
        const nextPsu = (load: number, current: number, max: number) => {
          const need = Math.max(load * 1.2, current + 0.001);
          const pick = steps.find((s) => s >= need && s > current);
          if (pick !== undefined) return pick;
          return Math.min(max, Math.max(Math.ceil(need), current + 1));
        };
        const controlWorst = m.controlMargin <= m.safetyMargin;
        if (controlWorst) {
          const next = nextPsu(m.controlTotal, m.cfg.psu_control_24v_a, 40);
          if (next > m.cfg.psu_control_24v_a) add({ psu_control_24v_a: next }, () => "Raise the 24 V control supply from " + m.cfg.psu_control_24v_a + " A to " + next + " A (review the control load list).");
        } else {
          const next = nextPsu(m.safetyTotal, m.cfg.psu_safety_24v_a, 20);
          if (next > m.cfg.psu_safety_24v_a) add({ psu_safety_24v_a: next }, () => "Raise the 24 V safety supply from " + m.cfg.psu_safety_24v_a + " A to " + next + " A (review the safety load list).");
        }
      }
    } else if (f.id === "shop-power.estop-chain") {
      const m = metrics();
      if (!f.ok) {
        const change: PowerChange = {};
        if (!m.cfg.estop_relay_monitored) change.estop_relay_monitored = true;
        for (const id of m.missingEstop) change[id + ".estop"] = true;
        if (Object.keys(change).length) {
          const parts: string[] = [];
          if (!m.cfg.estop_relay_monitored) parts.push("end the chain at a monitored safety relay");
          if (m.missingEstop.length) parts.push("put " + m.missingEstop.join(", ") + " on the E-stop chain");
          add(change, (after) => parts.join(" and ").replace(/^./, (ch) => ch.toUpperCase()) + " (wire it; a flag is not evidence): coverage becomes " + f2(after.value) + " %.");
        }
      }
    } else if (f.id === "shop-power.module-isolators") {
      const m = metrics();
      if (!f.ok && m.missingIsolator.length) {
        const change: PowerChange = {};
        for (const id of m.missingIsolator) change[id + ".isolator"] = true;
        add(change, (after) => "Fit a lockable isolator on " + m.missingIsolator.join(", ") + " (wire it; a flag is not evidence): coverage becomes " + f2(after.value) + " %.");
      }
    } else if (f.id === "shop-power.sub-metering") {
      const m = metrics();
      if (!f.ok && m.missingMeter.length) {
        const change: PowerChange = {};
        for (const id of m.missingMeter) change[id + ".meter"] = true;
        add(change, (after) => "Fit a sub-meter on " + m.missingMeter.join(", ") + " (wire it; a flag is not evidence): coverage becomes " + f2(after.value) + " %.");
      }
    } else if (f.id === "shop-power.door-disconnect") {
      const m = metrics();
      if (!f.ok) {
        const missing = REQUIRED_DOORS.filter((x) => !m.cfg.door_items.includes(x));
        add({ door_items: [...REQUIRED_DOORS] }, (after) => "Add the missing door item" + (missing.length === 1 ? " (" + missing[0] + ")" : "s") + ": coverage becomes " + f2(after.value) + " %.");
      }
    } else if (f.id === "shop-power.spare-ways") {
      const m = metrics();
      if (!f.ok) {
        const ways = m.cfg.panel_ways + 24;
        add({ panel_ways: ways, feeder_ways: m.cfg.feeder_ways + 1 }, (after) => "Add a 24-way sub-panel fed from a spare way: " + ways + " ways with " + (m.mods.length + m.cfg.feeder_ways + 1) + " used; spare ways become " + f2(after.value) + " % (verify each board).");
      }
    } else if (f.id === "shop-power.solar") {
      const m = metrics();
      if (!f.ok && m.cfg.solar_target_kwp > m.cfg.solar_kwp) {
        add({ solar_kwp: m.cfg.solar_target_kwp }, (after) => "Add roof solar to reach the " + f2(m.cfg.solar_target_kwp) + " kWp target: " + f2(after.value) + " kWp, though it still cannot run the shop.");
      }
    }

    fixes.sort((a, b) => b.margin - a.margin);
    f.fixes = fixes;
  }
}

/** Run the power distribution study for a shop plan. Pure: the same plan always returns the same result. */
export function shopPower(plan: ShopPlan): PowerResult {
  const m = core(plan);
  const findings = rawFindings(m);
  attachFixes(plan, findings);
  const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
  findings.sort((a, b) => rank(a) - rank(b) || a.margin - b.margin || ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const plots = findings.find((f) => f.id === "shop-power.voltage-drop")?.plots;
  return {
    findings,
    schedule: buildSchedule(m),
    singleLine: buildSingleLine(m),
    ...(plots ? { plots } : {}),
  };
}

/** Just the findings, in the same order as shopPower(plan).findings. */
export function powerFindings(plan: ShopPlan): Finding[] {
  return shopPower(plan).findings;
}
