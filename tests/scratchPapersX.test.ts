import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { THINGS } from "../src/bench/things";
import { tools } from "./machineKit";
it("lists what the everyday things hold", async () => {
  const { k, e } = await tools(), out: string[] = [];
  for (const t of THINGS) { try { const m = t.build(settle(t, {} as never), t.ready[0].look, e); m.name = t.name; const b = assemble(k, e, m); out.push(`=== ${t.id} ${t.name} paper=${m.paper} flats=${m.flats?.length ?? 0} mix=${!!m.mix} steps=${m.steps.length} comps=${m.comps.length} only=${m.only} kg=${b.kg.toFixed(3)}`, `items: ${m.items.map((i) => `${i.type}(${i.how}${i.own ? ",own" : ""}${i.mat ? `,${i.mat}` : ""})`).join(" ")}`, `extras: ${m.extras.map((x) => `${x.qty} x ${x.name} @${x.price}: ${x.why}`).join(" | ")}`, `facts: ${m.facts.map((f) => `${f.label}=${f.value}${f.unit}`).join(" | ")}`, `flats: ${(m.flats ?? []).map((f) => `${f.id}/${f.name}/${f.mat}/n${f.n}/type ${f.type}/grain ${f.grain}/folds ${f.folds?.length ?? 0}/holes ${f.holes?.length ?? 0}/marks ${f.marks?.length ?? 0}${f.mirror ? "/mirror" : ""}/${f.line.length} pts`).join(" | ")}`, `mix: ${m.mix ? JSON.stringify(m.mix) : "-"}`, `notes: ${JSON.stringify(m.notes)}`, `steps: ${m.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.text} [${s.items?.join(",") ?? ""}]`).join("\n   ")}`, `tests: ${JSON.stringify(m.tests).slice(0, 300)}`); } catch (x) { out.push(`=== ${t.id} FAILED ${(x as Error).stack}`); } }
  writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/things.txt", out.join("\n"));
}, 200000);
