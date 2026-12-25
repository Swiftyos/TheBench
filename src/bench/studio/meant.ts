// What each number in somebody's words is about. The words beside it say: "45 wide" is how big the thing is, "18 mm ply" is how thick the wood is, "for a gap of 25 cm" is the room it has, "my laptop weighs 2 kg" is what it carries, and "for my son, who's 6" changes nothing. Code reads what's plain. What isn't goes to the model, or is said out loud.
import { type Amount, type Dim, placed } from "./brief";

export type Dir = "wide" | "deep" | "tall" | "long" | "across" | "square" | "thick" | "apart";
/**
 * What a number says something about:
 * - `size`: the thing itself. `part`: one part of it. `stuff`: how thick what it's made of is.
 * - `room`: the space it goes in, so at most this. `over`: what it has to reach or go over, so at least this.
 * - `theirs`: how big something else is, that it holds or goes with. `holds`: the weight of that. `own`: the most it may weigh itself.
 * - `person`: how tall or heavy somebody is. `hour`: a time of day. `idle`: nothing that matters here. `open`: the words don't say.
 */
export type Role = "size" | "part" | "stuff" | "room" | "over" | "theirs" | "holds" | "own" | "person" | "hour" | "idle" | "open";
export type Said = Amount & {
  role: Role;
  /** Which way it goes, likeliest first. Empty when nobody said. */
  dirs: Dir[];
  /** The word for what it's about: "shelves", "laptop". Empty when it's the thing itself. */
  of: string;
  /** Nobody gave a unit, so `value` is only the figure they wrote. */
  bare?: true;
  /** A gap or a doorway, that it's made to fill. */ fills?: true;
  /** Only this one of a row: "17 cm" of "25 by 17 cm". */ bit?: string;
};

const NUM = String.raw`\d+(?:\.\d+)?`,
  /** A unit of length straight after a figure. */ LEN = String.raw`(?:(?:mm|millimet(?:re|er)s?|cms?|centimet(?:re|er)s?|met(?:re|er)s?|m|inch(?:es)?|in(?=\s*(?:x|×|by\b|wide|deep|long|tall|high|[,.;)]|$))|ft|feet|foot)(?![a-wyz]|x[a-z])|"|''?(?!s\b))`,
  WAY = "wide|width|breadth|w|tall|high|height|h|deep|depth|d|long|length|l|thick|thickness|across|in diameter|diameter",
  MM: [RegExp, number][] = [
    [/^m(m|illim)/, 1],
    [/^c/, 10],
    [/^m/, 1000],
    [/^(in|")|^''$/, 25.4],
    [/^(f|')/, 304.8],
  ];
/** Units a length can be read in when nobody says which. */
export const UNITS = { mm: 1, cm: 10, m: 1000, inch: 25.4 } as const;
export type Unit = keyof typeof UNITS;
export const UNIT_NAMES: Record<Unit, string> = { mm: "millimetres", cm: "centimetres", m: "metres", inch: "inches" };

const DIRS: [RegExp, Dir[]][] = [
  [/^(?:wide|width|breadth|w|wider|narrower)$/, ["wide"]],
  [/^(?:tall|high|height|h|headroom|drop|taller|higher|lower|(?:off|from|above) .*)$/, ["tall"]],
  [/^(?:deep|depth|d|front to back|deeper)$/, ["deep"]],
  [/^(?:long|length|l|longer)$/, ["long"]],
  [/^(?:thick|thickness|thicker|thinner)$/, ["thick"]],
  [/^(?:across|round|(?:in )?diameter)$/, ["across"]],
  [/^square$/, ["square"]],
  [/^(?:apart|between each|spacing)$/, ["apart"]],
];
const dirOf = (w: string | undefined): Dir[] => (w ? (DIRS.find(([re]) => re.test(w.trim()))?.[1] ?? []) : []);
const FLOOR = "(?:off|from|above) (?:the )?(?:floor|ground)",
  LAST = String.raw`(wide|width|breadth|tall|high|height|headroom|drop|${FLOOR}|deep|depth|front to back|long|length|thick|thickness|across|round|(?:in )?diameter|square|apart)\b`,
  AFTER = new RegExp(String.raw`^[\s-]*(?:in\s+|of\s+)?${LAST}`),
  /** Words that may stand between "height" and its number. */ TO = String.raw`(?:\s+|:|=|,(?= about| around)|\b(?:of|is|are|to be|should be|must be|can be|needs? to be|has to be|at|about|around|roughly|approx(?:imately)?|up to|under|at most|at least|exactly|no more than|maximum|max|only|just|between)\b)*`,
  BEFORE = new RegExp(String.raw`(?<!\d\s?(?:mm|cm|m|in|inch|inches|ft|feet|"|metres?)?\s?)\b(width|breadth|height|depth|length|thickness|diameter|headroom|wide|tall|high|deep|long|thick)\b${TO}$`);

/** "No deeper than" says which way as well. */
const THAN = String.raw`\b(wider|narrower|taller|higher|lower|deeper|longer|thicker|thinner)\s+than\s+(?:about\s+|around\s+)?`,
  /** The flat of a table, which is as big as the table is. */ TOPS = /^(?:top|tabletop|worktop|benchtop|footprint)$/;
/** What boards, tubes and cloth are made of, and the shapes they're sold in. A thickness beside one of these is theirs, and never how big the thing is. */
const STUFF = String.raw`(?:birch |oak |marine |softwood |hardwood |larch |pine |beech )?(?:ply|plywood|mdf|osb|hdf|chipboard|hardboard|melamine|veneer|wood|timber|softwood|hardwood|oak|pine|larch|beech|birch|walnut|maple|ash|cedar|spruce|teak|bamboo|cork|steel|stainless|mild steel|iron|metal|alumini?um|alloy|brass|copper|tin|acrylic|perspex|polycarbonate|plastic|pvc|pla|petg|abs|foam|felt|leather|canvas|rubber|neoprene|glass|slate|stone|card|cardboard|foamboard|greyboard|paper|cloth|fabric|webbing|concrete)`,
  STOCK = String.raw`(?:sheets?|sheeting|boards?|planks?|battens?|laths?|slats?|dowels?|dowelling|rods?|bars?|tubes?|tubing|pipes?|conduit|angle|channel|extrusions?|profiles?|timbers?|wire|cable|cord|rope|string|thread|yarn|mesh|cladding|walls?|sides?|panels?|stock|offcuts?|lumber|studs?)`,
  MAKES = new RegExp(
    String.raw`^[\s-]*(?:thick(?:ness)?[\s,-]*)?(?:of\s+)?(?:(?:exterior|marine|birch|baltic|treated|untreated|rough|sawn|planed|square|round|box|flat|hollow|solid|clear|white|black|galvani[sz]ed|stainless|mild|copper|brass|threaded|corrugated|laser[- ]?cut|thin|strong|old|pallet|scaffold|insulation|bubble|chicken|hardware|garden|welded)[\s-]+){0,3}(?:${STUFF}\b(?:[\s-]+${STOCK}\b)?|${STOCK}\b)([^.,;]*)`,
  ),
  MADE = new RegExp(String.raw`(?:^|[\s(])(?:${STUFF}|${STUFF}\s+${STOCK}|(?:ply|steel|timber|wood|metal|plywood)\s+\w+)[\s,(-]*(?:(?:in|at|about|is|are)\s+)?$`);
/** Thicker than this and it's a beam, so a number beside the name of a wood says how big the thing is. */
const THICK = 60;

/** Somewhere a thing can go, that's no part of it. */
const GAP = String.raw`(?:gaps?|spaces?|alcoves?|openings?|recess(?:es)?|nooks?|niches?|doorways?|clearance|room|ceilings?|headroom|hallways?|corridors?|landings?|reveals?|chimney breasts?|cavit(?:y|ies))`,
  IN = String.raw`(?:under(?:neath)?|beneath|below|behind|between|beside|next to|alongside|inside|into|through|within|in)`,
  /** "My son's room" and "the living room" are rooms, and not the space there is. */ ROOMS = /\b(?!there|that|it|what)(?:[a-z]+['’]s?|living|dining|sitting|spare|craft|front|utility|play|guest|laundry|sewing|music|games?|bath|bed) room\b/g,
  /** "The washer and the wall". */ PAIR = /^\W*between (?:the|my|our|a|an|two)\b[^.,;]{0,40}\band\b/,
  FITS = /\b(?:fits?|fitting|slides?|goes|go|tucks?|sits?|slots?|stands?|squeez\w+|rolls?|stores?|stored|passes|pass|gets?|get)\b[^.;]{0,24}$/,
  /** The way a space limits it, when no word says which. */ UNDER = /\b(?:under(?:neath)?|beneath|below|ceiling|headroom)\b/,
  BEHIND = /\bbehind\b|\bin front of\b/;
const REACH = /\b(?:reach(?:es|ing)?|clear(?:s|ing)?|(?:goes|go|fits?|slides?|step|climb|get|steps|passes|going|stands?) over|over (?:a|an|the|my|our|his|her)|taller than|higher than|longer than|wider than|span(?:s|ning)?|bridges?|cross(?:es|ing)?)\b/,
  FOLDS = /\b(?:folds?|folded|folding|collaps\w+|packs?|packed|flat[- ]?pack\w*|rolls? up|when (?:shut|closed|stored))\b/,
  /** What the thing does to something else: "lifts the back edge 120 mm". */ RAISES = /\b(?:lifts?|raises?|raising|lifting|props?|hold(?:s|ing)?)\b[^.,;]*\b(?:up|edge|back|front|monitor|screen|laptop|bed|pot|it)\b\D*$/,
  WALL = /\b(?:up|on|along|across) (?:a|an|the|my|our) (?:\w+ )?(?:walls?|house|roof|tree|fence|drainpipe|trellis)\b/;

const LIVING = String.raw`(?:sons?|daughters?|kids?|child(?:ren)?|boys?|girls?|bab(?:y|ies)|toddlers?|teens?|teenagers?|twins|nephews?|nieces?|grand(?:sons?|daughters?|kids?|child(?:ren)?|ad|ma|pa|father|mother)|m[ua]ms?|dads?|mother|father|parents?|wife|husband|partner|brothers?|sisters?|friends?|mates?|pals|family|people|persons?|adults?|guests?|students?|pupils?|neighbours?|colleagues?|cats?|dogs?|puppy|puppies|kittens?|lads?|lass(?:es)?|men|man|wom[ae]n|nan|gran|granny|uncles?|aunts?|cousins?|users?|riders?|drivers?|bloke|guy)`,
  WHO = new RegExp(String.raw`\b(?:i|i'?m|im|me|he|hes|he's|she|shes|she's|we|we're|${LIVING})$`),
  PERSON = new RegExp(String.raw`^(?:i|i'?m|im|me|he|hes|he's|she|shes|she's|${LIVING})$`),
  MINE = /\b(?:my|our|his|her|their|your)\b/;
/** Words that sit between a subject and its number and say nothing themselves. */
const FILL =
    /^(?:about|around|roughly|approx|approximately|circa|ca|only|just|nearly|almost|over|under|up|to|at|of|by|and|or|x|maybe|say|some|exactly|max|maximum|min|minimum|least|most|more|less|than|no|not|each|every|all|both|ideally|perhaps|probably|will|be|being|should|must|can|could|has|have|needs?|need|want|wants|would|like|is|are|was|were|'?s|it'?s|measures?|measuring|weighs?|weighing|stands?|comes?|in|it|itself|its|total|overall|altogether|size|sized?|so|also|then|still|with|for|a|an|the|this|that|which|one|ones|please|thats|that's|quite|very|really|big|high|tall|wide|deep|long|thick|between|from|bigger|smaller|larger|wider|narrower|taller|higher|longer|deeper|shorter|heavier|lighter|greater|rated|rating|capacity|outside|inside|diameter|radius|anything|something|usually|normally|normal|standard|normals|next|opposite|height|width|breadth|depth|length|thickness)$/,
  STOP =
    /^(?:with|for|of|in|on|under|underneath|beneath|below|behind|between|beside|to|into|through|inside|over|across|from|by|at|using|plus|and|or|but|that|which|who|whose|so|has|have|had|having|got|get|is|are|was|were|be|fits?|fit|fitting|holds?|hold|holding|takes?|take|carr(?:y|ies|ying)|supports?|stores?|store|keeps?|keep|needs?|need|wants?|want|like|made|make|makes|making|clear|clears|reach|reaches|lifts?|lift|raises?|goes|go|going|slides?|sits?|stands?|weighs?|weigh|weighing|measures?|the|a|an|my|our|his|her|their|your|its|this|these|those|each|every|some|any|one|two|three|if|when|where|because|as|than|not|no|also|then|about|around|up|down|off|out|would|should|must|can|could|will|i|we|it|he|she|they|you|there|here|please|same|\d+)$/;

/** One as in "shelf" for "shelves", so the two match. */
export const single = (w: string): string =>
  w
    .toLowerCase()
    .replace(/^([a-z])ies$/, "$1ie")
    .replace(/ies$/, "y")
    .replace(/(l|r|a|o)ves$/, "$1f")
    .replace(/(x|ch|sh|ss)es$/, "$1")
    .replace(/([^s])s$/, "$1");
const words = (t: string) =>
  t
    .split(/[^a-z'0-9-]+/)
    .map((w) => w.replace(/^[-']+|-+$/g, ""))
    .filter(Boolean);
/** The same, with a mark on a "stand" that's a thing. "A laptop stand" is one, and "it can stand" isn't. */
const things = (t: string) => words(t).map((w, i, l) => (w === "stand" && !/^(?:to|can|can't|should|must|will|would|could|i|they|we|you|not|which|that|it)$|[^s]s$/.test(l[i - 1] ?? "") ? "stand_" : w));
/** The last noun in these words, and what leads up to it: "to fit in a" and "rucksack". */
function noun(c: string): { head: string; lead: string } {
  const w = things(c);
  let i = w.length;
  while (i > 0 && FILL.test(w[i - 1])) i--;
  if (!i) return { head: "", lead: w.join(" ") };
  const end = i;
  if (STOP.test(w[end - 1])) return { head: PERSON.test(w[end - 1]) ? w[end - 1] : "", lead: w.slice(0, end).join(" ") };
  while (i > 0 && !STOP.test(w[i - 1])) i--;
  return { head: PERSON.test(w[end - 1]) ? w[end - 1] : single(w[end - 1].replace("_", "")), lead: w.slice(0, i).join(" ").replace(/_/g, "") };
}
/** The first noun after a number: "oak shelf" in "a 900 mm oak shelf". */
function next(c: string): string {
  const w = things(c.split(/[,.;:!?()]/)[0]),
    out: string[] = [];
  for (const x of w) {
    if (STOP.test(x) || /^(?:without|while|before|after|until|like|when)$/.test(x) || out.length > 3) break;
    if (/\d/.test(x)) {
      if (out.length) break;
    } else if (!/^(?:wide|deep|tall|high|long|thick|across)$/.test(x)) out.push(x);
  }
  return single((out.at(-1) ?? "").replace("_", ""));
}

type Raw = { a: Amount; from: number; to: number; dirs: Dir[]; bare?: true; hour?: true; row?: true; bit?: string; idle?: true; stuff?: true };
/** Not how much of anything: a birthday, a model's name, "part 4", "3 easy steps". */
const NAMED = /\b(?:part|issue|chapter|volume|vol|episode|season|version|mark|mk|level|grade|class|room|flat|floor|number|no\.?|page|week|step|lesson|series|route|model|gen|generation|phase|stage|type|plan|figure|fig|raspberry pi|pi|usb|bluetooth|age|aged|ages|turning|turns|since|circa|c\.)\s*#?$|#$/,
  LESSONS = /^[\s-]*(?:(?:easy|simple|quick|clever|great|cheap|best|cool|fun|more|other|different|free|new|diy|genius|creative)\s+){0,2}(?:steps?|ways?|ideas?|tips?|tricks?|reasons?|projects?|lessons?|methods?|hacks?|things|times (?:better|bigger|faster|stronger|hotter|cheaper|easier))\b/,
  OLD = /^[\s-]*(?:yr|year|month|week)s?[\s-]*olds?\b|^[\s-]*(?:and|to|or|&|-)\s*\d+[\s-]*(?:yr|year|month)s?[\s-]*olds?\b|^\s*y\/?o\b/,
  AGED = /\b(?:i'?m|i am|he'?s|he is|she'?s|she is|who'?s|who is|whos|they'?re|is|are|just|nearly|almost|about to be|will be|turns?|turning|turned|aged?|he|she)\s+(?:only |just |now |nearly |almost |about |over |nearly |aged? )?$/,
  AGO = /^\s*(?:ago\b|old\b|of (?:marriage|age|experience|service|work)\b|anniversary\b|birthday\b|since\b|later\b|now\b|warranty\b)/,
  BEEN = /\b(?:been|past|last|since|married|worked|working|lived|living|celebrat\w+|for the last|turning|ago)\b[^.,;]{0,24}$/,
  /** Numbers that go with electric things, heat, turning and light. The Bench has no setting for most, but they matter. */ OTHER = /^\s?(?:°\s?[cf]|degrees? (?:c|f|celsius|centigrade|fahrenheit)|c|f|v|volts?|a|amps?|ma|mah|ah|hz|khz|rpm|psi|bar|lumens?|ohms?|nm|n·m|db)\b(?!['’])/,
  OTHER_BIG = /^\s?(?:c|f|a|v)\b/;

/** Every number in the words, with where it is. Rows such as "700 wide x 450 deep" and bare ones such as "45 wide" are found here, and the rest by the reader of amounts. */
function found(ask: string): { t: string; at: number[]; list: Raw[] } {
  const { t, at, list: had } = placed(ask),
    out: Raw[] = [],
    free = (a: number, b: number) => out.every((x) => b <= x.from || a >= x.to),
    quote = (a: number, b: number) =>
      ask
        .slice(at[a], at[b])
        .trim()
        .replace(/[,;.]$/, ""),
    make = (from: number, to: number, value: number, o: Partial<Amount> = {}): Amount => ({ raw: quote(from, to), dim: "length", value, op: null, near: `${t.slice(Math.max(0, from - 34), from)} ${t.slice(to, to + 30).trim()}`, noun: words(t.slice(to, to + 30))[0] ?? "", ...o }),
    /** A number and what there are that many of, without the words that go on from there: "2 kids", not "2 kids that". */ counting = (from: number, to: number): string => {
      const rest = t.slice(to).match(/^[\s-]*((?:[a-z][a-z'-]*\s?){1,4})/)?.[1] ?? "",
        l = rest.split(/\s+/).filter(Boolean);
      let n = 0;
      while (n < Math.min(3, l.length) && !STOP.test(l[n]) && !/^(?:without|while|before|after|until|per|wide|deep|tall|high|long|opposite|together|total|altogether|available|each|max|please)$/.test(l[n])) n++;
      if (n)
        return quote(
          from,
          to +
            (t
              .slice(to)
              .match(new RegExp(String.raw`^[\s-]*(?:[a-z][a-z'-]*\s*){${n}}`))?.[0]
              .trimEnd().length ?? 0),
        );
      /* "120 at the front", or "folds in three". */ const at_ = t.slice(to).match(/^\s+at the \w+/)?.[0];
      return at_ ? quote(from, to + at_.length) : quote(t.slice(0, from).match(/(?:\w+\s+){0,2}$/)?.index ?? from, to);
    },
    mm = (u: string | undefined) => (u ? MM.find(([re]) => re.test(u))?.[1] : undefined);
  // Times of day first, so nobody eats eight meals because it's 8 in the morning.
  for (const m of t.matchAll(/(?<![\d.])(\d{1,2})(?:[:.](\d\d))?\s?(?:[ap]\.?m\b\.?|o'?clock\b)|(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])|\bat (\d{1,2})(?= (?:in the (?:morning|evening|afternoon)|at night|every (?:morning|evening|night|day)|each (?:morning|evening|night|day))\b)/g))
    if (free(m.index, m.index + m[0].length)) out.push({ a: { ...make(m.index, m.index + m[0].length, Number(m[1] ?? m[3] ?? m[5])), dim: "time" }, from: m.index, to: m.index + m[0].length, dirs: [], hour: true });
  for (let i = out.length - 1; i > 0; i--) {
    const [p, q] = [out[i - 1], out[i]],
      between = t.slice(p.to, q.from);
    /* "8am and 6pm" is one thing to say, and it's twice. "7am to 9pm" isn't. */ if (/^[\s,&]*(?:(?:and|then|to|until|till|or|-)\s+(?:again\s+)?(?:at\s+)?)?$/.test(between))
      out.splice(i - 1, 2, { ...p, a: { ...p.a, raw: quote(p.from, q.to), top: p.a.top === 0 || /\b(?:to|until|till|or)\b|-/.test(between) ? 0 : (p.a.top ?? 1) + (q.a.top ?? 1) }, to: q.to });
  }
  // Two or three sizes in a row.
  const one = String.raw`(${NUM})(?:\s?(${LEN}))?(?:\s?-?\s?(${WAY})\b)?`,
    row = new RegExp(String.raw`(?<![\d./a-z])${one}\s*(?:x|×|\*|by)\s*${one}(?:\s*(?:x|×|\*|by)\s*${one})?(?![\d/])`, "g");
  for (const m of t.matchAll(row)) {
    const from = m.index,
      to = from + m[0].length,
      parts = [m.slice(1, 4), m.slice(4, 7), m.slice(7, 10)].filter((p) => p[0]),
      units = parts.map((p) => mm(p[1])),
      unit = units.findLast((u) => u !== undefined),
      tail = t.slice(to);
    if (!free(from, to) || /^(?!s\b)[a-z]/.test(tail)) continue;
    const big = parts.map((p) => Number(p[0])),
      plain = unit === undefined && !parts.some((p) => p[2]),
      /* "2 x 4" is a size of timber, and a "4x4" is a car. */ sawn =
        parts.length === 2 && plain && /^[124]$/.test(parts[0][0]) && /^(?:[23468]|10|12)$/.test(parts[1][0]) && (/[x×]/.test(m[0]) || /^(?:two|four) by (?:three|four|six|eight)/i.test(quote(from, to)) || /^\s*(?:timbers?|lumber|studs?|posts?)\b/.test(tail));
    /* "3 by 3 keys" is how many there are. */ if (!sawn && plain && big.every((x) => x <= 12 && Number.isInteger(x)) && !/^s\b/.test(tail)) {
      const n = next(tail);
      out.push({
        a: {
          ...make(
            from,
            n ? to + tail.search(/[a-z]/) + (tail.match(/[a-z]+/)?.[0].length ?? 0) : to,
            big.reduce((x, y) => x * y, 1),
          ),
          dim: "count",
          noun: n,
        },
        from,
        to,
        dirs: [],
      });
      continue;
    }
    if (sawn || (plain && parts.length === 2 && /^s\b/.test(tail))) {
      out.push({ a: make(from, to + (/^s\b/.test(tail) ? 1 : 0), /* Planed, a "2 x 4" is about 38 mm thick. */ big[0] * 19), from, to, dirs: [], stuff: true });
      continue;
    }
    const said = parts.map((p) => dirOf(p[2])),
      /* One word at the end of a row belongs to its last number. After "square" it's the first two. */ taken = new Set(said.flat()),
      flat = /^\s*(?:table ?)?(?:tops?|footprint|base|floor|bed|deck|print area)\b/.test(tail),
      order: Dir[][] =
        parts.length === 3
          ? [["wide", "long"], ["deep", "wide"], ["tall"]]
          : flat || taken.has("tall")
            ? [
                ["wide", "long"],
                ["deep", "wide"],
              ]
            : [
                ["wide", "long"],
                ["deep", "wide", "tall"],
              ],
      dirs = parts.map((_, i) => {
        if (said[i].length) return said[i];
        const l = order[i].filter((d) => !taken.has(d));
        return l.length ? l : (["wide", "deep", "tall"] as Dir[]).filter((d) => !taken.has(d));
      });
    const bits = quote(from, to).split(/\s*(?:x|×|\*|\bby\b)\s*/i);
    parts.forEach((_, i) => {
      /* "1.2 m x 600" isn't 600 metres. */ const u = units[i] ?? (unit && unit >= 100 && big[i] > 20 ? (big[i] >= 200 ? 1 : 10) : unit);
      out.push({ a: { ...make(from, to, big[i] * (u ?? 1)), op: opAt(t.slice(0, from), tail) }, from, to, dirs: dirs[i], row: true, ...(bits.length === parts.length ? { bit: bits[i] } : {}), ...(u === undefined ? { bare: true as const } : {}) });
    });
  }
  // "W45 D35 H55" and "45w 35d 55h": only when there are two of them or more, or it's watts.
  const way = (m: RegExpMatchArray) => (/^\d/.test(m[1]) ? m[3] : m[1]),
    ways = (l: RegExpMatchArray[]) => new Set(l.map((m) => way(m)[0])).size,
    /* "H 180 W 80 D 30" reads as "180 W" and "80 D" too, so the way that finds more of them goes first. */ lettered = [new RegExp(String.raw`(?<![\d.a-z])(${NUM})\s?(${LEN})?\s?(w|d|h|l)\b`, "g"), new RegExp(String.raw`\b(w|d|h|l|width|depth|height|length)\s?[:=]?\s?(${NUM})\s?(${LEN})?(?![\da-z])`, "g")]
      .map((re) => [...t.matchAll(re)])
      .sort((x, y) => ways(y) - ways(x));
  for (const all of lettered) {
    const hits = all.filter((m) => free(m.index, m.index + m[0].length));
    if (ways(hits) < 2) continue;
    for (const m of hits) {
      const figure = /^\d/.test(m[1]) ? m[1] : m[2],
        u = mm(/^\d/.test(m[1]) ? m[2] : m[3]);
      out.push({ a: make(m.index, m.index + m[0].length, Number(figure) * (u ?? 1)), from: m.index, to: m.index + m[0].length, dirs: dirOf(way(m)), ...(u === undefined ? { bare: true as const } : {}) });
    }
  }
  // Sizes with a word for which way and no unit: "45 wide", "900 off the floor", "height 75".
  for (const m of t.matchAll(new RegExp(String.raw`(?<![\d./a-z£$€-])(${NUM})(?:\s?(?:-|–|to)\s?(${NUM}))?\s+(?:in\s+)?${LAST}`, "g"))) {
    const to = m.index + m[0].length;
    if (free(m.index, to) && !/^ (?:years?|days?|time)/.test(t.slice(to))) out.push({ a: { ...make(m.index, to, Number(m[1]), { op: opAt(t.slice(0, m.index)) }), ...(m[2] ? { top: Number(m[2]) } : {}) }, from: m.index, to, dirs: dirOf(m[3]), bare: true });
  }
  for (const m of t.matchAll(new RegExp(String.raw`\b(width|height|depth|length|diameter|thickness|gap|space|opening|headroom)${TO}(${NUM})(?![\d.]|\s?(?:-|–|to|x|×|by)\s?\d|\s?[a-z%°"'£$€])`, "g"))) {
    const from = m.index + m[0].length - m[2].length;
    if (free(from, from + m[2].length)) out.push({ a: make(from, from + m[2].length, Number(m[2])), from, to: from + m[2].length, dirs: dirOf(m[1]), bare: true });
  }
  // "No deeper than 25". "Lasts longer than 30" is about time, so nobody can tell of what.
  for (const m of t.matchAll(new RegExp(String.raw`${THAN}(${NUM})(?![\d.]|\s?(?:-|–|to|x|×|by)\s?\d|\s?(?!(?:and|or|but|so|please|because|with|for|if|when|overall|max)\b)[a-z%°"'£$€])`, "g"))) {
    const to = m.index + m[0].length,
      from = to - m[2].length,
      lasts = m[1] === "longer" && /\b(?:runs?|lasts?|stays?|goes|plays?|works?|takes?|flies|fly|battery|charge)\b[^.,;]{0,24}$/.test(t.slice(0, m.index));
    if (!free(from, to)) continue;
    const a = make(from, to, Number(m[2]), { op: opAt(t.slice(0, from)) ?? (/^(?:lower|narrower|thinner)$/.test(m[1]) ? "<=" : ">=") });
    out.push(lasts ? { a: { ...a, raw: quote(m.index, to), dim: "count", noun: "" }, from, to, dirs: [] } : { a, from, to, dirs: dirOf(m[1]), bare: true });
  }
  // A list that gives the unit or the way once: "45 by 35, 55 tall" is done already. The rest comes from the reader of amounts.
  for (const { a, from, to } of had) {
    if (!free(from, to)) continue;
    if (a.dim === "count") {
      const end = from + (t.slice(from).match(/^\d+(?:\.\d+)?/)?.[0].length ?? 0),
        rest = t.slice(end),
        unit = rest.match(OTHER)?.[0];
      if (unit && !(OTHER_BIG.test(rest) && /^\s/.test(rest))) out.push({ a: { ...a, raw: quote(from, end + unit.length), noun: unit.trim() }, from, to: end + unit.length, dirs: [] });
      /* "Two M10 rods": the bolt is what matters. */ else if (/^\s?[a-z]?\d/.test(rest)) out.push({ a, from, to: end, dirs: [], idle: true });
      else out.push({ a: { ...a, raw: counting(from, end) }, from, to: end, dirs: [] });
      continue;
    }
    const after = t.slice(to),
      way = a.dim === "length" ? after.match(AFTER)?.[1] : undefined,
      back = a.dim === "length" && !way ? (t.slice(0, from).match(BEFORE) ?? t.slice(0, from).match(new RegExp(`${THAN}$`)))?.[1] : undefined;
    out.push({ a: a.op && !NEVER.test(t.slice(0, from)) ? a : { ...a, op: opAt(t.slice(0, from), after) }, from, to, dirs: dirOf(way ?? back) });
  }
  /* Sheets of paper and sizes of bolt go by a letter and a number. */ for (const m of t.matchAll(/\b(?:a[0-6]|m(?:[2-9]|1\d|2\d|30))\b(?!\s?(?:road|motorway))/g))
    if (free(m.index, m.index + m[0].length)) out.push({ a: { ...make(m.index, m.index + m[0].length, Number(m[0].slice(1))), dim: "count", noun: m[0][0] === "a" ? "paper" : "bolt" }, from: m.index, to: m.index + m[0].length, dirs: [] });
  // How many it's for: "6-8 people", "seats 8".
  for (const m of t.matchAll(new RegExp(String.raw`(?<![\d.-])(\d+)\s?(?:-|–|to|or)\s?(\d+)\s+${LIVING}\b|\b(?:seats?|seating|sleeps?|serves?|feeds?)\s+(?:about |up to |around )?(\d+)(?![\d.]|\s?(?:-|–|to|x|×)\s?\d|\s?[a-z%°"'])`, "g"))) {
    const last = m[3] ?? m[2],
      from = m[3] ? m.index : m.index + m[0].indexOf(m[1]),
      to = m.index + m[0].length;
    if (free(from, to)) out.push({ a: { ...make(from, to, Number(last)), dim: "count", noun: "people" }, from, to, dirs: [] });
  }
  // Whatever is left: birthdays, names, and numbers with a unit the Bench has no word for.
  for (const m of t.matchAll(/(?<![\d.])\d+(?:\.\d+)?/g)) {
    const from = m.index,
      to = from + m[0].length,
      rest = t.slice(to),
      unit = rest.match(OTHER)?.[0];
    if (!free(from, to)) continue;
    const live = !unit && rest.match(new RegExp(String.raw`^\s+(?:(?:little|young|small|big|grown)\s+)?${LIVING}\b|^ of (?:them|these|those)\b`))?.[0];
    if (live && !/[a-z-]$/.test(t.slice(0, from))) {
      out.push({ a: { ...make(from, to + live.length, Number(m[0])), dim: "count", noun: words(live).at(-1) ?? "" }, from, to, dirs: [] });
      continue;
    }
    const real = unit && !/[a-z-]$/.test(t.slice(0, from)) && !(OTHER_BIG.test(rest) && /^\s/.test(rest)) ? to + unit.length : 0;
    if (real) out.push({ a: { ...make(from, real, Number(m[0])), dim: "count", noun: unit!.trim() }, from, to: real, dirs: [] });
    else
      out.push({
        a: { ...make(from, to, Number(m[0])), dim: "count", noun: "" },
        from,
        to,
        dirs: [],
        ...((/\bsize\s*$/.test(t.slice(0, from)) && !/^['’]?(?:st|nd|rd|th)\b/.test(rest)) || /^ish\b/.test(rest) || (/\b(?:about|around|roughly|max(?:imum)?|min(?:imum)?|at (?:most|least)|no more than|make it|want it|wants it)\s*$/.test(t.slice(0, from)) && /^\s*(?:$|[,.;)]|max|min|or|and|please)/.test(rest))
          ? {}
          : { idle: true as const }),
      });
  }
  return { t, at, list: out.sort((x, y) => x.from - y.from) };
}
/** "It can't stick out more than". */
const NEVER = /\b(?:can't|cannot|cant|mustn't|must not|not|never|no|shouldn't|won't|don't)\b[^.;,]{0,30}\b(?:more|over|longer|wider|deeper|taller|higher|bigger|heavier|thicker) than\W*$/;
/** "At most" and "at least", from the words just before or after a number. */
function opAt(before: string, after = ""): Amount["op"] {
  if (NEVER.test(before)) return "<=";
  if (
    /\b(?:under|below|less than|at most|no more than|no bigger than|no wider than|no taller than|no higher than|no deeper than|no longer than|max(?:imum)?(?: of)?|up to|within|not over|narrower than|shorter than|smaller than|lighter than|only)\W*(?:about )?$/.test(before) ||
    /^\W*(?:(?:wide|deep|tall|high|long|across) )?(?:max(?:imum)?|at most|or less|tops|or under)\b/.test(after)
  )
    return "<=";
  if (/\b(?:over|above|more than|at least|min(?:imum)?(?: of)?|longer than|wider than|taller than)\W*$/.test(before) || /^\W*(?:(?:wide|deep|tall|high|long|across) )?(?:min(?:imum)?|at least|or more|plus)\b/.test(after)) return ">=";
  return /\b(?:about|around|roughly|approx(?:imately)?|circa)\W*$/.test(before) ? "~" : null;
}

const HARD = /[.;!?\n](?=\s|$)/g,
  SOFT = /[,:(]|\s-\s|–|\b(?:but|because|although|though|while|whereas)\b/g,
  lastOf = (t: string, re: RegExp) => [...t.matchAll(re)].at(-1);

/** Things other things go inside, or under. */
const HOUSES = /^(?:drawer|cupboard|wardrobe|cabinet|boot|trunk|van|car|rucksack|backpack|shed|shelf|suitcase|locker|fridge|freezer|pocket|window|door|doorway|box|bag|case|crate|bed|desk|table|sofa|worktop|counter|sink|stair|roof|garage|hall)$/,
  /** Words that say what a thing is like, and not what it is: "lockable", "painted", "white". */ LIKE =
    /^(?!opening|building|ceiling|landing|railing|string|spring|wing|king|ring|swing|bed|shed|seed|breed|table|cable|fabric|music|dish|fish|garlic)(?=[a-z]{5})[a-z-]*(?:able|ible|ed|ing|ic|ish|ful|less|proof|style|esque)$|^(?:white|black|red|blue|green|grey|gray|brown|natural|simple|plain|modern|rustic|narrow|small|little|slim|low|short|heavy|light|sturdy|strong|open|shut|round|square|flat|solid|metal|new|old|nice|cheap|wooden|matching|identical|separate|extra|spare|big|large|tall|long|wide|deep)$/,
  THROWS = /\b(?:throws?|shoots?|launch(?:es)?|fires?|flings?|hurls?|drives?|fl(?:y|ies)|travels?|swims?|sails?|rolls?|goes?|going|squirts?|sprays?)\b[^.,;]{0,34}$/,
  /** Of a kind with nobody's name on it: "with", "a", "each". */ HAS = /\b(?:with|has|have|having|and|plus|using|made|make|want|needs?|from)\s*(?:an?|the|some|two|three|four|\d+|each)?\s*$/,
  /** What it's for, or what goes in it. */ FOR =
    /\b(?:for|holds?|holding|fits?|fit|takes?|take|carr(?:y|ies)|stores?|store|keeps?|lifts?|raises?|supports?|protects?|covers?|hides?|on|onto|around|round|in|into|inside|to|of|under|over|at|my|our|his|her|their|your)\s*(?:an?|the|some|two|three|four|\d+|these|those|each|standard|normal)?\s*$/;

/**
 * Every number they gave, and what it's about. `own` are names for the thing itself: "bedside table" and "desk" for one that's made as a small desk.
 */
export function said(ask: string, own: Iterable<string> = [], /** It's a change to a design, so its first noun is a part, and not the thing. */ change = false): Said[] {
  const { t, list } = found(ask),
    /* A "jar lid opener" is an opener, and neither a jar nor a lid. */ mine = new Set([...own].map((x) => single(words(x.toLowerCase().split(/[,.:(]| (?:for|with|of|on|in|to|that|which|from|made) /)[0]).at(-1) ?? "")).filter(Boolean)),
    self = (n: string) => !n || mine.has(n) || /^(?:it|thing|whole|size|overall|design|version|footprint|total|maximum|project|them|this|that|dimension|measurement|body|outside)$/.test(n),
    out: Said[] = [];
  /* The first thing they name is what they want, unless it says otherwise. It's before their first number, or after it: "a 90 cm shelf". */ const head_ = `${t.slice(0, list[0]?.from ?? t.length)} `,
    front = (noun(head_.split(/[,.;:!?(\n]/)[0]).head ? head_ : `${blank(t, list, 0, t.length)} `).replace(/\b(?:pair|set|couple|row|bunch|piece|bit) of\b/, " ").split(/[,.;:!?(\n]|\b(?:for|with|that|which|to|from|made|so|on|in|of|by|who|holding|using|same|as|like|where|when)\b/)[0],
    /* "My desk is 72 cm high" starts with what they have. */ first = /^\s*(?:my|our|his|her|their|there|i|we|he|she|they)\b/.test(front) ? "" : noun(front).head;
  if (!change && first && !/\d/.test(first)) mine.add(single(first));
  /* "Good morning. I should like a small folding table to go across my armchair." */ if (!change)
    for (const m of t.matchAll(
      /\b(?:like|want|wants|need|needs|make|build|design|after|making|building|wanted|love)\s+(?:to (?:make|build|have)\s+)?(?:me\s+|us\s+)?(?:an?|some|one)\s+((?:(?!(?:for|with|that|which|to|from|made|so|on|in|of|by|and|or|who|holding|using|but|because|when|where|is|has)\b)[a-z'-]+\s*){1,5})/g,
    ))
      mine.add(noun(m[1]).head);
  for (const m of t.matchAll(/\b(?:turn|make|convert)\w*\b[^.,;]{0,24}\binto (?:an? )?((?:[a-z-]+ ){0,2}[a-z-]+)/g)) mine.add(next(m[1]));
  list.forEach((r, i) => {
    const { a, from, to } = r,
      was = list[i - 1],
      prev = out[i - 1],
      start = (lastOf(t.slice(0, from), HARD)?.index ?? -1) + 1,
      tidy = (x: string) => x.replace(/\bon the (?:in|out)side\b|\b(?:in|out)side (?:diameter|width|height|depth|length)\b/g, " "),
      hard = tidy(blank(t, list, start, from)),
      cut = lastOf(hard, SOFT),
      soft = cut ? hard.slice(cut.index + cut[0].length) : hard,
      earlier = cut ? hard.slice(0, cut.index) : "",
      rest = t.slice(to),
      after = r.dirs.length && a.dim === "length" && !r.bare && !r.row ? rest.replace(AFTER, "") : rest,
      follow = next(after),
      base: Said = { ...a, role: "open", dirs: r.dirs, of: "", ...(r.bare ? { bare: true as const } : {}), ...(r.bit ? { bit: r.bit } : {}) },
      as = (role: Role, of = "", o: Partial<Said> = {}) => out.push({ ...base, role, of, ...o }),
      /** Nothing but small words since the number before: it's about the same thing. */ joined =
        was && !r.hour && /^(?:[\s,&+/-]|\b(?:and|by|x|or|to|about|then|is|are|wide|deep|tall|high|long|across|thick|width|height|depth|length|weighs?|each)\b|\b(?:off the (?:floor|ground)|on the (?:in|out)side|(?:in|out)side(?: diameter)?|in diameter)\b)*$/.test(t.slice(was.to, from)),
      before = t.slice(Math.max(start, from - 60), from),
      word = t.slice(0, from);
    if (r.hour) return as("hour", "", { value: a.top ?? 1, top: undefined });
    if (r.idle) return as("idle");
    if (r.stuff) return as("stuff", "timber");
    /* "$25 to $35" is one price. */ if (a.dim === "money" && (out.some((x) => x.dim === "money" && x.raw === a.raw) || (was?.a.dim === "money" && /^\s*(?:-|–|—|to|or)\s*$/.test(t.slice(was.to, from))))) return as("idle");
    // ---- numbers that change nothing ----
    /* "A few pounds" is only cheap, and "a £5 bulb" is what the bulb costs. */ if (
      a.dim === "money" &&
      (/\b(?:few|several|couple)\b/i.test(a.raw) || (/^\s+[a-z]/.test(rest) && follow && !self(follow) && (FOR.test(before) || HAS.test(before)) && !/^(?:budget|max|maximum|limit|total|top|worth|ish|all|altogether|spend)$/.test(follow)))
    )
      return as("idle");
    if (/\d[SG]$/.test(a.raw) && a.value < 1) return as("idle");
    if ((a.dim === "time" || a.dim === "count") && (OLD.test(t.slice(from).replace(/^\d+(?:\.\d+)?(?:\s?(?:-|–|to|and|or|&)\s?\d+)?/, "")) || /\b(?:aged?|ages)\W*$/.test(word))) return as("idle");
    if (a.dim === "time") {
      const years = a.value >= 525600 && !/\b(?:lasts?|lasting|guarantee\w*|runs?|battery|store|keep|years? of use)\b/.test(hard + rest.slice(0, 20));
      /* How long it takes to make is no part of what it does. */ const making = /\b(?:takes?|took|taking|spen[dt]\w*|(?:built|made|finished|done|ready) in)\b[^.,;]{0,24}$/.test(before) && !/\b(?:charges?|heats?|cools?|boils?|dry|dries|cooks?|empties|fills?|brews?|lasts?)\b/.test(before + rest.slice(0, 30));
      /* "Every 10 minutes" says how often, and not for how long. */ if (/\b(?:every|once an?|once every)\s+(?:about |other )?$/.test(before)) return as("open", "every");
      if (making || years || AGO.test(rest) || BEEN.test(before) || (/\bin\s+(?:just |only |about |under |less than )?$/.test(word) && !/\b(?:charges?|heats?|cools?|boils?|dries|cooks?|empties|fills?)\b/.test(before)) || /^[\s-]*(?:craft|project|recipe|build|job|make|makeover|diy|fix)\b/.test(rest)) return as("idle");
    }
    if (a.dim === "count") {
      const count = next(rest),
        n = words(a.noun);
      /* "Sorts 2p and 5p coins". */ if (/^\s?[pc]\b[^.;]{0,20}\bcoins?\b/.test(rest) || (/^[pc]$/.test(a.noun) && /^\W*(?:[a-z]+\W+)?coins?\b/.test(rest))) return as("open", "coin");
      if (/^ of (?:them|these|those)\b/.test(rest)) return as("open", noun(earlier || soft).head);
      if (NAMED.test(word) || (LESSONS.test(rest) && !(/^\s*steps?\b/.test(rest) && !/\bin\s+$/.test(word))) || /^(?:1[5-9]|20)\d\d$/.test(String(a.value)) || (AGED.test(word) && !count)) return as("idle");
      /* A name with a number in it, such as a "555 timer" or a "BB-8 robot". */ if (
        /[a-z][-‑–]$/.test(word) ||
        /^(?!ish\b)[a-z]{1,3}\b/.test(rest.replace(OTHER, " ")) ||
        (a.value >= 100 &&
          /^\s/.test(rest) &&
          !!count &&
          !words(rest)
            .slice(0, 4)
            .some((w) => /[^s]s$|^people$/.test(w)))
      )
        return as("idle");
      /* "Alias 2.0" is its second version, and "the two sides" are only two. */ if (/^\d+\.0\b/.test(a.raw) || (/^(?:side|end|half|edge|face)$/.test(count) && /\b(?:the|both|these|those) $/.test(word)) || /\bbetween (?:the |my |our )?$/.test(word)) return as("idle");
      /* "3-in-1", and "the other 100 clocks you have". */ if (/^-in-\d/.test(rest) || /\bother $/.test(word)) return as("idle");
      if (/^(?:tip|way|idea|project|use|guide|lesson|reason|trick|method|hack|example|thing|time)$/.test(count)) return as("idle");
      /* What every wall socket gives. */ if (/^(?:v|volts?)$/.test(a.noun) && a.value >= 100 && a.value <= 240) return as("idle");
      if (/^(?:a|amps?)$/.test(a.noun) && /^\s*(?:plug|socket|fuse)\b/.test(rest)) return as("idle");
      if (/^(?:paper|bolt)$/.test(a.noun) && !count) return as("open", a.noun);
      const who = n.map(single).find((x) => new RegExp(`^${LIVING}$`).test(x)) ?? (new RegExp(`^${LIVING}$`).test(count) ? count : "");
      if (who || /^(?:people|person)$/.test(n[0] ?? "")) {
        /* "My 2 boys" says whose it is. "For 6 people" says how big it has to be. */ if (
          MINE.test(words(word).slice(-3).join(" ")) ||
          /\b(?:we|i|i've|ive|we've|weve|they|she|he)\s+(?:have|has|got|are|both)?\s*(?:got\s+)?(?:a family of\s+)?$/.test(word) ||
          /\bfamily of\s*$/.test(word) ||
          /^[^.;]{0,30}\bin (?:a|the|our|my) (?:flat|house|home|family)\b/.test(rest)
        )
          return as("idle", who);
        return as("holds", who || "people");
      }
      if (/\bfamily of\s*$|\bwe(?:'re| are)\s*(?:both\s*)?$/.test(word)) return as("idle");
      /* "A 3 tier cake stand" has three tiers, and there's one of it. */ const each = words(rest)[0] ?? "";
      if (count && self(count) && !self(single(each)) && !LIKE.test(each) && !STOP.test(each)) return as("open", single(each));
      return as("open", count || (STOP.test(a.noun) ? "" : single(a.noun)));
    }
    if (a.dim === "length" && /^\W*(?:overall|in total|altogether|all in|total)\b/.test(after)) return as("size", "");
    if (joined && prev && prev.role !== "hour" && prev.role !== "idle" && prev.dim !== "count") {
      if (a.dim === "length" && prev.dim === "length" && !(prev.role === "stuff" && r.dirs.length) && !(r.dirs[0] === "thick" && prev.role === "size")) {
        const twice = prev.dirs.length && r.dirs.length && prev.dirs[0] === r.dirs[0] && !r.row;
        if (!twice && !(MAKES.test(rest) && a.value <= THICK && !r.bare && !["wide", "deep", "tall", "long"].includes(r.dirs[0] ?? ""))) return as(prev.role === "part" && prev.dirs[0] === "apart" ? "theirs" : prev.role, prev.of, { op: a.op ?? (prev.role === "room" || prev.role === "over" || r.row ? prev.op : a.op) });
      }
      if (a.dim === "mass" && (prev.role === "theirs" || prev.role === "holds")) return as("holds", prev.of);
      if (a.dim === "mass" && prev.role === "person") return as("person", prev.of);
      if (a.dim === "length" && prev.role === "person" && /^(?:tall|long)?$/.test(r.dirs[0] ?? "")) return as("person", prev.of);
      if (a.dim === "length" && prev.role === "holds" && r.dirs[0] !== "thick" && !MAKES.test(rest)) return as("theirs", prev.of);
    }
    /* "Which is 72 cm high", or "each 36 mm across", is about whatever was named just before. */ const relative = /^\W*(?:which|that|it|they|these|those|both|each|thats|that's|its|it's|theyre|they're)(?:\s+(?:is|are|'s|was|measures?|weighs?|stands?|comes?|will be))?\b/.test(soft),
      whole = relative && earlier && !noun(soft).head ? `${earlier} ` : soft,
      { head, lead } = noun(whole),
      facts = /(?:\b(?:is|are|was|were|weighs?|measures?|its|thats)|'s)\W+(?:\w+\W+){0,4}$/.test(soft) || /^\W*each\b/.test(soft),
      wants = /\b(?:should|must|needs? to|has to|have to|can|want|would like|ideally|max|maximum|no more than|make it|keep it|mustn't|can't)\b/.test(soft);
    if (a.dim === "mass") {
      const limit = /\bweigh(?:s|ing)?\b|\bin weight\b|\ball up\b|\btotal weight\b/.test(before + rest.slice(0, 24)) && (wants || a.op === "<=" || /\b(?:light|less|under|below)\b/.test(before));
      if (PERSON.test(head) || PERSON.test(follow) || /\b(?:i|he|she)\s+(?:only\s+)?weighs?\b|\b(?:i'?m|he'?s|she'?s|im|hes|shes)\s+(?:about |around |only )?$/.test(soft) || WHO.test(soft.trim().replace(/\s+(?:weighs?|is|are|up to|of|about|around|at|under|over|max|maximum)(?:\s+\w+)?$/, "")))
        return as("person", head || follow);
      if (/\blighter than\W*$/.test(before) || (limit && (self(head) || relative) && !/\b(?:carr\w*|hold\w*|lift\w*|support\w*|take|laptop|bike)\b/.test(soft))) return as("own");
      if (a.op === "<=" && /\b(?:under|less than|below|lighter than|no heavier than|no more than)\W*(?:about\W*)?$/.test(before) && !noun(soft).head && !/\b(?:carr\w*|hold\w*|lift\w*|support\w*|takes?)\b/.test(soft) && self(follow)) return as("own");
      return as("holds", self(head) ? (self(follow) ? "" : follow) : head);
    }
    if ((a.dim === "angle" && /\b(?:above|below|keeps?|temperature|heat\w*|cool\w*|warm\w*|cold|frost\w*|freez\w*|hot|thaw\w*)\b(?! swap)/.test(soft)) || (a.dim === "angle" && /\bthermo|\bincubat|\btemperature|\bferment|\bkiln\b|\boven\b/.test(t))) return as("open", "heat", { dim: "count", noun: "heat" });
    if (a.dim !== "length") return as(a.dim === "volume" ? "holds" : "open", self(head) ? "" : head);
    // ---- lengths ----
    const { dirs } = r,
      gap = new RegExp(String.raw`\b${GAP}\b`),
      room = { test: (x: string) => gap.test(x.replace(ROOMS, " ")) },
      ahead = after.split(/[,.;]/)[0];
    if (WALL.test(ahead) && !dirs.length) return as("open", self(head) ? "" : head);
    if (a.goes === "yes" || (!dirs.length && !r.row && !r.bare && a.value >= 1000 && THROWS.test(soft))) return as("open", "", { goes: "yes" });
    if (dirs[0] === "thick") {
      if (new RegExp(String.raw`^[\s,-]*(?:\w+\s+)?${STUFF}\b`).test(after) || new RegExp(String.raw`\b${STUFF}\b`).test(soft) || self(head) || new RegExp(String.raw`^${STOCK}$`).test(head)) return as(MINE.test(lead) && !self(head) ? "theirs" : "stuff", self(head) ? "" : head);
      return as(/\bwith\b/.test(lead) && !MINE.test(lead) && !facts ? "part" : "theirs", head);
    }
    if (dirs[0] === "apart") return as(facts && !wants && !self(head) ? "theirs" : "part", self(head) ? "" : head);
    if (a.value <= THICK && !r.bare && !r.row && !["wide", "deep", "tall", "long"].includes(dirs[0] ?? "")) {
      /* "3 mm steel" and "25 mm steel tube", but "a 50 mm brass ball" is how big the ball is. */ const makes = rest.match(MAKES),
        left = makes ? next(makes[1] ?? "") : "";
      if ((makes && (!left || !self(left))) || (!dirs.length && MADE.test(hard) && !follow)) return as("stuff", "");
    }
    /* How big it is when it's put away is another size altogether. */ if (/^\W*(?:when|once|if)\s+(?:it(?:'s|s| is)?\s+)?(?:folded|closed|shut|packed|stored|collapsed|down|flat|put away)\b/.test(after)) return as("open", "folded");
    if (/\bfold(?:s|ing|able|up)?\b|\bcollaps/.test(t) && /\b(?:next to|beside|behind|between|under(?:neath)?)\b/.test(`${soft} ${ahead}`) && new RegExp(String.raw`\b(?:${GAP}|fits?|slides?|goes|stored?|tucks?)\b`).test(soft)) return as("open", "folded");
    if (FOLDS.test(soft) && (new RegExp(String.raw`\b${IN}\b`).test(soft) || /\bto\W*(?:about\W*)?$/.test(before))) return as("open", "folded");
    if (WHO.test(soft.trim().replace(/\s+(?:is|are|about|around|only)$/g, "")) || PERSON.test(head)) return as("person", head);
    if (PERSON.test(follow) && (dirs[0] === "tall" || (!dirs.length && a.value > 600))) return as("person", follow);
    if (/^\W*(?:of )?(?:clear|clearance|space|room|gap|free) (?:under|below|beneath|underneath|above|between|behind)/.test(after) && !/\b(?:fits?|fill\w*|for|into|in|goes?|slides?)\b/.test(soft)) return as("part", "clearance", { dirs: dirs.length ? dirs : ["tall"] });
    // The room it has: at most this.
    const own_ = /\b(?:with|has|have|having|leave|leaving)\s+(?:an?\s+|the\s+)?(?:about\s+)?$/.test(before) && !new RegExp(String.raw`\b${IN}\b[^.,;]*$`).test(soft.replace(/\bwith\W+(?:an?\s+)?$/, "")),
      /* A puppet theatre has an opening of its own. */ its = /(?:^|[,;:(]|\bwith|\bhas|\bhave|\ban?)\s*(?:\w+\s+)?opening\W*$/.test(soft) && !facts && !new RegExp(String.raw`\b(?:${IN}|for|fits?|the|my|our)\b[^.,;]*opening`).test(soft),
      /* A "hallway bench" isn't a hallway. */ place_ = soft.replace(new RegExp(String.raw`\b${GAP}\s+([a-z'-]+)`, "g"), (m, w: string) => (STOP.test(w) || FILL.test(w) ? m : w)),
      gapped =
        !own_ &&
        !its &&
        (room.test(place_) ||
          room.test(ahead) ||
          (relative && (room.test(earlier.slice(-60)) || PAIR.test(earlier.match(/\bbetween\b[^.;]*$/)?.[0] ?? ""))) ||
          /\bbetween (?:the|my|our|a|an|two)\b[^.,;]*\band\b[^.,;]*\b(?:which|that)(?: is|['’]s|s)?\W*(?:(?:only|just|about|around)\W*)?$/.test(soft) ||
          (PAIR.test(after) && /\b(?:there(?:['’]?s| is| are)|(?:have|got|only))\W*(?:(?:only|just|about|around)\W*)?$/.test(soft))),
      inside = lead.match(new RegExp(String.raw`\b${IN}\b(?:\s+(?:a|an|the|my|our|his|her|their|your|this|that|one|some))*$`)),
      /* "Into a 60 cm box". */ into = follow && !self(follow) && (new RegExp(String.raw`\b${IN}\s+(?:an?|the|my|our|your|one)?\s*$`).test(before) || /\bfits? (?:on|onto|in|inside)\s+(?:an?|the|my|our)?\s*$/.test(before)),
      goesIn = inside && !self(head) && (dirs.length > 0 || r.row) && (FITS.test(lead) || /\b(?:under(?:neath)?|beneath|below|behind|between|beside|next to|through|into|inside)\b/.test(inside[0])),
      stands = !self(head) && (dirs.length > 0 || r.row) && /\bfits? (?:on|onto)\b(?:\s+(?:a|an|the|my|our))*$/.test(lead),
      /* "The wall is 4 metres long", so it can't be longer than that. */ place = facts && !wants && dirs.length > 0 && /^(?:wall|floor|room|patio|balcony|garden|hall|hallway|yard|corner|landing|porch|alcove|kitchen|bathroom|bedroom)$/.test(head),
      housed = facts && HOUSES.test(head) && new RegExp(String.raw`\b(?:in|into|inside|between|under|behind)\b[^.,;]{0,20}\b${head}|\b${head}\W+(?:\w+\W+)?(?:organi[sz]er|insert|liner|divider|tray)s?\b`).test(t);
    if (gapped || goesIn || into || stands || housed || place) {
      const about = `${soft} ${ahead} ${relative ? earlier : ""}`,
        way: Dir[] = dirs.length ? dirs : UNDER.test(about) || (PAIR.test(after) && UNDER.test(hard)) ? ["tall"] : BEHIND.test(about) ? ["deep"] : ["wide", "long"];
      if (REACH.test(soft) && !/\b(?:under|between|in|into)\b/.test(soft)) return as("over", head, { dirs: way, op: a.op ?? ">=" });
      const fills = (housed || new RegExp(String.raw`\b(?:gaps?|alcoves?|openings?|recess(?:es)?|nooks?|niches?|doorways?|reveals?|between)\b`).test(`${soft} ${ahead} ${relative ? earlier.slice(-60) : ""}`)) && !place;
      return as("room", (into && !gapped ? follow : head.replace(/^there.*/, "")) || "gap", { dirs: way, op: a.op === ">=" ? ">=" : "<=", ...(fills ? { fills: true as const } : {}) });
    }
    // Something it has to reach, clear or go over: at least this.
    const step = /\b(?:for|up|up to|over|onto|on)\s+(?:an?|the|my|our)\s+(?:\w+\s+)?$/.test(`${lead} `) && /^(?:step|kerb|curb|sill|threshold|stair|ledge|bed|sofa|bath|hurdle)$/.test(head);
    /* "So my daughter can reach the sink, 80 cm up" is about her arms too, so nobody can tell from that how high she has to stand. */ if (new RegExp(String.raw`\b(?:i|we|he|she|they|me|us|${LIVING})\b[^.,;]{0,24}\b(?:reach|get to)\b|\b(?:lets?|helps?|so)\b[^.,;]{0,40}\breach\b`).test(soft) && !self(head))
      return as("theirs", head);
    if ((REACH.test(soft) && !self(head) && !RAISES.test(soft)) || (step && dirs[0] === "tall")) return as("over", head, { dirs, op: a.op ?? ">=" });
    if (RAISES.test(soft) && a.value < 1000 && (!dirs.length || /^\W*off\b/.test(rest))) return as("size", "", { dirs: ["tall"] });
    if (!dirs.length && a.value >= 1000 && /\b(?:lifts?|raises?|hoists?|winch\w*)\b/.test(soft)) return as("open", "");
    /* "The same height as my sofa arm, which is 58 cm". */ const like = soft.match(/\bsame (height|width|depth|length) as\b/)?.[1] ?? earlier.match(/\bsame (height|width|depth|length) as\b[^.;]*$/)?.[1];
    if (like && !dirs.length) return as("size", "", { dirs: dirOf(like) });
    if (/\b(?:sticks?|sticking|stick|juts?|pokes?|projects?|protrudes?|comes?) out\b/.test(soft)) return as("size", "", { dirs: ["deep"] });
    if (/^\W*(?:up|away|above)\b/.test(after) && !self(head)) return as("open", head);
    // Something of theirs, a part of it, or the thing itself.
    if (dirs.length || r.row) {
      const n = self(head) ? "" : head;
      /* "Top 55 x 35" and "a 120 x 60 top". */ if (r.row && list.filter((x) => x.a.raw === a.raw && x.row).length === 2 && (n ? TOPS.test(n) && !MINE.test(lead) && !FOR.test(lead) : TOPS.test(follow))) return as("size", "");
      if (relative && facts && earlier && n) return as("theirs", n);
      if (/^\W*each\b/.test(soft)) return as("theirs", n);
      if (n) {
        if (/\b(?:sheet|offcut|panel|plank|length)s?\b/.test(soft) && !facts) return as("open", n);
        if (facts && !wants) return as("theirs", n);
        /* "Wood 45 mm wide" is a strip of it. */ if (new RegExp(`^${STUFF}$`).test(n) && dirs[0] === "wide" && !r.row && !r.bare && a.value <= 100 && !/\b(?:in|of|from)\b/.test(lead)) return as("part", n);
        if (new RegExp(`^${STUFF}$`).test(n) || LIKE.test(n)) return as("size", "");
        /* "A bench with storage, 110 x 38 x 46" is how big the bench is. */ if (r.row && /\bwith\s*$/.test(lead) && !facts && list.filter((x) => x.a.raw === a.raw && x.row).length > 2) return as("size", "");
        if (HAS.test(lead) && !MINE.test(lead)) return as("part", n);
        if (FOR.test(lead)) return as("theirs", n);
        return as("part", n);
      }
      /* "A 60 cm wide oak shelf": what comes after names it. */ if (follow && !self(follow) && FOR.test(before)) return as("theirs", follow);
      if (follow && !self(follow) && HAS.test(before) && /\bwith\b/.test(before)) return as("part", follow);
      return as("size", "");
    }
    /* No way given: "a 30 cm clock", "10 cm pots", "about 40 cm". */ if (a.goes === "maybe") return as("open", self(head) ? "" : head, { goes: "maybe" });
    if (!self(head) && (facts || relative)) return as("theirs", head);
    if (/^\W*cubed?\b/.test(after)) return as("size", "", { dirs: ["square", "tall"] });
    if (/^\W*(?:each way|each side|a side|per side|all round|in (?:each|every|any) direction|either way|square)\b/.test(after)) return as("size", "", { dirs: ["square"] });
    if (follow) {
      if (self(follow)) return as("size", "");
      if (FOR.test(before)) return as("theirs", follow);
      if (HAS.test(before)) return as("part", follow);
      return as("open", follow);
    }
    if (self(head)) return as("size", "");
    as(FOR.test(lead) ? "theirs" : "open", head);
  });
  return out;
}
/** The words up to a number, with every number before it taken out: "jars are 45 mm across and" is "jars are and". */
function blank(t: string, list: Raw[], from: number, to: number): string {
  let out = "",
    at = from;
  for (const r of list) {
    if (r.to <= at || r.from >= to) continue;
    out += `${t.slice(at, Math.max(at, r.from))} `;
    at = Math.min(to, r.to);
    const way = t.slice(at, to).match(AFTER);
    if (way && !r.bare) at += way[0].length;
  }
  return out + t.slice(at, to);
}

/** Which unit a figure on its own is in. One unit for all of them, because nobody mixes two without saying so: theirs, if they gave one and it makes sense, or else the one that comes nearest to what's usual. */
export function unitFor(bare: { v: number; min: number; max: number; usual: number }[], given: Unit[]): Unit | null {
  if (!bare.length) return null;
  const fits = (u: Unit) => bare.every((b) => b.v * UNITS[u] >= b.min && b.v * UNITS[u] <= b.max),
    /* Hardly anybody means millimetres by "50 x 60 x 75" and gives no unit, or centimetres by "900". So the other one has to be a good deal nearer to what's usual. */ most = Math.max(...bare.map((b) => b.v)),
    odd = (u: Unit) => ((u === "mm" && most < 100) || (u === "cm" && most >= 400) ? bare.length * 1.2 : 0),
    far = (u: Unit) => odd(u) + bare.reduce((s, b) => s + Math.abs(Math.log((b.v * UNITS[u]) / b.usual)), 0),
    own = given.find(fits);
  const all = (["mm", "cm", "m", ...(given.includes("inch") ? (["inch"] as const) : [])] as Unit[]).filter(fits);
  const best = all.sort((x, y) => far(x) - far(y))[0] ?? null;
  /* "A mirror 60 x 90, in wood 45 mm wide" isn't 60 mm. */ return own && (!best || far(own) - far(best) < bare.length) ? own : best;
}
/** The units of length in their own words, in the order they come. How thick a sheet is comes in millimetres whatever else they use, so that says nothing. */
export function unitsIn(list: Said[]): Unit[] {
  const of = (s: Said): Unit[] => {
      const u = s.raw
        .toLowerCase()
        .match(/\d\s?(mm|millim|cm|centim|met|m\b|in|"|ft|feet|foot|')/g)
        ?.at(-1)
        ?.replace(/^\d\s?/, "");
      return !u ? [] : /^m(m|illim)/.test(u) ? ["mm"] : /^c/.test(u) ? ["cm"] : /^m/.test(u) ? ["m"] : ["inch"];
    },
    lengths = list.filter((s) => s.dim === "length" && !s.bare && s.role !== "stuff" && s.dirs[0] !== "thick");
  return [...new Set([...lengths.filter((s) => s.role !== "person"), ...lengths].flatMap(of))];
}
/** The same words with a unit on every size, for a reader that only knows "45 cm wide", and the same list in millimetres. `usual` is about how big such a thing is, when that's known. */
export function plainly(ask: string, list: Said[], usual?: { wide: number; deep: number; tall: number }): { text: string; list: Said[]; unit?: { is: Unit; raw: string } } {
  const bare = list.filter((s) => s.bare && s.dim === "length");
  if (!bare.length) return { text: ask, list };
  const own = bare.filter((s) => s.role === "size" || s.role === "room" || s.role === "over"),
    big = usual ? Math.max(usual.wide, usual.deep, usual.tall) : 0,
    at = (s: Said) => (s.dirs[0] === "tall" ? usual!.tall : s.dirs[0] === "deep" ? usual!.deep : s.dirs[0] === "wide" ? usual!.wide : big),
    goals = big ? own.map((s) => ({ v: s.value, min: at(s) / 8, max: at(s) * 8, usual: at(s) || big })).filter((g) => g.usual) : [],
    is = unitFor(goals, unitsIn(list)) ?? guessed(bare, unitsIn(list)),
    mm = (s: Said, v: number) => v * (s.dirs[0] === "thick" && s.value < THICK ? 1 : UNITS[is]),
    out = list.map((s) => (s.bare && s.dim === "length" ? { ...s, value: mm(s, s.value), ...(s.top ? { top: mm(s, s.top) } : {}) } : s)),
    rows = new Map<string, Said[]>(),
    neat = (v: number) => String(Math.round(v * 100) / 100);
  for (const s of out) if (s.bare && s.dim === "length") rows.set(s.raw, [...(rows.get(s.raw) ?? []), s]);
  let text = "",
    from = 0;
  for (const [raw, l] of rows) {
    const i = ask.indexOf(raw, from);
    if (i < 0) continue;
    /* "45 x 35 x 55" stays a row. "60 tall by 40 wide" says which is which. */ const worded = /[a-z]{2}/i.test(raw.replace(/\bby\b/gi, "")),
      some = l.map((s) => `${neat(s.value)}${s.top ? ` to ${neat(s.top)}` : ""} mm${(worded || l.length < 2) && s.dirs[0] ? ` ${s.dirs[0]}` : ""}`);
    text += ask.slice(from, i) + some.join(worded ? ", " : " x ");
    from = i + raw.length;
  }
  const used = own.length ? [...new Set(own.map((s) => s.raw))].join(" ") : "";
  return { text: text + ask.slice(from), list: out, ...(used ? { unit: { is, raw: used } } : {}) };
}
/** With nothing to hold it against, hundreds are millimetres and less than that is centimetres. */
export function guessed(bare: Said[], given: Unit[]): Unit {
  const big = Math.max(...bare.map((s) => s.value));
  return given.find((u) => big * UNITS[u] < 6000 && big * UNITS[u] > 20) ?? (big >= 250 ? "mm" : "cm");
}
export type { Dim };
