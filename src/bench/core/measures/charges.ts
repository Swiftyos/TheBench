// Charging. Nobody opens it for that: they switch it off the way it's meant to be switched off, push an ordinary lead in from outside, and come back later. Whoever plugs something in and walks away takes it that it charges, so it has to, however they left its switch.
import type { Feeds } from "../blocks/cell";
import type { Runs } from "../blocks/small-computer";
import { draws, kindOf, type Circuit } from "../blocks/wires";
import { about } from "../shelf";
import type { Measure, Port, Trial } from "../types";
import { comesLoose, Outside } from "./outside";
import { joined, reading } from "./reading";

/** The biggest plug a USB-C lead may have, mm, and how far it has to go in from outside. */ const BOOT = [12.35, 6.5];
/** The end of a matchstick, mm, and how far in it reaches. A finger works a switch that's this near the outside. */ const STICK = 2.5, REACH = 20, FINGER = 6;
/** The last part of a charge goes slower and slower: a third more than if it went at full speed all the way. */ const SLOWS = 1.33;

/** What somebody can switch it off with from outside. */
export function switches(t: Trial, c: Circuit, out: Outside): { button: boolean; slide: boolean } {
  const pane = (id: string, port: string) => { const s = out.at(id, port), line = (s.port as Port<"window">).is.line, size = [0, 1].map((k) => Math.max(...line.map((p) => p[k])) - Math.min(...line.map((p) => p[k]))); return { s, w: size[0], h: size[1] }; }, b = c.button && pane(c.button.thing.id, c.button.is.at), slide = c.power?.is.slide, q = c.power && slide ? pane(c.power.thing.id, slide) : null;
  return { button: !!b && !out.inTheWay(b.s, STICK, STICK) && out.behind(b.s) <= REACH, slide: !!q && !out.inTheWay(q.s, q.w, q.h) && out.behind(q.s) <= FINGER };
}
export const charges: Measure = {
  id: "charges", says: "charge through a lead from outside, switched off and shut", fact: "Charges in", hears: /\b(?:charge|charges|charging|recharge|usb)\b/i, unit: "hours", better: "less", usual: { want: 3, with: {} }, needs: () => [{ does: "feeds", with: {}, as: "feed" }], line: (j) => `Charges in under ${j.most} hours through a lead from outside, shut and switched off.`,
  tries: (_j, { worst }) => `Run it until it stops by itself. Push its USB lead in, and switch it off if it starts up. It should be full after ${worst.toFixed(1)} hours. Pull the lead out then, and it should run as long as before. It may get warm, never hot. If it gets hot, pull the lead out at once and don't charge it again. Stay in the room every time it charges. To try whether it really switches off, press its button without its lead in: the screen has to go dark and stay dark. If it lights up again by itself, it isn't sleeping, and its battery will soon be empty.`,
  run(t) {
    const loose = comesLoose(t); if (loose) throw new Error(`The ${loose} isn't held by anything.`); const c = joined(t), out = new Outside(t); if (!c.cell || !c.power) throw new Error("There's no battery that anything can fill."); if (!c.usb) throw new Error("Nothing brings power in from outside.");
    const at = out.at(c.usb.thing.id, c.usb.port), stop = out.inTheWay(at, BOOT[0], BOOT[1]); if (stop) throw new Error(`The lead's plug doesn't go in: the ${stop} is in the way.`); const can = switches(t, c, out); if (!can.button && !can.slide) throw new Error("There's nothing to switch it off with from outside.");
    // Off by a switch in the battery's own wire, nothing gets to the battery either.
    if (can.slide) throw new Error("It doesn't charge with its switch off, because that switch is in the battery's own wire."); const r = reading(t, c, { kind: "pink", dba: 60 }, { press: { from: 1, to: 1.3 } }); if (r.broke || !r.asleep) throw new Error(r.broke ? `Its program stops: ${r.broke}.` : "Its button doesn't switch it off.");
    const n = about(kindOf(c.power.thing)).numbers, mah = about(kindOf(c.cell.thing)).numbers[c.cell.is.mah].v * t.get<Feeds>(c.cell.thing.id).full, into = n[c.power.is.fills].v - draws(c, { busy: 0, screen: 0, asleep: true }).cell * (c.chip ? t.get<Runs>(c.chip.thing.id).takes : 1); return into > 0 ? (mah / into) * SLOWS : Infinity;
  } };
