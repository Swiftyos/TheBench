// One piece of a design made from scratch: what it is now, and what became of it when somebody changed it. The page's buttons, the change job and the tool server all go through here, so a change means the same whoever makes it.
import { chosen } from "../things/any/family";
import { couldBe, howMany, look, move, numbered, putIn, resize, restuff, takeOut, type Edited, type Seen, type Size } from "../things/any/edit";
import type { Idea } from "../things/any/way";
import type { Of, Side, Spot } from "../things/pieces";
import type { Named } from "../things/words";
import { fromScratch, knobs, type Plan } from "./plan";

/** The idea as it stands: what's kept of it, with today's settings filled in and a number for every part. */
export const ideaOf = (p: Plan): Idea => numbered(chosen(p.made!, Object.fromEntries(knobs(p).map((k) => [k.key, k.now]))));
const seen = new WeakMap<Plan, Map<string, Seen>>();
/** Every piece of it by its number, which is `Item.piece` on what gets built. Nothing for a design that isn't made piece by piece, or one that can't be laid out. */
export function piecesOf(p: Plan): Map<string, Seen> { const had = seen.get(p); if (had) return had; let all = new Map<string, Seen>(); if (fromScratch(p)) try { all = look(ideaOf(p)); } catch { /* Building it says why. */ } seen.set(p, all); return all; }

/** The plan it came to, or the very same plan when nothing could be done, and what to tell the person either way. */
export type Turned = { plan: Plan; says: string };
/** Changes the idea behind a plan. The settings go on top of an idea every time, so what they decide (how big it all is, how many hooks) is left as it was kept. */
export function onIdea(p: Plan, how: (idea: Idea) => Edited): Turned {
  if (!fromScratch(p)) return { plan: p, says: "This one is changed by its settings, not piece by piece." }; const now = ideaOf(p), e = how(now); if (e.idea === now) return { plan: p, says: e.says };
  const made = p.made!, kept = new Map(made.parts.map((x, i) => [x.id ?? `p${i + 1}`, x.count])), parts = e.idea.parts.map((x): Named => { if (!kept.has(x.id!)) return x; const { count: _, ...rest } = x, n = kept.get(x.id!); return n === undefined ? rest : { ...rest, count: n }; }), here = new Set(parts.map((x) => x.id)), stays = (key: string) => !key.startsWith("n-") || here.has(key.slice(2));
  return { plan: { ...p, made: { ...made, parts, next: e.idea.next }, tune: Object.fromEntries(Object.entries(p.tune).filter(([k]) => stays(k))), locked: p.locked.filter(stays) }, says: e.says };
}
/** Bigger or smaller by a share of itself, or to an exact size. */
export const sizePiece = (p: Plan, id: string, to: number | Size): Turned => onIdea(p, (i) => resize(i, id, to));
export const stuffPiece = (p: Plan, id: string, of: Of): Turned => onIdea(p, (i) => restuff(i, id, of));
export const dropPiece = (p: Plan, id: string): Turned => onIdea(p, (i) => takeOut(i, id));
/** Somewhere else. `on` is the number of the piece it goes on. */
export const movePiece = (p: Plan, id: string, to: { on?: string; side?: Side; spot?: Spot }): Turned => onIdea(p, (i) => move(i, id, to));
/** That many of them. It's written into the idea, so a setting that said otherwise goes. */
export function countPiece(p: Plan, id: string, n: number): Turned {
  let to: number | undefined; const t = onIdea(p, (i) => { const e = howMany(i, id, n); to = e.idea.parts.find((x) => x.id === id)?.count; return e; }), key = `n-${id}`; if (t.plan === p || to === undefined || !t.plan.made) return t;
  const { [key]: _, ...tune } = t.plan.tune; return { says: t.says, plan: { ...t.plan, tune, locked: t.plan.locked.filter((k) => k !== key), made: { ...t.plan.made, parts: t.plan.made.parts.map((x) => (x.id === id ? { ...x, count: to } : x)) } } };
}
/** One more piece, by its name. `id` is the number it got. */
export function addPiece(p: Plan, part: Omit<Named, "id">): Turned & { id?: string } { let id: string | undefined; const t = onIdea(p, (i) => { const e = putIn(i, part); id = e.id; return e; }); return t.plan === p ? t : { ...t, id }; }
/** What weighs on it, once somebody has said. Nothing at all is an answer too. */
export function loaded(p: Plan, kg: number, says: string): Plan { if (!p.made) return p; const { bears: old, ...made } = p.made, { load: _, ...tune } = p.tune; return { ...p, made: kg > 0 ? { ...made, bears: { kg, says, ...(old?.always && old.says === says ? { always: true } : {}) } } : made, tune, locked: p.locked.filter((k) => k !== "load") }; }
/** What else this piece could be made of, the likeliest first. */
export const othersFor = (p: Plan, id: string): Of[] => { const s = piecesOf(p).get(id); return s ? couldBe(s).filter((o) => o !== s.of) : []; };
