// A child on something with a motor. How big they are, and how fast it may go, follow from how old they are.
import type { Check } from "./checks";
import { knobs, type Knob, type Measure, type Plan } from "./plan";

const WORDS = ["three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen"],
  N = `(?:[3-9]|1[0-7]|${WORDS.join("|")})`,
  MORE = `(?:\\s*(?:,|and|&|or|to|-)\\s*(${N}))?`,
  /** "A 9 year old bike" is the bike's age. */ THINGS = "(?! (?:e-?bikes?|bikes?|bicycles?|cycles?|trikes?|cars?|vans?|trucks?|go-?karts?|karts?|scooters?|skateboards?|boards?|motors?|engines?|batter(?:y|ies)|frames?)\\b)",
  AGES = [new RegExp(`\\b(${N})${MORE}[- ]?(?:years?|yrs?|y)[-/ ]?(?:olds?|o)\\b${THINGS}`, "g"), new RegExp(`\\bage[ds]? (?:of )?(${N})\\b${MORE}`, "g")],
  CHILD = "(?:child(?:ren)?|kids?|sons?|daughters?|nephews?|nieces?|grand ?-?(?:sons?|daughters?|child(?:ren)?|kids?)|boys?|girls?|(?:little )?(?:brothers?|sisters?))",
  /** "My son is 9", and not "is 9 kg". */ IS = new RegExp(`\\b${CHILD}\\b[^.;]{0,30}?\\b(?:is|are|who's|he's|she's|turns|turning|nearly|almost)\\s+(${N})\\b(?=\\s*(?:$|[,.;!?)]|and\\b|so\\b|now\\b|but\\b))`, "g"),
  /** A child, and nobody said how old. */ SOME = /\b(?:for|by|fits?) (?:[\w']+ ){0,2}(?:child(?:ren)?|kids?|little (?:boys?|girls?|brothers?|sisters?)|grand ?-?(?:child(?:ren)?|kids?))\b|\b(?:kids?'?|child(?:ren)?'?s?) (?:electric |motor |powered )?(?:go-?karts?|karts?|scooters?|skateboards?|bikes?)\b/;
const years = (x: string) => (/^\d/.test(x) ? Number(x) : WORDS.indexOf(x) + 3);
/** When they didn't say how old, it's set for a child of eight, who gets the lowest speed there is. */
export const UNSAID = 8;
/** How old the children are that these words say it's for, youngest first. */
export function agesIn(words: string): number[] {
  const t = words.toLowerCase().replace(/’/g, "'"),
    all = [...AGES, IS].flatMap((re) => [...t.matchAll(re)].flatMap((m) => m.slice(1).filter(Boolean).map(years)));
  return [...new Set(all.length ? all : SOME.test(t) && !/\bbig kids?\b|\bkids? at heart\b/.test(t) ? [UNSAID] : [])].filter((x) => x < 18).sort((a, b) => a - b);
}
/** A son or a niece can be any age, so when nobody said, this is what they called them. It's for asking, and never for guessing. */
const ANY_AGE = /\b(?:for|by|fits?) (?:[\w']+ ){0,2}((?:grand)?(?:sons?|daughters?)|nephews?|nieces?|brothers?|sisters?|boys?|girls?)\b/,
  /** "My 25 year old son", or "he's 30". */ GROWN_UP = /\b(?:1[89]|[2-9]\d)[- ]?(?:years?|yrs?)\b|\b(?:he|she|they)(?:'s| is|'re| are) (?:1[89]|[2-9]\d)\b(?! ?(?:kg|cm|mm|m|lb|st)\b)|\b(?:adults?|grown[- ]?(?:ups?|man|men|woman|women)|grown)\b/;
export const grownIn = (words: string) => GROWN_UP.test(words.toLowerCase().replace(/’/g, "'"));
export function unagedIn(words: string): string | null {
  const t = words.toLowerCase().replace(/’/g, "'");
  return agesIn(t).length || grownIn(t) ? null : (ANY_AGE.exec(t)?.[1] ?? null);
}
export const agesOf = (p: Plan) => p.brief.ages ?? agesIn(p.ask);
/** Height in the middle, and a weight that 95 in 100 stay under: boys' figures from the CDC's growth tables, statage.csv and wtage.csv, at each birthday. */
const GROWN: [age: number, mm: number, kg: number][] = [
  [6, 1157, 27],
  [8, 1281, 35.3],
  [10, 1388, 46.2],
  [12, 1493, 59.3],
  [14, 1641, 72.7],
];
export function sizeAt(age: number): { mm: number; kg: number } {
  const a = Math.min(14, Math.max(6, age)),
    i = Math.min(
      GROWN.length - 2,
      GROWN.findLastIndex((x) => x[0] <= a),
    ),
    [p, q] = [GROWN[i], GROWN[i + 1]],
    s = (a - p[0]) / (q[0] - p[0]);
  return { mm: Math.round((p[1] + s * (q[1] - p[1])) / 10) * 10, kg: Math.ceil(p[2] + s * (q[2] - p[2])) };
}
/** The most it may do, km/h. Children's quad bikes in the US leave the shop held to 10 mph for ages 6 to 9, 15 for 10 to 13 and 20 for 14 and 15, by ANSI/SVIA 1. There's no such rule for home-made karts, so this borrows it. Nothing with a motor below six. */
export const mostAt = (age: number): number | null => (age < 6 ? 0 : age < 10 ? 16 : age < 14 ? 24 : age < 16 ? 32 : null);

type Num = Extract<Knob, { min: number }>;
/** What somebody rides: it has a rider and a top speed. */
export function rideOf(p: Plan): { rider: Num; tall?: Num; speed: Num } | null {
  const ks = knobs(p),
    at = (id: string) => ks.find((k): k is Num => "min" in k && k.key.split(".").pop() === id),
    rider = at("rider"),
    speed = at("speed");
  return rider && speed ? { rider, tall: at("tall"), speed } : null;
}
const snap = (k: Num, v: number) => Math.min(k.max, Math.max(k.min, k.min + Math.floor((v - k.min) / k.step + 1e-6) * k.step)),
  up = (k: Num, v: number) => Math.min(k.max, Math.max(k.min, k.min + Math.ceil((v - k.min) / k.step - 1e-6) * k.step));
/** The settings that follow from their age, for the ones nobody has given a number for. */
export function fitTo(p: Plan, ages: number[]): { key: string; to: number; name: string; says: string; because: string }[] {
  const r = rideOf(p);
  if (!r || !ages.length) return [];
  const [young, old] = [ages[0], ages[ages.length - 1]],
    most = mostAt(young),
    whose = (a: number) => `${/^(8|11)$/.test(String(a)) ? "an" : "a"} ${a}-year-old`;
  return [
    { k: r.rider, to: up(r.rider, sizeAt(old).kg), unit: "kg", because: `Nearly every child of ${old} weighs less` },
    ...(r.tall ? [{ k: r.tall, to: snap(r.tall, sizeAt(old).mm), unit: "mm", because: `That's about how tall ${whose(old)} is` }] : []),
    ...(most && Number(r.speed.now) > most ? [{ k: r.speed, to: snap(r.speed, most), unit: "km/h", because: `The most that suits ${whose(young)}. Children's quad bikes are held to the same` }] : []),
  ]
    .filter((x) => !x.k.locked && x.to !== x.k.now)
    .map((x) => ({ key: x.k.key, to: x.to, name: x.k.name, says: `${x.to.toLocaleString("en-US")} ${x.unit}`, because: x.because }));
}
/** What has to be true before a child gets on it. */
export function youngCheck(p: Plan, ms: Measure[]): Check[] {
  const ages = agesOf(p),
    unaged = p.brief.ages ? null : unagedIn(p.ask),
    r = ages.length || unaged ? rideOf(p) : null;
  if (!r) return [];
  if (unaged) {
    const many = /s$/.test(unaged),
      top = Math.round(ms.find((m) => m.id === "speed")?.value ?? Number(r.speed.now));
    return [
      {
        group: "rules",
        id: "young-ask",
        name: `How old ${many ? "are" : "is"} your ${unaged}?`,
        state: "warn",
        over: 0,
        says: `This one is for somebody grown up: ${r.rider.now} kg, and ${top} km/h. For a child it has to be smaller and slower. Tell the Bench “my ${unaged} ${many ? "are" : "is"} 12”, or whatever the age is, and it's made to fit.`,
      },
    ];
  }
  const [young] = ages,
    most = mostAt(young),
    fast = ms.find((m) => m.id === "speed")?.value ?? Number(r.speed.now),
    who = `a child of ${young}`;
  const rule = (x: Omit<Check, "group">): Check => ({ group: "rules", ...x });
  if (most === 0) return [rule({ id: "young", name: `Too young for it`, state: "stop", over: 1, open: true, says: `Nothing that carries somebody with a motor suits ${who}. Even the slowest quad bikes made for children start at six. A push-along or pedal one would do.` })];
  const out: Check[] = [],
    tall = sizeAt(young).mm;
  if (r.tall && tall < r.tall.min * 0.97)
    out.push(rule({ id: "young-small", name: "Too big for them", state: "stop", over: r.tall.min / tall - 1, open: true, says: `The smallest this one comes in is for somebody ${(r.tall.min / 1000).toFixed(2)} m tall, and ${who} is about ${(tall / 1000).toFixed(2)} m. They couldn't reach.` }));
  if (most && fast > most * 1.02) out.push(rule({ id: "young-fast", name: `Too fast for ${who}`, state: "stop", over: fast / most - 1, says: `It goes ${Math.round(fast)} km/h. Hold it to ${most} for ${who}. That's what children's quad bikes are held to: 16 km/h from six, 24 from ten and 32 from fourteen.` }));
  if (young < 16)
    out.push(
      rule({
        id: "young-watch",
        name: /scooter|skateboard/.test(p.way) ? "Children's doctors say no" : "Only with somebody watching",
        state: "warn",
        over: 0,
        says: /scooter|skateboard/.test(p.way)
          ? "Children's doctors in the US say that nobody under 16 should ride a powered scooter, and a powered board is no safer. If you go ahead: a helmet, never on a road, and a grown-up beside them."
          : "A grown-up beside them with a way to switch it off, a helmet, closed shoes, nothing loose near the wheels or chain, and never on a road.",
      }),
    );
  return out;
}
