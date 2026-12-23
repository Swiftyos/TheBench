// Room to move: every joint is swung through its whole travel, looking for two parts that want the same space.
import type { Kernel } from "../geometry";
import { restOf, type Built, type Item } from "../machine/model";
import { Sim } from "../machine/play";
import { add, cross, dot, euler, flip, len, mul, sub, times, turned, unit, unturned, type Engine, type Mat, type Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";

type Man = any;
/** One place where two parts meet: which joint, how far it had gone, and how much they share. */
export type Hit = { joint: number; /** Radians, or metres for a slide. */ q: number; a: number; b: number; mm3: number; deep: number };
/** What one joint can do before something stops it, against what it's allowed to do. */
export type Travel = { joint: number; name: string; set: [number, number]; free: [number, number]; hits: Hit[] };
/** Things that are meant to touch, or that give way: tyres, belts, cloth, foam, cables. */
const GIVES = /^(foam-tape|belt|track|chain|strap|skirt|bristle|brush|cable|cord|rope|loom|wire|tyre|tire|felt|cloth|seal|grip|cushion|pad-|sole|paw|spring|string|net|sail)/, SOFT = new Set(["tpu", "epp", "foam", "nylonskirt", "cloth", "rubber", "felt"]);
/** Pairs that belong together: a carriage on its rail, a nut on its screw, and a load cell with whatever is bolted to it, which bend as one. */
const PAIRED: [RegExp, RegExp][] = [[/^mgn\d+-block/, /^mgn\d+-\d/], [/^(nut-|ball-?nut)/, /^(t8|ball-?screw|sfu)/], [/^cell-/, /./]];
const paired = (a: Item, c: Item) => PAIRED.some(([p, q]) => (p.test(a.type) && q.test(c.type)) || (p.test(c.type) && q.test(a.type)));
/** A screw the bench fitted goes through these on purpose. A rail's own screws sit sunk in it, under the carriage that's drawn round it. */
const holds = (items: Item[], a: number, c: number) => [[a, c], [c, a]].some(([s, p]) => { const l = items[s].through; return !!l && (l.includes(p) || (/^mgn\d+-block/.test(items[p].type) && l.some((i) => /^mgn\d+-\d/.test(items[i].type)))); });
const gives = (i: Item) => !!i.own || GIVES.test(i.type) || SOFT.has(String(i.mat ?? ""));
const spin = (u: Vec, a: number): Mat => { const [x, y, z] = u, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const mat4 = (R: Mat, t: Vec) => [R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, t[0], t[1], t[2], 1];
const SIDES: [RegExp, string][] = [[/-?(fl)$/, "front left "], [/-?(fr)$/, "front right "], [/-?(bl)$/, "back left "], [/-?(br)$/, "back right "], [/-?(ml)$/, "middle left "], [/-?(mr)$/, "middle right "], [/-?(al)$/, "left arm's "], [/-?(ar)$/, "right arm's "], [/-l$/, "left "], [/-r$/, "right "]];
/** "hip-swing-fl" is the front left hip swing. */
export const jointName = (n: string) => { for (const [re, say] of SIDES) if (re.test(n)) return `${say}${n.replace(re, "").replace(/-/g, " ").trim()}`; return n.replace(/-/g, " "); };
const base = (n: string) => { for (const [re] of SIDES) if (re.test(n)) return n.replace(re, ""); return n; };

/** Swings each joint on its own, with the rest left where they stand. `least` is the smallest shared space worth mentioning, in mm³. */
export function travels(kernel: Kernel, b: Built, o: { steps?: number; least?: number; only?: number[] } = {}): { still: Hit[]; joints: Travel[] } {
  const { Manifold, Mesh } = kernel.m as any, { items, links } = b.m, steps = o.steps ?? 4, least = o.least ?? 6, bin: Man[] = [], keep = (m: Man): Man => { bin.push(m); return m; }, rest = restOf(links);
  const kids = links.map((_, j) => { const under = new Set([j]); links.forEach((l, i) => { if (l.parent >= 0 && under.has(l.parent)) under.add(i); }); return under; });
  try {
    const all = items.map((it, n) => {
      if (gives(it)) return null; const use = it.how === "buy" ? b.shapes[n] : b.shapes[n].slice(0, 1), l = rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)); if (!use.length) return null;
      try { const bits = use.map((s) => keep(new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })))), whole = bits.length > 1 ? keep(Manifold.union(bits)) : bits[0], man = keep(whole.transform(mat4(R, t))), { min, max } = man.boundingBox(); return man.isEmpty() ? null : { man, mid: mul(add(min, max), 0.5) as Vec, r: len(sub(max, min)) / 2 }; } catch { return null; } });
    const meet = (a: Man, c: Man, axis?: { at: Vec; u: Vec }): [number, number] => { const both = a.intersect(c); try { if (both.isEmpty()) return [0, 0]; const v = both.volume(); if (v < least) return [0, 0]; const deep = (2 * v) / Math.max(1e-6, both.surfaceArea()); if (deep < 0.12) return [0, 0]; if (axis) { const { min, max } = both.boundingBox(); let far = 0; for (let i = 0; i < 8; i++) { const p: Vec = [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]], d = sub(p, axis.at); far = Math.max(far, len(sub(d, mul(axis.u, dot(d, axis.u))))); } if (far < 7) return [0, 0]; /* a shaft in its hub */ } return [v, deep]; } finally { both.delete(); } };
    // What's already in the way with every joint at rest.
    const still: Hit[] = [], stuck = new Set<string>(), apart = (a: number, c: number) => a < c ? `${a}|${c}` : `${c}|${a}`;
    const joints: Travel[] = [];
    links.forEach((l, j) => {
      if (l.parent < 0 || l.joint === "fixed" || l.joint === "free" || (o.only && !o.only.includes(j))) return; const base = times(rest[l.parent].turn, euler(l.turn)), u = unit(turned(base, l.axis)), P = rest[j].at, mine = all.flatMap((x, n) => (x && kids[j].has(items[n].link) ? [n] : [])), others = all.flatMap((x, n) => (x && !kids[j].has(items[n].link) ? [n] : [])), hinge = l.joint === "hinge", round = hinge && !(l.hi > l.lo && l.hi - l.lo < 6.3);
      if (!mine.length || !others.length) return;
      const led = links.flatMap((f, i) => { const by = f.follows?.[l.name]; return by && i !== j && kids[j].has(i) ? [{ i, by, P: rest[i].at, u: unit(turned(times(rest[f.parent].turn, euler(f.turn)), f.axis)) }] : []; });
      const shove = (q: number): { R: Mat; t: Vec } => { if (!hinge) return { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: mul(u, (q - l.q) * 1000) }; const R = spin(u, q - l.q); return { R, t: sub(P, turned(R, P)) }; }, /* a hand that belts keep level turns back as much as the arm turns */ way = (n: number, q: number): { R: Mat; t: Vec } => { const a = shove(q), f = led.find((x) => kids[x.i].has(items[n].link)); if (!f) return a; const F = spin(f.u, f.by * (q - l.q)); return { R: times(a.R, F), t: add(turned(a.R, sub(f.P, turned(F, f.P))), a.t) }; };
      const look = (q: number, pairs?: [number, number][]): Hit[] => { const hits: Hit[] = [], moved = new Map<number, { man: Man; mid: Vec }>(), at = (n: number) => { let m = moved.get(n); if (!m) { const { R, t } = way(n, q); m = { man: all[n]!.man.transform(mat4(R, t)), mid: add(turned(R, all[n]!.mid), t) }; moved.set(n, m); } return m; };
        try { for (const [a, c] of pairs ?? mine.flatMap((a) => others.map((c): [number, number] => [a, c]))) { if (stuck.has(apart(a, c)) || paired(items[a], items[c]) || holds(items, a, c)) continue; const A = all[a]!, C = all[c]!, { R, t } = way(a, q), mid = add(turned(R, A.mid), t), gap = sub(mid, C.mid); if (len(gap) > A.r + C.r) continue; const m = at(a), p = m.man.boundingBox(), k = C.man.boundingBox(); if ([0, 1, 2].some((i) => p.min[i] > k.max[i] || p.max[i] < k.min[i])) continue; const near = items[c].link === l.parent || items[a].link === j, [mm3, deep] = meet(m.man, C.man, near ? { at: P, u } : undefined); if (mm3) hits.push({ joint: j, q, a, b: c, mm3, deep }); } } finally { for (const m of moved.values()) m.man.delete(); } return hits; };
      for (const h of look(l.q)) { still.push(h); stuck.add(apart(h.a, h.b)); }
      if (round) { const hits: Hit[] = []; for (let i = 1; i < 8; i++) { const got = look(l.q + (i * Math.PI) / 4); hits.push(...got); if (got.length) break; } joints.push({ joint: j, name: jointName(l.name), set: [-Math.PI, Math.PI], free: hits.length ? [0, hits[0].q - l.q] : [-Math.PI, Math.PI], hits }); return; }
      const free: [number, number] = [l.lo, l.hi], hits: Hit[] = []; for (const end of [0, 1] as const) { const to = end ? l.hi : l.lo; if (Math.abs(to - l.q) < 1e-6) continue; let clear = l.q;
        for (let i = 1; i <= steps; i++) { const q = l.q + ((to - l.q) * i) / steps, got = look(q); if (!got.length) { clear = q; continue; } let bad = q, last = got; const pairs = got.map((h): [number, number] => [h.a, h.b]); for (let n = 0; n < 4; n++) { const m = (clear + bad) / 2, h = look(m, pairs); if (h.length) { bad = m; last = h; } else clear = m; } free[end] = clear; hits.push(...last); break; } }
      joints.push({ joint: j, name: jointName(l.name), set: [l.lo, l.hi], free, hits });
    });
    return { still, joints };
  } finally { for (const m of bin) m.delete(); }
}

/** Screws, nuts, ties and whatever else is meant to be inside another part. */
const FASTENS = /^(screw|bolts?-|nut-|insert|washer|grub|wood-?screw|t-?nut|standoff|cable-tie|strap|pin-|rivet|magnet|dowel|hinge-pin|thumb-screw)/, CELLS = /^(liion|lipo|lfp|npf|power-?bank)/;
/** Something that turns, and something it turns: bought hubs are drawn without their bore. */
const TURNS = /^(gm-|nema|motor|rs\d|n20|servo|t8|ball-?screw|ball1\d-|shaft|smooth-?rod|idler|hub-)/, TURNED = /^(coupler|pulley|sprocket|prop|gear|nut-|flange-hub|horn|head-|collar)/;
export type Crowd = { a: number; b: number; mm3: number; deep: number; /** The box they share, in the machine's own axes. */ lo: Vec; hi: Vec };
/** Parts fixed to the same thing that are drawn in the same place. Swinging the joints never finds these, because they never move against each other. */
export function crowded(kernel: Kernel, b: Built, o: { least?: number; deep?: number } = {}): Crowd[] {
  const { Manifold, Mesh } = kernel.m as any, { items, links } = b.m, rest = restOf(links), bin: Man[] = [], keep = (m: Man): Man => { bin.push(m); return m; }, out: Crowd[] = [], one = links.map((_, i) => { let j = i; while (links[j].joint === "fixed" && links[j].parent >= 0) j = links[j].parent; return j; });
  try {
    const all = items.map((it, n) => { if (gives(it)) return null; const use = it.how === "buy" ? b.shapes[n] : b.shapes[n].slice(0, 1), l = rest[it.link]; if (!use.length) return null; try { const bits = use.map((s) => keep(new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })))), man = keep((bits.length > 1 ? keep(Manifold.union(bits)) : bits[0]).transform(mat4(times(l.turn, euler(it.turn)), add(l.at, turned(l.turn, it.at))))); return man.isEmpty() ? null : { man, box: man.boundingBox(), pin: FASTENS.test(it.type), known: !!it.through, cell: CELLS.test(it.type), hub: TURNED.test(it.type), axle: TURNS.test(it.type) }; } catch { return null; } });
    items.forEach((x, a) => { const A = all[a]; if (A) items.forEach((y, c) => { const C = all[c]; if (!C || c <= a || one[x.link] !== one[y.link] || paired(x, y) || holds(items, a, c) || ((A.pin || C.pin) && !(A.cell || C.cell) && !((A.known || !A.pin) && (C.known || !C.pin)))) return; if ([0, 1, 2].some((i) => A.box.min[i] > C.box.max[i] - 0.05 || A.box.max[i] < C.box.min[i] + 0.05)) return;
      const both = A.man.intersect(C.man), hub = (A.hub && (C.axle || C.hub)) || (C.hub && A.axle); let bits: Man[] = []; try { if (both.isEmpty() || both.volume() < (o.least ?? 6)) return; bits = both.decompose() as Man[]; let mm3 = 0, area = 0, lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (const p of bits) { const v = p.volume(), s = p.surfaceArea(), { min, max } = p.boundingBox(); if (v < 1 || (2 * v) / Math.max(1e-6, s) < (o.deep ?? 0.12)) continue; if (hub && [0, 1, 2].map((i) => max[i] - min[i]).sort((x, y) => x - y)[1] < 10.6) continue; /* a shaft in its hub */ mm3 += v; area += s; lo = lo.map((x, i) => Math.min(x, min[i])) as Vec; hi = hi.map((x, i) => Math.max(x, max[i])) as Vec; }
      if (mm3 >= (o.least ?? 6)) out.push({ a, b: c, mm3, deep: (2 * mm3) / area, lo, hi }); } finally { for (const p of bits) p.delete(); both.delete(); } }); });
    return out.sort((p, q) => q.mm3 - p.mm3);
  } finally { for (const m of bin) m.delete(); }
}

export type Loose = { i: number; /** The loose pieces besides the biggest: mm³, and the box each fills in the part's own measurements. */ bits: { mm3: number; lo: Vec; hi: Vec }[] };
/** Made parts whose drawing isn't one solid piece. They would come off the printer in bits, or with a lump floating beside them. */
export function shattered(kernel: Kernel, b: Built, least = 1): Loose[] {
  const { Manifold, Mesh } = kernel.m as any, out: Loose[] = [], seen = new Map<Built["shapes"][number][number], Loose["bits"]>(); b.m.items.forEach((it, i) => { const s = b.shapes[i][0]; if (it.how === "buy" || !s) return; let bits = seen.get(s); if (!bits) { bits = []; seen.set(s, bits); let man: Man | null = null; try { man = new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })) as Man; const all = (man.decompose() as Man[]).map((p) => { const { min, max } = p.boundingBox(), mm3 = p.volume(); p.delete(); return { mm3, lo: [...min] as unknown as Vec, hi: [...max] as unknown as Vec }; }).filter((p) => p.mm3 > least).sort((p, q) => q.mm3 - p.mm3); bits.push(...all.slice(1)); } catch { /* not a solid: another check says so */ } finally { man?.delete(); } } if (bits.length) out.push({ i, bits }); });
  return out;
}

/** Where every link is at one moment: metres, and which way it's turned. */
export type Pose = { at: Vec; turn: Mat }[];
/** Runs the machine at its own job and notes every pose, several times a second. */
export function recorded(e: Engine, b: Built, secs = 14, every = 0.15): Pose[] {
  const s = new Sim(e, b), out: Pose[] = [], t0 = Date.now(); try { s.run(b.m.play.self); while (s.w.t < secs && !s.broke && Date.now() - t0 < 6000) { s.go(every); out.push(b.m.links.map((_, i) => ({ at: s.w.place(i), turn: s.w.turn(i) }))); } } finally { s.free(); } return out;
}
/** How far each joint really went, from the poses. */
export function used(b: Built, poses: Pose[]): ([number, number] | null)[] {
  return b.m.links.map((l, j) => { if (l.parent < 0 || l.joint === "fixed" || l.joint === "free" || !poses.length) return null; const base = euler(l.turn); let lo = Infinity, hi = -Infinity;
    for (const p of poses) { const R = times(flip(times(p[l.parent].turn, base)), p[j].turn); let q: number; if (l.joint === "hinge") { const u = unit(l.axis), a = unit(Math.abs(u[2]) < 0.9 ? cross(u, [0, 0, 1]) : cross(u, [1, 0, 0])), t = turned(R, a); q = Math.atan2(dot(cross(a, t), u), dot(a, t)); } else q = dot(unturned(times(p[l.parent].turn, base), sub(sub(p[j].at, p[l.parent].at), turned(p[l.parent].turn, mul(l.at, 1e-3)))), unit(l.axis)); lo = Math.min(lo, q); hi = Math.max(hi, q); } return [lo, hi]; });
}
/** Were two parts ever in the same place while it did its job? Anything already touching at rest is left out. */
export function bumps(kernel: Kernel, b: Built, poses: Pose[], still: Hit[] = [], o: { least?: number } = {}): { a: number; b: number; mm3: number; deep: number; n: number }[] {
  const { Manifold, Mesh } = kernel.m as any, { items, links } = b.m, bin: Man[] = [], keep = (m: Man): Man => { bin.push(m); return m; }, skip = new Set(still.map((h) => [Math.min(h.a, h.b), Math.max(h.a, h.b)].join())), found = new Map<string, { a: number; b: number; mm3: number; deep: number; n: number }>(), seen = new Map<string, Set<string>>();
  try {
    const all = items.map((it, n) => { if (gives(it)) return null; const use = it.how === "buy" ? b.shapes[n] : b.shapes[n].slice(0, 1); if (!use.length) return null; try { const bits = use.map((s) => keep(new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })))), man = keep((bits.length > 1 ? keep(Manifold.union(bits)) : bits[0]).transform(mat4(euler(it.turn), it.at))), { min, max } = man.boundingBox(); return man.isEmpty() ? null : { man, mid: mul(add(min, max), 0.5) as Vec, r: len(sub(max, min)) / 2 }; } catch { return null; } });
    const pairs: [number, number][] = []; items.forEach((x, a) => items.forEach((y, c) => { if (a < c && all[a] && all[c] && x.link !== y.link && !skip.has(`${a},${c}`) && !paired(x, y) && !holds(items, a, c)) pairs.push([a, c]); }));
    for (const p of poses) { const mids = all.map((x, n) => (x ? add(mul(p[items[n].link].at, 1000), turned(p[items[n].link].turn, x.mid)) : null)); for (const [a, c] of pairs) {
      const A = all[a]!, C = all[c]!; if (len(sub(mids[a]!, mids[c]!)) > A.r + C.r) continue; const key = `${a},${c}`, P = p[items[a].link], Q = p[items[c].link], R = times(flip(Q.turn), P.turn), t = unturned(Q.turn, mul(sub(P.at, Q.at), 1000)), mark = [...R.map((v) => Math.round(v * 30)), ...t.map((v) => Math.round(v))].join(); let was = seen.get(key); if (!was) seen.set(key, (was = new Set())); if (was.has(mark)) continue; was.add(mark);
      const m = A.man.transform(mat4(R, t)); try { const u = m.boundingBox(), v = C.man.boundingBox(); if ([0, 1, 2].some((i) => u.min[i] > v.max[i] || u.max[i] < v.min[i])) continue; const both = m.intersect(C.man); try { if (both.isEmpty()) continue; const mm3 = both.volume(), deep = (2 * mm3) / Math.max(1e-6, both.surfaceArea()); if (mm3 < (o.least ?? 6) || deep < 0.12) continue; const joint = links[items[a].link].parent === items[c].link ? items[a].link : links[items[c].link].parent === items[a].link ? items[c].link : -1; if (joint >= 0) { const l = links[joint], at = sub(mul(p[joint].at, 1000), mul(Q.at, 1000)), o1 = unturned(Q.turn, at), ax = unturned(Q.turn, turned(times(p[l.parent].turn, euler(l.turn)), unit(l.axis))), { min, max } = both.boundingBox(); let far = 0; for (let i = 0; i < 8; i++) { const d = sub([i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]], o1); far = Math.max(far, len(sub(d, mul(ax, dot(d, ax))))); } if (far < 7) continue; }
        const f = found.get(key); if (f) { f.n++; if (mm3 > f.mm3) { f.mm3 = mm3; f.deep = deep; } } else found.set(key, { a, b: c, mm3, deep, n: 1 }); } finally { both.delete(); } } finally { m.delete(); } } }
    return [...found.values()].sort((x, y) => y.mm3 - x.mm3);
  } finally { for (const m of bin) m.delete(); }
}

const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), plain = (i: Item) => low(i.name.split(",")[0]);
/** The same, as findings. Parts in one place at rest fail, and so does anything that touched while it did its job. A joint that could go too far, but never did, gets the limits to set in its program. */
export function clashes(kernel: Kernel, b: Built, poses: Pose[] = [], o: Parameters<typeof travels>[2] = {}): Finding[] {
  const { still, joints } = travels(kernel, b, o), { items, links } = b.m, went = used(b, poses), out: Finding[] = [], how = `Each joint is swung through its whole travel on its own${poses.length ? `, then every part is followed through ${poses.length} moments of it doing its job` : ""}. Shapes that share any space are found`, limits = "Wires, screws and anything soft aren't looked at.";
  const pair = (a: number, c: number) => { const [p, q] = [plain(items[a]), plain(items[c])]; return p === q ? `two of the same, the ${p === "foot" ? "feet" : `${p}s`},` : `the ${p} and the ${q}`; }, cap = (s: string) => s[0].toUpperCase() + s.slice(1), kinds = <T extends { a: number; b: number; mm3: number }>(l: T[]) => { const seen = new Map<string, T>(); for (const h of l) { const key = [items[h.a].type, items[h.b].type].sort().join("|"); if (!seen.has(key) || seen.get(key)!.mm3 < h.mm3) seen.set(key, h); } return [...seen.values()].sort((p, q) => q.mm3 - p.mm3); };
  if (still.length) { const list = kinds(still); out.push(finding({ id: "clash-still", name: "Parts in the same place", value: list.length, limit: 0, unit: "pairs", better: "less", says: `${list.slice(0, 3).map((h) => `${cap(pair(h.a, h.b))} share about ${h.deep.toFixed(1)} mm of the same space`).join(". ")}${list.length > 3 ? `, and so do ${list.length - 3} more pairs` : ""}. It can't be put together like that.`, how, limits })); }
  const hits = kinds(bumps(kernel, b, poses, still, o)); if (hits.length) out.push(finding({ id: "clash-run", name: "Parts hit each other", value: hits.length, limit: 0, unit: "pairs", better: "less", says: `While it did its job, ${hits.slice(0, 3).map((h) => `${pair(h.a, h.b)} ran into each other`).join(", and ")}${hits.length > 3 ? `, and so did ${hits.length - 3} more pairs` : ""}.`, how, limits }));
  const groups = new Map<string, Travel[]>(); for (const t of joints) if (t.hits.length) { const h = t.hits[0], key = `${base(links[t.joint].name)}|${[items[h.a].type, items[h.b].type].sort().join("|")}`; groups.set(key, [...(groups.get(key) ?? []), t]); }
  for (const g of groups.values()) { const tight = (t: Travel) => { const w = went[t.joint]; return w ? Math.min(w[0] - t.free[0], t.free[1] - w[1]) : t.free[1] - t.free[0]; }, t = g.reduce((p, q) => (tight(q) < tight(p) ? q : p)), hinge = links[t.joint].joint === "hinge", k = hinge ? 180 / Math.PI : 1000, u = hinge ? "°" : " mm", h = t.hits[0], many = g.length > 1, name = many ? `${base(links[t.joint].name).replace(/-/g, " ")} joints` : t.name, end = (i: 0 | 1) => Math.abs(t.free[i] - t.set[i]) > 1e-6, say = (v: number) => `${Math.round(v * k)}${u}`, w = went[t.joint], spare = hinge ? 0.035 : 0.0005, fine = !!w && (!end(0) || w[0] >= t.free[0] + spare) && (!end(1) || w[1] <= t.free[1] - spare), lo = Math.ceil(t.free[0] * k + (end(0) ? 2 : 0)), hi = Math.floor(t.free[1] * k - (end(1) ? 2 : 0)), hit = `${pair(h.a, h.b)} would hit each other at ${say(end(1) ? t.free[1] : t.free[0])}${end(0) && end(1) ? ` one way and ${say(t.free[0])} the other` : ""}`;
    out.push({ ...finding({ id: `clash-${links[t.joint].name}`, name: `Room for the ${name} to move`, value: (t.free[1] - t.free[0]) * k, limit: (w ? w[1] - w[0] : t.set[1] - t.set[0]) * k, unit: hinge ? "°" : "mm", better: "more", says: w ? `${cap(hit)}. On the job ${many ? "they" : "it"} only went from ${say(w[0])} to ${say(w[1])}, so ${fine ? `limits of ${lo}${u} and ${hi}${u} in the program keep it safe` : "that's too close"}.` : `The ${name} ${many ? "are" : "is"} set to move from ${say(t.set[0])} to ${say(t.set[1])}, but ${hit}.`, how, limits, fixes: [{ says: `Limit ${many ? "them" : "it"} to between ${lo}${u} and ${hi}${u}`, change: {}, margin: 1 }] }), ok: fine }); }
  if (!out.length && joints.length) out.push(finding({ id: "clash", name: "Room to move", value: joints.length, limit: joints.length, unit: "joints", better: "more", says: `Nothing hits anything. ${joints.length === 1 ? "Its one joint was" : `All ${joints.length} joints were`} swung through ${joints.length === 1 ? "its" : "their"} whole travel${poses.length ? ", and it was watched doing its job" : ""}.`, how, limits })); return out;
}
