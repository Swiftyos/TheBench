// Shop cost roll-up: adds up what the container chopshop costs to build and to run, from priced lines and costing knobs, and says how sure it is.
// Everything here is arithmetic, validation and CSV tables; nothing calls the Rust engine.
import type { Finding } from "../finding";
import { dollars, material } from "../../materials";
import type { ShopPlan } from "../../shop/plan";
import { shopPower, type LoadSchedule, type SingleLine } from "./power";

export type CostGroup = "core" | "fabricated" | "electrical" | "labour" | "install" | "allowance";
export type Maturity = "L1" | "L2" | "L3";
export type Confidence = "quote" | "catalogue" | "estimate";
export type CostUnit = "ea" | "kg" | "m" | "h" | "day" | "lot";

/** One thing to buy or one job to do. low / expected / high are USD per unit. All three null with source "needs quote" means unpriced. */
export type PricedLine = {
  id: string;
  group: CostGroup;
  module?: string;
  item: string;
  qty: number;
  unit: CostUnit;
  low: number | null;
  expected: number | null;
  high: number | null;
  confidence: Confidence;
  source: string;
};

export type Money = { low: number; expected: number; high: number };
export type CostLine = PricedLine & { lineLow: number | null; lineExpected: number | null; lineHigh: number | null; share: number | null };
export type GroupTotal = { group: CostGroup; lines: number; subtotal: Money };
export type CostTotals = { subtotal: Money; contingency: Money & { pct: number }; total: Money };
export type Driver = { id: string; item: string; expected: number; share: number };
export type OperatingKit = { name: string; qty: number; stockEach: number; shareRun: number; costEach: number };
export type OperatingCost = {
  kwh: number;
  electricity: number;
  consumables: number;
  toolWear: number;
  maintenance: number;
  fixedRunCost: number;
  stockRun: number;
  costPerRun: number;
  costPerKit: number;
  kits: OperatingKit[];
};
export type CostResult = {
  findings: Finding[];
  lines: CostLine[];
  groups: GroupTotal[];
  totals: CostTotals | null;
  complete: boolean;
  unpriced: string[];
  drivers: Driver[];
  operating: OperatingCost | null;
  ceiling: { usd: number; expectedMargin: number; highMargin: number } | null;
  files: { "cost-bom.csv": string; "cost-summary.csv": string; "operating-cost.csv": string } | null;
};

export const COST_GROUPS: readonly { id: CostGroup; name: string }[] = [
  { id: "core", name: "Core" },
  { id: "fabricated", name: "Fabricated" },
  { id: "electrical", name: "Electrical" },
  { id: "labour", name: "Labour" },
  { id: "install", name: "Installation" },
  { id: "allowance", name: "Allowance" },
];
const GROUP_IDS = COST_GROUPS.map((g) => g.id);
const GROUP_SET = new Set<string>(GROUP_IDS);
const UNITS = ["ea", "kg", "m", "h", "day", "lot"];
const CONFIDENCES = ["quote", "catalogue", "estimate"];

// ---- materials: frozen converted unit rates, in cents ----
export type MaterialRates = { plySheetUsd: number; aluUsdPerKg: number; carbonUsdPerKg: number; filamentUsdPerKg: number };
const cents = (x: number) => Math.round(x * 100) / 100;
let ratesCache: MaterialRates | null = null;

/** Library prices converted at the ECB rates and frozen to cents, as the design's T5 fixture requires. */
export function materialRates(): MaterialRates {
  if (ratesCache) return { ...ratesCache };
  const ply = material("ply"),
    al = material("al5083"),
    carbon = material("carbon"),
    pla = material("pla");
  const ps = ply?.sizes.find((s) => s.price !== undefined && s.cur !== undefined && s.mm?.[2] === 18);
  if (!ply || !ps || ps.price === undefined || !ps.cur) throw new Error("The material library has no 18 mm plywood sheet price.");
  const as = al?.sizes.find((s) => s.kg === 1 && s.price !== undefined && s.cur !== undefined);
  if (!al || !as || as.price === undefined || !as.cur) throw new Error("The material library has no aluminium price per kg.");
  const cs = carbon?.sizes.find((s) => s.price !== undefined && s.cur !== undefined && s.mm?.[2] === 2);
  if (!carbon || !cs || cs.price === undefined || !cs.cur || !cs.mm) throw new Error("The material library has no carbon plate price for 2 mm sheet.");
  // Design 06 §9: mass from the 300 × 200 × 2 mm piece at 1,520 kg/m³ (the Rock West proxy in materials/main.ts).
  const rho = carbon.rho[0];
  const mass = ((cs.mm[0] * cs.mm[1] * cs.mm[2]) / 1e9) * rho;
  if (!(mass > 0)) throw new Error("The carbon plate price has no mass to work from.");
  const fs = pla?.sizes.find((s) => s.kg === 1 && s.price !== undefined && s.cur !== undefined);
  if (!pla || !fs || fs.price === undefined || !fs.cur) throw new Error("The material library has no PLA filament price per kg.");
  ratesCache = {
    plySheetUsd: cents(dollars(ps.price, ps.cur)),
    aluUsdPerKg: cents(dollars(as.price, as.cur)),
    carbonUsdPerKg: cents(dollars(cs.price, cs.cur) / mass),
    filamentUsdPerKg: cents(dollars(fs.price, fs.cur)),
  };
  return { ...ratesCache };
}

// ---- costing knobs ----
export const MATURITY_PCT: Record<Maturity, number> = { L1: 20, L2: 15, L3: 10 };
export const MATURITY_PCT_RANGE: Record<Maturity, readonly [number, number]> = { L1: [20, 25], L2: [12, 18], L3: [8, 12] };

/** Contingency rate for a design maturity, in percent: L1 20, L2 15, L3 10. Policy default, not a quote. */
export const contingencyFor = (maturity: Maturity): number => {
  if (!Object.hasOwn(MATURITY_PCT, maturity)) throw new Error('Unknown maturity "' + String(maturity) + '"; use "L1", "L2" or "L3".');
  return MATURITY_PCT[maturity];
};

export type CostKnobs = {
  buildCeilingUsd: number | null;
  maturity: Maturity;
  contingencyPct: number;
  steelUsdPerKg: number;
  rackFrameSteelKg: number;
  fabHours: number;
  shopRateUsdPerH: number;
  engineeringDays: number;
  engineeringDayRateUsd: number;
  installDays: number;
  installDayRateUsd: number;
  certAllowanceUsd: number;
  diversifiedKw: number;
  runHours: number;
  tariffUsdPerKwh: number;
  consumablesUsdPerH: number;
  toolWearUsdPerH: number;
  maintenanceReservePct: number;
  runsPerYear: number;
  stockScrapPct: number;
  kitsPerRun: number;
  runCostTargetUsd: number | null;
  kitCostTargetUsd: number | null;
} & MaterialRates;

type BoundedKey =
  "steelUsdPerKg" | "rackFrameSteelKg" | "fabHours" | "shopRateUsdPerH" | "engineeringDays" | "engineeringDayRateUsd" | "installDays" | "installDayRateUsd" | "certAllowanceUsd" | "runHours" | "tariffUsdPerKwh" | "consumablesUsdPerH" | "toolWearUsdPerH" | "maintenanceReservePct" | "runsPerYear" | "stockScrapPct";
export const COST_RANGES: Record<BoundedKey, readonly [number, number]> = {
  steelUsdPerKg: [1.5, 6],
  rackFrameSteelKg: [500, 5000],
  fabHours: [100, 2000],
  shopRateUsdPerH: [40, 200],
  engineeringDays: [10, 300],
  engineeringDayRateUsd: [300, 1500],
  installDays: [2, 80],
  installDayRateUsd: [400, 1600],
  certAllowanceUsd: [0, 50000],
  runHours: [1, 24],
  tariffUsdPerKwh: [0.05, 0.6],
  consumablesUsdPerH: [0, 100],
  toolWearUsdPerH: [0, 100],
  maintenanceReservePct: [1, 10],
  runsPerYear: [50, 365],
  stockScrapPct: [0, 40],
};
const COST_KNOB_KEYS = new Set<string>(["buildCeilingUsd", "maturity", "contingencyPct", ...Object.keys(COST_RANGES), "diversifiedKw", "kitsPerRun", "runCostTargetUsd", "kitCostTargetUsd", "plySheetUsd", "aluUsdPerKg", "carbonUsdPerKg", "filamentUsdPerKg"]);

export type KitStock = { plySheet?: number; aluKg?: number; carbonKg?: number; filamentKg?: number };
export type Kit = { key: string; name: string; qty: number; stock: KitStock };
export const DEFAULT_KITS: readonly Kit[] = [
  { key: "furniture", name: "Furniture kit", qty: 1, stock: { plySheet: 1 } },
  { key: "drone", name: "Drone frame kit", qty: 5, stock: { aluKg: 0.5, carbonKg: 0.2, filamentKg: 0.2 } },
  { key: "humanoid", name: "Humanoid link set", qty: 1, stock: { aluKg: 1.2, carbonKg: 0.1, filamentKg: 0.6 } },
];
const STOCK_KEYS = ["plySheet", "aluKg", "carbonKg", "filamentKg"];

function normalizeStock(v: unknown, where: string): KitStock {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error(where + ": stock must be an object of sheet or kg amounts.");
  const out: KitStock = {};
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!STOCK_KEYS.includes(k)) throw new Error(where + ': unknown stock item "' + k + '". Use plySheet, aluKg, carbonKg or filamentKg.');
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) throw new Error(where + ": stock " + k + " must be a finite amount of 0 or more.");
    out[k as keyof KitStock] = raw;
  }
  return out;
}

function normalizeKits(raw: Record<string, unknown>): Kit[] {
  let kits: Kit[];
  if (raw.kits !== undefined) {
    if (!Array.isArray(raw.kits)) throw new Error("costing.kits must be a list of kits.");
    const seen = new Set<string>();
    kits = raw.kits.map((k, i) => {
      if (!k || typeof k !== "object") throw new Error("costing.kits[" + i + "] must be an object.");
      const o = k as Record<string, unknown>;
      const name = o.name;
      if (typeof name !== "string" || !name.trim()) throw new Error("costing.kits[" + i + "] needs a name.");
      const keyRaw = o.key;
      const key = typeof keyRaw === "string" && keyRaw.trim() ? keyRaw.trim() : name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (seen.has(key)) throw new Error('Two kits share the key "' + key + '".');
      seen.add(key);
      const qty = o.qty;
      if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) throw new Error("Kit " + name + " needs a whole quantity of 1 or more.");
      const stock = o.stock === undefined ? { ...(DEFAULT_KITS.find((d) => d.key === key || d.name.toLowerCase() === name.toLowerCase())?.stock ?? {}) } : normalizeStock(o.stock, "Kit " + name);
      return { key, name, qty, stock };
    });
    if (!kits.length) throw new Error("costing.kits needs at least one kit.");
  } else {
    kits = DEFAULT_KITS.map((k) => ({ key: k.key, name: k.name, qty: k.qty, stock: { ...k.stock } }));
  }
  if (raw.stock !== undefined) {
    if (!raw.stock || typeof raw.stock !== "object" || Array.isArray(raw.stock)) throw new Error("costing.stock must be an object keyed by kit.");
    for (const [key, patch] of Object.entries(raw.stock as Record<string, unknown>)) {
      const kit = kits.find((k) => k.key === key || k.name.toLowerCase() === key.toLowerCase());
      if (!kit) throw new Error('There is no kit called "' + key + '" to set stock for.');
      const p = normalizeStock(patch, "Kit " + kit.name);
      kit.stock = { ...kit.stock, ...p };
    }
  }
  return kits;
}

/** The kits in the run, validated against kitsPerRun. */
export function readKits(plan: ShopPlan, kitsPerRun: number): Kit[] {
  const raw = (plan.costing && typeof plan.costing === "object" ? plan.costing : {}) as Record<string, unknown>;
  const kits = normalizeKits(raw);
  const sum = kits.reduce((s, k) => s + k.qty, 0);
  if (sum !== kitsPerRun) throw new Error("costing.kitsPerRun must match the kit mix: " + kitsPerRun + " does not equal " + sum + ".");
  return kits;
}

const defaults = (): Omit<CostKnobs, "plySheetUsd" | "aluUsdPerKg" | "carbonUsdPerKg" | "filamentUsdPerKg"> => ({
  buildCeilingUsd: null,
  maturity: "L1",
  contingencyPct: 20,
  steelUsdPerKg: 3,
  rackFrameSteelKg: 1216,
  fabHours: 520,
  shopRateUsdPerH: 85,
  engineeringDays: 90,
  engineeringDayRateUsd: 700,
  installDays: 20,
  installDayRateUsd: 800,
  certAllowanceUsd: 8000,
  diversifiedKw: 47,
  runHours: 8,
  tariffUsdPerKwh: 0.2,
  consumablesUsdPerH: 6,
  toolWearUsdPerH: 9.5,
  maintenanceReservePct: 4,
  runsPerYear: 250,
  stockScrapPct: 15,
  kitsPerRun: 7,
  runCostTargetUsd: null,
  kitCostTargetUsd: null,
});

/** Costing knobs of a plan, defaults filled in and checked. Throws a plain sentence on a bad or out-of-range value. */
export function readCost(plan: ShopPlan): CostKnobs {
  const raw = (plan.costing && typeof plan.costing === "object" && !Array.isArray(plan.costing) ? plan.costing : {}) as Record<string, unknown>;
  const d = defaults();
  for (const k of Object.keys(d) as (keyof typeof d)[]) {
    if (raw[k] === undefined || (raw[k] === null && (k === "buildCeilingUsd" || k === "runCostTargetUsd" || k === "kitCostTargetUsd"))) continue;
    if (raw[k] === null) throw new Error("costing." + k + " must be a number.");
  }
  const num = (key: string, fallback: number): number => {
    const v = raw[key];
    if (v === undefined) return fallback;
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("costing." + key + " must be a finite number; got " + String(v) + ".");
    return v;
  };
  const optNum = (key: string): number | null => {
    const v = raw[key];
    if (v === undefined || v === null) return null;
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("costing." + key + " must be a finite number or unset; got " + String(v) + ".");
    return v;
  };
  const mRaw = raw.maturity === undefined ? "L1" : raw.maturity;
  if (mRaw !== "L1" && mRaw !== "L2" && mRaw !== "L3") throw new Error('costing.maturity must be "L1", "L2" or "L3"; got ' + JSON.stringify(mRaw) + ".");
  const maturity = mRaw as Maturity;
  let kitsPerRun: number;
  if (raw.kitsPerRun === undefined) {
    kitsPerRun = raw.kits !== undefined ? normalizeKits(raw).reduce((s, k) => s + k.qty, 0) : 7;
  } else kitsPerRun = num("kitsPerRun", 7);
  const lib = materialRates();
  const knobs: CostKnobs = {
    ...d,
    maturity,
    contingencyPct: raw.contingencyPct === undefined ? contingencyFor(maturity) : num("contingencyPct", contingencyFor(maturity)),
    steelUsdPerKg: num("steelUsdPerKg", d.steelUsdPerKg),
    rackFrameSteelKg: num("rackFrameSteelKg", d.rackFrameSteelKg),
    fabHours: num("fabHours", d.fabHours),
    shopRateUsdPerH: num("shopRateUsdPerH", d.shopRateUsdPerH),
    engineeringDays: num("engineeringDays", d.engineeringDays),
    engineeringDayRateUsd: num("engineeringDayRateUsd", d.engineeringDayRateUsd),
    installDays: num("installDays", d.installDays),
    installDayRateUsd: num("installDayRateUsd", d.installDayRateUsd),
    certAllowanceUsd: num("certAllowanceUsd", d.certAllowanceUsd),
    diversifiedKw: num("diversifiedKw", d.diversifiedKw),
    runHours: num("runHours", d.runHours),
    tariffUsdPerKwh: num("tariffUsdPerKwh", d.tariffUsdPerKwh),
    consumablesUsdPerH: num("consumablesUsdPerH", d.consumablesUsdPerH),
    toolWearUsdPerH: num("toolWearUsdPerH", d.toolWearUsdPerH),
    maintenanceReservePct: num("maintenanceReservePct", d.maintenanceReservePct),
    runsPerYear: num("runsPerYear", d.runsPerYear),
    stockScrapPct: num("stockScrapPct", d.stockScrapPct),
    kitsPerRun,
    buildCeilingUsd: optNum("buildCeilingUsd"),
    runCostTargetUsd: optNum("runCostTargetUsd"),
    kitCostTargetUsd: optNum("kitCostTargetUsd"),
    plySheetUsd: num("plySheetUsd", lib.plySheetUsd),
    aluUsdPerKg: num("aluUsdPerKg", lib.aluUsdPerKg),
    carbonUsdPerKg: num("carbonUsdPerKg", lib.carbonUsdPerKg),
    filamentUsdPerKg: num("filamentUsdPerKg", lib.filamentUsdPerKg),
  };
  for (const key of Object.keys(COST_RANGES) as BoundedKey[]) {
    const [lo, hi] = COST_RANGES[key],
      v = knobs[key];
    if (v < lo || v > hi) throw new Error("costing." + key + " must be between " + lo + " and " + hi + "; got " + v + ".");
  }
  const [clo, chi] = MATURITY_PCT_RANGE[maturity];
  if (knobs.contingencyPct < clo || knobs.contingencyPct > chi) throw new Error("costing.contingencyPct for " + maturity + " must be between " + clo + " and " + chi + "; got " + knobs.contingencyPct + ".");
  if (!Number.isInteger(knobs.kitsPerRun) || knobs.kitsPerRun < 1) throw new Error("costing.kitsPerRun must be a whole number of 1 or more; got " + String(knobs.kitsPerRun) + ".");
  if (knobs.buildCeilingUsd !== null && knobs.buildCeilingUsd < 0) throw new Error("costing.buildCeilingUsd must be 0 or more, or unset; got " + knobs.buildCeilingUsd + ".");
  for (const key of ["runCostTargetUsd", "kitCostTargetUsd"] as const) {
    const v = knobs[key];
    if (v !== null && v < 0) throw new Error("costing." + key + " must be 0 or more, or unset; got " + v + ".");
  }
  if (knobs.diversifiedKw < 0) throw new Error("costing.diversifiedKw must be 0 or more; got " + knobs.diversifiedKw + ".");
  for (const key of ["plySheetUsd", "aluUsdPerKg", "carbonUsdPerKg", "filamentUsdPerKg"] as const) if (knobs[key] < 0) throw new Error("costing." + key + " must be 0 or more; got " + knobs[key] + ".");
  return knobs;
}

/** A copy of the plan with costing knobs changed. Never persists a what-if elsewhere; throws on an unknown knob or value outside its range. */
export function setCostKnobs(plan: ShopPlan, changes: Record<string, number | string | null>): ShopPlan {
  const raw: Record<string, unknown> = { ...((plan.costing && typeof plan.costing === "object" ? plan.costing : {}) as Record<string, unknown>) };
  for (const [key, v] of Object.entries(changes)) {
    if (key === "maturity") {
      if (v !== "L1" && v !== "L2" && v !== "L3") throw new Error('costing.maturity must be "L1", "L2" or "L3"; got ' + JSON.stringify(v) + ".");
      if (raw.maturity !== v && !Object.hasOwn(changes, "contingencyPct")) delete raw.contingencyPct;
      raw.maturity = v;
      continue;
    }
    if (!COST_KNOB_KEYS.has(key)) throw new Error("There is no costing knob called " + key + ".");
    if (v === null) {
      if (key !== "buildCeilingUsd" && key !== "runCostTargetUsd" && key !== "kitCostTargetUsd") throw new Error("costing." + key + " must be a number.");
      raw[key] = null;
      continue;
    }
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("costing." + key + " must be a finite number; got " + JSON.stringify(v) + ".");
    raw[key] = v;
  }
  const next: ShopPlan = { ...plan, costing: raw };
  const k = readCost(next);
  readKits(next, k.kitsPerRun);
  return next;
}

export type CostKnobView = { key: keyof CostKnobs; name: string; now: number | string | null; unit?: string; min?: number; max?: number; values?: readonly string[]; note?: string };

const KNOB_NAMES: Partial<Record<keyof CostKnobs, string>> = {
  steelUsdPerKg: "Steel price",
  rackFrameSteelKg: "Rack frame steel mass",
  fabHours: "Fabrication hours",
  shopRateUsdPerH: "Fabrication shop rate",
  engineeringDays: "Engineering days",
  engineeringDayRateUsd: "Engineering day rate",
  installDays: "Installation days",
  installDayRateUsd: "Installation day rate",
  certAllowanceUsd: "Certification allowance",
  runHours: "Run length",
  tariffUsdPerKwh: "Electricity tariff",
  consumablesUsdPerH: "Consumables per hour",
  toolWearUsdPerH: "Tool wear per hour",
  maintenanceReservePct: "Maintenance reserve",
  runsPerYear: "Runs per year",
  stockScrapPct: "Stock scrap",
  diversifiedKw: "Diversified power",
  kitsPerRun: "Kits per run",
  runCostTargetUsd: "Run cost target",
  kitCostTargetUsd: "Cost per kit target",
  plySheetUsd: "Plywood sheet price",
  aluUsdPerKg: "Aluminium price",
  carbonUsdPerKg: "Carbon plate price",
  filamentUsdPerKg: "PLA filament price",
};

/** The costing knobs with their current values and allowed ranges, for read_design. */
export function costKnobsView(plan: ShopPlan): CostKnobView[] {
  const k = readCost(plan);
  const rows: CostKnobView[] = [
    { key: "buildCeilingUsd", name: "Build cost ceiling", now: k.buildCeilingUsd, unit: "USD", min: 0, note: "Unset until the maker names it (BL-03)." },
    { key: "maturity", name: "Design maturity", now: k.maturity, values: ["L1", "L2", "L3"], note: "Sets the default contingency rate." },
    { key: "contingencyPct", name: "Contingency", now: k.contingencyPct, unit: "%", min: MATURITY_PCT_RANGE[k.maturity][0], max: MATURITY_PCT_RANGE[k.maturity][1] },
  ];
  for (const key of Object.keys(COST_RANGES) as BoundedKey[]) {
    const [min, max] = COST_RANGES[key];
    rows.push({ key, name: KNOB_NAMES[key] ?? key, now: k[key], min, max });
  }
  rows.push(
    { key: "diversifiedKw", name: KNOB_NAMES.diversifiedKw!, now: k.diversifiedKw, unit: "kW", min: 0 },
    { key: "kitsPerRun", name: KNOB_NAMES.kitsPerRun!, now: k.kitsPerRun, unit: "kits", min: 1 },
    { key: "runCostTargetUsd", name: KNOB_NAMES.runCostTargetUsd!, now: k.runCostTargetUsd, unit: "USD/run", min: 0 },
    { key: "kitCostTargetUsd", name: KNOB_NAMES.kitCostTargetUsd!, now: k.kitCostTargetUsd, unit: "USD/kit", min: 0 },
    { key: "plySheetUsd", name: KNOB_NAMES.plySheetUsd!, now: k.plySheetUsd, unit: "USD", min: 0 },
    { key: "aluUsdPerKg", name: KNOB_NAMES.aluUsdPerKg!, now: k.aluUsdPerKg, unit: "USD/kg", min: 0 },
    { key: "carbonUsdPerKg", name: KNOB_NAMES.carbonUsdPerKg!, now: k.carbonUsdPerKg, unit: "USD/kg", min: 0 },
    { key: "filamentUsdPerKg", name: KNOB_NAMES.filamentUsdPerKg!, now: k.filamentUsdPerKg, unit: "USD/kg", min: 0 },
  );
  return rows;
}

// ---- priced lines, roll-up and operating cost ----
export function lineTotals(line: Pick<PricedLine, "qty" | "low" | "expected" | "high">): { low: number | null; expected: number | null; high: number | null } {
  const mul = (p: number | null) => (p === null ? null : line.qty * p);
  return { low: mul(line.low), expected: mul(line.expected), high: mul(line.high) };
}

export type RollUp = { groups: GroupTotal[]; subtotal: Money; contingency: Money & { pct: number }; total: Money };

/** Adds priced lines up group by group and adds contingency at pct percent. Ranges add lows to lows and highs to highs. */
export function rollUp(lines: PricedLine[], pct: number): RollUp {
  if (!Number.isFinite(pct) || pct < 0) throw new Error("Contingency percent must be 0 or more; got " + String(pct) + ".");
  const by = new Map<CostGroup, { lines: number; low: number; expected: number; high: number }>();
  for (const id of GROUP_IDS) by.set(id, { lines: 0, low: 0, expected: 0, high: 0 });
  let sl = 0,
    se = 0,
    sh = 0;
  for (const line of lines) {
    if (line.low === null || line.expected === null || line.high === null) throw new Error(line.id + " has no price; every line must be priced to roll up.");
    if (!Number.isFinite(line.low) || !Number.isFinite(line.expected) || !Number.isFinite(line.high)) throw new Error(line.id + " needs finite prices to roll up.");
    if (line.low > line.expected || line.expected > line.high) throw new Error(line.id + " has a range out of order; low must be ≤ expected ≤ high.");
    const g = by.get(line.group);
    if (!g) throw new Error(line.id + ' has unknown group "' + String(line.group) + '".');
    const lo = line.qty * line.low,
      ex = line.qty * line.expected,
      hi = line.qty * line.high;
    g.lines++;
    g.low += lo;
    g.expected += ex;
    g.high += hi;
    sl += lo;
    se += ex;
    sh += hi;
  }
  const f = pct / 100;
  const groups: GroupTotal[] = GROUP_IDS.filter((id) => by.get(id)!.lines > 0).map((id) => {
    const g = by.get(id)!;
    return { group: id, lines: g.lines, subtotal: { low: g.low, expected: g.expected, high: g.high } };
  });
  return {
    groups,
    subtotal: { low: sl, expected: se, high: sh },
    contingency: { low: sl * f, expected: se * f, high: sh * f, pct },
    total: { low: sl * (1 + f), expected: se * (1 + f), high: sh * (1 + f) },
  };
}

function operatingFrom(totals: { total: Money }, kits: Kit[], knobs: CostKnobs): OperatingCost {
  const buildExpected = totals.total.expected;
  if (!Number.isFinite(buildExpected)) throw new Error("operatingCost needs a finite expected build total.");
  const kwh = knobs.diversifiedKw * knobs.runHours;
  const electricity = kwh * knobs.tariffUsdPerKwh;
  const consumables = knobs.consumablesUsdPerH * knobs.runHours;
  const toolWear = knobs.toolWearUsdPerH * knobs.runHours;
  const maintenance = (buildExpected * (knobs.maintenanceReservePct / 100)) / knobs.runsPerYear;
  const fixedRunCost = electricity + consumables + toolWear + maintenance;
  const stockEachOf = (k: Kit): number => {
    const s = k.stock;
    const net = (s.plySheet ?? 0) * knobs.plySheetUsd + (s.aluKg ?? 0) * knobs.aluUsdPerKg + (s.carbonKg ?? 0) * knobs.carbonUsdPerKg + (s.filamentKg ?? 0) * knobs.filamentUsdPerKg;
    return net * (1 + knobs.stockScrapPct / 100);
  };
  const kitsOut: OperatingKit[] = kits.map((k) => {
    const stockEach = stockEachOf(k),
      shareRun = fixedRunCost / knobs.kitsPerRun;
    return { name: k.name, qty: k.qty, stockEach, shareRun, costEach: stockEach + shareRun };
  });
  const stockRun = kitsOut.reduce((s, k) => s + k.qty * k.stockEach, 0);
  const costPerRun = fixedRunCost + stockRun;
  return {
    kwh,
    electricity,
    consumables,
    toolWear,
    maintenance,
    fixedRunCost,
    stockRun,
    costPerRun,
    costPerKit: costPerRun / knobs.kitsPerRun,
    kits: kitsOut,
  };
}

/** Operating cost of one run and per kit, from the expected build total (including contingency) and the plan's knobs and kits. */
export function operatingCost(totals: { total: Money } | null | undefined, plan: ShopPlan): OperatingCost | null {
  if (!totals || !totals.total) return null;
  const knobs = readCost(plan),
    kits = readKits(plan, knobs.kitsPerRun);
  return operatingFrom(totals, kits, knobs);
}

// ---- electrical hardware from the power study's single-line ----
export type UnitRange = { low: number; expected: number; high: number };

/** Illustrative electrical unit rates (USD per unit), the T6 electrical line totals divided by their quantities. Every one is a placeholder: needs quote. */
export const ELECTRICAL_RATES: Record<string, UnitRange> = {
  main: { low: 1440, expected: 1800, high: 2160 },
  board: { low: 2400, expected: 3000, high: 3600 },
  breakers: { low: 24, expected: 30, high: 36 },
  "cable1.5": { low: 1.76, expected: 2.2, high: 2.64 },
  "cable2.5": { low: 2.4, expected: 3, high: 3.6 },
  cable4: { low: 3.36, expected: 4.2, high: 5.04 },
  cable6: { low: 4.64, expected: 5.8, high: 6.96 },
  isolator: { low: 30, expected: 38, high: 46 },
  meter: { low: 52, expected: 65, high: 78 },
  psu: { low: 256, expected: 320, high: 384 },
  estop: { low: 36, expected: 45, high: 54 },
  relay: { low: 960, expected: 1200, high: 1440 },
  contactor: { low: 44, expected: 55, high: 66 },
};

type ElectricalSource = ShopPlan | { singleLine: SingleLine; schedule?: LoadSchedule } | SingleLine;
const cableKey = (mm2: number) => "cable" + String(mm2);
const cableId = (mm2: number) => "elec.cable" + String(mm2).replace(".", "");

function electricalLine(id: string, item: string, qty: number, unit: CostUnit, rate: UnitRange | undefined): PricedLine {
  return rate
    ? { id: "elec." + id, group: "electrical", item, qty, unit, low: rate.low, expected: rate.expected, high: rate.high, confidence: "estimate", source: "needs quote" }
    : { id: "elec." + id, group: "electrical", item, qty, unit, low: null, expected: null, high: null, confidence: "estimate", source: "needs quote" };
}

/** Electrical priced lines from a shop plan's power study single-line and load schedule (or a raw single-line). Quantities come from the single-line; unit rates are illustrative defaults. */
export function electricalLines(source: ElectricalSource, rates: Record<string, UnitRange> = ELECTRICAL_RATES): PricedLine[] {
  let singleLine: SingleLine, schedule: LoadSchedule | undefined;
  if (source && typeof source === "object" && Array.isArray((source as ShopPlan).modules)) {
    const r = shopPower(source as ShopPlan);
    singleLine = r.singleLine;
    schedule = r.schedule;
  } else if (source && typeof source === "object" && "singleLine" in source) {
    singleLine = (source as { singleLine: SingleLine }).singleLine;
    schedule = (source as { schedule?: LoadSchedule }).schedule;
  } else if (source && typeof source === "object" && Array.isArray((source as SingleLine).nodes)) {
    singleLine = source as SingleLine;
  } else throw new Error("electricalLines needs a shop plan, a power result or a single-line.");

  const nodes = singleLine.nodes ?? [],
    edges = singleLine.edges ?? [];
  const count = (kind: string) => nodes.filter((n) => n.kind === kind).length;
  const out: PricedLine[] = [];
  if (count("main-switch") + count("door-disconnect") > 0) out.push(electricalLine("main", "Main switch and lockable door disconnect", 1, "lot", rates.main));
  if (count("bus") > 0) out.push(electricalLine("board", "Main board, 48-way", 1, "ea", rates.board));

  const breakers = schedule ? schedule.rows.length : count("breaker");
  if (breakers > 0) out.push(electricalLine("breakers", "Circuit breakers (" + breakers + ", by rating)", breakers, "ea", rates.breakers));

  const lengths = new Map<number, number>();
  if (schedule) {
    for (const row of schedule.rows) lengths.set(row.cableMm2, (lengths.get(row.cableMm2) ?? 0) + row.lengthM);
  } else {
    let cableEdges = edges.filter((e) => e.fn === "breaker to cable" && e.cableMm2 !== undefined && e.lengthM !== undefined);
    if (!cableEdges.length) cableEdges = edges.filter((e) => e.cableMm2 !== undefined && e.lengthM !== undefined && (e.fn === "cable" || e.from.startsWith("breaker-") || e.to.startsWith("cable-")));
    const seen = new Set<string>();
    for (const e of cableEdges) {
      const tag = (e.from ?? "") + ">" + (e.to ?? "") + ":" + e.cableMm2 + ":" + e.lengthM;
      if (seen.has(tag)) continue;
      seen.add(tag);
      lengths.set(e.cableMm2 as number, (lengths.get(e.cableMm2 as number) ?? 0) + (e.lengthM as number));
    }
  }
  for (const mm2 of [...lengths.keys()].sort((a, b) => a - b)) {
    const m = lengths.get(mm2)!;
    if (m <= 0) continue;
    out.push(electricalLine(cableId(mm2).replace("elec.", ""), "Cable, " + mm2 + " mm² (" + m + " m)", m, "m", rates[cableKey(mm2)]));
  }

  const isolators = schedule ? schedule.rows.filter((r) => r.isolator !== false).length : count("isolator");
  if (isolators > 0) out.push(electricalLine("isolator", "Lockable module isolator", isolators, "ea", rates.isolator));
  const meters = schedule ? schedule.rows.filter((r) => r.meter !== false).length : count("sub-meter");
  if (meters > 0) out.push(electricalLine("meter", "Sub-meter", meters, "ea", rates.meter));
  const psus = count("psu");
  if (psus > 0) out.push(electricalLine("psu", "24 V PSU (10 A + 4 A)", psus, "ea", rates.psu));
  const estops = count("estop");
  if (estops > 0) out.push(electricalLine("estop", "E-stop device", estops, "ea", rates.estop));
  const relays = count("safety-relay");
  if (relays > 0) out.push(electricalLine("relay", "Safety relay / controller", relays, "ea", rates.relay));
  const contactors = schedule ? schedule.rows.length : count("module");
  if (contactors > 0) out.push(electricalLine("contactor", "Motive-power contactor", contactors, "ea", rates.contactor));
  return out;
}

// ---- validation ----
function validateLines(input: unknown, moduleIds: Set<string>): PricedLine[] {
  if (!Array.isArray(input)) throw new Error("prices must be a list of priced lines.");
  const seen = new Set<string>(),
    out: PricedLine[] = [];
  for (const [i, raw] of input.entries()) {
    if (!raw || typeof raw !== "object") throw new Error("line " + (i + 1) + " must be an object.");
    const l = raw as Record<string, unknown>;
    const id = l.id;
    if (typeof id !== "string" || !id.trim()) throw new Error("line " + (i + 1) + " needs an id.");
    if (seen.has(id)) throw new Error('There are two lines with the id "' + id + '".');
    seen.add(id);
    const group = l.group;
    if (typeof group !== "string" || !GROUP_SET.has(group)) throw new Error(id + ': unknown group "' + String(group) + '".');
    const mod = l.module;
    if (mod !== undefined && mod !== null) {
      if (typeof mod !== "string" || !moduleIds.has(mod)) throw new Error(id + ': module "' + String(mod) + '" is not in the shop plan.');
    }
    const item = l.item;
    if (typeof item !== "string" || !item.trim()) throw new Error(id + " needs an item.");
    const qty = l.qty;
    if (typeof qty !== "number" || !Number.isFinite(qty) || qty <= 0) throw new Error(id + " needs a quantity more than 0; got " + String(qty) + ".");
    const unit = l.unit;
    if (typeof unit !== "string" || !UNITS.includes(unit)) throw new Error(id + ': unknown unit "' + String(unit) + '".');
    const confidence = l.confidence;
    if (typeof confidence !== "string" || !CONFIDENCES.includes(confidence)) throw new Error(id + ': unknown confidence "' + String(confidence) + '". Use quote, catalogue or estimate.');
    const source = l.source;
    if (typeof source !== "string" || !source.trim()) throw new Error(id + ' needs a source ("needs quote" when there is no price).');
    const given = (l.low !== undefined && l.low !== null ? 1 : 0) + (l.expected !== undefined && l.expected !== null ? 1 : 0) + (l.high !== undefined && l.high !== null ? 1 : 0);
    if (given !== 0 && given !== 3) throw new Error(id + " needs low, expected and high, or none of them.");
    let low: number | null = null,
      expected: number | null = null,
      high: number | null = null;
    if (given === 3) {
      const a = l.low,
        b = l.expected,
        c = l.high;
      if (typeof a !== "number" || !Number.isFinite(a) || typeof b !== "number" || !Number.isFinite(b) || typeof c !== "number" || !Number.isFinite(c)) throw new Error(id + " has a price that is not a finite number.");
      if (a < 0 || b < 0 || c < 0) throw new Error(id + " has a negative price.");
      low = a;
      expected = b;
      high = c;
      if ((confidence === "quote" || confidence === "catalogue") && (source.trim() === "needs quote" || !source.trim())) throw new Error(id + ": a " + confidence + ' needs a real source, not "needs quote".');
    } else {
      if (source.trim() !== "needs quote") throw new Error(id + ' has no price, so its source must be "needs quote".');
      if (confidence !== "estimate") throw new Error(id + " has no price, so it cannot be a " + confidence + "; use estimate.");
    }
    out.push({ id, group: group as CostGroup, ...(typeof mod === "string" ? { module: mod } : {}), item, qty, unit: unit as CostUnit, low, expected, high, confidence: confidence as Confidence, source });
  }
  return out;
}

// ---- display helpers ----
const usd = (v: number) => (Number.isFinite(v) ? (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
const f3 = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : "—");
const f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "—");
const numSay = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));
const plural = (n: number, one: string, many = one + "s") => (n === 1 ? "1 " + one : n + " " + many);
const marginLess = (value: number, limit: number) => (value === 0 ? (limit === 0 ? 1 : Number.POSITIVE_INFINITY) : Math.abs(value - limit) <= 1e-9 * Math.max(1, Math.abs(value)) ? 1 : limit / value);

function unresolved(id: string, name: string, value: number, unit: string, better: "less" | "more", says: string, how: string, limits: string, sums?: [string, string][], source?: string): Finding {
  return { id, name, value, limit: Number.NaN, margin: Number.NaN, unit, better, ok: false, advice: true, says, how, ...(sums ? { sums } : {}), ...(source ? { source } : {}), limits };
}

function applyKnobToLines(lines: PricedLine[], raw: Record<string, unknown>, k: CostKnobs): PricedLine[] {
  const has = (key: string) => raw[key] !== undefined && raw[key] !== null;
  if (!["steelUsdPerKg", "rackFrameSteelKg", "shopRateUsdPerH", "fabHours", "engineeringDays", "engineeringDayRateUsd", "installDays", "installDayRateUsd", "certAllowanceUsd"].some(has)) return lines;
  const out = lines.map((l) => ({ ...l }));
  const set = (id: string, patch: Partial<PricedLine>) => {
    const l = out.find((x) => x.id === id);
    if (!l || l.low === null) return;
    Object.assign(l, patch);
  };
  if (has("steelUsdPerKg")) set("fab.steel", { expected: k.steelUsdPerKg });
  if (has("rackFrameSteelKg")) set("fab.steel", { qty: k.rackFrameSteelKg });
  if (has("shopRateUsdPerH")) set("fab.labour", { expected: k.shopRateUsdPerH });
  if (has("fabHours")) set("fab.labour", { qty: k.fabHours });
  if (has("engineeringDays")) set("lab.eng", { qty: k.engineeringDays });
  if (has("engineeringDayRateUsd")) set("lab.eng", { expected: k.engineeringDayRateUsd });
  if (has("installDays")) set("inst.commission", { qty: k.installDays });
  if (has("installDayRateUsd")) set("inst.commission", { expected: k.installDayRateUsd });
  if (has("certAllowanceUsd")) set("allow.cert", { expected: k.certAllowanceUsd });
  return out;
}

function quoteHint(lines: CostLine[]): string {
  const top: { val: number; text: string }[] = [];
  for (const l of lines) {
    const v = l.lineExpected;
    if (v === null || v <= 0 || ((l.confidence === "quote" || l.confidence === "catalogue") && l.source.trim() !== "" && l.source !== "needs quote")) continue;
    if (top.length === 3 && v <= top[2].val) continue;
    let pos = top.length;
    while (pos > 0 && v > top[pos - 1].val) pos--;
    top.splice(pos, 0, { val: v, text: l.item + " (" + l.id + ")" });
    if (top.length > 3) top.pop();
  }
  return top.map((t) => t.text).join(", ");
}

// ---- fixes tried by code ----
function ceilingFixes(lines: PricedLine[], knobs: CostKnobs, rolled: RollUp, metric: "expected" | "high", ceiling: number): NonNullable<Finding["fixes"]> {
  const baseVal = metric === "expected" ? rolled.total.expected : rolled.total.high;
  const baseMargin = marginLess(baseVal, ceiling),
    shortfall = Math.max(0, baseVal - ceiling),
    pct = knobs.contingencyPct;
  const byId = new Map<string, PricedLine>();
  for (const l of lines) {
    if (l.id === "core.pnp" || l.id === "core.arm" || l.id === "fab.steel" || l.id === "fab.labour" || l.id === "core.cobot" || l.id === "elec.solar") byId.set(l.id, l);
  }
  const fmt = pct / 100,
    base = rolled.subtotal;
  const zero = (): Money => ({ low: base.low, expected: base.expected, high: base.high });
  const remove = (s: Money, id: string) => {
    const l = byId.get(id);
    if (!l) return;
    const t = lineTotals(l) as Money;
    s.low -= t.low;
    s.expected -= t.expected;
    s.high -= t.high;
  };
  const patch = (s: Money, id: string, p: Partial<PricedLine>) => {
    const l = byId.get(id);
    if (!l) return;
    const old = lineTotals(l) as Money,
      next = lineTotals({ ...l, ...p }) as Money;
    s.low += next.low - old.low;
    s.expected += next.expected - old.expected;
    s.high += next.high - old.high;
  };
  const totalOf = (s: Money): Money => ({ low: s.low * (1 + fmt), expected: s.expected * (1 + fmt), high: s.high * (1 + fmt) });
  const cands: { label: string; change: Record<string, number | string>; totals: Money }[] = [];
  if (byId.has("core.pnp")) {
    const s = zero();
    remove(s, "core.pnp");
    cands.push({ label: "Drop a process: send electronics placement and reflow out", change: { "core.pnp.remove": 1 }, totals: totalOf(s) });
  }
  if (byId.has("core.arm")) {
    const qty = byId.get("core.arm")!.qty,
      low = 8400 / qty,
      expected = 12000 / qty,
      high = 15600 / qty;
    const s = zero();
    patch(s, "core.arm", { low, expected, high });
    cands.push({ label: "Choose a lower-cost core: used transfer arm ($12,000 not $28,000)", change: { "core.arm.low": low, "core.arm.expected": expected, "core.arm.high": high }, totals: totalOf(s) });
  }
  if (byId.has("fab.steel") && byId.has("fab.labour")) {
    const s = zero();
    patch(s, "fab.steel", { qty: 851 });
    patch(s, "fab.labour", { qty: 364 });
    cands.push({ label: "Lighten the frame 30 %: 851 kg steel, 364 h labour", change: { rackFrameSteelKg: 851, fabHours: 364 }, totals: totalOf(s) });
  }
  if (byId.has("core.cobot")) {
    const s = zero();
    patch(s, "core.cobot", { qty: 2 });
    cands.push({ label: "Reduce spec: 2 assembly cobots instead of 4", change: { "core.cobot.qty": 2 }, totals: totalOf(s) });
  }
  if (byId.has("elec.solar")) {
    const s = zero();
    remove(s, "elec.solar");
    cands.push({ label: "Drop roof solar", change: { "elec.solar.remove": 1 }, totals: totalOf(s) });
  }
  if (byId.has("core.cobot") && byId.has("core.arm")) {
    const qty = byId.get("core.arm")!.qty,
      low = 8400 / qty,
      expected = 12000 / qty,
      high = 15600 / qty;
    const s = zero();
    patch(s, "core.cobot", { qty: 2 });
    patch(s, "core.arm", { low, expected, high });
    cands.push({ label: "Two together: 2 cobots and a used arm", change: { "core.cobot.qty": 2, "core.arm.low": low, "core.arm.expected": expected, "core.arm.high": high }, totals: totalOf(s) });
  }
  const label = metric === "expected" ? "expected" : "high";
  const rows: NonNullable<Finding["fixes"]> = [];
  for (const cand of cands) {
    const val = metric === "expected" ? cand.totals.expected : cand.totals.high;
    const m = marginLess(val, ceiling);
    if (!(m > baseMargin + 1e-9)) continue;
    rows.push({ says: "Shortfall " + usd(shortfall) + " at " + label + ". " + cand.label + ": new " + label + " total " + usd(val) + ", margin " + f3(m) + "×.", change: cand.change, margin: m });
  }
  rows.sort((a, b) => b.margin - a.margin);
  const raiseTo = metric === "expected" ? rolled.total.expected : rolled.total.high;
  rows.push({ says: "Advice only, not a cost saving: raise the ceiling to " + usd(raiseTo) + " (the " + label + " build total). It clears the shortfall of " + usd(shortfall) + "; margin becomes 1.000×.", change: { buildCeilingUsd: raiseTo }, margin: 1 });
  return rows;
}
function operatingSums(o: OperatingCost, k: CostKnobs, buildExpected: number): [string, string][] {
  return [
    ["Electricity", numSay(k.diversifiedKw) + " kW × " + numSay(k.runHours) + " h = " + numSay(o.kwh) + " kWh × " + usd(k.tariffUsdPerKwh) + "/kWh = " + usd(o.electricity)],
    ["Consumables", usd(k.consumablesUsdPerH) + "/h × " + numSay(k.runHours) + " h = " + usd(o.consumables)],
    ["Tool wear", usd(k.toolWearUsdPerH) + "/h × " + numSay(k.runHours) + " h = " + usd(o.toolWear)],
    ["Maintenance reserve", usd(buildExpected) + " × " + numSay(k.maintenanceReservePct) + " % ÷ " + numSay(k.runsPerYear) + " runs/yr = " + usd(o.maintenance)],
    ["Fixed cost of a run", usd(o.fixedRunCost)],
    ["Stock for the kits made", usd(o.stockRun) + " (with " + numSay(k.stockScrapPct) + " % scrap)"],
    ["Cost of one run", usd(o.costPerRun)],
    ["Average cost per kit", usd(o.costPerRun) + " ÷ " + k.kitsPerRun + " = " + usd(o.costPerKit)],
  ];
}

// ---- CSV files ----
const csvCell = (v: unknown): string => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csvRow = (xs: unknown[]) => xs.map(csvCell).join(",");

function costBomCsv(lines: CostLine[]): string {
  const head = ["id", "group", "module", "item", "qty", "unit", "low", "expected", "high", "lineLow", "lineExpected", "lineHigh", "confidence", "source", "share"];
  const rows = [head.join(",")];
  for (const l of lines) rows.push(csvRow([l.id, l.group, l.module ?? "", l.item, l.qty, l.unit, l.low, l.expected, l.high, l.lineLow, l.lineExpected, l.lineHigh, l.confidence, l.source, l.share]));
  return rows.join("\n") + "\n";
}

function costSummaryCsv(rolled: RollUp, pricedCount: number): string {
  const rows = [["section", "name", "lines", "priced", "unpriced", "pct", "low_usd", "expected_usd", "high_usd"].join(",")];
  for (const g of rolled.groups) rows.push(csvRow(["group", g.group, g.lines, g.lines, 0, "", g.subtotal.low, g.subtotal.expected, g.subtotal.high]));
  rows.push(csvRow(["subtotal", "Subtotal", pricedCount, pricedCount, 0, "", rolled.subtotal.low, rolled.subtotal.expected, rolled.subtotal.high]));
  rows.push(csvRow(["contingency", "Contingency", "", "", "", rolled.contingency.pct, rolled.contingency.low, rolled.contingency.expected, rolled.contingency.high]));
  rows.push(csvRow(["total", "Total", pricedCount, pricedCount, 0, "", rolled.total.low, rolled.total.expected, rolled.total.high]));
  return rows.join("\n") + "\n";
}

function operatingCsv(o: OperatingCost, k: CostKnobs): string {
  const rows = [["section", "name", "qty", "unit", "kwh", "usd", "stock_each", "share_run", "cost_each"].join(",")];
  rows.push(csvRow(["run", "Electricity", 1, "run", o.kwh, o.electricity, "", "", ""]));
  rows.push(csvRow(["run", "Consumables", 1, "run", "", o.consumables, "", "", ""]));
  rows.push(csvRow(["run", "Tool wear", 1, "run", "", o.toolWear, "", "", ""]));
  rows.push(csvRow(["run", "Maintenance reserve", 1, "run", "", o.maintenance, "", "", ""]));
  rows.push(csvRow(["run", "Fixed cost of a run", 1, "run", "", o.fixedRunCost, "", "", ""]));
  rows.push(csvRow(["run", "Stock for the kits made", k.kitsPerRun, "kits", "", o.stockRun, "", "", ""]));
  rows.push(csvRow(["run", "Cost of one run", 1, "run", "", o.costPerRun, "", "", ""]));
  rows.push(csvRow(["run", "Average cost per kit", k.kitsPerRun, "kits", "", o.costPerKit, "", "", ""]));
  for (const kit of o.kits) rows.push(csvRow(["kit", kit.name, kit.qty, "kit", "", "", kit.stockEach, kit.shareRun, kit.costEach]));
  return rows.join("\n") + "\n";
}

function lazyFiles(lineOut: CostLine[], rolled: RollUp, lineCount: number, operating: OperatingCost, knobs: CostKnobs): NonNullable<CostResult["files"]> {
  let bom: string | undefined, summary: string | undefined, op: string | undefined;
  return {
    get "cost-bom.csv"() {
      return (bom ??= costBomCsv(lineOut));
    },
    get "cost-summary.csv"() {
      return (summary ??= costSummaryCsv(rolled, lineCount));
    },
    get "operating-cost.csv"() {
      return (op ??= operatingCsv(operating, knobs));
    },
  };
}

// ---- the study ----
const ORDER = ["shop-cost.ceiling-expected", "shop-cost.ceiling-high", "shop-cost.unpriced-lines", "shop-cost.line-range", "shop-cost.run-cost", "shop-cost.cost-per-kit", "shop-cost.quoted-share"];

/** The whole shop cost roll-up: build total with range and contingency, operating cost, checks, top drivers and CSVs. */
export function shopCost(plan: ShopPlan, opts?: { prices?: PricedLine[] }): CostResult {
  if (!plan || typeof plan !== "object") throw new Error("shopCost needs a shop plan.");
  const knobs = readCost(plan);
  const kits = readKits(plan, knobs.kitsPerRun);
  const rawCosting = (plan.costing && typeof plan.costing === "object" ? plan.costing : {}) as Record<string, unknown>;
  const given = opts && opts.prices !== undefined ? opts.prices : rawCosting.prices !== undefined ? rawCosting.prices : [];
  const moduleIds = new Set((Array.isArray(plan.modules) ? plan.modules : []).map((m) => (m && typeof m === "object" ? String((m as { id?: unknown }).id ?? "") : "")));
  const checked = validateLines(given, moduleIds);
  const linesIn = applyKnobToLines(checked, rawCosting, knobs);

  // One pass builds the display lines, checks for problems, and adds up totals so large price books stay quick.
  const unpricedNames: { id: string; item: string }[] = [];
  const badRanges: PricedLine[] = [];
  let hasIterations = false,
    backed = 0;
  const gl = [0, 0, 0, 0, 0, 0],
    ge = [0, 0, 0, 0, 0, 0],
    gh = [0, 0, 0, 0, 0, 0],
    gc = [0, 0, 0, 0, 0, 0];
  const groupAt: Record<CostGroup, number> = { core: 0, fabricated: 1, electrical: 2, labour: 3, install: 4, allowance: 5 };
  let sl = 0,
    se = 0,
    sh = 0;
  const lineOut = linesIn as CostLine[];
  for (const line of lineOut) {
    let lineLow: number | null = null,
      lineExpected: number | null = null,
      lineHigh: number | null = null;
    if (line.low === null) unpricedNames.push({ id: line.id, item: line.item });
    else {
      if (line.low > (line.expected as number) || (line.expected as number) > (line.high as number)) badRanges.push(line);
      const lo = line.qty * line.low,
        ex = line.qty * (line.expected as number),
        hi = line.qty * (line.high as number);
      lineLow = lo;
      lineExpected = ex;
      lineHigh = hi;
      const gi = groupAt[line.group];
      gc[gi]++;
      gl[gi] += lo;
      ge[gi] += ex;
      gh[gi] += hi;
      sl += lo;
      se += ex;
      sh += hi;
      if ((line.confidence === "quote" || line.confidence === "catalogue") && line.source.trim() !== "" && line.source !== "needs quote") backed += ex;
    }
    if (line.id === "allow.iterations") hasIterations = true;
    line.lineLow = lineLow;
    line.lineExpected = lineExpected;
    line.lineHigh = lineHigh;
    line.share = null;
  }
  unpricedNames.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const unpriced = unpricedNames.map((l) => l.id);
  const badIds = badRanges.map((l) => l.id).sort();
  const complete = unpriced.length === 0 && badIds.length === 0;
  const problem = unpriced.length ? plural(unpriced.length, "line") + (unpriced.length === 1 ? " has" : " have") + " no price (" + unpriced.join(", ") + ")" : badIds.length ? plural(badIds.length, "line") + (badIds.length === 1 ? " has" : " have") + " a range out of order (" + badIds.join(", ") + ")" : "";

  // BL-03 scope gate: a live plan (one with modules to build) must carry an iteration allowance before the ceiling can pass or fail.
  const livePlan = Array.isArray(plan.modules) && plan.modules.length > 0;
  const liveBlocked = complete && knobs.buildCeilingUsd !== null && livePlan && !hasIterations;
  const liveProblem = liveBlocked ? "the live plan has no allow.iterations line for failed builds and rework" : "";

  let rolled: RollUp | null = null,
    totals: CostTotals | null = null,
    groups: GroupTotal[] = [],
    drivers: Driver[] = [],
    operating: OperatingCost | null = null,
    ceiling: CostResult["ceiling"] = null,
    files: CostResult["files"] = null;

  if (complete) {
    const f = knobs.contingencyPct / 100;
    const subtotal: Money = { low: sl, expected: se, high: sh };
    groups = GROUP_IDS.map((id, i) => ({ id, i }))
      .filter((x) => gc[x.i] > 0)
      .map((x) => ({ group: x.id, lines: gc[x.i], subtotal: { low: gl[x.i], expected: ge[x.i], high: gh[x.i] } }));
    rolled = {
      groups,
      subtotal,
      contingency: { low: sl * f, expected: se * f, high: sh * f, pct: knobs.contingencyPct },
      total: { low: sl * (1 + f), expected: se * (1 + f), high: sh * (1 + f) },
    };
    totals = { subtotal, contingency: rolled.contingency, total: rolled.total };
    const st = se;
    const baseDrivers: Driver[] = new Array(lineOut.length);
    for (let i = 0; i < lineOut.length; i++) {
      const row = lineOut[i],
        le = row.lineExpected as number,
        share = st > 0 ? le / st : 0;
      row.share = le !== null && st > 0 ? share : null;
      baseDrivers[i] = { id: row.id, item: row.item, expected: le, share };
    }
    drivers = baseDrivers.sort((a, b) => b.expected - a.expected || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    operating = operatingFrom({ total: rolled.total }, kits, knobs);
    files = lazyFiles(lineOut, rolled, linesIn.length, operating!, knobs);
    if (knobs.buildCeilingUsd !== null && !liveBlocked) ceiling = { usd: knobs.buildCeilingUsd, expectedMargin: marginLess(rolled.total.expected, knobs.buildCeilingUsd), highMargin: marginLess(rolled.total.high, knobs.buildCeilingUsd) };
  }

  const unpricedFinding: Finding = {
    id: "shop-cost.unpriced-lines",
    name: "Unpriced lines",
    value: unpriced.length,
    limit: 0,
    unit: "lines",
    better: "less",
    ok: unpriced.length === 0,
    margin: unpriced.length === 0 ? 1 : 0,
    says: unpriced.length === 0 ? "Every line has a price." : plural(unpriced.length, "line") + (unpriced.length === 1 ? " has" : " have") + " no price: " + unpricedNames.map((l) => l.item + " (" + l.id + ")").join(", ") + ".",
    how: 'Count of lines whose low, expected and high are all null and whose source is "needs quote".',
    sums: [
      ["Lines", String(linesIn.length)],
      ["Unpriced", String(unpriced.length)],
    ],
    source: "06-cost-rollup §3, §4; NEED-024",
    limits: "A line with no price is never counted as zero; get a quote for each one.",
  };
  if (unpriced.length) unpricedFinding.fixes = unpricedNames.map((l) => ({ says: "Get a quote for " + l.item + " (" + l.id + ").", change: { quote: l.id }, margin: 0 }));

  const badNames = badRanges;
  const rangeFinding: Finding = {
    id: "shop-cost.line-range",
    name: "Line ranges in order",
    value: badIds.length,
    limit: 0,
    unit: "lines",
    better: "less",
    ok: badIds.length === 0,
    margin: badIds.length === 0 ? 1 : 0,
    says: badIds.length === 0 ? "Every line range is in order: low ≤ expected ≤ high." : plural(badIds.length, "line") + (badIds.length === 1 ? " has" : " have") + " a range out of order (low ≤ expected ≤ high): " + badNames.map((l) => l.item + " (" + l.id + ")").join(", ") + ".",
    how: "Count of priced lines where low > expected or expected > high.",
    sums: [
      ["Lines", String(linesIn.length)],
      ["Out of order", String(badIds.length)],
    ],
    source: "06-cost-rollup §3, §4",
    limits: "A negative or missing price stops the study before this check; malformed input throws.",
  };

  const makeCeiling = (metric: "expected" | "high"): Finding => {
    const id = "shop-cost.ceiling-" + metric;
    const name = metric === "expected" ? "Build cost, expected, against the ceiling" : "Build cost, high, against the ceiling";
    if (!complete || !rolled) {
      return unresolved(
        id,
        name,
        Number.NaN,
        "USD",
        "less",
        "Cannot compare with the ceiling: " + problem + ".",
        "Compare the build total with buildCeilingUsd only after every line has a price and every range is in order.",
        "NEED-024 cannot pass or fail until every line is priced and the scope closes (BL-03).",
        [["Lines with a problem", problem]],
        "06-cost-rollup §6; NEED-024",
      );
    }
    const val = metric === "expected" ? rolled.total.expected : rolled.total.high;
    if (knobs.buildCeilingUsd === null) {
      return unresolved(
        id,
        name,
        val,
        "USD",
        "less",
        "No ceiling is set, so this cannot pass or fail.",
        "Margin = ceiling ÷ build total (" + metric + ", including contingency). Expected and high are judged separately.",
        "No ceiling is set (BL-03 TBD), so NEED-024 cannot pass or fail.",
        [
          ["Build total, " + metric, usd(val)],
          ["Ceiling", "unset"],
        ],
        "06-cost-rollup §6; NEED-024; brief BL-03",
      );
    }
    if (liveBlocked) {
      return unresolved(
        id,
        name,
        val,
        "USD",
        "less",
        "Cannot compare with the ceiling: " + liveProblem + ".",
        "A live plan must price allow.iterations for failed builds and rework before its build total is compared with buildCeilingUsd.",
        "NEED-024 cannot pass or fail until the iteration allowance is priced; failed iterations and rework are outside contingency (BL-03).",
        [
          ["Build total, " + metric, usd(val)],
          ["Ceiling", usd(knobs.buildCeilingUsd)],
          ["allow.iterations", "missing"],
        ],
        "06-cost-rollup §4, §6; NEED-024",
      );
    }
    const C = knobs.buildCeilingUsd,
      m = marginLess(val, C),
      ok = m >= 1,
      label = metric === "expected" ? "Expected build total" : "High build total",
      gap = val - C;
    const says = ok ? label + " " + usd(val) + " fits the " + usd(C) + " ceiling (margin " + f3(m) + "×)." : label + " " + usd(val) + " is " + usd(gap) + " over the " + usd(C) + " ceiling (margin " + f3(m) + "×).";
    const f: Finding = {
      id,
      name,
      value: val,
      limit: C,
      unit: "USD",
      better: "less",
      ok,
      margin: m,
      says,
      how: "Margin = ceiling ÷ " + (metric === "expected" ? "expected" : "high") + " build total, including contingency. Expected and high are judged separately so a plan can pass on expected and fail on high.",
      sums: [
        [label, usd(val)],
        ["Ceiling", usd(C)],
        ["Margin", usd(C) + " ÷ " + usd(val) + " = " + f3(m) + "×"],
      ],
      source: "06-cost-rollup §6; NEED-024",
      limits: "The range adds lows to lows and highs to highs: a budget envelope, not a confidence interval.",
    };
    if (!ok) f.fixes = ceilingFixes(linesIn, knobs, rolled, metric, C);
    return f;
  };
  const ceilExpected = makeCeiling("expected"),
    ceilHigh = makeCeiling("high");

  const runName = "Cost of one " + numSay(knobs.runHours) + " h run";
  const runHow = "Electricity = diversified kW × run hours × tariff; consumables and tool wear per hour; maintenance reserve = expected build total × rate ÷ runs per year; plus stock for the kits made with scrap.";
  let runFinding: Finding, kitFinding: Finding;
  if (!operating || !rolled) {
    runFinding = unresolved("shop-cost.run-cost", runName, Number.NaN, "USD/run", "less", "Cannot work out the run cost: " + problem + ".", runHow, "No run cost is reported until every line is priced and in range.", undefined, "06-cost-rollup §6; NEED-002");
    kitFinding = unresolved("shop-cost.cost-per-kit", "Cost per kit", Number.NaN, "USD/kit", "less", "Cannot work out the cost per kit: " + problem + ".", runHow, "No cost per kit is reported until every line is priced and in range.", undefined, "06-cost-rollup §6; NEED-002");
  } else {
    const sums = operatingSums(operating, knobs, rolled.total.expected);
    if (knobs.runCostTargetUsd === null) {
      runFinding = unresolved(
        "shop-cost.run-cost",
        runName,
        operating.costPerRun,
        "USD/run",
        "less",
        "One run costs " + usd(operating.costPerRun) + ". No run cost target is set, so this cannot pass or fail.",
        runHow,
        "Set runCostTargetUsd to compare. Cost per run is consumption, not whole packs ordered; reusable leftovers are assumed.",
        sums,
        "06-cost-rollup §6; NEED-002",
      );
    } else {
      const lim = knobs.runCostTargetUsd,
        m = marginLess(operating.costPerRun, lim),
        ok = m >= 1,
        gap = operating.costPerRun - lim;
      runFinding = {
        id: "shop-cost.run-cost",
        name: runName,
        value: operating.costPerRun,
        limit: lim,
        unit: "USD/run",
        better: "less",
        ok,
        margin: m,
        says: ok ? "One run costs " + usd(operating.costPerRun) + ", within the " + usd(lim) + " target (margin " + f3(m) + "×)." : "One run costs " + usd(operating.costPerRun) + ", over the " + usd(lim) + " target by " + usd(gap) + " (margin " + f3(m) + "×).",
        how: runHow,
        sums,
        source: "06-cost-rollup §6; NEED-002",
        limits: "Excludes operator time, demand charges, capital recovery, hardware and bought-in product components.",
      };
    }
    if (knobs.kitCostTargetUsd === null) {
      kitFinding = unresolved(
        "shop-cost.cost-per-kit",
        "Cost per kit",
        operating.costPerKit,
        "USD/kit",
        "less",
        "Each kit costs " + usd(operating.costPerKit) + " on average. No cost per kit target is set, so this cannot pass or fail.",
        runHow,
        "Set kitCostTargetUsd to compare. Overhead is shared equally across the kits in the run: a convention, not a time allocation.",
        sums,
        "06-cost-rollup §6; NEED-002",
      );
    } else {
      const lim = knobs.kitCostTargetUsd,
        m = marginLess(operating.costPerKit, lim),
        ok = m >= 1,
        gap = operating.costPerKit - lim;
      kitFinding = {
        id: "shop-cost.cost-per-kit",
        name: "Cost per kit",
        value: operating.costPerKit,
        limit: lim,
        unit: "USD/kit",
        better: "less",
        ok,
        margin: m,
        says: ok ? "Each kit costs " + usd(operating.costPerKit) + " on average, within the " + usd(lim) + " target (margin " + f3(m) + "×)." : "Each kit costs " + usd(operating.costPerKit) + " on average, over the " + usd(lim) + " target by " + usd(gap) + " (margin " + f3(m) + "×).",
        how: runHow,
        sums,
        source: "06-cost-rollup §6; NEED-002",
        limits: "Average over the kits in the run; each kit type has its own stock cost plus an equal share of the fixed run cost.",
      };
    }
  }

  let quoteFinding: Finding;
  if (!rolled || rolled.subtotal.expected <= 0) {
    quoteFinding = unresolved(
      "shop-cost.quoted-share",
      "Backed by a quote or catalogue",
      Number.NaN,
      "%",
      "more",
      "Cannot work out the quoted share: " + (problem || "the expected subtotal is zero") + ".",
      "Share = expected spend on lines with confidence quote or catalogue and a real source ÷ expected subtotal.",
      "Advice only: a placeholder is always an estimate, even when its range is narrow.",
      undefined,
      "06-cost-rollup §6; NEED-024",
    );
  } else {
    const pct = (backed / rolled.subtotal.expected) * 100,
      m = pct / 100,
      hint = quoteHint(lineOut);
    quoteFinding = {
      id: "shop-cost.quoted-share",
      name: "Backed by a quote or catalogue",
      value: pct,
      limit: 100,
      unit: "%",
      better: "more",
      ok: m >= 1,
      margin: m,
      advice: true,
      says: pct >= 100 ? "All of the expected build subtotal is backed by a quote or catalogue entry." : f1(pct) + " % of the expected build subtotal is backed by a verified quote or catalogue entry." + (hint ? " Get quotes first for: " + hint + "." : ""),
      how: "Share = expected spend on lines with confidence quote or catalogue and a real source ÷ expected subtotal.",
      sums: [
        ["Expected subtotal", usd(rolled.subtotal.expected)],
        ["Backed by quote or catalogue", usd(backed)],
        ["Share", usd(backed) + " ÷ " + usd(rolled.subtotal.expected) + " = " + f1(pct) + " %"],
      ],
      source: "06-cost-rollup §6; NEED-024",
      limits: 'Advice only. Only matching, dated quote or catalogue entries count; a placeholder with source "needs quote" does not.',
    };
  }

  const findings = [ceilExpected, ceilHigh, unpricedFinding, rangeFinding, runFinding, kitFinding, quoteFinding];
  const rank = (f: Finding) => (f.advice ? 2 : f.ok ? 1 : 0);
  const marginRank = (f: Finding) => (Number.isFinite(f.margin) ? f.margin : Number.POSITIVE_INFINITY);
  findings.sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? ORDER.indexOf(a.id) - ORDER.indexOf(b.id) : marginRank(a) - marginRank(b) || ORDER.indexOf(a.id) - ORDER.indexOf(b.id)));

  return { findings, lines: lineOut, groups, totals, complete, unpriced, drivers, operating, ceiling, files };
}

/** Just the findings, in the same order as shopCost(plan).findings. */
export function costFindings(plan: ShopPlan, opts?: { prices?: PricedLine[] }): Finding[] {
  return shopCost(plan, opts).findings;
}

/** A copy of the plan with one fix change applied: costing knobs, or line fields such as "core.cobot.qty" or "core.pnp.remove". */
export function applyCostChange(plan: ShopPlan, change: Record<string, number | string | null>): ShopPlan {
  const rawCosting = (plan.costing && typeof plan.costing === "object" ? plan.costing : {}) as Record<string, unknown>;
  const knobChanges: Record<string, number | string | null> = {};
  const lineChanges: [string, string, number | string][] = [];
  for (const [key, v] of Object.entries(change)) {
    if (COST_KNOB_KEYS.has(key)) {
      knobChanges[key] = v;
      continue;
    }
    if (key === "quote") throw new Error("A quote needs amounts and a source; use recordQuote.");
    const dot = key.lastIndexOf(".");
    if (dot < 1) throw new Error("There is no costing knob or line field called " + key + ".");
    const field = key.slice(dot + 1),
      lineId = key.slice(0, dot);
    if (!["remove", "qty", "low", "expected", "high", "confidence", "source", "item", "unit", "group", "module"].includes(field)) throw new Error("There is no line field called " + field + ".");
    lineChanges.push([lineId, field, v as number | string]);
  }
  let next: ShopPlan = plan;
  if (lineChanges.length) {
    if (!Array.isArray(rawCosting.prices)) throw new Error("This plan has no price book in costing.prices to change.");
    let prices = (rawCosting.prices as PricedLine[]).map((l) => ({ ...l }));
    for (const [lineId, field, v] of lineChanges) {
      const at = prices.findIndex((l) => l.id === lineId);
      if (at < 0) throw new Error('There is no priced line called "' + lineId + '".');
      if (field === "remove") {
        prices.splice(at, 1);
        continue;
      }
      const target = prices[at] as unknown as Record<string, unknown>;
      if (field === "qty" || field === "low" || field === "expected" || field === "high") {
        const n = typeof v === "number" ? v : Number(v);
        if (!Number.isFinite(n)) throw new Error(lineId + "." + field + " must be a finite number; got " + String(v) + ".");
        if (field === "qty" && n <= 0) throw new Error(lineId + ".qty must be more than 0; got " + n + ".");
        if (field !== "qty" && n < 0) throw new Error(lineId + "." + field + " must be 0 or more; got " + n + ".");
        target[field] = n;
      } else target[field] = v;
    }
    next = { ...next, costing: { ...rawCosting, prices } };
  }
  if (Object.keys(knobChanges).length) next = setCostKnobs(next, knobChanges);
  const k = readCost(next);
  readKits(next, k.kitsPerRun);
  return next;
}

export type QuoteLine = { lineId: string; low: number; expected: number; high: number; source: string };

/** Records a supplier quote on the plan's stored price book: sets those lines to confidence quote, keeps the source link and returns a new plan. */
export function recordQuote(plan: ShopPlan, quotes: QuoteLine[]): ShopPlan {
  const rawCosting = (plan.costing && typeof plan.costing === "object" ? plan.costing : {}) as Record<string, unknown>;
  if (!Array.isArray(rawCosting.prices)) throw new Error("This plan has no price book in costing.prices to record a quote against.");
  if (!Array.isArray(quotes) || quotes.length === 0) throw new Error("Give at least one quoted line.");
  const prices = (rawCosting.prices as PricedLine[]).map((l) => ({ ...l }));
  const seen = new Set<string>();
  for (const q of quotes) {
    if (!q || typeof q !== "object") throw new Error("Each quote line needs a lineId, low, expected, high and source.");
    if (typeof q.lineId !== "string" || !q.lineId.trim()) throw new Error("A quote line needs a lineId.");
    if (seen.has(q.lineId)) throw new Error('Two quote lines for "' + q.lineId + '".');
    seen.add(q.lineId);
    const line = prices.find((l) => l.id === q.lineId);
    if (!line) throw new Error('There is no priced line called "' + q.lineId + '".');
    for (const [field, v] of [
      ["low", q.low],
      ["expected", q.expected],
      ["high", q.high],
    ] as const) {
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(q.lineId + ": " + field + " must be a finite price of 0 or more.");
    }
    if (!(q.low <= q.expected && q.expected <= q.high)) throw new Error(q.lineId + ": the quote range must be in order (low ≤ expected ≤ high).");
    if (typeof q.source !== "string" || !q.source.trim() || q.source.trim() === "needs quote") throw new Error(q.lineId + ': a quote needs a real source, not "needs quote".');
    line.low = q.low;
    line.expected = q.expected;
    line.high = q.high;
    line.confidence = "quote";
    line.source = q.source;
  }
  return { ...plan, costing: { ...rawCosting, prices } };
}
