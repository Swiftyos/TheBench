import { appendFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { WORKSHOP } from "../src/bench/things/recipes/workshop";
import { tools } from "./machineKit";
it("probe", async () => {
  const out = process.env.OUT; if (!out) return; writeFileSync(out, ""); const { k, e } = await tools(), t = WORKSHOP.find((r) => r.id === "spinner")!;
  for (const set of [{ kind: "top" }, { kind: "top", size: 90, start: "string" }, { kind: "top", size: 36 }, { kind: "top", stuff: "al", size: 45 }] as const) {
    const m = t.build(settle(t, set as never), { color: "#ece5cf", accent: "#ff501d", label: "" }, e), b = assemble(k, e, m), l = m.links.findIndex((q) => q.name === "top"), q = b.links[l], Ia = q.spin[2], Ic = (q.spin[0] + q.spin[1]) / 2, h = q.com[2], r = 0.003, g = 9.80665;
    const a = (2 * Math.sqrt(q.kg * g * (h - r) * Ic)) / Ia, c = (2 * Math.sqrt(q.kg * g * (h - r) * (Ic + q.kg * (h - r) ** 2))) / Ia, d = (2 * Math.sqrt(q.kg * g * h * (Ic + q.kg * h * h))) / Ia;
    appendFileSync(out, `${JSON.stringify(set)} kg ${q.kg.toFixed(4)} h ${(h * 1000).toFixed(2)} Ia ${Ia.toExponential(3)} Ic ${Ic.toExponential(3)}: slippery ${(a / 6.283).toFixed(2)}, about the ball ${(c / 6.283).toFixed(2)}, about the point ${(d / 6.283).toFixed(2)} turns a second; facts ${m.facts.map((f) => `${f.id} ${f.value}`).join(", ")}\n`);
    for (const nudge of [0, 0.01]) { const s = new Sim(e, b); s.run([{ do: "spin" }]); let fell = 0, at = 0; const rows: string[] = []; for (let i = 0; i < 12000 && !fell && s.left; i++) { if (nudge && i % 5 === 0) { const f = nudge * q.kg * g, u = i * 1.7; s.w.push(l, [0, 0, h * 2], [f * Math.sin(u) * 1, f * Math.cos(u * 1.3), 0]); } s.go(0.02); const T = s.w.turn(l), w = s.w.spin(l), rate = (w[0] * T[2] + w[1] * T[5] + w[2] * T[8]) / 6.283, lean = (Math.acos(Math.min(1, T[8])) * 180) / Math.PI; if (i % 500 === 0) rows.push(`${s.w.t.toFixed(0)}s ${rate.toFixed(1)}/s ${lean.toFixed(2)}°`); if (s.w.t > 1 && lean > 10) { fell = s.w.t; at = rate; } } appendFileSync(out, `  nudge ${nudge}: past 10° at ${fell.toFixed(1)} s, ${at.toFixed(2)} turns a second. ${rows.join(" | ")}\n`); s.free(); }
  }
}, 120000);
