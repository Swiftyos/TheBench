// Real designs that once had parts drawn into each other, by a millimetre or less. The cause is in the part, so each is tried at the sizes and with the choices that bring it out.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { crowded, travels } from "../src/bench/lab/clash";
import { atRest } from "../src/bench/lab/whole";
import { crossClamp } from "../src/bench/machine/airparts";
import { Maker, assemble, type Built } from "../src/bench/machine/model";
import { rod } from "../src/bench/machine/solid";
import type { Engine } from "../src/bench/sim/engine";
import { build, type Plan } from "../src/bench/studio/plan";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 120000);
const plan = (sort: string, way: string, tune: Plan["tune"], extras: string[] = []): Plan => ({ v: 1, ask: "a thing", name: "Thing", blurb: "", sort, way, extras, works: "", tune, locked: Object.keys(tune), look: { color: "#ece5cf", accent: "#ff501d", label: "THING" }, log: [], brief: { musts: [], goals: [], loose: [] } }) as unknown as Plan;
/** Every pair in the same place, by name, once each. */
const shared = (b: Built): string[] => [...new Set([...crowded(k, b), ...atRest(k, b)].map((h) => `${[b.m.items[h.a].type, b.m.items[h.b].type].sort().join(" × ")} ${h.deep.toFixed(1)} mm`))];
const clean = (p: Plan) => expect(shared(build(k, e, p)), `${p.way} ${JSON.stringify(p.tune)}`).toEqual([]), LONG = 120000;

describe("no two parts in the same place", () => {
  it("clamps a spray boom to legs that lean", () => { for (const payload of [10000, 20000, 30000]) { const p = plan("aircraft", "drone", { kit: "spray-tank", payload }), b = build(k, e, p); expect(b.m.items.filter((i) => /^cross-clamp/.test(i.type)).length).toBeGreaterThan(1); expect(shared(b)).toEqual([]); } }, LONG);
  it("ties a tilt wing's speed controllers under its booms, and lays its battery on its shelf", () => { for (const span of [1.2, 1.6, 2.1]) clean(plan("aircraft", "tilt wing", { span })); }, LONG);
  it("joins a fan jet's wings, and fits their servos and horns, from small to large", () => { for (const span of [0.8, 0.9, 1.1, 1.4]) clean(plan("aircraft", "jet", { span, engine: "fan" })); }, LONG);
  it("hangs a turbine's tailpipe inside a slim body", () => { for (const span of [0.8, 1, 1.2]) clean(plan("aircraft", "jet", { span, engine: "turbine" })); }, LONG);
  it("keeps a console's shoulder buttons clear of the screw posts, out and pressed", () => { for (const extras of [["gamepad", "screen"], ["gamepad", "screen", "speaker"]]) { const b = build(k, e, plan("device", "handheld", {}, extras)); expect(b.m.items.filter((i) => i.type === "trigger").length).toBe(2); expect(shared(b)).toEqual([]); const pressed = travels(k, b).joints.filter((t) => /^trigger/.test(b.m.links[t.joint].name)); expect(pressed.length).toBe(2); for (const t of pressed) expect(t.hits.map((h) => `${b.m.items[h.a].type} × ${b.m.items[h.b].type}`)).toEqual([]); } }, LONG);
});
describe("a cross clamp", () => {
  const held = (lean: number, leg: number) => { const m = new Maker("test", "Small", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), body = m.link("body"), bar = (type: string, r: number, axis: "y" | "z") => ({ type, name: type, kg: 0.1, price: 1, bits: [{ s: rod(r, 300, axis), c: "#333333" }] }) as Parameters<Maker["buy"]>[1]; m.buy(body, crossClamp(25, 20, 25.5, lean)); m.buy(body, bar("leg", 12.5, "z"), [0, 0, 0], [leg, 0, 0]); m.buy(body, bar("boom", 10, "y"), [25.5, 0, 0]); return shared(assemble(k, e, m.m)); };
  it("turns to follow the leg, either way, and wouldn't fit if it didn't", () => { for (const lean of [0, 14, -14]) expect(held(lean, lean), `${lean}°`).toEqual([]); expect(held(0, 14).join()).toContain("cross-clamp"); expect(held(14, -14).join()).toContain("cross-clamp"); });
});
