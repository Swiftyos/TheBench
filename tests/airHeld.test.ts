// Every single thing that can be asked of an aircraft has to count. Ask for more of it, and the design either does it or says why nothing can.
import { describe, expect, it } from "vitest";
import { conceive } from "../src/bench/air/concept";
import { type Mission, missionOf } from "../src/bench/air/mission";
import { NEEDS } from "../src/bench/air/needs";
import { doesOf, type Sized } from "../src/bench/air/size";
import { ask, bench, does, faults } from "./airTalk";

const SLOW = 600_000,
  JOBS = [
    "An electric plane that carries 1 kg for 50 km",
    "An electric drone with wings that takes off straight up, carries 1 kg and goes 50 km",
    "A petrol plane that carries 5 kg for 300 km",
    "A four-seat light airplane that flies 1000 km",
    "A helicopter for four people that flies 500 km",
    "A turboprop airliner for 70 passengers that flies 1500 km",
    "An airliner for 165 passengers that flies 5000 km",
    "An electric air taxi for a pilot and four passengers that flies 100 km",
  ];
/** More of one thing than it did, and what the new one does of it. Bigger is better, or smaller where `least` says so. */
type Harder = { of: (s: Sized, m: Mission) => Partial<Mission>; does?: (s: Sized, m: Mission) => number | undefined; least?: true };
const wide = (s: Sized) => s.wing?.b ?? s.rotors?.d,
  HARDER: Record<string, Harder> = {
    people: { of: (_, m) => ({ people: m.people + 1, payload: m.payload + 100 }) },
    payload: { of: (_, m) => ({ payload: m.payload * 1.3 }) },
    range: { of: (_, m) => ({ range: m.range * 1.4 }) },
    loiter: { of: () => ({ loiter: 1800 }) },
    hover: { of: () => ({ hover: 600 }) },
    height: { of: (s) => ({ height: s.crewed ? 5000 : 2000 }) },
    cruise: { of: (s) => ({ cruise: s.v * 1.15 }), does: (s) => s.v },
    top: { of: (s) => ({ top: s.v * 1.35 }), does: (s, m) => doesOf(s, m).top },
    pull: { of: (s) => ({ pull: s.power === "jet" ? 3 : 6 }), does: (s, m) => doesOf(s, m).pull },
    runway: { of: (s, m) => ({ runway: (doesOf(s, m).ground ?? 100) * 0.8 }), does: (s, m) => (s.layout.rises ? undefined : doesOf(s, m).ground), least: true },
    stall: { of: (s) => ({ stall: s.stall * 0.85 }), does: (s) => (s.wing ? s.stall : undefined), least: true },
    span: { of: (s) => ({ span: (wide(s) ?? 1) * 0.85 }), does: wide, least: true },
    kg: { of: (s) => ({ kg: s.kg * 0.98 }), does: (s) => s.kg, least: true },
    empty: { of: (s) => ({ empty: s.empty * 0.98 }), does: (s) => s.empty, least: true },
  };

describe("each thing that can be asked", () => {
  it("is tried here", () => {
    expect(Object.keys(HARDER).sort()).toEqual(Object.keys(NEEDS).sort());
  });
  for (const words of JOBS)
    it(words, { timeout: SLOW }, () => {
      const m = missionOf(words),
        was = conceive(m).best as Sized,
        wrong: string[] = [];
      expect(was).toBeDefined();
      for (const [slot, h] of Object.entries(HARDER)) {
        const more = h.of(was, m),
          want = more[slot as keyof Mission] as number,
          c = conceive({ ...m, ...more, said: { ...m.said, [slot]: "x" } }),
          now = c.best;
        if (!now) {
          if (!c.tries.every((t) => t.why)) wrong.push(`${slot}: nothing does it, and it doesn't say why`);
          continue;
        }
        const got = h.does?.(now, c.m);
        if (got !== undefined && (h.least ? got > want * 1.005 : got < want * 0.995)) wrong.push(`${slot}: asked for ${want.toFixed(2)} and got ${got.toFixed(2)}`);
        if (slot === "height" && c.m.height !== want) wrong.push(`height: asked for ${want} m and it flies at ${c.m.height}`);
        // Thinner air drags less, so flying higher may really come out lighter.
        if (!h.does && slot !== "height" && now.kg < was.kg * 0.999 && now.layout === was.layout && now.power === was.power) wrong.push(`${slot}: asked for more of it and it came out lighter, ${was.kg.toFixed(2)} kg then ${now.kg.toFixed(2)}`);
        if (slot === "hover" && !now.layout.rises) wrong.push("hover: it can't");
      }
      expect(wrong).toEqual([]);
    });
});

describe("said in a sentence, and built", () => {
  const SAID: [slot: string, words: string][] = [
    ["top", "an electric plane that carries 1 kg for 50 km with a top speed of 130 km/h"],
    ["runway", "an electric plane that carries 1 kg for 50 km and takes off in 25 m of grass"],
    ["hover", "an electric drone with wings that carries 1 kg for 30 km and hovers for 5 minutes"],
    ["kg", "an electric plane that carries 500 g for 40 km and weighs no more than 4 kg"],
    ["span", "an electric plane that carries 500 g for 40 km and is no more than 1.6 m wide"],
    ["runway", "a four-seat light airplane that flies 900 km and takes off in 350 m"],
  ];
  for (const [slot, words] of SAID)
    it(words, { timeout: SLOW }, async () => {
      const t = await ask(words, await bench());
      expect(t.no).toBe("");
      expect(faults(t)).toEqual([]);
      const musts = t.plan?.brief.musts ?? [];
      expect(musts.map((m) => m.slot)).toContain(slot);
      for (const m of musts) {
        const got = does(t, m.slot as string);
        if (m.op === "<=") expect(got, m.label).toBeLessThanOrEqual(m.value * 1.005);
        else expect(got, m.label).toBeGreaterThanOrEqual(m.value * 0.995);
      }
    });
});
