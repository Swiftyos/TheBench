// Changes to a design that was drawn. The drawing decides every size and place, so a piece gets bigger through the numbers in it that reach that piece. What it's made of, and whether it's there at all, is kept beside the drawing under the piece's own number.
import { drawnOf, HEAVIEST, ideaFrom, isDrawn, loadsOf, slotsOf, type Bears, type Drawing, type Over } from "../draw/idea";
import { Wrong } from "../draw/read";
import { draw, type Drawn, type Placed } from "../draw/shape";
import type { Slot } from "../machine/family";
import type { Solid } from "../machine/solid";
import { euler, type Vec } from "../sim/engine";
import type { Seen } from "../things/any/edit";
import { SCRATCH } from "../things/any/family";
import type { Idea } from "../things/any/way";
import type { Of, Shape } from "../things/pieces";
import type { Plan } from "./plan";

export type Drew = Idea & { draw: Drawing };
export { isDrawn };

// ---- its pieces ----
const bare = (s: Solid): Solid => (s.k === "cut" || s.k === "edge" || s.k === "shell" || s.k === "face" || (s.k === "join" && s.of.length === 1) ? bare(s.of[0]) : s), hollow = (s: Solid): boolean => s.k === "cut" || s.k === "shell" || ((s.k === "edge" || s.k === "face") && hollow(s.of[0]));
/** What sort of thing it is, which is only for saying its size: a rod is so thick and so long, a board so wide, so deep and so thick. */
function shapeOf(p: Placed, /** In the drawing. Trying it in felt doesn't make it another sort of thing. */ of = p.of): Shape {
  if (of === "bought") return "bought"; if (of === "rope") return "cord"; if (["cloth", "felt", "leather", "paper", "card"].includes(of)) return "sheet"; const [t, w, l] = [...p.size].sort((a, b) => a - b), s = bare(p.s), like = (a: number, b: number) => Math.abs(a - b) < 0.02 * Math.max(a, b);
  if (s.k === "ball") return "ball"; if ((s.k === "rod" || s.k === "spin") && (like(t, w) || like(w, l))) { const up = like(p.size[0], p.size[1]), tall = p.size[2] > 0.35 * p.size[0]; return hollow(p.s) || s.k === "spin" ? (up && tall ? "cup" : "disc") : like(t, w) && l > 1.1 * w ? "rod" : "disc"; } return t < 0.45 * w || l > 3 * w ? "board" : "block";
}
/** Half of how far it reaches along each axis, turned as it is. */
const half = (p: Placed): Vec => { if (!p.turn.some(Boolean)) return p.size.map((v) => v / 2) as Vec; const R = euler(p.turn); return [0, 1, 2].map((r) => [0, 1, 2].reduce((s, c) => s + (Math.abs(R[r * 3 + c]) * p.size[c]) / 2, 0)) as Vec; };
const bulk = (p: Placed) => p.size[0] * p.size[1] * p.size[2];
/** Every sort of piece by its number. Copies that aren't quite the same size go by the biggest. */
export function drawnPieces(i: Drew): Map<string, Seen> {
  const out = new Map<string, Seen>(), most = new Map<string, number>(), first = new Map(draw(i.draw.prog, i.draw.set ?? {}).pieces.map((p) => [p.id, p.of])); for (const p of drawnOf(i).pieces) {
    const h = half(p), lo = p.at.map((v, k) => v - h[k]) as Vec, hi = p.at.map((v, k) => v + h[k]) as Vec, had = out.get(p.id), v = bulk(p); if (!had) { most.set(p.id, v); out.set(p.id, { id: p.id, name: p.name, does: p.does ?? "", n: 1, shape: shapeOf(p, first.get(p.id)), of: (p.of === "bought" ? "steel" : p.of) as Of, ...(p.stuff ? { stuff: p.stuff } : {}), size: p.size, lo, hi, on: [], side: "top", drawn: true }); continue; }
    had.n++; had.lo = had.lo.map((x, k) => Math.min(x, lo[k])) as Vec; had.hi = had.hi.map((x, k) => Math.max(x, hi[k])) as Vec; if (p.size.some((x, k) => Math.abs(x - had.size[k]) > 0.2)) had.mixed = true; if (v > most.get(p.id)!) { most.set(p.id, v); had.size = p.size; had.shape = shapeOf(p, first.get(p.id)); }
  } return out;
}
/** The ones somebody left out, which can be put back. */
export function leftOut(i: Drew): { id: string; name: string }[] { const over = i.draw.over ?? {}, names = new Map(draw(i.draw.prog, i.draw.set ?? {}).pieces.map((p) => [p.id, p.name])); return Object.entries(over).flatMap(([id, o]) => (o.out && names.has(id) ? [{ id, name: names.get(id)! }] : [])); }

// ---- which numbers reach which pieces ----
/** One number in the drawing, seen from a piece. `by` is how much of the piece's size it moves when it's a tenth bigger: 0.1 when it is one of its sizes. `wide` is how many sorts of piece it moves. */
export type Rein = { key: string; by: number; wide: number; /** It's how many of them there are. */ many?: true; /** How far each of its three sizes goes for every one more of the number. */ per?: Vec };
export type Reins = { pieces: Record<string, Rein[]>; /** Those that make the whole thing bigger, and by how much each way. */ whole: Record<string, Vec> };
/** A number that moves a piece by less than this share of its size is one of the finer ones. */ export const SOME = 0.03;
type Look = { size: Map<string, number[][]>; span: Vec };
function glance(d: Drawn): Look { const size = new Map<string, number[][]>(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of d.pieces) { size.set(p.id, [...(size.get(p.id) ?? []), p.size]); const h = half(p); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.at[k] - h[k]); hi[k] = Math.max(hi[k], p.at[k] + h[k]); } } return { size, span: lo.map((v, k) => hi[k] - v) as Vec }; }
const counts = (s: Slot) => "min" in s && !s.unit && s.step === 1, nameIn = (s: Slot) => s.id.slice(2), known = new Map<string, Reins>(), three = (v: number) => Math.round(v * 1000) / 1000, biggest = (l: number[][]) => l.reduce((a, z, n) => (z[0] * z[1] * z[2] > l[a][0] * l[a][1] * l[a][2] ? n : a), 0);
/** Draws it with each number a tenth bigger, or one more of what it counts, and sees whose size or number changes. That's a dozen drawings, so it's a job for a worker and never for the page. */
export function reinsOf(i: Drew): Reins {
  const { prog, set = {} } = i.draw, key = `${JSON.stringify(set)}\n${prog}`, had = known.get(key); if (had) return had; const was = glance(draw(prog, set)), pieces: Reins["pieces"] = {}, whole: Reins["whole"] = {};
  for (const s of slotsOf(prog)) {
    if (!("min" in s)) continue; const now = set[nameIn(s)] ?? s.usual, many = counts(s), more = many ? 1 : now * 0.1; let next: Look; try { next = glance(draw(prog, { ...set, [nameIn(s)]: now + more })); } catch { continue; /* It can't be drawn like that, so there's nothing to learn from it. */ }
    if (next.span.some((v, k) => Math.abs(v - was.span[k]) > 0.03 * was.span[k])) whole[s.id] = next.span.map((v, k) => three((v - was.span[k]) / more)) as Vec;
    const hit = [...new Set([...was.size.keys(), ...next.size.keys()])].flatMap((id): (Omit<Rein, "key" | "wide"> & { id: string })[] => { const a = was.size.get(id) ?? [], b = next.size.get(id) ?? []; if (a.length !== b.length) return [{ id, by: 1, many: true }]; const by = Math.max(0, ...a.flatMap((z, n) => z.map((v, k) => (Math.abs(b[n][k] - v) > 0.02 ? Math.abs(b[n][k] - v) / v : 0)))), at = biggest(a); return by ? [{ id, by: three(by), per: a[at].map((v, k) => three((b[at][k] - v) / more)) as Vec }] : []; });
    for (const { id, ...x } of hit) (pieces[id] ??= []).push({ key: s.id, wide: hit.length, ...x });
  }
  // First what's most its own: how many there are, then the sizes hardly anything else shares.
  for (const [id, l] of Object.entries(pieces)) pieces[id] = l.map((r, n) => ({ r, n })).sort((a, b) => Number(!!b.r.many) - Number(!!a.r.many) || Number(b.r.by > SOME) - Number(a.r.by > SOME) || a.r.wide - b.r.wide || a.n - b.n).map((x) => x.r); const out = { pieces, whole }; if (known.size > 40) known.clear(); known.set(key, out); return out;
}

// ---- changing it ----
/** What's kept beside the drawing about one piece. */
export function beside(p: Plan, id: string, how: (o: Over) => Over): Plan { const made = p.made as Drew, was = made.draw, o = how({ ...was.over?.[id] }), { [id]: _, ...rest } = was.over ?? {}, over = Object.keys(o).length ? { ...rest, [id]: o } : rest, { over: __, ...plain } = was; return { ...p, made: { ...made, draw: { ...plain, ...(Object.keys(over).length ? { over } : {}) } } }; }
/** What the drawing itself says a piece is made of. */
export const drawnStuff = (i: Drew, id: string) => draw(i.draw.prog, i.draw.set ?? {}).pieces.find((p) => p.id === id)?.of;
/** The number that moves this size, and what it has to be. Of those that would do it, the one that moves the fewest other pieces. Straight-line sums only, so it's right for a drawing that's drawn plainly and close for any other. */
export function guess(r: Reins, id: string | null, axis: 0 | 1 | 2, now: number, want: number, value: (key: string) => number | undefined): { key: string; to: number } | undefined {
  const l = id === null ? Object.entries(r.whole).map(([key, per]) => ({ key, per, wide: 0 })) : (r.pieces[id] ?? []).flatMap((x) => (x.per ? [{ key: x.key, per: x.per, wide: x.wide }] : [])), far = (p: Vec) => Math.abs(Math.abs(p[axis]) - 1), best = l.filter((x) => Math.abs(x.per[axis]) > 0.05 && value(x.key) !== undefined).sort((p, q) => p.wide - q.wide || far(p.per) - far(q.per))[0]; return best && { key: best.key, to: Math.round((value(best.key)! + (want - now) / best.per[axis]) * 100) / 100 };
}
/** The same, tried out and put right until the size is what was asked for. Nothing if no number gets it there. */
export function solve(i: Drew, id: string | null, axis: 0 | 1 | 2, want: number): { key: string; to: number } | undefined {
  const { prog, set = {} } = i.draw, slots = slotsOf(prog), size = (key: string, v: number) => { try { const l = glance(draw(prog, { ...set, [key.slice(2)]: v })); if (id === null) return l.span[axis]; const z = l.size.get(id) ?? []; return z.length ? z[biggest(z)][axis] : NaN; } catch { return NaN; } }, value = (key: string) => { const s = slots.find((x) => x.id === key); return s && "min" in s && !counts(s) ? set[nameIn(s)] ?? s.usual : undefined; };
  const was = glance(draw(prog, set)), z0 = was.size.get(id ?? "") ?? [], now = id === null ? was.span[axis] : z0.length ? z0[biggest(z0)][axis] : NaN, g = guess(reinsOf(i), id, axis, now, want, value); if (!g || Number.isNaN(now)) return; const s = slots.find((x) => x.id === g.key)!; if (!("min" in s)) return; let a = value(g.key)!, za = now, b = g.to, zb = size(g.key, b);
  for (let n = 0; n < 5 && Math.abs(zb - want) > 0.05; n++) { const k = (zb - za) / (b - a); if (!Number.isFinite(k) || Math.abs(k) < 1e-6) return; [a, za] = [b, zb]; b += (want - zb) / k; zb = size(g.key, b); } const to = Math.round(b * 100) / 100; return Math.abs(size(g.key, to) - want) < Math.max(0.3, 0.004 * want) && to > 0 && to <= 8000 ? { key: g.key, to } : undefined;
}

/** How far the whole of it reaches: front to back, left to right, up. */
export const spanOf = (i: Drew): Vec => glance(draw(i.draw.prog, i.draw.set ?? {})).span;
/** The numbers for a bigger or a smaller one: those that are most a piece's own, or for the whole thing all of those that make it bigger. */
export function scaled(i: Drew, id: string | null, by: number): Record<string, number> {
  const { prog, set = {} } = i.draw, r = reinsOf(i), slots = slotsOf(prog), l = id === null ? Object.keys(r.whole).map((key) => ({ key, wide: 0 })) : (r.pieces[id] ?? []).filter((x) => !x.many && x.by > SOME), few = Math.min(...l.map((x) => x.wide));
  return Object.fromEntries(l.filter((x) => x.wide <= few + 1).flatMap(({ key }) => { const s = slots.find((x) => x.id === key); if (!s || !("min" in s) || counts(s) || s.unit === "°") return []; const now = set[nameIn(s)] ?? s.usual, n = Math.round((now * by) / s.step), to = Math.min(s.max, Math.max(s.min, (by > 1 ? Math.max(n, Math.floor(now / s.step + 1e-9) + 1) : Math.min(n, Math.ceil(now / s.step - 1e-9) - 1)) * s.step)); return Math.abs(to - now) < 1e-9 ? [] : [[key, Math.round(to * 1000) / 1000]]; }));
}

// ---- the program itself ----
/** The program with its numbers as they are now, so that what somebody reads is what they see. */
export function written(d: Drawing): string { const set = d.set ?? {}; if (!Object.keys(set).length) return d.prog; const lines = d.prog.split("\n"); for (const k of draw(d.prog).knobs) { const v = set[k.name]; if (v === undefined) continue; const n = k.line - 1; lines[n] = lines[n].replace(new RegExp(`(^|[^\\w$])(${k.name.replace(/\$/g, "\\$")}\\s*=\\s*)-?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?`), (_, a, b) => `${a}${b}${Math.round(v * 1000) / 1000}`); } return lines.join("\n"); }
/** The heaviest load the program itself says a part has on it. Null when it can't be read. */
const carries = (prog: string, set?: Record<string, number>): { kg: number; says: string } | null => { try { const [h] = loadsOf(draw(prog, set ?? {})); return h ? { kg: Math.min(HEAVIEST, h.kg), says: h.says } : { kg: 0, says: "" }; } catch { return null; } };
/** The same design with another program. Its numbers are in there now, so the ones set by hand are done with. What it holds goes by the new program too when that says something else. A load the person gave is never taken down, only up, and it's remembered while the program asks for more, so it comes back as soon as the program asks for less. */
export function reprogrammed(p: Plan, prog: string): Plan {
  const { bears, ...made } = p.made as Drew & { bears?: Bears }, { set, ...rest } = made.draw, was = carries(rest.prog, set), now = carries(prog), onPage = typeof p.tune.load === "number" ? p.tune.load : undefined;
  const said: Bears["said"] = bears && (onPage !== undefined || !bears.guess ? { kg: onPage ?? bears.kg, says: bears.says, ...(bears.always ? { always: true } : {}) } : bears.said), more = !!now && now.kg > (said?.kg ?? 0), load = !!was && !!now && (now.kg !== was.kg || now.says !== was.says) && (!said || more || (onPage === undefined && !!bears?.guess)), holds = !load ? bears : more ? { kg: now.kg, says: now.says, guess: true, ...(said ? { said } : {}) } : said;
  const mine = (k: string) => k.startsWith("s-") || (load && k === "load"); return { ...p, made: { ...made, ...(holds ? { bears: holds } : {}), draw: { ...rest, prog } }, tune: Object.fromEntries(Object.entries(p.tune).filter(([k]) => !mine(k))), locked: p.locked.filter((k) => !mine(k)) };
}
/** What stops a program from being read at all, if anything does. Whether its pieces fit takes building it. */
export function unread(prog: string): { says: string; line?: number } | undefined {
  try { return draw(prog).pieces.length ? undefined : { says: "Nothing in it draws a shape yet." }; } catch (x) { const says = x instanceof Error ? x.message : String(x); return { says: `${says.charAt(0).toUpperCase()}${says.slice(1)}`.replace(/\.?$/, "."), ...(x instanceof Wrong && x.line ? { line: x.line } : {}) }; }
}
/** What was asked for in it that can't be drawn here. */
export const missed = (prog: string): string[] => { try { return draw(prog).notes; } catch { return []; } };
export { isProgram } from "./scad";
/** What to call a drawing nobody has named: its first line, if that's a title, or the one module it draws. */
export function titleOf(prog: string): string | undefined {
  const tidy = (t: string) => t.replace(/[_*=#/\\-]+/g, " ").replace(/\s+/g, " ").trim(), said = /^\s*(?:\/\/+|\/\*+)\s*([^\n]*)/.exec(prog)?.[1] ?? "", line = tidy(said.replace(/\*\/.*$/, "").replace(/\bby\b.*$/i, "").replace(/\.(?:scad|txt)\b/i, "")); if (/^[A-Za-z][\w' -]{2,38}$/.test(line) && line.split(" ").length < 7 && !/\b(?:licen[cs]e|copyright|version|module|settings|parameters|variables|openscad)\b/i.test(line)) return line;
  const calls = [...prog.matchAll(/^([A-Za-z]\w*)\s*\([^\n]*\)\s*;\s*$/gm)].map((m) => m[1]).filter((n) => new RegExp(`\\bmodule\\s+${n}\\b`).test(prog)); return new Set(calls).size === 1 ? tidy(calls[0].replace(/([a-z])([A-Z])/g, "$1 $2")).toLowerCase() : undefined;
}
/** A plan for an idea that's all there, as it comes out of a file or a paste. */
export function planOf(made: Idea, log: Plan["log"] = []): Plan { const name = made.name.slice(0, 40); return { v: 1, ask: made.ask, name, blurb: made.works.slice(0, 160), sort: "thing", way: SCRATCH, extras: [], works: made.works, tune: {}, locked: [], look: { color: "#e9e2cc", accent: "#ff501d", label: "" }, brief: { musts: [], goals: [], loose: [] }, log, made }; }
/** One of the things people make, as it was drawn. */
export const knownPlan = (k: { name: string; works: string; prog: string }): Plan => planOf(ideaFrom(k.prog, { thing: k.name.replace(/^.(?=[a-z ])/, (c) => c.toLowerCase()), name: k.name, works: k.works }), [{ who: "you", what: "Started from", pick: k.name, because: "Picked from the things people make" }]);
/** A new design from somebody's program. It throws what's wrong with it, with the line. `left` is what it asks for that can't be drawn here. */
export function opened(text: string, file?: string): { plan: Plan; left: string[] } {
  const prog = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").replace(/\t/g, "  ").trim(), named = file?.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim(), thing = (named || titleOf(prog) || "drawing").toLowerCase().slice(0, 80), idea = ideaFrom(prog, { thing }), d = draw(prog); if (!d.pieces.length) throw new Error("Nothing in it draws a shape.");
  return { plan: planOf(idea, [{ who: "you", what: "Design", pick: file ? "A drawing you opened" : "A drawing you pasted", because: `${d.pieces.length} ${d.pieces.length === 1 ? "piece" : "pieces"}, from a program of ${prog.split("\n").length} lines` }]), left: d.notes };
}
