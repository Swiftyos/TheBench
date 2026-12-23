import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { change } from "../src/bench/studio/change";
import { build, knobs, measures } from "../src/bench/studio/plan";
import { quick } from "../src/bench/studio/checks";
import { made } from "./droneGoals";
import { tools } from "./machineKit";
it("x", async () => { const t = await tools(), d = await made(t, process.env.ASK!), show = (p: any) => Object.entries(Object.fromEntries(knobs(p).map((k) => [k.key.split(".").pop(), k.now]))).map(([k, v]) => `${k}=${v}`).join(" "); appendFileSync(process.env.OUT!, `BASE ${process.env.ASK}: ${show(d.p)}\n`);
  for (const w of process.env.SAY!.split("|")) { const g = change({ kernel: t.k, e: t.e, mind: { name: "silent", ask: async () => ({}) } } as never, d.p, w); let r = await g.next(), no = ""; while (!r.done) { if (r.value.kind === "refused") no = r.value.says; r = await g.next(); } const p = r.value; if (!p) { appendFileSync(process.env.OUT!, `  "${w}" REFUSED ${no}\n`); continue; } const b = build(t.k, t.e, p), bad = quick(p, b, measures(b)).filter((c) => c.state === "stop"); appendFileSync(process.env.OUT!, `  "${w}" ${show(p)} | ${b.kg.toFixed(2)} kg | ${p.log.slice(d.p.log.length).map((l) => `${l.who}: ${l.what} = ${l.pick}`).join("; ").slice(0, 300)} ${bad.map((c) => `!! ${c.says}`).join(" ").slice(0, 300)}\n`); } }, 230000);
