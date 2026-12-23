import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { grow, plates, type Node } from "../src/bench/machine/papers/circuits";
import { papersOf } from "../src/bench/machine/papers";
import { FAMILIES } from "../src/bench/machine";
import { make, tools } from "./machineKit";
it("tree", async () => { const { k, e } = await tools(), b = process.env.OF ? make(FAMILIES[process.env.OF]) : make(COBOT, JSON.parse(process.env.SET ?? "{}")), t0 = performance.now(), p = papersOf(b as never, { kernel: k, engine: e, ask: "an arm", date: "2026-12-23" }) as never as Record<string, never>, out: string[] = [];
  const h = (await import("../src/bench/machine/papers/harness")), H = Object.keys(h); out.push(`exports ${H.join(" ")}`, `${b.m.items.length} parts`, `papersOf ${(performance.now() - t0).toFixed(0)}`);
  for (const [n, f] of [["drawings", "drawings"], ["cutting", "cutting"], ["circuit", "circuit"]] as const) { const l = (p[f] as never as () => { id: string; draw: () => { svg: string } }[])(); for (const d of l) { const t = performance.now(), s = d.draw ? d.draw() : (d as never); if (n === "circuit") writeFileSync(`${process.env.DIR}/${d.id}.svg`, (s as { svg: string }).svg); const ms = performance.now() - t; if (ms > 150) out.push(`${n} ${d.id} ${ms.toFixed(0)} ms`); } out.push(`${n} ${l.length} sheets`); }
  void grow; void plates; writeFileSync(process.env.OUT!, out.join("\n")); }, 100_000);
