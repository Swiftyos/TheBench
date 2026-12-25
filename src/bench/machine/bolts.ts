// Where a drawn bolt has its head, its stem and its nut, and how to draw it shorter or the other way up.
import type { spotOf } from "../lab/stack/shapes";
import { add, cross, dot, euler, len, mul, sub, times, turned, type Vec } from "../sim/engine";
import { eulerOf } from "./limbs";
import type { Solid } from "./solid";

type Spot = ReturnType<typeof spotOf>;
type Rod = Solid & { k: "rod" };
/** How far out something reaches, and how tall it is. */
type Lump = { r: number; tall: number };
type Drawn = { stem: Rod /** The end under its head. */; from: Vec /** From there to its nut, 1 long. */; way: Vec /** Between its head and whatever's first on the nut's side: what it holds together. */; grip: number; head: Lump; nut: Lump; loose: Solid[] };
export type Bolt = Omit<Drawn, "stem" | "loose">;

/** The bolt that these pieces make up, if they do. `d` is how thick it is. */
function drawn(of: Solid[], d: number): Drawn | undefined {
  const rods = of.filter((x): x is Rod => x.k === "rod"),
    stem = rods.filter((x) => Math.abs(x.r * 2 - d) < 0.6).sort((p, q) => q.len - p.len)[0];
  if (!stem || stem.len < d * 2) return;
  const mid = stem.at ?? [0, 0, 0],
    line = turned(euler(stem.turn ?? [0, 0, 0]), [0, 0, 1]),
    up = (x: Solid) => {
      const v = sub(x.at ?? [0, 0, 0], mid);
      return len(cross(v, line)) < 0.1 ? dot(v, line) : undefined;
    },
    on = rods.flatMap((x) => {
      const at = up(x);
      return x !== stem && x.r > stem.r && at !== undefined ? [{ x, at, half: x.len / 2 }] : [];
    }),
    // The nut is the six-sided piece the stem goes right through.
    nut = on.find((q) => q.x.n === 6 && Math.abs(q.at) + q.half < stem.len / 2 + 0.6);
  if (!nut) return;
  const s = nut.at < 0 ? -1 : 1,
    far = (stem.len / 2) * -s,
    stack = on.filter((q) => q === nut || (q.x.len < 5 && Math.abs(q.at - nut.at) < nut.half + q.half + 1 && Math.abs(q.at) + q.half < stem.len / 2 + 0.6)),
    top = on.filter((q) => !stack.includes(q) && Math.abs(q.at - far) < q.half + 2),
    // A round head is a turned shape, not a bar.
    dome = of.filter((x): x is Solid & { k: "spin" } => x.k === "spin" && Math.abs((up(x) ?? 1e9) - far) < 2),
    inner = Math.min(...stack.map((q) => q.at * s - q.half)),
    outer = Math.max(...stack.map((q) => q.at * s + q.half), stem.len / 2);
  return {
    stem,
    from: add(mid, mul(line, far)),
    way: mul(line, s),
    grip: inner + stem.len / 2,
    head: { r: Math.max(stem.r, ...top.map((q) => q.x.r), ...dome.flatMap((x) => x.line.map((p) => p[0]))), tall: Math.max(0, ...top.map((q) => -(q.at * s - q.half) - stem.len / 2), ...dome.flatMap((x) => x.line.map((p) => Math.abs(p[1])))) },
    nut: { r: Math.max(...stack.map((q) => q.x.r)), tall: outer - inner },
    loose: stack.map((q) => q.x),
  };
}
/** Every bolt in a drawing, wherever it's been put. */
export function boltsIn(s: Solid, d: number, spot: Spot): Bolt[] {
  if (!("of" in s)) return [];
  const here: Spot = { R: s.turn ? times(spot.R, euler(s.turn)) : spot.R, t: s.at ? add(spot.t, turned(spot.R, s.at)) : spot.t },
    b = s.k === "join" ? drawn(s.of, d) : undefined;
  return b ? [{ from: add(here.t, turned(here.R, b.from)), way: turned(here.R, b.way), grip: b.grip, head: b.head, nut: b.nut }] : s.of.flatMap((x) => boltsIn(x, d, here));
}
/** The same bolts `by` mm shorter, with the nut that much further up. `over` turns them round as well, so the head is where the nut would have been. */
export function shorter(s: Solid, d: number, by: number, over = false): Solid {
  if (!("of" in s)) return s;
  const b = s.k === "join" ? drawn(s.of, d) : undefined;
  if (!b) return { ...s, of: s.of.map((x) => shorter(x, d, by, over)) } as Solid;
  if (b.stem.len < by + d) return s;
  const up = mul(b.way, -by),
    of = s.of.map((x): Solid => (x === b.stem ? { ...b.stem, len: b.stem.len - by, at: add(x.at ?? [0, 0, 0], mul(up, 0.5)) } : b.loose.includes(x) ? { ...x, at: add(x.at ?? [0, 0, 0], up) } : x));
  if (!over) return { ...s, of } as Solid;
  // Half a turn round the middle of what it holds together.
  const mid = add(b.from, mul(b.way, (b.grip - by) / 2)),
    side = Math.abs(b.way[0]) < 0.9 ? cross(b.way, [1, 0, 0]) : cross(b.way, [0, 1, 0]),
    u = mul(side, 1 / len(side)),
    R = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => 2 * u[i] * u[j] - (i === j ? 1 : 0))) as Spot["R"];
  return { ...s, of: [{ k: "join", of, at: sub(mid, turned(R, mid)), turn: eulerOf(R) }] } as Solid;
}
/** The same bolts with their heads and stems `by` mm further in, and the nut where it was. */
export function deeper(s: Solid, d: number, by: number): Solid {
  if (!("of" in s)) return s;
  const b = s.k === "join" ? drawn(s.of, d) : undefined;
  if (!b) return { ...s, of: s.of.map((x) => deeper(x, d, by)) } as Solid;
  const down = mul(b.way, by);
  return { ...s, of: s.of.map((x): Solid => (b.loose.includes(x) ? x : ({ ...x, at: add(x.at ?? [0, 0, 0], down) } as Solid))) } as Solid;
}
