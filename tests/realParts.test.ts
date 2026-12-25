// Real bought parts: the catalogue, the STEP reader, the saved-file cache, and a catalogue part used in a design.
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { PARTS, findParts, partById } from "../src/bench/parts/catalog";
import { isStep, readStep } from "../src/bench/parts/step";
import { loadPart, partLook, partMesh } from "../src/bench/parts/store";
import { tidy } from "../src/bench/things/pieces";
import { cleanIdea } from "../src/bench/things/any/family";
import { design } from "../src/bench/things/free";
import { compose } from "../src/bench/things/words";
import { tools } from "./machineKit";

const fixture = new URL("./fixtures/slide-switch.step", import.meta.url);
const bytes = new Uint8Array(await import("node:fs").then((fs) => fs.readFileSync(fixture)));
const look = { color: "#e9e2cc", accent: "#ff501d", label: "" };
let k: Kernel;
beforeAll(async () => {
  ({ k } = await tools());
});

describe("real parts", () => {
  it("lists a real catalogue, finds parts by word and by id", () => {
    expect(PARTS.length).toBeGreaterThanOrEqual(10);
    for (const p of PARTS) {
      expect(p.step.startsWith("https://"), p.id).toBe(true);
      expect(
        p.size.every((v) => v > 0),
        p.id,
      ).toBe(true);
      expect(p.price, p.id).toBeGreaterThan(0);
      expect(partById(p.id)?.id, p.id).toBe(p.id);
      expect(partById(p.sku)?.id, p.sku).toBe(p.id);
    }
    const servos = findParts("servo").map((p) => p.id);
    expect(servos).toContain("adafruit-1143");
    expect(servos.slice(0, 3)).toContain("adafruit-2201");
    expect(findParts("stepper motor")[0].id).toBe("adafruit-324");
    expect(findParts("zzzz-nothing").length).toBe(0);
  });

  it("reads a real STEP file into triangles round its middle", async () => {
    expect(isStep(bytes)).toBe(true);
    expect(isStep(new TextEncoder().encode("not a step file"))).toBe(false);
    const mesh = await readStep(bytes);
    expect(mesh.triangles.length % 3).toBe(0);
    expect(mesh.triangles.length).toBeGreaterThan(100);
    expect(mesh.positions.length % 3).toBe(0);
    expect(mesh.triangles.every((i) => i >= 0 && i < mesh.positions.length / 3)).toBe(true);
    // Measured from the STEP file: 11.7 mm wide, 4 mm deep, 8 mm tall.
    expect(mesh.size[0]).toBeCloseTo(4, 0);
    expect(mesh.size[1]).toBeCloseTo(11.7, 0);
    expect(mesh.size[2]).toBeCloseTo(8, 0);
    expect(mesh.mm3).toBeGreaterThan(20);
    // The middle of its box sits at nought.
    for (const k of [0, 1, 2]) {
      const axis = mesh.positions.filter((_, i) => i % 3 === k);
      expect(Math.min(...axis) + Math.max(...axis)).toBeCloseTo(0, 3);
    }
    await expect(readStep(new TextEncoder().encode("not a step file"))).rejects.toThrow(/STEP/);
  });

  it("loads a part from the saved file without the network, and draws its real skin", async () => {
    const dir = mkdtempSync(join(tmpdir(), "bench-parts-"));
    copyFileSync(fixture, join(dir, "adafruit-805.step"));
    const had = process.env.BENCH_PARTS_DIR;
    process.env.BENCH_PARTS_DIR = dir;
    try {
      const got = await loadPart("805");
      expect(got.downloaded).toBe(false);
      expect(got.part.id).toBe("adafruit-805");
      expect(got.mesh.triangles.length).toBeGreaterThan(100);
      expect(partMesh("adafruit-805")?.triangles.length).toBe(got.mesh.triangles.length);
      const shown = partLook("adafruit-805", [4, 11.7, 8])!;
      expect(shown.name).toBe("Slide switch");
      expect(shown.price).toBe(0.95);
      expect(shown.kg).toBeGreaterThan(0);
      expect(shown.bits.length).toBe(1);
      expect(shown.bits[0].s.k).toBe("mesh");
      expect(shown.search).toContain("adafruit.com/product/805");
    } finally {
      if (had === undefined) delete process.env.BENCH_PARTS_DIR;
      else process.env.BENCH_PARTS_DIR = had;
    }
    await expect(loadPart("no-such-part")).rejects.toThrow(/no real part/);
  });

  it("uses a real part as a bought piece in a design", () => {
    const rough = {
      of: "wood" as const,
      deep: 100,
      wide: 160,
      tall: 60,
      parts: [
        { name: "box", shape: "box" as const, of: "wood" as const },
        { name: "switch", part: "adafruit-805", on: "box", side: "front" as const },
      ],
    };
    const { said } = compose(rough);
    const sw = said.find((s) => s.name === "switch")!;
    expect(sw.part).toBe("adafruit-805");
    expect(sw.shape).toBe("bought");
    expect(sw.of).toBe("electronics");
    expect([sw.deep, sw.wide, sw.tall]).toEqual([4, 11.7, 8]);
    const whole = tidy(said);
    expect(whole.pieces.find((p) => p.name === "switch")?.part).toBe("adafruit-805");
    const { m, l } = design(whole, look, { name: "test box", kernel: k, known: { ask: "a box with a switch", works: "" } });
    expect(l.pieces.find((p) => p.part === "adafruit-805")).toBeTruthy();
    expect(m.items.some((i) => i.name === "Slide switch")).toBe(true);
    const idea = cleanIdea({
      thing: "box",
      of: "wood",
      W: [100, 160, 60],
      parts: [
        { name: "box", shape: "box", of: "wood" },
        { name: "switch", part: "adafruit-805", on: "box", side: "front" },
      ],
    })!;
    expect(idea.parts[1].part).toBe("adafruit-805");
    expect(cleanIdea({ thing: "box", of: "wood", W: [100, 160, 60], parts: [{ name: "box", part: "not-a-part" }] })!.parts[0].part).toBeUndefined();
  });
});
