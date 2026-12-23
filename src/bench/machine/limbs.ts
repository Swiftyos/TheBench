// Legs, necks and arms made of servos. Every joint is the same idea: one part holds the servo, the next one forks round it and bolts to both sides.
import { add, cross, dot, euler, flip, mul, sub, turned, type Mat, type Vec } from "../sim/engine";
import { restOf, type Item, type Maker } from "./model";
import { STUFF } from "./stuff";
import { servo, type Servo } from "./shelf";
import { ball, box, cut, hull, join, plate, put, rod, stack, type Solid, type V2 } from "./solid";

/** The turn, in degrees about x then y then z, that gives this rotation. */
export function eulerOf(R: Mat): Vec { const d = 180 / Math.PI, flat = Math.hypot(R[0], R[3]); return flat > 1e-6 ? [Math.atan2(R[7], R[8]) * d, Math.atan2(-R[6], flat) * d, Math.atan2(R[3], R[0]) * d] : [Math.atan2(-R[5], R[4]) * d, Math.atan2(-R[6], flat) * d, 0]; }
/** Lays a servo so its output faces `out` and its body hangs toward `body`. */
export const lay = (out: Vec, body: Vec): Vec => { const x: Vec = [-body[0], -body[1], -body[2]], y = cross(out, x); return eulerOf([x[0], y[0], out[0], x[1], y[1], out[1], x[2], y[2], out[2]]); };
/** Everything a printed part needs to know about a servo. */
export const fitOf = (v: Servo) => { const [l, w, h] = v.size, small = w < 22; return { l, w, h, near: v.shaft, far: l - v.shaft, /** Inside face of the fork. */ gap: h / 2 + 3.3, t: small ? 2.6 : 3.4, /** Radius of the round end. */ r: w / 2 + 1, /** Room a corner of the servo needs to swing. */ clear: Math.hypot(v.shaft, w / 2) + 1.8, wall: small ? 2 : 2.6, floor: small ? 3.2 : 4.2 }; };
export type Fit = ReturnType<typeof fitOf>;
/** A snug case for a servo, and the space to cut out of it. Drawn in the servo's own frame, then laid. */
export function holder(v: Servo, at: Vec, out: Vec, body: Vec, o: { open?: boolean } = {}): [Solid, Solid] {
  const f = fitOf(v), mid = -(f.l / 2 - f.near), turn = lay(out, body);
  return [put(box(f.l + f.wall * 2, f.w + f.wall * 2, f.h + 4.4, [mid, 0, 0], 4), at, turn), put(join(box(f.l + 0.5, f.w + 0.5, f.h + 0.5, [mid, 0, 0], 1.6), rod(f.w * 0.44, f.h + 30), ...(o.open ? [box(f.l * 0.6, f.w * 0.6, f.h + 30, [mid - f.l * 0.08, 0, 0], 2)] : [])), at, turn)];
}
/** Two cheeks and a floor that hug a servo from the outside. Joint along y at the origin, floor below. */
export function fork(v: Servo, deep: number, o: { floorAt?: number } = {}): [Solid, Solid] {
  const f = fitOf(v), y = f.gap + f.t / 2, at = o.floorAt ?? f.clear, holes: Solid[] = [];
  for (const s of [1, -1]) { holes.push(rod(f.w * 0.14, f.t * 4, "y", [0, s * y, 0])); for (const a of [45, 135, 225, 315]) holes.push(rod(1.05, f.t * 4, "y", [f.w * 0.29 * Math.cos((a * Math.PI) / 180), s * y, f.w * 0.29 * Math.sin((a * Math.PI) / 180)], 10)); }
  return [join(...[1, -1].map((s) => hull(rod(f.r, f.t, "y", [0, s * y, 0]), box(deep, f.t, f.floor, [0, s * y, -at - f.floor / 2], 0))), box(deep, (f.gap + f.t) * 2, f.floor, [0, 0, -at - f.floor / 2], 3)), join(...holes)];
}
// ---- joints that really go together ----
const X = (x: number): Vec => [x, 0, 0];
/** Everything the parts round a servo are drawn from, all worked out from its real sizes. In the servo's own frame its horn faces +z and its body hangs toward −x. */
export const sizesOf = (v: Servo) => {
  const [l, w, h] = v.size, small = w < 22, wall = small ? 2 : 2.6, past = v.ears ? (v.ear! - l) / 2 + 1 : 0.25 + wall, near = v.shaft, far = l - v.shaft, [front, back] = v.sunk ?? [0, 0], c = 4;
  const /** Outsides of the pocket: past the shaft, past the far end, and either side. */ N = near + past, F = far + past, T = w / 2 + 0.25 + wall, /** Its top and bottom, along the shaft. */ hi = v.ears ? v.ears[0] : h / 2 - front, lo = v.ears ? -h / 2 - 3.3 : back - h / 2 - 2;
  const /** Inside and outside faces of the fork. */ G = h / 2 + v.rise + 0.2, t = small ? 3 : 3.4, /** Clears the pocket's near corners however far it turns. */ K = Math.hypot(N - c, T - c) + c + 1;
  return { l, w, h, near, far, wall, floor: small ? 3.2 : 4.2, N, F, T, hi, lo, G, t, C: G + t, K, c, /** The far cheek has a raised ring to meet the horn on that side. */ pad: v.under === undefined ? 0 : v.rise - v.under, r: Math.max(w / 2 + 1, v.horn[0] / 2 + 2), /** Holes for the horn's screws, and to reach the one in its middle. */ screw: v.horn[2] / 2 + 0.25, middle: v.horn[2] > 2.5 ? 3.3 : 2.4, head: v.horn[2] > 2.5 ? 3.2 : 2.2 };
};
/** How far from the joint a fork's floor has to be so the limb can fold this far, in radians, before its corner meets the pocket. */
export const foldRoom = (v: Servo, fold: number) => { const s = sizesOf(v), over = fold - Math.PI / 2; return over <= 0 ? s.K : Math.max(s.K, (s.T + 0.6 + (s.T - 5) * Math.sin(over)) / Math.cos(over)); };
/** Four places round a circle. */
export const ring = (r: number, off = Math.PI / 4): [number, number][] => [0, 1, 2, 3].map((i) => [r * Math.cos(off + (i * Math.PI) / 2), r * Math.sin(off + (i * Math.PI) / 2)]);

/** Little blocks that fill the steps round a bus servo's screw holes, so its case has something to be screwed down onto. `deep` is how tall, `z` where their middle is. */
const lipsOf = (v: Servo, holes: [number, number][], deep: number, z: number): Solid[] => { const s = sizesOf(v); return holes.map(([x, y]) => { const end = x > 0 ? s.near + 0.25 - x : x < -s.far / 2 ? x + s.far + 0.25 : 2.8, side = s.w / 2 + 0.25 - Math.abs(y), a = x - (x > 0 ? 2.8 : Math.min(end, 9)), b = x + (x > 0 ? end : 2.8); return box(b - a, side + 2.6, deep, [(a + b) / 2, Math.sign(y) * (Math.abs(y) + side / 2 - 1.3), z]); }); };
/** A tube the servo slides into from its horn's side, and everything to cut away. It stops on four small lips and screws to them, so nothing has to flex or be glued. */
export function pocket(v: Servo, at: Vec, out: Vec, body: Vec, o: { /** How much room to leave in front of it, to get it in. */ up?: number } = {}): [Solid, Solid] {
  const s = sizesOf(v), mid = -(s.l / 2 - s.near), turn = lay(out, body), up = o.up ?? 15, L = s.l + 0.5, W = s.w + 0.5;
  if (v.ears) { const [, along, across, m] = v.ears, floor = -s.h / 2 - 0.3; return [put(join(box(s.N + s.F, s.T * 2, s.hi - s.lo, [mid, 0, (s.hi + s.lo) / 2], s.c), rod(6.5, s.G - 0.2 + floor + 1, "z", [0, 0, (-s.G + 0.2 + floor + 1) / 2])), at, turn), put(join(box(L, W, s.h / 2 + up - floor, [mid, 0, (s.h / 2 + up + floor) / 2], 1), box(v.ear! + 1, s.w + 1, up + s.h / 2 - s.hi, [mid, 0, (up + s.h / 2 + s.hi) / 2]), ...[1, -1].flatMap((x) => (across ? [1, -1] : [0]).map((y) => rod(m * 0.42, 22, "z", [mid + (x * along) / 2, (y * across) / 2, s.hi - 6]))), box(s.N, 7, 5, [s.near / 2 + s.N / 2, 0, floor + 2.5]), rod(1.35, 24, "z", [0, 0, -s.G + 8])), at, turn)]; }
  const seat = s.lo + 2, down = s.C + 0.7, lips = lipsOf(v, v.back ?? [], 2, s.lo + 1), clear = rod(v.horn[0] / 2 + 0.6, 8, "z", [0, 0, s.lo + 1]);
  return [put(box(s.N + s.F, s.T * 2, s.hi - s.lo, [mid, 0, (s.hi + s.lo) / 2], s.c), at, turn), put(join(box(L, W, s.h / 2 + up - seat, [mid, 0, (s.h / 2 + up + seat) / 2], 1), cut(box(L, W, down + seat, [mid, 0, (seat - down) / 2], 1), ...(lips.length ? [cut(join(...lips), clear)] : [])), ...(v.back ?? []).map(([x, y]) => rod(1.2, 6, "z", [x, y, s.lo]))), at, turn)];
}
/** The walls of the way in: the pocket's own outline, carried on out by `up`. For a servo that sits further in than the skin. */
export function chute(v: Servo, at: Vec, out: Vec, body: Vec, up: number): Solid { const s = sizesOf(v); return put(box(s.N + s.F, s.T * 2, up, [-(s.l / 2 - s.near), 0, s.hi + up / 2 - 0.5], s.c), at, lay(out, body)); }
/** The holes for a servo's two horns, and the raised ring that meets the far one. The joint runs along y at the origin with the driven horn on +y. A bus servo's own screws get their holes when everything is screwed together. */
export const grips = (v: Servo): [Solid[], Solid] => { const s = sizesOf(v), y = s.G + s.t / 2, holes: Solid[] = [], pivot = v.under === undefined;
  if (!v.bus) for (const [a, b] of ring(v.horn[1] / 2)) { holes.push(rod(s.screw, s.t * 3, "y", [a, y, b])); if (!pivot) { holes.push(rod(s.screw, s.t * 3 + s.pad, "y", [a, -y, b])); if (s.pad > 0.3) holes.push(rod(s.head, 2 * s.pad, "y", [a, -s.C, b])); } } holes.push(rod(s.middle, s.t * 3, "y", [0, y, 0]), rod(pivot ? 1.7 : s.middle, s.t * 3 + s.pad, "y", [0, -y, 0]));
  return [s.pad > 0.3 ? [rod(v.horn[0] / 2, s.pad + 0.5, "y", [0, -s.G + s.pad / 2 - 0.25, 0])] : [], join(...holes)]; };
/** Two cheeks and a floor that go round a servo in its pocket and screw to its horns. The joint runs along y at the origin with the driven horn on +y, and the floor is below. */
export function yoke(v: Servo, o: { /** Radians it has to fold. */ fold?: number; deep?: number } = {}): [Solid, Solid, number] {
  const s = sizesOf(v), deep = o.deep ?? s.T * 2, at = foldRoom(v, o.fold ?? 1.6), y = s.G + s.t / 2, floor = hull(box(Math.max(8, deep - 10), s.C * 2, 0.5, [0, 0, -at - 0.25], 3), box(deep, s.C * 2, s.floor - 2, [0, 0, -at - s.floor / 2 - 1], 3)), [rings, holes] = grips(v);
  const cheek = (k: 1 | -1) => hull(rod(s.r, s.t, "y", [0, k * y, 0]), box(Math.max(8, deep - 10), s.t, 0.5, [0, k * y, -at - 0.25]), box(deep, s.t, s.floor - 2, [0, k * y, -at - s.floor / 2 - 1]));
  return [join(cheek(1), cheek(-1), floor, ...rings), holes, at + s.floor];
}
/** Fills the corner inside a fork, where it would crack first. In the fork's own frame, floor down and joint along y. */
export const nibOf = (s: ReturnType<typeof sizesOf>, k: number): Solid => put(plate([[0, 0], [-2 * k, 0], [0, 2]], s.r * 2, [], [0, 0, -s.r]), [0, k * (s.G + 0.02), -s.K - 0.02], eulerOf([0, 0, -1, 1, 0, 0, 0, 1, 0]));
/** Thickens a fork's cheeks on the inside, over the servo's case, between the horn and the floor. Open on the far side, so the horn can still slide in. In the fork's own frame. */
export const landOf = (v: Servo): Solid[] => { const s = sizesOf(v), r = v.horn[0] / 2 + 1.2; return ([[1, s.G - s.h / 2 - 0.7], [-1, s.G + s.lo - 0.7]] as V2[]).filter(([, t]) => t > 0.8).map(([k, t]) => cut(box(s.T * 2, t + 0.1, s.K + 0.1, [0, k * (s.G - t / 2 + 0.05), -s.K / 2 - 0.05], 0), rod(r, 90, "y"))); };
/** Shortest limb that leaves room for both joints. */
export const shortest = (v: Servo, fold = 1.6) => { const s = sizesOf(v); return Math.ceil(foldRoom(v, fold) + s.floor + s.F - s.wall + 0.3); };
/** The one part all the limbs share: a fork at the top, the next servo's pocket at the bottom. */
export function limb(v: Servo, long: number, fold = 1.6): Solid {
  const s = sizesOf(v), [u, holes, low] = yoke(v, { fold }), [skin, space] = pocket(v, [0, 0, -long], [0, 1, 0], [0, 0, 1]), end = -long + s.F, wide = s.C * 2;
  return cut(join(u, end < -low - 1 ? hull(box(s.T * 2, wide, 1, [0, 0, -low + 0.5], 3), box(s.T * 2, s.hi - s.lo, 1, [0, (s.hi + s.lo) / 2, end - 0.5], 3)) : box(s.T * 2, s.hi - s.lo, 1 + Math.max(0, -low - end), [0, (s.hi + s.lo) / 2, -low - Math.max(0, -low - end) / 2], 3), skin), space, holes);
}
export type Turn = { axis: Vec; out?: Vec; body: Vec; lo: number; hi: number; q?: number; at?: Vec; tint?: string; damping?: number; stall?: number; /** The servo rides in the new link and pushes off the old one. */ rides?: boolean; /** How far behind the joint it sits along its own shaft, if only its driven horn is used. */ back?: number };
/** What's needed later to work out whether a leg is strong enough: every joint, and the printed part on each link that carries the load. */
type Held = { v: Servo; on: number; link: number; at: Vec; out: Vec; body: Vec; rides: boolean; back?: number };
type Bone = { item: Item; /** A hollow one: across x, across y, and its walls. */ box?: Vec };
const HELD = new WeakMap<object, { joints: Held[]; bones: Map<number, Bone> }>(), held = (m: Maker) => { let q = HELD.get(m.m); if (!q) HELD.set(m.m, (q = { joints: [], bones: new Map() })); return q; };
/** Marks a part as the one that carries the load on its link. One that's a box round two servos says how big a box, since its thin walls can't rack with the servos in them. */
export const bone = (m: Maker, item: Item, o: Omit<Bone, "item"> = {}): Item => { held(m).bones.set(item.link, { item, ...o }); return item; };
/** Puts a servo in `on` and hangs a new link off it. */
export function hinge(m: Maker, on: number, name: string, v: Servo, at: Vec, o: Turn): number {
  // The screw holes in its horns are turned to meet the next part square on where the robot stands, so parts for the left and the right come out the same.
  const out = o.out ?? o.axis, by = (o.q ?? 0) * (o.rides ? -1 : 1) * Math.sign(out[0] * o.axis[0] + out[1] * o.axis[1] + out[2] * o.axis[2]), [c, d] = [Math.cos(by), Math.sin(by)], set = (it: Item) => { it.mounts = it.mounts?.map((q) => (q.next ? { ...q, holes: q.holes.map((h) => ({ ...h, at: [h.at[0] * c - h.at[1] * d, h.at[0] * d + h.at[1] * c, h.at[2]] as Vec })) } : q)); };
  if (!o.rides) set(m.buy(on, servo(v, false, o.tint), add(at, mul(out, -(o.back ?? 0))), lay(out, o.body)));
  const l = m.link(name, { on, joint: "hinge", axis: o.axis, at, lo: o.lo, hi: o.hi, q: o.q ?? 0, damping: o.damping ?? 0.001 * v.stall }); m.servo(name, l, { stall: o.stall ?? v.stall, top: v.top }); if (o.rides) set(m.buy(l, servo(v, false, o.tint), [0, 0, 0], lay(out, o.body))); held(m).joints.push({ v, on, link: l, at, out, body: o.body, rides: !!o.rides, back: o.back }); return l;
}
/** Where a servo's horns are screwed to a part, or where its case sits in one, as small boxes in the frame of the part's link. */
function pads(j: Held, link: number): { at: Vec; size: Vec }[] {
  const s = sizesOf(j.v), R = euler(lay(j.out, j.body)), o: Vec = link === j.link ? [0, 0, 0] : j.at, b = -(j.back ?? 0), z = s.G + s.t / 2, a = (j.v.horn[1] / 2) * Math.SQRT1_2, w = s.screw * 2 + 3, one = (p: Vec, size: Vec) => ({ at: add(o, turned(R, p)), size: turned(R, size).map(Math.abs) as Vec });
  return link === (j.rides ? j.link : j.on) ? [1, -1].flatMap((y) => [s.near - 4, 4 - s.far].map((x) => one([x, y * (s.w / 2 + 0.25 + s.wall / 2), b], [9, s.wall + 0.8, 10]))) : [...[1, -1].flatMap((x) => [1, -1].map((y) => one([x * a, y * a, z + b], [w, w, s.t + 0.8]))), ...(j.back === undefined ? [one([0, 0, -z], [s.middle * 2 + 4, s.middle * 2 + 4, s.t + 0.8])] : [])];
}
/** Shares a push and a twist out between the places it comes in at, the way a ring of screws does. */
function share(at: Vec[], F: Vec, M: Vec): Vec[] {
  const n = at.length, c = mul(at.reduce((a, p) => add(a, p), [0, 0, 0] as Vec), 1 / n), r = at.map((p) => sub(p, c)), J = [0, 1, 2].map((i) => [0, 1, 2].map((q) => r.reduce((a, p) => a + (i === q ? dot(p, p) : 0) - p[i] * p[q], 0)) as Vec), D = dot(J[0], cross(J[1], J[2])), w: Vec = [dot(M, cross(J[1], J[2])) / D, dot(M, cross(J[2], J[0])) / D, dot(M, cross(J[0], J[1])) / D];
  return r.map((p) => add(mul(F, 1 / n), cross(w, p)));
}
/** What a leg has to stand: the whole robot landing on it at 2 g, a shove sideways at the foot, and its knee servo at full strength. Follows each load from the floor up to the body, and asks the solver about every part that carries it: all three for a hollow limb, which is quick to work out, and whichever twists it hardest for a solid one. `sole` is where the floor pushes, in the foot's own link, and `tread` the size of what it pushes on. */
export function proof(m: Maker, o: { foot: number; sole: Vec; tread: Vec; kg: number; /** Only this load, not whichever is worst for each part. */ only?: string }) {
  const { joints, bones } = held(m), rest = restOf(m.m.links), chain: Held[] = []; for (let l = o.foot; l > 0; ) { const j = joints.find((q) => q.link === l); if (!j) break; chain.push(j); l = j.on; }
  const P = add(rest[o.foot].at, turned(rest[o.foot].turn, o.sole)), W = o.kg * 9.81, called = (name: string) => chain.find((j) => m.m.links[j.link].name.startsWith(name))!, knee = called("knee"), lean = called("hip-lean"), axis = turned(rest[knee.on].turn, knee.out), about = turned(rest[lean.on].turn, lean.out), twist = (F: Vec, at: Vec) => cross(sub(P, at), F), arm = cross(axis, sub(P, rest[knee.link].at)), up: Vec = [0, 0, W];
  // Its servos are what gives first: past about one and a half times its stall a joint is pushed back, so no part ever feels more than that. Nor can rubber be shoved harder than it grips.
  const holds = (F: Vec) => Math.min(1, ...chain.map((j) => (1500 * j.v.stall) / Math.max(1e-6, Math.abs(dot(turned(rest[j.on].turn, j.out), twist(F, rest[j.link].at)))))), land = 2 * holds(mul(up, 2)), foot = mul(up, Math.min(1, land)), own = dot(about, twist(foot, rest[lean.link].at)), each = dot(about, twist(axis, rest[lean.link].at)), grip = 0.9 * foot[2], shove = Math.min(grip, Math.max(0.2 * grip, (1500 * lean.v.stall - Math.abs(own)) / Math.max(1e-6, Math.abs(each)))) * (own * each < 0 ? -1 : 1), much = (N: number, free: boolean, what: string, usual: string) => `${free ? usual : `as hard as ${what} can hold`}: ${Math.round(N)} N`;
  const loads: { id: string; name: string; says: string; F: Vec }[] = [{ id: "land", name: "landing", F: mul(up, land), says: `Its whole weight coming down on this one foot, ${much(land * W, land > 1.98, "its servos", "at 2 g")}` }, { id: "shove", name: "shoved sideways", F: add(foot, mul(axis, shove)), says: `A shove sideways at the foot while it stands on it, ${much(Math.abs(shove), Math.abs(shove) > grip * 0.99, "its hip servo", "as hard as rubber grips")}` }, { id: "knee", name: "knee at its strongest", F: mul(arm, ((arm[2] > 0 ? 1 : -1) * knee.v.stall * 1000) / dot(arm, arm)), says: `The knee servo pushing as hard as it can, ${knee.v.stall.toFixed(1)} N·m` }];
  chain.forEach((j, n) => {
    const l = j.link, below = chain[n - 1], b = bones.get(l); if (!b) return; const { item, box } = b, name = item.name.replace(/, \d+ mm$/, ""), { at, turn } = rest[l], into = (v: Vec): Vec => turned(flip(turn), v), edge = (q: { at: Vec; size: Vec }) => ({ lo: sub(q.at, mul(q.size, 0.5)), hi: add(q.at, mul(q.size, 0.5)) }), middle = (l: { at: Vec }[]) => mul(l.reduce((a, q) => add(a, q.at), [0, 0, 0] as Vec), 1 / l.length), stuff = STUFF[item.mat!];
    if (below && box) { // a hollow one as a bar: its walls can't rack, with a servo screwed into them
      const S = below.at, frame = { nodes: [{ at: [0, 0, 0] as Vec, held: 63 }, { at: mul(S, 1e-3) }], members: [{ a: 0, b: 1, kind: "boxed" as const, size: box.map((v) => v / 1000), e: stuff.e, g: stuff.e / (2 + 2 * stuff.nu), rho: stuff.rho, up: [0, 1, 0] as Vec }], cases: loads.map((q) => ({ loads: [{ node: 1, force: into(q.F), twist: into(mul(twist(q.F, rest[below.link].at), 1e-3)) }] })) };
      m.test({ kind: "frame", id: item.type, name, says: "Held at the joint above it, loaded through the joint below", ok: [stuff.ok], sag: Math.max(3, Math.hypot(...S) / 30), cases: [land > 1.98 ? "Landing on one foot at 2 g" : "Landing on one foot, as hard as its servos can hold", "Shoved sideways", "Knee servo at its strongest"], frame }); return; }
    // The end that's fixed to something stiff on both sides is held, and the load comes in through the screws at the other.
    const q = loads.find((c) => c.id === o.only) ?? loads.reduce((a, c) => (Math.max(...[at, ...(below ? [rest[below.link].at] : [])].map((p) => Math.hypot(...twist(c.F, p)))) > Math.max(...[at, ...(below ? [rest[below.link].at] : [])].map((p) => Math.hypot(...twist(a.F, p)))) ? c : a)), top = pads(j, l), c = add(at, turned(turn, middle(top))), fs = below ? share(top.map((x) => x.at), into(mul(q.F, -1)), into(mul(twist(q.F, c), -1))) : [into(q.F)], push = below ? top : [{ at: into(sub(P, at)), size: o.tread }];
    m.test({ kind: "block", id: `${item.type}-${q.id}`, name: `${name}, ${q.name}`, says: q.says, item: item.key, held: (below ? pads(below, l) : top).map(edge), push: push.map((x, i) => ({ ...edge(x), force: fs[i] })), h: sizesOf(j.v).t / 2, sag: Math.max(3, Math.hypot(...sub(below ? rest[below.link].at : P, at)) / 30) }); });
}
/** A servo standing on the body's floor with its horn pointing down through it. Says how high its middle is, how far down the horn reaches, and what to add and cut. All for a floor at z = 0. */
export function stand(v: Servo, body: Vec): { z: number; horn: number; add: Solid; away: Solid } {
  const s = sizesOf(v), thick = 4, mid = -(s.l / 2 - s.near), turn = lay([0, 0, -1], body), z = thick + (v.ears ? v.ears[0] + 2.5 : s.h / 2), tall = v.ears ? thick : 16, frame = (q: Solid): Solid => put(q, [0, 0, z], turn);
  const add = put(box(s.N + s.F, s.T * 2, tall, [0, 0, tall / 2], s.c), [body[0] * -mid, body[1] * -mid, 0]), W = s.w + 0.5, L = s.l + 0.5;
  const holes = v.ears ? [1, -1].flatMap((x) => (v.ears![2] ? [1, -1] : [0]).map((y) => rod(v.ears![3] * 0.42, 30, "z", [mid + (x * v.ears![1]) / 2, (y * v.ears![2]) / 2, z - 2]))) : (v.front ?? []).flatMap(([x, y]) => [rod(1.2, 24, "z", [x, y, z - 2]), rod(2.2, 1.8, "z", [x, y, z - 0.9])]);
  const step = v.sunk?.[0] ?? 0, room = box(L, W, s.h + 6, [mid, 0, v.ears ? 3 : -3], 1); return { z, horn: z - s.h / 2 - v.rise, add, away: frame(join(step ? cut(room, ...lipsOf(v, v.front ?? [], step + 0.4, s.h / 2 - step / 2 + 0.2)) : room, rod(v.horn[0] / 2 + 1, 24, "z", [0, 0, z]), ...holes)) };
}
/** Everywhere a fork and what's on it goes as the joint swings through these angles, and the same grown by a wall. `lie` turns the fork's own frame, floor down and joint along y, to where it sits. */
export function swept(v: Servo, at: Vec, lie: Vec, angles: number[], wall: number, /** Which way along the fork's own x the hip block stands up, if it does. */ up: 1 | -1 | 0 = 0): [Solid, Solid] {
  const s = sizesOf(v), low = s.r + 2.5, arm = s.K + webOf(v) + 0.8 + s.C + s.lo - 1.5, slab = (a: number, b: number, from: number, g: number) => box(b - a + g * 2, s.C * 2 + 2.4 + g * 2, 78 - from + g, [(up || 1) * (a + b) / 2, 0, -(78 + from - g) / 2]);
  const one = (g: number) => put(join(rod(s.r + 1.5 + g, s.C * 2 + 2.4 + g * 2, "y"), ...angles.map((a) => put(join(slab(-s.T - 1.5, s.T + 1.5, 0, g), ...(up ? [slab(0, low + 10, s.K - 1.5, g), slab(0, s.F + 1.5, arm, g), /* its arm slopes up from one to the other */ hull(slab(0, low + 10, s.K - 1.5, g), slab(0, s.F + 1.5, arm, g))] : [])), [0, 0, 0], [0, (a * 180) / Math.PI, 0]))), at, lie); return [one(0), one(wall)];
}
/** From the ankle joint to the ground. */
export const ankleOf = (v: Servo, roll = false) => { const s = sizesOf(v), low = foldRoom(v, 1.6) + s.floor; return roll ? low + s.w / 2 + 0.25 + s.F * Math.sin(0.3) + s.T * Math.cos(0.3) + 0.6 + s.floor + 2 : low + 2; };
/** Room for the leaning servo's top corners to swing under the plate above them. */
const deckOf = (v: Servo) => { const s = sizesOf(v); return Math.hypot(s.F, Math.max(s.hi, -s.lo)) + 0.8; };
/** How far the hip joint hangs below the floor its servo stands on. */
export const hang = (v: Servo) => deckOf(v) + sizesOf(v).floor - Math.min(-1.2, stand(v, [-1, 0, 0]).horn);

/** The floor of an older hip block's fork takes the twist of every sideways push, so it's thicker for a stronger servo. */
export const webOf = (v: Servo) => { const s = sizesOf(v); return Math.max(s.floor, 35 * Math.sqrt(v.stall / (s.T * 2))); };
/** Room in a round body's rim for the upper leg beside it, over this much of its swing. */
export function legRoom(v: Servo, at: Vec, side: 1 | -1, swing: number[], wall: number): [Solid, Solid] {
  const s = sizesOf(v), out = s.K + webOf(v) + 0.8 + s.C, one = (g: number) => join(...[-0.35, 0, 0.35].map((a) => put(join(...swing.map((b) => put(join(rod(s.r + 1.2 + g, (s.C + 1.2 + g) * 2, "y"), box((s.T + 1.2 + g) * 2, (s.C + 1.2 + g) * 2, 84 + g, [0, 0, -(84 + g) / 2], 0)), [0, side * out, 0], [0, (b * 180) / Math.PI, 0]))), at, [(a * 180) / Math.PI, 0, 0]))); return [one(0), one(wall)];
}
/** A dog's or an insect's leg, or an arm: three joints and something soft on the end. Joints are given in the frame it hangs from. The parts are the same for every leg, turned round for the other side. */
export function paw(m: Maker, on: number, p: { v: Servo; tag: string; at: Vec; turn?: number; thigh: number; shank: number; bend: number; lift: number; lean: "x" | "z"; side: 1 | -1; /** Which way along x its first horn looks. */ face?: 1 | -1; color: string; knee: 1 | -1; /** How far it leans in and out, in radians. */ leans?: [number, number]; /** How far the upper leg swings. */ swing?: [number, number]; /** A hand at the end instead of a foot. */ hand?: string; /** Colours of its own for its brackets and its lower end. */ tint?: Tints }): { foot: number; sole: Vec; tread: Vec } {
  const { v, tag, color, side } = p, tint = p.tint ?? { shell: color, frame: color, end: color }, s = sizesOf(v), insect = p.lean === "z", face = p.face ?? 1, round: { turn?: Vec } = !insect && side < 0 ? { turn: [0, 0, 180] } : {}, own = insect ? 1 : side, leans = p.leans ?? [0.35, 0.35];
  // First joint: leans the whole leg out (dog) or swings it round (insect).
  const base = insect && p.turn ? m.link("hip" + tag, { on, at: p.at, turn: [0, 0, p.turn] }) : on, at: Vec = base === on ? p.at : [0, 0, 0], web = webOf(v), out: Vec = insect ? X(s.K + web + 0.25 + s.far) : [0, side * (s.K + web + 0.8 + s.C), 0];
  const first = hinge(m, base, "hip-lean" + tag, v, at, insect ? { axis: [0, 0, 1], body: X(-1), lo: -0.6, hi: 0.6 } : { axis: [1, 0, 0], out: X(face), body: [0, -side, 0], lo: side > 0 ? -leans[0] : -leans[1], hi: side > 0 ? leans[1] : leans[0] });
  const [u, holes] = yoke(v), f = face * own, slab = join(box(s.T * 2, s.C * 2, web, [0, 0, -s.K - web / 2], 3), ...[1, -1].map((k) => nibOf(s, k)), ...landOf(v));
  // The hip block: a fork round the first servo, lying on its side, that carries the second one.
  if (insect) { const [cup, room] = pocket(v, out, [0, 1, 0], X(-1)), lie = eulerOf([0, 0, -1, -1, 0, 0, 0, 1, 0]); bone(m, m.made(first, "hip-block", "Hip block", cut(join(put(join(u, slab), [0, 0, 0], lie), cup), room, put(holes, [0, 0, 0], lie)), "petg", { color: tint.frame, fill: 0.35 })); }
  else { const y: Vec = [0, Math.abs(out[1]), 0], [cup, room] = pocket(v, y, [0, 1, 0], [0, 0, 1]), lie = eulerOf([0, f, 0, 0, 0, -1, -f, 0, 0]), low = s.r + 2.5, inner = y[1] + s.lo, arm = hull(box(s.T * 2, web, 8, [0, s.K + web / 2, low + 4]), box(s.T * 2, 2, s.F - low, [0, inner + 1, (s.F + low) / 2])); bone(m, m.made(first, "hip-block-" + (f > 0 ? "a" : "b"), "Hip block", cut(join(put(join(u, slab), [0, 0, 0], lie), box(s.T * 2, web, low + 8 - s.T + 4, [0, s.K + web / 2, (low + 8 + s.T - 4) / 2]), arm, cup), room, put(holes, [0, 0, 0], lie)), "petg", { ...round, color: tint.frame, fill: 0.35 })); }
  const up = insect ? -Math.PI / 2 : 0, fold = insect || !p.hand ? 2.27 : 2.1, swing = hinge(m, first, "hip-swing" + tag, v, out, { axis: [0, 1, 0], out: [0, own, 0], body: insect ? X(-1) : [0, 0, 1], lo: up + (p.swing?.[0] ?? -1.5), hi: up + (p.swing?.[1] ?? 1.5), q: up + p.lift });
  bone(m, m.made(swing, "limb-" + p.thigh, `Leg section, ${p.thigh} mm`, limb(v, p.thigh), "petg", { ...round, color: tint.shell, fill: 0.35 }), { box: [s.T * 2, s.hi - s.lo, s.wall] });
  const kn = hinge(m, swing, "knee" + tag, v, [0, 0, -p.thigh], { axis: [0, 1, 0], out: [0, own, 0], body: [0, 0, 1], lo: p.knee > 0 ? 0 : -fold + 0.03, hi: p.knee > 0 ? fold - 0.03 : 0, q: p.knee * p.bend }), [w, bolts, low] = yoke(v, { fold }), r = Math.max(5, s.w * 0.36), end = -p.shank + r, peg = r * 0.62;
  const waist = -low * 0.5 + end * 0.5, shin = cut(join(w, hull(box(s.T * 1.7, s.C * 1.7, 1, [0, 0, -low + 0.5], 4), rod(s.w * 0.42, 1, "z", [0, 0, waist])), hull(rod(s.w * 0.42, 1, "z", [0, 0, waist]), rod(r * 0.78, 2, "z", [0, 0, end + r * 0.7])), rod(peg, r * 1.4, "z", [0, 0, end + r * 0.1])), bolts); bone(m, m.made(kn, "shin-" + p.shank, `Shin, ${p.shank} mm`, shin, "petg", { ...round, color: tint.end, fill: 0.4 }));
  const socket = (g: number) => join(rod(peg + g, r * 1.4 + g * 2, "z", [0, 0, end + r * 0.1]), rod(r * 1.6, r, "z", [0, 0, end + r * 1.2 - 1.05 - g]));
  if (p.hand) { m.made(kn, "mitt", "Hand", cut(join(hull(ball(r * 1.5, [0, 0, end - 1], [0.8, 1, 1]), ball(r * 1.15, [r * 0.3, 0, end - r * 1.5], [0.8, 1, 1])), hull(ball(r * 0.6, [r, -side * r * 0.5, end]), ball(r * 0.5, [r * 1.5, -side * r * 0.7, end - r * 1.1]))), socket(0.15)), "petg", { color: p.hand, fill: 0.2, note: "Glue it on" }); return { foot: kn, sole: [0, 0, end - r * 2], tread: treadOf(r) }; }
  m.made(kn, "paw", "Rubber foot", cut(ball(r, [0, 0, end]), socket(0)), "tpu", { color: "#23221f", fill: 0.5, note: "Printed soft, pushed onto the peg on the shin with a drop of glue" }); m.foot(kn, [0, 0, end], r, 0.9);
  return { foot: kn, sole: [0, 0, end - r], tread: treadOf(r) };
}
/** Colours for a limb: its covers, the brackets and forks that carry them, and its thin end. */
export type Tints = { shell: string; frame: string; end: string };
/** How far past its shaft the room for a servo reaches at the far end. */
const farEnd = (v: Servo) => (v.ears ? v.size[0] / 2 - v.shaft + (v.ear! + 1) / 2 : v.size[0] - v.shaft + 0.25);
/** Shortest limb with a servo at each end, nose to nose, and a solid block between them for its cover's screws. */
export const paired = (v: Servo) => Math.ceil(2 * farEnd(v) + 10.6);
/** A round cap that hides the screws in the end of a joint, hollow for their heads. It lies on the cheek on the `side` of y. */
export const capOf = (v: Servo, side: 1 | -1): Solid => { const s = sizesOf(v), r = s.r - 0.3, y = (at: number) => side * (s.C + at); return cut(join(rod(r, 2.8, "y", [0, y(1.4), 0]), rod(r - 1, 3.6, "y", [0, y(1.8), 0])), rod(Math.min(r - 2, v.horn[1] / 2 + s.head + 0.4), 4, "y", [0, y(0), 0])); };
export const CAPPED = "a dab of hot glue, so it comes off again";
/** A slice of a ring round the y axis, `half` radians either side of straight up. */
const arch = (r0: number, r1: number, half: number, wide: number, y = 0): Solid => { const n = 14, side = (r: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = half * ((2 * i) / n - 1); return [r * Math.sin(a), r * Math.cos(a)]; }); return put(plate([...side(r1), ...side(r0).reverse()], wide, [], [0, 0, -wide / 2]), [0, y, 0], [90, 0, 0]); };
/** The bracket a leg hangs from when its second servo is inside it: it reaches over the top to hold the leg on both sides. `out` is from the first joint to the middle of the leg, `over` how far round the second joint the bracket goes, and `half` how much of the way round, in radians either side of straight up. */
export const hipOf = (v: Servo) => { const s = sizesOf(v), web = Math.max(4, 25.5 * Math.sqrt(v.stall / (s.r * 2))); return { /** The plate between the two servos. It takes the twist of every sideways push, so a stronger servo gets a thicker one. */ web, out: s.K + web + s.G, over: s.K + (s.w < 22 ? 3 : 3.8), half: 0.95 }; };
/** Everywhere that bracket goes as the leg leans, and the same grown by a wall. */
export function hipRoom(v: Servo, at: Vec, side: 1 | -1, [lo, hi]: [number, number], wall: number): [Solid, Solid] {
  const s = sizesOf(v), h = hipOf(v), one = (g: number) => put(join(rod(s.r + 1.2 + g, (s.C + 1.2 + g) * 2, "x"), ...[lo, (lo + hi) / 2, hi].map((a) => put(join(box((s.C + 1.2 + g) * 2, 60 + g, (s.r + 1.2 + g) * 2, [0, (side * (60 + g)) / 2, 0]), box((s.C + 1.2 + g) * 2, 50 + g, h.over + 1.2 + g, [0, side * (s.K - 1.2 - g + 25 + g / 2), (h.over + 1.2 + g) / 2])), [0, 0, 0], [(a * 180) / Math.PI, 0, 0]))), at); return [one(0), one(wall)];
}
/** A dog's leg. The servo that leans it stands in the body with its shaft along x. The other two share the upper leg, nose to nose, so the hip is only a bracket that reaches over the top, and one smooth cover hides the lot. Every leg uses the same parts, turned round for the other side. */
export function trot(m: Maker, on: number, p: { v: Servo; tag: string; at: Vec; thigh: number; shank: number; bend: number; lift: number; side: 1 | -1; /** Which way along x its first horn looks. */ face: 1 | -1; /** How far it leans in and out, in radians. */ leans: [number, number]; tint: Tints; /** What it all weighs, kg. */ kg: number }): { foot: number; sole: Vec; tread: Vec } {
  const { v, tag, side, face, tint, thigh: L } = p, s = sizesOf(v), h = hipOf(v), f = face * side, own: { turn?: Vec } = side < 0 ? { turn: [0, 0, 180] } : {}, small = s.w < 22, fold = 2.2, [rings, holes] = grips(v), mid = (s.hi + s.lo) / 2, deep = s.hi - s.lo, most = Math.PI - h.half - Math.asin(s.T / s.K) - 0.04;
  const first = hinge(m, on, "hip-lean" + tag, v, p.at, { axis: X(1), out: X(face), body: [0, 0, -1], lo: side > 0 ? -p.leans[0] : -p.leans[1], hi: side > 0 ? p.leans[1] : p.leans[0] }), lie = eulerOf([0, f, 0, 0, 0, -1, -f, 0, 0]);
  // The bracket: a fork round the first servo, lying on its side, and an arch over the leg with a cheek at each end.
  const cheek = (k: 1 | -1): Solid => hull(rod(s.r, s.t, "x", X(k * (s.G + s.t / 2))), box(s.t, h.web, s.r * 2, [k * (s.G + s.t / 2), s.K + h.web / 2, 0])), fan = (y: number, t: number): Solid => hull(rod(s.r, t, "y", [0, y, 0]), arch(h.over - 1.5, h.over, h.half, t, y));
  bone(m, m.made(first, "hip-block-" + (f > 0 ? "a" : "b"), "Hip bracket", cut(join(box(s.C * 2, h.web, s.r * 2, [0, s.K + h.web / 2, 0]), cheek(1), cheek(-1), ...[1, -1].map((k) => put(nibOf(s, k), [0, 0, 0], lie)), fan(s.K + h.web / 2, h.web), fan(h.out + s.G + s.t / 2, s.t), arch(s.K, h.over, h.half, h.web + s.G * 2 + s.t, s.K + (h.web + s.G * 2 + s.t) / 2), ...rings.flatMap((r) => [put(r, [0, h.out, 0]), put(r, [0, 0, 0], lie)])), put(holes, [0, h.out, 0]), put(holes, [0, 0, 0], lie), /* it gives way to the servo's pocket at both ends of its lean, but not where its cheeks meet the horns */ ...[p.leans[0], -p.leans[1]].map((a) => put(cut(box((s.G - 0.4) * 2, (s.T + 0.4) * 2, 60, [0, 0, s.N - 29.6], 0), rod(s.r, 100, "x")), [0, 0, 0], [(a * 180) / Math.PI, 0, 0]))), "petg", { ...own, color: tint.frame, fill: 0.5 }));
  // The upper leg: both servos slide in from the outside. Two deep holes from the inside let screws reach through it into the cover, so none show.
  const swing = hinge(m, first, "hip-swing" + tag, v, [0, side * h.out, 0], { axis: [0, 1, 0], out: [0, side, 0], body: [0, 0, -1], lo: -Math.min(most, 0.9), hi: Math.min(most, /* past here a bent shin meets the body */ 1.08), q: p.lift, rides: true }), [skinA, roomA] = pocket(v, [0, 0, 0], [0, 1, 0], [0, 0, -1]), [skinB, roomB] = pocket(v, [0, 0, -L], [0, 1, 0], [0, 0, 1]), y1 = s.C + 0.6, block = L - 2 * farEnd(v), wide = s.T * 2 - 5, spots: V2[] = block > 19 ? [[0, -L / 2 + block / 2 - 5.4], [0, -L / 2 - block / 2 + 5.4]] : [[wide / 2 - 4.4, -L / 2], [4.4 - wide / 2, -L / 2]];
  m.made(swing, "limb-" + L, `Upper leg, ${L} mm`, cut(join(rod(s.K - 1, deep, "y", [0, mid, 0]), box(s.T * 2, deep, L - s.F + 1, [0, mid, (s.F - L) / 2], 0), skinA, skinB), roomA, roomB, ...spots.map(([x, z]) => rod(3.3, deep, "y", [x, mid - 3, z]))), "petg", { ...own, color: tint.frame, fill: 0.3 }).mounts = [{ m: 3, flange: 3, holes: spots.map(([x, z]) => ({ at: [x, s.hi, z] as Vec, into: [0, 1, 0] as Vec })) }]; bone(m, m.m.items[m.m.items.length - 1], { box: [s.T * 2, deep, s.wall] });
  // Its cover: a big round shoulder that narrows to the knee. It stops short on the way down, so the shin can fold up beside the leg.
  const w = small ? 1.6 : 1.8, bend = small ? 5 : 8, y2 = y1 + (small ? 3 : 4.2), r0 = h.over + 0.8 + w + (small ? 0.8 : 1.5), r1 = s.T + 0.35 + w, r2 = Math.min(r1 - 1, s.T), /* wide enough at the knee to land on one leg at 2 g */ shin = Math.min(s.r * 2 + 2, Math.max(8, s.T * 1.3, Math.sqrt((6 * 19.62 * p.kg * L * Math.sin(Math.abs(p.lift))) / (2 * s.t * 9)))), over = fold - Math.PI / 2, at = Math.max(s.K, (s.T + 0.6 + (shin / 2 - 3) * Math.sin(over)) / Math.cos(over), (s.T + 0.6 + (shin / 2) * Math.sin(over)) / Math.cos(over) - 1.5), low = at + s.floor, z1 = Math.hypot(low, shin / 2 + 1) + 1 - L, z2 = r2 + 15 - L, row = (g: number, y: number, len: number): Solid[] => [rod(r0 - g, len, "y", [0, y, 0]), rod(r1 - g, len, "y", [0, y, Math.min(-8, z1)]), rod(r2 - g, len, "y", [0, y, z2])];
  const y0 = -s.G + 3.6, cave = hull(rod(r0 - w - (small ? 0.8 : 1.5), y1 + 40, "y", [0, y1 - (y1 + 40) / 2, 0]), box((s.T + 0.35) * 2, y1 + 40, 1, [0, y1 - (y1 + 40) / 2, -L * 0.7])), under = box(200, 100, 200, [0, y1 - 50, z1 - 100]);
  m.made(swing, "leg-cover", "Upper leg cover", join(cut(hull(...row(0, (y0 + y2 - bend) / 2, y2 - bend - y0), ...[25, 50, 72, 90].flatMap((d) => row(bend * (1 - Math.cos((d * Math.PI) / 180)), y2 - bend * (1 - Math.sin((d * Math.PI) / 180)) - 0.2, 0.4))), cave, /* room for the heads of the horn's screws, however far it swings */ rod(v.horn[1] / 2 + s.head + 0.3, 4, "y", [0, s.C + (small ? 1.65 : 2) - 2, 0]), box((s.T + 0.35) * 2, y1 + 40, L, [0, y1 - (y1 + 40) / 2, -L * 0.7 - L / 2 + 1]), under), ...spots.map(([x, z]) => rod(4.6, y1 - s.hi + 0.8, "y", [x, (y1 + s.hi + 1) / 2, z]))), "petg", { ...own, color: tint.shell, fill: 0.2, note: "Print it face up on supports, for a smooth outside" });
  // The lower leg: a fork at the knee that runs into something slim and a little bowed, with a rubber ball on the end.
  const kn = hinge(m, swing, "knee" + tag, v, [0, 0, -L], { axis: [0, 1, 0], out: [0, side, 0], body: [0, 0, 1], lo: 0.03 - fold, hi: 0, q: -p.bend }), r = Math.max(5, s.w * 0.38), end = r - p.shank, peg = r * 0.62, prong = (k: 1 | -1): Solid => hull(rod(s.r, s.t, "y", [0, k * (s.G + s.t / 2), 0]), box(shin, s.t, 1, [0, k * (s.G + s.t / 2), 0.5 - low])), run = end + low, bow = Math.min(4, -run * 0.06);
  bone(m, m.made(kn, "shin-" + p.shank, `Lower leg, ${p.shank} mm`, cut(join(prong(1), prong(-1), hull(box(shin - 6, s.C * 2, 0.5, [0, 0, -at - 0.25], 3), box(shin, s.C * 2, s.floor - 1.5, [0, 0, -low + (s.floor - 1.5) / 2], 4)), stack([[0.6 - low, shin, s.C * 2 - 1, 0, 6], [-low - 7, shin * 0.98, s.C * 1.15, -bow * 0.3, 4], [-low + run * 0.3, shin * 0.9, r * 2.1, -bow, 3], [-low + run * 0.7, r * 1.75, r * 1.6, -bow * 0.6], [end + r * 0.7, r * 1.4, r * 1.3]]), rod(peg, r * 1.4, "z", [0, 0, end + r * 0.1]), ...rings), holes), "petg", { ...own, color: tint.end, fill: 0.4 }));
  m.made(kn, "joint-cap", "Knee cap", capOf(v, 1), "petg", { ...own, color: tint.end, fill: 1, fix: CAPPED });
  const socket = join(rod(peg, r * 1.4, "z", [0, 0, end + r * 0.1]), rod(r * 1.6, r, "z", [0, 0, end + r * 1.2 - 1.05])); m.made(kn, "paw", "Rubber foot", cut(ball(r, [0, 0, end]), socket), "tpu", { color: "#1b1c1e", fill: 0.5, note: "Printed soft, pushed onto the peg on the lower leg with a drop of glue" }); m.foot(kn, [0, 0, end], r, 0.9); return { foot: kn, sole: [0, 0, end - r], tread: treadOf(r) };
}
/** What the floor pushes on through a rubber ball: the peg inside it. */
const treadOf = (r: number): Vec => [r * 2, r * 2, r * 0.8 + 8];
export type LegPlan = { v: Servo; side: 1 | -1; hip: Vec; thigh: number; shank: number; /** +1 knees point forward like yours, −1 backward like a bird's. */ knee: 1 | -1; bend: number; foot: [number, number, number]; roll?: boolean; color: string; sole: string; /** Colours of its covers, its frames and its ends, and the kilograms it carries. */ tint?: Tints; kg?: number };
/** A whole leg: turn, lean and swing at the hip, a knee and an ankle. Returns the foot and where its sole is. */
export function leg(m: Maker, body: number, p: LegPlan): { foot: number; sole: Vec; up: number; /** Size of what the floor pushes on, for the strength study. */ tread?: Vec } {
  const { v, side, knee } = p, s = sizesOf(v), tag = side > 0 ? "-l" : "-r", b = -knee, st = stand(v, X(-b)), deck = deckOf(v), top = deck + s.floor, boss = p.hip[2] + top < st.horn ? st.horn - p.hip[2] - top : 0, mount = s.wall + 2, face = s.w / 2 + 0.25 + mount, back = face + v.rise + s.h / 2, bolts = ring(v.horn[1] / 2), grip = v.horn[2] > 2.5 ? 3.4 : 3;
  // Hip: the servo that turns the leg stands in the body, the one that leans it sits in front or behind, the one that swings it hangs between them.
  const yaw = hinge(m, body, "hip-turn" + tag, v, p.hip, { axis: [0, 0, 1], out: [0, 0, -1], body: X(-b), lo: -0.5, hi: 0.5 }); m.m.items[m.m.items.length - 1].at = [p.hip[0], p.hip[1], st.z];
  const [skin, space] = pocket(v, X(b * back), X(-b), [0, 0, 1]), from = back + (b > 0 ? 1 : 1) * -s.hi, to = back - s.lo, long = to - from, mid = b * (from + to) * 0.5, head = top + boss - grip;
  m.made(yaw, "hip-top", "Hip plate", cut(join(hull(rod(s.r + 1.5, s.floor, "z", [0, 0, deck + s.floor / 2]), box(long, s.T * 2, s.floor, [mid, 0, deck + s.floor / 2], 3)), box(long, s.T * 2, deck - s.F + 6, [mid, 0, (deck + s.F - 4) / 2 + 1], 3), skin, ...(boss ? [rod(v.horn[0] / 2, boss + 1, "z", [0, 0, top + boss / 2 - 0.5])] : [])), space, ...bolts.flatMap(([x, y]) => [rod(s.screw, 60, "z", [x, y, top]), rod(s.head, 40, "z", [x, y, head - 20])]), rod(s.middle, 60, "z", [0, 0, top])), "petg", { color: p.color, fill: 0.35 });
  const lean = hinge(m, yaw, "hip-lean" + tag, v, [0, 0, 0], { axis: [1, 0, 0], out: X(-b), body: [0, 0, 1], lo: -0.5, hi: 0.5 }); m.m.items[m.m.items.length - 1].at = X(b * back);
  const [cup, room] = pocket(v, [0, 0, 0], [0, 1, 0], [0, 0, 1]), R = v.horn[0] / 2 + 2.5;
  m.made(lean, "hip-side", "Hip bracket", cut(join(cup, box(mount, s.hi - s.lo, Math.min(R, s.N) + R, [b * (face - mount / 2), (s.hi + s.lo) / 2, (R - Math.min(R, s.N)) / 2], 0)), room, ...bolts.flatMap(([y, z]) => [rod(s.screw, 30, "x", [b * face, y, z]), rod(s.head, mount - 2.8, "x", [b * (face - mount + (mount - 2.8) / 2), y, z])]), rod(s.middle, 30, "x", [b * face, 0, 0]), rod(v.horn[0] / 2 + 0.4, 12, "x", [-b * (s.T + 2), 0, 0])), "petg", { color: p.color, fill: 0.35 });
  const swing = hinge(m, lean, "hip-swing" + tag, v, [0, 0, 0], { axis: [0, 1, 0], body: [0, 0, 1], lo: knee > 0 ? -1.5 : -0.42, hi: knee > 0 ? 0.42 : 1.5, q: -knee * p.bend });
  m.made(swing, "limb-" + p.thigh, `Leg section, ${p.thigh} mm`, limb(v, p.thigh), "petg", { color: p.color, fill: 0.35 });
  const kn = hinge(m, swing, "knee" + tag, v, [0, 0, -p.thigh], { axis: [0, 1, 0], body: [0, 0, 1], lo: knee > 0 ? 0 : -FOLD + 0.03, hi: knee > 0 ? FOLD - 0.03 : 0, q: knee * p.bend * 2 });
  m.made(kn, `limb-${p.shank}${p.shank === p.thigh ? "b" : ""}`, `Lower leg section, ${p.shank} mm`, limb(v, p.shank, FOLD), "petg", { color: p.color, fill: 0.35 });
  let an = hinge(m, kn, "ankle" + tag, v, [0, 0, -p.shank], { axis: [0, 1, 0], body: [0, 0, 1], lo: -1.2, hi: 1.2, q: -knee * p.bend }); const [fl, fw, ahead] = p.foot, [u, holes, low] = yoke(v); let z: number, top_: Solid, gone: Solid, name = "Foot";
  if (p.roll) { // ankles that lean as well, for heavier walkers
    const c = -(low + s.w / 2 + 0.25), [tube, hole] = pocket(v, [0, 0, c], X(1), [0, side, 0]); m.made(an, "ankle-block-" + (side > 0 ? "l" : "r"), "Ankle block", cut(join(u, tube), hole, holes), "petg", { color: p.color, fill: 0.35 });
    an = hinge(m, an, "ankle-lean" + tag, v, [0, 0, c], { axis: [1, 0, 0], body: [0, side, 0], lo: -0.3, hi: 0.3 }); const drop = s.F * Math.sin(0.3) + s.T * Math.cos(0.3) + 0.6, lie: Vec = [0, 0, -90], cheek = (k: 1 | -1) => hull(rod(s.r, s.t, "x", [k * (s.G + s.t / 2), 0, 0]), box(s.t, s.w * 1.2, 2, [k * (s.G + s.t / 2), 0, -drop - 1]));
    top_ = join(cheek(1), cheek(-1), ...(s.pad > 0.3 ? [rod(v.horn[0] / 2, s.pad + 0.5, "x", [-s.G + s.pad / 2 - 0.25, 0, 0])] : [])); gone = put(holes, [0, 0, 0], lie); z = -drop;
  } else { top_ = u; gone = holes; z = -low + s.floor; }
  const t = s.floor, under = 2; m.made(an, "foot", name, cut(join(top_, sole(p, z - t / 2, t, 0)), gone, ...grooves(p, z - t / 2, t)), "petg", { color: p.sole, fill: 0.4 }); m.made(an, "sole", "Rubber sole", sole(p, z - t - under / 2, under, -0.6), "tpu", { color: "#23221f", fill: 0.6, note: "Printed soft and glued on. Rough the bottom with sandpaper for grip" }); z -= t + under;
  const r = Math.max(2, fl * 0.05); for (const x of [ahead - fl / 2 + r, ahead + fl / 2 - r]) for (const y of [-1, 1]) m.foot(an, [x, y * (fw / 2 - r), z + r], r, 0.9);
  return { foot: an, sole: [ahead, 0, z], up: -z };
}
/** How far a walking knee folds. */
const FOLD = 1.92;
/** A flat foot: stiff on top, rubber underneath. A bird's knee gets webbed toes. */
const sole = (p: LegPlan, z: number, t: number, g: number): Solid => { const [fl, fw, ahead] = p.foot, x0 = ahead - fl / 2, x1 = ahead + fl / 2; return put(p.knee < 0 ? hull(...[-1, 0, 1].map((k) => rod(fw * 0.16 + g, t, "z", [x1 - fw * 0.16 - Math.abs(k) * fl * 0.07, k * fw * 0.33, 0])), rod(fw * 0.3 + g, t, "z", [x0 + fw * 0.3, 0, 0])) : box(fl + g * 2, fw + g * 2, t, [ahead, 0, 0], Math.min(fl, fw) * 0.3), [0, 0, z]); };
const grooves = (p: LegPlan, z: number, t: number): Solid[] => { const [fl, fw, ahead] = p.foot, x1 = ahead + fl / 2; return p.knee < 0 ? [-1, 1].map((k) => put(hull(rod(1.2, t * 3), rod(2.2, t * 3, "z", [fl * 0.26, 0, 0])), [x1 - fl * 0.32, k * fw * 0.17, z], [0, 0, k * 9])) : []; };
export const matches = (turn: Vec, R: Mat) => euler(turn).every((v, i) => Math.abs(v - R[i]) < 1e-9);
