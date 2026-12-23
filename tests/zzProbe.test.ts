import { it } from "vitest"; import { writeFileSync } from "node:fs";
import { tools } from "./machineKit";
import { G } from "../src/bench/machine/power";
const { e } = await tools();
it("probe", () => {
  const rows: string[] = [];
  for (const [inch, kg] of [[2.5, .038], [3, .038], [6, .0625], [8.7, .181], [10.5, .27], [16, 1], [24, 2.67], [34, 9], [48, 20], [56, 27], [63, 31.5]] as const) for (const blades of [2, 3]) for (const wide of [true, false]) {
    const d = inch * .0254, T = kg * G, ideal = T ** 1.5 / Math.sqrt(2 * 1.225 * Math.PI * d * d / 4); let line = `${inch} in ${blades}b ${wide ? "wide" : "slim"}:`;
    for (const pr of [.25, .3, .35, .4, .5, .6, .7]) { const p = { d, pitch: d * pr, blades, wide }; let lo = 1, hi = 2000; for (let i = 0; i < 40; i++) { const n = (lo + hi) / 2; if (e.prop(p, n).thrust < T) lo = n; else hi = n; } const r = e.prop(p, hi); line += ` ${pr}→${(ideal / (2 * Math.PI * hi * r.torque)).toFixed(2)}/${(hi * 60).toFixed(0)}`; }
    rows.push(line);
  }
  writeFileSync(process.env.OUT!, rows.join("\n"));
});
