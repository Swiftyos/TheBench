// Chains of sizes, and a print to measure your printer with.
import { box, disc, join, plate, rect, type Solid } from "../../machine/solid";
import { finding, type Finding } from "../finding";
import { dice, below, type Scatter, miss, sizeUp, oneIn, type What, type Printer, mm2 } from "./sizes";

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
