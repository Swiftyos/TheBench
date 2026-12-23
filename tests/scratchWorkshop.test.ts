// Scratch: pictures of any version from any side, standing still or part way through a job. SHOTS=json file, PICS=folder.
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { live, png, shoot } from "../src/bench/machine/shoot";
import { WORKSHOP } from "../src/bench/things/recipes/workshop";
import { tools } from "./machineKit";
it("takes pictures", async () => {
  if (!process.env.SHOTS) return; const { k, e } = await tools(), LOOK = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, log: string[] = [];
  for (const q of JSON.parse(readFileSync(process.env.SHOTS, "utf8"))) { const t = WORKSHOP.find((x) => x.id === q.id)!, t0 = Date.now(), m = t.build(settle(t, q.set ?? {}), LOOK, e); m.name = t.name; if (q.hide) m.items.forEach((i) => { if (new RegExp(q.hide).test(i.type)) i.bits = i.bits.slice(0, 0); }); const b = assemble(k, e, m), t1 = Date.now(); let poses = {}; const hud: string[] = [];
    if (q.job || q.t) { const s = new Sim(e, b); if (q.job) s.run([{ do: q.job }]); const each = q.each ?? 0.5; while (s.w.t < (q.t ?? 2) && !s.broke) { s.go(each); hud.push(`${s.w.t.toFixed(2)} ${(s.brain.hud?.() ?? []).map((x) => x.join("=")).join(" ")} ${(s as unknown as { says?: string }).says ?? ""}`); } poses = live(s); if (s.broke) hud.push(`broke ${s.broke}`); s.free(); }
    writeFileSync(`${process.env.PICS}/${q.name}.png`, png(shoot(b, { from: q.from ?? m.play.view?.from ?? [1, -0.95, 0.62], close: q.close, cut: q.cut, open: q.open, w: q.w ?? 560, h: q.h ?? 560, ...poses } as Parameters<typeof shoot>[1]))); log.push(`${q.name}: built in ${t1 - t0} ms, ${b.kg.toFixed(2)} kg, notes: ${m.notes.map((n) => n.title).join("; ")}`, ...(q.log ? hud : hud.slice(-1)), ...(q.finds ? (m.finds?.(b, e) ?? []).map((f) => `  ${f.ok ? "ok " : "BAD"} ${f.name}: ${f.says}`) : [])); }
  writeFileSync(`${process.env.PICS}/shots.txt`, log.join("\n")); expect(log.length).toBeGreaterThan(0);
}, 170000);
