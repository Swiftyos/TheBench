// Sheets that show how to cut the stock: every board with its parts laid out, and every bar with its lengths.
import type { V2 } from "../solid";
import { STUFF } from "../stuff";
import { boardFile } from "./dxf";
import { lying, used, type Board, type Cutting, type Stick } from "./nest";
import { areaOf, named } from "./outline";
import { clip, mm, open, Page, scaleName, SCALES, SPACE, THIN, wide, WIDE, type Drawing, type Head, type Point, type Setup } from "./page";
import { grainName, grainy } from "./part";
import { lower } from "./scene";

const ROWS = 15;
/** What's made by hand from cloth, yarn or clay needs no cutting plan of its own: its sheet and the guide say what it starts as. */
export const barPages = (c: Cutting) => Math.max(Math.ceil(c.sticks.length / ROWS), c.lumps.some((l) => l.way !== "hand") || c.big.length ? 1 : 0);
/** The point furthest from any edge, for a label. */
function middle(loops: V2[][]): { at: V2; room: number } {
  const l = loops[0], xs = l.map((p) => p[0]), ys = l.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; let best: V2 = [x0 + w / 2, y0 + h / 2], room = -1;
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) { const p: V2 = [x0 + (w * ((i * 7 + 6) % 13 + 0.5)) / 13, y0 + (h * ((j * 7 + 6) % 13 + 0.5)) / 13]; let near = Infinity, inside = false; for (const q of loops) for (let a = 0, b = q.length - 1; a < q.length; b = a++) { const [ax, ay] = q[a], [bx, by] = q[b]; if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) inside = !inside; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1))); near = Math.min(near, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)); } if (inside && near > room + 1e-6) { room = near; best = p; } }
  return { at: best, room };
}
const name = (b: Board) => `${STUFF[b.mat].name}, ${mm(b.t)} mm`;

/** One sheet of boards: each with its number, its own scale and its place on the paper. */
export type Spread = { list: { b: Board; no: number; k: number; at: Point; w: number; h: number }[]; table: { head: string[]; rows: unknown[][]; row: number; at: Point }; notes: { list: string[]; w: number; at: Point }; title: string };
const captions = (b: Board, no: number, k: number): [string, string] => [`Board ${no}: ${name(b)}`, `${b.L} × ${b.W}, ${scaleName(k)}, ${Math.round(used(b) * 100)}% used`];
/** In line with a board that's already there, if it's nearly so. */
function aligned(p: Page, q: { w: number; h: number }, c: Point, i: 0 | 1, list: Spread["list"]): Point { const by = list.find((l) => Math.abs(l.at[i] - c[i]) > 0.1 && Math.abs(l.at[i] - c[i]) < 12); if (!by) return c; const want: Point = i ? [c[0], by.at[1]] : [by.at[0], c[1]], d = p.clear(q.w, q.h, want, SPACE, 2.5); return d && Math.abs(d[i] - want[i]) < 0.1 && Math.hypot(d[0] - want[0], d[1] - want[1]) < 6 ? d : c; }
function laidOut(boards: { b: Board; no: number }[], shrink: number): Spread | null {
  const kinds = [...new Set(boards.map(({ b }) => name(b)))], cut = new Map<string, { no: string; name: string; size: string; from: string; n: number }>(); for (const { b } of boards) for (const { b: q } of b.put) { const key = `${q.no}|${name(b)}`, had = cut.get(key); if (had) had.n++; else cut.set(key, { no: q.no, name: q.name, size: `${mm(q.w)} × ${mm(q.h)}`, from: `${mm(b.t)} mm`, n: 1 }); }
  const mixed = kinds.length > 1, rows = [...cut.values()].sort((a, b) => a.no.localeCompare(b.no, "en", { numeric: true })).map((q) => [q.no, clip(q.name, 2.5, 52), q.size, ...(mixed ? [q.from] : []), q.n]), head = ["No.", "Part", "Size", ...(mixed ? ["Thick"] : []), "Cut"], tools = [...new Map(boards.map(({ b }) => [b.tool, b])).values()];
  const notes = [...kinds.map((n) => { const l = boards.filter(({ b }) => name(b) === n); return `${n}: ${l.length === 1 ? "one board" : `${l.length} boards`} of ${l[0].b.L} × ${l[0].b.W}.`; }), "Those are common shop sizes, so check what yours sells. Sizes of parts are finished sizes.", ...tools.map((b) => `${mm(b.gap)} mm is left between parts for ${b.tool}${b.kerf ? `, which takes ${mm(b.kerf)}` : ""}.`), ...(boards.some(({ b }) => b.strips) ? ["Every cut in wood goes right across: rip the strips first, their widths are at the left, then cut them to length."] : []), ...[...new Set(boards.filter(({ b }) => grainy(b.mat)).map(({ b }) => grainName(b.mat)))].map((g) => `The ${g} ${g === "ridges" ? "run" : "runs"} along the board, and so do the parts that need it.`), `Full size for a machine: ${boardFile(boards[0].b, boards[0].no)}.dxf${boards.length > 1 ? " and so on, by board number" : ""}. The STOCK and NOTES layers aren't for cutting.`];
  const sizes = boards.map(({ b, no }) => { const wish = SCALES.findIndex((k) => k <= 1 && b.L * k <= 204 && b.W * k <= 128), k = SCALES[Math.min(SCALES.length - 1, wish + shrink)], cap = captions(b, no, k), least = Math.min(...b.put.map((q) => Math.max(q.b.w, q.b.h))); return { b, no, k, w: Math.max(b.L * k + 8, ...cap.map((c) => wide(c, 2.5) + 8)), h: b.W * k + 10, ok: b.L * k > 34 && least * k > 4 }; }); if (sizes.some((q) => !q.ok)) return null;
  for (const row of [5, 4.4, 3.9]) { const p = new Page(), { w, h } = Page.size(head, rows, row), at = p.clear(w, h, [410 - w, 24]); if (!at) continue; p.take({ x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + h }); const list: Spread["list"] = []; for (const q of [...sizes].sort((x, y) => y.w * y.h - x.w * x.h || x.no - y.no)) { const c0 = p.clear(q.w, q.h, [20, 12], SPACE, 2.5); if (!c0) break; const c = aligned(p, q, aligned(p, q, c0, 0, list), 1, list); list.push({ b: q.b, no: q.no, k: q.k, at: c, w: q.w, h: q.h }); p.take({ x0: c[0], y0: c[1], x1: c[0] + q.w, y1: c[1] + q.h }); } if (list.length < sizes.length) continue;
    for (const nw of [168, 130, 96, 72]) { const n = p.clear(nw, Page.tall(nw, notes), [236, 200]); if (n) return { list, table: { head, rows, row, at }, notes: { list: notes, w: nw, at: n }, title: kinds.length === 1 ? `Cutting plan, ${lower(kinds[0])}` : "Cutting plan, sheet" }; } }
  return null;
}
/** How the boards share out over the sheets: as few sheets as keep every part readable, with one material kept together. */
export function boardPages(c: Cutting): Spread[] {
  const out: Spread[] = [], groups: { b: Board; no: number }[][] = []; c.boards.forEach((b, i) => { const l = groups.at(-1); if (l && name(l[0].b) === name(b)) l.push({ b, no: i + 1 }); else groups.push([{ b, no: i + 1 }]); }); const lay = (l: { b: Board; no: number }[]) => (l.length > 9 ? null : laidOut(l, 0));
  let now: { b: Board; no: number }[] = [], got: Spread | null = null; for (const g of groups) { const both = now.length ? lay([...now, ...g]) : null; if (both) { now = [...now, ...g]; got = both; continue; } if (got) out.push(got); let rest = g; got = null; while (rest.length) { let n = rest.length, l = lay(rest); while (!l && n > 1) l = lay(rest.slice(0, --n)); l ??= laidOut(rest.slice(0, 1), 1) ?? laidOut(rest.slice(0, 1), 2) ?? laidOut(rest.slice(0, 1), 3); if (!l) throw new Error(`No room on the sheet for ${name(rest[0].b)}.`); if (n === rest.length) { now = rest; got = l; break; } out.push(l); rest = rest.slice(n); now = []; } } if (got) out.push(got); return out;
}
export function boardSheet(q: Spread, page: number, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">): Drawing {
  const ks = new Set(q.list.map((x) => x.k)), { s: p, done } = open(set, { ...h, id: `boards-${page + 1}`, title: q.title, type: "Cutting plan", scale: ks.size === 1 ? q.list[0].k : null, material: new Set(q.list.map((x) => name(x.b))).size === 1 ? name(q.list[0].b) : "See each board", tolerances: "See each part", made: "-", about: "How the parts lie on the boards you buy, with room for the cut." }), t = q.table, size = Page.size(t.head, t.rows, t.row);
  p.table(t.at[0], t.at[1], t.head, t.rows, { row: t.row }); p.take({ x0: t.at[0], y0: t.at[1], x1: t.at[0] + size.w, y1: t.at[1] + size.h }); p.notes(q.notes.at[0], q.notes.at[1] + 3.5, q.notes.w, q.notes.list);
  for (const { b, no, k, at } of q.list) {
    const x = at[0] + 6, y = at[1] + 8, P = (c: V2): Point => [x + c[0] * k, y + (b.W - c[1]) * k], full = b.L * k, cap = captions(b, no, k); p.rect(x, y, full, b.W * k, THIN); cap.forEach((c, i) => p.text(x, y - 5 + i * 3.6, c, 2.5));
    if (grainy(b.mat) && full > wide(cap[0], 2.5) + 34) { const r = x + full, m = y - 2.3, g = b.mat === "cardboard" ? "RIDGES" : "GRAIN", e = wide(g, 2.5); p.text(r - 9, y - 1.4, g, 2.5, { at: "end" }).line(r - 7.5, m, r - 1, m).arrow(r, m, 1, 0, 2.5).line(r - 10.5 - e, m, r - 17 - e, m).arrow(r - 18 - e, m, -1, 0, 2.5); }
    // All the outlines first, so a number put beside a small piece keeps clear of the next one.
    const all = lying(b); for (const { loops, pockets } of all) for (const [r, line] of [...loops.map((r) => [r, WIDE] as const), ...pockets.map((q) => [q.loop, THIN] as const)]) { const c = named(r); if (c.k === "circle") p.ring(...P(c.c), c.r * k, c.r * k > 0.6 ? line : THIN); else p.round(r.map(P), line, k); }
    for (const { q: l, loops } of all) {
      const w = (l.turn % 2 ? l.b.h : l.b.w) * k, d = (l.turn % 2 ? l.b.w : l.b.h) * k, top = y + (b.W - l.y) * k - d, box = Math.abs(areaOf(l.b.loops[0])) > l.b.w * l.b.h * 0.9, m = middle(loops), n = l.b.no, dims = `${mm(l.b.w)} × ${mm(l.b.h)}`, wn = wide(n, 3.5), wd = wide(dims, 2.5), free = (u: number, v: number, a: number, e: number) => { const q = { x0: u - a / 2 - 0.4, x1: u + a / 2 + 0.4, y0: v - e / 2 - 0.3, y1: v + e / 2 + 0.3 }; return p.crossed(q, 1) === 0; };
      const spots: Point[] = [[x + (l.x + (l.turn % 2 ? l.b.h : l.b.w) / 2) * k, top + d / 2], P(m.at)]; let said = false; for (const c of spots) { if (box && free(c[0], c[1], wd, 7.6)) { p.text(c[0], c[1] - 0.3, n, 3.5, { at: "middle" }).text(c[0], c[1] + 3.6, dims, 2.5, { at: "middle" }); said = true; } else if (box && free(c[0], c[1], wn + wd + 2.5, 3.5)) { p.text(c[0] - (wn + wd + 2.5) / 2, c[1] + 1.5, n, 3.5).text(c[0] - (wn + wd + 2.5) / 2 + wn + 2.5, c[1] + 1.5, dims, 2.5); said = true; } if (said) break; }
      if (!said) for (const c of spots) { if (free(c[0], c[1], wn, 3.5)) { p.text(c[0], c[1] + 1.75, n, 3.5, { at: "middle" }); said = true; } else if (free(c[0], c[1], wide(n, 2.5), 2.5)) { p.text(c[0], c[1] + 1.25, n, 2.5, { at: "middle" }); said = true; } else if (free(c[0], c[1], 2.5, wide(n, 2.5))) { p.text(c[0] + 1.25, c[1], n, 2.5, { at: "middle", turn: true }); said = true; } if (said) break; } if (!said) p.tag(...spots[1], 0.4, n); }
    for (const s of b.strips ?? []) { const w = mm(s.h), c = P([0, s.y + s.h / 2]); if (s.h * k > wide(w, 2.5) + 0.6) p.text(x - 1.6, c[1], w, 2.5, { at: "middle", turn: true }); }
  }
  return done();
}

/** Bars drawn to one scale, each cut marked, and whatever starts as a block or a strip of cloth. */
export function barSheet(c: Cutting, page: number, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">): Drawing {
  const mine = c.sticks.slice(page * ROWS, (page + 1) * ROWS), bare = new Set<string>(), pages = barPages(c), long = Math.max(0, ...mine.map((s) => s.long)), k = 196 / Math.max(1, long), title = c.sticks.length ? "Cutting plan, bars and tube" : "What the rest is cut from";
  const { s: p, done } = open(set, { ...h, id: `bars-${page + 1}`, title: pages > 1 ? `${title}, ${page + 1} of ${pages}` : title, type: "Cutting plan", scale: null, tolerances: "See each part", made: "-", about: "How each length comes out of the bars and tubes you buy." }), step = Math.min(17, 246 / Math.max(1, mine.length)), what = (s: Stick) => `${STUFF[s.mat].name}, ${s.section}`;
  mine.forEach((s, i) => { const y = 17 + i * step, x = 27, top = y + 4, t = 5, rest = `${mm(s.left)} left`; p.text(x, y + 2.6, `${what(s)}, ${mm(s.long)} long`, 2.5); p.rect(x, top, s.long * k, t, THIN); let at = 0, edge = x, held: { a: number; b: number; no: string; n: number } | null = null;
    // Pieces too short to hold their number get it underneath, once for a row of the same.
    const drop = () => { if (!held) return; const name = held.n > 1 ? `${held.n} × ${held.no}` : held.no, w = wide(name, 2.5), tx = Math.max(edge, (held.a + held.b) / 2 - w / 2); p.text(tx, top + t + 3.4, name, 2.5); edge = tx + w + 2; held = null; };
    for (const q of s.cuts) { const w = q.long * k, a = x + at * k, both = `${q.no}: ${mm(q.long)}`; if (w <= wide(both, 2.5) + 1) bare.add(`${q.no}|${mm(q.long)}`); p.rect(a, top, w, t, WIDE); at += q.long + s.kerf; if (w > wide(q.no, 2.5) + 0.6) { drop(); p.text(a + w / 2, top + 3.75, w > wide(both, 2.5) + 1 ? both : q.no, 2.5, { at: "middle" }); } else if (held && held.no === q.no) { held.b = a + w; held.n++; } else { drop(); held = { a, b: a + w, no: q.no, n: 1 }; } }
    drop(); if (s.left * k > wide(rest, 2.5) + 3) p.text(x + s.long * k - 1.5, top + 3.75, rest, 2.5, { at: "end" }); });
  if (mine.length) p.take({ x0: 22, y0: 14, x1: 27 + long * k, y1: 17 + mine.length * step });
  if (!page) { const buy = new Map<string, [string, string, number]>(); for (const s of c.sticks) { const key = `${what(s)}|${s.long}`, had = buy.get(key); if (had) had[2]++; else buy.set(key, [what(s), `${s.long}`, 1]); } if (buy.size) p.list(["Bars to buy", "Length", "Qty"], [...buy.values()], [240, 24]); if (c.lumps.length) p.list(["Item", "Part", "Starts as"], c.lumps.map((l) => [l.part.no, clip(l.part.name, 2.5, 50), l.from]), [240, 90]); }
  const cuts = new Map<string, [string, string, string, number]>(); for (const s of mine) for (const q of s.cuts) { const key = `${q.no}|${mm(q.long)}`, had = cuts.get(key); if (had) had[3]++; else cuts.set(key, [q.no, clip(q.name, 2.5, 44), mm(q.long), 1]); } const every = [...cuts].sort(([, a], [, b]) => a[0].localeCompare(b[0], "en", { numeric: true }));
  // Where the whole table won't fit, it lists the ones with no room for their length on the bar.
  for (const l of [every, every.filter(([key]) => bare.has(key))]) if (!l.length || p.list(["No.", "Part", "Length", "Cut"], l.map(([, r]) => r), [240, 130])) break;
  p.jot([...(mine.length ? [`Lengths are finished lengths. ${mm(mine[0].kerf)} mm is allowed for each cut.`, "Stock lengths are common ones, so check what your shop sells.", ...(mine.some((s) => s.cuts.some((q) => /\.\d/.test(q.no))) ? ["A number such as 1.4 is piece 4 of item 1. Its sheet shows the ends."] : [])] : []), ...(c.lumps.some((l) => /block/.test(l.from)) ? ["Block sizes are the least it can start from. Leave a few millimetres to clean up."] : []), ...(!page ? c.big.map((b) => `${b}: bigger than any stock in the list. Join it from two or order it to size.`) : [])], [236, 200]); return done();
}
export { scaleName };
