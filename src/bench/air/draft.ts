// From sums to a drawing. The sizing says how big and how heavy; this picks parts you can buy to match, sets them out, and adds up what they weigh and drag.
// Real parts never come to quite what the sums said. So the difference goes back to the sizing, which finds the best shape again knowing it, and round it goes until the two agree. Then the drawing is flown and bent in the sums, and whatever fails goes back the same way.
import { EYES, eyeBack, packPart, packs, type Pack } from "../machine/airparts";
import { heft, tall, wide, type Slice } from "../machine/families/foam";
import { deep, reach, rub, shape, spot, TUBES, wallOf, type Surface } from "../machine/families/wings";
import { CH } from "../machine/brains/wing";
import { escFor, flatOut, inch, pull } from "../machine/power";
import { BOARD, BRUSHLESS, propeller, servo, SERVOS, sizeOf, type Bought, type Brushless } from "../machine/shelf";
import { join, pod, put } from "../machine/solid";
import type { Engine, Prop, Vec } from "../sim/engine";
import { conceive, tune, type Concept } from "./concept";
import { airOf, flights, type Air, type Flyer } from "./flies";
import { edgeOf, type Half } from "./holds";
import { wired } from "./engines";
import { LAYOUTS } from "./layouts";
import { filled, G, type Mission } from "./mission";
import { breezy, PULL, type Learnt, type Sized, sizeUp } from "./size";
import { STUFF } from "../machine/stuff";

const RHO = 1.225, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), sq = (x: number) => x * x, tubeKg = (d: number, w: number, l: number) => Math.PI * (d - w) * w * l * 1.55e-6;
/** The share of a battery it plans on using. */
export const USE = 0.85;
/** The battery as it goes in: one pack, or two the same side by side and wired together. */
export function packOf(p: Pack, tint: string): Bought { const one = packPart(p, tint); if (p.count < 2) return one; const s = one.bits[0].s, w = s.k === "box" ? s.size[1] : 40, two = (i: number) => join(...[1, -1].map((k) => put(one.bits[i].s, [0, (k * (w + 1)) / 2, 0]))), size = sizeOf(one); return { ...one, type: one.type + "x2", name: `Two ${one.name}s, side by side`, kg: one.kg * 2, price: one.price * 2, size: `${Math.round(size[0])} × ${Math.round(size[1] * 2 + 1)} × ${Math.round(size[2])} mm the pair`, note: `${one.note ?? ""}${one.note ? ". " : ""}Buy two the same, on the same day, and only ever charge and join them when both are full`, bits: [{ ...one.bits[0], s: join(two(0), put({ k: "box", size: [size[0] * 0.9, 4, size[2] * 0.7] } as never, [0, 0, 0])) }, ...one.bits.slice(1).map((b, i) => ({ ...b, s: two(i + 1) }))] }; }
/** How big it is outside, two or one. */
export const packSize = (p: Pack): Vec => { const [l, w, h] = sizeOf(packPart(p, "#fff")); return [l, p.count > 1 ? w * 2 + 1 : w, h]; };
/** The smallest tube that holds a wing up in the hardest pull it's made for: the wing's lift, less its own weight and what hangs on it. The same sums the finished one is tested with, with a twentieth in hand. */
function sparOf(kg: number, b: number, wingKg: number, hang: { y: number; kg: number }[], deepest: number, more: number, /** Hardest it gets pulled, g. */ g: number): { d: number; w: number; ok: boolean; /** How fat it would like to be, over the room there is. */ over: number } {
  const L = b / 2000, n = g * G * 1.05, M = n * ((kg / 2) * (4 / (3 * Math.PI)) * L - ((wingKg / 2) * L) / 2 - hang.reduce((a, h) => a + h.kg * h.y, 0)), sag = n * ((kg / 2) * 0.092 * L ** 3 - ((wingKg / 2) * L ** 3) / 8 - hang.reduce((a, h) => a + (h.kg * sq(h.y) * (3 * L - h.y)) / 6, 0)), all = TUBES.flatMap(([d, w]) => (d >= 12 && w < 2 ? [[d, w], [d, 2]] : [[d, w]])).sort((p, q) => (p[0] - p[1]) * p[1] - (q[0] - q[1]) * q[1]), can = all.filter(([d]) => d <= deepest), stiff = ([d, w]: number[]) => d ** 4 - (d - 2 * w) ** 4, does = ([d, w]: number[], more = 1) => { const D = d / 1000, I = (Math.PI / 64) * (D ** 4 - (D - (2 * w) / 1000) ** 4); return (M * more * D) / 2 / I < STUFF.carbontube.ok && (sag * more) / (STUFF.carbontube.e * I) < L * 0.15; };
  /* A wing that flutters asks for more than strength does. If there's no room for that much, it gets the stiffest there is room for. */ const it = can.find((t) => does(t, more)) ?? [...can].sort((p, q) => stiff(q) - stiff(p))[0] ?? TUBES[0], want = all.filter((t) => does(t)).reduce((a, [d]) => Math.min(a, d), 40); return { d: it[0], w: it[1], ok: does(it), over: want / deepest };
}
/** Watts for the flight controller, receiver, GPS and long-range radio. */
const BRAINS = 9;
/** A weight and where it is, mm. `pair` is one on each side, each this heavy. */
type Load = { name: string; kg: number; at: Vec; pair?: boolean };
export type Draft = ReturnType<typeof draft>;
/** How one propeller does at every speed, read off a table worked out once. Trying each motor on each propeller at each speed the long way takes minutes; this takes none, and only the ones worth having are then worked out properly. */
const cards = new Map<string, { dj: number; ct: number[]; cq: number[] }>();
const cardFor = (e: Engine, p: Prop) => { const key = `${p.d.toFixed(5)}:${p.pitch.toFixed(5)}`; let c = cards.get(key); if (!c) cards.set(key, (c = e.table(p, 95 / (Math.PI * p.d), 0, 0.12, 12))); return c; };
const read = (l: number[], x: number) => { const i = clamp(Math.floor(x), 0, l.length - 2); return l[i] + (l[i + 1] - l[i]) * (x - i); };
/** What it takes to spin this propeller at `n`, near enough to choose by. */
const guess = (c: ReturnType<typeof cardFor>, p: Prop, m: Brushless, n: number, v: number) => { const j = v / (n * p.d) / c.dj, ke = 60 / (2 * Math.PI * m.kv), thrust = read(c.ct, j) * RHO * n * n * p.d ** 4, amps = Math.max(0, (read(c.cq, j) * RHO * n * n * p.d ** 5) / ke) + m.i0, volts = 2 * Math.PI * n * ke + amps * m.ohm; return { thrust, amps, volts, watts: (volts * amps) / 0.95 }; };
const most = (c: ReturnType<typeof cardFor>, p: Prop, m: Brushless, volts: number, v = 0) => { let lo = 5, hi = (volts * m.kv) / 60; for (let i = 0; i < 18; i++) { const n = (lo + hi) / 2, g = guess(c, p, m, n, v); if (g.volts > volts || g.amps > m.imax) hi = n; else lo = n; } return guess(c, p, m, lo, v).thrust; };
const taking = (c: ReturnType<typeof cardFor>, p: Prop, m: Brushless, thrust: number, v = 0) => { let lo = 5, hi = 900; for (let i = 0; i < 20; i++) { const n = (lo + hi) / 2; if (guess(c, p, m, n, v).thrust < thrust) lo = n; else hi = n; } return guess(c, p, m, hi, v).watts; };
/** The motor and propeller that lift a quarter of it for the least weight, counting the battery its hovering takes and the tube that holds them out. It has to be able to hang about for two minutes more than planned, for a landing somebody walks into, and blow no harder than 15 kg on each square metre, or it digs up the grass it lands on. */
function lifter(e: Engine, kg: number, cells: number, hover: number, wide: number) {
  const tries: { motor: Brushless; prop: Prop; esc: number; cost: number }[] = [];
  for (const motor of BRUSHLESS) { if (motor.cells[1] < cells || motor.cells[0] > cells) continue; for (let i = Math.ceil(motor.prop[0] * 2) / 2; i <= motor.prop[1] + 1e-6 && i <= wide; i += 0.5) { const prop: Prop = { d: inch(i), pitch: inch(i * 0.42), blades: 2, wide: false }; if (kg / (Math.PI * sq(prop.d)) > 15) continue; const c = cardFor(e, prop); if (most(c, prop, motor, cells * 3.65) * 4 < kg * G * PUSH * 0.94) continue; const watts = taking(c, prop, motor, (kg * G * 1.04) / 4), esc = escFor(motor.imax); tries.push({ motor, prop, esc, cost: 4 * (motor.g / 1000 + propeller(prop.d, prop.pitch, 2, 1).kg + BOARD.esc(esc).kg + prop.d * 0.12) + (4 * watts * (hover + 120)) / 3600 / 185 }); } }
  for (const t of tries.sort((a, b) => a.cost - b.cost)) { const top = flatOut(e, t.prop, t.motor, cells * 3.65).thrust * 4; if (top >= kg * G * PUSH) return { ...t, top, watts: pull(e, t.prop, t.motor, (kg * G * 1.04) / 4).watts }; } return undefined;
}
/** How many times its own weight the lifting motors can pull flat out. Under about 1.8 there's too little left to hold it level in a gust. */
const PUSH = 1.85;
/** The motor and propeller that push it along for the least weight, counting the battery the whole trip takes. It also has to give a third of the weight standing still, to get through the change-over. */
function pusher(e: Engine, kg: number, cells: number, drag: number, v: number, secs: number, wide: number, /** What it drags at the fastest it was asked to go, and how fast that is. */ dash?: { v: number; drag: number }) {
  const tries: { motor: Brushless; prop: Prop; esc: number; cost: number }[] = [], quick = (c: ReturnType<typeof cardFor>, p: Prop, mo: Brushless) => !dash || most(c, p, mo, cells * 3.5, dash.v) >= dash.drag * 1.03;
  for (const motor of BRUSHLESS) { if (motor.cells[1] < cells || motor.cells[0] > cells) continue; for (let i = Math.ceil(motor.prop[0]); i <= motor.prop[1] + 1e-6 && i <= wide; i++) for (const r of [0.5, 0.6, 0.7, 0.8]) { const prop: Prop = { d: inch(i), pitch: inch(Math.round(i * r * 2) / 2), blades: 2, wide: false }, c = cardFor(e, prop); if (most(c, prop, motor, cells * 3.65) < kg * G * 0.31 || most(c, prop, motor, cells * 3.5, v * 1.15) < drag * 1.32 || !quick(c, prop, motor)) continue; const watts = taking(c, prop, motor, drag, v), esc = escFor(motor.imax); tries.push({ motor, prop, esc, cost: motor.g / 1000 + propeller(prop.d, prop.pitch, 2, 1).kg + BOARD.esc(esc).kg + (watts * secs) / 3600 / 200 }); } }
  for (const t of tries.sort((a, b) => a.cost - b.cost)) { const still = flatOut(e, t.prop, t.motor, cells * 3.65).thrust; if (still >= kg * G * 0.33 && flatOut(e, t.prop, t.motor, cells * 3.5, v * 1.15).thrust >= drag * 1.4 && (!dash || flatOut(e, t.prop, t.motor, cells * 3.5, dash.v).thrust >= dash.drag)) return { ...t, still, watts: pull(e, t.prop, t.motor, drag, v).watts }; } return undefined;
}
/** Two weights within half a percent of each other want the same motor, so the search is only done once for both, at the heavier. */
const lifts = new Map<string, ReturnType<typeof lifter>>(), pushes = new Map<string, ReturnType<typeof pusher>>();
function kept<T>(had: Map<string, T>, by: number[], make: (...by: number[]) => T): T { const step = by.map((x) => (Number.isInteger(x) || x <= 0 ? x : Math.exp(Math.ceil(Math.log(x) / 0.005) * 0.005))), key = step.map((x) => x.toPrecision(6)).join(); if (had.size > 400) had.clear(); if (!had.has(key)) had.set(key, make(...step)); return had.get(key)!; }
/** How tall a winglet is beside the whole span, and how many degrees it leans out. */
const WINGLET = 0.062, SPLAY = 14;
/** How many cells its battery may have, one after another. These are what motors this size are sold for. */
const VOLTS = [4, 6];
/** Sets one out. Millimetres, with the wing's quarter chord at x = 0. */
export function draft(e: Engine, m: Mission, s: Sized, learnt: Learnt = {}, /** About what the parts came to last time, kg. */ near = s.kg, /** How many cells to try. */ volts = VOLTS) {
  const w = s.wing!, up = s.layout.rises, thick = clamp(w.tc, 0.115, 0.14), mat = s.make === "foam" ? ("epp" as const) : ("sheeted" as const), eye = m.eye ? EYES[m.eye] : undefined, pair = [1, -1];
  // The weight it was sized at isn't what these parts come to, so set it out again at its own weight until that stands still. The wing grows and shrinks with it, so each square metre always carries what the sums settled on. Each kilogram more brings a bit more with it, so two tries say how far to jump to the end.
  const /* as hard as they asked, and never less than one this size is always built for */ hard = Math.max(PULL.not, m.pull); let hangs = [{ y: 0, kg: 0 }], wingKg = 0, kg = near, cells = 6;
  // Small motors want fewer cells and big ones want more, so it's set out both ways, and the lighter one is kept.
  const sound: ReturnType<typeof settle>[] = []; let no: unknown; for (const n of volts) try { sound.push(settle(n)); } catch (x) { no = x; } if (!sound.length) throw no;
  return sound.sort((a, b) => Number(b.held) - Number(a.held) || a.kg - b.kg)[0];

  function settle(n: number) {
    cells = n; hangs = [{ y: 0, kg: 0 }]; wingKg = 0; kg = Math.min(near, s.kg * 1.4); let kit = fit1(), was: [number, number] | undefined;
    for (let i = 0; i < 9 && Math.abs(kit.kg / kg - 1) > 0.003; i++) { const now = kit.kg, slope = was && Math.abs(kg - was[0]) > 1e-4 ? clamp((now - was[1]) / (kg - was[0]), 0, 0.85) : 0.4; was = [kg, now]; kg = Math.min(kg * 1.5, Math.max(kg * 0.6, kg + (now - kg) / (1 - slope))); kit = fit1(); }
    return { ...kit, m, sized: s, up, thick, mat, cells, eye, learnt };
  }

  function fit1() {
    const grow = Math.sqrt(kg / s.kg), /* no wider than they asked, winglets and all: the wing keeps its area, so it gets deeper instead */ b = Math.min(Math.round(w.b * grow * 100) * 10, Number.isFinite(m.span) ? Math.floor((m.span * 1000 - 8) / (1 + 2 * WINGLET * Math.sin((SPLAY * Math.PI) / 180)) / 10) * 10 : Infinity), mean = (w.b * w.c * grow * grow * 1e6) / b, chord: [number, number] = [mean * 1.1, mean * 0.9], S = (b * mean) / 1e6, armLong = w.arm * grow;
    const lift = up ? kept(lifts, [kg, m.hover, Math.floor((b * 0.62) / 25.4), cells], (k, hover, wide) => lifter(e, k, cells, hover, wide / 2)) : undefined; if (up && !lift) throw new Error(`No motor on the shelf lifts one this heavy: ${kg.toFixed(1)} kg`);
    const R = lift ? lift.prop.d * 500 : 0, room = eye ? eye.ball : 0, own = eye ? eye.g / 1000 : 0, hold = holdFor(m.payload - own);
    // ---- the tubes: each holds a lifting motor flat out at its end, and the tail in a hard pull-up ----
    const arm0 = R + chord[0] * 0.5 + 12, M = lift ? ((lift.top / 4) * (arm0 - chord[0] * 0.25)) / 1000 : (kg * G * 0.6 * armLong) / 2, boom = TUBES.map(([d]) => d).find((d) => { if (d < 12 || d > 25) return false; const D = d / 1000, I = (Math.PI / 64) * (D ** 4 - (D - (2 * wallOf(d)) / 1000) ** 4); return (M * D) / 2 / I < 110e6 && (M * sq(arm0 / 1000)) / (3 * 80e9 * I) < (arm0 / 1000) * 0.012; }) ?? 25, r = boom / 2;
    // ---- battery ----
    let pack: Pack = kitPack(kg * 60), flown: Air | undefined; let out!: ReturnType<typeof lay>;
    for (let i = 0; i < 5; i++) { out = lay(pack); const next = kitPack(out.need); if (next === pack || (next.kg === pack.kg && next.wh === pack.wh)) break; if (i > 2 && next.wh < pack.wh) break; pack = next; }
    return out;

    function kitPack(wh: number): Pack { const amps = Math.max((lift?.watts ?? 0) * 4 * 1.9, kg * 60) / (cells * 3.5), list = packs(cells, ["pouch", "round", "solid"], 2).filter((p) => p.burst * 0.85 >= amps); return list.find((p) => p.wh * USE >= wh) ?? list.at(-1)!; }
    function lay(pack: Pack) {
      const bat = packSize(pack), held = sparOf(kg, b, wingKg, hangs, mean * 0.94 * thick - 2.6, learnt.spar ?? 1, hard), spar = held.d, wall = held.w, fw = Math.max(70, bat[1] + 24, room * 0.9, hold ? hold.w + 42 : 0), by = Math.max(R + 14, R * 0.94 + fw * 0.3, Math.min(s.prop?.d ?? 0.3, 0.36) * 500 + r + 16, fw / 2 + 40), span = b / 2;
      // ---- wing ----
      const wingAt = (z: number): Surface => ({ id: "wing", name: "Wing", lead: [chord[0] / 4, 0, z], span, chord, sweep: (chord[0] - chord[1]) / 4, rise: b * 0.012, twist: [2.6, 0.2], thick, camber: 0.03, flap: { from: Math.max(0.56, (by + 40) / span + 0.05), to: 0.95, share: 0.25, channel: CH.roll, split: true, throw: 20, name: "Aileron" }, mat, spar, wall }), lowest = (q: Surface, f: number, from = 0.05) => Math.min(...Array.from({ length: 20 }, (_, i) => from + ((1 - from) * i) / 19).map((x) => spot(q, 1, f, x, -deep(q, f, x))[2]));
      const P = 3, drop = lowest(wingAt(0), 0), fixed = chord[0] * 0.07 - drop + 2.5 + P * 2 + (hold ? hold.h + P + 15 : 14), fh = Math.max(fw * 0.86, fixed + Math.max(34, bat[2] + 6)), wz = fh / 2 - chord[0] * 0.07, zp = wz + drop - 2.5, top = zp - P - (fh - fixed), wing = wingAt(wz), zb = lowest(wing, by / span) - r - 3.2;
      const target0 = -chord[0] * 0.02, bx = lift ? Math.max(R + chord[0] * 0.5 + 6, lift.motor.d + chord[0] * 0.62) : 0;
      // ---- tail: two fins leaning in from the ends of the booms until they meet. Leant over, one pair does for both jobs, and how far they lean shares the area out between them ----
      const need = { h: w.Sh * grow * grow * armLong, v: w.Sv * grow * grow * armLong }, tx = up ? target0 - bx - R - 20 : -Math.max(armLong * 1000, chord[0] * 2.6), arm = (-tx + 30) / 1000, Sh = need.h / arm, Sv = need.v / arm, lean = clamp(Math.atan(Math.sqrt(Sv / Sh)), 0.62, 0.84), off = r + 3.4, long = by / Math.cos(lean) - off - 5, ct = Math.max(up ? 98 : 90, ((Sh + Sv) / 2 / (long / 1000)) * 1000);
      const tail: Surface = { id: "tail", name: "Tail fin", fin: true, pair: true, vee: true, tail: true, lead: [tx, by - Math.cos(lean) * off, zb + Math.sin(lean) * off], span: long, chord: [ct * 1.08, ct * 0.92], sweep: ct * 0.22, lean: (lean * 180) / Math.PI - 90, thick: ct < 125 ? 0.115 : 0.1, flap: { from: 0.13, to: 0.93, share: 0.3, channel: CH.pitch, throw: 24, name: "Ruddervator" }, mat: "epp" };
      const tipZ = wing.lead[2] + wing.rise!, wl = b * WINGLET, winglet: Surface = { id: "winglet", name: "Winglet", fin: true, pair: true, lead: [chord[0] / 4 - wing.sweep! - 1, span, tipZ - 3], span: wl, chord: [chord[1] * 0.97, chord[1] * 0.52], sweep: chord[1] * 0.55, lean: SPLAY, thick: 0.09, mat: "epp" };
      const boomA = tx - ct * 1.0, boomB = up ? target0 + bx + (lift!.motor.d / 2 + 6) : chord[0] * 0.3, surfaces = [wing, tail, winglet];
      // ---- drag with no lift, m² ----
      const v0 = s.v, area = (q: Surface, n = 2) => ((q.chord[0] + q.chord[1]) / 2 / 1e6) * q.span * n, skin = (q: Surface) => area(q) * rub((q.chord[0] + q.chord[1]) / 2000, v0, q.thick!), H = fh / 2, te = spot(wing, 1, 0, 1)[2];
      // The pod is as long as it has to be for the battery to balance the rest.
      const mix = (a: number, c: number, q: number) => a + (c - a) * q, t = 6, /* the airspeed tube in the nose, and the foam it sits in, have to clear the shelf */ zn = Math.max(Math.min(top + 14, 0), top + 7.5), pz = te - 20;
      const cruise = (v: number, cda: number, k: number) => { const q = 0.5 * RHO * v * v, cl = (kg * G) / q / S; return q * (cda + k * cl * cl * S); };
      const push0 = pushFor(), pm = push0.motor, pr = Math.max(21, pm.d / 2 + 2), escP = BOARD.esc(push0.esc), eb = sizeOf(escP);
      const blen = bat[0];
      const pods = (nose: number, aft = 0) => {
        const back = Math.min(-chord[0] * 0.75 - 16, hold ? target0 - hold.l / 2 - 80 : 0) - aft * 0.7, band = (x: number, wd: number, lo: number, hi: number, n: number): Slice => [x, wd, hi - lo, (hi + lo) / 2, n], xf = Math.max(nose - fw * 1.5, chord[0] * 0.3, hold ? target0 + hold.l / 2 + 26 : 0), xr = Math.min(-chord[0] * 0.36, hold ? target0 - hold.l / 2 - 24 : 0) - aft, n = hold ? 4 : 2.7, outer = [band(nose, 16, zn - 8, zn + 8, 2), band(nose - fw * 0.13, fw * 0.5, mix(-H, zn, 0.52), mix(H, zn, 0.52), 2.1), band(nose - fw * 0.45, fw * 0.82, mix(-H, zn, 0.2), mix(H, zn, 0.2), 2.3), band(nose - fw * 0.95, fw * 0.97, -H, H, 2.5), band(xf, fw, -H, H, n), band(xr, fw, -H, H, n), band(mix(xr, back, 0.6), Math.max(fw * 0.84, pr * 2 + 8), mix(-H, pz - pr - 3, 0.45), Math.max(te + 8, pz + pr + 3), 2.6), band(back, pr * 2 + 8, pz - pr - 4, pz + pr + 4, 2.2)];
        const inner = outer.slice(1).map(([x, wd, h, z, sqr], i, l): Slice => [i === l.length - 1 ? x + 14 : x, wd - t * 2, h - t * 2, z, sqr]), half = (x: number, h = 0) => Math.min(wide(inner, x, top), wide(inner, x, top - P), h ? wide(inner, x, top + h) : 99); /* The pod gets steadily fatter towards its middle, so halving the gap finds the first place something fits. */ const first = (from: number, to: number, ok: (x: number) => boolean) => { if (ok(from)) return from; for (let i = 0; i < 7; i++) { const x = (from + to) / 2; if (ok(x)) to = x; else from = x; } return to; }, x1 = first(Math.min(nose - fw * 0.13 - 4, /* behind the back end of the airspeed tube */ nose - 21), 60, (x) => half(x, 12) >= eb[1] / 2 + 5), xb = first(back + 34, -10, (x) => half(x, bat[2]) >= bat[1] / 2 + 4);
        const escX = x1 - 4 - eb[0] / 2, fcX = escX - eb[0] / 2 - 27; return { nose, back, xf, xr, outer, inner, x1, escX, fcX, eyeX: nose - fw * 0.62 - room * 0.2, lo: xb + blen / 2 + 2, hi: fcX - 30 - blen / 2 };
      };
      const kst = servo(SERVOS.kst).kg, belly = (L: ReturnType<typeof pods>, x: number) => tall(L.outer, x)[0];
      const loads = (L: ReturnType<typeof pods>): Load[] => {
        const [podKg, podX] = heft("epp", pod(L.outer), pod(L.inner)), ribs = surfaces.map((q) => { const [k1, x1] = heft(q.mat, shape(q, 1)); return { name: q.name, kg: k1, at: [x1, q.fin ? q.lead[1] + Math.sin(((q.lean ?? 0) * Math.PI) / 180) * q.span * 0.47 : q.span * 0.47, q.lead[2] + (q.fin ? q.span * 0.4 : 0)] as Vec, pair: true }; });
        return [...ribs, { name: "Wing spars", kg: tubeKg(spar, wall, span * reach(wing)), at: [-chord[0] * 0.05, span * 0.39, wz], pair: true }, { name: "Spar joiner and pins", kg: 0.018 * (spar / 8), at: [-chord[0] * 0.05, 0, wz] }, { name: "Pod", kg: podKg * 1.12, at: [podX, 0, 0] }, { name: "Shelf and plates", kg: (L.x1 - L.lo + blen / 2) * fw * 0.78 * P * 0.68e-6 + 0.01, at: [(L.x1 + L.lo - blen / 2) / 2, 0, top] },
          { name: "Booms", kg: tubeKg(boom, wallOf(boom), boomB - boomA), at: [(boomA + boomB) / 2, by, zb], pair: true }, { name: "Boom clamps", kg: 0.034 * (mean / 150) * (boom / 16), at: [-chord[0] * 0.2, by, zb + r + 6], pair: true }, { name: "Tail mounts", kg: 0.0235 * (ct / 100) * (boom / 16) + 0.006, at: [tx - ct * 0.45, by * 0.8, zb + 14], pair: true }, { name: "Tail cap", kg: 0.0115 * (ct / 100), at: [tx - ct * 0.75, 0, zb + long * 0.7] },
          ...(lift ? [1, -1].flatMap((k): Load[] => [{ name: "Lifting motors", kg: lift.motor.g / 1000 + propeller(lift.prop.d, lift.prop.pitch, 2, 1).kg + 0.026 * (boom / 16) + 0.012, at: [target0 + k * bx, by, zb + 20], pair: true }, { name: "Lifting motors' controllers", kg: BOARD.esc(lift.esc).kg + 0.001, at: [target0 + k * (bx - 70), by, zb - r - 6], pair: true }]) : []),
          { name: "Pushing motor", kg: pm.g / 1000 + 0.004, at: [L.back - pm.h * 0.45, 0, pz] }, { name: "Pushing propeller", kg: propeller(push0.prop.d, push0.prop.pitch, 2, 1).kg, at: [L.back - pm.h - 6, 0, pz] }, { name: "Its controller", kg: escP.kg, at: [L.escX, 0, top + 6] }, { name: "Flight controller and receiver", kg: BOARD.fc().kg + BOARD.rx().kg + 0.002, at: [L.fcX, 0, top + 6] }, { name: "GPS", kg: BOARD.gps().kg, at: [-chord[0] * 0.2, 0, wz + 8] },
          { name: "Wing servos and rods", kg: kst + 0.002, at: [-chord[0] * 0.25, span * 0.62, wz], pair: true }, { name: "Tail servos and rods", kg: kst + 0.002, at: [tx - ct * 0.4, by * 0.8, zb + 25], pair: true }, { name: "Wires, plugs and glue", kg: loomKg(kg), at: [0, 0, top - P - 6] }, { name: "Airspeed tube", kg: 0.014, at: [L.nose, 0, zn] }, { name: "Battery strap and hatch magnets", kg: 0.012, at: [chord[0] * 0.6, 0, top] },
          ...(eye ? [{ name: "Camera", kg: eye.g / 1000, at: [L.eyeX, 0, -H - eye.ball * 0.6] as Vec }, { name: "Camera bracket", kg: 0.012 + eye.g * 6e-5, at: [L.eyeX - 20, 0, -H - 10] as Vec }] : []), ...(hold ? [{ name: "Load", kg: m.payload - own, at: [target0, 0, top - P - 5 - hold.h / 2] as Vec }, { name: "Its tray and beams", kg: 0.012 + hold.l * hold.w * 4.4e-6, at: [target0, 0, top - P - hold.h - 8] as Vec }] : [])];
      }, total = (l: Load[]) => l.reduce((a, x) => a + x.kg * (x.pair ? 2 : 1), 0), moment = (l: Load[], x0: number) => l.reduce((a, x) => a + x.kg * (x.pair ? 2 : 1) * (x0 - x.at[0]), 0);
      // The lattice says where it balances. The sums above only need it roughly, so it's worked out once for this set of surfaces.
      const rough: Flyer = { list: surfaces, kg, com: [target0 / 1000, 0, 0], I: [1, 1, 1, 0], v: v0, cd0: 0.03, pod: [Math.max(b * 0.3, blen * 1.9) / 1000, fw / 1000, fh / 1000] }, air0 = (flown ??= airOf(e, rough)), /* the next battery tried moves the wing by a hair, so the same answer does */ /* a tenth of the chord ahead of where it would stop righting itself, but never so far forward that the front lifting motors do all the work */ target = Math.min(air0.neutral * 1000 + mean * 0.1, chord[0] * 0.05, target0 + (up ? 14 : 99)), where = (L: ReturnType<typeof pods>) => target + moment(loads(L), target) / pack.kg;
      const short = (L: ReturnType<typeof pods>) => L.hi < L.lo + 6 || where(L) > L.hi - 6; let lo = Math.max(b * 0.13, blen + 40, hold ? target0 + hold.l / 2 + fw * 0.9 + 40 : 0), hi = Math.max(lo, b * 0.42), L = pods(lo); if (short(L)) { while (hi - lo > 5) { const x = (lo + hi) / 2; if (short(pods(x))) lo = x; else hi = x; } L = pods(hi); } if (where(L) < L.lo + 2) { let near = 0, far = b * 0.12; while (far - near > 5) { const x = (near + far) / 2; if (where(pods(L.nose, x)) < pods(L.nose, x).lo + 2) near = x; else far = x; } L = pods(L.nose, far); }
      const all = [...loads(L), { name: "Battery", kg: pack.kg, at: [clamp(where(L), L.lo, L.hi), 0, top + bat[2] / 2] as Vec }], sum = total(all), com = [0, 1, 2].map((k) => all.reduce((a, x) => a + x.kg * (x.pair ? (k === 1 ? 0 : 2) : 1) * x.at[k], 0) / sum / 1000) as Vec, I = [0, 0, 0, 0]; for (const l of all) for (const side of l.pair ? pair : [1]) { const d = [l.at[0] / 1000 - com[0], (side * l.at[1]) / 1000, l.at[2] / 1000 - com[2]]; I[0] += l.kg * (sq(d[1]) + sq(d[2])); I[1] += l.kg * (sq(d[0]) + sq(d[2])); I[2] += l.kg * (sq(d[0]) + sq(d[1])); I[3] += l.kg * d[0] * d[2]; }
      // Things long the way they lie have some spin of their own: the wing across, the pod along.
      wingKg = total(all.filter((x) => /^Wing/.test(x.name))); hangs = [{ y: by / 1000, kg: total(all.filter((x) => /^(Booms|Boom clamps|Lifting|Tail)/.test(x.name))) / 2 }]; const podKg = total(all.filter((x) => x.name === "Pod")); I[0] += (wingKg * sq(b / 1000)) / 48; I[2] += (wingKg * sq(b / 1000)) / 48 + (podKg * sq((L.nose - L.back) / 1000)) / 14; I[1] += (podKg * sq((L.nose - L.back) / 1000)) / 14;
      const legLow = Math.min(eye ? belly(L, L.eyeX) - eye.ball * 1.15 - 22 : -H - 34, pz - push0.prop.d * 500 - 22), long2 = (L.nose - L.back) / 1000, dia = Math.sqrt((fw * fh * 4 * 0.86) / Math.PI) / 1000, f = long2 / dia, podWet = Math.PI * dia * long2 * 0.82, body = podWet * 0.0052 * (1 + 1.5 / f ** 1.5 + 7 / f ** 3) * 1.35, tubes = 2 * Math.PI * (boom / 1000) * ((boomB - boomA) / 1000) * 0.0062 + 2 * 0.0005;
      // A motor stands in the wind behind the one in front of it, so the back pair drags a bit less. The blades park along the wind.
      const stopped = lift ? 2 * (1 + 0.75) * (lift.motor.d / 1000) * ((lift.motor.h + 8) / 1000) * 0.62 + 4 * lift.prop.d * 0.0011 : 0, legs = up ? 4 * ((zb - legLow) / 1000) * 0.0075 * 0.45 : 0, ball = eye ? (Math.PI / 4) * sq(eye.ball / 1000) * 0.5 + 0.0003 : 0;
      const slowed = { "The pod": body, "The booms": tubes, "Lifting motors, stopped": stopped, "The legs": legs, "The camera": ball }, bodyCda = (body + tubes + stopped + legs + ball) * 1.06, cda = bodyCda + skin(wing) + skin(tail) + skin(winglet) + 0.0001, /* a wing section's own drag goes up as it lifts harder, which the lattice can't see: about 0.006 of the lift squared at this size */ k = air0.k * 1.05 + 0.006;
      // The speed that takes the least battery for each kilometre, as long as there's something in hand over the stall and it still gets along in a breeze.
      const stall0 = air0.stall, slow = Math.max(stall0 * 1.2, m.cruise || breezy(m)); let v = slow, watts = Infinity, best = Infinity; const trip = m.range > 0; const card = cardFor(e, push0.prop), extra = BRAINS + (eye?.watts ?? 0); for (let x = slow; x < slow * 1.5; x += 0.25) { const p = taking(card, push0.prop, pm, cruise(x, cda, k), x) * 1.04 + extra, per = trip ? p / x : p; if (per < best) { best = per; v = x; } } watts = pull(e, push0.prop, pm, cruise(v, cda, k), v).watts * 1.04 + extra;
      const climb = (kg * G * Math.min(120, m.height || 100)) / 0.5 / 3600, hoverW = (lift?.watts ?? 0) * 4 + BRAINS, going = m.range / v + m.loiter + m.reserve, need1 = (watts * going + hoverW * m.hover) / 3600 + climb;
      return { kg: sum, hard, hold, b, chord, S, need: need1, lift, push: push0, pack, bat, held: held.ok, tight: held.over, wall, spar, boom, by, bx, tx, ct, boomA, boomB, zb, wz, zp, top, fw, fh, zn, pz, pr, te, t, P, surfaces, wing, tail, winglet, L, loads: all, com, I: I as Flyer["I"], target, air: air0, cda, bodyCda, slowed: { ...slowed, "The wing": skin(wing), "The tail": skin(tail), "The winglets": skin(winglet) }, k, v, watts, hoverW, going, climb, legLow, lean, by0: by, drag: cruise(v, cda, k), pod: [long2, fw / 1000, fh / 1000] as Vec, front: target0, area };

      function pushFor() { const most = Math.floor(((by - r - 14) * 2) / 25.4), drag = (kg * G) / (s.ld * 0.9), /* the wing hardly has to work that fast, so nearly all of it is the air rubbing past */ dash = m.top ? { v: m.top, drag: 0.5 * RHO * sq(m.top) * s.wing!.S * s.cd0 * 1.15 } : undefined, p = kept(pushes, [kg, drag, s.v, m.range / s.v + m.loiter, most, cells, m.top], (k, d, v, secs) => pusher(e, k, cells, d, v, secs + 60, most, dash) ?? pusher(e, k, cells, d * 0.7, v * 0.9, 600, most, dash)); if (!p) throw new Error(dash ? `No motor on the shelf pushes one this heavy at ${Math.round(m.top * 3.6)} km/h` : "No motor on the shelf pushes one this heavy"); return p; }
    }
  }
}
/** Room for a load of this many kilograms, mm, as if it weighs 1.4 g for each cubic centimetre. */
export function holdFor(kg: number): { w: number; h: number; l: number } | undefined { if (kg < 0.005) return undefined; const cc = kg * 1000 * 715, cube = Math.cbrt(cc), h = clamp(cube * 0.6, 20, 54); return { w: cube * 0.85, h, l: cc / (cube * 0.85 * h) }; }
/** Power leads, plugs, servo leads, glue, tape and paint. They never show in a drawing and always show on the scales. */
export const loomKg = (kg: number) => 0.045 + 0.03 * kg;
/** What a draft does in the air, for the flight sums. */
export const flyerFor = (d: Draft): Flyer => ({ list: d.surfaces, kg: d.kg, com: d.com, I: d.I, v: d.v, cd0: d.cda / d.S, pod: d.pod });
/** The draft's wing as a beam. The builder does the same again from the real parts. */
export function halfFor(d: Draft, slope = d.air.clAlpha): Half {
  const s = d.wing, L = s.span / 1000, D = d.spar / 1000, wall = d.wall / 1000, mat = STUFF[s.mat], N = 40, ea = 0.3, g = mat.e / 2 / (1 + mat.nu), kgOf = (re: RegExp) => d.loads.filter((x) => re.test(x.name)).reduce((a, x) => a + x.kg, 0), foam = kgOf(/^Wing$/), tubes = kgOf(/^Wing spars/), S = d.S / 2;
  return { L, ea, slope, lumps: hung(d), slices: Array.from({ length: N }, (_, i) => { const f = (i + 0.5) / N, c = (s.chord[0] + (s.chord[1] - s.chord[0]) * f) / 1000, h = s.thick! * c, mf = (foam * c) / S, mt = tubes / L; return { y: f * L, dy: L / N, c, EI: (Math.PI / 64) * (D ** 4 - (D - 2 * wall) ** 4) * STUFF.carbontube.e + mat.e * 0.0377 * c * h ** 3, GJ: (Math.PI / 32) * (D ** 4 - (D - 2 * wall) ** 4) * 9e9 + g * 0.15 * c * h ** 3, m: mf + mt, x: (mf * 0.12 * c) / (mf + mt), I: mf * c * c * (0.0525 + 0.0144) }; }) };
}
/** Everything on one boom, hung on the wing where the boom is: its weight, how far behind the spar it sits, and its spin about the spar. That's what decides a wing's flutter. */
export function hung(d: Draft): { y: number; kg: number; x: number; I: number }[] {
  const spar = d.wing.lead[0] - 0.3 * d.wing.chord[0], on = d.loads.filter((x) => /^(Booms|Boom clamps|Lifting|Tail)/.test(x.name)), kg = on.reduce((a, x) => a + x.kg, 0), x = on.reduce((a, l) => a + (l.kg * (spar - l.at[0])) / 1000, 0) / kg, I = on.reduce((a, l) => a + l.kg * sq((spar - l.at[0]) / 1000), 0) + (on.find((l) => l.name === "Booms")!.kg * sq((d.boomB - d.boomA) / 1000)) / 12, tip = d.loads.find((l) => l.name === "Winglet"); return [{ y: d.by / 1000, kg, x, I }, ...(tip ? [{ y: d.wing.span / 1000, kg: tip.kg, x: 0.03, I: tip.kg * 0.002 }] : [])];
}
export type Round = { n: number; sums: number; parts: number; span: number; says: string };
export type Detail = { concept: Concept; draft: Draft; learnt: Learnt; rounds: Round[]; /** Every test it was given while being set out, passed. */ ok: boolean };
const had = new Map<string, Detail>();
/** The whole way from what it has to do to a set of parts: compares every layout, tunes the winner, picks parts for it, tests them, and goes round again with what that taught. Each sort of error goes back on its own, because each grows differently with size: kilograms of parts, square metres of drag, thirst, and what batteries really weigh. */
export function detail(e: Engine, asked: Mission, only?: "lift-and-cruise" | "pusher"): Detail {
  const key = JSON.stringify([{ ...asked, said: undefined }, only]), was = had.get(key); if (was) return was;
  const concept = conceive(asked), m = filled(asked).m, id = only ?? (concept.best?.layout.id === "pusher" ? "pusher" : "lift-and-cruise"), layout = LAYOUTS.find((l) => l.id === id)!, rounds: Round[] = [];
  /* What real parts have come to beside the sums on designs like these, so the first round starts close. */ const learnt: Learnt = { parts: 0.86, plate: (layout.rises ? 0.0066 : 0.0036) * Math.max(0.5, (concept.best?.kg ?? 3) / 3.3) ** 0.5, thirst: 1.13, pack: 1.1 }; let s = tune(layout, "battery", m, learnt, concept.best?.layout.id === id ? concept.best.x : undefined).s, good: { d: Draft; learnt: Learnt } | undefined, last: Draft | undefined, no = "";
  for (let n = 1; n <= 10; n++) {
    let d: Draft; try { d = draft(e, m, s, { ...learnt }, last?.kg ?? s.kg * 0.75, /* both voltages at first, and then the one that came out lighter */ last ? [last.cells] : VOLTS); } catch (x) { no = x instanceof Error ? x.message : String(x); if (n > 2 || good) break; learnt.parts! *= 0.93; s = tune(layout, "battery", m, learnt, s.x).s; continue; }
    const says: string[] = [], { air, wrong } = judge(d);
    // ---- what the parts came to beside what the sums said ----
    const empty = d.kg - d.pack.kg - m.payload, plain = s.cd0 * s.wing!.S - (learnt.plate ?? 0), sumWatts = ((s.kw.cruise * 1000) / wired(s.kw.cruise)), partWatts = d.watts - BRAINS - (d.eye?.watts ?? 0), perPush = partWatts / (d.drag * d.v) / (sumWatts / (((s.kg * G) / s.ld) * s.v)), wantWh = (s.store.wh ?? 1) * (d.need / USE / Math.max(1, s.store.wh ?? 1)), perWh = d.pack.kg / wantWh / (s.store.kg / (learnt.pack ?? 1) / (s.store.wh ?? 1));
    if (Math.abs(d.kg / s.kg - 1) > 0.02) says.push(`The parts weigh ${d.kg.toFixed(2)} kg and the sums said ${s.kg.toFixed(2)}`); if (Math.abs(d.cda / d.S / s.cd0 - 1) > 0.05) says.push(`They drag ${Math.round(Math.abs(d.cda / d.S / s.cd0 - 1) * 100)}% ${d.cda / d.S > s.cd0 ? "more" : "less"} than the sums allowed`);
    const mix = (was: number | undefined, now: number) => (was === undefined ? now : Math.sqrt(was * now)); /* Motors and electronics come in steps, so what the sums missed is so many kilograms, and not a share of everything. Where the sums were too heavy, it is a share. */ const missed = empty - (s.empty * d.kg) / s.kg; if (missed > 0 || (learnt.more ?? 0) > 0) learnt.more = Math.max(0, (learnt.more ?? 0) + (missed * 0.8) / (learnt.parts ?? 1)); else learnt.parts = clamp((learnt.parts ?? 1) * ((empty / d.kg) * (s.kg / s.empty)) ** 0.8, 0.5, 2); learnt.plate = (d.cda / d.S - plain / s.wing!.S) * s.wing!.S; learnt.thirst = perPush; learnt.lift = clamp(mix(learnt.lift, (air.clmax / s.wing!.clmax) * (learnt.lift ?? 1)), 0.6, 1.6); learnt.even = clamp(1 / (Math.PI * (sq(d.b / 1000) / d.S) * d.k * layout.even), 0.6, 1.5); learnt.pack = clamp(mix(learnt.pack, perWh), 0.8, 1.4);
    // ---- what the tests found ----
    for (const w of wrong) { says.push(w.why === FLUTTERS ? `${w.says}, so it needs a stiffer ${last?.spar === d.spar && n > 1 ? "wing, shorter and wider" : "spar"}` : w.says); w.mend(); } const fails = wrong.length;
    rounds.push({ n, sums: s.kg, parts: d.kg, span: d.b / 1000, says: says.length ? says.join(". ") : "The parts, the sums and the tests all agree" }); last = d;
    // Batteries come in steps, so it never lands on one weight exactly. The lightest that passes everything is the one to keep.
    if (!fails && (!good || d.kg < good.d.kg * 0.995)) { good = { d, learnt: { ...d.learnt } }; if (!says.length) break; } else if (good && n > 2 && !fails) break;
    s = tune(layout, "battery", m, learnt, s.x).s;
  }
  if (!good && !last) throw new Error(no); if (good) refine();
  const it: Detail = { concept, draft: (good?.d ?? last)!, learnt: good?.learnt ?? learnt, rounds, ok: !!good }; if (had.size > 40) had.delete(had.keys().next().value!); had.set(key, it); return it;

  /** Every test one set of parts has to pass, with what each failure should change next time round. */
  function judge(d: Draft) {
    const y = flyerFor(d), air = airOf(e, y), { findings } = flights(e, y, { rises: d.up }), bad = (x: string) => findings.some((f) => f.id === x && !f.ok), cap = m.stall || (d.up ? Math.min(d.v / 1.2, 14.5) : 12.5), wrong: { why: string; says: string; mend(): void }[] = [], fail = (why: string, says: string, mend: () => void = () => undefined) => wrong.push({ why, says, mend });
    if (!d.held) fail("spar", "No tube that fits inside the wing is strong enough, so it needs a shorter, wider one", () => { learnt.ar = (sq(d.b / 1000) / d.S) * clamp(1 / d.tight, 0.72, 0.96); });
    if (d.need > d.pack.wh * USE * 1.005) fail("battery", `It needs ${Math.round(d.need)} Wh, and the biggest battery that fits gives ${Math.round(d.pack.wh * USE)}`);
    if (d.kg > m.kg * 1.002) fail("heavy", `It weighs ${d.kg.toFixed(2)} kg, and ${m.kg.toFixed(2)} is the most you allowed`);
    if (air.stall > cap * 1.01) fail("stall", `It stalls at ${air.stall.toFixed(1)} m/s, and ${cap.toFixed(1)} is the most`, () => { learnt.lift = (learnt.lift ?? 1) * clamp(sq(cap / air.stall), 0.8, 0.98); });
    if (bad("fly-balance") || bad("fly-nod") || bad("fly-elevator")) fail("tail", "The tail is too small to steady it in pitch", () => { learnt.tail = (learnt.tail ?? 1) * 1.2; });
    if (bad("fly-wag")) fail("fin", "Its tail wags too long", () => { learnt.fin = (learnt.fin ?? 1) * 1.25; });
    /* It may dive at 1.4 times its cruise, and nothing may flutter until a fifth beyond that (CS-23.335 and 23.629). */ const need = Math.max(d.v * 1.4, m.top * 1.1) * 1.2, edge = edgeOf(halfFor(d), need * 1.6), at = Math.min(edge.flutter, edge.twistOff);
    if (at < need) fail(FLUTTERS, `The wing would flutter at ${Math.round(at)} m/s`, () => { if (last?.spar === d.spar && rounds.length) learnt.ar = (sq(d.b / 1000) / d.S) * 0.87; else learnt.spar = (learnt.spar ?? 1) * 1.35; });
    return { air, wrong };
  }
  /** The first sums smooth over real parts, which come in steps, so the lightest shape in them isn't quite the lightest one to build. This sets out the shapes on either side in real parts, tests each like any other, and keeps going whichever way gets lighter. */
  function refine() {
    let x = good!.d.sized.x, tried = 0, step = 1.18; const from = good!.d.kg, seen = new Set<string>();
    while (tried < MOST && step > 1.05) {
      let better = false;
      for (const [ar, ws] of [[1 / step, 1], [1, 1 / step], [step, 1], [1, step]]) {
        if (tried >= MOST) break; const to = { ...x, ar: x.ar * ar, ws: x.ws * ws }, id = `${to.ar.toFixed(3)} ${to.ws.toFixed(2)}`; if (seen.has(id)) continue; seen.add(id);
        const shape = sizeUp(layout, "battery", m, to, good!.learnt), w = shape.wing; /* As narrow in the chord as the sums are ever right for. */ if (!w || !Number.isFinite(shape.kg) || w.c < 0.13) continue; tried++;
        let d: Draft; try { d = draft(e, m, shape, { ...good!.learnt }, good!.d.kg, [good!.d.cells]); } catch { continue; }
        if (d.kg < good!.d.kg * 0.995 && !judge(d).wrong.length) { good = { d, learnt: good!.learnt }; x = to; better = true; break; }
      }
      if (!better) step = Math.sqrt(step);
    }
    if (tried) rounds.push({ n: rounds.length + 1, sums: good!.d.sized.kg, parts: good!.d.kg, span: good!.d.b / 1000, says: good!.d.kg < from * 0.995 ? `${tried} shapes close to it were tried in real parts, and the best saved ${Math.round((from - good!.d.kg) * 1000)} g` : `${tried} shapes close to it were tried in real parts, and none was lighter` });
  }
}
/** Shapes set out in real parts at the end, at most. Most designs are done in four, and a badly placed one needs a dozen. */
const MOST = 16;
/** What the wing does when it's too bendy. */
const FLUTTERS = "flutter";
export type { Air };
