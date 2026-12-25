// Changes to one piece of a design: another size, another material, out, or one more in. Only what somebody asked for is written into the idea, and everything else is worked out from that again. What's said about it comes from laying the thing out before and after, so it's what really happened. Buttons, the change job and the tool server all call these.
import { partById } from "../../parts/catalog";
import type { Vec } from "../../sim/engine";
import { lay, swept } from "../lay";
import { STOCK } from "../parts";
import { AWAY, FILL, OF, ROUND, SHEETS, UP, axisOf, thin, type Given, type Of, type Shape, type Side, type Spot } from "../pieces";
import { which, type Named } from "../words";
import { wholeOf, type Idea } from "./index";
import { ALIKE, type Stuck } from "./stuck";

/** `says` is for people: "Took out the gear hub. The drive gear sits on the base now." When nothing could be done the idea is the very same one, and it says why. */
export type Edited = { idea: Idea; says: string };
/** One press of Bigger. Smaller is the same step back. */
export const STEP = 1.15;
export type Size = { wide?: number; deep?: number; tall?: number };
/** A piece as it really comes out. `size` is front to back, left to right, up, before any leaning. `on` holds the numbers of what it touches. */
export type Seen = { id: string; name: string; /** Which one that is, when the electronics chose it: "12 mm push button". */ kind?: string; does: string; n: number; shape: Shape; of: Of; size: Vec; lo: Vec; hi: Vec; on: string[]; side: Side; role?: string; /** Put in by the bench, and why. */ added?: string; /** The circuit put it in, so the circuit decides its size, its place and how many there are. */ circuit?: true; /** The very word for what it's made of: "oak". */ stuff?: string; /** It was drawn, so the numbers in the drawing decide its size. */ drawn?: true; /** The copies aren't all one size. */ mixed?: true; own?: boolean };

/** Every piece by its number, as the design stands. */
export function look(idea: Idea): Map<string, Seen> {
  const w = wholeOf(idea), l = w.exact?.laid ?? lay(w); /* The electric parts go in last. */ const plain = l.pieces.length; w.fit?.(l); const said = new Set(numbered(idea).parts.map((p) => p.id)), all = new Map<string, Seen>(); for (const c of l.copies) { const p = l.pieces[c.p], had = all.get(p.id); if (had) { had.n++; continue; } const { lo, hi } = swept(c), [, name = p.name, kind] = (c.p >= plain && /^(.+?)\s*\(([^()]*)\)$/.exec(p.name)) || []; all.set(p.id, { id: p.id, name, ...(kind ? { kind } : {}), does: p.does, n: 1, shape: p.shape, of: p.of, /* A lead is drawn cut off, or in a loop. */ size: p.shape === "cord" ? p.size : (c.hi.map((v, a) => v - c.lo[a]) as Vec), lo, hi, on: [...new Set(c.host.map((h) => l.pieces[l.copies[h].p].id))], side: p.side, ...(p.role ? { role: p.role } : {}), ...(c.p >= plain && !said.has(p.id) ? { added: p.added ?? "the electronics need it", circuit: true } : p.added ? { added: p.added } : {}), ...(p.own ? { own: true } : {}) }); } return all;
}
/** Every part with its number written down, so that taking one out never changes which one another number means. */
export function numbered(idea: Idea): Idea {
  const parts = idea.parts.filter((p) => p?.name?.trim()), had = new Set(parts.flatMap((p) => p.id ?? [])); let next = Math.max(idea.next ?? 1, parts.length + 1, ...[...had].map((i) => Number(/^p(\d+)$/.exec(i)?.[1] ?? 0) + 1));
  return { ...idea, parts: parts.map((p, i) => { if (p.id) return p; const id = had.has(`p${i + 1}`) ? `p${next++}` : `p${i + 1}`; had.add(id); return { ...p, id }; }), next };
}

// ---- words ----
const low = (t: string) => (/^[A-Z]{2,}|^[A-Z][a-z]*[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), an = (t: string) => `${/^[aeio]|^u(?!sb|se|ni)/i.test(t) || /^[FHLMNRSX][A-Z]/.test(t) ? "an" : "a"} ${t}`, num = (v: number) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("en-GB");
const ODD: Record<string, string> = { leaf: "leaves", shelf: "shelves", foot: "feet", half: "halves", knife: "knives", lens: "lenses" }, more = (t: string) => { const w = t.split(" "), l = w.pop()!; return [...w, ODD[l.toLowerCase()] ?? (/ss$|sh$|ch$|x$/i.test(l) ? `${l}es` : /[s\d]$/i.test(l) ? l : /[^aeiou]y$/i.test(l) ? `${l.slice(0, -1)}ies` : `${l}s`)].join(" "); };
/** What it's called in the middle of a sentence. */ const call = (p: { name: string }) => low(p.name);
type Who = Pick<Seen, "name" | "n">; const many = (p: Who) => p.n > 1 || (/[^su]s$/i.test(call(p)) && !/lens$/i.test(call(p)));
/** "the 6 hooks", and whether that's "is" or "are". */
export const named = (p: Who) => (p.n > 1 ? `the ${p.n} ${more(call(p))}` : `the ${call(p)}`), are = (p: Who) => (many(p) ? "are" : "is");
const because = (why: string) => (/^(?:to|or|so) /.test(why) ? `, ${why}` : `: ${why}`);

// ---- sizes ----
const AX = ["deep", "wide", "tall"] as const, same = (a: number, b: number) => Math.abs(a - b) <= 0.02 * Math.max(a, b), FLAT = (s: Shape) => s === "board" || s === "sheet" || s === "frame" || s === "slot";
/** One number somebody would give for a size, and which of the three it sets. */
export type Dim = { name: "Across" | "Thick" | "Long" | "Wide" | "Deep" | "Tall"; mm: number; sets: (keyof Size)[] };
/** A disc is so much across and so thick, a post so thick and so long, and most things so wide, so deep and so tall. */
export function dims(shape: Shape, s: Vec): Dim[] {
  const d = (name: Dim["name"], ...k: number[]): Dim => ({ name, mm: s[k[0]], sets: k.map((x) => AX[x]) }), own = (k: number) => d((["Deep", "Wide", "Tall"] as const)[k], k), a = FLAT(shape) ? thin(s) : axisOf(shape, s), [u, v] = [1, 0, 2].filter((x) => x !== a);
  if (shape === "ball" && same(s[0], s[1]) && same(s[0], s[2])) return [d("Across", 0, 1, 2)]; if (FLAT(shape)) return [own(u), own(v), ...(shape === "slot" ? [] : [d("Thick", a)])]; if (!(ROUND.has(shape) || UP.has(shape)) || !same(s[u], s[v])) return [own(1), own(0), own(2)];
  return shape === "hole" ? [d("Across", u, v)] : UP.has(shape) ? [d("Across", u, v), d("Tall", a)] : shape === "rod" || shape === "cord" ? [d("Thick", u, v), d("Long", a)] : shape === "tube" || shape === "spring" ? [d("Across", u, v), d("Long", a)] : [d("Across", u, v), d("Thick", a)];
}
const told = (shape: Shape, s: Vec): [string, string][] => { const l = dims(shape, s), box = l.filter((d) => /^(?:Wide|Deep|Tall)$/.test(d.name)), sq = box.length > 1 ? box : []; return [...(sq.length ? [[sq.map((d) => num(d.mm)).join(" × "), "mm"] as [string, string]] : []), ...l.filter((d) => !sq.includes(d)).map((d): [string, string] => [num(d.mm), `mm ${d.name.toLowerCase()}`])]; };
/** "300 × 180 mm, 18 mm thick". "25 mm thick, 980 mm long". */
export const sizeSays = (shape: Shape, s: Vec) => told(shape, s).map((x) => x.join(" ")).join(", ");
/** Only what's different: "29 mm thick and 1,130 mm long now, up from 25 and 980". Nothing when it's the same size as before. */
export function change(shape: Shape, was: Vec, now: Vec): string | undefined {
  const a = told(shape, was), b = told(shape, now), alike = a.length === b.length && b.every((x, i) => x[1] === a[i][1]), k = b.map((_, i) => i).filter((i) => !alike || a[i][0] !== b[i][0]); if (!k.length) return; if (!alike) return `${b.map((x) => x.join(" ")).join(", ")} now, instead of ${a.map((x) => x.join(" ")).join(", ")}`;
  return `${and(k.map((i) => b[i].join(" ")))} now, ${now.every((v, i) => v > was[i] - 0.06) ? "up from" : now.every((v, i) => v < was[i] + 0.06) ? "down from" : "instead of"} ${and(k.map((i) => a[i][0]))}`;
}
/** Sheets keep their thickness when they get bigger, a rope only gets longer, and a hole stays as deep as what it goes through. */
const kept = (shape: Shape, s: Vec): number[] => { if (SHEETS.has(shape) || FLAT(shape)) return [thin(s)]; const a = axisOf(shape, s); return shape === "hole" ? [a] : shape === "cord" ? [0, 1, 2].filter((x) => x !== a) : []; };
/** To a number somebody would pick off a ruler, and always by at least one of those. */
const step = (v: number) => (v < 10 ? 0.5 : v < 100 ? 1 : v < 1000 ? 5 : 10);
export const nudged = (v: number, by: number) => { const g = step(v * by), to = Math.round((v * by) / g) * g; return Math.min(6000, Math.max(0.5, by > 1 && to <= v ? v + g : by < 1 && to >= v ? v - g : to)); };
/** The thickness you'd buy: that one, or the next one up. Wood that thin is plywood. */
const sold = (of: Of, t: number) => { const m = OF[of === "wood" && t < 9 ? "plywood" : of], l = m && STOCK[m]; return !l || t >= 60 ? t : (l.find((x) => x >= t - 0.05) ?? l.at(-1)!); };

/** The next thickness up or down that shops sell. Nothing if there isn't one, or if it isn't sold by thickness. */
export const nextSold = (of: Of, t: number, more: boolean): number | undefined => { const m = OF[of === "wood" && t < 9 ? "plywood" : of], l = m && STOCK[m]; return more ? l?.find((x) => x > t + 0.05) : l?.findLast((x) => x < t - 0.05); };
export const soldBy = (p: Pick<Seen, "shape" | "of">) => SHEETS.has(p.shape) && !!STOCK[OF[p.of]!];

// ---- writing it down ----
/** The parts one piece is made from: its own, and the other of a pair, "left rail" and "right rail", that were made into one kind of piece. */
function partsOf(idea: Idea, all: Map<string, Seen>, id: string): Set<string> { const p = idea.parts.find((x) => x.id === id); if (!p) return new Set(); const other = p.name.trim().toLowerCase().replace(/\bleft\b/, "right"), twin = /\bleft\b/i.test(p.name) ? idea.parts.find((x) => x !== p && !all.has(x.id!) && x.name.trim().toLowerCase() === other) : undefined; return new Set([id, ...(twin ? [twin.id!] : [])]); }
/** Changes what's been said about a piece. One the bench put in by itself becomes a part like the others, with the same number. */
function write(idea: Idea, all: Map<string, Seen>, id: string, how: (p: Named) => Named): Idea {
  const mine = partsOf(idea, all, id); if (mine.size) return { ...idea, parts: idea.parts.map((p) => (mine.has(p.id!) ? how(p) : p)) }; const q = all.get(id)!, on = q.on.map((i) => all.get(i)).find((h) => h) ?? [...all.values()][0]; return { ...idea, parts: [...idea.parts, how({ id, name: q.name, count: q.n, does: q.does, shape: q.shape, ...(q.shape === "bought" ? {} : { of: q.of }), on: on.name, side: q.side })] };
}
const lost = (idea: Idea): Edited => ({ idea, says: "That piece isn't in this design any more." });
const circuits = (idea: Idea, p: Seen): Edited => ({ idea, says: `${up(named(p))} ${are(p)} part of the electronics. The circuit decides how big ${many(p) ? "they are and where they go" : "it is and where it goes"}.` });
/** The new idea with what became of it, or the old one if it can't be put together that way. */
function done(from: Idea, next: Idea, says: (now: Map<string, Seen>) => string | Edited): Edited { let now: Map<string, Seen> | undefined; try { now = look(next); } catch { /* It can't be laid out. */ } if (!now?.size || [...now.values()].some((q) => q.size.some((v) => !(v > 0.05 && v < 20000)))) return { idea: from, says: "It can't be put together like that, so it's as it was." }; const s = says(now); return typeof s === "string" ? { idea: next, says: s } : s; }
/** One the bench put in by itself only changes if it sees what's been said as the same piece. If not, it puts in another one. */
const again = (p: Seen, was: Map<string, Seen>, now: Map<string, Seen>) => !!p.added && [...now.values()].some((q) => !was.has(q.id) && q.added === p.added);
/** What else changed because of it. */
export function knock(was: Map<string, Seen>, now: Map<string, Seen>, skip: Set<string>): string[] {
  const vol = (p: Seen) => p.size[0] * p.size[1] * p.size[2], both = [...now.values()].flatMap((q) => { const p = was.get(q.id); return p && !skip.has(q.id) && p.size.some((v, a) => Math.abs(q.size[a] - v) > Math.max(1, 0.05 * v)) ? [{ p, q }] : []; }), grew = both.filter(({ p, q }) => vol(q) >= vol(p)), shrank = both.filter((x) => !grew.includes(x));
  const list = (l: typeof both, how: string) => (!l.length ? [] : [`${l.length > 3 ? `${l.length} other pieces` : up(and(l.map((x) => named(x.q))))} got ${how} to suit.`]), fresh = [...now.values()].filter((q) => !was.has(q.id) && !skip.has(q.id) && !(q.circuit && AWAY.has(q.shape))); return [...list(grew, "bigger"), ...list(shrank, "smaller"), ...fresh.map((q) => `${up(q.n > 1 ? `${q.n} ${more(call(q))}` : many(q) ? call(q) : an(call(q)))} went in${q.added ? because(q.added) : ""}.`)];
}
/** How a piece's size went from one version to another, and what else changed with it: "The base is 580 mm across now, up from 506. The post got smaller to suit." Nothing if it's the same size. */
export function became(was: Map<string, Seen>, now: Map<string, Seen>, id: string, note = ""): string | undefined { const p = was.get(id), q = now.get(id), s = p && q && change(q.shape, p.size, q.size); return s ? [`${up(named(q))} ${are(q)} ${s}${q.n > 1 ? " each" : ""}.${note}${q.of !== p.of ? ` That thin it's ${q.of}.` : ""}`, ...knock(was, now, new Set([id]))].join(" ") : undefined; }

/** Bigger or smaller by a share of itself, or to an exact size. Without a number for a piece it's the whole thing. */
export function resize(from: Idea, id: string, to: number | Size): Edited {
  const idea = numbered(from), was = look(idea), by = typeof to === "number" ? to : 0, exact: Given = typeof to === "number" ? [null, null, null] : (AX.map((a) => (to[a] === undefined ? null : Math.min(6000, Math.max(0.5, to[a]!)))) as Given);
  if (!id) { const all = (m: Map<string, Seen>) => { const l = [...m.values()].filter((p) => !AWAY.has(p.shape)); return [0, 1, 2].map((a) => Math.max(...l.map((p) => p.hi[a])) - Math.min(...l.map((p) => p.lo[a]))) as Vec; }, W = idea.W.map((v, a) => (by ? nudged(v, by) : (exact[a] ?? v))) as Vec; return done(from, { ...idea, W }, (now) => { const s = change("block", all(was), all(now)); return s ? `It's ${s}.` : { idea: from, says: `It stays ${sizeSays("block", all(was))}: the sizes you've set decide that.` }; }); }
  const p = was.get(id); if (!p) return lost(from); if (p.circuit) return circuits(from, p); const hold = kept(p.shape, p.size), want = by ? (p.size.map((v, a) => (hold.includes(a) ? null : nudged(v, by))) as Given) : exact; let note = "";
  // A round thing is as wide as it is deep, whichever of the two somebody set.
  if (!by && (ROUND.has(p.shape) || UP.has(p.shape))) { const [u, v] = [0, 1, 2].filter((x) => x !== axisOf(p.shape, p.size)); if (want[u] === null) want[u] = want[v]; if (want[v] === null) want[v] = want[u]; }
  const t = thin(p.size); if (!by && SHEETS.has(p.shape) && want[t] !== null) { const s = sold(p.of, want[t]!); if (Math.abs(s - want[t]!) > 0.05) note = ` ${up(p.of)} isn't sold ${num(want[t]!)} mm thick.`; want[t] = s; }
  // The other sizes are only settled too when they'd move otherwise: a wall that's a millimetre thicker needn't become half as wide.
  const sized = (all: boolean) => write(idea, was, id, (n) => ({ ...n, size: want.map((v, a) => v ?? n.size?.[a] ?? (all ? p.size[a] : null)) as Given })), far = (i: Idea) => { try { const q = look(i).get(id); return q ? Math.max(...q.size.map((v, a) => { const to = want[a] ?? p.size[a]; return Math.abs(v - to) < 1 ? 0 : Math.abs(v - to) / to; })) : 9; } catch { return 9; } }, few = sized(false), off_ = far(few), next = off_ > 0.03 && far(sized(true)) < off_ * 0.5 ? sized(true) : few;
  return done(from, next, (now) => {
    const q = now.get(id), vol = (x: Seen) => x.size[0] * x.size[1] * x.size[2], off = by ? undefined : want.find((v, a) => q && v !== null && Math.abs(v - q.size[a]) > Math.max(0.6, 0.01 * v)), s = became(was, now, id, `${note}${off ? ` ${num(off)} mm doesn't fit there.` : ""}`); if (!q || !s || (by && (vol(q) - vol(p)) * (by - 1) <= 0) || again(p, was, now)) return { idea: from, says: `${up(named(p))} ${many(p) ? "stay" : "stays"} ${sizeSays(p.shape, p.size)}.${note || (by || want.some((v, a) => v !== null && Math.abs(v - p.size[a]) > 0.6) ? (p.shape === "bought" ? ` ${many(p) ? "They come" : "It comes"} ready made.` : many(p) ? " What's round them decides their size." : " What's round it decides its size.") : "")}` };
    return s;
  });
}

/** What each shape can sensibly be made of, the likeliest first. Holes and things bought ready made aren't made of anything. */
const HARD: Of[] = ["wood", "plywood", "hardwood", "bamboo", "cork", "cardboard", "aluminium", "steel", "clear plastic", "printed plastic", "glass"], METAL: Of[] = ["steel", "aluminium", "brass", "copper"], HOLDS: Of[] = ["wood", "plywood", "hardwood", "cardboard", "steel", "aluminium", "clear plastic", "printed plastic", "glass", "clay", "concrete"], COULD: Record<Shape, Of[]> = {
  board: [...HARD, "stone", "concrete", "brass", "copper", "mirror", "rubber", "foam"], frame: ["wood", "plywood", "hardwood", "cardboard", ...METAL, "clear plastic", "printed plastic", "glass", "foam"], box: HOLDS, tray: [...HOLDS, "leather", "felt"], roof: ["wood", "plywood", "hardwood", "cardboard", "card", "aluminium", "steel", "copper", "clear plastic", "printed plastic", "cloth"], disc: [...HARD, "mirror", "stone", "concrete", "clay", "brass", "copper", "rubber", "felt", "leather"],
  block: ["wood", "hardwood", "plywood", "cork", "foam", "printed plastic", "aluminium", "steel", "brass", "concrete", "stone", "clay", "plaster", "wax", "rubber"], wedge: ["wood", "plywood", "hardwood", "cork", "foam", "rubber", "concrete", "printed plastic"], arch: ["wood", "plywood", "cardboard", "foam", "stone", "plaster", "steel", "printed plastic"],
  rod: ["wood", "hardwood", "bamboo", ...METAL, "clear plastic", "printed plastic", "concrete"], tube: ["PVC pipe", "bamboo", "cardboard", ...METAL, "clear plastic", "printed plastic", "glass"], ring: ["wood", "plywood", ...METAL, "rubber", "leather", "printed plastic"], wheel: ["wood", "plywood", "hardwood", "rubber", "aluminium", "steel", "printed plastic"], handle: ["wood", "hardwood", "bamboo", ...METAL, "leather", "rope", "printed plastic"], hook: [...METAL, "wood", "printed plastic"], spring: ["steel", "brass"],
  ball: ["wood", "hardwood", "cork", "foam", "rubber", "glass", "clay", "plaster", "wax", "papier-mâché", "steel", "brass", "aluminium", "printed plastic"], dome: ["glass", "clear plastic", "clay", "papier-mâché", "paper", "cloth", "copper", "aluminium", "steel", "printed plastic"], bowl: ["wood", "hardwood", "bamboo", "clay", "glass", "concrete", "papier-mâché", "copper", "steel", "printed plastic"], cup: ["clay", "glass", "wood", "bamboo", "concrete", "leather", "copper", "steel", "printed plastic"], cone: ["paper", "card", "cardboard", "wood", "hardwood", "clay", "foam", "papier-mâché", "cloth", "steel", "brass", "copper", "aluminium", "printed plastic"], funnel: ["paper", "card", "cloth", "copper", "steel", "aluminium", "glass", "printed plastic"],
  sheet: ["cloth", "felt", "leather", "paper", "card", "cardboard", "foam", "rubber", "cork", "clear plastic", "aluminium", "copper"], cord: ["rope", "leather", "rubber", "steel", "copper", "cloth"], cushion: ["cloth", "felt", "leather"], hole: [], slot: [], bought: [],
};
/** Everything a piece could be made of, what it's made of now among them. */
export const couldBe = (p: Pick<Seen, "shape" | "of" | "own" | "size">): Of[] => { if (p.own) return []; const /* Wood that thin is plywood. */ ply = p.of === "plywood" && SHEETS.has(p.shape) && Math.min(...p.size) < 9, l = p.of in FILL ? (Object.keys(FILL) as Of[]) : COULD[p.shape].filter((o) => !ply || o !== "wood"); return !l.length || l.includes(p.of) ? l : [p.of, ...l]; };
/** The same piece in something else. How thick it has to be then is worked out again. Without a number for a piece it's what most of the thing is made of. */
export function restuff(from: Idea, id: string, of: Of): Edited {
  const idea = numbered(from), was = look(idea); if (!id) {
    if (idea.of === of) return { idea: from, says: `It's made of ${of} already.` }; return done(from, { ...idea, of }, (now) => { const l = [...now.values()], not = l.filter((q) => q.of !== of && was.get(q.id)?.of === idea.of && couldBe(q).length > 0); if (!l.some((q) => q.of === of && was.get(q.id)?.of !== of)) return { idea: from, says: `Nothing in it can be ${of}.` }; return `It's made of ${of} now.${not.length && not.length < 4 ? ` ${up(and(not.map((q) => named(q))))} ${not.length > 1 || many(not[0]) ? "aren't" : "isn't"}.` : ""}`; }); }
  const p = was.get(id); if (!p) return lost(from); const who = up(named(p)), no = (says: string): Edited => ({ idea: from, says }); if (p.own) return no(`${who} ${many(p) ? "aren't" : "isn't"} part of what you make.`); if (p.shape === "bought") return no(`${who} ${many(p) ? "come" : "comes"} ready made.`); if (AWAY.has(p.shape)) return no(`${who} ${are(p)} only an opening.`); if (p.of === of) return no(`${who} ${are(p)} ${of} already.`); if (!couldBe(p).includes(of)) return no(`${who} can't be ${of}.`);
  // A thickness somebody set was for the old material.
  const t = thin(p.size); return done(from, write(idea, was, id, ({ size, ...n }) => { const s = size && SHEETS.has(p.shape) ? (size.map((v, a) => (a === t ? null : v)) as Given) : size; return { ...n, of, ...(s?.some((v) => v !== null) ? { size: s } : {}) }; }), (now) => {
    const q = now.get(id), /* Wood that thin splits, so it's plywood. */ ply = of === "wood" && q?.of === "plywood"; if (ply && p.of === "plywood") return no(`${who} ${are(p)} too thin for plain wood, so ${many(p) ? "they stay" : "it stays"} plywood.`); if (!q || (q.of !== of && !ply) || again(p, was, now)) return no(`${who} can't be ${of}, so ${many(p) ? "they stay" : "it stays"} ${p.of}.`); const s = change(q.shape, p.size, q.size); return [`${who} ${are(p)} ${q.of} now${s ? `, ${s.replace(/ now, (?:up from|down from|instead of) /, " instead of ")}` : ""}.${ply ? " Plain wood that thin would split." : ""}`, ...knock(was, now, new Set([id]))].join(" ");
  });
}

/** Where it ended up: "on the base", "inside the box", "on the left of the post". */
function place(q: Seen, now: Map<string, Seen>): string {
  const h = q.on.map((i) => now.get(i)).find((x) => x); if (!h) return "on the ground"; const t = h.n > 1 ? `the ${more(call(h))}` : named(h); if (q.lo[2] >= h.hi[2] - 2) return `on ${t}`; if (q.hi[2] <= h.lo[2] + 2) return `under ${t}`; if ([0, 1, 2].every((a) => q.lo[a] > h.lo[a] - 1 && q.hi[a] < h.hi[a] + 1)) return `inside ${t}`;
  const [d, w] = ([[q.hi[1] - h.hi[1], "on the left of"], [h.lo[1] - q.lo[1], "on the right of"], [q.hi[0] - h.hi[0], "on the front of"], [h.lo[0] - q.lo[0], "on the back of"]] as [number, string][]).sort((x, y) => y[0] - x[0])[0]; return `${d > 1 ? w : "on"} ${t}`;
}
const PLAIN = new Set<Side>(["top", "underneath", "left", "right", "front", "back", "left and right", "front and back", "hanging below"]);
/** Without this piece. Holes in it, and earth or water in it, go with it. Whatever stood on it goes to what it was on. */
export function takeOut(from: Idea, id: string): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id), mine = partsOf(idea, was, id); if (!mine.size) return p ? { idea: from, says: `${up(named(p))} ${many(p) ? "have" : "has"} to stay${because(p.added ?? "it holds the rest together")}.` } : lost(from);
  // Whatever nobody gave a place goes on the first piece, as it does when it's drawn.
  const parts = idea.parts, names = parts.map((q) => q.name), host = parts.map((q, i) => (i ? Math.max(0, which(names.slice(0, i), q.on ?? "")) : -1)), gone = new Set(parts.flatMap((q, i) => (mine.has(q.id!) ? [i] : []))), first = Math.min(...gone), me = parts[first], fill = (i: number) => { const s = was.get(parts[i].id!); return !!s && (AWAY.has(s.shape) || s.of in FILL); };
  for (let grew = true; grew; ) { grew = false; parts.forEach((_, i) => { if (!gone.has(i) && gone.has(host[i]) && fill(i)) { gone.add(i); grew = true; } }); }
  let to = host[first]; while (gone.has(to)) to = host[to]; const left = parts.map((_, i) => i).filter((i) => !gone.has(i)); if (!left.some((i) => !fill(i))) return { idea: from, says: `${p ? `${up(named(p))} ${are(p)}` : "That's"} all there is.` };
  // Standing on it, they stand where it stood. Beside it, they stay on the side they were.
  const seat = p?.side ?? me.side ?? "top", kids = left.filter((i) => gone.has(host[i])), side = (q: Side): Side => (q === "top" || !PLAIN.has(q) ? (PLAIN.has(seat) ? seat : "top") : q); let next = left.map((i): Named => (kids.includes(i) ? { ...parts[i], on: to < 0 ? "" : names[to], side: side(parts[i].side ?? "top") } : parts[i]));
  // The first part is what everything else stands on. Without it, that's the biggest of what stood there.
  if (to < 0) { const big = (i: number) => { const s = was.get(parts[i].id!); return s ? s.size[0] * s.size[1] * s.size[2] : 0; }, root = parts[(kids.length ? kids : left).filter((i) => !fill(i)).sort((a, b) => big(b) - big(a))[0] ?? left[0]].id, base = next.find((q) => q.id === root)!; next = [{ ...base, on: "", side: "ground" }, ...next.filter((q) => q !== base).map((q) => (q.on === "" ? { ...q, on: base.name } : q))]; }
  const lostToo = [...gone].flatMap((i) => (mine.has(parts[i].id!) ? [] : (was.get(parts[i].id!) ?? []))); return done(from, { ...idea, parts: next }, (now) => {
    const back = p?.role ? [...now.values()].find((q) => !was.has(q.id) && q.added && q.role === p.role) : undefined; if (back) return { idea: from, says: `${up(named(p!))} ${many(p!) ? "have" : "has"} to stay${because(back.added!)}.` };
    const where = new Map<string, Seen[]>(); for (const q of now.values()) { const a = was.get(q.id); if (!a || !(a.on.some((i) => mine.has(i)) || kids.some((i) => parts[i].id === q.id))) continue; const t = place(q, now); if (t !== place(a, was)) where.set(t, [...(where.get(t) ?? []), q]); }
    const went = p ?? { name: me.name, n: me.count ?? 1 }; return [`Took out ${and([named(went), ...lostToo.map((q) => `${named(q)} in ${many(went) ? "them" : "it"}`)])}.`, ...[...where].slice(0, 3).map(([t, l]) => `${up(l.length > 4 ? `${l.length} pieces` : and(l.map((q) => named(q))))} ${l.length > 1 || many(l[0]) ? "sit" : "sits"} ${t} now.`), ...knock(was, now, mine)].join(" ");
  });
}

/** One more piece, by its name. The dictionary knows its shape, how big it usually is and where it goes. */
export function putIn(from: Idea, part: Omit<Named, "id">): Edited & { id: string } {
  const idea = numbered(from), id = `p${idea.next}`, was = look(idea), next: Idea = { ...idea, parts: [...idea.parts, { ...part, id }], next: idea.next! + 1 }; return { ...done(from, next, (now) => {
    const q = now.get(id); if (!q) return { idea: from, says: `${up(part.name)} isn't something that's part of the design itself.` }; const plain = !part.shape && wholeOf(next).unknown.some((n) => n.toLowerCase() === part.name.trim().toLowerCase());
    return [`Put in ${q.n > 1 ? `${q.n} ${more(call(q))}` : many(q) ? call(q) : an(call(q))}, ${place(q, now)}.${plain ? " Nobody here knows what that looks like, so it's a plain shape for now." : ""}`, ...knock(was, now, new Set([id]))].join(" ");
  }), id };
}

/** The same piece as a real part people can buy: the real part's shape and size take over, and with them its weight and price. */
export function repart(from: Idea, id: string, partId: string): Edited {
  const real = partById(partId), idea = numbered(from), was = look(idea), p = was.get(id);
  if (!real) return { idea: from, says: `There's no real part called "${partId}".` }; if (!p) return lost(from); if (p.circuit) return circuits(from, p);
  if (idea.parts.find((x) => x.id === id)?.part === real.id) return { idea: from, says: `${up(named(p))} ${are(p)} the ${real.name} already.` };
  const next = write(idea, was, id, ({ shape: _shape, size: _size, like: _like, ...n }) => ({ ...n, part: real.id }));
  return done(from, next, (now) => {
    const q = now.get(id); if (!q) return lost(from); const s = change(q.shape, p.size, q.size);
    return [`${up(named(q))} ${are(q)} ${an(low(real.name))} now${q.shape === "bought" ? ", bought ready made" : ""}${s ? `, ${s}` : ""}. Its real size, weight and price are used.`, ...knock(was, now, new Set([id]))].join(" ");
  });
}

/** Which part each one stands on, by its place in the list. The first stands on nothing, and one nobody gave a place goes on the first. */
const hosts = (parts: Named[]) => { const names = parts.map((q) => q.name); return parts.map((q, i) => (i ? Math.max(0, which(names.slice(0, i), q.on ?? "")) : -1)); };
/** Somewhere else: on another piece, on another side of it, or nearer to one end. What stands on it goes along. */
export function move(from: Idea, id: string, to: { /** The number of the piece it goes on. */ on?: string; side?: Side; spot?: Spot }): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id), host = to.on ? was.get(to.on) : undefined; if (!p || (to.on && !host)) return lost(from); if (p.circuit) return circuits(from, p); const no = (says: string): Edited => ({ idea: from, says }); if (host === p) return no(`${up(named(p))} can't go on ${many(p) ? "themselves" : "itself"}.`);
  let next = write(idea, was, id, ({ on, side, spot, ...n }) => ({ ...n, on: host?.name ?? on, side: to.side ?? (host ? "top" : side), ...(to.spot ? { spot: to.spot } : host || to.side ? {} : { spot }) })); const mine = partsOf(next, was, id), { parts } = next, under = hosts(numbered(idea).parts), at = parts.findIndex((q) => mine.has(q.id!)); if (at === 0 && (host || to.side)) return no(`Everything else stands on ${named(p)}, so ${many(p) ? "they stay" : "it stays"} where ${many(p) ? "they are" : "it is"}.`);
  // A piece can only stand on one that comes before it in the list, so it and all that stands on it go in after that one.
  if (host) { const goes = new Set(parts.flatMap((q, i) => (mine.has(q.id!) ? [i] : []))), to_ = parts.findIndex((q) => q.id === host.id); for (let grew = true; grew; ) { grew = false; under.forEach((h, i) => { if (!goes.has(i) && goes.has(h)) { goes.add(i); grew = true; } }); } if (goes.has(to_)) return no(`${up(named(host))} ${many(host) ? "stand" : "stands"} on ${named(p)}, so ${many(p) ? "they" : "it"} can't go there.`); if (to_ > Math.min(...goes)) next = { ...next, parts: [...parts.slice(0, to_ + 1).filter((_, i) => !goes.has(i)), ...parts.filter((_, i) => goes.has(i)), ...parts.slice(to_ + 1).filter((_, i) => !goes.has(i + to_ + 1))] }; }
  return done(from, next, (now) => {
    const q = now.get(id), stays = no(`${up(named(p))} ${many(p) ? "stay where they are" : "stays where it is"}: how it all goes together decides that.`); if (!q || again(p, was, now)) return stays; const a = place(p, was), b = place(q, now), shift = [0, 1, 2].map((k) => (q.lo[k] + q.hi[k] - p.lo[k] - p.hi[k]) / 2), k = [0, 1, 2].sort((x, y) => Math.abs(shift[y]) - Math.abs(shift[x]))[0];
    if (a === b && Math.abs(shift[k]) < 2) return stays; return [a !== b ? `${up(named(q))} ${many(q) ? "sit" : "sits"} ${b} now.` : `${up(named(q))} moved ${num(Math.abs(shift[k]))} mm ${([["forward", "back"], ["to the left", "to the right"], ["up", "down"]] as const)[k][shift[k] > 0 ? 0 : 1]}.`, ...knock(was, now, new Set([id]))].join(" ");
  });
}
/** Something else in its place, by its name: a peg where there was a magnet. `same` keeps its size and what it's made of, for a better kind of the same thing. What stands on it stays there. */
export function swap(from: Idea, id: string, name: string, same = false): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id); if (!p) return lost(from); if (p.circuit) return circuits(from, p); const under = hosts(idea.parts), next = write(idea, was, id, ({ size, of, shape, like, does, moves, role, ...n }) => (same ? { ...n, size, of, shape, like, does, moves, role, name } : { ...n, name })), mine = partsOf(next, was, id), on = new Set(next.parts.flatMap((q, i) => (mine.has(q.id!) ? [i] : [])));
  return done(from, { ...next, parts: next.parts.map((q, i) => (on.has(under[i]) ? { ...q, on: name } : q)) }, (now) => { const q = now.get(id); if (!q || again(p, was, now)) return { idea: from, says: `${up(named(p))} ${many(p) ? "have" : "has"} to stay as ${many(p) ? "they are" : "it is"}.` }; return [`${up(named(p))} ${are(p)} ${q.n > 1 ? `${q.n} ${more(call(q))}` : many(q) ? call(q) : an(call(q))} now.`, ...knock(was, now, new Set([id]))].join(" "); });
}
/** Brought up to what they should touch, each copy by so much. It's added to whatever they'd been moved already. */
export function nudge(from: Idea, id: string, moves: Record<string, Vec[]>, way: string): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id); if (!p) return lost(from); if (p.circuit) return circuits(from, p);
  let next = idea; for (const [one, l] of Object.entries(moves)) if (was.has(one)) next = write(next, was, one, (n) => ({ ...n, shift: l.map((v, k) => v.map((x, a) => Math.round((x + (n.shift?.[k]?.[a] ?? 0)) * 10) / 10) as Vec) }));
  return done(from, next, () => `${up(named(p))} moved ${way}.`);
}
/** Another shape: a solid disc where there was a ring, so that what stands on it has something to stand on. */
export function reform(from: Idea, id: string, shape: Shape): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id); if (!p) return lost(from); if (p.circuit) return circuits(from, p);
  return done(from, write(idea, was, id, (n) => ({ ...n, shape, name: n.name.replace(/\b(ring|frame|hoop)\b/i, shape === "disc" ? "disc" : "board") })), (now) => { const q = now.get(id); return !q || q.shape !== shape || again(p, was, now) ? { idea: from, says: `${up(named(p))} ${are(p)} the way ${many(p) ? "they are" : "it is"}.` } : `${up(named(p))} ${are(p)} solid now.`; });
}
/** Glued, or sewn, to what it touches. */
export function stickOn(from: Idea, id: string, by: Stuck): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id); if (!p) return lost(from); if (p.circuit) return circuits(from, p); if (idea.parts.find((q) => q.id === id)?.stuck === by) return { idea: from, says: `${up(named(p))} ${are(p)} held that way already.` };
  return done(from, write(idea, was, id, (n) => ({ ...n, stuck: by })), () => `${up(named(p))} ${are(p)} ${by === "sewn" ? "sewn on" : by === ALIKE ? "all held the same way" : `stuck on with ${by}`} now.`);
}
/** That many of them, all told. None at all takes it out. */
export function howMany(from: Idea, id: string, n: number): Edited {
  const idea = numbered(from), was = look(idea), p = was.get(id), want = Math.min(60, Math.round(n)); if (!p) return lost(from); if (want < 1) return takeOut(from, id); if (p.circuit) return circuits(from, p); if (want === p.n) return { idea: from, says: p.n > 1 ? `There are ${p.n} already.` : "There's one already." };
  // Standing on each of four walls, two shelves are eight.
  const mine = partsOf(idea, was, id), had = idea.parts.find((q) => q.id === id)?.count ?? 1; if (mine.size > 1) return { idea: from, says: `There's one on the left and one on the right, so it stays two.` }; const each = Math.max(1, Math.round(p.n / had)), kind = (k: number) => (k > 1 ? `are ${k} ${more(call(p))}` : `is one ${call(p)}`);
  return done(from, write(idea, was, id, (x) => ({ ...x, count: Math.max(1, Math.round(want / each)) })), (now) => { const q = now.get(id); if (!q || q.n === p.n || again(p, was, now)) return { idea: from, says: want > p.n ? `There's only room for ${p.n > 1 ? p.n : "one"}.` : `It takes ${p.n} of them to hold together.` }; return [`There ${kind(q.n)} now, ${q.n > p.n ? "up" : "down"} from ${p.n}.`, ...knock(was, now, new Set([id]))].join(" "); });
}
