// A flat piece as the page draws it: sloping edges and angled folds have to say the same as Papers' own sheets.
import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Flat } from "../src/bench/machine/model";
import { angles, piece } from "../src/bench/ui/flat";

const side: Flat = { id: "side", name: "Side", mat: "ply", n: 4, t: 12, line: [[0, 0], [300, 0], [300, 180], [0, 180]], bevels: [{ a: [0, 0], b: [0, 180], deg: 45 }, { a: [300, 0], b: [300, 180], deg: 45 }] };
const mask: Flat = { id: "cheek", name: "Cheek", mat: "card", n: 2, mirror: true, line: [[0, 0], [120, 10], [150, 90], [60, 140], [-10, 80]], folds: [{ a: [0, 0], b: [60, 140], way: "up", deg: 35 }, { a: [120, 10], b: [60, 140], way: "down", deg: 60 }, { a: [-10, 80], b: [60, 140], way: "up" }] };
/** Set BENCH_LOOK to a folder to look at them. */
const look = (name: string, svg: string) => { const to = process.env.BENCH_LOOK; if (to) { mkdirSync(to, { recursive: true }); writeFileSync(`${to}/${name}.svg`, svg); } return svg; };
const lines = (svg: string) => [...svg.matchAll(/<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)"([^>]*)>/g)].map((m) => ({ at: m.slice(1, 5).map(Number), more: m[5] }));

describe("a flat piece on the page", () => {
  it("shows where a sloping edge comes out underneath, as far in as the board is thick", () => {
    const full = look("side-full", piece(side, true)), l = lines(full); expect(l).toHaveLength(2); /* 6 mm of margin, and 12 mm board at 45° reaches 12 mm. */ expect(l.map((x) => x.at[0]).sort((a, b) => a - b)).toEqual([18, 294]); for (const x of l) { expect(x.at[0]).toBe(x.at[2]); expect(x.more).toContain("stroke-dasharray"); } expect(full.match(/>45°</g)).toHaveLength(2);
    expect(angles(side)).toBe("Saw the marked edges 45° off square, sloping in underneath."); expect(look("side", piece(side)).match(/>45°</g)).toHaveLength(2);
  });
  it("draws an underside that's bigger in a plain line, and says which way when they differ", () => {
    const out: Flat = { ...side, bevels: [{ ...side.bevels![0], deg: -30 }, side.bevels![1]] }, full = look("mixed", piece(out, true)), l = lines(full); expect(l.filter((x) => !x.more.includes("dasharray"))).toHaveLength(1); expect(full).toContain(">30° out<"); expect(full).toContain(">45° in<"); expect(angles(out)).toBe("Saw each marked edge that far off square, sloping in or out underneath as marked."); expect(angles({ ...side, bevels: side.bevels!.map((b) => ({ ...b, deg: -30 })) })).toContain("sloping out underneath");
  });
  it("writes the angle at a fold that isn't a square corner", () => { const s = look("cheek", piece(mask)); expect(s).toContain(">35°<"); expect(s).toContain(">60°<"); expect(s).not.toContain(">90°<"); expect(angles(mask)).toBe("Fold as far as it says: 35° and 60° from flat, and the rest to a square corner."); expect(angles({ ...mask, folds: [{ ...mask.folds![0], deg: 180 }] })).toBe("Fold it right over."); });
  it("adds nothing to a piece that has neither", () => { const p: Flat = { id: "a", name: "A", mat: "felt", n: 1, line: side.line }; expect(angles(p)).toBe(""); expect(lines(piece(p))).toHaveLength(0); });
});
