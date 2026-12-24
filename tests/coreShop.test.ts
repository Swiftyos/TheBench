// What ticked tools can do, what shops sell, and how things get fixed. Tables are held against two sources each, one joint of each kind is worked by hand, wood is held against tests in the papers, and every list of tools is tried with one or two left out.
// Sums by hand are in the comments beside them, so anybody with a calculator can follow. No number here comes from the code it tests.
import { beforeAll, expect, test } from "vitest";
import { BRACES, brace, fixes, inRow, type Fixed, type Side } from "../src/bench/core/joins";
import { carry, faceAt, gripOf, pads, used, worst, type Held } from "../src/bench/core/pads";
import { MAKES_NOTHING, PAGES, REACH, STOCK, WEIGHTS, able, bears, cost, cuts, does, drills, prints, section, stock, weights, type Buy } from "../src/bench/core/shop";
import { hole, itself, punched, share, slid, splits, tears, under, type Kept } from "../src/bench/core/shop/carries";
import { METRIC, SIZES, WOODSCREWS, type Size } from "../src/bench/core/shop/fixings";
import type { Finding } from "../src/bench/lab/finding";
import { isNo, type Ask, type Case, type Gear, type Hold, type Made, type No, type Piece, type Thing, type WayId, type Workshop } from "../src/bench/core/types";
import { READY, fit } from "../src/bench/core/ways/fit";
import { box, disc, rect, type V2 } from "../src/bench/machine/solid";
import type { MaterialId } from "../src/bench/materials";
import { FIXINGS } from "../src/bench/materials/joins";
import { START, TOOLS, TOOL_IDS, type ToolId } from "../src/bench/materials/tools";
import { EYE, cross, dot, len, mul, sub, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";
let g: Gear; beforeAll(async () => { g = await tools(); });

const O: Vec = [0, 0, 0], Z: Vec = [0, 0, 1], Y: Vec = [0, 1, 0], shed = (l: readonly ToolId[], more: Partial<Workshop> = {}): Workshop => ({ tools: [...l], hour: 5, ...more });
const HAND = shed(START.filter((t) => t !== "printer")), PRINT = shed(START), LASER = shed([...START, "diodelaser"]), CO2 = shed([...START, "co2laser"]);
const yes = <T>(x: T | No): T => { if (isNo(x)) throw new Error(x.no); return x; }, why = (x: unknown): string => { if (!isNo(x)) throw new Error("That should have been a no."); return x.no; };
/** Within so many parts in a hundred, one if it doesn't say. */
const near = (got: number, want: number, off = 1) => expect(Math.abs(got / want - 1) * 100, `${got} against ${want} by hand`).toBeLessThan(off);
/** A place at nought: the part's stuff is under it and the thing is on top. */
const hold = (kind: Hold["kind"], is: unknown, more: Partial<Hold> = {}): Hold => ({ id: "h", kind, is, at: O, out: Z, up: Y, thing: "x.thing", port: "p", ...more });
const SQUARE: V2[] = [[-15.5, -15.5], [15.5, -15.5], [15.5, 15.5], [-15.5, 15.5]];
const FOUR = hold("holes", { spots: SQUARE, thread: "M3", d: 3, deep: 4.5, face: rect(42.3, 42.3) }), TWO = hold("holes", { spots: [[-18, 0], [18, 0]], d: 5, deep: 5, face: rect(48, 27) }), BOARD = hold("holes", { spots: [[-25, -17.5], [25, -17.5], [25, 17.5], [-25, 17.5]], d: 3, deep: 1.6, face: rect(5.5, 5.5) });
const still: Case["own"] = { g: O, spin: O, spinup: O, about: O }, asked = (holds: Hold[], cases: Case[], more: Partial<Ask> = {}): Ask => ({ id: "m", name: "Mount", holds, cases, still: [], keep: [], gram: 0, warm: 30, wet: false, ...more });
const one = (h: Hold, f: Vec, m: Vec = O, more: Partial<Case> = {}): Ask => asked([h], [{ says: "The belt pulls.", on: [{ hold: 0, f, m }], own: still, times: 10, from: "run", ...more }]);

test("holes for screws agree with two sources", () => {
  // ISO 273, close and medium, as printed by amesweb.info (Metric Clearance Hole Chart) and by Albany County Fasteners (clearance hole chart). The two agree on every size.
  const ISO: Record<Size, V2> = { M2: [2.2, 2.4], "M2.5": [2.7, 2.9], M3: [3.2, 3.4], M4: [4.3, 4.5], M5: [5.3, 5.5], M6: [6.4, 6.6], M8: [8.4, 9], M10: [10.5, 11] };
  for (const s of SIZES) { expect([METRIC[s].close, METRIC[s].easy], s).toEqual(ISO[s]); expect(METRIC[s].washer[0] >= METRIC[s].d + 0.2 && METRIC[s].nut[0] < METRIC[s].wide[1], s).toBe(true); }
  // Pilot holes: Fabory's table for each size, and Eurocode 5, 10.4.5, which asks for about 0.7 of the screw in softwood.
  const rows = (FIXINGS.screwpilot as unknown as { rows: { screw: number; softwood: number; hardwood: number; clearance: number }[] }).rows;
  for (const w of WOODSCREWS) { const r = rows.find((x) => x.screw === w.d)!; expect([w.soft, w.hard, w.clear], `${w.d} mm screw`).toEqual([r.softwood, r.hardwood, r.clearance]); expect(Math.abs(w.soft - 0.7 * w.d), `${w.d} mm screw`).toBeLessThanOrEqual(0.31); expect(w.hard > w.soft && w.hard < w.d && w.clear > w.d).toBe(true); }
});

test("wood gives where the code's tables and people's tests say it does", () => {
  // Pine of 460 kg/m³, of which 383 counts. A 4 mm bolt along the grain: 0.082 × 0.96 × 383 = 30.2 MPa. Across it: 30.2 / (1.35 + 0.06) = 21.4. Beech, 710 and 592, is no stronger across than along: 0.082 × 0.96 × 592 = 46.6 both ways.
  near(hole("pine", 4, 12).breaks, 30.2); near(hole("pine", 4, 12, { any: true }).breaks, 21.4); near(hole("beech", 4, 12).breaks, 46.6); near(hole("beech", 4, 12, { any: true }).breaks, 46.6);
  // Oriented strands and chips aren't ply. A 4 mm bolt in 12 mm: 65 × 4^-0.7 × 12^0.1 = 31.6 MPa, under the 35.8 of the rule for bolts. The nails' rule is on page 41 of Swedish Wood's Design of timber structures, volume 2, 2022.
  for (const s of ["osb", "chipboard", "mdf"] as const) near(hole(s, 4, 12).breaks, 31.6);
  // Birch ply of 680 kg/m³ and a 20 mm steel dowel: 55.1 MPa on a test bench at 5 mm in, 3% either way (doi 10.52202/080513-0464, table 9). What counts here mustn't be over it.
  expect(hole("ply", 20, 61).breaks).toBeLessThan(55.1); expect(hole("ply", 20, 61).breaks).toBeGreaterThan(0.9 * 55.1);
  // Beams of 100 × 250 mm with a joint 100 mm from the edge it pulls at split when 16.8 kN went each way: the lowest of the 100 mm ones in table 4 (van der Put and Leijten, Delft 2000). By hand: 10.3 × 100 × √(100 / (1 - 0.4)) = 13.3 kN. With the code's 14 it would be 18.1, over what they broke at.
  const kN = splits("pine", 100, 250, 100) / share("pine") / 1000; near(kN, 13.3); expect(kN).toBeLessThan(16.8);
  // What a pin tears out of a board on its way to the edge. Three bolts four inches from the end of wood an inch and a half thick, good for 219 psi: 3,938 lb (Structure magazine's worked example of the American rule, equation E.3-2). That's 1,313 lb, or 5,840 N each.
  near(((tears("ply", 12.7, 38.1, 101.6) / slid("ply")) * 219 * 6894.76) / 1e6, (3938 / 3) * 4.44822);
  // In a print, the ring round a 22 mm bearing, 5.5 mm of PETG and 7 deep: 2 × (16.5 - 0.383 × 22) × 14 / √3 × 7 = 914 N. The side of the hole would take 22 × 7 × 14 = 2,156.
  near(tears("petg", 22, 7, 16.5), 914);
  // What wood may be worked at in a joint: × 0.8 because it lasts for days, / 1.3 for joints, and / 1.5 for a push that turns out harder than anybody thought. For good it's 0.6, 1.3 and 1.35. Eurocode 5, 2.4 and 3.1, and EN 1990, table A1.2(B).
  near(share("pine"), 0.4103, 0.1); near(share("pine", { long: true }), 0.3419, 0.1);
  // Birch ply shears at 9.5 MPa in its own plane, poplar ply of 450 kg/m³ at 3.5. Both × 0.4103. Ply takes far less of that than of bending.
  near(slid("ply"), 3.898); near(slid("laserply"), 1.436); for (const s of ["ply", "laserply", "softply"] as const) expect(slid(s), s).toBeLessThan(0.5 * bears(s).ok);
  // How near an edge, tables 10.2 and 10.4 of the same book: a 4 mm screw in a drilled hole 12, 5 and 5 widths, a 5 mm one 12, 7 and 5, a bolt 7, 4 and 5.
  const room = (t: number, says: RegExp) => { const l = yes(fixes({ stuff: "pine", t: 18 }, { stuff: "pine", t }, "lap", HAND, { apart: false })), f = l.find((x) => says.test(x.says)); if (!f) throw new Error(`No ${says} among: ${l.map((x) => x.says).join(" / ")}`); return f.room; }; expect(room(18, /^A 4 × /)).toEqual([48, 20, 20]); expect(room(44, /^A 5 × /)).toEqual([60, 35, 25]); expect(room(44, /^An M8 /)).toEqual([56, 32, 40]);
  // Two screws ten widths apart count for 2^0.85 = 1.8 and five apart for √2. Three bolts five apart: 3^0.9 × (5 / 13)^0.25 = 2.12. Pages 41 and 45.
  near(inRow(2, 10), 1.8); near(inRow(2, 5), Math.SQRT2); near(inRow(3, 5, true), 2.12); expect(inRow(1, 5, true)).toBe(1); expect(inRow(2, 20)).toBe(2);
});

test("one joint of each kind comes out as it does by hand", () => {
  const joint = (a: Side, b: Side, how: "lap" | "edge", shop: Workshop, like: RegExp, w: Partial<Parameters<typeof fixes>[4]> = {}): Fixed => { const l = yes(fixes(a, b, how, shop, { apart: false, full: true, ...w })), x = l.find((y) => like.test(y.says)); if (!x) throw new Error(`No ${like} among: ${l.map((y) => y.says).join(" / ")}`); return x; }, pine: Side = { stuff: "pine", t: 18 }, petg = (t: number): Side => ({ stuff: "petg", t }), clear: Side = { stuff: "acrylic", t: 3 };
  // A 4 × 35 mm screw through 18 mm of pine into 18 more, by Eurocode 5, 8.7.1. It counts as thin as 1.1 × its 2.4 mm core: 2.64 mm. 95 pines in 100 weigh more than 460 / 1.2 = 383 kg/m³, so the wood takes 0.082 × 0.974 × 383 = 30.6 MPa, and a screw this thin does as well across the grain.
  // The core bends for good at 0.3 × 400 × 2.64^2.6 = 1,497 N·mm. 1.15 × √(2 × 1,497 × 30.6 × 2.64) = 566 N, × 0.4103 = 232 N.
  // Pulled: 108.25 × (460 / 1120)² × 4 × 13 = 949 N gets it out of the wood, / 5.5 = 173 N. Its head comes through sooner: 3 × 0.007 × 383 × 0.8 / 1.3 = 4.95 MPa on the ring between 8 and 4.7 mm, 32.9 mm², is 163 N.
  // It gives 460^1.5 × 4 / 23 = 1,716 N/mm once it has slid 0.35 mm across its 4.7 mm hole: 232 / (232 / 1,716 + 0.35) = 478 N/mm.
  const screw = joint(pine, pine, "lap", HAND, /^A 4 × 35 mm wood screw/); near(screw.shear, 232.1); near(screw.pull, 163.1); near(screw.stiff.shear / 1000, 478.3); expect(screw.drill).toEqual([4.5, 2.5]); expect(screw.room.slice(0, 2)).toEqual([48, 20]); expect(screw.undo).toBe("tool");
  // For good, wood keeps 0.6 where it had 0.8. Pushed sideways that's over 1.35 where it was over 1.5.
  near(screw.always.pull / screw.pull, 0.75); near(screw.always.shear / screw.shear, 0.8333);
  // An M8 bolt in the same. 0.082 × 0.92 × 383 / 1.47 = 19.7 MPa. The bolt tips over in its hole at (√2 - 1) × 19.7 × 18 × 8 = 1,173 N, × 0.4103 = 481 N. But it stays seven widths from the end and four from the side, and 32 mm from the side it splits the board sooner: 10.3 × 18 × √32 × 0.4103 = 430 N.
  const bolt = joint(pine, pine, "lap", HAND, /^An M8/); near(bolt.shear, 430.3); expect(bolt.room.slice(0, 2)).toEqual([56, 32]);
  // An M5 bolt through two 2 mm steel plates. The side of the hole gives first: 141 MPa × 5 × 2 = 1,410 N.
  near(joint({ stuff: "steel", t: 2 }, { stuff: "steel", t: 2 }, "lap", HAND, /^An M5/).shear, 1410);
  // Wood glue: where grains cross the wood rolls apart at 2 × 0.4 MPa. × 0.4103 × 400 mm² = 131 N. It never comes apart again.
  const glue = joint(pine, pine, "lap", HAND, /glue/); near(glue.shear, 131.3); expect(glue.undo).toBe("never"); expect(yes(fixes(pine, pine, "lap", HAND, { apart: true })).some((x) => x.undo === "never")).toBe(false);
  // An M4 screw that cuts its thread in PETG, 7 MPa across its layers. The thread takes 0.5 × π × 4 × 8.2 × 7 = 361 N, but its washer only π / 4 × (9² - 4.3²) × 7 = 344 N.
  const cut = joint(petg(3), petg(12), "lap", PRINT, /M4 .*cuts its own thread/); near(cut.pull, 343.7); near(cut.drill[1], 0.83 * 4 + 0.3);
  // An M4 nut in a pocket: a ring of 0.866 × 7² - π / 4 × 4.5² = 26.5 mm² × 7 MPa × 0.6 = 111 N. In PLA that's 127 N. Square nuts broke out of finished prints at 435 N with a tenth of the inside filled and 594 with a fifth (Applied Sciences 2024, 14, 5172), so about 514 at 15%. A six-sided one bears on a fifth less: 412.
  near(joint(petg(3), petg(12), "lap", PRINT, /M4 .*nut that waits/).pull, 111.4); const pla: Side = { stuff: "pla", t: 12 }, held = joint({ ...pla, t: 3 }, pla, "lap", PRINT, /M4 .*nut that waits/).pull; near(held, 127.3); expect(412 / held).toBeGreaterThan(3);
  // Two tabs in two slots in 3 mm acrylic, 14 MPa and half of that at sharp corners: 2 × 7 × 3 × 3 = 126 N sideways. The M3 nut pulls on 5.5 - 3.4 = 2.1 mm of edge: 7 × 2.1 × 3 = 44 N.
  const tabs = joint(clear, clear, "edge", CO2, /tabs .*M3/); near(tabs.shear, 126); near(tabs.pull, 44.1); expect(tabs.lines!.slots).toHaveLength(2); expect(tabs.needs).toContain("co2laser");
  // The same in 4 mm poplar ply: the tabs shear off first, 0.5 × 2 × 12 × 4 × 1.436 = 69 N, and they need 69 / (2.8 × 4 × 1.436) = 4.3 mm of ply between a slot and the edge. With 3 mm it's 2 × 1.4 × 3 × 4 × 1.436 = 48 N.
  const thin: Side = { stuff: "laserply", t: 4 }, two = yes(fixes(thin, thin, "edge", LASER, { apart: true, full: true })).filter((x) => /tabs .*M3/.test(x.says)); expect(two).toHaveLength(2); near(two[0].shear, 68.9); near(two[0].room[1], 2 + 4.29); near(two[1].shear, 48.2); expect(two[1].room[1]).toBe(5);
  // An M4 bolt through two pieces of 4 mm birch ply. It tips over in its hole at (√2 - 1) × 65.3 × 4 × 4 × 0.4103 = 178 N. With only 6 mm from its middle to the edge the strip shears out: 1.4 × (6 - 4.7 / 2) × 4 × 3.898 = 80 N.
  const lap = yes(fixes({ stuff: "ply", t: 4 }, { stuff: "ply", t: 4 }, "lap", HAND, { apart: true })).filter((x) => /^An M4/.test(x.says)); expect(lap).toHaveLength(2); near(lap[0].shear, 177.5); near(lap[1].shear, 79.7); expect(lap[1].room[1]).toBe(6); expect(lap[0].room[1]).toBeGreaterThan(10);
  // A 40 mm corner brace, 15 wide and 1.5 thick, its first hole 13 mm from the corner. Its foot bends for good at 141 × 15 × 1.5² / 6 = 793 N·mm, 12.25 mm out: 64.7 N.
  // Pushed along, by statics alone: its screws are 13 and 31 mm out, 18 apart, so the near one gets 31 / 18 = 1.72 of the push. A 3.5 × 20 mm screw stands (7 - 4) / 3.5 × 2.1 = 1.8 mm proud, so 16.7 mm of it go in, and its 2.31 mm core may push 1.15 × √(2 × 1,058 × 30.7 × 2.31) × 0.4103 = 183 N. 183 / 1.72 = 106 N.
  const corner = joint(pine, pine, "edge", HAND, /40 mm corner brace/); near(corner.pull, 64.7); near(corner.shear, 106.1);
  // The 60 mm one is 2 thick with its holes at 20.5 and 51. Pulled, its foot pries: the lever is 19.5 mm before the first screw and 1.25 × 19.5 beyond, so that screw gets 1 + 1 / 1.25 = 1.8 of the pull (EN 1993-1-8, table 6.2). 12.7 mm of thread hold 108.25 × 0.1687 × 3.5 × 12.7 / 5.5 = 148 N, for good × 0.75 = 111, and 111 / 1.8 = 61.5 N.
  near(joint(pine, pine, "edge", HAND, /60 mm corner brace/).always.pull, 61.5);
  // An M8 wide washer, 24 mm across, punches out of 3 mm ply at 3.2 MPa all round: π × 24 × 3 × 3.2 × 0.4103 = 297 N, long before it presses into it.
  near(punched("ply", 24, 3), 297); near(under("ply", 24, 8.4, { thick: 3 }), 297); expect(under("ply", 24, 8.4, { thick: 18 })).toBeGreaterThan(297);
  // $3 of parts, half an hour at $5, an hour of a machine at a cent a minute, and 0.2 kg at a tenth of a cent a gram.
  near(cost({ buy: 3, hands: 30, machine: 60, kg: 0.2 }, HAND, 0.001).total, 3 + 2.5 + 0.6 + 0.2, 1e-6);
  // Nothing holds two bits of thin card, and it says so.
  expect(why(fixes({ stuff: "greycard", t: 2 }, { stuff: "greycard", t: 2 }, "edge", HAND))).toMatch(/^Nothing your tools can do holds 2 mm/);
});

test("every tool has numbers or says why it makes nothing, and every number says where it's from", () => {
  for (const t of TOOL_IDS) { expect(!!REACH[t] !== !!MAKES_NOTHING[t], `${t} has both or neither`).toBe(true); const d = does(t); expect(d === true || /^[A-Z].{5,}\.$/.test(d), `${t}: ${d}`).toBe(true); }
  let n = 0; for (const t of TOOL_IDS) for (const [stuff, key, v, sure, from] of REACH[t] ?? []) {
    n++; const id = `${t} ${stuff} ${key}`; expect(["maker", "tested", "usual", "sum"], id).toContain(sure); expect((typeof v === "number" ? [v] : v).every((x) => Number.isFinite(x)), id).toBe(true);
    // Read off a page or measured by somebody: then it names the page. The rest is what's usual, or worked out from other rows.
    if (sure === "maker" || sure === "tested") expect(!!from, `${id} says "${sure}" but not by whom`).toBe(true); if (from) expect(from === "tool" ? !!TOOLS[t].shop || !!TOOLS[t].eg : /^https:\/\/[^ ]+$/.test(PAGES[from]), id).toBe(true); }
  expect(n).toBeGreaterThan(300);
  expect(new Set(STOCK.map((s) => s.id)).size).toBe(STOCK.length);
  for (const s of STOCK) { expect(/https?:\/\//.test(s.from) || (s.sure === "usual" && s.from.length > 12) || /materials\//.test(s.from), `${s.id}: ${s.from}`).toBe(true); expect(s.price > 0 && s.kg > 0 && s.long > 0 === (s.form !== "spool"), s.id).toBe(true); }
  for (const w of WEIGHTS) { expect(w.from, w.id).toMatch(/^https:\/\//); const area = w.shape === "square" ? w.w ** 2 : (Math.PI / 4) * w.w ** 2; near(w.kg, (area - (Math.PI / 4) * w.hole ** 2) * w.t * 7.85e-6, 2); }
  // Small sizes somebody buys for one job: strips and squares from 6 to 45 mm, dowels from 3 to 25, thin sheets, rods, thread, flats and angles.
  const has = (stuff: RegExp, form: string, w: [number, number], t: [number, number] = [0, 1e3]) => STOCK.filter((s) => stuff.test(s.stuff) && s.form === form && s.w >= w[0] && s.w <= w[1] && s.t >= t[0] && s.t <= t[1]).length, metal = /steel|al/;
  expect(has(/./, "strip", [6, 45], [0, 12])).toBeGreaterThan(5); expect(has(/./, "dowel", [3, 8])).toBeGreaterThan(2); expect(has(/./, "dowel", [9, 25])).toBeGreaterThan(2); expect(has(/ply/, "sheet", [100, 700], [1.5, 6])).toBeGreaterThan(5); expect(has(/mdf/, "sheet", [100, 700], [1.5, 12])).toBeGreaterThan(2);
  for (const f of ["rod", "thread", "strip", "angle"]) expect(has(metal, f, [2, 60]), f).toBeGreaterThan(1);
  // A 2 m steel rod, 8 mm across, weighs 0.79 kg.
  const rod = STOCK.find((s) => s.stuff === "steel" && s.form === "rod" && s.w === 8)!; near(rod.kg, (50.27 * rod.long * 7.85) / 1e6); near(section(rod), 50.27);
});

test("what each stuff may be worked at", () => {
  const ok = (s: MaterialId, o: Parameters<typeof bears>[1] = {}) => bears(s, o).ok;
  // Printed: half across the layers, and far less for good.
  near(ok("pla"), 16); near(ok("pla", { across: true }), 8); near(ok("pla", { long: true }), 1.3, 3); near(ok("petg"), 14); near(ok("petg", { long: true }), 3.4, 2);
  // Pine: 14 MPa along the grain × 0.8 / 1.3 / 1.5 = 5.74, and only 0.4 × 0.41 = 0.16 pulled across it. Steel: 235 / 1.67 = 141.
  near(ok("pine"), 5.74); near(ok("pine", { across: true }), 0.164, 2); near(ok("steel"), 140.7); expect(ok("pine", { across: true }) / ok("pine")).toBeLessThan(0.05);
  // Indoor boards fall apart in the wet. Anything printed goes soft when it's warm.
  expect(ok("mdf", { wet: true })).toBe(0); expect(ok("pla", { warm: 55 })).toBeLessThan(0.5 * ok("pla")); for (const s of ["pine", "ply", "petg", "acrylic", "mdf"] as MaterialId[]) expect(ok(s, { long: true }), s).toBeLessThan(ok(s));
});

test("hand tools, then a printer, then a laser as well", () => {
  const h = able(HAND), p = able(PRINT), l = able(LASER);
  for (const k of ["stick", "rectangle", "rod", "drill"] as const) expect([h[k], p[k], l[k]], k).toEqual([true, true, true]); expect([isNo(h.outline), isNo(h.print), isNo(p.outline), p.print, l.outline, l.print]).toEqual([true, true, true, true, true, true]);
  // What it can't do, it names a tool for, with a price, the cheapest first.
  for (const [x, t] of [[h.outline, "diodelaser"], [h.print, "printer"]] as const) { expect(isNo(x) && x.would?.map((w) => w.tool)).toContain(t); expect(isNo(x) && x.would!.every((w, i, l) => !i || w.cost! >= l[i - 1].cost!)).toBe(true); expect(isNo(x) && x.would![0].cost! > 50 && x.would![0].says).toMatch(/would do it, about \$\d+\.$/); }
  for (const x of Object.values(able(shed([])))) expect(isNo(x)).toBe(true); expect(fit.can(HAND)).toBe(true); expect(isNo(fit.can(shed([])))).toBe(true);
  // The laser cuts any line, up to its real thickness and inside its real bed. It takes the shop's own list, not a wish.
  const four = yes(cuts(LASER, "laserply", 4, "any"))[0]; expect([four.tool, four.line, four.bed, four.most]).toEqual(["diodelaser", "any", [381, 305], 4]); expect(four.kerf > 0.05 && four.kerf < 0.3 && four.off <= 0.3).toBe(true); expect(why(cuts(LASER, "laserply", 5, "any"))).toMatch(/cuts laser plywood up to 4 mm thick, and this is 5/); expect(yes(cuts(LASER, "laserply", 9))[0].tool).not.toBe("diodelaser");
  expect(isNo(cuts(LASER, "steel", 1, "any"))).toBe(true); for (const s of stock(shed(["diodelaser"]), { form: "sheet" })) expect(Math.min(s.w, s.long) <= 305 && Math.max(s.w, s.long) <= 381, s.id).toBe(true); expect(stock(shed(["diodelaser"]), { form: "sheet" }).map((s) => s.stuff)).toContain("laserply"); expect(stock(LASER, { form: "sheet" }).length).toBeGreaterThan(stock(shed(["diodelaser"]), { form: "sheet" }).length);
  // The printer's bed is its own row's, unless they say what theirs is. A number of theirs can't make a machine do what it never does.
  expect(yes(prints(PRINT, "petg")).bed).toEqual([256, 256, 256]); expect(yes(prints(shed(START, { mine: { printer: { bed_x: 180 } } }), "petg")).bed[0]).toBe(180); expect(why(cuts(shed(["handsaw"], { mine: { handsaw: { thick: 12 } } }), "pine", 18))).toMatch(/up to 12 mm/); expect(isNo(cuts(shed(["handsaw"], { mine: { handsaw: { thick: 12 } } }), "steel", 3))).toBe(true); expect(isNo(prints(PRINT, "abs"))).toBe(true);
  // Whatever it can cut to length, it can buy: spools only with a printer. A plain disc needs a drill before it goes on a bolt.
  expect(stock(HAND, { form: "spool" })).toEqual([]); expect(stock(PRINT, { form: "spool" }).length).toBeGreaterThan(0); expect(stock(shed([]))).toEqual([]); expect(weights(HAND, 8).length).toBeGreaterThan(weights(shed([]), 8).length);
  // The smallest bit that isn't too small, and how wide the hole really comes out.
  const hole = yes(drills(HAND, "pine", 8, 18)); expect(hole.d).toBe(8); expect(hole.over > 0 && hole.over < 0.5 && hole.place >= 0.5).toBe(true); expect(why(drills(HAND, "pine", 48, 18))).toMatch(/^None of your drill bits makes a 48 mm hole/); expect(why(drills(HAND, "pine", 2.5, 90))).toMatch(/^The deepest your bits drill/); expect(why(drills(shed(["handsaw"]), "pine", 8, 18))).toMatch(/no drill among the tools you've ticked, so nothing can make an 8 mm hole/);
});

const BEARING: Thing = { id: "flange", name: "Flange bearing, 8 mm", from: "bought", pieces: [{ id: "flange", name: "Flange bearing", bits: [], pose: { at: O, turn: EYE }, kg: 0.03, price: 2.5, how: "buy" }], ports: [{ id: "in", kind: "seat", is: { d: 22, long: 7 }, at: O, out: [0, 0, -1], up: Y }, { id: "holes", kind: "holes", is: { spots: [[-18, 0], [18, 0]], d: 5, deep: 5, face: rect(48, 27) }, at: [0, 0, 5], out: [0, 0, -1], up: Y }] };
/** A place of every kind there is, held every way it can be. */
const PLACES: Hold[] = [FOUR, TWO, BOARD, hold("holes", { spots: [[0, 0]], d: 4.5, deep: 3, face: rect(20, 20) }), hold("holes", { spots: [[-8, 0], [8, 0]], thread: "M6", d: 6, deep: 12, face: disc(20, 24) }), ...([undefined, ["turns"], ["slides"], ["turns", "slides"]] as Hold["free"][]).flatMap((free) => [hold("pin", { d: 8, long: 18 }, { free }), hold("shaft", { d: 5, long: 20 }, { free }), hold("seat", { d: 10, long: 20 }, { free })]),
  hold("pin", { d: 8, long: 18, nuts: 16 }), hold("pin", { d: 8, long: 18, most: 45, nuts: 16 }), hold("pin", { d: 8, long: 18, most: 35 }, { free: ["turns"] }), hold("pin", { d: 6, long: 18 }, { loose: true }), ...(["screw", "press", "clamp", "turns", "slides"] as const).map((grip) => hold("bore", { d: 8, long: 7, grip }, grip === "turns" || grip === "slides" ? { free: [grip] } : {})), hold("seat", { d: 22, long: 7, kept: true }), hold("seat", { d: 22, long: 7, kept: true }, { or: [{ thing: BEARING, takes: "in", gives: "holes" }] }), hold("seat", { d: 10, long: 30, quick: true }),
  hold("face", { line: rect(30, 20) }), hold("face", { line: rect(30, 20), mu: 0.3 }, { loose: true }), hold("eye", { d: 2 }), hold("eye", { d: 6 }), ...(["seen", "heard", "pressed", "plugged"] as const).map((x) => hold("window", { line: rect(20, 10), for: x, back: 8 })), hold("plug", { type: "usb-c", pins: [] }), hold("foot", { r: 3, mu: 0.4 }, { thing: "", port: "" }), hold("hand", {}, { thing: "", port: "" })];
const WAYS: [MaterialId, WayId][] = [["pine", "stick"], ["ply", "sheet"], ["laserply", "sheet"], ["acrylic", "sheet"], ["petg", "print"], ["petg", "cover"], ["steel", "fit"]];
const PAIRS: [Side, Side, "lap" | "edge"][] = ([["pine", 18, "pine", 18], ["ply", 12, "ply", 12], ["ply", 6, "pine", 18], ["laserply", 4, "laserply", 4], ["mdf", 9, "mdf", 9], ["acrylic", 3, "acrylic", 3], ["petg", 3, "petg", 12], ["steel", 2, "steel", 2]] as [MaterialId, number, MaterialId, number][]).flatMap(([a, s, b, t]) => (["lap", "edge"] as const).map((how): [Side, Side, "lap" | "edge"] => [{ stuff: a, t: s }, { stuff: b, t }, how]));
/** Words that only make sense to somebody who has the tool. */
const WORDS: [RegExp, ToolId[]][] = [[/sandpaper/i, ["sandblock"]], [/\bhammer/i, ["hammer"]], [/\bclamp(s|ed)\b/i, ["clamps"]], [/\bfiled?\b/i, ["files"]], [/\bhacksaw/i, ["hacksaw"]], [/\bhand ?saw/i, ["handsaw"]], [/\bkeys?\b/i, ["hexkeys"]], [/\bspanners?\b/i, ["spanners"]], [/\bpliers\b/i, ["pliers"]], [/\bdriver\b/i, ["screwdrivers", "drill"]], [/\bdrill\b/i, ["drill", "drillpress"]], [/solder|melt/i, ["solderingiron" as ToolId]]];

test("nothing asks for a tool that isn't ticked, whichever one or two are left out", () => {
  const all = [...START, "diodelaser" as ToolId], lists = [all, ...all.map((a) => all.filter((t) => t !== a)), ...all.flatMap((a, i) => all.slice(i + 1).map((b) => all.filter((t) => t !== a && t !== b))), [], ["hexkeys"], ["drill"], ["printer"], ["diodelaser"]] as ToolId[][]; expect(lists.length).toBe(1 + 19 + 171 + 5);
  let held = 0, joined = 0, refused = 0, told = 0; const bad = new Set<string>();
  for (const l of lists) {
    const shop = shed(l), ticked = new Set(l), gone = all.filter((t) => !ticked.has(t)).join(" and "), check = (id: string, needs: readonly ToolId[], tool: ToolId | undefined, text: string) => { for (const t of [...needs, ...(tool ? [tool] : [])]) if (!ticked.has(t)) bad.add(`without ${gone}: ${id} needs ${t}`); for (const [re, any] of WORDS) if (re.test(text) && !any.some((t) => ticked.has(t))) bad.add(`without ${gone}: ${id} says "${text}"`); };
    // A no may only name a tool they haven't got. With that one as well, it has to work: tried for one in five of the lists with two left out, and for all the others.
    const sorry = (id: string, x: No, again: (s: Workshop) => unknown) => { refused++; if (!/^[A-Z"].*\.$/.test(x.no)) bad.add(`${id}: "${x.no}" isn't a sentence`); if (l.length === all.length - 2 && lists.indexOf(l) % 5) return; for (const w of (x.would ?? []) as Buy[]) { const buys = w.tools ?? (w.tool ? [w.tool] : []); if (!buys.length) continue; told++; if (buys.some((t) => ticked.has(t))) bad.add(`without ${gone}: ${id} says to buy ${buys}, which is ticked`); if (isNo(again(shed([...l, ...buys])))) bad.add(`without ${gone}: ${id} says "${w.says}" and it doesn't`); } if (x.buy && isNo(again(shed([...l, x.buy])))) bad.add(`without ${gone}: ${id} says to buy ${x.buy} and it doesn't help`); };
    for (const [stuff, way] of WAYS) PLACES.forEach((h, i) => { const id = `${h.kind} ${i} in ${stuff}`, p = pads(h, stuff, shop, way); if (isNo(p)) return sorry(id, p, (s) => pads(h, stuff, s, way)); for (const x of p) { held++; check(id, x.needs, x.grip.tool, [x.says, x.grip.says, ...x.empty.map((e) => e.says)].join(" | ")); } });
    for (const [a, b, how] of PAIRS) { const id = `${a.stuff} ${how} ${b.stuff}`, f = fixes(a, b, how, shop, { apart: false, full: true }); if (isNo(f)) { sorry(id, f, (s) => fixes(a, b, how, s, { apart: false, full: true })); continue; } for (const x of f) { joined++; check(id, x.needs, x.tool, x.says); } }
    for (const [stuff, t] of [["pine", 18], ["ply", 6], ["laserply", 4], ["steel", 3], ["acrylic", 3], ["greycard", 2]] as [MaterialId, number][]) { const c = cuts(shop, stuff, t), d = drills(shop, stuff, 5, t); if (isNo(c)) sorry(`cutting ${stuff}`, c, (s) => cuts(s, stuff, t)); else check(`cutting ${stuff}`, c.map((x) => x.tool), undefined, ""); if (isNo(d)) sorry(`drilling ${stuff}`, d, (s) => drills(s, stuff, 5, t)); else check(`drilling ${stuff}`, [d.tool], undefined, ""); }
  }
  expect([...bad].slice(0, 12)).toEqual([]); expect(held).toBeGreaterThan(20_000); expect(joined).toBeGreaterThan(3_000); expect(refused).toBeGreaterThan(1_000); expect(told).toBeGreaterThan(100); console.log(`  ${lists.length} lists of tools: ${held} ways to hold a place, ${joined} joints, ${refused} times no, ${told} tools it said to buy, each tried`);
}, 60_000);

/** How far a piece's own way in goes, and how long it is. */
const wayOf = (p: Piece): Vec => [p.pose.turn[2], p.pose.turn[5], p.pose.turn[8]], longOf = (p: Piece) => Number(/× (\d+) mm/.exec(p.size!)![1]), tipOf = (p: Piece) => p.pose.at[2] + longOf(p) * wayOf(p)[2];

test("each screw suits the stuff, from 2 to 40 mm thick", () => {
  const seenLong = new Set<string>(); let served = 0, no = 0;
  for (const [name, h] of [["thread", FOUR], ["clear", TWO], ["board", BOARD]] as const) for (const [stuff, way, shop] of [["pine", "stick", HAND], ["ply", "sheet", HAND], ["laserply", "sheet", LASER], ["petg", "print", PRINT], ["steel", "fit", HAND]] as [MaterialId, WayId, Workshop][]) for (let t = 2; t <= 40; t++) {
    const id = `${name} in ${t} mm ${stuff}`, l = carry(one(h, [0, 0, 1]), 0, stuff, shop, way, { thick: t }), is = h.is as { deep: number; spots: V2[] };
    if (isNo(l)) { no++; // When it says another thickness would do, that one does.
      const mm = l.would?.map((w) => Number(/^([\d.]+) mm (or less )?would do\.$/.exec(w.says)?.[1])).filter((v) => v > 0) ?? []; expect(l.no.length > 20, id).toBe(true); if (mm.length) expect(mm.some((v) => !isNo(carry(one(h, [0, 0, 1]), 0, stuff, shop, way, { thick: v }))), `${id}: ${l.no} ${mm}`).toBe(true); continue; }
    served++; for (const p of l) {
      const q = yes(p.parts(t)), screws = q.filter((x) => /-(screw|bolt)-\d$/.test(x.id)), nuts = q.filter((x) => /-nut-\d$/.test(x.id)), back = -t - (p.at[2] ? -p.at[2] : 0); expect(screws, id).toHaveLength(is.spots.length);
      for (const s of screws) { seenLong.add(s.size!); const tip = tipOf(s), d = s.name.startsWith("M") ? METRIC[s.name.split(" ")[0] as Size].d : Number.parseFloat(s.name);
        // Into the thing's own thread: at least 0.8 of its width in, and half a millimetre short of the bottom.
        if (name === "thread") { expect(tip >= 0.8 * d - 0.02 && tip <= is.deep - 0.48, `${id}: ${s.name} goes ${tip} mm into ${is.deep}`).toBe(true); expect(s.pose.at[2], id).toBeLessThan(-t + 0.01); }
        // Right through: past its nut by a turn of the thread. Into wood or plastic: well in, and not out of the back.
        else if (nuts.length) { const m = METRIC[s.name.split(" ")[0] as Size]; expect(tip, `${id}: ${s.name}`).toBeLessThan(nuts[0].pose.at[2] - m.lock[1] - m.pitch + 0.02); expect(nuts[0].pose.at[2], id).toBeLessThan(back + 0.02); }
        else { const face = p.at[2], into = face - tip; expect(into >= (stuff === "petg" ? 2 : 4) * d - 0.02, `${id}: ${s.name} goes ${into} mm in`).toBe(true); expect(tip, `${id}: ${s.name}`).toBeGreaterThan(back + 0.9); } } } }
  console.log(`  ${served} thicknesses served and ${no} not, with ${seenLong.size} sizes of screw`); expect(served).toBeGreaterThan(400); expect(seenLong.size).toBeGreaterThan(20);
}, 30_000);

const found = (a: Side, b: Side, how: "lap" | "edge", shop: Workshop, like: RegExp, w: Partial<Parameters<typeof fixes>[4]> = {}): Fixed[] => { const l = fixes(a, b, how, shop, { apart: false, full: true, ...w }); return isNo(l) ? [] : l.filter((x) => like.test(x.says)); }, slab = (stuff: MaterialId, t: number): Side => ({ stuff, t }), held = (h: Hold, stuff: MaterialId, shop: Workshop, way: WayId, thick: number, w: Kept & { ring?: number } = {}): Held[] => { const l = pads(h, stuff, shop, way, 0, { thick, ...w }); return isNo(l) ? [] : l; };

test("what a joint may carry stays well under what breaks it", () => {
  // The Wood Handbook's own tests (1999, equation 7-13 and table 7-4). A 4 mm screw in wood as light as pine, 460 / 1120 = 0.41, slips a quarter of a millimetre at 23.17 × 4² = 371 N. Seven widths deep it breaks at four times that, and shallower ones in proportion. 17 mm deep: 4 × 371 × 17 / 28 = 900 N.
  expect(900 / found(slab("pine", 18), slab("pine", 18), "lap", HAND, /^A 4 × 35/)[0].shear).toBeGreaterThan(3);
  // In birch ply the rule for thin screws is 0.11 × 618 × 2.64^-0.3 = 50.8 MPa (Eurocode 5, 8.20): 1.15 × √(2 × 1,497 × 50.8 × 2.64) × 0.4103 = 299 N.
  near(found(slab("ply", 18), slab("ply", 18), "lap", HAND, /^A 4 × 35/)[0].shear, 299);
  // An M5 bolt of the common sort breaks at 14.2 mm² × 420 MPa = 5,960 N (ISO 898-1). It may be pulled with 0.9 × 400 × 14.2 / 1.25 / 1.5 = 2,726, and pushed sideways with 0.5 instead of the 0.9: 1,515.
  near(itself(METRIC.M5).pull, 2726); near(itself(METRIC.M5).shear, 1515); expect(5960 / itself(METRIC.M5).pull).toBeGreaterThan(2);
  // A washer comes through thin light wood at much less than 3.2 MPa. The American code for 12 mm through 6 mm of pine: 690 × π × 0.472 × 0.4107² × 0.236 = 40.8 lb, which is 181.5 N, a fifth of what breaks it. Through 4 mm of poplar ply, 450 kg/m³: 115.8. Through 6 mm of balsa, 160: 22.
  near(punched("pine", 12, 6), 181.5); near(punched("laserply", 12, 4), 115.8); near(punched("balsa", 12, 6), 22);
  // An 8 mm pin 12 mm from the edge of a pine board, however wide the board is: it splits at 10.3 × 18 × √12 × 0.4103 = 263 N. In a stick only 24 mm wide it would take 1.41 times that, but nobody says how wide it is.
  near(held(hold("pin", { d: 8, long: 18 }), "pine", HAND, "stick", 18).find((p) => p.join === "press")!.now.across, 263.5);
  // Superglue has been pulled apart between two PLA prints, and between no others. So there's none for PETG, ABS or TPU, nor for a shaft in them.
  expect(found(slab("pla", 4), slab("pla", 12), "lap", PRINT, /glue/)).toHaveLength(1); const closed = shed([...START, "closedprinter"]);
  for (const s of ["petg", "abs", "asa", "tpu"] as const) { expect(found(slab(s, 4), slab(s, 12), "lap", closed, /glue/), s).toEqual([]); expect(held(hold("shaft", { d: 5, long: 20 }), s, closed, "print", 12).some((p) => p.join === "glue"), s).toBe(false); }
  // Foam tape lets go of bare wood, by its maker's own list, so it says what to do first.
  expect(held(hold("face", { line: rect(30, 20) }), "pine", HAND, "stick", 18)[0].says).toMatch(/varnish or paint/); expect(held(hold("face", { line: rect(30, 20) }), "steel", HAND, "fit", 3)[0].says).not.toMatch(/varnish/);
  // What a joint carries for good is its own figure, not one from another place in the list, and never more than for a day.
  const S: Side[] = [slab("pine", 18), slab("pine", 34), slab("ply", 6), slab("ply", 12), slab("laserply", 4), slab("mdf", 18), slab("petg", 12), slab("pla", 20), slab("steel", 3)]; let n = 0;
  for (const a of S) for (const b of S) for (const how of ["lap", "edge"] as const) for (const x of found(a, b, how, LASER, /./)) { n++; const own = found(a, b, how, LASER, /./, { long: true }).filter((y) => y.says === x.says && y.room.every((v, i) => v <= x.room[i] + 1e-6)), id = `${x.says} ${a.stuff} ${a.t} ${how} ${b.stuff} ${b.t}`; for (const k of ["shear", "pull"] as const) { expect(x.always[k], id).toBeLessThanOrEqual(x[k] + 1e-9); expect(x.always[k], id).toBeLessThanOrEqual(Math.max(0, ...own.map((y) => y[k])) + 1e-9); } } expect(n).toBeGreaterThan(500);
});

test("what only a squeeze holds slides once it's pulled", () => {
  // Four M3 screws in 5.7 mm holes. Each 9 mm washer may press with 5.33 MPa on 38.1 mm², 203 N, so all four hold 812. They're done up to half of that, 406, and rubbing takes a quarter: 101.5 N sideways.
  const p = held(FOUR, "ply", HAND, "sheet", 12)[0]; near(p.now.along, 811.7); near(p.now.across, 101.5);
  // A pull of 406 N takes 0.8 of itself off the squeeze (Eurocode 3, EN 1993-1-8, 3.9.2). 81 N is left, and that rubs with 20 N. So 51 N sideways makes it slide. With a pull of 244 N, 211 is left: it rubs with 53 and takes 30.
  expect(used(p, [50.7, 0, 405.8], O)).toBeGreaterThan(1); expect(used(p, [30.4, 0, 243.5], O)).toBeLessThan(1); expect(used(p, [0, 0, 800], O)).toBeLessThan(1); expect(used(p, [100, 0, 0], O)).toBeLessThan(1);
});

test("a bar pushed at the face tips over in its hole", () => {
  // An 8 mm bar in 12 mm of birch ply. The ply squashes at 0.11 × 0.92 × 618 = 62.6 MPa, so 62.6 × 8 × 12 = 6,006 N if it were pushed evenly all the way down. Pushed right at the face the bar tips over in its hole at √2 - 1 of that, 2,488 N. Eurocode 5, 8.9, has 0.4. So it may be pushed with 0.4103 × 2,488 = 1,021 N there, and no more.
  // Pushed evenly it may have 0.4103 × 6,006 = 2,464 N. With 48 mm of ply to the edge the strip between them gives a little sooner, at 48 × 12 × 3.898 = 2,245. At the face a quarter of that is let: 1 part for the push, and 3 for tipping, 6 mm off the middle of the hole against 12 / 6.
  const bar = held(hold("shaft", { d: 8, long: 40 }), "ply", LASER, "sheet", 12, { ring: 4 }).find((p) => p.join === "press")!, all = bar.now.across, lets = (p: Held, m: Vec) => 1 / used(p, [1, 0, 0], m); near(all, 2245); expect(lets(bar, O)).toBeLessThan(1021); near(lets(bar, O), 2245 / 4);
  // Pushed 10 mm out in front of the face, it tips by 16 mm: 1 + 6 × 16 / 12 = 9 times as much used as by the push alone. Halfway down it wouldn't tip, but the bar has to carry the push 6 mm in from the face. π / 32 × 8³ = 50.3 mm³ at 200 MPa is 10,053 N·mm, so 1,676 N.
  near(lets(bar, [0, 0.01, 0]), 2245 / 9); near(lets(bar, [0, -0.006, 0]), 1676);
  // So whatever holds a bar in wood, and however wide the wood, a push at the face stays well under what tips it: 0.42 of it at the most.
  let n = 0; for (const s of ["pine", "oak", "ply", "laserply", "mdf"] as const) for (const thick of [4, 6, 9, 12, 18, 27]) for (const [kind, d, long, more] of [["shaft", 3, 40, {}], ["shaft", 5, 21, {}], ["shaft", 8, 40, {}], ["shaft", 8, 40, { free: ["turns"] }], ["seat", 22, 7, {}], ["seat", 10, 30, {}]] as [Hold["kind"], number, number, Partial<Hold>][]) for (const ring of [1, 4]) for (const p of held(hold(kind, { d, long }, more), s, LASER, "sheet", thick, { ring })) { n++; const deep = Math.min(thick, long), tips = (Math.SQRT2 - 1) * hole(s, d, deep, { any: true }).breaks * d * deep; expect(lets(p, O) / tips, `${p.says} ${thick} mm ${s}`).toBeLessThan(0.42); } expect(n).toBeGreaterThan(300);
});

test("a bar is held to what its own steel may take", () => {
  // A 3 mm bar standing out of 18 mm birch ply, pushed 10 mm in front of it. The ply would hold it far longer than the bar stays straight: π / 32 × 3³ = 2.65 mm³, which gives for good at 2.65 × 235 = 623 N·mm, so 62 N. At half of the 400 MPa that breaks it, it may have 530 N·mm: 53 N.
  const bar = (d: number, more: Partial<Hold> = {}) => held(hold("shaft", { d, long: 40 }, more), "ply", LASER, "sheet", 18, { ring: 4 }).find((p) => p.join === "press")!, lets = (p: Held, mm: number) => 1 / used(p, [1, 0, 0], [0, mm / 1000, 0]);
  near(lets(bar(3), 10), 53); expect(lets(bar(3), 10)).toBeLessThan(62); near(lets(bar(3), 20), 26.5);
  // Sheared off, by Eurocode 3's rule for a common bolt: 0.5 × 400 × 7.07 / 1.25 / 1.5 = 754 N, in 10 mm of steel that would take more.
  expect(held(hold("shaft", { d: 3, long: 40 }), "steel", HAND, "fit", 10)[0].now.across).toBeLessThanOrEqual(754.1);
  // A motor's own shaft says what it may take, so that's what counts.
  const told = bar(3, { may: { along: 10, across: 28 } }); near(told.now.across, 28); expect(told.bar).toBeUndefined();
});

test("whatever it says to do up can be done up", () => {
  // An M10 bolt and its lock nut both take 17 mm, and a set has one of each size. Pliers hold a nut up to 7 mm across, by their own row, and the nut on an M5 is 8.
  const ten = hold("bore", { d: 10, long: 7, grip: "screw" }), six = hold("holes", { spots: [[-20, 0], [20, 0]], d: 6.6, deep: 4, face: rect(60, 30) });
  expect(held(ten, "pine", shed(["drill", "spanners"]), "stick", 18)).toEqual([]); expect(held(ten, "pine", shed(["drill", "spanners", "pliers"]), "stick", 18)).toEqual([]); expect(held(ten, "pine", shed(["drill", "spanners", "hexkeys"]), "stick", 18)).toHaveLength(1);
  expect(held(six, "ply", shed(["drill", "hexkeys", "pliers"]), "sheet", 12).filter((p) => /M[56]/.test(p.says))).toEqual([]);
  // A pin in a tight hole wants tapping or pressing in.
  const pin = hold("pin", { d: 8, long: 18 }), tight = (l: ToolId[]) => held(pin, "pine", shed(l), "stick", 18).filter((p) => p.join === "press"); expect(tight(["drill"])).toEqual([]); expect(tight(["drill", "hammer"])[0].says).toMatch(/tapped/); expect(tight(["drill", "vice"])[0].says).toMatch(/pressed .* with a vice/); expect(tight(["drill", "vice"])[0].needs).toContain("vice");
  // A sunk head cracks sheet plastic. In sheet metal nothing here makes room for it, so it stands on the rim of its hole: (7 - 4.11) / 3.5 × 2.1 = 1.73 mm proud.
  expect(found(slab("acrylic", 5), slab("pine", 18), "lap", HAND, /wood screw/)).toEqual([]); const metal = found(slab("steel", 2), slab("pine", 18), "lap", HAND, /^A 3.5 × /)[0]; expect(metal.sink).toBeUndefined(); near(-metal.stand[0].at[2], 1.73); expect(metal.says).toMatch(/stands 1\.7 mm proud/);
  // Under a piece that lies flat, a nut can only come in from the back of the print. So its pocket has to be as wide as the nut all the way out.
  for (const x of found(slab("pine", 18), slab("petg", 12), "lap", PRINT, /nut that waits/)) { const m = METRIC[x.parts[0].size!.split(" ")[0] as Size], way = x.away![1].flatMap((s) => { const z = s.at?.[2] ?? 0; return s.k === "rod" && s.n === 6 && s.r * Math.sqrt(3) >= m.nut[0] ? [[z - s.len / 2, z + s.len / 2]] : []; }); expect(way.some(([lo, hi]) => lo <= x.stand[2].at[2] + 0.01 && hi >= 18 + 12), x.says).toBe(true); }
  // A brace's screws go in four of their widths at least, like the others, and stop a millimetre short of the back.
  for (let t = 13; t <= 40; t++) for (const x of found(slab("pine", t), slab("pine", t), "edge", HAND, /corner brace.*wood screws/)) { const d = Number(/([\d.]+) × \d+ mm wood/.exec(x.says)![1]), deep = x.drills![0].deep!; expect(deep, `${t} mm: ${x.says}`).toBeGreaterThanOrEqual(4 * d); expect(deep, `${t} mm: ${x.says}`).toBeLessThanOrEqual(t - 1); }
  // Every other joint, whatever the two are: screws stop short of the back, and nuts are right on.
  for (const [a, b] of [["pine", "pine"], ["ply", "pine"], ["steel", "pine"], ["pine", "petg"], ["petg", "petg"], ["steel", "steel"], ["ply", "ply"]] as [MaterialId, MaterialId][]) for (let s = 2; s <= 22; s += 2.5) for (let t = 2; t <= 40; t += 1.5) for (const x of found(slab(a, s), slab(b, t), "lap", PRINT, /screw|bolt/)) {
    const tip = x.stand[0].at[2] + longOf(x.parts[0] as Piece), id = `${x.says} ${s} mm ${a} on ${t} mm ${b}`, k = x.parts.findIndex((p) => / nut$/.test(p.name)); if (k < 0) { expect(tip, id).toBeLessThanOrEqual(s + t - 0.9); continue; }
    const m = METRIC[x.parts[0].size!.split(" ")[0] as Size]; expect(tip, id).toBeGreaterThanOrEqual(x.stand[k].at[2] + (/lock/.test(x.parts[k].name) ? m.lock[1] : m.nut[1]) + m.pitch - 0.21); if (/waits/.test(x.says)) expect(tip, id).toBeLessThanOrEqual(s + t); }
});

test("warm places and wet ones", () => {
  // Wood that's warm for long keeps 0.8 of its strength up to 52 °C and 0.7 up to 65. Damp as well, it keeps 0.7 and 0.5 (Wood Handbook 1999, table 6-9). Past that nobody says. A joint in it is no stronger than the wood that it presses on.
  const at = (o: Kept) => found(slab("pine", 18), slab("pine", 18), "lap", HAND, /^A 4 × 35/, o)[0]; near(at({ warm: 35 }).shear, 232.1); near(at({ warm: 45 }).shear, 0.8 * 232.1); near(at({ warm: 45 }).pull, 0.8 * 163.1); near(at({ warm: 60 }).shear, 0.7 * 232.1); near(at({ warm: 45 }).always.shear, 0.8 * 0.8333 * 232.1); near(at({ warm: 60, wet: true }).shear / at({ wet: true }).shear, 0.5);
  const eight = hold("pin", { d: 8, long: 18 }); for (const s of ["pine", "ply"] as const) { near(bears(s, { warm: 45 }).ok / bears(s).ok, 0.8); near(bears(s, { wet: true, warm: 45 }).ok / bears(s, { wet: true }).ok, 0.7); near(bears(s, { wet: true, warm: 60 }).ok / bears(s, { wet: true }).ok, 0.5); const tight = (w: Kept) => held(eight, s, HAND, "sheet", 18, w).find((p) => p.join === "press")!.now.across; near(tight({ warm: 45 }) / tight({}), 0.8); }
  // Where nothing holds because of where it's going, it says so, and doesn't blame the tools.
  const say = (s: MaterialId, w: Kept, shop = PRINT) => [why(fixes(slab(s, 18), slab(s, 18), "lap", shop, { apart: false, ...w })), why(pads(eight, s, shop, "sheet", 0, { thick: 18, ...w }))];
  for (const x of say("mdf", { wet: true })) expect(x).toMatch(/^MDF falls apart once it gets wet/); for (const x of say("pla", { warm: 70 })) expect(x).toMatch(/^PLA is too soft at 70 °C/); for (const x of say("pine", { warm: 70 })) expect(x).toMatch(/^Nobody says how strong planed pine still is at 70 °C/); expect(why(fixes(slab("silversteel", 6), slab("steel", 6), "lap", HAND, { apart: false, warm: 60 }))).toMatch(/^Nobody says how strong silver steel still is at 60 °C/);
  // The glue has to stand it too. Ordinary wood glue lets go in the wet, and one maker's five-minute epoxy is good up to 49 °C.
  expect(found(slab("pine", 18), slab("pine", 18), "lap", HAND, /glue/, { wet: true })[0].says).toMatch(/^Waterproof wood glue/); expect(found(slab("pine", 18), slab("pine", 18), "lap", HAND, /glue/)[0].says).toMatch(/^Wood glue/);
  const rod5 = hold("shaft", { d: 5, long: 20 }), stuck = (warm: number) => held(rod5, "oak", HAND, "stick", 18, { warm }).some((p) => /epoxy/.test(p.says)); expect([stuck(23), stuck(45), stuck(60)]).toEqual([true, true, false]);
});

test("a tool only does what it does", () => {
  const can = (t: ToolId, stuff: MaterialId, mm: number) => !isNo(cuts(shed([t]), stuff, mm));
  // A wood router and a small bandsaw are for wood. A small CNC router cuts any board, and plastic, as its own page says.
  for (const s of ["steel", "al", "stainless", "pla", "greycard"] as MaterialId[]) { expect(can("router", s, 2), s).toBe(false); expect(can("bandsaw", s, 2), s).toBe(false); } for (const s of ["pine", "oak", "ply", "mdf"] as MaterialId[]) for (const t of ["router", "bandsaw", "cncrouter"] as ToolId[]) expect(can(t, s, 6), `${t} ${s}`).toBe(true); expect(can("cncrouter", "acrylic", 3)).toBe(true); expect(can("cncrouter", "steel", 2)).toBe(false);
  // A diode laser's blue light goes straight through clear acrylic, and neither laser gets through the glue in outdoor boards.
  expect(can("diodelaser", "acrylic", 3)).toBe(false); expect(can("co2laser", "acrylic", 3)).toBe(true); for (const s of ["marineply", "softply", "osb"] as MaterialId[]) for (const t of ["diodelaser", "co2laser"] as ToolId[]) expect(can(t, s, 4), `${t} ${s}`).toBe(false); expect(can("diodelaser", "laserply", 4)).toBe(true);
  // A craft knife is for balsa, card and the thinnest ply. Spring steel is as hard as a drill bit, so it's ground.
  expect([can("craftknife", "balsa", 5), can("craftknife", "greycard", 2), can("craftknife", "ply", 0.8)]).toEqual([true, true, true]); expect([can("craftknife", "pine", 5), can("craftknife", "ply", 3), can("craftknife", "bambooboard", 3)]).toEqual([false, false, false]);
  for (const s of ["springsteel", "pianowire"] as MaterialId[]) { for (const t of ["hacksaw", "jigsaw", "snips", "circularsaw"] as ToolId[]) expect(can(t, s, 1), `${t} ${s}`).toBe(false); expect(can("grinder", s, 1), s).toBe(true); expect(isNo(drills(shed(["drill"]), s, 5, 2)), s).toBe(true); }
  // A laser by itself makes straight-sided pieces too.
  expect(able(shed(["diodelaser"])).rectangle).toBe(true);
  // The one shop found for 8 and 10 mm dowels sells ten at the least, about £25 and £20. So neither may stand here at the price of one.
  expect(STOCK.filter((s) => s.form === "dowel" && (s.w === 8 || s.w === 10) && s.price < 20).map((s) => s.id)).toEqual([]);
});

test("each kind of place, by hand", () => {
  const first = (h: Hold, stuff: MaterialId, shop: Workshop, way: WayId, o = {}): Held => yes(pads(h, stuff, shop, way, 0, o))[0];
  // An 8 mm pin that turns in 12 mm birch ply: 0.11 × 0.92 × 680 / 1.1 = 62.6 MPa × 8 × 12 = 6,006 N to squash it, × 0.4103 = 2,464, and half of that because it wears: 1,232 N.
  // That's with plenty of ply round it. With the least, 12 mm from its middle to the edge and a hole 8.2 mm wide, the strip between them shears out first, at 9.5 MPa on both sides: 1.4 × (12 - 4.1) × 12 × 9.5 × 0.4103 = 517 N.
  near(first(hold("pin", { d: 8, long: 18 }, { free: ["turns"] }), "ply", HAND, "sheet", { thick: 12, ring: 4 }).now.across, 1232); const pin = first(hold("pin", { d: 8, long: 18 }, { free: ["turns"] }), "ply", HAND, "sheet", { thick: 12 }); near(pin.now.across, 517.3); near(pin.rings[0].r, 12); expect(pin.now.twist).toBe(0); expect(pin.holes[0].d >= 8 && pin.holes[0].d < 9.1).toBe(true); expect(first(hold("pin", { d: 8, long: 18 }, { free: ["turns"] }), "laserply", LASER, "sheet", { thick: 4 }).holes[0].d).toBeGreaterThan(8.1); expect(pin.says).toMatch(/loose enough to turn, with its own washers/); expect(pin.now.along).toBeGreaterThan(100);
  // At least one hole's width of stuff beside a hole, and seven widths of a pin to a sawn end of wood.
  const wood = first(hold("pin", { d: 8, long: 18 }, { free: ["turns"] }), "pine", HAND, "stick"); expect(wood.rings[0].r).toBeGreaterThanOrEqual(1.5 * wood.holes[0].d - 1e-6); expect(wood.end[0]).toBeGreaterThanOrEqual(56); near(wood.end[1], wood.end[0] / 2);
  // Pushed with 1,000 N it gets just enough more ply round it, and 1,270 N is too much whatever there is.
  const leans = (N: number) => one(hold("pin", { d: 8, long: 18 }, { free: ["turns"] }), [N, 0, 0]), wide = yes(carry(leans(1000), 0, "ply", HAND, "sheet", { thick: 12 }))[0]; expect(wide.rings[0].r).toBeGreaterThan(20); expect(wide.rings[0].r).toBeLessThan(26); expect(worst(wide, leans(1000).cases).share).toBeLessThanOrEqual(1); expect(yes(carry(leans(467), 0, "ply", HAND, "sheet", { thick: 12 }))[0].rings[0].r).toBeCloseTo(12, 5); expect(why(carry(leans(1270), 0, "ply", HAND, "sheet", { thick: 12 }))).toMatch(/a little more than it may carry/);
  // A pin is only as long as it says, unless it gets made to suit. Either way the stuff sits in its middle, for a clamp too. In the end of a stick, the pin goes in as far as it's long.
  const long = (o: object) => yes(pads(hold("pin", { d: 8, long: 18, ...o }), "pine", HAND, "stick")); for (const p of long({})) expect(p.thick[1], p.says).toBeLessThanOrEqual(18); expect(long({}).some((p) => p.join === "clip")).toBe(true); expect(isNo(pads(hold("pin", { d: 8, long: 18 }), "pine", HAND, "stick", 0, { thick: 20 }))).toBe(true);
  for (const o of [{ most: 45 }, { most: 45, nuts: 16 }]) for (const p of long(o)) { expect(p.thick[1], p.says).toBeGreaterThanOrEqual(40); expect(faceAt(p, 40)[2] - p.from[2], p.says).toBeCloseTo(20, 6); } const thicker = (t: number, o: object) => yes(pads(hold("pin", { d: 8, long: 18, most: 45, ...o }), "ply", HAND, "sheet", 0, { thick: t, ring: 4 }))[0].now.across; near(thicker(18, { nuts: 16 }) / thicker(12, { nuts: 16 }), 1.5);
  // In 36 mm of ply the rod itself is what gives. Its thread leaves 0.85 × 8 = 6.8 mm of it: 0.5 × 400 × 36.3 / 1.25 / 1.5 = 3,874 N, where the ply would take three times what 12 mm does.
  near(thicker(36, { nuts: 16 }), 3874); expect(3 * thicker(12, { nuts: 16 })).toBeGreaterThan(7000);
  for (const p of yes(pads(hold("pin", { d: 4, long: 30 }), "pine", HAND, "stick", 0, { end: true }))) { expect(p.at[2] - p.from[2], p.says).toBeCloseTo(15, 6); expect(p.holes[0].deep, p.says).toBeCloseTo(30, 6); expect(p.mid).toEqual(p.from); }
  // One that slides may be pushed along as it likes, but the hole doesn't stop it.
  const nail = first(hold("pin", { d: 6, long: 18 }, { free: ["slides"] }), "ply", HAND, "sheet"); expect([nail.now.along, nail.now.push]).toEqual([0, 0]); expect(nail.now.twist).toBeGreaterThan(0);
  // Two holes 5 mm wide let an M4 bolt through and not an M5, which needs 5.3. Under its 12 mm washer, round a 4.7 mm hole, ply takes 3 × 0.007 × 618 × 0.4103 = 5.33 MPa: π / 4 × (12² - 4.7²) × 5.33 = 510 N each.
  const two = first(TWO, "ply", HAND, "sheet", { thick: 12 }); expect(two.join).toBe("bolt"); expect(two.says).toMatch(/M4/); near(two.now.along, 1020); expect(two.may.along).toBeLessThanOrEqual(two.now.along);
  // What the thing itself may take caps it, and so does staying on for good.
  const capped = first({ ...TWO, may: { along: 50, across: 40 } }, "ply", HAND, "sheet", { thick: 12 }); expect([capped.now.along, capped.now.across]).toEqual([50, 40]); expect(two.always.along).toBeLessThan(two.now.along);
  // A lopsided pattern is seen from the other side, so its screws still go in its own holes: the port's x runs along up × out, which is -x here.
  const odd = hold("holes", { spots: [[10, 3], [-4, -6]], thread: "M3", d: 3, deep: 6, face: rect(30, 20) }), l = first(odd, "steel", HAND, "fit"), at = yes(l.parts(l.thick[0])).filter((p) => /screw/.test(p.id)).map((p) => p.pose.at.slice(0, 2).map((v) => Math.round(v * 100) / 100 + 0)); expect(at).toEqual([[-10, 3], [4, -6]]); expect(l.holes.map((h) => h.at)).toEqual([[-10, 3], [4, -6]]);
  // Turned about, it's the same: twelve ways to stand it, and the screws' tips always end inside the thing.
  for (const out of [[1, 0, 0], [0, -1, 0], [0.6, 0, 0.8], [0, 0.6, -0.8]] as Vec[]) for (const up of [Z, [1, 2, 3] as Vec, Y]) { if (len(cross(out, up)) < 0.1) continue; const p = first({ ...odd, at: [5, 6, 7], out, up }, "steel", HAND, "fit"), y = mul(sub(up, mul(out, dot(up, out))), 1 / len(sub(up, mul(out, dot(up, out))))), x = cross(y, out), s = yes(p.parts(3)).filter((q) => /screw/.test(q.id)), w = wayOf(s[0]); near(dot(w, out), 1, 1e-4); const from = sub(s[0].pose.at, [5, 6, 7]); near(dot(from, x), -10, 1e-4); near(dot(from, y), 3, 1e-4); expect(dot(from, out) + longOf(s[0])).toBeGreaterThan(2.3); }
  // Where only rubbing holds it sideways, pressing helps. A face that rests: 0.3 of what presses.
  const rest = yes(pads(hold("face", { line: rect(30, 20), mu: 0.3 }), "pine", HAND, "stick")).find((p) => p.join === "rests")!; expect(used(rest, [2.9, 0, -10], O)).toBeLessThan(1); expect(used(rest, [3.2, 0, -10], O)).toBe(Infinity); expect(used(rest, [0, 0, 1], O)).toBe(Infinity);
  // Foam tape, 3M's own rule: 85 kPa for a push that comes and goes, 1.7 kPa for good. 600 mm²: 51 N and 1 N.
  const tape = first(hold("face", { line: rect(30, 20) }), "pine", HAND, "stick"); near(tape.now.along, 51); near(tape.always.along, 1.02); near(worst(tape, one(tape as unknown as Hold, [0, 0, 5.1]).cases).share, 0.1); near(worst(tape, one(tape as unknown as Hold, [0, 0, 5.1], O, { long: true }).cases).share, 5);
  // Openings, plugs, feet and hands need nothing done up, and leave room.
  for (const h of PLACES.filter((x) => ["window", "plug", "foot", "hand"].includes(x.kind))) { const p = first(h, "pine", HAND, "stick"); expect(yes(p.parts(5)), h.kind).toEqual([]); if (h.kind !== "foot") expect(p.empty.length, h.kind).toBe(1); }
  // Something that has to be true: a hand-held drill can't, so it names what can. A printer can.
  const exact = hold("pin", { d: 6, long: 20 }, { true: [0.5, 3] }), sorry = pads(exact, "pine", HAND, "stick"); expect(why(sorry)).toMatch(/^It has to (sit within 0\.5 mm|be straight to 3°)/); expect(isNo(sorry) && sorry.would?.some((w) => w.tool === "drillpress")).toBe(true); expect(isNo(pads(exact, "petg", PRINT, "print"))).toBe(false);
  // A bearing that has to sit within half a millimetre. A flat bit bores 22 mm in ply, but by hand it may land a millimetre out, so the flange bearing's two holes hold it. With a printer its own seat comes first.
  const seat = hold("seat", { d: 22, long: 7, kept: true }, { true: [0.5, 5], or: [{ thing: BEARING, takes: "in", gives: "holes" }] }), by = first(seat, "ply", HAND, "sheet", { thick: 9 }); expect(by.says).toMatch(/^Flange bearing, 8 mm on it, held by/); expect(yes(by.parts(9)).map((p) => p.id)).toContain("h-flange"); expect(first(seat, "petg", PRINT, "print").says).not.toMatch(/^Flange/);
  // Its bolts are loose in their holes, so it's nudged until it measures right: to 0.3 mm on a rule, or 0.1 with a caliper. The No names the caliper.
  expect([by.shifts, by.off]).toEqual([true, 0.3]); const finer = { ...seat, true: [0.1, 5] as [number, number] }, rule = pads(finer, "ply", HAND, "sheet", 0, { thick: 9 }); expect(isNo(rule) && rule.would?.some((w) => w.tool === "caliper")).toBe(true); expect(isNo(pads(finer, "ply", shed([...HAND.tools, "caliper"]), "sheet", 0, { thick: 9 }))).toBe(false);
  // In the end of a stick nothing may pull a wood screw, and it says so.
  const end = first(hold("holes", { spots: [[-10, 0], [10, 0]], d: 4.5, deep: 3, face: rect(40, 12) }), "pine", HAND, "stick", { end: true }); expect(end.now.along).toBe(0); expect(end.says).toMatch(/end of the grain/);
  // Too much: which push, by how much, and what would do. Whatever thickness it names does carry it.
  const hard = one(hold("pin", { d: 6, long: 60 }, { free: ["turns"] }), [900, 0, 0]), over = carry(hard, 0, "pine", HAND, "stick", { thick: 5 }); expect(why(over)).toMatch(/when the belt pulls, it gets [\d.]+ times what it may carry\.$/); const mm = Number(/^([\d.]+) mm of stuff here/.exec((over as No).would![0].says)?.[1] ?? 0); if (mm) expect(isNo(carry(hard, 0, "pine", HAND, "stick", { thick: mm }))).toBe(false); expect(isNo(carry(one(hold("pin", { d: 6, long: 60 }, { free: ["turns"] }), [30, 0, 0]), 0, "pine", HAND, "stick", { thick: 18 }))).toBe(false);
  // For the list of joins: one place for each screw, and which way it comes out.
  const grip = gripOf(two, yes(two.parts(12)), "plate"); expect(grip.holds).toEqual(["x.thing", "plate"]); expect(grip.at).toHaveLength(2); expect(grip.at.every((x) => x.out[2] === 1)).toBe(true); expect(grip.parts.length).toBe(8);
  // A pin's face depends on how thick the stuff turns out: half on each side.
  expect(faceAt(pin, 12)).toEqual([0, 0, 6]); expect(faceAt(two, 12)).toEqual(O);
});

// ---- brackets that shops sell ----
/** A push on one thing that the other takes. */
const between = (h: Hold[], f: Vec, says = "The belt pulls."): Case => { const r = mul(sub(h[0].at, h[1].at), 1e-3), x = cross(r, f); return { says, on: [{ hold: 0, f, m: O }, { hold: 1, f: mul(f, -1), m: mul(x, -1) }], own: still, times: 1e5, from: "run" }; };
const tapped = (id: string, at: Vec, out: Vec, up: Vec, spots: V2[], thread: string, deep: number, face: V2[]): Hold => ({ id: `${id}.top`, kind: "holes", is: { spots, thread, d: METRIC[thread as Size].d, deep, face }, at, out, up, thing: id, port: "top" });
const DOWN: Vec = [0, 0, -1], ONE: V2[] = [[0, 0]], CORNER: Hold[] = [tapped("block", [-30, 0, 0], DOWN, Y, ONE, "M4", 8, rect(20, 20)), { id: "panel.side", kind: "holes", is: { spots: ONE, d: 4.5, deep: 6, face: rect(20, 20) }, at: [0, 0, 30], out: [1, 0, 0], up: Z, thing: "panel", port: "side" }];
const MOTOR: Hold[] = [tapped("motor", [0, 0, 29.4], [1, 0, 0], Z, SQUARE, "M3", 4.5, rect(42, 42)), tapped("base", [-19, 0, 0], DOWN, [1, 0, 0], [[-14.3, 0], [14.3, 0]], "M4", 8, rect(60, 40))], SIDE: Hold[] = [tapped("left", O, DOWN, Y, ONE, "M4", 8, rect(20, 20)), tapped("right", [41, 0, 0], DOWN, Y, ONE, "M4", 8, rect(20, 20))];
const strut = (id: string, x: number): Hold => ({ id: `${id}.pin`, kind: "pin", is: { d: 6, long: 12 }, at: [x, 0, 0], out: Z, up: Y, thing: id, port: "pin", free: ["turns"] }), STRUT = [strut("top", 0), strut("bottom", 200)];
const strong = (p: Finding[]) => p.find((x) => /-strength$/.test(x.id))!, timed = <T>(f: () => T): [T, number] => { const t = performance.now(), x = f(); return [x, performance.now() - t]; };

test("a bracket somebody can buy, as it is or with holes drilled", () => {
  const slow: string[] = [], bid = (name: string, a: Ask, shop = HAND): Made => { const [q, t0] = timed(() => fit.guess(a, shop)), [l, t1] = timed(() => fit.bid(a, shop, g)), m = yes(l)[0]; yes(q); expect(m.proof.length > 0 && m.proof.every((p) => p.ok), name).toBe(true); expect(m.pieces.every((p) => p.pose.at.every(Number.isFinite) && p.kg > 0)).toBe(true); expect(m.grips).toHaveLength(a.holds.length); expect(m.steps.length).toBeGreaterThan(0); slow.push(`${name}: ${m.pieces[0].name}, $${m.cost.total.toFixed(2)}, ${Math.round(strong(m.proof).value * 100) / 100}, guess ${Math.round(t0)} ms, bid ${Math.round(t1)} ms`); expect(t0, name).toBeLessThan(1000); expect(t1, name).toBeLessThan(10_000); return m; };
  // The motor bracket as it's sold, on a base whose two holes are where its slots are. The same answer again, and the same without a drill.
  const motor = bid("motor", asked(MOTOR, [between(MOTOR, [0, 40, 0]), between(MOTOR, [0, -40, 0])])), again = yes(fit.bid(asked(MOTOR, [between(MOTOR, [0, 40, 0]), between(MOTOR, [0, -40, 0])]), HAND, g))[0]; expect(motor.pieces[0].name).toMatch(/motor/i); expect(JSON.stringify(again)).toBe(JSON.stringify(motor)); expect(motor.steps.some((s) => /drill/i.test(s.title))).toBe(false); expect(bid("motor, no drill", asked(MOTOR, [between(MOTOR, [0, 40, 0])]), shed(["hexkeys", "screwdrivers", "spanners"])).pieces[0].name).toBe(motor.pieces[0].name);
  // Steel angle, cut and drilled, 15 mm wide and 3 thick. 80 N at 30 mm up, 27 from where it bends: 2,160 N·mm over 15 × 3² / 6 = 22.5 mm³ is 96 MPa, 0.68 of the 141 it may be worked at. The finer model has to agree within a tenth.
  const angle = bid("angle", asked(CORNER, [between(CORNER, [-80, 0, 0])])); expect(angle.pieces[0].name).toMatch(/angle/i); near(strong(angle.proof).value / strong(angle.proof).limit, 0.68, 10); expect(angle.steps.map((s) => s.text).join(" ")).toMatch(/saw/i);
  // A bracket is as strong as it's thick, and shops sell thinner ones just as long. A 100 mm brace that's 24 × 2 mm bends at 24 × 2² = 96 where one of 18 × 3 bends at 162. So what to buy and what to search for both say how thick.
  for (const x of READY.filter((y) => y.stuff === "steel")) { expect(x.search, x.id).toMatch(new RegExp(`x ${x.t} mm\\b`)); expect(x.size, x.id).toContain(`${x.t} mm thick`); } for (const x of BRACES) { expect(brace(x).search, x.long + " mm").toContain(`x ${x.t} mm`); expect(brace(x).size, x.long + " mm").toContain(`at least ${x.t} mm thick`); }
  // Side by side a mending plate does it as it is. Between two pins 200 mm apart it takes a flat bar.
  expect(bid("side by side", asked(SIDE, [between(SIDE, [-50, 0, 0]), between(SIDE, [0, 0, 10])])).pieces[0].name).toMatch(/plate/i);
  // Squashed with 900 N. A 20 × 3 mm steel bar bows at π² × 210,000 × 45 / 200² = 2,332 N, so its margin is under 3 and it takes a wider one: 25 × 3 bows at 2,914.
  const bar = bid("strut", asked(STRUT, [between(STRUT, [900, 0, 0])])), bow = bar.proof.find((p) => /-bow$/.test(p.id))!; expect(bar.pieces[0].name).toMatch(/25 × 3/); expect(bow.ok).toBe(true); expect(bid("strut, 100 N", asked(STRUT, [between(STRUT, [100, 0, 0])])).pieces[0].name).toMatch(/20 × 3/);
  // Asked again with other pushes: it's looked at afresh, and may fail.
  const was = asked(CORNER, [between(CORNER, [-80, 0, 0])]); expect(fit.prove!(angle, was, HAND, g).every((p) => p.ok)).toBe(true); expect(fit.prove!(angle, asked(CORNER, [between(CORNER, [-400, 0, 0])]), HAND, g).every((p) => p.ok)).toBe(false);
  // What it can't do, it says. Nothing pushes on it yet: it may guess, but it won't pass it.
  expect(why(fit.bid(asked(MOTOR, [between(MOTOR, [0, 2000, 0])]), HAND, g))).toMatch(/times/); expect(why(fit.bid(asked(MOTOR, [between(MOTOR, [0, 40, 0])], { keep: [{ s: box(10, 10, 10), pose: { at: [-20, 0, 5], turn: EYE }, says: "Cable" }] }), HAND, g))).toMatch(/run into/); expect(isNo(fit.bid(asked(MOTOR, []), HAND, g))).toBe(true); expect(isNo(fit.guess(asked(MOTOR, []), HAND))).toBe(false); expect(isNo(fit.bid(asked(MOTOR, [between(MOTOR, [0, 40, 0])]), shed([]), g))).toBe(true);
  // Steps never name a tool that isn't ticked, whichever one is left out. When it can't be done without one, whatever it says to buy has to do it.
  for (const t of ["hammer", "files", "sandblock", "hacksaw", "drill", "hexkeys", "spanners", "clamps"] as ToolId[]) { const shop = shed(HAND.tools.filter((x) => x !== t)), l = fit.bid(was, shop, g); if (isNo(l)) { const buys = ((l.would ?? []) as Buy[]).map((w) => w.tools ?? (w.tool ? [w.tool] : [])).filter((b) => b.length); expect(buys.length, `without ${t}: ${l.no}`).toBeGreaterThan(0); for (const b of buys) { expect(b.some((x) => shop.tools.includes(x)), t).toBe(false); yes(fit.guess(was, shed([...shop.tools, ...b]))); } continue; } const text = l[0].steps.map((s) => `${s.title} ${s.text}`).join(" "); for (const [re, any] of WORDS) if (re.test(text)) expect(any.some((x) => shop.tools.includes(x)), `without ${t}: ${text}`).toBe(true); }
  for (const s of slow) console.log(`  ${s}`);
}, 60_000);
