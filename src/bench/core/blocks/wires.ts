// What plugs into what, and what's behind each pin. A block that has something to join asks here which leads get from one end to the other. The tests ask here too, and follow every wire from pin to pin.
// It's a table of facts about bought parts, by the shelf's own names for them, and belongs with the rest of what the shelf knows. A part that isn't in it is one nobody has checked, so it isn't used.
import { finding, type Finding } from "../../lab/finding";
import { rod } from "../../machine/solid";
import type { ToolId } from "../../materials/tools";
import { len, sub, type Vec } from "../../sim/engine";
import { spotOf, type Draft } from "../rig";
import { about, ids, thing } from "../shelf";
import type { Port, Thing } from "../types";
import { HERE, port, X, Z } from "./bits";
import { housing } from "./strung";

export type Pin = { name: string; net?: string; volts?: number; amps?: number };
/** One end that something plugs into, or that plugs into something. `of` is the shelf's name for what it's on. */
export type End = { of: string; port: string; type: string; pins: Pin[]; side: "plug" | "socket" };
/** Plus first. Pins are written port.pin. */ type Pair = [plus: string, minus: string];
/** What a bought part does behind its pins. */
export type Inside = {
  /** One and the same wire. */ same?: string[][]; /** Pins the shelf's own list leaves out. */ more?: Record<string, string[]>; /** Why it isn't used yet, and a tool it can't do without. */ cant?: string; needs?: ToolId;
  /** A chip that runs a program: which one, what feeds it, where its pins are, and its own number for each. `takes` are the shelf's names for what it takes, mA. */ chip?: { is: string; feed: Pair; at: string; pins: Record<string, number>; takes: { idle: string; busy: string; asleep: string }; /** The page with what goes on it before any program, and the button to hold down while its lead goes in for that. */ load: string; hold: string; /** What else is in its box, and what to do with that. */ comes?: string };
  /** Makes one steady voltage out of a cell or out of USB, and fills the cell. `good` is the share it doesn't lose, `own` what its own small parts take, mA. With `slide`, a switch sits between the cell and everything else, the charger too, and `marks` is what's printed beside it. `volts` is what it's set to, and `least` what it may be when the parts that set it are as far out as they may be. `tells` is how somebody sees that it's charging, and `leave` what has to stay empty. */ power?: { cell: Pair; usb: string; gives: Pair; volts: number; least: number; good: number; own: number; slide?: string; marks?: string; fills: string; tells: string; leave?: string };
  /** A small screen of dots: its two wires, the part of it that lights up, and what it takes, mA: dark, and for all its dots lit. */ screen?: { sda: string; scl: string; lit: string }; /** Joins a pin to ground when it's pressed. */ button?: { at: string; pin: string };
  /** Turns something it feels into a voltage. `program` is what knows how to read it, `round` and `stands` how wide its ear is and how far it stands off its board, `ring` how wide the bare copper is round each of its screw holes, mm. */ feels?: { what: "loud"; program: string; ear: string; round: number; stands: number; ring?: number; signal: string; feed: Pair; volts: Pair; from: string; to: string; takes: string };
  /** A rechargeable cell, and what its lead is called. */ cell?: { at: string; plus: string; minus: string; mah: string }; /** Which way round its battery plug is wired. Only the same goes with the same: nobody has agreed on one. */ round?: string; /** Several sockets on it look alike: how to find this one. */ which?: Record<string, string>;
  /** A lead that comes in its box, how long that is, mm: the least it could be, and the most, and what to do when its other end isn't what it should be. */ box?: { id: string; name: string; from: string; type: string; long: [least: number, most: number]; look?: string } };
const FROM = { pins: "https://raw.githubusercontent.com/micropython/micropython/master/ports/esp32/boards/SEEED_XIAO_ESP32S3/pins.csv", wiring: "https://files.seeedstudio.com/wiki/Seeeduino-XIAO-Expansion-Board/document/Seeeduino%20XIAO%20Expansion%20board_v1.0_SCH_200824.pdf", sleep: "https://docs.micropython.org/en/latest/library/esp32.html", first: "https://wiki.seeedstudio.com/xiao_esp32s3_with_micropython/" };
export const INSIDE: Record<string, Inside> = {
  // Its numbers for its pins: FROM.pins. Its button: FROM.first.
  "xiao-esp32s3-pins": { same: [["usb.USB", "pins.5V"]], more: { pins: ["D1", "D2", "D3", "D4", "D5"] }, chip: { is: "esp32-s3", feed: ["pins.3V3", "pins.GND"], at: "pins", pins: { A0: 1, D1: 2, D2: 3, D3: 4, D4: 5, D5: 6 }, takes: { idle: "milliamps_radio_off", busy: "milliamps_busy", asleep: "milliamps_asleep" }, load: "https://micropython.org/download/SEEED_XIAO_ESP32S3", hold: "BOOT", /* https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32S3-Pre-Soldered-p-6334.html */ comes: "There's a small aerial in its box as well. Nothing here sends anything through the air, so leave that off." } },
  // From the maker's own drawing of its wires, FROM.wiring. The step-down chip is set by 100k over 22k: 0.6 V × (1 + 100 / 22) = 3.33 V, and it feeds the computer, the screen and every socket. Resistors like those may be 1% out, which makes it 3.27 to 3.38 V. The slide switch is in the cell's own plus wire, before the charger. The A0 socket's white wire goes nowhere. How much gets lost on the way and what its small chips take are guesses.
  "xiao-base": { same: [["xiao.A0", "a0.yellow"], ["xiao.3V3", "a0.red"], ["xiao.GND", "a0.black", "battery.-"]], more: { xiao: ["D1", "D2", "D3", "D4", "D5"] },
    power: { cell: ["battery.+", "battery.-"], usb: "xiao.5V", gives: ["xiao.3V3", "xiao.GND"], volts: 3.33, least: 3.27, good: 0.9, own: 1, slide: "switch", marks: "ON and OFF are printed beside it", fills: "charge_milliamps", /* https://wiki.seeedstudio.com/Seeeduino-XIAO-Expansion-Board/ */ tells: "With the battery and the USB lead both in, the small light on the base stays on while it charges. If it blinks, it isn't charging.", leave: "The round holder under it is for a coin cell. Nothing here needs one, so leave it empty." }, screen: { sda: "xiao.D4", scl: "xiao.D5", lit: "lit" }, button: { at: "button", pin: "xiao.D1" }, round: "red on the left",
    // Where it sits, and what's printed there, is from the maker's board file. Its name is from the maker's page.
    which: { a0: "Four sockets on it look alike. Take the one with A0 printed beside it, which its maker calls A0/D0: it's on the side with the two small buttons, right beside the computer." } },
  // Its rings were scaled off the maker's drawing. The maker's page for its loose leads said 300 mm, and is gone.
  sen0232: { feels: { what: "loud", program: "sen0232", ear: "ear", round: 6.4, stands: 6.4, ring: 6.2, signal: "out.A", feed: ["out.+", "out.-"], volts: ["volts_low", "volts_high"], from: "range_low_dba", to: "range_high_dba", takes: "milliamps_at_3v3" }, box: { id: "sen0232-lead", name: "Lead that came with the sound module", from: "out", type: "3 way 2.54 mm socket", long: [200, 300], look: "It should end in a small black block with three square holes in it. If yours ends in three pins instead, the lead on the list doesn't go into it. Then get the other kind of that: Seeed's Grove 4 pin female jumper to Grove 4 pin conversion cable, 110990028, where each wire ends in a hole." } },
  // Both board files show it: this cell's plug and the sockets of these two boards are wired the same way round.
  "lipo-500": { cell: { at: "lead", plus: "lead.red", minus: "lead.black", mah: "mah" }, round: "red on the left" }, "feather-rtft": { round: "red on the left", cant: "nobody has written the lines yet that draw on its screen" },
  sticks3: { cant: "nobody has written the lines yet that draw on its screen, and its own battery is only half as big" }, "pdm-mic": { cant: "nobody has written the program yet that reads it" }, ics43434: { needs: "solderingiron" } };
/** What measures how high something stands on a board, the best first. */ export const FINE: ToolId[] = ["caliper", "rule", "tape"];
/** The other way round from the rest: a lead with a socket on one end. */
const ODD = new Set(["battery-switch.a"]);
/** Ends that aren't shaped to go one way only: in how many ways they'd go in if nobody looked, and how to tell which is right. */
const LOOK: { a: string; b: string; ways: number; tell: string }[] = [
  { a: "two rows of 7 pins, 2.54 mm", b: "two rows of 7 sockets, 2.54 mm", ways: 2, tell: "Its USB end goes at the edge of the base, over the word USB. It goes in the other way round too, so look twice, and check that every pin is in its hole before you press." },
  { a: "four loose pins, 2.54 mm", b: "3 way 2.54 mm socket", ways: 24, tell: "Push the loose pins into the holes at the end of the module's lead. Follow each wire of that lead back to the letter printed beside it on the module: the red pin goes to +, the black one to - and the yellow one to A. The white one does nothing, so wrap sticky tape round it. Then wrap the whole joint in tape, so that it can't pull apart." }];

// ---- things and ends ----
/** The shelf's own name for something, whatever it's called in a design. */
export const kindOf = (t: Thing): string => t.pieces[0].id;
export const insideOf = (t: Thing): Inside | undefined => INSIDE[kindOf(t)];
const boxes = Object.entries(INSIDE).flatMap(([of, x]) => (x.box ? [{ of, ...x.box }] : []));
/** The lead that comes with something, drawn like the bought ones. It costs nothing more. */
function boxLead(id: string, as: string): Thing {
  const b = boxes.find((x) => x.id === id)!, t = thing(b.of), p = t.ports.find((x): x is Port<"plug"> => x.id === b.from && x.kind === "plug")!, pins = p.is.pins, long = b.long[1], tint = (q: Pin) => (q.net === "ground" ? "#22252a" : q.net === "level" ? "#2c5a9a" : "#c93a2b");
  // Three thin wires and two small blocks: about 3 g a metre for each wire, and half a gram for the ends. A guess.
  return { id: as, name: b.name, from: "bought", ...(b.look ? { says: [{ first: "measure" as const, title: `Look at the ${b.name.replace(/^L/, "l")}`, text: b.look }] } : {}), ports: [port("a", "plug", { type: p.is.type, pins }, [0, 0, 0], [-1, 0, 0], Z, { clear: 10 }), port("b", "plug", { type: b.type, pins }, [long, 0, 0], X, Z, { clear: 14 })],
    pieces: [{ id, name: b.name, bits: [{ s: housing(0, 7, 7.6, 3), c: "#1b1c1e" }, { s: housing(long - 14, 14, 7.6, 2.6), c: "#1b1c1e" }, ...pins.map((q, i) => ({ s: rod(0.65, long - 12, "x", [long / 2, (i - 1) * 1.4, 0], 8), c: tint(q), shine: "rubber" as const }))], pose: HERE, kg: (3 * long * 3e-3 + 0.5) / 1000, price: 0, how: "buy", size: "comes in the same box", from: t.pieces[0].from, soft: true, hangs: true }] };
}
/** One of these, from the shelf or out of another one's box. Leads hang from the end that's plugged in. */
export const get = (id: string, as = id): Thing => { if (boxes.some((b) => b.id === id)) return boxLead(id, as); const t = thing(id, { id: as }); return t.pieces[0].soft ? { ...t, pieces: t.pieces.map((p) => ({ ...p, hangs: true })) } : t; };
export const endOf = (t: Thing, id: string): End => {
  const p = t.ports.find((x): x is Port<"plug"> => x.id === id && x.kind === "plug"); if (!p) throw new Error(`${t.id} has no plug called ${id}`); const of = kindOf(t), { type, pins } = p.is, soft = !!t.pieces[0].soft || !!INSIDE[of]?.cell;
  return { of, port: id, type, pins: [...pins, ...(INSIDE[of]?.more?.[id] ?? []).map((name) => ({ name }))], side: /socket/.test(type) ? "socket" : /pins/.test(type) ? "plug" : soft !== ODD.has(`${of}.${id}`) ? "plug" : "socket" };
};
export const endsOf = (t: Thing): End[] => t.ports.filter((p) => p.kind === "plug").map((p) => endOf(t, p.id));
/** Do these two go together, in how many ways, and how do you tell which is right? */
export function fits(a: End, b: End): { ways: number; tell?: string } | null { if (a.side === b.side) return null; const l = LOOK.find((x) => (x.a === a.type && x.b === b.type) || (x.a === b.type && x.b === a.type)); return l ? { ways: l.ways, tell: l.tell } : a.type === b.type && /^(JST|Grove)/.test(a.type) ? { ways: 1 } : null; }
/** Which pin meets which. By name where both ends use the same names, or else by what's on them: that's how a person goes by the colours. */
export function pairs(a: Pin[], b: Pin[]): [string, string][] { const same = a.filter((p) => b.some((q) => q.name === p.name)); if (same.length > 1) return same.map((p) => [p.name, p.name]); const left = [...b]; return a.flatMap((p): [string, string][] => { const i = p.net && p.net !== "-" ? left.findIndex((q) => q.net === p.net) : -1; return i < 0 ? [] : [[p.name, left.splice(i, 1)[0].name]]; }); }
/** How long a lead is, or the lead that's fixed to something, mm: the least it could be, or the most. */
export const longOf = (t: Thing, most?: boolean): number => { const k = kindOf(t), b = boxes.find((x) => x.id === k); if (b) return b.long[most ? 1 : 0]; const n = about(k).numbers; return (n.length_mm ?? n.lead_mm)?.v ?? 0; };

// ---- getting from one end to another ----
/** Leads, one after another, from an end that's still open to a socket. */
export type Chain = { leads: { kind: string; in: string; out: string }[]; to: End; price: number };
let list: { kind: string; ends: End[]; price: number }[] | undefined;
/** Everything on the shelf that is a lead: it bends, and has a plug at both ends. */
const leads = () => (list ??= ids().filter((id) => !about(id).per).flatMap((id) => { const t = thing(id), e = t.pieces[0].soft ? endsOf(t) : []; return e.length === 2 ? [{ kind: id, ends: e, price: about(id).price }] : []; }));
/** Every way there with no more leads than this, cheapest first. A lead that comes in the box can only be the first. */
export function ways(from: End, to: End[], most = 3): Chain[] {
  const out: Chain[] = [], box = INSIDE[from.of]?.box, own = box?.from === from.port ? [{ kind: box.id, ends: endsOf(boxLead(box.id, box.id)), price: 0 }] : [];
  const go = (at: End, used: Chain["leads"], price: number) => { for (const t of to) if (fits(at, t)) out.push({ leads: used, to: t, price }); if (used.length < most) for (const l of [...(used.length ? [] : own), ...leads()]) l.ends.forEach((e, i) => { if (fits(at, e)) go(l.ends[1 - i], [...used, { kind: l.kind, in: e.port, out: l.ends[1 - i].port }], price + l.price); }); };
  go(from, [], 0); return out.sort((a, b) => a.price - b.price || a.leads.length - b.leads.length);
}

// ---- following the wires of a design ----
type Some = Pick<Draft, "things" | "mates">; const plugged = (d: Some) => { const by = new Map(d.things.map((t) => [t.thing.id, t.thing])); return d.mates.flatMap((m) => { const [s, t] = [by.get(m.a[0]), by.get(m.b[0])], is = (x: Thing, p: string) => x.ports.find((q) => q.id === p)?.kind === "plug"; return s && t && is(s, m.a[1]) && is(t, m.b[1]) ? [{ s, t, a: endOf(s, m.a[1]), b: endOf(t, m.b[1]), m }] : []; }); };
/** Which pins are one wire. */
export type Wires = { /** Everything on the same wire as this pin, itself too. */ on(thing: string, pin: string): { thing: Thing; pin: string }[]; joined(a: [thing: string, pin: string], b: [thing: string, pin: string]): boolean };
export function follow(d: Some): Wires {
  const up = new Map<string, string>(), by = new Map(d.things.map((t) => [t.thing.id, t.thing])), root = (k: string): string => { const p = up.get(k); if (p === undefined) { up.set(k, k); return k; } if (p === k) return k; const r = root(p); up.set(k, r); return r; }, key = (t: string, p: string) => `${t}|${p}`, tie = (a: string, b: string) => up.set(root(a), root(b));
  for (const t of by.values()) { const e = endsOf(t); for (const x of e) for (const p of x.pins) root(key(t.id, `${x.port}.${p.name}`)); for (const l of insideOf(t)?.same ?? []) for (const p of l.slice(1)) tie(key(t.id, l[0]), key(t.id, p)); if (t.pieces[0].soft && e.length === 2) for (const [a, b] of pairs(e[0].pins, e[1].pins)) tie(key(t.id, `${e[0].port}.${a}`), key(t.id, `${e[1].port}.${b}`)); }
  for (const { s, t, a, b } of plugged(d)) if (fits(a, b)) for (const [p, q] of pairs(a.pins, b.pins)) tie(key(s.id, `${a.port}.${p}`), key(t.id, `${b.port}.${q}`));
  return { on: (t, p) => { const r = root(key(t, p)); return [...up.keys()].filter((k) => root(k) === r).flatMap((k) => { const i = k.indexOf("|"), x = by.get(k.slice(0, i)); return x ? [{ thing: x, pin: k.slice(i + 1) }] : []; }); }, joined: (a, b) => root(key(...a)) === root(key(...b)) };
}
type Has<K extends keyof Inside> = { thing: Thing; is: NonNullable<Inside[K]> };
/** What the wires of a design come to: what runs, what feeds it, what it listens to, and what it shows. A part that isn't joined right isn't in it. */
export type Circuit = { chip?: Has<"chip">; power?: Has<"power">; cell?: Has<"cell">; /** Everything it can read, by the chip's own number for the pin. */ ears: (Has<"feels"> & { pin: number })[]; screen?: Has<"screen"> & { sda: number; scl: number }; button?: Has<"button"> & { pin: number }; /** Where power comes in from outside. */ usb?: { thing: Thing; port: string } };
export function circuit(d: Some): Circuit {
  const w = follow(d), of = <K extends keyof Inside>(k: K): Has<K>[] => d.things.flatMap(({ thing: t }) => { const is = insideOf(t)?.[k]; return is ? [{ thing: t, is: is as NonNullable<Inside[K]> }] : []; }), both = (a: Thing, p: Pair, b: Thing, q: Pair) => w.joined([a.id, p[0]], [b.id, q[0]]) && w.joined([a.id, p[1]], [b.id, q[1]]) && !w.joined([a.id, p[0]], [a.id, p[1]]), [chip] = of("chip"), c: Circuit = { ears: [] }; if (!chip) return c;
  const power = of("power").find((p) => both(p.thing, p.is.gives, chip.thing, chip.is.feed)), leg = (t: Thing, pin: string) => { const at = w.on(t.id, pin).find((x) => x.thing.id === chip.thing.id && x.pin.startsWith(`${chip.is.at}.`)); return at && chip.is.pins[at.pin.slice(chip.is.at.length + 1)]; };
  c.chip = chip; if (!power) return c; c.power = power; c.cell = of("cell").find((x) => insideOf(x.thing)!.round === insideOf(power.thing)!.round && both(x.thing, [x.is.plus, x.is.minus], power.thing, power.is.cell));
  c.ears = of("feels").flatMap((x) => { const pin = leg(x.thing, x.is.signal), n = about(kindOf(x.thing)).numbers; return pin !== undefined && both(x.thing, x.is.feed, power.thing, power.is.gives) && power.is.volts >= n[x.is.volts[0]].v && power.is.volts <= n[x.is.volts[1]].v ? [{ ...x, pin }] : []; });
  for (const s of of("screen")) { const [sda, scl] = [leg(s.thing, s.is.sda), leg(s.thing, s.is.scl)]; if (sda !== undefined && scl !== undefined) c.screen ??= { ...s, sda, scl }; } for (const b of of("button")) { const pin = leg(b.thing, b.is.pin); if (pin !== undefined) c.button ??= { ...b, pin }; }
  const usb = w.on(power.thing.id, power.is.usb).find((x) => x.thing.ports.some((p) => p.id === x.pin.split(".")[0] && p.kind === "plug" && /USB/.test(p.is.type))); if (usb) c.usb = { thing: usb.thing, port: usb.pin.split(".")[0] }; return c;
}
/** What a lithium cell gives on average, V. */ export const CELL = 3.7;
/** What everything takes together, mA: out of its steady supply, and what that comes to out of the cell. `busy` is the share of its time the chip works, `screen` what the screen takes, mA. */
export function draws(c: Circuit, o: { busy: number; screen: number; asleep?: boolean }): { rail: number; cell: number; sums: [string, string][] } {
  if (!c.chip || !c.power) return { rail: 0, cell: 0, sums: [] }; const n = about(kindOf(c.chip.thing)).numbers, t = c.chip.is.takes, chip = o.asleep ? n[t.asleep].v : n[t.idle].v + o.busy * (n[t.busy].v - n[t.idle].v), ears = c.ears.reduce((a, x) => a + about(kindOf(x.thing)).numbers[x.is.takes].v, 0), rail = chip + ears + o.screen + c.power.is.own, cell = (rail * c.power.is.volts) / (CELL * c.power.is.good), s = (v: number) => `${v.toFixed(v < 1 ? 2 : 1)} mA`;
  return { rail, cell, sums: [["The computer", s(chip)], ["What it listens with", s(ears)], ["The screen", s(o.screen)], ["The base's own chips, a guess", s(c.power.is.own)], [`Out of the cell: ${rail.toFixed(1)} mA × ${c.power.is.volts} V / (${CELL} V × ${c.power.is.good})`, s(cell)]] };
}

/** A lead has to reach with a fifth to spare. */
export const SLACK = 1.2;
const short = (t: Thing) => t.name.replace(/^The /, "the ").split(/[:,(]/)[0].trim();
/** Every joint in a design that carries electricity, pin by pin, and whether what feeds it can. */
export function wiring(d: Some): Finding[] {
  const out: Finding[] = [], c = circuit(d), say = (f: Parameters<typeof finding>[0]) => out.push(finding(f));
  for (const p of plugged(d)) {
    const [s, t, a, b] = p.a.side === "plug" ? [p.s, p.t, p.a, p.b] : [p.t, p.s, p.b, p.a], f = fits(a, b), what = `${short(s)} into ${short(t)}`, id = `${s.id}.${a.port}`; if (!f) { const known = !!INSIDE[a.of] && !!INSIDE[b.of]; say({ id: `plug-${id}`, name: `Plug: ${what}`, value: 1, limit: 0.5, unit: "wrong", better: "less", ...(known ? {} : { advice: true }), says: known ? `${a.type} doesn't go into ${b.type}.` : `Nobody has written down here whether ${a.type} goes into ${b.type}. Look at both before you buy them.`, how: "Looked up in the table of what plugs into what." }); continue; }
    const l = pairs(a.pins, b.pins).map(([p, q]) => [a.pins.find((x) => x.name === p)!, b.pins.find((x) => x.name === q)!]), bad = l.filter(([p, q]) => (p.net && q.net && p.net !== q.net) || (p.net === "level" ? Math.max(p.volts ?? 0, q.volts ?? 0) > 3.6 : Math.abs((p.volts ?? 0) - (q.volts ?? p.volts ?? 0)) > 0.4)), cell = INSIDE[a.of]?.cell || INSIDE[b.of]?.cell, turned = !!cell && INSIDE[a.of]?.round !== INSIDE[b.of]?.round;
    say({ id: `plug-${id}`, name: `Plug: ${what}`, value: bad.length + (turned ? 1 : 0), limit: 0.5, unit: "wrong", better: "less", says: bad.length ? `${bad[0][0].name} carries ${bad[0][0].net}, and it meets ${bad[0][1].net}.` : turned ? "They're wired the other way round from each other, so plus would meet minus." : `${l.map(([p, q]) => (p.name === q.name ? p.name : `${p.name} meets ${q.name}`)).join(", ")}.`, how: "What's on each pin, from the makers' own pages and board files.", ...(cell ? { source: FROM.wiring } : {}) });
    if (f.ways > 1) say({ id: `look-${id}`, name: `It also goes in wrong: ${what}`, value: f.ways, limit: 1, unit: "ways", better: "less", advice: true, says: f.tell!, how: "Nothing in the shape of these two stops you." });
  }
  if (c.power) {
    const it = c.power, volts = it.is.volts; for (const { thing: t } of d.things) { const f = insideOf(t)?.feels; if (!f) continue; const n = about(kindOf(t)).numbers, lo = n[f.volts[0]].v, hi = n[f.volts[1]].v, on = c.ears.some((e) => e.thing.id === t.id); say({ id: `volts-${t.id}`, name: `The right voltage for the ${short(t).toLowerCase()}`, value: on ? volts : 0, limit: lo, unit: "V", better: "more", says: on ? `It gets ${volts} V, and it works on ${lo} to ${hi} V.${volts - lo < 0.1 ? ` That's only just enough: with the parts that set it a little out, it's ${it.is.least} V. Its number may drift then, and when the battery is nearly empty.` : ""}` : "It isn't joined up right.", how: "The base's own voltage, worked out from the two resistors that set it.", source: FROM.wiring }); }
    if (c.cell) { const fills = about(kindOf(it.thing)).numbers[it.is.fills].v, amps = c.cell.thing.ports.flatMap((p) => (p.kind === "plug" ? (p as Port<"plug">).is.pins : [])).reduce((a, p) => Math.min(a, p.amps ?? Infinity), Infinity) * 1000, takes = draws(c, { busy: 1, screen: 24 }).cell; say({ id: "cell-fills", name: "Charged no faster than it likes", value: fills, limit: amps, unit: "mA", better: "less", says: `The base fills it with up to ${fills} mA, and it may have ${amps} mA.`, how: "The two makers' own figures." }); say({ id: "cell-gives", name: "Enough from the cell", value: takes, limit: amps, unit: "mA", better: "less", says: `Everything flat out takes about ${Math.round(takes)} mA, and the cell gives up to ${amps} mA.`, how: "What each part takes, added up.", sums: draws(c, { busy: 1, screen: 24 }).sums }); }
  } return out;
}
/** Every row of leads, or the lead that's fixed to something, from one end to the other, and how long it is at least and at most. */
export type Row = { a: [thing: string, port: string]; b: [thing: string, port: string]; long: number; most: number; leads: Thing[] };
export function rowsOf(d: Some): Row[] {
  const p = plugged(d), lead = (t: Thing) => !!t.pieces[0].soft && !insideOf(t)?.cell, out: Row[] = [], seen = new Set<string>(); for (const { s, t, a, b } of p) {
    if (insideOf(s)?.cell || insideOf(t)?.cell) out.push({ a: [s.id, a.port], b: [t.id, b.port], ...((l: Thing) => ({ long: longOf(l), most: longOf(l, true) }))(insideOf(s)?.cell ? s : t), leads: [] });
    if (!lead(s) && !lead(t)) continue; const leads: Thing[] = [], ends: [string, string][] = [], go = (x: Thing) => { if (seen.has(x.id)) return; seen.add(x.id); leads.push(x); for (const q of p) { const other = q.s.id === x.id ? { t: q.t, at: q.b.port } : q.t.id === x.id ? { t: q.s, at: q.a.port } : null; if (!other) continue; if (lead(other.t)) go(other.t); else ends.push([other.t.id, other.at]); } }; go(lead(s) ? s : t);
    if (ends.length === 2) out.push({ a: ends[0], b: ends[1], long: leads.reduce((x, y) => x + longOf(y), 0), most: leads.reduce((x, y) => x + longOf(y, true), 0), leads });
  } return out;
}
/** The leads of a row in the order they come, from its first end, and which of its plugs each one starts with. */
export function inOrder(d: Some, r: Row): { lead: Thing; from: string }[] {
  const out: { lead: Thing; from: string }[] = []; let at = r.a; for (;;) { const here = at.join("|"), next = d.mates.flatMap((m) => (m.a.join("|") === here ? [m.b] : m.b.join("|") === here ? [m.a] : [])).find(([t]) => r.leads.some((x) => x.id === t) && !out.some((x) => x.lead.id === t)); if (!next) return out; const lead = r.leads.find((x) => x.id === next[0])!; out.push({ lead, from: next[1] }); at = [lead.id, lead.ports.find((p) => p.kind === "plug" && p.id !== next[1])!.id]; }
}
/** Does each lead get from one end to the other with a fifth to spare? For once everything has its place. */
export const reaches = (d: Some): Finding[] => rowsOf(d).map(({ a, b, long, leads }) => { const far = len(sub(spotOf(d, a).at, spotOf(d, b).at) as Vec), name = (r: [string, string]) => short(d.things.find((x) => x.thing.id === r[0])!.thing).toLowerCase(); return finding({ id: `reach-${a.join(".")}`, name: `The lead from the ${name(a)} reaches`, value: far * SLACK, limit: long, unit: "mm", better: "less", says: `It has ${Math.round(far)} mm to go to the ${name(b)}, and it's at least ${long} mm long.`, how: "Straight from end to end, and a fifth more. The rest of it folds up in the room that's left for it.", ...(leads.some((x) => boxes.some((q) => q.id === kindOf(x))) ? { limits: "Nobody says how long the lead in the box is. The maker's loose ones are 300 mm, and 200 is what's counted on here." } : {}) }); });
