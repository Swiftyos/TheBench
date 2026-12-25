// Safety case for a shop plan: stopping, guarding, detection, lock-out, evidence and the before-first-run list.
// Design: hardware/container-chopshop/A/design/05-safety-case.md. Plain rule arithmetic, O(n), no engine and no I/O.
// Design screen only, never certification, never permission to run. Missing evidence fails by name.
import { finding, type Finding } from "../finding";
import type { ShopPlan } from "../../shop/plan";
import { DEFAULT_FACTS, FIRE_FLAGS, LOTO_FLAGS, MODULE_TYPES, SAFETY_DEFAULTS, type FireFlags, type LotoFlags, type MotionKind, type SafetyFunctionRecord, type SafetyProduct, type SafetyLevel, type StopCategory, type Tier } from "../../shop/safety-plan";

// ---------- small helpers ----------

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const f2 = (x: number, d = 2) => (Number.isFinite(x) ? (Math.abs(x) < 0.005 && d > 0 ? 0 : x).toFixed(d) : "∞");
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const str = (x: unknown) => (typeof x === "string" && x.trim().length ? x.trim() : undefined);
const LEVELS: SafetyLevel[] = ["a", "b", "c", "d", "e"];
const CAT_MAX: Record<string, SafetyLevel> = { b: "b", "1": "c", "2": "d", "3": "d", "4": "e" };

// ---------- result shapes (§5) ----------

export type HazardRow = {
  id: string;
  hazard: string;
  modules: string[];
  severity: number;
  initialLikelihood: number;
  initialScore: number;
  control: string;
  byFunctionOrFact: string;
  done: boolean;
  residualLikelihood: number;
  residualScore: number;
  aboveTolerance: boolean;
  status: "open" | "above tolerance" | "controlled";
};

export type FunctionRow = {
  id: string;
  name: string;
  hazardIds: string[];
  S: number | null;
  F: number | null;
  P: number | null;
  plr: string;
  category: string;
  device: string;
  pl: string;
  passes: boolean;
  margin: number;
  evidence: string;
  covers: string[];
  reasons: string[];
};

export type StopTrigger = "e-stop" | "interlock" | "power-loss";
export type BudgetRow = {
  module: string;
  type: string;
  motion: MotionKind;
  stopCat: number | null;
  trigger: StopTrigger;
  tDetectMs: number;
  tLogicMs: number;
  tOutputMs: number;
  tMotionMs: number | null;
  totalMs: number | null;
  limitMs: number;
  passes: boolean;
  missing?: true;
};

export type ChainRow = { id: string; name: string; inPlace: boolean; from: string };

export type ForbiddenRow = { id: string; name: string; inPlace: boolean; from: string };

export type ChecklistItem = {
  id: string;
  kind: "design" | "test" | "sign";
  item: string;
  done: boolean;
  missing: string;
  whoSigns: string;
};

export type SafetyResult = {
  findings: Finding[];
  hazardLog: HazardRow[];
  functions: FunctionRow[];
  stopBudget: BudgetRow[];
  fireChain: ChainRow[];
  forbidden: ForbiddenRow[];
  checklist: ChecklistItem[];
  /** Present only when no laser module is fitted. */
  laserNote?: string;
};

export type SafetyChange = Record<string, unknown>;

// ---------- fixed tables ----------

type TypeDefault = { motion: MotionKind; stopCat?: StopCategory; brake?: boolean; rampMs?: number; coastMs?: number };

/** Placeholder module-type defaults from the safety case §6. Measured data must replace them. */
export const TYPE_DEFAULTS: Record<string, TypeDefault> = {
  router: { motion: "reached", stopCat: 0, brake: false, coastMs: 480 },
  "thrust-rig": { motion: "reached", stopCat: 0, brake: false, coastMs: 280 },
  gantry: { motion: "reached", stopCat: 1, brake: true, rampMs: 300 },
  mill: { motion: "reached", stopCat: 1, brake: true, rampMs: 250 },
  shuttle: { motion: "reached", stopCat: 1, brake: true, rampMs: 250 },
  lift: { motion: "reached", stopCat: 1, brake: true, rampMs: 200 },
  press: { motion: "reached", stopCat: 0, brake: true, rampMs: 150 },
  "heat-press": { motion: "reached", stopCat: 0, brake: true, rampMs: 150 },
  cobot: { motion: "reached", stopCat: 1, brake: true, rampMs: 150 },
  "pick-place": { motion: "reached", stopCat: 1, brake: true, rampMs: 150 },
  reflow: { motion: "reached", stopCat: 1, brake: true, rampMs: 150 },
  "joint-rig": { motion: "reached", stopCat: 1, brake: true, rampMs: 120 },
  printer: { motion: "reached", stopCat: 1, brake: true, rampMs: 100 },
  gripper: { motion: "reached", stopCat: 1, brake: true, rampMs: 80 },
  welder: { motion: "none" },
  heater: { motion: "none" },
  oven: { motion: "none" },
  bench: { motion: "none" },
  vision: { motion: "none" },
  cmm: { motion: "none" },
  lighting: { motion: "none" },
  sockets: { motion: "none" },
  controls: { motion: "none" },
  rack: { motion: "none" },
  battery: { motion: "none" },
  "dust-extractor": { motion: "enclosed" },
  "fume-extractor": { motion: "enclosed" },
  mua: { motion: "enclosed" },
  hvac: { motion: "enclosed" },
  compressor: { motion: "enclosed" },
  laser: { motion: "enclosed" },
};

type HazardDef = { id: string; name: string; brings: string[]; S: number; L: number; controls: string[] };

/** Fourteen provisional hazard rows from §6; controls are function ids or fact names. */
export const HAZARD_DEFS: HazardDef[] = [
  { id: "dust-wood-al", name: "Wood and aluminium dust", brings: ["router", "mill", "dust-extractor"], S: 4, L: 5, controls: ["function:airflow", "function:guards", "fact:cfFilter", "fact:housekeeping"] },
  { id: "dust-cf", name: "Carbon-fibre dust", brings: ["router", "mill", "dust-extractor"], S: 3, L: 5, controls: ["function:airflow", "function:guards", "fact:cfFilter", "fact:dustRating"] },
  { id: "vapour-resin", name: "Resin vapour", brings: ["oven", "heat-press", "fume-extractor"], S: 3, L: 5, controls: ["function:airflow", "function:guards", "fact:hepaPositive", "fact:housekeeping"] },
  { id: "fume-weld", name: "Welding fume", brings: ["welder", "heater", "fume-extractor"], S: 3, L: 5, controls: ["function:airflow", "function:guards", "fact:weldingCurtain", "fact:hepaPositive"] },
  { id: "fume-solder", name: "Solder fume", brings: ["pick-place", "reflow", "bench"], S: 2, L: 5, controls: ["function:airflow", "function:guards", "fact:hepaPositive", "fact:housekeeping"] },
  { id: "lithium", name: "Lithium battery fire", brings: ["battery", "sockets"], S: 4, L: 4, controls: ["function:battery", "function:fire", "function:airflow", "function:guards"] },
  { id: "electric", name: "Electrical shock and arc", brings: ["all"], S: 4, L: 4, controls: ["function:estop", "fact:isolatorsAll", "fact:elv24", "fact:electricianOnly"] },
  { id: "air", name: "Stored air and sudden movement", brings: ["compressor", "gripper"], S: 3, L: 4, controls: ["function:air-dump", "function:estop", "fact:springBrakes", "fact:airIsolator"] },
  { id: "hot", name: "Hot surfaces", brings: ["oven", "reflow", "heater", "heat-press", "printer"], S: 2, L: 5, controls: ["function:hot-surface", "function:guards", "fact:overTempCutout", "fact:tamperProofInterlocks"] },
  { id: "robot", name: "Robot and powered axes", brings: ["cobot", "gantry", "lift", "shuttle", "gripper", "press"], S: 4, L: 4, controls: ["function:estop", "function:door-interlock", "function:guards", "function:locked-door-arming"] },
  { id: "rotating", name: "Rotating tools", brings: ["router", "mill", "thrust-rig"], S: 4, L: 4, controls: ["function:guards", "function:estop", "function:locked-door-arming", "fact:tamperProofInterlocks"] },
  { id: "noise", name: "Noise", brings: ["router", "mill", "dust-extractor", "compressor", "thrust-rig"], S: 2, L: 5, controls: ["function:guards", "function:locked-door-arming", "fact:acousticLining", "fact:noiseSurvey"] },
  { id: "confined", name: "Confined space and one door", brings: ["all"], S: 4, L: 4, controls: ["function:locked-door-arming", "function:presence", "fact:buddyRule", "function:fire"] },
  { id: "falling", name: "Falling modules and parts", brings: ["upper-slide-out"], S: 3, L: 4, controls: ["function:locked-door-arming", "fact:drawerStops", "fact:liftAssist", "fact:servicePlatform"] },
];

type FnReq = { id: string; name: string; when: (types: Set<string>) => boolean; scope: (mods: Mod[]) => string[] };

const AIRFLOW_TYPES = ["router", "mill", "dust-extractor", "oven", "heat-press", "fume-extractor", "welder", "heater", "pick-place", "reflow", "bench", "printer", "laser"];
const HOT_TYPES = ["oven", "reflow", "heater", "heat-press", "printer"];
const AIR_TYPES = ["compressor", "gripper"];
const ALL_IDS = (mods: Mod[]) => mods.map((m) => m.id);
const OF_TYPES = (mods: Mod[], types: string[]) => mods.filter((m) => types.includes(m.type)).map((m) => m.id);

/** Required safety functions, generated from the equipment and the cell. */
export const FUNCTION_REQS: FnReq[] = [
  { id: "estop", name: "Emergency stop", when: () => true, scope: ALL_IDS },
  { id: "fire", name: "Fire detection and isolation", when: () => true, scope: ALL_IDS },
  { id: "door-interlock", name: "Door interlock", when: () => true, scope: ALL_IDS },
  { id: "locked-door-arming", name: "Locked-door arming", when: () => true, scope: ALL_IDS },
  { id: "presence", name: "Presence detection", when: () => true, scope: ALL_IDS },
  { id: "guards", name: "Fixed and interlocked guards", when: () => true, scope: ALL_IDS },
  { id: "airflow", name: "Airflow switch and extraction", when: (t) => AIRFLOW_TYPES.some((x) => t.has(x)), scope: (m) => OF_TYPES(m, AIRFLOW_TYPES) },
  { id: "hot-surface", name: "Hot-surface cut-out", when: (t) => HOT_TYPES.some((x) => t.has(x)), scope: (m) => OF_TYPES(m, HOT_TYPES) },
  { id: "battery", name: "Battery cabinet interlock", when: (t) => t.has("battery"), scope: (m) => OF_TYPES(m, ["battery"]) },
  { id: "air-dump", name: "Air dump", when: (t) => AIR_TYPES.some((x) => t.has(x)), scope: (m) => OF_TYPES(m, AIR_TYPES) },
  { id: "laser", name: "Laser enclosure interlock", when: (t) => t.has("laser"), scope: (m) => OF_TYPES(m, ["laser"]) },
];

const FN_ALIASES: Record<string, string> = {
  estop: "estop",
  emergencystop: "estop",
  estopfunction: "estop",
  doorinterlock: "door-interlock",
  door: "door-interlock",
  doorguard: "door-interlock",
  guardeddoor: "door-interlock",
  lockeddoorarming: "locked-door-arming",
  lockeddoor: "locked-door-arming",
  arming: "locked-door-arming",
  safetyarming: "locked-door-arming",
  presence: "presence",
  presencedetection: "presence",
  presencecheck: "presence",
  lightcurtain: "presence",
  scanner: "presence",
  airflow: "airflow",
  airflowswitch: "airflow",
  extraction: "airflow",
  extractioninterlock: "airflow",
  airflowsensor: "airflow",
  fire: "fire",
  firedetection: "fire",
  firesuppression: "fire",
  firechain: "fire",
  firesystem: "fire",
  battery: "battery",
  batterycabinet: "battery",
  batteryinterlock: "battery",
  batterycharging: "battery",
  guards: "guards",
  guarding: "guards",
  guard: "guards",
  enclosure: "guards",
  fixedguards: "guards",
  hotsurface: "hot-surface",
  hotsurfacecutout: "hot-surface",
  hotsurfaceprotection: "hot-surface",
  hotsurfaceguard: "hot-surface",
  airdump: "air-dump",
  airdumpvalve: "air-dump",
  airdumpinterlock: "air-dump",
  laser: "laser",
  laserenclosure: "laser",
  laserinterlock: "laser",
};

const FIRE_ALIASES: Record<keyof FireFlags, string[]> = {
  smokeLower: ["smokelower", "lowersmoke", "smokedetectionlower", "lowersmokedetection", "smokelowerzone", "smokelowerdetection"],
  smokeUpper: ["smokeupper", "uppersmoke", "smokedetectionupper", "uppersmokedetection", "smokeupperzone", "smokeupperdetection"],
  alarmOut: ["alarmout", "remotealarm", "remotealarmout", "alarmremote", "remoteescalation", "escalation"],
  autoIsolation: ["autoisolation", "automaticisolation", "automaticprocessisolation", "processisolation", "auto isolate", "autoisolate"],
  suppressLower: ["suppresslower", "lowersuppression", "suppressionlower", "suppresslowerzone", "lowersuppress"],
  suppressUpper: ["suppressupper", "uppersuppression", "suppressionupper", "suppressupperzone", "uppersuppress"],
  maintainedSupply: ["maintainedsupply", "maintained", "maintainedcircuit", "maintainedpower", "maintainedsupplies", "firemaintainedsupply"],
};

const LOTO_ALIASES: Record<keyof LotoFlags, string[]> = {
  mainDisconnect: ["maindisconnect", "lockablemaindisconnect", "main", "mainisolator"],
  moduleIsolator: ["moduleisolator", "lockableisolatorpermodule", "isolators", "moduleisolators", "isolatorsall"],
  airIsolator: ["airisolator", "lockableairisolator", "airisolators", "airisolate"],
  airDump: ["airdump", "airdumpvalve", "dumpvalve"],
  haspPadlocks: ["hasppadlocks", "hasp", "padlocks", "hasps", "haspandpadlocks"],
  procedure: ["procedure", "writtenprocedure", "documentedprocedure", "lotoprocedure", "writtendocumentedprocedure"],
  gravityProp: ["gravityprop", "gravityaxisprop", "gravprop", "gravityprops"],
};

const FACT_ALIASES: Record<string, string> = {
  dustrating: "dustRating",
  cffilter: "cfFilter",
  combustiblefilter: "cfFilter",
  housekeeping: "housekeeping",
  weldingcurtain: "weldingCurtain",
  hepapositive: "hepaPositive",
  overtempcutout: "overTempCutout",
  springbrakes: "springBrakes",
  acousticlining: "acousticLining",
  noisesurvey: "noiseSurvey",
  buddyrule: "buddyRule",
  drawerstops: "drawerStops",
  liftassist: "liftAssist",
  serviceplatform: "servicePlatform",
  isolatorsall: "isolatorsAll",
  airisolator: "airIsolator",
  elv24: "elv24",
  electricianonly: "electricianOnly",
  tamperproofinterlocks: "tamperProofInterlocks",
  tamperproof: "tamperProofInterlocks",
  filtermonitor: "filterMonitor",
};

const CHECKLIST_DEFS: { id: string; kind: ChecklistItem["kind"]; item: string; whoSigns: string }[] = [
  { id: "D1", kind: "design", item: "Hazard log complete and all controls verified, worst residual ≤ 8", whoSigns: "Safety engineer" },
  { id: "D2", kind: "design", item: "Every required safety function validated", whoSigns: "Safety engineer" },
  { id: "D3", kind: "design", item: "Stop-time budget ≤ 500 ms on measured stopping data, not nominal", whoSigns: "Safety engineer" },
  { id: "D4", kind: "design", item: "All moving equipment has data for every trigger", whoSigns: "Safety engineer" },
  { id: "D5", kind: "design", item: "Lock-out kit complete: lockable main, module and air isolators, hasp and padlocks, air dump, gravity-axis prop, written procedure", whoSigns: "Safety engineer" },
  { id: "E1", kind: "test", item: "Stop time measured on every moving module at worst load; study re-run with the measured numbers", whoSigns: "Technician, witnessed by safety engineer" },
  { id: "E2", kind: "test", item: "E-stop test: every E-stop device stops every counted module within the budget (one sheet per device)", whoSigns: "Technician and safety engineer" },
  { id: "E3", kind: "test", item: "Interlock defeat test: door interlock, locked-door arming and presence detection each trip the chain and are logged", whoSigns: "Technician and safety engineer" },
  { id: "E4", kind: "test", item: "Airflow switch test: blocked or failed extraction stops the cutting, welding, fume and heating modules and raises the alarm", whoSigns: "Technician and safety engineer" },
  {
    id: "E5",
    kind: "test",
    item: "Specialist test with approved stimuli at worst sources, both tiers and cabinet: verify alarm, remote notice, process shutdown, maintained supplies and simulated release into a test load. Require separate suppression acceptance and containment evidence.",
    whoSigns: "Fire specialist and safety engineer",
  },
  { id: "E6", kind: "test", item: "Guard reach-over check measured against the ISO 13855 / ISO 13857 distances for each opening and pinch point", whoSigns: "Technician and safety engineer" },
  { id: "S1", kind: "sign", item: "Written risk assessment and the safety file signed by a qualified safety engineer", whoSigns: "Qualified safety engineer" },
  { id: "S2", kind: "sign", item: "Lock-out procedure written, demonstrated and signed by every person who enters the cell", whoSigns: "Every entrant" },
  { id: "S3", kind: "sign", item: "Emergency plan: rescue of a person inside, lone-working rule, fire brigade called and access agreed", whoSigns: "Owner and fire brigade liaison" },
  { id: "S4", kind: "sign", item: "Noise survey (NEED-020) done and hearing-protection zones marked", whoSigns: "Acoustic surveyor" },
  { id: "S5", kind: "sign", item: "Induction: everyone who arms the cell has been shown the forbidden uses and signed the list", whoSigns: "Every operator" },
];

const ORDER = [
  "shop-safety.hazards",
  "shop-safety.hazards.open",
  "shop-safety.stop",
  "shop-safety.stop-missing",
  "shop-safety.estop-cover",
  "shop-safety.estop-reach",
  "shop-safety.interlocks",
  "shop-safety.detect",
  "shop-safety.isolate",
  "shop-safety.fire-chain",
  "shop-safety.forbidden",
  "shop-safety.door-gauge",
  "shop-safety.upper-mass",
  "shop-safety.piece-mass",
  "shop-safety.walkway",
  "shop-safety.loto",
  "shop-safety.first-run",
];

// ---------- risk graph for PLr ----------

/** ISO 13849-1 risk graph: S, F and P each 1 or 2 → required performance level a–e. */
export function plrFor(S: number, F: number, P: number): SafetyLevel {
  if (S === 1 && F === 1 && P === 1) return "a";
  if (S === 1 && F === 1 && P === 2) return "b";
  if (S === 1 && F === 2 && P === 1) return "b";
  if (S === 1 && F === 2 && P === 2) return "c";
  if (S === 2 && F === 1 && P === 1) return "c";
  if (S === 2 && F === 1 && P === 2) return "d";
  if (S === 2 && F === 2 && P === 1) return "d";
  return "e";
}

const higherLevel = (a: SafetyLevel, b: SafetyLevel) => (LEVELS.indexOf(a) >= LEVELS.indexOf(b) ? a : b);

// ---------- resolution and validation ----------

type Mod = {
  raw: Record<string, unknown>;
  id: string;
  name: string;
  type: string;
  motion: MotionKind;
  stopCat: number | null;
  brake: boolean;
  rampMs?: number;
  coastMs?: number;
  estop: boolean;
  contactor: boolean;
  massKg?: number;
  maxPieceKg?: number;
  tier?: Tier;
  slidesOut: boolean;
  timed: boolean;
  missingTimes: boolean;
};

type Ctx = {
  plan: ShopPlan;
  mods: Mod[];
  typeSet: Set<string>;
  num: {
    stop_max_ms: number;
    t_detect_ms: number;
    t_logic_ms: number;
    t_output_ms: number;
    t_brake_ms: number;
    corridor_m: number;
    corridor_clear_m: number;
    estop_far_m: number;
    residual_max: number;
    detect_max_s: number;
    smoke_grow_s: number;
    detector_response_s: number;
    confirm_s: number;
    isolate_max_s: number;
    panel_output_s: number;
    contactor_dropout_s: number;
    suppress_delay_s: number;
    door_w_m: number;
    door_h_m: number;
    upper_mass_max_kg: number;
    piece_mass_max_kg: number;
    walkway_min_mm: number;
  };
  relay: "monitored" | "none";
  estops: { id: string; atM: number }[];
  functions: { raw: SafetyFunctionRecord; id: string; rec: SafetyFunctionRecord }[];
  fire: FireFlags;
  loto: LotoFlags;
  charging: "cabinet-only" | "loose";
  personInside: boolean;
  facts: Record<string, boolean>;
  checklist: Record<string, boolean>;
  reassess: Record<string, Record<string, unknown>>;
  products: SafetyProduct[];
};

export const SAFETY_KNOB_RANGES: Record<string, [number, number]> = {
  stop_max_ms: [100, 500],
  t_detect_ms: [5, 100],
  t_logic_ms: [10, 100],
  t_output_ms: [10, 100],
  t_brake_ms: [30, 400],
  corridor_m: [8, 12],
  corridor_clear_m: [0, 1.2],
  estop_far_m: [3, 10],
  residual_max: [4, 8],
  detect_max_s: [10, 60],
  smoke_grow_s: [5, 120],
  detector_response_s: [3, 30],
  confirm_s: [0, 15],
  isolate_max_s: [1, 30],
  panel_output_s: [0.02, 0.5],
  contactor_dropout_s: [0.01, 0.1],
  suppress_delay_s: [0, 30],
  door_w_m: [1.5, 2.3],
  door_h_m: [1.8, 2.5],
  upper_mass_max_kg: [60, 120],
  piece_mass_max_kg: [100, 250],
  walkway_min_mm: [500, 900],
};

function readBool(v: unknown, name: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${name} must be true or false`);
  return v;
}

export function defaultEstops(corridor: number): { id: string; atM: number }[] {
  const out: { id: string; atM: number }[] = [{ id: "estop-door", atM: 0 }];
  const maxX = Math.min(10.375, corridor - 0.01);
  let k = 0;
  for (let x = 1.375; x <= maxX + 1e-9; x += 0.75) {
    k++;
    out.push({ id: `estop-a-${String(k).padStart(2, "0")}`, atM: x });
    out.push({ id: `estop-b-${String(k).padStart(2, "0")}`, atM: x });
  }
  out.push({ id: "estop-far", atM: corridor });
  return out;
}

/** Farthest walk to the nearest E-stop: larger of uncovered ends and half the largest gap. */
export function estopReach(estops: { atM: number }[], corridor: number): { reach: number; ends: number; largestGap: number } {
  const ats = estops.map((e) => e.atM).sort((a, b) => a - b);
  if (!ats.length) return { reach: corridor, ends: corridor, largestGap: corridor };
  const ends = Math.max(ats[0], corridor - ats[ats.length - 1]);
  let largestGap = 0;
  for (let i = 1; i < ats.length; i++) largestGap = Math.max(largestGap, ats[i] - ats[i - 1]);
  if (ats.length === 1) largestGap = corridor;
  return { reach: Math.max(ends, largestGap / 2), ends, largestGap };
}

function resolve(plan: ShopPlan): Ctx {
  if (!isObj(plan)) throw new Error("safety study needs a shop plan");
  if (!Array.isArray(plan.modules) || plan.modules.length === 0) throw new Error("safety study needs a non-empty module list");
  const s: Record<string, unknown> = isObj(plan.safety) ? plan.safety : {};
  const num = {} as Ctx["num"];
  for (const key of Object.keys(SAFETY_KNOB_RANGES) as (keyof Ctx["num"])[]) {
    let fallback: number = (SAFETY_DEFAULTS as unknown as Record<string, number>)[key] ?? 0;
    if (key === "corridor_m" && s.corridor_m === undefined && typeof plan.corridor_m === "number") fallback = plan.corridor_m;
    if (key === "corridor_clear_m" && s.corridor_clear_m === undefined && typeof plan.corridor_clear_m === "number") fallback = plan.corridor_clear_m;
    const raw = key === "corridor_m" && s.corridor_m === undefined && plan.corridor_m !== undefined ? plan.corridor_m : key === "corridor_clear_m" && s.corridor_clear_m === undefined && plan.corridor_clear_m !== undefined ? plan.corridor_clear_m : s[key];
    if (raw === undefined) num[key] = fallback;
    else {
      if (typeof raw !== "number" || !Number.isFinite(raw)) throw new Error(`${key} must be a finite number`);
      const [lo, hi] = SAFETY_KNOB_RANGES[key];
      if (raw < lo || raw > hi) throw new Error(`${key} = ${raw} is outside the allowed range ${lo}–${hi}${raw > hi ? " — relaxed limits are refused" : ""}`);
      num[key] = raw;
    }
  }

  const seenIds = new Set<string>();
  const mods: Mod[] = [];
  for (const rawMod of plan.modules as unknown[]) {
    if (!isObj(rawMod)) throw new Error("each module must be an object");
    const id = str(rawMod.id);
    if (!id) throw new Error("every module needs an id");
    if (seenIds.has(id)) throw new Error(`duplicate module id "${id}"`);
    seenIds.add(id);
    const typeRaw = str(rawMod.type);
    if (!typeRaw) throw new Error(`module ${id}: missing equipment type`);
    if (!(MODULE_TYPES as readonly string[]).includes(typeRaw)) throw new Error(`module ${id}: unknown equipment type "${typeRaw}"`);
    const type = typeRaw;
    const td = TYPE_DEFAULTS[type];
    const typeSet = new Set<string>(); // placeholder, filled later
    void typeSet;
    const motionRaw = rawMod.motion ?? td.motion;
    if (motionRaw !== "reached" && motionRaw !== "enclosed" && motionRaw !== "none") throw new Error(`module ${id}: motion must be reached, enclosed or none`);
    const motion = motionRaw as MotionKind;

    const hasAnyTiming = rawMod.stopCat !== undefined || rawMod.brake !== undefined || rawMod.rampMs !== undefined || rawMod.coastMs !== undefined;
    let stopCat: number | null = null;
    let brake = td.brake === true;
    let rampMs: number | undefined;
    let coastMs: number | undefined;
    let timed = false;
    let missingTimes = false;

    const numOr = (key: "rampMs" | "coastMs", lo: number, hi: number): number | undefined => {
      const v = rawMod[key];
      if (v === undefined) return undefined;
      if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`module ${id}: ${key} must be a finite number`);
      if (v < lo || v > hi) throw new Error(`module ${id}: ${key} = ${v} is outside the allowed range ${lo}–${hi}`);
      return v;
    };

    if (motion === "none") {
      stopCat = rawMod.stopCat === 1 ? 1 : 0;
      brake = false;
      timed = true;
    } else if (motion === "reached") {
      timed = true;
      const sc = rawMod.stopCat ?? td.stopCat;
      if (sc !== 0 && sc !== 1) throw new Error(`module ${id}: stopCat must be 0 or 1`);
      stopCat = sc;
      if (rawMod.brake !== undefined) brake = readBool(rawMod.brake, `module ${id}: brake`);
      rampMs = numOr("rampMs", 30, 2000) ?? td.rampMs;
      coastMs = numOr("coastMs", 0, 5000) ?? td.coastMs;
      if (stopCat === 1) {
        if (rampMs === undefined) throw new Error(`module ${id}: rampMs is required for a category 1 stop`);
        if (!brake && coastMs === undefined) throw new Error(`module ${id}: coastMs is required for power loss without a brake`);
      } else {
        if (!brake && coastMs === undefined) throw new Error(`module ${id}: coastMs is required for a category 0 stop without a brake`);
        if (rampMs !== undefined && rampMs < 30) throw new Error(`module ${id}: rampMs is outside the allowed range 30–2000`);
      }
    } else {
      // enclosed: TBD unless the maker supplied every trigger input
      if (hasAnyTiming) {
        const sc = rawMod.stopCat;
        if (sc !== 0 && sc !== 1) throw new Error(`module ${id}: stopCat must be 0 or 1 when stopping times are given`);
        stopCat = sc;
        if (rawMod.brake !== undefined) brake = readBool(rawMod.brake, `module ${id}: brake`);
        rampMs = numOr("rampMs", 30, 2000);
        coastMs = numOr("coastMs", 0, 5000);
        if (stopCat === 1) {
          if (rampMs === undefined) throw new Error(`module ${id}: rampMs is required for a category 1 stop`);
          if (!brake && coastMs === undefined) throw new Error(`module ${id}: coastMs is required for power loss without a brake`);
        } else if (!brake && coastMs === undefined) throw new Error(`module ${id}: coastMs is required for a category 0 stop without a brake`);
        timed = true;
      } else {
        missingTimes = true;
        stopCat = null;
      }
    }

    const readMass = (key: "massKg" | "maxPieceKg"): number | undefined => {
      const v = rawMod[key];
      if (v === undefined) return undefined;
      if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) throw new Error(`module ${id}: ${key} must be a positive finite number`);
      return v;
    };
    const massKg = readMass("massKg");
    const maxPieceKg = readMass("maxPieceKg");
    if (rawMod.pieces !== undefined) {
      if (!Array.isArray(rawMod.pieces)) throw new Error(`module ${id}: pieces must be a list of numbers`);
      for (const p of rawMod.pieces as unknown[]) if (typeof p !== "number" || !Number.isFinite(p) || p <= 0) throw new Error(`module ${id}: every piece mass must be a positive finite number`);
    }
    let tier: Tier | undefined;
    if (rawMod.tier !== undefined) {
      const t = str(rawMod.tier)?.toLowerCase();
      if (t === "lower" || t === "l") tier = "lower";
      else if (t === "upper" || t === "u") tier = "upper";
      else throw new Error(`module ${id}: tier must be lower or upper`);
    }
    const slidesOut = rawMod.slidesOut === undefined ? false : readBool(rawMod.slidesOut, `module ${id}: slidesOut`);
    if (tier === "upper" && slidesOut && massKg === undefined) throw new Error(`module ${id}: massKg is required for an upper-tier slide-out module`);
    const estop = rawMod.estop === undefined ? true : readBool(rawMod.estop, `module ${id}: estop`);
    const contactor = rawMod.contactor === undefined ? true : readBool(rawMod.contactor, `module ${id}: contactor`);

    mods.push({ raw: rawMod, id, name: str(rawMod.name) ?? id, type, motion, stopCat, brake, rampMs, coastMs, estop, contactor, massKg, maxPieceKg, tier, slidesOut, timed, missingTimes });
  }
  const typeSet = new Set(mods.map((m) => m.type));

  // relay
  const relayRaw = s.relay ?? "monitored";
  if (relayRaw !== "monitored" && relayRaw !== "none") throw new Error(`safety.relay must be monitored or none`);
  const relay = relayRaw;

  // estops
  const estopsRaw = s.estops ?? plan.estops;
  let estops: { id: string; atM: number }[];
  if (estopsRaw === undefined) estops = defaultEstops(num.corridor_m);
  else {
    if (!Array.isArray(estopsRaw)) throw new Error("safety.estops must be a list");
    const seenE = new Set<string>();
    estops = [];
    for (const e of estopsRaw as unknown[]) {
      if (!isObj(e)) throw new Error("each E-stop device must be an object with id and atM");
      const eid = str(e.id);
      if (!eid) throw new Error("each E-stop device needs an id");
      if (seenE.has(eid)) throw new Error(`duplicate E-stop id "${eid}"`);
      seenE.add(eid);
      const atM = e.atM;
      if (typeof atM !== "number" || !Number.isFinite(atM)) throw new Error(`E-stop ${eid}: atM must be a finite number`);
      if (atM < 0 || atM > num.corridor_m) throw new Error(`E-stop ${eid}: atM = ${atM} is outside the corridor 0–${num.corridor_m} m`);
      estops.push({ id: eid, atM });
    }
  }

  // functions
  const fnRaw = s.functions ?? [];
  if (!Array.isArray(fnRaw)) throw new Error("safety.functions must be a list");
  const fns: Ctx["functions"] = [];
  const seenFn = new Set<string>();
  for (const f of fnRaw as unknown[]) {
    if (!isObj(f)) throw new Error("each safety function must be an object");
    const rid = str(f.id);
    if (!rid) throw new Error("each safety function needs an id");
    const id = FN_ALIASES[norm(rid)] ?? rid;
    if (seenFn.has(id)) throw new Error(`duplicate safety function id "${id}"`);
    seenFn.add(id);
    fns.push({ raw: f as unknown as SafetyFunctionRecord, id, rec: f as unknown as SafetyFunctionRecord });
  }

  // fire flags
  const fireIn = s.fire === undefined ? {} : s.fire;
  if (!isObj(fireIn)) throw new Error("safety.fire must be an object of flags");
  const fireNorm = new Map<string, boolean>();
  for (const [k, v] of Object.entries(fireIn)) {
    if (typeof v !== "boolean") throw new Error(`safety.fire.${k} must be true or false`);
    fireNorm.set(norm(k), v);
  }
  const fire = {} as FireFlags;
  for (const flag of FIRE_FLAGS) {
    let val: boolean | undefined;
    for (const a of FIRE_ALIASES[flag]) if (fireNorm.has(norm(a))) val = fireNorm.get(norm(a));
    if (val === undefined) {
      // forgiving fuzzy match for long flag names
      for (const [k, v] of fireNorm) if (k.includes(norm(flag)) || norm(flag).includes(k)) val = v;
    }
    fire[flag] = val === undefined ? true : val;
  }

  // LOTO flags
  const lotoIn = s.loto === undefined ? {} : s.loto;
  if (!isObj(lotoIn)) throw new Error("safety.loto must be an object of flags");
  const lotoNorm = new Map<string, boolean>();
  for (const [k, v] of Object.entries(lotoIn)) {
    if (typeof v !== "boolean") throw new Error(`safety.loto.${k} must be true or false`);
    lotoNorm.set(norm(k), v);
  }
  const lotoDefault: LotoFlags = { mainDisconnect: true, moduleIsolator: true, airIsolator: true, airDump: true, haspPadlocks: true, procedure: false, gravityProp: true };
  const loto = {} as LotoFlags;
  for (const flag of LOTO_FLAGS) {
    let val: boolean | undefined;
    for (const a of LOTO_ALIASES[flag]) if (lotoNorm.has(norm(a))) val = lotoNorm.get(norm(a));
    loto[flag] = val === undefined ? lotoDefault[flag] : val;
  }

  // charging and operation
  const chargingRaw = s.charging ?? "cabinet-only";
  if (chargingRaw !== "cabinet-only" && chargingRaw !== "loose") throw new Error("safety.charging must be cabinet-only or loose");
  const charging = chargingRaw;
  const opIn = s.operation === undefined ? {} : s.operation;
  if (!isObj(opIn)) throw new Error("safety.operation must be an object");
  const personInside = opIn.personInsideWhileArmed === undefined ? false : readBool(opIn.personInsideWhileArmed, "safety.operation.personInsideWhileArmed");

  // facts
  const factsIn = s.facts === undefined ? {} : s.facts;
  if (!isObj(factsIn)) throw new Error("safety.facts must be an object of flags");
  const facts: Record<string, boolean> = {};
  for (const name of DEFAULT_FACTS) facts[name] = true;
  facts.filterMonitor = false;
  for (const [k, v] of Object.entries(factsIn)) {
    const b = readBool(v, `safety.facts.${k}`);
    const canon = FACT_ALIASES[norm(k)] ?? k;
    facts[canon] = b;
  }
  // checklist
  const chkIn = s.checklist === undefined ? {} : s.checklist;
  if (!isObj(chkIn)) throw new Error("safety.checklist must be an object of evidence flags");
  const checklist: Record<string, boolean> = {};
  for (const c of CHECKLIST_DEFS) checklist[c.id] = false;
  for (const [k, v] of Object.entries(chkIn)) {
    const b = readBool(v, `safety.checklist.${k}`);
    checklist[k.toUpperCase()] = b;
  }

  // hazard reassessments
  const hzIn = s.hazards === undefined ? {} : s.hazards;
  if (!isObj(hzIn)) throw new Error("safety.hazards must be an object keyed by hazard id");
  const reassess: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(hzIn)) {
    if (!isObj(v)) throw new Error(`safety.hazards.${k} must be an object`);
    const residual = isObj(v.residual) ? v.residual : {};
    const pairs: [string, unknown][] = [
      ["severity", v.severity ?? v.S ?? residual.severity ?? residual.S],
      ["likelihood", v.likelihood ?? v.L ?? residual.likelihood ?? residual.L],
    ];
    for (const [name, rawVal] of pairs) {
      if (rawVal !== undefined && (typeof rawVal !== "number" || !Number.isFinite(rawVal) || rawVal < 1)) throw new Error(`safety.hazards.${k}.${name} must be a positive finite number`);
    }
    reassess[k] = v;
  }

  // products
  const prodIn = plan.products ?? s.products ?? [];
  if (!Array.isArray(prodIn)) throw new Error("products must be a list");
  const products: SafetyProduct[] = [];
  for (const p of prodIn as unknown[]) {
    if (!isObj(p)) throw new Error("each product must be an object");
    const dim = (key: "widthM" | "heightM" | "lengthM", alt: string): number => {
      const v = p[key] ?? p[alt];
      if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) throw new Error(`product ${str(p.id) ?? "?"}: ${key} must be a positive finite number`);
      return v;
    };
    products.push({
      id: str(p.id) ?? `product-${products.length + 1}`,
      name: str(p.name),
      widthM: dim("widthM", "width"),
      heightM: dim("heightM", "height"),
      lengthM: dim("lengthM", "length"),
      food: p.food === true,
      textile: p.textile === true,
    });
  }

  return {
    plan,
    mods,
    typeSet,
    num,
    relay,
    estops,
    functions: fns,
    fire,
    loto,
    charging,
    personInside,
    facts,
    checklist,
    reassess,
    products,
  };
}

// ---------- safety functions and PLr evidence ----------

const VALID_CATEGORY = (x: unknown): string | null => {
  if (typeof x === "number" && [1, 2, 3, 4].includes(x)) return String(x);
  if (typeof x !== "string") return null;
  const n = norm(x);
  if (n === "b") return "B";
  if (n === "1" || n === "cat1" || n === "category1") return "1";
  if (n === "2" || n === "cat2" || n === "category2") return "2";
  if (n === "3" || n === "cat3" || n === "category3") return "3";
  if (n === "4" || n === "cat4" || n === "category4") return "4";
  return null;
};

const VALID_LEVEL = (x: unknown): SafetyLevel | null => {
  if (typeof x !== "string") return null;
  const n = norm(x)
    .replace(/^pl/, "")
    .replace(/^performancelevel/, "");
  return (LEVELS as string[]).includes(n) ? (n as SafetyLevel) : null;
};

function parseRating(raw: unknown): { S: 1 | 2; F: 1 | 2; P: 1 | 2 } | null {
  if (isObj(raw)) {
    const S = raw.S ?? raw.s;
    const F = raw.F ?? raw.f;
    const P = raw.P ?? raw.p;
    if (S !== 1 && S !== 2) return null;
    if (F !== 1 && F !== 2) return null;
    if (P !== 1 && P !== 2) return null;
    return { S, F, P };
  }
  if (Array.isArray(raw) && raw.length >= 3) {
    const [S, F, P] = raw;
    if ((S === 1 || S === 2) && (F === 1 || F === 2) && (P === 1 || P === 2)) return { S, F, P };
    return null;
  }
  if (typeof raw === "string") {
    const m = norm(raw).match(/s([12])f([12])p([12])/);
    if (m) return { S: Number(m[1]) as 1 | 2, F: Number(m[2]) as 1 | 2, P: Number(m[3]) as 1 | 2 };
  }
  return null;
}

function circuitText(rec: SafetyFunctionRecord): string {
  const parts: string[] = [];
  if (typeof rec.circuit === "string") parts.push(rec.circuit);
  if (typeof rec.device === "string") parts.push(rec.device);
  if (typeof rec.components === "string") parts.push(rec.components);
  else if (Array.isArray(rec.components)) parts.push(rec.components.join(" "));
  return parts.join(" ");
}

function softwareOnlyReason(rec: SafetyFunctionRecord): string | null {
  if (rec.softwareOnly === true || rec.safetyRated === false) return "a software-only or non-safety-rated function is not a safety function";
  const text = circuitText(rec);
  if (/\bsoftware[- ]only\b|scheduler[ _-]?permit|ordinary[ _-]?plc|software[ _-]?permit|sequencer[ _-]?permit/i.test(text)) return "a scheduler or software permit is not a safety-rated circuit";
  return null;
}

function hasCircuit(rec: SafetyFunctionRecord): boolean {
  if (typeof rec.circuit === "string") return rec.circuit.trim().length > 0;
  if (rec.circuit === true) return true;
  if (isObj(rec.circuit)) return Object.keys(rec.circuit).length > 0;
  return false;
}

function hasSafetyCircuit(rec: SafetyFunctionRecord | undefined): boolean {
  return !!rec && hasCircuit(rec) && softwareOnlyReason(rec) === null;
}

type FnEval = { req: FnReq; rec?: SafetyFunctionRecord; row: FunctionRow; passes: boolean };

function evalFunction(req: FnReq, ctx: Ctx): FnEval {
  const found = ctx.functions.find((f) => f.id === req.id);
  const rec = found?.rec;
  const scope = req.scope(ctx.mods).map((s) => s.toLowerCase());
  const reasons: string[] = [];
  const rating = parseRating(rec?.rating);
  let S: number | null = null;
  let F: number | null = null;
  let P: number | null = null;
  let target: SafetyLevel | null = null;
  if (rating) {
    S = rating.S;
    F = rating.F;
    P = rating.P;
    target = plrFor(rating.S, rating.F, rating.P);
  } else {
    reasons.push("risk assessment rating (S, F, P) is missing or invalid");
  }
  const recPlrRaw = rec?.plr ?? rec?.requiredPlr ?? rec?.targetPlr;
  if (recPlrRaw !== undefined) {
    const lv = VALID_LEVEL(recPlrRaw);
    if (!lv) reasons.push("recorded PLr is not a level a–e");
    else target = target ? higherLevel(target, lv) : lv;
  }
  if (!target) reasons.push("required performance level PLr is missing");

  const category = rec ? VALID_CATEGORY(rec.category) : null;
  if (!rec) reasons.push("function is not recorded in the plan");
  else if (!category) reasons.push("architecture category is missing or invalid");

  if (rec) {
    const sw = softwareOnlyReason(rec);
    if (sw) reasons.push(sw);
    if (!hasCircuit(rec)) reasons.push("no safety-rated circuit is recorded");
  }

  const plRaw = rec?.pl ?? rec?.performanceLevel ?? (isObj(rec?.calculated) ? rec.calculated.pl : undefined);
  const pl = VALID_LEVEL(plRaw);
  if (rec && plRaw === undefined) reasons.push("calculated performance level (PL) is missing; a category alone gives no achieved PL");
  else if (rec && !pl) reasons.push("calculated performance level (PL) is not a level a–e");

  if (rec && pl && category) {
    const maxPl = CAT_MAX[category.toLowerCase()];
    if (maxPl && LEVELS.indexOf(pl) > LEVELS.indexOf(maxPl)) reasons.push(`category ${category} cannot achieve PL ${pl} (highest is ${maxPl})`);
    if (target && LEVELS.indexOf(pl) < LEVELS.indexOf(target)) reasons.push(`calculated PL ${pl} is below the required PLr ${target}`);
  }

  // validation evidence
  const vRaw = rec?.validation ?? rec?.evidence;
  const v = isObj(vRaw) ? vRaw : {};
  let by: string | undefined;
  let date: string | undefined;
  if (rec) {
    const passed = vRaw === true || v.result === true || v.result === "pass" || v.passes === true || v.outcome === "pass";
    if (rec.validated === false) reasons.push("function is marked not validated");
    if (!passed) reasons.push("no passing validation result is recorded");
    by = str(v.by) ?? str(v.reviewer) ?? str(v.name) ?? str(v.who) ?? str(v.signer) ?? str(rec.reviewer) ?? str(rec.validatedBy);
    if (!by) reasons.push("validation has no named reviewer");
    date = str(v.date) ?? str(v.on) ?? str(v.dated) ?? str(rec.date) ?? str(rec.validatedOn);
    if (!date || !/\d{4}-\d{2}-\d{2}/.test(date)) reasons.push("validation has no dated evidence");
    // circuit and revision binding
    if (v.circuit === undefined) reasons.push("evidence is not tied to the circuit it tested");
    else {
      const same = typeof v.circuit === "string" && typeof rec.circuit === "string" ? v.circuit.trim() === rec.circuit.trim() : v.circuit === rec.circuit;
      if (!same) reasons.push("evidence was recorded for a different circuit and is invalid");
    }
    if (v.revision !== undefined && rec.revision !== undefined && String(v.revision) !== String(rec.revision)) reasons.push("evidence was recorded for a different revision and is invalid");
  }

  // coverage
  const covers = Array.isArray(rec?.covers) ? (rec.covers as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const coverNorm = new Set(covers.map((c) => c.toLowerCase()));
  const universal = coverNorm.has("*") || coverNorm.has("all") || coverNorm.has("cell") || coverNorm.has("everywhere");
  const missing: string[] = [];
  if (rec) {
    if (covers.length === 0) reasons.push("coverage of the required modules is missing");
    else if (!universal) {
      for (const id of scope) {
        const mod = ctx.mods.find((m) => m.id.toLowerCase() === id);
        if (!coverNorm.has(id) && !(mod && coverNorm.has(mod.type.toLowerCase()))) missing.push(mod?.id ?? id);
      }
      if (missing.length) reasons.push(`coverage is incomplete: missing ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? ` and ${missing.length - 6} more` : ""}`);
    }
  }

  const passes = reasons.length === 0;
  const plStr = pl ?? "";
  const plrStr = target ?? "";
  const rawCovers = covers;
  const row: FunctionRow = {
    id: req.id,
    name: req.name,
    hazardIds: Array.isArray(rec?.hazardIds) ? (rec.hazardIds as unknown[]).filter((x): x is string => typeof x === "string") : [],
    S,
    F,
    P,
    plr: plrStr,
    category: category ?? "",
    device: str(rec?.device) ?? (typeof rec?.components === "string" ? rec.components : Array.isArray(rec?.components) ? rec.components.join(" + ") : typeof rec?.circuit === "string" ? rec.circuit : ""),
    pl: plStr,
    passes,
    margin: passes ? 1 : 0,
    evidence: passes ? `${by}, ${date}` : "missing",
    covers: rawCovers,
    reasons,
  };
  return { req, rec, row, passes };
}

function buildFunctionFindings(evals: FnEval[], ctx: Ctx): Finding[] {
  const out: Finding[] = [];
  for (const e of evals) {
    const r = e.row;
    const scope = e.req.scope(ctx.mods);
    const sums: [string, string][] = [
      ["risk graph", r.S !== null ? `S${r.S} F${r.F} P${r.P} → required PLr ${r.plr || "missing"}` : "rating missing"],
      ["architecture", r.category ? `category ${r.category}` : "category missing"],
      ["calculated PL", r.pl || "missing"],
      ["evidence", r.passes ? `passed, ${r.evidence}, circuit ${String(e.rec?.circuit ?? "?")}` : r.reasons.join("; ")],
      ["coverage", r.passes ? `all ${scope.length} modules in scope` : `${scope.length} modules in scope`],
    ];
    out.push(
      finding({
        id: `shop-safety.plr.${r.id}`,
        name: `Safety function evidence: ${r.name}`,
        value: r.passes ? 100 : 0,
        limit: 100,
        unit: "%",
        better: "more",
        says: r.passes ? `${r.name} is evidenced to PL ${r.pl} (required PLr ${r.plr || "?"}), covering all ${scope.length} modules in scope.` : `${r.name} is not evidenced: ${r.reasons.join("; ")}.`,
        how: "Check the risk graph for PLr, the proposed architecture category, the calculated PL, a named reviewer with a dated result, binding to the circuit and revision tested, and coverage of every module in scope.",
        sums,
        source: "ISO 13849-1 risk graph and performance levels; ISO 13849-2 validation; safety case §6.",
        limits: "Design screen only. A person competent in machinery safety must confirm the risk assessment, circuit calculation and validation; a plan flag is not evidence.",
      }),
    );
  }
  return out;
}

// ---------- stopping budget ----------

function buildStopBudget(ctx: Ctx): BudgetRow[] {
  const { t_detect_ms: td, t_logic_ms: tl, t_output_ms: to, t_brake_ms: tb, stop_max_ms: limit } = ctx.num;
  const rows: BudgetRow[] = [];
  for (const m of ctx.mods) {
    const motionMs = () => (m.motion === "none" ? 0 : m.brake ? tb : (m.coastMs ?? 0));
    const powerMotion = () => (m.motion === "none" ? 0 : m.brake ? tb : (m.coastMs ?? 0));
    for (const trigger of ["e-stop", "interlock", "power-loss"] as StopTrigger[]) {
      if (m.missingTimes) {
        const detect = trigger === "power-loss" ? 0 : td;
        const logic = trigger === "power-loss" ? 0 : tl;
        const output = trigger === "power-loss" ? 30 : to;
        rows.push({ module: m.id, type: m.type, motion: m.motion, stopCat: null, trigger, tDetectMs: detect, tLogicMs: logic, tOutputMs: output, tMotionMs: null, totalMs: null, limitMs: limit, passes: false, missing: true });
        continue;
      }
      if (m.motion === "none") {
        if (trigger === "power-loss") {
          rows.push({ module: m.id, type: m.type, motion: "none", stopCat: 0, trigger, tDetectMs: 0, tLogicMs: 0, tOutputMs: 30, tMotionMs: 0, totalMs: 30, limitMs: limit, passes: 30 <= limit });
        } else {
          const total = td + tl + to;
          rows.push({ module: m.id, type: m.type, motion: "none", stopCat: 0, trigger, tDetectMs: td, tLogicMs: tl, tOutputMs: to, tMotionMs: 0, totalMs: total, limitMs: limit, passes: total <= limit });
        }
        continue;
      }
      if (trigger === "power-loss") {
        const tMotion = powerMotion();
        const total = 30 + tMotion;
        rows.push({ module: m.id, type: m.type, motion: m.motion, stopCat: m.stopCat, trigger, tDetectMs: 0, tLogicMs: 0, tOutputMs: 30, tMotionMs: tMotion, totalMs: total, limitMs: limit, passes: total <= limit });
        continue;
      }
      if (m.stopCat === 1) {
        const ramp = m.rampMs ?? 0;
        const total = td + tl + ramp;
        rows.push({ module: m.id, type: m.type, motion: m.motion, stopCat: 1, trigger, tDetectMs: td, tLogicMs: tl, tOutputMs: 0, tMotionMs: ramp, totalMs: total, limitMs: limit, passes: total <= limit });
      } else {
        const tMotion = motionMs();
        const total = td + tl + to + tMotion;
        rows.push({ module: m.id, type: m.type, motion: m.motion, stopCat: m.stopCat ?? 0, trigger, tDetectMs: td, tLogicMs: tl, tOutputMs: to, tMotionMs: tMotion, totalMs: total, limitMs: limit, passes: total <= limit });
      }
    }
  }
  return rows;
}

// ---------- hazards, fire, forbidden, LOTO, first-run ----------

function buildHazardLog(ctx: Ctx, fnPass: Map<string, boolean>): HazardRow[] {
  const rows: HazardRow[] = [];
  const controlDone = (control: string): boolean => {
    if (control.startsWith("function:")) return fnPass.get(control.slice(9)) === true;
    if (control.startsWith("fact:")) return factValue(ctx, control.slice(5));
    return false;
  };
  for (const h of HAZARD_DEFS) {
    let mods: string[];
    if (h.brings.includes("all")) mods = ctx.mods.map((m) => m.id);
    else if (h.brings.includes("upper-slide-out")) mods = ctx.mods.filter((m) => m.tier === "upper" && m.slidesOut).map((m) => m.id);
    else mods = ctx.mods.filter((m) => h.brings.includes(m.type)).map((m) => m.id);
    if (!mods.length) continue;
    const ra = ctx.reassess[h.id];
    let residualS = h.S;
    let residualL = h.L;
    if (ra) {
      const r = isObj(ra.residual) ? ra.residual : {};
      const sV = ra.severity ?? ra.S ?? r.severity ?? r.S;
      const lV = ra.likelihood ?? ra.L ?? r.likelihood ?? r.L;
      if (typeof sV === "number" && Number.isFinite(sV) && sV >= 1) residualS = sV;
      if (typeof lV === "number" && Number.isFinite(lV) && lV >= 1) residualL = lV;
    }
    const initialScore = h.S * h.L;
    const residualScore = residualS * residualL;
    const aboveTolerance = residualScore > ctx.num.residual_max;
    for (const control of h.controls) {
      const done = controlDone(control);
      const allDone = h.controls.every(controlDone);
      const status: HazardRow["status"] = allDone ? "controlled" : "open";
      rows.push({
        id: h.id,
        hazard: h.name,
        modules: mods,
        severity: h.S,
        initialLikelihood: h.L,
        initialScore,
        control,
        byFunctionOrFact: control,
        done,
        residualLikelihood: residualL,
        residualScore,
        aboveTolerance,
        status,
      });
    }
  }
  return rows;
}

const factValue = (ctx: Ctx, name: string): boolean => {
  if (name in ctx.facts) return ctx.facts[name];
  const canon = FACT_ALIASES[norm(name)];
  if (canon && canon in ctx.facts) return ctx.facts[canon];
  return false;
};

function buildFireChain(ctx: Ctx): ChainRow[] {
  const fireFn = ctx.functions.find((f) => f.id === "fire")?.rec;
  const gated = hasSafetyCircuit(fireFn);
  const names: Record<keyof FireFlags, string> = {
    smokeLower: "Smoke detection, lower zone",
    smokeUpper: "Smoke detection, upper zone",
    alarmOut: "Alarm out to remote notice",
    autoIsolation: "Automatic process isolation",
    suppressLower: "Suppression, lower zone",
    suppressUpper: "Suppression, upper zone",
    maintainedSupply: "Fire panel and suppression on maintained supply",
  };
  return FIRE_FLAGS.map((flag) => ({
    id: flag,
    name: names[flag],
    inPlace: gated && ctx.fire[flag] === true,
    from: `safety.fire.${flag} + fire function circuit`,
  }));
}

function buildForbidden(ctx: Ctx, doorRatioMax: number): ForbiddenRow[] {
  const airflowRec = ctx.functions.find((f) => f.id === "airflow")?.rec;
  const filterOk = hasSafetyCircuit(airflowRec) || factValue(ctx, "filterMonitor");
  const fits = ctx.products.length === 0 ? true : doorRatioMax <= 1;
  const noFoodTextile = !ctx.products.some((p) => p.food || p.textile) && !ctx.mods.some((m) => m.raw.food === true || m.raw.textile === true);
  return [
    { id: "no-person-inside", name: "No person inside while armed", inPlace: !ctx.personInside, from: "safety.operation.personInsideWhileArmed" },
    { id: "filter-monitor", name: "Airflow and filter monitor", inPlace: filterOk, from: "airflow function circuit or safety.facts.filterMonitor" },
    { id: "cabinet-charging", name: "Battery charging in an approved cabinet only", inPlace: ctx.charging === "cabinet-only", from: "safety.charging" },
    { id: "tamper-proof", name: "Tamper-proof interlocks", inPlace: factValue(ctx, "tamperProofInterlocks"), from: "safety.facts.tamperProofInterlocks" },
    { id: "fits-door", name: "Every product fits through the cell door", inPlace: fits, from: "products vs door_w_m, door_h_m and 6 m length" },
    { id: "no-food-textile", name: "No food or textile work", inPlace: noFoodTextile, from: "products and module flags" },
  ];
}

// ---------- fixes ----------

function attachFixes(plan: ShopPlan, findings: Finding[], ctx: Ctx, stopBudget: BudgetRow[], forbidden: ForbiddenRow[]): void {
  const FIX_IDS = new Set(["shop-safety.stop", "shop-safety.estop-cover", "shop-safety.estop-reach", "shop-safety.fire-chain", "shop-safety.forbidden", "shop-safety.loto", "shop-safety.walkway"]);
  const { t_detect_ms: td, t_logic_ms: tl, t_output_ms: to, t_brake_ms: tb } = ctx.num;
  const modWorst = (m: Mod, stopCat: number, brake: boolean, rampMs: number | undefined, coastMs: number | undefined): number => {
    if (m.motion === "none") return Math.max(td + tl + to, 30);
    if (brake) return Math.max(stopCat === 1 ? td + tl + (rampMs ?? 0) : td + tl + to + tb, 30 + tb);
    return Math.max(stopCat === 1 ? td + tl + (rampMs ?? 0) : td + tl + to + (coastMs ?? 0), 30 + (coastMs ?? 0));
  };
  for (const f of findings) {
    if (f.ok || !FIX_IDS.has(f.id)) continue;
    const fixes: { says: string; change: Record<string, number | string>; margin: number }[] = [];
    const addFix = (change: SafetyChange, afterValue: number) => {
      if (Object.keys(change).length === 0) return;
      fixes.push({
        says: `after: ${f2(afterValue)} ${f.unit}`,
        change: change as Record<string, number | string>,
        margin:
          afterValue === f.value
            ? f.margin
            : (() => {
                const m = f.better === "less" ? f.limit / Math.max(1e-12, afterValue) : afterValue / Math.max(1e-12, f.limit);
                return m;
              })(),
      });
    };
    const say = (text: string) => {
      fixes[fixes.length - 1].says = text;
    };
    if (f.id === "shop-safety.stop") {
      const rows = stopBudget.filter((r) => r.totalMs !== null);
      const worst = rows.reduce<BudgetRow | null>((w, r) => (!w || (r.totalMs ?? 0) > (w.totalMs ?? 0) ? r : w), null);
      if (worst) {
        const mod = ctx.mods.find((m) => m.id === worst.module);
        if (mod && mod.motion !== "none") {
          const others = rows.filter((r) => r.module !== mod.id).reduce((w, r) => Math.max(w, r.totalMs ?? 0), 0);
          if (!mod.brake) {
            const afterValue = Math.max(others, modWorst(mod, mod.stopCat ?? 0, true, mod.rampMs, mod.coastMs));
            addFix({ [mod.id + ".brake"]: true }, afterValue);
            say(`Fit an independent brake on ${mod.id}: worst stopping time becomes ${f2(afterValue)} ms (power loss included); verify the brake at worst load.`);
          }
          if (mod.stopCat === 0 && mod.brake) {
            const ramp = mod.rampMs ?? 150;
            const afterValue = Math.max(others, modWorst(mod, 1, true, ramp, mod.coastMs));
            addFix({ [mod.id + ".stopCat"]: 1, [mod.id + ".rampMs"]: ramp }, afterValue);
            say(`Use a category 1 controlled stop on ${mod.id} with a ${ramp} ms ramp: worst stopping time becomes ${f2(afterValue)} ms. Power loss still needs its own proof.`);
          }
        }
      }
      const worstPl = rows.filter((r) => r.trigger === "power-loss" && !r.passes).reduce<BudgetRow | null>((w, r) => (!w || (r.totalMs ?? 0) > (w.totalMs ?? 0) ? r : w), null);
      if (worstPl && worstPl.module !== worst?.module) {
        const mod = ctx.mods.find((m) => m.id === worstPl.module);
        if (mod && !mod.brake && mod.motion !== "none") {
          const others = rows.filter((r) => r.module !== mod.id).reduce((w, r) => Math.max(w, r.totalMs ?? 0), 0);
          const afterValue = Math.max(others, modWorst(mod, mod.stopCat ?? 0, true, mod.rampMs, mod.coastMs));
          addFix({ [mod.id + ".brake"]: true }, afterValue);
          say(`Fit an independent brake on ${mod.id}: worst stopping time becomes ${f2(afterValue)} ms.`);
        }
      }
    } else if (f.id === "shop-safety.estop-cover") {
      const change: SafetyChange = {};
      if (ctx.relay !== "monitored") change["safety.relay"] = "monitored";
      const miss = ctx.mods.filter((m) => !m.estop);
      for (const m of miss) change[m.id + ".estop"] = true;
      if (Object.keys(change).length) {
        // relay becomes monitored and every module has an E-stop; only contactors still gate coverage
        const afterValue = (ctx.mods.filter((m) => m.contactor).length / ctx.mods.length) * 100;
        const parts: string[] = [];
        if (ctx.relay !== "monitored") parts.push("end the chain at a monitored safety relay");
        if (miss.length) parts.push("put " + miss.map((m) => m.id).join(", ") + " on the E-stop chain");
        addFix(change, afterValue);
        say(parts.join(" and ").replace(/^./, (ch) => ch.toUpperCase()) + ` (wire it; a flag is not evidence): coverage becomes ${f2(afterValue)} %.`);
      }
    } else if (f.id === "shop-safety.estop-reach") {
      const have = [...ctx.estops];
      const change: SafetyChange = {};
      if (!have.some((e) => e.atM <= 1e-9)) have.push({ id: "estop-door", atM: 0 });
      if (!have.some((e) => Math.abs(e.atM - ctx.num.corridor_m) <= 1e-9)) have.push({ id: "estop-far", atM: ctx.num.corridor_m });
      if (have.length !== ctx.estops.length) change["safety.estops"] = have.sort((a, b) => a.atM - b.atM);
      if (Object.keys(change).length) {
        const afterValue = estopReach(have, ctx.num.corridor_m).reach;
        addFix(change, afterValue);
        say(`Add E-stop buttons at the uncovered ends: farthest point becomes ${f2(afterValue)} m. Check accessibility, height and obstacles under ISO 13850 separately.`);
      }
    } else if (f.id === "shop-safety.fire-chain") {
      const change: SafetyChange = {};
      for (const flag of FIRE_FLAGS) if (!ctx.fire[flag]) change[`safety.fire.${flag}`] = true;
      const fireRec = ctx.functions.find((x) => x.id === "fire")?.rec;
      let gated = hasSafetyCircuit(fireRec);
      if (!gated) {
        const existing = (Array.isArray((plan.safety as Record<string, unknown> | undefined)?.functions) ? ((plan.safety as Record<string, unknown>).functions as unknown[]) : []).map((x) => ({ ...(x as Record<string, unknown>) }));
        if (!existing.some((x) => norm(String(x.id ?? "")) === "fire" || FN_ALIASES[norm(String(x.id ?? ""))] === "fire")) {
          existing.push({ id: "fire", circuit: "proposed safety-rated fire panel output (not yet designed)" });
          change["safety.functions"] = existing;
          gated = true;
        }
      }
      if (Object.keys(change).length) {
        const afterPresent = gated ? FIRE_FLAGS.filter((flag) => ctx.fire[flag] || `safety.fire.${flag}` in change).length : 0;
        const afterValue = (afterPresent / FIRE_FLAGS.length) * 100;
        addFix(change, afterValue);
        say(`Add the missing fire-chain items (a flag is not evidence; fire specialist must accept): fire chain becomes ${f2(afterValue)} %.`);
      }
    } else if (f.id === "shop-safety.forbidden") {
      const change: SafetyChange = {};
      if (ctx.personInside) change["safety.operation.personInsideWhileArmed"] = false;
      if (ctx.charging !== "cabinet-only") change["safety.charging"] = "cabinet-only";
      let afterPresent = 0;
      for (const row of forbidden) {
        if (row.inPlace) afterPresent++;
        else if (row.id === "no-person-inside" && ctx.personInside) afterPresent++;
        else if (row.id === "cabinet-charging" && ctx.charging !== "cabinet-only") afterPresent++;
      }
      if (Object.keys(change).length) {
        const afterValue = (afterPresent / forbidden.length) * 100;
        addFix(change, afterValue);
        say(`Remove the forbidden use: guards become ${f2(afterValue)} %.`);
      }
    } else if (f.id === "shop-safety.loto") {
      const change: SafetyChange = {};
      for (const flag of LOTO_FLAGS) if (!ctx.loto[flag]) change[`safety.loto.${flag}`] = true;
      if (Object.keys(change).length) {
        addFix(change, 100);
        say("Add the missing lock-out items: kit becomes 100.00 % (the procedure must be written and demonstrated).");
      }
    } else if (f.id === "shop-safety.walkway") {
      const needed = ctx.num.walkway_min_mm / 1000;
      if (needed <= 1.2 && ctx.num.corridor_clear_m < needed) {
        addFix({ corridor_clear_m: needed }, needed * 1000);
        say(`Keep a clear walkway of at least ${ctx.num.walkway_min_mm} mm with modules stowed: becomes ${f2(needed * 1000, 0)} mm.`);
      }
    }
    fixes.sort((a, b) => b.margin - a.margin);
    if (fixes.length) f.fixes = fixes;
  }
}

// ---------- core study ----------

function core(plan: ShopPlan): { findings: Finding[]; hazardLog: HazardRow[]; functions: FunctionRow[]; stopBudget: BudgetRow[]; fireChain: ChainRow[]; forbidden: ForbiddenRow[]; checklist: ChecklistItem[]; ctx: Ctx } {
  const ctx = resolve(plan);
  const { num, mods } = ctx;

  // required functions and evidence checks
  const reqs = FUNCTION_REQS.filter((r) => r.when(ctx.typeSet));
  const evals = reqs.map((r) => evalFunction(r, ctx));
  const fnPass = new Map<string, boolean>(evals.map((e) => [e.row.id, e.passes]));
  const functions = evals.map((e) => e.row);
  const findings: Finding[] = [...buildFunctionFindings(evals, ctx)];

  // stop budget
  const stopBudget = buildStopBudget(ctx);
  const known = stopBudget.filter((r) => r.totalMs !== null);
  const worstStop = known.reduce<BudgetRow | null>((w, r) => (!w || (r.totalMs ?? 0) > (w.totalMs ?? 0) ? r : w), null);
  const worstPower = known.filter((r) => r.trigger === "power-loss").reduce<BudgetRow | null>((w, r) => (!w || (r.totalMs ?? 0) > (w.totalMs ?? 0) ? r : w), null);
  const stopValue = worstStop?.totalMs ?? 0;
  const stopSums: [string, string][] = [];
  if (worstStop) {
    stopSums.push([
      `worst: ${worstStop.module} (${worstStop.trigger})`,
      worstStop.stopCat === 1 ? `${worstStop.tDetectMs} + ${worstStop.tLogicMs} + ${worstStop.tOutputMs} + ${worstStop.tMotionMs} = ${worstStop.totalMs} ms` : `${worstStop.tDetectMs} + ${worstStop.tLogicMs} + ${worstStop.tOutputMs} + ${worstStop.tMotionMs} = ${worstStop.totalMs} ms`,
    ]);
  }
  if (worstPower) {
    stopSums.push([`worst power loss: ${worstPower.module}`, `${worstPower.tOutputMs} + ${worstPower.tMotionMs} = ${worstPower.totalMs} ms`]);
  }
  stopSums.push(["limit", `${num.stop_max_ms} ms`]);
  findings.push(
    finding({
      id: "shop-safety.stop",
      name: "Stop-time budget",
      value: stopValue,
      limit: num.stop_max_ms,
      unit: "ms",
      better: "less",
      says: worstStop
        ? worstStop.passes
          ? `Worst stopping time is ${stopValue} ms on ${worstStop.module} (${worstStop.trigger}), inside the ${num.stop_max_ms} ms budget; power loss worst is ${worstPower?.totalMs ?? 0} ms.`
          : `Worst stopping time is ${stopValue} ms on ${worstStop.module} (${worstStop.trigger}), over the ${num.stop_max_ms} ms budget (power loss worst ${worstPower?.totalMs ?? 0} ms).`
        : `No module has a stopping time yet; the budget is ${num.stop_max_ms} ms.`,
      how: "Add detection, logic, output and motion time for e-stop and interlock. Category 1 uses the controlled-stop ramp. Power loss assumes 30 ms to remove power or apply the brake, then brake or coast.",
      sums: stopSums,
      source: "IEC 60204-1 stop categories; safety case §6 stop-time budget; nominal times must be replaced with measured data.",
      limits: "Nominal timings are placeholders, not measured stopping data. 500 ms is not a clearance; prove stopping distance, guard positioning and escape separately.",
    }),
  );

  const missingMods = mods.filter((m) => m.missingTimes);
  findings.push(
    finding({
      id: "shop-safety.stop-missing",
      name: "Missing stopping-time data",
      value: missingMods.length,
      limit: 0,
      unit: "modules",
      better: "less",
      says: missingMods.length ? `${missingMods.length} enclosed drives have no stopping-time data: ${missingMods.map((m) => m.id).join(", ")}. Missing times block acceptance.` : "Every moving module has stopping-time data for all three triggers.",
      how: "Count modules with motion enclosed whose maker has not supplied stop category, brake, ramp or coast time.",
      sums: missingMods.map((m) => [m.id, `${m.type} (enclosed)`]),
      source: "IEC 60204-1; safety case §6 enclosed motion and SC-006.",
      limits: "Enclosed machinery still counts. Protective ventilation that must keep running is resolved by formal requirements and fire review, never by silently excluding fans.",
    }),
  );

  // E-stop coverage
  const modulesWithEstop = mods.filter((m) => m.estop && m.contactor).length;
  const coverCount = ctx.relay === "monitored" ? modulesWithEstop : 0;
  const coverPct = (coverCount / mods.length) * 100;
  const missingEstop = mods.filter((m) => !m.estop).map((m) => m.id);
  const missingContactor = mods.filter((m) => !m.contactor).map((m) => m.id);
  const relayOk = ctx.relay === "monitored";
  findings.push(
    finding({
      id: "shop-safety.estop-cover",
      name: "E-stop coverage",
      value: coverPct,
      limit: 100,
      unit: "%",
      better: "more",
      says: !relayOk
        ? `Coverage is 0 of ${mods.length} modules: the chain does not end at a monitored safety relay.`
        : missingEstop.length || missingContactor.length
          ? `${coverCount} of ${mods.length} modules (${f2(coverPct)} %) have a defined E-stop response${missingEstop.length ? `; missing E-stop: ${missingEstop.join(", ")}` : ""}${missingContactor.length ? `; missing contactor: ${missingContactor.join(", ")}` : ""}.`
          : `All ${mods.length} modules respond on the monitored safety relay.`,
      how: "Count modules on the E-stop chain whose necessary protection is retained (contactor present) and whose chain ends at a monitored safety relay.",
      sums: [
        ["relay", relayOk ? "monitored safety relay" : "none — no monitored safety relay"],
        ["modules with E-stop and contactor", `${modulesWithEstop} of ${mods.length}`],
        ...(missingEstop.length ? [[`missing E-stop` as string, missingEstop.join(", ")] as [string, string]] : []),
        ...(missingContactor.length ? [[`missing contactor` as string, missingContactor.join(", ")] as [string, string]] : []),
      ],
      source: "ISO 13850 emergency stop; safety case §5 E-stop coverage.",
      limits: "A plan flag is not a wiring check. Confirm every device and contactor on site.",
    }),
  );

  // E-stop reach
  const ats = ctx.estops.map((e) => e.atM);
  const { reach, ends, largestGap } = estopReach(ctx.estops, ctx.num.corridor_m);
  findings.push(
    finding({
      id: "shop-safety.estop-reach",
      name: "Farthest point from an E-stop",
      value: reach,
      limit: num.estop_far_m,
      unit: "m",
      better: "less",
      says: !ats.length
        ? `No E-stop devices are listed; the whole ${ctx.num.corridor_m} m corridor is uncovered.`
        : reach <= num.estop_far_m
          ? `Worst walk to an E-stop is ${f2(reach)} m along the ${ctx.num.corridor_m} m corridor, inside the ${num.estop_far_m} m screening limit.`
          : `Worst walk to an E-stop is ${f2(reach)} m along the ${ctx.num.corridor_m} m corridor, over the ${num.estop_far_m} m screening limit.`,
      how: "Take the larger of the uncovered end distances and half the largest gap between neighbouring E-stop devices along the corridor.",
      sums: [
        ["devices", `${ats.length} E-stop devices`],
        ["uncovered ends", `${f2(ends)} m`],
        ["half largest gap", `${f2(largestGap / 2)} m`],
        ["walk screen", `${f2(reach)} m`],
      ],
      source: "Safety case §5 E-stop reach; project walk screen only.",
      limits: "A walk screen only. Check actual accessibility, height, obstacles and operator positions separately under ISO 13850.",
    }),
  );

  // interlocks fitted (proposed features with a safety-rated circuit; evidence checked separately)
  const interlockReqs = reqs.filter((r) => r.id !== "estop");
  const interlockPresent = interlockReqs.filter((r) => hasSafetyCircuit(ctx.functions.find((x) => x.id === r.id)?.rec));
  const interlockPct = interlockReqs.length ? (interlockPresent.length / interlockReqs.length) * 100 : 100;
  const missingInterlocks = interlockReqs.filter((r) => !hasSafetyCircuit(ctx.functions.find((x) => x.id === r.id)?.rec)).map((r) => r.id);
  findings.push(
    finding({
      id: "shop-safety.interlocks",
      name: "Interlocks fitted",
      value: interlockPct,
      limit: 100,
      unit: "%",
      better: "more",
      says: missingInterlocks.length
        ? `${interlockPresent.length} of ${interlockReqs.length} required interlocks (${f2(interlockPct)} %) are present as functions with a safety-rated circuit; missing: ${missingInterlocks.join(", ")}.`
        : `All ${interlockReqs.length} required interlocks are present as functions with a safety-rated circuit (evidence is checked separately).`,
      how: "Count required interlocks (every required function except E-stop) that exist in the plan with a safety-rated circuit. A software-only scheduler permit does not count.",
      sums: [["required interlocks", `${interlockReqs.length}`], ["present with circuit", interlockPresent.length ? interlockPresent.map((r) => r.id).join(", ") : "none"], ...(missingInterlocks.length ? ([[`missing` as string, missingInterlocks.join(", ")]] as [string, string][]) : [])],
      source: "Safety case §5 interlocks and §6 risk graph; ISO 13849-1.",
      limits: "Proposed features only, not a wiring check and not evidence. A flag is not a guard.",
    }),
  );

  // fire detection and isolation
  const detectValue = num.smoke_grow_s + num.detector_response_s + num.confirm_s;
  findings.push(
    finding({
      id: "shop-safety.detect",
      name: "Fire detection time",
      value: detectValue,
      limit: num.detect_max_s,
      unit: "s",
      better: "less",
      says: detectValue <= num.detect_max_s ? `Smoke or heat is confirmed at the alarm in ${detectValue} s, inside the ${num.detect_max_s} s limit.` : `Smoke or heat takes ${detectValue} s to be confirmed at the alarm, over the ${num.detect_max_s} s limit.`,
      how: "Add the time for smoke or heat to reach the detector, the detector and panel response and two-detector confirmation.",
      sums: [
        ["smoke or heat reaches detector", `${num.smoke_grow_s} s`],
        ["detector and panel answer", `${num.detector_response_s} s`],
        ["two-detector confirmation", `${num.confirm_s} s`],
        ["total", `${detectValue} s`],
      ],
      source: "NEED-017; safety case §6 detection and fire chain.",
      limits: "Nominal screening values. A smoke alarm cannot provide explosion protection; local fire rules and a fire specialist decide detection and suppression.",
    }),
  );
  const isolateValue = num.panel_output_s + num.contactor_dropout_s;
  const releaseValue = num.suppress_delay_s + num.panel_output_s;
  findings.push(
    finding({
      id: "shop-safety.isolate",
      name: "Alarm to power isolated",
      value: isolateValue,
      limit: num.isolate_max_s,
      unit: "s",
      better: "less",
      says: isolateValue <= num.isolate_max_s ? `Fire panel output and contactor drop-out isolate power in ${f2(isolateValue)} s, inside the ${num.isolate_max_s} s screening limit.` : `Isolating power takes ${f2(isolateValue)} s, over the ${num.isolate_max_s} s screening limit.`,
      how: "Add fire panel output time and contactor drop-out time. Suppressant release is shown for information only.",
      sums: [
        ["fire panel output", `${num.panel_output_s} s`],
        ["contactor drop-out", `${num.contactor_dropout_s} s`],
        ["alarm to power isolated", `${f2(isolateValue)} s`],
        ["suppressant release after alarm (not a check)", `${f2(releaseValue)} s = ${num.suppress_delay_s} + ${num.panel_output_s}`],
      ],
      source: "NEED-017; safety case §6 detection and fire chain.",
      limits: "A switching estimate, not verified isolation. Confirm shutdown sequencing, braking, pre-discharge warning, escape, ventilation, pressure relief and containment with a fire engineer.",
    }),
  );

  // fire chain
  const fireChain = buildFireChain(ctx);
  const firePresent = fireChain.filter((c) => c.inPlace).length;
  const firePct = (firePresent / fireChain.length) * 100;
  const fireFnCircuit = hasSafetyCircuit(ctx.functions.find((f) => f.id === "fire")?.rec);
  findings.push(
    finding({
      id: "shop-safety.fire-chain",
      name: "Fire chain items",
      value: firePct,
      limit: 100,
      unit: "%",
      better: "more",
      says: !fireFnCircuit
        ? `The fire function is missing or has no safety-rated circuit, so 0 of ${fireChain.length} fire-chain items count.`
        : firePresent === fireChain.length
          ? `All ${fireChain.length} fire-chain items are present (proposed; the fire specialist must approve).`
          : `${firePresent} of ${fireChain.length} fire-chain items are present; missing: ${fireChain
              .filter((c) => !c.inPlace)
              .map((c) => c.id)
              .join(", ")}.`,
      how: "Count the seven chain items when each flag is true and the fire function exists with a safety-rated circuit.",
      sums: [["fire function circuit", fireFnCircuit ? "present" : "missing"], ...fireChain.map((c): [string, string] => [c.name, c.inPlace ? "in place" : "missing"])],
      source: "NEED-017; safety case §5 fire chain.",
      limits: "A plan flag is not a tested fire chain. The fire specialist must approve cause and effect and test it.",
    }),
  );

  // door gauge and products
  let ratioMax = 0;
  let worstProduct: SafetyProduct | null = null;
  let overTarget = "";
  const doorSums: [string, string][] = [];
  for (const p of ctx.products) {
    const rw = p.widthM / num.door_w_m;
    const rh = p.heightM / num.door_h_m;
    const rl = p.lengthM / 6;
    const r = Math.max(rw, rh, rl);
    if (r > ratioMax) {
      ratioMax = r;
      worstProduct = p;
    }
    const over = p.widthM > 2.2 || p.heightM > 2.4 || p.lengthM > 3;
    if (over) overTarget = p.name ?? p.id;
    doorSums.push([p.name ?? p.id, `${p.widthM} × ${p.heightM} × ${p.lengthM} m → ${f2(r * 100)} % (width ${p.widthM} / ${num.door_w_m}, height ${p.heightM} / ${num.door_h_m}, length ${p.lengthM} / 6)`]);
  }
  doorSums.push(["target 2.2 × 2.4 × 3 m", overTarget ? `exceeded by ${overTarget}` : "met"]);
  const doorValue = ratioMax * 100;
  const doorSays =
    ctx.products.length === 0
      ? "No products are listed, so the door gauge has nothing to check yet."
      : worstProduct && ratioMax <= 1
        ? `Largest product gauge is ${f2(doorValue)} % of the door, inside the limit${overTarget ? ` (but over the 2.2 × 2.4 × 3 m target: ${overTarget})` : " and inside the 2.2 × 2.4 × 3 m target"}.`
        : `Product ${worstProduct?.name ?? worstProduct?.id} needs ${f2(doorValue)} % of the door, over 100 %: it does not fit.`;
  findings.push(
    finding({
      id: "shop-safety.door-gauge",
      name: "Product envelope",
      value: doorValue,
      limit: 100,
      unit: "%",
      better: "less",
      says: doorSays,
      how: "Take the largest of width ÷ door width, height ÷ door height and length ÷ 6 m over every product.",
      sums: doorSums,
      source: "NEED-022; safety case §5 product envelope.",
      limits: "Dimensions only. This does not prove a clear removal route out of the cell; prove that separately.",
    }),
  );

  // upper-tier slide-out mass
  const upperSlides = mods.filter((m) => m.tier === "upper" && m.slidesOut);
  const upperWorst = upperSlides.reduce<{ id: string; mass: number } | null>((w, m) => {
    const mass = m.massKg ?? 0;
    return !w || mass > w.mass ? { id: m.id, mass } : w;
  }, null);
  const upperValue = upperWorst?.mass ?? 0;
  findings.push(
    finding({
      id: "shop-safety.upper-mass",
      name: "Upper-tier slide-out module mass",
      value: upperValue,
      limit: num.upper_mass_max_kg,
      unit: "kg",
      better: "less",
      says: !upperWorst
        ? "No module slides out on the upper tier."
        : upperValue <= num.upper_mass_max_kg
          ? `Heaviest upper-tier slide-out module is ${upperValue} kg (${upperWorst.id})${upperValue > 80 ? ", inside the 120 kg limit but over the 80 kg target" : ", under the 80 kg target"}.`
          : `Heaviest upper-tier slide-out module is ${upperValue} kg (${upperWorst.id}), over the ${num.upper_mass_max_kg} kg limit.`,
      how: "Largest massKg among modules with tier upper and slidesOut true.",
      sums: upperSlides.length ? upperSlides.map((m): [string, string] => [m.id, `${m.massKg ?? 0} kg`]) : [["upper slide-outs", "none"]],
      source: "NEED-029; safety case §5 and 01-layout-and-reach.md masses (placeholders until layout supplies them).",
      limits: "Mass figures are placeholders until layout manufacturing data confirms them. Handle, fix or lift every upper load safely.",
    }),
  );

  // heaviest single piece
  let pieceWorst: { id: string; mass: number } | null = null;
  for (const m of mods) {
    const pieces = Array.isArray(m.raw.pieces) ? (m.raw.pieces as number[]) : [];
    const fromPieces = pieces.length ? Math.max(...pieces) : 0;
    const mass = Math.max(m.maxPieceKg ?? 0, fromPieces);
    if (mass > 0 && (!pieceWorst || mass > pieceWorst.mass)) pieceWorst = { id: m.id, mass };
  }
  const pieceValue = pieceWorst?.mass ?? 0;
  findings.push(
    finding({
      id: "shop-safety.piece-mass",
      name: "Heaviest single piece for service",
      value: pieceValue,
      limit: num.piece_mass_max_kg,
      unit: "kg",
      better: "less",
      says: pieceWorst
        ? pieceValue <= num.piece_mass_max_kg
          ? `Heaviest single piece is ${pieceValue} kg (${pieceWorst.id}), inside the ${num.piece_mass_max_kg} kg limit.`
          : `Heaviest single piece is ${pieceValue} kg (${pieceWorst.id}), over the ${num.piece_mass_max_kg} kg limit; two people or a lift cannot be assumed.`
        : "No module reports a single-piece mass yet.",
      how: "Largest maxPieceKg or individual piece mass over all modules.",
      sums: pieceWorst ? [[pieceWorst.id, `${pieceWorst.mass} kg`]] : [],
      source: "NEED-019; safety case §5 heaviest piece with two-person limit 25 kg for manual handling.",
      limits: "Manual handling of pieces over 25 kg needs a lift or two people; this check only screens against the 250 kg service limit.",
    }),
  );

  // walkway
  const walkway = ctx.num.corridor_clear_m * 1000;
  const walkOk = walkway >= num.walkway_min_mm;
  findings.push(
    finding({
      id: "shop-safety.walkway",
      name: "Clear walkway, modules stowed",
      value: walkway,
      limit: num.walkway_min_mm,
      unit: "mm",
      better: "more",
      says: walkOk
        ? walkway >= 600
          ? `Clear walkway is ${f2(walkway, 0)} mm with modules stowed, meeting the 500 mm floor and the 600 mm SC-005 target.`
          : `Clear walkway is ${f2(walkway, 0)} mm with modules stowed: it passes the ${num.walkway_min_mm} mm floor but misses the 600 mm SC-005 target.`
        : `Clear walkway is ${f2(walkway, 0)} mm with modules stowed, under the ${num.walkway_min_mm} mm floor (SC-005 target 600 mm).`,
      how: "Corridor width left clear with every module stowed, converted to millimetres.",
      sums: [
        ["corridor_clear_m", `${num.corridor_clear_m} m`],
        ["clear width", `${f2(walkway, 0)} mm`],
        ["floor / target", `${num.walkway_min_mm} mm / 600 mm`],
      ],
      source: "NEED-011 and SC-005; safety case §5 clear walkway.",
      limits: "Gross corridor width with modules stowed only. A pulled-out module, parked robot or services reduce it; prove safe egress even during service.",
    }),
  );

  // LOTO
  const lotoList = LOTO_FLAGS.map((flag) => ({ flag, ok: ctx.loto[flag] }));
  const lotoDone = lotoList.filter((x) => x.ok).length;
  const lotoPct = (lotoDone / lotoList.length) * 100;
  const missingLoto = lotoList.filter((x) => !x.ok).map((x) => x.flag);
  findings.push(
    finding({
      id: "shop-safety.loto",
      name: "Lock-out kit",
      value: lotoPct,
      limit: 100,
      unit: "%",
      better: "more",
      says: missingLoto.length ? `${lotoDone} of ${lotoList.length} lock-out items are in place; missing: ${missingLoto.join(", ")}.` : "All seven lock-out items are in place.",
      how: "Count the seven LOTO items: lockable main disconnect, module isolator, air isolator, air dump, hasp and padlocks, written procedure, gravity-axis prop.",
      sums: lotoList.map((x): [string, string] => [x.flag, x.ok ? "in place" : "missing"]),
      source: "Brief 4.3, SC-005; safety case §5 lock-out kit.",
      limits: "A written procedure and demonstration are needed; a flag is not a lock-out.",
    }),
  );

  // forbidden-use guards
  const forbidden = buildForbidden(ctx, ratioMax);
  const forbiddenPresent = forbidden.filter((x) => x.inPlace).length;
  const forbiddenPct = (forbiddenPresent / forbidden.length) * 100;
  findings.push(
    finding({
      id: "shop-safety.forbidden",
      name: "Forbidden-use guards",
      value: forbiddenPct,
      limit: 100,
      unit: "%",
      better: "more",
      says:
        forbiddenPresent === forbidden.length
          ? `All ${forbidden.length} forbidden-use guards are in place.`
          : `${forbiddenPresent} of ${forbidden.length} forbidden-use guards are in place; missing: ${forbidden
              .filter((x) => !x.inPlace)
              .map((x) => x.name)
              .join(", ")}.`,
      how: "Count the six guards: no person inside while armed, filter monitor, cabinet-only charging, tamper-proof interlocks, every product fits the door, no food or textile work.",
      sums: forbidden.map((x): [string, string] => [x.name, x.inPlace ? "in place" : "missing"]),
      source: "Brief 4.7; safety case §5 forbidden-use guards.",
      limits: "A design screen, not enforcement. Every person who arms the cell must be inducted and sign the list.",
    }),
  );

  // hazard findings
  const hazardLog = buildHazardLog(ctx, fnPass);
  const hazardIds = [...new Set(hazardLog.map((h) => h.id))];
  const worstHazard = hazardIds.reduce<{ row: HazardRow; score: number } | null>((w, id) => {
    const r = hazardLog.find((x) => x.id === id)!;
    return !w || r.residualScore > w.score ? { row: r, score: r.residualScore } : w;
  }, null);
  const worstScore = worstHazard?.score ?? 0;
  findings.push(
    finding({
      id: "shop-safety.hazards",
      name: "Worst residual risk",
      value: worstScore,
      limit: num.residual_max,
      unit: "of 20 risk score",
      better: "less",
      says: worstHazard ? `Worst residual risk is ${worstScore} (${worstHazard.row.hazard}) against a tolerance of ${num.residual_max}; initial scores stay until a documented reassessment validates controls.` : "No hazards are generated for this plan.",
      how: "Take the highest severity × likelihood in the hazard log after the controls that are actually present. Initial scores are carried until a documented reassessment validates controls.",
      sums: hazardIds.map((id): [string, string] => {
        const r = hazardLog.find((x) => x.id === id)!;
        return [`${id} — ${r.hazard}`, `S${r.severity} × L${r.initialLikelihood} = ${r.initialScore} → current ${r.residualScore} (L${r.residualLikelihood})`];
      }),
      source: "Safety case §6 hazard priority; brief risk log 4.7.",
      limits: "S × L is only for prioritising review, not an annual probability. Never multiply guessed reduction factors; ≤ 8 never excuses a missing control.",
    }),
  );
  const closedIds = hazardIds.filter((id) => hazardLog.find((x) => x.id === id)?.status === "controlled");
  const openIds = hazardIds.filter((id) => !closedIds.includes(id));
  const openPct = hazardIds.length ? (closedIds.length / hazardIds.length) * 100 : 100;
  findings.push(
    finding({
      id: "shop-safety.hazards.open",
      name: "Open hazards",
      value: openPct,
      limit: 100,
      unit: "%",
      better: "more",
      says: openIds.length ? `${closedIds.length} of ${hazardIds.length} hazards are verified (${f2(openPct)} %); ${openIds.length} remain open: ${openIds.join(", ")}.` : `All ${hazardIds.length} hazards have every required control verified.`,
      how: "Count hazards whose four required controls are all verified (validated safety functions and design facts) and whose residual score is within tolerance.",
      sums: hazardIds.map((id): [string, string] => {
        const r = hazardLog.find((x) => x.id === id)!;
        const doneCount = hazardLog.filter((x) => x.id === id && x.done).length;
        return [id, `${doneCount}/${r.control ? hazardLog.filter((x) => x.id === id).length : 4} controls, ${r.status}`];
      }),
      source: "Safety case §3 hazard log and §5 open hazards.",
      limits: "Open hazards must be zero before the first unattended run. Proposed features and facts do not replace evidence.",
    }),
  );

  // checklist
  const plrFindings = findings.filter((f) => f.id.startsWith("shop-safety.plr."));
  const failedPlr = plrFindings.filter((f) => !f.ok).map((f) => f.id.replace("shop-safety.plr.", ""));
  const stopFinding = findings.find((f) => f.id === "shop-safety.stop")!;
  const missingFinding = findings.find((f) => f.id === "shop-safety.stop-missing")!;
  const hazardFinding = findings.find((f) => f.id === "shop-safety.hazards")!;
  const openFinding = findings.find((f) => f.id === "shop-safety.hazards.open")!;
  const lotoFinding = findings.find((f) => f.id === "shop-safety.loto")!;
  const checklist: ChecklistItem[] = CHECKLIST_DEFS.map((c) => {
    let done = ctx.checklist[c.id] === true;
    let missing = "";
    if (c.id === "D1") {
      done = hazardFinding.ok && openFinding.ok;
      missing = done ? "" : `hazard log open, worst residual ${worstScore} of ${hazardIds.length} hazards open`;
    } else if (c.id === "D2") {
      done = failedPlr.length === 0;
      missing = done ? "" : failedPlr.length === reqs.length ? `missing evidence for all ${reqs.length === 10 ? "ten" : reqs.length}` : `missing evidence for ${failedPlr.join(", ")}`;
    } else if (c.id === "D3") {
      done = stopFinding.ok && ctx.checklist.E1 === true;
      missing = done ? "" : `missing input: stop ${stopFinding.ok ? "passes but stopping data is nominal, not measured" : `fails (${f2(stopFinding.value)} ms) and not measured`}`;
    } else if (c.id === "D4") {
      done = missingFinding.ok;
      missing = done ? "" : `missing ${missingMods.length} enclosed machinery times`;
    } else if (c.id === "D5") {
      done = lotoFinding.ok;
      missing = done ? "" : `missing input: ${missingLoto.map((x) => "loto." + x).join(", ")}`;
    } else {
      done = ctx.checklist[c.id] === true;
      missing = done ? "" : "open";
    }
    return { id: c.id, kind: c.kind, item: c.item, done, missing, whoSigns: c.whoSigns };
  });
  const checklistDone = checklist.filter((c) => c.done).length;
  const checklistPct = (checklistDone / checklist.length) * 100;
  const missingChecklist = checklist.filter((c) => !c.done).map((c) => c.id);
  findings.push(
    finding({
      id: "shop-safety.first-run",
      name: "Before the first unattended run",
      value: checklistPct,
      limit: 100,
      unit: "%",
      better: "more",
      says: missingChecklist.length ? `${checklistDone} of ${checklist.length} checklist items are evidenced; still open: ${missingChecklist.join(", ")}.` : `All ${checklist.length} checklist items are evidenced.`,
      how: "Count the sixteen design, test and sign-off items that are done. Design items are derived from the checks; test and sign items come from commissioning evidence flags.",
      sums: checklist.map((c): [string, string] => [`${c.id} (${c.kind})`, c.done ? "done" : `open — ${c.missing}`]),
      source: "SC-001; safety case §5 before-first-run checklist.",
      limits: "Design screen only. Never let the model write test results, lower requirements or approve a run; a qualified safety engineer signs the real safety file.",
    }),
  );

  // extra advice: laser note
  if (!ctx.typeSet.has("laser")) {
    findings.push({
      id: "shop-safety.laser-note",
      name: "No laser fitted",
      value: 0,
      limit: 0,
      unit: "",
      better: "more",
      ok: true,
      margin: 1,
      says: "No laser module is fitted. If a laser is added later, an interlocked Class 1 enclosure is required.",
      how: "Reported when no module has type laser.",
      advice: true,
      source: "Safety case §3 and §5.",
      limits: "If a laser is added, a laser safety specialist must assess it.",
    });
  }

  return { findings, hazardLog, functions, stopBudget, fireChain, forbidden, checklist, ctx };
}

// ---------- public entry ----------

function sortFindings(findings: Finding[]): Finding[] {
  const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
  const idx = (id: string) => {
    if (ORDER.includes(id)) return ORDER.indexOf(id);
    if (id.startsWith("shop-safety.plr.")) return ORDER.indexOf("shop-safety.interlocks") + 1 + [...FUNCTION_REQS].findIndex((r) => id === `shop-safety.plr.${r.id}`);
    return 999;
  };
  return findings.sort((a, b) => rank(a) - rank(b) || a.margin - b.margin || idx(a.id) - idx(b.id));
}

/** Run the safety case for a shop plan. Pure: the same plan always returns the same result. */
function computeSafety(plan: ShopPlan): SafetyResult {
  const r = core(plan);
  attachFixes(plan, r.findings, r.ctx, r.stopBudget, r.forbidden);
  sortFindings(r.findings);
  const result: SafetyResult = {
    findings: r.findings,
    hazardLog: r.hazardLog,
    functions: r.functions,
    stopBudget: r.stopBudget,
    fireChain: r.fireChain,
    forbidden: r.forbidden,
    checklist: r.checklist,
  };
  if (!r.ctx.typeSet.has("laser")) result.laserNote = "No laser fitted. If a laser is added later, an interlocked Class 1 enclosure is required.";
  return result;
}

// The study reads only modules, products and the safety slice. Keep the last result per plan object,
// keyed by a cheap fingerprint of those three, so a screen that re-runs it on every render stays instant.
type SafetyCache = { h1: number; h2: number; result: SafetyResult };
const SAFETY_CACHE = new WeakMap<object, SafetyCache>();
const mix = (h: number, x: number): number => Math.imul(h ^ (x | 0), 16777619) >>> 0;
const STRING_HASH = new Map<string, [number, number]>();
function stringHash(s: string): [number, number] {
  const hit = STRING_HASH.get(s);
  if (hit) return hit;
  let a = mix(2166136261, s.length);
  let b = mix(0x811c9dc5, s.length);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = mix(a, c);
    b = mix(b, c ^ 0x85eb);
  }
  const pair: [number, number] = [a, b];
  if (STRING_HASH.size > 4096) STRING_HASH.clear();
  STRING_HASH.set(s, pair);
  return pair;
}
let fpA = 0;
let fpB = 0;
let fpNodes = 0;
function fingerprint(v: unknown, depth: number): void {
  if (depth > 24 || ++fpNodes > 200000) {
    fpA = mix(fpA, 13);
    fpB = mix(fpB, 13);
    return;
  }
  if (v === null) {
    fpA = mix(fpA, 1);
    fpB = mix(fpB, 0x9e37);
    return;
  }
  const t = typeof v;
  if (t === "number") {
    const n = v as number;
    if (Number.isFinite(n)) {
      fpA = mix(mix(fpA, 2), n);
      fpB = mix(mix(fpB, 2), n * 1e6);
    } else {
      fpA = mix(fpA, 14);
      fpB = mix(fpB, 14);
    }
    return;
  }
  if (t === "string") {
    const pair = stringHash(v as string);
    fpA = mix(fpA, pair[0]);
    fpB = mix(fpB, pair[1]);
    return;
  }
  if (t === "boolean") {
    fpA = mix(fpA, v ? 4 : 5);
    fpB = mix(fpB, v ? 5 : 4);
    return;
  }
  if (t === "undefined") {
    fpA = mix(fpA, 6);
    fpB = mix(fpB, 6);
    return;
  }
  if (t !== "object") {
    fpA = mix(fpA, 7);
    fpB = mix(fpB, 7);
    return;
  }
  const o = v as Record<string, unknown>;
  if (Array.isArray(o)) {
    fpA = mix(fpA, 9);
    fpB = mix(fpB, 9);
    for (let i = 0; i < o.length; i++) {
      const item: unknown = o[i];
      const it = typeof item;
      if (it === "string") {
        const ip = stringHash(item as string);
        fpA = mix(fpA, ip[0]);
        fpB = mix(fpB, ip[1]);
      } else if (it === "number") {
        const n = item as number;
        fpA = mix(mix(fpA, 2), n);
        fpB = mix(mix(fpB, 2), n * 1e6);
      } else fingerprint(item, depth + 1);
    }
    fpA = mix(fpA, 10);
    fpB = mix(fpB, 10);
    return;
  }
  fpA = mix(fpA, 11);
  fpB = mix(fpB, 11);
  for (const k in o) {
    if (!Object.hasOwn(o, k)) continue;
    const kp = stringHash(k);
    fpA = mix(fpA, kp[0]);
    fpB = mix(fpB, kp[1]);
    const child: unknown = o[k];
    const ct = typeof child;
    if (ct === "string") {
      const cp = stringHash(child as string);
      fpA = mix(fpA, cp[0]);
      fpB = mix(fpB, cp[1]);
    } else if (ct === "number") {
      const n = child as number;
      if (Number.isFinite(n)) {
        fpA = mix(mix(fpA, 2), n);
        fpB = mix(mix(fpB, 2), n * 1e6);
      } else {
        fpA = mix(fpA, 14);
        fpB = mix(fpB, 14);
      }
    } else if (ct === "boolean") {
      fpA = mix(fpA, child ? 4 : 5);
      fpB = mix(fpB, child ? 5 : 4);
    } else if (ct !== "undefined") {
      fingerprint(child, depth + 1);
    }
  }
  fpA = mix(fpA, 12);
  fpB = mix(fpB, 12);
}

/** Run the safety case for a shop plan. Pure: the same plan always returns the same result. */
export function shopSafety(plan: ShopPlan): SafetyResult {
  if (!plan || typeof plan !== "object") return computeSafety(plan);
  fpA = 2166136261;
  fpB = 0x811c9dc5;
  fpNodes = 0;
  fingerprint(plan.modules, 0);
  fingerprint(plan.products ?? [], 0);
  fingerprint(plan.safety ?? null, 0);
  const h1 = fpA;
  const h2 = fpB;
  const hit = SAFETY_CACHE.get(plan);
  if (hit && hit.h1 === h1 && hit.h2 === h2) return hit.result;
  const result = computeSafety(plan);
  SAFETY_CACHE.set(plan, { h1, h2, result });
  return result;
}

/** Just the findings, in the same order as shopSafety(plan).findings. */
export function safetyFindings(plan: ShopPlan): Finding[] {
  return shopSafety(plan).findings;
}

const EVIDENCE_KEYS = new Set(["validation", "evidence", "reviewer", "validated", "validatedBy", "validatedOn", "date", "result", "passes"]);
const GLOBAL_KNOBS = new Set([...Object.keys(SAFETY_KNOB_RANGES), "charging", "relay"]);

/** Apply a knob change to the safety slice, returning a new plan and never mutating the old one. Evidence fields cannot be written this way. */
/** True when a change_design key belongs to the safety slice: safety.*, a §4 global knob, a module id or a function id. */
export function isSafetyChangeKey(plan: ShopPlan, key: string): boolean {
  if (key.startsWith("safety.") || Object.hasOwn(SAFETY_KNOB_RANGES, key)) return true;
  const dot = key.indexOf(".");
  if (dot <= 0) return false;
  const head = key.slice(0, dot);
  if (Array.isArray(plan.modules) && plan.modules.some((m) => isObj(m) && String(m.id ?? "") === head)) return true;
  const s = isObj(plan.safety) ? plan.safety : {};
  const fns = Array.isArray(s.functions) ? s.functions : [];
  if (fns.some((f) => isObj(f) && (String(f.id ?? "") === head || (FN_ALIASES[norm(head)] ?? head) === String(f.id ?? "")))) return true;
  const canon = FN_ALIASES[norm(head)] ?? head;
  return FUNCTION_REQS.some((r) => r.id === canon);
}

/** Plain lines for read_design: the §4 safety knobs with their allowed ranges. Evidence fields are listed as not writable. */
export function safetyKnobLines(plan: ShopPlan): string[] {
  const s = isObj(plan.safety) ? plan.safety : {};
  const out: string[] = [];
  for (const [key, [lo, hi]] of Object.entries(SAFETY_KNOB_RANGES)) {
    const now = typeof s[key] === "number" && Number.isFinite(s[key]) ? s[key] : (SAFETY_DEFAULTS as Record<string, number>)[key];
    out.push("safety." + key + " = " + now + ": " + lo + " to " + hi + (key === "stop_max_ms" || key === "residual_max" ? " (relaxing is refused)" : ""));
  }
  out.push("safety.relay = " + (s.relay === "none" ? "none" : "monitored") + ": monitored | none");
  out.push("safety.charging = " + (s.charging === "loose" ? "loose" : "cabinet-only") + ": cabinet-only | loose");
  out.push("safety.fire.<flag> and safety.loto.<flag> and safety.facts.<flag>: true | false");
  out.push("safety.operation.personInsideWhileArmed = " + (isObj(s.operation) && s.operation.personInsideWhileArmed === true ? "true" : "false"));
  out.push("<module>.<field>: type, tier, slidesOut, massKg, maxPieceKg, estop, contactor, stopCat (0 | 1), brake, rampMs, coastMs, motion");
  out.push("<function>.<field>: category (B | 1 | 2 | 3 | 4), circuit, pl, device, rating (assessment only); validation, evidence and other test records cannot be set here");
  out.push("safety.estops: [{ id, atM }]; safety.hazards: { <id>: { severity, likelihood } } documented reassessments");
  return out;
}

export function applySafetyChange(plan: ShopPlan, change: SafetyChange): ShopPlan {
  const sIn: Record<string, unknown> = isObj(plan.safety) ? { ...plan.safety } : {};
  const nextSafety: Record<string, unknown> = { ...sIn };
  const mods = plan.modules.map((m) => ({ ...m }));
  const fns = (Array.isArray(sIn.functions) ? sIn.functions : []).map((f) => ({ ...(isObj(f) ? f : {}) }));

  for (const [key, value] of Object.entries(change)) {
    if (key.startsWith("safety.")) {
      const rest = key.slice(7);
      if (rest.startsWith("fire.")) {
        nextSafety.fire = { ...(isObj(sIn.fire) ? sIn.fire : {}), [rest.slice(5)]: value };
      } else if (rest.startsWith("loto.")) {
        nextSafety.loto = { ...(isObj(sIn.loto) ? sIn.loto : {}), [rest.slice(5)]: value };
      } else if (rest.startsWith("facts.")) {
        nextSafety.facts = { ...(isObj(sIn.facts) ? sIn.facts : {}), [rest.slice(6)]: value };
      } else if (rest.startsWith("checklist.")) {
        nextSafety.checklist = { ...(isObj(sIn.checklist) ? sIn.checklist : {}), [rest.slice(10)]: value };
      } else if (rest === "operation.personInsideWhileArmed") {
        nextSafety.operation = { ...(isObj(sIn.operation) ? sIn.operation : {}), personInsideWhileArmed: value };
      } else if (rest === "estops") {
        if (!Array.isArray(value)) throw new Error("safety.estops must be a list");
        nextSafety.estops = value.map((e) => ({ ...(e as Record<string, unknown>) }));
      } else if (rest === "functions") {
        if (!Array.isArray(value)) throw new Error("safety.functions must be a list");
        for (const f of value) if (isObj(f)) for (const ek of EVIDENCE_KEYS) if (ek in f) throw new Error(`"${key}" would write test evidence; evidence is added by a person, not change_design`);
        nextSafety.functions = value.map((f) => ({ ...(f as Record<string, unknown>) }));
      } else if (rest === "hazards") {
        nextSafety.hazards = isObj(value) ? { ...value } : value;
      } else nextSafety[rest] = value;
      continue;
    }
    // per-module knob
    const dot = key.indexOf(".");
    if (dot > 0) {
      const head = key.slice(0, dot);
      const field = key.slice(dot + 1);
      const mod = mods.find((m) => m.id === head);
      if (mod) {
        if (field === "pieces" && !Array.isArray(value)) throw new Error(`${key} must be a list`);
        (mod as Record<string, unknown>)[field] = value;
        continue;
      }
      const canon = FN_ALIASES[norm(head)] ?? head;
      const fn = fns.find((f) => (FN_ALIASES[norm(String(f.id ?? ""))] ?? String(f.id ?? "")) === canon || String(f.id ?? "") === head);
      if (fn) {
        if (EVIDENCE_KEYS.has(field)) throw new Error(`"${key}" would write test evidence; evidence is added by a person, not change_design`);
        fn[field] = value;
        nextSafety.functions = fns;
        continue;
      }
      throw new Error(`Unknown safety knob "${key}"`);
    }
    if (GLOBAL_KNOBS.has(key)) {
      nextSafety[key] = value;
      continue;
    }
    throw new Error(`Unknown safety knob "${key}"`);
  }

  return { ...plan, safety: nextSafety, modules: mods };
}
