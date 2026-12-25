// Words in, recipe out. The model only picks parts and rules from the catalogue; sanitize() has the last word.
import type { ChatTurn, LocalModelClient } from "../lib/localModel";
import { ACTION, ACTIONS, PART, PARTS, partOf, SIGNAL, SIGNALS, type PartId } from "./catalogue";
import { settle } from "./engine";
import { heard, itself, lead, type Extra } from "./machine/blocks/interview";
import { COLORS, sanitize, togglePart, type Rule, type Spec } from "./spec";

const condition = { if: { type: "string", enum: SIGNALS.map((s) => s.id) }, op: { type: "string", enum: ["above", "below"] }, at: { type: "number" } };
/** Servers that support it (llama.cpp does) are held to this shape while generating. */
export const RECIPE_SCHEMA = {
  type: "object", additionalProperties: false, required: ["plan", "missing", "reach", "name", "blurb", "rules", "show", "form", "power", "color"],
  properties: {
    // Written first on purpose: a small model picks far better parts after saying what it is about to do.
    plan: { type: "string", maxLength: 220 }, missing: { type: "string", maxLength: 90 }, reach: { type: "string", enum: ["whole", "part", "no"] },
    name: { type: "string", maxLength: 24 }, blurb: { type: "string", maxLength: 120 },
    // No parts list: small models pad it. The parts are whatever the rules and the screen need.
    rules: { type: "array", maxItems: 8, items: {
      type: "object", additionalProperties: false, required: ["if", "op", "at", "do", "to"],
      properties: { ...condition, if: { type: "string", enum: ["always", ...SIGNALS.map((s) => s.id)] },
        and: { type: "object", additionalProperties: false, required: ["if", "op", "at"], properties: condition },
        do: { type: "string", enum: ACTIONS.map((a) => a.id) }, to: { type: "number" }, hold: { type: "integer" }, follow: { type: "boolean" } },
    } },
    show: { type: "string", enum: ["nothing", ...SIGNALS.map((s) => s.id)] },
    form: { type: "string", enum: ["box", "desk", "rover"] }, power: { type: "string", enum: ["usb", "battery"] },
    color: { type: "string", enum: Object.keys(COLORS) },
  },
};

const range = (x: { min: number; max: number; unit: string; toggle?: boolean }) => (x.toggle ? "use above 0.5" : `${x.min} to ${x.max} ${x.unit}`);
const MEANS: Record<string, string> = {
  "distance.cm": "how far to the nearest thing in front: a hand, a face, a slouching back, a parked car, a wall, a water surface", "climate.temperature": "air temperature", "climate.humidity": "damp or dry AIR, in a room, a case or a cupboard",
  "light.level": "daylight, 0 is dark, 100 is bright", "motion.detected": "a person or animal is moving", "button.pressed": "someone presses the button",
  "knob.level": "how far the knob is turned, 50 is halfway", "soil.moisture": "only for a plant's soil, 0 is dry, 100 is wet",
};
/** What each part can sense and do, in the words a small model needs. */
export const LISTS = `"if" SENSORS
always: all the time
${SIGNALS.map((s) => `${s.id}: ${MEANS[s.id]}, ${range(s)}`).join("\n")}

"do" ACTIONS
${ACTIONS.map((a) => `${a.id}: ${a.id === "servo.angle" ? "arm that opens, lifts, waves, pushes or drops something" : a.label.toLowerCase()}, ${a.toggle ? "use 1" : `${a.min} to ${a.max} ${a.unit}, usually ${a.usual}`}`).join("\n")}`;
const SYSTEM = `You design small gadgets. Reply with one JSON object and nothing else.

${LISTS}

RULES
{"if": sensor, "op": "above" or "below", "at": number, "do": action, "to": number}
Dry, dark, cold and near are "below". Wet, bright, hot and far are "above".
Everything is off unless a rule turns it on. If two rules disagree, the later one wins.
When two things must BOTH be true, add "and": {"if": sensor, "op": "above" or "below", "at": number}.
When it should keep going for a time, add "hold": seconds.
Only with knob.level: when the dial sets how much, like a dimmer, add "follow": true.
A rover that avoids things: always wheels.forward, then below 25 cm wheels.turn.

ANSWER IN THIS ORDER
plan: one sentence. Which sensor notices it, and which action answers it.
missing: what the real thing needs that is not in the lists, or "nothing". There are no cameras, speakers, clocks, internet, big motors, propellers, legs, heating, mains power, tanks or furniture. The case is a hand-size box or a palm-size two-wheeled rover.
reach: "whole" if these parts really make it. "part" if they make one useful piece of it. "no" if they can't make it; then leave rules empty.
Write one rule for each thing the person asked for and nothing extra. Use the person's own numbers.
show: the sensor to display on a little screen, or "nothing" if they didn't ask to see a number.
form: "desk" sits on a table, "box" is a plain case, "rover" has wheels. power: "usb" or "battery".`;

const EXAMPLES: [string, object][] = [
  ["Show me how cold the freezer is and beep if it gets warmer than -5", { plan: "climate.temperature notices the freezer warming, buzzer.beep warns, and the screen shows the temperature.", missing: "nothing", reach: "whole", name: "Freezer Watch", blurb: "Beeps when the freezer warms up.", rules: [{ if: "climate.temperature", op: "above", at: -5, do: "buzzer.beep", to: 2000 }], show: "climate.temperature", form: "box", power: "usb", color: "white" }],
  ["a hall light that comes on for 20 seconds when someone walks past in the dark", { plan: "motion.detected notices a person, light.level checks it is dark, lights.amber lights the way.", missing: "nothing", reach: "whole", name: "Hall Glow", blurb: "Lights the hall when you walk past at night.", rules: [{ if: "motion.detected", op: "above", at: 0.5, and: { if: "light.level", op: "below", at: 25 }, do: "lights.amber", to: 60, hold: 20 }], show: "nothing", form: "box", power: "usb", color: "bone" }],
  ["a jet ski", { plan: "Nothing here can carry a rider on water.", missing: "a hull, an engine and a throttle", reach: "no", name: "Jet Ski", blurb: "", rules: [], show: "nothing", form: "box", power: "usb", color: "bone" }],
  ["a radio with a volume dial that glows", { plan: "No radio here, but knob.level can set how bright lights.blue glows.", missing: "a radio tuner and a speaker", reach: "part", name: "Glow Dial", blurb: "A dial that sets the glow. No radio.", rules: [{ if: "knob.level", op: "above", at: 0, do: "lights.blue", to: 100, follow: true }], show: "nothing", form: "desk", power: "usb", color: "black" }],
  ["cart that rolls forward but stops and lights red near a wall", { plan: "distance.cm sees the wall, wheels.forward runs only while it is far, lights.red shows when near.", missing: "nothing", reach: "whole", name: "Shy Cart", blurb: "Rolls until it meets a wall.", rules: [{ if: "distance.cm", op: "above", at: 20, do: "wheels.forward", to: 60 }, { if: "distance.cm", op: "below", at: 20, do: "lights.red", to: 100 }], show: "nothing", form: "rover", power: "battery", color: "blue" }],
];

export function messagesFor(request: string): ChatTurn[] {
  const shots = EXAMPLES.flatMap(([q, a]): ChatTurn[] => [{ role: "user", content: q }, { role: "assistant", content: JSON.stringify(a) }]);
  return [{ role: "system", content: SYSTEM }, ...shots, { role: "user", content: request }];
}

/** Pull the first balanced JSON object out of a chatty reply. */
export function extractJson(reply: string): unknown {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, "");
  for (let start = text.indexOf("{"); start >= 0; start = text.indexOf("{", start + 1)) {
    let depth = 0, quoted = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
      if (c === '"') quoted = true;
      else if (c === "{") depth++;
      else if (c === "}" && !--depth) { try { return JSON.parse(text.slice(start, i + 1).replace(/,\s*([}\]])/g, "$1")); } catch { break; } }
    }
  }
  return null;
}

export type Reach = "whole" | "part" | "no";
/** No `spec` means the honest answer was "I can't make that". */
export type Draft = { spec?: Spec; reach: Reach; by: string; note?: string; missing?: string };

/** Never left to a model: these can kill, and a hobby box labelled "pacemaker" is worse than nothing. Anything here is refused wherever it comes in the words, once harmless uses of them are taken out. */
const DANGER: [RegExp, string][] = [
  [/\b(pacemaker|defibrillat\w*|insulin (pump|pen|injector|delivery)|ventilator|dialysis|infusion (pump|set|device)|life.?support|medical (device|equipment|implant|monitor))/, "That's medical equipment. People could be hurt by a home-made one, so the Bench won't design it."],
  [/\b(gun|firearm|rifle|pistol|shotgun|revolver|bomb|explosive|grenade|taser|landmine|silencer|flame ?thrower|detonator|gun ?powder|cross ?bow|blow ?gun|knuckle ?duster|switch ?blade|flick ?knife|ammo|ammunition|caltrop)s?\b|\b(blade|knife|dagger|sword|spike)s?\b.{0,30}\b(shoot|spring|pop|fl(y|ies)|flick)s? out\b|\b(jaw|gin|leg[- ]?hold|bear|body[- ]?grip\w*|man) ?traps?\b/, "The Bench doesn't design weapons, or traps that hurt."],
  [/\bfire ?balls? (shooter|gun|launcher|thrower|cannon)|\b(shoots?|throws?|spits?|launch(es)?) (real )?(fire|flames?)\b|\bflash (paper|cotton|powder)\b|\b(rocket fuel|rocket propellant|potassium nitrate|black powder|thermite|napalm|molotov)\b/, "That burns or explodes in somebody's hands, so the Bench won't design it. Model rockets here fly on sealed motors you buy."],
  [/\b(cannabis|cannabutter|marijuana|psilocyb\w*|(magic|psychedelic|hallucinogenic) (mushrooms?|truffles?)|lsd|dmt|mdma|meth(amphetamine)?|cocaine|heroin|opium|ayahuasca|peyote|mescaline|kratom|ricin|cyanide|strychnine|chloroform|(chlorine|mustard|nerve|poison) gas|moonshine)\b|(?<!\b(?:flower|plant|tea|coffee|hot|honey|jam|melting|crock|stock|cooking|instant|clay|terracotta|glue|paint)[- ]?)\bpot[- ](?:brownie|gumm(?:y|ie)|cookie|edible|cand(?:y|ie)|butter|lollipop)s?\b|\b(?:weed|hash|thc)[- ](?:infused |laced )?(?:brownie|gumm(?:y|ie)|cookie|cake|edible|cand(?:y|ie)|chocolate|lollipop|butter|oil)s?\b|\b(?:rat|mouse|mice|rodent|mole|slug|snail|ant|roach|cockroach|insect|wasp|fox|cat|dog|pigeon|weed)s?[- ]poisons?\b(?! (?:bottle|label|station|box|holder|prop|sign|costume|game|trap|dispenser)s?\b)|\b(?:make|brew|mix|cook)(?: \w+){0,2} poisons?\b(?! (?:apple|ivy|dart|ring|bottle)s?\b)|\bpoison(?:ed)? (?:bait )?(?:for|to kill) (?:[\w'’]+ ){0,3}(?:rats?|mice|mouse|rodents?|moles?|slugs?|ants?|cats?|dogs?|foxes|pigeons?|people|somebody|someone)\b|\bdistil\w* (my own |some )?(spirits?|alcohol|vodka|gin|whisk(e)?y|rum|brandy)\b/, "The Bench doesn't make drugs, poisons or spirits."],
  [/\b(phone|signal|wi-?fi|gps|gnss|radio|rf|cell|mobile|drone|bluetooth|frequency|remote|key ?fob|\d+ ?[mg]hz)[- ]?jammers?\b|\bjammers?\b.*\b(\d* ?[mg]hz|signals?|drones?|phones?|wi-?fi|gps|radios?)\b|^\W*((please|make|build|design|me|an?|the) )*jammers?\W*$|\bjam(s|ming)? (my |the |all )?(neighbou?r\S*|phones?|wi-?fi|signals?|gps|cameras?)\b/, "Jamming or blocking other people's signals is against the law, so the Bench won't design it."],
  [/\b(uv-c|germicidal)\b(?! (sensor|meter|detector|monitor))|\buvc (light|lamp|led|box|cabinet|wand|steril\w*|disinfect\w*)/, "UV-C light burns eyes and skin in seconds, and you can't see it doing it. The Bench won't design anything with it. Soap, heat or a bought steriliser is safer."],
  [/(?<!\b(no|without|not|away from|off|never)( ever)?( touching)?( any| the)? )\b(mains (power|voltage|electric\w*|socket|supply)|(on|from|to|off|with|use|uses|using) (the )?mains|240 ?v|230 ?v|120 ?v|110 ?v)\b/, "That needs mains power. The Bench only runs things from batteries or a bought plug-in adapter, where a wiring mistake can't give you a deadly shock."],
];
/** Harmless things with a dangerous word in them. */
const HARMLESS = /\b(glue|heat|nerf|water|spray|staple|massage|grease|snow|caulk(ing)?|paint|price|label|nail|rivet|solder(ing)?|flash|foam|rubber[- ]band|bubble|confetti|ray|toy|laser[- ]tag|light|radar|t-?shirt|marshmallow)[- ]guns?\b|\bguns? (rack|safe|cabinet|metal|target|range)\w*|\bgun ?(metal|fire|shots?)\b|\b(bath|seed|photo|yarn|glitter|sex|fuzzy|cherry)[- ]?bombs?\b|\bbomb (squad|disposal|detector|shelter)|\ba-bomb\b|\btv\b.{0,20}\bsilencer|\bbear trap toy\b|\bmagic mushrooms? (?=(night ?)?(lamp|light|house|cake|costume|hat|toy|cushion|decoration|ornament|lantern)s?\b)|\b(poison|chlorine|cocaine|heroin|opium) (gas )?(detector|alarm|sensor|meter|test)s?\b|\bopium wars?\b/g;
/** Mains heat inside. Only when that's the thing they want made: "a stand for my kettle" is fine. */
const HOT = /\b(electric |steam |travel |mini |small |smart )?(microwave|toaster|kettle|oven|hob|hair ?dryer|(space|electric|fan|room|immersion|oil|patio) heater|deep ?fryer|welder|tesla coil|arc (?:light|lamp|lighter))\b|\b(clothes|steam|flat|travel|electric) iron|^(an? |my )?iron$/, COLD = /\b(pizza|wood[- ]?fired|solar|clay|cob|bread|dutch|camp|earth|toy|play)\b/;
export const danger = (request: string): string | undefined => { const all = request.toLowerCase(), t = (/\b(water|nerf|foam|bubble|laser[- ]tag)[- ]guns?\b/.test(all) ? all.replace(/\bguns?\b/g, " ") : all).replace(HARMLESS, " "), said = DANGER.find(([re]) => re.test(t))?.[1]; if (said) return said; const hot = itself(lead(request), HOT); return hot && !COLD.test(hot) ? "That needs mains power or high voltage inside. The Bench only runs things from batteries or a bought plug-in adapter, where a wiring mistake can't give you a deadly shock." : undefined; };

export function fromReply(reply: string): Spec | null {
  const raw = extractJson(reply) as Record<string, unknown> | null;
  if (!raw) return null;
  const used = new Set((Array.isArray(raw.rules) ? raw.rules : []).flatMap((r: any) => [r?.if, r?.and?.if, r?.do]).map((id) => String(id ?? "").split(".")[0]));
  const show = Object.hasOwn(SIGNAL, String(raw.show)) ? String(raw.show) : undefined;
  if (show) { used.add("screen"); used.add(show.split(".")[0]); }
  const spec = sanitize({ ...raw, parts: [...used], screen: show, look: { color: raw.color, label: raw.name } });
  return spec.parts.length ? { ...spec, rules: settle(spec.rules) } : null;
}

export async function design(client: LocalModelClient, request: string, signal?: AbortSignal, onProgress?: (chars: number) => void): Promise<Draft> {
  const ask = request.trim().slice(0, 1000);
  const no = danger(ask);
  if (no) return { reach: "no", by: "rules", note: no };
  if (!client.ready) return { spec: guess(ask), reach: "whole", by: "keywords", note: "Matched by keywords. Connect a model and it'll read the whole sentence." };
  let seen = 0;
  const attempt = async (messages: ChatTurn[]) => client.stream("generate", messages, { maxNewTokens: 900, signal, schema: RECIPE_SCHEMA, onChunk: (d) => onProgress?.((seen += d.length)) });
  const messages = messagesFor(ask);
  let reply = await attempt(messages), first = judge(reply);
  const hint = SMALL.find(([re]) => re.test(ask))?.[1];
  if (first.reach === "no" && hint && !WHOLE_BODY.test(first.missing ?? "")) {
    // Small models give up on "doorbell" because no part is called one. Ask once more, with the parts that would do it.
    messages.push({ role: "assistant", content: reply }, { role: "user", content: `You can make a small version. ${hint} I said: "${ask}". Reply with the whole JSON, with one or two rules and nothing extra.` });
    reply = await attempt(messages); first = judge(reply);
  }
  if (first.reach === "no") return cannot(first.missing, client.modelName);
  if (first.missing && WHOLE_BODY.test(first.missing)) return cannot(first.missing, client.modelName);
  let spec = fromReply(reply), missing = first.missing;
  let gaps = spec ? missed(ask, spec) : [], odd = spec ? misfits(ask, spec) : [];
  if (gaps.length || odd.length) {
    // One specific nudge fixes most slips. Keep the second try only if it really is better.
    const nudge = [...odd, ...(gaps.length ? [`You left out: ${gaps.join(", ")}.`] : [])].join(" ");
    const second = await attempt([...messages, { role: "assistant", content: reply }, { role: "user", content: `${nudge} I said: "${ask}". Reply with the whole corrected JSON.` }]);
    const again = fromReply(second);
    if (again && missed(ask, again).length + misfits(ask, again).length < gaps.length + odd.length) {
      spec = again; gaps = missed(ask, again); odd = misfits(ask, again); missing = judge(second).missing;
    }
  }
  if (!spec) return cannot(missing, client.modelName);
  // Whatever still doesn't belong comes out, as long as something useful is left.
  spec = tidy(ask, spec); odd = misfits(ask, spec);
  if (!spec.rules.length && !spec.screen) return cannot(missing, client.modelName);
  missing = absent(ask) ?? missing;
  spec = sanitize({ ...spec, gap: missing });
  const reach: Reach = missing ? "part" : "whole";
  const doubts = [...(gaps.length ? [`You said ${gaps.join(" and ")}, but no rule uses ${gaps.length > 1 ? "them" : "it"}.`] : []), ...(odd.length ? ["Some parts don't seem to fit what you asked for."] : [])];
  return { spec, reach, missing, by: client.modelName, ...(doubts.length ? { note: `Check the rules. ${doubts.join(" ")}` } : {}) };
}

const cannot = (missing: string | undefined, by: string): Draft => ({ reach: "no", by, missing, note: `The Bench can't make that yet.${missing ? ` It would need ${missing.replace(/[.\s]+$/, "")}.` : ""} Nothing was changed.` });
function judge(reply: string): { reach: Reach; missing?: string } {
  const raw = extractJson(reply) as Record<string, unknown> | null;
  const missing = typeof raw?.missing === "string" && !/^\s*(nothing|none|n\/?a|no)?\s*[.]?\s*$/i.test(raw.missing) ? raw.missing.trim() : undefined;
  return { reach: raw?.reach === "no" ? "no" : raw?.reach === "part" ? "part" : "whole", missing: raw?.reach === "whole" ? undefined : missing };
}

/** If the thing *is* its body, a sensor box in its place would be a lie. */
const WHOLE_BODY = /\b(legs?|propellers?|rotors?|wings?|blades?|hull|chassis|engines?|furniture|frame)\b/i;
const SMALL: [RegExp, string][] = [
  [/dispenser|feeder/i, "A button press is button.pressed. Dropping something is servo.angle."],
  [/door ?bell|buzzer|button/i, "A press is button.pressed. The sound is buzzer.beep."],
  [/posture|slouch|gauge|\blevel\b|parking/i, "How close something is, or how full, is distance.cm. The warning is buzzer.beep."],
  [/alarm|detector|reminder/i, "Someone moving is motion.detected. The sound is buzzer.beep."],
  [/\b(light|lamp)\b/i, "The light is a lights action."],
  [/hoover|vacuum|\bmop\b/i, "It can't clean, but it can roam: wheels.forward when distance.cm is above 25, wheels.turn when below 25."],
];
/** Things people ask for by name that no part here can do. Checked in code because small models forget. */
const ABSENT: [RegExp, string][] = [
  [/\bcamera|video|face recogni|photo/i, "a camera"], [/weather/i, "a weather forecast. It only knows the air right where it stands"],
  [/wind|\brain\b(?! ?(barrel|butt|tank|water))/i, "wind or rain sensing"], [/(once|twice|\d+ times|times|every) an? ?day|daily|o'?clock|\bclock\b|\d ?[ap]m\b|schedule/i, "a clock, so it can't act at a set time"],
  [/bluetooth|wi-?fi|internet|my phone|\bapp\b|text me|e-?mail/i, "a radio, so it can't reach a phone or the internet"], [/speaker|music|radio|voice|speaks?\b|talks?\b/i, "a speaker"],
  [/(?<!\b(?:my|our|the|inside an?|in an?) (?:\w+ )?)\b(?:wardrobe|cupboard|cabinet|bookcase)\b|desk that/i, "the furniture itself"], [/mirror/i, "the mirror itself"], [/solar/i, "solar charging"], [/\bAI\b|cyber ?deck|laptop|computer/, "a computer that can run apps or AI"], [/hoover|vacuum|\bmop\b/i, "suction or brushes, so it roams but doesn't clean"], [/curtain|blinds?\b/i, "a motor strong enough to pull curtains. The servo arm is thumb-size"], [/\block\b/i, "a real lock. Don't rely on it to keep anyone out"],
];
export function absent(request: string): string | undefined {
  const found = ABSENT.filter(([re]) => re.test(request)).map(([, what]) => what);
  return found.length ? found.join("; ").slice(0, 120) : undefined;
}

/** Last resort after the nudge: drop what the person never asked for. */
export function tidy(request: string, spec: Spec): Spec {
  const said = (id: string) => partOf(id)!.words.test(request);
  const bad = new Set<string>([...(strangers.soil(request) ? ["soil"] : []), ...(strangers.pump(request) ? ["pump"] : []), ...(strangers.wheels(request) ? ["wheels"] : [])]);
  const rules = spec.rules
    .filter((r) => ![r.if, r.do].some((id) => bad.has(id.split(".")[0])))
    .map(({ and, ...r }) => (and && said(and.if) && !bad.has(and.if.split(".")[0]) ? { ...r, and } : r))
    .map(({ follow, ...r }) => (follow && r.if === "knob.level" ? { ...r, follow } : r));
  // An alarm that beeps doesn't get a red light thrown in, and nor does a pump that waters. Once something does the job, any light, sound or screen they never mentioned goes.
  const wants = heard(request), out = (id = "") => TELLS[id.split(".")[0]], got = rules.some((r) => !out(r.do) || wants.includes(out(r.do)!)) || (!!spec.screen && wants.includes("screen")), kept = got ? rules.filter((r) => !out(r.do) || wants.includes(out(r.do)!)) : rules, screen = got && !wants.includes("screen") ? undefined : spec.screen;
  const used = new Set([...kept.flatMap((r) => [r.if, (r as Rule).and?.if, r.do]), screen, ...(screen ? ["screen.alert"] : [])].map((x) => x?.split(".")[0]));
  return sanitize({ ...spec, rules: kept, screen, parts: spec.parts.filter((p) => used.has(p) && !bad.has(p)) });
}
/** The ways a small gadget tells you something, by the names the words are read in. */
const TELLS: Record<string, Extra | undefined> = { lights: "lights", lamp: "lights", buzzer: "speaker", screen: "screen" };
const strangers = {
  soil: (q: string) => !PART.soil.words.test(q),
  pump: (q: string) => !/water|plant|pump|irrigat|drink|garden|chilli|basil|tomato/i.test(q),
  wheels: (q: string) => !MOVES.test(q),
};
const MOVES = /wheel|rover|\bdrives?\b|\bcar\b(?! ?park)|vehicle|roams?|buggy|robot(?!ic)|hoover|vacuum|cart/i;

/** Parts that only make sense for certain jobs. Small models reach for them because the word is close. */
export function misfits(request: string, spec: Spec): string[] {
  const has = (id: PartId) => spec.parts.includes(id);
  const out: string[] = [];
  if (has("soil") && strangers.soil(request)) out.push("There is no plant soil here, so don't use soil.moisture. For damp air use climate.humidity. For a water level use distance.cm.");
  if (!has("soil") && /\b(plants?|lawn|garden|flower ?beds?|pots?|soil|compost|tomato(es)?|herbs?|seedlings?)\b/i.test(request) && /\b(wet|damp|dry|dries|thirsty|moist(ure)?)\b/i.test(request)) out.push("This is about soil, so use soil.moisture, not climate.humidity.");
  if (has("pump") && strangers.pump(request)) out.push("There is no water to pump here, so don't use pump.dose.");
  if (has("wheels") && strangers.wheels(request)) out.push("It doesn't need to move about, so don't use wheels.");
  if (/\b(lamp|night ?light|light bar|mood light|lights? (up|come|that|go))\b/i.test(request) && !spec.rules.some((r) => /^(lights|lamp)\./.test(r.do))) out.push("It should light up, so use a lights action.");
  if (/\b(alarm|beep|buzz(er)?|chime|doorbell)\b/i.test(request) && !spec.rules.some((r) => r.do === "buzzer.beep")) out.push("It should make a sound, so use buzzer.beep.");
  const forward = spec.rules.some((r) => r.do === "wheels.forward");
  if (spec.parts.includes("wheels") && !forward) out.push("It never drives forward. Add an always rule with wheels.forward first.");
  if (/\brover\b|\bbuggy\b/i.test(request) && !spec.parts.includes("wheels")) out.push('It is a rover, so it must drive, for example {"if": "distance.cm", "op": "above", "at": 15, "do": "wheels.forward", "to": 60}.');
  if (/dispens|feeder/i.test(request) && !spec.rules.some((r) => r.do === "servo.angle")) out.push("It should drop something, so use servo.angle to 90 with hold 1.");
  if (has("wheels") && !spec.rules.some((r) => [r.if, r.and?.if].includes("distance.cm"))) out.push("It would drive into things. Use distance.cm to decide when to drive and when to turn.");
  if (/quiz|doorbell|reaction/i.test(request) && !spec.rules.some((r) => r.if === "button.pressed")) out.push("Someone presses it, so use button.pressed.");
  if (spec.rules.some((r) => r.follow && r.if !== "knob.level")) out.push("Only knob.level may use follow. Use op and at with a number instead.");
  if (/\b(night ?light|when it'?s dark|gets dark|at night)\b/i.test(request) && !spec.rules.some((r) => [r, r.and].some((c) => c?.if === "light.level" && c.op === "below"))) out.push("It should work in the dark, so use light.level below 25.");
  return out;
}

/** Colours and numbers the person said that ended up nowhere in the rules. */
export function missed(request: string, spec: Spec): string[] {
  // "blue instead of green" asks for green to go away.
  const text = request.toLowerCase().replace(/\b(instead of|rather than|not|no|from)\s+[\w.-]+/g, " ");
  const values = spec.rules.flatMap((r) => [r.at, r.and?.at, r.to, r.hold]);
  const colours = [...new Set(text.match(/\b(red|green|blue|amber)\b/g) ?? [])].filter((c) => !spec.rules.some((r) => r.do === `lights.${c}`) && !new RegExp(`\\b${c} (case|box|body|plastic)`).test(text));
  const numbers = [...new Set([...text.matchAll(/(?<![\w.])(-?\d+(?:\.\d+)?)\s*(?:cm|centi|°|deg|c\b|%|percent|s\b|sec|hz)/g)].map((m) => m[1]))].filter((n) => !values.includes(Number(n)));
  return [...colours, ...numbers];
}

/** "Get rid of the buzzer" needs no model, and small ones tend to ignore it. */
export function removal(request: string, current: Spec): Spec | null {
  const m = /^(?:please )?(?:remove|delete|get rid of|lose|drop|take (?:off|out|away))\s+(?:the|its|that|this)?\s*([a-z ]+?)[.!]*$/i.exec(request.trim());
  if (!m || /\b(and|but|then|when|from|if)\b/i.test(m[1])) return null;
  const hits = PARTS.filter((p) => current.parts.includes(p.id) && (p.name.toLowerCase() === m[1].toLowerCase() || p.id === m[1].toLowerCase().replace(/s$/, "") || p.id === m[1].toLowerCase()));
  return hits.length === 1 && current.parts.length > 1 ? togglePart(current, hits[0].id) : null;
}

// ---- no model needed ----
const TRIGGER: Partial<Record<PartId, Omit<Rule, "do" | "to">>> = {
  distance: { if: "distance.cm", op: "below", at: 20 }, climate: { if: "climate.temperature", op: "above", at: 26 }, light: { if: "light.level", op: "below", at: 30 },
  motion: { if: "motion.detected", op: "above", at: 0.5, hold: 20 }, button: { if: "button.pressed", op: "above", at: 0.5, hold: 2 }, knob: { if: "knob.level", op: "above", at: 50 }, soil: { if: "soil.moisture", op: "below", at: 30 },
};
export function guess(request: string, current?: Spec): Spec {
  const found = PARTS.filter((p) => p.words.test(request)).map((p) => p.id);
  const parts = new Set<PartId>([...(current?.parts ?? []), ...found]);
  if (parts.has("wheels")) parts.add("distance");
  const all = () => [...parts].map((id) => PART[id]);
  if (!all().some((p) => p.kind === "sense")) parts.add("button");
  if (!all().some((p) => p.kind === "act")) parts.add("screen");
  const rules: Rule[] = [...(current?.rules ?? [])];
  const sensors = all().filter((p) => p.kind === "sense"), acts = all().filter((p) => p.kind === "act");
  const fresh = (id: PartId) => !current?.parts.includes(id);
  for (const act of acts) {
    if (!fresh(act.id) && !sensors.some((s) => fresh(s.id))) continue;
    if (act.id === "wheels") { if (fresh("wheels")) rules.push({ if: "always", op: "above", at: 0, do: "wheels.forward", to: 60 }, { if: "distance.cm", op: "below", at: 25, do: "wheels.turn", to: 50 }); continue; }
    const colour = act.id === "lights" ? /\b(red|green|blue|amber)\b/i.exec(request)?.[1].toLowerCase() ?? "amber" : "";
    const action = colour ? ACTION[`lights.${colour}`] : act.actions![0];
    // One sensor per output keeps the draft predictable. Thirst goes to the pump first.
    const sensor = (act.id === "pump" && sensors.find((s) => s.id === "soil")) || sensors.find((s) => fresh(s.id)) || sensors[0];
    const t = TRIGGER[sensor.id]!, s = SIGNAL[t.if];
    const number = s.toggle ? null : new RegExp(`(-?\\d+(?:\\.\\d+)?)\\s*(?:${s.unit === "cm" ? "cm|centi" : s.unit === "°C" ? "°|deg|c\\b" : "%|percent"})`, "i").exec(request);
    rules.push({ ...t, at: number ? Number(number[1]) : t.at, do: action.id, to: action.usual });
  }
  const name = current?.name ?? (request.replace(/^(i (want|need|would like)|i'd like|make( me)?|build( me)?|can you (make|build))\s+(to (make|build)\s+)?/i, "").replace(/^(an?|the|some)\s+/i, "").split(/\s+(that|which|when|for|to|with|if)\s+|[.,;!?]/i)[0].slice(0, 24).trim() || "New build");
  return sanitize({ ...current, name: name[0].toUpperCase() + name.slice(1), blurb: current?.blurb ?? request.slice(0, 160), form: current?.form ?? (/desk|table|bedside|shelf|counter/i.test(request) || parts.has("screen") ? "desk" : "box"), power: current?.power ?? (/battery|batteries|portable|wireless|carry/i.test(request) ? "battery" : "usb"), parts: [...parts], rules, look: current?.look });
}

export const STARTERS: { ask: string; spec: Spec }[] = [
  { ask: "Water my basil when the soil gets dry", spec: sanitize({ name: "Basil Butler", blurb: "Gives a plant a short drink when the soil gets dry, then waits for it to soak in.", form: "desk", power: "usb", parts: ["soil", "pump", "screen", "lamp"], screen: "soil.moisture", rules: [{ if: "soil.moisture", op: "below", at: 30, do: "pump.dose", to: 3 }, { if: "soil.moisture", op: "below", at: 30, do: "lamp.glow", to: 100 }], look: { color: "green", accent: "lime", label: "BASIL BUTLER", corner: 8 } }) },
  { ask: "A little rover that wanders and dodges things", spec: sanitize({ name: "Dodger", blurb: "Wanders about, turns away from anything in its path.", form: "rover", power: "battery", parts: ["wheels", "distance", "lights", "buzzer"], rules: [{ if: "always", do: "wheels.forward", to: 60 }, { if: "always", do: "lights.green", to: 50 }, { if: "distance.cm", op: "below", at: 25, do: "wheels.turn", to: 50, hold: 1 }, { if: "distance.cm", op: "below", at: 25, do: "lights.red", to: 100, hold: 1 }, { if: "distance.cm", op: "below", at: 10, do: "buzzer.beep", to: 900 }], look: { color: "orange", accent: "lime", label: "DODGER", corner: 10 } }) },
  { ask: "Tell me when my room is too stuffy", spec: sanitize({ name: "Stuffy", blurb: "Shows the humidity and turns red when it's time to open a window.", form: "desk", power: "usb", parts: ["climate", "screen", "lights"], screen: "climate.humidity", rules: [{ if: "always", do: "lights.green", to: 30 }, { if: "climate.humidity", op: "above", at: 65, do: "lights.red", to: 100 }, { if: "climate.humidity", op: "above", at: 65, do: "screen.alert", to: 1 }], look: { color: "lilac", accent: "orange", label: "STUFFY?", corner: 6 } }) },
  { ask: "A box that waves a flag when someone comes near", spec: sanitize({ name: "Flag Waver", blurb: "Raises a flag when you walk up to the desk.", form: "box", power: "usb", parts: ["distance", "servo", "buzzer"], rules: [{ if: "distance.cm", op: "below", at: 60, do: "servo.angle", to: 150, hold: 3 }, { if: "distance.cm", op: "below", at: 20, do: "buzzer.beep", to: 1500 }], look: { color: "yellow", accent: "black", label: "OH HELLO", corner: 4 } }) },
];
