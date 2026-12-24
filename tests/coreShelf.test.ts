// The shelf of bought parts. Every part's drawing is held against its ports, its size and its weight, and parts that go together are put together to see that they fit.
import { beforeAll, describe, expect, it } from "vitest";
import { about, find, ids, meet, spotAt, thing } from "../src/bench/core/shelf";
import { FROM, ROWS } from "../src/bench/core/shelf/facts";
import { looking } from "../src/bench/core/shelf/make";
import { rig } from "../src/bench/core/rig";
import { isNo, type Port, type PortKind, type Pose, type Thing } from "../src/bench/core/types";
import { about as spin, assemble } from "../src/bench/machine/model";
import { eulerOf } from "../src/bench/machine/limbs";
import { box, put, rod, solidOf, type V2 } from "../src/bench/machine/solid";
import { MAINS } from "../src/bench/materials/main";
import type { Kernel } from "../src/bench/geometry";
import { add, cross, dot, EYE, len, mul, sub, turned, type Engine, type Mat, type Vec } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let k: Kernel, e: Engine; beforeAll(async () => { ({ k, e } = await tools()); }, 60000);
type Man = ReturnType<typeof solidOf>;
const HERE: Pose = { at: [0, 0, 0], turn: EYE }, port = (t: Thing, id: string): Port => { const p = t.ports.find((x) => x.id === id); if (!p) throw new Error(`${t.id} has no ${id}: ${t.ports.map((x) => x.id)}`); return p; };

// ---- a drawing, to measure ----
/** Everything drawn of a thing, as one lump standing at a pose. */
function lump(t: Thing, at: Pose = HERE): Man {
  const all = t.pieces.flatMap((p) => p.bits.map((b) => ({ s: b.s, p: p.pose }))), one = all.map(({ s, p }) => solidOf(k, put(put(s, p.at, eulerOf(p.turn)), at.at, eulerOf(at.turn)))); const m = (k.m as any).Manifold.union(one) as Man; one.forEach((x) => x.delete()); return m;
}
type Skin = { far(p: Vec): number; inside(p: Vec): boolean; tris: number };
/** How far a place is from the nearest bit of surface, and whether it's in the stuff. */
function skin(m: Man): Skin {
  const g = m.getMesh(), n = g.numProp, v = g.vertProperties, T = g.triVerts, c = T.length / 3, P = (i: number): Vec => [v[i * n], v[i * n + 1], v[i * n + 2]], tri = Array.from({ length: c }, (_, i) => { const a = P(T[i * 3]), b = P(T[i * 3 + 1]), d = P(T[i * 3 + 2]), mid = mul(add(add(a, b), d), 1 / 3); return { a, b, d, mid, r: Math.max(len(sub(a, mid)), len(sub(b, mid)), len(sub(d, mid))) }; });
  const near = (p: Vec, a: Vec, b: Vec, c: Vec): number => {
    const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return len(ap); const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return len(bp); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return len(sub(ap, mul(ab, d1 / (d1 - d3))));
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return len(cp); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return len(sub(ap, mul(ac, d2 / (d2 - d6)))); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return len(sub(sub(p, b), mul(sub(c, b), w))); }
    const s = 1 / (va + vb + vc); return len(sub(ap, add(mul(ab, vb * s), mul(ac, vc * s)))); };
  const way: Vec = [0.5310961, 0.7219283, 0.4437227];
  return { tris: c, far: (p) => { let best = Infinity; for (const t of tri) { if (len(sub(p, t.mid)) - t.r >= best) continue; const d = near(p, t.a, t.b, t.d); if (d < best) best = d; } return best; },
    inside: (p) => { let hits = 0; for (const { a, b, d } of tri) { const e1 = sub(b, a), e2 = sub(d, a), h = cross(way, e2), q = dot(e1, h); if (Math.abs(q) < 1e-12) continue; const f = 1 / q, s = sub(p, a), u = f * dot(s, h); if (u < 0 || u > 1) continue; const w = cross(s, e1), z = f * dot(way, w); if (z < 0 || u + z > 1) continue; if (f * dot(e2, w) > 1e-9) hits++; } return hits % 2 === 1; } };
}
/** How much stuff a round bar would run into. */
const inTheWay = (m: Man, d: number, from: Vec, to: Vec): number => { const way = sub(to, from), z = mul(way, 1 / len(way)), o: Vec = Math.abs(z[2]) > 0.9 ? [0, 0, 0] : Math.abs(z[0]) > 0.9 ? [0, 90, 0] : [-90, 0, 0], b = solidOf(k, { k: "rod", r: d / 2, len: len(way), at: mul(add(from, to), 0.5), turn: o, n: 24 }), i = m.intersect(b), v = i.volume(); i.delete(); b.delete(); return v; };
/** How deep one goes into the other, mm: how far in the furthest corner of what they share is, or how thick that is on the whole, whichever is more. A screw's head just as thick as the plate it's in has every corner on a surface, so corners alone would miss it. */
function bites(a: Man, b: Man): number {
  const i = a.intersect(b); if (i.volume() < 1e-3) { i.delete(); return 0; } const parts = i.decompose(); i.delete(); const A = skin(a), B = skin(b); let deep = 0;
  for (const q of parts) { const v = q.volume(); if (v > 1e-4) { deep = Math.max(deep, (2 * v) / q.surfaceArea()); const g = q.getMesh(), n = g.numProp; for (let j = 0; j < g.vertProperties.length; j += n) { const p: Vec = [g.vertProperties[j], g.vertProperties[j + 1], g.vertProperties[j + 2]]; deep = Math.max(deep, A.far(p), B.far(p)); } } q.delete(); } return deep;
}
const ring = (p: Port, r: number, along: number, n = 8, spot: V2 = [0, 0]): Vec[] => Array.from({ length: n }, (_, i) => add(spotAt(p, [spot[0] + r * Math.cos(((i + 0.5) * 2 * Math.PI) / n), spot[1] + r * Math.sin(((i + 0.5) * 2 * Math.PI) / n)]), mul(p.out, along)));
/** The corners of a face, each half a millimetre in from both its edges. */
const inwards = (l: V2[]): V2[] => l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], side = (f: V2, t: V2): V2 => { const d = Math.hypot(t[0] - f[0], t[1] - f[1]) || 1; return [(f[1] - t[1]) / d, (t[0] - f[0]) / d]; }, m = side(a, p), n = side(p, b), s = 0.5 / (1 + m[0] * n[0] + m[1] * n[1]); return [p[0] + s * (m[0] + n[0]), p[1] + s * (m[1] + n[1])]; });

// ---- what each kind of port promises ----
const NEAR = 0.6;
type Look = { t: Thing; m: Man; s: Skin; sizes: (typeof ROWS)[string]["ports"][number][4]; say: (what: string) => void };
const onSkin = (o: Look, ps: Vec[], what: string) => { const d = ps.map((p) => o.s.far(p)), w = Math.max(...d); if (w > NEAR) o.say(`${what} is ${w.toFixed(2)} mm off the surface`); };
/** Beside it is stuff all the way round, or nearly: it's down a hole. */
const downAHole = (o: Look, p: Port, wide: number) => { const back = add(p.at, mul(p.out, -0.5)), x = cross(p.up, p.out), side = [x, mul(x, -1), p.up, mul(p.up, -1)].filter((w) => { for (let q = 0.1; q <= wide; q += 0.1) if (o.s.inside(add(back, mul(w, q)))) return true; return false; }).length; return !o.s.inside(back) && side >= 3; };
/** What a slot lets a screw do: its middle, and both ends. */
const along = (o: Look, p: Port, s: V2): V2[] => { const t = o.sizes.slot; if (!t) return [s]; const [a, b] = Math.abs(p.out[0]) > 0.5 ? [[0, 1, 0], [0, 0, 1]] as Vec[] : Math.abs(p.out[1]) > 0.5 ? [[1, 0, 0], [0, 0, 1]] as Vec[] : [[1, 0, 0], [0, 1, 0]] as Vec[], v = add(mul(a, t[0] / 2), mul(b, t[1] / 2)), x = cross(p.up, p.out), q: V2 = [dot(v, x), dot(v, p.up)]; return [s, [s[0] + q[0], s[1] + q[1]], [s[0] - q[0], s[1] - q[1]]]; };
const RULES: { [K in PortKind]: (p: Port<K>, o: Look) => void } = {
  holes: (p, o) => {
    const { spots, d, deep, face, thread } = p.is, over = o.sizes.over ?? 0; if (!spots.length) o.say("has no holes in it"); expect(spots.every((s) => s.every(Number.isFinite))).toBe(true);
    for (const mid of spots) for (const [i, s] of along(o, p, mid).entries()) {
      const a = spotAt(p, s), end = add(a, mul(p.out, -deep)); const hit = inTheWay(o.m, d - 0.02, add(a, mul(p.out, 0.4)), end); if (hit > 0.02) o.say(`hole at ${s} has ${hit.toFixed(2)} mm³ in it`); if (!(inTheWay(o.m, d + 1.2, a, end) > 0.2 * deep)) o.say(`hole at ${s} is wider than ${d}`);
      if (!o.sizes.slot) onSkin(o, ring(p, d / 2 + 0.3, -over, 8, s), `the rim of the hole at ${s}`); else if (!i) { const t = o.sizes.slot, l = Math.hypot(...t), [u, w] = along(o, p, mid).slice(1), n: V2 = [-(w[1] - u[1]) / l, (w[0] - u[0]) / l]; onSkin(o, [1, -1].map((q) => spotAt(p, [s[0] + n[0] * q * (d / 2 + 0.3), s[1] + n[1] * q * (d / 2 + 0.3)])), `the side of the slot at ${s}`); } if (!thread && !o.sizes.sunk && !o.sizes.slot) onSkin(o, ring(p, d / 2 + 0.4, -deep, 8, s), `the far side of the hole at ${s}, ${deep} mm in,`); }
    onSkin(o, inwards(face).map((q) => add(spotAt(p, q), mul(p.out, -over))), "a corner of its face"); },
  shaft: (p, o) => { const { d, long } = p.is; round(p, o, d, long); if (o.sizes.capped) return; const tip = add(p.at, mul(p.out, long)); if (inTheWay(o.m, d - 0.1, add(tip, mul(p.out, 0.1)), add(tip, mul(p.out, 2))) > 0.02) o.say("doesn't end where it says"); if (o.s.far(tip) > NEAR) o.say(`its tip is ${o.s.far(tip).toFixed(2)} mm off`); },
  seat: (p, o) => round(p, o, p.is.d, p.is.long),
  pin: (p, o) => { for (const f of [-0.5, 0, 0.5]) onSkin(o, ring(p, p.is.d / 2, f * p.is.long), "its side"); },
  bore: (p, o) => { const { d, long } = p.is, { wh } = p.is as { wh?: V2 }; if (wh) { const [w, h] = wh; for (const f of [0.02, 0.5, 0.98]) for (const [x, y] of [[0, 0], [w / 2 - 0.3, h / 2 - 0.3], [0.3 - w / 2, h / 2 - 0.3], [w / 2 - 0.3, 0.3 - h / 2]] as V2[]) if (o.s.inside(add(spotAt(p, [x, y]), mul(p.out, -long * f)))) o.say(`${x}, ${y} is in the way ${(f * long).toFixed(1)} mm in`); return; }
    const end = add(p.at, mul(p.out, -long)), hit = inTheWay(o.m, d - 0.02, add(p.at, mul(p.out, 0.4)), end); if (hit > 0.02) o.say(`has ${hit.toFixed(2)} mm³ in it`); if (!(inTheWay(o.m, d + 1.2, p.at, end) > 0.3 * long)) o.say(`is wider than ${d}`); },
  face: (p, o) => onSkin(o, inwards(p.is.line).map((q) => spotAt(p, q)), "a corner of it"),
  eye: (p, o) => { const { d } = p.is, free = inTheWay(o.m, d - 0.05, add(p.at, mul(p.out, -3)), add(p.at, mul(p.out, 3))) < 0.02 && inTheWay(o.m, d + 1.5, add(p.at, mul(p.out, -3)), add(p.at, mul(p.out, 3))) > 0.2, about_ = ring(p, d / 2, 0).every((q) => o.s.far(q) <= NEAR); if (!free && !about_) o.say(`a ${d} mm cord goes neither through it nor round it`); },
  window: (p, o) => { if (o.s.far(p.at) > NEAR && !downAHole(o, p, 20)) o.say(`is ${o.s.far(p.at).toFixed(2)} mm off the surface`); if (p.is.for !== "seen" || p.is.back > 0) for (const f of [0.7, 2, 5, 9]) if (o.s.inside(add(p.at, mul(p.out, f)))) o.say(`something is in front of it, ${f} mm out`); },
  plug: (p, o) => { if (o.s.far(p.at) > NEAR && !downAHole(o, p, 14)) o.say(`is ${o.s.far(p.at).toFixed(2)} mm off the surface, and not down a hole`); /* Its own pins or tabs may stand out in front, and nothing else. */ for (const f of [0.7, 2, 5, 9]) if ([-1.5, 1.5].some((u) => o.s.inside(add(p.at, add(mul(p.out, f), mul(p.up, u)))))) o.say(`something is in front of it, ${f} mm out`); if (p.is.pins.some((q) => !q.name)) o.say("a pin has no name"); },
  foot: (p, o) => onSkin(o, [p.at], "it") };
function round(p: Port, o: Look, d: number, long: number) {
  const { wh } = p.is as { wh?: V2 }; for (const f of long ? [0, 0.25, 0.5, 0.75] : [0]) onSkin(o, wh ? ([[wh[0] / 2, wh[1] / 2 - 0.4], [-wh[0] / 2, wh[1] / 2 - 0.4], [wh[0] / 2 - 0.4, -wh[1] / 2], [0.4 - wh[0] / 2, -wh[1] / 2]] as V2[]).map((q) => add(spotAt(p, q), mul(p.out, f * long + 0.01))) : ring(p, d / 2, f * long), `its side, ${(f * long).toFixed(1)} mm along,`); }

/** Says everything that's wrong at once, not just the first. */
const clean = (l: string[]) => { if (l.length) throw new Error(`${l.length} wrong:\n${l.join("\n")}`); };
/** Every size a part is sold in, or the only one. */
const sizesOf = (id: string): (number | undefined)[] => { const a = about(id); return a.sold ? [...new Set([undefined, ...a.sold])] : [undefined]; };
/** What makers and standards say, read again on their own pages on 24 December 2026, against what's drawn. Between these two heights: how far across it is along x and y, and how tall. */
const MAKERS: [id: string, from: number, to: number, across: [x: number, y: number, tall?: number], says: string][] = [
  ["washer-m6", -1, 9, [12, 12, 1.6], "DIN 125 of 1990"], ["washer-m8", -1, 9, [16, 16, 1.6], "DIN 125 of 1990"], ["washer-m10", -1, 9, [20, 20, 2], "DIN 125 of 1990"], ["hexbolt-m8", -20, 0, [15, 13, 5.3], "DIN 933 of 1987"], ["hexbolt-m10", -20, 0, [19.6, 17, 6.4], "DIN 933 of 1987"],
  // Its case below its ears, which is what a pocket for it has to take.
  ["mg90s", -60, 0, [22.8, 12.4, 18.5], "TowerPro's page"],
  ["wood-insert-m4", -60, 1, [8.5, 8.5, 10], "TFC's brochure, type IDH"], ["wood-insert-m5", -60, 1, [11.5, 11.5, 10], "TFC's brochure, type IDH"], ["wood-insert-m6", -60, 1, [12.5, 12.5, 13], "TFC's brochure, type IDH"], ["wood-insert-m8", -60, 1, [14.5, 14.5, 13], "TFC's brochure, type IDH"],
  // Its foot is the widest part of it. Its thread has two flat sides.
  ["tool-clip-10", -1, 4, [15.5, 6.35], "Terry's sheet"], ["push-button-16", -5, -0.5, [15.56, 14.89], "Adafruit's page"],
  ["supply-12v5a", -60, 60, [120, 55, 33], "its shop's page"],
  // The part of their shafts that has a flat on it: 0.5 mm less one way than the other.
  ["nema17-38", 5.2, 60, [5, 4.5], "its maker's drawing"], ["nema17-40", 2.2, 60, [5, 4.5], "its maker's drawing"],
  // 0.136 inch wire with a 13/32 inch eye, and 0.159 with 15/32.
  ["screw-eye-10", -60, 60, [17.2, 3.45, 35], "shops' listings of National Hardware's no. 10"], ["screw-eye-8", -60, 60, [20, 4.04, 41], "shops' listings of National Hardware's no. 8"] ];
/** What a number may be out by because somebody rounded it: half of its last digit. */
const rounded = (v: number) => { const d = String(v).split(".")[1]?.length ?? 0; return 0.5 * 10 ** -d; };

describe("every part on the shelf", () => {
  it("has its ports where the drawing has them", () => {
    const wrong: string[] = [];
    for (const id of ids()) { const t = thing(id), m = lump(t), s = skin(m), row = ROWS[id];
      for (const p of t.ports) { const say = (x: string) => wrong.push(`${id} ${p.id} (${p.kind}): ${x}`), spec = row.ports.find((q) => q[0] === p.id); if (Math.abs(len(p.out) - 1) > 1e-9 || Math.abs(len(p.up) - 1) > 1e-9 || Math.abs(dot(p.out, p.up)) > 1e-9) say("up isn't square to out"); if (p.body && !t.bodies?.some((b) => b.id === p.body)) say(`is on ${p.body}, and there's no such body`);
        (RULES[p.kind] as (p: Port, o: Look) => void)(p, { t, m, s, sizes: spec?.[4] ?? {}, say }); }
      m.delete(); }
    clean(wrong);
  }, 60000);

  it("is as big and as heavy as it says, at every length it's sold in", () => {
    const wrong: string[] = [];
    for (const id of ids()) for (const long of sizesOf(id)) {
      const r = ROWS[id], t = thing(id, long === undefined ? {} : { long }), m = lump(t), v = m.volume(), b = m.boundingBox(), kg = t.pieces.reduce((a, p) => a + p.kg, 0), want = [...r.size], c = r.cut; m.delete(); if (c && long !== undefined) want["xyz".indexOf(c.along)] += long - c.usual;
      [0, 1, 2].forEach((i) => { const is = b.max[i] - b.min[i]; if (Math.abs(is - want[i]) > 1) wrong.push(`${id}${long ? ` ${long}` : ""}: drawn ${is.toFixed(2)} mm along ${"xyz"[i]}, listed ${want[i]}`); });
      // Rounds are drawn with flat sides, so a drawing has up to 2 % less in it than the real thing.
      const listed = long !== undefined && r.long ? r.long[long][0] : r.grams[0], spare = r.cut && !r.long ? rounded(listed) * ((long ?? c!.usual) / c!.usual) : rounded(listed), [lo, hi] = [0, 1].map((i) => ((v * MAINS[r.of[i]].rho[0]) / 1e6) * (r.share?.[i] ?? 1)); if (kg * 1000 < lo * 0.98 - spare || kg * 1000 > hi * 1.02 + spare) wrong.push(`${id}${long ? ` ${long}` : ""}: weighs ${(kg * 1000).toFixed(2)} g, and what's drawn would weigh ${lo.toFixed(2)} to ${hi.toFixed(2)} g`);
      for (const p of t.pieces) if (!(p.kg > 0)) wrong.push(`${id}: ${p.name} weighs nothing`);
    }
    clean(wrong);
  }, 60000);

  it("says where every number was read", () => {
    const wrong: string[] = [], says = (id: string, i: number, what: string) => { if (!(FROM[i]?.length > 3)) wrong.push(`${id}: ${what} has no source`); };
    for (const id of ids()) { const r = ROWS[id], a = about(id); for (const [k, n] of Object.entries(a.numbers)) { if (!Number.isFinite(n.v)) wrong.push(`${id}: ${k} is ${n.v}`); if (!(n.from?.length > 3) || !["maker", "tested", "usual", "sum"].includes(n.sure)) wrong.push(`${id}: ${k} has no source`); } for (const p of r.ports) says(id, p[5], `port ${p[0]}`); says(id, r.sized[0], "its size");
      if (!(a.grams > 0) || !(a.price > 0 || /comes with/.test(a.numbers.price.from))) wrong.push(`${id}: ${a.price} dollars, ${a.grams} g`); if (!a.search || !a.name || !a.maker) wrong.push(`${id}: nothing to search for`); }
    clean(wrong);
  });

  it("calls a number its maker's own only where the maker's page was opened", () => {
    // A ~ after a source means that only a search summary of it was seen. A guess is a guess, whatever page it stands beside.
    const wrong: string[] = []; for (const id of ids()) { const r = ROWS[id], all: [what: string, from: number, sure: string][] = [["price", r.price[1], r.price[2]], ["weight", r.grams[1], r.grams[2]], ["size", r.sized[0], r.sized[1]], ...[...Object.entries(r.n ?? {}), ...Object.entries(r.long ?? {})].map(([k, f]): [string, number, string] => [k, f[1], f[2]]), ...r.ports.map((q): [string, number, string] => [`port ${q[0]}`, q[5], q[6]])];
      for (const [what, from, sure] of all) if (sure === "m") { const t = FROM[from]; if (/~$/.test(t) || /^a guess/.test(t) || !/https?:|data sheet|catalogue|board file|CAD|the size it's sold as/.test(t)) wrong.push(`${id}: its ${what} is called its maker's own, and comes from: ${t.slice(0, 60)}`); } }
    clean(wrong);
  });

  it("says how much it can take, wherever something hangs on it or it grips something", () => {
    const wrong: string[] = [];
    for (const id of ids()) { const t = thing(id), n = about(id).numbers, known = new Set(Object.values(n).map((x) => x.v));
      for (const p of t.ports) { const may = p.may ?? {}; for (const [way, v] of Object.entries(may)) if (!(v > 0) || !known.has(v)) wrong.push(`${id} ${p.id}: ${v} ${way}, and none of its numbers says so`);
        // A nail bends by how far out the pull is, so it says when it bends instead.
        if (p.kind === "eye" && may.across === undefined && !(n.bends_for_good_Nm?.v > 0)) wrong.push(`${id} ${p.id}: a cord can pull on it as hard as it likes`); if (p.kind === "bore" && (p.is.grip === "screw" || p.is.grip === "clamp") && may.along === undefined) wrong.push(`${id} ${p.id}: it never says when the bar slides in it`);
        // Whatever holds a part for somebody is taken to be unbreakable where it doesn't say. It may leave out a twist only if it turns.
        for (const o of p.or ?? []) { const q = port(o.thing, o.takes), turns = o.thing.bodies?.find((b) => b.id === q.body)?.joint?.how === "turns"; if (!(q.may?.along && q.may.across && (turns || q.may.twist))) wrong.push(`${id} ${p.id}: ${o.thing.id} holds it, and doesn't say how much of ${JSON.stringify(q.may)} it can take`); } } }
    clean(wrong);
  });

  it("has a name of its own, and so has every piece of it", () => {
    const seen = new Map<string, string>(), names = new Map<string, string>(), wrong: string[] = [];
    for (const id of ids()) { const n = about(id).name; if (names.has(n)) wrong.push(`${id} and ${names.get(n)} are both called ${n}`); names.set(n, id); for (const long of sizesOf(id)) for (const p of thing(id, long === undefined ? {} : { long }).pieces) { const was = seen.get(p.id); if (was && was !== id) wrong.push(`${p.id} is a piece of ${was} and of ${id}`); seen.set(p.id, id); } const ports = thing(id).ports.map((p) => p.id); if (new Set(ports).size !== ports.length) wrong.push(`${id} has two ports with one name: ${ports}`); }
    expect(new Set(ids()).size).toBe(ids().length); clean(wrong);
  });

  it("can stand in a design twice, and moves only where it should", () => {
    const things = ids().flatMap((id, i) => ["one", "two"].map((n, j) => ({ thing: thing(id, { id: `${id}-${n}` }), pose: { at: [i * 400, j * 3000, 0] as Vec, turn: EYE } }))), r = rig({ name: "Two of everything", things, mates: [], members: [], made: {}, held: true }); if (isNo(r)) throw new Error(r.no);
    const b = assemble(k, e, r.m), kg = b.links.reduce((a, l) => a + l.kg, 0), want = 2 * ids().reduce((a, id) => a + about(id).grams, 0) / 1000; expect(Math.abs(kg - want)).toBeLessThan(want * 1e-3 + 0.02);
    expect(things.reduce((a, t) => a + t.thing.pieces.reduce((q, x) => q + x.price, 0), 0)).toBeCloseTo(2 * ids().reduce((a, id) => { const x = about(id); return a + (x.per && x.home && ROWS[id].cut!.reel ? (x.price * ROWS[id].cut!.usual) / x.per : x.price); }, 0), 6);
    expect(new Set(r.bones.map((x) => x.node)).size).toBe(things.reduce((a, t) => a + (t.thing.bodies?.length ?? 1), 0)); expect(r.bones.filter((x) => x.how).map((x) => x.node).sort()).toEqual(things.flatMap(({ thing: t }) => (t.bodies ?? []).filter((q) => q.joint).map((q) => `${t.id}/${q.id}`)).sort());
  }, 60000);

  it("has stuff behind every face and foot, and nothing in front", () => {
    const wrong: string[] = [];
    for (const id of ids()) { const t = thing(id); let m: Man | undefined, s: Skin; for (const p of t.ports) { if (p.kind !== "face" && p.kind !== "foot") continue; m ??= lump(t); s = skin(m);
      // Its middle, its corners, and half way to them. Nought deep is on its skin, so it's asked a little way out and a little way in. A tenth is enough behind: a washer's middle is a hole, and a dished plate only touches at its rim.
      const l = p.kind === "foot" ? [] : inwards(p.is.line), c = l.reduce(([a, b], [x, y]): V2 => [a + x / l.length, b + y / l.length], [0, 0] as V2), all: V2[] = [c, ...l, ...l.map(([x, y]): V2 => [(x + c[0]) / 2, (y + c[1]) / 2])], full = (...outs: number[]) => all.filter((q) => outs.some((o) => s.inside(add(spotAt(p, q), mul(p.out, o))))).length / all.length;
      /* A belt's own teeth stand out in front, to drop into a clamp's, and nothing else may. */ const front = full((about(id).numbers.tooth_height?.v ?? 0) + 0.3);
      if (front > 0) wrong.push(`${id} ${p.id}: ${Math.round(100 * front)} % of it has the part itself in front of it`); if (full(-0.05, -0.15, -0.3, -0.55) < 0.1) wrong.push(`${id} ${p.id}: there's nothing behind it`); } m?.delete(); }
    clean(wrong);
  }, 60000);

  it("can move as far as it says without running into itself", () => {
    const wrong: string[] = []; let count = 0;
    for (const id of ids()) { const t = thing(id), still = t.bodies?.[0].id; for (const b of t.bodies ?? []) { const j = b.joint; if (!j) continue; count++;
      const [lo, hi] = [j.lo ?? (j.how === "slides" ? 0 : -180), j.hi ?? (j.how === "slides" ? 0 : 180)], of = (it: boolean): Thing => ({ ...t, pieces: t.pieces.filter((x) => ((x.body ?? still) === b.id) === it) }), rest = lump(of(false)), worst: [number, number] = [0, 0];
      for (let i = 0; i <= 12; i++) { const v = lo + ((hi - lo) * i) / 12, turn = (j.how === "slides" ? EYE : spin(j.axis, (v * Math.PI) / 180)) as Mat, m = lump(of(true), { at: j.how === "slides" ? mul(j.axis, v) : sub(j.at, turned(turn, j.at)), turn }), deep = bites(m, rest); m.delete(); if (deep > worst[0]) worst.splice(0, 2, deep, v); }
      rest.delete(); if (worst[0] > 0.1) wrong.push(`${id} ${b.id}: ${worst[0].toFixed(2)} mm into the rest of it at ${worst[1].toFixed(0)}${j.how === "slides" ? " mm" : " degrees"}`); } }
    expect(count).toBeGreaterThanOrEqual(16); clean(wrong);
  }, 60000);

  it("is the size its maker says, where that was read again", () => {
    const wrong: string[] = [];
    for (const [id, from, to, across, says] of MAKERS) { const m = lump(thing(id)), slab = solidOf(k, box(400, 400, to - from, [0, 0, (from + to) / 2])), i = m.intersect(slab), b = i.boundingBox(); across.forEach((v, a) => { const is = b.max[a] - b.min[a]; if (Math.abs(is - v!) > 0.1) wrong.push(`${id}: ${is.toFixed(2)} mm ${["along x", "along y", "tall"][a]}, and ${says} gives ${v}`); }); for (const x of [m, slab, i]) x.delete(); }
    // From the bottom of its case to the top of its shaft.
    const s = thing("mg90s"), h = port(s, "horn"), whole = h.at[2] + (h.is as { long: number }).long + about("mg90s").numbers.body_below_ears.v; if (Math.abs(whole - 32.5) > 0.1) wrong.push(`mg90s: ${whole} mm from the bottom of its case to the top of its shaft, and TowerPro's page gives 32.5`);
    clean(wrong);
  });

  it("bites into the wood round its hole, if it's turned into wood", () => {
    // Its thread has to stand well out of the hole that's drilled for it. The least any maker's table gives here is 1.58 mm more across than the hole.
    const wrong: string[] = []; let count = 0;
    for (const id of ids()) { const { pilot, outside, core } = about(id).numbers; if (!pilot || !outside) continue; count++; if (outside.v - pilot.v < 1.5) wrong.push(`${id}: ${outside.v} across in a ${pilot.v} hole, so there's ${((outside.v - pilot.v) / 2).toFixed(2)} mm of thread in the wood`); if (core && core.v > pilot.v) wrong.push(`${id}: its body is ${core.v} across and its hole ${pilot.v}, so it won't go in`); }
    expect(count).toBeGreaterThanOrEqual(5); clean(wrong);
  });

  it("has a drawer slide as long, as loose and as strong as its maker's", () => {
    // Hettich's catalogue, page 397, https://catalog.hettich.com/General/TA_2025/en_DE/catalogs/TA_2025_en_DE/pdf/save/bk_399.pdf: a 214 mm rail for the cabinet, with holes 160 apart and the first 37 from the cabinet's front edge, and a 222 mm rail for the drawer, held by an M4 screw 190 from its back end. Fully out, that end is 56 + 16 behind the front edge, and with its longest drawer shut it's 350 behind it.
    // Page 419, bk_421.pdf: the 12 kg is the whole drawer and what's in it, and a drawer hangs on two of these.
    const wrong: string[] = [], slides = ids().filter((id) => ROWS[id].draw === "drawer-slide"); expect(slides.length).toBeGreaterThan(0);
    for (const id of slides) { const t = thing(id), still = t.bodies![0].id, b = t.bodies![1], j = b.joint!, near = (what: string, is: number, want: number, by = 1) => { if (!(Math.abs(is - want) <= by)) wrong.push(`${id}: ${what} is ${is.toFixed(1)}, and its maker's is ${want}`); };
      const ends = (it: string) => { const m = lump({ ...t, pieces: t.pieces.filter((x) => (x.body ?? still) === it) }), q = m.boundingBox(); m.delete(); return [q.min[0], q.max[0]]; }, [f0, f1] = ends(still), [m0, m1] = ends(b.id), holes = port(t, "fixed") as Port<"holes">, xs = holes.is.spots.map((q) => spotAt(holes, q)[0]).sort((a, c) => a - c), edge = xs[xs.length - 1] + 37;
      near("the still rail", f1 - f0, 214); near("the moving rail", m1 - m0, 222); near("the space between its holes", xs[xs.length - 1] - xs[0], 160); near("how far its back end is from the cabinet's front, all the way out", edge - (m0 + (j.hi ?? 0)), 72); near("the same, all the way in", edge - (m0 + (j.lo ?? 0)), 350);
      const m4 = t.ports.find((q): q is Port<"holes"> => q.kind === "holes" && q.is.thread === "M4" && q.body === b.id); near("the M4 hole, from the moving rail's back end", m4 ? spotAt(m4, m4.is.spots[0])[0] - m0 : NaN, 190);
      const most = Math.max(...t.ports.filter((q) => q.body === b.id).map((q) => q.may?.across ?? 0)); if (!(most > 0 && most <= (12 * 9.81) / 2)) wrong.push(`${id}: it says one of them can take ${most} N, and half of 12 kg is ${((12 * 9.81) / 2).toFixed(0)}`); }
    clean(wrong);
  });

  it("costs and weighs what one does, when they're sold in packs", () => {
    // How many are in a pack, and what the shop asks for all of it and says it weighs: dollars and grams. A design with two of them would pay for two whole packs otherwise.
    const packs: [string, number, number, number][] = [["grove-jumper", 5, 2, 18], ["switch-leads", 10, 4.95, 22.7]], wrong: string[] = [];
    for (const [id, n, dollars, grams] of packs) { const [p] = thing(id).pieces, cost = p.price * n, heavy = p.kg * 1000 * n; if (Math.abs(cost - dollars) > 0.02 * dollars) wrong.push(`${id}: ${n} of them come to ${cost.toFixed(2)} dollars, and the pack costs ${dollars}`); if (Math.abs(heavy - grams) > 0.02 * grams) wrong.push(`${id}: ${n} of them come to ${heavy.toFixed(1)} g, and the pack weighs ${grams}`); }
    clean(wrong);
  });

  it("has a weight that the metal in it comes to, for a screw of any length and for a nut", () => {
    // Steel is 7.85 g/cm³. A screw that's 1 mm longer has at least 1 mm more of its thread's core in it, 1.227 of its pitch narrower than its size, and at most 1 mm more of solid bar. One that's thread all the way up has 1 mm more of thread, as heavy as a bar 0.65 of the pitch narrower. Makers' tables come out up to 5 in 100 off that; 8 is allowed. What was copied from a misprint was 15 to 50 off.
    const PITCH: Record<number, number> = { 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5 }, bar = (d: number) => (Math.PI / 4) * d * d * 7.85e-3, wrong: string[] = []; let steps = 0, nuts = 0;
    for (const id of ids()) { const [, hex, m] = /^(hex)?bolt-m(\d+)$/.exec(id) ?? [], d = Number(m), long = ROWS[id].long; if (!m || !long) continue; const l = Object.entries(long).map(([at, g]) => [Number(at), g[0]]).sort((x, y) => x[0] - y[0]), thread = bar(d - 0.65 * PITCH[d]), [least, most] = hex ? [thread, thread] : [bar(d - 1.227 * PITCH[d]), bar(d)];
      for (let i = 1; i < l.length; i++) { const more = l[i][0] - l[i - 1][0], g = l[i][1] - l[i - 1][1], slack = rounded(l[i][1]) + rounded(l[i - 1][1]); steps++; if (g < 0.92 * least * more - slack || g > 1.08 * most * more + slack) wrong.push(`${id}: ${l[i][0]} mm is ${g.toFixed(2)} g heavier than ${l[i - 1][0]} mm, and ${more} mm of it weighs ${(least * more).toFixed(2)} to ${(most * more).toFixed(2)}`); } }
    // The four that were wrong, in a second table: fasten.it's DIN 912 and DIN 933.
    for (const [id, long, g] of [["bolt-m4", 20, 2.65], ["bolt-m8", 55, 26.9], ["bolt-m10", 25, 25.4], ["hexbolt-m6", 16, 5.11]] as const) if (Math.abs(thing(id, { long }).pieces[0].kg * 1000 - g) > rounded(g) + 1e-9) wrong.push(`${id} ${long} mm long: ${(thing(id, { long }).pieces[0].kg * 1000).toFixed(2)} g, and a second table gives ${g}`);
    // A thread puts metal back into the hole that's drawn for it. So no nut weighs less than a hexagon with that hole drilled right out, less 2 in 100 for its corners.
    for (const id of ids()) { const [, m] = /^(?:coupling-)?nut-m(\d+)$/.exec(id) ?? [], r = ROWS[id], d = Number(m); if (!m) continue; nuts++; const s = r.n!.across_flats[0], left = ((Math.sqrt(3) / 2) * s * s - (Math.PI / 4) * d * d) * r.size[2] * 7.85e-3; if (r.grams[0] + rounded(r.grams[0]) < 0.98 * left) wrong.push(`${id}: ${r.grams[0]} g, and there's ${left.toFixed(2)} g of metal in it with its thread drilled right out`); }
    expect([steps > 80, nuts]).toEqual([true, 9]); clean(wrong);
  });

  it("is the same every time, and quick", () => {
    const a = JSON.stringify(ids().map((id) => thing(id, { id: "x" }))), t0 = performance.now(), /* Asking for no pins builds every one of them again. */ b = JSON.stringify(ids().map((id) => thing(id, { id: "x", pins: {} }))); expect(b).toBe(a); expect(performance.now() - t0).toBeLessThan(2000);
  });
});

// ---- what goes on what ----
type With = Parameters<typeof thing>[1]; type Pair = [a: string, port: string, b: string, port: string, o?: { slide?: number; turn?: number; a?: With; b?: With }];
const MOTORS = ["nema17-40", "nema17-38", "stepper-17hs15", "stepper-ada324"], METRIC = ["m3", "m4", "m5", "m6", "m8", "m10"];
const PAIRS: Pair[] = [
  ...MOTORS.flatMap((m): Pair[] => [[m, "face", "nema17-bracket", "motor"], [m, "shaft", "gt2-pulley-20-5", "bore"], [m, "shaft", "gt2-pulley-20-5", "bore", { slide: 3, turn: 90 }], /* The hole in it is 12 mm deep, and the longest of these shafts is 22. */ [m, "shaft", "coupler-5-8", "small", { slide: 10 }]]),
  ["coupler-5-8", "big", "t8-screw", "end-a", { slide: 4 }], ["t8-screw", "bar", "t8-nut", "thread", { slide: 120 }], ["bolt-m5", "thread", "gt2-idler-20-5", "bore"], ["bolt-m5", "thread", "bearing-625", "bore"], ["hexbolt-m8", "thread", "bearing-608", "bore"], ["bolt-m8", "thread", "bearing-608", "bore"], ["smooth-rod-8", "bar", "bearing-608", "bore", { slide: 20 }], ["rod-m8", "bar", "bearing-608", "bore", { slide: 20 }],
  ["smooth-rod-8", "end-a", "sk8", "bore"], ["smooth-rod-8", "end-b", "sk8", "bore"], ["smooth-rod-8", "end-a", "kp08", "bore"], ["smooth-rod-8", "end-a", "kfl08", "bore"], ["smooth-rod-8", "end-a", "p-clip-8", "bore"], ["t8-screw", "end-b", "kfl08", "bore"], ["t8-screw", "end-b", "kp08", "bore"], ["smooth-rod-8", "bar", "lm8uu", "bore", { slide: 40 }], ["smooth-rod-8", "bar", "sc8uu", "bore", { slide: 40 }], ["smooth-rod-8", "bar", "shaft-collar-8", "bore", { slide: 30 }], ["smooth-rod-8", "bar", "speed-washer-8", "hole", { slide: 30 }],
  ["mgn12-rail", "track", "mgn12h-carriage", "track", { slide: 60 }], ["mgn12-rail", "track", "mgn12h-carriage", "track", { slide: 60, a: { long: 150 } }],
  ...METRIC.flatMap((m): Pair[] => [`washer-${m}`, `wide-washer-${m}`, `nut-${m}`, `nyloc-${m}`].map((w): Pair => [`bolt-${m}`, "thread", w, "hole", w.startsWith("n") ? { slide: 1 } : {}])), ...["m6", "m8", "m10"].flatMap((m): Pair[] => [[`hexbolt-${m}`, "thread", `washer-${m}`, "hole"], [`hexbolt-${m}`, "thread", `nyloc-${m}`, "hole", { slide: 3 }]]),
  ...["m4", "m5", "m8", "m10"].map((m): Pair => [`bolt-${m}`, "thread", `wing-nut-${m}`, "thread", { slide: 6 }]), ...["m4", "m5", "m6", "m8"].flatMap((m): Pair[] => [[`bolt-${m}`, "thread", `tee-nut-${m}`, "thread", { slide: 2 }], [`bolt-${m}`, "thread", `wood-insert-${m}`, "thread", { slide: 2 }]]), ...["m3", "m4", "m5"].map((m): Pair => [`bolt-${m}`, "thread", `print-insert-${m}`, "thread", { slide: 2 }]),
  ["rod-m8", "bar", "coupling-nut-m8", "end-a"], ["rod-m10", "bar", "coupling-nut-m10", "end-a"], ["bolt-m6", "thread", "coupling-nut-m6", "end-b"], ["rod-m8", "bar", "square-washer-m10", "hole", { slide: 20 }], ["rod-m10", "bar", "square-washer-m12", "hole", { slide: 20 }], ["rod-m8", "bar", "nyloc-m8", "hole", { slide: 20 }],
  ["bolt-1-4", "thread", "tee-nut-1-4", "thread", { slide: 3 }], ["bolt-1-4", "thread", "insert-1-4", "thread", { slide: 3 }], ["tripod-screw", "thread", "insert-1-4", "thread"], ["tripod-screw", "thread", "tee-nut-1-4", "thread"],
  ["pen-micron-05", "barrel", "tool-clip-10", "grip"], ["pen-micron-05", "barrel", "tool-clip-10", "grip", { slide: 30 }], ["xiao-esp32s3-pins", "pins", "xiao-base", "xiao"], ["gate-hook-80", "catch", "gate-hook-eye", "eye", { slide: 4 }], ["steel-rod-4", "bar", "washer-m4", "hole", { slide: 10 }], ["dowel-8-30", "end-a", "wide-washer-m8", "hole"] ];

describe("parts that belong together", () => {
  it("go together port to port, touching, and nowhere inside each other", () => {
    const wrong: string[] = [], lumps = new Map<string, [Thing, Man]>(), get = (id: string, o: With) => { const key = id + JSON.stringify(o ?? {}); let x = lumps.get(key); if (!x) { const t = thing(id, o); lumps.set(key, (x = [t, lump(t)])); } return x; };
    for (const [a, pa, b, pb, o = {}] of PAIRS) { const [A, m] = get(a, o.a), [B] = get(b, o.b), n = lump(B, meet(port(A, pa), port(B, pb), o)), deep = bites(m, n), gap = m.minGap(n, 4), /* A wide hole is loose all round by half of what it has to spare. */ play = Math.abs(((port(A, pa).is as { d?: number }).d ?? 0) - ((port(B, pb).is as { d?: number }).d ?? 0)) / 2, name = `${b} on ${a}${o.slide ? `, ${o.slide} mm along` : ""}`; n.delete(); if (deep > 0.1) wrong.push(`${name}: ${deep.toFixed(2)} mm into each other`); if (gap > play + 0.3) wrong.push(`${name}: ${gap.toFixed(2)} mm apart, so they don't meet at all`); }
    for (const [, m] of lumps.values()) m.delete(); clean(wrong);
  }, 60000);

  it("have fittings that hold them, screws and all", () => {
    const wrong: string[] = []; let count = 0;
    for (const id of ids()) { const t = thing(id), m = lump(t); for (const p of t.ports) for (const o of p.or ?? []) {
      count++; const say = (x: string) => wrong.push(`${o.thing.id} on ${id} ${p.id}: ${x}`), pose = meet(p, port(o.thing, o.takes)), each = o.thing.pieces.map((q) => ({ name: q.id, m: lump({ ...o.thing, pieces: [q] }, pose) })), whole = lump(o.thing, pose), left = port(o.thing, o.gives); if (left.kind !== "holes") say(`leaves a ${left.kind} to hold`);
      for (const q of each) { const deep = bites(m, q.m); if (deep > 0.1) say(`${q.name} is ${deep.toFixed(2)} mm into it`); } for (let i = 0; i < each.length; i++) for (let j = i + 1; j < each.length; j++) { const deep = bites(each[i].m, each[j].m); if (deep > 0.1) say(`${each[i].name} is ${deep.toFixed(2)} mm into ${each[j].name}`); }
      // Nothing of the part it holds may be where the fitting's own foot has to sit.
      const foot = spotAt(left, [0, 0]), out = left.out, line = (left as Port<"holes">).is.spots.map((q) => add(spotAt(left, q), mul(out, 0.5))), S = skin(m); for (const q of line) { const w = add(pose.at, turned(pose.turn, q)); if (S.inside(w)) say("sits where its foot has to be screwed down"); } if (!Number.isFinite(foot[0])) say("has no foot");
      if (m.minGap(whole, 3) > 0.3) say("doesn't touch it"); for (const q of each) q.m.delete(); whole.delete(); } m.delete(); }
    expect(count).toBeGreaterThanOrEqual(15); clean(wrong);
  }, 60000);

  it("have room for the heads of their screws", () => {
    // The screw that goes through a plain hole comes from the thing's own side, so its head has to fit there, and so does its washer.
    const wrong: string[] = [], M: [number, string][] = [[3.2, "m3"], [4.2, "m4"], [5.3, "m5"], [6.4, "m6"]];
    for (const id of ids()) { const t = thing(id), row = ROWS[id]; let m: Man | undefined; for (const p of t.ports) { if (p.kind !== "holes" || p.is.thread) continue; const s = row.ports.find((q) => q[0] === p.id)?.[4] ?? {}, size = M.filter(([d]) => p.is.d >= d - 1e-9).at(-1)?.[1]; if (!size || s.sunk) continue; m ??= lump(t); const bolt = thing(`bolt-${size}`); for (const q of p.is.spots) { const b = lump(bolt, { at: add(spotAt(p, q), mul(p.out, -p.is.deep)), turn: looking(p.out, p.up) }), deep = bites(m, b); b.delete(); if (deep > 0.1) wrong.push(`${id} ${p.id}: the head of an ${size.toUpperCase()} screw at ${q.map((v) => v.toFixed(1))} is ${deep.toFixed(2)} mm into it`); } } m?.delete(); }
    clean(wrong);
  }, 60000);

  it("take their own screws flush, and let what slides go past them", () => {
    // Every hole cut for a sunk head, with the wood screw its row says.
    const wrong: string[] = []; let count = 0;
    for (const id of ids()) { const t = thing(id); let m: Man | undefined; for (const p of t.ports) { const s = ROWS[id].ports.find((q) => q[0] === p.id)?.[4]; if (p.kind !== "holes" || s?.sunk !== "cone") continue; m ??= lump(t); count++;
      const size = about(id).numbers.screw?.v; if (!size) { wrong.push(`${id} doesn't say which screw it takes`); continue; } const screw = thing(`woodscrew-${size}`), proud = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.5].find((up) => { const b = lump(screw, { at: add(spotAt(p, p.is.spots[0]), mul(p.out, -p.is.deep - up)), turn: looking(p.out, p.up) }), deep = bites(m!, b); b.delete(); return deep <= 0.1; }); if (proud === undefined || proud > 0.5) wrong.push(`${id} ${p.id}: its screw's head stands ${proud ?? "over 1.5"} mm proud`); } m?.delete(); }
    expect(count).toBeGreaterThan(10);
    // The rail's own M3 screws, head down in their pockets, with the carriage right over one.
    const rail = thing("mgn12-rail", { long: 100 }), fix = port(rail, "fixing") as Port<"holes">, run = lump(thing("mgn12h-carriage"), meet(port(rail, "track"), port(thing("mgn12h-carriage"), "track"), { slide: 15 })), all = lump(rail);
    for (const q of fix.is.spots) { const b = lump(thing("bolt-m3", { long: 10 }), { at: add(spotAt(fix, q), mul(fix.out, -fix.is.deep)), turn: looking(fix.out, fix.up) }); for (const [what, x] of [["rail", all], ["carriage", run]] as [string, Man][]) { const deep = bites(x, b); if (deep > 0.1) wrong.push(`the screw at ${q.map((v) => v.toFixed(1))} is ${deep.toFixed(2)} mm into the ${what}`); } b.delete(); }
    run.delete(); all.delete(); clean(wrong);
  }, 60000);

  it("stack up: a motor in its bracket with its screws, a pulley and a coupler's worth of shaft", () => {
    for (const id of MOTORS) {
      const motor = thing(id), held = port(motor, "face").or![0], bracket = held.thing, at = meet(port(motor, "face"), port(bracket, held.takes)), pulley = thing("gt2-pulley-20-5"), on = meet(port(motor, "shaft"), port(pulley, "bore"), { slide: 1.5 }), parts: [string, Man][] = [[id, lump(motor)], ["pulley", lump(pulley, on)], ...bracket.pieces.map((q): [string, Man] => [q.id, lump({ ...bracket, pieces: [q] }, at)])], wrong: string[] = [];
      expect(bracket.pieces.length).toBe(5); for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const deep = bites(parts[i][1], parts[j][1]); if (deep > 0.1) wrong.push(`${parts[i][0]} and ${parts[j][0]}: ${deep.toFixed(2)} mm`); }
      // The pulley and its belt have to turn in front of the plate, not in it: its window is wider than the pulley.
      for (const [, m] of parts) m.delete(); clean(wrong);
    }
  }, 60000);
});

describe("asking for one", () => {
  it("cuts what's sold by length, and gives the next size up of what isn't", () => {
    const rod = thing("smooth-rod-8", { long: 130 }); expect(rod.pieces[0]).toMatchObject({ id: "smooth-rod-8-130", blank: { way: "rod", d: 8, long: 130 } }); expect((port(rod, "bar").is as { long: number }).long).toBe(130); expect(rod.pieces[0].kg).toBeCloseTo(0.13 * (Math.PI * 0.004 ** 2) * 7850, 3);
    // A cut piece costs its share of the length.
    expect(rod.pieces[0].price).toBeCloseTo((about("smooth-rod-8").price * 130) / about("smooth-rod-8").per!, 9); expect(thing("cord-1.5-nylon", { long: 1500 }).pieces[0].price).toBeCloseTo((about("cord-1.5-nylon").price * 1500) / 75000, 9);
    expect(thing("rod-m8", { long: 130 }).pieces[0]).toMatchObject({ size: "130 mm, cut from 1 m" }); expect(port(thing("bolt-m3", { long: 9 }), "thread").is).toMatchObject({ d: 3, long: 10 }); expect(thing("mgn12-rail", { long: 260 }).pieces[0].id).toBe("mgn12-rail-300");
    const cloth = thing("felt-3", { long: 80, wide: 40 }); expect(cloth.pieces[0].size).toBe("80 × 40 mm"); expect(cloth.pieces[0].kg / thing("felt-3").pieces[0].kg).toBeCloseTo((80 * 40) / (100 * 60), 6); const cord = thing("cord-2-polyester", { long: 700 }); expect(cord.pieces[0]).toMatchObject({ soft: true, size: "700 mm, cut from 1 m" }); expect(port(cord, "end-b").at).toEqual([700, 0, 0]);
  });
  it("won't make what nobody sells", () => {
    expect(() => thing("bolt-m3", { long: 200 })).toThrow(/longest/); expect(() => thing("bearing-608", { long: 20 })).toThrow(/one size/); expect(() => thing("smooth-rod-8", { long: -4 })).toThrow(/can't be/); expect(() => thing("smooth-rod-8", { long: NaN })).toThrow(/can't be/); expect(() => thing("bearing-609")).toThrow(/bearing-608/); expect(() => thing("rod-m8", { long: 100, wide: 5 })).toThrow(/wide/); expect(() => about("nothing")).toThrow(/on the shelf/);
  });
  it("puts a pin port wherever a rod goes through something", () => {
    const t = thing("rod-m8", { id: "axle", long: 160, pins: { left: [10, 28], mid: [71, 89] } }), l = port(t, "left"), m = port(t, "mid"); expect(t.id).toBe("axle"); expect(l).toMatchObject({ kind: "pin", is: { d: 8, long: 18 }, at: [0, 0, 19], out: [0, 0, 1] }); expect(m.at).toEqual([0, 0, 80]); expect(() => thing("rod-m8", { long: 60, pins: { a: [40, 70] } })).toThrow(/60|70/); expect(() => thing("nema17-bracket", { pins: { a: [0, 5] } })).toThrow(/put through/);
    // One rod with pins doesn't change the next one.
    expect(thing("rod-m8", { long: 160 }).ports.some((p) => p.id === "left")).toBe(false);
  });
  it("tells a block what it needs to know", () => {
    const m = about("nema17-40"); expect(m.numbers.price.v).toBe(m.price); expect(m.numbers.grams.v).toBe(m.grams); for (const id of MOTORS) for (const k of ["holding_torque_Nm", "amps_per_phase", "ohms_per_phase", "steps_per_turn", "rotor_g_cm2", "shaft_length_from_face", "body_long"]) expect(about(id).numbers[k]?.v, `${id} ${k}`).toBeGreaterThan(0); for (const id of MOTORS) expect(thing(id).bodies!.find((b) => b.joint)!.joint!.heft).toBeCloseTo(about(id).numbers.rotor_g_cm2.v * 1e-7, 12);
    // One name for one thing: whatever reads one servo's numbers can read the next one's.
    for (const id of ["sg90", "mg90s", "servo-micro", "servo-mg90d"]) for (const k of ["stall_torque_Nm_4V8", "seconds_for_60_degrees", "turns_each_way_deg", "arm_hole_out", "arm_pushes_N", "body_long", "body_wide", "body_below_ears", "across_ears"]) expect(about(id).numbers[k]?.v, `${id} ${k}`).toBeGreaterThan(0);
    for (const id of ["lm8uu", "sc8uu", "mgn12h-carriage"]) for (const k of ["rubs_share", "wipers_drag_N"]) expect(about(id).numbers[k]?.v, `${id} ${k}`).toBeGreaterThan(0); for (const id of ["bearing-625", "bearing-608", "kp08", "kfl08", "gt2-idler-20-5"]) expect(thing(id).bodies!.find((b) => b.joint)!.joint!.rubs, id).toBe(about(id).numbers.rubs_Nm.v);
    expect(about("cord-1.5-nylon").per).toBe(75000); expect(about("rod-m8")).toMatchObject({ per: 100, home: true, sold: [1000] }); expect(about("bolt-m5").numbers["grams_L20"].v).toBeCloseTo(about("bolt-m5").grams, 6);
  });
  it("finds what fits", () => {
    const eight = find("bore", (is) => is.d === 8); for (const id of ["bearing-608", "sk8", "kp08", "kfl08", "lm8uu", "sc8uu", "coupler-5-8", "shaft-collar-8", "p-clip-8"]) expect(eight).toContain(id); expect(eight).not.toContain("bearing-625"); expect(find("holes", (is) => is.thread === "1/4-20").sort()).toEqual(["insert-1-4", "tee-nut-1-4"]); expect(find("seat", (is) => !!is.kept && is.d === 22)).toEqual(["bearing-608"]); expect(find("eye", () => false)).toEqual([]);
  });
});
