// Heat in a closed box: what the air inside settles at, what slots and a fan carry off, and how much hotter each board is than the air round it.
// The box is cut into cubes of air: a couple of thousand while a machine is being put together, to pick its cooling, and more for the study and its picture. How many hardly changes the answer.
import type { Test } from "../machine/model";
import type { Engine, Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";

/** Watts a square metre of a closed plastic box lets through for each degree, air on both sides counted. Box makers (Rittal, for one) publish 3.5 for plastic and 5.5 for painted steel. */
export const THROUGH = 3.5;
/** From a small warm board to the air round it, W/m² per degree: its own draught and its glow together, then with a fan stirring the box. A bare Raspberry Pi Zero 2 W taking 2.9 W levels off near 63 °C in a room, which makes it 13. */
export const STILL = 13, BLOWN = 30;
/** From the outside of the box to the room, W/m² per degree. */
export const OUT = 10;
/** The film of slow air inside the walls, so that a 2.4 mm plastic wall comes to THROUGH. */
export const FILM = 1 / (1 / THROUGH - 1 / OUT - 0.0024 / 0.2);
/** How much skin each shape has, next to the plain box round it. */
export const SKIN: Record<string, number> = { box: 1, drum: Math.PI / 4, pod: 0.8, torso: 0.8 };
/** Pressure lost getting through each row of slots, in velocity heads, for gaps a few millimetres wide. Nominal. */
const LOSS = 1.7;
/** How well the air inside carries heat about, in W/m per degree. Warm air in a shut box stirs itself: 1.5, nominal. Air passing through stirs it more. Rooms mix by L² × (0.52 × air changes an hour + 0.31) m² an hour, L being the cube root of the volume (Cheng and others, 2011, measured in two houses at up to 5 changes an hour). A small box with a fan changes its air hundreds of times an hour, so there it's nominal too. */
export const mixing = (size: Vec, litres = 0) => { const m3 = (size[0] * size[1] * size[2]) / 1e9; return Math.max(1.5, (1200 * m3 ** (2 / 3) * (0.52 * ((litres * 3.6) / m3) + 0.31)) / 3600); };
/** Air that a low row and a high row of slots draw through by themselves, litres a second. `mm2` is the open area of each row, `high` the height between them, `rise` how much warmer it is inside on average. */
export const draught = (mm2: number, high: number, rise: number) => mm2 * 1e-3 * Math.sqrt((2 * 9.81 * (high / 1000) * Math.max(0, rise)) / ((298 + rise) * 2 * LOSS));
/** Watts per degree that much air carries. Drawn up by itself it leaves 1.3 times as warm as the average inside. Stirred by a fan it leaves at the average. */
export const carries = (litres: number, blown = false) => litres * 1.16 * (blown ? 1 : 1.3);

export type Case = { size: Vec; skin?: number; /** What the wall alone holds back, m²·°C/W. */ wall?: number; slots?: { mm2: number; high: number }; /** Litres a second a fan pulls through. */ fan?: number };
export type Warm = { w: number; /** Skin it loses heat from, m². */ area: number; max: number; /** Where its middle is and how big it is, mm: x and y from the middle of the box, z from its floor. */ at?: Vec; size?: Vec };
/** Skin of the box, m². */
export const skinOf = ({ size: [L, W, H], skin = 1 }: Case) => (2 * (L * W + W * H + L * H) * skin) / 1e6;
/** Watts per degree through the walls. */
export const walls = (c: Case) => skinOf(c) / (1 / OUT + 1 / FILM + (c.wall ?? 0.012));
/** How much warmer than the room the air inside settles, and how much of that heat the moving air takes, in W per degree. */
export function airIn(c: Case, watts: number): { rise: number; airs: number; litres: number } {
  const g = walls(c); if (c.fan) { const airs = carries(c.fan, true); return { rise: watts / (g + airs), airs, litres: c.fan }; }
  let rise = watts / g, litres = 0; if (c.slots) for (let i = 0; i < 30; i++) { litres = draught(c.slots.mm2, c.slots.high, rise); rise = (rise + watts / (g + carries(litres))) / 2; } return { rise, airs: carries(litres), litres };
}
/** Skin of a board or a pack, m². */
export const areaOf = ([a, b, c]: Vec) => (2 * (a * b + b * c + a * c)) / 1e6;
type Spot = { w: number; at: Vec; size: Vec };
/** A box cut into cubes of air. The walls, with the slow air on both sides of them, are the outside of the cubes, so nothing hangs on how big a cube is. Each thing inside warms the cubes it's in, half a cube for half. */
function cubed(c: Case, parts: Spot[], litres: number, blown: boolean, cubes: number) {
  const S = c.size, thin = Math.min(...S), side = Math.max(2, Math.cbrt((S[0] * S[1] * S[2]) / cubes)), /* a whole number of them across the thinnest way, so a flat box stays as flat as it is: three if they can be had without going under half the size asked for */ h = thin / Math.max(1, Math.round(thin / side), Math.min(3, Math.floor((2 * thin) / side))), n = S.map((v) => Math.max(1, Math.round(v / h))) as Vec, total = n[0] * n[1] * n[2];
  const ways = parts.map((s) => ([0, 1, 2] as const).map((a) => { const k = n[a] / S[a], mid = (s.at[a] + (a < 2 ? S[a] / 2 : 0)) * k, half = Math.max(0.5, (s.size[a] * k) / 2), lo = Math.max(0, Math.min(n[a] - 1, mid - half)), hi = Math.min(n[a], Math.max(1, mid + half)), out: [number, number][] = []; for (let i = Math.floor(lo); i < hi; i++) out.push([i, Math.min(i + 1, hi) - Math.max(i, lo)]); const all = out.reduce((a, x) => a + x[1], 0); return out.map(([i, x]): [number, number] => [i, x / all]); })), on = ways.map(([X, Y, Z]) => Z.flatMap(([z, r]) => Y.flatMap(([y, q]) => X.map(([x, p]): [number, number] => [x + n[0] * (y + n[1] * z), p * q * r]))));
  /* the cubes are never quite as big as the box, so their skin passes that much more or less */ const round = (2 * (n[0] * n[1] + n[1] * n[2] + n[0] * n[2]) * h * h) / 1e6; return { n, h: h / 1000, total, on, ways, k: mixing(S, litres), out: walls(c) / round, sink: carries(litres, blown) / total, parts };
}
/** What the engine's own heat solver does, in plain code. A couple of thousand cubes take a millisecond or two, so a machine can ask while it's still being put together. */
function spreads({ n: [X, Y, Z], h, total, k, out, sink }: ReturnType<typeof cubed>, w: Float64Array): Float64Array {
  const g = k * h, skin = (h * h) / (1 / out + h / (2 * k)), P = X * Y, own = new Float64Array(total); for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) { const open = (x ? 0 : 1) + (x < X - 1 ? 0 : 1) + (y ? 0 : 1) + (y < Y - 1 ? 0 : 1) + (z ? 0 : 1) + (z < Z - 1 ? 0 : 1); own[c] = (6 - open) * g + open * skin + sink; }
  const t = new Float64Array(total), r = Float64Array.from(w), p = new Float64Array(total), q = new Float64Array(total), end = Math.sqrt(w.reduce((a, x) => a + x * x, 0)) * 1e-4; let was = 1;
  for (let turn = 0; turn < 900; turn++) {
    let size = 0, now = 0; for (let c = 0; c < total; c++) { size += r[c] * r[c]; now += (r[c] * r[c]) / own[c]; } if (Math.sqrt(size) <= end) break; const b = turn ? now / was : 0; was = now; for (let c = 0; c < total; c++) p[c] = r[c] / own[c] + b * p[c];
    let pq = 0; for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) { let s = own[c] * p[c]; if (x) s -= g * p[c - 1]; if (x < X - 1) s -= g * p[c + 1]; if (y) s -= g * p[c - X]; if (y < Y - 1) s -= g * p[c + X]; if (z) s -= g * p[c - P]; if (z < Z - 1) s -= g * p[c + P]; q[c] = s; pq += p[c] * s; } const a = was / pq; for (let c = 0; c < total; c++) { t[c] += a * p[c]; r[c] -= a * q[c]; }
  } return t;
}
/** One watt let go where thing number `i` is. */
const watt = ({ total, on }: ReturnType<typeof cubed>, i: number) => { const w = new Float64Array(total); for (const [c, share] of on[i]) w[c] = share; return w; };
/** How warm air gets in and near the cube a watt is let go in, on an endless grid, by squared distance: from lattice theory, times 1 / (k × h). Further off it's 1 / 4πr. */
const NEAR = [0.2527, 0.0861, 0.0552, 0.0436, 0.0429, 0.036];
/** The patch of warm air a watt makes round thing number `i` in an open room, on the same cubes. It only depends on how far apart two cubes are, so pairs are counted by distance. */
const patch = ({ ways, k, h }: ReturnType<typeof cubed>, i: number) => { const [X, Y, Z] = ways[i].map((l) => l.map((_, d) => (d ? 2 : 1) * l.reduce((a, [, x], j) => a + x * (l[j + d]?.[1] ?? 0), 0))); let a = 0; X.forEach((p, x) => Y.forEach((q, y) => Z.forEach((r, z) => { const d = x * x + y * y + z * z; a += p * q * r * (NEAR[d] ?? 1 / (4 * Math.PI * Math.sqrt(d))); }))); return a / (k * h); };
/** The air each thing sits in, over the room's: warmed by its neighbours, and by its own heat. STILL and BLOWN are from boards measured in an open room, so the patch of warm air a thing makes round itself there is in them already and comes off again. What's left of its own heat is what the box holds back: at least the average it gives all the air inside, which is how cases are worked out by hand, and more in a long or a flat box, where it stays near. `each` is what a watt from each thing does to the air. */
const around = (box: ReturnType<typeof cubed>, each: ArrayLike<number>[]) => { const own = each.map((t, i) => { let a = 0; for (let c = 0; c < t.length; c++) a += t[c]; return Math.max(a / t.length, box.on[i].reduce((s, [c, share]) => s + t[c] * share, 0) - patch(box, i)); }); return box.on.map((l, i) => each.reduce((a, t, j) => a + box.parts[j].w * (j === i ? own[i] : l.reduce((s, [c, share]) => s + t[c] * share, 0)), 0)); };
/** And how much hotter than that air its own skin is. */
const over = (p: { w: number; area?: number; size?: Vec }, blown: boolean) => p.w / ((blown ? BLOWN : STILL) * (p.area ?? areaOf(p.size!)));
/** How warm each thing inside settles, °C, for choosing the cooling while a machine is being put together. The study's own sums with fewer cubes. Things that don't say where they are get spread along the box. */
export const settled = (c: Case, parts: Warm[], room = 25, cubes = 2000) => { const { litres } = airIn(c, parts.reduce((a, p) => a + p.w, 0)), spots = parts.map((p, i) => { const s = Math.sqrt((p.area * 1e6) / 6); return { w: p.w, at: p.at ?? [((i + 0.5) / parts.length - 0.5) * c.size[0], 0, c.size[2] / 2] as Vec, size: p.size ?? [s, s, s] as Vec }; }), box = cubed(c, spots, litres, !!c.fan, cubes); return around(box, box.on.map((_, i) => spreads(box, watt(box, i)))).map((x, i) => room + x + over(parts[i], !!c.fan)); };
/** What a fan this wide really moves through slots and round boards: about half of what its label says. A 60 × 15 mm one at 4000 rpm is listed at 15.4 cubic feet a minute, 7.3 litres a second. Litres a second, nominal. */
export const FAN = { 30: 0.9, 40: 1.6, 60: 3.6 } as const;

/** What boards waste as heat. `through` is the power that passes along them, `amps` what each motor coil carries. */
export const wastes = (type: string, through: number, amps = 1): number =>
  /^(buck|reg|feed)/.test(type) ? through * 0.1 + 0.1 : /^tmc/.test(type) ? amps * amps + 0.4 /* two coils through two switches of 0.17 Ω each, more once they're warm and switching: 1.4 W at 1 A */ : /^tb6612/.test(type) ? through * 0.04 : /^(bts7960|g2|hub)/.test(type) ? through * 0.02 + 0.1 : /^mppt/.test(type) ? through * 0.05 : /^mosfet-30a/.test(type) ? through * through * 0.005 /* here it's amps */ : /^mosfet-48/.test(type) ? 2.5 : /^(pico|bus-adapter|pca9685)/.test(type) ? 0.12 : 0;

/** A picture through the middle of something: rows of numbers, lowest row first. `hole` marks cells that are solid. */
export type Sheet = { w: number; h: number; data: Float32Array; hole?: Uint8Array; lo: number; hi: number; unit: string; name: string; size: [number, number]; flow?: Float32Array; /** Where the sheet's middle sits, in the machine's own frame, mm. `flip` when the wind comes from the front. */ place?: { at: Vec; flip?: boolean } };
const ROOM = 25;
/** The same box worked out properly, in little cubes of air: where the heat goes, and what each thing inside settles at. */
export function boxed(e: Engine, t: Test & { kind: "warm" }, cubes = 5000): { finding: Finding; sheet: Sheet } {
  const S = t.size, box = cubed({ size: S, skin: t.skin, wall: t.wall }, t.watts, t.vent, !!t.blown, cubes), { n, total, on } = box, h = box.h * 1000, thru = new Float64Array(total).fill(box.k), sink = new Float64Array(total).fill(box.sink), each = on.map((_, i) => e.warm(n, box.h, box.out, thru, watt(box, i), sink)), rise = new Float64Array(total), up = around(box, each).map((x, i) => x + over(t.watts[i], !!t.blown)); each.forEach((l, i) => { const w = t.watts[i].w; for (let c = 0; c < total; c++) rise[c] += w * l[c]; });
  const hot = t.watts.map((s, i) => ({ s, c: ROOM + up[i] })), worst = hot.reduce((p, q) => ((q.c - ROOM) / (q.s.max - ROOM) > (p.c - ROOM) / (p.s.max - ROOM) ? q : p)), y = Math.min(n[1] - 1, Math.max(0, Math.floor(((worst.s.at[1] + S[1] / 2) / S[1]) * n[1]))), row = n[0] * n[1], data = new Float32Array(n[0] * n[2]); for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) data[x + n[0] * z] = ROOM + rise[x + n[0] * y + row * z];
  /* the picture shows each board as warm as it gets */ on.forEach((l, i) => { const most = Math.max(...l.map((c) => c[1])); for (const [c, share] of l) if (share > most / 2 && Math.floor((c % row) / n[0]) === y) data[(c % n[0]) + n[0] * Math.floor(c / row)] = hot[i].c; }); const inside = ROOM + rise.reduce((a, x) => a + x, 0) / total;
  const f = finding({ id: `heat-${t.id}`, name: t.name, value: worst.c, limit: worst.s.max, unit: "°C", better: "less", says: worst.c > worst.s.max ? `The ${worst.s.name} would settle at ${Math.round(worst.c)} °C and shouldn't pass ${worst.s.max}. ${t.blown ? "Use a bigger case or a stronger fan." : "It needs a small fan, or a bigger case."}` : `The hottest thing inside is the ${worst.s.name}, at ${Math.round(worst.c)} °C. It can take ${worst.s.max}.`, how: `${t.says}. Heat worked out in ${total.toLocaleString("en-GB")} cubes of ${h.toFixed(1)} mm, in a ${ROOM} °C room. The walls pass what makers of closed plastic boxes publish, 3.5 W a square metre for each degree`, sums: [["Air inside", `${Math.round(inside)} °C`], ...(t.vent ? [["Fresh air", `${t.vent.toFixed(2)} litres a second, ${t.blown ? "from the fan" : "drawn up by its own warmth"}`] as [string, string]] : []), ...hot.map(({ s, c }): [string, string] => [s.name, `${s.w.toFixed(s.w < 0.95 ? 2 : 1)} W, settles at ${Math.round(c)} °C`])], limits: "Sun on the case and heat soaking in from motors outside it aren't counted. On a 35 °C day add 10 to everything." });
  return { finding: { ...f, margin: (worst.s.max - ROOM) / Math.max(0.1, worst.c - ROOM), ok: worst.c <= worst.s.max }, sheet: { w: n[0], h: n[2], data, lo: ROOM, hi: Math.max(...data), unit: "°C", name: "Through the hottest part, from the side", size: [S[0], S[2]] } };
}
