// Pairs of things that talk to each other, and a box that shows what you send it: lamps that glow when somebody far away touches theirs, call boxes, a Morse telegraph, and pagers that need no phone and no internet.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { ball, box, cone, cut, join, plate, put, rod, spin, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { bright, cased, COLOURS, DOTS, gadget, heard, hold, lead, lumens, program, pushButton, readable, ring, ringed, ringIn, SERVO_OUT, SHELF, TALL, use, WALL, type Block, type CaseAsk, type Do, type Fit, type Lights, type Mark, type Num, type Program, type Use } from "../electric";
import { lettered } from "../letters";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, min, sin, cos, PI } = Math, RAD = PI / 180, TAU = PI * 2, INKY = "#1f2023", IVORY = "#f4f1e6", BRASS = "#c9a24a";
type Kind = "lamps" | "box" | "call" | "morse" | "pager";
const MORSE = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----" };

const DOES: Record<Kind, (o: { count: number; tone: number[] }) => { nums: Num[]; code: string; every: number }> = {
  lamps: ({ count, tone }) => ({ every: 40, nums: [["MINUTES", 20, "how long it glows after the other one's touched"], ["COUNT", count, "how many lights there are"], ["COLOUR", tone, "red, green and blue, 0 to 255"]], code: `lit_until, touched_at, was = 0, -9999, False
def step(t):
    global lit_until, touched_at, was
    now_down = touched()
    if now_down and not was:
        touched_at, lit_until = t, 0  # a touch says hello, and puts your own out
        send("hello")
    was = now_down
    if mail():
        lit_until = t + MINUTES * 60000
    share = 0
    if t < lit_until:  # fades up, breathes, and fades away at the end
        share = min(1, (lit_until - t) / 5000) * (0.8 + 0.2 * math.sin(t / 900))
    elif t - touched_at < 1500:
        share = 0.35 * math.sin(math.pi * (t - touched_at) / 1500)
    for i in range(COUNT):
        dot(i, dim(COLOUR, share))
    show()` }),
  box: () => ({ every: 40, nums: [["WIDE", 16, "letters in a line of the screen"], ["LINES", 5, "lines on the screen"], ["WAVES", 25, "degrees the heart swings each way"]], code: `words, unread = "No news yet", False
def lines_of(text):  # breaks it between words
    out = [""]
    for word in text.split(" "):
        if len(out[-1]) + len(word) + 1 > WIDE and out[-1]:
            out.append("")
        out[-1] = (out[-1] + " " + word) if out[-1] else word[:WIDE]
    return out[:LINES]
def step(t):
    global words, unread
    new = mail()
    if new:
        words, unread = new, True
    if pressed() and unread:  # seen. This tells whoever sent it
        unread = False
        send("Read: " + words)
    swing(90 + (WAVES * math.sin(t / 220) if unread else 0))
    wipe()
    if unread or words != "No news yet":
        for i, line_now in enumerate(lines_of(words)):
            say(i, line_now)
    else:
        say(2, words)
    done()` }),
  call: ({ tone }) => ({ every: 40, nums: [["GIVES_UP", 120, "seconds it rings before it gives up"], ["COUNT", 24, "how many lights there are"], ["COLOUR", tone, "red, green and blue while it rings"]], code: `rung_at, asked_at, answered_at, was = -1, -1, -99999, False
def step(t):
    global rung_at, asked_at, answered_at, was
    words = mail()
    if words == "call":
        rung_at = t
    elif words == "coming":
        asked_at, answered_at = -1, t
    elif words == "never mind":
        rung_at = -1
    now_down = pressed()
    if now_down and not was:
        if rung_at >= 0:  # the other one's calling: say you're coming
            rung_at = -1
            send("coming")
        elif asked_at >= 0:  # a second press takes it back
            asked_at = -1
            send("never mind")
        else:
            asked_at = t
            send("call")
    was = now_down
    if rung_at >= 0 and t - rung_at > GIVES_UP * 1000:
        rung_at = -1
    if asked_at >= 0 and t - asked_at > GIVES_UP * 1000:
        asked_at = -1
    beat_now = (t - rung_at) % 1200
    tone((1900 if beat_now % 300 < 150 else 1500) if rung_at >= 0 and beat_now < 600 else 0)
    for i in range(COUNT):
        if rung_at >= 0:  # calling you
            c = COLOUR if (i + t // 80) % 12 < 6 else (0, 0, 0)
        elif t - answered_at < 6000:  # they're coming
            c = (0, 200, 60)
        elif asked_at >= 0:  # waiting for them
            c = dim((255, 255, 255), 0.5 if (i - t // 90) % COUNT < 4 else 0.02)
        else:
            c = (0, 0, 0)
        dot(i, c)
    show()` }),
  morse: () => ({ every: 10, nums: [["UNIT", 120, "milliseconds in a dot. A dash is three. 120 is a beginner's ten words a minute"], ["PITCH", 650, "hertz"], ["SENDS", 3, "seconds of quiet before what you've keyed goes off to the other one"]], code: `LETTERS = {${Object.entries(MORSE).map(([k, v]) => `"${v}": "${k}"`).join(", ")}}
CODES = {}
for code_now in LETTERS:
    CODES[LETTERS[code_now]] = code_now
marks, text, was, changed_at, theirs = "", "", False, 0, ""
queue, next_at, sounding = [], 0, False
def step(t):
    global marks, text, was, changed_at, theirs, next_at, sounding
    now_down = pressed()
    long_ago = t - changed_at
    if now_down != was and long_ago > 15:  # contacts chatter for a few milliseconds
        if was:
            marks += "." if long_ago < 2 * UNIT else "-"
        was, changed_at, long_ago = now_down, t, 0
    if not now_down:
        if marks and long_ago > 3 * UNIT:
            text += LETTERS.get(marks, "?")
            marks = ""
        if text and text[-1] != " " and long_ago > 7 * UNIT:
            text += " "
        if text and long_ago > SENDS * 1000:
            send(text.strip())
            text = ""
    words = mail()
    if words:
        theirs = words[:32]
        for letter in theirs.upper():  # sounds and gaps, and how many units each one lasts
            for mark in CODES.get(letter, ""):
                queue.append((True, 1 if mark == "." else 3))
                queue.append((False, 1))
            queue.append((False, 4 if letter == " " else 2))
    if t >= next_at:
        sounding = False
        if queue:
            sounding, units = queue.pop(0)
            next_at = t + units * UNIT
    tone(PITCH if now_down or sounding else 0)
    wipe()
    say(0, "You: " + (text + marks)[-11:])
    say(2, "Them:")
    say(3, theirs[:16])
    say(4, theirs[16:])
    done()` }),
  pager: () => ({ every: 40, nums: [["SAYS", ["On my way", "Where are you?", "Yes", "No", "Wait for me", "Come back", "Food is ready", "Call me", "Good night", "I need help"], "what you can send. Change them to what you really say, 16 letters each at most"], ["RINGS", 3, "how many times it beeps when one comes in"]], code: `which, last, was, news, came_at, went_at = 0, None, False, "", -99999, -99999
def step(t):
    global which, last, was, news, came_at, went_at
    if last is None:
        last = clicks()
    which = (which + clicks() - last) % len(SAYS)
    last = clicks()
    now_down = pressed()
    if now_down and not was:
        if t - came_at < 60000 and news:  # the first press just puts the message away
            news = ""
        else:
            send(SAYS[which])
            went_at = t
    was = now_down
    words = mail()
    if words:
        news, came_at = words, t
    ringing = news and t - came_at < RINGS * 400 and (t - came_at) % 400 < 180
    tone(2300 if ringing else 0)
    wipe()
    say(0, "From them:" if news else "Turn, then press")
    say(1, news[:16] if news else "")
    say(3, "Sent" if t - went_at < 2000 else "To send:")
    say(4, "> " + SAYS[which][:14])
    done()` }),
};

// ---- parts of its own ----
/** A radio aerial that screws on through the top of the case. */
const aerial = (k: Thing): Block => ({ id: "aerial", w: 13, h: 15, tall: 13, half: 6.2, side: "up", build: ({ z, wall }) => { const w = wall(6.2, z + 7, rod(3.3, 16, "z")); k.buy(0, { ...part("aerial-868", "Stubby aerial, 868/915 MHz, with an SMA lead", 0.012, 4, [bit(join(rod(4, 9, "z", [0, 0, 5]), cone(4.4, 3.4, 38, "z", [0, 0, 28.5]), ball(3.4, [0, 0, 47.5])), "#232427", "rubber"), metal(join(rod(3.1, 11, "z", [0, 0, -4.5]), cut(rod(4.6, 2, "z", [0, 0, -WALL - 1.1], 6), rod(3, 9))), BRASS)], { size: "51 mm tall, for the radio's own band", search: "868MHz SMA stubby antenna with u.FL pigtail" }), fix: "its own nut, and its little lead clips onto the radio" }, w.c, w.turn); return { side: w.cuts }; } });
/** A telegraph key, as sold for practice: a lever on two posts, with a knob to press. */
const straightKey = (): Bought => part("morse-key", "Morse key, straight type", 0.32, 16, [bit(box(110, 58, 12, [0, 0, 6], 3), "#5b3a24"), metal(join(...[-1, 1].map((s) => join(box(8, 5, 22, [-6, s * 9, 23]), rod(2.6, 7, "y", [-6, s * 13, 28])))), BRASS), metal(join(box(96, 9, 5, [-2, 0, 28.5], 0.6), rod(4.5, 9, "z", [-46, 0, 24]), rod(2.4, 14, "z", [20, 0, 20]), rod(5, 3, "z", [20, 0, 13.5]), rod(3, 16, "z", [-46, 0, 18])), BRASS), bit(join(rod(14, 3.4, "z", [44, 0, 33.4], 40), cone(6, 9, 6, "z", [44, 0, 38]), ball(9.4, [44, 0, 43], [1, 1, 0.6])), "#1b1c1e")], { size: "110 × 58 × 50 mm", search: "Morse code practice straight key" });
/** A round white shade that sits over the lights. */
const shade = (r: number, h: number, t: number): Solid => { const n = 14, out: V2[] = [[r, 0], [r, h - r * 0.72], ...Array.from({ length: n }, (_, i): V2 => { const a = ((i + 1) / n) * 90 * RAD; return [r * cos(a), h - r * 0.72 + r * 0.72 * sin(a)]; })], k = (r - t) / r, inn = out.slice().reverse().map(([x, y]): V2 => [x * k, y - (y > h - r * 0.72 ? t * ((y - h + r * 0.72) / (r * 0.72)) : 0)]); return spin([...out, ...inn], [0, 0, 0], "z", 64); };
const HEART = (w: number): V2[] => Array.from({ length: 56 }, (_, i): V2 => { const a = (i / 56) * TAU; return [(-16 * sin(a) ** 3 * w) / 32, ((13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a) + 2.5) * w) / 32]; });

const TITLE: Record<Kind, string> = { lamps: "Pair of touch lamps", box: "Message box", call: "Pair of call boxes", morse: "Pair of telegraphs", pager: "Pair of pagers" }, TONES = { warm: COLOURS.warm, pink: COLOURS.pink, blue: COLOURS.blue, green: COLOURS.green, purple: COLOURS.purple };
export const messenger: Recipe = {
  id: "messenger", name: "Messengers", how: ["gadget"], what: "things that let two people reach each other: a pair of lamps where touching one lights the other, a box that shows messages sent from a phone, call boxes to ring somebody in another room, a Morse code telegraph, or pocket radio pagers that need no internet",
  like: "messenger friendship lamp long distance lamp touch lamp pair pair of lamps love box message box call button nurse call assistance button intercom two-way communicator walkie-talkie text messenger pager lora radio messenger meshtastic telegraph morse code key morse trainer", not: /notification|reminder|door ?bell|mute|video call|voice|talk through|answering machine|alarm/,
  hears: [[/lamps?\b|glow|touch(es|ed|ing)?\b|friendship|long.?distance|far away/, { kind: "lamps" }], [/box .*(message|note|word)|love ?box|message (box|display|board)|shows? (messages|texts|notes)|from my phone/, { kind: "box" }], [/call|ring (me|her|him|for)|bell|need(s)? help|elderly|grandm|grandad|disab|wheelchair|another room|bedridden|intercom|dinner'?s ready/, { kind: "call" }], [/morse|telegraph|dots and dashes/, { kind: "morse" }], [/lora|pager|walkie|off.?grid|no (phone|internet|signal|wi-?fi)|without (a phone|phones|internet|wi-?fi|signal)|hik(e|ing)|camp|mesh/, { kind: "pager" }], [/lora|radio|off.?grid|without (the )?(internet|wi-?fi)|no (internet|wi-?fi)/, { over: "radio" }], [/\bpink\b/, { colour: "pink" }], [/\bblue\b/, { colour: "blue" }], [/\bgreen\b/, { colour: "green" }], [/purple/, { colour: "purple" }], [/battery|portable|pocket/, { power: "battery" }]],
  slots: [
    { id: "kind", name: "Kind", says: "how they talk", pick: { lamps: "two lamps: touch one and the other glows, however far away", box: "a box with a screen and a heart that waves when you send it a message from your phone", call: "two call boxes: press one and the other rings till somebody answers", morse: "two telegraphs with real Morse keys, which turn dots and dashes into letters", pager: "two pocket pagers that send short messages by radio, with no phones and no internet" }, usual: "lamps" },
    { id: "over", name: "By way of", says: "how the messages travel", pick: { wifi: "Wi-Fi and the internet, to anywhere", radio: "their own radio, a few hundred metres or more, with no internet" }, usual: "wifi", can: (v) => (v.kind === "pager" ? ["radio"] : v.kind === "box" ? ["wifi"] : ["wifi", "radio"]) },
    { id: "colour", name: "Colour", says: "the colour of the light", pick: { warm: "warm white", pink: "pink", blue: "blue", green: "green", purple: "purple" }, usual: "warm" },
    { id: "power", name: "Power", says: "what they run on", pick: { usb: "a phone charger each", battery: "a battery each, charged by USB" }, usual: "usb", can: (v) => (v.kind === "pager" ? ["battery"] : ["usb", "battery"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, radio = v.over === "radio", accent = look.accent, tone: number[] = [...TONES[v.colour as keyof typeof TONES]], k = make("messenger", TITLE[kind], look), l: Lights | null = kind === "lamps" ? ring(24) : kind === "call" ? DOTS : null, did = DOES[kind]({ count: l?.n ?? 0, tone }), prog: Program = program(k.m.name, did.nums, [did.code], did.every), dome = pushButton(45, accent, 4, { name: "45 mm dome arcade button", dome: true }), air: Use[] = radio ? [use("lora", "Radio")] : [];
    const uses: Record<Kind, Use[]> = { lamps: [use("touch", "Touch pad")], box: [use("oled13", "Screen"), { m: SERVO_OUT, as: "Heart" }, use("button", "Seen it")], call: [{ m: { ...SHELF.arcade, buy: dome.buy, seat: dome.seat }, as: "Button" }, use("speaker", "Speaker")], morse: [{ m: { ...SHELF.push, buy: straightKey(), seat: undefined, out: true }, as: "Key" }, use("oled13", "Screen"), use("beeper", "Beeper")], pager: [use("oled13", "Screen"), use("knob", "Knob"), use("beeper", "Beeper")] }, both = kind !== "box", apart: Vec = { lamps: [0, 176, 0], call: [0, 190, 0], morse: [0, 290, 0], pager: [0, 120, 0], box: [0, 0, 0] }[kind] as Vec;
    const keyed: Do = { id: "sos", name: "Tap out SOS", says: "tap out SOS", *go(w, s) { for (const n of [1, 1, 1, 3, 3, 3, 1, 1, 1].map((n, i) => [n, i % 3 === 2 ? 4 : 1])) { w.press[0] = true; yield* hold(s, 0.12 * n[0], "Keying"); w.press[0] = false; yield* hold(s, 0.12 * n[1], "Keying"); } yield* hold(s, 9, "Off it goes"); } };
    const g = gadget(k, { uses: [...uses[kind], ...air], lights: l ? [l] : [], feed: v.power === "battery" ? "cell" : "usb", can: radio ? [] : ["wifi"], prog, most: 0.5, hours: v.power === "battery" ? (kind === "pager" ? 12 : 10) : undefined, about: { lamps: "Touch one, and the other glows", box: "It shows what you send to its topic, and waves till it's read", call: "Press one, and the other rings", morse: "It sends what you key, a word or two at a time", pager: "Turn the knob to a message and press to send it" }[kind], first: { lamps: ["touch"], box: ["write"], call: ["press"], morse: ["sos"], pager: ["turn", "press"] }[kind], pokes: kind === "morse" ? [keyed] : [], mail: ["Thinking of you", "Back by seven, love you"], ...(kind === "lamps" ? { lamps: [{ name: "dot", n: 24 }, { name: "shade", n: 1 }] } : {}), ...(both ? { pair: apart } : {}) });
    // ---- the box ----
    const words: Fit = { as: "Words", seat: { w: 62, h: 12, deep: 0, proud: 0 }, wires: 0 }, rows: Record<Kind, CaseAsk["rows"]> = { lamps: [[{ as: "Lights", seat: { w: 68, h: 68, deep: 5, proud: 0, /* a ring of light, and four thin ribs between the LEDs that hold its middle */ hole: cut(rod(33.6, 14, "z", [0, 0, 0], 72), rod(25.4, 20, "z", [0, 0, 0], 72), ...[7.5, 97.5].map((a) => put(box(80, 2.4, 20), [0, 0, 0], [0, 0, a]))), fix: "four dabs of hot glue" }, buy: l?.module.buy, wires: 3, sunk: WALL + 1.6, round: true }]], box: [["Heart", { ...words, as: "Room", seat: { ...words.seat, w: 7 } }], ["Screen"], [words]], call: [["Speaker"], [ringed("Button", dome)], [words]], morse: [["Screen"], [words]], pager: [["Screen"], ["Knob"]] };
    const named = (look.label && look.label !== "TEST" ? look.label : { call: "CALL", morse: "TELEGRAPH", lamps: "", box: "FOR YOU", pager: "" }[kind]).toUpperCase(), sign = (w: string, at: V2, h: number, wide: number): Mark[] => (w ? [{ c: IVORY, s: (t) => put(lettered(w, h, t, { stroke: h * 0.2, wide }).solid!, [at[0], at[1], 0]) }] : []);
    const sides: CaseAsk["sides"] = [...(kind === "lamps" ? [{ as: "Touch pad", side: "down" as const }] : []), ...(kind === "box" ? [{ as: "Seen it", side: "up" as const }] : []), ...(["morse", "pager"].includes(kind) ? [{ as: "Beeper", side: "right" as const }] : [])], round = kind === "lamps", hand = kind === "pager";
    const c = cased(k, g.p, { hold: round ? "flat" : hand ? "hand" : "desk", round, rows: rows[kind], sides, port: round ? "up" : hand ? "down" : "left", r: hand ? 9 : 10, ...(round || kind === "box" ? {} : { panel: INKY }), tilt: { lamps: 0, box: 10, call: 24, morse: 18, pager: 0 }[kind], least: { lamps: [98, 98], box: [84, 96], call: [92, 114], morse: [92, 72], pager: [58, 84] }[kind] as [number, number], ...(radio ? { also: [aerial(k)] } : {}), ...(kind === "morse" ? { exits: { Key: "right" as const } } : {}), mat: "pla",
      marks: ({ spots }) => (kind === "call" ? sign(named, spots.Words, 8, 74) : kind === "morse" ? sign(named, [spots.Words[0], spots.Words[1] - 3], 6, 62) : kind === "box" ? [{ c: accent, s: (t) => put(lettered(named, 7, t, { stroke: 1.4, wide: 64 }).solid!, [...spots.Words, 0] as Vec) }] : []) });
    if (kind === "call") ringIn(k, c, "Button");
    if (kind === "lamps") { const r = c.W / 2 - 7, h = 118; k.made(c.link, "shade", "Shade", shade(r, h, 1.2), "petg", { color: "#f6f4ee", size: `⌀${R(r * 2)} × ${h} mm`, note: "White or clear PETG, one wall 1.2 mm thick, no infill. Print it standing on its open end", fix: "four dabs of silicone round its foot" }).bits.forEach((b) => { b.shine = "glow"; b.lamp = "shade0"; }); }
    if (kind === "box") { const [x, y] = c.spots.Heart, f = k.link("heart", { on: c.link, joint: "hinge", axis: [0, 0, 1], at: [x + 5.5, y, 0], lo: -0.8, hi: 0.8, damping: 0.002, friction: 0.002 }); k.made(f, "heart", "Heart", cut(join(plate(HEART(46), 3.2, [], [0, 0, 10.6]), rod(5.4, 3.4, "z", [0, 0, 9.3], 32)), rod(2.5, 4.4, "z", [0, 0, 7.6], 20)), "pla", { color: accent, size: "46 × 42 × 6 mm", note: "Print it face down", fix: "over the servo's shaft, with its little screw and a drop of superglue on its arm" }); k.servo("heart", f, { stall: 0.17, top: 8 }); }
    if (kind === "morse") { const y = c.W / 2 + 72, at: Vec = [26, y, 0]; k.buy(k.root, { ...straightKey(), fix: "it's heavy enough to stay put" }, at); const e = c.exits.Key; lead(k, "Two-core wire, 300 mm", [[e.at[0] - e.d[0] * 9, e.at[1] - e.d[1] * 9, e.at[2]], [e.at[0], e.at[1] + 11, e.at[2]], [e.at[0] - 8, e.at[1] + 22, 4], [-44, y - 22, 3], [-48, y, 9]], 1.7, "#3a3b3e", { fix: "a knot inside the wall, and its two ends under the key's screws" }); }
    // ---- how well it does it ----
    const finds: Finding[] = []; if (kind === "lamps") finds.push(bright(lumens(24, 0.5 * (tone[0] + tone[1] + tone[2]) / 765, tone as Vec), "mood", 0.55)); if (kind === "call") finds.push(heard("speaker", 6, 60, "a kitchen with people talking")); if (kind === "morse" || kind === "pager") finds.push(heard("beeper", 2, 50, "a living room")); if (["box", "morse", "pager"].includes(kind)) finds.push(readable(TALL.oled13, 0.5));
    if (radio) { /* Free space with 25 dB to spare for bodies, trees and a poor aerial. */ const dB = 17 + 2 - -120 - 25 - 32.45 - 20 * Math.log10(868), km = 10 ** (dB / 20), real = min(km, 1.5); finds.push(finding({ id: "reach", name: "Reach of its radio", value: real, limit: 0.3, unit: "km", better: "more", says: `In the open they hear each other from ${real.toFixed(1)} km. Through houses it's a few hundred metres.`, how: "The radio's strength over the faintest it can hear, less 25 dB for trees, bodies and small aerials, capped by the curve of the ground and what's on it", sums: [["Sends", "17 dBm"], ["Hears down to", "−120 dBm"], ["Room for the way between", `${R(dB + 32.45 + 20 * Math.log10(868))} dB`]], source: "SX1276 sheet: about −120 dBm at spreading factor 7 and 125 kHz. Free-space loss, ITU-R P.525", limits: "A hill or a steel building in between can stop it" })); k.note("warn", "Its aerial goes on first", "Screw the aerial on before you ever switch it on, or the radio can hurt itself. Buy the radio for your country's band: 868 MHz in Europe, 915 MHz in the Americas."); }
    else k.note("ok", "The name they share", "They find each other through a free message service called ntfy, by a topic name that you make up. Make it long and odd: anybody who guesses it can join in."); if (kind === "call") k.note("warn", "Not for emergencies", "It needs its power and its Wi-Fi or radio to work. For somebody who may fall or be taken ill, use a proper alarm service, and keep this for cups of tea.");
    return g.done({ boxes: [c], finds, hint: "", ...(hand ? { loose: true } : both ? { held: true, where: ["bench"] } : {}), ...(kind === "box" ? { each: (st, s) => { s.drive("heart", (Number(st.on.swing ?? 90) - 90) * RAD); } } : {}), steps: kind === "box" ? [{ when: "after", title: "Fit the heart", text: "With the program running and nothing new, press the heart onto the servo's shaft the right way up, then drive the little screw.", items: ["heart", "servo-sg90"] }] : [], use: { lamps: "Give one away. Touch the flat on the front of yours, and theirs glows for twenty minutes.", box: "Stand it where they'll see it. Send a message to its topic from the ntfy app, and the heart waves till they press the button on top.", call: "Stand one in each room. Press to call. On the one that's ringing, press to say you're coming.", morse: "Key slowly: a dot is a short tap and a dash three times as long. Stop for three seconds and it goes.", pager: "Turn the knob to what you want to say, and press it. The other one beeps and shows it." }[kind], from: hand ? [1, -0.45, 1.1] : [1, -0.5, 0.4], far: 0.95 });
  },
  ready: [{ ask: "Two lamps for me and my sister: when I touch mine, hers lights up", name: "Hello lamps", blurb: "Touch yours, and hers glows for twenty minutes, wherever she is.", set: { kind: "lamps", over: "wifi", colour: "warm", power: "usb" }, look: { color: "#a9713f", accent: "#ff501d", label: "" } }],
};
