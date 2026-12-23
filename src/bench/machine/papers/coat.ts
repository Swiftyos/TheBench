// Colours: which filament and how much of it, the paint or stain for whatever gets a coat, and what else to buy for the parts made at home.
import type { Kernel, Shape } from "../../geometry";
import { basket, type Buy, type Wants } from "../../materials/buy";
import { SOURCES } from "../../materials/sources";
import { seeThrough, type Bit, type Built, type Item } from "../model";
import { nameOf, rowsOf, STAINS } from "../paint";
import { shapeOf, type Solid } from "../solid";
import { STUFF, type Mat } from "../stuff";
import type { Cutting } from "./nest";
import { mm } from "./page";
import type { Pattern } from "./pattern";
import type { Roll } from "./prints";
import { lower, type Part, type Scene } from "./scene";

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) || 0), far = (a: string, b: string) => { const q = rgb(b); return Math.hypot(...rgb(a).map((v, i) => v - q[i])); };
/** A colour nobody has a name for, as somebody buying filament would say it. */
function shade(hex: string): string { const [r, g, b] = rgb(hex).map((v) => v / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < 0.14) return hi > 0.8 ? (d > 0.08 && b < g ? "cream" : "white") : hi > 0.55 ? "light grey" : hi > 0.25 ? "dark grey" : "black"; const h = (60 * (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360; return ([[11, "red"], [41, "orange"], [68, "yellow"], [168, "green"], [252, "blue"], [330, "purple"], [361, "red"]] as [number, string][]).find(([to]) => h < to)![1]; }
/** The name the app gives a colour, or the nearest plain word. */
export const colourOf = (hex: string) => { const n = nameOf(hex); return n.startsWith("#") ? shade(hex) : n.toLowerCase(); };
/** It's the colour the stuff is anyway, so there's nothing to ask for. */
export const bare = (mat: Mat, c: string) => far(c, STUFF[mat].color) < 42;
/** Two greys that nobody could tell apart are one roll of filament. */
export const twinned = (a: string, b: string) => { const q = rgb(b); return rgb(a).reduce((n, v, i) => n + Math.abs(v - q[i]), 0) < 60; };
/** The colour of the roll a print comes off, or nothing if any will do. A roll goes by the colour of the first thing printed from it. */
export function rollOf(s: Scene, item: Item): string { const rolls: string[] = []; let mine = item.bits[0].c; for (const p of s.parts) { const q = s.b.m.items[p.items[0]]; if (q?.how !== "print" || q.mat !== item.mat) continue; const c = q.bits[0].c, had = rolls.find((r) => twinned(r, c)); if (!had) rolls.push(c); if (q.type === item.type) mine = had ?? c; } return rolls.length > 1 || !bare(item.mat!, mine) ? colourOf(mine) : ""; }
/** Any brown a board might be. A design that shows its wood a little darker isn't asking for paint. */
const woody = (c: string) => { const [r, g, b] = rgb(c), d = r - b, tilt = (g - b) / (d || 1); return r >= g && g >= b && d > r * 0.2 && d < r * 0.72 && tilt > 0.3 && tilt < 0.85; };
export const metal = (mat: Mat) => (STUFF[mat] as { shine?: string }).shine === "metal"; const wood = (mat: Mat) => (STUFF[mat] as { shine?: string }).shine === "wood", repainted = (q: Bit) => !!q.was && q.was !== q.c, /** Left as it comes: its own colour, or a brown wood or a grey metal that nobody asked to be anything else. */
  natural = (mat: Mat, q: Bit) => bare(mat, q.c) || (!repainted(q) && ((wood(mat) && woody(q.c)) || (metal(mat) && Math.max(...rgb(q.c)) - Math.min(...rgb(q.c)) < 18)));

export type Coat = { kind: "paint" | "stain" | "primer"; colour: string; parts: Part[]; /** Square metres, outside only. */ area: number; tin: string; tins: number; price: number };
/** What one tin does, in m². Spray paint: data sheets say up to 2 m² for a 400 ml can, and two coats. Paint for a brush: 9 to 17 m² a litre, taken as 12, twice. Stain: 10 m² a litre, once. Prices are nominal. */
const TIN = { paint: [["60 ml bottle", 0.25, 3, 0.25], ["400 ml spray can", 1, 9, 3], ["750 ml tin", 4.5, 24, Infinity]], stain: [["250 ml tin", 2.5, 10, 7.5], ["1 litre tin", 10, 28, Infinity]], primer: [["400 ml spray can", 2, 9, 6], ["750 ml tin", 9, 22, Infinity]] } as const;
const skinned = new WeakMap<Shape, number>(); /** All of a shape's surface, in mm². */ export const sides = ({ positions: p, triangles: t }: Shape) => { let a = 0; for (let i = 0; i < t.length; i += 3) { const [u, v, w] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], x = [p[v] - p[u], p[v + 1] - p[u + 1], p[v + 2] - p[u + 2]], y = [p[w] - p[u], p[w + 1] - p[u + 1], p[w + 2] - p[u + 2]]; a += Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) / 2; } return a; };
/** The same shape before anything was bored or hollowed out of it: paint only goes on the outside of a tube. */
const uncut = (q: Solid): Solid => (q.k === "cut" ? { ...q, k: "join", of: [uncut(q.of[0])] } : q.k === "join" || q.k === "hull" ? { ...q, of: q.of.map(uncut) } : q);
const outside = (k: Kernel, q: Solid, s: Shape) => { let a = skinned.get(s); if (a === undefined) skinned.set(s, (a = Math.min(sides(s), sides(shapeOf(k, uncut(q)))) / 1e6)); return a; };

/** Everything that gets painted or stained, by colour. `raw` is the machine as the app has it, so its lines are the same ones. */
export function coats(s: Scene, raw: Built): Coat[] {
  const m = raw.m, { items } = m; if (items.length !== s.b.m.items.length || !items.some((i) => !i.own && !!i.mat && !/^(buy|print|cook)$/.test(i.how) && i.bits.some((q) => !natural(i.mat!, q)))) return [];
  const out = new Map<string, Coat>(), add = (kind: Coat["kind"], colour: string, p: Part, area: number) => { const key = `${kind} ${colour}`, c = out.get(key) ?? { kind, colour, parts: [], area: 0, tin: "", tins: 0, price: 0 }; out.set(key, c); c.area += area; if (!c.parts.includes(p)) c.parts.push(p); };
  for (const r of rowsOf(raw, { color: m.color, accent: m.accent })) if (r.dye === "paint") items.forEach((it, i) => { const p = s.of[i], mat = it.mat; if (!p || p.row?.how === "buy" || it.own || !mat || !r.types.includes(it.type)) return; it.bits.forEach((q, j) => {
    const shape = raw.shapes[i][j]; if (!shape || q.lamp || q.shine === "glow" || q.shine === "glass" || seeThrough(q.shine) || far(q.c, r.c) > 42 || natural(mat, q)) return; const area = outside(s.kernel, q.s, shape), stain = wood(mat) && repainted(q) && STAINS.some(([, c]) => far(c, r.c) < 60); add(stain ? "stain" : "paint", colourOf(r.c), p, area); if (!stain && (metal(mat) || mat === "mdf")) add("primer", "", p, area); }); });
  return [...out.values()].map((c) => { /* Craft paint does for a wooden toy, but it scrapes off metal. */ const hard = c.parts.some((p) => metal(items[p.items[0]].mat!)), [tin, covers, price] = TIN[c.kind].find((t) => c.area <= t[3] && !(hard && t[0] === "60 ml bottle"))!, tins = Math.max(1, Math.ceil(c.area / covers - 0.05)); return { ...c, parts: c.parts.sort((a, b) => a.no - b.no), tin, tins, price: tins * price }; });
}
/** What's left to say about paint or stain: a design that buys it, or puts it on in a step of its own, has said it already. */
export function unsaid(m: Built["m"], l: Coat[]) { const its = (c: Coat) => (c.kind === "stain" ? /\bstain(s|ed)?\b/i : /(?<!\b(no|not|don't|never|without) )\b(paint|enamel|lacquer)(?! (tin|mist|booth|filter|brush|pot))\b/i), told = (c: Coat, words: string[]) => words.some((t) => its(c).test(t)); return { buy: l.filter((c) => !told(c, m.extras.map((x) => x.name))), do: l.filter((c) => !told(c, m.steps.map((x) => `${x.title}. ${x.text}`))) }; }
export const areaOf = (c: Coat) => `${c.area < 0.05 ? "under 0.1" : Math.round(c.area * 10) / 10} m²`;
export const tins = (c: Coat) => `${c.tins} × ${c.tin}${c.tins > 1 ? "s" : ""}`;
const coating = (c: Coat) => (c.kind === "primer" ? "Primer" : `${c.kind === "stain" ? "Wood stain" : /spray/.test(c.tin) ? "Spray paint" : /bottle/.test(c.tin) ? "Acrylic paint" : "Paint"}, ${c.colour}`);

/** What a shop sells that will do, what it comes to in dollars, and how that price was come by. */
export type Shop = { line: string; cost: number; sure: Buy["sure"]; says: string; where: string; month: string; page: string };
/** From the material library. Whole things at a shop's price, but a small piece of a big sheet goes in at its share of one: that's an offcut, and nobody buys eight feet of plywood to make a toy. */
function asked(w: Wants, mine: string): Shop | undefined {
  const b = basket(w).list[0]; if (!b || b.cost < 0.005) return; const out: Shop = { line: b.what, cost: b.cost, sure: b.sure, says: b.says, where: b.shop ?? "", month: b.month ?? "", page: b.from ? SOURCES[b.from][1] : "" }; if (b.sure === "by weight") return { ...out, line: mine };
  const l = w.boards ?? [], size = /([\d.]+) × ([\d.]+) × [\d.]+ mm/.exec(b.what), share = l.length && size ? l.reduce((a, q) => a + q.L * q.W, 0) / (Number(size[1]) * Number(size[2]) * b.n) : 1; return share < 0.3 ? { ...out, line: `${l.length > 1 ? `${l.length} offcuts` : "An offcut"} of ${mm(l[0].L)} × ${mm(l[0].W)} mm or more`, cost: b.cost * share, sure: "worked out", says: `Priced as its share of a whole one: ${b.what.replace(/^O/, "o")}. ${b.says}` } : out;
}
export type Stock = { what: string; colour: string; amount: number; unit: string; parts: Part[]; /** Dollars for the lot. */ price: number | null; note: string; shop?: Shop; /** How much of it each part takes, so the price can be shared out. */ use?: Map<Part, number> };
type Buys = { s: Scene; prints: { rolls: Roll[] }; cutting: Cutting; coats: Coat[]; pattern?: { p: Pattern } };
const LISTS = new WeakMap<Cutting, Stock[]>();
/** What to buy for the parts made at home: filament by colour, boards, lengths and paint. What the design's own list buys by the metre already isn't said again. */
export function stock(f: Buys): Stock[] {
  const kept = LISTS.get(f.cutting); if (kept) return kept; const { m } = f.s.b, one = new Map(f.s.parts.map((p) => [String(p.no), p])), paid = (mat: Mat) => !!m.paid?.includes(mat), cost = (l: Part[]) => l.reduce((a, p) => a + (p.row?.price ?? 0), 0);
  const sum = <T>(l: T[], key: (q: T) => string, uses: (q: T) => [string, number][]) => { const g = new Map<string, { q: T; all: T[]; use: Map<Part, number> }>(); for (const q of l) { const k = key(q), had = g.get(k) ?? { q, all: [], use: new Map<Part, number>() }; g.set(k, had); had.all.push(q); for (const [no, v] of uses(q)) { const p = one.get(no.split(".")[0]); if (p) had.use.set(p, (had.use.get(p) ?? 0) + v); } } return [...g.values()].map((x) => ({ ...x, n: x.all.length, parts: [...x.use.keys()].sort((a, b) => a.no - b.no) })); }, priced = (shop?: Shop) => ({ price: shop?.cost ?? null, ...(shop ? { shop } : {}) });
  const out = [...f.prints.rolls.map((r): Stock => { const g = r.parts.reduce((a, p) => a + (p.row?.kg ?? 0) * p.qty * 1000, 0); return { what: `${STUFF[r.mat].name} filament`, colour: r.colour, amount: g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5, unit: "g", parts: r.parts, price: cost(r.parts) || null, note: "the parts alone, so buy a little more for supports and waste" }; }),
    ...sum(f.cutting.boards.filter((q) => !paid(q.mat)), (q) => `${q.mat}|${q.t}|${q.L}|${q.W}`, (q) => q.put.map((l) => [l.b.no, l.b.w * l.b.h])).map(({ q, n, use, parts }): Stock => { const unit = `${/ply|mdf|pine|softwood|cedar|oak|walnut|balsa/.test(q.mat) ? "board" : "sheet"}${n > 1 ? "s" : ""}`; return { what: `${STUFF[q.mat].name}, ${mm(q.t)} mm`, colour: "", amount: n, unit: `${unit} of ${mm(q.L)} × ${mm(q.W)}`, parts, use, note: "", ...priced(asked({ boards: Array.from({ length: n }, () => ({ mat: q.mat, t: q.t, L: q.L, W: q.W })) }, `${n} ${unit} of ${mm(q.L)} × ${mm(q.W)} mm`)) }; }),
    ...sum(f.cutting.sticks.filter((q) => !paid(q.mat)), (q) => `${q.mat}|${q.section}|${q.long}`, (q) => q.cuts.map((c) => [c.no, c.long + q.kerf])).map(({ q, n, all, use, parts }): Stock => { const unit = n > 1 ? "lengths" : "length"; return { what: `${STUFF[q.mat].name}, ${q.section}`, colour: "", amount: n, unit: `${unit} of ${mm(q.long)}`, parts, use, note: "", ...priced(asked({ sticks: [{ mat: q.mat, section: q.section, kerf: q.kerf, cuts: all.flatMap((s) => s.cuts) }] }, `${Math.ceil([...use.values()].reduce((a, v) => a + v, 0) / 100) / 10} m`)) }; }),
    // Cloth and leather the design doesn't buy itself.
    ...(f.pattern?.p.lays ?? []).filter((l) => l.roll && !l.told && l.sheets.length && !paid(l.mat)).map((l): Stock => { const use = new Map<Part, number>(); for (const s of l.sheets) for (const x of s) if (x.q.part) use.set(x.q.part, (use.get(x.q.part) ?? 0) + x.pose.w * x.pose.h); return { what: l.name, colour: "", amount: Math.ceil(l.need / 10) / 100, unit: `m, ${mm(l.W)} wide`, parts: [...use.keys()].sort((a, b) => a.no - b.no), use, note: "", ...priced(asked({ cloth: [{ mat: l.mat, W: l.W, need: l.need }] }, `${Math.ceil(l.need / 10) / 100} m, ${mm(l.W)} mm wide`)) }; }),
    // What gets bent, rolled or folded out of thin sheet, with a quarter over for the corners.
    ...sum(f.cutting.lumps.filter((l) => l.sheet && !paid(m.items[l.part.items[0]].mat!)), (l) => `${m.items[l.part.items[0]].mat}|${l.sheet!.t}`, (l) => [[String(l.part.no), l.sheet!.area * l.part.qty]]).map(({ q, use, parts }): Stock => { const mat = m.items[q.part.items[0]].mat!, t = q.sheet!.t, area = Math.ceil([...use.values()].reduce((a, v) => a + v, 0) * 1.25 / 1e4) / 100; return { what: `${STUFF[mat].name} sheet, ${mm(t)} mm`, colour: "", amount: area, unit: "m²", parts, use, note: "with a quarter over", ...priced(asked({ kilos: [{ mat, kg: (area * t * STUFF[mat].rho) / 1000 }] }, `${area} m²`)) }; }),
    ...[...f.cutting.lumps.reduce((g, l) => { if (l.buy && !paid(m.items[l.part.items[0]].mat!)) { const had = g.get(l.buy.what) ?? { n: 0, parts: [] as Part[] }; g.set(l.buy.what, had); had.n += l.buy.n; had.parts.push(l.part); } return g; }, new Map<string, { n: number; parts: Part[] }>())].map(([what, q]): Stock => ({ what, colour: "", amount: q.n, unit: "whole", parts: q.parts, price: null, note: "to cut" })),
    ...unsaid(m, f.coats).buy.map((c): Stock => ({ what: c.kind === "primer" ? "Primer" : coating(c).replace(/, .*/, ""), colour: c.colour, amount: c.tins, unit: c.tins > 1 ? `${c.tin}s` : c.tin, parts: c.parts, price: c.price, note: `for ${areaOf(c)}, ${c.kind === "paint" ? "two thin coats" : "one coat"}` }))]; LISTS.set(f.cutting, out); return out;
}
/** What the material for each made part comes to: its share of the boards, lengths and cloth it's cut from, and by weight if it's printed, cast or carved. */
export function shares(f: Buys): Map<Part, number> { const out = new Map<Part, number>(); for (const x of stock(f)) if (x.use && x.price) { const all = [...x.use.values()].reduce((a, v) => a + v, 0); for (const [p, v] of x.use) out.set(p, (out.get(p) ?? 0) + (x.price * v) / all); } return out; }
/** "1 Body, 3 Lid", or only the numbers when there are a lot. */
export const forWhat = (l: Part[]) => (l.length > 4 ? l.map((p) => p.no).join(", ") : l.map((p) => `${p.no} ${lower(p.name)}`).join(", "));
