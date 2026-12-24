// Taking hold of whatever moves. Which joint a part hangs on, how far it goes, and what else goes with it: gears, belts, linkages.
// Nothing here works out forces. It only says where each joint is.
import { ledTo } from "../things/hands";
import { add, dot, euler, flip, sub, times, turned, unit, cross, unturned, type Mat, type Vec } from "../sim/engine";
import type { Machine } from "./model";

/** Radians or metres for each degree or millimetre. */
const si = (m: Machine, i: number) => (m.links[i].joint === "hinge" ? Math.PI / 180 : 1e-3);
const moves = (m: Machine, i: number) => {
  const l = m.links[i];
  return (l.joint === "hinge" || l.joint === "slide") && !l.loose;
};
/** How far a joint goes: radians or metres. */
export const span = (m: Machine, i: number): [number, number] => m.links[i].span ?? [m.links[i].lo, m.links[i].hi];
/** What works a joint that something else moves. Itself, when nothing does. */
function driver(m: Machine, i: number): number {
  for (const seen = new Set<number>(); !seen.has(i); ) {
    seen.add(i);
    const led = m.leads?.find((x) => x.link === i),
      follows = Object.keys(m.links[i].follows ?? {})[0],
      up = led ? led.by : follows === undefined ? -1 : m.links.findIndex((l) => l.name === follows);
    if (up < 0) break;
    i = up;
  }
  return i;
}
/** The joint you work by taking hold of a part on this link. Nothing, when the part can't move. */
export function jointOf(m: Machine, link: number): number | undefined {
  for (let i = link, n = 0; i >= 0 && n < 64; i = m.links[i].parent, n++)
    if (moves(m, i)) {
      const j = driver(m, i),
        [lo, hi] = span(m, j);
      if (hi - lo > 2e-3) return j;
    }
  return undefined;
}
/** Every joint somebody can work, for a list of sliders. Each is named after the biggest part on it, so never after a screw. `size` says how big a part is. */
export function joints(m: Machine, size: (item: number) => number): { joint: number; name: string }[] {
  const found = new Map<number, { name: string; size: number; own: boolean }>();
  m.items.forEach((it, i) => {
    const j = jointOf(m, it.link);
    if (j === undefined) return;
    const had = found.get(j),
      next = { name: it.name, size: size(i), own: it.link === j };
    if (!had || (next.own && !had.own) || (next.own === had.own && next.size > had.size)) found.set(j, next);
  });
  const count = new Map<string, number>();
  return [...found]
    .sort((a, b) => a[0] - b[0])
    .map(([joint, { name }]) => {
      const n = (count.get(name) ?? 0) + 1;
      count.set(name, n);
      return { joint, name: n > 1 ? `${name} (${n})` : name };
    });
}
/** Every joint's place once one of them is put at `to`: geared, belted and linked ones go with it. */
export function moved(m: Machine, from: readonly number[], joint: number, to: number): number[] {
  const q = [...from],
    done = new Set([joint]),
    queue = [joint];
  q[joint] = to;
  const set = (i: number, v: number) => {
    if (done.has(i)) return;
    q[i] = v;
    done.add(i);
    queue.push(i);
  };
  while (queue.length) {
    const a = queue.shift()!,
      by = q[a] - from[a];
    for (const x of m.leads ?? []) if (x.by === a) set(x.link, ledTo(x.table ? { id: "", table: x.table } : { id: "", ratio: x.ratio ?? 1 }, q[a] / si(m, a)) * si(m, x.link));
    for (const t of m.trains ?? []) {
      const mine = t.of.find(([l]) => l === a),
        other = t.of.find(([l]) => l !== a && !done.has(l));
      if (mine && other && other[1]) set(other[0], from[other[0]] - (mine[1] * by) / other[1]);
    }
    m.links.forEach((l, i) => {
      const share = l.follows?.[m.links[a].name];
      if (share !== undefined) set(i, from[i] + share * by);
    });
  }
  return q;
}
/** Where each joint is, from where each link stands. Millimetres. */
export function placesOf(m: Machine, pose: readonly { at: Vec; turn: Mat }[]): number[] {
  return m.links.map((l, i) => {
    if (l.parent < 0 || !moves(m, i)) return l.q;
    const up = pose[l.parent],
      base = times(up.turn, euler(l.turn));
    if (l.joint === "slide") return dot(unturned(base, sub(sub(pose[i].at, up.at), turned(up.turn, l.at))), l.axis) / dot(l.axis, l.axis) / 1000;
    const R = times(flip(base), pose[i].turn),
      u = unit(l.axis),
      a = unit(Math.abs(u[2]) < 0.9 ? cross(u, [0, 0, 1]) : cross(u, [1, 0, 0])),
      t = turned(R, a),
      q = Math.atan2(dot(cross(a, t), u), dot(a, t)),
      [lo, hi] = span(m, i);
    // A turn and a whole turn more look the same. Take the one that's inside its stops.
    return [q, q + 2 * Math.PI, q - 2 * Math.PI].find((v) => v >= lo - 0.02 && v <= hi + 0.02) ?? q;
  });
}
/** A spot on one link, in that link's own millimetres, once the links stand like this. */
export const spotOn = (pose: readonly { at: Vec; turn: Mat }[], link: number, local: Vec): Vec => add(pose[link].at, turned(pose[link].turn, local));
/** Where a joint goes when the spot held is dragged `by` pixels. `seen` says where on the screen the spot is with the joint at a given place. */
export function dragged(m: Machine, joint: number, q: number, by: [number, number], seen: (q: number) => [number, number]): number {
  const turns = m.links[joint].joint === "hinge",
    [lo, hi] = span(m, joint),
    e = turns ? 0.01 : 0.001,
    a = seen(q),
    b = seen(q + e);
  let x = (b[0] - a[0]) / e,
    y = (b[1] - a[1]) / e;
  const long = Math.hypot(x, y),
    /* Seen end on, a spot hardly moves on screen, so a small drag mustn't fling it. */ least = turns ? 60 : 600;
  if (long < 1e-6) {
    x = least;
    y = 0;
  } else if (long < least) {
    x *= least / long;
    y *= least / long;
  }
  const most = turns ? 0.4 : Math.min(0.05, (hi - lo) / 3),
    step = Math.max(-most, Math.min(most, (by[0] * x + by[1] * y) / (x * x + y * y)));
  return Math.max(lo, Math.min(hi, q + step));
}
