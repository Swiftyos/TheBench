// A dock for a drone: a weatherproof box it flies out of, comes home to and charges in, with nobody there. Two lid halves swing up out of its way, and the plate it lands on is also its charger.
import { finding, type Finding } from "../../lab/finding";
import { BOARD, bit, buyBox, camera, estop, fan, metal, part, slotted, type Bought } from "../../machine/shelf";
import { box, cone, cut, hull, join, plate, put, rod, type Solid, type V2 } from "../../machine/solid";
import { STUFF } from "../../machine/stuff";
import { wait, type Job, type Sim } from "../../machine/play";
import type { Built } from "../../machine/model";
import type { Vec } from "../../sim/engine";
import { make, type Recipe } from "../thing";

const { round: R, sin, cos, PI, hypot, atan2, max, min, abs } = Math, G = 9.81, RAD = PI / 180, INK = "#1f2023", GREY = "#b9bdc0", pair = [1, -1];
/** How far up it goes in the demonstration, in metres. */
const HIGH = 3;
type Fits = "small" | "medium" | "big";
/** The drones it can keep, as the Bench builds them, with their arms out: how far out the motors are, propeller, height, weight and battery. */
const DRONES: Record<Fits, { says: string; x: number; y: number; prop: number; tall: number; kg: number; cells: number; ah: number }> = {
  small: { says: "a small drone, under 250 g with 6 inch propellers", x: 79, y: 110, prop: 152, tall: 84, kg: 0.24, cells: 2, ah: 2.15 },
  medium: { says: "a folding camera drone, with 9 inch propellers", x: 119, y: 156, prop: 229, tall: 97, kg: 0.73, cells: 4, ah: 4.3 },
  big: { says: "a big inspection drone, folding, with 11 inch propellers", x: 145, y: 193, prop: 279, tall: 109, kg: 1.3, cells: 4, ah: 8 },
};
/** Room left round it for landing a little off the mark, mm. Satellite corrections put it within 20 to 30. */
const SPARE = 45;
/** The ram: retracted length and travel, mm, push, N, and amps when stuck. Nominal. */
const RAM = { rest: 305, travel: 200, push: 900, amps: 3, speed: 12 }, OPEN = 100 * RAD;
/** Where a ram pushes the lid: how far in from the hinge and how far below it. Then the same for its lower pin. */
const LUG: V2 = [120, -14], FOOT: V2 = [200, -314];
/** Lean and length of the ram, and its lever about the hinge, with the lid open by `q`. Across is measured in from the hinge. */
export const reach = (q: number) => { const u = LUG[0] * cos(q) - LUG[1] * sin(q), v = LUG[0] * sin(q) + LUG[1] * cos(q), du = u - FOOT[0], dv = v - FOOT[1], long = hypot(du, dv); return { lean: atan2(du, dv), long, lever: abs(u * dv - v * du) / long }; };
/** Snow lying on it, kg for each square metre, and the wind it still opens in, m/s. */
const SNOW = 40, WIND = 12;

export const dronedock: Recipe = {
  id: "dronedock", name: "Drone dock", how: ["machine", "gadget"], what: "a dock that a drone lives in: a weatherproof box with a powered lid, which it takes off from, lands in and charges in by itself",
  like: "drone dock docking station drone in a box drone-in-a-box drone nest hangar landing pad landing station charging station charging pad base station unattended", not: /\b(boat|phone|laptop|tablet|switch|steam deck|ipod|toy|vacuum|mower)\b/,
  hears: [[/under 2[45]\d ?g|mini|tiny|small/, { fits: "small" }], [/matrice|inspection|thermal|infrastructure|public safety|patrol|site|big/, { fits: "big" }], [/snow|frost|cold|freez|winter|arctic|mountain/, { cold: true }]],
  slots: [
    { id: "fits", name: "For", says: "the drone that lives in it", pick: { small: DRONES.small.says, medium: DRONES.medium.says, big: DRONES.big.says }, usual: "big" },
    { id: "rate", name: "Charging speed", says: "how hard it charges. Faster wears the battery out sooner", pick: { gentle: "gently, in about an hour and a half", brisk: "in about forty minutes", fast: "in under half an hour" }, usual: "brisk" },
    { id: "cold", name: "For cold places", says: "lined with foam, with a bigger heater", yes: true, usual: false },
  ],
  build(v, look) {
    const k = make("dronedock", "Drone dock", look), d = DRONES[v.fits as Fits], cold = v.cold === true, C = { gentle: 0.6, brisk: 1.3, fast: 2 }[String(v.rate)] ?? 1.3, body = k.root;
    // ---- sizes. x is front to back, y is across, and the lids hinge at the sides ----
    const ix = R((d.x * 2 + d.prop + SPARE * 2) / 10) * 10, iy = R((d.y * 2 + d.prop + SPARE * 2) / 10) * 10, z0 = 30, zb = z0 + 20, bay = 290, zp = zb + bay, zt = zp + 8, zc = zt + d.tall + 48, hz = zc + 4, px = ix / 2 + 10, py = iy / 2 + 10, xw = ix / 2 + 21.5, yw = iy / 2 + 21.5, hy = yw + 5, xr = -(xw + 30), back = xw + 62, front = xw + 3, long = back + front, xm = (front - back) / 2;
    const amps = R(d.ah * C * 10) / 10, volts = d.cells * 4.25, watts = amps * volts, area = (2 * ((ix + 40) * (iy + 40) + (zc - z0) * (ix + iy + 80))) / 1e6, U = cold ? 1 / (0.17 + 0.018 / 0.04) : 5.2, holds = (w: number) => 5 - w / (U * area), heat = [50, 100, 150, 200].find((w) => holds(w) <= (cold ? -20 : -5)) ?? 200, need = watts / 0.92 + heat + 30 + 8, supply = [10, 13, 16, 20, 25].find((a) => a * 24 >= need * 1.15) ?? 25, wall = STUFF.al;
    k.m.wears = { color: "#dcdedf", accent: "#d63a2a" };
    // ---- frame ----
    const bar = (len: number, axis: "x" | "y" | "z", at: Vec) => k.buy(body, slotted(20, len, axis), at);
    for (const i of pair) for (const j of pair) { bar(zc - z0, "z", [i * px, j * py, (zc + z0) / 2]); k.buy(body, part("foot-rubber", "Rubber foot, a solid block", 0.16, 3, [bit(hull(box(96, 76, 2, [0, 0, 1 - z0 / 2], 0), box(84, 64, z0 - 1, [0, 0, 0.5], 0)), INK, "rubber")], { size: "96 × 76 × 30 mm", fix: "its own bolt, up into the end of the post" }), [i * px, j * py, z0 / 2]); }
    for (const z of [z0 + 10, zp - 10, zc - 10]) for (const s of pair) { bar(ix, "x", [0, s * py, z]); bar(iy, "y", [s * px, 0, z]); }
    bar(iy, "y", [-px, 0, hz + FOOT[1]]);
    const notched = (t: number, at: number, drop = 21): Solid => { const w = ix / 2 + 20, h = iy / 2 + 20, n = drop; return plate([[-w + n, -h], [w - n, -h], [w - n, -h + n], [w, -h + n], [w, h - n], [w - n, h - n], [w - n, h], [-w + n, h], [-w + n, h - n], [-w, h - n], [-w, -h + n], [-w + n, -h + n]], t, [], [0, 0, at]); };
    k.made(body, "floor", "Floor of the equipment bay", cut(notched(1.5, zb), rod(12, 20, "z", [ix * 0.38, -iy * 0.38, zb])), "al", { fix: "M5 screws into T-nuts in the bottom rails", color: GREY });
    k.made(body, "landing", "Landing plate", cut(notched(8, zp), ...pair.map((s) => rod(5, 60, "z", [0, s * (iy / 4 + 5), zp]))), "hdpe", { color: "#2a2c2f", fix: "M5 screws into T-nuts in the middle rails" });
    for (const s of pair) k.made(body, "contact", "Charging plate", box(ix - 24, iy / 2 - 32, 1, [0, s * (iy / 4 + 4), zt + 0.5], 0), "stainless", { fix: "countersunk M4 screws, with its wire on one from below", note: "One is plus and the other minus. The drone's left feet can only reach one and its right feet the other" });
    // ---- walls ----
    const vent = (y: number, z: number) => [-3, -2, -1, 0, 1, 2, 3].map((i) => box(20, 90, 5, [0, y, z + i * 13], 0)), tall = zc - z0, zm = (zc + z0) / 2, fz = zb + 125, blocks = [z0 + 10, zp - 10], my = iy * 0.46, cables = [-0.4, -0.33, -0.26].map((y) => y * iy), pw = iy * 0.86, ph = 230, c8 = 46;
    k.made(body, "wall-front", "Front wall", cut(box(1.5, iy + 40, tall, [xw - 0.75, 0, zm], 0), rod(36, 20, "x", [xw, iy * 0.28, fz]), box(20, 28.6, 28.6, [xw, -iy * 0.33, fz + 40], 0), ...blocks.map((z) => rod(2.75, 20, "x", [xw, my, z])), ...cables.map((y) => rod(8, 20, "x", [xw, y, fz - 50])), box(20, iy * 0.3 - 20, 150, [xw, -iy * 0.03, fz + 4], 0)), "al", { color: look.color, fix: "M5 button screws into T-nuts" });
    /* The way in to what runs it: a dark window in a grey panel with its corners off, and the cables under the stop button. */ const face: V2[] = [[-1, 1], [1, 1], [1, -1], [-1, -1]].flatMap(([a, b], i): V2[] => { const x = (a * ph) / 2, y = (b * pw) / 2 - iy * 0.02, u: V2 = [x - a * c8, y], v: V2 = [x, y - b * c8]; return i % 2 ? [u, v] : [v, u]; });
    k.made(body, "front-panel", "Front panel", cut(put(plate(face.reverse(), 1.5), [xw + 0.05, 0, fz + 4], [0, 90, 0]), rod(36, 20, "x", [xw, iy * 0.28, fz]), box(20, 28.6, 28.6, [xw, -iy * 0.33, fz + 40], 0), box(20, iy * 0.3 - 20, 150, [xw, -iy * 0.03, fz + 4], 0), ...cables.map((y) => rod(8, 20, "x", [xw, y, fz - 50]))), "al", { color: "#8f9497", fix: "rivets into the front wall" });
    k.buy(body, part("window-dark", "Smoked polycarbonate window, 3 mm", (iy * 0.3 * 170 * 3) * 1.2e-6, 9, [bit(box(3, iy * 0.3, 170, [0, 0, 0], 0), "#15181b", "glass")], { size: `${R(iy * 0.3)} × 170 × 3 mm`, fix: "sealant and rivets, so you can see its lights without opening it" }), [xw + 3.2, -iy * 0.03, fz + 4]);
    for (const y of cables) k.buy(body, part("gland-m16", "Cable gland, M16, sealed", 0.012, 1.4, [bit(join(rod(11, 6, "x", [3, 0, 0], 6), cone(9, 6.5, 10, "x", [11, 0, 0]), rod(7.8, 12, "x", [-6, 0, 0])), INK)], { size: "M16", fix: "its own nut inside" }), [xw + 1.7, y, fz - 50]);
    k.made(body, "wall-back", "Back wall", cut(box(1.5, iy + 40, tall, [0.75 - xw, 0, zm], 0), ...vent(0, fz).map((b) => put(b, [-xw, 0, 0])), rod(10, 20, "x", [-xw, iy * 0.42, zb + 24]), ...pair.flatMap((s) => pair.map((q) => rod(2.9, 20, "x", [-xw, s * (hy - FOOT[0]) + q * 22, hz + FOOT[1]])))), "al", { color: look.color, fix: "M5 button screws into T-nuts", note: "Glue a fine filter mat over the slots from inside" });
    for (const s of pair) k.made(body, "wall-side", "Side wall", box(xw * 2, 1.5, tall, [0, s * (yw - 0.75), zm], 0), "al", { color: look.color, fix: "M5 button screws into T-nuts" });
    const wide = yw * 2, cz0 = z0, cz1 = zc - 2; k.made(body, "ram-cover", "Cover over the rams", join(box(1.5, wide, cz1 - cz0, [-(xw + 58), 0, (cz0 + cz1) / 2], 0), ...pair.map((s) => box(58.5, 1.5, cz1 - cz0, [-(xw + 29.5), s * (yw - 0.75), (cz0 + cz1) / 2], 0)), cut(box(58, wide, 1.5, [-(xw + 29.2), 0, cz0 + 0.75], 0), ...pair.map((s) => rod(5, 20, "z", [-(xw + 30), s * iy * 0.3, cz0])))), "al", { color: look.color, fix: "M5 button screws into the back posts", note: "Folded from one sheet, with two drain holes in the bottom" });
    if (cold) for (const [w, h, at, turn] of [[iy - 2, zc - 24 - zt, [px, 0, 0], 0], [iy - 2, zc - 24 - zt, [-px, 0, 0], 0], [ix - 2, zc - 24 - zt, [0, py, 0], 1], [ix - 2, zc - 24 - zt, [0, -py, 0], 1]] as [number, number, Vec, number][]) k.made(body, turn ? "foam-side" : "foam-end", "Foam lining", turn ? box(w, 18, h, [at[0], at[1], (zt + zc - 21) / 2], 0) : box(18, w, h, [at[0], at[1], (zt + zc - 21) / 2], 0), "eva", { color: "#4a4c50", fix: "contact glue, between the rails" });
    // ---- lids. Each one is drawn from its hinge ----
    const lids = pair.map((s) => {
      const id = s > 0 ? "a" : "b", l = k.link(`lid-${id}`, { on: body, joint: "hinge", axis: [-s, 0, 0], at: [0, s * hy, hz], lo: 0, hi: OPEN + 0.03, damping: 2, armature: 0.4 }), In = (u: number) => -s * u, u0 = hy - py, u1 = hy - 13, x1 = front - 10, lx = long - 20;
      const across = (x: number) => box(20, u1 - u0 - 19, 20, [x, In((u0 + u1) / 2), 10], 0), lugs = pair.map((q) => hull(box(4, 34, 2, [xr + q * 9, In(LUG[0]), 0.9], 0), rod(9, 4, "x", [xr + q * 9, In(LUG[0]), LUG[1]])));
      k.made(l, `lid-frame-${id}`, s > 0 ? "Frame of the left lid" : "Frame of the right lid", cut(join(box(lx + 20, 20, 20, [xm, In(u0), 10], 0), box(lx + 20, 20, 30, [xm, In(u1), 15], 0), ...[xr, 0, x1].map(across), ...lugs), rod(4.1, 60, "x", [xr, In(LUG[0]), LUG[1]]), box(lx + 40, 16, 16, [xm, In(u0), 10], 0), box(lx + 40, 16, 26, [xm, In(u1), 15], 0)), "al", { color: GREY, size: `${R(long)} × ${R(u1 - u0 + 20)} mm, from 20 × 20 × 2 and 20 × 30 × 2 mm tube`, note: "Weld it, or cut the tubes square and join them with corner brackets" });
      /* The sheet folds twice: up in a slope from the hinge, then nearly flat to the middle. */ const RISE = 62, slope = 78, skirt = (x: number) => join(hull(box(1.5, 2, 44, [x, In(1), 0], 0), box(1.5, 2, RISE + 21, [x, In(slope), (RISE - 23) / 2 + 0.5], 0)), hull(box(1.5, 2, RISE + 21, [x, In(slope), (RISE - 23) / 2 + 0.5], 0), box(1.5, 2, RISE + 31, [x, In(hy - 4), (RISE - 13) / 2 + 0.5], 0))), fold = (u: number, z: number) => box(long + 3, 1, 1.5, [xm, In(u), z], 0);
      k.made(l, `lid-sheet-${id}`, s > 0 ? "Left lid" : "Right lid", join(hull(fold(-1, 20.8), fold(slope, RISE)), hull(fold(slope, RISE), fold(hy - 2.5, RISE + 9)), box(long + 3, 1.5, RISE + 9 - 30.2, [xm, In(hy - 3.2), (RISE + 9 + 30.2) / 2], 0), skirt(front + 0.75), skirt(-back - 0.75), ...(s > 0 ? [box(long + 3, 30, 1.5, [xm, In(hy + 11), RISE + 11.2], 0), box(long + 3, 1.5, 3.2, [xm, In(hy - 3), RISE + 10.2], 0)] : [])), "al", { color: look.color, fix: "rivets every 100 mm into its frame", note: s > 0 ? "It slopes a little, so rain runs off to the side. Its lip covers the gap, so this one opens first and shuts last" : "It slopes a little, so rain runs off to the side" });
      const knuckle = part("hinge-long", "Continuous hinge, stainless, 1.5 mm", (ix * 0.6) / 1000, 12, [metal(join(rod(3.6, ix, "x"), box(ix, 1.4, 28, [0, -s * 4.2, -18], 0), box(ix, 3, 1.4, [0, -s * 2.8, -4.4], 0)), "#d3d5d6")], { size: `${ix} × 60 mm open`, fix: "rivets every 60 mm" }); k.buy(body, knuckle, [0, s * hy, hz]);
      k.buy(l, part("hinge-leaf", "Other leaf of the hinge (comes with it)", (ix * 0.25) / 1000, 0, [metal(box(ix, 1.4, 14, [0, 0, 0], 0), "#d3d5d6")], { fix: "rivets every 60 mm" }), [0, In(5.6), 12]);
      // Its ram. Pinned at both ends, so it only goes where the lid takes it, and has no travel of its own in the sums.
      const rest = reach(0), still = (q: number) => ({ q, lo: q - 4e-7, hi: q + 4e-7 }), tube = k.link(`ram-${id}`, { on: body, joint: "hinge", axis: [s, 0, 0], at: [xr, s * (hy - FOOT[0]), hz + FOOT[1]], ...still(rest.lean) }), rodL = k.link(`ram-rod-${id}`, { on: tube, joint: "slide", axis: [0, 0, 1], at: [0, 0, 0], ...still((rest.long - RAM.rest) / 1000) }), half = RAM.rest - 46;
      k.buy(tube, part("actuator", `Linear actuator, 24 V, ${RAM.push} N, ${RAM.travel} mm, sealed to IP65`, 1.1, 42, [metal(join(cut(rod(17, half - 32, "z", [0, 0, half / 2 + 14]), rod(9.4, half, "z", [0, 0, half / 2 + 40])), cut(box(12, 14, 44, [0, 0, 13], 3), rod(4.1, 40, "x"))), "#c4c8ca"), bit(join(rod(17, 58, "y", [0, s * 40, 54]), cut(box(34, 44, 40, [0, s * 13, 54], 6), rod(9.4, 80, "z", [0, 0, 80]))), INK)], { note: "It has its own end switches. Its screw can't be pushed back, so the lid stays put with the power off", fix: "an 8 mm pin at each end" }), [0, 0, 0]);
      k.buy(rodL, part("ram-rod", "Actuator rod (comes with it)", 0.12, 0, [metal(join(rod(9, RAM.rest - 82, "z", [0, 0, (RAM.rest + 54) / 2]), cut(box(12, 14, 24, [0, 0, RAM.rest - 3], 3), rod(4.1, 40, "x", [0, 0, RAM.rest]))))], {}), [0, 0, 0]);
      const ears = pair.map((q) => hull(rod(12, 4, "x", [xr + q * 9, 0, 0]), box(4, 40, 4, [xr + q * 9, 0, -28], 0))), near = -xw - xr; k.made(body, "ram-bracket", "Lower bracket for a ram", cut(join(...ears, box(22, 40, 4, [xr, 0, -28], 0), box(near - 7, 40, 4, [xr + (near + 7) / 2, 0, -28], 0), box(4, 60, 50, [-xw - 2, 0, -5], 0)), rod(4.1, 34, "x", [xr, 0, 0]), ...pair.map((q) => rod(2.9, 20, "x", [-xw, q * 22, 0]))), "steel", { at: [0, s * (hy - FOOT[0]), hz + FOOT[1]], color: "#c3c7ca", fix: "two M5 screws through the wall into the rail behind it" });
      for (const [link, at] of [[l, [xr, In(LUG[0]), LUG[1]]], [body, [xr, s * (hy - FOOT[0]), hz + FOOT[1]]]] as [number, Vec][]) k.buy(link, part("pin-8x28", "8 mm pin and clip, 28 mm", 0.012, 0.8, [metal(rod(4, 28, "x"))], { size: "⌀8 × 28 mm", fix: "its own clip" }), at);
      k.m.drives.push({ name: `lid-${id}`, link: l, mode: "angle", kp: 900, kd: 90, max: (RAM.push * 0.03), top: 0.2, rest: 0 });
      return { s, l, tube, rod: rodL };
    });
    // ---- what's in the bay ----
    const set = (b: Bought, x: number, y: number, h: number) => k.buy(body, b, [x * ix, y * iy, zb + 1.5 + h / 2]);
    set(buyBox("psu-24", `24 V ${supply} A mains supply, sealed to IP67`, [70, 240, 45], 2.4, 60 + supply * 3, "#a9adb0", { search: `24V ${supply * 24}W IP67 LED power supply`, note: "Buy it with a safety mark, finished and sealed. Never open it", fix: "four M4 screws" }), -0.3, 0.12, 45);
    set(buyBox("charger-cc", `Battery charger, ${volts.toFixed(1)} V ${amps} A out`, [110, 75, 40], 0.35, 28, "#2a2c2f", { search: "programmable CC CV step down module enable pin", note: `Set it to ${volts.toFixed(1)} V and ${amps} A with a meter before the drone goes near it`, fix: "four M3 screws" }), 0.02, 0.3, 40);
    set(buyBox("heater-ptc", `${heat} W heater with its own fan, 24 V`, [90, 80, 50], 0.35, 18, "#8d2f23", { search: "24V PTC fan heater", note: "The kind that can't run away: it makes less heat the hotter it gets", fix: "four M4 screws" }), 0.02, -0.02, 50);
    const lift = (b: Bought, x: number, y: number) => { k.buy(body, b, [x * ix, y * iy, zb + 1.5 + 12]); }; lift(BOARD.pi5(), 0.3, -0.05); lift(BOARD.hbridge(), 0.02, -0.26); lift(BOARD.hbridge(), 0.2, -0.26); lift(BOARD.buck(), 0.3, 0.16); lift(BOARD.mosfet(), 0.02, -0.38); lift(BOARD.mosfet(), 0.2, -0.38); k.extra("M3 standoff, 10 mm, and two screws", 24, 0.15, "Hold the boards off the floor");
    k.buy(body, fan(80), [xw - 1.5 - 14, iy * 0.28, fz], [0, 90, 0]); k.buy(body, estop(), [xw + 1.6, -iy * 0.33, fz + 40], [0, 90, 0]);
    k.buy(body, camera("pi"), [ix / 2 - 20, 0, zc - 40], [0, 120, 0]);
    // ---- the mast: sky, wind, rain and a view ----
    const mx = xw + 18, top = zc + 220, len = top - z0; bar(len, "z", [mx, my, z0 + len / 2]); for (const z of blocks) k.made(body, "mast-block", "Spacer behind the mast", cut(box(8, 40, 20, [xw + 4, my, z], 1), rod(2.75, 20, "x", [xw + 4, my, z])), "petg", { color: INK, fix: "an M5 bolt through the mast, the block and the wall into the rail" });
    bar(300, "y", [mx, my, top + 10]); k.buy(body, BOARD.rtk(), [mx, my - 125, top + 27.1]);
    k.buy(body, part("wind-cups", "Wind cups on a bearing, one pulse a turn", 0.12, 18, [bit(join(rod(14, 40, "z", [0, 0, 20]), rod(5, 26, "z", [0, 0, 50]), ...[0, 120, 240].map((a) => put(join(rod(2, 50, "x", [25, 0, 0]), cut(cone(17, 4, 30, "y", [60, 0, 0]), cone(15, 2.5, 30, "y", [60, -2, 0]))), [0, 0, 62], [0, 0, a]))), INK)], { size: "⌀155 × 80 mm", fix: "its own bolt into a T-nut" }), [mx, my + 105, top + 20]);
    k.buy(body, part("rain-heated", "Heated rain sensor", 0.05, 22, [bit(put(join(box(50, 40, 6), box(42, 32, 1, [0, 0, 3.4], 0)), [0, 0, 0], [0, 25, 0]), "#e6e3da"), bit(box(16, 16, 14, [0, 0, -9]), INK)], { size: "50 × 40 mm", note: "Heated, so dew doesn't count as rain and it dries by itself", fix: "an M5 bolt into a T-nut" }), [mx, my, top + 36.5]);
    k.buy(body, camera("pi"), [mx + 14.5, my + 60, top + 10]); k.buy(body, part("shield-temp", "Shaded thermometer, SHT31", 0.05, 12, [bit(join(...[0, 1, 2, 3].map((i) => cone(24, 18, 8, "z", [0, 0, i * 11])), rod(8, 40, "z", [0, 0, 16])), "#f2efe4")], { fix: "an M5 bolt into the mast" }), [mx + 34.5, my, zc + 110]);
    // ---- the drone that lives in it, and the feet it charges through ----
    const per = amps / 2 > 5 ? 2 : 1, spots = per > 1 ? [-3.4, 3.4] : [0], legs: V2[] = pair.flatMap((a) => pair.map((b): V2 => [a * d.x, b * d.y])), arm = zt + 1 + 34, /* It only goes where the demonstration takes it, straight up and down, so it has no travel of its own in the sums. */ guest = k.link("drone", { on: body, joint: "slide", axis: [0, 0, 1], at: [0, 0, 0], q: 0, lo: -4e-7, hi: 4e-7 }); k.made(guest, "drone", "Your drone", join(box(d.prop * 0.72, 74 * (d.prop / 279), d.tall * 0.55, [0, 0, arm + d.tall * 0.12], 8), ...legs.map(([x, y]) => hull(rod(5, 9, "z", [x * 0.35, y * 0.16, arm + 5]), rod(6, 9, "z", [x, y, arm + 5]))), ...legs.map(([x, y]) => rod(9, 14, "z", [x, y, arm + 16.5]))), "nylon", { own: true, kg: d.kg, color: "#8e9296", more: legs.map(([x, y]) => bit(rod(d.prop / 2, 1, "z", [x, y, arm + 25]), "#cfd3d6", "glass")) });
    for (const [x, y] of legs) k.made(guest, "charge-foot", "Clip-on charging foot", cut(join(cone(per > 1 ? 8.6 : 7, 9, 32, "z", [x, y, zt + 1 + 18]), rod(9, 2, "z", [x, y, arm - 0.1])), ...spots.map((q) => rod(3.1, 60, "z", [x + q, y, arm - 20]))), "nylon", { fill: 0.5, color: INK, fix: "two cable ties round the drone's arm", note: "Wide apart, so a crooked landing can't put a foot on the wrong plate" });
    for (const [x, y] of legs) for (const q of spots) k.buy(guest, part("pogo-5a", "Spring contact, 5 A", 0.002, 1.2, [metal(rod(3, 30, "z", [0, 0, 15]), "#d0a840")], { size: "⌀6 × 30 mm", fix: "a press fit in its foot" }), [x + q, y, zt + 1]);
    // ---- the circuit ----
    const m = k.m, g: [string, string] = ["GND", "GND"], v24: [string, string] = ["VIN", "24V_F"]; m.comps.length = 0;
    k.comp("X", "module", `24 V ${supply} A supply, bought and approved`, [["+", "24V"], ["-", "GND"]]); k.comp("F", "F", `${supply} A`, [["1", "24V"], ["2", "24V_F"]]); k.comp("S", "SW", "Stop button on the front, opens to stop the lids", [["1", "24V_F"], ["2", "24V_RAM"]]); k.comp("C", "C", "1000 µF 50 V", [["+", "24V_RAM"], ["-", "GND"]]);
    k.comp("U", "REG", "5 V 5 A step-down converter, 24 V in", [["IN+", "24V_F"], ["IN-", "GND"], ["OUT+", "5V"], ["OUT-", "GND"]]);
    k.comp("U", "MCU", "Raspberry Pi 5", [["5V", "5V"], g, ["3V3", "3V3"], ["GPIO2", "SDA"], ["GPIO3", "SCL"], ["GPIO12", "LEFT_UP"], ["GPIO13", "LEFT_DOWN"], ["GPIO18", "RIGHT_UP"], ["GPIO19", "RIGHT_DOWN"], ["GPIO17", "CHARGE"], ["GPIO22", "HEAT"], ["GPIO23", "FAN"], ["GPIO24", "WIND"], ["GPIO25", "RAIN"], ["GPIO5", "LEFT_SHUT"], ["GPIO6", "RIGHT_SHUT"], ["CSI0", "CAM_IN"], ["CSI1", "CAM_OUT"], ["USB1", "USB_LINK"], ["USB2", "USB_GPS"]]);
    for (const side of ["Left", "Right"]) { const N = side.toUpperCase(); k.comp("A", "HB", "BTS7960 motor driver", [["VM", "24V_RAM"], ["VCC", "3V3"], g, ["R_EN", "3V3"], ["L_EN", "3V3"], ["RPWM", `${N}_UP`], ["LPWM", `${N}_DOWN`], ["OUT1A", `${N}_1`], ["OUT2A", `${N}_2`]]); k.comp("M", "M", `${side} lid's ram, 24 V, ${RAM.amps} A when stuck`, [["+", `${N}_1`], ["-", `${N}_2`]]); k.comp("S", "SW", `${side} lid's magnet switch, closed when it's shut`, [["1", `${N}_SHUT`], ["2", "GND"]]); k.comp("R", "R", "10 kΩ", [["1", "3V3"], ["2", `${N}_SHUT`]]); }
    k.comp("U", "REG", `${volts.toFixed(1)} V ${amps} A battery charger, a step-down converter, 24 V in`, [["IN+", "24V_F"], ["IN-", "GND"], ["EN", "CHARGE"], ["OUT+", "PLATE"], ["OUT-", "GND"]]); k.comp("R", "R", "10 kΩ", [["1", "CHARGE"], ["2", "GND"]]); k.comp("A", "module", "Charging plates", [["+", "PLATE"], ["-", "GND"]]);
    k.comp("A", "module", `${heat} W heater, on a MOSFET module`, [v24, g, ["SIG", "HEAT"], ["OUT+", "24V_F"], ["OUT-", "HEAT_LOAD"]]); k.comp("A", "module", "80 mm fan, on a MOSFET module", [v24, g, ["SIG", "FAN"], ["OUT+", "24V_F"], ["OUT-", "FAN_LOAD"]]);
    k.comp("B", "module", "BME280 weather sensor, inside", [["VIN", "3V3"], g, ["SDA", "SDA"], ["SCL", "SCL"]]); k.comp("B", "module", "SHT31 climate sensor, on the mast", [["VIN", "3V3"], g, ["SDA", "SDA"], ["SCL", "SCL"]]); k.comp("B", "module", "Wind cups, one pulse a turn", [["VCC", "3V3"], g, ["OUT", "WIND"]]); k.comp("B", "module", "Heated rain sensor", [["VCC", "3V3"], ["HEAT", "24V_F"], g, ["OUT", "RAIN"]]); k.comp("R", "R", "10 kΩ", [["1", "3V3"], ["2", "RAIN"]]);
    k.comp("B", "module", "Camera, inside", [["CSI", "CAM_IN"]]); k.comp("B", "module", "Camera, on the mast", [["CSI", "CAM_OUT"]]); k.comp("A", "module", "Ground end of the drone's radio link", [["USB", "USB_LINK"]]); k.comp("A", "module", "RTK satellite receiver, sending corrections", [["USB", "USB_GPS"]]);
    k.buy(body, part("bme280", "BME280 weather sensor", 0.002, 5, [bit(box(16, 12, 1.4), "#4b2a7d"), metal(box(2.5, 2.5, 1, [0, 0, 1.2]))], { fix: "an M2 screw" }), [0.36 * ix, 0.3 * iy, zb + 12]);
    k.extra("Corner bracket for 20 mm slot, with two M5 screws and T-nuts", 26, 0.9, "One at each end of every rail"); k.extra("M5 × 10 mm button screw and T-nut", 90, 0.22, "Hold the sheets to the frame"); k.extra("Rubber seal, 10 mm wide, 4 mm thick, metre", Math.ceil((ix * 4 + iy * 2) / 1000), 1.5, "Round the top rails, under the lids"); k.extra("Magnet and reed switch, sealed", 2, 3, "Tell the computer that each lid is shut"); k.extra("Cable gland and 3 m of outdoor mains lead", 1, 14, "Have an electrician connect it, behind a 30 mA breaker"); k.extra("Ideal-diode board, 20 A", 1, 6, "On the drone, between its feet and its battery, so the feet are never live in the air"); k.extra("4G stick or network cable", 1, 30, "How it talks to you"); k.extra("Balance board for the drone's battery", 1, 5, `Two wires can't even up ${d.cells} cells. This does it while they charge`);
    // ---- numbers ----
    const secs = RAM.travel * 0.82 / RAM.speed, mins = (0.8 / C) * 60 * 1.08; k.fact("charge", "Charge time, 15% to 95%", R(mins), "min", "less"); k.fact("opens", "Time to open", R(secs), "s", "less"); k.fact("spare", "Room for an untidy landing, each way", SPARE, "mm", "more"); k.fact("draws", "Most it draws from the mains", R(need / 0.9), "W", "less");
    k.fact("coldest", "Keeps its battery above 5 °C down to", max(-25, R(holds(heat))), "°C", "less");
    m.after = (b: Built) => { k.fact("weight", "Weight without the drone", R((b.kg - d.kg) * 10) / 10, "kg", "less"); };
    // ---- is a lid stiff enough, pushed from one end? ----
    const lidArea = (long * hy) / 1e6, gust = 0.5 * 1.225 * WIND ** 2 * 1.4 * lidArea, skin = (long * hy * 1.5 * wall.rho * 1e-9) + 1, u0 = (hy - py) / 1000, u1 = (hy - 13) / 1000, xs = [-back + 10, xr, 0, front - 10].map((x) => x / 1000), al = { kind: "boxed" as const, e: wall.e, g: wall.e / 2.66, rho: wall.rho, up: [0, 0, 1] as Vec, pieces: 2 }, small = [0.02, 0.02, 0.002], push = (z: number) => xs.map((_, i) => ({ node: i * 2 + 1, force: [0, 0, (z / 2) * (i === 1 || i === 2 ? 0.35 : 0.15)] as Vec }));
    k.test({ kind: "frame", id: "lid", name: "A lid, held up by one ram", says: `Opening with ${R(SNOW * lidArea)} kg spread over it, then standing open in a ${WIND} m/s gust`, sag: 12, ok: [], mat: "al", cases: ["Lifting snow", "A gust from behind"], frame: { nodes: [...xs.flatMap((x) => [{ at: [x, u0, 0] as Vec, held: 7, kg: 0 }, { at: [x, u1, 0] as Vec, kg: skin / 4 }]), { at: [xs[1], LUG[0] / 1000, 0] as Vec, held: 4 }], members: [...[0, 1, 2].flatMap((i) => [{ a: i * 2, b: i * 2 + 2, size: small, ...al }, { a: i * 2 + 1, b: i * 2 + 3, size: [0.02, 0.03, 0.002], ...al }]), ...[2, 3].map((i) => ({ a: i * 2, b: i * 2 + 1, size: small, ...al })), { a: 2, b: 8, size: small, ...al }, { a: 8, b: 3, size: small, ...al }], cases: [{ felt: [0, 0, -G], loads: push(-SNOW * lidArea * G) }, { felt: [0, 0, 0], loads: push(gust) }] } });
    // ---- making it ----
    const has = (...t: string[]) => m.items.filter((i) => t.some((x) => i.type.startsWith(x))).map((i) => i.type).filter((t, i, a) => a.indexOf(t) === i);
    k.step("Build the frame", "Cut the extrusion square. Bolt two end frames together flat on a table, then join them with the long rails. Check that both diagonals of the top are the same before the last tightening, or the lids won't meet.", has("ext-2020", "foot-rubber")); k.step("Fit the bay floor and boards", "Screw the supply, charger and heater down and stand the boards on 10 mm standoffs. Keep the mains lead on its own side, away from the thin wires.", has("floor", "psu", "charger", "heater", "pi5", "bts7960", "buck", "mosfet", "bme280"));
    k.step("Put the landing plate on", "Screw both charging plates down first, with a ring terminal under one screw of each. Then bolt the plate to the middle rails.", has("landing", "contact")); k.step("Close the sides", "Screw the walls to the frame, back wall last, with the fan and the stop button already in the front one. Bolt the ram brackets through the back wall into the rail behind it.", has("wall", "front-panel", "window-dark", "gland", "fan", "estop", "ram-bracket", ...(cold ? ["foam"] : [])));
    k.step("Make the lids", "Rivet each sheet to its frame. Rivet the hinges to the walls, prop the lids shut on their seals, and rivet the other leaves on. They should meet with 4 mm between them, under the lip.", has("lid-", "hinge")); k.step("Fit the rams", "Pin each ram to its bracket. Run it with a 24 V battery until its eye lines up with the lugs on the lid, then pin that too. Fit the cover when both run freely.", has("actuator", "ram-rod", "pin-8", "ram-cover"));
    k.step("Put the mast up", "Bolt it to the front rails with a spacer behind it. The satellite receiver goes highest, with nothing over it.", has("mast", "gps-rtk", "wind-cups", "rain", "shield", "cam")); k.step("Give the drone its feet", "Tie one charging foot under each motor. Join the two left ones and the two right ones, and run them through the ideal-diode board to the battery. Check with a meter that the feet are dead with the drone switched on.", has("charge-foot", "pogo"));
    k.step("Try it without the drone", "Run the lids fifty times. Press the stop button while they move: they should stop at once and stay there. Pour a watering can over it shut, and look for drips."); k.step("Then with it", "Land it by hand twenty times on the plate before you let it land by itself. Stay by the stop button the first week.");
    m.code["dock.py"] = program({ amps, cells: d.cells, secs });
    k.note("warn", "Mains electricity outdoors", "Buy the supply sealed and finished, and have an electrician connect it behind a 30 mA breaker."); k.note("warn", "A battery charging with nobody there", "Lithium batteries can burn. Stand the dock on concrete, away from walls and dry grass. It stops charging if the battery or the box gets hot, and it never charges a cold one."); k.note("warn", "Nobody watching the drone", "Flying out of sight needs permission almost everywhere, and so does flying with no pilot there. Get that first."); k.note("ok", "Which drone it needs", "One that takes satellite corrections (RTK), or it can't land within a hand's width. The Bench's own folding drones have an ordinary receiver, so swap it for one like the dock's. That adds about 40 g.");
    k.note("ok", "What slows its charging", C > 1.5 ? "This is as fast as these batteries take. Expect to replace the battery after about 200 charges." : `At ${C} times its capacity the battery lasts longer than it would on a faster charger.`);
    // ---- trying it ----
    const finds = (b: Built): Finding[] => {
      const lidW = b.links[lids[0].l].kg * G, com = hy * 0.5; let worst = 0, at = 0; for (let q = 0; q <= 100; q += 2) { const r = reach(q * RAD), load = ((lidW + (q < 60 ? SNOW * lidArea * G : 0)) * com * cos(q * RAD) + gust * com * (q > 20 ? 1 : 0)) / r.lever; if (abs(load) > worst) { worst = abs(load); at = q; } }
      return [finding({ id: "ram", name: "Each ram's push", value: RAM.push, limit: worst, unit: "N", better: "more", says: `Lifting a lid with ${R(SNOW * lidArea)} kg of snow on it, or holding it in a ${WIND} m/s gust, takes up to ${R(worst)} N, with the lid ${at}° open. The ram pushes ${RAM.push} N.`, how: "The lid's weight, snow and wind about its hinge, over the ram's shortest lever", source: "Nominal ram rating" }), finding({ id: "travel", name: "Each ram's travel", value: RAM.travel, limit: reach(OPEN).long - RAM.rest, unit: "mm", better: "more", says: `It has to grow by ${R(reach(OPEN).long - RAM.rest)} mm to open the lid ${R(OPEN / RAD)}°, and it can grow by ${RAM.travel}.`, how: "The distance between its two pins, shut and open" }), finding({ id: "contacts", name: "Charging contacts", value: amps / 2 / per, limit: 5, unit: "A", better: "less", says: `Two feet share each side${per > 1 ? ", with two contacts in each" : ""}, so a contact carries ${(amps / 2 / per).toFixed(1)} A of the 5 A it's made for.`, how: "The charging current, shared between the contacts on one side", source: "Nominal contact rating" }), finding({ id: "supply", name: "Mains supply", value: need, limit: supply * 24, unit: "W", better: "less", says: `Charging, heating and thinking at once takes ${R(need)} W, and the supply gives ${supply * 24} W. The lids never move while it charges.`, how: "Everything that can be on together, added up" })];
    };
    return k.done({ where: ["garden", "carpark"], far: 2.1, from: [1, -0.9, 0.7], hint: "Send it on a round. The lids open, the drone goes and comes back, and it charges.", finds, self: ["round"], jobs: [{ id: "round", name: "Send it on a round", says: "open, let the drone go, take it back and charge it" }, { id: "open", name: "Open or shut", says: "work the lids" }, { id: "storm", name: "Let it blow", says: "ask it to fly in a gale" }], more: (s: Sim) => act(s) });

    function act(s: Sim) {
      const st = { a: 0, b: 0, toA: 0, toB: 0, up: 0, toUp: 0, soc: 62, charging: false, wind: 3, says: "shut, and ready" }, fast = OPEN / secs; for (const l of lids) for (const x of [l.tube, l.rod, guest]) { s.w.set("body", x, 2, -9); s.w.set("body", x, 3, 9); }
      function* to(open: boolean): Job { const first = open ? "toA" : "toB", then = open ? "toB" : "toA", end = open ? OPEN : 0; st[first] = end; yield* wait(s, 2.5, open ? "Left lid first, because of its lip" : "Right lid first"); st[then] = end; const t = s.w.t; while ((abs(st.a - end) > 0.02 || abs(st.b - end) > 0.02) && s.w.t < t + secs * 1.5 + 4) yield open ? "Opening" : "Shutting"; }
      function* fly(up: number, says: string): Job { st.toUp = up; const t = s.w.t; while (abs(st.up - up) > 0.002 && s.w.t < t + 12) yield says; }
      return {
        tick(dt: number) { /* Slower near the plate, as it would be. */ const near = 0.12 + min(1.6, st.up * 1.4); st.up += max(-near * dt, min(near * dt, st.toUp - st.up)); s.w.put_(guest, [st.up]); for (const [x, y, id] of [["a", "toA", "lid-a"], ["b", "toB", "lid-b"]] as const) { st[x] += max(-fast * dt, min(fast * dt, st[y] - st[x])); s.drive(id, st[x]); } lids.forEach((l, i) => { const r = reach(max(0, s.joint(i ? "lid-b" : "lid-a").q)); s.w.put_(l.tube, [r.lean]); s.w.put_(l.rod, [(r.long - RAM.rest) / 1000]); }); if (st.charging) st.soc = min(95, st.soc + (dt * 80) / 12); },
        hud: (): [string, string][] => [["Lids", st.a > OPEN - 0.05 && st.b > OPEN - 0.05 ? "open" : st.a + st.b < 0.05 ? "shut" : "moving"], ["Battery", `${R(st.soc)}%${st.charging ? ", charging" : ""}`], ["Dock", st.says]],
        skills: {
          *round() { st.charging = false; st.says = "checking the weather"; yield* wait(s, 1.5, "Wind 3 m/s, no rain, battery warm: good to go"); st.says = "opening"; yield* to(true); st.says = "drone away"; st.soc = 95; yield* fly(HIGH, "The drone climbs out and flies its round"); yield* wait(s, 2, "Out on its round"); st.soc = 15; st.says = "drone landing"; yield* fly(0, "It comes back, steered by the dock's satellite corrections"); st.says = "shutting"; yield* to(false); st.says = "charging"; st.charging = true; while (st.soc < 95) yield `Charging at ${amps} A. One second here is ${(mins / 12).toFixed(1)} minutes`; st.charging = false; st.says = "shut, and ready"; yield* wait(s, 1, `Charged. That takes ${R(mins)} minutes`); },
          *open() { const on = st.toA === 0; st.charging = false; if (st.up > 0) yield* fly(0, "The drone lands first"); st.says = on ? "open" : "shut"; yield* to(on); },
          *storm() { st.says = "staying shut"; yield* wait(s, 3, `Wind 15 m/s. It opens in up to ${WIND}, so it stays shut and tells you why`); st.says = "shut, and ready"; },
        } };
    }
  },
  ready: [{ ask: "a dock so a drone can inspect a site by itself, round the clock", name: "Roost", blurb: "It opens, the drone goes to work, and it's charging again before you've read the pictures.", set: { fits: "big" }, look: { color: "#d9dbd6", accent: "#ff501d", label: "" } }],
};

/** What runs on its computer. */
const program = (o: { amps: number; cells: number; secs: number }) => `# Runs the dock: decides if it's fit to fly, opens, sends the drone on its round, takes it back and charges it.
# pip install pymavlink gpiozero adafruit-circuitpython-bme280 adafruit-circuitpython-sht31d pyserial
import threading, time
import adafruit_sht31d, board, serial
from adafruit_bme280 import basic
from gpiozero import Button, DigitalOutputDevice, Motor
from pymavlink import mavutil

WIND_MAX = 8         # m/s it will send the drone out in
COLD, HOT = 5, 40    # degrees C the battery may charge between
FULL = 95            # per cent
LID_SECONDS = ${Math.ceil(o.secs + 4)}     # a lid that takes longer than this is stuck
ROUNDS = ["09:00", "15:00", "21:00", "03:00"]
CUP = 0.45           # metres of wind for each turn of the cups. Check it against a hand meter

left, right = Motor(12, 13), Motor(18, 19)
left_shut, right_shut = Button(5, pull_up=None, active_state=False), Button(6, pull_up=None, active_state=False)
charger, heater, fan = DigitalOutputDevice(17), DigitalOutputDevice(22), DigitalOutputDevice(23)
rain = Button(25, pull_up=None, active_state=False)
turns = 0
def turned():
    global turns
    turns += 1
cups = Button(24)
cups.when_pressed = turned
i2c = board.I2C()
inside, outside = basic.Adafruit_BME280_I2C(i2c, address=0x76), adafruit_sht31d.SHT31D(i2c)
drone = mavutil.mavlink_connection("/dev/ttyUSB0", baud=57600)
gps = serial.Serial("/dev/ttyUSB1", 115200, timeout=0.2)
wire = threading.Lock()

def corrections():  # the dock never moves, so its receiver tells the drone's how wrong the satellites are
    n = 0
    while True:
        data = gps.read(180)
        if data:
            with wire:
                drone.mav.gps_rtcm_data_send((n & 31) << 3, len(data), data.ljust(180, b"\\0"))
            n += 1

def wind(secs=5):
    before = turns
    time.sleep(secs)
    return (turns - before) * CUP / secs

def drone_says(kind, secs=3):
    return drone.recv_match(type=kind, blocking=True, timeout=secs)

def battery():
    s = drone_says("BATTERY_STATUS")
    return (s.battery_remaining, s.temperature / 100) if s else (None, None)

def move(lid, up, shut):  # the rams stop themselves at each end
    (lid.forward if up else lid.backward)()
    time.sleep(LID_SECONDS)
    lid.stop()
    if not up and not shut.is_pressed:
        raise RuntimeError("A lid didn't shut. Something is in the way.")

def open_up():
    charger.off()  # the plates are never live with the lids open
    move(left, True, left_shut)
    move(right, True, right_shut)

def shut():
    move(right, False, right_shut)
    move(left, False, left_shut)

def why_not():
    level, heat = battery()
    if rain.is_pressed: return "it's raining"
    if wind() > WIND_MAX: return "it's too windy"
    if level is None: return "the drone isn't answering"
    if level < FULL - 5: return f"the battery is at {level}%"
    if outside.temperature < -10: return "it's too cold"

def landed():
    s = drone_says("EXTENDED_SYS_STATE")
    return s is not None and s.landed_state == mavutil.mavlink.MAV_LANDED_STATE_ON_GROUND

def fly():
    no = why_not()
    if no:
        return print("Staying in:", no)
    open_up()
    with wire:
        drone.set_mode_auto()  # the round is stored on the drone, and ends with a landing on the dock
        drone.arducopter_arm()
        drone.mav.command_long_send(drone.target_system, drone.target_component, mavutil.mavlink.MAV_CMD_MISSION_START, 0, 0, 0, 0, 0, 0, 0, 0)
    time.sleep(20)
    while not landed():
        time.sleep(1)
    drone.arducopter_disarm()
    time.sleep(3)
    shut()

def look_after():  # once every few seconds, shut or not
    level, heat = battery()
    closed = left_shut.is_pressed and right_shut.is_pressed
    air = inside.temperature
    heater.value = closed and air < COLD + 3
    fan.value = air > 32 or (heat is not None and heat > HOT - 5)
    charger.value = closed and level is not None and level < FULL and COLD < heat < HOT and air < 45

drone.wait_heartbeat()
drone.mav.command_long_send(drone.target_system, drone.target_component, mavutil.mavlink.MAV_CMD_SET_MESSAGE_INTERVAL, 0, 245, 500000, 0, 0, 0, 0, 0)
threading.Thread(target=corrections, daemon=True).start()
done = ""
while True:
    now = time.strftime("%H:%M")
    if now in ROUNDS and now != done:
        done = now
        fly()
    look_after()
    time.sleep(2)
`;
