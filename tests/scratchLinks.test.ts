// Share links for a few designs, to open in a browser. OUT=file
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { READY } from "../src/bench/ready";
import { COLORS } from "../src/bench/spec";
import { encodePlan } from "../src/bench/studio/keep";
import type { Plan } from "../src/bench/studio/plan";
import { THINGS } from "../src/bench/things";
it.skipIf(!process.env.OUT)("writes them", () => {
  const base = (s: string, w: string, name: string, tune = {}): Plan => ({ v: 1, ask: name, name, blurb: "", sort: s, way: w, extras: [], works: "", tune, locked: [], look: { color: COLORS.lime, accent: COLORS.orange, label: name.toUpperCase() }, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan), out: Record<string, string> = {};
  for (const f of THINGS) f.ready.forEach((r, i) => { out[`${f.id}:${i}`] = encodePlan({ ...base("thing", f.id, r.name ?? f.id, r.set), look: { color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent, label: "" } }); });
  for (const [s, w] of [["furniture", "table"], ["furniture", "cabinet"], ["robot", "two legs"], ["robot", "four legs"], ["aircraft", "space rocket"], ["aircraft", "plane"], ["ride", "kart"], ["device", "desk box"], ["arm", "jointed arm"], ["aircraft", "tilt"], ["bedmachine", "printer"]]) out[`${s}/${w}`] = encodePlan(base(s, w, `${w} test`)); for (const r of READY) if (!("chip" in r.plan)) out[r.id] = encodePlan(r.plan as Plan);
  for (const [id, like, extras, color, accent, name] of [["duck", "duck", ["camera"], "#f1ede2", "#f25a14", "Micro Duck"], ["duck-face", "duck", ["camera", "face"], "#f1ede2", "#f25a14", "Micro Duck"], ["human", "person", ["camera"], "#f1ede2", "#23221f", "Humanoid"]] as const) out[id] = encodePlan({ ...base("robot", "two legs", name), like, extras: [...extras], look: { color, accent, label: "" } } as unknown as Plan);
  writeFileSync(process.env.OUT!, JSON.stringify(out));
});
