// Lists of parts written by local models, turned into designs by the general designer: each piece in one lump, nothing through anything else, everything touching something.
// FROM=a json file of lists, PICS=folder for pictures, ONLY=regex, WAY=only this way of building, OUT=file for what's wrong, SHAKE=a number: other sizes, another material and one part fewer, at random. MOVE=1 works everything that moves, in the simulator.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { assemble } from "../src/bench/machine/model";
import { Sim } from "../src/bench/machine/play";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import type { Engine } from "../src/bench/sim/engine";
import { wholeOf, type Idea, type WayId } from "../src/bench/things/any";
import { design } from "../src/bench/things/free";
import { siOf, spins } from "../src/bench/things/hands";
import { clash } from "../src/bench/things/lay";
import { OF, tidy, type Of, type Said } from "../src/bench/things/pieces";
import { compose, type Rough } from "../src/bench/things/words";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const { PICS, ONLY, OUT, WAY, SHAKE, MOVE } = process.env, file = process.env.FROM; if (PICS) mkdirSync(PICS, { recursive: true });
type Asked = { id: number | string; thing: string; works: string; pieces?: Said[]; error?: string; way?: WayId; ask?: string; where?: Idea["where"]; holds?: Idea["holds"]; bears?: Idea["bears"] } & Partial<Rough>;
const list: Asked[] = file && existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Asked[]).filter((x) => (x.pieces?.length || x.parts?.length) && (!ONLY || new RegExp(ONLY, "i").test(x.thing)) && (!WAY || x.way === WAY)) : [];
// The same number always shakes the same way.
let seed = Number(SHAKE) || 0; const chance = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, SOLID = (Object.keys(OF) as Of[]).filter((o) => OF[o] && !["wax", "rope", "mirror"].includes(o));
const shaken = (x: Asked): Asked => { if (!SHAKE || !x.parts) return x; const g = 0.45 + 1.9 * chance(), W = [x.deep!, x.wide!, x.tall!].map((v) => v * g * (0.7 + 0.6 * chance())), gone = x.parts.length > 3 && chance() < 0.5 ? 1 + Math.floor(chance() * (x.parts.length - 1)) : -1; return { ...x, deep: W[0], wide: W[1], tall: W[2], of: chance() < 0.5 ? SOLID[Math.floor(chance() * SOLID.length)] : x.of!, parts: x.parts.filter((_, i) => i !== gone) }; };
const idea = (x: Asked): Idea => ({ name: x.thing, ask: x.ask ?? x.thing, thing: x.thing, works: x.works, way: x.way ?? "case", of: x.of!, W: [x.deep!, x.wide!, x.tall!], where: x.where ?? "desk", parts: x.parts!, ...(x.holds ? { holds: x.holds } : {}), ...(x.bears ? { bears: x.bears } : {}) });
describe.skipIf(!list.length)("lists of pieces", () => {
  it("come out as things you could build", () => {
    const said: string[] = []; let good = 0; list.map(shaken).forEach((x, n) => {
      const wrong: string[] = [], t0 = performance.now(); try {
        const { said: plain, unknown } = x.parts ? compose(x as Rough) : { said: x.pieces!, unknown: [] as string[] }, w = x.way && x.parts ? wholeOf(idea(x)) : tidy(plain), { m, l } = design(w, { color: "#e9e2cc", accent: "#ff501d", label: "" }, { name: x.thing, kernel: k, known: { ask: x.ask ?? x.thing, works: x.works, bears: x.bears } }), b = assemble(k, e, m), name = `${String(n).padStart(2, "0")}-${x.thing.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}`;
        for (const c of crowded(k, b).slice(0, 6)) if (c.mm3 > 12) wrong.push(`${m.items[c.a].name} and ${m.items[c.b].name} share ${Math.round(c.mm3)} mm³`); for (const s of shattered(k, b).slice(0, 4)) wrong.push(`in bits: ${m.items[s.i]?.name ?? s.i}`); if (PICS) writeFileSync(`${PICS}/${name}.png`, png(shoot(b, { from: FROM.corner, w: 480, h: 480 } as Parameters<typeof shoot>[1])));
        const apart = l.copies.filter((c, i) => l.copies.length > 1 && !["hole", "slot"].includes(l.pieces[c.p].shape) && l.pieces[c.p].moves !== "loose" && c.by !== "hung" && !l.copies.some((o, j) => j !== i && clash(c, o, -1.5))).map((c) => l.pieces[c.p].name); if (apart.length) wrong.push(`touches nothing: ${[...new Set(apart)].join(", ")}`);
        let ran = ""; if (MOVE) {
          // Every job once, noting how far each joint got, how far it had to go, and whether the thing is still standing.
          const s = new Sim(e, b), free = l.motions.filter((q) => !q.by), far = new Map<string, number>(); s.run(b.m.play.self); let down = "", T = 0; for (; T < 60 && s.auto && !s.broke; T += 0.05) { s.go(0.05); for (const q of free) far.set(q.id, Math.max(far.get(q.id) ?? 0, Math.abs(s.joint(q.id).q / siOf(q)))); down ||= s.brain.down?.() ?? ""; } if (s.broke) wrong.push(`simulator: ${s.broke}`); if (down) wrong.push(`${down} while: ${b.m.play.self.map((t) => t.do).join(", ")}`);
          for (const q of free) { const most = spins(q) ? 360 : Math.max(Math.abs(q.lo), Math.abs(q.hi)); if (far.get(q.id)! < 0.8 * most) wrong.push(`${q.says}: got to ${far.get(q.id)!.toFixed(0)} of ${most}`); } ran = ` | ran ${T.toFixed(0)} s: ${b.m.play.self.map((t) => t.do).join(", ")}${free.map((q) => `, ${q.p.name} ${far.get(q.id)!.toFixed(0)}`).join("")}`; s.free();
        }
        said.push(`${wrong.length ? "BAD " : "ok  "} ${name}${x.way ? ` (${x.way})` : ""}: ${m.items.length} parts, ${[0, 1, 2].map((a) => Math.round(b.hi[a] - b.lo[a])).join(" × ")} mm${SHAKE ? ` of ${x.of}` : ""}, ${b.kg.toFixed(2)} kg, ${Math.round(performance.now() - t0)} ms${l.motions.length ? `, moves: ${l.motions.map((q) => q.says).join("; ")}` : ""}${ran}${unknown.length ? ` | UNKNOWN ${unknown.join(", ")}` : ""}${l.fixed.length ? ` | ${l.fixed.join("; ")}` : ""}${wrong.map((y) => `\n      ${y}`).join("")}`);
      } catch (y) { wrong.push(String(y)); said.push(`FAIL ${String(n).padStart(2, "0")} ${x.thing}: ${y instanceof Error ? y.stack?.split("\n").slice(0, 3).join(" | ") : y}`); } if (!wrong.length) good++; if (OUT) writeFileSync(OUT, `${good} of ${n + 1} clean\n${said.join("\n")}`);
    }); expect(good).toBe(list.length);
  }, 900000);
});
