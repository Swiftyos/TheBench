import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { compose, construct } from "../src/bench/machine/blocks/compose";
import { SORTS } from "../src/bench/machine/blocks/interview";
import { stages, sets, contact, pins } from "../src/bench/machine/papers/order";
import { sceneOf } from "../src/bench/machine/papers/scene";
import { tidied } from "../src/bench/machine/papers/tidy";
import { tools } from "./machineKit";
it("looks closely at a machine", async () => {
  const { k, e } = await tools(), out: string[] = [], [sort, way, ...want] = (process.env.LOOK ?? "ride,kart,nut-m8").split(","), b = tidied(construct(k, e, compose({ look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, name: way, ask: `a ${way}`, sort, way, extras: SORTS[sort as keyof typeof SORTS].extras.slice(0, 3) } as any)) as any), s = sceneOf(k, b), c = contact(s), set = sets(s), pin = pins(s), at = new Map(stages(s).flatMap((q) => q.adds.map((i) => [i, q.no] as const)));
  b.m.items.forEach((i, q) => { if (!want.includes(i.type)) return; const say = (l: number[]) => l.map((j) => `${b.m.items[j].type}@${at.get(j)}`).join(" "); out.push(`${q} ${i.type} ${i.name} step ${at.get(q)} count ${i.count} through ${say(i.through ?? [])} set ${!!set.get(q)} pin ${!!pin.get(q)} fix ${i.fix}`, `   near ${say(c.near(q))} | off ${say(c.off(q))}`, `   bits ${JSON.stringify((set.get(q) ?? []).map((x) => x.holds.map((j) => `${b.m.items[j].type}@${at.get(j)}`)))}`); });
  b.m.steps.forEach((q, i) => out.push(`step ${i + 1} ${q.title}: ${q.items?.join(" ")}${process.env.TEXT ? ` == ${q.text}` : ""}`)); writeFileSync("/private/tmp/claude-501/s/599461065596/scratchpad/papers/w/look.txt", out.join("\n") + "\n");
}, 100000);
