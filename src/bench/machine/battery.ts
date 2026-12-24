// The removable battery of a drone, part by part: its cells, the board that looks after them, the case, the latch and a plug that finds its own way in. Also the half that stays in the drone.
// Small ones slide in from the back until two hooks click. Big ones drop into a dock on top and two levers pull them down.
import { finding, type Finding } from "../lab/finding";
import type { Vec } from "../sim/engine";
import { CHEMS, packPart, type Pack } from "./airparts";
import type { Bit, Item, Maker } from "./model";
import { G } from "./power";
import { bit, metal, type Bought } from "./shelf";
import { box, cut, hull, join, rod, type Solid } from "./solid";
import { STUFF } from "./stuff";

const K = "#1b1c1e", r1 = (v: number) => Math.round(v * 10) / 10, pair = [1, -1], NYLON = STUFF.nylon.rho * 1e-9;
const part = (type: string, name: string, kg: number, price: number, bits: Bit[], o: Partial<Bought> = {}): Bought => ({ type, name, kg, price, bits, search: name, ...o });

/** Battery plugs: amps for good, then width, height and depth of one half, mm, and its weight, g. They stand 4.6 times as much for ten seconds. Sizes nominal. */
const PLUGS: [amps: number, name: string, w: number, h: number, deep: number, g: number][] = [[15, "XT30", 10.5, 5.5, 8, 0.9], [30, "XT60", 16, 8.2, 9, 3], [45, "XT90", 21, 10.6, 11, 6], [60, "XT120", 27, 13, 13, 12], [75, "AS150", 31, 15, 15, 18], [150, "AS300", 40, 20, 18, 45]];
/** What the thickest wire each one takes can stand for ten seconds, A. */
const CUPS: Record<string, number> = { XT60: 100, XT90: 100, XT120: 160, AS150: 160, AS300: 190 };
/** The least plug that carries this for a whole flight, and this for ten seconds. Past the biggest plug there is, it's a pair of sprung blades with the cables bolted on. Those are made to order, so their size is a guess. */
export const plugFor = (usual: number, peak: number): (typeof PLUGS)[number] => { const got = PLUGS.find(([a, n]) => usual <= a && peak <= Math.min(a * 4.6, CUPS[n] ?? 1e9)); if (got) return got; const a = Math.ceil(Math.max(usual, peak / 4.6) / 50) * 50; return [a, `${a} A blade`, Math.round(44 + a * 0.05), Math.round(18 + a * 0.02), 24, Math.round(50 + a * 0.28)]; };

export type Cart = { p: Pack; /** Slides in, or drops in from above. */ slides: boolean; /** One whole battery, without its handle or its latch, mm. */ size: Vec; core: Vec; /** Walls of its case, mm. */ t: number; plug: (typeof PLUGS)[number]; /** Of one, kg: all of it, and its cells alone. */ kg: number; cells: number; /** How far the plug end and the board end reach past the cells, mm. */ ends: [number, number]; handle: number };
/** How hard cells of each kind pack: kg a litre, and the shape a block of them has. */
const BLOCK: Record<Pack["chem"], { rho: number; shape: (cells: number) => Vec }> = { sprint: { rho: 1.95, shape: () => [2.6, 1, 0.9] }, pouch: { rho: 2.35, shape: (n) => [1.95, 1, n <= 2 ? 0.44 : 0.66] }, round: { rho: 1.9, shape: () => [1.7, 1, 1] }, solid: { rho: 2.2, shape: () => [2.1, 1.45, 1] }, farm: { rho: 2.05, shape: () => [1.62, 1, 1.25] } };
/** Hooks on a small one's sides, mm: how thick, how far they catch, how long, and the room they need beside the case. */
const HOOK = { t: 1.2, out: 1.2, long: 20, gap: 1.6 }; export const SIDE = HOOK.gap + HOOK.t + 0.4;
/** How far the bending stretches the hook's skin as it goes in: 3 t y / 2 L². Printed nylon stands about 2% again and again. */
export const hookStrain = (1.5 * HOOK.t * HOOK.out) / HOOK.long ** 2;

/** Sizes one battery from the outside in. A semi-solid pack is sold bare, so its case comes on top. The other kinds are counted with theirs, as makers do. */
export function cartOf(p: Pack, slides: boolean, amps: { usual: number; peak: number }): Cart {
  const c = CHEMS[p.chem], whole = p.wh / c.whkg / p.count, t = slides ? (p.cells <= 2 ? 0.8 : 1.2) : Math.round(Math.min(2.6, 1.45 + 0.09 * whole) * 10) / 10 /* a heavier one gets thicker walls, because it's dropped harder */, plug = plugFor(amps.usual / p.count, amps.peak / p.count), board = boardKg(p), handle = slides || whole < 1.2 ? 0 : 30, bare = p.chem === "solid", n = p.cells * Math.round(p.ah / 4.8);
  let cells = whole * 0.85, core: Vec = [0, 0, 0], size: Vec = core, skin = 0; const ends: [number, number] = slides ? [plug[4] + 1.5, 10] : [plug[4] * 2 + 3, 13]; // a big one's plug sits up inside its case, so nothing can short it
  for (let i = 0; i < 6; i++) {
    if (p.chem === "round") { const rows = n <= 6 ? 1 : n <= 24 ? 2 : 3, per = Math.ceil(n / rows), high = per <= 6 ? 2 : per <= 24 ? 3 : 4; /* low and wide, like the drone */ core = [rows * 71, Math.ceil(per / high) * 21.6, high * 21.6]; }
    else { const { rho, shape } = BLOCK[p.chem], s = shape(p.cells), k = Math.cbrt((cells / rho) * 1e6 / (s[0] * s[1] * s[2])); core = s.map((x) => r1(x * k)) as Vec; }
    const inner = core.map((v) => v + (slides ? 0.9 : 2)) as Vec; size = (slides ? [inner[0] + ends[0] + ends[1] + t, inner[1] + t * 2, inner[2] + t * 2] : [inner[0] + t * 2, inner[1] + t * 2, inner[2] + ends[0] + ends[1] + t + 3]).map(r1) as Vec;
    const [l, w, h] = size; skin = 2 * (l * w + l * h + w * h) * t * NYLON * 0.94 + (handle ? 0.05 : 0.0008) + (plug[5] + 0.3) / 1000 + board; cells = bare ? whole : Math.max(whole * 0.6, whole - skin);
  }
  return { p, slides, size, core, t, plug, kg: cells + skin, cells, ends, handle };
}
/** The board that keeps the cells level, counts what goes in and out, and cuts them off when something's wrong. */
const boardKg = (p: Pack) => (p.chem === "pouch" || p.chem === "sprint" ? 0.0012 + p.cells * 0.0004 : 0.03 + (p.cells * p.ah * p.count) / p.count * 0.00018);

const cellsOf = (c: Cart): Bought => { const { p, core: [l, w, h] } = c, pack = packPart({ ...p, count: 1, wh: p.wh / p.count, kg: c.cells }, K), n = p.cells, name = `${p.cells}S${p.chem === "round" ? `${Math.round(p.ah / 4.8)}P` : ""} ${p.ah < 12 ? `${Math.round(p.ah * 1000)} mAh` : `${r1(p.ah)} Ah`} cell block, ${CHEMS[p.chem].name.replace(" pack", "").replace("fast-charging smart", "fast-charging")}`; let bits: Bit[];
  if (p.chem === "round") { const all = p.cells * Math.round(p.ah / 4.8), rows = Math.round(l / 71), high = Math.round(h / 21.6), wide = Math.round(w / 21.6), l2: Solid[] = []; for (let a = 0; a < rows; a++) for (let b = 0; b < wide; b++) for (let q = 0; q < high; q++) if (l2.length < all) l2.push(rod(10.5, 70, "x", [(a - (rows - 1) / 2) * 71, (b - (wide - 1) / 2) * 21.6, (q - (high - 1) / 2) * 21.6], 20)); bits = [bit(join(...l2), "#2f6f8f")]; }
  else { const flat = c.slides, d = (flat ? h : w) / n; bits = [bit(join(...Array.from({ length: n }, (_, i) => { const at = (i - (n - 1) / 2) * d; return flat ? box(l, w, d - 0.25, [0, 0, at], Math.min(1.4, d * 0.3)) : box(l, d - 0.4, h, [0, at, 0], Math.min(2, d * 0.2)); })), "#8f9498", "metal"), bit(flat ? box(l * 0.3, w + 0.3, h + 0.3) : box(l * 0.3, w + 0.8, h + 0.6), "#d9a441")]; }
  return { ...pack, name, kg: c.cells, bits, size: `${c.core.map(Math.round).join(" × ")} mm`, search: `${p.cells}S ${Math.round(p.ah * 1000)}mAh ${p.chem === "round" ? "21700 li-ion pack" : p.chem === "solid" ? "semi solid state battery" : p.chem === "farm" ? "agricultural drone lipo" : p.chem === "sprint" ? "45C lipo" : "high voltage lipo, slim"}`, fix: "a strip of foam at each end", note: `${p.chem === "pouch" ? "The lightest cells there are. Shops mostly sell heavier ones, so weigh yours." : "Buy the cells joined up already."} Never solder to a bare cell` }; };
/** How long the board in a big one is, mm. It stops short of the four posts the lid screws into, and the lid's window for the lights goes by it too. */
const boardLong = (c: Cart) => Math.min(c.core[0] - 16, 120);
const boardOf = (c: Cart): Bought => { const { p, slides, core: [, w, h] } = c, lights = slides ? w * 0.5 : 44, W = slides ? w - 1 : boardLong(c), H = slides ? h - 1 : Math.min(w - 4, 70), amps = Math.ceil((p.burst / p.count) / 5) * 5, dots = Array.from({ length: 4 }, (_, i) => (i - 1.5) * lights / 5);
  const bits: Bit[] = slides ? [bit(box(1.2, W, H), "#1f5a7a"), bit(box(1.4, W * 0.5, H * 0.5, [1.3, 0, 0]), K), { s: join(...dots.map((y) => box(1.6, 1.4, 1.4, [-1.2, y, H * 0.18]))), c: "#7dff9b", shine: "glow" }] : [bit(box(W, H, 1.6), "#1f5a7a"), bit(box(W * 0.6, H * 0.5, 4, [0, 0, -2.8]), "#2a2c2f", "metal"), { s: join(...dots.map((y) => rod(1.6, 5, "z", [W * 0.36, y, 3.2]))), c: "#7dff9b", shine: "glow" }];
  return part(`batt-board-${p.cells}s-${amps}`, `Battery board for ${p.cells} cells in a row, ${amps} A: keeps them level, counts the charge and cuts off when something's wrong`, boardKg(p), 9 + p.cells * 2 + amps * 0.18, bits, { size: slides ? `${Math.round(W)} × ${Math.round(H)} × 3 mm` : `${Math.round(W)} × ${Math.round(H)} × 9 mm`, search: `smart BMS ${p.cells}S ${amps}A ${slides ? "SMBus" : "CAN"} LED fuel gauge`, note: `It has to talk ${slides ? "SMBus" : "DroneCAN"}, or the drone can't read how full it is` }); };
/** One half of the plug, its open face at x = 0 and its body behind it. Beside the two power pins there are four small contacts for data. */
const half = (c: Cart, male: boolean): Bought => { const [amps, name, w, h, deep, g] = c.plug, s = male ? 1 : -1; return part(`batt-${male ? "socket" : "plug"}-${name.toLowerCase().replace(/ /g, "-")}`, `${name} ${male ? "battery socket for the drone" : "battery plug"}, to fix to a panel, with four data contacts`, (g + 0.3) / 1000, 2 + amps * 0.06, [bit(box(deep, w, h, [(s * deep) / 2, 0, 0], 0.8), "#dcae22"), bit(box(4, 7, 3, [s * 2, w / 2 + 4.2, 0]), K), metal(join(...pair.map((k) => rod(h * 0.24, 1.2, "x", [s * 0.55, k * w * 0.25, 0]))), "#c9a24a")], { size: `${r1(w + 8)} × ${r1(h)} × ${deep} mm`, search: `${name} panel mount connector ${male ? "male" : "female"}`, fix: male ? "its two screws, left a little loose so it can find its place" : "its two screws" }); };

export type Fitted = { cells: Item; board: Item; plug: Item; socket: Item; keys: string[] };
/** Puts a small one in the back of a body: its tail at `x`, standing on `z`. The bracket for the drone's half stands on the same floor. */
export function slideIn(m: Maker, link: number, c: Cart, x: number, z: number, color: string): Fitted {
  const [l, w, h] = c.size, t = c.t, mid = x + l / 2, zc = z + h / 2, x0 = -l / 2, [, , pw, ph, deep] = c.plug, up = Math.min(h * 0.6, 8), root = x0 + 3 + HOOK.long + 2;
  const cells = m.buy(link, cellsOf(c), [x + c.ends[1] + 0.3 + c.core[0] / 2, 0, zc]), board = m.buy(link, boardOf(c), [x + 7, 0, zc]), plug = m.buy(link, half(c, false), [x + l, 0, zc]);
  const arms = pair.flatMap((k) => { const y = k * (w / 2 + HOOK.gap + HOOK.t / 2); return [box(root - x0 + 5, HOOK.t, up, [(root + x0 - 5) / 2, y, 0]), box(4, HOOK.gap + HOOK.t + 0.4, up, [root - 2, k * (w / 2 + (HOOK.gap + HOOK.t) / 2 - 0.2), 0]), hull(box(2.6, 0.2, up - 1, [x0 + 7, y + k * HOOK.t * 0.5, 0]), box(0.6, HOOK.out * 2, up - 1, [x0 + 6, y + k * HOOK.t * 0.5, 0])), box(1.6, HOOK.t + 1.2, up, [x0 - 4.2, y + k * 0.3, 0])]; });
  const case1 = m.made(link, "batt-case", "Battery case", join(cut(box(l - 3, w, h, [1.5, 0, 0], Math.min(1.6, t * 1.5)), box(l - 3, w - t * 2, h - t * 2, [1.5 - t, 0, 0]), box(30, pw + 0.4, ph + 0.4, [-x0, 0, 0]), box(30, 7.4, 3.4, [-x0, pw / 2 + 4.2, 0])), ...arms), "nylon", { at: [mid, 0, zc], fill: 1, color: K, note: "Squeeze the two tabs at the back to let it go" });
  const lights = c.core[1] * 0.5, dots = [0, 1, 2, 3].map((i) => (i - 1.5) * lights / 5), cap = m.made(link, "batt-cap", "Battery end cap", cut(join(box(3, w + 0.6, h, [x0 + 1.5, 0, 0], 0.8), cut(box(3.4, w - t * 2 - 0.3, h - t * 2 - 0.3, [x0 + 4, 0, 0]), box(5, w - t * 2 - 2.4, h - t * 2 - 2.4, [x0 + 4.6, 0, 0]))), ...dots.map((y) => box(9, 1.9, 1.9, [x0 + 2, y, (c.core[2] - 1) * 0.18])), rod(1.6, 9, "x", [x0 + 2, dots[3] + 4.4, (c.core[2] - 1) * 0.18])), "nylon", { at: [mid, 0, zc], fill: 1, color, note: "Glue it on last" });
  const sx = x + l + 0.3, socket = m.buy(link, half(c, true), [sx, 0, zc]), wide = pw + 19, dock = m.made(link, "batt-dock", "Bracket for the battery socket", cut(join(box(11, wide, 3, [5.5, 0, 1.5]), box(2.4, wide, h / 2 + ph / 2 + 3, [deep + 1.2, 0, (h / 2 + ph / 2 + 3) / 2]), box(deep + 2.4 - 10.9 > 0 ? deep - 8.4 : 0.2, wide, 3, [11 + Math.max(0.1, deep - 8.4) / 2 - 0.05, 0, 1.5])), box(9, pw * 0.72, ph * 0.72, [deep + 1, 0, h / 2]), box(9, 5, 2.2, [deep + 1, pw / 2 + 4.2, h / 2]), ...pair.map((k) => rod(0.85, 9, "z", [5, k * (wide / 2 - 3.5), 0], 12))), "nylon", { at: [sx, 0, z], fill: 1 });
  return { cells, board, plug, socket, keys: [cells, board, plug, case1, cap, socket, dock].map((i) => i.key) };
}
/** What a small one's body has to have cut out of it: the way in, a catch for each hook, and holes under the socket's bracket. */
export const wayIn = (c: Cart, x: number, z: number): Solid[] => { const [l, w, h] = c.size, W = w + SIDE * 2, up = Math.min(h * 0.6, 8) + 0.8; return [box(62, W, h + 0.8, [x, 0, z + h / 2 + 0.4]), ...pair.map((k) => box(4.4, HOOK.out * 2 + 1.2, up, [x + 7.2, k * (W / 2), z + h / 2])), ...pair.map((k) => rod(1.15, 20, "z", [x + l + 5.3, k * ((c.plug[2] + 19) / 2 - 3.5), z], 12))]; };
/** Room the drone's half takes in front of the battery, mm. */
export const mouth = (c: Cart) => c.plug[4] + 3.6;

// ---- the kind that drops in from above ----
/** The dock's floor and the wall round it, mm, and the room a lever takes at each end. */
export const DOCK = { floor: 5, wall: 2.6, tall: 16, lever: 14 }, trayW = (c: Cart) => c.size[1] + DOCK.wall * 2 + 1;
/** Draw latches come rated for so many newtons, kg each. */
const LEVERS: [number, number, number][] = [[120, 0.009, 4], [300, 0.018, 5], [900, 0.045, 8], [1800, 0.09, 14], [3500, 0.16, 24]];
/** The pull on each of its two levers when the drone is thrown about at `g`, with twice that in hand. */
export const leverFor = (c: Cart, g: number) => LEVERS.find(([n]) => n >= c.kg * G * g) ?? LEVERS.at(-1)!;
const lever = (n: number, kg: number, usd: number, tall: number): Bought => { const w = n < 500 ? 16 : n < 1000 ? 22 : 28; return part(`draw-latch-${n}`, `Draw latch, stainless, holds ${n} N`, kg, usd, [metal(box(2, w, 22, [1, 0, 11]), "#b9bdc0"), metal(join(...pair.map((k) => rod(1.3, tall - 13, "z", [4, k * (w / 2 - 2.5), (tall + 13) / 2])), rod(1.3, w - 2, "y", [4, 0, tall])), "#8d9194"), bit(hull(box(2, w - 4, 4, [5, 0, 14]), box(2, w - 4, 4, [7.5, 0, tall * 0.7])), "#c93a2b", "metal")], { size: `${w} mm wide, ${Math.round(tall)} mm tall`, search: "stainless toggle draw latch", fix: "two M4 screws into the dock's end wall" }); };
/** Puts big ones side by side, each in a dock of its own that stands on `z`, middle at `x`. `bolts` are the holes in the plate under them. */
export function dropIn(m: Maker, link: number, c: Cart, x: number, z: number, color: string, bolts: [number, number][], g: number, /** Screw heads already standing on the plate: where, how wide, and how far the dock slides over them, mm. */ heads: { at: [number, number][]; r: number; slip: number } = { at: [], r: 0, slip: 0 }): Fitted[] {
  const n = c.p.count, [l, w, h] = c.size, t = c.t, W = trayW(c), [, , pw, ph, deep] = c.plug, body = h - 3, lip = Math.min(body - 12, 46), pull = leverFor(c, g);
  return Array.from({ length: n }, (_, i): Fitted => {
    const y = (i - (n - 1) / 2) * W, zb = z + DOCK.floor + 0.3, zc = zb + h / 2, inner = c.core[2] + 2, at: Vec = [x, y, zb + h / 2], mine = bolts.filter(([, q]) => Math.abs(q - y) < W / 2);
    const cells = m.buy(link, cellsOf(c), [x, y, zb + c.ends[0] + t + 1 + c.core[2] / 2]), board = m.buy(link, boardOf(c), [x, y, zb + c.ends[0] + t + inner + 7]), plug = m.buy(link, half(c, false), [x, y, zb + deep], [0, 90, 0]);
    const rim = pair.flatMap((a) => pair.map((b): [number, number] => [a * (l / 2 - t - 4.2), b * (w / 2 - t - 4.2)])), screw = rim.map(([a, b]) => rod(1.7, 60, "z", [a, b, h / 2], 14)), pilot = rim.map(([a, b]) => rod(1.3, 12, "z", [a, b, h / 2 - 3 - 5.9], 12));
    const case1 = m.made(link, "batt-case", "Battery case", cut(join(cut(box(l, w, body, [0, 0, -1.5], 4), box(l - t * 2, w - t * 2, body, [0, 0, -1.5 + t], 2)), ...rim.map(([a, b]) => rod(4.2, 11, "z", [a, b, h / 2 - 3 - 5.5])), ...rim.map(([a, b]) => box(5, 5, 11, [a + Math.sign(a) * 2.4, b + Math.sign(b) * 2.4, h / 2 - 3 - 5.5])), ...pair.map((a) => hull(box(0.4, 34, 9, [a * (l / 2), 0, -h / 2 + lip - 4]), box(5, 34, 3.6, [a * (l / 2 + 2.4), 0, -h / 2 + lip - 1.8])))), ...pilot, box(ph + 0.6, pw + 0.6, 30, [0, 0, -h / 2]), box(3.6, 7.6, 30, [0, pw / 2 + 4.2, -h / 2]), ...pair.map((a) => box(2.8, 30, 3.4, [a * (l / 2 + 2.9), 0, -h / 2 + lip + 0.6]))), "nylon", { at, fill: 1, color: K });
    const span = Math.min(l * 0.55, 130), grip = c.handle ? [hull(box(9, 22, 1, [-span / 2, 0, h / 2 - 0.5]), rod(5.5, 22, "y", [-span / 2 + 8, 0, h / 2 + c.handle - 5.5])), hull(box(9, 22, 1, [span / 2, 0, h / 2 - 0.5]), rod(5.5, 22, "y", [span / 2 - 8, 0, h / 2 + c.handle - 5.5])), hull(...pair.map((a) => rod(5.5, 22, "y", [a * (span / 2 - 8), 0, h / 2 + c.handle - 5.5])))] : [], bw = boardLong(c);
    const lid = m.made(link, "batt-lid", c.handle ? "Battery lid with its handle" : "Battery lid", cut(join(box(l, w, 3, [0, 0, h / 2 - 1.5], 1.2), ...grip), ...screw, ...[0, 1, 2, 3].map((q) => rod(2, 20, "z", [bw * 0.36, (q - 1.5) * 8.8, h / 2], 12)), rod(3, 20, "z", [bw * 0.36, 22, h / 2])), "nylon", { at, fill: 1, color });
    // The dock is a frame, open in the middle so the plate's own holes let the lead through.
    const socket = m.buy(link, half(c, true), [x, y, zb + deep - 0.3], [0, 90, 0]);
    const L2 = l + DOCK.wall * 2 + 1, foot = m.made(link, "batt-dock", "Battery dock", cut(join(cut(box(L2, W, DOCK.tall, [0, 0, DOCK.tall / 2], 2), box(l + 1, w + 1, DOCK.tall, [0, 0, DOCK.tall / 2 + DOCK.floor]), box(l - 44, w - 44, 40, [0, 0, 0], 4)), box(Math.max(ph + 16, 30), W - 4, DOCK.floor, [0, 0, DOCK.floor / 2])), box(ph * 0.7, pw * 0.8, 40, [0, 0, 0]), box(2.4, 6, 40, [0, pw / 2 + 4.2, 0]), ...mine.flatMap(([a, b]) => [rod(2.2, 40, "z", [a - x, b - y, 0], 16), rod(4.2, 20, "z", [a - x, b - y, 12.4], 20)]), ...heads.at.map(([a, b]) => hull(...pair.map((k) => rod(heads.r, 6.4, "z", [a - x + k * heads.slip, b - y, 0], 20))))), "nylon", { at: [x, y, z], fill: 1, color: K });
    const levers = pair.map((a) => m.buy(link, lever(pull[0], pull[1], pull[2], lip + DOCK.floor + 0.6), [x + a * (L2 / 2 + 0.05), y, z], [0, 0, a > 0 ? 0 : 180]));
    return { cells, board, plug, socket, keys: [cells, board, plug, case1, lid, socket, foot, ...levers].map((q) => q.key) };
  });
}
/** What stays on the drone, kg: the docks, their levers and sockets. */
export const dockKg = (c: Cart, g: number) => { const [l, w] = c.size, W = trayW(c); return c.p.count * (((l * W - Math.max(0, (l - 44) * (w - 44)) + 30 * (w - 44)) * DOCK.floor + 2 * (l + w) * DOCK.wall * (DOCK.tall - DOCK.floor)) * NYLON + 2 * leverFor(c, g)[1] + (c.plug[5] + 0.3) / 1000); };

/** Does it stay in when the drone is thrown about at `g`, and come out again and again without its catches breaking? */
export function gripFinds(c: Cart, g: number): Finding[] {
  const F = (c.kg * G * g) / 2, pa = (v: number) => v / 1e6; // each hook or lever takes half
  if (c.slides) { const up = Math.min(c.size[2] * 0.6, 8), pull = F / (HOOK.t * up * 1e-6), ok = STUFF.nylon.ok; return [
    finding({ id: "battery-hook", name: "Battery hooks bending as it clicks in", piece: "batt-case", value: Math.round(hookStrain * 1e4) / 100, limit: 2, unit: "%", better: "less", says: `Its skin stretches ${(hookStrain * 100).toFixed(1)}% each time the battery goes in. Printed nylon stands about 2% again and again.`, how: "A thin beam bent at its end: 1.5 × thickness × bend ÷ length squared", sums: [["Hook", `${HOOK.t} mm thick, ${HOOK.long} mm long, bends ${HOOK.out} mm`]], limits: "The 2% is nominal. Print the hooks lying flat, or they snap between the layers" }),
    finding({ id: "battery-hold", name: "Battery hooks holding it in", piece: "batt-case", value: pa(pull), limit: pa(ok), unit: "MPa", better: "less", says: `Thrown about at ${g} g, each hook is pulled with ${F.toFixed(1)} N. That's ${(ok / pull).toFixed(0)} times less than it can take.`, how: "Pull shared by two hooks, over the thinnest part of each" })]; }
  const [n] = leverFor(c, g), bend = (F * 2.4e-3 * 6) / (0.034 * 0.009 ** 2), ok = STUFF.nylon.ok; return [
    finding({ id: "battery-latch", name: "Battery latches", piece: `draw-latch-${n}`, value: F, limit: n, unit: "N", better: "less", says: `Thrown about at ${g} g, each latch is pulled with ${Math.round(F)} N, and it's made for ${n}.`, how: "The battery's weight times the shaking, shared by two latches" }),
    finding({ id: "battery-lip", name: "The lips the latches pull on", piece: "batt-case", value: pa(bend), limit: pa(ok), unit: "MPa", better: "less", says: `Each lip on the case is stressed to ${pa(bend).toFixed(1)} MPa, where printed nylon may have ${pa(ok).toFixed(0)}.`, how: "A short shelf bent by the latch: 6 × pull × reach ÷ (width × depth squared)" })];
}
/** Wires each battery up: its cells through its own board, which can cut them off, to the plug. The board tells the flight controller how full it is, over I²C on a small one and CAN on a big one. */
export function wireBattery(m: Maker, cells: Item[], boards: Item[], big: boolean): void {
  cells.forEach((c, i) => { const n = cells.length > 1 ? String(i + 1) : "", amps = /(\d+) A\b/.exec(boards[i].name)?.[1] ?? "60"; m.comp("G", "BAT", c.name, [["+", `CELLS${n}`], ["-", "GND"]], undefined, c.key); m.comp("Q", "SW", `Battery board${n ? ` ${n}` : ""}, cuts off at ${amps} A`, [["IN", `CELLS${n}`], ["OUT", "VBAT"]], undefined, boards[i].key); m.comp("A", "module", `Battery board${n ? ` ${n}` : ""}, counts the charge`, [["GND", "GND"], ...((big ? [["CANH", "CAN1_H"], ["CANL", "CAN1_L"]] : [["SDA", "SDA"], ["SCL", "SCL"]]) as [string, string][])], undefined, boards[i].key); });
}
