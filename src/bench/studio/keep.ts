// Saving, sharing and opening plans. Nothing that comes in from a link or a file is trusted: every field is checked and unknown ones are dropped.
import { cleanAdjust } from "../machine/adjust";
import { cleanReshape } from "../machine/reshape";
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { HEAVIEST, slotsOf, type Bears } from "../draw/idea";
import { unranged } from "../draw/read";
import { EXTRAS, SORTS, type Extra, type Sort, type SortId } from "../machine/blocks/interview";
import type { Slot, Value } from "../machine/family";
import { TOOL_IDS, type ToolId } from "../materials/tools";
import type { Prints } from "../machine/inside";
import { COLORS } from "../spec";
import { CHIPS, settle as settleChip } from "../chip";
import type { ChipPlan } from "./chips";
import { cleanAnt, cleanTx, type RadioPlan } from "../radio/plan";
import { cleanGrown, grownIn, withGrown } from "./grown";
import { cleanIdea, SCRATCH } from "../things/any/family";
import type { Idea } from "../things/any/way";
import { cleanMix, MIXTURE } from "../things/any/mix-idea";
import { cleanCore, WORKED } from "../core/kept";
import { isMixed, knobs, known, type Entry, type Goal, type Must, type Plan } from "./plan";

const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most) : ""), hex = (v: unknown, or: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or), list = (v: unknown, most: number): any[] => (Array.isArray(v) ? v.slice(0, most) : []);
const WHO = ["you", "model", "bench"];
/** Colours picked for single parts: only real colours, under names a part could have. */
const paints = (v: unknown): { parts?: Record<string, string> } => { const l = v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>).filter((x): x is [string, string] => /^[a-z][a-z0-9_.-]{0,48}(~\d{1,2})?$/i.test(x[0]) && typeof x[1] === "string" && /^#[0-9a-f]{6}$/i.test(x[1])).slice(0, 120) : []; return l.length ? { parts: Object.fromEntries(l.map(([k, c]) => [k, c.toLowerCase()])) } : {}; };
/** Walls and filling for each kind of part, if they're any a printer could do. */
const stiffer = (v: unknown): { prints?: Prints } => { const l = v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>).filter((x): x is [string, [number, number]] => /^[a-z][a-z0-9_.-]{0,48}$/i.test(x[0]) && Array.isArray(x[1]) && x[1].length === 2 && x[1].every(Number.isFinite)).slice(0, 60) : []; return l.length ? { prints: Object.fromEntries(l.map(([k, [w, f]]) => [k, [Math.min(12, Math.max(1, Math.round(w))), Math.round(Math.min(1, Math.max(0, f)) * 100) / 100]])) } : {}; };
/** A drawing's words can hold a slider in tighter than it once went, and a size may have been saved where it can't stop now. These are the ones it would pull away, by their name in the drawing, each as near what was saved as a slider with no range would get. */
function past(p: Plan, was: Record<string, unknown>): [name: string, v: number][] {
  const prog = p.made?.draw?.prog; if (!prog) return []; const near = (s: { min: number; max: number; step: number }, v: number) => Math.round((s.min + Math.round((Math.min(s.max, Math.max(s.min, v)) - s.min) / s.step) * s.step) * 1e6) / 1e6; let free: Slot[] | undefined;
  return knobs(p).flatMap((k): [string, number][] => { const v = Object.hasOwn(was, k.key) ? was[k.key] : undefined; if (!k.key.startsWith("s-") || !("min" in k) || typeof v !== "number" || !Number.isFinite(v) || Math.abs(near(k, v) - v) < 1e-6) return []; const s = (free ??= slotsOf(unranged(prog))).find((x) => x.id === k.key), to = s && "min" in s ? near(s, v) : near(k, v); return Math.abs(to - v) < Math.abs(near(k, v) - v) - 1e-6 ? [[k.key.slice(2), to]] : []; });
}
/** What the person said it holds, for a drawing that asks for more than that just now. */
function withSaid(i: Idea | undefined, raw: unknown): Idea | undefined {
  const s = (raw as { bears?: Partial<Bears> } | null)?.bears?.said, kg = Number(s?.kg); return !i?.draw || !i.bears?.guess || !(kg > 0) ? i : { ...i, bears: { ...i.bears, said: { kg: Math.min(HEAVIEST, kg), says: text(s!.says, 60) || "what goes on it", ...(s!.always === true ? { always: true } : {}) } } as Bears };
}
/** `theirs`: it came from somebody else. What they say was worked out and proved is left behind then, and gets worked out here. */
export function sanitizePlan(raw: unknown, o?: { theirs?: boolean }): Plan | null {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || r.v !== 1 || !Object.hasOwn(SORTS, String(r.sort))) return null; const sort = r.sort as SortId, S = SORTS[sort] as Sort, way = text(r.way, 40) || Object.keys(S.ways)[0];
  const extras = [...new Set(list(r.extras, 40).filter((x): x is Extra => typeof x === "string" && Object.hasOwn(EXTRAS, x) && S.extras.includes(x as Extra)))], num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  const musts = list(r.brief?.musts, 20).filter((m) => m && num(m.value) && [">=", "<=", "~"].includes(m.op)).map((m): Must => ({ id: text(m.id, 40), label: text(m.label, 60), op: m.op, value: m.value, unit: text(m.unit, 24), words: text(m.words, 60), ...(m.by && ["wide", "long", "tall", "set"].includes(m.by) ? { by: m.by } : {}), ...(m.size === true ? { size: true as const } : {}) })), goals = list(r.brief?.goals, 6).filter((g) => g && ["less", "more"].includes(g.better)).map((g): Goal => ({ id: text(g.id, 40), label: text(g.label, 60), better: g.better, because: text(g.because, 160) }));
  const plan: Plan = { v: 1, ask: text(r.ask, 1000), name: text(r.name, 40) || "Project", ...(r.shop && typeof r.shop === "object" && Array.isArray((r.shop as { tools?: unknown }).tools) ? { shop: { mode: (r.shop as { mode?: unknown }).mode === "open" ? "open" : "mine", tools: TOOL_IDS.filter((id) => (r.shop as { tools: unknown[] }).tools.includes(id)) as ToolId[] } } : {}), blurb: text(r.blurb, 160), sort, way, extras, works: text(r.works, 240), tune: {}, locked: [], look: { color: hex(r.look?.color, COLORS.bone), accent: hex(r.look?.accent, COLORS.orange), label: text(r.look?.label, 18), ...paints(r.look?.parts) }, brief: { musts, goals, loose: list(r.brief?.loose, 12).map((x) => text(x, 60)).filter(Boolean), ...((l) => (l.length || Array.isArray(r.brief?.ages) ? { ages: l } : {}))(list(r.brief?.ages, 6).filter((x): x is number => Number.isInteger(x) && x > 0 && x < 18)), ...(r.brief?.undone && typeof r.brief.undone === "object" ? { undone: { way: text(r.brief.undone.way, 40), extras: list(r.brief.undone.extras, 40).filter((x): x is Extra => typeof x === "string" && Object.hasOwn(EXTRAS, x)) } } : {}) }, log: list(r.log, 120).filter((e) => e && WHO.includes(e.who)).map((e): Entry => ({ who: e.who, what: text(e.what, 120), pick: text(e.pick, 240), because: text(e.because, 300) })), ...(sort === "thing" && way === SCRATCH ? { made: withSaid(cleanIdea(r.made), r.made) } : {}), ...(way === MIXTURE ? { mix: cleanMix(r.mix) } : {}), ...(sort === "thing" && way === WORKED ? { core: cleanCore(r.core, o?.theirs) } : {}), ...(text(r.like, 20) ? { like: text(r.like, 20) } : {}), ...(text(r.by, 60) ? { by: text(r.by, 60) } : {}), /* what fixes add comes last, as it does when they add it */ ...stiffer(r.prints), ...(cleanReshape(r.reshape) ? { reshape: cleanReshape(r.reshape) } : {}), ...(cleanAdjust(r.adjust) ? { adjust: cleanAdjust(r.adjust) } : {}) };
  // A way of building it that only a newer Bench knows stays as it came, so nothing's lost and it opens properly there. Here it says so and builds nothing. The settings of a mixture stay as they came too, until its tables are here to hold them against.
  /* Kept as one of the drawing's own sizes, which its slider always reaches, so the thing opens as big as it was saved. */ const own = past(plan, r.tune && typeof r.tune === "object" ? r.tune : {}); if (own.length) plan.made = { ...plan.made!, draw: { ...plan.made!.draw!, set: { ...plan.made!.draw!.set, ...Object.fromEntries(own) } } };
  const ks = knobs(plan); if (!known(plan) || (isMixed(plan) && !ks.length)) { plan.tune = Object.fromEntries((r.tune && typeof r.tune === "object" ? Object.entries(r.tune as Record<string, unknown>) : []).slice(0, 200).filter((e): e is [string, Value] => /^[a-z][\w.-]{0,59}$/i.test(e[0]) && (typeof e[1] === "boolean" || num(e[1]) || (typeof e[1] === "string" && e[1].length <= 60)))); plan.locked = list(r.locked, 60).filter((x) => typeof x === "string" && Object.hasOwn(plan.tune, x)); return withGrown(plan, cleanGrown(r.grown)); }
  // Only knobs this design really has, and only values they allow.
  const tune: Record<string, Value> = {}; for (const k of ks) { const v = r.tune && Object.hasOwn(r.tune, k.key) ? r.tune[k.key] : undefined; if (v === undefined || own.some(([n]) => k.key === `s-${n}`)) continue; if ("yes" in k) { if (typeof v === "boolean") tune[k.key] = v; } else if ("pick" in k) { if (Object.hasOwn(k.pick, String(v))) tune[k.key] = String(v); } else if (num(v)) tune[k.key] = Math.min(k.max, Math.max(k.min, v)); }
  plan.tune = tune; plan.locked = list(r.locked, 60).filter((x) => typeof x === "string" && ks.some((k) => k.key === x)); return withGrown(plan, cleanGrown(r.grown));
}
const MOST = 12000, INSIDE = 96000;
/** A link carries the whole design. The log is trimmed first if it won't fit. A design that was worked out from its jobs goes without what came of that: it's far too long, and whoever opens it shouldn't have to take our word for it. */
export function encodePlan(p: Plan): string { const pack = (x: Plan) => btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(x)), { level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); if (p.core?.out) p = { ...p, core: { ...p.core, out: undefined } }; const all = pack(p); return all.length <= MOST ? all : pack({ ...p, log: p.log.filter((e) => e.who !== "bench").slice(-24) }); }
export function decodePlan(code: string): Plan | null {
  if (!code || code.length > MOST * 2 || !/^[\w-]+$/.test(code)) return null;
  try { const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); return sanitizePlan(JSON.parse(strFromU8(inflateSync(bytes, { out: new Uint8Array(INSIDE) })).replace(/\0+$/, "")), { theirs: true }); } catch { return null; }
}
/** Settings come back from a link in another order than they were made in, which doesn't make it another design. */
const flat = (x: unknown) => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)), alike = <T>(a: T, b: T, l: (x: T) => unknown[]) => a === b || flat(l(a)) === flat(l(b));
export const samePlan = (a: Plan, b: Plan) => alike(a, b, (p) => [p.name, p.sort, p.way, p.extras, p.tune, p.look, p.locked, p.brief, p.prints ?? null, p.reshape ?? null, p.adjust ?? null, p.made ?? null, p.mix ?? null, p.core ?? null, grownIn(p)]);

/** The same design but for its colours, so nothing about it has to be built or checked again. */
export const sameBuild = (a: Plan, b: Plan) => alike(a, b, (p) => [p.name, p.sort, p.way, p.extras, p.tune, { ...p.look, parts: null }, p.locked, p.brief, p.prints ?? null, p.reshape ?? null, p.adjust ?? null, p.made ?? null, p.mix ?? null, p.core ?? null, grownIn(p)]);

// ---- chips, the same way ----
export function sanitizeChip(raw: unknown): ChipPlan | null {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || r.v !== 1 || typeof r.chip !== "string") return null; const F = CHIPS.find((f) => f.id === r.chip); if (!F) return null; const code = typeof r.code === "string" && F.id === "cpu" ? r.code.replace(/[^\x20-\x7e\n\t]/g, "").slice(0, 20000) : "";
  return { v: 1, chip: F.id, ask: text(r.ask, 1000), name: text(r.name, 40) || F.name, blurb: text(r.blurb, 160), set: settleChip(F.id, r.set), locked: [...new Set(list(r.locked, 20).filter((x) => F.slots.some((s) => s.id === x)))], ...(code ? { code } : {}), look: { color: hex(r.look?.color, COLORS.black), accent: hex(r.look?.accent, COLORS.lime), label: text(r.look?.label, 18) }, log: list(r.log, 120).filter((e) => e && WHO.includes(e.who)).map((e): Entry => ({ who: e.who, what: text(e.what, 120), pick: text(e.pick, 240), because: text(e.because, 300) })), ...(text(r.by, 60) ? { by: text(r.by, 60) } : {}) };
}
const packed = (x: unknown) => btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(x)), { level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const encodeChip = (p: ChipPlan) => packed(p);
export function decodeChip(code: string): ChipPlan | null { if (!code || code.length > MOST * 2 || !/^[\w-]+$/.test(code)) return null; try { return sanitizeChip(JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), { out: new Uint8Array(INSIDE) })).replace(/\0+$/, ""))); } catch { return null; } }
export const sameChip = (a: ChipPlan, b: ChipPlan) => alike(a, b, (c) => [c.name, c.chip, c.set, c.locked, c.look, c.code]);
// ---- antennas and transmitters, the same way ----
export function sanitizeRadio(raw: unknown): RadioPlan | null {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || r.v !== 1 || (r.radio !== "antenna" && r.radio !== "transmitter")) return null; const ant = r.radio === "antenna" ? cleanAnt(r.ant) : null; if (r.radio === "antenna" && !ant) return null;
  const base = { v: 1 as const, ask: text(r.ask, 1000), name: text(r.name, 40) || (ant ? "Antenna" : "Transmitter"), blurb: text(r.blurb, 240), locked: [...new Set(list(r.locked, 40).filter((x): x is string => typeof x === "string" && /^[a-z_]\w{0,23}$/i.test(x)))], look: { color: hex(r.look?.color, COLORS.black), accent: hex(r.look?.accent, COLORS.lime), label: text(r.look?.label, 18) }, log: list(r.log, 120).filter((e) => e && WHO.includes(e.who)).map((e): Entry => ({ who: e.who, what: text(e.what, 120), pick: text(e.pick, 240), because: text(e.because, 300) })), ...(text(r.by, 60) ? { by: text(r.by, 60) } : {}) };
  return ant ? { ...base, radio: "antenna", ant } : { ...base, radio: "transmitter", tx: cleanTx(r.tx) };
}
export const encodeRadio = (p: RadioPlan) => packed(p);
export function decodeRadio(code: string): RadioPlan | null { if (!code || code.length > MOST * 2 || !/^[\w-]+$/.test(code)) return null; try { return sanitizeRadio(JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), { out: new Uint8Array(INSIDE) })).replace(/\0+$/, ""))); } catch { return null; } }
export const sameRadio = (a: RadioPlan, b: RadioPlan) => alike(a, b, (c) => [c.name, c.radio, c.ant ?? c.tx, c.locked, c.look]);
