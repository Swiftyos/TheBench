import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { READY } from "../src/bench/ready";
import { build, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";
it("twins", async () => { const { k, e } = await tools(), out: string[] = [];
  for (const [n, p] of [["pip", READY.find((r) => r.id === "ready:robot-dog")!.plan as Plan]] as const) { const b = build(k, e, p, { kg: 0, price: 0 }); b.m.items.forEach((i, j) => { if (/^hip-block/.test(i.type)) { const q = b.bulk[j]; out.push(`${n} ${i.key} ${i.type} link ${i.link} vol ${q.volume.toFixed(3)} area ${q.area.toFixed(3)} lo ${q.lo.map((v) => v.toFixed(3))} hi ${q.hi.map((v) => v.toFixed(3))} com ${q.com.map((v) => v.toFixed(3))} spin ${q.spin.map((v) => v.toFixed(1))}`); } }); }
  writeFileSync(process.env.OUT!, out.join("\n")); }, 200000);
