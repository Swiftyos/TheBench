// The machines in blocks/make.ts and blocks/feed.ts: their sums against answers from books, each one at both ends of its settings, and each one doing its job in the simulator. The edge eyes in blocks/safe.ts are checked at the end.
import { crowded, shattered } from "../src/bench/lab/clash";
import { describe, expect, it } from "vitest";
import { strength } from "../src/bench/lab/strength";
import { compose, construct, type Answers } from "../src/bench/machine/blocks/compose";
import { flight } from "../src/bench/machine/blocks/feed";
import type { Extra } from "../src/bench/machine/blocks/interview";
import { CUTS, cutting, fine, letters, ride, supplies } from "../src/bench/machine/blocks/make";
import type { Set } from "../src/bench/machine/family";
import { about, cost, type Built } from "../src/bench/machine/model";
import { add, EYE, mul, times, turned, type Mat, type Vec } from "../src/bench/sim/engine";
import { study } from "../src/bench/studio/study";
import { play, robot, tools } from "./machineKit";

type Way = { ask: string; way: string; extras: Extra[]; small: Set; big: Set; /** Lightest and heaviest any of them may be. */ kg: [number, number]; /** What pressing its button should set off. */ starts: RegExp };
const WAYS: Record<string, Way> = {
  printer: { ask: "a 3D printer", way: "printer", extras: ["screen", "camera", "enclosure"], small: { "body.bed": 120, "body.high": 100, "body.speed": 30, "body.layer": 0.08 }, big: { "body.bed": 400, "body.high": 450, "body.speed": 300, "body.layer": 0.32 }, kg: [7, 22], starts: /Warming up/ },
  mill: { ask: "a CNC mill for aluminium", way: "mill", extras: ["screen", "enclosure"], small: { "body.long": 150, "body.wide": 150, "body.deep": 40, "body.feed": 100, "body.cuts": "wood" }, big: { "body.long": 1000, "body.wide": 800, "body.deep": 120, "body.feed": 3000, "body.cuts": "wood" }, kg: [12, 50], starts: /spindle/ },
  plotter: { ask: "a pen plotter", way: "plotter", extras: ["screen", "lights"], small: { "plotter.paper": "A5" }, big: { "plotter.paper": "A3" }, kg: [2, 7], starts: /Drawing|Pen|Moving/ },
  belt: { ask: "a conveyor belt that sorts by colour", way: "belt", extras: ["camera", "screen"], small: { "body.long": 300, "body.wide": 60, "body.speed": 0.05, "body.size": 15, "body.kinds": 2 }, big: { "body.long": 2000, "body.wide": 300, "body.speed": 0.5, "body.size": 100, "body.kinds": 4 }, kg: [2, 20], starts: /Sorting|Putting|belt/i },
  feeder: { ask: "a feeder for my cat", way: "dropper", extras: ["screen", "speaker", "camera"], small: { "feeder.portion": 10, "feeder.meals": 1, "feeder.days": 1 }, big: { "feeder.portion": 400, "feeder.meals": 6, "feeder.days": 21 }, kg: [1, 7], starts: /scale to zero|Feeding/ },
  fish: { ask: "An automatic fish feeder", way: "dropper", extras: ["screen", "speaker", "camera", "lights"], small: { "fishfeeder.food": "pellet", "fishfeeder.portion": 0.2, "fishfeeder.meals": 1, "fishfeeder.days": 1, "fishfeeder.edge": 3 }, big: { "fishfeeder.portion": 5, "fishfeeder.meals": 4, "fishfeeder.days": 28, "fishfeeder.edge": 30 }, kg: [0.2, 0.9], starts: /Waking up/ },
  pills: { ask: "a pill dispenser for my grandmother", way: "dropper", extras: ["screen", "speaker"], small: { "pillbox.pills": 1, "pillbox.doses": 1 }, big: { "pillbox.pills": 8, "pillbox.doses": 4, "pillbox.days": 28 }, kg: [0.5, 1.6], starts: /Beeping|Turning/ },
  launcher: { ask: "a tennis ball launcher", way: "launcher", extras: ["motion", "speaker"], small: { "launcher.far": 2, "launcher.balls": 1, "launcher.ball": "pong" }, big: { "launcher.far": 12, "launcher.balls": 5 }, kg: [1.8, 3.6], starts: /Beeping/ },
  folder: { ask: "a t-shirt folder", way: "flaps", extras: ["screen", "speaker"], small: { "folder.wide": 150, "folder.long": 200, "folder.pace": 0.8 }, big: { "folder.wide": 300, "folder.long": 350, "folder.pace": 0.8 }, kg: [1.5, 4], starts: /Left side/ },
};
const build = async (w: Way, extras: Extra[] = [], tune: Set = {}) => { const { k, e } = await tools(); return construct(k, e, compose({ ask: w.ask, name: "Test", sort: ["printer", "mill", "plotter"].includes(w.way) ? "bedmachine" : "handler", way: w.way, extras, look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, tune } as Answers)); };
const fact = (b: Built, id: string) => b.m.facts.find((f) => f.id === id)!.value;
/** Runs it for a while, or until a line comes up that matches. */
const until = (b: Built, says: RegExp | null, most: number, job?: string) => { const s = play(b); s.run(job ? [{ do: job }] : b.m.play.self); while (s.w.t < most && !s.broke && !(says && says.test(s.doing))) s.go(0.05); expect(s.broke).toBeFalsy(); return Object.assign(s, { hud: () => Object.fromEntries(s.brain.hud!()) as Record<string, string> }); };

/** Every part, or those that match, as an exact solid, where it stands before anything moves. */
async function solids(b: Built, want: (item: Built["m"]["items"][number]) => boolean = () => true) {
  const { Manifold, Mesh } = (await tools()).k.m, rest: { at: Vec; turn: Mat }[] = [], eul = (t: Vec): Mat => { const [x, y, z] = mul(t, Math.PI / 180); return times(about([0, 0, 1], z), times(about([0, 1, 0], y), about([1, 0, 0], x))); };
  for (const l of b.m.links) { const up = l.parent < 0 ? { at: [0, 0, 0] as Vec, turn: EYE } : rest[l.parent], base = times(up.turn, eul(l.turn)), at = add(up.at, turned(up.turn, l.at)); rest.push(l.joint === "slide" ? { at: add(at, turned(base, mul(l.axis, l.q * 1000))), turn: base } : { at, turn: l.joint === "hinge" ? times(base, about(l.axis, l.q)) : base }); }
  return b.m.items.flatMap((item, i) => { if (!want(item)) return []; const l = rest[item.link], R = times(l.turn, eul(item.turn)), at = add(l.at, turned(l.turn, item.at)), parts = b.shapes[i].map((s) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))), m = (parts.length > 1 ? Manifold.union(parts) : parts[0]).transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, at[0], at[1], at[2], 1]); return [{ key: item.key, type: item.type, link: item.link, m, box: m.boundingBox(), v: m.volume() }]; });
}
/** Parts touching nothing that leads to the table, parts drawn in the same place, and printed parts that aren't one solid piece. */
async function fit(b: Built & { kit: { stuffed: { b: { type: string } }[] } }) {
  const { k } = await tools(), { Manifold } = k.m, all = await solids(b);
  // How the kit seats its own boards, screens, lamps and knobs isn't this file's business.
  const kits = new globalThis.Set(b.kit.stuffed.map((x) => x.b.type)), theirs = /^(display|ledstrip|encoder|speaker|pir|nfc|mic-i2s|bme280|rx|mosfet|keyboard)/;
  const near: number[][] = all.map(() => []);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], c = all[j]; if ([0, 1, 2].some((x) => a.box.min[x] > c.box.max[x] + 0.7 || c.box.min[x] > a.box.max[x] + 0.7)) continue; if (Manifold.intersection([a.m, c.m]).volume() < 0.5 && a.m.minGap(c.m, 0.7) >= 0.7) continue; near[i].push(j); near[j].push(i); }
  const held = all.map((x) => x.box.min[2] < 0.7), todo = held.flatMap((h, i) => (h ? [i] : [])); while (todo.length) for (const j of near[todo.pop()!]) if (!held[j]) { held[j] = true; todo.push(j); }
  return { floats: all.filter((x, i) => !held[i] && !kits.has(x.type) && !theirs.test(x.type)).map((x) => x.key), inside: crowded(k, b).map((x) => `${b.m.items[x.a].key} in ${b.m.items[x.b].key}: ${Math.round(x.mm3)} mm³`), pieces: shattered(k, b).map((x) => b.m.items[x.i].key) };
}

describe("sums", () => {
  it("cuts with the power Sandvik's milling formula gives", () => {
    // Pc = ap·ae·vf·kc / 60e6 in kW, for a full slot in something that takes 700 N/mm²: 2 × 10 × 600 × 700 / 60e6 = 0.14 kW.
    const c = cutting({ cutter: 10, teeth: 2, ap: 2, tooth: (h) => 700 * h }, 600, 6000); expect(c.watts / 140).toBeCloseTo(1, 2); expect(c.fz).toBeCloseTo(0.05, 6); expect(c.peak).toBeCloseTo(2 * 700 * 0.05, 6);
    // MDF takes 31.44 N per mm² of chip and 3.36 N per mm of edge (Goli and others, Materials 2018), so 1.5 mm deep at 0.06 mm a tooth peaks at 7.87 N.
    expect(cutting(CUTS.wood, 1440, 12000).peak).toBeCloseTo(7.87, 2);
  });
  it("flies a ball the way it should", () => {
    // In a vacuum the range is v² sin 2θ / g. In air a dropped ball takes (u/g) acosh(exp(gh/u²)), where u is the speed it would settle at.
    const g = 9.80665, r = 33.5, bare = flight(10, { r, kg: 0.0577, cd: 0 }, r / 1000 + 1e-6, (40 * Math.PI) / 180); expect(bare.x / ((100 * Math.sin((80 * Math.PI) / 180)) / g)).toBeCloseTo(1, 2);
    const u2 = (2 * 0.0577 * g) / (1.2 * 0.55 * Math.PI * 0.0335 ** 2), h = 3; expect(flight(0, { r, kg: 0.0577, cd: 0.55 }, h + r / 1000).t / ((Math.sqrt(u2) / g) * Math.acosh(Math.exp((g * h) / u2)))).toBeCloseTo(1, 2);
  });
  it("times a straight run as speed up, cruise and slow down", () => { const r = ride(fine([[0, 0, 0], [100, 0, 0]], 0.5), 100, 1000); expect(r.long).toBeCloseTo(100, 6); expect(r.total).toBeCloseTo(1.1, 2); });
  it("draws letters and buys enough power", () => { const w = letters("TEST", 30); expect(w.strokes.length).toBe(8); expect(Math.max(...w.strokes.flat().map((p) => p[1]))).toBeCloseTo(30, 6); for (const watts of [20, 100, 230, 445, 900]) { const s = supplies(24, watts); expect(s.n * s.size * 0.85).toBeGreaterThanOrEqual(watts); } });
});

describe("shape", () => {
  for (const [name, w] of Object.entries(WAYS)) it(`${name}: sound at its usual size, with extras and at both ends`, async () => {
    const { e } = await tools(), found: Record<string, unknown> = {}; for (const [which, extras, tune] of [["usual", [], {}], ["extras", w.extras, {}], ["small", [], w.small], ["big", [], w.big]] as [string, Extra[], Set][]) {
      const b = await build(w, extras, tune), at = `${name}, ${which}`; expect(b.kg, at).toBeGreaterThan(w.kg[0]); expect(b.kg, at).toBeLessThan(w.kg[1]); expect([...b.lo, ...b.hi, cost(b), ...b.m.facts.map((f) => f.value)].every(Number.isFinite), at).toBe(true); expect(Math.abs(b.lo[2]), at).toBeLessThan(0.5);
      expect(strength(e, b).filter((x) => !x.ok).map((x) => x.says), at).toEqual([]); const bad = Object.fromEntries(Object.entries(await fit(b)).filter(([, l]) => l.length)); if (Object.keys(bad).length) found[which] = bad; expect(b.m.notes.some((n) => n.level === "warn"), at).toBe(true);
    } expect(found).toEqual({});
  }, 60000);
  it("keeps the switches and the stop button outside a shut door, and all that moves inside it", async () => {
    for (const name of ["printer", "mill"]) for (const tune of [{}, WAYS[name].small, WAYS[name].big]) {
      const b = await build(WAYS[name], ["enclosure", "screen", "buttons", "camera"], tune), all = await solids(b), door = b.m.links.findIndex((l) => l.name === "door"), sheet = all.find((x) => x.link === door && x.type.startsWith("panel"))!.box, mine = all.filter((x) => /^(estop|dc-inlet|display|button)/.test(x.type)); expect(mine.length).toBeGreaterThan(name === "mill" ? 3 : 2);
      for (const x of mine) { expect(x.box.max[0], x.key).toBeGreaterThan(sheet.max[0] + 10); expect(x.box.max[2], x.key).toBeLessThan(sheet.min[2]); }
      const reach = (l: number): number => (l < 0 ? 0 : reach(b.m.links[l].parent) + (b.m.links[l].joint === "slide" ? b.m.links[l].axis[0] * (b.m.links[l].hi - b.m.links[l].q) * 1000 : 0)); for (const x of all) if (x.link && x.link !== door) expect(x.box.max[0] + reach(x.link), x.key).toBeLessThan(sheet.min[0]);
    }
  }, 60000);
  it("hangs over a fish tank, and gives a cat that likes fish a bowl", async () => { const has = async (w: Way) => { const b = await build(w); return [/^tank-clip/, /^bowl/, /^cell-/].map((t) => b.m.items.some((i) => t.test(i.type))); }; expect(await has(WAYS.fish)).toEqual([true, false, false]); expect(await has({ ...WAYS.feeder, ask: "a feeder for my cat, who loves fish biscuits" })).toEqual([false, true, true]); }, 60000);
  it("lights up every part in one step or another", async () => {
    // The kit's own stand-offs and their countersunk screws aren't this file's business.
    const dark: string[] = []; for (const [name, w] of Object.entries(WAYS)) for (const extras of [[], w.extras] as Extra[][]) { const { m } = await build(w, extras), lit = new globalThis.Set(m.steps.flatMap((s) => s.items ?? [])); dark.push(...new globalThis.Set(m.items.map((i) => i.type).filter((t) => !lit.has(t) && !/^(standoff|screw-m3x\d+-flat)/.test(t)).map((t) => `${name}${extras.length ? " with extras" : ""}: ${t}`))); } expect(dark).toEqual([]);
  }, 60000);
  it("keeps every board under its limit on a hot day, by the page's own study", async () => {
    const { e } = await tools(), hot: string[] = [], full: Extra[] = ["enclosure", "screen", "camera", "speaker", "lights"]; for (const name of ["mill", "printer", "plotter"]) for (const [extras, tune] of [[[], {}], [full, {}], [[], WAYS[name].big], [full, WAYS[name].big], ...(name === "mill" ? [[[], { "body.cuts": "wood" }]] : [])] as [Extra[], Set][]) { const b = await build(WAYS[name], extras, tune), warm = b.m.tests.filter((t) => t.kind === "warm"); expect(warm.length, name).toBeGreaterThan(0); hot.push(...warm.flatMap((t) => study(e, b, t.id).findings.filter((f) => !f.ok).map((f) => `${name} ${extras.length} ${JSON.stringify(tune)}: ${f.name}, ${f.says}`))); } expect(hot).toEqual([]);
  }, 60000);
  it("wires the hot bed and the spindle through boards made for their current", async () => { const names = async (name: string) => (await build(WAYS[name])).m.comps.map((c) => c.value).join("; "); expect(await names("printer")).toMatch(/bed heater, on a heated-bed MOSFET module, 30 A/); expect(await names("mill")).toMatch(/spindle speed controller, 12 to 48 V, 400 W/); }, 60000);
  it("says which extras it left out", async () => { const why = (await build(WAYS.printer, ["mop", "winch"])).kit.why.find((x) => x.what === "Left out"); expect(why?.pick).toBe("Mop and winch"); });
  it("throws gently enough for eyes at every setting", async () => {
    // Toys may carry 2,500 J for each m² of the ball's face (EN 71-1, as QIMA gives it). These stop at 1,600.
    const ball: Record<string, [kg: number, mm: number]> = { tennis: [0.0577, 67], small: [0.032, 50], foam: [0.014, 70], pong: [0.0027, 40] }; for (const [id, [kg, mm]] of Object.entries(ball)) for (const far of [2, 12]) { const b = await build(WAYS.launcher, [], { "launcher.ball": id, "launcher.far": far }), v = fact(b, "speed"); expect((kg * v * v) / 2 / (Math.PI * (mm / 2000) ** 2) / fact(b, "face")).toBeCloseTo(1, 1); expect(fact(b, "face")).toBeLessThanOrEqual(1601); expect(v).toBeLessThanOrEqual(16.01); }
  }, 60000);
});

describe("work", () => {
  for (const [name, w] of Object.entries(WAYS)) it(`${name}: its button sets it going`, async () => { expect(until(await build(w), w.starts, 3, "press").doing).toMatch(w.starts); }, 30000);
  it("prints a vase with the plastic where it should be", async () => {
    // Its walls are 26 mm from the middle at the widest, give or take a ripple. A heavy bed on a long belt has to hold the line as well as a light one.
    for (const tune of [{}, WAYS.printer.big]) { const s = until(await build(WAYS.printer, [], tune), null, 45), h = s.hud(), k = s.specks[0], bed = s.w.place(s.link("bed")), at = [...k.on].flatMap((on, i) => (on ? [i * 3] : [])); expect(parseInt(h.Nozzle)).toBeGreaterThan(200); expect(parseInt(h.Layer)).toBeGreaterThan(10); expect(at.length).toBeGreaterThan(1500); expect(Number(/worst ([\d.]+)/.exec(h["Off the line"])![1])).toBeLessThan(0.2); expect(Math.max(...at.map((i) => Math.hypot(k.at[i] - bed[0], k.at[i + 1] - bed[1])))).toBeLessThan(0.031); expect(Math.min(...at.map((i) => k.at[i + 2]))).toBeGreaterThan(0.08); }
  }, 60000);
  it("mills the whole of a word, pushed off its line by as much as its frame bends", async () => {
    const b = await build(WAYS.mill), s = until(b, /^Cutting/, 20), h = s.hud(); expect(parseFloat(h["Cutting force"])).toBeCloseTo(fact(b, "force"), 1); expect(parseFloat(h["Tool pushed off"])).toBeCloseTo(fact(b, "force") / fact(b, "stiff"), 3); while (s.w.t < 200 && !/^Done/.test(s.doing)) s.go(0.05); expect(s.hud().Cut).toBe("100%"); expect(Number(/worst ([\d.]+)/.exec(s.hud()["Off the line"])![1])).toBeLessThan(0.05);
    // The border stands 16 mm off the word's top and foot and 18 mm off its ends, with 10 mm corners. The groove is laid a mark at a time, each a little over 0.8 mm from the last.
    const k = s.specks[0], at = [...k.on].flatMap((on, i) => (on ? [[k.at[i * 3] * 1000, k.at[i * 3 + 1] * 1000]] : [])), size = [0, 1].map((c) => Math.max(...at.map((p) => p[c])) - Math.min(...at.map((p) => p[c]))), w = letters("TEST", size[0] - 32), ink = w.strokes.reduce((n, l) => n + l.reduce((x, p, i) => x + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0), 0); expect(w.wide / (size[1] - 36)).toBeCloseTo(1, 1); expect((at.length * 0.81) / (ink + 2 * (size[0] + size[1]) - (8 - 2 * Math.PI) * 10)).toBeCloseTo(1, 1);
  }, 60000);
  it("writes within a fifth of a millimetre", async () => { const h = until(await build(WAYS.plotter), /Done/, 40).hud(); expect(parseFloat(h.Drawn)).toBeGreaterThan(0.8); expect(Number(/worst ([\d.]+)/.exec(h["Off the line"])![1])).toBeLessThan(0.2); }, 60000);
  it("sorts a dozen blocks with none wrong", async () => { const h = until(await build(WAYS.belt), /Done/, 60).hud(); expect([h.Right, h.Wrong]).toEqual(["12", "0"]); }, 60000);
  it("weighs out a cat's dinner to within a tenth", async () => { const m = /Done\. (\d+) g in the bowl, (\d+)/.exec(until(await build(WAYS.feeder), /^Done/, 40, "feed").doing)!; expect(m[2]).toBe("50"); expect(Math.abs(Number(m[1]) / 50 - 1)).toBeLessThan(0.1); }, 60000);
  it("feeds fish by the pinch, and drops nothing in between", async () => {
    // Four meals each of flakes and of small pellets. The pieces are far coarser than real food, seven or eight to a drop, so one more or less is already an eighth. Its fact says how close a meal usually is.
    for (const [food, portion] of [["flake", 0.3], ["pellet", 0.2]] as const) { const b = await build(WAYS.fish, [], { "fishfeeder.food": food, "fishfeeder.portion": portion }), s = play(b), got: number[] = [], last = () => parseFloat((Object.fromEntries(s.brain.hud!()) as Record<string, string>)["Last meal"]), rest = (t: number) => { for (const to = s.w.t + t; s.w.t < to; ) s.go(0.05); }; rest(1.5); expect(last(), food).toBe(0); for (let i = 0; i < 4 && !s.broke; i++) { s.run([{ do: "feed" }]); const from = s.w.t; while (s.w.t < from + 10 && !/^Done/.test(s.doing) && !s.broke) s.go(0.05); got.push(Number(/^Done\. ([\d.]+) g/.exec(s.doing)?.[1])); rest(1); expect(last(), `${food}, a second later`).toBe(got[i]); } expect(s.broke).toBeFalsy(); for (const g of got) expect(Math.abs(g / portion - 1) * 100, `${food}: ${got}`).toBeLessThan(fact(b, "within")); }
  }, 60000);
  it("gives every pill of the day", async () => { const h = until(await build(WAYS.pills), /^Done/, 40).hud(); expect([h["Last dose"], h["Taken today"]]).toEqual(["3 of 3", "2 of 2"]); }, 60000);
  it("lands a tennis ball where it was asked to, and waits while somebody is in front", async () => { const s = until(await build(WAYS.launcher, ["motion"]), null, 0.05), far: number[] = []; let held = false, was = ""; while (s.w.t < 40 && !/^Done/.test(s.doing) && !s.broke) { s.go(0.05); held ||= /Holding fire/.test(s.doing); if (s.doing !== was) { was = s.doing; const m = /^Landed ([\d.]+)/.exec(was); if (m) far.push(Number(m[1])); } } expect(far.length).toBe(3); expect(held).toBe(true); for (const x of far) expect(Math.abs(x - 8)).toBeLessThan(0.5); }, 60000);
  it("folds a shirt in the time it says, with torque to spare", async () => { const b = await build(WAYS.folder), s = until(b, /^Folded in/, 20, "fold"), h = s.hud(); expect(parseFloat(/in ([\d.]+) s/.exec(s.doing)![1])).toBeLessThan(7); expect(h.Folded).toBe("1"); expect(parseInt(h["Hardest a servo worked"])).toBeLessThan(60); }, 60000);
});

describe("edge eyes", () => {
  it("see the ground past the brushes and the mop while the side brush turns, and only then say nothing", async () => {
    const { Manifold } = (await tools()).k.m, bad: string[] = []; for (const [name, extras, tune] of [["usual", ["brush", "mop"], {}], ["small", ["brush", "mop"], { "body.long": 280, "body.wide": 280 }], ["large", ["brush", "mop"], { "body.long": 400, "body.wide": 400 }], ["brush only", ["brush"], {}], ["big wheels", ["brush", "mop"], { "wheels.size": 90 }]] as [string, Extra[], Set][]) {
      const b = robot("two wheels", extras, tune), whisk = b.m.links.findIndex((l) => l.name === "whisk"), skin = /^(body|lid|trim)$/, rest = await solids(b, (i) => i.link !== whisk && !skin.test(i.type)), eyes = rest.filter((x) => x.type === "vl53l0x" && x.box.max[2] - x.box.min[2] < 4); expect(eyes.length, name).toBe(2); expect(whisk, name).toBeGreaterThan(0); if (b.m.notes.some((n) => n.title === "No room for the edge eyes")) bad.push(`${name}: says there's no room`);
      const views = eyes.map((x) => { const mid = [0, 1].map((c) => (x.box.min[c] + x.box.max[c]) / 2), top = x.box.min[2] - 0.2; return { key: x.key, m: Manifold.cylinder(top - 0.5, 4, 2.5, 24).translate([mid[0], mid[1], 0.5]) }; }), look = (list: typeof rest, when: string) => { for (const v of views) for (const x of list) if (x.key !== v.key && Manifold.intersection([v.m, x.m]).volume() > 0.5) bad.push(`${name}: ${x.key} in front of ${v.key}${when}`); };
      look(rest, ""); for (let a = 0; a < 120; a += 10) { b.m.links[whisk].q = (a * Math.PI) / 180; look(await solids(b, (i) => i.link === whisk), ` at ${a}°`); }
    } expect(bad).toEqual([]);
  }, 60000);
});
