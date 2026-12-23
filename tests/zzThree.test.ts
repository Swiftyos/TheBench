import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { strength } from "../src/bench/lab/strength";
import { DRONE } from "../src/bench/machine/families/drone";
import { make, play, spread, tools } from "./machineKit";
const { e } = await tools(), out: string[] = [], only = process.env.ONLY!, L: string[] = ((globalThis as unknown as { L: string[] }).L = []);
it("x", () => { for (const [name, set] of spread(DRONE)) { if (name !== only) continue; const b = make(DRONE, set), aim = b.m.balance; out.push(`${name} ${JSON.stringify(set)}\n ${b.kg.toFixed(3)} kg com ${b.com.map((x) => (x * 1000).toFixed(1))} aim ${JSON.stringify(aim)}`);
  { const r = b.m.rotors[0]; out.push(`kv ${r.kv} ohm ${r.ohm} imax ${r.imax.toFixed(1)} J ${r.inertia.toExponential(2)} lag ${r.lag} at_n ${r.at_n.toFixed(1)} pack ${JSON.stringify(b.m.packs)} dt ${b.m.play.dt} every ${b.m.play.every} I ${b.links[0].spin.map((x) => x.toFixed(3))}`); } for (const x of strength(e, b)) if (!x.ok) out.push(` ✗ ${x.name}: ${x.says}`);
  if (process.env.FLY) { const s = play(b); s.run(b.m.play.self); let n = 0; while (s.left && !s.broke && s.w.t < 200) { s.go(process.env.FINE ? 0.02 : 0.05); if (s.w.t > (process.env.FINE ? 3.6 : 200)) break; if (process.env.FINE ? s.w.t > 2.5 && s.w.t < 3.5 : n++ % 20 === 0) out.push(` ${s.w.t.toFixed(2)} at ${s.at.map((x) => x.toFixed(2))} roll ${(s.roll * 57.3).toFixed(0)} pitch ${(s.pitch * 57.3).toFixed(0)} yaw ${(s.yaw * 57.3).toFixed(0)} v ${s.w.speed(0).map((x) => x.toFixed(1))} ${s.doing}/${s.said} ${s.broke} w ${b.m.rotors.map((_, i) => s.w.rotor(i).omega.toFixed(0))} T ${b.m.rotors.map((_, i) => s.w.rotor(i).thrust.toFixed(0))}`); if (out.length > 260) break; } }
} writeFileSync(process.env.OUT!, out.join("\n")); }, 200000);
