// How to build it. Nobody writes this for a design: it comes apart in some order, and backwards that's how it goes together. The words come from the pieces, from the way each one came out, and from what had to be undone.
import type { Built, Step } from "../machine/model";
import { Rays, square } from "../machine/rays";
import type { ToolId } from "../materials/tools";
import { add, dot, mul, turned, type Vec } from "../sim/engine";
import { BLOCKS } from "./blocks";
import { MEASURES } from "./measures";
import { piecesOf, type How, type Stood } from "./ready";
import type { Draft } from "./rig";
import type { Job, JoinId, Solved, Status, Use } from "./types";

// ---- words ----
const low = (t: string) => (/^[A-Z][a-z]/.test(t) || /^A /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), stop = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], count = (n: number) => COUNT[n] ?? String(n), and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? "")), many = (t: string) => (/(s|x|ch|sh)$/.test(t) ? `${t}es` : `${t}s`);
/** "an M8 nut", "a washer". M, F, L, N, R, S and X are said "em", "eff" and so on when they stand for themselves. */
const an = (t: string) => `${/^[aeiou]/i.test(t) ? (/^(one|uni|use)/i.test(t) ? "a" : "an") : /^([FHLMNRSX](\d|[A-Z]| )|8|11|18)/.test(t) ? "an" : "a"} ${t}`;
/** What a tool is called with its size on it. */
const TOOL: Partial<Record<ToolId, (mm?: number) => string>> = { hexkeys: (mm) => (mm ? `a ${mm} mm hex key` : "a hex key"), spanners: (mm) => (mm ? `a ${mm} mm spanner` : "a spanner"), screwdrivers: () => "a screwdriver", drill: () => "the drill", hammer: () => "a hammer", pliers: () => "pliers", rivetgun: () => "the rivet gun", solderingiron: () => "the soldering iron", taps: () => "the tap" };
export const toolSays = (t: ToolId, mm?: number) => TOOL[t]?.(mm) ?? `the ${t}`;
/** The side it goes in from. It comes out this way, so that's where the hand is. */
export function side(way: Vec): string { const l: [number, string][] = [[way[2], "from above"], [-way[2], "from below"], [way[0], "from the front"], [-way[0], "from the back"], [way[1], "from the left"], [-way[1], "from the right"]], [far, says] = l.reduce((a, b) => (b[0] > a[0] ? b : a)); return far > 0.93 ? says : `${says}, at a slant`; }
const END: [Vec, string][] = [[[0, 1, 0], "left-hand end"], [[0, -1, 0], "right-hand end"], [[0, 0, 1], "top end"], [[0, 0, -1], "bottom end"], [[1, 0, 0], "front end"], [[-1, 0, 0], "back end"]], end = (way: Vec) => `the ${END.find(([v]) => dot(v, way) > 0.93)?.[1] ?? "free end"}`;
/** Joints that are turned with something. Everything else has its own words. */
const TURNED = new Set<JoinId>(["screw", "bolt", "woodscrew", "insert", "grub", "nut"]);
const WORK: Partial<Record<JoinId, string>> = { press: "Tap it in until it's all the way home.", glue: "Glue it, and leave it until the glue is hard.", plug: "Plug it in.", knot: "Tie it on, and pull the knot tight.", clip: "Press until it clicks." };

/** Everything a guide is written from. `order` is how it comes apart, `how` what each joint is, by the name the order uses. */
export type Telling = { d: Draft; b: Built; order: Status["apart"]["order"]; how: Map<string, How>; solved?: Solved[]; uses?: Use[]; tried?: { job: Job; got: number; worst: number }[] };
/** The steps to make it and put it together, from the first cut to the first go. */
export function guide({ d, b, order, how, solved = [], uses = [], tried = [] }: Telling): Step[] {
  const all = piecesOf(d), by = new Map(all.map((x) => [x.name, x])), at = new Map(all.map((x, i) => [x, i])), lent = (x: Stood) => d.things.find((t) => t.thing.id === x.thing)?.thing.from === "given", rays = new Rays(b), steps: Step[] = [];
  const put = (title: string, text: string, l: Stood[] = []) => { if (text) steps.push({ title: cap(title), text, ...(l.length ? { items: l.map((x) => b.m.items[at.get(x)!].key) } : {}) }); };
  // Short names, as long as nothing else has the same one.
  const head = (n: string) => n.split(/[,:]/)[0].trim(), clash = new Map<string, Set<string>>(); for (const x of all) { const h = head(x.piece.name); clash.set(h, (clash.get(h) ?? new Set()).add(x.piece.name)); }
  const called = (x: Stood) => low(clash.get(head(x.piece.name))!.size > 1 ? x.piece.name.replace(/[,:] ?(.*)$/, " ($1)") : head(x.piece.name)), alone = (x: Stood) => all.filter((y) => y.piece.name === x.piece.name).length === 1, whose = (x: Stood) => low(x.thing ? d.things.find((t) => t.thing.id === x.thing)!.thing.name : d.members.find((m) => m.id === x.member)!.name);
  /** "the arm, two M8 washers and an M8 nut". A part made of many pieces is said once, by its own name. */
  const listed = (of: Stood[]): string => { const l = of.filter((x) => !x.piece.own || of.length === 1), seen = new Set<string>(), out: string[] = []; for (const x of l) { if (x.member && all.filter((y) => y.member === x.member).every((y) => l.includes(y))) { if (!seen.has(x.member)) { seen.add(x.member); out.push(`the ${whose(x)}`); } continue; } if (seen.has(x.piece.name)) continue; seen.add(x.piece.name); const n = l.filter((y) => y.piece.name === x.piece.name).length, k = called(x); out.push(n > 1 ? `${count(n)} ${/\(/.test(k) ? k.replace(/^(.*?)( \()/, (_, a, z) => many(a) + z) : many(k)}` : alone(x) ? `the ${k}` : an(k)); } return and(out); };
  /** One after the other. Alike ones are counted together only when they're next to each other. */
  const inTurn = (l: Stood[]): string => { const runs: Stood[][] = []; for (const x of l) if (runs.at(-1)?.[0].piece.name === x.piece.name) runs.at(-1)!.push(x); else runs.push([x]); return and(runs.map(listed)); };

  // ---- how things sit on each other ----
  /** How far a piece reaches along a line, and square to it. */
  const reach = (x: Stood, way: Vec) => { const i = at.get(x)!, [u, v] = square(way), s = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], { R, t } = rays.at[i]; for (const q of b.shapes[i]) for (let k = 0; k < q.positions.length; k += 3) { const w = add(turned(R, [q.positions[k], q.positions[k + 1], q.positions[k + 2]]), t); [u, v, way].forEach((a, j) => { const c = dot(w, a); if (c < s[2 * j]) s[2 * j] = c; if (c > s[2 * j + 1]) s[2 * j + 1] = c; }); } return { u, v, lo: s[4], hi: s[5], wide: Math.max(s[1] - s[0], s[3] - s[2]), mid: add(add(mul(u, (s[0] + s[1]) / 2), mul(v, (s[2] + s[3]) / 2)), mul(way, (s[4] + s[5]) / 2)) }; };
  /** How thick a long piece is in its middle, where it has no head. */
  const shank = (x: Stood, way: Vec, s: ReturnType<typeof reach>): number => { let r = Infinity; for (const f of [-0.15, 0, 0.15]) for (const a of [s.u, s.v]) { const l = rays.through(at.get(x)!, add(add(s.mid, mul(way, f * (s.hi - s.lo))), mul(a, -s.wide - 5)), a); if (l.length) r = Math.min(r, (l.at(-1)![1] - l[0][0]) / 2); } return Number.isFinite(r) ? r : s.wide / 2; };
  /** Everything a long thin piece goes through, from the side it goes in at. It has to be on all sides of it: what only lies beside it doesn't count. */
  const through = (x: Stood, way: Vec, here: Iterable<Stood>): Stood[] => {
    const s = reach(x, way); if (x.piece.soft || s.hi - s.lo < 2.5 * s.wide) return []; const r = shank(x, way, s), out: { x: Stood; at: number }[] = [], zero = dot(s.mid, way);
    // A plate for a 12 mm bolt sits loose on an 8 mm rod, so it's looked for further and further out.
    for (const y of here) { if (y === x || y.piece.soft) continue; for (const f of [r + 0.7, 1.3 * r + 1.2, 1.7 * r + 1.6, 2.2 * r + 2]) { const hits = [0.4, 1.19, 1.97, 2.76, 3.54, 4.33, 5.11, 5.9].map((a) => rays.through(at.get(y)!, add(s.mid, add(mul(s.u, f * Math.cos(a)), mul(s.v, f * Math.sin(a)))), way).filter(([p, q]) => q + zero > s.lo && p + zero < s.hi && q - p > 0.2)); if (!hits.every((h) => h.length)) continue; for (const [p, q] of hits.reduce((m, h) => (h.length < m.length ? h : m))) out.push({ x: y, at: (p + q) / 2 }); break; } }
    return out.sort((p, q) => q.at - p.at).map((o) => o.x);
  };
  const via = (l: Stood[]) => { const n = new Map<Stood, number>(); return l.map((x) => { const k = (n.get(x) ?? 0) + 1, all = l.filter((y) => y === x).length; n.set(x, k); return all > 1 ? `${k === 1 ? "one side" : k === all ? "the other side" : "the middle"} of the ${called(x)}` : alone(x) ? `the ${called(x)}` : an(called(x)); }); };
  /** What to do to each thing that joins them, one tool at a time. */
  const doing = (ids: string[]): string => {
    const tools = new Map<string, string[]>(), rest: string[] = []; for (const id of ids) { const h = how.get(id); if (!h) continue; const { j, says } = h, n = h.parts.map((p) => by.get(p)!); if (TURNED.has(j.how)) { const t = j.tool ? toolSays(j.tool, j.size) : "your fingers"; tools.set(t, [...(tools.get(t) ?? []), says ? low(says) : n.length ? listed(n) : "it"]); } else { const t = says ? stop(says) : j.how === "pin" && n.length ? `Push ${listed(n)} in.` : (WORK[j.how] ?? ""); if (t) rest.push(t); } }
    return [...[...tools].map(([t, l]) => `Do up ${and(l)} with ${t}.`), ...rest].join(" ");
  };

  // ---- measure, cut, and make ----
  // What the drawing only guessed gets measured before anything is cut.
  for (const { thing: t } of d.things) for (const s of t.says ?? []) if (s.first === "measure") put(s.title, stop(s.text), all.filter((x) => x.thing === t.id));
  const cuts = new Map<string, Stood[]>(); for (const x of all) if (x.piece.cut && !x.piece.own) { const k = x.piece.search ?? x.piece.name; cuts.set(k, [...(cuts.get(k) ?? []), x]); }
  if (cuts.size) { const l = [...cuts.values()], hard = l.filter((q) => !q[0].piece.soft), soft = l.filter((q) => q[0].piece.soft), say = (q: Stood[]) => q.map((x) => `${x.piece.cut} mm for ${alone(x) ? `the ${called(x)}` : an(called(x))}`), stuff = (q: Stood[]) => low((q[0].piece.search ?? q[0].piece.name).replace(/ \d+(\.\d+)? m$/, "")); put("Cut to length", [...hard.map((q) => `Saw the ${stuff(q)}: ${and(say(q))}.`), ...(hard.length ? ["File the ends clean. On a threaded rod, run a nut on before you saw: when you take it off again it puts the thread right."] : []), ...soft.map((q) => `Cut the ${stuff(q)}: ${and(say(q))}.`)].join(" "), l.flat()); }
  for (const s of solved) for (const q of s.made.steps) put(q.title, q.text, all.filter((x) => x.member === s.member.id && (!q.pieces.length || q.pieces.includes(x.piece.id))));
  const mine = (id: string) => all.filter((x) => x.thing === id), told = new Set<string>(); for (const { thing: t } of d.things) for (const s of t.says ?? []) if (s.first === true) put(s.title, stop(s.text), mine(t.id));

  // ---- put together: how it came apart, backwards ----
  type Lot = { in: Stood[]; way: Vec; up: string[]; via: Stood[]; on?: Stood; /** Screws that go in last, to hold it there. */ fix: Stood[] };
  const moved = new Set(order.flatMap((m) => m.pieces)), base = all.filter((x) => !moved.has(x.name) && !lent(x)), lots: Lot[] = [...order].reverse().map((m) => ({ in: m.pieces.map((p) => by.get(p)!).filter((x) => !lent(x)), way: m.way, up: [...m.undo].reverse(), via: [], fix: [] })).filter((l) => l.in.length || l.up.length); if (!base.length && lots.length) base.push(...lots.shift()!.in);
  const here = new Set(base), waits = new Set<Stood>(), done: Lot[] = [];
  for (const l of lots) {
    // Nothing but the screws of what's done up here: that's the end of putting on whatever they hold. A nut on a rod is another matter: it goes on after its washer.
    if (l.in.length && l.up.length && l.in.every((x) => l.up.some((id) => { const h = how.get(id); return h && !h.j.stays && h.parts.includes(x.name); }))) { const was = [...done].reverse().find((q) => q.in.some((x) => l.up.some((id) => how.get(id)!.holds.includes(x.name)))) ?? done.at(-1); for (const x of l.in) here.add(x); if (was) { was.fix.push(...l.in); was.up.push(...l.up); } else done.push({ ...l, in: [], fix: l.in }); continue; }
    const main = l.in.find((x) => !x.piece.soft) ?? l.in[0]; if (main) { l.via = through(main, l.way, [...here, ...l.in]); if (!l.via.length && !main.piece.soft) l.on = [...here].find((x) => !waits.has(x) && through(x, l.way, l.in).includes(main)); }
    // Whatever only hung in the air until this went through it belongs to this step.
    if (l.via.length) for (let k = done.length - 1; k >= 0; k--) { const q = done[k]; if (q.in.length && !q.up.length && q.in.every((x) => waits.has(x)) && q.in.some((x) => l.via.includes(x))) { done.splice(k, 1); l.in.push(...q.in); for (const x of q.in) waits.delete(x); } }
    if (!l.up.length && !l.via.length && !l.on) for (const x of l.in) waits.add(x); for (const x of l.in) here.add(x);
    // One washer, plate or nut after another on the same end of the same rod is one step, whatever goes on its other end in between.
    let was: Lot | undefined; if (l.on) for (let k = done.length - 1; k >= 0 && done[k].on === l.on; k--) if (dot(done[k].way, l.way) > 0.99) { if (!done[k].up.length) was = done[k]; break; } if (was) { was.in.push(...l.in); was.up.push(...l.up); } else done.push(l);
  }
  const fast = new Set<string>(), placed = new Set<Stood>();
  /** What's joined for good before it goes in. */
  const before = (l: Stood[]) => { const names = new Set(l.map((x) => x.name)); for (const [id, h] of how) { if (h.j.undo !== "never" || fast.has(id) || ![...h.holds, ...h.parts].every((n) => names.has(n))) continue; fast.add(id); const m = h.holds.map((n) => by.get(n)!); if (m.every((x) => x.member && x.member === m[0].member) || /as it comes$/.test(id)) continue; const text = doing([id]), others = [...new Set(m.map(whose))]; if (text && others.length > 1) put(`Join ${and(others.map((x) => `the ${x}`))}`, text, l.filter((x) => h.holds.includes(x.name) || h.parts.includes(x.name))); } };
  const after = (l: Stood[]) => { for (const x of l) placed.add(x); for (const { thing: t } of d.things) { if (told.has(t.id) || !l.some((x) => x.thing === t.id) || !mine(t.id).every((x) => placed.has(x))) continue; told.add(t.id); for (const s of t.says ?? []) if (!s.first) put(s.title, stop(s.text), mine(t.id)); } };
  /** Whatever's joined to it for good comes along with it. */
  const along = (x: Stood, l: Stood[]) => { const got = new Set([x]); for (let grew = true; grew; ) { grew = false; for (const h of how.values()) { const m = [...h.holds, ...h.parts].map((n) => by.get(n)!); if (h.j.undo === "never" && m.some((y) => got.has(y))) for (const y of m) if (!got.has(y) && l.includes(y)) { got.add(y); grew = true; } } } return [...got]; };
  const alike = (p: Lot, q: Lot) => p.in.length === q.in.length && p.in.every((x, i) => x.piece.name === q.in[i].piece.name) && p.on === q.on && dot(p.way, q.way) < -0.99;
  before(base); if (base.length) put(`Start with ${listed(base)}`, `Put ${base.length > 1 ? "them" : "it"} on the table with the front away from you. Then left and right are the same for you as they are here.`, base); after(base); const title = (x: Stood) => (x.member && all.filter((y) => y.member === x.member).length > 1 ? called(x) : whose(x));
  for (let k = 0; k < done.length; k++) {
    const l = done[k], q = l.on && done[k + 1] && alike(l, done[k + 1]) ? done[++k] : undefined, all_ = [...l.in, ...l.fix, ...(q ? [...q.in, ...q.fix] : [])], up = [...l.up, ...(q?.up ?? [])], main = l.in.find((x) => !x.piece.soft) ?? l.in[0], text: string[] = [], spanners = up.map((id) => how.get(id)!).some((h) => h.j.tool === "spanners"); before(all_);
    if (l.via.length) { const names = via(l.via), both = l.via.length === 2 && l.via[0] === l.via[1]; if (both) names.splice(0, 2, `both sides of the ${called(l.via[0])}`); text.push(`Slide ${listed(along(main, l.in.filter((x) => !l.via.includes(x))))} in ${side(l.way)}. ${names.length > 1 ? `It goes through these, in this order: ${and(names)}.${l.via.some((x) => l.in.includes(x)) ? " Hold each loose one in its place as the end comes through." : ""}` : `It goes through ${names[0]}.`}`); }
    else if (l.on) text.push(q ? `On both ends of the ${called(l.on)} go the same, in this order: ${inTurn(l.in)}.` : l.in.length > 1 ? `On ${end(l.way)} of the ${called(l.on)} go, in this order: ${inTurn(l.in)}.` : `Put ${listed(l.in)} on ${end(l.way)} of the ${called(l.on)}.`);
    else if (l.in.length && !(main.piece.soft && up.length)) text.push(`Put ${listed(l.in)} in its place, ${side(l.way)}.`.replace(/ in its place/, l.in.length > 1 ? " in their places" : " in its place"));
    // Something soft that says for itself how it's tied on needs nothing more.
    const own = main?.piece.soft && d.things.find((t) => t.thing.id === main.thing)?.thing.says?.some((s) => !s.first), work = own ? "" : doing(up); if (work) text.push(work); if (spanners) text.push("Hold the nut at the other end still with a second spanner or with pliers, or the rod turns with it."); put(main ? `Fit the ${title(main)}` : "Do it up", text.join(" "), all_); after(all_);
  }
  for (const { thing: t } of d.things) if (t.from === "given") for (const s of t.says ?? []) if (!s.first) put(s.title, stop(s.text), mine(t.id));

  // ---- set it, load it, and the first go ----
  for (const f of d.files ?? []) put(`Load ${f.name}`, stop(f.says));
  for (const { job, got, worst } of tried) { const t = MEASURES[job.measure].tries?.(job, { got, worst }); if (t) put(`Try it: ${low(MEASURES[job.measure].says)}`, t); }
  for (const u of uses) { const l = Object.entries(BLOCKS[u.block]?.dials ?? {}).filter(([, q]) => q.trim); for (const [k, q] of l) put("If it isn't quite right", `${cap(q.says)} is what you change by hand. It starts at ${u.sizes[k]}${q.unit === "°" ? "°" : ` ${q.unit}`}. ${q.does ? `${stop(q.does)} ` : ""}Change it a little at a time, and try it again after each change.`, all.filter((x) => x.thing?.startsWith(`${u.as}.`))); }
  return steps;
}
