// Changing a design by asking. The model answers with a short list of edits, never a whole new design, and code applies
// them. So what you didn't mention can't drift, and every change can be shown, checked and undone.
import type { ChatTurn, LocalModelClient } from "../lib/localModel";
import { ACTION, ACTIONS, PART, PARTS, SIGNAL, SIGNALS, type PartId } from "./catalogue";
import { absent, danger, extractJson, guess, LISTS, missed, removal } from "./design";
import { bom, check, powerBudget, settle, total } from "./engine";
import type { Build } from "./geometry";
import { COLORS, describeRule, sanitize, type Rule, type Spec } from "./spec";

const sensors = ["always", ...SIGNALS.map((s) => s.id)], actions = ACTIONS.map((a) => a.id);
const when = { if: { type: "string", enum: sensors }, op: { type: "string", enum: ["above", "below"] }, at: { type: "number" } };
const also = { type: "object", additionalProperties: false, required: ["if", "op", "at"], properties: { ...when, if: { type: "string", enum: SIGNALS.map((s) => s.id) } } };
const act = { do: { type: "string", enum: actions }, to: { type: "number" }, hold: { type: "integer" } };
const one = (edit: string, properties: object, required: string[]) => ({ type: "object", additionalProperties: false, required: ["edit", ...required], properties: { edit: { type: "string", enum: [edit] }, ...properties } });
const pickOf = (values: string[]) => ({ type: "string", enum: values });
export const EDIT_SCHEMA = {
  type: "object", additionalProperties: false, required: ["plan", "cannot", "edits"],
  properties: {
    plan: { type: "string", maxLength: 200 }, cannot: { type: "string", maxLength: 90 },
    edits: { type: "array", maxItems: 6, items: { anyOf: [
      one("change_rule", { rule: { type: "integer" }, ...when, ...act, and: { anyOf: [also, { type: "string", enum: ["none"] }] } }, ["rule"]),
      one("add_rule", { ...when, ...act, and: also, follow: { type: "boolean" } }, ["if", "op", "at", "do", "to"]),
      one("remove_rule", { rule: { type: "integer" } }, ["rule"]),
      one("remove_part", { part: pickOf(PARTS.map((p) => p.id)) }, ["part"]),
      one("show", { to: pickOf(["nothing", ...SIGNALS.map((s) => s.id)]) }, ["to"]),
      one("colour", { of: pickOf(["case", "accent"]), to: pickOf(Object.keys(COLORS)) }, ["of", "to"]),
      one("power", { to: pickOf(["usb", "battery"]) }, ["to"]),
      one("form", { to: pickOf(["box", "desk"]) }, ["to"]),
      one("text", { of: pickOf(["name", "front"]), to: { type: "string", maxLength: 24 } }, ["of", "to"]),
      one("size", { of: pickOf(["roundness", "room", "walls"]), to: { type: "number" } }, ["of", "to"]),
    ] } },
  },
};
export type Edit = { edit: string; rule?: number; part?: string; of?: string; to?: unknown; [k: string]: unknown };

const SYSTEM = `You change small gadget designs. You get a GADGET with numbered RULES and one request. Reply with one JSON object that lists only the changes. Nothing else changes.

${LISTS}

EDITS
{"edit": "change_rule", "rule": number, ...only the fields that change: "if", "op", "at", "do", "to", "hold", "and" (a second condition, or "none" to drop it)}
{"edit": "add_rule", "if": sensor, "op": "above" or "below", "at": number, "do": action, "to": number}
{"edit": "remove_rule", "rule": number}
{"edit": "remove_part", "part": name}
{"edit": "show", "to": sensor or "nothing"}: what the little screen displays
{"edit": "colour", "of": "case" or "accent", "to": colour}
{"edit": "power", "to": "usb" or "battery"}
{"edit": "form", "to": "box" (upright) or "desk" (leans back)}
{"edit": "text", "of": "name" or "front", "to": words}
{"edit": "size", "of": "roundness" (corners, 2 to 12), "room" (extra mm of space inside, 0 to 30) or "walls" (thickness and strength, 1.6 to 4), "to": number}

"at" is when it triggers. "to" is how strong. "hold" is how many seconds it keeps going after.
Triggering earlier on something coming closer means a bigger distance. Less often means a harder limit to reach.
To swap one output for another, use change_rule with a new "do". To add something, use add_rule and leave the old rules alone. "When it goes red" or "when it rings" means a new rule with the same if, op and at as the rule that does that.
To make a rule work more often, drop its extra condition with "and": "none". To make it work only sometimes, give it an "and". Daylight is light.level above, dark is below.
"A light" is lamp.glow or a lights action. screen.alert only flashes the screen.
Make as few edits as you can.
plan: one sentence, which rules must change and to what.
cannot: what was asked that no part here can do (no Wi-Fi, clock, camera, speaker, memory), or "nothing".`;

const g = (o: object, rules: object[]) => `GADGET ${JSON.stringify(o)}\nRULES\n${rules.map((r, i) => `${i + 1}. ${JSON.stringify(r)}`).join("\n") || "none"}`;
const EXAMPLES: [string, string, object][] = [
  [g({ name: "Freezer Watch", power: "usb", form: "box", shows: "climate.temperature", case: "white", accent: "blue", front: "FREEZER", roundness: 6, room: 0, walls: 2.4 }, [{ if: "climate.temperature", op: "above", at: -5, do: "buzzer.beep", to: 2000 }]),
    "beep sooner, at -10, and turn a red light on too", { plan: "Rule 1 should trigger at -10, and a new rule turns lights.red on at the same limit.", cannot: "nothing", edits: [{ edit: "change_rule", rule: 1, at: -10 }, { edit: "add_rule", if: "climate.temperature", op: "above", at: -10, do: "lights.red", to: 100 }] }],
  [g({ name: "Hall Glow", power: "usb", form: "box", shows: "nothing", case: "bone", accent: "orange", front: "HALL GLOW", roundness: 6, room: 0, walls: 2.4 }, [{ if: "motion.detected", op: "above", at: 0.5, do: "lights.amber", to: 60, hold: 20, and: { if: "light.level", op: "below", at: 25 } }]),
    "stay on for a minute and text me when it goes off", { plan: "Rule 1 should hold for 60 seconds. Nothing here can send a text.", cannot: "send a text message", edits: [{ edit: "change_rule", rule: 1, hold: 60 }] }],
  [g({ name: "Shy Cart", power: "battery", form: "rover", shows: "nothing", case: "blue", accent: "lime", front: "SHY", roundness: 8, room: 0, walls: 2.4 }, [{ if: "distance.cm", op: "above", at: 20, do: "wheels.forward", to: 60 }, { if: "distance.cm", op: "below", at: 20, do: "lights.red", to: 100 }]),
    "go slower and use a beep instead of the light", { plan: "Rule 1 drives, so lower its speed. Rule 2 should beep in place of the light.", cannot: "nothing", edits: [{ edit: "change_rule", rule: 1, to: 35 }, { edit: "change_rule", rule: 2, do: "buzzer.beep", to: 1200 }] }],
  [g({ name: "Glow Dial", power: "usb", form: "desk", shows: "nothing", case: "black", accent: "orange", front: "GLOW", roundness: 4, room: 0, walls: 2.4 }, [{ if: "knob.level", op: "above", at: 0, do: "lights.blue", to: 100, follow: true }]),
    "make it a white box with rounder corners and let me carry it around", { plan: "Change the case colour and roundness, and use batteries so it can be carried.", cannot: "nothing", edits: [{ edit: "colour", of: "case", to: "white" }, { edit: "size", of: "roundness", to: 12 }, { edit: "power", to: "battery" }] }],
];
const named = (hex: string) => Object.keys(COLORS).find((k) => COLORS[k] === hex) ?? hex;
const brief = (s: Spec) => g({ name: s.name, power: s.power, form: s.form, shows: s.screen ?? "nothing", case: named(s.look.color), accent: named(s.look.accent), front: s.look.label, roundness: s.look.corner, room: s.look.room, walls: s.look.wall }, s.rules);
export const messagesFor = (request: string, current: Spec): ChatTurn[] => [{ role: "system", content: SYSTEM }, ...EXAMPLES.flatMap(([a, q, r]): ChatTurn[] => [{ role: "user", content: `${a}\n\nREQUEST: ${q}` }, { role: "assistant", content: JSON.stringify(r) }]), { role: "user", content: `${brief(current)}\n\nREQUEST: ${request}` }];

/** Edits that were never asked for get thrown away: small models like to redecorate. */
const ASKED: Record<string, RegExp> = {
  power: /batter|usb|plug|cord|cable|portable|wireless|carry|socket|\bAAs?\b|charger|anywhere|outside|outdoors/i, form: /lean|upright|tilt|angle|stand|desk|flat|wall|slop|wedge|\bbox\b/i,
  size: /round|corner|sharp|square|room|space|big|small|thick|thin|wall|strong|tough|sturd|chunk|slim|size|tight|roomy|compact/i, text: /name|call|say|label|word|text|title|writ|letter|rename|read/i,
  colour: new RegExp(`colou?r|paint|case|accent|\\b(${Object.keys(COLORS).join("|")})\\b`, "i"), show: /show|screen|display|number|read|see|tell/i,
  remove_part: /remov|without|no\b|stop|don'?t|instead|only|rid\b|drop|replac|swap|just|lose|quiet|silent|cheap|simpl|take|turn off|fewer|less/i,
};
ASKED.remove_rule = ASKED.remove_part;

const SIZES: [string, RegExp, "corner" | "room" | "wall", number, number][] = [["roundness", /round|corner|sharp|square|soft/i, "corner", 2, 12], ["room", /room\b|space|roomy|bigger|larger|compact|smaller|tight|too (small|big)|(do|wo|is)n'?t fit|not fit|cramped|squeez/i, "room", 0, 30], ["walls", /walls?\b|thick|thin|strong|tough|sturd|dropp/i, "wall", 1.6, 4]];
/** Applies edits to a copy. Rule numbers always mean the numbers the person saw. */
export function apply(before: Spec, edits: Edit[], request = ""): Spec {
  const slots: (Rule | null)[] = [...before.rules], added: Rule[] = [], gone = new Set<string>();
  let next: Record<string, any> = { ...before, look: { ...before.look } };
  for (const e of edits) {
    if (request && ASKED[e.edit] && !ASKED[e.edit].test(request)) continue;
    const at = Number(e.rule) - 1, rule = slots[at];
    const { edit, rule: _n, part: _p, of: _o, ...fields } = e;
    if (edit === "change_rule" && rule) {
      const merged: Record<string, unknown> = { ...rule, ...fields };
      // A new sensor or action needs its own number, not the old one's.
      if (fields.if && fields.if !== rule.if && fields.at == null) { const s = SIGNAL[String(fields.if)]; if (s) { merged.at = s.toggle ? 0.5 : s.rest; if (s.toggle && fields.op == null) merged.op = "above"; } }
      if (fields.do && fields.do !== rule.do && fields.to == null) { const [a, b] = [ACTION[String(fields.do)], ACTION[rule.do]]; if (a && a.unit !== b.unit) merged.to = a.usual; }
      if (fields.and === "none" || fields.and === null) delete merged.and;
      if (merged.follow && (fields.if || fields.do)) delete merged.follow;
      const ok = sanitize({ rules: [merged] }).rules[0]; if (ok) slots[at] = ok;
    } else if (edit === "add_rule") { const ok = sanitize({ rules: [fields] }).rules[0]; if (ok && ![...slots, ...added].some((r) => JSON.stringify(r) === JSON.stringify(ok))) added.push(ok); }
    else if (edit === "remove_rule" && rule) slots[at] = null;
    else if (edit === "remove_part" && before.parts.includes(e.part as PartId)) gone.add(String(e.part));
    else if (edit === "show") next.screen = e.to === "nothing" ? undefined : e.to;
    else if (edit === "colour") { const c = COLORS[String(e.to)]; if (c) next.look[e.of === "accent" ? "accent" : "color"] = c; }
    else if (edit === "power" || edit === "form") next[edit] = e.to;
    else if (edit === "text" && String(e.to ?? "").trim()) { if (e.of === "front") next.look.label = e.to; else { if (next.look.label.toLowerCase() === next.name.toLowerCase()) next.look.label = String(e.to).toUpperCase(); next.name = e.to; } }
    else if (edit === "size") {
      // The person's own word beats the model's guess at which size they meant.
      const meant = SIZES.filter(([, re]) => re.test(request)), of = meant.length === 1 ? meant[0][0] : String(e.of), [, , key, lo, hi] = SIZES.find(([n]) => n === of) ?? SIZES[1];
      const to = Number(e.to), usual = /less|thin|small|sharp|tight|compact|square/i.test(request) && !/too (small|thin|sharp|tight)|fit|cramped|squeez/i.test(request) ? lo : Math.min(hi, next.look[key] + (hi - lo) / 2);
      next.look[key] = of === e.of && to >= lo && to <= hi ? to : usual;
    }
  }
  const uses = (r: Rule, id: string) => [r.if, r.and?.if, r.do].some((x) => x?.startsWith(id + "."));
  let rules = [...slots.filter((r): r is Rule => !!r), ...added].filter((r) => ![...gone].some((id) => uses(r, id)));
  rules = settle(rules);
  if (gone.has("screen")) next.screen = undefined;
  // A part leaves when this change took away its last job. Parts that were already idle were put there on purpose.
  const busy = (id: string, list: Rule[], screen?: string) => list.some((r) => uses(r, id)) || screen?.startsWith(id + ".") || (id === "screen" && !!screen);
  const parts = before.parts.filter((id) => !gone.has(id) && !(busy(id, before.rules, before.screen) && !busy(id, rules, next.screen)));
  const shown = next.screen ? ["screen", String(next.screen).split(".")[0]] : [];
  if (before.form === "rover" && !rules.some((r) => r.do.startsWith("wheels.")) && !parts.includes("wheels")) next.form = "box";
  return sanitize({ ...next, rules, parts: [...parts, ...shown] });
}

// ---- what is different ----
export type Change = { kind: "rule" | "part" | "look"; was?: string; now?: string };
/** Plain before-and-after lines, worked out from the two designs rather than from what the model says it did. */
export function compare(a: Spec, b: Spec): Change[] {
  const out: Change[] = [], left = [...a.rules], right = [...b.rules], same = (x: Rule, y: Rule) => JSON.stringify(sanitize({ rules: [x] }).rules) === JSON.stringify(sanitize({ rules: [y] }).rules);
  for (let i = right.length - 1; i >= 0; i--) { const j = left.findIndex((r) => same(r, right[i])); if (j >= 0) { left.splice(j, 1); right.splice(i, 1); } }
  // Pair what is left by how much the two rules have in common.
  const alike = (x: Rule, y: Rule) => (x.do === y.do ? 3 : x.do.split(".")[0] === y.do.split(".")[0] ? 2 : 0) + (x.if === y.if ? 2 : 0) + (x.at === y.at && x.op === y.op ? 1 : 0);
  while (left.length && right.length) { let best = [0, 0, 0]; left.forEach((x, i) => right.forEach((y, j) => { const s = alike(x, y); if (s > best[0]) best = [s, i, j]; })); if (best[0] < 2) break; out.push({ kind: "rule", was: describeRule(left[best[1]]), now: describeRule(right[best[2]]) }); left.splice(best[1], 1); right.splice(best[2], 1); }
  out.push(...left.map((r): Change => ({ kind: "rule", was: describeRule(r) })), ...right.map((r): Change => ({ kind: "rule", now: describeRule(r) })));
  for (const id of a.parts) if (!b.parts.includes(id)) out.push({ kind: "part", was: PART[id].name });
  for (const id of b.parts) if (!a.parts.includes(id)) out.push({ kind: "part", now: PART[id].name });
  const look = (label: string, x: unknown, y: unknown) => { if (x !== y) out.push({ kind: "look", was: `${label}: ${x || "nothing"}`, now: `${label}: ${y || "nothing"}` }); };
  look("Name", a.name, b.name); look("Words on the front", a.look.label, b.look.label); look("Case colour", named(a.look.color), named(b.look.color)); look("Accent colour", named(a.look.accent), named(b.look.accent));
  look("Power", a.power === "usb" ? "USB" : "3 × AA", b.power === "usb" ? "USB" : "3 × AA"); look("Shape", a.form, b.form); look("Screen shows", a.screen && SIGNAL[a.screen].label.toLowerCase(), b.screen && SIGNAL[b.screen].label.toLowerCase());
  look("Roundness", `${a.look.corner} mm`, `${b.look.corner} mm`); look("Extra room", `${a.look.room} mm`, `${b.look.room} mm`); look("Walls", `${a.look.wall} mm`, `${b.look.wall} mm`);
  return out;
}
/** What the change does to the real thing. Only lines that moved. */
export function effects(a: { spec: Spec; build: Build }, b: { spec: Spec; build: Build }): { label: string; was: string; now: string }[] {
  const facts = ({ spec, build }: { spec: Spec; build: Build }) => { const L = build.layout, p = powerBudget(spec); return { Cost: `$${total(bom(spec, build.grams)).toFixed(0)}`, Size: `${Math.round(L.w)} × ${Math.round(L.h)} × ${Math.round(L.d + L.panel)} mm`, "Most current": `${p.peak} mA`, "Battery life": p.hours ? (p.hours < 48 ? `${Math.round(p.hours)} hours` : `${Math.round(p.hours / 24)} days`) : "-" }; };
  const [x, y] = [facts(a), facts(b)]; return (Object.keys(x) as (keyof typeof x)[]).filter((k) => x[k] !== y[k]).map((k) => ({ label: k, was: x[k], now: y[k] }));
}
/** Problems the change brought with it. */
export const fresh = (a: Spec, b: Spec) => { const old = new Set(check(a).map((c) => c.title)); return check(b).filter((c) => c.level !== "ok" && !old.has(c.title)); };

// ---- asking ----
/** One-idea requests with one meaning. No model needed, and never wrong. */
export function plain(request: string, now: Spec): Spec | null {
  const ask = request.trim().replace(/^(please|can you|could you|now|ok(ay)?,?)\s+/i, "").replace(/\s*(please)?[.!]*$/i, "");
  const gone = removal(ask, now); if (gone) return gone;
  let m;
  const colours = Object.keys(COLORS).join("|");
  if ((m = new RegExp(`^(?:make|paint|turn) (?:the |its )?(case|box|body|shell)(?: colou?r)? (${colours})$`, "i").exec(ask)) || (m = new RegExp(`^(?:i want |give me |use )?an? (${colours}) (case|box|body|shell)$`, "i").exec(ask))) return apply(now, [{ edit: "colour", of: "case", to: (Object.hasOwn(COLORS, m[1].toLowerCase()) ? m[1] : m[2]).toLowerCase() }]);
  if (/^(?:make it )?(?:run|work|use|switch(?: it)? to|put it)?\s*(?:on |off |from )?(?:batter(?:y|ies)(?: power(?:ed)?)?|AAs?)$/i.test(ask) || /^make it (portable|wireless|cordless)$/i.test(ask)) return apply(now, [{ edit: "power", to: "battery" }]);
  if (now.form !== "rover" && /^(?:make it )?(?:run|work|use|switch(?: it)? to|plug it into)\s*(?:on |off |from )?(?:a )?usb(?: power)?$/i.test(ask)) return apply(now, [{ edit: "power", to: "usb" }]);
  if ((m = /^(?:call it|rename it(?: to)?|name it|change (?:the|its) name to)\s+["“']?(.{1,24}?)["”']?$/i.exec(ask)) && !/\b(and|but)\b/i.test(m[1])) return apply(now, [{ edit: "text", of: "name", to: m[1] }]);
  if ((m = new RegExp(`^paint it (${colours})$`, "i").exec(ask))) return apply(now, [{ edit: "colour", of: "case", to: m[1].toLowerCase() }]);
  if ((m = /^(?:i(?:'d| would) like it to |i want it to |make it |have it )?(?:say|write|put|print) ["“']?([^"”]{1,18}?)["”']? on (?:the |its )?(?:front|case|label|box)$/i.exec(ask))) return apply(now, [{ edit: "text", of: "front", to: m[1] }]);
  if (/^(?:let me |i want to |so i can )?(?:carry|take|move) it (?:around|about|with me|anywhere|outside|from room to room)\b[^,;]{0,24}$/i.test(ask) && now.power === "usb") return apply(now, [{ edit: "power", to: "battery" }]);
  return null;
}
const WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/** "Two metres" to "2 metres". Only before a unit, so "two lights" stays words. */
const digits = (ask: string) => ask.replace(/\bhalf a (minute|met(?:er|re))\b/gi, (_, u) => (/^min/i.test(u) ? "30 seconds" : "50 cm")).replace(/\b(?:a|one) (?=(?:minute|met(?:er|re)|second)\b)/gi, "1 ")
  .replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})(?=[ -](?:minutes?|seconds?|met(?:er|re)s?|cm|centimet(?:er|re)s?|degrees|percent|per cent)\\b)`, "gi"), (w) => String(WORDS[w.toLowerCase()]));
/** Words that say which way a number should move. */
const WAYS: [RegExp, 1 | -1, string][] = [[/\b(brighter|faster|quicker|stronger|more (light|water|power)|longer|higher pitch(ed)?)\b/i, 1, "up"], [/\b(dimmer|slower|gentler|weaker|less (bright|water|light|power)|shorter|calmer|lower pitch(ed)?)\b/i, -1, "down"]];
function wrongWay(ask: string, a: Spec, b: Spec): string | undefined {
  const hit = WAYS.filter(([re]) => re.test(ask)); if (hit.length !== 1) return;
  let sum = 0; a.rules.forEach((r) => { const s = b.rules.find((q) => q.do === r.do && q.if === r.if && !a.rules.includes(q)); if (s) sum += Math.sign(s.to - r.to) + Math.sign((s.hold ?? 0) - (r.hold ?? 0)); });
  return sum * hit[0][1] <= 0 && !b.rules.some((r) => !a.rules.some((q) => q.do === r.do)) ? `"${hit[0][0].exec(ask)![0]}" means a number goes ${hit[0][2]}. Change "to" or "hold" on the right rule.` : undefined;
}
const ALWAYS = /\b(always|constantly|all the time|permanently|all day)\b/i;
const ADDS = /\b(add|also|as well|too|keep|plus)\b|\bwhen it (goes|turns|waves|rings|beeps|lights|flashes|moves|waters|spins)\b/i, DAY = /daylight|day ?time|during the day|light out|sunn?y|it'?s (light|bright)/i, DARK = /\bdark\b|at night|night ?time/i;
const SWAPS = /instead|swap|replac|rather|\binto\b|remov|without|no longer|\bdon'?t\b|rid of|\bdrop\b|forget|\bnot\b|\bjust\b/i, NEVER = /\b(no ?(one|body|thing)|not|isn'?t|stops?|still|empty|un|let go|until)\b/i;
/** Numbers the person said, in the units the rules use. */
function numbers(ask: string): { n: number; said: string; kind: "time" | "limit" | "any"; op?: "above" | "below" }[] {
  const text = digits(ask).replace(/\b(instead of|rather than|not)\s+[\w.-]+/gi, " ").replace(/\bfrom\s+[\w.-]+(?=\s*\S{0,8}\s+to\b)/gi, " ").replace(/\b(call|name|rename|say(?!\s+-?\d)|says|label)\b.*/i, " ");
  return [...text.matchAll(/(?:\b(above|over|past|more than|hotter than|below|under|less than|colder than|within|closer than|at|to)\s+)?(-?\d+(?:\.\d+)?)\s*(minutes?|mins?|seconds?|secs?|s\b|met(?:er|re)s?|m\b|cm\b|centimet(?:er|re)s?)?/gi)].map(([said, word = "", digits, unit = ""]) => {
    const time = /^(min|s)/i.test(unit), n = Number(digits) * (/^min/i.test(unit) ? 60 : /^(m|met.*)$/i.test(unit) ? 100 : 1);
    return { n, said: said.trim(), kind: time ? "time" : /^(m|cm|cent)/i.test(unit) || /above|over|past|than|below|under|within/i.test(word) ? "limit" : "any", ...(/above|over|past|more|hotter/i.test(word) ? { op: "above" as const } : /below|under|less|colder|within|closer/i.test(word) ? { op: "below" as const } : {}) };
  });
}
const values = (s: Spec) => [...s.rules.flatMap((r) => [r.at, r.and?.at, r.to, r.hold]), s.look.room, s.look.corner, s.look.wall];

/** Slips small models repeat however they are told, put right by rules with one possible meaning. */
export function mend(ask: string, now: Spec, edits: Edit[]): Edit[] {
  const swaps = SWAPS.test(ask), out: Edit[] = [], spoken = numbers(ask), vague = WAYS.some(([re]) => re.test(ask)) || /hal(f|ve)|double|twice|\b(bit|more|less|fewer)\b/i.test(ask);
  const said = <T extends Record<string, unknown>>(c: T): T => {
    const s = SIGNAL[String(c.if)];
    // "Motion" means something moves, unless they said nothing does.
    if (s?.toggle && c.op === "below" && !NEVER.test(ask)) return { ...c, op: "above" };
    if (c.if === "light.level" && DAY.test(ask) !== DARK.test(ask)) return { ...c, op: DAY.test(ask) ? "above" : "below" };
    return c;
  };
  const named = PARTS.filter((p) => p.kind === "act" && p.words.test(ask)).map((p) => p.id), about = (e: Edit) => named.includes(String(e.do ?? now.rules[Number(e.rule) - 1]?.do).split(".")[0] as PartId);
  const changes = edits.filter((e) => e.edit === "change_rule"), adds = edits.filter((e) => e.edit === "add_rule");
  // "Add a light and keep it lit for ten seconds": the ten seconds belong to the new rule only.
  const spilled = (e: Edit) => ADDS.test(ask) && spoken.length > 0 && ["to", "hold", "at"].some((k) => k in e) && ["to", "hold", "at"].every((k) => !(k in e) || spoken.some((x) => x.n === Number(e[k])) && adds.some((a) => ["to", "hold", "at"].some((j) => Number(a[j]) === Number(e[k])))) && !["if", "op", "and", "do"].some((k) => k in e && e[k] !== now.rules[Number(e.rule) - 1]?.[k as "if"]);
  for (const raw of edits) {
    // "Keep the light on longer" is not about the buzzer.
    if (raw.edit === "change_rule" && named.length && changes.length > 1 && changes.some(about) && !about(raw) && !["if", "op", "at", "and"].some((k) => k in raw)) continue;
    if (raw.edit === "change_rule" && adds.length && spilled(raw)) continue;
    // Showing a reading is not an alarm.
    if (raw.edit === "add_rule" && raw.do === "screen.alert" && /\b(show|display)/i.test(ask) && !/flash|alert|warn|blink/i.test(ask)) { if (!edits.some((e) => e.edit === "show") && SIGNAL[String(raw.if)]) out.push({ edit: "show", what: raw.if }); continue; }
    let e: Edit = { ...raw }, rule = now.rules[Number(e.rule) - 1];
    if (e.edit === "change_rule" && rule && e.do && e.do !== rule.do && !swaps) {
      const twin = now.rules.filter((r) => r.do === e.do), [from, to] = [rule.do.split(".")[0], String(e.do).split(".")[0]];
      if (twin.length === 1) { e.rule = now.rules.indexOf(twin[0]) + 1; rule = twin[0]; } // right change, wrong number
      else if (from !== to || ADDS.test(ask)) e = { if: rule.if, op: rule.op, at: rule.at, ...(rule.and ? { and: rule.and } : {}), ...e, to: e.to ?? ACTION[String(e.do)]?.usual, edit: "add_rule", rule: undefined }; // nobody said to give the old output up
    }
    // "Make the light blue" is about the light, not the trim.
    const lit = now.rules.filter((r) => r.do.startsWith("lights."));
    if (e.edit === "colour" && /\b(lights?|lamp|glow)\b/i.test(ask) && !/\b(case|box|body|accent|trim)\b/i.test(ask) && lit.length === 1 && ACTION[`lights.${e.to}`]) e = { edit: "change_rule", rule: now.rules.indexOf(lit[0]) + 1, do: `lights.${e.to}` };
    if (e.edit === "add_rule" && ALWAYS.test(ask) && !swaps) e = { ...e, if: "always", op: "above", at: 0, and: undefined };
    // The same rule with a new number is a change to that rule, unless they asked for another one.
    if (e.edit === "add_rule" && !ADDS.test(ask)) { const twin = now.rules.filter((r) => r.do === e.do && r.if === e.if && (r.op === e.op || r.if === "always")); if (twin.length === 1) { rule = twin[0]; e = { edit: "change_rule", rule: now.rules.indexOf(rule) + 1, at: e.at, ...(spoken.some((x) => x.n === e.to) || vague ? { to: e.to } : {}), ...(e.hold ? { hold: e.hold } : {}) }; } }
    // They gave a number, so a number they didn't give is the model's own idea.
    if (e.edit === "change_rule" && rule && spoken.length && !vague && (!e.do || e.do === rule.do) && (!e.if || e.if === rule.if)) {
      const { do: verb, if: sensor } = rule, limit = SIGNAL[sensor];
      if (spoken.length === 1 && Number(e.to) === spoken[0].n && Number(e.to) > ACTION[verb].max && limit && Number(e.to) <= limit.max) { e.at = e.to; delete e.to; } // right number, wrong slot
      for (const k of ["at", "to", "hold"]) if (e[k] != null && !spoken.some((x) => x.n === Number(e[k]))) delete e[k];
    }
    if (e.edit === "add_rule" && e.do === "screen.alert" && /\b(lights?|lamp|led)\b/i.test(ask) && !/screen/i.test(ask)) e = { ...e, do: "lamp.glow", to: 100 };
    if (e.if && (!rule || e.if !== rule.if)) e = said(e);
    if (e.and && typeof e.and === "object") e.and = said(e.and as Record<string, unknown>);
    out.push(e);
  }
  // A light colour they named and the model dropped goes on the one light it touched.
  const lights = out.filter((e) => String(e.do).startsWith("lights.")), dropped = [...new Set(ask.toLowerCase().match(/\b(red|amber|green|blue)\b/g) ?? [])].filter((c) => !apply(now, out, ask).rules.some((r) => r.do === `lights.${c}`));
  if (lights.length === 1 && dropped.length === 1 && !/\b(case|box|body|accent|trim)\b/i.test(ask) && !swaps) lights[0].do = `lights.${dropped[0]}`;
  // "Only when it's light" with no output named holds the whole gadget back, not one rule of it.
  const gate = out.find((e) => e.edit === "change_rule" && e.and && typeof e.and === "object")?.and;
  if (gate && /\bonly\b/i.test(ask) && !PARTS.some((p) => p.kind === "act" && p.words.test(ask))) now.rules.forEach((r, i) => { if (r.if !== "always" && !r.and && !out.some((e) => Number(e.rule) === i + 1)) out.push({ edit: "change_rule", rule: i + 1, and: gate }); });
  // A number they said that landed nowhere goes to the one rule being touched, if there is only one place for it.
  const touched = out.filter((e) => e.edit === "add_rule" || e.edit === "change_rule"), lost = numbers(ask).filter(({ n }) => !values(apply(now, out, ask)).includes(n));
  if (touched.length === 1 && lost.length === 1) {
    const [e] = touched, [x] = lost, verb = String(e.do ?? now.rules[Number(e.rule) - 1]?.do);
    if (x.kind === "time") e[verb === "pump.dose" ? "to" : "hold"] = x.n;
    else if (x.kind === "limit" && !/^(climate|soil|light|knob|distance)/.test(verb)) { e.at = x.n; if (e.edit === "add_rule" && x.op) e.op = x.op; }
  }
  return out;
}
/** What is still wrong with an answer, in words the model can act on. */
export function doubts(ask: string, a: Spec, b: Spec, cannot?: string): string[] {
  const out: string[] = [], changes = compare(a, b);
  if (!changes.length) { if (!cannot) out.push(`Your edits changed nothing. Look at the rule numbers and values again.${a.rules.some((r) => r.and) ? ' To drop an extra condition use "and": "none".' : ""}`); return out; }
  const colours = new RegExp(`\\b(${Object.keys(COLORS).join("|")})\\b`, "gi"), before = a.look, lookChanged = before.color !== b.look.color || before.accent !== b.look.accent;
  const lost = missed(ask, b).filter((x) => !(lookChanged && (ask.match(colours) ?? []).map((c) => c.toLowerCase()).includes(x)) && ![b.look.room, b.look.corner, b.look.wall].map(String).includes(x));
  for (const x of numbers(ask)) if (!values(b).includes(x.n) && !lost.includes(String(x.n))) lost.push(x.said);
  if (lost.length) out.push(`You left out: ${lost.join(", ")}.`);
  const way = wrongWay(ask, a, b); if (way) out.push(way);
  const swaps = SWAPS.test(ask) || /\bno\b/i.test(ask), extra = b.rules.filter((r) => !a.rules.some((q) => q.do === r.do));
  if (ADDS.test(ask) && !swaps) { const lost = a.rules.findIndex((r) => !b.rules.some((q) => q.do === r.do)); if (lost >= 0) out.push(`The request adds something, so rule ${lost + 1} must stay as it is. Use add_rule.`); }
  if (/\b(lights?|lamp|glow)\b/i.test(ask) && extra.length && !b.rules.some((r) => /^(lights|lamp)\./.test(r.do))) out.push("A light is lamp.glow or a lights action, not the screen.");
  const lit = (op: string) => b.rules.some((r) => [r, r.and].some((c) => c?.if === "light.level" && c.op === op) && !a.rules.some((q) => JSON.stringify(q) === JSON.stringify(r)));
  if (ALWAYS.test(ask) && !swaps && !b.rules.some((r) => r.if === "always")) out.push('"Always" means a rule with "if": "always".');
  if (DAY.test(ask) && !DARK.test(ask) && lit("below")) out.push('Daylight is light.level "above", not "below".');
  if (DARK.test(ask) && !DAY.test(ask) && lit("above")) out.push('Dark is light.level "below", not "above".');
  for (const p of PARTS) if (new RegExp(`\\b(add|give it|include|with) (an? |the |some )?${p.name.toLowerCase().split(" ").at(-1)}`, "i").test(ask) && !b.parts.includes(p.id)) out.push(`It should gain ${PART[p.id].name.toLowerCase()}.`);
  if (check(b).some((c) => c.level === "stop") && !check(a).some((c) => c.level === "stop")) out.push(`That breaks it: ${check(b).find((c) => c.level === "stop")!.title}.`);
  return out;
}

export type Refined = { spec?: Spec; changes: Change[]; by: string; cannot?: string; note?: string };
/** A bare unit or one of our own names is the model echoing the prompt, not something missing. */
const nothing = (v: unknown) => typeof v !== "string" || v.trim().length < 4 || Object.hasOwn(SIGNAL, v.trim()) || Object.hasOwn(ACTION, v.trim()) || /what was asked that no part/i.test(v) || /^\s*(nothing|none|n\/?a|no)?\s*[.]?\s*$/i.test(v);
export async function refine(client: LocalModelClient, request: string, now: Spec, signal?: AbortSignal, onProgress?: (chars: number) => void): Promise<Refined> {
  const ask = request.trim().slice(0, 1000), stop = danger(ask);
  if (stop) return { by: "rules", changes: [], note: stop };
  const done = (spec: Spec, by: string, extra: Partial<Refined> = {}): Refined => ({ spec, by, changes: compare(now, spec), ...extra });
  const easy = plain(ask, now);
  if (easy) { const r = done(easy, "rules"); return r.changes.length ? r : { by: "rules", changes: [], note: "It's already like that." }; }
  if (!client.ready) {
    const spec = guess(ask, now), r = done(spec, "keywords");
    return r.changes.length ? { ...r, note: "Matched by keywords, so it can only add parts. Connect a model to make real changes." } : { by: "keywords", changes: [], note: "Connect a model to make that change. Without one, the Bench can only add or remove parts by name." };
  }
  let seen = 0;
  const messages = messagesFor(ask, now);
  const attempt = async () => {
    const reply = await client.stream("generate", messages, { maxNewTokens: 700, signal, schema: EDIT_SCHEMA, onChunk: (d) => onProgress?.((seen += d.length)) });
    const raw = extractJson(reply) as { edits?: Edit[]; cannot?: unknown } | null, edits = (Array.isArray(raw?.edits) ? raw.edits : []).filter((e) => e && typeof e === "object").slice(0, 8);
    const cannot = nothing(raw?.cannot) ? undefined : String(raw!.cannot).trim().slice(0, 120), spec = apply(now, mend(ask, now, edits), ask);
    return { reply, cannot, spec, odd: doubts(ask, now, spec, cannot ?? absent(ask)) };
  };
  let best = await attempt();
  if (best.odd.length) {
    messages.push({ role: "assistant", content: best.reply }, { role: "user", content: `${best.odd.join(" ")} The request was: "${ask}". Use the rule numbers from the GADGET above. Reply with the whole corrected JSON.` });
    const again = await attempt(); if (again.odd.length < best.odd.length) best = again;
  }
  const cannot = absent(ask) ?? best.cannot, changes = compare(now, best.spec);
  if (!changes.length) return { by: client.modelName, changes, cannot, note: cannot ? `The Bench can't do that: it would need ${cannot.replace(/^(it )?(would )?need /, "").replace(/[.\s]+$/, "")}. Nothing changed.` : "Nothing changed. Try naming the part or the number you want different." };
  return done(best.spec, client.modelName, { cannot, ...(cannot || best.odd.length ? { note: [cannot && `It can't do all of that. Left out: ${cannot.replace(/[.\s]+$/, "")}.`, best.odd.length && "Check this one. It may not be what you meant."].filter(Boolean).join(" ") } : {}) });
}
