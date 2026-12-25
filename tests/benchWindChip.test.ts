// The wind tunnel's graphics version, as far as it goes with no graphics chip. scripts/chip/check.mjs runs it on a real one, in a hidden browser.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { blow, blowSoon, type Push } from "../src/bench/lab/wind";
import { FAMILIES } from "../src/bench/machine";
import { ChipTunnel, lately } from "../src/bench/sim/chip";
import { Tunnel, type Cubes, type Engine } from "../src/bench/sim/engine";
import { study, studySoon } from "../src/bench/studio/study";
import { make, tools } from "./machineKit";

let e: Engine;
beforeAll(async () => {
  ({ e } = await tools());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const n: [number, number, number] = [30, 14, 12],
  c: Cubes = {
    n,
    h: 1,
    lo: [0, 0, 0],
    count: 27,
    on: Uint8Array.from({ length: n[0] * n[1] * n[2] }, (_, i) => {
      const x = i % 30,
        y = Math.floor(i / 30) % 14,
        z = Math.floor(i / 420);
      return x > 8 && x < 12 && y > 4 && y < 8 && z < 3 ? 1 : 0;
    }),
  };
/** Stands in for the browser's way to the chip. */
const browser = (gpu: unknown) => vi.stubGlobal("navigator", { gpu });
describe("one waiting loop for both", () => {
  it("asks for the same steps and gives the same answer, waited for or not", async () => {
    for (const [at, how] of [
      [(t: number) => 1 + 3 * Math.exp(-t / 400), {}],
      [(t: number) => 1 + t / 3000, {}],
      [(t: number) => 1 + 0.3 * Math.sin(t / 90), { near: 0.001, most: 6 }],
    ] as const) {
      const like = () => {
          let t = 0;
          const asked: number[] = [],
            told: number[] = [],
            go = (k: number): Push => {
              asked.push(k);
              t += k;
              return { drag: at(t), side: Math.sin(t), lift: 0.2, shake: 0.1 };
            };
          return { asked, told, go, how: { ...how, tell: (x: number) => told.push(x) } };
        },
        a = like(),
        b = like(),
        now = blow(a.go, 1000, a.how),
        soon = await blowSoon(
          async (k) => {
            await Promise.resolve();
            return b.go(k);
          },
          1000,
          b.how,
        );
      expect(soon).toEqual(now);
      expect(b.asked).toEqual(a.asked);
      expect(b.told).toEqual(a.told);
      expect(new Set(a.asked)).toEqual(new Set([100]));
    }
  });
  it("says so when the sums break", async () => {
    await expect(blowSoon(async () => ({ drag: NaN, side: 0, lift: 0, shake: 0 }), 1000)).rejects.toThrow(/broke up/);
  });
});
describe("with no chip to be had", () => {
  it("says why", async () => {
    browser(undefined);
    await expect(ChipTunnel.on(e, c)).rejects.toThrow(/no WebGPU/);
    vi.stubGlobal("location", { protocol: "app:" });
    await expect(ChipTunnel.on(e, c)).rejects.toThrow(/app does this itself/);
    vi.unstubAllGlobals();
    browser({ requestAdapter: async () => null });
    await expect(ChipTunnel.on({ x: { chip_new() {} } } as unknown as Engine, c)).rejects.toThrow(/no graphics chip/);
    browser({ requestAdapter: async () => ({ info: { isFallbackAdapter: true } }) });
    await expect(ChipTunnel.on({ x: { chip_new() {} } } as unknown as Engine, c)).rejects.toThrow(/pretend/);
  });
  it("the whole study is done in WebAssembly, once, with the same answer", async () => {
    let begun = 0,
      asked = 0;
    vi.spyOn(Tunnel.prototype, "run").mockImplementation(function (this: Tunnel, k: number) {
      if (!this.steps) begun++;
      this.steps += k;
      return { drag: 0.5 + 0.2 / ++asked, side: 0, lift: 0, shake: 0 };
    });
    const b = make(FAMILIES.rocket),
      t = b.m.tests.find((x) => x.kind === "tunnel")!,
      now = study(e, b, t.id);
    expect(begun).toBe(1);
    asked = begun = 0;
    browser(undefined);
    lately.how = "";
    expect(await studySoon(e, b, t.id)).toEqual(now);
    expect(begun).toBe(1);
    expect(lately.how).toBe("engine");
    expect(lately.why).toMatch(/no WebGPU/);
  }, 120000);
});
describe("what the engine hands over", () => {
  it("has room for everything, and a program with every job in it", (at) => {
    if (!e.x.chip_new) return at.skip("engine.wasm is older than chip.rs: sh scripts/build-engine.sh");
    const p = e.lend([c.on], (on) => e.x.chip_new(...n, on, 0.08, 2e-5, 0.12, 0, 2) as number);
    const v = [...e.out(e.x.chip_numbers(p))],
      cells = 34 * 16 * 14,
      text = new TextDecoder().decode(new Uint8Array(e.x.memory.buffer, e.x.chip_at(p, 3), v[31]));
    e.x.chip_free(p);
    expect(v).toHaveLength(35);
    expect(v.slice(0, 2)).toEqual([cells * 76, cells * 76]);
    expect(v.slice(0, 7).every((b) => b >= 16 && b % 4 === 0)).toBe(true);
    expect(v.slice(32)).toEqual([4096, 1, 1]); /* collide covers every cell */
    expect(v.slice(19, 22)).toEqual([1, 14, 12]);
    for (const job of ["fill", "bounce", "feel", "blow", "collide", "clear", "look"]) expect(text).toContain(`fn ${job}(`);
    expect(text).toContain("const ROAD: bool = true;");
  });
});
