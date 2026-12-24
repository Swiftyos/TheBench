// What a drawing's pieces are like where they meet: how thick, how near an edge, what else is in the way, and what somebody standing there would see. Every question is a line through the real solids, and all the lines of one round are asked together.
import type { Spot } from "../../lab/any/meets";
import { add, cross, dot, euler, mul, sub, times, turned, unit, type Mat, type Vec } from "../../sim/engine";
import type { Solid } from "../../machine/solid";
import { STUFF } from "../../machine/stuff";
import { matOf, type Bitty } from "../../things/forms";
import { kin, type Family } from "../../things/joins";
import type { Copy, Laid } from "../../things/lay";
import { FILL, type Piece } from "../../things/pieces";
import type { Move, Placed } from "../shape";

/** A piece where it stands, and two that touch, as the drawing leaves them. */
export type Stood = { p: Placed; at: Vec; R: Mat; m: any; lo: Vec; hi: Vec; vol: number };
export type Contact = { a: number; b: number; area: number; spots: Spot[] };
export type Scene = {
  all: Stood[]; touch: Contact[]; laid: Laid; /** From a piece in `all` to its copy. */ to: Map<number, number>; /** Which of two was cut to let the other in. */ cut: (i: number, j: number) => number | undefined; bars: ({ d: number; axis: 0 | 1 | 2 } | null)[]; moves: Move[]; /** The order they go together in. */ order: number[];
  /** What each copy is drawn as, so a groove or a pocket can be cut in it. */ forms?: Bitty[][]; /** Where it's used. */ where?: string;
};

export const { abs, max, min, hypot, round } = Math, UP: Vec = [0, 0, 1], neg = (v: Vec) => mul(v, -1), clamp = (v: number, lo: number, hi: number) => min(max(v, lo), hi), one = (v: number) => round(v * 10) / 10, key = (a: number, b: number) => (a < b ? `${a}|${b}` : `${b}|${a}`), axis = (k: number): Vec => [Number(k === 0), Number(k === 1), Number(k === 2)];
/** How far a point is from a line, square to it. */
export const off = (p: Vec, at: Vec, u: Vec) => { const d = sub(p, at); return hypot(...sub(d, mul(u, dot(d, u)))); }, /** Any way that's square to this one. */ across = (u: Vec): Vec => unit(cross(u, abs(u[2]) < 0.9 ? UP : [1, 0, 0]));

/** Every copy, with what's asked about it all the time. */
export type One = { n: number; i: number; o: Stood; p: Piece; c: Copy; name: string; /** What sort of thing it says it is: the last word of its name. */ last: string; fam: Family; when: number; /** The movements it rides on, its own first. */ up: number[]; big: number; kg: number; mid: Vec; /** Its own three ways, and how big it is along each, smallest first. */ ax: { u: Vec; s: number }[]; /** Solid wood, a sheet like plywood, or something too light for screws. */ wood?: "solid" | "sheet" | "light"; /** How wide it is with the boards beside it that are glued on edge to edge. */ wide: number; /** A plain round bar: how thick, which way it runs, and how long. */ bar?: { d: number; u: Vec; long: number } };

// ---- lines ----
/** A line from a to b, and the pieces it might go through. `in`: a is known to be inside them. */
export type Ray = { a: Vec; b: Vec; of: One[]; in?: true };
/** A piece on the way of a line: where it goes in and comes out, mm from its start, and which way the faces look there. */
export type Span = { o: One; from: number; to: number; n0: Vec; n1: Vec };
/** What every line goes through, in order. All the questions of one round come in one list, so whoever answers them can do it in one go. */
export const through = (l: Ray[]): Span[][] => l.map(({ a, b, of, in: inside }) => {
  const d = sub(b, a), L = hypot(...d), u = mul(d, 1 / L), lo = a.map((v, k) => min(v, b[k]) - 0.01), hi = a.map((v, k) => max(v, b[k]) + 0.01), out: Span[] = []; for (const o of of) {
    if (o.o.lo[0] > hi[0] || o.o.hi[0] < lo[0] || o.o.lo[1] > hi[1] || o.o.hi[1] < lo[1] || o.o.lo[2] > hi[2] || o.o.hi[2] < lo[2] || !meets(o.o, a, d)) continue; let open: { s: number; n: Vec } | undefined, n = 0; for (const h of o.o.m.rayCast(a, b) as { distance: number; normal: Vec; crossing: number }[]) { if (!h.crossing) continue; n++; if (h.crossing > 0) open = { s: h.distance * L, n: h.normal }; else { out.push({ o, from: open?.s ?? 0, to: h.distance * L, n0: open?.n ?? neg(u), n1: h.normal }); open = undefined; } } if (open || (!n && (inside || within(o.o, a, u)))) out.push({ o, from: open?.s ?? 0, to: L, n0: open?.n ?? neg(u), n1: u });
  } return out.length > 1 ? out.sort((p, q) => p.from - q.from) : out;
});
/** Is a point inside a piece? The first face met on the way out of its box then looks away from the point. */
const within = (o: Stood, a: Vec, u: Vec): boolean => { for (let k = 0; k < 3; k++) if (a[k] < o.lo[k] || a[k] > o.hi[k]) return false; const h = (o.m.rayCast(a, add(a, mul(u, 2 + hypot(...sub(o.hi, o.lo))))) as { crossing: number }[]).find((q) => q.crossing); return !!h && h.crossing < 0; };
/** Does a line go through a piece's box at all? */
const meets = (o: Stood, a: Vec, d: Vec): boolean => { let s = 0, e = 1; for (let k = 0; k < 3; k++) { if (abs(d[k]) < 1e-9) continue; const p = (o.lo[k] - 0.01 - a[k]) / d[k], q = (o.hi[k] + 0.01 - a[k]) / d[k]; s = max(s, min(p, q)); e = min(e, max(p, q)); } return s <= e; };
const SIDE = 40;
/** Four looks sideways from a spot inside, for how far the nearest edge is. */
export const sideways = (o: One, q: Vec, u: Vec, v: Vec): Ray[] => [u, neg(u), v, neg(v)].map((d) => ({ a: q, b: add(q, mul(d, SIDE)), of: [o], in: true })), nearest = (l: Span[][]) => min(SIDE, ...l.map((h) => (h[0] && h[0].from < 0.01 ? h[0].to : 0)));
/** Shortest way between two straight pieces, from a to b and from p to q. */
export function apart(a: Vec, b: Vec, p: Vec, q: Vec): number { const u = sub(b, a), v = sub(q, p), w = sub(a, p), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), k = A * C - B * B; let s = k > 1e-9 ? clamp((B * E - C * D) / k, 0, 1) : 0, t = C > 1e-9 ? (B * s + E) / C : 0; if (t < 0 || t > 1) { t = clamp(t, 0, 1); s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0; } return hypot(...sub(add(a, mul(u, s)), add(p, mul(v, t)))); }

/** Round holes somebody drew in a piece, where a screw could go: a point on each, which way it runs, and how wide it is. */
export type Hole = { p: Vec; u: Vec; d: number };
export function holesIn(o: One): Hole[] {
  const out: Hole[] = [], walk = (x: Solid, R: Mat, t: Vec, away: boolean) => { if ("by" in x && x.by) return; const r = x.turn?.some(Boolean) ? times(R, euler(x.turn)) : R, at = x.at ? add(turned(R, x.at), t) : t; if (x.k === "rod" && away && (x.r2 === undefined || x.r2 === x.r) && x.r >= 1.1 && x.r <= 8.5) out.push({ p: at, u: turned(r, UP), d: 2 * x.r }); else if (x.k === "plate" && !away) for (const h of x.holes ?? []) { const c = [0, 1].map((k) => h.reduce((q, p) => q + p[k], 0) / h.length), d = h.map((p) => hypot(p[0] - c[0], p[1] - c[1])), m = d.reduce((q, v) => q + v, 0) / d.length; if (h.length > 7 && m >= 1.1 && m <= 8.5 && d.every((v) => abs(v - m) < 0.04 * m)) out.push({ p: add(turned(r, [c[0], c[1], x.t / 2]), at), u: turned(r, UP), d: 2 * m }); } else if ("of" in x) x.of.forEach((q, i) => walk(q, r, at, x.k === "cut" && i > 0 ? true : away)); };
  walk(o.o.p.s, o.o.R, o.o.at, false); return out;
}

// ---- who's who ----
/** Everything the joints ask about the whole drawing, worked out once. */
export type All = ReturnType<typeof gather>;
export function gather(x: Scene) {
  const { all, laid, to, moves } = x, back = new Map([...to].map(([a, b]) => [b, a])), rank = new Map(x.order.map((i, k) => [i, k])), ups = (m?: number): number[] => (m === undefined || !moves[m] ? [] : [m, ...ups(moves[m].up)]);
  const T = laid.copies.map((c, n): One => {
    const i = back.get(n)!, o = all[i], p = laid.pieces[c.p], fill = p.of in FILL ? FILL[p.of]! : null, r = x.bars[i], name = /^[A-Z]{2,}|^[A-Z]-/.test(p.name) ? p.name : p.name.charAt(0).toLowerCase() + p.name.slice(1), fam = kin(p), ax = [0, 1, 2].map((k) => ({ u: turned(o.R, axis(k)), s: o.p.size[k] })).sort((a, b) => a.s - b.s), word = `${o.p.stuff ?? ""} ${p.of}`;
    return { n, i, o, p, c, name, last: name.toLowerCase().split(/[ -]/).at(-1)!.replace(/([^s])s$/, "$1"), fam, when: rank.get(i) ?? 0, up: ups(o.p.on), big: ax[2].s, wide: ax[1].s, kg: o.vol * 1e-9 * (fill ? fill.rho : p.shape === "bought" ? 1300 : STUFF[matOf(p.of)].rho), mid: o.lo.map((v, k) => (v + o.hi[k]) / 2) as Vec, ax, ...(fam === "wood" ? { wood: /balsa|cork|card/.test(word) ? "light" as const : /ply|mdf|chip|osb|hardboard/.test(word) ? "sheet" as const : "solid" as const } : {}), ...(r ? { bar: { d: r.d, u: turned(o.R, axis(r.axis)), long: o.p.size[r.axis] } } : {}) };
  });
  const met = new Map<string, Contact>(), next = T.map((): One[] => []); for (const t of x.touch) { const a = to.get(t.a), b = to.get(t.b); if (a === undefined || b === undefined) continue; met.set(key(a, b), t); next[a].push(T[b]); next[b].push(T[a]); }
  // Boards side by side, glued edge to edge, are one wide board.
  { const lot = T.map((o) => o.n), top = (n: number): number => (lot[n] === n ? n : top(lot[n])); for (const t of met.values()) { const a = T[to.get(t.a)!], b = T[to.get(t.b)!]; if (a.wood === "solid" && b.wood === "solid" && a.name === b.name && t.spots[0] && a.ax[0].s < 0.5 * a.ax[1].s && abs(dot(a.ax[1].u, t.spots[0].n)) > 0.95 && abs(dot(b.ax[1].u, t.spots[0].n)) > 0.95) lot[top(a.n)] = top(b.n); } const sum = new Map<number, number>(); for (const o of T) sum.set(top(o.n), (sum.get(top(o.n)) ?? 0) + o.ax[1].s); for (const o of T) o.wide = sum.get(top(o.n))!; }
  /** Where two touch, with every normal pointing out of the first and into the second. */
  const faces = (a: One, h: One): Spot[] => { const t = met.get(key(a.n, h.n)); return !t ? [] : t.a === a.i ? t.spots : t.spots.map((q) => ({ ...q, n: neg(q.n) })); }, areaOf = (a: One, h: One) => met.get(key(a.n, h.n))?.area ?? 0, load = laid.bears?.kg ?? 0, /** What a joint between two has to take: the lighter one, and some of what's put on the whole. */ share = (a: One, b: One) => min(a.kg, b.kg) + (max(a.big, b.big) > 250 ? min(load, 100) * 0.25 : 0);
  /** The movement that lies between two, if they don't go everywhere together. */
  const between = (a: One, h: One): number | undefined => a.up.filter((m) => !h.up.includes(m)).at(-1) ?? h.up.filter((m) => !a.up.includes(m)).at(-1), rides = (m: number) => (o: One) => o.up.includes(m), reach = (o: One, u: Vec) => [0, 1, 2].reduce((q, k) => q + abs(u[k]) * (o.o.hi[k] - o.o.lo[k]), 0), ends = (l: One[], u: Vec, at: Vec): [number, number] => [min(...l.map((o) => dot(sub(o.mid, at), u) - reach(o, u) / 2)), max(...l.map((o) => dot(sub(o.mid, at), u) + reach(o, u) / 2))];
  /** Whether the first goes through, into or round the second, or sits in a pocket in it. */
  const rel = (a: One, h: One): "through" | "socket" | "around" | "pocket" | "" => { const c = x.cut(a.i, h.i), l = faces(a, h), A = l.reduce((q, y) => q + y.area, 0), ring = l.length > 2 && hypot(...l.reduce((q, y) => add(q, mul(y.n, y.area)), [0, 0, 0] as Vec)) < 0.45 * A; if (a.bar && (c === h.i || (ring && c !== a.i && !(h.bar && h.bar.d < a.bar.d)))) { const wide = reach(h, a.bar.u); return a.bar.long > wide + 1 && abs(dot(sub(a.mid, h.mid), a.bar.u)) < (a.bar.long - wide) / 2 + 1 ? "through" : "socket"; } if (h.bar && (c === a.i || ring)) return "around"; if (c === h.i) return "pocket"; /* A ring in a round hole, or a plug in a square one. */ if (!ring || c === a.i || h.bar) return ""; return l.reduce((q, y) => q + dot(y.n, sub(y.at, a.mid)) * y.area, 0) > 0 ? "pocket" : ""; };

  // ---- what somebody sees ----
  const live = T.filter((o) => o.fam !== "fill"), lo = [0, 1, 2].map((k) => min(...live.map((o) => o.o.lo[k]))) as Vec, hi = [0, 1, 2].map((k) => max(...live.map((o) => o.o.hi[k]))) as Vec, whole = max(...hi.map((v, k) => v - lo[k])), mid = lo.map((v, k) => (v + hi[k]) / 2) as Vec, rough = /outside|garden|ground|street|roof|water/.test(x.where ?? ""), hung = /wall|hung|ceiling/.test(`${x.where ?? ""} ${laid.held ?? ""}`), /* Somebody sitting across the room, or at the table it stands on: from there the edges and legs show as much as the top. */ D = whole > 330 || rough ? max(2300, 1.8 * whole) : 900, high = hung ? hi[2] + 200 : whole > 330 || rough ? lo[2] + max(1150, 0.55 * (hi[2] - lo[2])) : hi[2] + 300;
  /** Where somebody's eyes might be, and how much each counts: in front, then either side, then behind. */
  const eyes = ([[0, 0.5], [50, 0.45], [-50, 0.45], [105, 0.25], [-105, 0.25], [180, 0.15]] as const).filter(([a]) => !hung || abs(a) < 90).map(([a, w]) => { const r = (a * Math.PI) / 180, far = D + hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2; return { p: [mid[0] + far * Math.cos(r), mid[1] + far * Math.sin(r), high] as Vec, w }; });
  /** How much a place on the outside of something is looked at, sat on or eaten at: 0 where nobody sees it, 1 on a front, 2 and more on a top. `n` is the way it faces. */
  const notice = (l: { p: Vec; n: Vec }[]): number[] => {
    const asks = l.flatMap(({ p, n }, i) => eyes.flatMap((e) => { const d = sub(e.p, p), L = hypot(...d), c = dot(d, n) / L; return c > 0.03 ? [{ i, w: e.w * Math.sqrt(c), r: { a: add(p, mul(n, 0.6)), b: e.p, of: live } as Ray }] : []; })), seen = through(asks.map((q) => q.r)), out = l.map(() => 0); asks.forEach((q, k) => { if (!seen[k].length) out[q.i] += q.w; });
    return out.map((v, i) => { const { p, n } = l[i], top = n[2] > 0.7 && (whole > 250 ? p[2] - lo[2] < 1450 : true); return v * (top ? (rough ? 1.5 : 2.2) : rough ? 0.35 : 1); });
  };
  return { x, all, laid, moves, T, met, next, faces, areaOf, load, share, between, rides, reach, ends, rel, lo, hi, whole, rough, hung, notice, live };
}
/** What takes a screw, a bolt or a good glue. */
export const HARDS = new Set<Family>(["metal", "wood", "print", "clear"]);
/** Is this face of a piece its end, or a sheet's edge, where glue alone holds badly? */
export const endOn = (o: One, n: Vec): boolean => { const c = o.ax.map((a) => abs(dot(a.u, n))); if (o.bar) return abs(dot(o.bar.u, n)) > 0.7; if (o.wood === "sheet") return c[0] < 0.6; return o.ax[2].s > 1.3 * o.ax[1].s ? c[2] > 0.7 : o.ax[0].s < 0.4 * o.ax[1].s && c[0] < 0.6; };
/** A wide flat piece of solid wood: it swells and shrinks across its width with the seasons, so it can't be glued down all over. */
export const panel = (o: One): boolean => o.wood === "solid" && o.ax[0].s < 0.3 * o.ax[1].s && o.wide > 230;
