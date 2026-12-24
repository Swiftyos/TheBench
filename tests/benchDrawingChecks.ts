// Checks for every blueprint and diagram. The benchDrawings*.test.ts files each run a share of the builds.
import { beforeAll, describe, expect, it } from "vitest";
import { blueprints, features, panelDxf, type Drawing } from "../src/bench/blueprints";
import { PARTS } from "../src/bench/catalogue";
import { STARTERS } from "../src/bench/design";
import { build, loadKernel, type Build, type Kernel } from "../src/bench/geometry";
import { FRONT, look } from "../src/bench/lines";
import { sanitize, togglePart, type Spec } from "../src/bench/spec";
import { diagrams } from "../src/bench/diagrams";
import { SPACE, TITLE } from "../src/bench/sheet";

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const randomSpec = (n: number): Spec => {
  const r = dice(n * 7919);
  return sanitize({ name: `Random build ${n}`, parts: PARTS.filter(() => r() < 0.4).map((p) => p.id), rules: [], form: r() < 0.5 ? "desk" : "box", power: r() < 0.5 ? "usb" : "battery", look: { label: r() < 0.8 ? `NO ${n}` : "", corner: 2 + r() * 10, wall: 1.6 + r() * 2.4, room: r() * 20 } });
};
const everything = sanitize({ name: "Everything at once", form: "desk", power: "battery", parts: PARTS.map((p) => p.id), rules: [] });
const every = [...STARTERS.map((s) => s.spec), everything, togglePart(everything, "wheels"), sanitize({ name: "Empty" }), ...Array.from({ length: 26 }, (_, i) => randomSpec(i + 1))];

/** The same checks on every `of`th build, so several files can share the work and run side by side. */
export const checkDrawings = (part: number, of: number) => describe(`blueprints, part ${part + 1} of ${of}`, () => {
  const specs = every.filter((_, i) => i % of === part);
  let made: { spec: Spec; b: Build; sheets: Drawing[] }[];
  beforeAll(async () => {
    const kernel: Kernel = await loadKernel();
    made = specs.map((spec) => { const b = build(kernel, spec); return { spec, b, sheets: blueprints(kernel, spec, b, { date: "2026-01-31" }) }; });
  }, 60_000);

  it("never writes over other lettering, the title block or the edge", () => {
    const bad: string[] = [];
    for (const { spec, sheets } of made) for (const d of sheets) d.words.forEach((a, i) => {
      const at = `${spec.name} / ${d.id}: "${a.s}"`, over = (b: { x0: number; x1: number; y0: number; y1: number }, by = 0.15) => a.x0 < b.x1 - by && b.x0 < a.x1 - by && a.y0 < b.y1 - by && b.y0 < a.y1 - by;
      if (i >= d.framed) {
        if (a.x0 < SPACE.x0 || a.x1 > SPACE.x1 || a.y0 < SPACE.y0 || a.y1 > SPACE.y1) bad.push(at + " leaves the sheet");
        if (over({ x0: TITLE.x, x1: 410, y0: TITLE.y, y1: 287 })) bad.push(at + " is on the title block");
        if (over({ x0: 300, x1: 410, y0: 10, y1: 20 })) bad.push(at + " is on the revision table");
      }
      for (const b of d.words.slice(i + 1)) if (over(b)) bad.push(`${at} runs into "${b.s}"`);
    });
    expect(bad.slice(0, 25)).toEqual([]);
  });
  it("keeps every line off the title block, the revision table and the margin", () => {
    const bad: string[] = [], hit = (a: Drawing["lines"][number], b: Drawing["lines"][number]) => a.x0 < b.x1 - 0.2 && b.x0 < a.x1 - 0.2 && a.y0 < b.y1 - 0.2 && b.y0 < a.y1 - 0.2;
    for (const { spec, sheets } of made) for (const d of [...sheets, ...diagrams(spec, "2026-01-31")]) {
      expect(d.lines.length, d.id).toBeGreaterThan(0);
      const wrong = d.lines.filter((l) => hit(l, { x0: TITLE.x, x1: 410, y0: TITLE.y, y1: 287 }) || hit(l, { x0: 300, x1: 410, y0: 10, y1: 20 }) || l.x0 < SPACE.x0 - 0.3 || l.x1 > SPACE.x1 + 0.3 || l.y0 < SPACE.y0 - 0.3 || l.y1 > SPACE.y1 + 0.3);
      if (wrong.length) bad.push(`${spec.name} / ${d.id}: ${wrong.length} lines, first ${JSON.stringify(wrong[0])}`);
    }
    expect(bad.slice(0, 12)).toEqual([]);
  });
  it("numbers the sheets and never claims approval", () => {
    for (const { sheets } of made) sheets.forEach((d, i) => {
      expect(d.svg).toContain(`>${i + 1}/${sheets.length}<`);
      expect(d.svg).toContain("DRAFT. Not released"); expect(d.svg).toContain("Nobody yet"); expect(d.svg).not.toMatch(/NaN|undefined|Infinity/);
    });
  });
  it("lists every hole the panel really has, at the place the solid has it", () => {
    for (const { spec, b } of made) {
      const p = b.pieces.find((q) => q.name === "panel")!, L = b.layout, seen = look([p.shape], FRONT, { cells: 500 });
      const f = features(p.tree, L);
      for (const q of f) expect(seen.at(q.x - L.w / 2, q.y - L.h / 2), `${spec.name} ${q.what}`).toBeNull();
      // Area of the plate from the table must equal area from the solid, engraving aside.
      const holes = f.reduce((n, q) => n + (q.op.k === "rod" ? Math.PI * q.op.r ** 2 : q.op.k === "box" ? q.op.size[0] * q.op.size[1] : 0), 0), fit = b.pieces.find((q) => q.name === "fit-test")!, base = fit.tree.base;
      const corner = base.k === "slab" ? Math.max(0.2, Math.min(base.r, L.w / 2 - 0.5, L.h / 2 - 0.5)) : 0, area = L.w * L.h - (4 - Math.PI) * corner ** 2 - holes;
      // Holes that touch (none should) or are missing would show up here. 0.3% covers circles made of short straight lines.
      expect(Math.abs(fit.volume / 0.8 - area) / area, spec.name).toBeLessThan(0.003);
    }
  });
  it("writes the panel as a DXF with every hole", () => {
    for (const { b } of made) {
      const tree = b.pieces.find((q) => q.name === "panel")!.tree, dxf = panelDxf(tree);
      expect(dxf.match(/^CIRCLE$/gm)?.length ?? 0).toBe(tree.cuts.filter((c) => c.k === "rod").length);
      expect(dxf.match(/^ARC$/gm)).toHaveLength(4); expect(dxf).not.toContain("NaN"); expect(dxf.endsWith("EOF\n")).toBe(true);
    }
  });
});
