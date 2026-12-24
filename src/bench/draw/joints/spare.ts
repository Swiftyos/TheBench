// Which joints nobody needs. Two pieces that are both held to the same neighbour, right beside where they meet, want nothing of their own there, as long as neither of them gets any easier to twist off: a table's top is held by the rails, and not by the legs.
import { add, dot, mul, sub, type Vec } from "../../sim/engine";
import type { Kind } from "./fixings";
import { clamp, HARDS, hypot, key, max, min, type All, type One } from "./look";
import type { Want } from "./search";
import type { Spot } from "../../lab/any/meets";

/** What one of each holds, as mm² of well-glued long grain at 1 N/mm². Round numbers for softwood, about a quarter of what breaks them. */
const EACH: Record<Kind, number> = { screw: 700, round: 600, tapped: 2500, pocket: 600, angle: 450, pin: 60, dowel: 1200, bolt: 3000, rivet: 800 };
/** How far a point is from a flat place where two meet. */
export const near = (p: Vec, q: Spot) => { const d = sub(p, q.at); return hypot(max(0, Math.abs(dot(d, q.u)) - q.hu), max(0, Math.abs(dot(d, q.v)) - q.hv), dot(d, q.n)); };

/** What a joint is between, so all of its sort are made alike. */
export const named = (w: Want) => [w.n.name, w.h.name].sort().join("|") + (w.way.dry ? "|dry" : "");
/** Marks the ones that can go, and gives back who holds whom once they have. */
export function spare({ T, met, next, faces, areaOf, between, load }: All, wants: Want[]): (a: One, b: One) => boolean {
  const pair = new Map(wants.filter((w) => !w.pivot).map((w) => [key(w.n.n, w.h.n), w])), strong = (a: One, b: One) => { const w = pair.get(key(a.n, b.n)); return w ? !w.gone && (!!w.best || w.plain <= 0.2) : HARDS.has(a.fam) && HARDS.has(b.fam) && between(a, b) === undefined && met.has(key(a.n, b.n)); };
  /** What a joint holds altogether. A piece's end grain hardly takes glue, and a wide top isn't glued at all. */
  const worth = (a: One, b: One) => { const w = pair.get(key(a.n, b.n)), A = areaOf(a, b); return !w ? A : A * (w.way.dry ? (w.best ? 0 : 0.3) : w.plain >= 1 ? 0.15 : 1 - 0.8 * min(1, w.plain)) + (w.best ? w.best.at.length * EACH[w.best.kind] : 0); };
  /** How hard a piece is to twist off what holds it, round each of its own three ways: the wider apart the places the better, as with a wheel's weight. N·mm. */
  const grip = (o: One): number[] => {
    const l = next[o.n].flatMap((h) => (!strong(o, h) ? [] : ((A) => faces(o, h).map((q) => ({ q, m: (worth(o, h) * q.area) / A })))(max(1, faces(o, h).reduce((s, q) => s + q.area, 0))))), m = l.reduce((s, y) => s + y.m, 0); if (!m) return [0, 0, 0]; const c = l.reduce((s, y) => add(s, mul(y.q.at, y.m / m)), [0, 0, 0] as Vec);
    return o.ax.map(({ u: a }) => { const I = l.reduce((s, { q, m: w }) => { const d = sub(q.at, c); return s + w * (dot(d, d) - dot(d, a) ** 2 + (q.hv ** 2 * dot(q.u, a) ** 2 + q.hu ** 2 * dot(q.v, a) ** 2 + (q.hu ** 2 + q.hv ** 2) * dot(q.n, a) ** 2) / 3); }, 0); return 0.58 * Math.sqrt(I * m); });
  };
  /** What a push at its far end does to it, N·mm: somebody leaning on the whole, or picking it up by one end. */
  const push = 9.81 * (0.15 * min(load, 100) + 0.5 * T.reduce((s, o) => s + o.kg, 0)), need = (o: One): number[] => { const l = next[o.n].filter((h) => strong(o, h)).flatMap((h) => faces(o, h)), A = l.reduce((s, q) => s + q.area, 0), c = l.reduce((s, q) => add(s, mul(q.at, q.area / max(1, A))), [0, 0, 0] as Vec), far = o.ax.map(({ u, s }) => Math.abs(dot(sub(o.mid, c), u)) + s / 2); return o.ax.map((_, k) => push * hypot(...far.filter((_v, j) => j !== k))); };
  const beside = (w: Want) => { const q = faces(w.n, w.h)[0], R = clamp(0.35 * min(w.n.big, w.h.big), 60, 260), [L, hl] = q.hu >= q.hv ? [q.u, q.hu] : [q.v, q.hv], both = next[w.n.n].filter((c) => next[w.h.n].includes(c) && strong(w.n, c) && strong(w.h, c)); return (hl > 75 ? [0, 0.9, -0.9] : [0]).every((k) => { const p = add(q.at, mul(L, k * hl)); return both.some((c) => faces(w.n, c).some((y) => near(p, y) < R) && faces(w.h, c).some((y) => near(p, y) < R)); }); }, dropped: Want[] = [];
  // All the joints between pieces of the same names go together, or none of them, so all four corners of a table are made alike. The one that's missed least goes first.
  const sets = new Map<string, Want[]>(); for (const w of pair.values()) if (w.best && !w.head) { const k = named(w); sets.set(k, [...(sets.get(k) ?? []), w]); }
  for (;;) {
    const l = [...sets].flatMap(([k, l]) => {
      const ones = [...new Set(l.flatMap((w) => [w.n, w.h]))], had = ones.map((o) => grip(o)); let worst = 0; for (const w of l) w.gone = true;
      const ok = l.every(beside) && /* Whatever leant on these before still has to be held. */ dropped.every(beside) && ones.every((o, i) => { const now = grip(o), asks = need(o); return had[i].every((v, a) => { const lost = 1 - now[a] / max(1, v); worst = max(worst, lost); return lost <= 0.4 || now[a] >= 2 * asks[a]; }); });
      for (const w of l) delete w.gone; return ok ? [{ k, l, q: l.reduce((s, w) => s + w.best!.cost + (w.way.dry ? 0.15 : 0), 0) / l.length - worst }] : [];
    }).sort((p, q) => q.q - p.q)[0]; if (!l) break; for (const w of l.l) { w.gone = true; dropped.push(w); } sets.delete(l.k);
  }
  return strong;
}
