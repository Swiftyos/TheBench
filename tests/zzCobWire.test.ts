import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { settle } from "../src/bench/machine/family";
import { quick, strong } from "../src/bench/studio/checks";
import { faults, make, tools } from "./machineKit";
it("checks", async () => { const { k, e } = await tools(), out: string[] = []; for (const [n, set] of Object.entries(JSON.parse(process.env.SETS!)) as [string, Record<string, never>][]) { const t0 = performance.now(), b = make(COBOT, set); out.push(`== ${n} made in ${(performance.now() - t0).toFixed(0)} ms`); for (const f of faults(b)) out.push("  WIRE " + f); void settle; void k;
  for (const [w, list] of [["strong", strong(e, b, false)]] as [string, any[]][]) { out.push(`  ${w}: ${list.length} checks`); for (const c of list) if (c.state !== "ok") out.push(`    ${c.state} ${c.name}: ${String(c.says).slice(0, 260)}`); } } writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 100000);
