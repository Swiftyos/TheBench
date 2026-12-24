// The words people and AI models use, turned into the ones the sums know. A word nobody has heard of is asked about and never guessed at: a "cantilever" taken for a shelf passes with four times to spare when it would really break.

/** What an input takes when it isn't a number or a material: yes and no, any text at all, or one of a few words, each with the other names people have for it. */
export type Takes = "yes" | "text" | Readonly<Record<string, string>>;

/** Only the words that matter: no brackets, no "a" or "the", no dashes. */
const words = (v: unknown) => ` ${String(v).toLowerCase().replace(/[^a-z0-9.]+/g, " ")} `.replace(/ (?:an?|the|its|of|type|kind)(?= )/g, "").replace(/\s+/g, " ").trim(), bare = (v: unknown) => words(String(v).replace(/\(.*?\)/g, " "));
/** Brackets can turn a word round, as in "fixed (at one end)". So they are read with the rest, and dropped only when both halves mean the same. */
const read = <K,>(v: unknown, find: (s: string) => K | undefined): K | undefined => { const m = /^([^()]*)\(([^()]*)\)\s*$/.exec(String(v)); return find(words(v)) ?? (m && find(words(m[1])) === find(words(m[2])) ? find(words(m[1])) : undefined); };
/** The same few names come up again and again, so what one means is kept once it has been worked out. */
export const kept = <T>(f: (s: string) => T) => {
  const had = new Map<string, T>();
  return (v: unknown): T => {
    const s = String(v ?? "");
    if (!had.has(s)) {
      const r = f(s);
      if (had.size >= 500) had.clear();
      had.set(s, r);
    }
    return had.get(s) as T;
  };
};
/** Which of a few words somebody means, or nothing. The whole of what they said has to match: "copper" has "pp" in it, and isn't polypropylene. */
export const known = (list: Readonly<Record<string, string>>, v: unknown): string | undefined => read(v, (s) => (s ? Object.keys(list).find((k) => bare(k) === s || list[k].split("|").some((w) => bare(w) === s)) : undefined));
/** Something taken back or left open after a yes or a no: "yes, but not tested". */
const BACK = /\b(?:but|except|unless|if|until|till|only|mostly|sometimes|partly|partially|half|almost|nearly|later|soon|should|think|hope|hopefully|maybe|perhaps|probably|possibly|might|depends|or|though|although)\b/;
/** Yes, no, or neither. "yes, a bought one" is a yes. "Not sure" is neither, because it would count as the hopeful one, and so is "yes, but not tested". */
export const yesNo = (v: unknown): boolean | undefined => { if (typeof v === "boolean") return v; if (v === 1 || v === 0) return v === 1; if (typeof v !== "string") return undefined; const s = bare(v), all = words(v); if (BACK.test(all)) return undefined; return /^(?:yes|true|y|yep|yeah)\b/.test(s) ? (/\b(?:not|no|never|none|without|missing|gone|failed|unlikely|ish|supposed|unsure|doubt\w*)\b/.test(all) ? undefined : true) : /\byes\b/.test(all) ? undefined : s === "1" || s === "on" ? true : /^(?:no|not|none|never|false|n|nope)\b(?! (?:sure|idea|clue|certain|known|given|said|specified|let up|lets up|off|stops?|ends?|loosens?))/.test(s) || s === "0" || s === "off" ? false : undefined; };
/** A guess: "shelf?", or "sort of smooth". */
export const isGuess = (v: unknown): boolean => typeof v === "string" && (/\w.*\?\s*$/.test(v) || /^\W*(?:just |only )?(?:kind|sort) of\b/i.test(v));
/** Words that turn the next one round, or set it against another: "anything but water", "plated instead of dipped". */
const AGAINST = /\b(?:anything but|(?:less|more) than(?! (?:\d|one\b|two\b|half\b|few\b))|more .+ than|used to be|formerly|instead|rather than|fake|supposed|unlike)\b/;
export const turnedRound = (v: unknown): boolean => AGAINST.test(plain(v));
/** "Maybe a groove" isn't sure enough to judge a weld by. */
export const inDoubt = (v: unknown): boolean => turnedRound(v) || /\b(?:maybe|perhaps|possibly|might|could be|should be|unlikely|not sure|unsure|nearly|ish)\b/.test(plain(v));
/** Something said of only a part of it, or of some other day: "one of them is painted", "I'll seal it one day". */
const PARTLY = /\b(?:one of|one side|on one|some|in places|bits?|through|will|ill|one day|going to|gonna|plan|planned|planning|want to|meant to|tomorrow|next week)\b/;
export const halfSaid = (v: unknown): boolean => { const s = plain(v); return BACK.test(s) || PARTLY.test(s) || /['’]ll\b/.test(String(v)); };
/** Whether something is lined or coated so that nothing soaks in, whatever with. A word that's neither yes nor a lining is asked about, because a card tank with a lining passes and one without doesn't. */
export const lining = (v: unknown): boolean | undefined => { const y = yesNo(v); if (y !== undefined) return y; const s = bare(v); if (typeof v !== "string" || (halfSaid(v) && !/^(?:bare|un\w+|raw|nothing)\b/.test(s))) return undefined; return /^(?:bare|un\w+|raw|nothing)\b|\b(?:without|missing|gone|off|no longer)\b/.test(s) ? false : /\b(?:needs?|could|should|might|later|will|if)\b/.test(s) ? undefined : /(?:lin(?:er|ing|ed)|lacquer|varnish|epoxy|paint|resin|plastic|rubber|coat|wax|foil|film|seal|glaz|galvani|enamel|glass|membrane|polythene|pvc|epdm|butyl|silicone|bitumen|bladder|bag|sleeve)/.test(s) ? true : undefined; };
/** Whether somebody does a job themselves or a firm does it. A garage or a shop can be their own, and a welder can be a friend or a machine, so those alone are asked about. */
export const byFirm = (v: unknown): boolean => {
  const s = plain(v ?? "me");
  const own = /^(?:i|im|we|us|diy|by hand)\b|\b(?:my|our|mine|myself|ourselves|home|friend|neighbou?r)\b|(?<!\b(?:near|for|to) )\bme\b/.test(s);
  const firm = /\b(?:firm|company|coded|pros?|professional|specialist|lab|welding shop)\b/.test(s);
  if (/\b(?:not|no|non|never|without|hardly|isnt|arent|wasnt|hobby|amateur|beginner|learner|first time)\b/.test(s) || (own && !firm)) return false;
  if (firm && !own && !AGAINST.test(s) && !/\b(?:or|maybe|perhaps|might|could|should|if|nearly|half|ish|unlikely|sometimes|mostly|later|failed|missing)\b/.test(s)) return true;
  throw new Error(`by can't be ${String(v).slice(0, 40)}. Say me if it's you or somebody you know, or a firm if they do this for a living`);
};
// ---- numbers, and what they're measured in ----
/** What one of each unit comes to in the first of its row, and the ways people write it. From NIST's SP 811, appendix B.8. A ton, a gallon and a horsepower aren't here, because each of them is two or three different sizes. */
const UNITS = ([
  [["mm", 1, "mm|millimet(?:re|er)s?"], ["cm", 10, "cm|centimet(?:re|er)s?"], ["m", 1000, "m|met(?:re|er)s?"], ["km", 1e6, "km|kilomet(?:re|er)s?"], ["µm", 1e-3, "[µu]m|microns?|micromet(?:re|er)s?"], ["in", 25.4, "in|inch(?:es)?|\"|″|''"], ["ft", 304.8, "ft|foot|feet|'|′"], ["yd", 914.4, "yds?|yards?"]],
  [["N", 1, "n|newtons?"], ["kN", 1000, "kn|kilonewtons?"], ["kgf", 9.80665, "kgf|kp"], ["lbf", 4.4482216152605, "lbf"]],
  [["kg", 1, "kgs?|kilos?|kilogram(?:me)?s?"], ["g", 1e-3, "g|gr?ams?|grammes?"], ["t", 1000, "t|tonnes?"], ["lb", 0.45359237, "lbs?|pounds?"], ["oz", 0.028349523125, "oz|ounces?"]],
  [["N·m", 1, "n·?m|newton·?met(?:re|er)s?"], ["N·cm", 0.01, "n·?cm"], ["N·mm", 1e-3, "n·?mm"], ["kN·m", 1000, "kn·?m"], ["kg·m", 9.80665, "kgf?·?m"], ["kg·cm", 0.0980665, "kgf?·?cm"], ["lb·ft", 1.3558179483314, "(?:lbf?s?|pounds?)·?(?:ft|foot|feet)|(?:ft|foot|feet)·?(?:lbf?s?|pounds?)"], ["lb·in", 0.1129848290276167, "(?:lbf?s?|pounds?)·?in(?:ch(?:es)?)?|in(?:ch(?:es)?)?·?(?:lbf?s?|pounds?)"], ["oz·in", 7.061551814226e-3, "(?:oz|ounces?)·?in(?:ch(?:es)?)?|in(?:ch(?:es)?)?·?(?:oz|ounces?)"]],
  [["Pa", 1, "pa|pascals?"], ["kPa", 1000, "kpa"], ["MPa", 1e6, "mpa|n/mm2|megapascals?"], ["GPa", 1e9, "gpa|kn/mm2|gigapascals?"], ["bar", 1e5, "bars?|bar ?g|barg|bar gauge"], ["mbar", 100, "mbar|millibars?|hpa"], ["psi", 6894.757293168, "psi|psig"], ["ksi", 6894757.293168, "ksi"]],
  [["mm²", 1, "mm2|(?:sq|square) ?(?:mm|millimet(?:re|er)s?)"], ["cm²", 100, "cm2|(?:sq|square) ?(?:cm|centimet(?:re|er)s?)"], ["m²", 1e6, "m2|(?:sq|square) ?(?:m|met(?:re|er)s?)|sqm"], ["in²", 645.16, "in2|(?:sq|square) ?in(?:ch(?:es)?)?"], ["ft²", 92903.04, "ft2|(?:sq|square) ?(?:ft|foot|feet)"]],
  [["l", 1, "l|lit(?:re|er)s?"], ["ml", 1e-3, "ml|millilit(?:re|er)s?"], ["cm³", 1e-3, "cm3|cc|cubic (?:cm|centimet(?:re|er)s?)"], ["m³", 1000, "m3|cubic met(?:re|er)s?"]],
  [["l/min", 1, "lpm|(?:l|lit(?:re|er)s?)/min"], ["l/s", 60, "lps|(?:l|lit(?:re|er)s?)/s"], ["l/h", 1 / 60, "lph|(?:l|lit(?:re|er)s?)/h"], ["m³/h", 1000 / 60, "(?:m3|cubic met(?:re|er)s?)/h|cmh"], ["m³/min", 1000, "(?:m3|cubic met(?:re|er)s?)/min"], ["cfm", 28.316846592, "cfm|(?:ft3|cubic (?:foot|feet))/min"]],
  [["m/s", 1, "mps|(?:m|met(?:re|er)s?)/s"], ["mm/s", 1e-3, "(?:mm|millimet(?:re|er)s?)/s"], ["cm/s", 0.01, "cm/s"], ["m/min", 1 / 60, "(?:m|met(?:re|er)s?)/min"], ["mm/min", 1 / 60000, "mm/min"], ["km/h", 1 / 3.6, "kph|kmh|(?:km|kilomet(?:re|er)s?)/h"], ["mph", 0.44704, "mph|miles?/h"], ["ft/s", 0.3048, "fps|(?:ft|foot|feet)/s"], ["kt", 1852 / 3600, "knots?"]],
  [["W", 1, "w|watts?"], ["kW", 1000, "kw|kilowatts?"], ["mW", 1e-3, "milliwatts?"]],
  [["Wh", 1, "wh|watt·?hours?"], ["kWh", 1000, "kwh|kilowatt·?hours?"]],
  [["s", 1, "s"], ["min", 60, "min"], ["h", 3600, "h"], ["ms", 1e-3, "ms|milliseconds?"]],
  [["years", 1, "years?|yrs?"], ["months", 1 / 12, "months?"], ["weeks", 7 / 365.25, "weeks?|wks?"], ["days", 1 / 365.25, "days?"]],
  [["°", 1, "°|degs?|degrees?"], ["rad", 180 / Math.PI, "rad|radians?"]],
  [["kg/m³", 1, "kg/m3"], ["g/cm³", 1000, "g/cm3|g/cc"]],
  [["N/mm", 1, "n/mm|kn/m"], ["N/m", 1e-3, "n/m"]],
  [["°C", 1, "° ?c|c|deg(?:rees?)? ?c(?:elsius|entigrade)?|celsius|centigrade"], ["°F", 1, "° ?f|f|deg(?:rees?)? ?f(?:ahrenheit)?|fahrenheit"], ["K", 1, "kelvins?"]],
  [["%", 1, "%|percent|per cent|pct"]], [["rpm", 1, "rpm|(?:r|rev|revs|revolutions?|turns?)/min"]], [["dB", 1, "dba?|db ?\\(a\\)|decibels?"]], [["V", 1, "v|volts?"]], [["A", 1, "a|amps?|amperes?"]],
] as [string, number, string][][]).flatMap((row, kind) => row.map(([name, size, said]) => ({ name, size, kind, said: new RegExp(`^(?:${said})$`) }))), unitNamed = (name: string) => UNITS.find((u) => u.name === name);
/** A unit as somebody wrote it, brought to one way of writing: "N m", "Nm" and "N-m" are one, and so are "l/min" and "litres a minute". */
const unitIn = (t: string) => { const s = t === "K" ? "kelvin" : t.toLowerCase().replace(/μ/g, "µ").replace(/²/g, "2").replace(/³/g, "3").replace(/\^/g, "").replace(/\bdegrees? (?=c\b|celsius)/, "deg ").replace(/ ?\b(?:per|an?)\b ?(?=min|s\b|sec|h\b|hr|hour|mm|m\b)/g, "/").replace(/ ?\/ ?/g, "/").replace(/\b(?:minutes?|mins?)\b/g, "min").replace(/\b(?:seconds?|secs?)\b/g, "s").replace(/\b(?:hours?|hrs?)\b/g, "h").replace(/(?<=\b(?:k?n|kgf?|lbf?s?|oz|ft|in|foot|feet|inch|pounds?|ounces?|newton|watt|kilowatt))[ *.·⋅-]+(?=[a-z])/g, "·").trim(); return UNITS.find((u) => u.said.test(s)); };
/** What an input is measured in, read off the start of what it says: "mm along to that spot" is in mm. The harder ones come first. Left out are those that take more than one number, or a unit nobody would change, such as °C for each watt. */
const ASKED: readonly (readonly [RegExp, string])[] = [
  [/^N (?:to squash|per mm|for each mm)/, "N/mm"], [/^N·m/, "N·m"], [/^N\b/, "N"], [/^MPa .*for each newton|^(?:mm³|g a mole|kg of air a second|kg·m²|g·mm|W\/m²|mm²\/s)|^°C .*for each W/, ""], [/^MPa\b/, "MPa"], [/^GPa\b/, "GPa"], [/^Pa\b/, "Pa"], [/^bar\b/, "bar"],
  [/^mm²/, "mm²"], [/^mm(?:\/s| a second)/, "mm/s"], [/^mm\b|(?:,| in) mm\b/, "mm"], [/^cm²/, "cm²"], [/^cm³/, "cm³"], [/^cm\b/, "cm"], [/^µm/, "µm"], [/^m³ (?:of air )?an hour/, "m³/h"], [/^m³/, "m³"], [/^m²/, "m²"], [/^m\/s/, "m/s"], [/^m(?:etres)?\b/, "m"],
  [/^kg\/m³/, "kg/m³"], [/^kg\b/, "kg"], [/^(?:g|grams)\b|^what the slicer says it weighs/, "g"], [/^°C/, "°C"], [/^(?:or )?W it \w+(?: in)? for each °C/, ""], [/^W\b/, "W"], [/^kW\b/, "kW"], [/^Wh\b/, "Wh"], [/^kWh\b/, "kWh"], [/^litres (?:of outside air )?a minute/, "l/min"], [/^litres of fresh air a second/, "l/s"], [/^litres\b/, "l"],
  [/^hours\b/, "h"], [/^minutes\b/, "min"], [/^seconds\b/, "s"], [/^years\b/, "years"], [/^degrees\b/, "°"], [/^(?:%|percent\b|parts in a hundred|how many in (?:a hundred|100)\b|how sure you want to be, in 100)/, "%"], [/^share\b|^of the (?:water|wind)'s power|, 0 to 1\b|\bits share of\b/, "share"], [/^dB\b|^the most dB/, "dB"], [/^(?:V|volts)\b/, "V"], [/^(?:A|amps)\b/, "A"], [/turns a minute/, "rpm"],
];
export const asked = (says: string, k = ""): string | undefined => (/^rpm2?$/.test(k) ? "rpm" : ASKED.find(([r]) => r.test(says))?.[1] || undefined);
/** How hard a kilo pulls down. */ const PULLS_DOWN = 9.81;
/** Digits the way people write them. A comma only counts between thousands, as in 1,200. In 1,2 it could be a point. */
const digits = (t: string): number | undefined => (/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(t) ? Number(t) : /^[-+]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(t) ? Number(t.replace(/,/g, "")) : undefined);
/** Whether a comma in it could be read two ways. */ export const twoWays = (v: unknown): boolean => { const m = typeof v === "string" ? /^\s*[-+−–]?([\d.,]*\d,\d[\d.,]*)/.exec(v) : null; return !!m && digits(m[1]) === undefined; };
/** A number, on its own or with a unit that fits what's asked for: "12", "12 mm", "1/2 in", "1,200", "15%". It comes back in the unit that's asked for. A weight where a push is asked for comes back as how hard it pulls down, and `pulls` says so. Anything else is nothing: 5 kg is never 5 mm. */
export const amount = (v: unknown, says = "", k = ""): { n: number; pulls?: string } | undefined => {
  if (typeof v === "number") return { n: v }; const t = String(v).trim().replace(/^[−–](?=[\d.])/, "-").replace(/(\d?) ?([½¼¾⅛⅜⅝⅞])/g, (_, d: string, f: string) => `${d ? `${d} ` : ""}${{ "½": "1/2", "¼": "1/4", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" }[f]}`), alone = digits(t); if (alone !== undefined) return { n: alone };
  const want = asked(says, k), feet = /^(\d+) ?(?:ft|foot|feet|'|′) ?(\d.*(?:in|inch|inches|"|″|''))$/i.exec(t); if (feet && want) { const inches = amount(feet[2], "mm"), one = unitNamed(want); return inches && one?.kind === 0 && !/for M\d/.test(says) ? { n: Number(((Number(feet[1]) * 304.8 + inches.n) / one.size).toPrecision(12)) } : undefined; }
  const part = /^([-+]?)(?:(\d+)(?:\s+|-))?(\d+)\/(2|3|4|8|16|32|64)\s*(\D.*)$/.exec(t), m = part ?? /^([-+]?[\d.,]*[\d.](?:e[-+]?\d+)?)\s*([^\d\s.,].*)$/i.exec(t); if (!m) return undefined;
  const n = part ? (part[1] === "-" ? -1 : 1) * (Number(part[2] ?? 0) + Number(part[3]) / Number(part[4])) : digits(m[1]), said = part ? part[5] : m[2], u = unitIn(said); if (n === undefined || !Number.isFinite(n)) return undefined;
  if (!want) { const s = said.toLowerCase(), all = says.toLowerCase(); return all.startsWith(s) && !/^[a-z·/²³\d]/.test(all.slice(s.length)) ? { n } : undefined; } if (!u) return says.toLowerCase().startsWith(said.toLowerCase()) && !/^\S/.test(says.slice(said.length)) ? { n } : undefined; if (/for M\d/.test(says) && u.name !== "mm") return undefined;
  if (want === "share") return u.name === "%" ? { n: Number((n / 100).toPrecision(12)) } : undefined; const one = unitNamed(want)!; if (want === "°C" && u.kind === one.kind) return { n: Number((u.name === "°F" ? (n - 32) / 1.8 : u.name === "K" ? n - 273.15 : n).toPrecision(12)) };
  const kg = unitNamed("kg")!; if (want === "N" && u.kind === kg.kind) { const pull = Number((n * u.size * PULLS_DOWN).toPrecision(12)); return { n: pull, pulls: t }; } return u.kind === one.kind ? { n: Number(((n * u.size) / one.size).toPrecision(12)) } : undefined;
};
export const number = (v: unknown, says = "", k = ""): number | undefined => amount(v, says, k)?.n;

/** How a bar is cut across. A pole may be solid or hollow, so that one is asked about. */
export const SHAPE = {
  bar: "flat bar|flat|square bar|square|solid bar|solid square|solid square bar|solid rectangle|solid rectangular|rectangle|rectangular|rectangular bar|solid rectangular bar|solid|strip|plank|board|batten|lath|slat|plate|sheet|timber|stick",
  rod: "round|round bar|round rod|solid round|solid round bar|solid rod|dowel|circle|circular|solid circle|solid cylinder|cylinder|wire|pin",
  tube: "pipe|round tube|round pipe|hollow round|hollow rod|hollow tube|hollow round bar|hollow round tube|hollow cylinder|hollow circle|hollow circular|circular tube|circular hollow section|chs|round hollow section|conduit|scaffold tube|scaffold pole|tubing|piping",
  box: "square tube|square pipe|square tubing|box section|square box section|box tube|rectangular tube|rectangular pipe|rectangular tubing|hollow square|hollow box|hollow bar|hollow square bar|hollow rectangle|hollow rectangular|square hollow section|rectangular hollow section|shs|rhs|hss",
  ibeam: "i beam|i|i section|i bar|h beam|h|h section|rsj|universal beam|ub|ipe|hea|heb|girder",
  tee: "t|t section|t bar|t beam|tee section|tee bar|t shape",
  slot: "t slot|tslot|t slot extrusion|v slot|vslot|v slot extrusion|slotted extrusion|extrusion|aluminium extrusion|aluminum extrusion",
} as const;
/** How a beam is held. "Clamped" or "built in" alone could mean one end or both, and one end is far weaker, so those are asked about. "Fixed at one end" is taken as the weaker. */
export const HELD = {
  arm: "cantilever|cantilevered|cantilever beam|held at one end|held one end|fixed at one end|fixed one end|one end fixed|one end held|clamped at one end|clamped one end|one end clamped|built in at one end|supported at one end|one end|one end free|free at one end|fixed free|clamped free|sticking out|sticks out|overhang|bracket|wall bracket|diving board",
  shelf: "simply supported|simple supported|simple support|simple supports|simple|simply supported beam|resting on both|resting on both ends|resting at both ends|resting on two|resting on two supports|resting|rests on both|rests on both ends|supported at both ends|supported both ends|both ends supported|held up at both ends|two supports|on two supports|over two supports|pinned|pinned at both ends|pinned pinned|pin pin|pinned both ends|pins|pinned roller|hinged",
  fixed: "clamped at both|clamped at both ends|clamped both ends|both ends clamped|fixed at both|fixed at both ends|fixed both ends|both ends fixed|fixed fixed|clamped clamped|built in at both ends|encastre beam",
  prop: "propped|propped cantilever|one of each|fixed pinned|clamped pinned|fixed and resting|clamped at one end and resting at other|clamped at one end and resting on other|fixed at one end and resting on other|fixed at one end and supported at other|clamped at one end and propped at other|fixed at one end and propped at other|clamped at one end and supported at other",
} as const;
/** Along the layers or grain, or across them. */
export const LIE = {
  along: "with|with grain|along grain|along layers|along layer lines|with layers|with layer lines|lengthways|lengthwise|parallel|parallel to grain|parallel to layers|in plane|in layers|xy|x|y",
  across: "across grain|across layers|against grain|against layers|against|perpendicular|perpendicular to grain|perpendicular to layers|between layers|through layers|pull them apart|pulls them apart|pulling them apart|pulls layers apart|z|upright|standing up",
} as const;
export const PULLS = { bend: "bending|bent|bends|flex|flexing|flexure", pull: "pulling|pulls|tension|tensile|stretch|stretching|axial|push|pushing|compression|push and pull", twist: "twisting|twists|torsion|torque|shear" } as const;
export const SPOT = { elbow: "bent bracket|bend|bent|l bracket|l shape|corner bracket|angle bracket", wall: "arm|arm growing out of something wide|arm on wall|step|shoulder" } as const;
export const DAMP = { indoors: "inside|indoor|in|dry|heated|home|house|room|heated room", covered: "cover|under cover|shed|garage|porch|roofed|under roof|damp|unheated", outside: "outdoors|outdoor|out|rain|wet|garden|in rain|exposed" } as const;
/** How a part's skin was left. A casting's is as rough as a forging's. "Smooth" could be any of three. */
export const SKINS = { polished: "mirror|mirror polished|lapped|honed", ground: "ground smooth", machined: "turned|milled|cnc|cold rolled|cold drawn|drawn|bright", rolled: "hot rolled|as rolled|mill scale|black", forged: "as forged|cast|as cast" } as const;
/** Where a crack sits. A long scratch opens as one at an edge does, which is worse than a round pit in a face. */
export const FLAW = { edge: "at edge|on edge|side|at side|scratch|long scratch|deep scratch|groove|notch", inside: "in middle|middle|internal|inner|centre|center|buried|embedded|in centre|in center", surface: "face|on surface|at surface|on face|outside|skin|pit|dent" } as const;
/** What a screw goes into. "Threaded" could be the plastic or a brass insert. */
export const HOLE = { tapped: "tapped hole|tap|cut thread|threads cut in part|cut with tap", insert: "inserts|heat set|heat set insert|heatset|heatset insert|threaded insert|brass insert|melted in insert|press in insert", self: "self tapping|self tapping screw|self tapper|cuts its own thread|cuts own thread|cuts own|wood screw|woodscrew|plastic screw|screw|pilot hole", nut: "nut pocket|pocket|captive nut|nut in pocket|nut trap|trapped nut|hex nut|hex pocket|nyloc" } as const;
/** The ways round a weld can go. "All round" could be round a tube or a square bar, and the tube is the weaker. */
export const SEAMS = { two: "2|both|both sides|two welds|double|pair|two sides", u: "3|three|three sides|u shape", one: "1|single|one side|one weld", round: "all round|all around|all way round|all way around", tube: "round tube|pipe|round pipe|round bar|round rod|rod|circle|circular|ring|all round tube|all round pipe", box: "4|four|four sides|rectangle|rectangular|square|flat bar|square bar|square tube|rectangular bar|rectangular tube|box section|all round square bar|all round flat bar" } as const;
export const PUSH = { out: "out from wall|outwards|outward|away from wall|bending|out plane", side: "sideways|sidewards|along wall|in plane|twisting" } as const;
export const AGAIN = { "on and off": "yes|true|repeats|repeated|repeating|comes and goes|one way|again and again|pulsating", "both ways": "back and forth|reversing|reversed|fully reversed|alternating|push and pull|there and back|both" } as const;
/** Spring wire. Plain "steel" is taken as hard-drawn, the weakest that's sold. */
export const WIRES = { music: "music wire|piano|piano wire|astm a228|a228", oil: "oil tempered|oil tempered wire|a229", hard: "hard drawn|hard drawn wire|steel|carbon steel|mild steel|spring steel|a227", stainless: "stainless steel|stainless wire|302|304|316|a313|inox" } as const;
export const COILS = { plain: "open|plain ends", "plain ground": "plain and ground|open and ground", closed: "squared|closed ends|squared ends", ground: "closed and ground|closed ground|squared and ground|closed and ground ends" } as const;
export const SCREWED = { loose: "free|fixed free|one end|one bearing|held at one end", single: "supported supported|pinned|pinned pinned|one bearing each end|simple|supported at both ends", pair: "fixed supported|fixed pinned|two bearings at one end", both: "fixed fixed|two bearings at both ends|two bearings each end" } as const;
export const NUTS = { bronze: "brass|metal", plastic: "pom|delrin|acetal|nylon|petg|pla|abs|igus|printed" } as const;
/** Belts by name. Plain "GT2" is the 2 mm printer belt that nearly everybody means by it, and the narrowest-toothed of its kind. */
export const BELTS = { flat: "flat belt|plain belt|leather belt", mxl: "mxl belt", xl: "xl belt", l: "l belt", h: "h belt", htd3: "htd 3|htd 3m|htd3m|3m|htd 3 mm|htd 3mm", htd5: "htd 5|htd 5m|htd5m|5m|htd 5 mm|htd 5mm", htd8: "htd 8|htd 8m|htd8m|8m|htd 8 mm|htd 8mm", "gt2-2": "gt2|gt2 6mm|gt2 6 mm|6mm gt2|6 mm gt2|gt2 9mm|gt2 9 mm|gt2 10mm|gt2 10 mm|gt2 2mm pitch|gt2 2 mm pitch|gt2 2mm|gt2 2 mm|2gt|2 mm gt2|2mm gt2|gt2 belt|printer belt|2m gt2", "gt2-3": "gt2 3mm|gt2 3 mm|3gt|3 mm gt2|3mm gt2|gt3 3mm|gt3 3 mm", "gt2-5": "gt2 5mm|gt2 5 mm|5gt|5 mm gt2|5mm gt2|gt5", "gt2-8": "gt2 8mm|gt2 8 mm|8gt|8 mm gt2|8mm gt2" } as const;
export const GLUES = { epoxy: "epoxy glue|epoxy resin|two part epoxy|araldite", "tough epoxy": "toughened epoxy|structural epoxy", superglue: "super glue|cyanoacrylate|ca|ca glue|crazy glue|instant glue", pva: "wood glue|white glue|carpenters glue|pva glue|titebond", polyurethane: "pu|pu glue|polyurethane glue|gorilla glue", acrylic: "acrylic glue|acrylic adhesive|structural acrylic|mma", "hot glue": "hot melt|hotmelt|hot melt glue|glue gun|glue stick", tape: "double sided tape|foam tape|vhb|vhb tape|mounting tape", threadlocker: "thread locker|threadlock|thread lock|retaining compound" } as const;
/** How a leg's ends are held. "One end fixed" leaves out what the other end does, and a flagpole holds a fifth as much as the other reading. */
export const FEET = { flagpole: "fixed free|clamped free|free at top|clamped at foot|clamped at foot and free at top|clamped at bottom|fixed at bottom|fixed at base|fixed at foot|fixed at base and free at top|fixed at base free at top|one end clamped and other free|one end clamped other free|one end fixed and other free|one end fixed other free|fixed at one end and free at other|clamped at one end and free at other|cantilever|cantilevered|sways|free standing|freestanding", pins: "pinned|pinned at both ends|pinned both ends|pinned pinned|pin pin|hinged|hinged at both ends|loose|resting", "one clamped": "fixed pinned|clamped pinned|one fixed|one end clamped and other pinned|one end fixed and other pinned|fixed at one end and pinned at other|clamped at one end and pinned at other", clamped: "both clamped|clamped at both|clamped at both ends|clamped both ends|fixed fixed|fixed at both ends|both ends fixed|both fixed" } as const;
/** Classes of bolt. American grades aren't here: a grade 8 is not a class 8.8. A bolt with nothing stamped on it counts as the weakest. */
export const CLASSES = { "4.6": "class 4.6|grade 4.6|none|unmarked|not marked|no marks|no marking|no markings", "5.8": "class 5.8|grade 5.8", "8.8": "class 8.8|grade 8.8", "9.8": "class 9.8|grade 9.8", "10.9": "class 10.9|grade 10.9", "12.9": "class 12.9|grade 12.9", "A2-70": "a2|a4|a4 70|stainless|stainless steel|stainless a2" } as const;

/** Other names for materials in the library. Where a name covers strong and weak kinds, it's the weak one: "wood" is pine, and "aluminium sheet" is the soft sort. */
export const ALIKE: Readonly<Record<string, string>> = {
  pla: "polylactic acid|pla plus", petg: "pet g", nylon: "pa cf|carbon nylon|carbon fibre nylon|carbon fiber nylon|nylon cf", pa: "nylon print|printed nylon|nylon filament|plain nylon|pa12|pa 12|polyamide", tpu: "flexible filament", pc: "printed polycarbonate|polycarbonate print|polycarbonate filament", poly: "polycarbonate|polycarb|lexan|makrolon",
  acrylic: "perspex|plexiglass|plexiglas|pmma|lucite|clear acrylic|cast acrylic", hdpe: "high density polyethylene|pe hd|hd polyethylene", pp: "polypropylene|polypropene", pom: "acetal|delrin|derlin|polyacetal", pa6bar: "pa6|pa 6|pa66|pa 66|nylon 6|nylon 66|cast nylon|nylon rod|nylon sheet|nylon plate|nylon block", ptfe: "teflon", hips: "high impact polystyrene|styrene sheet", pvc: "upvc|pvc u|unplasticised pvc", fr4: "g10|circuit board", grpsheet: "fiberglass profile|grp profile|pultruded grp",
  al: "aluminium|alu|6082|6082 t6|6061|6061 t6|aluminium 6061|aluminium 6061 t6|aluminium bar", extrusion: "6063|6063 t5|6063 t6|6060|aluminium 6063|aluminium 6060|aluminium profile|aluminium tube|aluminium box section|aluminium angle|aluminium channel|aluminium strip|aluminium rod|aluminium flat bar|aluminium extrusion|t slot", al1050: "aluminium sheet|soft aluminium|1050", al5083: "5083|marine aluminium|aluminium plate", al7075: "7075|7075 t6|aluminium 7075",
  steel: "mild steel|carbon steel|low carbon steel|structural steel|plain steel|s235|s275|s355|a36|1018|en3|black steel|bright steel|hot rolled steel|cold rolled steel|steel bar|steel plate|steel sheet|steel rod|steel strip|steel flat|steel angle|steel channel|steel wire", boxsteel: "steel tube|steel pipe|steel box|steel box section|box steel", galv: "galvanised|galvanized|galvanised steel|galvanized steel", stainless: "stainless steel|304|stainless steel 304|inox|ss|a2", stainless316: "316|stainless 316|stainless steel 316|marine stainless|a4", springsteel: "spring steel", silversteel: "silver steel|drill rod", copper: "cu", coppertube: "copper tube|copper pipe", bronze: "phosphor bronze", titanium: "ti|6al4v|grade 5 titanium",
  carbon: "carbon fibre|carbon fiber|cfrp|carbon fibre plate|carbon fiber plate|carbon fibre sheet", carbontube: "carbon fibre tube|carbon fiber tube|carbon fibre rod|carbon fiber rod",
  ply: "plywood|birch ply|baltic birch", softply: "softwood ply|construction ply|cdx", marineply: "marine ply", mdf: "fibreboard|fiberboard|medium density fibreboard", osb: "strand board|oriented strand board", chipboard: "particle board|particleboard|flakeboard", pine: "wood|timber|lumber|softwood timber|spruce|fir|whitewood|redwood", softwood: "treated timber|treated pine|treated wood|pressure treated wood|c16|c16 timber|2x4|2 x 4|two by four|stud timber|studwork", cedar: "western red cedar", tulipwood: "poplar|tulip wood|yellow poplar", maple: "sugar maple", balsa: "balsa wood", bamboo: "bamboo|cane",
  epp: "epo|epo foam", eppblock: "epp foam", eps: "styrofoam|expanded polystyrene|polystyrene foam|packing foam", xps: "extruded polystyrene|blue foam|pink foam", eva: "eva foam|craft foam", concrete: "cement", brick: "bricks|clay brick", clay: "stoneware|fired clay|ceramic|pottery", glass: "window glass|float glass|plain glass", toughglass: "toughened glass|tempered glass", cardboard: "corrugated card", resin: "epoxy|casting resin|casting epoxy", resinstd: "print resin|printed resin|printing resin|sla resin|resin print|uv resin", nitrilerubber: "nitrile|nbr", rubber: "rubber sheet",
};
/** What's too loose a name, or isn't in the library at all. Each says what to do, because a near miss here is a wrong answer about strength. */
const MISSING: readonly (readonly [RegExp, string])[] = [
  [/^(?:pe|ldpe|polythene|polyethylene|polyethene)$/, "there are two kinds of polythene. Say hdpe for the hard one, as in chopping boards. The soft kind isn't here"], [/^(?:polystyrene|ps)$/, "there are two kinds. Say eps for the white foam, or hips for solid sheet, which is far stronger"], [/^plastics?$/, "say which plastic, such as pla, petg, abs, acrylic, poly or hdpe"], [/^metals?$/, "say which metal, such as steel, stainless, al, copper or brass"], [/^hardwood$/, "say which wood, such as oak, beech, ash or maple"],
  [/^(?:fe|iron)$/, "say steel. Cast iron is brittle and isn't here"], [/^(?:cast|grey|gray|ductile|wrought) iron$/, "it isn't in the library. Cast iron is brittle, so don't take it for steel"], [/^(?:pb|lead|tin|zinc|solder|magnesium|gold|silver)$/, "it isn't in the library"], [/^(?:fibreglass|fiberglass|grp|glass fibre|glass fiber|glass reinforced plastic)$/, "say grpsheet for a bought profile, or fr4 for circuit board. Laid up by hand it's far weaker, and that isn't here"],
  [/^(?:print|printed|3d print|3d printed|filament)$/, "say which plastic it's printed in, such as pla, petg, asa or tpu"], [/^(?:sheet|plate|tube|pipe|bar|rod|profile|board|strip|wire|block|section|box section|hollow section|angle|channel)$/, "that's a shape. Say what it's made of"],
  [/^foams?$/, "say which foam: eps for the white packing sort, xps for blue or pink boards, epp for the bendy sort that model planes are made of, or pufoam for the stiff yellow sort"], [/^(?:polyurethane|pu|pur)$/, "there are two kinds. Say pufoam for the stiff foam, or pucast for the casting sort"],
  [/^(?:304l|316l|stainless 304l|stainless 316l|stainless steel 304l|stainless steel 316l)$/, "the L sorts can be a sixth weaker than plain 304 or 316 (ASTM A240 asks for 170 MPa, not 205). If its papers say 304/304L, say stainless. If not, say stainless and leave a quarter to spare"],
  [/^(?:en8|en19|en24|1045|c45|4140|42crmo4|tool steel)$/, "it's stronger than mild steel, but it cracks more easily, beside a weld most of all. For bending, pulling or twisting say steel, which is on the safe side"], [/^(?:duralumin|dural|2024(?: t3| t4)?)$/, "it isn't here. Say extrusion, which is weaker, so that's on the safe side. Never weld it: it cracks"], [/^(?:aluminium )?5052(?: h32)?$/, "it isn't here. Say extrusion, which is weaker, so that's on the safe side"],
  [/^(?:birch|mahogany|teak)$/, "it isn't here. Say pine, which is weaker, so that's on the safe side. Birch plywood is ply"],
];
/** Names that cover a strong sort and a weak one, where the Bench goes by the strong one. The answer says so, because what's in somebody's hand may be the other. After it comes the weak one, so that work() can see whether it would still hold. */
const SORTS: readonly (readonly [names: string, says: string, weak?: string])[] = [
  ["aluminium|aluminium bar|al bar|alu", "This is for aluminium 6082-T6. Bars, angles and tubes from a hardware shop are often a softer sort with about half its strength, and for that say extrusion.", "extrusion"],
  ["plywood|ply board", "This is for birch plywood. Softwood plywood from a builder's yard has under half its strength, and for that say softply.", "softply"],
  ["nylon", "This is for printed nylon with carbon fibre in it. Plain nylon bends far more. Say pa for a plain print, or pa6bar for a bar.", "pa"],
  ["titanium|ti", "This is for grade 5. Grade 2, the pure sort, has about a third of its strength."],
  ["resin", "This is for epoxy, the sort you pour. What a resin printer makes has about a quarter of its strength, and for that say resinstd.", "resinstd"],
  ["poly", "This is for polycarbonate. Polythene is far weaker, and for that say hdpe.", "hdpe"],
  ["s355", "This goes by mild steel, S235. S355 is half as strong again."],
];
/** The size, the shape and the way it's made, which don't change what these are: "18 mm plywood" is plywood, and "oak plank" is oak. "Aluminium sheet" and "ABS sheet" have rows of their own. */
const FORMED = /^(?:mdf|osb|ply|softply|marineply|chipboard|hardboard|pine|softwood|c24|cedar|larch|oak|beech|ash|maple|walnut|sapele|balsa|bamboo|acrylic|hdpe|poly|pom|ptfe|pp|steel|stainless|stainless316|brass|copper)$/, FORM = /^(?:\d+(?:\.\d+)? ?mm|solid|planed|clear) | (?:boards?|sheets?|panels?|planks?|plates?|battens?|timber|wood|poles?|bars?|rods?|dowels?|strips?|blocks?|offcuts?|\d+(?:\.\d+)? ?mm)$/, PRINT = /^(?:3d )?printed | (?:3d )?(?:filament|print|plastic)$/, off = (s: string, r: RegExp): string => { const t = s.replace(r, ""); return t === s || !t ? s : off(t, r); };
const sortOf = kept((v) => { const s = bare(plainMetal(v)); return SORTS.find(([names]) => names.split("|").some((n) => n === s || n === off(s, FORM))); });
/** What an answer has to say about a name that could mean a weaker sort. */
export const whichSort = (v: unknown): string | undefined => sortOf(v)?.[1];
/** The weaker sort that name could mean, by its short name. */ export const weakSort = (v: unknown): string | undefined => sortOf(v)?.[2];
/** What to say about a material that isn't there, when there's something useful to say. */
export const missing = (v: unknown): string | undefined => { const s = bare(plainMetal(v)); return MISSING.find(([r]) => r.test(s))?.[1]; };
const plainMetal = (v: unknown) => String(v).replace(/aluminum/gi, "aluminium");
/** Which material somebody means, out of those that are there with their names. A part of a name is never enough: "copper" has "pp" in it and isn't polypropylene, and "tube" isn't carbon tube. */
export function stuffIn<K extends string>(v: unknown, all: readonly K[], called: (k: K) => string): K | undefined {
  if (missing(v)) return undefined; const own = words(plainMetal(v)), one = (s: string) => { if (!s) return undefined; const also = known(ALIKE, s); return all.find((k) => k === s) ?? all.find((k) => k === also) ?? all.find((k) => bare(called(k)) === s); };
  return read(plainMetal(v), one) ?? all.find((k) => words(called(k)) === own) ?? read(plainMetal(v), (s) => { const f = off(s, FORM), p = off(s, PRINT), k = f === s || missing(f) ? undefined : one(f), l = p === s || missing(p) ? undefined : one(p); return k && FORMED.test(k) ? k : l && /^(?:pla|petg|abs|asa|tpu|pc|pa)$/.test(l) ? l : undefined; });
}

// ---- one word out of a short list ----
/** What people call the words that the book sums choose from, by the input they're in, and only where it can mean nothing else there. What somebody says has to match all through: "carton" isn't a car, and "windowsill" isn't wind. */
const MEANS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  fluid: { water: "fresh water|tap water|mains water|cold water|cold tap water|drinking water|rainwater|rain water|clean water|well water", sea: "sea water|seawater|salt water|saltwater|salty water|salt", air: "fresh air|room air|outside air", oil: "hydraulic oil|hydraulic fluid|iso vg 46|vg 46" },
  gas: { air: "compressed air|shop air|dry air", nitrogen: "n2", co2: "carbon dioxide", "carbon dioxide": "co2", helium: "he", argon: "ar" },
  of: { plastic: "smooth plastic", pvc: "upvc|u pvc|pvc u|cpvc|c pvc|pvc c", pe: "polyethylene|polythene|polyethene|hdpe|mdpe|ldpe", pex: "pe x|cross linked polyethylene", copper: "cu", steel: "mild steel|carbon steel|black steel|black iron|steel gas pipe", galvanised: "galvanised iron|galv|zinc coated steel", stainless: "inox|304|316", iron: "cast iron", hose: "hosepipe|garden hose|garden hosepipe|rubber hose|flexible hose|flexi hose|plastic hose", concrete: "cement", ethanol: "alcohol|bioethanol|meths|methylated spirits|denatured alcohol", alcohol: "ethanol|bioethanol|meths|methylated spirits|denatured alcohol", ice: "snow", person: "people|human|body", food: "meat", wood: "wooden|timber" },
  way: { side: "side by side|parallel|in parallel|next to each other|beside each other", row: "in row|series|in series|one after other|one behind other|one behind another|one after another|nose to tail|inline|in line" },
  kind: {
    sharp: "plain hole|drilled hole|plain drilled hole|drilled|sharp edged|sharp edge|sharp edged hole|square edged", tube: "stub|short tube|short stub|short stub of pipe|stub of pipe|short pipe|spigot", rounded: "smooth nozzle|bell mouth|bellmouth|rounded edge|rounded edges|rounded hole|nozzle|flared",
    jaw: "spider|spider coupling|jaw and spider", beam: "helical|helical beam|spiral beam", universal: "universal joint|u joint|uj|cardan|cardan joint|hookes joint", bike: "bicycle|bicycle chain|bike chain", kart: "go kart|kart chain",
    bronze: "oil filled bronze|oilite|sintered bronze|sintered|oil impregnated bronze|porous bronze|oil filled", cast: "cast bronze|greased cast bronze|solid bronze|greased bronze", lined: "ptfe lined|ptfe lined steel|steel backed ptfe|lined steel|slippery lined steel sleeve", igus: "iglidur|iglidur g|igus iglidur", acetal: "delrin|pom|derlin|polyacetal", slick: "printed bearing filament|bearing filament", printed: "3d printed|3d print|printed pla|printed petg|printed abs|pla|petg|abs", wood: "hard wood soaked in oil|oiled wood|oil soaked wood",
    grinder: "grinding wheel|angle grinder|bench grinder", "drive shaft": "driveshaft|prop shaft|propshaft", propeller: "prop", gyroscope: "gyro", wheel: "car wheel|cart wheel",
    ball: "hemisphere|hemispherical|half ball|half sphere|half round ball", ellipse: "elliptical|ellipsoidal|semi elliptical|semi ellipsoidal|half ellipse|2 1 ellipse", dished: "torispherical|klopper|kloepper|flanged and dished",
    flat: "straight|on plate|plate fins|flat fins|straight fins", rod: "pin|pins|pin fins|rods|round rods", round: "on tube|annular|circular fins|discs on tube|round fins",
    rubber: "soft rubber|rubber soft|rubber sheet", "hard rubber": "hard rubber sheet", "rubber with cloth": "cloth reinforced rubber|reinforced rubber|insertion rubber", fibre: "vegetable fibre", jointing: "compressed fibre|compressed fibre sheet|gasket jointing", "spiral wound": "spiral wound gasket", steel: "mild steel|soft steel",
    counter: "opposite ways|opposite way|counterflow|counter flow|countercurrent|counter current|contraflow|against each other", parallel: "same way|same direction|parallel flow|co current|cocurrent|coflow|co flow", cross: "like car radiator|car radiator|crossflow|cross flow",
    "air heat pump": "air source heat pump|air source|air to water heat pump|air to air heat pump|ashp", "ground heat pump": "ground source heat pump|ground source|gshp", fridge: "freezer|fridge freezer|refrigerator",
    alkyd: "ordinary metal paint|metal paint|alkyd paint|oil based|oil based paint|gloss", epoxy: "epoxy paint|two pack|2 pack|two part|2 part|two pack epoxy|two part epoxy|2k epoxy", "zinc rich": "zinc primer|zinc rich primer|zinc rich paint|zinc paint|cold galvanising|cold galvanising spray",
  },
  shape: { ball: "sphere|round ball", bar: "round bar|rod|round rod|pole|round pole|mast|cable|wire|rope", sheet: "flat sheet|square plate|square sheet|flat plate|flat panel|plate|panel|board|flat board|sign", disc: "disk|round plate|round disc|flat disc|circle|circular", box: "cube|square box|carton|cardboard box|crate|cuboid", teardrop: "tear drop", dome: "dome round side first|domed side first|half ball round side first|half ball domed side first", cup: "cup hollow side first|cup open side first|open cup|half ball open side first|half ball hollow side first", person: "person standing|standing person|man|woman|human", bike: "bicycle|cyclist", car: "family car", chute: "flat parachute", canopy: "domed parachute", round: "circle|circular|disc|disk", rectangle: "rectangular|oblong", diamond: "double wedge", curved: "biconvex|lens|lens shaped|circular arc", flat: "flat plate" },
  wheel: { crossflow: "cross flow|banki", propeller: "kaplan|prop", pelton: "pelton wheel" },
  hold: { arm: "carrier|planet carrier|planets", ring: "annulus|ring gear|outer ring", sun: "sun gear" }, drive: { arm: "carrier|planet carrier|planets", ring: "annulus|ring gear|outer ring", sun: "sun gear" },
  load: { smooth: "steady|even|uniform|smoothly|no shocks|no shock|no knocks", bumpy: "moderate shock|moderate shocks|light shock|light shocks|some shocks|medium shock", harsh: "shock|shocks|heavy shock|heavy shocks|knocks|hammering|severe" },
  driver: { motor: "electric motor|electric|stepper|stepper motor|servo|servo motor|servomotor|dc motor|ac motor|gearmotor|geared motor", "one cylinder": "single cylinder|one cylinder engine|single cylinder engine|1 cylinder|1 cylinder engine" },
  law: { cycloid: "cycloidal", parabola: "parabolic|constant acceleration", harmonic: "simple harmonic|harmonic motion" }, lining: { pad: "brake pad|disc pad", lining: "brake lining|moulded lining|moulded", iron: "cast iron", wood: "wooden|wood blocks" },
  rope: { natural: "hemp|manila|cotton|sisal|jute|natural fibre", plastic: "nylon|polyester|polypropylene|synthetic|man made" }, wheels: { ball: "ball bearing|ball bearings|roller bearing|roller bearings|needle bearings", plain: "no bearings|no bearing|bush|bushes|bushing|bushings|bronze bush|bronze bushes|plain bearing|plain bearings|plain bush" },
  on: { asphalt: "tarmac", aluminium: "al|alu", rubber: "tyre|tyres", ptfe: "teflon", polythene: "polyethylene|hdpe", wood: "wooden|timber|plywood", acrylic: "perspex|plexiglass", shoes: "shoe|boots|trainers", iron: "cast iron", steel: "mild steel|black steel|bright steel|stainless|stainless steel", polystyrene: "hips" }, steel: { s275: "steel plate|steel sheet|steel bar|black steel|hot rolled steel" }, metal: { "mild steel": "black steel|bright steel|bright mild steel|hot rolled steel|cold rolled steel" }, "the metal": { steel: "black steel|bright steel|bright mild steel|hot rolled steel|cold rolled steel" },
  under: { asphalt: "tarmac|road", aluminium: "al|alu", rubber: "tyre|tyres", ptfe: "teflon", polythene: "polyethylene|hdpe", wood: "wooden|timber|plywood", acrylic: "perspex|plexiglass", concrete: "concrete floor|concrete slab", iron: "cast iron", steel: "mild steel|black steel|bright steel|stainless|stainless steel", polystyrene: "hips" },
  unit: { "mm/s": "mm sec|mm per second|mm per sec|millimetres per second|mm s rms|mm s r m s", g: "g force|gs", "m/s2": "m s 2|m s s|m per second squared|metres per second squared" },
  where: { workshop: "garage|factory|shop floor|in workshop|in garage", garden: "outside|outdoors|yard|patio|terrace|balcony|neighbours garden|next doors garden", "living room": "lounge|sitting room|kitchen|dining room|office|study", bedroom: "nursery|sleeping|babys room|childs room" },
  rubber: { nitrile: "nbr|buna|buna n|perbunan", viton: "fkm|fpm", silicone: "vmq", neoprene: "cr|chloroprene", epdm: "epr", polyurethane: "pu|pur|urethane" },
  moves: { still: "static|stays still|not moving|doesnt move|does not move|stationary|fixed", slides: "sliding|slide|reciprocating|in and out|back and forth", turns: "turning|rotating|rotary|rotates|spinning|spins" }, lies: { lid: "groove in flat face|flat face|face seal|in flat face|flat|flange", round: "groove round plug|groove round rod|round plug|round rod|plug|piston|shaft|rod" },
  edge: { held: "clamped|clamped hard|clamped hard all round|clamped all round|held all round|held hard|fixed|fixed all round|built in|encastre", resting: "simply supported|supported|supported all round|resting all round|rests|rests on its edge|can tip|it can tip at its edge|loose all round" },
  from: { inside: "internal|internal pressure|inside pressure|pressure inside|more inside", outside: "external|external pressure|outside pressure|pressure outside|more outside" },
  holds: { air: "compressed air|breathing air|nitrogen|carbon dioxide|co2", water: "rainwater|tap water|fresh water|drinking water|only water" },
  ends: { flat: "flat plate|flat plates|flat lid|flat lids|flat ends", ball: "hemisphere|hemispheres|hemispherical|half ball|half balls|half sphere|half spheres", ellipse: "elliptical|ellipsoidal|semi elliptical|2 1 ellipse|2 1 elliptical", dished: "torispherical|klopper|kloepper|dished ends" },
  book: { en: "en 13445|en13445|european", asme: "asme viii|asme viii 1|american" },
  weld: { "all checked": "fully checked|all x rayed|fully x rayed|100 x rayed|every weld checked", "spots checked": "spot checked|spot x rayed|partly checked", "not checked": "unchecked|not x rayed|never checked|not tested|untested|home made", "no weld": "seamless|not welded|unwelded|no welds|no seam|no seams|moulded|bored from solid" },
  lag: { "mineral wool": "rockwool|rock wool|stone wool|glass wool|glasswool|fibreglass|glass fibre|loft insulation|loft|mineral fibre", "sheeps wool": "wool|sheepswool", polystyrene: "styrofoam|eps|xps|foam|polystyrene foam|expanded polystyrene|extruded polystyrene|white foam", polyurethane: "pu|pur|pu foam|polyurethane foam|spray foam|expanding foam", "foil board": "pir|pir board|celotex|kingspan|foil faced board", "foamed glass": "foamglas|foam glass", straw: "straw bale|straw bales", "pipe foam": "foam pipe lagging|foam pipe insulation|foam tube", none: "bare|nothing|no insulation|uninsulated|not insulated|no lagging|unlagged|no lag" },
  place: { outside: "outdoors|outdoor|out", indoors: "inside|indoor|in house" },
  blown: { still: "natural|natural convection|convection|passive|passive cooling|still air|no fan|fanless|without fan|fan off|no wind|no airflow|no air flow|not blown|nothing blows on it", fan: "forced|forced air|fan cooled|with fan|blower|blown by fan|computer fan", wind: "outside in wind|windy|in wind" },
  hotOf: { antifreeze: "glycol|coolant" }, coldOf: { antifreeze: "glycol|coolant" },
  doing: { sleeping: "asleep|sleep|in bed", sitting: "seated|sitting down|resting|desk work|office work|reading", standing: "standing still|standing up", "walking fast": "brisk walk|brisk walking|walking briskly" },
  pace: { quick: "fast|sudden|suddenly|instant|rapid|all at once", pump: "compressor|bike pump|hand pump|air pump", slow: "slowly|gradual|gradually" },
  fuel: { petrol: "gasoline|petrol engine", diesel: "diesel engine", pellets: "wood pellets|pellet", charcoal: "lumpwood|lumpwood charcoal|briquettes|charcoal briquettes", wood: "firewood|logs|log|fresh wood|green wood|wet wood|dry wood|seasoned wood|unseasoned wood|kiln dried wood|untreated wood|unpainted wood|heat treated wood|hardwood|softwood", propane: "lpg|bottled gas|patio gas|propane gas", butane: "camping gas|butane gas", kerosene: "paraffin|lamp oil|heating oil", "candle wax": "candles|candle|paraffin wax", alcohol: "ethanol|bioethanol|meths|methylated spirits|denatured alcohol" },
  look: { not: "not looked at|nobody looked|never looked at|no|nothing", eyes: "by eye|eye|visual|visually|with eyes|magnifying glass|magnifier", dye: "dye penetrant|penetrant|penetrant dye|dye check|dye test" },
  /* Yes and no. Each word stands for one of them there, whatever else it can mean elsewhere. */
  steady: { yes: "always|always on|always there|constant|constantly|permanent|permanently|hanging|hangs there|for years|years|24 7|24 hours|day and night|all time|all day|all year|forever|for ever|continuous|continuously|sustained|static|dead load|stays on|stays there|long term|never stops|never lets up|never let up|no let up|never comes off|non stop|nonstop", no: "brief|briefly|short|short time|not for long|gust|gusts|gust wind|wind gusts|momentary|momentarily|moment|for moment|only for moment|few seconds|for few seconds|comes and goes|on and off|lets up|comes off again|taken off again|sometimes|only sometimes|now and then|occasionally" },
  repeats: { yes: "cyclic|repeated|repeating|comes and goes|on and off|every day|daily|vibration|vibrating|vibrates|shaking|back and forth|both ways|often|many times", no: "static|steady|constant|once|one off|permanent|never changes" },
  rough: { yes: "shock|shocks|knock|knocks|knocking|vibration|vibrating|shaking|bumpy|rough|harsh|hammering", no: "smooth|smooth running" }, oil: { yes: "oily|oiled|oil on it|some oil|greasy|greased|wet", no: "dry|clean|no oil" }, wet: { yes: "damp|oily|oiled|oil|greasy|greased|soaked|soapy", no: "dry|bone dry" },
  keyed: { yes: "keyway|with keyway|has keyway|key|keyed", no: "no keyway|no key|without keyway" }, ball: { yes: "ballscrew|ball screw|ball nut|recirculating ball", no: "acme|trapezoidal|sliding nut|plain nut" }, bought: { yes: "bought|shop bought|bought and tested|bought tested tank", no: "home made|homemade|diy|made at home|made it myself" },
  joint: { corner: "fillet|fillet weld|t joint|tee joint", butt: "edge to edge|butt joint|butt weld", lap: "overlap|lap joint|overlapping" }, use: { oring: "o ring|o ring groove|static o ring" },
};
/** Words that could be two things, each with what to say. `has` is a word of the list it's for. */
const COULD: readonly (readonly [input: string, has: string, said: RegExp, says: string])[] = [
  ["how", "arm", /\bboth\b/, "it's fixed only if neither end can tip at all, as when both are set in concrete. If they can tip even a little, it's shelf (resting on both)"],
  ["how", "arm", /^(?:clamped|fastened|built in|encastre|welded|bolted|screwed|glued|mounted|wall mounted|wall mount|on wall|fixed to (?:wall|post))\b/, "it could be held at one end (arm), which is far weaker, or at both ends (fixed)"],
  ["ends", "pair", /./, "say how each end is held: loose (nothing at the far end), single (one bearing at each end), pair (two bearings side by side at one end) or both (two at each end, so neither can tip)"],
  ["ends", "flagpole", /^(?:fixed|clamped|held|bolted|welded|concreted|built in|set in|one end)\b/, "say both ends. It's flagpole if its top is free to move, one clamped if its top is held but can tip, and clamped if both ends are held hard"],
  ["way", "across", /^(?:flat|lying|laid|horizontal\w*|vertical\w*|on (?:its )?(?:side|edge|back|end)|printed|either|both|any|diagonal\w*|45)\b/, "say which way the load pulls, whichever way it was made. It's along if it runs along the layers or the grain, and across if it pulls them apart, which is far weaker"],
  ["kind", "gt2-2", /\bgt3\b/, "GT3 belts come with teeth 2, 3 or 5 mm apart. Say gt2-2, gt2-3 or gt2-5, by how far apart they are"],
  ["kind", "gt2-2", /timing|toothed|cog|synchronous/, "there are many sorts of toothed belt. The name is printed on its back, such as gt2 or htd 5m. If there's none, measure from one tooth to the next"],
  ["place", "damp", /\b(?:mostly|but|often|never|not|usually) .*\bdry\b|\bdry\b.*\b(?:but|mostly|dock|sometimes|usually|season)\b/, "if it's ever wet or salty, it isn't dry. Say damp for a shed, rain for outside, or coast near the sea"],
  ["place", "damp", /desert/, "deserts can be as kind as a heated room (dry) or as hard as a shed (damp). Near the sea it's coast"],
  ["repeats", "both ways", /cycl|repeat|fatigue|every|daily|often|dynamic|vibrat|shak|not (?:steady|constant|static)|yes/, "it's on and off if the load comes and goes, and both ways if it also pushes back the other way, which is harder on the weld"],
  ["kind", "rounded", /^(?:round|circular|smooth)(?: hole)?$/, "round holes with plain edges are sharp. If the edge is smoothed off so that nothing catches, it's rounded"],
  ["kind", "ellipse", /^(?:domed?|round|rounded|curved|dish)\b/, "it's ball for half a ball, ellipse for one half as deep as that, and dished for a shallow one with a tighter bend round its rim"],
  ["ends", "ellipse", /^(?:domed?|dish(?:es)?|round|rounded|curved|caps?|pipe caps?|end caps?|convex)\b/, "it's ball for half balls, ellipse for ends half as deep as that, dished for shallow ones with a tighter bend round the rim, and flat"],
  ["kind", "jointing", /\b(?:paper|cellulose|card|cardboard)\b/, "it's fibre if it's plain vegetable fibre, and jointing if the packet says compressed fibre, which has to be squeezed far harder"],
  ["kind", "jointing", /ptfe|teflon|cork|foam|graphite|silicone sealant|liquid|sealant/, "use rubber, hard rubber, rubber with cloth, fibre or jointing. How hard that one has to be squeezed isn't here, so otherwise give m and y from its maker"],
  ["kind", "air heat pump", /^heat ?pump\b/, "say what it takes its heat from: air heat pump or ground heat pump"],
  ["weld", "all checked", /x ray|checked|tested|inspected|certified|ultrasonic|professional/, "it's all checked if every bit of weld was x-rayed, spots checked if only parts were, and not checked if nobody did"],
  ["edge", "held", /corner|\b(?:one|two|three|1|2|3|both|opposite|some|part|partly)\b|loose|weight/, "edge is for a plate that's held, or that rests, all the way round. On two sides only it's a shelf: use beam. At the corners there's no sum here"],
  ["edge", "held", /bolt|screw|glued?|stuck|sealed|frame|rebate|taped|welded/, "it's held only if its edge can't tip at all, as in a thick steel ring. If it can tip even a little, it's resting"],
  ["from", "outside", /vacuum|suck/, "a vacuum inside means it's pushed from outside. Say outside or inside, whichever has more pressure"],
  ["moves", "turns", /^(?:dynamic|moving|moves|yes)\b/, "it's slides if it goes in and out, and turns if it goes round"],
  ["shape", "can", /cylinder|cylindrical|\btubes?\b|\bpipes?\b|\bdrum\b|barrel|bottle/, "it's bar if the flow comes from the side, and can if it comes at the end"],
  ["shape", "car", /\bvans?\b|caravan|lorry|truck|\bbus\b|motor ?(?:bike|cycle)|motorhome|scooter/, "how much that drags isn't here. Give cd and area if you know them, or use box, which drags more"],
  ["shape", "chute", /parachute/, "it's chute for a flat one, and canopy for one sewn as a dome, which drags twice as much"],
  ["shape", "cup", /half|hemispher|bowl/, "it's dome if the round side goes first, cup if a hollow side does, and disc if a flat side does"],
  ["wheels", "ball", /bearings?\b/, "it's ball for ball or roller bearings, and plain for a bush or a bare hole"],
  ["load", "harsh", /vibrat|jerk|shak|uneven|variable|varying|medium|moderate|intermittent/, "it's bumpy for a bit of jerking, and harsh for real knocks"],
  ["driver", "one cylinder", /engine|petrol|diesel|mower/, "it's one cylinder for a small engine with just the one, as in a mower, and engine for one with more"],
  ["where", "bedroom", /^(?:house|home|indoors|inside|room|flat)\b/, "it's living room or bedroom, and a bedroom has to be quieter"],
  ["metal", "mild steel", /^(?:tube|pipe|box section|angle|bolts?|spring)$/, "that's a shape. Say which metal it is"],
  ["at", "surface", /\b(?:holes?|notch|corner|threads?|slot)\b/, "beside a round hole metal is pulled about 3 times as hard, and more in a sharp corner. So use edge, and give the stress right there"],
  /* These say what the words mean, for whatever else somebody calls them. */
  ["at", "surface", /./, "it's edge if it starts at an edge, which is the worst, inside if it goes right through with metal on both sides of it, and surface if it's only partway through"],
  ["ends", "flagpole", /./, "it's flagpole if its top is free to move, pins if both ends are held but can tip, one clamped if only one of them can tip, and clamped if neither can"],
  ["ends", "plain ground", /./, "it's closed if the last turn at each end lies against the next, ground if that's ground flat as well, and plain if the wire is only cut off"],
  ["repeats", "both ways", /./, "it's no for a load that stays the same, on and off if it comes and goes, and both ways if it also pushes back the other way"],
  ["shape", "u", /./, "it's one for a bead down one side, two for one down each side, u for three sides, box for all round a square or flat bar, and tube for all round a tube or round bar"],
];
/** Words that change nothing: little ones, and what a thing's called on top of what it's made of. */
const EMPTY = /^(?:[a-z]|in|on|at|by|to|of|for|from|is|it|its|be|this|that|my|our|your|some|made|sort|kind|type|size|sized|small|big|large|new|ordinary|normal|plain|standard|usual|typical|common|everyday|pipes?|piping|tubes?|tubing|plates?|sheets?|bars?|rods?|boards?|blocks?|strips?|wires?|parts?|pieces?|material|metal|alloy|grade|class|bolts?|screws?|nuts?|washers?|nails?|chain|roller|ansi|iso|gears?|wheels?|rings?|seals?|gaskets?|flanges?|joints?|couplings?|bush(?:es)?|bushings?|bearings?|linings?|welds?|welded|ends?|edges?|sides?|fins?|faces?|surface|insulation|lagging|petrol|diesel|electric|mm|cm|kg|a[24]|t[3-9]\d*|h(?:111|112|116|32|34))$/, /** The same for where something is, and for what lies on what. That sum reads wet and oily by itself. */ SPOTS: Readonly<Record<string, RegExp>> = { place: /^(?:near|next|beside|under|over|close|room)$/, on: /^(?:wet|damp|soapy|oily|oiled|greasy|greased|muddy|floor)$/, under: /^(?:wet|damp|soapy|oily|oiled|greasy|greased|muddy|floor|slab|ground)$/ };
/** A size changes nothing: 22 mm copper pipe is copper pipe. Any other number might be a grade: 1060 steel isn't plain steel. */ const SIZES = /(?<= )(?:\d+(?:\.\d+)? ?(?:mm|cm|m|kg|in|inch|inches|ft|litres?|l|µm|um)|m\d+)(?= )/g;
/** Little words that join two things. */ const JOINS = /^(?:and|or|with|on|over|under|in|to|between|then|plus|inside|onto|against)$/;
/** Names for a whole family, each with those of it that may be on the same list. The one that says which of the family it is counts, as in galvanised steel. But wood and iron are two things. */
const KINDS_OF: Readonly<Record<string, RegExp>> = {
  steel: /^(?:galvani[sz]ed|stainless|cast iron|spring|silver|rebar|[a-z]*\d+)$/,
  "mild steel": /^(?:galvani[sz]ed|stainless|(?:plated|hard) steel|cast iron)$/,
  iron: /^galvani[sz]ed$/,
  plastic: /^(?:pvc|pe|pex|hose|polythene|acrylic|ptfe|polystyrene|nylon)$/,
  water: /^(?:sea|antifreeze)$/,
};
/** What's on the outside counts: chrome plated steel is chrome to whatever touches it. */ const COATED = /\b(?:plated|coated|clad|dipped|covered|faced|backed)\b/;
/** Which metals are one and the same underneath. */ const metalOf = (x: string) => (/aluminium/.test(x) ? "aluminium" : /steel|galvani|cast iron/.test(x) ? "steel" : x);
/** What somebody typed, in one way of spelling: small letters, no "a" or "the", no marks but a point inside a number. */
const plain = kept((v) => ` ${v.normalize("NFKC").toLowerCase().replace(/²/g, "2").replace(/³/g, "3").replace(/['’]/g, "").replace(/[^\p{L}\p{N}.]+/gu, " ").replace(/\.(?!\d)|(?<!\d)\./g, " ").replace(/\s+/g, " ").replace(/aluminum/g, "aluminium").replace(/galvaniz/g, "galvanis").replace(/\bfiber/g, "fibre").replace(/center/g, "centre").replace(/\btire/g, "tyre").replace(/\bmold/g, "mould")} `.replace(/ no (?=\d)/g, " ").replace(/ (?:an?|the)(?= )/g, "").replace(/\s+/g, " ").trim());
const spelt = new Map<string, string>(), plainly = (n: string) => { let p = spelt.get(n); if (p === undefined) spelt.set(n, (p = plain(n))); return p; }, has = (s: string, n: string) => !!n && s.includes(n) && ["", "s", "es"].some((e) => ` ${s} `.includes(` ${n}${e} `));
/** Inputs where yes is the harder one, so a yes said in a roundabout way is safe to take. */
const HARDER = /^(?:steady|repeats|rough|oil|wet|keyed)$/, ITS = /^(?:its?|it is|that|thats|they|theyre) (?=.)/;
/** Yes or no by another name, where the input takes those: "always" for steady is yes. Said twice over, as in "a gust, sometimes", both have to mean the same. "Not brief" is the other way round. */
export const yesName = (k: string, v: unknown): boolean | undefined => {
  const m = MEANS[k]; if (!m?.yes || typeof v !== "string") return undefined; const one = (s: string) => (!s ? undefined : oneOf(m.yes, s) ? true : m.no && oneOf(m.no, s) ? false : undefined), s = plain(v).replace(ITS, ""), said = one(s); if (said !== undefined) return said;
  const [head, ...rest] = v.split(/[,;()]/).map((x) => plain(x).replace(ITS, "")).filter(Boolean), yes = /^(?:yes|true)$/.test(head ?? "") ? true : /^(?:no|false)$/.test(head ?? "") ? false : undefined, parts = (yes === undefined && head ? [head, ...rest] : rest).map(one), all = parts[0]; if (parts.length > (yes === undefined ? 1 : 0) && all !== undefined && parts.every((x) => x === all) && (yes === undefined || yes === all || (all && HARDER.test(k)))) return all;
  const not = /^(?:not|never|no) (.+)$/.exec(s)?.[1]; return not && HARDER.test(k) ? (one(not) === false ? true : k === "steady" && /^(?:always(?: on| there)?|constant(?:ly)?|continuous(?:ly)?|static|24 7)$/.test(not) ? false : undefined) : undefined;
};
/** Yes or no for an input, or nothing when it has to be asked. `says` is what the input says about itself, and `own` is whether it was sent back word for word, which is a yes. */
export const yesIn = (k: string, says: string, v: unknown, own = false): boolean | undefined => {
  if (k === "lined") return lining(v); if (typeof v !== "string") return yesNo(v); const named = yesName(k, v), s = v.trim(), all = says.toLowerCase(); if (named !== undefined) return named;
  if (own && !(/\b(?:no|not|nothing|never|mustn't|isn't)\b/.test(all) && !/\b(?:no|not|never|without)\b/i.test(s))) return true; const y = yesNo(s);
  /* "Not a problem" doesn't say no, and "no, it hangs there for a week" doesn't say it comes off. */ if (y === false && ((/^(?:not|no|never) \w/.test(bare(s)) && !new RegExp(`^(?:not|no|never) (?:at all|really|need\\w*|thanks|way|${k}|it\\w*|yet|${(all.match(/[a-z]{4,}/g) ?? ["-"]).join("|")})`).test(bare(s))) || (k === "steady" && /\b(?:always|stay\w*|hang\w*|weeks?|months?|years?|days?|overnight|hours?|permanent\w*|constant\w*)\b/i.test(s)))) return undefined; return y;
};
/** Whether that's another name for one of the words an input takes, all through. "No fan" is one, though it starts with a no. */
export const isName = (k: string, v: unknown): boolean => { const s = plain(v); return Object.values(MEANS[k] ?? {}).some((l) => l.split("|").some((n) => plainly(n) === s)); };
/** What to say to a word that could be two things, if there's something useful to say. */
export const unclear = (k: string, v: unknown, all: readonly string[]): string | undefined => { const s = plain(v); const why = COULD.find(([input, one, said]) => input === k && all.includes(one) && said.test(s))?.[3]; return why && why[0].toUpperCase() + why.slice(1); };
/** A list that came as text, because that's all some tools can send: "[[0, 0], [60, 0]]" or "[{kg: 2, at: 100}]". */
export const listIn = (v: unknown): unknown => { /* "0, 1, 0, 2" is a list as well. Two numbers and a comma could be one number. */ if (typeof v === "string" && /^\s*-?\d+(?:\.\d+)?(?:\s*[,;]\s*-?\d+(?:\.\d+)?){2,}\s*$/.test(v)) return v.split(/[,;]/).map(Number); if (typeof v !== "string" || !/^\s*\[[\s\S]*\]\s*$/.test(v)) return v; try { return JSON.parse(v.replace(/([{,]\s*)([a-z]\w*)\s*:/gi, '$1"$2":')); } catch { return v; } };
/** "No crack", "crack: no" and "crack is unlikely" don't say that there is one. */
const denied = (s: string, n: string): boolean => new RegExp(`\\b(?:no|not|non|never|without|hardly|isnt|arent|wasnt)(?: (?:a|an|any|the|really|visible|obvious|signs?|of|small|big))* ${n}(?:s|es)?\\b|\\b${n}(?:s|es)?(?: is| are)? (?:no|none|not really|nope|unlikely|missing)(?: |$)`).test(s);
/** Which of a short list somebody means. The whole of what they said has to be known, but for words that change nothing. Two things at once are asked about, unless the list runs from mild to harsh, and then the harshest counts. `told` is for a list where people describe something at length. */
export function wordOf<K extends string>(k: string, v: unknown, all: readonly K[], also: Readonly<Record<string, K>> = {}, o: { harshest?: boolean; told?: boolean; both?: string } = {}): K | undefined {
  const own = all.find((x) => x === v); if (own) return own; const s = plain(v).slice(0, 200); if (!s || typeof v === "object") return undefined;
  const names: [string, K][] = [...all.map((x): [string, K] => [plainly(x), x]), ...Object.entries(also).map(([n, x]): [string, K] => [plainly(n), x]), ...Object.entries(MEANS[k] ?? {}).flatMap(([to, l]) => { const x = all.find((y) => plainly(y) === plainly(to)); return x ? l.split("|").map((n): [string, K] => [plainly(n), x]) : []; })];
  const whole = names.find(([n]) => n === s); if (whole) return whole[1]; const why = unclear(k, v, all); if (why) throw new Error(`${k} can't be ${String(v).trim().slice(0, 40)}. ${why}`);
  const found = names.filter(([n]) => has(s, n)), free = found.filter(([n]) => !found.some(([m]) => m.length > n.length && has(m, n))), left = free.map(([n]) => n).sort((a, b) => b.length - a.length).reduce((t, n) => ["", "s", "es"].reduce((u, e) => u.replaceAll(` ${n}${e} `, "  "), t), ` ${s} `).replace(SIZES, " ").split(/ +/).filter(Boolean);
  const numbers = all.filter((x) => /^\d/.test(x)).length > 2, graded = numbers || o.harshest ? [] : free.filter(([n]) => /\d/.test(n) && !/^(?:co2|n2)$/.test(n)), of = graded.length ? graded : free, known = [...new Set(of.map(([, x]) => x))], real = known.length > 1 && !left.some((w) => JOINS.test(w)) ? known.filter((x) => !known.some((y) => y !== x && KINDS_OF[x] && (KINDS_OF[x].test(y) || COATED.test(s)))) : known, meant = real.length ? real : known; if (!meant.length) return undefined;
  if (meant.length > 1 && !o.harshest) throw new Error(`${k} can't be both ${meant.join(" and ")}. Say which one it is${o.both ?? ""}`); const one = o.harshest ? all[Math.max(...meant.map((x) => all.indexOf(x)))] : meant[0];
  if (k === "metal" && new Set(meant.map(metalOf)).size > 1) throw new Error(`${k} can't be both ${meant.join(" and ")}. Two different metals mostly won't weld to each other, so bolt or rivet them. If it's only one of them, say which`); if (o.told && !(o.harshest && one === all[all.length - 1]) && (turnedRound(v) || free.some(([n]) => denied(s, n)))) return undefined;
  return left.every((w) => w === k || (EMPTY.test(w) && !(k === "unit" && w.length === 1)) || SPOTS[k]?.test(w)) || (o.told && !(o.harshest && one === all[0])) ? one : undefined;
}

// ---- what inputs get called ----
const GRAIN = "grain|graindirection|layers|layerdirection|layerorientation|printorientation|orientation|printdirection", FORCE = "force|appliedforce|appliedload|pointload|pointforce", SUPPORT = "support|supports|supporttype|supportcondition|supportconditions|fixing|fixity|held|mounting|boundary|boundarycondition|boundaryconditions|endcondition|endconditions|endfixity", BOLT = "diameter|dia|d|boltsize|screwsize|threadsize|bolt|screw|thread|boltdiameter|screwdiameter", MANY = "number|numberof|howmany|qty|quantity", SAG = "maxsag|allowablesag|sagallowed|saglimit|maxdeflection|allowabledeflection|deflectionlimit", AXIAL = "axialload|axialforce", ROUND = "diameter|dia", PIPES = "pipeflow|hammer|pump|suction|fanflow|drain|hydro", SECTION = "section|crosssection|profile";
/** Other names for an input, where they can only mean that one, for every sum that has it. They're in small letters, with no spaces or dashes: "Wall_Thickness" is wallthickness. */
const CALLED: Readonly<Record<string, string>> = {
  tall: "height|high", wide: "width|breadth", width: "wide|breadth|facewidth", long: "length|len", length: "long|len|span", outside: "outer|outerdiameter|outsidediameter|externaldiameter|od", inside: "inner|id|bore|innerdiameter|insidediameter|internaldiameter", bore: "inside|inner|id|innerdiameter|insidediameter|internaldiameter|borediameter|boresize", hole: "holediameter|holesize", outer: "outside|outerdiameter|outsidediameter|od", inner: "inside|id|innerdiameter|insidediameter",
  axial: `thrust|${AXIAL}|thrustload|thrustforce`, radial: "radialload|radialforce", rpm: "speed|revs|rotationalspeed|rotationspeed|turnsaminute|revsperminute", speed: "velocity|airspeed", wind: "windspeed|gustspeed", flow: "flowrate", temp: "temperature|workingtemp|workingtemperature|operatingtemp|operatingtemperature", fluid: "liquid|medium", fill: "infill|infilldensity|infillpercent|infillpercentage", kind: "type", grade: "class|boltgrade|boltclass|propertyclass|strengthclass|screwgrade",
  code: "bearing|bearingcode|bearingtype|bearingnumber|designation|model|partnumber|type", lag: "insulation|insulationtype|insulationmaterial", lagThick: "insulationthickness|lagthickness", centres: "centredistance|distancebetweencentres|centretocentre|shaftdistance", perDay: "timesaday|timesperday|cyclesperday|loadsperday", lined: "liner|lining|coated|coating", mat2: "material2|secondmaterial|othermaterial", mateMat: "matematerial|matingmaterial", nutMat: "nutmaterial", hub: "hubmaterial|wheelmaterial", thick2: "thickness2",
  teeth: "numberofteeth|teethcount|toothcount|numteeth", mod: "module|gearmodule", module: "mod|gearmodule", mate: "mateteeth|matingteeth|otherteeth", uts: "tensilestrength|ultimatestrength|ultimatetensilestrength|fu", sy: "yieldstrength|yield|yieldstress|fy", mu: "friction|frictioncoefficient|coefficientoffriction", friction: "mu|frictioncoefficient|coefficientoffriction", kg: "mass", mass: "kg", watts: "wattage",
  torque: "twist", years: "lifetime|servicelife|designlife|lifeinyears", area: "surfacearea", ratio: "gearratio", span: "wingspan", chord: "chordlength|wingchord", amps: "current|amperage", db: "level|noiselevel|soundlevel|soundpressurelevel|decibels|dba|loudness",
};
/** The same for a few sums, where a name means one thing there and another thing, or two, somewhere else. These come first. */
const HERE: readonly (readonly [sums: string, names: Readonly<Record<string, string>>])[] = [
  ["fatigue|life|creep|crack|drop|beam|shaft|weld|gear|spring|twistspring|snapfit|glue|column|quietbox|flange|plate|dome|tank|opening|vessel|fin|findfault|prove|weigh|shock", { mat: "material" }],
  ["fatigue|life|creep|drop|beam|thread|snapfit|column", { way: GRAIN }],
  ["beam", { load: FORCE, how: `${SUPPORT}|ends|type`, may: SAG, at: "position|loadposition|loadat", shape: SECTION, wall: "wallthickness" }],
  ["column", { load: `${FORCE}|${AXIAL}|compression`, ends: `${SUPPORT}|how`, off: "offset|eccentricity|offcentre", shape: SECTION, wall: "wallthickness" }],
  ["shaft", { d: `${ROUND}|shaftdiameter`, bend: "bending|bendingmoment|moment", twist: "torque|torsion", keyed: "keyway|haskeyway" }],
  ["shaft|column|key", { safe: "safetyfactor|factorofsafety|fos" }],
  ["bolt", { size: BOLT, pull: `tension|tensile|tensileforce|tensionforce|tensileload|${AXIAL}|axial|pullforce|pullload`, side: "shear|shearforce|shearload|lateral|lateralforce|lateralload|sideforce|sideload|sideways", torque: "tighteningtorque" }],
  ["boltgroup", { size: BOLT, load: `${FORCE}|shear|shearforce|shearload`, count: `${MANY}|bolts|numberofbolts|numbolts|boltcount`, arm: "offset|lever|leverarm|eccentricity|reach", thick: "thickness|platethickness" }],
  ["thread", { size: BOLT, pull: `${FORCE}|load|tension|pullforce|pulloutforce|pulloutload|tensileforce|${AXIAL}`, deep: "depth|engagement|threaddepth|threadengagement|engagementlength|threadlength|insertlength", into: "hole|holetype|threadtype|type" }],
  ["clutch", { want: "torque|twist|requiredtorque|torquerequired|torqueneeded", press: "clampforce|clampingforce|axialforce|force" }],
  ["bandbrake", { want: "torque|twist|requiredtorque|torquerequired|torqueneeded", across: "drumdiameter|drum", wrap: "wrapangle|contactangle|angle" }],
  ["capstan", { turns: "wraps|numberofturns|numberofwraps" }], ["stopping", { torque: "braketorque|brakingtorque" }], ["hoist", { lines: "ropes|falls|numberofropes|ropescount|partsofline" }],
  ["whichdrive", { apart: "centres|centredistance|distancebetweencentres|distancebetweenshafts|shaftdistance|distance" }], ["whichslide", { push: `${FORCE}|thrust`, travel: "stroke|distance|length" }],
  ["bush|coupling|cam", { bore: "shaftdiameter|shaftsize|shaft" }], ["hammer", { shuts: "closingtime|closuretime|closetime|shuttime|valveclosingtime" }], ["pump", { lifts: "maxhead|maximumhead|shutoffhead", gives: "maxflow|maximumflow" }],
  ["jet", { hole: "nozzle|nozzlediameter|nozzlesize" }], ["lagging", { hot: "pipetemp|pipetemperature" }], ["zinc|rust|paint", { years: "life" }], ["sunpanel", { days: "autonomy|daysofautonomy|backupdays" }], ["cam", { lift: "stroke" }],
  ["heats|warmup", { from: "start|starttemp|starttemperature|initialtemp|initialtemperature", to: "end|endtemp|endtemperature|finaltemp|finaltemperature|target|targettemp|targettemperature" }],
  ["fatigue|crack", { top: "maxstress|maximumstress|peakstress", low: "minstress|minimumstress", swing: "stressrange|stressswing", start: "flaw|flawsize|initialflaw|cracksize|cracklength|initialcrack|defectsize" }],
  ["thread|glue|plate", { steady: "permanent|constant|sustained|staysloaded" }], ["bolt|glue", { repeats: "cyclic|repeated|repeating" }],
  ["weld", { load: FORCE, arm: "offset|lever|leverarm|eccentricity|reach", shape: "sides|welds|numberofwelds", leg: "legsize|leglength", long: "weldlength" }],
  ["bearing|roller", { rough: "shock|shocks|knocks", hours: "lifehours|hoursoflife" }], ["bearing", { count: "numberofbearings|qty|quantity|howmany" }],
  ["spring", { load: `${FORCE}|maxload|maxforce`, wire: "wirediameter|wirethickness|wiresize", coils: "totalcoils", free: "freelength|freeheight", low: "minload|minforce", ends: "endtype", mat: "wirematerial" }],
  ["twistspring", { wire: "wirediameter|wirethickness|wiresize", turns: "coils", arm: "armlength|leglength", pin: "pindiameter|mandrel", mat: "wirematerial" }],
  ["leadscrew", { d: `${ROUND}|screwdiameter`, load: `${FORCE}|${AXIAL}|thrust`, ends: SUPPORT, nut: "nutlength", motor: "motortorque" }],
  ["belt|chain", { kind: "belt|belttype|chain|chaintype|type", small: "smallteeth|smallpulley|smallpulleyteeth|smallsprocket|smallsprocketteeth", big: "bigteeth|bigpulley|bigpulleyteeth|large|largeteeth|largepulley|largepulleyteeth|bigsprocket|bigsprocketteeth|largesprocket|largesprocketteeth" }],
  ["pressfit", { d: "shaftdiameter|jointdiameter", bite: "interference|oversize", shaft: "shaftmaterial", mat: "ringmaterial" }], ["key", { d: `${ROUND}|shaftdiameter`, mat: "keymaterial" }],
  ["snapfit", { catch: "undercut|deflection|hookdepth|hookheight", slope: "angle|rampangle|leadinangle" }], ["slip", { slope: "angle|incline|slopeangle" }],
  ["glue", { glue: "adhesive|gluetype|adhesivetype|type|kind", lap: "overlap|overlaplength|laplength", pull: `${FORCE}|load|pullforce|shear|shearforce|tension` }], ["bush", { load: `${FORCE}|radialload|radialforce`, kind: "type|material|mat" }],
  ["snapfit|glue|dome|plate|flange|gasket|rust|zinc|findfault|weldcheck|welding|preheat|fin|wallheat", { thick: "thickness" }], ["quietbox", { t: "thickness|thick|wallthickness" }], ["key", { tall: "thickness|thick" }],
  ["tank|opening|vessel", { inside: ROUND, wall: "thickness|thick|wallthickness", holds: "contents|content|fluid|filledwith|contains" }], ["tank", { ends: "heads|endshape|endtype|headtype", weld: "jointefficiency|weldefficiency", rust: "corrosionallowance", endwall: "lid|endthickness|lidthickness" }], ["hammer|sendaway", { wall: "thickness|wallthickness" }],
  ["dome", { wide: `${ROUND}|insidediameter|innerdiameter` }], ["plate", { load: FORCE, may: SAG }], [PIPES, { of: "material|mat|pipe|pipematerial|pipetype", rough: "roughness" }], ["drain", { deep: "depth|waterdepth|level", across: "tankdiameter|tankwidth" }],
  ["oring", { deep: "groovedepth", wide: "groovewidth", thick: "corddiameter|cordthickness|crosssection|cord", hard: "hardness", rubber: "material|mat" }], ["lipseal", { d: `${ROUND}|shaftdiameter`, rubber: "material|mat" }], ["lagging", { d: "outsidediameter|outerdiameter|od" }],
  ["gasket|flange", { bolts: `${MANY}|count|numberofbolts|numbolts|boltcount|screws|numberofscrews`, size: "boltsize|screwsize|boltdiameter|screwdiameter" }],
  ["windpower", { across: `${ROUND}|rotordiameter|bladediameter|sweptdiameter` }], ["drag|fall|balance|stopping|coupling|bandbrake", { across: ROUND }], ["fin", { count: `${MANY}|fins|numberoffins` }],
  ["windpush", { wind: "speed" }], ["icebox", { load: "food|kg|mass" }], ["welding", { metal: "material|mat" }], ["preheat", { steel: "material|mat|steelgrade" }], ["drop", { height: "fallheight|dropheight" }], ["heats|warmup", { of: "material|mat|substance|what" }], ["wallheat", { in: "insidetemp|insidetemperature|indoortemp|indoortemperature", out: "outsidetemp|outsidetemperature|outdoortemp|outdoortemperature" }],
];
/** Names that could be two things, each with the two. */
const WHICH: readonly (readonly [sums: string, names: string, could: string])[] = [
  ["beam|column", "depth", "how tall it is (tall) or how far it goes from front to back (wide)"],
  ["beam", "overhang|reach", "how far it sticks out past a support (over) or the whole arm (length)"],
  ["beam", "uniformload|uniform|udl|distributedload|distributed|lineload|evenload", "all of it, or so much for each metre. Work out all of it, and give that as spread (N spread evenly)"],
  ["bolt", `${FORCE}|load`, "a pull on the joint (pull) or a push sideways (side)"],
  ["bearing|roller", `${FORCE}|load`, "across the shaft (radial) or along it (axial)"],
  ["bolt|boltgroup", "material", "what it clamps (mat) or the bolt itself (grade)"],
  ["thread", "material", "what the screw goes into (mat) or the screw itself (grade)"],
  ["pressfit", "material", "the ring (mat) or the shaft (shaft)"],
  ["pressfit", "hole|bore|holediameter|holesize|innerdiameter|insidediameter", "the ring's hole (d) or a hole down the middle of the shaft (hole)"],
  ["key", "material", "the key (mat) or the wheel (hub)"],
  ["cam", "material", "the cam (mat) or what runs on it (mat2)"],
  ["leadscrew", "material", "the screw (mat) or the nut (nutMat)"],
  ["wallheat", "material", "the wall (mat) or its insulation (lag)"],
  ["fall", "height", "how far it falls (from, in m) or how big it is (tall, in mm)"],
  ["fin", "height", "how far they stick out (tall) or how far they go from bottom to top (high)"],
  [`${PIPES}|jet`, "diameter|dia|pipediameter|hosediameter", "across the outside or the inside. Give bore, which is mm across the inside"],
  ["weld", "width", "how wide the bead is (leg) or how far apart the welds are (wide)"],
  ["weld", "size|weldsize|throat|throatthickness", "the leg of the bead or its throat, which is 0.7 of the leg. Give leg, which is how far the bead reaches along each part"],
  ["leadscrew", "lead", "how far the nut goes in a turn, or how far one thread is from the next. Give that second one as pitch, and how many threads run side by side as starts"],
  ["capstan", `${FORCE}|tension|ropetension`, "the pull on the rope (load) or what you hold its other end with (pull)"],
  ["noise", "distance", "how far your ear is from it (at) or how far away the dB were measured (from)"],
  ["oring", "width", "how wide the groove is (wide) or how thick the ring is (thick)"],
  ["windpower", "speed", "the wind (wind) or how fast it turns (rpm)"],
  ["hydro", "speed", "how fast the wheel turns (rpm) or how much water comes down (flow)"],
  ["pumpspeed", "speed", "how fast it turns now (rpm) or then (rpm2)"],
  ["gasturbine", "temperature", "of the air going in (temp) or of what goes into the turbine (hot)"],
  ["spring", "turns|activecoils", "all of the coils or only the ones that move. Give coils, which is how many in all"],
];
const oneOf = (names: string, s: string) => names.split("|").includes(s), squash = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/center/g, "centre"), blank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !v.trim()), few = (n: number) => Number(n.toPrecision(3)).toLocaleString("en-GB");
/** What says how hard something pulls down, once it's in N. */ export const pulled = (a: { n: number; pulls?: string }) => (a.pulls ? `${a.pulls} pulls down with ${few(a.n)} N.` : "");
/** Turns the names somebody used into the ones a sum has, and says back in `took` which it turned. A name that could be two things is asked about. One it doesn't know is sent back with the names it does take: left in, it would change nothing, and a load that counts for nothing passes anything. */
export function inputs(id: string, what: string, tells: Readonly<Record<string, string>>, given: Readonly<Record<string, unknown>>, took: string[]): Record<string, unknown> {
  const has = Object.keys(tells), own = (k: string) => k === "name" || Object.hasOwn(tells, k), out: Record<string, unknown> = {}, odd: string[] = [], turned: string[] = [], tell = (to: string) => `${to} (${to === "rpm" ? "turns a minute" : tells[to]})`, /* Only as much as fits in a headline. */ brief = (to: string) => { const [t] = (to === "rpm" ? "turns a minute" : tells[to]).split(/ ?[(:]|\. /); return t.length > 50 || /^(?:yes|true|no)\b/.test(t) ? to : `${to} (${t})`; }, ask = (says: string): never => { throw new Error(`${what}: ${says}`); }, cut = () => known(SHAPE, given.shape ?? given.section ?? given.profile ?? "") ?? "";
  for (const [k, v] of Object.entries(given)) if (own(k)) out[k] = v;
  const among = (l: readonly (readonly [to: string, names: string])[], s: string) => [...new Set(l.filter(([to, names]) => has.includes(to) && oneOf(names, s)).map(([to]) => to))];
  /** The input that a name means, if there's one. `unit` is whether what was given says what it's in. */
  const find = (k: string, v: unknown, unit: boolean): string | undefined => {
    const s = squash(k), same = has.find((h) => h === k || (h.length > 1 && squash(h) === s)), two = WHICH.find(([sums, names]) => oneOf(sums, id) && oneOf(names, s)); if (same) return same; if (two) ask(`${k} could be ${two[2]}. Say which`);
    if (/^(?:beam|column)$/.test(id) && /^thick(?:ness)?$/.test(s)) { const shape = cut(); return shape === "rod" ? ask(`a rod has no ${k}. Give ${tell("wide")}`) : /^(?:ibeam|tee|slot)$/.test(shape) ? ask(`${k} could be how tall it is (tall), or how thick its flange (wall) or its web (web) is. Say which`) : shape === "tube" || shape === "box" ? "wall" : "tall"; }
    /* A leg's height is how long it is, and a beam's is how tall its section is. One that's as tall as it's long is the first. */ if (/^(?:beam|column)$/.test(id) && oneOf("height|high", s)) { const long = amount(["length", ...CALLED.length.split("|")].map((n) => Object.entries(given).find(([x]) => squash(x) === n)?.[1]).find((x) => !blank(x)), tells.length)?.n, tall = amount(v, tells.tall)?.n; if (long === undefined || tall === undefined || tall >= long) ask(`${k} could be how long the ${id === "beam" ? "beam" : "leg"} is (length) or how tall its section is (tall). Say which`); }
    if (/^(?:beam|column|plate)$/.test(id) && oneOf(ROUND, s)) return /^(?:rod|tube|round)$/.test(id === "plate" ? String(given.shape) : cut()) ? "wide" : ask(`only a round one has a ${k}. Give ${tell("wide")}`);
    if (oneOf("pressure|gaugepressure|internalpressure|workingpressure|designpressure|maxpressure", s) && has.includes("bar")) return unit ? "bar" : ask(`${k} could be in bar, psi or MPa. Give it as ${tell("bar")}`); if (s === "power" && has.includes("watts")) return unit ? "watts" : ask(`${k} could be in W or in kW. Give it as ${tell("watts")}`);
    const mass = has.includes("kg") ? "kg" : has.includes("mass") ? "mass" : undefined, loads = ["load", "spread", "pull", "side", "radial", "axial", "push", "press"].filter((l) => /^N\b/.test(tells[l] ?? "")); if (s === "weight" && mass) return unit ? mass : ask(`${k} could be in kg or in N. Give it in kg, as ${tell(mass)}`);
    if (/^(?:weight|mass|kg|kilos)$/.test(s) && !mass && loads.length) { const kg = amount(v, "kg")?.n; if (loads.length === 1 && (unit || s !== "weight")) return loads[0]; ask(`${unit || s !== "weight" ? "" : `${k} could be in kg or in N. `}${kg === undefined ? "" : `${few(kg)} kg pulls down with ${few(kg * PULLS_DOWN)} N. `}Give it in N, as ${loads.map(tell).join(" or ")}`); }
    const here = among(HERE.filter(([sums]) => oneOf(sums, id)).flatMap(([, names]) => Object.entries(names)), s), all = here.length ? here : among(Object.entries(CALLED), s); return all.length > 1 ? ask(`${k} could be ${all.map(tell).join(" or ")}. Say which`) : all[0];
  };
  for (const [k, v] of Object.entries(given)) {
    if (own(k) || blank(v)) continue; const bare_ = typeof v === "number" || (typeof v === "string" && digits(v.trim()) !== undefined), weighs = /^(?:mass|kg|kilos)$/.test(squash(k)); let called = k, to = find(k, v, !bare_ && typeof v === "string"), value: unknown = to && bare_ && weighs && /^N\b/.test(tells[to]) ? `${v} kg` : v;
    /* A unit on the end of the name, as in length_mm, load (kg) or forceKN. */ for (const cut of to ? [] : k.matchAll(/[^A-Za-z0-9°µ%²³]+|(?<=[a-z])(?=[A-Z])/g)) { const head = k.slice(0, cut.index), tail = k.slice(cut.index + cut[0].length).replace(/[^A-Za-z0-9°µ%²³]+/g, " ").trim(), u = [tail, tail.replace(/ /g, "/")].find(unitIn); if (to || !head || !u) continue; const whole = bare_ ? `${v} ${u}` : v; to = find(head, whole, true); if (to) { called = head; value = whole; } }
    if (!to) { odd.push(k); continue; }
    if (!blank(out[to])) { const a = amount(out[to], tells[to], to)?.n, b = amount(value, tells[to], to)?.n; if (String(out[to]) !== String(value) && (a === undefined || a !== b)) ask(`${k} means the same as ${to} here, and one says ${String(v).slice(0, 40)} while the other says ${String(out[to]).slice(0, 40)}. Give only ${tell(to)}`); continue; }
    out[to] = value; if (squash(called) !== squash(to)) turned.push(`"${k}" as ${brief(to)}`);
  }
  if (odd.length) throw new Error(`${what} has no input called ${odd.slice(0, 6).join(" or ")}. It takes ${has.join(", ")}`); if (turned.length) took.push(`I took ${turned.join(", ").replace(/, (?="[^"]*" as [^"]*$)/, " and ")}.`); return out;
}
