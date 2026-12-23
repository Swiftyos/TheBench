// Things that plug into a computer and tell it what to do: shortcut keys, a big button, a knob, foot pedals, drum pads, an arcade stick, a pinball box and a mouse you tilt. To the computer each is an ordinary keyboard, mouse or instrument, so nothing has to be installed on it.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import type { Bit, Built } from "../../machine/model";
import { bit, metal, part, type Bought } from "../../machine/shelf";
import { ball, box, cut, hull, join, plate, put, rod, spin, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { cased, gadget, hold, keyrow, keyswitch, lead, program, pushButton, under, usbLead, use, WALL, type CaseAsk, type Cased, type Do, type Fit, type Mark, type Num, type Program, type Seat, type Gadget, type Use } from "../electric";
import { lettered } from "../letters";
import { bent } from "../parts";
import { make, type Recipe, type Thing } from "../thing";
import { RUBBER } from "./home-parts";

const { round: R, max, min, ceil, sin, cos, PI } = Math, TAU = PI * 2, RAD = PI / 180, INKY = "#1f2023", IVORY = "#f4f1e6", STEEL = "#c9ccce";
type Kind = "keys" | "button" | "knob" | "pedals" | "pads" | "stick" | "pinball" | "mouse"; type Job = "calls" | "edit" | "sound" | "video" | "pages" | "own" | "music" | "play" | "point";

// ---- what it says to the computer ----
type Say = [label: string, windows: string, mac?: string];
/** Shortcuts, the most used first. A Mac has its own where they differ. */
const SAYS: Record<"calls" | "edit" | "sound" | "video" | "pages" | "own", { from: string; keys: Say[] }> = {
  calls: { from: "Zoom's own shortcuts", keys: [["MUTE", "ALT+A", "CMD+SHIFT+A"], ["CAMERA", "ALT+V", "CMD+SHIFT+V"], ["HAND", "ALT+Y", "ALT+Y"], ["CHAT", "ALT+H", "CMD+SHIFT+H"], ["SHARE", "ALT+S", "CMD+SHIFT+S"], ["LEAVE", "ALT+Q", "CMD+W"], ["TALK", "SPACE"], ["FULL", "ALT+F", "CMD+SHIFT+F"], ["PEOPLE", "ALT+U", "CMD+U"], ["NEXT", "PAGEDOWN"], ["BACK", "PAGEUP"], ["ENTER", "ENTER"]] },
  edit: { from: "The usual editing shortcuts", keys: [["UNDO", "CTRL+Z", "CMD+Z"], ["COPY", "CTRL+C", "CMD+C"], ["PASTE", "CTRL+V", "CMD+V"], ["CUT", "CTRL+X", "CMD+X"], ["SAVE", "CTRL+S", "CMD+S"], ["REDO", "CTRL+Y", "CMD+SHIFT+Z"], ["FIND", "CTRL+F", "CMD+F"], ["ALL", "CTRL+A", "CMD+A"], ["NEW", "CTRL+N", "CMD+N"], ["PRINT", "CTRL+P", "CMD+P"], ["CLOSE", "CTRL+W", "CMD+W"], ["BOLD", "CTRL+B", "CMD+B"]] },
  sound: { from: "The volume and play keys of a big keyboard", keys: [["PLAY", "PLAY"], ["NEXT", "NEXT"], ["LOUD", "LOUDER"], ["BACK", "BACK"], ["MUTE", "MUTE"], ["SOFT", "QUIETER"]] },
  video: { from: "The keys that Premiere, Resolve and Final Cut share", keys: [["PLAY", "SPACE"], ["IN", "I"], ["OUT", "O"], ["BACK", "J"], ["STOP", "K"], ["ON", "L"], ["FRAME-", "LEFT"], ["FRAME+", "RIGHT"], ["MARK", "M"], ["UNDO", "CTRL+Z", "CMD+Z"], ["SAVE", "CTRL+S", "CMD+S"], ["START", "HOME"]] },
  pages: { from: "Page keys, which slides, sheet music and e-books all know", keys: [["NEXT", "PAGEDOWN"], ["BACK", "PAGEUP"], ["START", "HOME"], ["END", "END"], ["BLANK", "B"], ["SHOW", "F5"]] },
  own: { from: "Shortcuts that nothing else uses", keys: Array.from({ length: 12 }, (_, i): Say => [`F${i + 1}`, `CTRL+SHIFT+F${i + 1}`]) },
};
const CAN: Record<Kind, Job[]> = { keys: ["calls", "edit", "sound", "video", "pages", "own"], button: ["calls", "edit", "sound", "video", "pages", "own"], knob: ["sound", "edit", "video", "music"], pedals: ["pages", "music", "video", "calls", "sound", "own"], pads: ["music", "own"], stick: ["play"], pinball: ["play"], mouse: ["point"] };
const PRESSED = (act: string) => `was = [False] * len(KEYS)
changed = [-99] * len(KEYS)
def step(t):
    for i in range(len(KEYS)):
        now_down = pressed(i)
        if now_down != was[i] and t - changed[i] > 15:  # contacts chatter for a few milliseconds
            was[i], changed[i] = now_down, t
            ${act}`;
/** Turned one way, the other way, and pressed: what each does, and what it's called. */
const TURNS: Record<string, { up: Say; down: Say; press: Say; says: string }> = { sound: { up: ["", "LOUDER"], down: ["", "QUIETER"], press: ["", "MUTE"], says: "Turn it for louder and quieter. Press it to mute." }, edit: { up: ["", "CLOSE_BRACKET"], down: ["", "OPEN_BRACKET"], press: ["", "CTRL+Z", "CMD+Z"], says: "Turn it for a bigger or smaller brush. Press it to undo." }, video: { up: ["", "RIGHT"], down: ["", "LEFT"], press: ["", "SPACE"], says: "Turn it to go through the film a frame at a time. Press it to play and stop." } };
/** General MIDI drums, from the ones a beat is made of outwards. */
const DRUMS: [string, number][] = [["KICK", 36], ["SNARE", 38], ["HAT", 42], ["OPEN", 46], ["CLAP", 39], ["TOM", 45], ["RIDE", 51], ["CRASH", 49], ["RIM", 37], ["TOM 2", 48], ["TOM 3", 50], ["BELL", 56], ["LOW", 41], ["FLOOR", 43], ["PEDAL", 44], ["SPLASH", 55]];
/** What MAME takes for its first player: four ways, six buttons, a coin and start. */
const ARCADE = ["UP", "DOWN", "LEFT", "RIGHT", "LEFT_CTRL", "LEFT_ALT", "SPACE", "LEFT_SHIFT", "Z", "X", "5", "1"];

// ---- parts of its own ----
const SQUARE = 19.05, HUES = ["#e23a2c", "#f2b51d", "#2fa35a", "#2f7fe0"];
const grid = (n: number, across: number, pitch: number): V2[] => { const down = ceil(n / across); return Array.from({ length: n }, (_, i): V2 => { const row = Math.floor(i / across), here = min(across, n - row * across); return [((i % across) - (here - 1) / 2) * pitch, ((down - 1) / 2 - row) * pitch]; }); };
/** Several of the same thing side by side, as one part with one hole for all of them. */
const many = (one: { buy: Bought; seat: Seat }, spots: V2[], name: string, o: { each?: (i: number, b: Bit) => Bit; more?: Bit[]; pad?: number; fix?: string } = {}): Use => { const xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]), w = max(...xs) - min(...xs) + one.seat.w + (o.pad ?? 0), h = max(...ys) - min(...ys) + one.seat.h + (o.pad ?? 0), mx = (max(...xs) + min(...xs)) / 2, my = (max(...ys) + min(...ys)) / 2, at = spots.map(([x, y]): Vec => [x - mx, y - my, 0]); return { as: name, m: keyrow(spots.length, { ...one.buy, type: `${one.buy.type}-x${spots.length}`, name: `${one.buy.name}, ${spots.length} of them`, kg: one.buy.kg! * spots.length, price: one.buy.price * spots.length, bits: [...(o.each ? at.flatMap((p, i) => one.buy.bits.map((b) => { const c = o.each!(i, b); return { ...c, s: put(c.s, p) }; })) : one.buy.bits.map((b) => ({ ...b, s: join(...at.map((p) => put(b.s, p))) }))), ...(o.more ?? [])] }, { ...one.seat, w, h, hole: join(...at.map((p) => put(one.seat.hole!, p))), fix: o.fix ?? one.seat.fix }) }; };
/** A ball-top arcade stick with a switch each way, bolted up under the panel. */
const joystick = (tint: string): { buy: Bought; seat: Seat } => ({ buy: part("joystick-arcade", "Arcade joystick, ball top, four switches", 0.19, 9, [bit(ball(17.5, [0, 0, 40]), tint), metal(rod(4.8, 40, "z", [0, 0, 12]), STEEL), bit(rod(19, 1.6, "z", [0, 0, 0.8], 48), "#26272a"), metal(cut(box(95, 53, 1.6, [0, 0, -WALL - 0.8], 3), rod(11, 9)), "#8f9497"), bit(join(box(62, 50, 22, [0, 0, -WALL - 12.6], 3), rod(9, 6, "z", [0, 0, -WALL - 26])), "#26272a")], { size: "95 × 53 mm plate, 32 mm under the panel", search: "arcade joystick ball top microswitch zippy sanwa style" }), seat: { w: 97, h: 56, deep: 33, proud: 58, hole: rod(12, 12), pegs: [[-42, 20.5], [42, 20.5], [42, -20.5], [-42, -20.5]], peg: 0.01, fix: "four screws up through its plate" } });
/** A big aluminium knob with a dip for a fingertip, over the shaft of an encoder. */
const bigKnob = (tint: string): Bit[] => { const r = 28; return [bit(cut(spin([[0, 2], [r - 1.2, 2], [r, 3.2], [r, 17.6], [r - 1.6, 19.4], [0, 19.4]], [0, 0, 0], "z", 72), ...Array.from({ length: 48 }, (_, i) => rod(0.55, 12.5, "z", [(r + 0.15) * cos((i / 48) * TAU), (r + 0.15) * sin((i / 48) * TAU), 10], 6)), ball(16, [r * 0.55, 0, 33.8])), tint, "metal")]; };
const arc = (r0: number, r1: number, a: number, b: number, t: number): Solid => { const n = 20, on = (r: number, i: number): V2 => { const q = (a + ((b - a) * i) / n) * RAD; return [r * cos(q), r * sin(q)]; }; return plate([...Array.from({ length: n + 1 }, (_, i) => on(r1, i)), ...Array.from({ length: n + 1 }, (_, i) => on(r0, n - i))], t); };
/** Four rubber feet under a flat case. */
const FOOT = 2.6, feet = (k: Thing, c: Cased) => { const b = RUBBER(12, FOOT), x = c.round ? c.W * 0.33 * Math.SQRT1_2 : c.W / 2 - 13, y = c.round ? x : c.H / 2 - 13; for (const sx of [1, -1]) for (const sy of [1, -1]) k.buy(c.link, b, [sx * x, sy * y, -c.D]); };

// ---- the program ----
function told(kind: Kind, job: Job, n: number, mac: boolean): { labels: string[]; prog: { nums: Num[]; code: string; every: number }; from: string } {
  const pick = (s: Say) => (mac && s[2]) || s[1], base = job in SAYS ? SAYS[job as "calls"] : null, /* the left foot goes back, and the right one on */ all = base && kind === "pedals" && job === "pages" ? [base.keys[1], base.keys[0], ...base.keys.slice(2)] : base?.keys ?? [], says = all.slice(0, n), KEYS: Num = ["KEYS", says.map(pick), `what each one presses, in order. Join keys that go down together with a +`];
  if (kind === "knob" && job === "music") return { labels: [], from: "", prog: { every: 5, nums: [["SLIDER", 1, "which MIDI control it moves, 0 to 127. 1 is the mod wheel"], ["TURNS", 2, "how many turns take it from nothing to full"], ["CLICKS", 20, "clicks in one turn of the knob"]], code: `last, share, was = None, 0.5, False
def step(t):
    global last, share, was
    if last is None:
        last = clicks()
    turned = clicks() - last
    last += turned
    if turned:
        share = max(0, min(1, share + turned / (TURNS * CLICKS)))
        control(SLIDER, share)
    if pressed() and not was:  # press it to go back to the middle
        share = 0.5
        control(SLIDER, share)
    was = pressed()
    for i in range(3):
        dot(i, dim((255, 255, 255), max(0.08, min(1, share * 3 - i))))
    show()` } };
  if (kind === "knob") { const t = TURNS[job], act = job === "sound" ? "media" : "tap"; return { labels: [], from: "", prog: { every: 5, nums: [["UP", pick(t.up), "sent for each click to the right"], ["DOWN", pick(t.down), "sent for each click to the left"], ["PRESS", pick(t.press), "sent when you press it"]], code: `last, was, lively = None, False, -9999
def step(t):
    global last, was, lively
    if last is None:
        last = clicks()
    turned = clicks() - last
    last += turned
    for _ in range(abs(turned)):
        ${act}(UP if turned > 0 else DOWN)
    if pressed() and not was:
        ${act}(PRESS)
    if turned or pressed():
        lively = t
    was = pressed()
    for i in range(3):  # it glows while you use it, and dozes when you don't
        dot(i, dim((255, 255, 255), max(0.15, 1 - (t - lively) / 1500)))
    show()` } }; }
  if (job === "music") { const drums = DRUMS.slice(0, n), feet_ = kind === "pedals"; return { labels: feet_ ? ["1", "2", "3", "4"].slice(0, n) : drums.map((d) => d[0]), from: feet_ ? "" : "General MIDI's drum numbers", prog: { every: 2, nums: [["KEYS", feet_ ? [80, 81, 82, 83].slice(0, n) : drums.map((d) => d[1]), feet_ ? "the MIDI control each pedal works. Teach them to your program with its MIDI learn button" : "the MIDI note each pad plays. These are the General MIDI drums"]], code: PRESSED(feet_ ? "control(KEYS[i], 1 if now_down else 0)" : "note(KEYS[i], now_down)") } }; }
  if (kind === "stick") return { labels: [], from: "MAME's own keys", prog: { every: 4, nums: [["KEYS", ARCADE, "up, down, left, right, six buttons, coin and start. These are what MAME expects"]], code: `def step(t):
    hold("+".join([KEYS[i] for i in range(len(KEYS)) if pressed(i)]))` } };
  if (kind === "pinball") return { labels: [], from: "Visual Pinball's own keys", prog: { every: 4, nums: [["KEYS", ["LEFT_SHIFT", "RIGHT_SHIFT", "1", "ENTER"], "left flipper, right flipper, start and plunger. These are what Visual Pinball expects"], ["BUMP", "SPACE", "the key for a nudge of the table"], ["SHOVE", 1.2, "how hard a nudge has to be, in g. 1 is standing still"]], code: `nudged = -999
def step(t):
    global nudged
    keys_down = [KEYS[i] for i in range(len(KEYS)) if pressed(i)]
    if push() > SHOVE and t - nudged > 400:
        nudged = t
    if t - nudged < 80:
        keys_down.append(BUMP)
    hold("+".join(keys_down))` } };
  if (kind === "mouse") return { labels: [], from: "", prog: { every: 10, nums: [["STILL", 3, "degrees it can lean without moving the pointer"], ["SPEED", 0.45, "dots each look, for each degree past that"], ["WAIT", 1.2, "seconds of holding still that make a click. 0 leaves clicking to the button"], ["RIGHT", 1, "-1 if left and right are the wrong way round"], ["DOWN", 1, "-1 if up and down are"]], code: `flat = None
moved, since = False, 0
def past(a):  # how far it leans past the part that doesn't count
    return a - STILL if a > STILL else a + STILL if a < -STILL else 0
def step(t):
    global flat, moved, since
    if flat is None or (pressed() and t < 3000):  # wherever it is when you plug it in counts as level
        flat = slope()
    now_at = slope()
    x, y = past(now_at[0] - flat[0]) * RIGHT, past(now_at[1] - flat[1]) * DOWN
    if x or y:
        point(x * SPEED, y * SPEED)
        moved, since = True, t
    rested = moved and WAIT > 0 and t - since > WAIT * 1000
    click(pressed() or rested)
    if rested:
        moved = False` } };
  return { labels: says.map((s) => s[0]), from: base!.from, prog: { every: 5, nums: [KEYS], code: PRESSED(`if now_down:\n                ${job === "sound" ? "media" : "tap"}(KEYS[i])`) } };
}
/** Pushes some of its switches, one after another, for so many seconds each. */
const work = (id: string, name: string, says: string, moves: [number[], number][]): Do => ({ id, name, says, *go(w, s) { for (const [down, secs] of moves) { for (let i = 0; i < 16; i++) w.press[i] = down.includes(i); yield* hold(s, secs, down.length ? name : "Let go"); } w.press.fill(false); yield* hold(s, 0.6, "Let go"); } });

/** Whether it tips when it's used hard. */
function stays(b: Built, c: Cased, kind: Kind): Finding {
  const arm = (c.H / 2 - 13) / 1000, kg = b.kg, tall = (c.D + FOOT + (kind === "stick" ? 40 : 14)) / 1000;
  if (kind === "stick") { const tips = (kg * 9.81 * arm) / tall; return finding({ id: "stays", name: "Push on the stick before it tips", value: tips, limit: 4, unit: "N", better: "more", says: `It takes ${tips.toFixed(1)} N at the top of the stick to tip it, and the stick's springs need about 2.`, how: "Weight times half the space between its feet, over the height of the ball", sums: [["Weight", `${kg.toFixed(2)} kg`], ["From its middle to its feet", `${R(arm * 1000)} mm`], ["Height of the ball", `${R(tall * 1000)} mm`]], source: "2 N to work the stick is nominal", limits: "Your hand resting on it helps, and isn't counted" }); }
  const lean = Math.atan(arm / tall) / RAD; return finding({ id: "stays", name: "How crooked you can hit it", value: lean, limit: 25, unit: "°", better: "more", says: `You can hit it ${R(lean)}° off straight before it tips.`, how: "From the edge of the dome to its nearest feet. Its own weight only helps", sums: [["Half the space between its feet", `${R(arm * 1000)} mm`], ["Height of the dome", `${R(tall * 1000)} mm`]] });
}
/** What's painted on the pinball box: three bumpers, two flippers and the lanes between them. */
function table(at: V2, keys: V2, accent: string): Mark[] {
  const [x, y] = at, disc = (q: V2, r: number, t: number) => rod(r, t, "z", [x + q[0], y + q[1], t / 2], 40), RED = accent, GOLD = "#f2b51d", bumpers: V2[] = [[-30, 24], [30, 24], [0, -2]], bat = (s: number, t: number): Solid => hull(rod(5, t, "z", [x + s * 34, y - 34, t / 2], 24), rod(2.8, t, "z", [x + s * 8, y - 45, t / 2], 20)), lane = (s: number, t: number): Solid => join(...([[78, 40], [78, -18], [44, -36]] as V2[]).slice(1).map((b, i) => { const a = ([[78, 40], [78, -18], [44, -36]] as V2[])[i]; return hull(rod(1.3, t, "z", [x + s * a[0], y + a[1], t / 2], 12), rod(1.3, t, "z", [x + s * b[0], y + b[1], t / 2], 12)); }));
  return [{ c: IVORY, s: (t) => join(...bumpers.map((q) => cut(disc(q, 13, t), disc(q, 10.4, 9))), ...bumpers.map((q) => disc(q, 3.4, t))) }, { c: RED, s: (t) => join(...bumpers.map((q) => cut(disc(q, 10, t), disc(q, 3.8, 9)))) }, { c: GOLD, s: (t) => join(bat(1, t), bat(-1, t)) }, { c: IVORY, s: (t) => join(lane(1, t), lane(-1, t)) }, ...([[-44, "START"], [44, "PLUNGER"]] as [number, string][]).map(([dx, w]) => ({ c: IVORY, s: (t: number) => put(lettered(w, 3.6, t, { stroke: 0.9 }).solid!, [keys[0] + dx * 0.36, keys[1], 0]) }))];
}
const FLOOR = 18, STOMP = 104, DEEP = 240;
/** A board on the floor with bought foot switches along the front, and the box behind them. */
function pedals(k: Thing, g: Gadget, n: number, labels: string[], colour: string, finds: Finding[], job: Job) {
  const wide = max(236, n * STOMP + 20), z = FOOT + FLOOR, x = DEEP / 2 - 66, ys = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * STOMP);
  const wood = k.made(k.root, "board", "Board", plate(outline(DEEP, wide, 16), FLOOR, [], [0, 0, FOOT]), "ply", { color: colour, size: `${DEEP} × ${wide} × ${FLOOR} mm`, note: "18 mm birch ply. Round its corners and edges, and give it two coats of paint. The words are painted through a stencil, or cut from sticky vinyl" }); for (const sx of [1, -1]) for (const sy of [1, -1]) k.buy(k.root, RUBBER(20, FOOT), [sx * (DEEP / 2 - 18), sy * (wide / 2 - 18), FOOT]);
  const c = cased(k, g.p, { hold: "flat", port: "up", r: 8, mat: "pla", least: [110, 52], exits: Object.fromEntries(g.p.got.map((q) => [q.use.as, "down" as const])), at: ({ H, D }) => [-DEEP / 2 + H / 2 + 12, 0, z + D] }), outs = Object.values(c.exits).sort((a, b) => a.at[1] - b.at[1]);
  ys.forEach((y, i) => {
    k.buy(k.root, { ...g.p.got[i].use.m.buy, fix: "two 4 × 25 mm screws up through the board" }, [x, y, z]); const e = outs[i].at, back = x - 36, m = (e[0] + back) / 2; lead(k, `Pedal ${i + 1}'s own lead, cut short`, [[e[0] - 8, e[1], e[2]], [e[0] + 10, e[1], e[2]], [m, e[1] + (y - e[1]) * 0.45, z + 4], [back - 8, y, z + 7], [back + 3, y, z + 9]], 2.2, "#26272a", { fix: "a knot inside the wall" });
    const w = labels[i] && lettered(labels[i], labels[i].length < 3 ? 13 : 10, 0.5, { stroke: 2.2, wide: STOMP - 24 }).solid; if (w) wood.bits.push(bit(put(w, [DEEP / 2 - 17, y, z - 0.1], [0, 0, 90]), k.accent));
  });
  usbLead(k, c, [[-DEEP / 2 - 34, -10, 3], [-DEEP / 2 - 80, -34, 2], [-DEEP / 2 - 130, -28, 2]]); k.extra("Wood screws, 4 × 25 mm", n * 2, 0.06, "Hold the pedals, up through the board"); k.extra("Wood screws, 3 × 16 mm", 2, 0.05, "Hold the box, through its base from inside");
  finds.push(finding({ id: "shoe", name: "Room for a shoe", value: STOMP, limit: 100, unit: "mm", better: "more", says: `The pedals are ${STOMP} mm apart, and a shoe is about 100 mm wide.`, how: "From the middle of one pedal to the middle of the next", source: "The width of a big man's shoe, nominal" }));
  return g.done({ boxes: [c], finds, loose: true, steps: [{ title: "Make the board", text: "Saw the board, round its corners and edges, sand it and paint it. Stick a rubber foot under each corner. Lay the pedals out with your shoes on before you mark their screws.", items: ["board", "foot-switch"] }, { title: "Shorten the leads", text: "Cut each pedal's lead to about 250 mm. Feed it through its hole in the box, knot it inside, and solder one wire to its pin and the other to ground.", items: ["cable-lead"] }], use: job === "music" ? "Plug it into the computer. In your music program choose MIDI learn, then step on the pedal." : "Plug it into the computer or tablet and put it where your toes find it.", from: [1, -0.45, 0.62], far: 0.95 });
}
const outline = (a: number, b: number, r: number): V2[] => ([[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const).flatMap(([sx, sy, a0]) => Array.from({ length: 7 }, (_, i): V2 => { const q = (a0 + i * 15) * RAD; return [sx * (a / 2 - r) + r * cos(q), sy * (b / 2 - r) + r * sin(q)]; }));
/** A cap, and a small box clipped to its peak. */
function mouse(k: Thing, g: Gadget, colour: string, finds: Finding[]) {
  const A = 99, B = 79, H = 118, LONG = 74, lift = 9, dip = 8, peakAt = (y: number, f: number): Vec => { const u = y / 76, x0 = A * Math.sqrt(max(0, 1 - (y / B) ** 2)) - 7, l = LONG * Math.sqrt(max(0, 1 - u * u)) + 8, dx = l * f; return [x0 + dx, y, lift - 12 * u * u - dx * Math.tan(dip * RAD) + 6]; };
  const crown = cut(put(ball(B, [0, 0, 0], [A / B, 1, H / B]), [0, 0, 0]), box(400, 400, 200, [0, 0, -100])), seam = (a: number): Solid => bent(Array.from({ length: 11 }, (_, i): Vec => { const q = (i / 10) * 86 * RAD; return [(A + 0.2) * cos(q) * cos(a), (B + 0.2) * cos(q) * sin(a), (H + 0.2) * sin(q)]; }), 0.7, { n: 6 }), rows = Array.from({ length: 25 }, (_, i) => -75 + i * 6.25), T = 3;
  const cap = k.made(k.root, "cap", "Your cap", crown, "canvas", { own: true, color: colour, kg: 1e-5, size: "yours", more: [bit({ k: "loft", rings: rows.map((y): Vec[] => { const a = peakAt(y, 0), b = peakAt(y, 1); return [a, b, [b[0], b[1], b[2] + T], [a[0], a[1], a[2] + T]]; }) }, colour), bit(join(...[0, 60, 120, 180, 240, 300].map((a) => seam((a + 30) * RAD)), ball(6, [0, 0, H], [1, 1, 0.5])), "#23242a")] }); cap.bits.forEach((b) => (b.shine = "cloth"));
  const c = cased(k, g.p, { hold: "hand", port: "right", r: 7, name: "Pod", mat: "petg", at: ({ H: h, D }) => { const tip = peakAt(0, 1), s = sin(dip * RAD), q = cos(dip * RAD), back = h / 2 - 9; return [tip[0] - back * q + (D + 0.3) * s, 0, tip[2] + T + back * s + (D + 0.3) * q]; }, turn: [dip, 0, 90], marks: (q) => [{ c: k.accent, s: (t) => join(...[0, 90, 180, 270].map((a) => put(plate([[-3.4, 14], [3.4, 14], [0, 18.6]], t), [...q.spots["Click button"], 0], [0, 0, a]))) }] }), end = -c.H / 2, gap = T + 0.5;
  k.made(c.link, "clip", "Clip", join(box(24, 8, gap + 2.8, [0, end + 4, -c.D - (gap + 2.8) / 2], 1), hull(box(24, 1, 2.6, [0, end + 0.5, -c.D - gap - 1.5]), box(24, 1, 2.6, [0, end + 40, -c.D - gap - 1.5])), box(24, 5, 1.1, [0, end + 38, -c.D - gap + 0.35], 0.5)), "petg", { size: `24 × 40 × ${R(gap + 5)} mm`, note: "Print it on its side, so it bends along its layers", fix: "superglue, and two M2 × 6 screws through the base from inside" });
  const p = c.plug!.at; usbLead(k, c, [[p[0] - 14, p[1] + 44, 34], [p[0] - 60, p[1] + 62, 2.2], [-60, 118, 2], [-190, 92, 2]], "USB lead that carries data, 3 m");
  k.note("ok", "Getting used to it", "Switch it on with your head level. If the pointer creeps, make STILL bigger. If your neck aches, make SPEED bigger, so you lean less.");
  return g.done({ boxes: [c], held: true, where: ["bench"], hint: "", steps: [{ when: "after", title: "Fit the clip", text: "Glue the clip under the pod with its open end to the back, and drive the two screws. Slide it onto the peak of the cap until it stops.", items: ["clip"] }], use: "Put the cap on, look straight ahead and plug it in. Lean your head and the pointer goes that way. Hold still for a second to click, or press the button on the pod.", from: [1, -0.62, 0.42], far: 0.95, finds: (b) => { const gram = b.links[c.link].kg * 1000; return [...finds, finding({ id: "weight", name: "Weight on the cap", value: gram, limit: 80, unit: "g", better: "less", says: `The pod weighs ${R(gram)} g, less than a phone, so the cap stays where you put it.`, how: "Everything in the pod, added up", source: "80 g is nominal: a head torch with its battery weighs about that" })]; } });
}
const TITLE: Record<Kind, string> = { keys: "Shortcut keys", button: "Big button", knob: "Desk knob", pedals: "Foot pedals", pads: "Drum pads", stick: "Arcade stick", pinball: "Pinball controller", mouse: "Tilt mouse" };
export const controller: Recipe = {
  id: "controller", name: "Computer controller", how: ["gadget"], what: "a thing that plugs into a computer by USB and controls it: a pad of shortcut keys, one big button, a volume knob, foot pedals, MIDI drum pads, an arcade stick, a pinball controller, or a mouse worked by tilting your head or hand",
  like: "macro pad macropad macro keyboard shortcut keys hotkeys stream deck button box numpad keypad usb keyboard volume knob media controller scroll wheel jog wheel foot pedal foot switch page turner midi controller midi pads midi foot board drum pad game controller gamepad joystick arcade stick fight stick pinball controller head mouse air mouse hands-free mouse usb controller mute button panic button", not: /remote control(led)?|\brc\b|robot|drone|motor (speed )?control|temperature control|light switch|guitar pedal|thermostat|flight stick|plays? (a tune|music|sounds) (by itself|out loud)/,
  hears: [[/shortcut|macro|hot ?key|stream ?deck|numpad|key ?pad/, { kind: "keys" }], [/(big|large|giant|one|red|panic|emergency|mute) (red |mute |usb )?button/, { kind: "button" }], [/knob|dial\b|jog|scroll|powermate/, { kind: "knob" }], [/pedal|foot|feet|page.?turn/, { kind: "pedals" }], [/drum|\bpads\b|launch ?pad|finger/, { kind: "pads" }], [/arcade|joystick|fight ?stick|mame|retro|game ?(pad|controller)/, { kind: "stick" }], [/pinball/, { kind: "pinball" }], [/mouse|head|tilt|hands.?free|cursor|pointer|nunchuk/, { kind: "mouse" }], [/zoom|teams|\bcalls?\b|meeting|mute|camera/, { job: "calls" }], [/copy|paste|undo|photoshop|draw|paint|brush|\bcad\b/, { job: "edit" }], [/volume|music player|spotify|play and pause|next (song|track)|louder/, { job: "sound" }], [/video edit|film|premiere|resolve|final cut|scrub/, { job: "video" }], [/page|sheet music|slides|presentation|powerpoint/, { job: "pages" }], [/stream|\bobs\b|scenes?\b|own (keys|shortcuts)|any program|macros?/, { job: "own" }], [/midi|ableton|garageband|logic pro|music program|loop|vj/, { job: "music" }], [/\bmac\b|macbook|imac|apple/, { computer: "mac" }], [/windows|\bpc\b|linux/, { computer: "windows" }]],
  slots: [
    { id: "kind", name: "Kind", says: "what you press, turn or lean", pick: { keys: "a small pad of shortcut keys, like a piece of keyboard", button: "one big button to slap", knob: "a big knob to turn and press", pedals: "foot pedals, for when your hands are busy", pads: "a grid of finger drum pads", stick: "an arcade joystick with six buttons", pinball: "a pinball box: flipper buttons on its sides, and it feels a nudge", mouse: "a mouse you tilt: clip it to a cap and move your head, or hold it" }, usual: "keys" },
    { id: "job", name: "What it does", says: "what it does on the computer", pick: { calls: "video calls: mute, camera, raise your hand, leave", edit: "editing words and pictures: undo, copy, paste, brush size", sound: "volume, play and next song", video: "cutting film: play, in, out, a frame at a time", pages: "turns pages of slides or sheet music", own: "spare shortcuts for you to give a meaning, such as scenes when you stream", music: "MIDI notes and controls for a music program", play: "plays games", point: "moves the pointer and clicks" }, usual: "calls", can: (v) => CAN[v.kind as Kind] },
    { id: "count", name: "How many", says: "how many keys, pads or pedals", min: 1, max: 16, step: 1, usual: 6, usually: (v) => ({ keys: 6, pedals: 2, pads: 16, stick: 8, pinball: 4 })[v.kind as string] ?? 1 },
    { id: "computer", name: "Computer", says: "what it plugs into, because their shortcuts differ", pick: { windows: "Windows or Linux", mac: "a Mac" }, usual: "windows" },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, job = v.job as Job, asked = Number(v.count), most = job in SAYS ? SAYS[job as "calls"].keys.length : 16, n = kind === "keys" ? max(2, min(12, most, asked)) : kind === "pedals" ? max(1, min(4, most, asked)) : kind === "pads" ? (asked > 12 && most > 12 ? 16 : asked > 8 ? 12 : asked > 6 ? 8 : asked > 4 ? 6 : 4) : 1, k = make("controller", kind === "button" && job === "calls" ? "Big mute button" : TITLE[kind], look), { labels, prog: said, from } = told(kind, job, n, v.computer === "mac"), prog: Program = program(k.m.name, said.nums, [said.code], said.every), accent = look.accent;
    const cap = (i: number) => (i ? "#e9e6dc" : accent), across = kind === "pads" ? (n > 6 ? 4 : n > 4 ? 3 : 2) : n < 4 ? n : n === 4 ? 2 : n < 10 ? 3 : 4, spots = grid(n, across, kind === "pads" ? 40 : SQUARE), blank = keyswitch("#e9e6dc"), S30 = pushButton(30, IVORY, 3, { name: "30 mm arcade button" }), S24 = (tint: string) => pushButton(24, tint, 2.5, { name: "24 mm arcade button" }), wordOn = (i: number) => lettered(labels[i], 3, 0.25, { stroke: 0.62, wide: 11.2 }).solid;
    /** Six buttons in the curve that fingers lie in. */ const SIX: V2[] = [[0, 0], [33, 15], [69, 13], [-4, -36], [29, -21], [65, -23]];
    const uses: Record<Kind, () => Use[]> = {
      keys: () => [many(blank, spots, "Keys", { fix: "their own clips", each: (i, b) => (b.c === "#e9e6dc" ? { ...b, c: cap(i) } : b), more: spots.flatMap(([x, y], i) => { const w = wordOn(i); return w ? [bit(put(w, [x, y, 9.98]), i ? INKY : IVORY)] : []; }) })],
      button: () => { const b = pushButton(60, accent, 6, { name: "60 mm dome arcade button", dome: true }); return [{ as: "Button", m: keyrow(1, b.buy, b.seat) }]; },
      knob: () => [use("knob", "Knob")], pedals: () => Array.from({ length: n }, (_, i) => use("pedal", `Pedal ${i + 1}`)),
      pads: () => [many(S30, spots, "Pads", { fix: "their own nuts", each: (i, b) => (b.c === IVORY ? { ...b, c: [accent, IVORY, "#3a3b3e", IVORY][(i + Math.floor(i / across)) % 4] } : b) })],
      stick: () => { const j = joystick(accent); return [{ as: "Stick", m: keyrow(4, j.buy, j.seat) }, many(S30, SIX, "Buttons", { fix: "their own nuts", each: (i, b) => (b.c === IVORY ? { ...b, c: i % 3 === 0 ? accent : IVORY } : b) }), many(S24("#e9e6dc"), [[-20, 0], [20, 0]], "Coin and start", { fix: "their own nuts" })]; },
      pinball: () => [{ as: "Left flipper", m: keyrow(1, pushButton(30, accent, 3, { name: "30 mm arcade button" }).buy, S30.seat) }, { as: "Right flipper", m: keyrow(1, pushButton(30, accent, 3, { name: "30 mm arcade button" }).buy, S30.seat) }, many(S24("#f2b51d"), [[-44, 0], [44, 0]], "Start and plunger", { fix: "their own nuts" }), use("motion", "Nudge sensor")],
      mouse: () => [use("push", "Click button"), use("motion", "Tilt sensor")],
    };
    const g = gadget(k, { uses: uses[kind](), feed: "usb", host: true, can: ["usb"], prog, ...(kind === "knob" ? { leds: [0, 1, 2].map((i) => ({ tint: "white", n: 1, lamp: `ring${i}`, as: `Glow ${i + 1}` })) } : {}), about: kind === "mouse" ? "Lean it and the pointer goes that way" : kind === "knob" ? "Turn it and press it" : "To the computer it's an ordinary keyboard or instrument", first: kind === "stick" || kind === "pinball" ? ["play"] : kind === "knob" ? ["turn"] : kind === "mouse" ? ["lean", "nod"] : ["press"],
      pokes: kind === "stick" ? [work("play", "Play a game", "play a game", [[[3], 0.5], [[3, 4], 0.25], [[3], 0.3], [[], 0.2], [[2], 0.4], [[2, 5], 0.25], [[1], 0.3], [[1, 6], 0.2], [[0], 0.3]])] : kind === "pinball" ? [work("play", "Play a ball", "play a ball", [[[3], 0.6], [[], 0.8], [[0], 0.15], [[], 0.5], [[1], 0.15], [[], 0.4], [[0, 1], 0.2]])] : kind === "pads" ? [work("beat", "Play a beat", "play a beat", [0, 2, 1, 2, 0, 0, 1, 2].map((i): [number[], number] => [[min(i, n - 1)], 0.22]))] : [] });
    const finds: Finding[] = [], every = said.every, bus = job === "music" ? 1 : 8, wait = every + bus, limit = job === "music" ? 10 : job === "play" ? 17 : 100; finds.push(finding({ id: "quick", name: "Time from press to computer", value: wait, limit, unit: "ms", better: "less", says: `The computer knows within ${wait} ms. ${{ music: "Players start to feel a delay at about 10", play: "One picture of a game lasts 17", point: "Under 100 feels like no wait at all" }[job as "music"] ?? "Under 100 feels like no wait at all"}.`, how: "How often the program looks at its switches, and how often the computer asks for news", sums: [["The program looks every", `${every} ms`], ["The computer asks every", `${bus} ms`]], source: job === "music" ? "Wessel and Wright, 2002: 10 ms for an instrument" : job === "play" ? "60 pictures a second" : "Card, Moran and Newell: 0.1 s feels like now", limits: "The program that hears it takes its own time on top" }));
    if (from) k.note("ok", "What it presses", `${from}. They're all in KEYS, near the top of main.py, so you can change any of them.`);
    // ---- where it lives ----
    if (kind === "pedals") return pedals(k, g, n, labels, look.color, finds, job);
    if (kind === "mouse") return mouse(k, g, look.color, finds);
    const art: Fit = { as: "Art", seat: { w: 176, h: 92, deep: 0, proud: 0 }, wires: 0 }, knobFit = (): Fit => { const m = g.p.got[0].use.m; return { as: "Knob", wires: 5, buy: { ...m.buy, name: `${m.buy.name}, and a 56 mm aluminium knob`, kg: 0.075, price: m.buy.price + 6, bits: [...bigKnob(accent), ...m.buy.bits.slice(1)] }, seat: { ...m.seat!, w: 57, h: 57 }, round: true }; };
    const RING = 33.5, ring = [90, 210, 330], glows = ring.map((a): V2 => [RING * cos(a * RAD), RING * sin(a * RAD)]), marks = (q: { spots: Record<string, V2>; W: number; H: number }): Mark[] => (kind === "button" ? under({ Button: [labels[0], 45] }, IVORY, 8)(q) : kind === "stick" ? [...[[-20, "COIN"], [20, "START"]].map(([x, w]) => ({ c: IVORY, s: (t: number) => put(lettered(String(w), 3.4, t, { stroke: 0.9 }).solid!, [q.spots["Coin and start"][0] + Number(x), q.spots["Coin and start"][1] - 20, 0]) })), ...(look.label && look.label !== "TEST" ? [{ c: IVORY, s: (t: number) => put(lettered(look.label.toUpperCase().slice(0, 12), 9, t, { stroke: 2, wide: 90 }).solid!, [-q.W / 2 + 62, q.H / 2 - 24, 0]) }] : [])] : kind === "pads" && job === "music" ? spots.map(([x, y], i) => ({ c: IVORY, s: (t: number) => put(lettered(labels[i], 2.8, t, { stroke: 0.7, wide: 30 }).solid!, [q.spots.Pads[0] + x, q.spots.Pads[1] + y - 20.6, 0]) })) : kind === "pinball" ? table(q.spots.Art, q.spots["Start and plunger"], accent) : []);
    const asks: Record<"keys" | "button" | "knob" | "pads" | "stick" | "pinball", Partial<CaseAsk>> = {
      keys: { rows: [["Keys"]], r: 9, panel: INKY, least: [across * SQUARE + 16, ceil(n / across) * SQUARE + 16] }, button: { rows: [["Button"]], r: 16, least: [104, 116], panel: INKY }, knob: { rows: [[knobFit()]], round: true, least: [86, 86], away: [cut(rod(RING + 2.6, 1.6, "z", [0, 0, 0], 72), rod(RING - 2.6, 9, "z", [0, 0, 0], 72)), ...glows.map(([x, y]) => rod(2.6, 14, "z", [x, y, 0], 24))] },
      pads: { rows: [["Pads"]], r: 10, panel: INKY }, stick: { rows: [["Coin and start"], ["Stick", "Buttons"]], r: 10, gap: 6, least: [244, 150], most: 248, panel: INKY }, pinball: { rows: [[art], ["Start and plunger"]], sides: [{ as: "Left flipper", side: "left" }, { as: "Right flipper", side: "right" }], r: 10, least: [206, 164], most: 248, panel: "#23315c" },
    }, c = cased(k, g.p, { hold: "flat", port: "up", mat: "pla", at: ({ D }) => [0, 0, D + FOOT], marks, ...asks[kind] }); feet(k, c);
    if (kind === "knob") {
      const at = c.spots.Knob; ring.forEach((a, i) => k.made(c.link, "ring", `Glowing ring, part ${i + 1}`, put(arc(RING - 2.4, RING + 2.4, a - 58, a + 58, 1.4), [at[0], at[1], -0.75]), "petg", { color: "#eef3f6", size: "a third of a ring, 5 mm wide", note: "Print it in clear or white PETG", fix: "a thin line of superglue" }).bits.forEach((b) => { b.shine = "glow"; b.lamp = `ring${i}`; }));
      glows.forEach(([x, y], i) => k.buy(c.link, { ...part("led-5-white", "5 mm LED, white", 0.0003, 0.15, [bit(join(rod(2.4, 6.4, "z", [0, 0, -4.4], 20), rod(2.85, 1, "z", [0, 0, -7.9], 20)), "#f3f4f2", "clear"), metal(join(...[-1.27, 1.27].map((s) => rod(0.3, 5, "z", [s, 0, -10.6]))))], { size: "⌀5 mm", search: "5 mm LED white" }), fix: "a dab of hot glue from behind" }, [at[0] + x, at[1] + y, 0], [0, 0, ring[i]]));
    }
    if (kind === "stick") { /* Two cheeks, as arcade machines have. */ const cheek = (s: number) => { const l = c.H / 2 + 5, up = 9, lo = -c.D + 0.4, line: V2[] = [[-l + 12, up - 4], [-l, up - 16], [-l, lo], [l, lo], [l, up], [l - 40, up], [-l + 34, up - 4]]; return put(plate(line, 6), [s > 0 ? c.W / 2 + 0.05 : -c.W / 2 - 6.05, 0, 0], [90, 0, 90]); }; for (const s of [1, -1]) k.made(c.link, "cheek", s > 0 ? "Right cheek" : "Left cheek", cheek(s), "ply", { color: accent, size: `${R(c.H + 10)} × ${R(c.D + 9)} × 6 mm`, note: "Saw it from 6 mm ply, round its edges and paint it", fix: "wood glue and two 3 × 12 mm screws from inside the case" }); }
    usbLead(k, c, [[-c.H / 2 - 46, -8, 3], [-c.H / 2 - 90, -30, 2], [-c.H / 2 - 150, -24, 2]]);
    const uses_: Record<string, string> = { keys: `Plug it in. ${labels.length ? `The keys say what they do. ` : ""}It needs nothing installed on the computer.`, button: "Plug it in, and slap it.", knob: job === "music" ? "Plug it in. In your music program choose a slider, press MIDI learn and turn the knob." : TURNS[job]?.says ?? "", pads: job === "music" ? "Plug it in and choose it as an input in your music program. Pad for pad it's the General MIDI drum kit." : "Plug it in, and give each pad a meaning in the settings of the program you use.", stick: "Plug it in and start a game. MAME knows its keys already. In other games choose them in the settings.", pinball: "Plug it in and start Visual Pinball. Push the box to nudge the table." };
    return g.done({ boxes: [c], finds: (b) => [...finds, ...(kind === "stick" || kind === "button" ? [stays(b, c, kind)] : [])], steps: kind === "stick" ? [{ title: "Fit the cheeks", text: "Saw the two cheeks, sand them and paint them. Glue them to the sides with the case standing on its feet, and drive two screws into each from inside.", items: ["cheek"] }] : kind === "knob" ? [{ title: "Fit the ring", text: "Glue the three parts of the ring into their groove. Push each LED up its hole from behind, right to the ring, and hold it with hot glue.", items: ["ring", "led-5-white"] }] : [], use: uses_[kind], from: [1, -0.5, 0.8], far: 0.95 });
  },
  ready: [{ ask: "A little pad of keys to mute myself and turn my camera off in video calls", name: "Call keys", blurb: "Six real keyboard switches that work the buttons you always hunt for.", set: { kind: "keys", job: "calls", count: 6, computer: "windows" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "CALLS" } }],
};
