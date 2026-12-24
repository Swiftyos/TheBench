// What an aircraft has to do, in the person's own terms, and nothing about how it does it. Each thing they ask for is a promise the finished one is held to. Later words change the promises, and then the whole aircraft is worked out again from them.
import { ruledOut } from "../machine/blocks/interview";
import type { Set as Settings, Value } from "../machine/family";
import type { Must } from "../studio/plan";

export type Need = { label: string; op: ">=" | "<="; unit: string /** What's measured to see whether it's met: the first of these the design has. */; of: string[] /** For the small model, when somebody wants it changed. */; says: string /** Going the easier way, and the harder way. */; less: string; more: string };
/** Everything that can be asked of one. The names are the aircraft's own settings. */
export const NEEDS: Record<string, Need> = {
  people: { label: "Seats", op: ">=", unit: "", of: ["people"], says: "how many people ride in it", less: "one seat fewer", more: "one more seat" },
  payload: { label: "Carries", op: ">=", unit: "kg", of: ["payload"], says: "how much weight it carries", less: "carry less", more: "carry more" },
  range: { label: "Goes", op: ">=", unit: "km", of: ["range"], says: "how far it goes", less: "go less far", more: "go further" },
  loiter: { label: "Stays up", op: ">=", unit: "min", of: ["circles", "minutes"], says: "how long it stays up", less: "stay up for less time", more: "stay up longer" },
  hover: { label: "Holds still for", op: ">=", unit: "s", of: ["hover"], says: "how long it holds still in the air", less: "hover for less time", more: "hover for longer" },
  runway: { label: "Ground it needs", op: "<=", unit: "m", of: ["ground"], says: "how much ground it needs to take off and land", less: "use more ground", more: "use less ground" },
  cruise: { label: "Cruises at", op: ">=", unit: "km/h", of: ["cruise"], says: "how fast it goes along", less: "cruise slower", more: "cruise faster" },
  top: { label: "Flat out", op: ">=", unit: "km/h", of: ["top"], says: "its top speed", less: "a lower top speed", more: "a higher top speed" },
  stall: { label: "Can fly as slowly as", op: "<=", unit: "km/h", of: ["slowest", "stall"], says: "how slowly it can fly and land", less: "land faster", more: "land slower" },
  height: { label: "Cruises as high as", op: ">=", unit: "m", of: ["height"], says: "how high it flies", less: "fly lower", more: "fly higher" },
  pull: { label: "Turns as hard as", op: ">=", unit: "g", of: ["pull"], says: "how hard it can turn", less: "turn more gently", more: "turn harder" },
  span: { label: "Widest", op: "<=", unit: "m", of: ["span", "rotor"], says: "how wide it may be", less: "be wider", more: "be narrower" },
  kg: { label: "Heaviest", op: "<=", unit: "kg", of: ["mass", "kg"], says: "the most it may weigh with everything aboard", less: "weigh more", more: "weigh less" },
  empty: { label: "Heaviest empty", op: "<=", unit: "kg", of: ["empty", "kg"], says: "the most it may weigh empty", less: "weigh more empty", more: "weigh less empty" },
};
/** The promises that come from its settings: the ones somebody chose, and none of those the Bench took for granted. Any promise about something else stays as it is. */
export function heldTo(now: Settings, said: Iterable<string>, was: Must[]): Must[] {
  const had = new Map(was.filter((m) => m.slot).map((m) => [m.slot as string, m])),
    keys = new Set([...said, ...had.keys()]);
  return [
    ...was.filter((m) => !m.slot),
    ...Object.entries(NEEDS).flatMap(([slot, n]): Must[] => {
      const value = Number(now[slot]);
      if (!keys.has(slot) || !value) return [];
      const old = had.get(slot);
      return [{ id: n.of[0], of: n.of, slot, label: n.label, op: n.op, value, unit: n.unit, words: old?.value === value ? old.words : `${n.label.toLowerCase()} ${tidy(value)}${n.unit ? ` ${n.unit}` : ""}` }];
    }),
  ];
}
const tidy = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString("en-GB") : String(Number(v.toPrecision(4))));

// ---- changing their mind ----
/** One thing their words change. `by` moves it from what it does now, and `to` sets it. */
export type Move = { slot: string; to?: Value; by?: number /** The words that said so. */; said: string };
const BIT = /\b(?:a (?:bit|little|touch|tad)|slightly)\b/,
  LOTS = /\b(?:much|a lot|lots|way|far (?:more|less|further|longer|faster))\b/,
  TWICE = /\b(?:twice|double)\b/;
/** How much more they want, when they only said "more". */
export const step = (words: string): number => (TWICE.test(words) ? 2 : BIT.test(words) ? 1.12 : LOTS.test(words) ? 1.6 : 1.25);
/** Words that move one of them, harder or easier. The first that fits a clause wins, so "stay up longer" is time and "a longer trip" is distance. */
const MOVES: [slot: string, harder: RegExp, easier: RegExp][] = [
  ["hover", /\bhover\w*\b[^.;,]{0,14}\b(?:longer|more)\b|\blonger hover/, /\bhover\w*\b[^.;,]{0,14}\b(?:less|shorter)\b|\bless hover/],
  ["runway", /\bshorter (?:runways?|strips?|fields?|take[- ]?offs?|landings?|landing strip)\b|\bless (?:runway|ground|room to (?:land|take off))\b/, /\b(?:longer|more|bigger) (?:runway|strip|ground|field)\b/],
  ["stall", /\b(?:land|stall|touch|fly)\w*\b[^.;,]{0,14}\b(?:slower|slowly|gentler)\b|\b(?:slower|gentler) (?:landings?|stall)\b/, /\bland\w*\b[^.;,]{0,14}\bfaster\b|\bfaster landings?\b/],
  ["people", /\bmore (?:seats?|people|passengers?)\b/, /\bfewer (?:seats?|people|passengers?)\b/],
  ["payload", /\b(?:carr(?:y|ies|ying)|lifts?|hauls?|takes?)\b[^.;,]{0,14}\b(?:more|heavier)\b|\b(?:heavier|bigger|more|larger) (?:loads?|payloads?|parcels?|cargo)\b/, /\b(?:carr(?:y|ies|ying)|lifts?|hauls?)\b[^.;,]{0,14}\b(?:less|lighter)\b|\b(?:lighter|smaller|less) (?:loads?|payloads?|parcels?|cargo)\b/],
  [
    "loiter",
    /\b(?:stay\w*|keep\w*) (?:up|flying|in the air|airborne)\b[^.;,]{0,14}\b(?:longer|more)\b|\bfl(?:y|ies|ying) (?:for )?(?:\w+ ){0,3}longer\b|\blonger (?:flights?|flying time|endurance|battery life|in the air)\b|\bmore (?:endurance|flying time|time in the air|battery life|minutes)\b/,
    /\bshorter (?:flights?|flying time)\b|\bless (?:endurance|flying time|time in the air)\b/,
  ],
  ["range", /\b(?:further|farther)\b|\b(?:longer|more|extra|greater) (?:range|distance|trips?)\b/, /\b(?:shorter|less) (?:range|distance|trips?|far)\b|\bnot (?:so|as) far\b/],
  ["top", /\b(?:higher|faster|more) top speed\b|\bfaster flat out\b/, /\blower top speed\b/],
  ["cruise", /\b(?:faster|quicker|more speed)\b|\bspeed it up\b/, /\bslower\b|\bless speed\b|\bnot (?:so|as) fast\b/],
  ["pull", /\b(?:turns?|pulls?|banks?)\b[^.;,]{0,14}\b(?:harder|tighter)\b|\b(?:tighter|harder) turns?\b|\bmore (?:agile|nimble)\b/, /\b(?:gentler|easier) turns?\b/],
  ["height", /\b(?:fl(?:y|ies)|cruis\w+|go(?:es)?)\b[^.;,]{0,14}\bhigher\b/, /\b(?:fl(?:y|ies)|cruis\w+|go(?:es)?)\b[^.;,]{0,14}\blower\b/],
  ["span", /\b(?:narrower|less wide|more compact|smaller)\b|\b(?:shorter|smaller) (?:wings?|wing ?span)\b/, /\b(?:wider|bigger|larger|longer wings?)\b/],
];
const DOESNT = "(?:doesn'?t|does not|don'?t|do not|needn'?t|no longer|never)(?: really)?(?: (?:need|needs|have|has|want|got))?(?: it)?(?: to)?",
  MATTERS = "(?:doesn'?t|does not|don'?t|do not) matter|(?:is|are)n'?t important|never mind the|forget (?:about )?the|ignore the|any";
const about = (what: string) => new RegExp(`\\b(?:${what})\\b[^.;,]{0,12}\\b(?:${MATTERS})\\b|\\b(?:${MATTERS})\\b[^.;,]{0,12}\\b(?:${what})\\b`);
/** Things they've stopped wanting, or want the other way about. */
const DROPS: [RegExp, Omit<Move, "said">[]][] = [
  [
    new RegExp(
      `\\b${DOESNT} (?:hover|rise straight up|take off (?:straight up|vertically)|land (?:straight down|vertically)|vtol)\\b|\\bno (?:need (?:to|for) )?(?:hover(?:ing)?|vtol)\\b|\\b(?:from|off|on|use|using) (?:a |an |the |my )?(?:grass |short |long |proper )?(?:runway|air ?strip|airfield|landing strip)\\b(?! (?:of|under|shorter))`,
    ),
    [
      { slot: "from", to: "runway" },
      { slot: "hover", to: 0 },
    ],
  ],
  [/\b(?:hand[- ]?launch\w*|throw it|thrown|launch it by hand)\b/, [{ slot: "from", to: "thrown" }]],
  [about("range|distance|how far"), [{ slot: "range", to: 0 }]],
  [
    about("speed|how fast"),
    [
      { slot: "cruise", to: 0 },
      { slot: "top", to: 0 },
    ],
  ],
  [about("span|wing ?span|width|size|how (?:big|wide)"), [{ slot: "span", to: 0 }]],
  [
    about("weight|how heavy"),
    [
      { slot: "kg", to: 0 },
      { slot: "empty", to: 0 },
    ],
  ],
  [about("runway|landing distance"), [{ slot: "runway", to: 0 }]],
  [about("height|altitude|how high"), [{ slot: "height", to: 0 }]],
  [about("engine|motor|power|fuel"), [{ slot: "power", to: "any" }]],
  [about("shape|layout|kind"), [{ slot: "layout", to: "best" }]],
];
/** What they've changed their mind about, going by the words alone. What's left of the words comes back too, for whoever reads the numbers. */
export function moves(words: string): { moves: Move[]; left: string } {
  let left = words.toLowerCase().replace(/[’]/g, "'");
  const out: Move[] = [],
    has = (slot: string) => out.some((m) => m.slot === slot),
    take = (re: RegExp, say: (said: string) => Move[]) => {
      const m = left.match(re);
      if (!m) return;
      const more = say(m[0].trim()).filter((x) => !has(x.slot));
      out.push(...more);
      left = left.replace(m[0], " ");
    };
  if (ruledOut(words).includes("camera")) out.push({ slot: "camera", to: false, said: "no camera" });
  for (const [re, to] of DROPS) take(re, (said) => to.map((x) => ({ ...x, said })));
  for (const c of left.split(/[.;,]|\b(?:and|but|then|also)\b/))
    for (const [slot, harder, easier] of MOVES) {
      const hard = c.match(harder)?.[0],
        easy = hard ? undefined : c.match(easier)?.[0];
      /* "Faster, up to 90 km/h" has its own number, and whoever reads the numbers takes that. */ if ((!hard && !easy) || has(slot) || /\d/.test(c)) continue;
      const f = step(c),
        up = !!hard === (NEEDS[slot].op === ">=");
      out.push({ slot, by: up ? f : 1 / f, said: c.trim() });
      break;
    }
  return { moves: out, left };
}
/** Lighter, cheaper, simpler: the sizing goes for the least weight already, so the only way there is to ask for less. */
export const LEANER = /\b(?:lighter|cheaper|simpler|less (?:weight|money|expensive)|weigh(?:s|ing)? less|costs? less|lose (?:some )?weight|easier to (?:build|make))\b/;
