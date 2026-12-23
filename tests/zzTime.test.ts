import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { kit } from "../src/bench/mcp/kit";
import { settle } from "../src/bench/machine/family";
import { DRONE } from "../src/bench/machine/families/drone";
import { droneGoal } from "../src/bench/machine/families/goal";
import { assemble } from "../src/bench/machine/model";
import { GOALS } from "./zzGoal.test";
it("times", async () => { const { k, e } = await kit(), out: string[] = []; for (const n of ["Matrice 400", "FlyCart 30", "Matrice 400", "Mavic 4 Pro", "plain"]) { const h = droneGoal(GOALS.find((g) => g[0] === n)![1]), set = settle(DRONE, { camera: true, ...Object.fromEntries(Object.entries(h).map(([q, x]) => [q, x.v])) }); const calls = { table: 0 }, real = e.table; (e as { table: typeof real }).table = ((...a: Parameters<typeof real>) => { calls.table++; return real.apply(e, a); }) as typeof real; let t = performance.now(); const m = DRONE.build(set, { color: "#fff", accent: "#f00", label: "" }, e), a = performance.now() - t; t = performance.now(); assemble(k, e, m); out.push(`${n}: build ${a.toFixed(0)} ms, ${calls.table} tables, assemble ${(performance.now() - t).toFixed(0)} ms`); (e as { table: typeof real }).table = real; } writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 200000);
