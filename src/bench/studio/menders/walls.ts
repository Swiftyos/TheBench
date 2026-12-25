// A printed wall too thin for the nozzle gets thicker, on the outside if there's room there, or else on the inside.
import { wallOf } from "../study";
import type { Mender, Remedy } from "./kinds";
import { and, called, isMade, mm, withShapes } from "./parts";

export const walls: Mender = {
  id: "walls",
  knows: (i) => i.on === "making" && i.id === "thin",
  *tries(i, c): Iterable<Remedy> {
    const f = i.finding;
    if (!f) return;
    // Every printed part with a wall like that, not only the thinnest: the next one would show up as soon as this one's cured.
    const seen = new Set<string>(),
      thin = c.made.m.items.flatMap((x, n) => {
        if (x.how !== "print" || !isMade(x) || seen.has(x.type)) return [];
        seen.add(x.type);
        const s = c.made.shapes[n][0];
        if (s.triangles.length > 240000) return [];
        try {
          const t = wallOf(c.e, s);
          return t > 0.05 && t < f.limit ? [{ x, by: Math.ceil((f.limit - t + 0.01) * 20) / 20 }] : [];
        } catch {
          return [];
        }
      });
    if (!thin.length) return;
    const most = Math.max(...thin.map((q) => q.by)),
      names = [...new Set(thin.map((q) => called(q.x)))];
    for (const k of [1, 1.6])
      for (const side of ["out", "in"] as const)
        yield {
          key: `thick-${side}-${k}`,
          says: `Make the walls of the ${names.slice(0, 2).join(" and the ")}${names.length > 2 ? " and others" : ""} ${mm(most * k)} mm thicker, on the ${side}side`,
          plan: withShapes(c, ...thin.map((q) => ({ do: "thick", on: q.x.type, mm: Math.round(most * k * 100) / 100, side }) as const)),
        };
    // Several parts, and only one of them has something close by: that one grows inwards and the rest outwards.
    if (thin.length > 1 && thin.length < 5)
      for (const one of thin)
        yield {
          key: `thick-mixed-${one.x.type}`,
          says: `Make the walls of the ${and(names)} ${mm(most)} mm thicker, on the inside for the ${called(one.x)} and on the outside for the rest`,
          plan: withShapes(c, ...thin.map((q) => ({ do: "thick", on: q.x.type, mm: most, side: q === one ? "in" : "out" }) as const)),
        };
  },
};
