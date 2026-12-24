// Fun names: what the model is asked, which of its names get through, and when a plain one is kinder. The model is a stand-in; the design it names is a real one.
import { describe, expect, it } from "vitest";
import { renamed } from "../src/bench/projects";
import type { KnownThing } from "../src/bench/studio/known";
import { askNames, funName, graveness, labelled, namesFor, namesIn, unused } from "../src/bench/studio/names";
import type { Asked, Odds, Pick } from "../src/bench/studio/odds";
import { design, type Event, type Mind } from "../src/bench/studio/studio";
import { tools } from "./machineKit";

const WISH = "a robot that waters my plants";
/** Gives these names, a list for each time it's asked. It finds some of them taken or rude or odd, the first of `fun` makes it smile most, and it can find the whole wish a sad one. */
const namer = (rounds: string[][], o: { taken?: string[]; rude?: string[]; odd?: string[]; fun?: string[]; grave?: number } = {}): Asked & { asked: string[] } => {
  const asked: string[] = [];
  const odds: Odds = async (q: Pick): Promise<Record<string, number>> => {
    asked.push(q.id);
    const last = String(q.messages.at(-1)!.content);
    if (q.id === "mood") return { light: 1 - (o.grave ?? 0), grave: o.grave ?? 0 };
    if (q.id === "fit") return (o.odd ?? []).some((n) => last.endsWith(n)) ? { fits: 0.1, odd: 0.9 } : { fits: 0.9, odd: 0.1 };
    if (q.id === "smile")
      return Object.fromEntries(
        last
          .split("\n")
          .slice(1)
          .map((l) => [l[0], o.fun?.includes(l.slice(3)) ? 1 / (1 + o.fun.indexOf(l.slice(3))) : 0.01]),
      );
    const yes = (q.id === "taken" ? (o.taken ?? []) : q.id === "rude" ? (o.rude ?? []) : []).some((n) => last.includes(n));
    return { yes: yes ? 0.9 : 0.02, no: yes ? 0.1 : 0.98 };
  };
  const ask: Asked["ask"] = async (q) => {
    const n = asked.filter((x) => x === q.id).length;
    asked.push(q.id);
    return { names: rounds[Math.min(n, rounds.length - 1)] };
  };
  return { ask, odds, asked };
};
const all = async (g: AsyncGenerator<string, void>, most = 20) => {
  const out: string[] = [];
  for await (const x of g) if (out.push(x) >= most) break;
  return out;
};

describe("what the model is asked", () => {
  it("wants six, and may think freely", () => {
    const q = askNames(WISH);
    expect(q.warm).toBeGreaterThan(0.5);
    expect(q.schema).toMatchObject({ properties: { names: { minItems: 6, maxItems: 6 } } });
    expect(q.messages.at(-1)).toEqual({ role: "user", content: WISH });
  });
  it("starts from the words that belong with the thing every other time", () => {
    const q = askNames(WISH, 1);
    expect(q.schema).toMatchObject({ required: ["special", "words", "names"], properties: { words: { minItems: 6 }, names: { minItems: 6 } } });
    expect(JSON.parse(String(q.messages[2].content))).toMatchObject({ special: expect.any(String), words: expect.any(Array), names: expect.any(Array) });
    expect(q.warm).toBe(askNames(WISH).warm);
  });
  it("shows it other examples the next time", () => {
    const shown = (go: number) =>
      askNames(WISH, go)
        .messages.filter((m) => m.role === "user")
        .slice(0, -1)
        .map((m) => m.content);
    expect(new Set(shown(0)).size).toBe(4);
    expect(shown(2)).not.toEqual(shown(0));
  });
});

describe("which names get through", () => {
  it("takes a word or two, in letters", () => {
    expect(namesIn({ names: ['"Sir Drips"', "sprout", "x", "A Name That Goes On For Ever", "one two three four", "<b>Bob</b>", "Drip & Drop.", 7, "42"] })).toEqual(["Sir Drips", "Sprout", "Drip & Drop"]);
    expect(namesIn({})).toEqual([]);
    expect(namesIn({ names: "Bob" })).toEqual([]);
  });
  it("drops one that only says the wish again", async () => {
    expect(await all(namesFor(namer([["Plant Waterer", "Water Robot", "Watering", "Sir Drips"]]), WISH))).toEqual(["Sir Drips"]);
  });
  it("skips names that are taken, or rude, or were there before", async () => {
    const m = namer([["Paw Patrol", "Windy Willy", "sir-drips", "Sprout Scout", "Dewey"]], { taken: ["Paw Patrol"], rude: ["Windy Willy"] });
    expect(await all(namesFor(m, WISH, ["Sir Drips"]))).toEqual(["Sprout Scout", "Dewey"]);
  });
  it("asks for more when the first six are used up, and stops when nothing new comes", async () => {
    const m = namer([["Dewey"], ["Dewey", "Sprout Scout"], ["Dewey"]]);
    expect(await all(namesFor(m, WISH))).toEqual(["Dewey", "Sprout Scout"]);
    expect(m.asked.filter((x) => x === "names").length).toBeLessThan(10);
  });
  it("leaves out what doesn't fit, and puts the one that makes them smile first", async () => {
    const m = namer([["Bake Buddy", "Dewey", "Sir Drips", "Sprout Scout"]], { odd: ["Bake Buddy"], fun: ["Sprout Scout", "Sir Drips"] });
    expect(await all(namesFor(m, WISH))).toEqual(["Sprout Scout", "Sir Drips", "Dewey"]);
  });
  it("shows every name in every place once, because the model likes some places better than others", async () => {
    const places = new Map<string, string[]>(),
      m = namer([["Dewey", "Sir Drips", "Sprout Scout"]]),
      odds = m.odds!;
    m.odds = async (q, s) => {
      if (q.id === "smile") for (const l of String(q.messages.at(-1)!.content).split("\n").slice(1)) places.set(l.slice(3), [...(places.get(l.slice(3)) ?? []), l[0]]);
      return odds(q, s);
    };
    await namesFor(m, WISH).next();
    expect([...places.values()].map((l) => l.sort().join(""))).toEqual(["ABC", "ABC", "ABC"]);
  });
  it("leaves out the names they've used already", () => expect(unused({ names: ["Dewey", "Sir Drips"] }, ["dewey"])).toEqual({ names: ["Sir Drips"] }));
});

describe("when a joke could hurt", () => {
  it("gives no name at all, and asks that question both ways round", async () => {
    const m = namer([["Ash Kicker"]], { grave: 0.9 });
    expect(await graveness(m.odds!, "an urn for my father")).toBeCloseTo(0.9);
    expect(m.asked).toEqual(["mood", "mood"]);
    expect(await all(namesFor(m, "an urn for my father"))).toEqual([]);
    expect(await funName({ mind: m }, "an urn for my father")).toEqual({ plain: true });
  });
  it("is on the careful side", async () => expect(await funName({ mind: namer([["Hip Hop"]], { grave: 0.3 }) }, "a rail by the bath")).toEqual({ plain: true }));
});

describe("the name a new design gets", () => {
  it("is the first that gets through", async () => expect(await funName({ mind: namer([["Watering", "Sir Drips", "Dewey"]]) }, WISH)).toEqual({ name: "Sir Drips" }));
  it("isn't asked of a model that can't say how sure it is", async () => {
    const m = { ask: async () => Promise.reject(new Error("nobody should ask")) };
    expect(await funName({ mind: m }, WISH)).toEqual({});
  });
  it("does without when the model has gone, and stops when it's told to", async () => {
    const m: Asked = { ...namer([[]]), ask: async () => Promise.reject(new Error("Failed to fetch")) };
    expect(await funName({ mind: m }, WISH)).toEqual({});
    const stop = new AbortController();
    stop.abort();
    await expect(funName({ mind: m, signal: stop.signal }, WISH)).rejects.toThrow();
  });
  it("fits on the thing itself, a whole word at a time", () => {
    expect(labelled("Sir Drips")).toBe("SIR DRIPS");
    expect(labelled("Stomp & Shimmer")).toBe("STOMP");
    expect(labelled("Whirligigantically")).toBe("WHIRLIGIGANTIC");
    expect(labelled("Slow & Steady", 12)).toBe("SLOW");
    expect(renamed({ name: "Dewey", look: { label: "DEWEY" } }, "Stomp & Shimmer")).toEqual({ name: "Stomp & Shimmer", look: { label: "STOMP" } });
  });
});

describe("a whole design", () => {
  const PROG =
    'place("floor");\nhigh = 600;   // how high it is\nwide = 320;   // how wide it is\npiece("column", "stone", "#cfcac0") translate([0, 0, high/2]) cylinder(d = wide*0.7, h = high - 80, center = true);\nfor (z = [20, high - 20]) piece("slab", "stone", "#cfcac0") translate([0, 0, z]) cube([wide, wide, 40], center = true);';
  const LIB: KnownThing[] = [{ id: "pedestal", name: "pedestal", also: ["plinth"], works: "It holds a bust up.", kind: "", prog: PROG }];
  const made = async (m: Asked) => {
    const { k, e } = await tools();
    const mind: Mind = { name: "Small 3B", odds: m.odds, ask: async (q, s) => (q.id === "what" ? { works: "It holds a bust up.", thing: "pedestal", how: "rigid" } : m.ask(q, s)) };
    const events: Event[] = [];
    const g = design({ kernel: k, e, mind, library: LIB, recipes: false }, "a pedestal for a bust");
    for (;;) {
      const r = await g.next();
      if (r.done) return { plan: r.value!, log: events.flatMap((x) => (x.kind === "settled" ? [x.entry] : [])) };
      events.push(r.value);
    }
  };
  it("comes with a fun name, and says who thought of it", async () => {
    const { plan, log } = await made(namer([["Pedestal", "Bust Stop", "Standing Tall"]]));
    expect(plan.name).toBe("Bust Stop");
    expect(log.find((x) => x.what === "Name")).toMatchObject({ who: "model", pick: "Bust Stop" });
  }, 60_000);
  it("keeps the plain one for something sad", async () => expect((await made(namer([["Bust Stop"]], { grave: 0.8 }))).plan.name).toBe("Pedestal"), 60_000);
});
