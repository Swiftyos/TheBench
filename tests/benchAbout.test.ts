// Words about one part that's picked. That part changes, its neighbours stay unless they have to follow, and what's been set to stay put does.
import { beforeAll, describe, expect, it } from "vitest";
import { pairOf, stem } from "../src/bench/machine/inside";
import { READY } from "../src/bench/ready";
import { short } from "../src/bench/machine/short";
import { factsOf, knobsOf, type PartFacts } from "../src/bench/studio/about";
import { change } from "../src/bench/studio/change";
import { hear } from "../src/bench/studio/hear";
import { piecesOf } from "../src/bench/studio/pieces";
import { build, knobs, turn, type Knob, type Made, type Plan } from "../src/bench/studio/plan";
import { knownPlan } from "../src/bench/studio/redraw";
import { answerJob } from "../src/bench/studio/work";
import { keptAs } from "../src/bench/ui/PartCard";
import { SCRATCH } from "../src/bench/things/any/family";
import { tools } from "./machineKit";

type Asked = { id: string; said: string; pick: string[] };
let t: Awaited<ReturnType<typeof tools>>; beforeAll(async () => { t = await tools(); });
/** Kinds of thing that aren't one of the ready designs, as they're drawn with nothing chosen. */
const USUAL: Record<string, string> = { table: "furniture", cabinet: "furniture", box: "thing", planter: "thing", plane: "aircraft", "four wheels": "robot" };
const on = () => ({ kernel: t.k, e: t.e }), ready = (id: string) => (USUAL[id] ? ({ v: 1, ask: `a ${id}`, name: "Mine", blurb: "", sort: USUAL[id], way: id, extras: [], works: "", tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [] } as unknown as Plan) : (structuredClone(READY.find((r) => r.id === `ready:${id}`)!.plan) as Plan));
const had = new Map<string, Made>(), made = (id: string) => { if (!had.has(id)) had.set(id, build(t.k, t.e, ready(id))); return had.get(id)!; };
const at = (b: Made, type: string) => { const i = b.m.items.findIndex((x) => stem(x.type).startsWith(type)); expect(i, type).toBeGreaterThanOrEqual(0); return { i, x: b.m.items[i], key: b.m.items[i].key, long: Math.max(...b.bulk[i].hi.map((v, k) => v - b.bulk[i].lo[k])), kg: b.bulk[i].kg }; }, now = (p: Plan, key: string) => knobs(p).find((k) => k.key === key)?.now;
/** Says something about a part. The model is a script: what it answers to each question, and nothing at all to the rest. */
async function say(p: Plan, words: string, piece: string | undefined, script: Record<string, string> = {}) {
  const asked: Asked[] = [], mind = { name: "script", ask: async (q: { id: string; messages: { content: string }[]; schema: object }) => { asked.push({ id: q.id, said: q.messages.at(-1)!.content, pick: ((q.schema as { properties?: { pick?: { enum?: string[] } } }).properties?.pick?.enum ?? []) }); return script[q.id] ? { pick: script[q.id], because: "It fits" } : {}; } };
  const g = change({ kernel: t.k, e: t.e, improve: false, mind } as never, p, words, piece); let no = "", r = await g.next(); for (; !r.done; r = await g.next()) if (r.value.kind === "refused") no = r.value.says; return { plan: r.value, no, asked, log: r.value?.log.slice(p.log.length) ?? [] };
}
/** Every other kind of part that isn't the size, the stuff or the weight it was. */
const others = (a: Made, b: Made, but: string) => { const by = (m: Made) => new Map(m.m.items.map((x, i) => [x.type, `${x.name}|${x.mat}|${m.bulk[i].kg.toFixed(4)}|${x.bits.map((q) => q.c)}`])), was = by(a); return [...by(b)].filter(([k, v]) => pairOf(k) !== but && was.get(k) !== v).map(([k]) => k); };

describe("which settings change a part", () => {
  it("are found by trying them, most its own first", () => {
    const dog = ready("robot-dog"), d = made("robot-dog"), of = (type: string) => knobsOf(on(), dog, at(d, type).x, d).map((f) => f.k.key);
    expect(of("limb")[0]).toBe("legs.tall"); expect(of("body")).toContain("body.of"); expect(of("snout")).toContain("head.size"); expect(of("limb")).not.toContain("head.size"); expect(of("limb")).not.toContain("body.of"); expect(of("vl")).toEqual([]);
    const fly = ready("drone"), f = made("drone"), l = knobsOf(on(), fly, at(f, "lipo").x, f); expect(l[0].k.key).toBe("minutes"); expect(knobsOf(on(), fly, at(f, "arm-front").x, f).map((x) => x.k.key)).not.toContain("wind"); expect(knobsOf(on(), fly, at(f, "gps").x, f)[0].k.key).toBe("gps");
  }, 30000);
  it("really do change it, and the rest really don't", () => {
    const p = ready("insulated-bottle"), b = made("insulated-bottle"), x = at(b, "cap"), l = knobsOf(on(), p, x.x, b).map((f) => f.k.key), line = (m: Made) => m.m.items.flatMap((y, i) => (stem(y.type) === "cap" ? [y.name, y.mat, ...m.bulk[i].hi.map((v, a) => (v - m.bulk[i].lo[a]).toFixed(1))] : [])).join(); expect(l[0]).toBe("cap");
    for (const k of knobs(p)) { const to = "pick" in k ? Object.keys(k.pick).find((v) => v !== k.now)! : "min" in k ? Math.min(k.max, Number(k.now) + 2 * k.step) : !k.now; if (!l.includes(k.key)) expect(line(build(t.k, t.e, turn(p, { [k.key]: to }))), k.key).toBe(line(b)); }
  });
});
describe("what's said about it", () => {
  it("stronger and lighter are how it's printed, and nothing else moves", async () => {
    const p = ready("drone"), b = made("drone"), arm = at(b, "arm-front"), up = await say(p, "make it stronger", arm.key), more = build(t.k, t.e, up.plan!); expect(at(more, "arm-front").kg).toBeGreaterThan(arm.kg * 1.05); expect(Object.keys(up.plan!.prints ?? {})).toEqual(["arm-front"]); expect(others(b, more, "arm-front")).toEqual([]); expect(up.asked).toEqual([]);
    const down = await say(p, "lighter", arm.key), less = build(t.k, t.e, down.plan!); expect(at(less, "arm-front").kg).toBeLessThan(arm.kg * 0.95); expect(others(b, less, "arm-front")).toEqual([]); expect(down.plan!.tune).toEqual(p.tune);
    const said = await say(p, "print it with 5 walls and 60% infill", arm.key); expect(said.plan!.prints!["arm-front"]).toEqual([5, 0.6]);
  }, 60000);
  it("a size goes to the setting that gives it, and says what had to follow", async () => {
    const p = ready("robot-dog"), b = made("robot-dog"), leg = at(b, "limb"), r = await say(p, "150 mm long", leg.key), long = build(t.k, t.e, r.plan!); expect(leg.x.name).toBe("Upper leg, 132 mm"); expect(at(long, "limb").x.name).toMatch(/^Upper leg, 1(49|50|51) mm$/); expect(r.asked).toEqual([]);
    for (const k of knobs(p)) if (k.key !== "legs.tall") expect(now(r.plan!, k.key), k.key).toBe(k.now); const also = r.log.find((x) => x.what === "Also changed")!; expect(also.pick).toMatch(/lower leg went from 137 mm to 1\d\d mm/); expect(also.because).toMatch(/^The upper leg got longer, so these had to follow/);
  }, 60000);
  it("a lower leg isn't a leg that should be lower, and the grass isn't 20 mm long", async () => {
    const low = await hears("robot-dog", "shin", "make the lower leg stronger"); expect(Object.keys(low.prints)).toEqual(["shin"]); expect(low.plan!.tune).toEqual(low.p.tune);
    expect((await hears("robot-dog", "limb", "make it 20 mm longer to clear the grass")).plan!.log.find((x) => x.what === "Upper leg")!.pick).toMatch(/^Longer: 132 mm to 15[123] mm/);
  }, 60000);
  it("a colour goes on that part alone", async () => {
    const p = ready("robot-dog"), b = made("robot-dog"), leg = at(b, "limb"), r = await say(p, "make this red", leg.key), red = build(t.k, t.e, r.plan!); expect(at(red, "limb").x.bits[0].c).toBe("#d8322a"); expect(others(b, red, "limb")).toEqual([]); expect(r.plan!.look.color).toBe(p.look.color); expect(r.plan!.tune).toEqual(p.tune);
    const two = await say(ready("insulated-bottle"), "make it black and lighter", at(made("insulated-bottle"), "cap").key); expect(two.log.map((x) => x.what)).toEqual(["Colours", "Cap"]);
  }, 60000);
  it("another material is one it can really have", async () => {
    const p = ready("robot-dog"), b = made("robot-dog"), key = at(b, "body").key, r = await say(p, "in ASA", key); expect(now(r.plan!, "body.of")).toBe("asa"); const no = await say(p, "in steel", key); expect(no.plan).toBeNull(); expect(no.no).toMatch(/^The body can't be made of steel here\. It can be PETG or ASA\./); expect(no.asked).toEqual([]);
  }, 60000);
  it("off comes off, when the rest can do without it", async () => {
    const bag = ready("tote-bag"), b = made("tote-bag"), r = await say(bag, "take it off", at(b, "pocket").key); expect(build(t.k, t.e, r.plan!).m.items.some((x) => x.type === "pocket")).toBe(false); const no = await say(bag, "take it off", at(b, "handle").key); expect(no.plan).toBeNull(); expect(no.no).toMatch(/^The handle can't come off\./);
  });
  it("what can't be done says what can", async () => {
    const p = ready("drone"), key = at(made("drone"), "arm-front").key; for (const w of ["in aluminium", "20 mm longer", "round the corners", "make it thicker"]) { const r = await say(p, w, key); expect(r.plan, w).toBeNull(); expect(r.no, w).toMatch(/What you can do is make it stronger, make it lighter/); expect(r.no, w).toMatch(/propeller size/); expect(r.asked, w).toEqual([]); }
    // A bag needn't hold four times as much for its pocket to be a bit bigger.
    const bag = await say(ready("tote-bag"), "bigger", at(made("tote-bag"), "pocket").key); expect(bag.plan).toBeNull(); expect(bag.no).toMatch(/take it off/);
  }, 60000);
  it("anything else is asked, with that part's settings and nothing more", async () => {
    const p = ready("insulated-bottle"), b = made("insulated-bottle"), key = at(b, "cap").key, r = await say(p, "something I can hang from my bag", key, { what: "cap", how: "leash" }); expect(now(r.plan!, "cap")).toBe("leash"); expect(r.asked.map((q) => q.id)).toEqual(["what", "how"]); expect(r.asked[0].said).toContain("the cap"); expect(r.asked[0].pick.at(-1)).toBe("none"); expect(r.asked[0].pick).toContain("mouth"); expect(r.asked[0].pick).not.toContain("holds"); /* Its double wall was asked for. */ expect(r.asked[0].pick).not.toContain("walls");
    const no = await say(p, "make it sing", key, { what: "none" }); expect(no.plan).toBeNull(); expect(no.no).toMatch(/^Nothing about the cap does that\. If you mean the whole thing, close its card/);
  });
});
/** What it settles on, before that's tried and tested. Each one is a fraction of a second, so there's room for the many ways of saying something. */
async function hears(id: string, type: string, words: string) {
  const p = ready(id), asked: string[] = [], mind = { name: "script", ask: async (q: { id: string }) => { asked.push(q.id); return {}; } }, g = change({ kernel: t.k, e: t.e, improve: false, mind } as never, p, words, at(made(id), type).key); let plan = null as Plan | null, no = ""; for await (const v of g) { if (v.kind === "refused") no = v.says; if (v.kind === "draft") plan = v.plan; if (no || plan) break; }
  return { p, plan, no, asked, parts: Object.keys(plan?.look.parts ?? {}), prints: Object.fromEntries(Object.entries(plan?.prints ?? {}).filter(([k, v]) => p.prints?.[k]?.join() !== v.join())), size: (axis: number) => { const b = build(t.k, t.e, plan!), { i } = at(b, type); return b.bulk[i].hi[axis] - b.bulk[i].lo[axis]; } };
}
describe("the way people say it", () => {
  it("front, back, upper and lower are which part, and not a size", async () => {
    const back = await hears("drone", "arm-front", "make the back arm stronger"); expect(Object.keys(back.prints)).toEqual(["arm-back"]); expect(back.plan!.tune).toEqual(back.p.tune);
    for (const [w, k] of [["make the back arms red", "arm-back"], ["make the rear one red", "arm-back"], ["make the other arm red", "arm-back"], ["make the front arm red", "arm-front"], ["make it red, like the back arm", "arm-front"]]) expect((await hears("drone", "arm-front", w)).parts, w).toEqual([k]);
    for (const [w, why] of [["make both arms stronger", /front arm and the back arm.*which one/], ["make the left arm red", /made the same/], ["make this red and the hood blue", /more than the front arm/]] as const) { const r = await hears("drone", "arm-front", w); expect(r.plan, w).toBeNull(); expect(r.no, w).toMatch(why); }
  }, 60000);
  it("a number belongs to the word beside it", async () => {
    const tall = (await hears("insulated-bottle", "shell", "make it red")).size(2), to = async (w: string) => { const r = await hears("insulated-bottle", "shell", w); expect(r.no, w).toBe(""); return r.size(2); };
    for (const [w, by] of [["make it 10 mm taller to fit more", 10], ["make it 1 cm taller so I can get to the top", 10], ["add 10 mm to the height", 10], ["take 10 mm off the height", -10], ["it's 10 mm too tall", -10]] as const) expect(Math.abs((await to(w)) - tall - by), w).toBeLessThan(3); expect(Math.abs((await to("make it taller, to 300 mm")) - 300)).toBeLessThan(3);
    for (const [w, why] of [["make it taller, to 200 mm", /280 mm high now, so 200 mm would make it lower/], ["make it 10 taller", /mm or cm/], ["add 10 mm", /which way/], ["make it at least 200 mm tall", /280 mm high already/]] as const) { const r = await hears("insulated-bottle", "shell", w); expect(r.plan, w).toBeNull(); expect(r.no, w).toMatch(why); }
  }, 60000);
  it("a comma can be part of a number", async () => { for (const [w, k, v] of [["make the wall 1,5 mm thick", "wall", 1.6], ["walls 3,2 mm thick", "wall", 3.2], ["1,4 mm thicker", "wall", 3.6], ["make it 1,000 ml", "holds", 1000]] as const) { const r = await hears("insulated-bottle", "shell", w); expect(r.plan && now(r.plan, k), w).toBe(v); } });
  it("only the part itself is taken off, and not what there's too much of", async () => {
    for (const w of ["lose some weight", "remove the sharp corners", "drop the price", "take off a few grams", "get rid of the loose threads", "the pocket is needed"]) { const r = await hears("tote-bag", "pocket", w); expect(r.plan === null || now(r.plan, "pocket"), w).toBe(true); expect(r.no, w).not.toMatch(/come off/); }
    for (const w of ["remove the pocket", "could you take it off, please", "get rid of it", "I don't want the pocket", "no pocket"]) expect(now((await hears("tote-bag", "pocket", w)).plan!, "pocket"), w).toBe(false);
  });
  it("thinner walls are fewer lines of plastic, and solid red is a colour", async () => {
    const was = Number(/^(\d+) walls/.exec(factsOf(on(), ready("drone"), made("drone"), at(made("drone"), "arm-front").key).inside!)![1]); for (const w of ["make the walls thinner", "the walls are too thick", "make the walls 0.8 mm thick"]) { const r = await hears("drone", "arm-front", w); expect(r.prints["arm-front"]?.[0], w).toBeLessThan(was); expect(r.plan!.tune, w).toEqual(r.p.tune); expect(r.plan!.log.at(-1)!.pick, w).toMatch(/^Thinner walls/); }
    for (const w of ["make this solid red", "make it solid black"]) { const r = await hears("insulated-bottle", "cap", w); expect(r.prints, w).toEqual({}); expect(r.parts, w).toEqual(["cap"]); } expect((await hears("insulated-bottle", "cap", "print it solid")).prints.cap[1]).toBe(1);
  }, 60000);
  it("what they don't want isn't done", async () => {
    for (const w of ["don't make it stronger", "it does not need to be stronger", "keep it from getting longer", "don't make it any heavier", "not black", "leave it as it is"]) { const r = await hears("insulated-bottle", "cap", w); expect(r.plan, w).toBeNull(); expect(r.no, w).toMatch(/^The cap stays as it is\./); }
    const both = await hears("insulated-bottle", "cap", "make it stronger but not heavier"); expect(both.plan).toBeNull(); expect(both.no).toMatch(/^You said "not heavier", and this would make the cap heavier/); const shut = await hears("tote-bag", "pocket", "make it deeper but don't change the bag"); expect(shut.plan).toBeNull(); expect(shut.no).toMatch(/this would change more than that: the bag body went from/);
    const red = await hears("insulated-bottle", "cap", "make it red, and don't make it any heavier"); expect(red.parts).toEqual(["cap"]); expect(red.prints).toEqual({}); expect(red.plan!.log.map((x) => x.what)).not.toContain("Left off");
    /* But these ask for something. */ expect((await hears("insulated-bottle", "shell", "it isn't tall enough")).size(2)).toBeGreaterThan(290); for (const w of ["it's not strong enough", "make sure it won't break"]) expect((await hears("insulated-bottle", "cap", w)).prints, w).toHaveProperty("cap");
  }, 60000);
});
describe("a limit or a reason beside what they want", () => {
  const less = async (id: string, type: string, w: string) => { const r = await hears(id, type, w), y = factsOf(on(), ready(id), made(id), at(made(id), type).key).inside!, [walls, fill] = Object.values(r.prints)[0] ?? []; expect(r.no, w).toBe(""); expect(Object.keys(r.prints), w).toEqual([type]); expect(walls, `${w}: ${y}`).toBeLessThanOrEqual(Number(/^(\d+) walls/.exec(y)![1])); return { ...r, walls, fill, log: r.plan!.log.slice(r.p.log.length) }; };
  it("lighter without it breaking is lighter, and not stronger", async () => {
    for (const w of ["make it lighter without it breaking", "make it lighter without breaking", "make it cheaper without it snapping", "lighter but still strong enough", "lighter, but it still has to hold"]) expect((await less("drone", "arm-front", w)).log[0].pick, w).toMatch(/^Lighter/);
    /* An arm's strength is tested, and a cap's isn't, so that's said. */ expect((await less("drone", "arm-front", "make it lighter without it breaking")).log.map((x) => x.what)).not.toContain("Not checked"); expect((await less("insulated-bottle", "cap", "make it lighter without it breaking")).log.find((x) => x.what === "Not checked")).toMatchObject({ who: "bench", pick: "\"without it breaking\"" });
    /* Said by itself, it's what they want. */ expect((await hears("insulated-bottle", "cap", "it mustn't break")).plan!.log.at(-1)!.pick).toMatch(/^Stronger/);
  }, 60000);
  it("the others keep their colour, and that stops nothing", async () => {
    for (const [id, type, w] of [["tote-bag", "pocket", "make it red but don't change the colour of the handles"], ["tote-bag", "pocket", "make the pocket red but leave the bag the same colour"], ["tote-bag", "pocket", "make it red but don't change any other colours"], ["drone", "arm-front", "make it red but keep the back arms the same colour"], ["insulated-bottle", "cap", "make it red but don't change the colour of the bottle"]]) { const r = await hears(id, type, w); expect(r.no, w).toBe(""); expect(r.parts, w).toEqual([type]); expect(r.plan!.log.slice(r.p.log.length).map((x) => x.what), w).toEqual(["Colours"]); }
    /* Its own is another matter. */ expect((await hears("tote-bag", "pocket", "make it red but don't change its colour")).no).toMatch(/would change its colour/);
  }, 60000);
  it("why it's to come off doesn't keep it on", async () => {
    for (const [id, type, w] of [["tote-bag", "pocket", "leave the pocket out"], ["tote-bag", "pocket", "leave the pocket off"], ["tote-bag", "pocket", "take the pocket off to make it cheaper"], ["tote-bag", "pocket", "take the pocket off but keep the handles"], ["drone", "gps", "take it off to save weight"], ["drone", "gps", "lose the gps to save weight"], ["drone", "gps", "take out the gps unit"], ["box", "felt-lining", "take the lining out"]]) { const r = await hears(id, type, w); expect(r.no, w).toBe(""); expect(r.plan!.log.slice(r.p.log.length).map((x) => x.what), w).toEqual(["Taken off"]); expect(build(t.k, t.e, r.plan!).m.items.some((x) => stem(x.type) === type), w).toBe(false); expect(r.prints, w).toEqual({}); }
    for (const w of ["leave the pocket on", "leave the pocket as it is"]) expect((await hears("tote-bag", "pocket", w)).no, w).toMatch(/^The pocket stays as it is\./);
  }, 60000);
  it("what's only said isn't something to do", async () => { for (const w of ["it looks boring, make it red", "I can't see it, make it red", "make it red, the rest is fine"]) { const r = await hears("insulated-bottle", "cap", w); expect(r.parts, w).toEqual(["cap"]); expect(r.asked, w).toEqual([]); expect(r.plan!.log.slice(r.p.log.length).map((x) => x.what), w).toEqual(["Colours"]); } });
  it("what can't be done beside it is said", async () => { const r = await hears("insulated-bottle", "cap", "make it red and make it sing"); expect(r.parts).toEqual(["cap"]); expect(r.plan!.log.find((x) => x.what === "Left off")!.because).toMatch(/"make it sing" as well, and nothing about the cap does that/); });
});
describe("which part they mean", () => {
  it("is found past an ordinary word before its name", async () => { for (const [id, type, w] of [["table", "leg", "make the table legs red"], ["table", "top", "make the table top red"], ["tote-bag", "handle", "make the bag handles red"], ["insulated-bottle", "shell", "make the bottle shell red"], ["table", "leg", "make the table's legs red"]]) { const r = await hears(id, type, w); expect(r.no, w).toBe(""); expect(r.parts, w).toEqual([type]); } expect(Object.keys((await hears("drone", "arm-front", "make the propeller arms stronger")).prints)).toEqual(["arm-front"]); expect(now((await hears("insulated-bottle", "shell", "make the bottle walls thicker")).plan!, "wall")).toBeGreaterThan(Number(now(ready("insulated-bottle"), "wall"))); /* But half a name isn't enough to go by. */ const cone = await hears("plane", "spinner", "make the nose cone yellow"); expect(cone.plan).toBeNull(); expect(cone.no).toMatch(/^Nothing here is called "nose cone"/); }, 60000);
  it("can be the left one, the right one or both", async () => {
    for (const [id, type, w, to] of [["robot-dog", "side-panel-r", "make the other side panel red", ["side-panel-l"]], ["robot-dog", "side-panel-r", "make the left side panel red", ["side-panel-l"]], ["cabinet", "side-left", "make both sides red", ["side-left", "side-right"]], ["cabinet", "side-right", "make the cabinet sides red", ["side-left", "side-right"]], ["drone", "arm-front", "make both arms red", ["arm-back", "arm-front"]]] as const) { const r = await hears(id, type, w); expect(r.no, w).toBe(""); expect(r.parts.sort(), w).toEqual(to); }
    expect((await hears("robot-dog", "side-panel-l", "make the left side panel red")).plan!.log.at(-1)!.pick).toBe("Left side panel red"); expect((await hears("table", "leg", "make the left leg red")).no).toMatch(/made the same/);
  }, 60000);
  it("can be the long one or the short one", async () => {
    for (const [type, w, to] of [["rail-long", "make the short rail red", "rail-short"], ["rail-short", "paint the long rails black", "rail-long"], ["rail-long", "make the long rail red", "rail-long"]]) { const r = await hears("table", type, w); expect(r.parts, w).toEqual([to]); }
    const r = await hears("table", "rail-long", "make the short rails 500 mm long"), b = build(t.k, t.e, r.plan!); expect(Math.abs(at(b, "rail-short").long - 500)).toBeLessThan(5);
  }, 60000);
});
describe("a size said another way", () => {
  it("is the one a bought part comes in", async () => {
    for (const w of ["make it 9 inch", "9 inch propellers", "make the propellers 9 inch", "propeller size 9 inch", "make the propeller size 9 inch", "make the propeller size bigger", "I'd like 9 inch ones", "9 inch props to carry more"]) { const r = await hears("drone", "prop", w); expect(r.no, w).toBe(""); expect(now(r.plan!, "prop"), w).toBe("9"); expect(r.asked, w).toEqual([]); }
    expect((await hears("drone", "prop", "make them 7 inch")).no).toMatch(/^Propeller size can only be 6 inch or 9 inch here, and it's 6 inch now\./);
  }, 60000);
  it("from one to another is the second, and a colon or a comma changes nothing", async () => {
    for (const [w, mm] of [["change the height from 280 to 250 mm", 250], ["go from 280 mm tall to 300 mm", 300], ["make it taller: 300 mm", 300], ["make it taller, about 300 mm", 300], ["make it taller but no more than 300 mm", 300], ["make it 10 mm taller", 290], ["it's too tall, make it 25 cm", 250]] as const) { const r = await hears("insulated-bottle", "shell", w); expect(r.no, w).toBe(""); expect(Math.abs(r.size(2) - mm), w).toBeLessThan(3); }
  }, 60000);
  it("is found even where the setting for it does nothing for a while", async () => {
    const r = await hears("planter", "end", "make the ends 50 cm long"); expect(Math.abs(at(build(t.k, t.e, r.plan!), "end").long - 500)).toBeLessThan(10);
    /* And when it can't get that far, it says how far it can. */ expect((await hears("planter", "side", "raise the sides to 400 mm")).no).toMatch(/^The long side can't be 400 mm high here\. Say just "taller" and it would be 1\d\d mm\./);
  }, 60000);
});
describe("words that were heard the wrong way round", () => {
  it("a number in the reason is the number they get", async () => { for (const [w, v] of [["make it bigger to hold 1 litre", 1000], ["make it taller so it holds a litre", 1000], ["make it bigger to hold 900 ml", 900]] as const) expect(now((await hears("insulated-bottle", "shell", w)).plan!, "holds"), w).toBe(v); }, 30000);
  it("how wide a wheel is isn't how far across it is", async () => { const r = await hears("four wheels", "wheel", "make the wheels 50 mm wide"), was = at(made("four wheels"), "wheel"), all = (b: Made, i: number) => [0, 1, 2].map((x) => b.bulk[i].hi[x] - b.bulk[i].lo[x]).sort((x, y) => x - y), old = all(made("four wheels"), was.i), is = [0, 1, 2].map(r.size).sort((x, y) => x - y); expect(old[0]).toBeLessThan(45); expect(is[0]).toBeCloseTo(50, 0); /* On this one a wider wheel is a bigger one. It mustn't come out smaller. */ expect(is[2]).toBeGreaterThanOrEqual(old[2]); }, 30000);
  it("deep is how deep it is, and not how tall", async () => {
    const whole = (b: Made) => b.hi.map((v, i) => v - b.lo[i]), was = whole(made("cabinet")); for (const [part, w] of [["side", "make the sides 40 cm deep"], ["shelf", "make the shelves 40 cm deep"]]) { const is = whole(build(t.k, t.e, (await hears("cabinet", part, w)).plan!)); expect(is[2], w).toBeCloseTo(was[2], 0); expect(Math.min(is[0], is[1]), w).toBeGreaterThan(385); expect(Math.min(is[0], is[1]), w).toBeLessThan(425); }
  }, 30000);
  it("what the rest needs can't come off, and that's the reason they get", async () => { const r = await hears("drone", "hood", "take the hood off"); expect(r.plan).toBeNull(); expect(r.no).toMatch(/can't come off/); expect(r.no).not.toMatch(/set to stay/); }, 30000);
  it("the colour it is now isn't the one they want", async () => { const r = await hears("insulated-bottle", "cap", "the cap is grey, I want it blue"), blue = await hears("insulated-bottle", "cap", "make the cap blue"); expect(r.plan!.look.parts).toEqual(blue.plan!.look.parts); }, 30000);
  it("where to put it isn't which one it is", async () => { const r = await hears("tote-bag", "pocket", "put the pocket on the inside"); expect(r.plan).toBeNull(); expect(r.no).not.toMatch(/There's no pocket/); }, 30000);
});
describe("words about something else", () => {
  it("still go there", async () => {
    const p = ready("drone"), b = made("drone"), key = at(b, "arm-front").key, r = await say(p, "make the hood red", key), red = build(t.k, t.e, r.plan!); expect(at(red, "hood").x.bits[0].c).toBe("#d8322a"); expect(at(red, "arm-front").x.bits[0].c).toBe(b.m.items[at(b, "arm-front").i].bits[0].c);
    const fly = await say(p, "I want it to fly for 30 minutes", key); expect(now(fly.plan!, "minutes")).toBe(30); expect(fly.plan!.prints).toBeUndefined();
    const all = await say(ready("insulated-bottle"), "make the whole thing smaller", at(made("insulated-bottle"), "cap").key); expect(Number(now(all.plan!, "holds"))).toBeLessThan(750);
  }, 60000);
  it("but a part it's only measured against isn't what changes", async () => { const p = ready("insulated-bottle"), b = made("insulated-bottle"), r = await say(p, "make it black, like the shell", at(b, "cap").key); expect(Object.keys(r.plan!.look.parts!)).toEqual(["cap"]); });
  it("with nothing picked it's as it always was", async () => { const r = await say(ready("insulated-bottle"), "make it bigger", undefined); expect(Number(now(r.plan!, "holds"))).toBeGreaterThan(750); });
});
describe("what's been set to stay put", () => {
  it("stays, and the answer says which setting that is", async () => {
    const dog = keptAs(ready("robot-dog"), ["legs.tall"], true), key = at(made("robot-dog"), "limb").key, r = await say(dog, "make it longer", key); expect(r.plan).toBeNull(); expect(r.no).toMatch(/^That would change hip height, and it's been set to stay as it is\./);
    const fly = keptAs(ready("drone"), ["prop", "frame", "minutes"], true), arm = at(made("drone"), "arm-front").key, up = await say(fly, "stronger", arm); for (const k of ["prop", "frame", "minutes", "eye"]) expect(now(up.plan!, k), k).toBe(now(fly, k)); expect((await say(fly, "a bigger one", at(made("drone"), "prop").key)).plan).toBeNull();
  }, 60000);
  it("is the very same design, and lets go again", () => { for (const id of ["robot-dog", "drone", "insulated-bottle", "tote-bag"]) { const p = ready(id), b = made(id), keys = knobs(p).map((k) => k.key), held = keptAs(p, keys, true), c = build(t.k, t.e, held); expect(c.kg, id).toBeCloseTo(b.kg, 6); expect(c.m.items.map((x) => x.name), id).toEqual(b.m.items.map((x) => x.name)); expect(knobs(held).every((k) => k.locked), id).toBe(true); expect(keptAs(held, ["wall", "holds"], false).locked).not.toContain("holds"); } }, 60000);
});
describe("what its card offers", () => {
  const each = async (id: string, types: string[]) => { for (const type of types) { const p = ready(id), b = made(id), x = at(b, type), { part: f } = (await answerJob({ ...on(), mind: { name: "none", ask: async () => ({}) } } as never, { do: "part", plan: p, key: x.key }, () => {}, () => {})) as { part: PartFacts }; expect(f.can.length, type).toBeLessThanOrEqual(5); for (const c of f.can) { if (c.page) continue; if (c.set) { const k = knobs(p).find((y) => y.key === c.set!.key)! as Knob; expect(k.locked, c.name).toBe(false); expect("pick" in k && String(c.set.to) in k.pick, c.name).toBe(true); continue; } const r = await say(p, c.words!, x.key); expect(r.plan, `${short(x.x.name)}: ${c.name}. ${r.no}`).not.toBeNull(); expect(r.asked).toEqual([]); } } };
  it("can all be done: a drone", () => each("drone", ["arm-front", "lipo", "gps", "hood"]), 100000);
  it("can all be done: a bottle and a bag", async () => { await each("insulated-bottle", ["shell", "cap", "inner"]); await each("tote-bag", ["pocket", "body", "handle"]); }, 60000);
  it("is nothing at all for what's only bought", () => { const f = factsOf(on(), ready("robot-dog"), made("robot-dog"), at(made("robot-dog"), "fuse").key); expect(f).toEqual({ keys: [], main: [], can: [] }); });
});
describe("a piece of a design made from scratch", () => {
  const DRAWN = `place("floor");
width = 400;  // how wide it is
board = 18;   // how thick the seat is
leg = 40;     // how thick the legs are
piece("seat", "pine") translate([-width/2, -150, 400]) cube([width, 300, board]);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "pine") translate([x*(width/2 - 40) - leg/2, y*110 - leg/2, 0]) cube([leg, leg, 400]);
`;
  it("changes, and its neighbours don't: one from a list and one that was drawn", () => {
    const list = ready("tote-bag"), from: Plan = { ...list, sort: "thing", way: SCRATCH, tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, made: { name: "Coat stand", ask: "a coat stand", thing: "coat stand", works: "Hooks round a post hold coats.", way: "stand", of: "wood", W: [450, 450, 1700], where: "floor", parts: [{ name: "base" }, { name: "post", on: "base", side: "top" }, { name: "hook", count: 6, on: "post", side: "all four sides" }] } } as unknown as Plan;
    for (const [p, name] of [[from, "hook"], [knownPlan({ name: "Stool", works: "", prog: DRAWN } as never), "seat"]] as const) { const was = piecesOf(p), s = [...was.values()].find((x) => x.name.toLowerCase() === name)!, r = hear(p, "make it thicker", s.id); expect(r, name).not.toBeNull(); const after = piecesOf(r!.plan); expect(Math.min(...after.get(s.id)!.size)).toBeGreaterThan(Math.min(...s.size)); for (const [id, x] of was) if (id !== s.id) expect(after.get(id)!.size, x.name).toEqual(x.size); }
  });
});
