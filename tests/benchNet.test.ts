// Threads, links and falling cloth, against answers that are known beforehand.
import { describe, expect, it } from "vitest";
import type { Vec } from "../src/bench/sim/engine";
import { fall, hung, over } from "../src/bench/things/any/fall";
import { chain, mail, mailOf, through } from "../src/bench/things/any/links";
import { bar, block } from "../src/bench/things/any/lumps";
import { crossings, lace, mesh, plait, rows, tub, turksHead, web } from "../src/bench/things/any/strands";
import { Table } from "../src/bench/things/any/way";
import { lookOf, woven } from "../src/bench/things/any/woven";
import type { Piece } from "../src/bench/things/pieces";

const c = (wide: number, thick = wide, kind = "a") => ({ wide, thick, kind }), pts = (s: unknown): Vec[] => { const p = (s as { p: number[] }).p; return Array.from({ length: p.length / 3 }, (_, i): Vec => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]); }, span = (p: Vec[], k: 0 | 1 | 2) => { const v = p.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; };
/** Every edge of a closed skin is used once each way, and it's the right way out. */
const shut = (s: unknown): number => { const m = s as { p: number[]; t: number[] }, e = new Map<string, number>(); let v = 0; for (let i = 0; i < m.t.length; i += 3) { const [a, b, d] = [m.t[i], m.t[i + 1], m.t[i + 2]]; for (const [x, y] of [[a, b], [b, d], [d, a]]) e.set(`${x},${y}`, (e.get(`${x},${y}`) ?? 0) + 1); const g = (n: number) => [m.p[n * 3], m.p[n * 3 + 1], m.p[n * 3 + 2]], [p, q, r] = [g(a), g(b), g(d)]; v += (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; } for (const [k, n] of e) { const [x, y] = k.split(","); if (n !== 1 || e.get(`${y},${x}`) !== 1) return NaN; } return v; };
const table = () => new Table({ name: "x", ask: "", thing: "x", works: "", way: "net", of: "cloth", W: [500, 500, 500], where: "desk", parts: [] }, []), piece = (name: string): Piece => ({ id: name, name, does: "", n: 1, shape: "sheet", of: "cloth", size: [1, 1, 1], on: -1, side: "top", spot: "middle", moves: "fixed" });

describe("threads", () => {
  it("cross where they should", () => {
    expect(crossings([...rows(200, 120, 9, "up", c(8), 5), ...rows(200, 120, 6, "across", c(8), 5)])).toHaveLength(54);
    // A Turk's head of so many turns and loops has loops × (turns − 1) crossings.
    for (const [turns, loops, n] of [[2, 3, 3], [2, 5, 5], [3, 4, 8], [3, 5, 10], [4, 7, 21]]) expect(crossings([turksHead(80, turns, loops, c(5))])).toHaveLength(n);
    // Every ring of a web meets every spoke.
    expect(crossings(web(200, 12, 8, c(3), c(3)))).toHaveLength(96);
  });
  it("go over and under by turns, touching and no more", () => {
    // A flat weave of threads 2 mm thick is 4 mm thick at the crossings, and weighs what its threads weigh.
    const s = lace([...rows(100, 100, 8, "up", c(6, 2, "a")), ...rows(100, 100, 8, "across", c(6, 2, "b"))]); for (const x of s.solids.values()) { const [lo, hi] = span(pts(x), 0); expect(hi - lo).toBeGreaterThan(3.5); expect(hi - lo).toBeLessThan(4.05); expect(shut(x)).toBeGreaterThan(0); }
    // Crossings are 13.43 mm apart. A thread lies flat across each 6 mm one and climbs 2 mm in the 7.43 mm left. That can't take less than a straight slope, 1.85% more thread, and a smooth S takes 2.25%.
    for (const k of ["a", "b"]) { expect((s.long.get(k) ?? 0) / 800).toBeGreaterThan(1.0185); expect((s.long.get(k) ?? 0) / 800).toBeLessThan(1.0225); }
    // Three strands, plaited. Pulled straight from one crossing to the next, 8 mm up or down each time, a strand is 1.385 times as long as the plait. Lying flat, and climbing at 45 degrees in a smooth S, it's 1.513 times.
    const p = lace(plait(400, 40, 3, { thick: 8, kind: "a" })); expect((p.long.get("a") ?? 0) / 3 / 400).toBeGreaterThan(1.385); expect((p.long.get("a") ?? 0) / 3 / 400).toBeLessThan(1.513);
    // Round threads can't be woven closer than 1.732 times their thickness, and there each is 20.9% longer than the cloth (Peirce 1937: arcs of 60 degrees). Ours climb in an S and not in arcs, which is 3 to 4% too long at worst.
    const L = 19 * Math.sqrt(3) * 4 + 4, w = lace([...rows(L, L, 20, "up", c(4, 4, "a")), ...rows(L, L, 20, "across", c(4, 4, "b"))]); expect((w.long.get("a") ?? 0) / 20 / L / 1.2092).toBeGreaterThan(1); expect((w.long.get("a") ?? 0) / 20 / L / 1.2092).toBeLessThan(1.04);
  });
  it("meet themselves again round a tub", () => {
    const on = tub(200, 140, 50), p = Array.from({ length: 200 }, (_, i) => on((i / 200) * on.round, 0, 0)); expect(Math.max(...p.map((q) => q[0]))).toBeCloseTo(100, 0); expect(Math.max(...p.map((q) => q[1]))).toBeCloseTo(70, 0); const a = on(-on.round / 2, 10, 1), b = on(on.round / 2, 10, 1); expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(0.01);
    expect(mesh(300, 200, 50, c(2)).length).toBeGreaterThan(8);
  });
  it("get their look from what they're called, on any material and size", () => {
    expect([["chainmail", "mail"], ["paper chain", "chain"], ["spider web", "web"], ["braided strap", "plait"], ["netting", "net"], ["knitted body", "knit"], ["woven walls", "weave"], ["roof", undefined]].filter(([n, l]) => lookOf(n!) !== l)).toEqual([]);
    for (const look of ["mail", "chain", "web", "plait", "knot", "net", "knit", "weave"] as const) for (const made of ["steel", "paper", "cloth", "wood", "glass"] as const) for (const [a, b] of [[10, 10], [300, 40], [2500, 1800]]) { const w = woven(look, made, a, b); expect(w.bits.length).toBeGreaterThan(0); expect(w.kg[0] + w.kg[1]).toBeGreaterThan(0); expect(w.bits.every((x) => (x.s as unknown as { p: number[] }).p.every(Number.isFinite))).toBe(true); }
  }, 60000);
});

describe("links", () => {
  it("hang as closely as mail that's sold", () => {
    // Rings to the square foot, European four in one, from theringlord.com/european-4-in-1: 16 SWG 1/4", 16 SWG 5/16", 14 SWG 3/8".
    for (const [inside, wire, n] of [[6.35, 1.626, 3097], [7.94, 1.626, 1824], [9.53, 2.032, 1272]]) { const g = mailOf(inside, wire)!; expect((92903 / (g.across * g.row)) / n).toBeGreaterThan(0.94); expect((92903 / (g.across * g.row)) / n).toBeLessThan(1.06); }
  });
  it("go through four others each, and no more", () => {
    const g = mailOf(8, 1.6)!, D = 9.6; let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { if (!i && !j) continue; const at: Vec = [(i + (Math.abs(j) % 2) / 2) * g.across, j * g.row, 0]; if (through([0, 0, 0], g.lean, at, j % 2 ? -g.lean : g.lean, D)) n++; } expect(n).toBe(4);
    const m = mail(120, 90, 8, 1.6)!; expect(shut(m.solid)).toBeGreaterThan(0); expect(m.metres).toBeCloseTo((m.rings * Math.PI * 9.6) / 1000, 3); expect(mailOf(4, 4)).toBeUndefined();
  });
  it("make a chain as long as its line", () => { const k = chain([[0, -500, 0], [0, 500, 0]], 40, 25, 5), [lo, hi] = span(pts(k.solid), 1); expect(k.links).toBe(33); expect(hi - lo).toBeGreaterThan(970); expect(hi - lo).toBeLessThan(1001); });
});

describe("cloth left to fall", () => {
  it("hangs straight down from a rail, as wide as the rail and as long as it was cut", () => {
    const t = table(), p = piece("Curtain"), f = hung(t, p, [[0, -500, 1400], [0, 500, 1400]], 1300, { full: 2 }), [lo, hi] = span(f.p, 2), [l, r] = span(f.p, 1); expect(hi).toBeCloseTo(1400, 0); expect(1400 - lo).toBeGreaterThan(1300 * 0.96); expect(1400 - lo).toBeLessThan(1300 * 1.04); expect(r - l).toBeGreaterThan(850); expect(r - l).toBeLessThan(1150); expect(f.pulled).toBeLessThan(0.08); expect(f.area).toBeCloseTo(2000 * 1300, 0); expect(shut(f.solid)).toBeGreaterThan(0);
  }, 20000);
  it("lies on a table and hangs over its sides by what's left", () => {
    const t = table(), p = piece("Tablecloth"), f = over(t, p, [block("top", [0, 0, 700], [400, 600, 15], 2)], [1200, 1600]), mid = (u: number, v: number) => f.p[Math.round(v * f.nv) * (f.nu + 1) + Math.round(u * f.nu)]; expect(mid(0.5, 0.5)[2]).toBeGreaterThan(715); expect(mid(0.5, 0.5)[2]).toBeLessThan(719);
    // 200 mm is left over on every side, so the middle of each edge hangs near 515. Corners hang lower.
    for (const [u, v] of [[0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]]) { expect(mid(u, v)[2]).toBeGreaterThan(500); expect(mid(u, v)[2]).toBeLessThan(545); } for (const [u, v] of [[0, 0], [1, 1]]) expect(mid(u, v)[2]).toBeLessThan(500);
    // Nothing of it is inside the table.
    expect(f.p.filter((q) => Math.abs(q[0]) < 398 && Math.abs(q[1]) < 598 && q[2] < 713 && q[2] > 687)).toHaveLength(0);
  }, 20000);
  it("cuts a skirt that fits the waist without gathers", () => {
    const w = Array.from({ length: 48 }, (_, i): Vec => [110 * Math.cos((i / 48) * 2 * Math.PI), 110 * Math.sin((i / 48) * 2 * Math.PI), 900]), t = table(), p = piece("Skirt"), f = hung(t, p, w, 450, { flare: 360, shut: true, over: [bar("leg", [0, 0, 890], [0, 0, 100], 90, 60)] }); const [lo] = span(f.p, 2); expect(f.closed).toBe(true); expect(900 - lo).toBeGreaterThan(400); expect(900 - lo).toBeLessThan(470);
    // A whole circle skirt has a hole as big round as the waist: 691 mm, so 110 across the middle to its edge.
    expect(f.area).toBeCloseTo(Math.PI * (559.7 ** 2 - 109.7 ** 2), -4);
  }, 20000);
  it("comes to rest on the floor", () => { const f = fall({ rect: [400, 400] }, { from: (u, v) => [(v - 0.5) * 400, (u - 0.5) * 400, 60], floor: 0 }); const [lo, hi] = span(f.p, 2); expect(lo).toBeGreaterThan(0); expect(hi).toBeLessThan(8); }, 20000);
});
