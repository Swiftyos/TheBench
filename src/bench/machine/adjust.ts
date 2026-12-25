// Changes to how a design is put together, made after it was worked out so that a fault goes away: how firmly a motor holds, how far a joint goes, a part moved out of the way, room cut where two parts swing past each other, a change to the wiring. They're kept with the design and made again every time it's built. Whatever somebody has to do or buy for them goes into the steps and on the shopping list, or it isn't made at all.
import type { Kernel } from "../geometry";
import { mend } from "../lab/board";
import { wireAmps, wireFor } from "../lab/board/common";
import { jointName } from "../lab/clash";
import { spotOf } from "../lab/stack/shapes";
import { add, cross, euler, flip, type Mat, mul, sub, times, turned, unit, unturned, type Vec } from "../sim/engine";
import { converter, fuseHolder } from "./blocks/wires";
import { eulerOf } from "./limbs";
import { type Built, type Comp, type Item, type Machine, restOf } from "./model";
import { BOARD, type Bought } from "./shelf";
import { box, once, put, rod, type Solid, solidOf, trimmed, tube } from "./solid";

export type Adjust =
  /** How firmly a motor holds its place, N·m for each radian it's off, and how much it damps, N·m for each radian a second. */
  | { do: "gains"; on: string; kp: number; kd: number }
  /** The furthest a joint goes, radians, or metres for a slide. */
  | { do: "stop"; on: string; lo: number; hi: number }
  /** Moves these parts, by kind or one by one, by this much, mm, along the axes of what they're on. `grow` is the kind of spacer behind them, which gets that much longer. `past` is what they make room for. */
  | { do: "move"; on: string[]; by: Vec; grow?: string; past?: string }
  /** Cuts room out of `on` for `by` to swing past, with this much to spare, mm. `span` is how far the joints between them go when it takes more than one of them to bring the two together. */
  | { do: "clear"; on: string; by: string; mm: number; span?: Span[] }
  /** Changes to the circuit, in the words the wiring check uses: "set F1 20 A". `awg` is the size of the wire from the battery. */
  | { do: "wire"; change: Record<string, string | number> };

/** How far one joint goes, radians, or metres for a slide. */
export type Span = { joint: string; lo: number; hi: number };

const KIND = /^[a-z0-9][a-z0-9_.×~-]{0,60}$/i,
  NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.'()×-]{0,60}$/u,
  ORDER = /^(set|insert|add|move|drop) [\p{L}\p{N} _.,:;=+\-−×µΩ/()°%⌀'"]{1,220}$/u;
const num = (v: unknown, most: number): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= most;
/** Only what this Bench knows how to do, from a link or a file that could hold anything. */
export function cleanAdjust(raw: unknown): Adjust[] | undefined {
  const one = (y: unknown): Adjust[] => {
    if (!y || typeof y !== "object") return [];
    const x = y as Record<string, unknown>,
      name = typeof x.on === "string" && NAME.test(x.on),
      kind = typeof x.on === "string" && KIND.test(x.on);
    const on = String(x.on);
    if (x.do === "gains") return name && num(x.kp, 1e7) && num(x.kd, 1e6) && x.kp >= 0 && x.kd >= 0 ? [{ do: "gains", on, kp: x.kp, kd: x.kd }] : [];
    if (x.do === "stop") return name && num(x.lo, 100) && num(x.hi, 100) && x.lo < x.hi ? [{ do: "stop", on, lo: x.lo, hi: x.hi }] : [];
    if (x.do === "clear") {
      if (!kind || typeof x.by !== "string" || !KIND.test(x.by) || !num(x.mm, 10) || x.mm <= 0) return [];
      const span = (Array.isArray(x.span) ? (x.span as Partial<Span>[]) : []).flatMap((s) => (s && typeof s.joint === "string" && NAME.test(s.joint) && num(s.lo, 100) && num(s.hi, 100) && s.lo <= s.hi ? [{ joint: s.joint, lo: s.lo, hi: s.hi }] : [])).slice(0, 4);
      return [{ do: "clear", on, by: x.by, mm: x.mm, ...(span.length ? { span } : {}) }];
    }
    if (x.do === "move") {
      const them = (Array.isArray(x.on) ? x.on : []).filter((t: unknown): t is string => typeof t === "string" && KIND.test(t)).slice(0, 40),
        by = (Array.isArray(x.by) ? x.by : []).filter((v): v is number => num(v, 2000));
      if (!them.length || by.length !== 3) return [];
      const more = (["grow", "past"] as const).filter((k) => typeof x[k] === "string" && KIND.test(x[k] as string)).map((k) => [k, x[k]]);
      return [{ do: "move", on: them, by: [by[0], by[1], by[2]], ...Object.fromEntries(more) }];
    }
    if (x.do === "wire" && x.change && typeof x.change === "object") {
      const l = Object.entries(x.change).filter(([k, v]) => (k === "awg" ? num(v, 40) && v >= 0 : /^(do|\d{1,3})$/.test(k) && typeof v === "string" && ORDER.test(v))) as [string, string | number][];
      return l.length ? [{ do: "wire", change: Object.fromEntries(l.slice(0, 60)) }] : [];
    }
    return [];
  };
  const l = (Array.isArray(raw) ? raw : []).slice(0, 60).flatMap(one);
  return l.length ? l : undefined;
}
/** Which change this one takes the place of. Changes to the wiring add up. */
const same = (a: Adjust, b: Adjust) => a.do === b.do && a.do !== "wire" && JSON.stringify(a.on) === JSON.stringify((b as typeof a).on) && (a.do !== "clear" || a.by === (b as typeof a).by);
/** The change added to those the design has already. */
export const withAdjust = (had: Adjust[] | undefined, ...more: Adjust[]): Adjust[] => more.reduce<Adjust[]>((l, x) => [...l.filter((y) => !same(x, y)), x], had ?? []);

// ---- telling whoever builds it ----
/** One note after another, each a sentence of its own. */
const noted = (was: string | undefined, more: string) => (was ? `${was.trim().replace(/([^.!?])$/, "$1.")} ${more}` : more);
const lower = (s: string) => s.split(",")[0].replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase()),
  and = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`),
  few = (v: number) => String(v >= 100 ? Math.round(v) : Number(v.toPrecision(2)));
/** Puts a sentence into the step where a part goes on, or makes a step of it. */
function tell(m: Machine, types: string[], title: string, text: string) {
  const s = types.map((t) => m.steps.find((x) => x.items?.some((i) => t === i || t.startsWith(i)))).find(Boolean);
  if (s) s.text = `${s.text.trim()} ${text}`;
  else m.steps.push({ title, text, ...(types.length ? { items: types } : {}) });
}

// ---- motors and joints ----
function gains(m: Machine, list: Extract<Adjust, { do: "gains" }>[]) {
  const said = new Map<string, string[]>();
  for (const x of list) {
    const d = m.drives.find((q) => q.name === x.on);
    if (!d) continue;
    const share = (now: number, was: number) => (was > 0 ? `${few(now / was)} times what it was` : "");
    const p = Math.abs(x.kp / (d.kp || 1) - 1) > 0.02 ? [`its P to ${few(x.kp)} N·m for each radian${d.kp ? `, ${share(x.kp, d.kp)}` : ""}`] : [],
      q = Math.abs(x.kd / (d.kd || 1) - 1) > 0.02 ? [`its D to ${few(x.kd)} N·m for each radian a second${d.kd ? `, ${share(x.kd, d.kd)}` : ""}`] : [];
    d.kp = x.kp;
    d.kd = x.kd;
    const how = [...p, ...q].join(", and ");
    if (how) said.set(how, [...(said.get(how) ?? []), jointName(d.name)]);
  }
  if (said.size) m.steps.push({ title: "Set how firmly each joint holds", text: `${[...said].map(([how, l]) => `For ${and(l)}, set ${how}.`).join(" ")} These are settings in the motor's own program. They stop it swinging past the mark.` });
}
function stops(m: Machine, list: Extract<Adjust, { do: "stop" }>[]) {
  for (const x of list) {
    const l = m.links.find((q) => q.name === x.on);
    if (!l || (l.joint !== "hinge" && l.joint !== "slide")) continue;
    const lo = Math.max(l.lo, Math.min(x.lo, l.q)),
      hi = Math.min(l.hi, Math.max(x.hi, l.q)),
      say = (v: number) => (l.joint === "hinge" ? `${Math.round((v * 180) / Math.PI)}°` : `${Math.round(v * 1000)} mm`),
      name = jointName(x.on);
    l.lo = lo;
    l.hi = hi;
    const turns = m.drives.some((d) => d.link === m.links.indexOf(l) && !d.open);
    if (turns) m.steps.push({ title: `Stop the ${name} in time`, text: `Set its program to keep the ${name} between ${say(lo)} and ${say(hi)}. Any further and it hits something. Try it slowly by hand first.` });
    else {
      m.extras.push({ name: "Stick-on rubber bumper, 10 mm", qty: 2, price: 0.4, why: `Stops the ${name} before it hits` });
      m.steps.push({ title: `Stop the ${name} in time`, text: `Move the ${name} slowly by hand to ${say(lo)}, then to ${say(hi)}. Stick a rubber bumper where it's stopped at each end. Any further and it hits something.` });
    }
  }
}

// ---- moving a part out of the way ----
const WAYS = [
  ["forward", "back"],
  ["to the left", "to the right"],
  ["up", "down"],
];
function moves(m: Machine, list: Extract<Adjust, { do: "move" }>[]) {
  for (const x of list) {
    const mine = m.items.filter((i) => x.on.includes(i.type) || x.on.includes(i.key)),
      far = Math.hypot(...x.by),
      axis = [0, 1, 2].reduce((a, k) => (Math.abs(x.by[k]) > Math.abs(x.by[a]) ? k : a), 0);
    if (!mine.length || far < 0.05) continue;
    const was = m.items.flatMap((i) => (i.type === x.grow ? [boundsOf(i.bits[0].s)] : []))[0];
    for (const i of m.items) {
      if (i.type !== x.grow) continue;
      const long = stretched(i, x.by);
      if (long) i.bits[0] = { ...i.bits[0], s: long };
    }
    for (const i of mine) i.at = add(i.at, x.by);
    // The first one named is what stood in the way.
    const what = mine.find((i) => i.type === x.on[0] || i.key === x.on[0]) ?? mine[0],
      grown = m.items.find((i) => i.type === x.grow),
      past = m.items.find((i) => i.type === x.past),
      way = WAYS[axis][x.by[axis] > 0 ? 0 : 1];
    if (grown) grown.note = noted(grown.note, `It's ${Math.round(far)} mm longer than it would need to be, to keep the ${lower(what.name)} clear.`);
    // Whatever bolts through the spacer has to reach through the longer one as well.
    const bolt = /\bM(\d+(?:\.\d+)?) bolt/.exec(grown?.fix ?? "")?.[1];
    if (grown && bolt && was) {
      const n = m.items.filter((i) => i.type === x.grow).length,
        thick = Math.min(...sub(was.hi, was.lo));
      m.extras.push({ name: `M${bolt} × ${Math.ceil((thick + far + 45) / 10) * 10} mm bolt with a nut`, qty: n, price: 0.6 * n, why: `Goes right through the longer ${lower(grown.name)}` });
    }
    // Names of parts that stay put as well would only mislead.
    const with_ = [...new Set(mine.filter((i) => i.type !== what.type).map((i) => lower(i.name)))].filter((n) => !m.items.some((i) => !mine.includes(i) && lower(i.name) === n)).slice(0, 3);
    tell(
      m,
      [...(x.grow ? [x.grow] : []), what.type],
      "Keep it clear",
      `The ${lower(what.name)}${mine.length > 1 ? `, what it stands on${with_.length ? ` and the ${and(with_)}` : ""} all go` : " goes"} ${Math.round(far)} mm further ${way}${past ? `, so the ${lower(past.name)} can move past` : ""}${grown ? `. The ${lower(grown.name)} is made that much longer to reach` : ""}. Move everything through its whole travel by hand before you tighten it.`,
    );
  }
}
/** The same spacer, longer by `by`, with the end it had against whatever is behind it still there. Only along one of its own axes. */
function stretched(i: Item, by: Vec): Solid | undefined {
  const d = unturned(euler(i.turn), by),
    k = [0, 1, 2].reduce((a, q) => (Math.abs(d[q]) > Math.abs(d[a]) ? q : a), 0),
    s = i.bits[0].s,
    b = boundsOf(s);
  if (Math.hypot(...d) - Math.abs(d[k]) > 0.05 || !b || b.hi[k] - b.lo[k] < 1) return undefined;
  const long = b.hi[k] - b.lo[k],
    f = (long + Math.abs(d[k])) / long,
    foot = d[k] > 0 ? b.lo[k] : b.hi[k],
    off = [0, 0, 0] as Vec;
  off[k] = foot * (1 - f);
  return { k: "join", of: [s], by: [0, 1, 2].map((q) => (q === k ? f : 1)) as Vec, at: off };
}
/** The box round a plain shape, from its numbers alone. Nothing for one that's too odd to say. */
function boundsOf(s: Solid): { lo: Vec; hi: Vec } | undefined {
  let own: { lo: Vec; hi: Vec } | undefined;
  if (s.k === "box") own = { lo: mul(s.size, -0.5), hi: mul(s.size, 0.5) };
  else if (s.k === "rod") {
    const r = Math.max(s.r, s.r2 ?? 0);
    own = { lo: [-r, -r, -s.len / 2], hi: [r, r, s.len / 2] };
  } else if (s.k === "cut" || s.k === "edge") own = boundsOf(s.of[0]);
  else if (s.k === "join" || s.k === "hull") {
    if ("by" in s && s.by) return undefined;
    const l = s.of.map(boundsOf);
    if (l.some((x) => !x)) return undefined;
    own = { lo: [0, 1, 2].map((k) => Math.min(...l.map((x) => x!.lo[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...l.map((x) => x!.hi[k]))) as Vec };
  }
  if (!own) return undefined;
  const R = euler(s.turn ?? [0, 0, 0]),
    at = s.at ?? [0, 0, 0],
    all = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => add(at, turned(R, [c & 1 ? own.hi[0] : own.lo[0], c & 2 ? own.hi[1] : own.lo[1], c & 4 ? own.hi[2] : own.lo[2]])));
  return { lo: [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k]))) as Vec };
}

// ---- room for one part to swing past another ----
/** A box, in a part's own frame. What goes round and round past it takes a ring instead: from `r0` to `r1` out from an axis, `z0` to `z1` along it. */
type Room = { lo: Vec; hi: Vec; ring?: { at: Vec; turn: Vec; r0: number; r1: number; z0: number; z1: number } };
const flat = ({ lo, hi }: Room, mm: number) => sub(hi, lo).reduce((a, v) => a * (v + mm * 2), 1),
  round = ({ ring: r }: Room, mm: number) => (r ? Math.PI * ((r.r1 + mm) ** 2 - Math.max(0, r.r0 - mm) ** 2) * (r.z1 - r.z0 + mm * 2) : Infinity);
/** The most that's cut for it with this much to spare, mm³. A ring never takes more than what's in the box round the places where the two met. */
export const roomOf = (r: Room, mm: number): number => Math.min(flat(r, mm), round(r, mm));
/** Whether the whole ring is in the part, like a groove for something that spins over it. A wheel that only dips into a floor leaves a notch. */
export const isGroove = (r: Room, mm: number): boolean => round(r, mm) < flat(r, mm);
/** What's used here of the modeller's own shapes. */
type Man = { add(o: Man): Man; intersect(o: Man): Man; transform(m: number[]): Man; decompose(): Man[]; boundingBox(): { min: Vec; max: Vec }; volume(): number; isEmpty(): boolean; getMesh(): { numProp: number; vertProperties: Float32Array }; delete(): void };
/** Which joints lie between two links, going up from each to where they meet. */
export function between(m: Machine, a: number, b: number): number[] {
  const up = (l: number): number[] => (l < 0 ? [] : [l, ...up(m.links[l].parent)]),
    A = up(a),
    B = up(b),
    meet = A.find((x) => B.includes(x)) ?? -1;
  return [...A.slice(0, meet < 0 ? undefined : A.indexOf(meet)), ...B.slice(0, meet < 0 ? undefined : B.indexOf(meet))].filter((l) => m.links[l].parent >= 0 && (m.links[l].joint === "hinge" || m.links[l].joint === "slide"));
}
/** Every stand of the joints that's looked at: each one by itself through all its travel, or, given how far each goes, all of them together. */
function stands(links: Machine["links"], joints: number[], span: Span[] | undefined): number[][] {
  const q0 = links.map((l) => l.q),
    set = (at: [number, number][]) => q0.map((q, k) => at.find(([j]) => j === k)?.[1] ?? q),
    fine = (l: Machine["links"][number], far: number) => far / (l.joint === "hinge" ? 0.035 : 0.002),
    along = (lo: number, hi: number, n: number) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / Math.max(1, n));
  if (!joints.length) return [q0];
  if (!span)
    return joints.flatMap((j) => {
      // A wheel goes round and round: once is enough.
      const round = links[j].hi - links[j].lo > 20,
        [lo, hi] = round ? [links[j].q, links[j].q + Math.PI * 2] : [links[j].lo, links[j].hi];
      return along(lo, hi, Math.min(90, Math.max(8, Math.ceil(fine(links[j], hi - lo))))).map((q) => set([[j, q]]));
    });
  const go = joints.flatMap((j) => span.flatMap((s) => (s.joint === links[j].name ? [{ j, s, n: Math.max(1, Math.ceil(fine(links[j], s.hi - s.lo))) }] : [])));
  // Coarser where there would be too many to look at, so that all of the travel still gets seen.
  while (go.reduce((a, x) => a * (x.n + 1), 1) > 700) go.reduce((a, x) => (x.n > a.n ? x : a)).n--;
  let all: [number, number][][] = [[]];
  for (const { j, s, n } of go) all = all.flatMap((had) => along(s.lo, s.hi, n).map((q): [number, number][] => [...had, [j, q]]));
  return all.map(set);
}
/** Where the second part gets inside the first as the joints between them go through their travel: boxes, in the first one's own frame. */
export function runsInto(kernel: Kernel, b: Pick<Built, "m">, on: Item, by: Item, span?: Span[]): Room[] {
  const { links } = b.m,
    joints = between(b.m, on.link, by.link).filter((l) => span?.some((s) => s.joint === links[l].name) || (links[l].hi - links[l].lo > 1e-6 && (links[l].joint === "hinge" || links[l].hi - links[l].lo < 20)));
  const frame = (rest: Built["rest"], i: Item): { R: Mat; t: Vec } => spotOf({ rest } as Built, i),
    key = `room|${JSON.stringify([on.bits[0].s, on.at, on.turn, by.bits.map((x) => x.s), by.at, by.turn, links.map((l) => [l.parent, l.joint, l.axis, l.at, l.turn, l.lo, l.hi, l.q]), on.link, by.link, span ?? 0])}`;
  return once(key, () => {
    const A = solidOf(kernel, on.bits[0].s) as unknown as Man,
      parts = by.bits.map((x) => solidOf(kernel, x.s) as unknown as Man),
      B = parts.reduce((p, q) => {
        const both = p.add(q);
        p.delete();
        q.delete();
        return both;
      }),
      out: Room[] = [],
      wheel = !span && joints.length === 1 && links[joints[0]].hi - links[joints[0]].lo > 20 ? joints[0] : -1,
      ring = { r0: Infinity, r1: 0, z0: Infinity, z1: -Infinity };
    let where: { at: Vec; R: Mat } | undefined;
    try {
      for (const q0 of stands(links, joints, span)) {
        const rest = restOf(links.map((x, k) => ({ ...x, q: q0[k] }))),
          p = frame(rest, on),
          q = frame(rest, by),
          back = flip(p.R),
          R = times(back, q.R),
          t = turned(back, sub(q.t, p.t)),
          there = B.transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, t[0], t[1], t[2], 1]),
          x = A.intersect(there);
        if (!x.isEmpty())
          for (const piece of x.decompose()) {
            const { min, max } = piece.boundingBox();
            // What only touches needs no room.
            const real = piece.volume() > 0.5 && Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2]) > 0.05;
            if (real) out.push({ lo: [...min] as Vec, hi: [...max] as Vec });
            if (real && wheel >= 0) {
              // The axis it goes round, seen from the part that's cut.
              const way = unturned(p.R, turned(rest[wheel].turn, links[wheel].axis));
              where = { at: unturned(p.R, sub(rest[wheel].at, p.t)), R: along3(way) };
              const { numProp, vertProperties: v } = piece.getMesh();
              for (let n = 0; n < v.length; n += numProp) {
                const [a, c, z] = unturned(where.R, sub([v[n], v[n + 1], v[n + 2]], where.at)),
                  r = Math.hypot(a, c);
                Object.assign(ring, { r0: Math.min(ring.r0, r), r1: Math.max(ring.r1, r), z0: Math.min(ring.z0, z), z1: Math.max(ring.z1, z) });
              }
            }
            piece.delete();
          }
        x.delete();
        there.delete();
      }
    } finally {
      A.delete();
      B.delete();
    }
    if (where && out.length) return [{ lo: [0, 1, 2].map((q) => Math.min(...out.map((r) => r.lo[q]))) as Vec, hi: [0, 1, 2].map((q) => Math.max(...out.map((r) => r.hi[q]))) as Vec, ring: { at: where.at, turn: eulerOf(where.R), ...ring } }];
    return merged(out);
  });
}
/** A frame with its z along `way`. */
function along3(way: Vec): Mat {
  const z = unit(way),
    x = unit(cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z)),
    y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}
/** Boxes that overlap become one. */
function merged(l: Room[]): Room[] {
  const out: Room[] = [];
  for (const x of l) {
    let one = x;
    for (let i = out.length - 1; i >= 0; i--) {
      const y = out[i];
      if (x.ring || y.ring) {
        // The same ring, met by another part of the same kind.
        if (!x.ring || !y.ring || Math.hypot(...sub(x.ring.at, y.ring.at)) > 0.01 || Math.hypot(...sub(x.ring.turn, y.ring.turn)) > 0.01) continue;
        const [a, b] = [one.ring!, y.ring];
        one = { ...one, ring: { ...a, r0: Math.min(a.r0, b.r0), r1: Math.max(a.r1, b.r1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) } };
        out.splice(i, 1);
      } else if ([0, 1, 2].every((k) => one.lo[k] <= y.hi[k] + 0.5 && y.lo[k] <= one.hi[k] + 0.5)) {
        one = { lo: [0, 1, 2].map((k) => Math.min(one.lo[k], y.lo[k])) as Vec, hi: [0, 1, 2].map((k) => Math.max(one.hi[k], y.hi[k])) as Vec };
        out.splice(i, 1);
      }
    }
    out.push(one);
  }
  return out.length < l.length ? merged(out) : out;
}
/** Cuts room where it's asked for, and says which parts changed. Parts that are made alike stay alike: there's one drawing for all of them, so each gets every notch. */
export function clearances(kernel: Kernel, b: Built, list: Adjust[]): number[] {
  const { items } = b.m,
    done = new Set<number>();
  for (const x of list) {
    if (x.do !== "clear") continue;
    const alike = new Map<string, Item[]>();
    for (const i of items) {
      const key = JSON.stringify(i.bits[0]?.s);
      if (i.type === x.on && i.how !== "buy" && !i.own) alike.set(key, [...(alike.get(key) ?? []), i]);
    }
    for (const mine of alike.values()) {
      const away = merged(mine.flatMap((on) => items.filter((by) => by.type === x.by && by !== on).flatMap((by) => runsInto(kernel, b, on, by, x.span))));
      if (!away.length) continue;
      const cuts = away.map((r) => {
          if (!r.ring) return box(...(sub(r.hi, r.lo).map((v) => v + x.mm * 2) as Vec), mul(add(r.lo, r.hi), 0.5));
          const { at, turn, r0, r1, z0, z1 } = r.ring,
            long = z1 - z0 + x.mm * 2,
            mid: Vec = [0, 0, (z0 + z1) / 2];
          return put(r0 - x.mm > 1 ? tube(r1 + x.mm, r0 - x.mm, long, "z", mid, 96) : rod(r1 + x.mm, long, "z", mid, 96), at, turn);
        }),
        by = lower(items.find((q) => q.type === x.by)!.name),
        most = away.reduce((p, q) => (roomOf(q, x.mm) > roomOf(p, x.mm) ? q : p)),
        r1 = (v: number) => Math.round((v + x.mm * 2) * 10) / 10,
        dims = sub(most.hi, most.lo)
          .map(r1)
          .sort((p, q) => q - p),
        shape = most.ring && isGroove(most, x.mm) ? "round groove" : "notch",
        size = most.ring && isGroove(most, x.mm) ? `${r1(most.ring.r1 - most.ring.r0)} mm wide and ${r1(most.ring.z1 - most.ring.z0)} mm deep` : `${dims.join(" × ")} mm`,
        notch = `${away.length > 1 ? `${away.length} ${shape}${shape === "notch" ? "es" : "s"}` : `a ${shape}`}, ${size}${away.length > 1 ? " the biggest" : ""}`,
        [one, each] = [mine[0], mine.length > 1 ? "Each " : "The "],
        // On the same piece nothing swings: it only needs its place.
        still = items.every((q) => q.type !== x.by || q.link === mine[0].link),
        goes = still ? "sits" : "swings past",
        fits = still ? "fits" : "can swing past";
      for (const on of mine) {
        on.bits[0] = { ...on.bits[0], s: trimmed(on.bits[0].s, ...cuts) };
        on.note = noted(on.note, `It has ${notch}, where the ${by} ${goes}.`);
        done.add(items.indexOf(on));
      }
      tell(b.m, [one.type], "Check that it swings clear", `${one.how === "print" ? `${each}${lower(one.name)} has ${notch}, so the ${by} ${fits}.` : `Cut ${notch}, in ${mine.length > 1 ? "each" : "the"} ${lower(one.name)} first, as its drawing shows. The ${by} ${goes} there.`} Try it by hand before you go on.`);
    }
  }
  return [...done];
}

// ---- the wiring ----
/** What small step-down boards are sold set to, V. */
const SHELF = [3.3, 5, 6, 9, 12, 15, 24];
/** A small thing that hangs in its own wires: what it's called in the shop, what it costs, and how it's put in. */
const small = (kind: string, value: string): { name: string; price: number; how: string } | undefined => {
  if (kind === "R") return { name: `${value} resistor, 0.25 W`, price: 0.1, how: "Solder it into the wire and slide a sleeve over it" };
  if (kind === "C") return { name: `${value} capacitor`, price: 0.6, how: "Solder it across the two wires, close to the part, the right way round" };
  if (kind === "D") return { name: `${value} diode`, price: 0.3, how: "Solder it into the wire with its stripe the way the current goes" };
  if (kind === "Q") return { name: `${value} transistor on a small board`, price: 1.5, how: "Tape it up so nothing touches it" };
  if (kind === "F") return { name: `Blade fuse holder with ${value} fuse`, price: 3, how: "Put it right beside where the wire gets its power" };
  if (kind === "REG") {
    const amps = Number(/(\d+(?:\.\d+)?)\s*A\b/.exec(value)?.[1]),
      big = converter(value, amps);
    // One that doesn't say what it carries could burn out, so nobody's told to buy it.
    if (!(amps > 0) || amps > 10 || !big) return undefined;
    // Shops sell these set for a few volts only. Anything else comes from one with a screw to turn.
    const volts = Number(/(\d+(?:\.\d+)?) ?V\b/.exec(value)?.[1]);
    return amps <= 3 ? { name: `${value}, ${SHELF.includes(volts) ? "small board" : "adjustable board"}`, price: 3, how: "Tape it up and tie it beside the boards it feeds" } : { name: value, price: big.price, how: `${big.size ? `About ${big.size}. ` : ""}Tape its underside and tie it down inside the case, with air round it` };
  }
  if (kind === "module" && /level shifter/.test(value)) return { name: `Level shifter, ${value.replace(/ level shifter/, "")}`, price: 2, how: "Tape it up and tie it beside the computer" };
  return undefined;
};
/** Something bought that does the same job and fits the new value. */
function instead(c: Comp, value: string): Bought | undefined {
  const amps = Number(/(\d+(?:\.\d+)?)\s*A\b/.exec(value)?.[1]);
  if (c.kind === "F" && amps) return fuseHolder(amps);
  if (c.kind === "REG" && amps && /step-down/.test(value)) return converter(value, amps);
  if (/BTS7960/.test(value)) return BOARD.hbridge();
  if (/TB6612/.test(value)) return BOARD.driver();
  return undefined;
}
/** Which bought part a component is. */
function itemOf(m: Machine, c: Comp): Item | undefined {
  const own = c.on ? m.items.find((i) => i.key === c.on) : undefined;
  if (own) return own;
  const buys = m.items.filter((i) => i.how === "buy");
  if (c.kind === "F") return buys.find((i) => /^fuse/.test(i.type));
  const v = c.value.split(/, (?=for )/)[0].toLowerCase(),
    code = /\b[a-z]{2,}\d{3,}[a-z0-9]*\b/i.exec(c.value)?.[0].toLowerCase();
  return buys.find((i) => i.name.toLowerCase().includes(v)) ?? (code ? buys.find((i) => i.name.toLowerCase().includes(code)) : undefined);
}
const nice = (c: Comp | undefined, ref: string) => (c ? lower(c.value) : ref),
  net = (s: string) =>
    /_(\d+)V$/.test(s)
      ? `its own ${/_(\d+)V$/.exec(s)![1]} V`
      : s === "GND"
        ? "ground"
        : /^3V3/.test(s)
          ? "3.3 V"
          : /^(\d+)V$/.test(s)
            ? s.replace("V", " V")
            : /^VS?BAT$|^VSW$|^VIN$|^VFUSE$/.test(s)
              ? "the battery's side"
              : /^VSERVO\d?$/.test(s)
                ? "the servos' supply"
                : /^USB/.test(s)
                  ? "the 5 V from the USB lead"
                  : s.toLowerCase().replace(/_/g, " ");
/** Makes one change to the circuit, and everything that goes with it: what's bought, the size of the wire, and what to do. Stops if the change can't be bought or told. */
function rewire(m: Machine, change: Record<string, string | number>) {
  const was = m.comps,
    { comps } = mend(was as never, change) as { comps: Comp[] },
    ref = (r: string) => was.find((c) => c.ref === r),
    told: string[] = [],
    ends = new Map<string, string[]>(),
    todo: (() => void)[] = [];
  const lead = (g: number) => {
    const at = m.extras.findIndex((x) => /wire, \d+ gauge/.test(x.name));
    if (!m.wiring || at < 0) throw new Error("There's no battery wire on the list to change.");
    todo.push(() => {
      m.wiring!.awg = g;
      m.extras[at] = { ...m.extras[at], name: m.extras[at].name.replace(/wire, \d+ gauge/, `wire, ${g} gauge`), price: Math.max(m.extras[at].price, g < 14 ? 6 : 3) };
      told.push(`Use ${g} gauge wire from the battery.`);
    });
  };
  for (const [key, order] of Object.entries(change)) {
    if (key === "awg") {
      lead(Number(order));
      continue;
    }
    const [, what, rest] = /^(\w+) (.+)$/.exec(String(order))!;
    if (what === "set") {
      const [, r, value] = /^(\S+) (.+)$/.exec(rest)!,
        c = ref(r)!,
        item = itemOf(m, c),
        next = instead(c, value),
        bit = small(c.kind, value),
        line = m.extras.findIndex((x) => x.name.startsWith(c.value));
      if (item && next) todo.push(() => swap(m, item, next, c.value, value));
      else if (!item && line >= 0 && bit) todo.push(() => (m.extras[line] = { ...m.extras[line], name: bit.name }));
      else if (!item && bit) todo.push(() => m.extras.push({ name: bit.name, qty: 1, price: bit.price, why: bit.how }));
      else throw new Error(`There's no "${value}" on the shelf to put in.`);
      if (c.kind === "F" && m.wiring) todo.push(() => (m.wiring!.fuse = Number(/[\d.]+/.exec(value)?.[0])));
      // A fuse is there to go before the wire gets hot, so a bigger one needs wire that carries as much.
      const fuse = c.kind === "F" ? Number(/[\d.]+/.exec(value)?.[0]) : 0;
      if (m.wiring?.awg && change.awg === undefined && wireAmps(m.wiring.awg) < fuse) lead(wireFor(fuse));
      told.push(c.kind === "F" ? `Fit a ${value} fuse, no bigger and no smaller.` : `Fit the ${value}, no smaller.`);
    } else if (what === "insert") {
      const [, kind, value, r, pin] = /^(\S+) (.+) at ([^.\s]+)\.(\S+)$/.exec(rest)!,
        bit = small(kind, value);
      if (!bit) throw new Error(`There's no "${value}" on the shelf to put in.`);
      todo.push(() => m.extras.push({ name: bit.name, qty: 1, price: bit.price, why: bit.how }));
      told.push(`Put a ${value}${kind === "R" ? " resistor" : kind === "F" ? " fuse" : kind === "D" ? " diode" : ""} in the wire to ${pin} on the ${nice(ref(r), r)}.`);
    } else if (what === "add") {
      const words = rest.split(" "),
        kind = words.shift()!,
        pins = words.filter((w) => w.includes("=")).map((w) => [w.slice(0, w.lastIndexOf("=")), w.slice(w.lastIndexOf("=") + 1)]),
        value = words.filter((w) => !w.includes("=")).join(" "),
        bit = small(kind, value);
      if (!bit) throw new Error(`There's no "${value}" on the shelf to put in.`);
      todo.push(() => m.extras.push({ name: bit.name, qty: 1, price: bit.price, why: bit.how }));
      told.push(`Add the ${lower(bit.name)}: ${and(pins.map(([p, n]) => `${p} to ${net(n)}`))}.`);
      if (/adjustable/.test(bit.name)) told.push(`First set it: with only the battery's side joined up, turn the little screw on it until a multimeter reads ${/[\d.]+ ?V/.exec(value)?.[0]} between OUT+ and OUT-. Then join up the rest.`);
    } else if (what === "move") {
      const [, r, pin, to] = /^([^.\s]+)\.(\S+) to (\S+)$/.exec(rest)!;
      if (to === "nothing") told.push(`Leave ${pin.split(":")[0]} on the ${nice(ref(r), r)} with no wire.`);
      else ends.set(`${to}|${pin}`, [...(ends.get(`${to}|${pin}`) ?? []), nice(ref(r), r)]);
    } else if (what === "drop") told.push(`Leave out the ${nice(ref(rest), rest)}.`);
  }
  for (const go of todo) go();
  for (const [end, l] of ends) {
    const [to, pin] = end.split("|");
    told.push(`Run ${pin} on the ${and(l)} to ${/_(B|MOVE|\d+V|2|5V)$|_LOW$|_GATE$/.test(to) ? "the new part" : net(to)}.`);
  }
  m.comps = comps;
  tell(m, [], "Wire in the changes", `${told.join(" ")} The wiring drawing shows them.`);
}
/** Puts one bought part in another's place. */
function swap(m: Machine, item: Item, next: Bought, was: string, now: string) {
  const old = item.type;
  Object.assign(item, { type: next.type, name: next.name, bits: next.bits, kg: next.kg, price: next.price, size: next.size, search: next.search });
  item.key = `${next.type}-${m.items.filter((i) => i.type === next.type).length}`;
  for (const s of m.steps) {
    if (s.items) s.items = s.items.map((t) => (t === old && !m.items.some((i) => i.type === old) ? next.type : t));
    s.text = s.text.split(`${was} fuse`).join(`${now} fuse`);
  }
}
/** Everything that's settled before the parts are weighed and their screws found. */
export function adjust(m: Machine) {
  const all = m.adjust ?? [],
    of = <K extends Adjust["do"]>(k: K) => all.filter((x): x is Extract<Adjust, { do: K }> => x.do === k);
  gains(m, of("gains"));
  stops(m, of("stop"));
  moves(m, of("move"));
  for (const x of of("wire")) {
    // The design has changed since and this no longer fits it. The wiring check looks again, and says so if anything is still wrong.
    try {
      rewire(m, x.change);
    } catch {}
  }
}
/** What was picked, and why, after a change: the fuse it says has to be the fuse it has. */
export function repicked(why: { what: string; pick: string }[], list: Adjust[] | undefined) {
  for (const x of list ?? [])
    if (x.do === "wire")
      for (const v of Object.values(x.change)) {
        const amps = /^set F\d+ ([\d.]+ A)$/.exec(String(v))?.[1],
          l = amps ? why.find((q) => q.what === "Fuse") : undefined;
        if (l && amps) l.pick = amps;
      }
}
/** Whether a change to the wiring can be bought and told, for whoever wants to offer it. Says why not. */
export function wontWire(m: Machine, change: Record<string, string | number>): string | undefined {
  try {
    rewire({ ...m, items: m.items.map((i) => ({ ...i })), extras: [...m.extras], steps: m.steps.map((s) => ({ ...s })), wiring: m.wiring && { ...m.wiring } }, change);
    return undefined;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
