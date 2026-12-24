// The X-Plane 11 exporter: every aircraft the Bench can make comes out as a folder X-Plane can load, with the design's own weight, balance and motors in it.
import { beforeAll, describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { FAMILIES } from "../src/bench/machine";
import { heft } from "../src/bench/machine/brains/hover";
import { craftFor, craftOf, folderOf, grounded, trimmed } from "../src/bench/machine/xplane";
import { filesOf } from "../src/bench/machine/xplane/can";
import { papersOf, zipped } from "../src/bench/machine/papers";
import { kit } from "../src/bench/mcp/kit";
import { memory, toolbox } from "../src/bench/studio/tools";
import { craftGoal } from "../src/bench/machine/families/craft";
import { flies } from "../src/bench/machine/xplane/can";
import { make, spread, tools } from "./machineKit";

const FLY = ["drone", "plane", "jet", "vtol", "heli"], LB = 2.2046226218, words = (d: Uint8Array) => new TextDecoder().decode(d);
const shelf = memory();
let e: Awaited<ReturnType<typeof tools>>["e"], k: Awaited<ReturnType<typeof tools>>["k"]; beforeAll(async () => { ({ e, k } = await tools()); }, 60000);
/** The aircraft file as a table, checked for its shape on the way. */
function read(acf: string) {
  const l = acf.split(/\r?\n/), from = l.indexOf("PROPERTIES_BEGIN"), to = l.indexOf("PROPERTIES_END"); expect(l[0]).toBe("I"); expect(l[1]).toMatch(/^1100 /); expect(l[2]).toBe("ACF"); expect(to).toBeGreaterThan(from);
  const t = new Map<string, string>(); for (const x of l.slice(from + 1, to)) { const m = /^P (\S+) ?(.*)$/.exec(x); if (!m) throw new Error(`Not a setting: ${x}`); if (t.has(m[1])) throw new Error(`${m[1]} is there twice`); t.set(m[1], m[2]); }
  return { get: (k: string) => { const v = t.get(k); if (v === undefined) throw new Error(`No ${k}`); return v; }, num: (k: string) => Number(t.get(k)), t };
}
/** Checks an object file says how many points it has, and only uses those. */
function whole(obj: string) {
  const l = obj.split(/\r?\n/), n = /^POINT_COUNTS\s+(\d+)\s+\d+\s+\d+\s+(\d+)/m.exec(obj)!; expect(n).toBeTruthy(); const vt = l.filter((x) => /^VT\s/.test(x)), idx = l.flatMap((x) => (/^IDX/.test(x) ? x.trim().split(/\s+/).slice(1).map(Number) : []));
  expect(vt.length).toBe(Number(n[1])); expect(idx.length).toBe(Number(n[2])); expect(idx.every((i) => i < vt.length)).toBe(true); expect(obj).not.toMatch(/NaN|Infinity|undefined/);
  let open = 0; for (const x of l) { const w = x.trim(); if (w === "ANIM_begin") open++; if (w === "ANIM_end") open--; expect(open).toBeGreaterThanOrEqual(0); } expect(open).toBe(0);
  for (const [, first, many] of obj.matchAll(/^\s*TRIS\s+(\d+)\s+(\d+)/gm)) expect(Number(first) + Number(many)).toBeLessThanOrEqual(idx.length);
}

describe("X-Plane folders", () => {
  it.each(FLY)("makes a whole %s with the design's own numbers", (id) => {
    const b = make(FAMILIES[id]), { folder, files } = craftOf(b, e), a = read(words(files[`${folder}.acf`])), { kg } = heft(b); expect(Object.keys(files).sort()).toEqual(filesOf(folder).sort());
    expect(a.num("acf/_m_empty") + (a.num("acf/_m_fuel_max_tot") || 0)).toBeCloseTo(kg * LB, 1); for (const v of a.t.values()) expect(v).not.toMatch(/NaN|Infinity|undefined/);
    for (const [path, d] of Object.entries(files)) { expect(d.length).toBeGreaterThan(100); if (path.endsWith(".obj")) whole(words(d)); if (path.endsWith(".png")) expect([...d.slice(1, 4)]).toEqual([80, 78, 71]); }
  }, 60000);
  it("joins every rotor to a motor", () => {
    const d = make(FAMILIES.drone), acf = (b: typeof d) => read(words(craftFor(b, e).files[`${folderOf(b.m.name)}.acf`]())), a = acf(d); expect(a.num("acf/_num_engn")).toBe(d.m.rotors.length); expect(a.num("acf/_num_prop")).toBe(d.m.rotors.length); expect(a.num("acf/_num_xmsn")).toBe(d.m.rotors.length); d.m.rotors.forEach((_, i) => expect(a.num(`acf/_xmsn_of_prop/${i}`)).toBe(i)); expect(a.num("acf/_drone_FBW_system")).toBe(1);
    // A helicopter's tail turns with its main rotor, and both need a range of blade angle or X-Plane won't load it.
    const h = make(FAMILIES.heli), t = acf(h); expect([t.num("acf/_num_engn"), t.num("acf/_num_prop"), t.num("acf/_num_xmsn")]).toEqual([1, 2, 1]); for (let i = 0; i < 8; i++) { expect(t.num(`acf/_xmsn_of_engn/${i}`)).toBe(0); expect(t.num(`acf/_xmsn_of_prop/${i}`)).toBe(0); } for (const i of [0, 1]) expect(t.num(`_prop/${i}/_max_pitch`)).toBeGreaterThan(t.num(`_prop/${i}/_min_pitch`));
  }, 60000);
  it("trims it to fly level with nobody on the stick", () => {
    // What the Bench's own flight computer settles on in level flight: a fifth to a quarter of its travel nose up for the jet, a little nose down for the plane.
    expect(trimmed(make(FAMILIES.jet), 23)).toBeGreaterThan(0.18); expect(trimmed(make(FAMILIES.jet), 23)).toBeLessThan(0.32); expect(trimmed(make(FAMILIES.plane), 8.9)).toBeLessThan(-0.05); expect(trimmed(make(FAMILIES.plane), 8.9)).toBeGreaterThan(-0.25); expect(trimmed(make(FAMILIES.drone), 10)).toBe(0);
  }, 60000);
  it.each(FLY)("gives the %s's cockpit dials, levers and a way out of sight", (id) => {
    const b = make(FAMILIES[id]), { folder, files } = craftFor(b, e), o = words(files[`${folder}_cockpit.obj`]()), a = read(words(files[`${folder}.acf`]())); for (const by of ["airspeed_kts_pilot", "altitude_ft_pilot", "vvi_fpm_pilot", "throttle_ratio_all"]) expect(o).toContain(by); expect(o.includes("thrust_vector_ratio")).toBe(id === "vtol"); expect(o.includes("prop_ratio_all")).toBe(id === "heli"); expect(a.num("_obja/1/_obj_flags")).toBe(1165); expect(a.get("_obja/1/_obj_hide_dataref")).toBe("sim/graphics/view/view_is_external");
  }, 60000);
  it("says plainly what can't go", () => {
    for (const id of ["rocket", "jetpack", "launcher"]) if (FAMILIES[id]) { const b = make(FAMILIES[id]); expect(grounded(b.m)).toMatch(/\.$/); expect(() => craftOf(b, e)).toThrow(grounded(b.m)!); }
    expect(grounded(make(FAMILIES.plane).m)).toBeNull();
  }, 60000);
  it("keeps folder names safe", () => { expect(folderOf("Kestrel")).toBe("Kestrel"); expect(folderOf("Big red jet")).toBe("Big-red-jet"); for (const f of filesOf(folderOf("Big red jet"))) expect(f).toMatch(/^[\w./-]+$/); expect(folderOf("../../etc: Más / alto")).not.toMatch(/[/:]|^\./); expect(folderOf("???")).toBe("Aircraft"); });
  it("goes in the kit, with nothing made until it's asked for", () => {
    const b = make(FAMILIES.plane), l = papersOf(b, { kernel: k, engine: e, ask: "a plane" }).files().filter((f) => f.path.startsWith("xplane/")), folder = folderOf(b.m.name); expect(l.map((f) => f.path).sort()).toEqual(filesOf(folder).map((f) => `xplane/${folder}/${f}`).sort()); read(words(l.find((f) => f.path.endsWith(".acf"))!.make()));
    const rocket = make(FAMILIES.rocket); expect(papersOf(rocket, { kernel: k, engine: e, ask: "a rocket" }).files().filter((f) => f.path.startsWith("xplane/"))).toEqual([]);
  }, 180000);
  it("zips into one folder", () => { const b = make(FAMILIES.plane), { folder, files } = craftOf(b, e), out = unzipSync(zipped(Object.fromEntries(Object.entries(files).map(([p, d]) => [`${folder}/${p}`, d])))); expect(Object.keys(out).every((p) => p.startsWith(`${folder}/`))).toBe(true); expect(Object.keys(out)).toHaveLength(Object.keys(files).length); }, 60000);
});
describe("the make_xplane tool", () => {
  it("saves a plane somebody asked for, and turns down a table", async () => {
    const saved: Record<string, Uint8Array> = {}, box = toolbox(async () => ({ ...(await kit()), store: shelf, site: "https://example.test/bench.html", save: (name: string, files: Record<string, Uint8Array>) => { Object.assign(saved, files); return `/made/${name}`; } })), call = async (name: string, a: Record<string, unknown>) => (await box.find((t) => t.name === name)!.run(a, {})) as { say: string; failed?: boolean; data?: any };
    const p = await call("start_design", { words: "a small model plane", name: "Kestrel", kind: "plane" }); expect(p.failed, p.say).toBeFalsy(); const r = await call("make_xplane", { id: p.data.id }); expect(r.failed, r.say).toBeFalsy(); expect(r.say).toContain('"Kestrel" folder'); expect(Object.keys(saved).sort()).toEqual(filesOf("Kestrel").map((f) => `Kestrel/${f}`).sort());
    const t = await call("start_design", { words: "a coffee table", name: "Brew", kind: "table" }), no = await call("make_xplane", { id: t.data.id }); expect(no.failed).toBe(true); expect(no.say).toMatch(/can't go to X-Plane/);
  }, 120000);
});
describe.each(FLY)("every setting of the %s", (id) => {
  it("still comes out whole", () => { for (const [name, set] of spread(FAMILIES[id])) { const b = make(FAMILIES[id], set), no = grounded(b.m); if (no) continue; const { folder, files } = craftFor(b, e), t = words(files[`${folder}.acf`]()); expect(/NaN|Infinity|undefined/.exec(t), name).toBeNull(); read(t); } }, 120000);
});

/** One worked out from its job, the way the app does it. */
const worked = (ask: string) => make(FAMILIES.craft, Object.fromEntries(Object.entries(craftGoal(ask)).map(([id, h]) => [id, h.v])));
// Engine kinds and blade kinds are X-Plane's own words, as its Cessna 172, King Air, S-76 and 747 use them.
const JOBS: [ask: string, is: string, engine: string | null, engines: number, props: number, blades: number][] = [
  ["Make a camera drone that has wings so it can fly 100km and land vtol all on battery", "vtol", "ELE", 5, 5, 0],
  ["a four-seat light airplane that carries 254 kg for 640 nautical miles at 124 knots", "plane", "RCP_INJ", 1, 1, 1],
  ["a turboprop airliner for 72 passengers flying 800 nautical miles at 275 knots", "plane", "TRB_FRE", 2, 2, 1],
  ["an airliner for 165 passengers flying 3400 nautical miles at mach 0.78", "jet", "JET", 2, 0, 9],
  ["a jet that turns at 9 g, dashes at mach 2 and flies 1000 nautical miles with one pilot and 900 kg aboard", "jet", "JET", 1, 0, 9],
  ["a twin engine helicopter for ten people that flies 350 nautical miles at 130 knots", "heli", "TRB_FRE", 2, 2, 3],
  ["a one-person lifting body that glides down to a runway", "jet", null, 0, 0, 0],
];
describe("aircraft worked out from their job", () => {
  it.each(JOBS)("takes %s to X-Plane", (ask, is, engine, engines, props, blades) => {
    const b = worked(ask),
      { folder, files } = craftFor(b, e),
      a = read(words(files[`${folder}.acf`]())),
      { kg } = heft(b),
      p = b.m.powered;
    expect(grounded(b.m)).toBeNull();
    expect(flies(b.m)).toBe(is);
    for (const v of a.t.values()) expect(v).not.toMatch(/NaN|Infinity|undefined/);
    expect((a.num("acf/_m_empty") + (a.num("acf/_m_fuel_max_tot") || 0)) / (kg * LB)).toBeCloseTo(1, 3);
    expect([a.num("acf/_num_engn"), a.num("acf/_num_prop")]).toEqual([engines, props]);
    if (engine) for (let i = 0; i < engines; i++) expect(a.get(`_engn/${i}/_type`)).toBe(engine);
    if (engine) expect(a.num("_prop/0/_prop_type")).toBe(blades);
    if (!p) return;
    // The push and the power it was sized with, in X-Plane's pounds and horsepower.
    if (p.kind === "jet" && engines) expect((a.num("acf/_thrust_max_limit") + a.num("acf/_burner_inc")) * 4.44822).toBeCloseTo((p.kn + p.burner) * 1000, -1);
    if (p.kind === "petrol" || p.kind === "turboprop") expect(a.num("acf/_power_max_limit") * 0.7457).toBeCloseTo(p.kw, 0);
    // A flap for landing brings its slowest speed down, and nothing may be asked to fly slower than it can.
    expect(a.num("acf/_Vso_kts")).toBeLessThanOrEqual(a.num("acf/_Vs_kts"));
    expect(a.num("acf/_Vno_kts")).toBeGreaterThanOrEqual(a.num("acf/_Vs_kts"));
    // Every wheel it stands on is there, at the size it's drawn.
    p.wheels.slice(0, 10).forEach((_, i) => expect(a.num(`_gear/${i}/_tire_radius`)).toBeGreaterThan(0.1));
    const about = words(files["README.txt"]());
    expect(about).not.toMatch(/weighs very little|zoom in/);
    whole(words(files["objects/aircraft.obj"]()));
  }, 300000);
  it.each([
    ["a tiltrotor for 27 people that carries 3600 kg for 860 nautical miles at 266 knots", /tilt/],
    ["an electric ultralight that takes off vertically and carries one person 20 miles at 55 knots", /8 engines at most/],
  ])("says why it can't take %s", (ask, why) => { expect(grounded(worked(ask).m)).toMatch(why); }, 300000);
});
