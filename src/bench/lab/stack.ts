// Will it still fit when every part comes out a little wrong? What each way of making things holds, limits and fits, chains of sizes, and a walk through a real machine.
// Sizes are millimetres. "Nominal" marks a fair guess for the process, not a figure somebody published.
import { CALM } from "../machine/airparts";
import type { Built, Item } from "../machine/model";
import { BRUSHLESS } from "../machine/shelf";
import { box, disc, join, plate, rect, type Solid } from "../machine/solid";
import { STUFF } from "../machine/stuff";
import { add, clamp, cross, dot, euler, len, mul, sub, times, turned, unit, type Mat, type Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";

// ---- chance ----
/** Dice that roll the same way every time for the same seed, so an answer can be checked twice. */
export const dice = (seed = 1) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Share of a bell curve below z. Good to about 1 part in 10 million, tails included. */
export const below = (z: number): number => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + x / 2), c = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return z < 0 ? c / 2 : 1 - c / 2; };
export type Scatter = "normal" | "uniform" | "skewed";
/** One random miss: a bell with `give` at three sigma, flat across it, or a wedge piled against one end (a file stops as soon as it goes in). */
export const miss = (roll: () => number, give: number, how: Scatter = "normal", lean: 1 | -1 = 1): number => (how === "normal" ? (give / 3) * Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll()) : how === "uniform" ? give * (2 * roll() - 1) : lean * give * (2 * Math.sqrt(roll()) - 1));
/** Where those misses sit on average, and their standard deviation. */
export const sizeUp = (give: number, how: Scatter = "normal", lean: 1 | -1 = 1): [number, number] => (how === "normal" ? [0, give / 3] : how === "uniform" ? [0, give / Math.sqrt(3)] : [(lean * give) / 3, (give * Math.SQRT2) / 3]);
/** A chance in words. */
export const oneIn = (p: number): string => (p < 1e-6 ? "fewer than 1 in a million" : p < 0.095 ? `about 1 in ${Number((1 / p).toPrecision(2)).toLocaleString("en-GB")}` : p > 0.995 ? "nearly all" : `about ${Math.round(p * 100)} in 100`);

// ---- what each way of making things holds ----
export type Way = "print" | "yard" | "laser" | "waterjet" | "router" | "knife" | "handsaw" | "mitre" | "drill" | "bend" | "turn" | "weld" | "buy";
/** An outside size, a round hole, a square opening, a height off the bed or a sheet's thickness, or the distance between two features. */
export type What = "out" | "hole" | "pocket" | "high" | "place";
/** Your own printer, measured: how far off on average and how far either side, for each kind of size. */
export type Printer = Partial<Record<What | "small", [number, number]>>;
export type Holds = { name: string; /** Average miss (minus is small) and how far either side of it. */ at: (mm: number, what: What) => [number, number]; says: string; source?: string; nominal?: boolean };
const HUBS = "https://www.hubs.com/knowledge-base/dimensional-accuracy-3d-printed-parts/", GRGIC = "Grgić et al., Processes 2023, 11, 2810", PONOKO = "https://help.ponoko.com/en/articles/9358110-ponoko-manufacturing-standards", SEND = "https://sendcutsend.com/materials/carbon-fiber/";
/** Drills cut over their size: Machinery's Handbook, 31st edition, p. 962. Drill, usual oversize, and the spread of the averages, mm. */
const DRILLED: [number, number, number][] = [[1.6, 0.038, 0.013], [3.2, 0.076, 0.045], [6.35, 0.102, 0.051], [12.7, 0.127, 0.064], [19, 0.127, 0.064], [25.4, 0.178, 0.064]];
const drilled = (mm: number): [number, number] => { const i = clamp(DRILLED.findIndex((r) => r[0] >= mm), 1, DRILLED.length - 1), [a, b] = [DRILLED[i - 1], DRILLED[i]], f = mm > 25.4 ? 1 : clamp((mm - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])]; };
export const HOLDS: Record<Way, Holds> = {
  print: { name: "3D printed", at: (mm, what) => (what === "hole" ? (mm < 3 ? [-0.35, 0.15] : [-0.25, 0.15]) : what === "pocket" ? [-0.1, Math.max(0.15, mm * 0.005)] : what === "high" ? [0, 0.2] : [0, Math.max(what === "place" ? 0.1 : 0.2, mm * 0.005)]), says: "Round holes come out 0.1 to 0.45 mm small, worst below 3 mm. Outsides hold about 0.2 mm or half a per cent. Heights land on a whole layer. Square pockets lose less than round ones (nominal).", source: `${GRGIC} (45 mm hole 0.20 small; IT9 to IT14 overall); ${HUBS} (half a per cent; a print shop only promises 0.5 mm)` },
  yard: { name: "Cut to size by the yard", at: (mm, what) => (what === "hole" ? drilled(mm) : what === "place" ? [0, 0.5] : what === "high" ? [0, 0.3] : [0, 1]), says: "A timber yard's saw holds about a millimetre. Have matching pieces cut off one setting, and they'll match each other far better than that.", nominal: true },
  laser: { name: "Laser cut", at: (_, what) => (what === "high" ? [0, 0.2] : [0, 0.12]), says: "Holds 0.12 mm if the shop allows for the width of the beam. Cut straight on the line, holes grow and outsides shrink by about 0.2 mm. Edges lean up to 2 degrees, and a 3 mm sheet can be 0.2 mm out.", source: `${PONOKO}; https://www.pololu.com/docs/0J24/all; https://proleantech.com/designing-for-laser-cutting/` },
  waterjet: { name: "Waterjet or service cut", at: (_, what) => (what === "high" ? [0, 0.2] : [0, 0.23]), says: "Holds 0.23 mm in carbon plate. Nothing narrower than about 0.8 mm can be cut out.", source: SEND },
  router: { name: "Router cut", at: (_, what) => (what === "high" ? [0, 0.2] : [0, 0.15]), says: "Holds about 0.15 mm on a stiff machine. Inside corners keep the radius of the cutter.", nominal: true },
  knife: { name: "Knife or hot wire", at: (mm) => [0, Math.max(0.5, mm * 0.003)], says: "Half a millimetre with a good template. Foam gives, so it matters less.", nominal: true },
  handsaw: { name: "Hand sawn", at: () => [0, 1], says: "One millimetre with a knife line and care. Cut long and plane to the line.", nominal: true },
  mitre: { name: "Mitre saw", at: () => [0, 0.5], says: "Half a millimetre, and pieces cut against one stop match each other far better than that.", nominal: true },
  drill: { name: "Drilled", at: (mm, what) => (what === "place" ? [0, 0.5] : drilled(mm)), says: "Holes come out 0.04 to 0.18 mm over the drill. By hand from a punch mark, the middle lands within about 0.5 mm (nominal).", source: "Machinery's Handbook, 31st edition, p. 962" },
  bend: { name: "Bent sheet", at: (mm) => [0, mm > 100 ? 0.76 : 0.38], says: "0.38 mm across one bend, 0.76 mm across several, and within 1 degree.", source: PONOKO },
  turn: { name: "Turned", at: (mm) => [0, grade(clamp(mm, 0.5, 400), 10) / 2], says: "A hobby lathe holds about IT10 without trying hard.", nominal: true },
  weld: { name: "Welded", at: (mm) => [0, Math.max(1, mm * 0.002)], says: "Welds pull as they cool. Allow a millimetre and drill afterwards.", nominal: true },
  buy: { name: "Bought", at: () => [0, 0.1], says: "Moulded cases hold about 0.1 mm. Check with calipers before cutting anything to suit.", nominal: true },
};
/** How a size will land. Hand it your own printer's figures if you've measured them. */
export const holds = (way: Way, mm: number, what: What = "out", mine?: Printer): { off: number; give: number } => { const own = way === "print" ? ((what === "hole" && mm < 3 ? mine?.small : undefined) ?? mine?.[what]) : undefined, [off, give] = own ?? HOLDS[way].at(mm, what); return { off, give }; };
/** Which of those ways an item is made. */
/** The longest side of a board, mm. */
const longest = (i: Item): number => { const s = i.bits[0]?.s; return s?.k === "plate" ? Math.max(...[0, 1].map((k) => Math.max(...s.line.map((p) => p[k])) - Math.min(...s.line.map((p) => p[k])))) : s?.k === "box" ? Math.max(...s.size) : 0; };
export const wayOf = (i: Item): Way => (i.how === "buy" ? "buy" : (i.mat === "ply" || i.mat === "mdf") && longest(i) > 600 ? "yard" : i.how === "print" ? "print" : i.how === "saw" ? "mitre" : i.how === "weld" ? "weld" : i.how === "turn" ? "turn" : i.mat === "carbon" ? "waterjet" : i.mat === "epp" || i.mat === "sheeted" || i.how === "sew" ? "knife" : i.mat === "poly" || i.mat === "hdpe" ? "router" : "laser");

// ---- ISO 2768: sizes with no tolerance written on them ----
const UPTO = [3, 6, 30, 120, 400, 1000, 2000, 4000];
/** Plus or minus, mm, up to each size above. From ISO 2768-1:1989 by way of amesweb.info; a 2026 edition exists that wasn't read. */
export const GENERAL = { f: [0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, NaN], m: [0.1, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2], c: [0.2, 0.3, 0.5, 0.8, 1.2, 2, 3, 4], v: [NaN, 0.5, 1, 1.5, 2.5, 4, 6, 8] };
/** What a plain size may be out by: f fine, m medium, c coarse, v very coarse. Nothing where the standard gives nothing. */
export const general = (mm: number, cls: keyof typeof GENERAL = "m"): number | undefined => { const i = mm < 0.5 ? -1 : UPTO.findIndex((u) => mm <= u), g = GENERAL[cls][i]; return g === undefined || Number.isNaN(g) ? undefined : g; };

// ---- ISO 286: limits and fits ----
const STEP = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400];
/** Widths of the grades in micrometres, one for each size step. */
const IT: Record<number, number[]> = { 5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25], 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36], 7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57], 8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89], 9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140], 10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230], 11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360], 12: [100, 120, 150, 180, 210, 250, 300, 350, 400, 460, 520, 570], 13: [140, 180, 220, 270, 330, 390, 460, 540, 630, 720, 810, 890], 14: [250, 300, 360, 430, 520, 620, 740, 870, 1000, 1150, 1300, 1400] };
/** How far each letter stands off the nominal size: down for d to h, up for k to p. The d, e and m rows are from memory. */
const OFF: Record<string, number[]> = { d: [20, 30, 40, 50, 65, 80, 100, 120, 145, 170, 190, 210], e: [14, 20, 25, 32, 40, 50, 60, 72, 85, 100, 110, 125], f: [6, 10, 13, 16, 20, 25, 30, 36, 43, 50, 56, 62], g: [2, 4, 5, 6, 7, 9, 10, 12, 14, 15, 17, 18], h: Array(12).fill(0), k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4], m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21], n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37], p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62] };
const stepOf = (mm: number) => { const i = STEP.findIndex((s) => mm <= s); if (!(mm > 0) || i < 0) throw new Error(`${mm} mm is outside the table. It runs from 0 to 400 mm.`); return i; };
/** Width of a tolerance grade, mm: grade(25, 7) is 0.021. */
export const grade = (mm: number, it: number): number => { const row = IT[it]; if (!row) throw new Error(`There's no IT${it} here. Use 5 to 14.`); return row[stepOf(mm)] / 1000; };
/** The same from the standard's own formula, before it rounds. A cross-check on the table. */
export const gradeSum = (mm: number, it: number): number => { const i = stepOf(mm), D = Math.sqrt((i ? STEP[i - 1] : 1) * STEP[i]); return ((0.45 * Math.cbrt(D) + 0.001 * D) * { 5: 7, 6: 10, 7: 16, 8: 25, 9: 40, 10: 64, 11: 100, 12: 160, 13: 250, 14: 400 }[it]!) / 1000; };
/** How far over and under the nominal size a class may come out, mm. Capitals are holes, small letters shafts: limits(25, "H7") is 0 to +0.021. */
export function limits(mm: number, cls: string): { lo: number; hi: number } {
  const [, letter = "", n = ""] = /^([a-z]{1,2})(\d{1,2})$/i.exec(cls.trim()) ?? [], it = Number(n), low = letter.toLowerCase(), hole = letter !== low, i = stepOf(mm), t = Math.round(grade(mm, it || 0) * 1000), um = (lo: number, hi: number) => ({ lo: lo / 1000, hi: hi / 1000 });
  if (low === "js") return um(-t / 2, t / 2);
  const o = OFF[low]?.[i]; if (o === undefined) throw new Error(`Class ${cls} isn't in this table. It knows D to P and d to p.`);
  if ("defgh".includes(low)) return hole ? um(o, o + t) : um(-o - t, -o);
  if (!hole) { const lo = low === "k" && it > 7 ? 0 : o; return um(lo, lo + t); }
  // Tight holes borrow a little from the next grade down, so a hole and shaft pair the same way round. N wider than 8 simply starts at nothing.
  if (low === "n" && it > 8 && i > 0) return um(-t, 0);
  if (it > (low === "p" ? 7 : 8) || i > 9 || it < 6) throw new Error(`Class ${cls} at ${mm} mm isn't in this table.`);
  const hi = -o + (i > 0 ? t - Math.round(grade(mm, it - 1) * 1000) : 0); return um(hi - t, hi);
}
const mm2 = (v: number) => (Math.abs(v) < 0.005 ? "0" : v.toFixed(2).replace("-", "−"));
export type Pair = { /** Least and most room, mm. Minus is squeeze. */ least: number; most: number; kind: "loose" | "either" | "press"; hole: { lo: number; hi: number }; shaft: { lo: number; hi: number }; says: string };
/** What a fit like "H7/g6" gives at this size. */
export function pair(mm: number, fit: string): Pair {
  const [h, s] = fit.split("/"), hole = limits(mm, h), shaft = limits(mm, s ?? ""), least = hole.lo - shaft.hi, most = hole.hi - shaft.lo, kind = least >= -1e-9 ? "loose" : most <= 1e-9 ? "press" : "either", um = (v: number) => `${Math.abs(v).toFixed(3)} mm`;
  return { least, most, kind, hole, shaft, says: kind === "loose" ? `Always goes in, with ${um(least)} to ${um(most)} to spare.` : kind === "press" ? `Always tight, by ${um(most)} to ${um(least)}. Press it, or warm the outside part.` : `Anything from ${um(least)} tight to ${um(most)} loose. Expect a light tap.` };
}
/** The fits worth knowing, loosest first. */
export const FITS: { fit: string; name: string; use: string }[] = [
  { fit: "H9/d9", name: "Loose running", use: "Shafts that must never bind, dirty or badly lined up" }, { fit: "H8/f7", name: "Running", use: "A shaft turning in a plain, oiled bush" }, { fit: "H7/g6", name: "Sliding", use: "Slides and turns by hand with no play you can feel" },
  { fit: "H7/h6", name: "Snug", use: "Goes together by hand, locates well, comes apart again" }, { fit: "H7/k6", name: "Light tap", use: "Gears and pulleys held by a key, bearings on shafts" }, { fit: "H7/n6", name: "Firm tap", use: "Parts that should stay put but may have to come off" }, { fit: "H7/p6", name: "Press", use: "Bushes and dowels that stay in for good" },
];
/** The same as a finding: how many in a hundred come out the way you want, loose or tight, if sizes land round the middle of their limits. */
export function fitUp(mm: number, fit: string, want?: "loose" | "press"): Finding & { pair: Pair } {
  const share = (p: Pair, aim: string) => { const z = (p.least + p.most) / 2 / Math.hypot((p.hole.hi - p.hole.lo) / 6, (p.shaft.hi - p.shaft.lo) / 6); return 100 * below(aim === "loose" ? z : -z); }, p = pair(mm, fit), aim = want ?? (p.least + p.most < 0 ? "press" : "loose"), got = share(p, aim), size = (r: { lo: number; hi: number }) => `${(mm + r.lo).toFixed(3)} to ${(mm + r.hi).toFixed(3)} mm`;
  const other = (aim === "loose" ? [...FITS].reverse() : FITS).find((f) => share(pair(mm, f.fit), aim) >= 99);
  return { ...finding({ id: `fit-${mm}-${fit.toLowerCase().replace("/", "-")}`, name: `${mm} mm ${fit}`, value: got, limit: 99, unit: "in 100", better: "more", says: `${p.says} ${got > 99.95 ? "All of them come" : `About ${got < 1 ? got.toFixed(1) : Math.round(got)} in 100 come`} out ${aim === "loose" ? "loose" : "tight"}.`, how: "Limits from the ISO 286 tables, with sizes spread evenly round the middle of them", sums: [["Hole", size(p.hole)], ["Shaft", size(p.shaft)], ["Room", `${mm2(p.least)} to ${mm2(p.most)} mm`]],
    fixes: got < 99 && other ? [{ says: `Use ${other.fit}: ${other.use.replace(/^./, (x) => x.toLowerCase())}`, change: { fit: other.fit }, margin: share(pair(mm, other.fit), aim) / 99 }] : [], source: "ISO 286-1 and ISO 286-2", limits: "Turned and ground metal. Printed and laser-cut parts can't hold sizes this fine." }), pair: p };
}
/** Metric screws: smallest and largest outside diameter (6g), and the hole for a close, a normal and a loose fit. M6 and M8 outsides are from memory. */
export const SCREW: Record<number, { least: number; most: number; close: number; normal: number; loose: number }> = { 2: { least: 1.886, most: 1.981, close: 2.2, normal: 2.4, loose: 2.6 }, 2.5: { least: 2.38, most: 2.48, close: 2.7, normal: 2.9, loose: 3.1 }, 3: { least: 2.874, most: 2.98, close: 3.2, normal: 3.4, loose: 3.6 }, 4: { least: 3.838, most: 3.978, close: 4.3, normal: 4.5, loose: 4.8 }, 5: { least: 4.826, most: 4.976, close: 5.3, normal: 5.5, loose: 5.8 }, 6: { least: 5.794, most: 5.974, close: 6.4, normal: 6.6, loose: 7 }, 8: { least: 7.76, most: 7.972, close: 8.4, normal: 9, loose: 10 } };

// ---- chains of sizes ----
export type Size = { name: string; mm: number; /** 1 opens the gap, -1 closes it. Other numbers for levers and angles. */ way: number; plus: number; minus?: number; /** Lands this far off its drawn size on average. */ off?: number; spread?: Scatter; /** Which end a skewed size piles up at. */ lean?: 1 | -1; /** Can't be changed: it's bought. */ fixed?: boolean };
export type Chain = { id?: string; name: string; sizes: Size[]; /** The gap has to stay between these. */ least?: number; most?: number };
export type Fix = NonNullable<Finding["fixes"]>[number];
export type Stack = { /** The gap as drawn. */ gap: number; /** Where it lands on average. */ mean: number; sd: number; worst: [number, number]; rss: [number, number]; /** Who causes the spread, biggest first. */ shares: { name: string; share: number }[]; /** Chance of ending too small, too big, or either, from the bell curve. */ short: number; long: number; fails: number; runs?: { tries: number; short: number; long: number; fails: number; mean: number; sd: number; lo: number; hi: number; bars: [number, number][] }; fixes: Fix[] };
/** Adds up a chain: worst case, root-sum-square, and as many pretend assemblies as you ask for. */
export function stack(c: Chain, o: { tries?: number; seed?: number } = {}): Stack {
  const { least = 0, most = Infinity } = c, { tries = 40000, seed = 1 } = o, rows = c.sizes.map((s) => { const minus = s.minus ?? s.plus, T = (s.plus + minus) / 2, [lean, sd] = sizeUp(T, s.spread, s.lean); return { s, T, mid: s.mm + (s.off ?? 0) + (s.plus - minus) / 2, lean, sd }; });
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0), gap = sum((r) => r.s.way * r.s.mm), mid = sum((r) => r.s.way * r.mid), wide = sum((r) => Math.abs(r.s.way) * r.T), root = Math.sqrt(sum((r) => (r.s.way * r.T) ** 2)), mean = sum((r) => r.s.way * (r.mid + r.lean)), va = sum((r) => (r.s.way * r.sd) ** 2), sd = Math.sqrt(va);
  const short = sd ? below((least - mean) / sd) : mean < least ? 1 : 0, long = most === Infinity ? 0 : sd ? below((mean - most) / sd) : mean > most ? 1 : 0;
  const shares = rows.map((r) => ({ name: r.s.name, share: va ? (r.s.way * r.sd) ** 2 / va : 0 })).sort((a, b) => b.share - a.share);
  let runs: Stack["runs"];
  if (tries > 0) {
    const roll = dice(seed), got = new Float64Array(tries); let a = 0, a2 = 0, few = 0, over = 0;
    for (let n = 0; n < tries; n++) { let g = 0; for (const r of rows) g += r.s.way * (r.mid + miss(roll, r.T, r.s.spread, r.s.lean)); got[n] = g; a += g; if (g < least) few++; else if (g > most) over++; }
    a /= tries; for (const g of got) a2 += (g - a) ** 2; got.sort(); const lo = got[0], hi = got[tries - 1], w = (hi - lo) / 40 || 1, bars = Array.from({ length: 41 }, (_, i): [number, number] => [lo + i * w, 0]); for (const g of got) bars[Math.min(40, Math.round((g - lo) / w))][1] += 1 / tries;
    runs = { tries, short: few / tries, long: over / tries, fails: (few + over) / tries, mean: a, sd: Math.sqrt(a2 / (tries - 1)), lo: got[Math.floor(tries * 0.00135)], hi: got[Math.min(tries - 1, Math.ceil(tries * 0.99865))], bars };
  }
  return { gap, mean, sd, worst: [mid - wide, mid + wide], rss: [mid - root, mid + root], shares, short, long, fails: short + long, runs, fixes: cures(rows, { least, most, mean, sd }) };
}
/** What to change to bring the gap home, worked out rather than hinted at: move a size, tighten the one that matters, or tighten the lot. */
function cures(rows: { s: Size; T: number; sd: number }[], g: { least: number; most: number; mean: number; sd: number }): Fix[] {
  const { least, most, mean, sd } = g, out: Fix[] = [], free = rows.filter((r) => !r.s.fixed && r.s.way), after = (m: number, s: number) => Math.min(m - least, most - m) / Math.max(1e-9, 3 * s), room = Math.min(mean - least, most - mean); if (!free.length || !sd) return out;
  const pinch = most - least < 6 * sd, need = pinch ? (least + most) / 2 - mean : mean < least + 3 * sd ? least + 3 * sd - mean : mean > most - 3 * sd ? most - 3 * sd - mean : 0, big = [...free].sort((a, b) => Math.abs(b.s.way * b.sd) - Math.abs(a.s.way * a.sd))[0], mover = free[0];
  // Rounded outwards to a twentieth, so the answer still does the job. A narrow window has one best size, so that's given to a hundredth, or the advice would never settle.
  if (Math.abs(need) > (pinch ? 0.02 : 0.01)) { const by = need / mover.s.way, d = pinch ? Math.round(by * 100) / 100 : (Math.sign(by) * Math.ceil(Math.abs(by) * 20 - 1e-6)) / 20, to = mover.s.mm + d; out.push({ says: `Make ${mover.s.name} ${mm2(to)} mm, ${mm2(Math.abs(d))} ${d > 0 ? "bigger" : "smaller"}`, change: { [mover.s.name]: Number(to.toFixed(3)) }, margin: after(mean + d * mover.s.way, sd) }); }
  if (room > 0 && room < 3 * sd) {
    const rest = sd ** 2 - (big.s.way * big.sd) ** 2, left = (room / 3) ** 2 - rest;
    const T = left > 0 ? (big.T * Math.sqrt(left)) / Math.abs(big.s.way * big.sd) : 0; if (T > big.T * 0.25) { out.push({ says: `Hold ${big.s.name} to ±${T.toFixed(2)} mm instead of ±${big.T.toFixed(2)}`, change: { [`${big.s.name}, plus or minus`]: Number(T.toFixed(3)) }, margin: 1 }); }
    else if (left <= 0 && free.length > 1) { const loose = free.reduce((a, r) => a + (r.s.way * r.sd) ** 2, 0), k2 = ((room / 3) ** 2 - (sd ** 2 - loose)) / loose; if (k2 > 0) out.push({ says: `Hold all ${free.length} sizes you make to ${Math.round(Math.sqrt(k2) * 100)}% of what they're allowed now. Tightening ${big.s.name} alone isn't enough`, change: Object.fromEntries(free.map((r) => [`${r.s.name}, plus or minus`, Number((r.T * Math.sqrt(k2)).toFixed(3))])), margin: 1 }); }
  }
  // Care spent where it does nothing: opened to twice as wide, the whole gap spreads by under a twentieth more.
  const idle = free.filter((r) => (r.s.way * r.sd) ** 2 / sd ** 2 < 0.03); if (idle.length && room >= 3 * sd) { const wider = Math.sqrt(sd ** 2 + 3 * idle.reduce((a, r) => a + (r.s.way * r.sd) ** 2, 0)); out.push({ says: `${idle.map((r) => r.s.name).join(" and ")} can be twice as rough. The gap would only spread ${mm2(3 * (wider - sd))} mm more`, change: Object.fromEntries(idle.map((r) => [`${r.s.name}, plus or minus`, Number((r.T * 2).toFixed(3))])), margin: after(mean, wider) }); }
  return out;
}
/** The same as a finding. The spread is three sigma; the room is what's left before it jams or rattles. */
export function stackUp(c: Chain, o: { tries?: number; seed?: number } = {}): Finding & { stack: Stack } {
  const s = stack(c, o), { least = 0, most = Infinity } = c, fails = s.runs?.fails ?? s.fails, room = Math.min(s.mean - least, most - s.mean), top = s.shares[0];
  return { ...finding({ id: `stack-${c.id ?? c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name: c.name, value: 3 * s.sd, limit: room, unit: "mm", better: "less", says: `Drawn at ${mm2(s.gap)} mm, it lands between ${mm2(s.rss[0])} and ${mm2(s.rss[1])}, and ${mm2(s.worst[0])} to ${mm2(s.worst[1])} if every part is at its worst. ${fails ? `${oneIn(fails).replace(/^./, (x) => x.toUpperCase())} won't go together.` : "None of the ones tried failed."} ${top.name} causes ${Math.round(top.share * 100)}% of the spread.`,
    how: `${c.sizes.length} sizes added up three ways: worst case, root-sum-square, and ${s.runs ? `${s.runs.tries.toLocaleString("en-GB")} pretend assemblies` : "a bell curve"}`, sums: [["As drawn", `${mm2(s.gap)} mm`], ["Worst case", `${mm2(s.worst[0])} to ${mm2(s.worst[1])} mm`], ["Root-sum-square", `${mm2(s.rss[0])} to ${mm2(s.rss[1])} mm`], ["Must stay between", `${mm2(least)} and ${most === Infinity ? "any size" : `${mm2(most)} mm`}`], ...s.shares.map((x): [string, string] => [`Spread from ${x.name}`, `${Math.round(x.share * 100)}%`])],
    fixes: s.fixes, limits: "Every size is taken to miss on its own. Parts from one batch or one printer tend to miss the same way.", ...(s.runs ? { plots: [{ name: "Where the gap lands", x: "Gap, mm", y: "Share", lines: [{ name: "Assemblies", at: s.runs.bars }], marks: [{ x: least, says: "Jams" }, ...(most === Infinity ? [] : [{ x: most, says: "Too loose" }])] }] } : {}) }), stack: s };
}

// ---- a print to measure your printer with ----
/** A plate of holes with a square window, and a stepped peg to try in it. Flat on the bed, no supports, about 20 minutes. */
export const testPiece = (): { name: string; s: Solid }[] => [
  { name: "Test plate", s: plate(rect(100, 46, 4), 6, [...[3, 4, 5, 6, 8, 10, 12].map((d, i) => disc(d / 2, 48, [-44, -36, -27, -17, -5.5, 8, 24][i], 13)), rect(20, 20, 0, -30, -9)]) },
  { name: "Stepped peg", s: join(...[19.5, 19.6, 19.7, 19.8, 19.9, 20].map((w, i) => box(w, w, 5, [0, 0, 27.5 - i * 5]))) },
];
export const TEST_PRINT = [
  "Print the plate and the peg in the plastic, nozzle and layer height you'll use for the real thing. A different spool counts as a different printer.",
  "Let them cool, trim the first layer's squashed edge with a knife, and measure with calipers. Measure each hole twice, at right angles, and take the smaller.",
  "Push the peg into the square window, narrow end first. The first step that goes in by hand and doesn't fall through tells you the gap to draw for a pocket.",
  "Holes small all over by the same amount: set the slicer's hole expansion to half of it. Outsides big as well: fix the flow first, then measure again.",
  "Holes good along one axis and small along the other: tighten the belts before changing any settings.",
];
export type Measured = { what: What; asked: number; got: number };
/** Turns what the calipers said into figures the rest of this file can use, and what to change in the slicer. */
export function tune(read: Measured[]): { printer: Printer; says: string[] } {
  const printer: Printer = {}, says: string[] = [], WORDS: Record<string, string> = { hole: "Round holes", small: "Holes under 3 mm", pocket: "Square openings", out: "Outsides", high: "Heights", place: "Spacings" };
  for (const k of ["hole", "small", "pocket", "out", "high", "place"] as const) {
    const on = read.filter((r) => (r.what === "hole" && r.asked < 3 ? "small" : r.what) === k).map((r) => r.got - r.asked); if (!on.length) continue;
    const off = on.reduce((a, v) => a + v, 0) / on.length, give = Math.max(0.05, ...on.map((v) => Math.abs(v - off))); printer[k] = [Number(off.toFixed(3)), Number(give.toFixed(3))];
    says.push(`${WORDS[k]} come out ${Math.abs(off) < 0.03 ? "right" : `${mm2(Math.abs(off))} mm ${off < 0 ? "small" : "big"}`}, give or take ${give.toFixed(2)}.${k === "hole" && off < -0.03 ? ` Set hole expansion to ${mm2(-off / 2)} mm.` : k === "out" && off > 0.05 ? " Lower the flow a little before touching anything else." : ""}`);
  }
  return { printer, says };
}

// ---- reading a machine ----
export type Verdict = "goes in by hand" | "needs sanding" | "rattles" | "won't go" | "turns freely" | "may rub" | "hits";
export type Fit = { what: string; a: string; b: string; count: number; /** Room across, both sides together, as drawn. */ drawn: number; /** Where it lands 19 times in 20. */ likely: [number, number]; verdict: Verdict; /** Chance it's too tight, or too loose. */ tight: number; loose: number; todo?: string; items: string[]; chain: Chain };
type Mesh = { p: Float64Array; n: Float64Array; count: number; lo: Vec; hi: Vec };
type Spot = { R: Mat; t: Vec };
const spotOf = (b: Built, i: Item): Spot => { const l = b.rest[i.link]; return { R: times(l.turn, euler(i.turn)), t: add(l.at, turned(l.turn, i.at)) }; };
const col = (R: Mat, k: number): Vec => [R[k], R[k + 3], R[k + 6]];
/** An item's triangles where it really sits. `only` keeps the walls of one piece of it, given by `neck`. */
type Neck = { lo: Vec; hi: Vec; /** Which way it goes in. */ k: number };
function meshOf(b: Built, n: number, bits?: number[], only?: Neck): Mesh {
  const item = b.m.items[n], { R, t } = spotOf(b, item), use = b.shapes[n].filter((_, i) => (bits ? bits.includes(i) : item.how === "buy" || i === 0)).map((s) => (only ? { positions: s.positions, triangles: s.triangles.filter((_, i, all) => { const at = (c: number, k: number) => s.positions[all[i - (i % 3) + c] * 3 + k], z = [0, 1, 2].map((c) => at(c, only.k)); return Math.max(...z) - Math.min(...z) > 0.02 && [0, 1, 2].every((c) => [0, 1, 2].every((k) => at(c, k) > only.lo[k] - 0.02 && at(c, k) < only.hi[k] + 0.02)); }) } : s)), count = use.reduce((a, s) => a + s.triangles.length / 3, 0), p = new Float64Array(count * 9), q = new Float64Array(count * 3), lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; let k = 0;
  for (const s of use) for (let f = 0; f < s.triangles.length; f += 3, k++) {
    for (let c = 0; c < 3; c++) { const v = s.triangles[f + c] * 3, x = s.positions[v], y = s.positions[v + 1], z = s.positions[v + 2]; for (let a = 0; a < 3; a++) { const w = R[a * 3] * x + R[a * 3 + 1] * y + R[a * 3 + 2] * z + t[a]; p[k * 9 + c * 3 + a] = w; if (w < lo[a]) lo[a] = w; if (w > hi[a]) hi[a] = w; } }
    const o = k * 9, u: Vec = [p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2]], v: Vec = [p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2]], m = unit(cross(u, v)); q[k * 3] = m[0]; q[k * 3 + 1] = m[1]; q[k * 3 + 2] = m[2];
  }
  return { p, n: q, count, lo, hi };
}
const touching = (a: { lo: Vec; hi: Vec }, b: { lo: Vec; hi: Vec }, by: number) => [0, 1, 2].every((k) => a.lo[k] - by <= b.hi[k] && b.lo[k] - by <= a.hi[k]);
/** The triangles of `m` that come within `by` of a box. */
const close = (m: Mesh, at: { lo: Vec; hi: Vec }, by: number): number[] => { const out: number[] = []; for (let f = 0; f < m.count; f++) { let ok = true; for (let a = 0; a < 3 && ok; a++) { const x = m.p[f * 9 + a], y = m.p[f * 9 + 3 + a], z = m.p[f * 9 + 6 + a]; if (Math.min(x, y, z) > at.hi[a] + by || Math.max(x, y, z) < at.lo[a] - by) ok = false; } if (ok) out.push(f); } return out; };
/** Where a line from `o` along `d` crosses triangle f, or nothing. */
function crossing(m: Mesh, f: number, o: Vec, d: Vec): number | undefined {
  const i = f * 9, p = m.p, nx = m.n[f * 3], ny = m.n[f * 3 + 1], nz = m.n[f * 3 + 2], den = nx * d[0] + ny * d[1] + nz * d[2]; if (Math.abs(den) < 1e-9) return;
  const t = ((p[i] - o[0]) * nx + (p[i + 1] - o[1]) * ny + (p[i + 2] - o[2]) * nz) / den, x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
  for (let c = 0; c < 3; c++) { const a = i + c * 3, e = i + ((c + 1) % 3) * 3, ex = p[e] - p[a], ey = p[e + 1] - p[a + 1], ez = p[e + 2] - p[a + 2], qx = x - p[a], qy = y - p[a + 1], qz = z - p[a + 2]; if ((ey * qz - ez * qy) * nx + (ez * qx - ex * qz) * ny + (ex * qy - ey * qx) * nz < -1e-7) return; }
  return t;
}
/** Points spread evenly over some triangles, about `step` apart: rows along the longest edge. */
function* dots(m: Mesh, list: number[], step: number): Generator<{ p: Vec; n: Vec }> {
  for (const f of list) {
    const at = (c: number): Vec => [m.p[f * 9 + (c % 3) * 3], m.p[f * 9 + (c % 3) * 3 + 1], m.p[f * 9 + (c % 3) * 3 + 2]], edge = [0, 1, 2].map((c) => len(sub(at(c + 1), at(c)))), c = edge.indexOf(Math.max(...edge)), P = at(c), Q = at(c + 1), S = at(c + 2), n: Vec = [m.n[f * 3], m.n[f * 3 + 1], m.n[f * 3 + 2]], base = edge[c] || 1e-9, tall = len(cross(sub(Q, P), sub(S, P))) / base, rows = clamp(Math.ceil(tall / step), 1, 200);
    for (let r = 0; r < rows; r++) { const k = (r + 0.5) / rows, from = add(P, mul(sub(S, P), k)), to = add(Q, mul(sub(S, Q), k)), many = clamp(Math.ceil((base * (1 - k)) / step), 1, 200); for (let i = 0; i < many; i++) yield { p: add(from, mul(sub(to, from), (i + 0.5) / many)), n }; }
  }
}
type Face = { n: Vec; p: Vec; g: number; /** Which way the wall faces. */ w: Vec };
/** Every place where `a` looks straight at a face of `b` close by, and how far off it is. Minus means they overlap. */
function facing(a: Mesh, b: Mesh, reach: number, step: number, deep = 2.5): Face[] {
  const near = close(b, a, reach); if (!near.length) return []; const out: Face[] = [];
  for (const { p, n } of dots(a, close(a, b, reach), step)) {
    const o = sub(p, mul(n, deep)); let best = Infinity, at = 0;
    for (const f of near) { if (b.n[f * 3] * n[0] + b.n[f * 3 + 1] * n[1] + b.n[f * 3 + 2] * n[2] > -0.9) continue; const t = crossing(b, f, o, n); if (t !== undefined && t >= 0 && t <= deep + reach && Math.abs(t - deep) < Math.abs(best)) { best = t - deep; at = f; } }
    if (best < Infinity) out.push({ n, p, g: best, w: [b.n[at * 3], b.n[at * 3 + 1], b.n[at * 3 + 2]] });
  }
  return out;
}
const R2 = Math.SQRT1_2, AXES: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [R2, R2, 0], [R2, -R2, 0], [R2, 0, R2], [R2, 0, -R2], [0, R2, R2], [0, R2, -R2]];
const reachOf = (m: Mesh, d: Vec): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < m.p.length; i += 3) { const v = m.p[i] * d[0] + m.p[i + 1] * d[1] + m.p[i + 2] * d[2]; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
type Held = { axis: number; d: Vec; room: number; /** What it needs from wall to wall, and how far it's tilted in there. */ needs: number; tilt: number; /** The middle of it along `d`, and how far that is from the middle of the room. */ mid: number; off: number; /** Measured from corner to corner. */ corner?: boolean };
/** Room across along each axis that has a wall on both sides. Square things are judged on their three faces, round ones all the way round. */
const across = (a: Mesh, faces: Face[], R: Mat, round: boolean): Held[] => AXES.slice(0, round ? 9 : 3).flatMap((v, axis) => {
  const d = turned(R, v), flat = (f: Face) => Math.abs(dot(f.w, d)) > 0.9995, side = (s: number) => { const l = faces.filter((f) => dot(f.n, d) * s > 0.985), k = round ? [] : l.filter(flat); return (k.length > l.length / 2 ? k : l).reduce<Face | undefined>((a, f) => (!a || f.g < a.g ? f : a), undefined); }, up = side(1), down = side(-1); if (!up || !down) return []; // a mostly flat side goes by its flat part, and `corners` sees to the rest
  const mid = dot(add(up.p, down.p), d) / 2, off = (up.g - down.g) / 2, w = mul(up.w, -1), lean = dot(w, d), tilt = lean < 0.9995 && !round && dot(down.w, w) > 0.9995 ? (Math.acos(Math.min(1, lean)) * 180) / Math.PI : 0; if (!tilt) { const [lo, hi] = reachOf(a, d), needs = round ? hi - lo : dot(sub(up.p, down.p), d); return needs < (hi - lo) * 0.5 ? [] : [{ axis, d, room: up.g + down.g, needs, tilt, mid, off }]; }
  const [lo, hi] = reachOf(a, w), wide = dot(add(up.p, mul(up.n, up.g)), w) - dot(add(down.p, mul(down.n, down.g)), w); return [{ axis, d: w, room: wide - (hi - lo), needs: hi - lo, tilt, mid: (lo + hi) / 2, off: 0 }];
});
/** Room from corner to corner, if an opening with rounded corners closes in on a square part there before its sides do. The part is stood in the middle first. */
function corners(a: Mesh, b: Mesh, held: Held[]): Held | undefined {
  const [u, v, other] = held; if (!v || other || u.tilt || v.tilt) return; const out = unit(cross(u.d, v.d)), [lo, hi] = reachOf(a, out), near = close(b, a, 3).filter((f) => Math.abs(b.n[f * 3] * out[0] + b.n[f * 3 + 1] * out[1] + b.n[f * 3 + 2] * out[2]) < 0.1), best = [3, 3, 3, 3], seen = new Set<string>();
  for (let i = 0; i < a.p.length; i += 3) {
    const p: Vec = [a.p[i], a.p[i + 1], a.p[i + 2]], x = dot(p, u.d) - u.mid, y = dot(p, v.d) - v.mid; if ([[x, u.needs], [y, v.needs]].some(([q, w]) => Math.abs(q) > w / 2 + 0.05 || Math.abs(q) < w * 0.3)) continue; const key = p.map((q) => Math.round(q * 50)).join(); if (seen.has(key)) continue; seen.add(key);
    const q = add(add(p, add(mul(u.d, u.off), mul(v.d, v.off))), mul(out, ((lo + hi) / 2 - dot(p, out)) * 0.02)); let d = 3; for (const f of near) d = Math.min(d, offFace(b, f, q).d); if (d < 3) { const k = (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0); best[k] = Math.min(best[k], inside(b, q) ? -d : d); }
  }
  const room = Math.min(best[0] + best[3], best[1] + best[2]), sharp = u.room < 0 && v.room < 0 ? -Math.hypot(u.room, v.room) : Math.min(u.room, v.room); return room < sharp - 0.05 ? { axis: 9, d: unit(add(u.d, v.d)), room, needs: Math.hypot(u.needs, v.needs), tilt: 0, mid: 0, off: 0, corner: true } : undefined;
}
/** Drawn into the floor of an open pocket: how far it has to back out before the walls mean anything. */
const sunk = (faces: Face[], R: Mat): Vec | undefined => { for (const k of [0, 1, 2]) for (const s of [1, -1]) { const d = mul(col(R, k), s), g = Math.min(0, ...faces.filter((f) => dot(f.n, d) > 0.985).map((f) => f.g)); if (g < -0.25 && !faces.some((f) => dot(f.n, d) < -0.985)) return mul(d, g); } return; };
const moved = (m: Mesh, v: Vec): Mesh => ({ ...m, p: m.p.map((x, i) => x + v[i % 3]), lo: add(m.lo, v), hi: add(m.hi, v) });
/** How much of the best way out of `b` is blocked for `a`, from 0 to 1. It only has to travel its own length. */
function blocked(a: Mesh, b: Mesh, R: Mat, step: number): number {
  let best = 1; for (const k of [0, 1, 2]) for (const s of [1, -1]) {
    const d = mul(col(R, k), s), [lo, hi] = reachOf(a, d), far = hi - lo, path = { lo: [0, 1, 2].map((i) => Math.min(a.lo[i], a.lo[i] + d[i] * far)) as Vec, hi: [0, 1, 2].map((i) => Math.max(a.hi[i], a.hi[i] + d[i] * far)) as Vec }, near = close(b, path, 0), front: number[] = []; for (let f = 0; f < a.count; f++) if (a.n[f * 3] * d[0] + a.n[f * 3 + 1] * d[1] + a.n[f * 3 + 2] * d[2] > 0.5) front.push(f);
    let shut = 0, all = 0; for (const { p } of dots(a, front, step)) { all++; if (near.some((f) => { const t = crossing(b, f, p, d); return t !== undefined && t > 0.02 && t < far; })) shut++; } if (all) best = Math.min(best, shut / all);
  }
  return best;
}
/** The walls a line from a point leaves a solid by, less the ones it comes in by, or nothing if it runs through an edge or a corner, where the facets that meet there would be counted twice or not at all. */
const leaves = (m: Mesh, [px, py, pz]: Vec, [dx, dy, dz]: Vec): number | undefined => {
  const q = m.p; let n = 0; const side = (a: number, b: number) => { const ax = q[a] - px, ay = q[a + 1] - py, az = q[a + 2] - pz, bx = q[b] - px, by = q[b + 1] - py, bz = q[b + 2] - pz; return dx * (ay * bz - az * by) + dy * (az * bx - ax * bz) + dz * (ax * by - ay * bx); };
  for (let f = 0; f < m.count; f++) { const i = f * 9; if ((q[i] < px && q[i + 3] < px && q[i + 6] < px) || (q[i + 1] < py && q[i + 4] < py && q[i + 7] < py) || (q[i + 2] < pz && q[i + 5] < pz && q[i + 8] < pz)) continue; const u = side(i, i + 3), v = side(i + 3, i + 6), w = side(i + 6, i), lo = Math.min(u, v, w), hi = Math.max(u, v, w); if (lo < -1e-7 && hi > 1e-7) continue; const nx = m.n[f * 3], ny = m.n[f * 3 + 1], nz = m.n[f * 3 + 2], den = nx * dx + ny * dy + nz * dz; if (((q[i] - px) * nx + (q[i + 1] - py) * ny + (q[i + 2] - pz) * nz) * den < 0) continue; if (lo <= 1e-7 && hi >= -1e-7) return; n += den > 0 ? 1 : -1; }
  return n;
};
/** Lines to try, all of them up and away on three axes, so whatever is behind the point can be skipped. */
const LINES = ([[2, 1, 3], [1, 3, 1.3], [3, 1.7, 1], [1, 1.9, 4.1], [2.3, 3.1, 1.1]] as Vec[]).map(unit);
/** Is a point inside a solid? Pieces drawn over each other don't cancel out. */
const inside = (m: Mesh, p: Vec): boolean => { if ([0, 1, 2].some((k) => p[k] < m.lo[k] || p[k] > m.hi[k])) return false; for (const d of LINES) { const n = leaves(m, p, d); if (n !== undefined) return n > 0; } return false; };
/** How far a point is from triangle f, its edges included, and how far it's behind it. */
const offFace = (m: Mesh, f: number, p: Vec): { d: number; behind: number } => { const at = (c: number): Vec => { const i = f * 9 + (c % 3) * 3; return [m.p[i], m.p[i + 1], m.p[i + 2]]; }, n: Vec = [m.n[f * 3], m.n[f * 3 + 1], m.n[f * 3 + 2]], behind = dot(sub(at(0), p), n); return { behind, d: crossing(m, f, p, n) !== undefined ? Math.abs(behind) : Math.min(...[0, 1, 2].map((c) => { const a = at(c), e = sub(at(c + 1), a); return len(sub(p, add(a, mul(e, clamp(dot(sub(p, a), e) / (dot(e, e) || 1e-12), 0, 1))))); })) }; };
/** How far under a solid's skin a point lies, up to `most`. From inside a wall, the nearest bit of a round hole is often the edge between two of its flats. */
const under = (m: Mesh, p: Vec, most: number): number => { let d = most; for (const f of close(m, { lo: p, hi: p }, most)) { const g = offFace(m, f, p); if (g.behind >= 0 && g.d < d) d = g.d; } return d; };
/** How far a line from `p` along `d` runs before it meets a wall that faces it, starting `back` behind the point. */
const ahead = (m: Mesh, near: number[], p: Vec, d: Vec, back: number, far: number): number => { const o = sub(p, mul(d, back)); let g = Infinity; for (const f of near) { if (m.n[f * 3] * d[0] + m.n[f * 3 + 1] * d[1] + m.n[f * 3 + 2] * d[2] > -0.9) continue; const t = crossing(m, f, o, d); if (t !== undefined && t >= 0 && t - back < far && t - back < g) g = t - back; } return g; };

/** A tube whose hole comes out through the side of what it runs in: how far it stands out at worst, along how much of its length, and which way. */
function proud(b: Mesh, at: Spot, r: number, tall: number): { far: number; share: number; way: Vec } | undefined {
  const axis = col(at.R, 2), half = mul(axis, tall / 2), ends = [add(at.t, half), sub(at.t, half)], near = close(b, { lo: [0, 1, 2].map((k) => Math.min(ends[0][k], ends[1][k]) - r) as Vec, hi: [0, 1, 2].map((k) => Math.max(ends[0][k], ends[1][k]) + r) as Vec }, 16); let far = 0, bad = 0, all = 0, way: Vec = [0, 0, 1];
  for (let z = 6 - tall / 2; z < tall / 2 - 5; z += Math.max(6, tall / 40)) {
    const c = add(at.t, mul(axis, z)), four = ([[0, 1], [0, -1], [1, 1], [1, -1]] as const).map(([k, s]) => { const d = mul(col(at.R, k), s); return { d, e: col(at.R, 1 - k), wall: ahead(b, near, add(c, mul(d, r)), d, 2, 2.5) }; }); if (![0, 2].some((i) => four[i].wall < Infinity && four[i + 1].wall < Infinity)) continue; all++; let worst = 0;
    // No wall that way: look at the skin either side of the slot, and see how far the tube stands past it.
    for (const { d, e, wall } of four) if (wall === Infinity) for (const s of [1.4, -1.4]) { const t = ahead(b, near, add(add(c, mul(d, r + 14)), mul(e, s * r)), mul(d, -1), 0, 30) - 14; if (t > 0.3 && t < r * 2 && t > worst) { worst = t; if (t > far) { far = t; way = d; } } } if (worst) bad++;
  }
  return bad > all * 0.05 ? { far, share: bad / all, way } : undefined;
}

/** The round bar or tube a part is drawn as, however many wrappers it's in, and where its middle and axis are. */
const barOf = (s: Solid, up: Spot): { r: number; len: number; spot: Spot } | undefined => { const spot = { R: s.turn ? times(up.R, euler(s.turn)) : up.R, t: s.at ? add(up.t, turned(up.R, s.at)) : up.t }; return s.k === "rod" ? { r: s.r, len: s.len, spot } : (s.k === "join" || s.k === "cut") && s.of[0] ? barOf(s.of[0], spot) : undefined; };
/** Every rod in a part, such as the heads and threads of a set of screws. */
const rodsOf = (s: Solid, up: Spot): { r: number; len: number; spot: Spot }[] => { const spot = { R: s.turn ? times(up.R, euler(s.turn)) : up.R, t: s.at ? add(up.t, turned(up.R, s.at)) : up.t }; return s.k === "rod" ? [{ r: s.r, len: s.len, spot }] : s.k === "join" ? s.of.flatMap((x) => rodsOf(x, spot)) : s.k === "cut" && s.of[0] ? rodsOf(s.of[0], spot) : []; };
/** Panel parts have a rim that stops them falling through. The box round the piece that does go through, in the part's own frame, or nothing if there's no rim. */
function neck(s: Solid): Neck | undefined {
  const pieces = (s: Solid, up: Spot): { lo: Vec; hi: Vec; w: Vec }[] => { const R = s.turn ? times(up.R, euler(s.turn)) : up.R, t = s.at ? add(up.t, turned(up.R, s.at)) : up.t; if (s.k === "join") return s.of.flatMap((x) => pieces(x, { R, t })); if (s.k === "cut") return pieces(s.of[0], { R, t }); if (s.k !== "box" && s.k !== "rod") return []; const h: Vec = s.k === "box" ? mul(s.size, 0.5) : [s.r, s.r, s.len / 2], w = [0, 1, 2].map((k) => Math.abs(R[k * 3]) * h[0] + Math.abs(R[k * 3 + 1]) * h[1] + Math.abs(R[k * 3 + 2]) * h[2]) as Vec; return [{ lo: sub(t, w), hi: add(t, w), w }]; };
  const all = pieces(s, { R: euler([0, 0, 0]), t: [0, 0, 0] }), found = all.flatMap((p) => { const k = [0, 1, 2].find((k) => all.some((q) => q !== p && q.w[k] < 1.6 && p.w[k] > q.w[k] * 2 && [0, 1, 2].every((j) => j === k || q.w[j] > p.w[j] - 0.01))); return k === undefined ? [] : [{ ...p, k, big: p.w[0] * p.w[1] * p.w[2] }]; }); return found.sort((p, q) => q.big - p.big)[0];
}
const an = (n: number) => (/^(8|11|18)(\D|$)/.test(String(n)) ? "an" : "a");

// Round holes as they were written down, in the machine's frame.
type Hole = { item: number; at: Vec; axis: Vec; r: number; /** Across the flats: a drawn circle is really a polygon. */ wide: number; /** Where there's really a wall round it, along the axis from `at`. */ from: number; to: number };
const ringOf = (l: [number, number][]) => { const n = l.length, x = l.reduce((a, p) => a + p[0], 0) / n, y = l.reduce((a, p) => a + p[1], 0) / n, r = l.reduce((a, p) => a + Math.hypot(p[0] - x, p[1] - y), 0) / n; return n >= 8 && l.every((p) => Math.abs(Math.hypot(p[0] - x, p[1] - y) - r) < r * 0.02) ? { x, y, r, n } : undefined; };
const sides = (r: number) => Math.max(12, Math.min(48, Math.round((6 * Math.sqrt(r + 1)) / 2) * 4));
function holesIn(b: Built, item: number, mesh: Mesh): Hole[] {
  const out: Hole[] = [], base = spotOf(b, b.m.items[item]);
  const go = (s: Solid, up: Spot, cutting: boolean) => {
    const R = s.turn ? times(up.R, euler(s.turn)) : up.R, t = s.at ? add(up.t, turned(up.R, s.at)) : up.t, here = { R, t };
    if (s.k === "cut") s.of.forEach((x, i) => go(x, here, i ? !cutting : cutting)); else if (s.k === "join") s.of.forEach((x) => go(x, here, cutting)); else if (s.k === "both") go(s.of[0], here, cutting);
    else if (s.k === "plate" && !cutting) for (const h of s.holes ?? []) { const c = ringOf(h); if (c) out.push({ item, at: add(t, turned(R, [c.x, c.y, s.t / 2])), axis: col(R, 2), r: c.r, wide: 2 * c.r * Math.cos(Math.PI / c.n), from: -s.t / 2, to: s.t / 2 }); }
    else if (s.k === "rod" && cutting && s.r2 === undefined && s.r <= 16) {
      // Cutters run on past the material, so feel for the wall along the way.
      const n = s.n ?? sides(s.r), wide = 2 * s.r * Math.cos(Math.PI / n), axis = col(R, 2), ex = col(R, 0), ey = col(R, 1), near = close(mesh, { lo: [0, 1, 2].map((k) => t[k] - Math.abs(axis[k]) * s.len * 0.5 - s.r) as Vec, hi: [0, 1, 2].map((k) => t[k] + Math.abs(axis[k]) * s.len * 0.5 + s.r) as Vec }, 0.1), bit = Math.max(0.4, s.len / 160); let open: number | undefined;
      for (let z = -s.len / 2 + bit / 2; ; z += bit) { const past = z > s.len / 2, o = add(t, mul(axis, z)), wall = !past && [0.3, 1.5, 2.6, 3.7, 4.9, 5.9].filter((q) => { const d = add(mul(ex, Math.cos(q)), mul(ey, Math.sin(q))); return near.some((f) => { const h = crossing(mesh, f, o, d); return h !== undefined && h > wide / 2 - 0.03 && h < s.r + 0.03; }); }).length >= 5; if (wall && open === undefined) open = z - bit / 2; if (!wall && open !== undefined) { if (z - bit / 2 - open > 0.6) out.push({ item, at: t, axis, r: s.r, wide, from: open, to: z - bit / 2 }); open = undefined; } if (past) break; }
    }
  };
  go(b.m.items[item].bits[0].s, base, false); return out;
}
/** How far apart two lines run, for holes that should share a screw. */
const apart = (a: { at: Vec; axis: Vec }, p: Vec): number => { const d = sub(p, a.at); return len(sub(d, mul(a.axis, dot(d, a.axis)))); };

/** Things that go into other things: which piece of the drawing is the body, how true it's made, and the room it likes across. `through`: it goes through a panel, up to its rim. A star in `what` stands for the part's name. */
type Goes = { is: RegExp; what: string; bit: number; round?: boolean; through?: boolean; give: number; want: [number, number]; loose: string; reach?: number };
const GOES: Goes[] = [
  { is: /^servo-/, what: "Servo in its pocket", bit: 0, give: 0.1, want: [0, 1], loose: "A strip of tape on the servo takes up the slack" },
  { is: /^(lipo|liion|lfp|npf)/, what: "Battery in its bay", bit: 0, give: 0.5, want: [0.4, 5], loose: "Pack it with foam so it can't slide", reach: 3.5 },
  { is: /^cam-/, what: "Camera in its mount", bit: 0, give: 0.1, want: [0, 1.4], loose: "A dab of hot glue or tape holds it still" },
  { is: /^(button-|encoder|dc-jack)/, what: "*", bit: 1, round: true, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut holds it" },
  { is: /^(led-|light-ring)/, what: "*", bit: 0, round: true, through: true, give: 0.1, want: [0, 0.8], loose: "A drop of glue holds it" },
  { is: /^mx-switch/, what: "Key switch in its hole", bit: 0, give: 0.05, want: [0, 0.3], loose: "The clips won't bite. Glue it, or draw the hole smaller" },
  { is: /^estop/, what: "*", bit: 2, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut holds it" },
  { is: /^dc-inlet/, what: "*", bit: 3, through: true, give: 0.1, want: [0, 1.5], loose: "Its two screws hold it" },
  { is: /^(switch-(?!slide)|usb|jack)/, what: "*", bit: 0, through: true, give: 0.1, want: [0, 1.5], loose: "Its own nut or clip holds it" },
  { is: /^bearing-/, what: "Bearing in its seat", bit: 0, round: true, give: 0.01, want: [-0.1, 0.06], loose: "It will creep round in there. Use retaining compound, or draw the seat smaller" },
  { is: /^(gm-|nema|motor-(?![A-Z]\d))/, what: "Motor in its cradle", bit: 0, give: 0.1, want: [0, 1], loose: "Shim it with tape, or it will twist under load" },
  { is: /^(spar|carbon|tube|boom)-?/, what: "Tube in its hole", bit: 0, round: true, give: 0.1, want: [0, 0.8], loose: "Bed it in glue" },
  { is: /^(display|driver|speaker|lidar|ld19|fan)-?/, what: "", bit: 0, give: 0.2, want: [0, 2], loose: "Hold it with a frame or a bead of glue" },
];
const SCREWED = /\bM(\d(?:\.\d)?)\b/g, BRAND = /^(Feetech|Dynamixel|Raspberry|Jetson|Bluetooth|Arduino|[A-Z][a-z]+[A-Z]|[A-Z][a-z]+ [A-Z][a-z])/, lower = (n: string) => (/^[A-Z][a-z]/.test(n) && !BRAND.test(n) ? n[0].toLowerCase() + n.slice(1) : n), plain = (i: Item) => lower(i.name.split(",")[0].replace(/\s*\(.*?\)/g, "")), many = (s: string) => { const head = s.split(/ (?:with|for|of|on|in|to|and|under|from|through|that) /)[0]; return /^(two|three|four|five|six|seven|eight)\b/i.test(s) || (/[a-z]s$/.test(head) && !/(ss|us|is|\b(lens|canvas|gas))$/i.test(head)); }, cap = (s: string) => s.replace(/^./, (x) => x.toUpperCase()), list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
export type Look = { /** Your own printer, from `tune`. */ printer?: Printer };
type Told = { value: number; limit: number; unit: string; better: "less" | "more" };
type Row = Fit & { spin?: boolean; say?: string; told?: Told; /** Changes worked out for the whole joint, where one size isn't enough. */ cures?: Fix[] };
/** Goes through a machine and finds the fits that matter, from its real shapes. What the drawing doesn't show is left out, not guessed. */
export function fits(b: Built, o: Look = {}): (Finding & { fit: Fit })[] { const had = o.printer ? undefined : WALKED.get(b); if (had) return had; const f = b.m.only ? [] : walk(b, o); if (!o.printer) WALKED.set(b, f); return f; }
/** The walk takes a moment and several analyses want it, so it's kept for as long as the build is. */
const WALKED = new WeakMap<Built, (Finding & { fit: Fit })[]>();
function walk(b: Built, o: Look): (Finding & { fit: Fit })[] {
  const { items } = b.m, meshes = new Map<string, Mesh>(), mesh = (n: number, bits?: number[]) => { const k = `${n}:${bits ?? ""}`; let m = meshes.get(k); if (!m) meshes.set(k, (m = meshOf(b, n, bits))); return m; };
  const out = new Map<string, Row>(), made = items.flatMap((i, n) => (i.how !== "buy" && i.how !== "sew" && !i.own ? [n] : [])), words = [...b.m.steps.map((s) => s.text), ...b.m.extras.map((x) => x.name), ...items.map((i) => i.note ?? "")].join(" "), named = new Set([...words.matchAll(SCREWED)].map((x) => Number(x[1])));
  /** Judges one fit and folds it in with others just like it. `as` settles it whatever the sizes say, with `told` for the number behind it. */
  const put = (what: string, a: number, c: number | undefined, chain: Chain, x: { spin?: boolean; sand?: number; as?: Verdict; told?: Told; say?: string; more?: string[]; cures?: Fix[]; todo?: (v: Verdict, st: Stack) => string | undefined } = {}) => {
    const st = stack(chain, { tries: 0 }), { least = 0, most = Infinity } = chain, far = 1.645 * st.sd, jam = st.mean - far < least;
    const verdict: Verdict = x.as ?? (x.spin ? (st.mean < Math.min(0, least) ? "hits" : jam ? "may rub" : "turns freely") : st.mean < least - (x.sand ?? 0.4) ? "won't go" : jam ? "needs sanding" : st.mean + far > most ? "rattles" : "goes in by hand");
    const key = [what, plain(items[a]), c === undefined ? "" : plain(items[c]), x.told ? "" : x.spin ? Math.round(st.gap) : st.gap.toFixed(1), verdict].join("|"), had = out.get(key), at = [items[a].key, ...(c === undefined ? [] : [items[c].key]), ...(x.more ?? [])]; if (had) { had.count++; if (x.told && had.told && x.told.better === "less" && x.told.value > had.told.value) { had.told = x.told; had.say = x.say; } for (const k of at) if (!had.items.includes(k)) had.items.push(k); return; }
    out.set(key, { what, a: items[a].name, b: c === undefined ? "" : items[c].name, count: 1, drawn: st.gap, likely: [st.mean - far, st.mean + far], verdict, tight: x.as === "won't go" || x.as === "needs sanding" ? 1 : st.short, loose: x.as === "rattles" ? 1 : x.as ? 0 : st.long, todo: x.todo?.(verdict, st), items: at, chain, spin: x.spin, say: x.say, told: x.told, cures: x.cures });
  };
  // Two prints off one machine share its scale error, so between them only the scatter counts.
  const land = (n: number, mm: number, what: What, twin = false) => { const w = wayOf(items[n]), h = holds(w, mm, what, o.printer); return twin && w === "print" ? { off: h.off, give: Math.min(h.give, what === "pocket" ? 0.15 : 0.2) } : h; };
  const small = (m: Mesh) => clamp(Math.min(...[0, 1, 2].map((k) => m.hi[k] - m.lo[k])) / 6, 0.6, 5), foam = (n: number) => items[n].mat === "epp" || items[n].mat === "sheeted", same = (a: number, c: number) => items[a].link === items[c].link;
  const GONE: Size = { name: "what's there now", mm: 0, way: 1, plus: 0.1 };

  /** What has to fit: the piece that goes through, if it has a rim, or else the body. */
  const bodyOf = (a: number, g: Goes) => { const slim = g.through ? neck(items[a].bits[g.bit].s) : undefined; return slim ? meshOf(b, a, [g.bit], slim) : mesh(a, [g.bit]); };

  /** Three or more thin ribs standing inside a printed bearing seat: they crush to fit, so the hole's own size hardly matters. */
  const ribbed = (C: Mesh, m: Mesh, R: Mat, r: number) => { const reach = [0, 1, 2].map((k) => reachOf(m, col(R, k))), wide = reach.map(([lo, hi]) => hi - lo), k = wide.indexOf(Math.min(...wide)), u = col(R, (k + 1) % 3), v = col(R, (k + 2) % 3), mid = [0, 1, 2].reduce<Vec>((s, q) => add(s, mul(col(R, q), (reach[q][0] + reach[q][1]) / 2)), [0, 0, 0]), hit = (d: number, far: number) => inside(C, add(mid, add(mul(u, Math.cos((d * Math.PI) / 180) * far), mul(v, Math.sin((d * Math.PI) / 180) * far)))), on = Array.from({ length: 360 }, (_, d) => hit(d, r + 0.03)), runs = on.filter((x, d) => x && !on[(d + 359) % 360]).length; return runs >= 3 && runs <= 8 && on.filter(Boolean).length < runs * 9; };

  // Bought parts in what was made to hold them.
  const boxed = new Set<number>();
  items.forEach((it, a) => {
    if (it.how !== "buy" || it.own) return; const g = GOES.find((x) => x.is.test(it.type)); if (!g || !b.shapes[a][g.bit]) return; const { R } = spotOf(b, it), body = bodyOf(a, g), step = small(body); if (!body.count || (g.through && g.round && !barOf(it.bits[g.bit].s, spotOf(b, it)))) return;
    for (const c of made) {
      if (!same(a, c)) continue; let A = body; const C = mesh(c); if (!touching(A, C, 3)) continue;
      let faces = facing(A, C, g.reach ?? 2.5, step); const back = g.round ? undefined : sunk(faces, R); if (back) { A = moved(A, back); faces = facing(A, C, g.reach ?? 2.5, step); }
      const first = it.bits[g.bit].s, eared = /^servo-(sg90|mg90|mg996|ds3225)$/.test(it.type), tubed = g.what === "Tube in its hole", bar = tubed ? barOf(first, spotOf(b, it)) : undefined, peek = tubed && first.k === "rod" && faces.length ? proud(C, spotOf(b, it), first.r, first.len) : undefined, want: [number, number] = /\b(cover|hood|cowl)\b/i.test(items[c].name) ? [g.want[0], 20] : eared ? [g.want[0], 2.5] : g.want; // a cover only has to go over it, and screws through its ears hold a hobby servo whatever its pocket's like
      if (peek) { boxed.add(a); const up = Math.abs(peek.way[2]) > 0.7 ? Math.sign(peek.way[2]) : 0; put(`Tube inside the ${plain(items[c])}`, a, c, { name: "Tube", sizes: [GONE, { name: "how far it stands out", mm: peek.far, way: -1, plus: 0.1 }] }, { as: "won't go", told: { value: peek.far, limit: 0, unit: "mm outside the skin", better: "less" }, say: `Its hole breaks out through the ${up < 0 ? "underside" : up > 0 ? "top" : "side"} of the ${plain(items[c])}. The tube stands ${peek.far.toFixed(1)} mm proud along ${Math.round(peek.share * 100)}% of its length.`, todo: () => `Move the hole at least ${Math.ceil(peek.far + 1.5)} mm ${up < 0 ? "up" : up > 0 ? "down" : "further in"}` }); continue; }
      if (bar && faces.length) {
        const { t, R: Q } = bar.spot, axle = { at: t, axis: col(Q, 2) }; let far = 0; for (let i = 0; i < C.p.length; i += 3) { const p: Vec = [C.p[i], C.p[i + 1], C.p[i + 2]]; if (Math.abs(dot(sub(p, t), axle.axis)) < bar.len / 2) far = Math.max(far, apart(axle, p)); }
        if (far < bar.r) { const sides = AXES.slice(0, 9).flatMap((v) => { const d = turned(Q, v), at = (s: number) => faces.reduce<Face | undefined>((x, f) => (dot(f.n, d) * s > 0.985 && (!x || f.g < x.g) ? f : x), undefined), up = at(1), down = at(-1); return up && down ? [{ room: up.g + down.g, bore: Math.abs(dot(sub(up.p, down.p), d)) }] : []; }); if (!sides.length) continue; boxed.add(a);
          const { room, bore } = sides.reduce((x, y) => (y.room < x.room ? y : x)), out = land(c, bore, "out"), glued = /flange|seal|cap|plug|ring|bulkhead/.test(items[c].type); put(`${cap(plain(items[c]))} in its tube`, a, c, { name: "In its tube", sizes: [{ name: `the bore of the ${plain(it)}`, mm: bore, way: 1, plus: Math.max(0.1, bore * 0.005), fixed: true }, { name: `the ${plain(items[c])}`, mm: bore - room, way: -1, off: out.off, plus: out.give }], least: glued ? 0 : 0.3, most: glued ? 0.8 : 5 }, { sand: 0.6, todo: (v) => (v === "goes in by hand" ? undefined : `Measure the bore of the tube you get, then make this ${glued ? "0.3" : "1"} mm smaller than that. Tubes vary by half a per cent or so`) }); continue; }
      }
      const held = across(A, faces, R, !!g.round).filter((h) => !(eared && AXES[h.axis]?.[2] && h.room > 0)), full = !g.round && held.length === 3, nook = g.round ? undefined : corners(A, C, held); if (held.filter((h) => h.axis < 3).length < 2) continue; boxed.add(a); if (nook) held.push(nook);
      // "5 mm light" on the label and 4.2 in the drawing: it's the label you'll buy.
      const label = g.round ? Number(/^(\d+(?:\.\d+)?) mm /.exec(it.name)?.[1]) : 0, drawn = held[0].needs, thin = label > drawn + 0.3 && label < drawn * 1.4 ? label - drawn : 0; if (thin) for (const q of held) { q.needs += thin; q.room -= thin; }
      // The tightest way across decides if it goes in, the loosest if it rattles: judge whichever is nearer trouble.
      const room = (h: Held) => Math.min(h.room - want[0], want[1] - h.room), h = held.reduce((p, q) => (room(q) < room(p) ? q : p)), hole = land(c, h.needs, g.round ? "hole" : "pocket"), open = full ? blocked(A, C, R, Math.max(1.5, step)) : 0, shut = open > 0.02;
      // What to draw instead: every side that's off, not just the worst, and one best size where the making can't hold the fit.
      const named1 = `the ${g.round ? "hole" : "opening"} in the ${plain(items[c])}`, sizes = (g.round ? [h] : held.filter((q) => q.axis < 3 && !q.tilt)).map((q) => { const o1 = land(c, q.needs, g.round ? "hole" : "pocket"), far = Math.hypot(o1.give, g.give), lo = q.needs + want[0] - o1.off + far, hi = q.needs + want[1] - o1.off - far, now = q.needs + q.room, slim = hi < lo, to = slim ? Math.round((lo + hi) * 50) / 100 : now < lo ? Math.ceil(lo * 20 - 1e-6) / 20 : now > hi ? Math.floor(hi * 20 + 1e-6) / 20 : now; return { now, to, slim, off: Math.abs(to - now) > (slim ? 0.025 : 0.01), margin: Math.min(to + o1.off - q.needs - want[0], want[1] - (to + o1.off - q.needs)) / Math.max(1e-9, far) }; }), wrong = sizes.filter((z) => z.off).sort((p, q) => q.to - p.to), both = wrong.length > 1 ? `${wrong.map((z) => mm2(z.to)).join(" × ")} mm` : "", printed = wayOf(items[c]) === "print", seat = g.round && want[0] < 0 && sizes[0].slim ? `${HOLDS[wayOf(items[c])].name} holes don't come out closer than ±${hole.give.toFixed(2)} mm, so ${sizes[0].off ? `draw it ${mm2(sizes[0].to)} mm` : "keep this size"} and ${printed ? "add three thin ribs inside for the bearing to crush" : "set the bearing in epoxy or retaining compound"}` : "";
      const what = (tubed && !/tube|pipe/i.test(it.name) ? "Rod in its hole" : g.through ? `${cap(plain(it).replace(/ (on|with) .*/, ""))} through ${many(it.name) ? "their" : "its"} hole` : g.what) || `${cap(plain(it))} in its opening`; if (/^bearing-/.test(it.type) && (printed ? ribbed(C, A, R, h.needs / 2) : /retaining compound/i.test(words))) { put(what, a, c, { name: what, sizes: [{ name: named1, mm: h.needs + h.room, way: 1, off: hole.off, plus: hole.give }, { name: plain(it), mm: h.needs, way: -1, plus: g.give, fixed: true }] }, { as: "goes in by hand", told: printed ? { value: 3, limit: 3, unit: "crush ribs", better: "more" } : { value: 1, limit: 1, unit: "ring of retaining compound", better: "more" }, say: printed ? "Thin ribs inside crush to fit it." : "Retaining compound fills the last of the gap." }); continue; } put(what, a, c, { name: what, sizes: [{ name: h.corner ? `${named1}, corner to corner` : named1, mm: h.needs + h.room, way: 1, off: hole.off, plus: hole.give }, { name: plain(it), mm: h.needs, way: -1, plus: g.give, fixed: true }], least: want[0], most: want[1] }, { as: shut ? "won't go" : undefined, told: shut ? { value: open * 100, limit: 2, unit: "% of it blocked", better: "less" } : undefined, sand: want[0] < 0 ? 0.25 : 0.45, cures: shut ? undefined : h.corner ? [] : both ? [{ says: `Make ${named1} ${both}`, change: { [named1]: both }, margin: Math.min(...sizes.map((z) => z.margin)) }] : seat && !sizes[0].off ? [] : undefined,
        say: shut ? `The ${plain(items[c])} closes round it on every side. Even the best way out is ${Math.round(open * 100)}% blocked.` : [h.corner ? "It's tightest at the corners, where the opening is rounder than the part." : "", h.tilt > 1 ? `Tilted ${Math.round(h.tilt)} degrees it needs ${h.needs.toFixed(1)} mm, and the opening is ${(h.needs + h.room).toFixed(1)}.` : "", thin ? `It's drawn ${drawn.toFixed(1)} mm across and sold as ${label}.` : "", back ? `It's drawn ${len(back).toFixed(1)} mm into the ${plain(items[c])}, so it will stand that much further out.` : ""].filter(Boolean).join(" ") || undefined,
        todo: (v, st) => (shut ? "Leave one side open and close it with a screwed-on cap, or print it in two halves that bolt together" : v === "goes in by hand" ? undefined : seat ? seat : v === "rattles" ? g.loose : h.corner ? "File the corners of the opening square, or draw them sharper" : both ? `Make ${named1} ${both}` : g.round && want[0] >= 0 ? `Run ${an(Math.ceil((h.needs + 0.2) * 2) / 2)} ${Math.ceil((h.needs + 0.2) * 2) / 2} mm drill through it by hand, or ${st.fixes[0]?.says.replace(/^M/, "m") ?? "draw it bigger"}` : (st.fixes[0]?.says ?? "Open it up")) });
      if (shut || g.round) continue; const pts = [...dots(A, close(A, A, 1), Math.max(1, step / 2))]; let deep = 0, n = 0; for (const { p } of pts) if (inside(C, p)) { const d = under(C, p, 12); if (d >= 1) { n++; deep = Math.max(deep, d); } }
      if (n > pts.length * 0.02 && !held.some((q) => q.room < -1)) put(`${cap(plain(it))} beyond its pocket`, a, c, { name: "Overlap", sizes: [GONE, { name: plain(it), mm: deep, way: -1, plus: 0.1, fixed: true }] }, { as: foam(c) ? "needs sanding" : "won't go", told: { value: deep, limit: 0, unit: "mm of overlap", better: "less" }, say: `The pocket fits its body, but ${/^servo-/.test(it.type) ? "its mounting ears are" : "the rest of it is"} drawn up to ${deep.toFixed(1)} mm inside the ${plain(items[c])}.`, todo: () => (/^servo-/.test(it.type) ? "Cut the wall away from the ears up, or stand the servo higher so they rest on top" : "Make the pocket wide enough for all of it") });
    }
  });
  // Bought parts drawn inside solid material, with no pocket at all.
  items.forEach((it, a) => {
    if (it.how !== "buy" || it.own || boxed.has(a) || /^(spinner|ledstrip|standoff|antenna)/.test(it.type) || (/^hinge/.test(it.type) && /35 mm/.test(words))) return; const panel = /^(button|estop|encoder|switch-|mx-switch|display|cam-)/.test(it.type), size = Number(/\bM(\d+(?:\.\d)?)/.exec(it.name)?.[1]), bolt = /^(?!u-)(\w+-)?bolts?(-|$)|^(screw-m|thumb-screw)/.test(it.type) && SCREW[size] ? size : 0, inset = /^(hatch|gland|grommet)/.test(it.type), A = mesh(a, panel ? undefined : [0]), s = it.bits[0].s, long = s.k === "rod" && s.len > s.r * 12, limit = panel ? 0.03 : 0.2;
    for (const c of made) {
      if (!same(a, c) || (/^screw-35/.test(it.type) && /^(ply|mdf|pine|oak|walnut|softwood|cedar)$/.test(items[c].mat!)) || !touching(A, mesh(c), -1)) continue; const C = mesh(c), pts = [...dots(A, close(A, A, 1), small(A) / (panel ? 2 : 1))], skip = Math.ceil(pts.length / (panel ? 400 : 120)); let n = 0, wet = 0, deep = 0; const frame = spotOf(b, it).R, span = [0, 1, 2].map(() => [Infinity, -Infinity, Infinity, -Infinity]);
      if (bolt) { // a thread may be drawn a hair bigger than the hole it bites into, so ask whether its middle runs through solid, and only then whether the head has room
        const rods = rodsOf(s, spotOf(b, it)), name = plain(it), are = many(name), held = plain(items[c]), into = lower(STUFF[items[c].mat!].name), solid = (r: (typeof rods)[number]) => { const axis = col(r.spot.R, 2); let run = 0, far = 0; for (let z = 0.25 - r.len / 2; z < r.len / 2; z += 0.5) { run = inside(C, add(r.spot.t, mul(axis, z))) ? run + 0.5 : 0; far = Math.max(far, run); } return far; }, blind = Math.max(0, ...rods.filter((r) => r.r <= bolt * 0.56).map(solid)), word = are ? "bolts" : /bolt/i.test(name) ? "bolt" : "screw", bites = items[c].how === "print" && /^screw/.test(it.type) ? `, and ${(bolt * 0.85).toFixed(1)} mm where ${are ? "they bite" : "it bites"} into the plastic` : "";
        if (blind >= 1) { boxed.add(a); put(`No hole${are ? "s" : ""} for the M${bolt} ${word} in the ${held}`, a, c, { name: "Hole", sizes: [GONE, { name, mm: blind, way: -1, plus: 0.1, fixed: true }] }, { as: "won't go", told: { value: blind, limit: 0, unit: "mm of solid in the way", better: "less" }, say: `The ${name} ${are ? "are" : "is"} drawn through ${blind.toFixed(1)} mm of solid ${into}.`, todo: () => `Draw ${are ? `${SCREW[bolt].normal} mm holes where they pass` : `a ${SCREW[bolt].normal} mm hole where it passes`} through${bites}` }); continue; }
        const heads = rods.filter((r) => r.r > bolt * 0.56 && r.r < bolt * 1.6 && r.len < bolt * 1.6).map((r) => ({ ...r, all: [0, 1, 2, 3, 4, 5].map((q) => { const o = add(r.spot.t, add(mul(col(r.spot.R, 0), r.r * 0.85 * Math.cos(q + 0.2)), mul(col(r.spot.R, 1), r.r * 0.85 * Math.sin(q + 0.2)))), axis = col(r.spot.R, 2), step = r.len / 24; let k = 0; for (let z = 0; z < 24; z++) if (inside(C, add(o, mul(axis, (z + 0.5) * step - r.len / 2)))) k++; return k * step; }) })).map((r) => ({ ...r, sunk: Math.max(...r.all), side: Math.min(...r.all) < Math.max(...r.all) * 0.5 })), stuck = heads.filter((r) => r.sunk >= Math.min(2, r.len * 0.6)), wide = Math.max(0, ...stuck.map((r) => r.r * 2)), sunk = Math.max(0, ...stuck.map((r) => r.sunk)), plural = heads.length > 1;
        if (stuck.length) { boxed.add(a); put(`No room for the M${bolt} ${word}${plural ? "' heads" : "'s head"} in the ${held}`, a, c, { name: "Head", sizes: [GONE, { name, mm: sunk, way: -1, plus: 0.1, fixed: true }] }, { as: "needs sanding", told: { value: sunk, limit: 0, unit: "mm of head in solid", better: "less" }, say: `${plural ? `${cap(stuck.length === heads.length ? "all the" : `${stuck.length} of the ${heads.length}`)} heads are` : "Its head is"} drawn ${sunk.toFixed(1)} mm into solid ${into}.`, todo: () => (stuck.some((r) => r.side) ? `There's a wall beside ${plural ? "them" : "it"}. Cut a ${(Math.ceil((wide + 0.4) * 2) / 2).toFixed(1)} mm notch in it, or move the ${word} away` : `Draw a recess ${(Math.ceil((wide + 0.4) * 2) / 2).toFixed(1)} mm wide and ${(sunk + 0.2).toFixed(1)} deep, or let ${plural ? "them" : "it"} stand that much further out`) }); }
        continue;
      }
      for (let i = 0; i < pts.length; i += skip) { const p = pts[i].p, d = inside(C, p) ? under(C, p, 12) : 0; n++; if (d > 0.2) wet++; deep = Math.max(deep, d); span.forEach((e, k) => { const x = dot(p, col(frame, k)); e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); if (d > 0.2) { e[2] = Math.min(e[2], x); e[3] = Math.max(e[3], x); } }); }
      // Resting a millimetre or so into a wall is only the drawing. Going right through one isn't, however thin it is.
      const pierces = span.some(([lo, hi, from, to], k) => from - lo > 1 && hi - to > 1 && span.every(([p, q, r, s], j) => j === k || s - r > (q - p) * 0.6) && inside(C, span.reduce<Vec>((a, [p, q], j) => add(a, mul(col(frame, j), (j === k ? from + to : p + q) / 2)), [0, 0, 0]))); if (n < 8 || wet / n <= limit || (!pierces && !inset && deep < (panel ? 1 : Math.min(1.5, small(A) * 1.2)))) continue; boxed.add(a);
      const g = GOES.find((q) => q.is.test(it.type)), whole = panel ? (g && b.shapes[a][g.bit] ? bodyOf(a, g) : mesh(a, [0])) : A, { R } = spotOf(b, it), [x, y, z] = [0, 1, 2].map((k) => { const [lo, hi] = reachOf(whole, col(R, k)); return Math.round(hi - lo); }), size3 = [x, y, z].sort((p, q) => q - p), face = /^cam-/.test(it.type) ? [y, z] : Math.min(x, y) < 6 && z > 8 ? size3 : [x, y];
      const tiny = b.bulk[c].volume < b.bulk[a].volume * 2, name = plain(it), are = many(name), scattered = b.bulk[a].volume < x * y * z * 0.08, into = lower(STUFF[items[c].mat!].name), held = plain(items[c]);
      put(tiny ? `Same place as the ${held}` : scattered ? `Buried in the ${held}` : panel || inset ? `No hole for it in the ${held}` : long ? `Nowhere for it to run in the ${held}` : `No pocket for it in the ${held}`, a, c, { name: "Pocket", sizes: [GONE, { name, mm: size3[2], way: -1, plus: 0.1, fixed: true }] }, { as: foam(c) ? "needs sanding" : "won't go", told: { value: (wet / n) * 100, limit: limit * 100, unit: "% of it inside solid material", better: "less" }, say: tiny ? `The ${name} and the ${held} are drawn in the same place.` : `The ${name} ${are ? "are" : "is"} drawn ${wet / n > 0.55 || deep >= 11.9 ? "inside" : `up to ${deep.toFixed(1)} mm into`} solid ${into}.`,
        todo: () => (tiny ? "Move one of them" : scattered ? `Move ${are ? "them" : "it"} out until ${are ? "they sit" : "it sits"} on the surface` : long ? "Lay it in a plastic tube let into a slot, so it slides freely" : inset ? `Cut a ${size3[0] + 1} mm hole for it` : panel ? (g?.round ? `Draw a ${Math.max(x, y) + 0.5} mm hole for it` : `Draw a hole for its body, about ${face[0]} × ${face[1]} mm`) : foam(c) ? `Cut a ${size3.join(" × ")} mm pocket with a sharp knife` : `Draw a pocket for it, ${size3.map((v) => v + 1).join(" × ")} mm, or move it`) });
    }
  });

  // Two bought parts drawn in the same place. Things meant to sit on or in each other are left out.
  const nests = /^(turnbuckle|anchor|guy|nose|spinner|sprocket|hot-end|steering|strap|prop|wheel|tyre|spar|rod|carbon|boom|tube|shaft|axle|belt|track|chain|ledstrip|led-|antenna|bearing|main-gear|head|swash|pushrod|eye|standoff|nut|screw|t8|mgn|v-|slot|extrusion|knob|fuel|disc|pulley|idler|horn|coupler|magnet|hinge|cable(?!-caliper)|loom|ribbon|lead|cord|hose|wire)/, loose = items.flatMap((i, n) => (i.how === "buy" && !i.own && !nests.test(i.type) ? [n] : []));
  const crowds: { who: Set<number>; deep: number }[] = [];
  for (const [k, p] of loose.entries()) for (const q of loose.slice(k + 1)) {
    if (!same(p, q) || !touching(mesh(p), mesh(q), -1)) continue; const [a, c] = b.bulk[p].volume < b.bulk[q].volume ? [p, q] : [q, p]; const M = spotOf(b, items[c]), bores = /^bolt-/.test(items[a].type) ? (items[c].mounts ?? []).flatMap((m) => m.holes.map((h) => ({ at: add(M.t, turned(M.R, h.at)), axis: turned(M.R, h.into), r: m.m / 2 + 0.3 }))) : [], /* a screw in the part's own hole isn't in its way */ A = mesh(a), C = mesh(c), pts = [...dots(A, close(A, C, 0.5), small(A) / 2)], skip = Math.ceil(pts.length / 200); let deep = 0; for (let i = 0; i < pts.length; i += skip) if (inside(C, pts[i].p) && !bores.some((h) => apart(h, pts[i].p) < h.r)) deep = Math.max(deep, under(C, pts[i].p, 12)); if (deep < 1) continue;
    const met = crowds.filter((x) => x.who.has(p) || x.who.has(q)), all = { who: new Set([a, c, ...met.flatMap((x) => [...x.who])]), deep: Math.max(deep, ...met.map((x) => x.deep)) }; for (const x of met) crowds.splice(crowds.indexOf(x), 1); crowds.push(all);
  }
  for (const { who, deep } of crowds) {
    const [a, c, ...rest] = [...who], names = [...new Set([...who].map((n) => plain(items[n])))], far = deep >= 11.9 ? "12 mm or more" : `${deep.toFixed(1)} mm`;
    put(rest.length ? "Too many parts in one place" : `Same place as the ${plain(items[c])}`, a, c, { name: "Overlap", sizes: [GONE, { name: plain(items[a]), mm: deep, way: -1, plus: 0.1, fixed: true }] }, { as: "won't go", told: { value: deep, limit: 0, unit: "mm of overlap", better: "less" }, more: rest.map((n) => items[n].key), say: rest.length ? `The ${list(names)} are drawn up to ${far} into each other, and none of them will give.` : names.length < 2 ? `Two of the same, the ${names[0]}, are drawn ${far} into each other.` : `The ${names[0]} is drawn ${far} into the ${names[1]}, and neither will give.`, todo: () => (rest.length ? "Space them out, or make the panel bigger" : `Move one of them ${deep >= 11.9 ? "clear" : `at least ${Math.ceil(deep + 1)} mm`}`) });
  }

  // Lids, hatches and bins in what they close. Both come off the same machine.
  for (const a of made) if (/^(lid|hatch|bin|drawer|cover|cap|plug)\b/.test(items[a].type)) for (const c of made) {
    if (c === a || !same(a, c) || !touching(mesh(a), mesh(c), 1)) continue; const A = mesh(a), C = mesh(c), size = Math.max(...[0, 1, 2].map((k) => A.hi[k] - A.lo[k])), held = across(A, facing(A, C, 1.6, clamp(size / 40, 1.5, 8), 1), spotOf(b, items[a]).R, true).filter((h) => h.axis !== 2 && h.axis < 5); if (held.length < 2) continue;
    const h = held.reduce((p, q) => (q.room < p.room ? q : p)), open = land(c, h.needs, "pocket", true), lip = land(a, h.needs, "out", true);
    put(`${items[a].name.split(",")[0]} in the ${plain(items[c])}`, a, c, { name: "Lid", sizes: [{ name: `the opening in the ${plain(items[c])}`, mm: h.needs + h.room, way: 1, off: open.off, plus: open.give }, { name: `the ${plain(items[a])}`, mm: h.needs, way: -1, off: lip.off, plus: lip.give }], least: 0, most: 1.6 }, { sand: 0.6, todo: (v, st) => (v === "rattles" ? "Add a strip of tape, or two printed bumps" : v === "goes in by hand" ? undefined : (st.fixes[0]?.says ?? "Sand the lip")) });
  }

  // Shelves between the boards at their ends, and drawers between the runners' boards.
  const toWall = (a: number, d: Vec, far: number) => { const A = mesh(a), [, end] = reachOf(A, d), mid = mul(add(A.lo, A.hi), 0.5), from = add(mid, mul(d, end - dot(mid, d))); let g = far, who = -1; for (const c of made) if (c !== a && items[c].type !== items[a].type) { const C = mesh(c); if (!touching(A, C, far)) continue; const x = ahead(C, close(C, { lo: from, hi: from }, far), from, d, 0.5, far); if (x < g) { g = x; who = c; } } return [g, who] as const; };
  for (const a of made) if (/^shelf/.test(items[a].type) && items[a].how !== "print") for (const k of [0, 1]) {
    const d = col(spotOf(b, items[a]).R, k), [up, p] = toWall(a, d, 8), [down, q] = toWall(a, mul(d, -1), 8), [lo, hi] = reachOf(mesh(a), d), room = up + down; if (p < 0 || q < 0 || room < 0.3) continue; const cut = land(a, hi - lo, "out");
    put("Shelf between the sides", a, p, { name: "Shelf", sizes: [{ name: "the space between the boards", mm: hi - lo + room, way: 1, plus: cut.give }, { name: `the ${plain(items[a])}`, mm: hi - lo, way: -1, off: cut.off, plus: cut.give }], least: 0, most: 5 }, { sand: 0.8, todo: (v) => (v === "goes in by hand" ? undefined : v === "rattles" ? "It can slip off its pegs. Cut it longer" : "Cut the shelves last, 2 mm shorter than the space you measure") });
  }
  for (const link of new Set(made.filter((n) => /^drawer-side/.test(items[n].type)).map((n) => items[n].link))) {
    const [a, c] = made.filter((n) => items[n].link === link && /^drawer-side/.test(items[n].type)); if (c === undefined) continue; const d = unit(turned(b.rest[link].turn, [0, 1, 0])), [l, r] = dot(sub(mesh(a).lo, mesh(c).lo), d) > 0 ? [a, c] : [c, a], wide = reachOf(mesh(l), d)[1] - reachOf(mesh(r), d)[0], [up, p] = toWall(l, d, 25), [down, q] = toWall(r, mul(d, -1), 25), run = items.find((i) => /^runner/.test(i.type)), thick = Number(/([\d.]+) mm$/.exec(run?.size ?? "")?.[1]); if (p < 0 || q < 0 || !run || !(thick > 5 && thick < 25)) continue; const cut = land(p, wide, "out");
    put("Drawer between the sides", l, p, { name: "Drawer", sizes: [{ name: "the space between the boards", mm: wide + up + down, way: 1, plus: cut.give }, { name: "the drawer box", mm: wide, way: -1, plus: cut.give }, { name: "its two runners", mm: thick * 2, way: -1, plus: 0.2, fixed: true }], least: 0, most: 1.6 }, { sand: 1, more: [items[r].key], todo: (v) => (v === "goes in by hand" ? undefined : `Build the cabinet first and measure the space. Then make the drawer box ${Math.round(thick * 2 + 0.6)} mm narrower than that, and pack behind the runners with card if it's loose`) });
  }

  // Solid parts drawn through each other. One of them needs a socket.
  const through = new Map<number, { s: number; deep: number }[]>();
  for (const a of made) for (const c of made) {
    if (c <= a || !same(a, c) || items[a].type === items[c].type || (items[a].how === "weld" && items[c].how === "weld") || !touching(mesh(a), mesh(c), -0.8)) continue; const [s, l] = b.bulk[a].volume < b.bulk[c].volume ? [a, c] : [c, a], S = mesh(s), L = mesh(l), pts = [...dots(S, close(S, L, 0), Math.max(1.5, small(S)))], skip = Math.ceil(pts.length / 300) || 1; let n = 0, wet = 0, deep = 0;
    for (let i = 0; i < pts.length; i += skip) { n++; if (!inside(L, pts[i].p)) continue; wet++; deep = Math.max(deep, under(L, pts[i].p, 12)); }
    if (n >= 8 && wet / n >= 0.04 && deep >= ([a, c].some((x) => items[x].mat === "tpu") ? 2 : 1)) through.set(l, [...(through.get(l) ?? []), { s, deep }]);
  }
  for (const [l, on] of through) {
    const deep = Math.max(...on.map((x) => x.deep)), names = [...new Set(on.map((x) => plain(items[x.s])))], soft = foam(l), hard = !soft && [l, ...on.map((x) => x.s)].every((n) => items[n].how !== "print"), skin = !soft && !hard && deep <= 3;
    put(`No socket between the ${plain(items[l])} and the ${list(names)}`, on[0].s, l, { name: "Overlap", sizes: [GONE, { name: `the ${names[0]}`, mm: deep, way: -1, plus: 0.1 }] }, { as: soft || skin ? "needs sanding" : "won't go", told: { value: deep, limit: 0, unit: "mm of overlap", better: "less" }, more: on.map((x) => items[x.s].key), say: `They're drawn ${deep >= 11.9 ? "12 mm or more" : `${on.length > 1 ? "up to " : ""}${deep.toFixed(1)} mm`} into each other, with no slot or socket in either.`,
      todo: () => (soft ? "Cut the slot in the foam with a sharp knife, then glue" : hard ? `Cut the ${names[0]} shorter to meet it, or cut a slot for it in the ${plain(items[l])}` : skin ? (on.some((x) => (STUFF[items[x.s].mat!]?.rho ?? 0) > 2500) ? `Draw a recess in the ${plain(items[l])}, 0.3 mm bigger all round than the ${names[0]}` : "Sand the back of the smaller one to match, or draw a socket 0.3 mm bigger all round") : "Draw a socket 0.3 mm bigger all round, or make them as one piece") });
  }

  // A fork round a servo: its two cheeks against the horn on one side and the idler on the other.
  const servoOn = (link: number, l: Built["m"]["links"][number], u: Vec) => items.findIndex((i) => i.link === l.parent && /^servo-/.test(i.type) && Math.abs(dot(col(spotOf(b, i).R, 2), u)) > 0.999 && len(sub(spotOf(b, i).t, b.rest[link].at)) < 3);
  b.m.links.forEach((l, link) => {
    if (l.joint !== "hinge" || l.parent < 0) return; const s = servoOn(link, l, unit(turned(b.rest[link].turn, l.axis))); if (s < 0) return; const { R, t } = spotOf(b, items[s]), v = col(R, 2), [lo, hi] = reachOf(mesh(s), v), mid = dot(t, v), body = items[s].bits[0].s, w = body.k === "join" ? 12 : body.k === "box" ? body.size[1] : 12, bus = items[s].bits.length > 2, horns = items[s].bits.slice(1).reduce((a, x) => a + (x.s.k === "rod" ? x.s.len : 0), 0);
    for (const c of made) {
      if (items[c].link !== link) continue; const C = mesh(c), near = close(C, { lo: t, hi: t }, 45); if (!near.length) continue;
      const cheek = (k: 1 | -1) => { let g = Infinity; for (const f of [0.2, 0.36, 0.42]) for (let q = 0; q < 12; q++) g = Math.min(g, ahead(C, near, add(t, add(mul(col(R, 0), w * f * Math.cos(q * 0.5236)), mul(col(R, 1), w * f * Math.sin(q * 0.5236)))), mul(v, k), 0, 45)); return g; }, up = cheek(1), down = cheek(-1), wide = up + down, inner = hi - lo; if (wide === Infinity || wide - inner > 6 || hi - mid < 1) continue; const g = land(c, wide, "pocket");
      put("Fork round its servo", s, c, { name: "Fork", sizes: [{ name: `the inside of the ${plain(items[c])}`, mm: wide, way: 1, off: g.off, plus: g.give }, { name: plain(items[s]), mm: inner - horns, way: -1, plus: 0.1, fixed: true }, { name: bus ? "its horn and idler" : "its horn", mm: horns, way: -1, plus: 0.15, fixed: true }], least: 0, most: 0.8 }, { todo: (k) => (k !== "rattles" ? undefined : bus ? `Put a ${mm2(wide - inner - 0.3)} mm washer or printed shim under the idler side, or the screws will bend the cheeks in` : "Only the horn side is held. Add a pin or a small bearing on the far cheek") });
    }
  });

  // Posts and standoffs: do they reach the plates at both ends?
  items.forEach((it, a) => {
    const s = it.bits[0].s; if (!/^(standoff|spacer|post)\b/.test(it.type) || s.k !== "rod") return; const { R, t } = spotOf(b, it), d = col(R, 2), tall = s.len;
    const end = (k: 1 | -1) => { let g: [number, number] | undefined; for (const c of made) { if (!same(a, c)) continue; const near = close(mesh(c), mesh(a), 12); if (near.length) for (let q = 0; q < 12; q++) { const x = ahead(mesh(c), near, add(add(t, mul(d, (k * tall) / 2)), add(mul(col(R, 0), s.r * 0.82 * Math.cos(q * 0.5236)), mul(col(R, 1), s.r * 0.82 * Math.sin(q * 0.5236)))), mul(d, k), 3, 12); if (x < 12 && (!g || x < g[0])) g = [x, c]; } } return g; }, up = end(1), down = end(-1); if (!up || !down) return; const spare = up[0] + down[0];
    put("Standoff between its plates", a, down[1], { name: "Standoff", sizes: [{ name: `the space from the ${plain(items[down[1]])} to the ${plain(items[up[1]])}`, mm: tall + spare, way: 1, plus: 0.25 }, { name: plain(it), mm: tall, way: -1, plus: 0.1, fixed: true }], least: -0.4, most: 0.6 }, { sand: 0.3, say: spare > 1 ? `It stops ${mm2(spare)} mm short, so its screws have nothing to pull against.` : undefined, todo: (v) => (v === "rattles" ? `Fit ${mm2(tall + spare)} mm standoffs, or a ${mm2(spare)} mm spacer under each` : v === "goes in by hand" ? undefined : "Fit shorter standoffs") });
  });

  // What stands under the boards and the battery: spacers with room for them, or thin air.
  const spacer = Number(/(\d+(?:\.\d+)?) mm spacers/.exec(words)?.[1] ?? NaN), lid = made.find((n) => items[n].type === "lid"), body = made.find((n) => items[n].type === "body"), hang: { a: number; under: number }[] = [];
  if (body !== undefined) items.forEach((it, a) => {
    const s = it.bits[0].s, cell = /^(lipo|liion|lfp|npf)/.test(it.type); if (it.how !== "buy" || boxed.has(a) || /^(dc-|usb|jack|button|switch|encoder|estop|display|speaker|led|reed|hinge|runner|wall-)/.test(it.type) || !same(a, body) || s.k !== "box" || (!cell && (s.size[2] > 1.7 || s.size[0] < 14)) || !touching(mesh(a), mesh(body), -4)) return; const whole = mesh(a), up = b.rest[it.link].turn, d = col(up, 2), [lo, hi] = reachOf(whole, d); if (!cell && Math.abs(dot(col(spotOf(b, it).R, 2), d)) < 0.99) return; // stood on edge or on a wall: the drawing doesn't say how it's held
    const mid: Vec = mul(add(whole.lo, whole.hi), 0.5), half = [0, 1].map((k) => ((whole.hi[k] - whole.lo[k]) / 2) * 0.8), look = (k: 1 | -1) => { let g = 90, who = -1; items.forEach((x, n) => { if (n === a || x.own || !same(a, n)) return; const M = mesh(n), near = close(M, { lo: whole.lo, hi: whole.hi }, 90); if (near.length) for (const px of [-1, 0, 1]) for (const py of [-1, 0, 1]) { const v = ahead(M, near, add(sub(mid, mul(d, dot(mid, d) - (k > 0 ? hi : lo))), [px * half[0], py * half[1], 0]), mul(d, k), 0.5, 90); if (v < g) { g = v; who = n; } } }); return [g, who] as const; }, [over, top] = look(1), [under, floor] = look(-1); if (floor < 0) return; const room = Math.max(0, under) + Math.max(0, over);
    if (under > (cell ? 4 : (spacer || 5) + 3)) { hang.push({ a, under }); return; } if (cell || !spacer || room > spacer + 10) return;
    put(`${cap(plain(it))} on its spacers`, a, top < 0 || items[top].how === "buy" ? undefined : top, { name: "Board", sizes: [{ name: `the space under and over the ${plain(it)}`, mm: room, way: 1, plus: 0.4 }, { name: `${spacer} mm spacers`, mm: spacer, way: -1, plus: 0.1, fixed: true }] }, { sand: 0.2, say: room < spacer ? `The drawing leaves ${under.toFixed(1)} mm under it and ${over.toFixed(1)} over it${top < 0 ? "" : `, below the ${plain(items[top])}`}. The steps ask for ${spacer} mm spacers.` : undefined, todo: (v) => (v === "goes in by hand" ? undefined : `Use foam tape instead, or make the body ${Math.ceil(spacer - room + 1)} mm taller`) });
  });
  if (hang.length) { const near = Math.min(...hang.map((h) => h.under)), far = Math.max(...hang.map((h) => h.under)); put(hang.length > 1 ? "Boards and battery in the body" : `${cap(plain(items[hang[0].a]))} in the body`, hang[0].a, body, { name: "Shelf", sizes: [{ name: "the drop under them", mm: far, way: 1, plus: 0.4 }], most: 5 }, { as: "rattles", told: { value: far, limit: 5, unit: "mm of air underneath", better: "less" }, more: hang.map((h) => items[h.a].key), say: `${hang.length > 1 ? `${hang.length} parts hang` : "It hangs"} ${near.toFixed(0)}${far - near > 1.5 ? ` to ${far.toFixed(0)}` : ""} mm above anything solid, and nothing drawn holds ${hang.length > 1 ? "them" : "it"} up.`, todo: () => `Print a shelf at that height with ${spacer ? "posts for the boards" : "tape for the boards"} and a slot for the battery strap` }); }

  // Screw holes. Two parts that share a screw have to line up; a hole with nothing behind it is a job for a drill.
  const holes = made.flatMap((n) => holesIn(b, n, mesh(n))), screwFor = (d: number) => Object.keys(SCREW).map(Number).sort((p, q) => p - q).filter((m) => m <= d + 0.12 && d < m * 1.35).at(-1), span = (h: Hole) => [dot(h.at, h.axis) + h.from, dot(h.at, h.axis) + h.to];
  const screwSize = (m: number): Size => ({ name: `an M${m} screw`, mm: (SCREW[m].least + SCREW[m].most) / 2, way: -1, plus: (SCREW[m].most - SCREW[m].least) / 2, fixed: true }), drill = (m: number) => `Run a ${SCREW[m].close} mm drill through`;
  const bore = (h: Hole): Size => { const g = land(h.item, h.r * 2, "hole"); return { name: `the hole in the ${plain(items[h.item])}`, mm: h.wide, way: 1, off: g.off, plus: g.give }; };
  /** A hole in metal that's the size for cutting a thread in, and which one. */ const threadIn = (h: Hole) => (items[h.item].how !== "buy" && /^(al|steel|stainless)$/.test(items[h.item].mat ?? "") ? Object.keys(SCREW).map(Number).find((m) => Math.abs(h.r - m * 0.42) < 0.04) : undefined);
  const lined = new Set<Hole>();
  for (const h of holes) for (const k of holes) {
    if (h.item >= k.item || !same(h.item, k.item) || h.r > 4.2 || k.r > 4.2 || Math.abs(dot(h.axis, k.axis)) < 0.999) continue; const off = apart(h, k.at); if (off > Math.max(h.r, k.r) * 1.25) continue;
    const mid = (x: Hole, s: number) => dot(add(x.at, mul(x.axis, s)), h.axis), [a0, a1] = span(h), [q, w] = [mid(k, k.from), mid(k, k.to)], [b0, b1] = [Math.min(q, w), Math.max(q, w)]; if (Math.max(a0, b0) - Math.min(a1, b1) > 0.7) continue; lined.add(h); lined.add(k);
    const [slim, broad] = h.r <= k.r ? [h, k] : [k, h], cutTo = threadIn(slim), thread = cutTo && broad.r > cutTo / 2 + 0.05 ? cutTo : undefined, m = thread ?? screwFor(2 * slim.r); if (!m || !named.has(m)) continue; const place = Math.hypot(land(h.item, 30, "place").give, land(k.item, 30, "place").give), tight = thread ? broad : h.wide <= k.wide ? h : k, left = (thread ? broad.wide : (h.wide + k.wide) / 2) - off;
    put(`M${m} screw through two parts`, h.item, k.item, { name: "Screw", sizes: off > 0.05 ? [{ ...bore(tight), name: "the way left through both holes", mm: (h.wide + k.wide) / 2 }, { name: "how far the holes miss each other", mm: off, way: -1, plus: place }, screwSize(m)] : [bore(tight), { name: "how far the holes miss each other", mm: 0, way: -1, plus: place }, screwSize(m)] }, { sand: 0.3, say: off > 0.3 ? `The two holes are drawn ${mm2(off)} mm apart, which leaves ${mm2(left)} mm for a ${SCREW[m].most.toFixed(2)} mm screw.` : undefined, todo: (v) => (v === "goes in by hand" ? undefined : off > 0.3 ? "Move one hole to match the other before cutting anything" : `${drill(m)} with both parts clamped together`) });
  }
  for (const h of holes) {
    const m = screwFor(h.r * 2); if (lined.has(h) || !m || !named.has(m) || h.r > 3.3 || holes.some((k) => k !== h && k.item === h.item && k.r < h.r - 0.3 && Math.abs(dot(h.axis, k.axis)) > 0.999 && apart(h, k.at) < 0.3)) continue; // the last one is a recess for a head, round a smaller hole
    for (const s of [1, -1] as const) {
      const mouth = add(h.at, mul(h.axis, s > 0 ? h.to : h.from)), d = mul(h.axis, s), at = { lo: mouth, hi: mouth }, other = made.find((c) => c !== h.item && !/^(tyre|sleeve|brush-fins)/.test(items[c].type) && same(c, h.item) && touching(mesh(c), at, 1) && ahead(mesh(c), close(mesh(c), at, 1.5), mouth, d, 0.5, 0.7) < 0.7); if (other === undefined) continue; const soft = items[other].how === "print", twin = items[other].type === items[h.item].type;
      put(twin ? `Holes right through the ${plain(items[other])}s` : `M${m} screw into the ${plain(items[other])}`, h.item, other, { name: "Screw", sizes: [GONE, screwSize(m)] }, { as: "won't go", told: { value: 1, limit: 0, unit: "holes missing", better: "less" }, say: twin ? `They stack, and the hole in each one stops against solid ${lower(STUFF[items[other].mat!].name)} in the next.` : `The ${plain(items[h.item])} has a screw hole there and the ${plain(items[other])} has none behind it.`, todo: () => (twin ? `Draw the ${SCREW[m].normal} mm hole longer, so it goes right through each one` : soft ? `Melt an M${m} insert in, or drill ${(m * 0.85).toFixed(1)} mm and let the screw cut its own thread` : `Drill ${SCREW[m].close} mm through, using the ${plain(items[h.item])} as the guide`) }); break;
    }
  }
  const bossed = (n: number) => holes.filter((h) => h.item === n && h.r > 1.4 && h.r < 2.6 && (Math.abs(h.axis[2]) > 0.99 || lined.has(h))).length;
  if (lid !== undefined && body !== undefined && /threaded inserts/.test(words) && bossed(lid) < 2 && bossed(body) < 2) put("Lid screws", lid, body, { name: "Lid screws", sizes: [GONE, screwSize(3)] }, { as: "rattles", told: { value: 0, limit: 2, unit: "lid screws", better: "more" }, say: "Nothing drawn holds the lid on. The steps melt M3 inserts into the corners, but the body has no bosses to take them and the lid has no holes.", todo: () => "Draw four 8 mm bosses with 4 mm holes inside the body, and 3.4 mm holes over them in the lid" });

  // Motors on their mounts, and horns on their forks: bolts on a circle.
  const circle = (line: { at: Vec; axis: Vec }, near: number, far: number, link: number) => holes.filter((h) => items[h.item].link === link && Math.abs(dot(h.axis, line.axis)) > 0.999 && apart(line, h.at) > near && apart(line, h.at) < far && Math.abs(dot(sub(add(h.at, mul(h.axis, (h.from + h.to) / 2)), line.at), line.axis)) < 30);
  items.forEach((it, a) => {
    const mo = [...BRUSHLESS, ...CALM].find((x) => it.type === `motor-${x.id}`); if (!mo) return; const { R, t } = spotOf(b, it), line = { at: t, axis: col(R, 2) }, ring = circle(line, mo.hole * 0.3, mo.d * 0.75, it.link).filter((h) => Math.abs(dot(sub(h.at, t), line.axis)) < 12 && h.r < 2.6); if (ring.length < 2) return;
    const off = Math.max(...ring.map((h) => Math.abs(apart(line, h.at) - mo.hole / 2))), h = ring[0], tiny = mo.d < 24.5, m = tiny ? 2 : 3, r = apart(line, h.at) * 2, place = land(h.item, mo.hole, "place").give;
    put("Motor bolts through the mount", a, h.item, { name: "Motor bolts", sizes: [bore(h), { name: "how far the hole misses the thread", mm: off * 2, way: -1, plus: place }, screwSize(m)], most: tiny ? 1.4 : Infinity }, { sand: 0.3, say: off > 0.5 ? `The mount's holes sit on a ${r.toFixed(1)} mm circle and this motor's threads on ${mo.hole} mm.` : tiny && named.has(3) && !named.has(2) ? "A motor this small takes M2 screws, and the steps ask for M3." : undefined, todo: (v) => (off > 0.5 ? `Move the holes to ±${(mo.hole / 2 / Math.SQRT2).toFixed(2)} mm, or screw the mount to the cross that comes with the motor` : tiny ? "Buy M2 screws with washers" : v === "goes in by hand" ? undefined : drill(m)) });
  });
  b.m.links.forEach((l, link) => {
    if (l.joint !== "hinge" || l.parent < 0) return; const u = unit(turned(b.rest[link].turn, l.axis)), a = servoOn(link, l, u); if (a < 0 || !/^servo-sts3215/.test(items[a].type)) return; const ring = circle({ at: b.rest[link].at, axis: u }, 4, 10, link).filter((h) => h.r > 0.7 && h.r < 2.6), h = ring[0]; if (ring.length < 4) return;
    put("Horn screws through the fork", a, h.item, { name: "Horn screws", sizes: [bore(h), screwSize(3)] }, { sand: 0.45, say: h.r < 1.4 ? `This servo's horn takes M3 screws and the holes are drawn ${mm2(h.r * 2)} mm.` : undefined, todo: (v) => (v === "goes in by hand" ? undefined : "Draw them 3.4 mm, or drill them out to 3.2") });
  });
  // Shafts in bores somebody makes, such as a blade disc on a motor.
  items.forEach((it, a) => {
    if (it.how !== "buy" || !/^(gm-|nema)/.test(it.type)) return; const shaft = b.shapes[a].length - 1, s = it.bits[shaft].s; if (s.k !== "rod") return; const { R, t } = spotOf(b, it), line = { at: t, axis: col(R, 2) }, ends = reachOf(mesh(a, [shaft]), line.axis);
    for (const h of holes) { if (Math.abs(dot(h.axis, line.axis)) < 0.999 || apart(line, h.at) > 0.6 || h.r < s.r * 0.75 || h.r > s.r * 1.3) continue; const [p, q] = [dot(add(h.at, mul(h.axis, h.from)), line.axis), dot(add(h.at, mul(h.axis, h.to)), line.axis)]; if (Math.min(ends[1], Math.max(p, q)) - Math.max(ends[0], Math.min(p, q)) < 1) continue;
      put("Shaft in its bore", a, h.item, { name: "Shaft", sizes: [bore(h), { name: `the ${plain(it)}'s shaft`, mm: s.r * 2, way: -1, off: -0.01, plus: 0.01, fixed: true }], least: 0, most: 0.3 }, { sand: 0.4, todo: (v, st) => (v === "goes in by hand" ? undefined : v === "rattles" ? "A loose hub works itself looser. Use a clamping hub" : `Ream it to ${(s.r * 2).toFixed(1)} mm, or ${st.fixes[0]?.says.replace(/^M/, "m") ?? "draw it bigger"}`) }); }
  });

  // Things that spin, and whatever stands nearest to them.
  type Spin = { link: number; at: Vec; axis: Vec; list: number[]; own: number[]; least: number; kind: "wheel" | "blade" | "drum" | "roller" | "prop" }; const spins: Spin[] = [], hangs = (l: number, top: number): boolean => l === top || (b.m.links[l]?.parent >= 0 && hangs(b.m.links[l].parent, top)), GEAR = /^(gear|sprocket|pulley|main-gear|pinion|chain-wheel)/;
  b.m.links.forEach((l, link) => { if (l.joint !== "hinge" || l.lo > -1e6 || l.parent < 0 || items.some((i) => i.own && hangs(i.link, link))) return; const list = items.flatMap((i, n) => (hangs(i.link, link) && !i.own ? [n] : [])), is = (re: RegExp) => list.some((n) => re.test(items[n].type)); if (!list.length) return; const kind = b.m.wheels.some((w) => w.link === link) ? "wheel" : is(/^(drum|auger|rotor|pill-wheel)(-\d|$)/) ? "drum" : is(/^(blade|mower-blade|saw|knife|cutter)/) ? "blade" : "roller"; spins.push({ link, at: b.rest[link].at, axis: unit(turned(b.rest[link].turn, l.axis)), list, own: list, least: kind === "blade" ? 3 : kind === "drum" ? 0.1 : 1, kind }); });
  for (const r of b.m.rotors) { const at = add(b.rest[r.link].at, turned(b.rest[r.link].turn, r.at)), axis = unit(turned(b.rest[r.link].turn, r.axis)), a = items.findIndex((i) => /^prop-/.test(i.type) && len(sub(spotOf(b, i).t, at)) < 12); if (a < 0) continue; spins.push({ link: items[a].link, at, axis, list: [a], own: items.flatMap((i, n) => (n === a || (/^(prop-|spinner|motor-|edf)/.test(i.type) && len(sub(spotOf(b, i).t, at)) < 60 && apart({ at, axis }, spotOf(b, i).t) < 3) ? [n] : [])), least: 1.5, kind: "prop" }); }
  for (const s of spins) {
    // Each part's outline, a slice every millimetre, and its skin to the half millimetre for whatever sits in a hollow of it.
    const line = { at: s.at, axis: s.axis }, h0 = dot(s.at, s.axis), u = unit(cross(s.axis, Math.abs(s.axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), v = cross(s.axis, u), skin = new Map<number, [number, number, number]>(), rims: { n: number; r: Map<number, number>; lo: number; hi: number; top: number }[] = []; let off: Vec = [0, 0, 0], count = 0;
    for (const n of s.list) { const m = mesh(n), e = { n, r: new Map<number, number>(), lo: Infinity, hi: -Infinity, top: 0 }, mark = (p: Vec) => { const x = dot(p, s.axis) - h0, z = Math.round(x), r = apart(line, p); if (r > (e.r.get(z) ?? 0)) e.r.set(z, r); e.lo = Math.min(e.lo, x); e.hi = Math.max(e.hi, x); e.top = Math.max(e.top, r); const k = Math.round(x * 2) * 1e5 + Math.round(r * 2); if (!skin.has(k)) skin.set(k, [x, r, n]); };
      for (const { p } of dots(m, close(m, m, 1), 2.5)) { mark(p); off = add(off, sub(p, s.at)); count++; } for (let i = 0; i < m.p.length; i += 3) mark([m.p[i], m.p[i + 1], m.p[i + 2]]); const seen = new Map(e.r), most = (z: number, k: number) => Math.max(...[1, 2, 3].map((q) => seen.get(z + k * q) ?? 0)); for (let z = Math.round(e.lo); z <= Math.round(e.hi); z++) { const fill = Math.min(most(z, -1), most(z, 1)); if (fill > (seen.get(z) ?? 0)) e.r.set(z, fill); } rims.push(e); } // a slice the dots skipped takes after its neighbours
    const R = Math.max(...rims.map((e) => e.top)), lo = Math.min(...rims.map((e) => e.lo)), hi = Math.max(...rims.map((e) => e.hi)), side = mul(sub(off, mul(s.axis, dot(off, s.axis))), 1 / Math.max(1, count)); if (s.kind === "roller" && len(side) > R * 0.25) continue; // a lever swings part of the way round, and the drawing doesn't say how far
    const spin = (m: number) => { const w = Math.sqrt(Math.max(0, 1 - s.axis[m] ** 2)) * R + 12; return [s.at[m] + Math.min(s.axis[m] * lo, s.axis[m] * hi) - w, s.at[m] + Math.max(s.axis[m] * lo, s.axis[m] * hi) + w]; }, ends = [0, 1, 2].map(spin), zone = { lo: ends.map((q) => q[0]) as Vec, hi: ends.map((q) => q[1]) as Vec }, moving = b.m.links[s.link].joint === "hinge", clash: { who: number; by: number; d: number; side?: boolean }[] = []; let nearest: { who: number; by: number; d: number; side?: boolean } | undefined;
    items.forEach((it, n) => {
      const on = b.m.links[it.link], coaxial = moving && it.link !== s.link && on.joint === "hinge" && Math.abs(dot(unit(turned(b.rest[it.link].turn, on.axis)), s.axis)) > 0.999 && apart(line, b.rest[it.link].at) < 3;
      if (s.own.includes(n) || it.own || it.how === "sew" || coaxial || /^(track|belt|tyre|rope|chain|conveyor|cord|cloth|paper|workpiece|spoilboard|brake-pads)/.test(it.type) || (moving && hangs(it.link, s.link)) || (it.how === "buy" && /^(gm-|motor-|servo-|nema|bearing|ring-|axle|rod-|spindle|coupler|kfl|shaft|pin-|truck|headset)/.test(it.type) && apart(line, spotOf(b, it).t) < 3)) return;
      const m = mesh(n); if (!touching(m, zone, 0)) return; let best = nearest?.d ?? 12, by = -1, x0 = Infinity, x1 = -Infinity, core = Infinity; const use = rims.filter((e) => !(GEAR.test(it.type) && GEAR.test(items[e.n].type)) && !(/caliper/.test(it.type) && /disc/.test(items[e.n].type))), deep: { x: number; r: number; g: number }[] = [];
      const feel = (p: Vec) => { const x = dot(p, s.axis) - h0, room = Math.max(best, 0); if (x < lo - room || x > hi + room) return; const r = apart(line, p); if (r > R + room || r < R * 0.3) return; if (r < R) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } let g = 12, k = -1, inner = false;
        for (const e of use) for (let z = Math.max(Math.round(e.lo), Math.floor(x - room)); z <= Math.min(Math.round(e.hi), Math.ceil(x + room)); z++) { const w = e.r.get(z); if (w === undefined || w < R * 0.25) continue; const z0 = Math.max(z - 0.5, e.lo), z1 = Math.min(z + 0.5, e.hi), dh = x < z0 ? z0 - x : x > z1 ? x - z1 : 0, d = r > w ? Math.hypot(r - w, dh) : dh > 0 ? dh : r - w; if (d < g) { g = d; k = e.n; inner = r <= w; } }
        if (k < 0) return; if (inner) deep.push({ x, r, g }); else if (g < best) { best = g; by = k; } }, done = () => { if (by >= 0) { if (best < 0) { const e = rims.find((q) => q.n === by)!, wide = [...e.r].flatMap(([z, r]) => (r > core ? [z] : [])), across = Math.min(Math.max(...wide) - x0, x1 - Math.min(...wide)); clash.push({ who: n, by, d: Math.max(best, -Math.max(0.5, across)), side: across < -best }); } else nearest = { who: n, by, d: best }; } };
      const near = close(m, zone, 0); for (const { p } of dots(m, near, 3)) feel(p); for (const f of near) for (let c = 0; c < 3; c++) { const p: Vec = [m.p[f * 9 + c * 3], m.p[f * 9 + c * 3 + 1], m.p[f * 9 + c * 3 + 2]], e = ((c + 1) % 3) * 3, d = sub([m.p[f * 9 + e], m.p[f * 9 + e + 1], m.p[f * 9 + e + 2]], p); let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (p[k] < zone.lo[k] || p[k] > zone.hi[k]) t1 = -1; continue; } const [q, w] = [(zone.lo[k] - p[k]) / d[k], (zone.hi[k] - p[k]) / d[k]]; t0 = Math.max(t0, Math.min(q, w)); t1 = Math.min(t1, Math.max(q, w)); } if (t1 < t0) continue; const steps = clamp(Math.ceil(((t1 - t0) * len(d)) / 1.5), 1, 300); for (let i = 0; i <= steps; i++) feel(add(p, mul(d, t0 + ((t1 - t0) * i) / steps))); }
      if (!deep.length) return done(); deep.sort((p, q) => p.g - q.g); const wet = deep.filter((q) => q.g < 0), each = Math.ceil(wet.length / 60); let hit = false;
      // Inside the outline is only a clash if some part of it really comes round to that spot.
      for (let i = 0; i < wet.length; i += each) { const { x, r } = wet[i]; for (const e of use) { const w = e.r.get(Math.round(x)); if (w === undefined || r >= w || r - w >= best) continue; for (let q = 0; q < 16; q++) if (inside(mesh(e.n), add(s.at, add(mul(s.axis, x), add(mul(u, r * Math.cos(q * 0.3927 + 0.1)), mul(v, r * Math.sin(q * 0.3927 + 0.1))))))) { best = r - w; by = e.n; core = Math.min(core, r); hit = true; break; } } }
      if (hit) return done(); const rest = deep.filter((q) => q.g < best), skip = Math.ceil(rest.length / 250); for (let i = 0; i < rest.length; i += skip) { const { x, r } = rest[i]; if (rest[i].g >= best) break; const w = Math.ceil(best * 2); for (let p = -w; p <= w; p++) for (let q = -w; q <= w; q++) { const c = skin.get((Math.round(x * 2) + p) * 1e5 + Math.round(r * 2) + q); if (!c || !use.some((e) => e.n === c[2])) continue; const d = Math.hypot(c[0] - x, c[1] - r); if (d < best) { best = d; by = c[2]; } } } done();
    });
    for (const { who, by, d: best, side } of clash.length ? clash : nearest ? [nearest] : []) { const own = rims.find((e) => e.n === by)!.top, wobble = s.kind === "prop" ? 1.5 : s.kind === "drum" ? 0.2 : own < 60 ? 0.4 : 0.8, it = items[who], what = `${cap(plain(items[by]))} clearing the ${plain(it)}`;
    put(what, by, who, { name: what, sizes: [{ name: `the space beside the ${plain(it)}`, mm: best, way: 1, plus: own < 60 ? 0.4 : 0.8 }, { name: `${plain(items[by])} running out of true`, mm: 0, way: -1, plus: wobble }], least: s.least }, { spin: true, say: best < 0 ? `It sweeps through the ${plain(it)}, ${mm2(-best)} mm deep.` : undefined, todo: (k) => (k === "turns freely" ? undefined : best < 0 ? (it.bits[0].s.k === "plate" ? `Cut a slot for it in the ${plain(it)}, 3 mm clear all round` : `Move the ${plain(it)} at least ${Math.ceil(s.least + 1 - best)} mm ${side ? "sideways" : "further from its axle"}`) : s.kind === "drum" ? "Leave 0.6 mm all round. Any more, and what it carries jams in the gap" : s.kind === "wheel" ? "Leave 3 mm all round. Grit and hair need somewhere to go" : `Give it ${s.least + (s.kind === "roller" ? 1 : 2)} mm of room`) }); }
  }

  const RANK: Verdict[] = ["won't go", "hits", "needs sanding", "may rub", "rattles", "goes in by hand", "turns freely"], ids = new Map<string, number>();
  return [...out.values()].sort((p, q) => RANK.indexOf(p.verdict) - RANK.indexOf(q.verdict) || q.count - p.count).map(({ spin, say, told, cures: own, ...f }) => {
    const st = stack(f.chain, { tries: 0 }), { least = 0, most = Infinity } = f.chain, slug = `fit-${f.what.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, n = (ids.get(slug) ?? 0) + 1; ids.set(slug, n); void spin;
    const whole = lower(f.b.split(",")[0]), where = f.b && !f.what.toLowerCase().includes(whole.toLowerCase()) ? `, ${whole}` : "", odds = told ? "" : f.verdict === "needs sanding" ? ` ${cap(oneIn(f.tight))} come out too tight.` : f.verdict === "rattles" && f.loose < 0.995 ? ` ${cap(oneIn(f.loose))} come out loose.` : "";
    return { ...finding({ id: n > 1 ? `${slug}-${n}` : slug, name: `${f.what}${where}`, ...(told ?? { value: 1.645 * st.sd, limit: Math.min(st.mean - least, most - st.mean), unit: "mm", better: "less" as const }), says: [`${cap(f.verdict)}.`, f.count > 1 ? `${f.count} of them.` : "", say ?? "", told || f.verdict === "hits" ? "" : Math.abs(f.drawn) < 0.005 ? `Drawn the same size, with nothing to spare. It lands between ${mm2(f.likely[0])} and ${mm2(f.likely[1])}.${odds}` : f.drawn < 0 ? (f.verdict === "goes in by hand" ? `Drawn ${mm2(-f.drawn)} mm under size, so a light press holds it.` : `Drawn ${mm2(-f.drawn)} mm too tight.`) : `Drawn with ${mm2(f.drawn)} mm to spare, it lands between ${mm2(f.likely[0])} and ${mm2(f.likely[1])}.${odds}`, f.todo ? `${f.todo}.` : ""].filter(Boolean).join(" "),
      how: told ? "Read off the real shapes and the build steps" : "Measured between the real shapes, then spread by what each way of making things holds", sums: [["Parts", `${f.a}${f.b ? ` and ${lower(f.b)}` : ""}`], ...(told ? [] : ([["Room as drawn", `${mm2(f.drawn)} mm`], ["Likely room", `${mm2(f.likely[0])} to ${mm2(f.likely[1])} mm`], ["Wanted", `${mm2(least)}${most === Infinity ? " mm or more" : ` to ${mm2(most)} mm`}`], ...f.chain.sizes.map((s): [string, string] => [cap(s.name), `${mm2(s.mm)} mm ±${s.plus.toFixed(2)}${s.off ? `, usually ${mm2(Math.abs(s.off))} ${s.off < 0 ? "small" : "big"}` : ""}`])] as [string, string][]))],
      ...((own ?? st.fixes).length && !told && !["goes in by hand", "turns freely"].includes(f.verdict) ? { fixes: own ?? st.fixes } : {}), limits: "Bought parts are drawn from their catalogue size. Measure yours before you make anything to fit round it." }), fit: f };
  });
}
/** What the materials in a machine hold, one line each, for the making notes. */
export const making = (b: Built): string[] => [...new Set(b.m.items.filter((i) => i.how !== "buy" && i.how !== "sew" && !i.own).map((i) => `${wayOf(i)}|${i.mat}`))].map((k) => { const [w, m] = k.split("|") as [Way, keyof typeof STUFF]; return `${STUFF[m].name}, ${HOLDS[w].name.toLowerCase()}: ${HOLDS[w].says}`; });
