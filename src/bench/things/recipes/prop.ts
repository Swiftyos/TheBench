// Props and pranks: eyes in the dark, a control panel that launches rockets, a monster scanner, a sonic wand, a box that talks inside a doll or a present, a treasure chest that glows, and a cricket nobody can find.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { ball, box, cone, cut, hull, join, plate, put, rod, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { bright, cased, COLOURS, gadget, heard, hold, lead, led5, lumens, program, pushButton, readable, ribbon, ring, SHELF, stick, THROUGH, under, use, WALL, type Block, type CaseAsk, type Cased, type Do, type Fit, type Leds, type Lights, type Mark, type Num, type Seat, type Use } from "../electric";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, max, min, sin, cos, PI } = Math, INKY = "#1f2023", IVORY = "#f4f1e6", GOLD = "#d8a531";
type Kind = "eyes" | "panel" | "scanner" | "wand" | "talker" | "chest" | "chirper"; type When = "now" | "press" | "move" | "shake" | "open" | "dark";

// ---- what sets it off: each gives woke(t) ----
const WOKE: Record<When, { says: string; part?: [id: string, as: string]; nums?: Num[]; code: string; try?: string }> = {
  now: { says: "nothing: it goes by itself", code: `def woke(t):
    return True` },
  press: { says: "a press of a button", part: ["push", "Button"], try: "press", code: `def woke(t):
    return pressed()` },
  move: { says: "somebody walking past", part: ["pir", "Movement sensor"], try: "walk", code: `def woke(t):
    return moving()` },
  shake: { says: "being picked up or shaken", part: ["ballswitch", "Shake switch"], try: "shake", nums: [["HARD", 1.5, "how hard a shake counts. Lying still is 1"]], code: `def woke(t):
    return push() > HARD` },
  open: { says: "opening the lid: it feels the light", part: ["ldr", "Light sensor"], try: "lift", nums: [["LIGHT", 25, "lux. Brighter than this means the lid is open"]], code: `def woke(t):
    return lux() > LIGHT` },
  dark: { says: "darkness", part: ["ldr", "Light sensor"], try: "dark", nums: [["DUSK", 15, "lux. Darker than this is dark. A lit room is 100 or more"]], code: `def woke(t):
    return lux() < DUSK` },
};
// ---- what each one does ----
const DOES: Record<Kind, (o: { files: boolean; loud: boolean; when: When }) => { nums?: Num[]; every?: number; code: string }> = {
  eyes: () => ({ nums: [["STAY", 30, "seconds they stay open after the last movement"]], code: `last = -9999999
blink, again = 0, 2500
def step(t):  # they shut and open in a quarter of a second, now and then twice running
    global last, blink, again
    if woke(t):
        last = t
    if t > again:
        blink = t
        again = t + (350 if random.random() < 0.25 else random.randint(1500, 7000))
    lid = min(1, abs(t - blink - 120) / 120)
    for i in range(COUNT):
        dot(i, dim(COLOUR, lid) if t - last < STAY * 1000 else (0, 0, 0))
    show()` }),
  panel: () => ({ nums: [["SWITCHES", 4, "how many have to be on before it will launch"], ["FROM", 10, "where the countdown starts"], ["ROAR", 5, "seconds of lift-off"]], code: `began = -1
was = False
def step(t):
    global began, was
    ready = sum([1 if pressed(i) else 0 for i in range(SWITCHES)])
    go = pressed(SWITCHES)
    fresh, was = go and not was, go
    if fresh and began < 0 and ready == SWITCHES:
        began = t
    elif fresh:  # pressed again it stops, and pressed too soon it complains
        began = -1
        tone(180)
    s = (t - began) / 1000 if began >= 0 else -1
    wipe()
    if s < 0:  # waiting: a light for each switch, then the knob's setting
        big("%d" % int(dial() * 100))
        for i in range(COUNT):
            dot(i, (0, 60, 0) if i < ready * COUNT // SWITCHES else (30, 6, 0))
        if not go:
            tone(0)
    elif s < FROM:
        big("%d" % (FROM - int(s)))
        for i in range(COUNT):
            dot(i, (255, 90, 0) if i < COUNT * (FROM - s) / FROM else (0, 0, 0))
        tone(880 if s % 1 < 0.12 else 0)
    elif s < FROM + ROAR:
        big("0")
        for i in range(COUNT):
            dot(i, dim((255, 120, 20), random.random()))
        tone(random.randint(60, 190))
    else:
        began = -1
        tone(0)
    done()
    show()` }),
  scanner: () => ({ every: 25, nums: [["LOOKS", 5, "seconds it searches for"], ["CLEAR", [0, 255, 60], "the colour that means all clear"]], code: `began = -99999
TUNE = (523, 659, 784, 1047)
def step(t):
    global began
    s = (t - began) / 1000
    if pressed() and s > LOOKS + 2:
        began, s = t, 0
    if s < LOOKS:  # a sweep that gets faster, and pips that get higher
        k = s / LOOKS
        head = (s * (0.6 + 1.6 * k) * COUNT) % COUNT
        for i in range(COUNT):
            dot(i, dim(COLOUR, max(0.02, 1 - ((head - i) % COUNT) / (COUNT * 0.4))))
        tone(500 + 900 * k if s % (0.45 - 0.35 * k) < 0.05 else 0)
    elif s < LOOKS + 2:  # nothing there: all clear
        n = int((s - LOOKS) * 7)
        for i in range(COUNT):
            dot(i, dim(CLEAR, 1 if n > 3 else 0.3 + 0.2 * n))
        tone(TUNE[n] if n < 4 else 0)
    else:
        for i in range(COUNT):
            dot(i, dim(COLOUR, 0.06 + 0.04 * math.sin(t / 900)))
        tone(0)
    show()` }),
  wand: () => ({ every: 15, nums: [["LOW", 700, "Hz, the bottom of its warble"], ["HIGH", 1500, "Hz, the top"]], code: `level = 0.0
def step(t):
    global level
    on = woke(t)
    level += ((1 if on else 0) - level) * 0.2
    for i in range(COUNT):
        dot(i, dim(COLOUR, level * (0.7 + 0.3 * math.sin(t / 30 + i))))
    show()
    tone(LOW + (HIGH - LOW) * (0.5 + 0.5 * math.sin(t / 22)) if on else 0)` }),
  talker: () => ({ every: 30, nums: [["FILES", 3, "how many sounds are on the card. It takes them in turn"], ["WAIT", 6, "seconds before it will speak again"]], code: `spoke = -99999
nth = 0
was = False
def step(t):
    global spoke, nth, was
    now_awake = woke(t)
    if now_awake and not was and t - spoke > WAIT * 1000:
        spoke = t
        nth = nth % FILES + 1
        clip(nth)
    was = now_awake` }),
  chest: ({ files, loud }) => ({ nums: loud && !files ? [["CHIME", [523, 659, 784, 1047, 1319, 1568], "the notes as it opens, in Hz"]] : [], code: `level = 0.0
opened_at = -99999
was = False
def step(t):
    global level, opened_at, was
    up = opened()
    if up and not was:
        opened_at = t${files ? "\n        clip(1)" : ""}
    was = up
    level += ((1 if up else 0) - level) * 0.07
    for i in range(COUNT):  # gold never lies quite still
        dot(i, dim(COLOUR, level * (0.8 + 0.2 * math.sin(t / 260 + i * 2.1))))
    show()${loud && !files ? `
    n = (t - opened_at) // 130
    tone(CHIME[n] if up and n < len(CHIME) else 0)` : ""}` }),
  chirper: ({ when }) => ({ every: 20, nums: [["LEAST", 2, "minutes between chirps, at least"], ["MOST", 9, "and at most"]], code: `again = 4000
def step(t):  # it dozes until it's time, chirps like a cricket for a second, and dozes again
    global again
    if t < again:
        return min(again - t, 60000)
    s = t - again
${when === "dark" ? `    if s < 50 and not woke(t):  # it keeps quiet while there's light, so nobody finds it
        again = t + 60000
        return 60000
` : ""}    if s > 1000:
        tone(0)
        dot(0, (0, 0, 0))
        show()
        again = t + random.randint(LEAST * 60, MOST * 60) * 1000
        return 1000
    trill = s % 340 < 150
    tone(4300 if trill and s % 40 < 22 else 0)
    dot(0, (255, 255, 255) if trill else (0, 0, 0))
    show()
    return 10` }),
};

// ---- parts nobody else needs ----
/** A little lever switch with its nut on. */
const toggle = (): { buy: Bought; seat: Seat } => ({ buy: part("switch-toggle", "Mini toggle switch, on-off", 0.004, 0.8, [metal(join(rod(4.6, 1.8, "z", [0, 0, 0.9], 6), rod(2.95, 7.4, "z", [0, 0, 1.3]), put(cone(1.3, 2.1, 12, "z", [0, 0, 6]), [0, 0, 4], [0, 14, 0]), put(ball(2.1), [2.9, 0, 15.6])), "#c9ccce"), bit(box(13, 8, 9.5, [0, 0, -WALL - 4.8], 0.6), "#2f5fa8"), metal(join(...[-4.5, 0, 4.5].map((x) => box(0.8, 2, 4, [x, 0, -WALL - 11.4]))), "#d8b25a")], { size: "6 mm hole, 13 × 8 mm body", search: "MTS-101 mini toggle switch" }), seat: { w: 20, h: 24, deep: 15, proud: 18, hole: rod(3.05, 14), fix: "its own nut" } });
/** The outline of an angry eye, `s` = 1 for the one on the right. */
const lid = (w: number, h: number, s: number, g = 0): V2[] => { const a = 15 * s * (PI / 180), half = [...Array.from({ length: 13 }, (_, i): V2 => { const u = 1 - (2 * i) / 12; return [(u * w) / 2, h * 0.52 * (1 - u * u) - h * 0.06]; }), ...Array.from({ length: 11 }, (_, i): V2 => { const u = -1 + (2 * (i + 1)) / 12; return [(u * w) / 2, -h * 0.5 * (1 - u * u) - h * 0.06]; })]; return half.map(([x, y]) => { const q = Math.hypot(x, y) || 1, X = x * (1 + g / q), Y = y * (1 + g / q); return [X * cos(a) - Y * sin(a), X * sin(a) + Y * cos(a)]; }); };
/** A teddy sitting down, as something of your own to put the box in. */
function teddy(k: Thing, at: Vec) {
  const fur = "#b9855a", pale = "#e6cda6", limb = (a: Vec, b: Vec, r: number): Solid => hull(ball(r, a), ball(r * 0.94, b)), eye = (s: number) => ball(3.4, [36, s * 12, 143]);
  k.made(k.root, "teddy", "Your doll", join(ball(46, [0, 0, 52], [0.86, 1, 1.12]), ball(37, [4, 0, 128], [1, 1.08, 0.98]), ...[-1, 1].flatMap((s) => [ball(13, [0, s * 29, 160], [0.6, 1, 1]), limb([12, s * 34, 22], [84, s * 46, 17], 17), limb([4, s * 40, 84], [36, s * 66, 48], 13)])), "clay", { own: true, at, kg: 1e-5, size: "yours", color: fur, more: [bit(ball(17, [33, 0, 119], [0.72, 1.1, 0.86]), pale), bit(ball(33, [17, 0, 52], [0.82, 0.9, 1.1]), pale), bit(join(...[-1, 1].map((s) => ball(8.4, [4.2, s * 29.4, 160], [0.6, 1, 1]))), pale), bit(join(...[-1, 1].map((s) => rod(11, 3, "x", [100.2, s * 47.6, 17.6], 32))), pale), bit(join(eye(-1), eye(1), ball(4.6, [45, 0, 124], [0.7, 1.2, 0.8])), INKY)] }).bits.forEach((b) => (b.shine = "cloth"));
}
/** A gift box with its lid open, big enough for the box and what's really in it. */
function present(k: Thing, W: number, L: number, H: number, tint: string) {
  const t = 2.4, wall = cut(box(W, L, H, [0, 0, H / 2], 1.5), box(W - 2 * t, L - 2 * t, H, [0, 0, H / 2 + t]));
  k.made(k.root, "gift", "Your box", wall, "card", { own: true, kg: 1e-5, size: "yours", color: tint, more: [bit(cut(join(box(W + 0.8, 16, H - 0.4, [0, 0, H / 2]), box(16, L + 0.8, H - 0.4, [0, 0, H / 2])), box(W - 0.6, L - 0.6, H * 2, [0, 0, H / 2])), GOLD)] });
  const up = k.link("lid", { on: k.root, joint: "hinge", axis: [0, 1, 0], at: [-W / 2 - 1, 0, H + 1], lo: -2.2, hi: 0.1, damping: 0.01, friction: 0.002 }); k.m.links[up].q = -1.85;
  k.made(up, "gift-lid", "Its lid", join(box(W + 5, L + 5, t, [W / 2 + 1, 0, t / 2]), cut(box(W + 5, L + 5, 14, [W / 2 + 1, 0, -6]), box(W + 1, L + 1, 30, [W / 2 + 1, 0, -6]))), "card", { own: true, kg: 0.01, size: "yours", color: tint, more: [bit(join(box(W + 5.4, 16, 0.6, [W / 2 + 1, 0, t + 0.1]), box(16, L + 5.4, 0.6, [W / 2 + 1, 0, t + 0.1])), GOLD), bit(join(...[-1, 1].map((s) => put(ball(15, [0, 0, 0], [0.5, 1, 0.5]), [W / 2 + 1, s * 14, t + 9], [s * 14, 0, 0]))), GOLD)] }); return up;
}
/** A treasure chest: planks, gold bands, a round lid that swings, and a false floor over the lights. */
const CW = 128, CL = 196, CH = 92, FLOOR = 44;
function chest(k: Thing, tint: string): number {
  const t = 4, plank = (z: number, s: number, x: number) => (x ? box(1.2, CL + 2, 0.9, [s * (CW / 2), 0, z]) : box(CW + 2, 1.2, 0.9, [0, s * (CL / 2), z])), grooves = [23, 46, 69].flatMap((z) => [-1, 1].flatMap((s) => [plank(z, s, 1), plank(z, s, 0)])), bandY = CL / 2 - 26, arch = (r: number, long: number, y = 0): Solid => cut(rod(r, long, "y", [0, y, 0], 72), box(r * 3, long + 200, r * 2, [0, y, -r]));
  const knuckle = (y: number, w: number) => rod(4, w, "y", [-CW / 2 - 4.5, y, CH + 0.5], 24);
  k.made(k.root, "chest", "Chest", cut(join(box(CW, CL, CH, [0, 0, CH / 2], 2), knuckle(-60, 18), knuckle(60, 18), ...[-60, 60].map((y) => hull(box(1, 18, 7, [-CW / 2 + 1, y, CH - 5]), box(1, 18, 2, [-CW / 2 - 6.4, y, CH - 1.5]), rod(3, 18, "y", [-CW / 2 - 4.5, y, CH + 0.5], 20))), ...[-1, 1].map((s) => box(CW - 2 * t + 1, 4, 4, [0, s * (CL / 2 - t - 1.6), FLOOR - 2]))), box(CW - 2 * t, CL - 2 * t, FLOOR - 4 - t + 0.01, [0, 0, t + (FLOOR - 4 - t) / 2]), box(CW - 2 * t, CL - 2 * t - 7, 200, [0, 0, 100 + t + 1]), box(CW - 2 * t, CL - 2 * t, 200, [0, 0, 100 + FLOOR]), ...grooves, rod(1.6, 200, "y", [-CW / 2 - 4.5, 0, CH + 0.5], 20), box(5, 6, 14, [22, -CL / 2 + t + 2.9, FLOOR])), "pla", { size: `${CW} × ${CL} × ${CH} mm`, color: tint, note: "Wood-look filament, standing up as it is. Brush the grooves with watered-down brown paint and wipe it off", more: [bit(join(...[-1, 1].map((s) => cut(box(CW + 2.4, 13, CH - 0.6, [0, s * bandY, CH / 2], 1), box(CW - 0.2, 40, CH * 2, [0, s * bandY, CH / 2]))), cut(box(4, 26, 24, [CW / 2, 0, CH - 13], 1.6), box(CW, 60, 60, [-0.4, 0, CH - 13]))), GOLD), bit(join(rod(3.2, 2.6, "x", [CW / 2 + 1.6, 0, CH - 9], 24), box(2.6, 2.6, 8, [CW / 2 + 1.6, 0, CH - 13])), INKY)] });
  k.made(k.root, "glow", "False floor", cut(box(CW - 2 * t - 1, CL - 2 * t - 1, 2, [0, 0, FLOOR + 1]), box(5, 6, 14, [22, -CL / 2 + t + 2.9, FLOOR])), "petg", { size: `${CW - 2 * t - 1} × ${CL - 2 * t - 1} × 2 mm`, color: "#f6e6b8", note: "White or clear PETG, two walls and no infill, so it glows all over", fix: "drops onto the ledges at both ends" }).bits.forEach((b) => Object.assign(b, { shine: "glow", lamp: "pane0" }));
  const lid = k.link("lid", { on: k.root, joint: "hinge", axis: [0, 1, 0], at: [-CW / 2 - 4.5, 0, CH + 0.5], lo: -1.95, hi: 0.02, damping: 0.02, friction: 0.01 }); k.m.links[lid].q = -1.75; const r = CW / 2, mid = CW / 2 + 4.5, o = (s: Solid): Solid => put(s, [mid, 0, 0.4]), kn = (y: number, w: number) => rod(4, w, "y", [0, y, 0], 24);
  k.made(lid, "chest-lid", "Lid", cut(join(o(cut(arch(r, CL), arch(r - t, CL - 2 * t), ...[25, 52, 90, 128, 155].map((a) => put(box(2.4, CL + 4, 1.1), [r * cos((a * PI) / 180), 0, r * sin((a * PI) / 180)], [0, 90 - a, 0])))), kn(-39.5, 22), kn(39.5, 22), ...[-39.5, 39.5].map((y) => hull(kn(y, 22), box(1, 22, 9, [6.2, y, 5.4])))), rod(1.6, 200, "y", [0, 0, 0], 20), ...[-60, 60].map((y) => box(17, 19, 14, [-1.4, y, 0]))), "pla", { size: `${CW} × ${CL} × ${R(r)} mm`, color: tint, note: "The same filament, flat side down", fix: "a 3 mm rod, 150 mm long, through all four knuckles", more: [bit(o(join(...[-1, 1].map((s) => cut(arch(r + 1.2, 13, s * bandY), arch(r - 0.1, 30, s * bandY))), cut(box(3, 26, 10, [r - 0.4, 0, 6], 1), arch(r - 0.1, 60)))), GOLD)] });
  k.buy(lid, part("rod-3x150", "3 mm steel rod, 150 mm", 0.0083, 0.5, [metal(rod(1.5, 150, "y"))], { size: "⌀3 × 150 mm", search: "3 mm steel rod" })); return lid;
}
/** Six legs, two feelers and a pair of eyes round a round case, all flat so they print with the front. */
const legs = (r: number): Solid[] => [35, 90, 145].flatMap((a) => [-1, 1].map((s) => { const at = (q: number, b: number): Vec => [s * q * sin((b * PI) / 180), -q * cos((b * PI) / 180), -2]; const b = 180 - a, p = at(r - 3, b), j = at(r + 13, b), e = at(r + 26, b + (a === 90 ? 6 : a < 90 ? -14 : 14)), n = (q: Vec, w: number) => rod(w, 3.6, "z", q, 14); return join(hull(n(p, 3), n(j, 2.6)), hull(n(j, 2.6), n(e, 1.8))); })).concat([-1, 1].map((s) => { const n = (x: number, y: number, w: number) => rod(w, 3, "z", [x, y, -1.8], 12); return join(hull(n(s * 9, r - 4, 1.6), n(s * 14, r + 15, 1.4)), hull(n(s * 14, r + 15, 1.4), n(s * 26, r + 28, 1.3))); }));

const LIFT: Do = { id: "lift", name: "Open the box", says: "lift the lid", *go(w, s) { w.lux = 0; yield* hold(s, 1, "Shut, and dark inside"); w.lux = 240; yield* hold(s, 4, "The lid's up"); w.lux = 0; yield* hold(s, 2, "Shut again"); } };
const LAUNCH: Do = { id: "launch", name: "Throw the switches and launch", says: "throw all the switches and press the big button", *go(w, s) { w.press = []; for (let i = 0; i < 4; i++) { w.press[i] = true; yield* hold(s, 0.5, `Switch ${i + 1} on`); } w.press[4] = true; yield* hold(s, 0.4, "Pressed it"); w.press[4] = false; yield* hold(s, 16, "Counting down"); w.press = []; yield* hold(s, 1, "Switches off"); } };

export const prop: Recipe = {
  id: "prop", name: "Prop or prank", how: ["gadget"], what: "a pretend gadget, spooky prop or prank with lights or sounds: eyes blinking in the dark, a toy control panel with a countdown, a monster scanner, a sonic wand, a talking doll or talking present, a glowing treasure chest, a hidden cricket",
  like: "prop props prank toy gadget halloween decoration ghost eyes glowing eyes blinking eyes monster eyes control panel mission control desk dispatch console cockpit scanner monster detector ghost detector communicator tricorder sonic screwdriver wand talking doll talking toy talking box talking card voice box sound box voice recorder valentine gift present booby trap treasure chest glowing chest briefcase cricket chirper beeper annoying thing noise prank throwie companion rotary phone", not: /rocket|launcher|\br\/?c\b|drone|walks|rolls about|drives/,
  hears: [[/\beyes?\b|lurking|hedge|bushes/, { kind: "eyes" }], [/panel|console|mission control|cockpit|dispatch|launch|spaceship/, { kind: "panel" }], [/scanner|detector|communicator|tricorder|monster.?b|creepy critters/, { kind: "scanner" }], [/sonic|screwdriver|\bwand\b|laser sword|light ?saber/, { kind: "wand" }], [/talk|speak|voice|\bsays?\b|sings?|singing|doll|puppet|scream|laugh|record(s|ed|ing|er)?\b|booby|companion|chatbot/, { kind: "talker" }], [/treasure|chest\b|briefcase/, { kind: "chest" }], [/cricket|chirp|beeping|annoy|squeak/, { kind: "chirper" }],
    [/gift|present\b|valentine|\bcard\b/, { kind: "talker", when: "open" }], [/shak(e|es|ing|en)|pick(ed|s)? (it )?up|mov(ed|ing)\b/, { when: "shake" }], [/walks? past|motion|movement|visitors?|trick.or.treat|booby/, { when: "move" }], [/opens?\b|opened|lid/, { when: "open" }], [/squeez|press|button|hug/, { when: "press" }], [/in the dark|at night|gets dark/, { when: "dark" }], [/\bred\b/, { colour: "red" }], [/\bgreen\b/, { colour: "green" }], [/\bblue\b/, { colour: "blue" }], [/purple|violet/, { colour: "purple" }], [/yellow|amber|orange|gold/, { colour: "amber" }], [/\busb\b|plugged in/, { power: "usb" }]],
  slots: [
    { id: "kind", name: "Kind", says: "what it is", pick: { talker: "a small sound box that talks from inside a doll, a present or a drawer", eyes: "a pair of glowing eyes that blink in the dark", panel: "a control panel with switches, lights, a knob and a countdown", scanner: "a hand-held monster scanner with a sweep of lights and an all-clear", wand: "a wand with a glowing tip and a warbling sound", chest: "a treasure chest that glows gold when it's opened", chirper: "a little bug that chirps now and then and is hard to find" }, usual: "talker" },
    { id: "when", name: "Set off by", says: "what sets it off", pick: Object.fromEntries(Object.entries(WOKE).map(([id, w]) => [id, w.says])), usual: "press", can: (v) => ({ eyes: ["dark", "now", "move"], panel: ["press"], scanner: ["press"], wand: ["press", "shake"], talker: ["press", "shake", "open", "move"], chest: ["open"], chirper: ["now", "dark"] })[v.kind as Kind] },
    { id: "sound", name: "Sound", says: "what it sounds like", pick: { own: "noises it makes itself", files: "your own voice or any sound, off a memory card", none: "none: only its lights" }, usual: "own", can: (v) => ({ eyes: ["none"], panel: ["own"], scanner: ["own"], wand: ["own"], talker: ["files"], chest: ["own", "files", "none"], chirper: ["own"] })[v.kind as Kind] },
    { id: "colour", name: "Colour", says: "the colour of its lights", pick: { green: "green", red: "red", amber: "gold", blue: "blue", purple: "purple", white: "white" }, usual: "green", can: (v) => (v.kind === "chest" ? ["amber", "white", "green", "blue", "red", "purple"] : ["green", "red", "amber", "blue", "purple", "white"]) },
    { id: "power", name: "Power", says: "what it runs on", pick: { battery: "a battery it charges by USB", usb: "a phone charger or a power bank" }, usual: "battery", can: (v) => (["scanner", "wand", "chirper", "chest"].includes(String(v.kind)) || (v.kind === "talker" && v.when !== "move") ? ["battery"] : ["battery", "usb"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, when = v.when as When, W = WOKE[when], files = v.sound === "files", loud = v.sound !== "none", tone = COLOURS[v.colour as keyof typeof COLOURS], dark = kind === "eyes" || kind === "chirper", k = make("prop", { eyes: "Eyes in the dark", panel: "Mission control", scanner: "Monster scanner", wand: "Sonic wand", talker: "Talking box", chest: "Treasure chest", chirper: "Chirping bug" }[kind], dark ? { ...look, color: INKY } : look);
    // ---- its lights ----
    const run = (name: string) => ribbon([[0, -75, 0], [0, 75, 0]], 60, () => [0, 0, 1], name), l: Lights[] = kind === "eyes" ? [ring(7), ring(7, "other")] : kind === "panel" ? [stick()] : kind === "scanner" ? [ring(16)] : kind === "wand" ? [ring(7)] : kind === "chest" ? [run("dot"), run("other")] : [], n = l.reduce((s, x) => s + x.n, 0), leds: Leds[] = kind === "chirper" ? [{ tint: "red", n: 1, lamp: "dot0", as: "Light" }] : [];
    // ---- what it's made of ----
    const levers = ["Fuel", "Air", "Radio", "Heat"].map((as): Use => ({ m: { ...SHELF.button, id: "toggle", name: "Toggle switch", ...toggle(), price: 0.8 }, as })), sound: Use[] = !loud ? [] : files ? [use("player", "Sound board")] : kind === "chirper" ? [use("beeper", "Beeper")] : [use("speaker", "Speaker")], button: Use = { m: { ...SHELF.arcade, buy: pushButton(kind === "wand" ? 16 : 30, look.accent, 3, { name: kind === "wand" ? "16 mm push button" : "30 mm arcade button" }).buy, seat: pushButton(kind === "wand" ? 16 : 30, look.accent, 3).seat }, as: "Button" };
    const uses: Use[] = kind === "panel" ? [...levers, { m: { ...SHELF.dome, buy: pushButton(60, "#d6301f", 7, { name: "60 mm dome button", dome: true }).buy }, as: "Launch" }, use("digits", "Countdown"), use("pot", "Thrust"), ...sound] : kind === "chest" ? [use("reed", "Lid contact"), ...sound] : [...(W.part ? [W.part[0] === "push" ? button : use(W.part[0], W.part[1])] : []), ...sound];
    const did = DOES[kind]({ files, loud, when }), prog = { ...program(k.m.name, [["COUNT", n, "how many lights there are"], ["COLOUR", [...tone], "red, green and blue, 0 to 255"], ...(W.nums ?? []), ...(did.nums ?? [])], [...(["panel", "scanner", "chest"].includes(kind) || (kind === "chirper" && when === "now") ? [] : [W.code]), did.code], did.every ?? 40), ...(kind === "chirper" ? { doze: true, deep: ["again"] } : {}) }, most = kind === "chest" ? 0.6 : kind === "panel" ? 0.4 : 0.8;
    const cell = v.power === "battery", g = gadget(k, { uses, lights: l, leds, feed: cell ? "cell" : "usb", prog, most, hours: cell ? { eyes: 8, panel: 6, scanner: 5, wand: 4, talker: 24, chest: 10, chirper: 240 }[kind] : undefined, about: did.nums?.length ? `Set off by ${W.says.replace(/:.*/, "")}` : k.m.name, first: kind === "panel" ? ["launch"] : kind === "chest" ? ["open"] : W.try ? [W.try] : [], pokes: kind === "panel" ? [LAUNCH] : when === "open" && kind === "talker" ? [LIFT] : [], world: when === "dark" ? { lux: 4 } : when === "open" && kind === "talker" ? { lux: 0 } : {}, haste: kind === "chirper" ? 60 : undefined, clips: kind === "chest" ? ["a choir"] : ["the first thing you recorded", "the second", "the third"], lamps: kind === "eyes" ? [{ name: "dot", n: 7 }, { name: "other", n: 7 }, { name: "pane", n: 2 }] : kind === "chest" ? [{ name: "dot", n: n / 2 }, { name: "other", n: n / 2 }, { name: "pane", n: 1 }] : kind === "wand" ? [{ name: "dot", n: 7 }, { name: "pane", n: 1 }] : undefined });
    const glow = (s: Solid, lamp: string, c = "#f3efe0") => ({ s, c, shine: "glow" as const, lamp }), spk: Fit | string = files ? { as: "Speaker", seat: SHELF.speaker.seat!, buy: SHELF.speaker.buy, wires: 2 } : "Speaker", finds: Finding[] = []; let c: Cased, use_ = "", held = false, each: ((s: { drive(id: string, v: number): void }, open: boolean) => void) | undefined;
    if (kind === "eyes") {
      const eye = (as: string, i: number, s: number): Fit => ({ as, seat: { w: 52, h: 43, deep: 13, proud: 0, hole: plate(lid(44, 30, s), 14, [], [0, 0, -7]), rim: join(cut(rod(14, 4, "z", [0, 0, -WALL - 10.8], 40), rod(11.8, 20, "z", [0, 0, -WALL - 10], 40), box(9, 40, 9, [0, 0, -WALL - 14.2])), ...[-1, 1].map((q) => join(box(12, 2.2, 13, [0, q * 19.6, -WALL - 6.4]), box(12, 8, 4, [0, q * 16.6, -WALL - 10.8])))), fix: "a printed collar and two dabs of hot glue" }, buy: l[i].module.buy, wires: 3, sunk: WALL + 9.2 });
      c = cased(k, g.p, { hold: "wall", rows: [[eye("Left eye", 0, -1), eye("Right eye", 1, 1)], ...(when === "move" ? [["Movement sensor"]] : when === "dark" ? [["Light sensor"]] : [])], gap: 6, r: 12, port: "down", least: [124, 64], add: ({ W: w, H }) => [-1, 1].map((s) => hull(box(34, 3, 5, [s * (w / 2 - 19), H / 2 - 3, -4.5]), box(5, 3, 4, [s * (w / 2 - 9), H / 2 + 26, -4]))) }); held = true;
      [["Left eye", -1], ["Right eye", 1]].forEach(([as, s], i) => { const [x, y] = c.spots[as as string], thick = WALL + 0.6; k.made(c.link, "eye", as as string, join(plate(lid(44, 30, s as number, -0.3), thick, [], [0, 0, -thick]), plate(lid(44, 30, s as number, 2.4), 1, [], [0, 0, -thick - 1])), "petg", { at: [x, y, 0], color: "#efeee2", size: "49 × 36 × 4 mm", note: "Print the black slit first, two layers thick, then the eye on top of it in white or clear", fix: "hot glue round its rim, from behind", more: [bit(hull(...[-10.5, 10.5].map((q) => rod(0.8, 0.5, "z", [0, q - 1.4, 0.05], 12)), rod(3.4, 0.5, "z", [0, -1.4, 0.05], 24)), INKY)] }).bits.forEach((b, j) => { if (!j) Object.assign(b, { shine: "glow", lamp: `pane${i}` }); }); });
      const best = 0.052 / Math.tan((3 / 60) * (PI / 180)); finds.push(finding({ id: "two", name: "Seen as two eyes from", value: best, limit: 20, unit: "m", better: "more", says: `From up to ${R(best)} m away it still looks like two eyes and not one light.`, how: "Two lights 52 mm apart have to look at least three sixtieths of a degree apart", source: "Sharp eyes part two lights one sixtieth of a degree apart. This asks for three times that" }), bright(lumens(n, most, tone) * THROUGH.print, "seen", 0.5)); use_ = "Hang it in a dark window, or in a hedge on a dry night with a bag over its back. It hangs on two nails or on a string through its two slots.";
    } else if (kind === "panel") {
      const bar: Fit = { as: "Lights", seat: l[0].module.seat!, buy: l[0].module.buy, wires: 3, sunk: 5.2 }; c = cased(k, g.p, { hold: "flat", rows: [["Countdown", bar], ["Fuel", "Air", "Radio", "Heat", "Thrust"], [spk, "Launch"]], gap: 9, r: 10, panel: INKY, port: "up", least: [176, 150], marks: (q) => [...under({ Fuel: ["FUEL", 14], Air: ["AIR", 14], Radio: ["RADIO", 14], Heat: ["HEAT", 14], Thrust: ["THRUST", 14] }, IVORY, 3.6)(q), ...[-1, 1].map((s): Mark => ({ c: "#e8b62c", s: (t) => { const [x, y] = q.spots.Launch; return join(...[0, 1, 2, 3, 4, 5].map((i) => put(box(3.4, 12, t, [0, 0, t / 2]), [x + s * (39 + 0), y - 25 + i * 10, 0], [0, 0, -38]))); } }))] });
      finds.push(readable(14, 1.5), heard("speaker", 2, 60, "people talking")); use_ = "Throw all four switches, so the bar goes green, then press the big button. Pressing it again stops the count.";
    } else if (kind === "scanner") {
      const spots = l[0].spots, face: Fit = { as: "Lights", seat: { w: 54, h: 54, deep: 5, proud: 0, hole: join(...spots.map(([x, y]) => rod(2.6, 14, "z", [x, y, 0], 20))), fix: "four dabs of hot glue" }, buy: l[0].module.buy, wires: 3, sunk: WALL + 2.8, round: true }; c = cased(k, g.p, { hold: "hand", rows: [[face], [spk], ["Button"]], r: 16, gap: 5, least: [78, 150], marks: (q) => { const [x, y] = q.spots.Lights; return [5.5, 11].map((r): Mark => ({ c: look.accent, s: (t) => put(cut(rod(r + 0.8, t, "z", [0, 0, t / 2], 40), rod(r - 0.8, 9, "z", [0, 0, 0], 40)), [x, y, 0]) })).concat([{ c: look.accent, s: (t) => put(hull(rod(0.9, t, "z", [0, 0, t / 2], 12), rod(0.9, t, "z", [9, 9, t / 2], 12)), [x, y, 0]) }]); } });
      for (const s of [-1, 1]) k.made(c.link, "antenna", "Antenna", join(rod(5, 4, "y", [0, 2, 0], 24), rod(2.2, 24, "y", [0, 14, 0], 16), ball(5.2, [0, 28, 0])), "pla", { at: [s * (c.W / 2 - 20), c.H / 2 - 0.02, -c.D / 2], color: look.accent, size: "⌀10 × 33 mm", note: "Print it standing on its foot", fix: "superglue" }); finds.push(heard("speaker", 2, 50, "a bedroom")); use_ = "Press the button and point it under the bed. It searches faster and faster, then goes green: all clear.";
    } else if (kind === "wand") {
      const tip: Block = { id: "tip", w: 27, h: 13, tall: 27, side: "up", build: ({ x, edge, z }) => { k.buy(0, { ...l[0].module.buy, fix: "three dabs of hot glue" }, [x, edge - WALL - 4.5, z + 14], [-90, 0, 0]); return { side: [rod(10.4, 14, "y", [x, edge, z + 14], 40)] }; } }; let up = 0, mid = 0; const was = tip.build; tip.build = (q) => { up = q.z + 14; mid = q.x; return was(q); };
      c = cased(k, g.p, { hold: "hand", rows: [["Button"], [spk]], r: 13, gap: 6, least: [40, 130], most: 54, turn: [0, 0, -78], also: [tip], marks: ({ W: w, H }) => [0, 1, 2, 3].map((i): Mark => ({ c: look.accent, s: (t) => box(w - 16, 2, t, [0, -H / 2 + 14 + i * 5, t / 2], 0.9) })) });
      const cap = (r: number, h: number): Solid => join(rod(r, h, "y", [0, h / 2, 0], 40), ball(r, [0, h, 0])); k.made(c.link, "tip", "Glowing tip", cut(join(cap(10, 17), rod(11.6, 1.2, "y", [0, -WALL - 0.6, 0], 40), rod(10, WALL + 1, "y", [0, -WALL / 2, 0], 40)), cap(8.6, 17), rod(8.6, 12, "y", [0, -2, 0], 40)), "petg", { at: [mid, c.H / 2, up], color: "#f3f6f1", size: "⌀20 × 27 mm", note: "Clear or white, one wall thick (vase mode)", fix: "hot glue on its rim, from inside" }).bits.forEach((b) => Object.assign(b, { shine: "glow", lamp: "pane0" }));
      k.made(c.link, "claws", "Claws", join(cut(rod(14.6, 5, "y", [0, 2.5, 0], 48), rod(10.7, 30, "y", [0, 0, 0], 48)), ...[45, 135, 225, 315].map((a) => put(join(hull(box(3.4, 4, 3.6, [0, 3, 12.8]), box(3.4, 3, 3.4, [0, 20, 15.4])), hull(box(3.4, 3, 3.4, [0, 20, 15.4]), box(3.4, 2.4, 2.4, [0, 31, 9.6]))), [0, 0, 0], [0, a, 0]))), "pla", { at: [mid, c.H / 2, up], color: look.accent, size: "⌀35 × 33 mm", note: "Print it ring down", fix: "superglue round its ring" }); finds.push(heard("speaker", 1, 50, "a living room"), bright(lumens(n, most, tone) * THROUGH.print, "seen")); use_ = when === "press" ? "Hold the button down: it glows and warbles until you let go." : "Swing it: it glows and warbles while it moves.";
    } else if (kind === "talker") {
      const desk = when === "move", inBox = when === "shake" || when === "open"; c = cased(k, g.p, { hold: desk ? "desk" : "hand", rows: [[spk], ...(when === "press" ? [["Button"]] : when === "open" ? [["Light sensor"]] : when === "move" ? [["Movement sensor"]] : [])], r: 9, gap: 5, least: desk ? [72, 72] : [62, 62], ...(inBox ? { at: ({ D }) => [0, 0, D + 3.6] as Vec } : when === "press" ? { at: ({ D, H }) => [112 + H / 2, 0, D] as Vec } : {}) });
      if (inBox) { present(k, max(c.W, c.H) + 62, max(c.W, c.H) + 78, c.D + 46, look.accent); held = true; } else if (when === "press") { teddy(k, [0, 0, 0]); held = true; }
      finds.push(heard("speaker", inBox || when === "press" ? 1 : 3, 55, "people talking, even through cloth or card")); use_ = { press: "Tuck it into the stuffing behind the tummy with its button just under the cloth, and sew the seam up with a few big stitches, so you can get it out to charge.", shake: "Switch it on last of all, lay it in the box with a sheet of tissue over it, and close the lid without tipping it.", open: "Lay it face up in the box and close the lid. It speaks when light falls on it.", move: "Stand it on a shelf where it can see the doorway.", now: "", dark: "" }[when];
      each = when === "open" ? (s, open) => s.drive("lid", open ? -1.85 : 0) : undefined; if (when === "open") k.drive("lid", k.m.links.findIndex((x) => x.name === "lid"), { kp: 0.6, kd: 0.03, max: 1, top: 5 });
    } else if (kind === "chest") {
      const lid_ = chest(k, look.color), end = -CL / 2 + 4; c = cased(k, g.p, { hold: "flat", name: "Electronics box", port: "left", rows: loud ? [[spk]] : [], r: 6, least: [154, 100], exits: { "Lid contact": "left" }, leads: ["Lights"], at: ({ D }) => [0, 0, D + 4.4] }); const top = c.D + 4.42;
      l.forEach((q, i) => k.buy(k.root, { ...q.module.buy, fix: "its own sticky back" }, [i ? 36 : -36, 0, top])); k.buy(k.root, { ...SHELF.reed.buy, bits: [SHELF.reed.buy.bits[0]], fix: "its own sticky pad and two small screws" }, [0, end + 0.02, CH - 9], [-90, 0, 0]); k.buy(lid_, { ...part("reed-magnet", "Its magnet", 0.006, 0, [bit(box(28, 15, 8.5, [0, 0, 4.25], 1), "#f0efe8")], { size: "28 × 15 × 8.5 mm" }), fix: "its own sticky pad" }, [CW / 2 + 4.5, end + 0.02, 9.4], [-90, 0, 0]);
      const e = c.exits["Lid contact"]; lead(k, "Lead (comes with the contact)", [[e.at[0], e.at[1] + 8, e.at[2]], [e.at[0], e.at[1] - 6, e.at[2]], [(e.at[0] + 22) / 2, end + 3, (e.at[2] + FLOOR) / 2], [22, end + 2.6, FLOOR], [21, end + 2.4, CH - 20], [15.4, end + 4, CH - 10], [13, end + 4, CH - 9]], 1.4, "#e9e7de"); const f = c.exits.Lights; lead(k, "Three-core lead, 300 mm", [[f.at[0], f.at[1] - 8 * f.d[1], f.at[2]], [f.at[0], f.at[1] + 7 * f.d[1], f.at[2]], [f.at[0] + 6, f.at[1] + 9 * f.d[1], top - 6], [36, 80, top + 3], [36, 73, top + 1.6]], 1.4, INKY, { price: 0.3, search: "3 core JST SM lead 22 AWG" }); lead(k, "Short lead between the strips", [[-36, -73, top + 1.6], [-34, -80, top + 3], [0, -81, top + 4], [34, -80, top + 3], [36, -73, top + 1.6]], 1.4, INKY, { price: 0.2 });
      const coins = Array.from({ length: 26 }, (_, i): Solid => { const a = i * 2.4, r = 6 + 9.2 * Math.sqrt(i); return put(rod(11, 2, "z", [0, 0, 0], 32), [cos(a) * r * 0.82, sin(a) * r * 1.5, FLOOR + 3.4 + (i % 3) * 2.1 + max(0, 5 - i * 0.3)], [i % 3 ? 8 * sin(i * 3) : 0, i % 3 ? 8 * cos(i * 5) : 0, 0]); }); k.made(k.root, "coins", "Your treasure", ball(1, [0, 0, FLOOR + 2], [46, 76, 6]), "brass", { own: true, kg: 1e-5, size: "yours", color: GOLD, more: [bit(join(...coins), GOLD)] }).bits.forEach((b) => (b.shine = "metal"));
      k.drive("lid", lid_, { kp: 3, kd: 0.12, max: 3, top: 4 }); held = true; each = (s, open) => s.drive("lid", open ? -1.75 : 0); finds.push(bright(lumens(n, most, tone) * THROUGH.print, "mood", 0.5)); if (loud) finds.push(heard("speaker", 1.5, 50, "a living room")); use_ = "Lay your treasure on the false floor, with gaps for the glow to come through, and shut the lid. To charge it, lift out the false floor and then the box.";
    } else {
      const eye: Fit = { as: "Light", seat: { w: 9, h: 9, deep: 9, proud: 4, hole: rod(2.65, 14, "z", [0, 0, 0], 24), fix: "a press fit, with a dab of hot glue behind" }, buy: led5("red", "dot0"), wires: 2, sunk: 1.4 }; c = cased(k, g.p, { hold: "hand", round: true, name: "Body", port: "down", rows: [[eye], ["Beeper"], ...(when === "dark" ? [["Light sensor"]] : [])], add: ({ W: w }) => legs(w / 2), marks: ({ W: w }) => [{ c: look.accent, s: (t) => cut(rod(w / 2 - 6, t, "z", [0, 0, t / 2], 64), rod(w / 2 - 8, 9, "z", [0, 0, 0], 64), box(w, 24, 20, [0, w / 2 - 6, 0])) }, { c: look.accent, s: (t) => box(1.6, w / 2 - 13, t, [0, -w / 4 + 1, t / 2], 0.7) }] });
      for (const [x, y] of [[-14, 0], [14, 0]] as V2[]) k.buy(c.link, part("magnet-10x3", "Neodymium magnet, ⌀10 × 3 mm", 0.0018, 0.3, [metal(rod(5, 3, "z", [0, 0, -1.5], 32), "#d9dcdf")], { size: "⌀10 × 3 mm", search: "10x3 mm neodymium magnet", fix: "superglue on the outside of its back" }), [x, y, -c.D]); k.note("warn", "Magnets", "Strong magnets are dangerous if swallowed. Keep it away from small children, or leave the magnets off and use sticky pads."); finds.push(heard("beeper", 5, 35, "a quiet room")); use_ = "Stick it under a steel shelf or behind a radiator grille. It chirps for a second every few minutes.";
    }
    if (files) k.note("ok", "Your sounds", "Use sounds you've made yourself or that are free to use.");
    return g.done({ boxes: [c], finds, ...(held ? kind === "eyes" ? { held: true } : { held: true, where: ["bench"] } : ["scanner", "wand", "chirper"].includes(kind) || (kind === "talker" && when !== "move") ? { loose: true } : {}), ...(held ? { hint: "" } : {}), each: each ? (_st, s, w) => each!(s, kind === "chest" ? w.open : w.lux > 100) : undefined, steps: [...(files ? [{ title: "Put your sounds on the card", text: `Record them on a phone, save them as MP3 files, and copy them into a folder called mp3 on the memory card, named 0001.mp3${kind === "chest" ? "" : ", 0002.mp3 and 0003.mp3"}. Push the card into the sound board.`, items: ["dfplayer"] }] : []), ...(kind === "chest" ? [{ title: "Put the chest together", text: "Push the 3 mm rod through the knuckles of the chest and the lid. Stick the two light strips along the top of the electronics box, one each side of the grille, and lay the box in the bottom of the chest. Stick the contact inside one end, just under the rim, and its magnet above it in the lid, so they meet when it's shut. Lead its wire down through the notch, then drop the false floor onto its ledges.", items: ["chest", "chest-lid", "rod-3x150", "glow", "reed", "reed-magnet"], when: "after" as const }] : [])], use: use_, from: kind === "eyes" ? undefined : [1, -0.5, 0.62], far: 0.95 });
  },
  ready: [{ ask: "A box for inside my daughter's teddy that says something when she hugs it", name: "Teddy's voice", blurb: "Give the bear a squeeze and it says one of three things you recorded.", set: { kind: "talker", when: "press", sound: "files", colour: "green", power: "battery" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "TED" } }],
};
