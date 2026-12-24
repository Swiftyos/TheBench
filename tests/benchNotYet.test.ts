// What the Bench says no to because it can't do it yet: a circuit on a board of its own, and what holds a baby. And what it draws but doesn't call finished: a gadget with nothing working in it.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { babyIn, babyOn, babyToo, between, circuitIn, noBaby, noCircuit, saidCircuit } from "../src/bench/studio/notyet";
import { atOnce, needsCircuit, plainly, route } from "../src/bench/studio/route";
import { planOf } from "../src/bench/studio/anything";
import { quick, sofar, worst } from "../src/bench/studio/checks";
import { fixes } from "../src/bench/studio/fixes";
import { doesIt, itDoes, judged, leftOut, madeOf, UNDONE, undone } from "../src/bench/studio/leftout";
import { build, withPart, type Plan } from "../src/bench/studio/plan";
import { decodePlan, encodePlan, sanitizePlan } from "../src/bench/studio/keep";
import { BARE, settleDown, trueLine } from "../src/bench/studio/studio";
import { UNWIRED, unwired } from "../src/bench/things/any/live";
import type { Kernel } from "../src/bench/geometry";
import type { Odds } from "../src/bench/studio/odds";
import type { Engine } from "../src/bench/sim/engine";
import type { Idea } from "../src/bench/things/any/way";
import { tools } from "./machineKit";

/** A pretend model: how sure it is that a wish is for a circuit, and that it's for a baby. It looks up each answer's letter, because they change places when it's asked the other way round. */
const thinks =
  (circuit: number, baby = 0): Odds =>
  async (q) => {
    const lines = q.messages[0].content.split("\n").filter((l) => /^[A-C]\. /.test(l)),
      [p, says] = q.id === "who" ? [baby, "A baby or a toddler."] : [circuit, "Only the electronics:"],
      rest = (1 - p) / (lines.length - 1);
    expect(lines.filter((l) => l.slice(3).startsWith(says))).toHaveLength(1);
    return Object.fromEntries(lines.map((l) => [l[0], l.slice(3).startsWith(says) ? p : rest]));
  };
const nobody = async () => {
    throw new Error("It shouldn't have asked");
  },
  says =
    (thing: string, how: string, works = "It does its job.") =>
    async () => ({ thing, how, works });

describe("a circuit on a board of its own", () => {
  it.each(["an LNA for my GPS antenna", "a dual-band GNSS LNA", "a motor driver board for a 24 V motor", "a buck converter from 12 V to 5 V", "a PCB for a temperature sensor", "a 2.4 GHz band-pass filter", "a balun for my dipole", "a low-pass filter for my 40 m transmitter"])("knows %s by its name", (w) =>
    expect(saidCircuit(w)).toBeTruthy(),
  );
  it.each(["a case for my motor driver", "a stand for my circuit board", "a GPS antenna with an LNA", "a yagi for 868 MHz", "a 433 MHz transmitter", "a water filter for camping", "a lamp that fades with a knob", "a bread board to cut cheese on"])("leaves %s alone", (w) => expect(saidCircuit(w)).toBeNull());
  it("says what a radio circuit takes besides, and offers no modules for either", () => {
    expect(saidCircuit("a GPS low noise amplifier")).toBe("radio");
    expect(noCircuit("radio")).toMatch(/gain, noise and stability/);
    expect(saidCircuit("a buck converter")).toBe("board");
    for (const k of ["radio", "board"] as const) expect(noCircuit(k)).toMatch(/modules wired together wouldn't/);
  });
  it("goes by the model when there is one, whatever the words say", async () => {
    const b = (p: number) => ({ odds: thinks(p) });
    expect(await circuitIn(b(0.9), "something to boost what my sensor says")).toBe("board");
    expect(await circuitIn(b(0.9), "something to boost what my aerial hears")).toBe("radio");
    expect(await circuitIn(b(0.1), "a PCB")).toBeNull();
  });
  it("doesn't ask about a cushion or a cake", async () => {
    const odds: Odds = async () => {
      throw new Error("asked");
    };
    for (const how of ["sewn", "food", "furniture"]) expect(await circuitIn({ odds }, "a thing", how)).toBeNull();
  });
  it("turns it down before anything is drawn, with a way on for somebody who meant a lamp", async () => {
    const r = await route("a dual-band GNSS LNA", { ask: says("GNSS LNA", "gadget"), odds: thinks(0.95), box: nobody as never });
    expect(r).toMatchObject({ to: "no", or: { sure: "thing" } });
    if (r.to !== "no") throw new Error();
    expect(await route("a dual-band GNSS LNA", { ask: says("GNSS LNA", "rigid"), odds: thinks(0.95), box: nobody as never, sure: [r.or!.sure] })).toMatchObject({ to: "studio" });
  });
  it("never sends what goes between an antenna and a radio to the antenna designer", async () => {
    for (const w of ["an LNA for my GPS antenna", "an antenna tuner", "a balun for my dipole"]) {
      expect(between(w), w).toBe(true);
      expect(plainly(w), w).toBeNull();
      expect(plainly(w, true)?.to, w).toBe("no");
      expect(plainly(w, true, ["thing"])?.to, w).toBe("studio");
    }
    expect(plainly("an antenna for my LoRa node")).toEqual({ to: "radio" });
    for (const w of ["a morse code beacon for 433 MHz", "a beacon on 868 MHz"]) expect(plainly(w), w).toEqual({ to: "radio" });
  });
  it("goes by names alone when nobody can be asked", async () => {
    const box = async () => ({ reach: "part", by: "m" }) as never;
    expect((await route("a motor driver", { ask: says("motor driver", "gadget"), box })).to).toBe("no");
    expect((await route("a night light", { ask: says("night light", "gadget"), box })).to).toBe("studio");
  });
  it("lets a finished thing through without a word", async () => expect(await route("a wooden stool", { ask: says("wooden stool", "rigid"), odds: thinks(0.05), box: nobody as never })).toMatchObject({ to: "studio" }));
});

describe("what holds a baby", () => {
  it.each([
    ["a high chair for my 8 month old", ""],
    ["a cot for our new baby", "baby cot"],
    ["a stair gate, our toddler is crawling", "stair gate"],
    ["a changing table for the nursery, baby due in May", "changing table"],
    ["a car seat for my 6 year old", "car seat"],
    ["a seat for my bike for my daughter", "child bike seat"],
  ])("is sure about %s", (w, thing) => expect(babyIn(w, thing)).toBe("sure"));
  it.each([
    ["a high chair", ""],
    ["a crib", ""],
    ["somewhere safe for our little one to sit while we eat", "floor seat"],
    ["a cot for Molly", "cot"],
    ["a rail for the side of the bed, he's not quite two", "bed rail"],
    ["bars for the balcony so the baby can't get through", "balcony bars"],
  ])("asks about %s", (w, thing) => expect(babyIn(w, thing)).toBe("maybe"));
  it.each([
    ["a cot for my dog", "dog cot"],
    ["a doll's cot", "doll cot"],
    ["a cradle for my phone", "phone cradle"],
    ["a camp cot", "camp cot"],
    ["a Newton's cradle", "Newton's cradle"],
    ["a high chair for the breakfast bar", "bar chair"],
    ["a toy train for my baby", "toy train"],
    ["a chair", "chair"],
    ["a bed for my 9 year old", "bed"],
    ["a baby shower banner", "banner"],
    ["a swing for my toddler", "toddler swing"],
    ["a night light for the baby's room", "night light"],
    ["a car seat cover", "car seat cover"],
    ["a car seat for my 6 year old van", "car seat"],
    ["a bike seat for my 12 year old bike", "bike seat"],
  ])("leaves %s alone", (w, thing) => expect(babyIn(w, thing)).toBeNull());
  it("takes somebody's word for who it's for", () => {
    expect(babyIn("a high chair", "high chair", "my husband, he's tall")).toBeNull();
    expect(babyIn("a high chair", "high chair", "a boy of 14 months old")).toBe("sure");
    expect(babyIn("a high chair", "high chair", "my son")).toBe("maybe");
    expect(babyIn("a high chair", "high chair", "my son, he's seven years old")).toBeNull();
    expect(babyIn("a booster seat", "booster seat", "my son, he's seven years old")).toBe("sure");
  });
  it("names the standard that a bought one is made to", () => {
    expect(noBaby("a crib")).toMatch(/EN 716, or 16 CFR 1219/);
    expect(noBaby("somewhere to eat", "baby high chair")).toMatch(/EN 14988, or 16 CFR 1231/);
    expect(noBaby("a car seat for my son")).toMatch(/UN R129, or FMVSS 213/);
    expect(noBaby("a rail for her bed")).toMatch(/standard instead\.$/);
  });
  it("goes by what the model called it, and asks before it turns anything down that may be for somebody else", async () => {
    const sure = await route("a cot for our new baby", { ask: nobody, box: nobody as never });
    expect(sure).toMatchObject({ to: "no" });
    expect(sure).not.toHaveProperty("or");
    const ask = says("high chair", "furniture"),
      maybe = await route("something so Sam can sit up at the table with us", { ask, box: nobody as never });
    expect(maybe).toMatchObject({ to: "no", or: { sure: "grown" } });
    expect(await route("something so Sam can sit up at the table with us", { ask, box: nobody as never, sure: ["grown"] })).toMatchObject({ to: "studio" });
  });
});

describe("what holds a baby, in words no list has", () => {
  const warm = "a warm box for premature babies that runs off a 12 volt battery",
    go = (words: string, odds: Odds, how = "rigid", sure: ("thing" | "grown")[] = []) => route(words, { ask: says("warm box", how), odds, box: nobody as never, sure });
  it("is for the small model to hear, and a fair chance is enough to ask", async () => {
    for (const p of [0.95, 0.35, 0.2, 0]) {
      expect(await babyOn({ odds: thinks(0, p) }, warm)).toBeCloseTo(p);
      expect((await go(warm, thinks(0, p))).to, String(p)).toBe(p >= 0.3 ? "no" : "studio");
    }
  });
  it("gets a no with a button, and pressing it goes on", async () => {
    expect(babyIn(warm, "warm box")).toBeNull();
    const r = await go(warm, thinks(0, 0.9));
    expect(r).toMatchObject({ to: "no", or: { says: "It isn't for a small child", sure: "grown" } });
    expect(await go(warm, thinks(0, 0.9), "rigid", ["grown"])).toMatchObject({ to: "studio" });
  });
  it("is asked about too when their own words already say what sort of thing it is", async () => {
    const chair = "a bench with a harness for my twins, who can't sit by themselves yet";
    expect(await go(chair, thinks(0, 0.9))).toMatchObject({ to: "no", or: { sure: "grown" } });
    expect(await go("a bench for the hall", thinks(0, 0.02))).toMatchObject({ to: "studio" });
    expect(await go("a robot cradle for our newborn", thinks(0, 0.9))).toMatchObject({ to: "no" });
    expect(await go("a robot dog", nobody)).toMatchObject({ to: "studio" });
  });
  it("is never passed by just because their words say what sort of thing it is", () => {
    // The page took "chair" as settled and never got as far as asking. Only without a model do the names have to do.
    for (const w of ["a baby high chair", "a bench with a harness for my twins, who can't sit by themselves yet", "a stool"]) expect(atOnce(w), w).toBeNull();
    expect(atOnce("a baby high chair", true)?.to).toBe("no");
    expect(atOnce("a stool", true)?.to).toBe("studio");
    expect(atOnce("a microwave")?.to).toBe("no");
    expect(atOnce("an antenna for my LoRa node")?.to).toBe("radio");
    expect(readFileSync(new URL("../src/bench/Bench.tsx", import.meta.url), "utf8")).not.toMatch(/\bplainly\(/);
  });
  it("is asked about for things to ride or climb on, which the model thinks hold nobody", async () => {
    for (const w of ["a go-kart for my toddler", "an electric scooter for my 2 year old", "a balance bike for my 18 month old", "a hoverboard for a toddler", "a rocking horse for my 1 year old", "a climbing frame for our toddler"]) {
      expect(babyIn(w), w).toBe("maybe");
      expect(await go(w, thinks(0, 0.02)), w).toMatchObject({ to: "no", or: { sure: "grown" } });
    }
    for (const w of ["a go-kart", "a go-kart for my 9 year old", "a toy car for my toddler", "a skateboard for my son", "a swing for my kids", "a robot that follows my toddler"]) expect(babyIn(w), w).toBeNull();
  });
  it("is heard in what somebody says about a design they have already", () => {
    for (const w of [
      "make it a high chair for my baby",
      "turn it into a high chair for my baby",
      "turn it into a baby's high chair",
      "make it a cot",
      "turn this into a crib for our newborn",
      "add a harness so my baby can sit in it",
      "change it to a baby walker",
      "add bars so the baby can't fall out",
      "I want it to be a stair gate for my toddler",
    ])
      expect(babyToo(w), w).toContain("The Bench can't check");
    for (const w of ["make it red", "make it a phone cradle", "turn it into a dog's bed", "make the seat lower for my 6 year old", "make it look like a baby elephant", "make it 20 cm taller", "turn it into a chair for my gran"]) expect(babyToo(w), w).toBeUndefined();
    expect(babyToo("make it a high chair for my baby")).not.toContain("If it isn't");
    expect(babyToo("make it a cot")).toContain("say who or what it's for");
  });
  it("isn't asked about things nobody lies in", async () => {
    for (const how of ["food", "mix", "photo", "paper", "instrument"]) expect(await babyOn({ odds: nobody }, "carrot puree for the baby", how)).toBe(0);
  });
  it("leaves no button only when the names and the model agree", async () => {
    const cot = "a cot for our baby";
    expect(babyIn(cot)).toBe("sure");
    expect(await go(cot, thinks(0, 0.9))).not.toHaveProperty("or");
    expect(await go(cot, thinks(0, 0.1))).toMatchObject({ to: "no", or: { sure: "grown" } });
  });
  it("falls back on the names when the model breaks", async () => {
    expect(await go(warm, nobody)).toMatchObject({ to: "studio" });
    expect(await go("a cot for our baby", nobody)).toMatchObject({ to: "no" });
  });
});

describe("a drawn gadget", () => {
  it("knows what needs a circuit from what only holds one", () => {
    const q = (ask: string, thing: string, how: string, works: string) => needsCircuit(ask, { thing, how, works });
    expect(q("a night light", "night light", "gadget", "It glows softly in the dark.")).toBe(true);
    expect(q("a phone stand", "phone stand", "gadget", "It holds a phone upright.")).toBe(false);
    expect(q("a case for my Arduino", "Arduino case", "gadget", "It keeps the board safe.")).toBe(false);
    expect(q("a box that beeps when the post comes", "post alarm box", "gadget", "A switch in the lid beeps when it opens.")).toBe(true);
    expect(q("a pull-along duck", "pull-along duck", "machine", "Its wheels turn as it's pulled.")).toBe(false);
    expect(q("a motorised curtain", "curtain opener", "machine", "A motor winds the cord.")).toBe(true);
    expect(q("a water bottle", "water bottle", "rigid", "It holds water.")).toBe(false);
  });
  it("says what's in the drawing and what nobody has worked out", () => {
    expect(unwired(true, [])?.detail).toMatch(/only its outside/);
    expect(unwired(false, ["microcontroller board", "LED 1", "LED 2", "hinge"])?.detail).toBe("The drawing shows where a microcontroller board and an led go. The Bench hasn't worked out how they're wired together, or its program, so it won't do its job yet.");
  });
  it("leaves whole units that work as they're sold alone, and one motor that belongs to somebody's saw", () => {
    for (const l of [["clock movement"], ["light bulb", "bulb holder", "switch"], ["saw motor"], ["hinge", "wheel"]]) expect(unwired(false, l), l.join()).toBeNull();
    expect(unwired(true, ["bulb holder", "light bulb"])).toBeNull();
  });
  let k: Kernel, e: Engine;
  beforeAll(async () => {
    ({ k, e } = await tools());
  });
  const idea = (o: Partial<Idea>): Idea => ({
    name: "Box",
    ask: "a door alarm",
    thing: "door alarm",
    works: "It beeps when the door opens.",
    way: "case",
    of: "printed plastic",
    W: [60, 90, 30],
    where: "desk",
    parts: [
      { name: "case", of: "printed plastic" },
      { name: "lid", of: "printed plastic" },
    ],
    ...o,
  });
  it("is never called finished, and no change of size is offered for it", () => {
    const p = planOf("a door alarm", idea({ electric: true })),
      b = build(k, e, p),
      cs = quick(p, b),
      gap = cs.find((c) => c.name === UNWIRED)!;
    expect(gap).toMatchObject({ state: "stop", open: true });
    expect(worst(cs)).toBe("stop");
    expect(sofar(cs)).not.toBe("stop");
    expect(fixes(k, e, p, { made: b, checks: cs })).toEqual([]);
  });
  it("still knows it after it's been sent to somebody", async () => {
    const p = planOf("a door alarm", idea({ electric: true })),
      q = await decodePlan(await encodePlan(p));
    expect((q as typeof p).made?.electric).toBe(true);
    expect(planOf("a tray", idea({})).made?.electric).toBeUndefined();
  });
});

describe("a machine that doesn't do what was asked", () => {
  const plan = (ask: string, sort: Plan["sort"], way: string, extras: Plan["extras"] = [], blurb = ""): Plan => ({
      v: 1,
      ask,
      name: "Bot",
      blurb,
      sort,
      way,
      extras,
      works: "",
      tune: {},
      locked: [],
      look: { ...BARE, label: "" },
      brief: { musts: [], goals: [], loose: [] },
      log: [],
    }),
    waters = () => plan("a robot that waters my plants", "robot", "two wheels", ["lights"], "Looks after every plant in the house.");
  /** A pretend model that's this sure the machine does it. */
  const sure = (yes: number, no = 1 - yes) => ({ name: "small", ask: nobody, odds: (async () => ({ yes, no })) as Odds });
  let k: Kernel, e: Engine;
  beforeAll(async () => {
    ({ k, e } = await tools());
  });

  it("is told so in plain words, with what's missing", async () => {
    const p = await judged({ mind: sure(0.02) }, waters());
    expect(p.brief.undone).toEqual({ way: "two wheels", extras: ["lights"] });
    expect(undone(p)).toBe("You asked for \"a robot that waters my plants\". This is a small robot on two wheels, and nothing on it does that job. What's missing, and can't be added yet: pumps water.");
  });
  it("is never called finished, and nothing is tried to mend it", async () => {
    const p = await judged({ mind: sure(0.02) }, waters()),
      cs = quick(p, build(k, e, p));
    expect(cs.find((c) => c.name === UNDONE)).toMatchObject({ state: "stop", open: true, group: "asked" });
    expect(worst(cs)).toBe("stop");
    expect(sofar(cs)).not.toBe("stop");
    const seen: string[] = [];
    for await (const x of settleDown({ kernel: k, e, mind: sure(0.02), improve: false }, p)) {
      seen.push(x.kind === "busy" ? x.says : x.kind);
      if (x.kind === "done") expect(x.state).toBe("stop");
    }
    expect(seen.at(-1)).toBe("done");
    expect(seen.join()).not.toMatch(/Looking for a way round|settled/);
  });
  it("doesn't keep a line under its name that says it does", async () => {
    const p = waters(),
      b = build(k, e, p);
    expect(trueLine(p, b)).toBe(p.blurb);
    const q = await judged({ mind: sure(0.02) }, p);
    expect(trueLine(q, b)).not.toMatch(/plant/i);
  });
  it("is an open question again once it gets another part or becomes another kind", async () => {
    const p = await judged({ mind: sure(0.02) }, waters());
    expect(undone(withPart(p, "camera", true))).toBeNull();
    expect(undone({ ...p, way: "tracks" })).toBeNull();
    expect(undone(withPart(p, "lights", false))).toBeTruthy();
  });
  it("is left alone when the model says it does, isn't sure, says neither or breaks", async () => {
    const broken = {
        name: "small",
        ask: nobody,
        odds: (async () => {
          throw new Error("The model's server answered 500.");
        }) as Odds,
      },
      deaf = { name: "small", ask: nobody, odds: (async () => ({})) as Odds };
    for (const mind of [sure(0.98), sure(0.3), sure(0.02, 0.03), deaf, broken]) expect((await judged({ mind }, waters())).brief.undone).toBeUndefined();
  });
  it("isn't asked of a model that can't say how sure it is, or about a recipe", async () => {
    expect((await judged({ mind: { ask: nobody } }, waters())).brief.undone).toBeUndefined();
    expect((await judged({ mind: sure(0) }, plan("a bird table", "thing", "birdtable"))).brief.undone).toBeUndefined();
  });
  it("stops when the person does", async () => {
    const stop = new AbortController();
    stop.abort();
    const mind = {
      ask: nobody,
      odds: (async () => {
        throw new Error("Stopped");
      }) as Odds,
    };
    await expect(judged({ mind, signal: stop.signal }, waters())).rejects.toThrow("Stopped");
  });
  it("asks about the machine as it is, both ways round", async () => {
    const asked: string[] = [];
    await doesIt(
      {
        odds: async (q) => {
          asked.push(q.messages[0].content);
          expect(q.messages.at(-1)!.content).toBe(`They want: "a robot that waters my plants"\nThe machine: ${madeOf(waters())}\nThe answer:`);
          return { yes: 1 };
        },
      },
      "a robot that waters my plants",
      waters(),
    );
    expect(asked.map((x) => /\nyes:[^\n]*\nno:/.test(x)).sort()).toEqual([false, true]);
    expect(madeOf(waters())).toMatch(/^a small robot on two wheels\. Two driven wheels.*Fitted with: lights\.$/);
  });
  it("is still known after it's been kept or sent, and nobody can hide junk in it", async () => {
    const p = await judged({ mind: sure(0.02) }, waters());
    expect((await decodePlan(await encodePlan(p)))!.brief.undone).toEqual(p.brief.undone);
    expect(sanitizePlan({ ...p, brief: { ...p.brief, undone: { way: "two wheels", extras: ["lights", "constructor", 7] } } })!.brief.undone).toEqual({ way: "two wheels", extras: ["lights"] });
    expect(sanitizePlan(waters())!.brief).not.toHaveProperty("undone");
  });
  it("is the person's to say: when they say it does, that's that", async () => {
    const p = itDoes(await judged({ mind: sure(0.02) }, waters()));
    expect(undone(p)).toBeNull();
    expect(p.log.at(-1)).toMatchObject({ who: "you", because: "You said so" });
  });
  it("knows which parts a kind has no place for", () => {
    expect(leftOut(waters())).toEqual(["pump"]);
    expect(leftOut(plan("a drone that waters my roof garden", "aircraft", "drone"))).toEqual([]);
    expect(leftOut(plan("a machine that sorts screws by size", "handler", "belt"))).toEqual([]);
  });
  it("doesn't let a bed for one say it sleeps two", () => {
    const p = plan("a bunk bed for two children", "thing", "trestle", [], "Provides two sleeping places with slatted support."),
      q: Plan = { ...p, tune: { kind: "bed", high: true } },
      b = build(k, e, q);
    expect(quick(q, b).find((c) => /sleep two/.test(c.name))).toMatchObject({ state: "warn", near: true });
    expect(trueLine(q, b)).not.toMatch(/two sleeping/);
    expect(trueLine({ ...q, ask: "a high bed for my daughter", blurb: "A bed up high, with a guard all round." }, b)).toMatch(/guard all round/);
  });
});
