// In what order a design comes apart, with room for the tool each time: the page's side of engine/src/apart.rs. Backwards, that's the order to build it. Lengths in mm.
import { Engine, type Mat, type Vec } from "./engine";
import { gaps, type Tree } from "./touch";
/** One piece where it stands. A soft one bends: a cord, a cloth, a cable, a belt. It's never in the way, and it can be drawn out by any bit of it that sees out, or slipped off the end of what it's round. A closed loop on a shaft that's held at both ends stays there until something of that comes away. */
export type Part = { id: string; trees: Tree[]; R: Mat; t: Vec; soft?: boolean };
/** Round bars from the head outwards, then the room its arm needs: how far it reaches, how far out it starts, how thick it is, and how far it must turn. */
export type Tool = { stem: [r: number, long: number][]; swing?: { r: number; from: number; long: number; deg: number; /** The middle of it is open this far out: a spanner's jaws, with a rod sticking out of the nut. */ hub?: number } };
/** What joins some parts. `fixings` are its own screws and nuts, which are parts too. They come out along `out`, and only what's beyond their heads counts as in their way. A strap or a cable tie that's opened goes in here too: a soft part drawn as a closed loop never opens otherwise. */
export type Tie = { id: string; holds: string[]; fixings: string[]; undo: "hand" | "tool" | "never"; spots: { at: Vec; out: Vec }[]; tool?: Tool; nuts?: { at: Vec; out: Vec }[]; nutTool?: Tool };
/** These parts go this way, this far. Twice running with the same parts is one thing going round a corner: it's out after the second. Several parts together come off as one, and the moves after it take them apart by themselves. What's undone first comes with where the tool comes from. */
export type Move = { parts: string[]; way: Vec; far: number; undo: { tie: string; from: Vec }[] };
export type Apart = { moves: Move[]; stuck?: { parts: string[]; by: { /** The one that's stuck. */ part: string; /** What's in its way. */ blocks: string; way: Vec }[]; says: string } };
/** `hair`: how far parts may be drawn into each other and still slide, 0.15 if it's left out. */
export type How = { hair?: number };
/** Room for two fingers and a thumb round something small, for a tie that's undone by hand and has no `tool` of its own. */
export const FINGERS: Tool = { stem: [[10, 40]] };

const tool = (t?: Tool): number[] => (t ? [1, t.stem.length, ...t.stem.flat(), ...(t.swing ? [1, t.swing.r, t.swing.from, t.swing.long, t.swing.deg, t.swing.hub ?? 0] : [0])] : [0]), spots = (l: Tie["spots"] = []) => [l.length, ...l.flatMap((s) => [...s.at, ...s.out])];
const some = (l: string[]) => { const u = [...new Set(l)].map((s) => `the ${s}`), k = u.length > 4 ? [...u.slice(0, 3), `${u.length - 3} more`] : u; return k.length > 1 ? `${k.slice(0, -1).join(", ")} and ${k.at(-1)}` : (k[0] ?? "something"); }, are = (l: string[]) => (new Set(l).size > 1 ? "are" : "is"), big = (s: string) => s[0].toUpperCase() + s.slice(1);
function ask(parts: Part[], ties: Tie[], want: string | undefined, how: How): Apart {
  const e = Engine.now; if (!e) throw new Error("The physics engine isn't loaded yet."); if (!parts.length) return { moves: [] };
  const at = new Map(parts.map((p, i) => [p.id, i])), of = (id: string) => { const i = at.get(id); if (i === undefined) throw new Error(`There's no part called ${id}.`); return i; }, lot = (l: string[]) => [l.length, ...l.map(of)]; if (at.size < parts.length) throw new Error("Two parts have the same name.");
  // Asking anything about all of them at once puts every shape in the engine and keeps it there.
  gaps(parts, [[0, 0, 0]]);
  const l = Float64Array.from([how.hair ?? 0.15, want === undefined ? -1 : of(want), parts.length, ...parts.flatMap((p) => [...p.R, ...p.t, p.soft ? 1 : 0, p.trees.length, ...p.trees.map((t) => t.kept.id)]), ties.length, ...ties.flatMap((t) => [...lot(t.holds), ...lot(t.fixings), t.undo === "never" ? 1 : 0, ...spots(t.spots), ...tool(t.tool ?? (t.undo === "hand" ? FINGERS : undefined)), ...spots(t.nuts), ...tool(t.nutTool)]), 7]);
  const o = e.lend([l], (p) => e.out((e.x as unknown as { apart_run(p: number, n: number): number }).apart_run(p, l.length))); let i = 0; const n = () => o[i++], v = (): Vec => [n(), n(), n()], many = <T>(f: () => T): T[] => Array.from({ length: n() }, f), part = () => parts[n()].id;
  const moves = many((): Move => ({ parts: many(part), way: v(), far: n(), undo: many(() => ({ tie: ties[n()].id, from: v() })) })); if (!n()) return { moves };
  const stuck = many(part), by = many(() => ({ part: part(), blocks: part(), way: v() })), why = n(), who = n(), them = many(part), glue = many(() => ties[n()]), t = ties[who], p = parts[who]?.id;
  const for_good = glue.filter((g) => g.holds.some((h) => them.includes(h))).slice(0, 2).map((g) => ` ${big(some(g.holds))} are joined for good.`).join("");
  const says = why === 0 ? `The ${t.id} can't be undone: ${some(them)} ${are(them)} in the way of the ${t.undo === "hand" ? "hand" : "tool"}.` : why === 1 ? `The ${p} can't come out: ${some(them)} ${are(them)} in the way.${for_good || (parts[who]?.soft ? "" : " Only straight moves were tried: it may still turn or tilt out.")}` : why === 4 ? `The ${t.id} can be undone, but not taken out: ${some(them)} ${are(them)} in the way.` : why === 2 ? `The ${p} is drawn into ${some(them)}, so they can't come apart.` : `The ${p} is joined to ${some(them)} for good.`;
  return { moves, stuck: { parts: stuck, by, says } };
}
/** The order a design comes apart in, as far as it does, and what's stuck if it isn't all the way. */
export const apart = (parts: Part[], ties: Tie[], how: How = {}): Apart => ask(parts, ties, undefined, how);
/** The shortest way to get one part out later, by itself: a battery, a belt. Every lot moved counts one, and so does every screw. Or why it can't be done. */
export const out = (parts: Part[], ties: Tie[], want: string, how: How = {}): Apart => ask(parts, ties, want, how);
