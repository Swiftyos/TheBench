// A piece that touches nothing is brought up to what it should touch: how far, and which way. What stands on it goes along.
import { glueFor, slack, webOf } from "../../lab/any/hold";
import { type Body, gap } from "../../lab/clash";
import type { Built } from "../../machine/model";
import { add, mul, type Vec } from "../../sim/engine";

/** Each copy of each piece that moves, by the piece's number: back or forward, left or right, up or down, in mm. */
export type Moves = Record<string, Vec[]>;
/** `far` is the longest of the moves, `way` how somebody would say it, and `glue` what those two materials are stuck together with. */
export type Nudge = { moves: Moves; far: number; way: string; glue: string };

const len = (v: Vec) => Math.hypot(v[0], v[1], v[2]),
  tenth = (v: number) => Math.round(v * 10) / 10,
  WAYS: Vec[] = [
    [0, 0, -1],
    [0, 0, 1],
    [0, -1, 0],
    [0, 1, 0],
    [-1, 0, 0],
    [1, 0, 0],
  ];
/** Left as you face it is the design's own minus y, and the front is plus x. */
const says = (l: Vec[]): string => {
  const far = tenth(Math.max(...l.map(len))),
    one = l.every((v) => len([v[0] - l[0][0], v[1] - l[0][1], v[2] - l[0][2]]) < 0.2) ? l[0] : undefined,
    names = one ? ([one[0] > 0 ? "forward" : "back", one[1] > 0 ? "to the right" : "to the left", one[2] > 0 ? "up" : "down"] as const).filter((_, k) => Math.abs(one[k]) > 0.05) : [];
  return `${far} mm${names.length === 1 ? ` ${names[0]}` : ", to where it touches"}`;
};
/** The shortest straight way for some parts to meet others: along one of the six ways, or towards the middle of what's nearest. */
function reach(bodies: (Body | null | undefined)[], g: number[], on: number[], most: number): { by: Vec; l: number; to: number } | undefined {
  const main = g.reduce((p, q) => ((bodies[q]?.r ?? 0) > (bodies[p]?.r ?? 0) ? q : p)),
    near = [...on].sort((p, q) => gap(bodies[p]!, bodies[main]!, most * 4) - gap(bodies[q]!, bodies[main]!, most * 4)).slice(0, 6);
  let best: { by: Vec; l: number; to: number } | undefined;
  const towards = near.slice(0, 1).flatMap((n) => {
    const d = add(bodies[n]!.mid, mul(bodies[main]!.mid, -1));
    return [d, [d[0], d[1], 0] as Vec].filter((v) => len(v) > 1).map((v) => mul(v, 1 / len(v)));
  });
  for (const u of [...WAYS, ...towards])
    for (const i of g)
      for (const j of near) {
        // Never further than it's certain to be clear, so it stops where it first touches.
        const cap = Math.min(most, best ? best.l * 0.95 - 0.3 : most);
        let gone = 0;
        for (let step = 0; step < 30 && gone <= cap; step++) {
          const by = mul(u, gone),
            v = gap({ ...bodies[i]!, t: add(bodies[i]!.t, by), mid: add(bodies[i]!.mid, by) }, bodies[j]!, cap - gone + 0.3);
          if (v < 0.05) {
            best = { by, l: gone, to: j };
            break;
          }
          if (v > cap - gone + 0.29) break;
          gone += v;
        }
      }
  return best;
}
/** How to bring every copy of this piece that touches nothing up to the rest. Nothing if it's too far off to be a slip. */
export function nudge(b: Built, piece: string, copies: (piece: string) => number): Nudge | undefined {
  const { items } = b.m,
    { bodies, pins } = webOf(b),
    loose = slack(b).filter((s) => s.why === "floats"),
    mine = loose.filter((s) => s.parts.some((i) => items[i].piece === piece)),
    adrift = new Set(loose.flatMap((s) => s.parts)),
    whole = Math.max(...[0, 1, 2].map((k) => b.hi[k] - b.lo[k])),
    /* A drawing that's out by this much is brought up without asking, too. */ most = Math.max(25, Math.min(60, whole * 0.04)),
    moves: Moves = {},
    all: Vec[] = [];
  let glue = "epoxy";
  const rest = items.flatMap((_, i) => (bodies[i] && !pins.has(i) && !adrift.has(i) ? [i] : []));
  for (const s of mine) {
    const others = items.flatMap((_, i) => (bodies[i] && !pins.has(i) && !s.parts.includes(i) ? [i] : [])),
      to = reach(bodies, s.parts, rest.length ? rest : others, most) ?? reach(bodies, s.parts, others, most);
    if (!to) return undefined;
    all.push(to.by);
    glue = glueFor(items[s.parts.reduce((p, q) => (b.bulk[q].kg > b.bulk[p].kg ? q : p))].mat, items[to.to].mat);
    for (const i of s.parts) {
      const id = items[i].piece;
      if (!id) continue;
      const list = items.flatMap((x, n) => (x.piece === id ? [n] : [])),
        n = Math.max(1, copies(id)),
        k = Math.floor(list.indexOf(i) / Math.max(1, list.length / n));
      moves[id] ??= Array.from({ length: n }, () => [0, 0, 0] as Vec);
      if (moves[id][k]) moves[id][k] = to.by.map(tenth) as Vec;
    }
  }
  return all.length ? { moves, far: Math.max(...all.map(len)), way: says(all), glue } : undefined;
}
