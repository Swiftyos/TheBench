// How boards, leads, batteries and switches are drawn. Every socket, screen, button and screw hole sits where its port says, so a case cut to the ports fits the drawing.
import { cone, cut, hull, join, plate, rect, rod, tube, type Axis, type Solid, type V2 } from "../../machine/solid";
import type { Bit } from "../../machine/model";
import { add, mul, type Vec } from "../../sim/engine";
import type { Spec } from "./facts";
import { across, BLUE, BRASS, COPPER, DARK, drill, dull, glass, GOLD, GREEN, holed, metal, P, RED, rubber, sides, span, WAY, WHITE, type Draw } from "./make";

/** A block at a port, in the port's own terms: along the board's edge, up, and outwards. */
const brick = ([, , at, w]: Spec, u: V2, v: V2, o: V2): Solid => { const [a, b] = across(w), c = (i: 0 | 1): Vec => add(at, add(add(mul(a, u[i]), mul(b, v[i])), mul(WAY[w], o[i]))), p = c(0), q = c(1); return span([0, 1, 2].map((k) => Math.min(p[k], q[k])) as Vec, [0, 1, 2].map((k) => Math.max(p[k], q[k])) as Vec); };
const row = (n: number, step: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
type Jack = { w: number; h: number; deep: number; up?: number; c?: string; pins?: number; step?: number; wall?: number };
/** A plug's socket: an open box with pins in it. `up` lifts its middle above the port. */
const jack = (p: Spec, { w, h, deep, up = 0, c = WHITE, pins = 0, step = 2, wall = 0.8 }: Jack): Bit[] => [dull(cut(brick(p, [-w / 2, w / 2], [up - h / 2, up + h / 2], [-deep, 0]), brick(p, [wall - w / 2, w / 2 - wall], [up - h / 2 + wall, up + h / 2 - wall], [1 - deep, 1])), c), ...(pins ? [metal(join(...row(pins, step).map((x) => brick(p, [x - 0.28, x + 0.28], [-0.28, 0.28], [0.8 - deep, -1]))), "#d8dadc")] : [])];
/** A USB-C socket: a flat metal oval with a tongue in it. */
const usb = (p: Spec, deep = 7): Bit[] => { const ax = p[3].slice(-1) as Axis, o = WAY[p[3]], a = across(p[3])[0], oval = (r: number, long: number, off: number) => hull(...[-1, 1].map((s) => rod(r, long, ax, add(p[2], add(mul(a, s * 2.87), mul(o, off - long / 2))), 16))); return [metal(cut(oval(1.6, deep, 0), oval(1.3, deep, 0.8))), dull(brick(p, [-3.3, 3.3], [-0.35, 0.35], [0.5 - deep, -0.8]))]; };
/** A row of screw terminals: `n` ways, `step` apart, standing on the board. */
const terminal = (p: Spec, n: number, step: number, o: { low: number; high: number; deep: number; c?: string }): Bit[] => { const w = n * step, xs = row(n, step), r = step * 0.36, ax = p[3].slice(-1) as Axis, [a] = across(p[3]), on = (x: number, v: number, out: number): Vec => add(p[2], add(add(mul(a, x), mul(across(p[3])[1], v)), mul(WAY[p[3]], out)));
  return [dull(cut(brick(p, [-w / 2, w / 2], [o.low, o.high], [-o.deep, 0]), ...xs.map((x) => brick(p, [x - r, x + r], [-r, r], [-o.deep * 0.75, 1])), ...xs.map((x) => rod(r, 3, "z", on(x, o.high, -o.deep / 2), 14))), o.c ?? "#2f9e57"), metal(join(...xs.map((x) => cut(rod(r - 0.05, 1.6, "z", on(x, o.high - 1.6, -o.deep / 2), 14), rod(0.2, 3 * r, ax, on(x, o.high - 0.8, -o.deep / 2), 6)))))]; };
/** A chip, a coil or a can lying on the board at height `z`. */
const chip = (x: number, y: number, w: number, h: number, t: number, z = 1.6, c = DARK): Bit => dull(span([x - w / 2, y - h / 2, Math.min(z, z + t)], [x + w / 2, y + h / 2, Math.max(z, z + t)]), c), tin = (x: number, y: number, w: number, h: number, t: number, z = 1.6): Bit => metal(span([x - w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z + t]), "#c4c8cc"), can = (x: number, y: number, d: number, t: number, z = 1.6): Bit => metal(rod(d / 2, t, "z", [x, y, z + t / 2], 20), "#c4c8cc");
/** The bare board, its holes drilled. */
const pcb = (w: number, h: number, t: number, c: string, holes: Spec[] = [], r = 2, more: V2[][] = []): Bit => dull(cut(plate(rect(w, h, r, w / 2, h / 2), t, more), ...holes.flatMap((p) => drill(p))), c);
const smd = (at: V2[], z = 1.6, up = 0.6): Bit => dull(join(...at.map(([x, y]) => span([x - 0.8, y - 0.45, Math.min(z, z + up)], [x + 0.8, y + 0.45, Math.max(z, z + up)]))), "#a88a5b");
/** A little push button: a square metal body with a round top that ends at the port. */
const tact = (p: Spec, w: number, body: number, c = "#e9e6dc"): Bit[] => [metal(brick(p, [-w / 2, w / 2], [-w / 2, w / 2], [-body, -0.5])), dull(rod(w * 0.3, 0.6, p[3].slice(-1) as Axis, add(p[2], mul(WAY[p[3]], -0.3)), 16), c)];
const TINT: Record<string, string> = { black: "#22252a", red: RED, yellow: "#e0b52c", white: "#eceae2", blue: "#2c5a9a", green: "#2f7d4b", brown: "#6b4423", orange: "#e08a2c" };

// ---- boards ----
export const soundModule: Draw = (r) => {
  const ear = P(r, "ear"), out = P(r, "out"), [w, h, top] = r.size, [x, y] = ear[2];
  return { bits: [pcb(w, h, 1.6, "#17191c", [P(r, "screws")], 3), metal(tube(3.2, 2.6, top - 1.6, "z", [x, y, (top + 1.6) / 2], 28)), dull(rod(2.65, top - 1.7, "z", [x, y, (top + 1.6) / 2 - 0.05], 24), "#2c2f33"), ...jack(out, { w: 7.9, h: 5.8, deep: 6, pins: 3 }), chip(18, 14, 8.6, 4, 1.5), chip(18, 27, 8.6, 4, 1.5), chip(34, 20, 5, 4, 1.4), can(46, 31, 5, 5.2), can(46, 9, 5, 5.2), smd([[10, 12], [10, 28], [26, 10], [26, 30], [40, 20], [30, 33], [12, 35]]), metal(rod(0.9, 0.7, "z", [52, 21, 1.9], 10), "#3a7bd5")] };
};
export const pocketComputer: Draw = (r) => {
  const [w, h, top] = r.size, s = P(r, "screen"), b = P(r, "button"), u = P(r, "usb"), g = P(r, "grove"), z = s[2][2], sw = s[4].line as V2, bw = b[4].line as V2, face = span([1.6, 1.6, z - 0.8], [w - 1.6, h - 1.6, z + 1]), slab = (p: Spec, l: V2, lo: number, hi: number) => span([p[2][0] - l[0] / 2, p[2][1] - l[1] / 2, lo], [p[2][0] + l[0] / 2, p[2][1] + l[1] / 2, hi]);
  return { bits: [dull(cut(plate(rect(w, h, 2.5, w / 2, h / 2), z), face, brick(u, [-4.5, 4.5], [-1.65, 1.65], [-7.1, 1]), brick(g, [-5, 5], [-2.55, 2.55], [-7.1, 1]), ...drill(P(r, "back"))), "#dcdcd8"), dull(cut(span([1.6, 1.6, z - 0.8], [w - 1.6, h - 1.6, z]), slab(s, sw, z - 0.5, z + 1), slab(b, bw, z - 2, z + 1))), glass(slab(s, sw, z - 0.6, z), "#1c2633"), dull(slab(b, bw, z - 0.8, top), "#f0efec"), ...usb(u), ...jack(g, { w: 9.9, h: 5, deep: 7, pins: 4 })] };
};
export const thumbBoard: Draw = (r) => {
  const u = P(r, "usb"), p = P(r, "pins"), [w, h] = r.size, [cx, y0, low] = p[2], ys = [y0, h - y0], xs = row(7, 2.54).map((x) => cx + x), low2 = u[2][2] - 1.6 - 1.6;
  return { bits: [pcb(w, h, 1.6 + low2, "#1b1c1e", [], 2), ...usb(u, 7.3), tin(12.6, h / 2, 11, 12, 1.9), chip(19.4, h / 2 + 4.5, 2.2, 4, 0.8, 1.6, "#e8e2d0"), dull(join(...ys.map((y) => span([cx - 8.89, y - 1.25, low], [cx + 8.89, y + 1.25, 0])))), metal(join(...ys.flatMap((y) => xs.map((x) => span([x - 0.32, y - 0.32, low - 6], [x + 0.32, y + 0.32, 2.4])))), GOLD)] };
};
export const thumbBase: Draw = (r) => {
  const w = r.size[0], h = sides(P(r, "screws")[4].face)[1], x = P(r, "xiao"), g = P(r, "glass"), lit = P(r, "lit"), gw = g[4].line as V2, lw = lit[4].line as V2, z = g[2][2], [cx, y0, top] = x[2], ys = [y0, y0 + 15.24], xs = row(7, 2.54).map((q) => cx + q), box = (p: Spec, [a, b]: V2, lo: number, hi: number, more = 0) => span([p[2][0] - a / 2 - more, p[2][1] - b / 2 - more, lo], [p[2][0] + a / 2 + more, p[2][1] + b / 2 + more, hi]), cell = [r.n!.coin_cell_x[0], r.n!.coin_cell_y[0]] as const, low = top - r.size[2];
  return { bits: [pcb(w, h, 1.6, "#1b1c1e", [P(r, "screws")], 2.5), dull(cut(box(g, gw, 1.6, z - 0.3, 0.8), box(g, gw, 2.4, z)), "#2b2e33"), glass(cut(box(g, gw, 2.4, z), box(lit, lw, z - 0.15, z + 1)), "#0d1116"), glass(box(lit, lw, z - 0.3, z), "#16202c"),
    dull(cut(join(...ys.map((y) => span([cx - 8.89, y - 1.25, 1.5], [cx + 8.89, y + 1.25, top]))), ...ys.flatMap((y) => xs.map((q) => span([q - 0.5, y - 0.5, top - 7], [q + 0.5, y + 0.5, top + 1]))))), ...["a0", "uart", "i2c1", "i2c2"].flatMap((k) => jack(P(r, k), { w: 10, h: 8, deep: 8, pins: 4 })), ...jack(P(r, "battery"), { w: 5.9, h: 6, deep: 6, pins: 2 }), ...tact(P(r, "button"), 4, 3.4), ...tact(P(r, "reset"), 4, 3.4),
    metal(brick(P(r, "switch"), [-4.5, 4.5], [-2.3, 1.7], [-6, -1.6])), dull(brick(P(r, "switch"), [-1.2, 1.2], [-0.8, 0.8], [-2, 0])), metal(cut(brick(P(r, "card"), [-7, 7], [-1, 1], [-14, 0]), brick(P(r, "card"), [-5.5, 5.5], [-0.5, 0.5], [-12, 1]))), dull(cut(rod(7.5, -low, "z", [cell[0], cell[1], low / 2], 32), rod(6.3, -low, "z", [cell[0], cell[1], low / 2 - 1], 28))), metal(rod(6.25, 2, "z", [cell[0], cell[1], -1.2], 28)), chip(28.5, 34, 6, 3.4, 1.2), smd([[47, 30], [47, 33], [22, 36], [52, 17]])] };
};
export const screenBoard: Draw = (r) => {
  const u = P(r, "usb"), s = P(r, "screen"), w = r.size[0] + u[2][0], h = r.size[1], t = P(r, "screws_usb_end")[4].deep!, z = s[2][2], [sw, sh] = s[4].line as V2, pads = Array.from({ length: 28 }, (_, i): Vec => (i < 12 ? [15.24 + i * 2.54, h - 1.27, 0] : [5.08 + (i - 12) * 2.54, 1.27, 0])).filter(([x, y]) => x < 45 && (y < 5 || x > 15) && x > 7);
  return { bits: [pcb(w, h, t, "#1b1c1e", [P(r, "screws_usb_end"), P(r, "screws_far_end")], 2.5, pads.map(([x, y]) => holed(1, x, y, 10))), ...usb(u, 7.3), ...jack(P(r, "battery"), { w: 7.8, h: 4.8, deep: 6.5, pins: 2 }), ...jack(P(r, "qt"), { w: 6, h: 3.6, up: -0.35, deep: 4.2, pins: 4, step: 1, wall: 0.6 }),
    dull(span([s[2][0] - sw / 2 - 0.9, s[2][1] - sh / 2 - 0.9, z], [s[2][0] + sw / 2 + 0.9, s[2][1] + sh / 2 + 0.9, 0.05]), "#e9ebee"), glass(span([s[2][0] - sw / 2, s[2][1] - sh / 2, z - 0.02], [s[2][0] + sw / 2, s[2][1] + sh / 2, z + 0.4]), "#16202c"), ...["d0", "d1", "d2", "reset"].flatMap((k) => tact(P(r, k), 3, 1.4)), tin(34, h / 2, 16, 14, 2.4, t), smd([[13, 6], [13, 9], [24, 4], [24, 19]], t)] };
};
export const smallMic: Draw = (r) => {
  const ear = P(r, "ear"), p = P(r, "plug"), [w, h, top] = r.size, t = P(r, "screws")[4].deep!, [x, y, z] = ear[2];
  return { bits: [pcb(w, h, t, "#1b1c1e", [P(r, "screws")], 2.5), metal(cut(span([x - 1.75, y - 1.3, t - 0.05], [x + 1.75, y + 1.3, z]), rod(0.4, 0.8, "z", [x, y, z], 12))), ...jack(p, { w: 6, h: 2 * (top - p[2][2]), deep: 4.2, pins: 4, step: 1, wall: 0.6 }), smd([[3.4, 7], [10.6, 7]], t)] };
};
export const bareMic: Draw = (r) => {
  const ear = P(r, "ear"), p = P(r, "pins"), [w, h, top] = r.size, t = P(r, "screws")[4].deep!, [x, y] = ear[2];
  return { bits: [pcb(w, h, t, BLUE, [P(r, "screws")], 2.5, [holed(0.8, x, y, 12), ...row(6, 2.54).map((q) => holed(1, p[2][0] + q, p[2][1], 12))]), metal(cut(span([x - 1.75, y - 1.35, t - 0.05], [x + 1.75, y + 1.35, t + 1]), rod(0.4, 1.4, "z", [x, y, t], 12))), chip(3.4, 6.4, 1.6, 3.2, top - t - 0.4, t, "#c9a24a"), smd([[13, 6.4], [13, 7.8]], t), metal(join(...row(6, 2.54).map((q) => tube(0.85, 0.52, 0.06, "z", [p[2][0] + q, p[2][1], t + 0.03], 12))), GOLD)] };
};
export const motorBoard: Draw = (r) => {
  const [w, h] = sides(P(r, "screws")[4].face), [, tall, top] = r.size, green = { low: -3.4, high: 5, deep: 7.6 }, small = { low: -3.4, high: 3.4, deep: 6.4 }, s = P(r, "servo"), sink = (x: number): Bit => metal(cut(span([x - 4.5, 19, 2.6], [x + 4.5, 28, 9]), ...[-2.7, -0.9, 0.9, 2.7].map((q) => span([x + q - 0.45, 18, 4], [x + q + 0.45, 29, 10]))), "#aeb4b9");
  return { bits: [pcb(w, h, 1.6, GREEN, [P(r, "screws"), P(r, "middle")], 2), ...terminal(P(r, "motor_x"), 4, 3.5, green), ...terminal(P(r, "motor_y"), 4, 3.5, green), ...terminal(P(r, "power"), 2, 5, green), ...terminal(P(r, "in4"), 4, 2.54, small), ...terminal(P(r, "in8"), 8, 2.54, small), ...terminal(P(r, "out8"), 8, 2.54, small), dull(span([s[2][0] - 3.81, s[2][1] - 1.27, 1.6], [s[2][0] + 3.81, s[2][1] + 1.27, 4.1])), metal(join(...row(3, 2.54).map((q) => span([s[2][0] + q - 0.32, s[2][1] - 0.32, 2], [s[2][0] + q + 0.32, s[2][1] + 0.32, s[2][2]]))), GOLD),
    ...usb(P(r, "usb"), 7.3), metal(cut(brick(P(r, "card"), [-7, 7], [-1, 1], [-14, 0]), brick(P(r, "card"), [-5.5, 5.5], [-0.5, 0.5], [-12, 1]))), dull(span([26, 50, 1.6], [44, tall, 2.4]), "#15171a"), tin(35, 60, 16, 17, 2.6, 2.3), chip(14, 23.5, 6, 6, 1.1), chip(32, 23.5, 6, 6, 1.1), sink(14), sink(32), { ...can(50, 25, 10, top - 1.6), c: "#23262b" }, chip(20, 40, 6, 5, 2.2), chip(50, 44, 6.5, 6.5, 3, 1.6, "#4a4f55"), smd([[8, 33], [8, 35], [40, 33], [40, 35], [56, 58], [56, 60], [25, 42]])] };
};

// ---- power ----
export const flatBattery: Draw = (r) => {
  const [w, h, t] = r.size, p = P(r, "lead"), z = t / 2;
  return { bits: [metal(hull(span([0.4, 0, z - 0.8], [w - 4.5, h, z + 0.8]), span([0, 0.4, z - 0.8], [w - 4.5, h - 0.4, z + 0.8]), span([0.7, 0.7, 0], [w - 4.5, h - 0.7, t])), "#c3c7cb"), dull(span([w - 4.6, 1, 0.3], [w, h - 1, t - 0.3]), "#d8a53a"), ...["red", "black"].map((c, i) => rubber(rod(0.75, 0.9, "x", [w, p[2][1] + (i ? 1 : -1), p[2][2]], 12), TINT[c]))] };
};
export const powerBrick: Draw = (r) => {
  const [w, d, h] = r.size, p = P(r, "out"), y = p[2][1], z = p[2][2];
  return { bits: [dull(cut(hull(span([0, 2, 2], [w - 2, d - 2, h - 2]), span([2, 0, 2], [w - 4, d, h - 2]), span([2, 2, 0], [w - 4, d - 2, h])), span([-1, y - 10, z - 7], [8, y + 10, z + 7])), "#1f2124"), metal(join(...[-5, 0, 5].map((q) => span([1, y + q - 1, z - 0.6], [8.5, y + q + 1, z + 0.6]))), BRASS), rubber(join(cone(4.4, 3, 6, "x", [w - 3, y, z], 20))), dull(span([20, 8, h - 0.05], [80, d - 8, h + 0.05]), "#d9dadb")] };
};
/** The round socket a power plug goes in: a hole with a pin in its middle. */
const barrel = (p: Spec, deep: number): { away: Solid; pin: Bit } => { const o = WAY[p[3]], ax = p[3].slice(-1) as Axis; return { away: rod(2.8 / Math.cos(Math.PI / 20), deep + 1, ax, add(p[2], mul(o, (1 - deep) / 2)), 20), pin: metal(rod(1, deep - 1, ax, add(p[2], mul(o, -(deep + 1) / 2 - 0.1)), 14)) }; };
export const jackTerminal: Draw = (r) => {
  const [w, d, h] = r.size, a = P(r, "in"), b = barrel(a, 9), t = P(r, "out");
  return { bits: [dull(cut(hull(span([0, 1, 1], [14, d - 1, h - 1]), span([1, 0, 1], [14, d, h - 1]), span([1, 1, 0], [14, d - 1, h])), b.away)), b.pin, ...terminal(t, 2, 5.6, { low: -h / 2, high: h / 2, deep: w - 14, c: "#2f9e57" }), rubber(span([13.9, 2, 1.5], [15, d - 2, h - 1.5]))] };
};
export const jackLead: Draw = (r) => {
  const [L, d, h] = r.size, b = barrel(P(r, "in"), 9), y = d / 2, z = h / 2;
  return { bits: [rubber(cut(join(hull(...[-1, 1].map((q) => rod(h / 2, 20, "x", [10, y + q * (d - h) / 2, z], 24))), cone(h / 2, 2.4, 12, "x", [26, y, z], 24)), b.away)), b.pin, ...[RED, "#22252a"].map((c, i) => rubber(rod(1.2, L - 34, "x", [30 + (L - 34) / 2, y + (i ? 1.25 : -1.25), z], 12), c)), metal(join(...[-1.25, 1.25].map((q) => rod(0.75, 5, "x", [L - 2.5, y + q, z], 10))), COPPER)] };
};

// ---- leads ----
type End = { w: number; h: number; deep: number; c: string; /** Loose pins that stick out, instead of a block with holes. */ pins?: true; /** A sleeve on each wire, with a slot in it for a flat tab. */ slots?: true };
/** Wires with something on each end. `loose` ones aren't in one block. */
export const lead = (a: End, b: End, more?: (r: Parameters<Draw>[0]) => Bit[]): Draw => (r) => {
  const [L, d, h] = r.size, pa = r.ports[0], pb = r.ports[1], names = (pa[4].pins ?? []).map((q) => TINT[q[0]] ?? "#22252a"), n = names.length, y = d / 2, z = h / 2;
  const end = (p: Spec, e: End): Bit[] => { const step = Math.min(2.54, e.w / n); return e.pins ? [dull(join(...row(n, step).map((q) => brick(p, [q - step * 0.46, q + step * 0.46], [-e.h / 2, e.h / 2], [-e.deep, 0])))), metal(join(...row(n, step).map((q) => brick(p, [q - 0.32, q + 0.32], [-0.32, 0.32], [-1, L - Math.abs(p[2][0])]))), "#d8dadc")] : e.slots ? row(n, 5.3).map((q) => dull(cut(brick(p, [q - 2.2, q + 2.2], [-e.h / 2, e.h / 2], [-e.deep, 0]), brick(p, [q - 0.5, q + 0.5], [0.5 - e.h / 2, e.h / 2 - 0.5], [-e.deep * 0.5, 1])), e.c)) : [dull(cut(brick(p, [-e.w / 2, e.w / 2], [-e.h / 2, e.h / 2], [-e.deep, 0]), ...row(n, step).map((q) => brick(p, [q - step * 0.28, q + step * 0.28], [-0.5, 0.5], [-e.deep * 0.7, 1]))), e.c)]; };
  return { bits: [...end(pa, a), ...end(pb, b), ...names.map((c, i) => rubber(rod(0.6, L - a.deep - b.deep + 1, "x", [(a.deep + L - b.deep) / 2, y + (i - (n - 1) / 2) * 1.25, z], 8), c)), ...(more?.(r) ?? [])] };
};
/** A slide switch in a small case, half way along its lead. */
export const slider = (r: Parameters<Draw>[0]): Bit[] => { const [L, d, h] = r.size, x = L / 2; return [dull(span([x - 9, 0, 0], [x + 9, d, h - 1.4]), "#2b2e33"), dull(span([x - 4, d / 2 - 1.5, h - 1.5], [x, d / 2 + 1.5, h]), "#d8dadc")]; };

// ---- switches ----
/** A small switch with a springy arm and a roller on it. The roller is up while nothing presses it. */
export const rollerSwitch: Draw = (r) => {
  const p = P(r, "holes"), [bw, bh] = sides(p[4].face), t = p[4].deep!, roll = P(r, "roller"), [rx, ry, rz] = roll[2], tabs = P(r, "tabs"), far = r.size[0] - 12, low = rz - r.size[2], R = roll[4].line as number / 2, tab = (x0: number, x1: number, z0: number, z1: number) => span([x0, ry - 2.4, z0], [x1, ry + 2.4, z1]);
  return { bits: [dull(cut(span([0, 0, 0], [bw, t, bh]), ...drill(p)), "#26282b"), metal(join(hull(rod(0.25, 4.6, "y", [23, ry, bh + 0.4], 8), rod(0.25, 4.6, "y", [rx + 1.5, ry, rz - 2 * R - 0.6], 8)), span([22.6, ry - 2.3, bh - 0.5], [23.4, ry + 2.3, bh + 0.6]), ...[-2.3, 1.7].map((q) => span([rx - 1, ry + q, rz - 2 * R - 0.8], [rx + 1, ry + q + 0.6, rz - R + 1])))), dull(rod(R, 3.3, "y", [rx, ry, rz - R], 24), "#ece9df"), dull(rod(1.2, 4.2, "y", [14, ry, bh + 0.6], 12), "#c93a2b"),
    metal(cut(join(tab(bw - 0.5, far, 8.3, 9.1), tab(bw - 0.5, far, tabs[2][2] - 0.4, tabs[2][2] + 0.4), span([5, ry - 2.4, low], [5.8, ry + 2.4, 0.3])), ...[9, tabs[2][2]].map((z) => rod(0.8, 4, "z", [far - 3, ry, z], 12))), BRASS)] };
};
