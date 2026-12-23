import { appendFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { WORKSHOP } from "../src/bench/things/recipes/workshop";
import { tools } from "./machineKit";
it("probe", async () => {
  const out = process.env.OUT; if (!out) return; writeFileSync(out, ""); const { k, e } = await tools(), t = WORKSHOP.find((r) => r.id === "flyer")!;
  const run = (set: object, job?: string, hud?: string[]) => { try { const m = t.build(settle(t, set as never), { color: "#ece5cf", accent: "#ff501d", label: "" }, e), b = assemble(k, e, m), l = b.links[0]; let got = ""; if (job) { const s = new Sim(e, b); const top: Record<string, number> = {}; try { s.run([{ do: job }]); while (s.left && s.w.t < 45 && !s.broke) { s.go(0.02); for (const [a, x] of s.brain.hud?.() ?? []) top[a] = Math.max(top[a] ?? -1e9, parseFloat(x)); } got = s.broke ? `BROKE ${s.broke} at ${s.w.t.toFixed(2)}` : (hud ?? []).map((h) => `${h} ${top[h]}`).join(", "); } finally { s.free(); } } appendFileSync(out, `${JSON.stringify(set)} kg ${l.kg.toFixed(5)} com ${l.com.map((x) => x.toFixed(5))} spin ${l.spin.map((x) => x.toExponential(4))}\n   ${m.facts.map((f) => `${f.id} ${f.value}`).join(", ")} | ${m.finds!(b, e).map((f) => `${f.id} ${f.ok ? "" : "FAIL "}${f.value.toPrecision(3)}/${f.limit.toPrecision(3)}`).join(", ")} | ${got}\n`); } catch (x) { appendFileSync(out, `${JSON.stringify(set)} threw ${x}\n`); } };
  for (const set of JSON.parse(process.env.SETS!) as [object, string?, string[]?][]) run(...set);
}, 400000);
it("trace", async () => {
  const { TRACE, TOUT } = process.env; if (!TRACE || !TOUT) return; const { k, e } = await tools(), { id, set, job, from, to, links } = JSON.parse(TRACE) as { id: string; set: object; job: string; from: number; to: number; links: number[] }, t = ((await import(`../src/bench/things/recipes/${id}.ts`)) as Record<string, (typeof WORKSHOP)[number]>)[id];
  const m = t.build(settle(t, set as never), { color: "#ece5cf", accent: "#ff501d", label: "" }, e), b = assemble(k, e, m), s = new Sim(e, b), out: string[] = [b.links.map((l, i) => `${i} ${m.links[i].name} ${m.links[i].joint} kg ${l.kg.toFixed(5)} com ${l.com.map((x) => x.toFixed(4))} spin ${l.spin.map((x) => x.toExponential(2))}`).join("\n")];
  try { s.run([{ do: job }]); let n = 0; while (s.w.t < to && !s.broke && n++ < 100000) { s.go(m.play.dt * m.play.every); if (s.w.t >= from) out.push(`${s.w.t.toFixed(4)} ${links.map((i) => `| ${s.w.place(i).map((x) => x.toFixed(4))} v ${s.w.speed(i).map((x) => x.toPrecision(4))} w ${s.w.spin(i).map((x) => x.toPrecision(4))}`).join(" ")}`); } out.push(`broke: ${s.broke}`); } finally { s.free(); }
  writeFileSync(TOUT, out.join("\n"));
}, 120000);
