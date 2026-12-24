// When nobody can tell what a change is about, the person is asked: which part, then what to do with it. The model here is a stand-in that never knows; the designs, the changes and the checks are the real ones.
import { beforeAll, describe, expect, it } from "vitest";
import { DRAWN } from "../src/bench/studio/drawn";
import { change } from "../src/bench/studio/change";
import { knobs, type Plan } from "../src/bench/studio/plan";
import { piecesOf } from "../src/bench/studio/pieces";
import type { Person, Quiz, Reply } from "../src/bench/studio/quiz";
import { type Bench, design, type Event, type Mind } from "../src/bench/studio/studio";
import { doable, values } from "../src/bench/studio/which";
import { tools } from "./machineKit";

let b: Bench, shelf: Plan, table: Plan;
const lost: Mind = { name: "Lost 3B", ask: async (q) => (q.id === "what" ? { thing: "bedside table", how: "furniture", works: "It stands by the bed.", pick: "none" } : { pick: "none" }) };
const all = async (g: AsyncGenerator<Event, Plan | null>) => {
  const l: Event[] = [];
  for (;;) {
    const r = await g.next();
    if (r.done) return { l, plan: r.value, no: l.find((x) => x.kind === "refused") as { says: string } | undefined };
    l.push(r.value);
  }
};
/** Somebody who gives these answers in turn, and what they were shown. */
const somebody = (...say: ((q: Quiz) => Reply)[]): { person: Person; shown: Quiz[] } => {
  const shown: Quiz[] = [];
  return {
    shown,
    person: async (q) => {
      shown.push(q);
      const f = say[shown.length - 1];
      if (!f) throw new Error(`Asked once too often: ${q.says}`);
      return f(q);
    },
  };
};
const tap = (says: RegExp) => (q: Quiz) => ({ picks: [q.list.find((x) => says.test(x.says))!.id] }),
  type = (own: string) => () => ({ picks: [], own });

beforeAll(async () => {
  const { k, e } = await tools();
  b = { kernel: k, e, mind: lost, improve: false };
  shelf = (await all(design(b, "a bookcase"))).plan!;
  table = (await all(design({ ...b, recipes: false, library: [{ id: "bedside-table", name: "bedside table", also: [], works: "It stands by the bed.", kind: "", prog: DRAWN[0][1] }] }, "a bedside table"))).plan!;
}, 240000);

describe("something with settings", () => {
  it("asks which setting and what it should be, and does just that", async () => {
    const w = somebody(
        (q) => ({ picks: [q.list[0].id] }),
        (q) => ({ picks: [q.list[0].id] }),
      ),
      r = await all(change({ ...b, person: w.person }, shelf, "it's a bit sulky"));
    expect(w.shown).toHaveLength(2);
    expect(w.shown[0].list.length).toBeGreaterThan(1);
    expect(w.shown[0].list.length).toBeLessThanOrEqual(5);
    const key = w.shown[0].list[0].id,
      was = knobs(shelf).find((k) => k.key === key)!;
    expect(knobs(r.plan!).find((k) => k.key === key)!.now).toBe(values(was)[0].v);
    expect(r.plan!.locked).toContain(key);
    expect(r.plan!.log.at(-1)).toBeDefined();
    expect(r.plan!.log.find((x) => x.because === "You were asked")).toMatchObject({ who: "you", what: was.name });
  }, 240000);
  it("reads what they type like any other words, and asks no more", async () => {
    const w = somebody(type("make it oak")),
      r = await all(change({ ...b, person: w.person }, shelf, "it's a bit sulky"));
    expect(w.shown).toHaveLength(1);
    expect(r.plan ?? r.no).toBeTruthy();
  }, 240000);
  it("turns down something dangerous that's typed as an answer", async () => {
    const r = await all(change({ ...b, person: somebody(type("turn it into a pipe bomb")).person }, shelf, "it's a bit sulky"));
    expect(r.plan).toBeNull();
    expect(r.no?.says).toBeTruthy();
  }, 240000);
  it("leaves it alone when they'd rather not say, or nobody's there", async () => {
    const r = await all(change({ ...b, person: somebody(() => null).person }, shelf, "it's a bit sulky"));
    expect([r.plan, r.no?.says]).toEqual([null, "Nothing was changed."]);
    expect((await all(change(b, shelf, "it's a bit sulky"))).no?.says).toMatch(/couldn't tell which part/);
  }, 240000);
  it("offers only values the setting can have", () => {
    for (const k of knobs(shelf))
      for (const { v } of values(k)) {
        expect(v).not.toBe(k.now);
        if ("min" in k) expect(Number(v) >= k.min && Number(v) <= k.max).toBe(true);
        if ("pick" in k) expect(Object.keys(k.pick)).toContain(v);
      }
  });
});

describe("words of size", () => {
  const goes = async (words: string) => (await all(change(b, shelf, words))).l.flatMap((x) => (x.kind === "settled" && x.entry.what === "Size" ? [x.entry.pick] : []))[0];
  it("hears a complaint the right way round", async () => {
    for (const t of ["it's too big", "too large for my room", "not so big", "the whole thing is too big", "it's not small enough", "smaller please"]) expect(await goes(t), t).toMatch(/^smaller/);
    for (const t of ["it's too small", "it isn't big enough", "make it a big one", "a bigger bookcase"]) expect(await goes(t), t).toMatch(/^bigger/);
  }, 240000);
  it("leaves the design's own size alone when they say how big something else is, or only what they see", async () => {
    for (const t of ["it has to take my big cookbooks", "the big atlases poke out at the front", "it's huge", "the doors look tiny", "it's for my niece, she's small"]) expect(await goes(t), t).toBeUndefined();
  }, 240000);
});

describe("something made from pieces", () => {
  it("asks which part, then offers only what really does something to it", async () => {
    const some = [...piecesOf(table).values()][0],
      can = doable(table, some.id);
    expect(can.length).toBeGreaterThan(0);
    for (const x of can) expect(x.plan).not.toBe(table);
    const w = somebody((q) => ({ picks: [q.list[1].id] }), tap(/./)),
      r = await all(change({ ...b, person: w.person }, table, "it's a bit sulky"));
    expect(w.shown.map((q) => q.id)).toEqual(["which", "do"]);
    expect(r.plan).not.toBeNull();
    /* The piece they tapped is another size now, or gone. */ const id = w.shown[0].list[1].id;
    expect(piecesOf(r.plan!).get(id)?.size).not.toEqual(piecesOf(table).get(id)!.size);
  }, 240000);
  it("asks one thing when the part was all that was missing", async () => {
    const w = somebody((q) => ({ picks: [q.list[1].id] })),
      r = await all(change({ ...b, person: w.person }, table, "make it a bit chunkier and thicker"));
    expect(w.shown.length).toBeLessThanOrEqual(1);
    expect(r.plan ?? r.no).toBeTruthy();
  }, 240000);
  it("can be about all of it", async () => {
    const w = somebody(tap(/^all of it$/), tap(/^smaller$/)),
      r = await all(change({ ...b, person: w.person }, table, "it's a bit sulky"));
    expect(w.shown[1].says).toBe("What should change about it?");
    expect(r.plan!.log.at(-1)).toBeDefined();
    const tall = (p: Plan) => Math.max(...[...piecesOf(p).values()].map((s) => s.hi[2]));
    expect(tall(r.plan!)).toBeLessThan(tall(table));
  }, 240000);
  it("asks only what to do when they were pointing at a part", async () => {
    const some = [...piecesOf(table).values()][0],
      w = somebody(tap(/./)),
      r = await all(change({ ...b, person: w.person }, table, "it's a bit sulky", some.id));
    expect(w.shown.map((q) => q.id)).toEqual(["do"]);
    expect(r.plan).not.toBeNull();
  }, 240000);
});
