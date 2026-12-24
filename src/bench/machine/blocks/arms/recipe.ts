// From the interview's answers to an arm.
import { clamp } from "../../../sim/engine";
import type { Extra } from "../interview";
import { block, KINDS } from "../kit";
import { extrasOn, tuned } from "../make";
import type { Answers, Draft, Recipe } from "../recipe";
import { TYPICAL } from "./pantilt";
import { baseFor } from "./turntable";

// ---- what the interview asks for ----
/** Two thumbs need a taller face, and a speaker has to clear the rim of the lid. */
/** Things that need the middle of a flat face, and how wide they are, mm. */
const MID: Partial<Record<Extra, number>> = { screen: 93, face: 51, code: 52, keys: 78 }, middle = (on: Extra[]) => on.find((x) => MID[x]);
const tallFor = (a: Answers, tall: number) => Math.max(tall, a.extras.includes("gamepad") ? 78 : a.extras.some((x) => ["speaker", "music", "microphone"].includes(x)) ? 58 : 0);
/** Round, unless something flat goes on the front: that would sink into a curved wall, or stick out from it as a strip of lights does. So would two things side by side. The strip needs 138 mm of face, and thumbsticks 42 at each end. */
const shell = (a: Answers, wide: number, tall: number, mine: string[] = []) => { const on = a.extras.filter((x) => !mine.includes(x)), flat = on.some((x) => ["screen", "face", "gamepad", "speaker", "music", "microphone", "card", "code", "keys", "lights"].includes(x)) || on.filter((x) => ["buttons", "dial", "motion"].includes(x)).length > 1, mid = on.includes("gamepad") && middle(on), w = Math.max(wide, on.includes("lights") ? 138 : 0, mid ? MID[mid]! + 84 : 0); return { shape: flat ? "box" : "drum", long: w, wide: w, tall: tallFor(a, tall) }; };
/** Everything asked for that sits on the body. `mine` is what the moving part has itself. The top is taken, so whatever can only stand there is left out, and the log says so. */
const panel = (a: Answers, mine: Parameters<typeof extrasOn>[1] = {}) => extrasOn(a, { camera: "has", grip: null, keyboard: null, handle: null, solar: null, scale: null, gps: { side: "back" }, ...spread(a, mine), ...mine }, "body");
/** Things side by side on the front get stacked, and then the top one meets the lid's rim. So a speaker, a microphone or a card reader moves round to a side when something else wants the front. Thumbsticks take both ends of it, so then only a screen or a number pad stays, between them. */
const spread = (a: Answers, mine: object): Parameters<typeof extrasOn>[1] => {
  const front = a.extras.filter((x) => ["screen", "face", "gamepad", "code", "keys", "buttons", "dial", "lights", "motion", "speaker", "music", "microphone", "card"].includes(x) && !(x in mine)), pad = front.includes("gamepad"), mid = middle(front), may = front.filter((x) => (pad ? x !== "gamepad" && x !== mid : ["speaker", "music", "microphone", "card"].includes(x)));
  return { ...(pad ? { gamepad: { at: [0, 0] as [number, number] } } : {}), ...Object.fromEntries(may.slice(!pad && may.length === front.length ? 1 : 0).map((x, i) => [x, { side: i % 2 ? "right" : "left" }])) };
};
function aiming(a: Answers, has: Parameters<Recipe>[1]): Draft {
  const t = a.ask.toLowerCase(), holds = /telescope|\bmoon\b|\bstars?\b|planets?\b|astro|night sky/.test(t) ? "scope" : /\bphone\b|\btablet\b|selfie/.test(t) ? "phone" : /\b(my|our|his|her) (\w+ )?(camera|dslr|camcorder|webcam|gopro)|dslr|mirrorless|camcorder|camera (mount|gimbal|rig|head)|mount for \w+ camera/.test(t) ? "camera" : /\blamp|\b(spot|flood|stage|search)?light\b|torch|projector|laser/.test(t) || has("lights") ? "light" : "cam", scope = holds === "scope";
  return { body: scope ? shell(a, 226, 46) : shell(a, 112, 54, holds === "light" ? ["lights"] : []), blocks: [block("pantilt", { holds, load: a.load ?? TYPICAL[holds], eye: has("camera") || /follow|track|watch|keeps?\b/.test(t) && !scope, ...(scope ? { speed: 20 } : {}) }, { on: "body", at: [0, 0] }), ...panel(a, holds === "light" ? { lights: "has" } : {})], lives: scope ? "outside" : "inside", plug: !scope, ...(scope ? { minutes: 180 } : {}), done: a.extras };
}
function turning(a: Answers, has: Parameters<Recipe>[1]): Draft {
  const t = a.ask.toLowerCase(), size = Number(a.tune?.["turntable.size"]) || (/cake|pizza|lazy susan|cheese|dining/.test(t) ? 320 : /mini(ature)?s?\b|figurine|figure|jewel|watch/.test(t) ? 140 : /\btv\b|monitor|\bplants?\b/.test(t) ? 360 : 250), speed = /pott(ery|er)|spin ?art|banding/.test(t) ? 45 : /photo|scan|picture|film|product/.test(t) ? 4 : 6, base = baseFor(size);
  return { body: { ...shell(a, base, 50) }, blocks: [block("turntable", { size, load: a.load ?? (size < 200 ? 0.3 : size > 300 ? 5 : 2), speed, eye: has("camera") || /\bscan/.test(t) }, { on: "body", at: [0, 0] }), ...panel(a)], lives: "inside", plug: true, done: a.extras };
}
const COUNT: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, a: 1, an: 1 };
function tapping(a: Answers): Draft {
  const t = a.ask.toLowerCase(), pads = /drum|percussion|\bpads?\b|cymbal|bongo|snare|tambourine/.test(t), keys = !pads && /piano|keyboard|\bkeys?\b|button|switch|door ?bell|synth|press/.test(t), bars = !pads && !keys, piano = /piano|keyboard|synth|\bkeys\b/.test(t), said = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|\ban?\b) (?:\w+ )?(?:notes?|keys?|bars?|drums?|pads?|buttons?|sticks?|bells?|switch(?:es)?|mallets?)\b/g, many = Math.max(0, ...[...t.matchAll(said)].map((m) => COUNT[m[1]] ?? Number(m[1]))), usual = pads ? 3 : keys && !piano ? 1 : 8;
  const set = { notes: clamp(many > 1 || (many === 1 && !/xylo|glock|piano|marimba/.test(t)) ? many : usual, 1, 15), what: pads ? "pads" : keys ? "keys" : "bars", gap: pads ? 110 : keys ? (piano ? 23.5 : 40) : 30, stick: pads ? 160 : 110, high: pads ? 70 : keys ? (piano ? 60 : 30) : 40, push: keys ? (piano ? 0.7 : /light ?switch|wall|socket/.test(t) ? 6 : 3) : 0.3 }, q = tuned(a, "beaters", KINDS.beaters.slots, set), aside = a.extras.some((x) => ["screen", "face", "gamepad", "code", "buttons", "dial", "lights", "microphone", "card"].includes(x)), wide = Math.max((Number(q.notes) - 1) * Number(q.gap) + (bars ? 72 : piano || pads ? 80 : 108), Math.min(a.extras.includes("gamepad") ? 1200 : 340, a.extras.reduce((w, x) => w + (({ screen: 125, face: 70, buttons: 80, dial: 60, speaker: aside ? 0 : 80, microphone: 80, lights: 130, card: 60, code: 65, keys: 90, clock: 70, gps: 40, motion: 36, weather: 28, gamepad: 84, camera: 50 } as Record<string, number>)[x] ?? 0), 0))), back = Object.fromEntries(a.extras.map((x) => [x, ["screen", "face", "lights", "speaker", "music", "microphone", "motion", "buttons", "keys", "dial", "gamepad", "card", "code", "gps", "clock", "remote", "memory", "ai", "computer", "weather"].includes(x) ? { side: aside && ["speaker", "music"].includes(x) ? "left" as const : "back" as const, ...(x === "gamepad" ? { at: [0, 0] as [number, number] } : {}) } : null])); // the sticks take the front and the top
  return { body: { shape: "box", long: 54, wide: clamp(wide, 60, 1200), tall: tallFor(a, 40), ...(wide > 480 ? { of: "ply" } : {}) }, blocks: [block("beaters", set, { on: "body", at: [0, 0] }), ...extrasOn(a, back, "body")], lives: "inside", plug: true, done: a.extras };
}
export const arm: Recipe = (a, has) => {
  if (a.way === "pan and tilt") return aiming(a, has); if (a.way === "turntable") return turning(a, has); if (a.way === "beaters") return tapping(a); const reach = Number(a.tune?.["arm.reach"] ?? 400), wide = Math.round(clamp(68 + reach * 0.16, 104, 190)), said = /\b([3-6]|three|four|five|six)[- ]?(?:axis|axes|joints?\b|jointed|dof\b|degrees? of freedom)/i.exec(a.ask)?.[1].toLowerCase(), joints = said ? COUNT[said] ?? Number(said) : 5, grips = has("grip") || /\b(sort|stack|pick|hold|pour|put|place|grab|grip|fetch|pass|hand|serve|load|chess|tidy|lift|carry|feed)/i.test(a.ask), sees = has("camera") || /colou?r|sort|\bsees?\b|find/i.test(a.ask);
  return { body: shell(a, wide, 66), blocks: [block("arm", { joints, tool: grips ? "grip" : "nose", eye: sees, ...(a.load ? { lift: a.load } : {}) }, { on: "body", at: [0, 0] }), ...panel(a, { grip: "has", arm: "has" })], lives: "inside", plug: true, done: a.extras };
};
