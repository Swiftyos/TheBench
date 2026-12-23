// Scratch, papers: every component of every machine, to a file.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { FAMILIES } from "../src/bench/machine";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { SORTS } from "../src/bench/machine/blocks/interview";
import type { Built } from "../src/bench/machine/model";
import { make, tools } from "./machineKit";
const { k, e } = await tools(), LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" };
it("dumps", () => {
  const out: Record<string, unknown> = {}; const put = (n: string, f: () => Built) => { try { const b = f(); out[n] = { comps: b.m.comps, wiring: b.m.wiring, packs: b.m.packs, items: b.m.items.length, own: b.m.items.filter((i) => i.own).map((i) => i.name), root: b.m.links[0], kg: b.kg, lo: b.lo, hi: b.hi, tests: b.m.tests.map((q) => q.kind), names: b.m.items.map((i) => i.type + ' | ' + i.name + ' | ' + i.how), tris: b.shapes.reduce((a, s) => a + s.reduce((q, x) => q + x.triangles.length / 3, 0), 0) }; } catch (err) { out[n] = { err: String(err) }; } };
  for (const [n, f] of Object.entries(FAMILIES)) put(n, () => make(f)); for (const [sort, s] of Object.entries(SORTS)) for (const way of Object.keys(s.ways)) put(`${sort}-${way.replace(/ /g, "-")}`, () => construct(k, e, compose({ look: LOOK, name: way, ask: `a ${way}`, sort, way, extras: s.extras.slice(0, 3) } as never)) as Built);
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/comps.json", JSON.stringify(out));
}, 300_000);
