// Everything the air runs over has to run smoothly into the next piece. A cockpit stuck on top drags, and so does a step where two pieces of wing meet: both shed swirls onto whatever is behind them.
import { describe, expect, it } from "vitest";
import { craftOf } from "../src/bench/air/blown";
import { missionOf } from "../src/bench/air/mission";
import { study } from "../src/bench/air/prove";
import { type Cowl, spread, swell } from "../src/bench/air/shape";
import { grand } from "../src/bench/machine/families/grand";
import { shape, skinAt } from "../src/bench/machine/families/wings";
import { assemble } from "../src/bench/machine/model";
import { REAL } from "./airReal";
import { tools } from "./machineKit";

const LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };

describe("a cockpit with no body to sit in", () => {
  for (const name of ["Northrop HL-10", "Northrop B-2"])
    it(`grows smoothly out of the ${name}`, { timeout: 300_000 }, async () => {
      const { k, e } = await tools(),
        st = study(e, missionOf(REAL.find((r) => r.name === name)?.ask ?? ""));
      if (!st) throw new Error("No design");
      const h = st.shape,
        c = h.cowl as Cowl,
        w = h.surfaces[0],
        b = assemble(k, e, grand(st, LOOK, e, { family: "craft", name })),
        n = b.m.items.findIndex((x) => x.type === "cockpit");
      // Level with the skin at both ends and both sides.
      for (const x of [c.from, c.to]) expect(swell(c, x)).toBeCloseTo(0, 6);
      for (let x = c.to; x < c.from; x += 100) expect(swell(c, x, spread(c, x))).toBeCloseTo(0, 6);
      // Air stays on a slope that falls away by less than about 15 degrees.
      for (let x = c.to; x < c.top; x += 50) expect((swell(c, x + 50) - swell(c, x)) / 50).toBeLessThan(Math.tan((15 * Math.PI) / 180));
      // None of it pokes out past the nose or the front edges, and all its edges are just under the skin.
      const { lo, hi } = b.bulk[n];
      expect(hi[0]).toBeLessThan(w.lead[0]);
      expect(lo[0]).toBeGreaterThan(w.lead[0] - w.chord[0]);
      for (let x = c.to; x <= c.from; x += 100) expect(spread(c, x)).toBeLessThan((w.lead[0] - x) * c.opens);
      expect(hi[2]).toBeLessThan(skinAt(w, c.top, 0) + c.tall * 1.2);
      // The crew are under the glass.
      const crew = h.loads.find((l) => /pilot|aboard/i.test(l.name));
      expect(Math.abs((crew?.at[0] ?? 99) * 1000 - c.top)).toBeLessThan(300);
      // In X-Plane, the pilot looks out from just under it.
      const [x, y, z] = b.m.powered?.seat ?? [0, 0, 0],
        glass = skinAt(w, x, 0) + swell(c, x, y);
      expect(Math.abs(x - c.top)).toBeLessThan(300);
      expect(Math.abs(y)).toBeLessThan(c.half / 2);
      expect(glass - z).toBeGreaterThan(80);
      expect(glass - z).toBeLessThan(300);
      // The airflow sees it too.
      expect(craftOf(h).surfaces[0].deeper).toBeGreaterThan(0);
    });
});

describe("a wing in more than one piece", () => {
  const TWO: [string, string][] = [...["Northrop HL-10", "Northrop B-2", "Concorde"].map((n): [string, string] => [n, REAL.find((r) => r.name.includes(n))?.ask ?? ""]), ["blended airliner", "a blended wing body airliner for 200 passengers that flies 6,000 km"]];
  it.each(TWO)("has no step in it: %s", { timeout: 300_000 }, async (_, ask) => {
    const { e } = await tools(),
      st = study(e, missionOf(ask)),
      list = (st?.shape.surfaces ?? []).filter((s) => !s.tail && !s.fin).sort((a, b) => a.lead[1] - b.lead[1]);
    expect(list.length).toBeGreaterThan(1);
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [shape(list[i - 1], 1), shape(list[i], 1)];
      if (a.k !== "loft" || b.k !== "loft") throw new Error("Not drawn from its sections");
      const end = a.rings[a.rings.length - 1];
      // The last section of one is the first of the next, to a millimetre.
      expect(b.rings[0]).toHaveLength(end.length);
      expect(Math.max(...end.map((p, n) => Math.hypot(...p.map((v, k) => v - b.rings[0][n][k]))))).toBeLessThan(1);
    }
  });
});
