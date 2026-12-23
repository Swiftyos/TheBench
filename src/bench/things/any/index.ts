// Every way of putting things together, and the one call that uses them: an idea with its named parts in, everything sized and laid out for good.
import { tidy, type Piece, type Shape, type Whole } from "../pieces";
import { compose } from "../words";
import { stand } from "./stand";
import { Table, type Idea, type Role, type Vec, type Way, type WayId } from "./way";

/** Those that are written. The rest are left to the plain rules for one piece on another. */
export const LAID: Partial<Record<WayId, Way>> = { stand };
/** Which job a piece does, going by its name. `undefined` when only somebody who knows can say. */
export function roleOf(p: Piece, roles: Role[]): string | undefined { if (p.role) return p.role; const n = p.name.toLowerCase().replace(/\s+\d+$/, ""); return roles.find((r) => r.words.test(n) && !r.not?.test(n))?.id; }
/** Lays the whole thing out by the way it goes together. What has no job in it is put on afterwards, by the plain rules. */
export function arrange(w: Whole, idea: Idea): Whole {
  const way = LAID[idea.way]; if (!way || !w.pieces.length) return w; const start = w.pieces.map((p) => { const role = roleOf(p, way.roles); return role ? { ...p, role } : p; });
  return { ...w, set: (again) => { const t = new Table(idea, start.map((p) => ({ ...p, size: [...p.size] as Vec })), again); way.set(t); return t.done(); } };
}
/** Everything about an idea, worked out from what's been said. The dictionary goes first, then the way it goes together, then the dictionary again for whatever sits on the main pieces, now that they have their real sizes. */
export function wholeOf(idea: Idea, shapes: Record<string, Shape> = {}): Whole & { unknown: string[] } {
  const rough = { of: idea.of, deep: idea.W[0], wide: idea.W[1], tall: idea.W[2], parts: idea.parts }, first = compose(rough, shapes), w = arrange(tidy(first.said), idea); if (!w.set) return { ...w, unknown: first.unknown };
  const s = w.set(new Map()), main = new Map<string, Vec>(); for (const [i, seats] of s.seats) if (seats[0].size) main.set(s.pieces[i].id, seats[0].size); return { ...arrange(tidy(compose(rough, shapes, main).said), idea), unknown: first.unknown };
}
export { Table, type Idea, type Way, type WayId };
