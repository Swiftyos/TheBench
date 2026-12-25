// Real bought parts: the catalogue, the STEP reader, the saved-file cache, and a catalogue part used in a design.
import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { PARTS, findParts, partById, partKinds, partsInText } from "../src/bench/parts/catalog";
import { isStep, readStep } from "../src/bench/parts/step";
import { loadPart, partLook, partMesh } from "../src/bench/parts/store";
import { tidy } from "../src/bench/things/pieces";
import { cleanIdea } from "../src/bench/things/any/family";
import { design } from "../src/bench/things/free";
import { compose } from "../src/bench/things/words";
import { shopping } from "../src/bench/ui/shop";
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
    expect(PARTS.length).toBeGreaterThanOrEqual(100);
    for (const p of PARTS) {
      expect(p.step.startsWith("https://"), p.id).toBe(true);
      if (p.size)
        expect(
          p.size.every((v) => v > 0),
          p.id,
        ).toBe(true);
      if (p.price !== undefined) expect(p.price, p.id).toBeGreaterThan(0);
      expect(partById(p.id)?.id, p.id).toBe(p.id);
      if (p.id.startsWith("adafruit-")) expect(partById(p.sku)?.id, p.sku).toBe(p.id);
    }
    const servos = findParts("servo", 10).map((p) => p.id);
    expect(servos).toContain("adafruit-1143");
    expect(servos).toContain("adafruit-2201");
    expect(servos).toContain("emax_es08a");
    expect(findParts("stepper motor")[0].id).toBe("adafruit-324");
    expect(findParts("324")[0].id).toBe("adafruit-324");
    expect(findParts("zzzz-nothing").length).toBe(0);
    const kinds = partKinds(24).map((k) => k.kind);
    expect(kinds).toContain("fasteners");
    expect(kinds).toContain("gears and pulleys");
    expect(partKinds(80).map((k) => k.kind)).toContain("sensors");
    expect(partsInText("use the Breadboard-friendly SPDT Slide Switch (part adafruit-805)")[0].id).toBe("adafruit-805");
    expect(partsInText("put adafruit-324 in").map((p) => p.id)).toEqual(["adafruit-324"]);
    expect(partsInText("nothing from the catalogue")).toEqual([]);
    // Standard workshop hardware: real STEP files and measured sizes, no shop price.
    const washer = partById("din125_flat_washer_m3")!;
    expect(washer.licence).toContain("step.parts");
    expect(washer.licence).not.toContain("MIT");
    expect(washer.price).toBeUndefined();
    expect(washer.size && washer.size.every((v) => v > 0)).toBe(true);
    expect(washer.step).toContain("media.githubusercontent.com/media/earthtojake/step.parts/");
    expect(findParts("M3 socket head cap screw").some((p) => p.id === "iso4762_socket_head_cap_screw_m3x12")).toBe(true);
    expect(findParts("gt2 pulley").some((p) => p.id === "gt2_pulley_16t_bore3_w6")).toBe(true);
    expect(findParts("spur gear").some((p) => p.id.startsWith("spur_gear_"))).toBe(true);
    expect(partsInText("use the DIN 125 flat washer, M3 (part din125_flat_washer_m3)")[0].id).toBe("din125_flat_washer_m3");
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
      expect(shown.name.toLowerCase()).toContain("slide switch");
      expect(shown.price).toBe(0.95);
      expect(shown.kg).toBeGreaterThan(0);
      expect(shown.bits.length).toBe(1);
      expect(shown.bits[0].s.k).toBe("mesh");
      expect(shown.search).toContain("adafruit.com/product/805");
      const plain = partLook("din125_flat_washer_m3", [5.5, 5.5, 1.6])!;
      expect(plain.varies).toBe(true);
      expect(plain.price).toBe(0);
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
    expect(m.items.some((i) => i.name.toLowerCase().includes("slide switch"))).toBe(true);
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

  it("marks a standard part's price as varying and leaves it out of totals", () => {
    const rough = {
      of: "wood" as const,
      deep: 100,
      wide: 160,
      tall: 60,
      parts: [
        { name: "box", shape: "box" as const, of: "wood" as const },
        { name: "washer", part: "din125_flat_washer_m3", on: "box", side: "front" as const },
      ],
    };
    const { said } = compose(rough);
    const { m } = design(tidy(said), look, { name: "test box", kernel: k, known: { ask: "a box with a washer", works: "" } });
    const item = m.items.find((i) => /washer/i.test(i.name));
    expect(item?.varies).toBe(true);
    expect(item?.price).toBe(0);
    expect(item?.note).toMatch(/price varies/i);
    const list = shopping([{ item: 1, part: "DIN 125 flat washer, M3", qty: 4, how: "Buy", usd_total_nominal: "varies", note: "Price varies by supplier" } as never], []);
    expect(list.buy[0].varies).toBe(true);
    expect(list.buy[0].price).toBe(0);
    expect(list.sum).toBe(0);
  });
});
