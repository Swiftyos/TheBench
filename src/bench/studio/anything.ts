// Anything somebody types, as a design. A bigger model draws it, if there's one here that can. If not, the nearest thing the bench knows is made into theirs, and if nothing is near, it's put together from the pieces the small model names. Whatever comes out is built and checked like everything else on the bench.
import { tried } from "../draw/check";
import { drawnOf, ideaFrom, isDrawn, type Over } from "../draw/idea";
import { Wrong } from "../draw/read";
import { draw } from "../draw/shape";
import { base64, FROM, png, shoot } from "../machine/shoot";
import { SCRATCH } from "../things/any/family";
import type { Idea } from "../things/any/way";
import { off, quick, strong, trial, type Check } from "./checks";
import { drawIt, inShort, type Drew, type Hands, type Pen, type Seen, type Wanted } from "./drawn";
import { watch } from "./fixes";
import { same, startFrom, type KnownThing } from "./known";
import { build, type Entry, type Made, type Plan } from "./plan";
import type { Bench, Event } from "./studio";
import { ideaOf, mustsOf } from "./ways";

/** What a bench needs to make anything at all. */
export type Help = { /** A model that draws. */ pen?: Pen; /** The things the bench knows, for when nobody here can draw. */ library?: KnownThing[] | (() => Promise<KnownThing[]>) };
type B = Pick<Bench, "kernel" | "e" | "mind" | "signal"> & Help;
type Put = (who: Entry["who"], what: string, pick: string, because: string) => Event;
const low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), some = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), an = (t: string) => (/^(an?|the|some|two|three) /i.test(t) || /[^s]s$/.test(t) ? t : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t}`), pause = () => new Promise<void>((go) => setTimeout(go, 0));
/** Its name, cut between words. */
const nameFor = (thing: string) => { let out = ""; for (const w of thing.trim().split(/\s+/)) { if (`${out} ${w}`.trim().length > 26) break; out = `${out} ${w}`.trim(); } out = out.replace(/ (?:with|for|and|of|in|on|a|an|the)$/i, ""); return (out || thing.slice(0, 26)).replace(/^./, (c) => c.toUpperCase()); };
/** A plan for something that isn't one of the ready-made kinds. */
export const planOf = (ask: string, idea: Idea, o: { log?: Entry[]; by?: string } = {}): Plan => ({ v: 1, ask, name: nameFor(idea.name), blurb: idea.works, sort: "thing", way: SCRATCH, made: idea, extras: [], works: idea.works, tune: {}, locked: [], look: { color: "#ece5d0", accent: "#ff501e", label: "" }, brief: { musts: [], goals: [], loose: [] }, log: o.log ?? [], ...(o.by ? { by: o.by } : {}) });
/** Where it's used and what it has to stand up to, by their own words. */
const stands = (ask: string, w: Wanted, idea: Idea): Idea => { const { hot, out, wet, food, child, bears } = mustsOf(ask, w, "case", idea.W); return { ...idea, ...(hot ? { hot } : {}), ...(out ? { out } : {}), ...(wet ? { wet } : {}), ...(food ? { food } : {}), ...(child ? { child } : {}), ...(bears && !bears.guess ? { bears } : {}) }; };

// ---- whether it's right ----
/** Glue and stitches are the bench's own business. Nobody has to draw it again for want of those. */
const stuck = (c: Check) => c.id.startsWith("hold-") && !!c.finding?.fixes?.some((f) => "fix" in f.change);
/** Everything there is to say against it, for whoever drew it: what stops it going together, and then what stops it doing its job. */
function handsFor(b: B, ask: string, w: Wanted): Hands & { idea(prog: string): Idea; made(prog: string): Made | undefined } {
  const had = new Map<string, { seen: Seen; idea?: Idea; made?: Made }>();
  const look = (prog: string) => {
    const was = had.get(prog); if (was) return was; let out: { seen: Seen; idea?: Idea; made?: Made };
    try {
      const plain = ideaFrom(prog, { ask, thing: w.thing, works: w.works }), t = tried(b.kernel, b.e, plain); if (!t.b) out = { seen: { faults: t.faults, broke: true } };
      else {
        const size = t.b.hi.map((v, k) => Math.max(1, Math.round(v - t.b!.lo[k]))) as Idea["W"], idea = stands(ask, w, { ...plain, W: size }), plan = planOf(ask, idea), made = t.faults.length ? (t.b as Made) : build(b.kernel, b.e, plan), lines = new Map((isDrawn(idea) ? drawnOf(idea).pieces : []).map((p) => [p.id, p.line])), faults = [...t.faults];
        /* It goes together, so now the rest: does it hold, does anything run into anything, does it do its job? */ if (!faults.length) { const l = [...quick(plan, made), ...strong(b.e, made)], all = l.some((c) => c.state === "stop") ? l : [...l, trial(b.e, made, { seconds: watch(made) }).check]; for (const c of all) if (c.state === "stop" && !stuck(c)) { const line = lines.get(c.finding?.piece ?? ""); faults.push({ says: c.says, ...(line ? { line } : {}) }); } }
        out = { seen: { faults, size, where: idea.where }, idea, made };
      }
    } catch (x) { if (b.signal?.aborted || /page should stand still/.test(String(x))) throw x; const says = x instanceof Error ? x.message : String(x); out = { seen: { broke: true, faults: [{ says: `${says.charAt(0).toUpperCase()}${says.slice(1).replace(/\.$/, "")}.`, ...(x instanceof Wrong && x.line ? { line: x.line } : {}) }] } }; }
    had.set(prog, out); return out;
  };
  return { build: (prog) => look(prog).seen, idea: (prog) => look(prog).idea!, made: (prog) => look(prog).made, picture: (prog) => { const { made } = look(prog); return made && `data:image/png;base64,${base64(png(shoot(made, { from: FROM.corner, w: 480, h: 480 })))}`; } };
}

// ---- drawn by a bigger model ----
async function* penned(b: B, pen: Pen, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  const h = handsFor(b, ask, w), run = drawIt(ask, w, pen, h, b.signal); let d: Drew | null;
  try { for (;;) { const r = await run.next(); if (r.done) { d = r.value; break; } const s = r.value; if ("says" in s) yield { kind: "busy", says: s.says }; else if ("did" in s) yield put("model", ...s.did); else yield { kind: "draft", plan: planOf(ask, h.idea(s.prog), { by: pen.name }), made: h.made(s.prog)!, checks: [] }; await pause(); } } catch (x) { if (b.signal?.aborted) throw x; yield put("bench", "Couldn't draw it", pen.name, "It stopped answering, so the bench goes about it another way"); return null; }
  if (!d || d.broke) { yield put("bench", "Couldn't draw it", pen.name, d ? low(d.faults[0]?.says ?? "It never went together").replace(/\.$/, "") : "It sent back no drawing"); return null; }
  const idea = h.idea(d.prog), n = isDrawn(idea) ? new Set(drawnOf(idea).pieces.map((p) => p.name)).size : 0; yield put("model", "Drew it", `${n} different ${n === 1 ? "piece" : "pieces"}`, `${pen.name} wrote it as a short program, and the bench built it`);
  if (d.called) yield d.seen ? put("model", "Looks like", an(d.called), "It was shown the picture and nothing else, and that's what it called it") : put("bench", "May not look like one", `somebody could take it for ${an(d.called)}`, "The model was shown the picture and nothing else. Say what's missing to change it");
  for (const f of d.faults.slice(0, 3)) yield put("bench", "Couldn't put right", inShort(f), f.says); return idea;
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
const shelf = async (b: B): Promise<KnownThing[]> => (typeof b.library === "function" ? b.library() : (b.library ?? []));
async function* fromKnown(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  const lib = await shelf(b).catch((): KnownThing[] => []); if (!lib.length) return null; yield { kind: "busy", says: "Looking for something like it that the bench knows" }; const got = await startFrom(ask, w, lib, b.mind, b.signal).catch((x) => { if (b.signal?.aborted) throw x; return null; }), t = got?.theirs, k = t && lib.find((x) => x.id === t.from); if (!t || !k) return null;
  yield { kind: "busy", says: "Putting it together" }; await pause(); const prog = grownBy(k.prog, t.by ?? 1), make = (out: string[] | undefined): { idea: Idea; bad: number } | null => { try { const over = overFor(prog, t.set, { of: t.of, color: t.color, out }), plain = ideaFrom(prog, { ask, name: t.name, thing: w.thing, works: w.works || k.works, set: t.set, over }), r = tried(b.kernel, b.e, plain); return r.b ? { idea: stands(ask, w, { ...plain, W: r.b.hi.map((v, i) => Math.max(1, Math.round(v - r.b!.lo[i]))) as Idea["W"] }), bad: r.faults.length } : null; } catch (x) { if (/page should stand still/.test(String(x))) throw x; return null; } };
  /* A piece that was left out may have held another one up. If so it stays in, unless they said themselves that they don't want it. */ let out = t.out, best = make(out); for (const n of t.out ?? []) { if (!best || !best.bad || new RegExp(`\\b(?:without|no|minus)\\b[^.;]{0,30}\\b${n.split(" ").at(-1)}`, "i").test(ask)) continue; const less = out!.filter((x) => x !== n), now = make(less); if (now && now.bad < best.bad) { best = now; out = less; } } if (!best) return null;
  yield put("bench", same(w.thing, k) ? "The bench knows this one" : "Starts from", low(k.name), t.says); if (t.more?.length) yield put("bench", "Left off", some(t.more), "It isn't in what the bench started from, and this model can't draw. A bigger one can"); return best.idea;
}

// ---- put together from the pieces the small model names ----
async function* byWays(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  yield { kind: "busy", says: "Working out its parts" }; const t = await ideaOf(ask, w, b.mind, b.signal).catch((x) => { if (b.signal?.aborted) throw x; return null; }); if (!t) return null; yield { kind: "busy", says: "Putting it together" }; await pause();
  const built = [t.idea, ...(t.other ? [t.other] : [])].flatMap((idea) => { try { const plan = planOf(ask, idea), made = build(b.kernel, b.e, plan); return [{ idea, off: off([...quick(plan, made), ...strong(b.e, made)]) }]; } catch { return []; } }).sort((a, z) => a.off - z.off)[0]; if (!built) return null; for (const n of t.notes) yield put(n.who, n.what, n.pick, n.because); return built.idea;
}

/** Whether the bench knows it by the very name they used, so there's nothing to ask. */
export const knownBy = async (b: B, thing: string): Promise<boolean> => (await shelf(b).catch((): KnownThing[] => [])).some((k) => same(thing, k));
/** A design for whatever they asked for, or null when nobody here could make one. */
export async function* anything(b: B, ask: string, w: Wanted, put: Put): AsyncGenerator<Event, Idea | null> {
  if (b.pen) { const d = yield* penned(b, b.pen, ask, w, put); if (d) return d; }
  return (yield* fromKnown(b, ask, w, put)) ?? (yield* byWays(b, ask, w, put));
}
