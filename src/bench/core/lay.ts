// From numbers to things. A design is kept as a list of blocks and their numbers, and gets laid out from those every time: to draw it, to run it, and to see what happens when one number comes out a little wrong.
import { BLOCKS, doing } from "./blocks";
import { dropped } from "./life";
import { MEASURES } from "./measures";
import { compose, HOME, spotOf, type Draft } from "./rig";
import { add, sub, times, turned, type Mat, type Vec } from "../sim/engine";
import type { Answer, Block, Gear, Job, Made, Need, No, Sizes, Stand, Use, Workshop } from "./types";

/** What everything else ends up standing on. */
export const BASE = "base";
/** One number of one block, not quite as drawn. */
export type Slip = { as: string; key: string; by: number; says: string };
/** Every mistake these blocks say can happen, each at its two ends. */
export const slipsOf = (uses: Use[]): Slip[] => uses.flatMap((u) => Object.entries(BLOCKS[u.block].slips ?? {}).flatMap(([key, s]) => s.by.filter((v) => v !== 0).map((by) => ({ as: u.as, key, by, says: s.says }))));

/** Finds the places a block stands on among those the ones before it gave. */
const placesFor = (b: Block, on: Record<string, string>, places: Record<string, Stand>): Record<string, Stand> | No => { const out: Record<string, Stand> = {}; for (const [k, what] of Object.entries(b.on)) { const p = places[on[k] ?? k]; if (!p) return { no: `${b.name} needs ${what}, and nothing here has one.` }; out[k] = p; } return out; };
const where = (b: Block, need: Need): Record<string, string> => Object.fromEntries(Object.keys(b.on).map((k) => [k, k === "fixed" ? (need.on && need.on !== "last" && !(need.on in b.on) ? need.on : need.on === "last" ? "last" : BASE) : k]));
const start = (): Record<string, Stand> => ({ [BASE]: { member: BASE, at: HOME } });
/** Adds what a block gives to the places there are. The last one is whatever it moves. */
const learn = (places: Record<string, Stand>, a: Answer) => { for (const [k, v] of Object.entries(a.gives ?? {})) { places[k] = v; places.last = v; } };

/** A finished part goes along with the first thing that holds it. So where that ends up a bit out of place, the part does too, and nobody finds a washer inside it. What everything else stands on stays where it is. */
const along = (was: Draft, d: Draft): Draft["made"] => Object.fromEntries(Object.entries(d.made).map(([id, m]) => {
  const by = id === BASE ? undefined : d.members.find((x) => x.id === id)?.holds[0]?.port[0], [a, b] = [was, d].map((x) => x.things.find((t) => t.thing.id === by)?.pose); if (!m || !a || !b) return [id, m];
  const [p, q, r, s, t, u, v, w, x] = a.turn, R = times(b.turn, [p, s, v, q, t, w, r, u, x] as Mat), by3 = sub(b.at, turned(R, a.at)), put = (at: Vec): Vec => add(turned(R, at), by3); return [id, { ...m, pieces: m.pieces.map((y) => ({ ...y, pose: { at: put(y.pose.at), turn: times(R, y.pose.turn) } })), ...(m.feet ? { feet: m.feet.map(put) } : {}) }];
}));
/** The design as things standing in place. `made` is how each member turned out, `off` one number that came out wrong. */
export function lay(name: string, uses: Use[], o: Partial<Omit<Draft, "name" | "things" | "mates" | "members">> & { off?: Slip } = {}): Draft {
  const places = start(), answers: Answer[] = [], { off, ...rest } = o;
  for (const u of uses) { const b = BLOCKS[u.block], on = placesFor(b, u.on, places); if ("no" in on) throw new Error((on as No).no); const s: Sizes = off?.as === u.as ? { ...u.sizes, [off.key]: Number(u.sizes[off.key]) + off.by } : u.sizes, a = b.lay(u.as, s, on as Record<string, Stand>); answers.push(a); learn(places, a); }
  const it = compose(name, answers, rest), d = off && rest.made ? { ...it, made: along(lay(name, uses, rest), it) } : it, whole = [...[...new Set(uses.map((u) => u.block))].flatMap((id) => BLOCKS[id].checks?.(d) ?? []), ...dropped(d)]; return whole.length ? { ...d, checks: [...(d.checks ?? []), ...whole] } : d;
}

/** The box round everything a member holds, for a block that has to stand round it. mm. */
export function around(d: Pick<Draft, "things" | "members">, member: string) { const ps = d.members.find((m) => m.id === member)?.holds.map((h) => spotOf(d, h.port).at) ?? []; return ps.length ? { lo: [0, 1, 2].map((k) => Math.min(...ps.map((p) => p[k]))) as [number, number, number], hi: [0, 1, 2].map((k) => Math.max(...ps.map((p) => p[k]))) as [number, number, number] } : undefined; }

/** Which blocks do these jobs, and about how big each one is. What needs to see every plug goes in later, and what closes things in or stands them up goes last. */
export function plan(jobs: Job[], shop: Workshop, g: Gear, o: { picks?: Record<string, string>; made?: Record<string, Made | undefined> } = {}): Use[] | No {
  const needs = jobs.flatMap((j) => { const m = MEASURES[j.measure]; if (!m) throw new Error(`there's no test called ${j.measure}`); return m.needs(j); }), /* Two jobs that need the same thing get one, and it has to be right for both. Where they differ the first one counts. */ list = [...needs.reduce((all, n) => { const k = n.as ?? JSON.stringify(n), h = all.get(k); return all.set(k, h ? { ...h, with: { ...n.with, ...h.with } } : n); }, new Map<string, Need>()).values()], late = (n: Need) => Math.max(0, ...doing(n.does).map((b) => b.after ?? 0)); const uses: Use[] = [], places = start(), answers: Answer[] = [];
  for (const need of [0, 1, 2].flatMap((k) => list.filter((n) => late(n) === k))) {
    const could = doing(need.does); if (!could.length) return { no: `I can't build anything yet that ${need.does}.` }; const want = could.find((x) => x.id === o.picks?.[need.as ?? need.does]), so = compose("", answers); let first: No | undefined, done = false;
    // The one that was picked, or else the first that can do it here.
    for (const b of want ? [want] : could) {
      const names = where(b, need), on = placesFor(b, names, places); if ("no" in on) { first ??= on as No; continue; } const as = need.as ?? `${b.id}${uses.length + 1}`;
      const sizes = b.size(need, { shop, picked: o.picks ?? {}, g, on: on as Record<string, Stand>, around: around(so, names.fixed === BASE || !names.fixed ? BASE : places[names.fixed].member), kg: (m) => o.made?.[m]?.cost.kg, so }); if ("no" in sizes) { first ??= sizes as unknown as No; continue; }
      const a = b.lay(as, sizes, on as Record<string, Stand>); answers.push(a); learn(places, a); uses.push({ as, block: b.id, need, on: names, sizes }); done = true; break;
    }
    if (!done) return first!;
  }
  return uses;
}
