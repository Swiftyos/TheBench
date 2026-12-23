import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { Engine, type Patch, type Vec } from "../src/bench/sim/engine";
import { folding } from "../src/bench/things/recipes/paper-parts";
import { rect, type V2 } from "../src/bench/machine/solid";
const area = (l: V2[]) => Math.abs(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const mid = (l: V2[]) => { let a = 0, y = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length], k = p[0] * q[1] - q[0] * p[1]; a += k; y += k * (p[1] + q[1]); }); return y / (3 * a); };
it("scan", async () => {
  const e = await Engine.load(readFileSync(process.env.WASM!)); const out: string[] = [], w = 210, h = 297, H = h / 2, W = w / 2;
  for (const pre of [0, 20, 30, 40]) for (const dy of [0.064, 0.12, 0.18, 0.24]) for (const dd of [0.1, 0.14]) {
    const under = { behind: true as const }, F = folding(rect(w, h)); let T = H; if (pre) { F.fold([-W, H - pre], [W, H - pre], under); T = H - pre; }
    const y = T - W - w * dy; F.fold([0, T], [W, T - W], under).fold([-W, T - W], [0, T], under).fold([-W, y], [W, y], { ...under, tag: () => "tip" }).fold([0, y], [W, y - W], { ...under, tag: () => "corner" }).fold([-W, y - W], [0, y], { ...under, tag: () => "corner" }).fold([W, y - W], [-W, y - W], { ...under, which: (p) => p.tag === "tip" });
    const all = F.ply.reduce((m, p) => m + area(p.now), 0), com = F.ply.reduce((m, p) => m + area(p.now) * mid(p.now), 0) / all, d = w * dd, tip = w * 0.065, edges = (x: number): V2 => { const ys = F.ply.flatMap((p) => p.now.flatMap((a, i) => { const b = p.now[(i + 1) % p.now.length]; return (a[0] - x) * (b[0] - x) < 0 ? [a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])] : []; })); return [Math.max(...ys), Math.min(...ys)]; };
    const wide = Math.max(...F.ply.flatMap((p) => p.now.map((q) => q[0]))), shape = Array.from({ length: 10 }, (_, i) => d + ((wide - tip - d) * (i + (i ? 0 : 0.02) - (i === 9 ? 0.02 : 0))) / 9).map((x) => ({ x: x - d, e: edges(x) })), S = 2 * shape.slice(1).reduce((m, q, i) => m + ((q.x - shape[i].x) * (q.e[0] - q.e[1] + shape[i].e[0] - shape[i].e[1])) / 2, 0), chord = S / (2 * (wide - tip - d));
    const P: Patch[] = [1, -1].flatMap((s) => shape.slice(1).map((q, i) => ({ in: [shape[i].e[0] / 1000, (s * shape[i].x) / 1000, 0] as Vec, out: [q.e[0] / 1000, (s * q.x) / 1000, 0] as Vec, chord: [(shape[i].e[0] - shape[i].e[1]) / 1000, (q.e[0] - q.e[1]) / 1000] as [number, number], across: 2, along: 6, tip: i === shape.length - 2 }))), o = e.wing(P, P.length, [com / 1000, 0, 0], [{ alpha: 0 }, { alpha: 0.05 }]);
    out.push(`glider pre ${pre} dy ${dy} d ${dd}: com ${(y - com).toFixed(0)} from nose, length ${(y + H).toFixed(0)}, margin ${(((com - o.neutral * 1000) / chord) * 100).toFixed(1)}%, chord ${chord.toFixed(0)}, k ${o.k.toFixed(3)} torn ${F.torn().toFixed(3)} deep ${F.deep()}`);
  }
  for (const f of [7, 8, 9, 10, 12]) for (const n of [4, 5, 6, 7, 8]) { const L0 = 105, long = L0 - n * f, r = 44; if (long < 30) continue; const com = (((n + 1) * f * f) / 2 + (long - f) * (f + (long - f) / 2)) / L0, N = 20, a = (i: number) => (i / N) * Math.PI * 2, P: Patch[] = Array.from({ length: N }, (_, i) => ({ in: [0, (r * Math.cos(a(i))) / 1000, (r * Math.sin(a(i))) / 1000], out: [0, (r * Math.cos(a(i + 1))) / 1000, (r * Math.sin(a(i + 1))) / 1000], chord: [long / 1000, long / 1000], across: 1, along: 6, tip: false })), o = e.wing(P, P.length, [-com / 1000, 0, 0], [{ alpha: 0 }, { alpha: 0.05 }]); out.push(`ring f ${f} n ${n} long ${long}: com ${com.toFixed(1)} lift ${(-o.neutral * 1000).toFixed(1)} margin ${((-o.neutral * 1000 - com) / long * 100).toFixed(1)}%`); }
  writeFileSync(process.env.OUT!, out.join("\n")); expect(1).toBe(1);
});
