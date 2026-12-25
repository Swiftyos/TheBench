// Something that turns too close to a part beside it: that part gets a round hollow, so nothing rubs.
import type { Mender, Remedy } from "./kinds";
import { called, isMade, itemsOf, mm, withShapes } from "./parts";

export const clearing: Mender = {
  id: "clearing",
  knows: (i) => /^fit-.*-clearing-the-/.test(i.id),
  *tries(i, c): Iterable<Remedy> {
    const [by, on] = itemsOf(i, c),
      room = Number(/(?:Leave|Give it) ([\d.]+) mm/.exec(i.says)?.[1] ?? 3);
    if (!by || !on) return;
    if (!isMade(on)) {
      // What it would rub on was bought, or is the head of a screw. Then what turns gets a hollow in its end, no deeper than it needs, and every one like it does.
      const all = c.made.m.items.filter((x, n, l) => isMade(x) && called(x) === called(by) && l.findIndex((y) => y.type === x.type) === n);
      for (const share of [0.6, 0.7, 1])
        yield {
          key: `hollow-${by.type}-${on.type}-${share}`,
          says: `Hollow out the end of the ${called(by)}, so it clears the ${called(on)} by ${mm(room * share)} mm`,
          plan: withShapes(c, ...all.map((x) => ({ do: "clear", on: x.type, by: on.type, mm: Math.round(room * share * 100) / 100 }) as const)),
        };
      return;
    }
    for (const more of [room, room * 0.7]) yield { key: `clear-${on.type}-${by.type}-${more}`, says: `Hollow out the ${called(on)} beside the ${called(by)}, so it turns with ${mm(more)} mm of room`, plan: withShapes(c, { do: "clear", on: on.type, by: by.type, mm: Math.round(more * 100) / 100 }) };
  },
};
