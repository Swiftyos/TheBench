// Lists of pieces written by local models, turned into designs: each piece in one lump, nothing through anything else, everything touching something, and it stands up.
// FROM=a json file of lists, PICS=folder for pictures, ONLY=regex, OUT=file for what's wrong.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, shattered } from "../src/bench/lab/clash";
import { assemble } from "../src/bench/machine/model";
import { FROM, png, shoot } from "../src/bench/machine/shoot";
import type { Engine } from "../src/bench/sim/engine";
import { design } from "../src/bench/things/free";
import { tidy, type Said } from "../src/bench/things/pieces";
import { compose, type Rough } from "../src/bench/things/words";
import { wholeOf, type Idea, type WayId } from "../src/bench/things/any";
import { tools } from "./machineKit";
let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const { PICS, ONLY, OUT } = process.env, file = process.env.FROM; if (PICS) mkdirSync(PICS, { recursive: true });
type Asked = { id: number | string; thing: string; works: string; pieces?: Said[]; error?: string; way?: WayId; ask?: string; where?: Idea["where"]; holds?: Idea["holds"] } & Partial<Rough>;
const list: Asked[] = file && existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Asked[]).filter((x) => (x.pieces?.length || x.parts?.length) && (!ONLY || new RegExp(ONLY, "i").test(x.thing))) : [];
describe.skipIf(!list.length)("lists of pieces", () => {
  it("come out as things you could build", () => {
    const said: string[] = []; let good = 0; list.forEach((x, n) => {
      const wrong: string[] = [], t0 = performance.now(); try {
        const idea = (x: Asked): Idea => ({ name: x.thing, ask: x.ask ?? x.thing, thing: x.thing, works: x.works, way: x.way ?? "case", of: x.of!, W: [x.deep!, x.wide!, x.tall!], where: x.where ?? "desk", parts: x.parts!, ...(x.holds ? { holds: x.holds } : {}) });
        const { said: list, unknown } = x.parts ? compose(x as Rough) : { said: x.pieces!, unknown: [] as string[] }, w = x.way && x.parts ? wholeOf(idea(x)) : tidy(list), { m, l } = design(w, { color: "#e9e2cc", accent: "#ff501d", label: "" }, { name: x.thing }), b = assemble(k, e, m), name = `${String(n).padStart(2, "0")}-${x.thing.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}`;
        for (const c of crowded(k, b).slice(0, 6)) wrong.push(`${m.items[c.a].name} and ${m.items[c.b].name} share ${Math.round(c.mm3)} mm³`); for (const s of shattered(k, b).slice(0, 4)) wrong.push(`in bits: ${JSON.stringify(s).slice(0, 140)}`); if (PICS) writeFileSync(`${PICS}/${name}.png`, png(shoot(b, { from: FROM.corner, w: 480, h: 480 } as Parameters<typeof shoot>[1])));
        said.push(`${wrong.length ? "BAD " : "ok  "} ${name}: ${m.items.length} parts, ${[0, 1, 2].map((a) => Math.round(b.hi[a] - b.lo[a])).join(" × ")} mm, ${b.kg.toFixed(2)} kg, ${Math.round(performance.now() - t0)} ms${unknown.length ? ` | UNKNOWN ${unknown.join(", ")}` : ""}${l.fixed.length ? ` | ${l.fixed.join("; ")}` : ""}${wrong.map((y) => `\n      ${y}`).join("")}`);
      } catch (y) { wrong.push(String(y)); said.push(`FAIL ${x.thing}: ${y instanceof Error ? y.stack?.split("\n").slice(0, 3).join(" | ") : y}`); } if (!wrong.length) good++; if (OUT) writeFileSync(OUT, `${good} of ${n + 1} clean\n${said.join("\n")}`);
    }); expect(good).toBe(list.length);
  }, 600000);
});
