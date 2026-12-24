// Anything somebody types, all the way to a checked design: drawn by a bigger model, made from something the bench knows, or put together from pieces. The models here are stand-ins; the modeller, the checks and the simulator are the real ones.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { isDrawn } from "../src/bench/draw/idea";
import type { Engine } from "../src/bench/sim/engine";
import { DRAWN, type Pen } from "../src/bench/studio/drawn";
import type { KnownThing } from "../src/bench/studio/known";
import { cleanIdea, SCRATCH } from "../src/bench/things/any/family";
import { build, fromScratch, type Plan } from "../src/bench/studio/plan";
import { change } from "../src/bench/studio/change";
import { design, type Bench, type Event, type Mind } from "../src/bench/studio/studio";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 60_000);
const [TABLE, , DUCK] = DRAWN.map((x) => x[1]), PEDESTAL = 'place("floor");\nhigh = 600;   // how high it is\nwide = 320;   // how wide it is\npiece("column", "stone", "#cfcac0") translate([0, 0, high/2]) cylinder(d = wide*0.7, h = high - 80, center = true);\nfor (z = [20, high - 20]) piece("slab", "stone", "#cfcac0") translate([0, 0, z]) cube([wide, wide, 40], center = true);';
/** A small model that names the thing, and answers what a test tells it to. */
const mind = (what: { thing: string; works?: string; how: string }, more: Record<string, unknown> = {}, odds?: Mind["odds"]): Mind & { asked: string[] } => { const asked: string[] = []; return { name: "Small 3B", asked, ask: async (q) => { asked.push(q.id); if (q.id === "what") return { works: "It does its job.", ...what }; if (q.id in more) return more[q.id] as Record<string, unknown>; throw new Error(`nobody said how to answer "${q.id}"`); }, ...(odds ? { odds } : {}) }; };
const pen = (l: string[], sees = false): Pen => { let i = 0; return { name: "Big 35B", sees, write: async () => l[Math.min(i++, l.length - 1)] }; };
const run = async (b: Omit<Bench, "kernel" | "e" | "improve">, ask: string) => { const all: Event[] = []; let plan: Plan | null = null; const g = design({ kernel: k, e, ...b }, ask); for (;;) { const r = await g.next(); if (r.done) { plan = r.value; break; } all.push(r.value); } const of = <K extends Event["kind"]>(kind: K) => all.filter((x): x is Extract<Event, { kind: K }> => x.kind === kind); return { plan, all, busy: of("busy").map((x) => x.says), log: of("settled").map((x) => x.entry), drafts: of("draft"), done: of("done")[0], no: of("refused")[0] }; };

describe("a bigger model draws it", () => {
  it("draws, builds and checks something the bench has no kind for", async () => {
    const r = await run({ mind: mind({ thing: "marble pedestal", how: "rigid", works: "A heavy column holds a bust up." }), pen: pen([PEDESTAL]) }, "a marble pedestal for a bust, 60 cm high"); expect(r.plan && fromScratch(r.plan)).toBe(true); expect(r.plan!.way).toBe(SCRATCH); expect(isDrawn(r.plan!.made!)).toBe(true); expect(r.plan!.name).toBe("Marble pedestal"); expect(r.plan!.by).toBe("Big 35B");
    expect(r.busy.slice(0, 3)).toEqual(["Working out what it is", "Drawing it", "Putting it together"]); expect(r.log.map((x) => x.what)).toContain("Drew it"); expect(r.drafts.length).toBeGreaterThan(1); expect(r.done.state).toBe("ok"); expect(r.plan!.brief.musts).toMatchObject([{ id: "tall", value: 600 }]); expect(r.done.checks.find((c) => c.id === "ask-tall")?.state).toBe("ok");
    /* It opens again from a file or a link as the very same thing. */ const again = cleanIdea(JSON.parse(JSON.stringify(r.plan!.made)))!, a = build(k, e, r.plan!), z = build(k, e, { ...r.plan!, made: again }); expect(z.kg).toBeCloseTo(a.kg, 6);
  }, 60_000);
  it("doesn't call it finished while something's still wrong, and says what", async () => {
    /* Two pieces drawn in one go, so the bench can't bring down the loose one by itself. */ const loose = `${PEDESTAL}\nmodule globe(z) { translate([0, 0, z]) { piece("orb", "glass", "#88aacc") sphere(d = 60); piece("cap", "brass", "#c8a040") translate([0, 0, 200]) cylinder(d = 20, h = 10); } }\nglobe(1400);`, r = await run({ mind: mind({ thing: "marble pedestal", how: "rigid" }), pen: pen([loose, "I don't know."]) }, "a marble pedestal"); expect(r.done.state).toBe("stop"); expect(r.done.checks.some((c) => c.state === "stop" && /orb touches nothing/i.test(c.says))).toBe(true); expect(r.busy.some((t) => /^Putting something right: the (?:orb|cap)[^.]* touch(?:es)? nothing/.test(t))).toBe(true);
  }, 60_000);
  it("brings a loose piece to where it rests when whoever drew it can't, and says so", async () => {
    const loose = `${PEDESTAL}\npiece("orb", "glass", "#88aacc") translate([0, 0, 1400]) sphere(d = 60);`, r = await run({ mind: mind({ thing: "marble pedestal", how: "rigid" }), pen: pen([loose, "I don't know."]) }, "a marble pedestal"); expect(r.done.state).not.toBe("stop"); expect(r.plan!.log.some((l) => /^the orb, or an?|orb, \d+ mm$/i.test(l.pick) && /touched nothing/.test(l.because))).toBe(true);
  }, 60_000);
  it("keeps a ready-made kind for what plainly goes by its name, unless it's told not to", async () => { const a = await run({ mind: mind({ thing: "pull-along duck", how: "rigid" }), pen: pen([DUCK]) }, "a wooden duck on wheels a toddler pulls along"); expect(a.plan!.made && isDrawn(a.plan!.made)).toBeTruthy(); const b = await run({ recipes: false, mind: mind({ thing: "bedside table", how: "furniture" }), pen: pen([TABLE]) }, "a bedside table with a drawer"); expect(b.plan!.way).toBe(SCRATCH); }, 90_000);
  it("still turns down what's dangerous, and lessons, whoever is there to draw", async () => { const a = await run({ mind: mind({ thing: "pipe bomb", how: "rigid" }), pen: pen([PEDESTAL]) }, "a pipe bomb"); expect(a.no).toBeTruthy(); expect(a.plan).toBeNull(); const b = await run({ mind: mind({ thing: "star trail photograph", how: "skill" }), pen: pen([PEDESTAL]) }, "How to photograph star trails"); expect(b.no?.says).toMatch(/skill or a lesson/); }, 60_000);
});

describe("nobody here can draw", () => {
  const LIB: KnownThing[] = [{ id: "bedside-table", name: "bedside table", also: ["nightstand"], works: "It stands by the bed and holds a lamp.", kind: "", prog: TABLE }, { id: "duck", name: "pull-along duck", also: ["duck on wheels"], works: "A child pulls it along.", kind: "toys", prog: DUCK }];
  it("makes theirs from what the bench knows, without asking when they named it", async () => {
    const m = mind({ thing: "nightstand", how: "furniture" }), r = await run({ mind: m, library: LIB, recipes: false }, "a white nightstand 50 cm wide"); expect(m.asked).toEqual(["what"]); expect(r.plan!.made && isDrawn(r.plan!.made)).toBeTruthy(); const made = r.plan!.made!; expect(made.draw!.set).toMatchObject({ width: 470 }); expect(Object.values(made.draw!.over ?? {}).some((o) => o.color === "#f4f2ec" || /^#f/.test(o.color ?? ""))).toBe(true); expect(r.log.find((x) => x.what === "The bench knows this one")?.pick).toBe("bedside table"); expect(r.done.checks.find((c) => c.id === "ask-wide")?.state).toBe("ok");
  }, 60_000);
  it("offers a bigger model that isn't loaded, and doesn't load it", async () => { const r = await run({ mind: mind({ thing: "nightstand", how: "furniture" }), library: LIB, recipes: false, could: { model: "x/Qwen4-35B", name: "Qwen4 35B" } }, "a nightstand"); expect(r.done.offer).toEqual({ model: "x/Qwen4-35B", says: "Qwen4 35B can draw this better. It takes about a minute to load." }); }, 60_000);
  it("says no when nothing's near and no parts come to mind", async () => { const r = await run({ mind: mind({ thing: "zorble frotz", how: "rigid" }), library: LIB, recipes: false, could: { model: "x/Qwen4-35B", name: "Qwen4 35B" } }, "a zorble frotz"); expect(r.plan).toBeNull(); expect(r.no.says).toBe("The Bench can't design a zorble frotz yet."); expect(r.no.offer?.model).toBe("x/Qwen4-35B"); }, 60_000);
});

describe("somebody wants a drawn one changed", () => {
  const start = async () => (await run({ recipes: false, mind: mind({ thing: "bedside table", how: "furniture" }), pen: pen([TABLE]) }, "a bedside table with a drawer")).plan!;
  const say = async (b: Omit<Bench, "kernel" | "e" | "improve">, was: Plan, words: string, about?: string) => { const all: Event[] = []; const g = change({ kernel: k, e, ...b }, was, words, about); let plan: Plan | null; for (;;) { const r = await g.next(); if (r.done) { plan = r.value; break; } all.push(r.value); } return { plan, no: all.find((x): x is Extract<Event, { kind: "refused" }> => x.kind === "refused"), log: all.flatMap((x) => (x.kind === "settled" ? [x.entry] : [])), busy: all.flatMap((x) => (x.kind === "busy" ? [x.says] : [])) }; };
  const quiet = mind({ thing: "", how: "" }), row = (re: RegExp) => { const l = TABLE.split("\n"), i = l.findIndex((x) => re.test(x)); return [i + 1, l[i]] as const; };
  it("does what's plainly said by itself, colours and names too", async () => { const was = await start(), r = await say({ mind: quiet }, was, "make the top thicker"); expect(quiet.asked).toEqual([]); expect(r.no).toBeUndefined(); expect(r.plan).not.toBeNull(); const c = await say({ mind: quiet }, was, "call it Nora"); expect(c.plan!.name).toBe("Nora"); expect(c.no).toBeUndefined(); }, 90_000);
  it("has whoever draws change the lines it takes, and says what became of the pieces", async () => {
    const was = await start(), [n, line] = row(/piece\("top"/), seen: string[] = [], p: Pen = { name: "Big 35B", write: async (m) => { seen.push(String(m.at(-1)!.content)); return `${n}+: piece("bowl", "wood", "#8a5a2b") translate([0, 0, height]) cylinder(d1 = 90, d2 = 140, h = 50);`; } }, r = await say({ mind: quiet, pen: p }, was, "I'd like somewhere for my keys to live"); expect(line).toBeTruthy();
    expect(seen[0]).toContain('They\'ve seen it, and now they say: "I\'d like somewhere for my keys to live"'); expect(seen[0]).toContain(`${n}: ${line}`); expect(r.log.find((x) => x.what === "Changed the drawing")?.pick).toBe("Put in the bowl"); expect(r.plan!.made!.draw!.prog).toContain('piece("bowl"'); expect(r.plan!.name).toBe(was.name); expect(r.busy).toContain("Changing the drawing");
  }, 90_000);
  it("keeps what was there when the change would come apart, and says why", async () => { const was = await start(), [n] = row(/piece\("top"/), r = await say({ mind: quiet, pen: pen([`${n}+: piece("bowl", "wood", "#8a5a2b") translate([0, 0, height + 900]) cylinder(d1 = 90, d2 = 140, h = 50);`, "no"]) }, was, "I'd like somewhere for my keys to live"); expect(r.plan).toBeNull(); expect(r.no?.says).toBe("Big 35B tried, but then the bowl touches nothing. So it stays as it was."); }, 90_000);
  it("offers a bigger model when nobody here can draw", async () => { const r = await say({ mind: quiet, could: { model: "x/Qwen4-35B", name: "Qwen4 35B" } }, await start(), "I'd like somewhere for my keys to live"); expect(r.plan).toBeNull(); expect(r.no?.offer).toEqual({ model: "x/Qwen4-35B", says: "Qwen4 35B can change the drawing itself. It takes about a minute to load." }); }, 90_000);
});
