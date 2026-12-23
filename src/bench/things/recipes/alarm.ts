// Alarms: each waits for one thing to happen, then makes a fuss about it until somebody comes.
import { finding, type Finding } from "../../lab/finding";
import { bit, metal, part } from "../../machine/shelf";
import { box, cut, join, rod, spin, tube } from "../../machine/solid";
import type { Set } from "../../machine/family";
import type { Vec } from "../../sim/engine";
import { cased, gadget, heard, program, ring, trail, typing, use, WALL, type CaseAsk, type Do, type Fit, type Num, type Side, type Use } from "../electric";
import { smooth } from "../parts";
import { make, type Recipe, type Thing } from "../thing";

type Notices = "move" | "door" | "step" | "beam" | "shake" | "noise" | "water" | "cold" | "done";
type Kind = { says: string; part: string; as: string; what: string; code: string; nums?: Num[]; /** Seconds it's left alone after it's switched on. */ leave: number; /** Seconds to switch it off before it sounds. */ grace: number; how: { name: string; value: number; limit: number; unit: string; says: string; how: string; source: string } };
const one = (name: string, value: number, limit: number, unit: string, says: string, how: string, source: string): Kind["how"] => ({ name, value, limit, unit, says, how, source });
const KINDS: Record<Notices, Kind> = {
  move: { says: "somebody moving about in a room", part: "pir2", as: "Movement sensor", what: "Somebody's moving in there", leave: 30, grace: 10, code: `def noticed(t):
    return moving()`, how: one("How far it sees", 7, 4, "m", "It sees somebody walk across a room up to 7 m away, but not through glass.", "The sensor's range", "HC-SR501 listing, nominal") },
  door: { says: "a door, window, drawer or lid opening", part: "reed", as: "Door contact", what: "The door has been opened", leave: 20, grace: 10, code: `def noticed(t):
    return opened()`, how: one("Gap it works across", 15, 6, "mm", "The magnet holds it shut across a gap of 15 mm, so an ordinary door can rattle without setting it off.", "The contact's range", "MC-38 listing, nominal") },
  step: { says: "somebody stepping on a rug, a step or a mat", part: "mat", as: "Mat", what: "Somebody stepped on the mat", leave: 20, grace: 0, code: `def noticed(t):
    return pressed(0)`, how: one("Weight it notices", 20, 12, "kg", "A child's foot sets it off, and a cat doesn't.", "Two or three kilograms on a foot's area close the foil", "Nominal: it depends on the rug") },
  beam: { says: "somebody or something passing through a doorway", part: "sonar", as: "Distance sensor", what: "Something went past", leave: 20, grace: 0, nums: [["NEAR", 90, "centimetres. Closer than this is in the way"]], code: `seen = 0
def noticed(t):  # twice running, so one stray echo doesn't count
    global seen
    seen = seen + 1 if cm() < NEAR else 0
    return seen >= 2`, how: one("How far it reaches", 400, 90, "cm", "It reaches 4 m, and a doorway is about 80 cm.", "The sensor's range against the width it watches", "RCWL-1601 listing, nominal") },
  shake: { says: "being picked up, moved or shaken, or the ground shaking", part: "motion", as: "Motion sensor", what: "It's being moved", leave: 10, grace: 2, nums: [["HARD", 0.25, "how hard a knock counts, in g"]], code: `def noticed(t):  # lying still is 1 g, whichever way up it is
    return abs(push() - 1) > HARD`, how: one("Knock it notices", 0.25, 0.05, "g", "Picking it up sets it off. A lorry in the street doesn't.", "The level it's set to, against what a passing lorry does to a house", "Nominal") },
  noise: { says: "a loud noise, like a bark, a cry or breaking glass", part: "ear", as: "Microphone", what: "There's a noise in there", leave: 10, grace: 0, nums: [["LOUD", 0.6, "how loud counts, 0 to 1"]], code: `noisy = 0
def noticed(t):  # for a quarter of a second, so a click doesn't count
    global noisy
    noisy = noisy + 1 if loud() > LOUD else max(0, noisy - 1)
    return noisy >= 6`, how: one("Hears a shout from", 4, 3, "m", "A shout sets it off from about 4 m away.", "80 dB a metre from somebody shouting, and 6 dB less for each doubling", "Nominal") },
  water: { says: "water where it shouldn't be", part: "leak", as: "Leak pad", what: "There's water on the floor", leave: 0, grace: 0, nums: [["WET", 20, "how wet counts, 0 to 100"]], code: `def noticed(t):
    return wet() > WET`, how: one("Puddle it notices", 36, 20, "mm", "A puddle no wider than a coin across its fingers is enough.", "Length of the bare copper fingers on the pad", "Nominal") },
  cold: { says: "a freezer warming up, or a room about to freeze", part: "probe", as: "Probe", what: "It's the wrong temperature", leave: 0, grace: 0, nums: [["LOWEST", -30, "°C. Colder than this sets it off"], ["HIGHEST", -10, "°C. Warmer than this sets it off. For pipes that mustn't freeze, use 3 and 50"], ["SLOW", 10, "minutes it has to last, so opening the door doesn't count"]], code: `fine_at = 0
def noticed(t):
    global fine_at
    if LOWEST < temp() < HIGHEST:
        fine_at = t
    return t - fine_at > SLOW * 60000`, how: one("How true it reads", 0.5, 2, "°C", "It reads to within 0.5 °C, and food keeps for hours after the alarm.", "The probe's own error", "DS18B20 data sheet, Maxim") },
  done: { says: "a washing machine or dryer that has finished", part: "motion", as: "Motion sensor", what: "The washing's done", leave: 0, grace: 0, nums: [["HARD", 0.04, "how hard it has to shake to count as running, in g"], ["RUNS", 3, "minutes of shaking before it believes the machine is on"], ["RESTS", 2, "minutes of stillness that mean it has finished"]], code: `running = 0
still = shook = 0
def noticed(t):  # it has to run for a while first, so shutting the door doesn't count
    global running, still, shook
    if abs(push() - 1) > HARD:
        running = running or t
        shook = t
    if running and t - shook > RESTS * 60000:
        was, running = shook - running, 0
        return was > RUNS * 60000
    return False`, how: one("Shake it notices", 0.04, 0.02, "g", "A washing machine shakes about five times harder than it needs to.", "The level it's set to, against the sensor's own noise", "MPU-6050 sheet: noise under 0.01 g") },
};
const DOES = {
  siren: { part: "speaker", as: "Speaker", says: "a siren you can hear through a door", code: `def fuss(t, sounding, warning):  # a rising wail, and a tick while there's still time to switch it off
    tone(600 + t % 700 if sounding else 1600 if warning and t % 1000 < 40 else 0)` },
  beep: { part: "beeper", as: "Beeper", says: "loud pips from a small beeper", code: `def fuss(t, sounding, warning):
    tone(2400 if sounding and t % 500 < 250 else 1600 if warning and t % 1000 < 40 else 0)` },
  voice: { part: "player", as: "Sound board", says: "your own voice or any sound you like, off a memory card", code: `spoke = -9999999
def fuss(t, sounding, warning):  # the first file on the card, again every six seconds
    global spoke
    if sounding and t - spoke > 6000:
        spoke = t
        clip(1)` },
  light: { part: "", as: "", says: "only its light, without a sound", code: `def fuss(t, sounding, warning):
    pass` },
} as const;
const ARMS = {
  always: { parts: [] as [string, string][], says: "on whenever it has power", code: `def asked(t):
    return False` },
  button: { parts: [["button", "On and off button"]] as [string, string][], says: "a button", code: `was = False
def asked(t):  # somebody wants it on, or off
    global was
    now_down = pressed(MINE)
    fresh, was = now_down and not was, now_down
    return fresh` },
  code: { parts: [["keypad", "Keypad"]] as [string, string][], says: "a keypad with a secret number", code: `typed = pressing = ""
def asked(t):  # somebody has typed the right number
    global typed, pressing
    k = key()
    if k and k != pressing:
        typed = (typed + k)[-len(CODE):]
    pressing = k
    if typed == CODE:
        typed = ""
        return True
    return False` },
  card: { parts: [["card", "Card reader"]] as [string, string][], says: "a card or key tag held against it", code: `mine = kept("card", "")  # the first card it ever sees becomes yours
there = ""
def asked(t):
    global mine, there
    c = card()
    fresh, there = c != "" and c != there, c
    if fresh and not mine:
        mine = c
        keep("card", c)
    return fresh and c == mine` },
};

export const alarm: Recipe = {
  id: "alarm", name: "Alarm", how: ["gadget"], what: "an alarm or detector: a burglar or door alarm, trip wire, movement, noise, shake or earthquake detector, water leak or freezer alarm, or a buzz when the washing machine has finished",
  like: "alarm burglar intruder security detector sensor siren trip wire tripwire door window room motion movement water leak flood freezer fridge frost earthquake shake tamper theft bike bag pressure mat pad guard dog barking baby noise laser washing machine dryer laundry finished alert warning notifier", not: /alarm clock|smoke|fire alarm|carbon monoxide|\bco alarm|wake/,
  hears: [[/earthquake|seism|tamper|theft|stolen|being moved|shak|bike|bag\b|laptop/, { notices: "shake" }], [/washing|dryer|laundry|dishwasher/, { notices: "done" }], [/leak|flood|water|damp|basement|cellar/, { notices: "water" }], [/freezer|fridge|frost|frozen|pipes?\b/, { notices: "cold" }], [/pressure (pad|mat)|\bmat\b|\brug\b|step(s|ped|ping)? on|couch|sofa/, { notices: "step" }], [/trip ?wire|laser|beam|doorway|walk(s|ing)? through/, { notices: "beam" }], [/door|window|drawer|\blid\b|cupboard|mailbox|letter ?box/, { notices: "door" }], [/noise|sound of|bark|cry|crying|baby|glass/, { notices: "noise" }], [/motion|movement|intruder|burglar|\bpir\b/, { notices: "move" }], [/key ?pad|\bcode\b|\bpin\b|password/, { arms: "code" }], [/\brfid|\bnfc|\bcard|\btag\b/, { arms: "card" }], [/my phone|text me|message|notif|remote|wi-?fi|internet/, { phone: true }], [/voice|speak|talk|says|recorded|shout/, { does: "voice" }], [/silent|quiet|light only|flash/, { does: "light" }], [/beep|buzz/, { does: "beep" }], [/siren|loud/, { does: "siren" }], [/portable|travel|battery|pocket/, { power: "battery" }]],
  slots: [
    { id: "notices", name: "Notices", says: "what sets it off", pick: Object.fromEntries(Object.entries(KINDS).map(([id, x]) => [id, x.says])), usual: "move" },
    { id: "does", name: "Then", says: "what it does about it", pick: Object.fromEntries(Object.entries(DOES).map(([id, x]) => [id, x.says])), usual: "siren" },
    { id: "arms", name: "Switched on with", says: "how you switch it on and off", pick: Object.fromEntries(Object.entries(ARMS).map(([id, x]) => [id, x.says])), usual: "always", can: (v) => (["move", "door", "step", "beam", "noise"].includes(String(v.notices)) ? ["always", "button", "code", "card"] : ["always"]) },
    { id: "phone", name: "Tells your phone", says: "sends a message to your phone as well", yes: true, usual: false },
    { id: "lives", name: "Lives", says: "where it's kept", pick: { wall: "on a wall", desk: "stands on a shelf, the floor or a machine", tag: "a small box with a loop, to hang on a bag or a bike" }, usual: "wall", can: (v) => (v.notices === "shake" ? ["tag", "desk"] : v.notices === "water" || v.notices === "done" || v.notices === "step" ? ["desk"] : ["wall", "desk"]) },
    { id: "power", name: "Power", says: "what it runs on", pick: { usb: "a phone charger", battery: "a battery it charges by USB" }, usual: "usb", can: (v) => (v.lives === "tag" ? ["battery"] : ["usb", "battery"]) },
  ],
  build(v: Set, look) {
    const notices = v.notices as Notices, K = KINDS[notices], D = DOES[v.does as keyof typeof DOES], A = ARMS[v.arms as keyof typeof ARMS], lives = String(v.lives), tag = lives === "tag", wall = lives === "wall", phone = v.phone === true, k = make("alarm", "Alarm", look), l = ring(tag ? 7 : 12), r = tag ? 16 : 25, tall = tag ? 11 : 17;
    const uses: Use[] = [use(notices === "move" && tag ? "pir" : K.part, K.as), ...(D.part ? [use(D.part, D.as)] : []), ...A.parts.map(([id, as]) => use(id, as))], mine = K.part === "mat" ? 1 : 0;
    const nums: Num[] = [["NAME", k.m.name, "what it calls itself in a message"], ["LEAVE", K.leave, "seconds to get out after you switch it on"], ["GRACE", v.arms === "always" ? Math.min(2, K.grace) : K.grace, "seconds to switch it off before it sounds"], ["LASTS", notices === "done" ? 20 : 60, "seconds it goes on for. Then it's quiet, and starts watching again"], ["CODE", "2580", "the secret number. Change it"], ["COUNT", l.n, "how many lights there are"], ...(K.nums ?? [])];
    const prog = program(k.m.name, nums, [K.code, A.code.replace("MINE", String(mine)), D.code, `armed = True
changed = 0
went = None  # when something set it off
told = False
def step(t):
    global armed, changed, went, told
    if asked(t):
        armed, changed, went = not armed, t, None
    watching = armed and t - changed >= LEAVE * 1000
    if noticed(t) and watching and went is None:
        went = t
        told = False
    if went is not None and t - went > (GRACE + LASTS) * 1000:
        went = None
    sounding = went is not None and t - went >= GRACE * 1000
${phone ? `    if sounding and not told:
        told = True
        tell(NAME + ": ${K.what.toLowerCase()}")
` : ""}    fuss(t, sounding, went is not None and not sounding)
    if sounding:
        c = (255, 0, 0) if t % 400 < 200 else (0, 0, 0)
    elif went is not None or armed and not watching:
        c = (255, 90, 0) if t % 1000 < 300 else (0, 0, 0)  # hurry up
    else:
        c = (0, 90, 0) if armed and t % 4000 < 120 else (0, 0, 0)  # all's well
    for i in range(COUNT):
        dot(i, c)
    show()`], 40);
    const first: Record<Notices, string[]> = { move: ["walk"], door: ["open"], step: ["press"], beam: ["near"], shake: ["shake"], noise: ["music"], water: ["spill"], cold: ["warm"], done: ["wash"] };
    const wash: Do = { id: "wash", name: "Run the washing machine", says: "run the washing machine", *go(w, s) { const at = s.w.t; while (s.w.t - at < 4) { w.push = 1 + 0.2 * Math.sin(s.w.t * 40); yield "The machine's running"; } w.push = 1; const b = s.w.t; while (s.w.t - b < 6) yield "It has stopped"; } };
    const g = gadget(k, { uses, lights: [l], feed: v.power === "battery" ? "cell" : "usb", can: phone ? ["wifi"] : [], prog, most: 0.6, hours: v.power === "battery" ? (phone ? 24 : 36) : undefined, about: `Notices ${K.says}`, first: first[notices], haste: notices === "cold" || notices === "done" ? 60 : K.leave > 5 ? 5 : 1, clips: [`${K.what}!`], pokes: [...(v.arms === "code" ? [typing("2580")] : []), ...(notices === "done" ? [wash] : [])], lamps: [{ name: "beacon", n: 1 }] });
    // ---- the box ----
    const beacon: Fit = { as: "Lights", seat: { w: 2 * r + 2, h: 2 * r + 2, deep: 5, proud: tall, hole: rod(r - 1.8, 14, "z", [0, 0, 0], 64), fix: "hot glue to the inside of its cover" }, buy: l.module.buy, wires: 3, sunk: WALL + 2.6, round: true }, out = ["reed", "mat", "leak", "probe"].includes(K.part), side: Side = wall && (notices === "water" || notices === "cold") ? "down" : "right";
    const speaker = D.part === "player" ? [{ as: "Voice", seat: use("speaker").m.seat!, buy: use("speaker").m.buy, wires: 2 } as Fit] : [], rows: CaseAsk["rows"] = [[beacon], ...(out || K.part === "motion" ? [] : [[K.as]]), ...(D.as === "Speaker" ? [["Speaker"]] : []), ...(speaker.length ? [speaker] : [])];
    const c = cased(k, g.p, { hold: tag ? "hand" : wall ? "wall" : "desk", rows, r: tag ? 9 : 10, port: tag || wall ? "down" : "left", exits: { [K.as]: side }, least: tag ? [46, 62] : [92, 92], name: "Case", mat: "petg", ...(tag ? { add: ({ H }) => [cut(join(rod(7, 6, "z", [0, H / 2 + 4, -11], 32), box(14, 8, 6, [0, H / 2, -11])), rod(3.2, 20, "z", [0, H / 2 + 4.4, -11], 24))] } : {}) }), [bx, by] = c.spots.Lights;
    cover(k, c.link, [bx, by, 0], r, tall, tag ? 1.4 : 1.6);
    if (tag) k.buy(c.link, { ...part("cable-loop", "Steel key ring, 30 mm", 0.006, 0.5, [metal(tube(15, 13.2, 1.8, "x"))], { search: "30 mm split key ring", size: "⌀30 mm" }), fix: "through the loop" }, [0, c.H / 2 + 4.4 + 14, -11]);
    const lies: Record<string, () => void> = {
      reed: () => { if (wall) { const m = use("reed").m.buy, z = c.H / 2 - 26, y = c.W / 2 + 56; k.made(k.root, "door", "Your door and its frame", box(14, 36, c.H + 110, [7, y - 11, 0], 1), "pine", { own: true, kg: 1e-5, size: "yours", color: "#efe7d6", more: [bit(box(12, 190, c.H + 110, [6, y + 104, 0], 1), "#d9c7a4"), metal(join(rod(9, 34, "x", [28, y + 40, -c.H / 2 - 6]), rod(4, 60, "y", [42, y + 62, -c.H / 2 - 6])), "#b9bdc0")] }); k.buy(k.root, m, [14.05, y - 3, z], [0, 90, 0]); trail(k, c, K.as, [18, y - 3, z - 14], { wall: true, r: 1.5, color: "#e9e7de", bow: 10, into: [0, 0, 1] }); } else { k.buy(k.root, use("reed").m.buy, [10, -c.W / 2 - 70, 0], [0, 0, 0]); trail(k, c, K.as, [24, -c.W / 2 - 70, 4], { r: 1.5, color: "#e9e7de" }); } },
      mat: () => { const x = c.D / 2 + 150; k.buy(k.root, use("mat").m.buy, [x, 0, 0], [0, 0, 90]); trail(k, c, K.as, [x, 199, 1.8], { into: [0, -1, 0] }); },
      leak: () => { k.buy(k.root, use("leak").m.buy, [c.D / 2 + 64, c.W / 2 + 30, 0], [0, 0, 0]); trail(k, c, K.as, [c.D / 2 + 33, c.W / 2 + 30, 1.9], { into: [1, 0, 0] }); },
      probe: () => { const { at: [px, py] } = c.exits[K.as]; if (wall) { k.buy(k.root, use("probe").m.buy, [px, py + 6, -c.H / 2 - 150], [0, 90, 0]); trail(k, c, K.as, [px, py + 6, -c.H / 2 - 128], { wall, into: [0, 0, -1] }); } else { k.buy(k.root, use("probe").m.buy, [c.D / 2 + 60, c.W / 2 + 30, 3], [0, 0, 0]); trail(k, c, K.as, [c.D / 2 + 38, c.W / 2 + 30, 3], { into: [1, 0, 0] }); } },
    }; if (out) lies[K.part]();
    // ---- how well it does it ----
    const finds: Finding[] = [finding({ id: "notice", ...K.how, better: notices === "cold" || notices === "done" || notices === "shake" ? "less" : "more", ...(notices === "shake" ? { value: 0.05, limit: 0.25 } : notices === "done" ? { value: 0.02, limit: 0.04 } : {}) }), ...(D.part ? [heard(D.part === "beeper" ? "beeper" : "speaker", D.part === "beeper" ? 3 : 8, D.part === "beeper" ? 45 : 60, D.part === "beeper" ? "a quiet house" : "people talking")] : [])];
    k.note("warn", "What it isn't", "It's a home-made alarm, so don't trust a life to it. For smoke, gas and carbon monoxide, buy certified ones."); if (notices === "beam" || notices === "move") k.note("ok", "Only your own place", "Point it at your own room or doorway, and tell the people who live there."); if (v.arms === "card") k.note("ok", "The first card", "The first card or tag you hold to it becomes the one that works it. To start again, delete kept.json from the board.");
    return g.done({ boxes: [c], finds, ...(wall ? { held: true } : tag ? { loose: true } : {}), use: `${{ move: "Point it across the room, away from radiators and the sun.", door: "Stick the two halves of the contact either side of the gap, no more than 6 mm apart with the door shut.", step: "Lay the mat under the rug, flat, with the lead along the skirting.", beam: "Put it beside the doorway at knee height, looking straight across.", shake: "Hang it on the thing you're minding, or stand it on something solid.", noise: "Stand it where the noise will be, not near a fan.", water: "Lay the pad copper side down at the lowest place, on two scraps of card.", cold: "Put the probe in the middle of the freezer and run its thin lead out through the door seal.", done: "Stand it on top of the machine, or hold it on with two magnets." }[notices]} ${v.arms === "always" ? "It starts watching when you switch it on" : "Switch it on on your way out"}, and its light winks green while all's well.`, from: [1, -0.65, 0.4], far: 0.95 });
  },
  ready: [{ ask: "An alarm for the shed door with a keypad and a loud siren", name: "Shed alarm", blurb: "Goes off when the door opens, unless you type the number first.", set: { notices: "door", does: "siren", arms: "code", phone: false, lives: "wall", power: "usb" }, look: { color: "#ece5cf", accent: "#ff501d", label: "SHED" } }],
};
/** The red cover over its lights: a low dome with a foot that plugs into the case. */
function cover(k: Thing, link: number, at: Vec, r: number, tall: number, t: number): void {
  const top = (R: number, h: number, z0: number) => smooth([[R, 0, z0], [R, 0, h * 0.45], [R * 0.86, 0, h * 0.82], [R * 0.45, 0, h * 0.98], [0, 0, h]] as Vec[], 5).map((q): [number, number] => [Math.max(0, q[0]), q[2]]);
  k.made(link, "beacon", "Light cover", join(cut(spin([[0, 0], [r, 0], ...top(r, tall, 0.4)], [0, 0, 0], "z", 64), spin([[0, -0.1], [r - t, -0.1], ...top(r - t, tall - t, 0.4)], [0, 0, 0], "z", 48)), tube(r, r - 3.7, 1.2, "z", [0, 0, 0.6]), tube(r - 2.1, r - 3.7, WALL + 0.8, "z", [0, 0, -WALL / 2])), "petg", { at, color: "#e8432e", size: `⌀${r * 2} × ${tall + 2} mm`, note: "Red and see-through, two walls thick, no infill", fix: "its foot plugs into the hole, with a line of glue" }).bits.forEach((b) => { b.shine = "glow"; b.lamp = "beacon0"; });
}
