// What several electronics recipes are built from: a strong light with its lens in the front of a case, a case strapped to a bike, and a panel of light in a baking tray.
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { box, cone, cut, disc, hull, join, plate, put, rod, tube, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { beamLens, type Big, type Cased, type Fit } from "../electric";
import { grown } from "../parts";
import type { Thing } from "../thing";

const INKY = "#1f2023", O: Vec = [0, 0, 0];
/** An aluminium block with fins, its flat side up at z = 0. */
export const sink = (): Bought => part("heatsink-25", "Aluminium heat sink, 25 × 25 × 10 mm", 0.008, 1.2, [metal(join(box(25, 25, 2.6, [0, 0, -1.3]), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box(25, 1.2, 7.6, [0, i * 3.96, -6.2]))), "#b4babf")], { size: "25 × 25 × 10 mm", search: "25x25x10mm aluminium heat sink" });
/** Metal the air can reach on it, mm². */
export const FINS = 7 * 2 * 25 * 7.4 + 25 * 25;
/** Glue that lets heat through. */
export const HOTGLUE = "heat-conducting glue", LIP = 1.2, BACKS = LIP + 14.9;
/** A strong light looking out of the front: its lens behind a lip, in a printed sleeve that comes with the front. Put the LED and its heat sink in behind it with `starIn`. */
export const beam = (deg: 10 | 25 | 45, lamp: string, as = "Lamp"): Fit => ({ as, buy: beamLens(deg, lamp), sunk: LIP, wires: 2, round: true, seat: { w: 29, h: 29, deep: 24.6, proud: 0, fix: "a push fit in its sleeve, with two drops of glue", hole: join(cone(9.6, 10.9, LIP + 0.1, "z", [0, 0, -LIP / 2 + 0.05]), rod(10.95, 20, "z", [0, 0, -LIP - 10], 64), box(6, 8, 4, [0, -13, -BACKS + 1.6])), rim: rod(13.4, BACKS - 2.4, "z", [0, 0, -2.2 - (BACKS - 2.4) / 2], 64) } });
export function starIn(k: Thing, c: Cased, as: string, big: Big): void { const [x, y] = c.spots[as]; k.buy(c.link, { ...big.buy, fix: `${HOTGLUE}, on the heat sink` }, [x, y, -BACKS]); k.buy(c.link, { ...sink(), fix: `${HOTGLUE}, on the end of the lens's sleeve` }, [x, y, -BACKS]); }
/** A ring let into the front round its lens. */
export const bezel = (as: string, c = INKY) => ({ spots }: { spots: Record<string, V2> }) => [{ c, s: (t: number) => put(plate(disc(14.6, 64), t, [disc(10.9, 64)]), [...spots[as], 0]) }];

/** Straps a case by its back to a bar `r` thick: one that runs across, or up and down. */
export function saddle(k: Thing, c: Cased, r: number, up = false): void {
  const long = (up ? c.H : c.W) - 14, half = (up ? c.H : c.W) / 2 - 14, ax = up ? "y" : "x", z = -c.D - 7 - r, at = (s: number): Vec => (up ? [0, s * half, z] : [s * half, 0, z]);
  k.made(c.link, "saddle", "Saddle", cut(box(up ? 30 : long, up ? long : 30, 12, [0, 0, -c.D - 6.02], 1.5), rod(r + 0.2, 200, ax, [0, 0, z], 48), ...[-1, 1].map((s) => tube(r + 5.4, r + 3.2, 6, ax, at(s)))), "tpu", { color: INKY, size: `${Math.round(long)} × 30 × 12 mm`, note: "Print it in something soft, so it grips", fix: "superglue, and two M2 × 6 screws through the back from inside" });
  for (const s of [-1, 1]) k.buy(c.link, { ...part("strap-tie", "Reusable cable tie, 5 mm", 0.002, 0.3, [bit(join(tube(r + 5.1, r + 3.6, 4.6, ax, O), up ? box(7, 6, 7, [0, 0, -r - 7]) : box(6, 7, 7, [0, 0, -r - 7])), INKY, "rubber")], { search: "releasable cable ties 200 mm" }), fix: "through the saddle and round the bar" }, at(s));
}
/** Somebody's handlebars, running across at this height, with the stem behind. */
export const bars = (k: Thing, r = 13, z = 0) => k.made(k.root, "bars", "Your handlebars", join(tube(r, r - 2, 360, "y", [0, 0, z]), tube(16.5, r + 0.02, 44, "y", [0, 0, z]), hull(rod(16.5, 40, "y", [0, 0, z], 40), box(24, 34, 26, [-60, 0, z - 6], 6))), "al", { own: true, kg: 1e-5, color: "#8f969b", size: "yours" });
/** And their seat post, straight up. */
export const post = (k: Thing, r = 13.6, z = 0) => k.made(k.root, "bars", "Your seat post", tube(r, r - 2.2, 260, "z", [0, 0, z]), "al", { own: true, kg: 1e-5, color: "#8f969b", size: "yours" });
// ---- figures that stand up and glow ----
const { sin, cos, sqrt, max, min, hypot, PI } = Math, TAU = 2 * PI;
/** A closed line drawn all the way round, anticlockwise from the top. */
export const around = (n: number, f: (a: number, i: number) => V2): V2[] => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
/** Rounds every corner off a little. */
export const soft = (line: V2[], r: number): V2[] => line.flatMap((p, i) => { const n = line.length, to = (q: V2): V2 => { const f = min(r / (hypot(q[0] - p[0], q[1] - p[1]) || 1), 0.45); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }, s = to(line[(i + n - 1) % n]), e = to(line[(i + 1) % n]); return [0, 0.25, 0.5, 0.75, 1].map((t): V2 => [(1 - t) ** 2 * s[0] + 2 * t * (1 - t) * p[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * p[1] + t * t * e[1]]); });
/** How far inside the edge a place is, mm. Less than nothing is outside. */
export const depth = (line: V2[], [x, y]: V2): number => { let d = Infinity, inside = false; line.forEach((a, i) => { const b = line[(i + 1) % line.length], dx = b[0] - a[0], dy = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); d = min(d, hypot(x - a[0] - dx * t, y - a[1] - dy * t)); if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * dx) inside = !inside; }); return inside ? d : -d; };
/** The same line without the points it can do without: none it leaves out is further than `off` from it. */
export const thinned = (line: V2[], off: number): V2[] => line.reduce<V2[]>((all, p, i) => { const a = all.at(-1), q = line[(i + 1) % line.length]; if (!a) return [p]; const l = hypot(q[0] - a[0], q[1] - a[1]) || 1; return l > 14 || Math.abs((q[0] - a[0]) * (p[1] - a[1]) - (q[1] - a[1]) * (p[0] - a[0])) / l > off ? [...all, p] : all; }, []);
/** The part of a closed line above a cut across it, so it can stand on a flat foot. */
const above = (line: V2[], y: number): V2[] => line.flatMap((p, i) => { const q = line[(i + 1) % line.length], cut_: V2 = [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1] || 1), y]; return p[1] >= y ? (q[1] < y ? [p, cut_] : [p]) : q[1] >= y ? [cut_] : []; });
/** Some circles run together, seen from a place inside them. `floor` fills them in down to a straight line. */
const puffs = (o: V2, rounds: [x: number, y: number, r: number][], floor?: [from: number, to: number, y: number]): V2[] => around(120, (a) => { const dx = -sin(a), dy = cos(a), hits = rounds.map(([x, y, r]) => { const u = x - o[0], v = y - o[1], b = u * dx + v * dy, d = b * b - (u * u + v * v - r * r); return d < 0 ? 0 : b + sqrt(d); }); if (floor && dy < 0) { const t = (floor[2] - o[1]) / dy, x = o[0] + dx * t; if (x > floor[0] && x < floor[1]) hits.push(t); } const t = max(...hits); return [o[0] + dx * t, o[1] + dy * t]; });
/** A line of an even width, for a smile. */
const stroke = (p: V2[], w: number): V2[] => { const side = (s: number) => p.map((q, i): V2 => { const a = p[max(0, i - 1)], b = p[min(p.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (s * w * (b[1] - a[1])) / l / 2, q[1] + (s * w * (b[0] - a[0])) / l / 2]; }); return [...side(-1), ...side(1).reverse()]; }, arc = (x: number, y: number, r: number, from: number, to: number, squash = 1): V2[] => Array.from({ length: 15 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / 14) * PI) / 180; return [x + r * cos(a), y + r * squash * sin(a)]; });
const spot = (x: number, y: number, r: number): V2[] => around(36, (a) => [x - r * sin(a), y + r * cos(a)]);
export type Figure = "star" | "heart" | "cloud" | "tree" | "flower" | "pumpkin" | "block";
type Drawn = { /** Its edge in any units, the right way up. */ line: V2[]; /** How much its corners are rounded off, if it has any. */ round?: number; /** Where it's cut off to stand on its base. */ foot: number; /** What's drawn on its front, and in what: black, the colour of its sides, or the second colour. */ marks: { in: "black" | "side" | "accent"; line: V2[] }[]; sign?: string };
const DRAWN: Record<Figure, Drawn> = {
  star: { line: around(10, (a, i) => { const q = i % 2 ? 0.56 : 1; return [-q * sin(a), q * cos(a)]; }), round: 0.11, foot: -0.724, marks: Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, q = i % 2 ? 0.46 : 0.84; return { in: "side", line: stroke([[-0.03 * sin(a), 0.03 * cos(a)], [-q * sin(a), q * cos(a)]], i % 2 ? 0.014 : 0.026) }; }) },
  heart: { line: around(96, (a): V2 => [(-16 * sin(a) ** 3) / 32, (13 * cos(a) - 4 * cos(2 * a) - cos(3 * a) - 0.5 * cos(4 * a)) / 32]).filter(([x, y]) => y < 0 || Math.abs(x) > 0.008) /* no sharper at the cleft than a strip can follow */, foot: -0.375, marks: [] },
  cloud: { line: puffs([0, 0.3], [[-0.44, 0.27, 0.27], [-0.13, 0.5, 0.4], [0.27, 0.38, 0.33], [0.52, 0.23, 0.23]], [-0.44, 0.52, 0]), foot: 0.004, marks: [...[-0.21, 0.21].map((x) => ({ in: "black" as const, line: stroke(arc(x, 0.4, 0.075, 200, 340), 0.022) })), { in: "black", line: stroke(arc(0, 0.33, 0.07, 205, 335), 0.022) }, ...[-0.33, 0.33].map((x) => ({ in: "accent" as const, line: spot(x, 0.29, 0.05) }))] },
  tree: { line: [[0, 1.5], [-0.46, 0.74], [-0.27, 0.74], [-0.76, 0], [-0.5, 0], [-1, -0.8], [-0.2, -0.8], [-0.2, -1.08], [0.2, -1.08], [0.2, -0.8], [1, -0.8], [0.5, 0], [0.76, 0], [0.27, 0.74], [0.46, 0.74]], round: 0.05, foot: -1.06, marks: [...([[0.62, 0.23], [-0.08, 0.36], [-0.86, 0.6]] as V2[]).map(([y, x]) => ({ in: "side" as const, line: stroke(Array.from({ length: 13 }, (_, i): V2 => [(i / 6 - 1) * x, y + 0.2 * (i / 6 - 1) ** 2 + 0.1 * (i / 6 - 1)]), 0.03) })), ...([[0.02, 0.98], [-0.16, 0.42], [0.2, 0.33], [-0.34, -0.3], [0.08, -0.36], [0.44, -0.2], [-0.6, -0.62], [0.55, -0.6]] as V2[]).map(([x, y]) => ({ in: "accent" as const, line: spot(x, y, 0.068) }))] },
  flower: { line: around(168, (a) => { const q = 0.7 + 0.3 * sqrt(Math.abs(cos(4 * a)) + 0.02); return [-q * sin(a), q * cos(a)]; }), foot: -0.93, marks: [{ in: "accent", line: spot(0, 0, 0.27) }, ...Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU; return { in: "side" as const, line: stroke([[-0.33 * sin(a), 0.33 * cos(a)], [-0.68 * sin(a), 0.68 * cos(a)]], 0.022) }; })] },
  pumpkin: { line: puffs([0, 0], [[-0.24, 0, 0.4], [0, 0.02, 0.46], [0.24, 0, 0.4]]), foot: -0.36, marks: [{ in: "black", line: [[-0.33, 0.06], [-0.11, 0.08], [-0.2, 0.25]] }, { in: "black", line: [[0.11, 0.08], [0.33, 0.06], [0.2, 0.25]] }, { in: "black", line: [[-0.05, -0.02], [0.05, -0.02], [0, 0.07]] }, { in: "black", line: [[-0.4, -0.05], [-0.3, -0.11], [-0.24, -0.06], [-0.17, -0.13], [0.17, -0.13], [0.24, -0.06], [0.3, -0.11], [0.4, -0.05], [0.31, -0.2], [0.14, -0.28], [0.1, -0.21], [0.03, -0.215], [0, -0.295], [-0.14, -0.28], [-0.31, -0.2]] }, ...[-1, 1].map((s) => ({ in: "side" as const, line: stroke([0.44, 0.38, 0.32].map((y, i): V2 => [s * (0.13 + i * 0.022), y]), 0.02) }))] },
  block: { line: [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]], round: 0.09, foot: -0.497, marks: ([[-1, 1], [1, 1], [-1, -1], [1, -1]] as V2[]).map(([a, b]) => ({ in: "side", line: spot(a * 0.38, b * 0.38, 0.045) })), sign: "?" },
};
/** A figure so many millimetres tall, standing on nought: its edge, a line so far inside that a strip of lights can follow, how wide it is, where its feet touch, and what's drawn on it. */
export function figure(id: Figure, tall: number, wide = 228): { line: V2[]; inside: (g: number) => V2[]; w: number; h: number; feet: [from: number, to: number][]; marks: { in: "black" | "side" | "accent"; line: V2[] }[]; sign?: string } {
  const D = DRAWN[id], cutOff = above(D.round ? soft(D.line, D.round) : D.line, D.foot), xs = cutOff.map((p) => p[0]), top = max(...cutOff.map((p) => p[1])), mid = (max(...xs) + min(...xs)) / 2, s = min(tall / (top - D.foot), wide / (max(...xs) - min(...xs))), to = ([x, y]: V2): V2 => [(x - mid) * s, (y - D.foot) * s], line = cutOff.map(to), feet: [number, number][] = [];
  line.forEach((p, i) => { const q = line[(i + 1) % line.length]; if (Math.abs(p[1]) > 1e-6 || Math.abs(q[1]) > 1e-6) return; const last = feet.at(-1); if (last && Math.abs(last[1] - p[0]) < 1e-6) last[1] = q[0]; else feet.push([p[0], q[0]]); });
  const inside = (g: number) => thinned(D.round ? soft(grown(above(D.line, D.foot).map(to), -g), max(5, D.round * s - g)) : grown(line, -g).filter((p) => depth(line, p) > g - 0.2), 0.12);
  return { line, inside, w: (max(...xs) - min(...xs)) * s, h: (top - D.foot) * s, feet, marks: D.marks.map((m) => ({ in: m.in, line: m.line.map(to) })), sign: D.sign };
}
export type { Solid };
