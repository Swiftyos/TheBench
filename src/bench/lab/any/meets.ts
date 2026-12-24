// Where the parts of anything meet: which two, where, how big that place is, which way it faces, and what holds them together there. Every other sum in this folder starts from this, so none of them has to be told how a thing goes together.
import type { Kernel, Shape } from "../../geometry";
import type { Built, Item, Link } from "../../machine/model";
import { add, cross, dot, euler, len, mul, sub, times, turned, unit, type Vec } from "../../sim/engine";
import { bodies, type Body } from "../clash";
import { facing, gaps, treeOf, type Pair, type Placed, type Spot } from "../touch";
import { firm, read, type Hold } from "./words";

/** Two parts this close, in mm, lie against each other: glue, paint and a free fit all take up some room. */
export const CLOSE = 0.6;
/** Foam tape, hook-and-loop and a thick bead of glue reach this far, mm. */
export const REACH = 3.2;
export type { Spot };
/** One screw, bolt, nail or dowel: which item it's part of, its middle, which way it points, and its size. */
export type Pin = { item: number; at: Vec; u: Vec; d: number; long: number; parts: number[] };
export type Meet = { a: number; c: number; gap: number; area: number; at: Vec; spots: Spot[]; pins: Pin[]; /** What holds them, and whose words say so. Nothing if nobody says. */ hold: Hold | null; by: number; /** They're on two sides of a joint. */ joint?: { link: number; kind: "hinge" | "slide" | "turn"; at: Vec; u: Vec; /** Which of the two moves. */ moves: number }; /** Drawn into one another, so where they meet is a guess. */ sunk?: true };
export type Web = { b: Built; meets: Meet[]; /** Every place one part meets another. */ of: Meet[][]; bodies: (Body | null)[]; /** Parts that only hold others together. */ pins: Set<number>; /** Which rigid lump each link belongs to. */ lump: number[] };

const FIXING = /\b(screw|bolt|nut|washer|nail|rivet|pin|dowel|insert|stud|brad|staple)s?\b/i;
/** Is it only there to hold two others together? */
export const isPin = (i: Item, kg: number) => !!i.through || (i.how === "buy" && kg < 0.4 && FIXING.test(i.name) && !/\b(holder|driver|box|rolling|bowling|clothes|safety|badge|wing nut)\b/i.test(i.name));
/** The rigid lump each link is part of: links with a fixed joint between them move as one. */
export const lumpsOf = (links: Link[]) => links.map((_, i) => { let k = i; while (links[k].joint === "fixed" && links[k].parent >= 0 && !links[k].loose) k = links[k].parent; return k; });

/** A shape's separate pieces, each as a shape of its own. */
function pieces(s: Shape): Shape[] {
  const P = s.positions, T = s.triangles, up = new Int32Array(P.length / 3); for (let i = 0; i < up.length; i++) up[i] = i; const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < T.length; i += 3) { const a = top(T[i]); up[top(T[i + 1])] = a; up[top(T[i + 2])] = top(a); }
  const by = new Map<number, number[]>(); for (let i = 0; i < T.length; i += 3) { const k = top(T[i]), l = by.get(k); if (l) l.push(T[i], T[i + 1], T[i + 2]); else by.set(k, [T[i], T[i + 1], T[i + 2]]); } if (by.size < 2) return [s];
  return [...by.values()].map((l) => { const to = new Map<number, number>(), pos: number[] = [], tri = l.map((v) => { let n = to.get(v); if (n === undefined) { to.set(v, (n = pos.length / 3)); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return n; }); return { positions: Float32Array.from(pos), triangles: Uint32Array.from(tri) } as Shape; });
}
/** The longest way through a cloud of points, by turning a guess again and again. */
function along(p: ArrayLike<number>): { at: Vec; u: Vec; long: number; d: number } {
  const n = p.length / 3, m: Vec = [0, 0, 0]; let lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 3) { const q: Vec = [p[i], p[i + 1], p[i + 2]]; lo = lo.map((v, k) => Math.min(v, q[k])) as Vec; hi = hi.map((v, k) => Math.max(v, q[k])) as Vec; } for (let k = 0; k < 3; k++) m[k] = (lo[k] + hi[k]) / 2;
  const c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < p.length; i += 3) { const x = p[i] - m[0], y = p[i + 1] - m[1], z = p[i + 2] - m[2]; c[0] += x * x; c[1] += y * y; c[2] += z * z; c[3] += x * y; c[4] += x * z; c[5] += y * z; } let u: Vec = unit([c[0] + 1e-9, c[1] * 0.99 + 1e-9, c[2] * 0.98 + 1e-9]); for (let k = 0; k < 40; k++) u = unit([c[0] * u[0] + c[3] * u[1] + c[4] * u[2], c[3] * u[0] + c[1] * u[1] + c[5] * u[2], c[4] * u[0] + c[5] * u[1] + c[2] * u[2]]);
  let a = Infinity, z = -Infinity; const off: number[] = []; for (let i = 0; i < n; i++) { const d: Vec = [p[i * 3] - m[0], p[i * 3 + 1] - m[1], p[i * 3 + 2] - m[2]], s = dot(d, u); a = Math.min(a, s); z = Math.max(z, s); off.push(len(sub(d, mul(u, s)))); } off.sort((x, y) => x - y); return { at: add(m, mul(u, (a + z) / 2)), u, long: z - a, d: 2 * (off[off.length >> 1] || 0.5) };
}
/** A screw's shape cut into its separate pieces, with the way each one points. The same screw is used again and again, so it's worked out once. */
const cutUp = new WeakMap<Shape, ({ p: Shape } & ReturnType<typeof along>)[]>(), bitsOf = (s: Shape) => { let l = cutUp.get(s); if (!l) cutUp.set(s, (l = pieces(s).map((p) => ({ p, ...along(p.positions) })))); return l; };

/** Where two parts lie against each other, or face each other no further than `close` mm apart. Places too small to matter next to the biggest one are left out. */
export const spots = (A: Placed, C: Placed, close = CLOSE): Spot[] => facing([A, C], [[0, 1, close]], -1)[0].spots;

/** Finds every place two parts of a finished thing meet, and what holds them there. `bin` gets whatever has to be thrown away afterwards. */
export function web(kernel: Kernel, b: Built, bin: { delete(): void }[] = []): Web {
  const { items, links } = b.m, all = bodies(kernel, b, bin, { at: b.rest, every: true }), pins = new Set(items.flatMap((x, n) => (all[n] && isPin(x, b.bulk[n].kg) ? [n] : []))), lump = lumpsOf(links), out: Meet[] = [], of: Meet[][] = items.map(() => []), key = (a: number, c: number) => (a < c ? a * items.length + c : c * items.length + a), had = new Map<number, Meet>(), rest = b.rest;
  /** The joint between two rigid lumps, if there's one. */
  const between = (a: number, c: number): Meet["joint"] => { const p = lump[items[a].link], q = lump[items[c].link], up = (l: number) => (links[l].parent < 0 ? -1 : lump[links[l].parent]), l = up(p) === q ? p : up(q) === p ? q : -1; if (l < 0 || links[l].loose || (links[l].joint !== "hinge" && links[l].joint !== "slide")) return undefined; const kind = links[l].joint === "slide" ? "slide" as const : links[l].hi - links[l].lo > 7 ? "turn" as const : "hinge" as const; return { link: l, kind, at: rest[l].at, u: unit(turned(rest[l].turn, links[l].axis)), moves: l === p ? a : c }; };
  /* The boards of one box go together as one piece. */ const same = (a: number, c: number) => !!items[a].piece && items[a].piece === items[c].piece && items[a].type !== items[c].type && items[a].link === items[c].link;
  const words = (a: number, c: number): { hold: Hold | null; by: number } => { const [first, last] = a < c ? [a, c] : [c, a]; if (same(a, c)) return { hold: { said: "made as one piece", stuck: /^(pine|softwood|cedar|ply|mdf|oak|walnut|balsa|bamboo|card|cardboard|paper|mache)$/.test(String(items[a].mat)) ? "pva" : "epoxy" }, by: last }; const on = (i: number) => { const v = (items[i] as Item & { on?: string | string[] }).on; return v === undefined ? null : Array.isArray(v) ? v : [v]; };
    // Somebody who says what it's on is joined to that, and only touches the rest.
    const ol = on(last), of_ = on(first); if (ol || of_) { if (ol?.includes(items[first].key)) return { hold: read(items[last].fix), by: last }; if (of_?.includes(items[last].key)) return { hold: read(items[first].fix), by: first }; return { hold: { said: "", rests: true }, by: last }; }
    const l = read(items[last].fix); return l ? { hold: l, by: last } : { hold: read(items[first].fix), by: first }; };
  const put = (m: Meet) => { out.push(m); had.set(key(m.a, m.c), m); of[m.a].push(m); of[m.c].push(m); return m; };
  const meet = (a: number, c: number, o: Pick<Meet, "gap" | "area" | "at" | "spots"> & { sunk?: true }): Meet => { const joint = between(a, c), apart_ = lump[items[a].link] !== lump[items[c].link]; return put({ a, c, pins: [], ...(joint ? { hold: { said: items[joint.moves].fix ?? "", moves: joint.kind }, by: joint.moves, joint } : apart_ ? { hold: { said: "", rests: true as const }, by: Math.max(a, c) } : words(a, c)), ...o }); };
  const by = all.flatMap((x, n) => (x ? [n] : [])), put_ = new Map(by.map((n, i) => [n, i])), stand = by.map((n) => all[n]!), /** Near enough to be worth asking about. */ close = (a: number, c: number, most: number) => { const A = all[a]!, C = all[c]!, d = sub(A.mid, C.mid), r = A.r + C.r + most; return dot(d, d) <= r * r; }, ask = (l: [number, number][], most: number) => facing(stand, l.map(([a, c]): Pair => [put_.get(a)!, put_.get(c)!, most])), where = (list: Spot[], area: number) => mul(list.reduce((s, x) => add(s, mul(x.at, x.area)), [0, 0, 0] as Vec), 1 / area);
  const near2 = by.filter((n) => !pins.has(n)), pairs = near2.flatMap((a, i) => near2.slice(i + 1).flatMap((c): [number, number][] => (close(a, c, CLOSE) ? [[a, c]] : []))); ask(pairs, CLOSE).forEach(({ spots: list, area, gap: g }, n) => {
    const [a, c] = pairs[n], A = all[a]!, C = all[c]!; if (area > 1) { meet(a, c, { gap: 0, area, at: where(list, area), spots: list }); return; } if (g > CLOSE) return;
    // Nothing lies flat against anything, so one is drawn into the other, or they meet at a corner.
    const small = A.r < C.r ? A : C, big = small === A ? C : A, own = small.cut(), near = big.by(small.mid, small.r); let both: any; try { both = own && near ? own.intersect(near) : null; } catch { both = null; } if (both) bin.push(both);
    if (both && !both.isEmpty() && both.volume() > 0.05) { const p = both.boundingBox(), lo = p.min as Vec, hi = p.max as Vec, s = sub(hi as Vec, lo as Vec), k = s.indexOf(Math.min(...s)), [i, j] = [0, 1, 2].filter((x) => x !== k), e = (x: number): Vec => [x === 0 ? 1 : 0, x === 1 ? 1 : 0, x === 2 ? 1 : 0], area = Math.max(1, both.surfaceArea() / 2), at = mul(add(lo, hi), 0.5) as Vec; meet(a, c, { gap: 0, area, at, spots: [{ at, n: mul(e(k), Math.sign(dot(e(k), sub(C.mid, A.mid))) || 1), area, u: e(i), v: e(j), hu: s[i] / 2, hv: s[j] / 2 }], sunk: true }); }
    else { const n = unit(sub(C.mid, A.mid)), at = add(small.mid, mul(small === A ? n : mul(n, -1), Math.min(small.r, small.thin / 2))), u = unit(Math.abs(n[2]) < 0.9 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0])); meet(a, c, { gap: g, area: 1, at, spots: [{ at, n, area: 1, u, v: cross(n, u), hu: 0.5, hv: 0.5 }] }); }
  });
  // Somebody who says it's glued or taped, but is drawn a little way off: that's the thickness of the tape.
  for (let i = 0; i < items.length; i++) { const A = all[i]; if (!A || pins.has(i)) continue; const own = read(items[i].fix); if (!own || !firm(own) || own.moves || of[i].some((m) => m.hold && firm(m.hold))) continue; const round = near2.filter((c) => c !== i && lump[items[c].link] === lump[items[i].link] && !had.has(key(i, c)) && close(i, c, REACH)).map((c): [number, number] => (i < c ? [i, c] : [c, i])); let best: { p: [number, number]; list: Spot[]; area: number } | undefined; ask(round, REACH).forEach((x, n) => { if (x.area > (best?.area ?? 1)) best = { p: round[n], list: x.spots, area: x.area }; });
    if (best) { const m = meet(...best.p, { gap: REACH, area: best.area, at: where(best.list, best.area), spots: best.list }); m.hold = own; m.by = i; } }
  for (const s of pins) {
    const it = items[s], B = all[s]!, l = b.rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)), near = (it.through?.filter((x) => !pins.has(x)) ?? items.flatMap((_, x) => { const C = all[x]; if (!C || pins.has(x)) return []; const d = sub(B.mid, C.mid), r = B.r + C.r + CLOSE; return dot(d, d) > r * r ? [] : [x]; })), said = `${it.size ?? ""} ${it.name}`.match(/\bM(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*×/);
    const bits = b.shapes[s].flatMap(bitsOf), most = Math.max(...bits.map((x) => x.long)); for (const x of bits) { if (x.long < most * 0.5) continue; const bit: Placed = { trees: [treeOf(x.p)], R, t }, at = add(turned(R, x.at), t), room = gaps([bit, ...near.map((n) => all[n]!)], near.map((_, n): Pair => [0, n + 1, CLOSE]), CLOSE), parts = near.filter((_, n) => room[n] < Infinity);
      if (parts.length < 1) continue; const u = turned(R, x.u), pin: Pin = { item: s, at, u, d: said ? Number(said[1] ?? said[2]) : Math.min(x.d, 12), long: x.long, parts }, order = [...parts].sort((p, q) => dot(sub(all[p]!.mid, at), u) - dot(sub(all[q]!.mid, at), u)); let joined = false; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const m = had.get(key(parts[i], parts[j])); if (m) { m.pins.push(pin); joined = true; } }
      if (!joined) for (let i = 1; i < order.length; i++) { const [p, q] = order[i - 1] < order[i] ? [order[i - 1], order[i]] : [order[i], order[i - 1]], v = unit(Math.abs(u[2]) < 0.9 ? cross(u, [0, 0, 1]) : cross(u, [1, 0, 0])); meet(p, q, { gap: 0, area: 0, at, spots: [{ at, n: dot(u, sub(all[q]!.mid, all[p]!.mid)) < 0 ? mul(u, -1) : u, area: 0, u: v, v: cross(u, v), hu: pin.d, hv: pin.d }] }).pins.push(pin); } }
  }
  // Screws that are really there say more than words do.
  for (const m of out) if (m.pins.length && !m.joint) { const p = m.pins[0], hold = m.hold && !m.hold.rests ? m.hold : { said: m.hold?.said || items[p.item].name }; delete (hold as Hold).rests; m.hold = { ...hold, pins: { n: m.pins.length, d: p.d, long: p.long, each: true, kind: hold.pins?.kind ?? (/bolt|nut|\bM\d/i.test(`${items[p.item].name} ${items[p.item].size ?? ""}`) ? "bolt" : /nail|pin\b|brad/i.test(items[p.item].name) ? "nail" : /rivet/i.test(items[p.item].name) ? "rivet" : /dowel/i.test(items[p.item].name) ? "dowel" : "screw") } }; }
  return { b, meets: out, of, bodies: all, pins, lump };
}
/** Which way is out of a part at a place it meets another. */
export const outOf = (m: Meet, s: Spot, part: number): Vec => (m.a === part ? s.n : mul(s.n, -1));
export const other = (m: Meet, part: number) => (m.a === part ? m.c : m.a);
