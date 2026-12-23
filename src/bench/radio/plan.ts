// What gets saved of an antenna or a transmitter: the words, what was settled, and the sizes that were tuned. Everything else is worked out again from this.
import type { Slot, Value } from "../machine/family";
import type { Entry, Knob } from "../studio/plan";
import { AMPS, CHIPS } from "./parts";
import { ampsFor, chipsFor, settle, type TxSet } from "./chain";
import { PLACES, type Place } from "./link";
import type { Where } from "./rules";
import { limits, make, readShape, sizes, type Shape, type Sizes } from "./shape";
import { MODS, modOf, type ModId } from "./signal";
import { STARTS, startOf, type Start, type Traits } from "./starts";
import { CABLES, C0, round, type CableId } from "./sums";
import type { Goals } from "./tune";

export type Ant = {
  hz: number; /** Hertz it has to cover, in all. */ band: number; /** Where its shape started, or "own" for a shape of somebody's own. */ start: string; shape?: Shape; /** Sizes that aren't the usual ones: tuned, or set by hand. */ set: Sizes; /** What the cable or the balun gives it. */ ohms: number; where: Where;
  way?: Traits["way"]; spin?: Traits["spin"]; made?: Traits["made"]; /** It stands on something metal, such as a car. */ metal?: true; /** dBi asked for. */ gain?: number; /** mm it has to fit in. */ biggest?: number; /** Something changed that it has to be tuned for. */ tune?: true;
};
type Base = { v: 1; ask: string; name: string; blurb: string; /** Settings the person asked for by name. */ locked: string[]; look: { color: string; accent: string; label: string }; log: Entry[]; by?: string };
export type AntennaPlan = Base & { radio: "antenna"; ant: Ant; tx?: undefined };
export type TransmitterPlan = Base & { radio: "transmitter"; tx: TxSet; ant?: undefined };
export type RadioPlan = AntennaPlan | TransmitterPlan;
export const isRadio = (x: object): x is RadioPlan => "radio" in x;
/** Frequencies the solvers and the shapes are good for. */
export const LOW = 1.6e6, HIGH = 1e10;

// ---- antennas ----
export const shapeOf = (a: Pick<Ant, "start" | "shape">): Shape => a.shape ?? startOf(a.start)!.shape;
export const startFor = (a: Pick<Ant, "start">): Start | undefined => startOf(a.start);
/** Ohms it's best fed with. Most can be brought to 50. One that covers a wide band, or sits far above, is left at its own and gets a balun or a transformer. */
export const ownOhms = (s: Shape, hz: number, wide = 0): number => { const o = make(s, hz).ohms; return wide > 0.3 || o >= 120 ? o : 50; };
export const goalsOf = (a: Ant): Goals => { const t = startFor(a)?.traits, one = (a.way ?? t?.way) === "one", board = !!shapeOf(a).board; return { hz: a.hz, band: a.band, ohms: a.ohms, back: board ? -12 : -16, ...(board ? {} : { ...(a.gain !== undefined ? { gain: a.gain } : one ? { gain: "most" as const } : {}), ...(one ? { front: 12 } : {}), ...((a.spin ?? t?.spin) === "circular" ? { circular: true } : {}) }), ...(a.biggest ? { biggest: a.biggest } : {}) }; };
export const madeOf = (a: Ant) => make({ ...shapeOf(a), ohms: a.ohms }, a.hz, a.set);
/** Names a shape of somebody's own can't use for a size, since they're settings already. */
const TAKEN = ["frequency", "covers", "kind", "cable_ohms", "country"];
/** Reads a shape somebody else wrote and builds it once, so whatever's wrong with it is said now. */
export function ownShape(raw: unknown, hz: number): Shape { const s = readShape(raw); if (!s) throw new Error("That isn't a shape. It needs sizes, and wires with feeds or a board with copper and a port."); const bad = s.sizes.find((z) => TAKEN.includes(z.id)); if (bad) throw new Error(`Call the size "${bad.id}" something else: that's a setting already.`); make(s, hz); return s; }

// ---- transmitters ----
type Field = { key: keyof TxSet; name: string; says: string; when?: (s: TxSet) => boolean } & ({ min: number; max: number; step: number; unit: string } | { pick: (s: TxSet) => Record<string, string>; num?: true });
const names = (o: Record<string, { name: string }>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.name])), voice = (s: TxSet) => !!modOf(s.mod).voice;
export const FIELDS: Field[] = [
  { key: "mhz", name: "Frequency", says: "Where it sends", min: LOW / 1e6, max: 6000, step: 0.005, unit: "MHz" }, { key: "mod", name: "How it carries the message", says: "The way bits or a voice are put on the wave", pick: () => Object.fromEntries(MODS.map((m) => [m.id, m.name])) },
  { key: "kbps", name: "Speed", says: "How fast it sends", min: 0.01, max: 54000, step: 0.1, unit: "kbit/s", when: (s) => s.mod !== "lora" && !voice(s) && s.mod !== "cw" }, { key: "sf", name: "Spreading", says: "LoRa's trade between reach and speed. Each step up reaches further and takes twice as long", num: true, pick: () => Object.fromEntries([7, 8, 9, 10, 11, 12].map((n) => [n, `SF${n}`])), when: (s) => s.mod === "lora" }, { key: "khz", name: "LoRa band", says: "Wider is quicker and reaches less far", num: true, pick: (s) => Object.fromEntries((s.mhz > 2000 ? [203, 406, 812, 1625] : [62.5, 125, 250, 500]).map((n) => [n, `${n} kHz`])), when: (s) => s.mod === "lora" },
  { key: "dbm", name: "Power", says: "At the antenna's socket. 10 dBm is 10 mW, 20 is 100 mW, 30 is 1 W", min: -60, max: 50, step: 0.5, unit: "dBm" }, { key: "chip", name: "Radio chip", says: "What makes the signal", pick: (s) => ({ auto: "The best one for the job", ...names(Object.fromEntries(CHIPS.filter((c) => s.chip === c.id || chipsFor(s).includes(c)).map((c) => [c.id, c]))) }) },
  { key: "amp", name: "Amplifier", says: "What makes it stronger", pick: (s) => ({ auto: "Only if it's needed", none: "None", ...names(Object.fromEntries(AMPS.filter((a) => s.amp === a.id || ampsFor(s.mhz * 1e6, false).includes(a)).map((a) => [a.id, a]))) }) }, { key: "filter", name: "Harmonic filter", says: "Coils and capacitors that stop its harmonics", num: true, pick: () => ({ 0: "As few parts as will do", 3: "3 parts", 5: "5 parts", 7: "7 parts", 9: "9 parts" }) },
  { key: "gain", name: "Its antenna's gain", says: "Of the antenna it sends from", min: -20, max: 30, step: 0.5, unit: "dBi" }, { key: "other", name: "The other antenna's gain", says: "Of the antenna that hears it", min: -20, max: 30, step: 0.5, unit: "dBi" }, { key: "cable", name: "Cable to the antenna", says: "Thin cable loses a lot at high frequencies", pick: () => ({ none: "None, or next to nothing", ...names(CABLES) }) }, { key: "metres", name: "Length of cable", says: "Every metre loses some", min: 0, max: 100, step: 0.5, unit: "m", when: (s) => s.cable !== "none" },
  { key: "far", name: "How far away", says: "To whoever's listening", min: 1, max: 1000000, step: 1, unit: "m" }, { key: "place", name: "What's in between", says: "Walls and trees matter far more than power", pick: () => names(PLACES) }, { key: "high", name: "Height of the antennas", says: "Height is the cheapest way to reach further", min: 0.1, max: 3000, step: 0.1, unit: "m", when: (s) => s.place !== "indoors" },
  { key: "busy", name: "Time spent sending", says: "Some bands only allow a little", min: 0.01, max: 100, step: 0.01, unit: "%" }, { key: "volts", name: "Supply", says: "From the battery or the power supply", min: 1.8, max: 24, step: 0.1, unit: "V" }, { key: "mah", name: "Battery", says: "How much it holds", min: 20, max: 200000, step: 10, unit: "mAh" }, { key: "last", name: "Has to last", says: "On that battery. 0 if it doesn't matter", min: 0, max: 3650, step: 1, unit: "days" }, { key: "where", name: "Country", says: "Whose rules it has to keep", pick: () => ({ EU: "Europe and the UK", US: "United States" }) }, { key: "ham", name: "Amateur licence", says: "With one you may use far more power on the amateur bands", pick: () => ({ no: "No", yes: "Yes" }) },
];
const fieldsFor = (s: TxSet) => FIELDS.filter((f) => !f.when || f.when(s));
/** Any set of choices, made valid: right types, in range, nothing extra. */
export function cleanTx(raw: unknown): TxSet { const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, had = { mhz: 868.3, dbm: 10, mod: "lora", kbps: 5, sf: 7, khz: 125, chip: "auto", amp: "auto", filter: 0, volts: 3.3, cable: "none", metres: 0, gain: 2, other: 2, high: 1.5, far: 300, place: "town", busy: 1, mah: 2000, last: 0, where: "EU", ham: "no" } as TxSet, out = { ...had } as Record<string, unknown>; for (const f of FIELDS) { const v = r[f.key]; if (v === undefined) continue; if ("min" in f) { const n = Number(v); if (Number.isFinite(n)) out[f.key] = Math.min(f.max, Math.max(f.min, n)); } else if (Object.hasOwn(f.pick(out as TxSet), String(v)) || (f.key === "chip" && CHIPS.some((c) => c.id === v)) || (f.key === "amp" && AMPS.some((a) => a.id === v))) out[f.key] = f.num ? Number(v) : String(v); } const s = out as TxSet, khz = FIELDS.find((f) => f.key === "khz")!; if ("pick" in khz && !Object.hasOwn(khz.pick(s), String(s.khz))) s.khz = s.mhz > 2000 ? 203 : 125; return s; }

// ---- settings, for either ----
/** Every frequency's own starting shapes. */
export const startsAt = (hz: number) => STARTS.filter((s) => hz >= s.from * 0.999 && hz <= s.to * 1.001);
const step = (v: number) => { const a = Math.abs(v) || 1, d = 10 ** Math.floor(Math.log10(a) - 2); return Math.max(0.01, d); };
export function radioKnobs(p: RadioPlan): Knob[] {
  const as = (k: Slot & { key: string; now: Value }, of: string): Knob => ({ ...k, of, locked: p.locked.includes(k.key) }) as Knob; if (p.radio === "transmitter") return fieldsFor(p.tx).map((f) => { const now = p.tx[f.key]; return as({ id: f.key, key: f.key, name: f.name, says: f.says, now: "min" in f ? Number(now) : String(now), ...("min" in f ? { min: f.min, max: f.max, step: f.step, unit: f.unit, usual: Number(now) } : { pick: f.pick(p.tx), usual: String(now) }) } as Slot & { key: string; now: Value }, "Transmitter"); });
  const a = p.ant, s = shapeOf(a), e = sizes(s, a.hz, a.set), usual = sizes(s, a.hz), kinds = Object.fromEntries([...(a.shape ? [["own", "A shape of its own"]] : []), ...startsAt(a.hz).map((x) => [x.id, x.name]), ...(startFor(a) && !startsAt(a.hz).some((x) => x.id === a.start) ? [[a.start, startFor(a)!.name]] : [])]);
  return [as({ id: "frequency", key: "frequency", name: "Frequency", says: "What it's tuned to. Changing it tunes it again", min: LOW / 1e6, max: HIGH / 1e6, step: 0.01, unit: "MHz", usual: a.hz / 1e6, now: round(a.hz / 1e6, 7) }, "Antenna"), as({ id: "covers", key: "covers", name: "Band to cover", says: "How wide a stretch of frequencies it has to be good over", min: 0, max: round((a.hz * 0.8) / 1e6, 4), step: 0.01, unit: "MHz", usual: a.band / 1e6, now: round(a.band / 1e6, 5) }, "Antenna"), as({ id: "kind", key: "kind", name: "Kind", says: "The shape it starts from. Changing it tunes the new one", pick: kinds, usual: a.start, now: a.start }, "Antenna"), as({ id: "cable_ohms", key: "cable_ohms", name: "Fed with", says: "The ohms it's tuned to look like. 50 is ordinary cable; anything else needs a balun or a transformer that turns one into the other", min: 10, max: 600, step: 1, unit: "Ω", usual: 50, now: a.ohms }, "Antenna"), as({ id: "country", key: "country", name: "Country", says: "Whose rules it has to keep", pick: { EU: "Europe and the UK", US: "United States" }, usual: "EU", now: a.where }, "Antenna"),
    ...s.sizes.map((z) => { const [lo, hi] = limits(s, e, z.id, usual), st = z.whole ? 1 : z.unit === "°" ? 0.5 : step(usual[z.id]); return as({ id: z.id, key: z.id, name: z.name, says: z.tells ?? "One of its sizes", min: z.whole ? Math.ceil(lo) : round(lo, 4), max: z.whole ? Math.floor(hi) : round(hi, 4), step: st, unit: z.unit ?? "mm", usual: round(usual[z.id], 5), now: round(e[z.id], 6) }, "Sizes"); })];
}
/** Turns settings. A new frequency or a new kind throws away the tuned sizes, except any the person set, and asks for it to be tuned again. */
export function turnRadio(p: RadioPlan, set: Record<string, Value>): RadioPlan {
  if (p.radio === "transmitter") return { ...p, tx: cleanTx({ ...p.tx, ...set }) }; let a: Ant = { ...p.ant, set: { ...p.ant.set } }, locked = p.locked; const num = (v: Value) => (Number.isFinite(Number(v)) ? Number(v) : undefined), again = () => { const s = shapeOf(a); a.set = Object.fromEntries(Object.entries(a.set).filter(([k]) => { const z = s.sizes.find((q) => q.id === k); return z && (locked.includes(k) || z.whole); })); a.tune = true; };
  if (set.kind !== undefined && String(set.kind) !== a.start && (startOf(String(set.kind)) || (set.kind === "own" && a.shape))) { const s = startOf(String(set.kind)); const ids = new Set(shapeOf(a).sizes.map((z) => z.id)); locked = locked.filter((k) => !ids.has(k)); a = { ...a, start: String(set.kind), shape: undefined, set: {}, tune: true }; if (s && !locked.includes("cable_ohms")) a.ohms = ownOhms(s.shape, a.hz, s.traits.wide); }
  const f = set.frequency !== undefined ? num(set.frequency) : undefined; if (f !== undefined && Math.abs(f * 1e6 - a.hz) > 1) { const share = a.band / a.hz; a.hz = Math.min(HIGH, Math.max(LOW, f * 1e6)); if (set.covers === undefined) a.band = Math.min(a.band, share * a.hz); again(); } const c = set.covers !== undefined ? num(set.covers) : undefined; if (c !== undefined && Math.abs(c * 1e6 - a.band) > 1) { a.band = Math.min(a.hz * 0.8, Math.max(0, c * 1e6)); again(); } const o = set.cable_ohms !== undefined ? num(set.cable_ohms) : undefined; if (o !== undefined && o !== a.ohms) { a.ohms = Math.min(600, Math.max(10, o)); again(); } if (set.country === "EU" || set.country === "US") a.where = set.country;
  const s = shapeOf(a); for (const z of s.sizes) if (Object.hasOwn(set, z.id)) { const v = num(set[z.id]); if (v === undefined) continue; const [lo, hi] = limits(s, sizes(s, a.hz, a.set), z.id, sizes(s, a.hz)); a.set[z.id] = z.whole ? Math.round(Math.min(hi, Math.max(lo, v))) : Math.min(hi, Math.max(lo, v)); if (z.whole || z.fixed) a.tune = true; } if (!a.shape) delete a.shape; return { ...p, locked, ant: a };
}
/** The knob a word names, by its key or its name. */
export const knobNamed = (p: RadioPlan, word: string) => { const t = word.trim().toLowerCase(), l = radioKnobs(p); return l.find((k) => k.key.toLowerCase() === t) ?? l.find((k) => k.name.toLowerCase() === t); };

// ---- keeping what comes from outside in bounds ----
const hz = (v: unknown, or: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(HIGH, Math.max(LOW, n)) : or; }, one = <T extends string>(v: unknown, of: readonly T[]): T | undefined => of.find((x) => x === v);
export function cleanAnt(raw: unknown): Ant | null {
  if (!raw || typeof raw !== "object") return null; const r = raw as Record<string, unknown>, f = hz(r.hz, 0); if (!f) return null; let shape: Shape | undefined; const start = typeof r.start === "string" ? r.start : ""; if (start === "own") { try { shape = ownShape(r.shape, f); } catch { return null; } } else if (!startOf(start)) return null;
  const a: Ant = { hz: f, band: Math.min(f * 0.8, Math.max(0, Number(r.band) || 0)), start, ...(shape ? { shape } : {}), set: {}, ohms: Math.min(600, Math.max(10, Number(r.ohms) || 50)), where: one(r.where, ["EU", "US"] as const) ?? "EU" }, s = shapeOf(a); if (r.set && typeof r.set === "object") for (const z of s.sizes) { const v = (r.set as Record<string, unknown>)[z.id]; if (typeof v === "number" && Number.isFinite(v)) a.set[z.id] = v; }
  a.way = one(r.way, ["round", "one", "up"] as const); a.spin = one(r.spin, ["upright", "flat", "circular"] as const); a.made = one(r.made, ["wire", "printed"] as const); if (r.metal === true) a.metal = true; if (typeof r.gain === "number" && Number.isFinite(r.gain)) a.gain = Math.min(30, Math.max(-20, r.gain)); if (typeof r.biggest === "number" && r.biggest > 1 && r.biggest < 1e6) a.biggest = r.biggest; if (r.tune === true) a.tune = true; for (const k of ["way", "spin", "made"] as const) if (a[k] === undefined) delete a[k]; try { make(s, f, a.set); } catch { return null; } return a;
}
export { settle, type CableId, type ModId, type Place, type TxSet };
export const WAVE = (f: number) => (C0 / f) * 1000;
