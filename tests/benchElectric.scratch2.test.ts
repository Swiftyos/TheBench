import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { wearlight } from "../src/bench/things/recipes/wearlight";
import { costume } from "../src/bench/things/recipes/costume";
import { tools } from "./machineKit";
it("turns", async () => { const { k, e } = await tools(), out: string[] = []; for (const t of [wearlight, costume]) { const b = assemble(k, e, t.build(settle(t, {}), t.ready[0].look, e)); const s = new Sim(e, b); out.push(`${t.id} links ${b.m.links.map((l) => `${l.name}:${l.joint}:${l.turn}`).join(" | ")}`, `start ${JSON.stringify(b.m.play.start({} as never))} self ${JSON.stringify(b.m.play.self)}`, `turn0 ${[...s.w.turn(0)].map((v) => v.toFixed(3))}`); s.run(b.m.play.self); for (let i = 0; i < 40; i++) s.go(0.05); out.push(`turn after ${[...s.w.turn(0)].map((v) => v.toFixed(3))} rest ${[...b.rest[0].turn].map((v) => v.toFixed(3))}`); } writeFileSync(process.env.OUT!, out.join("\n")); }, 120000);
