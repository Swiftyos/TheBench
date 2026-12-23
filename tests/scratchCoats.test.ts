// Lists what every kind of design is made of and painted with. LIST=file
import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { loadKernel } from "../src/bench/geometry";
import { Engine } from "../src/bench/sim/engine";
import { settle } from "../src/bench/machine/family";
import { assemble, type Built } from "../src/bench/machine/model";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { READY } from "../src/bench/ready";
import { COLORS } from "../src/bench/spec";
import { build, type Plan } from "../src/bench/studio/plan";
import { THINGS } from "../src/bench/things";
import { rowsOf } from "../src/bench/machine/paint";
it.skipIf(!process.env.LIST)("lists them", async () => {
  const k = await loadKernel(), e = await Engine.load(readFileSync("src/bench/sim/engine.wasm")), out: string[] = [], only = new RegExp(process.env.ONLY ?? ".");
  const tell = (name: string, b: Built, look: { color: string; accent: string }) => { const t0 = performance.now(), rows = rowsOf(b, look), ms = performance.now() - t0; out.push(`== ${name}  (${ms.toFixed(0)} ms, ${b.m.items.length} parts)`); for (const r of rows) out.push(`   ${r.name.padEnd(26)} ${r.was} ${r.dye.padEnd(9)} ${(r.share * 100).toFixed(1).padStart(5)}%  ${r.keys.join(" ")}`.slice(0, 200)); };
  const go = (name: string, look: { color: string; accent: string }, f: () => Built) => { if (!only.test(name)) return; try { tell(name, f(), look); } catch (x) { out.push(`== ${name} FAILED ${String(x).slice(0, 160)}`); } writeFileSync(process.env.LIST!, out.join("\n")); };
  for (const r of READY) if (!("chip" in r.plan)) go(r.id, (r.plan as Plan).look, () => build(k, e, r.plan as Plan));
  for (const [s, S] of Object.entries(SORTS)) if (s !== "thing") for (const w of Object.keys((S as { ways: object }).ways)) go(`${s}/${w}`, { color: COLORS.lime, accent: COLORS.orange }, () => build(k, e, { v: 1, ask: w, name: "Test", blurb: "", sort: s, way: w, extras: [], works: "", tune: {}, locked: [], look: { color: COLORS.lime, accent: COLORS.orange, label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan));
  for (const [like, extras] of [["duck", ["camera"]], ["person", ["camera"]], ["dinosaur", []], ["cat", []]] as [string, string[]][]) go(`like/${like}`, { color: "#f1ede2", accent: COLORS.orange }, () => build(k, e, { v: 1, ask: like, name: "Test", blurb: "", sort: "robot", way: like === "cat" ? "four legs" : "two legs", like, extras, works: "", tune: {}, locked: [], look: { color: "#f1ede2", accent: COLORS.orange, label: "TEST" }, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan));
  for (const f of THINGS) f.ready.forEach((r, i) => { const look = { ...r.look, color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent }; go(`thing:${f.id}:${i}`, look, () => assemble(k, e, f.build(settle(f, r.set), look, e))); });
}, 600000);
