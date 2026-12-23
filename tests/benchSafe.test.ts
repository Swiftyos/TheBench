// Is it safe for what it's for? The sums are held against published measurements, the food table against the material library, and the rules against small things made up for the purpose, each one bad in a single way and then put right.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { firesIn, flux, hotAt, overCandle, placed, takes, warmed, type Fire } from "../src/bench/lab/any/fire";
import { FOOD } from "../src/bench/lab/any/food";
import { dangers, musts, safe, swallowed, type Use } from "../src/bench/lab/any/safe";
import { heard } from "../src/bench/lab/any/uses";
import { assemble, Maker, type Built } from "../src/bench/machine/model";
import { ball, box, cut, rod, type Solid } from "../src/bench/machine/solid";
import type { Mat } from "../src/bench/machine/stuff";
import { MATERIALS } from "../src/bench/materials";
import type { Engine } from "../src/bench/sim/engine";
import { strong } from "../src/bench/studio/checks";
import { study } from "../src/bench/studio/study";
import { wholeOf, type Idea } from "../src/bench/things/any";
import { design } from "../src/bench/things/free";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
type Bit = [name: string, s: Solid, mat: Mat | null, does?: string];
/** Something made of a few pieces, for a job said in words. `null` is a bought piece with no material of its own. Pieces with the same name are copies of one. */
const thing = (name: string, bits: Bit[], use: Partial<Use> & { ask?: string } = {}, bears?: Built["m"]["bears"]): Built => { const m = new Maker("test", name, "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), on = m.link("body"), id = (n: string) => `p${bits.findIndex((b) => b[0] === n)}`; for (const [n, s, mat] of bits) { if (mat) m.made(on, id(n), n, s, mat); else m.buy(on, { type: id(n), name: n, kg: 0.05, price: 1, bits: [{ s, c: "#cccccc" }] } as never); m.m.items.at(-1)!.piece = id(n); } m.m.name = name; m.m.use = { ask: name, does: Object.fromEntries(bits.flatMap((b) => (b[3] ? [[id(b[0]), b[3]]] : []))), ...use } as never; if (bears) m.m.bears = bears; return assemble(k, e, m.m); };
const ids = (b: Built) => musts(b).map((f) => f.id.slice(5)), says = (b: Built) => safe(b).map((f) => `${f.advice ? "tell" : f.ok ? "ok" : "must"} ${f.id.slice(5)}: ${f.says}`).join("\n"), tells = (b: Built) => safe(b).filter((f) => f.advice).map((f) => f.id.slice(5));
/** A can open at the top. */ const can = (r: number, h: number, t = 1, z = h / 2): Solid => cut(rod(r, h, "z", [0, 0, z]), rod(r - t, h, "z", [0, 0, z + t]));

describe("the sums behind it", () => {
  it("warms a wall beside a hot flue as measured", () => {
    // Lawson, Fox and Webster, in NBS Technical Note 1205: a 152 mm flue at 350 °C, a wall 456 mm away, 100 °C. A point facing a long pipe sees its radius over the distance to its middle.
    const shine = 0.9 * 5.67e-11 * ((350 + 273) ** 4 - 293 ** 4) * (76 / (76 + 456)), c = warmed(shine); expect(c).toBeGreaterThan(92); expect(c).toBeLessThan(105);
    for (const q of [0.2, 1, 5, 40]) expect(flux(warmed(q))).toBeCloseTo(q, 3);
  });
  it("knows how hot it is over a candle", () => {
    // Hamins, Bundy and Dillon, 2005, their measurements, kW/m².
    for (const [mm, q] of [[42, 145], [60, 105], [150, 30], [260, 10]] as const) expect(overCandle(mm)).toBeCloseTo(q, 6); expect(overCandle(100)).toBeGreaterThan(30); expect(overCandle(100)).toBeLessThan(88);
    // Fire services ask for a metre of clear air over a candle. Paper reaches its 100 °C at about 80 cm.
    const f: Fire = { kind: "candle", lo: [-5, -5, 0], hi: [5, 5, 42], kw: 0.077, fuel: new Set(), holds: new Set(), mouth: new Set(), sure: true }, at = (mm: number) => hotAt(f, [0, 0, mm]).c; expect(at(1000)).toBeLessThan(takes("paper").c); expect(at(700)).toBeGreaterThan(takes("paper").c); expect(at(150)).toBeGreaterThan(300);
    let was = Infinity; for (let mm = 45; mm < 2000; mm += 35) { const c = at(mm); expect(c).toBeLessThanOrEqual(was + 1e-6); was = c; }
  });
  it("rates every material for food as the library does", () => {
    const off = Object.entries(FOOD).flatMap(([m, [rate]]) => { const lib = (MATERIALS as unknown as Record<string, { food?: [string, string] }>)[m]?.food; return lib && lib[0] !== rate ? [`${m}: ${rate} here, ${lib[0]} there`] : []; }); expect(off).toEqual([]);
  });
  it("puts a piece in the small-parts cylinder, 31.7 mm across and 25.4 to 57.1 deep", () => {
    const fits = (s: Solid) => swallowed(thing("Piece", [["Piece", s, "pine"]]), 0); expect(fits(ball(15.7))).toBe(true); expect(fits(ball(16.2)), "too wide").toBe(false); expect(fits(rod(3, 50)), "stands at the deep side").toBe(true); expect(fits(rod(10, 56)), "too fat to stand there").toBe(false);
    expect(fits(rod(1, 60)), "longer than it's deep, but it leans").toBe(true); expect(fits(rod(1.5, 70)), "longer than the way from corner to corner, 65.3 mm").toBe(false); expect(fits(box(22, 22, 24)), "31.1 mm from corner to corner").toBe(true); expect(fits(box(24, 24, 20)), "33.9 mm across standing, 31.2 on its side").toBe(true); expect(fits(box(40, 40, 3))).toBe(false);
  });
  it("hears what a thing is for, and isn't fooled by words that only sound like it", () => {
    const on = (t: string, rest = "") => Object.entries(heard(t, rest)).filter(([, v]) => v!.is).map(([id]) => id); expect(on("tin can stove")).toContain("fire"); expect(on("candle holder")).toContain("candle"); expect(on("coffee mug")).toContain("hotdrink");
    for (const t of ["fire engine", "fireplace mantel clock", "campfire story book", "phone stand", "cup holder for my bike", "hot wheels track", "firefly jar with LEDs"]) expect(on(t), t).not.toContain("fire"); expect(on("suction cup phone holder")).not.toContain("drink");
    // Any phrase that ends the name counts, not only the first that fits, and a holder for something hot counts as the hot thing.
    for (const [t, id] of [["soldering iron stand", "iron"], ["incense holder", "ember"], ["paper lamp shade", "lamp"], ["coffee dripper", "hotdrink"], ["a tall chest of drawers", "store"], ["bow and arrow", "shoots"], ["collapsible bike trailer", "ride"], ["DIY powered respirator", "vital"], ["a solar powered lamp", "lamp"], ["a ghost shaped lamp", "lamp"], ["a lamp shaped like a ghost", "lamp"], ["a clip on lamp", "lamp"], ["a pull up bar", "climb"], ["a mid century style chair", "sit"], ["an arduino based heater", "heater"], ["a hand made candle holder", "candle"], ["hydrogen-oxygen bottle rocket", "blast"]]) expect(id === "blast" ? Object.keys(heard(t)) : on(t), t).toContain(id);
    for (const [t, id] of [["TV celebrity silencer", "blast"], ["use a blowtorch to shape a cute glass octopus", "burner"], ["plastic bag forging", "forge"], ["speaker grill", "fire"], ["a box for my chess set", "sit"], ["a stand for a lamp", "lamp"], ["a table on a stove shaped base", "fire"]]) expect(on(t), t).not.toContain(id);
  });
});

describe("fire", () => {
  /** A steel can with a grate a third of the way up, a box for the sticks at its side, and a rest for the pan on top. */
  const stove = (grate: Mat, fuel: Mat, more: Bit[] = [], ask = "make a tin can stove for camping") => thing("Tin can stove", [["Can body", can(60, 180), "steel", "keeps the wind off"], ["Fire grate", box(80, 80, 3, [0, 0, 60]), grate, "holds the burning sticks"], ["Fuel box", box(40, 60, 40, [81, 0, 80]), fuel, "the sticks go in here"], ["Pan rest", cut(rod(60, 4, "z", [0, 0, 182]), rod(40, 5, "z", [0, 0, 182])), "steel", "holds the pan"], ...more], { ask, works: "Small sticks burn on a grate and heat a pan on top." });
  const handle = (x: number): Bit => ["Handle", rod(10, 120, "z", [x, 0, 100]), "oak"];
  it("won't have a wooden grate or a wooden fuel box in a tin can stove", () => {
    const bad = stove("pine", "pine"), f = musts(bad); expect(ids(bad).sort(), says(bad)).toEqual(["heat-p1", "heat-p2"]); for (const x of f) { expect(x.ok).toBe(false); expect(x.advice).toBeUndefined(); expect(x.says).toMatch(/wood/); expect(x.fixes?.[0]).toMatchObject({ change: { mat: "steel", of: "steel" } }); expect(x.fixes![0].change.piece).toMatch(/^p[12]$/); }
    expect(f[0].says).toMatch(/grate/i); expect(ids(stove("steel", "pine"))).toEqual(["heat-p2"]); expect(ids(stove("pine", "steel"))).toEqual(["heat-p1"]);
  });
  it("lets the same stove through in steel, and says what to look out for", () => { const good = stove("steel", "steel"); expect(ids(good), says(good)).toEqual([]); expect(tells(good)).toEqual(expect.arrayContaining(["air", "ground", "hot-touch"])); expect(safe(good).find((f) => f.id === "safe-heat")?.ok).toBe(true); });
  it("stops the design, not only the study", () => {
    const stops = (b: Built, solid: boolean) => strong(e, b, solid).filter((c) => c.state === "stop" && c.id.startsWith("safe-")).map((c) => c.id); expect(stops(stove("pine", "steel"), false)).toEqual(["safe-heat-p1"]); expect(stops(stove("pine", "steel"), true)).toEqual(["safe-heat-p1"]); expect(stops(stove("steel", "steel"), true)).toEqual([]); expect(study(e, stove("pine", "steel"), "safe").findings.some((f) => !f.ok && !f.advice)).toBe(true);
  });
  it("minds how far off a wooden handle is, and the gap it asks for is enough", () => {
    expect(ids(stove("steel", "steel", [handle(-70)]))).toEqual(["heat-p4"]); const far = stove("steel", "steel", [handle(-400)]); expect(ids(far), says(far)).toEqual([]);
    const near = musts(stove("steel", "steel", [handle(-70)]))[0], gap = near.fixes!.find((x) => typeof x.change.gap === "number"); expect(gap, near.says).toBeDefined(); const moved = stove("steel", "steel", [handle(-70 - Number(gap!.change.gap))]); expect(ids(moved), says(moved)).toEqual([]);
  });
  it("only burns wood indoors with a chimney", () => { const home = "a tin can stove to heat my living room"; expect(ids(stove("steel", "steel", [], home))).toEqual(["air"]); expect(ids(stove("steel", "steel", [["Chimney", can(20, 900, 1, 650), "steel"]], home))).toEqual([]); });
  it("knows what a fire can't hurt, whatever the drawing says it's made of", () => {
    // The camp stove's packing is drawn as resin, and a brick fireplace's joints as concrete.
    const packed = stove("steel", "steel", [["Dry wood ash or vermiculite", cut(rod(75, 100, "z", [0, 0, 55]), rod(61, 101, "z", [0, 0, 55]), box(60, 62, 42, [81, 0, 80])), "resin"]]); expect(ids(packed), says(packed)).toEqual([]); expect([takes("resin", "Dry wood ash or vermiculite").c, takes("concrete", "Mortar").c, takes("oak", "Ash handle").c, takes("concrete", "Paving slab").c]).toEqual([1100, 600, 100, 300]);
  });
  it("refuses liquid fuel in an open bowl", () => { const b = thing("Table top fire pit", [["Bowl", can(90, 60, 6), "concrete"], ["Fuel cup", can(30, 40), "stainless"]], { ask: "a mini table top fire pit that burns rubbing alcohol" }); expect(ids(b), says(b)).toContain("pooled"); });
  it("puts the fire on the grate", () => { const b = stove("steel", "steel"), [f, ...more] = firesIn(b, placed(b), heard(b.m.name), `${b.m.name} small sticks burn`, () => ""); expect(more).toEqual([]); expect(f.kind).toBe("wood"); expect(f.sure).toBe(true); expect(f.lo[2]).toBeCloseTo(61.5, 0); expect([...f.holds]).toEqual([1]); expect([...f.mouth]).toEqual([2]); });
});

describe("candles, lamps and hot drinks", () => {
  const block = cut(box(120, 60, 40, [0, 0, 20]), rod(11.5, 12, "z", [0, 0, 35])), wax = (z: number): Bit => ["Candle", rod(11, 100, "z", [0, 0, z]), null], holder = (...more: Bit[]) => thing("Candle holder", [["Block", block, "oak"], ...more], { ask: "a wooden candle holder" });
  it("wants metal, glass or clay under a candle in wood", () => { expect(ids(holder(wax(80)))).toEqual(["cup-p0"]); expect(ids(holder(wax(82), ["Metal cup", can(11.4, 10, 0.3, 35), "brass"]))).toEqual([]); const tea = holder(["Tea light in a metal cup", rod(19, 16, "z", [0, 0, 48]), null]); expect(ids(tea), says(tea)).toEqual([]); expect(tells(tea)).toContain("candle"); });
  it("puts a candle nobody drew where a candle would go", () => {
    const stick = (cup: Mat) => thing("Candle holder", [["Base", rod(50, 20, "z", [0, 0, 10]), "pine"], ["Post", rod(15, 120, "z", [0, 0, 80]), "pine"], ["Candle cup", can(17, 30, 3, 155), cup]], { ask: "a candle holder" });
    expect(ids(stick("brass")), says(stick("brass"))).toEqual([]); const bad = stick("pine"); expect(ids(bad), says(bad)).toContain("cup-p2"); expect(ids(bad)).not.toContain("heat-p0"); expect(says(bad)).toMatch(/The candle cup is wood/);
  });
  it("lets a tea light burn in a block of oak, and two candles stand side by side", () => {
    // A tea light's flame is 32 mm from the wood it sinks into. It leans over in a draught, but not for long enough to char anything.
    const tea = (x: number): Bit => ["Tea light in a metal cup", rod(19, 16, "z", [x, 0, 48]), null], b = thing("Candle holder", [["Block", cut(box(160, 90, 56, [0, 0, 28]), rod(32, 20, "z", [-40, 0, 50]), rod(32, 20, "z", [40, 0, 50])), "oak"], tea(-40), tea(40)], { ask: "a wooden tea light holder" }); expect(ids(b), says(b)).toEqual([]);
    const two = thing("Pair of candles", [["Candle", rod(20, 90, "z", [-32, 0, 45]), "wax"], ["Candle 2", rod(20, 90, "z", [32, 0, 45]), "wax"], ["Dish", can(80, 12, 4), "clay"]], { ask: "two candles in a dish" }); expect(ids(two), says(two)).toEqual([]); expect(says(two)).toMatch(/24 mm apart: 10 cm is better/);
  });
  it("wants somewhere for a hot tip to rest", () => { const rest = (...more: Bit[]) => thing("Soldering iron stand", [["Base", box(120, 80, 10, [0, 0, 5]), "pla"], ["Holder", can(20, 80, 4, 10), "pla"], ...more], { ask: "a stand for my soldering iron" }); expect(ids(rest()), says(rest())).toEqual(["iron"]); expect(ids(rest(["Steel spring", can(14, 90, 1, 10), "steel"]))).toEqual([]); });
  it("knows a printer's filament from a lamp's", () => { const b = thing("Desk printer", [["Body", box(200, 200, 200, [0, 0, 100]), "pla"], ["Nozzle plate", box(60, 60, 5, [0, 0, 210]), "pla", "melts the filament and lays it down"]], { ask: "a small printer with a lamp in it" }); expect(ids(b), says(b)).toEqual([]); });
  it("sees paper over a candle, and nothing wrong with the same lantern round an LED", () => { const lantern = (light: string) => thing("Paper lantern", [["Shade", cut(box(140, 140, 220, [0, 0, 110]), box(138, 138, 218, [0, 0, 108])), "paper"], ["Base", box(140, 140, 3, [0, 0, 1.5]), "card"], [light, rod(19, 16, "z", [0, 0, 12]), null]], { ask: `a paper lantern with ${light.toLowerCase()}` }); const lit = lantern("Tea light in a metal cup"); expect(ids(lit), says(lit)).toContain("heat-p0"); expect(ids(lantern("LED tea light"))).toEqual([]); });
  it("only takes a jack-o-lantern for a candle when one is named", () => {
    const pumpkin = (more: Bit[], ask: string) => thing("Floating jack-o-lanterns", [["Pumpkin bucket", can(80, 140, 2), "pla", "floats and holds the glow"], ...more], { ask }); const plain = pumpkin([["Glow core", box(30, 30, 30, [0, 0, 17]), "pla", "makes it glow"]], "a hanging decoration for a party"); expect(ids(plain), says(plain)).toEqual([]); expect(tells(plain)).toContain("flameless");
    const lit = pumpkin([["Candle", rod(12, 60, "z", [0, 0, 32]), "wax", "lights it up"]], "a hanging decoration with a candle in it"); expect(ids(lit), says(lit)).toEqual(["cup-p0"]);
  });
  it("takes a heater sewn into cloth for a warming pad, and one in a printed box for what it is", () => {
    const poncho = thing("Battery-heated poncho", [["Fabric body", can(150, 300, 3), "canvas", "wraps and holds the heat"], ["Heating element", box(80, 4, 80, [0, 145, 100]), null, "converts power to warmth"]]); expect(ids(poncho), says(poncho)).toEqual([]); expect(tells(poncho)).toEqual(expect.arrayContaining(["skin", "cut-out"]));
    const dryer = thing("Filament dryer", [["Box", can(100, 200, 3), "pla"], ["Heating element", box(80, 4, 80, [0, 95, 100]), null, "warms the air"]]); expect(ids(dryer), says(dryer)).toEqual(["heater-p0"]); expect(tells(dryer)).not.toContain("skin");
  });
  it("knows a hot end is only hot below its heat sink, and measures how close a cover comes", () => {
    // A nozzle and its block, 18 mm tall, and a finned heat sink above that. The cover goes round the heat sink.
    const head = (foot: number, note?: string) => { const m = new Maker("test", "head", "#ff501d", "#ceff35", { places: ["bench"], shot: "front" } as never), on = m.link("body"); m.buy(on, { type: "p0", name: "Hot end, 24 V", kg: 0.05, price: 20, bits: [{ s: box(20, 16, 18, [0, 0, 9]), c: "#333333" }, { s: rod(11, 41, "z", [0, 0, 38.5]), c: "#cccccc" }], note } as never); m.made(on, "p1", "Cover", cut(box(40, 40, 58 - foot, [0, 0, (58 + foot) / 2]), rod(11.2, 80, "z", [0, 0, 40])), "petg"); m.m.items.forEach((x, i) => { x.piece = `p${i}`; }); m.m.name = "print head"; m.m.use = { ask: "a print head" } as never; return assemble(k, e, m.m); };
    expect(ids(head(24)), says(head(24))).toEqual([]); const near = head(20, "Runs at up to 260 °C. Give it ten minutes to cool"), f = musts(near); expect(f.map((x) => x.id), says(near)).toEqual(["safe-heater-p1"]); expect(f[0].says).toMatch(/^The cover is printed plastic and is only 2 mm from the hot end, which runs at about 260 °C\./);
  });
  it("won't pour tea into printed plastic", () => { const mug = (mat: Mat) => thing("Coffee mug", [["Body", can(40, 95, 4), mat], ["Handle", box(20, 8, 60, [48, 0, 48]), mat]], { ask: "a coffee mug" }); expect(ids(mug("pla")), says(mug("pla"))).toEqual(expect.arrayContaining(["drink-p0", "food-p0"])); expect(ids(mug("clay")), says(mug("clay"))).toEqual([]); expect(tells(mug("clay"))).toContain("food-glaze"); });
  it("asks for LED bulbs, and works out how far off an old one has to be", () => { const lamp = (bulb: string, r: number) => thing("Desk lamp", [["Base", box(120, 120, 20, [0, 0, 10]), "oak"], ["Shade", cut(rod(r, 160, "z", [0, 0, 300]), rod(r - 1, 161, "z", [0, 0, 300])), "paper"], [bulb, ball(30, [0, 0, 300]), null]], { ask: "a desk lamp" }); expect(ids(lamp("60 W filament bulb", 60))).toEqual(["bulb"]); expect(ids(lamp("LED bulb, 8 W", 60))).toEqual([]); const f = musts(lamp("60 W filament bulb", 60))[0], gap = f.fixes!.find((x) => typeof x.change.gap === "number")!; expect(ids(lamp("60 W filament bulb", 61 + Number(gap.change.gap)))).toEqual([]); });
});

describe("children, food, weight and the mains", () => {
  it("won't give a baby something it can swallow, and only warns about it in an older child's toy", () => { const toy = (d: number) => thing("Wooden rattle", [["Handle", rod(10, 120, "x"), "oak"], ["Bead", ball(d, [70, 0, 0]), "oak"]], { ask: "a rattle for my baby" }); expect(ids(toy(15)), says(toy(15))).toEqual(["choke"]); expect(ids(toy(24)), says(toy(24))).toEqual([]); const car = thing("Toy car", [["Body", box(90, 40, 30), "pine"], ["Wheel", rod(12, 8, "y", [30, 26, -12]), "pine"]], { ask: "a toy car for my son" }); expect(ids(car)).toEqual([]); expect(tells(car)).toContain("choke"); });
  it("measures the bars of a cot", () => { const cot = (gap: number) => thing("Baby cot", [["Base", box(1200, 600, 20, [0, 0, 300]), "pine"], ...Array.from({ length: 8 }, (_, i): Bit => ["Bar", rod(10, 600, "z", [i * (gap + 20) - 300, 300, 620]), "pine"])], { ask: "a cot for our baby" }), wide = musts(cot(85)).find((x) => x.id === "safe-trap-p1"); expect(wide?.value, says(cot(85))).toBeCloseTo(85, 0); expect(wide?.fixes?.[0].change.spacing).toBeLessThanOrEqual(60); expect(ids(cot(55)).filter((x) => x.startsWith("trap-"))).toEqual([]); });
  it("keeps printed plastic and MDF out of the salad, and leaves glass and oak alone", () => { const bowl = (mat: Mat) => thing("Salad bowl", [["Bowl", can(120, 90, 8), mat]], { ask: "a salad bowl" }); expect(ids(bowl("pla"))).toEqual(["food-p0"]); expect(ids(bowl("mdf"))).toEqual(["food-p0"]); expect(ids(bowl("glass"))).toEqual([]); expect(ids(bowl("oak"))).toEqual([]); });
  it("won't let people sit on what was only sized for a cup, and says when that was a guess", () => { const stool = (what: "a cup" | "a person", guess = false) => thing("Garden stool", [["Seat", box(320, 320, 25, [0, 0, 440]), "pine"]], { ask: "a stool for the garden" }, { what, ...(guess ? { guess } : {}) }); expect(ids(stool("a cup"))).toEqual(["person"]); expect(ids(stool("a person"))).toEqual([]); expect(musts(stool("a cup"))[0].says).not.toMatch(/guess/); expect(musts(stool("a cup", true))[0].says).toMatch(/guess/); });
  it("keeps the mains away from water", () => { const tank = (lamp: string) => thing("Fish tank", [["Tank", cut(box(600, 300, 300, [0, 0, 150]), box(588, 288, 300, [0, 0, 156])), "acrylic"], ["Lid", box(600, 300, 12, [0, 0, 306]), "pine"], [lamp, box(400, 40, 20, [0, 0, 322]), null]], { ask: "a fish tank with a light in its lid", wet: true }); expect(ids(tank("230 V mains lamp"))).toEqual(["mains-wet"]); expect(ids(tank("12 V LED strip"))).toEqual([]); });
  it("won't put air under pressure in plastic pipe", () => { const gun = (mat: Mat) => thing("T-shirt cannon", [["Air tank", can(55, 500, 4), mat], ["Barrel", can(40, 700, 3, 900), "steel"]], { ask: "a compressed air cannon that shoots t-shirts", works: "Air at 6 bar." }); expect(ids(gun("pvc")), says(gun("pvc"))).toEqual(["pressure"]); expect(ids(gun("steel")), says(gun("steel"))).toEqual([]);
    // It names the piece with the air in it, and nothing when no piece holds any.
    const cart = (...more: Bit[]) => thing("Streamer cannon", [["Axle block", box(30, 30, 30, [0, 0, 15]), "pla"], ["Launch base", box(200, 100, 10, [0, 0, 35]), "pla"], ...more], { ask: "a compressed air cannon on wheels for paper streamers" }); expect(ids(cart()), says(cart())).toEqual([]); expect(tells(cart())).toContain("pressure"); const b = cart(["Chamber", can(30, 200, 3, 40), "pla"]); expect(musts(b).map((f) => f.says).join()).toMatch(/^The chamber is printed plastic/); });
  it("says each only of copies, and the of one box made of boards", () => {
    const box_ = thing("Rocket stove", [["Fuel box, base", box(80, 80, 10, [0, 0, 5]), "pine", "holds the burning sticks"], ["Fuel box, front", box(10, 80, 80, [45, 0, 40]), "pine", "holds the burning sticks"], ["Pan rest", box(90, 10, 5, [0, -30, 90]), "steel"], ["Pan rest 2", box(90, 10, 5, [0, 30, 90]), "steel"]], { ask: "a rocket stove" }); for (const i of [0, 1]) box_.m.items[i].piece = "p0"; const f = musts(box_); expect(f).toHaveLength(1); expect(f[0].says).toMatch(/^The fuel box is wood/);
  });
  it("tells people to tie tall drawers to the wall", () => { const chest = (h: number) => thing("Chest of drawers", [["Cabinet", box(450, 800, h, [0, 0, h / 2]), "pine"]], { ask: "a chest of drawers" }); expect(tells(chest(1100))).toContain("topple"); expect(tells(chest(600))).not.toContain("topple"); });
  it("says nothing at all about a pencil pot", () => { const pot = thing("Pencil pot", [["Pot", can(40, 100, 3), "pla"]], { ask: "a pot for my pencils" }); expect(safe(pot), says(pot)).toEqual([]); expect(dangers(pot)).toEqual([]); });
});

describe("through the general designer", () => {
  const made = (grate: "wood" | "steel"): Built => { const idea = { name: "Tin can stove", ask: "make a tin can stove for camping", thing: "tin can stove", works: "Small sticks burn on a grate and heat a pan on top.", way: "vessel", of: "steel", W: [120, 120, 180], where: "outside", parts: [{ name: "can body", does: "keeps the wind off the fire" }, { name: "fire grate", on: "can body", side: "inside", does: "holds the burning sticks", of: grate }, { name: "pot stand", on: "can body", side: "top", does: "holds the pan over the flames" }] } as Idea; return assemble(k, e, design(wholeOf(idea), { color: "#e9e2cc", accent: "#ff501d", label: "" }, { name: idea.name, kernel: k, known: { ask: idea.ask, works: idea.works } } as never).m); };
  it("stops a wooden grate and passes a steel one", () => {
    // The designer turns wood in a fire into steel by itself. So here it's put back in the finished thing, the way a later change could.
    const steel = made("steel"); expect(musts(steel).map((x) => x.says)).toEqual([]); const m = { ...steel.m, items: steel.m.items.map((i) => (/grate/i.test(i.name) ? { ...i, mat: "pine" as const } : { ...i })) }, wood = assemble(k, e, m), f = musts(wood); expect(f.length, says(wood)).toBeGreaterThan(0); expect(f.every((x) => /grate/i.test(x.says)), says(wood)).toBe(true); expect(f[0].piece).toBe(m.items.find((i) => /grate/i.test(i.name))!.piece); expect(f[0].piece).toMatch(/^p\d+$/);
    expect(strong(e, wood, false).filter((c) => c.state === "stop").map((c) => c.id)).toContain(`safe-heat-${f[0].piece}`);
  });
});
