// Leads, drawn the way they run. The shelf draws each one straight, as it comes out of its bag. Once everything has its place, its plugs go where they plug in, and its wires go round whatever is hard, fold up in the room that's left for them, and come out again at the other end. It's for looking at: a lead lies however whoever folds it leaves it.
import { along, box, join, put, rod, type Solid } from "../../machine/solid";
import { eulerOf } from "../../machine/limbs";
import { add, cross, dot, flip, len, mul, sub, times, turned, unit, type Vec } from "../../sim/engine";
import type { Thing } from "../types";
import { facing, O, Y, Z } from "./bits";

export type Box = { lo: Vec; hi: Vec };
/** Where a lead plugs in, and which way is out of that socket. */ export type End = { at: Vec; out: Vec };
/** A way gets looked for in steps this long, mm, and first tries to stay the first of these from anything hard, then the second. */ const STEP = 3, AWAY = [2, 0.6];
/** Folded up, its rows lie this far apart, and turn round this far from the sides of their room, mm. */ const ROW = 2.6, SIDE = 1.5;
/** A plug sticks out of its socket about this far before its wires can bend, mm. A joint between two leads needs this much straight on both sides. */ const PLUG = 10, JOINT = 16;

const inside = (p: Vec, b: Box, by: number) => p.every((v, k) => v > b.lo[k] - by && v < b.hi[k] + by), far = (l: Vec[]) => l.slice(1).reduce((a, p, i) => a + len(sub(p, l[i])), 0);
const straight = (a: Vec, b: Vec, hard: Box[], by: number) => { const n = Math.ceil(len(sub(b, a))) || 1; for (let i = 0; i <= n; i++) { const p = add(a, mul(sub(b, a), i / n)); if (hard.some((h) => inside(p, h, by))) return false; } return true; };
/** The shortest way through a room from one place to another, round everything hard. Straight across, if there's none. */
export function through(a: Vec, b: Vec, room: Box, hard: Box[]): Vec[] {
  const n = [0, 1, 2].map((k) => Math.max(1, Math.round((room.hi[k] - room.lo[k]) / STEP))), all = n[0] * n[1] * n[2], cell = (c: number) => [c % n[0], Math.floor(c / n[0]) % n[1], Math.floor(c / n[0] / n[1])], at = (c: number): Vec => cell(c).map((i, k) => room.lo[k] + ((i + 0.5) * (room.hi[k] - room.lo[k])) / n[k]) as Vec, side = [1, n[0], n[0] * n[1]];
  for (const by of AWAY) {
    const open = Array.from({ length: all }, (_, c) => !hard.some((h) => inside(at(c), h, by))), near = (p: Vec) => { let best = -1, d = Infinity; for (let c = 0; c < all; c++) if (open[c]) { const q = len(sub(at(c), p)); if (q < d) { d = q; best = c; } } return best; }, [s, t] = [near(a), near(b)]; if (s < 0) continue;
    const from = new Int32Array(all).fill(-1), next = [s]; from[s] = s; for (let i = 0; i < next.length && from[t] < 0; i++) cell(next[i]).forEach((v, k) => { for (const d of [-1, 1]) { const c = next[i] + d * side[k]; if (v + d >= 0 && v + d < n[k] && open[c] && from[c] < 0) { from[c] = next[i]; next.push(c); } } });
    if (from[t] < 0) continue; const way = [b]; for (let c = t; ; c = from[c]) { way.unshift(at(c)); if (c === s) break; } way.unshift(a);
    // Corners that don't have to be there come out again.
    const out = [a]; for (let i = 0; i < way.length - 1; ) { let j = way.length - 1; while (j > i + 1 && !straight(way[i], way[j], hard, by * 0.9)) j--; out.push(way[j]); i = j; } return out;
  } return [a, b];
}
/** The biggest flat piece of a room that has nothing hard in it: a post may stand in the middle. The room is as thick as its wires need, with some to spare. So what lies right over it or under it isn't in the way. */
function clearest(room: Box, hard: Box[]): Box {
  const size = sub(room.hi, room.lo), t = size.indexOf(Math.min(...size)), [u, v] = [0, 1, 2].filter((k) => k !== t), by = AWAY[0], bad = hard.filter((h) => [0, 1, 2].every((k) => h.lo[k] - (k === t ? 0 : by) < room.hi[k] - 1e-6 && h.hi[k] + (k === t ? 0 : by) > room.lo[k] + 1e-6)), edges = (k: number) => [room.lo[k], room.hi[k], ...bad.flatMap((h) => [h.lo[k] - by, h.hi[k] + by])].filter((x) => x >= room.lo[k] && x <= room.hi[k]).sort((a, b) => a - b); let best = room, most = 0;
  for (const a of edges(u)) for (const b of edges(u)) for (const c of edges(v)) for (const d of edges(v)) { const area = Math.min(b - a, d - c) < 4 * SIDE ? 0 : (b - a) * (d - c); if (area <= most) continue; const r: Box = { lo: [...room.lo], hi: [...room.hi] }; [r.lo[u], r.hi[u], r.lo[v], r.hi[v]] = [a, b, c, d]; if (bad.some((h) => [u, v].every((k) => h.lo[k] - by < r.hi[k] - 1e-6 && h.hi[k] + by > r.lo[k] + 1e-6))) continue; most = area; best = r; }
  return best;
}
/** To and fro in flat rows, starting and ending at whichever corners are nearest. */
function folds(room: Box, long: number, from: Vec, to: Vec): Vec[] {
  const size = sub(room.hi, room.lo), [u, v, t] = [0, 1, 2].sort((a, b) => size[b] - size[a]), wide = size[u] - 2 * SIDE, rows = Math.max(1, Math.min(Math.floor((size[v] - 2 * SIDE) / ROW) + 1, Math.round(long / (wide + ROW))));
  return [0, 1, 2, 3].map((q) => Array.from({ length: 2 * rows }, (_, i): Vec => { const p: Vec = [0, 0, 0], row = i >> 1; p[t] = (room.lo[t] + room.hi[t]) / 2; p[v] = q & 1 ? room.hi[v] - SIDE - row * ROW : room.lo[v] + SIDE + row * ROW; p[u] = (i + row + (q >> 1)) & 1 ? room.hi[u] - SIDE : room.lo[u] + SIDE; return p; })).map((l) => ({ l, d: len(sub(l[0], from)) + len(sub(l.at(-1)!, to)) })).reduce((a, b) => (b.d < a.d ? b : a)).l;
}
/** The way each of some leads runs that are joined end to end, from the first one's socket to the last one's. `long` is how long each is. They join up where they're folded. */
export function laid(a: End, b: End, long: number[], spare: Box, room: Box, hard: Box[]): Vec[][] {
  const pocket = clearest(spare, hard), all = long.reduce((x, y) => x + y, 0), [p, q] = [a, b].map((x) => add(x.at, mul(x.out, PLUG))), go = (rest: number) => { const f = folds(pocket, rest, p, q); return { there: through(p, f[0], room, hard), f, back: through(f.at(-1)!, q, room, hard) }; }, first = go(all), { there, f, back } = go(Math.max(0, all - far(first.there) - far(first.back) - 2 * PLUG));
  const way = [a.at, ...there, ...f.slice(1), ...back.slice(1), b.at].filter((v, i, l) => !i || len(sub(v, l[i - 1])) > 0.01), whole = far(way), out: Vec[][] = []; let rest = way, gone = 0;
  // Cut where one ends and the next starts, in the nearest stretch that's straight for long enough.
  for (const l of long.slice(0, -1)) { gone += l; const want = (gone / all) * whole - (whole - far(rest)); let run = 0, best = { d: Infinity, i: 0, at: rest[0] }; for (let i = 0; i < rest.length - 1; i++) { const n = len(sub(rest[i + 1], rest[i])), to = n > 2 * JOINT ? Math.min(n - JOINT, Math.max(JOINT, want - run)) : n / 2, d = Math.abs(run + to - want) + (n > 2 * JOINT ? 0 : 1e3); if (d < best.d) best = { d, i, at: add(rest[i], mul(sub(rest[i + 1], rest[i]), to / n)) }; run += n; } out.push([...rest.slice(0, best.i + 1), best.at]); rest = [best.at, ...rest.slice(best.i + 1)]; }
  return [...out, rest];
}
const middle = (s: Solid): Vec => ("of" in s && s.of.length ? add(s.at ?? O, middle(s.of[0])) : (s.at ?? O));
/** The same lead, bent. The way goes from its first plug to its last, and it stands where that starts. */
export function strung(t: Thing, way: Vec[]): Thing {
  const plugs = t.ports.filter((p) => p.kind === "plug"), a = plugs[0], b = plugs.at(-1)!, l = way.map((p) => sub(p, way[0])), n = l.length - 1, line = unit(sub(b.at, a.at)), long = len(sub(b.at, a.at));
  const [head, tail] = ([[a, 0, 1], [b, n, n - 1]] as const).map(([p, i, k]) => { const out = unit(sub(l[i], l[k])), z = Math.abs(out[2]) > 0.9 ? Y : Z, up = unit(sub(z, mul(out, dot(z, out)))), turn = times(facing(out, up), flip(facing(p.out, p.up))); return { p, at: l[i], out, up, turn, go: (v: Vec) => add(l[i], turned(turn, sub(v, p.at))) }; });
  // Side by side at the plugs, and on edge in between, so that they fold up flat: spread over whichever way it moves the least.
  const moved = [0, 1, 2].map((k) => l.slice(1).reduce((s, p, i) => s + Math.abs(p[k] - l[i][k]), 0)), flat = moved.indexOf(Math.min(...moved)), spread = unit([0, 1, 2].map((k) => (k === flat ? 1 : 0.3)) as Vec), across = unit(cross(a.up, a.out));
  const wire = (s: Solid & { k: "rod" }): Solid => { const at = s.at ?? O, by = dot(sub(at, a.at), across), ends = [head.go(add(at, mul(line, -s.len / 2))), tail.go(add(at, mul(line, s.len / 2)))], p = [ends[0], ...l.slice(1, -1).map((v) => add(v, mul(spread, by))), ends[1]]; return join(...p.slice(1).flatMap((q, i) => { const d = sub(q, p[i]), m = len(d); return m > 0.01 ? [put(rod(s.r, m + s.r, "z", O, 6), mul(add(q, p[i]), 0.5), along(d))] : []; })); };
  const bits = t.pieces[0].bits.map((x) => { const s = x.s; if (s.k === "rod" && s.len > long / 2) return { ...x, s: wire(s) }; const e = len(sub(middle(s), a.at)) < len(sub(middle(s), b.at)) ? head : tail; return { ...x, s: put(s, sub(e.at, turned(e.turn, e.p.at)), eulerOf(e.turn)) }; });
  return { ...t, ports: t.ports.map((p) => { const e = p === a ? head : p === b ? tail : undefined; return e ? { ...p, at: e.at, out: e.out, up: e.up } : p; }), pieces: [{ ...t.pieces[0], bits }, ...t.pieces.slice(1)] };
}
/** A plug for the end of a lead, for drawing one: this long, wide and high, from its mouth. */
export const housing = (at: number, long: number, wide: number, high: number): Solid => box(long, wide, high, [at + long / 2, 0, 0]);
