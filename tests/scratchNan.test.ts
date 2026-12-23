import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { kit } from "../src/bench/mcp/kit";
import { FAMILIES } from "../src/bench/machine";
import { settle } from "../src/bench/machine/family";
import { assemble } from "../src/bench/machine/model";
import { heft } from "../src/bench/machine/brains/hover";
import { Sim } from "../src/bench/machine/play";
it("finds where it goes wrong", async () => {
  const { k, e } = await kit(), f = FAMILIES.drone, out: string[] = [];
  for (const prop of ["3", "5", "7", "10"]) for (const payload of [0, 200, 500, 800, 1200]) for (const minutes of [8, 20]) {
    const b = assemble(k, e, f.build(settle(f, { prop, payload, minutes }), { color: "#ffffff", accent: "#ff0000", label: "x" }, e)), s = new Sim(e, b), h = heft(b); s.run(b.m.play.self); let spin = 0, at = 0; for (let i = 0; i < 200 && !s.broke; i++) { s.go(0.02); const w = Math.abs(s.spin[2]); if (w > spin) { spin = w; at = s.w.t; } }
    const lift = b.m.facts.find((x) => /lift/i.test(x.id))?.value ?? 0; out.push(`${prop}" ${payload} g ${minutes} min: ${b.kg.toFixed(2)} kg lift ${lift} ratio ${(lift / b.kg).toFixed(2)} I ${h.I.map((v) => v.toFixed(5)).join(" ")} most yaw ${spin.toFixed(1)} rad/s at ${at.toFixed(2)} ${s.broke}`); s.free();
  }
  writeFileSync(process.env.OUT!, out.join("\n"));
}, 100000);
