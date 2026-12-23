import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { clashes, recorded } from "../src/bench/lab/clash";
import { fits } from "../src/bench/lab/stack";
import { strength } from "../src/bench/lab/strength";
import { assemble, cost } from "../src/bench/machine/model";
import { settle } from "../src/bench/machine/family";
import { dronedock } from "../src/bench/things/recipes/dronedock";
import { faults, play, tools } from "./machineKit";
const { k, e } = await tools(), out: string[] = [];
it("x", () => { for (const set of [{ fits: "11" }, { fits: "9", rate: "fast" }, { fits: "6", rate: "gentle", cold: true }].filter((x) => !process.env.ONLY || process.env.ONLY === x.fits)) { const b = assemble(k, e, dronedock.build(settle(dronedock, set), dronedock.ready[0].look, e));
  out.push(`== ${JSON.stringify(set)} ${b.kg.toFixed(1)} kg, $${cost(b).toFixed(0)}, ${b.m.items.length} items, box ${b.hi.map((x, i) => (x - b.lo[i]).toFixed(0))} com ${b.com.map((x) => (x * 1000).toFixed(0))}`, ...b.m.facts.map((f) => `  ${f.label}: ${f.value} ${f.unit}`));
  for (const [n, l] of [["fits", fits(b)], ["clash", clashes(k, b)], ["strong", strength(e, b)], ["own", b.m.finds!(b, e)]] as const) for (const x of l) if (!x.ok || n === "own" || n === "strong") out.push(`  ${n} ${x.ok ? "ok" : "✗"} ${x.name}: ${x.says.slice(0, 400)}`);
  out.push(...faults(b).map((x) => `  wire ✗ ${x}`));
  if (process.env.MOVE) { const s = play(b); s.run([{ do: "round" }]); let n = 0; while (s.left && !s.broke && s.w.t < 90) { s.go(0.05); if (n++ % 60 === 0) out.push(`   ${s.w.t.toFixed(1)} ${s.doing} | ${JSON.stringify(s.brain.hud?.())} lid ${s.joint("lid-a").q.toFixed(2)} ${s.joint("lid-b").q.toFixed(2)} at ${s.at.map((x) => x.toFixed(3))}`); } out.push(...clashes(k, b, recorded(e, b)).filter((x) => !x.ok).map((x) => `  moving ✗ ${x.name}: ${x.says.slice(0, 300)}`)); }
} writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 200000);
