// The shelf of bought parts. `thing` hands one over with its ports, true size, weight, price and drawing. `about` gives its numbers, each with where it was read. `find` gives whatever has a port that fits.
// What's sold is in facts.ts, and only there. A part's name is never looked at here: its row says which drawing it has.
import { add, EYE, mul, type Vec } from "../../sim/engine";
import type { Num, Piece, Port, PortKind, PortKinds, Pose, Thing } from "../types";
import * as drive from "./drive";
import { FROM, ROWS, type Fact, type Row, type Spec, type Sure } from "./facts";
import * as fix from "./fix";
import { looking, portOf, spotAt, type Draw } from "./make";
import * as odds from "./odds";
import * as wires from "./wires";

export { meet, spotAt } from "./make";
export type Options = { /** Its name in this design, so two of the same can stand side by side. */ id?: string; /** Cut or bought this long, mm: rod, belt, cord, bolts. */ long?: number; /** And this wide: cloth, leather. */ wide?: number; /** Where a round bar goes through something that's drilled for it: from and to, mm along it. Each becomes a `pin` port. */ pins?: Record<string, readonly [from: number, to: number]> };
export type About = { name: string; price: number; grams: number; from: string; sure: Num["sure"]; /** Every number there is, price and weight too, each with where it was read. */ numbers: Record<string, Num>; /** The length that price and weight are for, when it comes in lengths, mm. */ per?: number; /** The whole lengths it's sold in, mm, and whether it's sawn or snipped at home. */ sold?: readonly number[]; home?: boolean; search: string; maker: string };

const servo = drive.servo, small = { w: 6, h: 4, deep: 6, c: "#1f2023" };
const DRAWS: Record<string, Draw> = {
  stepper: drive.stepper, bracket: drive.bracket, pulley: drive.pulley, idler: drive.idler, "belt-clamp": drive.beltClamp, belt: drive.belt, bar: drive.smoothRod, "threaded-bar": drive.threadedRod, "sliding-bearing": drive.linear, "sliding-block": drive.slideBlock, "rod-holder": drive.rodHolder, carriage: drive.carriage, rail: drive.rail, bearing: drive.bearing, "pillow-bearing": drive.pillow, "flange-bearing": drive.flangeBearing, "flanged-nut": drive.leadNut, coupler: drive.coupler, collar: drive.collar,
  "servo-blue": servo({ tint: "#2456b8", gears: "#f0eee6", clear: true }), "servo-smoky": servo({ tint: "#33363b", gears: "#d0a840", clear: true }), "servo-black": servo({ tint: "#1f2124", gears: "#c9ccce" }),
  bolt: fix.bolt, "wood-screw": fix.woodscrew, nail: fix.nail, nut: fix.nut, "lock-nut": fix.lockNut, washer: fix.washer, "square-washer": fix.squareWasher, "wing-nut": fix.wingNut, "tee-nut": fix.teeNut, "wood-insert": fix.insert(5, "#d0a840"), "cast-insert": fix.castInsert, "ribbed-insert": fix.insert(3, "#d0a840"), "long-nut": fix.couplingNut, dowel: fix.dowel, angle: fix.angle(), "ribbed-angle": fix.angle(true), "flat-plate": fix.flatPlate, "p-clip": fix.pClip, "spring-clip": fix.springClip, hinge: fix.hinge, "drawer-slide": fix.drawerSlide, "screw-eye": fix.screwEye, "cup-hook": fix.cupHook, "square-hook": fix.squareHook, "split-ring": fix.splitRing, "gate-hook": fix.gateHook, "gate-eye": fix.gateEye, "binder-clip": fix.binderClip,
  "hollow-ball": odds.hollowBall, "foam-ball": odds.foamBall("#ff7a2f"), "dimpled-ball": odds.foamBall("#f2c62f", 60), "felt-ball": odds.feltBall, "weight-plate": odds.weightPlate, cord: odds.cord(), "cord-bright": odds.cord("#e9f04b"), leather: odds.sheet("#8a5a34"), felt: odds.sheet("#5d6670"), paper: odds.paper, board: odds.board, pen: odds.pen, "knob-screw": odds.knobScrew, "push-button": odds.pushButton, "rubber-foot": odds.rubberFoot,
  "sound-module": wires.soundModule, "pocket-computer": wires.pocketComputer, "thumb-board": wires.thumbBoard, "thumb-base": wires.thumbBase, "screen-board": wires.screenBoard, "small-mic": wires.smallMic, "bare-mic": wires.bareMic, "motor-board": wires.motorBoard, "flat-battery": wires.flatBattery, "power-brick": wires.powerBrick, "jack-terminal": wires.jackTerminal, "jack-lead": wires.jackLead, "roller-switch": wires.rollerSwitch,
  "lead-pins": wires.lead({ w: 10, h: 5, deep: 8, c: "#f2efe4" }, { w: 10, h: 2.5, deep: 14, c: "#1b1c1e", pins: true }), "lead-small": wires.lead(small, small), "lead-switch": wires.lead(small, small, wires.slider), "lead-tabs": wires.lead({ w: 9, h: 6, deep: 18, c: "#d8dadc", slots: true }, { w: 6, h: 5, deep: 12, c: "#f2efe4" }) };

// ---- what's on it ----
const SURE: Record<Sure, Num["sure"]> = { m: "maker", t: "tested", u: "usual", s: "sum" }, source = (i: number) => FROM[i].replace(/ ~$/, " (seen in a search summary of this page, the page itself wasn't opened)"), num = ([v, from, sure]: Fact): Num => ({ v, from: source(from), sure: SURE[sure] });
const rowOf = (id: string): Row => { const r = ROWS[id]; if (r) return r; const word = id.split("-")[0].slice(0, 4), near = ids().filter((x) => x.includes(word)).slice(0, 6); throw new Error(`there's no ${id} on the shelf${near.length ? `. There's ${near.join(", ")}` : ""}`); };
/** Everything there is. */
export const ids = (): string[] => Object.keys(ROWS);
export function about(id: string): About {
  const r = rowOf(id), numbers: Record<string, Num> = { price: num(r.price), grams: num(r.grams) }; for (const [k, f] of Object.entries(r.n ?? {})) numbers[k] = num(f); for (const [k, f] of Object.entries(r.long ?? {})) numbers[`grams_L${k}`] = num(f); for (const [k, f] of Object.entries(r.thread ?? {})) numbers[`thread_L${k}`] = num(f);
  const sold = r.cut?.sold ?? (r.long ? Object.keys(r.long).map(Number).sort((a, b) => a - b) : undefined); return { name: r.name, price: r.price[0], grams: r.grams[0], from: source(r.sized[0]), sure: SURE[r.sized[1]], numbers, search: r.search, maker: r.maker, ...(r.cut ? { per: r.cut.reel ? r.cut.sold![0] : r.cut.usual } : {}), ...(sold ? { sold } : {}), ...(r.cut?.home ? { home: true } : {}) };
}

// ---- one of them ----
/** How long it comes, what that weighs and costs, and what to ask for. */
function cutTo(r: Row, id: string, o: Options) {
  const c = r.cut, [g, p] = [r.grams[0], r.price[0]]; if (!c) { if (o.long !== undefined || o.wide !== undefined) throw new Error(`${r.name} only comes in one size, so it can't be cut`); return { long: 0, wide: 0, grams: g, price: p }; }
  const want = o.long ?? c.usual, wide = o.wide ?? c.wide ?? 0, say = (v: number) => `${Math.round(v * 100) / 100}`; if (!(want > 0) || (o.wide !== undefined && !(c.wide && wide > 0))) throw new Error(`${id} can't be ${want} mm long${o.wide === undefined ? "" : ` and ${o.wide} mm wide`}`);
  // Bolts, screws and rails: only the lengths shops sell, so the next one up.
  const list = r.long ? Object.keys(r.long).map(Number).sort((a, b) => a - b) : c.home ? undefined : c.sold, most = c.most ?? Math.max(...(list ?? c.sold ?? [Infinity])), long = list ? (list.find((v) => v >= want - 1e-9) ?? 0) : want; if (!long || long > most + 1e-9) throw new Error(`The longest ${r.name} shops sell is ${say(most)} mm, and this asks for ${say(want)} mm`);
  const share = r.long ? r.long[long][0] / g : (long / c.usual) * (c.wide ? wide / c.wide : 1), whole = c.reel ? c.sold![0] : c.usual, from = c.home && c.sold ? c.sold.find((v) => v >= long - 1e-9) : undefined;
  return { long, wide, grams: g * share, price: c.reel ? (p * long) / whole : p * share, size: `${say(long)}${c.wide ? ` × ${say(wide)}` : ""} mm${from && from > long ? `, cut from ${from >= 1000 ? `${say(from / 1000)} m` : `${from} mm`}` : ""}` };
}
const made = new Map<string, Thing>(), HERE: Pose = { at: [0, 0, 0], turn: EYE }, SOFT = /^(cord|cord-bright|belt|leather|felt|lead-.*|jack-lead)$/, GIVEN = /-ball$|^paper$/;
/** One of them. Built once for each size, and handed out again and again. */
export function thing(id: string, o: Options = {}): Thing { return named(id, o, true); }
function named(id: string, o: Options, fittings: boolean): Thing {
  const key = `${id}|${o.long ?? ""}|${o.wide ?? ""}|${o.pins ? JSON.stringify(o.pins) : ""}|${fittings}`; let t = made.get(key); if (!t) { t = build(id, o, fittings); if (made.size > 2000) made.clear(); made.set(key, t); } return { ...t, id: o.id ?? id };
}
function build(id: string, o: Options, fittings: boolean): Thing {
  const r = rowOf(id), cut = cutTo(r, id, o), draw = DRAWS[r.draw]; if (!draw) throw new Error(`nothing draws a ${r.draw}`); const look = draw(r, cut), piece = cut.long ? `${id}-${Math.round(cut.long * 100) / 100}${cut.wide ? `x${cut.wide}` : ""}` : id, moves = look.moves ?? [], extra = moves.reduce((a, x) => a + x.kg, 0), specs: Spec[] = [...r.ports, ...(look.ports ?? [])];
  const ports = specs.map((s): Port => { const p = portOf(s), or = fittings ? r.or?.[s[0]] : undefined; return or ? ({ ...p, or: or.map(([f, takes, gives, screw, long]) => ({ thing: fitting(f, takes, screw, long), takes, gives })) } as Port) : p; }), [w] = r.size, round = specs.find((s) => s[1] === "shaft" && s[0] === "bar") ?? specs.find((s) => s[1] === "shaft");
  for (const [k, [a, b]] of Object.entries(o.pins ?? {})) { if (!round || !(b > a) || a < -1e-6 || b > round[4].long! + 1e-6) throw new Error(`${r.name} has no ${Math.round(a)} to ${Math.round(b)} mm to put through anything`); const s = portOf(round); ports.push({ id: k, kind: "pin", is: { d: round[4].d!, long: b - a }, at: add(s.at, mul(s.out, (a + b) / 2)), out: s.out, up: s.up, ...(s.body ? { body: s.body } : {}) }); }
  const first: Piece = { id: piece, name: cut.long && !cut.wide ? `${r.name}, ${Math.round(cut.long * 10) / 10} mm` : r.name, bits: look.bits, pose: HERE, ...(look.still ? { body: look.still } : {}), kg: cut.grams / 1000 - extra, price: cut.price, how: "buy", search: r.search, from: r.maker, ...(look.stuff ? { stuff: look.stuff } : {}), ...("size" in cut ? { size: cut.size } : {}), ...(r.cut?.along === "z" && !r.long ? { blank: { way: "rod" as const, d: w, long: cut.long } } : {}), ...(SOFT.test(r.draw) ? { soft: true } : {}), ...(GIVEN.test(r.draw) ? { own: true } : {}) };
  if (!(first.kg > 0)) throw new Error(`${r.name}'s moving bits weigh more than all of it`);
  return { id, name: r.name, from: GIVEN.test(r.draw) ? "given" : "bought", ports, pieces: [first, ...moves.map((x): Piece => ({ id: `${piece}-${x.id}`, name: x.name, bits: x.bits, pose: HERE, body: x.id, kg: x.kg, price: 0, how: "buy", stuff: x.stuff }))],
    ...(moves.length ? { bodies: [{ id: look.still! }, ...moves.map((x) => ({ id: x.id, joint: { ...x.joint, on: look.still! } }))], joins: moves.map((x) => ({ id: x.id, how: "pin" as const, holds: [piece, `${piece}-${x.id}`], parts: [], at: [], undo: "never" as const })) } : {}), ...(look.clear ? { clear: look.clear } : {}), ...(r.keeps ? { keeps: [piece] } : {}), ...(r.dangers ? { dangers: [...r.dangers] } : {}), ...(r.says ? { says: r.says.map(([title, text]) => ({ title, text })) } : {}) };
}
/** Something that holds another, with the screws that go through its holes from behind already in. */
function fitting(id: string, takes: string, screw?: string, long?: number): Thing {
  const t = named(id, {}, false); if (!screw) return t; const p = t.ports.find((x): x is Port<"holes"> => x.id === takes && x.kind === "holes")!, s = named(screw, { long }, false), back: Vec = mul(p.out, -p.is.deep);
  return { ...t, pieces: [...t.pieces, ...p.is.spots.flatMap((q, i) => s.pieces.map((x) => ({ ...x, id: `${x.id}-${i + 1}`, pose: { at: add(spotAt(p, q), back), turn: looking(p.out, p.up) } })))] };
}
/** Whatever has a port of this kind that fits: a bore for an 8 mm rod, a seat for a pen. */
export const find = <K extends PortKind>(kind: K, fits: (is: PortKinds[K]) => boolean): string[] => ids().filter((id) => thing(id).ports.some((p) => p.kind === kind && fits(p.is as PortKinds[K])));
