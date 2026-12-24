// Questions with answers to tap: which ones get asked, what happens to the answer, and that nobody has to answer.
import { beforeAll, describe, expect, it } from "vitest";
import type { Question } from "../src/bench/machine/blocks/interview";
import type { Pick } from "../src/bench/studio/odds";
import type { Plan } from "../src/bench/studio/plan";
import { details, joined, type Person, type Quiz, quizFor, said, sound } from "../src/bench/studio/quiz";
import { type Bench, design, type Event } from "../src/bench/studio/studio";
import { tools } from "./machineKit";

const WROTE = { question: "What will stand on it?", answers: ["for shoes", "for keys and post", "for heavy books"], several: true };
/** A model that finds this missing, writes this, and is this sure that it isn't worth asking. */
const mind = (gap: string, wrote: Record<string, unknown> = WROTE, known = 0) => {
  const seen: string[] = [];
  return {
    name: "pretend",
    seen,
    ask: async (q: Question): Promise<Record<string, unknown>> => {
      seen.push(q.id);
      if (q.id === "open") return wrote;
      throw new Error("Nobody to ask");
    },
    odds: async (q: Pick): Promise<Record<string, number>> => (q.id === "gap" ? { [gap]: 0.8 } : q.id === "worth" ? { ask: 1 - known, skip: known } : {}),
  };
};
const quiz: Quiz = { id: "open", says: "What will stand on it?", list: ["for shoes", "for keys", "for books"].map((says, i) => ({ id: String(i), says })), own: "Or say it" };

describe("which questions get asked", () => {
  it("asks about what's missing", async () => {
    expect(await quizFor(mind("load"), "a shelf")).toMatchObject({ says: "What will stand on it?", many: true, list: [{ says: "for shoes" }, { says: "for keys and post" }, { says: "for heavy books" }] });
  });
  it("leaves somebody alone who has said a lot already, without troubling the model", async () => {
    const m = mind("load");
    for (const x of ["a shelf 60 cm wide for my cookbooks", "a buzzer that goes off when the freezer door is left open", "a planter box 80 cm long for tomatoes", "a trebuchet that throws a ping pong ball 6 metres"]) expect(await quizFor(m, x), x).toBeNull();
    expect(m.seen).toEqual([]);
    expect(["a shelf", "a lamp", "a kennel for my dog", "something that tells me when the post has come", "Make me a gadget for my bike"].map(details)).toEqual([0, 0, 1, 1, 0]);
  });
  it("doesn't ask what they've said already, or what isn't worth asking", async () => {
    expect(await quizFor(mind("load", WROTE, 0.9), "a shelf")).toBeNull();
    expect(sound("a shelf for shoes", WROTE)).toBeNull();
  });
  it("never asks about tools, colours or money, which have places of their own", () => {
    for (const question of ["Which tools do you have?", "What colour should it be?", "How much may it cost?", "What's your budget?", "Do you have a 3D printer?"]) expect(sound("a shelf", { ...WROTE, question }), question).toBeNull();
  });
  it("drops one that nobody could answer at a glance", () => {
    for (const x of [{ question: "" }, { question: "Tell me more." }, { answers: ["for shoes"] }, { answers: ["for shoes", "For shoes.", "for shoes!"] }, { answers: "for shoes" }, { question: `What ${"very ".repeat(12)}big thing?` }]) expect(sound("a shelf", { ...WROTE, ...x }), JSON.stringify(x)).toBeNull();
  });
  it("goes on without one when the model breaks down or can't say how sure it is", async () => {
    expect(await quizFor({ ...mind("load"), ask: async () => Promise.reject(new Error("gone")) }, "a shelf")).toBeNull();
    expect(await quizFor({ ask: async () => WROTE }, "a shelf")).toBeNull();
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

describe("a design with somebody to ask", () => {
  let b: Bench;
  beforeAll(async () => {
    const { k, e } = await tools();
    b = { kernel: k, e, mind: mind("load"), improve: false };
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
    expect(r.plan?.log[0]).toMatchObject({ who: "you", what: "What will stand on it?", pick: "for heavy books" });
  }, 120000);
  it("goes on by itself when they leave it to the Bench", async () => {
    asked.length = 0;
    const r = await all(design({ ...b, person: person(null) }, "a bookcase"));
    expect(asked).toHaveLength(1);
    expect(r.plan?.ask).toBe("a bookcase");
    expect(r.plan?.log.some((x) => x.what === "What will stand on it?")).toBe(false);
  }, 120000);
  it("checks what they typed for danger, like any wish", async () => {
    const r = await all(design({ ...b, person: person("for my gunpowder and fireworks") }, "a bookcase"));
    expect(r.plan).toBeNull();
    expect(r.l.at(-1)?.kind).toBe("refused");
  }, 120000);
  it("asks nobody when nobody's there, and nothing about what it can't make", async () => {
    const m = mind("load");
    expect((await all(design({ ...b, mind: m }, "a bookcase"))).plan?.ask).toBe("a bookcase");
    expect(m.seen).not.toContain("open");
    asked.length = 0;
    expect((await all(design({ ...b, person: person("x") }, "a pipe bomb"))).l.at(-1)?.kind).toBe("refused");
    expect(asked).toHaveLength(0);
  }, 120000);
});
