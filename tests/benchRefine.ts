// Change requests with a hand-written answer for each: what must be true after, and what was allowed to move.
// `free` lists what may change. Anything else that moves counts as damage, even if the request was met.
import { ACTION, SIGNAL } from "../src/bench/catalogue";
import { circuit, electricalFaults } from "../src/bench/circuit";
import { STARTERS } from "../src/bench/design";
import { check, decide, memory, rehearse } from "../src/bench/engine";
import { sanitize, type Rule, type Spec } from "../src/bench/spec";

const [basil, dodger, stuffy, flag] = STARTERS.map((s) => s.spec);
const bell = sanitize({ name: "Shed Bell", form: "box", rules: [{ if: "button.pressed", op: "above", do: "buzzer.beep", to: 1200, hold: 2 }], look: { color: "blue", accent: "yellow", label: "RING" } });
const lamp = sanitize({ name: "Dusk Lamp", form: "desk", rules: [{ if: "motion.detected", op: "above", and: { if: "light.level", op: "below", at: 25 }, do: "lights.amber", to: 60, hold: 30 }], look: { color: "bone", accent: "orange" } });
export const BASES = { basil, dodger, stuffy, flag, bell, lamp };
type Free = `r${number}` | "+rule" | "+rules" | `+${string}` | `-${string}` | "color" | "accent" | "corner" | "room" | "wall" | "label" | "name" | "power" | "form" | "screen";
/** `null` wants an honest "can't": nothing changed. */
export type Ask = { on: keyof typeof BASES; ask: string; free: Free[]; want: ((s: Spec) => boolean) | null };

const at = (s: Spec, i: string, d: string) => s.rules.filter((r) => r.if === i && r.do.startsWith(d));
const has = (s: Spec, id: string) => s.parts.includes(id as never);
/** What the build does with these readings. Judges behaviour, however the rules are written. */
const does = (s: Spec, r: Record<string, number>) => { const all = Object.fromEntries(Object.values(SIGNAL).filter((x) => has(s, x.id.split(".")[0])).map((x) => [x.id, r[x.id] ?? x.rest])); return Object.fromEntries(Object.entries(decide(s.rules, all, memory(), 0)).map(([k, v]) => [k, `${v!.verb} ${v!.value}`])) as Record<string, string | undefined>; };
const verb = (s: Spec, r: Record<string, number>, part: string) => does(s, r)[part]?.split(" ")[0];

export const TUNED: Ask[] = [
  { on: "basil", ask: "start watering at 40%", free: ["r1", "r2"], want: (s) => at(s, "soil.moisture", "pump")[0]?.at === 40 },
  { on: "basil", ask: "give it a bit longer, 5 seconds", free: ["r1"], want: (s) => at(s, "soil.moisture", "pump")[0]?.to === 5 },
  { on: "basil", ask: "beep as well when it's dry", free: ["+rule", "+buzzer"], want: (s) => !!does(s, { "soil.moisture": 10 }).buzzer && !does(s, { "soil.moisture": 60 }).buzzer },
  { on: "basil", ask: "I don't need the light", free: ["r2", "-lamp"], want: (s) => !has(s, "lamp") },
  { on: "basil", ask: "lose the screen", free: ["screen", "-screen"], want: (s) => !has(s, "screen") },
  { on: "basil", ask: "make the case white with a red accent", free: ["color", "accent"], want: (s) => s.look.color === "#faf8f0" && s.look.accent === "#d8322a" },
  { on: "basil", ask: "only water it when it's light out", free: ["r1", "r2", "+light"], want: (s) => !!does(s, { "soil.moisture": 10, "light.level": 80 }).pump && !does(s, { "soil.moisture": 10, "light.level": 5 }).pump },
  { on: "basil", ask: "text me when it's watering", free: [], want: null },
  { on: "dodger", ask: "turn away earlier, at 50 cm", free: ["r3", "r4"], want: (s) => verb(s, { "distance.cm": 45 }, "wheels") === "turn" },
  { on: "dodger", ask: "go slower", free: ["r1"], want: (s) => at(s, "always", "wheels.forward")[0]?.to < 60 && at(s, "always", "wheels.forward")[0]?.to >= 15 },
  { on: "dodger", ask: "flash blue instead of red", free: ["r4"], want: (s) => verb(s, { "distance.cm": 15 }, "lights") === "blue" },
  { on: "dodger", ask: "make it back up instead of spinning", free: ["r3"], want: (s) => verb(s, { "distance.cm": 15 }, "wheels") === "back" },
  { on: "dodger", ask: "get rid of the beep", free: ["r5", "-buzzer"], want: (s) => !has(s, "buzzer") },
  { on: "dodger", ask: "keep spinning for 3 seconds", free: ["r3"], want: (s) => at(s, "distance.cm", "wheels.turn")[0]?.hold === 3 },
  { on: "dodger", ask: "a higher pitched beep", free: ["r5"], want: (s) => at(s, "distance.cm", "buzzer")[0]?.to > 900 },
  { on: "dodger", ask: "add a screen that shows the distance", free: ["screen", "+screen"], want: (s) => s.screen === "distance.cm" },
  { on: "stuffy", ask: "go red at 70 instead", free: ["r2", "r3"], want: (s) => verb(s, { "climate.humidity": 72 }, "lights") === "red" && verb(s, { "climate.humidity": 67 }, "lights") === "green" },
  { on: "stuffy", ask: "turn amber above 55, but keep red where it is", free: ["+rule"], want: (s) => verb(s, { "climate.humidity": 60 }, "lights") === "amber" && verb(s, { "climate.humidity": 80 }, "lights") === "red" && verb(s, { "climate.humidity": 40 }, "lights") === "green" },
  { on: "stuffy", ask: "also warn me when it's colder than 16 degrees", free: ["+rules", "+buzzer", "+lamp"], want: (s) => s.rules.some((r) => r.if === "climate.temperature" && r.op === "below" && r.at === 16) },
  { on: "stuffy", ask: "stand it upright", free: ["form"], want: (s) => s.form === "box" },
  { on: "stuffy", ask: "show the temperature instead", free: ["screen"], want: (s) => s.screen === "climate.temperature" },
  { on: "stuffy", ask: "call it Fresh Air", free: ["name", "label"], want: (s) => /^fresh air$/i.test(s.name) },
  { on: "stuffy", ask: "beep for 5 seconds when it goes red", free: ["+rule", "+buzzer"], want: (s) => at(s, "climate.humidity", "buzzer")[0]?.at === 65 && at(s, "climate.humidity", "buzzer")[0]?.hold === 5 },
  { on: "stuffy", ask: "dimmer green please", free: ["r1"], want: (s) => at(s, "always", "lights.green")[0]?.to < 30 && at(s, "always", "lights.green")[0]?.to > 0 },
  { on: "flag", ask: "wave when I'm within a metre", free: ["r1"], want: (s) => at(s, "distance.cm", "servo")[0]?.at === 100 },
  { on: "flag", ask: "hold the flag up for 10 seconds", free: ["r1"], want: (s) => at(s, "distance.cm", "servo")[0]?.hold === 10 },
  { on: "flag", ask: "no noise please", free: ["r2", "-buzzer"], want: (s) => !has(s, "buzzer") },
  { on: "flag", ask: "use a motion sensor instead of the distance one", free: ["r1", "r2", "-distance", "+motion"], want: (s) => !!does(s, { "motion.detected": 1 }).servo && !has(s, "distance") },
  { on: "flag", ask: "light up green when it waves", free: ["+rule", "+lights"], want: (s) => verb(s, { "distance.cm": 40 }, "lights") === "green" && !does(s, { "distance.cm": 150 }).lights },
  { on: "flag", ask: "give me more room inside for the wires", free: ["room"], want: (s) => s.look.room > 0 },
  { on: "flag", ask: "thicker walls, it keeps getting dropped", free: ["wall"], want: (s) => s.look.wall > 2.4 },
  { on: "bell", ask: "flash a light too", free: ["+rule", "+lights", "+lamp"], want: (s) => !!(does(s, { "button.pressed": 1 }).lights || does(s, { "button.pressed": 1 }).lamp) },
  { on: "bell", ask: "ring for 4 seconds", free: ["r1"], want: (s) => at(s, "button.pressed", "buzzer")[0]?.hold === 4 },
  { on: "bell", ask: "ring when someone walks up instead of pressing", free: ["r1", "-button", "+motion", "+distance"], want: (s) => !has(s, "button") && s.rules.length === 1 && /motion|distance/.test(s.rules[0].if) },
  { on: "lamp", ask: "stay on for 2 minutes", free: ["r1"], want: (s) => s.rules[0]?.hold === 120 },
  { on: "lamp", ask: "come on in daylight too", free: ["r1", "-light"], want: (s) => !!does(s, { "motion.detected": 1, "light.level": 90 }).lights },
  { on: "lamp", ask: "brighter", free: ["r1"], want: (s) => s.rules[0]?.to > 60 },
];
/** Written before anything was run and scored once untouched: Nanbeige 20 of 25, LFM3 10 of 25. Its misses were then used, so it no longer counts as unseen. */
export const HELD_OUT: Ask[] = [
  { on: "basil", ask: "it floods the pot, halve the water", free: ["r1"], want: (s) => { const t = at(s, "soil.moisture", "pump")[0]?.to; return t >= 1 && t <= 2; } },
  { on: "basil", ask: "water it before it gets that dry, say 45", free: ["r1", "r2"], want: (s) => at(s, "soil.moisture", "pump")[0]?.at === 45 },
  { on: "basil", ask: "swap the little light for a beep", free: ["r2", "-lamp", "+buzzer"], want: (s) => !has(s, "lamp") && !!does(s, { "soil.moisture": 10 }).buzzer },
  { on: "basil", ask: "I'd like it to say THIRSTY on the front", free: ["label"], want: (s) => /^thirsty$/i.test(s.look.label) },
  { on: "basil", ask: "take the pump out, just warn me", free: ["r1", "-pump", "+rule", "+buzzer"], want: (s) => !has(s, "pump") && !!does(s, { "soil.moisture": 10 }).lamp },
  { on: "dodger", ask: "speed it up to 90", free: ["r1"], want: (s) => at(s, "always", "wheels.forward")[0]?.to === 90 },
  { on: "dodger", ask: "beep at 20 instead of 10", free: ["r5"], want: (s) => at(s, "distance.cm", "buzzer")[0]?.at === 20 },
  { on: "dodger", ask: "paint it pink", free: ["color"], want: (s) => s.look.color === "#ff9ec4" },
  { on: "dodger", ask: "the lights should be blue while it's driving", free: ["r2"], want: (s) => verb(s, { "distance.cm": 150 }, "lights") === "blue" && verb(s, { "distance.cm": 15 }, "lights") === "red" },
  { on: "dodger", ask: "wait until it's 15 cm away before it turns", free: ["r3", "r4"], want: (s) => verb(s, { "distance.cm": 20 }, "wheels") === "forward" && verb(s, { "distance.cm": 12 }, "wheels") === "turn" },
  { on: "stuffy", ask: "warn me at 60", free: ["r2", "r3"], want: (s) => verb(s, { "climate.humidity": 62 }, "lights") === "red" },
  { on: "stuffy", ask: "I don't want the screen flashing", free: ["r3"], want: (s) => !s.rules.some((r) => r.do === "screen.alert") && s.screen === "climate.humidity" },
  { on: "stuffy", ask: "make the red less bright, 40%", free: ["r2"], want: (s) => at(s, "climate.humidity", "lights.red")[0]?.to === 40 },
  { on: "stuffy", ask: "tell me when it's too dry as well, under 30", free: ["+rules", "+buzzer", "+lamp"], want: (s) => s.rules.some((r) => r.if === "climate.humidity" && r.op === "below" && r.at === 30) },
  { on: "flag", ask: "only raise it halfway", free: ["r1"], want: (s) => { const t = at(s, "distance.cm", "servo")[0]?.to; return t >= 70 && t <= 95; } },
  { on: "flag", ask: "wave sooner, from two metres away", free: ["r1"], want: (s) => at(s, "distance.cm", "servo")[0]?.at === 200 },
  { on: "flag", ask: "add a red light when someone is really close", free: ["+rule", "+lights"], want: (s) => verb(s, { "distance.cm": 5 }, "lights") === "red" && !does(s, { "distance.cm": 150 }).lights },
  { on: "flag", ask: "make the corners rounder", free: ["corner"], want: (s) => s.look.corner > 4 },
  { on: "bell", ask: "lower the pitch to 600", free: ["r1"], want: (s) => s.rules[0]?.to === 600 },
  { on: "bell", ask: "add a little light that's always on so I can find it", free: ["+rule", "+lamp", "+lights"], want: (s) => !!(does(s, {}).lamp || does(s, {}).lights) },
  { on: "bell", ask: "let me carry it around the house", free: ["power"], want: (s) => s.power === "battery" },
  { on: "bell", ask: "film whoever rings it", free: [], want: null },
  { on: "lamp", ask: "turn green instead of amber", free: ["r1"], want: (s) => s.rules[0]?.do === "lights.green" },
  { on: "lamp", ask: "forget the motion sensor, just come on when it's dark", free: ["r1", "-motion"], want: (s) => !has(s, "motion") && !!does(s, { "light.level": 5 }).lights && !does(s, { "light.level": 90 }).lights },
  { on: "lamp", ask: "show how bright the room is", free: ["screen", "+screen"], want: (s) => s.screen === "light.level" },
];
/** Written after the last round of tuning and scored once untouched: Nanbeige 20 of 24, LFM3 13 of 24. Three of its misses were then fixed, so write new ones for the next honest score. */
export const FRESH: Ask[] = [
  { on: "basil", ask: "stop it drowning, two seconds is plenty", free: ["r1"], want: (s) => at(s, "soil.moisture", "pump")[0]?.to === 2 },
  { on: "basil", ask: "beep as well as the light, low pitch", free: ["+rule", "+buzzer"], want: (s) => !!does(s, { "soil.moisture": 10 }).buzzer && at(s, "soil.moisture", "buzzer")[0]?.to < 1000 },
  { on: "basil", ask: "show me the soil moisture", free: [], want: null },
  { on: "basil", ask: "let the light come on a little later, under 20%", free: ["r2"], want: (s) => at(s, "soil.moisture", "lamp")[0]?.at === 20 && at(s, "soil.moisture", "pump")[0]?.at === 30 },
  { on: "basil", ask: "make the case rounder", free: ["corner"], want: (s) => s.look.corner > basil.look.corner },
  { on: "dodger", ask: "it bumps into things, give it more warning", free: ["r3", "r4"], want: (s) => { const t = s.rules.find((r) => r.if === "distance.cm" && r.do === "wheels.turn"); return !!t && t.at > 25; } },
  { on: "dodger", ask: "drop the green light, it's distracting", free: ["r2"], want: (s) => !s.rules.some((r) => r.do === "lights.green") && verb(s, { "distance.cm": 15 }, "lights") === "red" },
  { on: "dodger", ask: "drive at half speed", free: ["r1"], want: (s) => { const t = at(s, "always", "wheels.forward")[0]?.to; return t >= 25 && t <= 50; } },
  { on: "dodger", ask: "only drive when I press a button", free: ["r1", "+button"], want: (s) => verb(s, { "button.pressed": 1, "distance.cm": 150 }, "wheels") === "forward" && verb(s, { "distance.cm": 150 }, "wheels") !== "forward" },
  { on: "dodger", ask: "write ZOOM on the front", free: ["label"], want: (s) => /^zoom$/i.test(s.look.label) },
  { on: "stuffy", ask: "red should start at 58", free: ["r2", "r3"], want: (s) => verb(s, { "climate.humidity": 60 }, "lights") === "red" && verb(s, { "climate.humidity": 56 }, "lights") === "green" },
  { on: "stuffy", ask: "go blue when it's hotter than 27 degrees", free: ["+rule"], want: (s) => s.rules.some((r) => r.if === "climate.temperature" && r.op === "above" && r.at === 27 && r.do === "lights.blue") },
  { on: "stuffy", ask: "turn the green light off, only light up when it's bad", free: ["r1"], want: (s) => !does(s, { "climate.humidity": 40 }).lights && verb(s, { "climate.humidity": 80 }, "lights") === "red" },
  { on: "stuffy", ask: "add a buzzer that goes off above 80", free: ["+rule", "+buzzer"], want: (s) => at(s, "climate.humidity", "buzzer")[0]?.at === 80 },
  { on: "stuffy", ask: "warn my phone too", free: [], want: null },
  { on: "flag", ask: "keep the flag up for half a minute", free: ["r1"], want: (s) => at(s, "distance.cm", "servo")[0]?.hold === 30 },
  { on: "flag", ask: "beep from 40 cm, not 20", free: ["r2"], want: (s) => at(s, "distance.cm", "buzzer")[0]?.at === 40 },
  { on: "flag", ask: "make it lilac with a black accent", free: ["color", "accent"], want: (s) => s.look.color === "#b7a6ff" && s.look.accent === "#23221f" },
  { on: "flag", ask: "raise it all the way to 180", free: ["r1"], want: (s) => at(s, "distance.cm", "servo")[0]?.to === 180 },
  { on: "bell", ask: "make it a longer ring, 6 seconds", free: ["r1"], want: (s) => at(s, "button.pressed", "buzzer")[0]?.hold === 6 },
  { on: "bell", ask: "add a red light when it rings, and keep it lit for ten seconds", free: ["+rule", "+lights"], want: (s) => at(s, "button.pressed", "lights.red")[0]?.hold === 10 && at(s, "button.pressed", "buzzer")[0]?.hold === 2 },
  { on: "bell", ask: "the box is too small, my wires don't fit", free: ["room"], want: (s) => s.look.room > 0 },
  { on: "lamp", ask: "only come on when it's really dark, below 10%", free: ["r1"], want: (s) => s.rules[0]?.and?.at === 10 && s.rules[0]?.if === "motion.detected" },
  { on: "lamp", ask: "a softer light, about 30%", free: ["r1"], want: (s) => s.rules[0]?.to === 30 },
];
/** Several changes in a row. Every earlier change has to survive the later ones. */
export const CHAINS: { on: keyof typeof BASES; asks: string[]; want: [string, (s: Spec) => boolean][] }[] = [
  { on: "bell", asks: ["add a red light when it rings", "keep the light on for 10 seconds", "make the case green", "ring lower, at 500"], want: [["red light", (s) => verb(s, { "button.pressed": 1 }, "lights") === "red"], ["10 s", (s) => at(s, "button.pressed", "lights")[0]?.hold === 10], ["green case", (s) => s.look.color === "#2f9e62"], ["500 Hz", (s) => at(s, "button.pressed", "buzzer")[0]?.to === 500], ["still 2 s ring", (s) => at(s, "button.pressed", "buzzer")[0]?.hold === 2]] },
  { on: "flag", asks: ["trigger the flag at 100 cm", "add a screen that shows the distance", "run it on batteries", "drop the beeping"], want: [["100 cm", (s) => at(s, "distance.cm", "servo")[0]?.at === 100], ["screen", (s) => s.screen === "distance.cm"], ["battery", (s) => s.power === "battery"], ["no buzzer", (s) => !has(s, "buzzer")], ["flag angle kept", (s) => at(s, "distance.cm", "servo")[0]?.to === 150]] },
  { on: "stuffy", asks: ["go red at 60", "beep above 75", "make that beep lower, 400 Hz", "rename it Window Boss"], want: [["red at 60", (s) => verb(s, { "climate.humidity": 62 }, "lights") === "red"], ["beep above 75", (s) => at(s, "climate.humidity", "buzzer")[0]?.at === 75], ["400 Hz", (s) => at(s, "climate.humidity", "buzzer")[0]?.to === 400], ["name", (s) => /window boss/i.test(s.name)], ["green kept", (s) => verb(s, { "climate.humidity": 40 }, "lights") === "green"]] },
  { on: "dodger", asks: ["drive at 40%", "add a screen that shows the distance", "make the case black", "turn at 35 cm"], want: [["40%", (s) => at(s, "always", "wheels.forward")[0]?.to === 40], ["screen", (s) => s.screen === "distance.cm"], ["black", (s) => s.look.color === "#23221f"], ["35 cm", (s) => verb(s, { "distance.cm": 33 }, "wheels") === "turn"], ["still drives", (s) => verb(s, { "distance.cm": 150 }, "wheels") === "forward"]] },
  { on: "basil", asks: ["pump for 6 seconds", "only when it's light in the room", "use a red light bar instead of the status light"], want: [["6 s", (s) => at(s, "soil.moisture", "pump")[0]?.to === 6], ["daylight only", (s) => !does(s, { "soil.moisture": 10, "light.level": 5 }).pump && !!does(s, { "soil.moisture": 10, "light.level": 80 }).pump], ["red bar", (s) => verb(s, { "soil.moisture": 10, "light.level": 80 }, "lights") === "red" && !has(s, "lamp")]] },
  { on: "lamp", asks: ["make the light blue", "stay on for 5 minutes", "make it brighter, 90%"], want: [["blue", (s) => s.rules[0]?.do === "lights.blue"], ["300 s", (s) => s.rules[0]?.hold === 300], ["90%", (s) => s.rules[0]?.to === 90], ["still needs dark", (s) => s.rules[0]?.and?.if === "light.level"]] },
];

const same = (a: Rule, b: Rule) => JSON.stringify(sanitize({ rules: [a] }).rules) === JSON.stringify(sanitize({ rules: [b] }).rules);
/** Everything that moved and wasn't allowed to. */
export function damage(before: Spec, after: Spec, free: string[]): string[] {
  const out: string[] = [], ok = (k: string) => free.includes(k);
  before.rules.forEach((r, i) => { if (!ok(`r${i + 1}`) && !after.rules.some((q) => same(q, r))) out.push(`rule ${i + 1} changed`); });
  const added = after.rules.filter((q) => !before.rules.some((r) => same(q, r))).length, allowed = free.filter((f) => /^r\d/.test(f)).length + (ok("+rules") ? 3 : ok("+rule") ? 1 : 0);
  if (added > allowed) out.push(`${added - allowed} extra rule`);
  for (const p of before.parts) if (!after.parts.includes(p) && !ok("-" + p)) out.push(`lost ${p}`);
  for (const p of after.parts) if (!before.parts.includes(p) && !ok("+" + p)) out.push(`gained ${p}`);
  for (const k of ["color", "accent", "corner", "room", "wall", "label"] as const) if (before.look[k] !== after.look[k] && !ok(k)) out.push(`${k} changed`);
  for (const k of ["name", "power", "form", "screen"] as const) if (before[k] !== after[k] && !ok(k)) out.push(`${k} changed`);
  return out;
}
/** Would an engineer sign this off as far as a computer can tell? Only counts what the design itself got wrong. */
export function unsound(s: Spec, before?: Spec): string[] {
  const old = new Set(before ? check(before).map((c) => c.title) : []);
  const out = [...electricalFaults(circuit(s)), ...check(s).filter((c) => c.level === "stop").map((c) => c.title), ...rehearse(s.rules).filter((r) => r.blocked != null || !r.on || !r.off).map((r) => `rule ${r.rule + 1} never shows`)];
  out.push(...check(s).filter((c) => /no job|Drives blind/.test(c.title) && !old.has(c.title)).map((c) => c.title));
  // The numbers should mean something in a real house.
  for (const r of s.rules) for (const c of [r, r.and]) if (c && c.if === "soil.moisture" && c.op === "below" && (c.at < 8 || c.at > 65)) out.push(`soil limit ${c.at}%`); else if (c && c.if === "distance.cm" && c.op === "below" && c.at < 3) out.push(`too close to see: ${c.at} cm`);
  for (const r of s.rules) if (!ACTION[r.do].toggle && r.to === ACTION[r.do].min && !["servo.angle", "buzzer.beep", "pump.dose"].includes(r.do) && !r.follow) out.push(`${r.do} does nothing at ${r.to}`);
  if (s.rules.some((r) => r.do === "wheels.forward") && !s.rules.some((r) => r.do !== "wheels.forward" && r.do.startsWith("wheels.") && [r.if, r.and?.if].includes("distance.cm")) && !s.rules.some((r) => r.do === "wheels.forward" && [r.if, r.and?.if].includes("distance.cm"))) out.push("nothing stops it");
  return out;
}
