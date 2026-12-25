// The person's own numbers, found by code so none is ever dropped, and matched to things the bench can measure.
import type { ChatTurn } from "../../lib/localModel";
import type { Question } from "../machine/blocks/interview";
import { say, wish, type Goal, type Knob, type Measure, type Must, type Plan } from "./plan";

export type Dim = "mass" | "length" | "time" | "speed" | "money" | "power" | "energy" | "angle" | "volume" | "share" | "count";
export type Amount = { raw: string; dim: Dim; /** In kg, mm, minutes, km/h, dollars, watts, watt-hours, degrees, millilitres, per cent. */ value: number; /** The far end of it, when they gave two: "2 to 3 kg". */ top?: number; op: Must["op"] | null; /** The words around it. */ near: string; noun: string; /** How far it goes, not how big it is: "fly 10 km". "Maybe" is after a word that says either, as in "goes up to 2 m". */ goes?: "yes" | "maybe" };
const SMALL = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" "), ones = SMALL.slice(0, 9).join("|"), PART: Record<string, number> = { half: 1 / 2, third: 1 / 3, quarter: 1 / 4, fifth: 1 / 5, eighth: 1 / 8, sixteenth: 1 / 16, "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8 };
/** Units long enough that nobody means anything else by them. "In" and "m" only count straight after a figure. */
const UNIT = String.raw`(?:hours?|hrs?|minutes?|mins?|seconds?|secs?|days?|weeks?|fortnights?|months?|years?|kilos?|kgs?|kilograms?|grams?|pounds?|lbs?|ounces?|oz|stone|ton(?:ne)?s?|(?:kilo|centi|milli)?met(?:re|er)s?|km|cm|mm|inch(?:es)?|foot|feet|ft|yards?|miles?|(?:milli)?lit(?:re|er)s?|ml|pints?|gallons?|watts?|degrees?|dollars?|quid|euros?|bucks|per ?cent)\b`, N = String.raw`\d+(?:\.\d+)?`;
const neat = (n: number) => String(Math.round(n * 1e4) / 1e4), made = new Map<string, RegExp>(), pattern = (re: string) => made.get(re) ?? (made.set(re, new RegExp(re, "g")), made.get(re)!);
/** Numbers said in words, as figures: "two and a half hours" is 2.5 hours and "a hundred and twenty grams" 120 grams. `at` is where each letter of it came from, so people are quoted as they said it. "One" only counts beside a unit, because it's usually a thing: "the blue one". */
export function figures(ask: string): { t: string; at: number[] } {
  /* Phones turn the marks for feet and inches into curly quotes. */ const marks = (s: string) => s.replace(/″/g, '"').replace(/′/g, "'").replace(/(?<=\d)’(?!s)/g, "'").replace(/(?<=\d)”/g, (m, i: number) => (s.slice(0, i).split("“").length > s.slice(0, i).split("”").length ? m : '"'));
  let t = marks(ask.toLowerCase()), at = Array.from({ length: t.length + 1 }, (_, i) => i);
  const swap = (re: string, by: (m: string[]) => string | null) => { let out = "", from = 0; const ats: number[] = []; for (const m of t.matchAll(pattern(re))) { const to = by(m); if (to === null) continue; out += t.slice(from, m.index) + to; ats.push(...at.slice(from, m.index), ...Array<number>(to.length).fill(at[m.index])); from = m.index + m[0].length; } t = out + t.slice(from); at = [...ats, ...at.slice(from)]; };
  const some = (w: string | undefined) => (!w || /^(?:an?|one)$/.test(w) ? 1 : /couple/.test(w) ? 2 : /few|several/.test(w) ? 3 : Number(w)), vague = (w: string | undefined) => (/few|several/.test(w ?? "") ? "about " : ""), big = (word: string, by: number, most: string) => swap(String.raw`\b(?:(an?|one|(?:a )?couple(?: of)?|(?:a )?few|several|${N})[ -])?${word}(?: and (${most})(?![\d.])| (${most})(?= ?${UNIT}))?\b`, (m) => vague(m[1]) + neat(some(m[1]) * by + Number(m[2] ?? m[3] ?? 0)));
  swap(String.raw`(\d),(?=\d{3}(?!\d))`, (m) => m[1]); swap(String.raw`(\d+)?\s?([½¼¾⅓⅔⅛])`, (m) => neat(Number(m[1] ?? 0) + PART[m[2]])); swap(String.raw`(?:\b(\d+)[ -])?\b(\d{1,2})/(2|3|4|8|16|32)(?=[ -]?(?:of an? )?(?:${UNIT}|in\b|"))(?: of an?\b)?`, (m) => neat(Number(m[1] ?? 0) + Number(m[2]) / Number(m[3])));
  swap(String.raw`\b(${TENS.join("|")})(?:[ -](${ones}))?\b`, (m) => String((TENS.indexOf(m[1]) + 2) * 10 + SMALL.indexOf(m[2] ?? "") + 1)); swap(String.raw`\b(${SMALL.slice(1).join("|")})\b`, (m) => String(SMALL.indexOf(m[1]) + 1)); swap(String.raw`\bone(?= (?:${UNIT}|and a (?:half|quarter)\b))`, () => "1");
  big("hundred", 100, String.raw`\d{1,2}`); big("thousand", 1000, String.raw`\d{1,3}`); swap(String.raw`\b(half a|an?|one|\d+) dozen\b`, (m) => neat((m[1] === "half a" ? 0.5 : some(m[1])) * 12)); swap(String.raw`\b(?:a )?couple (?:of |(?=${UNIT}))`, () => "2 "); swap(String.raw`\b(?:(?:a )?few|several) (?=${UNIT})`, () => "about 3 ");
  swap(String.raw`\b(${N}) and (?:(?:a|1|(\d))[ -])?(half|quarter|third)s?\b`, (m) => neat(Number(m[1]) + Number(m[2] ?? 1) * PART[m[3]])); swap(String.raw`\b(an?|${N}) (${UNIT}) and a (half|quarter)\b`, (m) => `${neat(some(m[1]) + PART[m[3]])} ${m[2]}`);
  swap(String.raw`\bhalf(?: an?)?[ -](?=${UNIT})`, () => "0.5 "); swap(String.raw`\b(?:(an?|one|\d+)[ -])?(quarter|eighth|sixteenth)s?(?: of)?(?: an?)?[ -](?=${UNIT})`, (m) => `${neat(some(m[1]) * PART[m[2]])} `); swap(String.raw`\b(an?|one|\d+)[ -](third|fifth)s? of an? (?=${UNIT})`, (m) => `${neat(some(m[1]) * PART[m[2]])} `);
  swap(String.raw`\b(${N}) ?(?:hours?|hrs?|h) ?(?:and |, ?)?(\d{1,2})(?: ?(?:minutes?|mins?|m)\b|(?=\s*(?:$|[.,;!?)])))`, (m) => `${neat(Number(m[1]) * 60 + Number(m[2]))} minutes`); swap(String.raw`\b(\d+) ?(?:foot|feet|ft|') ?(?:and )?(${N})(?: ?(?:inch(?:es)?\b|in\b|"|'')|(?=\s*(?:$|[.,;!?)]|tall|high|wide|long|deep|(?:and|but|so|with|who)\b)))`, (m) => `${neat(Number(m[1]) * 12 + Number(m[2]))} inch`);
  swap(String.raw`\bbetween (${N})(?: ?${UNIT})? and (${N})(?= ?(?:${UNIT}|%))`, (m) => `${m[1]}-${m[2]}`); swap(String.raw`\b(under|below|than|for|about|around|over|to|of|spend|costs?|budget|max) (an?|one|${N}) grand\b(?! (?:piano|prix|father|mother|parent|kid|child|son|daughter|old|scale|total|tour))`, (m) => `${m[1]} ${neat(some(m[2]) * 1000)} dollars`);
  return { t, at };
}
const UNITS: [Dim, RegExp, number][] = [
  ["speed", /^(km\/?h|kph|kilomet(re|er)s? (an|per) hour)\b/, 1], ["speed", /^(mph|miles (an|per) hour)\b/, 1.609], ["speed", /^m\/s\b|^met(re|er)s? (a|per) second\b/, 3.6], ["speed", /^(knots?|kts?)\b/, 1.852],
  ["energy", /^wh\b|^watt[- ]?hours?\b/, 1], ["energy", /^kwh\b/, 1000], ["power", /^(w|watts?)\b/, 1], ["power", /^kw\b/, 1000],
  ["mass", /^(kgs?|kilos?|kilograms?)\b/, 1], ["mass", /^(g|grams?|grammes?)\b/, 0.001], ["mass", /^(lbs?|pounds?)\b/, 0.4536], ["mass", /^(oz|ounces?)\b/, 0.02835], ["mass", /^stone\b/, 6.35], ["mass", /^ton(ne)?s?\b/, 1000],
  ["time", /^(s|secs?|seconds?)\b/, 1 / 60], ["time", /^(mins?|minutes?)\b/, 1], ["time", /^(h|hrs?|hours?)\b/, 60], ["time", /^days?\b/, 1440], ["time", /^weeks?\b/, 10080], ["time", /^months?\b/, 43800], ["time", /^years?\b/, 525600],
  ["length", /^(mm|millimet(re|er)s?)\b/, 1], ["length", /^(cm|centimet(re|er)s?)\b/, 10], ["length", /^(km|kilomet(re|er)s?)\b/, 1e6], ["length", /^(m|met(re|er)s?)\b/, 1000], ["length", /^(inch(es)?|in(?!-\d| (?:the|an?|my|our|his|her|its|their|it|this|that|all|each|every|case|front|total|time|and|or|january|february|march|april|may|june|july|august|september|october|november|december|\d{4})\b)|")(?![a-z])/, 25.4], ["length", /^(ft|foot|feet|')(?![a-z])/, 304.8], ["length", /^miles?\b/, 1609344], ["length", /^yards?\b/, 914.4],
  ["volume", /^pints?\b/, 568], ["volume", /^gallons?\b/, 4546], ["time", /^fortnights?\b/, 20160], ["volume", /^(ml|millilit(re|er)s?)\b/, 1], ["volume", /^(l|lit(re|er)s?)\b/, 1000], ["angle", /^(°(?!c)|degrees?(?! c))/, 1], ["share", /^(%|per ?cent)/, 1], ["money", /^(dollars?|bucks|quid|euros?|usd|gbp|eur)\b/, 1],
];
const MONEY = /cost|budget|price|spend|cheap|under|less than|afford|worth/;
/** Words that may stand between "fly" and how far. */
const TO = String.raw`(?:\s+(?:up|down|out|over|above|about|around|roughly|at|least|most|more|than|to|for|as|high|far|a|an|the|distance|height|altitude|range|of|it|you|me|between|nearly|almost|some|really))*\W*$`, FLIES = new RegExp(String.raw`\b(?:fl(?:y|ies|ying|ight)|climb(?:s|ing)?|soar(?:s|ing)?|travel(?:s|ling|ing)?|altitude|apogee|range)${TO}`), GOES = new RegExp(String.raw`\b(?:go(?:es|ing)?|gets?|reach(?:es|ing)?|ris(?:e|es|ing)|div(?:e|es|ing)|throws?|shoots?|launch(?:es)?|drives?|swims?|sails?)${TO}`), AWAY = /^(?:up in(?:to)? the (?:air|sky)|(?:in(?:to)? the )?(?:air|sky)\b|altitude|apogee|away\b|range\b)/;
/** Is a length how far it goes? Nobody gives the size of a thing in kilometres or miles. */
const going = (unit: string, before: string, after: string): Amount["goes"] => (/^(?:km|kilomet|mile)/.test(unit) || FLIES.test(before) || AWAY.test(after) ? "yes" : GOES.test(before) ? "maybe" : undefined);
/** Every amount in what they wrote. "Under £200" and "half an hour" count too. */
export const amounts = (ask: string): Amount[] => placed(ask).list.map((x) => x.a);
/** Not how much of anything: "8am", "7:30" and "the 1970s". */
const HOUR = /^\s?(?:[ap]\.?m\b|o'?clock\b)|^:[0-5]\d\b/, ERA = /^(?:1[5-9]|20)\d0$/, YEARS = /(?:\bthe |['’‘])$/, STYLE = /^'?s[ -](?:style|retro|vintage|look|themed?|inspired|disco|music|kitchen|sitcom|film|movie|party|band)\b/;
/** The same, and where each one is in the words once their numbers are figures. */
export function placed(ask: string): { t: string; at: number[]; list: { a: Amount; from: number; to: number }[] } {
  const { t, at } = figures(ask), list: { a: Amount; from: number; to: number }[] = [], out = { push: (a: Amount, from: number, to: number) => list.push({ a, from, to }) }, re = /([£$€]\s?)?(\d+(?:\.\d+)?|\ban?(?= (?:hour|day|week|fortnight|month|year|kilo|met(?:re|er)|foot|inch|lit(?:re|er)|pint|gallon|mile)\b))(?:\s?(?:-|–|to)\s?(\d+(?:\.\d+)?))?(k\b)?/g, quote = (a: number, b: number) => ask.slice(at[a], at[b]).trim();
  for (let m; (m = re.exec(t)); ) {
    const w = m[2], n = /^\d/.test(w) ? Number(w) : 1, by_ = m[4] ? 1000 : 1, value = n * by_, top = m[3] && Number(m[3]) > n ? { top: Number(m[3]) * by_ } : {}, rest = t.slice(re.lastIndex), after = rest.replace(/^[\s-]+/, ""), skip = re.lastIndex + rest.length - after.length, before = t.slice(Math.max(0, m.index - 34), m.index), near = `${before} ${after.slice(0, 30)}`;
    if (HOUR.test(rest) || /\d:$/.test(before) || (/^'?s\b/.test(rest) && (ERA.test(w) || (/^[2-9]0$/.test(w) && (YEARS.test(before) || STYLE.test(rest)))))) continue;
    /* "A foot switch" isn't a foot long. */ if (/^a/.test(w) && /^foot[ -]?(?:switch|pedal|rest|stool|pump|operated|powered|brake|plate|board|bath|warmer|mat|massag\w*)/.test(after)) continue;
    /* "3 times a day" and "miles an hour" are how often, not how long. */ if (/^a/.test(w) && /(?:\btimes|\bonce|\btwice|\d [a-z]+)\s*$/.test(before)) continue;
    if (/^(d\b|-?axis|st\b|nd\b|rd\b|th\b)/.test(after) || /[a-z]$/.test(before) || (/^\d/.test(w) && /^x\s?\d/.test(after))) continue;
    const op: Amount["op"] = /(under|below|less than|at most|no more than|max(imum)?( of)?|up to|within|cheaper than|lighter than|smaller than)\W*(about )?$/.test(before) ? (/up to\W*$/.test(before) && /(carr|lift|hold|fl(y|ies)|reach|go(es)?)\w*( \w+){0,3} up to\W*$/.test(before) ? ">=" : "<=") : /(over|above|more than|at least|min(imum)?( of)?|longer than|faster than)\W*$/.test(before) ? ">=" : /(about|around|roughly|approximately|~)\W*$/.test(before) ? "~" : null;
    if (m[1]) { out.push({ raw: quote(m.index, re.lastIndex), dim: "money", value, ...top, op: op ?? "<=", near, noun: "" }, m.index, re.lastIndex); continue; }
    const hit = UNITS.find(([, u]) => u.test(after)); if (hit) { let [dim, u, by] = hit; const word = after.match(u)![0]; if (dim === "time" && /^ (?:an?|per|each|every) (?:day|week|month|year)\b/.test(after.slice(word.length))) continue; if (dim === "mass" && /^pounds?$/.test(word) && MONEY.test(before) && !/carr|lift|weigh|hold/.test(before)) { dim = "money"; by = 1; } const goes = dim === "length" ? going(word, before, after.slice(word.length).trim()) : undefined; out.push({ raw: quote(m.index, skip + word.length), dim, value: value * by, ...(goes ? { goes } : {}), ...(top.top ? { top: top.top * by } : {}), op: op ?? (dim === "money" ? "<=" : null), near, noun: after.slice(word.length).trim().split(/[^a-z]+/)[0] ?? "" }, m.index, skip + word.length); continue; }
    const noun = after.match(/^[a-z]+(?: [a-z]+)?/)?.[0] ?? ""; if (noun && value === Math.round(value) && value > 0 && !/^(of|it|that|which|and|or|for|in|the|person|people|place|thing|side|way|by)\b/.test(noun)) out.push({ raw: quote(m.index, skip + noun.length), dim: "count", value, op: null, near, noun }, m.index, skip + noun.length);
  }
  return { t, at, list };
}
const DIMS: Record<string, [Dim, number]> = { kg: ["mass", 1], g: ["mass", 0.001], mm: ["length", 1], cm: ["length", 10], m: ["length", 1000], km: ["length", 1e6], inch: ["length", 25.4], min: ["time", 1], s: ["time", 1 / 60], h: ["time", 60], days: ["time", 1440], "km/h": ["speed", 1], "m/s": ["speed", 3.6], $: ["money", 1], W: ["power", 1], Wh: ["energy", 1], "°": ["angle", 1], ml: ["volume", 1], l: ["volume", 1000], "%": ["share", 1] };
export type Fit = { id: string; label: string; says: string; unit: string; knob?: Knob; measure?: Measure };
const stems = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2).map((x) => x.replace(/(ves)$/, "f").replace(/(es|s)$/, ""));
/** Measured in how far it goes: up, along or down. Anything in kilometres is, and so is anything in metres that says so. */
const trip = (unit: string | undefined, says: string) => unit === "km" || (unit === "m" && /^(?:goes|flies|climbs|dives|spouts|throws|range|reaches)\b|\b(?:climb|dive|fly|travel|throws?|distance)\b/i.test(says));
/** No design is changed a hundredfold by one number, so a size that far from what it is now is about something else: a 2 mm hole, or a kilometre of flight. */
const WILD = 100, wild = (a: Amount, m: Measure) => { const now = m.value * (DIMS[m.unit]?.[1] ?? 1); return a.dim === "length" && now > 0 && (a.value > now * WILD || a.value < now / WILD); };
/** What an amount could be about: things measured and numbers that can be set, in the same kind of unit. How far it goes is never matched to how big it is, even when that leaves nothing. */
export function fits(a: Amount, ms: Measure[], ks: Knob[]): Fit[] {
  const same = (unit?: string) => DIMS[unit ?? ""]?.[0] === a.dim || (a.dim === "count" && !unit), out: Fit[] = [];
  for (const k of ks) if ("min" in k && k.key !== "limit" /* the weight itself is what gets held to it */ && same(k.unit)) { const real = a.value / (DIMS[k.unit ?? ""]?.[1] ?? 1); if (real >= k.min * 0.5 && real <= k.max * 2) out.push({ id: k.key, label: k.name, says: k.says, unit: k.unit ?? "", knob: k }); }
  for (const m of ms) if (a.dim !== "count" && same(m.unit) && (trip(m.unit, m.label) || !wild(a, m)) && !out.some((x) => x.id === m.id || x.id.endsWith("." + m.id))) out.push({ id: m.id, label: m.label, says: m.label.toLowerCase(), unit: m.unit, measure: m });
  if (!a.goes) return out; const far = out.filter((f) => trip(f.unit, f.measure ? f.label : `${f.label}. ${f.says}`)); return far.length || a.goes === "yes" ? far : out;
}
/** What code can settle by itself: only one thing it could be, or a word beside the number that names it. */
export function match(a: Amount, list: Fit[]): Fit | null {
  if (a.dim === "money") return list.find((f) => f.id === "price") ?? null; if (list.length === 1 && a.dim !== "count") return list[0];
  const near = stems(a.near), noun = stems(a.noun), score = (f: Fit) => { const id = f.id.split(".").pop()!, words = [...stems(f.label), ...stems(f.says), id]; let s = 0; if (noun.length && noun.some((n) => words.includes(n))) s += 5; if (near.some((n) => words.includes(n))) s += 1; const h = f.measure?.hint ?? (HINT[id] as RegExp | undefined); if (h?.test(a.near)) s += 3; return s; };
  const ranked = list.map((f) => ({ f, s: score(f) })).sort((p, q) => q.s - p.s); return ranked[0] && ranked[0].s >= 3 && ranked[0].s > (ranked[1]?.s ?? 0) ? ranked[0].f : null;
}
const HINT: Record<string, RegExp> = { minutes: /fl(y|ies|ying|ight)|\bstays? up\b|\bin the air\b|airborne|batter|charge|\bruns?\b|last/, load: /carr|payload|lift|hold|load|support|deliver|weigh/, payload: /carr|payload|parcel|lift|deliver|drop/, inch: /screen|display|monitor/, prop: /prop|drone|quad/, span: /span|wing/, tall: /tall|high|height/, wide: /wide|width/, long: /long|length|deep|depth/, speed: /speed|fast|go(es)? at/, reach: /reach/ };
/** Words near a number that say it's for this. */
export const hintFor = (f: Fit): RegExp | undefined => f.measure?.hint ?? HINT[f.id.split(".").pop()!];
export const askFit = (ask: string, a: Amount, list: Fit[]): Question => ({ id: "amount", messages: [{ role: "user", content: `Someone wants: "${ask}"\n\nWhat is "${a.raw}" about?\n${list.map((f) => `- ${f.id}: ${f.label.toLowerCase()}, ${f.says}`).join("\n")}\n- none: something else\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: [...list.map((f) => f.id), "none"] } } } });
/** An amount turned into something to hold the design to. */
export const mustOf = (a: Amount, f: Fit): Must => {
  const op = (a.op === "~" && ["minutes", "payload"].includes(f.id) ? ">=" /* nobody minds a bit more */ : a.op) ?? (f.measure?.better === "less" ? "<=" : f.measure?.better === "more" || ["minutes", "load", "payload"].includes(f.id) ? ">=" : "~"), /* "2 to 3 kg" is no more than 3, and "2 to 3 hours" is at least 2. */ v = a.top === undefined || op === ">=" ? a.value : op === "<=" ? a.top : (a.value + a.top) / 2;
  return { id: f.id, label: f.label, op, value: Math.round((v / (DIMS[f.unit]?.[1] ?? 1)) * 1000) / 1000, unit: f.unit, words: a.raw };
};
/** An amount in some unit, or nothing when it's another kind of thing. */
export const inUnit = (a: Amount, unit: string): number | undefined => (DIMS[unit]?.[0] === a.dim ? Math.round((a.value / DIMS[unit][1]) * 1000) / 1000 : undefined);
/** How many of one unit there are in another, or 1 where they measure different things. "11 m across" is still metres. */
export const per = (from: string, to: string): number => { const [a, b] = [from, to].map((u) => DIMS[u.split(" ")[0]]); return a && b && a[0] === b[0] ? a[1] / b[1] : 1; };
/** Is it met, and by how much? 0 or less means yes. A little slack on "about". */
export const miss = (m: Must, v: number) => (m.op === ">=" ? (m.value - v) / Math.max(1e-9, Math.abs(m.value)) : m.op === "<=" ? (v - m.value) / Math.max(1e-9, Math.abs(m.value)) : Math.abs(v - m.value) / Math.max(1e-9, Math.abs(m.value)) - 0.08);
export const mustSays = (m: Must) => `${m.label.toLowerCase()} ${m.op === ">=" ? "at least" : m.op === "<=" ? "at most" : "about"} ${say(m.value, m.unit)}`;

// ---- asked for, and this way of building it can't ----
/** Things people ask for in words, with no number to measure, that one way of building it rules out. Each says what they get instead. */
const CANT: { of: string; asks: RegExp; what: string; why: string; /** Words that would claim it all the same, in the line under its name. */ claims?: RegExp }[] = [
  { of: "thing/trestle", asks: /\bbunks?\b/, what: "sleep two", why: "There's one bed here, up high. Put a mattress on the floor under it for the second, or ask for a low bed as well.", claims: /\b(?:two|2|both|double|twin|bunks?|stacked|each)\b/i },
  { of: "aircraft/rocket", asks: /\bland(?:s|ed|ing)?\b[^.;]{0,40}\b(?:vertical(?:ly)?|upright|standing(?: up)?|tail[- ]first|on (?:its|the|a) (?:tail|legs?|feet|fins|engines?|motors?|thrusters?)|under (?:its own )?power|itself|like (?:a |the )?(?:falcon|spacex|starship))\b|\b(?:vertical|powered|propulsive|upright|rocket[- ]powered) (?:landing|touch ?down)s?\b|\bhover ?slam\b/, what: "land upright on its motor", why: "The motors here burn once, flat out, and can't be steered, throttled or lit again, so it comes down on a parachute." },
  { of: "aircraft/rocket", asks: /\bland(?:s|ed|ing)?\b[^.;]{0,30}\b(?:on|at|in|near|within|back (?:on|at|to))\b[^.;]{0,20}\b(?:specific|exact|precise|marked|chosen|certain|given|particular|same|set|target|launch ?pad|pad|spot|point)\b|\b(?:precision|precise|accurate|pinpoint|targeted) landing/, what: "land on a chosen spot", why: "Nothing steers it on the way down, so it drifts with the wind on its parachute." },
];
/** What they asked it to do that this one can't, so it's said out loud and never dropped. */
export const cannot = (p: Pick<Plan, "ask" | "sort" | "way">): { what: string; why: string }[] => { const t = p.ask.toLowerCase(); return CANT.filter((c) => c.of === `${p.sort}/${p.way}` && c.asks.test(t) && !/(?:\bnot?|n't|\bnever|\bwithout)\b[^.;,]{0,20}\bland/.test(t)).map(({ what, why }) => ({ what, why })); };

/** Does the line under its name claim something that this one was just said not to do? */
export const denied = (p: Pick<Plan, "ask" | "sort" | "way" | "blurb">): boolean => CANT.some((c) => c.claims?.test(p.blurb) && c.of === `${p.sort}/${p.way}` && c.asks.test(p.ask.toLowerCase()));

// ---- what matters most ----
const WISH: [RegExp, string[], "less" | "more"][] = [
  [/\bfast(er|est)?\b|quick(er|est)?\b|speedy|rapid|racing|\brace\b/, ["top", "speed", "cruise"], "more"], [/\bcheap(er|est)?\b|budget|low[- ]cost|afford|inexpensive/, ["price"], "less"], [/\blight(er|est|weight)\b|\blight (enough|as)\b/, ["kg"], "less"], [/\b(tiny|small(er|est)?|compact|pocket|mini(ature)?|little)\b/, ["wide", "long", "tall"], "less"],
  [/long (flight|range|battery|distance)|for (hours|ages)|all day|as long as|long[- ]lasting|endurance/, ["minutes", "range"], "more"], [/\bfar\b|long[- ]range/, ["range", "minutes"], "more"], [/\bstrong(er|est)?\b|heavy (load|thing)|\bpowerful\b/, ["payload", "load", "carries", "carry", "lift", "thrust"], "more"], [/easy to (build|make)|simple(r|st)?\b|beginner/, ["parts"], "less"], [/long(er)? (run|lasting|battery|between charges)|last(s)? longer|(run|fly|go|work)s? (for )?longer|more (battery|flight time|time)|better battery/, ["minutes"], "more"], [/less power|save (power|energy)/, ["watts"], "less"], [/slow(er)?\b/, ["speed", "cruise", "top"], "less"], [/carr(y|ies) more|lift(s)? more|more (load|weight|lift|payload)/, ["payload", "load", "carries", "carry", "lift"], "more"],
];
export function wishes(ask: string, ms: Measure[]): Goal[] { const t = ask.toLowerCase(), out: Goal[] = []; for (const [re, ids, better] of WISH) { const w = t.match(re), m = w && ids.map((i) => ms.find((x) => x.id === i)).find(Boolean); if (m && !out.some((g) => g.id === m.id)) out.push({ id: m.id, label: m.label, better, because: `You said "${w![0]}"` }); } return out; }
export function askGoal(ask: string, works: string, ms: Measure[]): Question | null {
  const list = ms.filter((m) => m.better && !["thrust", "lift", "stall", "watts"].includes(m.id)).slice(0, 8); if (list.length < 2) return null;
  return { id: "goal", messages: [{ role: "user", content: `Someone wants: "${ask}"\nHow it works: ${works}\n\nWhen the bench has to choose between two good designs, what would matter most to this person?\n${list.map((m) => `- ${m.id}: ${wish(m)}`).join("\n")}\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }] as ChatTurn[], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: list.map((m) => m.id) } } } };
}
