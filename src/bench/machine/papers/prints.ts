// Files for the printer: every print turned the way it prints best, cut up if it's bigger than the bed, and set out on plates.
import { strToU8, zipSync } from "fflate";
import type { Shape } from "../../geometry";
import { esc } from "../../sheet";
import type { V2 } from "../solid";
import { STUFF, type Mat } from "../stuff";
import { BED, seated, upright } from "./bed";
import { fitted, spun, type Blank } from "./nest";
import { boundsOf, shadow } from "./outline";
import { filled, fileOf, jointsOf, lookAt, setOf, turnedOver, walled, wayUp, type Job } from "./part";
import { boxOf } from "./read";
import type { Part } from "./scene";

/** One thing to print, sitting on the bed with its lower left corner at 0, 0, 0. */
export type Print = { part: Part; file: string; name: string; shape: Shape; size: [number, number, number]; qty: number; mat: Mat; walls: number; fill: number; color: string; /** Support it needs, cm³. */ prop: number; /** Tall on a narrow foot. */ brim: boolean; lines: V2[][] };
export type Plate = { mat: Mat; color: string; /** The filament, with its colour if there are two of the same plastic. */ says: string; file: string; put: { p: Print; x: number; y: number; turn: number }[] };
export type Split = { part: Part; pieces: number; where: string; pins: number; bare: number; /** Laid some other way than the design says. */ other: boolean };
export type Prints = { list: Print[]; plates: Plate[]; splits: Split[] };

export function prints(jobs: Job[]): Prints {
  const list: Print[] = [], splits: Split[] = [];
  for (const j of jobs) {
    if (j.item.how !== "print" || !j.e) continue; const mat = j.item.mat!, set = setOf(j), color = j.item.bits[0].c, base = fileOf(j.q);
    const add = (shape: Shape, file: string, name: string) => { const w = wayUp(j, shape), s = seated(shape, upright(w.up), w.yaw), { hi } = boxOf(s), loops = shadow(j.s.kernel, s, (p) => p), outer = loops.filter((l) => boundsOf(l) && signed(l) > 0), lines = outer.length === 1 ? loops : [[[0, 0], [hi[0], 0], [hi[0], hi[1]], [0, hi[1]]] as V2[]]; list.push({ part: j.q, file, name, shape: s, size: [hi[0], hi[1], hi[2]], qty: j.q.qty, mat, ...set, color, prop: w.prop / 1000, brim: w.slim, lines }); };
    const cut = wayUp(j).big ? jointsOf(j, lookAt(j)) : null; if (!cut) { add(j.shape, base, j.q.name); continue; }
    splits.push({ part: j.q, pieces: cut.shapes.length, where: cut.where, pins: cut.pins, bare: cut.bare, other: turnedOver(j) }); cut.shapes.forEach((s, i) => add(s, `${base}-${i + 1}of${cut.shapes.length}`, `${j.q.name}, piece ${i + 1} of ${cut.shapes.length}`));
  }
  // One roll of filament to a plate. Two greys that nobody could tell apart are one roll.
  const plates: Plate[] = [], groups: Print[][] = [], rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) || 0), near = (a: string, b: string) => rgb(a).reduce((n, v, i) => n + Math.abs(v - rgb(b)[i]), 0) < 60; for (const p of list) { const g = groups.find((q) => q[0].mat === p.mat && near(q[0].color, p.color)); if (g) g.push(p); else groups.push([p]); }
  const area = (l: Print[]) => l.reduce((n, p) => n + p.size[0] * p.size[1] * p.qty, 0), alike = (m: Mat) => groups.filter((g) => g[0].mat === m), whole = (m: Mat) => area(alike(m).flat());
  for (const l of groups.sort((a, b) => whole(b[0].mat) - whole(a[0].mat) || area(b) - area(a))) {
    const by = new Map(l.map((p) => [p.file, p])), blank = (p: Print): Blank => ({ part: p.part, no: p.file, name: p.name, loops: p.lines, w: p.size[0], h: p.size[1], qty: p.qty, mat: p.mat, t: 0, grain: false, slant: 0, plain: false, pockets: [] });
    // The nest works in half-millimetre squares, so something as long as the bed allows needs a hair more room. What still won't go gets a plate to itself.
    const lay = (q: Print[]) => (q.length ? fitted(q.map(blank), BED.w, BED.w, BED.gap, BED.edge - 0.6) : []), alone = (q: Print[]) => q.flatMap((p) => Array.from({ length: p.qty }, () => [{ b: blank(p), x: (BED.w - p.size[0]) / 2, y: (BED.w - p.size[1]) / 2, turn: 0 }])), split = () => { const big = l.filter((p) => !lay([{ ...p, qty: 1 }])), rest = l.filter((p) => !big.includes(p)); return [...(lay(rest) ?? alone(rest)), ...alone(big)]; }, got = lay(l) ?? split();
    got.forEach((put) => { const n = plates.filter((q) => q.mat === l[0].mat).length + 1; plates.push({ mat: l[0].mat, color: l[0].color, says: `${STUFF[l[0].mat].name}${alike(l[0].mat).length > 1 ? `, ${shade(l[0].color)}` : ""}`, file: `print/plates/${l[0].mat}-${n}.3mf`, put: put.map((q) => ({ p: by.get(q.b.no)!, x: q.x, y: q.y, turn: q.turn })) }); });
  }
  return { list, plates, splits };
}
/** A colour as somebody buying filament would say it. */
export function shade(hex: string): string { const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) || 0) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < 0.14) return hi > 0.8 ? (d > 0.08 && b < g ? "cream" : "white") : hi > 0.55 ? "light grey" : hi > 0.25 ? "dark grey" : "black"; const h = (60 * (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360; return ([[11, "red"], [41, "orange"], [68, "yellow"], [168, "green"], [252, "blue"], [330, "purple"], [361, "red"]] as [number, string][]).find(([to]) => h < to)![1]; }
const signed = (l: V2[]) => l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);

/** A binary STL, in millimetres, the way the shape lies. */
export function stl(name: string, s: Shape): Uint8Array {
  const { positions: p, triangles: t } = s, out = new Uint8Array(84 + (t.length / 3) * 50), v = new DataView(out.buffer); out.set(strToU8(`Bench ${name}`.replace(/[^\x20-\x7e]/g, "").slice(0, 79))); v.setUint32(80, t.length / 3, true); let o = 84;
  for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1; for (const n of [x / l, y / l, z / l, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]) { v.setFloat32(o, n, true); o += 4; } o += 2; }
  return out;
}
const TURNS = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]], n4 = (v: number) => String(Math.round(v * 1e4) / 1e4);
/** A 3MF: the same shapes with their names, colour and places kept. Every copy of a part is the same object put down again. */
export function threeMF(title: string, mat: Mat, l: { p: Print; at: { x: number; y: number; turn: number }[] }[]): Uint8Array {
  const things = l.map(({ p }, i) => { const { positions: v, triangles: t } = p.shape, a: string[] = []; for (let k = 0; k < v.length; k += 3) a.push(`<vertex x="${n4(v[k])}" y="${n4(v[k + 1])}" z="${n4(v[k + 2])}"/>`); const f: string[] = []; for (let k = 0; k < t.length; k += 3) f.push(`<triangle v1="${t[k]}" v2="${t[k + 1]}" v3="${t[k + 2]}"/>`); return `<object id="${i + 2}" type="model" name="${esc(`${p.name}, ${walled(p.walls)}, ${filled(p.fill)}`)}" partnumber="${esc(p.file)}" pid="1" pindex="${i}"><mesh><vertices>${a.join("")}</vertices><triangles>${f.join("")}</triangles></mesh></object>`; });
  // A quarter turn about a corner leaves the shape off to one side, so it's slid back.
  const items = l.flatMap(({ p, at }, i) => at.map(({ x, y, turn }) => { const [a, b, c, d] = TURNS[turn % 4], [w, h] = p.size, dx = turn === 1 ? h : turn === 2 ? w : 0, dy = turn === 2 ? h : turn === 3 ? w : 0; return `<item objectid="${i + 2}" transform="${a} ${b} 0 ${c} ${d} 0 0 0 1 ${n4(x + dx)} ${n4(y + dy)} 0"/>`; })), hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : "#ECE5CF").toUpperCase();
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-GB" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(title)}</metadata><metadata name="Application">Bench</metadata><resources><basematerials id="1">${l.map(({ p }) => `<base name="${esc(STUFF[mat].name)}" displaycolor="${hex(p.color)}"/>`).join("")}</basematerials>${things.join("")}</resources><build>${items.join("")}</build></model>`;
  return zipSync({ "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`), "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`), "3D/3dmodel.model": strToU8(model) }, { level: 6 });
}
/** Each kind of thing on a plate once, with everywhere it goes. */
export const onPlate = (q: Plate) => { const by = new Map<Print, { x: number; y: number; turn: number }[]>(); for (const { p, x, y, turn } of q.put) by.set(p, [...(by.get(p) ?? []), { x, y, turn }]); return [...by].map(([p, at]) => ({ p, at })); };
/** Pictures of the plates from above, numbered, so what comes off the printer can be told apart. */
export function platePictures(list: Plate[]): string {
  const COLS = Math.min(4, list.length), W = 236, H = 262, n = (v: number) => v.toFixed(1), rows = Math.ceil(list.length / COLS), path = (l: V2[]) => `M${l.map(([x, y]) => `${n(x)} ${n(BED.w - y)}`).join("L")}Z`;
  /** Places with room to write, roomiest first: on the part, or in a hole in it if that's a good deal bigger. */
  type Spot = { at: V2; /** Where to point, if it isn't on the part. */ to?: V2 }; const known = new Map<Print, Spot[]>(), inside = (p: Print): Spot[] => { const had = known.get(p); if (had) return had; const b = boundsOf(p.lines[0]), [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], out: (Spot & { w: number })[] = [], N = 14; for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const x = b.x0 + ((b.x1 - b.x0) * i) / N, y = b.y0 + ((b.y1 - b.y0) * j) / N; let near = Infinity, on = false, to: V2 = [x, y]; for (const l of p.lines) for (let k = 0; k < l.length; k++) { const q = l[k], r = l[(k + 1) % l.length], dx = r[0] - q[0], dy = r[1] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - q[0] - dx * t, y - q[1] - dy * t); if (d < near) { near = d; to = [q[0] + dx * t, q[1] + dy * t]; } if (q[1] > y !== r[1] > y && x < q[0] + (dx * (y - q[1])) / dy) on = !on; } out.push({ at: [x, y], to: on || near < 14 ? undefined : to, w: Math.min(16, near) * (on ? 1 : 0.6) - Math.hypot(x - cx, y - cy) * 0.02 }); } const l = out.sort((p2, q) => q.w - p2.w).slice(0, 60); known.set(p, l); return l; };
  const one = (q: Plate, i: number) => { const x = (i % COLS) * W + 8, y = Math.floor(i / COLS) * H + 26, said: V2[] = []; return `<g transform="translate(${x} ${y})"><text x="0" y="-8" font-size="13" font-weight="bold">${esc(`${q.file.split("/").at(-1)!}, ${q.says}`)}</text><rect width="${BED.w}" height="${BED.w}" fill="#fff" stroke="#000"/>${q.put.map(({ p, x: a, y: b, turn }) => { const loops = spun(p.lines, p.size[0], p.size[1], turn).map((l) => l.map(([u, v]): V2 => [u + a, v + b])), put = (s: V2): V2 => { const [[[u, v]]] = spun([[s]], p.size[0], p.size[1], turn); return [u + a, v + b]; }, spots = inside(p), spot = spots.find((s) => { const [u, v] = put(s.at); return said.every((o) => Math.abs(o[0] - u) > 26 || Math.abs(o[1] - v) > 12); }) ?? spots[0], at = put(spot.at), to = spot.to && put(spot.to); said.push(at); return `<path d="${loops.map(path).join("")}" fill="#e6e1cf" stroke="#000" stroke-width="0.8" fill-rule="evenodd"/>${to ? `<path d="${path([at, to])}" fill="none" stroke="#000" stroke-width="0.6"/>` : ""}<text x="${n(at[0])}" y="${n(BED.w - at[1] + 4)}" text-anchor="middle" font-size="11" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(p.part.no + (/-(\d+)of\d+$/.exec(p.file) ? `.${/-(\d+)of\d+$/.exec(p.file)![1]}` : ""))}</text>`; }).join("")}</g>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLS * W} ${rows * H}" style="max-width:${COLS * 290}px" role="img" aria-label="Print plates" font-family="osifont,ISOCPEUR,sans-serif"><rect width="${COLS * W}" height="${rows * H}" fill="#fff"/>${list.map(one).join("")}</svg>`;
}
