// Whatever turns, swings and slides: axles and what they run in, wheels, cranks, pulleys, gears and springs, and one solver that says where every pin of a mechanism goes when one of them is pushed. For any way of putting things together.
import { hull, join, plate, put, rod, spin, tube, type Axis, type V2 } from "../../machine/solid";
import type { Bitty } from "../forms";
import { gearLine, meshes } from "../recipes/workshop-parts";
import { barFor, matOf, stockUp, type Of, type Piece, type Seat, type Table, type Vec } from "./way";

/** Which way an axle points: front to back, left to right, or up. */
export type Along = 0 | 1 | 2;
export const RAD = Math.PI / 180;
/** The two directions across an axle, in the order that turning it takes the first towards the second. */
const ACROSS: [Along, Along][] = [[1, 2], [2, 0], [0, 1]], AX: Axis[] = ["x", "y", "z"], clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v));
export const pointing = (a: Along, by = 1): Vec => [a === 0 ? by : 0, a === 1 ? by : 0, a === 2 ? by : 0];
/** So far along an axle from here. */
export const along = (c: Vec, a: Along, by: number): Vec => c.map((v, i) => (i === a ? v + by : v)) as Vec;
/** A size, or an offset, by what it means to an axle: the way it points, and the two ways across. For an axle that lies down the last one is up. */
export const laid = (a: Along, long: number, across: number, up: number): Vec => (a === 0 ? [long, across, up] : a === 1 ? [across, long, up] : [up, across, long]);

// ---- pins and bars ----
/** A flat mechanism as it's drawn. Two numbers to a pin, in whichever plane it lies. */
export type Bars = {
  pins: Record<string, V2>; /** Pins that share a stiff piece: two for a bar, more for a plate. */ bars: string[][]; /** Pins that never move. */ fixed: string[];
  /** Pins that keep to a line: straight on this way, or in a slot along two other pins that may move themselves. */ slides?: Record<string, V2 | [string, string]>;
  /** What's pushed: a pin going round a fixed one, in degrees, or a pin pushed this way, in millimetres. */ push: { pin: string; round: string } | { pin: string; way: V2 }; lo: number; hi: number;
};
export type Moved = {
  /** As far as it really goes. Less than you asked for when something jams or won't reach. */ lo: number; hi: number; /** Where every pin is then. */ at(x: number): Record<string, V2>;
  /** How far a bar turns, in degrees, by itself or against another one it rides on: a table for `Motion.by`. Add `flip` when the axle points away from you. */ turns(bar: [string, string], against?: [string, string], flip?: boolean): [number, number][]; /** How far a pin goes this way, in millimetres. */ goes(pin: string, way: V2): [number, number][];
};
/** Where everything goes when one part of it is pushed. Every bar keeps its length: Newton's method, from the last place it was in. */
export function linkage(m: Bars, steps = 120): Moved {
  const p = m.push, free = Object.keys(m.pins).filter((k) => !m.fixed.includes(k) && k !== p.pin), n = free.length * 2, gap = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]), P0 = m.pins[p.pin];
  const led = (x: number): V2 => { if ("way" in p) { const L = Math.hypot(...p.way); return [P0[0] + (p.way[0] / L) * x, P0[1] + (p.way[1] / L) * x]; } const c = m.pins[p.round], s = Math.sin(x * RAD), k = Math.cos(x * RAD), d = [P0[0] - c[0], P0[1] - c[1]]; return [c[0] + d[0] * k - d[1] * s, c[1] + d[0] * s + d[1] * k]; };
  const pairs = m.bars.flatMap((b) => b.slice(1).flatMap((q, i): [string, string][] => (i ? [[b[0], q], [b[1], q]] : [[b[0], q]]))).map(([a, b]) => ({ a, b, L: gap(m.pins[a], m.pins[b]) })), side = (q: V2, a: V2, w: V2) => ((q[0] - a[0]) * w[1] - (q[1] - a[1]) * w[0]) / (Math.hypot(...w) || 1);
  const lines = Object.entries(m.slides ?? {}).map(([k, w]) => { const slot = typeof w[0] === "string", of = (at: (k: string) => V2) => { if (!slot) return side(at(k), m.pins[k], w as V2); const a = at(w[0] as string), b = at(w[1] as string); return side(at(k), a, [b[0] - a[0], b[1] - a[1]]); }; return { of, was: of((q) => m.pins[q]) }; });
  const place = (X: number[], x: number) => (k: string): V2 => { const i = free.indexOf(k); return i >= 0 ? [X[2 * i], X[2 * i + 1]] : k === p.pin ? led(x) : m.pins[k]; }, off = (X: number[], x: number) => { const at = place(X, x); return [...pairs.map((q) => gap(at(q.a), at(q.b)) - q.L), ...lines.map((l) => l.of(at) - l.was)]; }, worst = (r: number[]) => Math.max(0, ...r.map(Math.abs));
  const settle = (X0: number[], x: number): number[] | null => {
    let X = [...X0]; for (let it = 0; it < 30; it++) {
      const r = off(X, x); if (worst(r) < 1e-7) return X; const J = X.map((_, i) => { const Y = [...X]; Y[i] += 1e-5; const q = off(Y, x); return q.map((v, k) => (v - r[k]) / 1e-5); }), A = J.map((c, i) => [...J.map((d, j) => c.reduce((s, v, k) => s + v * d[k], i === j ? 1e-9 : 0)), -c.reduce((s, v, k) => s + v * r[k], 0)]);
      for (let i = 0; i < n; i++) { let b = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[b][i])) b = j; [A[i], A[b]] = [A[b], A[i]]; if (Math.abs(A[i][i]) < 1e-14) continue; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } } X = X.map((v, i) => v + (Math.abs(A[i][i]) < 1e-14 ? 0 : A[i][n] / A[i][i]));
    } return worst(off(X, x)) < 1e-3 ? X : null;
  };
  const start = free.flatMap((k) => m.pins[k]), down = Math.round(((steps - 1) * Math.max(0, -m.lo)) / Math.max(1e-9, m.hi - m.lo)), go = (to: number, many: number) => { const list: { x: number; X: number[] }[] = []; let a = start, b = start; for (let i = 1; i <= many; i++) { const x = (to * i) / many, X = settle(b.map((v, k) => 2 * v - a[k]), x) ?? settle(b, x); if (!X) break; list.push({ x, X }); a = b; b = X; } return list; };
  const all = [...go(Math.min(0, m.lo), down).reverse(), { x: 0, X: start }, ...go(Math.max(0, m.hi), steps - 1 - down)], angle = ([a, b]: [string, string]) => { let last = NaN; return all.map(({ x, X }) => { const at = place(X, x), q = at(a), r = at(b); let v = Math.atan2(r[1] - q[1], r[0] - q[0]) / RAD; if (!Number.isNaN(last)) v += 360 * Math.round((last - v) / 360); return (last = v); }); }, zero = all.findIndex((s) => s.x === 0);
  return {
    lo: all[0].x, hi: all.at(-1)!.x, at: (x) => { const i = clamp(all.findIndex((s) => s.x >= x), 1, all.length - 1), a = all[i - 1] ?? all[0], b = all[i] ?? a, f = b.x === a.x ? 0 : clamp((x - a.x) / (b.x - a.x), 0, 1), X = a.X.map((v, k) => v + (b.X[k] - v) * f), at = place(X, x); return Object.fromEntries(Object.keys(m.pins).map((k) => [k, at(k)])); },
    turns: (bar, against, flip) => { const u = angle(bar), w = against ? angle(against) : u.map(() => 0), s = flip ? -1 : 1; return all.map(({ x }, i) => [x, s * (u[i] - u[zero] - (w[i] - w[zero]))]); },
    goes: (pin, way) => { const L = Math.hypot(...way), a = m.pins[pin]; return all.map(({ x, X }) => { const q = place(X, x)(pin); return [x, ((q[0] - a[0]) * way[0] + (q[1] - a[1]) * way[1]) / L]; }); },
  };
}

// ---- axles ----
/** Steel and wooden rod as shops sell it, and the ball bearing for each: outside and width, mm. The usual sizes, from memory. */
const RODS = [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40], BALLS: Record<number, [number, number]> = { 3: [10, 4], 4: [13, 5], 5: [16, 5], 6: [19, 6], 8: [22, 7], 10: [26, 8], 12: [28, 8], 16: [35, 11], 20: [42, 12], 25: [47, 12], 30: [55, 13] };
const STIFF = new Set<Of>(["steel", "aluminium", "brass", "copper", "wood", "hardwood", "bamboo", "printed plastic"]);
/** The next round bar up that shops sell: rods and dowels come in other sizes than planks. What's printed can be any size. */
export const rodUp = (of: Of, d: number) => (of === "printed plastic" ? Math.ceil(d * 2) / 2 : RODS.find((x) => x >= d - 0.05) ?? stockUp(of, d));
export type Run = { d: number; of: Of; /** The ball bearing it runs in, if it wants one: outside and width. */ ball?: [number, number]; /** How wide what it runs in has to be, so there's enough left round the hole. */ eye: number };
/** How thick an axle has to be for so much force across it (N), held at both ends this far apart, or sticking out this far. Ball bearings when it's fast, heavy, or somebody asked for them. */
export function axleFor(t: Table, o: { push: number; gap: number; over?: boolean; fast?: boolean; piece?: Piece; most?: number }): Run {
  const picked = o.piece && t.word(o.piece)?.of, most = o.most ?? 40, own = picked ?? o.piece?.of, size = (of: Of) => { const need = Math.max(barFor(of, Math.max(o.gap, 5), o.push, { both: !o.over, share: 0.006 }), matOf(of).e > 40e9 ? 3 : of === "bamboo" ? 4 : 6); return RODS.find((x) => x >= need - 0.05) ?? Math.ceil(need); }, of: Of = own && STIFF.has(own) && size(own) <= (picked ? Math.max(1.5 * most, 12) : most) ? own : "steel", d = o.piece?.given?.find((v) => v !== null && v < 60) ?? size(of), ball = o.fast || o.push > 60 || t.all("bearing").some((p) => !t.placed(p)) ? BALLS[d] : undefined;
  // What somebody picked wins, as thick as it has to be, unless it can't hold.
  if (picked && of !== picked) t.say(`${o.piece!.name}: stays steel, because ${STIFF.has(picked) ? `one of ${picked} would have to be ${Math.round(size(picked))} mm thick` : `${picked} would bend`}`);
  return { d, of, ...(ball ? { ball } : {}), eye: ball ? ball[0] + Math.max(6, ball[0] * 0.35) : d * 2.2 + 2 };
}
/** Puts an axle through whatever holds it, from `a` to `b` along its line. `turns` says what somebody does, and then it goes round with everything on it. Without it it's fixed, and the wheels turn on it. Ball bearings go in each thing it runs in. */
export function axle(t: Table, run: Run, o: { at: Vec; along: Along; from: number; to: number; in: { p: Piece; at: number }[]; turns?: string; piece?: Piece; name?: string; on?: string; by?: Seat["by"]; lo?: number; hi?: number }): { p: Piece; id?: string } {
  const p = o.piece ?? t.add({ name: o.name ?? "Axle", shape: "rod", of: run.of, does: "what turns runs on it", why: "it needs something to turn on", role: "axle" }), L = o.to - o.from, z = laid(o.along, L, run.d, run.d), mid = along(o.at, o.along, (o.from + o.to) / 2); if (p.shape !== "rod" && p.shape !== "tube") t.turnInto(p, "rod"); p.of = run.of; p.moves = o.turns ? "turns" : "fixed"; const k = t.seats.get(t.pieces.indexOf(p))?.length ?? 0;
  t.put(p, { at: mid, size: z, on: o.in.map((q) => q.p), by: o.by ?? "through", way: pointing(o.along) });
  if (run.ball && o.in.length) { const [D, w] = run.ball, b = t.all("bearing")[0] ?? t.add({ name: "Ball bearing", shape: "bought", of: "electronics", does: `lets the ${p.name.toLowerCase()} turn easily`, why: "so it runs freely and doesn't wear its hole", role: "bearing" }); b.shape = "bought"; b.of = "electronics"; b.kg = (D * D - run.d * run.d) * w * 4e-6; b.held = { fix: "pressed in", how: `Bore a ${D} mm hole ${w} mm deep and press it in square, with a block over its outer ring.` }; t.put(b, ...o.in.map((q): Seat => ({ at: along(o.at, o.along, q.at), size: laid(o.along, w, D, D), by: "around", on: [p], way: pointing(o.along) }))); }
  const id = o.turns ? t.move(p, { k, joint: "hinge", at: o.at, axis: pointing(o.along), lo: o.lo ?? 0, hi: o.hi ?? 360, says: o.turns, ...(o.on ? { on: o.on } : {}) }) : undefined; return { p, ...(id ? { id } : {}) };
}
/** Something round on an axle. It goes round with it, or with `spins` it turns on it by itself. */
export function wheelOn(t: Table, p: Piece, ax: Piece, o: { at: Vec; along: Along; d: number; wide: number; spins?: string; on?: string; as?: Seat["as"] }): string | undefined {
  const k = t.seats.get(t.pieces.indexOf(p))?.length ?? 0; p.moves = o.spins ? "turns" : "fixed"; t.put(p, { at: o.at, size: laid(o.along, o.wide, o.d, o.d), on: [ax], by: "around", way: pointing(o.along), ...(o.as ? { as: o.as } : {}) }); return o.spins ? t.move(p, { k, joint: "hinge", at: o.at, axis: pointing(o.along), lo: 0, hi: 360, says: o.spins, ...(o.on ? { on: o.on } : {}) }) : undefined;
}
/** Spread evenly round an axle, each pointing straight out from it: blades, paddles, spokes, seats. `r` is out to the inside of each; `size` is along the axle, the way round, and outwards. The first points up, or to the front when the axle stands. */
export function around(t: Table, p: Piece, o: { at: Vec; along: Along; r: number; size: Vec; n?: number; from?: number } & Partial<Omit<Seat, "at" | "size">>): Seat[] {
  const { at, along: a, r, size: [long, across, out], n = p.n, from = 0, ...more } = o, R = r + out / 2; return t.put(p, ...Array.from({ length: n }, (_, i): Seat => { const g = from + (360 * i) / n, s = Math.sin(g * RAD), c = Math.cos(g * RAD); return a === 0 ? { at: [at[0], at[1] - R * s, at[2] + R * c], size: [long, across, out], roll: g, way: [0, 0, 1], ...more } : a === 1 ? { at: [at[0] + R * s, at[1], at[2] + R * c], size: [across, long, out], tip: g, way: [0, 0, 1], ...more } : { at: [at[0] + R * c, at[1] + R * s, at[2]], size: [out, across, long], turn: g, way: [1, 0, 0], ...more }; }));
}

// ---- their own shapes ----
/** A blade set at a slant, so it moves air or catches the wind: narrow at its root and widest near its end. Its box is along the axle, the way round, and outwards. */
export const bladed = (a: Along, t: number, slant = 24) => (z: Vec): Bitty[] => {
  const [long, across, out] = a === 0 ? z : a === 1 ? [z[1], z[0], z[2]] : [z[2], z[1], z[0]], chord = Math.max(2, Math.min((across - t * Math.sin(slant * RAD)) / Math.cos(slant * RAD), (long - t * Math.cos(slant * RAD)) / Math.sin(slant * RAD))), at = (f: number): Vec[] => { const c = (chord / 2) * (0.42 + 0.58 * Math.sin(Math.min(1, f * 1.35) * (Math.PI / 2)) ** 0.8) * (f > 0.9 ? 1 - ((f - 0.9) / 0.1) ** 2 * 0.35 : 1); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): Vec => { const x = (v * t) / 2, y = u * c, s = Math.sin(slant * RAD), k = Math.cos(slant * RAD), X = x * k + y * s, Y = -x * s + y * k, h = (f - 0.5) * out; return a === 0 ? [X, Y, h] : a === 1 ? [-Y, X, h] : [h, Y, X]; }); };
  return [{ id: "", name: "", s: { k: "loft", rings: [0, 0.15, 0.35, 0.6, 0.8, 0.9, 0.96, 1].map(at) } }];
};
/** How big a box a slanted blade needs: along the axle and the way round. */
export const slanted = (chord: number, t: number, slant = 24): [number, number] => [chord * Math.sin(slant * RAD) + t * Math.cos(slant * RAD), chord * Math.cos(slant * RAD) + t * Math.sin(slant * RAD)];
/** A wheel with a rim, a hub and spokes. */
export const spoked = (a: Along, n = 8) => (z: Vec): Bitty[] => { const T = z[a], R = z[ACROSS[a][0]] / 2, rim = clamp(R * 0.09, 3, 45), hub = clamp(R * 0.14, 5, 60), q = clamp(R * 0.028, 1.5, 14), turn: Vec | undefined = a === 2 ? undefined : a === 0 ? [0, 90, 0] : [90, 0, 0]; return [{ id: "", name: "", s: put(join(tube(R, R - rim, T, "z", [0, 0, 0], 64), rod(hub, T, "z", [0, 0, 0], 32), ...Array.from({ length: n }, (_, i) => put(rod(q, R - rim / 2 - hub * 0.6, "x", [(R - rim / 2 + hub * 0.6) / 2, 0, 0], 12), [0, 0, 0], [0, 0, (360 * i) / n]))), [0, 0, 0], turn) }]; };
/** A wheel with a groove round it, for a cord or a belt. */
export const grooved = (a: Along) => (z: Vec): Bitty[] => { const T = z[a] / 2, R = z[ACROSS[a][0]] / 2, g = Math.min(T * 0.75, R * 0.3); return [{ id: "", name: "", s: put(spin([[0, -T], [R, -T], [R, -T * 0.8], [R - g, -T * 0.18], [R - g, T * 0.18], [R, T * 0.8], [R, T], [0, T]], [0, 0, 0], "z", 48), [0, 0, 0], a === 2 ? undefined : a === 0 ? [0, 90, 0] : [90, 0, 0]) }]; };

/** A wheel that turns a cord round a corner, on a pin of its own between two cheeks. Gives back the pin, and how far from its middle the cord runs. */
export function pulley(t: Table, p: Piece, o: { at: Vec; along: Along; d: number; cord: number; push: number; in: { p: Piece; at: number }[]; pin?: Piece; name?: string }): { pin: Piece; r: number } {
  const half = Math.max(...o.in.map((q) => Math.abs(q.at) + Math.min(...t.size(q.p)) / 2)), run = axleFor(t, { push: o.push, gap: 2 * half, most: o.d * 0.3, piece: o.pin }), ax = axle(t, { ...run, ball: undefined }, { at: o.at, along: o.along, from: -half - 1, to: half + 1, in: o.in, piece: o.pin, name: o.name ?? "Pulley pin" }); t.turnInto(p, "wheel", ["cloth", "paper", "card", "felt", "foam", "rope", "electronics"].includes(p.of) ? "wood" : p.of); p.form = grooved(o.along); wheelOn(t, p, ax.p, { at: o.at, along: o.along, d: o.d, wide: Math.max(4, o.cord * 2.4) }); return { pin: ax.p, r: o.d / 2 - 0.4 * o.cord };
}

// ---- what turns them ----
/** A crank on the end of an axle, as long as a hand needs for that much turning (N·m): fingers push with 12 N, a hand with 60 (nominal). `side` is which way along the axle its handle points. */
export function crank(t: Table, ax: Piece, o: { at: Vec; along: Along; side: 1 | -1; d: number; need?: number; most?: number; piece?: Piece }): Piece {
  const light = (o.need ?? 0.3) < 1, push = light ? 12 : 60, r = clamp(((o.need ?? 0.3) / push) * 1000, light ? 22 : 90, Math.min(o.most ?? 1e9, light ? 60 : 200)), hand = light ? clamp(r * 0.8, 16, 34) : 100, q = light ? 5 : 13, T = clamp(o.d * 0.9, 4, 14), b = o.d / 2 + Math.max(3, o.d * 0.4), a = o.along;
  const p = o.piece ?? t.all("crank").find((x) => !t.placed(x)) ?? t.add({ name: "Crank", shape: "handle", of: ["steel", "aluminium", "wood", "hardwood", "printed plastic", "plywood"].includes(t.of) ? t.of : "wood", does: "turns it by hand", why: "something has to turn it", role: "crank" }); if (["cloth", "paper", "card", "felt", "rubber", "foam"].includes(p.of)) p.of = "wood"; p.moves = "fixed"; p.shape = "handle";
  // Its box reaches from under the boss to over the grip, so its middle isn't on the axle.
  const long = T + hand, up = r + b + q, w = 2 * Math.max(b, q); p.form = (z) => { const s = o.side, k = z[2] / up, V = (v: number) => v * k - z[2] / 2 + b * k, A = (x: number) => s * (x - long / 2), on = (x: number, v: number): Vec => (a === 0 ? [A(x), 0, V(v)] : a === 1 ? [0, A(x), V(v)] : [V(v), 0, A(x)]); return [{ id: "", name: "", s: join(hull(rod(b, T, AX[a], on(T / 2, 0), 28), rod(q * 0.9, T, AX[a], on(T / 2, r), 24)), rod(q * 0.9, hand + 1, AX[a], on(T + hand / 2 - 0.5, r), 24)) }]; };
  t.put(p, { at: laid(a, 0, 0, up / 2 - b).map((v, i) => v + along(o.at, a, (o.side * long) / 2)[i]) as Vec, size: laid(a, long, w, up), on: [ax], by: "around", way: pointing(a, o.side) }); return p;
}
/** Two gears that mesh, at these two middles. Teeth as fine as the material allows, whole numbers of them, and turned so they fall in each other's gaps. Gives back how far the second turns for each degree of the first. */
export function gears(t: Table, A: Piece, B: Piece, o: { a: Vec; b: Vec; along: Along; wide: number; /** How many times slower the second turns. */ slower: number; onA?: Piece; onB?: Piece }): number {
  const [u, v] = ACROSS[o.along], C = Math.hypot(o.b[u] - o.a[u], o.b[v] - o.a[v]), way = Math.atan2(o.b[v] - o.a[v], o.b[u] - o.a[u]), least = A.of === "printed plastic" ? 1 : matOf(A.of).e > 40e9 ? 0.8 : 2.5, z1 = Math.max(10, Math.min(24, Math.floor((2 * C) / (least * (1 + o.slower))))), z2 = Math.max(10, Math.round(z1 * o.slower)), m = (2 * C) / (z1 + z2), D = (z: number) => m * (z + 2), turn: Vec | undefined = o.along === 2 ? undefined : o.along === 0 ? [90, 0, 90] : [0, -90, -90];
  const face = (z: number, at: number) => (s: Vec): Bitty[] => [{ id: "", name: "", s: put(plate(gearLine(m, z, at, 0.06 * m), s[o.along], [], [0, 0, -s[o.along] / 2]), [0, 0, 0], turn) }]; A.form = face(z1, way); B.form = face(z2, meshes(z1, way, z2, way)); for (const [p, at, z, on] of [[A, o.a, z1, o.onA], [B, o.b, z2, o.onB]] as [Piece, Vec, number, Piece?][]) { t.turnInto(p, "wheel"); t.put(p, { at, size: laid(o.along, o.wide, D(z), D(z)), ...(on ? { on: [on], by: "around" as const } : {}), way: pointing(o.along) }); } return -z1 / z2;
}
/** A coil spring from here to there, for a push or pull of so many newtons when it's `give` mm shorter or longer: wire thick enough for music wire at 700 MPa, and how many turns that takes (the usual sum for a coil spring). */
export function spring(t: Table, a: Vec, b: Vec, o: { push: number; give: number; piece?: Piece; on?: Piece[]; wide?: number }): { p: Piece; wire: number; turns: number } {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), D = o.wide ?? clamp(L * 0.3, 5, 60), wire = Math.max(0.4, ((8 * o.push * D * 1.2) / (Math.PI * 700)) ** (1 / 3)), turns = clamp(Math.round((79e3 * wire ** 4 * o.give) / (8 * D ** 3 * o.push)), 3, 60), p = o.piece ?? t.named(/\bsprings?$/i)[0] ?? t.add({ name: "Spring", shape: "spring", of: "steel", does: "pushes it back", why: "something has to push it back", role: "spring" }); t.turnInto(p, "spring", "steel"); t.bar(p, a, b, D, o.on ? { on: o.on } : {}); return { p, wire: Math.round(wire * 10) / 10, turns };
}

// ---- what it all stands on ----
/** Something flat underneath, wide enough that a push at the top doesn't send it over. Gives back how high its top is. `like` is how deep and wide you'd want it anyway. */
export function footing(t: Table, p: Piece, o: { like: [number, number]; least: number; high: number; /** How tall you'd want it, when it's more than a slab. */ tall?: number }): number {
  if (p.guess && !["disc", "block", "board", "box", "tray"].includes(p.shape)) t.turnInto(p, "board", ["cloth", "felt", "foam", "rubber", "paper", "card"].includes(p.of) ? "wood" : p.of); if (o.tall && o.tall > 35 && p.guess) t.turnInto(p, "box"); const T = o.tall ? (o.tall > 35 ? o.tall : stockUp(p.of, o.tall)) : p.shape === "box" || p.shape === "tray" ? Math.max(20, t.size(p)[2]) : stockUp(p.of, clamp(o.high * 0.03, 5, 40)), z = t.fit(p, [Math.max(o.like[0], o.least), Math.max(o.like[1], o.least), T]); if (p.shape === "disc") z[0] = z[1] = Math.max(z[0], z[1]); t.put(p, { at: [0, 0, z[2] / 2], size: z, on: [] }); return z[2];
}

/** Something flat that swings both ways, like a rudder or a cat flap: two screw eyes in its edge turn on a wire, and the wire's ends are bent over into what it hangs on. `at` is where the middle of its edge comes to that. */
export function swings(t: Table, p: Piece, o: { to: Piece; at: Vec; size: Vec; wire: Along; out: Along; way: 1 | -1; lo: number; hi: number; says: string; on?: string }): string {
  const { to, size: z, wire: w, out: u, way: s } = o, v = (3 - w - u) as Along, q = Math.round(Math.max(1, Math.min(8, 0.35 * z[v])) * 2) / 2, k = Math.max(0.8, 0.6 * q), R = q / 2 + 0.3 + k, a = R + 0.6, sh = 2.2 * R, into = Math.max(4, 4 * q), h = t.at(to), vec = (x: number, y: number, f: number): Vec => { const r: Vec = [0, 0, 0]; r[u] = x; r[v] = y; r[w] = f; return r; }, ax = (n: Along) => (["x", "y", "z"] as const)[n];
  // Its ends go in where there's something behind them.
  const m = o.at[w], lo = Math.max(m - 0.42 * z[w], h?.size ? h.at[w] - h.size[w] / 2 + 1.5 * q : -Infinity), hi = Math.min(m + 0.42 * z[w], h?.size ? h.at[w] + h.size[w] / 2 - 1.5 * q : Infinity), c = (lo + hi) / 2, half = Math.max(hi - lo, 4 * q + 3 * k) / 2, line = along(o.at, u, s * a); line[w] = c;
  t.put(p, { at: along(o.at, u, s * (a + R + z[u] / 2)), size: z, on: [to] }); p.moves = "hinged"; p.held = { fix: "swings on two screw eyes", how: "Screw two small eyes into its edge, thread the wire through both, and push the wire's ends into two holes." };
  const wire = t.add({ name: `${p.name} wire`, shape: "rod", of: "brass", does: `what the ${p.name.toLowerCase()} swings on`, why: "it has to swing on something", on: to }), eyes = t.add({ name: "Screw eye", shape: "ring", of: "brass", does: `lets the ${p.name.toLowerCase()} swing`, why: "it has to turn on its wire", n: 2, on: p }), long = a + q / 2 + into, off = (s * (into - q / 2 - a)) / 2 + s * a;
  wire.form = (y) => [{ id: "", name: "", s: join(rod(q / 2, y[w], ax(w), vec(off, 0, 0), 16), ...[1, -1].map((e) => rod(q / 2, y[u] - q / 2, ax(u), vec((-s * q) / 4, 0, e * (y[w] / 2 - q / 2)), 16))) }]; t.put(wire, { at: along(line, u, -off), size: vec(long, q, 2 * half), on: [to], by: "socket" });
  eyes.form = (y) => [{ id: "", name: "", s: join(tube(R, q / 2 + 0.3, k, ax(w), vec((-s * sh) / 2, 0, 0), 24), rod(k / 2, y[u] - 2 * R + 0.4, ax(u), vec(s * (y[u] / 2 - (y[u] - 2 * R + 0.4) / 2), 0, 0), 12)) }]; t.put(eyes, ...[1, -1].map((e) => { const g = along(line, u, (s * sh) / 2); g[w] = c + e * (half - q - 1.2 * k); return { at: g, size: vec(2 * R + sh, 2 * R, k), on: [p], by: "socket" as const }; }));
  return t.move(p, { joint: "hinge", at: line, axis: vec(0, 0, 1), lo: o.lo, hi: o.hi, says: o.says, ...(o.on ? { on: o.on } : {}) });
}
