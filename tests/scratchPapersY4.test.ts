import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { papersOf } from "../src/bench/machine/papers";
import { sceneOf, ISO } from "../src/bench/machine/papers/scene";
import { see } from "../src/bench/machine/papers/see";
import { tidied } from "../src/bench/machine/papers/tidy";
import { THINGS } from "../src/bench/things";
import { tools } from "./machineKit";
// ONLY=thing:readyIndex,… : triangles before and after thinning, and how long each part of the first sheet takes
it("counts", async () => {
  const { k, e } = await tools(), log: string[] = [];
  for (const q of (process.env.ONLY ?? "stall:1").split(",")) { const [id, n] = q.split(":"), t = THINGS.find((x) => x.id === id)!, r = t.ready[Number(n ?? 0)], m = t.build(settle(t, r.set as never), r.look, e); m.name = r.name; const b = assemble(k, e, m), t0 = performance.now(), td = tidied(b), t1 = performance.now(), s = sceneOf(k, td), t2 = performance.now(), cross = s.cross(), t3 = performance.now(); see(s.bodies, ISO, { least: 1, cross }); const t4 = performance.now(), p = papersOf(b, { kernel: k, engine: e, ask: "", date: "2026-12-22" }), l = p.drawings(), t5 = performance.now(), each = [...l, ...p.cutting()].map((x) => { const a = performance.now(); x.draw(); return `${x.id} ${Math.round(performance.now() - a)}`; });
    log.push(`== ${q} ${m.name}: ${b.m.items.length} items; tidied ${Math.round(t1 - t0)}, scene ${Math.round(t2 - t1)}, cross ${Math.round(t3 - t2)}, see ${Math.round(t4 - t3)}, list ${Math.round(t5 - t4)}; sheets ${each.join(", ")}`); const by = new Map<string, number[]>(); td.m.items.forEach((x, i) => { const had = by.get(x.type) ?? [0, 0, 0]; had[0]++; had[1] += td.shapes[i].reduce((a, y) => a + y.triangles.length / 3, 0); had[2] += s.bodies.find((y) => y.id === i)?.s.triangles.length! / 3 || 0; by.set(x.type, had); }); for (const [type, v] of [...by].sort((a, c) => c[1][1] - a[1][1]).slice(0, 8)) log.push(`   ${type} ×${v[0]} ${m.items.find((x) => x.type === type)?.mat ?? ""} ${m.items.find((x) => x.type === type)?.how}${m.items.find((x) => x.type === type)?.own ? " own" : ""}: ${v[1]} triangles, ${v[2]} drawn`); }
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/tri.txt", log.join("\n") + "\n");
}, 200000);
