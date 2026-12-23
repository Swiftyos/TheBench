// Anything at all: a list of pieces in, a design somebody could build out. `pieces.ts` makes sense of the list, `lay.ts` puts each piece where it goes, `joins.ts` works out how it's held, and this draws it and says how to make it.
import type { Vec } from "../sim/engine";
import { bit, part } from "../machine/shelf";
import { cut, join, put, strut, swell, type Solid } from "../machine/solid";
import { STUFF } from "../machine/stuff";
import type { Item, Machine } from "../machine/model";
import { formOf, isIn, lookalike, lumpOf, matOf, type Bitty } from "./forms";
import { clash, lay, swept, type Bite, type Copy, type Laid } from "./lay";
import { joins, type Join } from "./joins";
import { AWAY, FILL, HOLLOW, ROUND, UP, axisOf, type Of, type Piece, type Shape, type Whole } from "./pieces";
import { howTo } from "./howto";
import { make, type Look } from "./thing";

const mid = (c: Copy): Vec => [(c.lo[0] + c.hi[0]) / 2, (c.lo[1] + c.hi[1]) / 2, (c.lo[2] + c.hi[2]) / 2], sizeOf = (c: Copy): Vec => [c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]], Up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), spun = (v: Vec, c: Copy, back = false): Vec => { const t = ((back ? -c.turn : c.turn) * Math.PI) / 180, p = ((c.tip ?? 0) * Math.PI) / 180, tip = ([x, y, z]: Vec, a: number): Vec => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)], turn = ([x, y, z]: Vec): Vec => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), z]; return back ? tip(turn(v), -p) : turn(tip(v, p)); };
/** How easily something is cut. The easier one of two gives way. */
const hard = (p: Piece) => (p.shape === "bought" ? 9 : p.of in FILL ? 0 : /steel|glass|stone|brass|copper|aluminium|mirror/.test(p.of) ? 6 : /clay|concrete/.test(p.of) ? 5 : /wood|bamboo/.test(p.of) ? 3 : /cloth|foam|felt|paper|card/.test(p.of) ? 1 : 2), key = (i: number, j: number) => (i < j ? `${i}|${j}` : `${j}|${i}`), shapeOf = (l: Laid, n: number) => l.copies[n].as ?? l.pieces[l.copies[n].p].shape;

/** What's left of a piece once everything has been cut out of it: how much of it, and in how many lumps. */
function left(l: Laid, n: number, bites: Bite[]): { share: number; lumps: number } {
  const c = l.copies[n], p = l.pieces[c.p], z = sizeOf(c), at = mid(c), shape = shapeOf(l, n), N = z.map((v) => Math.max(3, Math.min(17, Math.round(v / Math.max(2, Math.max(...z) / 16))))), step = z.map((v, a) => v / N[a]), mine = bites.filter((b) => b.from === n).map((b) => { const d = l.copies[b.by], q = l.pieces[d.p]; return { d, m: mid(d), z: sizeOf(d).map((v) => v + 2 * b.gap) as Vec, shape: shapeOf(l, b.by), of: q.of, solid: !!b.solid || AWAY.has(q.shape) }; }), cells = new Int8Array(N[0] * N[1] * N[2]); let all = 0, kept = 0;
  for (let i = 0; i < N[0]; i++) for (let j = 0; j < N[1]; j++) for (let k = 0; k < N[2]; k++) { const q: Vec = [(i + 0.5) * step[0] - z[0] / 2, (j + 0.5) * step[1] - z[1] / 2, (k + 0.5) * step[2] - z[2] / 2]; if (!isIn(shape, p.of, z, q)) continue; all++; const g = spun(q, c), world: Vec = [g[0] + at[0], g[1] + at[1], g[2] + at[2]]; if (mine.some((b) => isIn(b.shape, b.of, b.z, spun([world[0] - b.m[0], world[1] - b.m[1], world[2] - b.m[2]], b.d, true), b.solid))) continue; kept++; cells[(i * N[1] + j) * N[2] + k] = 1; }
  let lumps = 0; const stack: number[] = []; for (let s = 0; s < cells.length; s++) { if (cells[s] !== 1) continue; let big = 0; stack.push(s); cells[s] = 2; while (stack.length) { const x = stack.pop()!; big++; const k = x % N[2], j = Math.floor(x / N[2]) % N[1], i = Math.floor(x / (N[1] * N[2])); for (const [a, b, d] of [[i + 1, j, k], [i - 1, j, k], [i, j + 1, k], [i, j - 1, k], [i, j, k + 1], [i, j, k - 1]]) { if (a < 0 || b < 0 || d < 0 || a >= N[0] || b >= N[1] || d >= N[2]) continue; const y = (a * N[1] + b) * N[2] + d; if (cells[y] === 1) { cells[y] = 2; stack.push(y); } } } if (big > 1 || kept < 9) lumps++; }
  return { share: all ? kept / all : 1, lumps };
}
/** The size somebody would ask a shop or a saw for. */
export function said_(shape: Shape, z: Vec, flat = false): string { const r = (v: number) => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)); if (!flat && (ROUND.has(shape) || UP.has(shape) || shape === "ball")) { const a = axisOf(shape, z), d = [0, 1, 2].filter((k) => k !== a); return shape === "ball" ? `⌀${r(z[2])} mm` : shape === "cord" ? `${r(z[a])} mm long, ⌀${r(Math.min(...z))}` : `⌀${r((z[d[0]] + z[d[1]]) / 2)} × ${r(z[a])} mm`; } const [t, w, l] = [...z].sort((x, y) => x - y); return `${r(l)} × ${r(w)} × ${r(t)} mm`; }
/** Wherever two pieces still share space, one of them is cut to clear the other. Nothing is ever cut in two or cut away. */
function clear(l: Laid): { bites: Bite[]; open: Set<number>; gone: Set<number>; said: string[] } {
  const c = l.copies, bites = [...l.bites], done = new Set(bites.map((b) => key(b.from, b.by))), open = new Set<number>(), gone = new Set<number>(), said: string[] = [], vol = (x: Copy) => sizeOf(x).reduce((a, v) => a * v, 1), bought = (n: number) => l.pieces[c[n].p].shape === "bought" && !(l.pieces[c[n].p].of in FILL);
  const within = (n: number, big: number) => { const s = swept(c[n]), b = c[big]; return [0, 1, 2].every((a) => (s.lo[a] + s.hi[a]) / 2 > b.lo[a] && (s.lo[a] + s.hi[a]) / 2 < b.hi[a]) && vol(c[n]) < 0.6 * vol(b); };
  c.forEach((x, n) => { for (const h of x.host) if (x.by === "in" && bought(h)) open.add(h); });
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
    const a = c[i], b = c[j], pa = l.pieces[a.p], pb = l.pieces[b.p]; if (AWAY.has(pa.shape) || AWAY.has(pb.shape) || done.has(key(i, j)) || !clash(a, b, 0.15)) continue; if (b.by === "in" && b.host.includes(i) && !a.turn && !b.tip && (pa.shape === "tray" || pa.shape === "box" || bought(i))) continue; if (a.p === b.p && a.turn !== b.turn) continue;
    // One bought thing in another: the outer one is a case, and gets a hole where the inner one comes through.
    if (bought(i) && bought(j)) { const [s, g] = vol(a) < vol(b) ? [i, j] : [j, i]; if (within(s, g)) open.add(g); bites.push({ from: g, by: s, gap: 0.3, solid: true }); continue; }
    const s = [0, 1, 2].map((k) => Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k])), v = s[0] * s[1] * s[2], [small, big] = vol(a) < vol(b) ? [i, j] : [j, i], hollow = HOLLOW.has(l.pieces[c[big].p].shape) || ["frame", "ring"].includes(l.pieces[c[big].p].shape); if (bought(big) && within(small, big)) { open.add(big); bites.push({ from: big, by: small, gap: 0.3, solid: true }); continue; }
    const from = v > 0.7 * vol(c[small]) && !hollow ? big : hard(pa) === hard(pb) ? (pa.shape === "bought" ? j : Math.max(i, j)) : hard(pa) > hard(pb) ? j : i; bites.push({ from, by: from === i ? j : i, gap: 0.1 });
  }
  // Would that leave a piece in bits, or nothing of it? Cut the other one instead, or leave the lesser one out.
  const sound = (n: number, list: Bite[]) => { if (open.has(n) || !list.some((b) => b.from === n)) return true; const was = left(l, n, []), q = left(l, n, list); return q.share > 0.06 * was.share && q.lumps <= Math.max(1, was.lumps); };
  let list = bites; for (let n = 0; n < c.length; n++) {
    if (gone.has(n) || bought(n) || AWAY.has(l.pieces[c[n].p].shape)) continue; for (let g = 0; g < 6 && !sound(n, list); g++) {
      const mine = list.filter((b) => b.from === n && !AWAY.has(l.pieces[c[b.by].p].shape)); let fixed = false; for (const b of [...mine].sort((x, y) => Number(!!x.solid) - Number(!!y.solid))) { if (bought(b.by)) continue; const to: Bite = { from: b.by, by: n, gap: b.gap, solid: b.solid }, next = [...list.filter((x) => x !== b), to]; if (left(l, n, next).share > left(l, n, list).share && sound(b.by, next)) { list = next; fixed = true; break; } }
      if (!fixed) { const rests = (x: number) => c.some((o, m) => !gone.has(m) && o.host.includes(x)), b = mine.find((x) => !rests(x.by)) ?? (rests(n) ? undefined : { by: n }); if (!b) break; gone.add(b.by); said.push(`${l.pieces[c[b.by].p].name}: left one out, because there was no room for it`); list = list.filter((x) => x.by !== b.by && x.from !== b.by); }
    }
  }
  return { bites: list, open, gone, said };
}

export type Made = { m: Machine; l: Laid; bites: Bite[]; joins: (Join | undefined)[]; /** Which copy each part came from. */ from: Map<string, number> };
/** Draws a list of pieces as something to build. */
export function design(w: Whole, look: Look, o: { name?: string; id?: string } = {}): Made {
  const l = lay(w), { bites, open, gone, said } = clear(l), k = make(o.id ?? "one-off", o.name ?? Up(w.pieces[0].name), look), held = joins(l, bites, gone), forms = l.copies.map((c): Bitty[] => { const p = l.pieces[c.p]; return AWAY.has(p.shape) ? [] : formOf(c.as ?? p.shape, p.of, sizeOf(c), c.way, c.by); }), from = new Map<string, number>(), first = new Map<number, number>(); l.fixed.push(...said.filter((t, i) => said.indexOf(t) === i));
  const kinds = new Map<string, string[]>(), glassy = (p: Piece) => p.of === "glass" || p.of === "clear plastic";
  l.copies.forEach((c, n) => {
    const p = l.pieces[c.p]; if (AWAY.has(p.shape) || gone.has(n)) return; first.set(n, k.m.items.length); const at = mid(c), turn: Vec = [0, c.tip ?? 0, c.turn], away = bites.filter((b) => b.from === n && !gone.has(b.by)).map((b): Solid => { const d = l.copies[b.by], q = l.pieces[d.p], m = mid(d), whole = b.solid || AWAY.has(q.shape) || q.shape === "bought" ? lumpOf(d.as ?? q.shape, sizeOf(d)) : join(...forms[b.by].map((x) => x.s)), grown = b.gap ? swell(whole, b.gap) : whole, off: Vec = [m[0] - at[0], m[1] - at[1], m[2] - at[2]], there = put(grown, off, d.turn || d.tip ? [0, d.tip ?? 0, d.turn] : undefined); return !c.turn && !c.tip ? there : put(put(there, [0, 0, 0], [0, 0, -c.turn]), [0, 0, 0], [0, -(c.tip ?? 0), 0]); }), fix = held[n]?.fix, note = (it: Item) => { from.set(it.key, n); };
    if (p.shape === "bought" && !(p.of in FILL)) { const b = lookalike(p.name, sizeOf(c), open.has(n)), bits = away.length && (open.has(n) || c.by === "around") ? b.bits.map((x, i) => (i ? x : { ...x, s: cut(x.s, ...away) })) : b.bits; note(k.buy(k.root, { ...part(p.id, Up(p.name), b.kg ?? 0.05, b.price, bits), size: `${sizeOf(c).map((v) => Math.round(v)).join(" × ")} mm`, fix }, at, turn)); return; }
    for (const f of forms[n]) {
      const s = away.length ? cut(f.s, ...away) : f.s, id = `${p.id}${f.id ? `-${f.id}` : ""}`, same = JSON.stringify(s), list = kinds.get(id) ?? []; if (!kinds.has(id)) kinds.set(id, list); let v = list.indexOf(same); if (v < 0) { v = list.length; list.push(same); } const type = v ? `${id}-${v + 1}` : id, name = Up(f.name ? `${p.name}, ${f.name}` : p.name) + (v ? ` ${v + 1}` : "");
      if (p.of in FILL && p.of !== "electronics") { const m = FILL[p.of as Of]!, z = sizeOf(c), kg = z[0] * z[1] * z[2] * 1e-9 * m.rho * (c.as === "disc" ? 0.785 : 1); note(k.buy(k.root, { ...part(type, p.name.toLowerCase().includes(p.of) ? Up(p.name) : `${Up(p.name)} (${m.name.toLowerCase()})`, kg, kg * m.cost, [bit(s, m.color)]), fix }, at, turn)); continue; }
      // Nobody blows glass at the kitchen table.
      if (glassy(p) && p.of !== "clear plastic" && (HOLLOW.has(p.shape) || p.shape === "ball") && p.shape !== "box" && p.shape !== "tray") { const z = sizeOf(c); note(k.buy(k.root, { ...part(type, p.name.toLowerCase().includes("glass") ? Up(p.name) : `${Up(p.name)}, glass`, (z[0] * z[1] * z[2] * 3e-7), Math.max(4, Math.min(60, 4 + (z[0] * z[1] * z[2]) / 2e5)), [bit(s, "#cfe3e4", "glass")]), size: said_(p.shape, z), fix }, at, turn)); continue; }
      const mat = matOf(p.of), stuff = STUFF[mat], it = k.made(k.root, type, name, s, mat, { at, turn, color: p.color ?? (stuff.how === "print" ? (c.p % 3 === 1 ? look.accent : look.color) : undefined), size: said_(c.as === "leaf" ? "sheet" : p.shape, f.z ?? sizeOf(c), !!f.z), fix }); if (glassy(p)) it.bits[0].shine = "glass"; note(it);
    }
    // Hung things need something to hang on.
    if (c.by === "hung" && c.host.length) { const h = l.copies[c.host[0]], a: Vec = [at[0], at[1], c.hi[2]], b: Vec = [at[0], at[1], Math.min(h.lo[2], h.hi[2])]; if (b[2] - a[2] > 3) note(k.buy(k.root, { ...part("cord-hang", "Strong thread", 0.0005, 0.1, [bit(strut(a, b, 0.6), "#e9e2d2", "cloth")]), size: `${Math.round(b[2] - a[2])} mm`, fix: "tied at both ends" })); }
  });
  for (const [n, j] of held.entries()) for (const b of j?.drawn ?? []) if (!gone.has(n)) k.buy(k.root, b.bought, b.at, b.turn).through = b.through.flatMap((x) => { const s = first.get(x); if (s === undefined) return []; let e = s; while (k.m.items[e] && from.get(k.m.items[e].key) === x) e++; return Array.from({ length: e - s }, (_, i) => s + i); });
  howTo(k, l, bites, held, gone, w); return { m: k.done(), l, bites, joins: held, from };
}
