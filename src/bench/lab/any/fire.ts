// Where the fire is in a thing, how hot each piece gets there, and how far off would do. Flames heat what's over them with hot air, what's beside them by shining on it, and what touches the metal round them through the metal.
//
// Sources. Candle: 77 W, a 42 mm flame, 17% of it shining out, and the heat felt at each height above it, all measured (Hamins, Bundy and Dillon, 2005, tsapps.nist.gov/publication/get_pdf.cfm?pub_id=861302). Stoves: skins of 297 to 436 °C in ordinary use and up to 693 °C overfired; wood has charred at 93 °C and lit at 109 °C after long heating, so what stands near heat may get 65 °C warmer than the room (National Bureau of Standards, Technical Note 1205, pages 5 to 10).
// Air above bigger fires is Heskestad's plume, as in the US NRC's NUREG-1805, from memory. How strong each kind of home fire is, and how much of it shines out, are nominal.
import type { Built } from "../../machine/model";
import { STUFF, type Mat } from "../../machine/stuff";
import { euler, times, turned, type Vec } from "../../sim/engine";
import type { UseId } from "./uses";

const { min, max, hypot, PI, exp, sqrt } = Math, clamp = (v: number, a: number, b: number) => min(b, max(a, v));
export const ROOM = 20;
export type FireKind = "wood" | "charcoal" | "gas" | "spirit" | "candle" | "ember" | "forge";
type Kind = { says: string; /** °C in the middle of it. */ core: number; /** °C of a metal wall right beside it. */ wall: number; /** Share of its heat that shines out. */ out: number; /** Kilowatts, for so many m² of fire. */ kw: (a: number) => number };
export const FIRES: Record<FireKind, Kind> = {
  wood: { says: "a wood fire", core: 900, wall: 500, out: 0.3, kw: (a) => clamp(100 * a ** (2 / 3), 1.5, 50) },
  charcoal: { says: "burning charcoal", core: 1000, wall: 500, out: 0.35, kw: (a) => clamp(60 * a ** (2 / 3), 0.8, 15) },
  gas: { says: "a gas flame", core: 1000, wall: 400, out: 0.2, kw: () => 2.5 },
  spirit: { says: "a spirit flame", core: 900, wall: 250, out: 0.15, kw: () => 1.2 },
  candle: { says: "a candle flame", core: 1000, wall: 85, out: 0.17, kw: () => 0.077 },
  ember: { says: "a glowing ember", core: 700, wall: 100, out: 0.3, kw: () => 0.01 },
  forge: { says: "a forge fire", core: 1200, wall: 900, out: 0.3, kw: (a) => clamp(300 * a ** (2 / 3), 4, 30) },
};
/** `lo` to `hi` is the space it burns in, mm. */
export type Fire = { kind: FireKind; lo: Vec; hi: Vec; kw: number; /** The flame or the fuel itself. */ fuel: Set<number>; /** What it burns in or on. */ holds: Set<number>; /** Where its fuel goes in, its ash falls or its smoke goes out: right beside it whatever the drawing says. */ mouth: Set<number>; /** A piece says it's the fire. Otherwise this is where it would have to be. */ sure: boolean };

// ---- the pieces ----
export type Place = { box: { lo: Vec; hi: Vec }[]; /** Nine numbers a triangle, in the world, mm. */ tris: (i: number) => Float64Array };
const put = new WeakMap<Built, Place>();
export function placed(b: Built): Place {
  const had_ = put.get(b); if (had_) return had_; const pose = b.m.items.map((it) => { const l = b.rest[it.link]; return { R: times(l.turn, euler(it.turn)), t: turned(l.turn, it.at).map((v, k) => v + l.at[k]) as Vec }; }), had: Float64Array[] = [];
  const box = b.m.items.map((_, i) => { const { lo, hi } = b.bulk[i], { R, t } = pose[i], c = turned(R, [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2) as Vec), h = [0, 1, 2].map((k) => (hi[k] - lo[k]) / 2), e = [0, 1, 2].map((r) => Math.abs(R[r * 3]) * h[0] + Math.abs(R[r * 3 + 1]) * h[1] + Math.abs(R[r * 3 + 2]) * h[2]); return { lo: [0, 1, 2].map((k) => c[k] + t[k] - e[k]) as Vec, hi: [0, 1, 2].map((k) => c[k] + t[k] + e[k]) as Vec }; });
  const all: Place = { box, tris: (i) => (had[i] ??= (() => { const { R, t } = pose[i], n = b.shapes[i].reduce((a, s) => a + s.triangles.length, 0), out = new Float64Array(n * 3); let o = 0; for (const s of b.shapes[i]) for (let v = 0; v < s.triangles.length; v++) { const p = s.triangles[v] * 3, x = s.positions[p], y = s.positions[p + 1], z = s.positions[p + 2]; out[o++] = R[0] * x + R[1] * y + R[2] * z + t[0]; out[o++] = R[3] * x + R[4] * y + R[5] * z + t[1]; out[o++] = R[6] * x + R[7] * y + R[8] * z + t[2]; } return out; })()) }; put.set(b, all); return all;
}
/** The point of a shape that's nearest to `p`. */
export function nearest(T: Float64Array, p: Vec): { at: Vec; d: number } {
  let best = Infinity, at: Vec = [NaN, NaN, NaN]; for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, wx = p[0] - ax, wy = p[1] - ay, wz = p[2] - az, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, q = uu * vv - uv * uv; let s = q > 1e-12 ? (vv * wu - uv * wv) / q : -1, t = q > 1e-12 ? (uu * wv - uv * wu) / q : -1;
    if (s < 0 || t < 0 || s + t > 1) { let m = Infinity; const ways: [number, number][] = [[clamp(wu / (uu || 1), 0, 1), 0], [0, clamp(wv / (vv || 1), 0, 1)]], k = clamp(((wx - ux) * (vx - ux) + (wy - uy) * (vy - uy) + (wz - uz) * (vz - uz)) / (hypot(vx - ux, vy - uy, vz - uz) ** 2 || 1), 0, 1); ways.push([1 - k, k]); for (const [a, c] of ways) { const d = hypot(wx - ux * a - vx * c, wy - uy * a - vy * c, wz - uz * a - vz * c); if (d < m) { m = d; s = a; t = c; } } }
    const x = ax + ux * s + vx * t, y = ay + uy * s + vy * t, z = az + uz * s + vz * t, d = hypot(p[0] - x, p[1] - y, p[2] - z); if (d < best) { best = d; at = [x, y, z]; }
  } return { at, d: best };
}
/** Does a box lie anywhere on the way from one point to another? A quick look before the slow one. */
const crosses = (x: { lo: Vec; hi: Vec }, a: Vec, c: Vec): boolean => { let from = 0, to = 1; for (let k = 0; k < 3; k++) { const d = c[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < x.lo[k] || a[k] > x.hi[k]) return false; continue; } const p = (x.lo[k] - a[k]) / d, q = (x.hi[k] - a[k]) / d; from = max(from, min(p, q)); to = min(to, max(p, q)); if (from > to) return false; } return true; };
/** Does anything solid stand between two points? */
function between(T: Float64Array, a: Vec, c: Vec): boolean {
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; for (let i = 0; i < T.length; i += 9) { const ux = T[i + 3] - T[i], uy = T[i + 4] - T[i + 1], uz = T[i + 5] - T[i + 2], vx = T[i + 6] - T[i], vy = T[i + 7] - T[i + 1], vz = T[i + 8] - T[i + 2], px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, q = ux * px + uy * py + uz * pz; if (Math.abs(q) < 1e-9) continue; const wx = a[0] - T[i], wy = a[1] - T[i + 1], wz = a[2] - T[i + 2], s = (wx * px + wy * py + wz * pz) / q; if (s < 0 || s > 1) continue; const rx = wy * uz - wz * uy, ry = wz * ux - wx * uz, rz = wx * uy - wy * ux, t = (dx * rx + dy * ry + dz * rz) / q; if (t < 0 || s + t > 1) continue; const f = (vx * rx + vy * ry + vz * rz) / q; if (f > 0.02 && f < 0.98) return true; } return false;
}

// ---- the sums ----
const SB = 5.67e-11, /** Still air on an upright wall, W/m²K. This makes a 152 mm flue at 350 °C warm a wall 456 mm away to 100 °C, as measured (Lawson, Fox and Webster, in Technical Note 1205). */ STILL = 6, DULL = 0.9;
/** How warm something that lets no heat through gets, °C, with this much shining on it, kW/m². */
export function warmed(q: number): number { const a = ROOM + 273; let lo = 0, hi = 1500; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, T = a + m; if ((STILL * m) / 1000 + DULL * SB * (T ** 4 - a ** 4) > q) hi = m; else lo = m; } return ROOM + lo; }
/** The other way round: how much is shining on something that settles at this temperature, kW/m². */
export const flux = (c: number) => { const a = ROOM + 273, m = Math.max(0, c - ROOM); return (STILL * m) / 1000 + DULL * SB * ((a + m) ** 4 - a ** 4); };
/** Heat over a candle, kW/m², by mm above the wax: measured to 260 mm, and falling off as the square beyond. */
const OVER: [number, number][] = [[42, 145], [60, 105], [80, 88], [150, 30], [260, 10]];
export function overCandle(y: number): number { if (y <= OVER[0][0]) return OVER[0][1]; const last = OVER[OVER.length - 1]; if (y >= last[0]) return last[1] * (last[0] / y) ** 2; const k = OVER.findIndex((o) => o[0] >= y), [a, p] = OVER[k - 1], [c, q] = OVER[k], f = Math.log(y / a) / Math.log(c / a); return p * (q / p) ** f; }
/** How wide the fire is, m, and how high its flame stands, mm. */
const wide = (f: Fire) => 2 * sqrt(((f.hi[0] - f.lo[0]) * (f.hi[1] - f.lo[1])) / PI) / 1000, high = (f: Fire) => (f.kind === "candle" ? 42 : f.kind === "ember" ? 0 : max(30, 1000 * (0.235 * f.kw ** 0.4 - 1.02 * wide(f))));
/** Wood lights at once with this much shining on it, kW/m². Tests of piloted lighting put it at 10 to 13. */ const LIGHTS = 10;
export type Way = "in" | "over" | "beside" | "through";
/** How hot something gets at a point, °C, and why. `hid`: something that doesn't burn stands in between. */
export function hotAt(f: Fire, p: Vec, hid = false): { c: number; way: Way } {
  const K = FIRES[f.kind], side = [0, 1].map((k) => max(f.lo[k] - p[k], 0, p[k] - f.hi[k])), r = hypot(side[0], side[1]), up = p[2] - f.lo[2], L = high(f), far = hypot(r, max(f.lo[2] - p[2], 0, p[2] - f.hi[2])); if (far < 2) return { c: K.core, way: "in" };
  let c = ROOM, way: Way = "beside"; const hold = (x: number, w: Way) => { if (x > c) { c = x; way = w; } };
  if (up > 0 && r <= 8 + 0.15 * up) { if (f.kind === "candle") hold(min(K.core, warmed(overCandle(up) * (f.kw / 0.077))), "over"); else { const D = wide(f), z = max(0.02, up / 1000 + 1.02 * D - 0.083 * f.kw ** 0.4); hold(ROOM + min(K.core - ROOM, 25 * (f.kw * (1 - K.out)) ** (2 / 3) * z ** (-5 / 3)), "over"); } }
  // A naked flame leans over in the wind, by about its own height. Outdoors that goes on for hours. Over a candle it comes and goes, so there it only counts where it would light wood at once.
  const base = f.lo[2], z = clamp(p[2], base, base + max(L, f.hi[2] - f.lo[2])), R = 500 * wide(f), shines = (lean: number) => { const d = max(5, hypot(max(0, r + R - lean), p[2] - z)) / 1000; return min(60, (K.out * f.kw) / (4 * PI * d * d)); }, leant = f.kind === "forge" ? 0 : 0.5 * min(L, 150), still = f.kind === "candle" || f.kind === "ember"; if (!hid) { const g = shines(leant); hold(min(K.core, warmed(still ? shines(0) : g)), "beside"); if (still && g >= LIGHTS) hold(min(K.core, warmed(g)), "beside"); } return { c, way };
}
/** How fast heat dies away along a piece of metal, for each mm. Thin sheet and poor conductors lose it soonest. */
const CARRIES: Partial<Record<Mat, number>> = { steel: 50, stainless: 16, al: 200, extrusion: 200, copper: 390, brass: 115, pewter: 60 };
/** Dry packing that keeps an outer wall cool. */ const PACKED = /\b(ash|vermiculite|perlite|sand|rock ?wool|ceramic (wool|fibre|blanket)|insulation|refractory)\b/i;

// ---- what each material puts up with ----
/** These burn. */ export const BURNS = new Set<Mat>(["ply", "mdf", "pine", "softwood", "cedar", "oak", "walnut", "bamboo", "balsa", "cork", "cardboard", "card", "paper", "mache", "canvas", "cotton", "felt", "fleece", "leather", "yarn", "rope"]);
/** What a fire does to the rest, where that isn't the strength limit in the shop's table. °C, from the material library's own rows, less some room. */
const STANDS: Partial<Record<Mat, [number, string]>> = { steel: [950, "burns away"], stainless: [1000, "burns away"], al: [400, "sags, and melts at about 600"], extrusion: [400, "sags, and melts at about 600"], copper: [800, "melts"], brass: [600, "gives off zinc fumes"], pewter: [150, "melts"], concrete: [300, "cracks and spits"], stone: [400, "can split or burst"], glass: [90, "cracks"], plaster: [100, "crumbles"], clay: [1000, "melts"], porcelain: [1100, "melts"], firebrick: [1300, "melts"] };
/** Dry fillings and kiln stuff that a fire can't hurt, whatever the drawing says they're made of. */ const INERT = /\b(wood ash|ashes|ash (filling|layer|bed|packing)|vermiculite|perlite|sand|gravel|lava rocks?|rock ?wool|mineral wool|ceramic (wool|fib(re|er)|blanket)|refractory|fire ?-?(cement|clay|bricks?)|kiln shel(f|ves))\b/i, /** Fills the joints of a brick fireplace, behind the faces of the bricks. */ JOINTS = /\b(mortar|grout|render)\b/i;
export type Takes = { c: number; does: string; burns: boolean };
/** How hot a material may get near a fire, °C, and what goes wrong past that. */
export const takes = (mat: Mat, name = ""): Takes => (INERT.test(name) ? { c: 1100, does: "melts", burns: false } : JOINTS.test(name) ? { c: 600, does: "crumbles", burns: false } : BURNS.has(mat) ? { c: 100, does: "chars, then burns", burns: true } : mat === "glass" && /heat ?-?proof|oven|stove|boro|pyrex|candle|tea ?light|lamp glass|chimney/i.test(name) ? { c: 400, does: "cracks", burns: false } : { c: STANDS[mat]?.[0] ?? STUFF[mat].hot, does: STANDS[mat]?.[1] ?? "goes soft", burns: false });

// ---- finding it ----
/** The fire itself, or what's burnt, when it's a piece: "Dry sticks, thumb thick", "Tea light in a metal cup". */
const FUEL = /\b(fires?|flames?|embers?|coals?|charcoal|briquettes?|sticks|twigs|logs|firewood|kindling|(burning |fuel )wood|(wood |fuel )pellets|candles?|tea ?-?lights?|votives?|tapers?|wicks?|incense( (sticks?|cones?))?|joss sticks?|(gel |solid )?fuel|sterno)$/;
/** What it burns in or on. */
const HEARTH = /\b((fire|burn(er|ing)?|combustion|charcoal|coal|ember|flame|inner)[ -]?(box|bowl|grate|basket|pit|pot|pan|ring|chamber|tray|tube|tin|can|cup|plate|bed|barrel|drum|container|support)|grate|hearth|crucible|brazier|burners?|fire ?place)$/, /** Its fuel goes in here, its ash falls here, or its smoke goes out this way. */ FEED = /\b((fuel|wood|stick|twig|feed|ash|log|pellet)[ -]?(box|tray|tube|tin|can|chamber|door|drawer|shelf|magazine|hopper|chute|port|inlet|opening|feed|pan|slot|rest|holder|support|bed)|feeder|flue|chimney)$/;
const DOES = /\b(holds?|carr(y|ies)|keeps?|contains?|supports?|catch(es)?)\b.{0,40}\b(fire|flames?|burning|embers?|coals?|charcoal|fuel|firewood|sticks|twigs)\b|\bwhere the (fire|wood|fuel|charcoal) (is|burns|goes|sits)\b/, BARE = /\b(led|electric|flameless|battery|fake|artificial|glowing|paper|felt)\b/;
/** What a piece is called, without "in a metal cup" or ", thumb thick". */
export const called = (name: string) => name.toLowerCase().replace(/[‐‑–—]/g, "-").replace(/\(.*?\)/g, "").split(/,| (?:in|on|with|for|of|from|to|under|over|that|which) /)[0].replace(/\s+\d+$/, "").trim();
/** Is it a candle or its wax, rather than a holder? */ export const isCandle = (name: string) => /\b(candles?|tea ?-?lights?|votives?|tapers?)$/.test(called(name)) && !BARE.test(name.toLowerCase());
const KIND: [RegExp, FireKind][] = [[/\b(charcoal|briquettes?|coals?)\b/, "charcoal"], [/\b(wood|sticks?|twigs?|logs?|pellets?|kindling|firewood|leaves)\b/, "wood"], [/\b(alcohol|spirit|meths|ethanol|gel fuel|sterno|penny stove|soda[- ]can stove|beer[- ]can stove)\b/, "spirit"], [/\b(gas|propane|butane|bunsen|blow ?-?torch)\b/, "gas"]];

/** Every fire in a thing. `heard` is which uses its words speak of, `said` all the words about it, `does` what each piece does. */
export function firesIn(b: Built, pl: Place, heard: Partial<Record<UseId, { said: string; is: boolean }>>, said: string, does: (i: number) => string): Fire[] {
  const { items } = b.m, out: Fire[] = [], cap = items.map((i) => called(i.name)), hollow = (i: number) => { const { lo, hi } = pl.box[i], v = (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]); return b.bulk[i].volume < 0.5 * v; }, all = (re: RegExp, not?: RegExp) => cap.flatMap((n, i) => (re.test(n) && !BARE.test(items[i].name.toLowerCase()) && !not?.test(items[i].name.toLowerCase()) ? [i] : [])), hull = (l: number[]) => ({ lo: [0, 1, 2].map((k) => min(...l.map((i) => pl.box[i].lo[k]))) as Vec, hi: [0, 1, 2].map((k) => max(...l.map((i) => pl.box[i].hi[k]))) as Vec }), low = said.toLowerCase(), cold = /\b(led|flameless|battery|electric)\b/.test(low);
  // Candles: a small flame on top of each one's wax.
  const wax = items.flatMap((it, i) => (isCandle(it.name) ? [i] : []));
  for (const i of wax) { const { lo, hi } = pl.box[i], x = (lo[0] + hi[0]) / 2, y = (lo[1] + hi[1]) / 2, w = max(hi[0] - lo[0], hi[1] - lo[1]); out.push({ kind: "candle", lo: [x - 5, y - 5, hi[2]], hi: [x + 5, y + 5, hi[2] + 42], kw: w > 34 && hi[2] - lo[2] < 26 ? 0.045 : 0.077, fuel: new Set([i]), holds: new Set(), mouth: new Set(), sure: true }); }
  const real = (id: UseId) => !!heard[id] && (heard[id]!.is || !cold), kind: FireKind = heard.forge?.is ? "forge" : (KIND.find(([re]) => re.test(low))?.[1] ?? (heard.burner && !heard.fire ? "gas" : "wood"));
  const fuel = all(FUEL, /\b(candle|tea ?-?light|votive|taper|starter|proof)/).filter((i) => !wax.includes(i) && !/wick$/.test(cap[i])), hearth = all(HEARTH), feed = all(FEED), says = items.flatMap((_, i) => (DOES.test(does(i).toLowerCase()) && !hearth.includes(i) && !feed.includes(i) && !fuel.includes(i) && !wax.includes(i) ? [i] : [])), any = real("fire") || real("forge") || real("burner") || real("pooled");
  if (!any && !fuel.length && !(hearth.length && (heard.fire || heard.burner || heard.forge))) {
    // Something for a candle that isn't drawn. It stands in whatever is most like a candle's cup, or on top if nothing is, and its flame ends up just above that when it's burnt down.
    if (wax.length || !heard.candle?.is || cold) return out; const like = (i: number) => (items[i].how === "buy" && !items[i].mat ? 0 : /\b(candle|tea ?-?light|votive|taper)\b.*\b(cup|socket|holder|spike|dish|plate|jar|glass|seat|ring)$/.test(cap[i]) ? 5 : /\b(cup|socket|spike|saucer|jar)$/.test(cap[i]) ? 4 : /\b(dish|glass|bowl|holder)$/.test(cap[i]) ? 3 : 1), best = max(...items.map((_, i) => like(i))), top = max(...items.flatMap((_, i) => (like(i) === best ? [pl.box[i].hi[2]] : [])));
    for (const i of items.flatMap((_, j) => (like(j) === best && (best > 1 || pl.box[j].hi[2] > top - 1) ? [j] : [])).slice(0, 12)) { const { lo, hi } = pl.box[i], x = (lo[0] + hi[0]) / 2, y = (lo[1] + hi[1]) / 2, z = hollow(i) ? min(hi[2], lo[2] + 25) : hi[2] + 5; out.push({ kind: "candle", lo: [x - 5, y - 5, z], hi: [x + 5, y + 5, z + 42], kw: 0.077, fuel: new Set(), holds: new Set([i]), mouth: new Set(), sure: false }); } return out; }
  const main = hearth.length ? hearth : says.length ? says : feed.filter((i) => /(chamber|box|can|tin|tray)$/.test(cap[i])), put = (l: Vec, h: Vec, holds: number[], sure: boolean) => { const a = ((h[0] - l[0]) * (h[1] - l[1])) / 1e6; out.push({ kind, lo: l, hi: h, kw: FIRES[kind].kw(a), fuel: new Set(fuel), holds: new Set(holds), mouth: new Set(feed.filter((i) => !holds.includes(i))), sure }); };
  if (fuel.length) { const q = hull(fuel), flame = fuel.filter((i) => /fire|flame/.test(cap[i])), z = flame.length ? hull(flame) : q; put(z.lo, z.hi, [...hearth, ...says], true); return out; }
  if (main.length) {
    // On a grate the fire lies on top; in a box or a bowl it fills the inside.
    const grate = main.find((i) => { const { lo, hi } = pl.box[i]; return hi[2] - lo[2] < 0.3 * min(hi[0] - lo[0], hi[1] - lo[1]); }), i = grate ?? main.reduce((a, c) => (b.bulk[c].volume > 0 && (pl.box[c].hi[0] - pl.box[c].lo[0]) * (pl.box[c].hi[1] - pl.box[c].lo[1]) > (pl.box[a].hi[0] - pl.box[a].lo[0]) * (pl.box[a].hi[1] - pl.box[a].lo[1]) ? c : a), main[0]), { lo, hi } = pl.box[i], w = min(hi[0] - lo[0], hi[1] - lo[1]), s = 0.06 * w;
    if (grate !== undefined) put([lo[0] + s, lo[1] + s, hi[2]], [hi[0] - s, hi[1] - s, hi[2] + 0.4 * w], main, true); else { const tall = hi[2] - lo[2]; put([lo[0] + s, lo[1] + s, lo[2] + min(6, 0.1 * tall)], [hi[0] - s, hi[1] - s, lo[2] + max(0.4 * tall, min(tall, 0.6 * w))], main, true); } return out;
  }
  // Nobody says where: the biggest hollow piece, or the middle of it all.
  const free = items.flatMap((it, i) => (!it.own && it.how !== "buy" ? [i] : [])), big = free.filter(hollow).sort((a, c) => { const v = (i: number) => { const { lo, hi } = pl.box[i]; return (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]); }; return v(c) - v(a); })[0]; if (big === undefined && !free.length) return out;
  const q = big !== undefined ? pl.box[big] : hull(free), s = 0.1 * min(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1]), tall = q.hi[2] - q.lo[2]; put([q.lo[0] + s, q.lo[1] + s, q.lo[2] + 0.1 * tall], [q.hi[0] - s, q.hi[1] - s, q.lo[2] + 0.6 * tall], big !== undefined ? [big] : [], false); return out;
}

/** How hot one piece gets. */
export type Warm = { i: number; mat: Mat; c: number; way: Way; /** Which fire. */ f: number; takes: Takes; /** How far it is from the fire now, mm. */ off: number; /** How much further out it would be fine, mm. Nothing if moving won't do it. */ more?: number; /** The metal it's hot through. */ by?: number };
/** Goes round every piece and works out how hot it gets, hottest for what it can take first. */
export function warmth(b: Built, pl: Place, fires: Fire[]): Warm[] {
  const { items } = b.m, out: Warm[] = [], solid = items.flatMap((it, i) => (it.mat && !takes(it.mat, it.name).burns && takes(it.mat, it.name).c >= 300 ? [i] : [])); if (!fires.length) return out; const boxFar = (i: number, f: Fire) => hypot(...[0, 1, 2].map((k) => max(pl.box[i].lo[k] - f.hi[k], 0, f.lo[k] - pl.box[i].hi[k])));
  fires.forEach((f, n) => {
    const K = FIRES[f.kind], reach = 1000 * max(0.6, sqrt((K.out * f.kw) / (4 * PI * 0.35))), mid: Vec = [(f.lo[0] + f.hi[0]) / 2, (f.lo[1] + f.hi[1]) / 2, (f.lo[2] + f.hi[2]) / 2], L = high(f), probes: Vec[] = [mid, [mid[0], mid[1], f.lo[2]], [mid[0], mid[1], f.hi[2]], ...[0, 25, 60, 120, 240, 480, 960, 1900].map((d): Vec => [mid[0], mid[1], f.hi[2] + d]), ...[[f.lo[0], mid[1]], [f.hi[0], mid[1]], [mid[0], f.lo[1]], [mid[0], f.hi[1]]].map(([x, y]): Vec => [x, y, mid[2]])], axis = (p: Vec): Vec => [mid[0], mid[1], clamp(p[2], f.lo[2] + 1, f.lo[2] + max(2, L, f.hi[2] - f.lo[2]))];
    /** Hottest spot on a piece by air and light, and where. */
    const look = (i: number, walls: number[]) => { const T = pl.tris(i); let best = { c: ROOM, way: "beside" as Way, at: mid, d: Infinity }; for (const p of probes) { const q = nearest(T, p); if (!Number.isFinite(q.d)) continue; const a = axis(q.at), hid = walls.some((w) => w !== i && crosses(pl.box[w], a, q.at) && between(pl.tris(w), a, q.at)) || (f.kind === "candle" && /* in the shadow of its own wax */ [...f.fuel].some((w) => between(pl.tris(w), a, q.at))), h = hotAt(f, q.at, hid), off = hypot(...[0, 1, 2].map((k) => max(f.lo[k] - q.at[k], 0, q.at[k] - f.hi[k]))); if (h.c > best.c) best = { ...h, at: q.at, d: off }; else if (best.c === ROOM && off < best.d) best = { ...best, at: q.at, d: off }; } return best; };
    // The metal, brick and glass round it first: they get hot, and pass it on.
    const near = solid.filter((i) => boxFar(i, f) < reach && !f.fuel.has(i)), packed = items.some((it) => PACKED.test(it.name)), skins = near.map((i) => { const s = look(i, near), touching = f.holds.has(i) || s.d < 4, c = touching ? (s.way === "in" || (f.holds.has(i) && f.kind !== "candle" && f.kind !== "ember") ? max(s.d < 4 && f.holds.has(i) ? 0.95 * K.core : K.wall, K.wall) : K.wall) : packed && s.c < K.core * 0.5 ? min(s.c, 160) : s.c; return { i, c, at: s.at, d: s.d, way: touching ? ("in" as Way) : s.way }; });
    // Then metal through metal, two joints along.
    const die = (i: number) => { const it = items[i], k = (it.mat && CARRIES[it.mat]) ?? 1, t = clamp((2 * b.bulk[i].volume) / max(1, b.bulk[i].area), 0.3, 20) / 1000; return sqrt((2 * 25) / (k * t)) / 1000; }, passes = (s: (typeof skins)[number], p: Vec) => ROOM + (s.c - ROOM) * exp(-die(s.i) * max(0, hypot(p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]) - 5));
    const joins = (i: number, j: number) => [0, 1, 2].every((k) => pl.box[i].lo[k] < pl.box[j].hi[k] + 1 && pl.box[j].lo[k] < pl.box[i].hi[k] + 1), meet = (i: number, s: (typeof skins)[number]): Vec | undefined => { if (!joins(i, s.i)) return undefined; const T = pl.tris(i), S = pl.tris(s.i); let p = nearest(T, s.at), q = nearest(S, p.at); for (let k = 0; k < 8 && q.d > 0.8; k++) { p = nearest(T, q.at); q = nearest(S, p.at); } return q.d <= 1.2 ? p.at : undefined; };
    for (let go = 0; go < 2; go++) for (const s of skins) for (const o of skins) { if (o === s || o.c <= s.c) continue; const at = meet(s.i, o); if (!at) continue; const c = passes(o, at); if (c > s.c) { s.c = c; s.at = at; s.way = "through"; } }
    items.forEach((it, i) => {
      if (!it.mat || f.fuel.has(i) || (it.own && it.how === "buy") || (f.kind === "candle" && (isCandle(it.name) || f.holds.has(i)))) return; const t = takes(it.mat, it.name), skin = skins.find((s) => s.i === i); if (skin) { out.push({ i, mat: it.mat, c: skin.c, way: skin.way, f: n, takes: t, off: max(0, skin.d) }); return; }
      let c = ROOM, way: Way = "beside", at: Vec | undefined, off = Infinity, by: number | undefined, hidden = false; const hots: ((d: number, u: Vec) => number)[] = [], along = (p: Vec, u: Vec, d: number): Vec => [p[0] + u[0] * d, p[1] + u[1] * d, p[2] + u[2] * d]; if (f.holds.has(i) && f.kind !== "candle") { c = K.core; way = "in"; off = 0; } else if (boxFar(i, f) < reach) { const s = look(i, near); c = s.c; way = s.way; at = s.at; off = s.d; if (s.c > ROOM + 5) hots.push((d, u) => hotAt(f, along(s.at, u, d), hidden).c); hidden = near.some((w) => w !== i && crosses(pl.box[w], axis(s.at), s.at) && between(pl.tris(w), axis(s.at), s.at)); }
      // Flames lick out of the mouth, and embers fall there.
      if (f.mouth.has(i) && c < K.wall && boxFar(i, f) < 120) { c = K.wall; way = "beside"; at = undefined; off = boxFar(i, f); }
      for (const s of skins) { if (s.c < 60) continue; const R = max(20, 500 * wide(f)), glows = (d: number) => warmed((DULL * SB * ((s.c + 273) ** 4 - (ROOM + 273) ** 4) * (R * R)) / (R * R + d * d)), m = meet(i, s); if (m) { const q = passes(s, m), g = hypot(m[0] - s.at[0], m[1] - s.at[1], m[2] - s.at[2]); hots.push((d) => ROOM + (s.c - ROOM) * exp(-die(s.i) * (g + d))); if (q > c) { c = q; way = "through"; by = s.i; at = m; } } else { const g = nearest(pl.tris(i), s.at); if (g.d < 3 * R + 200) { const w = glows(g.d); hots.push((d, u) => { const p = along(g.at, u, d); return glows(hypot(p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2])); }); if (w > c) { c = w; way = "beside"; by = s.i; at = g.at; } } } }
      const w: Warm = { i, mat: it.mat, c, way, f: n, takes: t, off, by }; if (c >= t.c && way !== "in" && at) {
        // Sideways, away from the heat, or straight up if it's over it.
        const from = by !== undefined ? skins.find((x) => x.i === by)!.at : axis(at), x = at[0] - from[0], y = at[1] - from[1], flat = hypot(x, y), u: Vec = way === "over" ? [0, 0, 1] : flat > 1 ? [x / flat, y / flat, 0] : [0, 0, at[2] < from[2] ? -1 : 1], cool = (d: number) => max(ROOM, ...hots.map((h) => h(d, u))); let lo = 0, hi = 2000; if (cool(hi) < t.c - 5) { for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (cool(m) < t.c - 5) hi = m; else lo = m; } w.more = Math.ceil(hi / 5) * 5; } }
      out.push(w);
    });
  });
  // Each piece once, at its worst.
  const worst = new Map<number, Warm>(); for (const w of out) { const had = worst.get(w.i); if (!had || w.c > had.c) worst.set(w.i, w); } return [...worst.values()].sort((p, q) => q.c / q.takes.c - p.c / p.takes.c);
}
