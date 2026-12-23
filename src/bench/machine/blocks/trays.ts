// What holds the electronics up. Everything inside a body sits on printed trays, stacked on M3 standoffs: batteries strapped down, each board dropped into its own corners with a cable tie over it.
import type { Vec } from "../../sim/engine";
import { bit, INSERT, M3, metal, NUT, part, type Bought } from "../shelf";
import { box, cut, hull, join, put, rod, type Solid } from "../solid";
import { near, slabs, type Slab } from "./lid";

/** Standoff lengths shops stock, in millimetres. */
const STOCK = [5, 6, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50], /** Height the bosses on the floor stand. */ BOSS = 5, POST = 3.6, LEDGE = 4, G = 0.25;
/** The shortest stack of standoffs that's at least this long. */
export function stands(mm: number): number[] { if (mm <= 0) return []; const one = STOCK.find((n) => n >= mm); if (one) return [one]; const half = STOCK.flatMap((a) => STOCK.filter((b) => b <= a && a + b >= mm).map((b) => [a, b])).sort((p, q) => p[0] + p[1] - q[0] - q[1])[0]; return half ?? [50, ...stands(mm - 50)]; }
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
/** The box round everything a bought part is drawn with. */
export const reach = (b: Bought): Slab => { const l = b.bits.flatMap((x) => slabs(x.s)); return { lo: [0, 1, 2].map((k) => Math.min(...l.map((s) => s.lo[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...l.map((s) => s.hi[k]))) as Vec }; };

export type Load = { b: Bought; /** Room it needs on a tray, and above it. */ foot: [number, number]; high: number; /** Its own origin, from the middle of that room and up from the tray. */ off: [number, number]; up: number; turn: Vec; how: "strap" | "corners" | "tie"; /** Its size once it's lying down. */ size: Vec };
/** How each thing sits: packs on their side under a strap, bare boards in corner posts, anything boxed straight on the tray under a tie. */
export function load(b: Bought): Load {
  const s = b.bits[0].s, { lo, hi } = reach(b), whole: Vec = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
  if (/^(liion|lfp|lipo|npf)/.test(b.type) && s.k === "box") { const z = s.size, ways: { size: Vec; turn: Vec }[] = [{ size: z, turn: [0, 0, 0] }, { size: [z[2], z[1], z[0]], turn: [0, 90, 0] }, { size: [z[0], z[2], z[1]], turn: [90, 0, 0] }], w = ways.sort((p, q) => p.size[2] - q.size[2])[0], long = w.size[0] >= w.size[1]; return { b, foot: [w.size[0] + (long ? 1 : 8.6), w.size[1] + (long ? 8.6 : 1)], high: w.size[2] + 2, off: [0, 0], up: w.size[2] / 2, turn: w.turn, how: "strap", size: w.size }; }
  const off: [number, number] = [-(hi[0] + lo[0]) / 2, -(hi[1] + lo[1]) / 2], bare = s.k === "box" && s.size[2] < 3;
  const gap = /^tmc/.test(b.type) ? 14 : 4.4; /* hot ones need air between them */ return bare ? { b, foot: [whole[0] + gap, whole[1] + gap], high: LEDGE + whole[2] + 3, off, up: LEDGE - lo[2], turn: [0, 0, 0], how: "corners", size: whole } : { b, foot: [whole[0] + 2, whole[1] + 7], high: whole[2] + 2.5, off, up: -lo[2], turn: [0, 0, 0], how: "tie", size: whole };
}
/** The body's upright edges are rounded, so nothing square fits right into its corners. Is something this wide, here, inside the curve? The walls stand 2 mm outside the floor's edge. */
const inCorner = (x: number, y: number, wide: number, L: number, W: number, r: number) => { const a = Math.abs(x) - (L / 2 + 2 - r), b = Math.abs(y) - (W / 2 + 2 - r); return a <= 0 || b <= 0 || Math.hypot(a, b) + wide <= r - 0.6; };
export type Laid = { x: number; y: number; flip: boolean; layer: number };
export type Stack = { laid: Laid[]; /** Thickness of a tray. */ t: number; /** For each layer, the standoffs under its tray. The first counts from the top of the bosses. */ under: number[][]; /** Height of the whole lot, from the floor. */ tall: number };
/** Rows across a tray, then a new tray when it's full. */
function rows(l: Load[], order: number[], L: number, W: number): Laid[] | null {
  const out: Laid[] = new Array(l.length); let x = 0, y = 0, row = 0, layer = 0;
  for (const i of order) { let [a, b] = l[i].foot, flip = false; if (b > a) { [a, b] = [b, a]; flip = true; } if (a > L || b > W) { if (a <= W && b <= L) { [a, b] = [b, a]; flip = !flip; } else return null; }
    if (y + b > W + 0.01) { y = 0; x += row + 1; row = 0; } if (x + a > L + 0.01) { x = y = row = 0; layer++; } out[i] = { x: x + a / 2, y: y + b / 2, flip, layer }; y += b + 1; row = Math.max(row, a); }
  const n = layer + 1; for (let k = 0; k < n; k++) { const on = out.filter((o) => o.layer === k), ext = (f: (o: Laid, w: [number, number]) => number) => out.map((o, i) => (o.layer === k ? f(o, o.flip ? [l[i].foot[1], l[i].foot[0]] : l[i].foot) : -1e9)).reduce((p, q) => Math.max(p, q)), mx = ext((o, w) => o.x + w[0] / 2) / 2, my = ext((o, w) => o.y + w[1] / 2) / 2; for (const o of on) { o.x -= mx; o.y -= my; } } return out;
}
/** Rooms on every tray, seen from above: [left, right, near, far]. */
const rooms = (l: Load[], laid: Laid[]): number[][] => laid.map((o, i) => { const [a, b] = o.flip ? [l[i].foot[1], l[i].foot[0]] : l[i].foot; return [o.x - a / 2, o.x + a / 2, o.y - b / 2, o.y + b / 2]; });
/** The free spots for a standoff on trays set out one way, each corner's best first. Kept, as a rounded body asks again for every size it tries. */
const spots = new WeakMap<Laid[], Map<string, [number, number][][]>>(), CORNERS = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
/** Where a standoff could run up through every tray, best corners first. */
export function posts(l: Load[], laid: Laid[], L: number, W: number, ok: (x: number, y: number) => boolean = () => true, r = 0, had: [number, number][] = []): [number, number][] {
  const X = L / 2 - POST, Y = W / 2 - POST, out: [number, number][] = [...had]; if (X < 0 || Y < 0) return out; const kept = spots.get(laid) ?? new Map<string, [number, number][][]>(), full = rooms(l, laid); spots.set(laid, kept);
  // Close round what the trays hold first. The whole floor is only gone over if a corner finds nothing there.
  const list = (all: boolean) => { const key = `${L} ${W} ${r} ${all}`, was = kept.get(key); if (was) return was; const n = Math.max(1, Math.round(X / 1.5)), m = Math.max(1, Math.round(Y / 1.5)), free: [number, number][] = [];
    // No further out than what it holds, or the tray gets bigger than it needs to be.
    const bx = Math.min(X, Math.max(...full.map((r) => Math.max(-r[0], r[1]))) + POST), by = Math.min(Y, Math.max(...full.map((r) => Math.max(-r[2], r[3]))) + POST), i1 = all ? n : Math.min(n, Math.ceil(((bx + 12) * n) / X)), j1 = all ? m : Math.min(m, Math.ceil(((by + 12) * m) / Y));
    for (let i = -i1; i <= i1; i++) for (let j = -j1; j <= j1; j++) { const x = (i * X) / n, y = (j * Y) / m; if (inCorner(x, y, POST + 2, L, W, r) && full.every((r) => x < r[0] - POST + 0.5 || x > r[1] + POST - 0.5 || y < r[2] - POST + 0.5 || y > r[3] + POST - 0.5)) free.push([x, y]); }
    const best = CORNERS.map(([sx, sy]) => free.filter(([x, y]) => x * sx > -1 && y * sy > -1).map((p) => ({ p, far: Math.hypot(sx * bx - p[0], sy * by - p[1]) })).sort((p, q) => p.far - q.far).map((x) => x.p)); kept.set(key, best); return best; };
  for (const [c, [sx, sy]] of CORNERS.entries()) { if (had.some((q) => q[0] * sx > 0 && q[1] * sy > 0)) continue; const good = ([x, y]: [number, number]) => out.every((q) => Math.hypot(q[0] - x, q[1] - y) > Math.min(26, Math.max(L, W) * 0.4)) && ok(x, y), p = list(false)[c].find(good) ?? list(true)[c].find(good); if (p) out.push(p); }
  return out;
}
/** Is that enough to stand on? Four is best; three will do if they're spread out; a small one can sit on two, corner to corner. */
export const steady = (p: [number, number][], L: number, W: number) => p.length >= 3 || (p.length === 2 && Math.max(L, W) < 95 && Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) > Math.max(L, W) * 0.55);
/** Trays for a floor this big, if it can be done. `lift` is room to leave clear under the first one. */
export function stackUp(l: Load[], L: number, W: number, lift: number, r = 0, most = Infinity): Stack | null {
  const t = Math.max(...l.map((x) => x.b.kg)) > 1.5 ? 4 : Math.max(...l.map((x) => x.b.kg)) > 0.4 ? 3 : 2.4, by = (f: (x: Load) => number) => l.map((_, i) => i).sort((a, b) => Number(l[b].how === "strap") - Number(l[a].how === "strap") || f(l[b]) - f(l[a])), orders = [by((x) => x.foot[0] * x.foot[1]), by((x) => x.high * 1000 + x.foot[0] * x.foot[1]), by((x) => Math.max(...x.foot))];
  const list: Stack[] = []; for (const [a, b] of [[L, W], [L - POST * 4, W], [L, W - POST * 4]]) for (const o of orders) { const laid = rows(l, o, a, b); if (!laid || (r && rooms(l, laid).some((q) => [q[0], q[1]].some((x) => [q[2], q[3]].some((y) => !inCorner(x, y, 0, L, W, r)))))) continue;
    const n = Math.max(...laid.map((x) => x.layer)) + 1, high = Array.from({ length: n }, (_, k) => Math.max(...laid.map((x, i) => (x.layer === k ? l[i].high : 0)))), under = [stands(Math.max(0, lift - BOSS)), ...high.slice(0, -1).map((h) => stands(h))]; list.push({ laid, t, under, tall: BOSS + sum(under.flat()) + t * n + high[n - 1] }); }
  return list.sort((p, q) => p.tall - q.tall).find((s) => s.tall < most && steady(posts(l, s.laid, L, W, undefined, r), L, W)) ?? null;
}
const known = new Map<string, { L: number; W: number; H: number; st: Stack }>();
/** The least air a body can have round all this. `room` says how much floor a body of a given size leaves, `tall` how high it has to be for a stack this high. */
export function fitBody(l: Load[], [L, W, H]: Vec, lift: number, o: { round: boolean; room: (L: number, W: number) => [number, number]; tall: (stack: number) => number; /** How rounded its upright edges are inside. */ corner: (L: number, W: number) => number; key: string }): { L: number; W: number; H: number; st: Stack } {
  const key = [L, W, H, lift, o.key, ...l.map((x) => [...x.foot, x.high, x.how].join())].join("|"), had = known.get(key); if (had) return had; let best: { L: number; W: number; H: number; st: Stack; cost: number } | null = null;
  const list = Array.from({ length: 24 }, (_, i) => i).flatMap((i) => Array.from({ length: 24 }, (_, j) => [L * 1.045 ** i, W * 1.045 ** (o.round ? i : j)]).slice(0, o.round ? 1 : 24)).map(([a, b]) => ({ a, b, slip: a / L + b / W - 2 })).sort((p, q) => p.a * p.b * (1 + 0.3 * p.slip) - q.a * q.b * (1 + 0.3 * q.slip));
  for (const { a, b, slip } of list) { if (best && a * b * H * (1 + 0.3 * slip) >= best.cost) break; const [x, y] = o.room(a, b); if (x < 14 || y < 14) continue; const st = stackUp(l, x, y, lift, o.corner(a, b)); if (!st) continue; const h = Math.max(H, o.tall(st.tall)), cost = a * b * h * (1 + 0.3 * (slip + h / H - 1)); if (!best || cost < best.cost) best = { L: a, W: b, H: h, st, cost }; }
  if (!best) throw new Error("The electronics don't fit in any body near that size"); if (known.size > 400) known.clear(); known.set(key, best); return best;
}
/** Would this stack really go inside a body with rounded ends? `inside` says whether a spot has air round it, wall and all. */
export function goesIn(l: Load[], st: Stack, room: [number, number], floor: number, inside: (x: number, y: number, z: number) => boolean, /** Never mind the posts: feet and brackets can hold it up. */ any = false): boolean {
  const lots = rooms(l, st.laid), trays: number[] = []; let z = floor + BOSS; for (const u of st.under) { z += sum(u); trays.push(z); z += st.t; }
  if (!lots.every((q, i) => { const at = trays[st.laid[i].layer]; return [at, at + st.t + l[i].high].every((h) => [q[0], q[1]].every((x) => [q[2], q[3]].every((y) => inside(x, y, h)))); })) return false;
  if (any) return true; const p = posts(l, st.laid, ...room, (x, y) => [-3.6, 3.6].every((a) => [-3.6, 3.6].every((b) => [...trays, z + 1.8].every((h) => inside(x + a, y + b, h))))); return p.length >= 4 || (p.length === 3 && (Math.max(...room) < 160 || within(p, l, st.laid)));
}
/** Do three posts stand well round the weight they carry? */
export const within = (p: [number, number][], l: Load[], laid: Laid[]): boolean => { const kg = sum(l.map((x) => x.b.kg)), c = [0, 1].map((k) => sum(l.map((x, i) => x.b.kg * (k ? laid[i].y : laid[i].x))) / kg), turn = (a: number[], b: number[], q: number[]) => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]), s = [0, 1, 2].map((i) => turn(p[i], p[(i + 1) % 3], c)); return s.every((x) => x > 8) || s.every((x) => x < -8); };
const grew = new Map<string, Vec | null>();
/** The smallest body, by volume, that passes. Tried in order, up to a third bigger each way. */
export function grownFor(what: unknown, was: Vec, fits: (q: Vec) => boolean): Vec | null {
  const key = JSON.stringify(what), had = grew.get(key); if (had !== undefined) return had; const n = 17, all = Array.from({ length: n ** 3 }, (_, i) => [i % n, Math.floor(i / n) % n, Math.floor(i / n / n)]).map((s) => s.map((k) => 1 + k * 0.02)).sort((a, b) => a[0] * a[1] * a[2] - b[0] * b[1] * b[2]), hit = all.find((s) => fits(was.map((x, k) => x * s[k]) as Vec)), out = hit ? (was.map((x, k) => (hit[k] === 1 ? x : Math.ceil(x * hit[k]))) as Vec) : null;
  if (grew.size > 400) grew.clear(); grew.set(key, out); return out;
}
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const standoff = (mm: number): Bought => part(`standoff-${mm}`, `M3 × ${mm} mm aluminium standoff, male to female`, 0.00006 * mm + 0.0003, 0.3, [metal(rod(3.17, mm, "z", [0, 0, 0], 6))], { size: `M3 × ${mm} mm` });
const long = (mm: number): Bought => part(`screw-m3x${mm}-flat`, `M3 × ${mm} mm countersunk screw`, 0.0009, 0.06, [metal(join({ k: "rod", r: 1.45, r2: 2.9, len: 1.7, at: [0, 0, -0.85] }, rod(1.45, mm, "z", [0, 0, -mm / 2])))], { size: `M3 × ${mm} mm` });
/** A band drawn round something: straight sides, the same width all the way. */
const loop = (w: number, h: number, wide: number, t: number): Solid => cut(box(wide, w + t * 2, h + t * 2, [0, 0, 0]), box(wide + 2, w, h));
/** A bracket that holds a tray up from the wall: where its screw goes, which way the wall is, and how far. */
export type Arm = { x: number; y: number; n: [number, number]; d: number };
/** Drawn right through the wall, so whoever uses it trims it to the body. The underside slopes at 45°, so it prints without support. */
export const bracket = (a: Arm, at: [number, number], top: number): Solid => { const X = at[0] + a.x, Y = at[1] + a.y, far: [number, number] = [X + a.n[0] * (a.d + 4), Y + a.n[1] * (a.d + 4)]; return hull(rod(4.6, 8.4, "z", [X, Y, top - 4.2]), rod(4.6, 1, "z", [...far, top - 0.5]), rod(3, 1, "z", [...far, top - 12.4 - a.d])); };
export type Fitted = { trays: { s: Solid; at: Vec; name: string; what: string[] }[]; buys: { b: Bought; at: Vec; turn: Vec }[]; /** Added to the floor of the body, and cut out of it. */ bosses: Solid[]; holes: Solid[]; put: { b: Bought; at: Vec; turn: Vec; flip: boolean }[]; says: string };
/** A cable tie round something `wide` and `high`, and through the plate `t` thick it stands on. */
export const tieRound = (wide: number, high: number, t: number): Bought => part("cable-tie", "Cable tie, 2.5 × 100 mm", 0.0003, 0.03, [bit(loop(wide + 1.1, high + t + 0.4, 2.5, 1), "#23221f")], { size: "2.5 × 100 mm" });
/** Draws it all, standing on a floor at height `floor`. `wood` floors are screwed through from underneath. */
export function draw(l: Load[], st: Stack, at: [number, number], p: [number, number][], floor: number, wood: number, o: { arms?: Arm[]; /** Posts that only start on the lowest tray. */ over?: [number, number][]; /** Picks feet for under the lowest tray, given what's already cut out of it. Their screws sit flush, so a battery can lie over them. */ feet?: (full: (x: number, y: number) => boolean) => [number, number][] } = {}): Fitted {
  const out: Fitted = { trays: [], buys: [], bosses: [], holes: [], put: [], says: "" }, full = rooms(l, st.laid), n = st.under.length, X = at[0], Y = at[1], { t } = st; let z = floor;
  for (const [x, y] of p) { if (wood) { out.holes.push(rod(1.7, wood * 3, "z", [X + x, Y + y, floor]), put({ k: "rod", r: 1.7, r2: 3.2, len: 2, at: [0, 0, 0] }, [X + x, Y + y, floor - wood + 0.99], [180, 0, 0])); out.buys.push({ b: long(wood > 7 ? 16 : 12), at: [X + x, Y + y, floor - wood], turn: [180, 0, 0] }); } else { out.bosses.push(rod(4.6, floor + BOSS - 0.6, "z", [X + x, Y + y, (floor + BOSS + 0.6) / 2])); out.holes.push(rod(2, 6, "z", [X + x, Y + y, floor + BOSS - 2.99])); out.buys.push({ b: INSERT(), at: [X + x, Y + y, floor + BOSS - 2.95], turn: [0, 0, 0] }); } }
  if (wood) for (const [x, y] of p) out.buys.push({ b: standoff(BOSS), at: [X + x, Y + y, floor + BOSS / 2], turn: [0, 0, 0] }); z += BOSS;
  { const top = z + sum(st.under[0]); for (const a of o.arms ?? []) { out.bosses.push(bracket(a, at, top)); out.holes.push(rod(2, 6.4, "z", [X + a.x, Y + a.y, top - 3.19])); out.buys.push({ b: INSERT(), at: [X + a.x, Y + a.y, top - 2.95], turn: [0, 0, 0] }); } } const legs = p, over = o.over ?? []; p = [...p, ...(o.arms ?? []).map((a): [number, number] => [a.x, a.y]), ...over]; let under: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    for (const s of st.under[k]) { for (const [x, y] of k ? p : legs) out.buys.push({ b: standoff(s), at: [X + x, Y + y, z + s / 2], turn: [0, 0, 0] }); z += s; }
    const add: Solid[] = [], away: Solid[] = p.map(([x, y]) => rod(1.7, t * 4, "z", [x, y, t / 2])), what: string[] = [], base: Solid[] = p.map(([x, y]) => rod(5.6, t, "z", [x, y, t / 2]));
    st.laid.forEach((o, i) => { if (o.layer !== k) return; const L = l[i], [a, b] = [full[i][1] - full[i][0], full[i][3] - full[i][2]], yaw = o.flip ? 90 : 0, here = (s: Solid): Solid => put(s, [o.x, o.y, t], [0, 0, yaw]), [sx, sy, sz] = L.size, off = o.flip ? [-L.off[1], L.off[0]] : L.off; what.push(L.b.type);
      base.push(box(a, b, t, [o.x, o.y, t / 2], 1)); out.put.push({ b: L.b, at: [X + o.x + off[0], Y + o.y + off[1], z + t + L.up], turn: L.turn, flip: o.flip });
      if (L.how === "strap") { const x = sx >= sy, w = Math.min(x ? sx : sy, 34) > 24 ? 16 : 10, many = (x ? sx : sy) > 150 ? [-1, 1] : [0]; for (const q of many) { const m = (q * (x ? sx : sy)) / 4, r = x ? 0 : 90, across = x ? sy : sx; for (const d of [1, -1]) away.push(here(put(box(w + 2, 3, t * 4, [m, d * (across / 2 + 1.5), 0]), [0, 0, 0], [0, 0, r]))); out.buys.push({ b: part(`strap-${w}`, `Hook-and-loop strap, ${w} mm wide, ${Math.ceil((across + sz + t) / 50 + 1) * 100} mm long`, 0.004, 1, [bit(loop(across + 0.6, sz + t + 0.6, w, 1.2), "#23221f", "cloth")], { size: `${w} mm wide` }), at: [X + o.x + (o.flip ? (x ? 0 : -0) : x ? m : 0), Y + o.y + (o.flip ? (x ? m : 0) : x ? 0 : m), z + t + (sz - t) / 2], turn: [0, 0, yaw + r] }); } return; }
      // The tie goes where the board is lowest, so it pulls on the board and not on a chip.
      const bits = L.b.bits.flatMap((c) => slabs(c.s)), low = reach(L.b).lo[2], topAt = (u: number) => Math.max(...bits.filter((c) => c.lo[0] - 1.6 < u && c.hi[0] + 1.6 > u).map((c) => c.hi[2]), low), spots = Array.from({ length: 9 }, (_, q) => (q / 4 - 1) * (sx / 2 - 6.5)), mid = spots.map((u) => ({ u, h: topAt(u - L.off[0]) + Math.abs(u) * 0.02 })).sort((c, d) => c.h - d.h)[0]?.u ?? 0, h = topAt(mid - L.off[0]) - low + (L.how === "corners" ? LEDGE : 0);
      if (L.how === "corners") { const pcb = (L.b.bits[0].s as { size: Vec }).size, [cx, cy] = [L.off[0], L.off[1]], up = LEDGE + pcb[2] + 1.4; for (const q of [1, -1]) for (const r of [1, -1]) add.push(here(cut(box(5, 5, up + 0.2, [cx + q * (pcb[0] / 2 - 0.9), cy + r * (pcb[1] / 2 - 0.9), up / 2 - 0.1]), box(pcb[0] + G * 2, pcb[1] + G * 2, 20, [cx, cy, LEDGE + 10])))); }
      const u = sx < 15 ? 0 : mid; for (const d of [1, -1]) away.push(here(box(3.4, 1.8, t * 4, [u, d * (sy / 2 + 1.1), 0]))); const [ux, uy] = o.flip ? [0, u] : [u, 0]; out.buys.push({ b: tieRound(sy, h, t), at: [X + o.x + ux, Y + o.y + uy, z + t + (h - t) / 2], turn: [0, 0, yaw] }); });
    // A way through for the wires, if there's a gap wide enough.
    const free = (x: number, y: number, a: number, b: number) => full.every((r, i) => st.laid[i].layer !== k || x + a < r[0] || x - a > r[1] || y + b < r[2] || y - b > r[3]) && p.every((q) => Math.hypot(q[0] - x, q[1] - y) > Math.hypot(a, b) + 5), ex = [Math.min(...full.map((r) => r[0])), Math.max(...full.map((r) => r[1])), Math.min(...full.map((r) => r[2])), Math.max(...full.map((r) => r[3]))]; let slot: Solid | undefined; for (let x = ex[0] + 9; x < ex[1] - 9 && !slot; x += 3) for (let y = ex[2] + 6; y < ex[3] - 6 && !slot; y += 3) if (free(x, y, 8, 4.5)) slot = box(14, 7, t * 4, [x, y, 0], 3.4); if (slot) away.push(slot);
    if (k === 0 && o.feet) { const cuts = [...away]; under = o.feet((x, y) => cuts.some((s) => near(s, [x, y, t / 2], 4.2))); for (const [x, y] of under) { away.push(rod(1.7, t * 4, "z", [x, y, t / 2]), { k: "rod", r: 1.5, r2: 3.2, len: 1.9, at: [x, y, t - 0.94] }); base.push(rod(5.6, t, "z", [x, y, t / 2])); if (wood) { out.holes.push(rod(1.7, wood * 3, "z", [X + x, Y + y, floor])); out.buys.push({ b: long(wood > 7 ? 16 : 12), at: [X + x, Y + y, floor - wood], turn: [180, 0, 0] }, { b: standoff(BOSS), at: [X + x, Y + y, floor + BOSS / 2], turn: [0, 0, 0] }); } else { out.bosses.push(rod(4.6, floor + BOSS - 0.6, "z", [X + x, Y + y, (floor + BOSS + 0.6) / 2])); out.holes.push(rod(2, 6, "z", [X + x, Y + y, floor + BOSS - 2.99])); out.buys.push({ b: INSERT(), at: [X + x, Y + y, floor + BOSS - 2.95], turn: [0, 0, 0] }); } let h = floor + BOSS; for (const s of st.under[0]) { out.buys.push({ b: standoff(s), at: [X + x, Y + y, h + s / 2], turn: [0, 0, 0] }); h += s; } out.buys.push({ b: long(8), at: [X + x, Y + y, z + t], turn: [0, 0, 0] }); } for (const [x, y] of over) out.buys.push({ b: NUT(), at: [X + x, Y + y, z - 1.2], turn: [0, 0, 0] }); }
    out.trays.push({ s: cut(join(hull(...base), ...add), ...away), at: [X, Y, z], name: n === 1 ? "Electronics tray" : k === 0 ? "Bottom tray" : k === n - 1 ? "Top tray" : n === 3 ? "Middle tray" : `Tray ${k + 1}`, what }); z += t; }
  if (n > 1 || !over.length) for (const [x, y] of p) out.buys.push({ b: M3(), at: [X + x, Y + y, z], turn: [0, 0, 0] });
  const boards = l.filter((x) => x.how !== "strap").length, strap = l.some((x) => x.how === "strap"); out.says = `Print the ${n === 1 ? "tray" : `${NUM[n] ?? n} trays`} flat side down. ${strap ? `Strap the battery to the ${n === 1 ? "tray" : "lowest one"}. ` : ""}${boards ? `Drop ${boards === 1 ? "the board into its" : "each board into its own"} corners and pull a cable tie over it. ` : ""}${n === 1 && !st.under[0].length ? `Screw the tray down with ${NUM[p.length]} M3 × 8 screws.` : `Stack ${n === 1 ? "it" : "them"} on M3 standoffs and finish with ${NUM[p.length]} M3 × 8 screws.`}${under.length ? ` The lowest tray also stands on ${NUM[under.length]} standoff${under.length > 1 ? "s" : ""} in the middle: put ${under.length > 1 ? "their flat-headed screws" : "its flat-headed screw"} in before the battery goes on.` : ""}`; return out;
}
