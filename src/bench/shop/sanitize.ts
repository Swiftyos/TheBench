// Keeping a workshop plan safe when it is read back from this browser or a file.
import { DEFAULTS, readLayout } from "./layout";
import { isShop, type PowerModule, type ShopPlan } from "./plan";
import { sanitizeSite } from "./site";

const MOST = 400_000;
const BAD = new Set(["__proto__", "constructor", "prototype"]);

/** A saved workshop plan made safe, or null when it isn't one. Studies' own slices are kept as they are. */
export function sanitizeShop(raw: unknown): ShopPlan | null {
  if (!isShop(raw)) return null;
  let copy: unknown;
  try {
    copy = JSON.parse(JSON.stringify(raw, (k, v) => (BAD.has(k) ? undefined : v)));
  } catch {
    return null;
  }
  if (!isShop(copy)) return null;
  if (JSON.stringify(copy).length > MOST) return null;
  const plan = copy as ShopPlan;
  plan.name = (typeof plan.name === "string" ? plan.name.replace(/\s+/g, " ").trim().slice(0, 80) : "") || "Workshop";
  plan.ask = typeof plan.ask === "string" ? plan.ask.slice(0, 500) : "";
  plan.modules = plan.modules.filter((m): m is PowerModule => !!m && typeof m === "object" && typeof (m as PowerModule).id === "string" && typeof (m as PowerModule).name === "string");
  if (plan.utilities === null || typeof plan.utilities !== "object") plan.utilities = {};
  let room: { innerL: number; innerW: number } = { innerL: DEFAULTS.innerL, innerW: DEFAULTS.innerW };
  try {
    const L = readLayout(plan);
    room = { innerL: L.innerL, innerW: L.innerW };
  } catch {
    delete plan.layout; // a bad knob is dropped back to the defaults
  }
  if (plan.site !== undefined) {
    const site = sanitizeSite(plan.site, room);
    if (site) plan.site = site;
    else delete plan.site;
  }
  return plan;
}

/** The same workshop plan, by its saved settings. */
export function sameShop(a: ShopPlan, b: ShopPlan): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
export function encodeShop(plan: ShopPlan): string {
  return JSON.stringify(plan);
}
export function decodeShop(text: string): ShopPlan | null {
  try {
    return sanitizeShop(JSON.parse(text));
  } catch {
    return null;
  }
}
