// Designing with the tools somebody actually has, and saying what they would need for an open design.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import type { Engine } from "../src/bench/sim/engine";
import { needsFor, shopFrom, shopOf } from "../src/bench/materials/shop";
import { real } from "../src/bench/materials/real";
import type { Given } from "../src/bench/materials/real";
import { START, type ToolId } from "../src/bench/materials/tools";
import { roomTools } from "../src/bench/materials/owned";
import { sanitizePlan } from "../src/bench/studio/keep";
import { build, type Plan } from "../src/bench/studio/plan";
import { SCRATCH } from "../src/bench/things/any/family";
import type { Idea } from "../src/bench/things/any/way";
import type { Of, Shape } from "../src/bench/things/pieces";
import { tools } from "./machineKit";
let k: Kernel, e: Engine;
beforeAll(async () => {
  ({ k, e } = await tools());
});
const given = (name: string, does: string, shape: Shape, of: Of, size: [number, number, number]): Given => ({ name, does, shape, of, size, moves: "fixed", n: 1 });
const idea: Idea = { name: "Shelf", ask: "a shelf", thing: "shelf", works: "holds books", way: "case", of: "wood", W: [600, 200, 18], where: "wall", parts: [{ name: "board" }] };
const plan = (shop?: Plan["shop"]): Plan => ({
  v: 1,
  ask: idea.ask,
  name: idea.name,
  blurb: "",
  sort: "thing",
  way: SCRATCH,
  extras: [],
  works: idea.works,
  tune: {},
  locked: [],
  look: { color: "#e9e2cc", accent: "#ff501d", label: "" },
  made: idea,
  brief: { musts: [], goals: [], loose: [] },
  log: [],
  ...(shop ? { shop } : {}),
});
describe("a workshop-aware design", () => {
  it("keeps only real tools, in catalogue order", () => {
    expect(shopOf("open", ["printer", "printer", "not-a-tool" as ToolId])).toEqual({ mode: "open", tools: ["printer"] });
    expect(shopOf("nonsense", START).mode).toBe("mine");
    expect(shopFrom({ v: 1, items: [{ id: "drill" }, { name: "My router", like: "cncrouter" }, { name: "Mystery" }] }, "mine")).toEqual({ mode: "mine", tools: ["drill", "cncrouter"] });
    expect(roomTools({ v: 1, items: [{ id: "drill" }] })).toEqual(["drill"]);
  });
  it("lists the tools a way needs once, with the pieces and why", () => {
    const mk = (name: string, get: string[]) => ({ id: "pla", m: {}, name, can: { can: "buy", why: "Needs a printer.", get, with: [], cost: 100 } }) as never;
    const out = needsFor([mk("Printed plastic case", ["printer"]), mk("Bracket", ["printer", "drill"]), null]);
    expect(out.map((x) => x.id)).toEqual(["printer", "drill"]);
    expect(out[0].for).toEqual(["Printed plastic case", "Bracket"]);
    expect(out[0].why).toBe("Needs a printer.");
  });
  it("only picks ways their tools can do in my-workshop mode", () => {
    const piece = given("case", "holds the electronics", "box", "printed plastic", [100, 160, 60]),
      open = real(piece, { tools: [], mode: "open" })!;
    expect(open.can.can).not.toBe("yes");
    expect(needsFor([open]).length).toBeGreaterThan(0);
    for (const tools of [[], ["printer"] as ToolId[], START]) {
      const parts = [piece, given("shade", "throws light down", "board", "wood", [200, 300, 12]), given("foot", "holds it up", "board", "aluminium", [100, 100, 15])].map((p) => real(p, { tools, mode: "mine" }));
      for (const p of parts) if (p && p.cut) expect(p.can.can, `${p.name} with ${tools.join(",")}`).toBe("yes");
    }
  });
  it("reports missing machines on a built design and keeps the workshop on the plan", () => {
    const p = plan({ mode: "open", tools: ["craftknife"] }),
      b = build(k, e, p);
    expect(b.m.needs?.length).toBeGreaterThan(0);
    for (const n of b.m.needs!) {
      expect(n.name).toBeTruthy();
      expect(n.price).toBeGreaterThan(0);
      expect(n.for.length).toBeGreaterThan(0);
    }
    const back = sanitizePlan(JSON.parse(JSON.stringify({ ...p, shop: { mode: "open", tools: ["craftknife", "bogus"] } })))!;
    expect(back.shop).toEqual({ mode: "open", tools: ["craftknife"] });
    expect(sanitizePlan({ ...p, shop: "bad" })!.shop).toBeUndefined();
  });
});
