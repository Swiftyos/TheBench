// Running on a charge. It's switched on with a full battery in a room about as loud as people talking, and left running. How long it goes is what the battery holds against what everything takes together, with the screen showing what its program really puts on it.
import { USABLE, type Feeds } from "../blocks/cell";
import type { Runs } from "../blocks/small-computer";
import { draws, kindOf } from "../blocks/wires";
import { about } from "../shelf";
import type { Measure } from "../types";
import { comesLoose } from "./outside";
import { joined, reading } from "./reading";

/** The share of the chip's time that goes into looking at what it hears and the sums for that: 200 looks a second, at 0.3 thousandths of a second each. A guess on the high side: nobody has timed it. */ const LOOKS = 0.06;

export const lasts: Measure = {
  id: "lasts", says: "run for so many hours on a charge", fact: "Runs for", hears: /\b(?:battery|batteries|rechargeable|on (?:a|one) charge|hours)\b/i, unit: "hours", better: "more", usual: { want: 5, with: {} }, also: ["charges"],
  needs: (j) => [{ does: "feeds", with: { hours: j.least ?? 5 }, as: "feed" }], line: (j) => `Runs ${j.least} hours on a charge.`,
  tries: (j, { got, worst }) => `Fill its battery, pull its lead out and leave it switched on, with a clock beside it. The drawing says it runs for ${got.toFixed(1)} hours, and for ${worst.toFixed(1)} if its battery holds less or its parts take more than their makers say. Both at once can make it less. You asked for ${j.least}. If it stops much sooner, look whether the battery was full. After a year or two it holds less, and some of that is allowed for already.`,
  run(t) {
    const loose = comesLoose(t); if (loose) throw new Error(`The ${loose} isn't held by anything.`); const c = joined(t); if (!c.cell) throw new Error("There's no battery that can feed it."); if (!c.chip) throw new Error("There's nothing to run.");
    const r = reading(t, c, { kind: "pink", dba: 60 }); if (r.broke) throw new Error(`Its program stops: ${r.broke}.`); if (r.number === null) throw new Error(`It runs, but shows "${r.words}".`); return hours(about(kindOf(c.cell.thing)).numbers[c.cell.is.mah].v * t.get<Feeds>(c.cell.thing.id).full, draws(c, { busy: Math.min(1, r.busy + LOOKS), screen: r.screen }).cell * t.get<Runs>(c.chip.thing.id).takes);
  } };
const hours = (mah: number, mA: number) => (mah * USABLE) / mA;
