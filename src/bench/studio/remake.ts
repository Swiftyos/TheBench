// What somebody says about a design that was made from scratch. Code does what's plainly said. The rest goes to whoever can draw, as lines of the drawing to change, and it's only kept if nothing comes apart. With nobody here who can draw, the small model says which piece they mean and what to do with it, each out of a short list.
import { handsFor } from "./anything";
import { changeIt, inShort, worse, type Pen } from "./drawn";
import { hear } from "./hear";
import { drewOf, lineOf, piecesOf } from "./pieces";
import { askPiece } from "./which";
import type { Entry, Plan } from "./plan";
import { reprogrammed, written } from "./redraw";
import { settleDown, type Bench, type Event } from "./studio";
import type { Seen } from "../things/any/edit";

const low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), some = (l: string[], most = 4) => ((k) => (k.length < 2 ? k.join("") : `${k.slice(0, -1).join(", ")} and ${k.at(-1)}`))(l.length > most ? [...l.slice(0, most - 1), `${l.length - most + 1} more`] : l);
/** What became of its pieces: what's new, what's gone and what's different, by their names. */
export function between(was: Map<string, Seen>, now: Map<string, Seen>): string {
  const by = (m: Map<string, Seen>) => { const l = new Map<string, Seen[]>(); for (const s of m.values()) l.set(low(s.name), [...(l.get(low(s.name)) ?? []), s]); return l; }, a = by(was), z = by(now), count = (l: Seen[]) => l.reduce((s, x) => s + x.n, 0), at = (l: Seen[]) => l.map((s) => s.lo.map((v, k) => (v + s.hi[k]) / 2)), the = (n: string) => `the ${n}`;
  const put = [...z.keys()].filter((n) => !a.has(n)), gone = [...a.keys()].filter((n) => !z.has(n)), both = [...z].filter(([n]) => a.has(n)), other = both.filter(([n, l]) => { const o = a.get(n)!; return count(l) !== count(o) || l.length !== o.length || l.some((s, i) => s.of !== o[i].of || s.size.some((v, k) => Math.abs(v - o[i].size[k]) > 1)); }).map(([n]) => n), moved = both.filter(([n, l]) => !other.includes(n) && at(l).some((c, i) => c.some((v, k) => Math.abs(v - at(a.get(n)!)[i][k]) > 2))).map(([n]) => n);
  return up([put.length && `put in ${some(put.map((n) => (count(z.get(n)!) > 1 ? `${count(z.get(n)!)} × ${n}` : the(n))))}`, gone.length && `took out ${some(gone.map(the))}`, other.length && `changed ${some(other.map(the))}`, moved.length && !put.length && !gone.length && !other.length && `moved ${some(moved.map(the))}`].filter(Boolean).join(", "));
}
const quoted = (words: string) => `You said "${words.length > 60 ? `${words.slice(0, 57)}…` : words}"`;
/** A bigger model changes the drawing itself. */
async function* redrawn(b: Bench, pen: Pen, was: Plan, words: string, about?: string): AsyncGenerator<Event, Plan | null> {
  const d = drewOf(was)!, as = (prog: string) => reprogrammed(was, prog), w = { thing: d.thing, works: d.works }, h = handsFor(b, was.ask, w, as), from = written(d.draw), before = h.build(from), piece = about ? piecesOf(was).get(about) : undefined, run = changeIt(was.ask, w, from, words, piece && { name: low(piece.name), line: lineOf(was, about!) }, pen, h, b.signal), did: Entry[] = [];
  let r; for (;;) { r = await run.next(); if (r.done) break; const s = r.value; if ("says" in s) yield { kind: "busy", says: s.says }; else if ("did" in s) did.push({ who: "model", what: s.did[0], pick: s.did[1], because: s.did[2] }); }
  const got = r.value, no = (says: string): Event => ({ kind: "refused", says }); if (!got) { yield no(`${pen.name} didn't see what to change in the drawing for that. Say which piece you mean, and what should be different.`); return null; }
  /* What was wrong before may still be wrong, but nothing new may be. */ if (got.broke || worse(got, { ...before, odd: undefined })) { const f = got.faults.find((x) => !before.faults.some((y) => y.says === x.says)) ?? got.faults[0]; yield no(`${pen.name} tried, but then ${inShort(f)}. So it stays as it was.`); return null; }
  const next = as(got.prog), what = between(piecesOf(was), piecesOf(next)); if (!what) { yield no(`${pen.name} changed the drawing, but it came out the same. Say which piece you mean, and what should be different.`); return null; }
  const log = [...was.log, ...did, { who: "model" as const, what: "Changed the drawing", pick: what, because: quoted(words) }]; for (const entry of log.slice(was.log.length)) yield { kind: "settled", entry }; return { ...next, log };
}
/** The new design, or null when it stays as it was. */
export async function* remake(b: Bench, was: Plan, words: string, o: { /** The number of the piece they're pointing at. */ about?: string; /** Something in their words has been done already: a name, a colour. */ heard?: boolean } = {}): AsyncGenerator<Event, Plan | null> {
  const settle = (plan: Plan) => settleDown({ ...b, improve: false }, plan); if (!words.trim()) return yield* settle(was);
  const t = hear(was, words, o.about); if (t) { if (t.plan === was) { yield { kind: "refused", says: t.says }; return null; } for (const entry of t.plan.log.slice(was.log.length)) yield { kind: "settled", entry }; return yield* settle(t.plan); }
  if (b.pen && drewOf(was)) { const plan = yield* redrawn(b, b.pen, was, words, o.about); return plan ? yield* settle(plan) : o.heard ? yield* settle(was) : null; }
  if (o.heard) return yield* settle(was);
  /* Nobody could tell, so ask. An answer goes the same way as anything typed, safety check and all, and nobody is asked twice. */ if (b.person) { const a = await askPiece(b.person, was, words, o.about); if (!a) { yield { kind: "refused", says: "Nothing was changed." }; return null; } return yield* (await import("./change")).change({ ...b, person: undefined }, was, a.words, a.about); }
  yield { kind: "refused", says: "I couldn't tell which part of it that's about. Try naming a part, a size, a number or a colour.", ...(b.could && drewOf(was) ? { offer: { model: b.could.model, says: `${b.could.name} can change the drawing itself. It takes about a minute to load.` } } : {}) }; return null;
}
