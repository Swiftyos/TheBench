import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { crowded, shattered } from "../src/bench/lab/clash";
import { make, tools } from "./machineKit";
it("overlaps", async () => { const { k } = await tools(), out: string[] = []; for (const [n, set] of Object.entries(JSON.parse(process.env.SETS!)) as [string, Record<string, never>][]) { const b = make(COBOT, set), it_ = b.m.items; out.push(`== ${n} ${it_.length} parts`); for (const c of crowded(k, b)) out.push(`${it_[c.a].key} x ${it_[c.b].key}: ${c.mm3.toFixed(0)} mm3, ${c.deep.toFixed(1)} deep`); for (const l of shattered(k, b)) out.push(`LOOSE ${it_[l.i].key}: ${l.bits.map((x) => x.mm3.toFixed(0)).join(",")}`); } writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 100000);
