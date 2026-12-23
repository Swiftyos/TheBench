// Wings and tails. One description of each surface makes the shape, the stability sums and the slices the simulator flies on.
import { add, cross, dot, euler, mul, sub, turned, unit, type Engine, type Patch, type Vec } from "../../sim/engine";
import type { Item, Maker } from "../model";
import { bit, buyRod, part, servo, SERVOS, type Servo } from "../shelf";
import { along, both, box, cut, foil, hull, join, put, rod, strut, wing, type Solid, type V2 } from "../solid";
import { STUFF, type Mat } from "../stuff";
import { bed, BORE, bore, carve, channel, SNUG } from "./foam";

/** Millimetres and degrees. `lead` is the front edge at the root. A fin stands up; everything else has a left and a right. */
export type Surface = { id: string; name: string; lead: Vec; span: number; chord: [number, number]; sweep?: number; rise?: number; twist?: [number, number]; thick?: number; camber?: number; fin?: boolean; /** Leans a fin or V-tail out by this much. */ lean?: number; pair?: boolean;
  flap?: { from: number; to: number; share: number; channel: number; /** Up on one side as the other goes down. */ split?: boolean; throw: number; name: string; /** Starts this many millimetres further out than the sums have it, with nothing behind the hinge up to there: room for a body or a tail to move. */ inset?: number }; mat: Mat; spar?: number; /** How far the spar runs in past the root, mm. */ inner?: number; servo?: boolean; /** Its servo sits near the tip and its wire leaves this far out, not at the root. */ out?: number; tail?: boolean; /** Left and right are one piece, with one flap. Its hinge has to be a straight line. */ whole?: boolean; /** One half of a V-tail: its flaps go the same way to pitch and opposite ways to yaw. */ vee?: boolean; color?: string };
const D = Math.PI / 180;
export type Fitted = { area: number; chord: number; slope: number; neutral: number; k: number; stall: number; strips: Record<string, number[]>; /** The parts it made, by type. */ made: Record<string, Item>; /** The servos lying in it, and which way they go in. */ servos: { item: Item; out: Vec }[] };

// ---- where things are on a surface ----
const chordAt = (s: Surface, f: number) => s.chord[0] + (s.chord[1] - s.chord[0]) * f, twistAt = (s: Surface, f: number) => { const [a, b] = s.twist ?? [0, 0]; return a + (b - a) * f; };
/** The line halfway between the skins, and how far each skin is from it, as shares of the chord. `x` runs from 0 at the front to 1 at the back. The same sums `foil` draws with. */
const bend = (c: number, x: number) => (x < 0.4 ? (c / 0.16) * (0.8 * x - x * x) : (c / 0.36) * (0.2 + 0.8 * x - x * x)), half = (t: number, x: number) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) + 0.0012 * x;
/** The front edge, `f` of the way out. */
const tip = (s: Surface, side: number, f: number): Vec => { const l = (s.lean ?? 0) * D; return s.fin ? [s.lead[0] - (s.sweep ?? 0) * f, side * (s.lead[1] + Math.sin(l) * s.span * f), s.lead[2] + Math.cos(l) * s.span * f] : [s.lead[0] - (s.sweep ?? 0) * f, side * (s.lead[1] + s.span * f), s.lead[2] + (s.rise ?? 0) * f]; };
/** A place on a surface: `f` of the way out, `x` of the way back, and `q` mm up from the middle of its thickness. For a fin, up is to its left. */
export function spot(s: Surface, side: number, f: number, x: number, q = 0): Vec {
  const [X, Y, Z] = tip(s, side, f), c = chordAt(s, f), h = s.fin ? q : bend(s.camber ?? 0, x) * c + q, a = twistAt(s, f) * D, l = (s.lean ?? 0) * D * side;
  return s.fin ? [X - x * c, Y + h * Math.cos(l), Z - h * Math.sin(l)] : [X - x * c * Math.cos(a) - h * Math.sin(a), Y, Z - x * c * Math.sin(a) + h * Math.cos(a)];
}
/** From the middle of a surface to its skin there, mm. */
export const deep = (s: Surface, f: number, x: number) => half(s.thick ?? 0.1, x) * chordAt(s, f);

/** How far out the spar runs: most of the way, or as far as there's still 1.2 mm of wing over it. */
export const reach = (s: Surface) => { let f = 0.78; while (f > 0.3 && deep(s, f, 0.3) < s.spar! / 2 + 1.2) f -= 0.02; return f; };

/** Friction drag number of a thin surface at this speed. */
export const rub = (chord: number, v: number, t: number) => { const re = Math.max(2e4, (v * chord) / 1.48e-5); return 2 * (0.074 / re ** 0.2) * 0.92 * (1 + 2 * t + 60 * t ** 4) + 0.002; };
/** The most a section lifts, before its flow lets go. */
export const topLift = (chord: number, v: number, camber: number) => { const re = Math.max(3e4, (v * chord) / 1.48e-5); return Math.min(1.55, 0.86 + 0.34 * Math.log10(re / 4e4)) + camber * 7; };

/** How well a hinged flap of this share turns the air, from thin-wing theory. The lattice only knows quarters of the chord, so sizes in between are scaled by this. */
export const flapWorth = (share: number) => { const t = Math.acos(Math.max(-1, Math.min(1, 2 * share - 1))); return 1 - (t - Math.sin(t)) / Math.PI; }, snap = (share: number) => Math.max(1, Math.round(share * 4)) / 4;
const NS = 10, NC = 4;
/** One side of a surface, cut up for the lattice: from the root to the flap, along the flap, and on to the tip. */
export const patches = (s: Surface, side: number, channel = s.flap?.channel ?? -1, mirror = s.flap?.split ? side : 1, more = 0): Patch[] => { const fl = s.flap, cuts = fl ? [...new Set([0, fl.from, fl.to, 1])].sort((a, b) => a - b) : [0, 1]; return cuts.slice(1).map((to, i) => { const from = cuts[i], on = fl && from >= fl.from - 1e-6 && to <= fl.to + 1e-6; return { in: tip(s, side, from).map((x) => x / 1000) as Vec, out: tip(s, side, to).map((x) => x / 1000) as Vec, chord: [chordAt(s, from) / 1000, chordAt(s, to) / 1000], twist: [twistAt(s, from) * D + more, twistAt(s, to) * D + more], across: Math.max(2, Math.round(NS * (to - from))), along: NC, flap: on ? snap(fl!.share) + 1e-3 : 0, channel: on ? channel : -1, mirror, tip: to === 1 }; }); };
export function fit(m: Maker, body: number, list: Surface[], e: Engine, v: number, wash?: { rotor: number; at: Vec; r: number }): Fitted {
  const out: Record<string, number[]> = {}, halves = list.flatMap((s) => (s.fin && !s.pair ? [{ s, side: 1 }] : [{ s, side: 1 }, { s, side: -1 }]));
  const made: Fitted["made"] = {}, servos: Fitted["servos"] = []; m.m.surfaces = [...(m.m.surfaces ?? []), ...list.map((s) => ({ link: body, s }))];
  const patch = ({ s, side }: { s: Surface; side: number }): Patch[] => patches(s, side, 0);
  // Each surface on its own gives how it lifts; all together gives how the front one disturbs the back one and where it all balances.
  const main = list.filter((s) => !s.tail && !s.fin), about: Vec = [main[0].lead[0] / 1000 - main[0].chord[0] / 4000, 0, 0], A = 0.05;
  const solo = list.map((s) => { const p = halves.filter((h) => h.s === s).flatMap(patch); return s.fin && !s.vee ? e.wing(p, p.length, about, [{ alpha: 0, beta: 0 }, { alpha: 0, beta: A }, { alpha: 0, beta: 0, stick: [0.1, 0, 0] }]) : e.wing(p, p.length, about, [{ alpha: 0 }, { alpha: A }, { alpha: 0, stick: [0.1, 0, 0] }]); });
  const flat = list.filter((s) => !s.fin || s.vee), whole = e.wing(flat.flatMap((s) => halves.filter((h) => h.s === s).flatMap(patch)), main.reduce((a, s) => a + halves.filter((h) => h.s === s).flatMap(patch).length, 0), about, [{ alpha: 0 }, { alpha: A }]); let first = -1, wingSlope = 5, seenPatches = 0;
  for (const [n, s] of list.entries()) {
    const r = solo[n].runs, half = halves.filter((h) => h.s === s), patches = half.flatMap(patch), per = patches.length / half.length; out[s.id] = []; let eps = 0;
    // A V-tail's halves only see the share of the wind that comes square to them, so what tipping it did is put back up by that much.
    const lies = s.vee ? Math.abs(Math.sin((s.lean ?? 0) * D)) : 1;
    if (!s.fin || s.vee) { const mine = (run: number) => whole.runs[run].strips.filter((x) => x.patch >= seenPatches && x.patch < seenPatches + patches.length).reduce((a, x) => a + x.lift, 0), alone = (run: number) => r[run].strips.reduce((a, x) => a + x.lift, 0); if (s.tail) eps = Math.max(0, (1 - (mine(1) - mine(0)) / (alone(1) - alone(0))) / wingSlope); seenPatches += patches.length; }
    const area = r[0].strips.reduce((a, x) => a + x.area, 0), slopeAll = (r[1].strips.reduce((a, x) => a + x.lift, 0) - r[0].strips.reduce((a, x) => a + x.lift, 0)) / area / A; if (!s.tail && !s.fin && first < 0) wingSlope = Math.abs(slopeAll);
    half.forEach(({ side }, h) => { const L = (s.lean ?? 0) * D, up: Vec = s.fin ? unit([0, -side * Math.cos(L), Math.sin(L)]) : unit([0, -side * (s.rise ?? 0), s.span]); const mine = r[0].strips.map((x, i) => i).filter((i) => r[0].strips[i].patch >= h * per && r[0].strips[i].patch < (h + 1) * per), GROUPS = s.fin || s.tail ? 2 : 4;
      for (let g = 0; g < GROUPS; g++) { const ids = mine.slice(Math.floor((g * mine.length) / GROUPS), Math.floor(((g + 1) * mine.length) / GROUPS)); if (!ids.length) continue; const sum = (run: number) => ids.reduce((a, i) => a + r[run].strips[i].lift, 0), ar = ids.reduce((a, i) => a + r[0].strips[i].area, 0), at = [0, 1, 2].map((k) => ids.reduce((a, i) => a + r[0].strips[i].at[k] * r[0].strips[i].area, 0) / ar) as Vec;
        // The lattice's normal may point the other way to ours, so take the size of the slope and work out the sign from the geometry.
        const slope = Math.abs(sum(1) - sum(0)) / ar / A / lies, flip = s.fin ? 1 : Math.sign(sum(1) - sum(0)) || 1, zero = -(sum(0) * flip) / ar / slope - 1.83 * (s.camber ?? 0), c = Math.abs(ar / Math.max(0.01, Math.abs(r[0].strips[ids[0]].at[s.fin ? 2 : 1] - r[0].strips[ids.at(-1)!].at[s.fin ? 2 : 1]) * (ids.length / Math.max(1, ids.length - 1)))), chord = Math.min(s.chord[0], Math.max(s.chord[1], c * 1000)) / 1000;
        const gain = s.flap ? (Math.abs(sum(2) - sum(0)) / ar / slope / 0.1) * (flapWorth(s.flap.share) / flapWorth(snap(s.flap.share))) * (s.flap.split || (s.fin && s.pair) ? side : 1) * s.flap.throw * D : 0, f = Math.min(1, Math.max(0, s.fin ? Math.hypot(at[1] - (side * s.lead[1]) / 1000, at[2] - s.lead[2] / 1000) / (s.span / 1000) : (Math.abs(at[1]) - s.lead[1] / 1000) / (s.span / 1000))), lead = tip(s, side, f), quarter: Vec = [(lead[0] - chordAt(s, f) / 4) / 1000, at[1], lead[2] / 1000], inWash = wash && Math.hypot(at[1] - wash.at[1] / 1000, at[2] - wash.at[2] / 1000) < wash.r / 1000 && at[0] < wash.at[0] / 1000;
        m.m.strips.push({ link: body, at: quarter.map((x) => x * 1000) as Vec, up, area: ar, slope, zero: s.fin ? 0 : zero, top: topLift(chord, v, s.camber ?? 0), cd0: rub(chord, v, s.thick ?? 0.1), k: Math.max(0.02, solo[n].k || 1 / (Math.PI * 4)), ctrl: s.flap && s.vee ? (side > 0 ? 4 : 5) : (s.flap?.channel ?? -1), gain: s.vee ? Math.abs(gain) : gain, group: Math.min(15, n), wash: inWash ? wash!.rotor : -1, washk: inWash ? (at[0] < wash!.at[0] / 1000 - 0.3 ? 1.7 : 1.3) : 1, from: s.tail && first >= 0 ? first : -1, eps: eps * lies }); out[s.id].push(m.m.strips.length - 1); if (!s.tail && !s.fin && first < 0) first = m.m.strips.length - 1; } });
    // ---- the shape ----
    const fl = s.flap, lay = s.color ?? (STUFF[s.mat].how === "print" ? m.color : undefined), ends = half.map(({ side }) => { const skin = shape(s, side), h = fl && hingeOf(s, side); return { side, h, fixed: h ? cut(skin, h.gone) : skin, flap: h && { k: "both" as const, of: [skin, h.kept] } }; });
    for (const set of s.whole ? [ends] : ends.map((x) => [x])) { const { side, h } = set[0], tag = s.whole || (!fl && half.length < 2) ? "" : side > 0 ? "-l" : "-r", word = s.whole || half.length < 2 ? "" : side > 0 ? ", left" : ", right"; made[s.id + tag] = m.made(body, s.id + tag, s.name + word, join(...set.map((x) => x.fixed)), s.mat, { color: lay }); if (!fl || !h) continue;
      const at = s.whole ? mul(set.reduce((a, x) => add(a, x.h!.at), [0, 0, 0] as Vec), 1 / set.length) : h.at, name = `${s.id}-flap${side > 0 ? "-l" : "-r"}`, l = m.link(name, { on: body, joint: "hinge", axis: h.axis, at, lo: -h.most, hi: h.most, damping: 2e-4, armature: 2e-5 }); made[`${s.id}-flap${tag}`] = m.made(l, `${s.id}-flap${tag}`, fl.name + word, join(...set.map((x) => put(x.flap!, mul(at, -1)))), s.mat, { color: m.accent }); m.drive(name, l, { kp: 0.6, kd: 0.004, max: 0.25, top: 12 }); }
    if (fl && s.servo !== false) for (const { side } of half) { const v = bury(m, body, s, side, made[s.id + (side > 0 ? "-l" : "-r")]); servos.push(v); linkRod(m, body, v.tip, horn(m, s, side, v.f, s.fin ? side : -1, made[`${s.id}-flap${side > 0 ? "-l" : "-r"}`]), s.fin); }
    // The spar lies halfway between the skins, where the wing is thickest, in a round hole drilled in from the root.
    const across = !!s.spar && half.length > 1 && !s.sweep && !s.rise; if (across) { const [p, q] = [-1, 1].map((side) => spot(s, side, reach(s), 0.3)), len = q[1] - p[1], d = s.spar!; for (const side of [1, -1]) carve(made[s.id + (side > 0 ? "-l" : "-r")], bore(add(p, [0, -1, 0]), add(q, [0, 1, 0]), (d + BORE) / 2)); made[s.id + "-spar"] = m.buy(body, tubeOf(d, len), mul(add(p, q), 0.5), [90, 0, 0]); }
    else if (s.spar) for (const { side } of half) { const q = spot(s, side, reach(s), 0.3), root = spot(s, side, 0, 0.3), to = unit(sub(root, q)), a = add(root, mul(to, (s.inner ?? 0) - (Math.hypot(to[0], to[2]) / Math.max(0.1, Math.abs(to[1]))) * (s.spar / 2) - 0.3)), len = Math.hypot(...sub(q, a)); carve(made[s.id + (fl || half.length > 1 ? (side > 0 ? "-l" : "-r") : "")], bore(add(root, mul(to, 4)), add(q, mul(to, -1)), (s.spar + BORE) / 2)); made[`spar${side > 0 ? "-l" : "-r"}`] = m.buy(body, tubeOf(s.spar, len), mul(add(a, q), 0.5), along(sub(q, a))); }
    // The two tubes only butt together, so a rod bent to the wing's angle goes inside both.
    if (s.spar && half.length > 1 && !across) { const w = wallOf(s.spar), d = s.spar - w * 2, long = Math.max(50, s.spar * 6), steel = d <= 8, runs = [1, -1].map((side) => { const a = spot(s, side, 0, 0.3), u = unit(sub(spot(s, side, reach(s), 0.3), a)), c = add(a, mul(u, -(s.inner ?? 0))); return [c, add(c, mul(u, long))]; }), mid = mul(add(runs[0][0], runs[1][0]), 0.5), ends = runs.map((r) => r[1]); m.buy(body, part(`wing-joiner-${d}`, `${d} mm ${steel ? "spring steel" : "aluminium"} rod, ${long * 2} mm, bent to join the spars`, Math.PI * (d / 2) ** 2 * long * 2 * (steel ? 7.85e-6 : 2.7e-6), 2 + d * 0.3, [{ s: join(...ends.map((q) => strut(sub(q, mid), [0, 0, 0], d / 2 - 0.1))), c: "#b9bdc0", shine: "metal" }], { size: `⌀${d} × ${long * 2} mm` }), mid); }
  }
  const area = main.reduce((a, s) => a + (s.chord[0] + s.chord[1]) * s.span, 0) / 1e6, chord = main.reduce((a, s) => a + ((s.chord[0] ** 2 + s.chord[0] * s.chord[1] + s.chord[1] ** 2) / (s.chord[0] + s.chord[1])) * (2 / 3), 0) / main.length / 1000, stall = topLift(chord, v, main[0].camber ?? 0) * 0.9;
  return { area, chord, slope: whole.slope, neutral: whole.neutral, k: whole.k, stall, strips: out, made, servos };
}
/** The whole surface, flap and all. */
export function shape(s: Surface, side: number): Solid {
  const t = s.thick ?? 0.1, stops = [0, 0.33, 0.67, 1];
  if (!s.fin) return wing((side > 0 ? stops : stops.slice().reverse()).map((f) => [...tip(s, side, f), chordAt(s, f), twistAt(s, f)]), t, s.camber ?? 0);
  // A fin's thickness goes sideways, leaning with it.
  const l = (s.lean ?? 0) * D * side; return { k: "loft", rings: stops.map((f) => { const [x, y, z] = tip(s, side, f); return foil(chordAt(s, f), t, 0).map(([p, q]): Vec => [x + p, y + q * Math.cos(l), z - q * Math.sin(l)]); }) };
}
/** The space a surface needs, `g` bigger all round and drawn straight from its sections, back to `to` of its chord. `go` runs that space on for `far` mm along the way the surface goes in: up, down, or backwards for one that slides in from behind. */
export function room(s: Surface, side: number, g: number, o: { go?: "up" | "down" | "back"; far?: number; to?: number } = {}): Solid {
  const { go, far = 0, to = 1 } = o, t = s.thick ?? 0.1, xs = [...Array.from({ length: 15 }, (_, i) => (1 - Math.cos((i * Math.PI) / 14)) / 2).filter((x) => x < to - 0.01), to], lift = go === "up" ? far : go === "down" ? -far : 0;
  const ring = (f: number, z = 0): Vec[] => {
    const c = chordAt(s, f), over = xs.map((x): V2 => [-x * c, (bend(s.camber ?? 0, x) + half(t, x)) * c]).reverse(), under = xs.slice(1).map((x): V2 => [-x * c, (bend(s.camber ?? 0, x) - half(t, x)) * c]), raw = [...over, ...under], n = raw.length, L = over.length, a = twistAt(s, f) * D, l = (s.lean ?? 0) * D * side, [X, Y, Z] = tip(s, side, f);
    // Each corner moves out along the middle of its two edges, far enough to keep both of them `g` away.
    const line = raw.map((p, i): V2 => { const e = [raw[(i + n - 1) % n], raw[(i + 1) % n]].map((q, k): V2 => { const u = k ? q[0] - p[0] : p[0] - q[0], v = k ? q[1] - p[1] : p[1] - q[1], m = Math.hypot(u, v) || 1; return [-v / m, u / m]; }), u = e[0][0] + e[1][0], v = e[0][1] + e[1][1], m = Math.hypot(u, v) || 1, k = g / Math.max(0.5, (u * e[0][0] + v * e[0][1]) / m); return [p[0] + (u / m) * k, p[1] + (v / m) * k]; });
    if (go === "back") { const h = line.map((p) => p[1]), hi = Math.max(...h), lo = Math.min(...h), top = h.indexOf(hi), low = h.indexOf(lo); line.forEach((p, i) => { if (i < top) p[1] = hi; else if (i > low) p[1] = lo; }); line[0][0] -= far; line[n - 1][0] -= far; }
    const at = ([p, h]: V2, up = 0): Vec => (s.fin ? [X + p, Y + h * Math.cos(l), Z - h * Math.sin(l) + z] : [X + p * Math.cos(a) - h * Math.sin(a), Y, Z + p * Math.sin(a) + h * Math.cos(a) + up]);
    // The front edge is drawn twice, so the wall in front of it stands upright.
    return s.fin || !lift ? line.map((p) => at(p)) : [...line.slice(0, L - 1).map((p) => at(p, lift > 0 ? lift : 0)), at(line[L - 1], lift > 0 ? lift : 0), at(line[L - 1], lift < 0 ? lift : 0), ...line.slice(L).map((p) => at(p, lift < 0 ? lift : 0))];
  }, e = g / s.span, inn = s.fin || s.lead[1] ? -e : -1 / s.span;
  return s.fin && go === "up" ? { k: "loft", rings: [ring(-e), ring(-e, far)] } : { k: "loft", rings: [inn, 0.33, 0.67, 1 + e].map((f) => ring(f)) };
}
/** A rim standing out of a printed skin round the root of a wing or a tail, so the root plugs into it and can't twist. `past` is the body as big as the rim's edge, and `within` a little less than its skin, so the two are one piece. */
export const socket = (s: Surface, side: number, within: Solid, past: Solid, wall = 2, g = SNUG): Solid => cut(both(room(s, side, wall + g), past), within, room(s, side, g));
/** Degrees a flap can swing past where its servo takes it, and how far its front is cut back past that again. */
const SPARE = 4, BEVEL = 2, GAP = 1.2, ENDS = 1;
/** Where a flap turns, what's cut out of the wing for it, and the space it's cut from. Its front comes to a point on the hinge, so nothing ever swings ahead of that line, and its ends are square to the hinge, so they don't move sideways. */
function hingeOf(s: Surface, side: number) {
  const f = s.flap!, x = 1 - f.share, a = spot(s, side, f.from, x), b = spot(s, side, f.to, x), way = unit(sub(b, a)), fwd = unit(sub([1, 0, 0], mul(way, way[0]))), up = cross(fwd, way), most = (f.throw + SPARE) * D, c = Math.max(chordAt(s, f.from), chordAt(s, f.to)), back = c * f.share + 25, T = Math.max(deep(s, f.from, x), deep(s, f.to, x)) + 4 + bend(s.camber ?? 0, x) * c, W = c * 0.4 + 20, lean = T * Math.tan(most + BEVEL * D);
  const block = (from: Vec, to: Vec, line: V2[]): Solid => ({ k: "loft", rings: [from, to].map((p) => line.map(([u, v]) => add(p, add(mul(fwd, u), mul(up, v))))) }), inn = add(a, mul(way, f.inset ?? 0)), /* one that runs right to a swept tip goes on to its back corner, or a sliver is left there that belongs to neither */ past = f.to > 0.999 ? Math.max(0, -way[0]) * chordAt(s, f.to) * f.share + 1 : 0;
  return { most, at: mul(add(inn, b), 0.5), axis: mul(way, s.fin ? 1 : side), gone: block(add(a, mul(way, f.inset ? -f.from * s.span - 60 : -ENDS)), add(b, mul(way, Math.max(ENDS, past))), [[GAP, W], [-back, W], [-back, -W], [GAP, -W]]), kept: block(inn, add(b, mul(way, past)), [[0, 0], [-lean, T], [-back, T], [-back, -T], [-lean, -T]]) };
}
/** The two inner corners of a flap, at its hinge and at its back edge: the ones that come nearest a body. */
export const heel = (s: Surface, side = 1): [Vec, Vec] => { const f = s.flap!, x = 1 - f.share, a = spot(s, side, f.from, x), way = unit(sub(spot(s, side, f.to, x), a)), back = unit(sub([-1, 0, 0], mul(way, -way[0]))); return [a, add(a, mul(back, chordAt(s, f.from) * f.share))]; };
/** A slot for a servo's wire, just under the skin behind the spar, from one place along a surface to another. */
export const wire = (s: Surface, side: number, from: number, to: number, out: Vec): Solid => { const face = s.fin ? side : -1, at = (g: number) => { const c = chordAt(s, g), p = Math.max(0.35, (0.3 * c + (s.spar ?? 0) / 2 + 4) / c); return spot(s, side, g, p, face * (deep(s, Math.max(0, g), p) - 2)); }; return channel(at(from), at(to), 1.7, out, 12); };
/** Lays a servo on its side in the underside of a wing, or the outer face of a fin, close behind the spar: its arm comes out through the skin, and its wire runs in to the root in a slot. */
function bury(m: Maker, body: number, s: Surface, side: number, into: Item): { item: Item; out: Vec; tip: Vec; f: number } {
  const S = SERVOS.kst, [l, w, h] = S.size, fl = s.flap!, f = fl.from + (s.out ? 0.8 : 0.14) * (fl.to - fl.from), c = chordAt(s, f), /* Its front corner reaches out to where a swept spar lies further back. In a short chord it takes the middle of what's left between that and the hinge. */ lag = s.spar ? (Math.abs(spot(s, side, 1, 0.3)[0] - spot(s, side, 0, 0.3)[0]) / s.span) * (h / 2 + S.rise) : 0, hinge = (1 - fl.share) * c - l, x = (Math.min(s.spar ? 0.3 * c + s.spar / 2 + Math.max(4, lag + 0.6) : 0.3 * c, s.spar ? Math.max(hinge - 3, (0.3 * c + s.spar / 2 + lag + hinge) / 2) : hinge - 3) + S.shaft) / c, face = s.fin ? side : -1, room = Math.min(deep(s, f, x), deep(s, f, x + (l - S.shaft) / c)), q = face * Math.max(room - w / 2 - 0.4, w / 2 + 1.5 - room), lift = s.fin ? 0 : Math.atan2(s.rise ?? 0, s.span) / D;
  const lean = (s.lean ?? 0) * side, out: Vec = s.fin ? [0, face * Math.cos(lean * D), -face * Math.sin(lean * D)] : [0, 0, -1], item = m.buy(body, servo(S), spot(s, side, f, x, q), s.fin ? [-lean, 0, 0] : [side * (lift - 90), 0, 0]), past = s.out ? 1 : -1;
  carve(into, bed(item, out, 40), bed(item, out, 40, 0.4, 1), wire(s, side, f + (past * (h / 2 - 3)) / s.span, s.out ?? -4 / s.span, out)); const tip = lever(item, side, 13); return { item, out, tip, f: s.fin ? (tip[2] - s.lead[2]) / (s.span * Math.cos(lean * D)) : (Math.abs(tip[1]) - s.lead[1]) / s.span };
}
/** Puts an arm on a small servo, pointing across it to one side, or `lean` degrees off that. Gives back where the rod hooks in. */
export function lever(i: Item, side: number, long: number, S: Servo = SERVOS.kst, lean = 0): Vec { const z = S.size[2] / 2 + S.rise - 0.6, to = (l: number): Vec => [l * Math.sin(lean * D), side * l * Math.cos(lean * D), z]; i.bits = [...i.bits, bit(hull(rod(4, 1.7, "z", [0, 0, z]), rod(2, 1.7, "z", to(long + 1.5))), "#e9e7e0")]; return add(i.at, turned(euler(i.turn), to(long))); }
export type Pin = { tip: Vec; swing: number; aside: number };
/** A nylon horn screwed to the skin of a flap, its hole over the hinge so the flap turns as far as the servo does. `face` is 1 for the top of a wing or the left of a fin. Gives back where the hole is, how far the flap swings it, and how far that carries it sideways when the hinge is swept. */
export function horn(m: Maker, s: Surface, side: number, f: number, face: number, flap: Item): Pin {
  const fl = s.flap!, c = chordAt(s, f), hx = 1 - fl.share, x = hx + (deep(s, f, hx) * Math.tan((fl.throw + SPARE + BEVEL) * D) + 7) / c, skin = (q: number) => spot(s, side, f, q, face * deep(s, f, q)), u = unit(sub(skin(x - 4 / c), skin(x + 4 / c))), turn: Vec = s.fin ? [-face * 90 - (s.lean ?? 0) * side, 0, Math.atan2(u[1], u[0]) / D] : [face > 0 ? 0 : 180, -Math.atan2(u[2], u[0]) / D, 0];
  m.buy(flap.link, part("control-horn", "Nylon control horn, 12 mm", 0.0008, 0.4, [/* a line of glue under it */ bit(join(box(10, 7, 1.2, [0, 0, 0.74]), hull(box(8, 1.6, 0.6, [0, 0, 1.12]), rod(2, 1.6, "y", [7, 0, 12]))), "#e9e7e0")], { size: "12 mm tall" }), sub(skin(x), m.m.links[flap.link].at), turn); const swing = (deep(s, f, hx) + 13) * Math.sin((fl.throw + SPARE) * D); return { tip: add(skin(x), turned(euler(turn), [7, 0, 12])), swing, aside: swing * Math.abs(unit(sub(spot(s, side, fl.to, hx), spot(s, side, fl.from, hx)))[0]) };
}
/** The clevis on the end of a pushrod, long and wide enough for a horn to swing in it. `z` is where the pin goes. A fin's horn lies flat, so its clevis is turned a quarter. */
export const clevis = (z: number, { swing, aside }: Pin, fin = false) => { const l = swing + 11, w = 3.2 + aside * 2; return bit(put(cut(box(3.4, w + 1.8, l), box(5, w, l, [0, 0, 2.5])), [0, 0, z + 4.5 - l / 2], [0, 0, fin ? 90 : 0]), "#2a2b2e"); };
/** The short steel rod from a servo in a wing to its flap. */
const linkRod = (m: Maker, body: number, a: Vec, pin: Pin, fin = false) => { const { tip: z, swing } = pin; const l = Math.hypot(...sub(z, a)); m.buy(body, part("flap-rod", `1.2 mm steel pushrod with a clevis, about ${Math.round(l / 5) * 5} mm`, l * 8.9e-6 + 0.0006, 0.9, [bit(rod(0.6, l - swing - 5, "z", [0, 0, -(swing + 5) / 2]), "#b9bdc0", "metal"), clevis(l / 2, pin, fin)], { size: "1.2 mm" }), mul(add(a, z), 0.5), along(sub(z, a))); };
export { bit, cross, dot, join };
/** Carbon tubes you can buy: outside and wall, mm. */
export const TUBES: [number, number][] = [[4, 1], [5, 1], [6, 1], [8, 1], [10, 1], [12, 1], [14, 1], [16, 1], [18, 1], [20, 1], [22, 1], [25, 1.5], [30, 1.5]];
/** The thinnest tube that holds the wing up in a hard pull-up without bending its tips too far. Lift spread as an ellipse; the skin's help isn't counted. */
export function sparFor(kg: number, span: number, g: number, room = 99): number {
  const half = span / 2000, F = (kg * 9.81 * g) / 2, arm = (4 / (3 * Math.PI)) * half, can = TUBES.filter(([d]) => d <= room); for (const [d, w] of can) { const D = d / 1000, I = (Math.PI / 64) * (D ** 4 - (D - (2 * w) / 1000) ** 4); if ((F * arm * D) / 2 / I < 280e6 && (F * half ** 3 * 0.092) / (80e9 * I) < half * 0.15) return d; } return can[can.length - 1]?.[0] ?? 4;
}
/** A length of carbon tube for a spar. */
const tubeOf = (d: number, len: number) => buyRod(`spar-${d}-${Math.round(len)}`, `${d} mm carbon tube, ${wallOf(d)} mm wall, ${Math.round(len)} mm`, d / 2, len, "z", ((Math.PI * (d ** 2 - (d - 2 * wallOf(d)) ** 2)) / 4) * len * 1.55e-6, 3 + len * 0.012, "#1d1e20", { shine: "carbon" });
export const wallOf = (d: number) => TUBES.find((t) => t[0] === d)?.[1] ?? 1;
