// What somebody can see, press, plug in or be heard through from outside a finished thing. Straight lines are shot out of it at whatever is there, as it really came out, so a hole that's in the wrong place or too small shows up. A part that nobody has made yet isn't in the way of anything.
import { seeThrough } from "../../machine/model";
import { Rays, type Span } from "../../machine/rays";
import { add, cross, mul, unit, type Vec } from "../../sim/engine";
import { spotOf, type Spot } from "../rig";
import type { Trial } from "../types";

const FAR = 60;
export type Hole = { /** How much of it is open, mm². */ open: number; /** From the thing to the outside, and how much of that is the wall, mm. */ deep: number; wall: number };
export class Outside {
  private readonly rays: Rays; /** Whose each piece is: a thing's name, or # and a member's. */ private readonly whose: string[]; private readonly soft: boolean[]; private readonly clear: boolean[];
  constructor(private readonly t: Trial) {
    const by = new Map(t.rig.bones.map((b) => [b.link, b.node.split("/")[0]])), items = t.rig.m.items, soft = new Set(t.rig.draft.things.flatMap((x) => x.thing.pieces.filter((p) => p.soft).map((p) => p.id))); this.rays = new Rays(t.s.b); this.whose = items.map((i) => by.get(i.link) ?? ""); this.soft = items.map((i) => soft.has(i.type)); this.clear = items.map((i) => i.bits.every((b) => seeThrough(b.shine)));
  }
  at(thing: string, port: string): Spot { return spotOf(this.t.rig.draft, [thing, port]); }
  /** Pieces that could be in the way: everything hard that's really there, but not the thing itself. */
  private others(o: Vec, d: Vec, wide: number, but: string[]): number[] { const made = this.t.rig.draft.made; return this.rays.near(o, d, 0, FAR, wide, (i) => this.soft[i] || but.includes(this.whose[i]) || (this.whose[i][0] === "#" && !made[this.whose[i].slice(1)])); }
  /** Where a line that starts here first meets something, and where it comes out again, mm. */
  private meets(l: number[], o: Vec, d: Vec, from = 0.05): Span | null { let best: Span | null = null; for (const i of l) for (const [a, b] of this.rays.through(i, o, d)) if (b > from && a < FAR && (!best || a < best[0])) best = [a, b]; return best; }
  /** The hole in whatever covers this spot. Nothing if nothing covers it. `r` is how wide the spot itself is, from its middle: something over that is a hole that isn't open. */
  hole(s: Spot, r: number, but: string[]): Hole | "shut" | null {
    const wide = 9, step = 0.4, n = Math.ceil(wide / step), side = cross(s.up, s.out), start = add(s.at, mul(s.out, -1.5)), l = this.others(start, s.out, wide, but), open = new Map<string, boolean>(), near: number[] = [], far: number[] = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const [x, y] = [i * step, j * step], q = Math.hypot(x, y); if (q > wide) continue; const hit = this.meets(l, add(start, add(mul(side, x), mul(s.up, y))), s.out); if (hit && q < r) return "shut"; open.set(`${i},${j}`, !hit); if (hit) { near.push(hit[0] - 1.5); far.push(hit[1] - 1.5); } }
    if (near.length < 0.2 * open.size) return null; const mid = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1], a = mid(near), b = mid(far), seen = new Set(["0,0"]), q = [[0, 0]]; for (let k = 0; k < q.length; k++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = [q[k][0] + x, q[k][1] + y], key = p.join(); if (!seen.has(key) && open.get(key)) { seen.add(key); q.push(p); } }
    return { open: q.length * step * step, deep: b, wall: b - a };
  }
  /** The first thing in the way of something this wide and this high that's pushed straight in to this spot, or nothing. */
  inTheWay(s: Spot, w: number, h: number, but: string[] = [s.thing.id]): string | null {
    const side = cross(s.up, s.out), step = 0.5, l = this.others(s.at, s.out, Math.max(w, h) / 2, but), nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const o = add(s.at, add(mul(side, (i / nx - 0.5) * w), mul(s.up, (j / ny - 0.5) * h))); for (const k of l) if (this.rays.through(k, o, s.out).some(([a, b]) => b > 0.3 && a < FAR)) return this.name(k); } return null;
  }
  /** How far this spot is behind the outside, mm. */
  behind(s: Spot): number { const h = this.hole(s, 0, [s.thing.id]); return h && h !== "shut" ? h.deep : 0; }
  /** Which dots of a screen something hides from an eye far away in this direction: straight on, or so many degrees to the side and up. A clear lid hides nothing. A row at a time. */
  hides(s: Spot, wide: number, high: number, nx: number, ny: number, aside: number, up: number, into: Uint8Array): void {
    const side = cross(s.up, s.out), d = unit(add(s.out, add(mul(side, Math.tan((aside * Math.PI) / 180)), mul(s.up, Math.tan((up * Math.PI) / 180))))), l = this.others(s.at, d, Math.max(wide, high), [s.thing.id]).filter((i) => !this.clear[i]), k = 2; if (!l.length) return;
    for (let y = 0; y < ny; y += k) for (let x = 0; x < nx; x += k) { const o = add(s.at, add(mul(side, ((x + k / 2) / nx - 0.5) * wide), mul(s.up, (0.5 - (y + k / 2) / ny) * high))); if (this.meets(l, o, d)) for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) into[(y + j) * nx + x + i] = 1; }
  }
  private name(i: number): string { const w = this.whose[i], d = this.t.rig.draft; return (w[0] === "#" ? d.members.find((m) => m.id === w.slice(1))?.name : d.things.find((x) => x.thing.id === w)?.thing.name)?.split(/[:,(]/)[0].toLowerCase() ?? "something"; }
}
/** Stands it on its feet for a moment. Whatever nothing holds falls, or drifts off, and this gives back its name. */
export function comesLoose(t: Trial, most = 0.5): string | null {
  const d = t.rig.draft, l = d.things.filter((x) => x.thing.pieces.some((p) => !p.soft)).map((x) => ({ name: x.thing.name.split(/[:,(]/)[0].toLowerCase(), link: t.rig.bone(x.thing.id).link })), home = () => { const a = t.s.w.place(0), R = t.s.w.turn(0); return l.map(({ link }) => { const p = t.s.w.place(link), v: Vec = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]; return [0, 1, 2].map((c) => R[c] * v[0] + R[3 + c] * v[1] + R[6 + c] * v[2]) as Vec; }); }, was = home(); t.until(0.3, 0.1, () => false); const is = home(); const k = is.findIndex((p, i) => Math.hypot(p[0] - was[i][0], p[1] - was[i][1], p[2] - was[i][2]) * 1000 > most); return k < 0 ? null : l[k].name;
}
