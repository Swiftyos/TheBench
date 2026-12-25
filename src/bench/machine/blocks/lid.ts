// What holds a body's lid on. A printed lid gets tabs that reach down inside the walls, each with a screw through the side into a brass insert. A wooden one screws down into blocks glued under its corners. Every screw goes where nothing is in its way and a screwdriver can reach.
import { add, EYE, euler, mul, times, turned, type Mat, type Vec } from "../../sim/engine";
import { restOf, type Item, type Link } from "../model";
import { INSERT, M3, metal, part, type Bought } from "../shelf";
import { both, box, cut, join, put, rod, type Solid } from "../solid";

/** A box round something. With `disc` it's round, about that axis. */
export type Slab = { lo: Vec; hi: Vec; disc?: number };
const round = (p: Vec[]): Slab => ({ lo: [0, 1, 2].map((k) => Math.min(...p.map((v) => v[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...p.map((v) => v[k]))) as Vec }), corners = (lo: Vec, hi: Vec): Vec[] => Array.from({ length: 8 }, (_, c) => [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]]);
/** A box round each piece of a shape, once it's turned and put somewhere. What's cut away from a piece still counts as there. */
export function slabs(s: Solid, R: Mat = EYE, t: Vec = [0, 0, 0]): Slab[] {
  /** Something round that lies along an axis keeps its roundness, so what's really free at its corners counts as free. */
  const disc = (r: number, a: number, b: number): Slab[] => { const k = [0, 1, 2].find((i) => Math.abs(Q[i * 3 + 2]) > 0.9999); return put1([-r, -r, a], [r, r, b]).map((x) => (k === undefined ? x : { ...x, disc: k })); };
  const p = s.at ? add(t, turned(R, s.at)) : t, Q = s.turn ? times(R, euler(s.turn)) : R, put1 = (lo: Vec, hi: Vec) => [round(corners(lo, hi).map((v) => add(p, turned(Q, v))))];
  if (s.k === "join") return s.of.flatMap((x) => slabs(x, Q, p)); if (s.k === "cut") return s.of.length ? slabs(s.of[0], Q, p) : [];
  if (s.k === "hull") { const l = s.of.flatMap((x) => slabs(x, Q, p)); return l.length ? [round(l.flatMap((x) => [x.lo, x.hi]))] : []; }
  if (s.k === "both") { const l = s.of.map((x) => slabs(x, Q, p)).filter((x) => x.length).map((x) => round(x.flatMap((q) => [q.lo, q.hi]))); if (!l.length) return []; const lo = [0, 1, 2].map((k) => Math.max(...l.map((q) => q.lo[k]))) as Vec, hi = [0, 1, 2].map((k) => Math.min(...l.map((q) => q.hi[k]))) as Vec; return lo.every((v, k) => v < hi[k]) ? [{ lo, hi }] : []; }
  if (s.k === "box") return put1(mul(s.size, -0.5), mul(s.size, 0.5)); if (s.k === "rod") return disc(Math.max(s.r, s.r2 ?? 0), -s.len / 2, s.len / 2);
  if (s.k === "ball") { const r = mul(s.squash ?? [1, 1, 1], s.r); return put1(mul(r, -1), r); } if (s.k === "loft") return [round(s.rings.flat().map((v) => add(p, turned(Q, v))))];
  if (s.k !== "plate" && s.k !== "spin") return []; const xs = s.line.map((v) => v[0]), ys = s.line.map((v) => v[1]); if (s.k === "spin") return disc(Math.max(...xs), Math.min(...ys), Math.max(...ys)); return put1([Math.min(...xs), Math.min(...ys), 0], [Math.max(...xs), Math.max(...ys), s.t]);
}
/** Everything already in place, seen from one link's own frame, with the machine at rest. */
export function around(items: Item[], links: Link[], link: number, skip: (i: Item) => boolean): Slab[] {
  const rest = restOf(links), me = rest[link], back = (R: Mat): Mat => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], B = back(me.turn);
  return items.filter((i) => !skip(i)).flatMap((i) => { const l = rest[i.link], R = times(B, times(l.turn, euler(i.turn))), t = turned(B, add(add(l.at, turned(l.turn, i.at)), mul(me.at, -1))); return i.bits.flatMap((b) => slabs(b.s, R, t)); });
}

/** The boxes round a shape where it stands, and round it before it was put there, kept so they're worked out once. */
const placed = new WeakMap<Solid, Slab[]>(), bare = new WeakMap<Solid, Slab[]>(), once = (m: WeakMap<Solid, Slab[]>, s: Solid, of: () => Slab[]) => { let l = m.get(s); if (!l) m.set(s, (l = of())); return l; };
const turns = new WeakMap<Solid, Mat>();
/** Could this point be inside the shape, or within `g` of it? Cut-outs still count as solid. */
export function near(s: Solid, p: Vec, g: number): boolean {
  let q: Vec = s.at ? [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]] : p; if (s.turn) { let R = turns.get(s); if (!R) turns.set(s, (R = euler(s.turn))); q = [R[0] * q[0] + R[3] * q[1] + R[6] * q[2], R[1] * q[0] + R[4] * q[1] + R[7] * q[2], R[2] * q[0] + R[5] * q[1] + R[8] * q[2]]; }
  if (s.k === "box") return s.size.every((v, k) => Math.abs(q[k]) <= v / 2 + g); if (s.k === "rod") return Math.abs(q[2]) <= s.len / 2 + g && Math.hypot(q[0], q[1]) <= Math.max(s.r, s.r2 ?? 0) + g; if (s.k === "ball") return Math.hypot(...q) <= s.r * Math.max(...(s.squash ?? [1])) + g;
  if (s.k === "join") return s.of.some((x) => near(x, q, g)); if (s.k === "cut") return s.of.length > 0 && near(s.of[0], q, g); if (s.k === "both") return s.of.every((x) => near(x, q, g));
  return once(bare, s, () => slabs({ ...s, at: undefined, turn: undefined } as Solid)).some((b) => q.every((v, k) => v >= b.lo[k] - g && v <= b.hi[k] + g));
}
/** Does any of these come within `gap` of a box? Looks inside the shape itself, a few millimetres at a time. */
export const touches = (of: Solid[], b: Slab, gap: number): boolean => of.some((s) => { if (!once(placed, s, () => slabs(s)).some((q) => hit(b, q, gap))) return false; const n = [0, 1, 2].map((k) => Math.max(1, Math.ceil((b.hi[k] - b.lo[k]) / 2.5))); for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let k = 0; k <= n[2]; k++) if (near(s, [b.lo[0] + ((b.hi[0] - b.lo[0]) * i) / n[0], b.lo[1] + ((b.hi[1] - b.lo[1]) * j) / n[1], b.lo[2] + ((b.hi[2] - b.lo[2]) * k) / n[2]], gap)) return true; return false; });
export type Shell = { shape: string; size: Vec; /** Thickness of the walls. */ t: number; /** Height the lid starts at. */ cap: number; /** Height of the ring under the lid. */ band: number; wood: boolean; /** Where the body sits in its link. */ on: (s: Solid) => Solid; at: Vec; /** The outside, drawn in by this much. */ outer: (g: number) => Solid };
type Edge = { p: [number, number]; n: [number, number]; side: boolean };
const SQUARE = 2.6, between = (l: number[][], x: number, k: number) => { let i = l.findIndex((r) => r[0] >= x); if (i < 0) return l.at(-1)![k]; if (i === 0) return l[0][k]; const [a, b] = [l[i - 1], l[i]]; return a[k] + ((x - a[0]) / (b[0] - a[0])) * (b[k] - a[k]); };
/** The outlines rounded bodies are drawn from, as shares of the full size. `outer` in kit.ts draws from these too.
 * One that stands up is drawn as slices going up: how high, then its length and its width there. `square` is how square each slice is, or `cut` how much of its corners is cut off.
 * One that lies down is drawn as slices going forward: how far along, then its width, its height, how far its middle sits above the body's, and how square it is.
 * `lid` is how far up the lid starts, `snug` and `high` how much of its length and height is any use inside, `flat` how much of its top is nearly level, and `level` how much of that a switch may use. */
export type Form = { up?: [number, number, number][]; along?: [number, number, number, number, number][]; square?: number; cut?: number; lid: number; snug: number; high: number; flat: [number, number]; level: [number, number]; /** Its back is flat enough for the switch, the socket and a screw. */ back?: boolean };
export const FORMS: Record<string, Form> = {
  torso: { up: [[0, 0.78, 0.62], [0.06, 0.86, 0.68], [0.34, 0.92, 0.76], [0.7, 1, 0.98], [0.86, 0.98, 1], [0.96, 0.84, 0.86], [1, 0.66, 0.6]], lid: 0.8, snug: 0.74, high: 0.9, flat: [0.8, 0.84], level: [0.66, 0.6] },
  pod: { along: [[-0.5, 0.24, 0.3, 0.04, 2.2], [-0.47, 0.52, 0.58, 0.02, 2.3], [-0.36, 0.84, 0.86, 0, 2.5], [-0.12, 1, 1, 0, 2.7], [0.16, 1, 1, 0, 2.7], [0.36, 0.86, 0.88, 0, 2.5], [0.47, 0.54, 0.6, 0, 2.3], [0.5, 0.26, 0.32, 0, 2.2]], lid: 0.7, snug: 0.78, high: 0.84, flat: [0.76, 0.66], level: [1, 1] },
};
/** What the list of shapes calls each one. A drawn robot can add its own outline to both, in dress.ts. */
export const SHAPES: Record<string, string> = { box: "box", drum: "round and flat", pod: "rounded like an animal", torso: "shoulders and a waist" };
/** Stands up, and is drawn as slices going up. */ export const standing = (shape: string) => !!FORMS[shape]?.up;
/** Lies down, and is drawn as slices going forward. */ export const lying = (shape: string) => !!FORMS[shape]?.along;
/** A quarter of an outline: the drawing has flats between its 32 corners, and so has this. */
const quarter = (n: number, w = 1, h = 1): [number, number][] => Array.from({ length: 9 }, (_, i) => [(Math.max(0, Math.cos((i * Math.PI) / 16)) ** (2 / n) * w) / 2, (Math.sin((i * Math.PI) / 16) ** (2 / n) * h) / 2]), once_ = <T>(of: (shape: string) => T) => { const m = new Map<string, T>(); return (shape: string): T => { let v = m.get(shape); if (v === undefined) m.set(shape, (v = of(shape))); return v; }; };
/** The same for one that stands up, seen from above. */
export const plan = once_((shape): [number, number][] => { const { square, cut: c } = FORMS[shape]; return c ? [[0.5, 0], [0.5, 0.5 - c], [0.5 - c, 0.5], [0, 0.5]] : quarter(square ?? SQUARE); });
const rings = once_((shape) => FORMS[shape].along!.map(([at, w, h, up, n]) => ({ at, up, line: quarter(n, w, h) })));
/** The outline of one that lies down, some way along it: which two rings it's between, and how far from the first to the second. */
const ringAt = (u: number, shape: string) => { const l = rings(shape); let j = 1; while (j < l.length - 1 && l[j].at < u) j++; const a = l[j - 1], b = l[j]; return { a, b, f: Math.min(1, Math.max(0, (u - a.at) / (b.at - a.at))) }; };
/** How far a pod's skin is above or below the middle of the body, some way along and some way off its middle line. All in shares. */
export const podAt = (u: number, across = 0, shape = "pod"): [number, number] => { const { a, b, f } = ringAt(u, shape), up = a.up + (b.up - a.up) * f, v = Math.abs(across); for (let i = 1; i < 9; i++) { const y0 = a.line[i - 1][0] + (b.line[i - 1][0] - a.line[i - 1][0]) * f, y1 = a.line[i][0] + (b.line[i][0] - a.line[i][0]) * f; if (v < y1 && i < 8) continue; const z0 = a.line[i - 1][1] + (b.line[i - 1][1] - a.line[i - 1][1]) * f, z1 = a.line[i][1] + (b.line[i][1] - a.line[i][1]) * f; if (v > y0) return [up, up]; const z = z0 + ((z1 - z0) * (y0 - v)) / Math.max(1e-9, y0 - y1); return [up - z, up + z]; } return [up, up]; };
/** How far the outside is from the middle line, some way along it and some way up. Zero where there's nothing. */
export function halfOf(shape: string, [L, W, H]: Vec, x: number, z: number): number {
  if (z < 0 || z > H || Math.abs(x) > L / 2) return 0; if (shape === "drum") return Math.sqrt(Math.max(0, (L * L) / 4 - x * x));
  if (standing(shape)) { const up = FORMS[shape].up!, line = plan(shape), u = Math.abs(x) / (between(up, z / H, 1) * L), w = between(up, z / H, 2) * W; if (u > 0.5) return 0; for (let i = 1; i < line.length; i++) if (u >= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return a[0] - b[0] < 1e-9 ? w * b[1] : w * (b[1] + ((a[1] - b[1]) * (u - b[0])) / (a[0] - b[0])); } return w / 2; }
  if (lying(shape)) { const { a, b, f } = ringAt(x / L, shape), v = Math.abs(z / H - 0.5 - a.up - (b.up - a.up) * f); let y0 = 0, z0 = 0; for (let i = 0; i < 9; i++) { const y1 = a.line[i][0] + (b.line[i][0] - a.line[i][0]) * f, z1 = a.line[i][1] + (b.line[i][1] - a.line[i][1]) * f; if (i && v <= z1) return W * (y0 + ((y1 - y0) * (v - z0)) / (z1 - z0)); y0 = y1; z0 = z1; } return 0; }
  const r = Math.min(L, W, 60) * 0.22, over = Math.abs(x) - (L / 2 - r); return over > 0 ? W / 2 - r + Math.sqrt(Math.max(0, r * r - over * over)) : W / 2;
}
/** Spots along the outside at one height, each with the way the wall faces. */
export function edges(s: Pick<Shell, "shape" | "size">, z: number): Edge[] {
  const [L, W, H] = s.size, out: Edge[] = [];
  if (s.shape === "drum") { for (let i = 0; i < 72; i++) { const a = ((i + 0.5) * Math.PI) / 36, c = Math.cos(a), d = Math.sin(a); out.push({ p: [(c * L) / 2, (d * L) / 2], n: [c, d], side: Math.abs(d) > 0.5 }); } return out; }
  if (s.shape === "box") { const r = Math.max(1, Math.min(L, W, 60) * 0.22) + 5.5, run = (half: number) => { const n = Math.max(0, Math.floor((half - r) / 4)); return Array.from({ length: n * 2 + 1 }, (_, i) => (i - n) * 4); }; for (const d of [1, -1]) { for (const x of run(L / 2)) out.push({ p: [x, (d * W) / 2], n: [0, d], side: true }); for (const y of run(W / 2)) out.push({ p: [(d * L) / 2, y], n: [d, 0], side: false }); } return out; }
  // Rounded bodies are drawn as slices. This follows the same slices to find how wide it is there.
  const half = (x: number) => halfOf(s.shape, s.size, x, z);
  for (let x = -Math.floor((L * 0.34) / 4) * 4; x <= L * 0.34; x += 4) { const y = half(x), m = (half(x + 1) - half(x - 1)) / 2, n = Math.hypot(1, m); for (const d of [1, -1]) out.push({ p: [x, d * y], n: [-m / n, d / n], side: true }); }
  if (FORMS[s.shape]?.back) { const up = FORMS[s.shape].up, X = (L / 2) * (up ? between(up, z / H, 1) : 1), Y = half(-X + 0.05); for (let y = -Math.floor(Y / 4) * 4; y <= Y; y += 4) out.push({ p: [-X, y], n: [-1, 0], side: false }); } return out;
}
/** A box standing on the outside wall at one spot: from `deep[0]` to `deep[1]` outward, `wide` either side, between two heights. */
const brickAt = (e: Edge, deep: [number, number], wide: number, z: [number, number]): Slab => round([-1, 1].flatMap((k) => deep.flatMap((d) => z.map((h): Vec => [e.p[0] + e.n[0] * d - e.n[1] * k * wide, e.p[1] + e.n[1] * d + e.n[0] * k * wide, h]))));
/** The same in small pieces where the wall is at an angle, as one straight box round it all would take in far more room than it needs. */
const bricksAt = (e: Edge, deep: [number, number], wide: number, z: [number, number]): Slab[] => { if (Math.min(Math.abs(e.n[0]), Math.abs(e.n[1])) < 0.02) return [brickAt(e, deep, wide, z)]; const n = Math.max(1, Math.ceil(Math.abs(deep[1] - deep[0]) / 4)), m = Math.max(1, Math.ceil((wide * 2) / 4)), out: Slab[] = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const d = [i, i + 1].map((q) => deep[0] + ((deep[1] - deep[0]) * q) / n), c = -wide + ((2 * j + 1) * wide) / m, off = { ...e, p: [e.p[0] - e.n[1] * c, e.p[1] + e.n[0] * c] as [number, number] }; out.push(brickAt(off, [d[0], d[1]], wide / m, z)); } return out; };
/** Somewhere on the wall for a switch or a socket: clear behind, easy to reach, at the back if there's room. */
export function onWall(s: Shell, full: Slab[], own: Solid[], [w, h, deep]: Vec): { at: Vec; yaw: number } | null {
  const lo = s.t + h / 2 + 1.5, hi = s.cap - s.band - h / 2 - 1.5, mid = (lo + hi) / 2, all: { e: Edge; z: number; cost: number }[] = []; if (hi < lo) return null;
  /* its whole width on the flat of a box's wall, clear of the rounded corners */ const [L, W] = s.size, bend = Math.min(L, W, 60) * 0.22, flat = (e: Edge) => s.shape !== "box" || Math.abs(e.side ? e.p[0] : e.p[1]) + w / 2 <= (e.side ? L : W) / 2 - bend + 0.3;
  for (let z = lo; z <= hi + 0.01; z += Math.max(2, (hi - lo) / 8)) for (const e of edges(s, z)) if (flat(e)) all.push({ e, z, cost: Math.abs(z - mid) * 0.4 + (1 + e.n[0]) * 40 + e.p[0] * 0.15 + Math.abs(e.p[1]) * (e.side ? 0 : 0.2) });
  const best = all.sort((a, b) => a.cost - b.cost).find(({ e, z }) => { const room = [...bricksAt(e, [-deep, -s.t], w / 2, [z - h / 2, z + h / 2]), ...bricksAt(e, [0.3, 14], w / 2, [z - h / 2, z + h / 2])]; return !room.some((r) => full.some((f) => hit(r, f, 1))) && !room.some((r) => touches(own, r, 1)); });
  return best ? { at: add([best.e.p[0], best.e.p[1], best.z], s.at), yaw: (Math.atan2(best.e.n[1], best.e.n[0]) * 180) / Math.PI } : null;
}
/** Somewhere flat on top for a switch, if the walls are full. Further back is easier to reach. */
export function onLid(s: Pick<Shell, "shape" | "size">, full: Slab[], own: Solid[], [w, h, deep]: Vec): Vec | null {
  const [L, W, H] = s.size, tall = (x: number, y: number) => { if (!lying(s.shape)) return H; return H * (0.5 + podAt(x / L, y / W, s.shape)[1]); }; const [kx, ky] = FORMS[s.shape]?.level ?? [1, 1], [lx, ly] = [L * kx, W * ky]; let best: { at: Vec; cost: number } | null = null;
  for (let x = -lx / 2 + w; x <= lx / 2 - w; x += 3) for (let y = 0; y <= ly / 2 - h; y += 3) for (const d of y ? [1, -1] : [1]) { if (s.shape === "drum" && Math.hypot(x, y) > L / 2 - w) continue; const all = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => tall(x + (i * w) / 2, y + (j * h) / 2))), z = Math.max(...all), cost = Math.abs(x + L * 0.25) + y * 0.8; if (z - Math.min(...all) > 2.4 || (best && cost >= best.cost)) continue; const room: Slab = { lo: [x - w / 2, d * y - h / 2, z - deep], hi: [x + w / 2, d * y + h / 2, z + 14] }; if (full.some((f) => hit(room, f, 1)) || touches(own, room, 1)) continue; best = { at: [x, d * y, z], cost }; }
  return best?.at ?? null;
}
/** Is a box outside the circle of something round? */
const apart = (a: Slab, b: Slab, gap: number) => { if (b.disc === undefined) return false; const [u, w] = [0, 1, 2].filter((i) => i !== b.disc), off = [u, w].map((i) => { const c = (b.lo[i] + b.hi[i]) / 2; return Math.max(0, a.lo[i] - c, c - a.hi[i]); }); return Math.hypot(...off) >= (b.hi[u] - b.lo[u]) / 2 + gap; };
const hit = (a: Slab, b: Slab, gap: number) => a.lo.every((v, k) => v - gap < b.hi[k] && b.lo[k] - gap < a.hi[k]) && !apart(a, b, gap) && !apart(b, a, gap);
/** Is there nothing in any of this room, and nothing added to or cut out of the body there? */
export const free = (room: Slab[], full: Slab[], own: Solid[], gap = 1): boolean => !room.some((r) => full.some((f) => hit(r, f, gap))) && !room.some((r) => touches(own, r, gap));
const WOOD = (): Bought => part("screw-35x25", "3.5 × 25 mm wood screw", 0.0015, 0.04, [metal(join(rod(3.4, 1.8, "z", [0, 0, -0.9]), rod(1.7, 25, "z", [0, 0, -12.5])))], { size: "3.5 × 25 mm, countersunk" });
export type Held = { /** Added to the lid. */ lid: Solid[]; /** Cut out of the lid. */ lidCut: Solid[]; /** Cut out of the body's wall. */ wall: Solid[]; screws: { b: Bought; at: Vec; turn: Vec }[]; blocks: { s: Solid; at: Vec }[]; /** One of them, for the steps. */ way: "side" | "top" };
/** Finds places for the lid's screws and draws what they need. `full` is everything they mustn't touch, in the body's own frame, and `own` what's been added to it and cut out of it. */
export function holdLid(s: Shell, full: Slab[], own: Solid[] = []): Held {
  const [L, W, H] = s.size, out: Held = { lid: [], lidCut: [], wall: [], screws: [], blocks: [], way: s.wood ? "top" : "side" }, clear = (b: Slab, gap = 0.6) => !full.some((f) => hit(b, f, gap)) && !touches(own, b, gap), at = (v: Vec): Vec => add(v, s.at), picked: { x: number; y: number }[] = [], far = (x: number, y: number) => picked.every((q) => Math.hypot(q.x - x, q.y - y) > 24);
  if (s.wood) {
    const S = 16, need = (x: number, y: number, h: number) => clear({ lo: [x - S / 2, y - S / 2, s.cap - h], hi: [x + S / 2, y + S / 2, s.cap] }, 0.3) && clear({ lo: [x - 4, y - 4, H - 1], hi: [x + 4, y + 4, H + 5] }, 0.3), X = L / 2 - s.t - S / 2, Y = W / 2 - s.t - S / 2;
    for (const sx of [1, -1]) for (const sy of [1, -1]) { let done = false; for (const h of [28, 16]) { for (let slip = 0; slip < Math.min(L, W) / 3 && !done; slip += 4) for (const [x, y] of [[X - slip, Y], [X, Y - slip]] as const) { if (done || x < 0 || y < 0 || h > s.cap - s.t - 1 || !need(sx * x, sy * y, h) || !far(sx * x, sy * y)) continue; done = true; picked.push({ x: sx * x, y: sy * y }); const c: Vec = [sx * x, sy * y, 0];
      out.blocks.push({ s: cut(both(box(S, S, h, [0, 0, -h / 2]), put(s.outer(s.t), [-c[0], -c[1], -s.cap])), rod(1.25, 44)), at: at([c[0], c[1], s.cap]) }); out.lidCut.push(rod(2, 60, "z", at([c[0], c[1], H])), put(rod(3.6, 4), at([c[0], c[1], H + 0.2]))); out.screws.push({ b: WOOD(), at: at([c[0], c[1], H]), turn: [0, 0, 0] }); } } }
    return out;
  }
  const zs = s.cap - s.band - 4.4, z0 = Math.max(s.t + 0.8, zs - 4.6), top = s.shape === "box" || s.shape === "drum" ? H - s.t + 0.4 : s.cap + 5, big = 4000, tabs: Solid[] = [], list = edges(s, zs);
  const free = (e: Edge, deep: [number, number], wide: number, z: [number, number], gap?: number) => bricksAt(e, deep, wide, z).every((b) => clear(b, gap)), good = list.filter((e) => free(e, [-s.t - 7.5, -s.t], 5.2, [z0, Math.min(top, H - s.t)]) && free(e, [0.2, 2.4], 3, [zs - 3, zs + 3], 0.3)), easy = new Set(good.filter((e) => free(e, [2.4, 70], 3.4, [zs - 3.4, zs + 3.4], 0.2)));
  const take = (x: number, y: number, ok: (e: Edge) => boolean) => { const e = good.filter((e) => ok(e) && far(...e.p)).map((e) => ({ e, cost: Math.hypot(e.p[0] - x, e.p[1] - y) + (easy.has(e) ? 0 : 90) + (e.side ? 0 : 14) })).sort((p, q) => p.cost - q.cost)[0]?.e; if (!e) return; picked.push({ x: e.p[0], y: e.p[1] }); const mid = (d: number): Vec => [e.p[0] + e.n[0] * d, e.p[1] + e.n[1] * d, zs], yaw = (Math.atan2(e.n[1], e.n[0]) * 180) / Math.PI, along: Vec = [0, 90, yaw];
    tabs.push(put(box(9.4, 10.4, top - z0, [0, 0, 0], 0), [mid(-s.t - 2.8)[0], mid(-s.t - 2.8)[1], (top + z0) / 2], [0, 0, yaw])); out.lidCut.push(put(rod(2, 12), at(mid(-s.t - 3.8)), along)); out.wall.push(put(rod(1.7, s.t + 8), at(mid(-s.t / 2)), along)); out.screws.push({ b: M3(), at: at(mid(0)), turn: along }, { b: INSERT(), at: at(mid(-s.t - 0.3 - 2.95)), turn: along }); };
  for (const x of [1, -1]) for (const y of [1, -1]) take((x * L) / 2, (y * W) / 2, (e) => e.p[0] * x >= 0 && e.p[1] * y >= 0); if (Math.max(L, W) > 280) for (const d of [1, -1]) take(L >= W ? 0 : (d * L) / 2, L >= W ? (d * W) / 2 : 0, () => true); if (picked.length < 3) for (const d of [1, -1]) take(0, (d * W) / 2, () => true);
  // The inside of the walls, a touch smaller below the joint so it slips in, and a touch bigger above it so it's all one piece with the lid.
  const level = (a: number, b: number) => box(big, big, b - a, [0, 0, (a + b) / 2]), /* below the lid's own underside, or a thin sheet would be left across it */ rimTop = Math.min(s.cap + 2, H - s.t - 1.9), /* a softened edge leans in over the lip. Its inside goes straight up there, or it would end in a knife edge. */ lean = s.shape === "box" || s.shape === "drum" ? rimTop - (H - s.t - 1.8 - Math.min(5, H * 0.08)) : 0, rim = cut(level(Math.max(s.t + 1, s.cap - 5), rimTop), s.outer(s.t + 1.8), ...(lean > 0 ? [put(s.outer(s.t + 1.8), [0, 0, lean])] : [])); out.lid.push(s.on(both(join(both(s.outer(s.t + 0.3), level(0, s.cap + 0.01)), both(s.outer(s.t - 0.4), level(s.cap, top))), join(rim, ...tabs)))); return out;
}
