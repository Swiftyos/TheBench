// Where somebody's words go, as far as code alone can tell. The page, the toolbox and the tests all ask the same function.
import { describe, expect, it } from "vitest";
import { openWays, SORTS, type SortId } from "../src/bench/machine/blocks/interview";
import { byWords, goesBy, isBot, NOUNS, plainly, route, weigh, stills } from "../src/bench/studio/route";
import { thingOf } from "../src/bench/things";
import type { How } from "../src/bench/things/thing";
import { heardFor, place } from "../src/bench/studio/studio";
import { SCRATCH } from "../src/bench/things/any/family";
import { tools } from "./machineKit";

const nobody = async () => { throw new Error("It shouldn't have asked"); };
/** Things people ask for by one plain name, and the recipe that says in its own words that it makes them. */
const SAID: Record<string, string> = { jewellery: "pendant,necklace,bracelet,earrings,brooch", printmaking: "stencil,lino print,rubber stamp", cushion: "pincushion", decor: "paper chain", cosplay: "light sabre", noise: "theremin,synth,drum machine,beat box", mechanism: "gears,mechanical iris", percussion: "kalimba,thumb piano,cajon,wind chimes,tongue drum,tambourine,maracas,rain stick,bullroarer", wind: "ocarina,didgeridoo,kazoo,tin whistle,slide whistle,pan pipes", strings: "ukulele,banjo,dulcimer,lyre,cigar box guitar,diddley bow,washtub bass", spinner: "yo-yo,spinning top,fidget spinner", launcher: "trebuchet,catapult", flyer: "boomerang,whirligig", swing: "hammock,seesaw,rope swing,tyre swing", desktoy: "Newton's cradle,double pendulum,harmonograph", scope: "kaleidoscope,periscope,pinhole camera,camera obscura,spectroscope", show: "zoetrope,phenakistoscope,thaumatrope", papertoy: "paper aeroplane,paper helicopter,pinwheel", animalhouse: "bird box,bat box,bee hotel,beehive,dog house,chicken coop,ant farm", gardenbuild: "trellis,cold frame,picket", stall: "tipi,geodesic dome,treehouse,pergola", cart: "wheelbarrow,soapbox racer", rideboard: "balance board,sledge,stilts", planter: "raised garden bed", fireplace: "pizza oven,fire pit", campstove: "rocket stove,fire piston", bunting: "dreamcatcher", mache: "pinata", woolly: "amigurumi,temari ball", garment: "necktie,bow tie,apron,poncho", utensil: "rolling pin,cookie cutter,spatula,wooden spoon,tortilla press,egg cup,knife block,biscuit cutter", timepiece: "hourglass", box: "toolbox,crate,combination safe", stand: "bookends", vessel: "mug,jug,pitcher,goblet,salt cellar", frame: "whiteboard,chalkboard,corkboard,pinboard,notice board", candlestick: "candle holder,candelabra", shade: "lampshade,chandelier", sign: "name plate", cutout: "trivet,jigsaw puzzle,chopping board,cutting board", diorama: "snow globe" };
describe("plain nouns", () => {
  it.each(Object.entries(NOUNS))("%s: each one is in the recipe's own words", (id, ws) => {
    const t = thingOf(id)!, own = `${t.name}. ${t.what}. ${t.like}. ${t.slots.map((x) => ("pick" in x ? Object.values(x.pick).join(". ") : "")).join(". ")}`.toLowerCase(); expect(SAID[id], "nothing to try it with").toBeTruthy();
    for (const x of SAID[id].split(",")) { expect(own, x).toContain(x.toLowerCase().replace(/s$/, "")); if (x !== "picket") { expect(x.toLowerCase(), "not in the list").toMatch(new RegExp(`(?:${ws})(?:e?s)?$`)); expect(goesBy(t, `a ${x.toLowerCase()}`), x).toBeGreaterThanOrEqual(2); } }
  });
  it("only counts where the name ends in one", () => { const t = thingOf("strings")!; expect(goesBy(t, "ukulele stand")).toBeLessThan(2); expect(goesBy(t, "a cake pan ukulele kit")).toBe(2); expect(goesBy(thingOf("mechanism")!, "fishing gear")).toBeLessThan(2); });
});
describe("a lamp", () => {
  const ways = async (ask: string, thing: string) => {
    const mind = {
        name: "m",
        ask: async (q: { id: string }) => {
          if (q.id === "what") return { thing, works: "LEDs light the desk.", how: "gadget" };
          throw new Error("no answer");
        },
      },
      { k, e } = await tools(),
      run = place({ kernel: k, e, mind } as never, ask, (() => ({ kind: "busy", says: "" })) as never);
    for (;;) {
      const r = await run.next();
      if (r.done) return "is" in r.value ? r.value.is.way : "no";
    }
  };
  // It came out as a strip of lights under a shelf, and then as an electronic box, both times with "It checks out".
  it.each([
    ["a desk lamp with a bendy arm that runs on USB", "desk lamp"],
    ["a desk lamp with a bendy arm that runs on USB", "flexible USB light"],
    ["a desk lamp", "desk lamp"],
  ])("%s, which the model calls %s, is drawn as one", async (ask, thing) => expect(await ways(ask, thing)).toBe(SCRATCH), 60000);
  it.each([
    ["a strip of lights under my desk", "under-desk light strip"],
    ["a moon lamp", "moon lamp"],
  ])("%s is still the ready-made one", async (ask, thing) => expect(await ways(ask, thing)).toBe("lamp"), 60000);
});
describe("where words go", () => {
  it("turns down what could kill somebody before any model sees it", async () => { expect(plainly("a microwave")?.to).toBe("no"); expect((await route("a gun that fires nails", { ask: nobody, box: nobody })).to).toBe("no"); });
  it("knows a chip and a robot dog without asking", async () => { expect((await route("my own tiny GPU", { ask: nobody, box: nobody })).to).toBe("chip"); expect(await route("a robot dog", { ask: nobody, box: nobody })).toEqual({ to: "studio" }); });
  it("hands on what the model said, so it's only asked once", async () => { const a = { thing: "water bottle", works: "It holds water.", how: "rigid" }; expect(await route("a water bottle", { ask: async () => a, box: nobody })).toEqual({ to: "studio", what: a }); });
  it("goes to the studio when the model gives no answer and the small box won't do", async () => { expect(await route("something for my nan", { ask: nobody, box: async () => ({ reach: "part", by: "m" }) })).toEqual({ to: "studio" }); });
});
describe("words alone", () => {
  it.each([["a water bottle", "bottle"], ["a cushion for a garden chair", "cushion"], ["a loaf of bread", "bread"], ["a birthday cake shaped like a digger", "cake"], ["a jewellery box", "box"], ["a wine rack", "rack"], ["a serving tray", "tray"], ["a tote bag", "bag"], ["a robot dog", "four legs"], ["a wardrobe", "cabinet"], ["a drone", "drone"], ["a cyberdeck", "folding case"]])("%s is plainly %s", (w, way) => expect(byWords(w).sure?.way).toBe(way));
  it.each(["something that tells me when my plant is dry", "something for my nan", "a present", "a thing that makes my mornings better"])("won't guess at %s", (w) => { const r = byWords(w); expect(r.sure).toBeUndefined(); expect(r.list.length).toBeLessThanOrEqual(6); });
  it("only ever names things the Bench has", () => { for (const w of ["a phone stand", "a robot vacuum", "a kite", "something to sit on"]) for (const n of byWords(w).list) expect(Object.hasOwn(SORTS[n.sort as SortId].ways, n.way), `${n.sort}/${n.way}`).toBe(true); });
});
describe("a recipe's own words", () => {
  const seat = { sort: "thing" as const, way: "gardenseat" };
  it("lets the longest phrase win, whatever order the recipe lists them in", () => { expect(heardFor(seat, "a garden bench").kind).toEqual({ v: "bench", said: "bench" }); expect(heardFor(seat, "a garden bench with a back").kind).toEqual({ v: "backed", said: "bench with a back" }); });
  it("hears nothing in what isn't there", () => { expect(heardFor(seat, "somewhere to sit")).toEqual({}); expect(heardFor({ sort: "robot", way: "four legs" }, "a robot dog")).toEqual({}); });
});
describe("weighing recipes and machines together", () => {
  const w = (ask: string, thing: string, how: How, works = "") => weigh(ask, { thing, how, works }), kind = (x?: { sort: string; way: string }) => (x ? `${x.sort}/${x.way}` : undefined);
  it("knows a thing that works by itself, whatever the model called it", () => { const r = w("a loo seat that puts itself down", "self-lowering seat", "rigid"); expect(r.motor).toBe(true); expect(r.sure?.sort).not.toBe("thing"); expect(kind(r.machines[0])).toBe("fitting/swing arm"); });
  it("doesn't take a stand for a laptop to be a laptop", () => { const r = w("a laptop stand", "laptop stand", "rigid"); expect(r.motor).toBe(false); expect(kind(r.sure)).toBe("thing/stand"); });
  it("goes by what a thing is, and never by how it's made", () => { const r = w("a 3D printed RC car", "3D printed RC car", "machine"); expect(kind(r.machines[0])).not.toBe("bedmachine/printer"); });
  it("offers nothing on the strength of the word machine", () => { for (const t of ["washing machine", "sewing machine", "time machine"]) expect(w(`a ${t}`, t, "machine").recipes, t).toEqual([]); });
  it("never makes a machine out of cake, wool or paper", () => { const r = w("a birthday cake shaped like a digger", "digger cake", "food"); expect(kind(r.sure)).toBe("thing/cake"); expect(r.machines).toEqual([]); expect(w("a crochet octopus", "crochet octopus", "yarn").machines).toEqual([]); });
  it("keeps weather stations out of the nursery", () => expect(kind(w("a baby room temperature monitor", "baby room temperature monitor", "gadget").sure)).toMatch(/^(device|thing)\//));
  it("only makes a desk go up and down when somebody says so", () => { expect(kind(w("a desk for my son", "desk", "furniture").machines.find((x) => x.sort === "furniture"))).toBe("furniture/table"); expect(kind(w("a desk my wife and I can share, she's short and I'm tall", "shared desk", "furniture").machines[0])).toBe("furniture/lifting desk"); });
  it("knows a thing from the machine that works on it", () => { expect(w("a telescope", "telescope", "machine").machines.map(kind)).not.toContain("arm/pan and tilt"); expect(kind(w("something to point my telescope", "telescope pointer", "machine").machines[0])).toBe("arm/pan and tilt"); });
  it("doesn't take one loose word for a rocket or a sun tracker", () => { expect(w("a phone that talks to satellites", "satellite phone", "gadget").machines.map(kind)).not.toContain("aircraft/space rocket"); expect(w("a solar bracelet", "solar bracelet", "gadget").machines.map(kind)).not.toContain("station/solar tracker"); });
  it("doesn't take a gauge for the thing it's on", () => { for (const how of ["gadget", "rigid", "garden"] as const) { const r = w("a rain barrel level gauge", "rain barrel level gauge", how); expect(r.recipes.map(kind), how).not.toContain("thing/gardenwater"); expect(kind(r.sure), how).toMatch(/^(device|thing\/meter)/); } expect(kind(w("a rain barrel", "rain barrel", "garden").sure)).toBe("thing/gardenwater"); });
  it("keeps a wooden ring on the list when somebody calls it a machine", () => { const it = (ask: string, thing: string) => stills(ask, { thing, works: "", how: "machine" }).map(kind); expect(it("Use your drill press to carve a wooden ring", "wooden ring")).toContain("thing/jewellery"); for (const [ask, thing] of [["a ring that lights up when my phone rings", "light-up ring"], ["a robot dog", "robot dog"], ["a motorised curtain", "curtain opener"]]) expect(it(ask, thing), ask).toEqual([]); });
  it("knows what's for a robot from a robot", () => { for (const t of ["cables for the TurtleBot", "a wheel for my robot", "a robot controller", "BrushBot habitats"]) expect(isBot(t), t).toBe(false); for (const t of ["a robot for the garden", "a robot that carries things", "TurtleBot"]) expect(isBot(t), t).toBe(true); });
  it("finds the noun after a list of what it's for", () => expect(w("a telephone and router cabinet", "telephone and router cabinet", "furniture").machines.map(kind)[0]).toBe("furniture/cabinet"));
  it("knows crochet before it knows a coaster", () => expect(kind(w("crochet a star coaster set", "star coaster set", "yarn").sure)).toBe("thing/yarn"));
  it("doesn't put a balloon on a rocket, or a wind turbine on a solar charger", () => { expect(w("a balloon camera to launch to the edge of space", "balloon camera", "gadget").machines.some((x) => x.sort === "aircraft")).toBe(false); expect(openWays("station", "a solar tool charger")).not.toContain("wind turbine"); });
  it("knows a robot from a robot keyring, and only reads the first sentence for it", () => { expect(isBot("a TurtleBot")).toBe(true); expect(isBot("a robot keyring")).toBe(false); expect(isBot("an air muscle. It's used in robots today.")).toBe(false); expect(isBot("a chatbot for my shop")).toBe(false); });
  it("settles nothing when nothing goes by the name", () => { for (const [a, how] of [["saxophone", "instrument"], ["trampoline", "rigid"], ["parachute", "sewn"], ["teleporter", "machine"]] as [string, How][]) expect(w(`a ${a}`, a, how).sure, a).toBeUndefined(); });
});
describe("the first step, with a scripted model", () => {
  /** Answers by the question's id. A question with no answer written down fails the test: nobody should have asked it. */
  /* This is about the first step alone, so there's nothing in the library and nobody to name its parts, unless a test says otherwise. What comes after is in benchAnything. */
  const go = async (ask: string, said: Record<string, Record<string, unknown>>, help: Record<string, unknown> = { parts: false }): Promise<{ asked: string[]; log: string[]; no?: string; is?: string; extras?: string[] }> => { const asked: string[] = [], log: string[] = [], g = place({ library: [], ...help, mind: { name: "script", ask: async (q: { id: string }) => { asked.push(q.id); if (!said[q.id]) throw new Error(`asked ${q.id}`); return said[q.id]; } } } as never, ask, (who, what, pick) => { log.push(`${who} ${what}: ${pick}`); return { kind: "busy", says: "" }; }); for (;;) { const r = await g.next(); if (r.done) return { asked: [...new Set(asked)], log, ...("no" in r.value ? { no: r.value.no } : { is: `${r.value.is.sort}/${r.value.is.way}`, extras: r.value.is.extras }) }; } };
  const what = (thing: string, how: string, works = "It does its job.") => ({ what: { thing, how, works } });
  it("asks one question when one recipe goes by the name", async () => expect(await go("a wine rack", what("wine rack", "rigid"))).toMatchObject({ asked: ["what"], is: "thing/rack" }));
  it("asks a shopkeeper's question about a loose match, and takes no for an answer", async () => { const r = await go("a guitar", { ...what("guitar", "instrument"), shop: { pick: "other", because: "" } }); expect(r.asked).toEqual(["what", "shop"]); expect(r.no).toMatch(/can't design a guitar yet/); });
  it("turns down what nothing comes near, with no question", async () => { const r = await go("a violin", { ...what("violin", "instrument"), shop: { pick: "other", because: "" } }); expect(r.asked).toEqual(["what"]); expect(r.no).toMatch(/can't design a violin yet/); });
  it("tries to make it from its parts before it says no", async () => { const r = await go("a violin", what("violin", "instrument"), {}); expect(r.asked[0]).toBe("what"); expect(r.asked).toContain("way"); expect(r.no).toMatch(/can't design a violin yet/); expect((await go("a guitar", { ...what("guitar", "instrument"), shop: { pick: "other", because: "" } }, {})).asked).toEqual(["what", "shop", "way"]); });
  it("asks nothing more when there's nothing like it", async () => { const r = await go("a sundial", what("sundial", "rigid")); expect(r.asked).toEqual(["what"]); expect(r.no).toMatch(/can't design a sundial yet/); });
  it("makes a machine only when code and the model come to the same sort", async () => {
    expect((await go("a machine to serve me ping pong balls", { ...what("ping pong server", "machine", "Wheels throw a ball at you."), sort: { picks: ["handler", "robot"], works: "Two wheels throw the ball." } })).is).toBe("handler/launcher");
    const r = await go("a pinball machine", { ...what("pinball machine", "machine"), sort: { picks: ["device", "furniture"], works: "Flippers hit a ball." } }); expect(r.is).toBeUndefined(); expect(r.no).toMatch(/can't design a pinball machine yet. The nearest it can make is/);
  });
  it("makes an electronic box when it has something to notice or to say, and not otherwise", async () => {
    const sort = { sort: { picks: ["device", "station"], works: "It beeps when the air gets damp." }, way: { pick: "desk box", because: "" }, notice: { pick: "nothing", because: "" }, tell: { pick: "speaker", because: "" } };
    expect((await go("a thing that beeps when my cellar gets damp", { ...what("cellar damp warner", "gadget", "It beeps when the air gets damp."), ...sort })).is).toMatch(/^(device|thing|station)\//);
    expect((await go("a levitating stone", { ...what("levitating stone", "gadget", "Magnets hold it up."), sort: { picks: ["device", "arm"], works: "Magnets hold it up." } })).no).toMatch(/can't design a levitating stone yet/);
  });
  it("isn't sent to the wrong shelf by a word that only goes with it", () => {
    expect(isBot("a robotic balloon muscle", "robotic balloon muscle")).toBe(false); expect(isBot("a robotic lawnmower", "robotic lawnmower")).toBe(true); expect(isBot("adorable robot toys from food cans", "robot toy")).toBe(false); expect(plainly("the Chinese windlass from the Second Opium War")).toBeNull();
    const seat = weigh("a loo seat that puts itself down", what("self-lowering seat", "rigid", "A hinged frame folds down when you press it.").what as never); expect(seat.recipes.map((x) => x.way)).not.toContain("gardenseat"); expect(seat.recipes.map((x) => x.way)).not.toContain("percussion");
  });
  it.each([["a hand plane", "rigid", false], ["a block plane for my workshop", "rigid", false], ["a wooden toy plane", "rigid", false], ["a paper aeroplane", "rigid", false], ["an RC plane", "machine", true], ["a model aeroplane", "machine", true], ["a wooden RC plane", "machine", true], ["a toy plane that really flies", "rigid", true]])("%s: does it fly by itself?", (ask, how, flies) => { const w = weigh(ask, what(ask.replace(/^an? /, "").replace(/ (?:for|that) .*/, ""), how, "").what as never); expect(w.machines.some((x) => x.way === "plane")).toBe(flies); if (!flies) expect(w.sure?.sort).not.toBe("aircraft"); });
  it.each([["a wall clock", "It tells the time.", "timepiece"], ["a desk clock from a slice of log", "It tells the time.", "timepiece"]])("%s can be one with hands", async (ask, works, near) => { const w = weigh(ask, what(ask.replace(/^a /, ""), "rigid", works).what as never); expect(w.recipes.map((x) => x.way)).toContain(near); expect(byWords(ask).sure?.sort).not.toBe("device"); });
  it.each(["a digital wall clock", "an alarm clock", "a talking clock"])("%s is electronic", (ask) => expect(weigh(ask, what(ask.replace(/^an? /, ""), "gadget", "It tells the time.").what as never).machines[0]?.sort).toBe("device"));
  it("tells a crocheted toy from crochet, and a knitting bag from knitting", () => {
    const first = (ask: string, how = "yarn") => { const w = weigh(ask, what(ask.replace(/^an? /, ""), how, "It's made by hand.").what as never); return (w.sure ?? w.recipes[0])?.way; };
    for (const ask of ["a crochet robot for my desk", "a crochet octopus", "a knitted bear", "an amigurumi fox"]) expect(first(ask), ask).toBe("woolly"); for (const ask of ["a knitted scarf", "a crochet blanket", "a crochet hat with cat ears"]) expect(first(ask), ask).toBe("yarn");
    for (const ask of ["a knitting bag", "a crochet hook roll"]) expect(first(ask, "sewn"), ask).not.toMatch(/yarn|woolly/); expect(first("a crochet tool", "rigid")).not.toMatch(/yarn|woolly/); expect(goesBy(thingOf("jewellery")!, "a ring")).toBeGreaterThanOrEqual(2); expect(goesBy(thingOf("jewellery")!, "a ring of lights")).toBeLessThan(2);
  });
  it("offers a plain thing by its name, even to a model that calls it a machine", async () => { const r = await go("a storage tray, quick and cheap", { ...what("storage tray", "machine", "It holds things."), shop: { pick: "tray", because: "" } }); expect(r.is).toMatch(/^thing\/tray/); expect(r.asked).toEqual(["what", "shop"]); });
  it.each([["a playful puppy robot", "robot/four legs"], ["a robot lion", "robot/four legs"], ["an aircraft band receiver", "device/desk box"]])("%s settles itself", async (ask, is) => expect((await go(ask, { ...what(ask.replace(/^an? /, ""), "machine"), sort: { picks: [is.split("/")[0], "arm"], works: "" }, way: { pick: is.split("/")[1], because: "" } })).is).toMatch(new RegExp(`^${is}`)));
  it("never turns away a robot", async () => expect((await go("a robot that hums to itself", { ...what("humming robot", "machine"), sort: { picks: ["robot", "device"], works: "It hums." }, way: { pick: "two wheels", because: "" }, notice: { pick: "nothing" } })).is).toMatch(/^robot\//));
  it("says a lesson is a lesson", async () => expect((await go("how to photograph star trails", { ...what("star trail photograph", "skill"), shop: { pick: "other" } })).no).toMatch(/skill or a lesson/));
});
