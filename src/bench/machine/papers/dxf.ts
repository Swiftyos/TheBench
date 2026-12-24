// Outlines for a laser, router or water jet, full size. DXF R12, which everything opens, with closed lines and true arcs, and the same as SVG.
import type { V2 } from "../solid";
import { members, templates } from "./made";
import { lying, used, type Board } from "./nest";
import { boundsOf, fair, type Run } from "./outline";
import { esc } from "../../sheet";
import { blankOf, byOutline, flatOf, layerOf, stencilOf, type Job, type Pocket } from "./part";
import { shopName } from "./shop";

export type Ink = { /** Outline first, then its holes. */ loops: V2[][]; at?: V2; /** Cut part way through, each on a layer named for its depth. */ pockets?: Pocket[]; /** Lines that aren't cut: stitching, folds and marks, each on a layer of its own. */ lines?: { layer: string; pts: V2[]; shut?: boolean }[] };
/** Colours for those layers, in a DXF and in an SVG. Sloping edges have a layer for each angle, all of one colour. */
const INKS: Record<string, [number, string]> = { SEAM: [4, "#00a0c0"], "FOLD-UP": [3, "#00a000"], "FOLD-DOWN": [6, "#c000c0"], MARKS: [30, "#ff8000"] }, SLOPE: [number, string] = [2, "#b08000"], inkOf = (k: string) => INKS[k] ?? SLOPE, linesOf = (ink: Ink[]) => { const l = ink.flatMap((q) => q.lines ?? []), has = new Set(l.map((q) => q.layer)); return [...Object.keys(INKS).filter((k) => has.has(k)), ...[...has].filter((k) => !INKS[k]).sort()].map((k) => ({ k, l: l.filter((q) => q.layer === k) })); };
export type Words = { at: V2; h: number; s: string; turn?: number };
const n4 = (v: number) => Math.round(v * 1e4) / 1e4 + 0, LAYERS: [string, number][] = [["OUTLINE", 7], ["HOLES", 1], ["NOTES", 8], ["STOCK", 5]];
/** Where an arc starts, and its middle. */
const halves = (q: Run): V2[] => { const { c, r, sweep } = q.arc!, a = Math.atan2(q.a[1] - c[1], q.a[0] - c[0]) + sweep / 2; return [q.a, [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]]; };
/** Nothing on the NOTES or STOCK layers is meant to be cut. */
export function dxf(ink: Ink[], words: Words[] = [], stock?: [number, number]): string {
  const layers = [...LAYERS, ...[...new Set(ink.flatMap((q) => (q.pockets ?? []).map(layerOf)))].sort().map((l): [string, number] => [l, l.startsWith("BACK") ? 6 : 3]), ...linesOf(ink).map(({ k }): [string, number] => [k, inkOf(k)[0]])], out: (string | number)[] = [0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 4, 9, "$MEASUREMENT", 70, 1, 0, "ENDSEC", 0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, layers.length]; for (const [name, colour] of layers) out.push(0, "LAYER", 2, name, 70, 0, 62, colour, 6, "CONTINUOUS"); out.push(0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  const chain = (pts: { p: V2; bulge: number }[], layer: string, shut = 1) => { out.push(0, "POLYLINE", 8, layer, 66, 1, 70, shut, 10, 0, 20, 0, 30, 0); for (const { p, bulge } of pts) { out.push(0, "VERTEX", 8, layer, 10, n4(p[0]), 20, n4(p[1])); if (bulge) out.push(42, Math.round(bulge * 1e7) / 1e7); } out.push(0, "SEQEND", 8, layer); };
  if (stock) chain([[0, 0], [stock[0], 0], stock, [0, stock[1]]].map((p) => ({ p: p as V2, bulge: 0 })), "STOCK");
  for (const { loops, at = [0, 0], pockets = [] } of ink) [...loops.map((l, i) => ({ l, layer: i ? "HOLES" : "OUTLINE" })), ...pockets.map((q) => ({ l: q.loop, layer: layerOf(q) }))].forEach(({ l, layer }) => { const runs = fair(l), put = (p: V2): V2 => [p[0] + at[0], p[1] + at[1]]; if (!runs.length) return; if (runs.length === 1 && runs[0].arc) { const { c, r } = runs[0].arc, q = put(c); out.push(0, "CIRCLE", 8, layer, 10, n4(q[0]), 20, n4(q[1]), 40, n4(r)); return; }
    // An arc of more than half a turn goes in as two, since some readers get those wrong.
    chain(runs.flatMap((q) => { if (!q.arc) return [{ p: put(q.a), bulge: 0 }]; const { c, r, sweep } = q.arc; if (Math.abs(sweep) < 3) return [{ p: put(q.a), bulge: Math.tan(sweep / 4) }]; const a = Math.atan2(q.a[1] - c[1], q.a[0] - c[0]) + sweep / 2, m = put([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); return [{ p: put(q.a), bulge: Math.tan(sweep / 8) }, { p: m, bulge: Math.tan(sweep / 8) }]; }), layer); });
  // Curved stitching keeps its curves too.
  for (const { k, l } of linesOf(ink)) for (const { pts, shut } of l) chain(shut ? fair(pts).flatMap((q) => (!q.arc ? [{ p: q.a, bulge: 0 }] : Math.abs(q.arc.sweep) < 3 ? [{ p: q.a, bulge: Math.tan(q.arc.sweep / 4) }] : halves(q).map((p) => ({ p, bulge: Math.tan(q.arc!.sweep / 8) })))) : pts.map((p) => ({ p, bulge: 0 })), k, shut ? 1 : 0);
  for (const w of words) out.push(0, "TEXT", 8, "NOTES", 10, n4(w.at[0]), 20, n4(w.at[1]), 40, n4(w.h), 1, w.s.replace(/⌀/g, "%%c").replace(/°/g, "%%d").replace(/×/g, "x").replace(/[^\x20-\x7e]/g, ""), ...(w.turn ? [50, w.turn] : []));
  out.push(0, "ENDSEC", 0, "EOF"); return out.join("\n") + "\n";
}
/** The same at full size as SVG: one unit is one millimetre, y up like the DXF. */
export function svg(ink: Ink[], words: Words[], w: number, h: number, stock = false): string {
  const n = (v: number) => String(Math.round(v * 1000) / 1000 + 0), Y = (y: number) => h - y, path = (l: V2[], at: V2) => { const runs = fair(l); if (runs.length === 1 && runs[0].arc) { const { c, r } = runs[0].arc, x = c[0] + at[0], y = Y(c[1] + at[1]); return `M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 0 ${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 0 ${n(x - r)} ${n(y)}Z`; } return runs.map((q, i) => { const b = `${n(q.b[0] + at[0])} ${n(Y(q.b[1] + at[1]))}`; return (i ? "" : `M${n(q.a[0] + at[0])} ${n(Y(q.a[1] + at[1]))}`) + (q.arc ? `A${n(q.arc.r)} ${n(q.arc.r)} 0 ${Math.abs(q.arc.sweep) > Math.PI ? 1 : 0} ${q.arc.sweep > 0 ? 0 : 1} ${b}` : `L${b}`); }).join("") + "Z"; };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}mm" height="${n(h)}mm" viewBox="0 0 ${n(w)} ${n(h)}">\n${stock ? `<rect id="stock" width="${n(w)}" height="${n(h)}" fill="none" stroke="#0000ff" stroke-width="0.2"/>\n` : ""}<g id="outline" fill="none" stroke="#000" stroke-width="0.1">\n${ink.map((q) => `<path d="${path(q.loops[0], q.at ?? [0, 0])}"/>`).join("\n")}\n</g>\n<g id="holes" fill="none" stroke="#ff0000" stroke-width="0.1">\n${ink.flatMap((q) => q.loops.slice(1).map((l) => `<path d="${path(l, q.at ?? [0, 0])}"/>`)).join("\n")}\n</g>\n${[...new Set(ink.flatMap((q) => (q.pockets ?? []).map(layerOf)))].sort().map((l) => `<g id="${l.toLowerCase()}" fill="none" stroke="#00a000" stroke-width="0.1">\n${ink.flatMap((q) => (q.pockets ?? []).filter((c) => layerOf(c) === l).map((c) => `<path d="${path(c.loop, q.at ?? [0, 0])}"/>`)).join("\n")}\n</g>\n`).join("")}${linesOf(ink).map(({ k, l }) => `<g id="${k.toLowerCase()}" fill="none" stroke="${inkOf(k)[1]}" stroke-width="0.1">\n${l.map((q) => `<path d="${q.shut ? path(q.pts, [0, 0]) : q.pts.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(Y(y))}`).join("")}"/>`).join("\n")}\n</g>\n`).join("")}<g id="notes" fill="#808080" font-family="sans-serif">\n${words.map((q) => `<text x="${n(q.at[0])}" y="${n(Y(q.at[1]))}" font-size="${n(q.h * 1.4)}"${q.turn ? ` transform="rotate(${-q.turn} ${n(q.at[0])} ${n(Y(q.at[1]))})"` : ""}>${esc(q.s)}</text>`).join("\n")}\n</g>\n</svg>\n`;
}
/** Lays things out left to right in rows, 10 mm apart, with a name under each. */
function flowed(list: { name: string; loops: V2[][]; w: number; h: number }[]): { ink: Ink[]; words: Words[]; w: number; h: number } {
  const area = list.reduce((a, q) => a + (q.w + 10) * (q.h + 14), 0), most = Math.max(...list.map((q) => q.w), Math.sqrt(area) * 1.2); let x = 0, y = 0, tall = 0, W = 0; const ink: Ink[] = [], words: Words[] = []; for (const q of list) { if (x && x + q.w > most) { x = 0; y += tall + 14; tall = 0; } ink.push({ loops: q.loops, at: [x, y + 6] }); words.push({ at: [x, y], h: 3.5, s: q.name }); x += Math.max(q.w, q.name.length * 3) + 10; tall = Math.max(tall, q.h); W = Math.max(W, x - 10); } return { ink, words, w: W, h: y + tall + 6 };
}
const atZero = (loops: V2[][]) => { const b = boundsOf(loops[0]); return { loops: loops.map((l) => l.map(([x, y]): V2 => [x - b.x0, y - b.y0])), w: b.x1 - b.x0, h: b.y1 - b.y0 }; };
/** The cutting file each part's sheet promises, by the same name. */
export function partCuts(j: Job, file: string): Record<string, string> {
  const { how } = j.item, f = byOutline(j.item) ? flatOf(j) ?? blankOf(j) : null; if (f && !("strips" in f && f.strips)) { const ink: Ink[] = [{ loops: f.loops, pockets: "pockets" in f ? (f.pockets as Pocket[]) : [] }]; return { [`cut/${file}.dxf`]: dxf(ink), [`cut/${file}.svg`]: svg(ink, [], f.w, f.h) }; }
  const s = stencilOf(j); if (s) return { [`cut/${file}-template.svg`]: svg([{ loops: s.loops }], [], s.w, s.h), [`cut/${file}-template.dxf`]: dxf([{ loops: s.loops }]) };
  const t = templates(j); if (t.length) { const l = flowed(t.map((q) => ({ name: `${q.name} at ${Math.round(q.at * 10) / 10}`, loops: [q.line], w: q.w, h: q.h }))); return { [`cut/${file}-templates.dxf`]: dxf(l.ink, l.words) }; }
  if (how === "weld" || j.item.mat === "stainless") { const p = members(j).flatMap((m, i) => (m.flat ? [{ name: `${j.q.no}.${i + 1}, ${Math.round(m.flat.t * 10) / 10} mm thick`, ...atZero(m.flat.loops) }] : [])); if (p.length) { const l = flowed(p); return { [`cut/${file}-plates.dxf`]: dxf(l.ink, l.words) }; } }
  return {};
}
export const boardFile = (b: Board, i: number) => `cut/${shopName(b, true).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${String(b.t).replace(".", "p")}mm-board-${i}`;
/** One board with everything on it. */
export function boardCuts(b: Board, i: number): Record<string, string> {
  const all = lying(b), ink = all.map(({ loops, pockets }): Ink => ({ loops, pockets })), words = all.map(({ q }): Words => { const w = q.turn % 2 ? q.b.h : q.b.w, h = q.turn % 2 ? q.b.w : q.b.h, s = q.b.no, tall = Math.max(2, Math.min(20, w / (s.length + 2), h / 2)); return { at: [q.x + w / 2 - s.length * tall * 0.4, q.y + h / 2 - tall / 2], h: tall, s }; }), name = boardFile(b, i); return { [`${name}.dxf`]: dxf(ink, words, [b.L, b.W]), [`${name}.svg`]: svg(ink, words, b.L, b.W, true) };
}
export { used };
