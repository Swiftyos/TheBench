// One way of putting things together inside another: the pot that hangs, the tank on a stand, the box on a cart. The outer way keeps its own pieces and says how much room the rest has. The inner one sets those out as if they stood on the floor by themselves, and it's all lifted to where it goes.
import { Table, type Piece, type Seat, type Vec, type Way } from "./way";

/** Sets some of the pieces out by another way, in a space this big, with the middle of its floor at `at`. Comes back with how high it reached, and the pieces it placed, the ones it added too. Nothing of the outer way's is touched. */
export function nest(t: Table, way: Way, only: Piece[], W: Vec, at: Vec = [0, 0, 0]): { top: number; placed: Piece[] } {
  const all = [...t.pieces], others = all.filter((p) => !only.includes(p)), was = others.map((p) => p.n), roles = new Map(only.map((p) => [p, p.role])); for (const p of others) p.n = 0;
  // What it stood on may belong to the outer way, so the first of these is the ground for the rest.
  const on = new Map(only.map((p) => [p, p.on])); for (const p of only) { const h = t.host(p); if (h && !only.includes(h)) p.on = p === only[0] ? -1 : t.pieces.indexOf(only[0]); const n = p.name.toLowerCase().replace(/\s+\d+$/, ""); p.role = way.roles.find((r) => r.words.test(n) && !r.not?.test(n))?.id; }
  const inner = new Table({ ...t.idea, way: way.id, W }, t.pieces, t["again"]); way.set(inner); others.forEach((p, i) => { p.n = was[i]; }); for (const p of only) { p.on = on.get(p)!; if (!inner.placed(p)) p.role = roles.get(p); }
  const move = (s: Seat): Seat => ({ ...s, at: s.at.map((v, a) => v + at[a]) as Vec }); let top = at[2]; const placed: Piece[] = [];
  for (const [i, seats] of inner.seats) { t.seats.set(i, seats.map(move)); placed.push(t.pieces[i]); for (const s of seats) if (!s.tip) top = Math.max(top, at[2] + s.at[2] + s.size![2] / 2); }
  for (const m of inner.motions) t.motions.push({ ...m, at: m.at.map((v, a) => v + at[a]) as Vec }); for (const x of inner.said) t.say(x); return { top, placed };
}
