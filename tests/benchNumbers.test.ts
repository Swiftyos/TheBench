// The numbers somebody gives matter more than anything else they say. Each one ends in one of three places: it's used for the right setting, it changes nothing and is left alone, or it's said out loud that nobody could tell what to do with it. A wrong use is the worst of the lot. No model here: where one would be asked, a stand-in answers.
import { beforeAll, describe, expect, it } from "vitest";
import { DRAWN } from "../src/bench/studio/drawn";
import { change } from "../src/bench/studio/change";
import { misfit, quick } from "../src/bench/studio/checks";
import { readFor, type KnownThing } from "../src/bench/studio/known";
import { plainly, said } from "../src/bench/studio/meant";
import type { Odds } from "../src/bench/studio/odds";
import { build, knobs, measures, type Entry, type Plan } from "../src/bench/studio/plan";
import type { Person, Quiz, Reply } from "../src/bench/studio/quiz";
import { type Bench, design, type Event, type Mind, numbers } from "../src/bench/studio/studio";
import { longSaid } from "../src/bench/studio/ways";
import { tools } from "./machineKit";

let b: Bench;
const nobody: Mind = {
  name: "",
  ask: async () => {
    throw new Error("Nobody to ask");
  },
};
beforeAll(async () => {
  const { k, e } = await tools();
  b = { kernel: k, e, mind: nobody, improve: false };
}, 240000);

/** What each number is about, in a few words: "45 wide" is "size wide 450". */
const about = (ask: string, own: string[] = []) => plainly(ask, said(ask, own)).list.map((s) => [s.raw, s.role, s.dirs[0] ?? "", s.of].filter(Boolean).join(" | "));
const plan = (way: string, ask: string, sort: Plan["sort"] = "thing"): Plan => ({ v: 1, ask, name: "It", blurb: "", sort, way, extras: [], works: "", tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: [] });
/** A design of this kind with the numbers in these words put on it. */
async function heard(way: string, ask: string, o: { mind?: Mind; sort?: Plan["sort"] } = {}) {
  const log: Entry[] = [],
    p = plan(way, ask, o.sort),
    g = numbers({ ...b, mind: o.mind ?? nobody }, p, measures(build(b.kernel, b.e, p)), ask, (who, what, pick, because) => {
      const entry = { who, what, pick, because };
      log.push(entry);
      return { kind: "settled", entry };
    });
  for (;;) {
    const r = await g.next();
    if (r.done) return { plan: { ...r.value, log }, log, loose: r.value.brief.loose, now: (key: string) => knobs(r.value).find((k) => k.key === key)?.now, musts: r.value.brief.musts.map((m) => `${m.id} ${m.op} ${m.value}`) };
  }
}

describe("what a number is about, by the words beside it", () => {
  it("knows how big the thing is", () => {
    expect(about("bedside table, 45 wide 35 deep 55 tall")).toEqual(["45 wide | size | wide", "35 deep | size | deep", "55 tall | size | tall"]);
    expect(about("bookcase H 180 W 80 D 30")).toEqual(["H 180 | size | tall", "W 80 | size | wide", "D 30 | size | deep"]);
    expect(about("a box 600mmx400mm")).toEqual(["600mmx400mm | size | wide", "600mmx400mm | size | deep"]);
    expect(about("my tv is 55 inches, I want a stand 40cm high")).toEqual(["55 inches | theirs | tv", "40cm | size | tall"]);
    expect(about("a shelf 90 cm wide and 20 cm deep")).toEqual(["90 cm | size | wide", "20 cm | size | deep"]);
    expect(about("workbench 1200 long, 500 deep, 900 off the floor")).toEqual(["1200 long | size | long", "500 deep | size | deep", "900 off the floor | size | tall"]);
    expect(about("a tool chest, 700 wide x 450 deep x 850 high").map((x) => x.split(" | ")[2])).toEqual(["wide", "deep", "tall"]);
  });
  it('reads "no deeper than 25", and how big the top is', () => {
    expect(said("a console table no deeper than 25 and no higher than 70")).toMatchObject([
      { role: "size", dirs: ["deep"], op: "<=", bare: true },
      { role: "size", dirs: ["tall"], op: "<=", bare: true },
    ]);
    expect(said("a shelf no wider than 60cm")).toMatchObject([{ role: "size", dirs: ["wide"], op: "<=", value: 600 }]);
    /* Nobody can tell what that's 30 of, so it's said out loud. */ expect(said("a torch that runs for longer than 30")).toMatchObject([{ role: "open", dim: "count", raw: "longer than 30" }]);
    expect(about("a table with a 120 x 60 top")).toEqual(["120 x 60 | size | wide", "120 x 60 | size | deep"]);
  });
  it("knows how thick the wood is, and never takes it for a size", () => {
    for (const t of ["a tool chest in 18mm birch ply", "a bat box, 20mm thick larch", "a bracket from 3 mm aluminium", "a step stool out of plywood, 18mm"]) expect(about(t)[0].split(" | ")[1], t).toBe("stuff");
    expect(about("a workbench out of 2x4s, 6ft long")).toEqual(["2x4s | stuff | timber", "6ft | size | long"]);
    expect(about("a mirror frame, wood 45mm wide")).toEqual(["45mm | part | wide | wood"]);
    /* A ball of brass is as big as they say. */ expect(about("a 50 mm brass ball")[0]).toBe("50 mm | size");
  });
  it("knows a space it has to fit in, what it has to reach, and what's theirs", () => {
    expect(said("storage box that slides under a bed with 25cm gap")).toMatchObject([{ role: "room", dirs: ["tall"], op: "<=", value: 250 }]);
    expect(said("a mug rack to go under the cupboards, there is 40cm between the cupboard and the worktop")).toMatchObject([{ role: "room", dirs: ["tall"], op: "<=", value: 400 }]);
    expect(said("a basket that fits between the washer and the wall which is 32cm")).toMatchObject([{ role: "room", dirs: ["wide", "long"], op: "<=", value: 320 }]);
    /* A room of somebody's is no limit on its size. */ expect(about("a desk 110 x 55 for my son's room")).toEqual(["110 x 55 | size | wide", "110 x 55 | size | deep"]);
    expect(said("a step stool so my 3 year old can reach a sink 80cm high").at(-1)).toMatchObject({ role: "theirs", of: "sink" });
    expect(said("a ramp to go over a step 12 cm high")).toMatchObject([{ role: "over", op: ">=", value: 120 }]);
    expect(said("a riser for my laptop, the laptop weighs 2.1 kg")).toMatchObject([{ role: "holds", of: "laptop", value: 2.1 }]);
    expect(said("a kite, it must weigh less than 200 g")).toMatchObject([{ role: "own" }]);
    expect(said("a clamp for a tank rim 8 mm thick")).toMatchObject([{ role: "theirs", dirs: ["thick"], value: 8 }]);
    expect(said("a shelf for books, my books are 30 cm tall")).toMatchObject([{ role: "theirs", of: "book" }]);
  });
  it("knows how tall somebody is, and how often something happens", () => {
    expect(said("I'm 6ft 2 and want a desk")).toMatchObject([{ role: "person", raw: "6ft 2" }]);
    expect(said("a weather station that sends a reading every 10 minutes")).toMatchObject([{ role: "open", of: "every" }]);
  });
  it("reads times of day as times of day", () => {
    expect(said("cat feeder for 8am and 6pm")).toMatchObject([{ role: "hour", value: 2, raw: "8am and 6pm" }]);
    expect(said("open the curtains at 7am")).toMatchObject([{ role: "hour", value: 1 }]);
  });
  it("leaves alone what changes nothing", () => {
    for (const t of ["a toy box for my 2 boys", "a bird box for my 8 year old", "a clock like my gran had in 1974", "a cake for my mum's 60th", "a lamp from the 1970s", "a table for our new house, we've been married 25 years"]) expect(new Set(said(t).map((s) => s.role)), t).toEqual(new Set(["idle"]));
  });
  it("doesn't lose a number it can't read", () => {
    for (const [t, raw] of [
      ["a shoe rack for 12 pairs", "12 pairs"],
      ["a lamp that runs on 12V", "12V"],
      ["a bench for 3 people", "3 people"],
    ])
      expect(
        said(t)
          .filter((s) => s.role !== "idle")
          .map((s) => s.raw),
        t,
      ).toEqual([raw]);
  });
});

describe("a size with no unit", () => {
  const mm = (ask: string, usual?: { wide: number; deep: number; tall: number }) => plainly(ask, said(ask), usual).list.map((s) => Math.round(s.value));
  it("is in whatever comes nearest to the usual size", () => {
    expect(mm("bedside table, 45 wide 35 deep 55 tall", { wide: 450, deep: 400, tall: 550 })).toEqual([450, 350, 550]);
    expect(mm("a tool chest, 700 wide x 450 deep x 850 high", { wide: 600, deep: 400, tall: 800 })).toEqual([700, 450, 850]);
    expect(mm("a tray 280 wide", { wide: 300, deep: 200, tall: 60 })).toEqual([280]);
  });
  it("isn't in millimetres when it would be tiny", () => {
    /* A box 24 cm wide is nearer to 50 mm than to 500, but nobody says "50 x 60 x 75" for a box as small as an egg cup. */ expect(plainly("a box 50 x 60 x 75", said("a box 50 x 60 x 75"), { wide: 160, deep: 160, tall: 160 }).unit?.is).toBe("cm");
  });
  it("is in the unit they gave for another", () => {
    expect(mm("a shelf 110 cm long and 40 wide")).toEqual([1100, 400]);
    expect(mm("a shelf 3 ft long, 11 inches deep and 30 high")).toEqual([914, 279, 762]);
  });
  it("gets the unit written in for a reader that needs one", () => {
    expect(plainly("a shelf, 45 wide", said("a shelf, 45 wide")).text).toBe("a shelf, 450 mm wide");
    expect(longSaid("a side table 45 wide 35 deep 55 tall")).toEqual([
      { mm: 450, along: 1 },
      { mm: 350, along: 0 },
      { mm: 550, along: 2 },
    ]);
  });
});

describe("on a design with settings", () => {
  it("goes to the right one, and the log says what unit it took", async () => {
    const r = await heard("table", "bedside table, 45 wide 35 deep 55 tall", { sort: "furniture" });
    expect([r.now("body.wide"), r.now("body.deep"), r.now("body.tall")]).toEqual([450, 350, 550]);
    expect(r.loose).toEqual([]);
    expect(r.log.find((x) => x.what === "Unit")).toMatchObject({ who: "bench", pick: "Read as centimetres" });
  });
  it("keeps the thickness of the wood away from height, width and depth", async () => {
    const r = await heard("box", "a tool chest in 18mm birch ply, 500 wide"),
      was = await heard("box", "a tool chest, 500 wide");
    for (const key of ["wide", "deep", "tall"]) expect(r.now(key), key).toBe(was.now(key));
    expect(r.loose).toEqual(["18mm"]);
  });
  it("puts a thickness where the design has one", async () => {
    const r = await heard("animalhouse", "a bat box out of 20mm larch", {}),
      t = knobs(r.plan).filter((k) => /thick/i.test(k.name));
    if (t.length) expect(t[0].now).toBe(20);
    else expect(r.loose).toEqual(["20mm"]);
  });
  it("keeps it lower than the space it goes in, and never makes the space its depth", async () => {
    const r = await heard("table", "a train table that slides under a bed with 25cm gap", { sort: "furniture" });
    expect(r.musts).toEqual(["body.tall <= 250"]);
    expect(r.now("body.deep")).toBe(knobs(plan("table", "", "furniture")).find((k) => k.key === "body.deep")!.now);
  });
  it("leaves it as it is when it's low enough already", async () => {
    const r = await heard("table", "a table for a room where the ceiling is 2.2 m", { sort: "furniture" });
    expect(r.musts).toEqual(["body.tall <= 2200"]);
    expect(r.now("body.tall")).toBe(knobs(plan("table", "", "furniture")).find((k) => k.key === "body.tall")!.now);
  });
  it("says which of a row it couldn't use", async () => {
    /* An outdoor seat has no setting for how deep it is. */ const r = await heard("gardenseat", "a bench for the patio, 1.6m x 0.65m x 0.8m");
    expect(r.musts).toEqual(["long ~ 1600", "tall ~ 800"]);
    expect(r.loose).toEqual(["0.65m"]);
  });
  it("measures a bench's length the way it runs, and a pole by itself", async () => {
    const asked = (p: Plan) => quick(p, build(b.kernel, b.e, p)).filter((c) => c.id.startsWith("ask-") && c.state !== "ok");
    /* A bench 1.5 m long is 1.5 m from left to right, and only 60 cm from front to back. */ const seat = await heard("bench", "a bench for the garden, for three people", { sort: "furniture" });
    expect(seat.musts).toEqual(["body.long >= 1500"]);
    expect(asked(seat.plan)).toEqual([]);
    /* The blades go round above the top of the pole. */ const mill = await heard("wind turbine", "a small wind turbine on a 3 metre pole", { sort: "station" });
    expect(mill.now("body.tall")).toBe(3000);
    expect(asked(mill.plan)).toEqual([]);
  });
  it("makes a frame to go round what they have, in centimetres when that's what makes sense", async () => {
    const r = await heard("frame", "mirror frame, mirror is 60 x 90, wood 45mm wide");
    expect(r.musts).toEqual(["wide ~ 600", "tall ~ 900", "border ~ 45"]);
    expect(r.loose).toEqual([]);
  });
  it("doesn't take the size of a handle for how tall the box is", async () => {
    const r = await heard("box", "a toolbox 40cm wide, dowel handle 25mm");
    expect(r.musts).toEqual(["wide ~ 400"]);
    expect(r.loose).toEqual(["25mm"]);
  });
  it("lets a desk that lifts more than they need do", async () => {
    const r = await heard("lifting desk", "a standing desk for a screen that weighs 7kg", { sort: "furniture" });
    expect(r.musts).toEqual(["body.load >= 7"]);
  });
  it("holds what it has to carry, and never weighs that itself", async () => {
    const r = await heard("table", "a desk for my sewing machine, which weighs 14 kg", { sort: "furniture" });
    expect(r.musts).toEqual(["body.load >= 14"]);
  });
  it("feeds twice a day at two times of day, and says so when a time is no use", async () => {
    const two = await heard("dropper", "a cat feeder for 8am and 6pm", { sort: "handler" }),
      one = await heard("curtain rail", "it opens the curtains at 7am", { sort: "fitting" });
    expect(two.musts).toEqual(["feeder.meals ~ 2"]);
    expect(one.loose).toEqual(["7am"]);
  });
  it("doesn't guess with nobody to ask", async () => {
    const r = await heard("rack", "a hat rack for the hall, my 3 sons have 8 hats");
    expect(r.musts).toEqual([]);
    expect(r.loose).toEqual(["8 hats"]);
  });
  it("doesn't take twelve pairs of shoes for twelve shelves", async () => {
    /* A model that's sure they're shelves. There can be seven at the most, so it's wrong. */ const sure: Mind = { ...nobody, name: "Sure 3B", odds: async () => ({ A: 0.95, B: 0.05 }) },
      r = await heard("slotply", "a shoe rack for 12 pairs", { mind: sure });
    expect(r.musts).toEqual([]);
    expect(r.loose).toEqual(["12 pairs"]);
  });
  it("asks the model once each way round about a number the words don't settle, and goes by it only when it's sure", async () => {
    const asked: string[] = [],
      mind = (p: number): Mind => ({
        ...nobody,
        name: "Fair 3B",
        odds: (async (q) => {
          asked.push(q.id);
          return { A: p, B: 1 - p };
        }) as Odds,
      });
    const yes = await heard("rack", "a hat rack to hold 8 hats", { mind: mind(0.9) }),
      no = await heard("rack", "a hat rack to hold 8 hats", { mind: mind(0.4) });
    expect(yes.now("count")).toBe(8);
    expect(yes.log.find((x) => x.what === "Has to be")?.who).toBe("model");
    expect(no.now("count")).toBe(5);
    expect(no.loose).toEqual(["8 hats"]);
    expect(asked).toEqual(["number", "number", "number", "number"]);
  });
});

describe("a thing that's drawn", () => {
  const desk: KnownThing = { id: "bedside-table", name: "bedside table", also: [], works: "It stands by the bed.", kind: "", prog: DRAWN[0][1] };
  it("is drawn to sizes with no unit, and not to the thickness of the wood", () => {
    const r = readFor("a bedside table, 45 wide 35 deep 55 tall, 18mm ply", { thing: "bedside table" }, desk);
    expect(r.unit?.is).toBe("cm");
    expect(r.loose.map((x) => x.raw)).toEqual([]);
    expect(Object.values(r.set)).toContain(550);
    expect(
      Object.entries(r.set)
        .filter(([, v]) => v === 18)
        .every(([k]) => !/^(?:w|d|h|wide|deep|tall)/i.test(k)),
    ).toBe(true);
  });
  it("isn't made as wide as one of the cards that go in it", () => {
    const r = readFor("a table to sort my cards on, each card 63 x 88 mm", { thing: "bedside table" }, desk);
    expect(r.set).toEqual({});
    expect(r.loose).toMatchObject([{ raw: "63 x 88 mm", theirs: true }]);
  });
  it("says so on the card when a number of theirs can't be seen in it", async () => {
    const g = design({ ...b, recipes: false, library: [desk], mind: { name: "Lost 3B", ask: async (q) => (q.id === "what" ? { thing: "bedside table", how: "furniture", works: "It stands by the bed." } : {}) } }, "a bedside table 50 cm wide for my 6 candlesticks");
    let p: Plan | null = null;
    for (;;) {
      const r = await g.next();
      if (r.done) {
        p = r.value;
        break;
      }
    }
    expect(p!.brief.musts.map((m) => `${m.id} ${m.value}`)).toEqual(["wide 500"]);
    expect(p!.brief.loose).toEqual(["6 candlesticks"]);
    expect(quick(p!, build(b.kernel, b.e, p!)).filter((c) => c.id.startsWith("loose-"))).toMatchObject([{ group: "asked", state: "warn", near: true, over: 0, name: 'You said "6 candlesticks"' }]);
  }, 120000);
});

describe("one that nobody could place", () => {
  const rack = (loose: string[], ask = "a hat rack to hold 8 hats"): Plan => ({ ...plan("rack", ask), brief: { musts: [], goals: [], loose } });
  it("is a warning on the card, and no fault in how it's put together", () => {
    const p = rack(["8 hats"]),
      c = quick(p, build(b.kernel, b.e, p)).filter((x) => x.id === "loose-0");
    expect(c).toMatchObject([{ name: 'You said "8 hats"', group: "asked", state: "warn", near: true, over: 0 }]);
    expect(misfit(c[0])).toBe(false);
  });
  it("isn't a warning when it changes nothing, or when it's there to be seen", () => {
    for (const p of [rack(["2 boys"], "a hat rack for my 2 boys"), rack(["18 mm"], "a rack out of 18 mm oak")]) {
      const made = build(b.kernel, b.e, p),
        there = made.m.items.some((i) => /\b18 mm|× 18\b/.test(i.size ?? ""));
      expect(quick(p, made).filter((x) => x.id.startsWith("loose-")).length, p.ask).toBe(p.brief.loose[0] === "18 mm" && !there ? 1 : 0);
    }
  });

  /** Somebody who gives this answer, and what they were shown. */
  const asks = (say: (q: Quiz) => Reply): { person: Person; shown: Quiz[] } => {
      const shown: Quiz[] = [];
      return {
        shown,
        person: async (q) => {
          shown.push(q);
          return say(q);
        },
      };
    },
    tap = (says: RegExp) => (q: Quiz) => ({ picks: [q.list.find((x) => says.test(x.says))!.id] });
  const changed = async (was: Plan, words: string, person: Person, mind: Mind = { ...nobody, name: "Lost 3B", ask: async () => ({}) }) => {
    const g = change({ ...b, mind, person }, was, words),
      l: Event[] = [];
    for (;;) {
      const r = await g.next();
      if (r.done) return { plan: r.value, l };
      l.push(r.value);
    }
  };
  it("gets one question, with this design's own settings as its answers", async () => {
    const who = asks(tap(/places/)),
      r = await changed(rack(["8 hats"]), "8 hats", who.person);
    expect(who.shown).toHaveLength(1);
    expect(who.shown[0].says).toBe('You said "8 hats". What is that about?');
    expect(who.shown[0].list.length).toBeLessThanOrEqual(5);
    expect(who.shown[0].list.at(-1)!.says).toBe("It doesn't matter for this");
    expect(who.shown[0].own).toBeTruthy();
    expect(knobs(r.plan!).find((k) => k.key === "count")!.now).toBe(8);
    expect(r.plan!.brief.loose).toEqual([]);
  }, 60000);
  it("goes away when it doesn't matter", async () => {
    const r = await changed(rack(["8 hats", "12 pairs"]), "8 hats", asks(tap(/doesn't matter/)).person);
    expect(r.plan!.brief.loose).toEqual(["12 pairs"]);
    expect(r.plan!.brief.musts).toEqual([]);
  }, 60000);
  it("can be put in their own words", async () => {
    const r = await changed(rack(["80"], "a hat rack, 80"), "80", asks(() => ({ picks: [], own: "it's 80 cm wide" })).person);
    expect(knobs(r.plan!).find((k) => k.key === "wide")!.now).toBe(800);
    expect(r.plan!.brief.loose).toEqual([]);
  }, 60000);
  it("stays as it was when they'd rather not say", async () => {
    const r = await changed(rack(["8 hats"]), "8 hats", asks(() => null).person);
    expect(r.plan).toBeNull();
  }, 60000);
});
