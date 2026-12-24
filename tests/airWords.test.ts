// Everyday ways of asking for an aircraft. Each has to come out as the kind, the size and the crew a real one doing that job has, whatever was left unsaid.
import { describe, expect, it } from "vitest";
import { conceive } from "../src/bench/air/concept";
import { missionOf } from "../src/bench/air/mission";
import { measures } from "../src/bench/studio/plan";
import { ask } from "./airTalk";

const LONG = 300_000;

describe("who goes along", () => {
  it.each([
    ["a bush plane for 4 that lands on a 200 m strip", 4],
    ["a seaplane for 6", 6],
    ["a helicopter for three that goes 200 km", 3],
    ["a plane to fly me and my wife to the coast 300 km away", 2],
    ["fly me and three friends to the lakes, 400 km", 4],
    ["something to fly me to work", 1],
    ["an airliner for 100 passengers flying 2000 km", 100],
    ["a toy plane for 4 year olds", 0],
    ["a plane for 90 minutes of filming", 0],
    ["an electric plane for 40 km trips", 0],
  ])("%s", (words, people) => expect(missionOf(words).people).toBe(people));
});

describe("how many engines", () => {
  it("heeds a twin", () => {
    expect(missionOf("a twin engine plane for 8 people going 1200 km").like).toBe("twin");
    expect(conceive(missionOf("a twin engine plane for 8 people going 1200 km")).best?.layout.id).toBe("twin");
  });
  it("doesn't take a helicopter's or an airliner's for a layout", () => {
    expect(missionOf("a twin engine helicopter for ten people").like).toBe("helicopter");
    expect(missionOf("a twin engine jet for 150 passengers").like).toBeUndefined();
  });
  it(
    "gives a small one a single engine, as nearly every real one has",
    () => {
      for (const w of ["a light plane for 2 people", "a four-seat light airplane that carries 254 kg for 640 nautical miles at 124 knots"]) expect(conceive(missionOf(w)).best?.engines, w).toBe(1);
    },
    LONG,
  );
});

// Each beside a real one that does the job: its take-off weight in kilograms, from its maker or Wikipedia.
const ALIKE: [ask: string, kg: number, power: string, like: string][] = [
  ["a cargo plane that carries 20 tonnes 4000 km", 74390, "jet turboprop", "Lockheed C-130J, with propellers"],
  ["a cargo plane that carries 100 tonnes 5000 km", 381000, "jet", "Lockheed C-5M"],
  ["an aircraft for 12 people", 3629, "turboprop", "Cessna 208 Caravan"],
  ["a plane for 30 people", 13155, "turboprop", "Saab 340B, which seats 34"],
  ["a turboprop airliner for 50 passengers", 18600, "turboprop", "ATR 42-600"],
  ["a business jet", 4853, "jet", "Cessna Citation M2"],
  ["a jump jet", 14100, "jet", "AV-8B Harrier II, from a short run"],
  ["a fighter jet", 12020, "jet", "F-16C, for air combat"],
];
describe("the size a real one doing that job has", () => {
  it.each(ALIKE)(
    "%s",
    (words, kg, power, like) => {
      const s = conceive(missionOf(words)).best!;
      expect(s, `nothing did it, and a ${like} does`).toBeTruthy();
      expect(power.split(" "), like).toContain(s.power);
      expect(s.kg / kg, `${Math.round(s.kg)} kg beside ${kg} for a ${like}`).toBeGreaterThan(0.7);
      expect(s.kg / kg, `${Math.round(s.kg)} kg beside ${kg} for a ${like}`).toBeLessThan(1.35);
    },
    LONG,
  );
});

describe("room for everybody", () => {
  it(
    "makes the body as big as the seats need",
    () => {
      const [one, two] = [100, 200].map((n) => conceive(missionOf(`a jet airliner for ${n} passengers flying 1000 km`)).best!);
      // An E190 seats 100 in a body 3 m wide and 36 m long, and an A321 200 in one of 4 m and 44.5 m.
      expect(one.body[1]).toBeGreaterThan(2.9);
      expect(one.body[0]).toBeGreaterThan(28);
      expect(two.body[1]).toBeGreaterThan(3.8);
      expect(two.body[0]).toBeGreaterThan(38);
    },
    LONG,
  );
});

describe("something with no engine", () => {
  it("counts its pilot, and hears how high it's let go", () => {
    for (const [w, m] of [
      ["a lifting body for one pilot, dropped from 14 km up", 14000],
      ["a lifting body for a pilot, let go from 45,000 feet", 13716],
    ] as const)
      expect(missionOf(w), w).toMatchObject({ people: 1, height: m, range: 0, glide: true });
    expect(missionOf("a plane for one pilot and three passengers").people).toBe(4);
    expect(missionOf("a drone for a pilot on the ground").people).toBe(0);
  });
  it(
    "only comes down, and says how far that takes it",
    async () => {
      const t = await ask("a lifting body for one pilot, dropped from 14 km up"),
        is = (id: string) => measures(t.made!).find((x) => x.id === id)!.value;
      expect(t.log.some((x) => /Flying time|Stays up/.test(x.what))).toBe(false);
      expect(is("height")).toBe(14000);
      // As far as its glide takes it from there, at the speed it glides.
      expect(is("range")).toBeCloseTo(14 * is("glide"), -0.5);
      expect(is("minutes")).toBeCloseTo((is("range") / is("cruise")) * 60, 0);
    },
    LONG,
  );
});

describe("what it can't do", () => {
  it(
    "won't put an engine in a glider without a word",
    async () => {
      const t = await ask("a glider for one person");
      expect(t.plan).toBeNull();
      expect(t.no).toMatch(/glider to sit in/);
    },
    LONG,
  );
});
