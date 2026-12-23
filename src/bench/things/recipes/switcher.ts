// Remote switches and home helpers: something happens, and it works a plug, the light switch, a bolt, the telly, a fan or the garage door for you.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part } from "../../machine/shelf";
import { box, cone, cut, hull, join, put, rod, spin, type Solid } from "../../machine/solid";
import { add, euler, turned, type Vec } from "../../sim/engine";
import { cased, gadget, lead, led5, program, pushButton, SERVO_OUT, SHELF, trail, typing, use, WHEN, type Block, type CaseAsk, type Cased, type Fit, type Leds, type Mark, type Num, type Use } from "../electric";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, sin, cos, PI } = Math, INKY = "#1f2023", RAD = PI / 180;
type Works = "plug" | "switch" | "lock" | "tv" | "fan" | "garage"; type When = "button" | "clap" | "phone" | "card" | "code" | "remote" | "dusk" | "hours" | "warm" | "move";
/** Starts off, unlike a lamp. */
const off = (id: keyof typeof WHEN) => WHEN[id].code.replace("lit = True\n", "lit = False\n");
const SETS: Record<When, { says: string; parts: [id: string, as: string][]; nums?: Num[]; code: string; try: string }> = {
  button: { says: "a big button", parts: [["arcade", "Button"]], code: off("press"), try: "press" },
  clap: { says: "two claps", parts: [["ear", "Microphone"]], nums: WHEN.clap.nums, code: off("clap"), try: "clap" },
  phone: { says: "your phone, from anywhere", parts: [], try: "write", code: `lit = False
def on(t):  # send it the word on or off from the app. Anything else changes it over
    global lit
    words = mail().lower().strip()
    if words:
        lit = words in ("on", "open") or not lit and words not in ("off", "shut")
    return lit` },
  card: { says: "a card or key tag held against it", parts: [["card", "Card reader"]], try: "card", code: `lit = False
mine = kept("card", "")  # the first card it ever sees becomes yours
there = ""
def on(t):
    global lit, mine, there
    c = card()
    fresh, there = c != "" and c != there, c
    if fresh and not mine:
        mine = c
        keep("card", c)
    if fresh and c == mine:
        lit = not lit
    return lit` },
  code: { says: "a secret number on a keypad", parts: [["keypad", "Keypad"]], nums: [["CODE", "2580", "the secret number. Change it"]], try: "code", code: `lit = False
typed = pressing = ""
def on(t):
    global lit, typed, pressing
    k = key()
    if k and k != pressing:
        typed = (typed + k)[-len(CODE):]
    pressing = k
    if typed == CODE:
        typed = ""
        lit = not lit
    return lit` },
  remote: { says: "any old infrared remote control", parts: [["irin", "Infrared eye"]], try: "remote", code: `lit = False
mine = kept("key", [])  # the first key it ever hears becomes yours
took = -9999
def alike(a, b):  # every flash as long as the one it learnt, give or take a quarter
    return len(a) == len(b) and all([abs(x - y) < 100 + y / 4 for x, y in zip(a, b)])
def on(t):
    global lit, mine, took
    heard = listen()
    if heard and len(heard) > 8:
        if not mine:
            mine = heard
            keep("key", mine)
        if alike(heard, mine) and t - took > 400:  # most remotes say it more than once
            lit = not lit
            took = t
    return lit` },
  dusk: { says: "it getting dark", parts: [["ldr", "Light sensor"]], nums: WHEN.dusk.nums, code: WHEN.dusk.code, try: "dark" },
  hours: { says: "the time of day", parts: [], nums: WHEN.hours.nums, code: WHEN.hours.code, try: "later" },
  warm: { says: "the temperature: a thermostat with a knob and a screen", parts: [["oled", "Screen"], ["pot", "Knob"], ["sht31", "Thermometer"]], try: "cold", nums: [["COLDEST", 5, "°C with the knob right down"], ["WARMEST", 30, "and right up"], ["WAY", 1, "1 for something that heats, -1 for something that cools"], ["SLACK", 0.5, "°C either side, so it isn't on and off all day"], ["WARMTH", 1, "°C that its own boards add. Check it against a thermometer you trust"]], code: `lit = False
def on(t):
    global lit
    wish = round((COLDEST + (WARMEST - COLDEST) * dial()) * 2) / 2
    room = temp() - WARMTH
    gap = (room - wish) * WAY
    if gap < -SLACK:
        lit = True
    elif gap > SLACK:
        lit = False
    wipe()
    say(0, "Room")
    big("%.1f" % room)
    say(5, "set to %.1f %s" % (wish, "on" if lit else ""))
    done()
    return lit` },
  move: { says: "somebody coming into the room", parts: [["pir2", "Movement sensor"]], nums: WHEN.move.nums, code: WHEN.move.code, try: "walk" },
};
const WORKS: Record<Works, { says: string; parts: [id: string, as: string][]; nums?: Num[]; code: string }> = {
  plug: { says: "a lamp, a heater or anything else with a plug", parts: [["plug", "Smart plug"]], code: `def work(yes, t):
    plug(yes)` },
  switch: { says: "the light switch on the wall, with a little arm that presses it", parts: [["servo", "Arm"]], nums: [["PRESS_ON", 122, "degrees that press the on end of the switch"], ["PRESS_OFF", 58, "degrees that press the off end"], ["REST", 90, "degrees that keep out of the way, so a hand can work it too"]], code: `said = None
leant = -9999
def work(yes, t):  # leans on one end of the switch for half a second, then gets out of the way
    global said, leant
    if yes != said:
        said, leant = yes, t
    swing((PRESS_ON if yes else PRESS_OFF) if t - leant < 600 else REST)` },
  lock: { says: "a bolt on a cupboard, a box or a shed", parts: [["servo", "Bolt"]], nums: [["OPEN", 130, "degrees with the bolt drawn back"], ["SHUT", 50, "degrees with the bolt right out"]], code: `def work(yes, t):
    swing(OPEN if yes else SHUT)` },
  tv: { says: "a telly, a hi-fi or lights that have an infrared remote", parts: [["irout", "Infrared lamp"], ["irin", "Infrared eye"]], nums: [["LEARNS", 30, "seconds after it's switched on when it will learn a new key"]], code: `code = kept("code", [])  # learnt from your own remote
said = False
deaf = 0
def work(yes, t):
    global code, said, deaf
    came = listen()
    if came and len(came) > 8 and deaf <= t < LEARNS * 1000:
        code = came
        keep("code", code)
    if yes != said:
        said = yes
        if code:
            beam(code)
        deaf = t + 600  # it would hear itself` },
  fan: { says: "a fan that blows warm or damp air out", parts: [["fan", "Fan"]], code: `def work(yes, t):
    spin(yes)` },
  garage: { says: "the wall button of a garage door or a gate", parts: [["relay", "Relay"]], code: `said = False
pushed_at = -9999
def work(yes, t):  # the opener has one button. This presses it for half a second, whichever way the door has to go
    global said, pushed_at
    if yes != said:
        said, pushed_at = yes, t
    power(t - pushed_at < 500)` },
};
const STEP = `state = False
went = 0
def step(t):
    global state, went, lit
    wants = on(t)
    if wants != state:
        state, went = wants, t
    if LASTS and state and t - went > LASTS * 1000:
        state = lit = False
    work(state, t)
    dot(0, (255, 255, 255) if state else (0, 0, 0))
    show()`;

// ---- signs for the front ----
/** Arcs like the ones on a Wi-Fi sign, over the light. */
const arcs = (at: [number, number], radii: number[], mid: number, wide: number, c: string): Mark[] => radii.map((r) => ({ c, s: (t) => join(...Array.from({ length: 9 }, (_, i): Solid => { const a = (mid - wide + (2 * wide * i) / 8) * RAD, b = (mid - wide + (2 * wide * (i + 1)) / 8) * RAD, p = [at[0] + r * cos(a), at[1] + r * sin(a)], q = [at[0] + r * cos(b), at[1] + r * sin(b)]; return i > 7 ? rod(1.1, t, "z", [p[0], p[1], t / 2], 16) : hull(rod(1.1, t, "z", [p[0], p[1], t / 2], 12), rod(1.1, t, "z", [q[0], q[1], t / 2], 12)); })) }));
const rays = (at: [number, number], c: string): Mark[] => Array.from({ length: 12 }, (_, i) => ({ c, s: (t) => put(box(i % 2 ? 4 : 7, 1.8, t, [i % 2 ? 9.5 : 11, 0, t / 2], 0.8), [...at, 0], [0, 0, i * 30]) }));
const face = (at: [number, number], c: string): Mark[] => [{ c, s: (t) => join(cut(rod(19, t, "z", [...at, t / 2], 64), rod(17, 9, "z", [...at, 0], 64)), hull(rod(1, t, "z", [at[0], at[1] + 6, t / 2], 12), rod(1, t, "z", [at[0], at[1] + 13.5, t / 2], 12)), hull(rod(1, t, "z", [at[0] + 5, at[1] - 3, t / 2], 12), rod(1, t, "z", [at[0] + 9, at[1] - 5.4, t / 2], 12)), rod(17.6, 0.01, "z", [...at, 0.005], 6)) }];

// ---- what it works, drawn where it goes ----
/** Where a point on a part has ended up, in the front's own measurements. */
const found = (k: Thing, type: string, p: Vec): Vec => { const i = k.m.items.find((x) => x.type === type)!; return add(i.at, turned(euler(i.turn), p)); };
/** A bedside lamp that comes on when the plug does, or a little heater. */
function lampOf(k: Thing, at: Vec, plugAt: Vec, wall: boolean, heater: boolean): void {
  if (!wall) {
    if (heater) k.made(k.root, "heater", "Your heater", cut(join(box(110, 150, 196, [0, 0, 104], 26), box(96, 130, 8, [0, 0, 4], 3)), ...Array.from({ length: 11 }, (_, i) => box(8, 118, 6, [56, 0, 58 + i * 10], 2.6))), "petg", { own: true, at, kg: 1e-5, size: "yours", color: "#eceae4", more: [bit(box(2, 122, 118, [46, 0, 108]), "#3a3b3e"), bit(join(rod(15, 12, "z", [0, -30, 207], 40), rod(15, 12, "z", [0, 30, 207], 40)), "#3a3b3e"), { s: rod(2.2, 1, "x", [55, 0, 184], 20), c: "#3a3b3e", shine: "glow", lamp: "room" }] });
    else k.made(k.root, "lamp", "Your lamp", join(spin([[0, 0], [42, 0], [42, 7], [12, 13], [7, 20], [6, 96], [0, 96]], [0, 0, 0], "z", 48)), "oak", { own: true, at, kg: 1e-5, size: "yours", color: "#8a5a35", more: [{ s: cut(cone(62, 44, 84, "z", [0, 0, 138]), cone(60.6, 42.6, 90, "z", [0, 0, 138])), c: "#efe3c8", shine: "glow", lamp: "room" }] });
    const block: Vec = [plugAt[0], plugAt[1], 0]; k.made(k.root, "socket", "Your socket", join(box(150, 58, 30, [30, 0, 15], 8)), "petg", { own: true, at: block, kg: 1e-5, size: "yours", color: "#e9e7e0" }); k.buy(k.root, { ...SHELF.plug.buy, fix: "pushes into the socket" }, [block[0], block[1], 30]);
    k.made(k.root, "lamp-plug", "The lamp's plug", join(box(30, 30, 22, [0, 0, 11], 5), rod(4, 14, "x", [-19, 0, 11])), "petg", { own: true, at: [block[0], block[1], 67.2], kg: 1e-5, size: "yours", color: INKY }); const s = Math.sign(block[1]); lead(k, "The lamp's lead", [[block[0] - 25, block[1], 78], [block[0] - 48, block[1], 70], [block[0] - 58, block[1] - s * 20, 12], [at[0] - 46, block[1] * 0.4, 4.6], [at[0] - 40, at[1] * 0.5, 4.6], [at[0] - 41, at[1], 5]], 2.6, INKY, { price: 0, kg: 1e-5, type: "cable-yours", fix: "yours already" });
    return;
  }
  k.made(k.root, "socket", "Your socket", box(9, 86, 86, [4.5, 0, 0], 2), "petg", { own: true, at: plugAt, kg: 1e-5, size: "yours", color: "#f3f1ea" }); k.buy(k.root, { ...SHELF.plug.buy, fix: "pushes into the socket" }, [plugAt[0] + 9, plugAt[1], plugAt[2]], [0, 90, 0]);
  k.made(k.root, "lamp-plug", "The plug of whatever it works", join(box(22, 30, 30, [11, 0, 0], 5), rod(4, 14, "z", [11, 0, -19])), "petg", { own: true, at: [plugAt[0] + 46.2, plugAt[1], plugAt[2]], kg: 1e-5, size: "yours", color: INKY }); lead(k, "Its lead", [[plugAt[0] + 57, plugAt[1], plugAt[2] - 24], [plugAt[0] + 54, plugAt[1], plugAt[2] - 46], [plugAt[0] + 18, plugAt[1] - 4, plugAt[2] - 80], [plugAt[0] + 6, plugAt[1] + 3, plugAt[2] - 120]], 2.6, INKY, { price: 0, kg: 1e-5, type: "cable-yours", fix: "yours already" });
}
/** Room for the bolt and the servo that slides it, against the left-hand wall. `X` counts inwards from the outside of that wall. */
const SHAFT = 34, ARM = 13, THROW = ARM * sin(40 * RAD), boltAt = { y: 0, z: 0, edge: 0 };
const M2SCREW = (long: number) => part(`screw-m2x${long}`, `M2 × ${long} mm self-tapping screw`, 0.0002, 0.03, [metal(join(rod(1.9, 1.4, "z", [0, 0, 0.7]), rod(0.95, long - 1, "z", [0, 0, (1 - long) / 2])))], { size: `M2 × ${long} mm`, search: `M2 x ${long} mm self tapping screw` });
const boltRoom = (k: Thing): Block => ({ id: "bolt", w: 58, h: 45, tall: 28, side: "left", build: ({ y, z, edge }) => {
  Object.assign(boltAt, { y: y + 14, z, edge }); const X = (v: number) => v - edge, ys = y - 9.6, m = SHELF.servo.buy, zs = z + 7.6, yb = boltAt.y, post = (s: number) => box(4.6, 5, 13.4, [X(SHAFT) - 5.5 + s * 14, ys + 1.8, z + 6.7]);
  k.buy(0, { ...m, bits: m.bits.map((b, i) => (i ? bit(rod(2.4, 4, "z", [5.5, 0, 17]), "#f2f0e6") : b)), fix: "two M2 × 8 screws into printed posts" }, [X(SHAFT) - 5.5, ys, zs], [-90, 0, 0]); for (const s of [-1, 1]) k.buy(0, M2SCREW(8), [X(SHAFT) - 5.5 + s * 14, ys + 6.85, zs], [-90, 0, 0]);
  return { add: [post(-1), post(1), box(44, 2.4, 27, [X(26), yb + 5.7, z + 13.5]), box(9, 8.6, 11.7, [X(8.5), yb, z + 5.85]), box(7, 8.6, 11.7, [X(47), yb + 0.6, z + 5.85])], away: [], side: [box(12, 8.8, 14.8, [-edge, yb, z + 19.1])] };
} });
/** The door, its frame, the bolt and the hole it goes in. */
function bolted(k: Thing, c: Cased, tint: string): void {
  const { y, z, edge } = boltAt, X = (v: number) => v - edge, zc = z + 19.1, gap = c.W / 2 + 3, tall = c.H + 150, tip = SHAFT - THROW + 14, peg = SHAFT - THROW;
  const slide = k.link("bolt", { on: c.link, joint: "slide", axis: [-1, 0, 0], lo: -0.03, hi: 0.003, damping: 4, friction: 0.4 }); k.made(slide, "bolt", "Bolt", cut(hull(box(tip + 7, 8, 14, [X(peg) - tip / 2 + 3.5, y, zc]), box(tip + 6, 7, 13, [X(peg) - tip / 2 + 3, y, zc])), box(3.3, 20, 8, [X(peg), y, zc - 0.6], 1.4)), "petg", { color: tint, size: `${R(tip + 7)} × 14 × 8 mm`, note: "Print it flat and solid, all infill", fix: "slides in the wall and between two printed guides. A little candle wax helps" });
  const swing = k.link("arm", { on: c.link, joint: "hinge", axis: [0, -1, 0], at: [X(SHAFT), y - 5.4, z + 7.6], lo: -1.2, hi: 1.2, damping: 0.002, friction: 0.002 }); k.m.links[swing].q = 40 * RAD; k.made(swing, "horn", "Servo's arm, cut to 15 mm, and its peg", join(hull(rod(3.4, 1.6, "y"), rod(2, 1.6, "y", [0, 0, 13])), rod(1.4, 9.4, "y", [0, 3.9, 13], 16)), "steel", { color: "#f2f0e6", kg: 0.001, size: "15 mm long", note: "The arm comes with the servo. Drill its hole to 1.5 mm and put in an M3 × 10 screw, head side down", fix: "the servo's own little screw" });
  k.drive("bolt", slide, { kp: 6000, kd: 8, max: 14, top: 0.3 }); k.servo("arm", swing, { stall: 0.17, top: 1.8 }); k.made(c.link, "strap", "Bolt strap", cut(box(9, 13, 2.4, [X(8.5), y + 0.7, z + 28.3]), rod(1.1, 9, "z", [X(8.5), y + 5.7, z + 28])), "petg", { size: "9 × 13 × 2.4 mm", fix: "one M2 × 6 screw" }); k.buy(c.link, M2SCREW(6), [X(8.5), y + 5.7, z + 29.5]);
  const zw = c.world([0, y, zc]); k.made(k.root, "door", "Your door and its frame", box(20, 2 * gap + 90, tall, [-10, 45 - 0.5, 0], 1), "pine", { own: true, kg: 1e-5, size: "yours", color: "#d9c7a4", more: [bit(box(20, 74, tall, [-10, -gap - 39, 0], 1), "#efe7d6"), metal(join(rod(5, 22, "x", [11, gap + 46, 0]), rod(13, 9, "x", [25, gap + 46, 0])), "#b9bdc0")] });
  k.made(k.root, "keeper", "Keeper", cut(join(hull(box(1, 30, 60, [0.5, 0, 0], 3), box(1, 24, 26, [zw[0] + 11, 3, 0], 3))), box(16, 40, 9.4, [zw[0], 9, 0]), ...[-23, 23].map((s) => rod(2.2, 60, "x", [0, 0, s])), ...[-23, 23].map((s) => rod(4.6, 60, "x", [35, 0, s]))), "petg", { at: [0, -gap - 18, zw[2]], color: tint, size: `60 × 30 × ${R(zw[0] + 12)} mm`, note: "Print it on its back", fix: "two 4 × 20 mm wood screws into the frame" }); for (const s of [-23, 23]) k.buy(k.root, part("screw-wood-4x20", "4 × 20 mm wood screw", 0.003, 0.05, [metal(join(cone(4, 2, 2.4, "x", [3.7, 0, 0]), rod(2, 18, "x", [-6.5, 0, 0])))], { size: "4 × 20 mm", search: "4 x 20 mm countersunk wood screw" }), [0, -gap - 18, zw[2] + s]);
}
/** The light switch, and the arm that reaches across it. In the front's own measurements the shaft runs along -x, up is y and the wall is at -z. */
function pressed(k: Thing, c: Cased, tint: string): void {
  const p = found(k, "servo-sg90", [5.5, 0, 0]), w = c.world(p), y = -c.W / 2 - 46, from = 7, to = 54, reach = (s: number): Solid => hull(box(12, 5, 7, [-46, s * 2.5, 0], 1), box(12, 3.6, 3.6, [-46, s * 14, 18.6 - w[0]], 1));
  k.made(k.root, "switch-plate", "Your light switch", cut(box(9, 86, 86, [4.5, 0, 0], 2), box(9, 21, 35, [8, 0, 0])), "petg", { own: true, at: [0, y, w[2]], kg: 1e-5, size: "yours", color: "#f3f1ea" }); const rock = k.link("rocker", { on: k.root, joint: "hinge", axis: [0, 1, 0], at: [6, y, w[2]], lo: -0.3, hi: 0.3, q: 0.12, damping: 0.001, friction: 0.001 }); k.made(rock, "rocker", "Its rocker", hull(box(5, 19, 32, [1, 0, 0], 1), box(1, 19, 4, [6.4, 0, 0], 0.4)), "petg", { own: true, kg: 0.004, size: "yours", color: "#ffffff" });
  const arm = k.link("arm", { on: c.link, joint: "hinge", axis: [-1, 0, 0], at: p, lo: -1.2, hi: 1.2, damping: 0.002, friction: 0.002 }); k.made(arm, "arm", "Arm", cut(join(rod(5.4, to - from, "x", [-(from + to) / 2, 0, 0], 40), reach(1), reach(-1)), rod(2.5, 8, "x", [-from, 0, 0], 20), box(3.2, 24, 4.4, [-from - 0.6, 0, 0])), "petg", { color: tint, size: `${to - from} × 32 × 12 mm`, note: "Print it standing on its long end", fix: "over the servo's own arm, with a drop of superglue and the servo's little screw" });
  k.drive("rocker", rock, { kp: 0.05, kd: 0.002, max: 0.2, top: 8 }); k.servo("arm", arm, { stall: 0.17, top: 8 });
}

export const switcher: Recipe = {
  id: "switcher", name: "Remote switch", how: ["gadget", "machine"], what: "something that switches things for you: turns a lamp, plug, light switch, fan or telly on and off by remote, phone, clap, movement or time; a thermostat; an electronic lock or garage door opener",
  like: "remote control switch switcher outlet plug socket appliance home automation smart home helper thermostat lamp timer light switch flipper clapper relay lock door lock unlocker door opener latch bolt garage door opener gate opener rfid nfc card reader keypad tv remote tv off universal remote fan controller fan speed heater ac controller sound activated outlet", not: /alarm clock|robot|r\/?c car|camera remote|shutter|drone/,
  hears: [[/light switch|wall switch|flick/, { works: "switch" }], [/lock\b|locks|unlock|latch|\bbolt|cupboard|treasure|\bsafe\b|strongbox|door open/, { works: "lock" }], [/garage|\bgates?\b/, { works: "garage" }], [/\btvs?\b|television|telly|stereo|hi-?fi|projector/, { works: "tv" }], [/\bfans?\b|ventilat|extractor|exhaust/, { works: "fan" }], [/lamps?\b|outlet|socket|\bplug|appliance|kettle|heater|heating|christmas lights|fairy lights|mains/, { works: "plug" }],
    [/thermostat|temperature|too (hot|cold|warm)|heater|heating|keep(s|ing)? .*\b(cool|warm)/, { when: "warm" }], [/clap|sound.activated/, { when: "clap" }], [/phone|\bapp\b|whatsapp|text message|internet|from (work|anywhere)|chat|smart ?watch|apple watch|e-?mail/, { when: "phone" }], [/\bcards?\b|rfid|nfc|key ?(tag|fob)|badge/, { when: "card" }], [/keypad|\bcode\b|\bpin\b|password|combination|secret number/, { when: "code" }], [/infrared|remote control|old remote|wand|gesture/, { when: "remote" }], [/dusk|gets? dark|sunset|darkness/, { when: "dusk" }], [/o'?clock|schedule|time of day|every (day|night|morning|evening)|timer/, { when: "hours" }], [/motion|movement|walk(s|ing)? in|(come|comes) in|enters?\b/, { when: "move" }], [/button/, { when: "button" }],
    [/pocket|hand-?held|keyring|key ?chain/, { lives: "hand" }], [/battery|cordless|portable/, { power: "battery" }]],
  slots: [
    { id: "works", name: "Works", says: "what it switches or moves", pick: Object.fromEntries(Object.entries(WORKS).map(([id, x]) => [id, x.says])), usual: "plug" },
    { id: "when", name: "Set off by", says: "what tells it to", pick: Object.fromEntries(Object.entries(SETS).map(([id, x]) => [id, x.says])), usual: "button", can: (v) => (v.works === "lock" ? ["code", "card", "phone", "remote"] : v.works === "garage" ? ["phone", "button", "code", "card", "remote"] : v.works === "tv" ? ["button", "clap", "phone", "hours", "move"] : v.works === "fan" ? ["warm", "button", "phone", "hours", "remote", "clap", "move"] : (Object.keys(SETS) as string[])) },
    { id: "lives", name: "Lives", says: "where it's kept", pick: { desk: "stands on a table or a shelf", wall: "on the wall", hand: "in your pocket" }, usual: "desk", can: (v) => (["switch", "lock", "garage"].includes(String(v.works)) ? ["wall"] : v.works === "fan" || v.when === "warm" ? ["desk"] : v.when === "button" ? ["desk", "wall", "hand"] : ["desk", "wall"]) },
    { id: "minutes", name: "Goes off after", says: "minutes before it switches off again by itself, 0 for never", min: 0, max: 120, step: 5, usual: 0, unit: "min" },
    { id: "power", name: "Power", says: "what it runs on", pick: { usb: "a phone charger", battery: "a battery it charges by USB" }, usual: "usb", can: (v) => (v.lives === "hand" ? ["battery"] : ["usb", "battery"]) },
  ],
  build(v: Set, look) {
    const works = v.works as Works, when = v.when as When, W = WORKS[works], S = SETS[when], hand = v.lives === "hand", wall = v.lives === "wall", minutes = Number(v.minutes), k = make("switcher", when === "warm" ? "Thermostat" : { plug: "Remote switch", switch: "Light switch finger", lock: "Electronic bolt", tv: "Telly switch", fan: "Fan switch", garage: "Garage door switch" }[works], look);
    const own: Use[] = S.parts.map(([id, as]): Use => (id !== "arcade" ? use(id, as) : hand ? { m: { ...SHELF.push, buy: pushButton(16, look.accent, 2.5, { lamp: "dot0", name: "16 mm push button with a light in it" }).buy }, as } : { m: { ...SHELF.arcade, buy: pushButton(30, look.accent, 3.5, { lamp: "dot0", name: "30 mm arcade button with a light in it" }).buy }, as }));
    const uses: Use[] = [...own, ...W.parts.filter(([id]) => !own.some((u) => u.m.id === id)).map(([id, as]): Use => (works === "switch" ? { m: SERVO_OUT, as } : use(id, as)))];
    const leds: Leds[] = [{ tint: when === "button" ? "white" : "green", n: 1, lamp: "dot0", as: "Light" }], nums: Num[] = [...(S.nums ?? []).map(([n, x, says]): Num => [n, n === "STAY" && minutes ? minutes * 60 : n === "WAY" && works === "fan" ? -1 : n === "COLDEST" && works === "fan" ? 15 : n === "WARMEST" && works === "fan" ? 40 : x, says]), ...(W.nums ?? []), ["LASTS", works === "lock" ? 5 : works === "garage" || when === "move" ? 0 : minutes * 60, works === "lock" ? "seconds it stays open" : "seconds before it switches off again by itself. 0 is never"]];
    const prog = program(k.m.name, nums, [S.code, W.code, STEP], when === "warm" ? 100 : 40);
    const g = gadget(k, { uses, leds, feed: v.power === "battery" ? "cell" : "usb", prog, hours: v.power === "battery" ? (hand ? 8 : 24) : undefined, about: `${S.says.replace(/^./, (a) => a.toUpperCase())} works ${W.says}`, first: [S.try], pokes: when === "code" ? [typing("2580")] : [], mail: works === "lock" || works === "garage" ? ["open", "shut"] : ["on", "off"], haste: minutes && works !== "lock" ? 1 : undefined });
    // ---- the box ----
    const eye: Fit = { as: "Light", seat: { w: 9, h: 9, deep: 9, proud: 4, hole: rod(2.65, 14, "z", [0, 0, 0], 24), fix: "a press fit, with a dab of hot glue behind" }, buy: led5("green", "dot0"), wires: 2, sunk: 1.4 }, wide = (w: number, h: number, more: Partial<Fit> = {}): Fit => ({ ...eye, seat: { ...eye.seat, w, h }, ...more });
    const tv = works === "tv" && !hand ? [["Infrared lamp", "Infrared eye"]] : [], rows: CaseAsk["rows"] = { button: [["Button"], ...tv], clap: [["Microphone", eye], ...tv], phone: [[wide(46, 46)], ...tv], card: [[eye], ["Card reader"]], code: [[eye], ["Keypad"]], remote: [["Infrared eye", eye]], dusk: [[wide(30, 9)], ["Light sensor"]], hours: [[wide(42, 42)], ...tv], warm: [["Screen"], ["Thermometer", "Knob"], [eye]], move: [["Movement sensor"], [eye], ...tv] }[when];
    const marks = (q: { spots: Record<string, [number, number]> }): Mark[] => (when === "phone" ? arcs(q.spots.Light, [8, 14, 20], 90, 42, look.accent) : when === "card" ? arcs([q.spots["Card reader"][0] - 9, q.spots["Card reader"][1]], [6, 12, 18, 24], 0, 36, look.accent) : when === "dusk" ? rays(q.spots["Light sensor"], look.accent) : when === "hours" ? face(q.spots.Light, look.accent) : []);
    const c = cased(k, g.p, { hold: wall ? "wall" : hand ? "hand" : "desk", rows, marks, r: hand ? 9 : 10, port: wall || hand ? "down" : "left", least: hand ? [36, 60] : wall ? [86, 86] : [78, 66], mat: wall && works === "lock" ? "petg" : "pla", name: "Case", ...(when === "warm" ? { panel: INKY } : {}), ...(when === "dusk" ? { gap: 10 } : {}),
      ...(hand && works === "tv" ? { sides: [{ as: "Infrared lamp", side: "up" as const }, { as: "Infrared eye", side: "up" as const }] } : works === "switch" ? { sides: [{ as: "Arm", side: "left" as const }] } : {}), ...(works === "lock" ? { also: [boltRoom(k)], through: 20 } : {}), ...(works === "fan" ? { exits: { Fan: "right" as const } } : works === "garage" ? { leads: ["Opener's wires"], exits: { "Opener's wires": "right" as const } } : {}) });
    // ---- the thing it works ----
    if (works === "plug" && !hand) lampOf(k, [-10, -c.W / 2 - (when === "warm" ? 100 : 92), 0], wall ? [0, 0, -c.H / 2 - 62] : [-34, c.W / 2 + 66, 0], wall, when === "warm");
    if (works === "switch") pressed(k, c, look.accent); if (works === "lock") bolted(k, c, look.accent);
    if (works === "fan") { const y = c.W / 2 + 120, foot = cut(hull(box(64, 16, 4, [0, 0, 2], 1), box(34, 16, 15, [0, 0, 7.5], 1)), box(25.5, 40, 40, [0, 0, 24.5])); k.buy(k.root, { ...SHELF.fan.buy, fix: "pushes down into its two feet" }, [0, y, 64.6], [90, 0, 90]); for (const s of [-1, 1]) k.made(k.root, "fan-foot", "Fan foot", foot, "petg", { at: [0, y + s * 40, 0], color: look.color, size: "64 × 16 × 15 mm", note: "Print it as it stands", fix: "a tight push over the fan's edge, and a dab of hot glue" }); trail(k, c, "Fan", [9, y - 57, 12], { r: 2, color: INKY, name: "The fan's lead, with its USB plug cut off" }); }
    if (works === "garage") { const y = c.W / 2 + 74, z = 6; k.made(k.root, "opener", "The opener's own button", hull(box(1, 44, 76, [0.5, 0, 0], 0), box(1, 38, 70, [17, 0, 0], 0)), "petg", { own: true, at: [0, y, z], kg: 1e-5, size: "yours", color: "#e9e7e0", more: [bit(rod(11, 5, "x", [19, 0, 12], 40), "#c9ccce"), bit(box(1, 18, 5, [17.6, 0, -16]), "#3ddc84")] }); trail(k, c, "Opener's wires", [6, y - 20, z - 26], { wall: true, r: 1.6, color: "#e9e7de", name: "Two-core bell wire, 2 m", into: [0, 1, 0] }); }
    // ---- how well it does it ----
    const finds: Finding[] = [];
    if (works === "plug") finds.push(finding({ id: "load", name: "What the plug can carry", value: 10, limit: when === "warm" ? 8.7 : 4.3, unit: "A", better: "more", says: when === "warm" ? "A 2 kW heater takes 8.7 A at 230 V, and the plug carries 10 A." : "A 1 kW thing takes 4.3 A at 230 V, and the plug carries 10 A.", how: "Watts over volts, against the plug's own rating", limits: "Read the rating on yours. At 120 V everything takes twice the amps" }));
    if (works === "switch") finds.push(finding({ id: "push", name: "Push on the switch", value: (0.176 * 0.7) / 0.014, limit: 5, unit: "N", better: "more", says: `Its arm can press with ${((0.176 * 0.7) / 0.014).toFixed(1)} N, and an ordinary light switch wants about 5 N.`, how: "Seven tenths of the servo's stall torque over the 14 mm from its shaft to the switch's edge", source: "SG90 listing: 1.8 kg·cm at 4.8 V, nominal", limits: "Stiff old switches want more. Press yours with a kitchen scale if you're not sure" }));
    if (works === "lock") finds.push(finding({ id: "throw", name: "Bolt in its keeper", value: 14 - 3, limit: 8, unit: "mm", better: "more", says: "The bolt goes 11 mm into its keeper, and draws right back inside the case.", how: `The peg is ${ARM} mm from the servo's shaft and swings 40° each way, so the bolt slides ${(2 * THROW).toFixed(0)} mm` }));
    if (works === "tv") { const far = Math.sqrt(0.012 / 0.0005); finds.push(finding({ id: "range", name: "How far it works", value: far, limit: 3, unit: "m", better: "more", says: `A telly hears it from about ${far.toFixed(0)} m, if it's pointed that way.`, how: "The square root of the lamp's strength over the least the telly needs", sums: [["Lamp at 20 mA", "12 mW each steradian"], ["Telly needs", "0.5 mW a square metre"]], source: "Vishay TSAL6200 and TSOP382 sheets, nominal", limits: "Sunlight and a poor aim shorten it" })); }
    if (works === "fan") finds.push(finding({ id: "air", name: "Air it moves", value: 60, limit: 20, unit: "m³/h", better: "more", says: "It changes the air in a cupboard of 1 m³ about once a minute.", how: "The fan's own figure in the open, against twenty changes an hour", source: "Listings for 120 mm fans at 5 V, nominal", limits: "Much less through a long duct or a fine grille" }));
    if (works === "garage") finds.push(finding({ id: "contact", name: "What its contact can switch", value: 10, limit: 0.1, unit: "A", better: "more", says: "The opener's button wires carry a few thousandths of an amp, and the relay's contact is made for 10 A.", how: "The relay's rating against the current in a push-button loop", source: "SRD-05VDC listing, nominal" }));
    if (when === "clap") finds.push(finding({ id: "clap", name: "Hears a clap from", value: 5, limit: 3, unit: "m", better: "more", says: "It hears two good claps from about 5 m away.", how: "About 100 dB a metre from a clap, 6 dB less for each doubling, against the level it's set to", source: "Nominal", limits: "Set CLAP lower for a big room" })); if (when === "move") finds.push(finding({ id: "sees", name: "How far it sees", value: 7, limit: 4, unit: "m", better: "more", says: "It sees somebody walk across a room up to 7 m away, but not through glass.", how: "The sensor's range", source: "HC-SR501 listing, nominal" }));
    // ---- what to look out for ----
    if (works === "plug") k.note(when === "warm" ? "warn" : "ok", "The mains side", `The bought plug does everything to do with the mains, so never open it or wire past it.${when === "warm" ? " Check that it's rated for your heater, and don't leave a heater running with nobody home." : ""}`);
    if (works === "lock") k.note("warn", "Only a cupboard bolt", "It keeps children and flatmates out, not burglars. Never fit it to a door that somebody could be shut behind, and keep another way in for the day its power fails."); if (works === "garage") k.note("warn", "Watch the door", "Use it only where you can see the door move, and only with an opener that stops when something is in the way. Join its two wires to the wall button's two screws, never to anything on the mains side.");
    if (works === "switch") k.note("ok", "Nothing to do with the mains", "It only presses the switch from outside, so the switch stays shut and its wires stay where they are."); if (when === "phone") k.note("ok", "Keep its name to yourself", "Anybody who knows the topic's name in the ntfy app can work it, so choose a long one that nobody would guess."); if (when === "card" || when === "remote") k.note("ok", when === "card" ? "The first card" : "The first key", `The first ${when === "card" ? "card or tag" : "key on a remote"} it ever sees becomes the one that works it. To start again, delete kept.json from the board.`);
    return g.done({ boxes: [c], finds, ...(wall ? { held: true } : hand ? { loose: true } : works === "plug" ? { held: true, where: ["bench"] } : {}), hint: "", each: (st, s) => { const at = Number(st.on.swing ?? (works === "lock" ? 50 : 90)) - 90; if (works === "plug" && !hand) s.lamps.room = st.on.plug ? "#ffd9a0" : ""; if (works === "switch") { s.drive("arm", at * RAD * 0.6); if (Math.abs(at) > 20) s.drive("rocker", at > 0 ? -0.12 : 0.12); } if (works === "lock") { s.drive("arm", -at * RAD); const j = s.joint("arm"); /* the peg on the arm carries the bolt */ s.drive("bolt", -(ARM / 1000) * (sin(40 * RAD) - sin(j.q + j.v * 0.012))); } },
      steps: works === "lock" ? [{ title: "Fit the bolt", text: "Screw the servo to its posts and set it to the middle with the program. Cut its arm to 15 mm, put the peg through, and screw it on pointing straight at the front. Drop the bolt over the peg, slide it through the wall, and screw the strap across. It should slide with one finger.", items: ["servo-sg90", "horn", "bolt", "strap"] }] : [],
      use: { plug: `Set up the smart plug with its own app first, and type its address into the program. ${wall ? "Hang the box by the door." : "Stand it where you'll reach it."}`, switch: "Hold the box beside the switch with the arm across the middle of it, mark the two screw holes, and hang it there. If a press doesn't reach, change PRESS_ON and PRESS_OFF by a few degrees.", lock: "Hold the back to the door as a pattern, with the bolt's side just short of the edge, and drill its four holes right through at 3.5 mm. Bolt the case on, slide the bolt out, hold the keeper over it and mark the keeper's holes.", tv: "Switch it on, and within half a minute point your own remote at its eye and press the key you want it to learn. After that it sends that key.", fan: "Stand the fan where the air can get out: in a doorway, a window or the back of the cupboard.", garage: "Join its two wires to the two screws behind the opener's wall button, either way round." }[works], from: wall ? undefined : [1, -0.5, 0.45], far: works === "plug" && !hand && !wall ? 1 : 0.95 });
  },
  ready: [{ ask: "I want to clap twice to switch my bedside lamp on and off", name: "Clapper", blurb: "Two claps and the lamp comes on. Two more and it goes off.", set: { works: "plug", when: "clap", lives: "desk", minutes: 0, power: "usb" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "CLAP" } }],
};
