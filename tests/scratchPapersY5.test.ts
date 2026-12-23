import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { tools } from "./machineKit";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { THINGS } from "../src/bench/things";
it("prints solids", async () => {
  const { k, e } = await tools(), out: string[] = [];
  for (const q of (process.env.LOOK ?? "rack,1,shelf").split(";")) { const [id, n, ...want] = q.split(","), t = THINGS.find((x) => x.id === id)!, r = t.ready[Number(n)], b = assemble(k, e, t.build(settle(t, r.set), r.look, e)); const seen = new Set<string>();
    out.push(`== ${id} ${n}: ${b.m.items.map((i) => i.type).filter((x, i, l) => l.indexOf(x) === i).join(" ")}`);
    for (const i of b.m.items) if (want.includes(i.type) && !seen.has(i.type)) { seen.add(i.type); out.push(`${i.type} ${i.how} ${i.mat} size ${i.size} at ${i.at} turn ${i.turn} tris ${b.shapes[b.m.items.indexOf(i)].map((s) => s.triangles.length / 3)}: ${i.bits.map((x) => JSON.stringify(x.s, (_, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v))).join(" ++ ").slice(0, Number(process.env.MOST ?? 1500))}`); } }
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/solids.txt", out.join("\n") + "\n");
}, 100000);
