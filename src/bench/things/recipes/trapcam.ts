// Cameras that take pictures by themselves: a photo booth, a trail camera on a tree, one you watch from your phone, one for time-lapse, one that waits for shooting stars, and one you carry.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { ball, box, cone, cut, hull, join, plate, put, rod, tube, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { cased, gadget, hold, led5, M2, noticed, program, pushButton, readable, SHELF, spell, strut, use, usbLead, WALL, type Block, type CaseAsk, type Do, type Finish, type Fit, type Leds, type Module, type Num, type Use } from "../electric";
import { lettered } from "../letters";
import { bent } from "../parts";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, min, max, sin, cos, tan, acos, atan2, abs, hypot, PI } = Math, RAD = PI / 180, TAU = PI * 2, INKY = "#1f2023", IVORY = "#f4f1e6";
type Kind = "booth" | "wild" | "look" | "lapse" | "sky" | "pocket";
/** What each of the three cameras sees, side to side and up and down, in degrees (from Raspberry Pi's own page). */
const EYES = { normal: { name: "Raspberry Pi Camera Module 3", wide: 66, tall: 41, price: 28 }, wide: { name: "Raspberry Pi Camera Module 3 Wide", wide: 102, tall: 67, price: 38 }, dark: { name: "Raspberry Pi Camera Module 3 NoIR", wide: 66, tall: 41, price: 28 } } as const;
/** Dots across a picture, and across what the web page shows. */
const ACROSS = 2304, LIVE = 1024;

// ---- what each one does ----
type Did = { nums: Num[]; code: string; every: number };
const DOES: Record<Kind, (o: { every: number; phone: boolean }) => Did> = {
  booth: ({ phone }) => ({ every: 40, nums: [["COUNT", 3, "seconds it counts down before each picture"], ["SHOTS", 4, "pictures each time somebody presses the button"], ["PEEK", 1.6, "seconds it shows each one"], ["SENDS", phone ? 1 : 0, "1 sends the pictures to your phone, 0 only keeps them on the card"]], code: `doing, since, was, taken = "ready", 0, False, []
def step(t):
    global doing, since, was, taken
    now_down = pressed()
    gone = t - since
    wipe()
    if doing == "ready":
        view(True)
        say(0, "Press the button")
        if now_down and not was:
            doing, since, taken = "count", t, []
    elif doing == "count":
        view(True)
        big(str(max(1, COUNT - gone // 1000)))
        if gone >= COUNT * 1000:
            taken.append(snap())
            doing, since = "peek", t
    elif doing == "peek":
        picture(taken[-1])
        say(4, "%d of %d" % (len(taken), SHOTS))
        if gone > PEEK * 1000:
            doing, since = ("count" if len(taken) < SHOTS else "bye"), t
            if doing == "bye" and SENDS:
                for name in taken:
                    tell("From the photo booth", name)
    else:
        picture(taken[gone // 1000 % len(taken)])
        say(4, "Thank you")
        if gone > 8000:
            doing = "ready"
    was = now_down
    tone(880 if doing == "count" and (t - since) % 1000 < 90 else 0)
    lamp = 1 if doing in ("count", "peek") else 0.25
    dot(0, dim((255, 255, 255), lamp))
    show()
    done()` }),
  wild: ({ phone }) => ({ every: 50, nums: [["SHOTS", 3, "pictures each time something moves"], ["GAP", 0.7, "seconds between them"], ["REST", 20, "seconds before it will start again"], ["SENDS", phone ? 1 : 0, "1 sends the last of them to your phone, 0 only keeps them on the card"]], code: `due, rests_until, was = [], 0, False
def step(t):
    global due, rests_until, was
    now_moving = moving()
    if now_moving and not was and t >= rests_until:
        due = [t + 400 + int(i * GAP * 1000) for i in range(SHOTS)]  # the lamp comes on first, and the camera gets used to it
        rests_until = due[-1] + REST * 1000
    was = now_moving
    dot(0, (255, 255, 255) if due else (0, 0, 0))
    show()
    if due and t >= due[0]:
        due.pop(0)
        name = snap()
        if not due and SENDS:
            tell("Something moved", name)` }),
  look: ({ phone }) => ({ every: 100, nums: [["REST", 60, "seconds before it sends another"]], code: `${phone ? "rests_until, was = 0, False\ndef step(t):\n    global rests_until, was" : "def step(t):"}
    watch()
    dot(0, (40, 40, 40))  # says that it's watching, so nobody is filmed without knowing
    show()${phone ? `
    now_moving = moving()
    if now_moving and not was and t >= rests_until:
        rests_until = t + REST * 1000
        tell("Something moved", snap())
    was = now_moving` : ""}` }),
  lapse: ({ every }) => ({ every: 200, nums: [["EVERY", every, "seconds between pictures"], ["FROM", 0, "hour it starts each day"], ["TO", 24, "hour it stops. FROM 7 and TO 19 is the daytime only"]], code: `due = 3000
def step(t):
    global due
    if t >= due:
        due = max(t, due + int(EVERY * 1000))
        if FROM <= now()[0] < TO:
            snap()
    dot(0, (60, 60, 60) if t % 4000 < 120 else (0, 0, 0))  # a wink every four seconds: still going
    show()` }),
  sky: ({ every }) => ({ every: 200, nums: [["OPEN", every, "seconds the shutter stays open for each picture"], ["DUSK", 20, "hour it starts in the evening"], ["DAWN", 6, "hour it stops in the morning"]], code: `def step(t):
    hour = now()[0]
    if hour >= DUSK or hour < DAWN:
        snap(OPEN)  # one after another, all night, so nothing's missed
        return 200
    return 20000` }),
  pocket: () => ({ every: 40, nums: [["PEEK", 1.5, "seconds it shows a picture you've just taken"]], code: `peek_until, was, last = 0, False, ""
def step(t):
    global peek_until, was, last
    now_down = pressed()
    if now_down and not was:
        last = snap()
        peek_until = t + int(PEEK * 1000)
    was = now_down
    wipe()
    if t < peek_until:
        picture(last)
    else:
        view()
        say(4, "%d taken" % len(pictures()))
    done()` }),
};

// ---- bought and made parts of its own ----
/** A battery to plug a USB lead into, lying on its back with its socket end at +x. */
const bank = (mah: number, own = false): Bought => { const [l, w, d] = mah > 12000 ? [140, 69, 27] : [132, 69, 16]; return part("powerbank", `USB power bank, ${mah / 1000} Ah, 5 V 3 A`, mah / 1000 * 0.0185, own ? 0 : 8 + mah / 1000, [bit(join(box(l, w, d, [0, 0, d / 2], 5)), "#2a2c30"), metal(join(box(0.6, 13, 5.6, [l / 2, 12, d / 2]), box(0.6, 8.6, 2.8, [l / 2, -12, d / 2]))), bit(rod(2.6, 0.6, "z", [l / 2 - 14, 0, d]), "#8f969b", "metal")], { size: `${l} × ${w} × ${d} mm`, search: `power bank ${mah} mAh low current mode` }); };
/** A ring round the lens: keeps stray light and rain off it, and makes it look like a camera. */
const hood = (k: Thing, link: number, at: Vec, turn: Vec, r: number, long: number, colour: string) => k.made(link, "lens-hood", "Lens hood", cut(join(rod(r, long, "z", [0, 0, long / 2], 56), cone(r + 2.2, r, 2.2, "z", [0, 0, 1.1])), cone(r - 5.4, r - 1.6, long + 0.2, "z", [0, 0, long / 2])), "pla", { at, turn, color: colour, size: `⌀${R(2 * r + 4)} × ${long} mm`, note: "Print it wide end down", fix: "superglue round its foot" });
/** A webbing strap pulled tight round a trunk and flat across something `front` of the case's back and twice `half` wide. */
function strap(k: Thing, trunk: number, r: number, front: number, half: number, z: number): void {
  const belt = (g: number): V2[] => { const q = r + 0.6 + g, x = front + g, y = half + g, a0 = atan2(y, x - trunk) + acos(min(1, q / hypot(x - trunk, y))); return [[x, -y], [x, y], ...Array.from({ length: 61 }, (_, i): V2 => { const a = a0 + ((TAU - 2 * a0) * i) / 60; return [trunk + q * cos(a), q * sin(a)]; })]; };
  k.buy(k.root, { ...part("strap-tree", "Webbing strap with a cam buckle, 25 mm × 1.5 m", 0.08, 5, [bit(cut(plate(belt(1.6), 25, [], [0, 0, -12.5]), plate(belt(0), 30, [], [0, 0, -15])), "#26292b", "cloth"), metal(box(5, 32, 28, [trunk - r - 4.8, 0, 0], 1), "#8f969b")], { size: "25 mm wide", search: "cam buckle strap 25 mm 1.5 m" }), fix: "pulled tight round the trunk" }, [0, 0, z]);
}
/** Three little legs and a screw that any camera fits. */
const tripod = (tall: number): Bought => { const foot = (a: number): Solid => bent([[0, 0, tall - 24], [tall * 0.55 * cos(a), tall * 0.55 * sin(a), 4]], 4, { round: true, n: 12 }); return part("tripod-mini", "Mini tripod with a 1/4 inch screw", 0.12, 9, [bit(join(...[0, 120, 240].map((a) => foot(a * RAD)), rod(9, 14, "z", [0, 0, tall - 22]), ball(8, [0, 0, tall - 12])), "#2a2c30"), metal(join(rod(3, 12, "z", [0, 0, tall + 2]), rod(5, 5, "z", [0, 0, tall - 5]))), bit(join(rod(14, 2.6, "z", [0, 0, tall - 1.3], 40), ...[0, 120, 240].map((a) => ball(6, [tall * 0.55 * cos(a * RAD), tall * 0.55 * sin(a * RAD), 6]))), "#3b3e42", "rubber")], { size: `${tall} mm tall`, search: "mini tripod 1/4 inch screw" }); };

const TITLE: Record<Kind, string> = { booth: "Photo booth", wild: "Trail camera", look: "Watching camera", lapse: "Time-lapse camera", sky: "Sky camera", pocket: "Pocket camera" };
export const trapcam: Recipe = {
  id: "trapcam", name: "Camera", how: ["gadget"], what: "a camera that takes pictures by itself: a party photo booth, a trail camera for wildlife, a security or pet camera you watch from your phone, a time-lapse camera, an all-sky meteor camera, or a pocket point-and-shoot",
  like: "camera cam webcam photo booth photobooth trail camera trail cam wildlife camera critter cam trap camera nest box camera bird camera bird feeder cam security camera surveillance camera motion camera pet camera baby camera remote camera time-lapse camera timelapse all-sky camera meteor camera digital camera point and shoot instant camera raspberry pi camera", not: /camera (rig|slider|mount|strap|bag|case|crane|dolly|stand|clamp|obscura)|tripod|pinhole|stop.?motion rig|steadicam|light ?box|lens cap|speed ?light|\bfake\b/,
  hears: [[/watch|view|remote|stream|live|webcam|baby|pet\b|dog|cat\b|crib|surveil|security|burglar|online|from (work|anywhere|my phone)|door|porch/, { kind: "look" }], [/trail|wild|critter|animal|hedgehog|fox|badger|deer|garden|nest|bird|squirrel|creature|trespass|trip.?wire|motion|moves|trap/, { kind: "wild" }], [/time.?lapse|every (few |\d+ )?(seconds?|minutes?|hours?)|plant grow|building site|sunrise|clouds/, { kind: "lapse" }], [/meteor|shooting star|stars|night sky|all.?sky|aurora|northern lights|fireball/, { kind: "sky" }], [/booth|party|wedding|selfie/, { kind: "booth" }], [/pocket|point.?and.?shoot|point (&|n) shoot|digital camera|carry|holiday|toy camera|binocular|screen on the back/, { kind: "pocket" }], [/night|dark|infra.?red|nocturnal|hedgehog|badger/, { eye: "dark" }], [/wide|whole (room|garden|sky)|fish.?eye/, { eye: "wide" }], [/phone|send|email|post(s|ed)? (it|them|to)|upload|alert|notif/, { sends: "phone" }], [/battery|power bank|solar|no (plug|mains|socket)/, { power: "bank" }]],
  slots: [
    { id: "kind", name: "Kind", says: "what it's for", pick: { booth: "a party photo booth: a big button, a countdown, and four pictures", wild: "a trail camera strapped to a tree, which waits for something to move", look: "a small camera you watch live on your phone, for a pet, a baby or a front door", lapse: "one picture every so often, to make a film of something slow", sky: "it looks straight up all night and catches shooting stars", pocket: "a point-and-shoot you carry, with a screen on its back" }, usual: "booth" },
    { id: "eye", name: "Lens", says: "what the camera can see", pick: { normal: "an ordinary view", wide: "a wide view, for a whole room or the sky", dark: "one that sees in the dark, with a lamp that nobody else can see" }, usual: "normal", can: (v) => (v.kind === "wild" || v.kind === "look" ? ["normal", "wide", "dark"] : v.kind === "sky" ? ["wide", "normal"] : ["normal", "wide"]) },
    { id: "sends", name: "Pictures", says: "where the pictures go", pick: { card: "onto its memory card", phone: "onto its card and to your phone as well" }, usual: "card", can: (v) => (["lapse", "sky", "pocket"].includes(v.kind as string) ? ["card"] : ["card", "phone"]) },
    { id: "every", name: "Every", says: "seconds between pictures, or how long the shutter stays open for the sky", min: 2, max: 600, step: 1, usual: 10, usually: (v) => (v.kind === "lapse" ? 30 : 10), unit: "s" },
    { id: "power", name: "Power", says: "what it runs on", pick: { usb: "a phone charger", bank: "a USB power bank", wire: "an outdoor lead from the house or a shed", own: "a battery inside it, charged by USB" }, usual: "usb", can: (v) => (v.kind === "pocket" ? ["own"] : v.kind === "wild" ? ["bank", "wire"] : ["usb", "bank"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, E = EYES[v.eye as keyof typeof EYES], dark = v.eye === "dark", phone = v.sends === "phone", every = kind === "sky" ? min(60, max(2, Number(v.every))) : Number(v.every), accent = look.accent, k = make("trapcam", TITLE[kind], look), moves = kind === "wild" || (kind === "look" && phone), power = String(v.power), mah = kind === "wild" || kind === "lapse" ? 20000 : 10000;
    const eye: Module = { ...SHELF.camera, name: E.name, price: E.price, buy: { ...SHELF.camera.buy, name: E.name, price: E.price, search: E.name } }, did = DOES[kind]({ every, phone }), prog = program(k.m.name, did.nums, [did.code], did.every);
    const press = kind === "booth" ? pushButton(60, accent, 7, { name: "60 mm dome button", dome: true }) : pushButton(12, accent, 1), uses: Use[] = [{ m: eye, as: "Camera" }, ...(kind === "booth" ? [use("hdmi7", "Screen"), { m: { ...SHELF.dome, buy: press.buy, seat: press.seat }, as: "Button" }, use("beeper", "Beeper")] : []), ...(kind === "pocket" ? [use("hdmi35", "Screen"), { m: { ...SHELF.button, buy: press.buy, seat: press.seat }, as: "Shutter" }] : []), ...(moves ? [use("pir", "Movement sensor")] : [])];
    /* white bulbs beside the booth's screen, a lamp only the camera sees for the night, or one small light that says it's on */ const bulbs = kind === "booth" ? 8 : dark ? 8 : kind === "look" || kind === "lapse" ? 1 : 0, leds: Leds[] = kind === "wild" && !dark ? [{ tint: "white", n: 6, lamp: "dot0", as: "Lamp" }] : bulbs ? [{ tint: kind === "booth" ? "warm" : dark ? "ir" : "red", n: bulbs, lamp: "dot0", as: kind === "booth" ? "Bulbs" : dark ? "Night lamp" : "Light" }] : [], many = leds[0]?.n ?? 0;
    const open: Do = { id: "phone", name: "Open its page", says: "look at it from your phone", *go(_, s) { yield* hold(s, 3, "Watching from your phone"); } }, night: Do = { id: "night", name: "Skip to midnight", says: "skip to midnight", *go(_, s, st) { st.clock += ((24 * 3600 - (st.clock % 86400)) % 86400) + 1; st.wait = 0; yield* hold(s, 8, "Midnight. It takes one picture after another"); } }, hour: Do = { id: "hour", name: "Leave it an hour", says: "leave it for an hour", *go(_, s, st) { for (let i = 0; i < 40; i++) { for (let q = 0; q < 450; q++) st.step(200); yield* hold(s, 0.1, "An hour goes by"); } } };
    const g = gadget(k, { uses, leds, feed: power === "own" ? "cell" : "usb", ...(power === "bank" ? { bank: mah } : {}), can: ["linux", "camera"], only: ["zero"], because: "Raspberry Pi Zero 2 W: the smallest that has a camera socket and room for thousands of pictures", prog, hours: power === "bank" ? (kind === "wild" || kind === "lapse" ? 36 : 10) : power === "own" ? 2 : undefined, about: { booth: "Press the button, smile, and it takes four", wild: "It waits for something warm to move", look: "It shows what it sees on a web page of its own", lapse: `One picture every ${every} seconds`, sky: "It looks up all night long", pocket: "Point it, and press the button on top" }[kind], first: { booth: ["press"], wild: ["walk"], look: moves ? ["walk"] : ["phone"], lapse: ["hour"], sky: ["night"], pocket: ["press"] }[kind], pokes: kind === "look" ? [open] : kind === "lapse" ? [hour] : kind === "sky" ? [night] : [], scene: ({ booth: "people", wild: "animals", look: "view", lapse: "view", sky: "sky", pocket: "view" } as const)[kind] });
    // ---- the front ----
    const at5 = (pts: V2[], d: number): Pick<Fit["seat"], "hole"> => ({ hole: join(...pts.map(([x, y]) => rod(d / 2 + 0.15, 14, "z", [x, y, 0], 24))) }), group = (pts: V2[], tint: string, d: number, name: string): Bought => { const one = led5(tint, "dot0", d); return { ...one, type: `${one.type}-${pts.length}`, name, kg: one.kg * pts.length, price: 0.15 * pts.length, bits: pts.flatMap(([x, y]) => one.bits.map((b) => ({ ...b, s: put(b.s, [x, y, 0]) }))) }; };
    const col = (as: string): Fit => { const pts: V2[] = [-36, -12, 12, 36].map((y) => [0, y]); return { as, seat: { w: 15, h: 92, deep: 16, proud: 5, ...at5(pts, 10), fix: "a dab of hot glue each, from behind" }, buy: group(pts, "warm", 10, "Four 10 mm LEDs, warm white"), wires: 2, sunk: -2.5 }; }, face: V2[] = [[-17, 0], [-10.2, 0], [-3.4, 0], [3.4, 0], [10.2, 0], [17, 0]], ringOf = (n: number, r: number): V2[] => Array.from({ length: n }, (_, i): V2 => [r * cos((i / n) * TAU), r * sin((i / n) * TAU)]);
    const lampFit = (): Fit => (kind === "wild" || dark ? { as: "Lamp", seat: { w: 42, h: dark ? 20 : 9, deep: 14, proud: 2, ...at5(dark ? [[-15, 5], [-5, 5], [5, 5], [15, 5], [-15, -5], [-5, -5], [5, -5], [15, -5]] : face, 5), fix: "a dab of hot glue each, from behind" }, buy: group(dark ? [[-15, 5], [-5, 5], [5, 5], [15, 5], [-15, -5], [-5, -5], [5, -5], [15, -5]] : face, dark ? "ir" : "white", 5, dark ? "Eight 5 mm infrared LEDs, 850 nm, wide angle" : "Six 5 mm LEDs, white"), wires: 2 } : { as: "Light", seat: { w: 8, h: 8, deep: 14, proud: 2, ...at5([[0, 0]], 5), fix: "a dab of hot glue" }, buy: led5("red", "dot0", 5), wires: 2 });
    /** The lens looks out of a hole in the back, for the one with a screen on the other side. */ const lens: Block = { id: "lens", w: 30, h: 29, tall: 9, turns: false, build: ({ x, y, z }) => { spot = [x, y]; k.buy(0, { ...eye.buy, fix: "M2 screws into printed pegs" }, [x, y, z - WALL], [180, 0, 0]); const pegs = [1, -1].flatMap((a) => [1, -1].map((b): V2 => [x + a * 10.5, y + b * 6.25])); for (const [a, b] of pegs) k.buy(0, M2(4), [a, b, z + 3.4]); return { add: pegs.map(([a, b]) => rod(2.4, 2.2, "z", [a, b, z + 0.9])), away: [rod(4.8, 14, "z", [x, y, z]), ...pegs.map(([a, b]) => rod(0.8, 3.6, "z", [a, b, z + 0.5]))] }; } }; let spot: V2 = [0, 0];
    /** A nut in the bottom, for a tripod. */ const nut: Block = { id: "nut", w: 13, h: 15, tall: 21, side: "down", build: ({ x, z, edge }) => { screw = [x, -edge, z + 12]; k.buy(0, { ...part("nut-quarter", "1/4 inch hex nut, 20 threads an inch", 0.003, 0.2, [metal(cut(rod(6.4, 5.5, "y", [0, 0, 0], 6), rod(3.3, 9, "y")))], { search: "1/4-20 UNC hex nut" }), fix: "superglue round it, over the hole in the bottom" }, [x, -edge + WALL + 2.8, z + 12]); return { side: [rod(3.4, 14, "y", [x, -edge, z + 12])] }; } }; let screw: Vec = [0, 0, 0];
    const label = look.label && look.label !== "TEST" ? look.label.toUpperCase() : kind === "booth" ? "PHOTOS" : "", sign: CaseAsk["marks"] = ({ H }) => (label && kind === "booth" ? [{ c: IVORY, s: (t) => put(lettered(label, 11, t, { stroke: 2.4, wide: 80 }).solid!, [-54, H / 2 - 21, 0]) }] : []);
    const base: Partial<Record<Kind, CaseAsk>> = {
      booth: { hold: "desk", tilt: 8, r: 14, panel: INKY, mat: "pla", propped: true, least: [212, 214], rows: [["Camera"], [col("Left bulbs"), "Screen", col("Right bulbs")], ["Button"]], sides: [{ as: "Beeper", side: "right" }], port: "left", marks: sign },
      wild: { hold: "hand", turn: [90, 0, 90], r: 9, mat: "petg", port: "down", name: "Box", rows: [[lampFit()], ["Camera"], ["Movement sensor"]], least: [78, 104], gap: 7, at: ({ D }) => [D, 0, 300], add: ({ W, H, D }) => [hull(box(W + 6, 2.4, 2, [0, H / 2 + 0.6, 24]), box(W + 6, 2.4, 2, [0, H / 2 + 0.6, -D + 8]))] },
      look: { hold: "desk", tilt: 8, r: 12, mat: "pla", port: "left", rows: [["Camera"], moves ? ["Movement sensor", lampFit()] : [lampFit()]], least: [74, 62], gap: 5 },
      lapse: { hold: "hand", turn: [90, 0, 90], r: 10, mat: "petg", port: "left", rows: [["Camera"], [lampFit()]], least: [74, 60], gap: 5, also: [nut], at: ({ D, H }) => [D / 2, 0, 128 + H / 2] },
      sky: { hold: "flat", round: true, mat: "petg", port: "up", rows: [["Camera"]], least: [118, 118], add: [tube(53.6, 50.6, 4, "z", [0, 0, 1.6])] },
      pocket: { hold: "hand", r: 11, mat: "pla", port: "left", rows: [["Screen"]], least: [118, 74], sides: [{ as: "Shutter", side: "up" }], also: [lens], at: ({ H }) => [0, 0, H / 2], turn: [90, 0, 270] },
    };
    if (kind === "pocket") g.p.got.find((q) => q.use.as === "Camera")!.use = { m: { ...eye, seat: undefined, out: false }, as: "Camera" };
    const c = cased(k, g.p, base[kind]!), aim = (q: number): Vec => [...c.spots.Camera, q] as Vec;
    // ---- where it lives, and what goes round it ----
    let use_ = "", held = false; const steps: NonNullable<Finish["steps"]> = [];
    if (kind !== "pocket" && kind !== "sky") hood(k, c.link, aim(0.02), [0, 0, 0], kind === "booth" ? 15 : 12, kind === "wild" ? 9 : 6, kind === "booth" ? accent : INKY);
    if (kind === "booth") { strut(k, c, { w: 120, long: 96 }); steps.push({ when: "after", title: "Glue the foot on", text: "Superglue the foot low on the back. It keeps the booth from going over when somebody thumps the button.", items: ["foot"] }); } if (kind === "booth") use_ = "Stand it at chest height with something plain behind you, about an arm and a half away. The pictures are in the pictures folder on its card.";
    if (kind === "wild") {
      held = true; const r = 92, trunk = -6.4 - r, half = c.W / 2 - 1, up = 300 + c.H * 0.14, bark: V2[] = Array.from({ length: 96 }, (_, i): V2 => { const a = (i / 96) * TAU, q = r - 3 * abs(sin(a * 9)) - 1.2 - 1.2 * sin(a * 5); return [q * cos(a), q * sin(a)]; });
      k.made(k.root, "tree", "Your tree", plate(bark, 480, [], [trunk, 0, 0]), "softwood", { own: true, kg: 1e-5, color: "#6d5a45", size: "yours" }); strap(k, trunk, r, -2.6, half, up);
      for (const a of [-1, 1]) k.made(c.link, "loop", "Strap loop", join(box(12, 38, 2.4, [0, 0, -4.6], 0.6), ...[-1, 1].map((b) => box(12, 5, 4.7, [0, b * 16.4, -2.4]))), "petg", { at: [a * (half - 9), c.H * 0.14, -c.D], size: "12 × 38 × 6 mm", note: "Print it on its side, so the strap pulls along the layers", fix: "superglue, and two M2 × 6 screws through the back from inside" });
      k.buy(c.link, { ...part("window", "Clear acrylic disc, 11 × 1 mm", 0.001, 0.5, [bit(rod(5.6, 0.8, "z", [0, 0, 0], 32), "#dfeaf0", "glass")], { size: "⌀11 × 1 mm", search: "clear acrylic disc 11 mm" }), fix: "a thin line of silicone round the lens, so rain stays out" }, aim(3.6));
      const p = c.plug!; if (power === "bank") {
        const z = 122; k.buy(k.root, { ...bank(mah), price: 0, fix: "in the zip bag" }, [-4.4, 0, z], [0, 90, 0]); k.buy(k.root, { ...part("bag-zip", "Zip bag, tough, about 120 × 200 mm", 0.006, 0.5, [bit(cut(box(29.4, 74, 168, [0, 0, 0], 3), box(28.2, 72.8, 166.8, [0, 0, 0], 2.6)), "#dfe8ea", "clear")], { size: "about 120 × 200 mm", search: "heavy duty zip lock bag 120 x 200 mm" }), fix: "under a strap of its own. Leave the zip open a finger's width at the bottom, for the lead" }, [9.2, 0, z]); strap(k, trunk, r, 24.4, 37.6, z + 30);
        usbLead(k, c, [[p.at[0] - 2, 26, p.at[2] - 44], [16, 50, z + 50], [14, 50, z - 50], [9, 30, z - 104], [9.1, 12, z - 98], [9.1, 12, z - 72]], "USB lead, 500 mm");
      } else usbLead(k, c, [[p.at[0] - 2, 22, p.at[2] - 50], [10, 70, 130], [-10, 96, 30], [-20, 110, 6]], "Outdoor USB lead, 5 m");
      k.note("warn", "Before the rain comes", "Run silicone round the lens window, the lamp and the movement sensor, and round the seam once it's closed. The plug goes in from below, so water drips off it."); use_ = `Strap it to a tree about 60 cm up, looking along a path and not across it, with no branches in front.${power === "bank" ? " Swap the power bank every two days." : ""}`;
    }
    if (kind === "look") use_ = `Point it where you want to look. On the same Wi-Fi, open the Pi's name with .local:8000 after it${phone ? ", and it sends you a picture when something moves" : ""}.`;
    if (kind === "lapse") { const [tx, ty] = c.world(screw); k.buy(k.root, { ...tripod(128), fix: "its screw goes into the nut in the bottom of the case" }, [tx, ty, 0]); held = true; use_ = "Point it at something that changes slowly and don't touch it again. Afterwards, sh film.sh on the Pi joins the pictures into a film."; }
    if (kind === "sky") { const r = 50, shell = cut(ball(r, [0, 0, 0]), ball(r - 2, [0, 0, 0]), box(200, 200, 100, [0, 0, -50])); k.buy(c.link, { ...part("dome-100", "Clear acrylic dome, 100 mm", 0.045, 7, [bit(join(shell, tube(r, r - 2, 3, "z", [0, 0, -1.5])), "#e6eff2", "clear")], { size: "⌀100 mm, 2 mm thick", search: "clear acrylic dome 100 mm" }), fix: "a line of silicone in the groove" }, [0, 0, 3.02]); k.extra("Silica gel, 5 g bag", 2, 0.2, "Inside the case, so the dome doesn't mist up"); k.note("ok", "Away from the lamps", "Street lamps drown the stars. Put it where you can't see one, and wipe the dome each evening."); use_ = "Put it on a post or a flat roof with nothing over it. In the morning, look through the night's pictures for a straight bright line."; }
    if (kind === "pocket") { const [x, y] = spot; hood(k, c.link, [x, y, -c.D - 0.02], [180, 0, 0], 17, 9, INKY); held = true; k.made(c.link, "grip", "Grip", hull(box(16, c.H - 22, 0.6, [c.W / 2 - 14, 0, -c.D - 0.3]), box(8, c.H - 32, 6, [c.W / 2 - 14, 0, -c.D - 4])), "tpu", { color: INKY, size: `16 × ${R(c.H - 22)} × 7 mm`, note: "Print it flat side down in something soft", fix: "superglue" }); use_ = "Look at the screen, press the button on top, and it shows you what you took. Copy the pictures off over Wi-Fi, or put its card in a computer."; }
    if (power !== "own" && kind !== "wild") {
      /* its lead, away from the case and then along beside it, to the wall or round into the power bank's end */ const p = c.plug!, behind = c.port === "up", spotAt = (u: number, v: number, z: number): Vec => (behind ? [p.at[0] - u, p.at[1] + v, z] : [p.at[0] - v, p.at[1] + p.d[1] * u, z]), hangs: Vec[] = p.at[2] > 60 ? [spotAt(44, 4, p.at[2] - 40), spotAt(50, 10, 30)] : [];
      if (power === "usb") usbLead(k, c, [...hangs, spotAt(62, 26, 5), spotAt(78, 60, 2.4), spotAt(76, 100, 2.4)], "USB lead (comes with its supply)");
      else { const b = bank(mah), [l, , t] = b.bits[0].s.k === "box" ? b.bits[0].s.size : [132, 69, 16], end = 10 + l / 2, turn = behind ? 90 : 180; k.buy(k.root, { ...b, price: 0, fix: "loose, beside it" }, spotAt(92, 10, 0), [0, 0, turn]); k.buy(k.root, { ...part("cable-plug-a", "The lead's other plug", 0.006, 0, [bit(box(26, 15.5, 8, [15, 0, 0], 2), INKY, "rubber"), metal(box(12, 12, 4.5, [-4, 0, 0]))]), fix: "push it in until it stops" }, spotAt(104, end + 0.4, t / 2), [0, 0, turn]); usbLead(k, c, [...hangs, spotAt(42, 40, 4), spotAt(44, end + 40, 2.6), spotAt(68, end + 74, 2.6), spotAt(104, end + 62, 5), spotAt(104, end + 36, t / 2), spotAt(104, end + 28, t / 2)], "USB lead, 500 mm"); }
    }
    // ---- how well it does it ----
    const where: Record<Kind, [number, string]> = { booth: [1.5, "a face is sharp enough for a big print"], wild: [4, "you can tell a fox from a cat"], look: [3, "you can tell who it is"], lapse: [20, "a person is a clear shape"], sky: [0, ""], pocket: [3, "a face is sharp enough to print"] }, [far, says] = where[kind], dots = kind === "look" ? LIVE : ACROSS, finds: Finding[] = [];
    if (far) { const per = dots / (2 * far * tan((E.wide / 2) * RAD)), want = kind === "lapse" ? 25 : kind === "wild" || kind === "look" ? 125 : 250; finds.push(finding({ id: "detail", name: "Detail in the picture", value: per, limit: want, unit: "dots per metre", better: "more", says: `At ${far} m, a metre of what it sees is ${R(per)} dots wide, so ${says}.`, how: "The picture's width in dots, over how wide a strip it sees that far off", sums: [["Sees, side to side", `${E.wide}°`], [`Width at ${far} m`, `${(2 * far * tan((E.wide / 2) * RAD)).toFixed(1)} m`], ["Picture", `${dots} dots across`]], source: "IEC 62676-4:2014: 25 dots a metre to notice somebody, 125 to recognise them, 250 to be sure who it is. Lens angles from Raspberry Pi", limits: "In good light, and in focus" })); }
    if (kind === "wild") { const half = far * tan((E.wide / 2) * RAD), t = half / 1.5; finds.push(finding({ id: "quick", name: "Quick enough", value: 0.5, limit: t, unit: "s", better: "less", says: `It takes its first picture half a second after something moves, and a trotting fox needs ${t.toFixed(1)} s to get out of view.`, how: "From the middle of the view to its edge, 4 m away, at 1.5 m a second", source: "The sensor and the program take about 0.1 s, and the camera gets 0.4 s to settle. Nominal" })); }
    if (dark) { const per = 7 /* mW a steradian, each at 12 mA */, eq = ((per * many) / 9 / 1.46) * 0.4; finds.push(finding({ id: "night", name: "Light for the dark", value: eq, limit: 1, unit: "lux", better: "more", says: `Its infrared lamp is like ${eq.toFixed(1)} lux to the camera 3 m away: about as good as deep twilight.`, how: "What the lamps send straight ahead, over the distance squared, times how well the camera sees infrared beside green light", sums: [["Lamps", `${many} × ${per} mW a steradian`], ["1 lux of green light", "1.46 mW a square metre"], ["The camera sees infrared", "0.4 as well"]], source: "Nominal, for wide-angle 850 nm LEDs like the TSHG6400", limits: "Past 5 m it's too dim" })); }
    if (kind === "lapse" || kind === "sky") { const day = kind === "lapse" ? 86400 / every : (10 * 3600) / (every + 1.5), days = 24000 / 1.3 / day; finds.push(finding({ id: "room", name: "Room on the card", value: days, limit: kind === "lapse" ? 1 : 3, unit: "days", better: "more", says: `The card fills up after ${spell(days * 24)}, with ${R(day)} pictures a ${kind === "lapse" ? "day" : "night"}.`, how: "24 GB free on a 32 GB card, at about 1.3 MB a picture", source: "Size of a 3-megapixel picture, nominal" })); if (kind === "lapse") { k.fact("film", "A day makes a film of", R(day / 25), "s", "more"); k.m.code["film.sh"] = `#!/bin/sh\n# Joins every picture into film.mp4, 25 to the second. Run it on the Pi: sh film.sh\nsudo apt install -y ffmpeg\nffmpeg -framerate 25 -pattern_type glob -i "$HOME/pictures/*.jpg" -c:v libx264 -pix_fmt yuv420p "$HOME/film.mp4"\n`; } }
    if (kind === "booth") finds.push(readable(60, 2.5)); if (leds[0]?.tint === "red") finds.push(noticed(0.12, 0.1, 2));
    k.note(kind === "wild" || kind === "look" ? "warn" : "ok", "Who's in the picture", "Tell people there's a camera. Don't point it at a neighbour's home, or anywhere people expect to be alone."); k.extra("Camera cable for Raspberry Pi Zero, 22 to 15 pins, 150 mm", 1, 5, "The one that comes with the camera is too wide for this computer");
    return g.done({ boxes: [c], finds, steps, use: use_, ...(held ? { held: true, where: ["bench"], hint: "" } : {}), ...(kind === "wild" ? { from: [1, -0.6, 0.35], far: 0.9 } : {}) });
  },
  ready: [{ ask: "A photo booth for my daughter's party with a big button", name: "Party photo booth", blurb: "Press the big button, smile four times, and see yourselves on the screen.", set: { kind: "booth", eye: "normal", sends: "card", every: 10, power: "usb" }, look: { color: "#e9b23c", accent: "#d8402e", label: "PHOTOS" } }],
};
