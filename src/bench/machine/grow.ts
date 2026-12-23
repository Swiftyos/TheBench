// Parts whose shape follows the forces in them: lightened where little is going on, filled with a lattice that is thicker where it works harder, or hollowed out with walls sized by the load.
// Only the small recipe (`Grown`) is saved with a design. The part is grown again from its drawing whenever a number changes, then checked from scratch as if somebody else had drawn it.
import type { Kernel, Shape } from "../geometry";
import { Field, Press, TUNNELS, type Engine, type Grip, type Room, type Tris, type Vec, type Weave } from "../sim/engine";
import { box, cut, disc, join, plate, put, shapeOf, type Solid } from "./solid";
import { PRINTED, STUFF, type Mat } from "./stuff";

export type Grown = { how: "lighten" | "lattice" | "shell"; /** Lighten: share of the part to keep. */ keep?: number; /** Lattice: width of a cell, mm. */ cell?: number; /** Thinnest wall or strut, mm. It gets thicker where the load asks for it. */ wall?: number; kind?: "gyroid" | "honeycomb" | "struts"; /** Lattice: solid skin outside, mm. 0 leaves it open. */ skin?: number; /** How hard walls are worked when they are sized, as a share of what the material may take. */ hard?: number };
/** Where it's held and pushed, in the part's own millimetres. Newtons. */
export type Loads = { held: Grip[]; push: (Grip & { force: Vec })[] };
export type Fate = { kg: number; /** Farthest any of it moves, mm. */ move: number; /** Hardest-worked spot, Pa, counting pulls across printed layers double. */ worst: number };
export type Growth = { shape: Shape; kg: number; was: Fate; now: Fate; ok: boolean; says: string; /** The axis that points up on the printer. The strength was worked out for layers lying across it. */ up: 0 | 1 | 2; /** The same as a place in the list `Engine.ways` gives. */ way: number; /** What was really used, after any thickening. Grown again, it gives the same part. */ used: Grown; tries: number; /** How to print it, one line each. */ notes: string[] };
export type GrowOpts = { /** Size of the little cubes it's checked with, mm. */ h?: number; /** Room that has to stay empty: tools, wires, other parts. Draw bolt holes in the part itself, where they keep a solid ring. */ clear?: Solid[]; /** Most it may bend, mm. */ sag?: number; tell?: (stage: string, ms: number) => void };

/** Layers of a print hold on to each other with about half the strength they have along themselves: 0.26 to 0.82 across the studies in Fayazbakhsh, Movahedi and Kalman 2019. */
export const BOND = 0.5;
/** How wide a spot has to be before its stress counts, metres. Printed PLA shrugs off anything sharper: its critical distance is 0.9 to 4.6 mm. */
const SPOT = 0.002;
/** Most cubes a new shape is checked with: about a second's work. */
const CUBES = 2.5e5;
/** How many times the load it has to take before it buckles. */
const STEADY = 1.5;
const O: Vec = [0, 0, 0], clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), mm = (v: number) => `${+v.toFixed(1)} mm`, round3 = (v: number) => Math.round(v * 1000) / 1000;
/** Two lines of a 0.4 mm nozzle, the thinnest wall that prints well, and the widest gap it can bridge, mm. */
const LINES = 0.8, BRIDGE = 10;
/** Radius of the rod that holds on a pad with nothing to carry, mm. `h` is the drawing's grid. */
const tied = (h: number) => Math.max(1.5, h * 1.5);

/** Turns a point about x, then y, then z, and moves it. */
const spun = ([x, y, z]: Vec, at: Vec = O, turn: Vec = O): Vec => { const [a, b, c] = turn.map((d) => (d * Math.PI) / 180), u = y * Math.cos(a) - z * Math.sin(a), v = y * Math.sin(a) + z * Math.cos(a), w = x * Math.cos(b) + v * Math.sin(b); return [w * Math.cos(c) - u * Math.sin(c) + at[0], w * Math.sin(c) + u * Math.cos(c) + at[1], v * Math.cos(b) - x * Math.sin(b) + at[2]]; };
/** Solid rings round every hole a bolt, pin or bearing might go in, slotted ones too. A hole over 12 mm across only counts if there's stuff all the way round it somewhere: otherwise it's a window and not a seat. */
function rings(s: Solid, solid: (p: Vec) => boolean, away = false, to = (p: Vec) => p): Solid[] {
  const wide = (r: number) => r + (r <= 6 ? clamp(r, 1.6, 3) : 2), out: Solid[] = [], here = (p: Vec) => to(spun(p, s.at, s.turn));
  const seat = (r: number, len: number) => r <= 6 || (r <= 12 && Array.from({ length: Math.ceil(len) + 1 }, (_, i) => -len / 2 + (i * len) / Math.ceil(len)).some((z) => Array.from({ length: 24 }, (_, k) => (k * Math.PI) / 12).filter((a) => solid(here([(r + 1) * Math.cos(a), (r + 1) * Math.sin(a), z]))).length > 20));
  if (s.k === "rod" && away && seat(Math.max(s.r, s.r2 ?? 0), s.len)) out.push({ k: "rod", len: s.len, r: wide(s.r), ...(s.r2 ? { r2: wide(s.r2) } : {}) });
  else if (s.k === "hull" && away && s.of.every((x) => x.k === "rod" && x.r <= 6)) out.push({ k: "hull", of: s.of.map((x) => (x.k === "rod" ? { ...x, r: wide(x.r), ...(x.r2 ? { r2: wide(x.r2) } : {}) } : x)) });
  else if (s.k === "plate" && !away) for (const h of s.holes ?? []) { const x = h.reduce((a, p) => a + p[0], 0) / h.length, y = h.reduce((a, p) => a + p[1], 0) / h.length, d = h.map((p) => Math.hypot(p[0] - x, p[1] - y)), r = Math.max(...d); if (r <= 12 && r < 2 * Math.min(...d)) out.push(plate(disc(wide(r), 24, x, y), s.t)); }
  else if (s.k === "cut") out.push(...rings(s.of[0], solid, away, here), ...s.of.slice(1).flatMap((x) => rings(x, solid, !away, here)));
  else if (s.k === "join" || s.k === "both") out.push(...s.of.flatMap((x) => rings(x, solid, away, here)));
  return s.at || s.turn ? out.map((x) => put(x, s.at ?? O, s.turn)) : out;
}
/** How wide the flat face each triangle belongs to is, mm: the biggest circle that fits, near enough. A round face counts as narrow strips, since a curved wall is far slower to buckle. */
function flats({ positions: p, triangles: t }: Tris): Float32Array {
  const n = t.length / 3, up = Array.from({ length: n }, (_, i) => i), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = (i: number): Vec => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const face = Array.from({ length: n }, (_, i) => { const a = at(t[i * 3]), c = cross(sub(at(t[i * 3 + 1]), a), sub(at(t[i * 3 + 2]), a)), l = Math.hypot(...c) || 1; return { d: c.map((v) => v / l) as Vec, area: l / 2 }; }), edge = new Map<string, number>(), key = (i: number, k: number) => [t[i * 3 + k], t[i * 3 + ((k + 1) % 3)]].sort((a, b) => a - b).join();
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const o = edge.get(key(i, k)); if (o === undefined) edge.set(key(i, k), i); else if (dot(face[i].d, face[o].d) > 0.9998) up[top(i)] = top(o); }
  const lots = new Map<number, number[]>(); for (let i = 0; i < n; i++) lots.set(top(i), [...(lots.get(top(i)) ?? []), i]); const out = new Float32Array(n);
  for (const lot of lots.values()) { const rim = new Map<string, number>(); let area = 0; for (const i of lot) { area += face[i].area; for (let k = 0; k < 3; k++) { const q = key(i, k); if (rim.has(q)) rim.delete(q); else rim.set(q, Math.hypot(...sub(at(t[i * 3 + k]), at(t[i * 3 + ((k + 1) % 3)])))); } }
    const d = face[lot[0]].d, u = cross(d, Math.abs(d[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0]), v = cross(d, u), l = Math.hypot(...u), pts = [...new Set(lot.flatMap((i) => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]]))].map((i) => [dot(at(i), u) / l, dot(at(i), v) / l]); let thin = Infinity; for (let a = 0; a < Math.PI; a += Math.PI / 24) { const c = Math.cos(a), s = Math.sin(a); let lo = Infinity, hi = -Infinity; for (const [x, y] of pts) { const w = x * c + y * s; lo = Math.min(lo, w); hi = Math.max(hi, w); } thin = Math.min(thin, hi - lo); }
    const wide = Math.min(thin, (4 * area) / [...rim.values()].reduce((a, b) => a + b, 1e-9)); for (const i of lot) out[i] = wide; }
  return out;
}

/** Everything that stays the same from one try to the next: the plain part, how it bends, which way it prints best, and what may not be touched. */
function bench(e: Engine, kernel: Kernel, part: Solid, mat: Mat, loads: Loads, o: GrowOpts) {
  const { Manifold, Mesh } = kernel.m as any, bin: (() => void)[] = [], mind = <T extends { free(): void }>(x: T): T => { bin.push(() => x.free()); return x; };
  let clock = performance.now(); const tell = (stage: string) => { const t = performance.now(); o.tell?.(stage, t - clock); clock = t; };
  const stuff = STUFF[mat], bond = PRINTED.includes(mat) ? BOND : 1, whole = shapeOf(kernel, o.clear?.length ? cut(part, ...o.clear) : part), { volume, lo, hi } = e.bulk(whole), size = hi.map((v, k) => v - lo[k]) as Vec, slim = Math.min(...size), box3 = size[0] * size[1] * size[2];
  const man = (s: Tris) => { const m = new Manifold(new Mesh({ numProp: 3, vertProperties: Float32Array.from(s.positions), triVerts: Uint32Array.from(s.triangles) })); if (m.status() !== "NoError") throw new Error(`The skin doesn't close: ${m.status()}.`); return m; }, tris = (m: any): Shape => { const g = m.getMesh(); return { positions: new Float32Array(g.vertProperties), triangles: new Uint32Array(g.triVerts) }; };
  // A whole number of cubes across its thinnest way, so flat faces land on the faces of cubes.
  const step = (want: number, most: number) => slim / Math.max(1, Math.round(slim / Math.max(want, Math.cbrt(box3 / most)))), room = (h: number, even = false): Room => { const n = size.map((s) => Math.max(1, Math.ceil(s / h - 1e-6))) as Vec; return { n, h, lo: even ? (lo.map((v, k) => v - (n[k] * h - size[k]) / 2) as Vec) : lo }; }; // `even` leaves the same over at both ends, so an even part grows evenly
  const press = (r: Room, fill: Float32Array) => { const p = new Press(e, { n: r.n, h: r.h / 1000, lo: O }, stuff, fill), M = (g: Grip) => ({ ...g, lo: g.lo.map((v, k) => (v - r.lo[k]) / 1000) as Vec, hi: g.hi.map((v, k) => (v - r.lo[k]) / 1000) as Vec }); const lost = loads.held.some((g) => !p.hold(M(g))); p.loose(); if (lost || loads.push.some((g) => !p.push(M(g), g.force))) { p.free(); return; } return p; };
  // Cubes with next to nothing in them are left out: a lump hanging on by one is as good as loose, and takes the solver an age to place.
  const bend = (s: Tris, h: number, most = 400) => { const r = room(h), p = press(r, e.share(s, r).map((v) => (v < 0.04 ? 0 : v))); if (!p) return; try { const { left } = p.solve(1e-5, most), hurt = p.hurt(bond, SPOT), slack = left > 1e-3; return { ...hurt, slack, bow: slack || Math.min(...hurt.worst) > stuff.ok ? 0 : 1 / p.bow(STEADY).times }; } finally { p.free(); } };
  const h = o.h ?? step(Math.cbrt(volume / 90000), 1.2e6), plain = bend(whole, h); if (!plain) throw new Error("Nothing solid joins where the part is held to where it is pushed."); if (plain.slack) throw new Error("Some of the part hangs by next to nothing. Check that its pieces really touch."); tell("bend the plain part");
  // Layers go whichever way strains them least. Where that hardly matters, whichever way prints easiest.
  const least = Math.min(...plain.worst), ways = (s: Tris) => e.ways(s, clamp(slim / 8, 0.8, 3)), w = ways(whole), side = (a: number) => (w[4 - a * 2].cost <= w[5 - a * 2].cost ? 4 - a * 2 : 5 - a * 2), up = ([2, 1, 0] as const).filter((a) => plain.worst[a] <= least * 1.15).reduce((a, b) => (w[side(b)].cost < w[side(a)].cost - 1e-9 ? b : a)); tell("pick the way up");
  const was: Fate = { kg: volume * stuff.rho * 1e-9, move: plain.far * 1000, worst: plain.worst[up] };
  // Whatever is held, pushed or bolted stays solid, with a little to spare.
  const pads = [...loads.held, ...loads.push].map((g) => { const a = g.lo.map((v, k) => Math.max(lo[k] - 1, v - 1.6)), b = g.hi.map((v, k) => Math.min(hi[k] + 1, v + 1.6)); return box(b[0] - a[0], b[1] - a[1], b[2] - a[2], a.map((v, k) => (v + b[k]) / 2) as Vec); }), at = room(h), there = e.share(whole, at), solid = (p: Vec) => { const [i, j, k] = p.map((v, a) => Math.floor((v - at.lo[a]) / h)); return i >= 0 && j >= 0 && k >= 0 && i < at.n[0] && j < at.n[1] && k < at.n[2] && there[(k * at.n[1] + j) * at.n[0] + i] > 0.5; }, firm = shapeOf(kernel, join(...pads, ...rings(part, solid)));
  const fields = (want: number) => { const part = mind(Field.of(e, whole, step(want, 1.6e6))), pad = mind(part.like(firm)).trim(part, LINES * 0.75); tell("measure it"); return { part, pad }; };
  /** Cuts the hollows out of the real part, so its flat faces and bolt holes stay exactly as drawn. With a `shut` skin they never reach the outside, so they only need to be put in, facing inwards. */
  const carve = (hollows: Tris[], shut: boolean): { shape: Shape; /** A solid ring or pad came off with the scraps. */ lost?: boolean } => {
    const v: number[] = [0], P = hollows.map((m) => (v.push(v.at(-1)! + m.positions.length / 3), m.positions)), all: Shape = { positions: new Float32Array(v.at(-1)! * 3), triangles: new Uint32Array(hollows.reduce((a, m) => a + m.triangles.length, 0)) }; let q = 0; hollows.forEach((m, i) => { all.positions.set(P[i], v[i] * 3); for (let k = 0; k < m.triangles.length; k++) all.triangles[q++] = m.triangles[k] + v[i]; }); if (!q) return { shape: whole };
    const a = man(all), b = a.simplify(0.02), done = [a, b]; try {
      if (shut) { const g = tris(b), n = whole.positions.length / 3, out = { positions: new Float32Array(whole.positions.length + g.positions.length), triangles: new Uint32Array(whole.triangles.length + g.triangles.length) }; out.positions.set(whole.positions); out.positions.set(g.positions, n * 3); out.triangles.set(whole.triangles); for (let i = 0, w = whole.triangles.length; i < g.triangles.length; i += 3, w += 3) { out.triangles[w] = g.triangles[i] + n; out.triangles[w + 1] = g.triangles[i + 2] + n; out.triangles[w + 2] = g.triangles[i + 1] + n; } return { shape: out }; }
      const solid = man(whole), c = solid.subtract(b), bits = c.decompose() as any[], main = bits.reduce((p, q) => (q.volume() > p.volume() ? q : p)); done.push(solid, c, ...bits); const big = bits.filter((q) => q !== main && q.volume() > 5); if (big.length) done.push(man(firm)); const lost = big.some((q) => { const x = q.intersect(done.at(-1)), v = x.volume(); x.delete(); return v > q.volume() / 2; }); return { shape: tris(main), lost }; // tidying the mesh any further would shift those faces by a few microns
    } finally { for (const x of done) x.delete(); }
  };
  // Five cubes across its usual wall, going by how much skin it has for its size, or as many as there's time for. Any coarser and the bending of a thin strut averages out and doesn't show.
  const judge = ({ shape: s, lost = false }: ReturnType<typeof carve>) => { const { volume: V, area } = e.bulk(s), wall = (2 * V) / area; let k = Math.min(h, wall / 5); while ((V / k ** 3) * (1 + k / wall) > CUBES) k *= 1.04; const n = bend(s, o.h ?? step(k, 1.3e6), 100), kg = V * stuff.rho * 1e-9; return n ? { now: { kg, move: n.far * 1000, worst: n.worst[up] } as Fate, bow: n.bow, slack: n.slack || lost } : { now: { ...was, kg }, bow: 0, slack: true }; };
  return { stuff, bond, whole, volume, size, h, up, way: side(up), w, ways, was, stands: plain.bow, mind, tell, step, room, press, fields, carve, judge, /** How near a try comes to whichever limit is closest: 1 is right on it. */ near: (t: Try) => (t.slack ? 99 : Math.max(t.now.worst / stuff.ok, t.bow * STEADY, o.sag ? t.now.move / o.sag : 0)), sag: o.sag, free: () => { for (const f of bin) f(); } };
}
type Bench = ReturnType<typeof bench>;
/** `at` is how much it was really allowed, where more is heavier. `bow` is how near it comes to buckling: 1 is when it goes. `slack` means some of it hangs by next to nothing or came right off. `ties` is how many pads had to be tied on. */
type Try = { shape: Shape; at: number; now: Fate; bow: number; slack?: boolean; ties?: number; used: Grown };

/** Keeps the material that does the most work for the stiffest part. Hands back a way to try different shares, each from scratch, so the same recipe always gives the same part. */
function lighten(e: Engine, b: Bench, thin = LINES): (keep: number) => Try {
  const h = b.step(Math.max(0.7, Math.cbrt(b.volume / 24000)), 6e5), r = b.room(h, true), { part, pad } = b.fields(clamp(h * 0.5, 0.5, 3)), there = e.share(b.whole, r), near = pad.sample(r), deep = part.sample(r).map((v) => -v), square = Math.max(thin, h * 0.6), stay = Uint8Array.from(near, (d) => (d < 0 ? 1 : 0));
  const least = there.reduce((a, v, i) => a + (stay[i] ? v : 0), 0) / there.reduce((a, v) => a + v, 0);
  return (want) => {
    const keep = round3(clamp(want, Math.min(0.95, least * 1.02 + 0.08 * (1 - least)), 1)), p = b.press(r, there)!, bin: Field[] = [], mind = (f: Field) => { bin.push(f); return f; };
    try {
      const d = p.lighten(there, stay, deep, square, keep, 30); b.tell("lighten");
      // A strut that came out broken leaves stubs behind. They carry nothing, so off they come.
      const rough = mind(part.spread(r, d)).level(part, pad, keep, square).mix(pad, "join", h * 0.6), ties = rough.tie(part, pad, tied(part.h)), skin = mind(mind(rough.firm(part, thin * 0.75)).prune(part, pad).hollow(part, pad, 60)).mesh(); b.tell("draw it"); const cut = b.carve([skin], false); b.tell("carve");
      const sum = b.judge(cut); b.tell("bend the new part"); return { shape: cut.shape, at: keep, ties, ...sum, used: { how: "lighten", keep, ...(thin === LINES ? {} : { wall: thin }) } };
    } finally { p.free(); for (const f of bin) f.free(); }
  };
}
const WEAVES: Record<NonNullable<Grown["kind"]>, { weave: Weave; tall: number; /** Thinnest that prints well, mm. */ least: number; /** Thickest, as a share of the cell. */ most: number; /** Widest cell unless told otherwise, so that whatever hangs inside can still be printed. */ wide: number }> = {
  gyroid: { weave: "gyroid", tall: 1, least: LINES, most: 0.3, wide: 14 }, honeycomb: { weave: "honeycomb", tall: 1, least: LINES, most: 0.4, wide: BRIDGE + LINES }, struts: { weave: "centred", tall: Math.SQRT2, least: 2, most: 0.5, wide: BRIDGE + 2 }, // struts stand 45 degrees from upright
};
/** Hollows the part out, with a lattice inside or nothing at all. Hands back a way to try it with the walls `ease` times easier worked than the material may take. Says so if there's no room for it. */
function hollowed(e: Engine, b: Bench, how: Grown): ((ease: number) => Try) | string {
  const lat = how.how === "lattice" ? WEAVES[how.kind ?? "gyroid"] : undefined, wall = Math.max(0.4, how.wall ?? lat?.least ?? 1.2), skin = lat ? Math.max(0, how.skin ?? 1.2) : wall, rough = Field.of(e, b.whole, b.step(Math.min(0.8, Math.min(...b.size) / 16), 1e6)), half = -rough.read().reduce((a, v) => Math.min(a, v), 0); rough.free();
  const gap = 2 * (half - skin); if (gap < (lat ? 4 : 2) * wall) return `At about ${Math.round(2 * half)} mm thick there is no room in it for ${lat ? "a lattice" : "a hollow"} between ${skin ? `two ${mm(skin)} skins` : `${mm(wall)} walls`}.`;
  const cell = Math.round(clamp(how.cell ?? gap + wall, wall * 4, how.cell ?? lat?.wide ?? 14) * 10) / 10, { part, pad } = b.fields(!lat ? clamp(gap / 12, 0.5, 1.2) : how.kind === "struts" ? clamp(wall * 0.4, 0.4, 1.2) : clamp(cell / 10, 0.45, 1.4)), round = Math.min(1.5, wall * 0.75);
  // Where the part is too thin to hold a lattice or a hollow worth having, it stays solid.
  const slim = skin + (lat && !skin ? cell / 4 : Math.max(1, wall)), t = part.thick(slim + (skin ? 0 : part.h * 2)); pad.mix(t.grow(slim), "join"); t.free();
  const r = b.room(b.step(Math.max(1, Math.cbrt(b.volume / 16000)), 4e5), true), there = e.share(b.whole, r), near = pad.sample(r), deep = part.sample(r).map((v) => -v), wide = lat ? undefined : b.mind(part.tag(b.whole, flats(b.whole)));
  return (ease) => {
    const hard = round3(1 / ease), p = b.press(r, there)!; let w: ReturnType<Press["walls"]>; try { w = p.walls({ deep, pad: near, there, wide: wide?.sample(r), h: r.h, kind: lat?.weave, cell, tall: lat?.tall ?? 1, wall: [wall, Math.max(wall, cell * (lat?.most ?? 1))], skin: [skin, lat ? Math.max(skin, Math.min(half, skin * 3)) : half + r.h], limit: hard * b.stuff.ok, bond: b.bond, up: b.up, spare: 0.45 / hard }); } finally { p.free(); } b.tell("size the walls");
    const bin: Field[] = [], mind = (f: Field) => { bin.push(f); return f; };
    try {
      // The room inside: deeper than the skin (or, left open, a little past the outside) and clear of the pads. Each tunnel of the lattice is drawn on its own.
      const skins = mind(part.spread(r, w.skin)), inside = mind(part.copy()).grow(skin ? -1 : part.h * 1.5, skin ? skins : undefined).mix(pad, "cut", round), by = lat && mind(part.spread(r, w.wall)), rooms = lat ? Array.from({ length: TUNNELS[lat.weave] }, (_, i) => mind(part.lattice(lat.weave, { cell, tall: lat.tall, up: b.up, wall: 1, by, side: i + 1 })).mix(inside, "both", round)) : [inside], meshes = rooms.map((f) => f.mesh(3, false, 15)); b.tell("draw the walls");
      const cut = b.carve(meshes, skin > 0); b.tell("carve");
      const sum = b.judge(cut); b.tell("bend the new part");
      return { shape: cut.shape, at: ease, ...sum, used: { how: how.how, wall, ...(lat ? { kind: how.kind ?? "gyroid", cell, skin } : {}), hard } };
    } finally { for (const f of bin) f.free(); }
  };
}

const mpa = (pa: number, fine = pa < 1e7) => (pa / 1e6).toFixed(fine ? 1 : 0), over = (pa: number, { ok, name }: { ok: number; name: string }) => (pa < ok * 1.02 ? `just over the ${mpa(ok)} MPa ${name} may have` : `${mpa(pa, pa < 1e7 || pa < ok * 1.1)} MPa and ${name} may have ${mpa(ok)}`), cache = new Map<string, Growth>();
/** Tries `go(x)`, where a bigger x leaves more material, until it passes. With `trim` it carries on taking material away for as long as it still does. */
function seek(b: Bench, go: (x: number) => Try, x: number, top: number, down: number, trim: boolean): { best: Try; tries: number } {
  let best: Try | undefined, near = Infinity, lo = 0, hi = Infinity, n = 0;
  while (n < (trim ? 9 : 5)) {
    const t = go(x), m = b.near(t), floor = t.at > x * 1.01, same = !!best && m <= 1 && near <= 1 && Math.abs(t.now.kg / best.now.kg - 1) < 0.003; n++; if (!best || (m <= 1 ? near > 1 || t.now.kg < best.now.kg : m < near)) { best = t; near = m; } x = t.at; // it may have had to keep more than it was asked to
    if (m <= 1) { hi = Math.min(hi, x); if (!trim || m > 0.94 || same || floor) break; } else { lo = Math.max(lo, x); if (x >= top) break; }
    const next = m <= 1 ? (lo ? (lo + hi) / 2 : x * clamp(m ** down * 1.03, 0.5, 0.93)) : hi < Infinity ? (lo + hi) / 2 : Math.min(top, x * clamp(m / 0.95, 1.06, x > 0.4 && top < 1 ? 1.5 : 2.5)); if (Math.abs(next / x - 1) < 0.03) break; x = next;
  }
  return { best: best!, tries: n };
}
function run(e: Engine, kernel: Kernel, part: Solid, mat: Mat, loads: Loads, asked: Grown, o: GrowOpts, trim: boolean): Growth {
  const how = Object.fromEntries(Object.entries(asked).filter(([, v]) => v !== null && v === v)) as Grown; // drops nulls and NaN
  if (!["lighten", "lattice", "shell"].includes(how.how)) throw new Error(`A part can't be grown by "${how.how}". Use lighten, lattice or shell.`); if (how.kind && !(how.kind in WEAVES)) throw new Error(`There is no "${how.kind}" lattice. Use gyroid, honeycomb or struts.`);
  const { tell: _, ...rest } = o, key = JSON.stringify([part, mat, loads, how, rest, trim]), had = cache.get(key); if (had) return had;
  const b = bench(e, kernel, part, mat, loads, o), plain: Try = { shape: b.whole, at: 1, now: b.was, bow: b.stands, used: how }, light = how.how === "lighten";
  try {
    const go = b.was.worst > b.stuff.ok ? `Even solid it works at ${over(b.was.worst, b.stuff)}, so there is nothing to take away. Make it thicker first.` : b.stands * STEADY > 1 ? `Even solid it would buckle at ${(1 / b.stands).toFixed(1)} times the load, and it should take ${STEADY}. Make it thicker first.` : b.sag && b.was.move > b.sag ? `Even solid it bends ${mm(b.was.move)} and may bend ${mm(b.sag)}, so there is nothing to take away. Make it thicker first.` : light ? lighten(e, b, how.wall) : hollowed(e, b, how);
    const { best, tries } = typeof go === "string" ? { best: plain, tries: 0 } : light ? seek(b, go, how.keep ?? 0.5, 0.97, 1.5, trim) : seek(b, go, 1 / (how.hard ?? (how.how === "shell" ? 0.55 : 0.85)), 10, 1, trim), done = finish(e, b, mat, best, tries, typeof go === "string" ? go : undefined);
    if (cache.size > 12) cache.clear(); cache.set(key, done); return done;
  } finally { b.free(); }
}
/** Puts it into words. If the best try came apart, the plain part goes back instead. */
function finish(e: Engine, b: Bench, mat: Mat, t: Try, tries: number, sorry?: string): Growth {
  const { stuff, was, up, way } = b, { used, bow, slack } = t, { shape, now } = slack ? { shape: b.whole, now: was } : t, ok = !sorry && b.near(t) <= 1, less = Math.round(100 * (1 - now.kg / was.kg)), idle = !sorry && ok && less < 1, spare = Math.min(stuff.ok / now.worst, 1 / (bow * STEADY)), best = `the best of ${tries} tries`;
  const says = sorry ?? (idle ? `It comes out no lighter than solid. ${used.how === "lighten" ? "Keep less of it" : used.how === "lattice" ? "Make the cells wider or the walls thinner" : "Make the walls thinner"}.` : ok ? `${less}% lighter than solid and ${spare < 1.1 ? "just strong enough" : `still ${spare.toFixed(1)} times stronger than it needs to be`}${now.move > 0.5 && now.move > 3 * was.move ? `, but it bends ${mm(now.move)} where solid ${was.move < 0.05 ? "hardly moves" : `bends ${mm(was.move)}`}` : ""}.` : `It couldn't be made lighter and stay ${slack ? `in one piece: even in ${best} some of it came loose` : now.worst / stuff.ok >= Math.max(1, bow * STEADY) ? `strong enough: ${best} works at ${over(now.worst, stuff)}` : bow * STEADY > 1 ? `steady enough: ${best} would buckle at ${(1 / bow).toFixed(1)} times the load, and it should take ${STEADY}` : `stiff enough: ${best} bends ${mm(now.move)} and may bend ${mm(b.sag!)}`}.`);
  return { shape, kg: now.kg, was, now, ok, says, up, way, used, tries, notes: sorry || slack || idle ? [] : notes(e, b, mat, shape, used, t.ties) };
}
/** What to know before printing it. */
function notes(e: Engine, b: Bench, mat: Mat, shape: Shape, { how, wall = LINES, cell = 0, kind, skin = 0 }: Grown, ties = 0): string[] {
  if (!PRINTED.includes(mat)) return [`${b.stuff.name} is usually ${{ print: "printed", cut: "cut from sheet", saw: "sawn from bar", turn: "turned", weld: "welded up", sew: "sewn", fold: "folded", knit: "knitted", cast: "poured into a mould", shape: "shaped by hand", cook: "cooked" }[b.stuff.how]}. This shape can't be made that way: it needs a mill or a metal printer.`];
  const cm3 = (v: number) => `${+(v / 1000).toFixed(v < 1e4 ? 1 : 0)} cm3`, out = [`Print it ${["the way it is drawn", "upside down", "lying on its right side", "lying on its left side", "standing on its front end", "standing on its back end"][b.way]}: its strength was worked out with the layers lying that way.`], h = clamp(wall * 0.6, 0.5, 1.5), prop = (s: Tris) => e.ways(s, Math.max(h, Math.cbrt((b.size[0] * b.size[1] * b.size[2]) / 3e6)))[b.way].prop;
  out.push(how === "lighten" ? `Walls are kept to ${mm(wall)} or more${wall < LINES + 0.01 && wall > LINES - 0.01 ? ", two lines of a 0.4 mm nozzle" : ""}.` : kind === "struts" ? `The thinnest strut is ${mm(wall)}.${wall < 2 ? " Under 2 mm they tend to snap while printing." : ""}` : wall < LINES - 0.01 ? `The thinnest wall is ${mm(wall)}, under two lines of a 0.4 mm nozzle. Fit a finer nozzle or make it ${mm(LINES)}.` : `The thinnest wall is ${mm(wall)}, ${["two", "three", "four", "five"][Math.floor(wall / 0.4 + 0.01) - 2] ?? "several"} lines of a 0.4 mm nozzle.`);
  if (kind === "gyroid") out.push(cell > 20 ? `The inside sticks out up to ${mm(cell / 7)} past the layer below, which is too far to print cleanly. Keep the cells under 20 mm.` : `The inside needs no support: nothing in it sticks out more than about ${mm(cell / 7)} past the layer below.`);
  if (kind === "honeycomb") out.push(cell - wall > BRIDGE + 0.05 ? `Each cell ends in a roof ${mm(cell - wall)} across, more than the ${mm(BRIDGE)} a printer bridges well. Make the cells smaller.` : `Each cell ends in a roof ${mm(cell - wall)} across, which a printer can bridge.`);
  if (kind === "struts") out.push(skin ? `The roof has to bridge ${mm(cell - wall)} from strut to strut${cell - wall > BRIDGE + 0.05 ? `, more than the ${mm(BRIDGE)} a printer does well. Make the cells smaller` : ""}. A gyroid carries it better.` : "The struts lean 45 degrees, so they need no support.");
  if (how === "shell") { const v = prop(shape) - prop(b.whole); if (v > 50) out.push(`The hollow's roof is too wide to bridge. About ${cm3(v)} under it fills up with support, which stays shut inside. A gyroid needs none.`); }
  if (how === "shell" || skin) out.push("It is sealed. That's fine in filament, but resin or powder would be shut in: drill two 5 mm holes to let it out.");
  if (how === "lighten") { const v = prop(shape), w = prop(b.whole); if (v > 50) out.push(`About ${cm3(v)} under it needs support while it prints${w > 50 ? `, against ${cm3(w)} for the plain part` : ""}.`); }
  if (ties) out.push(`${ties === 1 ? "One hole or pad carries" : `${ties} holes or pads carry`} none of this load and only ${ties === 1 ? "hangs" : "hang"} on a thin strut. If anything pulls there, add it to the loads.`);
  out.push("It is shaped for this load only. Pushed another way it is weaker than the plain part."); return out;
}
/** Grows a part to a recipe, checks it from scratch, and thickens it if it isn't strong enough. */
export const grow = (e: Engine, kernel: Kernel, part: Solid, mat: Mat, loads: Loads, how: Grown, o: GrowOpts = {}): Growth => run(e, kernel, part, mat, loads, how, o, false);
/** The lightest version that still passes. Takes a few times as long as `grow`. Save its `used` recipe: `grow` gives the same part from that. */
export const lightest = (e: Engine, kernel: Kernel, part: Solid, mat: Mat, loads: Loads, how: Grown, o: GrowOpts = {}): Growth => run(e, kernel, part, mat, loads, how, o, true);
