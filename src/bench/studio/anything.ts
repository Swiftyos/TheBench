// Anything somebody types, as a design. A bigger model draws it, if there's one here that can. If not, the nearest thing the bench knows is made into theirs, and if nothing is near, it's put together from the pieces the small model names. Whatever comes out is built and checked like everything else on the bench.
import { tried } from "../draw/check";
import { drawnOf, ideaFrom, isDrawn, type Drawing, type Over } from "../draw/idea";
import { Wrong } from "../draw/read";
import { draw } from "../draw/shape";
import { base64, FROM, png, shoot } from "../machine/shoot";
import { SCRATCH } from "../things/any/family";
import type { Idea } from "../things/any/way";
import { mustSays, wishes } from "./brief";
import { off, quick, strong, trial, type Check } from "./checks";
import { drawIt, oddIn, type Drew, type Hands, type Pen, type Seen, type Wanted } from "./drawn";
import { watch } from "./fixes";
import { same, startFrom, type KnownThing } from "./known";
import { plainly, said as about, UNIT_NAMES } from "./meant";
import { build, measures, wish, type Entry, type Made, type Plan } from "./plan";
import { carried, figuresIn, numbersOf, shownIn } from "./shown";
import type { Bench, Event } from "./studio";
import { ideaOf, mustsOf, wayOf } from "./ways";

/** What a bench needs to make anything at all. */
export type Help = { /** A model that draws. */ pen?: Pen; /** The things the bench knows, for when nobody here can draw. Its own, unless somebody hands it others. */ library?: KnownThing[]; /** `false` when there's nobody to name its parts, so nothing is put together from them. */ parts?: false };
/** The things the bench has drawings of. */
export const known = async (): Promise<KnownThing[]> => (await import("../draw/things.json")).default as KnownThing[];
type B = Pick<Bench, "kernel" | "e" | "mind" | "signal" | "shop"> & Help;
type Put = (who: Entry["who"], what: string, pick: string, because: string) => Event;
const low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), some = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), an = (t: string) => (/^(an?|the|some|two|three) /i.test(t) || /[^s]s$/.test(t) ? t : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t}`), pause = () => new Promise<void>((go) => setTimeout(go, 0));
/** Its name, cut between words. */
const nameFor = (thing: string) => { let out = ""; for (const w of thing.trim().split(/\s+/)) { if (`${out} ${w}`.trim().length > 26) break; out = `${out} ${w}`.trim(); } out = out.replace(/ (?:with|for|and|of|in|on|a|an|the)$/i, ""); return (out || thing.slice(0, 26)).replace(/^./, (c) => c.toUpperCase()); };
/** What it does, or their own first sentence when nobody said. */
const says = (ask: string, idea: Idea) => idea.works || (ask.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/)[0] ?? "").slice(0, 140).replace(/^./, (c) => c.toUpperCase());
/** A plan for something that isn't one of the ready-made kinds. */
export const planOf = (ask: string, idea: Idea, o: { log?: Entry[]; by?: string; shop?: Bench["shop"] } = {}): Plan => ({ v: 1, ask, name: nameFor(idea.name), blurb: says(ask, idea), sort: "thing", way: SCRATCH, made: idea, extras: [], works: idea.works, tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: o.log ?? [], ...(o.by ? { by: o.by } : {}), ...(o.shop ? { shop: o.shop } : {}) });
/** The same, held to the numbers they said and to what matters most to them. */
export const firmPlan = (b: Pick<Bench, "kernel" | "e"> & { shop?: Bench["shop"] }, ask: string, idea: Idea, o: { log: Entry[]; by: string }, put: Put): { plan: Plan; made: Made; said: Event[] } => pinned(b, planOf(ask, idea, { ...o, ...(b.shop ? { shop: b.shop } : {}) }), put);
/** Whoever drew or mixed it had read their numbers. Here each of them is held against what came out. One that can't be seen in it, and that nobody says they used, is said out loud. `only` is for one that was worked out from the rest: it's held to these, and the others count as used when they're in what it was worked out from. */
export function pinned(b: Pick<Bench, "kernel" | "e">, first: Plan, put: Put, only?: string[]): { plan: Plan; made: Made; said: Event[] } {
  const { ask } = first, heard = first.made?.heard; let plan = first; if (heard) { const { heard: _, ...made } = first.made!; plan = { ...first, made }; } const made = build(b.kernel, b.e, plan), ms = measures(made), said: Event[] = [], box = made.hi.map((v, i) => v - made.lo[i]);
  const core = plan.core && { ...plan.core, out: undefined }, from = plan.mix ?? core, thing = plan.made?.thing ?? plan.mix?.thing ?? plan.core?.thing ?? "", read = plainly(ask, about(ask, [plan.name, thing]), { deep: box[0], wide: box[1], tall: box[2] }), bears = plan.made?.bears && !plan.made.bears.guess ? plan.made.bears.kg : undefined, quoted = plan.log.map((x) => x.because).join(" ");
  const told = shownIn(read.list, made, ms, { heard, bears, thing }), loose = [...new Set(told.flatMap((x) => (x.to === "say" && !(from && (carried(from, x.s) || quoted.includes(`"${x.s.raw}"`))) ? [x.s.bit && told.some((y) => y.to === "must" && y.s.raw === x.s.raw) ? x.s.bit : x.s.raw] : [])))]; if (read.unit && !only && told.some((x) => x.to === "must" && x.s.bare)) said.push(put("bench", "Unit", `Read as ${UNIT_NAMES[read.unit.is]}`, `You said "${read.unit.raw.slice(0, 60)}" and no unit. That's what makes sense for something like this`));
  for (const x of told) { if (x.to !== "must" || (only && !only.includes(x.s.dim)) || plan.brief.musts.some((y) => y.id === x.m.id)) continue; plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts, x.m] } }; said.push(put("you", "Has to be", mustSays(x.m), `You said "${x.s.raw}"`)); }
  if (bears && !plan.log.some((x) => x.what === "Has to carry")) for (const x of told) if (x.to === "fine" && x.s.dim === "mass" && x.s.role !== "idle") { said.push(put("you", "Has to carry", `${bears} kg`, `You said "${x.s.raw}"`)); break; }
  if (loose.length) plan = { ...plan, brief: { ...plan.brief, loose } };
  const goals = wishes(ask, ms).filter((g) => !/tiny|small|compact|pocket|mini|little/.test(g.because ?? "")); if (goals.length) { plan = { ...plan, brief: { ...plan.brief, goals } }; said.push(put("you", "What matters most", some(goals.map(wish)), goals[0].because ?? "")); } return { plan, made, said };
}
/** Where it's used and what it has to stand up to, by their own words. */
const stands = (ask: string, w: Wanted, idea: Idea): Idea => { const { hot, out, wet, food, child, bears } = mustsOf(ask, w, "case", idea.W); return { ...idea, ...(hot ? { hot } : {}), ...(out ? { out } : {}), ...(wet ? { wet } : {}), ...(food ? { food } : {}), ...(child ? { child } : {}), ...(bears && !bears.guess ? { bears } : {}) }; };

// ---- whether it's right ----
/** Glue and stitches are the bench's own business. Nobody has to draw it again for want of those. */
const stuck = (c: Check) => c.id.startsWith("hold-") && !!c.finding?.fixes?.some((f) => "fix" in f.change);
/** Everything there is to say against it, for whoever drew it: what stops it going together, and then what stops it doing its job. */
export function handsFor(b: B, ask: string, w: Wanted, /** The plan a program belongs in, when it's a design that's there already. */ as?: (prog: string) => Plan): Hands & { idea(prog: string): Idea; made(prog: string): Made | undefined } {
  const had = new Map<string, { seen: Seen; idea?: Idea; made?: Made }>();
  const look = (prog: string) => {
    const was = had.get(prog); if (was) return was; let out: { seen: Seen; idea?: Idea; made?: Made };
    try {
      const own = as?.(prog), plain = own ? (own.made as Idea & { draw: Drawing }) : ideaFrom(prog, { ask, thing: w.thing, works: w.works }), t = tried(b.kernel, b.e, plain); if (!t.b) out = { seen: { faults: t.faults, broke: true } };
      else {
        const size = t.b.hi.map((v, k) => Math.max(1, Math.round(v - t.b!.lo[k]))) as Idea["W"], idea = own ? { ...plain, W: size } : stands(ask, w, { ...plain, W: size }), plan = own ? { ...own, made: idea } : planOf(ask, idea, b.shop ? { shop: b.shop } : {}), made = t.faults.length ? (t.b as Made) : build(b.kernel, b.e, plan), lines = new Map((isDrawn(idea) ? drawnOf(idea).pieces : []).map((p) => [p.id, p.line])), faults = [...t.faults];
        /* It goes together, so now the rest: does it hold, does anything run into anything, does it do its job? */ if (!faults.length) { const l = [...quick(plan, made), ...strong(b.e, made)], all = l.some((c) => c.state === "stop" && !c.open) ? l : [...l, trial(b.e, made, { seconds: watch(made) }).check]; for (const c of all) if (c.state === "stop" && !c.open && !stuck(c)) { const line = lines.get(c.finding?.piece ?? ""); faults.push({ says: c.says, ...(line ? { line } : {}) }); } }
        out = { seen: { faults, odd: oddIn(prog), size, where: idea.where }, idea, made };
      }
    } catch (x) { if (b.signal?.aborted || /page should stand still/.test(String(x))) throw x; /* A plain error has words in it for whoever drew it: too slow to work out, no shape in it. A TypeError or one like it is a slip in the bench's own code, and that isn't theirs to put right. */ const theirs = x instanceof Wrong || (x instanceof Error && x.constructor === Error); if (!theirs) console.error("The bench tripped over a drawing:", x); const says = theirs ? (x as Error).message : "The bench couldn't build this. Draw it in a simpler way"; out = { seen: { broke: true, faults: [{ says: `${says.charAt(0).toUpperCase()}${says.slice(1).replace(/\.$/, "")}.`, ...(x instanceof Wrong && x.line ? { line: x.line } : {}) }] } }; }
    had.set(prog, out); return out;
  };
  return { build: (prog) => look(prog).seen, idea: (prog) => look(prog).idea!, made: (prog) => look(prog).made, picture: (prog) => { const { made } = look(prog); return made && `data:image/png;base64,${base64(png(shoot(made, { from: FROM.corner, w: 480, h: 480 })))}`; } };
}

// ---- drawn by a bigger model ----
/** A number of theirs that's written into the drawing has been used by whoever drew it. */
export const usedIn = (ask: string, thing: string, idea: Idea, prog: string): Idea => { const figures = figuresIn(prog), used = numbersOf({ ask, name: thing, made: idea }).filter((x) => carried(figures, x)).map((x) => x.raw); return used.length ? { ...idea, heard: used } : idea; };
async function* penned(b: B, pen: Pen, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  const h = handsFor(b, ask, w), run = drawIt(ask, w, pen, h, b.signal); let d: Drew | null;
  try { for (;;) { const r = await run.next(); if (r.done) { d = r.value; break; } const s = r.value; if ("says" in s) yield { kind: "busy", says: s.says }; else if ("did" in s) yield put("model", ...s.did); else yield { kind: "draft", plan: planOf(ask, h.idea(s.prog), { by: pen.name, ...(b.shop ? { shop: b.shop } : {}) }), made: h.made(s.prog)!, checks: [] }; await pause(); } } catch (x) { if (b.signal?.aborted) throw x; yield put("bench", "Couldn't draw it", pen.name, "It stopped answering, so the bench goes about it another way"); return null; }
  if (!d || d.broke) { yield put("bench", "Couldn't draw it", pen.name, d ? low(d.faults[0]?.says ?? "It never went together").replace(/\.$/, "") : "It sent back no drawing"); return null; }
  const idea = h.idea(d.prog), n = isDrawn(idea) ? new Set(drawnOf(idea).pieces.map((p) => p.name)).size : 0; yield put("model", "Drew it", `${n} different ${n === 1 ? "piece" : "pieces"}`, `${pen.name} wrote it as a short program, and the bench built it`);
  if (d.called) yield d.seen === "told" ? put("model", "Looks like", an(w.thing), `Shown the picture and both names, it chose that over "${d.called}"`) : d.seen ? put("model", "Looks like", an(d.called), "It was shown the picture and nothing else, and that's what it called it") : put("bench", "May not look like one", `somebody could take it for ${an(d.called)}`, "The model was shown the picture and nothing else. Say what's missing to change it"); return usedIn(ask, w.thing, idea, d.prog);
}

// ---- made from something the bench knows ----
/** The whole drawing so many times as big, for one whose own numbers don't reach all of it. */
export function grownBy(prog: string, by: number): string {
  if (Math.abs(by - 1) < 1e-3) return prog; const top: string[] = [], rest: string[] = []; let at = 0, deep = 0, i = 0; const cut = () => { const t = prog.slice(at, i); at = i; if (!t.trim()) return; const bare = t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").trim(); (!bare || /^(?:[A-Za-z_$][\w$]*\s*=|module\b|function\b|place\s*\(|holds\s*\()/.test(bare) ? top : rest).push(t.replace(/^\n+/, "").trimEnd()); };
  for (; i < prog.length; i++) { const c = prog[i]; if (c === "/" && prog[i + 1] === "/") { while (i + 1 < prog.length && prog[i + 1] !== "\n") i++; continue; } if (c === "/" && prog[i + 1] === "*") { i = Math.max(i, prog.indexOf("*/", i + 2) + 1); continue; } if (c === '"') { for (i++; i < prog.length && prog[i] !== '"'; i++) if (prog[i] === "\\") i++; continue; }
    if ("([{".includes(c)) deep++; else if (")]}".includes(c)) deep--; if (deep || (c !== ";" && c !== "}")) continue; /* The words after a size belong to it. */ i++; const tail = /^[ \t]*\/\/[^\n]*/.exec(prog.slice(i)); if (tail) i += tail[0].length; if (c === "}" && /^\s*else\b/.test(prog.slice(i))) { i--; continue; } cut(); i--; }
  i = prog.length; cut(); return rest.length ? `${top.join("\n")}\nwhole = ${Math.round(by * 1000) / 1000};   // how many times as big as it was drawn\nscale([whole, whole, whole]) {\n${rest.join("\n")}\n}` : prog;
}
/** What was said about pieces by name, as the drawing keeps it: by each piece's own number. */
export function overFor(prog: string, set: Record<string, number>, t: { of?: Record<string, string>; color?: Record<string, string>; out?: string[] }): Record<string, Over> {
  const over: Record<string, Over> = {}; for (const p of draw(prog, set).pieces) { const o: Over = { ...(t.of?.[p.name] ? { of: t.of[p.name] as Over["of"] } : {}), ...(t.color?.[p.name] ? { color: t.color[p.name] } : {}), ...(t.out?.includes(p.name) ? { out: true as const } : {}) }; if (Object.keys(o).length) over[p.id] = o; } return over;
}
const shelf = async (b: B): Promise<KnownThing[]> => b.library ?? known();
async function* fromKnown(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  const lib = await shelf(b).catch((): KnownThing[] => []); if (!lib.length) return null; yield { kind: "busy", says: "Looking for something like it that the bench knows" }; const got = await startFrom(ask, w, lib, b.mind, b.signal, async () => (await wayOf(ask, w, b.mind, b.signal)).id === "case").catch((x) => { if (b.signal?.aborted) throw x; return null; }), t = got?.theirs, k = t && lib.find((x) => x.id === t.from); if (!t || !k) return null;
  yield { kind: "busy", says: "Putting it together" }; await pause(); const prog = grownBy(k.prog, t.by ?? 1), make = (out: string[] | undefined): { idea: Idea; bad: number } | null => { try { const over = overFor(prog, t.set, { of: t.of, color: t.color, out }), plain = ideaFrom(prog, { ask, name: t.name, thing: w.thing, works: w.works || k.works, set: t.set, over }), r = tried(b.kernel, b.e, plain); return r.b ? { idea: stands(ask, w, { ...plain, W: r.b.hi.map((v, i) => Math.max(1, Math.round(v - r.b!.lo[i]))) as Idea["W"] }), bad: r.faults.length } : null; } catch (x) { if (/page should stand still/.test(String(x))) throw x; return null; } };
  /* A piece that was left out may have held another one up. If so it stays in, unless they said themselves that they don't want it. */ let out = t.out, best = make(out); for (const n of t.out ?? []) { if (!best || !best.bad || new RegExp(`\\b(?:without|no|minus)\\b[^.;]{0,30}\\b${n.split(" ").at(-1)}`, "i").test(ask)) continue; const less = out!.filter((x) => x !== n), now = make(less); if (now && now.bad < best.bad) { best = now; out = less; } } if (!best) return null;
  yield put("bench", same(w.thing, k) ? "The bench knows this one" : "Starts from", low(k.name), t.says); if (t.heard?.length) yield put("you", "Drawn to your numbers", some(t.heard), "You said so"); if (t.more?.length) yield put("bench", "Left off", some(t.more), "It isn't in what the bench started from, and this model can't draw. A bigger one can"); return t.heard ? { ...best.idea, heard: t.heard } : best.idea;
}

// ---- put together from the pieces the small model names ----
async function* byWays(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  yield { kind: "busy", says: "Working out its parts" }; const t = await ideaOf(ask, w, b.mind, b.signal).catch((x) => { if (b.signal?.aborted) throw x; return null; }); if (!t) return null; yield { kind: "busy", says: "Putting it together" }; await pause();
  const built = [t.idea, ...(t.other ? [t.other] : [])].flatMap((idea) => { try { const plan = planOf(ask, idea, b.shop ? { shop: b.shop } : {}), made = build(b.kernel, b.e, plan); return [{ idea, off: off([...quick(plan, made), ...strong(b.e, made)]) }]; } catch { return []; } }).sort((a, z) => a.off - z.off)[0]; if (!built) return null; for (const n of t.notes) yield put(n.who, n.what, n.pick, n.because); return built.idea;
}

/** Whether the bench knows it by the very name they used, so there's nothing to ask. */
export const knownBy = async (b: B, thing: string): Promise<boolean> => (await shelf(b).catch((): KnownThing[] => [])).some((k) => same(thing, k));
/** A lamp the bench has a drawing of, by the name they gave it or the model did. "A desk lamp with a bendy arm" is a desk lamp. */
export const lampBy = async (b: B, ...names: string[]): Promise<string | undefined> => { const lights = (await shelf(b).catch((): KnownThing[] => [])).filter((k) => k.kind === "lights"); return names.find((n) => lights.some((k) => same(n, k)))?.replace(/^(?:an?|the|my) /i, "").trim(); };
/** A design for whatever they asked for, or null when nobody here could make one. */
export async function* anything(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  if (b.pen) { const d = yield* penned(b, b.pen, ask, w, put); if (d) return d; }
  return (yield* fromKnown(b, ask, w, put)) ?? (b.parts === false ? null : yield* byWays(b, ask, w, put));
}
