// The gimbal a drone's camera hangs in: a motor for each way it turns, the arms between them, and the board that runs them. Each one is sized for the camera it holds, and each one is a real joint in the simulator with only as much push as its motor has.
import { finding, type Finding } from "../lab/finding";
import { dot, turned, type Vec } from "../sim/engine";
import { EYES, eyePart } from "./airparts";
import type { Built, Item, Maker } from "./model";
import { bit, type Bought, metal, part } from "./shelf";
import { box, hull, join, rod, type Solid } from "./solid";

const GREY = "#9a9da0", G = 9.80665, RAD = Math.PI / 180, r1 = (v: number) => Math.round(v * 10) / 10;
/** What a gimbal motor of some weight can hold with, N·m. A 42.3 g iPower GM2804 is sold as 250 to 350 g·cm, and this goes through the middle of that. Heavier ones go up to the 124 g GM4108H at the low end of its 1200 to 1800. Lighter ones are a careful guess from those two. */
export const holdOf = (g: number) => 0.0294 * (g / 42.3) ** (g < 42.3 ? 1.2 : 1.29);
const weighs = (nm: number) => Math.max(1, 42.3 * (nm / 0.0294) ** (1 / (nm < 0.0294 ? 1.2 : 1.29)));
/** How far a bank it can hold its aim in, with the wind steady from one side. */
const BANK = Math.sin(20 * RAD);
export type Axis = "turn" | "lean" | "tilt";
/** How far each joint can go before it touches something, degrees. */
export const REACH: Record<Axis, [number, number]> = { turn: [-38, 38], lean: [-35, 35], tilt: [-60, 115] };
/** Where each camera balances, ahead of the middle of its shape, as a share of its size. The tilting axle goes through there. A test weighs the finished ones to see it's still so. */
const MID: Record<string, number> = { "cam-half": 0.1513, "cam-wide": 0.1373, "cam-round": 0, "cam-three": 0.1173, "cam-inch": 0.112, "cam-twin": 0.1011, "cam-trio": 0.0189, "cam-map": 0.0835, "cam-heat": 0.085, "cam-cine": 0.0603 };
/** The room a camera needs to tilt in, from its axle, mm. */
export const hangTop = (id: string) => EYES[id].ball * (id === "cam-trio" ? 0.53 : id === "cam-map" || id === "cam-heat" ? 0.63 : 0.58);

export type Hang = { id: string; axes: Axis[]; g: Record<Axis | "head" | "arm" | "yoke" | "board", number>; rad: Record<Axis, number>; long: Record<Axis, number>; /** Where the turning axle is behind the camera, and how far to the side the camera balances, mm. */ xp: number; yc: number; back: number; thin: number; y0: number };
const had = new Map<string, Hang>();
/** How high over the lean axle the turning motor has to start, so the arm can lean without touching it. */
const under = (rad: Record<Axis, number>, long: Record<Axis, number>, b: number) => { const y = Math.sqrt(Math.max(0, rad.turn ** 2 - (long.lean / 2) ** 2)), a = REACH.lean[1] * RAD; return y * Math.sin(a) + Math.max(b * 0.12, rad.lean * 0.8) * Math.cos(a) + 1.4 + b * 0.035; };
/** Works out every piece of the gimbal for one camera. The total is the camera's own listed weight, so a stronger motor leaves less for the camera. */
export function hangOf(id: string): Hang {
  const got = had.get(id); if (got) return got; const e = EYES[id], b = e.ball, r = b / 2, three = e.axes === 3, kind = id.slice(4), top = hangTop(id), y0 = r * (kind === "cine" ? 0.8 : kind === "twin" ? 0.78 : 1) + 0.4, thin = Math.max(1.4, b * 0.06), board = Math.max(0.8, Math.min(9, e.g * 0.035)), arm = three ? e.g * 0.06 : 0, yoke = e.g * (three ? 0.04 : 0.09);
  const g = { turn: three ? 2 : 0, lean: three ? 1.5 : 0, tilt: 1, head: 0, arm, yoke, board }; let xp = 0, yc = 0, rad = { turn: 0, lean: 0, tilt: 0 }, long = { ...rad };
  for (let i = 0; i < 12; i++) {
    // Flat ones, about 3 g to the cubic centimetre. The turning one has to go between the lean motor and the top of the camera.
    const size = (m: number, flat: number): [number, number] => { const cc = (m / 3) * 1000, h = Math.cbrt((cc * 4 * flat * flat) / Math.PI); return [h / flat / 2, h]; }; [rad.tilt, long.tilt] = size(g.tilt, 0.5); [rad.lean, long.lean] = three ? size(g.lean, 0.6) : [0, 0]; [rad.turn, long.turn] = three ? size(g.turn, 0.42) : [0, 0];
    g.head = e.g - g.turn - g.lean - g.tilt - arm - yoke - board; const zb = under(rad, long, b); xp = three ? -Math.max(top + thin + 0.8 + long.lean / 2, Math.sqrt(Math.max(0, (top + 0.6) ** 2 - zb ** 2)) + rad.turn) : 0; const side = y0 + long.tilt / 2, carried = g.head + arm + g.tilt; yc = three ? (g.tilt * side + arm * side * 0.6) / carried : 0;
    // What each has to do: hold what isn't balanced, and swing its load faster than the drone rocks. Then half as much again.
    const k = 1e-6, headI = g.head * (0.4 * b) ** 2 * k * 1e-3, need: Record<Axis, number> = { tilt: g.head * 1e-3 * G * 0.03 * b * 1e-3 + headI * 60, lean: carried * 1e-3 * G * 0.02 * b * 1e-3 + (headI + g.tilt * 1e-3 * side ** 2 * k) * 60, turn: carried * 1e-3 * G * -xp * 0.9e-3 * BANK + (headI + carried * 1e-3 * xp ** 2 * k) * 20 };
    g.tilt = weighs(need.tilt * 1.5); if (three) { g.lean = weighs(need.lean * 1.5); g.turn = weighs(need.turn * 1.5); }
  }
  const back = three ? -xp + Math.max(rad.turn, Math.hypot(rad.lean, long.lean / 2 + 1.8)) + 2.4 : top + 4.6; const out: Hang = { id, axes: three ? ["turn", "lean", "tilt"] : ["tilt"], g, rad, long, xp, yc, back, thin, y0 }; had.set(id, out); return out;
}
/** How far over the middle of the camera its gimbal reaches, mm. */
export const hangHigh = (id: string) => { const h = hangOf(id); return h.axes.length === 3 ? Math.max(hangTop(id), under(h.rad, h.long, EYES[id].ball) + h.long.turn + 1.4) : hangTop(id); };
/** How far behind the middle of the camera its mounting face is, mm. */
export const hangBack = (id: string) => hangOf(id).back;
const WORDS: Record<Axis, string> = { turn: "turns it left and right", lean: "keeps it level", tilt: "tilts it up and down" }, NOTE = "It comes with the camera. It's listed by itself because it was sized by itself";
const motor = (a: Axis, h: Hang, solid: Solid): Bought => part(`gimbal-motor-${a}`, `Gimbal ${a} motor, brushless, ${r1(h.g[a])} g, with an angle sensor`, h.g[a] / 1000, EYES[h.id].price * 0.05, [metal(solid, "#3a3d40")], { size: `⌀${r1(h.rad[a] * 2)} × ${r1(h.long[a])} mm`, note: NOTE });

export type Hung = { hang: Hang; cam: Item; motors: Record<string, Item>; board: Item; links: number[]; /** Sets how hard its board pushes, once the real weights are known. */ tune(b: Built): void; /** Can every motor hold and swing what's really on it? */ finds(b: Built): Finding[] };
/** Hangs a camera on a machine. `at` is the middle of the camera, and it looks along x. */
export function hangEye(m: Maker, on: number, id: string, at: Vec): Hung {
  const h = hangOf(id), e = EYES[id], whole = eyePart(id), b = e.ball, r = b / 2, { xp, yc, back, thin, y0, g, rad, long } = h, three = h.axes.length === 3, lim = (a: Axis) => ({ lo: REACH[a][0] * RAD, hi: REACH[a][1] * RAD }), motors: Record<string, Item> = {}, links: number[] = [];
  const head: Bought = { ...whole, kg: g.head / 1000, price: e.price * 0.72, bits: [whole.bits[0], whole.bits[2], whole.bits[4]], sees: { ...whole.sees!, gimbal: { tilt: three ? [-90, 35] : id === "cam-round" ? [-45, 30] : [-90, 30], pan: three ? [-30, 30] : [0, 0], level: three, head: [], arm: [], back: 0, drives: h.axes.map((a) => `camera-${a}`), on } } };
  const boardPart = (s: Solid, w: number, t: number): Bought => part("gimbal-board", `Gimbal controller on its mounting plate, runs ${three ? "three motors" : "one motor"}`, g.board / 1000, e.price * 0.08, [bit(s, GREY)], { size: `${r1(w)} × ${r1(t)} mm`, fix: "four small screws through its rubber dampers", note: NOTE }); let board: Item, tilt: number;
  if (three) {
    const zb = under(rad, long, b), zt = zb + long.turn / 2, high = zt + long.turn / 2 + 1.4, wide = Math.max(b * 0.6, rad.turn * 2), ya = y0 + long.tilt + thin / 2, xa = xp + long.lean / 2 + thin / 2;
    board = m.buy(on, boardPart(join(box(1.6, wide, high + b * 0.3, [-back + 0.8, yc, (high - b * 0.3) / 2], 0.6), box(xp + rad.turn + back, rad.turn * 1.7, 1.4, [(xp + rad.turn - back) / 2, yc, high - 0.7], 0.5)), wide, high + b * 0.3), at);
    const turn = m.link("camera-turn", { on, joint: "hinge", axis: [0, 0, 1], at: [at[0] + xp, at[1] + yc, at[2]], ...lim("turn") }), lean = m.link("camera-lean", { on: turn, joint: "hinge", axis: [1, 0, 0], ...lim("lean") }); tilt = m.link("camera-tilt", { on: lean, joint: "hinge", axis: [0, 1, 0], at: [-xp, -yc, 0], ...lim("tilt") }); links.push(turn, lean, tilt);
    motors.turn = m.buy(turn, motor("turn", h, rod(rad.turn, long.turn - 0.4, "z", [0, 0, zt + 0.1])));
    m.buy(turn, part("gimbal-yoke", "Gimbal yoke, magnesium", g.yoke / 1000, e.price * 0.02, [bit(join(rod(rad.turn * 0.6, 1.2, "z", [0, 0, zb - 0.3]), box(long.lean / 2 + 1.7, rad.lean, 1.2, [-long.lean / 4 - 0.85, 0, zb - 0.3]), hull(box(1.4, rad.lean, 1, [-long.lean / 2 - 0.95, 0, zb - 0.4]), rod(rad.lean * 0.9, 1.4, "x", [-long.lean / 2 - 0.95, 0, 0]))), "#33363a", "metal")], { note: NOTE }));
    motors.lean = m.buy(lean, motor("lean", h, rod(rad.lean, long.lean, "x")));
    m.buy(lean, part("gimbal-arm", "Gimbal arm, magnesium", g.arm / 1000, e.price * 0.03, [bit(join(hull(rod(rad.lean * 0.8, thin, "x", [xa - xp, 0, 0]), rod(b * 0.12, thin, "x", [xa - xp, ya - yc - b * 0.05, 0])), hull(rod(b * 0.12, thin, "y", [xa - xp, ya - yc, 0]), rod(Math.max(b * 0.12, rad.tilt * 0.85), thin, "y", [-xp, ya - yc, 0]))), "#33363a", "metal")], { note: NOTE }));
    motors.tilt = m.buy(lean, motor("tilt", h, rod(rad.tilt, long.tilt, "y", [0, y0 + long.tilt / 2, 0])), [-xp, -yc, 0]);
  } else {
    const yf = r + 1.3, arc = Math.max(r * 0.42, rad.tilt * 0.8); board = m.buy(on, boardPart(box(1.6, b * 0.62, b * 0.62, [-back + 0.8, 0, 0], 0.7), b * 0.62, b * 0.62), at);
    m.buy(on, part("gimbal-fork", "Fork that holds the camera on both sides", g.yoke / 1000, e.price * 0.03, [bit(join(...[1, -1].map((q) => hull(rod(arc, 2.2, "y", [0, q * yf, 0]), box(2, 2.2, r * 0.9, [-back + 2.8, q * yf, 0]))), box(1.6, b + 4.8, r * 0.9, [-back + 2.4, 0, 0])), "#33363a", "metal")], { note: NOTE }), at);
    motors.tilt = m.buy(on, motor("tilt", h, rod(rad.tilt, long.tilt, "y", [0, yf + 1.1 + long.tilt / 2, 0])), at); tilt = m.link("camera-tilt", { on, joint: "hinge", axis: [0, 1, 0], at, ...lim("tilt") }); links.push(tilt);
  }
  const cam = m.buy(tilt, head, [-MID[id] * b, 0, 0]), first = m.m.drives.length; h.axes.forEach((a, i) => m.drive(`camera-${a}`, links[i], { max: holdOf(g[a]), top: 0 }));
  /** Weight, balance point and inertia of everything past one joint, about its axle, seen from the machine. */
  const past = (b2: Built, i: number) => { const ls = links.slice(i), base = b2.rest[links[i]], ax = turned(base.turn, m.m.links[links[i]].axis); let kg = 0, I = 0; const off: Vec = [0, 0, 0]; for (const l of ls) { const x = b2.links[l], c = turned(b2.rest[l].turn, x.com), p = [0, 1, 2].map((k) => (b2.rest[l].at[k] - base.at[k]) / 1000 + c[k]) as Vec, u = dot(p, ax), q = p.map((v, k) => v - u * ax[k]) as Vec, R = b2.rest[l].turn, own = [0, 1, 2].reduce((t, k) => t + (R[k] * ax[0] + R[3 + k] * ax[1] + R[6 + k] * ax[2]) ** 2 * x.spin[k], 0); kg += x.kg; I += own + x.kg * dot(q, q); for (const k of [0, 1, 2]) off[k] += x.kg * q[k]; } return { kg, I, /* kg·m off the axle */ off: Math.hypot(...off) }; };
  return { hang: h, cam, motors, board, links,
    tune(b2) { h.axes.forEach((_, i) => { const { I } = past(b2, i), w = 80; Object.assign(m.m.drives[first + i], { kp: I * w * w, kd: 1.8 * I * w }); }); },
    finds: (b2) => h.axes.map((a, i) => { const p = past(b2, i), hold = p.off * G * (a === "turn" ? BANK : 1), swing = p.I * (a === "turn" ? 20 : 60), need = (hold + swing) * 1000, has = holdOf(g[a]) * 1000; return finding({ id: `gimbal-${a}`, name: `Camera's ${a} motor`, piece: motors[a].type, value: need, limit: has, unit: "mN·m", better: "less", says: `The motor that ${WORDS[a]} needs ${need.toFixed(2)} mN·m at the worst and has ${has.toFixed(2)}.`, how: "What isn't balanced about its axle, plus swinging the camera faster than the drone rocks", sums: [["Out of balance", `${(p.off * 1e6).toFixed(1)} g·mm`], [a === "turn" ? "To hold it in a 20° bank" : "To hold it still", `${(hold * 1000).toFixed(2)} mN·m`], ["To swing it", `${(swing * 1000).toFixed(2)} mN·m`]], source: "Motor strength scaled from the iPower GM2804, 42.3 g and 250 to 350 g·cm", limits: "The motor's strength is typical for its weight. Check the one you get" }); }) };
}
/** The gimbal's own wiring. Its board drives each motor on three wires and reads how far each has turned. A level sensor in the camera tells it which way is up. */
export function wireHang(m: Maker, h: Hung, o: { power: string; talk?: [tx: string, rx: string]; steer?: string; cam: string }) {
  const e = EYES[h.hang.id], wire = (...l: [string, string][]) => l; m.comp("A", "module", `Gimbal controller on its mounting plate`, [...wire([o.power === "5V" ? "5V" : "VBAT", o.power], ["GND", "GND"], ["3V3", "GIM_3V3"], ["SDA", "GIM_SDA"], ["SCL", "GIM_SCL"]), ...(o.talk ? wire(["TX", o.talk[0]], ["RX", o.talk[1]]) : []), ...(o.steer ? wire(["PWM", o.steer]) : []), ...h.hang.axes.flatMap((a) => wire(...["A", "B", "C"].map((q): [string, string] => [`${a}-${q}`, `GIM_${a.toUpperCase()}_${q}`]), [`${a}-angle`, `GIM_${a.toUpperCase()}_ANGLE`]))]);
  for (const a of h.hang.axes) m.comp("M", "M3", `Gimbal ${a} motor, ${r1(Math.max(0.2, Math.sqrt(h.hang.g[a] / 42)))} A when stuck, with an angle sensor`, wire(...["A", "B", "C"].map((q): [string, string] => [q, `GIM_${a.toUpperCase()}_${q}`]), ["3V3", "GIM_3V3"], ["GND", "GND"], ["ANGLE", `GIM_${a.toUpperCase()}_ANGLE`]));
  m.comp("A", "module", e.name, wire([o.power === "5V" ? "5V" : "VBAT", o.power], ["GND", "GND"], ["CAM", o.cam], ["3V3", "GIM_3V3"], ["SDA", "GIM_SDA"], ["SCL", "GIM_SCL"]));
}
