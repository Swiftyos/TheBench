// How the picture's level is picked for the machine it's on, kept, and stepped down when it's too much.
import { describe, expect, it } from "vitest";
import { air } from "../src/bench/look/air";
import { Graphics, guess, LEVELS, loadChoice, ORDER, PARTS, type Quality } from "../src/bench/look/quality";

const rig = (chip: string, cores = 8, touch = false) => ({ chip, cores, touch });
function shelf(first?: string) {
  let kept = first ?? null;
  return { getItem: () => kept, setItem: (_: string, v: string) => void (kept = v) };
}
/** Draws for a while at so many pictures a second. */
const draw = (g: Graphics, fps: number, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / fps) g.tick(1 / fps);
};

describe("the level it starts at", () => {
  it.each([
    ["Apple M2 Max", "ultra"],
    ["Apple M1", "high"],
    ["NVIDIA GeForce RTX 3060", "ultra"],
    ["NVIDIA GeForce GTX 1650", "high"],
    ["Intel UHD Graphics 620", "low"],
    ["Intel Iris Xe Graphics", "medium"],
    ["Google SwiftShader", "low"],
  ])("%s: %s", (chip, level) => {
    expect(guess(rig(chip))).toBe(level);
  });
  it("goes easy on a phone, and starts in the middle with a chip it doesn't know", () => {
    expect(guess(rig("Adreno 740", 8, true))).toBe("low");
    expect(guess(rig("", 4))).toBe("medium");
  });
});

describe("the levels", () => {
  it("never ask for less as they go up", () => {
    for (const part of PARTS) {
      const l = ORDER.map((x) => Number(LEVELS[x][part.id as keyof Quality]));
      expect(l, part.name).toEqual([...l].sort((a, b) => a - b));
    }
  });
  it("only use choices the settings page has", () => {
    for (const part of PARTS)
      for (const x of ORDER)
        expect(
          part.list.map(([v]) => v),
          `${part.name}, ${x}`,
        ).toContain(LEVELS[x][part.id]);
  });
});

describe("what's chosen", () => {
  it("is kept, with parts set by hand", () => {
    const s = shelf(),
      g = new Graphics(s);
    g.meet(rig("Apple M1"));
    g.set("rays", false);
    expect(g.now.rays).toBe(false);
    expect(new Graphics(s).choice).toEqual({ level: "auto", own: { rays: false } });
    g.choose("low");
    expect(g.now).toEqual(LEVELS.low);
  });
  it("ignores nonsense that was saved", () => {
    expect(loadChoice(shelf("{oops"))).toEqual({ level: "auto", own: {} });
    expect(loadChoice(shelf('{"level":"silly","own":{"dots":999}}'))).toEqual({ level: "auto", own: {} });
  });
});

describe("when the picture is slow", () => {
  it("automatic steps down until it's smooth, and stays there", () => {
    const g = new Graphics();
    g.meet(rig("Apple M2 Max"));
    draw(g, 25, 7);
    expect(g.level).toBe("high");
    draw(g, 60, 20);
    expect(g.level).toBe("high");
  });
  it("leaves a level somebody chose alone", () => {
    const g = new Graphics();
    g.choose("ultra");
    draw(g, 12, 20);
    expect(g.level).toBe("ultra");
  });
  it("takes no notice of the gap when a window comes back", () => {
    const g = new Graphics();
    g.meet(rig("Apple M2 Max"));
    for (let i = 0; i < 40; i++) g.tick(3);
    expect(g.level).toBe("ultra");
  });
});

it("the air is clear until there's weather", () => {
  expect(air().uMist.value.w).toBe(0);
  expect(air().uDamp.value).toBe(0);
});
