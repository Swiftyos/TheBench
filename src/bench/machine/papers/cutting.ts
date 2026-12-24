// Sheets that show how to cut the stock: every board with its parts laid out, and every bar with its lengths.
import type { V2 } from "../solid";
import { isCloth } from "./cloth";
import { boardFile } from "./dxf";
import { cutName, lying, used, type Board, type Cutting, type Stick } from "./nest";
import { areaOf, named } from "./outline";
import { clip, mm, open, Page, scaleName, SCALES, SPACE, THIN, wide, WIDE, type Drawing, type Head, type Point, type Setup } from "./page";
import { grainName, grainy } from "./part";
import { lower } from "./scene";
import { isOffcut, shopName } from "./shop";

/** The most lengths on one sheet. */
const ROWS = 15, sheaves = new WeakMap<Cutting, Stick[][]>();
/** Which lengths go on which sheet. Every piece has to have its length on the sheet that cuts it, so a sheet with a lot of short ones takes fewer. What's made by hand from cloth, yarn or clay needs no cutting plan of its own: its sheet and the guide say what it starts as. */
function sheafOf(c: Cutting): Stick[][] {
  const had = sheaves.get(c); if (had) return had; const out: Stick[][] = [], all = c.sticks, fits = (l: Stick[]) => fill(new Page(), c, l, !out.length); if (!all.length && (c.lumps.some((l) => l.way !== "hand") || c.big.length)) out.push([]);
  for (let i = 0; i < all.length; ) { let n = Math.min(ROWS, all.length - i); while (n > 1 && !fits(all.slice(i, i + n))) n--; /* The list of everything to buy may want the first sheet to itself. */ if (n === 1 && !out.length && all.length > 1 && !fits(all.slice(0, 1))) n = 0; out.push(all.slice(i, i + n)); i += n; } sheaves.set(c, out); return out;
}
export const barPages = (c: Cutting) => sheafOf(c).length;
export const barTitle = (c: Cutting) => (!c.sticks.length ? "What the rest is cut from" : c.sticks.every((s) => grainy(s.mat)) ? "Cutting plan, lengths of wood" : c.sticks.some((s) => isCloth(s.mat)) ? "Cutting plan, lengths" : "Cutting plan, bars and tube");
/** The point furthest from any edge, for a label. */
function middle(loops: V2[][]): { at: V2; room: number } {
  const l = loops[0], xs = l.map((p) => p[0]), ys = l.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; let best: V2 = [x0 + w / 2, y0 + h / 2], room = -1;
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) { const p: V2 = [x0 + (w * ((i * 7 + 6) % 13 + 0.5)) / 13, y0 + (h * ((j * 7 + 6) % 13 + 0.5)) / 13]; let near = Infinity, inside = false; for (const q of loops) for (let a = 0, b = q.length - 1; a < q.length; b = a++) { const [ax, ay] = q[a], [bx, by] = q[b]; if (ay > p[1] !== by > p[1] && p[0] < ((bx - ax) * (p[1] - ay)) / (by - ay) + ax) inside = !inside; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1))); near = Math.min(near, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)); } if (inside && near > room + 1e-6) { room = near; best = p; } }
  return { at: best, room };
}
const name = (b: Board) => `${shopName(b, true)}, ${mm(b.t)} mm`;
/** "2 boards of 2440 × 1220, and an offcut of 600 × 300 or more". */
const sizesOf = (l: Board[]) => { const by = new Map<string, { b: Board; n: number }>(); for (const b of l) { const k = `${b.L}|${b.W}|${isOffcut(b)}`, had = by.get(k); if (had) had.n++; else by.set(k, { b, n: 1 }); } return [...by.values()].map(({ b, n }) => `${isOffcut(b) ? (n > 1 ? `${n} offcuts` : "an offcut") : n > 1 ? `${n} boards` : "one board"} of ${mm(b.L)} × ${mm(b.W)}${isOffcut(b) ? " or more" : ""}`).join(", and "); };

/** One sheet of boards: each with its number, its own scale and its place on the paper. */
export type Spread = { list: { b: Board; no: number; k: number; at: Point; w: number; h: number }[]; table: { head: string[]; rows: unknown[][]; row: number; at: Point }; notes: { list: string[]; w: number; at: Point }; title: string };
const captions = (b: Board, no: number, k: number): [string, string] => [`Board ${no}: ${name(b)}`, `${isOffcut(b) ? "Offcut, " : ""}${mm(b.L)} × ${mm(b.W)}, ${scaleName(k)}, ${Math.round(used(b) * 100)}% used`];
/** In line with a board that's already there, if it's nearly so. */
function aligned(p: Page, q: { w: number; h: number }, c: Point, i: 0 | 1, list: Spread["list"]): Point { const by = list.find((l) => Math.abs(l.at[i] - c[i]) > 0.1 && Math.abs(l.at[i] - c[i]) < 12); if (!by) return c; const want: Point = i ? [c[0], by.at[1]] : [by.at[0], c[1]], d = p.clear(q.w, q.h, want, SPACE, 2.5); return d && Math.abs(d[i] - want[i]) < 0.1 && Math.hypot(d[0] - want[0], d[1] - want[1]) < 6 ? d : c; }
function laidOut(boards: { b: Board; no: number }[], shrink: number, tiny = false): Spread | null {
  const kinds = [...new Set(boards.map(({ b }) => name(b)))], cut = new Map<string, { no: string; name: string; size: string; from: string; n: number }>(); for (const { b } of boards) for (const { b: q } of b.put) { const key = `${q.no}|${name(b)}`, had = cut.get(key); if (had) had.n++; else cut.set(key, { no: q.no, name: q.name, size: `${mm(q.w)} × ${mm(q.h)}`, from: `${mm(b.t)} mm`, n: 1 }); }
  const mixed = kinds.length > 1, rows = [...cut.values()].sort((a, b) => a.no.localeCompare(b.no, "en", { numeric: true })).map((q) => [q.no, clip(q.name, 2.5, 52), q.size, ...(mixed ? [q.from] : []), q.n]), head = ["No.", "Part", "Size", ...(mixed ? ["Thick"] : []), "Cut"], tools = [...new Map(boards.map(({ b }) => [b.tool, b])).values()];
  const notes = [...kinds.map((n) => { const l = boards.filter(({ b }) => name(b) === n); return `${n}: ${sizesOf(l.map(({ b }) => b))}.`; }), `${boards.every(({ b }) => b.of) ? "Shops sell sheets that size." : "Those are common shop sizes, so check what yours sells."}${boards.some(({ b }) => isOffcut(b)) ? " An offcut is what's left of somebody else's sheet: ask for one before you buy a whole one." : ""} Sizes of parts are finished sizes.`, ...tools.map((b) => `${mm(b.gap)} mm is left between parts for ${b.tool}${b.kerf ? `, which takes ${mm(b.kerf)}` : ""}.`), ...(boards.some(({ b }) => b.strips) ? ["Every cut in wood goes right across: rip the strips first, their widths are at the left, then cut them to length."] : []), ...[...new Set(boards.filter(({ b }) => grainy(b.mat)).map(({ b }) => grainName(b.mat)))].map((g) => `The ${g} ${g === "ridges" ? "run" : "runs"} along the board, and so do the parts that need it.`), `Full size for a machine: ${boardFile(boards[0].b, boards[0].no)}.dxf${boards.length > 1 ? " and so on, by board number" : ""}. The STOCK and NOTES layers aren't for cutting.`];
  const sizes = boards.map(({ b, no }) => { const wish = SCALES.findIndex((k) => k <= 1 && b.L * k <= 204 && b.W * k <= 128), k = SCALES[Math.max(0, Math.min(SCALES.length - 1, wish + shrink))], cap = captions(b, no, k), least = Math.min(...b.put.map((q) => Math.max(q.b.w, q.b.h))); return { b, no, k, w: Math.max(b.L * k + 8, ...cap.map((c) => wide(c, 2.5) + 8)), h: b.W * k + 10, ok: b.L * k > 34 && least * k > (tiny ? 0.8 : 4) }; }); if (sizes.some((q) => !q.ok)) return null;
  for (const row of [5, 4.4, 4]) { const p = new Page(), { w, h } = Page.size(head, rows, row), at = p.clear(w, h, [410 - w, 24]); if (!at) continue; p.take({ x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + h }); const list: Spread["list"] = []; for (const q of [...sizes].sort((x, y) => y.w * y.h - x.w * x.h || x.no - y.no)) { const c0 = p.clear(q.w, q.h, [20, 12], SPACE, 2.5); if (!c0) break; const c = aligned(p, q, aligned(p, q, c0, 0, list), 1, list); list.push({ b: q.b, no: q.no, k: q.k, at: c, w: q.w, h: q.h }); p.take({ x0: c[0], y0: c[1], x1: c[0] + q.w, y1: c[1] + q.h }); } if (list.length < sizes.length) continue;
    for (const nw of [168, 130, 96, 72]) { const n = p.clear(nw, Page.tall(nw, notes), [236, 200]); if (n) return { list, table: { head, rows, row, at }, notes: { list: notes, w: nw, at: n }, title: kinds.length === 1 ? `Cutting plan, ${lower(kinds[0])}` : "Cutting plan, sheet" }; } }
  return null;
}
/** How the boards share out over the sheets: as few sheets as keep every part readable, with one material kept together. */
export function boardPages(c: Cutting): Spread[] {
  const out: Spread[] = [], groups: { b: Board; no: number }[][] = []; c.boards.forEach((b, i) => { const l = groups.at(-1); if (l && name(l[0].b) === name(b)) l.push({ b, no: i + 1 }); else groups.push([{ b, no: i + 1 }]); }); const lay = (l: { b: Board; no: number }[]) => (l.length > 9 ? null : laidOut(l, 0));
  let now: { b: Board; no: number }[] = [], got: Spread | null = null; for (const g of groups) { const both = now.length ? lay([...now, ...g]) : null; if (both) { now = [...now, ...g]; got = both; continue; } if (got) out.push(got); let rest = g; got = null; while (rest.length) { let n = rest.length, l = lay(rest); while (!l && n > 1) l = lay(rest.slice(0, --n)); const one = rest.slice(0, 1); /* A counter for a board game is a speck on the board it's cut from. Then the plan is drawn bigger, or the speck stays a speck with its number beside it. */ l ??= laidOut(one, 1) ?? laidOut(one, 2) ?? laidOut(one, 3) ?? laidOut(one, -1) ?? laidOut(one, 0, true) ?? laidOut(one, 1, true) ?? laidOut(one, 2, true); if (!l) throw new Error(`No room on the sheet for ${name(rest[0].b)}.`); if (n === rest.length) { now = rest; got = l; break; } out.push(l); rest = rest.slice(n); now = []; } } if (got) out.push(got); return out;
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

/** A table in one piece, or in columns side by side if it's too tall for the room that's left. */
function put(p: Page, head: string[], rows: unknown[][], from: Point, most = 4): boolean {
  if (!rows.length) return true; for (let n = 1; n <= most; n++) { const per = Math.ceil(rows.length / n), bits = Array.from({ length: n }, (_, i) => rows.slice(i * per, (i + 1) * per)).filter((l) => l.length); if (n > 1 && per < 3) return false;
    for (const row of [5, 4.4, 4]) { const all = bits.map((l) => Page.size(head, l, row)), w = all.reduce((t, q) => t + q.w + 3, -3), h = all[0].h, at = p.clear(w, h, from); if (!at) continue; let x = at[0]; bits.forEach((l, i) => { p.table(x, at[1], head, l, { row }); x += all[i].w + 3; }); p.take({ x0: at[0], y0: at[1], x1: at[0] + w, y1: at[1] + h }); return true; } } return false;
}
/** Draws these lengths with each cut marked, and on the first sheet everything to buy and whatever starts as a block. False if there isn't room to say how long each piece is. */
function fill(p: Page, c: Cutting, mine: Stick[], first: boolean): boolean {
  const FULL = 196, bare = new Set<string>(), step = Math.min(17, 246 / Math.max(1, mine.length)), what = (s: Stick) => `${shopName(s)}, ${s.section}`; let ok = true;
  mine.forEach((s, i) => { const k = FULL / s.long, y = 17 + i * step, x = 27, top = y + 4, t = 5, rest = `${mm(s.left)} left`; p.text(x, y + 2.6, `${what(s)}, ${mm(s.long)} long`, 2.5); p.rect(x, top, FULL, t, THIN); let at = 0, edge = x, held: { a: number; b: number; no: string; n: number } | null = null;
    // Pieces too short to hold their number get it underneath, once for a row of the same.
    const drop = () => { if (!held) return; const name = held.n > 1 ? `${held.n} × ${held.no}` : held.no, w = wide(name, 2.5), tx = Math.max(edge, (held.a + held.b) / 2 - w / 2); p.text(tx, top + t + 3.4, name, 2.5); edge = tx + w + 2; held = null; };
    for (const q of s.cuts) { const w = q.long * k, a = x + at * k, both = `${q.no}: ${mm(q.long)}`; if (w <= wide(both, 2.5) + 1) bare.add(`${q.no}|${mm(q.long)}`); p.rect(a, top, w, t, WIDE); at += q.long + s.kerf; if (w > wide(q.no, 2.5) + 0.6) { drop(); p.text(a + w / 2, top + 3.75, w > wide(both, 2.5) + 1 ? both : q.no, 2.5, { at: "middle" }); } else if (held && held.no === q.no) { held.b = a + w; held.n++; } else { drop(); held = { a, b: a + w, no: q.no, n: 1 }; } }
    drop(); if (s.left * k > wide(rest, 2.5) + 3) p.text(x + FULL - 1.5, top + 3.75, rest, 2.5, { at: "end" }); });
  if (mine.length) p.take({ x0: 22, y0: 14, x1: 27 + FULL, y1: 17 + mine.length * step });
  if (first) { const buy = new Map<string, [string, string, number]>(); for (const s of c.sticks) { const key = `${what(s)}|${s.long}`, had = buy.get(key); if (had) had[2]++; else buy.set(key, [what(s), `${s.long}`, 1]); } ok = put(p, [c.sticks.every((s) => grainy(s.mat)) ? "Lengths to buy" : "Bars to buy", "Length", "Qty"], [...buy.values()], [240, 24]) && put(p, ["Item", "Part", "Starts as"], c.lumps.map((l) => [l.part.no, clip(l.part.name, 2.5, 50), l.from]), [240, 90]); }
  const notes = [...(mine.length ? [`Lengths are finished lengths. ${mm(mine[0].kerf)} mm is allowed for each cut.${mine.some((s) => s.long !== mine[0].long) ? " Each bar is drawn to its own scale." : ""}`, ...(mine.every((s) => s.sold) ? ["The shopping list says who sells them this long."] : ["Stock lengths are common ones, so check what your shop sells."]), ...(mine.some((s) => s.cuts.some((q) => /\.\d/.test(q.no))) ? ["A number such as 1.4 is piece 4 of item 1. Its sheet shows the ends."] : [])] : []), ...(first && c.lumps.some((l) => /block/.test(l.from)) ? ["Block sizes are the least it can start from. Leave a few millimetres to clean up."] : []), ...(first ? c.big.map((b) => `${b}: bigger than any stock in the list. Join it from two or order it to size.`) : [])];
  if (notes.length && !p.jot(notes, [236, 200])) ok = false;
  const cuts = new Map<string, [string, string, string, number]>(); for (const s of mine) for (const q of s.cuts) { const key = `${q.no}|${mm(q.long)}`, had = cuts.get(key); if (had) had[3]++; else cuts.set(key, [q.no, cutName(q), mm(q.long), 1]); } const every = [...cuts].sort(([, a], [, b]) => a[0].localeCompare(b[0], "en", { numeric: true }));
  // Where the whole table won't fit, it lists the ones with no room for their length on the bar.
  return [[every, 90], [every, 44], [every.filter(([key]) => bare.has(key)), 44]].some(([l, w], i) => put(p, ["No.", "Part", "Length", "Cut"], (l as typeof every).map(([, [no, name, ...r]]) => [no, clip(name, 2.5, w as number), ...r]), [240, 130], i > 1 ? 4 : 1)) && ok;
}
/** The lengths to cut, and whatever starts as a block or a strip of cloth. */
export function barSheet(c: Cutting, page: number, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">): Drawing {
  const l = sheafOf(c), title = barTitle(c), { s: p, done } = open(set, { ...h, id: `bars-${page + 1}`, title: l.length > 1 ? `${title}, ${page + 1} of ${l.length}` : title, type: "Cutting plan", scale: null, tolerances: "See each part", made: "-", about: "How each length comes out of what you buy." }); fill(p, c, l[page], !page); return done();
}
