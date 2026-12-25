// Chance, what each way of making things holds, and the ISO tables of limits and fits.
import type { Item } from "../../machine/model";
import { clamp } from "../../sim/engine";
import { finding, type Finding } from "../finding";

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
export type Way = "print" | "yard" | "laser" | "waterjet" | "router" | "knife" | "handsaw" | "mitre" | "drill" | "bend" | "turn" | "weld" | "buy" | "wet" | "fold" | "cast" | "shape" | "knit" | "cook";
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
  wet: { name: "Cut wet, or scored and snapped", at: (_, what) => (what === "high" ? [0, 0.3] : [0, 1.5]), says: "Allow 1.5 mm. Glass snaps along a scored line, and stone and brick are cut wet with a diamond blade.", nominal: true },
  fold: { name: "Folded", at: (mm) => [0, Math.max(0.5, mm * 0.005)], says: "Half a millimetre if every crease is scored first. Each fold adds its own miss, so check the last one against the first.", nominal: true },
  cast: { name: "Cast in a mould", at: (mm) => [0, Math.max(0.5, mm * 0.01)], says: "Comes out within about 1 in 100 of its mould, and the mould has misses of its own.", nominal: true },
  shape: { name: "Shaped by hand", at: (mm) => [0, Math.max(2, mm * 0.03)], says: "Allow 2 mm, or 3 in 100 if that's more. Clay also shrinks as it dries and as it's fired.", nominal: true },
  knit: { name: "Knitted", at: (mm) => [0, Math.max(5, mm * 0.05)], says: "Allow 5 in 100. How tight you knit decides it, so knit a test square first.", nominal: true },
  cook: { name: "Cooked", at: (mm) => [0, Math.max(3, mm * 0.1)], says: "Allow 1 in 10. Dough rises and food shrinks, and never by the same amount twice.", nominal: true },
  buy: { name: "Bought", at: () => [0, 0.1], says: "Moulded cases hold about 0.1 mm. Check with calipers before cutting anything to suit.", nominal: true },
};
/** How a size will land. Hand it your own printer's figures if you've measured them. */
export const holds = (way: Way, mm: number, what: What = "out", mine?: Printer): { off: number; give: number } => { const own = way === "print" ? ((what === "hole" && mm < 3 ? mine?.small : undefined) ?? mine?.[what]) : undefined, [off, give] = own ?? HOLDS[way].at(mm, what); return { off, give }; };
/** Which of those ways an item is made. */
/** The longest side of a board, mm. */
const longest = (i: Item): number => { const s = i.bits[0]?.s; return s?.k === "plate" ? Math.max(...[0, 1].map((k) => Math.max(...s.line.map((p) => p[k])) - Math.min(...s.line.map((p) => p[k])))) : s?.k === "box" ? Math.max(...s.size) : 0; };
export const wayOf = (i: Item): Way => (i.how === "buy" ? "buy" : (i.mat === "ply" || i.mat === "mdf") && longest(i) > 600 ? "yard" : i.how === "print" ? "print" : i.how === "saw" ? "mitre" : i.how === "weld" ? "weld" : i.how === "turn" ? "turn" : i.how === "fold" || i.how === "cast" || i.how === "shape" || i.how === "knit" || i.how === "cook" ? i.how : i.mat === "carbon" ? "waterjet" : i.how === "sew" || /^(epp|sheeted|cardboard|card|paper|cork|rubber|silicone|eva|canvas|cotton|felt|fleece|leather|yarn|rope|nylonskirt|wax|soap|bread|food)$/.test(i.mat ?? "") ? "knife" : /^(glass|stone|firebrick|concrete|plaster|clay)$/.test(i.mat ?? "") ? "wet" : i.mat === "poly" || i.mat === "hdpe" ? "router" : "laser");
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
export const mm2 = (v: number) => (Math.abs(v) < 0.005 ? "0" : v.toFixed(2).replace("-", "−"));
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
/** Metric screws: smallest and largest outside diameter (6g, ISO 965-2), and the hole for a close, a normal and a loose fit (ISO 273). M6 and up are from memory. */
export const SCREW: Record<number, { least: number; most: number; close: number; normal: number; loose: number }> = { 2: { least: 1.886, most: 1.981, close: 2.2, normal: 2.4, loose: 2.6 }, 2.5: { least: 2.38, most: 2.48, close: 2.7, normal: 2.9, loose: 3.1 }, 3: { least: 2.874, most: 2.98, close: 3.2, normal: 3.4, loose: 3.6 }, 4: { least: 3.838, most: 3.978, close: 4.3, normal: 4.5, loose: 4.8 }, 5: { least: 4.826, most: 4.976, close: 5.3, normal: 5.5, loose: 5.8 }, 6: { least: 5.794, most: 5.974, close: 6.4, normal: 6.6, loose: 7 }, 8: { least: 7.76, most: 7.972, close: 8.4, normal: 9, loose: 10 }, 10: { least: 9.732, most: 9.968, close: 10.5, normal: 11, loose: 12 }, 12: { least: 11.701, most: 11.966, close: 13, normal: 13.5, loose: 14.5 }, 16: { least: 15.682, most: 15.962, close: 17, normal: 17.5, loose: 18.5 }, 20: { least: 19.623, most: 19.958, close: 21, normal: 22, loose: 24 } };
