// A rope looks laid, a chain linked and a woven seat woven, whoever drew it. A plain drawing goes in and the same thing comes out, in the same place and as big, with its strands, links or threads showing. Goes only by what a piece is called and what it's made of.
import type { Solid, V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import type { Bitty } from "../forms";
import type { Piece } from "../pieces";
import { chain } from "./links";
import { add, cross, dot, far, sub, unit } from "./lumps";
import { lace, plait, solidOf, sweep, type Mesh, type Onto } from "./strands";
import { lookOf, threadOf, woven } from "./woven";

const { min, max, abs, sin, cos, PI, round, ceil, sqrt, hypot } = Math, TAU = 2 * PI, clamp = (v: number, lo: number, hi: number) => min(max(lo, hi), max(lo, v));
/** Where a point of a solid ends up: turned about x, then y, then z, and moved. */
const moved = (s: { at?: Vec; turn?: Vec }): ((p: Vec) => Vec) => { const [a, b, c] = (s.turn ?? [0, 0, 0]).map((d) => (d * PI) / 180), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c), o = s.at ?? [0, 0, 0]; return ([x, y, z]) => { const y1 = y * ca - z * sa, z1 = y * sa + z * ca, x2 = x * cb + z1 * sb; return [o[0] + x2 * cc - y1 * sc, o[1] + x2 * sc + y1 * cc, o[2] + z1 * cb - x * sb]; }; };
const middle = (l: Vec[]): Vec => [0, 1, 2].map((k) => l.reduce((a, p) => a + p[k], 0) / l.length) as Vec, circle = (R: number, z = 0): Vec[] => Array.from({ length: 64 }, (_, i) => [R * cos((i / 64) * TAU), R * sin((i / 64) * TAU), z]);
export type Bar = { line: Vec[]; r: number; closed?: boolean };
/** The round bars a drawing is made of, each as the line it follows. Nothing if there's anything else in it. */
export function barsIn(s: Solid): Bar[] | undefined {
  const go = moved(s), out = (l: Bar[]) => l.map((b) => ({ ...b, line: b.line.map(go) }));
  if (s.k === "rod") return (s.r2 !== undefined && abs(s.r2 - s.r) > 0.1 * s.r) || s.len < 3 * s.r ? undefined : out([{ line: [[0, 0, -s.len / 2], [0, 0, s.len / 2]], r: s.r }]);
  if (s.k === "hull") { const [a, b] = s.of; return s.of.length === 2 && a.k === "ball" && b.k === "ball" && !a.squash && !b.squash && abs(a.r - b.r) < 0.12 * a.r ? out([{ line: [a.at ?? [0, 0, 0], b.at ?? [0, 0, 0]], r: a.r }]) : undefined; }
  if (s.k === "loft") { const line = s.rings.map(middle), r = s.rings.map((g, i) => g.map((p) => far(p, line[i]))), R = r.flat().reduce((a, x) => a + x, 0) / r.flat().length; if (line.length < 2 || s.rings[0].length < 6 || r.some((g) => g.some((x) => abs(x - R) > 0.06 * R))) return undefined; const closed = line.length > 8 && far(line[0], line[line.length - 1]) < R * 0.6; return out([{ line: closed ? line.slice(0, -1) : line, r: R, closed }]); }
  if (s.k === "spin") { const c: V2 = [0, 1].map((k) => s.line.reduce((a, p) => a + p[k], 0) / s.line.length) as V2, r = s.line.map((p) => hypot(p[0] - c[0], p[1] - c[1])), R = r.reduce((a, x) => a + x, 0) / r.length; return s.line.length > 5 && c[0] > R * 1.5 && r.every((x) => abs(x - R) < 0.08 * R) ? out([{ line: circle(c[0], c[1]), r: R, closed: true }]) : undefined; }
  if (s.k === "cut") { const [a, b] = s.of; if (s.of.length !== 2 || a.k !== "rod" || b.k !== "rod" || a.at?.some((x) => x) || b.at?.some((x) => x) || a.turn?.some((x) => x) || b.turn?.some((x) => x)) return undefined; /* However flat the plain ring is, a rope or a chain is round. */ const t = a.r - b.r, lo = min(t, a.len), hi = max(t, a.len); return t > 0 && hi < lo * 12 && a.r > 2 * t ? out([{ line: circle((a.r + b.r) / 2), r: (lo / 2) * min(1.6, sqrt(hi / lo)), closed: true }]) : undefined; }
  if (s.k !== "join") return undefined; const l = s.of.map(barsIn); if (l.some((x) => !x)) return undefined;
  /* Bars that carry on from one another are one rope. */
  const one: Bar[] = []; for (const b of l.flatMap((x) => x!)) { const p = one[one.length - 1]; if (p && !p.closed && !b.closed && abs(p.r - b.r) < 0.05 * p.r && far(p.line[p.line.length - 1], b.line[0]) < 0.3 * b.r) p.line = [...p.line, ...b.line.slice(1)]; else one.push({ ...b, line: [...b.line] }); } for (const b of one) if (!b.closed && b.line.length > 8 && far(b.line[0], b.line[b.line.length - 1]) < 0.6 * b.r) { b.closed = true; b.line.pop(); } return out(one);
}
export type Slab = { /** Seen from its outside, about its middle. */ line: V2[]; t: number; on: Onto; square: boolean };
/** A flat piece as its outline and where its face is, if that's all it is. */
export function slabIn(s: Solid): Slab | undefined {
  const go = moved(s), out = (b: Slab): Slab => ({ ...b, on: (u, v, h) => go(b.on(u, v, h)) }), about = (line: V2[], t: number, on: Onto, square: boolean): Slab => { const x = line.map((p) => p[0]), y = line.map((p) => p[1]), c: V2 = [(min(...x) + max(...x)) / 2, (min(...y) + max(...y)) / 2]; return out({ line: line.map((p): V2 => [p[0] - c[0], p[1] - c[1]]), t, on: (u, v, h) => on(u + c[0], v + c[1], h), square }); };
  if (s.k === "box") { const [X, Y, Z] = s.size, t = min(X, Y, Z), k = t === Z ? 2 : t === X ? 0 : 1, [a, b] = k === 2 ? [Y, X] : k === 0 ? [Y, Z] : [X, Z], on: Onto = k === 2 ? (u, v, h) => [-v, u, h] : k === 0 ? (u, v, h) => [h, u, v] : (u, v, h) => [-u, h, v]; return about([[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]], t, on, true); }
  if (s.k === "plate" && !s.holes?.length) return about(s.line.map(([x, y]): V2 => [y, -x]), s.t, (u, v, h) => [-v, u, h + s.t / 2], false);
  if (s.k === "rod" && s.len < s.r && (s.r2 ?? s.r) > 0.85 * s.r) return about(circle(s.r).filter((_, i) => i % 2 === 0).map((p): V2 => [p[0], p[1]]), s.len, (u, v, h) => [-v, u, h], false);
  if (s.k === "join" && s.of.length === 1) { const b = slabIn(s.of[0]); return b && out(b); } return undefined;
}

// ---- along a line ----
const longOf = (b: Bar) => b.line.reduce((a, p, i) => (i ? a + far(p, b.line[i - 1]) : a), 0) + (b.closed ? far(b.line[0], b.line[b.line.length - 1]) : 0);
/** `n` even steps along it, with two directions square to it at each that turn as little as they can. `slip`: how far they've turned when it meets its own start again. */
function walk(b: Bar, n: number): { p: Vec; s: Vec; u: Vec }[] & { slip?: number } {
  const l = b.closed ? [...b.line, b.line[0]] : b.line, cum = [0]; l.forEach((p, i) => { if (i) cum.push(cum[i - 1] + far(p, l[i - 1])); }); const L = cum[cum.length - 1]; let j = 0; const at: Vec[] = Array.from({ length: b.closed ? n : n + 1 }, (_, i) => { const s = (L * i) / n; while (j < l.length - 2 && cum[j + 1] < s) j++; return add(l[j], sub(l[j + 1], l[j]), clamp((s - cum[j]) / (cum[j + 1] - cum[j] || 1), 0, 1)); }), N = at.length, way = (i: number) => unit(sub(at[i < N - 1 ? i + 1 : b.closed ? 0 : i], at[i ? i - 1 : b.closed ? N - 1 : 0]));
  let s: Vec = [1, 0, 0]; const out: ReturnType<typeof walk> = at.map((p, i) => { const t = way(i); if (!i) s = abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]; const d = dot(s, t); s = unit(add(s, t, -d)); return { p, s, u: cross(t, s) }; }); if (b.closed) { const t = way(0), e = unit(add(s, t, -dot(s, t))); out.slip = Math.atan2(dot(e, out[0].u), dot(e, out[0].s)); } return out;
}
/** Three strands laid round one another, as much rope as the plain bar. False when it's too long to show them. */
export function laid(m: Mesh, b: Bar, most = 14000): boolean {
  const d = 2 * b.r, L = longOf(b); let lay = 3.5 * d, per = 8, sides = 6; const cost = () => (L / lay) * 3 * per * sides * 2; if (cost() > most) { per = 6; sides = 5; } if (cost() > most) lay *= min(2.2, cost() / most); if (cost() > most * 1.02 || L < 1.5 * d) return false;
  const turns = b.closed ? max(1, round(L / lay)) : L / lay, n = max(4, ceil(turns * per)), w = walk(b, n); for (let k = 0; k < 3; k++) sweep(m, w.map((q, i) => { const a = TAU * (k / 3 + (turns * i) / n) - ((w.slip ?? 0) * i) / n, o = add(add([0, 0, 0], q.s, cos(a)), q.u, sin(a)); return { p: add(q.p, o, 0.221 * d), n: o }; }), { wide: 0.558 * d, thick: 0.558 * d, sides, closed: b.closed }); return true;
}
/** A strip of surface that follows a line: up is along it. */
const beside = (b: Bar): Onto & { long: number } => { const L = longOf(b), n = clamp(ceil(L / max(2, b.r)), 4, 400), w = walk({ ...b, closed: false }, n); return Object.assign((u: number, v: number, h: number): Vec => { const f = clamp((v / L + 0.5) * n, 0, n), i = min(n - 1, Math.floor(f)), g = f - i, a = w[i], c = w[i + 1], mix = (x: Vec, y: Vec): Vec => add(x, sub(y, x), g); return add(add(mix(a.p, c.p), mix(a.u, c.u), u), mix(a.s, c.s), h); }, { long: L }); };

// ---- anybody's piece ----
const ROPE = /\b(?:ropes?|cords?|twines?|strings?|yarns?|tethers?|lanyards?|lashings?|rigging|bindings?|draw ?strings?|pull ?cords?|straps?|leash(?:es)?|slings?|lines?|handles?|loops?|hangers?)$/i, NOT = /\b(?:power|mains|usb|electric(?:al)?|extension|charging|data|led|lights?|bungee|elastic|shock|bow ?string|guitar|violin|fishing|dental|hair|wicks?|bike|bicycle|drive|roller|timing|cam|saw|motor|gear)\b/i, CHAIN = /\bchains?$/i, BRAID = /\b(?:braid|plait)(?:s|ed)?\b/i, METAL = new Set(["steel", "aluminium", "brass", "copper"]);
/** A chain that closes on itself needs nothing at its ends. */
const x_ = (p: Piece) => p.shape === "ring";
/** What the list and the steps say about it besides what the plain rules do, kept apart from what the piece had to say already. */
const had = new WeakMap<Piece, { more?: Piece["more"] }>();
const tell = (p: Piece, more: NonNullable<Piece["more"]>) => { if (!had.has(p)) had.set(p, { more: p.more }); const was = had.get(p)!.more; p.more = (k) => { was?.(k); more(k); }; };
/** Gives every piece the look its name says. `plain`: how each copy is drawn now. `bitten`: copies that something has been cut out of: a rope or a chain only gives way there, but a flat piece stays as it is. Gives back a drawing for each copy that changed. */
export function dress(l: { pieces: Piece[]; copies: { p: number; by?: string }[] }, plain: Bitty[][], bitten: (n: number) => boolean = () => false): (Bitty[] | undefined)[] {
  const metres = new Map<Piece, { long: number; links: number; wide: number; n: number }>(), done = new Set<Piece>();
  return l.copies.map((c, n) => {
    const p = l.pieces[c.p], was = plain[n], name = p.name.trim(), low = name.toLowerCase(); if (!was?.length || p.soft && !done.has(p) || p.own || p.shape === "bought" || p.shape === "hole" || p.shape === "slot") return undefined;
    const not = NOT.test(low), chained = !not && CHAIN.test(low) && (METAL.has(p.of) || p.of === "printed plastic" || p.of === "rope"), braided = !not && BRAID.test(low), roped = !not && !chained && ((p.of === "rope" && (p.shape === "cord" || p.shape === "ring" || p.shape === "rod" || ROPE.test(low))) || (["cloth", "leather"].includes(p.of) && /\b(?:rope|cord|twine|string|yarn)s?$/i.test(low)));
    /* Nobody glues a rope into a hole. */
    if ((chained || roped) && p.shape !== "ring") { const through = ["around", "through", "socket", "in"].includes(c.by ?? ""); p.held ??= chained ? { fix: "linked on", how: "Put an eye bolt or a ring where each end goes, join the last link to it with a quick link, and screw its sleeve shut." } : through ? { fix: "knotted", how: "Thread it through its hole and tie a figure of eight behind, too big to pull back." } : { fix: "tied", how: "Tie it on with a bowline, and pull hard on it once before you trust it." }; if (chained && p.of === "rope") p.of = "steel"; }
    if (chained || roped || braided) {
      const bars = was.map((b) => barsIn(b.s)); if (bars.some((b) => !b?.length)) return undefined; const total = bars.reduce((a, b) => a + b!.length, 0), each = 14000 / Math.sqrt(total); let changed = false;
      const out = was.map((b, i): Bitty => {
        const m: Mesh = { p: [], t: [] }; for (const x of bars[i]!) {
          const L = longOf(x); if (chained) { let w = max(4, 3.2 * x.r); const most = 2.6 * each, links = L / (w * 1.01); if (links * 150 > most) w *= min(2, (links * 150) / most); if (L < 1.4 * w || (L / (w * 1.01)) * 150 > most * 1.05) { m.p.length = 0; break; } const g = chain(x.closed ? [...x.line, x.line[0]] : x.line, 1.45 * w, w, clamp(0.22 * w, 0.8, 12), { most, closed: x.closed }), q = g.solid as unknown as Mesh, at = m.p.length / 3; for (const v of q.p) m.p.push(v); for (const v of q.t) m.t.push(v + at); const e = metres.get(p) ?? { long: 0, links: 0, wide: w, n: 0 }; e.n++; e.long += L; e.links += g.links; metres.set(p, e); }
          else if (braided && x.r >= 1.5 && !x.closed) { const on = beside(x), g = lace(plait(on.long, 2 * x.r, 3, { thick: 1.1 * x.r, kind: "" }), { on, most: each }), q = [...g.solids.values()][0] as unknown as Mesh | undefined; if (!q) return b; const at = m.p.length / 3; for (const v of q.p) m.p.push(v); for (const v of q.t) m.t.push(v + at); }
          else if (x.r < 1.25 || !laid(m, x, each)) { m.p.length = 0; break; }
        }
        if (!m.p.length) return b; changed = true; return { ...b, s: solidOf(m) };
      });
      if (chained && changed) { done.add(p); tell(p, (k) => { const e = metres.get(p); if (e) k.extra(`${p.of === "steel" ? "Steel" : p.of === "brass" ? "Brass" : p.of === "rope" ? "Steel" : name} chain, ${round(e.wide)} mm links, ${Math.ceil((e.long / 1000) * 10.5) / 10} m`, 1, max(2, round((e.long / 1000) * (1 + e.wide * 0.15) * 10) / 10), `for the ${low}`); if (e && !x_(p)) k.extra(`Quick links, ${round(clamp(e.wide * 0.3, 3, 12))} mm`, 2 * e.n, 1.2, `at the ends of the ${low}`); }); } return changed ? out : undefined;
    }
    const look = not || bitten(n) ? undefined : lookOf(low); if (!look || !["weave", "net", "web", "knit", "mail"].includes(look) || was.length !== 1) return undefined; const slab = slabIn(was[0].s); if (!slab) return undefined; const x = slab.line.map((q) => q[0]), y = slab.line.map((q) => q[1]), a = max(...x) - min(...x), b = max(...y) - min(...y); if (min(a, b) < 25 || slab.t > 0.4 * min(a, b) || ((look === "knit" || look === "mail") && !slab.square)) return undefined;
    if (look === "weave" && ["rubber", "foam", "cork", "clear plastic", "printed plastic"].includes(p.of) && /\bmat$/i.test(low)) return undefined;
    /* Something thick is a frame with threads across it. They lie on its top. */
    const thick = slab.t > 7 && (look === "weave" || look === "net"), made = woven(look, p.of, a, b, { on: (u, v, h) => slab.on(u, v, h + (thick ? slab.t / 2 : 0)), name: low, coarse: 26, most: 26000, ...(look === "weave" || look === "net" ? { within: slab.line, edge: thick ? slab.t : 0 } : {}) }); if (!made.bits.length) return undefined;
    if (!done.has(p)) { done.add(p); p.of = threadOf(p.of, low); p.soft = true; /* A blanket only lies there. */ if (look !== "knit") p.held ??= made.held; const how = p.held?.how; tell(p, (k) => { made.more(k, p.id, low); if (look !== "knit" && how && !/tuck/i.test(how)) k.step(`Fix the ${low} on`, how, [p.id]); }); } return [{ ...was[0], s: made.bits[0].s }];
  });
}
