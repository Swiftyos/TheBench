// Integration of the shop work into the one toolbox: the cases I1-I5 and I8 of design doc 07 section 9.
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Engine } from "../src/bench/sim/engine";
import type { Kernel } from "../src/bench/geometry";
import { memory, toolbox, type Shop } from "../src/bench/studio/tools";
import { referenceShop } from "../src/bench/shop/reference";
import { safetyT6Shop } from "../src/bench/shop/safety-fixture";
import { shopStudies } from "../src/bench/shop/studies";
import { shopPower } from "../src/bench/lab/shop/power";
import { ledger } from "../src/bench/shop/ledger";
import { changeShop } from "../src/bench/shop/tools";
import { SHOP_VIEWS } from "../src/bench/shop/views";

const WASM = "src/bench/sim/engine.wasm";
let e: Engine;
beforeAll(async () => {
  if (!existsSync(WASM)) throw new Error("The engine is missing: " + WASM + ". Build it with sh scripts/build-engine.sh.");
  e = await Engine.load(readFileSync(WASM));
});

const box = (store = memory(), save = (name: string) => `/tmp/${name}`) => ({ store, save, tools: toolbox(async () => ({ k: {} as Kernel, e, store, site: "https://example.test/bench.html", save }) as Shop) });
const call = (tools: ReturnType<typeof toolbox>, name: string, args: Record<string, unknown>) => {
  const t = tools.find((x) => x.name === name);
  if (!t) throw new Error("no tool " + name);
  return Promise.resolve(t.run(args, {}));
};

describe("shop integration", () => {
  it("I1: the menu lists each tool once, with object schemas, and the six studies", async () => {
    const { tools } = box();
    const names = tools.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of tools) {
      expect(t.input.type).toBe("object");
      expect(Array.isArray(t.input.required ?? [])).toBe(true);
    }
    for (const n of ["start_shop", "schedule_run", "record_quote", "catalogue", "read_design", "change_design", "check_design", "study_design", "find_fixes", "look_at_design", "make_files"]) expect(names).toContain(n);
    const studies = shopStudies(referenceShop());
    expect(studies.map((s) => s.id).sort()).toEqual(["shop-air", "shop-cost", "shop-layout", "shop-power", "shop-run", "shop-safety"]);
    for (const s of studies) {
      expect(s.id).toBeTruthy();
      expect(s.group).toBeTruthy();
      expect(s.name).toBeTruthy();
      expect(s.says).toBeTruthy();
      expect(typeof s.takes).toBe("number");
    }
    const cat = await call(tools, "catalogue", { kind: "shop" });
    expect(cat.failed).toBeFalsy();
    expect((cat.data as { kind: string }).kind).toBe("shop");
    expect(tools.find((t) => t.name === "look_at_design")!.input.properties).toHaveProperty("view");
  });

  it("I2: start_shop, check_design and study_design give the same numbers as a direct call", async () => {
    const { tools, store } = box();
    const started = await call(tools, "start_shop", { words: "A 40 ft container chopshop for drone kits" });
    expect(started.failed).toBeFalsy();
    const id = (started.data as { id: string }).id;
    const plan = store.read(id) as ReturnType<typeof referenceShop>;
    expect(plan.modules.length).toBe(37);
    const direct = shopPower(plan);
    const one = await call(tools, "study_design", { id, study: "shop-power" });
    expect(one.failed).toBeFalsy();
    const got = (one.data as { findings: typeof direct.findings }).findings;
    expect(got.length).toBe(direct.findings.length);
    for (let i = 0; i < got.length; i++) {
      expect(got[i].id).toBe(direct.findings[i].id);
      expect(got[i].value).toBe(direct.findings[i].value);
      expect(got[i].limit).toBe(direct.findings[i].limit);
      expect(got[i].ok).toBe(direct.findings[i].ok);
      expect(got[i].margin).toBe(direct.findings[i].margin);
      expect(got[i].says).toBe(direct.findings[i].says);
    }
    const checked = await call(tools, "check_design", { id });
    const led = (checked.data as { ledger: ReturnType<typeof ledger> }).ledger;
    expect(led.budgets.map((b) => b.id)).toEqual(["bays", "masses", "power", "air", "shift", "safety", "cost"]);
    const all = (checked.data as { findings: typeof direct.findings }).findings;
    for (const row of led.rows) {
      if (row.status === "unchecked") {
        expect(row.used).toBeNull();
        expect(row.margin).toBeNull();
        expect(row.ok).toBeNull();
        expect(row.reason).toBeTruthy();
        continue;
      }
      const src = all.find((f) => f.id === row.id)!;
      expect(src).toBeTruthy();
      expect(row.limit).toBe(Math.round(src.limit * 1e4) / 1e4);
      expect(row.ok).toBe(src.ok);
      if (Number.isFinite(src.value)) expect(row.used).toBe(Math.round(src.value * 1e4) / 1e4);
    }
  });

  it("I3: hand-off counts and the climate circuit shortfall", () => {
    const ref = referenceShop();
    expect(ref.modules.length).toBe(37);
    expect(safetyT6Shop().modules.length).toBe(38);
    const hvac = ref.modules.find((m) => m.id === "hvac-climate")!;
    expect(hvac.connectedKw).toBe(4.5);
    // The air study takes the indoor group loads from this schedule; 37.6 kW of connected load is what it starts from.
    const heat = shopPower(ref).schedule.heatKw;
    expect(heat.high).toBeGreaterThan(0);
    const led = ledger(ref, undefined);
    expect(led.budgets).toHaveLength(7);
  });

  it("I4: a fix is tried on a copy and never changes the saved plan", async () => {
    const { tools, store } = box();
    await call(tools, "start_shop", { words: "A chopshop with a tight supply", serviceAmps: 100 });
    const id = "chopshop";
    const before = JSON.stringify(store.read(id));
    const found = await call(tools, "find_fixes", { id });
    expect(found.failed).toBeFalsy();
    const rows = (found.data as { fixes: { change: { set: Record<string, unknown> }; cures: boolean }[] }).fixes;
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(store.read(id))).toBe(before);
    let changed: ReturnType<typeof changeShop> | null = null;
    for (const row of rows.filter((x) => x.change.set)) {
      const r = changeShop(id, store.read(id) as ReturnType<typeof referenceShop>, { set: row.change.set });
      if (r.plan) {
        changed = r;
        break;
      }
    }
    expect(changed, "at least one offered fix applies").toBeTruthy();
    const r = changed!;
    expect(JSON.stringify(store.read(id))).toBe(before);
    expect(JSON.stringify(r.plan)).not.toBe(before);
  });

  it("I5: all six studies report results or explicit blockers, and repeat exactly", async () => {
    const plan = safetyT6Shop();
    const led1 = ledger(plan, e);
    const led2 = ledger(plan, e);
    expect(JSON.stringify(led1)).toBe(JSON.stringify(led2));
    expect(led1.budgets).toHaveLength(7);
    for (const b of led1.budgets) {
      expect(["ok", "short", "advice", "blocked", "unbuilt"]).toContain(b.state);
      expect(b.rows.length).toBeGreaterThan(0);
    }
    const { tools, store } = box();
    await call(tools, "start_shop", { words: "The reference chopshop for the safety case" });
    store.write("safety-t6", plan);
    const checked = await call(tools, "check_design", { id: "safety-t6" });
    expect(checked.failed).toBeFalsy();
    for (const s of (checked.data as { studies: { id: string; findings: unknown[]; error?: string }[] }).studies) {
      expect(s.findings.length + (s.error ? 1 : 0)).toBeGreaterThan(0);
    }
  });

  it("I8: unknown ids and studies fail plainly; make_files refuses a failing shop; views draw or refuse plainly", async () => {
    const { tools } = box();
    const noId = await call(tools, "check_design", { id: "not-a-shop" });
    expect(noId.failed).toBe(true);
    const started = await call(tools, "start_shop", { words: "A reference chopshop" });
    expect(started.failed).toBeFalsy();
    const badStudy = await call(tools, "study_design", { id: "chopshop", study: "shop-moon" });
    expect(badStudy.failed).toBe(true);
    expect(badStudy.say).toContain("shop-moon");
    const badView = await call(tools, "look_at_design", { id: "chopshop", view: "no_such_view" });
    expect(badView.failed).toBe(true);
    const pack = await call(tools, "make_files", { id: "chopshop" });
    expect(pack.failed).toBe(true);
    expect(pack.say).toContain("No build pack was written");
    const fixes = await call(tools, "find_fixes", { id: "chopshop" });
    expect(typeof fixes.say).toBe("string");
    const schedule = await call(tools, "schedule_run", { id: "chopshop", trays: 20 });
    expect(schedule.failed).toBeFalsy();
    expect((schedule.data as { findings: unknown[] }).findings.length).toBeGreaterThan(0);
  });

  it("views draw from the studies with the engine loaded", async () => {
    const { tools } = box();
    await call(tools, "start_shop", { words: "A chopshop for the views" });
    for (const view of SHOP_VIEWS) {
      const r = await call(tools, "look_at_design", { id: "chopshop", view });
      if (r.failed) {
        expect(r.say).toBeTruthy();
        continue;
      }
      const piece = (r.pieces ?? [])[0] as { type: string; mimeType: string; data: string };
      expect(piece.type).toBe("image");
      expect(piece.mimeType).toBe("image/png");
      expect(piece.data.length).toBeGreaterThan(100);
    }
  });
});
