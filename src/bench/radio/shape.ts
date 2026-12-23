// What an antenna is: some named sizes, and wires or copper whose places are sums over those sizes. Nothing here knows what a dipole is. Every kind of antenna is only a description like this, so a new one needs no new code.
import { waveMm } from "./sums";

/** A number, or a sum such as "wave/4 - gap". Angles are in degrees. */
export type Sum = number | string;
export type At = [Sum, Sum, Sum];
export type Env = Record<string, number>;
export type MetalId = "copper" | "brass" | "aluminium" | "steel" | "stainless" | "silver" | "perfect";
/** How well each carries current, S/m. Steel's is what's left of it at radio frequencies, since it's magnetic. */
export const METALS: Record<MetalId, { name: string; sigma: number; kg: number }> = { copper: { name: "copper", sigma: 5.8e7, kg: 8960 }, brass: { name: "brass", sigma: 1.5e7, kg: 8500 }, aluminium: { name: "aluminium", sigma: 3.5e7, kg: 2700 }, steel: { name: "galvanised steel", sigma: 1.6e7, kg: 7850 }, stainless: { name: "stainless steel", sigma: 1.4e6, kg: 7900 }, silver: { name: "silver", sigma: 6.1e7, kg: 10490 }, perfect: { name: "perfect metal", sigma: 0, kg: 0 } };
export type Size = { id: string; name: string; is: Sum; low?: Sum; high?: Sum; /** Millimetres unless it says otherwise. */ unit?: "mm" | "°" | ""; whole?: true; /** What turning it does to the antenna, in a few words. */ tells?: string; /** Leave it alone when tuning. */ fixed?: true; /** Mostly moves the frequency, or mostly the ohms. A head start for the slow solver. */ does?: "tunes" | "fits" };
export type Wire = { id: string; name?: string; /** Corners. */ points?: At[]; /** Or a curve, with t going from 0 to 1 along it. */ curve?: { steps: Sum; at: At }; /** How many of them: i counts up from 0. */ times?: Sum; /** Joins its last point to its first. */ closed?: true; /** Thickness, mm. */ thick: Sum; metal?: MetalId; /** Only there when this is more than 0. */ when?: Sum };
export type Feed = { on: string; nth?: Sum; /** Share of the way along. */ at: Sum; volts?: Sum; /** Degrees late. */ late?: Sum; when?: Sum };
export type Part = { on: string; nth?: Sum; at: Sum; ohm?: Sum; /** Nanohenries and picofarads. */ nh?: Sum; pf?: Sum; /** Side by side rather than one after another. */ side?: true; name?: string; when?: Sum };
export type Board = { wide: Sum; long: Sum; thick: Sum; /** How much it holds a field, and the share of it that's lost. */ eps: Sum; tan: Sum; name?: string };
export type Copper = { id: string; name?: string; side: "top" | "bottom"; /** Raised above the board, mm. */ up?: Sum; outline?: [Sum, Sum][]; /** Or a track through these points. */ path?: [Sum, Sum][]; wide?: Sum; times?: Sum; when?: Sum };
export type Post = { id: string; at: [Sum, Sum]; wide: Sum; times?: Sum; when?: Sum };
export type Shape = {
  about: string; sizes: Size[]; wires?: Wire[]; feeds?: Feed[]; parts?: Part[];
  board?: Board; copper?: Copper[]; posts?: Post[]; /** Where a printed antenna is fed: across this gap. */ port?: { from: At; to: At; /** Which way across the gap, if it isn't the short way. */ along?: "x" | "y" | "z" };
  /** What's under a wire antenna. Heights are measured from it. */ over?: "nothing" | "metal" | "soil"; /** What it's fed with. */ ohms?: Sum;
};

// ---- sums ----
type Go = (e: Env) => number;
const D = Math.PI / 180, FUN: Record<string, (...a: number[]) => number> = { sin: (a) => Math.sin(a * D), cos: (a) => Math.cos(a * D), tan: (a) => Math.tan(a * D), asin: (a) => Math.asin(a) / D, acos: (a) => Math.acos(a) / D, atan: (a) => Math.atan(a) / D, atan2: (a, b) => Math.atan2(a, b) / D, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, ln: Math.log, min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round, mod: (a, b) => ((a % b) + b) % b, pick: (a, b, c) => (a > 0 ? b : c), sign: Math.sign };
const NUM: Record<string, number> = { pi: Math.PI };
const had = new Map<string, Go>();
/** Reads a sum. Only numbers, names, + - * / ^, brackets and a few functions: nothing in it can do anything but arithmetic. */
export function sum(text: Sum): Go {
  if (typeof text === "number") return () => text; const old = had.get(text); if (old) return old; if (text.length > 400) throw new Error("That sum is too long."); const t = text.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z_]\w*|[-+*/^(),]|\S/gi) ?? []; let i = 0, deep = 0; const bad = () => new Error(`"${text}" isn't a sum it can do.`);
  const one = (): Go => {
    if (++deep > 60) throw bad(); try {
      const k = t[i++]; if (k === undefined) throw bad(); if (k === "-") { const a = pow(); return (e) => -a(e); } if (k === "+") return pow(); if (k === "(") { const a = add(); if (t[i++] !== ")") throw bad(); return a; } if (/^[\d.]/.test(k)) { const v = Number(k); return () => v; } if (!/^[a-z_]/i.test(k)) throw bad();
      if (t[i] === "(") { const f = Object.hasOwn(FUN, k) ? FUN[k] : undefined; if (!f) throw new Error(`There's no "${k}" to work out.`); i++; const a: Go[] = [add()]; while (t[i] === ",") { i++; a.push(add()); } if (t[i++] !== ")") throw bad(); return (e) => f(...a.map((g) => g(e))); }
      if (Object.hasOwn(NUM, k)) return () => NUM[k]; return (e) => { if (!Object.hasOwn(e, k)) throw new Error(`"${k}" isn't one of its sizes.`); return e[k]; };
    } finally { deep--; }
  };
  const pow = (): Go => { const a = one(); if (t[i] !== "^") return a; i++; const b = pow(); return (e) => a(e) ** b(e); };
  const mul = (): Go => { let a = pow(); while (t[i] === "*" || t[i] === "/") { const o = t[i++], b = pow(), l = a; a = o === "*" ? (e) => l(e) * b(e) : (e) => l(e) / b(e); } return a; };
  const add = (): Go => { let a = mul(); while (t[i] === "+" || t[i] === "-") { const o = t[i++], b = mul(), l = a; a = o === "+" ? (e) => l(e) + b(e) : (e) => l(e) - b(e); } return a; };
  const go = add(); if (i !== t.length) throw bad(); if (had.size > 4000) had.clear(); had.set(text, go); return go;
}

// ---- sizes ----
export type Sizes = Record<string, number>;
/** Works every size out, in order, each from the wave and the ones before it. Sizes somebody has set win. */
export function sizes(s: Shape, hz: number, set: Sizes = {}): Env {
  const e: Env = { wave: waveMm(hz), mhz: hz / 1e6 }; for (const z of s.sizes) { let v = Object.hasOwn(set, z.id) ? set[z.id] : sum(z.is)(e); if (z.low !== undefined) v = Math.max(v, sum(z.low)(e)); if (z.high !== undefined) v = Math.min(v, sum(z.high)(e)); if (z.whole) v = Math.round(v); if (!Number.isFinite(v)) throw new Error(`${z.name} doesn't come to a number.`); e[z.id] = v; } return e;
}
/** The least and most a size may be here. Given how the shape starts out, a size with no limits of its own is held to those, so its range stays put while it's turned. */
export const limits = (s: Shape, e: Env, id: string, first: Env = e): [number, number] => { const z = s.sizes.find((x) => x.id === id)!, is = first[id]; return [z.low !== undefined ? sum(z.low)(e) : z.unit ? (is < 0 ? is * 4 : 0) : is * 0.2, z.high !== undefined ? sum(z.high)(e) : z.unit === "°" ? 360 : Math.abs(is) * 5 || 100]; };

// ---- the real thing ----
export type P3 = [number, number, number];
export type Bar = { a: P3; b: P3; thick: number; id: string; name: string; metal: MetalId; /** Which of its kind. */ nth: number };
export type Flat = { id: string; name: string; z: number; pts: [number, number][] };
export type Made = {
  hz: number; env: Env; wires: Bar[]; feeds: { wire: number; at: number; volts: number; late: number; where: P3 }[]; parts: { wire: number; at: number; ohm: number; nh: number; pf: number; side: boolean; name: string; where: P3 }[]; over: "nothing" | "metal" | "soil"; ohms: number;
  board?: { wide: number; long: number; thick: number; eps: number; tan: number; name: string }; flats: Flat[]; posts: { at: [number, number]; wide: number }[]; port?: { lo: P3; hi: P3; axis: 0 | 1 | 2 }; /** Corners of the box it all fits in. */ lo: P3; hi: P3;
};
const dist = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), MOST = 3000;
/** A track through some points as one outline, with square ends and sharp corners. */
export function strip(path: [number, number][], wide: number): [number, number][][] {
  // One four-sided piece for each leg, long enough at the corners to fill them.
  const out: [number, number][][] = []; for (let i = 0; i + 1 < path.length; i++) { const [a, b] = [path[i], path[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = wide / 2, s = i ? h : 0, e = i + 2 < path.length ? h : 0, p = [a[0] - u[0] * s, a[1] - u[1] * s], q = [b[0] + u[0] * e, b[1] + u[1] * e]; out.push([[p[0] - u[1] * h, p[1] + u[0] * h], [q[0] - u[1] * h, q[1] + u[0] * h], [q[0] + u[1] * h, q[1] - u[0] * h], [p[0] + u[1] * h, p[1] - u[0] * h]]); } return out;
}
/** Turns a description into wires and copper with real sizes. Says plainly what's wrong if it can't. */
export function make(s: Shape, hz: number, set: Sizes = {}): Made {
  const env = sizes(s, hz, set), n = (x: Sum | undefined, e: Env = env, or = 0) => { if (x === undefined) return or; const v = sum(x)(e); if (!Number.isFinite(v)) throw new Error(`"${x}" doesn't come to a number.`); return v; }, there = (w?: Sum) => w === undefined || n(w) > 0, at3 = (p: At, e: Env): P3 => [n(p[0], e), n(p[1], e), n(p[2], e)], times = (t: Sum | undefined) => { const k = t === undefined ? 1 : Math.round(n(t)); if (k > 400) throw new Error("That's too many of one thing."); return Math.max(0, k); };
  const wires: Bar[] = [], runs = new Map<string, { first: number; ends: number[] }>();
  for (const w of s.wires ?? []) if (there(w.when)) for (let i = 0; i < times(w.times); i++) {
    const e: Env = { ...env, i }, thick = n(w.thick, e); if (!(thick > 0)) throw new Error(`${w.name ?? w.id} has no thickness.`); let pts: P3[]; if (w.curve) { const k = Math.round(n(w.curve.steps, e)); if (!(k >= 1) || k > 1000) throw new Error(`${w.name ?? w.id} needs between 1 and 1000 steps.`); pts = Array.from({ length: k + 1 }, (_, j) => at3(w.curve!.at, { ...e, t: j / k })); } else pts = (w.points ?? []).map((p) => at3(p, e)); if (w.closed && pts.length) pts.push(pts[0]);
    pts = pts.filter((p, j) => !j || dist(p, pts[j - 1]) > 1e-3); const first = wires.length, ends = [0]; for (let j = 0; j + 1 < pts.length; j++) { wires.push({ a: pts[j], b: pts[j + 1], thick, id: w.id, name: w.name ?? w.id, metal: w.metal ?? "copper", nth: i }); ends.push(ends[j] + dist(pts[j], pts[j + 1])); } if (wires.length > MOST) throw new Error("That's too many wires."); if (ends.length > 1) runs.set(`${w.id}.${i}`, { first, ends });
  }
  const spot = (on: string, nth: Sum | undefined, at: Sum) => { const r = runs.get(`${on}.${Math.round(n(nth))}`); if (!r) throw new Error(`There's no wire called ${on} to join to.`); const u = Math.min(1, Math.max(0, n(at))) * r.ends[r.ends.length - 1]; let j = r.ends.findIndex((x, k) => k > 0 && u <= x + 1e-9); if (j < 0) j = r.ends.length - 1; const share = Math.min(1, Math.max(0, (u - r.ends[j - 1]) / (r.ends[j] - r.ends[j - 1]))), w = wires[r.first + j - 1]; return { wire: r.first + j - 1, at: share, where: w.a.map((v, k) => v + (w.b[k] - v) * share) as P3 }; };
  const feeds = (s.feeds ?? []).filter((f) => there(f.when)).map((f) => ({ ...spot(f.on, f.nth, f.at), volts: n(f.volts, env, 1), late: n(f.late) })), parts = (s.parts ?? []).filter((p) => there(p.when)).map((p) => ({ ...spot(p.on, p.nth, p.at), ohm: n(p.ohm), nh: n(p.nh), pf: n(p.pf), side: !!p.side, name: p.name ?? "part" })).filter((p) => p.ohm > 0 || p.nh > 0 || p.pf > 0);
  const flats: Flat[] = [], posts: Made["posts"] = []; let board: Made["board"], port: Made["port"];
  if (s.board) {
    board = { wide: n(s.board.wide), long: n(s.board.long), thick: n(s.board.thick), eps: n(s.board.eps), tan: n(s.board.tan), name: s.board.name ?? "circuit board" }; if (!(board.wide > 0 && board.long > 0 && board.thick > 0)) throw new Error("The board has no size.");
    for (const c of s.copper ?? []) if (there(c.when)) for (let i = 0; i < times(c.times); i++) { const e = { ...env, i }, z = (c.side === "top" ? board.thick : 0) + n(c.up, e), p2 = (l: [Sum, Sum][]) => l.map((p) => [n(p[0], e), n(p[1], e)] as [number, number]).filter((p, j, all) => { const q = all[(j + all.length - 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }); for (const pts of c.outline ? [p2(c.outline)] : strip(p2(c.path ?? []), n(c.wide, e, 1))) if (pts.length > 2) flats.push({ id: c.id, name: c.name ?? c.id, z, pts }); }
    for (const p of s.posts ?? []) if (there(p.when)) for (let i = 0; i < times(p.times); i++) { const e = { ...env, i }; posts.push({ at: [n(p.at[0], e), n(p.at[1], e)], wide: n(p.wide, e) }); }
    if (!s.port) throw new Error("Nothing says where it's fed."); const a = at3(s.port.from, env), b = at3(s.port.to, env), lo = a.map((v, k) => Math.min(v, b[k])) as P3, hi = a.map((v, k) => Math.max(v, b[k])) as P3; const axis = (s.port.along ? "xyz".indexOf(s.port.along) : Math.abs(b[2] - a[2]) > 1e-6 ? 2 : Math.abs(b[1] - a[1]) <= Math.abs(b[0] - a[0]) ? (lo[1] === hi[1] || hi[0] - lo[0] < hi[1] - lo[1] ? 0 : 1) : (lo[0] === hi[0] || hi[1] - lo[1] < hi[0] - lo[0] ? 1 : 0)) as 0 | 1 | 2; port = { lo, hi, axis };
  } else { if (!wires.length) throw new Error("There's nothing there."); if (!feeds.length) throw new Error("Nothing says where it's fed."); }
  const all: P3[] = [...wires.flatMap((w) => [w.a, w.b]), ...flats.flatMap((f) => f.pts.map((p): P3 => [p[0], p[1], f.z])), ...(board ? [[-board.wide / 2, -board.long / 2, 0], [board.wide / 2, board.long / 2, board.thick]] as P3[] : [])], lo = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k]))) as P3, hi = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k]))) as P3;
  return { hz, env, wires, feeds, parts, over: s.over ?? "nothing", ohms: n(s.ohms, env, 50), board, flats, posts, port, lo, hi };
}
/** Metres of wire, and what it weighs. */
export const metres = (m: Made) => m.wires.reduce((t, w) => t + dist(w.a, w.b), 0) / 1000, grams = (m: Made) => m.wires.reduce((t, w) => t + (dist(w.a, w.b) / 1000) * Math.PI * (w.thick / 2000) ** 2 * METALS[w.metal].kg * 1000, 0);
/** Each wire as it's cut: straight pieces that carry on in the same line count as one, and bends say where they come. */
export function cuts(m: Made): { name: string; times: number; mm: number; thick: number; metal: MetalId; bends: number }[] {
  const by = new Map<string, { name: string; nth: number; mm: number; thick: number; metal: MetalId; bends: number }>(); let was: Bar | null = null;
  for (const w of m.wires) { const k = `${w.id}.${w.nth}`, l = dist(w.a, w.b), g = by.get(k); if (!g) by.set(k, { name: w.name, nth: w.nth, mm: l, thick: w.thick, metal: w.metal, bends: 0 }); else { g.mm += l; if (was) { const p = was; const d = [0, 1, 2].reduce((t, q) => t + (p.b[q] - p.a[q]) * (w.b[q] - w.a[q]), 0) / (dist(p.a, p.b) * l); if (d < 0.9999) g.bends++; } } was = w; }
  const out: { name: string; times: number; mm: number; thick: number; metal: MetalId; bends: number }[] = []; for (const g of by.values()) { const s = out.find((o) => o.name === g.name && Math.abs(o.mm - g.mm) < 0.05 && o.thick === g.thick && o.bends === g.bends); if (s) s.times++; else out.push({ name: g.name, times: 1, mm: g.mm, thick: g.thick, metal: g.metal, bends: g.bends }); } return out;
}

// ---- keeping what comes from outside in bounds ----
const ID = /^[a-z_]\w{0,23}$/i, text = (x: unknown, most: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, most) : undefined);
/** Reads a shape somebody else wrote. Null if it isn't one, and it throws a plain sentence if it nearly is. */
export function readShape(raw: unknown): Shape | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null; const r = raw as Record<string, unknown>, s1 = (x: unknown, what: string): Sum => { if (typeof x === "number" && Number.isFinite(x)) return x; if (typeof x === "string" && x.trim()) { sum(x.trim()); return x.trim(); } throw new Error(`${what} needs a number or a sum.`); }, opt = (x: unknown, what: string) => (x === undefined || x === null ? undefined : s1(x, what)), id = (x: unknown, what: string): string => { if (typeof x === "string" && ID.test(x) && !Object.hasOwn(FUN, x) && !Object.hasOwn(NUM, x)) return x; throw new Error(`${what} needs a short name with no spaces.`); }, arr = (x: unknown, most: number, what: string): Record<string, unknown>[] => { if (x === undefined || x === null) return []; if (!Array.isArray(x) || x.length > most || x.some((y) => !y || typeof y !== "object")) throw new Error(`${what} needs to be a list of no more than ${most}.`); return x as Record<string, unknown>[]; };
  const pts = <T extends 2 | 3>(x: unknown, k: T, what: string): (T extends 3 ? At : [Sum, Sum])[] => { if (!Array.isArray(x) || !x.length || x.length > 200) throw new Error(`${what} needs a list of points.`); return x.map((p) => { if (!Array.isArray(p) || p.length !== k) throw new Error(`Each point of ${what} needs ${k} numbers.`); return p.map((v) => s1(v, what)); }) as (T extends 3 ? At : [Sum, Sum])[]; }, clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
  const taken = new Set(["wave", "mhz", "i", "t"]), sizes: Size[] = arr(r.sizes, 40, "sizes").map((z) => { const k = id(z.id, "Each size"); if (taken.has(k)) throw new Error(`${k} is used twice, or means something already.`); taken.add(k); return clean({ id: k, name: text(z.name, 40) ?? k, is: s1(z.is, k), low: opt(z.low, k), high: opt(z.high, k), unit: z.unit === "°" || z.unit === "" ? z.unit : undefined, whole: z.whole ? true as const : undefined, tells: text(z.tells, 160), fixed: z.fixed ? true as const : undefined, does: z.does === "tunes" || z.does === "fits" ? z.does : undefined }); });
  const wires: Wire[] = arr(r.wires, 60, "wires").map((w) => { const k = id(w.id, "Each wire"), c = w.curve as Record<string, unknown> | undefined; return clean({ id: k, name: text(w.name, 40), points: c ? undefined : pts(w.points, 3, k), curve: c ? { steps: s1(c.steps, k), at: pts([c.at], 3, k)[0] } : undefined, times: opt(w.times, k), closed: w.closed ? true as const : undefined, thick: s1(w.thick, `${k}'s thickness`), metal: typeof w.metal === "string" && Object.hasOwn(METALS, w.metal) ? w.metal as MetalId : undefined, when: opt(w.when, k) }); });
  const feeds: Feed[] = arr(r.feeds, 40, "feeds").map((f) => clean({ on: id(f.on, "Each feed"), nth: opt(f.nth, "feed"), at: s1(f.at, "feed"), volts: opt(f.volts, "feed"), late: opt(f.late, "feed"), when: opt(f.when, "feed") })), parts: Part[] = arr(r.parts, 40, "parts").map((p) => clean({ on: id(p.on, "Each part"), nth: opt(p.nth, "part"), at: s1(p.at, "part"), ohm: opt(p.ohm, "part"), nh: opt(p.nh, "part"), pf: opt(p.pf, "part"), side: p.side ? true as const : undefined, name: text(p.name, 40), when: opt(p.when, "part") }));
  const b = r.board as Record<string, unknown> | undefined, board: Board | undefined = b && typeof b === "object" ? clean({ wide: s1(b.wide, "board"), long: s1(b.long, "board"), thick: s1(b.thick, "board"), eps: s1(b.eps ?? 4.4, "board"), tan: s1(b.tan ?? 0.02, "board"), name: text(b.name, 40) }) : undefined, copper: Copper[] = arr(r.copper, 60, "copper").map((c) => { const k = id(c.id, "Each piece of copper"); return clean({ id: k, name: text(c.name, 40), side: c.side === "bottom" ? "bottom" as const : "top" as const, up: opt(c.up, k), outline: c.outline ? pts(c.outline, 2, k) : undefined, path: c.outline ? undefined : pts(c.path, 2, k), wide: opt(c.wide, k), times: opt(c.times, k), when: opt(c.when, k) }); }), posts: Post[] = arr(r.posts, 40, "posts").map((p) => clean({ id: id(p.id, "Each post"), at: pts([p.at], 2, "post")[0], wide: s1(p.wide, "post"), times: opt(p.times, "post"), when: opt(p.when, "post") })), port = r.port as Record<string, unknown> | undefined;
  if (!wires.length && !board) throw new Error("It needs some wires, or a board with copper on it."); return clean({ about: text(r.about, 300) ?? "An antenna", sizes, wires: wires.length ? wires : undefined, feeds: feeds.length ? feeds : undefined, parts: parts.length ? parts : undefined, board, copper: copper.length ? copper : undefined, posts: posts.length ? posts : undefined, port: port && typeof port === "object" ? { from: pts([port.from], 3, "port")[0], to: pts([port.to], 3, "port")[0], ...(port.along === "x" || port.along === "y" || port.along === "z" ? { along: port.along as "x" } : {}) } : undefined, over: r.over === "metal" || r.over === "soil" ? r.over : undefined, ohms: opt(r.ohms, "ohms") });
}
