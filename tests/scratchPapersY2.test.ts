import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { tools } from "./machineKit";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { sceneOf } from "../src/bench/machine/papers/scene";
import * as order from "../src/bench/machine/papers/order";
import { slant, tidied } from "../src/bench/machine/papers/tidy";
import { leaves } from "../src/bench/machine/papers/read";
import { THINGS } from "../src/bench/things";
it("looks closely", async () => {
  const { k, e } = await tools(), out: string[] = [], [id, n, ...want] = (process.env.LOOK ?? "gardenseat,0,bolts-m8x90").split(","), t = THINGS.find((x) => x.id === id)!, r = t.ready[Number(n)], m = t.build(settle(t, r.set), r.look, e), b = tidied(assemble(k, e, m)), s = sceneOf(k, b), c = (order as any).contact(s), sets = (order as any).sets(s), pins = (order as any).pins(s);
  b.m.items.forEach((i, q) => { if (!want.includes(i.type)) return; const say = (l: number[]) => l.map((j) => b.m.items[j].type).join(" "); out.push(`${q} ${i.type} ${i.how} count ${i.count} through ${i.through?.map((j) => b.m.items[j].type)} at ${i.at.map((v) => v.toFixed(1))} turn ${i.turn.map((v) => v.toFixed(1))} set ${!!sets.get(q)} pin ${!!pins.get(q)}`, `   near ${say(c.near(q))} | tight ${say(c.tight(q))} | off ${say(c.off(q))}`, `   bits ${JSON.stringify((sets.get(q) ?? []).slice(0, 3).map((x: any) => ({ holds: x.holds?.map((j: number) => b.m.items[j].type) })))}`); const l = leaves(i.bits[0].s); out.push(`   ${l.length} leaves; slant ${slant(i.bits[0].s)?.map((v) => v.toFixed(3))}: ${l.slice(0, 6).map((q) => `${q.sign}${q.s.k} [${[2, 5, 8].map((g) => q.R[g].toFixed(3))}]`).join(" ")}`); });
  b.m.steps.forEach((q, i) => out.push(`step ${i + 1} ${q.title}: ${q.items?.join(" ")}`)); writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/look.txt", out.join("\n") + "\n");
}, 100000);
