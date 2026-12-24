// Drawing. Somebody switches it on, lets it find its corner, and sends it a page of lines that go right out to the edges of the sheet. What counts is how far any ink is from the nearest line, and how far any bit of a line is from the nearest ink, whichever is worse.
// So ink between two lines counts against it, and so does a line that's missing. An empty page is never right. A pen only leaves ink where it lies on the paper as hard as such pens need.
import { SPARE as LEFT } from "../blocks/belt-axis";
import type { Board } from "../blocks/motor-board";
import type { Sheet } from "../blocks/page";
import type { Nib } from "../blocks/pen-lift";
import type { V2 } from "../../machine/solid";
import type { Measure, Need } from "../types";

/** How close to the edges it draws, mm. */ const EDGE = 2, /** How fast the pen draws, mm/s. At 100 a page is only a twentieth quicker, because the long axis speeds up so slowly, and its lines come out 0.03 mm further off. */ PACE = 50, /** What it all weighs once it's built, kg, going by what earlier goes came to. */ WHOLE = 5.3;
/** Where the drawing lies on the sheet is up to whoever lays the sheet down, so this much is taken out before anything is measured: mm, and degrees. */ const LAID = { mm: 3, deg: 1 };
/** From one place to the next, straight, or round a middle: to the left or to the right. mm from the sheet's near left corner. */
type Leg = { to: V2; round?: V2; left?: boolean }; type V3 = [number, number, number];
export type Stroke = { from: V2; legs: Leg[] };

/** Small letters, as they're written by hand: half as wide and half as high as 1, round a middle of their own. */
const LETTERS: Record<string, Stroke[]> = {
  b: [{ from: [-1, 2.6], legs: [{ to: [-1, -1] }] }, { from: [-1, 0], legs: [{ to: [-1, 0], round: [0, 0] }] }], e: [{ from: [-1, 0], legs: [{ to: [1, 0] }, { to: [0.64, -0.768], round: [0, 0], left: true }] }],
  a: [{ from: [1, 0], legs: [{ to: [1, 0], round: [0, 0], left: true }] }, { from: [1, 1], legs: [{ to: [1, -1] }] }], n: [{ from: [-1, 1], legs: [{ to: [-1, -1] }] }, { from: [-1, 0], legs: [{ to: [1, 0], round: [0, 0] }, { to: [1, -1] }] }] };
/** The page: a mark in every corner, a slanted line, four small letters and a circle. */
export function page(w: number, h: number): Stroke[] {
  const corner = (x: number, y: number, i: number, j: number): Stroke => ({ from: [x + 6 * i, y], legs: [{ to: [x, y] }, { to: [x, y + 6 * j] }] }), R = 20, c: V2 = [w / 2 - 45, h / 2 - 10], put = (l: Stroke[], at: V2, by: number): Stroke[] => { const p = (v: V2): V2 => [at[0] + v[0] * by, at[1] + v[1] * by]; return l.map((s) => ({ from: p(s.from), legs: s.legs.map((g) => ({ ...g, to: p(g.to), ...(g.round ? { round: p(g.round) } : {}) })) })); };
  return [corner(EDGE, EDGE, 1, 1), { from: [c[0] + R, c[1]], legs: [{ to: [c[0] + R, c[1]], round: c, left: true }] }, corner(w - EDGE, EDGE, -1, 1), { from: [w - 40, h / 2 - 30], legs: [{ to: [w - 110, h / 2 + 35] }] }, corner(w - EDGE, h - EDGE, -1, -1), ...[..."bean"].flatMap((k, i) => put(LETTERS[k], [w / 2 - 20 + 4.6 * i, h - 40], 1.5)), corner(EDGE, h - EDGE, 1, -1)];
}
/** The same page as the program on the board wants it. `x` and `y` are where the machine's own nought is on the sheet. */
export function code(l: Stroke[], x: number, y: number): string {
  const p = (v: V2) => `X${+v[0].toFixed(3)} Y${+v[1].toFixed(3)}`, out = [`G10 L2 P1 X${-x} Y${-y} Z0`, "G21 G90", "G0 Z5"]; for (const s of l) { let at = s.from; out.push(`G0 ${p(at)}`, "G0 Z0", "G4 P0.2"); for (const g of s.legs) { out.push(g.round ? `${g.left ? "G3" : "G2"} ${p(g.to)} I${+(g.round[0] - at[0]).toFixed(3)} J${+(g.round[1] - at[1]).toFixed(3)} F${PACE * 60}` : `G1 ${p(g.to)} F${PACE * 60}`); at = g.to; } out.push("G0 Z5", "G4 P0.1"); } return `${out.join("\n")}\nG0 X${EDGE} Y${EDGE}\n`;
}
/** Places along the lines, at most this far apart, line by line. */
export const dots = (l: Stroke[], apart = 0.25): V2[][] => l.map((s) => { const out: V2[] = [s.from]; let at = s.from; for (const g of s.legs) { const c = g.round, r = c ? Math.hypot(at[0] - c[0], at[1] - c[1]) : 0, a = c ? Math.atan2(at[1] - c[1], at[0] - c[0]) : 0; let by = c ? Math.atan2(g.to[1] - c[1], g.to[0] - c[0]) - a : 0; if (c) { if (g.left && by <= 1e-9) by += 2 * Math.PI; if (!g.left && by >= -1e-9) by -= 2 * Math.PI; } const n = Math.ceil((c ? Math.abs(by) * r : Math.hypot(g.to[0] - at[0], g.to[1] - at[1])) / apart); for (let i = 1; i <= n; i++) out.push(c ? [c[0] + r * Math.cos(a + (by * i) / n), c[1] + r * Math.sin(a + (by * i) / n)] : [at[0] + ((g.to[0] - at[0]) * i) / n, at[1] + ((g.to[1] - at[1]) * i) / n]); at = g.to; } return out; });

/** Straight bits in squares of 4 mm, so that the nearest one to a place is quick to find. */
class Bits {
  private readonly in = new Map<string, number[]>(); private readonly l: [V2, V2][] = [];
  constructor(runs: V2[][]) { for (const r of runs) for (let i = 0; i < Math.max(1, r.length - 1); i++) { const a = r[i], b = r[i + 1] ?? a, n = this.l.push([a, b]) - 1; for (const k of new Set([a, b].map((p) => `${Math.floor(p[0] / 4)},${Math.floor(p[1] / 4)}`))) { const q = this.in.get(k); if (q) q.push(n); else this.in.set(k, [n]); } } }
  get none() { return !this.l.length; }
  /** The nearest place on any of them, how far that is, and which way it lies from there. For a place that's right on one that's square to it. */
  near(p: V2): { at: V2; far: number; way: V2 } { const x = Math.floor(p[0] / 4), y = Math.floor(p[1] / 4); let far = Infinity, at: V2 = p, on = -1; const look = (n: number) => { const [a, b] = this.l[n], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / Math.max(1e-12, u * u + v * v))), q: V2 = [a[0] + t * u, a[1] + t * v], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < far) { far = d; at = q; on = n; } };
    for (let r = 0; r <= 3 && far > (r - 1) * 4; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) for (const n of this.in.get(`${x + i},${y + j}`) ?? []) look(n); if (far > 8) for (let n = 0; n < this.l.length; n++) look(n); if (far > 1e-6) return { at, far, way: [(p[0] - at[0]) / far, (p[1] - at[1]) / far] }; const [a, b] = this.l[on], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return { at, far, way: long > 1e-9 ? [(a[1] - b[1]) / long, (b[0] - a[0]) / long] : [0, 0] }; }
}
/** Three sums for three unknowns: right, up and round. */
function three([a, h, c, e, f, i]: number[], b: number[]): V3 | undefined { const det = a * (e * i - f * f) - h * (h * i - f * c) + c * (h * f - e * c); return Math.abs(det) < 1e-12 ? undefined : [(b[0] * (e * i - f * f) - h * (b[1] * i - f * b[2]) + c * (b[1] * f - e * b[2])) / det, (a * (b[1] * i - f * b[2]) - b[0] * (h * i - f * c) + c * (h * b[2] - b[1] * c)) / det, (a * (e * b[2] - b[1] * f) - h * (h * b[2] - b[1] * c) + b[0] * (h * f - e * c)) / det]; }
/** How far the ink and the lines are apart where they're furthest apart, mm, once the sheet is laid where they fit best: where the worst place is as little out as it can be. */
export function apart(lines: V2[][], ink: V2[][]): { got: number; ink: number; bare: number; at: V2 } {
  const L = new Bits(lines), all = ink.flat(), every = lines.flat(); if (!all.length) return { got: Infinity, ink: Infinity, bare: Infinity, at: [0, 0] }; const mid: V2 = [0, 1].map((k) => every.reduce((a, p) => a + p[k], 0) / every.length) as V2, some = all.filter((_, i) => i % 5 === 0), lim = (v: number, m: number) => Math.max(-m, Math.min(m, v)); let d: V2 = [0, 0], turn = 0;
  const put = (p: V2): V2 => { const x = p[0] - mid[0], y = p[1] - mid[1], c = Math.cos(turn), s = Math.sin(turn); return [mid[0] + c * x - s * y + d[0], mid[1] + s * x + c * y + d[1]]; }, shift = ([x, y, z]: V3) => { d = [lim(d[0] + x, LAID.mm), lim(d[1] + y, LAID.mm)]; turn = lim(turn + z / 100, (LAID.deg * Math.PI) / 180); };
  // Ink at `p` that's `far` from where it belongs, which lies the other way from [x, y]: how much further it gets for each mm the sheet is moved right or up, and for each hundredth of a radian it's turned.
  type Row = { g: V3; far: number; w: number }; const row = (p: V2, [x, y]: V2, far: number): Row => ({ g: [x, y, (y * (p[0] - mid[0]) - x * (p[1] - mid[1])) / 100], far, w: 1 });
  const pull = (l: Row[]) => { /* The crumb is for a page of level lines only: nothing pulls that sideways, so there it stays put. */ const e = 1e-6 * l.length, A = [e, 0, 0, e, 0, e], b = [0, 0, 0]; for (const { g, far, w } of l) { A[0] += w * g[0] * g[0]; A[1] += w * g[0] * g[1]; A[2] += w * g[0] * g[2]; A[3] += w * g[1] * g[1]; A[4] += w * g[1] * g[2]; A[5] += w * g[2] * g[2]; for (let i = 0; i < 3; i++) b[i] -= w * g[i] * far; } return three(A, b); };
  // First each bit of ink is pulled straight towards its line, all of them as hard.
  for (let k = 0; k < 6; k++) { const x = pull(some.map((q) => { const p = put(q), { far, way } = L.near(p); return row(p, way, far); })); if (!x) break; shift(x); if (Math.hypot(...x) < 1e-4) break; }
  const look = () => { const laid = ink.map((r) => r.map(put)), I = new Bits(laid), rows: Row[] = [], one = { far: 0, at: mid }, two = { far: 0, at: mid }, add = (w: typeof one, r: Row, at: V2) => { rows.push(r); if (r.far > w.far) { w.far = r.far; w.at = at; } }; for (const p of laid.flat()) { const { far, way } = L.near(p); add(one, row(p, way, far), p); } for (const q of every) { const { at, far, way } = I.near(q); add(two, row(at, [-way[0], -way[1]], far), q); } return { rows, got: Math.max(one.far, two.far), ink: one.far, bare: two.far, at: one.far > two.far ? one.at : two.at }; };
  // Then whatever is furthest out pulls a bit harder each time, until nothing can get nearer without something else getting further away. How long the pen stood still somewhere makes no difference to that.
  let best = look(); for (let k = 0, now = best; k < 4; k++) {
    const l = now.rows.filter((r, i) => r.far > 0.5 * now.got || i % 8 === 0); let least = Infinity, keep: V3 | undefined; for (let i = 0; i < 80; i++) { const x = pull(l); if (!x) break; let most = 0, sum = 0; for (const r of l) { const far = Math.abs(r.far + r.g[0] * x[0] + r.g[1] * x[1] + r.g[2] * x[2]); most = Math.max(most, far); r.w *= far; sum += r.w; } for (const r of l) r.w *= l.length / sum; if (most < least) { least = most; keep = x; } }
    if (!keep) break; shift(keep); now = look(); if (now.got > best.got - 1e-4) { if (now.got < best.got) best = now; break; } best = now;
  }
  return { got: best.got, ink: best.ink, bare: best.bare, at: best.at };
}

export const draws: Measure = {
  id: "draws", says: "draw lines on a sheet of paper", hears: /\b(?:draw|draws|drawing|plot|plots|sketch|sketches|write|writes|handwriting)\b/i, unit: "mm", better: "less", fact: "Off the line, as drawn", sees: "how true it draws", fails: (j) => `it doesn't draw within ${j.most} mm`, usual: { want: 0.5, with: { wide: 297, high: 210 } },
  // The first one carries the second one with its motor, its rail and the pen, and the second one carries the pen, its servo and its arm. How heavy that is, how far out it is and where it hangs down are what earlier goes came to. What hangs there begins 49 mm out, but the angle it's on counts as filled in between its two legs when room is kept for it, so 43. The blocks look again at the end whether it's still so.
  needs: (j): Need[] => { const w = Number(j.with.wide), h = Number(j.with.high); return [
    { does: "slides", as: "along", with: { travel: w - 2 * EDGE, load: 1.05, out: 130, reach: 350, aside: 50, whole: WHOLE } }, { does: "slides", as: "across", on: "along", with: { travel: h - 2 * EDGE, load: 0.17, turn: 90, out: 55, reach: 72, hangs: 43, whole: WHOLE } }, { does: "lifts a pen", as: "pen", on: "across", with: { lift: 5 } }, { does: "holds a sheet", as: "page", on: "bed", with: { wide: w, high: h } },
    { does: "runs", as: "drive", on: "bed", with: { x: EDGE - LEFT, y: EDGE - LEFT, pace: PACE, page: code(page(w, h), EDGE - LEFT, EDGE - LEFT) } }, { does: "feeds", as: "power", on: "drive", with: {} }, { does: "stands", as: "feet", with: {} }]; },
  line: (j) => `Draws on a ${j.with.wide} × ${j.with.high} mm sheet, right out to ${EDGE} mm from its edges, with every line within ${j.most} mm.`,
  tries: (j, { got, worst }) => { const w = Number(j.with.wide) - 2 * EDGE, h = Number(j.with.high) - 2 * EDGE; return `Send it page.nc, which came with this. It draws a mark in each corner, ${EDGE} mm from the edges, a slanted line, a circle 40 mm across and a few small letters. Lay a steel rule on it. The marks should be ${w} mm apart along the sheet and ${h} mm across it, and ${Math.hypot(w, h).toFixed(1)} mm from corner to corner, both ways. The circle should be 40 mm wide whichever way you measure it. The drawing says ${got.toFixed(2)} mm out at worst, up to ${worst.toFixed(2)} mm with any one thing a little wrong, and more if several are. You asked for ${j.most} mm. If only the corner to corner numbers differ, make it square again. If a whole part of the drawing has moved to one side, a motor lost its place: tighten that belt, or draw slower.`; },
  run(t) {
    const w = Number(t.job.with.wide), h = Number(t.job.with.high), board = t.get<Board>("drive.board"), nib = t.get<Nib>("pen.pen"), sheet = t.get<Sheet>("page.sheet"), lines = page(w, h), over = (now: Board["state"]) => () => board.state !== now, stop = () => { throw new Error(board.says); };
    // It gets its power, and nobody touches it until everything has come to rest. Then it finds its corner, and only then does the pen go in.
    t.until(0.5, 0.1, () => false); if (board.state !== "lost") stop(); t.act("home"); t.until(0.1, 0.01, over("lost")); if (!t.until(40, 0.05, over("homing")) || (board.state as string) !== "ready") stop();
    /* The line is as wide as the nib. A hop shorter than that leaves no gap in it. */ const ink: V2[][] = []; let last: V2 | undefined; board.text = code(lines, EDGE - LEFT, EDGE - LEFT); t.act("draw"); t.until(0.1, 0.002, over("ready"));
    const done = t.until(240, 0.002, () => { const p = sheet.seen(nib.tip()), wet = sheet.push(-p[2]) >= nib.least && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h; if (wet) { const q: V2 = [p[0], p[1]]; if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > nib.wide) ink.push([]); ink.at(-1)!.push(q); last = q; } return board.state !== "drawing"; }); if (!done || (board.state as string) !== "ready") stop();
    return apart(dots(lines), ink).got;
  } };
