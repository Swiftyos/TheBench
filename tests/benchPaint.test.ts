// Colours, part by part: the lists make sense, only what can have a colour gets one, and they survive saving and sharing.
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { loadKernel, type Kernel } from "../src/bench/geometry";
import { assemble } from "../src/bench/machine/model";
import { settle } from "../src/bench/machine/family";
import { dyed, keysOf, nameOf, repaint, rowAt, rowsOf, SETS, told, wear } from "../src/bench/machine/paint";
import { READY } from "../src/bench/ready";
import { Engine } from "../src/bench/sim/engine";
import { COLORS } from "../src/bench/spec";
import { dyes } from "../src/bench/studio/dye";
import { decodePlan, encodePlan, sameBuild, samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { build, type Made, type Plan } from "../src/bench/studio/plan";
import { THINGS } from "../src/bench/things";

let k: Kernel, e: Engine; beforeAll(async () => { k = await loadKernel(); e = await Engine.load(readFileSync("src/bench/sim/engine.wasm")); }, 60000);
const ready = READY.filter((r) => !("chip" in r.plan)).map((r) => [r.id, r.plan as Plan] as const), made = new Map<string, Made>(), of = (id: string) => { const p = ready.find(([x]) => x.endsWith(id))![1]; let b = made.get(id); if (!b) made.set(id, (b = build(k, e, p))); return { p, b }; };
const paintOf = (b: { m: { items: { bits: { c: string }[] }[] } }) => b.m.items.map((i) => i.bits.map((q) => q.c).join()).join(";");

it.each(ready.map(([id]) => id))("%s: its parts, by names a person would use", (id) => {
  const { p, b } = of(id), rows = rowsOf(b, p.look), all = keysOf(b.m.items); expect(rows.length).toBeGreaterThan(0); expect(rows.length).toBeLessThanOrEqual(9);
  expect(new Set(rows.map((r) => r.name)).size).toBe(rows.length); const keys = rows.flatMap((r) => r.keys); expect(new Set(keys).size).toBe(keys.length);
  for (const r of rows) { expect(r.name).toMatch(/^[A-Z0-9][^_]{1,40}$/); expect(r.c).toMatch(/^#[0-9a-f]{6}$/i); expect(told(r, b)).toBeTruthy(); /* As it was designed, nothing counts as changed. */ expect(r.c).toBe(r.was); }
  // Screws, the person's own things and lamps are never on it.
  b.m.items.forEach((it, i) => { if (it.count || it.own) for (const q of all[i]) expect(keys.includes(q ?? "")).toBe(false); it.bits.forEach((q, j) => { if (q.lamp) expect(all[i][j]).toBeNull(); }); });
  // Saved under names that a link will take back.
  const parts = Object.fromEntries(keys.map((x) => [x, "#123456"])); expect(sanitizePlan({ ...p, look: { ...p.look, parts } })?.look.parts).toEqual(parts);
}, 120000);

it("gives furniture, a kart, a rocket and a humanoid lines that make sense, all as designed", () => {
  const base = (sort: string, way: string) => ({ v: 1, ask: way, name: way, blurb: "", sort, way, extras: [], works: "", tune: {}, locked: [], look: { color: COLORS.lime, accent: COLORS.orange, label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [] }) as unknown as Plan;
  for (const [sort, way, some] of [["furniture", "table", ["Legs", "Rails", "Top"]], ["ride", "kart", ["Bodywork", "Welded frame", "Electronics box"]], ["aircraft", "space rocket", ["First stage", "Second stage"]], ["robot", "two legs", ["Body", "Head", "Shoes"]]] as const) {
    const p = base(sort, way), b = build(k, e, p, { kg: 0, price: 0 }), rows = rowsOf(b, p.look); expect(rows.map((r) => r.name)).toEqual(expect.arrayContaining([...some])); for (const r of rows) expect([r.name, r.c]).toEqual([r.name, r.was]);
  }
}, 120000);

it("paints the same shapes, and takes it off again", () => {
  const { p, b } = of("robot-dog"), was = paintOf(b), r = rowsOf(b, p.look)[1], parts = dyed(undefined, r, "#3f7cff"), c = repaint(b, parts); expect(c.shapes).toBe(b.shapes); expect(c).not.toBe(b); expect(paintOf(c)).not.toBe(was);
  const now = rowsOf(c, p.look); expect(now.map((x) => x.name)).toEqual(rowsOf(b, p.look).map((x) => x.name)); expect(now[1].c).toBe("#3f7cff"); expect(now[1].was).toBe(r.was); expect(now[0].c).toBe(rowsOf(b, p.look)[0].c);
  // A part of that row leads back to it, and its own colour takes it off the list.
  const i = c.m.items.findIndex((x) => r.types.includes(x.type)); expect(rowAt(now, c, i, 0)?.id).toBe(r.id); expect(dyed(parts, now[1], r.was)).toEqual({}); expect(paintOf(repaint(c, {}))).toBe(was); expect(paintOf(repaint(c, undefined))).toBe(was); expect(repaint(b, undefined)).toBe(b); expect(repaint(b, { nonsense: "#ffffff" })).toBe(b);
}, 120000);

it("builds, saves and shares a design in the colours that were picked", () => {
  const { p, b } = of("tote-bag"), rows = rowsOf(b, p.look), q: Plan = { ...p, look: { ...p.look, parts: wear(rows, SETS[2].c) } }; expect(sameBuild(p, q)).toBe(true); expect(samePlan(p, q)).toBe(false);
  const back = decodePlan(encodePlan(q)); expect(back?.look.parts).toEqual(q.look.parts); expect(paintOf(build(k, e, back!))).toBe(paintOf(repaint(b, q.look.parts)));
  // Whatever somebody puts in a link, only colours come out.
  const bad = sanitizePlan({ ...p, look: { ...p.look, parts: JSON.parse('{"body":"url(evil)","__proto__":"#ffffff","<b>":"#ffffff","lid":"#FFcc00","n":4}') } } as unknown); expect(bad?.look.parts).toEqual({ lid: "#ffcc00" }); expect(sanitizePlan({ ...p, look: { ...p.look, parts: ["#ffffff"] } } as unknown)?.look.parts).toBeUndefined();
}, 120000);

it("reads colours in typed words", () => {
  const { p, b } = of("robot-dog"), say = (t: string) => { const d = dyes(b, p, t); if (!d) return null; const c = build(k, e, { ...p, look: d.look }); return { only: d.only, pick: d.pick, now: Object.fromEntries(rowsOf(c, d.look).map((r) => [r.name, nameOf(r.c)])) }; }, was = Object.fromEntries(rowsOf(b, p.look).map((r) => [r.name, nameOf(r.c)]));
  /* The collar behind it is part of the head, so it comes along. */ expect(say("make the head black")).toMatchObject({ only: true, now: { ...was, Head: "Black", "Snout collar": "Black" } }); expect(say("make it go faster")).toBeNull(); expect(say("make it hold a rack for red wine")).toBeNull();
  const two = say("blue legs and a red body")!; expect(two.only).toBe(true); expect(two.now.Body).toBe("Red"); expect(Object.entries(two.now).filter(([n]) => /legs?$/i.test(n)).map(([, c]) => c)).toEqual(expect.arrayContaining(["Blue"])); expect(Object.entries(two.now).filter(([n, c]) => /legs?$/i.test(n) && c !== "Blue")).toEqual([]);
  // The one after is what it's to become, and a comma or an "and" keeps two parts apart.
  expect(say("make the blue legs red")!.now.Body).toBe(was.Body); expect(say("make the blue legs red")!.pick).toMatch(/legs? red$/i); expect(say("body navy, head white")!.pick).toMatch(/^Body and underside navy, head/); expect(dyes(b, p, "the rails in #3A7F21 please")!.look.parts).toEqual(dyed(undefined, rowsOf(b, p.look).find((r) => r.name === "Rails")!, "#3a7f21")); expect([nameOf("#2c2e31"), nameOf("#3a7f21"), nameOf("#14264d"), nameOf("#ffd9e6"), nameOf("#f1ede2"), nameOf("#958e81"), nameOf("#f8a31b"), nameOf("#1f2022")]).toEqual(["Charcoal", "Green", "Navy", "Pale pink", "Off-white", "Grey", "Amber", "Black"]);
  // For all of it, with or without a trim, and more than colours in one line.
  expect(say("make it navy")!.now.Body).toBe("Navy"); expect(say("navy with orange")!.pick).toBe("Navy with orange"); expect(say("make it blue and carry 2 kg")).toMatchObject({ only: false, pick: "Blue" }); expect(new Set(Object.values(say("make everything pink")!.now))).toEqual(new Set(["Pink"]));
}, 120000);

it("offers no paint for a stove, and none for food", () => {
  for (const f of THINGS.filter((t) => /^(?:campstove|fireplace|bread|cake)$/.test(t.id))) { const r = f.ready[0], look = { ...r.look, color: COLORS[r.look.color] ?? r.look.color, accent: COLORS[r.look.accent] ?? r.look.accent }, b = assemble(k, e, f.build(settle(f, r.set), look, e)); for (const x of rowsOf(b, look)) expect(`${f.id}: ${x.name}, ${x.dye}`).not.toMatch(/glaze|bread|cake|dough/); }
}, 120000);
