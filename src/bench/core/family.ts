// Turns a design that was worked out back into something to look at, try, check and build. This is the big half: `kept.ts` fetches it when there's such a design to show.
// Nothing gets worked out here. What a part looks like, what it's for and whether the design is proved were all written down when it was, and this only reads it.
import type { Finding } from "../lab/finding";
import type { Asked, Machine, Stock } from "../machine/model";
import type { Family } from "../machine/family";
import { MATERIALS } from "../materials";
import { MEASURES } from "./measures";
import { bringCore, keyOf, WORKED, type Done, type Kept } from "./kept";
import { lay, plan } from "./lay";
import { unpack } from "./pack";
import { rig, type Draft, type Rig } from "./rig";
import { spotsOf } from "./spots";
import { isNo, type Made, type Piece } from "./types";

const round = (v: number) => Math.round(v * 10) / 10, cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => (/^[A-Z][a-z]/.test(t) || /^A /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** What was worked out, if it was worked out from just these jobs and tools and still fits the blocks as they are now. */
const had = new WeakMap<Kept, { out?: string; done?: Done }>();
export function doneOf(k: Kept): Done | undefined {
  const h = had.get(k); if (h && h.out === k.out) return h.done; let done: Done | undefined;
  try { const d = k.out ? unpack(k.out) : undefined; if (d && d.key === keyOf(k)) { const now = spotsOf(lay("", d.uses, { made: d.made })); if (Object.keys(now).every((id) => d.spots[id]?.length === now[id].length && now[id].every((p, i) => p.every((v, j) => Math.abs(v - d.spots[id][i][j]) <= 0.015)))) done = d; } } catch { /* a block that isn't there any more: then it's worked out again */ }
  had.set(k, { out: k.out, done }); return done;
}

/** What one piece is cut from, for the shopping list and the drawings. Prints are bought by weight, and what's bought is bought as it is. */
export function stockOf(p: Piece, made: Made): Stock | undefined {
  const b = p.blank, id = p.stuff; if (!b || !id || b.way === "print") return undefined; const m = MATERIALS[id], why = made.set[0]?.says ?? "", base = { id, name: m.name, why, kg: p.kg, cost: p.price, mind: [] as string[] };
  if (b.way === "stick") return { ...base, thick: b.t, cut: `${round(b.w)} × ${round(b.t)} mm, ${round(b.long)} mm long`, want: { sticks: [{ mat: id, section: `${round(b.w)} × ${round(b.t)}`, cuts: [{ long: b.long }] }] } };
  if (b.way === "rod") return { ...base, thick: b.d, cut: `${round(b.d)} mm${b.thread ? ` ${b.thread} threaded` : ""} rod, ${round(b.long)} mm long`, want: { sticks: [{ mat: id, section: `⌀${round(b.d)}`, cuts: [{ long: b.long }] }] } };
  const xs = b.line.map((q) => q[0]), ys = b.line.map((q) => q[1]), s = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].sort((x, y) => y - x); return { ...base, thick: b.t, cut: `${round(s[0])} × ${round(s[1])} mm, ${round(b.t)} mm thick`, want: { boards: [{ mat: id, t: b.t, L: s[0], W: s[1] }] } };
}

/** Writes on the machine whatever isn't shape: the guide, the tools, what each piece is for, what to look out for, and how sure anybody can be. */
function dress(m: Machine, d: Draft, k: Kept, done?: Done): Machine {
  const things = d.things.map((t) => t.thing), proof = done?.proof, went = (id: string) => proof?.went.find((w) => w.job === id);
  m.family = WORKED; m.steps = done?.steps ?? []; if (done?.tools.length) m.tools = done.tools; for (const f of d.files ?? []) m.code[f.name] = f.text;
  // A job that always comes along, like holding still until it's told to go, is only worth a word when it fails.
  m.facts = k.jobs.flatMap((j) => { if (j.set === "rule") return []; const w = went(j.id), q = MEASURES[j.measure]; return w && q && Number.isFinite(w.got) ? [{ id: j.measure, label: q.fact ?? cap(j.measure), value: w.got, unit: j.unit, better: q.better }] : []; });
  // Which piece is cut from what, how prints are printed, and what it would be like without each bought thing.
  const stock: Record<string, Stock> = {}, prints: NonNullable<Machine["prints"]> = {}, does: Record<string, string> = {};
  for (const x of d.members) for (const p of d.made[x.id]?.pieces ?? []) { const s = stockOf(p, d.made[x.id]!); if (s) stock[p.id] = s; if (p.blank?.way === "print") prints[p.id] = [p.blank.walls, p.blank.fill]; } if (Object.keys(stock).length) m.stock = stock; if (Object.keys(prints).length) m.prints = prints;
  for (const c of proof?.cuts ?? []) { const t = things.find((x) => x.name === c.piece); if (t && c.fails) for (const p of t.pieces.slice(0, 1)) does[p.id] = `Without it, ${low(c.fails).replace(/^(it can't even start):.*$/, "$1").replace(/\.$/, "")}`; }
  m.use = { works: k.jobs.map((j) => j.says).join(" "), does, where: d.place === "floor" ? "floor" : "desk" };
  m.play.hint = (d.acts ?? []).map((a) => a.says).filter(Boolean).join(" ");
  // What can hurt somebody or break something, and whatever nobody has settled.
  const said = new Set<string>(); for (const t of things) for (const x of t.dangers ?? []) { const all = typeof x === "string" ? x : `${x.what} ${x.so}`; if (said.has(all)) continue; said.add(all); m.notes.push({ level: "warn", ...(typeof x === "string" ? { title: t.name, detail: x, care: true as const } : { title: x.what, detail: x.so, care: x.harm }) }); }
  // What to buy to use it with isn't a part of it, so it goes on the list by itself.
  for (const get of things.flatMap((t) => t.get ?? [])) if (!m.extras.some((x) => x.name === get.name)) m.extras.push({ ...get, qty: 1 });
  // Nor is the glue that a part is put together with, and the guide asks for it. Shops ask 4 to 5.40 dollars for 8 fl oz of wood glue, and 7.50 for a waterproof one: walmart.com, staples.com and parts-express.com, as a search showed them in December 2026.
  const glued = Object.entries(done?.made ?? {}).flatMap(([id, x]) => { const says = [...x.joins, ...x.grips].map((j) => j.says ?? "").concat(x.steps.map((s) => s.text)).join(" "); return /wood glue/i.test(says) ? [{ name: `the ${low(d.members.find((q) => q.id === id)?.name ?? id)}`, wet: /waterproof wood glue/i.test(says) }] : []; }), wet = glued.some((x) => x.wet); if (glued.length && !m.extras.some((x) => /wood glue/i.test(x.name))) m.extras.push({ name: wet ? "Waterproof wood glue, 250 ml" : "Wood glue (PVA), 250 ml", qty: 1, price: wet ? 7.5 : 5, why: `For ${glued.map((x) => x.name).join(" and ")}. Leave it out if you have some.` });
  if (!proof) m.notes.unshift({ level: "stop", title: "Not worked out yet", detail: "This is only a stick figure of it. Its parts still have to be worked out and tried." }); else for (const [i, x] of proof.open.entries()) m.notes.unshift({ level: "stop", title: proof.open.length > 1 ? `Not settled yet (${i + 1})` : "Not settled yet", detail: x });
  // The proof was made in the simulator, with this very design. Checks that guess how a drawing might be used have nothing to add to it.
  const seen = new Set<string>(), own: Finding[] = [...things.flatMap((t) => t.checks ?? []), ...(d.checks ?? [])], parts = Object.entries(done?.made ?? {}).flatMap(([id, x]) => x.proof.map((f): Finding => ({ ...f, id: `${id}-${f.id}`, name: `${d.members.find((q) => q.id === id)?.name ?? id}: ${low(f.name)}` }))), finds = [...(proof?.jobs ?? []), ...own, ...parts].filter((f) => !seen.has(f.id) && !!seen.add(f.id)); m.finds = () => finds;
  const asks = k.jobs.flatMap((j): Asked[] => { const w = went(j.id), q = MEASURES[j.measure], limit = j.least ?? j.most; return w && q && limit !== undefined && Number.isFinite(w.got) && Number.isFinite(w.worst) ? [{ id: j.measure, says: j.says, limit, unit: j.unit, better: q.better, got: w.got, worst: w.worst, test: q.tries?.(j, w) ?? "Try it, and measure it", by: j.set === "said" ? "you" : "bench" }] : []; });
  m.proof = { asks, ready: !!proof?.ready, works: !!proof && proof.jobs.length > 0 && proof.jobs.every((f) => f.ok || f.advice), runs: proof?.runs ?? 0, says: proof ? k.jobs.flatMap((j) => { const w = went(j.id); if (j.set === "rule" && proof.jobs.every((f) => f.ok || f.advice || !f.id.endsWith(`-${j.id}`))) return []; return w ? [`${j.says} ${Number.isFinite(w.got) ? `It did ${Number(w.got.toPrecision(3))} ${j.unit}, and ${Number.isFinite(w.worst) ? `${Number(w.worst.toPrecision(3))} ${j.unit}` : "nothing"} at worst, when ${w.when}.` : "It never did."}`] : []; }) : [] };
  return m;
}

/** Lets whoever tries it on screen see how it does its job, measured the way the proof measures it. */
function shown(r: Rig, k: Kept): Machine {
  const { m } = r, was = m.play.brain, jobs = k.jobs.filter((j) => MEASURES[j.measure]?.shows); if (!jobs.length) return m;
  m.play.brain = (s) => { const own = was(s); let eyes: { look(t: number): void; says(): [string, string][] }[] | undefined; return { ...own, tick: (dt, want) => { eyes ??= jobs.map((job) => MEASURES[job.measure].shows!({ s, rig: r, job, get: <T,>(id: string) => r.got<T>(s, id)! })); for (const e of eyes) e.look(s.w.t); own.tick(dt, want); }, hud: () => [...(own.hud?.() ?? []), ...(eyes ?? []).flatMap((e) => e.says())] }; }; return m;
}

const known = new WeakMap<Kept, Family>();
export function family(k: Kept): Family {
  const was = known.get(k); if (was) return was;
  const f: Family = { id: WORKED, name: cap(k.thing), what: k.thing, slots: [], ready: [], build(_, look, e, kernel) {
    const done = doneOf(k), o = { look: { color: look.color, accent: look.accent } }; let d: Draft;
    if (done) d = lay(cap(k.thing), done.uses, { ...o, made: done.made, dt: done.dt }); else { if (!kernel) throw new Error("The solid modeller isn't loaded yet."); const uses = plan(k.jobs, k.shop, { k: kernel, e }, { picks: k.picks }); if (isNo(uses)) throw new Error(uses.no); d = lay(cap(k.thing), uses, o); }
    const r = rig(d); if (isNo(r)) throw new Error(r.no); return dress(shown(r, k), d, k, done);
  } }; known.set(k, f); return f;
}
bringCore({ family, fresh: (k) => !!doneOf(k)?.proof });
