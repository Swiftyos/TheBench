// Things that keep time for you: a timer you turn, a reminder that won't let go, a flag that goes up when there's news, a count of days, a metronome and a clock for two players.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, type Bought } from "../../machine/shelf";
import { box, cut, join, plate, put, rod, type V2 } from "../../machine/solid";
import { cased, DOTS, gadget, heard, hold, program, pushButton, readable, ringed, ringIn, SERVO_OUT, SHELF, stick, TALL, use, type Cased, type CaseAsk, type Do, type Fit, type Lights, type Mark, type Num, type Program, type Use } from "../electric";
import { lettered } from "../letters";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, max, min, sin, cos, PI } = Math, TAU = PI * 2, RAD = PI / 180, INKY = "#1f2023", IVORY = "#f4f1e6";
type Kind = "countdown" | "nag" | "flag" | "since" | "beat" | "turns"; type Tells = "both" | "light" | "phone";

// ---- what each one does ----
/** A line that beeps, or nothing at all when it's meant to be silent. */
const beeps = (loud: boolean, when: string, hz = 2200) => (loud ? `\n    tone(${hz} if ${when} else 0)` : "");
const DOES: Record<Kind, (o: { loud: boolean; phone: boolean; minutes: number; hour: number; label: string }) => { nums: Num[]; code: string; every: number }> = {
  countdown: ({ loud, minutes }) => ({ every: 40, nums: [["MINUTES", minutes, "how long it runs when you press the knob without turning it first"], ["FULL", 60, "minutes when all the lights are on"], ["COUNT", 24, "how many lights there are"], ["COLOUR", [255, 120, 20], "red, green and blue, 0 to 255"]], code: `left, before, last, ringing, was = 0, 0, None, -1, False
def step(t):
    global left, before, last, ringing, was
    gone, before = (t - before) / 60000, t
    if last is None:
        last = clicks()
    turned = clicks() - last
    last += turned
    now_down = pushed()
    if turned:  # one click is one minute
        left, ringing = max(0, min(FULL, math.ceil(left) + turned)), -1
    elif now_down and not was:  # a press stops it, or starts the usual time
        left, ringing = 0 if left > 0 or ringing >= 0 else MINUTES, -1
    elif left > 0:
        left -= gone
        if left <= 0:
            left, ringing = 0, t
    was = now_down
    if ringing >= 0 and t - ringing > 60000:
        ringing = -1
    on = ringing >= 0 and (t - ringing) % 1000 < 600${beeps(loud, "on and (t - ringing) % 200 < 100")}
    for i in range(COUNT):  # the lights that are left are the time that's left
        share = max(0, min(1, left * COUNT / FULL - i))
        dot(i, (255, 255, 255) if on else dim(COLOUR, share))
    show()` }),
  nag: ({ loud, phone, minutes, hour, label }) => ({ every: 40, nums: [["HOUR", hour, "the hour it starts, 0 to 23"], ["MINUTE", 0, "and the minute"], ["AGAIN", minutes, "minutes between one nudge and the next"], ["COUNT", 24, "how many lights there are"], ["COLOUR", [255, 110, 0], "red, green and blue while it waits"], ["WHAT", label, "what it's about"]], code: `done_on = kept("done_on", 0)  # the day you last did it
thanked, told_at = -9999, -1
def step(t):
    global done_on, thanked, told_at
    hour, minute, second, _, day = now()[:5]
    late = (hour - HOUR) * 60 + minute - MINUTE
    waiting = late >= 0 and done_on != day
    if waiting and pressed():
        done_on, thanked, waiting = day, t, False
        keep("done_on", day)
    nudge = waiting and late > 0 and late % AGAIN == 0 and second < 20${beeps(loud, "nudge and second % 2 == 0 and t % 300 < 150")}${phone ? `
    if nudge and told_at != late:
        told_at = late
        tell("Don't forget: " + WHAT)` : ""}
    for i in range(COUNT):
        if waiting:  # breathes to begin with, and runs round when it has to ask again
            c = dim(COLOUR, 0.25 + 0.75 * (1 + math.sin(t / 700)) / 2 if not nudge else 1 if (t // 60 - i) % 8 < 3 else 0.05)
        elif t - thanked < 4000:
            c = (0, 200, 60) if i * 60 < t - thanked else (0, 0, 0)
        else:
            c = dim((0, 200, 60), 0.12) if i == 0 and done_on == day else (0, 0, 0)
        dot(i, c)
    show()` }),
  flag: ({ loud, minutes }) => ({ every: 40, nums: [["STAYS", minutes, "minutes it stays up if nobody presses the button. 0 is until somebody does"], ["DOWN", 10, "degrees. Change these two if your servo sits differently"], ["UP", 100, "degrees"], ["COLOUR", [255, 150, 0], "red, green and blue while it's up"]], code: `raised = -1
def step(t):
    global raised
    if mail():
        raised = t
    if raised >= 0 and (pressed() or STAYS and t - raised > STAYS * 60000):
        raised = -1
    up = raised >= 0
    swing(UP if up else DOWN)${beeps(loud, "up and t - raised < 1200 and (t - raised) % 400 < 200")}
    for i in range(8):
        dot(i, dim(COLOUR, 0.15 + 0.85 * max(0, math.sin(t / 250 - i * 0.6))) if up else (0, 0, 0))
    show()` }),
  since: () => ({ every: 100, nums: [["SETTLED", 60, "seconds the date has to stay the same before it counts. The clock may be wrong until it's on the Wi-Fi"]], code: `days, seen = kept("days", 0), kept("seen", 0)
date, same = 0, 0
def step(t):
    global days, seen, date, same
    day = now()[4]
    if day != date:
        date, same = day, t
    if day != seen and t - same > SETTLED * 1000:
        days += 1 if seen else 0
        seen = day
        keep("days", days)
        keep("seen", seen)
    if pressed() and days:  # it happened again
        days = 0
        keep("days", days)
    wipe()
    big("%d" % days)
    done()` }),
  beat: ({ loud }) => ({ every: 10, nums: [["SLOWEST", 40, "beats a minute with the knob right down"], ["FASTEST", 208, "and right up"], ["BAR", 4, "beats in a bar. The first one sounds higher"], ["COLOUR", [255, 120, 20], "red, green and blue"]], code: `due, nth, swung, was, going = 0, 0, 0, False, True
def step(t):
    global due, nth, swung, was, going
    now_down = pressed()
    if now_down and not was:
        going = not going
        due, nth = t, 0
    was = now_down
    every = 60000 / (SLOWEST + (FASTEST - SLOWEST) * dial())
    if going and t >= due:
        swung = due
        due += every
        nth += 1${loud ? `
        hit(3 if nth % BAR == 1 else 2)` : ""}
        if due < t:  # the knob was turned up
            due = t + every
    since_it = t - swung
    side = math.cos(math.pi * min(1, since_it / every)) * (1 if nth % 2 else -1)
    for i in range(8):  # a spot of light swings from end to end, and turns on the beat
        near = max(0, 1 - abs(i - 3.5 - 3.5 * side) / 1.3) if going else 0
        dot(i, dim(COLOUR, near))
    show()` }),
  turns: ({ minutes }) => ({ every: 20, nums: [["MINUTES", minutes, "minutes each player starts with"], ["EXTRA", 0, "seconds a player gets back for every move"]], code: `left = [MINUTES * 60000, MINUTES * 60000]
turn, before, clicked_at, held = -1, 0, -999, 0
def said(ms):
    s = math.ceil(ms / 1000)
    return "%d:%02d" % (s // 60, s % 60)
def step(t):
    global turn, before, clicked_at, held
    gone, before = t - before, t
    if pressed(0) and pressed(1):  # hold both down for a new game
        held += gone
        if held > 1500:
            left[0], left[1], turn = MINUTES * 60000, MINUTES * 60000, -1
    else:
        held = 0
        for i in range(2):
            if pressed(i) and turn != 1 - i and min(left) > 0:  # your move's done, so the other one's clock runs
                if turn == i:
                    left[i] += EXTRA * 1000
                turn, clicked_at = 1 - i, t
    if turn >= 0 and left[turn] > 0:
        left[turn] = max(0, left[turn] - gone)
        if left[turn] == 0:
            clicked_at = t
    over = min(left) == 0
    tone(880 if over and t - clicked_at < 1500 else 1500 if t - clicked_at < 40 else 0)
    wipe()
    say(0, "%s   %s" % ("*" if turn == 0 else " ", "*" if turn == 1 else " "))
    big(said(left[0]) + "  " + said(left[1]))
    say(4, "Time" if over else "" if turn >= 0 else "Press yours to start the other")
    done()` }),
};

// ---- parts of its own ----
const dial = (tint: string): Bought => { const b = SHELF.knob.buy, r = 17; return { ...b, name: `${b.name}, 34 mm across`, bits: [bit(cut(rod(r, 15, "z", [0, 0, 8.5], 64), ...Array.from({ length: 30 }, (_, i) => rod(0.6, 20, "z", [(r + 0.1) * cos((i / 30) * TAU), (r + 0.1) * sin((i / 30) * TAU), 8], 6)), box(1.8, 9, 1.2, [0, r - 6, 15.8])), tint), ...b.bits.slice(1)] }; };
/** Lines round a dial for every five minutes, with numbers at the quarters. */
const minutesRound = (at: V2, c: string): Mark[] => [{ c, s: (t) => join(...Array.from({ length: 12 }, (_, i) => { const a = -(i / 12) * TAU; return put(box(i % 3 ? 1.2 : 2, i % 3 ? 3 : 5, t, [0, 36.6, t / 2]), [at[0], at[1], 0], [0, 0, a / RAD]); })) }, ...([["60", 0, 44], ["15", 45.5, 0], ["30", 0, -44], ["45", -45.5, 0]] as [string, number, number][]).map(([w, x, y]) => ({ c, s: (t: number) => put(lettered(w, 5, t, { stroke: 1.1 }).solid!, [at[0] + x, at[1] + y, 0]) }))];
/** A pole with a flag on its end, on the servo's shaft. It lies across the front till it goes up. */
function flagged(k: Thing, c: Cased, tint: string, long: number) {
  const [x, y] = c.spots.Flag, f = k.link("flag", { on: c.link, joint: "hinge", axis: [0, 0, 1], at: [x + 5.5, y, 0], lo: -0.2, hi: 1.8, q: 0, damping: 0.002, friction: 0.002 }), cloth: V2[] = [[long - 30, -1], [long, -1], [long, -25], [long - 15, -19], [long - 30, -25]];
  k.made(f, "flag", "Flag", cut(join(rod(5.4, 5.2, "z", [0, 0, 10.3], 32), box(long, 3.6, 3, [long / 2, 0, 10.4], 1), plate(cloth, 1.8, [], [0, 0, 9.5])), rod(2.5, 4.4, "z", [0, 0, 7.8], 20)), "pla", { color: tint, size: `${R(long)} × 28 × 5 mm`, note: "Print it flat", fix: "over the servo's shaft with its little screw, and a drop of superglue on its arm" }); k.servo("flag", f, { stall: 0.17, top: 8 });
}
/** Lets the time run while nothing's drawn, so nobody has to sit through it. */
const skip = (id: string, name: string, minutes: number): Do => ({ id, name, says: `${name[0].toLowerCase()}${name.slice(1)}`, *go(_, s, st) { let was = 0; yield* hold(s, 3, `${R(minutes)} minutes go by`, (f) => { const ms = (f - was) * minutes * 60000; was = f; for (let left = ms; left > 0; left -= 5000) { const n = min(left, 5000); st.step(n); } }); yield* hold(s, 4, "There"); } });
const till = (hour: number): Do => ({ id: "then", name: "Skip to the reminder", says: "skip to the time it's set for", *go(_, s, st) { const m = Math.floor(st.clock / 60) % 1440; st.clock += ((hour * 60 - 1 - m + 1440) % 1440) * 60 + 57 - (st.clock % 60); yield* hold(s, 8, `${hour}:00`); } });

export const timer: Recipe = {
  id: "timer", name: "Timer or reminder", how: ["gadget"], what: "something that keeps time or reminds you: a kitchen or study timer with a knob, a reminder that nags till you've done it, a flag that goes up when there's news online, a counter of days since something, a metronome, or a chess clock",
  like: "timer countdown timer kitchen timer egg timer study timer pomodoro timer visual timer toothbrush timer reminder pill reminder medicine reminder nag notifier notification light notification flag alert box meeting reminder on air sign days since counter day counter counter metronome chess clock game clock stopwatch", not: /alarm clock|word clock|wall clock|time.?lapse|light timer|lamp timer|plug|race|lap time|burglar|fish feeder|water(s|ing)? (the|my) plants?/,
  hears: [[/pomodoro|kitchen|egg|cook|study|toothbrush|homework|count ?down|focus|bread/, { kind: "countdown" }], [/remind|nag|pill|tablet|medicine|forget|chore|bins?\b|every (day|morning|evening|night)|feed the/, { kind: "nag" }], [/flag|notif|new (video|mail|message|post)|when (some(one|body)|my|the|a) .*(online|post|upload|email|messag)|meeting|space station|\biss\b|internet|doorbell rings/, { kind: "flag" }], [/days (since|until|without)|counter|streak|accident/, { kind: "since" }], [/metronome|tempo|beats? (a|per) minute|\bbpm\b/, { kind: "beat" }], [/chess|two players|each player|turns/, { kind: "turns" }], [/silent|quiet|no (sound|noise|beep)|only light|deaf/, { tells: "light" }], [/phone|text me|message me/, { tells: "phone" }], [/battery|portable|cordless/, { power: "battery" }]],
  slots: [
    { id: "kind", name: "Kind", says: "how it helps", pick: { countdown: "a timer: turn the knob and the ring of lights runs down", nag: "a reminder at the same time every day, that nags until you press its button", flag: "a little flag that goes up when something happens online", since: "counts the days since you last pressed it", beat: "a metronome: it ticks, and a light swings from side to side", turns: "a clock for two players, for chess and other games" }, usual: "countdown" },
    { id: "minutes", name: "Minutes", says: "minutes it runs, waits between nudges, keeps its flag up or gives each player", unit: "min", min: 1, max: 60, step: 1, usual: 25, usually: (v) => ({ countdown: 25, nag: 10, flag: 60, turns: 10 })[v.kind as string] ?? 1 },
    { id: "hour", name: "Hour", says: "the hour of the day it reminds you, 0 to 23", unit: "h", min: 0, max: 23, step: 1, usual: 8 },
    { id: "tells", name: "Tells you with", says: "how it gets your attention", pick: { both: "lights and beeps", light: "lights only, with no sound", phone: "lights, and a message to your phone" }, usual: "both", can: (v) => (v.kind === "nag" ? ["both", "light", "phone"] : v.kind === "since" ? ["light"] : v.kind === "turns" ? ["both"] : ["both", "light"]) },
    { id: "power", name: "Power", says: "what it runs on", pick: { usb: "a phone charger", battery: "a battery it charges by USB" }, usual: "usb", can: (v) => (v.kind === "since" || v.kind === "nag" ? ["usb"] : ["usb", "battery"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, tells = v.tells as Tells, loud = tells === "both", minutes = Number(v.minutes), hour = Number(v.hour), accent = look.accent, named = look.label && look.label !== "TEST" ? look.label.toUpperCase() : "", label = named || { countdown: "", nag: "PILLS", flag: "NEWS", since: "THE LAST CAKE", beat: "", turns: "" }[kind], k = make("timer", { countdown: "Turn-and-go timer", nag: "Reminder button", flag: "News flag", since: "Days counter", beat: "Metronome", turns: "Clock for two" }[kind], look);
    const did = DOES[kind]({ loud, phone: tells === "phone", minutes, hour, label: label.toLowerCase() }), prog: Program = program(k.m.name, did.nums, [did.code], did.every), dome = pushButton(45, accent, 4, { name: "45 mm dome arcade button", dome: true }), l: Lights | null = kind === "countdown" || kind === "nag" ? DOTS : kind === "flag" || kind === "beat" ? stick() : null, beeper: Use[] = loud ? [use("beeper", "Beeper")] : [];
    const uses: Record<Kind, Use[]> = { countdown: [use("knob", "Knob"), ...beeper], nag: [{ m: { ...SHELF.arcade, buy: dome.buy, seat: dome.seat }, as: "Button" }, ...beeper], flag: [{ m: SERVO_OUT, as: "Flag" }, use("button", "Lower it"), ...beeper], since: [use("digits", "Display"), use("arcade", "Start again")], beat: [use("pot", "Speed"), use("button", "Start and stop"), ...(loud ? [use("speaker", "Speaker")] : [])], turns: [use("arcade", "Left player"), use("arcade", "Right player"), use("tft28", "Display"), ...beeper] };
    const g = gadget(k, { uses: uses[kind], lights: l ? [l] : [], feed: v.power === "battery" ? "cell" : "usb", can: ["nag", "flag", "since"].includes(kind) ? ["wifi"] : [], prog, most: 0.4, hours: v.power === "battery" ? 12 : undefined, about: { countdown: "The lights that are left are the time that's left", nag: "It asks until you've done it", flag: "A message to its topic puts the flag up", since: "Counts midnights", beat: "Keeps time", turns: "Your press starts the other player's clock" }[kind], pokes: kind === "countdown" ? [skip("wait", "Wait for it", 58)] : kind === "nag" ? [till(hour)] : [], first: { countdown: ["turn", "wait"], nag: ["then", "press"], flag: ["write"], since: ["press"], beat: ["turn"], turns: ["press", "press1"] }[kind], mail: ["There's a new video", "The meeting starts in five minutes"] });
    // ---- the box ----
    const quiet: Fit = { as: "Words", seat: { w: 62, h: 34, deep: 0, proud: 0 }, wires: 0 }, bar: Fit | null = kind === "flag" || kind === "beat" ? { as: "Lights", seat: l!.module.seat!, buy: l!.module.buy, wires: 3, sunk: 5.2 } : null;
    const rows: Record<Kind, CaseAsk["rows"]> = { countdown: [[{ ...quiet, as: "Top", seat: { ...quiet.seat, w: 20, h: 7 } }], [ringed("Knob", { buy: dial(accent), seat: SHELF.knob.seat! })], [{ ...quiet, seat: { ...quiet.seat, h: named ? 20 : 7 } }]], nag: [[ringed("Button", dome)]], flag: [["Flag", quiet], [bar!]], since: [["Display"]], beat: [[bar!], [{ ...quiet, as: "Room", seat: { ...quiet.seat, w: 6, h: 38 } }, "Speed", "Start and stop"], ...(loud ? [["Speaker"]] : [])], turns: [["Left player", "Display", "Right player"]] };
    const text = (w: string, at: V2, h: number, c: string, wide: number, stroke = h * 0.2): Mark[] => (w ? [{ c, s: (t) => put(lettered(w, h, t, { stroke, wide }).solid!, [at[0], at[1], 0]) }] : []);
    const marks = ({ spots, W, H }: { spots: Record<string, V2>; W: number; H: number }): Mark[] => kind === "countdown" ? [...minutesRound(spots.Knob, IVORY), ...text(named, [0, spots.Words[1] - 6], 6, IVORY, W - 30)] : kind === "nag" ? text(label.slice(0, 14), [0, spots.Button[1] - 49], 8, IVORY, W - 18) : kind === "flag" ? text(label.slice(0, 12), [spots.Words[0] + 2, spots.Words[1] + 9], 9, IVORY, 62) : kind === "since" ? [...text("DAYS SINCE", [0, spots.Display[1] + 21], 7, IVORY, W - 20), ...text(label.slice(0, 18), [0, spots.Display[1] - 29], 7, IVORY, W - 16)] : kind === "beat" ? [{ c: IVORY, s: (t) => plate(Array.from({ length: 2 }, (_, i): V2[] => Array.from({ length: 21 }, (_, j): V2 => { const a = (i ? 20 - j : j) / 20, q = (62 + a * 56) * RAD, r = i ? 62.4 : 63.6; return [spots.Lights[0] + r * cos(q), spots.Lights[1] - 54.5 + r * sin(q)]; })).flat(), t) }, ...text("SLOW", [spots.Speed[0] - 14, spots.Speed[1] - 17], 3.4, IVORY, 20), ...text("FAST", [spots.Speed[0] + 14, spots.Speed[1] - 17], 3.4, IVORY, 20)] : [];
    const sides: CaseAsk["sides"] = [...(loud && kind !== "beat" ? [{ as: "Beeper", side: "right" as const }] : []), ...(kind === "flag" ? [{ as: "Lower it", side: "up" as const }] : kind === "since" ? [{ as: "Start again", side: "up" as const }] : [])];
    const c = cased(k, g.p, { hold: "desk", rows: rows[kind], sides, marks, panel: INKY, r: kind === "beat" ? 12 : 10, ...(kind === "beat" ? { gap: 7 } : {}), port: "left", tilt: { countdown: 20, nag: 24, flag: 10, since: 12, beat: 10, turns: 34 }[kind], least: { countdown: [120, 116], nag: [98, 116], flag: [116, 74], since: [104, 84], beat: [86, 126], turns: [196, 74] }[kind] as [number, number] });
    if (l === DOTS) ringIn(k, c, kind === "nag" ? "Button" : "Knob"); if (kind === "flag") flagged(k, c, accent, 76);
    // ---- how well it does it ----
    const finds: Finding[] = []; if (loud) finds.push(kind === "beat" ? heard("speaker", 2, 70, "somebody playing the guitar") : kind === "turns" ? heard("beeper", 0.7, 60, "people talking") : heard("beeper", 4));
    if (kind === "since" || kind === "turns") finds.push(readable(TALL[kind === "since" ? "digits" : "tft28"], kind === "since" ? 2.5 : 1));
    if (["countdown", "beat", "turns"].includes(kind)) { const out = 40e-6 * 3600; finds.push(finding({ id: "true", name: "Error in an hour", value: out, limit: kind === "countdown" ? 5 : 1, unit: "s", better: "less", says: `In an hour it's out by about ${out.toFixed(2)} seconds.`, how: "Its crystal is good to 40 parts in a million, times 3600 seconds", source: "Nominal crystal, XIAO boards" })); }
    if (kind === "flag") { const need = 0.012 * 9.81 * 0.045, has = 0.17; finds.push(finding({ id: "lift", name: "Strength to raise the flag", value: has / need, limit: 3, unit: "times", better: "more", says: `The servo is ${R(has / need)} times as strong as it needs to be to lift the flag.`, how: "Stall torque over the flag's weight times the distance to its middle", sums: [["Servo", "0.17 N·m"], ["Flag", `${(need * 1000).toFixed(1)} mN·m`]], source: "SG90 listing, nominal" })); k.note("ok", "What puts it up", "Anything that can send a message to its topic: the ntfy app on a phone, or services such as IFTTT, Home Assistant and Google Calendar scripts. Choose a long topic name that nobody would guess."); }
    if (kind === "nag") k.note(/pill|medic|tablet/i.test(label) ? "warn" : "ok", "Don't lean on it alone", "It only knows that the button was pressed, not that you did it. For medicine that matters, keep a second way to check.");
    if (kind === "nag" || kind === "since") k.note("ok", "Setting its clock", "It gets the time over Wi-Fi. Put your hours ahead of London in HOURS near the top of the program, and it changes for summer time by itself.");
    return g.done({ boxes: [c], finds, hint: "", ...(kind === "flag" ? { each: (st, s) => { s.drive("flag", (Number(st.on.swing ?? 10) - 10) * RAD); } } : {}), steps: kind === "flag" ? [{ when: "after", title: "Fit the flag", text: "With the program running and the flag down, press the flag onto the servo's shaft lying straight across the front. Send it a message to check that it stands up straight, then drive the little screw.", items: ["flag", "servo-sg90"] }] : [], use: { countdown: "Turn the knob a click for every minute, or press it for the usual time. Press it again to stop.", nag: "Stand it where you'll pass it, and press its button when you've done the job.", flag: "Stand it where you'll see it from your chair. Press the button on top to lower the flag.", since: "Stand it up and press the big button when it happens again.", beat: "Turn the knob to the speed you want. The small button starts and stops it.", turns: "Put it beside the board. When you've moved, press the button on your side. Hold both down for a new game." }[kind], from: [1, -0.55, 0.42], far: 0.92 });
  },
  ready: [{ ask: "A timer with a knob for my desk, so I take a break every 25 minutes", name: "Desk timer", blurb: "Turn it a click for each minute, and watch the ring of light run down.", set: { kind: "countdown", minutes: 25, hour: 8, tells: "both", power: "usb" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "BREAK" } }],
};
