// Apply a study's suggested change to a shop plan. Each study knows its own slice and rejects keys it does not own.
import type { ShopPlan } from "./plan";
import { DEFAULTS, setKnobs } from "./layout";
import { applyPowerChange } from "../lab/shop/power";
import { applyAirChange } from "../lab/shop/air";
import { applyRunChange } from "./run";
import { applySafetyChange } from "../lab/shop/safety";
import { applyCostChange } from "../lab/shop/cost";

type Change = Record<string, number | string | boolean | null>;

function applyLayout(plan: ShopPlan, change: Change): ShopPlan {
  let next = plan;
  const pads = new Map<string, Record<string, unknown>>();
  for (const [k, v] of Object.entries(change)) {
    const dot = k.indexOf(".");
    if (dot > 0) {
      const id = k.slice(0, dot),
        field = k.slice(dot + 1);
      const m = next.modules.find((x) => x.id === id);
      if (!m) throw new Error("unknown module " + id);
      pads.set(id, { ...(pads.get(id) ?? {}), [field]: v });
    } else next = setKnobs(next, { [k]: v as number | string });
  }
  if (pads.size) next = { ...next, modules: next.modules.map((m) => (pads.has(m.id) ? { ...m, ...pads.get(m.id) } : m)) };
  return next;
}

/** Apply one change object from a Finding's fixes list, whichever study made it. Throws when no study accepts the keys. */
const POWER_UTIL = new Set(["service_amps", "service_volts", "pf", "panel_ways", "connected_target_kw", "connected_max_kw", "door_items", "control_loads", "safety_loads", "ampacity_a"]);
const POWER_MOD_FIELDS = new Set(["connected_kw", "diversified_kw", "cable_mm2", "length_m", "breaker_a", "phase", "starter", "estop", "isolator", "meter", "name", "group", "bay", "connectedKw", "diversifiedKw", "cableMm2", "lengthM", "breakerA"]);
const RUN_FIELDS = new Set(["runHours", "transferSec", "trays", "storageBays", "traysPerBay", "buffer", "armKg", "changeoverSwap", "changeoverScale", "copy", "changeoverMin", "jobs", "routes", "integrated", "explicitJobs", "jobCount", "jobTrayKg", "releaseGapSec", "ops", "job"]);

function ownsLayout(plan: ShopPlan, change: Change): boolean {
  return Object.keys(change).every((k) => {
    const dot = k.indexOf(".");
    if (dot > 0) return plan.modules.some((x) => x.id === k.slice(0, dot)) && k.length > dot + 1;
    return Object.hasOwn(DEFAULTS, k);
  });
}
function ownsPower(plan: ShopPlan, change: Change): boolean {
  return Object.keys(change).every((k) => {
    const dot = k.indexOf(".");
    if (dot > 0) return plan.modules.some((x) => x.id === k.slice(0, dot)) && POWER_MOD_FIELDS.has(k.slice(dot + 1));
    return POWER_UTIL.has(k);
  });
}
function ownsRun(change: Change): boolean {
  return Object.keys(change).every((raw) => {
    const k = raw.startsWith("shop.") ? raw.slice(5) : raw;
    return RUN_FIELDS.has(k) || /^(copy|changeoverMin|jobCount|releaseGapSec)\.[\w-]+$/.test(k) || /^job\.\d+\.trayKg$/.test(k) || /^job\.\d+\./.test(k);
  });
}

export function applyShopChange(plan: ShopPlan, change: Change): ShopPlan {
  if (!Object.keys(change).length) throw new Error("There is no change to apply.");
  const before = JSON.stringify(plan);
  const call = (f: (p: ShopPlan, secret: never) => ShopPlan) => (p: ShopPlan, ch: Change) => f(p, ch as never);
  const fns: [(p: ShopPlan, c: Change) => ShopPlan, boolean][] = [
    [call(applyLayout), ownsLayout(plan, change)],
    [call(applyPowerChange), ownsPower(plan, change)],
    [call(applyAirChange), true],
    [call(applyRunChange), ownsRun(change)],
    [call(applySafetyChange), true],
    [call(applyCostChange), true],
  ];
  let last: unknown = null;
  for (const [fn, owns] of fns) {
    if (!owns) continue;
    try {
      const next = fn(plan, change);
      if (JSON.stringify(next) !== before) return next;
    } catch (err) {
      last = err;
    }
  }
  throw new Error(last instanceof Error ? last.message : "No shop study accepted this change.");
}
