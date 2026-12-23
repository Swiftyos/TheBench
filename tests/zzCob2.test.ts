import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { COBOT, LIKE, sizeArm, askOf } from "../src/bench/machine/families/cobot";
import { faults, make } from "./machineKit";
import { tools } from "./machineKit";
import { settle } from "../src/bench/machine/family";
it("builds them all", async () => { const { e } = await tools(); const out: string[] = [];
  for (const like of Object.keys(LIKE)) { const t0 = performance.now(), set = { like, tool: "flange" }; const p = sizeArm(askOf(settle(COBOT, set))); const t1 = performance.now(); let b; try { b = make(COBOT, set); } catch (x) { out.push(`${like} FAILED ${x instanceof Error ? x.stack!.slice(0, 600) : x}`); continue; } const f = (id: string) => b.m.facts.find((x) => x.id === id)?.value ?? NaN, k = LIKE[like];
    out.push(`${k.name} rounds ${p.rounds} ${(t1 - t0).toFixed(0)}+${(performance.now() - t1).toFixed(0)}ms | arm ${f("arm").toFixed(1)} vs ${k.kg} | foot ${p.foot} vs ${k.foot} | reach ${f("reach").toFixed(0)} | speed ${f("top").toFixed(1)} | repeat ${f("repeat").toFixed(3)} vs ${k.back} | gives ${f("soft").toFixed(1)} | hardest ${f("share").toFixed(0)}% | ${f("watts").toFixed(0)}W | tubes ${p.tubes.join(" ")}`);
    out.push("   " + p.joints.map((j) => `${j.gear.size}${j.gear.strong ? "+" : ""}/${j.motor.id.replace("ILM", "")}/b${j.brake.size} ${j.od}x${j.len.toFixed(0)}`).join(" | ")); out.push("   six " + Object.entries(p.six).map(([n, v]) => `${n} ${(v * 1000).toFixed(0)}/${(k.six[n as keyof typeof k.six] * 1000).toFixed(0)}`).join(" "));
    for (const n of b.m.notes.filter((n) => n.level === "stop")) out.push("   STOP " + n.title + ": " + n.detail); if (p.tight.length) out.push("   tight " + p.tight.join("; ")); const finds = b.m.finds!(b, e); for (const x of finds) if (!x.ok) out.push(`   BAD ${x.name} ${x.says}`); if (like === "ur7e") out.push(...faults(b).map((x) => "   WIRE " + x)); }
  writeFileSync(process.env.OUT ?? "/dev/stdout", out.join("\n") + "\n"); }, 600000);
