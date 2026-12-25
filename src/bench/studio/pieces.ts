// One piece of a design made from scratch: what it is now, and what became of it when somebody changed it. The page's buttons, the change job and the tool server all go through here, so a change means the same whoever makes it.
import { drawnOf, slotId } from "../draw/idea";
import { isMaterial, MATERIALS, type Material } from "../materials";
import { chosen } from "../things/any/family";
import { are, became, couldBe, howMany, knock, look, move, named, nudge, numbered, putIn, reform, repart, resize, restuff, sizeSays, stickOn, takeOut, type Edited, type Seen, type Size } from "../things/any/edit";
import type { Stuck } from "../things/any/stuck";
import type { Idea } from "../things/any/way";
import type { Vec } from "../sim/engine";
import { OF, type Of, type Shape, type Side, type Spot } from "../things/pieces";
import type { Named } from "../things/words";
import { fromScratch, knobs, turn, type Plan } from "./plan";
import { beside, drawnPieces, drawnStuff, isDrawn, leftOut, reinsOf, scaled, solve, written, type Drew } from "./redraw";

/** The idea as it stands: what's kept of it, with today's settings filled in and a number for every part. */
export const ideaOf = (p: Plan): Idea => numbered(chosen(p.made!, Object.fromEntries(knobs(p).map((k) => [k.key, k.now]))));
/** The same for one that was drawn, and nothing for any other. */
export const drewOf = (p: Plan): Drew | undefined => { if (!fromScratch(p) || !isDrawn(p.made!)) return; const i = ideaOf(p); return isDrawn(i) ? i : undefined; };
const seen = new WeakMap<Plan, Map<string, Seen>>();
/** Every piece of it by its number, which is `Item.piece` on what gets built. Nothing for a design that isn't made piece by piece, or one that can't be laid out. */
export function piecesOf(p: Plan): Map<string, Seen> { const had = seen.get(p); if (had) return had; let all = new Map<string, Seen>(); if (fromScratch(p)) try { const i = ideaOf(p); all = isDrawn(i) ? drawnPieces(i) : look(i); } catch { /* Building it says why. */ } seen.set(p, all); return all; }

/** The plan it came to, or the very same plan when nothing could be done, and what to tell the person either way. */
export type Turned = { plan: Plan; says: string; /** No number in the drawing does that, so the drawing itself would have to change, which is for whoever drew it. */ redraw?: true };
/** Changes the idea behind a plan. The settings go on top of an idea every time, so what they decide (how big it all is, how many hooks) is left as it was kept. */
export function onIdea(p: Plan, how: (idea: Idea) => Edited): Turned {
  if (!fromScratch(p)) return { plan: p, says: "This one is changed by its settings, not piece by piece." }; if (isDrawn(p.made!)) return { plan: p, says: "The drawing decides that.", redraw: true }; const now = ideaOf(p), e = how(now); if (e.idea === now) return { plan: p, says: e.says };
  const made = p.made!, kept = new Map(made.parts.map((x, i) => [x.id ?? `p${i + 1}`, x.count])), parts = e.idea.parts.map((x): Named => { if (!kept.has(x.id!)) return x; const { count: _, ...rest } = x, n = kept.get(x.id!); return n === undefined ? rest : { ...rest, count: n }; }), here = new Set(parts.map((x) => x.id)), stays = (key: string) => !key.startsWith("n-") || here.has(key.slice(2));
  return { plan: { ...p, made: { ...made, parts, next: e.idea.next }, tune: Object.fromEntries(Object.entries(p.tune).filter(([k]) => stays(k))), locked: p.locked.filter(stays) }, says: e.says };
}
const up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), GONE = "That piece isn't in this design any more.", AX = ["deep", "wide", "tall"] as const;
/** Numbers in a drawing, set by hand. One that falls between two marks of its slider is written into the drawing itself, so it's exactly that. */
export function numbers(p: Plan, set: Record<string, number>, /** It was the bench that chose them, so it may choose others later. */ ours?: true): Plan {
  const ks = knobs(p), marks: Record<string, number> = {}, exact: Record<string, number> = {}; for (const [key, v] of Object.entries(set)) { const k = ks.find((x) => x.key === key), at = k && "min" in k ? (v - k.min) / k.step : NaN; if (k && "min" in k && v >= k.min - 1e-9 && v <= k.max + 1e-9 && Math.abs(at - Math.round(at)) < 1e-6) marks[key] = v; else exact[key] = v; }
  const locked = ours ? p.locked : [...new Set([...p.locked, ...Object.keys(set)])], next = Object.keys(marks).length ? turn(p, marks) : p, d = next.made?.draw; if (!d || !Object.keys(exact).length) return { ...next, locked };
  return { ...next, locked, made: { ...next.made!, draw: { ...d, prog: written({ prog: d.prog, set: Object.fromEntries(Object.entries(exact).map(([k, v]) => [k.slice(2), v])) }) } }, tune: Object.fromEntries(Object.entries(next.tune).filter(([k]) => !(k in exact))) };
}
/** For one that was drawn, it's the numbers in the drawing that change, and everything that goes by them follows. */
function sizeDrawn(p: Plan, id: string, to: number | Size): Turned {
  const was = piecesOf(p), s = was.get(id); let plan = p; if (!s) return { plan: p, says: GONE };
  if (typeof to === "number") { const n = scaled(drewOf(p)!, id, to); if (Object.keys(n).length) plan = numbers(p, n); } else for (const a of [0, 1, 2] as const) { const want = to[AX[a]], now = piecesOf(plan).get(id); if (want === undefined || !now || Math.abs(now.size[a] - want) < 0.3) continue; const n = solve(drewOf(plan)!, id, a, want); if (n) plan = numbers(plan, { [n.key]: n.to }); }
  const says = plan === p ? undefined : became(was, piecesOf(plan), id); return says ? { plan, says } : { plan: p, says: `${up(named(s))} ${are(s) === "are" ? "stay" : "stays"} ${sizeSays(s.shape, s.size)}. No number in the drawing changes that.`, redraw: true };
}
/** Bigger or smaller by a share of itself, or to an exact size. */
export const sizePiece = (p: Plan, id: string, to: number | Size): Turned => (drewOf(p) ? sizeDrawn(p, id, to) : onIdea(p, (i) => resize(i, id, to)));
/** In something else. What it's made of is kept beside a drawing, and left off again when it's what the drawing says anyway. */
export function stuffPiece(p: Plan, id: string, of: Of): Turned {
  const d = drewOf(p); if (!d) return onIdea(p, (i) => restuff(i, id, of)); const s = piecesOf(p).get(id); if (!s) return { plan: p, says: GONE }; const who = up(named(s)); if (s.shape === "bought") return { plan: p, says: `${who} ${are(s) === "are" ? "come" : "comes"} ready made.` }; if (s.of === of) return { plan: p, says: `${who} ${are(s)} ${s.stuff ?? of} already.` }; const first = drawnStuff(d, id) === of; if (!first && !couldBe(s).includes(of)) return { plan: p, says: `${who} can't be ${of}.` };
  const said = first && (p.tune.of === undefined || p.tune.of === p.made!.of); return { plan: beside(p, id, ({ of: _, ...o }) => (said ? o : { ...o, of })), says: `${who} ${are(s)} ${of} now.` };
}
/** The piece as a real part people can buy, by its catalogue id. */
export function repartPiece(p: Plan, id: string, part: string): Turned { return onIdea(p, (i) => repart(i, id, part)); }
export function dropPiece(p: Plan, id: string): Turned {
  if (!drewOf(p)) return onIdea(p, (i) => takeOut(i, id)); const all = piecesOf(p), s = all.get(id); if (!s) return { plan: p, says: GONE }; if (all.size < 2) return { plan: p, says: `${up(named(s))} ${are(s)} all there is.` }; return { plan: beside(p, id, (o) => ({ ...o, out: true })), says: `Took out ${named(s)}.` };
}
/** What somebody left out of a drawing. It's all still in there, so it can be put back. */
export const leftOf = (p: Plan): { id: string; name: string }[] => { const d = drewOf(p); try { return d ? leftOut(d) : []; } catch { return []; } };
export function putBack(p: Plan, id: string): Turned { const s = leftOf(p).find((x) => x.id === id); if (!s) return { plan: p, says: GONE }; const plan = beside(p, id, ({ out: _, ...o }) => o), q = piecesOf(plan).get(id); return { plan, says: q ? `${up(named(q))} ${are(q)} in again.` : `Put the ${s.name} back in.` }; }
/** Somewhere else. `on` is the number of the piece it goes on. */
export const movePiece = (p: Plan, id: string, to: { on?: string; side?: Side; spot?: Spot }): Turned => onIdea(p, (i) => move(i, id, to));
/** Brought up to what it should touch. */
export const nudgePiece = (p: Plan, id: string, moves: Record<string, Vec[]>, way: string): Turned => onIdea(p, (i) => nudge(i, id, moves, way));
/** Solid, where it was a ring or a frame. */
export const reformPiece = (p: Plan, id: string, shape: Shape): Turned => onIdea(p, (i) => reform(i, id, shape));
/** Glued, or sewn, to what it touches. */
export const stickPiece = (p: Plan, id: string, by: Stuck): Turned => onIdea(p, (i) => stickOn(i, id, by));
/** That many of them. It's written into the idea, so a setting that said otherwise goes. */
export function countPiece(p: Plan, id: string, n: number): Turned {
  if (drewOf(p)) return countDrawn(p, id, Math.min(60, Math.round(n)));
  let to: number | undefined; const t = onIdea(p, (i) => { const e = howMany(i, id, n); to = e.idea.parts.find((x) => x.id === id)?.count; return e; }), key = `n-${id}`; if (t.plan === p || to === undefined || !t.plan.made) return t;
  const { [key]: _, ...tune } = t.plan.tune; return { says: t.says, plan: { ...t.plan, tune, locked: t.plan.locked.filter((k) => k !== key), made: { ...t.plan.made, parts: t.plan.made.parts.map((x) => (x.id === id ? { ...x, count: to } : x)) } } };
}
/** One that was drawn has a number for it, or none. Twelve hooks may be six on each side, so it's the count that comes out that has to be right, or as near as it gets. */
function countDrawn(p: Plan, id: string, want: number): Turned {
  const was = piecesOf(p), s = was.get(id); if (!s) return { plan: p, says: GONE }; if (want < 1) return dropPiece(p, id); if (want === s.n) return { plan: p, says: s.n > 1 ? `There are ${s.n} already.` : "There's one already." }; const ks = knobs(p); let best: { plan: Plan; now: Map<string, Seen>; n: number } | undefined;
  for (const r of reinsOf(drewOf(p)!).pieces[id] ?? []) { const k = ks.find((x) => x.key === r.key); if (!r.many || !k || !("min" in k)) continue; const v = Number(k.now); for (const to of new Set([Math.round((want * v) / s.n), v + want - s.n])) { if (to < k.min || to > k.max || to === v) continue; const plan = numbers(p, { [r.key]: to }), now = piecesOf(plan), q = now.get(id)?.n; if (q !== undefined && Math.abs(q - want) < Math.abs((best?.n ?? s.n) - want)) best = { plan, now, n: q }; } }
  if (!best) return { plan: p, says: "No number in the drawing says how many there are.", redraw: true }; const q = best.now.get(id)!; return { plan: best.plan, says: [`There ${q.n > 1 ? `are ${named(q).slice(4)}` : `is one ${named(q).slice(4)}`} now, ${q.n > s.n ? "up" : "down"} from ${s.n}.`, ...knock(was, best.now, new Set([id]))].join(" ") };
}
/** The line of the drawing a piece comes from. */
export const lineOf = (p: Plan, id: string): number | undefined => { const d = drewOf(p); try { return d && drawnOf(d).pieces.find((x) => x.id === id)?.line; } catch { return undefined; } };
/** One more piece, by its name. `id` is the number it got. */
export function addPiece(p: Plan, part: Omit<Named, "id">): Turned & { id?: string } { let id: string | undefined; const t = onIdea(p, (i) => { const e = putIn(i, part); id = e.id; return e; }); return t.plan === p ? t : { ...t, id }; }
/** What weighs on it, once somebody has said. Nothing at all is an answer too. */
export function loaded(p: Plan, kg: number, says: string): Plan { if (!p.made) return p; const { bears: old, ...made } = p.made, { load: _, ...tune } = p.tune; return { ...p, made: kg > 0 ? { ...made, bears: { kg, says, ...(old?.always && old.says === says ? { always: true } : {}) } } : made, tune, locked: p.locked.filter((k) => k !== "load") }; }
/** What else this piece could be made of, the likeliest first. */
/** Why it would behave quite differently in something else, or nothing when that would do much the same job. The stiffness and the everyday strength are the material library's. */
export function unlike(now: Of, o: Of): string | undefined {
  const [a, b] = [now, o].map((x): Material | undefined => { const id = OF[x as keyof typeof OF]; return id && isMaterial(id) ? MATERIALS[id] : undefined; }), snaps = (m: Material) => m.in === "clay" || m.in === "stone"; if (!a || !b) return; if (snaps(b) && !snaps(a)) return "Breaks if it's knocked";
  const bends = (b.e?.[0] ?? 0) / (a.e?.[0] || 1), holds = (b.limit.day ?? 0) / (a.limit.day || 1); return bends < 0.1 ? "Bends far more easily" : holds < 0.1 ? "Breaks far more easily" : bends > 30 ? "Far stiffer" : undefined;
}
/** The numbers in a drawing as they really are, by the key of their slider. A slider goes in whole marks, and a number may lie between two of them. */
export const exactly = (p: Plan): Record<string, number> => { const d = drewOf(p); return d ? Object.fromEntries(drawnOf(d).knobs.map((k) => [slotId(k.name), k.value])) : {}; };
/** What else a piece could be made of: first what would do much the same job, then the rest. */
export function othersFor(p: Plan, id: string): Of[] { const s = piecesOf(p).get(id); if (!s) return []; const could = couldBe(s).filter((o) => o !== s.of), l = [...could.filter((o) => !unlike(s.of, o)), ...could.filter((o) => unlike(s.of, o))], d = s.shape === "bought" ? undefined : drewOf(p), /* It can always go back to what the drawing says. */ own = d && drawnStuff(d, id); return own && own !== "bought" && own !== s.of ? [own, ...l.filter((o) => o !== own)] : l; }
/** What to send on to the model when a piece is picked: its name in place of "it", so nobody has to know what was being looked at. */
export function spelled(p: Plan, words: string, about?: string): string { const s = about ? piecesOf(p).get(about) : undefined; if (!s) return words; const name = `the ${s.name.charAt(0).toLowerCase()}${s.name.slice(1)}`, t = words.replace(/\b(?:it|them|this|these|those)\b(?! (?:up|down) to\b)/i, name); return t.toLowerCase().includes(s.name.toLowerCase()) ? t : `${words.replace(/[.!?]+$/, "")}. It's about ${name}.`; }
