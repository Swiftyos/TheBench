// The workshop shell: room size, doors, windows, sockets, supply, and keeping a workshop plan in the browser.
import { describe, expect, it } from "vitest";
import { load, reshop, shopPlan, store, type Project } from "../src/bench/projects";
import { referenceShop } from "../src/bench/shop/reference";
import { decodeShop, sameShop, sanitizeShop } from "../src/bench/shop/sanitize";
import { addDoor, addSocket, addWindow, dropDoor, dropSocket, dropWindow, editDoor, editSocket, editWindow, readRoom, readSite, readSupply, sanitizeSite, setRoom, setSupply } from "../src/bench/shop/site";
import { readLayout } from "../src/bench/shop/layout";

describe("workshop site", () => {
  it("S1 starts a plan with the layout's main door and reads the room", () => {
    const plan = referenceShop(),
      site = readSite(plan),
      room = readRoom(plan);
    expect(room).toEqual({ length: 11.9, width: 2.2, height: 2.55 });
    expect(site.doors).toHaveLength(1);
    expect(site.doors[0]).toMatchObject({ id: "main", wall: "west", at: 1.1, width: 2.34, height: 2.58 });
    expect(site.windows).toEqual([]);
    expect(site.sockets).toEqual([]);
    expect(readSupply(plan).type).toBe("3ph-400");
  });

  it("S2 sets the room size and refuses a room too small for a bay", () => {
    const plan = referenceShop();
    const next = setRoom(plan, { length: 13, width: 2.5, height: 2.8 });
    expect(readRoom(next)).toEqual({ length: 13, width: 2.5, height: 2.8 });
    expect(() => setRoom(plan, { length: 1, width: 2.2, height: 2.5 })).toThrow(/endZone leaves no room/);
    expect(() => setRoom(plan, { length: 12, width: 0, height: 2.5 })).toThrow(/more than 0/);
  });

  it("S3 shrinks positions back inside the room", () => {
    let plan = addDoor(referenceShop(), { wall: "north", at: 10, width: 1 });
    plan = addSocket(plan, { wall: "east", at: 2.0 });
    const next = setRoom(plan, { length: 12, width: 2.3, height: 2.6 });
    const site = readSite(next);
    expect(site.doors.find((d) => d.id !== "main")?.at).toBeLessThanOrEqual(12);
    expect(site.sockets[0].at).toBeLessThanOrEqual(2.3);
  });

  it("S4 adds, edits and drops doors and keeps the layout door check on the widest door", () => {
    let plan = referenceShop();
    plan = addDoor(plan, { wall: "south", at: 3, width: 1.2, height: 2.1 });
    expect(readSite(plan).doors).toHaveLength(2);
    expect(readLayout(plan).doorW).toBeCloseTo(2.34);
    plan = editDoor(plan, "main", { width: 3.1 });
    expect(readLayout(plan).doorW).toBeCloseTo(3.1);
    expect(readLayout(plan).doorH).toBeCloseTo(2.58);
    plan = dropDoor(plan, "main");
    expect(readSite(plan).doors.map((d) => d.id)).not.toContain("main");
    expect(readLayout(plan).doorW).toBeCloseTo(1.2);
    expect(() => editDoor(plan, "missing", { width: 1 })).toThrow(/no such door/);
    expect(() => editDoor(plan, readSite(plan).doors[0].id, { width: -1 })).toThrow(/more than 0/);
  });

  it("S5 places, edits and drops windows", () => {
    let plan = addWindow(referenceShop(), { wall: "north", at: 99, width: 1.2, height: 1.0, sill: 1.1 });
    const w = readSite(plan).windows[0];
    expect(w.at).toBeCloseTo(11.9);
    expect(w.sill).toBe(1.1);
    plan = editWindow(plan, w.id, { wall: "east", at: 0.5, width: 0.8 });
    expect(readSite(plan).windows[0]).toMatchObject({ wall: "east", at: 0.5, width: 0.8 });
    expect(() => editWindow(plan, w.id, { sill: -0.1 })).toThrow(/0 or more/);
    plan = dropWindow(plan, w.id);
    expect(readSite(plan).windows).toEqual([]);
  });

  it("S6 places, edits and drops sockets with their circuit type", () => {
    let plan = addSocket(referenceShop(), { wall: "south", kind: "commando32", at: 4 });
    const s = readSite(plan).sockets[0];
    expect(s).toMatchObject({ wall: "south", at: 4, kind: "commando32", amps: 32, phase: "3ph" });
    plan = editSocket(plan, s.id, { kind: "single", amps: 13, phase: "L2" });
    expect(readSite(plan).sockets[0]).toMatchObject({ kind: "single", amps: 13, phase: "L2" });
    expect(() => editSocket(plan, s.id, { amps: 0 })).toThrow(/more than 0/);
    plan = dropSocket(plan, s.id);
    expect(readSite(plan).sockets).toEqual([]);
  });

  it("S7 sets the supply type, voltage and current", () => {
    let plan = setSupply(referenceShop(), { type: "3ph-230", volts: 999, amps: 80 });
    expect(plan.utilities.service_volts).toBe(230);
    expect(plan.utilities.service_amps).toBe(80);
    expect(plan.utilities.service_phases).toBe(3);
    expect(readSupply(plan)).toMatchObject({ type: "3ph-230", volts: 230, amps: 80 });
    plan = setSupply(plan, { type: "custom", volts: 380, amps: 60 });
    expect(readSupply(plan)).toMatchObject({ type: "custom", volts: 380, amps: 60 });
    expect(() => setSupply(plan, { type: "3ph-400", volts: 400, amps: 0 })).toThrow(/more than 0/);
    expect(() => setSupply(plan, { type: "bogus" as never, volts: 400, amps: 60 })).toThrow(/Unknown supply/);
  });

  it("S8 drops broken site entries instead of keeping them", () => {
    const site = sanitizeSite(
      {
        doors: [
          { id: "d", wall: "nowhere", at: 1, width: 1, height: 2 },
          { id: "ok", name: "Side", wall: "west", at: 99, width: 1, height: 2 },
        ],
        windows: "no",
        sockets: [{ id: "s", wall: "north", at: 1, kind: "single", amps: 16 }],
        supply_type: "3ph-230",
      },
      { innerL: 11.9, innerW: 2.2 },
    );
    expect(site?.doors.map((d) => d.id)).toEqual(["ok"]);
    expect(site?.doors[0].at).toBeCloseTo(2.2);
    expect(site?.windows).toEqual([]);
    expect(site?.sockets).toHaveLength(1);
    expect(site?.supply_type).toBe("3ph-230");
  });
});

describe("workshop plan persistence", () => {
  it("S9 keeps good plans, drops bad knobs and refuses junk", () => {
    const plan = referenceShop();
    const withSite = { ...plan, layout: { bayW: 0.75, innerL: "bad" }, site: { doors: [], windows: [], sockets: [], supply_type: "3ph-400" as const }, costing: { priced: true } };
    const clean = sanitizeShop(withSite);
    expect(clean).not.toBeNull();
    expect(clean!.name).toBe("Container chopshop");
    expect(clean!.layout).toBeUndefined();
    expect(clean!.site).toMatchObject({ doors: [], windows: [], sockets: [] });
    expect(clean!.costing).toEqual({ priced: true });
    expect(sanitizeShop({ nope: true })).toBeNull();
    expect(decodeShop("not json")).toBeNull();
    expect(sameShop(plan, referenceShop())).toBe(true);
    expect(sameShop(plan, withSite)).toBe(false);
  });

  it("S10 saves a changed workshop project in place and reloads it from storage", () => {
    const p = shopPlan(referenceShop());
    const next = setRoom(p.shop!, { length: 12.4, width: 2.4, height: 2.7 });
    const r = reshop([p], p.id, next);
    expect(r.projects[0]).toMatchObject({ id: p.id, shop: next });
    expect(reshop([p], "other", next).projects[0]).toBe(p);
    const mem = new Map<string, string>();
    const fake = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(store(r.projects, fake)).toBe(true);
    const back = load(fake) as (Project & { shop?: typeof next })[];
    expect(back).toHaveLength(1);
    expect(readRoom(back[0].shop!)).toEqual({ length: 12.4, width: 2.4, height: 2.7 });
    expect(sameShop(back[0].shop!, next)).toBe(true);
  });
});
