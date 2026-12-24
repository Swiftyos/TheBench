// Clocks: big digits, a strip of dots that words run along, a page of letters that spells the time, a ring of sixty lights, or a paper calendar.
import { finding, type Finding } from "../../lab/finding";
import { box, cut, join, put, rod } from "../../machine/solid";
import type { Set } from "../../machine/family";
import { cased, COLOURS, gadget, heard, panel, program, readable, ring, strut, TALL, use, WALL, type Do, type Fit, type Lights, type Num, type Pen, type Program, type Use } from "../electric";
import { make, type Recipe } from "../thing";

type Kind = "digits" | "ticker" | "words" | "ring" | "paper"; const SCREEN: Partial<Record<Kind, string>> = { digits: "digits", ticker: "ticker", paper: "paper" };
/** The page of letters, eight across. Whatever isn't in a word is there to fill it up. The last row is four dots, one for each minute past. */
const PAGE = ["ITKISBMR", "TWENTYGD", "QUARTERH", "FIVELTEN", "HALFWCJV", "PASTGTOK", "ONEKZTWO", "THREEVBN", "FOURFIVE", "SIXSEVEN", "EIGHTTEN", "NINEGRKD", "ELEVENHB", "TWELVEMC", "OCLOCKJW", " . . . ."];
/** A word's row, its first letter and how many it has. */
const spot = (word: string, from = 0): string => { const row = PAGE.findIndex((l, i) => i >= from && l.includes(word)); return `(${row}, ${PAGE[row].indexOf(word)}, ${word.length})`; };
const HOURS = ["TWELVE", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN"].map((w) => spot(w, 6)).join(", ");

const TELLS: Record<"digits" | "ticker" | "words" | "ring" | "paper", string> = {
  digits: `def face(t, hour, minute, second):
    big("%2d:%02d" % (hour if HOURS_24 else (hour - 1) % 12 + 1, minute))`,
  ticker: `def face(t, hour, minute, second):
    big("%d:%02d" % (hour if HOURS_24 else (hour - 1) % 12 + 1, minute))`,
  words: `IT, IS, TWENTY, QUARTER, FIVE, TEN = ${["IT", "IS", "TWENTY", "QUARTER", "FIVE", "TEN"].map((w) => spot(w)).join(", ")}
HALF, PAST, TO, OCLOCK = ${["HALF", "PAST"].map((w) => spot(w)).join(", ")}, (5, 5, 2), ${spot("OCLOCK")}
NAMES = (${HOURS})  # twelve, one, two and so on: row, first letter, how many letters
FIVES = ((OCLOCK,), (FIVE, PAST), (TEN, PAST), (QUARTER, PAST), (TWENTY, PAST), (TWENTY, FIVE, PAST), (HALF, PAST), (TWENTY, FIVE, TO), (TWENTY, TO), (QUARTER, TO), (TEN, TO), (FIVE, TO))
bright = [0.0] * COUNT

def square(row, x):  # which light is behind a letter
    return row * 8 + (7 - x if ZIGZAG and row % 2 else x)

def step(t):
    hour, minute = now()[:2]
    want = [0] * COUNT
    for row, first, n in (IT, IS) + FIVES[minute // 5] + (NAMES[(hour + (1 if minute >= 35 else 0)) % 12],):
        for x in range(first, first + n):
            want[square(row, x)] = 1
    for i in range(minute % 5):  # a dot for every minute over
        want[square(15, 1 + i * 2)] = 1
    for i in range(COUNT):
        bright[i] += (want[i] - bright[i]) * 0.08  # old words fade as new ones come up
        dot(i, dim(COLOUR, bright[i]))
    show()`,
  ring: `def step(t):
    hour, minute, second = now()[:3]
    big_hand = (hour % 12 * 60 + minute) // 12  # it creeps on between the hours
    for i in range(COUNT):
        c = dim(COLOUR, 0.07) if i % 5 == 0 else (0, 0, 0)  # a faint mark at every hour
        if (i - big_hand + 1) % COUNT < 3:
            c = COLOUR
        if i == minute:
            c = MINUTE
        elif i == second:
            c = dim(MINUTE, 0.25)
        dot(i, c)
    show()`,
  paper: `DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
def step(t):
    hour, minute, second, day, date, month = now()
    wipe()
    say(0, DAYS[day - 1])
    big("%d" % date)
    say(5, MONTHS[month - 1])
    done()
    return ((24 - hour) * 60 - minute) * 60000 + 20000  # till just after midnight`,
};
/** An alarm: turn the knob to set it, press the knob to switch it off and on, hit the big button for a few more minutes. */
const WAKE = `alarm = kept("alarm", 420)  # minutes after midnight, so seven o'clock to start with
armed = kept("armed", True)
turned_to = clicks()
fiddled = -9999999
fresh = False
ringing = False
rang_at = 0
nap = last = -1
was = (False, False)
def wake(t, mins):
    global alarm, armed, turned_to, fiddled, fresh, ringing, rang_at, nap, last, was
    moved = clicks() - turned_to
    if moved:
        turned_to += moved
        alarm = (alarm + moved * 5) % 1440
        armed = fresh = True
        fiddled = t
    for due in (alarm, nap):  # it has come round since the last look
        if armed and last >= 0 and due >= 0 and (mins - due) % 1440 < (mins - last) % 1440:
            ringing = True
            rang_at = t
    last = mins
    knob, button = pushed(), pressed()
    if button and not was[1] and ringing:
        ringing = False
        nap = (mins + SNOOZE) % 1440
    if knob and not was[0]:
        if ringing:
            ringing = False
        else:
            armed = not armed
            fresh = True
            fiddled = t
        nap = -1
    was = (knob, button)
    if t - rang_at > 600000:
        ringing = False  # nobody's in
    if fresh and t - fiddled > 3000:  # it remembers through a power cut
        fresh = False
        keep("alarm", alarm)
        keep("armed", armed)
    tone(988 if ringing and t % 1000 < 500 and t % 125 < 70 else 0)`;
const SAID = `heard_last = ""
came = -9999999
def rolling(t):  # a message from your phone goes by twice. True while it does
    global heard_last, came
    words = inbox()
    if words and words != heard_last:
        heard_last = words
        came = t
    along = (t - came) // 40  # one dot every 40 ms
    whole = 32 + 8 * len(heard_last)
    if along < whole * 2:
        roll(heard_last, 32 - along % whole)
        return True
    return False`;
const showing = (wakes: boolean, extra: string): string => `def step(t):
    hour, minute, second = now()[:3]${wakes ? "\n    wake(t, hour * 60 + minute)" : ""}
    wipe()
    ${[...(extra === "messages" ? ["if rolling(t):\n        pass"] : []), ...(wakes ? [`if t - fiddled < 3000:\n        big("%d:%02d" % (alarm // 60, alarm % 60) if armed else "oFF")`] : []), ...(extra === "temp" ? [`if second % 15 < 4:\n        big("%.1f" % temp())`] : [])].map((s, i) => (i ? `    el${s}` : s)).join("\n")}${extra !== "none" || wakes ? "\n    else:\n        face(t, hour, minute, second)" : "face(t, hour, minute, second)"}
    done()`;

export const clock: Recipe = {
  id: "clock", name: "Clock", how: ["gadget"], what: "a clock: digital desk or alarm clock, a scrolling dot-matrix clock, a word clock that spells the time, a ring of lights that tells the time, or an e-paper calendar",
  like: "clock digital clock alarm clock bedside clock desk clock wall clock word clock led clock ring clock matrix clock scrolling ticker message display dot matrix sign text calendar date time e-paper e-ink nixie binary neopixel clock wake up snooze", not: /o'?clockwork|pendulum|cuckoo|sundial|gear|nixie|high voltage|countdown|kitchen timer|stop ?watch|egg timer|water clock/,
  hears: [[/word|letters|spell|qlock/, { kind: "words" }], [/ticker|scroll|matrix|message|headline|news|tweet|stock|sign\b/, { kind: "ticker" }], [/message|headline|news|tweet|stock|from my phone/, { extra: "messages" }], [/ring|circle|circular|neopixel|round/, { kind: "ring" }], [/calendar|\bdate\b|e-?paper|e-?ink/, { kind: "paper" }], [/alarm|wake|bedside|snooze/, { wakes: "yes" }], [/temperature|thermometer/, { extra: "temp" }], [/wall|hang/, { lives: "wall" }], [/battery|portable|travel/, { power: "battery" }], [/\bred\b/, { colour: "red" }], [/\bblue\b/, { colour: "blue" }], [/\bgreen\b/, { colour: "green" }], [/\bpurple|violet/, { colour: "purple" }]],
  slots: [
    { id: "kind", name: "Kind", says: "how it shows the time", pick: { digits: "four bright red digits", ticker: "a long strip of red dots, for the time and words that run past", words: "a page of letters that lights up the time in words", ring: "a ring of sixty lights: hour, minute and second hands made of light", paper: "a paper-like calendar with the day and date, for months on a battery" }, usual: "digits" },
    { id: "lives", name: "Lives", says: "where it's kept", pick: { desk: "stands on a desk or by the bed", wall: "hangs on a wall" }, usual: "desk", can: (v) => (v.kind === "ring" ? ["wall"] : ["desk", "wall"]) },
    { id: "wakes", name: "Alarm", says: "whether it wakes you", pick: { no: "it only tells the time", yes: "it wakes you, with a knob to set it and a big button for a few more minutes" }, usual: "no", can: (v) => (v.kind === "digits" || v.kind === "ticker" ? ["no", "yes"] : ["no"]) },
    { id: "extra", name: "Also shows", says: "what else it shows", pick: { none: "nothing else", temp: "the temperature of the room now and then", messages: "messages you send it from your phone, running past" }, usual: "none", can: (v) => (v.kind === "ticker" ? ["none", "temp", "messages"] : v.kind === "digits" ? ["none", "temp"] : ["none"]) },
    { id: "colour", name: "Colour", says: "the colour of its light", pick: { display: "whatever its display comes in", warm: "warm white", white: "soft white", red: "red, the easiest to sleep beside", green: "green", blue: "blue", purple: "purple" }, usual: "display", can: (v) => (v.kind === "words" || v.kind === "ring" ? ["warm", "white", "red", "green", "blue", "purple"] : ["display"]) },
    { id: "power", name: "Power", says: "what it runs on", pick: { usb: "a phone charger", battery: "a battery it charges by USB" }, usual: "usb", can: (v) => (v.kind === "paper" ? ["battery"] : v.kind === "digits" ? ["usb", "battery"] : ["usb"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, wall = v.lives === "wall", wakes = v.wakes === "yes", extra = String(v.extra), screen = SCREEN[kind], tone = COLOURS[v.colour as keyof typeof COLOURS] ?? COLOURS.red, k = make("clock", { digits: "Desk clock", ticker: "Dot clock", words: "Word clock", ring: "Ring clock", paper: "Paper calendar" }[kind], look), l: Lights | null = kind === "words" ? panel(8, 16, 10, 16) : kind === "ring" ? ring(60) : null;
    const uses: Use[] = [...(screen ? [use(screen, "Display")] : []), ...(wakes ? [use("arcade", "Snooze button"), use("knob", "Alarm knob"), use("beeper", "Beeper")] : []), ...(extra === "temp" ? [use("sht31", "Climate sensor")] : [])];
    const nums: Num[] = [["HOURS_24", 1, "1 for 14:30, 0 for 2:30"], ["SNOOZE", 9, "minutes more after the big button"], ["COUNT", l?.n ?? 0, "how many lights there are"], ["COLOUR", [...tone], "red, green and blue, 0 to 255"], ["MINUTE", kind === "ring" && v.colour === "white" ? [30, 90, 255] : [255, 235, 200], "colour of the minute hand"], ["ZIGZAG", 1, "1 if every other row of the panel runs backwards, as most do. 0 if odd rows come out the wrong way round"]];
    const own = kind === "words" || kind === "ring" || kind === "paper", prog: Program = { ...program(k.m.name, nums, own ? [TELLS[kind]] : [...(wakes ? [WAKE] : []), ...(extra === "messages" ? [SAID] : []), TELLS[kind], showing(wakes, extra)], kind === "ticker" ? 20 : 50), ...(kind === "paper" ? { doze: true, deep: [] } : {}) };
    const dawn: Do = { id: "dawn", name: "Skip to the alarm", says: "skip to seven in the morning", *go(_, s, st) { const m = Math.floor(st.clock / 60) % 1440; st.clock += ((419 - m + 1440) % 1440) * 60 + 58 - (st.clock % 60); const t = s.w.t; while (s.w.t - t < 7) yield "Seven o'clock"; } };
    const g = gadget(k, { uses, lights: l ? [l] : [], feed: v.power === "battery" ? "cell" : "usb", can: ["wifi"], prog, most: kind === "words" ? 0.6 : 0.35, hours: v.power !== "battery" ? undefined : kind === "paper" ? 24 * 90 : 12, about: "It sets itself by the internet, summer time and all", pokes: wakes ? [dawn] : [], first: wakes ? ["dawn", "press"] : extra === "messages" ? ["write"] : [], ...(kind === "paper" ? { haste: 7200 } : {}) });
    // ---- the box ----
    const T = 1.5, glass: Fit[] = kind === "words" ? [{ as: "Lights", seat: { w: 98, h: 178, deep: 12, proud: 0, hole: join(box(90.5, 170.5, 3.4), box(82, 162, 20)), rim: cut(box(97, 177, 2.4, [0, 0, -WALL - 1]), box(82, 162, 20)) }, buy: { ...l!.module.buy, fix: "hot glue round its edge, onto the light grid" }, wires: 3, sunk: 11.5 }] : kind === "ring" ? [{ as: "Lights", seat: { w: 160, h: 160, deep: 6, proud: 0, fix: "six dabs of hot glue", hole: join(...l!.spots.map(([x, y]) => rod(2.4, 14, "z", [x, y, 0], 20))) }, buy: l!.module.buy, wires: 3, sunk: WALL + 4.4, round: true }] : [];
    const c = cased(k, g.p, { hold: wall ? "wall" : "desk", round: kind === "ring", rows: glass.length ? [glass] : [["Display"]], panel: kind === "digits" || kind === "ticker" || kind === "ring" ? "#1c1b1a" : undefined, r: kind === "words" ? 5 : 8, port: wall ? "down" : "right", tilt: kind === "words" ? 8 : 12, propped: kind === "words", sides: wakes ? [{ as: "Snooze button", side: "up" }, { as: "Alarm knob", side: "left" }] : [], least: kind === "digits" ? [96, 0] : [0, 0], name: "Case" });
    const [x, y] = c.spots.Lights ?? [0, 0]; if (kind === "words") {
      k.made(c.link, "letters", "Letter sheet", box(90, 170, T, [x, y, -0.1 - T / 2]), "acrylic", { color: "#141516", size: `90 × 170 × ${T} mm`, note: "Black acrylic with the letters cut right through by a laser, or clear acrylic with a black vinyl stencil on it. Paper behind it softens the light", fix: "a thin line of silicone on the ledge, flush with the front" }).bits[0].shine = "glass";
      const walls = [...Array.from({ length: 9 }, (_, i) => box(0.9, 161, 7, [(i - 4) * 10, 0, 0])), ...Array.from({ length: 17 }, (_, i) => box(81, 0.9, 7, [0, (i - 8) * 10, 0]))]; k.made(c.link, "baffle", "Light grid", put(join(...walls), [x, y, -5.15]), "pla", { color: "#1b1c1e", size: "81 × 161 × 7 mm", note: "Black, so one letter's light doesn't spill into the next", fix: "tape to the letter sheet, a square round every letter" }); k.screen("face", c.link, [x, y, -0.06], [0, 0, 0], 89.6, 169.6, 700, "#101112"); if (!wall) strut(k, c);
      k.m.flats = [{ id: "letters", name: "Letter sheet", mat: "acrylic", n: 1, line: [[-45, -85], [45, -85], [45, 85], [-45, 85]], says: `Cut the letters 7 mm tall, 10 mm apart each way, sixteen rows of eight: ${PAGE.slice(0, 15).join(", ")}, then four 3 mm dots. Leave little bridges in the letters with an island: A, B, D, O, P, Q, R.` } as never];
    }
    if (kind === "ring") k.made(c.link, "diffuser", "Clear ring with sixty pegs", put(cut(rod(79, 1.2, "z", [0, 0, 0], 96), rod(72, 6, "z", [0, 0, 0], 96)), [x, y, -WALL - 0.65]), "petg", { color: "#8f9290", size: "⌀158 × 3.6 mm", note: "Clear filament. A peg fills each hole and carries the light out to the front", fix: "a push through the holes, and three dabs of glue", more: l!.spots.map(([a, b], i) => ({ s: rod(2.2, WALL + 0.3, "z", [x + a, y + b, -WALL / 2 - 0.05], 20), c: "#7d807e", shine: "glow" as const, lamp: `dot${i}` })) });
    // ---- how well it does it ----
    const drift = 40e-6 * 40000, finds: Finding[] = [readable(kind === "words" ? 7 : kind === "ring" ? 12 : TALL[screen!], { digits: 2, ticker: 3, words: 1.2, ring: 2, paper: 2 }[kind]), finding({ id: "true", name: "How true it keeps", value: drift, limit: 30, unit: "s", better: "less", says: "It's never more than about 2 seconds out.", how: "Its crystal is good to 40 parts in a million, and it asks the internet for the time every 11 hours", source: "Nominal crystal, XIAO and Pico boards", sums: [["Between one setting and the next", "40,000 s"], ["Out by", `${drift.toFixed(1)} s`]] })]; if (wakes) finds.push(heard("beeper", 0.8, 55, "a sleeper's breathing"));
    k.note("ok", "Setting it", "It sets itself over your Wi-Fi. Put your hours ahead of London in HOURS near the top of the program, and it changes for summer time by itself."); if (extra === "messages") k.note("ok", "Sending it words", "Install the free ntfy app, make up a long, odd topic name and put the same name in the program. Anything you send to that topic runs along the clock, and anybody who guesses the name can write to it too."); if (kind === "paper") k.note("ok", "The screen blinks", "Paper screens flash black and white when they change. This one only changes at midnight.");
    return g.done({ boxes: [c], finds, glass: kind === "words" ? [{ name: "face", draw: letters }] : undefined, ...(wall ? { held: true } : {}), use: `${wall ? "Hang it at eye height" : "Stand it where you'll see it"}, inside the reach of your Wi-Fi.${wakes ? " Turn the knob to set the alarm, and press the knob to switch it on or off. The big button gives you nine more minutes." : ""}`, from: [1, -0.6, 0.35], far: 0.9 });
  },
  ready: [{ ask: "A bedside alarm clock with big red numbers and a snooze button", name: "Bedside alarm clock", blurb: "Red digits, a knob to set the alarm, and a big button for nine more minutes.", set: { kind: "digits", lives: "desk", wakes: "yes", extra: "none", colour: "display", power: "usb" }, look: { color: "#e8e1cd", accent: "#ff501d", label: "MORNING" } }],
};
/** The page of letters, each as bright as the light behind it. Every other row of a panel runs backwards. */
const letters = (c: Pen, w: number, h: number, on: number[][]) => {
  c.fillStyle = "#101112"; c.fillRect(0, 0, w, h); const u = h / 169.6; c.font = `700 ${8.4 * u}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
  PAGE.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === " ") return; const q = on[j * 8 + (j % 2 ? 7 - i : i)] ?? [0, 0, 0], top = Math.max(...q) / 255, x = w / 2 + (i - 3.5) * 10 * u, y = h / 2 + (j - 7.5) * 10 * u; c.fillStyle = top < 0.03 ? "#26282a" : `rgb(${q.map((s) => Math.round(Math.min(255, 38 + 217 * (s / 255) ** 0.5))).join(",")})`; if (ch === ".") { c.beginPath(); c.arc(x, y, 1.6 * u, 0, 7); c.fill(); } else c.fillText(ch, x, y); }));
};
