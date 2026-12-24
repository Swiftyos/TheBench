// What one change does. A single setting is swept from end to end with everything else left alone, so its effect on each measure can be seen before anything's cut. And a message is sent over a distance, to see whether it arrives.
import type { Value } from "../machine/family";
import type { Knob } from "../studio/plan";
import type { Engine } from "../sim/engine";
import type { Tx } from "./chain";
import { edge, strength, wanted, type Place } from "./link";
import { through } from "./match";
import { madeOf, radioKnobs, shapeOf, turnRadio, type RadioPlan } from "./plan";
import { reportOf, transmitterReport, type Report } from "./report";
import { hears, loraRate, modOf, needs, send } from "./signal";
import { glance, see } from "./solve";
import { long } from "./tune";
import { backDb, round, swr as swrOf, undb, type Cx } from "./sums";

export type Reading = { id: string; name: string; unit: string; better?: "more" | "less"; /** Read on a scale where each step multiplies. */ log?: true };
export type Row = { v: Value; name: string; /** What each reading came to, in order. Null where it can't be made at all. */ got: (number | null)[]; /** Something about it fails: what, and which check says so. */ bad?: string; why?: string };
export type Sweep = { key: string; name: string; unit: string; now: Value; readings: Reading[]; rows: Row[] };
/** The settings worth sweeping: sizes and counts for an antenna, nearly everything for a transmitter. */
export const sweepable = (p: RadioPlan): Knob[] => radioKnobs(p).filter((k) => (p.radio === "antenna" ? shapeOf(p.ant).sizes.some((z) => z.id === k.key) : !["mhz", "ham", "where", "last"].includes(k.key) && (!("pick" in k) || Object.keys(k.pick).length > 1)));

/** Places to look. Near the value it has now for a size, where it matters, and right across the range for a setting. */
function spots(p: RadioPlan, k: Knob, many: number): Value[] {
  if ("pick" in k) return Object.keys(k.pick); if (!("min" in k)) return []; const now = Number(k.now), whole = "step" in k && k.step === 1 && p.radio === "antenna", lo = Math.max(k.min, p.radio === "antenna" && !whole ? now * 0.85 : -Infinity), hi = Math.min(k.max, p.radio === "antenna" && !whole ? now * 1.15 : Infinity);
  if (whole) { const a = Math.max(k.min, now - 4), b = Math.min(k.max, now + 6); return Array.from({ length: b - a + 1 }, (_, i) => a + i); }
  const wide = p.radio === "transmitter" && k.min > 0 && k.max / k.min > 100, from = p.radio === "transmitter" ? (k.key === "dbm" ? Math.max(k.min, now - 20) : wide ? Math.max(k.min, now / 30) : k.min) : lo, to = p.radio === "transmitter" ? (k.key === "dbm" ? Math.min(k.max, now + 14) : wide ? Math.min(k.max, now * 30) : k.max) : hi, snap = p.radio === "transmitter" && !wide && (to - from) / k.step > many ? k.step : 0, l = Array.from({ length: many }, (_, i) => { const u = i / (many - 1), v = wide ? from * (to / from) ** u : from + (to - from) * u; return Number((snap ? Math.round(v / snap) * snap : v).toPrecision(5)); });
  /* What it is now is always one of them, so the chart passes through the design as it stands. */ const at = l.reduce((b, v, i) => (Math.abs(v - now) < Math.abs(l[b] - now) ? i : b), 0); l[at] = now; return [...new Set(l)];
}
const AIR: Reading[] = [{ id: "gain", name: "Gain", unit: "dBi", better: "more" }, { id: "swr", name: "Standing wave ratio", unit: "", better: "less" }, { id: "front", name: "Quieter behind", unit: "dB", better: "more" }, { id: "good", name: "Power that comes out", unit: "%", better: "more" }];
const SENT: Reading[] = [{ id: "reach", name: "Reach", unit: "m", better: "more", log: true }, { id: "spare", name: "Harmonics under the limit", unit: "dB", better: "more" }, { id: "life", name: "Battery life", unit: "h", better: "more", log: true }, { id: "current", name: "Current while sending", unit: "mA", better: "less" }];
export function* sweep(e: Engine, p: RadioPlan, key: string, many = 13): Generator<number, Sweep> {
  const k = sweepable(p).find((x) => x.key === key); if (!k) throw new Error(`There's no setting called "${key}" to try.`); const board = p.radio === "antenna" && !!shapeOf(p.ant).board, vs = spots(p, k, board ? 5 : many), rows: Row[] = [], name = (v: Value) => ("pick" in k ? k.pick[String(v)] : `${round(Number(v), 4)}${"unit" in k && k.unit ? ` ${k.unit}` : ""}`), base = { key, name: k.name, unit: "unit" in k ? k.unit ?? "" : "", now: k.now };
  if (p.radio === "transmitter") { for (const [i, v] of vs.entries()) { yield i / vs.length; try { const r = transmitterReport(e, turnRadio(p, { [key]: v }) as typeof p, { quick: true }), stop = r.checks.find((c) => c.state === "stop"); rows.push({ v, name: name(v), got: SENT.map((q) => r.ms.find((m) => m.id === q.id)?.value ?? null), ...(stop ? { bad: stop.says, why: stop.id } : {}) }); } catch (x) { rows.push({ v, name: name(v), got: SENT.map(() => null), bad: x instanceof Error ? x.message : "It can't be made" }); } } return { ...base, readings: SENT, rows }; }
  const had = yield* share(reportOf(e, p), 0, 0.2), net = had.radio === "antenna" ? had.fits[0]?.net : undefined, one = had.radio === "antenna" && had.ms.some((m) => m.id === "front"), readings = AIR.filter((q) => q.id !== "front" || one), a = p.ant;
  for (const [i, v] of vs.entries()) { yield 0.2 + (0.8 * i) / vs.length; try {
    const q = turnRadio(p, { [key]: v }); if (q.radio !== "antenna") break; const m = madeOf(q.ant); let z: Cx, s: { gain: number; front: number; good: number }; if (board) { const w = yield* share(see(e, m, { fine: 0.7, many: 5 }), 0.2 + (0.8 * i) / vs.length, 0.8 / vs.length); z = w.z; s = w; } else { const g = glance(e, m, [a.hz], { far: true }); z = g.zs[0]; s = g.seen!; }
    /* It keeps the matching parts it has: changing a size doesn't change what's soldered on. */ const t = net && through(net, z, a.hz, a.hz, a.ohms), back = t ? t.back : backDb(z, a.ohms), mag = Math.min(0.9999, Math.sqrt(undb(back))), got: Record<string, number> = { gain: s.gain - (t?.heat ?? 0), swr: t ? (1 + mag) / (1 - mag) : swrOf(z, a.ohms), front: s.front, good: s.good * undb(-(t?.heat ?? 0)) * 100 }; rows.push({ v, name: name(v), got: readings.map((q) => (Number.isFinite(got[q.id]) ? got[q.id] : null)), ...(back > -10 ? { bad: `${Math.round(undb(back) * 100)}% of the power comes back`, why: "back" } : a.biggest && long(m) > a.biggest * 1.001 ? { bad: "It's too big for the space", why: "size" } : {}) });
  } catch (x) { rows.push({ v, name: name(v), got: readings.map(() => null), bad: x instanceof Error ? x.message : "It can't be made" }); } }
  return { ...base, readings, rows };
}
function* share<T>(g: Generator<number, T>, from: number, wide: number): Generator<number, T> { for (;;) { const r = g.next(); if (r.done) return r.value; yield from + wide * r.value; } }

export type Trial = { far: number; place: Place; /** dBm that arrives, the least it can be read at, and what's to spare. */ gets: number; least: number; spare: number; /** Metres to where the ground gets in the way, if that's nearer. */ hidden?: number; /** Symbols or bits that came out wrong, of how many. Nothing for a voice. */ wrong?: number; of?: number; dots?: Cx[]; /** Seconds to send twenty letters. */ takes?: number };
/** Sends a short message that far, with the noise that would be there, and reads it at the other end. */
export function sendOver(e: Engine, t: Tx, far: number, place: Place): Trial {
  const s = t.set, l = { eirp: t.eirp, other: s.other, faintest: t.faintest, hz: s.mhz * 1e6, high: [s.high, s.high] as [number, number] }, gets = strength(l, place, far), spare = gets - t.faintest, out: Trial = { far, place, gets, least: t.faintest, spare }, seen = edge(place, l.high, s.far); if (far > seen * 1.001 && place !== "indoors") return { ...out, hidden: seen }; if (modOf(s.mod).voice || s.mod === "cw") return out;
  /* How far the signal stands above the noise, turned from its whole band into each bit's share. */ const over = spare + needs(t.sig), rate = s.mod === "lora" ? loraRate(s.sf, s.khz * 1000) / 0.8 : t.sig.rate, many = s.mod === "lora" ? Math.max(12, Math.round(160 / 2 ** Math.max(0, s.sf - 8))) : 400, h = send(e, t.sig, { count: many, seed: 17, noise: over + 10 * Math.log10(hears(t.sig) / rate), hear: true, dots: 400 }).heard;
  return { ...out, wrong: Math.round(h.wrong * h.of), of: h.of, takes: 160 / Math.max(1, t.rate), ...(h.dots ? { dots: h.dots } : {}) };
}
/** Power it would take to be heard there, dBm towards the other end. */
export const takesFor = (t: Tx, far: number, place: Place) => wanted({ other: t.set.other, faintest: t.faintest, hz: t.set.mhz * 1e6, high: [t.set.high, t.set.high] }, place, far);
export type { Report };
