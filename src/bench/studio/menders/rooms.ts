// Something drawn into the side of a part that was made: cut room for it where there's enough to cut, or thicken the wall first so that enough is left.
import { close, dots, inside, meshOf, touching } from "../../lab/stack/shapes";
import { whole } from "../../lab/whole";
import type { Item } from "../../machine/model";
import { type Reshape, seatsIn } from "../../machine/reshape";
import { type Way, wayIn } from "../../machine/wayin";
import { add, mul } from "../../sim/engine";
import type { Case, Mender, Remedy } from "./kinds";
import { and, called, isMade, itemsOf, mm, pair, withShapes } from "./parts";

/** Air all round, mm. The first is enough for a print or a laser cut to come out a bit big. The others take away a film that the first would leave. */
const CLEAR = [0.4, 0.8, 1.2, 1.6, 2],
  /** The thinnest wall worth leaving: two passes of a 0.4 mm nozzle. */
  WALL = 0.8;
/** What cutting room for `by` would leave of `on`: the share of the places cut where there'd be a film or a hole, and how much thicker the wall has to be there first. */
export function leftRound(c: Case, on: Item, by: Item, clear = CLEAR[0]): { share: number; short: number } {
  const { made } = c,
    { items } = made.m;
  let all = 0,
    bad = 0,
    short = 0;
  items.forEach((x, i) => {
    if (x.type !== on.type) return;
    const C = meshOf(made, i, [0]);
    items.forEach((y, n) => {
      if (y.type !== by.type || y.link !== x.link || n === i) return;
      const A = meshOf(made, n, isMade(y) ? [0] : undefined);
      for (const { p, n: out } of dots(A, close(A, C, 1), 2)) {
        if (!inside(C, p)) continue;
        // How far it is to the open air from here, on through the wall and back the way it came.
        const far = (s: number) => {
          let z = 0;
          while (z < 4 && inside(C, add(p, mul(out, s * (z + 0.05))))) z += 0.1;
          return z;
        };
        all++;
        const left = far(1) - clear;
        // Only a wall can be cut too thin. In a solid block, a film between two pockets or a pocket that comes out in the open does no harm.
        if (left >= WALL || left + clear + far(-1) > 3) continue;
        bad++;
        short = Math.max(short, WALL - left);
      }
    });
  });
  return { share: all ? bad / all : 0, short };
}
/** The most of a part that's cut away to let something in, as a share of the part. More than this and the part wants drawing again. */
const LET_IN = 0.05;
/** Room for `by` in `on`. If it couldn't be got in there, the room goes right out to the side that takes the least cutting. Nothing if that takes too much. Cloth and cable find their own way. */
function roomFor(c: Case, on: Item, by: Item, mm: number): (Reshape & { do: "room" }) | undefined {
  const { items } = c.made.m,
    room = { do: "room", on: on.type, by: by.type, mm } as const;
  if (by.soft || by.bits.every((q) => q.shine === "cloth") || /^(cable|wire|lead|rope|cord|pad|foam)/.test(by.type)) return room;
  let worst: { way: Way; left: number } | undefined;
  for (const [i, x] of items.entries())
    for (const [n, y] of items.entries()) {
      if (x.type !== on.type || y.type !== by.type || n === i || y.link !== x.link || !touching(meshOf(c.made, i), meshOf(c.made, n), 0)) continue;
      const one = wayIn(c.k, c.made, i, n);
      if (one.left > c.made.bulk[i].volume * LET_IN) return undefined;
      if (!one.free && one.left > (worst?.left ?? 0)) worst = one;
    }
  return worst ? { ...room, way: worst.way } : room;
}
export const rooms: Mender = {
  id: "rooms",
  knows: (i) => /^same-.+-x-|^fit-.*(beyond-its-pocket|no-pocket-for-it|no-socket-between|no-hole-for-it|no-room-for|buried-in|nowhere-for)|^fit-(same-place|standoff-between)/.test(i.id),
  *tries(i, c): Iterable<Remedy> {
    if (/^fit-standoff/.test(i.id)) {
      // It's drawn into a wall that curves up round its end. A small flat there lets it stand.
      const { items } = c.made.m,
        by = itemsOf(i, c).find((x) => x.how === "buy"),
        flats = by
          ? items.flatMap((x, n) =>
              isMade(x) && items.findIndex((y) => y.type === x.type) === n
                ? seatsIn(c.made, n, by.type)
                    .slice(0, 1)
                    .map((s) => ({ do: "seat", on: x.type, by: by.type, mm: s.mm }) as const)
                : [],
            )
          : [];
      if (by && flats.length) yield { key: `flat-${by.type}`, says: `Cut a small flat in the ${and(flats.map((f) => called(items.find((x) => x.type === f.on)!)))} for each ${called(by)} to stand on`, plan: withShapes(c, ...flats) };
      return;
    }
    const parts = pair(i, c),
      size = (x: Item) => c.made.bulk[c.made.m.items.indexOf(x)].volume,
      ways = parts
        .filter(isMade)
        .flatMap((on) => parts.filter((by) => by !== on).map((by) => ({ on, by })))
        // The bigger one can spare more.
        .sort((p, q) => size(q.on) - size(p.on));
    for (const { on, by } of ways) {
      const clear = CLEAR.find((v) => leftRound(c, on, by, v).share <= 0.05);
      const room = clear && roomFor(c, on, by, clear);
      if (!room) continue;
      yield { key: `room-${on.type}-${by.type}`, says: `Cut room for the ${called(by)} in the ${called(on)}${room.way ? ", and a way in for it" : ""}`, plan: withShapes(c, room) };
    }
    // A thin wall has nothing to spare. It gets thicker on the outside, by enough to clear everything that's drawn into it.
    const met = whole(c.made, c.k).flatMap((f) => (!f.ok && f.id.startsWith("same-") ? [f.id.slice(5).split("-x-")] : [])),
      thin = ways
        .map(({ on, by }) => {
          const all = [by, ...met.filter((l) => l.includes(on.type)).flatMap((l) => c.made.m.items.find((x) => l.includes(x.type) && x.type !== on.type) ?? [])].filter((x, n, l) => l.findIndex((y) => y.type === x.type) === n);
          return { on, all, more: Math.ceil(Math.max(...all.map((x) => leftRound(c, on, x).short)) * 10 + 1) / 10 };
        })
        .sort((p, q) => q.all.length - p.all.length || p.more - q.more);
    for (const { on, all, more } of thin)
      if (more < 3)
        yield { key: `thick-room-${on.type}`, says: `Make the ${called(on)} ${mm(more)} mm thicker outside, with room inside for the ${and(all.map(called))}`, plan: withShapes(c, { do: "thick", on: on.type, mm: more, side: "out" }, ...all.map((x) => roomFor(c, on, x, CLEAR[0]) ?? ({ do: "room", on: on.type, by: x.type, mm: CLEAR[0] } as const))) };
  },
};
