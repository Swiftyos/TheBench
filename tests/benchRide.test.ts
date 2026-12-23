// The machines in blocks/ride.ts, boat.ts, post.ts and worn.ts: their sums against known answers, each one plain, loaded up and at both ends of its settings, and each one doing its job in the simulator.
import { describe, expect, it } from "vitest";
import { clashes, crowded, recorded, shattered } from "../src/bench/lab/clash";
import { fits } from "../src/bench/lab/stack";
import { strength } from "../src/bench/lab/strength";
import { arms, crush, settles, skin, survives, waves } from "../src/bench/machine/blocks/boat";
import { type Answers, compose, construct } from "../src/bench/machine/blocks/compose";
import type { Extra, SortId } from "../src/bench/machine/blocks/interview";
import { type Kit, setPins } from "../src/bench/machine/blocks/kit";
import { airMass, beam, BETZ, blow, carve, cupFactor, cupTwist, ideal, MEASURED, often, rotor, sunAt, yearOf } from "../src/bench/machine/blocks/post";
import { G, give, type Rig, sizeRig, type Spin, TUBES } from "../src/bench/machine/blocks/ride";
import { bare, coilFor, hipFor, legAt, middleOf, wireBreaks } from "../src/bench/machine/blocks/worn";
import type { Set } from "../src/bench/machine/family";
import { SCREWS } from "../src/bench/machine/fasten";
import { type Built, cost } from "../src/bench/machine/model";
import type { Sim } from "../src/bench/machine/play";
import { Rays, square } from "../src/bench/machine/rays";
import type { Solid } from "../src/bench/machine/solid";
import { add, euler, type Mat, mul, times, turned, type Vec } from "../src/bench/sim/engine";
import { study } from "../src/bench/studio/study";
import { faults, play, tools } from "./machineKit";
const DEG = 180 / Math.PI;

setPins(true); // Every machine here is built with its screws, bolts and nuts in.
type Way = { ask: string; sort: SortId; way: string; extras: Extra[]; small: Set; big: Set; /** Lightest and heaviest it may come out, without the person, kg. */ kg: [number, number] };
type Whole = Built & { kit: Kit }; type Mat4 = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
const ride: Extra[] = ["lights", "screen", "speaker", "tray", "gps", "solar"], boat: Extra[] = ["camera", "winch", "gps", "lights", "remote", "solar", "tray"], post: Extra[] = ["wind", "rain", "weather", "screen", "solar", "lights", "camera"], body: Extra[] = ["buttons", "lights", "screen"];
const WAYS: Record<string, Way> = {
  kart: { ask: "a go-kart", sort: "ride", way: "kart", extras: ride, small: { "body.tall": 1050, "body.rider": 20, "body.speed": 8 }, big: { "body.tall": 2000, "body.rider": 130, "body.speed": 65 }, kg: [50, 100] },
  bicycle: { ask: "make my bike electric", sort: "ride", way: "bicycle", extras: ride, small: { "body.tall": 1350, "body.rider": 35, "body.wheel": 20, "body.bike": 8, "body.range": 10, "body.speed": 15 }, big: { "body.tall": 2000, "body.rider": 130, "body.wheel": 29, "body.bike": 28, "body.range": 100, "body.watts": 750, "body.speed": 45 }, kg: [6, 24] },
  scooter: { ask: "an electric scooter", sort: "ride", way: "scooter", extras: ride, small: { "body.tall": 1200, "body.rider": 30, "body.speed": 8, "body.range": 5, "body.wheel": 8 }, big: { "body.tall": 2000, "body.rider": 125, "body.speed": 40, "body.range": 60, "body.wheel": 14 }, kg: [12, 42] },
  skateboard: { ask: "an electric skateboard", sort: "ride", way: "skateboard", extras: ride, small: { "body.tall": 1100, "body.rider": 25, "body.speed": 8, "body.range": 3, "body.long": 750, "body.wheel": 97 }, big: { "body.tall": 2000, "body.rider": 120, "body.speed": 40, "body.range": 18, "body.long": 1200, "body.wheel": 150 }, kg: [6, 21] },
  boat: { ask: "a radio controlled boat", sort: "boat", way: "boat", extras: boat, small: { "body.long": 400, "body.speed": 2 }, big: { "body.long": 2000, "body.speed": 10 }, kg: [0.9, 24] },
  "two hulls": { ask: "a catamaran that carries a camera", sort: "boat", way: "two hulls", extras: boat, small: { "body.long": 600, "body.speed": 2 }, big: { "body.long": 2400, "body.speed": 14 }, kg: [2, 40] },
  submarine: { ask: "a little submarine", sort: "boat", way: "submarine", extras: boat, small: { "body.deep": 1, "body.speed": 1 }, big: { "body.deep": 40, "body.speed": 5.5 }, kg: [5, 12] },
  sensors: { ask: "a weather station with wind and rain", sort: "station", way: "sensors", extras: post, small: { "body.tall": 1200 }, big: { "body.tall": 9000 }, kg: [6, 90] },
  "wind turbine": { ask: "a small wind turbine", sort: "station", way: "wind turbine", extras: post, small: { "body.tall": 1200, "wind-rotor.span": 500, "wind-rotor.site": 3 }, big: { "body.tall": 9000, "wind-rotor.span": 2500, "wind-rotor.site": 8 }, kg: [8, 200] },
  "solar tracker": { ask: "a solar panel that follows the sun", sort: "station", way: "solar tracker", extras: post, small: { "sun-tracker.watts": 10, "sun-tracker.axes": "one", "sun-tracker.lat": 0 }, big: { "sun-tracker.watts": 300, "sun-tracker.axes": "two", "sun-tracker.lat": 66 }, kg: [8, 160] },
  elbow: { ask: "something that helps my arm lift", sort: "worn", way: "arm", extras: body, small: { "body.tall": 1200, "body.rider": 25, "body.load": 1, "body.help": 30 }, big: { "body.tall": 2000, "body.rider": 130, "body.load": 15, "body.help": 60 }, kg: [1.2, 3.5] },
  knees: { ask: "something that helps me up the stairs", sort: "worn", way: "leg", extras: body, small: { "body.tall": 1200, "body.rider": 25, "body.help": 40 }, big: { "body.tall": 2000, "body.rider": 130, "body.help": 40 }, kg: [2.5, 7.5] },
  back: { ask: "a frame that helps my back when I lift", sort: "worn", way: "back", extras: body, small: { "body.tall": 1200, "body.rider": 25, "body.load": 3, "body.help": 25 }, big: { "body.tall": 2000, "body.rider": 130, "body.load": 30, "body.help": 40 }, kg: [2, 9.5] },
};
const RIDES = ["kart", "bicycle", "scooter", "skateboard"], BOATS = ["boat", "two hulls", "submarine"], POSTS = ["sensors", "wind turbine", "solar tracker"], BRACES = ["elbow", "knees", "back"];
const build = async (w: string, extras: Extra[] = [], tune: Set = {}, more: object = {}): Promise<Whole> => { const { k, e } = await tools(), { ask, sort, way } = WAYS[w]; return construct(k, e, compose({ ask, name: "Test", sort, way, extras, look: { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, tune, ...more } as Answers)) as Whole; };
const fact = (b: Built, id: string) => { const f = b.m.facts.find((x) => x.id === id); if (!f) throw new Error(`No fact called ${id}`); return f.value; };

/** Parts that touch nothing that leads to the rest, parts drawn into each other, and screens, cameras, buttons and solar panels with something in front of them. A person's own things and the kit's own packing aren't this file's business. */
async function fit(b: Whole) {
  const { Manifold, Mesh } = (await tools()).k.m, all = b.m.items.map((it, n) => { const l = b.rest[it.link], R = times(l.turn, euler(it.turn)), at = add(l.at, turned(l.turn, it.at)), T = [R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, at[0], at[1], at[2], 1] as Mat4, parts = b.shapes[n].map((s) => new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles }))), m = (parts.length > 1 ? Manifold.union(parts) : parts[0]).transform(T); return { it, m, T, q: m.boundingBox() }; });
  // Meant to share room: a chain and its teeth, a cable and what it plugs into, and anything soft. Screws, bolts and nuts are looked at more closely in `held`.
  const kits = /^(body|lid|trim|shelf|screen-frame|display|ledstrip|switch|liion|lfp|tray-post|tray|spool|rod-tip|gm-|winch|mug|crate|speaker|gps|screw|esp32|pico|esc|vesc|mppt|buck|bms|cam)/, mates: [RegExp, RegExp][] = [[/^chain/, /^sprocket/], [/^cable/, /^(loom|charger|solar)/]], soft = /lining|strap|pad|belt|bag|lumbar|panel|^(bolt|screw|nut|washer|insert)-/, near: number[][] = all.map(() => []), inside: string[] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], c = all[j]; if ([0, 1, 2].some((x) => a.q.min[x] > c.q.max[x] + 1.1 || c.q.min[x] > a.q.max[x] + 1.1)) continue; const both = Manifold.intersection([a.m, c.m]), v = both.volume(); if (v < 0.5 && a.m.minGap(c.m, 1.1) > 1.05) continue; near[i].push(j); near[j].push(i);
    const [s, t] = [a.it.type, c.it.type]; if (v > 250 && (2 * v) / both.surfaceArea() > 0.3 && !a.it.own && !c.it.own && !(kits.test(s) && kits.test(t)) && !mates.some(([x, y]) => (x.test(s) && y.test(t)) || (x.test(t) && y.test(s))) && !soft.test(s) && !soft.test(t)) inside.push(`${a.it.key} in ${c.it.key}: ${Math.round(v)} mm³`);
  }
  const hidden: string[] = [], head = all.filter((a) => a.it.own).sort((x, y) => y.q.max[2] - x.q.max[2])[0], tall = Number(b.kit.sets.body?.tall ?? 0), crown = head && tall > 1000 ? head.m.trimByPlane([0, 0, 1], head.q.max[2] - 0.13 * tall).boundingBox() : undefined;
  all.forEach((a, n) => {
    if (!/^(display|cam-|solar-|button)/.test(a.it.type) || /cable/.test(a.it.type)) return; const { lo, hi } = b.bulk[n], mid = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), cam = a.it.type.startsWith("cam-"), /* A camera looks out along its own x through a lens 6 mm across, and the rest face along their own z. */ size: Vec = cam ? [120, 8, 8] : [(hi[0] - lo[0]) * 0.8, (hi[1] - lo[1]) * 0.8, 120], out = Manifold.cube(size, true).translate(cam ? [hi[0] + 60.5, mid[1], mid[2]] : [mid[0], mid[1], hi[2] + 60.5]).transform(a.T);
    for (const c of all) if (c !== a && !c.it.own && c.it.type !== "dome") { const share = Manifold.intersection([out, c.m]).volume() / (size[0] * size[1] * size[2]); if (share > 0.03) hidden.push(`${a.it.key} behind ${c.it.key}: ${Math.round(share * 100)}%`); } out.delete();
    // A screen has to face whoever is wearing or riding it.
    if (crown && a.it.type.startsWith("display")) { const face = [a.T[8], a.T[9], a.T[10]], to = [0, 1, 2].map((i) => (crown.min[i] + crown.max[i]) / 2 - (a.q.min[i] + a.q.max[i]) / 2), turn = (Math.acos((face[0] * to[0] + face[1] * to[1] + face[2] * to[2]) / Math.hypot(...to)) * 180) / Math.PI; if (turn > 70) hidden.push(`${a.it.key} is turned ${Math.round(turn)}° away from whoever reads it`); }
  });
  const seen = all.map(() => false), groups: string[][] = []; all.forEach((_, i) => { if (seen[i]) return; const g = [i]; seen[i] = true; for (const x of g) for (const j of near[x]) if (!seen[j]) { seen[j] = true; g.push(j); } groups.push(g.map((x) => all[x].it.type)); }); for (const a of all) a.m.delete(); groups.sort((x, y) => y.length - x.length); return { groups, inside, hidden };
}
/** Everything about it that a person can read. */
const words = (b: Whole): string[] => [...b.m.items.flatMap((i) => [i.name, i.note ?? "", i.size ?? ""]), ...b.m.notes.flatMap((n) => [n.title, n.detail]), ...b.m.steps.flatMap((s) => [s.title, s.text]), ...b.m.extras.flatMap((x) => [x.name, x.why]), ...b.m.facts.map((f) => f.label), ...b.m.tests.flatMap((t) => [t.name, t.says]), ...b.kit.why.flatMap((w) => [w.what, w.pick, w.because]), ...b.m.play.skills.flatMap((s) => [s.name, s.says])];
/** A shared drawing slip: the bench cuts a cone for a wood screw's head and draws the head itself as a cylinder, so its edge sits inside the cone's wall. The real screw fits. */
const headSlip = /3\.5 × \d+ mm wood screw is drawn up to 0\.\d mm into solid/;

/** What has to be on the shopping list for each thing on the wiring list. */
const WIRED: [RegExp, RegExp][] = [[/emergency stop/, /^estop/], [/VESC \d+ A/, /^vesc-/], [/sine wave/, /^hub-controller/], [/^(left |right )?motor, /, /^(motor-|pod-|disc-|wheel-hub-)/], [/RS-485 board/, /^max3485/], [/mini step-down/, /^buck-mini/], [/^ESP32/, /^esp32/], [/level shifter/, /^ahct125/], [/disc generator/, /^generator/], [/solar panel$/, /^solar-/], [/BNO085/, /^bno085/], [/^south marker/, /^hall/], [/^turn counter/, /^worm/], [/MCP2515/, /^i2c-can/], [/(elbow|knee) motor/, /^mover-/], [/^throttle pedal/, /^hall-pedal/], [/^thumb throttle/, /^thumb-throttle/], [/^pedal sensor/, /^pedal-sensor/], [/^brake (pedal|lever) switch/, /^lever-switch/], [/(left|right) brake switch/, /^brake-lever/], [/^seat switch/, /^seat-mat/], [/receiver/, /^rx/], [/ ESC\b/, /^esc-/], [/rudder servo/, /^servo-/], [/'s motor/, /^thruster/], [/^propeller motor/, /^(motor|thruster)-/], [/MPU-6050/, /^mpu6050/], [/MS5837/, /^depth-sensor/], [/^leak/, /^leak/], [/RS-485/, /^usb-485/], [/Pi camera/, /^cam-pi/], [/^(cup counter|rain counter|blade speed)/, /^hall/], [/AS5600/, /^as5600/], [/BME280/, /^bme280/], [/relay/, /^brake-relay/], [/^battery volts/, /^volts/], [/MPPT/, /^(charger|mppt)/], [/BTS7960/, /^bts7960/], [/^turning motor/, /^worm/], [/ram, /, /^actuator/], [/DS3231/, /^ds3231/], [/MyoWare/, /^myoware/], [/heel pad/, /^fsr/], [/^GPS/, /^gps/], [/speaker/, /^speaker/], [/screen/, /^display/], [/[Ll]ight|lamp/, /^(ledstrip|led|lamp)/], [/button/, /^button/], [/winch/, /^(gm-|winch)/]];

/** What a wire of each gauge carries inside a box, in amps, by the kit's own table. */
const CARRIES: Record<number, number> = { 22: 7, 20: 11, 18: 16, 16: 22, 14: 32, 12: 41, 10: 55, 8: 73, 6: 101 };
/** The drawn circuit as a whole: no wire with one end, no motor without a driver, no speed controller without the battery, and a fuse and battery wires that stand what the motors take and what the sun and wind put in. */
function wired(b: Whole, says: string) {
  const all = b.m.comps, nets = new Map<string, string[]>(), shares = (a: (typeof all)[number], c: (typeof all)[number]) => a !== c && a.pins.some((p) => p.net && !/^(GND|V)/.test(p.net) && c.pins.some((q) => q.net === p.net)); for (const c of all) for (const p of c.pins) if (p.net) nets.set(p.net, [...(nets.get(p.net) ?? []), `${c.ref} ${p.name}`]);
  expect([...nets].filter(([n, ends]) => ends.length < 2 && !/^\d+V/.test(n)).map(([n, ends]) => `${n} only goes to ${ends[0]}`), says).toEqual([]);
  for (const c of all) { if (c.kind === "M3") expect(all.some((x) => shares(c, x)), `${says}: nothing drives the ${c.value}`).toBe(true); if (/speed controller|\bESC\b|own driver/.test(c.value)) { expect(c.pins.find((p) => /^(BAT\+|V\+)$/.test(p.name))?.net, `${says}: ${c.value}`).toBe("VSW"); expect(all.some((x) => x.kind === "M3" && shares(c, x)), `${says}: ${c.value} drives nothing`).toBe(true); } }
  const wires = b.m.wiring, fuse = wires?.fuse ?? 0; if (!wires?.awg || !fuse) return; const held = all.filter((c) => c.kind === "M3").reduce((a, c) => a + Number(/held to ([\d.]+) A/.exec(c.value)?.[1] ?? 0), 0), fill = b.kit.gear.fill as { sun: number; wind: number } | undefined, goes = fill ? fill.sun + fill.wind : 0, what = `${says}, ${fuse} A fuse on ${wires.awg} gauge`;
  expect(CARRIES[wires.awg], what).toBeGreaterThanOrEqual(fuse); /* A brace pushes for a second or two, and a fuse rides through a third too much for that long. Anything else may run flat out for minutes. */ expect(all.some((c) => /own driver/.test(c.value)) ? held / 1.3 : (held * 0.8) / 0.75, `${what}, motors ${held} A`).toBeLessThanOrEqual(fuse); if (goes > 1.3) { expect(goes * 1.2, `${what}, ${goes} A going in`).toBeLessThanOrEqual(fuse); expect(goes, what).toBeLessThanOrEqual(b.m.packs[0].ah * 0.67); }
}
/** Where the straight round pieces of a shape are: a screw's shank among them. */
const rods = (s: Solid, R: Mat, t: Vec): { at: Vec; to: Vec; r: number; len: number }[] => { const at = s.at ? add(t, turned(R, s.at)) : t, M = s.turn ? times(R, euler(s.turn)) : R; return s.k === "rod" ? [{ at, to: turned(M, [0, 0, 1]), r: s.r, len: s.len }] : s.k === "join" ? s.of.flatMap((x) => rods(x, M, at)) : s.k === "cut" && s.of[0] ? rods(s.of[0], M, at) : []; };
/** Screws with too little round them: in every made part a screw goes through, it looks at a ring as wide again as the screw, and seven tenths of that has to be solid. */
function edgy(b: Whole): string[] {
  const all = b.m.items, rays = new Rays(b), out = new Set<string>(), body = b.m.links.map((_, i) => { let q = i; while (b.m.links[q].joint === "fixed" && b.m.links[q].parent >= 0) q = b.m.links[q].parent; return q; });
  all.forEach((it, i) => { if (!/^(screw|bolt)/.test(it.type) || it.own) return; for (const x of it.bits) for (const q of rods(x.s, rays.at[i].R, rays.at[i].t)) { if (q.r > 5.2 || q.len < q.r * 2.6) continue; const o = add(q.at, mul(q.to, -q.len / 2)), [u, v] = square(q.to), solid = (p: number, r: number) => { let n = 0; for (let a = 0; a < 24; a++) { const w = (a * Math.PI) / 12 + 0.03; if (rays.through(p, add(o, add(mul(u, r * Math.cos(w)), mul(v, r * Math.sin(w)))), q.to).some(([from, to]) => Math.min(to, q.len) - Math.max(from, 0) > 0.8)) n++; } return n / 24; };
    for (const p of rays.near(o, q.to, 0, q.len, q.r + 1, (n) => n === i || SCREWS.test(all[n].type) || all[n].how === "buy" || !!all[n].own || body[all[n].link] !== body[it.link])) if (Math.max(solid(p, q.r + 0.35), solid(p, q.r + 0.7)) > 0.25 && solid(p, q.r * 2.05 + 0.25) < 0.7) out.add(`${it.key} near the edge of ${all[p].key}`); } });
  return [...out];
}
/** Every part is held by something, no two parts are drawn in the same place, and everything that's made is in one piece. The bolts these machines draw for themselves need real holes too: a thread cut into metal is about a quarter of a millimetre deep, so that much is allowed. */
async function held(b: Whole, says: string) {
  const { k } = await tools(), all = b.m.items, name = (i: number) => all[i].key; expect((b.m.slack ?? []).map((s) => `${name(s.i)}: ${s.why}`), `${says}: nothing holds it`).toEqual([]); expect(shattered(k, b).map((l) => `${name(l.i)}, ${l.bits.length} loose bits`), `${says}: in pieces`).toEqual([]);
  expect(edgy(b), says).toEqual([]); const mine = new Set(all.filter((i) => /^(bolt|screw|nut|washer)/.test(i.type) && !i.through)); for (const i of mine) i.through = []; /* a thread is 0.54 of its pitch deep, and that's how far a bolt is drawn into the hole it's cut in */ const thread = (i: (typeof all)[number]) => Math.max(0.35, 0.54 * ({ 4: 0.7, 5: 0.8, 6: 1, 8: 1.25 }[Number(/-m(\d)/.exec(i.type)?.[1])] ?? 0)); expect(crowded(k, b).filter((h) => { const bolts = [all[h.a], all[h.b]].filter((i) => mine.has(i)); return !bolts.length || h.deep > Math.max(...bolts.map(thread)); }).map((h) => `${name(h.a)} in ${name(h.b)}, ${Math.round(h.mm3)} mm³, ${h.deep.toFixed(2)} mm deep`), `${says}: in the same place`).toEqual([]); for (const i of mine) delete i.through;
}
async function sound(b: Whole, w: string, says: string) {
  const { k, e } = await tools(); await held(b, says); expect(b.m.notes.filter((n) => n.level === "stop" || /needs? more hold/.test(n.title)).map((n) => n.title), says).toEqual([]); for (const f of b.m.facts) expect(Number.isFinite(f.value), `${says}: ${f.label}`).toBe(true); expect(cost(b), says).toBeGreaterThan(50);
  for (const x of words(b)) expect(x, says).not.toMatch(/\d\.\d{4,}|NaN|undefined|Infinity|\[object|null|!| {2,}|—|\b(simply|easily|powerful|robust)\b/);
  const bought = b.m.items.filter((i) => !i.own).map((i) => i.type); for (const c of b.m.comps) for (const [wire, part] of WIRED) if (wire.test(c.value) && c.kind !== "battery") { expect(bought.some((t) => part.test(t)), `${says}: "${c.value}" is wired up but not on the shopping list`).toBe(true); break; }
  const kg = b.kg - b.m.items.reduce((a, i, n) => a + (i.own ? b.bulk[n].kg : 0), 0); expect(kg, `${says}, kg`).toBeGreaterThan(WAYS[w].kg[0]); expect(kg, `${says}, kg`).toBeLessThan(WAYS[w].kg[1]);
  const { groups, inside, hidden } = await fit(b); expect(inside, says).toEqual([]); expect(hidden, says).toEqual([]); expect(groups.slice(w === "submarine" ? 2 : 1), `${says}: loose`).toEqual([]); if (w === "submarine") expect(groups[1], says).toContain("float"); // which is on the surface, at the other end of the tether
  expect([...strength(e, b), ...b.m.tests.flatMap((t) => (t.kind === "warm" ? study(e, b, t.id).findings : []))].filter((f) => !f.ok).map((f) => `${f.name}: ${f.says}`), says).toEqual([]); expect(faults(b), says).toEqual([]); wired(b, says);
  expect(fits(b).filter((f) => !f.ok && !headSlip.test(f.says)).map((f) => `${f.name}: ${f.says}`), says).toEqual([]); expect(clashes(k, b, recorded(e, b)).filter((f) => !f.ok).map((f) => `${f.name}: ${f.says}`), says).toEqual([]);
}
/** Does some jobs to the end and gives back the last thing it said, looking at it as it goes. */
const heard = (s: Sim, jobs: object[], most: number, each: () => void = () => {}) => { s.run(jobs as never); let last = ""; const end = s.w.t + most; while (s.left && s.w.t < end && !s.broke) { s.go(0.05); if (s.doing) last = s.doing; each(); } expect(s.broke).toBeFalsy(); expect(s.left, `still at it: ${last}`).toBe(0); return last; };
const nums = (x: string) => (x.match(/-?\d+(\.\d+)?/g) ?? []).map(Number), upright = (s: Sim, link = 0) => s.w.turn(link)[8], shown = (s: Sim, what: string) => s.brain.hud!().find(([a]) => a === what)?.[1] ?? "";
const titles = (b: Whole, level: string) => b.m.notes.filter((n) => n.level === level).map((n) => n.title), log = (b: Whole, what: string) => b.kit.why.filter((w) => w.what === what).map((w) => `${w.pick}. ${w.because}`).join(" ");

describe("sums", () => {
  it("wave drag matches the table published for the Wigley hull", () => {
    // Table 3 of arxiv.org/pdf/2610.14027: a hull ten times as long as it is wide and sixteen times as long as it is deep, by speed over the square root of length and gravity.
    const L = 1, B = 0.1, T = 0.0625, nx = 160, nz = 40, half = (x: number, z: number) => (B / 2) * (1 - ((2 * x) / L) ** 2) * (1 - (z / T) ** 2), y = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz }, (_, j) => half(-L / 2 + (i * L) / nx, ((j + 0.5) * T) / nz)));
    let wet = 0; const N = 300; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -L / 2 + ((i + 0.5) * L) / N, z = ((j + 0.5) * T) / N, a = ((-4 * B * x) / L ** 2) * (1 - (z / T) ** 2), b = (-B * z * (1 - ((2 * x) / L) ** 2)) / T ** 2; wet += 2 * Math.hypot(1, a, b) * (L / N) * (T / N); }
    for (const [fn, want] of [[0.25, 1.064], [0.267, 0.976], [0.289, 1.987], [0.316, 1.831], [0.354, 1.284], [0.408, 3.03], [0.45, 4.154]]) { const v = fn * Math.sqrt(G * L); expect((waves(y, L / nx, T / nz, v) / (500 * v * v * wet)) * 1000 / want, `Froude ${fn}`).toBeCloseTo(1, 2); }
  });
  it("friction in water follows the towing tanks' line of 1957", () => { for (const [re, want] of [[1e6, 0.0046875], [1e7, 0.003], [1e8, 0.0020833]]) expect(skin(1, re * 1.14e-6)).toBeCloseTo(want, 6); });
  it("a square barge floats at its weight and pushes back as its metacentre says", () => {
    const sl = Array.from({ length: 10 }, (_, i) => ({ x: -450 + i * 100, line: [[-100, 0], [100, 0], [100, 100], [-100, 100]] as [number, number][] })), up = 50, gm = 20 + 200 ** 2 / (12 * 40) - up, a = 5 / DEG;
    expect(settles(sl, 100, 8).level).toBeCloseTo(40, 2); expect(arms(sl, 100, 8, up, 5)[1]).toBeCloseTo((gm + (200 ** 2 / 960) * Math.tan(a) ** 2) * Math.sin(a), 2);
    // 103.3 mm is as high as the weight can be. A flat barge is as steady upside down as long as the same holds from its deck, so only a weight hung below the bottom brings it back from there.
    expect(arms(sl, 100, 8, 104, 5)[1]).toBeLessThan(arms(sl, 100, 8, 102, 5)[1]); expect(arms(sl, 100, 8, 110, 5)[1]).toBeLessThan(0); expect(survives(arms(sl, 100, 8, 5))).toBeLessThan(150); expect(survives(arms(sl, 100, 8, -20))).toBe(180);
  });
  it("a long tube folds where the formula in the books says", () => { expect(crush(3.2e9, 0.37, 4, 130) / 1e3).toBeCloseTo(((2 * 3.2e6) / (1 - 0.37 ** 2)) * (4 / 126) ** 3, 3); });
  it("cups turn a third as fast as the wind, near enough", () => {
    // Two cups face on to the wind, one each way, balance where 1.42 (V - u)² = 0.38 (V + u)². Three cups all the way round come out slower, because the ones going sideways only drag.
    const two = (Math.sqrt(1.42 / 0.38) + 1) / (Math.sqrt(1.42 / 0.38) - 1); expect(two).toBeCloseTo(3.143, 2); expect(cupTwist(-Math.PI / 2, 1 / two, 1, 1, 1, 2)).toBeCloseTo(0, 6); expect(cupFactor()).toBeGreaterThan(two); expect(cupFactor()).toBeLessThan(3.75);
  });
  it("no rotor beats Betz, and the best one with a wake that spins matches Glauert's table", () => {
    for (const [x, want] of [[0.5, 0.288], [1, 0.416], [1.5, 0.48], [2, 0.512], [2.5, 0.532], [5, 0.57], [7.5, 0.582]]) expect(Math.abs(ideal(x) - want), `tips at ${x} times the wind`).toBeLessThan(0.004); expect(ideal(12)).toBeLessThan(BETZ);
    for (const tip of [4, 5, 6]) { const b = carve(0.6, tip), at = [1, 2, 3, 4, 5, 6, 8].map((x) => rotor(b, x).cp); at.forEach((cp, i) => expect(cp).toBeLessThan(ideal([1, 2, 3, 4, 5, 6, 8][i]))); expect(Math.max(...at)).toBeGreaterThan(0.36); expect(rotor(b, 0).cq).toBeGreaterThan(0); }
  });
  it("winds are spread as Rayleigh has them, and a year has 8760 hours", () => { let all = 0, mean = 0; for (let v = 0.05; v < 40; v += 0.1) { all += often(v, 5) * 0.1; mean += v * often(v, 5) * 0.1; } expect(all).toBeCloseTo(1, 4); expect(mean).toBeCloseTo(5, 3); expect(yearOf(() => 1000, 5) / 8760).toBeCloseTo(1, 2); });
  it("the sun is where the almanac puts it", () => {
    const up = (day: number, hour: number, lat: number) => Math.asin(sunAt(day, hour, lat)[2]) * DEG; expect(up(172, 12, 52)).toBeCloseTo(90 - 52 + 23.44, 1); expect(up(355, 12, 52)).toBeCloseTo(90 - 52 - 23.44, 0); expect(Math.abs(up(80, 6, 0))).toBeLessThan(0.1);
    // The worked example in NREL's report on sun positions: 17 October 2003, half past twelve, near Denver. Clock to sun time: 0.18° east of the zone's middle line and 14.6 minutes of the equation of time.
    const s = sunAt(290.81, 12.5 + 0.5 / 60 - 0.1786 / 15 + 14.6 / 60, 39.742476); expect(Math.abs(Math.asin(s[2]) * DEG - 39.888)).toBeLessThan(0.1); expect(Math.abs(Math.atan2(-s[1], s[0]) * DEG - 14.34)).toBeLessThan(0.2);
  });
  it("air thickens towards the horizon as Kasten and Young measured, and dims the sun to match", () => { expect(airMass(1)).toBeCloseTo(1, 2); expect(airMass(0.5)).toBeCloseTo(1.994, 2); expect(airMass(0)).toBeCloseTo(37.9, 0); expect(beam(1)).toBeCloseTo(947, 0); expect(beam(Math.sin(41.8 / DEG))).toBeGreaterThan(830); expect(beam(Math.sin(41.8 / DEG))).toBeLessThan(860); });
  it("a bar held at both ends bends and is stressed as the textbook says", async () => {
    const { e } = await tools(), rig: Rig = { at: { a: [-500, 0, 0], m: [0, 0, 0], z: [500, 0, 0] }, bars: [["a", "m", 0], ["m", "z", 0]], hold: { a: 15, z: 14 }, kg: {}, cases: [{ name: "A hundred kilos in the middle", g: [0, 0, 0], push: [["m", [0, 0, -100 * G]]] }] }, s = sizeRig(e, [rig], { mat: "steel" }), [od, t] = s.size[0].map((x) => x / 1000), I = (Math.PI / 64) * (od ** 4 - (od - 2 * t) ** 4), M = (100 * G * 1) / 4;
    expect(s.each[0].stress / ((M * od) / 2 / I)).toBeCloseTo(1, 2); expect(s.each[0].stress).toBeLessThanOrEqual(140e6); expect(s.each[0].move).toBeCloseTo(((100 * G) / (48 * 205e9 * I)) * 1000, 1); expect(TUBES.findIndex((x) => x === s.size[0])).toBeGreaterThan(0);
  });
  it("a motor gives no more than its volts and amps allow, and gives some back when it brakes", () => {
    const m: Spin = { id: "x", name: "", watts: 250, kt: 1, ohm: 0.2, amps: 20, hold: 10, iron: 0, fast: 30, draw: 15, kg: 1, d: 1, len: 1, price: 0 };
    expect(give(m, 1, 1e4, 0, 36, 1).push).toBeCloseTo(20, 6); expect(give(m, 1, 1e4, 35, 36, 1).push).toBeCloseTo(5, 6); expect(give(m, 1, 1e4, 36, 36, 1).push).toBeCloseTo(0, 6); const mid = give(m, 1, 10, 20, 36, 1); expect((mid.amps - 0.1) * 36).toBeCloseTo(10 * 20 + 100 * 0.2, 6); expect(give(m, 1, -5, 20, 36, 1).amps).toBeLessThan(0);
  });
  it("a wound spring has the stiffness and the stress in Shigley", () => {
    const c = coilFor(40, 80, 50), T = 40, K = (4 * 144 - 12 - 1) / (48 * 11); expect(c.D / c.d).toBe(12); expect((206e9 * (c.d / 1000) ** 4) / (67.9 * (c.D / 1000) * c.n)).toBeCloseTo(50, 6); expect(c.work).toBeCloseTo((K * 32 * T) / (Math.PI * (c.d / 1000) ** 3) / wireBreaks(c.d), 6); expect(c.work).toBeLessThanOrEqual(0.5); expect(c.worst).toBeLessThanOrEqual(0.7);
    // ASTM A228 asks for 1600 to 1800 MPa of 6 mm music wire.
    expect(wireBreaks(6) / 1e6).toBeGreaterThan(1600); expect(wireBreaks(6) / 1e6).toBeLessThan(1800);
  });
  it("a person's weight comes over their feet when the hips are put where the sum says", () => {
    const H = 1750, w = bare(H, 75), s = { com: 60, z: 700, lean: 0.4, feet: [{ x: 0, z: 0, up: 60, tip: 0 }, { x: 20, z: 0, up: 60, tip: 0 }] as [never, never] }, hip = hipFor(H, w, s); expect(middleOf(H, w, hip, s)).toBeCloseTo(60, 1); const l = legAt(H, hip, 0.4, s.feet[0]); expect(l.bent).toBeGreaterThan(0.3);
  });
});

describe("machines", () => {
  type Case = [says: string, way: string, extras: Extra[], tune: Set]; const CASES = [...RIDES, ...BOATS, ...POSTS, ...BRACES].flatMap((w): Case[] => { const { extras, small, big } = WAYS[w]; return [[`${w}, plain`, w, [], {}], [`${w}, with everything`, w, extras, {}], [`${w}, small`, w, extras, small], [`${w}, big`, w, extras, big]]; });
  // Sizes and extras in between, where parts once met: a steering arm and the frame at full lock, a fork and the neck, a brake and its wheel, a lever's foot and the deck, and two boxes with no room for their lids' screws.
  const MET: Case[] = [["kart for 1450 mm and 110 kg", "kart", [], { "body.tall": 1450, "body.rider": 110, "body.speed": 65 }], ["scooter, big on 8 inch wheels", "scooter", [], { ...WAYS.scooter.big, "body.wheel": 8 }], ["scooter on 12 inch wheels", "scooter", [], { "body.wheel": 12 }], ["skateboard, long on 120 mm wheels", "skateboard", [], { "body.long": 1200, "body.wheel": 120 }], ["back with a screen", "back", ["screen"], {}], ["back with buttons and a screen", "back", ["buttons", "screen"], {}], ["boat with a camera and a winch", "boat", ["camera", "winch"], {}]];
  for (const [says, w, x, tune] of [...CASES, ...MET]) it(says, async () => sound(await build(w, x, tune), w, says), 300_000);
});

describe("rides", () => {
  it("the kart steers without scrubbing its tyres, laps the track in the time worked out for it, and stops as short as it says", async () => {
    const b = await build("kart"), s = play(b, "track"); s.go(1); expect(upright(s)).toBeGreaterThan(0.999);
    // Hard over, the inner wheel has to turn more than the outer one, so that both roll round the same middle.
    const place = (d: string) => b.rest[b.m.drives.find((x) => x.name === d)!.link].at, l = place("steer-l"), r = place("steer-r"), back = place("motor"), wide = l[1] - r[1], base = l[0] - back[0]; s.want.r = 1; s.go(2); const [inner, outer] = ["steer-l", "steer-r"].map((d) => Math.abs(s.joint(d).q)), want = Math.atan(1 / (1 / Math.tan(outer) - wide / base)); expect(inner * 57.3).toBeGreaterThan(20); expect(Math.abs(inner - want) * 57.3).toBeLessThan(2); s.want.r = 0; s.go(2);
    let hit = 0; heard(s, [{ do: "lap", n: 2 }], 60, () => { if (s.blocked(s.at, 0.65)) hit++; }); expect(hit, "touched a barrier").toBe(0); expect(Math.abs(nums(shown(s, "Best lap"))[0] / fact(b, "lap") - 1)).toBeLessThan(0.05);
    const [from, far] = nums(heard(s, [{ do: "stop" }], 20)); expect(from).toBeGreaterThan(15); expect(Math.abs(far / (fact(b, "stop") * (from / fact(b, "speed")) ** 2) - 1), `${from} km/h in ${far} m`).toBeLessThan(0.2); s.free();
  }, 300_000);
  for (const w of ["bicycle", "scooter", "skateboard"]) it(`the ${w}'s rider stays up over the hill, stops where the sums say, and carries on after being interrupted`, async () => {
    const b = await build(w), s = play(b, "hill"); let least = 1; const look = () => { least = Math.min(least, upright(s)); };
    s.go(2); s.run([{ do: "go", n: 300 }]); while (s.at[0] < 40 && !s.broke) { s.go(0.05); look(); } s.stop(); for (let i = 0; i < 160; i++) { s.go(0.05); look(); } expect(least, "after letting go").toBeGreaterThan(0.9);
    heard(s, [{ do: "go", n: 620 }], 160, look); const [, slow] = nums(shown(s, "Test")); expect(slow, "slowest up the hill, km/h").toBeGreaterThan(12); expect(least, "leaned over").toBeGreaterThan(0.9);
    const [from, far] = nums(heard(s, [{ do: "stop" }], 40, look)), sum = (fact(b, "stop") * from ** 2) / 25 ** 2; expect(from).toBeGreaterThan(20); expect(far / sum, `${from} km/h in ${far} m, sum ${sum.toFixed(1)}`).toBeGreaterThan(0.9); expect(far / sum).toBeLessThan(1.25); expect(least).toBeGreaterThan(0.9); s.free();
  }, 300_000);
  it("as they come the bicycle and scooter keep to the law in the UK and EU, and say so when they don't", async () => {
    const b = await build("bicycle"), s = play(b, "hill"); expect(fact(b, "speed")).toBeCloseTo(25, 0); expect(titles(b, "ok")).toContain("Within the UK and EU limits"); expect(b.m.items.some((i) => /250 W/.test(i.name))).toBe(true);
    // Over the top and down the far side it runs faster than that, and the motor has to stay out of it.
    let push = 0, fast = 0; heard(s, [{ do: "go", n: 900 }], 200, () => { const v = s.going[0] * 3.6; fast = Math.max(fast, v); if (v > 26) push = Math.max(push, s.joint("motor").push); }); expect(fast).toBeGreaterThan(26); expect(push, "help above 26 km/h, N·m").toBeLessThan(0.5); s.free();
    const quick = await build("bicycle", [], { "body.speed": 45, "body.watts": 750 }); expect(titles(quick, "warn")).toContain("Not road legal in the UK or EU as an ordinary bicycle"); for (const w of ["scooter", "skateboard"]) { const x = await build(w); expect(fact(x, "speed")).toBeLessThan(25.5); expect(titles(x, "warn")).toContain("Check where you can ride it"); }
  }, 300_000);
  it("silly sizes of box, screen and panel are held back, and the log says why", async () => {
    for (const w of RIDES) { const b = await build(w, ["screen", "solar"], { "solar.watts": 200, "screen.inch": 22, "box.long": 1200, "box.wide": 1200, "box.tall": 900, "box.shape": "drum", "box.of": "ply" }), set = b.kit.sets; expect(Number(set.solar.watts), w).toBeLessThanOrEqual(13); expect(Number(set.screen.inch), w).toBeLessThanOrEqual(3.5); expect(Number(set.box.long), w).toBeLessThan(360); expect(set.box.shape).toBe("box"); for (const x of ["solar", "screen"]) expect(b.kit.why.some((q) => /not (200|22)/.test(q.pick)), `${w}: ${x}`).toBe(true); expect((await fit(b)).groups.length, w).toBe(1); }
  }, 300_000);
  it("a bicycle too big for its rider comes down to one that fits", async () => { const b = await build("bicycle", [], { "body.tall": 1350, "body.wheel": 29 }); expect(titles(b, "warn").some((t) => /too big for this rider/.test(t))).toBe(true); expect(log(b, "Wheels")).toMatch(/2[046] inch/); });
  it("what the rider weighs isn't what the tray carries", async () => { for (const w of RIDES) { const b = await build(w, ["tray"], {}, { load: 90 }); expect(Number(b.kit.sets.body.rider), w).toBe(90); expect(Number(b.kit.sets.tray.carry), w).toBeLessThanOrEqual(2); const own = b.m.items.reduce((a, i, n) => a + (i.own ? b.bulk[n].kg : 0), 0); /* the bicycle has lost its old front hub */ expect(Math.abs(own - (w === "bicycle" ? Number(b.kit.sets.body.bike) : 0) - Number(b.kit.sets.tray.carry) - 90), w).toBeLessThan(1); } }, 300_000);
});

describe("boats", () => {
  for (const w of ["boat", "two hulls"]) it(`the ${w === "boat" ? "single hull" : "twin hull"} floats as deep as worked out, makes its speed, goes round the buoys without touching one, and comes back up from a tip`, async () => {
    const b = await build(w), s = play(b, "lake"); s.go(4); let deep = 0; /* on average, as it bobs on small waves */ for (let i = 0; i < 400; i++) { s.go(0.05); deep -= s.point(0, [0, 0, b.lo[2]])[2] / 4; } expect(Math.abs(deep / fact(b, "draught") - 1), `${deep.toFixed(1)} cm deep`).toBeLessThan(0.1); expect(upright(s)).toBeGreaterThan(0.99); expect(fact(b, "free")).toBeGreaterThan(50); expect(fact(b, "spare")).toBeGreaterThan(b.kg);
    let near = 99, over = 1; heard(s, [{ do: "tour" }], 200, () => { over = Math.min(over, upright(s)); for (const i of [1, 2, 3]) { const p = s.place.spots[`buoy-${i}`].at; near = Math.min(near, Math.hypot(s.at[0] - p[0], s.at[1] - p[1])); } }); expect(near, "nearest a buoy, m").toBeGreaterThan(0.6); expect(near).toBeLessThan(3); expect(over).toBeGreaterThan(0.9);
    const [made] = nums(heard(s, [{ do: "sprint" }], 100)); expect(Math.abs(made / fact(b, "speed") - 1), `${made} km/h`).toBeLessThan(0.1); expect(heard(s, [{ do: "over" }], 60)).toMatch(/^back up from/); s.free();
  }, 300_000);
  it("a boat carries what it says it can, and tells you when it can't come back from upside down", async () => {
    const one = await build("boat"), two = await build("two hulls"); expect(fact(one, "tip")).toBe(180); expect(titles(one, "warn").some((t) => /upside down/.test(t))).toBe(false); expect(fact(two, "tip")).toBeGreaterThan(50); expect(titles(two, "warn").some((t) => /upside down/.test(t))).toBe(true);
    // Put it down past the lean it says it survives: it should go on over, not come back.
    const s = play(two, "lake"), a = (Math.min(170, fact(two, "tip") + 25) / 57.3) / 2; s.go(1); s.w.put_(0, [0, 0, 0.1, Math.cos(a), Math.sin(a), 0, 0]); s.go(8); expect(upright(s)).toBeLessThan(0); s.free();
  }, 300_000);
  it("the submarine dives, holds its depth, and comes up by itself with the power cut", async () => {
    const b = await build("submarine"), s = play(b, "lake"); s.go(2); heard(s, [{ do: "dive", n: 3 }], 60); expect(-s.at[2]).toBeGreaterThan(2.7); expect(-s.at[2]).toBeLessThan(3.3); let up = 1, low = 9, high = 0; heard(s, [{ do: "tour" }], 150, () => { up = Math.min(up, upright(s)); low = Math.min(low, -s.at[2]); high = Math.max(high, -s.at[2]); }); expect(low).toBeGreaterThan(2.5); expect(high).toBeLessThan(3.5); expect(up).toBeGreaterThan(0.9);
    expect(heard(s, [{ do: "cut" }], 90)).toBe("Back at the surface"); expect(-s.at[2]).toBeLessThan(0.25); expect(nums(shown(s, "Power"))[0]).toBe(0); s.free();
    // The tube is worked out for half as much again as the depth asked for, and has to hold twice that before it folds.
    for (const deep of [1, 5, 40]) { const { e } = await tools(), x = await build("submarine", [], { "body.deep": deep }); for (const t of x.m.tests) if (t.kind === "frame") for (const c of e.frame(t.frame).cases) expect(c.buckle, `${deep} m`).toBeGreaterThan(2); }
  }, 300_000);
});

describe("stations on a post", () => {
  it("the cups read the wind, the vane turns into it and the bucket counts the rain", async () => {
    const b = await build("sensors"), s = play(b, "garden"); s.go(3); for (const v of [2, 5, 10, 20, 30]) { blow(s, v, 0); s.go(12); const [read, real] = nums(shown(s, "Wind")); expect(real).toBeCloseTo(v, 1); expect(Math.abs(read - real), `read ${read} m/s in ${real}`).toBeLessThan(Math.max(0.3, v * 0.04)); }
    blow(s, 4); const said: string[] = []; heard(s, [{ do: "turn" }], 40, () => { said.push(s.doing); }); const took = nums(said.find((x) => /^Pointing/.test(x)) ?? "99")[0]; expect(took, "seconds to follow the wind round").toBeLessThan(8);
    // Water left in the bucket counts next time, so it can be one tip out, and in a cloudburst some goes over the side while it swings, as in the ones sold.
    for (const n of [30, 100, 200]) { const [fell, , says] = nums(heard(s, [{ do: "rain", n }], 80)); expect(fell).toBeCloseTo((n * 45) / 3600, 1); expect(Math.abs(says - fell), `${n} mm an hour: ${fell} fell, says ${says}`).toBeLessThan(0.21 + fell * 0.1); }
    const [read, real] = nums(heard(s, [{ do: "gale" }], 60)); expect(real).toBeGreaterThan(28); expect(Math.abs(read / real - 1)).toBeLessThan(0.05); s.free();
  }, 300_000);
  it("the turbine starts by itself, makes the watts its blades were worked out for, and holds itself back in a gale", async () => {
    const b = await build("wind turbine"), s = play(b, "field"), area = Math.PI * 0.6 ** 2, air = (v: number) => 0.6125 * area * v ** 3; expect(heard(s, [{ do: "start" }], 180)).toMatch(/^Turning and making/);
    const got = nums(heard(s, [{ do: "curve" }], 330).replace(/m\/s|W/g, "")); for (let i = 0; i < 15; i += 3) { const [v, made, sum] = got.slice(i, i + 3); expect(Math.abs(made - sum), `${made} W at ${v} m/s, sum ${sum}`).toBeLessThan(1 + sum * 0.05); expect(made).toBeLessThan(0.9 * BETZ * air(v)); }
    const [rpm, storm, most] = nums(heard(s, [{ do: "gale" }], 60)); expect(storm).toBe(30); expect(rpm, "rpm with the brake on").toBeLessThan(200); expect((most * 2 * Math.PI * 0.6) / 60, "fastest the tips went, m/s").toBeLessThan(70); s.free();
    expect(fact(b, "w5")).toBeLessThan(fact(b, "w8")); expect(fact(b, "windstart")).toBeLessThan(3.1); /* 7 mph, what the Primus Air 40 needs */
  }, 300_000);
  it("a year's energy comes out near what home-built turbines have been measured to make", async () => {
    // MEASURED was read by eye from figure 9 of Leary, Piggott and Howell, 2021: kWh a year for each square metre of rotor, by the average wind at its hub.
    const theirs = (v: number) => { const i = MEASURED.findIndex((p) => p[0] >= v), [a, z] = [MEASURED[i - 1], MEASURED[i]]; return a[1] + ((z[1] - a[1]) * (v - a[0])) / (z[0] - a[0]); };
    for (const site of [4, 5, 6]) for (const span of [800, 1200, 2000]) { const b = await build("wind turbine", [], { "wind-rotor.site": site, "wind-rotor.span": span }), made = fact(b, "year") / (Math.PI * (span / 2000) ** 2), want = theirs(site * (b.kit.gear.hub / 10) ** (1 / 7)); expect(made / want, `${span} mm at ${site} m/s: ${made.toFixed(0)} kWh/m², measured ${want.toFixed(0)}`).toBeGreaterThan(0.85); expect(made / want).toBeLessThan(1.4); }
  }, 300_000);
  it("the tracker follows the sun all day and comes out ahead after what its own motors use", async () => {
    const b = await build("solar tracker"), s = play(b, "garden"), [got, own, still, ahead] = nums(heard(s, [{ do: "day" }], 900)); expect(own).toBeGreaterThan(1); expect(own).toBeLessThan(got * 0.05); expect(Math.abs(ahead - (100 * (got - own - still)) / still)).toBeLessThan(1.5); expect(ahead).toBeGreaterThan(40); expect(ahead).toBeLessThan(75); s.free(); // on a clear summer's day, the best there is
    // Over a year in Europe two axes are said to give about 35 % more than a fixed panel and one leaning axis 25 %, before the motors are paid for, and one axis 1 to 4 % less than two.
    const one = await build("solar tracker", [], { "sun-tracker.axes": "one" }), gain = [b, one].map((x) => fact(x, "gain")); expect(gain[0]).toBeGreaterThan(15); expect(gain[0]).toBeLessThan(37); expect(gain[1]).toBeLessThanOrEqual(gain[0] + 1); expect(gain[1]).toBeGreaterThan(gain[0] - 8);
  }, 300_000);
  it("every pole stands up to a gust of 30 m/s, and none folds up first", async () => {
    const { e } = await tools(); for (const w of POSTS) for (const [says, tune] of [["usual", {}], ["small", WAYS[w].small], ["big", WAYS[w].big]] as [string, Set][]) { const b = await build(w, WAYS[w].extras, tune); expect(fact(b, "gust"), `${w}, ${says}`).toBeGreaterThanOrEqual(30); for (const t of b.m.tests) if (t.kind === "frame") for (const c of e.frame(t.frame).cases) if (c.buckle > 0) expect(c.buckle, `${w}, ${says}: ${t.name}`).toBeGreaterThan(2); }
  }, 300_000);
});

describe("worn helpers", () => {
  /** Runs its tests and checks what every one of them has to do: say it isn't a medical device, take the share it promises, never push past its limit, press gently and stop inside the wearer's own range. */
  const worn = async (w: string, x: { jobs: [string, string][]; push: string; stops: [number, number]; range: [number, number] }) => {
    const b = await build(w), s = play(b), most = fact(b, "most"); let hard = 0; const look = () => { hard = Math.max(hard, ...nums(shown(s, x.push)).map(Math.abs)); }; expect(titles(b, "warn")).toContain("Not a medical device"); s.go(3);
    for (const [job, says] of x.jobs) { const r = heard(s, [{ do: job }], 90, look); expect(r, job).toMatch(new RegExp(says)); if (/alone/.test(r)) { const [alone, helped, less] = nums(r); expect(Math.abs(less - fact(b, "share")), r).toBeLessThan(3); expect(Math.abs(100 - (100 * helped) / alone - less)).toBeLessThan(1.5); } }
    const stop = nums(heard(s, [{ do: "stops" }], 90, look)); for (const [i, at] of x.stops.entries()) expect(Math.abs(stop[i] - at)).toBeLessThan(1.5); expect(Math.min(...stop)).toBeGreaterThan(x.range[0]); expect(Math.max(...stop)).toBeLessThan(x.range[1]); expect(hard, "hardest it pushed").toBeGreaterThan(most * 0.5); expect(hard).toBeLessThanOrEqual(most * 1.02); s.free(); return b;
  };
  it("the elbow brace takes its share of a lift, stops short of the elbow's own range, and lets nothing drop when the power goes", async () => { // the CDC's tables: an elbow bends to 143.5° and more, and straightens to within a degree of 0
    const b = await worn("elbow", { jobs: [["lift", "less$"], ["cut", "then the arm had it"]], push: "Brace", stops: [125, 5], range: [0, 143] }); expect(fact(b, "arm")).toBeLessThan(2);
  }, 300_000);
  it("the knee braces help up from a chair and up a stair, one leg at a time, and the legs carry on when the power goes", async () => { // knees bend to 133° and more, and straighten to within 2° of 0
    const b = await worn("knees", { jobs: [["rise", "less$"], ["climb", "less$"], ["cut", "legs carried on"]], push: "Braces", stops: [3, 115], range: [1.6, 132] }); expect(fact(b, "leg")).toBeLessThan(2.69); // one leg of the knee orthosis in Zhu and others 2021, with its battery
  }, 300_000);
  it("the back frame's springs take their share of a bend, and the belt takes the weight off the shoulders", async () => { // hips bend to 127° and more
    const b = await worn("back", { jobs: [["bend", "less$"]], push: "Springs", stops: [110, 15], range: [0, 127] }); expect(fact(b, "pull")).toBeLessThan(fact(b, "plain")); expect(fact(b, "gives")).toBeGreaterThan(20); expect(fact(b, "gives")).toBeLessThan(60); // what the springs of the Laevo Flex give
  }, 300_000);
  it("however strong the help asked for, the skin is pressed no harder than people put up with", async () => { // 30.4 kPa on and off is where discomfort starts at the knee: Kermavnar and others 2020
    for (const w of BRACES) for (const [says, tune] of [["usual", {}], ["small", WAYS[w].small], ["big", WAYS[w].big]] as [string, Set][]) { const b = await build(w, [], tune), press = fact(b, "press"); expect(press, `${w}, ${says}`).toBeGreaterThan(3); expect(press, `${w}, ${says}`).toBeLessThan(30.4); expect(fact(b, "share"), `${w}, ${says}`).toBeLessThanOrEqual(Number(b.kit.sets.body.help) + 0.5); if (says === "big") expect(fact(b, "share"), w).toBeLessThan(Number(b.kit.sets.body.help)); }
  }, 300_000);
  it("the box on the belt or the chest stays small enough to wear", async () => { for (const w of BRACES) { const b = await build(w, ["screen", "buttons"], { "screen.inch": 22, "buttons.n": 8, "buttons.big": true, "box.long": 1200, "box.wide": 1200, "box.tall": 900 }), n = b.m.items.findIndex((i) => i.type === "body"), size = [0, 1, 2].map((i) => b.bulk[n].hi[i] - b.bulk[n].lo[i]); expect(Math.max(...size), w).toBeLessThan(185); expect(Number(b.kit.sets.buttons.n), w).toBeLessThan(8); expect((await fit(b)).groups.length, w).toBe(1); } }, 300_000);
});

describe("held together", () => {
  const all = (w: string) => WAYS[w].extras, SOME: Record<string, [string, Extra[], Set][]> = {
    "the rides": [["kart", [], { "body.tall": 1050, "body.rider": 20, "body.speed": 65 }], ["kart", ["lights", "tray", "gps"], { "body.tall": 1050, "body.rider": 130, "body.speed": 30 }], ["bicycle", [], { "body.tall": 2000, "body.rider": 100, "body.wheel": 20, "body.range": 60 }], ["bicycle", ["lights", "tray"], { "body.tall": 1400, "body.rider": 40, "body.wheel": 29, "body.range": 20 }], ["scooter", [], WAYS.scooter.small], ["scooter", ["lights", "screen"], { "body.tall": 1250, "body.rider": 45, "body.wheel": 14, "body.range": 20 }], ["skateboard", ["lights"], { "body.long": 750, "body.wheel": 150 }], ["skateboard", ["lights", "gps"], { "body.long": 1200, "body.wheel": 97, "body.range": 18 }]],
    "the boats": [["boat", [], { "body.long": 400, "body.speed": 10 }], ["boat", ["winch", "camera"], { "body.long": 600 }], ["boat", ["tray", "solar"], {}], ["two hulls", [], { "body.long": 600, "body.speed": 14 }], ["two hulls", ["winch"], { "body.long": 600 }], ["two hulls", ["tray", "solar", "lights"], { "body.long": 1800 }], ["submarine", [], { "body.deep": 1, "body.speed": 5.5 }], ["submarine", ["lights", "solar", "gps"], { "body.deep": 15 }]],
    "the stations": [["sensors", [], { "body.tall": 1200 }], ["sensors", ["rain"], { "body.tall": 2700, "rain-bucket.mouth": 120 }], ["sensors", ["rain", "solar"], { "rain-bucket.mouth": 200, "sun-panel.watts": 100, "sun-panel.lat": 0 }], ["wind turbine", [], { "body.tall": 9000, "wind-rotor.span": 500 }], ["wind turbine", all("wind turbine"), { "body.tall": 1200, "wind-rotor.span": 2500, "wind-rotor.site": 8 }], ["solar tracker", [], { "body.tall": 9000, "sun-tracker.watts": 300, "sun-tracker.axes": "one", "sun-tracker.lat": 66 }], ["solar tracker", ["screen", "camera", "lights"], { "sun-tracker.watts": 40, "sun-tracker.lat": 35 }], ["solar tracker", all("solar tracker"), { "sun-tracker.watts": 10, "sun-tracker.axes": "one", "sun-tracker.lat": 66 }]],
    "the braces": [["elbow", [], { "body.tall": 2000, "body.rider": 40, "body.load": 0, "body.help": 10 }], ["elbow", all("elbow"), { "body.tall": 1200, "body.rider": 130, "body.load": 15, "body.help": 60 }], ["knees", ["lights"], { "body.tall": 2000, "body.rider": 40, "body.help": 10 }], ["knees", all("knees"), { "body.tall": 1200, "body.rider": 130, "body.help": 40 }], ["back", [], { "body.tall": 1500, "body.rider": 45, "body.load": 30, "body.help": 40 }], ["back", ["lights"], { "body.tall": 2000, "body.rider": 50, "body.load": 15, "body.help": 10 }], ["back", all("back"), { "body.tall": 1200, "body.rider": 130, "body.load": 30, "body.help": 40 }], ["back", ["buttons"], { "body.tall": 2000, "body.rider": 25, "body.load": 0, "body.help": 10 }]],
  };
  for (const [which, list] of Object.entries(SOME)) it(`${which}, at odd sizes`, async () => { for (const [w, x, tune] of list) await held(await build(w, x, tune), `${w} ${x.join("+")} ${JSON.stringify(tune)}`); }, 300_000);
});
