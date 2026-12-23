// The seat, panel and controls you see from inside in X-Plane. Built life-size round the pilot's eye, from nothing but this file: the dials are drawn here, and their needles read X-Plane's own numbers.
import glyphs from "../../font.json";
import { png } from "../shoot";

type V3 = [number, number, number];
type P2 = [number, number];
/** One hand of a dial. `at` pairs what X-Plane reads with degrees clockwise from the top, and it stops at both ends unless it goes round and round. */
type Hand = { by: string; at: [number, number][]; round?: boolean };
export type Kit = {
  /** Knots: where it stalls, the top of ordinary flying, and never faster than this. */ stall: number; busy: number; never: number;
  /** One entry an engine. */ engines: number; jet: boolean;
  /** Fastest an engine turns, rpm, and the most it gives: watts, or newtons for a jet. */ rpm: number; most: number;
  /** What it runs on, and X-Plane's number for it when full. */ store: { name: string; by: string; full: number };
  /** Has wheels with brakes, and has a lever that swaps lifting for going forwards. */ brakes: boolean; lever: boolean; /** Has a collective, which sets how hard a helicopter's rotor lifts. */ collective: boolean;
};
export type Cockpit = { obj: string; png: Uint8Array; lit: Uint8Array };

// ---- the picture: sixteen squares, twelve for dials and words, four for plain colours ----
const CELL = 512, SIDE = 4, W = CELL * SIDE, SUB = 4;
const PAINT = { panel: "#4a4f57", shade: "#26282c", tub: "#5a5f67", metal: "#a9adb3", grip: "#111214", white: "#f4f4f0", orange: "#ff7a1a", red: "#e03a2e", blue: "#58b7ff", green: "#59d185", yellow: "#ffd23f", violet: "#c79bff", sky: "#3f8fd6", ground: "#7a5230" } as const;
type Paint = keyof typeof PAINT;
const NAMES = Object.keys(PAINT) as Paint[], HANDS: Paint[] = ["white", "orange", "blue", "green", "yellow", "violet", "red", "metal"];
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const rad = (d: number) => (d * Math.PI) / 180, on = (deg: number, r: number): P2 => [r * Math.sin(rad(deg)), r * Math.cos(rad(deg))];

/** Draws in a square that goes from -1 to 1 both ways, y up. */
class Face {
  constructor(private px: Uint8Array, private cell: number) {}
  /** Loops filled where they don't overlap, so a letter keeps its hole. */
  fill(loops: P2[][], c: string) {
    const [R, G, B] = rgb(c), x0 = (this.cell % SIDE) * CELL, y0 = Math.floor(this.cell / SIDE) * CELL, to = (p: P2): P2 => [((p[0] + 1) / 2) * CELL, ((1 - p[1]) / 2) * CELL], ps = loops.map((l) => l.map(to)), ys = ps.flat().map((p) => p[1]), top = Math.max(0, Math.floor(Math.min(...ys))), end = Math.min(CELL - 1, Math.ceil(Math.max(...ys)));
    for (let y = top; y <= end; y++) { const cover = new Float32Array(CELL + 1); for (let s = 0; s < SUB; s++) { const v = y + (s + 0.5) / SUB, cut: number[] = []; for (const l of ps) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > v !== l[j][1] > v) cut.push(l[i][0] + ((v - l[i][1]) / (l[j][1] - l[i][1])) * (l[j][0] - l[i][0])); cut.sort((p, q) => p - q);
      for (let k = 0; k + 1 < cut.length; k += 2) { const a = Math.max(0, cut[k]), b = Math.min(CELL, cut[k + 1]); for (let x = Math.floor(a); x < b; x++) cover[x] += (Math.min(b, x + 1) - Math.max(a, x)) / SUB; } }
      for (let x = 0; x < CELL; x++) { const k = Math.min(1, cover[x]); if (k <= 0) continue; const i = ((y0 + y) * W + x0 + x) * 4; this.px[i] += (R - this.px[i]) * k; this.px[i + 1] += (G - this.px[i + 1]) * k; this.px[i + 2] += (B - this.px[i + 2]) * k; } }
  }
  disc(r: number, c: string) { this.fill([Array.from({ length: 96 }, (_, i) => on(i * 3.75, r))], c); }
  tick(deg: number, from: number, to: number, wide: number, c: string = PAINT.white) { const [x, y] = on(deg + 90, wide / 2), a = on(deg, from), b = on(deg, to); this.fill([[[a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y], [a[0] + x, a[1] + y]]], c); }
  arc(from: number, to: number, r: number, wide: number, c: string) { if (to <= from) return; const n = Math.max(2, Math.ceil((to - from) / 4)), side = (q: number) => Array.from({ length: n + 1 }, (_, i) => on(from + ((to - from) * i) / n, q)); this.fill([[...side(r), ...side(r - wide).reverse()]], c); }
  /** Words centred on a spot, `h` tall in capitals, shrunk to fit `most`. Turned clockwise by `turn`. */
  say(words: string, x: number, y: number, h: number, c: string = PAINT.white, turn = 0, most = 9) {
    const G = glyphs.glyphs as Record<string, { ha: number; o: string }>, cs = [...words].filter((k) => G[k]), wide = cs.reduce((s, k) => s + G[k].ha, 0), k = Math.min(h / 700, most / Math.max(1, wide)), [ct, st] = [Math.cos(rad(turn)), Math.sin(rad(turn))]; let pen = -wide / 2; const loops: P2[][] = [];
    for (const ch of cs) { const t = G[ch].o.split(" "), put = (q: P2) => { const u = (pen + q[0]) * k, v = (q[1] - 350) * k; loops[loops.length - 1].push([x + u * ct + v * st, y - u * st + v * ct]); }; let was: P2 = [0, 0];
      for (let i = 0; i < t.length; ) { const w = t[i++]; if (w === "m") { was = [+t[i++], +t[i++]]; loops.push([]); put(was); } else if (w === "l") { was = [+t[i++], +t[i++]]; put(was); } else if (w === "q") { const e: P2 = [+t[i++], +t[i++]], q: P2 = [+t[i++], +t[i++]]; for (let s = 1; s <= 4; s++) { const f = s / 4, g = 1 - f; put([g * g * was[0] + 2 * f * g * q[0] + f * f * e[0], g * g * was[1] + 2 * f * g * q[1] + f * f * e[1]]); } was = e; } }
      pen += G[ch].ha; }
    this.fill(loops.filter((l) => l.length > 2), c);
  }
}
/** A round number at or above this one that splits into a few even steps. */
export function scale(most: number): { top: number; step: number } { const v = Math.max(most, 1e-3), p = 10 ** Math.floor(Math.log10(v)); for (const [t, s] of [[1, 0.2], [1.5, 0.25], [2, 0.5], [3, 0.5], [4, 1], [5, 1], [6, 1], [8, 2], [10, 2]]) if (t * p >= v * 0.999) return { top: t * p, step: s * p }; return { top: 10 * p, step: 2 * p }; }
const neat = (v: number) => String(Math.round(v * 1000) / 1000), SWEEP: P2 = [-140, 140];
const turnOf = (v: number, lo: number, hi: number) => SWEEP[0] + ((v - lo) / (hi - lo)) * (SWEEP[1] - SWEEP[0]);
const stops = (by: string, lo: number, hi: number): Hand => ({ by, at: [[lo - (hi - lo) * 1e3, SWEEP[0]], [lo, SWEEP[0]], [hi, SWEEP[1]], [hi + (hi - lo) * 1e3, SWEEP[1]]] });

// ---- the solid bits ----
type Run = { from: number; n: number; before: string[]; after: string[] };
class Solid {
  spots: string[] = []; idx: number[] = []; runs: Run[] = [];
  /** Corners go anticlockwise as you look at the side you see. X-Plane wants them the other way round. */
  poly(ps: V3[], uv: P2[], ns?: V3[]) { const [a, b, c] = ps, u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, flat = n.map((x) => x / l) as V3, base = this.spots.length; ps.forEach((p, i) => this.spots.push(`VT ${[...p, ...(ns?.[i] ?? flat), ...uv[i]].map(num).join(" ")}`)); for (let i = 1; i + 1 < ps.length; i++) this.idx.push(base, base + i + 1, base + i); }
  /** Everything `make` adds, wrapped in what moves it or lets a mouse grab it. */
  run(make: () => void, before: string[] = [], after: string[] = []) { const from = this.idx.length; make(); if (this.idx.length > from) this.runs.push({ from, n: this.idx.length - from, before, after }); }
  box(lo: V3, hi: V3, c: Paint) { const uv = plain(c), q = (...p: V3[]) => this.poly(p, p.map(() => uv)), [a, b, d] = lo, [x, y, z] = hi; q([a, b, z], [x, b, z], [x, y, z], [a, y, z]); q([x, b, d], [a, b, d], [a, y, d], [x, y, d]); q([a, b, d], [a, b, z], [a, y, z], [a, y, d]); q([x, b, z], [x, b, d], [x, y, d], [x, y, z]); q([a, y, z], [x, y, z], [x, y, d], [a, y, d]); q([a, b, d], [x, b, d], [x, b, z], [a, b, z]); }
  /** A round bar from one end to the other. */
  bar(a: V3, b: V3, r: number, c: Paint, sides = 14) { const d = b.map((x, i) => x - a[i]) as V3, l = Math.hypot(...d), w = d.map((x) => x / l) as V3, s: V3 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cross = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], u0 = cross(s, w), ul = Math.hypot(...u0), u = u0.map((x) => x / ul) as V3, v = cross(w, u), uv = plain(c), out = (i: number): V3 => { const t = (i / sides) * 2 * Math.PI; return [0, 1, 2].map((k) => Math.cos(t) * u[k] + Math.sin(t) * v[k]) as V3; }, at = (o: V3, n: V3): V3 => [0, 1, 2].map((k) => o[k] + n[k] * r) as V3;
    for (let i = 0; i < sides; i++) { const p = out(i), q = out(i + 1); this.poly([at(a, p), at(a, q), at(b, q), at(b, p)], [uv, uv, uv, uv], [p, q, q, p]); } this.poly(Array.from({ length: sides }, (_, i) => at(b, out(i))), Array(sides).fill(uv)); this.poly(Array.from({ length: sides }, (_, i) => at(a, out(sides - i))), Array(sides).fill(uv)); }
  /** A ring standing out of the panel round a dial. */
  ring([x, y, z]: V3, r: number, wide: number, high: number, c: Paint) { const uv = plain(c), N = 40, p = (i: number, q: number, h: number): V3 => { const [u, v] = on((i / N) * 360, q); return [x + u, y + v, z + h]; }; for (let i = 0; i < N; i++) { const s = (...ps: V3[]) => this.poly(ps, ps.map(() => uv)); s(p(i, r, high), p(i + 1, r, high), p(i + 1, r + wide, high), p(i, r + wide, high)); s(p(i, r + wide, high), p(i + 1, r + wide, high), p(i + 1, r + wide, 0), p(i, r + wide, 0)); s(p(i, r, 0), p(i + 1, r, 0), p(i + 1, r, high), p(i, r, high)); } }
}
const num = (v: number) => (Math.round(v * 1e5) / 1e5 || 0).toString();
/** Middle of a plain colour, and a spot in one of the drawn squares. */
const plain = (c: Paint): P2 => { const i = NAMES.indexOf(c); return [(3 + ((i % 4) + 0.5) / 4) / SIDE, 1 - (3 + (Math.floor(i / 4) + 0.5) / 4) / SIDE]; };
const spot = (cell: number, x: number, y: number): P2 => [((cell % SIDE) + (x + 1) / 2) / SIDE, 1 - (Math.floor(cell / SIDE) + (1 - y) / 2) / SIDE];
const keys = (axis: V3, h: Hand) => [`ANIM_rotate_begin ${axis.join(" ")} ${h.by}`, ...h.at.map(([v, d]) => `ANIM_rotate_key ${num(v)} ${num(d)}`), "ANIM_rotate_end"];
const move = ([x, y, z]: V3) => `ANIM_trans ${[x, y, z, x, y, z].map(num).join(" ")} 0 0 none`, back = (p: V3) => move(p.map((v) => -v) as V3);

const COLS = [-0.24, -0.12, 0, 0.12, 0.24], ROWS = [-0.185, -0.305], R = 0.05, Z = -0.72, LOW = -0.45, WIDE = 0.33;
/** Measured in metres from the pilot's eye: x right, y up, z behind. Whoever attaches it puts it where the eye is. */
export function cockpit(k: Kit, texture: string, glow: string): Cockpit {
  const px = new Uint8Array(W * W * 4); for (let i = 0; i < px.length; i += 4) px.set([18, 19, 21, 255], i); const g = new Solid(), fast = scale(k.never * 1.1), spin = scale((k.jet ? 100 : k.rpm / 1000) * 1.02), give = scale(k.most * 1.02), kilo = give.top >= 2000;
  // ---- the faces ----
  const dial = (cell: number, lo: number, hi: number, step: number, name: string, unit: string, show: (v: number) => string = neat, arcs: [number, number, string][] = []) => { const f = new Face(px, cell); f.disc(0.985, "#0c0d0e"); for (const [a, b, c] of arcs) f.arc(turnOf(Math.max(lo, a), lo, hi), turnOf(Math.min(hi, b), lo, hi), 0.95, 0.07, c); const n = Math.round((hi - lo) / step); for (let i = 0; i <= n * 5; i++) { const v = lo + (step * i) / 5, d = turnOf(v, lo, hi), big = i % 5 === 0; f.tick(d, big ? 0.76 : 0.85, 0.95, big ? 0.03 : 0.015); if (big) { const [x, y] = on(d, 0.6); f.say(show(v), x, y, 0.15, PAINT.white, 0, 0.36); } } f.say(name, 0, 0.27, 0.095, PAINT.white, 0, 0.72); f.say(unit, 0, -0.42, 0.085, "#b9bcc0", 0, 0.6); return f; };
  const full = k.store.full, air = dial(0, 0, fast.top, fast.step, "AIRSPEED", "KNOTS", neat, [[k.stall, k.busy, "#3fae5a"], [k.busy, k.never, "#e8c02e"]]); air.tick(turnOf(k.never, 0, fast.top), 0.74, 0.97, 0.04, PAINT.red);
  const high = new Face(px, 1); high.disc(0.985, "#0c0d0e"); for (let i = 0; i < 50; i++) { high.tick(i * 7.2, i % 5 ? 0.85 : 0.76, 0.95, i % 5 ? 0.015 : 0.03); if (i % 5 === 0) { const [x, y] = on(i * 7.2, 0.6); high.say(String(i / 5), x, y, 0.19); } } high.say("ALTITUDE", 0, 0.27, 0.095); high.say("100 FEET", 0, -0.34, 0.08, "#b9bcc0");
  const veer = new Face(px, 2); veer.disc(0.985, "#0c0d0e"); for (const d of [-90, 90, -110, 110]) veer.tick(d, 0.76, 0.95, 0.045); veer.say("L", -0.72, -0.44, 0.13); veer.say("R", 0.72, -0.44, 0.13); veer.say("TURN", 0, 0.55, 0.095); veer.fill([[[-0.42, -0.46], [0.42, -0.46], [0.42, -0.68], [-0.42, -0.68]]], "#d9dbd6"); for (const x of [-0.13, 0.13]) veer.fill([[[x - 0.012, -0.44], [x + 0.012, -0.44], [x + 0.012, -0.7], [x - 0.012, -0.7]]], "#0c0d0e");
  const card = new Face(px, 3); card.disc(0.985, "#0c0d0e"); for (let d = 0; d < 360; d += 5) card.tick(d, d % 10 ? 0.86 : 0.78, 0.94, d % 10 ? 0.014 : 0.022); for (let d = 0; d < 360; d += 30) { const [x, y] = on(d, 0.62); card.say(({ 0: "N", 90: "E", 180: "S", 270: "W" } as Record<number, string>)[d] ?? String(d / 10), x, y, d % 90 ? 0.14 : 0.19, d % 90 ? PAINT.white : PAINT.orange, d); }
  const rise = dial(4, -2, 2, 1, "CLIMB", "1000 FT/MIN", (v) => neat(Math.abs(v))); rise.say("UP", 0.3, 0.05, 0.08, "#b9bcc0"); rise.say("DOWN", -0.3, 0.05, 0.08, "#b9bcc0");
  dial(5, 0, 100, 20, k.store.name, "PERCENT", neat, [[0, 20, PAINT.red]]); dial(6, -4, 8, 2, "G LOAD", "G"); dial(7, 0, spin.top, spin.step, k.jet ? "FAN SPEED" : "MOTOR SPEED", k.jet ? "PERCENT" : "1000 RPM", neat, [[0, k.jet ? 100 : k.rpm / 1000, "#3fae5a"]]); dial(8, 0, give.top, give.step, k.jet ? "THRUST" : "POWER", k.jet ? (kilo ? "KILONEWTONS" : "NEWTONS") : kilo ? "KILOWATTS" : "WATTS", (v) => neat(kilo ? v / 1000 : v), [[0, k.most, "#3fae5a"]]);
  // The gyro ball, unrolled: sky above, ground below, a line each ten degrees.
  const ball = new Face(px, 9); ball.fill([[[-1, 0], [1, 0], [1, 1], [-1, 1]]], PAINT.sky); ball.fill([[[-1, 0], [1, 0], [1, -1], [-1, -1]]], PAINT.ground); ball.fill([[[-1, -0.008], [1, -0.008], [1, 0.008], [-1, 0.008]]], PAINT.white); for (let d = -60; d <= 60; d += 5) if (d) { const y = d / 90, w = d % 10 ? 0.05 : 0.11; ball.fill([[[-w, y - 0.004], [w, y - 0.004], [w, y + 0.004], [-w, y + 0.004]]], PAINT.white); if (d % 10 === 0) for (const s of [-1, 1]) ball.say(String(Math.abs(d)), s * 0.17, y, 0.045); }
  const tags = new Face(px, 10), WORDS = ["BATTERY", "BRAKES", "THROTTLE", "LIFT", "FORWARD", "OPEN", "CLOSED", "ON", "OFF", "COLLECTIVE", "UP", "DOWN"], ROW = 2 / WORDS.length; tags.fill([[[-1, -1], [1, -1], [1, 1], [-1, 1]]], PAINT.panel); WORDS.forEach((w, i) => tags.say(w, 0, 1 - (i + 0.5) * ROW, ROW * 0.65, PAINT.white, 0, 1.8));
  NAMES.forEach((c, i) => { const x = (i % 4) / 2 - 1, y = 1 - Math.floor(i / 4) / 2; new Face(px, 15).fill([[[x, y], [x + 0.5, y], [x + 0.5, y - 0.5], [x, y - 0.5]]], PAINT[c]); });
  // ---- the panel, with a round hole for the gyro ball ----
  const [bx, by] = [COLS[2], ROWS[0]], hole = 0.044, cut = 0.058, sheet = (x0: number, y0: number, x1: number, y1: number) => g.poly([[x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z]], Array(4).fill(plain("panel")));
  const word = (w: string, x: number, y: number, h: number, z = Z + 0.0015) => { const i = WORDS.indexOf(w), v = 1 - (i + 0.5) * ROW, half = (h * WORDS.length) / 2; if (i < 0) throw new Error(`No label for ${w}`); g.poly([[x - half, y - h / 2, z], [x + half, y - h / 2, z], [x + half, y + h / 2, z], [x - half, y + h / 2, z]], [spot(10, -1, v - ROW / 2), spot(10, 1, v - ROW / 2), spot(10, 1, v + ROW / 2), spot(10, -1, v + ROW / 2)]); };
  g.run(() => {
    sheet(-WIDE, LOW, WIDE, by - cut); sheet(-WIDE, by + cut, WIDE, -0.1); sheet(-WIDE, by - cut, bx - cut, by + cut); sheet(bx + cut, by - cut, WIDE, by + cut);
    const N = 48, sq = (d: number): P2 => { const [s, c] = on(d, 1), m = Math.max(Math.abs(s), Math.abs(c)); return [(s / m) * cut, (c / m) * cut]; }; for (let i = 0; i < N; i++) { const [a, b] = [(i * 360) / N, ((i + 1) * 360) / N], [p, q, r, s] = [on(a, hole), on(b, hole), sq(b), sq(a)]; g.poly([p, q, r, s].map(([x, y]) => [bx + x, by + y, Z] as V3), Array(4).fill(plain("panel"))); }
    g.box([-WIDE - 0.02, -0.1, Z - 0.16], [WIDE + 0.02, -0.075, Z + 0.07], "shade");
    // The tub: sides, floor, and a hoop to look past.
    for (const s of [-1, 1]) g.box([s > 0 ? WIDE : -WIDE - 0.03, -1.05, Z - 0.12], [s > 0 ? WIDE + 0.03 : -WIDE, -0.3, 0.45], "tub"); g.box([-WIDE, -1.08, Z - 0.45], [WIDE, -1.05, 0.45], "shade"); g.box([-WIDE, -1.05, Z - 0.48], [WIDE, -0.1, Z - 0.45], "shade"); g.box([-0.24, -0.86, -0.2], [0.24, -0.72, 0.3], "grip"); g.box([-0.24, -0.75, 0.24], [0.24, 0.05, 0.34], "grip");
    const hoop = Array.from({ length: 19 }, (_, i): V3 => { const t = Math.PI * (i / 18); return [Math.cos(t) * (WIDE + 0.015), -0.3 + Math.sin(t) * 0.62, Z + 0.12]; }); hoop.slice(1).forEach((p, i) => g.bar(hoop[i], p, 0.008, "shade", 8));
    COLS.forEach((x, c) => ROWS.forEach((y, r) => g.ring([x, y, Z], c === 2 && r === 0 ? hole : R, 0.004, 0.006, "shade")));
  });
  const face = (cell: number, x: number, y: number, z = Z + 0.001) => { const N = 40, rim = Array.from({ length: N }, (_, i) => on(-(i * 360) / N, 1)); g.poly(rim.map(([u, v]) => [x + u * R, y + v * R, z] as V3), rim.map(([u, v]) => spot(cell, u * 0.985, v * 0.985)), rim.map(() => [0, 0, 1] as V3)); };
  const hand = (x: number, y: number, h: Hand, c: Paint, long = 0.86, wide = 0.05, z = 0.003) => { const at: V3 = [x, y, Z + z], uv = plain(c); g.run(() => g.poly([[-wide * R, -0.18 * R, 0], [wide * R, -0.18 * R, 0], [wide * 0.8 * R, long * 0.86 * R, 0], [0, long * R, 0], [-wide * 0.8 * R, long * 0.86 * R, 0]], Array(5).fill(uv)), ["ANIM_begin", move(at), ...(h.round ? [`ANIM_rotate 0 0 -1 ${num(h.at[0][1])} ${num(h.at[1][1])} ${num(h.at[0][0])} ${num(h.at[1][0])} ${h.by}`] : keys([0, 0, -1], h))], ["ANIM_end"]); };
  const cap = (x: number, y: number) => g.run(() => g.bar([x, y, Z + 0.002], [x, y, Z + 0.006], 0.09 * R, "shade", 16)), each = Array.from({ length: Math.min(8, k.engines) }, (_, i) => i), I = "sim/cockpit2/gauges/indicators/";
  const simple = (cell: number, c: number, r: number, hands: Hand[]) => { g.run(() => face(cell, COLS[c], ROWS[r])); hands.forEach((h, i) => hand(COLS[c], ROWS[r], h, HANDS[i % HANDS.length], 0.86, hands.length > 2 ? 0.032 : 0.05, 0.003 + i * 0.0003)); cap(COLS[c], ROWS[r]); };
  simple(5, 0, 0, [stops(k.store.by, 0, full)]); simple(6, 0, 1, [stops("sim/flightmodel2/misc/gforce_normal", -4, 8)]); simple(0, 1, 0, [stops(`${I}airspeed_kts_pilot`, 0, fast.top)]); simple(4, 3, 1, [stops(`${I}vvi_fpm_pilot`, -2000, 2000)]);
  simple(7, 4, 0, each.map((i) => stops(k.jet ? `sim/cockpit2/engine/indicators/N1_percent[${i}]` : `sim/cockpit2/engine/indicators/prop_speed_rpm[${i}]`, 0, spin.top * (k.jet ? 1 : 1000)))); simple(8, 4, 1, each.map((i) => stops(`sim/cockpit2/engine/indicators/${k.jet ? "thrust_n" : "power_watts"}[${i}]`, 0, give.top)));
  g.run(() => face(1, COLS[3], ROWS[0])); hand(COLS[3], ROWS[0], { by: `${I}altitude_ft_pilot`, at: [[0, 0], [100000, 3600]], round: true }, "orange", 0.5, 0.075); hand(COLS[3], ROWS[0], { by: `${I}altitude_ft_pilot`, at: [[0, 0], [100000, 36000]], round: true }, "white", 0.88, 0.045, 0.0035); cap(COLS[3], ROWS[0]);
  // The compass card turns under a fixed mark.
  { const at: V3 = [COLS[2], ROWS[1], Z + 0.001], [x, y, z] = at; g.run(() => face(3, 0, 0, 0), ["ANIM_begin", move(at), `ANIM_rotate 0 0 1 0 360 0 360 ${I}heading_AHARS_deg_mag_pilot`], ["ANIM_end"]); g.run(() => g.poly([[x, y + R * 0.72, z + 0.002], [x + 0.004, y + R * 1.0, z + 0.002], [x - 0.004, y + R * 1.0, z + 0.002]], Array(3).fill(plain("orange")))); g.run(() => { const uv = plain("orange"), q = (a: number, b: number, c: number, d: number) => g.poly([[x + a * R, y + b * R, z + 0.002], [x + c * R, y + b * R, z + 0.002], [x + c * R, y + d * R, z + 0.002], [x + a * R, y + d * R, z + 0.002]], Array(4).fill(uv)); q(-0.025, -0.3, 0.025, 0.34); q(-0.26, 0.02, 0.26, 0.09); q(-0.12, -0.28, 0.12, -0.22); }); }
  // Turn: a little aircraft that leans with the turn, over a ball that slides.
  { const at: V3 = [COLS[1], ROWS[1], Z + 0.003], uv = plain("white"), slab = (x0: number, y0: number, x1: number, y1: number) => g.poly([[x0 * R, y0 * R, 0], [x1 * R, y0 * R, 0], [x1 * R, y1 * R, 0], [x0 * R, y1 * R, 0]], Array(4).fill(uv)); g.run(() => face(2, COLS[1], ROWS[1])); g.run(() => { slab(-0.7, -0.025, 0.7, 0.025); slab(-0.02, 0, 0.02, 0.22); g.bar([0, 0, -0.0005], [0, 0, 0.0015], 0.09 * R, "white", 16); }, ["ANIM_begin", move(at), ...keys([0, 0, -1], { by: `${I}turn_rate_roll_deg_pilot`, at: [[-1000, -40], [-40, -40], [40, 40], [1000, 40]] })], ["ANIM_end"]);
    const [x, y, z] = [COLS[1], ROWS[1] - 0.57 * R, Z + 0.002], far = 0.32 * R; g.run(() => g.bar([0, 0, 0], [0, 0, 0.0015], 0.1 * R, "grip", 18), ["ANIM_begin", `ANIM_trans_begin ${I}slip_deg`, ...[[-1000, far], [-10, far], [10, -far], [1000, -far]].map(([v, d]) => `ANIM_trans_key ${v} ${num(x + d)} ${num(y)} ${num(z)}`), "ANIM_trans_end"], ["ANIM_end"]); }
  // The gyro ball sits behind its hole. Its front shows what's straight ahead.
  { const r = 0.052, at: V3 = [bx, by, Z - 0.032], N = 32, M = 24, p = (i: number, j: number): V3 => { const lat = ((j / M) * 180 - 90), lon = ((i / N) * 180 - 90); return [Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lon))]; }, uv = (i: number, j: number) => spot(9, ((i / N) * 2 - 1) * 0.995, ((j / M) * 2 - 1) * 0.995);
    g.run(() => { for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const c: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], ns = c.map(([a, b]) => p(a, b)), use = j === 0 ? [0, 2, 3] : j === M - 1 ? [0, 1, 2] : [0, 1, 2, 3]; g.poly(use.map((q) => ns[q].map((v) => v * r) as V3), use.map((q) => uv(...c[q])), use.map((q) => ns[q])); } }, ["ANIM_begin", move(at), ...keys([0, 0, 1], { by: `${I}roll_electric_deg_pilot`, at: [[-180, -180], [180, 180]] }), ...keys([1, 0, 0], { by: `${I}pitch_electric_deg_pilot`, at: [[-90, -90], [90, 90]] })], ["ANIM_end"]);
    g.run(() => { const uvo = plain("orange"), z = Z + 0.007, q = (x0: number, x1: number, h: number) => g.poly([[bx + x0, by - h, z], [bx + x1, by - h, z], [bx + x1, by + h, z], [bx + x0, by + h, z]], Array(4).fill(uvo)); q(-0.03, -0.01, 0.001); q(0.01, 0.03, 0.001); q(-0.0015, 0.0015, 0.0015); g.poly([[bx, by + hole - 0.007, z], [bx + 0.004, by + hole, z], [bx - 0.004, by + hole, z]], Array(3).fill(uvo)); }); }
  // ---- things to work with the mouse ----
  const lamp = (x: number, name: string, by: string, tip: string) => { const y = -0.4; g.run(() => { word(name, x, y + 0.024, 0.009); word("ON", x + 0.021, y + 0.007, 0.007); word("OFF", x + 0.021, y - 0.009, 0.007); g.bar([x, y, Z], [x, y, Z + 0.004], 0.009, "metal", 18); }); g.run(() => g.bar([0, 0, 0], [0, 0, 0.022], 0.0035, "metal", 10), ["ANIM_begin", move([x, y, Z + 0.003]), `ANIM_rotate 1 0 0 25 -25 0 1 ${by}`, `ATTR_manip_toggle hand 1 0 ${by} ${tip}`], ["ATTR_manip_none", "ANIM_end"]); };
  lamp(-0.24, "BATTERY", "sim/cockpit2/electrical/battery_on[0]", "Battery"); if (k.brakes) lamp(-0.12, "BRAKES", "sim/cockpit2/controls/parking_brake_ratio", "Parking brake");
  const lever = (x: number, name: string, hi: string, lo: string, by: string, c: Paint, tip: string) => { const y = -0.408; g.run(() => { g.box([x - 0.02, y - 0.035, Z], [x + 0.02, y + 0.035, Z + 0.012], "shade"); word(name, x - 0.055, y, 0.009); word(hi, x + 0.05, y + 0.028, 0.008); word(lo, x + 0.05, y - 0.028, 0.008); }); const s = 0.024; g.run(() => { g.bar([0, 0, 0], [0, 0, 0.035], 0.004, "metal", 10); g.bar([-0.013, 0, 0.038], [0.013, 0, 0.038], 0.009, c, 16); }, ["ANIM_begin", `ANIM_trans ${[x, y - s, Z + 0.012, x, y + s, Z + 0.012].map(num).join(" ")} 0 1 ${by}`, `ATTR_manip_drag_axis hand 0 ${num(2 * s)} 0 0 1 ${by} ${tip}`], ["ATTR_manip_none", "ANIM_end"]); };
  lever(0.03, "THROTTLE", "OPEN", "CLOSED", "sim/cockpit2/engine/actuators/throttle_ratio_all", "orange", "Throttle"); if (k.collective) lever(0.21, "COLLECTIVE", "UP", "DOWN", "sim/cockpit2/engine/actuators/prop_ratio_all", "blue", "Collective"); if (k.lever) lever(0.21, "LIFT", "LIFT", "FORWARD", "sim/cockpit2/controls/thrust_vector_ratio", "blue", "Lift or forward");
  const foot: V3 = [0, -1.0, -0.36], T = "sim/cockpit2/controls/total_"; g.run(() => { g.bar([0, 0, 0], [0, 0.34, 0], 0.011, "metal"); g.bar([0, 0.34, 0], [0, 0.46, 0.012], 0.019, "grip"); }, ["ANIM_begin", move(foot), `ANIM_rotate 0 0 -1 -14 14 -1 1 ${T}roll_ratio`, `ANIM_rotate 1 0 0 -14 14 -1 1 ${T}pitch_ratio`, "ATTR_manip_drag_xy four_arrows 0.2 0.2 -1 1 -1 1 sim/cockpit2/controls/yoke_roll_ratio sim/cockpit2/controls/yoke_pitch_ratio Stick"], ["ATTR_manip_none", "ANIM_end"]);
  for (const s of [-1, 1]) g.run(() => g.box([s * 0.13 - 0.045, -1.0, Z - 0.3], [s * 0.13 + 0.045, -0.84, Z - 0.28], "metal"), ["ANIM_begin", `ANIM_trans 0 0 ${num(s * 0.06)} 0 0 ${num(-s * 0.06)} -1 1 ${T}heading_ratio`], ["ANIM_end"]);
  // ---- the file ----
  const out = ["I", "800", "OBJ", "", `TEXTURE ${texture}`, `TEXTURE_LIT ${glow}`, "GLOBAL_cockpit_lit", `POINT_COUNTS ${g.spots.length} 0 0 ${g.idx.length}`, "", ...g.spots, ""]; for (let i = 0; i < g.idx.length; ) if (i + 10 <= g.idx.length) { out.push(`IDX10 ${g.idx.slice(i, i + 10).join(" ")}`); i += 10; } else out.push(`IDX ${g.idx[i++]}`);
  out.push(""); for (const r of g.runs) out.push(...r.before, `TRIS ${r.from} ${r.n}`, ...r.after); out.push("");
  // The markings and needles glow, so they read by night and in the shade.
  const lit = new Uint8Array(px.length), glows = (cell: number, x: number, y: number, bright: number) => (cell < 11 ? bright > 90 : cell === 15 && HANDS.includes(NAMES[Math.floor(x / (CELL / 4)) + 4 * Math.floor(y / (CELL / 4))]) && bright > 175); for (let i = 0; i < px.length; i += 4) { const x = (i / 4) % W, y = Math.floor(i / 4 / W); if (glows(Math.floor(x / CELL) + SIDE * Math.floor(y / CELL), x % CELL, y % CELL, Math.max(px[i], px[i + 1], px[i + 2]))) for (let j = 0; j < 3; j++) lit[i + j] = px[i + j] * 0.65; lit[i + 3] = 255; }
  return { obj: out.join("\n"), png: png({ rgba: px, w: W, h: W }), lit: png({ rgba: lit, w: W, h: W }) };
}
