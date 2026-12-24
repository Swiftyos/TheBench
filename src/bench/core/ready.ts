// Is it ready? Only when it does every job, with anything on it a bit wrong. When every thing in it turns out to be needed. When nothing runs into anything, and nothing can fall off by itself. And when it comes apart with the tools there are: backwards, that's how it's built.
import { finding, type Finding } from "../lab/finding";
import { ball, join, shapeOf } from "../machine/solid";
import type { ToolId } from "../materials/tools";
import { add, dot as onto, EYE, len, mul, sub, turned, type Vec } from "../sim/engine";
import { apart, type Apart, type Move, type Part, type Tie, type Tool } from "../sim/apart";
import { gaps, treeOf, type Placed, type Tree } from "../sim/touch";
import { holdsOf } from "./asks";
import { clear } from "./clear";
import { lay } from "./lay";
import { MEASURES } from "./measures";
import { inOrder } from "./order";
import { METRIC, type Size } from "./shop/fixings";
import { spotOf, under, without, type Draft } from "./rig";
import { lost, run } from "./runs";
import { AS_DRAWN, offs, spare, type Now, type Seen, type Worked } from "./solve";
import { isNo, type Gear, type Join, type Piece, type Pose, type Status, type Thing } from "./types";

// ---- everything there is, one piece at a time ----
/** One piece where it stands. `id` is its own in the whole design, `name` is for people and only this one has it. */
export type Stood = { id: string; name: string; piece: Piece; pose: Pose; thing?: string; member?: string };
/** Every piece of the design. The same order as in the simulator. */
export function piecesOf(d: Draft): Stood[] {
  const l: Stood[] = [...d.things.flatMap(({ thing: t, pose }) => t.pieces.map((p) => ({ id: `${t.id}/${p.id}`, name: p.name, piece: p, pose: under(pose, p.pose), thing: t.id }))), ...d.members.flatMap((m) => (d.made[m.id]?.pieces ?? []).map((p) => ({ id: `${m.id}/${p.id}`, name: p.name, piece: p, pose: p.pose, member: m.id })))], many = new Map<string, number>(), seen = new Map<string, number>(); for (const x of l) many.set(x.name, (many.get(x.name) ?? 0) + 1);
  return l.map((x) => { const n = (seen.get(x.name) ?? 0) + 1; seen.set(x.name, n); return many.get(x.name)! > 1 ? { ...x, name: `${x.name} (${n})` } : x; });
}

// ---- hands and tools ----
/** What a tool needs round it, mm: the bars that have to get to the screw, and the arm that has to swing. An L-shaped key can go in by its short end or its long one, so there may be two. `size` is across a key's or a nut's flats. Lengths from ISO 2936 for keys and ISO 3318 for spanners, and what's usual in a home for the rest. */
export function reachOf(tool: ToolId | undefined, size = 0): (Tool | undefined)[] {
  if (tool === "hexkeys") { const [a, b] = KEYS.find(([s]) => s >= size - 0.01)?.slice(1) ?? KEYS.at(-1)!.slice(1), r = size * 0.58 + 0.1; return [{ stem: [[r, a]], swing: { r: b, from: a, long: size, deg: 60 } }, { stem: [[r, b]], swing: { r: a, from: b, long: size, deg: 60 } }]; }
  // Turned over after each go, an open-ended spanner gets by with half of a nut's sixth of a turn. Its jaws are open in the middle, so a rod that sticks out of the nut is no trouble.
  if (tool === "spanners") return [{ stem: [], swing: { r: 10 * size + 30, from: -0.45 * size, long: 0.4 * size, deg: 30, hub: size / 2 } }];
  // Pliers hold a nut from the side, with the end of its bolt between their jaws, which are about 8 mm thick. Long-nosed ones also hold it from straight on, down in a hole. A 200 mm pair may be 5 mm wide at the tip and 22 at its joint 80 mm back, with handles 65 apart (ISO 5745:2004, table 5). Open, it's wider still at the tip, by as much as the nut is. The tip goes about 5 mm down beside the nut. In a hole every tenth counts, so it gets wider a millimetre at a time there.
  if (tool === "pliers" && size) { const ends = [5, 6, 7, 8, 9, 10, 15, 25, 45, 80], half = (x: number) => (5 + (17 * x) / 80 + size * (1 - x / 90)) / 2; return [{ stem: [], swing: { r: 160, from: -0.45 * size, long: 8, deg: 30, hub: size / 2 } }, { stem: [...ends.slice(1).map((x, i): [number, number] => [half(x), x - ends[i]]), [33, 115]] }]; }
  const bars: Partial<Record<ToolId, [number, number][]>> = { screwdrivers: [[3.2, 80], [13, 100]], drill: [[5, 60], [30, 170]], hammer: [[14, 60], [45, 60]], pliers: [[12, 160]], taps: [[5, 70], [30, 12]], rivetgun: [[8, 25], [30, 200]] }; const b = tool && bars[tool]; return [b ? { stem: b } : undefined];
}
/** Across its flats, its short arm and its long one. */
const KEYS: [number, number, number][] = [[1.5, 14, 45], [2, 16, 50], [2.5, 18, 56], [3, 20, 63], [4, 25, 70], [5, 28, 80], [6, 32, 90], [8, 36, 100], [10, 40, 112]];

// ---- who holds on to whom ----
/** These hold two things where they are just by being there: what stops them coming off is something else, a nut or a wall. */
const BARE = new Set(["nut", "rests", "pin"]);
/** A joint, with everybody's own name on it: what it holds, its screws and nuts, and the words the design has for it. */
export type How = { j: Omit<Join, "id">; holds: string[]; parts: string[]; says?: string };
/** Every piece as the take-apart search wants it, and every way two of them are joined. */
export function tiesOf(g: Gear, d: Draft, l = piecesOf(d), /** Which way each tool goes, by the joint's name: its first if this doesn't say. */ ways: ReadonlyMap<string, number> = new Map()): { parts: Part[]; ties: Tie[]; adrift: string[]; how: Map<string, How> } {
  const trees = new Map<Piece, Tree>(), treeFor = (p: Piece) => { let t = trees.get(p); if (!t) trees.set(p, (t = treeOf(shapeOf(g.k, join(...p.bits.map((b) => b.s)))))); return t; }, by = new Map(l.map((x) => [x.id, x])), name = (id: string, where: string) => { const x = by.get(id); if (!x) throw new Error(`${where} names a piece called ${id.split("/")[1]}, and there isn't one`); return x.name; };
  const at = (x: Stood): Placed => ({ trees: [treeFor(x.piece)], R: x.pose.turn, t: x.pose.at }), parts = l.map((x): Part => ({ id: x.name, ...at(x), ...(x.piece.soft ? { soft: true } : {}) })), ties: Tie[] = [], adrift: string[] = [], how = new Map<string, How>(), tool = (j: Pick<Join, "tool" | "size">, way: number) => { const r = reachOf(j.tool, j.size); return r[way % r.length]; };
  /** A bolt that goes right through has its nut behind, on the far side of what it holds. That comes off the other way, and somebody has to hold it still there. */
  const named = new Map(l.map((x) => [x.name, x])), behind = (j: Omit<Join, "id">, fixings: string[], spots: Tie["spots"], way: number): Pick<Tie, "nuts" | "nutTool"> => {
    let flats = 0; const nuts = j.how !== "bolt" ? [] : fixings.flatMap((n) => {
      const x = named.get(n)!, m = METRIC[x.piece.size as Size], s = spots.find((q) => { const d = sub(x.pose.at, q.at); return len(sub(d, mul(q.out, onto(d, q.out)))) < 1; }); if (!m || !s || !/\bnut\b/i.test(x.piece.name)) return [];
      const p = shapeOf(g.k, join(...x.piece.bits.map((b) => b.s))).positions; let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.length; i += 3) { const v = onto(sub(add(x.pose.at, turned(x.pose.turn, [p[i], p[i + 1], p[i + 2]])), s.at), s.out); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi > -1) return []; flats = (/lock/i.test(x.piece.name) ? m.lock : m.nut)[0]; return [{ at: add(s.at, mul(s.out, lo)), out: mul(s.out, -1) }]; });
    const l2 = reachOf(flats < 8 ? "pliers" : "spanners", flats); return nuts.length ? { nuts, nutTool: l2[Math.floor(way / reachOf(j.tool, j.size).length) % l2.length] } : {}; };
  const tie = (called: string, j: Omit<Join, "id">, holds: string[], fixings: string[], pose?: Pose) => { if (new Set([...holds, ...fixings]).size < 2) return; let id = called; for (let n = 2; how.has(id); n++) id = `${called} (${n})`; const way = ways.get(id) ?? 0, t = tool(j, way); how.set(id, { j, holds: [...new Set(holds)], parts: fixings, ...(j.says ? { says: j.says } : {}) }); const spots = j.at.map((s) => (pose ? { at: add(pose.at, turned(pose.turn, s.at)), out: turned(pose.turn, s.out) } : s)); ties.push({ id, holds: [...new Set(holds)], fixings, undo: j.undo, ...(j.stays ? { spots: [], nuts: spots, ...(t ? { nutTool: t } : {}) } : { spots, ...(t ? { tool: t } : {}), ...behind(j, fixings, spots, way) }) }); };
  for (const { thing: t, pose } of d.things) {
    for (const j of t.joins ?? []) tie(nameOf(j, t.name), j, j.holds.map((h) => name(`${t.id}/${h}`, t.name)), j.parts.map((p) => name(`${t.id}/${p}`, t.name)), pose);
    // Something bought that says nothing about how its pieces hang together comes in one lump.
    if (t.from === "bought" && !t.joins) { const [first, ...rest] = t.pieces.filter((p) => !p.soft); for (const p of rest) ties.push({ id: `${t.name}, as it comes`, holds: [name(`${t.id}/${first.id}`, t.name), name(`${t.id}/${p.id}`, t.name)], fixings: [], undo: "never", spots: [] }); }
  }
  const dot = treeOf(shapeOf(g.k, ball(0.5))), /** The piece of a thing that's at one of its ports: the nearest one on the same body. */ pieceAt = (t: Thing, port: string, spot: Vec): Stood | undefined => { const body = t.ports.find((p) => p.id === port)!.body ?? t.bodies?.[0]?.id, of = l.filter((x) => x.thing === t.id && (x.piece.body ?? t.bodies?.[0]?.id) === body), far = gaps([{ trees: [dot], R: EYE, t: spot }, ...of.map(at)], of.map((_, i) => [0, 1 + i, 1e4])); return of[far.indexOf(Math.min(...far))]; };
  // Two things that hold on to each other by themselves: a plug in its socket, a ring that's pressed on.
  for (const { a, b, join: j } of d.mates) { if (!j) continue; const [p, q] = [a, b].map((r) => { const s = spotOf(d, r); return pieceAt(s.thing, r[1], s.at); }); if (p && q) tie(j.says ? j.says.replace(/\.$/, "") : `${p.name}'s ${j.how}`, { ...j, holds: [], at: [] }, [p.name, q.name], j.parts.map((x) => name(`${a[0]}/${x}`, p.name))); }
  for (const m of d.members) {
    const made = d.made[m.id]; if (!made) continue; const mine = l.filter((x) => x.member === m.id), hard = mine.filter((x) => x.piece.how !== "buy" && !x.piece.soft), own = (id: string) => name(`${m.id}/${id}`, m.name);
    for (const j of made.joins) tie(nameOf(j, m.name), j, j.holds.map(own), j.parts.map(own));
    holdsOf(d, m).forEach((h, n) => {
      const grip = made.grips[n]; if (!h.thing || h.loose || !grip) return; const it = pieceAt(d.things.find((x) => x.thing.id === h.thing)!.thing, h.port, h.at); if (!it) return;
      // Whatever was made that lies against the piece at this port. Where the maker says which piece holds it, that one: spacers or sticky squares of its own may stand in between.
      const to = hard.filter((x) => grip.holds.some((q) => x.id === `${m.id}/${q}`)), mids = to.length ? mine.filter((x) => !hard.includes(x) && [...grip.parts, ...grip.holds].some((q) => x.id === `${m.id}/${q}`)) : [], among = to.length ? to : hard, spots = [it, ...mids, ...among].map(at), past = 1 + mids.length, pairs = spots.slice(0, past).flatMap((_, i) => spots.slice(i + 1).map((_, k): [number, number, number] => [i, i + 1 + k, 50])), far = gaps(spots, pairs), air = (i: number, k: number) => far[pairs.findIndex(([p, q]) => p === Math.min(i, k) && q === Math.max(i, k))], met = new Set([0]); for (const i of met) if (i < past) spots.forEach((_, k) => { if (k !== i && air(i, k) <= 0.7) met.add(k); });
      const close = among.filter((_, i) => met.has(past + i)), least = Math.min(Infinity, ...among.map((_, i) => air(0, past + i)));
      if (!close.length && !it.piece.soft) adrift.push(`The ${it.name.toLowerCase()} should be held by the ${m.name.toLowerCase()}, and there's ${Number.isFinite(least) ? `${least.toFixed(1)} mm of air` : "nothing"} between them.`);
      if (BARE.has(grip.how) && !grip.parts.length) return; tie(`${it.name}'s ${grip.how === "screw" ? "screws" : grip.how}`, grip, [it.name, ...(close.length ? close : hard.slice(0, 1)).map((x) => x.name)], grip.parts.map(own));
    });
  }
  return { parts, ties, adrift, how };
}
const nameOf = (j: Join, of: string) => (j.says ? j.says.replace(/\.$/, "") : `${of}'s ${j.how}`);
/** What comes off by itself with nothing undone, a lot at a time. Whatever's lent, or meant to be taken off by hand, may. */
export function looseIn(d: Draft, l: Stood[], parts: Part[], ties: Tie[]): string[][] {
  const free = new Set(d.things.flatMap(({ thing: t }) => (t.from === "given" ? t.pieces.map((p) => `${t.id}/${p.id}`) : (t.keeps ?? []).map((k) => `${t.id}/${k}`)))), rest = parts.filter((_, i) => !free.has(l[i].id)), here = new Set(rest.map((p) => p.id)), soft = new Set(rest.filter((p) => p.soft).map((p) => p.id));
  const never = ties.map((t): Tie => ({ ...t, undo: "never", holds: t.holds.filter((h) => here.has(h)), fixings: t.fixings.filter((h) => here.has(h)) })).filter((t) => t.holds.length + t.fixings.length > 1); return apart(rest, never).moves.map((m) => m.parts.filter((p) => !soft.has(p))).filter((m, i, all) => m.length && all.findIndex((o) => o[0] === m[0]) === i);
}
/** Whatever it all stands on comes off last, if the rest can be undone with that still on. Backwards, the feet go on first, while there's nothing on top. */
function standing(d: Draft, l: Stood[], parts: Part[], ties: Tie[]): Apart {
  const feet = new Set(d.things.filter(({ thing: t }) => t.from === "bought" && t.ports.some((p) => p.kind === "foot" && !d.mates.some((m) => [m.a, m.b].some(([a, b]) => a === t.id && b === p.id)))).flatMap(({ thing: t }) => l.filter((x) => x.thing === t.id).map((x) => x.name))), theirs = ties.filter((t) => t.holds.some((h) => feet.has(h)));
  if (theirs.length) { const r = apart(parts, ties.map((t) => (theirs.includes(t) ? { ...t, undo: "never" } : t))), went = new Set(r.moves.flatMap((m) => m.parts)); if (!r.stuck && theirs.every((t) => [...t.holds, ...t.fixings].every((p) => !went.has(p)))) { const here = parts.filter((p) => !went.has(p.id)), s = apart(here, ties.filter((t) => [...t.holds, ...t.fixings].every((p) => !went.has(p)))); if (!s.stuck) return { moves: [...r.moves, ...s.moves] }; } } return apart(parts, ties);
}
/** Taken apart the way somebody would: first whatever comes out by hand each time it's used, then the rest. Backwards, a pin and a battery go in last. */
export function undone(g: Gear, d: Draft, l = piecesOf(d)): { took: Apart; tied: ReturnType<typeof tiesOf> } {
  // Whatever's lent or meant to come out, with what hangs on it for good. As soon as something else has to go first, the ordinary order knows better.
  const ways = new Map<string, number>(); let tied = tiesOf(g, d, l, ways); const first: Move[] = [], hand = new Set(d.things.filter(({ thing: t }) => t.from === "given" || t.keeps?.length).flatMap(({ thing: t }) => l.filter((x) => x.thing === t.id).map((x) => x.name))), its = tied.ties.filter((t) => [...t.holds, ...t.fixings].some((p) => hand.has(p))).map((t): Tie => ({ ...t, undo: t.undo === "hand" ? "hand" : "never" })), near = tied.parts.filter((p) => !p.soft || hand.has(p.id) || its.some((t) => t.holds.includes(p.id))), rest = near.flatMap((p) => (hand.has(p.id) ? [] : [p.id]));
  // A hand undoes what holds those: a plug, the clips round a pen. All the rest stays one lump, and no lead or belt of it is ever in the way.
  if (hand.size) for (const m of apart(near, rest.length > 1 ? [...its, { id: "all the rest", holds: rest, fixings: [], undo: "never", spots: [] }] : its).moves) { if (!m.parts.every((p) => hand.has(p))) break; first.push(m); }
  const all = (moves: Move[]) => { const gone = new Set(moves.flatMap((m) => m.parts)), left = (x: string[]) => x.filter((p) => !gone.has(p)); return { parts: tied.parts.filter((p) => !gone.has(p.id)), ties: tied.ties.map((t) => ({ ...t, holds: left(t.holds), fixings: left(t.fixings) })).filter((t) => t.holds.length + t.fixings.length > 1) }; };
  let now = all(first), r = standing(d, l, now.parts, now.ties);
  // A key goes in by either end, and pliers hold a nut from two sides. What's still done up gets tried the next way, and what's off already stays off.
  for (let go = 1, had = r; had.stuck && go < 4; go++) {
    const off = new Set(had.moves.flatMap((m) => m.undo.map((u) => u.tie))); for (const t of tied.ties) if (t.undo === "tool" && !off.has(t.id)) ways.set(t.id, go); tied = tiesOf(g, d, l, ways); now = all([...first, ...had.moves]); const more = apart(now.parts, now.ties); had = { ...more, moves: [...had.moves, ...more.moves] }; if (!had.stuck) { now = all(first); had = standing(d, l, now.parts, now.ties); } r = had;
  }
  now = all(first); return { took: { ...r, moves: [...first, ...(r.stuck ? r.moves : inOrder(g, d, l, now.parts, tied.ties, new Set(tied.ties.filter((t) => tied.how.get(t.id)!.j.how === "rests").map((t) => t.id)), r.moves))] }, tied };
}

// ---- the whole proof ----
export type Tell = (says: string) => void;
/** What came of it, with the way it comes apart for whoever writes the guide, and how often it did its jobs. */
export type Proof = Status & { undone: ReturnType<typeof undone>; runs: number };
/** Proves a design, or says what's still in the way. Nothing here changes it. */
export function prove(w: Worked, g: Gear, o: { tell?: Tell } = {}): Proof { const run = proving(w, g); for (;;) { const r = run.next(); if (r.done) return r.value; o.tell?.(r.value); } }
/** The same a step at a time, so that somebody can watch it, or stop it. It says what it's busy with. */
export function* proving(w: Worked, g: Gear): Generator<string, Proof> {
  let runs = 0; const { now, dt, seen, design } = w, open: string[] = [...(w.open ?? [])], jobs: Finding[] = [], draft = (n: Now = now, step = dt) => lay(design.wish, n.uses, { made: n.made, dt: step }), d = draft();
  for (const job of design.jobs) {
    yield "Checking the sums twice as finely"; const l = seen.filter((s) => s.job.id === job.id), drawn = l.find((s) => s.off === AS_DRAWN || s.off.says === AS_DRAWN.says), worst = l.reduce((a: Seen | undefined, s) => (!a || s.spare < a.spare ? s : a), undefined); if (!drawn || !worst) { open.push(`Nobody has tried yet whether it ${job.measure}.`); continue; }
    const more = job.least !== undefined, limit = (job.least ?? job.most)!, n = (v: number) => (Number.isFinite(v) ? `${Math.abs(v) >= 100 ? Math.round(v) : Number(v.toPrecision(3))} ${job.unit}` : "nowhere"), half = (runs += l.length + 1, run(g, draft(now, dt / 2), job)), fine = isNo(half) ? lost(job) : half.got, off = Math.abs(fine - drawn.got) / Math.max(1e-9, Math.abs(limit));
    jobs.push(finding({ id: `job-${job.id}`, name: job.says, value: Number.isFinite(worst.got) ? worst.got : more ? 0 : 1e9, limit, unit: job.unit, better: more ? "more" : "less", says: `${n(drawn.got)} as drawn, and ${n(worst.got)} at worst, when ${worst.off.says}.`, how: `Done ${l.length} times in the simulator, each time with one thing a bit wrong.` }));
    jobs.push(finding({ id: `sure-${job.id}`, name: `${job.says} Is the sum settled?`, value: off * 100, limit: 2, unit: "%", better: "less", says: `Worked out twice as finely it comes to ${n(fine)}.`, how: "The same run with steps half as long." }));
    if (spare(job, worst.got) < 0) open.push(`${job.says} It doesn't when ${worst.off.says}.`);
    // What else the runs showed, at its worst in any of them. Something to be careful with isn't a fault in the design.
    const most: Record<string, number> = {}; for (const s of l) for (const [k, v] of Object.entries(s.most ?? {})) most[k] = Math.max(most[k] ?? -Infinity, v); for (const f of MEASURES[job.measure].finds?.(job, most) ?? []) { jobs.push(f); if (!f.ok && !f.advice) open.push(f.says); }
  }
  for (const f of [...design.solved.flatMap((s) => s.made.proof), ...d.things.flatMap((t) => t.thing.checks ?? []), ...(d.checks ?? [])]) if (!f.ok && !f.advice) open.push(f.says);
  const cuts: Status["cuts"] = [];
  for (const { thing: t } of d.things) { if (t.from === "given") continue; yield `Trying it without the ${t.name.toLowerCase()}`; const less = without(d, t.id); let fails: string | null = null; for (const job of design.jobs) { let r; runs++; try { r = run(g, less, job); } catch (e) { fails = `It can't even start: ${e instanceof Error ? e.message : e}`; break; } if (isNo(r)) { fails = `It falls apart. ${r.no}`; break; } if (spare(job, r.got) < 0) { fails = MEASURES[job.measure]?.fails?.(job) ?? `it no longer does this: ${job.says}`; break; } } cuts.push({ piece: t.name, fails }); if (fails === null) open.push(`Without the ${t.name.toLowerCase()} it still does everything, so either it isn't needed or nothing tests what it's for.`); }
  yield "Taking it apart"; const l = piecesOf(d), un = undone(g, d, l), { took, tied } = un; open.push(...tied.adrift); if (took.stuck) open.push(took.stuck.says); for (const x of looseIn(d, l, tied.parts, tied.ties)) open.push(`The ${x[0].toLowerCase()}${x.length > 1 ? ` and ${x.length - 1} more with it` : ""} can come off with nothing undone.`);
  const way = yield* clear(g, (o) => lay(design.wish, now.uses, { made: now.made, dt, ...(o.slip ? { off: o.slip } : {}) }), design.jobs, offs(now.uses), l, tied.how.values()); jobs.push(way.finding); open.push(...way.bad); runs += way.runs;
  return { ready: !open.length && jobs.every((f) => f.ok || f.advice), jobs, cuts, apart: { order: took.moves.map((m) => ({ pieces: m.parts, way: m.way, undo: m.undo.map((u) => u.tie) })), ...(took.stuck ? { stuck: took.stuck.says } : {}) }, open, undone: un, runs };
}
