// Parts shaped by their own loads: the loads are right, the shape takes all of them, and the machine weighs what its parts weigh.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { STUFF } from "../src/bench/machine/stuff";
import { READY } from "../src/bench/ready";
import { Engine, type Vec } from "../src/bench/sim/engine";
import { alike, cleanGrown, dressed, growable, grownChecks, grownIn, growPart, hardest, kindOf, loadOf, loadStudies, loadStudy, shelf, stock, swapped, twinOf, withGrown, type Grew, type Load } from "../src/bench/studio/grown";
import { samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { build, type Made, type Plan } from "../src/bench/studio/plan";

/** `leg` is a part of a leg whose loads all come from the machine, `told` one that came with a strength test of its own and passes it. Whatever the dog's legs are called this week. */
let k: Kernel, e: Engine, plan: Plan, b: Made, leg: number, kind: string, load: Load, told: number;
beforeAll(async () => { k = await loadKernel(); e = await Engine.load(readFileSync("src/bench/sim/engine.wasm") as never); plan = READY.find((r) => r.plan && "sort" in r.plan && r.plan.sort === "robot")!.plan as Plan; b = build(k, e, plan); const l = growable(b); leg = l.find((g) => !loadOf(b, g.i)!.told && loadOf(b, g.i)!.back.length)!.i; kind = kindOf(b.m.items[leg].type); load = loadOf(b, leg)!; told = l.find((g) => { const q = loadOf(b, g.i)!; return q.told && g.kind !== kind && !growPart(k, e, b, g.i, [{ how: "lighten", keep: 0.6 }])!.says.includes("thicker"); })?.i ?? -1; }, 180000);
const middle = (g: { lo: Vec; hi: Vec }) => g.lo.map((v, i) => (v + g.hi[i]) / 2) as Vec, near = (a: number, c: number, share: number) => expect(Math.abs(a - c)).toBeLessThanOrEqual(Math.max(1e-9, Math.abs(c) * share));

describe("names and what's kept", () => {
  it("takes the size out of a kind of part, and left from right", () => { expect(kindOf("limb-100-b")).toBe("limb-b"); expect(kindOf("shin-104")).toBe("shin"); expect(kindOf("bracket-12.5")).toBe("bracket"); expect(alike("limb-b")).toBe("limb"); expect(alike("limb")).toBe("limb"); });
  it("trusts nothing that comes in from a link", () => {
    expect(cleanGrown(null)).toEqual({}); expect(cleanGrown({ limb: "x", "__proto__x": [{ how: "lighten" }], "<b>": [{ how: "lighten" }], shin: [{ how: "melt" }] })).toEqual({});
    expect(cleanGrown({ limb: [{ how: "lighten", keep: 99, evil: 1 }, null, { how: "lattice", kind: "gyroid", cell: NaN }] })).toEqual({ limb: [{ how: "lighten", keep: 1 }, null, { how: "lattice", kind: "gyroid" }] });
  });
  it("goes with the plan, and makes it another version", () => { const p = withGrown(plan, { shin: [{ how: "lighten", keep: 0.4 }, null] }), q = sanitizePlan(JSON.parse(JSON.stringify(p)))!; expect(grownIn(q)).toEqual({ shin: [{ how: "lighten", keep: 0.4 }, null] }); expect(samePlan(p, q)).toBe(true); expect(samePlan(p, plan)).toBe(false); expect(samePlan(withGrown(p, {}), plan)).toBe(true); });
});

describe("loads from the machine itself", () => {
  it("finds the dog's legs, and no covers", () => { const l = growable(b); expect(l.length).toBeGreaterThan(1); for (const g of l) { const x = b.m.items[g.i]; expect(b.m.links[x.link].parent >= 0 || loadOf(b, g.i)!.told > 0, x.name).toBe(true); } });
  it("turns a joint exactly as hard as its motor can, and no harder", () => {
    // About the joint, which is where the link's own frame starts.
    for (const g of growable(b)) { const it = b.m.items[g.i], l = loadOf(b, g.i)!, link = b.m.links[it.link], top = b.m.drives.find((d) => d.link === it.link)!.max; for (const { push } of [...l.cases.slice(l.told), ...l.back]) { let M = 0; for (const q of push) { const p = middle(q), a = it.at, c = p.map((v, i) => v + a[i]) as Vec, f = q.force, x = [c[1] * f[2] - c[2] * f[1], c[2] * f[0] - c[0] * f[2], c[0] * f[1] - c[1] * f[0]]; M += (x[0] * link.axis[0] + x[1] * link.axis[1] + x[2] * link.axis[2]) / 1000; } expect(Math.abs(M), `${it.name} ${M}`).toBeLessThan(top * 1.12); } }
  });
  it("puts the dog's weight on every load of a leg", () => { const sum = load.cases[0].push.reduce((a, q) => a.map((v, i) => v + q.force[i]), [0, 0, 0]); expect(Math.hypot(...sum)).toBeGreaterThan(b.kg * 9.81 * 0.9); });
  it("doesn't change with a gram or two", () => { const light = { ...b, kg: b.kg - 0.004 }; expect(JSON.stringify(loadOf(light, leg))).toBe(JSON.stringify(load)); });
  it("says so when a part is too weak to lose anything", () => { const strong = { ...b, m: { ...b.m, drives: b.m.drives.map((d) => ({ ...d, max: d.max * 9 })) } }, g = growPart(k, e, strong, leg, [{ how: "lighten", keep: 0.5 }])!; expect(g.ok).toBe(false); expect(g.says).toMatch(/thicker, not lighter/); }, 60000);
  it("starts from a part's own strength tests", () => { expect(told).toBeGreaterThanOrEqual(0); const l = loadOf(b, told)!, t = b.m.tests.filter((q) => q.kind === "block" && b.m.items.find((x) => x.key === q.item)?.type === b.m.items[told].type); expect(l.told).toBe(t.length); t.forEach((q, i) => expect(l.cases[i]).toMatchObject({ held: (q as any).held, push: (q as any).push, sag: (q as any).sag })); expect(l.list[0].toLowerCase()).toBe(t[0].says.toLowerCase()); });
  it("knows a left part from a right one, and turns the loads over with it", () => {
    const pairs = b.m.items.flatMap((x, i) => { const t = twinOf(b, i); return t ? [{ i, t }] : []; }); expect(pairs.length).toBeGreaterThan(0); expect(twinOf(b, leg)).toBeNull();
    for (const { i, t } of pairs.slice(0, 2)) { const p = loadOf(b, t.of)!, q = loadOf(b, i)!, /* Fine enough that where the little cubes happen to fall doesn't matter. */ A = hardest(e, b.shapes[t.of][0], "petg", p.cases, 5e5), B = hardest(e, b.shapes[i][0], "petg", q.cases, 5e5); expect(q.says).toBe(p.says); A.forEach((w, n) => { near(Math.min(...B[n].pa), Math.min(...w.pa), 0.08); near(B[n].mm, w.mm, 0.05); }); }
  }, 60000);
});

describe("shaping a part of a leg", () => {
  let g: Grew; beforeAll(() => { g = growPart(k, e, b, leg, [{ how: "lighten", keep: 0.4 }])!; }, 180000);
  it("comes out lighter than it prints today and still takes every load from both sides", () => {
    expect(g.ok, g.says).toBe(true); expect(g.kg).toBeLessThan(g.was * 0.9); const ok = STUFF[b.m.items[leg].mat!].ok, ways = [...load.cases, ...load.back];
    // Looked at again with twice as many cubes. A finer look finds a little more at the sharpest spots.
    hardest(e, g.shape, b.m.items[leg].mat!, ways, 4e5).forEach((w, n) => { expect(w.pa[g.up]).toBeLessThan(ok * 1.1); expect(w.mm).toBeLessThan(ways[n].sag! * 1.25); });
  }, 120000);
  it("grows the same part again from what was kept", () => { const again = growPart(k, e, b, leg, g.used)!; expect(again.key).toBe(g.key); expect(again.shape.triangles.length).toBe(g.shape.triangles.length); expect(again.kg).toBe(g.kg); }, 120000);
  it("goes in everywhere that part is used, and the machine weighs that much less", () => {
    const n = b.m.items.filter((x) => kindOf(x.type) === kind).length, m = swapped(b, e, [g]); near(b.kg - m.kg, n * (g.was - g.kg), 1e-6); near(m.kg, m.links.reduce((a, l) => a + l.kg, 0), 1e-9);
    m.m.items.forEach((x, i) => { expect(m.shapes[i][0] === g.shape).toBe(kindOf(x.type) === kind); }); expect(m.m.items[leg].note).toMatch(/^Shaped to its loads\. Print it solid, /); expect(m.m.items[leg].note).not.toMatch(/supports/); /* A web holds itself up. What holds a hollow's roof up is shut in with it. */ const note = (x: Partial<typeof g>) => swapped(b, e, [{ ...g, ...x }]).m.items[leg].note; expect(note({ used: [{ how: "lattice" }, null] })).toMatch(/supports only under the outside\. /); expect(note({ used: [{ how: "shell" }, null], stays: 0.00132 })).toMatch(/can't come out, and adds about 1\.3 g\.$/); expect(b.m.items[leg].fill).not.toBe(1);
  });
  it("leaves a machine as it was when a part is swapped for itself", () => {
    const same: Grew = { ...g, shape: b.shapes[leg][0], kg: b.bulk[leg].kg }, m = swapped(b, e, [same]); near(m.kg, b.kg, 1e-9); b.links.forEach((l, i) => { near(m.links[i].kg, l.kg, 1e-9); l.com.forEach((v, q) => expect(Math.abs(m.links[i].com[q] - v)).toBeLessThan(1e-7)); l.spin.forEach((v, q) => expect(Math.abs(m.links[i].spin[q] - v)).toBeLessThan(Math.max(...l.spin.slice(0, 3)) * 1e-4)); });
  });
  it("waits for a shape the page hasn't got, and uses it once it has", () => {
    shelf.clear(); const p = withGrown(plan, { [kind]: g.used, nothing: [{ how: "lighten" }] }), d = dressed(b, e, p); expect(d.wait.map((w) => w.kind)).toEqual([kind]); expect(d.b).toBe(b); stock([g]); const q = dressed(b, e, p); expect(q.wait).toEqual([]); expect(q.b.kg).toBeLessThan(b.kg); expect(q.plain).toBe(b); expect(grownChecks(q.in)[0]).toMatchObject({ state: "ok", group: "strength" });
  });
  it("finds a shape by the recipe it asked for, even if the part needed more", () => {
    // Far too little to stand on, so it has to end up thicker than it was asked to be.
    shelf.clear(); const thin = [{ how: "lighten" as const, keep: 0.05 }], p = withGrown(plan, { [kind]: thin }), d = dressed(b, e, p, (i, how) => growPart(k, e, b, i, how)); expect(d.wait).toEqual([]); const got = d.in[0]; if (got.ok) expect(got.used[0]!.keep! > 0.05 || got.used.filter(Boolean).length > 1).toBe(true);
    // The page has only what the worker sent back.
    shelf.clear(); stock(d.in); expect(dressed(b, e, p).wait).toEqual([]);
  }, 180000);
  it("shows how hard it works, shaped or not", () => { const m = swapped(b, e, [g]), id = `load-${alike(kind)}`; expect(loadStudies(b, b).map((s) => s.id)).toContain(id); const p = loadStudy(e, b, b, id), q = loadStudy(e, m, b, id); expect(p.findings[0].ok).toBe(true); expect(q.findings[0].ok).toBe(true); expect(q.findings[0].value).toBeGreaterThan(p.findings[0].value); /* One number for every corner of the little cubes. */ expect(q.block!.stress.length).toBe(q.block!.cubes.n.reduce((a, n) => a * (n + 1), 1)); }, 60000);
});

describe("shaping one with a test of its own", () => {
  it("passes that test lighter, and the machine stops asking the solver that can't read it", () => {
    const g = growPart(k, e, b, told, [{ how: "lighten", keep: 0.5 }])!, l = loadOf(b, told)!; expect(g.ok, g.says).toBe(true); expect(g.kg).toBeLessThan(g.was); const w = hardest(e, g.shape, b.m.items[told].mat!, l.cases.slice(0, l.told), 4e5); for (const [n, q] of w.entries()) { expect(q.pa[g.up]).toBeLessThan(STUFF[b.m.items[told].mat!].ok * 1.1); if (l.cases[n].sag) expect(q.mm).toBeLessThan(l.cases[n].sag! * 1.25); }
    const mine = (m: Made) => m.m.tests.filter((t) => t.kind === "block" && b.m.items.find((x) => x.key === t.item)?.type === b.m.items[told].type).length, m = swapped(b, e, [g]); expect(mine(b)).toBeGreaterThan(0); expect(mine(m)).toBe(0); expect(m.m.tests.length).toBe(b.m.tests.length - mine(b)); const id = `load-${alike(g.kind)}`, its = b.m.tests.filter((t) => t.kind === "block" && alike(kindOf(b.m.items.find((x) => x.key === t.item)!.type)) === alike(g.kind)).map((t) => t.id); expect(loadStudies(b, b).find((s) => s.id === id)!.over).toEqual(its); expect(loadStudies(m, b).find((s) => s.id === id)!.over).toBeUndefined();
  }, 180000);
  it("grows the second hand as the first one in a mirror", () => {
    // Lighter loads all round, so that whichever pair the dog has can be shaped.
    const soft = { ...b, kg: b.kg * 0.2, m: { ...b.m, drives: b.m.drives.map((d) => ({ ...d, max: d.max * 0.2 })), tests: [] } }, i = soft.m.items.findIndex((_, n) => twinOf(soft, n)), t = twinOf(soft, i)!; shelf.clear(); const q = growPart(k, e, soft, i, [{ how: "lighten", keep: 0.6 }])!, p = growPart(k, e, soft, t.of, q.used)!; expect(q.ok, q.says).toBe(true); expect(q.kg).toBe(p.kg); expect(q.shape.triangles.length).toBe(p.shape.triangles.length); expect(q.key).not.toBe(p.key);
    const A = e.bulk(p.shape), B = e.bulk(q.shape); near(B.volume, A.volume, 1e-6); expect(B.volume).toBeGreaterThan(0); [0, 1, 2].forEach((a) => expect(Math.abs(B.middle[a] - (a === t.k ? t.by[a] - A.middle[a] : A.middle[a] + t.by[a]))).toBeLessThan(1e-3)); const l = loadOf(soft, i)!; for (const w of hardest(e, q.shape, soft.m.items[i].mat!, l.cases)) expect(w.pa[q.up]).toBeLessThan(STUFF[soft.m.items[i].mat!].ok * 1.05);
  }, 180000);
});
