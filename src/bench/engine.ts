// Rules, power, checks, wiring and shopping list. Plain arithmetic, no model involved.
import { ACTION, PART, PARTS, PICO_PINS, SIGNAL, type PartId, type Wire } from "./catalogue";
import type { Condition, Rule, Spec } from "./spec";

// ---- behaviour (the same logic is generated into main.py; tests compare the two) ----
export type Readings = Record<string, number | null>;
export type Outputs = Partial<Record<PartId, { verb: string; value: number }>>;

const met = (c: Condition, r: Readings, was = false) => {
  if (c.if === "always") return true;
  const v = r[c.if], slack = was ? SIGNAL[c.if].band : 0;
  return v != null && (c.op === "above" ? v > c.at - slack : v < c.at + slack);
};
/** What the rules remember between looks: when each hold ends, and whether each condition was already met. */
export type Memory = { until: number[]; was: [boolean, boolean][] };
export const memory = (): Memory => ({ until: [], was: [] });
/** Straight line from the sensor's range onto the output's. */
export function track(r: Rule, v: number) {
  const s = SIGNAL[r.if], a = ACTION[r.do];
  return a.min + Math.min(1, Math.max(0, (v - s.min) / (s.max - s.min))) * (r.to - a.min);
}
/** Later rules win. Times are in ms. */
export function decide(rules: Rule[], readings: Readings, { until, was }: Memory, now: number): Outputs {
  const out: Outputs = {};
  rules.forEach((r, i) => {
    const v = readings[r.if];
    const a = r.follow ? v != null : met(r, readings, was[i]?.[0]), b = !r.and || met(r.and, readings, was[i]?.[1]), on = a && b;
    was[i] = [a, b];
    if (on) until[i] = now + (r.hold ?? 0) * 1000;
    if (on || (r.hold && now < (until[i] ?? 0))) {
      const [part, verb] = r.do.split(".");
      out[part as PartId] = { verb, value: r.follow ? track(r, v!) : r.to };
    }
  });
  // A rover that has lost its eye must not keep driving.
  if ("distance.cm" in readings && readings["distance.cm"] == null) delete out.wheels;
  return out;
}

/** Plays every rule through the real rule engine. `blocked` means it can never be seen, and why. */
export type Rehearsal = { rule: number; on: boolean; off: boolean; blocked?: "never" | number };
export function rehearse(rules: Rule[]): Rehearsal[] {
  const spots = (c: Condition): number[] => {
    if (c.if === "always") return [0];
    const s = SIGNAL[c.if]; if (s.toggle) return [c.op === "above" ? 1 : 0];
    const edge = c.op === "above" ? s.max : s.min; return [c.at + (c.op === "above" ? s.step : -s.step), (c.at + edge) / 2, edge].filter((v) => v >= s.min && v <= s.max && (c.op === "above" ? v > c.at : v < c.at));
  };
  const rest: Readings = Object.fromEntries(rules.flatMap((r) => [r.if, r.and?.if]).filter((x): x is string => !!x && x !== "always").map((x) => [x, SIGNAL[x].rest]));
  return rules.map((r, i) => {
    const [part, verb] = r.do.split(".") as [PartId, string], a = r.follow ? [SIGNAL[r.if].min, SIGNAL[r.if].rest, SIGNAL[r.if].max] : spots(r), b = r.and ? spots(r.and) : [null];
    const cases = a.flatMap((x) => b.map((y): Readings => ({ ...rest, ...(r.if === "always" ? {} : { [r.if]: x }), ...(r.and ? { [r.and.if]: y } : {}) })));
    if (!cases.length) return { rule: i, on: false, off: false, blocked: "never" };
    const alone = (x: Readings) => decide([{ ...r, hold: 0 }], x, memory(), 0)[part]?.verb === verb;
    const on = cases.every(alone), idle = r.if === "always" || r.follow ? true : !alone({ ...cases[0], [r.if]: r.op === "above" ? r.at : r.at });
    // Which later rule for the same part is on every single time this one is?
    const boss = rules.findIndex((q, j) => j > i && q.do.startsWith(part + ".") && cases.every((x) => decide([{ ...q, hold: 0 }], x, memory(), 0)[part]));
    return { rule: i, on, off: idle, ...(boss >= 0 ? { blocked: boss } : {}) };
  });
}

/** Later rules win, so a broad rule added last can hide a narrow one. Put broad rules first and drop true repeats. */
export function settle(rules: Rule[]): Rule[] {
  let now = rules;
  const hidden = (list: Rule[]) => rehearse(list).filter((r) => typeof r.blocked === "number").length;
  for (let left = rules.length ** 2; left > 0; left--) {
    const hit = rehearse(now).find((r) => typeof r.blocked === "number");
    if (!hit) break;
    const i = hit.rule, j = hit.blocked as number, moved = [...now.slice(0, i), now[j], ...now.slice(i, j), ...now.slice(j + 1)];
    if (hidden(moved) < hidden(now)) { now = moved; continue; }
    const when = (r: Rule) => JSON.stringify([r.if, r.op, r.at, r.and]);
    if (when(now[i]) !== when(now[j])) break;
    now = now.filter((_, k) => k !== i);
  }
  return now;
}

// ---- power ----
const PICO = { typical: 30, peak: 95 };
const DUTY: Partial<Record<PartId, number>> = { servo: 0.05, pump: 0.01, buzzer: 0.05, lights: 0.3, lamp: 0.3 };
export const AA_MAH = 2000;
export function powerBudget(spec: Spec) {
  let average = PICO.typical, peak = PICO.peak;
  for (const id of spec.parts) {
    average += PART[id].mA.typical * (DUTY[id] ?? 1);
    peak += PART[id].mA.peak;
  }
  return { average: Math.round(average), peak, hours: spec.power === "battery" ? AA_MAH / average : null };
}

// ---- checks ----
export type Check = { level: "ok" | "warn" | "stop"; title: string; detail: string };
export function check(spec: Spec, size?: { w: number; h: number; d: number }, solid = true): Check[] {
  const out: Check[] = [];
  const add = (level: Check["level"], title: string, detail: string) => out.push({ level, title, detail });
  const has = (id: PartId) => spec.parts.includes(id);
  const p = powerBudget(spec);

  if (!spec.parts.length) add("stop", "Nothing in it yet", "Add at least one part from the shelf.");
  else if (!spec.rules.length && !(has("screen") && spec.screen)) add("stop", "It doesn't do anything yet", "Add a rule, or a screen to show a reading.");
  else add("ok", "It has a job", spec.rules.length ? `${spec.rules.length} rule${spec.rules.length > 1 ? "s" : ""}, all wired to parts in this build.` : "Shows a live reading.");

  const idle = PARTS.filter((x) => has(x.id) && x.id !== "screen" && !spec.rules.some((r) => [r.if, r.and?.if, r.do].some((s) => s?.startsWith(x.id + "."))) && !spec.screen?.startsWith(x.id + "."));
  if (idle.length) add("warn", "Parts with no job", `${idle.map((x) => x.name).join(", ")}: no rule uses ${idle.length > 1 ? "them" : "it"}. Add a rule or save the money.`);

  for (const r of rehearse(spec.rules)) if (r.blocked === "never") add("warn", `Rule ${r.rule + 1} can never happen`, "Its number is at the very end of what the sensor can read. Move it."); else if (r.blocked != null) add("warn", `Rule ${r.blocked + 1} always beats rule ${r.rule + 1}`, "Later rules win. Put the more particular one last, or delete it.");

  if (spec.power === "usb") {
    if (p.peak > 1000) add("stop", "Too hungry for USB", `Could peak at ${p.peak} mA. Remove a motor, or switch to batteries.`);
    else if (p.peak > 500) add("warn", "Use a phone charger", `Could peak at ${p.peak} mA. A laptop port may only give 500 mA, so use a 1 A USB charger.`);
    else add("ok", "USB power is enough", `Peaks around ${p.peak} mA of the 500 mA a USB port gives.`);
  } else {
    const h = p.hours!;
    const life = h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`;
    add(h < 24 && !has("wheels") ? "warn" : "ok", `About ${life} on 3 × AA`, `Averages ${p.average} mA from ${AA_MAH} mAh alkaline cells. An estimate, not a measurement.${has("lights") ? " The light bar turns dim and red in the last quarter." : ""}${h < 100 && !has("wheels") ? " USB suits an always-on build better." : ""}`);
    if (p.peak > 1500) add("warn", "Heavy load for AA cells", `Could peak at ${p.peak} mA. If it resets when motors start, use NiMH cells.`);
    add("warn", "One power source at a time", "Take the batteries out before you plug in USB. The parts list includes a diode that protects them if you forget.");
  }

  if (size) {
    const big = Math.max(size.w, size.h), bed = 220;
    if (big > bed) add("stop", "Too big for most printers", `${Math.round(big)} mm on its longest side. Most beds are ${bed} mm or less.`);
    else add("ok", "Fits the print bed", `${Math.round(size.w)} × ${Math.round(size.h)} × ${Math.round(size.d)} mm. Prints without supports.`);
    add(solid ? "ok" : "stop", solid ? "Case is watertight" : "Case model is broken", solid ? "The solid modeller found closed, printable shells." : "Change the shape settings and try again.");
  }
  if (spec.look.wall < 2) add("warn", "Thin walls", `${spec.look.wall} mm walls flex around the screws. 2.4 mm is a good default.`);
  if (has("soil") || has("pump")) add("warn", "Water nearby", "Mount the case above the pot and tank, and let the cable dip below the case before it enters so drips fall off.");
  if (has("wheels") && !spec.rules.some((r) => (r.if === "distance.cm" || r.and?.if === "distance.cm") && r.do.startsWith("wheels."))) add("warn", "Drives blind", "No rule steers it away from things. Add the distance eye and a rule to turn.");
  if (has("servo") || has("wheels")) add("warn", "Moving parts", "Keep fingers, hair and small children clear. Run it by hand the first time.");
  add("warn", "Print the fit test first", "Cheap modules vary by a millimetre. The thin plate takes minutes and shows whether every hole fits.");
  const order = { stop: 0, warn: 1, ok: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// ---- wiring ----
export type Link = { part: PartId | "power"; partName: string; pin: string; to: string; physical: string; note?: string; color: string };
const HUES = ["#ff8a00", "#2f9e62", "#3f7cff", "#9a5cff", "#d63f9a", "#0fa3a3", "#b08900", "#7a5230"];
export function wiring(spec: Spec): Link[] {
  // Motors and light bars drink from the supply, never from the Pico's small 3.3 V regulator.
  const load = spec.power === "usb" ? { to: "VBUS (5 V)", physical: "40" } : { to: "Battery + (4.5 V), after the switch", physical: "pack" };
  const links: Link[] = [];
  if (spec.power === "battery") {
    links.push({ part: "power", partName: "3 × AA holder", pin: "RED (+)", to: "VSYS", physical: "39", note: "through the on/off switch, then the 1N5817 diode, stripe towards the Pico", color: "#d8322a" });
    links.push({ part: "power", partName: "3 × AA holder", pin: "BLACK (−)", to: "GND", physical: "38", color: "#23221f" });
  }
  let hue = 0;
  for (const id of spec.parts) for (const w of PART[id].wires) {
    const signal = w.to.startsWith("GP");
    const at = w.to === "LOAD" ? load : { to: w.to, physical: w.to === "GND" ? "38" : String(PICO_PINS.indexOf(w.to) + 1) };
    links.push({ part: id, partName: PART[id].name, pin: w.pin, ...at, note: id === "lights" && w.to === "LOAD" && spec.power === "usb" ? "through the 1N4001 diode, stripe towards the light bar" : w.note, color: signal ? HUES[hue++ % HUES.length] : w.to === "GND" ? "#23221f" : "#d8322a" });
  }
  return links;
}
export const gpio = (w: Wire) => (w.to.startsWith("GP") ? Number(w.to.slice(2)) : null);

// ---- shopping ----
/** `shows` ties a row to its stand-in on the drawings. */
export type BomRow = { item: string; qty: number; price: number; why: string; shows?: PartId | "pico" | "battery" };
export function bom(spec: Spec, grams = 0): BomRow[] {
  const rows: BomRow[] = [{ item: "Raspberry Pi Pico with soldered headers", qty: 1, price: 6, why: "The brain", shows: "pico" }];
  for (const id of spec.parts) {
    const p = PART[id];
    rows.push({ item: p.module, qty: 1, price: p.price, why: p.name, shows: id });
    for (const x of p.extras ?? []) rows.push({ item: x.name, qty: 1, price: x.price, why: p.name });
  }
  if (spec.power === "usb") {
    if (spec.parts.includes("lights")) rows.push({ item: "1N4001 diode", qty: 1, price: 0.1, why: "Lets the light bar hear the Pico" });
    if (powerBudget(spec).peak > 500) rows.push({ item: "USB phone charger, 5 V 1 A or more", qty: 1, price: 6, why: "Power. A laptop's socket may not give enough" });
    rows.push({ item: "Micro-USB data cable", qty: 1, price: 3, why: "Power and loading the code" });
  }
  else rows.push({ item: "3 × AA holder with leads", qty: 1, price: 2, why: "Power", shows: "battery" }, { item: "AA cells", qty: 3, price: 0.7, why: "Power" }, { item: "Small on/off switch", qty: 1, price: 0.5, why: "Power" }, { item: "1N5817 diode", qty: 1, price: 0.1, why: "Protects the cells" }, { item: "Micro-USB data cable", qty: 1, price: 3, why: "Loading the code" });
  rows.push({ item: "Jumper wires, female to female", qty: 1, price: 2, why: "Wiring (pack)" }, { item: "M3 × 10 mm screws", qty: 4, price: 0.1, why: "Hold the panel on" }, { item: "M2 × 5 mm screws", qty: 4, price: 0.1, why: "Hold the Pico down" });
  if (grams) rows.push({ item: `PLA filament, about ${Math.round(grams)} g`, qty: 1, price: Math.max(0.1, Math.round(grams * 0.25) / 10), why: "The case" });
  return rows;
}
export const total = (rows: BomRow[]) => rows.reduce((n, r) => n + r.qty * r.price, 0);

// ---- assembly ----
export function steps(spec: Spec): { title: string; body: string }[] {
  const names = spec.parts.map((id) => PART[id]);
  const panel = names.filter((p) => p.face), out = names.filter((p) => p.cable), inside = names.filter((p) => p.inside);
  const list: { title: string; body: string }[] = [
    { title: "Print the fit test", body: "Print fit-test.stl and push each part through its hole. Too tight? Drill or file it, or measure your part and tell whoever shared this build." },
    { title: "Print the case", body: `Print body.stl with its back flat on the bed and panel.stl face down${spec.form === "rover" ? ", plus skid.stl flat side down" : ""}. PLA, 0.2 mm layers, 3 walls, no supports.` },
    { title: "Test on the table first", body: "Load the code and wire everything up loose on the table. Fix problems now, while you can reach them." },
  ];
  if (panel.length) list.push({ title: "Fit the panel parts", body: `From behind, push in: ${panel.map((p) => p.name.toLowerCase()).join(", ")}. A dab of hot glue on the edges holds anything without a nut or screw.` });
  if (spec.form === "rover") list.push({ title: "Fit the drive", body: "Drop the motors between the rails with their shafts through the side holes. Hold them with a zip tie or hot glue, then push the wheels on. Glue the skid under the back edge." });
  list.push({ title: "Fit the Pico", body: "Screw it to the four posts, USB socket facing the slot in the side." });
  if (inside.length || spec.power === "battery") list.push({ title: "Tape in the rest", body: `Use foam tape for the ${[...inside.map((p) => p.inside!.name), ...(spec.power === "battery" ? ["battery holder"] : [])].join(" and the ")}. Nothing metal may touch the Pico.` });
  if (out.length) list.push({ title: "Feed the cables", body: `Pass the ${out.map((p) => p.name.toLowerCase()).join(" and ")} cable through the round side hole. Tie a knot inside so a tug can't reach the wires.` });
  list.push({ title: "Check, then power up", body: "Before power: check every red and black wire against the wiring table. Unplug at once if anything gets hot or smells." });
  list.push({ title: "Close it up", body: "Four M3 screws through the panel. Stop when they're snug; plastic strips easily." });
  return list;
}
