// Parts shaped by their own loads. A plan keeps only a small recipe for each kind of part, and the shape is grown again whenever a number changes.
// The loads are the part's own strength tests, if it came with any, and what the machine itself can do to it. It's held by the screws on the side it hangs from, and pushed through whatever is fixed to its far side: as hard as the servos there can turn, with the machine's weight on it and a knock from the side.
import type { Kernel, Shape } from "../geometry";
import { BOND, grow, lightest, type Growth, type Grown, type Loads } from "../machine/grow";
import type { Built, Item, Machine } from "../machine/model";
import type { Solid } from "../machine/solid";
import { PRINTED, STUFF, type Mat } from "../machine/stuff";
import { add, euler, flip, mul, Press, sub, times, turned, type Engine, type Grip, type Mat as Turn, type Room, type Vec } from "../sim/engine";
import { finding } from "../lab/finding";
import type { Check } from "./checks";
import { say, type Made, type Plan } from "./plan";
import type { Result, Study } from "./study";

const O: Vec = [0, 0, 0], G = 9.81, dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v: Vec): Vec => mul(v, 1 / (Math.hypot(...v) || 1)), middle = (l: Vec[]): Vec => mul(l.reduce(add, O), 1 / Math.max(1, l.length)), clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---- where it's kept ----
/** A small recipe for each load the part has to be shaped for, in the order `loadOf` gives them, and nothing for one that the others see to. What each of them needs is joined together. */
export type Recipe = (Grown | null)[];
type WithGrown = Plan & { grown?: Record<string, Recipe> };
/** The parts of a plan that are grown, by kind of part. */
export const grownIn = (p: Plan): Record<string, Recipe> => (p as WithGrown).grown ?? {};
export const withGrown = (p: Plan, grown: Record<string, Recipe>): Plan => { const { grown: _, ...rest } = p as WithGrown; return (Object.keys(grown).length ? { ...rest, grown } : rest) as Plan; };
/** What a part is, whatever size it is: "limb-100-b" and "limb-120-b" are both "limb-b", so its recipe outlives a longer leg. */
export const kindOf = (type: string) => type.replace(/-\d+(\.\d+)?(?=-|$)/g, "");
/** The same without left from right. */
export const alike = (kind: string) => kind.replace(/-[a-d]$/, "");
/** Nothing that comes in from a link or a file is trusted. */
export function cleanGrown(raw: unknown): Record<string, Recipe> {
  const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : undefined), out: Record<string, Recipe> = {}; if (!raw || typeof raw !== "object") return out;
  const one = (v: any): Grown | null => { if (!v || !["lighten", "lattice", "shell"].includes(v.how)) return null; const g: Grown = { how: v.how }, set = <K extends keyof Grown>(id: K, x: Grown[K] | undefined) => { if (x !== undefined) g[id] = x; }; set("keep", num(v.keep, 0.03, 1)); set("cell", num(v.cell, 3, 60)); set("wall", num(v.wall, 0.4, 10)); set("skin", num(v.skin, 0, 10)); set("hard", num(v.hard, 0.05, 2)); if (["gyroid", "honeycomb", "struts"].includes(v.kind)) g.kind = v.kind; return g; };
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 24)) { if (!/^[a-z][a-z0-9-]{0,39}$/.test(k) || !Array.isArray(v)) continue; const l = v.slice(0, 6).map(one); if (l.some(Boolean)) out[k] = l; }
  return out;
}

// ---- what a part has to take ----
type Push = Loads["push"];
/** One load: where it's held, how it's pushed and the most it may bend, mm. */
export type Case = Loads & { sag?: number };
/** Every load a part has to take, one at a time. The first `told` are its own strength tests. The rest are worked out from the machine, and `back` has those from the other side, in the same order. */
export type Load = { cases: Case[]; back: Case[]; told: number; says: string; /** The same, one at a time. */ list: string[] };
type Spot = { p: Vec; d: Vec; on: number[] };
const nets = new WeakMap<Machine, Set<number>[]>();
/** Which parts are screwed to which. */
function netOf(m: Machine): Set<number>[] { let n = nets.get(m); if (!n) { n = m.items.map(() => new Set<number>()); for (const { through: l } of m.items) for (const a of l ?? []) for (const c of l ?? []) if (a !== c) n[a].add(c); nets.set(m, n); } return n; }
/** Everything that still hangs together with `from` once part `i` is gone. */
function hanging(net: Set<number>[], from: number[], i: number): Set<number> { const got = new Set(from.filter((j) => j !== i)), todo = [...got]; while (todo.length) for (const j of net[todo.pop()!] ?? []) if (j !== i && !got.has(j)) { got.add(j); todo.push(j); } return got; }
const sat = (b: Built, x: Item): { R: Turn; t: Vec } => { const l = b.rest[x.link]; return { R: times(l.turn, euler(x.turn)), t: add(l.at, turned(l.turn, x.at)) }; };
/** Every screw that goes through or into part `i`: where it is and which way it points, in the part's own millimetres. */
function spotsOf(b: Built, i: number): Spot[] {
  const { R, t } = sat(b, b.m.items[i]), back = flip(R), out: Spot[] = [];
  for (const s of b.m.items) { if (!s.through?.includes(i)) continue; const me = sat(b, s), on = s.through.filter((j) => j !== i), x = s.bits[0].s, one = (q: Solid) => out.push({ p: turned(back, sub(add(me.t, turned(me.R, q.at ?? O)), t)), d: turned(back, turned(me.R, turned(euler(q.turn ?? O), [0, 0, 1]))), on }); if (x.k === "join" && (s.count ?? 1) > 1 && x.of.length === s.count) x.of.forEach(one); else one(x); }
  return out;
}
/** Up to the next round figure, so that adding a sensor doesn't mean shaping every leg again. */
const steps = (v: number) => { const s = 10 ** Math.floor(Math.log10(Math.max(v, 1e-6))) / 2; return Number((Math.ceil(v / s - 1e-9) * s).toPrecision(3)); };
/** Bones that a machine's weight goes down through. */
const stands = (m: Machine, link: number) => !!m.legs && m.feet.some((f) => { for (let k = f.link; k >= 0; k = m.links[k].parent) if (k === link) return true; return false; });
const testsOf = (m: Machine, type: string) => m.tests.flatMap((t) => (t.kind === "block" && m.items.find((x) => x.key === t.item)?.type === type ? [t] : [])), sentence = (l: string[]) => `${l.slice(0, -1).join(", ")}${l.length > 1 ? " and " : ""}${l.at(-1)}`;
// ---- left and right hands ----
/** Part `i` is part `of` seen in a mirror across axis `k`, moved by `by`. */
type Twin = { of: number; k: 0 | 1 | 2; by: Vec };
const twins = new WeakMap<Machine, Map<number, Twin | null>>();
/** The other hand of a part, if this is its mirror image: the same size, volume, skin and balance, turned over. What's worked out for one then holds for both, and a left leg never ends up different from a right one. */
export function twinOf(b: Built, i: number): Twin | null {
  let known = twins.get(b.m); if (!known) twins.set(b.m, (known = new Map())); if (known.has(i)) return known.get(i)!; const x = b.m.items[i], kind = kindOf(x.type), me = b.bulk[i], near = (p: number, q: number, by: number) => Math.abs(p - q) <= by; let out: Twin | null = null;
  if (/-[b-d]$/.test(kind)) for (let of = 0; of < b.m.items.length && !out; of++) { const o = b.m.items[of], y = b.bulk[of]; if (o.type === x.type || o.how !== "print" || o.mat !== x.mat || kindOf(o.type) >= kind || alike(kindOf(o.type)) !== alike(kind) || !near(y.volume, me.volume, me.volume * 1e-4) || !near(y.area, me.area, me.area * 1e-3)) continue; const big = Math.max(...me.spin.slice(0, 3));
    for (const k of [1, 0, 2] as const) { const by = me.lo.map((v, a) => (a === k ? v + y.hi[a] : v - y.lo[a])) as Vec, off = (a: number, q: number) => (a === k || q === k ? -1 : 1); if (me.hi.every((v, a) => near(v, a === k ? by[a] - y.lo[a] : y.hi[a] + by[a], 0.02)) && me.com.every((v, a) => near(v, a === k ? by[a] - y.com[a] : y.com[a] + by[a], 0.02)) && me.spin.every((v, a) => near(v, a < 3 ? y.spin[a] : y.spin[a] * off([0, 0, 1][a - 3], [1, 2, 2][a - 3]), big * 2e-3))) { out = { of, k, by }; break; } } }
  known.set(i, out); return out;
}
const over = (t: Twin, p: Vec): Vec => p.map((v, a) => (a === t.k ? t.by[a] - v : v + t.by[a])) as Vec, mirrored = (t: Twin, c: Case): Case => { const box = <T extends Grip>(g: T): T => { const p = over(t, g.lo), q = over(t, g.hi); return { ...g, lo: p.map((v, a) => Math.min(v, q[a])) as Vec, hi: p.map((v, a) => Math.max(v, q[a])) as Vec }; }; return { ...c, held: c.held.map(box), push: c.push.map((q) => ({ ...box(q), force: q.force.map((v, a) => (a === t.k ? -v : v)) as Vec })) }; };
/** Everything this part has to take, or null if nothing says. Its shape has nothing to do with it. */
export function loadOf(b: Built, i: number): Load | null {
  const it = b.m.items[i], { mat } = it; if (it.how !== "print" || !mat || !PRINTED.includes(mat) || mat === "tpu" || it.own) return null; const twin = twinOf(b, i), first = twin && loadOf(b, twin.of); if (first) return { ...first, cases: first.cases.map((c) => mirrored(twin!, c)), back: first.back.map((c) => mirrored(twin!, c)) }; const own = fromMachine(b, i), told = testsOf(b.m, it.type); if (!told.length) return own && { ...own, told: 0, says: sentence(own.list) };
  const list = [...told.map((t) => t.says.replace(/^./, (c) => c.toLowerCase())), ...(own ? ["its motors stalling and a knock from either side, wherever the plain one can"] : [])]; return { cases: [...told.map(({ held, push, sag }) => ({ held, push, sag })), ...(own?.cases ?? [])], back: own?.back ?? [], told: told.length, says: sentence(list), list };
}
/** What the machine can do to a part that moves: an arm, a leg, a gripper's palm. A cover or a cap that's screwed on and stays put has nothing to say here. */
function fromMachine(b: Built, i: number): Pick<Load, "cases" | "back" | "list"> | null {
  const { m } = b, it = m.items[i];
  const L = it.link, link = m.links[L]; if (link.parent < 0 || link.joint === "fixed") return null; const spots = spotsOf(b, i); if (spots.length < 3) return null; const { lo, hi } = b.bulk[i];
  // It hangs from whatever's on the link before.
  const near = hanging(netOf(m), m.items.flatMap((x, j) => (j !== i && !x.through && x.link === link.parent ? [j] : [])), i), held = spots.filter((s) => s.on.some((j) => near.has(j))), far = spots.filter((s) => !held.includes(s)); if (held.length < 2) return null;
  // A screw holds the material round it, as wide as its head and through the whole wall it goes into.
  const round = (s: Spot, r = 4.3): Grip => { const k = s.d.map(Math.abs).reduce((a, v, q, l) => (v > l[a] ? q : a), 0), g = { lo: s.p.map((v) => v - r) as Vec, hi: s.p.map((v) => v + r) as Vec }; g.lo[k] = Math.max(lo[k] - 1, s.p[k] - 14); g.hi[k] = Math.min(hi[k] + 1, s.p[k] + 14); return g; };
  const Q = flip(euler(it.turn)), into = (p: Vec) => turned(Q, sub(p, it.at)), soles = m.feet.filter((f) => f.link === L), push: (Grip & { at: Vec })[] = far.map((s) => ({ ...round(s), at: s.p })); if (!push.length && stands(m, L)) for (const f of soles) { const c = into(f.at), r = f.r * 1.15; push.push({ lo: c.map((v) => v - r) as Vec, hi: c.map((v) => v + r) as Vec, at: c }); } if (!push.length) return null;
  const tip = middle(push.map((q) => q.at)), root = middle(held.map((s) => s.p)), along = unit(sub(tip, root)), kids = m.links.flatMap((l, k) => (l.parent === L && l.joint !== "fixed" ? [k] : [])), driven = (k: number) => m.drives.find((d) => d.link === k);
  /** N·m about a line through `at`, shared out between the far screws. */
  const off = (p: Vec, axis: Vec, at: Vec) => { const v = sub(p, at); return sub(v, mul(axis, dot(v, axis))); }, twist = (T: number, axis: Vec, at: Vec): Vec[] | null => { const r = push.map((q) => off(q.at, axis, at)), sum = r.reduce((a, v) => a + dot(v, v), 0) / 1000; return sum < 0.004 * push.length ? null : r.map((v) => mul(cross(axis, v), T / sum)); };
  const even = (F: Vec): Vec[] => push.map(() => mul(F, 1 / push.length)), sum = (...l: (Vec[] | null)[]): Vec[] => push.map((_, k) => l.reduce((a, f) => (f ? add(a, f[k]) : a), O)), other = (f: Vec[] | null) => f && f.map((v) => mul(v, -1)), N = (n: number) => say(n >= 10 ? Math.round(n) : n, "N"), weight = steps(b.kg * G), words: string[] = [], cases: Vec[][] = [], back: Vec[][] = [];
  const own = driven(L), axis = turned(Q, link.axis), hinge = link.joint === "hinge";
  /** A joint never carries more than its own motor gives, so nothing else may add to the twist there. */
  const eased = (f: Vec[]): Vec[] => { if (!hinge) return f; const M = f.reduce((a, v, k) => a + dot(cross(off(push[k].at, axis, into(O)), v), axis), 0) / 1000; return sum(f, twist(-M, axis, into(O))); };
  const turn = own ? (hinge ? twist(own.max, axis, into(O)) : even(mul(axis, own.max))) : null, sideways: Vec[] = [axis]; let next: Vec[] | null = null, top = 0;
  if (far.length) for (const k of kids) { const d = driven(k), l = m.links[k], a = turned(Q, turned(euler(l.turn), l.axis)); if (!d) continue; if (l.joint === "slide") { next = sum(next, eased(even(mul(a, -d.max)))); continue; } sideways.push(a); const f = twist(dot(a, axis) < 0 ? -d.max : d.max, a, into(l.at)); if (f) { next = sum(next, eased(f)); top = Math.max(top, d.max); } }
  const n = (m.legs?.list.length ?? 0) > 2 ? 1 : 2, down = stands(m, L) ? eased(even(mul(along, -weight * n))) : null, knock = clamp(weight, 8, 30), side = eased(even(mul(unit(sideways.map((a) => sub(a, mul(along, dot(a, along)))).find((a) => Math.hypot(...a) > 0.5) ?? cross(along, axis)), knock)));
  if (turn || next) { cases.push(sum(turn, next, down)); if (down) back.push(sum(other(turn), other(next), down)); if (turn && next) { cases.push(sum(turn, other(next), down)); if (down) back.push(sum(other(turn), next, down)); } }
  if (turn && next && top) words.push(`its motor and the next one turning as hard as they can, ${say(Math.max(own!.max, top), "N·m")}, both together and against each other`); else if (turn) words.push(hinge ? `its motor turning as hard as it can, ${say(own!.max, "N·m")}` : `its drive pushing with ${N(own!.max)}`); if (next && !top) words.push("what it moves pushing back");
  if (down) words.push(n > 1 ? `twice the whole weight landing on it, ${N(weight * n)}` : `the whole weight standing on it, ${N(weight)}`); cases.push(sum(side, down)); if (down) back.push(sum(other(side), down)); words.push(`a knock from the side with ${N(knock)}`);
  // As far as a fortieth of its reach, about what a hobby servo's own gears give.
  const on = held.map((s) => round(s)), sag = Math.max(0.8, Math.hypot(...sub(tip, root)) * 0.025), at = (f: Vec[]): Case => ({ held: on, push: push.map(({ at: _, ...g }, k) => ({ ...g, force: f[k] })), sag }); return { cases: cases.map(at), back: back.map(at), list: words };
}
/** One of each kind of part whose loads are known, the heaviest lot first. */
export function growable(b: Built): { i: number; kind: string; name: string; n: number; /** All of them, as they print today. */ kg: number }[] {
  const out = new Map<string, { i: number; kind: string; name: string; n: number; kg: number }>(); b.m.items.forEach((x, i) => { if (x.how !== "print") return; const kind = kindOf(x.type), had = out.get(x.type); if (had) { had.n++; had.kg += b.bulk[i].kg; } else out.set(x.type, { i, kind, name: x.name, n: 1, kg: b.bulk[i].kg }); });
  return [...out.values()].filter((g) => b.bulk[g.i].kg > 0.004 && loadOf(b, g.i)).sort((p, q) => q.kg - p.kg);
}

// ---- growing it ----
/** A part that's been grown, ready to go in the machine. Weights in kilograms, each. */
export type Grew = { key: string; kind: string; name: string; ok: boolean; says: string; shape: Shape; kg: number; /** As it prints today, a fifth full. */ was: number; /** Support that can't be got out of a hollow. It's in the weight. */ stays?: number; used: Recipe; /** The axis that points up on the printer. */ up: 0 | 1 | 2; /** How to lay it. */ lay: string; /** What it was shaped for. */ load: string; /** How many times stronger than it has to be, in the worst of them. */ spare: number; /** How far it bends then, mm, and what the hardest-worked spot takes, Pa. */ bends: number; pa: number; ways: number; /** Shapes tried on the way. */ tries: number };
/** The same part, loads and recipe always give the same key, on the page and in a worker. */
export const keyFor = (x: Item, l: Load, how: Recipe) => JSON.stringify([/* Goes up when shapes are made or weighed another way. */ 2, x.bits[0].s, x.mat, l.cases, how]);
/** How solid a slicer usually makes its supports. */
const PROP = 0.15;
/** In the words the print sheets go by. */
const LAY = ["the right way up", "upside down", "on its side", "on its side", "on its front", "on its back"];
/** Cubes for checking a shape: five across its usual wall, or as many as there's time for. Any coarser and the bending of a thin strut averages out. */
function cubed(e: Engine, s: Shape, most = 2e5): { r: Room; fill: Float32Array } {
  const { volume: V, area, lo, hi } = e.bulk(s), size = hi.map((v, k) => v - lo[k]), wall = (2 * V) / area; let h = wall / 5; while ((V / h ** 3) * (1 + h / wall) > most) h *= 1.04; const slim = Math.min(...size); h = slim / Math.max(1, Math.round(slim / h)); const r: Room = { n: size.map((v) => Math.max(1, Math.ceil(v / h - 1e-6))) as Vec, h, lo }; return { r, fill: e.share(s, r).map((v) => (v < 0.04 ? 0 : v)) };
}
/** Bends a shape under one load after another. `see` gets the solver while the load is on, for whatever it wants to look at. */
function pushed<T>(e: Engine, s: Shape, mat: Mat, ways: Loads[], see: (p: Press, r: Room, /** It holds together and it's held where it should be. */ firm: boolean) => T, most?: number): T[] {
  const { r, fill } = cubed(e, s, most), stuff = STUFF[mat], M = (g: Grip) => ({ ...g, lo: g.lo.map((v, k) => (v - r.lo[k]) / 1000) as Vec, hi: g.hi.map((v, k) => (v - r.lo[k]) / 1000) as Vec });
  return ways.map(({ held, push }) => { const p = new Press(e, { n: r.n, h: r.h / 1000, lo: O }, stuff, fill); try { const on = held.every((g) => p.hold(M(g))); p.loose(); const ok = on && push.every((q) => p.push(M(q), q.force)); return see(p, r, ok && p.solve(1e-4, 250).left < 1e-3); } finally { p.free(); } });
}
/** The hardest-worked spot under each load, for layers lying across x, y and z, and how far it bends. */
export const hardest = (e: Engine, s: Shape, mat: Mat, ways: Loads[], most?: number) => pushed(e, s, mat, ways, (p, _, firm) => { if (!firm) return { pa: [1e12, 1e12, 1e12], mm: 1e6 }; const q = p.hurt(BOND, 0.002); return { pa: q.worst as number[], mm: q.far * 1000 }; }, most);
function joined(kernel: Kernel, l: Shape[]): Shape {
  if (l.length < 2) return l[0]; const { Manifold, Mesh } = kernel.m as any, bin: { delete(): void }[] = [], keep = <T extends { delete(): void }>(x: T): T => { bin.push(x); return x; };
  try { const all = keep(Manifold.union(l.map((s) => keep(new Manifold(new Mesh({ numProp: 3, vertProperties: Float32Array.from(s.positions), triVerts: Uint32Array.from(s.triangles) })))))) as any, g = all.getMesh(); return { positions: new Float32Array(g.vertProperties), triangles: new Uint32Array(g.triVerts) }; } finally { for (const x of bin) x.delete(); }
}
/** Shapes part `i` to its worst load, then puts every load on what's left. Any that's too much gets a shape of its own joined on, or keeps more of the one it has. `least` looks for the lightest each time. */
export function growPart(kernel: Kernel, e: Engine, b: Built, i: number, how: Recipe, o: { least?: boolean; tell?: (tries: number, says: string) => void } = {}): Grew | null {
  const x = b.m.items[i], l = loadOf(b, i); if (!l) return null; const twin = twinOf(b, i), first = twin && loadOf(b, twin.of);
  if (first) { // the other hand, seen in a mirror
    const t = twin!, had = shelf.get(keyFor(b.m.items[t.of], first, how)), g = had ?? growPart(kernel, e, b, t.of, how, o); if (!g) return null; if (!had) stock([g]); const q = new Float32Array(g.shape.positions.length), tri = Uint32Array.from(g.shape.triangles); for (let n = 0; n < q.length; n++) q[n] = n % 3 === t.k ? t.by[n % 3] - g.shape.positions[n] : g.shape.positions[n] + t.by[n % 3]; for (let n = 0; n < tri.length; n += 3) { const v = tri[n]; tri[n] = tri[n + 1]; tri[n + 1] = v; }
    const lay = LAY.indexOf(g.lay), pair = 4 - t.k * 2; return { ...g, key: keyFor(x, l, g.ok ? g.used : how), kind: kindOf(x.type), name: x.name, shape: { positions: q, triangles: tri }, lay: LAY[lay === pair || lay === pair + 1 ? pair * 2 + 1 - lay : lay] };
  }
  const mat = x.mat!, stuff = STUFF[mat], s = x.bits[0].s, was = b.bulk[i].kg, none = b.shapes[i][0], n = l.cases.length, ways = [...l.cases, ...l.back], asked = how.find(Boolean) ?? { how: "lighten" as const }; let tries = 0;
  const no = (says: string): Grew => ({ key: keyFor(x, l, how), kind: kindOf(x.type), name: x.name, ok: false, says, shape: none, kg: was, was, used: how, up: 2, lay: LAY[0], load: l.says, spare: 0, bends: 0, pa: 0, ways: ways.length, tries });
  /** How much of what it may take a load uses up, whichever of strength and bending is closest. */
  const hurt = (w: { pa: number[]; mm: number }, k: number, up?: number) => Math.max((up === undefined ? Math.min(...w.pa) : w.pa[up]) / stuff.ok, ways[k].sag ? w.mm / (ways[k].sag! * 1.15) : 0);
  // Before anything's taken away: a part that's too weak as it's drawn needs thickening, and saying so is worth more than a lighter one. A part with tests of its own has to pass those. What else the plain one can't take isn't asked of this one either.
  const plain = hardest(e, none, mat, ways, 6e4), must = (k: number) => !l.told || k < l.told, bad = plain.map((w, k) => ({ k, v: hurt(w, k) })).filter((q) => must(q.k) && q.v > 1).sort((p, q) => q.v - p.v)[0];
  if (bad) { const w = plain[bad.k], pa = Math.min(...w.pa), hard = say(Math.round(pa / 1e6), "MPa"), far = say(Math.round(w.mm * 10) / 10, "mm"), snaps = pa / stuff.ok >= bad.v - 1e-9; return no(pa > 1e11 ? "The Bench can't tell how this one is held, so it can't be shaped." : bad.v < 1.06 ? `There's nothing to spare. Even solid ${snaps ? `its layers would work at ${hard}, which is all ${stuff.name} may have` : `it would bend ${far}, which is as far as it may`}.` : snaps ? `Even solid, its layers would work at ${hard} where ${stuff.name} may have ${say(stuff.ok / 1e6, "MPa")}. It wants making thicker, not lighter.` : `Even solid it bends ${far}. It wants making thicker, not lighter.`); }
  const on = ways.map((_, k) => k).filter((k) => must(k) || hurt(plain[k], k) < 0.9);
  /** The one of the loads it's shaped for that a check belongs to. */
  const mine = (k: number) => (k < n ? k : l.told + k - n), done = new Map<number, Growth>(), one = (c: number, h: Grown, least: boolean): Growth => { const { held, push, sag } = l.cases[c], g = (least ? lightest : grow)(e, kernel, s, mat, { held, push }, h, { /* Its little cubes are coarser than the ones below, which have the last word. */ sag: sag && sag * 1.1, tell: (stage) => { if (/bend the new/.test(stage)) o.tell?.(++tries, `Shaping it, try ${tries}`); } }); done.set(c, g); return g; };
  if (o.least) one(mine(on.reduce((a, k) => (hurt(plain[k], k) > hurt(plain[a], a) ? k : a))), asked, true); else for (let c = 0; c < n; c++) if (how[c]) one(c, how[c]!, false); if (!done.size) one(mine(on[0]), asked, false);
  for (let k = 0; ; k++) {
    const weak = [...done.values()].find((g) => !g.ok); if (weak) return no(/^Even solid/.test(weak.says) ? "There's nothing to spare. Even solid it only just takes its loads." : weak.says); o.tell?.(tries, "Putting every load on it"); const shape = joined(kernel, [...done.keys()].sort((p, q) => p - q).map((c) => done.get(c)!.shape)), all = hardest(e, shape, mat, on.map((j) => ways[j])), by = [0, 1, 2].map((u) => Math.max(...all.map((w) => w.pa[u]))), low = Math.min(...by), w = e.ways(shape, 1), side = (a: number) => (w[4 - a * 2].cost <= w[5 - a * 2].cost ? 4 - a * 2 : 5 - a * 2);
    const up = ([2, 1, 0] as const).filter((a) => by[a] <= Math.max(low * 1.15, Math.min(stuff.ok * 0.9, low * 1.6))).reduce((a, c) => (w[side(c)].cost < w[side(a)].cost - 1e-9 ? c : a)), at = all.reduce((a, q, j) => (hurt(q, on[j], up) > hurt(all[a], on[a], up) ? j : a), 0), over = hurt(all[at], on[at], up), used = l.cases.map((_, c) => done.get(c)?.used ?? null);
    if (over <= 1) { /* A hollow's roof is held up by support while it prints, and that's shut in for good. */ const shut = used.some((u) => u?.how === "shell") ? w[side(up)].prop - e.ways(none, 1)[side(up)].prop : 0, stays = shut > 50 ? shut * PROP * stuff.rho * 1e-9 : 0, kg = e.bulk(shape).volume * stuff.rho * 1e-9 + stays, less = Math.round(100 * (1 - kg / was)), g = (v: number) => say(Math.round(v * 1e4) / 10, "g"); if (less < 3) return no(`Shaped to its loads and printed solid it would weigh ${g(kg)}. Printed a fifth full it's ${g(was)} already, so there's nothing to gain.`); const spare = 1 / over; return { ...no(""), key: keyFor(x, l, used), ok: true, says: `${less}% lighter, and ${spare < 1.1 ? "just strong and stiff enough" : `${say(Math.round(spare * 10) / 10, "")} times better than it has to be`} under the worst of ${on.length > 1 ? `${on.length} loads` : "its load"}.`, shape, kg, ...(stays ? { stays } : {}), used, up, lay: LAY[side(up)], spare, bends: Math.max(...all.map((q) => q.mm)), pa: by[up], ways: on.length }; }
    if (k > 6) return no("It holds pushed one way but not another, so it's better left as it is."); const c = mine(on[at]), had = done.get(c); if (!had) { one(c, asked, !!o.least); continue; } const more = clamp(over * 1.05, 1.1, 1.8), h = had.used; if (h.how === "lighten" ? (h.keep ?? 0.5) >= 0.95 : (h.hard ?? 0.7) < 0.08) return no("There's nothing to take away that it doesn't need."); one(c, h.how === "lighten" ? { ...h, keep: Math.min(0.95, (h.keep ?? 0.5) * more) } : { ...h, hard: (h.hard ?? 0.7) / more }, false);
  }
}

// ---- putting it in the machine ----
const full = (s: number[]): Turn => [s[0], s[3], s[4], s[3], s[1], s[5], s[4], s[5], s[2]], slim = (m: number[]) => [m[0], m[4], m[8], m[1], m[2], m[5]], beside = (kg: number, d: Vec): number[] => [kg * (d[1] ** 2 + d[2] ** 2), kg * (d[0] ** 2 + d[2] ** 2), kg * (d[0] ** 2 + d[1] ** 2), -kg * d[0] * d[1], -kg * d[0] * d[2], -kg * d[1] * d[2]];
/** What each part adds to the link it's on: metres and kilograms, the way the simulator wants it. */
function weigh(b: Built, n: number): Built["links"][number] {
  const l = b.m.items.flatMap((x, i) => { if (x.link !== n) return []; const g = b.bulk[i], R = euler(x.turn); return [{ kg: g.kg, at: add(x.at, turned(R, g.com)), spin: slim(times(times(R, full(g.spin)), flip(R))) }]; }), kg = l.reduce((a, p) => a + p.kg, 0); if (!kg) return b.links[n];
  const com = mul(l.reduce((a, p) => add(a, mul(p.at, p.kg)), O), 1 / kg), spin = l.reduce((a, p) => { const q = beside(p.kg, sub(p.at, com)); return a.map((v, k) => v + p.spin[k] + q[k]); }, [0, 0, 0, 0, 0, 0]).map((v) => v * 1e-6), least = kg * 1e-7; return { kg, com: mul(com, 1e-3), spin: spin.map((v, k) => (k < 3 ? Math.max(v, least) : v)) };
}
/** Swaps grown shapes in for the plain ones, everywhere those parts are used, and weighs the machine again. */
export function swapped(b: Made, e: Engine, l: Grew[]): Made {
  if (!l.length) return b; const shapes = [...b.shapes], bulk = [...b.bulk], items = [...b.m.items], links = new Set<number>(), drawn = l.map((g) => ({ g, s: "" }));
  b.m.items.forEach((x, i) => { const d = drawn.find(({ g }) => g.kind === kindOf(x.type) && g.name === x.name && x.how === "print"), solid = d && JSON.stringify(x.bits[0].s); if (!d || (d.s && d.s !== solid)) return; d.s = solid!; const q = e.bulk(d.g.shape), rho = d.g.kg / q.volume; shapes[i] = [d.g.shape, ...b.shapes[i].slice(1)]; bulk[i] = { kg: d.g.kg, com: q.middle, spin: q.spin.map((v) => v * rho), volume: q.volume, area: q.area, lo: b.bulk[i].lo, hi: b.bulk[i].hi };
    items[i] = { ...x, fill: 1, note: `Shaped to its loads. Print it solid, ${d.g.lay}${d.g.used.some((u) => u?.how === "lattice") ? ", with supports only under the outside. The web inside holds itself up" : ""}.${d.g.stays ? ` The support inside it can't come out, and adds about ${say(Math.round(d.g.stays * 1e4) / 10, "g")}.` : ""}` }; links.add(x.link); });
  /* The solver behind a part's own tests can't read a shape like this. The same loads were put on it when it was grown. */ const tests = b.m.tests.filter((t) => t.kind !== "block" || items.find((x) => x.key === t.item)?.fill !== 1 || b.m.items.find((x) => x.key === t.item)?.fill === 1), out: Made = { ...b, m: { ...b.m, items, tests }, shapes, bulk, links: b.links.slice() }; for (const n of links) out.links[n] = weigh(out, n);
  out.kg = out.links.reduce((a, x) => a + x.kg, 0); out.com = mul(out.links.reduce((a, x, n) => add(a, mul(add(mul(b.rest[n].at, 1e-3), turned(b.rest[n].turn, x.com)), x.kg)), O), 1 / out.kg); return out;
}
/** Grown shapes that are ready, by key. The page fills its own from what a worker sends back. */
export const shelf = new Map<string, Grew>();
export const stock = (l: Grew[] = []) => { for (const g of l) { if (shelf.size > 60) shelf.delete(shelf.keys().next().value!); shelf.set(g.key, g); } };
export type Dressed = { b: Made; /** The same machine with every part as it's drawn. Loads and comparisons go by this one. */ plain: Made; in: Grew[]; /** The ones that aren't ready yet. */ wait: { kind: string; key: string }[] };
/** The machine with its grown parts in. `make`, if given, grows any that aren't ready, which takes a while. Without it they stay plain and are listed as `wait`. */
export function dressed(b: Made, e: Engine, p: Plan, make?: (i: number, how: Recipe) => Grew | null): Dressed {
  const want = Object.entries(grownIn(p)), got: Grew[] = [], wait: Dressed["wait"] = []; if (!want.length) return { b, plain: b, in: got, wait };
  for (const [kind, how] of want) { const i = b.m.items.findIndex((x) => x.how === "print" && kindOf(x.type) === kind), l = i < 0 ? null : loadOf(b, i); if (!l) continue; const key = keyFor(b.m.items[i], l, how); let g = shelf.get(key); if (!g && make) { /* On a part that's been redrawn it may end up thicker than its recipe says. It still goes by the recipe that was asked for, or the page would never find it. */ const q = make(i, how); if (q) stock([(g = { ...q, key })]); } if (g) got.push(g); else wait.push({ kind, key }); }
  return { b: swapped(b, e, got.filter((g) => g.ok)), plain: b, in: got, wait };
}
/** Shapes the parts of these kinds afresh, looking for the lightest. The other hand of a part gets the same recipe, which saves looking twice. */
export function growAll(kernel: Kernel, e: Engine, plain: Made, kinds: string[], how: Grown, tell: (share: number, says: string) => void = () => {}): Grew[] {
  const all = growable(plain).filter((g) => kinds.includes(g.kind)), known = new Map<string, Recipe>(), out: Grew[] = []; all.forEach((g, n) => { const like = known.get(alike(g.kind)), r = growPart(kernel, e, plain, g.i, like ?? [how], { least: !like, /* Finding the lightest takes about eight tries. */ tell: (k, says) => tell((n + Math.min(0.95, k / 9)) / all.length, `${all.length > 1 ? `${g.name}. ` : ""}${says}`) }); if (!r) return; if (r.ok && !like) known.set(alike(g.kind), r.used); out.push(r); stock([r]); }); return out;
}

// ---- looking at it afterwards ----
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** What growing a part came to, for the list of checks. */
export const grownChecks = (l: Grew[]): Check[] => l.map((g) => (g.ok ? { id: `grown-${g.kind}`, group: "strength", name: `${g.name}, shaped to its loads`, state: "ok", says: `It works at ${mpa(g.pa)} MPa at most and bends ${say(Math.round(g.bends * 10) / 10, "mm")}, under ${g.load}.`, over: 0 } : { id: `grown-${g.kind}`, group: "strength", name: `${g.name} is back to the plain one`, state: "warn", says: `It can't be shaped to its loads any more. ${g.says}`, over: 0 }));
const mpa = (pa: number) => (pa / 1e6 >= 10 ? String(Math.round(pa / 1e6)) : (pa / 1e6).toFixed(1));
/** Strength tests this one answers more carefully: the same loads, but counting how much weaker a print is between its layers. */
export type Careful = Study & { over?: string[] };
/** The loads this looks at, in words: a part's own tests where it has them, and what the machine does to it where it hasn't. */
const looked = (l: Load) => cap(l.told ? sentence(l.list.slice(0, l.told)) : l.says);
/** One look at how hard each printed arm and leg works, for the list of studies. */
export const loadStudies = (b: Made, plain: Made): Careful[] => { const seen = new Set<string>(); return growable(plain).flatMap((g) => { const id = alike(g.kind), l = loadOf(plain, g.i)!, over = b.m.tests.flatMap((t) => (t.kind === "block" && alike(kindOf(b.m.items.find((x) => x.key === t.item)?.type ?? "")) === id ? [t.id] : [])); if (seen.has(id)) return []; seen.add(id); return [{ ...(over.length ? { over } : {}), id: `load-${id}`, group: "strength" as const, name: g.name.replace(/, second kind$/, ""), says: looked(l), takes: 3 }]; }); };
/** Puts every load on a part as it stands in `b`, shaped or not, and colours the worst of them. */
export function loadStudy(e: Engine, b: Made, plain: Made, id: string): Result {
  const g = growable(plain).find((x) => `load-${alike(x.kind)}` === id); if (!g) return { findings: [] }; const l = loadOf(plain, g.i)!, x = b.m.items[g.i], mat = x.mat!, stuff = STUFF[mat], grew = x.fill === 1, ways = [...l.cases, ...l.back].filter((_, k) => !l.told || k < l.told);
  const all = pushed(e, b.shapes[g.i][0], mat, ways, (p, r, firm) => { if (!firm) return null; const q = p.hurt(BOND, 0.002); return { by: [...q.worst] as number[], mm: q.far * 1000, r, felt: ([0, 1, 2] as const).map((u) => p.felt(BOND, u)) }; }).filter((q) => q !== null); if (!all.length) return { findings: [] };
  // Lying on the printer whichever way suits it best.
  const most = (u: number) => Math.max(...all.map((q) => q.by[u])), up = ([0, 1, 2] as const).reduce((a, u) => (most(u) < most(a) ? u : a)), top = all.reduce((a, q) => (q.by[up] > a.by[up] ? q : a)), pa = top.by[up], bends = Math.max(...all.map((q) => q.mm)), stress = Float64Array.from(top.felt[up]);
  return { block: { cubes: { n: top.r.n, h: top.r.h, lo: top.r.lo, count: stress.length, on: new Uint8Array(0) }, stress, moves: new Float64Array(0), item: g.i }, findings: [finding({ id, name: g.name, value: pa / 1e6, limit: stuff.ok / 1e6, unit: "MPa", better: "less", says: `The ${g.name.split(",")[0].toLowerCase()} works at ${mpa(pa)} MPa at its hardest, counting the pull across its layers, and ${stuff.name} may have ${mpa(stuff.ok)}. It bends ${say(Math.round(bends * 10) / 10, "mm")}.`, how: `Held by its screws on one side and pushed through what's fixed to the other. ${looked(l)}`, limits: `${grew ? "" : "Worked out as if it were printed solid. A fifth full, most of its strength is still in the skin, but it bends further. "}It says nothing about being dropped.` })] };
}
