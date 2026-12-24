// Runs stepping motors and a servo from lines of G-code. It looks for every motor, every switch and every servo that still has a loose lead, joins each to the right screws on one board, and writes that board's settings.
// In the simulator it does what the program on the board does. It follows the real wires to find out what's at their other end, so a lead that's missing means a motor that stays still.
import { finding, type Finding } from "../../lab/finding";
import { join, rod, strut, tube } from "../../machine/solid";
import { add, len, mul, sub, turned, type Vec } from "../../sim/engine";
import { HOME, spotOf, type Draft } from "../rig";
import { about, thing } from "../shelf";
import { bolt, nut, washer } from "../shop/fixings";
import type { Answer, Block, Handle, Join, No, Piece, Port, Sizes, Stand, Thing } from "../types";
import type { Stepper, Switch } from "./belt-axis";
import { BARES, REAMS, slidesTo, turnsNut, type Slide } from "./past";
import { back, facing, HERE, num, O, port, X, Y, Z } from "./bits";
import { boxOf, hardOf } from "./boxes";
import { runner, type Limits, type Runner } from "./gcode";
import type { Lifter } from "./pen-lift";
import type { Supply } from "./wall-power";

/** What a lead hands back: what's plugged in at its far end, seen from this one. */
export type Lead = Handle & { far(from: string): [thing: string, port: string] | undefined };
/** What the board hands back. `off` has no power, `lost` doesn't know where it is yet, `stuck` has stopped and says why. */
export type Board = Handle & { state: "off" | "lost" | "homing" | "ready" | "drawing" | "stuck"; says: string; text: string; ends(port: string): [string, string][] };

/** 24 mm wide and 55 m long, $4.89 at staples.com, seen in a search summary. */ const TAPE = { name: "Masking tape", price: 4.89, why: "It holds the wires where they lie, and a bolt in its hole until its nut is on. Leave it out if you have some." };
/** The board comes without a lead. This one is https://www.adafruit.com/product/4474, a metre long, with USB-A at the other end. */ const CORD = { name: "USB-C lead that carries data, 1 m", price: 4.95, why: "It puts the program on the board. One that only charges won't do. Its other end has to fit your own computer. Leave it out if you have one." };
const BOARD = "fluidnc-pen", PUSH = "switch-leads", of = (id: string, k: string) => about(id).numbers[k].v, round = (v: number, n = 1) => Math.round(v * 10 ** n) / 10 ** n;
/** How hard the motors are held, A of the sort the board's file wants: 1.41 times as much at the peak. */ export const AMPS = 1;
/** Steps a millimetre: 200 steps a turn, each cut in 16, and 40 mm a turn. */ const CUTS = 16, /** The pen's own axis in the file: 5 mm from down to up, as its maker has it. */ PEN = { up: 5, steps: 100, fast: 80, quick: 1000 };
/** Finding the corner: how fast it looks, how fast it looks again, how far it backs off, mm/s and mm, and how long it waits in between, s. */ const SEEK = 50, FEED = 5, PULL = 2, REST = 0.25, /** A servo is told where to go 50 times a second. */ FRAME = 0.02;
/** Its screws for each axis, and the pins its corner switches go to. Pins 36 and 39 are taken by the chip that drives the motors. */ const PLACES = [{ axis: "X", motor: "motor_x", pin: "gpio.34", dir: "gpio.12", step: "gpio.14" }, { axis: "Y", motor: "motor_y", pin: "gpio.35", dir: "gpio.26", step: "gpio.25" }] as const, PINS = (pin: string) => `in-${pin.slice(5)}`, /** The piece that's cut off a motor's lead has four wires in it. These two go to the one switch, and these to the other. */ PAIRS = [["black", "red"], ["green", "blue"]] as const;
/** Parts the shelf doesn't have yet, with where their prices are from. Weights are guesses. */
const EXTRA = { servo: { name: "Servo extension lead, 900 mm", long: 900, price: 6.99, kg: 0.015, from: "https://www.gobilda.com/servo-extension-3-pos-tjc8-mh-fc-to-fh-mc-900mm-length", search: "servo extension lead 900 mm 22 AWG male female" }, levers: { name: "Lever connectors for two wires, pack of 10", price: 7.47, kg: 0.005, from: "https://homedepot.com/p/WAGO-221-412-996-010-2-Wire-Lever-Nuts-Conductor-Compact-Splicing-Connectors-12-24-AWG-10-Pack-60343606/318073007", search: "2 way lever wire connectors 24-12 AWG pack of 10" } };
/** The board stands on four bolts of its own, that come up from below. A wide washer on each side squeezes whatever holds them, so each one stands up straight by itself: shoved with 100 N, each gets 0.15 N·m, and even in soft plywood those washers hold 0.5. A spacer on each keeps the board's legs off. The bolts are 2.5 mm and the board's holes 3.2, so holes drilled by hand can be a bit out. What's on a bolt besides what it goes through, mm: two wide washers, the spacer, the board, a washer, a lock nut and one turn of thread past that. */ const LONG = 25, WIDE = 0.8, SPACED = 5, PCB = 1.6, FLAT = 0.5, NUT = 3.8, REST_OF = 2 * WIDE + SPACED + PCB + FLAT + NUT + 0.45;
/** The spacer pads.ts puts under a board: 5 mm long, 6.3 across, $5.08 and 20% tax for a hundred, https://uk.farnell.com/duratool/dt000290/spacer-round-nylon-6-6-5mm/dp/2837840 */ const TUBE: Omit<Piece, "id" | "pose"> = { name: "Nylon spacer, 5 mm", bits: [{ s: tube(3.15, 1.6, SPACED, "z", [0, 0, SPACED / 2], 20), c: "#e8e6df" }], kg: 1.2e-4, price: 0.06, how: "buy", size: "M3 clear, 5 mm long, 6.3 mm across", search: "M3 nylon round spacer 5 mm" };
/** Each lead has to reach with a fifth to spare. */ const SPARE = 1.2, /** What the loose end of a motor's lead has for the switch that's furthest off, and how far from the motor to cut it. mm. */ LEAD = of("stepper-17hs15", "lead_length");
const plug = (t: Thing, id: string): Port<"plug"> => t.ports.find((p): p is Port<"plug"> => p.id === id && p.kind === "plug")!, plugs = (t: Thing) => t.ports.filter((p): p is Port<"plug"> => p.kind === "plug"), front = (id: string) => id.slice(0, id.lastIndexOf("."));

// ---- how far it is from one plug to another, wherever everything has slid to ----
type Some = Pick<Answer, "things" | "mates" | "members">;
/** The furthest two places get from each other, mm. */
function furthest(p: Vec, a: Slide[], q: Vec, b: Slide[]): number { const own = a.filter((x) => !b.some((y) => y.id === x.id)), its = b.filter((x) => !a.some((y) => y.id === x.id)), all = [...own.map((s) => ({ ...s, k: 1 })), ...its.map((s) => ({ ...s, k: -1 }))]; let most = 0; for (let i = 0; i < 2 ** all.length; i++) most = Math.max(most, len(all.reduce((v, s, j) => add(v, mul(s.axis, s.k * (i & (1 << j) ? s.hi : s.lo))), sub(p, q)))); return most; }

/** A lead with an end on something and an end to plug in. It finds out what's at each. */
const wire = (id: string, name: string, ends: [Port, Port], piece: Omit<Piece, "id" | "name" | "pose" | "how" | "soft">, more: Partial<Thing> = {}): Thing => ({ id, name, from: "bought", ports: ends, pieces: [{ id, name, pose: HERE, how: "buy", soft: true, ...piece }], moves: (_w, me): Lead => ({ far: (p) => { const t = me.to(ends[p === ends[0].id ? 1 : 0].id)[0]; return t && [t.thing, t.port.id]; } }), ...more });
/** Drawn hanging from place to place. */
const run = (l: Vec[], r: number, c: string): Piece["bits"] => [{ s: join(...l.slice(1).map((p, i) => strut(l[i], p, r))), c, shine: "rubber" }];

export const motorBoard: Block = {
  id: "motor-board", name: "Motor board", says: "one small board runs up to two stepping motors and a servo, from a drawing sent over Wi-Fi, a lead or a memory card", does: ["runs"], after: 1, on: { fixed: "something that holds it" },
  // `x` and `y` are where on the sheet the machine starts counting, mm. `pace` is how fast it may draw, mm/s.
  size(need, { so, shop, g, on }): Sizes | No {
    const motors = so.things.filter(({ thing: t }) => t.facts?.steps && plug(t, "lead")).map((t) => t.thing), lifts = so.things.filter(({ thing: t }) => t.facts?.middle && plug(t, "lead")).map((t) => t.thing); if (!motors.length) return { no: "There's no motor here for it to run." };
    if (motors.length > PLACES.length) return { no: `This board runs ${PLACES.length} motors, and there are ${motors.length}.` }; if (lifts.length > 1) return { no: `This board runs one servo, and there are ${lifts.length}.` };
    const stops = motors.map((m) => so.things.find(({ thing: t }) => front(t.id) === front(m.id) && plug(t, "tabs"))?.thing), blind = motors.find((_, i) => !stops[i]); if (blind) return { no: `The ${blind.name.toLowerCase()} has no switch to find its place with.` };
    const odd = so.things.find(({ thing: t }) => plugs(t).length && ![...motors, ...lifts, ...stops].includes(t)); if (odd) return { no: `This board has nowhere to plug in the ${odd.thing.name.toLowerCase()}.` };
    if (!shop.tools.includes("screwdrivers")) return { no: "The board's wires go under small screws, and that takes a screwdriver.", buy: "screwdrivers" }; if (!["craftknife", "pliers", "scissors"].some((t) => shop.tools.includes(t as never))) return { no: "Taking the coating off the wires takes a sharp knife or pliers." };
    for (const m of motors) { const f = m.facts!; if (AMPS * Math.SQRT2 > f.most * 1.42 || AMPS * Math.SQRT2 > of(BOARD, "driver_amps_most")) return { no: `The ${m.name.toLowerCase()} may have ${f.most} A, and this board gives it ${round(AMPS * Math.SQRT2)} A at the peak.` }; }
    // On the near side of everything, where nothing sweeps over it, in the middle, so that no lead has far to go.
    const all = boxOf(g.k, so.things.flatMap((t) => hardOf(t.thing, t.pose))), deep = 75.6, wide = 71.7, s: Sizes = { at: Math.round((all.lo[0] + all.hi[0]) / 2 + wide / 2), back: Math.floor(all.lo[1] - 14), deep, motors: motors.map((m) => m.id).join(" "), stops: stops.map((t) => t!.id).join(" "), lifts: lifts.map((t) => t.id).join(" "), names: motors.map((m) => m.name.charAt(0).toLowerCase() + m.name.slice(1)).join("|"), x: Number(need.with.x ?? 1.5), y: Number(need.with.y ?? 1.5), pace: Number(need.with.pace ?? 50) };
    motors.forEach((m, i) => { const f = m.facts!; for (const k of ["travel", "fast", "quick", "a_turn", "way"] as const) s[`${k}-${i}`] = round(f[k], 3); s[`room-${i}`] = round(f.travel + 2 * f.spare, 3); }); if (lifts[0]) { const f = lifts[0].facts!; for (const k of ["middle", "per", "down", "up"] as const) s[k] = round(f[k], 3); }
    // Which leads are long enough, and what has to be made longer.
    const wires = plan(so, s, on.fixed.at.at[2]); s.pushes = wires.stops.map((w) => (w.need <= of(PUSH, "length_mm") ? "short" : "long")).join(" "); s.keep = Math.ceil(wires.motors[0].need / 50) * 50 + 50; if (!s.pushes.includes("long")) s.keep = LEAD; const slides = slidesTo(so); s.rides = [...motors.map((m, i) => (slides(m.id).length ? `${PLACES[i].axis} motor's lead` : "")), ...stops.map((t, i) => (slides(t!.id).length ? `${PLACES[i].axis} switch's wires` : "")), lifts[0] && slides(lifts[0].id).length ? "servo's long lead" : ""].filter(Boolean).join("|"); s.beside = motors.findLast((m) => slides(m.id).length)?.name.replace(/^M/, "m") ?? ""; [...wires.motors, ...wires.stops, ...(wires.lift ? [wires.lift] : [])].forEach((w, i) => (s[`far-${i}`] = Math.round(w.need))); if (s.pushes.includes("long") && LEAD - s.keep < Math.max(...wires.stops.map((w) => w.need)) - 100) return { no: `A switch is ${Math.round(Math.max(...wires.stops.map((w) => w.need)))} mm from the board, and the piece cut off the first motor's lead is only ${LEAD - s.keep} mm long.` };
    const short = [...wires.motors.filter((w) => w.need > LEAD).map((w) => `The motor's lead is ${LEAD} mm long and would need ${Math.round(w.need)}.`), ...(wires.lift && wires.lift.need > EXTRA.servo.long ? [`The longest servo lead I know is ${EXTRA.servo.long} mm, and it would need ${Math.round(wires.lift.need)}.`] : [])]; if ((on.fixed.thick ?? 9) + REST_OF > LONG) return { no: `The longest M2.5 bolt shops keep is ${LONG} mm, and the board needs one of ${Math.ceil((on.fixed.thick ?? 9) + REST_OF)}.` }; return short.length ? { no: short[0] } : s;
  },
  lay(as, s, on: Record<string, Stand>): Answer {
    const n = (k: string) => num(s, k), id = (x: string) => `${as}.${x}`, list = (k: string) => String(s[k]).split(" ").filter(Boolean), motors = list("motors"), stops = list("stops"), lifts = list("lifts"), top = on.fixed.at.at[2], pose = stand(s, top), long = list("pushes").map((x) => x === "long"), names = String(s.names).split("|"), cuts = n("keep") < LEAD, ride = String(s.rides ?? "").split("|").filter(Boolean), cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));
    const b0 = thing(BOARD), in8 = plug(b0, "in8"), pinsAt = (pin: string, k: number): Port => port(PINS(pin), "plug", { type: "2 of the 8 screws, 2.54 mm", pins: [in8.is.pins.find((p) => p.name === "Gnd")!, in8.is.pins.find((p) => p.name === pin)!] }, [in8.at[0], in8.at[1] + 7.6 - 5.08 * k, in8.at[2]], in8.out, in8.up, { clear: 20 });
    // Its bolts, seen from the board itself.
    const deep = on.fixed.thick ?? 9, legs = (b0.ports.find((p) => p.id === "screws") as Port<"holes">), spots = legs.is.spots.map(([x, y]): [number, number] => [legs.at[0] + x, legs.at[1] + y]), foot = -SPACED - 2 * WIDE - deep, studs: Piece[] = spots.flatMap(([x, y], k) => ([[bolt("M2.5", LONG, "pan"), foot, "bolt"], [washer("M2.5", "wide"), foot, "wide"], [washer("M2.5", "wide"), -SPACED - WIDE, "wide-top"], [TUBE, -SPACED, "spacer"], [washer("M2.5"), PCB, "washer"], [nut("M2.5", "lock"), PCB + FLAT, "nut"]] as [Omit<Piece, "pose">, number, string][]).map(([p, z, what]): Piece => ({ ...p, id: id(`board-${what}-${k + 1}`), pose: { ...HERE, at: [x, y, z] } })));
    const board: Thing = { ...b0, id: id("board"), name: "Motor board", get: CORD, pieces: [...b0.pieces, ...studs], joins: [...(b0.joins ?? []), ...spots.map(([x, y], k): Join => ({ id: `nut-${k + 1}`, how: "nut", holds: [id(`board-bolt-${k + 1}`), b0.pieces[0].id], parts: ["washer", "nut"].map((w) => id(`board-${w}-${k + 1}`)), at: [{ at: [x, y, PCB + FLAT + NUT], out: Z }], undo: "tool", tool: turnsNut(5), size: 5, says: "The four lock nuts on top of the board" }))],
      ports: [...spots.map(([x, y], k) => port(`bolt-${k + 1}`, "pin", { d: 2.5, long: deep, nuts: 8 }, [x, y, -SPACED - WIDE - deep / 2], back(Z), Y)), ...b0.ports.filter((p) => ["motor_x", "motor_y", "power", "servo", "usb", "card"].includes(p.id)), pinsAt("gpio.35", 0), pinsAt("gpio.34", 1)], moves: (_w, me): Board => ({ state: "off", says: "It has no power.", text: "", ends: (p) => me.to(p).map((t) => [t.thing, t.port.id]) }),
      says: [{ title: `Cut the motor${motors.length > 1 ? "s' leads" : "'s lead"}`, first: true, takes: [BARES], text: `${motors.length > 1 ? `The board calls the ${names[0]} X, and the ${names[1]} Y. Each has a lead` : "The motor has a lead"} ${LEAD / 1000} m long, with a small plug on its end. ${cuts ? `Cut the ${motors.length > 1 ? "X motor's " : ""}lead ${n("keep")} mm from the motor, and keep the piece you cut off: it makes the switches' wires longer.${motors.length > 1 ? " Of the Y motor's lead, cut off only the plug." : ""}` : `Cut the plug${motors.length > 1 ? "s" : ""} off.`} Then take 5 mm of the coating off the end of each of its four wires.` }, { title: "Stand the board on its bolts", takes: [REAMS], text: "The four bolts come up from below. Each has a wide washer under the wood and another on top of it. A spacer goes on each, then the board, a small washer and a lock nut. If the board doesn't go on, leave the nuts off, push the bolts to the side they have to go, and drill that hole again a bit wider. Do the nuts up crosswise, until nothing moves, and no more: the board can crack." }, { title: "Lead the wires", last: 1, text: `${ride.length ? `${cap(and(ride.map((x) => `the ${x}`)))} ${ride.length > 1 || /wires$/.test(ride[0]) ? "ride" : "rides"} along with what slides.${s.beside ? ` Bring ${ride.length > 1 ? "them together" : "it"} beside the ${s.beside}, tape ${ride.length > 1 ? "them" : "it"} down there, and let ${ride.length > 1 ? "them hang from there to the board, side by side," : "it hang from there to the board"} in one wide loop.` : ` Let ${ride.length > 1 ? "them hang to the board, side by side," : "it hang to the board"} in one wide loop.`} Tape all the other wires down where they lie, away from the belt${motors.length > 1 ? "s" : ""}. Then push ${motors.length > 1 ? "both carriages into all four corners" : "the carriage from one end to the other"} by hand, with the power off. No wire may pull tight or touch a belt${lifts.length ? ", and none may lie on the paper" : ""}.` : `Tape all the wires down where they lie, away from the belt${motors.length > 1 ? "s" : ""}. Then push the carriage${motors.length > 1 ? "s" : ""} from one end to the other by hand, with the power off: nothing may touch a wire.`}` }, { title: "Before you switch it on", last: 2, text: `Look at the two power wires once more: red under VMot, black under Gnd.${lifts.length ? " There's no pen in its clips yet." : ""} Then plug the supply in. A small light comes on.` }, { title: "Put the program on the board", last: 3, text: "This takes a computer with the Chrome browser, and a USB-C lead that carries data, not one that only charges. The 12 volts have to be on first. Open https://installer.fluidnc.com, press Connect, and pick the port with CP210 in its name. If there isn't one, try another lead first. Choose the newest version, and take Upgrade, not the full install. Then send it the file config.yaml, in place of the one that's on it, and start it again." },
        { title: "See that it read the file", last: 4, text: "In the same page, send $ss and look for the word error. If there's a mistake in the file, the board starts a pretend machine that answers and moves nothing. Then press each switch with a finger: the page shows X or Y while it's pressed." }, { title: "Find the corner", last: 5, text: `Send $H, with a hand on the supply's plug.${lifts.length ? " The servo turns first." : ""} After that ${motors.length > 1 ? "both carriages go to their switches, touch them, back off and touch them" : "the carriage goes to its switch, touches it, backs off and touches it"} once more. If one goes the wrong way, pull the plug out, and swap that motor's black and green wires. If a motor hums and doesn't turn, one of its wires is loose.` },
        { title: "Send it a drawing", last: 9, text: `The board makes its own Wi-Fi, called FluidNC, and its password is 12345678. Join it, open http://192.168.0.1, and send a file there. Change that password before you leave it on: anybody nearby can read it here. A memory card in its slot works too. Set your drawing program to millimetres and to ${n("pace") * 60} mm a minute while it draws. For pen down it has to write G0 Z0 and then G4 P0.2, for pen up G0 Z5 and then G4 P0.1: the G4 lines wait until the pen has got there. The first line of every drawing has to be the first line of square.nc.` }],
      dangers: [...(b0.dangers ?? []), "Pull the supply's plug out before you join or undo any wire. A motor that's joined or undone while it's on can kill the board."] };
    const at = (p: Port): Vec => add(pose.at, turned(pose.turn, p.at)), things: Answer["things"] = [{ thing: board, pose }], mates: Answer["mates"] = [], under = (p: string, says: string) => { const q = board.ports.find((x) => x.id === p)!; return { how: "screw" as const, parts: [], at: [{ at: q.at, out: q.up }], undo: "tool" as const, tool: "screwdrivers" as const, says }; }, push = (p: Port, says: string) => ({ how: "plug" as const, parts: [], at: [{ at: p.at, out: p.out }], undo: "hand" as const, says });
    motors.forEach((m, i) => mates.push({ a: [board.id, PLACES[i].motor], b: [m, "lead"], loose: true, join: under(PLACES[i].motor, `The ${PLACES[i].axis} motor's four wires, in the row of four screws ${i ? "right beside" : "furthest from"} the power's two: black under A1, green under A2, red under B1, blue under B2.`) }));
    // The servo's own lead is short, so it gets a longer one.
    if (lifts[0]) { const q = plug(b0, "servo"), a = at(q), pins = plug(thing("servo-micro"), "lead").is.pins, lead = wire(id("servo-lead"), EXTRA.servo.name, [port("board", "plug", { type: "3 way 2.54 mm socket", pins }, O, back(Z), Y, { clear: 10 }), port("servo", "plug", { type: "3 pins, 2.54 mm", pins }, [0, 0, 60], Z, Y, { clear: 10 })], { bits: run([O, [0, 0, 25], [0, 30, 45], [0, 60, 60]], 1.6, "#2b2d31"), kg: EXTRA.servo.kg, price: EXTRA.servo.price, size: `${EXTRA.servo.long} mm, a plug at one end and a socket at the other`, search: EXTRA.servo.search, from: EXTRA.servo.from }, { says: [{ title: "Lead the servo's wire", text: "Push the servo's plug into the long lead: brown to black, orange to yellow. Tape the two plugs together, so that they can't come apart. The other end goes on the board's three pins, with the black wire at G." }] });
      things.push({ thing: lead, pose: { at: a, turn: HERE.turn } }); mates.push({ a: [board.id, "servo"], b: [lead.id, "board"], join: push(q, "Push the servo's long lead on, with its black wire at G.") }, { a: [lead.id, "servo"], b: [lifts[0], "lead"], loose: true, join: push(plug(thing("servo-micro"), "lead"), "Push the servo's plug into the long lead, brown to black.") }); }
    // A pair of push-on wires for each switch. Where they don't reach, two wires out of the piece that was cut off the first motor's lead go on from there.
    stops.forEach((t, i) => { const p0 = thing(PUSH), tabs = plug(p0, "tabs"), pushed = wire(id(`push-${i}`), `Push-on wires for the ${PLACES[i].axis} switch`, [port("tabs", "plug", tabs.is, O, back(X), Z, { clear: 20 }), port("end", "plug", { type: "two bare wires", pins: plug(p0, "end").is.pins }, [of(PUSH, "length_mm"), 0, 0], X, Z)], { ...p0.pieces[0], bits: run([O, [18, 0, 0], [40, 0, -6]], 1.1, "#a02c22") }, { get: TAPE, says: [{ title: `Wire the ${PLACES[i].axis} switch`, takes: [BARES], text: "Push one wire on the tab marked C and the other on the tab marked NO. The tab marked NC stays empty. If one is loose, nip it gently with pliers. Cut the plug off the other end" + (long[i] ? " and bare 10 mm of each wire." : `, and bare 5 mm of each wire. The one from NO goes under ${PLACES[i].pin} on the board, the one from C under the Gnd next to it. Do both screws up with a small screwdriver, and pull at each wire.`) }] });
      mates.push({ a: [t, "tabs"], b: [pushed.id, "tabs"], join: push(tabs, "Push the two wires on the switch: C and NO.") }); things.push({ thing: pushed, pose: HOME, free: true }); let end: [string, string] = [pushed.id, "end"];
      if (long[i]) { const pins = plug(p0, "end").is.pins, bare = (x: string, p: Vec, out: Vec) => port(x, "plug", { type: "two bare wires", pins }, p, out, Z), more_ = long.indexOf(true) < i, levers = wire(id(`levers-${i}`), more_ ? "Two more lever connectors, out of the same pack" : "Two lever connectors", [bare("a", O, back(X)), bare("b", [20, 0, 0], X)], { bits: [{ s: join(...[-7, 7].map((y) => rod(5, 18, "x", [10, y, 0], 6))), c: "#f0a030" }], kg: EXTRA.levers.kg, price: more_ ? 0 : EXTRA.levers.price, ...(more_ ? { own: true } : {}), size: "for 2 wires each, 0.2 to 4 mm², sold in tens", search: EXTRA.levers.search, from: EXTRA.levers.from }, { name: `Two lever connectors for the ${PLACES[i].axis} switch, out of a pack of ten`, says: [{ title: `Join the ${PLACES[i].axis} switch's wires`, text: `Lift a lever of the connector, push one wire in from each side, and shut it. One connector joins the wire from C to the ${PAIRS[i][0]} one, the other joins the wire from NO to the ${PAIRS[i][1]} one. Pull at each wire: none may come out.` }] });
        const more = wire(id(`more-${i}`), `Longer wires for the ${PLACES[i].axis} switch, ${PAIRS[i][0]} and ${PAIRS[i][1]}`, [bare("a", O, back(X)), bare("b", [LEAD - n("keep"), 0, 0], X)], { bits: run([O, [25, 0, 0], [45, 0, -8]], 1.4, "#2b2d31"), kg: 0.012, price: 0, size: `${LEAD - n("keep")} mm, two of the four wires in the piece cut off the X motor's lead`, own: true }, { says: [{ title: `Lead two wires to the ${PLACES[i].axis} switch`, takes: [BARES], text: `The piece you cut off the X motor's lead has four wires in it. The ${PAIRS[i][0]} one and the ${PAIRS[i][1]} one are for this switch. Bare 5 mm at one end of each, and 10 mm at the other. The 5 mm ends go to the board: ${PAIRS[i][1]} under ${PLACES[i].pin}, ${PAIRS[i][0]} under the Gnd next to it. Do both screws up with a small screwdriver, and pull at each wire.` }] });
        things.push({ thing: levers, pose: HOME, free: true }, { thing: more, pose: HOME, free: true }); mates.push({ a: [pushed.id, "end"], b: [levers.id, "a"], join: { ...push(plug(levers, "a"), "Push the switch's two wires into the lever connectors."), how: "clip" } }, { a: [levers.id, "b"], b: [more.id, "a"], join: { ...push(plug(levers, "b"), "Push the longer wires in on the other side."), how: "clip" } }); end = [more.id, "b"]; }
      mates.push({ a: [board.id, PINS(PLACES[i].pin)], b: end, loose: true, join: under(PINS(PLACES[i].pin), `The ${PLACES[i].axis} switch's wires: ${long[i] ? `${PAIRS[i][0]}, from C, under Gnd, and ${PAIRS[i][1]}, from NO,` : "the one from C under Gnd, the one from NO"} under ${PLACES[i].pin}.`) }); });

    // ---- what the program does ----
    const limit = (i: number): Limits => ({ fast: n(`fast-${i}`), quick: n(`quick-${i}`), steps: (200 * CUTS) / n(`a_turn-${i}`) }), axes = motors.map((_, i) => limit(i)), pen: Limits = { fast: PEN.fast, quick: PEN.quick, steps: PEN.steps }, none: Limits = { fast: 1, quick: 1, steps: 1 };
    const brain: Answer["brain"] = (get) => {
      const has = <T,>(x?: string): T | undefined => { try { return x ? get<T>(x) : undefined; } catch { return undefined; } }, me = get<Board>(board.id), follow = (p: string): string | undefined => { let e = me.ends(p)[0]; for (let k = 0; e && k < 6; k++) { const l = has<Lead>(e[0]); if (!l?.far) return e[0]; const next = l.far(e[1]); if (!next) return undefined; e = next; } return undefined; };
      const turns = PLACES.map((p) => has<Stepper>(follow(p.motor))), pressed = PLACES.map((p) => has<Switch>(follow(PINS(p.pin)))), lifter = has<Lifter>(follow("servo")), from = has<Supply>(follow("power")), way = motors.map((_, i) => n(`way-${i}`)), zero = [0, 0, 0], where: [number, number, number] = [0, 0, 0]; let job: Generator<void, void, number> | undefined, prog: Runner | undefined, frame = 0;
      const count = motors.length, stuck = (says: string) => { me.state = "stuck"; me.says = says; job = undefined; }, tell = () => { for (let i = 0; i < count; i++) turns[i]?.turn((way[i] * (zero[i] + where[i]) * 2 * Math.PI) / n(`a_turn-${i}`)); };
      const wait = function* (t: number): Generator<void, void, number> { while (t > 0) t -= yield; };
      /** All axes at once, each until its switch is pressed, or for so far. One that goes the whole way without a switch has failed. */
      const go = function* (rate: number, far: number[], stop: boolean): Generator<void, boolean, number> { const gone = far.map(() => 0), v = far.map(() => 0), done = far.map((f) => f === 0); while (done.some((x) => !x)) { const dt = yield; for (let i = 0; i < count; i++) { if (done[i]) continue; const left = Math.abs(far[i]) - gone[i], a = n(`quick-${i}`); if (stop && pressed[i]?.pressed()) { done[i] = true; continue; } v[i] = Math.min(rate, v[i] + a * dt, Math.sqrt(2 * a * Math.max(0, left)) + 1e-3); const by = Math.min(left, v[i] * dt); gone[i] += by; where[i] += Math.sign(far[i]) * by; if (gone[i] >= Math.abs(far[i]) - 1e-6) { if (stop) return false; done[i] = true; } } } return true; };
      const home = function* (): Generator<void, void, number> {
        where[2] = PEN.up; /* The board waits 1.1 times as long as the file says the pen takes: https://raw.githubusercontent.com/bdring/FluidNC/main/FluidNC/src/Motors/RcServo.cpp */ yield* wait((1.1 * PEN.up) / PEN.fast); const all = (f: (i: number) => number) => motors.map((_, i) => f(i)); if (pressed.slice(0, count).some((p) => p?.pressed())) yield* go(FEED, all(() => PULL), false);
        if (!(yield* go(SEEK, all((i) => -1.1 * n(`room-${i}`)), true))) return stuck("It went all the way and never felt a switch. Look at that switch and its wires."); yield* wait(REST); yield* go(FEED, all(() => PULL), false); yield* wait(REST);
        if (!(yield* go(FEED, all(() => -1.1 * PULL - 0.5), true))) return stuck("The second time, it didn't feel the switch."); yield* wait(REST); yield* go(FEED, all(() => PULL), false); yield* wait(REST);
        for (let i = 0; i < count; i++) { zero[i] += where[i]; where[i] = 0; } me.state = "ready"; me.says = "It knows where it is."; };
      const draw = function* (): Generator<void, void, number> { prog = runner([axes[0], axes[1] ?? none, pen], [...where]); prog.load(me.text); while (prog.busy()) { const dt = yield; prog.go(dt); const p = prog.at(); for (let i = 0; i < count; i++) if (p[i] < -0.01 || p[i] > n(`room-${i}`) + 0.01) return stuck(`Line ${prog.line()[0]} goes outside what it can reach.`); for (let a = 0; a < 3; a++) where[a] = p[a]; } if (prog.wrong()) return stuck(prog.wrong()!); yield* wait(0.1); me.state = "ready"; me.says = "Done."; };
      return {
        tick: (t, dt) => {
          const fed = !!from && from.volts() >= of(BOARD, "volts_low") - 0.1 && from.volts() <= of(BOARD, "volts_high") && from.amps() >= 1.2; if (!fed) { me.state = "off"; me.says = "It has no power."; for (const m of turns) m?.off(); return; }
          if (me.state === "off") { me.state = "lost"; me.says = "It doesn't know where it is. Send $H."; for (let i = 0; i < count; i++) zero[i] = 0; } if (job && job.next(dt).done) job = undefined; tell(); if (t >= frame) { frame = t + FRAME; if (lifter) lifter.to(n("down") + ((n("up") - n("down")) * Math.max(0, Math.min(PEN.up, where[2]))) / PEN.up); }
        },
        acts: { home: function* () { if (me.state === "off") return; job = home(); job.next(); me.state = "homing"; me.says = "Finding its corner"; while ((me.state as string) === "homing") yield me.says; }, draw: function* () { if (me.state !== "ready") return; job = draw(); job.next(); me.state = "drawing"; me.says = "Drawing"; while ((me.state as string) === "drawing") yield me.says; } },
        hud: () => [["Board", me.says], ...(prog && me.state === "drawing" ? [["Line", prog.line().join(" of ")] as [string, string]] : [])] };
    };
    const g10 = `G10 L2 P1 X${-n("x")} Y${-n("y")} Z0`, near = (k: number) => Math.ceil(n(k ? "y" : "x") + 0.5), far = (k: number) => Math.floor((n(`room-${k}`) + n(k ? "y" : "x") - 0.5) / 10) * 10, [x0, y0, x1, y1] = [near(0) + 3, near(1) + 3, far(0) - 5, far(1) - 5], corner = (x: number, y: number, i: number, j: number) => `G0 X${x + 6 * i} Y${y}\nG0 Z0\nG4 P0.2\nG1 X${x} Y${y} F${n("pace") * 60}\nG1 X${x} Y${y + 6 * j}\nG0 Z5\nG4 P0.1`;
    const square = motors.length > 1 && lifts.length ? [`${g10} (where the paper's corner is)`, "G21 G90", "G0 Z5", corner(x0, y0, 1, 1), corner(x1, y0, -1, 1), corner(x1, y1, -1, -1), corner(x0, y1, 1, -1), `G0 X${x0} Y${y0}`].join("\n") + "\n" : "";
    const volts = finding({ id: `${as}-supply`, name: "Is there enough current for the board?", value: round(draws(motors.length, lifts.length), 2), limit: 3, unit: "A", better: "less", says: `Everything flat out takes about ${round(draws(motors.length, lifts.length), 1)} A at 12 V. The board's maker asks for a supply of 3 A or more.`, how: "The motors' current through their own wire, both halves of each, with a servo and the board's own chips on top, and a fifth lost on the way." });
    const heat: Finding[] = motors.map((m, i) => finding({ id: `${as}-amps-${i}`, name: `The ${PLACES[i].axis} motor's current`, value: round(AMPS * Math.SQRT2, 2), limit: Math.min(1.5 * Math.SQRT2, of(BOARD, "driver_amps_most")), unit: "A", better: "less", says: `The file says ${AMPS} A, and that's ${round(AMPS * Math.SQRT2, 2)} A at the peak. The motor may have 1.5 A in each half all the time, and the board gives up to ${of(BOARD, "driver_amps_most")} A.`, how: "The board's file counts current the way heat does, so the peak is 1.41 times more." }));
    // Whether each lead gets there, and what could go in the wrong way round.
    const reach = (i: number, what: string, have: number, how: string) => finding({ id: `${as}-reach-${i}`, name: `Does the ${what} reach?`, value: n(`far-${i}`), limit: have, unit: "mm", better: "less", says: `It needs ${n(`far-${i}`)} mm with a fifth to spare, and there's ${have} mm of it.`, how }), far1 = "Straight from one end to the other, with the carriages wherever that's the furthest, and a fifth more.", leads: Finding[] = [
      ...motors.map((_, i) => reach(i, `${PLACES[i].axis} motor's lead`, i ? LEAD : n("keep"), far1)), ...stops.map((_, i) => reach(motors.length + i, `${PLACES[i].axis} switch's wire`, of(PUSH, "length_mm") + (long[i] ? LEAD - n("keep") : 0), far1)), ...lifts.map(() => reach(motors.length + stops.length, "servo's long lead", EXTRA.servo.long, "Along the plate to the motor at its end, from there straight to the board, with the carriages wherever that's the furthest, and a fifth more."))];
    const looks: Finding[] = [["power", "the power wires", "Nothing stops the two power wires from going in the wrong way round, and then the board is dead as soon as it gets power. Red goes under VMot, black under Gnd."] as const, ...lifts.map(() => ["servo", "the servo's plug", "The servo's plug also goes on the wrong way round. Plus is in the middle, so plus and minus don't get swapped, but the servo won't move and a small pin of the board has to carry its current. Pull the supply's plug out and turn it round: black goes at G."] as const)].map(([k, what, says]) => finding({ id: `${as}-look-${k}`, piece: k === "servo" ? id("servo-lead") : board.id, name: `It also goes in wrong: ${what}`, value: 2, limit: 1, unit: "ways", better: "less", advice: true, says, how: "Nothing in the shape of these two stops you." }));
    return { things, mates, members: [{ id: on.fixed.member, name: "Base", holds: spots.map((_, k) => ({ port: [board.id, `bolt-${k + 1}`] as [string, string] })) }], gives: { [as]: { member: on.fixed.member, at: { at: add(pose.at, [0, 0, top - pose.at[2]]), turn: HOME.turn } } }, brain, checks: [volts, ...heat, ...leads, ...looks],
      acts: [{ id: "home", name: "Find the corner", says: "Goes to its switches, so that it knows where it is." }, { id: "draw", name: "Draw", says: "Draws what was sent to it." }],
      files: [{ name: "config.yaml", last: 3, text: config(s, motors.length, !!lifts.length), says: "This tells the board which motors, switches and servo it has, how far they go and how fast. Put it on the board in place of the one it came with. The one it came with uses pins 34 and 35 for something else." }, ...(square ? [{ name: "square.nc", last: 10, text: square, says: `This draws four corners, ${x1 - x0} × ${y1 - y0} mm. Draw it before anything else, to see whether the two rails are square to each other. Lay a strip of paper from the first corner to the one across, prick a hole at both ends with a pin, and lay the strip on the other two corners. If the holes don't fall on the corners, loosen all the screws that hold the big plate on its carriages, just enough that it can turn a little. Tap its far end a little towards the side where the strip was too long. Do the screws up and draw it again, until the strip fits both ways.` }] : [])],
      says: [`One board runs ${motors.length > 1 ? "both motors" : "the motor"}${lifts.length ? " and the servo" : ""}. It has a web page of its own, so nothing has to be put on your computer to use it.`] };
  },
  // Every wire that ends at the board, followed to what's at its other end: is it meant to go there, is it the same voltage, and may that many amps go through it?
  checks(d): Finding[] {
    const by = new Map(d.things.map((t) => [t.thing.id, t.thing])), kind = (p: Pin) => p.net?.split(" ")[0], wrong: string[] = [], right = new Map<string, string[]>();
    for (const board of [...by.values()].filter((t) => t.pieces[0]?.id === BOARD)) for (const p of plugs(board)) { if (!d.mates.some((m) => [m.a, m.b].some((q) => q[0] === board.id && q[1] === p.id))) continue; for (const x of p.is.pins) {
      if (!kind(x)) continue; let at: [string, string] = [board.id, p.id], y: Pin | undefined, t: Thing | undefined; for (let k = 0; k < 8; k++) { const m = d.mates.find((q) => [q.a, q.b].some((r) => r[0] === at[0] && r[1] === at[1])), to = m && (m.a[0] === at[0] && m.a[1] === at[1] ? m.b : m.a); t = to && by.get(to[0]); y = t && plug(t, to![1])?.is.pins.find((q) => kind(q) === kind(x)); if (!t || !y) break; const on = t.pieces[0].soft ? plugs(t).find((q) => q.id !== to![1]) : undefined; if (!on) break; at = [t.id, on.id]; }
      // A motor may have more than the board lets through. Anything else gets what the end that feeds it can give.
      if (!t || !y) { wrong.push(`${x.name} goes nowhere.`); continue; } const [takes, may] = /^[AB]/.test(kind(x)!) || kind(x) === "12" || (kind(x) === "ground" && p.id === "power") ? [x.amps ?? 0, y.amps ?? Infinity] : [y.amps ?? 0, x.amps ?? Infinity];
      if (Math.abs((x.volts ?? 0) - (y.volts ?? 0)) > 0.5) wrong.push(`${x.name} is for ${x.volts} V, and it gets ${y.volts}.`); else if (takes > may) wrong.push(`${takes} A go through ${x.name}, and ${may} is the most.`); else right.set(t.name, [...(right.get(t.name) ?? []), `${y.name} to ${x.name}`]); } }
    return right.size || wrong.length ? [finding({ id: "board-wires", name: "Does every wire get to the right screw?", value: wrong.length, limit: 0.5, unit: "wrong", better: "less", says: wrong.length ? wrong.join(" ") : [...right].map(([t, l]) => `${t}: ${l.join(", ")}.`).join(" "), how: "Each wire followed from the board to what's at its other end, with the volts and amps on the makers' own pages." })] : [];
  } };
type Pin = Port<"plug">["is"]["pins"][number];
/** Where the board stands: turned round, so that its motor screws face the machine. Its spacers and washers keep it off what it stands on. */
const stand = (s: Sizes, top: number) => ({ at: [num(s, "at"), num(s, "back"), top + SPACED + WIDE] as Vec, turn: facing(Z, back(Y)) });
/** What it takes out of a 12 V supply, A. Both halves of a motor carry their current through 2.3 Ω all the time, and the board's own chips and its radio take 2 W. */
const draws = (motors: number, servos: number) => (motors * 2 * AMPS * AMPS * 2.3 + servos * 5 * 0.36 + 2) / 0.8 / 12;
/** How long each lead has to be, mm. */
function plan(so: Some, s: Sizes, top: number): { motors: { id: string; need: number }[]; stops: { id: string; need: number }[]; lift?: { id: string; need: number } } {
  const pose = stand(s, top), b0 = thing(BOARD), place = (p: string) => add(pose.at, turned(pose.turn, plug(b0, p).at)), slides = slidesTo(so), spot = (t: string, p: string) => spotOf(so as Draft, [t, p]).at, list = (k: string) => String(s[k]).split(" ").filter(Boolean), motors = list("motors"), one = (t: string, p: string, to: string) => ({ id: t, need: furthest(spot(t, p), slides(t), place(to), []) * SPARE });
  // The pen's lead goes along the plate it slides on, to the motor at the end, and only from there to the board.
  const lift = list("lifts")[0], last = lift && motors.at(-1)!; return { motors: motors.map((m, i) => one(m, "lead", PLACES[i].motor)), stops: list("stops").map((t) => one(t, "tabs", "in8")), ...(lift ? { lift: { id: lift, need: slides(lift).length > slides(last).length ? (furthest(spot(lift, "lead"), slides(lift), spot(last, "lead"), slides(last)) + furthest(spot(last, "lead"), slides(last), place("servo"), [])) * SPARE : one(lift, "lead", "servo").need } } : {}) };
}
/** The board's own settings. Written after its maker's file for this board, and the program's own list of what may be in it: http://wiki.fluidnc.com/en/hardware/official/TMC2209_Pen_Laser_V2 and http://wiki.fluidnc.com/en/config/overview. The servo's first pulse is for pen down and its second for pen up, and it's allowed that the first is the longer one: that's how a servo is made to turn the other way, https://raw.githubusercontent.com/bdring/FluidNC/main/FluidNC/src/Motors/RcServo.cpp. */
function config(s: Sizes, motors: number, pen: boolean): string {
  const n = (k: string) => num(s, k), a = (i: number) => { const p = PLACES[i]; return `  ${p.axis.toLowerCase()}:
    steps_per_mm: ${round((200 * CUTS) / n(`a_turn-${i}`), 3)}
    max_rate_mm_per_min: ${Math.round(n(`fast-${i}`) * 60)}
    acceleration_mm_per_sec2: ${Math.round(n(`quick-${i}`))}
    max_travel_mm: ${n(`room-${i}`)}
    soft_limits: true
    homing:
      cycle: 2
      positive_direction: false
      mpos_mm: 0
      feed_mm_per_min: ${FEED * 60}
      seek_mm_per_min: ${SEEK * 60}
      settle_ms: ${REST * 1000}
      seek_scaler: 1.1
      feed_scaler: 1.1
    motor0:
      limit_neg_pin: ${p.pin}:low
      pulloff_mm: ${PULL}
      tmc_2209:
        uart_num: 1
        addr: ${i}
        r_sense_ohms: ${of(BOARD, "sense_ohms").toFixed(3)}
        run_amps: ${AMPS.toFixed(1)}
        hold_amps: 0.5
        homing_amps: ${AMPS.toFixed(1)}
        microsteps: ${CUTS}
        run_mode: StealthChop
        homing_mode: StealthChop
        use_enable: false
        direction_pin: ${p.dir}
        step_pin: ${p.step}
`; }, us = (deg: number) => Math.round(n("middle") + deg * n("per"));
  return `name: "Two motors and a pen"
board: "FluidNC Pen/Laser 2209 V2"
stepping:
  engine: RMT
  idle_ms: 255
  dir_delay_us: 1
  pulse_us: 2
  disable_delay_us: 0
start:
  must_home: true
uart1:
  txd_pin: gpio.17
  rxd_pin: gpio.16
  rts_pin: NO_PIN
  cts_pin: NO_PIN
  baud: 115200
  mode: 8N1
axes:
  shared_stepper_disable_pin: gpio.13:high
${Array.from({ length: motors }, (_, i) => a(i)).join("")}${pen ? `  z:
    steps_per_mm: ${PEN.steps}
    max_rate_mm_per_min: ${PEN.fast * 60}
    acceleration_mm_per_sec2: ${PEN.quick}
    max_travel_mm: ${PEN.up}
    soft_limits: true
    homing:
      cycle: 1
      positive_direction: true
      mpos_mm: ${PEN.up}
    motor0:
      rc_servo:
        pwm_hz: 50
        output_pin: gpio.21
        min_pulse_us: ${us(n("down"))}
        max_pulse_us: ${us(n("up"))}
` : ""}spi:
  miso_pin: gpio.19
  mosi_pin: gpio.23
  sck_pin: gpio.18
sdcard:
  cs_pin: gpio.5
  card_detect_pin: NO_PIN
`;
}
