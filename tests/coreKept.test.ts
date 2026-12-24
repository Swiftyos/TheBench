// From a sentence to a finished design and back: what they said is read by code, the design is worked out once, kept, opened again, sent to a friend and changed.
import { beforeAll, describe, expect, it } from "vitest";
import { isWorked, keyOf, lacking, needCore, others, stale, WORKED, type Kept } from "../src/bench/core/kept";
import { doneOf } from "../src/bench/core/family";
import { MEASURES } from "../src/bench/core/measures";
import { WORDS } from "../src/bench/core/measures/words";
import { pack, unpack } from "../src/bench/core/pack";
import { isNo, type Made, type Way } from "../src/bench/core/types";
import { papersOf } from "../src/bench/machine/papers";
import { Sim } from "../src/bench/machine/play";
import { START, TOOL_IDS } from "../src/bench/materials/tools";
import { quick, strong, trial, worst } from "../src/bench/studio/checks";
import type { Pick } from "../src/bench/studio/odds";
import { change } from "../src/bench/studio/change";
import { decodePlan, encodePlan, sameBuild, samePlan, sanitizePlan } from "../src/bench/studio/keep";
import { build, familyOf, known, measures, type Plan } from "../src/bench/studio/plan";
import { design, settleDown, type Bench, type Event } from "../src/bench/studio/studio";
import { front, heardChange, jobIn, jobsFrom, toolsIn, toolWords } from "../src/bench/studio/worked";
import { listed, shopping } from "../src/bench/ui/shop";
import "../src/bench/studio/pay";
import { bars } from "./coreKit";
import { tools } from "./machineKit";

/** The stand-in bars, with what a real way of making things also says: what each is cut from and what it takes. */
const sawn: Way = { ...bars, bid: (a, s, g) => { const l = bars.bid(a, s, g); return isNo(l) ? l : l.map((m): Made => ({ ...m, tools: [{ tool: "handsaw" }], set: [{ by: "strength", share: 0.9, says: "The push on it sets how thick it is." }], pieces: m.pieces.map((p) => ({ ...p, stuff: "pine", blank: { way: "stick", w: 15, t: 15, long: 300, ends: [0, 0], holes: [] } })) })); } };
/** Is there a test for this job yet? They come in one design at a time. */ const there = (id: string) => Object.hasOwn(MEASURES, id);
const HAVE = TOOL_IDS.filter((t) => START.includes(t));
const nobody = { name: "nobody", ask: async () => { throw new Error("Nobody to ask"); } };
/** A model that's this sure of one job, and then this sure that what the Bench would make for it will do. */
const model = (id: string, p: number, fits = 1, rest = 1 - p) => { const m = { name: "", asked: 0, ask: async () => ({}), odds: async (q: Pick): Promise<Record<string, number>> => { m.asked++; if (q.marks.includes("yes")) return { yes: fits, no: 1 - fits }; const at = (x: string) => q.messages[0].content.split("\n").find((l) => l.slice(3).startsWith(x === "none" ? "None of those" : WORDS[x].does!))![0]; return id === "none" ? { [at("none")]: p } : { [at(id)]: p, [at("none")]: rest }; } }; return m; };
const read = (ask: string, main: string) => { const r = jobsFrom(ask, main); if (isNo(r)) throw new Error(r.no); return Object.fromEntries(r.jobs.map((j) => [j.measure, { v: j.least ?? j.most, with: j.with, set: j.set }])); };

describe("what they said", () => {
  it("knows a thing by its name without asking anybody", async () => {
    for (const [ask, id] of [["a trebuchet that throws 5 m", "throws"], ["Make me a desktop catapult please", "throws"], ["I want to build a sound level meter", "tells"], ["a noise meter for the classroom", "tells"], ["can you make a pen plotter for A4", "draws"], ["an XY plotter", "draws"]].filter(([, id]) => there(id))) expect((await jobIn({ mind: nobody }, ask))?.id, ask).toBe(id);
  });
  it("only takes a name for it when that's the thing itself", async () => {
    expect((await jobIn({ mind: nobody }, "a catapult kit"))?.id).toBe("throws"); expect(front("make me a shelf for my trebuchet")).toBe("a shelf"); expect(front("I'd like to make a trebuchet that throws 5 m")).toBe("a trebuchet");
    for (const ask of ["a shelf for my trebuchet", "a throw for the sofa", "a water bottle"]) { const m = model("none", 1); expect(await jobIn({ mind: m }, ask), ask).toBeNull(); /* Forwards and backwards, and no more once that's settled. */ expect(m.asked, ask).toBe(2); }
    /* These only go with one, and their own names say so. */ for (const ask of ["a decibel meter holder for my tripod", "a trebuchet poster", "a pen plotter stand", "a slingshot holder"].filter((x) => !/decibel/.test(x) || there("tells")).filter((x) => !/plotter/.test(x) || there("draws"))) { const m = model("throws", 1); expect(await jobIn({ mind: m }, ask), ask).toBeNull(); expect(m.asked, ask).toBe(0); }
    /* These throw too, but nothing here makes one yet, and nobody has to be asked about that. */ for (const ask of ["a slingshot", "a rubber band gun", "a marshmallow cannon for the kids", "a water rocket launcher", "a boomerang that comes back", "an atlatl"]) { const m = model("throws", 1); expect(await jobIn({ mind: m }, ask), ask).toBeNull(); expect(m.asked, ask).toBe(0); }
  });
  it("goes with what the model says when it's sure both ways round, and what would be made is what they want", async () => {
    const ask = "something that flings sweets at my brother"; expect((await jobIn({ mind: model("throws", 0.9) }, ask))?.id).toBe("throws"); expect(await jobIn({ mind: model("throws", 0.4) }, ask)).toBeNull(); /* Each more likely than not, but not both together. */ expect(await jobIn({ mind: model("throws", 0.7, 0.6) }, ask)).toBeNull(); expect(await jobIn({ mind: model("throws", 0.9, 0.2) }, ask)).toBeNull();
    /* One that starts to chat hasn't answered, however the few odds that are left are shared out. */ expect(await jobIn({ mind: model("throws", 0.04, 1, 0.001) }, ask)).toBeNull();
    /* One that can't be reached hasn't either. */ expect(await jobIn({ mind: nobody }, ask)).toBeNull();
  });
  it("reads how far, and what it throws", () => {
    expect(read("a trebuchet that throws 5 m", "throws")).toMatchObject({ throws: { v: 5, set: "said" }, waits: { v: 5, set: "rule" } }); expect(read("a trebuchet", "throws").throws).toMatchObject({ v: 5, set: "usual", with: { d: 42, g: 4.5, what: "foam" } });
    expect(read("a trebuchet 40 cm tall that throws a ping pong ball 6 metres", "throws").throws).toMatchObject({ v: 6, with: { d: 40, g: 2.7, what: "pingpong" } }); /* These are made of foam, and are no golf balls. */ expect(read("a catapult for foam golf balls", "throws").throws.with).toMatchObject({ d: 42, g: 4.5, what: "foam" }); expect(read("a catapult for golf balls", "throws").throws.with).toMatchObject({ d: 42.7, g: 45.9, what: "golf" }); /* Twice as far across is eight times as heavy. */ expect(read("a catapult for 60 mm foam balls", "throws").throws.with).toMatchObject({ d: 60, g: 13.1, what: "foam" }); expect(read("a catapult that can fling a 60 mm ball that weighs 30 g about 3 metres", "throws").throws).toMatchObject({ v: 3, with: { d: 60, g: 30 } });
    /* Twenty feet. */ expect(read("a trebuchet that launches foam balls 20 feet", "throws").throws.v).toBeCloseTo(6.096, 3); /* How tall it is isn't how far it throws. */ expect(read("a trebuchet 1 m tall", "throws").throws.v).toBe(5);
  });
  it.runIf(there("tells") && there("lasts"))("reads how loud, how close and how long", () => {
    expect(read("a sound level meter", "tells")).toMatchObject({ tells: { v: 3, set: "usual" }, lasts: { v: 5 }, charges: { v: 3 } }); expect(read("a noise meter that plugs into the wall", "tells").lasts).toBeUndefined();
    expect(read("a sound meter from 40 to 100 dB, within 2 dB, that runs 8 hours on a charge", "tells")).toMatchObject({ tells: { v: 2, with: { lo: 40, hi: 100 } }, lasts: { v: 8, set: "said" } });
  });
  it.runIf(there("draws"))("reads the paper, and how fine", () => { expect(read("a pen plotter for A3 that's accurate to within 0.3 mm", "draws").draws).toMatchObject({ v: 0.3, with: { wide: 420, high: 297 } }); expect(read("a plotter", "draws").draws).toMatchObject({ v: 0.5, with: { wide: 297, high: 210 } }); });
  it("hears which tools they have and haven't", () => {
    const on = (t: string) => Object.fromEntries(toolsIn(t).map((x) => [x.id, x.on])); expect(on("I've bought a laser cutter")).toEqual({ diodelaser: true }); expect(on("I don't have a 3D printer")).toEqual({ printer: false }); expect(on("no printer, but I have a jigsaw and a drill press")).toEqual({ printer: false, jigsaw: true, drillpress: true }); expect(on("make it without a drill")).toEqual({ drill: false });
    expect(toolWords(START)).toBe("hand tools, a cordless drill and an open 3D printer"); expect(toolWords([])).toBe("nothing but your hands");
  });
});

describe("a design that was worked out", () => {
  let b: Bench, plan: Plan & { core: Kept }, seen: Event[] = [];
  const all = async (g: AsyncGenerator<Event, Plan | null>) => { const l: Event[] = []; for (;;) { const r = await g.next(); if (r.done) return { l, plan: r.value }; l.push(r.value); } };
  beforeAll(async () => { const { k, e } = await tools(); await needCore(); b = { kernel: k, e, mind: nobody, ways: [sawn], tools: [...START] }; const r = await all(design(b, "a trebuchet that throws 5 m")); seen = r.l; if (!r.plan || !isWorked(r.plan)) throw new Error(JSON.stringify(r.l.at(-1)).slice(0, 400)); plan = r.plan; }, 240000);

  it("ends in a plan with everything that was worked out in it", () => {
    expect(plan).toMatchObject({ sort: "thing", way: WORKED, name: "Trebuchet" }); expect(known(plan)).toBe(true); expect(stale(plan.core)).toBe(false); const last = seen.at(-1)!; expect(last.kind).toBe("done"); if (last.kind !== "done") return; expect(last.checks.filter((c) => c.state === "stop"), JSON.stringify(last.checks.filter((c) => c.state === "stop").map((c) => c.says))).toEqual([]); expect(last.state).not.toBe("stop");
    /* It showed the design as it went, and said what each decision was. */ expect(seen.filter((x) => x.kind === "draft").length).toBeGreaterThan(1); expect(plan.log.map((x) => x.what)).toEqual(expect.arrayContaining(["What it is", "Its job", "Made with", "Tried out"])); expect(plan.log.find((x) => x.what === "Its job")).toMatchObject({ who: "you", because: 'You said "5 m"' });
  });
  it("builds a machine that says how it's made and how it did", () => {
    const m = build(b.kernel, b.e, plan), ms = Object.fromEntries(measures(m).map((x) => [x.id, x.value])); expect(m.m.steps.length).toBeGreaterThan(5); expect(m.m.steps.every((s) => (s.items ?? []).every((i) => m.m.items.some((x) => x.key === i)))).toBe(true); expect(ms.throws).toBeGreaterThanOrEqual(5); expect(ms.price).toBeGreaterThan(5); expect(ms.price).toBeLessThan(80); expect(m.m.proof).toMatchObject({ ready: true, works: true }); expect(m.m.proof!.runs).toBeGreaterThan(20);
    expect(m.m.notes.filter((n) => n.level === "stop")).toEqual([]); expect(Object.keys(m.m.stock ?? {}).length).toBeGreaterThan(0); expect(Object.keys(m.m.use?.does ?? {}).length).toBeGreaterThan(0); expect(m.m.tools?.some((t) => /^Spanners/.test(t))).toBe(true);
    const t = trial(b.e, m); expect(t.check.state).toBe("ok"); expect(t.check.says).toMatch(/Throws a foam ball \(42 mm, 4\.5 g\).*It did [\d.]+ m.*at worst/); expect(worst([...quick(plan, m), ...strong(b.e, m)])).not.toBe("stop");
  });
  it("says what to buy to use it, what's dangerous about it, and how hard it hits", () => {
    const { m } = build(b.kernel, b.e, plan), m1 = build(b.kernel, b.e, plan), care = m.notes.filter((n) => n.care).map((n) => `${n.title} ${n.detail}`).join(" "), hits = m.finds!(m1, b.e).find((f) => f.id === "hits")!;
    /* The ball is no part of the machine, but nobody can use it without one. */ expect(m.extras).toEqual([expect.objectContaining({ name: "Foam practice golf balls, 42 mm, a few", qty: 1, price: 5 })]); expect(m.items.find((i) => /^Foam ball/.test(i.name))?.own).toBe(true);
    expect(care).toMatch(/Never point it at people/); expect(care).toMatch(/nail on its end/); expect(m.steps[0].title).toBe("Weigh the ball"); expect(m.steps[0].text).toMatch(/worked out for 4\.5 g.*from 3\.5 to 6 g/);
    /* Worked out apart from the simulator, step by step through air with a drag of 0.47: let go 0.6 m up at 36°, 9 m/s lands 5.9 m away and 10 m/s 6.7 m. That's how far this one throws with everything a bit out. */ const fast = Number(hits.says.match(/([\d.]+) m\/s/)![1]); expect(hits.ok).toBe(true); expect(fast).toBeGreaterThan(8.5); expect(fast).toBeLessThan(10.5); expect(hits.value).toBeLessThan(1000);
  });
  it("asks a shop for whole lengths, and says what to cut from each", () => {
    const made = build(b.kernel, b.e, plan), papers = papersOf(made, { kernel: b.kernel, engine: b.e }), { registers: t } = papers.docs(), guide = papers.guide().md, parts = t["parts.csv"], l = shopping(parts, t["materials.csv"] ?? []), rod = l.buy.filter((x) => /threaded rod/.test(x.what)), cord = l.buy.filter((x) => /cord/.test(x.what));
    /* Nobody sells 145 mm of rod: the axle and the weight's rod come from one metre, and it's a metre that gets paid for. */ expect(rod).toHaveLength(1); expect(rod[0]).toMatchObject({ n: "1", what: "M8 threaded rod, 1 m" }); expect(rod[0].price).toBeCloseTo(3.7, 1); expect(rod[0].notes[1]).toMatch(/^Cut the axle \(\d+ mm\) and the rod through the weight \(\d+ mm\) from it$/);
    /* Cord comes off a reel, by the metre: both halves of the sling and the string. */ expect(cord).toHaveLength(1); expect(cord[0].n).toBe("3 m"); expect(cord[0].notes[1]).toMatch(/\(4\d\d mm\).*\(4\d\d mm\).*\(2000 mm\)/); expect(listed(l)).toContain("3 m of 2 mm braided polyester cord");
    /* The guide has the same lines, and every price still adds up to the one on the card. */ expect(guide.match(/\| M8 threaded rod, 1 m \| 1 \| \$3\.70 \|/g)).toHaveLength(1); expect(guide).toMatch(/\| 2 mm braided polyester cord \| 3 m \|/); const card = measures(made).find((x) => x.id === "price")!.value; expect(Math.abs(l.sum - card)).toBeLessThan(0.006 * parts.length + 0.01);
  });
  it("says how far it threw to whoever tries it on screen, and it's what the proof found", () => {
    const m = build(b.kernel, b.e, plan), s = new Sim(b.e, m), hud = () => Object.fromEntries(s.brain.hud?.() ?? []), saw = new Set<string>(); try {
      s.go(0.5); expect(hud()).toEqual({}); s.run([{ do: "let-go" }]); for (let i = 0; i < 100; i++) { s.go(0.05); for (const [k, v] of Object.entries(hud())) saw.add(`${k} ${v}`); }
      const far = m.m.facts.find((f) => f.id === "throws")!.value; expect([...saw]).toEqual(["Ball in the air", `Landed ${far.toFixed(1)} m away`]);
    } finally { s.free(); }
  });
  it("is the same after it's been kept", () => { const back = sanitizePlan(JSON.parse(JSON.stringify(plan)))!; expect(samePlan(back, plan)).toBe(true); expect(sameBuild(back, plan)).toBe(true); expect(isWorked(back) && stale(back.core)).toBe(false); expect(back.core!.shop.tools).toEqual(HAVE); const d = doneOf(plan.core)!; expect(unpack(pack(d))).toEqual(d); expect(plan.core.out!.length).toBeLessThan(400000); });
  it("can't be made to look proved by whoever sends it", () => {
    const file = sanitizePlan(JSON.parse(JSON.stringify(plan)), { theirs: true })!; expect(file.core!.out).toBeUndefined(); expect(stale(file.core!)).toBe(true); const link = encodePlan(plan), got = decodePlan(link)!; expect(link.length).toBeLessThan(4000); expect(got.core!.out).toBeUndefined(); expect(keyOf(got.core!)).toBe(keyOf(plan.core));
    /* Not worked out here yet, so it says so and nothing about it is ready. */ const m = build(b.kernel, b.e, got); expect(m.m.proof).toMatchObject({ ready: false, works: false }); expect(m.m.notes[0]).toMatchObject({ level: "stop", title: "Not worked out yet" }); expect(trial(b.e, m).check.state).toBe("stop"); expect(worst(quick(got, m))).toBe("stop");
  });
  it("counts for nothing once the job, the tools or the places have changed", () => {
    const with_ = (c: Partial<Kept>): Kept => ({ ...plan.core, ...c }), further = with_({ jobs: plan.core.jobs.map((j) => (j.measure === "throws" ? { ...j, least: 9 } : j)) }); expect(stale(further)).toBe(true); expect(stale(with_({ shop: { ...plan.core.shop, tools: ["rule"] } }))).toBe(true);
    const d = doneOf(plan.core)!, moved = { ...d, uses: d.uses.map((u) => (u.as === "throw" ? { ...u, sizes: { ...u.sizes, H: Number(u.sizes.H) + 1 } } : u)) }; expect(stale(with_({ out: pack(moved) }))).toBe(true); expect(stale(with_({ out: "nonsense" }))).toBe(true); expect(familyOf({ ...plan, core: with_({ out: "nonsense" }) })).toBeTruthy();
  });
  it("drops whatever isn't right in a file", () => { const raw = JSON.parse(JSON.stringify(plan)); raw.core.jobs.push({ measure: "../x", least: 3 }, { measure: "waits" }, null); raw.core.shop.tools.push("deathray"); raw.core.picks = { a: { b: 1 }, off: "button", "<b>": "x" }; const got = sanitizePlan(raw)!; expect(got.core!.jobs.map((j) => j.measure)).toEqual(["throws", "waits"]); expect(got.core!.shop.tools).toEqual(HAVE); expect(got.core!.picks).toEqual({ off: "button" }); raw.core.jobs = []; expect(sanitizePlan(raw)?.core).toBeUndefined(); });
  it("works a friend's link out to the very same thing", async () => { const got = decodePlan(encodePlan(plan))!, r = await all(settleDown(b, got)); expect(r.l.at(-1)!.kind).toBe("done"); const [x, y] = [doneOf(plan.core)!, doneOf(r.plan!.core!)!]; expect(y.uses).toEqual(x.uses); expect(Object.values(y.made).map((m) => m.says)).toEqual(Object.values(x.made).map((m) => m.says)); expect(y.proof!.went).toEqual(x.proof!.went); }, 240000);
  it("gets made again for other tools, and is left alone for the same ones", async () => {
    const made = (p: Plan | null) => p!.log.filter((x) => x.what === "Made with"), same = await all(settleDown({ ...b, tools: [...HAVE] }, plan)); expect(same.l.map((x) => x.kind)).toEqual(["done"]); expect(same.plan).toBe(plan);
    const fewer = HAVE.filter((t) => t !== "hammer"), r = await all(settleDown({ ...b, tools: fewer }, plan)); expect(r.l.at(-1)!.kind).toBe("done"); expect(r.plan!.core!.shop.tools).toEqual(fewer); expect(stale(r.plan!.core!)).toBe(false); expect(doneOf(r.plan!.core!)!.proof!.ready).toBe(true);
    /* It's the same decision, made again, so it's in there once. */ expect(made(plan)).toHaveLength(1); expect(made(r.plan)).toHaveLength(1); expect(made(r.plan)[0]).toMatchObject({ who: "you", because: expect.stringMatching(/ticked under Materials/) });
  }, 120000);
  it("stays as it was when their tools can't make it", async () => { const r = await all(settleDown({ ...b, ways: [], tools: ["rule", "scissors", "hacksaw", "files", "spanners", "pliers"] }, plan)), end = r.l.at(-1)!; expect(end.kind).toBe("refused"); expect(end.kind === "refused" && end.says).toMatch(/^The tools you've ticked can't make the /); expect(r.plan).toBe(plan); }, 60000);
  it("asks for the tools that the small jobs take too, not only for those that make its parts", async () => {
    const bare = await all(settleDown({ ...b, tools: ["rule", "drill", "handsaw"] }, plan)), end = bare.l.at(-1)!; expect(end.kind === "refused" && end.says).toMatch(/^You'd have to saw the M8 threaded rod, .* and nothing you've ticked can do that\. (?:A |Spanners|Pliers).*hacksaw.* would do it, about \$\d+\.$/);
    /* What it takes is on its list, with the sizes. */ expect(doneOf(plan.core)!.tools).toEqual(expect.arrayContaining(["Hacksaw", "Set of files", "Fabric shears", "Pliers", "Tape measure", "Panel saw", "Spanners: 13 mm"]));
  });
  it("knows which of its tools they haven't got", () => {
    const m = build(b.kernel, b.e, plan).m, all_ = lacking(m.tools, []); expect(all_).toContain("handsaw"); expect(all_).toContain("spanners"); expect(lacking(m.tools, HAVE)).toEqual([]); expect(lacking(m.tools, HAVE.filter((t) => t !== "handsaw"))).toEqual(["handsaw"]); expect(lacking(undefined, [])).toEqual([]);
    expect(others(plan.core, [...HAVE].reverse())).toBe(false); expect(others(plan.core, [...HAVE, "diodelaser"])).toBe(true); expect(others(plan.core, HAVE.slice(1))).toBe(true);
  });
  it("takes another colour without working anything out again", async () => { const r = await all(change(b, plan, "make it blue")); expect(r.plan!.core!.out).toBe(plan.core.out); expect(r.plan!.look.color).not.toBe(plan.look.color); expect(r.l.at(-1)!.kind).toBe("done"); }, 60000);
  it("hears what's to be different", () => {
    const got = (t: string) => { const r = heardChange(plan.core, t); return isNo(r) ? r.no : { far: r.core.jobs[0].least, tools: r.core.shop.tools.length - START.length, out: r.core.out, with: r.core.jobs[0].with }; };
    expect(got("make it throw 8 m")).toMatchObject({ far: 8, tools: 0, out: undefined }); expect(got("7 metres")).toMatchObject({ far: 7 }); expect(got("make it throw a bit further")).toMatchObject({ far: 6 }); expect(got("make it throw twice as far, further")).toMatchObject({ far: 10 }); expect(got("I've bought a laser cutter")).toMatchObject({ far: 5, tools: 1 }); expect(got("I don't have a printer")).toMatchObject({ tools: -1 }); expect(got("use ping pong balls")).toMatchObject({ far: 5, with: { d: 40, g: 2.7 } });
    expect(got("add a cup holder")).toMatch(/can't change that/); expect(got("I have a drill")).toMatch(/already/);
  });
});
