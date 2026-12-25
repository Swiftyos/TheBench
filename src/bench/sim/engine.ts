// The physics engine (Rust, compiled to WebAssembly) with a friendly face. Metres, kilograms, seconds, newtons; z is up.
// Source in /engine, built by scripts/build-engine.sh. Every solver is held to known answers: see proof.json.
export type Vec = [number, number, number];
export type Mat = [number, number, number, number, number, number, number, number, number];
export const EYE: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
type Raw = Record<string, any> & { memory: WebAssembly.Memory };

export class Engine {
  /** The one that was loaded last, for code nobody hands an engine to. */ static now?: Engine; private constructor(readonly x: Raw) { x.begin(); Engine.now = this; }
  static async load(from: BufferSource | string): Promise<Engine> {
    const bytes = typeof from === "string" ? await (await fetch(from)).arrayBuffer() : from;
    const { instance } = (await WebAssembly.instantiate(bytes as BufferSource, {})) as unknown as WebAssembly.WebAssemblyInstantiatedSource;
    return new Engine(instance.exports as Raw);
  }
  /** Says what went wrong inside, if the engine said. */
  why(): string { const n = this.x.oops_len() as number; return n ? new TextDecoder().decode(new Uint8Array(this.x.memory.buffer, this.x.oops_at(), n)) : "The physics engine stopped."; }
  guard<T>(f: () => T): T { try { return f(); } catch (e) { if (e instanceof WebAssembly.RuntimeError) throw new Error(this.why()); throw e; } }
  out(n: number): Float64Array { if (!n) throw new Error(this.why()); return new Float64Array(this.x.memory.buffer, this.x.out(), n).slice(); }
  bytes(n: number): Uint8Array { return new Uint8Array(this.x.memory.buffer, this.x.out_bytes(), n).slice(); }
  /** Lends some numbers to the engine for one call. */
  lend<T>(lists: ArrayLike<number>[], f: (...at: number[]) => T): T {
    const at = lists.map((l) => { const wide = l instanceof Uint8Array ? 1 : l instanceof Float32Array || l instanceof Uint32Array ? 4 : 8, p = this.x.room(l.length * wide + 8) as number; const b = this.x.memory.buffer; (wide === 1 ? new Uint8Array(b, p, l.length) : wide === 4 ? (l instanceof Uint32Array ? new Uint32Array(b, p, l.length) : new Float32Array(b, p, l.length)) : new Float64Array(b, p, l.length)).set(l); return { p, n: l.length * wide + 8 }; });
    try { return this.guard(() => f(...at.map((a) => a.p))); } finally { for (const a of at) this.x.unroom(a.p, a.n); }
  }

  // ---- one-shot answers ----
  frame(f: Frame): FrameAnswer {
    const t: number[] = [f.nodes.length]; for (const n of f.nodes) t.push(...n.at, n.held ?? 0, n.kg ?? 0, n.spin ?? 0);
    t.push(f.members.length); for (const m of f.members) t.push(m.a, m.b, m.kind === "bar" ? 0 : m.kind === "tube" ? 1 : 2, m.size[0], m.size[1], m.size[2] ?? 0, m.e, m.g, m.rho, ...(m.up ?? [0, 0, 1]), m.pieces ?? 4);
    t.push(f.cases.length); for (const c of f.cases) { t.push(...(c.felt ?? [0, 0, 0]), c.loads.length); for (const l of c.loads) t.push(l.node, ...l.force, ...(l.twist ?? [0, 0, 0])); } t.push(f.modes ?? 0);
    const o = this.lend([t], (p) => this.out(this.x.frame_run(p, t.length))); let i = 0; const take = (n: number) => o.subarray(i, (i += n));
    const [nn, nm, kg] = take(3), nodes = Array.from({ length: nn }, () => [...take(3)] as Vec), members = Array.from({ length: nm }, () => { const [a, b, from] = take(3); return { a, b, from }; });
    const cases = f.cases.map(() => { const move = take(nn * 6).slice(), stress = take(nm).slice(), axial = take(nm).slice(), buckle = take(1)[0], count = take(1)[0]; const holds = Array.from({ length: count }, () => { const r = take(7); return { node: r[0], force: [r[1], r[2], r[3]] as Vec, twist: [r[4], r[5], r[6]] as Vec }; }); return { move, stress, axial, buckle, holds }; });
    const found = take(1)[0], modes = Array.from({ length: Math.max(0, found) }, () => ({ hz: take(1)[0], shape: take(nn * 6).slice(), out: 0, soft: 0 })); for (const m of modes) [m.out, m.soft] = take(2); return { nodes, members, kg, cases, modes, ...(found < 0 && { unheard: `How it rings hasn't been checked. ${this.why()}` }) };
  }
  wing(patches: Patch[], wings: number, about: Vec, flights: { alpha: number; beta?: number; spin?: Vec; stick?: Vec }[] = []) {
    const t = [patches.length, ...patches.flatMap((p) => [...p.in, ...p.out, ...p.chord, ...(p.twist ?? [0, 0]), p.across, p.along, p.flap ?? 0, p.channel ?? -1, p.mirror ?? 1, p.tip === false ? 0 : 1]), wings, ...about, flights.length, ...flights.flatMap((f) => [f.alpha, f.beta ?? 0, ...(f.spin ?? [0, 0, 0]), ...(f.stick ?? [0, 0, 0])])];
    const o = this.lend([t], (p) => this.out(this.x.wing_run(p, t.length))); let i = 4;
    const runs = flights.map(() => { const force = [...o.subarray(i, i + 3)] as Vec, twist = [...o.subarray(i + 3, i + 6)] as Vec, drag = o[i + 6], n = o[i + 7]; i += 8; const strips = Array.from({ length: n }, () => { const s = o.subarray(i, (i += 6)); return { patch: s[0], at: [s[1], s[2], s[3]] as Vec, area: s[4], lift: s[5] }; }); return { force, twist, drag, strips }; });
    return { area: o[0], slope: o[1], neutral: o[2], k: o[3], runs };
  }
  /** Flat parts under load, bolted together through blocks. With `lighten` it also finds how big each hole may be, and the holes given are the biggest there's room for. */
  sheets(s: Sheets): SheetsAnswer {
    const l = s.lighten, t = [s.h, s.mirror ? 1 : 0, l?.give ?? 1, l?.least ?? 0, l?.step ?? 0.0005, l ? l.rounds ?? 16 : 0, s.sheets.length]; for (const q of s.sheets) t.push(...q.x, ...q.y, q.z, q.t, q.e, q.nu, q.rho, q.ok, q.near);
    for (const g of [s.ties ?? [], (s.held ?? []).map((q) => ({ ...q, a: q.on, b: q.on }))]) { t.push(g.length); for (const q of g) t.push(q.a, q.b, ...q.at, ...q.size); } t.push(s.holes?.length ?? 0); for (const q of s.holes ?? []) t.push(q.on, ...q.at, q.r); t.push(s.cases.length); for (const c of s.cases) { t.push(c.length); for (const q of c) t.push(q.on, ...q.at, ...q.size, ...q.force, ...(q.twist ?? [0, 0])); }
    const o = this.lend([t], (p) => this.out(this.x.sheet_run(p, t.length))), n = s.holes?.length ?? 0; return { r: [...o.subarray(0, n)], kg: o[n], cases: s.cases.map((_, i) => { const c = o.subarray(n + 1 + i * 8); return { solid: c[0], share: c[1], stress: c[2], on: c[3], at: [c[4], c[5]] as [number, number], bend: c[6], give: c[7] }; }) };
  }
  /** Thrust (N), torque (Nm), and their numbers, for a propeller at `n` turns a second moving at `v`. */
  prop(p: Prop, n: number, v = 0, rho = 1.225) { const o = this.guard(() => this.out(this.x.prop_run(p.d, p.pitch, p.blades, p.wide ? 1 : 0, n, v, rho))); return { thrust: o[0], torque: o[1], ct: o[2], cp: o[3] }; }
  table(p: Prop, n: number, j0 = -0.4, dj = 0.08, count = 20) { const o = this.guard(() => this.out(this.x.prop_table(p.d, p.pitch, p.blades, p.wide ? 1 : 0, n, j0, dj, count, 1.225))); return { j0, dj, ct: [...o.subarray(0, count)], cq: [...o.subarray(count)] }; }
  jet(j: { ratio: number; hot: number; flow: number }, share = 1, v = 0) { const o = this.guard(() => this.out(this.x.jet_run(j.ratio, j.hot, j.flow, 0.72, 0.78, 0.95, share, v, 288.15, 101325))); return { thrust: o[0], fuel: o[1], exhaust: o[2], egt: o[3] }; }
  /** Weight, balance and size of a triangle shape, in whatever length it is given in. */
  bulk(s: Tris) { return this.shape(s, (m) => { const o = this.out(this.x.mesh_bulk(m)); return { volume: o[0], middle: [o[1], o[2], o[3]] as Vec, spin: [...o.subarray(4, 10)], area: o[10], lo: [o[11], o[12], o[13]] as Vec, hi: [o[14], o[15], o[16]] as Vec }; }); }
  cubes(s: Tris, h: number, pad: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]): Cubes { return this.shape(s, (m) => { const o = this.out(this.x.mesh_cubes(m, h, ...pad)), n = o[0] * o[1] * o[2]; return { n: [o[0], o[1], o[2]], h, lo: [o[3], o[4], o[5]], count: o[6], on: this.bytes(n) }; }); }
  /** How it prints each way up: 0 as drawn, 1 upside down, then on each side. */
  ways(s: Tris, h: number, span = 10) { return this.shape(s, (m) => { const o = this.out(this.x.mesh_print(m, h, span)); return Array.from({ length: 6 }, (_, i) => { const w = o.subarray(i * 6, i * 6 + 6); return { up: w[0], tall: w[1], foot: w[2], prop: w[3], hang: w[4], cost: w[5] }; }); }); }
  /** How much of each cube of a block the shape fills, 0 to 1. Exact up each line, `sub` by `sub` lines to a cube. */
  share(s: Tris, r: Room, sub = 3): Float32Array { return this.shape(s, (m) => this.floats(this.x.mesh_share(m, ...r.n, r.h, ...r.lo, sub) as number)); }
  /** Reaches, carries and times the moves for one container chop shop layout (engine/src/reach.rs). */
  shopReach(job: ReachJob): ReachAnswer {
    const t = reachTape(job), o = this.lend([t], (p) => this.out(this.x.shop_reach_run(p, t.length)));
    const [np, nu, nt, nb, no, ntight] = o; let i = 6;
    const BY: ReachPoint["by"][] = ["ok", "reach", "Z top", "Z bottom", "inner", "opening"], PART: ReachTransfer["part"][] = ["load", "upper", "forearm", "path"];
    const points: ReachPoint[] = []; for (let k = 0; k < np; k++, i += 6) points.push({ index: o[i], dist: o[i + 1], margin: o[i + 2], reachable: o[i + 3] > 0.5, by: BY[o[i + 4]] ?? "reach", info: o[i + 5] });
    const transfers: ReachTransfer[] = []; for (let k = 0; k < nt; k++, i += 13) transfers.push({ index: o[i], time: o[i + 1], tx: o[i + 2], tz: o[i + 3], tr: o[i + 4], handling: o[i + 5], tool: o[i + 6], clear: o[i + 7], blocked: o[i + 8] > 0.5, verified: o[i + 9] > 0.5, part: PART[o[i + 10]] ?? "path", obstacle: o[i + 11], at: o[i + 12] });
    const tightest = Array.from({ length: ntight }, (_, k) => o[i + k]); i += ntight;
    const r = o.subarray(i, i + 7);
    return { points, transfers, tightest, counts: { points: np, unreachable: nu, transfers: nt, blocked: nb, over: no }, reference: { time: r[0], toolTime: r[1], tx: r[2], tz: r[3], tr: r[4], handling: r[5], travel: r[6] } };
  }
  floats(n: number): Float32Array { if (!n) throw new Error(this.why()); return new Float32Array(this.bytes(n * 4).buffer); }
  /** Lends a triangle shape to the engine for one call. */
  hand<T>(s: Tris, f: (m: number) => T): T { return this.shape(s, f); }
  thinnest(s: Tris, tries = 60) { return this.shape(s, (m) => { const o = this.out(this.x.mesh_thin(m, tries)); return { mm: o[0], at: [o[1], o[2], o[3]] as Vec }; }); }
  private shape<T>(s: Tris, f: (m: number) => T): T { const m = this.lend([Float32Array.from(s.positions), Uint32Array.from(s.triangles)], (v, t) => this.x.mesh_new(v, s.positions.length / 3, t, s.triangles.length / 3) as number); try { return this.guard(() => f(m)); } finally { this.x.mesh_free(m); } }
  /** Bends a block of cubes. Newtons, metres, pascals. */
  block(c: Cubes, job: { held: Grip[]; push: (Grip & { force: Vec })[]; felt?: { rho: number; g: Vec }; e: number; nu: number; tol?: number }) {
    const [nx, ny, nz] = c.n, b = this.lend([c.on], (p) => this.x.block_new(nx, ny, nz, c.h, p) as number);
    try { return this.guard(() => { for (const g of job.held) if (!this.x.block_hold(b, ...g.lo, ...g.hi, g.ways ?? 7)) throw new Error("The part being held isn't where it should be."); for (const g of job.push) if (!this.x.block_press(b, ...g.lo, ...g.hi, ...g.force)) throw new Error("Nothing there to push on."); if (job.felt) this.x.block_felt(b, job.felt.rho, ...job.felt.g);
      const n = (nx + 1) * (ny + 1) * (nz + 1), o = this.out(this.x.block_bend(b, job.e, job.nu, job.tol ?? 1e-4)); return { rounds: o[0], move: o[2], worst: o[3], moves: o.subarray(4, 4 + n * 3), stress: o.subarray(4 + n * 3) }; }); } finally { this.x.block_free(b); }
  }
  /** Which cubes to keep so a part does the same job with less material. 0 to 1 for each cube. */
  lighten(c: Cubes, job: { held: Grip[]; push: (Grip & { force: Vec })[] }, keep: number, stay: Uint8Array, rounds = 24): Float64Array {
    const [nx, ny, nz] = c.n, b = this.lend([c.on], (p) => this.x.block_new(nx, ny, nz, c.h, p) as number);
    try { for (const g of job.held) this.x.block_hold(b, ...g.lo, ...g.hi, g.ways ?? 7); for (const g of job.push) this.x.block_press(b, ...g.lo, ...g.hi, ...g.force); return this.lend([stay], (p) => this.out(this.x.block_lighten(b, keep, rounds, p))); } finally { this.x.block_free(b); }
  }
  /** Degrees above the room for every cell, once settled. */
  warm(n: Vec, h: number, skin: number, k: ArrayLike<number>, watts: ArrayLike<number>, sink?: ArrayLike<number>): Float64Array { const s = sink ?? new Float64Array(k.length); return this.lend([Float64Array.from(k), Float64Array.from(watts), Float64Array.from(s)], (a, b, c) => this.out(this.x.warm_run(n[0], n[1], n[2], h, skin, a, b, c))); }
  /** Steady room air: the `room_air` problem tape in, its answer tape out (engine/src/room.rs). */
  room(problem: ArrayLike<number>): Float64Array { const p = Float64Array.from(problem); return this.lend([p], (at) => { const r = this.x.room_new(at, p.length) as number; if (!r) throw new Error(this.why()); try { return this.guard(() => this.out(this.x.room_run(r))); } finally { this.x.room_free(r); } }); }
}
export type Tris = { positions: ArrayLike<number>; triangles: ArrayLike<number> };
export type Cubes = { n: Vec; h: number; lo: Vec; count: number; on: Uint8Array };
export type Grip = { lo: Vec; hi: Vec; ways?: number };
type At2 = { at: [number, number]; size: [number, number] };
/** Flat sheets, metres and pascals. `z` is the height of a sheet's middle, `ok` the stress it may carry and `near` the stress it may carry beside a hole. With `mirror` both sides of y = 0 are the same, and only one is worked out. Nothing in `held` means it flies, and what its loads leave over speeds it up. */
export type Sheets = { h: number; mirror?: boolean; sheets: { x: [number, number]; y: [number, number]; z: number; t: number; e: number; nu: number; rho: number; ok: number; near: number }[]; /** Stiff blocks bolted between two sheets. */ ties?: ({ a: number; b: number } & At2)[]; held?: ({ on: number } & At2)[]; holes?: { on: number; at: [number, number]; r: number }[]; cases: ({ on: number; force: Vec; twist?: [number, number] } & At2)[][]; /** `give`: how many times more it may bend than with no holes. */ lighten?: { give: number; least: number; step?: number; rounds?: number } };
/** `share` of what it may carry at its hardest-worked spot. `solid` and `give` are the work the load does on it, without its holes and with them. */
export type SheetsAnswer = { r: number[]; kg: number; cases: { solid: number; share: number; stress: number; on: number; at: [number, number]; bend: number; give: number }[] };
export type Prop = { d: number; pitch: number; blades: number; wide?: boolean };
export type Patch = { in: Vec; out: Vec; chord: [number, number]; twist?: [number, number]; across: number; along: number; flap?: number; channel?: number; mirror?: number; tip?: boolean };
export type Frame = { nodes: { at: Vec; held?: number; kg?: number; spin?: number }[]; members: { a: number; b: number; kind: "bar" | "tube" | "boxed"; size: number[]; e: number; g: number; rho: number; up?: Vec; pieces?: number }[]; cases: { felt?: Vec; loads: { node: number; force: Vec; twist?: Vec }[] }[]; modes?: number };
export type FrameAnswer = { nodes: Vec[]; members: { a: number; b: number; from: number }[]; kg: number; cases: { move: Float64Array; stress: Float64Array; axial: Float64Array; buckle: number; holds: { node: number; force: Vec; twist: Vec }[] }[]; modes: { hz: number; shape: Float64Array; /** How far out `hz` may be because the members are drawn as lines, with firm corners: 0.01 is one part in a hundred. */ out: number; /** How much lower it may be if the corners are only tube welded to tube, with no plate inside. */ soft: number }[]; /** Only there when the notes couldn't be worked out, and says why. No notes then doesn't mean it can't ring. */ unheard?: string };

/** Air blown past a block of cubes, a few steps at a time so the page can watch. */
export class Tunnel {
  private p: number; steps = 0;
  constructor(private e: Engine, readonly c: Cubes, readonly speed = 0.08, thick = 1e-5, eddy = 0.12, sides: "open" | "wrap" = "open", floor: "open" | "wrap" | "road" = "open") { this.n = [Math.ceil(c.n[0] / 4) * 4, c.n[1], c.n[2]]; this.p = e.lend([c.on], (p) => e.x.tunnel_new(c.n[0], c.n[1], c.n[2], p, speed, thick, eddy, sides === "wrap" ? 1 : 0, floor === "wrap" ? 1 : floor === "road" ? 2 : 0) as number); }
  readonly n: Vec;
  /** Average force over these steps, as drag, side and lift numbers for the given frontal area in cells. */
  run(steps: number, front: number) { const o = this.e.guard(() => this.e.out(this.e.x.tunnel_run(this.p, steps))), k = 1 / (0.5 * this.speed ** 2 * front); this.steps = o[0]; return { drag: o[1] * k, side: o[2] * k, lift: o[3] * k, shake: Math.hypot(o[5], o[6]) * k }; }
  wind(skip = 1) { return this.e.out(this.e.x.tunnel_wind(this.p, skip)); }
  skin() { return this.e.out(this.e.x.tunnel_skin(this.p)); }
  free() { if (this.p) this.e.x.tunnel_free(this.p); this.p = 0; }
}

/** One half of a wing, a tailplane or a fin, for the airflow sums: metres and radians. `up` is square to it, across the wind. */
export type Sheet = { a: Vec; b: Vec; chord: [number, number]; twist?: [number, number]; thick: [number, number]; camber?: number; flap?: { from: number; to: number; share: number; control: number; way?: number }; up: Vec; strips?: number; /** A section shaped for speed. */ swift?: boolean };
/** Body rings: how far along, width, height, how high the middle is, how square. */
export type Hull = { y?: number; rings: number[][] };
export type Blow = { steps: number; left: number; /** Push and twist on everything, over the wind's pressure: m², m³. */ force: Vec; twist: Vec; bodyForce: Vec; bodyTwist: Vec; /** Drag of the swirls it leaves, and of shock waves, m². */ swirl: number; wave: number };
/** Air without stickiness (the Euler equations) blowing round a whole aircraft, from slow flight to past the speed of sound. x is ahead, y left, z up. Free it when done. */
export class Flow {
  private p: number; readonly boxes: number;
  constructor(private e: Engine, readonly faces: [number[], number[], number[]], readonly mach: number, readonly half: boolean, readonly sheets: Sheet[], hulls: Hull[] = [], discs: { at: Vec; axis: Vec; r: number; push: number }[] = []) {
    const t = [...faces.flatMap((f) => [f.length, ...f]), mach, half ? 1 : 0, sheets.length, ...sheets.flatMap((s) => [...s.a, ...s.b, ...s.chord, ...(s.twist ?? [0, 0]), ...s.thick, s.camber ?? 0, ...(s.flap ? [1, s.flap.from, s.flap.to, s.flap.share, s.flap.control, s.flap.way ?? 1] : [0, 0, 0, 0, 0, 0]), ...s.up, s.strips ?? 1, s.swift ? 1 : 0]), hulls.length, ...hulls.flatMap((h) => [h.y ?? 0, h.rings.length, ...h.rings.flat()]), discs.length, ...discs.flatMap((d) => [...d.at, ...d.axis, d.r, d.push])];
    this.boxes = faces.reduce((a, f) => a * (f.length - 1), 1); this.p = e.lend([t], (p) => e.x.euler_new(p, t.length) as number);
  }
  /** Turns the aircraft, moves its controls or bends it. `bend` is extra nose up for every strip of every sheet in turn. The air carries on from where it was. */
  set(o: { alpha: number; beta?: number; spin?: Vec; about?: Vec; ctrl?: number[]; bend?: number[] }) { const t = [o.alpha, o.beta ?? 0, ...(o.spin ?? [0, 0, 0]), ...(o.about ?? [0, 0, 0]), ...[0, 1, 2, 3].map((k) => o.ctrl?.[k] ?? 0), ...(o.bend ?? [])]; this.e.lend([t], (p) => this.e.x.euler_set(this.p, p, t.length)); }
  /** Fills everywhere with wind nothing has touched, from the way it's set now. */
  calm() { this.e.x.euler_calm(this.p); }
  /** Starts from what a coarser one already worked out. */
  from(o: Flow) { this.e.guard(() => this.e.x.euler_from(this.p, o.p)); }
  run(steps: number): Blow { const o = this.e.guard(() => this.e.out(this.e.x.euler_run(this.p, steps))), v = (i: number) => [o[i], o[i + 1], o[i + 2]] as Vec; return { steps: o[0], left: o[1], force: v(2), twist: v(5), bodyForce: v(8), bodyTwist: v(11), swirl: o[14], wave: o[15] }; }
  strips(id: number) { const o = this.e.out(this.e.x.euler_strips(this.p, id)); return Array.from({ length: o.length / 7 }, (_, i) => ({ at: [o[i * 7], o[i * 7 + 1], o[i * 7 + 2]] as Vec, area: o[i * 7 + 3], push: o[i * 7 + 4], along: o[i * 7 + 5], twist: o[i * 7 + 6] })); }
  skin() { return this.e.out(this.e.x.euler_skin(this.p)); }
  section(id: number, f: number) { return this.e.out(this.e.x.euler_section(this.p, id, f)); }
  /** Mach number and pressure at each place (x, y, z in turn). */
  look(at: ArrayLike<number>) { return this.e.lend([at], (p) => this.e.out(this.e.x.euler_look(this.p, p, at.length))); }
  /** Follows the air from each place: x, y, z and speed over the wind's, point by point. */
  lines(at: ArrayLike<number>, step: number, most: number) { const o = this.e.lend([at], (p) => this.e.out(this.e.x.euler_lines(this.p, p, at.length, step, most))), all: Float64Array[] = []; for (let i = 0; i < o.length; ) { const n = o[i++]; all.push(o.slice(i, i + n * 4)); i += n * 4; } return all; }
  free() { if (this.p) this.e.x.euler_free(this.p); this.p = 0; }
}

/** Where a block of cubes sits: how many each way, how big, and its lowest corner. */
export type Room = { n: Vec; h: number; lo: Vec };
export type Weave = "gyroid" | "primitive" | "honeycomb" | "cubic" | "centred" | "octet";
const WEAVE: Weave[] = ["gyroid", "primitive", "honeycomb", "cubic", "centred", "octet"];
/** How many separate tunnels the room between the walls falls into. Drawn one at a time, they need far fewer points than the walls do. */
export const TUNNELS: Record<Weave, number> = { gyroid: 2, primitive: 2, honeycomb: 3, cubic: 1, centred: 1, octet: 1 };
/** A shape as distances on a grid of points: below zero inside, above zero outside. Lengths are in whatever it was drawn in. Free it when done. */
export class Field implements Room {
  readonly n: Vec; readonly h: number; readonly lo: Vec;
  private constructor(readonly e: Engine, readonly p: number) { const o = e.out(e.x.field_look(p)); this.n = [o[0], o[1], o[2]]; this.h = o[3]; this.lo = [o[4], o[5], o[6]]; }
  /** Measures a closed shape, leaving `pad` spare points all round it. */
  static of(e: Engine, s: Tris, h: number, pad = 3) { return new Field(e, e.hand(s, (m) => e.x.field_of(m, h, pad) as number)); }
  /** Another shape on the same grid. `deep` measures right through its middle and not just near its surface. */
  like(s: Tris, deep = false) { return new Field(this.e, this.e.hand(s, (m) => this.e.x.field_as(this.p, m, deep ? 1 : 0) as number)); }
  /** For every point, the number that belongs to the nearest triangle of a shape. */
  tag(s: Tris, v: Float32Array) { return new Field(this.e, this.e.hand(s, (m) => this.e.lend([v], (p) => this.e.x.field_tag(this.p, m, p) as number))); }
  copy() { return new Field(this.e, this.e.guard(() => this.e.x.field_copy(this.p) as number)); }
  /** Swaps inside and outside. */
  flip() { this.e.x.field_flip(this.p); return this; }
  /** Moves the surface out by `d`, times `by` from place to place. */
  grow(d: number, by?: Field) { this.e.x.field_grow(this.p, d, by?.p ?? 0); return this; }
  /** Joins another shape on, keeps what both share, or cuts it out. `k` rounds the corner in between. */
  mix(o: Field, how: "join" | "both" | "cut" = "join", k = 0) { this.e.x.field_mix(this.p, o.p, how === "join" ? 0 : how === "both" ? 1 : 2, k); return this; }
  /** Walls or struts everywhere this shape is, `wall` thick, times `by` from place to place. Cells stand along axis `up` and are `tall` times as high as wide. With `side` (from 1 to `TUNNELS`) it is one of the tunnels between them instead. */
  lattice(kind: Weave, o: { cell: number; wall: number; by?: Field; up?: number; tall?: number; side?: number }) { return new Field(this.e, this.e.guard(() => this.e.x.field_lattice(this.p, WEAVE.indexOf(kind), o.cell, o.tall ?? 1, o.up ?? 2, o.wall, o.by?.p ?? 0, o.side ?? 0) as number)); }
  /** One number for each cube of a coarser block, spread smoothly over this grid. */
  spread(r: Room, v: Float32Array) { return new Field(this.e, this.e.lend([v], (p) => this.e.x.field_spread(this.p, ...r.n, r.h, ...r.lo, p) as number)); }
  /** The value in the middle of each cube of a block. */
  sample(r: Room) { return this.e.floats(this.e.guard(() => this.e.x.field_sample(this.p, ...r.n, r.h, ...r.lo) as number)); }
  /** Half the thickness of the shape round each point: how deep the deepest spot within `reach` lies. */
  thick(reach: number) { return new Field(this.e, this.e.guard(() => this.e.x.field_thick(this.p, reach) as number)); }
  /** Lets go of anything these pads hold of `part` that's less than `2 r` thick, unless the part is that thin itself. */
  trim(part: Field, r: number) { this.e.guard(() => this.e.x.field_trim(this.p, part.p, r)); return this; }
  /** The same shape with no thread or web of `part` in it less than about `2 r` thick. Wants true distances, as `level` gives. */
  firm(part: Field, r: number) { return new Field(this.e, this.e.guard(() => this.e.x.field_firm(this.p, part.p, r) as number)); }
  /** Ties on any pad the rest has let go of, with a rod of radius `r` along the shortest way through the part. Tells how many it tied. */
  tie(part: Field, pads: Field, r: number) { return this.e.guard(() => this.e.x.field_tie(this.p, part.p, pads.p, r) as number); }
  /** Takes off dead ends: whatever reaches out from one small place and touches nothing else, so it carries nothing. `pads` are the places that are held, pushed or bolted. */
  prune(part: Field, pads: Field) { this.e.guard(() => this.e.x.field_prune(this.p, part.p, pads.p)); return this; }
  /** Turns densities into the shape where they are highest, enough of `part` to make up the `keep` share of it with the pads. */
  level(part: Field, pads: Field, keep: number, deep = 0) { this.e.guard(() => this.e.x.field_level(this.p, part.p, pads.p, keep, deep)); return this; }
  /** What to cut out of `part` to leave only this shape, without loose lumps or bubbles smaller than `tiny` points. */
  hollow(part: Field, pads: Field, tiny = 0) { return new Field(this.e, this.e.guard(() => this.e.x.field_hollow(this.p, part.p, pads.p, tiny) as number)); }
  /** A closed skin of triangles round it. With `tiny`, separate pieces that hold no more than that are left out, and so are lumps loose inside a hollow. */
  mesh(rounds = 3, fill = false, tiny = -1) { const o = this.e.guard(() => this.e.out(this.e.x.field_mesh(this.p, fill ? 1 : 0, rounds, tiny))), b = this.e.bytes((o[0] + o[1]) * 12).buffer; return { positions: new Float32Array(b, 0, o[0] * 3), triangles: new Uint32Array(b, o[0] * 12, o[1] * 3) }; }
  read() { return this.e.floats(this.e.x.field_read(this.p)); }
  get volume() { return this.e.out(this.e.x.field_look(this.p))[7]; }
  free() { this.e.x.field_free(this.p); }
}
/** The hardest-worked spot for layers lying across x, y or z, with (`worst`) and without (`peak`) sharp corners left out, and where each is. Pascals and metres. */
export type Hurt = { far: number; give: number; worst: Vec; peak: Vec; at: [Vec, Vec, Vec]; cubes: number };
/** The same for layers lying across one direction. */
export type Across = { far: number; give: number; worst: number; peak: number; at: Vec; cubes: number; /** The layers would let go there before the plastic itself gives. */ layers: boolean };
/** A block of cubes kept ready to be bent again and again while what's in it changes. Metres, newtons, pascals; places are measured from the block's own corner. Free it when done. */
export class Press {
  private p: number; readonly count: number;
  constructor(readonly e: Engine, readonly r: Room, stuff: { e: number; nu: number }, fill: Float32Array) { this.count = r.n[0] * r.n[1] * r.n[2]; if (fill.length !== this.count) throw new Error("One number for each cube, please."); this.p = e.lend([fill], (p) => e.x.press_new(...r.n, r.h, stuff.e, stuff.nu, p) as number); }
  /** How much of each cube is there, 0 to 1. */
  stuff(fill: Float32Array) { this.e.lend([fill], (p) => this.e.x.press_stuff(this.p, p)); }
  /** What share of each cube is there at all, where `stuff` says how stiff it is: a print's thin filling is far softer than it is empty. */
  there(share: Float32Array) { this.e.lend([share], (p) => this.e.x.press_there(this.p, p)); }
  hold(g: Grip) { return this.e.guard(() => this.e.x.press_hold(this.p, ...g.lo, ...g.hi, g.ways ?? 7) as number); }
  push(g: Grip, force: Vec) { return this.e.guard(() => this.e.x.press_push(this.p, ...g.lo, ...g.hi, ...force) as number); }
  /** Drops cubes that nothing joins to a held place. */
  loose() { return this.e.guard(() => this.e.x.press_loose(this.p) as number); }
  /** Works out how it bends until no more than a `tol` share of the strain energy is thought to be missing (`left`). At 1e-5 the hardest-worked spot is right to about a third of a per cent. If much is still missing after `most` rounds, some of it hangs by next to nothing. */
  solve(tol = 1e-5, most = 400) { const o = this.e.guard(() => this.e.out(this.e.x.press_solve(this.p, tol, most))); return { rounds: o[0], left: o[1] }; }
  /** `bond` is how well printed layers hold together against their strength along themselves. `spread` is how wide a spot has to be to count. */
  hurt(bond: number, spread: number): Hurt { const o = this.e.guard(() => this.e.out(this.e.x.press_hurt(this.p, bond, spread))); return { far: o[0], give: o[1], worst: [o[2], o[3], o[4]], peak: [o[5], o[6], o[7]], at: [[o[8], o[9], o[10]], [o[11], o[12], o[13]], [o[14], o[15], o[16]]], cubes: o[17] }; }
  /** The same for layers that lie across `up`, whichever way that points. */
  across(bond: number, spread: number, up: Vec): Across { const o = this.e.guard(() => this.e.out(this.e.x.press_across(this.p, bond, spread, ...up))); return { far: o[0], give: o[1], worst: o[2], peak: o[3], at: [o[4], o[5], o[6]], cubes: o[7], layers: o[8] > 0 }; }
  /** How hard it works at every corner of every cube, x first, (n + 1) each way: nought where there's nothing. Counted like `across`, with every corner in it. */
  paint(bond: number, up: Vec) { return this.e.floats(this.e.guard(() => this.e.x.press_paint(this.p, bond, ...up) as number)); }
  /** How many times this load it could take before it buckles, and where it would bow out most. Solve it first. It is right to about a hundredth near `need` times, and rougher far above that, where it hardly matters. */
  bow(need = 1.5, tol = 1e-2, most = 60) { const o = this.e.guard(() => this.e.out(this.e.x.press_bow(this.p, need, tol, most))); return { times: o[0], at: [o[1], o[2], o[3]] as Vec, steps: o[4] }; }
  /** How hard each cube is being squashed, averaged over `reach` cubes each way. */
  squeeze(reach: number) { return this.e.floats(this.e.guard(() => this.e.x.press_squeeze(this.p, reach) as number)); }
  felt(bond: number, up: number) { return this.e.floats(this.e.guard(() => this.e.x.press_felt(this.p, bond, up) as number)); }
  /** How much of each cube to keep, for the stiffest part with this share of its material. `from` carries on from an earlier answer. */
  lighten(there: Float32Array, stay: Uint8Array, deep: Float32Array, thin: number, keep: number, rounds: number, from?: Float32Array) { return this.e.lend([there, stay, deep, ...(from ? [from] : [])], (t, s, d, f) => this.e.floats(this.e.x.press_lighten(this.p, t, s, d, thin, keep, rounds, f ?? 0) as number)); }
  /** Walls and skin for every cube, thickest where they work hardest. `deep` is how far in each cube is, `pad` how far from a solid pad (below zero inside one); lengths are in the part's own units, `h` too. `wide` is how wide the flat face over each cube is: a hollow's walls are kept thick enough to take `spare` times the squeeze before that buckles. */
  walls(j: { deep: Float32Array; pad: Float32Array; there: Float32Array; wide?: Float32Array; h: number; kind?: Weave; cell: number; tall: number; wall: [number, number]; skin: [number, number]; limit: number; bond: number; up: number; spare?: number }, rounds = 6) {
    const v = this.e.lend([j.deep, j.pad, j.there, j.wide ?? [], [j.h, j.kind ? WEAVE.indexOf(j.kind) : -1, j.cell, j.tall, ...j.wall, ...j.skin, j.limit, j.bond, j.up, j.spare ?? 2]], (d, p, t, w, k) => this.e.floats(this.e.x.press_walls(this.p, d, p, t, j.wide ? w : 0, k, rounds) as number)); return { wall: v.slice(0, this.count), skin: v.slice(this.count) };
  }
  free() { if (this.p) this.e.x.press_free(this.p); this.p = 0; }
}

export type Kind = "fixed" | "free" | "hinge" | "slide";
const KIND: Record<Kind, number> = { fixed: 0, free: 1, hinge: 2, slide: 3 };
export type RotorSpec = { body: number; at: Vec; axis?: Vec; dir: number; d: number; table: { j0: number; dj: number; ct: number[]; cq: number[] }; inertia: number; ke: number; ohm: number; i0: number; imax: number; lag?: number; hub?: number; pack: number; coll?: number };
export type StripSpec = { body: number; at: Vec; fwd?: Vec; up?: Vec; area: number; slope: number; zero?: number; top: number; cd0: number; k: number; ctrl?: number; gain?: number; wash?: number; washk?: number; group?: number; from?: number; eps?: number };
/** Writes down a world for the engine to run. */
export class Tape {
  readonly list: number[] = []; readonly n = { bodies: 0, motors: 0, probes: 0, wheels: 0, solids: 0, rotors: 0, strips: 0, jets: 0, packs: 0, welds: 0, walkers: 0, drives: 0, cords: 0 };
  private rec(tag: number, v: number[]) { for (const x of v) if (typeof x !== "number") throw new Error(`Record ${tag} has a hole in it.`); this.list.push(tag, v.length, ...v); }
  body(b: { parent?: number; kind: Kind; axis?: Vec; at?: Vec; turn?: Mat; kg: number; com?: Vec; spin: ArrayLike<number>; lo?: number; hi?: number; damping?: number; friction?: number; armature?: number; q?: number }) { this.rec(1, [b.parent ?? -1, KIND[b.kind], ...(b.axis ?? [0, 0, 1]), ...(b.at ?? [0, 0, 0]), ...(b.turn ?? EYE), b.kg, ...(b.com ?? [0, 0, 0]), b.spin[0], b.spin[1], b.spin[2], b.spin[3] ?? 0, b.spin[4] ?? 0, b.spin[5] ?? 0, b.lo ?? -1e9, b.hi ?? 1e9, b.damping ?? 0, b.friction ?? 0, b.armature ?? 0, b.q ?? 0]); return this.n.bodies++; }
  /** `steps`: a stepper motor. `kp` is its teeth (50 for 1.8 degrees a step), `max` what it holds with, `top` the speed, rad/s, past which it pulls less. */
  motor(m: { body: number; mode: "push" | "angle" | "speed" | "steps"; kp?: number; kd?: number; max: number; top?: number; target?: number }) { this.rec(2, [m.body, m.mode === "push" ? 0 : m.mode === "angle" ? 1 : m.mode === "speed" ? 2 : 3, m.kp ?? 0, m.kd ?? 0, m.max, m.top ?? 0, m.target ?? 0]); return this.n.motors++; }
  probe(p: { body: number; at: Vec; r: number; mu?: number; k?: number; c?: number }) { this.rec(3, [p.body, ...p.at, p.r, p.mu ?? 0.8, p.k ?? 0, p.c ?? 0]); return this.n.probes++; }
  wheel(w: { body: number; at?: Vec; axis?: Vec; r: number; hw: number; mu?: number; grip?: number; crr?: number; k?: number; c?: number }) { this.rec(4, [w.body, ...(w.at ?? [0, 0, 0]), ...(w.axis ?? [0, 1, 0]), w.r, w.hw, w.mu ?? 0.8, w.grip ?? 0, w.crr ?? 0.015, w.k ?? 0, w.c ?? 0]); return this.n.wheels++; }
  solid(s: { body?: number; ball?: number; box?: Vec; rod?: [number, number]; at: Vec; turn?: Mat; mu?: number; bounce?: number; belt?: Vec; tag?: number }) { const f = s.ball !== undefined ? [0, s.ball, 0, 0] : s.box ? [1, ...s.box] : [2, s.rod![0], s.rod![1], 0]; this.rec(5, [s.body ?? -1, ...f, ...s.at, ...(s.turn ?? EYE), s.mu ?? 0.6, s.bounce ?? 0, ...(s.belt ?? [0, 0, 0]), s.tag ?? 0]); return this.n.solids++; }
  rotor(r: RotorSpec) { this.rec(6, [r.body, ...r.at, ...(r.axis ?? [0, 0, 1]), r.dir, r.d, r.table.j0, r.table.dj, r.table.ct.length, ...r.table.ct, ...r.table.cq, r.inertia, r.ke, r.ohm, r.i0, r.imax, r.lag ?? 0.02, r.hub ?? 0, r.pack, r.coll ?? 1]); return this.n.rotors++; }
  strip(s: StripSpec) { this.rec(7, [s.body, ...s.at, ...(s.fwd ?? [1, 0, 0]), ...(s.up ?? [0, 0, 1]), s.area, s.slope, s.zero ?? 0, s.top, s.cd0, s.k, s.ctrl ?? -1, s.gain ?? 0, s.wash ?? -1, s.washk ?? 1, s.group ?? 0, s.from ?? -1, s.eps ?? 0]); return this.n.strips++; }
  drag(body: number, at: Vec, cda: Vec) { this.rec(8, [body, ...at, ...cda]); }
  jet(body: number, at: Vec, dir: Vec) { this.rec(9, [body, ...at, ...dir]); return this.n.jets++; }
  hull(body: number, at: Vec, litres: number, size: number, cda: Vec) { this.rec(10, [body, ...at, litres / 1000, size, ...cda]); }
  field(x0: number, y0: number, dx: number, nx: number, ny: number, h: ArrayLike<number>) { this.rec(11, [x0, y0, dx, nx, ny, ...Array.from(h)]); }
  env(e: { rho?: number; wind?: Vec; gust?: number; water?: number; wave?: number; wavelen?: number; ground?: boolean; g?: number; iters?: number; mu?: number; shear?: boolean; /** How rough the ground upwind is, m. With this the wind has real swirls in it, `gust` is how much it wanders, m/s, and `jolt` is how big its sudden gusts are. */ rough?: number; jolt?: number } = {}) { this.rec(12, [e.rho ?? 1.225, ...(e.wind ?? [0, 0, 0]), e.gust ?? 0, e.water ?? NaN, e.wave ?? 0, e.wavelen ?? 4, e.ground === false ? 0 : 1, e.g ?? 9.80665, e.iters ?? 30, e.mu ?? 0.8, e.shear ? 1 : 0, e.rough ?? 0, e.jolt ?? 0]); }
  pack(p: { chem: "li" | "lfp" | "nimh"; cells: number; ah: number; ohm: number; soc?: number; extra?: number }) { this.rec(13, [p.chem === "li" ? 0 : p.chem === "lfp" ? 1 : 2, p.cells, p.ah, p.ohm, p.soc ?? 1, p.extra ?? 0]); return this.n.packs++; }
  set(body: number, q: number[]) { this.rec(14, [body, ...q]); }
  weld(a: number, b: number, pa: Vec, pb: Vec, on = false, stiff = true) { this.rec(15, [a, b, ...pa, ...pb, stiff ? 1 : 0, on ? 1 : 0]); return this.n.welds++; }
  /** Joints that drive each other: a belt, a pair of gears, a screw. Each joint's place times its ratio adds up to `at`. Stiffness N/m or N·m/rad, `slack` how far it moves before it bites, `max` the most it passes on, and then it slips, or jumps `tooth` at a time. */
  drive(d: { of: [body: number, ratio: number][]; at?: number; k?: number; c?: number; slack?: number; max?: number; tooth?: number }) { this.rec(17, [d.at ?? 0, d.k ?? 0, d.c ?? 0, d.slack ?? 0, d.max ?? 0, d.tooth ?? 0, 0, d.of.length, ...d.of.flat()]); return this.n.drives++; }
  /** A cord through these places, body -1 being the world. It pulls and never pushes, unless `both` makes it a spring. With a `pin`, its first place is a loop on a pin pointing `way`, and it slides off once it pulls far enough along it. */
  cord(c: { at: [body: number, at: Vec][]; len: number; k?: number; c?: number; both?: boolean; pin?: { way: Vec; mu: number } }) { this.rec(18, [c.len, c.k ?? 0, c.c ?? 0, c.both ? 1 : 0, c.pin ? 1 : 0, ...(c.pin?.way ?? [0, 0, 0]), c.pin?.mu ?? 0, c.at.length, ...c.at.flatMap(([b, p]) => [b, ...p])]); return this.n.cords++; }
  /** These two touch although they belong to one machine. */ meet(what: "probe" | "wheel", i: number, solid: number) { this.rec(19, [what === "probe" ? 0 : 1, i, solid]); }
  walker(base: number, legs: { foot: number; sole: Vec; flat: boolean; group: number }[], gait?: number[]) { this.rec(16, [base, legs.length, ...legs.flatMap((l) => [l.foot, ...l.sole, l.flat ? 1 : 0, l.group]), ...(gait ? [1, ...gait] : [0])]); return this.n.walkers++; }
}

/** A running world. Write to `motor`, `rotor` and the rest, step it, then read where everything is. */
export class World {
  private p: number; private seen!: Float64Array; readonly n: Tape["n"];
  constructor(readonly e: Engine, readonly tape: Tape) { this.n = { ...tape.n }; this.p = e.lend([tape.list], (p) => e.x.world_new(p, tape.list.length) as number); if (!this.p) throw new Error(e.why()); this.look(); }
  private get at() { const { motors, rotors, jets, welds } = this.n; const m = 0, r = motors, c = r + rotors * 4, j = c + 32, w = j + jets, e = w + welds; return { m, r, c, j, w, e, x: e + 4 }; }
  private put(i: number, v: number) { new Float64Array(this.e.x.memory.buffer, this.e.x.world_in(this.p), this.e.x.world_in_len(this.p))[i] = Number.isFinite(v) ? v : 0; }
  motor(i: number, v: number) { this.put(this.at.m + i, v); }
  throttle(i: number, v: number) { this.put(this.at.r + i * 4, v); }
  blade(i: number, coll: number, tilt: [number, number]) { const a = this.at.r + i * 4; this.put(a + 1, coll); this.put(a + 2, tilt[0]); this.put(a + 3, tilt[1]); }
  stick(i: number, v: number) { this.put(this.at.c + i, v); }
  jet(i: number, newtons: number) { this.put(this.at.j + i, newtons); }
  weld(i: number, on: boolean) { this.put(this.at.w + i, on ? 1 : 0); }
  wind(v: Vec, gust = 0) { v.forEach((x, k) => this.put(this.at.e + k, x)); this.put(this.at.e + 3, gust); }
  drain(pack: number, amps: number) { this.put(this.at.x + pack, amps); }
  step(dt: number, n = 1) { this.e.guard(() => this.e.x.world_step(this.p, dt, n)); this.look(); }
  look() { this.seen = this.e.guard(() => this.e.out(this.e.x.world_look(this.p))); }
  private get o() { const { bodies, motors, rotors, probes, wheels, strips, packs, welds } = this.n; const m = bodies * 13, r = m + motors * 3, p = r + rotors * 5, w = p + probes, s = w + wheels, k = s + strips * 2, l = k + packs * 3; return { m, r, p, w, s, k, l, t: l + welds }; }
  /** Every body: place 3, turn as a quaternion (w first) 4, speed 3, spin 3. */
  get poses() { return this.seen; }
  place(i: number): Vec { const a = i * 13; return [this.seen[a], this.seen[a + 1], this.seen[a + 2]]; }
  quat(i: number): [number, number, number, number] { const a = i * 13 + 3; return [this.seen[a], this.seen[a + 1], this.seen[a + 2], this.seen[a + 3]]; }
  turn(i: number): Mat { return matOf(this.quat(i)); }
  speed(i: number): Vec { const a = i * 13 + 7; return [this.seen[a], this.seen[a + 1], this.seen[a + 2]]; }
  spin(i: number): Vec { const a = i * 13 + 10; return [this.seen[a], this.seen[a + 1], this.seen[a + 2]]; }
  joint(i: number) { const a = this.o.m + i * 3; return { q: this.seen[a], v: this.seen[a + 1], push: this.seen[a + 2] }; }
  rotor(i: number) { const a = this.o.r + i * 5; return { omega: this.seen[a], thrust: this.seen[a + 1], torque: this.seen[a + 2], amps: this.seen[a + 3], wash: this.seen[a + 4] }; }
  probe(i: number) { return this.seen[this.o.p + i]; }
  wheel(i: number) { return this.seen[this.o.w + i]; }
  strip(i: number) { const a = this.o.s + i * 2; return { cl: this.seen[a], alpha: this.seen[a + 1] }; }
  pack(i: number) { const a = this.o.k + i * 3; return { volts: this.seen[a], amps: this.seen[a + 1], soc: this.seen[a + 2] }; }
  held(i: number) { return this.seen[this.o.l + i]; }
  /** What a belt or a pair of gears passes on now, and how many teeth it has jumped, or how far it has slid. */ drive(i: number) { const a = this.o.t + 8 + i * 2; return { force: this.seen[a], slips: this.seen[a + 1] }; }
  cord(i: number) { const a = this.o.t + 8 + this.n.drives * 2 + i * 3; return { pull: this.seen[a], long: this.seen[a + 1], on: this.seen[a + 2] > 0 }; }
  /** Cuts a cord, or lets go of it. */ cut(i: number) { this.e.x.world_set(this.p, WHAT.cord, i, 1, 0); }
  /** From now on, note down everything that pushes on every body. */ feel(on = true) { this.e.x.world_set(this.p, WHAT.feel, 0, 0, on ? 1 : 0); }
  /** Every push on every body in the last step, in the world's directions, N and N·m, and how each body speeded up. */
  felt(): Felt { const o = this.e.out(this.e.x.world_felt(this.p)), n = o[0], v = (i: number): Vec => [o[i], o[i + 1], o[i + 2]]; let i = 1; const on = Array.from({ length: n }, () => { const r = { body: o[i], kind: KINDS[o[i + 1]], id: o[i + 2], at: v(i + 3), force: v(i + 6), twist: v(i + 9) }; i += 12; return r; }); return { on, rush: Array.from({ length: this.n.bodies }, () => { const r = { a: v(i), w: v(i + 3), dw: v(i + 6) }; i += 9; return r; }) }; }
  get t() { return this.seen[this.o.t]; }
  get com(): Vec { const a = this.o.t + 1; return [this.seen[a], this.seen[a + 1], this.seen[a + 2]]; }
  /** The air round the first body, m/s, when the wind is a real one. Otherwise only how much it's gusting. */ get air(): Vec { const a = this.o.t + 4; return [this.seen[a], this.seen[a + 1], this.seen[a + 2]]; }
  /** How many places something is touching something else. */ get touching() { return this.seen[this.o.t + 7]; }
  push(body: number, at: Vec, force: Vec) { this.e.x.world_push(this.p, body, ...at, ...force); }
  /** The air at any place, m/s. */ airAt(x: Vec): Vec { const a = this.e.out(this.e.x.world_air(this.p, ...x)); return [a[0], a[1], a[2]]; }
  rays(from: Vec, dirs: Vec[], max: number, skip = -1) { const l = dirs.flatMap((d) => [...from, ...d]), o = this.e.lend([l], (p) => this.e.out(this.e.x.world_rays(this.p, p, dirs.length, max, skip))); return dirs.map((_, i) => ({ d: o[i * 2], hit: o[i * 2 + 1] })); }
  /** What a sensor gets back along each ray, from what each surface is made of: see `senses.rs`. `skins` is eight numbers for the ground, then for every solid. */
  sense(kind: "laser" | "sonar" | "radar", from: Vec, dirs: Vec[], skins: number[], c: number[], skip = -1): Back[] { const l = dirs.flatMap((d) => [...from, ...d]), o = this.e.lend([l, skins, c], (p, q, r) => this.e.out(this.e.x.world_sense(this.p, SENSE[kind], p, dirs.length, q, skins.length / 8, r, c.length, skip))); return Array.from({ length: o.length / 5 }, (_, i) => ({ d: o[i * 5], hit: o[i * 5 + 1], strong: o[i * 5 + 2], lost: (o[i * 5 + 3] & 1) > 0, unsure: (o[i * 5 + 3] & 2) > 0, past: o[i * 5 + 4] })); }
  /** The temperature a heat camera shows along each ray, K. */
  warmth(from: Vec, dirs: Vec[], skins: number[], c: number[], skip = -1): number[] { const l = dirs.flatMap((d) => [...from, ...d]); return this.e.lend([l, skins, c], (p, q, r) => [...this.e.out(this.e.x.world_sense(this.p, 3, p, dirs.length, q, skins.length / 8, r, c.length, skip))]); }
  /** How many times each body has been picked up and put somewhere, which is a script's doing and not a push. */ readonly puts: Record<number, number> = {};
  put_(body: number, q: number[], stop = true) { this.puts[body] = (this.puts[body] ?? 0) + 1; this.e.lend([q], (p) => this.e.x.world_put(this.p, body, p, q.length, stop ? 1 : 0)); }
  launch(body: number, v: number[]) { this.e.lend([v], (p) => this.e.x.world_speed(this.p, body, p, v.length)); }
  set(what: keyof typeof WHAT, i: number, field: number, x: number) { this.e.guard(() => this.e.x.world_set(this.p, WHAT[what], i, field, x)); }
  seed(n: number) { this.e.x.world_seed(this.p, n); }
  walk(i: number, w: { ahead?: number; left?: number; turn?: number; up?: number; roll?: number; pitch?: number; on?: boolean }) { this.e.x.walk_want(this.p, i, w.ahead ?? 0, w.left ?? 0, w.turn ?? 0, w.up ?? 0, w.roll ?? 0, w.pitch ?? 0, w.on === false ? 0 : 1); }
  gait(i: number) { const o = this.e.out(this.e.x.walk_look(this.p, i)); return { fell: o[0] > 0, moving: o[1] > 0, steps: o[2], through: o[3], swing: o[4], yaw: o[5], tip: [o[6], o[7], o[8]] as Vec, next: [o[9], o[10], o[11]] as Vec, speed: [o[12], o[13], o[14]] as Vec, gait: [...o.subarray(15)] }; }
  standUp(i: number) { this.e.guard(() => this.e.x.walk_up(this.p, i)); this.look(); }
  free() { if (this.p) this.e.x.world_free(this.p); this.p = 0; }
}
/** `joint`: what it hangs from pushing on it. `child`: something that hangs from it pushing back. */
const KINDS = ["joint", "child", "touch", "weld", "cord", "air"] as const;
/** What a sensor got back. `d` is how far off it reads, metres, and infinite for nothing. `lost` means something was there and too little came back. `unsure` means nobody prints how that surface behaves. `hit` is the solid, -1 for the ground and -2 for nothing. */
export type Back = { d: number; hit: number; strong: number; lost: boolean; unsure: boolean; /** The first solid it missed, or -2. */ past: number };
const SENSE = { laser: 0, sonar: 1, radar: 2 } as const;
export type Felt = { on: { body: number; kind: (typeof KINDS)[number]; /** Which joint, touch, weld or cord. */ id: number; at: Vec; force: Vec; twist: Vec }[]; /** How its balance point speeds up, m/s², how it spins and how that changes. */ rush: { a: Vec; w: Vec; dw: Vec }[] };
const WHAT = { solid: 1, motor: 2, probe: 3, wheel: 4, world: 5, body: 6, control: 7, rotor: 8, pack: 9, feel: 10, drive: 11, cord: 12 } as const;
/** Teaches a legged machine its own gait by trial and error. */
export class School {
  private p: number;
  constructor(private e: Engine, tape: Tape, fast: number, size = 12, seed = 1) { this.p = e.lend([tape.list], (p) => e.x.school_new(p, tape.list.length, fast, size, seed) as number); if (!this.p) throw new Error(e.why()); }
  round() { const o = this.e.guard(() => this.e.out(this.e.x.school_round(this.p))); return { cost: o[0], fell: o[1] > 0, ahead: o[2], back: o[3], side: o[4], turn: o[5], wobble: o[6], effort: o[7], gait: [...o.subarray(8)] }; }
  free() { if (this.p) this.e.x.school_free(this.p); this.p = 0; }
}

// ---- small vector maths ----
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: Vec) => Math.hypot(a[0], a[1], a[2]), cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => { const n = len(a); return n > 1e-12 ? mul(a, 1 / n) : [0, 0, 0]; };
export const turned = (m: Mat, v: Vec): Vec => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const unturned = (m: Mat, v: Vec): Vec => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const times = (a: Mat, b: Mat): Mat => { const o = [] as number[]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o as Mat; };
export const flip = (m: Mat): Mat => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
export const matOf = ([w, x, y, z]: number[]): Mat => [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
/** Turned about x, then y, then z, in degrees. */
export const euler = ([a, b, c]: Vec): Mat => { const r = Math.PI / 180, [ca, sa, cb, sb, cc, sc] = [Math.cos(a * r), Math.sin(a * r), Math.cos(b * r), Math.sin(b * r), Math.cos(c * r), Math.sin(c * r)]; return [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa, sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa, -sb, cb * sa, cb * ca]; };
export const yawOf = (m: Mat) => Math.atan2(m[3], m[0]), rollOf = (m: Mat) => Math.atan2(m[7], m[8]), pitchOf = (m: Mat) => Math.asin(Math.max(-1, Math.min(1, -m[6])));
export const wrapAngle = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---- the container chop shop: reaches, transfers and their times (engine/src/reach.rs) ----
/** One layout's reach problem, as src/bench/shop/job.ts builds it. Metres, seconds, degrees. */
export type ReachJob = {
  gantry: { railX0: number; railX1: number; railV: number; railA: number; liftZ0: number; liftZ1: number; liftV: number; liftA: number; yawMax: number; yawV: number; yawA: number };
  arm: { reach: number; minReach: number; upper: number; lower: number };
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  clearance: number; toolInset: number;
  times: { pick: number; stow: number; deploy: number; place: number; tool: number };
  reference: { dx: number; dz: number; yaw: number };
  /** Longest straight step between checks, m. Half of it is swept off every clearance. */
  step: number; cycleMax: number;
  bays: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; side: 1 | -1; tier: 0 | 1; merged: boolean }[];
  obstacles: { name: string; lo: Vec; hi: Vec }[];
  points: { bay: number; x: number; y: number; z: number; role: "pick" | "place" | "tool" | "handoff" | "corner" }[];
  loads: { name: string; w: number; d: number; h: number; kg: number }[];
  transfers: { from: number; to: number; load: number; toolChange?: boolean }[];
};
export type ReachPoint = { index: number; dist: number; margin: number; reachable: boolean; by: "ok" | "reach" | "Z top" | "Z bottom" | "inner" | "opening"; info: number };
export type ReachTransfer = { index: number; time: number; tx: number; tz: number; tr: number; handling: number; tool: number; clear: number; blocked: boolean; verified: boolean; part: "load" | "upper" | "forearm" | "path"; obstacle: number; at: number };
export type ReachAnswer = {
  /** Worst first. */
  points: ReachPoint[]; transfers: ReachTransfer[]; /** Transfer indices, tightest first, up to 20. */ tightest: number[];
  counts: { points: number; unreachable: number; transfers: number; blocked: number; over: number };
  reference: { time: number; toolTime: number; tx: number; tz: number; tr: number; handling: number; travel: number };
};
const ROLE_CODE = { pick: 0, place: 1, tool: 2, handoff: 3, corner: 4 } as const;
/** Lays a ReachJob out as the flat list of numbers engine/src/reach.rs reads. */
export function reachTape(j: ReachJob): number[] {
  const g = j.gantry, a = j.arm, b = j.box, t = j.times, r = j.reference;
  const t0 = [g.railX0, g.railX1, g.railV, g.railA, g.liftZ0, g.liftZ1, g.liftV, g.liftA, g.yawMax, g.yawV, g.yawA, a.reach, a.minReach, a.upper, a.lower,
    b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, j.clearance, j.toolInset, t.pick, t.stow, t.deploy, t.place, t.tool, r.dx, r.dz, r.yaw,
    j.bays.length, j.obstacles.length, j.points.length, j.loads.length, j.transfers.length, j.step, j.cycleMax];
  for (const v of t0) if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("The shop job has a value that isn't a number.");
  const out = [...t0];
  for (const y of j.bays) out.push(y.x0, y.x1, y.y0, y.y1, y.z0, y.z1, y.side, y.tier, y.merged ? 1 : 0);
  for (const o of j.obstacles) out.push(o.lo[0], o.lo[1], o.lo[2], o.hi[0], o.hi[1], o.hi[2]);
  for (const p of j.points) out.push(p.bay, p.x, p.y, p.z, ROLE_CODE[p.role]);
  for (const l of j.loads) out.push(l.w, l.d, l.h, l.kg);
  for (const m of j.transfers) out.push(m.from, m.to, m.load, m.toolChange ? 1 : 0);
  return out;
}
