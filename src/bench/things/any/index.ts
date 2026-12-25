// Every way of putting things together, and the one call that uses them: an idea with its named parts in, everything sized and laid out for good.
import { tidy, type Piece, type Shape, type Whole } from "../pieces";
import { compose } from "../words";
import { casing } from "./case";
import { holder } from "./holder";
import { net } from "./net";
import { panel } from "./panel";
import { hanging } from "./hanging";
import { shelter } from "./shelter";
import { stand } from "./stand";
import { figure } from "./figure";
import { wired } from "./rules";
import { vessel } from "./vessel";
import { table } from "./table";
import { spinner } from "./spinner";
import { vehicle } from "./vehicle";
import { tube } from "./tube";
import { scene } from "./scene";
import { sheet } from "./sheet";
import { lever } from "./lever";
import { track } from "./track";
import { tool } from "./tool";
import { worn } from "./worn";
import { Table, type Idea, type Role, type Vec, type Way, type WayId } from "./way";

/** Those that are written. The rest are left to the plain rules for one piece on another. */
export const LAID: Partial<Record<WayId, Way>> = { stand, spinner, case: casing, panel, holder, vehicle, tube, lever, table, shelter, vessel, hanging, net, sheet, scene, track, tool, worn, figure };
/** Which job a piece does, going by its name. `undefined` when only somebody who knows can say. */
export function roleOf(p: Piece, roles: Role[]): string | undefined { if (p.role) return p.role; const n = p.name.toLowerCase().replace(/\s+\d+$/, ""); return roles.find((r) => r.words.test(n) && !r.not?.test(n))?.id; }
/** Lays the whole thing out by the way it goes together. What has no job in it is put on afterwards, by the plain rules. */
export function arrange(w: Whole, idea: Idea): Whole {
  const way = LAID[idea.way]; if (!way || !w.pieces.length) return w; const start = w.pieces.map((p) => { const role = roleOf(p, way.roles); return role ? { ...p, role } : p; });
  return { ...w, set: (again) => { const t = new Table(idea, start.map((p) => ({ ...p, size: [...p.size] as Vec })), again); way.set(t); return t.done(); } };
}
/** Everything about an idea, worked out from what's been said. The dictionary goes first, then the way it goes together, then the dictionary again for whatever sits on the main pieces, now that they have their real sizes. */
export function wholeOf(idea: Idea, shapes: Record<string, Shape> = {}): Whole & { unknown: string[] } {
  const rough = { of: idea.of, deep: idea.W[0], wide: idea.W[1], tall: idea.W[2], parts: idea.parts }, first = compose(rough, shapes), w = wired(tidy(first.said), idea, arrange); const told = <K extends "stuck" | "shift">(k: K) => { const l = idea.parts.flatMap((p, i) => (p[k] ? [[p.id ?? `p${i + 1}`, p[k]]] : [])); return l.length ? { [k]: Object.fromEntries(l) } : {}; }, settled = { ...told("stuck"), ...told("shift") }; if (!w.set) return { ...w, ...settled, unknown: first.unknown };
  const s = w.set(new Map()), main = new Map<string, Vec>(); for (const [i, seats] of s.seats) if (seats[0].size) main.set(s.pieces[i].id, seats[0].size); return { ...wired(tidy(compose(rough, shapes, main).said), idea, arrange), ...settled, unknown: first.unknown };
}
export { Table, type Idea, type Way, type WayId };
