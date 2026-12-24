// How the parts that turn, slide and carry are drawn: motors, servos, bearings, rods, rails, pulleys and belts. Sizes and holes come from the table. What the table can't say is a plain number here, picked to look like the real part.
import { cut, disc, hull, join, plate, put, rect, rod, spin, tube, type V2 } from "../../machine/solid";
import { ALU, alongX, alongY, at, bar, BLACK, bored, BRASS, drill, drilled, dull, metal, N, outline, P, rubber, sides, socket, span, STEEL, WHITE, ZINC, type Draw, type Extra } from "./make";
import type { Row, Spec, Way } from "./facts";

const KG = { steel: 7.85e-6, brass: 8.44e-6, al: 2.7e-6, pom: 1.41e-6 }, tau = 2 * Math.PI;
/** Bare wires or a plug's wires coming out of a side that faces `out`: a dark rubber ring with the ends of the wires in it, level with the side. */
const wires = (s: Spec, colours: readonly string[], tall = 3.2): { away: ReturnType<typeof span>; bits: ReturnType<typeof dull>[] } => {
  const [x, y, z] = s[2], w = 2 + colours.length * 1.9, ax = s[3].slice(-1), sign = s[3][0] === "-" ? -1 : 1, blk = (deep: number, wide: number, high: number, up = 0, off = 0) => (ax === "y" ? span([x + off - wide / 2, Math.min(y - sign * deep, y + sign * up), z - high / 2], [x + off + wide / 2, Math.max(y - sign * deep, y + sign * up), z + high / 2]) : span([Math.min(x - sign * deep, x + sign * up), y + off - wide / 2, z - high / 2], [Math.max(x - sign * deep, x + sign * up), y + off + wide / 2, z + high / 2]));
  return { away: blk(3, w, tall), bits: [rubber(cut(blk(3, w, tall), ...colours.map((_, i) => blk(4, 1.3, 1.3, 1, (i - (colours.length - 1) / 2) * 1.9)))), ...colours.map((c, i) => dull(blk(2.9, 1.3, 1.3, 0.1, (i - (colours.length - 1) / 2) * 1.9), c))] };
};
const COIL = ["#22252a", "#2f7d4b", "#b8352a", "#2c5a9a"];

/** A stepping motor: two metal ends, a black middle, a raised ring and a shaft with a flat. */
export const stepper: Draw = (r) => {
  const w = N(r, "face_wide"), L = N(r, "body_long"), tip = N(r, "shaft_length_from_face"), d = N(r, "shaft_across"), flat = N(r, "flat_length"), sq = outline(P(r, "face")[4].face!), ring = P(r, "boss")[4], plug = r.ports.find((p) => p[1] === "plug")!, bare = !/on a plug/.test(plug[4].type!), [px, py, pz] = plug[2];
  const lead = wires(plug, plug[0] === "lead" && plug[4].pins![1][0] === "yellow" ? ["#b8352a", "#d9b23a", "#2f7d4b", "#7a5236"] : COIL), box4 = [px - 7.5, py, pz - 3.6] as const, away = bare ? lead.away : span([box4[0], py - 1, box4[2]], [px + 7.5, py + 6, pz + 3.6]);
  return { still: "body", bits: [metal(cut(join(drilled(plate(sq, 8.5, [], [0, 0, -8.5]), P(r, "face")), bar(ring.d!, -1, ring.long!, 40)), bored(d + 0.6, 12, "z", [0, 0, -3]))), dull(plate(sq, L - 17.5, [], [0, 0, 9 - L])), metal(cut(plate(sq, 9, [], [0, 0, -L]), away)),
      ...(bare ? lead.bits : [dull(socket([px - 7.5, py, pz - 3.6], [px + 7.5, py + 6, pz + 3.6], "-y", 1, 4.5), WHITE), metal(join(...[-3.75, -1.25, 1.25, 3.75].map((x) => span([px + x - 0.3, py + 1, pz - 0.3], [px + x + 0.3, py + 5, pz + 0.3]))), "#d8dadc")])],
    moves: [{ id: "shaft", name: "Shaft (comes with the motor)", stuff: "steel", kg: (Math.PI / 4) * d * d * (tip + 6) * KG.steel, joint: { how: "turns", at: [0, 0, 0], axis: [0, 0, 1], ...(r.n?.rotor_g_cm2 ? { heft: N(r, "rotor_g_cm2") * 1e-7 } : {}) },
      bits: [metal(cut(bar(d, -6, tip), span([-d, d / 2 - 0.5, tip - flat], [d, d, tip + 1])))] }] };
};
/** An angle for a motor: slots in the foot, a big round window for the raised ring. */
export const bracket: Draw = (r) => {
  const t = N(r, "thick"), foot = P(r, "foot-cross"), [w, h] = sides(P(r, "motor")[4].face), line = (foot[4].face as { line: V2[] }).line;
  return { bits: [metal(cut(join(plate(line, t), alongX(rect(w, h, 3, 0, h / 2), 0, t), span([0, -w / 2, 0], [t, w / 2, 6])), bored(P(r, "window")[4].line as number, 12, "x", P(r, "window")[2], 40), ...drill(P(r, "motor")), ...["foot-cross", "foot-front", "foot-inner", "foot-round"].flatMap((k) => drill(P(r, k)))), ALU)] };
};

// ---- belts ----
const PITCH = 2;
/** A toothed wheel's outline. */
const gear = (n: number, tip: number, root: number): V2[] => Array.from({ length: n }, (_, i) => [[-0.34, root], [-0.2, tip], [0.2, tip], [0.34, root]].map(([f, q]): V2 => [q * Math.cos(((i + f) * tau) / n), q * Math.sin(((i + f) * tau) / n)])).flat();
const grub = (r: Row, k: string, d: number, in_: number) => { const p = P(r, k), [x, , z] = p[2]; return { hole: bored(d, x - in_ + 0.5, "x", [(x + in_ + 0.5) / 2, 0, z]), screw: dull(cut(rod(d / 2 - 0.05, x - in_ - 1.2, "x", [(x + in_ - 1.2) / 2, 0, z], 16), rod(d * 0.29, 3, "x", [x - 1.5, 0, z], 6)), BLACK) }; };
export const pulley: Draw = (r) => {
  const b = P(r, "bore")[4], [D, , H] = r.size, mid = P(r, "teeth")[2][2], wide = N(r, "tooth_width"), g = grub(r, "setscrews", 3, b.d! / 2), tip = N(r, "tooth_tip_diameter") / 2, side = put(g.hole, [0, 0, 0], [0, 0, 90]);
  return { bits: [metal(cut(join(bar(D, 0, mid - wide / 2, 40), plate(gear(20, tip, tip - 0.75), wide + 0.2, [], [0, 0, mid - wide / 2 - 0.1]), bar(D, mid + wide / 2, H, 40)), bored(b.d!, H + 2, "z", [0, 0, H / 2]), g.hole, side), ALU), g.screw, { ...g.screw, s: put(g.screw.s, [0, 0, 0], [0, 0, 90]) }] };
};
export const idler: Draw = (r) => {
  const b = P(r, "bore")[4], [D, , H] = r.size, wide = N(r, "tooth_width"), tip = N(r, "pitch_diameter") / 2 - 0.15, z = (H - wide) / 2, away = bored(8.2, H + 2, "z", [0, 0, H / 2], 28);
  return { still: "hub", bits: [metal(tube(3.9, b.d! / 2 / Math.cos(Math.PI / 24), H, "z", [0, 0, H / 2], 24))],
    moves: [{ id: "wheel", name: "Toothed wheel (comes with the idler)", stuff: "al", kg: r.grams[0] * 0.75e-3, joint: { how: "turns", at: [0, 0, 0], axis: [0, 0, 1], rubs: N(r, "rubs_Nm") }, bits: [metal(cut(join(bar(D, 0.1, z, 40), plate(gear(20, tip, tip - 0.75), wide + 0.2, [], [0, 0, z - 0.1]), bar(D, H - z, H - 0.1, 40)), away), ALU)] }] };
};
export const belt: Draw = (r, { long: L }) => {
  const w = r.size[1], t = N(r, "thickness"), back = t - N(r, "tooth_height"), n = Math.floor(L / PITCH), line: V2[] = [[L, 0], [0, 0], [0, -back], ...Array.from({ length: n }, (_, i): V2[] => { const x = (i + 0.5) * PITCH; return [[x - 0.62, -back], [x - 0.42, -t], [x + 0.42, -t], [x + 0.62, -back]]; }).flat(), [L, -back]], mid = Math.max(0.5, Math.min(4.5, Math.floor(n / 4) + 0.5)) * PITCH, pull = N(r, "safe_pull_held_still_N"), may = { along: pull, across: pull };
  return { stuff: "rubber", bits: [rubber(alongY(line, -w / 2, w / 2))], /* Each end is held by its toothed side. A place on it is a tooth's middle, so it drops into a clamp's teeth. */ ports: [at(r, "end-a", "face", [mid, 0, -back], "-z", { line: [2 * mid, w], up: "-y", may }), at(r, "end-b", "face", [(n - 0.5) * PITCH - (mid - PITCH / 2), 0, -back], "-z", { line: [2 * mid, w], may }), at(r, "teeth", "face", [L / 2, 0, -t], "-z", { line: [L, w] })] };
};
export const beltClamp: Draw = (r) => {
  const [l, w, h] = r.size, f = P(r, "fixing"), n = Math.floor(N(r, "belt_length_gripped") / PITCH), tooth: V2[] = [[-0.7, -1], [0.7, -1], [0.7, 0], [0.5, 0.8], [-0.5, 0.8], [-0.7, 0]], cuts = [-1, 1].flatMap((s) => Array.from({ length: n }, (_, i) => alongY(tooth.map(([x, z]): V2 => [x + s * (l / 2 - 1.2 - i * PITCH), z]), -w / 2 - 1, w / 2 + 1)));
  return { bits: [metal(cut(plate(rect(l, w, 1), h), ...drill(f), ...cuts), ALU)] };
};

// ---- rods, rails and what runs on them ----
/** Both ends of a round bar, and all of it. */
export const barPorts = (r: Row, d: number, L: number, along: "x" | "z" = "z"): Spec[] => { const e = Math.min(2 * d, L / 2), v = (q: number): [number, number, number] => (along === "z" ? [0, 0, q] : [q, 0, 0]); return [at(r, "end-a", "seat", v(e), `-${along}` as Way, { d, long: e }), at(r, "end-b", "seat", v(L - e), along, { d, long: e }), at(r, "bar", "shaft", v(0), along, { d, long: L })]; };
export const smoothRod: Draw = (r, { long: L }) => ({ stuff: "steel", bits: [metal(bar(r.size[0], 0, L, 32))], ports: barPorts(r, r.size[0], L) });
export const threadedRod: Draw = (r, { long: L }) => ({ stuff: "steel", bits: [metal(bar(r.size[0], 0, L, 24), ZINC)], ports: barPorts(r, r.size[0], L) });
export const rail: Draw = (r, { long: L }) => {
  const [, w, h] = r.size, step = N(r, "hole_step"), least = N(r, "end_to_first_hole_least"), n = Math.floor((L - 2 * least) / step), e = (L - n * step) / 2, y = w / 2, side: V2[] = [[y, 0], [y, 3], [y - 1, 3.5], [y - 1.5, 4.6], [y - 1, 5.7], [y, 6.2], [y, h]], line = [...side, ...side.map(([a, b]): V2 => [-a, b]).reverse()], deep = h - N(r, "pocket_deep");
  const fixing = at(r, "fixing", "holes", [L / 2, 0, 0], "-z", { spots: Array.from({ length: n + 1 }, (_, i): V2 => [e + i * step - L / 2, 0]), d: N(r, "hole_across"), deep, sunk: [N(r, "pocket_across"), N(r, "pocket_deep")], face: [L, w] });
  return { stuff: "steel", bits: [metal(drilled(alongX(line, 0, L), fixing))], ports: [fixing, at(r, "underside", "face", [L / 2, 0, 0], "-z", { line: [L, w] }), at(r, "track", "shaft", [0, 0, h / 2], "x", { d: w, long: L, wh: [w, h] })] };
};
export const carriage: Draw = (r) => {
  const [l, w] = r.size, low = N(r, "gap_below"), top = N(r, "top_height"), t = P(r, "track")[4], cap = 6.5, y = t.wh![0] / 2 + 0.15, z = t.wh![1] + 0.15, round = (x: number, a: number): V2[] => [[-a, low], [-y, low], [-y, z], [y, z], [y, low], [a, low], [a, x - 1], [a - 1, x], [1 - a, x], [-a, x - 1]];
  return { bits: [metal(drilled(alongX(round(top, w / 2), cap - l / 2, l / 2 - cap), P(r, "top"))), dull(alongX(round(top - 0.3, w / 2 - 0.3), l / 2 - cap, l / 2 - 1), "#2b6a4c"), dull(alongX(round(top - 0.3, w / 2 - 0.3), 1 - l / 2, cap - l / 2), "#2b6a4c"), rubber(alongX(round(top - 0.6, w / 2 - 0.6), l / 2 - 1, l / 2)), rubber(alongX(round(top - 0.6, w / 2 - 0.6), -l / 2, 1 - l / 2))] };
};
export const linear: Draw = (r) => {
  const [D, , H] = r.size, d = P(r, "bore")[4].d! / 2, R = D / 2, g = 14.3 / 2, wide = N(r, "groove_spacing_outside"), a = (H - wide) / 2, cr = 1 / Math.cos(Math.PI / 32);
  return { bits: [metal(spin([[R - 1.4, 0.3], [R - 0.3, 0], [R, 0.3], [R, a], [g, a], [g, a + 1.1], [R, a + 1.1], [R, H - a - 1.1], [g, H - a - 1.1], [g, H - a], [R, H - a], [R, H - 0.3], [R - 0.3, H], [R - 1.4, H - 0.3]], [0, 0, 0], "z", 32)), dull(spin([[d * cr, 0], [R - 1.45, 0], [R - 1.45, H], [d * cr, H]], [0, 0, 0], "z", 32))] };
};
export const slideBlock: Draw = (r) => {
  const [l, w, h] = r.size, top = h / 2, ledge = top - N(r, "top_to_ledge"), R = N(r, "belly_radius"), y0 = Math.sqrt(R * R - ledge * ledge), a0 = Math.atan2(ledge, y0), a1 = -Math.PI - a0, belly = Array.from({ length: 13 }, (_, i): V2 => { const a = a0 + ((a1 - a0) * i) / 12; return [R * Math.cos(a), R * Math.sin(a)]; }), wide = N(r, "wide_at_ledge") / 2, d = P(r, "bore")[4].d!;
  const line: V2[] = [[w / 2, top], [-w / 2, top], [-w / 2, ledge + 1], [-wide, ledge], ...belly.reverse(), [wide, ledge], [w / 2, ledge + 1]];
  return { bits: [metal(cut(alongX(line, -l / 2, l / 2), bored(15, l + 2, "x", [0, 0, 0], 32), ...drill(P(r, "top")), ...drill(P(r, "below"))), ALU), metal(tube(7.5, 6.1, l - 0.6, "x", [0, 0, 0], 32)), dull(tube(6.1, d / 2 / Math.cos(Math.PI / 32), l, "x", [0, 0, 0], 32))] };
};
export const rodHolder: Draw = (r) => {
  const [l, w, h] = r.size, foot = P(r, "foot"), b = P(r, "bore"), t = N(r, "foot_thick"), tower = N(r, "tower_wide"), z = b[2][2], pin = P(r, "pinch")[2];
  return { bits: [metal(cut(join(alongX(rect(w, t, 0.8, 0, t / 2), -l / 2, l / 2), alongX([[-tower / 2, 1], [tower / 2, 1], [tower / 2, h - 4], [tower / 2 - 4, h], [4 - tower / 2, h], [-tower / 2, h - 4]], -l / 2, l / 2)), ...drill(foot), bored(b[4].d!, l + 2, "x", [0, 0, z], 28), span([-l, -0.8, z], [l, 0.8, h + 1]), bored(7.2, 4, "y", [0, pin[1] - 1.5, pin[2]])), ALU),
    dull(cut(rod(3.5, 3.4, "y", [0, pin[1] - 1.75, pin[2]], 20), rod(1.75, 4, "y", [0, pin[1], pin[2]], 6)), BLACK)] };
};

// ---- ball bearings ----
/** The two rings, thicker in the middle where the balls run, and the thin shields between them. The balls can't be seen, so their steel is counted in the rings. */
const rings = (d: number, a: number, b: number, D: number, z0: number, z1: number) => { const e = Math.min(1, (z1 - z0) * 0.14), g = (b - a) * 0.12, cr = 1 / Math.cos(Math.PI / 32); return { inner: spin([[(d / 2) * cr, z0], [a / 2, z0], [a / 2, z0 + e], [a / 2 + g, z0 + e], [a / 2 + g, z1 - e], [a / 2, z1 - e], [a / 2, z1], [(d / 2) * cr, z1]], [0, 0, 0], "z", 32), outer: spin([[b / 2, z0], [D / 2 - 0.3, z0], [D / 2, z0 + 0.3], [D / 2, z1 - 0.3], [D / 2 - 0.3, z1], [b / 2, z1], [b / 2, z1 - e], [b / 2 - g, z1 - e], [b / 2 - g, z0 + e], [b / 2, z0 + e]], [0, 0, 0], "z", 32), shields: join(...[z0 + 0.25, z1 - 0.55].map((z) => tube(b / 2, a / 2 + 0.2, 0.3, "z", [0, 0, z + 0.15], 28))) }; };
export const bearing: Draw = (r) => {
  const [D, , H] = r.size, d = P(r, "bore")[4].d!, a = N(r, "inner_ring_outside"), b = N(r, "outer_ring_inside"), g = rings(d, a, b, D, 0, H), inner = (Math.PI / 4) * (a * a - d * d) * H * 1.2 * KG.steel;
  return { still: "outer", bits: [metal(g.outer), metal(g.shields, "#8f959b")], moves: [{ id: "inner", name: "Inner ring (comes with the bearing)", stuff: "steel", kg: inner, joint: { how: "turns", at: [0, 0, 0], axis: [0, 0, 1], rubs: N(r, "rubs_Nm") }, bits: [metal(g.inner)] }] };
};
/** The ring a shaft goes through in a housed bearing: it stands out on one side, with two small screws in it. Drawn along z from `z0` to `z1`, the screws near `zs`. */
const ringOf = (r: Row, d: number, z0: number, z1: number, zs: number, turn: [number, number, number] = [0, 0, 0], where: [number, number, number] = [0, 0, 0]): Extra => {
  const D = N(r, "ring_outside"), R = D / 2, screws = [0, 120].map((a) => put(join(bored(3, R, "y", [0, R / 2 + d / 2 - 0.2, 0], 12)), [0, 0, zs], [0, 0, a])), s = cut(tube(R, d / 2 / Math.cos(Math.PI / 28), z1 - z0, "z", [0, 0, (z0 + z1) / 2], 28), ...screws), grubs = join(...[0, 120].map((a) => put(cut(rod(1.45, R - d / 2 - 0.8, "y", [0, (R + d / 2 - 0.6) / 2, 0], 12), rod(0.8, 3, "y", [0, R, 0], 6)), [0, 0, zs], [0, 0, a]))), axis: [number, number, number] = turn[1] ? [1, 0, 0] : [0, 0, 1];
  return { id: "ring", name: "Inner ring (comes with the bearing)", stuff: "steel", kg: (Math.PI / 4) * (D * D - d * d) * (z1 - z0) * KG.steel, joint: { how: "turns", at: where, axis, rubs: N(r, "rubs_Nm") }, bits: [metal(put(s, where, turn)), dull(put(grubs, where, turn), BLACK)] };
};
export const pillow: Draw = (r) => {
  const foot = P(r, "foot"), b = P(r, "bore"), z = b[2][2], t = N(r, "foot_thick"), [, w, h] = r.size, R = h - z, D = N(r, "ring_outside"), deep = sides(foot[4].face)[0], far = N(r, "ring_past_middle_plain_side"), near = N(r, "ring_past_middle_screw_side");
  return { still: "housing", bits: [metal(cut(join(plate(rect(deep, w, 3), t), hull(rod(R, 9, "x", [0, 0, z], 40), span([-4.5, -R + 1, 0.5], [4.5, R - 1, t]))), ...drill(foot), bored(22, 9.2, "x", [0, 0, z], 36)), ZINC), metal(tube(11, D / 2 + 1.6, 7, "x", [0, 0, z], 36)), metal(tube(D / 2 + 1.6, D / 2 + 0.25, 1, "x", [0, 0, z], 32), "#8f959b")],
    moves: [ringOf(r, b[4].d!, -near, far, -near + 2, [0, 90, 0], [0, 0, z])] };
};
export const flangeBearing: Draw = (r) => {
  const f = P(r, "flange"), b = P(r, "bore"), [w, h, top] = r.size, t = N(r, "flange_thick"), deep = N(r, "housing_deep"), D = N(r, "ring_outside"), x = Math.abs(f[4].spots![0][0]), e = w / 2 - x;
  return { still: "housing", bits: [metal(cut(join(hull(bar(h, 0, t, 40), ...[-x, x].map((q) => rod(e, t, "z", [q, 0, t / 2], 24))), bar(h - 1.5, t - 0.5, deep, 40)), ...drill(f), bored(22, 30, "z", [0, 0, 0], 36)), ZINC), metal(tube(11, D / 2 + 1.6, 7, "z", [0, 0, 4.4], 36)), metal(tube(D / 2 + 1.6, D / 2 + 0.25, 1, "z", [0, 0, 4.4], 32), "#8f959b")], moves: [ringOf(r, b[4].d!, top - b[4].long!, top, top - 2)] };
};

// ---- lead screw, coupler, collar ----
export const leadNut: Draw = (r) => { const f = P(r, "flange"), [D, , H] = r.size, t = N(r, "flange_thick"), n = N(r, "neck_diameter"); return { stuff: "brass", bits: [metal(cut(join(bar(D, 0, t, 40), bar(n, t - 0.5, H, 28)), ...drill(f), bored(P(r, "thread")[4].d!, H + 2, "z", [0, 0, H / 2], 24)), BRASS)] }; };
export const coupler: Draw = (r) => {
  const [D, , H] = r.size, a = P(r, "small")[4], b = P(r, "big")[4], at2 = (k: string, d: number) => { const g = grub(r, k, 4, d / 2); return [g, { hole: put(g.hole, [0, 0, 0], [0, 0, 90]), screw: { ...g.screw, s: put(g.screw.s, [0, 0, 0], [0, 0, 90]) } }]; }, gs = [...at2("setscrews", a.d!), ...at2("setscrews-big", b.d!)];
  return { bits: [metal(cut(bar(D, 0, H, 40), bored(a.d!, a.long! + 1, "z", [0, 0, a.long! / 2 - 0.5]), bored(b.d!, b.long! + 1, "z", [0, 0, H - b.long! / 2 + 0.5]), ...[0, 1, 2, 3].map((i) => tube(D, D / 2 - 3.2, 0.6, "z", [0, 0, H / 2 - 3.3 + i * 2.2], 32)), ...gs.map((g) => g.hole)), ALU), ...gs.map((g) => g.screw)] };
};
export const collar: Draw = (r) => { const [D, , H] = r.size, b = P(r, "bore")[4], g = grub(r, "setscrew", 4, b.d! / 2); return { stuff: "steel", bits: [metal(cut(bar(D, 0, H, 40), bored(b.d!, H + 2, "z", [0, 0, H / 2], 28), g.hole), ZINC), g.screw] }; };

// ---- servos ----
/** A small servo with the one-sided arm out of its bag. The long side lies along x, most of it on the -x side of the shaft. */
export const servo = (o: { tint: string; gears: string; clear?: true }): Draw => (r) => {
  const ears = P(r, "ears"), h = P(r, "horn"), tip = h[2][2] + h[4].long!, root = h[2][2], w = N(r, "body_wide"), l = N(r, "body_long"), low = -N(r, "body_below_ears"), x = ears[2][0], top = root - 3.8, arm = N(r, "arm_long"), plug = r.ports.find((p) => p[1] === "plug")!, lead = wires(plug, ["#6b4423", "#b8352a", "#e08a2c"]), mid = P(r, "arm")[2][2];
  const slots = ears[4].spots!.map(([q]) => span([x + q + (q < 0 ? -9 : 0), -0.5, -1], [x + q + (q < 0 ? 0 : 9), 0.5, ears[4].deep! + 1]));
  return { still: "body", bits: [{ ...dull(cut(join(span([x - l / 2, -w / 2, low], [x + l / 2, w / 2, top], 0.8), cut(span([x - N(r, "across_ears") / 2, -w / 2, 0], [x + N(r, "across_ears") / 2, w / 2, ears[4].deep!]), ...drill(ears), ...slots), hull(bar(w - 0.2, top - 0.5, root, 28), rod(2.6, root - top + 0.5, "z", [-7.5, 0, (root + top - 0.5) / 2], 16))), lead.away), o.tint), ...(o.clear ? { shine: "clear" as const } : {}) }, ...lead.bits],
    moves: [{ id: "arm", name: "Arm (comes in the servo's bag)", stuff: "pom", kg: 0.0006, joint: { how: "turns", at: [0, 0, 0], axis: [0, 0, 1], lo: -N(r, "turns_each_way_deg"), hi: N(r, "turns_each_way_deg") },
      bits: [metal(bar(h[4].d!, root, tip), o.gears), dull(cut(hull(bar(7, mid - 0.7, mid + 0.9, 20), rod(2, 1.6, "z", [2 - arm, 0, mid + 0.1], 14)), ...[0, 3, 6].map((q) => bored(P(r, "arm")[4].d!, 4, "z", [P(r, "arm")[2][0] + q, 0, mid], 12)), rod(1, 4, "z", [0, 0, mid + 2.4], 12)), "#eceae2")] }],
    clear: [{ s: plate([[0, 0], ...Array.from({ length: 17 }, (_, i): V2 => { const a = Math.PI + ((i - 8) / 8) * ((N(r, "turns_each_way_deg") + 12) * Math.PI) / 180; return [(arm + 0.5) * Math.cos(a), (arm + 0.5) * Math.sin(a)]; })], 3, [], [0, 0, mid - 0.9]), for: "its arm's swing" }] };
};
