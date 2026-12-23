import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import { make, tools } from "./machineKit";
it("pictures", async () => { await tools(); const D = process.env.OUT!; for (const [n, set] of Object.entries(JSON.parse(process.env.SETS!)) as [string, Record<string, never>][]) { const b = make(COBOT, set, { color: "#e9e6dc", accent: "#5d8fc9", label: "TEST" }); for (const a of (process.env.VIEWS ?? "corner,left").split(",")) writeFileSync(`${D}/${n}-${a}.png`, png(shoot(b, { w: 900, h: 750, from: FROM[a as "corner"] } as never))); } }, 100000);
