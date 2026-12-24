// How the odds and ends are drawn: balls, weights, cord, cloth, paper, a pen, a push button. Sizes come from the table.
import { ball, both, cone, cut, join, plate, rect, rod, spin, strut, type Solid, type V2 } from "../../machine/solid";
import { at, bar, bored, cloth, dull, IRON, metal, N, P, rubber, span, wood, type Draw } from "./make";
import type { Vec } from "../../sim/engine";

/** Points spread evenly over a ball. */
const spread = (n: number, r: number): Vec[] => Array.from({ length: n }, (_, i) => { const z = 1 - (2 * i + 1) / n, a = i * 2.399963, q = Math.sqrt(1 - z * z); return [r * q * Math.cos(a), r * q * Math.sin(a), r * z]; });
export const hollowBall: Draw = (r) => { const R = r.size[0] / 2; return { bits: [dull(cut(ball(R), ball(R - N(r, "wall"))), "#f4f1e8")] }; };
export const foamBall = (c: string, dimples = 0): Draw => (r) => { const R = r.size[0] / 2; return { bits: [rubber(dimples ? cut(ball(R), ...spread(dimples, R + 2.2).map((p) => ball(2.7, p))) : ball(R), c)] }; };
/** Felt over rubber, with the pale seam that runs right round it. */
export const feltBall: Draw = (r) => {
  const R = r.size[0] / 2, a = 0.75, b = 0.25, c = 2 * Math.sqrt(a * b), seam = Array.from({ length: 41 }, (_, i): Vec => { const t = (i * Math.PI) / 20, k = R - 0.55; return [k * (a * Math.cos(t) + b * Math.cos(3 * t)), k * (a * Math.sin(t) - b * Math.sin(3 * t)), k * c * Math.sin(2 * t)]; });
  return { bits: [cloth(cut(ball(R), ball(R - N(r, "wall"))), "#cfe04a"), cloth(join(...seam.slice(1).map((p, i) => strut(seam[i], p, 0.75))), "#f0efe6")] };
};
/** A cast plate: a boss round the hole, a rim, and thinner in between, by just enough to weigh what it does. */
export const weightPlate: Draw = (r) => {
  const [D, , L] = r.size, d = P(r, "hole")[4].d!, R = D / 2, hub = d / 2 + Math.max(7, D * 0.055), rim = R - Math.max(5, D * 0.05), t = ((1 - N(r, "solid_share")) * (R * R - (d * d) / 4) * L) / (2 * (rim * rim - hub * hub)), s = 1.5, i = d / 2 / Math.cos(Math.PI / 48);
  return { bits: [metal(spin([[i, 0], [hub - s, 0], [hub + s, t], [rim - s, t], [rim + s, 0], [R - 0.8, 0], [R, 0.8], [R, L - 0.8], [R - 0.8, L], [rim + s, L], [rim - s, L - t], [hub + s, L - t], [hub - s, L], [i, L]], [0, 0, 0], "z", 48), IRON)] };
};
export const cord = (c = "#e7e2d4"): Draw => (r, { long: L }) => { const d = r.size[1], pull = N(r, "safe_pull_N"), may = { along: pull, across: pull }; return { bits: [cloth(rod(d / 2, L, "x", [L / 2, 0, 0], 12), c)], ports: [at(r, "end-a", "eye", [0, 0, 0], "-x", { d, may }), at(r, "end-b", "eye", [L, 0, 0], "x", { d, may })] }; };
/** Something flat, cut to size: cloth, leather. */
export const sheet = (c: string): Draw => (r, { long: L, wide: W }) => { const t = r.size[2]; return { bits: [cloth(plate(rect(L, W, 0, L / 2, 0), t), c)], ports: [at(r, "face", "face", [L / 2, 0, t], "z", { line: [L, W] }), at(r, "back", "face", [L / 2, 0, 0], "-z", { line: [L, W] })] }; };
export const paper: Draw = (r) => ({ bits: [dull(plate(rect(r.size[0], r.size[1]), r.size[2]), "#fbfaf6")] });
export const board: Draw = (r) => ({ stuff: "mdf", bits: [wood(plate(rect(r.size[0], r.size[1], 3), r.size[2]), "#c79f6d")] });

/** Point down at nought, its cap on its other end. */
export const pen: Draw = (r) => {
  const g = P(r, "grip"), b = P(r, "barrel"), L = r.size[2], line = N(r, "line_width"), z = g[2][2], top = z + g[4].long!, B = b[2][2] - 1, end = b[2][2] + b[4].long! + 1;
  return { bits: [dull(rod(line / 2, 2, "z", [0, 0, 1], 10)), metal(cone(0.4, 0.55, 2.6, "z", [0, 0, 2.6], 12)), dull(join(cone(1, 1.6, 4, "z", [0, 0, 5.5], 20), cone(1.6, g[4].d! / 2, z - 7.4, "z", [0, 0, (7.4 + z) / 2], 28), bar(g[4].d!, z - 0.1, top + 1, 28))), dull(join(cone(g[4].d! / 2, b[4].d! / 2, B - top, "z", [0, 0, (top + B) / 2], 28), bar(b[4].d!, B - 0.1, end, 28)), "#cdb78d"), dull(join(bar(b[4].d! - 0.6, end - 0.1, L - 1.5, 28), cone(b[4].d! / 2 - 0.3, b[4].d! / 2 - 1.2, 1.5, "z", [0, 0, L - 0.75], 28), span([b[4].d! / 2 - 0.4, -1.2, end + 2], [b[4].d! / 2, 1.2, L - 3])))] };
};
/** A flat round knob with a slot for a coin, and a short thread. */
export const knobScrew: Draw = (r) => {
  const t = P(r, "thread")[4], root = -N(r, "plate_thick"), [D, , H] = r.size, low = t.long! - H, n = 36, edge = Array.from({ length: n * 2 }, (_, i): V2 => { const a = (i * Math.PI) / n, q = i % 2 ? D / 2 - 0.45 : D / 2; return [q * Math.cos(a), q * Math.sin(a)]; });
  return { bits: [metal(join(cut(plate(edge, root - low, [], [0, 0, low]), span([-D / 2 + 3, -0.9, low - 1], [D / 2 - 3, 0.9, low + 1.4])), bar(t.d!, root - 0.1, t.long!, 24)), "#24272b")] };
};
/** A round button in a rim, a ring nut that holds it behind the panel, and two tabs. Its thread is cut flat on two sides. */
export const pushButton: Draw = (r) => {
  const s = P(r, "panel")[4], b = P(r, "button"), tabs = P(r, "tabs"), [D] = r.size, rim = b[2][2] - N(r, "button_stands_out"), w = N(r, "tab_wide"), body = tabs[2][2], low = r.size[2] < 1 ? body : b[2][2] - r.size[2], y = -s.long!, flat = N(r, "thread_narrow") / 2;
  return { bits: [dull(cut(join(cone(D / 2, D / 2 - 0.9, rim, "z", [0, 0, rim / 2], 36), both(bar(s.d!, body, 0.1, 40), span([-D, -flat, body - 1], [D, flat, 1]))), bored((b[4].line as number) + 0.8, 6, "z", [0, 0, rim]))), dull(cut(bar(D, y - 3.2, y - 0.2, 12), bar(s.d! - 0.4, y - 4, y, 32)), "#2a2c30"), dull(join(bar(b[4].line as number, rim - 3.1, b[2][2] - 0.6, 32), cone((b[4].line as number) / 2, (b[4].line as number) / 2 - 0.6, 0.6, "z", [0, 0, b[2][2] - 0.3], 32)), "#c93a2b"), metal(join(...[-3, 3].map((x) => cut(span([x - 0.4, -w / 2, low], [x + 0.4, w / 2, body + 0.5]), rod(0.6, 4, "x", [x, 0, low + 2.5], 12)))))] };
};
/** A rubber dome with a sticky flat top. */
export const rubberFoot: Draw = (r) => { const R = r.size[0] / 2, H = r.size[2], f = P(r, "foot")[4].r!; return { stuff: "rubber", bits: [rubber(spin([[0, 0], [0, -H], [f, -H], [f + (R - f) * 0.55, -H * 0.82], [R * 0.97, -H * 0.42], [R, -0.6], [R, 0]], [0, 0, 0], "z", 28), "#2b2d30")] }; };
