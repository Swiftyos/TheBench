// Works a design out. The jobs are run with stick figures first, to see what pushes on what. Then every way of making each part that the tools allow bids for it, the best one goes in with its real weight and thickness, and the jobs are run again. It goes round until every part holds what the last runs showed, and nothing changes any more.
// Numbers somebody may turn, a stack of plates or a hook's bend, are set so that the job still gets done with the worst of everything that can come out a bit wrong.
import { assemble } from "../machine/model";
import { join, shapeOf, solidOf } from "../machine/solid";
import { toolPrice, type ToolId } from "../materials/tools";
import { WORTH } from "../materials/workshop";
import { add, cross, dot, len, mul, sub, turned, type Vec } from "../sim/engine";
import { askFor, type Heard } from "./asks";
import { BLOCKS } from "./blocks";
import { listen, type Ear } from "./cases";
import { lay, plan, slipsOf, type Slip } from "./lay";
import { aTool } from "./kept";
import { handled, resting } from "./life";
import { MEASURES } from "./measures";
import { memberNode, rig, spotOf, type Draft, type Rig } from "./rig";
import { run } from "./runs";
import { lacks } from "./takes";
import { isNo, type Case, type Design, type Gear, type Go, type Job, type Made, type Member, type No, type Solved, type Use, type Way, type Workshop, type Would } from "./types";

/** One way a finished thing may differ from its drawing: one of its numbers a bit out, or parts that weigh more or less. */
export type Off = { says: string; slip?: Slip; go?: Go };
export const AS_DRAWN: Off = { says: "as drawn" };
/** Wood of one sort weighs up to a sixth more or less than the list says, and so do prints. */
const HEFT: Off[] = [{ says: "the parts you make weigh 15% more", go: { rub: 1, heft: 1.15 } }, { says: "the parts you make weigh 15% less", go: { rub: 1, heft: 0.85 } }];
export const offs = (uses: Use[]): Off[] => [AS_DRAWN, ...slipsOf(uses).map((slip) => ({ says: slip.says, slip })), ...HEFT];
/** How much is left over, as a share of what was asked: 0 is just enough, and below that it fails. */
export const spare = (job: Job, got: number): number => Math.min(job.least === undefined ? Infinity : (got - job.least) / Math.max(1e-9, Math.abs(job.least)), job.most === undefined ? Infinity : (job.most - got) / Math.max(1e-9, Math.abs(job.most)));
/** One job, done once with one thing a bit out. */
export type Seen = { job: Job; off: Off; got: number; spare: number; broke?: string; most?: Record<string, number> };
/** A design's numbers, and how each part has turned out so far. */
export type Now = { uses: Use[]; made: Record<string, Made | undefined> };

/** A job and the jobs that always come with it. One that was asked for by itself as well keeps the number it was asked with. */
export function jobsOf(list: { measure: string; want?: number; with?: Job["with"] }[]): Job[] | No {
  const out: Job[] = [], put = (measure: string, want: number | undefined, w: Job["with"] | undefined, set: Job["set"]): No | undefined => { const m = MEASURES[measure]; if (!m) return { no: `I can't test yet whether something ${measure}.` }; if (out.some((j) => j.measure === measure)) return; const v = want ?? m.usual.want, j: Job = { id: `j${out.length + 1}`, says: "", measure, ...(m.better === "more" ? { least: v } : { most: v }), unit: m.unit, with: { ...m.usual.with, ...w }, set }; j.says = m.line(j); out.push(j); for (const a of (m.also ?? []).filter((a) => !list.some((x) => x.measure === a))) { const no = put(a, undefined, undefined, "rule"); if (no) return no; } return; };
  for (const x of list) { const no = put(x.measure, x.want, x.with, x.want === undefined ? "usual" : "said"); if (no) return no; } return out;
}
/** What it all costs to buy, $: the bought things, and what goes into the parts. */
export const price = (d: Draft): number => d.things.reduce((a, t) => a + (t.thing.from === "given" ? 0 : t.thing.pieces.reduce((x, p) => x + (p.own ? 0 : p.price * (p.count ?? 1)), 0)), 0) + Object.values(d.made).reduce((a, m) => a + (m?.cost.buy ?? 0), 0);
/** How thick a finished part is where a port goes through it, mm: how much of a thin ring round the hole is really there, within what the port allows. */
export function thickAt(g: Gear, d: Draft, member: string, ref: [string, string]): number | undefined {
  const made = d.made[member], s = spotOf(d, ref), is = s.port.is as { d?: number; long?: number; most?: number }; if (!made || !is.d || !is.long) return undefined; const long = is.most ?? is.long, { CrossSection, Manifold } = g.k.m, r = is.d / 2 + 0.6, side = cross(s.up, s.out), t = [side[0], side[1], side[2], 0, s.up[0], s.up[1], s.up[2], 0, s.out[0], s.out[1], s.out[2], 0, ...add(s.at, mul(s.out, -long / 2 - 0.5)), 1] as Parameters<InstanceType<typeof Manifold>["transform"]>[0];
  const ring = CrossSection.circle(r + 1, 32).subtract(CrossSection.circle(r, 32)), area = ring.area(), tube = Manifold.extrude(ring, long + 1).transform(t); let got = 0; for (const p of made.pieces) { if (p.how === "buy") continue; const whole = solidOf(g.k, join(...p.bits.map((b) => b.s))), q = p.pose, m = whole.transform([q.turn[0], q.turn[3], q.turn[6], 0, q.turn[1], q.turn[4], q.turn[7], 0, q.turn[2], q.turn[5], q.turn[8], 0, ...q.at, 1]), x = tube.intersect(m); got += x.volume(); x.delete(); m.delete(); whole.delete(); } tube.delete(); return got / area;
}
/** How hard a finished part pulls round a port by its own weight, as it's drawn, N·m, whichever way. */
export function fallsAt(g: Gear, d: Draft, member: string, ref: [string, string]): number | undefined {
  const made = d.made[member], s = spotOf(d, ref); if (!made) return undefined;
  const pull = made.pieces.reduce<Vec>((a, p) => { const l = p.bits.map((b) => g.e.bulk(shapeOf(g.k, b.s))), v = l.reduce((q, b) => q + b.volume, 0), mid = mul(l.reduce<Vec>((q, b) => add(q, mul(b.middle, b.volume)), [0, 0, 0]), 1 / v); return add(a, cross(sub(add(p.pose.at, turned(p.pose.turn, mid)), s.at), [0, 0, -0.00981 * p.kg * (p.count ?? 1)])); }, [0, 0, 0]);
  return Math.abs(dot(pull, s.out));
}

export type Tell = (says: string, round: number) => void;
export type Solving = { ways: Way[]; picks?: Record<string, string>; tell?: Tell; /** Rounds at most. */ most?: number };
/** Everything about one go at a design: its numbers, how it came out, and the runs that say so. `open` is what the loop itself couldn't settle. */
export type Worked = { design: Design; now: Now; dt: number; seen: Seen[]; open?: string[] };
/** What it's busy with. `now` is there when there's something new to look at. */
export type Word = { says: string; round: number; now?: Now };

/** All of it in one go, for whoever can wait. */
export function solve(wish: string, jobs: Job[], shop: Workshop, g: Gear, o: Solving): Worked | No { const run = solving(wish, jobs, shop, g, o); for (;;) { const r = run.next(); if (r.done) return r.value; o.tell?.(r.value.says, r.value.round); } }
/** The same a step at a time, so that somebody can watch it, or stop it. */
export function* solving(wish: string, jobs: Job[], shop: Workshop, g: Gear, o: Solving): Generator<Word, Worked | No> {
  const first = plan(jobs, shop, g, { picks: o.picks }); if (isNo(first)) return first; const short = lacks(lay(wish, first), shop); if (short) return short; let now: Now = { uses: first, made: {} }, dt = 1e-3, turn = 0;
  const draft = (n: Now, off?: Off, step = dt): Draft => lay(wish, n.uses, { made: n.made, dt: step, ...(off?.slip ? { off: off.slip } : {}) });
  // The same go always comes out the same, so none is ever run twice.
  const ids = new WeakMap<Made, number>(), done = new Map<string, Seen>(); let next = 1; const idOf = (m?: Made) => { if (!m) return 0; let i = ids.get(m); if (!i) ids.set(m, (i = next++)); return i; }, state = (n: Now) => JSON.stringify([n.uses.map((u) => u.sizes), Object.entries(n.made).map(([k, m]) => [k, idOf(m)])]);
  const look = (n: Now, job: Job, off: Off, more: { go?: Partial<Go>; dt?: number; ear?: (e: Ear) => void } = {}): Seen => { const key = JSON.stringify([state(n), job.id, off.slip?.as, off.slip?.key, off.slip?.by, off.go, more.go, more.dt ?? dt]), had = done.get(key); if (had && !more.ear) return had; const s = run1(n, job, off, more); done.set(key, s); return s; };
  const run1 = (n: Now, job: Job, off: Off, more: { go?: Partial<Go>; dt?: number; ear?: (e: Ear) => void }): Seen => { const r = run(g, draft(n, off, more.dt), job, { go: { rub: 1, heft: 1, ...off.go, ...more.go }, ...(more.ear ? { watch: (s, q) => { const e = listen(q, s.b); more.ear!(e); return () => e.hear(s, 0); } } : {}) }); if (isNo(r)) throw new Stop(r); return { job, off, got: r.got, spare: spare(job, r.got), ...(r.broke ? { broke: r.broke } : {}), ...(r.most ? { most: r.most } : {}) }; };
  // A job that's nowhere near its limit as drawn gets all of its bad days only at the end.
  const everything = (n: Now, all = false): Seen[] => jobs.flatMap((job) => { const one = look(n, job, AS_DRAWN); return !all && one.spare > 0.5 ? [one] : offs(n.uses).map((off) => look(n, job, off)); }), least = (l: Seen[]) => Math.min(...l.map((x) => x.spare));

  // ---- the numbers somebody may turn ----
  type Hard = { job: Job; off: Off }; const hard = new Map<string, Hard>(), nameOf = (h: Hard) => `${h.job.id}|${h.off.slip ? `${h.off.slip.as}.${h.off.slip.key}${h.off.slip.by}` : h.off.says}`;
  /** Remembers the goes that nearly failed, so that not every one has to be run for every small change. */
  const learn = (seen: Seen[]) => { const l = [...seen].sort((a, b) => a.spare - b.spare); for (const x of [...jobs.map((j) => l.find((s) => s.job === j)!), ...l.slice(0, 2), ...l.filter((s) => s.spare < 0).slice(0, 3)]) hard.set(nameOf(x), { job: x.job, off: x.off }); };
  const score = (n: Now, go?: Partial<Go>) => Math.min(...[...hard.values()].map((h) => { const slip = h.off.slip && offs(n.uses).find((x) => x.slip?.as === h.off.slip!.as && x.slip.key === h.off.slip!.key && Math.sign(x.slip.by) === Math.sign(h.off.slip!.by)); return look(n, h.job, slip || h.off, { go }).spare; }));
  const dials = (n: Now) => n.uses.flatMap((u) => Object.entries(BLOCKS[u.block].dials ?? {}).map(([key, d]) => ({ as: u.as, key, d, is: Number(u.sizes[key]) })));
  const set = (n: Now, as: string, key: string, v: number): Now => ({ ...n, uses: n.uses.map((u) => (u.as === as ? { ...u, sizes: { ...u.sizes, [key]: v } } : u)) });
  const step = (x: ReturnType<typeof dials>[number], way: 1 | -1, by: number): number | undefined => { const { d, is } = x, v = d.sold ? [...d.sold].sort((a, b) => way * (a - b)).find((q) => way * (q - is) > 1e-9) : Math.min(d.hi, Math.max(d.lo, is + way * by)); return v === undefined || Math.abs(v - is) < 1e-9 || v < d.lo || v > d.hi ? undefined : v; };
  /** Turns what costs nothing to turn until the worst go is as good as it gets. */
  const trim = (n: Now, s: number): [Now, number] => { for (const t of dials(n).filter((x) => x.d.trim)) { const wide = t.d.hi - t.d.lo; for (let by = wide / 8; by > wide / 60; ) { let moved = false; for (const way of [1, -1] as const) { const x = dials(n).find((q) => q.as === t.as && q.key === t.key)!, v = step(x, way, by); if (v === undefined) continue; const m = set(n, t.as, t.key, Math.round(v * 100) / 100), q = score(m); if (q > s + 1e-3) { n = m; s = q; moved = true; break; } } if (!moved) by /= 2; } } return [n, s]; };
  type Try = { n: Now; s: number; c: number; says: string }; const tries = (n: Now, good: (c: number) => boolean): Try[] => { const was = price(draft(n)); return dials(n).filter((x) => !x.d.trim).flatMap((x) => ([1, -1] as const).flatMap((way) => { const v = step(x, way, (x.d.hi - x.d.lo) / 20); if (v === undefined) return []; const m = set(n, x.as, x.key, v), c = price(draft(m)) - was; return good(c) ? [{ n: m, s: score(m), c, says: `${x.d.says}: ${Math.round(v * 10) / 10}${x.d.unit ? ` ${x.d.unit}` : ""}` }] : []; })); };
  function* tune(): Generator<Word, Seen[]> {
    let seen = everything(now); for (let k = 0; k < 6; k++) {
      const known = hard.size; learn(seen); let s = score(now);
      for (let q = 0; s < 0 && q < 30; q++) { [now, s] = trim(now, s); if (s >= 0) break; const l = tries(now, () => true).filter((t) => t.s > s + 1e-4); if (!l.length) break; const cost = (t: Try) => Math.max(t.c, 0.25), pick = l.filter((t) => t.s >= 0).sort((a, b) => a.c - b.c)[0] ?? l.sort((a, b) => (b.s - s) / cost(b) - (a.s - s) / cost(a))[0]; now = pick.n; s = pick.s; yield { says: pick.says, round: turn }; }
      if (s < 0) return everything(now);
      // Doing the job with room to spare: is there anything cheaper that still does?
      if (k < 3) for (let q = 0; q < 30; q++) { let got = false; for (const t of tries(now, (c) => c < -0.005).sort((a, b) => a.c - b.c)) { const [n, b] = t.s >= 0 ? [t.n, t.s] : t.s > -0.15 ? trim(t.n, t.s) : [t.n, t.s]; if (b >= 0) { now = n; s = b; got = true; yield { says: t.says, round: turn }; break; } } if (!got) break; }
      seen = everything(now); if (least(seen) >= 0) break; if (hard.size === known && k > 0 && seen.filter((x) => x.spare < 0).every((x) => hard.has(nameOf(x)))) break;
    } return seen;
  }
  /** What a gram more on this part costs the job, $: how much it takes off, against the cheapest way of getting that back. */
  const worth = (m: string, kg: number): number => { const s = score(now), off = (s - score(now, { of: { [m]: 1.25 } })) / (kg * 250); if (!(off > 1e-6)) return 0; const per = Math.max(0, ...tries(now, (c) => c > 0.005).map((t) => (t.s - s) / t.c)); return per > 1e-6 ? Math.min(0.25, off / per) : 0.02; };

  // ---- the parts ----
  const order = (r: Rig, d: Draft): Member[] => { const far = (id: string) => { let x = r.bone(memberNode(id)), n = 0; for (;;) { if (x.how) n++; if (x.on < 0) return x.link === 0 ? n : n + 100; x = r.bones.find((b) => b.link === x.on)!; } }; return [...d.members].sort((a, b) => far(b.id) - far(a.id)); };
  const tried: Record<string, Solved["tried"]> = {}, asks: Record<string, Solved["ask"]> = {}, kept = new Map<string, Made[] | No>();
  /** Why one way couldn't, how far it got before that, and what it had guessed it would cost. */ type Nay = { no: No; far: number; way: Way; about?: number };
  const holds = (m: Made) => m.proof.every((f) => f.ok), /** Another way of making it has to be this much cheaper before it takes the place of the one there is. Two that cost the same would take turns for ever. */ SWAP = 0.95;
  /** Every way bids, and the cheapest that holds wins. `at` is the workshop it's for: theirs, or theirs with a tool more, to see whether that would help. */
  const best = function* (a: Solved["ask"], had?: Made, at = shop, /** Only this way. */ only?: Way): Generator<Word, { top?: Made; nos: Nay[] }> {
    const list: Solved["tried"] = [], nos: Nay[] = [], out = (way: Way, no: No, far: number, total?: number, about?: number) => { list.push({ way: way.id, ...(total === undefined ? {} : { total }), no: no.no }); nos.push({ no, far, way, ...(about === undefined ? {} : { about }) }); }, extra = at === shop ? "" : at.tools.join();
    const could = (only ? [only] : o.ways).flatMap((w) => { const can = w.can(at); if (can !== true) { out(w, can, 0); return []; } const q = w.guess(a, at); if (isNo(q)) { out(w, q, 1); return []; } return [{ w, q }]; }).sort((x, y) => x.q.total - y.q.total); let top: Made | undefined; const real = (m: Made) => m.cost.total * (had && m.way === had.way ? SWAP : 1);
    for (const { w, q } of could) { yield { says: `${a.name}: trying ${w.name.charAt(0).toLowerCase()}${w.name.slice(1)}`, round: turn }; if (top && q.total > 1.6 * top.cost.total) { list.push({ way: w.id, total: q.total, no: `about $${q.total.toFixed(2)}, so it wasn't worked out any further` }); continue; } const key = `${w.id}|${extra}|${JSON.stringify(a)}`, got = kept.get(key) ?? w.bid(a, at, g, had?.way === w.id ? had : undefined); kept.set(key, got); if (isNo(got)) { out(w, got, 2, undefined, q.total); continue; } for (const m of got) { const ok = holds(m); if (ok) list.push({ way: w.id, total: m.cost.total }); else out(w, { no: m.proof.find((f) => !f.ok)!.says }, 3, m.cost.total); if (ok && (!top || real(m) < real(top) - 1e-9)) top = m; } }
    if (at === shop) tried[a.id] = [...(only ? (tried[a.id] ?? []).filter((x) => x.way !== only.id) : []), ...list]; return { ...(top ? { top } : {}), nos };
  };
  /** The tools that somebody who couldn't make it asked for. */
  const asked = (nos: Nay[], at = shop): Would[] => nos.flatMap(({ no }): Would[] => [...(no.would ?? []).filter((w) => w.do === "tool" && w.tool), ...(no.buy ? [{ do: "tool" as const, says: "", tool: no.buy }] : [])]).filter((w, i, l) => !at.tools.includes(w.tool!) && l.findIndex((x) => x.tool === w.tool) === i);
  /** Nothing they have can make it. So: the tool that would, or else the one reason that got furthest. */
  const refuse = function* (a: Solved["ask"], nos: Nay[]): Generator<Word, No> {
    const near = nos.filter((x) => x.far > 0 && (x.far > 1 || x.no.would?.length)).sort((x, y) => y.far - x.far)[0], no = `The tools you've ticked can't make the ${a.name.toLowerCase()}.`, tool = yield* helps(a, asked(nos));
    return tool ? { no, buy: tool.tool, would: [tool] } : { no: `${no}${near ? ` ${near.no.no}` : ""}`, would: near?.no.would?.slice(0, 1) };
  };
  /** The same design with one place on this part moved as somebody asked, if a block only guessed where that place is and nothing else on the part moves with it. */
  const nudged = (n: Now, id: string, w: Would): Now | undefined => {
    if (w.do !== "port" || !w.hold || !w.by) return undefined; const places = (q: Now) => { const d = draft(q); return new Map(d.members.find((m) => m.id === id)!.holds.map((h): [string, Vec] => [h.port.join("."), spotOf(d, h.port).at])); }, was = places(n), from = was.get(w.hold); if (!from) return undefined;
    for (const u of n.uses) for (const key of BLOCKS[u.block].guessed ?? []) { const v = Number(u.sizes[key]), go = sub(places(set(n, u.as, key, v + 1)).get(w.hold)!, from), far = dot(go, go); if (far < 1e-6) continue; const to = set(n, u.as, key, Math.round((v + dot(w.by, go) / far) * 10) / 10), now2 = places(to); if ([...was].every(([h, p]) => len(sub(now2.get(h)!, h === w.hold ? add(p, w.by!) : p)) < 0.2)) return to; }
    return undefined;
  };
  /** Somebody could make it, or make it for less, if something touched it a little further along. Each such offer is really tried, and only taken if it pays. */
  const offers = function* (id: string, name: string, nos: Nay[], ask: (n: Now) => Solved["ask"], top?: Made): Generator<Word, { n: Now; a: Solved["ask"]; top: Made } | undefined> {
    const port = (x: Nay) => x.no.would?.find((w) => w.do === "port" && w.hold && w.by), list = nos.filter((x) => port(x) && x.about !== undefined && (!top || x.about < SWAP * top.cost.total)).sort((x, y) => x.about! - y.about!);
    for (const x of list) { let n: Now | undefined = now, w = port(x); for (let k = 0; k < 3 && w; k++) { n = nudged(n, id, w); if (!n) break; yield { says: `${name}: ${w.says.charAt(0).toLowerCase()}${w.says.slice(1).replace(/\.$/, "")}, so trying that`, round: turn }; const a = ask(n), r: { top?: Made; nos: Nay[] } = yield* best(a, undefined, shop, x.way); if (r.top) { if (top && r.top.cost.total >= SWAP * top.cost.total) break; return { n, a, top: r.top }; } w = r.nos.map(port).find((q) => q); } }
    return undefined;
  };
  /** The cheapest tool, or two or three, that would make this part possible. Each is really tried, so that nobody buys one that doesn't help. */
  const helps = function* (a: Solved["ask"], named: Would[]): Generator<Word, Would | undefined> {
    const cost = (l: ToolId[]) => l.reduce((s, t) => s + toolPrice(t), 0), queue = named.map((w) => [w.tool!]), seen = new Set<string>(), list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
    for (let n = 0; n < 8 && queue.length; ) {
      queue.sort((p, q) => cost(p) - cost(q)); const l = queue.shift()!, id = [...l].sort().join(); if (seen.has(id) || cost(l) > WORTH) continue; seen.add(id); n++; const at = { ...shop, tools: [...shop.tools, ...l] }, { top: got, nos } = yield* best(a, undefined, at);
      if (got) return { do: "tool", tool: l[0], cost: cost(l), says: `With ${list(l.map(aTool))}, about $${Math.round(cost(l))}, it could be made: ${got.says.charAt(0).toLowerCase()}${got.says.slice(1).replace(/\.$/, "")}.` };
      if (l.length < 3) for (const w of asked(nos, at)) queue.push([...l, w.tool!]);
    }
    return undefined;
  };
  // What a hand does hardly changes from round to round, so it's only looked at again once something weighs a tenth more or less, or stands somewhere else.
  let felt = { key: "", kg: 0, l: [] as Heard[] }; const hands = (n: Now, r: Rig, b: ReturnType<typeof assemble>): Heard[] => { const key = JSON.stringify(n.uses.map((u) => u.sizes)); if (key !== felt.key || Math.abs(b.kg / felt.kg - 1) > 0.1) felt = { key, kg: b.kg, l: handled(g, r, b) }; return felt.l; };
  const hear = (n: Now): { heard: Heard[]; rooms: Ear[]; r: Rig; b: ReturnType<typeof assemble> } => {
    const heard: Heard[] = [], rooms: Ear[] = []; for (const { job, off } of [...jobs.map((job) => ({ job, off: AS_DRAWN })), ...hard.values()]) { let ear!: Ear; look(n, job, off, { ear: (e) => (ear = e) }); if (off === AS_DRAWN) rooms.push(ear); heard.push({ says: off === AS_DRAWN ? job.says : `${job.says} And ${off.says}.`, from: "run", times: MEASURES[job.measure].times ?? 1000, ear }); }
    const d = draft(n), r = rig(d); if (isNo(r)) throw new Stop(r); const b = assemble(g.k, g.e, r.m, { rough: true }); return { heard: [...heard, ...resting(g, r, b), ...hands(n, r, b)], rooms, r, b };
  };

  const rounds: Design["rounds"] = [], open: string[] = [], /** From the third round on a part is held to everything it was ever asked, so it can only get stronger, and the rounds come to an end. */ must: Record<string, Case[]> = {}, wayOf = (m?: Made) => m && o.ways.find((w) => w.id === m.way); let seen: Seen[] = [], settled = false;
  try {
    // How fine the steps have to be: until halving them changes no job's number by more than a hundredth of what was asked.
    yield { says: "Doing the job with stick figures, to see what pushes on what", round: 0, now }; for (; dt > 1.3e-4; dt /= 2) if (jobs.every((j) => { const [a, b] = [dt, dt / 2].map((v) => look(now, j, AS_DRAWN, v === dt ? {} : { dt: v }).got); return /* Not done either way: that's no reason for finer steps. */ a === b || Math.abs(a - b) < 0.01 * Math.abs(j.least ?? j.most ?? 1); })) break;
    for (turn = 1; turn <= (o.most ?? 6); turn++) {
      seen = yield* tune(); if (least(seen) < 0 && turn > 1) { rounds.push({ kg: 0, worst: least(seen), says: "it can't do the job with any of its numbers" }); break; }
      let moved = false; const names = order((() => { const r = rig(draft(now)); if (isNo(r)) throw new Stop(r); return r; })(), draft(now)).map((m) => m.id);
      for (const id of names) {
        const h = hear(now), d = draft(now), m = d.members.find((x) => x.id === id)!, kg = h.b.links[h.r.bone(memberNode(id)).link].kg, gram = m.gram ?? worth(id, kg), had = now.made[id], again = (n: Now) => { const q = hear(n); return askFor(g, q.r, q.b, q.heard, id, { gram, rooms: q.rooms }); }; let a = askFor(g, h.r, h.b, h.heard, id, { gram, rooms: h.rooms }); if (turn > 2) a.cases = must[id] = [...(must[id] ?? asks[id].cases), ...a.cases]; asks[id] = a;
        // Late on, a part that still holds stays as it is.
        if (had && turn > 2 && wayOf(had)?.prove?.(had, a, shop, g).every((f) => f.ok)) continue;
        const bid = yield* best(a, had), other = yield* offers(id, m.name, bid.nos, again, bid.top); if (other) { now = other.n; asks[id] = a = other.a; moved = true; if (must[id]) must[id] = a.cases; } const got = other?.top ?? bid.top; if (!got) return yield* refuse(a, bid.nos); if (!had || Math.abs(got.cost.kg / had.cost.kg - 1) > 0.02 || got.way !== had.way || got.pieces.length !== had.pieces.length) moved = true; now = { ...now, made: { ...now.made, [id]: got } }; yield { says: `${m.name}: ${got.says}`, round: turn, now };
      }
      // Real thicknesses go back into the blocks, so that nuts sit against wood.
      const d = draft(now), at = (u: Use, ref: string): { port: [string, string]; m?: Member } => { const [t, p] = ref.split("."), port: [string, string] = [`${u.as}.${t}`, p]; return { port, m: d.members.find((x) => x.holds.some((q) => q.port[0] === port[0] && q.port[1] === p)) }; };
      for (const u of now.uses) for (const [key, ref] of Object.entries(BLOCKS[u.block].thick ?? {})) { const { port, m } = at(u, ref), real = m && thickAt(g, d, m.id, port); if (real && Math.abs(real - Number(u.sizes[key])) > 0.15) { now = set(now, u.as, key, Math.round(real * 10) / 10); moved = true; } }
      // So does how hard a part really hangs on a port, once that's more than a fiftieth out.
      for (const u of now.uses) for (const [key, ref] of Object.entries(BLOCKS[u.block].falls ?? {})) { const { port, m } = at(u, ref), real = m && fallsAt(g, d, m.id, port); if (real !== undefined && Math.abs(real - Number(u.sizes[key])) > 0.02 * Number(u.sizes[key])) { now = set(now, u.as, key, Number(real.toPrecision(4))); moved = true; } }
      const w = rig(draft(now)); if (isNo(w)) return w; rounds.push({ kg: assemble(g.k, g.e, w.m, { rough: true }).kg, worst: least(seen), says: names.map((id) => `${asks[id].name}: ${now.made[id]!.says}`).join(" ") }); if (moved) continue;
      // The last word is for every job with every single thing a bit out, and for every part against everything the finished design does to it. Whatever fails goes round once more.
      yield { says: "Doing it all again, with everything a bit wrong", round: turn, now }; seen = everything(now, true); learn(seen); if (least(seen) < 0) continue;
      const h = hear(now), weak = names.filter((id) => { const made = now.made[id]!, prove = wayOf(made)?.prove; if (!prove) return false; const a = askFor(g, h.r, h.b, h.heard, id, { gram: asks[id].gram, rooms: h.rooms, all: true }), f = prove(made, a, shop, g); if (f.every((x) => x.ok)) { const sure = { ...made, proof: f }; /* The same part, so nothing has to be run again for it. */ ids.set(sure, idOf(made)); now = { ...now, made: { ...now.made, [id]: sure } }; asks[id] = a; return false; } must[id] = [...(must[id] ?? asks[id].cases), ...a.cases]; return true; });
      if (!weak.length) { settled = true; break; } if (turn === (o.most ?? 6)) open.push(...weak.map((id) => `The ${asks[id].name.toLowerCase()} doesn't hold everything the finished design does to it, and ${turn} rounds weren't enough to settle that.`));
    }
    if (!settled) { seen = everything(now, true); if (least(seen) >= 0 && !open.length) open.push(`Its parts still changed after ${rounds.length} rounds, so their pushes aren't settled.`); }
  } catch (e) { if (e instanceof Stop) return e.why; throw e; }
  const d = draft(now), solved = d.members.map((member): Solved => ({ member, ask: asks[member.id], made: now.made[member.id]!, tried: tried[member.id] ?? [] }));
  return { now, dt, seen, open, design: { wish, jobs, shop, picks: o.picks ?? {}, uses: now.uses, solved, rounds, status: { ready: false, jobs: [], cuts: [], apart: { order: [] }, open: ["not proved yet"] } } };
}
/** Carries a plain No out from deep inside. */
class Stop extends Error { constructor(readonly why: No) { super(why.no); } }
