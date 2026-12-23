// The quick sweep of every joint against a slow one, on real machines: every pair of parts is moved half a millimetre at a time (a quarter on a slide) and cut for real, without any of the sweep's short cuts.
import { beforeAll, describe, expect, it } from "vitest";
import type { Kernel } from "../src/bench/geometry";
import { clashes, dangling, recorded, travels } from "../src/bench/lab/clash";
import { restOf, type Built } from "../src/bench/machine/model";
import { add, dot, type Engine, euler, len, type Mat, mul, sub, times, turned, unit, type Vec } from "../src/bench/sim/engine";
import { build } from "../src/bench/studio/plan";
import { find } from "./benchSweep";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); });
const DEG = 180 / Math.PI;
const spin = (u: Vec, a: number): Mat => { const [x, y, z] = u, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
/** What the sweep leaves out on purpose, said again here so that a slip in either shows. */
const GIVES = /^(foam-tape|belt|track|chain|strap|skirt|bristle|brush|cable|cord|rope|loom|wire|felt|cloth|seal|grip|cushion|pad-|sole|paw|spring|string|net|sail)/, SOFT = /^(tpu|epp|nylonskirt|rubber|felt|canvas|cotton|fleece|leather|yarn|eva|rope)$/, PAIRED: [RegExp, RegExp][] = [[/^mgn\d+-block/, /^mgn\d+-\d/], [/^roller/, /^channel/], [/^(nut-|ball-?nut)/, /^(t8|ball-?screw|sfu)/], [/^cell-/, /./], [/^keycap/, /^(keyboard|key-)/], [/^stick-cap/, /^stick-module/], [/-(cap|button)$/, /^tact/]];
/** Every pair on every joint, moved a little at a time and cut for real. Gives back each hit that comes before the sweep says it's free. */
function slow(b: Built): { ways: number; missed: string[] } {
  const { Manifold, Mesh } = k.m as any, { items, links } = b.m, { still, joints } = travels(k, b), rest = restOf(links), loose = dangling(b), known = new Set(still.map((h) => `${Math.min(h.a, h.b)}|${Math.max(h.a, h.b)}`)), missed: string[] = []; let ways = 0;
  const men = items.map((it, n) => { if (it.own || (!/^tyre/.test(it.type) && (GIVES.test(it.type) || SOFT.test(String(it.mat ?? ""))))) return null; const use = it.how === "buy" ? b.shapes[n] : b.shapes[n].slice(0, 1); if (!use.some((s) => s.triangles.length)) return null; const l = rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)), parts = use.map((s) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))), raw = parts.length > 1 ? Manifold.union(parts) : parts[0], man = raw.transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, ...t, 1]); for (const p of new Set([...parts, raw])) p.delete(); if (man.isEmpty()) { man.delete(); return null; } const { min, max } = man.boundingBox(); return { man, mid: mul(add(min, max), 0.5), r: len(sub(max, min)) / 2 }; });
  const excused = (a: number, c: number) => PAIRED.some(([p, q]) => (p.test(items[a].type) && q.test(items[c].type)) || (p.test(items[c].type) && q.test(items[a].type))) || [[a, c], [c, a]].some(([s, p]) => { const l = items[s].through; return !!l && (l.includes(p) || (/^mgn\d+-block/.test(items[p].type) && l.some((i) => /^mgn\d+-\d/.test(items[i].type)))); });
  try {
    for (const J of joints) { const l = links[J.joint]; if (loose.has(J.joint)) continue; const under = new Set([J.joint]); links.forEach((x, i) => { if (under.has(x.parent)) under.add(i); }); const u = unit(turned(times(rest[l.parent].turn, euler(l.turn)), l.axis)), P = rest[J.joint].at, hinge = l.joint === "hinge", step = hinge ? 0.5 : 0.25, far = (n: number) => { const d = sub(men[n]!.mid, P); return Math.sqrt(Math.max(0, dot(d, d) - dot(d, u) ** 2)) + men[n]!.r; };
      const list = items.flatMap((x, a) => (men[a] && under.has(x.link) ? items.flatMap((y, c) => (men[c] && !under.has(y.link) && !known.has(`${Math.min(a, c)}|${Math.max(a, c)}`) && !excused(a, c) ? [[a, c]] : [])) : []));
      for (const end of [0, 1] as const) { const all = Math.abs(J.free[end] - l.q), way = J.set[end] > l.q ? 1 : -1; if (all < 1e-6) continue; ways++; let first = all, said1 = "";
        for (const [a, c] of list) { const A = men[a]!, C = men[c]!, pace = hinge ? Math.max(1, Math.min(far(a), far(c))) : 1000, steps = Math.ceil((all * pace) / step); for (let n = 1; n < steps; n++) { const s = (all * n) / steps; if (s >= first) break; const R: Mat = hinge ? spin(u, way * s) : [1, 0, 0, 0, 1, 0, 0, 0, 1], t: Vec = hinge ? sub(P, turned(R, P)) : mul(u, way * s * 1000), apart = len(sub(add(turned(R, A.mid), t), C.mid)) - A.r - C.r; if (apart > 0) { n += Math.max(0, Math.floor(apart / step) - 1); continue; }
            const m = A.man.transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, ...t, 1]), both = m.intersect(C.man); try { if (both.isEmpty()) continue; const mm3 = both.volume(), deep = (2 * mm3) / both.surfaceArea(); if (mm3 < 6 || deep < 0.12) continue; if (hinge && (items[c].link === l.parent || items[a].link === J.joint)) { const { vertProperties: v, numProp: np } = both.getMesh(); let out = 0; for (let i = 0; i < v.length; i += np) { const w = sub([v[i], v[i + 1], v[i + 2]], P); out = Math.max(out, len(sub(w, mul(u, dot(w, u))))); } if (out < 7) continue; } first = s; said1 = `${l.name}: said to be free to ${(all * (hinge ? DEG : 1000)).toFixed(2)}, but at ${(s * (hinge ? DEG : 1000)).toFixed(2)} the ${items[a].type} and the ${items[c].type} share ${mm3.toFixed(1)} mm³`; break; } finally { both.delete(); m.delete(); } } }
        if (said1) missed.push(said1); } }
  } finally { for (const m of men) m?.man.delete(); } return { ways, missed };
}
describe("the quick sweep misses nothing the slow way finds", () => {
  for (const [list, name, least] of [["make", "pills", 3], ["make", "flaps", 5], ["house", "doorbell", 2], ["house", "cyberdeck", 1], ["arms", "pan", 4]] as const) it(`${name}`, () => { const b = build(k, e, find(list, name)), { ways, missed } = slow(b); expect(missed).toEqual([]); expect(ways).toBeGreaterThanOrEqual(least); }, 150000);
  it("and a run is the same twice", () => { const b = build(k, e, find("make", "pills")), look = () => clashes(k, b, recorded(e, b)).map((f) => [f.id, f.ok, f.value]); expect(look()).toEqual(look()); }, 150000);
});
