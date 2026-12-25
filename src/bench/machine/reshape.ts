// Changes made to a part after it was drawn, so that everything really goes together: a hole drilled for a bolt, an opening made bigger, a screw moved out of another one's way. They're kept with the design and made again every time it's built, so every drawing, file and check sees them. Whatever somebody has to do or buy for one is written into the steps and the shopping list here too.
import type { Kernel } from "../geometry";
import { drilled } from "../lab/drilled";
import { close, col, dots, facing, holesIn, inside, type Mesh, meshOf, neck, rodsOf, spotOf, threadOf, touching } from "../lab/stack/shapes";
import { add, cross, dot, flip, len, mul, sub, times, turned, unit, type Vec } from "../sim/engine";
import { hung } from "./hang";
import { asked, type Lay, pairOf } from "./inside";
import type { Built, Item, Link } from "./model";
import { boltsIn, deeper, shorter } from "./bolts";
import { nudged, type Wall } from "./nudge";
import { type Axis, put, rod, type Solid, swell, trimmed, type V2 } from "./solid";
import { seenFrom, swept, vecOf, WAYS, type Way, wayIn } from "./wayin";
import { canThicken, thicker as stouter, thickens } from "./thicken";

/** What closes a gap that no saw, laser or printer can hold: something in a tube (retaining compound in metal, epoxy in wood), something on a roll, thin washers, measuring what you made before you cut the rest, or a tool that leaves a hole exactly the right size. */
export type Filler = "compound" | "epoxy" | "tape" | "measure" | "ream" | "shim";
/** One change, to every part of the kind `on`, for every part of the kind `by` that goes through it, into it or beside it. */
export type Reshape =
  /** A hole right through, `mm` across, for each straight stem of `by`. */
  | { do: "hole"; on: string; by: string; mm: number }
  /** A hole from the side, `mm` across, for the barrel nut that lies across the end of each bolt `by`. */
  | { do: "cross"; on: string; by: string; mm: number }
  /** The bolt `by` gets `mm` shorter, and its nut sits in a round recess in `on`, clear of whatever its end ran into. With `head` it goes in the other way up, and its head sits there. */
  | { do: "sink"; on: string; by: string; mm: number; head?: boolean }
  /** The head of the bolt `by` goes `mm` deeper, into a round recess in `on`, out of the way of what's on that side. */
  | { do: "flush"; on: string; by: string; mm: number }
  /** A round hollow in `on` beside each `by` that turns: `mm` clear of it all the way round. */
  | { do: "clear"; on: string; by: string; mm: number }
  /** A round flat, `mm` across, cut wherever a head, nut or washer of `by` can't sit flat on `on`, only as deep as it has to be. */
  | { do: "seat"; on: string; by: string; mm: number }
  /** The screw holes in `by` that stop against `on` go on through it, `mm` across. */
  | { do: "match"; on: string; by: string; mm: number }
  /** The walls of `on` that stand round `by` move until there's `mm` more room from side to side, or less if it's under nought. `way` is the line `by` goes in along, in its own frame: the walls across its end stay put. */
  | { do: "gap"; on: string; by: string; mm: number; way: Axis }
  /** Room cut in `on` for the whole of `by`, `mm` clear all round. With `way`, all the way out on that side as well, so it can be got in. */
  | { do: "room"; on: string; by: string; mm: number; way?: Way }
  /** Each `on` that's drawn into a `by` moves `mm` straight away from it. */
  | { do: "away"; on: string; by: string; mm: number }
  /** Each `on` that's drawn into a `by` hangs from it, at right angles, like the links of a chain. */
  | { do: "hang"; on: string; by: string }
  /** Every wall of `on` gets `mm` thicker, on the outside or on the inside. */
  | { do: "thick"; on: string; mm: number; side: "out" | "in" }
  /** Something bought goes in the gap between the two, or what's round it is measured before `by` is cut, `mm` smaller. */
  | { do: "fill"; on: string; by: string; with: Filler; mm?: number }
  /** The part gets `mm` thicker all round to take its load, left hands and right hands alike, except where something else needs the room. */
  | { do: "thicken"; on: string; mm: number }
  /** It lies another way on the printer. It keeps its shape, and its layers run another way through it. */
  | { do: "lay"; on: string; lay: Lie /** It's for fewer supports, not for strength. */; why?: "supports" };
/** The ways a print can be told to lie, in the words a part's own note uses for them. */
export const LIES = { bottom: "the right way up", top: "upside down", front: "on its front", side: "on its side", bow: "with its nose up", ends: "standing on end", flat: "on its flat side" } as const satisfies Partial<Record<Lay, string>>;
export type Lie = keyof typeof LIES;

const KIND = /^[a-z0-9][a-z0-9_.×-]{0,60}$/i,
  ORDER: Reshape["do"][] = ["thicken", "lay", "hang", "away", "sink", "flush", "thick", "gap", "room", "clear", "hole", "cross", "seat", "match", "fill"],
  LEAST: Record<string, [number, number]> = { hole: [0.5, 80], cross: [3, 40], match: [0.5, 20], sink: [0.5, 120], seat: [3, 120], flush: [0.5, 40], clear: [0.2, 12], gap: [-6, 40], room: [0.05, 5], away: [0.1, 60], thick: [0.01, 5], /* past this it's another part */ thicken: [0, 8.001] };
/** Only what this Bench knows how to do, from a link or a file that could hold anything. */
export function cleanReshape(raw: unknown): Reshape[] | undefined {
  const l = (Array.isArray(raw) ? raw : []).flatMap((x): Reshape[] => {
    if (!x || typeof x !== "object" || !KIND.test(String(x.on))) return [];
    const on = String(x.on),
      by = String(x.by),
      mm = Number(x.mm),
      sized = Number.isFinite(x.mm) && mm > (LEAST[x.do]?.[0] ?? 1e9) && mm < (LEAST[x.do]?.[1] ?? 0);
    if (x.do === "thick") return sized && (x.side === "out" || x.side === "in") ? [{ do: "thick", on, mm, side: x.side }] : [];
    if (x.do === "thicken") return sized ? [{ do: "thicken", on, mm }] : [];
    if (x.do === "lay") return Object.hasOwn(LIES, String(x.lay)) ? [{ do: "lay", on, lay: x.lay as Lie, ...(x.why === "supports" ? { why: "supports" as const } : {}) }] : [];
    if (!KIND.test(by)) return [];
    if (x.do === "fill") return x.with === "compound" || x.with === "epoxy" || x.with === "tape" || x.with === "measure" || x.with === "ream" || x.with === "shim" ? [{ do: "fill", on, by, with: x.with, ...(Number.isFinite(x.mm) && mm > 0 && mm < 100 ? { mm } : {}) }] : [];
    if (x.do === "hang") return [{ do: "hang", on, by }];
    if (x.do === "gap") return sized && /^[xyz]$/.test(String(x.way)) ? [{ do: "gap", on, by, mm, way: x.way }] : [];
    if (x.do === "room" && (WAYS as string[]).includes(x.way)) return sized ? [{ do: "room", on, by, mm, way: x.way }] : [];
    if (x.do === "sink") return sized ? [{ do: "sink", on, by, mm, ...(x.head ? { head: true } : {}) }] : [];
    return sized && (x.do === "hole" || x.do === "cross" || x.do === "seat" || x.do === "flush" || x.do === "clear" || x.do === "match" || x.do === "room" || x.do === "away") ? [{ do: x.do, on, by, mm }] : [];
  });
  return l.length ? l.slice(0, 60) : undefined;
}
const ended = (note?: string) => (note ? `${note.replace(/(?<![.!?])$/, ".")} ` : "");
/** A part whose own note says how to lay it has a reason for that, so it stays. */
export const canLay = (it: Item, on: string) => it.how === "print" && pairOf(it.type) === on && !asked(it.note).lay;
/** The flat drill bits the shops have, mm across: the first that's big enough. */
const bitFor = (mm: number) => [12, 13, 14, 16, 18, 20, 22, 24, 25, 28, 30, 32, 35, 38, 40, 45, 50].find((v) => v >= mm - 1e-6) ?? Math.ceil(mm / 5) * 5;
const near = (v: number) => Math.round(v * 1e4) / 1e4 + 0,
  flat = (v: Vec): Vec => [near(v[0]), near(v[1]), near(v[2])],
  isMade = (i: Item) => i.how !== "buy" && !i.own,
  /** Foam somebody can cut a hollow in with a knife. */ isFoam = (i: Item) => i.how === "buy" && !i.own && /^(cushion|pad|foam|mattress)\b/.test(i.type);
/** The straight stems of a bolt, without its head or nut: whatever's thinner than the hole, out in the open. A dowel or a round magnet is all stem, however short. */
const stems = (b: Built, by: Item, mm: number) => by.bits.flatMap((x) => rodsOf(x.s, spotOf(b, by))).filter((r) => r.r * 2 <= mm + 1e-6 && (r.len > r.r * 2 || !threadOf(by).d || threadOf(by).wood));
/** The holes one change drills in one part, in the part's own frame. */
export type Bore = { at: Vec; way: Vec; turn: Vec; len: number; mm: number };
export function boresIn(b: Built, i: Item, x: Reshape & { do: "hole" }): Bore[] {
  const here = spotOf(b, i),
    back = flip(here.R);
  return b.m.items
    .filter((by) => by.type === x.by && by.link === i.link)
    .flatMap((by) => stems(b, by, x.mm))
    .flatMap((r) => {
      const R = times(back, r.spot.R);
      return clipped({ ...lined(turned(back, sub(r.spot.t, here.t)), [R[2], R[5], R[8]]), len: r.len + 1, mm: x.mm }, b.bulk[b.m.items.indexOf(i)]) ?? [];
    });
}
/** The barrel nuts of a kind of bolt that lie in this part: round bars square to its stem, and thicker. */
export function barrelsIn(b: Built, i: number, by: string): ReturnType<typeof rodsOf> {
  const C = meshOf(b, i);
  return b.m.items
    .filter((q) => q.type === by && q.link === b.m.items[i].link && threadOf(q).d > 0)
    .flatMap((q) => {
      const l = q.bits.flatMap((x) => rodsOf(x.s, spotOf(b, q))),
        stem = l.filter((r) => Math.abs(r.r * 2 - threadOf(q).d) < 0.6).sort((p, r) => r.len - p.len)[0];
      return stem ? l.filter((r) => r.r > stem.r && r.len > r.r * 2 && Math.abs(dot(col(r.spot.R, 2), col(stem.spot.R, 2))) < 0.05 && inside(C, add(r.spot.t, mul(col(r.spot.R, 2), r.len * 0.45)))) : [];
    });
}
/** The holes those nuts go in by: from the nearer side, and right through where only a skin would be left. */
function crossesIn(b: Built, i: number, x: Reshape & { do: "cross" }): Bore[] {
  const here = spotOf(b, b.m.items[i]),
    back = flip(here.R);
  return barrelsIn(b, i, x.by).flatMap((r) => {
    const R = times(back, r.spot.R),
      way: Vec = [R[2], R[5], R[8]],
      at = turned(back, sub(r.spot.t, here.t)),
      full = clipped({ ...lined(at, way), len: 1e4, mm: x.mm }, b.bulk[i]);
    if (!full) return [];
    // How far it is from the nut's middle to where the part ends, each way.
    const off = dot(sub(full.at, at), way),
      [up, down] = [full.len / 2 + off, full.len / 2 - off],
      far = r.len / 2 + 0.5;
    if (Math.max(up, down) - 1 - far < 5) return [full];
    const s = up < down ? 1 : -1,
      long = Math.min(up, down) + far;
    return [{ ...lined(add(at, mul(way, (s * (Math.min(up, down) - far)) / 2)), way), len: near(long), mm: x.mm }];
  });
}
/** Where the screw holes of the parts of one kind stop against this one, in its own frame, and how deep it is there. */
function stopsOn(b: Built, i: number, by: string, mm: number): Bore[] {
  const { items } = b.m,
    here = spotOf(b, items[i]),
    back = flip(here.R),
    C = meshOf(b, i),
    out: Bore[] = [];
  items.forEach((q, n) => {
    if (n === i || q.type !== by || q.link !== items[i].link || !isMade(q)) return;
    for (const h of holesIn(b, n, meshOf(b, n)))
      if (h.r * 2 > mm * 0.7 && h.r * 2 < mm * 1.4)
        for (const s of [1, -1]) {
          const mouth = add(h.at, mul(h.axis, s > 0 ? h.to : h.from)),
            d = mul(h.axis, s);
          // How far it runs through this part, straight on from the hole.
          let from = -1,
            to = -1;
          for (let z = 0.25; z < 60; z += 0.5) {
            const wet = inside(C, add(mouth, mul(d, z)));
            if (wet && from < 0) from = z;
            if (wet) to = z;
            if (from < 0 ? z > 1 : z > to + 3) break;
          }
          if (from < 0) continue;
          out.push({ ...lined(turned(back, sub(add(mouth, mul(d, (from + to) / 2)), here.t)), turned(back, d)), len: to - from + 2, mm });
        }
  });
  return out;
}
/** The part of a hole that's inside the box round the part, with a little over at each end, or nothing if it misses. Every hole is given from its middle and in one direction, so that two that are alike come out alike. */
function clipped(h: Bore, { lo, hi }: { lo: Vec; hi: Vec }): Bore | undefined {
  let from = -h.len / 2,
    to = h.len / 2;
  for (const k of [0, 1, 2]) {
    if (Math.abs(h.way[k]) < 1e-6) {
      if (h.at[k] < lo[k] - h.mm / 2 || h.at[k] > hi[k] + h.mm / 2) return;
      continue;
    }
    const [p, q] = [(lo[k] - h.at[k]) / h.way[k], (hi[k] - h.at[k]) / h.way[k]];
    from = Math.max(from, Math.min(p, q) - 1);
    to = Math.min(to, Math.max(p, q) + 1);
  }
  if (to <= from) return;
  const big = h.way.reduce((a, v, k) => (Math.abs(v) > Math.abs(h.way[a]) + 1e-6 ? k : a), 0);
  return { ...lined(add(h.at, mul(h.way, (from + to) / 2)), h.way[big] < 0 ? mul(h.way, -1) : h.way), len: near(to - from), mm: h.mm };
}
/** A bar's middle and the turn that lays it along a line. */
const lined = (at: Vec, way: Vec) => ({ at: flat(at), way: flat(way), turn: flat([(-Math.asin(Math.max(-1, Math.min(1, way[1]))) * 180) / Math.PI, (Math.atan2(near(way[0]), near(way[2])) * 180) / Math.PI, 0]) });
/** The least wood beside a recess, mm. */
const BESIDE = 2.5;
/** The round recesses that the nuts or heads of one kind of bolt sit in, in the part's own frame. */
function recesses(b: Built, i: number, x: { do: "sink" | "flush"; by: string; mm: number; head?: boolean }): Bore[] {
  const { items } = b.m,
    here = spotOf(b, items[i]),
    back = flip(here.R);
  return items
    .filter((q) => q.type === x.by && q.link === items[i].link)
    .flatMap((by) => by.bits.flatMap((q) => boltsIn(q.s, threadOf(by).d, spotOf(b, by))))
    .flatMap((q): Bore[] => {
      const top = x.do === "flush" || x.head,
        lump = top ? q.head : q.nut,
        // From the face it pulls on, out past where the part ends.
        face = add(q.from, mul(q.way, top ? 0 : q.grip)),
        out = mul(q.way, top ? -1 : 1),
        deep = Math.max(x.mm, lump.tall) + 2,
        at = turned(back, sub(add(face, mul(out, deep / 2)), here.t)),
        way = turned(back, out),
        // From the middle of it to the nearest side of the part.
        side = Math.min(...[0, 1, 2].flatMap((k) => (Math.abs(way[k]) > 0.5 ? [] : [at[k] - b.bulk[i].lo[k], b.bulk[i].hi[k] - at[k]]))),
        // A nut has to have room for a socket. A head only has to drop in, so in a narrow part it gets no more than that.
        [easy, tight] = [bitFor(lump.r * 2 + 4), bitFor(lump.r * 2 + 1)],
        mm = top && side - easy / 2 < BESIDE * 2 ? tight : easy;
      // With only a skin left beside it, the bit would break out.
      return side - mm / 2 < BESIDE ? [] : [{ ...lined(at, way), len: deep, mm }];
    })
    .flatMap((h) => clipped(h, b.bulk[i]) ?? []);
}
const STANDS = /^(standoff|spacer|post)\b/;
/** Where the heads and washers of one kind of bolt are drawn into a part: a round flat for each, in the part's own frame. A bolt that goes through a sloping board needs one. */
export function seatsIn(b: Built, i: number, by: string): Bore[] {
  const { items } = b.m,
    here = spotOf(b, items[i]),
    back = flip(here.R),
    C = meshOf(b, i);
  return items
    .filter((q) => q.type === by && q.link === items[i].link)
    .flatMap((it) => {
      const { d } = threadOf(it),
        rods = it.bits.flatMap((q) => rodsOf(q.s, spotOf(b, it)));
      // A standoff stands on both its ends, and nothing else of it can be in the way.
      if (STANDS.test(it.type))
        return rods.slice(0, 1).flatMap((r) =>
          [-1, 1].flatMap((s): Bore[] => {
            const out = mul(col(r.spot.R, 2), s),
              face = add(r.spot.t, mul(out, r.len / 2));
            let deep = 0,
              stood = 0;
            for (let k = 0; k < 12; k++) {
              const rim = add(face, add(mul(col(r.spot.R, 0), r.r * 0.95 * Math.cos(k * 0.5236)), mul(col(r.spot.R, 1), r.r * 0.95 * Math.sin(k * 0.5236))));
              if (inside(C, add(rim, mul(out, 0.3)))) stood++;
              for (let z = 0.1; z < r.len && inside(C, add(rim, mul(out, -z))); z += 0.1) deep = Math.max(deep, z);
            }
            const len = Math.min(deep + 1, r.len);
            // Half its end has to land on something, or it would only lean on an edge of the flat.
            return deep < 0.2 || stood < 6 ? [] : [{ ...lined(turned(back, sub(add(face, mul(out, -len / 2)), here.t)), turned(back, out)), len: near(len), mm: near(r.r * 2 + 1) }];
          }),
        );
      // A coach bolt's round head is a turned shape and not a bar, but it sits crooked just the same.
      const domes = it.bits
        .flatMap((q) => boltsIn(q.s, d, spotOf(b, it)))
        .flatMap((q) => {
          const stem = rods.find((r) => r.r <= d * 0.56 && Math.abs(len(sub(r.spot.t, q.from)) - r.len / 2) < 0.1);
          return stem && q.head.tall > 0 && !rods.some((r) => r.r > d * 0.56 && len(sub(r.spot.t, q.from)) < r.len / 2 + 2) ? [{ r: q.head.r, len: q.head.tall, spot: { R: stem.spot.R, t: sub(q.from, mul(q.way, q.head.tall / 2)) } }] : [];
        });
      return [...rods, ...domes]
        .filter((r) => r.r > d * 0.56 && r.r < d * 1.6 && r.len < d * 1.6)
        .flatMap((r): Bore[] => {
          const way = col(r.spot.R, 2),
            // Its bolt's middle says which side of it is the outside.
            stem = rods.filter((q) => q.r <= d * 0.56 && q.len > d * 1.5 && Math.abs(dot(col(q.spot.R, 2), way)) > 0.99).sort((p, q) => len(sub(p.spot.t, r.spot.t)) - len(sub(q.spot.t, r.spot.t)))[0];
          if (!stem) return [];
          const out = mul(way, dot(sub(r.spot.t, stem.spot.t), way) < 0 ? -1 : 1),
            face = add(r.spot.t, mul(out, -r.len / 2));
          let deep = 0;
          for (let k = 0; k < 12; k++) {
            const rim = add(face, add(mul(col(r.spot.R, 0), r.r * 0.95 * Math.cos(k * 0.5236)), mul(col(r.spot.R, 1), r.r * 0.95 * Math.sin(k * 0.5236))));
            // It may start in the open and run into the wood further out.
            let met = false;
            for (let z = 0.1; z < 40; z += 0.2) {
              const wet = inside(C, add(rim, mul(out, z)));
              if (wet) deep = Math.max(deep, z);
              if (!wet && (met || z > r.len)) break;
              met ||= wet;
            }
          }
          if (deep < 0.8) return [];
          return [{ ...lined(turned(back, sub(add(face, mul(out, (deep + 1) / 2)), here.t)), turned(back, out)), len: deep + 1, mm: bitFor(r.r * 2 + 1) }];
        });
    });
}
/** How deep holes go into a part before they stop, mm, or nothing if they come out at the other side. */
function blind(b: Built, i: number, l: Bore[]): number | undefined {
  const C = meshOf(b, i),
    here = spotOf(b, b.m.items[i]);
  let deep = 0;
  for (const h of l) {
    const at = (z: number) => inside(C, add(here.t, turned(here.R, add(h.at, mul(h.way, z)))));
    if (!at(h.len / 2 + 0.6) && !at(-h.len / 2 - 0.6)) return;
    let run = 0;
    for (let z = 0.25 - h.len / 2; z < h.len / 2; z += 0.5) if (at(z)) run += 0.5;
    deep = Math.max(deep, run);
  }
  return Math.ceil(deep) || undefined;
}
/** The room each `by` that turns takes up on its way round, with `mm` to spare, where it comes near this part. In the part's own frame. */
function sweeps(b: Built, i: number, x: { by: string; mm: number }): Bore[] {
  const { items } = b.m,
    here = spotOf(b, items[i]),
    back = flip(here.R),
    C = meshOf(b, i),
    own = b.m.links[items[i].link];
  return items.flatMap((by, n): Bore[] => {
    const l = b.m.links[by.link];
    if (by.type !== x.by) return [];
    if (own?.joint === "hinge" && by.link !== items[i].link) return hollows(b, i, n, x.mm);
    if (l?.joint !== "hinge") return [];
    const at = b.rest[by.link].at,
      way = unit(turned(b.rest[by.link].turn, l.axis)),
      A = meshOf(b, n);
    let [lo, hi, r] = [Infinity, -Infinity, 0];
    for (let k = 0; k < A.p.length; k += 3) {
      const v = sub([A.p[k], A.p[k + 1], A.p[k + 2]], at),
        z = dot(v, way);
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
      r = Math.max(r, len(sub(v, mul(way, z))));
    }
    const mid = add(at, mul(way, (lo + hi) / 2)),
      half = Math.hypot(r + x.mm, (hi - lo) / 2 + x.mm);
    if ([0, 1, 2].some((k) => C.lo[k] > mid[k] + half || C.hi[k] < mid[k] - half)) return [];
    return [{ ...lined(turned(back, sub(mid, here.t)), turned(back, way)), len: near(hi - lo + x.mm * 2), mm: near((r + x.mm) * 2) }];
  });
}
/** The hollows a part that turns needs in its ends, so that something standing still in front of them clears it: one round hollow in each end, in the part's own frame. */
function hollows(b: Built, i: number, n: number, mm: number): Bore[] {
  const { items } = b.m,
    here = spotOf(b, items[i]),
    back = flip(here.R),
    rest = b.rest[items[i].link],
    way = unit(turned(rest.turn, b.m.links[items[i].link].axis)),
    seen = (m: Mesh) => {
      const out: { z: number; r: number }[] = [];
      for (let k = 0; k < m.p.length; k += 3) {
        const v = sub([m.p[k], m.p[k + 1], m.p[k + 2]], rest.at),
          z = dot(v, way);
        out.push({ z, r: len(sub(v, mul(way, z))) });
      }
      return out;
    },
    own = seen(meshOf(b, i)),
    [lo, hi, wide] = [Math.min(...own.map((q) => q.z)), Math.max(...own.map((q) => q.z)), Math.max(...own.map((q) => q.r))],
    by = seen(meshOf(b, n)).filter((q) => q.z > lo - mm && q.z < hi + mm && q.r < wide);
  return [-1, 1].flatMap((side): Bore[] => {
    const l = by.filter((q) => (q.z > (lo + hi) / 2 ? 1 : -1) === side);
    if (!l.length) return [];
    const r = Math.max(...l.map((q) => q.r)) + mm,
      end = side < 0 ? Math.max(...l.map((q) => q.z)) + mm : Math.min(...l.map((q) => q.z)) - mm,
      out = side < 0 ? lo - 1 : hi + 1;
    if (r > wide * 0.9 || (end - out) * side > 0) return [];
    return [{ ...lined(turned(back, sub(add(rest.at, mul(way, (end + out) / 2)), here.t)), turned(back, way)), len: near(Math.abs(end - out)), mm: near(r * 2) }];
  });
}
/** The walls of part `n` that stand round `by`, in the part's own frame. */
function wallsRound(b: Built, n: number, by: number, way: Axis): Wall[] {
  const { items } = b.m,
    it = items[by],
    here = spotOf(b, items[n]),
    back = flip(here.R),
    there = spotOf(b, it),
    k = { x: 0, y: 1, z: 2 }[way],
    line: Vec = [there.R[k], there.R[k + 3], there.R[k + 6]],
    // A panel part has a rim that stops on the panel. Only what goes through it counts.
    slim = it.how === "buy" && !threadOf(it).d ? it.bits.map((q) => neck(q.s)) : [],
    at = slim.findIndex((q) => q),
    A = at >= 0 ? meshOf(b, by, [at], slim[at]) : meshOf(b, by, it.how === "buy" ? undefined : [0]),
    C = meshOf(b, n);
  // Only the stem of a bolt sits in its hole. The head and the nut are out in the open.
  const rods = it.how === "buy" && threadOf(it).d ? stems(b, it, threadOf(it).d * 1.15) : [],
    inHole = (p: Vec, w: Vec) =>
      rods.some((r) => {
        const v: Vec = [r.spot.R[2], r.spot.R[5], r.spot.R[8]],
          d = sub(p, r.spot.t);
        return Math.abs(dot(w, v)) < 0.3 && Math.abs(dot(d, v)) < r.len / 2 && len(sub(d, mul(v, dot(d, v)))) < r.r + 0.1;
      }),
    step = (m: Mesh) => Math.min(4, Math.max(0.4, Math.min(...[0, 1, 2].map((q) => m.hi[q] - m.lo[q])) / 5)),
    // Looked at from both sides: a thin lid is easy to miss from the tin it's in.
    seen = [...facing(A, C, 3, rods.length ? Math.max(0.4, rods[0].r / 2) : step(A)).map((q) => ({ p: add(q.p, mul(q.n, q.g)), w: q.w, by: q.p })), ...facing(C, A, 3, step(C)).map((q) => ({ p: q.p, w: q.n, by: add(q.p, mul(q.n, q.g)) }))];
  return seen.filter((q) => (rods.length ? inHole(q.by, q.w) : Math.abs(dot(q.w, line)) < 0.3)).map((q) => ({ p: turned(back, sub(q.p, here.t)), w: turned(back, q.w) }));
}

/** Machines that have had their changes. Building the same one again mustn't make them twice. */
const already = new WeakSet<Built["m"]>();
/** Cuts and moves what's asked for, writes down what somebody has to do for it, and says which parts changed. */
export function reshape(kernel: Kernel, b: Built, list: Reshape[], restOf: (l: Link[]) => Built["rest"]): number[] {
  const { items } = b.m,
    done = new Set<number>(),
    told: Told[] = [],
    bores = new Map<string, Bore[]>(),
    old = new Map<number, Solid>(),
    bored = new Set<number>(),
    other = new Set<number>();
  if (already.has(b.m)) return [];
  already.add(b.m);
  for (const x of list) {
    if (x.do !== "thicken") continue;
    // Two of the same are printed from one drawing, so they get the same shape.
    const same = new Map<string, Solid>();
    items.forEach((it, i) => {
      if (!thickens(it, x.on) || !canThicken(it.bits[0].s)) return;
      const key = JSON.stringify(it.bits[0].s),
        s = same.get(key) ?? stouter(kernel, b, i, x.mm, restOf);
      same.set(key, s);
      it.bits[0] = { ...it.bits[0], s };
      it.note = `${ended(it.note)}${x.mm} mm thicker all round than it was first drawn, to take its load.`;
      done.add(i);
    });
  }
  for (const x of list) if (x.do === "lay") for (const it of items) if (canLay(it, x.on)) it.note = `${ended(it.note)}Print it ${LIES[x.lay]}, ${x.why ? "which takes the fewest supports" : "so the pull runs along its layers and not between them"}.`;
  // A shorter bolt first, once for each kind: what's cut for it goes by where its nut is now.
  const short = new Set<string>();
  for (const x of list)
    if ((x.do === "sink" || x.do === "flush") && !short.has(x.by)) {
      short.add(x.by);
      items.forEach((it, i) => {
        if (it.type !== x.by || it.how !== "buy") return;
        it.bits = it.bits.map((q) => ({ ...q, s: x.do === "sink" ? shorter(q.s, threadOf(it).d, x.mm, x.head) : deeper(q.s, threadOf(it).d, x.mm) }));
        done.add(i);
      });
      if (x.do === "sink") renamed(b, x.by, x.mm);
    }
  for (const x of [...list].sort((p, q) => ORDER.indexOf(p.do) - ORDER.indexOf(q.do))) {
    if (x.do === "thicken" || x.do === "lay") continue;
    items.forEach((it, i) => {
      if (it.type !== x.on || it.own || (x.do !== "away" && x.do !== "hang" && !isMade(it) && !(x.do === "hole" && it.how === "buy") && !(x.do === "room" && isFoam(it)))) return;
      const was = it.bits[0].s,
        set = (s: Solid) => {
          if (s === was) return;
          if (!old.has(i)) old.set(i, was);
          it.bits[0] = { ...it.bits[0], s };
          done.add(i);
          if (x.do === "hole" || x.do === "cross" || x.do === "match" || x.do === "sink" || x.do === "flush" || x.do === "seat") bored.add(i);
          else other.add(i);
        };
      if (x.do === "hole" || x.do === "cross" || x.do === "match") {
        const l = x.do === "hole" ? boresIn(b, it, x) : x.do === "cross" ? crossesIn(b, i, x) : stopsOn(b, i, x.by, x.mm);
        if (!l.length) return;
        bores.set(it.key, [...(bores.get(it.key) ?? []), ...l]);
        const cuts = l.map((r) => put(rod(r.mm / 2, r.len, "z", [0, 0, 0], 48), r.at, r.turn)),
          deep = blind(b, i, l);
        set(trimmed(was, ...cuts));
        // A bought thing can be drawn in several pieces, and the drill goes through them all.
        if (it.how === "buy") it.bits = it.bits.map((q, n) => (n ? { ...q, s: trimmed(q.s, ...cuts) } : q));
        told.push({ x, i, run: Math.max(...l.map((h) => h.len)) - 2, deep: x.do === "hole" && items.some((q) => q.type === x.by && threadOf(q).d) ? undefined : deep });
      } else if (x.do === "sink" || x.do === "flush") {
        const l = recesses(b, i, x);
        if (!l.length) return;
        bores.set(it.key, [...(bores.get(it.key) ?? []), ...l]);
        set(trimmed(was, ...l.map((r) => put(rod(r.mm / 2, r.len, "z", [0, 0, 0], 48), r.at, r.turn))));
        told.push({ x, i, bore: l[0] });
      } else if (x.do === "seat") {
        // A nut on a washer makes two at one spot. The wider one does for both.
        const l = seatsIn(b, i, x.by);
        if (!l.length) return;
        bores.set(it.key, [...(bores.get(it.key) ?? []), ...l]);
        set(trimmed(was, ...l.map((r) => put(rod(x.mm / 2, r.len, "z", [0, 0, 0], 48), r.at, r.turn))));
        told.push({ x, i });
      } else if (x.do === "gap") {
        const walls = items.flatMap((by, n) => (by.type === x.by && by.link === it.link && n !== i ? wallsRound(b, i, n, x.way) : []));
        if (!walls.length) return;
        const got = nudged(was, walls, x.mm / 2);
        if (!got.hits) return;
        set(got.s);
        told.push({ x, i, wide: got.wide, sides: got.sides });
      } else if (x.do === "room") {
        const long = len(sub(b.bulk[i].hi, b.bulk[i].lo)),
          // One that comes out by itself needs no way cut for it.
          stuck = (n: number) => touching(meshOf(b, i), meshOf(b, n), 0) && !wayIn(kernel, b, i, n).free,
          away = items.flatMap((by, n) => (by.type === x.by && by.link === it.link && n !== i ? seenFrom(b, it, by, x.mm).map((q) => (x.way && stuck(n) ? swept(q, mul(vecOf(x.way), long)) : q)) : []));
        if (!away.length) return;
        set(trimmed(was, ...away));
        told.push({ x, i });
      } else if (x.do === "clear") {
        const l = sweeps(b, i, x);
        if (!l.length) return;
        set(trimmed(was, ...l.map((r) => put(rod(r.mm / 2, r.len, "z", [0, 0, 0], 64), r.at, r.turn))));
        told.push({ x, i, bore: l[0] });
      } else if (x.do === "thick") {
        set(x.side === "out" ? fatter(was, x.mm) : thicker(was, x.mm));
        told.push({ x, i });
      } else if (x.do === "away") {
        const to = clearOf(b, i, x);
        if (!to) return;
        it.at = add(it.at, turned(flip(b.rest[it.link].turn), mul(to, x.mm)));
        done.add(i);
        told.push({ x, i });
      } else if (x.do === "hang") {
        const to = items.flatMap((by, n) => (by.type === x.by && by.link === it.link && n !== i ? (hung(b, i, n) ?? []) : []))[0];
        if (!to) return;
        it.at = flat(to.at);
        it.turn = flat(to.turn);
        done.add(i);
        // A rope tied to it gives: it goes round it wherever it hangs.
        items.forEach((q, n) => {
          if (q.how !== "buy" || q.own || q.link !== it.link || !q.bits.every((y) => y.shine === "cloth") || !touching(meshOf(b, n), meshOf(b, i), 30)) return;
          const round = seenFrom(b, q, it, 0.3);
          q.bits = q.bits.map((y) => ({ ...y, s: trimmed(y.s, ...round) }));
          done.add(n);
        });
        told.push({ x, i });
      } else if (items.some((by) => by.type === x.by)) {
        // A hole that's going to be reamed is drawn the size of the reamer, or the drawing says one size and the step another.
        const to = x.do === "fill" && x.with === "ream" && x.mm ? reamedTo(b, i, x.by, x.mm) : undefined;
        if (to) {
          set(to);
          it.note = `${ended(it.note)}The ${size(x.mm!)} mm hole is finished with a reamer.`;
        }
        told.push({ x, i });
      }
    });
  }
  if (told.length) {
    if (bores.size) {
      const own = b.m.finds;
      b.m.finds = (q, e) => {
        const l = own?.(q, e) ?? [];
        return [...l, ...drilled(q, l, bores)];
      };
    }
    tellAll(b, told);
    for (const i of other) bored.delete(i);
    apart(b, done, old, bores, bored, told);
  }
  return [...done];
}
/** This part's shape with the hole round `by`'s shaft exactly `mm` across. The part turns with the shaft, so the two are seldom on one link. Nothing if there's no such hole. */
function reamedTo(b: Built, i: number, by: string, mm: number): Solid | undefined {
  const { items } = b.m,
    was = items[i].bits[0].s;
  for (const way of ["z", "x", "y"] as const) {
    const walls = items.flatMap((q, n) => (q.type === by && n !== i ? wallsRound(b, i, n, way) : [])),
      // Moving it by next to nothing tells how wide it is.
      wide = walls.length ? nudged(was, walls, -0.001).wide?.[0] : undefined;
    if (wide && Math.abs(wide - mm) < mm * 0.15) return nudged(was, walls, (mm - wide) / 2).s;
  }
  return undefined;
}
/** An outline with every side `g` further out, or in if it's under nought. For one that's spun round, `spun`, what lies on the middle line stays there. */
function widened(line: V2[], g: number, spun = false): V2[] {
  const n = line.length,
    way = Math.sign(line.reduce((a, p, i) => a + p[0] * line[(i + 1) % n][1] - line[(i + 1) % n][0] * p[1], 0)) || 1,
    // Where each side is, once it's moved: the way it looks, and how far out it is.
    sides = line.map((p, i) => {
      const q = line[(i + 1) % n],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-6) return null;
      const out: V2 = [((q[1] - p[1]) / l) * way, (-(q[0] - p[0]) / l) * way];
      return { out, far: out[0] * p[0] + out[1] * p[1] + (spun && p[0] < 1e-6 && q[0] < 1e-6 ? 0 : g) };
    }),
    next = (i: number, by: number) => {
      for (let k = 0, j = i; k < n; k++, j = (j + by + n) % n) if (sides[j]) return sides[j]!;
      return { out: [1, 0] as V2, far: 0 };
    };
  return line.map((p, i): V2 => {
    const a = next((i + n - 1) % n, -1),
      b = next(i, 1),
      det = a.out[0] * b.out[1] - a.out[1] * b.out[0];
    // Two sides nearly in line meet a long way off, so the corner just goes straight out.
    if (Math.abs(det) < 0.2) return [Math.max(spun ? 0 : -1e9, p[0] + b.out[0] * g), p[1] + b.out[1] * g];
    return [Math.max(spun ? 0 : -1e9, (a.far * b.out[1] - b.far * a.out[1]) / det), (a.out[0] * b.far - b.out[0] * a.far) / det];
  });
}
/** The same shape, bigger all round, or smaller if `g` is under nought. */
const fatter = (s: Solid, g: number): Solid =>
  s.k === "spin"
    ? { ...s, line: widened(s.line, g, true) }
    : s.k === "plate"
      ? { ...s, line: widened(s.line, g), t: Math.max(0.1, s.t + 2 * g) }
      : s.k === "cut"
        ? { ...s, of: [fatter(s.of[0], g), ...s.of.slice(1)] }
        : s.k === "join" || s.k === "hull" || s.k === "both"
          ? { ...s, of: s.of.map((x) => fatter(x, g)) }
          : swell(s, g);
/** The same shape with less cut out of it, all the way round. Holes for screws stay as they are. */
const thicker = (s: Solid, by: number): Solid => (s.k === "cut" ? { ...s, of: [thicker(s.of[0], by), ...s.of.slice(1).map((x) => (slimmest(x) > 8 ? fatter(x, -by) : x))] } : (s.k === "join" || s.k === "edge") && s.of.length === 1 ? ({ ...s, of: [thicker(s.of[0], by)] } as Solid) : s);
const slimmest = (s: Solid): number => (s.k === "rod" ? Math.min(s.r, s.r2 ?? s.r) * 2 : s.k === "box" ? Math.min(...s.size) : s.k === "ball" ? s.r * 2 : "of" in s && s.of[0] ? slimmest(s.of[0]) : 1e9);
/** Which way a screw moves to be clear of the one it's drawn into: square to its own length, so it goes in as deep as it did. */
export function clearOf(b: Built, i: number, x: { by: string }): Vec | undefined {
  if (!threadOf(b.m.items[i]).d) return wayOut(b, i, x.by)?.to;
  const { items } = b.m,
    lineOf = (n: number) => {
      const l = items[n].bits.flatMap((q) => rodsOf(q.s, spotOf(b, items[n]))).sort((p, q) => q.len - p.len)[0],
        at = spotOf(b, items[n]).t;
      if (l) return { at: l.spot.t, way: [l.spot.R[2], l.spot.R[5], l.spot.R[8]] as Vec, half: l.len / 2, r: l.r };
      // Not a bar: its longest side, and half of what it is across.
      const { lo, hi } = b.bulk[n],
        size = [0, 1, 2].map((k) => hi[k] - lo[k]),
        k = size.indexOf(Math.max(...size)),
        { R } = spotOf(b, items[n]);
      return { at: add(at, turned(R, mul(add(lo, hi), 0.5))), way: [R[k], R[k + 3], R[k + 6]] as Vec, half: size[k] / 2, r: Math.max(...size.filter((_, q) => q !== k)) / 2 };
    },
    a = lineOf(i);
  let best: { d: number; to: Vec } | undefined;
  items.forEach((by, n) => {
    if (by.type !== x.by || by.link !== items[i].link || n === i) return;
    const c = lineOf(n);
    // The nearest spots on the two middle lines.
    let d = 1e9,
      p: Vec = a.at,
      q: Vec = c.at;
    for (let u = -1; u <= 1.001; u += 0.05) {
      const s = add(a.at, mul(a.way, u * a.half)),
        z = Math.max(-c.half, Math.min(c.half, dot(sub(s, c.at), c.way))),
        t = add(c.at, mul(c.way, z)),
        far = len(sub(s, t));
      if (far < d) [d, p, q] = [far, s, t];
    }
    if (d > a.r + c.r + 1) return;
    if (best && best.d <= d) return;
    const off = sub(p, q),
      square = sub(off, mul(a.way, dot(off, a.way))),
      // Two that run right through each other: go sideways to both.
      side = cross(a.way, c.way);
    best = { d, to: len(square) > 0.05 ? unit(square) : len(side) > 0.05 ? unit(side) : unit(cross(a.way, Math.abs(a.way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])) };
  });
  return best?.to;
}
/** The shortest way for a part to get clear of all of one other kind: which way, and how far. */
export function wayOut(b: Built, i: number, by: string): { to: Vec; far: number } | undefined {
  const { items } = b.m,
    A = meshOf(b, i),
    all = items.flatMap((q, n) => (q.type === by && q.link === items[i].link && n !== i && touching(A, meshOf(b, n), 0) ? [meshOf(b, n)] : []));
  let best: { to: Vec; far: number } | undefined;
  for (const C of all) {
    const wet = [...dots(A, close(A, C, 0.5), 3)].filter(({ p }) => inside(C, p)).slice(0, 300);
    if (!wet.length) continue;
    for (const k of [0, 1, 2])
      for (const s of [1, -1]) {
        const to: Vec = [0, 0, 0];
        to[k] = s;
        let far = 0;
        for (const { p } of wet) {
          let z = 0;
          while (z < 60 && inside(C, add(p, mul(to, z)))) z += 0.5;
          far = Math.max(far, z);
        }
        if (far < (best?.far ?? 40)) best = { to, far };
      }
  }
  return best;
}
/** What a part looks like, the same for two that are alike. A plain board with holes can be turned over or end for end, so those count as one. */
function looksOf(b: Built, i: number, was: Solid | undefined, holes: Bore[]): string {
  const { lo, hi } = b.bulk[i],
    plain = was?.k === "box" && holes.length > 0,
    mid = mul(add(lo, hi), 0.5),
    one = (f: Vec) =>
      holes
        .map((h) => {
          const at = sub(h.at, mid).map((v, k) => Math.round(v * f[k] * 10) / 10 + 0),
            way = h.way.map((v, k) => v * f[k]),
            s = Math.sign(way.find((v) => Math.abs(v) > 0.01) ?? 1);
          return JSON.stringify([at, way.map((v) => Math.round(v * s * 100) / 100 + 0), Math.round(h.len * 10) / 10, h.mm]);
        })
        .sort()
        .join();
  return plain
    ? JSON.stringify(was) +
        (
          [
            [1, 1, 1],
            [1, -1, -1],
            [-1, 1, -1],
            [-1, -1, 1],
          ] as Vec[]
        )
          .map(one)
          .sort()[0]
    : JSON.stringify(b.m.items[i].bits[0].s);
}
/** Two parts of one kind that aren't the same any more get a drawing each. */
function apart(b: Built, done: Set<number>, old: Map<number, Solid>, bores: Map<string, Bore[]>, drilled: Set<number>, told: Told[]) {
  const { items, steps } = b.m,
    first = (i: number) => JSON.stringify(old.get(i) ?? items[i].bits[0].s),
    // Some were drawn each in its own place from the start. Then the same changes leave them alike.
    changes = (i: number) => JSON.stringify([told.flatMap((t) => (t.i === i ? [t.x] : [])), (bores.get(items[i].key) ?? []).map((h) => h.mm).sort()]);
  for (const type of new Set([...done].map((i) => items[i].type))) {
    const groups = new Map<string, Item[]>(),
      drawn = new Set(items.flatMap((it, i) => (it.type === type && isMade(it) ? [first(i)] : [])));
    items.forEach((it, i) => {
      if (it.type !== type || !isMade(it)) return;
      const k = drawn.size > 1 ? changes(i) : looksOf(b, i, drilled.has(i) ? old.get(i) : undefined, bores.get(it.key) ?? []);
      groups.set(k, [...(groups.get(k) ?? []), it]);
    });
    if (groups.size < 2) continue;
    [...groups.values()]
      .sort((p, q) => q.length - p.length)
      .slice(1)
      .forEach((l, n) => {
        const next = `${type}-${"bcdefghijk"[n] ?? `v${n}`}`;
        for (const i of l) Object.assign(i, { kin: type, type: next, name: i.name.replace(/^([^,(]*?)(?=\s*(,|\(|$))/, `$1 ${"BCDEFGHIJK"[n] ?? n + 2}`) });
        for (const s of steps) if (s.items?.includes(type)) s.items = [...s.items, next];
      });
  }
}

// ---- what somebody has to do for it ----
type Told = { x: Reshape; i: number /** How wide a round one was, and is now. */; wide?: [number, number]; sides?: [number, number][] /** A recess, how wide and how deep. */; bore?: Bore /** How deep a hole goes, if it stops inside. */; deep?: number /** The longest hole of its kind, mm. */; run?: number };
const HOLES = "Make the holes and openings",
  /** How deep an 11 to 13 mm bit from a usual set gets, mm (DIN 338: 142 to 151 long, 94 to 101 of it flute). */ REACH = 100,
  /** Steps that cut things out. The drilling comes after the last of them. */ CUTTING = /^(cut|print|saw|drill|order|buy|pick|choose|collect|rip|plane|bore|mill|rout|mark)\b/i,
  plain = (i: Item) => i.name.split(",")[0].replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase()),
  size = (v: number) => String(Math.round(v * 100) / 100),
  /** "an 11", but "a 13". */ a = (v: number) => (/^(8|11(\D|$)|18(\D|$))/.test(size(v)) ? `an ${size(v)}` : `a ${size(v)}`),
  and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`),
  /** A printer or a laser works from the file, so the change is made already. */ byHand = (i: Item) => i.how !== "print" && !(i.how === "cut" && !/^(ply|mdf|pine|softwood|oak|walnut|cedar|bamboo|glass|stone|concrete)$/.test(i.mat ?? ""));
/** What to buy for each filler, and what to do with it. Prices are rough. */
const FILLERS: Record<Filler, { name: string; price: number; why: (by: string, on: string) => string; title: string; text: (by: string, on: string, mm?: number) => string }> = {
  compound: {
    name: "Bearing retaining compound, 10 ml",
    price: 9,
    why: (by, on) => `holds the ${by} in the ${on}, where the hole is a hair too wide to grip`,
    title: "Set the bearings",
    text: (by, on) => `Before you push the ${by} into the ${on}, wipe the bearing and its hole clean with alcohol. Put a thin ring of retaining compound round the outside of the bearing, none near its balls. Push it in, wipe off what squeezes out and leave it a day.`,
  },
  epoxy: {
    name: "Epoxy glue, two tubes, slow setting",
    price: 6,
    why: (by, on) => `holds the ${by} in the ${on}, where the hole is a hair too wide to grip`,
    title: "Set the bearings",
    text: (by, on) =>
      `Before you push the ${by} into the ${on}, wipe the bearing's outside clean with alcohol. Rub a thin smear of epoxy round the inside of the hole, and none on the bearing's flat faces: glue in the balls ruins it. Push it in square, wipe off what squeezes out, and turn the middle ring to be sure it spins. Leave it a day.`,
  },
  ream: {
    name: "Hand reamer",
    price: 10,
    why: (by, on) => `makes the hole in the ${on} exactly the size of the ${by}'s shaft`,
    title: "Ream the hole for the shaft",
    text: (by, on, mm = 0) => `Drill the hole for the ${by}'s shaft ${size(mm - 0.2)} mm. Then turn ${a(mm)} mm hand reamer through the ${on}, always clockwise, with a drop of oil. The shaft should slide in without any wobble.`,
  },
  shim: {
    name: "Shim washers for M3 screws, mixed, 0.1 to 1 mm thick",
    price: 5,
    why: () => "fill the gaps the steps tell you about, so the screws don't bend the parts",
    title: "Take up the gaps",
    text: (by, on, mm = 0) =>
      /\b(standoff|spacer|post)$/i.test(by) ? `Put ${size(mm)} mm of shim washers under each ${by} on the ${on} before you screw it down.` : `Put ${size(mm)} mm of shim washers on the pivot screw of the ${on}, on the side without the servo's horn. Add or take out a thin one until it swings freely and doesn't rock.`,
  },
  measure: {
    name: "",
    price: 0,
    why: () => "",
    title: "Measure before you cut the rest",
    text: (by, _on, mm = 1) =>
      `Put together what the ${by} goes into first. Measure the space for it in three places, front, middle and back. Then cut the ${by} ${size(mm)} mm narrower than the smallest of the three, whatever the drawing says, so leave its parts uncut until then. Nobody saws a whole cabinet to the millimetre.`,
  },
  tape: {
    name: "Cloth tape, 0.3 mm thick, one roll",
    price: 4,
    why: (by, on) => `takes up the slack between the ${by} and the ${on}`,
    title: "Snug up the lid",
    text: (by, on) => `Put the ${by} and the ${on} together and feel how loose they are. Stick a strip of cloth tape along the edge of the ${by}, where the two touch, and try again. Add strips until it stays on by itself and still slides off.`,
  },
};
/** How thick a cord is, mm, or 0 if it isn't one: the same round slice all the way along. */
function cordOf(i: Item): number {
  const wide = (s: Solid): number[] => {
    if ("of" in s) return s.of.flatMap(wide);
    if (s.k !== "loft") return [];
    return s.rings.map((r) => {
      const mid = mul(
        r.reduce<Vec>((p, q) => add(p, q), [0, 0, 0]),
        1 / r.length,
      );
      return (r.reduce((p, q) => p + len(sub(q, mid)), 0) / r.length) * 2;
    });
  };
  const l = i.bits.flatMap((q) => wide(q.s));
  return l.length && Math.max(...l) < 25 && Math.max(...l) < Math.min(...l) * 1.3 ? Math.max(...l) : 0;
}
/** Puts right the sizes the words already gave, and adds what they never said. */
function tellAll(b: Built, told: Told[]) {
  const { items, steps, extras } = b.m,
    spoken = new Map<string, Set<string>>(),
    lines = new Map<string, { on: Item; say: string[] }>(),
    say = (on: Item, t: string) => {
      const l = lines.get(on.type) ?? { on, say: [] };
      if (!l.say.includes(t)) l.say.push(t);
      lines.set(on.type, l);
    },
    // A usual set of bits stops at 13 mm, and has no flat ones.
    bit = (name: string, why: string) => {
      if (!extras.some((q) => q.name === name)) extras.push({ name, qty: 1, price: 5, why });
    },
    // One for each size, long enough for the deepest hole.
    longBit = (mm: number, far: number, why: string) => {
      const name = `Long drill bit, ${size(mm)} mm`,
        had = extras.find((q) => q.name.startsWith(name)),
        short = extras.findIndex((q) => q.name === `Drill bit, ${size(mm)} mm`);
      if (short >= 0) extras.splice(short, 1);
      if (Number(/(\d+) mm deep/.exec(had?.name ?? "")?.[1] ?? 0) >= far) return;
      const next = { name: `${name}, to drill ${far} mm deep`, qty: 1, price: 10, why };
      if (had) Object.assign(had, next);
      else extras.push(next);
    };
  for (const { x, i, wide, sides, bore, run = 0, deep: stops } of told) {
    if (x.do === "away" || x.do === "hang") {
      place(b, items[i], x);
      continue;
    }
    const on = items[i],
      by = "by" in x ? items.find((q) => q.type === x.by) : undefined;
    if (x.do === "hole" && by) {
      const d = Number(/\bM(\d+(?:\.\d+)?)/.exec(by.name)?.[1]) || 0,
        what = d ? `the M${d} ${/bolt/i.test(by.name) ? "bolt" : /hanger/i.test(by.name) ? "hanger" : "screw"}` : `the ${plain(by)}`,
        // Its steps are put right once, for all the parts it goes through.
        key = `${x.by} ${x.mm}`,
        known =
          spoken.get(key) ??
          retold(
            b,
            by,
            d,
            x.mm,
            told.flatMap((t) => (t.x.do === "hole" && t.x.by === x.by && t.x.mm === x.mm ? [items[t.i].type] : [])),
          );
      spoken.set(key, known);
      // Parts that are clamped and drilled in one go need a bit that reaches through them all.
      const far = d && known.has(on.type) ? Math.max(run, ...by.bits.flatMap((q) => boltsIn(q.s, d, spotOf(b, by))).map((q) => q.grip)) : run;
      if (byHand(on) && far > REACH) longBit(x.mm, Math.ceil(far / 10) * 10, `for the holes that ${what} goes through. A usual one is too short`);
      else if (byHand(on) && x.mm > 13 && !extras.some((q) => q.name.startsWith(`Long drill bit, ${size(x.mm)} mm`))) bit(`Drill bit, ${size(x.mm)} mm`, `for the holes that ${what} goes through`);
      if (byHand(on) && !known.has(on.type)) say(on, stops ? `${a(x.mm)} mm hole ${stops} mm deep for each ${plain(by)}` : `${a(x.mm)} mm hole right through for each place ${what} passes`);
    } else if (x.do === "cross" && by) {
      if (byHand(on)) say(on, `${a(x.mm)} mm hole ${stops ? `${stops} mm deep in from the side` : "right through from the side"} for each barrel nut. It has to meet the end of the hole for the ${plain(by).replace(/ and .*/, "")}, so mark both from the drawing`);
      if (byHand(on) && x.mm > 13) bit(`Drill bit, ${size(x.mm)} mm`, "for the barrel nuts");
    } else if (x.do === "clear" && by && bore) {
      if (byHand(on)) say(on, `a round hollow ${size(bore.mm)} mm across beside the ${plain(by)}, ${size(x.mm)} mm clear of it all the way round, as its drawing shows`);
    } else if ((x.do === "sink" || x.do === "flush") && by && bore) {
      const { lo, hi } = b.bulk[i],
        k = bore.way.findIndex((q) => Math.abs(q) > 0.9),
        // As deep as it goes in from the outside.
        part = x.do === "flush" || x.head ? "head" : "nut",
        deep = k < 0 ? x.mm : Math.min(bore.len, (bore.at[k] > (lo[k] + hi[k]) / 2 ? hi[k] - bore.at[k] : bore.at[k] - lo[k]) + bore.len / 2);
      say(on, `a round recess ${size(bore.mm)} mm across and ${size(Math.round(deep))} mm deep for the ${plain(by)}'s ${part}, with a flat drill bit, before the hole through the middle of it`);
      if (byHand(on)) bit(`Flat drill bit, ${size(bore.mm)} mm`, `for the recesses that the ${plain(by)}'s ${part} sits in`);
      place(b, by, x);
    } else if (x.do === "seat" && by && STANDS.test(by.type)) {
      if (byHand(on)) say(on, `a round flat ${size(x.mm)} mm across where each ${plain(by)} stands, just deep enough for it to stand flat`);
    } else if (x.do === "seat" && by && byHand(on)) {
      say(on, `a round flat ${size(x.mm)} mm across, with a flat drill bit, wherever a head or washer of the ${plain(by)} would sit crooked. Go just deep enough for it to touch all the way round, and cut it before the hole through its middle`);
      bit(`Flat drill bit, ${size(x.mm)} mm`, `for the flats that the ${plain(by)}'s washers sit on`);
    } else if (x.do === "match" && by && byHand(on)) say(on, `${a(x.mm)} mm hole right through behind each screw hole in the ${plain(by)}. Clamp the two together and use that hole as the guide`);
    else if (x.do === "gap" && by) {
      const known = wide && resized(b, wide);
      if (!byHand(on) || known) continue;
      const now = wide ? size(wide[1]) : sides?.length ? sides.map((q) => size(q[1])).join(" × ") : "",
        // More room, and yet it got smaller: it's the one that goes in.
        goesIn = (wide ?? sides?.[0] ?? [0, x.mm]).reduce((p, q) => q - p) * x.mm < 0,
        // Nobody can saw or snip to a tenth of a millimetre. They can take a little off and try it.
        fine = Math.abs(x.mm) >= 0.5 ? "" : goesIn ? ". Cut it a little big, then file or sand it down until it just goes in" : `. Cut it a little small, then file or sand it out until the ${plain(by)} just goes through`;
      if (!now) say(on, `the opening for the ${plain(by)} has to be exactly the size on its drawing`);
      else say(on, `${goesIn ? `${now} mm across where it goes into the ${plain(by)}` : `${wide && wide[1] <= 25 ? "the hole" : "the opening"} for the ${plain(by)} ${now} mm across`}${fine}`);
    } else if (x.do === "room" && by && isFoam(on)) say(on, `a hollow for the ${plain(by)}, cut from the back with a sharp knife`);
    else if (x.do === "room" && by && byHand(on) && cordOf(by)) say(on, `a hole or a groove ${size(Math.ceil((cordOf(by) + x.mm * 2) * 2) / 2)} mm wide for the ${plain(by)}, where its drawing shows it`);
    else if (x.do === "room" && by && byHand(on)) say(on, `cut away what's in the way of the ${plain(by)}, ${size(x.mm)} mm clear all round${x.way ? ", right out to the side it goes in from" : ""}, as its drawing shows`);
    else if (x.do === "fill" && by) {
      const f = FILLERS[x.with],
        // The same thing done to several parts is said once.
        all = told.filter((t) => t.x.do === "fill" && t.x.with === x.with && t.x.by === x.by && t.x.mm === x.mm).map((t) => plain(items[t.i])),
        words = [x.with === "measure" ? plain(by).replace(/ .*/, "") : plain(by), and([...new Set(all)])] as const,
        // Washers have to go over the screw: a standoff's name says which.
        thread = STANDS.test(by.type) ? /\bM\d+(\.\d+)?/.exec(by.name)?.[0] : undefined,
        name = x.with === "ream" && x.mm ? `${f.name}, ${size(x.mm)} mm, H7` : x.with === "shim" && thread ? f.name.replace("M3", thread) : f.name;
      if (name && !extras.some((q) => q.name === name)) extras.push({ name, qty: 1, price: f.price, why: f.why(...words) });
      // The bit for it has to leave the reamer a little to take off, and a usual set goes up in halves.
      if (x.with === "ream" && x.mm && Math.abs(x.mm * 2 - 0.4 - Math.round(x.mm * 2 - 0.4)) > 0.02) {
        const bit = `Metal drill bit, ${size(x.mm - 0.2)} mm`;
        if (!extras.some((q) => q.name === bit)) extras.push({ name: bit, qty: 1, price: 3, why: `for the hole you ream to ${size(x.mm)} mm. A usual set goes up in halves and hasn't got one` });
      }
      if (!steps.some((q) => q.text.includes(f.text(...words, x.mm)))) {
        // Before the first step that puts the two together, but after they're cut out.
        const last = beforeJoining(steps, [by.type, on.type]) - 1,
          after = steps.slice(last + 1),
          names = (q: { items?: string[]; text: string }) => q.items?.includes(by.type) || new RegExp(`\\b${words[0].split(" ").pop()}s?\\b`, "i").test(q.text),
          // What's measured is put together first, so it goes just before the other part's own step.
          to = x.with === "shim" && !STANDS.test(by.type) ? after.findIndex((q) => q.items?.includes(on.type)) : x.with === "measure" ? after.findIndex(names) : after.findIndex((q) => names(q) || q.items?.includes(on.type)),
          first = to < 0 ? -1 : last + 1 + to;
        // A step that presses it in already gets this added. A step of its own before that one could come before the bearing's washed.
        if ((x.with === "shim" && first >= 0) || ((x.with === "compound" || x.with === "epoxy") && first >= 0 && /\b(press|push|tap)\b/i.test(steps[first].text))) steps[first].text = `${steps[first].text} ${f.text(...words, x.mm)}`;
        // How loose a lid is can only be felt once it's made: that's after the step the two are built in.
        else steps.splice(x.with === "tape" ? after.findIndex((q) => q.items?.includes(by.type)) + last + 2 : first < 0 ? last + 1 : first, 0, { title: f.title, text: f.text(...words, x.mm), items: [by.type] });
      }
    }
  }
  if (!lines.size) return;
  // Parts that get the same thing done go in one sentence.
  const same = new Map<string, { on: string; say: string[] }>(),
    each = new Map<string, string[]>();
  for (const l of lines.values()) for (const t of l.say) each.set(t, [...new Set([...(each.get(t) ?? []), plain(l.on)])]);
  for (const [t, on] of each) {
    const k = and(on);
    same.set(k, { on: k, say: [...(same.get(k)?.say ?? []), t] });
  }
  const text = [...same.values()].map((l) => `In the ${l.on}: ${l.say.join(". Also ")}.`),
    had = steps.find((s) => s.title === HOLES);
  if (had) {
    for (const t of text) if (!had.text.includes(t)) had.text = `${had.text} ${t}`.trim();
    had.items = [...new Set([...(had.items ?? []), ...lines.keys()])];
  } else {
    steps.splice(beforeJoining(steps, [...lines.keys()]), 0, { title: HOLES, text: `Mark each one from the part's drawing. ${text.join(" ")}`, items: [...lines.keys()] });
  }
}
/** Where a step goes that has to be done before any of these parts are put together. Cutting cloth later on doesn't count. */
function beforeJoining(steps: Built["m"]["steps"], types: string[]) {
  const first = steps.findIndex((s) => !CUTTING.test(s.title) && s.items?.some((t) => types.includes(t)));
  return first < 0 ? steps.findLastIndex((s) => CUTTING.test(s.title)) + 1 : first;
}
/** A bolt's new length, wherever its old one was written. */
function renamed(b: Built, type: string, by: number) {
  const one = b.m.items.find((q) => q.type === type),
    long = Number(/M\d+ × (\d+)/.exec(`${one?.name} ${one?.size}`)?.[1]);
  if (!one || !long) return;
  const d = threadOf(one).d,
    now = Math.ceil((long - by) / 10) * 10, // the next length the shops have
    fix = (t: string) => t.replaceAll(`M${d} × ${long} mm`, `M${d} × ${now} mm`).replaceAll(new RegExp(`M${d} ?x ?${long}\\b`, "g"), `M${d} x ${now}`);
  for (const q of b.m.items) if (q.type === type) Object.assign(q, { name: fix(q.name), ...(q.size ? { size: fix(q.size) } : {}), ...(q.search ? { search: fix(q.search) } : {}), ...(q.fix ? { fix: fix(q.fix) } : {}) });
}
/** A bought part that goes somewhere else than it used to: the step that fits it says so. */
function place(b: Built, on: Item, x: Reshape & { do: "away" | "hang" | "sink" | "flush" }) {
  const { items, steps } = b.m,
    by = items.find((q) => q.type === (x.do === "sink" || x.do === "flush" ? x.on : x.by) && q !== on);
  if (!by) return;
  const [one, other] = [plain(on), plain(by)],
    t =
      x.do === "flush"
        ? `The ${one}'s head goes down in the recess in the ${other}.`
        : x.do === "sink"
          ? x.head
            ? `Put the ${one} in from the ${other}'s side, with its head down in the recess and its nut at the other end.`
            : `The ${one}'s nut goes down in the recess in the ${other}. Do it up with a socket.`
          : x.do === "hang"
            ? `Hang the ${one} at right angles to the ${other}, as the drawing shows.`
            : `Keep each of the ${one}s clear of the ${on.type === by.type ? "next one" : `${other}s`}, as the drawing shows.`,
    noun = one.split(" ").pop()!,
    fits = steps.filter((q) => !CUTTING.test(q.title)),
    to = fits.find((q) => q.items?.includes(on.type)) ?? fits.find((q) => new RegExp(`\\b${noun}`, "i").test(q.text)) ?? fits.find((q) => q.items?.includes(by.type) || new RegExp(`\\b${other.split(" ").pop()}`, "i").test(q.text));
  if (to && !to.text.includes(t)) to.text = `${to.text} ${t}`;
}
/** Steps and notes that give the old size of a round hole get the new one. Says whether any did. */
function resized(b: Built, [was, now]: [number, number]): boolean {
  let hit = false;
  const fix = (t: string) =>
    t.replace(/(\d+(?:\.\d+)?)(?= mm)/g, (n) => {
      if (Math.abs(+n - was) > 0.051 && Math.abs(+n - now) > 0.051) return n;
      hit = true;
      return size(now);
    });
  for (const q of b.m.steps) if (/\bdrill|\bholes?\b|\bbore/i.test(q.text)) q.text = fix(q.text);
  for (const q of b.m.items) if (isMade(q) && q.note && /\bdrill|\bholes?\b|\bbore/i.test(q.note)) q.note = fix(q.note);
  return hit;
}
/** Steps and notes that already say what to drill for this bolt get the right size. `on` is every kind of part it goes through. Hands back the kinds of part they speak of. */
function retold(b: Built, by: Item, d: number, mm: number, on: string[]): Set<string> {
  const { items, steps } = b.m,
    out = new Set<string>(),
    fix = (t: string) => t.replace(/(\d+(?:\.\d+)?)(?= mm (?:clearance )?(?:holes?|drill|bit)\b)/gi, (n) => (d && +n >= d * 0.95 && +n <= d * 1.4 ? size(mm) : n)).replace(/(\bdrill(?: them| it)? )(\d+(?:\.\d+)?)(?= mm)/gi, (all, a, n) => (d && +n >= d * 0.95 && +n <= d * 1.4 ? `${a}${size(mm)}` : all));
  for (const i of items) if (i.type === by.type && i.fix) i.fix = fix(i.fix);
  for (const s of steps) {
    // Many a step says "clamp them, drill 8 mm holes and bolt them" without naming the bolt. It's about this one if the parts and the size are right.
    const bare = /\bdrill/i.test(s.text) && !/\d mm (?:clearance )?(?:hole|drill|bit)|drill \d/i.test(s.text),
      mine = d > 0 && /\bbolt/i.test(s.text) && !/\b(dowel|peg|M\d)/i.test(s.text) && on.some((t) => s.items?.includes(t)) && (bare || fix(s.text) !== s.text),
      about = mine || s.items?.includes(by.type) || (d > 0 && new RegExp(`\\bM${d}\\b`).test(s.text));
    if (!about || !/\bdrill|\bholes?\b/i.test(s.text)) continue;
    let now = fix(s.text);
    // It says to drill, but not how big.
    if (now === s.text && bare) now = `${now} Use ${a(mm)} mm drill bit${d ? ` for the M${d} ${/bolt/i.test(by.name) ? "bolts" : "screws"}` : ""}.`;
    if (now === s.text && !s.text.includes(`${size(mm)} mm`)) continue;
    s.text = mine ? `${now} Each part's drawing shows where they go.` : now;
    if (mine) for (const t of on) if (s.items?.includes(t)) out.add(t);
    for (const i of items) if (isMade(i) && new RegExp(`\\b${plain(i).split(" ").pop()}`, "i").test(s.text)) out.add(i.type);
  }
  return out;
}
