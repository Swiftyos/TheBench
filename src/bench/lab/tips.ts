// How much of the engine's buckling figure counts for a frame. The check uses this, and so does whatever picks a frame's sizes, so the two can't disagree.
import type { Frame } from "../sim/engine";

/** The engine's buckling sum leaves something out where bars meet at an angle: all of them can roll over sideways together, sooner than it says. Four flat frames were worked out again as solid plates. One gave way at 1.31 times its load where the sum said 2.00. So this much of the sum's figure is all that counts, until the engine has it right. It's the worst that was measured, and there may be worse. */
export const TIPS = 0.65;
/** How hard a bar is to bend, N·m²: its easiest way, then its hardest. */
function bends(m: Frame["members"][number]): [number, number] {
  const flat = (b: number, h: number) => (m.e * b * h ** 3) / 12;
  const [b, h, t] = m.size;
  if (m.kind === "tube") {
    const one = (m.e * Math.PI * (b ** 4 - Math.max(0, b - 2 * h) ** 4)) / 64;
    return [one, one];
  }
  const [bi, hi] = m.kind === "bar" ? [0, 0] : [Math.max(0, b - 2 * t), Math.max(0, h - 2 * t)];
  const both = [flat(b, h) - flat(bi, hi), flat(h, b) - flat(hi, bi)];
  return [Math.min(...both), Math.max(...both)];
}
/** Whether any two bars meet more than 5 degrees off a straight line, at a joint that can tip. What the engine leaves out is the bend in each bar, times how far its end twists, times how far it turns the other way. So it's nothing at a joint that's held against turning every way. It's nothing either where all the bars lie in one plane, to within 1 degree, and the joint can only turn in that plane: no bar there can twist.
 * A slice of a submarine's tube is a ring held like that. The engine says it folds at 2.75 times its load, and a sum by hand says 2.73, so there's nothing to take off. The tube itself stands more: water follows the wall as it bends, and by the ring formula it then folds at 3.34.
 * A bar less than a thousandth as hard to bend as the stoutest one there can't bring any bend round the corner, so it doesn't count. The wire that holds up a wind turbine's pole is one: 0.13 N·m² against 22,600. */
export const angled = (f: Frame): boolean =>
  f.nodes.some((n, i) => {
    const free = [0, 1, 2].filter((k) => !(((n.held ?? 0) >> (k + 3)) & 1));
    if (!free.length) return false;
    const here = f.members.filter((m) => m.a === i || m.b === i),
      stout = Math.max(...here.map((m) => bends(m)[0])) / 1000;
    const out = here
        .filter((m) => bends(m)[1] >= stout)
        .map((m) => {
          const to = f.nodes[m.a === i ? m.b : m.a].at,
            d = to.map((x, k) => x - n.at[k]),
            l = Math.hypot(...d);
          return d.map((x) => x / l);
        }),
      near = Math.cos((5 * Math.PI) / 180);
    if (free.length === 1 && out.every((d) => Math.abs(d[free[0]]) <= Math.sin(Math.PI / 180))) return false;
    return out.some((p, j) => out.slice(j + 1).some((q) => Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) < near));
  });
/** How many times its load a frame counts as standing before it buckles, from the engine's figure. */
export const stands = (f: Frame, buckle: number): number => buckle * (angled(f) ? TIPS : 1);
