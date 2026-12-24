// Designs written as drawing programs, turned into things somebody could build: every piece in one lump, nothing through anything else, everything touching something.
// FROM=a json file of [{ id, thing, prog, works? }], PICS=folder for pictures, ONLY=regex, OUT=file for what's wrong, MOVE=1 works everything that moves in the simulator.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { exactly } from "../src/bench/draw/build";
import { draw } from "../src/bench/draw/shape";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { hold, sound } from "../src/bench/lab/any/index";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import type { Engine } from "../src/bench/sim/engine";
import { design } from "../src/bench/things/free";
import { siOf, spins } from "../src/bench/things/hands";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const { PICS, ONLY, OUT, MOVE, LIST } = process.env, file = process.env.FROM; if (PICS) mkdirSync(PICS, { recursive: true });
type Asked = { id: number | string; thing: string; works?: string; prog?: string }; const list = file && existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Asked[]).filter((x) => x.prog && (!ONLY || new RegExp(ONLY, "i").test(`${x.id} ${x.thing}`))) : [];
describe.skipIf(!list.length)("drawing programs", () => {
  it("come out as things you could build", () => {
    const said: string[] = [], /* Processor time, so a busy Mac doesn't look like slow code. */ cpu = () => { const c = process.cpuUsage(); return (c.user + c.system) / 1000; }; let good = 0; list.forEach((x, n) => {
      const wrong: string[] = [], t0 = cpu(), name = `${String(n).padStart(2, "0")}-${x.thing.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}`; try {
        const d = draw(x.prog!), t1 = cpu(), w = exactly(k, d), t2 = cpu(), { m, l } = design(w, { color: "#e9e2cc", accent: "#ff501d", label: "" }, { name: x.thing, kernel: k, known: { ask: x.thing, works: x.works } }), b = assemble(k, e, m), t3 = cpu();
        for (const c of crowded(k, b).slice(0, 6)) if (c.mm3 > 12) wrong.push(`${m.items[c.a].name} and ${m.items[c.b].name} share ${Math.round(c.mm3)} mm³`); for (const s of shattered(k, b).slice(0, 4)) wrong.push(`in bits: ${m.items[s.i]?.name ?? s.i}`); if (PICS) writeFileSync(`${PICS}/${name}.png`, png(shoot(b, { from: FROM.corner, w: 480, h: 480 } as Parameters<typeof shoot>[1])));
        for (const f of w.exact.faults) wrong.push(`${f.says}${f.line ? ` (line ${f.line})` : ""}`);
        const c0 = cpu(); for (const q of [...sound(b), ...hold(b)]) if (!q.ok && !(q as { advice?: true }).advice) wrong.push(`${q.name}: ${q.says}`); const checked = Math.round(cpu() - c0);
        let ran = ` | checks ${checked} ms`; if (MOVE) {
          const s = new Sim(e, b), free = l.motions, far = new Map<string, number>(); s.run(b.m.play.self); let down = "", T = 0; for (; T < 60 && s.auto && !s.broke; T += 0.05) { s.go(0.05); for (const q of free) far.set(q.id, Math.max(far.get(q.id) ?? 0, Math.abs(s.joint(q.id).q / siOf(q)))); down ||= s.brain.down?.() ?? ""; } if (s.broke) wrong.push(`simulator: ${s.broke}`); if (down) wrong.push(`${down} while: ${b.m.play.self.map((t) => t.do).join(", ")}`);
          for (const q of free) { const most = spins(q) ? 360 : Math.max(Math.abs(q.lo), Math.abs(q.hi)); if (far.get(q.id)! < 0.8 * most) wrong.push(`${q.says}: got to ${far.get(q.id)!.toFixed(0)} of ${most}`); } ran += ` | ran ${T.toFixed(0)} s`; s.free();
        }
        said.push(`${wrong.length ? "BAD " : "ok  "} ${name}: ${m.items.length} parts, ${[0, 1, 2].map((a) => Math.round(b.hi[a] - b.lo[a])).join(" × ")} mm, ${b.kg.toFixed(2)} kg, ${Math.round(t1 - t0)} + ${Math.round(t2 - t1)} + ${Math.round(t3 - t2)} ms${l.motions.length ? `, moves: ${l.motions.map((q) => q.says).join("; ")}` : ""}${ran}${l.fixed.length ? ` | ${l.fixed.join("; ")}` : ""}${wrong.map((y) => `\n      ${y}`).join("")}${LIST ? `\n${l.copies.map((c, i) => `        ${l.pieces[c.p].name} [${l.pieces[c.p].of}, ${c.as ?? l.pieces[c.p].shape}] ${[0, 1, 2].map((a) => Math.round(c.hi[a] - c.lo[a])).join("×")} ${c.by ?? ""} on ${c.host.map((h) => l.pieces[l.copies[h].p].name).join("+") || "the ground"}: ${w.exact.joins[i]?.fix ?? "-"}`).join("\n")}\n${m.steps.map((s) => `        > ${s.title}: ${s.text}`).join("\n")}` : ""}`);
      } catch (y) { wrong.push(String(y)); said.push(`FAIL ${name}: ${y instanceof Error ? `${y.message} ${(y as { line?: number }).line ? `line ${(y as { line?: number }).line}` : ""} ${y.stack?.split("\n").slice(1, 5).join(" | ")}` : y}`); } if (!wrong.length) good++; if (OUT) writeFileSync(OUT, `${good} of ${n + 1} clean\n${said.join("\n")}`);
    }); expect(good).toBe(list.length);
  }, 900000);
});
