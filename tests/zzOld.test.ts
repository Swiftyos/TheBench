import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { build, knobs } from "../src/bench/studio/plan";
import { design } from "../src/bench/studio/studio";
import { tools } from "./machineKit";
it("x", async () => { const { k, e } = await tools(); for (const ask of ["a drone", "a fast FPV racing drone", "a drone that delivers a 500 g parcel"]) { const g = design({ kernel: k, e, mind: { name: "silent", ask: async () => ({}) } } as never, ask); let r = await g.next(); while (!r.done) r = await g.next(); const p = r.value!; appendFileSync(process.env.OUT!, `${ask}: ${knobs(p).map((q) => `${q.key}=${q.now}`).join(" ")} | ${build(k, e, p).kg.toFixed(2)} kg | ${p.log.slice(-3).map((l) => `${l.who}: ${l.what} = ${l.pick}`).join("; ")}\n`); } }, 200000);
