// Scratch: how strong every printed part with a test is on the new study, and what it would take. OUT= ONLY=regex WHAT=ready|kinds
import { appendFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { READY } from "../src/bench/ready";
import { sturdier, tested } from "../src/bench/lab/strength";
import { insideOf, madeWith, reprint, asked } from "../src/bench/machine/inside";
import { build, type Plan } from "../src/bench/studio/plan";
import { sanitizePlan } from "../src/bench/studio/keep";
import { firmed } from "../src/bench/studio/prints";
import { tools } from "./machineKit";
const OUT = process.env.OUT!, say = (s: string) => appendFileSync(OUT, s + "\n");
it("prints", async () => {
  writeFileSync(OUT, ""); const { k: kernel, e } = await tools(); const only = new RegExp(process.env.ONLY ?? "");
  for (const n of ["Print it with five walls and 60% infill, as the whole leg hangs from it.", "Five walls, 60% infill: the whole robot hangs on it.", "Print it upside down with four walls.", "Print both halves flat, six walls thick.", "Three walls, 15% infill, 0.2 mm layers.", "White or clear PETG, two walls and no infill, so it glows all over.", "", undefined, "Lay it flat."]) { const r = reprint(n, 6, 0.8), s = reprint(n, 6, 1); say(`${n} -> ${r} ${JSON.stringify(asked(r))} | ${s} ${JSON.stringify(asked(s))}`); }
  const mk = (id: string, sort: string, way: string, like?: string, tune = {}): [string, Plan] => [id, { v: 1, ask: id, name: id, blurb: "", sort, way, extras: [], ...(like ? { like } : {}), works: "", tune, locked: [], look: { color: "#ff501d", accent: "#ceff35", label: "T" }, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan];
  const list: [string, Plan][] = process.env.WHAT === "kinds" ? [mk("k-dog", "robot", "four legs", "dog"), mk("k-duck", "robot", "two legs", "duck"), mk("k-person", "robot", "two legs", "person"), mk("k-sprout", "robot", "two legs", "sprout"), mk("k-droid", "robot", "two legs", "droid"), mk("k-four", "robot", "four legs"), mk("k-six", "robot", "six legs"), mk("k-drone", "aircraft", "drone"), mk("k-rocket", "aircraft", "rocket")] : (READY as any[]).flatMap((r) => { const p = r.plan ? sanitizePlan(r.plan) : null; return p ? [[r.id, p] as [string, Plan]] : []; });
  for (const [id, p] of list) { if (!only.test(id)) continue; try { const t0 = Date.now(), b = build(kernel, e, p), t1 = Date.now(), l = tested(e, b), t2 = Date.now(); say(`\n${id}: built ${t1 - t0} ms, ${l.length} kinds tested ${t2 - t1} ms, ${b.kg.toFixed(3)} kg`);
    for (const g of l) { const t = Date.now(), s = g.margin < 1.15 ? sturdier(e, g.item, g.shape, g.ways, g.margin) : null; say(`  ${g.kind}: ${g.item.name}, ${g.item.mat}, ${madeWith(insideOf(g.item))}: ${g.margin.toFixed(2)}${g.margin < 1.15 ? ` -> ${s ? `${madeWith({ walls: s.walls, skin: 0, fill: s.fill })} ${s.margin.toFixed(2)} +${s.grams} g` : "NOTHING"} (${Date.now() - t} ms)` : ""}`); }
    const f = firmed(e, p, b); if (f) { const b2 = build(kernel, e, f.plan); say(`  firmed: ${f.did.map((d) => `${d.what}: ${d.pick}. ${d.because}`).join(" | ")}; now ${tested(e, b2).map((g) => `${g.kind} ${g.margin.toFixed(2)}`).join(", ")}, ${b2.kg.toFixed(3)} kg`); } } catch (x) { say(`${id} FAILED ${x instanceof Error ? x.stack?.slice(0, 400) : x}`); } }
}, 900000);
