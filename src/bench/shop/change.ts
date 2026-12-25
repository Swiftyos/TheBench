// Apply a study's suggested change to a shop plan. Each study knows its own slice and rejects keys it does not own.
import type { ShopPlan } from "./plan";
import { DEFAULTS, setKnobs } from "./layout";
import { MODULE_TYPES } from "./safety-plan";
import { readRoom, readSupply, replaceSite, setRoom, setSupply, SUPPLY_TYPES, type Supply } from "./site";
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

const MODULE_DEFAULTS = { group: "asm", connectedKw: 0.1, diversifiedKw: 0.05, phase: "L1", starter: "none", cableMm2: 1.5, lengthM: 6, estop: true, isolator: true, meter: true };

/** Site, room, supply and machine-block edits for conceptual shop design. Modules given are added, or patched when the id already exists; remove_modules drops ids. Throws a plain sentence if anything is not valid. */
export function applyShopEdits(plan: ShopPlan, edits: { room?: unknown; supply?: unknown; doors?: unknown; windows?: unknown; sockets?: unknown; modules?: unknown; remove_modules?: unknown }): ShopPlan {
  let next = plan;
  if (edits.room !== undefined) {
    const r = edits.room as Record<string, unknown> | null;
    if (!r || typeof r !== "object" || Array.isArray(r)) throw new Error("room must be an object with length, width and height in metres.");
    const now = readRoom(next);
    const pick = (v: unknown, was: number, says: string) => {
      if (v === undefined) return was;
      if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) throw new Error(`${says} must be a number of metres above 0; got ${JSON.stringify(v)}.`);
      return v;
    };
    next = setRoom(next, { length: pick(r.length, now.length, "The room length"), width: pick(r.width, now.width, "The room width"), height: pick(r.height, now.height, "The room height") });
  }
  if (edits.supply !== undefined) {
    const s = edits.supply as Record<string, unknown> | null;
    if (!s || typeof s !== "object" || Array.isArray(s)) throw new Error(`supply must be an object with type ("${SUPPLY_TYPES.map((x) => x.id).join('", "')}") and optionally volts and amps.`);
    const now = readSupply(next);
    const type = s.type === undefined ? now.type : (String(s.type) as Supply["type"]);
    if (!SUPPLY_TYPES.some((x) => x.id === type)) throw new Error(`supply.type can be one of: ${SUPPLY_TYPES.map((x) => x.id).join(", ")}.`);
    const volts = s.volts === undefined ? now.volts : s.volts;
    if (typeof volts !== "number" || !Number.isFinite(volts) || volts <= 0) throw new Error("supply.volts must be a number above 0.");
    const amps = s.amps === undefined ? now.amps : s.amps;
    if (typeof amps !== "number" || !Number.isFinite(amps) || amps <= 0) throw new Error("supply.amps must be a number above 0.");
    next = setSupply(next, { type, volts, amps });
  }
  if (edits.doors !== undefined || edits.windows !== undefined || edits.sockets !== undefined) next = replaceSite(next, { doors: edits.doors, windows: edits.windows, sockets: edits.sockets });
  if (edits.remove_modules !== undefined) {
    if (!Array.isArray(edits.remove_modules)) throw new Error("remove_modules must be a list of module ids.");
    const ids = edits.remove_modules.map((x) => String(x));
    for (const id of ids) if (!next.modules.some((m) => m.id === id)) throw new Error(`There is no module called "${id}".`);
    next = { ...next, modules: next.modules.filter((m) => !ids.includes(m.id)) };
  }
  if (edits.modules !== undefined) {
    if (!Array.isArray(edits.modules)) throw new Error("modules must be a list of machine blocks.");
    let mods = [...next.modules];
    for (const raw of edits.modules) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Each module must be an object with at least an id and its size: w, d, h (metres) and kg.");
      const input = raw as Record<string, unknown>;
      const id = typeof input.id === "string" ? input.id.trim() : "";
      if (!id) throw new Error('Each module needs an id, such as "press".');
      const at = mods.findIndex((m) => m.id === id);
      const base: Record<string, unknown> = at >= 0 ? { ...mods[at] } : { id, name: id, type: undefined, bay: undefined, ...MODULE_DEFAULTS };
      for (const [k, v] of Object.entries(input)) if (k !== "id" && v !== undefined) base[k] = v;
      for (const k of ["w", "d", "h", "kg"]) {
        const v = base[k];
        if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) throw new Error(`module ${id}: ${k} must be a positive number (${k === "kg" ? "kilograms" : "metres"}) so it can be blocked in.`);
      }
      for (const k of ["connectedKw", "diversifiedKw"]) {
        const v = base[k];
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(`module ${id}: ${k} must be a number of kW, 0 or more.`);
      }
      if (typeof base.cableMm2 !== "number" || !Number.isFinite(base.cableMm2) || base.cableMm2 <= 0) throw new Error(`module ${id}: cableMm2 must be a number above 0.`);
      if (typeof base.lengthM !== "number" || !Number.isFinite(base.lengthM) || base.lengthM < 0) throw new Error(`module ${id}: lengthM must be a number of metres, 0 or more.`);
      if (base.type !== undefined) {
        if (typeof base.type !== "string" || !(MODULE_TYPES as readonly string[]).includes(base.type)) throw new Error(`module ${id}: type must be one of: ${MODULE_TYPES.join(", ")}.`);
      } else if (at < 0) {
        throw new Error(`module ${id}: type is needed so the safety study knows what equipment it is. Use one of: ${MODULE_TYPES.join(", ")}.`);
      }
      if (base.bay !== undefined) {
        const bs = typeof base.bay === "string" ? [base.bay] : Array.isArray(base.bay) ? base.bay : null;
        if (!bs || bs.some((b) => typeof b !== "string")) throw new Error(`module ${id}: bay must be a bay id such as "AL04", or a list of bay ids.`);
      }
      if (base.pieces !== undefined && (!Array.isArray(base.pieces) || base.pieces.some((v) => typeof v !== "number" || !Number.isFinite(v) || v < 0))) throw new Error(`module ${id}: pieces must be a list of piece masses in kg.`);
      if (at >= 0) mods = mods.map((m, i) => (i === at ? ({ ...m, ...base } as typeof m) : m));
      else mods.push(base as (typeof mods)[number]);
    }
    next = { ...next, modules: mods };
  }
  return next;
}
