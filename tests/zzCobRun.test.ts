import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT } from "../src/bench/machine/families/cobot";
import { make, play, tools } from "./machineKit";
it("runs", async () => { await tools(); const out: string[] = [], dbg: string[] = ((globalThis as any).DBG = []), set = JSON.parse(process.env.SET!), b = make(COBOT, set), t0 = performance.now(); out.push(`reach ${b.m.facts.find((f) => f.id === "reach")!.value}`);
  const s = play(b); out.push(`sim made ${(performance.now() - t0).toFixed(0)}ms, bodies ${b.m.links.length}`); const tasks = process.env.TASKS ? JSON.parse(process.env.TASKS) : b.m.play.self; s.run(tasks); let was = "", t1 = performance.now(); const most = Number(process.env.SECS ?? 60);
  for (let i = 0; i < most * 10 && s.left && !s.broke; i++) { s.go(0.1); const now = s.doing; if (now !== was || (process.env.EVERY && i % Number(process.env.EVERY) === 0)) { was = now; const h = Object.fromEntries(s.brain.hud!()); out.push(`${s.w.t.toFixed(1)}s ${now} | ${h["Hand"]} | ${h["In its hand"]} | ${h["Hardest joint"]} | ${h["Knows about"] ?? ""}`); } if (performance.now() - t1 > 80000) { out.push("TOO SLOW"); break; } }
  out.push(`broke ${s.broke || "no"}; ${s.w.t.toFixed(1)} s simulated in ${((performance.now() - t1) / 1000).toFixed(1)} s`); for (const t of s.place.things) if (t.kg) out.push(`${t.id} from ${t.at.map((v) => v.toFixed(3))} to ${s.thingAt(t.id).map((v) => v.toFixed(3))}`); out.push(...dbg); writeFileSync(process.env.OUT!, out.join("\n") + "\n"); }, 110000);
