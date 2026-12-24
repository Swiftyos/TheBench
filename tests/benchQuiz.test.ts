// Questions with answers to tap: which ones get asked, what happens to the answer, and that nobody has to answer.
import { beforeAll, describe, expect, it } from "vitest";
import { amounts } from "../src/bench/studio/brief";
import { change } from "../src/bench/studio/change";
import { babyToo } from "../src/bench/studio/notyet";
import type { Pick } from "../src/bench/studio/odds";
import type { Plan } from "../src/bench/studio/plan";
import { ASKS, joined, type Kind, nouns, type Person, type Quiz, quizFor, said, whole } from "../src/bench/studio/quiz";
import { type Bench, design, type Event } from "../src/bench/studio/studio";
import { longSaid } from "../src/bench/studio/ways";
import { tools } from "./machineKit";

/** A model that takes every wish for this kind of thing, thinks this is what's missing, and is this sure of both. */
const mind = (kind: Kind, about = "none", sure = 0.9, many = "some") => {
  const seen: string[] = [];
  return {
    name: "pretend",
    seen,
    ask: async (): Promise<Record<string, unknown>> => {
      throw new Error("Nobody to ask");
    },
    odds: async (q: Pick): Promise<Record<string, number>> => {
      seen.push(q.id);
      return q.id === "kind" ? { [kind]: sure } : q.id === `ask-${kind}` ? { [about]: sure } : q.id === "many" ? { [many]: 0.9 } : q.id === "holds" ? { [q.marks[0]]: 0.9 } : {};
    },
  };
};
const quiz: Quiz = { id: "open", says: "What will stand on it?", list: ["for shoes", "for keys", "for books"].map((says, i) => ({ id: String(i), says })), own: "Or say it" };
const says = async (ask: string, ...m: Parameters<typeof mind>) => (await quizFor(mind(...m), ask))?.says ?? null;

describe("which questions get asked", () => {
  it("asks what the kind of thing leaves open", async () => {
    for (const [ask, kind, about, question] of [
      ["a sledge", "body", "rides", "Who is it for?"],
      ["a picnic table", "seats", "people", "How many people is it for?"],
      ["a ramp for the front door step", "fits", "step", "How high is the step?"],
      ["a buckle for my belt", "fits", "strap", "How wide is the strap?"],
      ["a trolley", "heavy", "moves", "How much weight does it have to take?"],
      ["a planter for herbs", "either", "pots", "Where will it live?"],
      ["lights for the stairs", "acts", "light", "What should switch it on?"],
      ["something that waters my houseplants", "acts", "plants", "How many plants should it water?"],
      ["a wardrobe", "fills", "room", "How wide is the space for it?"],
      ["a bed for my dog", "pet", "pet", "How big is your dog?"],
      ["a coop for our hens", "pet", "pet", "How many hens is it for?"],
      ["a rack for my mugs", "rack", "several", "How many mugs should it hold?"],
    ] as const)
      expect(await says(ask, kind, about), ask).toBe(question);
  });
  it("asks nothing when it's an ordinary thing, when nothing's missing, or when it isn't sure", async () => {
    expect(await says("a kalimba", "other")).toBeNull();
    expect(await says("a necklace", "body", "carries")).toBeNull();
    expect(await says("a case for my phone", "fits", "none")).toBeNull();
    expect(await says("a sledge", "body", "rides", 0.5)).toBeNull();
  });
  it("leaves somebody alone who gave a number or said a lot, without troubling the model", async () => {
    const m = mind("rack", "several");
    for (const x of ["a shoe rack for 12 pairs", "a rack for two bikes", "a shelf 60 cm wide for my cookbooks", `a rack ${"that's really very nice ".repeat(6)}for my mugs`]) expect(await quizFor(m, x), x).toBeNull();
    expect(m.seen).toEqual([]);
  });
  it("doesn't ask what they've said already", async () => {
    expect(await says("a sledge for my little brother", "body", "rides")).toBeNull();
    expect(await says("a planter for the balcony", "either", "pots")).toBeNull();
    expect(await says("lights that come on when I open the shed", "acts", "light")).toBeNull();
    expect(await says("a bed for my labrador, he's a lovely dog", "pet", "pet")).toBeNull();
  });
  it("only asks for a measurement that the wish has something to do with, whatever the model thinks", async () => {
    expect(await says("a bracket for a hanging basket", "fits", "screen")).toBeNull();
    expect(await says("a bracket for my telly", "fits", "screen")).toBe("How big is the screen?");
    expect(await says("a clothes rail", "fits", "bar")).toBeNull();
    expect(await says("a cup holder for my pushchair", "fits", "bar")).toBe("How thick is the bar it goes on?");
    expect(await says("a wheel for my hamster", "body", "rides")).toBeNull();
    expect(await says("a tea cart", "body", "rides")).toBeNull();
    expect(await says("a go cart", "body", "rides")).toBe("Who is it for?");
    expect(await says("a cat door for the kitchen", "fits", "opening")).toBeNull();
    /* The same question about another sort of thing has other sizes. */ expect(await says("a wheel for my barrow", "fits", "shaft")).toBe("How thick is the axle it goes on?");
    expect(await says("a ramp so the dog can get in the car", "fits", "step")).toBe("How high does it have to reach?");
  });
  it("asks how big a pet is only when they come in sizes", async () => {
    for (const x of ["a bed for my cat", "a house for a hedgehog"]) expect(await says(x, "pet", "pet"), x).toBeNull();
  });
  it("asks how long they're away for when it has to manage by itself", async () => {
    expect(await says("something to water my tomatoes while we're on holiday", "other")).toBe("How long are you away?");
    expect(await says("something to feed the fish while I'm away for a week", "other")).toBeNull();
    expect(await says("a bag for when I'm on holiday", "other")).toBeNull();
  });
  it("goes on without one when the model breaks down or can't say how sure it is", async () => {
    const m = mind("body", "rides");
    expect(await quizFor({ ...m, odds: async () => Promise.reject(new Error("gone")) }, "a sledge")).toBeNull();
    expect(await quizFor({ ask: m.ask }, "a sledge")).toBeNull();
  });
});

describe("how many it holds", () => {
  it("finds what goes in it among their own words", () => {
    for (const [ask, what] of [
      ["bike rack for the shed wall", "bike"],
      ["a bookcase", "book"],
      ["a wine glass rack", "wine glass"],
      ["a display case for my model cars", "model car"],
      ["place to keep all our wellies", "welly"],
      ["something to hold my skis against the garage wall", "ski"],
      ["a rack for the kids' scooters", "scooter"],
    ])
      expect(nouns(ask).list, ask).toEqual([what]);
    /* A crate for beer isn't for keeping crates in, and nobody can count what isn't there. */ for (const x of ["a beer crate", "a roof rack", "a drying rack", "a wooden shelf", "greenhouse shelves"]) expect(nouns(x).list, x).toEqual([]);
  });
  it("offers numbers that suit the size of them, in words people use", async () => {
    const list = async (ask: string, many: string) => (await quizFor(mind("rack", "several", 0.9, many), ask))?.list.map((x) => x.says);
    expect(await list("a bike rack", "few")).toEqual(["to hold one bike", "to hold 2 bikes", "to hold 4 bikes"]);
    expect(await list("a ski rack", "few")).toEqual(["to hold one pair of skis", "to hold 2 pairs of skis", "to hold 4 pairs of skis"]);
    expect(await list("a wine rack", "some")).toEqual(["to hold 4 bottles of wine", "to hold 8 bottles of wine", "to hold 12 bottles of wine"]);
    expect(await list("a garage for my toy cars", "few")).toEqual(["to hold 10 toy cars", "to hold 20 toy cars", "to hold 40 toy cars"]);
    expect(await list("a rack for my tools", "some")).toBeUndefined();
  });
});

describe("the questions themselves", () => {
  it("can be read at a glance, and never ask about tools, colours, money or skill", () => {
    for (const [id, a] of Object.entries(ASKS)) {
      expect(a.says, id).toMatch(/^[A-Z].*\?$/);
      expect(a.says.split(" ").length, id).toBeLessThanOrEqual(10);
      expect(new Set(a.list).size, id).toBe(3);
      for (const x of a.list) expect(x.length, x).toBeLessThanOrEqual(60);
      expect(`${a.says} ${a.list.join(" ")}`, id).not.toMatch(/\b(tools?|colou?rs?|name|budget|cost|price|money|skill|beginner|materials?|printer|solder\w*)\b/i);
    }
  });
  it("have answers that code reads the way they were meant", () => {
    const high = (ask: string, a: string) => longSaid(joined(ask, a));
    expect(high("a ramp for the front step", ASKS.step.list[1])).toEqual([{ mm: 120, along: 2 }]);
    expect(high("a gate for the side of the house", ASKS.opening.list[1])).toEqual([{ mm: 800, along: 1 }]);
    expect(high("a bookcase", ASKS.room.list[1])).toEqual([{ mm: 1000, along: 1 }]);
    /* How thick the pin is says nothing about how big the knob is. */ for (const x of [...ASKS.shaft.list, ...ASKS.axle.list, ...ASKS.bar.list]) expect(high("a new knob", x), x).toEqual([]);
    expect(amounts(joined("a trolley", ASKS.weight.list[1])).filter((a) => a.dim === "mass")).toMatchObject([{ value: 25 }]);
    expect(amounts(joined("something to water my pots", ASKS.plants.list[1]))).toMatchObject([{ dim: "count", value: 8 }]);
    expect(amounts("a wine rack, to hold 8 bottles of wine")).toMatchObject([{ dim: "count", value: 8 }]);
  });
});

describe("the answer", () => {
  it("is what they tapped, what they typed, or both", () => {
    expect(said(quiz, { picks: ["0"] })).toBe("for shoes");
    expect(said({ ...quiz, many: true }, { picks: ["2", "0"] })).toBe("for shoes and for books");
    expect(said({ ...quiz, many: true }, { picks: ["0", "1"], own: " my  hats. " })).toBe("for shoes, for keys and my hats");
    /* Typing one's own is a choice too, so with only one to pick it takes the place of the others. */ expect(said(quiz, { picks: ["0"], own: "for my hats" })).toBe("for my hats");
  });
  it("is nothing when they leave it to the Bench, or when it was never on the list", () => {
    for (const r of [null, { picks: [] }, { picks: ["7"] }, { picks: [], own: "  " }]) expect(said(quiz, r)).toBe("");
  });
  it("goes on the end of the wish", () => {
    expect(joined("a shelf for my hallway.", "for shoes")).toBe("a shelf for my hallway, for shoes");
  });
});

describe("a number typed on its own", () => {
  const ask = (says: string[], like: string) => ({ list: says.map((x, i) => ({ id: String(i), says: x })), own: `Or type your own, like: ${like}` }),
    hats = ask(["to hold 4 hats", "to hold 8 hats", "to hold 12 hats"], "to hold 10 hats"),
    gap = ask(["for a gap 2 mm high, like a coin", "for a gap 7 mm high, like a pencil", "for a gap 15 mm high, like a finger"], "for a gap 3 mm high"),
    who = ask(["for a child about 6 years old", "for a teenager about 13 years old", "for an adult"], "for a 9 year old");
  it("gets the question's words back round it", () => {
    expect(whole(hats, "seven, and one is a top hat")).toBe("to hold 7 hats, and one is a top hat");
    expect(whole(hats, "about 20")).toBe("to hold 20 hats");
    expect(whole(hats, "a dozen")).toBe("to hold 12 hats");
    expect(whole(gap, "9")).toBe("for a gap 9 mm high");
    expect(whole(gap, "1.5 cm")).toBe("for a gap 1.5 cm high");
    expect(whole(gap, "4mm I think")).toBe("for a gap 4 mm high I think");
    expect(whole(who, "11")).toBe("for a 11 year old");
    expect(whole(ask([...ASKS.mattress.list], ASKS.mattress.like), "100 cm")).toBe("for a mattress 100 cm wide");
    /* Whichever question it is, the number they typed is in the answer. */ for (const q of Object.values(ASKS)) if (/\d/.test(q.like)) expect(whole(ask([...q.list], q.like), "17"), q.says).toMatch(/^(?!17$).*\b17\b/);
  });
  it("leaves every other answer as it is", () => {
    for (const t of ["7 hats and a scarf", "my nan, she's 81", "for heavy books", "one of those big ones", "whatever fits", "the 7 I have now", "10 by 20 cm"]) expect(whole(hats, t)).toBe(t);
  });
  it("is read as an amount of that thing", () => expect(amounts(joined("a hat rack", whole(hats, "seven")))[0]).toMatchObject({ value: 7, dim: "count", noun: "hats" }));
});

describe("a design with somebody to ask", () => {
  let b: Bench;
  beforeAll(async () => {
    const { k, e } = await tools();
    b = { kernel: k, e, mind: mind("fills", "room"), improve: false };
  });
  const all = async (g: AsyncGenerator<Event, Plan | null>) => {
    const l: Event[] = [];
    for (;;) {
      const r = await g.next();
      if (r.done) return { l, plan: r.value };
      l.push(r.value);
    }
  };
  const asked: Quiz[] = [],
    person =
      (own: string | null): Person =>
      async (q) => {
        asked.push(q);
        return own === null ? null : { picks: [], own };
      };
  it("asks once, and designs with the answer as part of the wish", async () => {
    asked.length = 0;
    const r = await all(design({ ...b, person: person("for heavy books") }, "a bookcase"));
    expect(asked).toHaveLength(1);
    expect(r.plan?.ask).toBe("a bookcase, for heavy books");
    expect(r.plan?.log[0]).toMatchObject({ who: "you", what: "How wide is the space for it?", pick: "for heavy books" });
  }, 120000);
  it("goes on by itself when they leave it to the Bench", async () => {
    asked.length = 0;
    const r = await all(design({ ...b, person: person(null) }, "a bookcase"));
    expect(asked).toHaveLength(1);
    expect(r.plan?.ask).toBe("a bookcase");
    expect(r.plan?.log.some((x) => x.what === "How wide is the space for it?")).toBe(false);
  }, 120000);
  it("checks what they typed for danger, like any wish", async () => {
    const r = await all(design({ ...b, person: person("for my gunpowder and fireworks") }, "a bookcase"));
    expect(r.plan).toBeNull();
    expect(r.l.at(-1)?.kind).toBe("refused");
  }, 120000);
  it("turns it down once they say it's for a baby", async () => {
    asked.length = 0;
    const r = await all(design({ ...b, mind: mind("body", "rides"), person: person("my baby, she's ten months") }, "a scooter"));
    expect(asked[0]?.says).toBe("Who is it for?");
    expect(r.plan).toBeNull();
    expect((r.l.at(-1) as { says: string }).says).toMatch(/hold a baby or a small child/);
    /* And one that's there already. */ const chair = (await all(design(b, "a chair"))).plan!;
    for (const t of ["it's for my toddler", "make it smaller, my baby will sit on it"]) {
      const c = await all(change(b, chair, t));
      expect(c.plan, t).toBeNull();
      expect((c.l.at(-1) as { says: string }).says, t).toMatch(/hold a baby or a small child/);
    }
    /* Said about somebody older, or about something nobody gets into, it goes on as ever. */ expect(babyToo("it's for my daughter, she's nine", "a chair")).toBeUndefined();
    expect(babyToo("it's for my baby's room", "a bookcase")).toBeUndefined();
    expect(babyToo("make it blue", "a chair for the baby's room")).toBeUndefined();
  }, 120000);
  it("asks nobody when nobody's there, and nothing about what it can't make", async () => {
    const m = mind("fills", "room");
    expect((await all(design({ ...b, mind: m }, "a bookcase"))).plan?.ask).toBe("a bookcase");
    expect(m.seen).not.toContain("kind");
    asked.length = 0;
    expect((await all(design({ ...b, person: person("x") }, "a pipe bomb"))).l.at(-1)?.kind).toBe("refused");
    expect(asked).toHaveLength(0);
  }, 120000);
});
