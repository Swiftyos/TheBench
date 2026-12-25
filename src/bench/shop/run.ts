// Throughput and storage model for the container chopshop: stations, recipes, jobs, trays and route overrides.
// Design: hardware/container-chopshop/A/design/04-throughput-and-storage.md. The scheduler itself lives in lab/shop/run.ts.
import type { ShopPlan } from "./plan";

export const STATION_TYPES = ["router", "mill", "printer", "oven", "harness", "assembly", "inspect", "test"] as const;
export type StationType = (typeof STATION_TYPES)[number];
export type ChangeoverSwap = "parallel" | "serial";

/** One operation in a recipe or a job. copy is 1-based; leaving it out lets the scheduler pick a free copy. */
export type RunOp = { station: StationType; minutes: number; name?: string; copy?: number };
export type RunJob = {
  id: string;
  product: string;
  family: string;
  trayKg: number;
  ops: RunOp[];
  /** Seconds after the start of the shift at which the tray may first move. */
  releaseSec?: number;
  /** Seconds after the family's campaign starts at which the tray may first move. */
  releaseAfterCampaignSec?: number;
};
export type RunRoute = {
  from: string;
  to: string;
  sec?: number;
  /** Aliases accepted from layout transfers and test fixtures. */
  time?: number;
  seconds?: number;
  time_s?: number;
  reachable?: boolean;
  reach?: boolean;
  clear?: boolean;
  clear_m?: number;
  blocked?: boolean;
};
export type RunConfig = {
  runHours: number;
  transferSec: number;
  trays: number;
  storageBays: number;
  traysPerBay: number;
  buffer: number;
  armKg: number;
  changeoverSwap: ChangeoverSwap;
  changeoverScale: number;
  copy: Record<StationType, number>;
  changeoverMin: Record<StationType, number>;
  jobs: RunJob[];
  routes?: RunRoute[];
  integrated: boolean;
  /** True when jobs came from jobs: [...] rather than the product counts. */
  explicitJobs: boolean;
  jobCount: Record<string, number>;
  jobTrayKg: Record<number, number>;
  releaseGapSec: Record<string, number>;
  ops: Record<string, RunOp[]>;
};

export type OpInput = RunOp | [StationType, number, string?] | [StationType, number, number?];
export type RunOverrides = {
  jobs?: RunJob[];
  runHours?: number;
  transferSec?: number;
  trays?: number;
  storageBays?: number;
  traysPerBay?: number;
  buffer?: number;
  armKg?: number;
  changeoverSwap?: ChangeoverSwap;
  changeoverScale?: number;
  copy?: Partial<Record<StationType, number>>;
  changeoverMin?: Partial<Record<StationType, number>>;
  jobCount?: Record<string, number>;
  ops?: Record<string, OpInput[]>;
  jobTrayKg?: Record<number, number>;
  releaseGapSec?: Record<string, number>;
  routes?: RunRoute[];
  integrated?: boolean;
};
/** runShop also accepts a bare override object when no shop plan is involved. */
export type RunInput = RunOverrides & { plan?: ShopPlan };

export type ProductId = "humanoid" | "drone" | "furniture";
export const PRODUCT_ORDER: ProductId[] = ["humanoid", "drone", "furniture"];

/** Default station copies and changeover minutes from doc 04 section 4.2. */
export const DEFAULT_COPIES: Record<StationType, number> = { router: 1, mill: 1, printer: 2, oven: 1, harness: 1, assembly: 2, inspect: 1, test: 1 };
export const DEFAULT_CHANGEOVER_MIN: Record<StationType, number> = { router: 20, mill: 45, printer: 15, oven: 30, harness: 15, assembly: 20, inspect: 10, test: 10 };
export const DEFAULT_TRAY_KG: Record<ProductId, number> = { humanoid: 9, drone: 5, furniture: 8 };
export const DEFAULT_JOB_COUNT: Record<ProductId, number> = { humanoid: 1, drone: 5, furniture: 1 };
export const DEFAULT_RELEASE_GAP_SEC: Record<string, number> = { humanoid: 0, drone: 1420, furniture: 0 };
export const DEMO_MIX: Record<ProductId, number> = { humanoid: 1, drone: 1, furniture: 1 };
export const TARGET_MIX: Record<ProductId, number> = { humanoid: 1, drone: 5, furniture: 1 };
export const T6_DRONE_RELEASE_GAP_SEC = 1420;

const repeat = (times: number, station: StationType, minutes: number, name: string): RunOp[] => Array.from({ length: times }, (_, i) => ({ station, minutes, name: `${name} ${i + 1}` }));

/** Default operation lists from doc 04 section 4.4 and the T6 note. */
export const DEFAULT_OPS: Record<ProductId, RunOp[]> = {
  humanoid: [
    ...repeat(4, "printer", 9, "Print shell panel"),
    ...repeat(8, "mill", 5, "Mill joint frame"),
    { station: "oven", minutes: 12, name: "Cure printed parts" },
    { station: "harness", minutes: 6, name: "Cut and crimp harness" },
    { station: "harness", minutes: 5, name: "Sleeve and label harness" },
    { station: "harness", minutes: 4, name: "Route harness" },
    ...repeat(5, "assembly", 7, "Assemble joint module"),
    { station: "inspect", minutes: 3, name: "Check joint module 1" },
    { station: "inspect", minutes: 3, name: "Check joint module 2" },
    { station: "inspect", minutes: 4, name: "Check torso frame" },
    { station: "test", minutes: 8, name: "Joint test 1" },
    { station: "test", minutes: 8, name: "Joint test 2" },
  ],
  drone: [
    { station: "router", minutes: 10, name: "Cut frame plate" },
    { station: "oven", minutes: 12, name: "Cure frame plate" },
    { station: "printer", minutes: 12, name: "Print 4 motor mounts" },
    { station: "mill", minutes: 7, name: "Mill arm clamps" },
    { station: "harness", minutes: 8, name: "Cut and crimp harness" },
    { station: "mill", minutes: 7, name: "Mill landing bosses" },
    { station: "harness", minutes: 6, name: "Sleeve and label harness" },
    { station: "assembly", minutes: 10, name: "Assemble frame" },
    { station: "assembly", minutes: 8, name: "Fit motors and harness" },
    { station: "inspect", minutes: 4, name: "Vision inspect frame" },
    { station: "test", minutes: 8, name: "Bench thrust test" },
  ],
  furniture: [
    { station: "router", minutes: 6, name: "Cut panel 1" },
    { station: "router", minutes: 6, name: "Cut panel 2" },
    { station: "router", minutes: 4, name: "Drill panel 3" },
    { station: "router", minutes: 4, name: "Drill panel 4" },
    { station: "router", minutes: 4, name: "Cut cleat 5" },
    { station: "router", minutes: 4, name: "Cut cleat 6" },
    { station: "router", minutes: 4, name: "Cut cleat 7" },
    { station: "router", minutes: 3, name: "Mortise rail 8" },
    { station: "router", minutes: 3, name: "Mortise rail 9" },
    { station: "router", minutes: 5, name: "Cut shelf 10" },
    { station: "printer", minutes: 10, name: "Print corner blocks" },
    { station: "assembly", minutes: 8, name: "Assemble carcass" },
    { station: "assembly", minutes: 6, name: "Fit shelf and blocks" },
    { station: "inspect", minutes: 5, name: "Inspect furniture frame" },
  ],
};

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown, fallback: number): number => (typeof x === "number" && Number.isFinite(x) ? x : fallback);
const str = (x: unknown): string | undefined => (typeof x === "string" && x.length ? x : undefined);

/** Reads a value stored as key, shop.key or under a shop: {} sub-object. */
function val(raw: Record<string, unknown>, key: string): unknown {
  if (key in raw) return raw[key];
  if ("shop." + key in raw) return raw["shop." + key];
  if (isObject(raw.shop) && key in raw.shop) return raw.shop[key];
  return undefined;
}
/** Reads a dotted setting from nested objects or flat dotted keys. */
function dotted(raw: Record<string, unknown>, space: string, key: string): unknown {
  const nested = raw[space];
  if (isObject(nested) && key in nested) return nested[key];
  const shopNested = isObject(raw.shop) ? raw.shop[space] : undefined;
  if (isObject(shopNested) && key in shopNested) return shopNested[key];
  for (const k of [`${space}.${key}`, `shop.${space}.${key}`]) if (k in raw) return raw[k];
  if (isObject(raw.shop) && `${space}.${key}` in raw.shop) return raw.shop[`${space}.${key}`];
  return undefined;
}

const parseOps = (list: unknown): RunOp[] | undefined => {
  if (!Array.isArray(list)) return undefined;
  const out: RunOp[] = [];
  for (const item of list) {
    if (Array.isArray(item)) {
      const [station, minutes, third] = item;
      const op: RunOp = { station: String(station) as StationType, minutes: Number(minutes) };
      if (typeof third === "string") op.name = third;
      else if (typeof third === "number") op.copy = third;
      out.push(op);
    } else if (isObject(item)) {
      const op: RunOp = { station: String(item.station) as StationType, minutes: Number(item.minutes) };
      if (typeof item.name === "string") op.name = item.name;
      if (typeof item.copy === "number") op.copy = item.copy;
      out.push(op);
    }
  }
  return out;
};

const parseRoute = (r: unknown): RunRoute | null => {
  if (!isObject(r) || typeof r.from !== "string" || typeof r.to !== "string") return null;
  const route: RunRoute = { from: r.from, to: r.to };
  for (const k of ["sec", "time", "seconds", "time_s", "clear_m"] as const) if (typeof r[k] === "number") route[k] = r[k] as number;
  for (const k of ["reachable", "reach", "clear", "blocked"] as const) if (typeof r[k] === "boolean") route[k] = r[k] as boolean;
  return route;
};

const isPlan = (x: unknown): x is ShopPlan => isObject(x) && Array.isArray(x.modules);

/** Resolve the run slice of a shop plan (or a bare input object) with any per-call overrides. */
export function readRun(input: ShopPlan | RunInput, args?: RunOverrides): RunConfig {
  const plan = isPlan(input) ? input : isObject(input) && isPlan(input.plan) ? input.plan : undefined;
  const bare: RunOverrides = isPlan(input) ? {} : (input as RunOverrides);
  const raw: Record<string, unknown> = plan && isObject(plan.run) ? plan.run : {};
  const given: RunOverrides = { ...bare, ...(args ?? {}) };

  const pickNum = (key: keyof typeof DEFAULTS, fallback: number) => {
    const fromArgs = (given as Record<string, unknown>)[key];
    if (typeof fromArgs === "number" && Number.isFinite(fromArgs)) return fromArgs;
    const v = val(raw, key as string);
    if (typeof v === "number" && Number.isFinite(v)) return v;
    return fallback;
  };
  const pickStr = (key: string, fallback: string) => {
    const fromArgs = (given as Record<string, unknown>)[key];
    if (typeof fromArgs === "string") return fromArgs;
    return str(val(raw, key)) ?? fallback;
  };

  const copy = { ...DEFAULT_COPIES };
  for (const type of STATION_TYPES) {
    const v = dotted(raw, "copy", type);
    if (typeof v === "number" && Number.isFinite(v)) copy[type] = v;
    const a = given.copy?.[type];
    if (typeof a === "number" && Number.isFinite(a)) copy[type] = a;
  }

  const changeoverMin = { ...DEFAULT_CHANGEOVER_MIN };
  for (const type of STATION_TYPES) {
    const v = dotted(raw, "changeoverMin", type);
    if (typeof v === "number" && Number.isFinite(v)) changeoverMin[type] = v;
    const a = given.changeoverMin?.[type];
    if (typeof a === "number" && Number.isFinite(a)) changeoverMin[type] = a;
  }

  const jobCount: Record<string, number> = { ...DEFAULT_JOB_COUNT };
  for (const product of PRODUCT_ORDER) {
    const v = dotted(raw, "jobCount", product);
    if (typeof v === "number" && Number.isFinite(v)) jobCount[product] = v;
    const a = given.jobCount?.[product];
    if (typeof a === "number" && Number.isFinite(a)) jobCount[product] = a;
  }
  if (given.jobCount) for (const [product, count] of Object.entries(given.jobCount)) if (Number.isFinite(count)) jobCount[product] = count;

  const releaseGapSec: Record<string, number> = { ...DEFAULT_RELEASE_GAP_SEC };
  for (const product of PRODUCT_ORDER) {
    const v = dotted(raw, "releaseGapSec", product);
    if (typeof v === "number" && Number.isFinite(v)) releaseGapSec[product] = v;
    const a = given.releaseGapSec?.[product];
    if (typeof a === "number" && Number.isFinite(a)) releaseGapSec[product] = a;
  }

  const ops: Record<string, RunOp[]> = {};
  for (const product of PRODUCT_ORDER) ops[product] = (DEFAULT_OPS[product] ?? []).map((o) => ({ ...o }));
  for (const product of PRODUCT_ORDER) {
    const rawOps = dotted(raw, "ops", product);
    const parsed = parseOps(rawOps);
    if (parsed && parsed.length) ops[product] = parsed;
    const argOps = given.ops?.[product];
    if (argOps) {
      const p = parseOps(argOps);
      if (p && p.length) ops[product] = p;
    }
  }

  const jobTrayKg: Record<number, number> = {};
  const rawJob = raw.job;
  if (Array.isArray(rawJob))
    rawJob.forEach((x, i) => {
      if (isObject(x) && typeof x.trayKg === "number") jobTrayKg[i] = x.trayKg;
    });
  else if (isObject(rawJob))
    for (const [k, x] of Object.entries(rawJob)) {
      const i = Number(k);
      if (Number.isInteger(i) && isObject(x) && typeof x.trayKg === "number") jobTrayKg[i] = x.trayKg;
    }
  for (let i = 0; i < 200; i++) {
    const v = dotted(raw, "job." + i, "trayKg");
    if (typeof v === "number" && Number.isFinite(v)) jobTrayKg[i] = v;
  }
  const rawTrayMap = val(raw, "jobTrayKg");
  if (isObject(rawTrayMap)) for (const [k, x] of Object.entries(rawTrayMap)) if (typeof x === "number") jobTrayKg[Number(k)] = x;
  if (given.jobTrayKg) for (const [k, v] of Object.entries(given.jobTrayKg)) if (Number.isFinite(v)) jobTrayKg[Number(k)] = v;

  const routesIn = given.routes ?? (Array.isArray(val(raw, "routes")) ? (val(raw, "routes") as unknown[]) : undefined);
  let routes: RunRoute[] | undefined;
  if (routesIn) routes = routesIn.map(parseRoute).filter((r): r is RunRoute => !!r);
  const integratedIn = given.integrated ?? val(raw, "integrated");
  const integrated = typeof integratedIn === "boolean" ? integratedIn : routesIn !== undefined;

  const explicitJobsRaw = given.jobs ?? (Array.isArray(val(raw, "jobs")) ? (val(raw, "jobs") as RunJob[]) : undefined);
  const explicitJobs = explicitJobsRaw !== undefined;
  let jobs: RunJob[];
  if (explicitJobsRaw) {
    jobs = explicitJobsRaw.map((j, i) => ({
      id: str(j.id) ?? `job-${i + 1}`,
      product: str(j.product) ?? `product-${i + 1}`,
      family: str(j.family) ?? str(j.product) ?? `family-${i + 1}`,
      trayKg: num(j.trayKg, 5),
      ops: parseOps(j.ops) ?? [],
      ...(typeof j.releaseSec === "number" ? { releaseSec: j.releaseSec } : {}),
      ...(typeof j.releaseAfterCampaignSec === "number" ? { releaseAfterCampaignSec: j.releaseAfterCampaignSec } : {}),
    }));
  } else {
    jobs = [];
    let index = 0;
    const products: string[] = [...PRODUCT_ORDER];
    for (const product of Object.keys(jobCount)) if (!products.includes(product)) products.push(product);
    for (const product of products) {
      const count = Math.max(0, Math.floor(jobCount[product] ?? 0));
      const productOps = ops[product] ?? DEFAULT_OPS[product as ProductId]?.map((o) => ({ ...o })) ?? [];
      for (let k = 0; k < count; k++) {
        const trayKg = jobTrayKg[index] ?? DEFAULT_TRAY_KG[product as ProductId] ?? 5;
        const gap = releaseGapSec[product] ?? 0;
        jobs.push({
          id: `${product}-${k + 1}`,
          product,
          family: product,
          trayKg,
          ops: productOps.map((o) => ({ ...o })),
          releaseAfterCampaignSec: k * gap,
        });
        index++;
      }
    }
  }

  return {
    runHours: pickNum("runHours", DEFAULTS.runHours),
    transferSec: pickNum("transferSec", DEFAULTS.transferSec),
    trays: pickNum("trays", DEFAULTS.trays),
    storageBays: pickNum("storageBays", DEFAULTS.storageBays),
    traysPerBay: pickNum("traysPerBay", DEFAULTS.traysPerBay),
    buffer: pickNum("buffer", DEFAULTS.buffer),
    armKg: pickNum("armKg", DEFAULTS.armKg),
    changeoverSwap: pickStr("changeoverSwap", DEFAULTS.changeoverSwap) === "serial" ? "serial" : "parallel",
    changeoverScale: pickNum("changeoverScale", DEFAULTS.changeoverScale),
    copy,
    changeoverMin,
    jobs,
    ...(routes ? { routes } : {}),
    integrated,
    explicitJobs,
    jobCount,
    jobTrayKg,
    releaseGapSec,
    ops,
  };
}

const DEFAULTS = {
  runHours: 8,
  transferSec: 20,
  trays: 40,
  storageBays: 41,
  traysPerBay: 1,
  buffer: 2,
  armKg: 12,
  changeoverSwap: "parallel" as ChangeoverSwap,
  changeoverScale: 1,
};

/** The T6 fixture jobs: humanoid, five drones spaced 1,420 s apart, then furniture, all pinned to copy 1. */
export function t6Jobs(pinCopy = true, droneCount = 5): RunJob[] {
  const pin = (ops: RunOp[]): RunOp[] => ops.map((o) => ({ ...o, ...(pinCopy ? { copy: 1 } : {}) }));
  return [
    { id: "humanoid-1", product: "humanoid", family: "humanoid", trayKg: 9, ops: pin(DEFAULT_OPS.humanoid), releaseAfterCampaignSec: 0 },
    ...Array.from(
      { length: Math.max(0, Math.floor(droneCount)) },
      (_, i): RunJob => ({
        id: `drone-${i + 1}`,
        product: "drone",
        family: "drone",
        trayKg: 5,
        ops: pin(DEFAULT_OPS.drone),
        releaseAfterCampaignSec: i * T6_DRONE_RELEASE_GAP_SEC,
      }),
    ),
    { id: "furniture-1", product: "furniture", family: "furniture", trayKg: 8, ops: pin(DEFAULT_OPS.furniture), releaseAfterCampaignSec: 0 },
  ];
}

/** One short job list used by tests: n jobs, one 1-minute router operation each. */
export function routerOnlyJobs(n: number, product = "drone"): RunJob[] {
  return Array.from(
    { length: n },
    (_, i): RunJob => ({
      id: `${product}-${i + 1}`,
      product,
      family: product,
      trayKg: 5,
      ops: [{ station: "router", minutes: 1, name: "Router pass" }],
    }),
  );
}

/** Apply a knob change to the plan's run slice, keeping everything else on the plan. */
export function applyRunChange(plan: ShopPlan, change: Record<string, number | string>): ShopPlan {
  const next: Record<string, unknown> = isObject(plan.run) ? { ...plan.run } : {};
  const cloneNested = (space: string) => {
    if (isObject(next[space])) next[space] = { ...(next[space] as Record<string, unknown>) };
  };
  for (const [rawKey, value] of Object.entries(change)) {
    const key = rawKey.startsWith("shop.") ? rawKey.slice(5) : rawKey;
    if (key.startsWith("copy.")) {
      cloneNested("copy");
      if (!isObject(next.copy)) next.copy = {};
      (next.copy as Record<string, unknown>)[key.slice(5)] = value;
    } else if (key.startsWith("changeoverMin.")) {
      cloneNested("changeoverMin");
      if (!isObject(next.changeoverMin)) next.changeoverMin = {};
      (next.changeoverMin as Record<string, unknown>)[key.slice(14)] = value;
    } else if (key.startsWith("jobCount.")) {
      cloneNested("jobCount");
      if (!isObject(next.jobCount)) next.jobCount = {};
      (next.jobCount as Record<string, unknown>)[key.slice(9)] = value;
    } else if (/^job\.\d+\.trayKg$/.test(key)) {
      const i = Number(key.split(".")[1]);
      if (!Array.isArray(next.job)) next.job = [];
      const arr = next.job as unknown[];
      while (arr.length <= i) arr.push({});
      arr[i] = { ...(isObject(arr[i]) ? (arr[i] as Record<string, unknown>) : {}), trayKg: value };
    } else {
      next[key] = value;
    }
  }
  return { ...plan, run: next };
}

/** A minimal plan carrying just a run slice, for standalone scheduler fixtures. */
export function runPlan(run: Record<string, unknown> = {}): ShopPlan {
  return { name: "Run fixture", ask: "Test a shop schedule", modules: [], utilities: {}, run };
}
