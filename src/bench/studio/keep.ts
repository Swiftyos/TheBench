// Saving, sharing and opening plans. Nothing that comes in from a link or a file is trusted: every field is checked and unknown ones are dropped.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { EXTRAS, SORTS, type Extra, type Sort, type SortId } from "../machine/blocks/interview";
import type { Value } from "../machine/family";
import { COLORS } from "../spec";
import { CHIPS, settle as settleChip } from "../chip";
import type { ChipPlan } from "./chips";
import { cleanGrown, grownIn, withGrown } from "./grown";
import { knobs, known, type Entry, type Goal, type Must, type Plan } from "./plan";

const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most) : ""), hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or), list = (v: unknown, most: number): any[] => (Array.isArray(v) ? v.slice(0, most) : []);
const WHO = ["you", "model", "bench"];
export function sanitizePlan(raw: unknown): Plan | null {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || r.v !== 1 || !Object.hasOwn(SORTS, String(r.sort))) return null; const sort = r.sort as SortId, S = SORTS[sort] as Sort, way = text(r.way, 40) || Object.keys(S.ways)[0];
  const extras = [...new Set(list(r.extras, 40).filter((x): x is Extra => typeof x === "string" && Object.hasOwn(EXTRAS, x) && S.extras.includes(x as Extra)))], num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const musts = list(r.brief?.musts, 20).filter((m) => m && num(m.value) && [">=", "<=", "~"].includes(m.op)).map((m): Must => ({ id: text(m.id, 40), label: text(m.label, 60), op: m.op, value: m.value, unit: text(m.unit, 24), words: text(m.words, 60), ...(m.size === true ? { size: true as const } : {}) })), goals = list(r.brief?.goals, 6).filter((g) => g && ["less", "more"].includes(g.better)).map((g): Goal => ({ id: text(g.id, 40), label: text(g.label, 60), better: g.better, because: text(g.because, 160) }));
  const plan: Plan = { v: 1, ask: text(r.ask, 1000), name: text(r.name, 40) || "Project", blurb: text(r.blurb, 160), sort, way, extras, works: text(r.works, 240), tune: {}, locked: [], look: { color: hex(r.look?.color, COLORS.bone), accent: hex(r.look?.accent, COLORS.orange), label: text(r.look?.label, 18) }, brief: { musts, goals, loose: list(r.brief?.loose, 12).map((x) => text(x, 60)).filter(Boolean) }, log: list(r.log, 120).filter((e) => e && WHO.includes(e.who)).map((e): Entry => ({ who: e.who, what: text(e.what, 120), pick: text(e.pick, 240), because: text(e.because, 300) })), ...(text(r.like, 20) ? { like: text(r.like, 20) } : {}), ...(text(r.by, 60) ? { by: text(r.by, 60) } : {}) };
  // A way of building it that only a newer Bench knows stays as it came, so nothing's lost and it opens properly there. Here it says so and builds nothing.
  if (!known(plan)) { plan.tune = Object.fromEntries((r.tune && typeof r.tune === "object" ? Object.entries(r.tune as Record<string, unknown>) : []).slice(0, 200).filter((e): e is [string, Value] => /^[a-z][\w.-]{0,59}$/i.test(e[0]) && (typeof e[1] === "boolean" || num(e[1]) || (typeof e[1] === "string" && e[1].length <= 60)))); plan.locked = list(r.locked, 60).filter((x) => typeof x === "string" && Object.hasOwn(plan.tune, x)); return withGrown(plan, cleanGrown(r.grown)); }
  // Only knobs this design really has, and only values they allow.
  const ks = knobs(plan), tune: Record<string, Value> = {}; for (const k of ks) { const v = r.tune && Object.hasOwn(r.tune, k.key) ? r.tune[k.key] : undefined; if (v === undefined) continue; if ("yes" in k) { if (typeof v === "boolean") tune[k.key] = v; } else if ("pick" in k) { if (Object.hasOwn(k.pick, String(v))) tune[k.key] = String(v); } else if (num(v)) tune[k.key] = Math.min(k.max, Math.max(k.min, v)); }
  plan.tune = tune; plan.locked = list(r.locked, 60).filter((x) => typeof x === "string" && ks.some((k) => k.key === x)); return withGrown(plan, cleanGrown(r.grown));
}
const MOST = 12000, INSIDE = 96000;
/** A link carries the whole design. The log is trimmed first if it won't fit. */
export function encodePlan(p: Plan): string { const pack = (x: Plan) => btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(x)), { level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); const all = pack(p); return all.length <= MOST ? all : pack({ ...p, log: p.log.filter((e) => e.who !== "bench").slice(-24) }); }
export function decodePlan(code: string): Plan | null {
  if (!code || code.length > MOST * 2 || !/^[\w-]+$/.test(code)) return null;
  try { const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); return sanitizePlan(JSON.parse(strFromU8(inflateSync(bytes, { out: new Uint8Array(INSIDE) })).replace(/\0+$/, ""))); } catch { return null; }
}
export const samePlan = (a: Plan, b: Plan) => JSON.stringify([a.name, a.sort, a.way, a.extras, a.tune, a.look, a.locked, a.brief, grownIn(a)]) === JSON.stringify([b.name, b.sort, b.way, b.extras, b.tune, b.look, b.locked, b.brief, grownIn(b)]);

// ---- chips, the same way ----
export function sanitizeChip(raw: unknown): ChipPlan | null {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || r.v !== 1 || typeof r.chip !== "string") return null; const F = CHIPS.find((f) => f.id === r.chip); if (!F) return null; const code = typeof r.code === "string" && F.id === "cpu" ? r.code.replace(/[^\x20-\x7e\n\t]/g, "").slice(0, 20000) : "";
  return { v: 1, chip: F.id, ask: text(r.ask, 1000), name: text(r.name, 40) || F.name, blurb: text(r.blurb, 160), set: settleChip(F.id, r.set), locked: [...new Set(list(r.locked, 20).filter((x) => F.slots.some((s) => s.id === x)))], ...(code ? { code } : {}), look: { color: hex(r.look?.color, COLORS.black), accent: hex(r.look?.accent, COLORS.lime), label: text(r.look?.label, 18) }, log: list(r.log, 120).filter((e) => e && WHO.includes(e.who)).map((e): Entry => ({ who: e.who, what: text(e.what, 120), pick: text(e.pick, 240), because: text(e.because, 300) })), ...(text(r.by, 60) ? { by: text(r.by, 60) } : {}) };
}
const packed = (x: unknown) => btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(x)), { level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const encodeChip = (p: ChipPlan) => packed(p);
export function decodeChip(code: string): ChipPlan | null { if (!code || code.length > MOST * 2 || !/^[\w-]+$/.test(code)) return null; try { return sanitizeChip(JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), { out: new Uint8Array(INSIDE) })).replace(/\0+$/, ""))); } catch { return null; } }
export const sameChip = (a: ChipPlan, b: ChipPlan) => JSON.stringify([a.name, a.chip, a.set, a.locked, a.look, a.code]) === JSON.stringify([b.name, b.chip, b.set, b.locked, b.look, b.code]);
