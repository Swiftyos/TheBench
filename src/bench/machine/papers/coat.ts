// Colours: which filament and how much of it, the paint or stain for whatever gets a coat, and what else to buy for the parts made at home.
import type { Kernel, Shape } from "../../geometry";
import { seeThrough, type Bit, type Built } from "../model";
import { nameOf, rowsOf, STAINS } from "../paint";
import { shapeOf, type Solid } from "../solid";
import { STUFF, type Mat } from "../stuff";
import type { Cutting } from "./nest";
import { mm } from "./page";
import type { Roll } from "./prints";
import { lower, type Part, type Scene } from "./scene";

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) || 0), far = (a: string, b: string) => { const q = rgb(b); return Math.hypot(...rgb(a).map((v, i) => v - q[i])); };
/** A colour nobody has a name for, as somebody buying filament would say it. */
function shade(hex: string): string { const [r, g, b] = rgb(hex).map((v) => v / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < 0.14) return hi > 0.8 ? (d > 0.08 && b < g ? "cream" : "white") : hi > 0.55 ? "light grey" : hi > 0.25 ? "dark grey" : "black"; const h = (60 * (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360; return ([[11, "red"], [41, "orange"], [68, "yellow"], [168, "green"], [252, "blue"], [330, "purple"], [361, "red"]] as [number, string][]).find(([to]) => h < to)![1]; }
/** The name the app gives a colour, or the nearest plain word. */
export const colourOf = (hex: string) => { const n = nameOf(hex); return n.startsWith("#") ? shade(hex) : n.toLowerCase(); };
/** It's the colour the stuff is anyway, so there's nothing to ask for. */
export const bare = (mat: Mat, c: string) => far(c, STUFF[mat].color) < 42;
/** Any brown a board might be. A design that shows its wood a little darker isn't asking for paint. */
const woody = (c: string) => { const [r, g, b] = rgb(c), d = r - b, tilt = (g - b) / (d || 1); return r >= g && g >= b && d > r * 0.2 && d < r * 0.72 && tilt > 0.3 && tilt < 0.85; };
const wood = (mat: Mat) => (STUFF[mat] as { shine?: string }).shine === "wood", metal = (mat: Mat) => (STUFF[mat] as { shine?: string }).shine === "metal", repainted = (q: Bit) => !!q.was && q.was !== q.c, /** Left as it comes: its own colour, or a brown wood or a grey metal that nobody asked to be anything else. */
  natural = (mat: Mat, q: Bit) => bare(mat, q.c) || (!repainted(q) && ((wood(mat) && woody(q.c)) || (metal(mat) && Math.max(...rgb(q.c)) - Math.min(...rgb(q.c)) < 18)));

export type Coat = { kind: "paint" | "stain" | "primer"; colour: string; parts: Part[]; /** Square metres, outside only. */ area: number; tin: string; tins: number; price: number };
/** What one tin does, in m². Spray paint: data sheets say up to 2 m² for a 400 ml can, and two coats. Paint for a brush: 9 to 17 m² a litre, taken as 12, twice. Stain: 10 m² a litre, once. Prices are nominal. */
const TIN = { paint: [["400 ml spray can", 1, 9, 3], ["750 ml tin", 4.5, 24, Infinity]], stain: [["250 ml tin", 2.5, 10, 7.5], ["1 litre tin", 10, 28, Infinity]], primer: [["400 ml spray can", 2, 9, 6], ["750 ml tin", 9, 22, Infinity]] } as const;
const skinned = new WeakMap<Shape, number>(), sides = ({ positions: p, triangles: t }: Shape) => { let a = 0; for (let i = 0; i < t.length; i += 3) { const [u, v, w] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], x = [p[v] - p[u], p[v + 1] - p[u + 1], p[v + 2] - p[u + 2]], y = [p[w] - p[u], p[w + 1] - p[u + 1], p[w + 2] - p[u + 2]]; a += Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) / 2; } return a; };
/** The same shape before anything was bored or hollowed out of it: paint only goes on the outside of a tube. */
const uncut = (q: Solid): Solid => (q.k === "cut" ? { ...q, k: "join", of: [uncut(q.of[0])] } : q.k === "join" || q.k === "hull" ? { ...q, of: q.of.map(uncut) } : q);
const outside = (k: Kernel, q: Solid, s: Shape) => { let a = skinned.get(s); if (a === undefined) skinned.set(s, (a = Math.min(sides(s), sides(shapeOf(k, uncut(q)))) / 1e6)); return a; };

/** Everything that gets painted or stained, by colour. `raw` is the machine as the app has it, so its lines are the same ones. */
export function coats(s: Scene, raw: Built): Coat[] {
  const m = raw.m, { items } = m; if (items.length !== s.b.m.items.length || !items.some((i) => !i.own && !!i.mat && !/^(buy|print|cook)$/.test(i.how) && i.bits.some((q) => !natural(i.mat!, q)))) return [];
  const out = new Map<string, Coat>(), add = (kind: Coat["kind"], colour: string, p: Part, area: number) => { const key = `${kind} ${colour}`, c = out.get(key) ?? { kind, colour, parts: [], area: 0, tin: "", tins: 0, price: 0 }; out.set(key, c); c.area += area; if (!c.parts.includes(p)) c.parts.push(p); };
  for (const r of rowsOf(raw, { color: m.color, accent: m.accent })) if (r.dye === "paint") items.forEach((it, i) => { const p = s.of[i], mat = it.mat; if (!p || p.row?.how === "buy" || it.own || !mat || !r.types.includes(it.type)) return; it.bits.forEach((q, j) => {
    const shape = raw.shapes[i][j]; if (!shape || q.lamp || q.shine === "glow" || q.shine === "glass" || seeThrough(q.shine) || far(q.c, r.c) > 42 || natural(mat, q)) return; const area = outside(s.kernel, q.s, shape), stain = wood(mat) && repainted(q) && STAINS.some(([, c]) => far(c, r.c) < 60); add(stain ? "stain" : "paint", colourOf(r.c), p, area); if (!stain && (metal(mat) || mat === "mdf")) add("primer", "", p, area); }); });
  return [...out.values()].map((c) => { const [tin, covers, price] = TIN[c.kind].find((t) => c.area <= t[3])!, tins = Math.max(1, Math.ceil(c.area / covers - 0.05)); return { ...c, parts: c.parts.sort((a, b) => a.no - b.no), tin, tins, price: tins * price }; });
}
/** What's left to say about paint or stain: a design that buys it, or puts it on in a step of its own, has said it already. */
export function unsaid(m: Built["m"], l: Coat[]) { const its = (c: Coat) => (c.kind === "stain" ? /\bstain(s|ed)?\b/i : /(?<!\b(no|not|don't|never|without) )\b(paint|enamel|lacquer)(?! (tin|mist|booth|filter|brush|pot))\b/i), told = (c: Coat, words: string[]) => words.some((t) => its(c).test(t)); return { buy: l.filter((c) => !told(c, m.extras.map((x) => x.name))), do: l.filter((c) => !told(c, m.steps.map((x) => `${x.title}. ${x.text}`))) }; }
export const areaOf = (c: Coat) => `${c.area < 0.05 ? "under 0.1" : Math.round(c.area * 10) / 10} m²`;
export const tins = (c: Coat) => `${c.tins} × ${c.tin}${c.tins > 1 ? "s" : ""}`;
const coating = (c: Coat) => (c.kind === "primer" ? "Primer" : `${c.kind === "stain" ? "Wood stain" : /spray/.test(c.tin) ? "Spray paint" : "Paint"}, ${c.colour}`);

export type Stock = { what: string; colour: string; amount: number; unit: string; parts: Part[]; price: number | null; note: string };
/** What to buy for the parts made at home: filament by colour, boards, lengths and paint. What the design's own list buys by the metre already isn't said again. */
export function stock(f: { s: Scene; prints: { rolls: Roll[] }; cutting: Cutting; coats: Coat[] }): Stock[] {
  const { m } = f.s.b, by = (l: string[]) => f.s.parts.filter((p) => l.includes(String(p.no))), sum = <T>(l: T[], key: (q: T) => string, nos: (q: T) => string[]) => { const g = new Map<string, { q: T; n: number; nos: Set<string> }>(); for (const q of l) { const k = key(q), had = g.get(k) ?? { q, n: 0, nos: new Set<string>() }; g.set(k, had); had.n++; for (const x of nos(q)) had.nos.add(x.split(".")[0]); } return [...g.values()]; }, paid = (mat: Mat) => !!m.paid?.includes(mat);
  return [...f.prints.rolls.map((r): Stock => { const g = r.parts.reduce((a, p) => a + (p.row?.kg ?? 0) * p.qty * 1000, 0); return { what: `${STUFF[r.mat].name} filament`, colour: r.colour, amount: g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5, unit: "g", parts: r.parts, price: null, note: "the parts alone, so buy a little more for supports and waste" }; }),
    ...sum(f.cutting.boards.filter((q) => !paid(q.mat)), (q) => `${q.mat}|${q.t}|${q.L}|${q.W}`, (q) => q.put.map((l) => l.b.no)).map(({ q, n, nos }): Stock => ({ what: `${STUFF[q.mat].name}, ${mm(q.t)} mm, ${mm(q.L)} × ${mm(q.W)}`, colour: "", amount: n, unit: n > 1 ? "boards" : "board", parts: by([...nos]), price: null, note: "" })),
    ...sum(f.cutting.sticks.filter((q) => !paid(q.mat)), (q) => `${q.mat}|${q.section}|${q.long}`, (q) => q.cuts.map((c) => c.no)).map(({ q, n, nos }): Stock => ({ what: `${STUFF[q.mat].name}, ${q.section}, ${mm(q.long)} long`, colour: "", amount: n, unit: n > 1 ? "lengths" : "length", parts: by([...nos]), price: null, note: "" })),
    ...[...f.cutting.lumps.reduce((g, l) => { if (l.buy && !paid(m.items[l.part.items[0]].mat!)) { const had = g.get(l.buy.what) ?? { n: 0, parts: [] as Part[] }; g.set(l.buy.what, had); had.n += l.buy.n; had.parts.push(l.part); } return g; }, new Map<string, { n: number; parts: Part[] }>())].map(([what, q]): Stock => ({ what, colour: "", amount: q.n, unit: "whole", parts: q.parts, price: null, note: "to cut" })),
    ...unsaid(m, f.coats).buy.map((c): Stock => ({ what: c.kind === "primer" ? "Primer" : coating(c).replace(/, .*/, ""), colour: c.colour, amount: c.tins, unit: c.tins > 1 ? `${c.tin}s` : c.tin, parts: c.parts, price: c.price, note: `for ${areaOf(c)}, ${c.kind === "paint" ? "two thin coats" : "one coat"}` }))];
}
/** "1 Body, 3 Lid", or only the numbers when there are a lot. */
export const forWhat = (l: Part[]) => (l.length > 4 ? l.map((p) => p.no).join(", ") : l.map((p) => `${p.no} ${lower(p.name)}`).join(", "));
