import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { kit } from "../src/bench/mcp/kit";
import { build, knobs, measures } from "../src/bench/studio/plan";
import { quick } from "../src/bench/studio/checks";
import { design } from "../src/bench/studio/studio";
import { GOALS } from "./zzGoal.test";
const ONLY = process.env.ONLY?.split(",").map((x) => x.replace(/_/g, " "));
it("designs", async () => { const { k: kernel, e } = await kit(), out: string[] = [];
  for (const [name, ask] of GOALS) { if (ONLY && !ONLY.includes(name)) continue; const t0 = Date.now(); let refused = ""; const g = design({ kernel, e, mind: { name: "silent", ask: async () => ({}) } } as never, ask); let r = await g.next(); while (!r.done) { if (r.value.kind === "refused") refused = r.value.says; r = await g.next(); }
    const p = r.value; if (!p) { out.push(`${name}: REFUSED ${refused}`); continue; } const b = build(kernel, e, p), ms = measures(b), bad = quick(p, b, ms).filter((c) => c.state !== "ok");
    out.push(`${name} (${((Date.now() - t0) / 1000).toFixed(0)} s): ${knobs(p).map((k) => `${k.key}=${k.now}${k.locked ? "*" : ""}`).join(" ")} | ${b.kg.toFixed(3)} kg | ${ms.filter((m) => ["minutes", "empty", "span", "payload", "price", "thrust"].includes(m.id)).map((m) => `${m.id} ${m.value.toFixed(1)}`).join(", ")}`, `   musts ${p.brief.musts.map((m) => `${m.id}${m.op}${m.value}${m.unit}`).join(", ")} | goals ${p.brief.goals.map((x) => x.id).join(",")} | loose ${p.brief.loose.join(",")} | ${p.name}: ${p.blurb}`, ...p.log.map((l) => `   ${l.who} | ${l.what} | ${l.pick} | ${l.because.slice(0, 170)}`), ...bad.filter((c) => c.state !== "note").map((c) => `   !! ${c.state} ${JSON.stringify(c).slice(0, 260)}`)); writeFileSync(process.env.OUT!, out.join("\n") + "\n"); } }, 900000);
