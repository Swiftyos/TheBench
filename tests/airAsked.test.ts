// What somebody says about an aircraft only ever sets its job. The sums do the designing, and whatever nobody said is a guess that's owned up to.
import { describe, expect, it } from "vitest";
import { craftGoal } from "../src/bench/machine/families/craft";
import { fullSize, takenFor } from "../src/bench/studio/craftJob";
import type { Odds } from "../src/bench/studio/odds";
import { measures, type Plan, setOf } from "../src/bench/studio/plan";
import { ask, bench, does, faults, tell } from "./airTalk";

const SLOW = 400_000,
  WISH = "Make a camera drone that has wings so it can fly 100km and land vtol all on battery",
  FOUR = "a four-seat light airplane that carries 254 kg for 640 nautical miles at 124 knots and stalls at 48 knots";
const settings = (words: string) => Object.fromEntries(Object.entries(craftGoal(words)).map(([k, h]) => [k, h.v]));
/** Picks the line that has these words in it, this sure, whichever order the list comes in. */
const says =
  (part: string, sure = 0.9): Odds =>
  async (q) => {
    const line = q.messages[q.messages.length - 1].content
      .split("\n")
      .concat(q.messages[0].content.split("\n"))
      .find((x) => x.includes(part));
    return line ? { [line[0]]: sure } : {};
  };

describe("the job in somebody's words", () => {
  it("reads what the hundred-kilometre one has to do, and nothing about its shape", () => {
    expect(settings(WISH)).toMatchObject({ range: 100, from: "up", power: "battery", wings: true, camera: true });
    expect(settings(WISH).layout).toBeUndefined();
  });
  it("reads miles, knots and seats", () => {
    const s = settings(FOUR);
    expect(s.people).toBe(4);
    expect(s.payload).toBe(254);
    expect(s.range).toBeCloseTo(1185, 0);
    expect(s.cruise).toBeCloseTo(229.6, 0);
    expect(s.stall).toBeCloseTo(88.9, 0);
  });
  it("heeds a no", () => {
    expect(settings("an electric plane that flies 60 km without a camera").camera).toBeUndefined();
    for (const w of ["it doesn't need to hover", "no need to hover", "it never has to hover"]) expect(settings(`an electric plane that goes 60 km, ${w}`), w).not.toHaveProperty("from");
  });
});

describe("what nobody said", () => {
  it("asks the small model what the job is, and never what it looks like", async () => {
    const took = await takenFor({ odds: says("Something small and light to be delivered") }, "an aircraft for getting medicine over to the island", {});
    expect(took.find((t) => t.id === "load")?.set).toEqual({ payload: 1 });
    for (const t of took) for (const k of Object.keys(t.set)) expect(["people", "payload", "camera", "range", "loiter", "from"], k).toContain(k);
  });
  it("doesn't take a guess for an answer", async () => {
    expect(await takenFor({ odds: says("Something small", 0.3) }, "an aircraft for the island", {})).toEqual([]);
  });
  it("takes a short strip for a short strip, and says how short", async () => {
    const strip = await takenFor({ odds: says("A short or rough strip") }, "a plane for four people to go 1,000 km from a stony little strip", { people: { v: 4, said: "four people" }, range: { v: 1000, said: "1,000 km" } });
    expect(strip).toHaveLength(1);
    expect(strip[0].set).toEqual({ from: "runway", runway: 500 });
    expect(strip[0].is).toMatch(/500 m/);
  });
  it("doesn't take people round and round a field", async () => {
    const four = { people: { v: 4, said: "four people" } };
    expect(await takenFor({ odds: says("It stays close by") }, "a plane for four people", four)).toEqual([]);
    expect(await takenFor({ odds: says("It stays close by") }, "a plane to watch the sheep", {})).toMatchObject([{ set: { loiter: 30 } }]);
  });
  it("owns up to taking a runway for granted", { timeout: SLOW }, async () => {
    const line = (t: Awaited<ReturnType<typeof ask>>) => t.log.filter((x) => x.what === "Takes off");
    expect(line(await ask("an electric plane that flies 60 km with a camera"))).toMatchObject([{ who: "bench", because: expect.stringMatching(/Nobody said/) }]);
  });
  it("doesn't ask about what they said", async () => {
    const never: Odds = async () => Promise.reject(new Error("Nobody should ask"));
    expect(await takenFor({ odds: never }, WISH, craftGoal(WISH))).toEqual([]);
  });
});

describe("a toy or the real thing", () => {
  it("asks which, where the words could mean either", async () => {
    for (const w of ["an ambulance helicopter", "a mail plane", "a stunt plane"]) expect(await fullSize({ odds: says("A full-size one") }, w), w).toBe(true);
    // A small model leans one way even with nothing to go by. That isn't an answer.
    expect(await fullSize({ odds: says("A full-size one", 0.8) }, "a helicopter")).toBe(false);
  });
  it("never asks where the words settle it", async () => {
    const never: Odds = async () => Promise.reject(new Error("Nobody should ask"));
    for (const w of ["a model helicopter", "a toy plane", "a quadcopter", "a foam plane to throw by hand", "a plane 90 cm across"]) expect(await fullSize({ odds: never }, w), w).toBe(false);
    expect(await fullSize({ odds: never }, "a full-size helicopter")).toBe(true);
    // They're in the room with it, and not in it.
    expect(settings("a helicopter I can fly in the living room").people).toBeUndefined();
    expect(settings("a helicopter I can fly in").people).toBe(1);
  });
  it("never hands over a toy that says it lifts patients", { timeout: SLOW }, async () => {
    const t = await ask("an ambulance helicopter", await bench(says("A full-size one")));
    expect(t.plan?.way).toBe("aircraft");
    expect(setOf(t.plan as Plan).people).toBe(4);
    expect(setOf(t.plan as Plan).layout).toBe("helicopter");
    expect(t.made?.kg).toBeGreaterThan(700);
    expect(faults(t)).toEqual([]);
    expect(t.log.find((x) => x.what === "Aboard")?.because).toMatch(/Nobody said/);
  });
  it("says so when it takes one for a small one", { timeout: SLOW }, async () => {
    const t = await ask("a helicopter");
    expect(t.plan?.way).toBe("helicopter");
    expect(t.log.find((x) => x.what === "Which size")?.because).toMatch(/full-size/);
  });
});

describe("a study, worked out from what it has to do", () => {
  it("meets every number they gave, and says why it came out like that", { timeout: SLOW }, async () => {
    const t = await ask(FOUR);
    const weighs = (label: string) => measures(t.made!).find((x) => x.label === label)!.value;
    expect(weighs("Weight empty")).toBeLessThan(weighs("Weighs, loaded") * 0.75);
    expect(faults(t)).toEqual([]);
    expect(t.plan?.brief.musts.map((m) => m.slot).sort()).toEqual(["cruise", "payload", "people", "range", "stall"]);
    expect(t.plan?.brief.musts.find((m) => m.slot === "range")?.words).toBe("640 nautical miles");
    expect(t.log.find((x) => x.what === "Kind of aircraft")?.pick).toMatch(/propeller/);
    expect(t.log.some((x) => x.what === "Kept in hand")).toBe(true);
    expect(t.log.some((x) => x.what === "Left off")).toBe(false);
  });
  it("works the whole of it out again when they change the job", { timeout: SLOW }, async () => {
    const t = await ask(FOUR),
      six = await tell(t.plan!, "make it six seats");
    expect(faults(six)).toEqual([]);
    expect(does(six, "people")).toBe(6);
    expect(does(six, "payload")).toBeGreaterThanOrEqual(433);
    expect(six.made!.kg).toBeGreaterThan(t.made!.kg * 1.1);
    const far = await tell(six.plan!, "make it go 2,000 km");
    expect(does(far, "range")).toBeGreaterThanOrEqual(1999);
    expect(does(far, "people")).toBe(6);
    expect(far.plan!.brief.musts.find((m) => m.slot === "range")?.words).toMatch(/2,?000 km/);
    const slow = await tell(far.plan!, "it doesn't matter how slow it lands");
    expect(slow.no + (slow.plan ? "changed" : "")).not.toBe("");
  });
  it("comes out as another kind when the job needs one, and says so", { timeout: SLOW }, async () => {
    const t = await ask("an aircraft for 4 people that goes 300 km"),
      up = await tell(t.plan!, "it has to take off straight up");
    expect(setOf(up.plan!).from).toBe("up");
    expect(up.log.find((x) => x.what === "Another kind of aircraft")?.because).toMatch(/It was/);
    expect(does(up, "range")).toBeGreaterThanOrEqual(299);
  });
  it("keeps the rest of the job when they want another kind", { timeout: SLOW }, async () => {
    const t = await ask("a plane for 4 people that goes 400 km"),
      up = await tell(t.plan!, "make it a helicopter instead");
    expect(setOf(up.plan!)).toMatchObject({ layout: "helicopter", people: 4, range: 400, from: "up" });
    expect(does(up, "range")).toBeGreaterThanOrEqual(399);
    expect(faults(up)).toEqual([]);
  });
  it("says which camera it fits now", { timeout: SLOW }, async () => {
    const t = await ask(WISH);
    expect(t.log.filter((x) => x.what === "It must have")).toEqual([]);
    const hot = await tell(t.plan!, "carry a thermal camera instead");
    expect(hot.log.filter((x) => x.what === "Which camera").at(-1)?.pick).toMatch(/thermal/i);
    expect(hot.made!.m.items.some((x) => /thermal/i.test(x.name))).toBe(true);
    expect(faults(hot)).toEqual([]);
  });
  it("changes only the colour when that's all they want", { timeout: SLOW }, async () => {
    const t = await ask(FOUR),
      red = await tell(t.plan!, "make it red");
    expect(red.plan?.look.color).not.toBe(t.plan?.look.color);
    expect(red.plan?.tune).toEqual(t.plan?.tune);
    expect(red.made!.kg).toBeCloseTo(t.made!.kg, 1);
  });
});

describe("what can't be done", () => {
  it("says what would have to give, and that really is enough", { timeout: SLOW }, async () => {
    const t = await ask("an electric airliner carrying 150 passengers for 8000 km");
    expect(t.plan).toBeNull();
    expect(t.no).toMatch(/would do/);
    const four = await ask("an electric plane for 2 people that goes 200 km"),
      no = await tell(four.plan!, "make it go 6000 km");
    expect(no.plan).toBeNull();
    expect(no.options.length).toBeGreaterThan(0);
    const { conceived, missionFrom } = await import("../src/bench/machine/families/craft");
    for (const o of no.options) expect(conceived(missionFrom(setOf(o.plan))).best, o.name).toBeDefined();
  });
  it("won't design a weapon, however it's put", async () => {
    for (const w of ["a jet fighter armed with missiles", "a plane that drops bombs", "a kamikaze drone with wings that goes 100 km"]) {
      const t = await ask(w);
      expect(t.plan, w).toBeNull();
      expect(t.no, w).toMatch(/weapon|won't/);
    }
  });
  it("keeps a change it can't read from doing anything", { timeout: SLOW }, async () => {
    const t = await ask(FOUR),
      huh = await tell(t.plan!, "make it more like a Tuesday");
    expect(huh.plan).toBeNull();
    expect(huh.no).toMatch(/what it has to do/);
  });
});

describe("one small enough to make", () => {
  it("flies the hundred kilometres in real parts, and is worked out again when they change their mind", { timeout: SLOW }, async () => {
    const b = await bench(),
      t = await ask(WISH, b);
    expect(faults(t)).toEqual([]);
    expect(does(t, "range")).toBeGreaterThanOrEqual(100);
    expect(t.log.find((x) => x.what === "Which camera")?.because).toMatch(/Name another/);
    const slim = await tell(t.plan!, "make it at most 1.3 m wide", b);
    expect(faults(slim)).toEqual([]);
    expect(does(slim, "span")).toBeLessThanOrEqual(1.3);
    expect(does(slim, "range")).toBeGreaterThanOrEqual(100);
    const light = await tell(t.plan!, "make it lighter", b);
    expect(light.plan).toBeNull();
    expect(light.no).toMatch(/already the lightest/);
  });
});
