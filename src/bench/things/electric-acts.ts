// What a thing does, written once in plain Python. The same lines go on the chip and run in the simulator.
// `t` is whole milliseconds since it was switched on: a chip's floats lose the fine end of a big number, and a lamp left on for a week would start to jerk.
// The program only ever calls the plain functions the parts give it, like lux() and dot(): see `electric-code.ts` for the chip's side and `electric-stage.ts` for the simulator's.
import type { Deed, Sense } from "./electric-shelf";

/** A number somebody may want to change: its name, its value and what it is. */
export type Num = [name: string, value: number | string | (number | string)[], says: string];
export type Act = { id: string; /** What it does, for a list of choices. */ says: string; needs: Sense[]; does?: Deed[]; nums?: Num[]; code: string };
/** A whole program: its numbers, then its pieces in order. The last one defines `step(t)`. */
export type Program = { title: string; nums: Num[]; code: string; /** Milliseconds between one look round and the next, unless step() hands back a number of its own. */ every: number; /** It hands back long waits, so the chip can doze through them. */ doze?: boolean; /** Its waits are so long that the chip can switch itself off. These are the only things it has to remember when it comes back. */ deep?: string[]; /** The same with its lights on the whole time, for working out what it uses. */ busy?: Program; /** Pictures that are there to begin with, for the simulator. */ album?: string[] };
export const py = (v: Num[1]): string => (typeof v === "string" ? JSON.stringify(v) : Array.isArray(v) ? `(${v.map(py).join(", ")}${v.length === 1 ? "," : ""})` : String(v));
export const numbers = (l: Num[]) => { const w = Math.max(...l.map(([n, v]) => n.length + py(v).length + 3)); return l.map(([n, v, says]) => `${`${n} = ${py(v)}`.padEnd(w)}  # ${says}`).join("\n"); };
const acts = <K extends string>(o: Record<K, Omit<Act, "id">>) => Object.fromEntries(Object.entries(o).map(([id, a]) => [id, { id, ...(a as Omit<Act, "id">) }])) as Record<K, Act>;

/** Sums that several of them share. Only the ones a program uses are written into it. */
const SHARED: [string, string][] = [
  ["wheel", `def wheel(h):  # a colour from round the rainbow, 0 to 1
    h = h % 1 * 6
    x = int(255 * (h % 1))
    return ((255, x, 0), (255 - x, 255, 0), (0, 255, x), (0, 255 - x, 255), (x, 0, 255), (255, 0, 255 - x))[int(h)]`],
  ["turn", `def turn(t, secs):  # how far through a round of so many seconds, 0 to 1
    return t % int(secs * 1000) / (secs * 1000)`],
  ["dim", `def dim(c, k):  # the same colour, k times as bright
    return (int(c[0] * k), int(c[1] * k), int(c[2] * k))`],
  ["mix", `def mix(a, b, k):  # from one colour to another, k from 0 to 1
    return (int(a[0] + (b[0] - a[0]) * k), int(a[1] + (b[1] - a[1]) * k), int(a[2] + (b[2] - a[2]) * k))`],
];
/** Puts pieces together, with the shared sums they call in front. */
export function program(title: string, nums: Num[], pieces: string[], every = 40): Program { const body = pieces.filter(Boolean).join("\n\n"), used = (n: string) => new RegExp(`\\b${n}\\(`).test(body); return { title, every, nums: nums.filter(([n], i) => (new RegExp(`\\b${n}\\b`).test(body) || (/^(LATITUDE|LONGITUDE)$/.test(n) && used("weather"))) /* the forecast's own lines need to know where you are */ && nums.findIndex((x) => x[0] === n) === i), code: [...SHARED.filter(([n]) => used(n)).map(([, c]) => c), body].join("\n\n") }; }

// ---- what switches it on: each gives on(t) ----
const flips = (what: string) => `lit = True
was = False
def on(t):
    global lit, was
    now = ${what}
    if now and not was:
        lit = not lit
    was = now
    return lit`;
export const WHEN = acts({
  always: { says: "on whenever it has power", needs: [], code: `def on(t):
    return True` },
  press: { says: "a button", needs: ["press"], code: flips("pressed()") },
  touch: { says: "a touch of a finger", needs: ["touch"], code: flips("touched()") },
  clap: { says: "two claps", needs: ["loud"], nums: [["CLAP", 0.6, "how loud a clap is, 0 to 1"]], code: `lit = True
was = False
first = -9999
def on(t):  # two sharp sounds, a tenth of a second to a second apart
    global lit, was, first
    now = loud() > CLAP
    if now and not was:
        if 100 < t - first < 1000:
            lit = not lit
            first = -9999
        else:
            first = t
    was = now
    return lit` },
  dusk: { says: "the dark", needs: ["lux"], nums: [["DUSK", 15, "lux. Darker than this is dark. A lit room is 100 or more"]], code: `lit = False
def on(t):  # it has to get a good deal lighter again before it goes off, so its own light can't fool it
    global lit
    seen = lux()
    if seen < DUSK:
        lit = True
    elif seen > DUSK * 3:
        lit = False
    return lit` },
  move: { says: "somebody walking past", needs: ["move"], nums: [["STAY", 60, "seconds it stays on after the last movement"]], code: `last = -9999999
def on(t):
    global last
    if moving():
        last = t
    return t - last < STAY * 1000` },
  night: { says: "somebody walking past in the dark", needs: ["move", "lux"], nums: [["STAY", 60, "seconds it stays on after the last movement"], ["DUSK", 15, "lux. Darker than this is dark. A lit room is 100 or more"]], code: `last = -9999999
def on(t):  # once it's on, its own light doesn't count
    global last
    if moving() and (t - last < STAY * 1000 or lux() < DUSK):
        last = t
    return t - last < STAY * 1000` },
  flip: { says: "turning it over", needs: ["tilt"], code: flips("tilt() > 120") },
  shake: { says: "a shake", needs: ["shake"], nums: [["HARD", 2.2, "how hard a shake counts, in g. Lying still is 1"]], code: flips("push() > HARD") },
  near: { says: "a hand or a person close by", needs: ["cm"], nums: [["NEAR", 40, "centimetres. Closer than this counts"], ["STAY", 10, "seconds it stays on afterwards"]], code: `last = -9999999
def on(t):
    global last
    if cm() < NEAR:
        last = t
    return t - last < STAY * 1000` },
  open: { says: "a door, drawer or lid opening", needs: ["open"], code: `def on(t):
    return opened()` },
  hours: { says: "the time of day", needs: [], does: ["clock"], nums: [["FROM", 18, "o'clock it comes on"], ["UNTIL", 23, "o'clock it goes off"]], code: `def on(t):
    hour = now()[0]
    return FROM <= hour < UNTIL if FROM < UNTIL else hour >= FROM or hour < UNTIL` },
  puff: { says: "a button, and a puff of breath to blow it out", needs: ["press", "loud"], nums: [["PUFF", 0.5, "how loud a breath on it is, 0 to 1"]], code: `lit = True
puffed = 0
def on(t):  # a breath roars on for a moment, a clap doesn't
    global lit, puffed
    puffed = puffed + 1 if loud() > PUFF else 0
    if puffed > 6:
        lit = False
    if pressed():
        lit = True
    return lit` },
});

// ---- how the lights look: each gives look(i, t), and ready(t) if something has to be worked out once each time round ----
const SLOW = (s: number): Num => ["SLOW", s, "seconds for one round of the pattern"];
export const LOOK = acts({
  steady: { says: "a steady glow", needs: [], code: `def look(i, t):
    return COLOUR` },
  breathe: { says: "slowly brighter and dimmer, like breathing", needs: [], nums: [SLOW(6)], code: `def look(i, t):
    return dim(COLOUR, 0.55 - 0.45 * math.cos(2 * math.pi * turn(t, SLOW)))` },
  rainbow: { says: "every colour, moving round slowly", needs: [], nums: [SLOW(12)], code: `def look(i, t):
    return wheel(i / COUNT + turn(t, SLOW))` },
  fade: { says: "one colour at a time, fading slowly into the next", needs: [], nums: [SLOW(40)], code: `def look(i, t):
    return wheel(turn(t, SLOW))` },
  chase: { says: "a comet running round with a tail", needs: [], nums: [SLOW(2), ["TAIL", 0.4, "length of its tail, as a share of the lights"]], code: `def look(i, t):
    behind = (turn(t, SLOW) * COUNT - i) % COUNT
    return dim(COLOUR, max(0.02, 1 - behind / (COUNT * TAIL)))` },
  sparkle: { says: "sparkles that come and go like stars", needs: [], code: `glint = [0.0] * COUNT
def ready(t):
    for i in range(COUNT):
        glint[i] *= 0.9
    if random.random() < 0.35:
        glint[random.randrange(COUNT)] = 1.0

def look(i, t):
    return dim(COLOUR, 0.1 + 0.9 * glint[i])` },
  flicker: { says: "flickers like a flame", needs: [], code: `flame = 0.7
def ready(t):
    global flame
    flame += (random.random() - 0.5) * 0.35 + (0.75 - flame) * 0.2
    flame = min(1, max(0.3, flame))

def look(i, t):
    return dim(COLOUR, flame * (1 - 0.3 * random.random()))` },
  blink: { says: "blinks on and off", needs: [], nums: [SLOW(1)], code: `def look(i, t):
    return COLOUR if turn(t, SLOW) < 0.5 else (0, 0, 0)` },
  sound: { says: "dances to music and voices", needs: ["loud"], code: `heard = 0.0
def ready(t):  # jumps up with a sound and sinks back slowly
    global heard
    heard = max(loud(), heard * 0.85)

def look(i, t):  # green, then yellow, then red, the louder it gets
    return wheel(0.33 - 0.33 * i / COUNT) if i < heard * COUNT else dim(COLOUR, 0.05)` },
  stir: { says: "brighter and livelier the more it moves", needs: ["shake"], code: `stir = 0.0
def ready(t):  # 1 g is standing still, and every step or swing is more or less than that
    global stir
    stir = max(min(1, abs(push() - 1) * 1.5), stir * 0.93)

def look(i, t):
    behind = (turn(t, 1.2) * COUNT - i) % COUNT
    return dim(COLOUR, 0.08 + 0.92 * stir * max(0, 1 - behind / (COUNT * (0.3 + stir))))` },
  sunrise: { says: "a slow sunrise, deep red to warm white, to wake up to", needs: [], nums: [["MINUTES", 20, "how long the sunrise takes"]], code: `rose = 0
def ready(t):
    global rose
    if level < 0.03:
        rose = t  # starts again each time it comes on

def look(i, t):
    k = min(1, (t - rose) / (MINUTES * 60000))
    return dim(mix((255, 30, 0), (255, 170, 90), k), 0.05 + 0.95 * k)` },
  warmth: { says: "blue when it's cold, through green, to red when it's hot", needs: ["temp"], nums: [["COLD", 16, "°C that shows blue"], ["HOT", 28, "°C that shows red"]], code: `heat = 0.5
def ready(t):
    global heat
    heat = min(1, max(0, (temp() - COLD) / (HOT - COLD)))

def look(i, t):
    return wheel(0.66 - 0.66 * heat)` },
  picture: { says: "a picture in squares of colour", needs: [], code: `def look(i, t):
    return INKS[PICTURE[i // WIDE][i % WIDE]]` },
});
/** Lights that come on when `when` says so and look the way `look` says. */
export const lights = (title: string, when: Act, look: Act, nums: Num[], count: number, extra: string[] = []): Program => ({ ...lit(title, when, look, nums, count, extra), busy: lit(title, WHEN.always, look, nums, count, extra) });
const lit = (title: string, when: Act, look: Act, nums: Num[], count: number, extra: string[]): Program => program(title, [["COUNT", count, "how many lights there are"], ...nums, ...(when.nums ?? []), ...(look.nums ?? [])], [...extra, when.code, look.code, `level = 0.0
def step(t):
    global level
    level += ((1 if on(t) else 0) - level) * 0.12  # comes up and goes down gently
${/def ready/.test(look.code) ? "    ready(t)\n" : ""}    for i in range(COUNT):
        dot(i, dim(look(i, t), level))
    show()`]);
export const COLOURS = { warm: [255, 150, 60], white: [255, 210, 160], red: [255, 20, 0], amber: [255, 110, 0], green: [30, 255, 60], blue: [20, 70, 255], purple: [150, 30, 255], pink: [255, 40, 120] } as const;

// ---- showing and minding a reading ----
export type Gauge = { /** What reads it: a call, or a sum with one in it. */ fn: string; /** Plain letters only: the chip's built-in ones have no degree sign. */ name: string; unit: string; /** Digits after the point. */ dp: number; /** Ends of the bar. */ span: [number, number]; /** Outside these it speaks up. */ ok: [number, number]; low: string; high: string; good: string; /** Seconds between readings. */ every: number; /** A second thing to show: the words, and what fills them in. */ also?: [string, string]; /** It's a temperature taken inside a case that warms itself. */ self?: boolean };
export type Shows = { screen: boolean; /** It has a web page of its own. */ web?: boolean; /** The screen keeps its picture without power, so it's changed as seldom as possible and the chip dozes in between. */ still?: boolean; bar: boolean; beep: boolean; tell: boolean; log: boolean; count?: number; /** Let the chip doze between readings. */ doze?: boolean };
/** Reads something, shows it with the lowest and highest so far, and speaks up when it leaves the good range. */
export function reading(title: string, g: Gauge, o: Shows): Program {
  const f = `%.${g.dp}f`, mind = o.beep || o.tell, nap = o.still ? "EVERY * 1000" : o.doze && g.every >= 1 ? 1000 : 0, range = `"${f} to ${f}" % (least, most)`, also = g.also ? `"${g.also[0]}" % ${g.also[1]}` : "", say = o.screen ? `
    wipe()
    say(0, NAME)
    big("${f}" % value)
    say(5, ${o.still ? `word(value) + ", " + ${range}` : also ? `(word(value), ${range}, ${also})[t // 3000 % 3]` : `word(value) if t % 6000 < 3000 else ${range}`})
    bar((value - BOTTOM) / (TOP - BOTTOM))
    done()` : "", dots = o.bar ? `
    share = min(1, max(0, (value - BOTTOM) / (TOP - BOTTOM)))
    for i in range(COUNT):
        lit = i <= share * (COUNT - 1)
        dot(i, ((30, 255, 60) if LOW <= value <= HIGH else (255, 40, 0)) if lit else (4, 4, 4))
    show()` : "", web = o.web ? `
    page("%s: ${f}. %s. Between ${f} and ${f} so far." % (NAME, value, word(value), least, most))` : "";
  return { ...program(title, [["NAME", g.name, "what it's called on the screen"], ["EVERY", o.still ? Math.max(300, g.every) : g.every, `seconds between readings${o.still ? ". It's switched off in between" : ""}`], ["LOW", g.ok[0], `${g.unit}. Below this: ${g.low.toLowerCase()}`], ["HIGH", g.ok[1], `${g.unit}. Above this: ${g.high.toLowerCase()}`], ["BOTTOM", g.span[0], "where the bar starts"], ["TOP", g.span[1], "where the bar ends"], ["COUNT", o.count ?? 8, "how many lights are in the bar"], ["WARMTH", 0, "°C its own boards add. Stand it next to a thermometer you trust and put it right"], ["REMIND", 60, "minutes before it speaks up about the same thing again"], ["LOG", 10, "minutes between lines in the log"]], [`value = None
least = most = 0
asked = -9999999
${mind ? "warned = -9999999\n" : ""}${o.log ? "logged = -9999999\n" : ""}def word(v):
    return "${g.low}" if v < LOW else "${g.high}" if v > HIGH else "${g.good}"`, `def step(t):
    global value, least, most, asked${mind ? ", warned" : ""}${o.log ? ", logged" : ""}
    if t - asked >= EVERY * 1000:
        asked = t
        new = ${g.fn}${g.self ? " - WARMTH" : ""}
        if value is None:
            value = least = most = new
        value += (new - value) * 0.5  # evens out the jumps
        least = min(least, value)
        most = max(most, value)${mind ? `
    if LOW <= value <= HIGH:
        warned = -9999999
    elif t - warned > REMIND * 60000:
        warned = t${o.tell ? `
        tell("%s: ${f}. %s" % (NAME, value, word(value)))` : ""}` : ""}${o.beep ? `
    tone(1760 if t - warned < 900 and t % 300 < 150 else 0)  # three short pips` : ""}${o.log ? `
    if t - logged >= LOG * 60000:
        logged = t
        log("${f}" % value)` : ""}${web}${say}${dots}${nap ? `
    return ${o.beep ? `100 if t - warned < 900 else ${nap}` : nap}  # milliseconds until it's worth looking again` : ""}`], 100), ...(nap ? { doze: true } : {}), ...(o.still ? { deep: ["value", "least", "most", "asked", ...(mind ? ["warned"] : []), ...(o.log ? ["logged"] : [])] } : {}) };
}
