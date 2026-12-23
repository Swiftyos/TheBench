// Known things, and a drawing made into somebody's own: what's near, what their words change, and what's left for the model. The four worked drawings are the library here. No model is reached.
import { describe, expect, it } from "vitest";
import type { Fault } from "../src/bench/draw/build";
import { grownBy, overFor } from "../src/bench/studio/anything";
import { DRAWN, askDrawing, canDraw, drawers, drawIt, knows, programIn, writerFrom, type Drew, type Hands, type Step, type Turn, type Writer } from "../src/bench/studio/drawn";
import { drawnAt, driven, inside, mainly, nearest, pickNear, readFor, readMore, same, sizeFor, sizesOf, startFrom, type KnownThing, type Theirs } from "../src/bench/studio/known";
import type { Asked, Pick } from "../src/bench/studio/odds";

const thing = (i: number, name: string, also: string[], works: string): KnownThing => ({ id: name.replace(/ /g, "-"), name, also, works, kind: "", prog: DRAWN[i][1] });
const T = thing(0, "bedside table", ["nightstand", "night table"], "It stands by the bed and holds a lamp and a glass of water."), F = thing(1, "desk fan", ["table fan", "fan"], "A motor turns blades to blow air."), D = thing(2, "pull-along duck", ["duck on wheels", "toy duck"], "A child pulls it along by a string."), C = thing(3, "baseball cap", ["cap", "peaked cap"], "It keeps the sun out of your eyes."), LIB = [T, F, D, C];
/** What people might say about each, and everything that should be different then. Written before the code was run. */
/** `W` is how deep, how wide and how high the whole thing should then measure: a top that sticks out past the sides counts too. */
const SAID: [KnownThing, string, Partial<Theirs>, W?: [number, number, number]][] = [
  [T, "a bedside table 50 cm wide", { set: { width: 470 } }, [0, 500, 0]],
  [T, "a bedside table 500 x 400 x 600 mm", { set: { width: 470, depth: 366, height: 600 } }, [400, 500, 600]],
  [T, "a small bedside table", { set: { width: 315, depth: 270, height: 390, board: 15.5, drawer_height: 97.5 } }],
  [T, "a white bedside table", { color: { top: "#faf8f0", side: "#faf8f0", back: "#faf8f0", shelf: "#faf8f0", "drawer front": "#faf8f0", "drawer side": "#faf8f0", "drawer back": "#faf8f0", "drawer bottom": "#faf8f0" } }],
  [T, "an oak bedside table with a brass knob", { of: { top: "hardwood", side: "hardwood", back: "hardwood", shelf: "hardwood", "drawer front": "hardwood", "drawer side": "hardwood", "drawer back": "hardwood", "drawer bottom": "hardwood" } }],
  [T, "a bedside table without a drawer", { out: ["drawer front", "drawer side", "drawer back", "drawer bottom", "knob"] }],
  [T, "a bedside table with two drawers", { more: ["2 drawers"] }],
  [T, "a bedside table 60 cm high with a 20 cm drawer", { set: { height: 600, drawer_height: 200 } }],
  [T, "a bedside table in navy with white drawers", { color: { top: "#22335f", side: "#22335f", back: "#22335f", shelf: "#22335f", "drawer front": "#faf8f0", "drawer side": "#faf8f0", "drawer back": "#faf8f0", "drawer bottom": "#faf8f0" } }],
  [T, "a bedside table out of plywood, 45 cm wide", { set: { width: 420 }, of: { top: "plywood", side: "plywood", back: "plywood", shelf: "plywood", "drawer front": "plywood", "drawer side": "plywood", "drawer back": "plywood", "drawer bottom": "plywood" } }],
  [T, "a taller bedside table", { set: { height: 676 } }],
  [T, "a bedside table for my 5 year old", { set: { width: 273, depth: 234, height: 338, board: 14.5, drawer_height: 84.5 } }],
  [T, "a bedside table with a shelf for books", {}],
  [T, "a bedside table with a lamp hook", { more: ["lamp hook"] }],
  [T, "a cardboard bedside table", { of: { top: "cardboard", side: "cardboard", back: "cardboard", shelf: "cardboard", "drawer front": "cardboard", "drawer side": "cardboard", "drawer back": "cardboard", "drawer bottom": "cardboard" } }],
  [T, "a bedside table with steel legs", { more: ["steel legs"] }],
  [T, "a bedside table 40 cm deep", { set: { depth: 366 } }, [400, 0, 0]],
  [T, "a narrow bedside table", { set: { width: 294 } }],
  [F, "a desk fan with 3 blades", { set: { blades: 3 } }],
  [F, "a desk fan with four red blades", { set: { blades: 4 }, color: { blade: "#d8322a" } }],
  [F, "a desk fan 40 cm tall", { set: { height: 293 } }, [0, 0, 400]],
  [F, "a giant desk fan", { set: { height: 575, across: 525, base: 400 } }],
  [F, "a black desk fan", { color: { base: "#23221f" } }],
  [F, "a desk fan with wooden blades", { of: { blade: "wood" } }],
  [F, "a brass desk fan", { of: { base: "brass", hub: "brass", blade: "brass" } }],
  [F, "a desk fan with a 30 cm guard", { set: { across: 300 } }],
  [F, "a desk fan with no switch", { out: ["switch"] }],
  [F, "a USB desk fan with a clip", { more: ["clip"] }],
  [F, "a desk fan twice as big", { set: { height: 460, across: 420, base: 320 } }],
  [F, "a fan with six blades, 25 cm across", { set: { blades: 6, across: 250 } }],
  [D, "a pull-along duck with blue wheels", { color: { wheel: "#3f7cff" } }],
  [D, "a pull-along duck 8 cm wide", { set: { wide: 80 } }],
  [D, "a pull-along duck with 60 mm wheels", { set: { wheel_d: 60 } }],
  [D, "a green pull-along duck with a red beak", { color: { body: "#2f9e62", head: "#2f9e62", beak: "#d8322a" } }],
  [D, "a pull-along duck with thicker wheels", { set: { wheel_t: 19.5 } }],
  [D, "a pull-along duck without a string", { out: ["string"] }],
  [D, "a duck on wheels for my toddler", {}],
  [D, "a pull-along duck with a hat", { more: ["hat"] }],
  [D, "a cork pull-along duck", { of: { body: "cork", head: "cork", beak: "cork", eye: "cork", wheel: "cork" } }],
  [D, "a pull-along duck with wheels 7 cm across and 2 cm thick", { set: { wheel_d: 70, wheel_t: 20 } }],
  [C, "a red baseball cap", { color: { crown: "#d8322a", peak: "#d8322a", button: "#d8322a" } }],
  [C, "a baseball cap for my 5-year-old", { set: { head: 164, crown: 95.5, peak: 68.5, cloth: 2.9 } }],
  [C, "a black cap with a red peak", { color: { crown: "#23221f", button: "#23221f", peak: "#d8322a" } }],
  [C, "a leather baseball cap", { of: { crown: "leather", peak: "leather", button: "leather" } }],
  [C, "a baseball cap with a longer peak", { set: { peak: 97.5 } }],
  [C, "a baseball cap with a 9 cm peak", { set: { peak: 90 } }],
  [C, "a cap with ear flaps", { more: ["ear flaps"] }],
  [C, "a felt cap without the button", { of: { crown: "felt", peak: "felt" }, out: ["button"] }],
];
/** What each piece ends up as, so a piece that's already right doesn't have to be said again. */
const ends = (k: KnownThing, o: Partial<Theirs>, f: "of" | "color") => Object.fromEntries(inside(k).bits.filter((b) => !(o.out ?? []).includes(b.name)).map((b) => [b.name, o[f]?.[b.name] ?? b[f]]));

describe("what's in a drawing", () => {
  it("has pieces with a material, a colour and a number, and knows what moves together", () => { const { bits, place } = inside(T), knob = bits.find((b) => b.name === "knob")!, front = bits.find((b) => b.name === "drawer front")!; expect(place).toBe("floor"); expect(bits.find((b) => b.name === "side")).toMatchObject({ of: "wood", color: "#d9b382", n: 2 }); expect(knob.group).toBe(front.group); expect(knob.group).toBeDefined(); expect(bits.find((b) => b.name === "top")!.group).toBeUndefined(); });
  it("has sizes that say what they are", () => { const s = Object.fromEntries(sizesOf(T).map((x) => [x.name, x])); expect(s.width).toMatchObject({ kind: "length", value: 420, whole: true }); expect(s.board.kind).toBe("thick"); expect(s.gap.kind).toBe("gap"); expect(s.drawer_height.on).toEqual(["drawer front"]); expect(sizesOf(F).find((x) => x.name === "blades")!.kind).toBe("count"); expect(sizesOf(C).find((x) => x.name === "long")!.kind).toBe("share"); expect(sizesOf(F).some((x) => x.name === "front_y")).toBe(false); });
  it("tells one that hangs on its sizes from one with figures written into it", () => { expect(driven(T)).toBeGreaterThan(0.9); expect(driven(C)).toBeGreaterThan(0.8); expect(driven(D)).toBeLessThan(0.6); });
  it("says what it's mostly made of", () => { expect(mainly(inside(T).bits).map((b) => b.name)).not.toContain("knob"); expect(mainly(inside(F).bits).map((b) => b.name)).toEqual(["base", "hub", "blade"]); });
  it("isn't upset by one that doesn't run", () => { expect(inside({ ...T, id: "x", prog: "piece(" }).bits).toEqual([]); });
});

describe("their words, read in code", () => {
  for (const [k, ask, want, W] of SAID) it(ask, () => { const got = readFor(ask, { thing: k.name }, k); W?.forEach((v, i) => v && expect(Math.abs((drawnAt(k, got.set).W[i] * (got.by ?? 1)) / v - 1)).toBeLessThan(0.03)); if (want.by) expect(got.by).toBeCloseTo(want.by, 2); expect(got.set).toEqual(want.set ?? {}); expect(ends(k, { ...got, out: want.out }, "of")).toEqual(ends(k, want, "of")); expect(ends(k, { ...got, out: want.out }, "color")).toEqual(ends(k, want, "color")); expect([...(got.out ?? [])].sort()).toEqual([...(want.out ?? [])].sort()); expect(got.more ?? []).toEqual(want.more ?? []); expect(got.loose).toEqual([]); });
  it("makes one with figures written into it bigger as a whole", () => { const r = readFor("a giant duck on wheels", { thing: "duck on wheels" }, D); expect(r.by).toBe(2.5); expect(r.set).toEqual({}); });
  it("doesn't take the colour of something else for its own", () => { expect(readFor("a bedside table for my red room", { thing: "bedside table" }, T).color).toBeUndefined(); });
});

describe("what's near", () => {
  it("finds it by any of its names", () => { expect(nearest(["nightstand"], LIB)[0].k).toBe(T); expect(nearest(["wooden duck on wheels"], LIB)[0].k).toBe(D); expect(nearest(["submarine"], LIB)).toEqual([]); });
  it("knows when it's the very thing", () => { expect(same("night table", T)).toBe(true); expect(same("a small desk fan", F)).toBe(true); expect(same("fan heater", F)).toBe(false); });
  it("asks forwards and backwards, and takes none for an answer", async () => { const seen: Pick[] = []; const by = (word: string): Asked => ({ ask: async () => ({}), odds: async (q) => { seen.push(q); const l = q.messages.at(-1)!.content.split("\n").find((x) => new RegExp(`^[A-F]\\. .*${word}`).test(x))!; return { [l[0]]: 0.9 }; } }); expect((await pickNear("a cooler for my desk", { thing: "desk cooler" }, [T, F], by("desk fan"))).near).toBe(F); expect(seen.length).toBe(2); expect(seen[0].messages.at(-1)!.content).not.toBe(seen[1].messages.at(-1)!.content); expect((await pickNear("a boat", { thing: "boat" }, [T, F], by("none of these"))).near).toBeUndefined(); });
});

/** A model that answers yes to these pieces, picks this one, and names these besides. */
const model = (o: { pick?: string; yes?: string[]; put?: string[]; which?: string }): Asked & { asked: string[] } => { const asked: string[] = []; return { asked, ask: async (q) => { asked.push(q.id); return q.id === "like" ? { like: ["desk fan", "propeller", "heater"] } : { put: o.put ?? [] }; }, odds: async (q) => { asked.push(q.id); const last = q.messages.at(-1)!.content; if (q.id === "has") return (o.yes ?? []).some((n) => new RegExp(`\\b(?:has|have) an? ${n}\\b`).test(last)) ? { yes: 0.95, no: 0.05 } : { yes: 0.02, no: 0.98 }; const l = last.split("\n").find((x) => /^[A-J]\. /.test(x) && x.includes((q.id === "which" ? o.which : o.pick) ?? "none of these")); return l ? { [l[0]]: 0.92 } : {}; } }; };
describe("from what they ask to theirs", () => {
  it("asks nothing when it's a thing we know and they said it all", async () => { const m = model({}), r = await startFrom("a white nightstand 50 cm wide", { thing: "nightstand" }, LIB, m); expect(m.asked).toEqual([]); expect(r.theirs).toMatchObject({ from: "bedside-table", set: { width: 470 }, name: "Nightstand" }); expect(r.theirs!.says).toContain("50 cm wide"); });
  it("starts from what's near, leaves out what theirs hasn't got and says what's missing", async () => { const m = model({ pick: "desk fan", yes: ["base", "stem", "motor", "hub", "blade", "switch"], put: ["carbon filter", "timer logic"] }), r = await startFrom("Solder fume extractor. A fan pulls smoke through a carbon filter.", { thing: "fume extractor", works: "A fan pulls smoke through a carbon filter." }, LIB, m); expect(r.theirs).toMatchObject({ from: "desk-fan", out: ["guard"], more: ["carbon filter"] }); expect(r.fit).toBeGreaterThan(0.4); });
  it("doesn't start from something theirs has little of", async () => { const r = await startFrom("a lamp switch that knows when it's dark", { thing: "lamp switch" }, LIB, model({ pick: "desk fan", yes: ["base"] })); expect(r.theirs).toBeUndefined(); expect(r.fit).toBeLessThan(0.4); });
  it("starts from nothing when nothing's near", async () => { const r = await startFrom("a fan for a doll", { thing: "doll's propeller" }, LIB, model({})); expect(r.theirs).toBeUndefined(); });
  it("only keeps extra pieces their words speak of", () => { expect(readMore({ put: ["carbon filter", "magnetic lock", "fan", "filter"] }, "a fan with a carbon filter", { thing: "extractor" }, F)).toEqual(["carbon filter"]); });
  it("asks which size a stray number is for, among those it could be", async () => { const m = model({ which: "how wide the guard is" }), s = await sizeFor("a fan for a 25 cm hole", F, { raw: "25 cm hole", value: 250, dirs: [] }, m); expect(s!.size.name).toBe("across"); expect((await sizeFor("a fan for 3 rooms", F, { raw: "3 rooms", value: 3, dirs: [], what: "rooms" }, model({})))).toBeNull(); });
});

/** What one run of the drawing loop said, and what it came to. */
const follow = async (run: AsyncGenerator<Step, Drew | null>) => { const steps: Step[] = []; for (;;) { const r = await run.next(); if (r.done) return { d: r.value, says: steps.flatMap((x) => ("says" in x ? [x.says] : [])), did: steps.flatMap((x) => ("did" in x ? [x.did] : [])), shown: steps.filter((x) => "prog" in x).length }; steps.push(r.value); } };
describe("a bigger model draws it", () => {
  const ok = 'place("desk");\nw = 30; // how wide it is\npiece("post", "wood") cube(w);\npiece("finial", "wood") translate([0, 0, 30]) cube(9);', bad = ok.replace("[0, 0, 30]", "[0, 0, 900]"), W = { thing: "cuckoo clock", works: "A bird pops out on the hour.", also: ["bird clock"] }, FLOATS: Fault = { says: "The finial touches nothing: it's about 870 mm from the nearest piece, the post. 870 mm further down it would meet the post.", line: 4, move: [0, 0, -870] };
  /** Answers in turn, and remembers what it was asked. The last answer goes on for ever. */ const play = (l: (string | Error)[], sees = false) => { const seen: Turn[][] = []; let i = 0; return { seen, name: "Big 35B", sees, write: (async (m) => { seen.push(m.map((x) => ({ ...x }))); const a = l[Math.min(i++, l.length - 1)]; if (a instanceof Error) throw a; return a; }) as Writer }; };
  const hands: Hands = { build: (p) => (/cube\(oops/.test(p) ? { broke: true, faults: [{ says: "I don't know what oops is.", line: 3 }] } : { faults: [...(p.includes("900") ? [FLOATS] : []), ...(p.includes("w = 31") ? [{ says: "The post is hidden inside the wall." }] : [])], size: [30, 1200, 39], where: "wall" }), picture: (p) => `pic:${p.length}` };
  const text = (m: Turn) => (typeof m.content === "string" ? m.content : m.content.map((b) => (b.type === "text" ? b.text : "[picture]")).join(" "));
  it("takes a sound drawing at once, and doesn't look when it can't see", async () => { const p = play(["```openscad\n" + ok + "\n```"]), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d).toEqual({ prog: ok, faults: [], asked: 1 }); expect(r.says).toEqual(["Drawing it", "Putting it together"]); expect(r.shown).toBe(1); });
  it("asks only for the lines that change, with the move that would cure it", async () => { const p = play([bad, '4: piece("finial", "wood") translate([0, 0, 30]) cube(9);']), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d).toEqual({ prog: ok, faults: [], asked: 2 }); expect(r.says).toContain("Putting something right: the finial touches nothing"); expect(r.did[0].slice(0, 2)).toEqual(["Put right", "the finial touches nothing"]); const q = text(p.seen[1].at(-1)!); expect(q).toContain("- Line 4: The finial touches nothing"); expect(q).toContain("That's translate([0, 0, -870]) from where it is now."); expect(q).toContain("4: piece(\"finial\""); expect(q).toContain("Reply with only the lines that change"); expect(p.seen[1].at(-2)!.content).toBe(bad); });
  it("keeps the better one when a change leaves as much wrong", async () => { const p = play([bad, "2: w = 31; // how wide it is\n4: piece(\"finial\", \"wood\") translate([0, 0, 30]) cube(9);"]), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d!.prog).toBe(bad); expect(r.d!.faults).toEqual([FLOATS]); expect(r.d!.asked).toBe(2); });
  it("stops when nothing changes", async () => { const p = play([bad, "I can't see what's wrong."]), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d!.asked).toBe(2); expect(r.d!.prog).toBe(bad); });
  it("mends one that won't go together at all, and says so if it never does", async () => { const broke = ok.replace("cube(w)", "cube(oops)"), a = await follow(drawIt("a clock", W, play([broke, '3: piece("post", "wood") cube(w);']), hands)); expect(a.d).toEqual({ prog: ok, faults: [], asked: 2 }); const b = await follow(drawIt("a clock", W, play([broke, "no"], true), hands)); expect(b.d!.broke).toBe(true); expect(b.shown).toBe(0); });
  it("asks again when there's no drawing in it, and gives up with nothing", async () => { const p = play(["I'm sorry, I can't draw."]), r = await follow(drawIt("x", W, p, hands)); expect(r.d).toBeNull(); expect(p.seen.length).toBe(2); });
  it("shows it the picture without saying what it should be", async () => { const p = play([ok, "Bird Clock."], true), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d).toMatchObject({ prog: ok, called: "bird Clock", seen: true, asked: 2 }); const q = text(p.seen[1][0]); expect(q).toContain("[picture]"); expect(q).toContain("It's 4 cm high, 1.2 m wide and 3 cm deep, and it is fixed to a wall."); expect(q).not.toMatch(/clock|cuckoo/i); expect(p.seen[1].length).toBe(1); expect(r.says.at(-1)).toBe("Looking at it: somebody would call this a bird Clock"); });
  it("makes it plainer when somebody would take it for something else", async () => { const p = play([ok, "mailbox", "No", "WRONG: no 5: face\n4: piece(\"face\", \"card\") cube(20);", "cuckoo clock"], true), r = await follow(drawIt("a clock", W, p, hands)); expect(r.d).toMatchObject({ called: "cuckoo clock", seen: true, asked: 5 }); expect(r.d!.prog.split("\n")).toEqual([...ok.split("\n").slice(0, 3), 'piece("face", "card") cube(20);']); expect(text(p.seen[3].at(-1)!)).toContain("took it for a mailbox"); expect(r.says).toContain("Somebody would take it for a mailbox, so it's being made plainer"); });
  it("only keeps one that still isn't recognised if it looks more like it both ways round", async () => { const go = (one: string, two: string) => follow(drawIt("a clock", W, play([ok, "mailbox", "no", "2: w = 33; // how wide it is", "letter box", "no", one, two, "nothing"], true), hands)); expect((await go("2", "1")).d).toMatchObject({ called: "letter box", seen: false }); expect((await go("2", "1")).d!.prog).toContain("w = 33"); expect((await go("2", "2")).d).toMatchObject({ prog: ok, called: "mailbox", seen: false }); });
  it("keeps what it has when the model goes away", async () => { const r = await follow(drawIt("a clock", W, play([bad, new Error("gone")], true), hands)); expect(r.d).toEqual({ prog: bad, faults: [FLOATS], asked: 2 }); await expect(follow(drawIt("a clock", W, play([new Error("gone")]), hands))).rejects.toThrow("gone"); });
  it("knows a name for the same thing when it hears one", () => { expect(["a cuckoo clock", "Bird clock", "wooden wall clock", "clocks"].map((x) => knows(x, W))).toEqual([true, true, true, true]); expect(["mailbox", "birdhouse", "", "clock tower"].map((x) => knows(x, W))).toEqual([false, false, false, false]); });
  it("finds the program in the chat", () => { expect(programIn("Here you go:\n\nplace(\"desk\");\npiece(\"a\", \"wood\") cube(3);")).toBe('place("desk");\npiece("a", "wood") cube(3);'); expect(programIn("<think>piece( hmm</think>```scad\nw = 3;\npiece(\"a\") cube(w);\n```\nDone.")).toBe('w = 3;\npiece("a") cube(w);'); expect(programIn("no")).toBeNull(); expect(programIn("```\nplace(\"desk\");\npiece(\"a\") cube(")).toContain("cube("); });
  it("knows a big model by its name", () => { expect(["Qwen4-35B-A3B-Q4_K_M", "qwen3-30b-a3b", "llama-70b-instruct"].map(canDraw)).toEqual([true, true, true]); expect(["Nanbeige4.1-3B", "LFM3-1.7B", "gemma-3-12b", "gpt", "model-4bit"].map(canDraw)).toEqual([false, false, false, false, false]); });
  it("tells who can draw now from who would have to be loaded", () => {
    expect(drawers([{ id: "qwen4", meta: { n_params: 56376690560 }, architecture: { input_modalities: ["text", "image"] } }])).toEqual({ now: { model: "qwen4", name: "qwen4", sees: true } });
    expect(drawers([{ id: "nanbeige/Nanbeige4.3-3B-GGUF:Q4_K_M", status: { value: "loaded" } }, { id: "unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_XL", status: { value: "unloaded" } }])).toEqual({ could: { model: "unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_XL", name: "Qwen4 35B", sees: false } }); expect(drawers([{ id: "Nanbeige4.3-3B-Q4_K_M.gguf", meta: { n_params: 3e9 } }, { id: "embed-70b" }])).toEqual({});
  });
  it("puts their words after the name, once", () => { expect(askDrawing("a bedside table with a lamp hook", { thing: "bedside table", works: "It stands by the bed." }).at(-1)!.content).toBe("bedside table: It stands by the bed.\nTheir words: a bedside table with a lamp hook"); expect(askDrawing("bedside table", { thing: "bedside table" }).at(-1)!.content).toBe("bedside table"); });
  it("reaches a server the usual way", async () => { let sent: [string, { max_tokens: number }] = ["", { max_tokens: 0 }]; const w = writerFrom({ baseUrl: "http://127.0.0.1:1/v1/", model: "m" }, (async (u: string, o: { body: string }) => { sent = [u, JSON.parse(o.body)]; return new Response(JSON.stringify({ choices: [{ message: { content: "hi" } }] })); }) as unknown as typeof fetch); expect(await w([{ role: "user", content: "x" }], { most: 9 })).toBe("hi"); expect(sent[0]).toBe("http://127.0.0.1:1/v1/chat/completions"); expect(sent[1].max_tokens).toBe(9); });
});

describe("a known thing as a drawing of theirs", () => {
  const size = (prog: string, set = {}) => drawnAt({ ...D, prog }, set);
  it("grows a whole drawing without losing its sizes", () => { for (const [, prog] of DRAWN) { const a = size(prog), b = size(grownBy(prog, 1.5)); b.W.forEach((v, i) => expect(v / a.W[i]).toBeCloseTo(1.5, 2)); expect(b.bits.map((x) => [x.name, x.n, x.of])).toEqual(a.bits.map((x) => [x.name, x.n, x.of])); expect(b.place).toBe(a.place); expect(b.knobs.filter((k) => k.says).map((k) => k.name)).toEqual([...a.knobs.filter((k) => k.says).map((k) => k.name), "whole"]); } expect(grownBy(DRAWN[0][1], 1)).toBe(DRAWN[0][1]); });
  it("keeps what was said about a piece by the piece's own number", () => { const over = overFor(DRAWN[2][1], {}, { color: { wheel: "#3f7cff" }, of: { body: "cork" }, out: ["string"] }); expect(over).toEqual({ wheel: { color: "#3f7cff" }, body: { of: "cork" }, string: { out: true } }); });
});
