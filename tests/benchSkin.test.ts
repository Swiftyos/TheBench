// Skins for soft things, against shapes whose flat pieces and stitch counts are known.
import { describe, expect, it } from "vitest";
import { ball, bar, beast, block, limb, person } from "../src/bench/things/any/lumps";
import { fits } from "../src/bench/things/any/passes";
import { change, rounds } from "../src/bench/things/any/rounds";
import { flatten, skin, type Panel, type Pattern } from "../src/bench/things/any/skin";

const { PI, hypot, sin, cos, tan, abs, max, min } = Math, near = (got: number, want: number, off: number) => expect(abs(got - want) / want, `${got} against ${want}`).toBeLessThan(off);
const box = (p: Panel) => { const x = p.line.map((q) => q[0]), y = p.line.map((q) => q[1]); return { wide: max(...x) - min(...x), tall: max(...y) - min(...y) }; }, edge = (p: Panel, open: string) => p.edges.filter((e) => e.open === open).reduce((a, e) => a + e.long, 0), top = { at: [0, 0, 150] as [number, number, number], out: [0, 0, 1] as [number, number, number], name: "top" }, foot = { at: [0, 0, 0] as [number, number, number], out: [0, 0, -1] as [number, number, number], name: "bottom" };
/** Every seam has two sides, and they're the same length. */
const sewable = (p: Pattern, off = 0.015) => { for (const s of p.seams) { expect(s.off, `seam ${s.id} of ${s.a}`).toBeLessThan(off); expect(p.panels.reduce((a, q) => a + q.n * q.edges.filter((e) => e.seam === s.id).length, 0), `edges with ${s.id}`).toBeGreaterThan(1); } };

describe("a skin laid flat", () => {
  it("cuts a cone as one slice of a circle", () => {
    const r = 60, h = 150, s = hypot(r, h), turn = (2 * PI * r) / s, p = flatten(skin([bar("cone", [0, 0, 0], [0, 0, h], r, 0)], 0, [foot]), "cotton"); expect(p.panels).toHaveLength(1); const b = box(p.panels[0]);
    near(b.wide, 2 * s * sin(turn / 2), 0.004); near(b.tall, s, 0.004); near(edge(p.panels[0], "bottom"), 2 * PI * r, 0.004); near(p.area, PI * r * s, 0.006); expect(p.need).toBeLessThan(0.1); sewable(p);
  });
  it("cuts a tin as a strip and two circles", () => {
    const p = flatten(skin([bar("tin", [0, 0, 0], [0, 0, 150], 50)], 0), "cotton"), band = p.panels.find((q) => q.n === 1)!, end = p.panels.find((q) => q.n === 2)!; expect(p.panels).toHaveLength(2); near(box(band).wide, 100 * PI, 0.004); near(box(band).tall, 150, 0.004); near(box(end).wide, 100, 0.006); near(box(end).tall, 100, 0.006); sewable(p);
    expect(new Set(band.edges.map((e) => e.seam)).size, "one letter down the side, one for both ends").toBe(2);
  });
  /* A pipe cut on a slant unrolls to a sine curve, r tan(a) high: cut-the-knot.org/exchange/qa/unfolding2_answer.shtml */
  it("cuts a tube with a slanted end along a sine curve", () => {
    const r = 50, a = PI / 6, p = flatten(skin([bar("tube", [0, 0, 0], [0, 0, 250], r)], 0, [foot, { at: [0, 0, 140], out: [sin(a), 0, cos(a)], name: "slant" }]), "cotton"), q = p.panels[0], low = min(...q.line.map((v) => v[1])); expect(p.panels).toHaveLength(1); near(box(q).wide, 2 * PI * r, 0.005);
    const mid = (min(...q.line.map((v) => v[0])) + max(...q.line.map((v) => v[0]))) / 2; let off = 0, n = 0; for (const e of q.edges) if (e.open === "slant") for (const [x, y] of e.line) { n++; off = max(off, abs(y - low - (140 - r * tan(a) * cos((x - mid) / r)))); } expect(n).toBeGreaterThan(8); expect(off).toBeLessThan(1);
  });
  it("cuts a ball into slices that are all alike, more of them in cloth that gives less", () => {
    const s = () => skin([ball("ball", [0, 0, 75], 75)], 0), a = flatten(s(), "cotton"), b = flatten(s(), "fleece"); for (const p of [a, b]) { expect(p.panels).toHaveLength(1); near(p.area, 4 * PI * 75 * 75, 0.01); near(p.seams[0].long, PI * 75, 0.12); sewable(p); expect(p.seams).toHaveLength(1); } near(box(a.panels[0]).wide, (2 * PI * 75) / a.panels[0].n, 0.01); expect(a.panels[0].n).toBeGreaterThan(b.panels[0].n);
  });
  it("goes round a box with one strip and a top, and marks its corners", () => {
    const p = flatten(skin([block("toaster", [0, 0, 100], [90, 150, 100])], 6, [foot]), "cotton"); expect(p.panels.reduce((a, q) => a + q.n, 0)).toBe(2); const band = p.panels.find((q) => edge(q, "bottom"))!, lid = p.panels.find((q) => q !== band)!; near(box(band).wide, 2 * (192 + 312), 0.004); near(box(band).tall, 206, 0.004); near(box(lid).wide * box(lid).tall, 192 * 312, 0.006); sewable(p); expect(band.marks.filter((m) => /corner/.test(m.says)).length).toBeGreaterThanOrEqual(3);
  });
  it("makes a front, a back and two sleeves for somebody, and every seam has its own letter", () => {
    const p = flatten(skin(person("medium", 52), 22, [{ bare: "neck", gap: 4 }, ...["head", "left hand", "right hand", "left leg", "right leg", "left foot", "right foot"].map((bare) => ({ bare })), { in: "trunk", at: [0, 0, 830], out: [0, 0, -1], name: "hem" }]), "jersey", { names: { trunk: "", "left arm": "Sleeve" } });
    expect(p.panels.map((q) => `${q.name} x${q.n}`).sort()).toEqual(["Back x1", "Front x1", "Sleeve x2"]); expect(p.panels.find((q) => q.name === "Sleeve")!.mirror).toBe(true); expect(p.need).toBeLessThan(1); sewable(p); expect(p.seams).toHaveLength(4); expect(p.panels.find((q) => q.name === "Sleeve")!.marks.some((m) => /seam [A-Z] of (Front|Back)/.test(m.says)), "where the shoulder goes").toBe(true);
  });
  it("tells a dog's back seam from its belly seam", () => {
    const b = beast(560, 230, 480), p = flatten(skin(b, 12, [...new Set(b.map((l) => l.part))].filter((n) => n !== "trunk").map((bare) => ({ bare, gap: 10 }))), "fleece"); sewable(p); for (const q of p.panels) { const by = new Map<string, number[]>(); for (const e of q.edges) if (e.seam) by.set(e.seam, [...(by.get(e.seam) ?? []), e.long]); for (const long of by.values()) near(max(...long), min(...long), 0.05); }
  });
});

describe("rounds of stitches", () => {
  /* Round l of a ball has 2 pi S/W sin(H l/S) stitches: arxiv.org/pdf/2508.10597 */
  it("crochets a ball the way the sum says", () => {
    const S = 75, W = 6.2, H = 5.7, [w] = rounds(skin([ball("ball", [0, 0, S], S)], 0, [], { filled: true }), { wide: W, tall: H, craft: "crochet" }); expect(w.rows).toHaveLength(Math.round((PI * S) / H)); expect(w.rows[0].st).toBe(6); expect(w.lines[0]).toBe("Round 1: 6 in a ring");
    for (let l = 1; l <= w.rows.length / 2; l++) { const want = ((2 * PI * S) / W) * sin((H * l) / S); expect(abs(w.rows[l - 1].st - want), `round ${l}: ${w.rows[l - 1].st} against ${want.toFixed(1)}`).toBeLessThan(3.1); } near(w.stitches, (4 * PI * S * S) / W / H, 0.04);
  });
  it("knits a tube in rounds that are all the same", () => { const [w] = rounds(skin([bar("tube", [0, 0, 0], [0, 0, 150], 50)], 0, [foot, top]), { wide: 4.5, tall: 3.5, craft: "knit" }); expect(w.rows).toHaveLength(43); expect(new Set(w.rows.map((r) => r.st))).toEqual(new Set([70])); });
  it("divides at an armhole and joins again over the shoulder", () => { const w = rounds(skin(person("medium", 52), 30, [...["neck", "head", "left hand", "right hand", "left leg", "right leg", "left foot", "right foot"].map((bare) => ({ bare })), { in: "trunk", at: [0, 0, 830], out: [0, 0, -1], name: "hem" }]), { wide: 4.5, tall: 3.5, craft: "knit" }), from = w.filter((x) => x.part === "trunk"); expect(from[0].from).toBe("edge"); expect(from.map((x) => x.starts)).toEqual(expect.arrayContaining(["front", "back"])); expect(w.find((x) => x.part === "left arm")!.n).toBe(2); });
  it("says a change of count that really comes out right", () => { for (let a = 6; a < 90; a++) for (let b = Math.ceil(a / 2); b <= 2 * a; b++) { const s = change(a, b); let n = a; const m = /^\((?:(\d+), )?(inc|dec)\) × (\d+)(?:, then (\d+))?$/.exec(s); if (m) { const each = Number(m[1] ?? 0) + (m[2] === "inc" ? 1 : 2), times = Number(m[3]); expect(each * times + Number(m[4] ?? 0), `${a} to ${b}: ${s}`).toBe(a); n = a + (m[2] === "inc" ? times : -times); } else if (/^(inc|dec) once/.test(s)) n = a + (s[0] === "i" ? 1 : -1); else if (s === "inc in every stitch") n = 2 * a; else if (s === "") n = a; else expect(s).toMatch(/^dec \d+ times$/); expect(n, `${a} to ${b}: ${s}`).toBe(/^dec \d+ times$/.test(s) ? a : b); } });
});

describe("going through an opening", () => {
  it("measures round what's soft and across what's stiff", () => {
    const b = { name: "ball", lumps: [ball("b", [5, 7, 50], 50)] }, parcel = { name: "parcel", size: [60, 100, 200] as [number, number, number] }; near(fits({ name: "neck", round: 400 }, b, 0).need, 100 * PI, 0.005); near(fits({ name: "neck", round: 400 }, { name: "arm", lumps: [limb("a", [0, 0, 0], [100, 100, 100], 25)], way: [1, 1, 1] }, 0).need, 50 * PI, 0.005); near(fits({ name: "cover", round: 400 }, parcel, 0).need, 320, 0.002); near(fits({ name: "hole", round: 400 }, parcel).need, hypot(60, 100), 0.002);
    expect(fits({ name: "slot", wide: 110, tall: 65 }, parcel).ok).toBe(true); expect(fits({ name: "slot", wide: 65, tall: 110 }, parcel).ok).toBe(true); expect(fits({ name: "slot", wide: 90, tall: 70 }, parcel).ok).toBe(false);
  });
  it("knows a head from its size table, and how long a slit it needs", () => { const l = person("medium").filter((q) => q.part === "head"), f = fits({ name: "neck", round: 380 }, { name: "head", lumps: l }, "cotton"); near(f.need, 575, 0.01); expect(f.ok).toBe(false); expect(fits({ name: "neck", round: 380 + 2 * f.slit }, { name: "head", lumps: l }, "cotton").ok).toBe(true); });
});
