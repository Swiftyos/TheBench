// Conceptual shop design over the toolbox: room, supply, openings, sockets and machine blocks can be set and read back, and bad input changes nothing.
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Engine } from "../src/bench/sim/engine";
import type { Kernel } from "../src/bench/geometry";
import { memory, toolbox, type Shop } from "../src/bench/studio/tools";

const WASM = "src/bench/sim/engine.wasm";
let e: Engine;
beforeAll(async () => {
  if (!existsSync(WASM)) throw new Error("The engine is missing: " + WASM + ". Build it with sh scripts/build-engine.sh.");
  e = await Engine.load(readFileSync(WASM));
});

const box = (store = memory()) => {
  const save = (name: string) => `/tmp/${name}`;
  return { store, tools: toolbox(async () => ({ k: {} as Kernel, e, store, site: "https://example.test/bench.html", save }) as Shop) };
};
const call = (tools: ReturnType<typeof toolbox>, name: string, args: Record<string, unknown>) => {
  const t = tools.find((x) => x.name === name);
  if (!t) throw new Error("no tool " + name);
  return Promise.resolve(t.run(args, {}));
};
type Read = {
  room: { length: number; width: number; height: number };
  supply: { type: string; volts: number; amps: number };
  doors: { id: string; wall: string; at: number; width: number; height: number }[];
  windows: { id: string; wall: string; width: number }[];
  sockets: { id: string; wall: string; kind: string; amps: number; phase: string }[];
  modules: { id: string; bay?: string | string[]; kg?: number; w?: number; d?: number; h?: number; type?: string }[];
  layoutSettings: { key: string; now: number }[];
};

describe("shop site and machine blocks over MCP", () => {
  it("starts a t6 shop with the room, supply, doors, windows, sockets and blocks given", async () => {
    const { tools } = box();
    const started = await call(tools, "start_shop", {
      words: "A small container workshop for robot assemblies",
      basedOn: "t6",
      room: { length: 14, width: 2.6, height: 2.8 },
      supply: { type: "3ph-230", volts: 230, amps: 125 },
      doors: [{ name: "Roller door", wall: "west", at: 1.3, width: 2.4, height: 2.6 }],
      windows: [{ name: "Side window", wall: "north", at: 6, width: 1.2, height: 1 }],
      sockets: [{ name: "Bench socket", wall: "south", at: 4, kind: "commando32", amps: 32, phase: "3ph" }],
    });
    expect(started.failed).toBeFalsy();
    const read = await call(tools, "read_design", { id: "chopshop" });
    expect(read.failed).toBeFalsy();
    const d = read.data as Read;
    expect(d.room).toEqual({ length: 14, width: 2.6, height: 2.8 });
    expect(d.supply).toMatchObject({ type: "3ph-230", volts: 230, amps: 125 });
    expect(d.doors).toHaveLength(1);
    expect(d.doors[0]).toMatchObject({ wall: "west", at: 1.3, width: 2.4, height: 2.6 });
    expect(d.windows).toHaveLength(1);
    expect(d.sockets[0]).toMatchObject({ wall: "south", kind: "commando32", amps: 32, phase: "3ph" });
    expect(d.modules.length).toBeGreaterThan(40);
    expect(d.layoutSettings.find((k) => k.key === "bayW")?.now).toBeGreaterThan(0);
    expect(read.say as string).toContain("Room: 14 long × 2.6 wide × 2.8 high m");
  });

  it("adds and changes machine blocks with change_design, then checks the studies", async () => {
    const { tools, store } = box();
    await call(tools, "start_shop", { words: "A container workshop to lay out", basedOn: "t6" });
    const added = await call(tools, "change_design", {
      id: "chopshop",
      modules: [
        { id: "press", name: "Assembly press", type: "press", bay: "BL05", w: 0.7, d: 0.6, h: 1.2, kg: 320, connectedKw: 1.5, diversifiedKw: 0.8, phase: "L1" },
        { id: "tool", kg: 120, connectedKw: 0.2 },
      ],
    });
    expect(added.failed).toBeFalsy();
    const plan = store.read("chopshop") as { modules: { id: string; kg?: number; w?: number; type?: string; bay?: string }[] };
    const press = plan.modules.find((m) => m.id === "press")!;
    expect(press).toMatchObject({ type: "press", bay: "BL05", kg: 320, w: 0.7 });
    const tool = plan.modules.find((m) => m.id === "tool")!;
    expect(tool).toMatchObject({ kg: 120, w: 0.7, type: "rack" });
    const checked = await call(tools, "check_design", { id: "chopshop" });
    expect(checked.failed).toBeFalsy();
    const rows = (checked.data as { studies: { id: string; error?: string }[] }).studies;
    expect(rows.map((r) => r.id).sort()).toEqual(["shop-air", "shop-cost", "shop-layout", "shop-power", "shop-run", "shop-safety"]);
    expect(rows.every((r) => !r.error)).toBe(true);
  });

  it("changes the room, supply and openings after starting", async () => {
    const { tools } = box();
    await call(tools, "start_shop", { words: "A container workshop to edit", basedOn: "t6" });
    const before = ((await call(tools, "read_design", { id: "chopshop" })).data as Read).room;
    const changed = await call(tools, "change_design", {
      id: "chopshop",
      room: { length: 12, height: 2.7 },
      supply: { amps: 100 },
      doors: [{ id: "main", name: "Side door", wall: "north", at: 5, width: 0.9, height: 2 }],
      sockets: [{ wall: "east", at: 1.2, kind: "commando16" }],
    });
    expect(changed.failed).toBeFalsy();
    const d = (await call(tools, "read_design", { id: "chopshop" })).data as Read;
    expect(d.room).toEqual({ length: 12, width: before.width, height: 2.7 });
    expect(d.supply.amps).toBe(100);
    expect(d.doors).toHaveLength(1);
    expect(d.sockets).toHaveLength(1);
    expect(d.sockets[0]).toMatchObject({ wall: "east", kind: "commando16", amps: 16 });
    const removed = await call(tools, "change_design", { id: "chopshop", remove_modules: ["tool"] });
    expect(removed.failed).toBeFalsy();
    const after = (await call(tools, "read_design", { id: "chopshop" })).data as Read;
    expect(after.modules.some((m) => m.id === "tool")).toBe(false);
  });

  it("refuses bad site or block input and saves nothing", async () => {
    const { tools, store } = box();
    await call(tools, "start_shop", { words: "A container workshop with mistakes", basedOn: "t6" });
    const before = JSON.stringify(store.read("chopshop"));
    const bad = [
      { supply: { type: "5ph-900" } },
      { doors: [{ wall: "up", at: 1, width: 1, height: 2 }] },
      { sockets: [{ wall: "north", at: 1, kind: "hot" }] },
      { modules: [{ id: "press", type: "press", w: 0.7, d: 0.6, h: 1.2 }] },
      { modules: [{ id: "press", type: "not-a-machine", w: 0.7, d: 0.6, h: 1.2, kg: 100 }] },
      { remove_modules: ["nope"] },
    ];
    for (const args of bad) {
      const r = await call(tools, "change_design", { id: "chopshop", ...args });
      expect(r.failed).toBe(true);
      expect(JSON.stringify(store.read("chopshop"))).toBe(before);
    }
  });
});
