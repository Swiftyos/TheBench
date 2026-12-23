// What the others in this folder share.
import { euler, turned, type Vec } from "../../../sim/engine";
import { bit, part } from "../../shelf";
import { box, type Solid } from "../../solid";

export const G = 9.81, DARK = "#23221f", STEEL = "#b9bdc0", BONE = "#f2efe4", R = Math.round, r1 = (n: number) => R(n * 10) / 10;
export const N = (v: unknown) => Number(v);
/** The box a shape fits in, straight from its drawing. */
export const span = (s: Solid): [Vec, Vec] => {
  const both2 = (l: [Vec, Vec][]): [Vec, Vec] => [[0, 1, 2].map((i) => Math.min(...l.map((x) => x[0][i]))) as Vec, [0, 1, 2].map((i) => Math.max(...l.map((x) => x[1][i]))) as Vec], of = (p: Vec[]) => both2(p.map((x) => [x, x])), r = s.k === "rod" ? Math.max(s.r, s.r2 ?? 0) : 0;
  let [lo, hi]: [Vec, Vec] = s.k === "box" ? [s.size.map((n) => -n / 2) as Vec, s.size.map((n) => n / 2) as Vec] : s.k === "rod" ? [[-r, -r, -s.len / 2], [r, r, s.len / 2]] : s.k === "ball" ? [[0, 1, 2].map((i) => -s.r * (s.squash?.[i] ?? 1)) as Vec, [0, 1, 2].map((i) => s.r * (s.squash?.[i] ?? 1)) as Vec] : s.k === "plate" ? of(s.line.flatMap(([x, y]): Vec[] => [[x, y, 0], [x, y, s.t]])) : s.k === "spin" ? of(s.line.flatMap(([x, z]): Vec[] => [[-x, -x, z], [x, x, z]])) : s.k === "loft" ? of(s.rings.flat()) : s.k === "mesh" ? of(Array.from({ length: s.p.length / 3 }, (_, i): Vec => [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]])) : s.k === "cut" ? span(s.of[0]) : s.k === "both" ? s.of.map(span).reduce(([a, b], [c, d]) => [a.map((x, i) => Math.max(x, c[i])) as Vec, b.map((x, i) => Math.min(x, d[i])) as Vec]) : both2(s.of.map(span));
  if (s.turn) { const m = euler(s.turn); [lo, hi] = of([0, 1, 2, 3, 4, 5, 6, 7].map((c) => turned(m, [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]]))); } const at = s.at ?? [0, 0, 0]; return [lo.map((n, i) => n + at[i]) as Vec, hi.map((n, i) => n + at[i]) as Vec];
};
/** A board that cuts a supply off when the computer says so. No one board does it all: those for a 24 V pack need 4.5 V to work, so the 3.3 V side gets the low kind. */
export const cutter = (volts: number) => { const high = volts > 13; return part(`switchboard-mosfet${high ? "-32" : ""}`, `MOSFET switch board, ${high ? "4.5 to 32" : "1.8 to 16"} V, worked by the computer`, 0.001, 4.5, [bit(box(15.2, 15.2, 1.2), high ? "#8c1e1e" : "#1f4e8c"), bit(box(5, 6, 1.4, [0, 0, 1.3]), DARK)], { size: "15 × 15 mm" }); };
