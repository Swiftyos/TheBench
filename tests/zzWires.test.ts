import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { papersOf } from "../src/bench/machine/papers";
import { make, tools } from "./machineKit";
it("wires", async () => { const { k, e } = await tools(), out: string[] = []; for (const [n, set] of Object.entries(JSON.parse(process.env.SETS!)) as [string, Record<string, never>][]) { const b = make(COBOT, set), p = papersOf(b as never, { kernel: k, engine: e, ask: "an arm", date: "2026-12-23" }); const f = (p.files() as { path: string; data?: unknown; text?: string }[]).find((x) => x.path === "circuit/wires.csv")!; out.push(`== ${n}`, Object.keys(f).join(" "), typeof (f as never as { text: unknown }).text === "string" ? f.text! : new TextDecoder().decode((f.data ?? (f as never as { bytes: Uint8Array }).bytes) as Uint8Array)); out.push(...b.m.comps.map((c) => `${c.ref} ${c.value}: ${c.pins.map((q) => `${q.name}=${q.net}`).join(" ")}`)); } writeFileSync(process.env.OUT!, out.join("\n")); }, 100_000);
