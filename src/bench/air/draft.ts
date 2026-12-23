// From sums to a drawing. The sizing says how big and how heavy; this picks parts you can buy to match, sets them out, and adds up what they weigh and drag.
// Real parts never come to quite what the sums said. So the difference goes back to the sizing, which finds the best shape again knowing it, and round it goes until the two agree. Then the drawing is flown and bent in the sums, and whatever fails goes back the same way.
import { EYES, eyeBack, packPart, packs, type Pack } from "../machine/airparts";
import { heft, tall, wide, type Slice } from "../machine/families/foam";
import { deep, reach, rub, shape, sparFor, spot, TUBES, wallOf, type Surface } from "../machine/families/wings";
import { CH } from "../machine/brains/wing";
import { escFor, flatOut, inch, pull } from "../machine/power";
import { BOARD, BRUSHLESS, propeller, servo, SERVOS, sizeOf, type Brushless } from "../machine/shelf";
import { pod } from "../machine/solid";
import type { Engine, Prop, Vec } from "../sim/engine";
import { conceive, tune, type Concept } from "./concept";
import { airOf, flights, type Air, type Flyer } from "./flies";
import { edgeOf, type Half } from "./holds";
import { LAYOUTS } from "./layouts";
import { filled, G, type Mission } from "./mission";
import { PULL, type Learnt, type Sized } from "./size";
import { STUFF } from "../machine/stuff";

const RHO = 1.225, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), sq = (x: number) => x * x, tubeKg = (d: number, w: number, l: number) => Math.PI * (d - w) * w * l * 1.55e-6;
/** The share of a battery it plans on using. */
export const USE = 0.85;
/** Watts for the flight controller, receiver, GPS and long-range radio. */
const BRAINS = 9;
/** A weight and where it is, mm. `pair` is one on each side, each this heavy. */
type Load = { name: string; kg: number; at: Vec; pair?: boolean };
export type Draft = ReturnType<typeof draft>;
/** The motor and propeller that lift a quarter of it for the least weight, counting the battery its hovering takes and the tube that holds them out. It has to be able to hang about for two minutes more than planned, for a landing somebody walks into, and blow no harder than 15 kg on each square metre, or it digs up the grass it lands on. */
function lifter(e: Engine, kg: number, cells: number, hover: number, most: number) {
  let best: { motor: Brushless; prop: Prop; watts: number; top: number; esc: number; cost: number } | undefined;
  for (const motor of BRUSHLESS) { if (motor.cells[1] < cells || motor.cells[0] > cells) continue; for (let i = Math.ceil(motor.prop[0] * 2) / 2; i <= motor.prop[1] + 1e-6 && i <= most; i += 0.5) { const prop: Prop = { d: inch(i), pitch: inch(i * 0.42), blades: 2, wide: false }, top = flatOut(e, prop, motor, cells * 3.65).thrust * 4; if (top < kg * G * 1.95 || kg / (Math.PI * sq(prop.d)) > 15) continue; const watts = pull(e, prop, motor, (kg * G * 1.04) / 4).watts, esc = escFor(motor.imax), cost = 4 * (motor.g / 1000 + propeller(prop.d, prop.pitch, 2, 1).kg + BOARD.esc(esc).kg + prop.d * 0.12) + (4 * watts * (hover + 120)) / 3600 / 185; if (!best || cost < best.cost) best = { motor, prop, watts, top, esc, cost }; } }
  return best;
}
/** The motor and propeller that push it along for the least weight, counting the battery the whole trip takes. It also has to give a third of the weight standing still, to get through the change-over. */
function pusher(e: Engine, kg: number, cells: number, drag: number, v: number, secs: number, most: number) {
  let best: { motor: Brushless; prop: Prop; watts: number; still: number; esc: number; cost: number } | undefined;
  for (const motor of BRUSHLESS) { if (motor.cells[1] < cells || motor.cells[0] > cells) continue; for (let i = Math.ceil(motor.prop[0]); i <= motor.prop[1] + 1e-6 && i <= most; i++) for (const r of [0.5, 0.6, 0.7, 0.8]) { const prop: Prop = { d: inch(i), pitch: inch(Math.round(i * r * 2) / 2), blades: 2, wide: false }, still = flatOut(e, prop, motor, cells * 3.65).thrust; if (still < kg * G * 0.33 || flatOut(e, prop, motor, cells * 3.5, v * 1.15).thrust < drag * 1.4) continue; const watts = pull(e, prop, motor, drag, v).watts, esc = escFor(motor.imax), cost = motor.g / 1000 + propeller(prop.d, prop.pitch, 2, 1).kg + BOARD.esc(esc).kg + (watts * secs) / 3600 / 200; if (!best || cost < best.cost) best = { motor, prop, watts, still, esc, cost }; } }
  return best;
}
/** Sets one out. Millimetres, with the wing's quarter chord at x = 0. */
export function draft(e: Engine, m: Mission, s: Sized, learnt: Learnt = {}) {
  const w = s.wing!, up = s.layout.rises, b = Math.round(w.b * 100) * 10, mean = w.c * 1000, chord: [number, number] = [mean * 1.1, mean * 0.9], S = (b * mean) / 1e6, thick = clamp(w.tc, 0.115, 0.14), mat = s.make === "foam" ? ("epp" as const) : ("sheeted" as const), cells = 6, eye = m.eye ? EYES[m.eye] : undefined, pair = [1, -1];
  let kg = s.kg, kit = fit1();
  // The weight it was sized at isn't what these parts come to, so set it out again at its own weight until that stands still.
  for (let i = 0; i < 6; i++) { const now = kit.kg; if (Math.abs(now / kg - 1) < 0.004) break; kg = i > 3 ? (kg + now) / 2 : now; kit = fit1(); }
  return { ...kit, m, sized: s, up, b, chord, S, thick, mat, cells, eye, learnt };

  function fit1() {
    const lift = up ? lifter(e, kg, cells, m.hover, (b * 0.31) / 25.4) : undefined; if (up && !lift) throw new Error(`No motor on the shelf lifts one this heavy: ${kg.toFixed(1)} kg`);
    const R = lift ? lift.prop.d * 500 : 0, room = eye ? eye.ball : 0;
    // ---- the tubes: each holds a lifting motor flat out at its end, and the tail in a hard pull-up ----
    const arm0 = R + chord[0] * 0.5 + 12, M = lift ? ((lift.top / 4) * (arm0 - chord[0] * 0.25)) / 1000 : (kg * G * 0.6 * s.wing!.arm) / 2, boom = TUBES.map(([d]) => d).find((d) => { if (d < 12 || d > 25) return false; const D = d / 1000, I = (Math.PI / 64) * (D ** 4 - (D - (2 * wallOf(d)) / 1000) ** 4); return (M * D) / 2 / I < 110e6 && (M * sq(arm0 / 1000)) / (3 * 80e9 * I) < (arm0 / 1000) * 0.012; }) ?? 25, r = boom / 2;
    // ---- battery ----
    let pack: Pack = kitPack(kg * 60); let out!: ReturnType<typeof lay>;
    for (let i = 0; i < 5; i++) { out = lay(pack); const next = kitPack(out.need); if (next === pack || (next.kg === pack.kg && next.wh === pack.wh)) break; if (i > 2 && next.wh < pack.wh) break; pack = next; }
    return out;

    function kitPack(wh: number): Pack { const amps = Math.max((lift?.watts ?? 0) * 4 * 1.9, kg * 60) / (cells * 3.5), list = packs(cells, ["pouch", "round", "solid"], 2).filter((p) => p.burst * 0.85 >= amps); return list.find((p) => p.wh * USE >= wh) ?? list.at(-1)!; }
    function lay(pack: Pack) {
      const bat = sizeOf(packPart(pack, "#fff")), spar = sparFor(kg * 1.02 * (learnt.spar ?? 1), b, PULL.not, mean * 0.9 * thick * 0.72), fw = Math.max(70, bat[1] * (pack.count > 1 ? 2.06 : 1) + 24, room * 0.9), by = Math.max(R + 14, R * 0.94 + fw * 0.3, Math.min(s.prop?.d ?? 0.3, 0.36) * 500 + r + 16, fw / 2 + 40), span = b / 2;
      // ---- wing ----
      const wingAt = (z: number): Surface => ({ id: "wing", name: "Wing", lead: [chord[0] / 4, 0, z], span, chord, sweep: (chord[0] - chord[1]) / 4, rise: b * 0.012, twist: [2.6, 0.2], thick, camber: 0.03, flap: { from: Math.max(0.56, (by + 40) / span + 0.05), to: 0.95, share: 0.25, channel: CH.roll, split: true, throw: 20, name: "Aileron" }, mat, spar }), lowest = (q: Surface, f: number, from = 0.05) => Math.min(...Array.from({ length: 20 }, (_, i) => from + ((1 - from) * i) / 19).map((x) => spot(q, 1, f, x, -deep(q, f, x))[2]));
      const P = 3, drop = lowest(wingAt(0), 0), fixed = chord[0] * 0.07 - drop + 2.5 + P * 2 + 14, fh = Math.max(fw * 0.86, fixed + Math.max(34, bat[2] + 6)), wz = fh / 2 - chord[0] * 0.07, zp = wz + drop - 2.5, top = zp - P - (fh - fixed), wing = wingAt(wz), zb = lowest(wing, by / span) - r - 3.2;
      const target0 = -chord[0] * 0.02, bx = lift ? Math.max(R + chord[0] * 0.5 + 6, lift.motor.d + chord[0] * 0.62) : 0;
      // ---- tail: two fins leaning in from the ends of the booms until they meet. Leant over, one pair does for both jobs, and how far they lean shares the area out between them ----
      const need = { h: s.wing!.Sh * s.wing!.arm, v: s.wing!.Sv * s.wing!.arm }, tx = up ? target0 - bx - R - 20 : -Math.max(s.wing!.arm * 1000, chord[0] * 2.6), arm = (-tx + 30) / 1000, Sh = need.h / arm, Sv = need.v / arm, lean = clamp(Math.atan(Math.sqrt(Sv / Sh)), 0.62, 0.84), off = r + 3.4, long = by / Math.cos(lean) - off - 5, ct = Math.max(up ? 98 : 90, ((Sh + Sv) / 2 / (long / 1000)) * 1000);
      const tail: Surface = { id: "tail", name: "Tail fin", fin: true, pair: true, vee: true, tail: true, lead: [tx, by - Math.cos(lean) * off, zb + Math.sin(lean) * off], span: long, chord: [ct * 1.08, ct * 0.92], sweep: ct * 0.22, lean: (lean * 180) / Math.PI - 90, thick: ct < 125 ? 0.115 : 0.1, flap: { from: 0.13, to: 0.93, share: 0.3, channel: CH.pitch, throw: 24, name: "Ruddervator" }, mat: "epp" };
      const tipZ = wing.lead[2] + wing.rise!, wl = b * 0.062, winglet: Surface = { id: "winglet", name: "Winglet", fin: true, pair: true, lead: [chord[0] / 4 - wing.sweep! - 1, span, tipZ - 3], span: wl, chord: [chord[1] * 0.97, chord[1] * 0.52], sweep: chord[1] * 0.55, lean: 14, thick: 0.09, mat: "epp" };
      const boomA = tx - ct * 1.0, boomB = up ? target0 + bx + (lift!.motor.d / 2 + 6) : chord[0] * 0.3, surfaces = [wing, tail, winglet];
      // ---- drag with no lift, m² ----
      const v0 = s.v, area = (q: Surface, n = 2) => ((q.chord[0] + q.chord[1]) / 2 / 1e6) * q.span * n, skin = (q: Surface) => area(q) * rub((q.chord[0] + q.chord[1]) / 2000, v0, q.thick!), H = fh / 2, te = spot(wing, 1, 0, 1)[2];
      // The pod is as long as it has to be for the battery to balance the rest.
      const mix = (a: number, c: number, q: number) => a + (c - a) * q, t = 6, zn = Math.min(top + 14, 0), pz = te - 20;
      const cruise = (v: number, cda: number, k: number) => { const q = 0.5 * RHO * v * v, cl = (kg * G) / q / S; return q * (cda + k * cl * cl * S); };
      const push0 = pushFor(), pm = push0.motor, pr = Math.max(21, pm.d / 2 + 2), escP = BOARD.esc(push0.esc), eb = sizeOf(escP);
      const pack2 = packPart(pack, "#fff"), blen = bat[0];
      const pods = (nose: number, aft = 0) => {
        const back = -chord[0] * 0.75 - 16 - aft * 0.7, band = (x: number, wd: number, lo: number, hi: number, n: number): Slice => [x, wd, hi - lo, (hi + lo) / 2, n], xf = Math.max(nose - fw * 1.5, chord[0] * 0.3), xr = -chord[0] * 0.36 - aft, n = 2.7, outer = [band(nose, 16, zn - 8, zn + 8, 2), band(nose - fw * 0.13, fw * 0.5, mix(-H, zn, 0.52), mix(H, zn, 0.52), 2.1), band(nose - fw * 0.45, fw * 0.82, mix(-H, zn, 0.2), mix(H, zn, 0.2), 2.3), band(nose - fw * 0.95, fw * 0.97, -H, H, 2.5), band(xf, fw, -H, H, n), band(xr, fw, -H, H, n), band(mix(xr, back, 0.6), Math.max(fw * 0.84, pr * 2 + 8), mix(-H, pz - pr - 3, 0.45), Math.max(te + 8, pz + pr + 3), 2.6), band(back, pr * 2 + 8, pz - pr - 4, pz + pr + 4, 2.2)];
        const inner = outer.slice(1).map(([x, wd, h, z, sqr], i, l): Slice => [i === l.length - 1 ? x + 14 : x, wd - t * 2, h - t * 2, z, sqr]), half = (x: number, h = 0) => Math.min(wide(inner, x, top), wide(inner, x, top - P), h ? wide(inner, x, top + h) : 99); let x1 = nose - fw * 0.13 - 4, xb = back + 34; while (x1 > 60 && half(x1, 12) < eb[1] / 2 + 5) x1 -= 2; while (xb < -10 && half(xb, bat[2]) < bat[1] / 2 + 4) xb += 2;
        const escX = x1 - 4 - eb[0] / 2, fcX = escX - eb[0] / 2 - 27; return { nose, back, xf, xr, outer, inner, x1, escX, fcX, eyeX: nose - fw * 0.62 - room * 0.2, lo: xb + blen / 2 + 2, hi: fcX - 30 - blen / 2 };
      };
      const kst = servo(SERVOS.kst).kg, belly = (L: ReturnType<typeof pods>, x: number) => tall(L.outer, x)[0];
      const loads = (L: ReturnType<typeof pods>): Load[] => {
        const [podKg, podX] = heft("epp", pod(L.outer), pod(L.inner)), ribs = surfaces.map((q) => { const [k1, x1] = heft(q.mat, shape(q, 1)); return { name: q.name, kg: k1, at: [x1, q.fin ? q.lead[1] + Math.sin(((q.lean ?? 0) * Math.PI) / 180) * q.span * 0.47 : q.span * 0.47, q.lead[2] + (q.fin ? q.span * 0.4 : 0)] as Vec, pair: true }; });
        return [...ribs, { name: "Wing spars", kg: tubeKg(spar, wallOf(spar), span * reach(wing)), at: [-chord[0] * 0.05, span * 0.39, wz], pair: true }, { name: "Spar joiner and pins", kg: 0.018 * (spar / 8), at: [-chord[0] * 0.05, 0, wz] }, { name: "Pod", kg: podKg * 1.12, at: [podX, 0, 0] }, { name: "Shelf and plates", kg: (L.x1 - L.lo + blen / 2) * fw * 0.78 * P * 0.68e-6 + 0.02, at: [(L.x1 + L.lo - blen / 2) / 2, 0, top] },
          { name: "Booms", kg: tubeKg(boom, wallOf(boom), boomB - boomA), at: [(boomA + boomB) / 2, by, zb], pair: true }, { name: "Boom clamps", kg: 0.034 * (mean / 150) * (boom / 16), at: [-chord[0] * 0.2, by, zb + r + 6], pair: true }, { name: "Tail mounts", kg: 0.02 * (ct / 100) * (boom / 16) + 0.006, at: [tx - ct * 0.5, by * 0.8, zb + 14], pair: true },
          ...(lift ? [1, -1].flatMap((k): Load[] => [{ name: "Lifting motors", kg: lift.motor.g / 1000 + propeller(lift.prop.d, lift.prop.pitch, 2, 1).kg + 0.026 * (boom / 16) + 0.012, at: [target0 + k * bx, by, zb + 20], pair: true }, { name: "Lifting motors' controllers", kg: BOARD.esc(lift.esc).kg + 0.001, at: [target0 + k * (bx - 70), by, zb - r - 6], pair: true }]) : []),
          { name: "Pushing motor", kg: pm.g / 1000 + 0.004, at: [L.back - pm.h * 0.45, 0, pz] }, { name: "Pushing propeller", kg: propeller(push0.prop.d, push0.prop.pitch, 2, 1).kg, at: [L.back - pm.h - 6, 0, pz] }, { name: "Its controller", kg: escP.kg, at: [L.escX, 0, top + 6] }, { name: "Flight controller, receiver and radio", kg: BOARD.fc().kg + 0.028, at: [L.fcX, 0, top + 6] }, { name: "GPS", kg: BOARD.gps().kg, at: [-chord[0] * 0.2, 0, wz + 8] },
          { name: "Wing servos and rods", kg: kst + 0.002, at: [-chord[0] * 0.25, span * 0.62, wz], pair: true }, { name: "Tail servos and rods", kg: kst + 0.002, at: [tx - ct * 0.4, by * 0.8, zb + 25], pair: true }, { name: "Wires, plugs and glue", kg: loomKg(kg), at: [0, 0, top - P - 6] }, { name: "Airspeed tube", kg: 0.014, at: [L.nose, 0, zn] }, { name: "Battery strap and hatch magnets", kg: 0.012, at: [chord[0] * 0.6, 0, top] },
          ...(eye ? [{ name: "Camera", kg: eye.g / 1000, at: [L.eyeX, 0, -H - eye.ball * 0.6] as Vec }, { name: "Camera bracket", kg: 0.012 + eye.g * 6e-5, at: [L.eyeX - 20, 0, -H - 10] as Vec }] : []), ...(m.payload - (eye ? eye.g / 1000 : 0) > 0.005 ? [{ name: "Load", kg: m.payload - (eye ? eye.g / 1000 : 0), at: [target0, 0, -H / 2] as Vec }] : [])];
      }, total = (l: Load[]) => l.reduce((a, x) => a + x.kg * (x.pair ? 2 : 1), 0), moment = (l: Load[], x0: number) => l.reduce((a, x) => a + x.kg * (x.pair ? 2 : 1) * (x0 - x.at[0]), 0);
      // The lattice says where it balances. The sums above only need it roughly, so it's worked out once for this set of surfaces.
      const rough: Flyer = { list: surfaces, kg, com: [target0 / 1000, 0, 0], I: [1, 1, 1, 0], v: v0, cd0: 0.03 }, air0 = airOf(e, rough), target = Math.min(air0.neutral * 1000 - mean * 0.12, chord[0] * 0.02, target0 + (up ? 14 : 99)), where = (L: ReturnType<typeof pods>) => target + moment(loads(L), target) / pack.kg;
      let L = pods(Math.max(b * 0.13, blen + 40)); while (L.nose < b * 0.42 && (L.hi < L.lo + 6 || where(L) > L.hi - 6)) L = pods(L.nose + 5); for (let aft = 5; where(L) < L.lo + 2 && aft < b * 0.12; aft += 5) L = pods(L.nose, aft);
      const all = [...loads(L), { name: "Battery", kg: pack.kg, at: [clamp(where(L), L.lo, L.hi), 0, top + bat[2] / 2] as Vec }], sum = total(all), com = [0, 1, 2].map((k) => all.reduce((a, x) => a + x.kg * (x.pair ? (k === 1 ? 0 : 2) : 1) * x.at[k], 0) / sum / 1000) as Vec, I = [0, 0, 0, 0]; for (const l of all) for (const side of l.pair ? pair : [1]) { const d = [l.at[0] / 1000 - com[0], (side * l.at[1]) / 1000, l.at[2] / 1000 - com[2]]; I[0] += l.kg * (sq(d[1]) + sq(d[2])); I[1] += l.kg * (sq(d[0]) + sq(d[2])); I[2] += l.kg * (sq(d[0]) + sq(d[1])); I[3] += l.kg * d[0] * d[2]; }
      // Things long the way they lie have some spin of their own: the wing across, the pod along.
      const wingKg = total(all.filter((x) => /^Wing/.test(x.name))), podKg = total(all.filter((x) => x.name === "Pod")); I[0] += (wingKg * sq(b / 1000)) / 48; I[2] += (wingKg * sq(b / 1000)) / 48 + (podKg * sq((L.nose - L.back) / 1000)) / 14; I[1] += (podKg * sq((L.nose - L.back) / 1000)) / 14;
      const legLow = Math.min(eye ? belly(L, L.eyeX) - eye.ball * 1.15 - 22 : -H - 34, pz - push0.prop.d * 500 - 22), long2 = (L.nose - L.back) / 1000, dia = Math.sqrt((fw * fh * 4 * 0.86) / Math.PI) / 1000, f = long2 / dia, podWet = Math.PI * dia * long2 * 0.82, body = podWet * 0.0052 * (1 + 1.5 / f ** 1.5 + 7 / f ** 3) * 1.35, tubes = 2 * Math.PI * (boom / 1000) * ((boomB - boomA) / 1000) * 0.0062 + 2 * 0.0005;
      // A motor stands in the wind behind the one in front of it, so the back pair drags a bit less. The blades park along the wind.
      const stopped = lift ? 2 * (1 + 0.75) * (lift.motor.d / 1000) * ((lift.motor.h + 8) / 1000) * 0.62 + 4 * lift.prop.d * 0.0011 : 0, legs = up ? 4 * ((zb - legLow) / 1000) * 0.0075 * 0.45 : 0, ball = eye ? (Math.PI / 4) * sq(eye.ball / 1000) * 0.5 + 0.0003 : 0;
      const slowed = { "The pod": body, "The booms": tubes, "Lifting motors, stopped": stopped, "The legs": legs, "The camera": ball }, bodyCda = (body + tubes + stopped + legs + ball) * 1.06, cda = bodyCda + skin(wing) + skin(tail) + skin(winglet) + 0.0001, k = air0.k * 1.08;
      // The speed that takes the least battery for each kilometre, as long as there's something in hand over the stall and it still gets along in a breeze.
      const stall0 = air0.stall, slow = Math.max(stall0 * 1.2, m.cruise || 11); let v = slow, watts = Infinity, best = Infinity; const trip = m.range > 0; for (let x = slow; x < slow * 1.5; x += 0.5) { const p = pull(e, push0.prop, pm, cruise(x, cda, k), x).watts * 1.04 + BRAINS + (eye?.watts ?? 0), per = trip ? p / x : p; if (per < best) { best = per; v = x; watts = p; } }
      const climb = (kg * G * Math.min(120, m.height || 100)) / 0.5 / 3600, hoverW = (lift?.watts ?? 0) * 4 + BRAINS, going = m.range / v + m.loiter + m.reserve, need1 = (watts * going + hoverW * m.hover) / 3600 + climb;
      return { kg: sum, need: need1, lift, push: push0, pack, bat, packName: pack2.name, spar, boom, by, bx, tx, ct, boomA, boomB, zb, wz, zp, top, fw, fh, zn, pz, pr, te, t, P, surfaces, wing, tail, winglet, L, loads: all, com, I: I as Flyer["I"], target, air: air0, cda, bodyCda, slowed: { ...slowed, "The wing": skin(wing), "The tail": skin(tail), "The winglets": skin(winglet) }, k, v, watts, hoverW, going, climb, legLow, lean, by0: by, drag: cruise(v, cda, k), pod: [long2, fw / 1000, fh / 1000] as Vec, front: target0, area };

      function pushFor() { const most = ((by - r - 14) * 2) / 25.4, drag = (kg * G) / (s.ld * 0.9), p = pusher(e, kg, cells, drag, s.v, m.range / s.v + m.loiter + 60, most) ?? pusher(e, kg, cells, drag * 0.7, s.v * 0.9, 600, most); if (!p) throw new Error("No motor on the shelf pushes one this heavy"); return p; }
    }
  }
}
/** Power leads, plugs, servo leads, glue, tape and paint. They never show in a drawing and always show on the scales. */
export const loomKg = (kg: number) => 0.045 + 0.03 * kg;
/** What a draft does in the air, for the flight sums. */
export const flyerFor = (d: Draft): Flyer => ({ list: d.surfaces, kg: d.kg, com: d.com, I: d.I, v: d.v, cd0: d.cda / d.S, pod: d.pod });
/** The draft's wing as a beam. The builder does the same again from the real parts. */
export function halfFor(d: Draft, slope = d.air.clAlpha): Half {
  const s = d.wing, L = s.span / 1000, D = d.spar / 1000, wall = wallOf(d.spar) / 1000, mat = STUFF[s.mat], N = 40, ea = 0.3, g = mat.e / 2 / (1 + mat.nu), kgOf = (re: RegExp) => d.loads.filter((x) => re.test(x.name)).reduce((a, x) => a + x.kg, 0), foam = kgOf(/^Wing$/), tubes = kgOf(/^Wing spars/), S = d.S / 2;
  return { L, ea, slope, lumps: hung(d), slices: Array.from({ length: N }, (_, i) => { const f = (i + 0.5) / N, c = (s.chord[0] + (s.chord[1] - s.chord[0]) * f) / 1000, h = s.thick! * c, mf = (foam * c) / S, mt = tubes / L; return { y: f * L, dy: L / N, c, EI: (Math.PI / 64) * (D ** 4 - (D - 2 * wall) ** 4) * STUFF.carbontube.e + mat.e * 0.0377 * c * h ** 3, GJ: (Math.PI / 32) * (D ** 4 - (D - 2 * wall) ** 4) * 9e9 + g * 0.15 * c * h ** 3, m: mf + mt, x: (mf * 0.12 * c) / (mf + mt), I: mf * c * c * (0.0525 + 0.0144) }; }) };
}
/** Everything on one boom, hung on the wing where the boom is: its weight, how far behind the spar it sits, and its spin about the spar. That's what decides a wing's flutter. */
export function hung(d: Draft): { y: number; kg: number; x: number; I: number }[] {
  const spar = d.wing.lead[0] - 0.3 * d.wing.chord[0], on = d.loads.filter((x) => /^(Booms|Boom clamps|Lifting|Tail)/.test(x.name)), kg = on.reduce((a, x) => a + x.kg, 0), x = on.reduce((a, l) => a + (l.kg * (spar - l.at[0])) / 1000, 0) / kg, I = on.reduce((a, l) => a + l.kg * sq((spar - l.at[0]) / 1000), 0) + (on.find((l) => l.name === "Booms")!.kg * sq((d.boomB - d.boomA) / 1000)) / 12, tip = d.loads.find((l) => l.name === "Winglet"); return [{ y: d.by / 1000, kg, x, I }, ...(tip ? [{ y: d.wing.span / 1000, kg: tip.kg, x: 0.03, I: tip.kg * 0.002 }] : [])];
}
export type Round = { n: number; sums: number; parts: number; span: number; says: string };
export type Detail = { concept: Concept; draft: Draft; learnt: Learnt; rounds: Round[] };
const had = new Map<string, Detail>();
/** The whole way from what it has to do to a set of parts: compares every layout, tunes the winner, picks parts for it, tests them, and goes round again with what that taught. */
export function detail(e: Engine, asked: Mission, only?: "lift-and-cruise" | "pusher"): Detail {
  const key = JSON.stringify([{ ...asked, said: undefined }, only]), was = had.get(key); if (was) return was;
  const concept = conceive(asked), m = filled(asked).m, id = only ?? (concept.best?.layout.id === "pusher" ? "pusher" : "lift-and-cruise"), layout = LAYOUTS.find((l) => l.id === id)!, learnt: Learnt = {}, rounds: Round[] = [];
  let s = concept.best?.layout.id === id ? concept.best : (concept.tries.find((t) => t.layout.id === id && t.power === "battery")?.sized ?? tune(layout, "battery", m).s), d = draft(e, m, s, learnt), good: { s: Sized; d: Draft } | undefined;
  for (let n = 1; n <= 9; n++) {
    const says: string[] = [], air = airOf(e, flyerFor(d)), { findings } = flights(e, flyerFor(d), { rises: d.up }), bad = (x: string) => findings.some((f) => f.id === x && !f.ok), cap = m.stall || (d.up ? Math.min(d.v / 1.2, 14.5) : 12.5), out = d.kg / s.kg - 1;
    if (Math.abs(out) > 0.015) says.push(`The parts weigh ${d.kg.toFixed(2)} kg and the sums said ${s.kg.toFixed(2)}`); learnt.more = (learnt.more ?? 0) + (d.kg - s.kg) * 0.8;
    const cd = d.cda / d.S / (s.cd0 / (learnt.drag ?? 1)); if (Math.abs(cd / (learnt.drag ?? 1) - 1) > 0.03) says.push(`They drag ${Math.round((cd - 1) * 100)}% more than the sums allowed`); learnt.drag = cd;
    if (air.stall > cap * 1.01) { says.push(`It stalls at ${air.stall.toFixed(1)} m/s, and ${cap.toFixed(1)} is the most`); learnt.lift = (learnt.lift ?? 1) * clamp(sq(cap / air.stall), 0.8, 1); }
    if (bad("fly-balance") || bad("fly-nod") || bad("fly-elevator")) { says.push("The tail is too small to steady it in pitch"); learnt.tail = (learnt.tail ?? 1) * 1.2; } if (bad("fly-wag") || bad("fly-spiral") && !bad("fly-wag") && false) { says.push("Its tail wags too long"); learnt.fin = (learnt.fin ?? 1) * 1.25; }
    const need = d.v * 1.6 * 1.2, edge = edgeOf(halfFor(d), need * 1.6); if (Math.min(edge.flutter, edge.twistOff) < need) { says.push(`The wing would flutter at ${Math.round(Math.min(edge.flutter, edge.twistOff))} m/s, so it needs a stiffer spar`); learnt.spar = (learnt.spar ?? 1) * 1.35; }
    rounds.push({ n, sums: s.kg, parts: d.kg, span: d.b / 1000, says: says.length ? says.join(". ") : "The parts, the sums and the tests all agree" }); if (!says.length) { good = { s, d }; break; }
    good = { s, d }; s = tune(layout, "battery", m, { ...learnt }, s.x).s; d = draft(e, m, s, learnt);
  }
  const it: Detail = { concept, draft: good!.d, learnt, rounds }; if (had.size > 40) had.delete(had.keys().next().value!); had.set(key, it); return it;
}
export type { Air };
