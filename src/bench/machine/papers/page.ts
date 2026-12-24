// What every sheet of a machine's papers needs on top of the plain A3 sheet: true curves, a scale from the whole ISO list, and somewhere clear to put things.
import type { Box2 } from "../../lines";
import type { Drawing } from "../../blueprints";
import { CENTRE, clip, frame, HIDDEN, Sheet, SPACE, THIN, TITLE, WIDE, wide, type Map2, type Point, type Title } from "../../sheet";
import { fair } from "./outline";
import { strokes, tidy, type Picture, type Piece } from "./see";

/** ISO 5455, biggest first. */
/** What one A4 page of a big full-size pattern covers, and how many pages that comes to at the most. */
export const TILE = { w: 180, h: 255 }, tilesOf = (w: number, h: number) => { const n = (a: number, b: number) => Math.ceil(a / TILE.w - 1e-6) * Math.ceil(b / TILE.h - 1e-6); return Math.min(n(w, h), n(h, w)); }, /** More pages than this and a straight-sided piece is quicker to draw from its sizes, and more than that is no use to anybody. */ LONG = 8, MOST = 40;
export const SCALES = [10, 5, 2, 1, 1 / 2, 1 / 5, 1 / 10, 1 / 20, 1 / 50, 1 / 100, /* ships and airliners, from ISO 5455 */ 1 / 200, 1 / 500, 1 / 1000] as const;
export const scaleName = (s: number) => (s >= 1 ? `${Math.round(s)}:1` : `1:${Math.round(1 / s)}`);
/** Outlines of things that aren't part of the machine: long dash, two dots. ISO 128-2 type 05. */
export const NEIGHBOUR = "4.32 0.54 0.09 0.54 0.09 0.54";
/** Closed outlines as pieces of line, with their curves drawn as curves. */
export const pieces = (loops: Point[][], id = -1): Piece[] => loops.flatMap((o) => fair(o)).flatMap(({ a, b, arc }): Piece[] => { if (!arc) return [{ id, p: [...a, ...b], ends: [-1, -1] }]; const { c, r, sweep } = arc, n = Math.ceil(Math.abs(sweep) / 0.4), s = sweep / n, h = (4 / 3) * Math.tan(s / 4) * r, from = Math.atan2(a[1] - c[1], a[0] - c[0]), at = (t: number, k: number): Point => [c[0] + r * Math.cos(t) - k * Math.sin(t), c[1] + r * Math.sin(t) + k * Math.cos(t)]; return Array.from({ length: n }, (_, i): Piece => { const t = from + s * i; return { id, p: [...at(t, 0), ...at(t + s, 0)], c: [...at(t, h), ...at(t + s, -h)], ends: [-1, -1] }; }); });
/** The line for what's new in an assembly step. */
export const HEAVY = 0.7;
/** A size: whole numbers plain, otherwise to a tenth. */
export const mm = (v: number) => String(Math.round(v * 10) / 10 + 0);
/** A number and its unit: 20%, 45°, 25 °C, 3 kg. */
export const amount = (v: string, unit: string) => (unit === "$" ? `$${/\.\d$/.test(v) ? `${v}0` : v}` : /^(%|°(?![CF]))/.test(unit) ? v + unit : `${v} ${v === "1" ? unit.replace(/^(?!times)([a-z]{3,})s\b/, "$1") : unit}`.trim());
/** A figure to read, not one to compare: 76 kg and not 75811 g, 28 days and not 677 h. */
export const figure = (v: number, unit: string, num: (v: number) => string | number) => { const [x, u] = unit === "g" && Math.abs(v) >= 2000 ? [v / 1000, "kg"] : unit === "h" && v >= 96 ? [Math.round(v / 24), "days"] : [v, unit]; return amount(String(num(x)), u); };
/** What a result is called, without a comma left hanging on the end. */
export const label = (t: string) => t.trim().replace(/[\s,;:]+$/, "");
/** A sentence ends in a full stop, unless it's a question. */
export const stop = (t: string) => { const q = t.trim(); return /[?!]$/.test(q) ? q : q.replace(/[.:;,]*$/, "."); };
const n2 = (v: number) => String(Math.round(v * 100) / 100 + 0);
/** What may follow a number and mustn't be left alone on the next line. */
const UNIT = /^(?:[VAWNsgh]|[mk]?Ah|[mckµ]?m[²³]?|m[lsA]|kg|k?Ω|µF|k?Hz|N·m|kPa|min|rpm|°C|%|AWG|USD|×)[.,;:)]*$/;
/** Lines of lettering no wider than `max`. A number stays with its unit where there's room. */
export function wrap(s: string, h: number, max: number): string[] {
  const parts: string[] = [], out: string[] = []; for (const w of s.split(" ")) { const last = parts.at(-1); if (last && /\d$/.test(last) && UNIT.test(w) && wide(`${last} ${w}`, h) <= max) parts[parts.length - 1] += ` ${w}`; else parts.push(w); }
  for (const w of parts) { if (out.length && wide(`${out.at(-1)} ${w}`, h) <= max) out[out.length - 1] += ` ${w}`; else out.push(w); } return out;
}
export const meets = (a: Box2, b: Box2, by = 0) => a.x0 < b.x1 + by && b.x0 < a.x1 + by && a.y0 < b.y1 + by && b.y0 < a.y1 + by;
export const grown = (b: Box2, by: number): Box2 => ({ x0: b.x0 - by, y0: b.y0 - by, x1: b.x1 + by, y1: b.y1 + by });
/** The parts of a box that are used, once it has a place. All of it, unless it says otherwise. */
export const around = (x: number, y: number, w: number, h: number, parts: Box2[] = [{ x0: 0, y0: 0, x1: w, y1: h }]): Box2[] => parts.map((q) => ({ x0: x + q.x0, y0: y + q.y0, x1: x + q.x1, y1: y + q.y1 }));
const TAKEN: Box2[] = [{ x0: TITLE.x - 2, y0: TITLE.y - 2, x1: 411, y1: 288 }, { x0: 298, y0: 9, x1: 411, y1: 22 }, { x0: 204, y0: 9, x1: 216, y1: 15.5 }, { x0: 204, y0: 281.5, x1: 216, y1: 288 }, { x0: 19, y0: 143, x1: 25.5, y1: 154 }, { x0: 404.5, y0: 143, x1: 411, y1: 154 }];

const circled = (x: number, y: number, r: number): Point[] => Array.from({ length: 16 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 8), y + r * Math.sin((i * Math.PI) / 8)]);
export class Page extends Sheet {
  /** Balloons, so a ring drawn later doesn't run through one. */
  private readonly bubbles: Box2[] = [];
  /** Areas already used, so later things keep clear of them. */
  used: Box2[] = [...TAKEN]; private readonly airy = new Set<Box2>();
  /** Every line as it really runs, since the box round a slanting line covers a lot of empty paper. */
  readonly runs: [number, number, number, number][] = [];
  protected saw(a: number, b: number, c: number, d: number) { super.saw(a, b, c, d); if (this.framed) this.runs.push([a, b, c, d]); }
  /** A closed outline through points on the page. */
  loop(l: Point[], width = WIDE, dash = "") { l.forEach((q, i) => this.saw(...q, ...l[(i + 1) % l.length])); return this.add(`<path d="M${l.map((q) => q.map(n2).join(" ")).join("L")}Z" fill="none" stroke="#000" stroke-width="${width}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`); }
  /** A closed outline of lines, arcs and smooth curves, as a cutter would follow it. `k` is the scale it was brought to the page at. */
  round(l: Point[], width = WIDE, k = 1, dash = "") {
    const runs = fair(l.map(([x, y]): Point => [x / k, y / k])), on = (x: number, y: number) => [x * k, y * k].map(n2).join(" "); if (!runs.length) return this; let d = `M${on(...runs[0].a)}`;
    for (const { a, b, arc } of runs) { const n = arc ? Math.ceil(Math.abs(arc.sweep) / 0.8) : 1, step = arc ? arc.sweep / n : 0, h = (4 / 3) * Math.tan(step / 4); let [x, y] = a; for (let i = 1; i <= n; i++) { let [u, v] = b; if (arc && i < n) { const [p, q] = [a[0] - arc.c[0], a[1] - arc.c[1]], c = Math.cos(step * i), s = Math.sin(step * i); [u, v] = [arc.c[0] + p * c - q * s, arc.c[1] + p * s + q * c]; } /* Labels keep clear of where a long flat curve really runs, not of its chord. */ const bits = arc ? Math.ceil(Math.abs(step) / (2 * Math.acos(Math.max(0, 1 - 0.3 / (Math.hypot(x - arc.c[0], y - arc.c[1]) * k + 0.3))))) : 1; let [f, g] = [x, y]; for (let j = 1; j <= bits; j++) { let [w, z] = [u, v]; if (arc && j < bits) { const e = (step * j) / bits, c = Math.cos(e), s = Math.sin(e), p = x - arc.c[0], q = y - arc.c[1]; [w, z] = [arc.c[0] + p * c - q * s, arc.c[1] + p * s + q * c]; } this.saw(f * k, g * k, w * k, z * k); [f, g] = [w, z]; } d += arc ? `C${on(x - (y - arc.c[1]) * h, y + (x - arc.c[0]) * h)} ${on(u + (v - arc.c[1]) * h, v - (u - arc.c[0]) * h)} ${on(u, v)}` : `L${on(u, v)}`; [x, y] = [u, v]; } }
    return this.add(`<path d="${d}Z" fill="none" stroke="#000" stroke-width="${width}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
  }
  /** Centre lines through something round, stopping a little past the part they're in. */
  mark(x: number, y: number, r: number, room?: Box2) { const e = r + 1.6, x0 = Math.max(x - e, (room?.x0 ?? -1e9) - 3), x1 = Math.min(x + e, (room?.x1 ?? 1e9) + 3), y0 = Math.max(y - e, (room?.y0 ?? -1e9) - 3), y1 = Math.min(y + e, (room?.y1 ?? 1e9) + 3); return r < 3 ? this.line(x0, y, x1, y).line(x, y0, x, y1) : this.line(x0, y, x1, y, THIN, CENTRE).line(x, y0, x, y1, THIN, CENTRE); }
  /** A box or a circle is really the lines round it, not one from corner to corner. */
  private around(l: Point[], draw: () => unknown) { const n = this.runs.length; draw(); if (this.framed) { this.runs.length = n; l.forEach((q, i) => this.runs.push([...q, ...l[(i + 1) % l.length]])); } return this; }
  rect(x: number, y: number, w: number, h: number, width = THIN, fill = "none") { return this.around([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], () => super.rect(x, y, w, h, width, fill)); }
  circle(x: number, y: number, r: number, width = THIN, fill = "none") { return this.around(circled(x, y, r), () => super.circle(x, y, r, width, fill)); }
  /** A circle in any style of line. */
  ring(x: number, y: number, r: number, width = THIN, dash = "") { return this.around(circled(x, y, r), () => this.hoop(x, y, r, width, dash)); }
  private hoop(x: number, y: number, r: number, width: number, dash: string) { this.saw(x - r, y - r, x + r, y + r); return this.add(`<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="none" stroke="#000" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`); }
  /** The radius nearest to `r` whose circle stays on the paper and runs through no lettering. */
  ringed([x, y]: Point, r: number, room: Box2 = SPACE) { const most = Math.max(3.2, Math.min(x - room.x0, room.x1 - x, y - room.y0, room.y1 - y) - 1), bad = (e: number) => [...this.words.slice(this.framed), ...this.bubbles, ...TAKEN.slice(2)].filter((q) => { const dx = Math.max(q.x0 - x, x - q.x1, 0), dy = Math.max(q.y0 - y, y - q.y1, 0), fx = Math.max(Math.abs(q.x0 - x), Math.abs(q.x1 - x)), fy = Math.max(Math.abs(q.y0 - y), Math.abs(q.y1 - y)); return Math.hypot(dx, dy) < e + 0.6 && Math.hypot(fx, fy) > e - 0.6; }).length; const r0 = Math.min(r, most); return [1, 1.08, 0.92, 1.16, 0.85, 1.25, 0.78, 1.35, 0.7].map((k) => r0 * k).filter((e) => e <= most && e >= 3).reduce((a, e) => (bad(e) < bad(a) ? e : a), r0); }
  /** How many pieces of lettering a line would run through. */
  struck(l: readonly number[]) { let n = 0; for (const q of this.words.slice(this.framed)) if (cuts(l, grown(q, 0.3))) n++; return n; }
  /** Lines that pass through a box. */
  crossed(b: Box2, most = 99) { let n = 0; for (const q of this.runs) if (cuts(q, b) && ++n >= most) break; return n; }
  /** Keeps a box for what's in it. A picture's box is mostly paper, so notes may go in its corners if there's nowhere else. */
  take(b: Box2, picture = false) { this.used.push(b); if (picture) this.airy.add(b); return b; }
  /** Draws pieces joined into strokes. Round things come out as curves, not as forty short lines. */
  ink(list: Piece[], map: Map2, width: number, dash = "") {
    if (!list.length) return this; const d: string[] = []; const pt = (x: number, y: number) => map(x, y).map(n2).join(" ");
    for (const run of strokes(list)) { let s = "M" + pt(run[0].p[0], run[0].p[1]), was = ""; for (const p of run) { const [a, b] = map(p.p[0], p.p[1]), [c, e] = map(p.p[2], p.p[3]); this.saw(a, b, c, e); const way = p.c ? "C" : "L"; s += (way === was ? " " : way) + (p.c ? `${pt(p.c[0], p.c[1])} ${pt(p.c[2], p.c[3])} ` : "") + pt(p.p[2], p.p[3]); was = way; } const f = run[0].p, l = run.at(-1)!.p; if (run.length > 2 && Math.hypot(f[0] - l[2], f[1] - l[3]) < 0.01) s += "Z"; d.push(s); }
    return this.add(`<path d="${d.join("")}" fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="${dash ? "butt" : "round"}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`);
  }
  /** The leaves of a book or the loops of a scarf, drawn small, print as a black patch. Anything like that keeps only lines two pens apart. */
  private aired(l: Piece[], scale: number, pen: number): Piece[] {
    if (l.length < 30) return l; const by = new Map<number, Piece[]>(); for (const p of l) { const had = by.get(p.id); if (had) had.push(p); else by.set(p.id, [p]); }
    // Half of a 3 mm square covered in ink is too much. Lines somewhere quieter stay as they are.
    const C = 3 / scale; return [...by.values()].flatMap((q) => { if (q.length < 30) return q; const ink = new Map<number, number>(), cells = q.map(({ p }) => { const dx = p[2] - p[0], dy = p[3] - p[1], long = Math.hypot(dx, dy), n = Math.max(1, Math.ceil((long / C) * 3)); return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, key = Math.floor((p[0] + dx * t) / C) * 1e5 + Math.floor((p[1] + dy * t) / C); ink.set(key, (ink.get(key) ?? 0) + long / n); return key; }); }), full = (key: number) => ink.get(key)! * scale * pen > 4.5, packed = q.map((_, i) => cells[i].filter(full).length * 2 > cells[i].length), rest = q.filter((_, i) => !packed[i]); return q.length - rest.length < 12 ? q : [...rest, ...tidy(q.filter((_, i) => packed[i]), rest, (pen * 2) / scale)]; });
  }
  /** Draws a picture centred on (cx, cy). Returns the page position of any model point in it. */
  show(l: Picture, cx: number, cy: number, scale: number, o: { heavy?: (id: number) => boolean; neighbour?: (id: number) => boolean; near?: number; width?: number; strong?: number } = {}): Map2 {
    const mx = (l.box.x0 + l.box.x1) / 2, my = (l.box.y0 + l.box.y1) / 2, map: Map2 = (x, y) => [cx + (x - mx) * scale, cy - (y - my) * scale], near = (o.near ?? 0) / scale, first = this.runs.length;
    const strong = o.heavy ? tidy(this.aired(l.seen.filter((p) => o.heavy!(p.id)), scale, o.strong ?? HEAVY), [], near) : [], thin = o.neighbour ? tidy(this.aired(l.seen.filter((p) => o.neighbour!(p.id)), scale, THIN), [], near) : [], rest = tidy(this.aired(l.seen.filter((p) => !o.heavy?.(p.id) && !o.neighbour?.(p.id)), scale, o.width ?? WIDE), strong, near), behind = l.hidden.length ? tidy(l.hidden, [...rest, ...strong]).filter((p) => Math.hypot(p.p[2] - p.p[0], p.p[3] - p.p[1]) * scale > 0.4) : [];
    this.ink(thin, map, THIN, NEIGHBOUR).ink(behind, map, THIN, HIDDEN).ink(rest, map, o.width ?? WIDE).ink(strong, map, o.strong ?? HEAVY); this.shown.push([first, this.runs.length]); this.take(this.frameOf(l, map), true); return map;
  }
  frameOf(l: { box: Box2 }, map: Map2): Box2 { const [x0, y1] = map(l.box.x0, l.box.y0), [x1, y0] = map(l.box.x1, l.box.y1); return { x0, y0, x1, y1 }; }
  /** Which lines belong to each picture. With `solid` on, nothing goes between them: a note inside an empty picture frame reads as if it were in the frame. */
  private readonly shown: [number, number][] = []; private solid = false;
  /** How much is in the way above and to the left of every square millimetre, so any box can be tested with one sum. */
  private sums: { n: number; s: Int32Array } | null = null;
  private filled() {
    const n = (this.used.length + this.words.length + this.runs.length) * 2 + (this.solid ? 1 : 0); if (this.sums?.n === n) return this.sums.s; const W = 421, H = 298, m = new Uint8Array(W * H), box = (b: Box2) => { for (let y = Math.max(0, Math.floor(b.y0)), y1 = Math.min(H, Math.ceil(b.y1)); y < y1; y++) m.fill(1, y * W + Math.max(0, Math.floor(b.x0)), y * W + Math.max(0, Math.min(W, Math.ceil(b.x1)))); };
    this.used.forEach(box); for (const q of this.words.slice(this.framed)) box(q); for (const [x0, y0, x1, y1] of this.runs) { const k = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.6) + 1; for (let i = 0; i <= k; i++) { const x = Math.floor(x0 + ((x1 - x0) * i) / k), y = Math.floor(y0 + ((y1 - y0) * i) / k); if (x >= 0 && y >= 0 && x < W && y < H) m[y * W + x] = 1; } }
    if (this.solid) for (const [a, b] of this.shown) { const lo = new Int16Array(H).fill(W), hi = new Int16Array(H).fill(-1); for (const [x0, y0, x1, y1] of this.runs.slice(a, b)) { const k = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.6) + 1; for (let i = 0; i <= k; i++) { const x = Math.max(0, Math.min(W - 1, Math.floor(x0 + ((x1 - x0) * i) / k))), y = Math.floor(y0 + ((y1 - y0) * i) / k); if (y >= 0 && y < H) { lo[y] = Math.min(lo[y], x); hi[y] = Math.max(hi[y], x); } } } for (let y = 0; y < H; y++) if (hi[y] >= 0) m.fill(1, y * W + lo[y], y * W + hi[y] + 1); }
    const s = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { row += m[y * W + x]; s[(y + 1) * (W + 1) + x + 1] = s[y * (W + 1) + x + 1] + row; } this.sums = { n, s }; return s;
  }
  private empty(s: Int32Array, x0: number, y0: number, x1: number, y1: number) { const a = Math.max(0, Math.floor(x0)), b = Math.max(0, Math.floor(y0)), c = Math.min(421, Math.ceil(x1)), d = Math.min(298, Math.ceil(y1)); return s[d * 422 + c] - s[b * 422 + c] - s[d * 422 + a] + s[b * 422 + a] === 0; }
  /** Whether a box is clear, or only the parts of it that are used. */
  private open(s: Int32Array, x: number, y: number, w: number, h: number, gap: number, parts?: Box2[]) { return parts ? parts.every((q) => this.empty(s, x + q.x0 - gap, y + q.y0 - gap, x + q.x1 + gap, y + q.y1 + gap)) : this.empty(s, x - gap, y - gap, x + w + gap, y + h + gap); }
  /** The first clear place for something this size, trying near `from` first. Sheet space only. */
  clear(w: number, h: number, from: Point = [SPACE.x0, SPACE.y0], room: Box2 = SPACE, gap = 3, parts?: Box2[]): Point | null {
    let best: Point | null = null, near = Infinity; const s = this.filled();
    for (let y = room.y0 + 3; y + h <= room.y1 - 3; y += 2) for (let x = room.x0 + 4; x + w <= room.x1 - 3; x += 2) { const d = Math.hypot(x - from[0], y - from[1]); if (d < near && this.open(s, x, y, w, h, gap, parts)) { best = [x, y]; near = d; } }
    return best;
  }
  /** Moves a box to where it has the most clear paper all round it. */
  settle(b: Box2, room: Box2 = SPACE, gap = 4, parts?: Box2[]): Point {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, s = this.filled(), fits = (x: number, y: number, e: number) => x - e >= room.x0 && y - e >= room.y0 && x + w + e <= room.x1 && y + h + e <= room.y1 && this.open(s, x, y, w, h, e, parts); let best: Point = [b.x0, b.y0], most = -1, near = 0;
    for (let y = room.y0 + 3; y + h <= room.y1 - 3; y += 2) for (let x = room.x0 + 4; x + w <= room.x1 - 3; x += 2) { if (!fits(x, y, Math.max(gap, most))) continue; let e = Math.max(gap, most); while (e < 70 && fits(x, y, e + 2)) e += 2; const d = Math.hypot(x - b.x0, y - b.y0); if (e > most || d < near) { best = [x, y]; most = e; near = d; } } return best;
  }
  /** The biggest of these sizes that fits somewhere clear. */
  biggest<T extends { w: number; h: number }>(options: T[], from: Point, room: Box2 = SPACE, gap = 4): (T & { at: Point }) | null { for (const o of options) { const at = this.clear(o.w, o.h, from, room, gap); if (at) return { ...o, at }; } return null; }
  para(x: number, y: number, s: string, width: number, h = 2.5) { for (const l of wrap(s, h, width)) { this.text(x, y, l, h); y += h * 1.7; } return y; }
  notes(x: number, y: number, width: number, list: string[], head = "NOTES") { const y0 = y - 3.5; this.text(x, y, head, 3.5); y += 6; list.forEach((n, i) => { this.text(x, y, `${i + 1}.`); y = this.para(x + 6, y, n, width - 6) + 0.8; }); this.take({ x0: x, y0, x1: x + width, y1: y }); return y; }
  /** Room a block of notes needs. */
  static tall(width: number, list: string[]) { return 3.5 + 6 + list.reduce((a, n) => a + wrap(n, 2.5, width - 6).length * 4.25 + 0.8, 0); }
  /** Notes wherever there is room, trying each width in turn: on clear paper first, then beside whatever is drawn, and last of all in a gap in it. */
  jot(list: string[], from: Point, widths = [168, 130, 100, 80, 60], room: Box2 = SPACE) { const had = this.used, less = had.filter((b) => !this.airy.has(b)); if (list.length) for (const [used, solid, gap] of [[had, false, 3], [less, true, 3], [less, true, 1.2], [less, false, 3]] as const) for (const w of gap < 3 ? [...widths, 48] : widths) { this.used = used; this.solid = solid; const at = this.clear(w, Page.tall(w, list), from, room, gap); this.used = had; this.solid = false; if (at) return this.notes(at[0], at[1] + 3.5, w, list); } return null; }
  /** A table. In rows under 4.5 mm the letters sit a little higher, or their tails touch the line below. */
  table(...a: Parameters<Sheet["table"]>) { const up = 2.25 - (a[4]?.row ?? 5) / 2; if (up <= 0) return super.table(...a); const say = this.text; this.text = (x, y, ...r) => say.call(this, x, y - up, ...r); try { return super.table(...a); } finally { delete (this as Partial<Page>).text; } }
  /** Size a table will come out at. */
  static size(head: string[], rows: unknown[][], row = 5) { return { w: head.reduce((a, t, i) => a + Math.max(wide(t, 2.5), ...rows.map((r) => wide(String(r[i]), 2.5))) + 3, 0), h: row * (rows.length + 1) }; }
  /** A table wherever there is room for it. A long one gets tighter rows before it gives up. */
  list(head: string[], rows: unknown[][], from: Point, o: { room?: Box2; title?: string; most?: number } = {}) { for (const row of [5, 4.4, 4]) { const { w, h } = Page.size(head, rows, row), up = o.title ? 5 : 0, at = this.clear(Math.max(w, o.title ? wide(o.title, 3.5) : 0), h + up, from, o.room); if (!at) continue; if (o.title) this.text(at[0], at[1] + 3.5, o.title, 3.5); this.table(at[0], at[1] + up, head, rows, { row }); return this.take({ x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + h + up }); } return null; }
  /** Running sizes from one edge, ISO 129-1: a line out from each feature to a row of numbers. `at` and `from` are page places, `level` is where the numbers start. */
  run(way: "down" | "up" | "left" | "right", level: number, zero: { at: number; from: number }, list: { at: number; from: number; s: string }[]) {
    const s = way === "down" || way === "right" ? 1 : -1, flat = way === "down" || way === "up", put = (a: number, b: number, c: number, d: number) => (flat ? this.line(a, b, c, d) : this.line(b, a, d, c)), l = [{ ...zero, s: "0" }, ...list].sort((a, b) => a.at - b.at), gap = 3.7, to = l.map((q) => q.at);
    for (let n = 0; n < 200; n++) { let moved = false; for (let i = 0; i + 1 < to.length; i++) { const d = gap - (to[i + 1] - to[i]); if (d > 1e-3) { to[i] -= d / 2; to[i + 1] += d / 2; moved = true; } } if (!moved) break; }
    l.forEach((q, i) => { const shift = Math.abs(to[i] - q.at) > 0.05; put(q.at, q.from + s * 0.8, q.at, level); if (shift) put(q.at, level, to[i], level + s * 2.2); const end = level + s * (shift ? 3 : 1); if (shift) put(to[i], level + s * 2.2, to[i], end); if (q.s === "0") this.circle(...((flat ? [q.at, level - s * 0.0] : [level, q.at]) as Point), 0.9, THIN, "#fff"); const e = end + s * 0.8; if (flat) this.text(to[i] + 1.25, e, q.s, 2.5, { turn: true, at: s > 0 ? "end" : "start" }); else this.text(e, to[i] + 1.25, q.s, 2.5, { at: s > 0 ? "start" : "end" }); });
    return Math.max(...l.map((q) => wide(q.s, 2.5))) + 5;
  }
  /** A reference beside a feature: close by if there's room between the lines, otherwise further off with a leader. */
  tag(x: number, y: number, r: number, s: string, o: { h?: number; room?: Box2; off?: Point; /** On a hatched face, which has to be cleared behind it. */ back?: boolean } = {}) {
    const h = o.h ?? 2.5, w = wide(s, h), room = o.room ?? SPACE, a0 = o.off ? Math.atan2(o.off[1], o.off[0]) : -Math.PI / 4; let best: { x: number; y: number; far: number; a: number } | null = null, least = Infinity;
    for (const far of [0.8, 1.6, 2.6, 4, 6, 8.5, 12, 16, 21, 27, 34]) { if (far * 1.1 > least) break; for (let i = 0; i < 16; i++) { const turn = ((i + 1) >> 1) * (i % 2 ? 1 : -1), a = a0 + (turn * Math.PI) / 8, c = Math.cos(a), t = Math.sin(a), cx = x + c * (r + far + w / 2), cy = y + t * (r + far + h / 2), b = { x0: cx - w / 2 - 0.5, x1: cx + w / 2 + 0.5, y0: cy - h / 2 - 0.5, y1: cy + h / 2 + 0.5 }; if (b.x0 < room.x0 + 1 || b.x1 > room.x1 - 1 || b.y0 < room.y0 + 1 || b.y1 > room.y1 - 1 || [...this.words.slice(this.framed), ...this.keep].some((q) => meets(q, b, 0.2)) || TAKEN.some((q) => meets(q, b))) continue; /* A big letter level with a caption and close to it reads as part of it. */ const cost = far * 1.1 + Math.abs(turn) * 0.22 + (h > 3 && this.words.slice(this.framed).some((q) => meets({ ...q, x0: q.x0 - 6, x1: q.x1 + 6 }, b)) ? 2.5 : 0) + this.crossed(b, 4) * 7 + (far > 3 ? 2 + this.struck([x + c * r, y + t * r, cx, cy]) * 40 : 0); if (cost < least) { least = cost; best = { x: cx, y: cy, far, a }; } } }
    if (!best) return false; if (best.far > 3) { const d = Math.hypot(best.x - x, best.y - y) || 1, u = [(best.x - x) / d, (best.y - y) / d], in1 = Math.min(d, Math.min(Math.abs(u[0]) > 1e-3 ? (w / 2 + 0.5) / Math.abs(u[0]) : 99, Math.abs(u[1]) > 1e-3 ? (h / 2 + 0.5) / Math.abs(u[1]) : 99)); this.line(x + u[0] * r, y + u[1] * r, best.x - u[0] * in1, best.y - u[1] * in1); if (r < 0.6) this.circle(x, y, 0.4, 0, "#000"); }
    this.text(best.x, best.y + h / 2, s, h, { at: "middle", back: o.back || this.crossed({ x0: best.x - w / 2, x1: best.x + w / 2, y0: best.y - h / 2, y1: best.y + h / 2 }, 1) > 0 }); return true;
  }
  /** A size on a leader, in the nearest clear place outside the views. `out` points away from the part. */
  call(from: Point, out: Point, label: string, room: Box2 = SPACE) {
    const w = wide(label, 3.5) + 3, walls = [...this.used, ...this.words.slice(this.framed)], a0 = Math.atan2(out[1], out[0]); let best: Point | null = null, near = Infinity;
    for (let far = 6; far <= 46; far += 3) for (const da of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.3, -1.3]) { const x = from[0] + Math.cos(a0 + da) * far, y = from[1] + Math.sin(a0 + da) * far, right = x >= from[0], b = { x0: right ? x : x - w, x1: right ? x + w : x, y0: y - 5.2, y1: y + 0.6 }, cost = far + Math.abs(da) * 6; if (cost >= near || b.x0 < room.x0 + 2 || b.x1 > room.x1 - 2 || b.y0 < room.y0 + 2 || b.y1 > room.y1 - 2 || walls.some((q) => meets(q, b, 0.8))) continue; if (this.crossed(b, 1) || this.struck([...from, x, y])) continue; best = [x, y]; near = cost; }
    if (best) this.leader(from, best, label); return !!best;
  }
  /** Sizes stacked outside a view, shortest nearest, so no size's line runs through another's number. A number too wide for its own size goes past whatever lines stand beside it. */
  stack(way: "h" | "v", list: { a: Point; b: Point; s: string }[], first: number, step: number) {
    const i = way === "h" ? 0 : 1, l = list.map((q) => (q.a[i] <= q.b[i] ? q : { ...q, a: q.b, b: q.a })).sort((p, q) => p.b[i] - p.a[i] - (q.b[i] - q.a[i]));
    l.forEach((q, n) => { const at = first + step * n, [lo, hi] = [q.a[i], q.b[i]], gap = hi - lo, w = wide(q.s, 3.5); if (gap >= w + 2) { if (way === "h") this.dimH(q.a, q.b, at, q.s); else this.dimV(q.a, q.b, at, q.s); return; }
      const walls = l.slice(n + 1).flatMap((o) => [o.a[i], o.b[i]]), past = (from: number, d: 1 | -1) => { let v = from + d * 3; for (const e of walls.filter((e) => (e - from) * d > -0.5).sort((x, y) => (x - y) * d)) if ((e - v) * d > -1.2 && (e - v) * d < w + 1.2) v = e + d * 1.5; return v; }, up = past(hi, 1), down = past(lo, -1), after = up - hi <= lo - down + 4, v = after ? up : down, [s0, s1] = after ? [lo - 6, v + w + 0.8] : [v - w - 0.8, hi + 6], put = (x: number, y: number, x2: number, y2: number) => (way === "h" ? this.line(x, y, x2, y2) : this.line(y, x, y2, x2));
      for (const p of [q.a, q.b]) { const o = 1 - i, s = Math.sign(at - p[o]) || 1; put(p[i], p[o] + s * 0.8, p[i], at + s * 1.5); } put(s0, at, s1, at); const c = after ? v + w / 2 : v - w / 2; if (way === "h") this.arrow(lo, at, 1, 0).arrow(hi, at, -1, 0).text(c, at - 1, q.s, 3.5, { at: "middle" }); else this.arrow(at, lo, 0, 1).arrow(at, hi, 0, -1).text(at - 1, c, q.s, 3.5, { at: "middle", turn: true }); });
  }
  /** Centre of mass: a quartered disc. */
  mass(x: number, y: number, r = 2) { return this.add(`<path d="M${n2(x)} ${n2(y)}V${n2(y - r)}A${r} ${r} 0 0 1 ${n2(x + r)} ${n2(y)}ZM${n2(x)} ${n2(y)}V${n2(y + r)}A${r} ${r} 0 0 1 ${n2(x - r)} ${n2(y)}Z" fill="#000"/>`).circle(x, y, r, THIN); }
  /** Numbered balloons down both sides of a picture, with leaders that don't cross. */
  balloons(list: { no: number; p: Point }[], area: Box2, o: { r?: number; y0?: number; y1?: number; x0?: number; x1?: number; /** Rings to keep clear of, and how far out that may take a balloon. */ rings?: { at: Point; r: number }[]; out?: [number, number] } = {}) {
    const r = o.r ?? 5, gap = r * 2 + (r < 5 ? 1.1 : 1.6), y0 = (o.y0 ?? area.y0) + r, y1 = (o.y1 ?? area.y1) - r, xl = o.x0 ?? area.x0 - r - 5, xr = o.x1 ?? area.x1 + r + 5, most = Math.max(1, Math.floor((y1 - y0) / gap) + 1), mid = (area.x0 + area.x1) / 2, put: { no: number; p: Point; to: Point }[] = [];
    // Share them between the two sides so neither runs out of room.
    const sorted = [...list].sort((a, b) => a.p[0] - b.p[0]); let cut = sorted.filter((q) => q.p[0] < mid).length; cut = Math.min(Math.max(cut, sorted.length - most, Math.floor(sorted.length * 0.3)), most, Math.ceil(sorted.length * 0.7) || 1);
    for (const [side, mine] of [[0, sorted.slice(0, cut)], [1, sorted.slice(cut)]] as const) { const l = [...mine].sort((a, b) => a.p[1] - b.p[1]), x = side ? xr : xl; let y = y0 - gap; const ys = l.map((q) => (y = Math.max(y + gap, Math.min(y1, q.p[1])))); let low = y1 + gap; for (let i = ys.length - 1; i >= 0; i--) low = ys[i] = Math.min(ys[i], low - gap); put.push(...l.map((q, i) => ({ ...q, to: [x, ys[i]] as Point }))); }
    for (const q of put) for (const c of o.rings ?? []) { const e = c.r + r + 1.2, dy = q.to[1] - c.at[1]; if (Math.hypot(q.to[0] - c.at[0], dy) < e && Math.abs(dy) < e) { const dx = Math.sqrt(e * e - dy * dy); q.to[0] = q.to[0] > mid ? Math.min(Math.max(q.to[0], c.at[0] + dx), (o.out?.[1] ?? 1e9) - r) : Math.max(Math.min(q.to[0], c.at[0] - dx), (o.out?.[0] ?? -1e9) + r); } }
    uncross(put);
    for (const q of put) { const d = Math.hypot(q.to[0] - q.p[0], q.to[1] - q.p[1]) || 1, u = [(q.to[0] - q.p[0]) / d, (q.to[1] - q.p[1]) / d]; this.line(q.p[0], q.p[1], q.to[0] - u[0] * r, q.to[1] - u[1] * r).circle(q.p[0], q.p[1], 0.6, 0, "#000").circle(...q.to, r, THIN, "#fff").text(q.to[0], q.to[1] + r / 2, q.no, r > 4.4 ? 5 : 3.5, { at: "middle" }); this.bubbles.push(this.take({ x0: q.to[0] - r, y0: q.to[1] - r, x1: q.to[0] + r, y1: q.to[1] + r })); }
    return put.length;
  }
  /** Hatching inside closed rings, 45 degrees, worked out as real lines so any viewer shows it. */
  hatch(rings: Point[][], step = 2) { const d: string[] = [], S = Math.SQRT1_2, turn = ([x, y]: Point): Point => [(x + y) * S, (y - x) * S], back = (a: number, b: number): Point => [(a - b) * S, (a + b) * S], R = rings.map((r) => r.map(turn)); let lo = Infinity, hi = -Infinity; for (const r of R) for (const p of r) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } for (let b = Math.ceil(lo / step) * step + 0.013; b < hi; b += step) { const xs: number[] = []; for (const r of R) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (p[1] < b !== q[1] < b) xs.push(p[0] + ((q[0] - p[0]) * (b - p[1])) / (q[1] - p[1])); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.05) d.push(`M${back(xs[i], b).map(n2).join(" ")}L${back(xs[i + 1], b).map(n2).join(" ")}`); } return d.length ? this.add(`<path d="${d.join("")}" fill="none" stroke="#000" stroke-width="${THIN}"/>`) : this; }
}
/** Whether a line passes through a box. */
export function cuts([x0, y0, x1, y1]: readonly number[], b: Box2) { let a = 0, z = 1; const dx = x1 - x0, dy = y1 - y0; for (const [p, q] of [[-dx, x0 - b.x0], [dx, b.x1 - x0], [-dy, y0 - b.y0], [dy, b.y1 - y0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > a) a = t; } else if (t < z) z = t; if (a > z) return false; } } return true; }
/** Swaps balloon places until no two leaders cross. Each swap shortens the total, so it ends. */
function uncross(list: { p: Point; to: Point }[]) {
  const side = (a: Point, b: Point, c: Point) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let again = true, n = 0; again && n < 300; n++) { again = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (side(a.p, a.to, b.p) !== side(a.p, a.to, b.to) && side(b.p, b.to, a.p) !== side(b.p, b.to, a.to)) { [a.to, b.to] = [b.to, a.to]; again = true; } } }
}

/** A drawing that hasn't been given its place in the set yet: `n/#` is filled in when the set is known. */
export type Setup = { code: string; name: string; date: string; history: Title["history"] };
export type Head = { id: string; number: string; at: number; of: number; title: string; type: string; scale?: number | null; material?: string; tolerances?: string; about: string; flat?: boolean; made?: string };
const CLAUSE = / (?:\(|(?:with|before|after|until|while|when|so|to|into|onto|from|for|on|in|of|round|over|under|between|by|at) )/g;
/** A name that's too long loses its last clause rather than the end of a word. */
export const fitted = (s: string, h: number, w: number): string => { const end = s.lastIndexOf(" and "), list = s.slice(0, Math.max(0, end)).lastIndexOf(","), cut = Math.max(s.lastIndexOf(","), ...[...s.matchAll(CLAUSE)].map((m) => m.index), list > 8 ? list : end); return wide(s, h) <= w || cut < 6 ? s.replace(/[,;: ]+$/, "") : fitted(s.slice(0, cut), h, w); };
/** Starts a framed sheet. `done` closes it. */
export function open(set: Setup, h: Head): { s: Page; done: () => Drawing } {
  const s = new Page(); frame(s, { title: set.name, sub: fitted(h.title, 3.5, 76), type: h.type, number: h.number, scale: h.scale ? scaleName(h.scale) : "-", sheet: `${h.at}/${h.of}`, date: set.date, history: set.history, material: h.material ?? "See parts list", tolerances: h.tolerances ?? "ISO 2768-c", flat: h.flat });
  return { s, done: () => { let svg = s.svg(`${set.name}: ${h.title}`); if (!h.flat) svg = svg.replace("As printed", h.made ?? "-"); return { id: h.id, number: h.number, title: h.title, about: h.about, svg, words: s.words, lines: s.lines, framed: s.framed }; } };
}
export { CENTRE, clip, HIDDEN, SPACE, THIN, TITLE, WIDE, wide };
export type { Box2, Drawing, Map2, Point };
