// How the parts that hold things together are drawn: bolts, nuts, washers, screws, nails, inserts, braces, clips, hinges, hooks and eyes. Sizes and holes come from the table.
import { ball, both, cone, cut, join, plate, put, rect, rod, spin, strut, tube, type Solid, type V2 } from "../../machine/solid";
import type { Row, Spec } from "./facts";
import { alongX, alongY, area, at, bar, BLACK, bored, drill, dull, holed, hoop, metal, N, P, sides, span, STEEL, wood, ZINC, type Draw } from "./make";

const six = (flats: number, z0: number, z1: number): Solid => rod(flats / Math.sqrt(3), z1 - z0, "z", [0, 0, (z0 + z1) / 2], 6);
/** A bar whose last bit narrows: a bolt's end, a screw's point. */
const pointed = (d: number, z0: number, z1: number, tip: number, end: number, n = 20): Solid => { const s = Math.sign(z1 - z0), z = z1 - s * tip; return join(rod(d / 2, Math.abs(z - z0), "z", [0, 0, (z0 + z) / 2], n), s > 0 ? cone(d / 2, end, tip, "z", [0, 0, z + tip / 2], n) : cone(end, d / 2, tip, "z", [0, 0, z - tip / 2], n)); };

/** Nought is under the head and the thread runs up z. */
export const bolt: Draw = (r, { long: L }) => {
  const d = N(r, "across"), h = N(r, "head_high"), hex = !r.n?.hex_key, c = Math.min(d * 0.12, 1.2);
  return { stuff: "steel", bits: [metal(join(hex ? both(six(N(r, "across_flats"), -h, 0), cone(N(r, "across_flats") * 0.48, N(r, "across_flats") * 0.48 + h * 1.7, h, "z", [0, 0, -h / 2], 28)) : cut(rod(N(r, "head_diameter") / 2, h, "z", [0, 0, -h / 2], 28), six(N(r, "hex_key"), -h - 0.3, -0.4 * h)), pointed(d, -0.2, L, c, d / 2 - c)), hex ? ZINC : BLACK)], ports: [at(r, "thread", "shaft", [0, 0, 0], "z", { d, long: L })] };
};
/** Nought is the flat top of the head, level with the wood, and the point is up z. */
export const woodscrew: Draw = (r, { long: L }) => {
  const d = N(r, "across"), D = N(r, "head_most"), h = N(r, "head_high"), t = r.thread?.[L]?.[0] ?? L * 0.6, root = L - t, thin = d * 0.82, arm = D * 0.3, rim = Math.max(0.2, h - (D - d) / 2);
  return { stuff: "steel", bits: [metal(cut(join(bar(D, 0, rim + 0.02, 24), cone(D / 2, d / 2, h - rim, "z", [0, 0, (h + rim) / 2], 24), ...(root > h + 0.5 ? [bar(thin, h - 0.2, root + 0.2, 16)] : []), pointed(d, Math.max(root, h - 0.2), L, d, 0.15, 16)), ...[0, 90].map((a) => put(span([-arm, -0.35, -1], [arm, 0.35, h * 0.75]), [0, 0, 0], [0, 0, a]))), "#c9a44c")], ports: [at(r, "thread", "shaft", [0, 0, root], "z", { d, long: t })] };
};
export const nail: Draw = (r) => { const s = P(r, "shank")[4], d = s.d!, L = s.long!, t = N(r, "head_thick"); return { stuff: "steel", bits: [metal(join(rod(N(r, "head_across") / 2, t, "z", [0, 0, -t / 2], 24), pointed(d, -0.1, L, 1.5 * d, 0.1, 20)), STEEL)] }; };

export const nut: Draw = (r) => { const h = r.ports[0], z = r.size[2], w = N(r, "across_flats"); return { stuff: "steel", bits: [metal(cut(six(w, 0, z), bored(h[4].d!, z + 2, "z", [0, 0, z / 2])), ZINC)] }; };
/** Six sides below, a round collar above with a nylon ring in it. */
export const lockNut: Draw = (r) => {
  const h = P(r, "hole"), z = r.size[2], w = N(r, "across_flats"), d = h[4].d!, D = P(r, "face")[4].line as number, z1 = z * 0.76;
  return { stuff: "steel", bits: [metal(cut(join(six(w, 0, z1), bar(D, z1 - 0.2, z, 28)), bored(d, z + 2, "z", [0, 0, z / 2]), bored(D * 0.8, z, "z", [0, 0, z1 + 0.1 + z / 2])), ZINC), dull(tube(D * 0.4, d / 2 / Math.cos(Math.PI / 24), z - z1 - 0.35, "z", [0, 0, (z + z1) / 2 - 0.05], 24), "#2f62b5")] };
};
export const washer: Draw = (r) => { const [D, , t] = r.size, d = P(r, "hole")[4].d!; return { stuff: "steel", bits: [metal(tube(D / 2, d / 2 / Math.cos(Math.PI / 32), t, "z", [0, 0, t / 2], 32), ZINC)] }; };
export const squareWasher: Draw = (r) => { const [w, l, t] = r.size; return { stuff: "steel", bits: [metal(plate(rect(w, l, 1), t, [holed(P(r, "hole")[4].d!, 0, 0, 24)]), ZINC)] }; };
export const wingNut: Draw = (r) => {
  const t = P(r, "thread")[4], [span_, w, h] = r.size, z = t.deep!, wing = (s: number): V2[] => { const l: V2[] = [[s * t.d! * 0.6, 0.15 * h], [s * (span_ / 2 - 1), 0.5 * h], [s * span_ / 2, 0.72 * h], [s * (span_ / 2 - 0.04 * span_), h], [s * (span_ / 2 - 0.16 * span_), h], [s * t.d! * 0.8, z * 0.95]]; return s > 0 ? l : l.reverse(); };
  return { bits: [metal(cut(join(cone(w / 2, w * 0.42, z, "z", [0, 0, z / 2], 28), ...[-1, 1].map((s) => alongY(wing(s), -w * 0.12, w * 0.12))), bored(t.d!, z * 3, "z", [0, 0, z / 2])), ZINC)], clear: [{ s: rod((P(r, "fingers")[4].line as number) / 2, h + 15, "z", [0, 0, z / 2 + (h + 15) / 2]), for: "fingers to turn it" }] };
};
/** A disc with a thread through it and four prongs bent up out of its edge. */
export const teeNut: Draw = (r) => {
  const t = P(r, "thread")[4], b = P(r, "barrel"), [D, , H] = r.size, f = N(r, "flange_thick"), long = N(r, "prong_long"), R = D / 2 - 1;
  const prongs = [45, 135, 225, 315].map((a) => put(alongX([[-1.6, 0], [1.6, 0], [1.2, long * 0.5], [0, long]], R - 1, R), [0, 0, f - 0.1], [0, 0, a])), bites = [45, 135, 225, 315].map((a) => put(span([R, -1.9, -1], [R + 3, 1.9, f + 1]), [0, 0, 0], [0, 0, a]));
  return { stuff: "steel", bits: [metal(cut(join(cut(bar(D, 0, f, 36), ...bites), bar(b[4].d!, f - 0.2, H, 24), ...prongs), bored(t.d!, H + 2, "z", [0, 0, H / 2])), ZINC)] };
};
/** An insert with a coarse thread on its outside (for wood) or with ribs (for a print). */
export const insert = (ribs: number, c: string): Draw => (r) => {
  const o = P(r, "outside")[4], t = P(r, "thread")[4], R = o.d! / 2, L = o.long!, in_ = Math.min(0.55, R * 0.12), step = (L - 1) / ribs, line: V2[] = [[R - in_, 0], ...Array.from({ length: ribs }, (_, i): V2[] => [[R - in_, -(i * step + 0.3)], [R, -(i * step + step * 0.35)], [R, -(i * step + step * 0.65)], [R - in_, -(i * step + step - 0.05)]]).flat(), [R - in_, -L], [0, -L], [0, 0]];
  return { bits: [metal(cut(spin([...line].reverse(), [0, 0, 0], "z", 28), bored(t.d!, L + 2, "z", [0, 0, -L / 2])), c)] };
};
/** An insert for wood that's cast in zinc: a rim that sits level with the wood, a six-sided hole to turn it by, and a thread that stands well out from its body. Its body goes into the drilled hole and only the thread and the rim are wider. */
export const castInsert: Draw = (r) => {
  const o = P(r, "outside")[4], d = P(r, "thread")[4].d!, R = o.d! / 2, L = o.long!, c = N(r, "core") / 2, step = L / 4, turn = (i: number): V2[] => [[c, -(i * step - 1)], [R - 0.2, -(i * step - 0.2)], [R - 0.2, -(i * step + 0.2)], [c, -(i * step + 1)]], line: V2[] = [[0, 0], [R, 0], [R, -0.7], [c, -1.4], ...[1, 2, 3].flatMap(turn), [c, 0.5 - L], [c - 0.3, -L], [0, -L]];
  return { bits: [metal(cut(spin([...line].reverse(), [0, 0, 0], "z", 28), bored(d, L + 2, "z", [0, 0, -L / 2]), six(d, -N(r, "key_hole_deep"), 1)), ZINC)] };
};
export const couplingNut: Draw = (r) => { const a = P(r, "end-a")[4], z = r.size[2]; return { stuff: "steel", bits: [metal(cut(six(N(r, "across_flats"), 0, z), bored(a.d!, z + 2, "z", [0, 0, z / 2])), ZINC)] }; };
export const dowel: Draw = (r) => {
  const [d, , L] = r.size, c = N(r, "chamfer"), n = 16, line = Array.from({ length: n * 2 }, (_, i): V2 => { const a = (i * Math.PI) / n, q = i % 2 ? d / 2 - 0.35 : d / 2; return [q * Math.cos(a), q * Math.sin(a)]; });
  return { stuff: "beech", bits: [wood(join(plate(line, L - 2 * c, [], [0, 0, c]), cone(d / 2 - c * 0.6, d / 2 - 0.2, c, "z", [0, 0, c / 2], 20), cone(d / 2 - 0.2, d / 2 - c * 0.6, c, "z", [0, 0, L - c / 2], 20)))] };
};

// ---- braces and plates ----
export const angle = (ribbed = false): Draw => (r) => {
  const f = P(r, "foot"), u = P(r, "upright"), [l, w] = r.size, t = N(r, "thick"), rib = l * 0.3;
  return { stuff: "steel", bits: [metal(cut(join(plate(rect(l, w, 0, l / 2, 0), t), alongX(rect(w, l, 0, 0, l / 2), 0, t), ...(ribbed ? [-w * 0.2, w * 0.2].map((y) => alongY([[t - 0.1, t - 0.1], [t + rib, t - 0.1], [t - 0.1, t + rib]], y - 1.5, y + 1.5)) : [])), ...drill(f), ...drill(u)), ZINC)] };
};
export const flatPlate: Draw = (r) => { const f = P(r, "fixing"), t = N(r, "thick"), face = f[4].face!, line: V2[] = typeof face === "object" && "line" in face ? [...face.line] : rect(r.size[0], r.size[1], 1); return { stuff: "steel", bits: [metal(cut(plate(line, t), ...drill(f)), ZINC)] }; };
export const pClip: Draw = (r) => {
  const f = P(r, "fixing"), b = P(r, "bore"), [, w, h] = r.size, [x, , z] = b[2], R = h / 2;
  return { stuff: "nylon", bits: [dull(cut(join(alongY([[-4, 0], [x, 0], [x, f[4].deep!], [-4, f[4].deep!]], -w / 2, w / 2), rod(R, w, "y", [x, 0, z], 36)), bored(b[4].d!, w + 2, "y", [x, 0, z], 28), ...drill(f)), "#2a2c2f")] };
};
/** A strip this thick along a line, as one outline. */
const ribbon = (l: V2[], t: number): V2[] => { const side = (s: 1 | -1) => l.map((p, i): V2 => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], k = (s * t) / 2 / Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - k * (b[1] - a[1]), p[1] + k * (b[0] - a[0])]; }); return [...side(1), ...side(-1).reverse()]; };
/** A strip of spring steel. Its foot is the widest part and lies flat, with both ends rolled over and in to a waist. From there it goes round what it holds, in again, and out into two lips that let it in. */
export const springClip: Draw = (r) => {
  const b = P(r, "base"), g = P(r, "grip"), [W, w, H] = r.size, t = b[4].deep!, z = g[2][2], m = g[4].d! / 2 + 0.02 + t / 2, roll = (W - sides(b[4].face)[0]) / 2, q = 0.9, low = 2 * roll - t / 2 + q, waist: V2 = [Math.sqrt((m + q) ** 2 - (z - low) ** 2), low], a0 = Math.atan2(low - z, waist[0]), a1 = 1.16, neck: V2 = [(m + 1) * Math.cos(a1), z + (m + 1) * Math.sin(a1)], out = 2.52;
  const bend = ([x, y]: V2, q: number, from: number, to: number) => Array.from({ length: 11 }, (_, i): V2 => { const a = from + ((to - from) * i) / 10; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }), up = H - (t / 2) * Math.sin(out), end: V2 = [neck[0] + Math.cos(out), neck[1] + Math.sin(out)];
  // The middle of the strip on one side. Every bend starts the way the last one ended, so it has no corners.
  const line: V2[] = [[-0.1, t / 2], ...bend([W / 2 - roll, roll], roll - t / 2, -Math.PI / 2, Math.PI / 2), ...bend(waist, q, -Math.PI / 2, a0 - Math.PI), ...bend([0, z], m, a0, a1), ...bend(neck, 1, a1 + Math.PI, out), [end[0] - ((up - end[1]) * Math.sin(out)) / Math.cos(out), up]], half = ribbon(line, t), ccw = (l: V2[]) => (area(l) < 0 ? [...l].reverse() : l);
  return { stuff: "springsteel", bits: [metal(cut(join(...[half, half.map(([x, y]): V2 => [-x, y])].map((l) => alongY(ccw(l), -w / 2, w / 2))), ...drill(b)), STEEL)] };
};
export const hinge: Draw = (r) => {
  const [w, l, D] = r.size, t = N(r, "leaf_thick"), R = D / 2, k = l / 3, leaf = (s: 1 | -1, side: Spec, ys: [number, number][]) => cut(join(span([Math.min(s * (R + 0.2), (s * w) / 2), -l / 2, 0], [Math.max(s * (R + 0.2), (s * w) / 2), l / 2, t]), ...ys.flatMap(([a, b]) => [rod(R, b - a, "y", [0, (a + b) / 2, R], 20), span([Math.min(0, s * (R + 0.3)), a, 0], [Math.max(0, s * (R + 0.3)), b, t])])), ...drill(side));
  return { still: "left", bits: [metal(leaf(-1, P(r, "left"), [[-l / 2, -k / 2 - 0.1], [k / 2 + 0.1, l / 2]]), ZINC)], moves: [{ id: "right", name: "Other leaf (comes with the hinge)", stuff: "steel", kg: r.grams[0] * 0.45e-3, joint: { how: "turns", at: [0, 0, R], axis: [0, -1, 0], lo: -90, hi: 175 }, bits: [metal(leaf(1, P(r, "right"), [[-k / 2 + 0.1, k / 2 - 0.1]]), ZINC)] }] };
};
/** Two rails with rows of balls between them. The low one stands still, and the tall one, which closes over it, slides both ways from the middle. */
export const drawerSlide: Draw = (r) => {
  const [l, d, h] = r.size, hold = P(r, "fixed"), grip = P(r, "drawer"), t = hold[4].deep!, L = N(r, "still_rail_long"), low = N(r, "still_rail_high") / 2, back = N(r, "goes_back"), out = N(r, "travel") - back, [xa, xb] = hold[4].spots!.map((q) => q[0]), step = 32, more = Array.from({ length: Math.round((xb - xa) / step) - 1 }, (_, i) => bored(hold[4].d!, 4, "y", [xa + step * (i + 1), 0, 0]));
  const rail = (x: number, z: number, y0: number, y1: number, web: number): Solid => join(span([-x, web, -z], [x, web + t, z]), ...[-1, 1].map((s) => span([-x, y0, Math.min(s * z, s * (z - t))], [x, y1, Math.max(s * z, s * (z - t))])));
  // The big hole near the front of the tall half is there to get a screwdriver through.
  return { still: "fixed", bits: [metal(cut(rail(L / 2, low, 0, 6.6, 0), ...drill(hold), ...more), ZINC)], moves: [{ id: "moving", name: "Tall half (comes with the slide)", stuff: "steel", kg: r.grams[0] * 0.6e-3, joint: { how: "slides", at: [0, 5, 0], axis: [1, 0, 0], lo: -back, hi: out, rubs: 1 }, bits: [metal(cut(join(rail(l / 2, h / 2, 1.5, d, d - t), rod(3.2, 3, "y", [grip[2][0], d - 1.5, 0], 20)), ...drill(grip), bored(15, 6, "y", [l / 2 - 54, d, 0])), STEEL)] }], clear: [{ s: span([-back - l / 2, 0.2, -h / 2], [out + l / 2, d, h / 2]), for: "the slide's travel" }] };
};

// ---- hooks and eyes ----
/** A thread for wood going down into it from nought. */
const down = (d: number, long: number, up: number): Solid => pointed(d, up, -long, d * 1.2, 0.2, 16);
export const screwEye: Draw = (r) => { const e = P(r, "eye"), t = P(r, "thread")[4], w = N(r, "wire"); return { stuff: "steel", bits: [metal(join(hoop(e[4].d!, w, "y", e[2]), down(w, t.long!, 0.4)), ZINC)] }; };
export const cupHook: Draw = (r) => { const e = P(r, "hook"), t = P(r, "thread")[4], w = N(r, "wire"), [x, y, z] = e[2], R = (e[4].d! + w) / 2, tip = (170 * Math.PI) / 180; return { stuff: "steel", bits: [metal(join(cut(hoop(e[4].d!, w, "y", e[2]), alongY([[0, 0], [-14, 2.5], [-14, 16], [-3, 16]].map(([a, b]): V2 => [x + a, z + b]), -5, 5)), ball(w / 2, [x + R * Math.cos(tip), y, z + R * Math.sin(tip)]), down(w, t.long!, z - R)))] }; };
export const squareHook: Draw = (r) => { const h = P(r, "hook"), t = P(r, "thread")[4], w = N(r, "wire"), z = h[2][2], x = r.size[0] - w; return { stuff: "steel", bits: [metal(join(strut([0, 0, z], [x, 0, z], w / 2), down(w, t.long!, z)))] }; };
export const splitRing: Draw = (r) => { const w = N(r, "wire"), z = (r.size[2] - w) / 2; return { stuff: "steel", bits: [metal(join(hoop(N(r, "inside"), w, "z", [0, 0, -z]), hoop(N(r, "inside"), w, "z", [0, 0, z])))] }; };
/** The eye of a gate hook, on its own: a ring of wire with a thicker thread under it. */
const hookEye = (r: Row): Solid => { const h = N(r, "eye_high"), w = N(r, "eye_wire"), d = N(r, "eye_inside"), t = P(r, "thread")[4]; return join(hoop(d, w, "y", [0, 0, h]), bar(w, -1, h - d / 2 - w / 2 + 0.3, 16), down(t.d!, t.long!, 0.6)); };
export const gateEye: Draw = (r) => ({ stuff: "steel", bits: [metal(hookEye(r), ZINC)] });
/** A wire with a ring at one end, linked through its eye, and its other end bent over to drop into a second eye. It turns about the wire of its eye, which its own ring goes round. */
export const gateHook: Draw = (r) => {
  const w = N(r, "hook_wire"), z = N(r, "eye_high"), R = (N(r, "eye_inside") + N(r, "eye_wire")) / 2, c = P(r, "catch"), d = 2 * R - w, x = c[2][0], down = c[4].long! - c[2][1];
  // The hook's own weight is its wire's length in steel.
  return { still: "eye", bits: [metal(hookEye(r), ZINC)], moves: [{ id: "hook", name: "Hook (comes with its eye)", stuff: "steel", kg: Math.PI * (w / 2) ** 2 * (Math.PI * 2 * R + x - 2 * R + down) * 7.85e-6, joint: { how: "turns", at: [R, 0, z], axis: [0, 0, 1], lo: -10, hi: 100, rubs: 0.001 }, bits: [metal(join(hoop(d, w, "z", [R, 0, z]), rod(w / 2, x - 2 * R, "x", [R + x / 2, 0, z], 16), ball(w / 2, [x, 0, z]), rod(w / 2, down, "y", [x, -down / 2, z], 16)), ZINC)] }], clear: [{ s: plate([[R, 0], ...Array.from({ length: 12 }, (_, i): V2 => { const a = ((-20 + 12 * i) * Math.PI) / 180, l = Math.hypot(x - R, down) + w; return [R + l * Math.cos(a), l * Math.sin(a)]; })], w, [], [0, 0, z - w / 2]), for: "the hook's swing" }] };
};
export const binderClip: Draw = (r) => {
  const [w, whole, h] = r.size, t = 0.4, deep = Math.min(whole * 0.38, h * 1.35), wire = N(r, "wire"), gap = 0.2, arm = (s: 1 | -1) => { const z0 = s * (gap + t + wire / 2), z1 = s * (h / 2 - wire / 2), a = w * 0.3, b = w * 0.14; return join(strut([-a, 1, z0], [-b, whole - wire, z1], wire / 2), strut([a, 1, z0], [b, whole - wire, z1], wire / 2), strut([-b, whole - wire, z1], [b, whole - wire, z1], wire / 2), strut([-a, 1, z0], [-w * 0.46, 1, z0], wire / 2), strut([a, 1, z0], [w * 0.46, 1, z0], wire / 2)); };
  const shell: V2[] = [[0, gap], [deep - t, h / 2 - wire - t], [deep - t, -(h / 2 - wire - t)], [0, -gap], [0, -gap - t], [deep, -(h / 2 - wire)], [deep, h / 2 - wire], [0, gap + t]];
  return { stuff: "springsteel", bits: [dull(alongX(area(shell) < 0 ? shell.reverse() : shell, -w / 2, w / 2), "#17181a"), metal(join(arm(1), arm(-1)))] };
};
