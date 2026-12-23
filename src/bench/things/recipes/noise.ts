// Things that make a noise: a little piano, a theremin, fruit you can play, a beat box, a board of your own sounds, a doorbell, and a box that sounds like rain.
import { finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { ball, box, cut, hull, join, plate, put, rod, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { cased, gadget, heard, keyrow, lead, program, pushButton, ribbon, ring, SHELF, stick, trail, under, use, WALL, type CaseAsk, type Cased, type Fit, type Lights, type Num, type Program, type Seat, type Use } from "../electric";
import { bent } from "../parts";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, max, min, sin, cos, PI } = Math;
type Kind = "keys" | "air" | "light" | "fruit" | "beats" | "board" | "bell" | "sleep"; const K = Object.keys;
/** How strong each overtone is, one, two, three times as high and so on. */
const VOICES: Record<string, [says: string, shares: number[]]> = { flute: ["a flute: soft and plain", [1, 0.12]], organ: ["an organ", [1, 0.8, 0.5, 0.3, 0.2]], reed: ["a clarinet: a bit reedy", [1, 0.05, 0.6, 0.05, 0.4, 0, 0.2]], game: ["an old games console: buzzy", [1, 0, 0.33, 0, 0.2, 0, 0.14, 0, 0.11]] };
const NOTES: Record<string, [says: string, steps: number[]]> = { five: ["five notes that sound good whatever you do", [0, 2, 4, 7, 9]], major: ["do, re, mi", [0, 2, 4, 5, 7, 9, 11]], blues: ["the blues", [0, 3, 5, 6, 7, 10]], free: ["no steps at all: it slides, like a siren", [0]] };
/** A flat arc, `wide` across the line, from one angle to another. */
const arc = (r: number, a: number, b: number, wide: number, t: number): Solid => plate([...Array.from({ length: 13 }, (_, i): V2 => [(r + wide / 2) * cos((a + ((b - a) * i) / 12) * PI / 180), (r + wide / 2) * sin((a + ((b - a) * i) / 12) * PI / 180)]), ...Array.from({ length: 13 }, (_, i): V2 => [(r - wide / 2) * cos((b + ((a - b) * i) / 12) * PI / 180), (r - wide / 2) * sin((b + ((a - b) * i) / 12) * PI / 180)])], t);
const HUES = ["#e23a2c", "#f2b51d", "#2fa35a", "#2f7fe0", "#8a4fd0", "#f07a1a", "#e9e7de", "#e0559a", "#22a7a7"], INKY = "#1f2023", IVORY = "#f4f1e6";

/** What it says under each thing you turn or press. */
const NAMES: Partial<Record<Kind, Record<string, [string, number]>>> = { keys: { Octave: ["OCTAVE", 13] }, beats: { "Next drum": ["DRUM", 13], Speed: ["SPEED", 13] }, board: { Volume: ["VOLUME", 14] }, sleep: { On: ["ON", 15], "Next sound": ["NEXT", 15], Volume: ["VOLUME", 15] } };

// ---- what each one does ----
/** The newest key still down is the one that sounds, and lights run along with the notes. */
const PLAYED = (down: string, note: string, top: number, octave: boolean) => `was = [False] * COUNT
down = []
def step(t):  # the newest one still down is the one that sounds
    for i in range(COUNT):
        now_down = ${down}
        if now_down and not was[i]:
            down.append(i)
        if was[i] and not now_down:
            down.pop(down.index(i))
        was[i] = now_down
    note = ${note} if down else -1
    tone(LOWEST * 2 ** (${octave ? "int(dial() * 2.99) + " : ""}note / 12) if down else 0)
    for i in range(8):
        near = max(0, 1 - abs(i - note * 7 / ${top}) * 0.8) if down else 0
        dot(i, dim(wheel(note / 12), near))
    show()`;
/** A hand's place in the air, or its shadow, turned into a note. */
const WAVED = (look: string) => `share = 0
def step(t):
    global share
${look}
    if share <= 0:
        tone(0)
        note = -99
    elif len(STEPS) == 1:
        note = share * 24
    else:
        n = min(int(share * 2 * len(STEPS)), 2 * len(STEPS) - 1)
        note = STEPS[n % len(STEPS)] + 12 * (n // len(STEPS))
    if share > 0:
        tone(LOWEST * 2 ** (note / 12))
    for i in range(8):
        dot(i, dim(wheel(i / 10), max(0.02, 1 - abs(i - note * 7 / 24) * 0.7)))
    show()`;
const DOES: Record<Kind, (o: { count: number; steps: number[]; voice: number[] }) => { nums: Num[]; code: string; every: number }> = {
  keys: ({ count, voice }) => ({ every: 10, nums: [["COUNT", count, "keys"], ...(count === 8 ? [["WHITE", [0, 2, 4, 5, 7, 9, 11, 12], "how many half steps up each key is"] as Num] : []), ["LOWEST", 262, "hertz, the first key. 262 is middle C"], ["VOICE", voice, "how strong each overtone is. Change these for a different sound"]], code: PLAYED("pressed(i)", count === 8 ? "WHITE[down[-1]]" : "down[-1]", 12, true) }),
  fruit: ({ count, steps, voice }) => ({ every: 20, nums: [["COUNT", count, "leads"], ["STEPS", steps, "half steps up from the lowest note"], ["LOWEST", 262, "hertz, the first one. 262 is middle C"], ["VOICE", voice, "how strong each overtone is. Change these for a different sound"]], code: PLAYED("touched(i)", "STEPS[down[-1] % len(STEPS)] + 12 * (down[-1] // len(STEPS))", R(12 * count / steps.length), false) }),
  air: ({ steps, voice }) => ({ every: 20, nums: [["NEAR", 10, "cm. A hand this close plays the highest note"], ["FAR", 50, "cm. Further than this is nobody"], ["STEPS", steps, "half steps up from the lowest note. One number means it slides"], ["LOWEST", 262, "hertz. 262 is middle C"], ["VOICE", voice, "how strong each overtone is. Change these for a different sound"]], code: WAVED(`    far = cm()
    new = (FAR - far) / (FAR - NEAR) if far < FAR else 0
    share = 0 if new <= 0 else min(1, new if share == 0 else share + (new - share) * 0.35)`) }),
  light: ({ steps, voice }) => ({ every: 20, nums: [["STEPS", steps, "half steps up from the lowest note. One number means it slides"], ["LOWEST", 262, "hertz. 262 is middle C"], ["VOICE", voice, "how strong each overtone is. Change these for a different sound"]], code: `bright = 20
${WAVED(`    global bright
    seen = lux()
    bright = max(20, seen, bright * 0.9998)  # it gets used to the light in the room
    new = 1 - seen / bright
    share = 0 if new < 0.12 else new if share == 0 else share + (new - share) * 0.35`)}` }),
  beats: () => ({ every: 10, nums: [["SLOWEST", 60, "beats a minute with the knob right down"], ["FASTEST", 180, "and right up"], ["VOICE", [1], "not used: it only plays drums"]].slice(0, 2) as Num[], code: `beats = [[1, 0, 0, 0, 1, 0, 0, 0], [0, 0, 1, 0, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1]]
HUES = ((255, 60, 0), (0, 120, 255), (60, 255, 60))
was = [False] * 9
which, here, due = 0, -1, 0
def step(t):
    global which, here, due
    for i in range(9):  # eight steps, and the button that goes to the next drum
        now_down = pressed(i)
        if now_down and not was[i]:
            if i == 8:
                which = (which + 1) % 3
            else:
                beats[which][i] = 1 - beats[which][i]
        was[i] = now_down
    if t >= due:
        due = t + int(30000 / (SLOWEST + (FASTEST - SLOWEST) * dial()))
        here = (here + 1) % 8
        for drum_no in (2, 1, 0):  # one sounds at a time, and the boom comes last so it wins
            if beats[drum_no][here]:
                hit(drum_no)
    for i in range(8):
        c = dim(HUES[which], 1 if beats[which][i] else 0.06)
        dot(i, mix(c, (255, 255, 255), 0.6) if i == here else c)
    show()` }),
  board: ({ count }) => ({ every: 20, nums: [["COUNT", count, "buttons"]], code: `was = [False] * COUNT
def step(t):
    loudness(dial())
    for i in range(COUNT):
        now_down = pressed(i)
        if now_down and not was[i]:
            clip(i + 1)
        was[i] = now_down` }),
  bell: () => ({ every: 20, nums: [["TUNES", 3, "how many sounds are on the card. It plays them in turn"], ["WAIT", 4, "seconds before it will ring again"], ["COLOUR", [255, 150, 40], "red, green and blue, 0 to 255"]], code: `rang = -99999
nth = 0
def step(t):
    global rang, nth
    if pressed() and t - rang > WAIT * 1000:
        rang = t
        nth = nth % TUNES + 1
        clip(nth)
    glowing = max(0, 1 - (t - rang) / 5000) * (0.5 + 0.5 * math.sin(t / 90))
    for i in range(12):
        dot(i, dim(COLOUR, max(0, glowing)))
    show()` }),
  sleep: () => ({ every: 50, nums: [["SOUNDS", 4, "how many are on the card: rain, waves, a fan, a train"], ["MINUTES", 60, "how long before it goes quiet. It fades over the last tenth"]], code: `going = False
which, began = 0, 0
was = [False, False]
def step(t):
    global going, which, began
    for i in range(2):
        now_down = pressed(i)
        if now_down and not was[i]:
            if i == 0:
                going = not going
                began = t
            elif going:
                which = (which + 1) % SOUNDS
            if going:
                repeat(which + 1)
            else:
                hush()
        was[i] = now_down
    left = 1 - (t - began) / (MINUTES * 60000)
    if going:
        loudness(dial() * min(1, max(0, left) * 10))
        if left <= 0:
            going = False
            hush()` }),
};

// ---- a little piano ----
const WIDE = 22.5, LONG = 92, UNDER = -13 /* where the strip of switches sits */;
const sharps = [0, 1, 3, 4, 5].map((i) => (i - 3) * WIDE), whites = Array.from({ length: 8 }, (_, i) => (i - 3.5) * WIDE);
/** Tact switches on a strip of perfboard, one under each key. */
const switches = (n: number): { buy: Bought; seat: Seat } => {
  const spots: V2[] = n === 8 ? whites.map((x): V2 => [x, -20]) : [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7].map((q): V2 => [(q - 3.5) * WIDE, q % 1 ? 8 : -20]), up = n === 8 ? -20 : -6, deep = n === 8 ? 22 : 48, pegs = [[-96, up + deep / 2 - 5], [96, up + deep / 2 - 5], [-96, up - deep / 2 + 5], [96, up - deep / 2 + 5]].slice(0, n === 8 ? 2 : 4) as V2[];
  return { buy: part("board-keys", `Strip of ${n} tact switches`, 0.03 + n * 0.001, 2 + n * 0.1, [bit(cut(box(202, deep, 1.6, [0, up, UNDER - 0.8], 1), ...pegs.map(([x, y]) => rod(1.1, 9, "z", [x, y, UNDER]))), "#b98a4b"), bit(join(...spots.map(([x, y]) => box(12, 12, 4, [x, y, UNDER + 2]))), INKY), bit(join(...spots.map(([x, y]) => rod(3.4, 3.2, "z", [x, y, UNDER + 5.6]))), "#8f8b80")], { size: `202 × ${deep} mm`, search: "12 × 12 × 7.3 mm tact switch and a strip of perfboard", note: "One leg of each to its own wire, the other legs all joined to ground" }), seat: { w: 206, h: 122, deep: 15, proud: 11, hole: box(WIDE * 8 + 1, LONG + 1, 14), pegs, peg: -UNDER - WALL } };
};
function piano(k: Thing, c: Cased, n: number) {
  const [x0, y0] = c.spots.Keys, up = LONG / 2, black = n > 8, key = (x: number): Solid => join(hull(box(WIDE - 1, LONG - 2, 9, [x, 0, -1]), box(WIDE - 2.6, LONG - 3.6, 0.2, [x, 0, 5.4])), box(9, 12, 1.4, [x, up + 2, -4.7])), bar = box(WIDE * 8 - 4, 9, 4, [0, up + 7, -4.5]);
  k.made(c.link, "keys", "White keys", join(cut(join(...whites.map(key)), ...(black ? sharps.map((x) => box(13.6, 58, 40, [x, up - 27, 0])) : [])), bar), "pla", { at: [x0, y0, 0], color: IVORY, size: `${R(WIDE * 8)} × ${LONG + 12} mm, in one piece`, note: "Print it upside down, 0.2 mm layers. Each key hangs on a thin tongue that bends", fix: "superglue: its back bar goes up under the front, behind the window" });
  if (black) k.made(c.link, "keys-black", "Black keys", join(...sharps.map((x) => join(hull(box(12, 54, 14, [x, up - 28, 2]), box(9.6, 49, 0.2, [x, up - 29.5, 11])), box(12, 6, 8, [x, up - 5, -7]), box(9, 14, 1.4, [x, up + 2, -10.2]))), box(WIDE * 8 - 4, 9, 4.4, [0, up + 7, -8.75])), "pla", { at: [x0, y0, 0], color: INKY, size: `${R(WIDE * 6)} × ${LONG - 20} mm, in one piece`, note: "The same way up, in black", fix: "superglue: its bar goes under the white keys' bar" });
}
/** Something to clip a lead to: its size, how far it's squashed each way, its colour, and what grows on top. */
const FRUIT: [name: string, size: number, squash: Vec, c: string, top: string][] = [["An orange", 36, [1, 1, 0.97], "#f08a1d", "dot"], ["A lemon", 26, [1, 1.3, 1], "#f3d32f", "tips"], ["An apple", 35, [1, 1, 0.94], "#c8322b", "stalk"], ["A lime", 23, [1, 1.16, 1], "#5fa83a", "tips"], ["A plum", 22, [1, 1.12, 1], "#5a2f6b", "stalk"], ["A tomato", 31, [1, 1, 0.84], "#dd3a26", "star"]];
const fruit = (r: number, q: Vec, top: string) => { const h = r * q[2] * 2, dip = ball(r * 0.5, [0, 0, h + r * 0.34]), body = ball(r, [0, 0, r * q[2]], q); return { body: top === "tips" ? join(body, ...[-1, 1].map((s) => ball(r * 0.3, [0, s * r * (q[1] - 0.06), r], [1, 1.2, 1]))) : top === "dot" ? body : cut(body, dip), top: top === "stalk" ? rod(1.3, 15, "z", [0, 0, h + 3], 10) : top === "star" ? join(rod(2, 6, "z", [0, 0, h - 1], 10), ...[0, 1, 2, 3, 4].map((i) => put(box(r * 0.62, 5, 1.6, [r * 0.3, 0, h - r * 0.09], 1), [0, 0, 0], [0, 0, i * 72]))) : top === "dot" ? rod(2.6, 1.6, "z", [0, 0, h - 0.4], 5) : null }; };

export const noise: Recipe = {
  id: "noise", name: "Noise maker", how: ["gadget"], what: "something that makes music or sounds: toy piano or synth, theremin, fruit piano, beat box or drum machine, soundboard with buttons, doorbell, white noise machine",
  like: "synth synthesizer synthesiser musical instrument music toy piano keyboard organ theremin light theremin makey fruit piano drum machine sequencer beat box groovebox soundboard sound board sound effects buttons doorbell chime bell white noise machine rain sounds sleep sound harp laser harp drawdio noisemaker noise maker kazoo jingle", not: /noise (meter|level)|sound (meter|level)|decibel|alarm|speaker (box|cabinet|enclosure)|radio|amplif|guitar pedal|headphone|metronome|toy (that|which) talks/,
  hears: [[/theremin|wav(e|ing) (my |your |a )?hands?|air (piano|synth)|harp/, { kind: "air" }], [/light|shadow|optical|\bldr\b|solar/, { kind: "light" }], [/fruit|makey|banana|touch|pencil|drawdio|foil|plant|conductive/, { kind: "fruit" }], [/drum|beat|sequenc|rhythm|groove/, { kind: "beats" }], [/sound ?(board|effect)|buttons?\b|party|desk bell/, { kind: "board" }], [/door ?bell|chime/, { kind: "bell" }], [/sleep|white noise|\brain|waves|ocean|\bfan\b|nursery|calm/, { kind: "sleep" }], [/piano|keyboard|\bkeys\b|synth/, { kind: "keys" }], [/organ/, { voice: "organ" }], [/8.?bit|chip ?tune|retro|console|game/, { voice: "game" }], [/flute|whistle/, { voice: "flute" }], [/blues/, { notes: "blues" }], [/slid(e|es|ing)|siren|spooky|eerie|sci-?fi/, { notes: "free" }], [/battery|portable|cordless|pocket/, { power: "battery" }]],
  slots: [
    { id: "kind", name: "Kind", says: "how it's played", pick: { keys: "a little piano: an octave of keys", air: "a theremin: move your hand in the air above it", light: "played with shadows: the darker your hand makes it, the higher it sings", fruit: "leads to clip to fruit, foil or a pencil drawing, and each one plays a note", beats: "a beat box: eight steps and three drums that go round and round", board: "big buttons that each play a sound of your own", bell: "a doorbell that plays your own tune", sleep: "rain, waves or a fan to fall asleep to" }, usual: "keys" },
    { id: "voice", name: "Sounds like", says: "the sound it makes", pick: { ...Object.fromEntries(K(VOICES).map((v) => [v, VOICES[v][0]])), drums: "drums", files: "your own recordings, off a memory card" }, usual: "organ", can: (v) => (v.kind === "beats" ? ["drums"] : ["board", "bell", "sleep"].includes(String(v.kind)) ? ["files"] : K(VOICES)) },
    { id: "notes", name: "Notes", says: "which notes it can play", pick: { all: "all twelve, like a piano", ...Object.fromEntries(K(NOTES).map((n) => [n, NOTES[n][0]])), none: "none: it plays drums or recordings" }, usual: "five", can: (v) => (v.kind === "keys" ? ["all"] : ["air", "light"].includes(String(v.kind)) ? ["five", "major", "blues", "free"] : v.kind === "fruit" ? ["five", "major", "blues"] : ["none"]) },
    { id: "count", name: "Buttons", says: "how many keys, leads or buttons", min: 1, max: 13, step: 1, usual: 13, usually: (v) => ({ keys: 13, fruit: 6, beats: 8, board: 6 })[v.kind as string] ?? 1 },
    { id: "power", name: "Power", says: "where it gets its power", pick: { usb: "a USB charger", battery: "a rechargeable battery, to take it anywhere" }, usual: "usb" },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, asked = Number(v.count), count = kind === "keys" ? (asked > 10 ? 13 : 8) : kind === "fruit" ? min(12, max(4, asked)) : kind === "board" ? min(9, max(2, asked)) : kind === "beats" ? 8 : 1, k = make("noise", { keys: "Little piano", air: "Theremin", light: "Light theremin", fruit: "Fruit piano", beats: "Beat box", board: "Soundboard", bell: "Doorbell", sleep: "Sleep sounds" }[kind], look), files = v.voice === "files", tonal = !files && kind !== "beats";
    const did = DOES[kind]({ count, steps: NOTES[v.notes as string]?.[1] ?? [0], voice: VOICES[v.voice as string]?.[1] ?? [1] }), prog: Program = program(k.m.name, did.nums, [did.code], did.every), caps = pushButton(12, look.accent, 1);
    const l: Lights | null = tonal ? stick() : kind === "beats" ? ribbon([[-66.7, 0, 0], [66.7, 0, 0]], 60, () => [0, 0, 1]) : kind === "bell" ? ring(12) : null, spk: Fit = { as: "Speaker", seat: SHELF.speaker.seat!, buy: SHELF.speaker.buy, wires: 2 }, sound: Use = files ? use("player", "Sound board") : use("speaker", "Speaker"), pitch = 16.67, steps8 = Array.from({ length: 8 }, (_, i): Vec => [(i - 3.5) * pitch, 0, 0]);
    const uses: Record<Kind, () => Use[]> = {
      keys: () => { const s = switches(count); return [sound, use("pot", "Octave"), { m: keyrow(count, s.buy, s.seat), as: "Keys" }]; }, air: () => [sound, use("sharp", "Hand sensor")], light: () => [sound, use("ldr", "Light sensor")], fruit: () => [sound, use("pads", "Leads")],
      beats: () => [{ m: keyrow(8, { ...caps.buy, type: "button-12x8", name: "12 mm push button", kg: caps.buy.kg! * 8, price: 8, size: "8 of them", bits: caps.buy.bits.map((b) => ({ ...b, s: join(...steps8.map((p) => put(b.s, p))) })) }, { ...caps.seat, w: pitch * 8, h: 20, hole: join(...steps8.map((p) => put(caps.seat.hole!, p))), fix: "their own nuts" }), as: "Steps" }, sound, use("button", "Next drum"), use("pot", "Speed")],
      board: () => [...Array.from({ length: count }, (_, i): Use => ({ m: { ...SHELF.arcade, buy: pushButton(30, HUES[i], 3, { name: "30 mm arcade button" }).buy }, as: `Button ${i + 1}` })), sound, use("pot", "Volume")],
      bell: () => [{ m: { ...SHELF.push, seat: undefined, out: true }, as: "Bell push" }, sound], sleep: () => [use("push", "On"), use("button", "Next sound"), use("pot", "Volume"), sound],
    };
    const g = gadget(k, { uses: uses[kind](), lights: l ? [l] : [], feed: v.power === "battery" ? "cell" : "usb", prog, most: 0.4, hours: v.power === "battery" ? (kind === "bell" ? 72 : kind === "sleep" ? 10 : 8) : undefined, about: { keys: "One note at a time, the last key you press", air: "The nearer your hand, the higher the note", light: "The darker its eye, the higher the note", fruit: "Every lead is a note", beats: "Eight steps, three drums", board: "Every button plays its own file", bell: "Plays the sounds on its card in turn", sleep: "Plays one file over and over, then fades" }[kind], first: kind === "air" ? ["near"] : kind === "light" ? ["dark"] : ["keys", "fruit"].includes(kind) ? ["tune"] : ["press"], clips: kind === "bell" ? ["the first tune", "the second tune", "the third tune"] : kind === "sleep" ? ["rain", "waves", "a fan", "a train"] : Array.from({ length: count }, (_, i) => `sound ${i + 1}`) });
    // ---- the box ----
    const bar: Fit | null = !l ? null : kind === "bell" ? { as: "Lights", seat: { w: 42, h: 42, deep: 5, proud: 0, hole: join(...l.spots.map(([x, y]) => rod(2.6, 14, "z", [x, y, 0], 20))), fix: "four dabs of hot glue" }, buy: l.module.buy, wires: 3, sunk: WALL + 2.8, round: true } : { as: "Lights", seat: kind === "beats" ? { w: 138, h: 13, deep: 4, proud: 0, hole: join(...steps8.map(([x]) => rod(2.7, 14, "z", [x, 0, 0], 20))), fix: "its own sticky back" } : l.module.seat!, buy: l.module.buy, wires: 3, sunk: kind === "beats" ? WALL + 2.2 : 5.2 }, rowsOf = (n: number) => { const across = n <= 3 ? n : n === 4 ? 2 : 3; return Array.from({ length: Math.ceil(n / across) }, (_, r) => Array.from({ length: min(across, n - r * across) }, (_, i) => `Button ${r * across + i + 1}`)); };
    const rows: Record<Kind, CaseAsk["rows"]> = { keys: [["Speaker", bar!, "Octave"], ["Keys"]], air: [["Hand sensor"], ["Speaker", bar!]], light: [["Light sensor"], ["Speaker", bar!]], fruit: [["Speaker", bar!]], beats: [["Speaker", "Next drum", "Speed"], [bar!], ["Steps"]], board: [[spk, "Volume"], ...rowsOf(count)], bell: [[bar!], [spk]], sleep: [[spk], ["On", "Next sound", "Volume"]] }, desk = kind === "sleep", wall = kind === "bell";
    const c = cased(k, g.p, { hold: wall ? "wall" : desk ? "desk" : "flat", rows: rows[kind], r: 10, port: wall ? "down" : desk ? "left" : "up", mat: "pla", ...(kind === "fruit" ? { exits: { Leads: "down" }, leads: ["Leads"], least: [120, 80] as [number, number] } : {}), ...(wall ? { exits: { "Bell push": "left" as const }, least: [96, 120] as [number, number] } : {}), ...(desk ? { least: [110, 96] as [number, number], panel: INKY } : {}), ...(kind === "beats" ? { panel: INKY } : {}), marks: (q) => [...under(NAMES[kind] ?? {}, desk || kind === "beats" ? IVORY : INKY)(q), ...(kind === "air" ? [24, 30, 36].flatMap((r) => [0, 180].map((a) => ({ c: look.accent, s: (t: number) => put(arc(r, a - 34, a + 34, 2.2, t), [...q.spots["Hand sensor"], 0]) }))) : kind === "light" ? Array.from({ length: 12 }, (_, i) => ({ c: look.accent, s: (t: number) => put(box(i % 2 ? 5 : 9, 2.2, t, [i % 2 ? 11.5 : 13.5, 0, t / 2], 1), [...q.spots["Light sensor"], 0], [0, 0, i * 30]) })) : [])] });
    if (kind === "keys") piano(k, c, count);
    if (kind === "fruit") {
      const near = c.H / 2, wide = max(150, count * 38), e = c.exits.Leads, z = e.at[2], tip: Vec = [0.883, 0, -0.469];
      for (let i = 0; i < count; i++) {
        const [name, r, q, color, top] = FRUIT[i % 6], f = (i - (count - 1) / 2) / max(1, count - 1), y = f * wide * 1.25, x = near + 95 + cos(f * PI) * 46, g = fruit(r, q, top), clip: Vec = [x - r * 0.62 * q[0] - tip[0] * 7, y, r * q[2] * (1 + 0.78) - tip[2] * 7], end: Vec = [clip[0] - 11, y, clip[2] + 6.6];
        k.made(k.root, "fruit", name, g.body, "clay", { own: true, at: [x, y, 0], color, kg: 1e-5, size: "yours" }); if (g.top) k.made(k.root, "fruit", `${name.replace(/^An? /, "").replace(/^./, (a) => a.toUpperCase())}'s top`, g.top, "clay", { own: true, at: [x, y, 0], color: top === "stalk" ? "#6b4a2c" : "#3f7a35", kg: 1e-6, size: "yours" });
        k.buy(k.root, { ...part("cable-croc", "Crocodile lead, 500 mm", 0.006, 0.5, [bit(bent([[1, 0, 0], [-6, 0, 0.2], [-13, 0, 1]], 2.3, { round: false }), HUES[i % 9], "rubber"), metal(join(put(box(10, 3.4, 1.2, [4.4, 0, 0]), [0, 0, 1.5], [0, 8, 0]), put(box(10, 3.4, 1.2, [4.4, 0, 0]), [0, 0, -1.5], [0, -8, 0])))], { search: "crocodile clip leads 50 cm assorted", size: "500 mm" }), fix: "it bites the skin" }, clip, [0, 28, 0]);
        lead(k, "Its other half", [[e.at[0] - 9, e.at[1] + f * 3, z + (i % 2 ? 1.6 : -1.6)], [e.at[0] + 10, e.at[1] + f * 9, z - 1], [e.at[0] + 30, f * 60, 3], [x - r - 30, y * 0.96, 3], [x - r - 24, y, top === "star" ? 24 : r * 0.9], [end[0] - 9, y, end[2] + 4], end], 1.2, HUES[i % 9], { fix: "soldered to the touch board" });
      }
      k.m.items.forEach((i) => { if (i.type === "fruit") i.bits.forEach((b) => (b.shine = "plain")); });
    }
    if (wall) { const y = c.W / 2 + 90, z = -c.H / 2 + 26, m = SHELF.push, shell = (w: number, h: number, x: number): Solid => hull(box(1, w, h, [0.5, 0, 0]), box(1, w - 6, h - 6, [x - 0.5, 0, 0])); k.made(k.root, "bell-box", "Bell push box", cut(shell(46, 66, 26), put(shell(41.2, 61.2, 23.6), [-0.01, 0, 0]), rod(8.2, 40, "x", [20, 0, 0], 40), rod(2.4, 20, "y", [6, -20, 0], 16)), "asa", { at: [0, y, z], size: "46 × 66 × 26 mm", color: INKY, note: "ASA stands sun and rain", fix: "two dabs of outdoor silicone on the wall beside the door" }); k.buy(k.root, { ...m.buy, fix: "its own nut" }, [26, y, z], [90, 0, 90]); trail(k, c, "Bell push", [6, y - 18, z], { wall: true, r: 1.6, color: "#e9e7de", name: "Two-core bell wire, 5 m", into: [0, 1, 0] }); }
    // ---- how well it does it ----
    const low = did.nums.find(([n]) => n === "LOWEST")?.[1] as number | undefined, finds = [heard("speaker", kind === "bell" ? 8 : kind === "sleep" ? 2 : 4, kind === "bell" ? 60 : kind === "sleep" ? 50 : 65, kind === "bell" ? "people talking" : kind === "sleep" ? "traffic outside" : "a room full of children"), ...(low ? [finding({ id: "deep", name: "Lowest note", value: low, limit: 250, unit: "Hz", better: "more" as const, says: "Its lowest note is middle C, about as deep as a speaker this small can go.", how: "The lowest note it plays against where a 40 mm speaker starts to fade", limits: "Small speakers differ. This one is taken to be good down to about 250 Hz" })] : [])];
    if (files) k.note("ok", "Your sounds", "Use sounds you've made yourself or that are free to use."); if (kind === "sleep") k.note("ok", "For a baby's room", "Keep it at least two metres from the cot, and turned down so you can talk over it easily."); if (tonal) k.note("ok", "One note at a time", "It plays one note at a time, like a recorder. Chords need a computer with more go in it.");
    return g.done({ boxes: [c], finds, ...(wall ? { held: true } : {}), steps: [...(kind === "keys" ? [{ title: "Fit the keys", text: `Glue the white keys' back bar up under the front, so the keys stand in the window with a hair's gap all round.${count > 8 ? " The black keys' bar goes under that one." : ""} Then screw the strip of switches to its four pegs. Every key should click and come back up by itself.`, items: ["keys", "keys-black", "board-keys"] }] : []), ...(kind === "fruit" ? [{ title: "Tie in the leads", text: "Cut one clip off each lead and solder the bare end to pads 0, 1, 2 and so on. Tie all the leads in one knot inside the wall.", items: ["cable-croc"] }] : []), ...(files ? [{ title: "Put your sounds on the card", text: `Make a folder called mp3 on the memory card and copy ${{ board: `${count} files`, bell: "three files", sleep: "four files, each a few minutes long" }[kind as "board"]} into it, named 0001.mp3, 0002.mp3 and so on. Push the card into the sound board.`, items: ["dfplayer"] }] : [])], use: { keys: "Play it. The knob moves the whole keyboard up an octave or two.", air: "Hold your hand flat above the sensor, up to half a metre away, and move it up and down.", light: "Put it under a lamp and cover its eye with your hand. It gets used to a new room in a minute.", fruit: "Clip each lead to something: fruit, a spoon, foil, a thick pencil line on paper, a friend's hand. Plug it in after that, so it learns what they feel like.", beats: "Press a step to put a drum in it, and again to take it out. The small button goes to the next drum, and the knob sets the speed.", board: "Press a button. Pressing another one cuts the first off.", bell: "Fix the push beside the door, out of the worst of the rain, and the box where you'll hear it.", sleep: "Press the metal button to start and stop it. It fades out by itself after an hour." }[kind], from: wall ? undefined : [1, -0.55, 0.75], far: 0.95 });
  },
  ready: [{ ask: "A little piano with an octave of keys for my kids", name: "Little piano", blurb: "Thirteen keys, one note at a time, and lights that follow the tune.", set: { kind: "keys", voice: "organ", notes: "all", count: 13, power: "usb" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "TUNE" } }],
};
