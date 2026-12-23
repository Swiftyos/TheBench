// Electronic games: copy the colours, first to the buzzer, dice, a steady-hand wire, table tennis on a grid of lights, a strength tester, a fortune teller, and a tiny arcade cabinet.
import { finding, type Finding } from "../../lab/finding";
import type { Set } from "../../machine/family";
import { bit, metal, part } from "../../machine/shelf";
import { box, cut, hull, join, plate, put, rod, type Solid, type V2 } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { cased, far, gadget, heard, hold, lead, panel, program, pushButton, readable, ribbon, ring, SHELF, stick, trail, under, use, WALL, type CaseAsk, type Cased, type Do, type Finish, type Fit, type Leds, type Lights, type Mark, type Num, type Pen, type Use } from "../electric";
import { lettered } from "../letters";
import { bent, smooth } from "../parts";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, max, min, sin, cos, tan, PI } = Math, INKY = "#1f2023", IVORY = "#f4f1e6", RAD = PI / 180;
type Kind = "memory" | "buzzers" | "dice" | "wire" | "pong" | "strength" | "fortune" | "snake"; type Level = "easy" | "normal" | "hard";
const HUES = ["#d8301f", "#2fa35a", "#e8b62c", "#2f6fd6"], NAMES = ["Red", "Green", "Yellow", "Blue"], TINT = ["red", "green", "amber", "blue"] as const;
const ZIG: Num = ["ZIGZAG", 1, "1 if every other row of the panel runs backwards, as most do. 0 if odd rows come out the wrong way round"], CELL = (w: number) => `def cell(x, y):  # which light is at that place, from the top left
    return y * ${w} + (${w - 1} - x if ZIGZAG and y % 2 else x)`, INKSET = "INKS = ((255, 0, 0), (0, 255, 0), (255, 150, 0), (0, 60, 255))", PITCHES: Num = ["PITCHES", [330, 262, 392, 523], "each one's note, in Hz"];

// ---- the rules of each game ----
const RULES: Record<Kind, (n: number, l: Level) => { every?: number; nums: Num[]; code: string }> = {
  memory: (_, l) => ({ every: 20, nums: [["PACE", { easy: 900, normal: 650, hard: 420 }[l], "milliseconds for each colour. It gets faster as the row gets longer"], ["PATIENCE", { easy: 8, normal: 5, hard: 3 }[l], "seconds you have for each press"], PITCHES], code: `${INKSET}
row = []
at = mode = went = 0  # mode: 0 waiting for somebody, 1 showing, 2 your turn, 3 well done, 4 wrong
was = [False] * 4
def step(t):
    global row, at, mode, went
    fresh = held_now = lit = -1
    for i in range(4):
        p = pressed(i)
        if p:
            held_now = i
        if p and not was[i]:
            fresh = i
        was[i] = p
    s = t - went
    if mode == 0:  # the lights run round until somebody presses one
        lit = t // 350 % 4
        if fresh >= 0:
            row, mode, went = [random.randrange(4)], 1, t + 800
    elif mode == 1 and s >= 0:
        each = max(220, PACE - 25 * len(row))
        if s // each >= len(row):
            mode, went, at = 2, t, 0
        elif s % each < each * 0.7:
            lit = row[s // each]
    elif mode == 2:
        lit = held_now
        if fresh >= 0 and fresh == row[at]:
            at, went = at + 1, t
            if at == len(row):
                mode = 3
        elif fresh >= 0 or s > PATIENCE * 1000:
            mode, went = 4, t
    elif mode == 3:
        lit = held_now
        if s > 900:
            row, mode, went = row + [random.randrange(4)], 1, t + 300
    elif mode == 4 and s > 1500:
        mode = 0
    for i in range(4):
        dot(i, INKS[i] if i == lit or mode == 4 and s % 300 < 150 else (0, 0, 0))
    show()
    tone(110 if mode == 4 and s < 900 else PITCHES[lit] if lit >= 0 and mode else 0)` }),
  buzzers: (n) => ({ every: 5, nums: [["PLAYERS", n, "how many buttons there are"], PITCHES], code: `${INKSET}
won, went = -1, 0
def step(t):
    global won, went
    if pressed(PLAYERS):  # the quizmaster's own button clears it for the next question
        won = -1
    if won < 0:  # starts looking somewhere else each time, so a dead heat is a fair toss-up
        first = random.randrange(PLAYERS)
        for i in range(PLAYERS):
            n = (first + i) % PLAYERS
            if won < 0 and pressed(n):
                won, went = n, t
    s = t - went
    for i in range(PLAYERS):
        dot(i, dim(INKS[i], 0.12) if won < 0 else INKS[i] if i == won and (s > 1600 or s % 200 < 130) else (0, 0, 0))
    show()
    tone(PITCHES[won] if won >= 0 and s < 600 else 0)` }),
  dice: (n) => ({ every: 40, nums: [["DICE", n, "how many dice"], ["COLOUR", [255, 60, 20], "red, green and blue, 0 to 255"], ["SLEEP", 40, "seconds before it goes dark"]], code: `PIPS = ((3,), (0, 6), (0, 3, 6), (0, 2, 4, 6), (0, 2, 3, 4, 6), (0, 1, 2, 4, 5, 6))  # lights 0 to 2 go down the left side, 3 is the middle, 4 to 6 go down the right
face = [random.randrange(6) for d in range(DICE)]
went, turn_at = 0, 0
def step(t):
    global face, went, turn_at
    if (pressed() or push() > 1.8) and t - went > 1700:
        went = turn_at = t
    s = t - went
    click = s < 1500 and t >= turn_at
    if click:  # they tumble fast, then slower, then lie still
        face = [random.randrange(6) for d in range(DICE)]
        turn_at = t + 50 + s // 6
    for i in range(DICE * 7):
        dot(i, COLOUR if i % 7 in PIPS[face[i // 7]] and s < SLEEP * 1000 else (0, 0, 0))
    show()` }),
  wire: (_, l) => ({ every: 10, nums: [["LIVES", { easy: 5, normal: 3, hard: 1 }[l], "how many touches you're allowed"], ["COUNT", 8, "lights, shared out among the lives"]], code: `left = LIVES
mode = went = 0  # 0 playing, 1 home, 2 out of lives
hurt_at = -9999
def step(t):
    global left, mode, went, hurt_at
    if mode == 0 and pressed(0) and t - hurt_at > 500:  # half a second to get clear again
        hurt_at = t
        left -= 1
        if left <= 0:
            mode, went = 2, t
    if mode == 0 and pressed(1):
        mode, went = 1, t
    s = t - went
    if mode and s > 3000:
        mode, left = 0, LIVES
    for i in range(COUNT):
        good = i * LIVES < left * COUNT
        dot(i, wheel(i / COUNT + t / 900) if mode == 1 else (90, 0, 0) if mode == 2 and s % 400 < 200 else (0, 70, 10) if good and mode == 0 else (0, 0, 0))
    show()
    tone((523, 659, 784, 1047)[min(3, s // 140)] if mode == 1 and s < 700 else 90 if mode == 2 and s < 1200 else 160 if t - hurt_at < 300 else 0)` }),
  pong: (_, l) => ({ every: 40, nums: [["SPEED", { easy: 0.2, normal: 0.28, hard: 0.4 }[l], "how far it flies each time round, in lights. Every hit makes it a little faster"], ["BAT", { easy: 4, normal: 3, hard: 2 }[l], "how wide a bat is, in lights"], ["GOAL", 5, "points to win"], ZIG], code: `${CELL(8)}
bats = [2.5, 2.5]
score = [0, 0]
bx, by, vx, vy = 3.5, 7.5, 0.1, 0.28
went = 0
def serve(way, t):
    global bx, by, vx, vy, went
    bx, by, vx, vy, went = 3.5, 7.5, random.uniform(-0.5, 0.5) * SPEED, way * SPEED, t
def step(t):
    global bx, by, vx, vy
    for n in range(2):
        bats[n] = min(8 - BAT, max(0, bats[n] + (0.3 if pressed(n * 2 + 1) else 0) - (0.3 if pressed(n * 2) else 0)))
    ping = 0
    if t - went > 1500:
        bx, by = bx + vx, by + vy
        if bx < 0 or bx > 7:
            bx, vx = min(7, max(0, bx)), -vx
        n = 0 if vy < 0 else 1
        if by < 1 and n == 0 or by > 14 and n == 1:
            if bats[n] - 0.6 <= bx <= bats[n] + BAT - 0.4:  # off the bat, and the edge of the bat bends it
                vy = -vy * 1.04
                vx += (bx - bats[n] - BAT / 2 + 0.5) * 0.06
                by = min(14, max(1, by))
                ping = 660
            else:
                score[1 - n] += 1
                ping = 140
                if score[1 - n] >= GOAL:
                    score[0] = score[1] = 0
                serve(1 if n == 0 else -1, t)
    ball_x, ball_y = int(bx + 0.5), int(by + 0.5)
    points = t - went < 1500
    for i in range(128):
        dot(i, (0, 0, 0))
    for n in range(2):  # a bat at each end, and between rallies a dot for each point
        c = ((0, 90, 255), (255, 60, 0))[n]
        for i in range(BAT):
            dot(cell(int(bats[n]) + i, n * 15), c)
        for i in range(score[n] if points else 0):
            dot(cell(2 + i, 4 + n * 7), c)
    dot(cell(ball_x, ball_y), (255, 255, 255))
    show()
    tone(ping)` }),
  strength: (_, l) => ({ every: 20, nums: [["COUNT", 60, "lights up the tower"], ["SOFT", 0.12, "the lightest blow that counts, 0 to 1"], ["FULL", { easy: 0.6, normal: 0.8, hard: 0.97 }[l], "a blow that rings the bell"]], code: `power_of, went = 0.0, -9999
def step(t):
    global power_of, went
    blow = knock()
    if blow > SOFT and t - went > 4000:
        power_of, went = min(1, blow / FULL), t
    s = (t - went) / 1000
    if s < 4:  # up it goes, slower and slower, and it hangs there before it drops
        k = min(1, s / 0.9)
        high = power_of * (1 - (1 - k) ** 2) * (1 if s < 3 else 4 - s)
    else:
        high = 0.0
    top = power_of >= 1 and 0.9 < s < 3
    for i in range(COUNT):
        lit = i < high * COUNT
        dot(i, wheel(i / COUNT + t / 700) if top else wheel(0.33 - 0.33 * i / COUNT) if lit else wheel(0.6) if s >= 4 and i == t // 40 % COUNT else (0, 0, 0))
    show()
    tone(300 + 900 * high if 0 < s < 0.9 else (1568 if s % 0.25 < 0.12 else 2093) if top and s < 2.2 else 0)` }),
  fortune: () => ({ every: 50, nums: [["HARD", 1.6, "how hard a shake counts. Lying still is 1"]], code: `ANSWERS = ("Yes", "No", "Maybe", "Ask again", "For sure", "No chance", "Not today", "Go for it", "Sleep on it", "Ask mum", "Why not", "In a year", "Dream on", "Of course")  # put your own here
went, answer = -99999, ""
def step(t):
    global went, answer
    if push() > HARD and t - went > 2500:
        went, answer = t, random.choice(ANSWERS)
    s = t - went
    wipe()
    if answer == "":
        say(1, "Ask it out loud,")
        say(3, "then shake it")
    elif s < 1800:
        big("." * (1 + s // 250 % 4))
    elif s < 20000:
        big(answer)
    else:
        answer = ""
    done()` }),
  snake: (_, l) => ({ every: 40, nums: [["PACE", { easy: 480, normal: 330, hard: 210 }[l], "milliseconds for each move. Every apple makes it a little quicker"], ZIG], code: `${CELL(8)}
body = [(2, 4), (1, 4)]  # head first. Across from the left, down from the top
way = turn_to = (1, 0)
apple = (6, 4)
went = over = 0
def step(t):
    global body, way, turn_to, apple, went, over
    x, y = stick()
    if abs(x) > 0.5 and way[0] == 0:
        turn_to = (1 if x > 0 else -1, 0)
    elif abs(y) > 0.5 and way[1] == 0:
        turn_to = (0, -1 if y > 0 else 1)
    munch = False
    if over:  # its length stays lit for a moment, then a new game
        if t - over > 2500:
            body, way, turn_to, over = [(2, 4), (1, 4)], (1, 0), (1, 0), 0
    elif t - went > max(120, PACE - 12 * len(body)):
        went, way = t, turn_to
        head = ((body[0][0] + way[0]) % 8, (body[0][1] + way[1]) % 8)
        if head in body:
            over = t
        else:
            munch = head == apple
            body = [head] + (body if munch else body[:-1])
            while munch and apple in body:
                apple = (random.randrange(8), random.randrange(8))
    for i in range(64):
        dot(i, (255, 0, 0) if over and i < len(body) else (0, 0, 0))
    if not over:
        if t % 500 < 350:
            dot(cell(apple[0], apple[1]), (255, 30, 0))
        for i in range(len(body)):
            dot(cell(body[i][0], body[i][1]), (0, 130, 20) if i else (200, 255, 60))
    show()
    tone(90 if over and t - over < 700 else 880 if munch else 0)` }),
};

/** A panel's lights from left to right in every row, whichever way they're wired. */
const rows = (on: number[][], wide: number) => on.map((_, i) => { const y = Math.floor(i / wide); return on[y * wide + (y % 2 ? wide - 1 - (i % wide) : i % wide)]; });
// ---- somebody playing it, for the simulator ----
const down = function* (w: Parameters<Do["go"]>[0], s: Parameters<Do["go"]>[1], i: number, secs = 0.2, says = "Pressing"): ReturnType<Do["go"]> { w.press[i] = true; yield* hold(s, secs, says); w.press[i] = false; yield* hold(s, 0.14, says); };
const PLAY: Partial<Record<Kind, Do>> = {
  memory: { id: "round", name: "Play a few rounds", says: "play a few rounds", *go(w, s, st) { const lit = () => st.shown.findIndex((c) => max(...c) > 120); yield* down(w, s, 0, 0.2, "Starting a game"); yield* hold(s, 0.3, "Watching"); for (let n = 1; n <= 3; n++) { const seen: number[] = [], from = s.w.t; let was = -1; while (seen.length < n && s.w.t - from < 9) { const q = lit(); if (q >= 0 && q !== was) seen.push(q); was = q; yield "Watching"; } yield* hold(s, 1, "Watching"); for (const q of seen) yield* down(w, s, q, 0.25, "Copying it"); yield* hold(s, 0.6, "Right so far"); } } },
  buzzers: { id: "race", name: "Race for the buzzer", says: "two people go for the buzzer", *go(w, s) { yield* hold(s, 0.5, "The question's asked"); w.press[1] = true; yield* hold(s, 0.03, "Both go for it"); w.press[0] = true; yield* hold(s, 0.4, "Both go for it"); w.press = []; yield* hold(s, 2.6, "Green was first"); } },
  wire: { id: "wobble", name: "Have a go", says: "take the loop along the wire", *go(w, s) { yield* hold(s, 1.5, "Along the first bend"); yield* down(w, s, 0, 0.12, "Touched it"); yield* hold(s, 2, "Steady now"); yield* down(w, s, 1, 0.2, "Home"); yield* hold(s, 2.5, "Home"); } },
  pong: { id: "rally", name: "Play a rally", says: "play a rally", *go(w, s, st) { const from = s.w.t; while (s.w.t - from < 14) { const on = rows(st.shown, 8), hit = on.findIndex((c, i) => i > 7 && i < 120 && c[0] > 200 && c[1] > 200 && c[2] > 200), at = hit < 0 ? -1 : hit % 8, bat = (y: number) => { const l = on.slice(y * 8, y * 8 + 8).map((c, i) => (max(...c) > 40 ? i : -1)).filter((i) => i >= 0); return l.length ? (l[0] + l.at(-1)!) / 2 : 4; }; [0, 1].forEach((n) => { const d = at < 0 ? 0 : at - bat(n * 15); w.press[n * 2] = d < -1; w.press[n * 2 + 1] = d > 1; }); yield "A rally"; } w.press = []; } },
  strength: { id: "hit", name: "Hit it", says: "hit it as hard as you can", *go(w, s) { w.knock = 0.95; yield* hold(s, 0.06, "Whack"); w.knock = 0; yield* hold(s, 4.5, "Up it goes"); } },
  snake: { id: "play", name: "Play it", says: "play it for a bit", *go(w, s) { for (const [x, y] of [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [1, 0]] as V2[]) { w.across = x; w.up = y; yield* hold(s, 0.25, "Steering"); w.across = w.up = 0; yield* hold(s, 1.1, "Steering"); } } },
};

// ---- parts of their own ----
/** The face of a die: seven little round boards with a light on each, one after the other on a chain. */
const pips = (from: number): Lights => { const r = ring(7), spots = ([[-1, 1], [-1, 0], [-1, -1], [0, 0], [1, 1], [1, 0], [1, -1]] as V2[]).map(([x, y]): Vec => [x * 19, y * 19, 1.2]), b = part("ledstrip-pips7", "WS2812 round boards, 7 × RGB LED", 0.004, 2.5, [bit(join(...spots.map(([x, y]) => rod(5, 1.2, "z", [x, y, 0.6], 24))), "#e9e9e4"), ...spots.map((p, i) => ({ s: box(5, 5, 1.6, [p[0], p[1], 2], 0.3), c: "#f3efe0", shine: "glow" as const, lamp: `dot${from + i}` })), bit(join(...spots.slice(1).map((p, i) => { const q = spots[i], a = Math.atan2(p[1] - q[1], p[0] - q[0]); return hull(rod(0.9, 0.8, "z", [q[0] + 5.6 * cos(a), q[1] + 5.6 * sin(a), 0.6], 8), rod(0.9, 0.8, "z", [p[0] - 5.6 * cos(a), p[1] - 5.6 * sin(a), 0.6], 8)); })), "#c23a2b", "rubber")], { size: "⌀10 mm each", search: "WS2812B single LED round board 10 mm" }); return { kind: "leds", n: 7, spots, module: { ...r.module, id: "pips7", name: b.name, price: 2.5, buy: b } }; };
/** A round box with a big button on top, one for each player. */
function puck(k: Thing, at: Vec, i: number) {
  const b = pushButton(60, HUES[i], 7, { name: "60 mm dome button with a light in it", dome: true, lamp: `dot${i}` }).buy, H = 32, shell = (g: number, low: number): Solid => hull(rod(46 - g, 0.02, "z", [0, 0, low], 64), rod(46 - g, 0.02, "z", [0, 0, 8], 64), rod(42 - g, 0.02, "z", [0, 0, H - g], 64)), studs = [0, 120, 240].map((a): V2 => [40.4 * cos((a + 30) * RAD), 40.4 * sin((a + 30) * RAD)]);
  k.made(k.root, "puck", "Player's button box", cut(join(cut(shell(0, 3.2), shell(2.4, 3)), ...studs.map(([x, y]) => rod(3.6, 10, "z", [x, y, 8.2]))), rod(30.3, 200), ...studs.map(([x, y]) => rod(0.95, 14, "z", [x, y, 6])), rod(2.4, 30, "x", [-46, 0, 9], 20)), "pla", { at, size: `⌀92 × ${H} mm`, note: "Print it upside down", fix: "three M2 × 8 screws through its base" });
  k.made(k.root, "puck-base", "Its base", cut(rod(46, 3, "z", [0, 0, 1.5], 64), ...studs.map(([x, y]) => rod(1.3, 9, "z", [x, y, 0]))), "pla", { at, color: INKY, size: "⌀92 × 3 mm" }); k.buy(k.root, { ...b, fix: "its own nut" }, [at[0], at[1], at[2] + H]); for (const [x, y] of studs) k.buy(k.root, part("screw-m2x8", "M2 × 8 mm self-tapping screw", 0.0002, 0.03, [metal(join(rod(1.9, 1.2, "z", [0, 0, -0.6]), rod(0.9, 8, "z", [0, 0, 4])))], { size: "M2 × 8 mm", search: "M2 x 8 mm self tapping screw" }), [at[0] + x, at[1] + y, at[2]]);
}
/** The two sides and the name board that make a small case look like an arcade cabinet. */
function cabinet(k: Thing, c: Cased, name: string, tint: string) {
  const { W, H, D, tilt } = c, T = tan(tilt * RAD), side: V2[] = [[15, -H / 2 - 15 * T], [15, -H / 2 + 30], [3, -H / 2 + 46], [3, H / 2 - 28], [21, H / 2 - 17], [21, H / 2 + 5], [16, H / 2 + 9], [-D + 4, H / 2 + 9], [-D, H / 2 + 5], [-D, -H / 2 + D * T]];
  for (const s of [-1, 1]) k.made(c.link, `cheek-${s < 0 ? "left" : "right"}`, s < 0 ? "Left side" : "Right side", cut(plate(side.map(([z, y]): V2 => [-z, y]), 4, [], [s > 0 ? W / 2 + 0.1 : -W / 2 - 4.1, 0, 0], [0, 90, 0]), ...(c.plug && Math.sign(c.plug.own[0]) === s ? [rod(10, 40, "x", c.plug.own, 32)] : [])), "pla", { color: tint, size: `${R(D + 21)} × ${R(H + 14)} × 4 mm`, note: c.plug && Math.sign(c.plug.own[0]) === s ? "Print it flat. The hole is for the power plug" : "Print it flat", fix: "superglue and two M3 screws from inside" });
  const word = lettered(name.slice(0, 9), 9, 0.6, { stroke: 1.7, wide: W - 14 }); k.made(c.link, "marquee", "Name board", join(put(box(W, 25, 3, [0, 0, 0]), [0, H / 2 - 6, 18.5]), box(W, 3, 20, [0, H / 2 + 5, 9.8])), "pla", { color: IVORY, size: `${R(W)} × 25 × 21 mm`, note: "Print it face down. Paint the letters, or print them in another colour", fix: "superglue between the two sides", more: word.solid ? [bit(put(word.solid, [0, H / 2 - 6, 19.9]), tint)] : [] });
}

export const arcade: Recipe = {
  id: "arcade", name: "Electronic game", how: ["gadget"], what: "a home-made electronic game: memory game with four colours, quiz buzzers, electronic dice, steady-hand buzz wire, light-up table tennis, carnival strength tester, fortune teller or magic 8-ball, tiny arcade cabinet with a joystick",
  like: "game electronic game memory game simon repeat after me quiz buzzer buzzers game show first to press reaction game dice die roller buzz wire steady hand operation game pong table tennis video game strength tester high striker carnival game arcade game arcade shooting gallery fortune teller magic ball 8 ball decision maker labyrinth maze snake two player party game puzzle", not: /board game|card game|chess|emulat|retro ?pie|raspberry|console|cabinet for|controller|joystick for/,
  hears: [[/simon|memory|repeat after|copy the/, { kind: "memory" }], [/quiz|buzzers?\b|trivia|who.*(first|fastest)|first to (press|hit)|reaction/, { kind: "buzzers" }], [/\bdice\b|\bdie\b/, { kind: "dice" }], [/steady|buzz ?wire|operation|wire loop|don'?t touch/, { kind: "wire" }], [/pong|tennis/, { kind: "pong" }], [/strength|strong|high striker|hammer|grip|carnival/, { kind: "strength" }], [/fortune|8.?ball|eight ball|answers?\b|decid|decision|predict|psychic|\besp\b/, { kind: "fortune" }], [/snake|arcade|maze|labyrinth|joystick|video game/, { kind: "snake" }], [/for (my )?(little|small)|easy|toddler|\b[3-6].year/, { level: "easy" }], [/hard|tricky|difficult/, { level: "hard" }], [/battery|portable|pocket|travel|car journey/, { power: "battery" }], [/plug(ged)? in|mains|\busb\b/, { power: "usb" }]],
  slots: [
    { id: "kind", name: "Game", says: "which game it is", pick: { memory: "copy the colours: four big lit buttons play a longer row each time", buzzers: "quiz buzzers: a button box for each player, and the first to press lights up", dice: "one or two dice that tumble in lights when you press or shake", wire: "a steady-hand game: take a loop along a bent wire without touching it", pong: "table tennis for two on a court of 128 lights", strength: "a fairground strength tester: hit the pad and the light climbs a tower", fortune: "a fortune teller: ask it something, shake it, and it answers", snake: "a tiny arcade cabinet with a joystick and a snake game" }, usual: "memory" },
    { id: "players", name: "Players or dice", says: "how many players, or how many dice", min: 1, max: 4, step: 1, usual: 2, usually: (v) => ({ memory: 1, buzzers: 4, dice: 2, wire: 1, pong: 2, strength: 1, fortune: 1, snake: 1 })[v.kind as Kind] ?? 2 },
    { id: "level", name: "How hard", says: "how hard it is", pick: { easy: "easy, for small children", normal: "about right for most people", hard: "hard" }, usual: "normal", can: (v) => (["memory", "wire", "pong", "strength", "snake"].includes(String(v.kind)) ? ["easy", "normal", "hard"] : ["normal"]) },
    { id: "power", name: "Power", says: "what it runs on", pick: { battery: "a battery it charges by USB, to play it anywhere", usb: "a plug-in 5 V supply" }, usual: "battery", can: (v) => (["pong", "strength", "snake"].includes(String(v.kind)) ? ["usb"] : ["battery", "usb"]) },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, level = v.level as Level, asked = Number(v.players), n = kind === "buzzers" ? max(2, min(4, asked)) : kind === "dice" ? asked : 1, k = make("arcade", { memory: "Copy the colours", buzzers: "Quiz buzzers", dice: n > 1 ? "Electronic dice" : "Electronic die", wire: "Steady hand", pong: "Table tennis", strength: "Strength tester", fortune: "Fortune teller", snake: "Tiny arcade" }[kind], look);
    const loud = !["dice", "fortune"].includes(kind), dome = (i: number, lamp = true): Use["m"] => ({ ...SHELF.dome, buy: pushButton(60, HUES[i], 7, { name: `60 mm dome button${lamp ? " with a light in it" : ""}`, dome: true, ...(lamp ? { lamp: `dot${i}` } : {}) }).buy }), tower = 1000;
    const l: Lights[] = kind === "dice" ? Array.from({ length: n }, (_, i) => pips(i * 7)) : kind === "wire" ? [stick()] : kind === "pong" ? [panel(8, 8, 8.1, 9), panel(8, 8, 8.1, 9, "two")] : kind === "strength" ? [ribbon([[0, 0, 0], [0, 0, tower]], 60, () => [1, 0, 0])] : kind === "snake" ? [panel(8, 8, 8.1, 9)] : [], leds: Leds[] = kind === "memory" ? NAMES.map((as, i) => ({ tint: TINT[i], n: 1, lamp: `dot${i}`, as: `${as} light` })) : kind === "buzzers" ? Array.from({ length: n }, (_, i) => ({ tint: TINT[i], n: 1, lamp: `dot${i}`, as: `Light ${i + 1}` })) : [];
    const bare = (name: string, type: string, price: number): Use["m"] => ({ ...SHELF.button, id: type, name, seat: undefined, out: true, buy: part(type, name, 0.03, price, [bit(box(1, 1, 1), INKY)]) }), sound = loud ? [use("speaker", "Speaker")] : [], small = pushButton(30, look.accent, 3, { name: "30 mm arcade button" }), arrow = (i: number): Use["m"] => { const b = pushButton(24, i < 2 ? "#2f6fd6" : "#e8702a", 2, { name: "24 mm arcade button" }); return { ...SHELF.arcade, id: "arcade24", buy: b.buy, seat: b.seat, price: 2 }; };
    const uses: Record<Kind, () => Use[]> = { memory: () => [...NAMES.map((as, i): Use => ({ m: dome(i), as })), ...sound], buzzers: () => [...Array.from({ length: n }, (_, i): Use => ({ m: { ...dome(i), seat: undefined, out: true }, as: `Player ${i + 1}` })), { m: { ...SHELF.arcade, buy: small.buy }, as: "Next question" }, ...sound], dice: () => [{ m: { ...SHELF.arcade, buy: small.buy }, as: "Roll" }, use("ballswitch", "Shake switch")], wire: () => [{ m: bare("Loop on a handle, on its lead", "handle", 0), as: "Loop" }, { m: bare("Brass ring at the finish", "ring", 0), as: "Finish" }, ...sound], pong: () => [...["Left 1", "Right 1", "Left 2", "Right 2"].map((as, i): Use => ({ m: arrow(i), as })), ...sound], strength: () => [{ m: { ...SHELF.piezo, seat: undefined, out: true }, as: "Pad" }, ...sound], fortune: () => [use("ballswitch", "Shake switch"), use("oled13", "Screen")], snake: () => [use("stick", "Joystick"), ...sound] };
    const rule = RULES[kind](n, level), prog = program(k.m.name, rule.nums, [rule.code], rule.every ?? 40), cell = v.power === "battery", most = { memory: 1, buzzers: 1, dice: 0.25, wire: 0.5, pong: 0.12, strength: 0.4, fortune: 1, snake: 0.25 }[kind], play = PLAY[kind];
    const g = gadget(k, { uses: uses[kind](), lights: l, leds, feed: cell ? "cell" : "usb", prog, most, hours: cell ? (kind === "fortune" || kind === "dice" ? 12 : 8) : undefined, about: { memory: "Copy the row of colours, one longer each time", buzzers: "The first button pressed lights up and locks the others out", dice: "Press it or shake it", wire: "Take the loop to the far end without touching the wire", pong: "First to five", strength: "Hit the pad", fortune: "Ask, then shake", snake: "Eat the red dots and don't bite yourself" }[kind], first: play ? [play.id] : kind === "dice" ? ["press"] : ["shake"], pokes: play ? [play] : [] });
    if (kind === "pong") l[1].module.buy.bits.forEach((b) => { if (b.lamp) b.lamp = `dot${Number(b.lamp.slice(3)) + 64}`; });
    // ---- the box ----
    const spk = "Speaker", mid: Fit = { as: "Speaker", seat: { ...SHELF.speaker.seat!, h: 2 }, buy: SHELF.speaker.buy, wires: 2 }, finds: Finding[] = []; let c: Cased, o: Partial<Finish> = {}, use_ = ""; const box_ = (ask: Partial<CaseAsk>) => cased(k, g.p, { hold: "flat", mat: "pla", r: 12, ...ask });
    if (kind === "memory") { c = box_({ rows: [["Red", "Green"], [mid], ["Yellow", "Blue"]], gap: 8, r: 30, port: "up", panel: INKY }); finds.push(heard("speaker", 2, 60, "people talking")); use_ = "Press any colour to start. Watch, then copy. It adds one more each time you get it right."; }
    else if (kind === "buzzers") {
      const exits = Object.fromEntries(Array.from({ length: n }, (_, i) => [`Player ${i + 1}`, "down" as const])); c = box_({ rows: [[spk, "Next question"]], exits, port: "up", least: [max(96, n * 26), 70], gap: 8, marks: under({ "Next question": ["NEXT", 22] }, INKY, 5) });
      for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * 112, x = c.H / 2 + 116 - Math.abs(i - (n - 1) / 2) * 10; puck(k, [x, y, 0], i); trail(k, c, `Player ${i + 1}`, [x - 45, y, 9], { r: 2, color: INKY, name: "Four-core lead, 3 m", into: [1, 0, 0], bow: 4 }); }
      finds.push(finding({ id: "fair", name: "Tells them apart by", value: 5, limit: 20, unit: "ms", better: "less", says: "It looks at every button 200 times a second, so it can tell who was first when they're 5 thousandths of a second apart.", how: "The time between one look and the next", source: "Quick people differ by about 20 ms from one try to the next, nominal" }), heard("speaker", 4, 60, "people talking")); use_ = "Give everybody a button box. When one lights up and sings out, that player answers. Press the middle button for the next question.";
    } else if (kind === "dice") {
      const die = (as: string, i: number): Fit => ({ as, seat: { w: 62, h: 62, deep: 7, proud: 0, hole: join(...l[i].spots.map(([x, y]) => rod(6.6, 14, "z", [x, y, 0], 40))), fix: "a dab of hot glue on each" }, buy: l[i].module.buy, wires: i ? 0 : 3, sunk: WALL + 4.6 }), all = Array.from({ length: n }, (_, i) => die(`Die ${i + 1}`, i)); c = box_({ hold: "hand", rows: [...(n > 2 ? [all.slice(0, 2), all.slice(2)] : [all]), ["Roll"]], r: 16, gap: 8 });
      for (const [i, { as }] of all.entries()) { const [x, y] = c.spots[as]; k.made(c.link, "diffuser", "White sheet behind the holes", box(56, 56, 0.8, [x, y, -WALL - 0.45]), "petg", { color: "#f3f2ec", size: "56 × 56 × 0.8 mm", note: "White PETG, or drafting film", fix: "glue round its edge", more: l[i].spots.map(([a, b], j) => ({ s: rod(6.4, 0.3, "z", [x + a, y + b, -WALL + 0.1], 32), c: "#c4beac", shine: "glow", lamp: `dot${i * 7 + j}` })) }).bits[0].shine = "plain"; }
      finds.push(finding({ id: "even", name: "Every number as likely", value: 1 / 6, limit: 0.16, unit: "chance", better: "more", says: "Each face comes up once in six, and the last roll makes no difference to the next.", how: "The chip draws one of six equal numbers from its own noise source", limits: "Good enough for a game, not for a casino" })); use_ = "Press the button or give it a shake. It goes dark by itself after a while.";
    } else if (kind === "wire") {
      const bar: Fit = { as: "Lights", seat: l[0].module.seat!, buy: l[0].module.buy, wires: 3, sunk: 5.2 }; c = box_({ rows: [[bar, spk]], least: [236, 76], deep: 40, port: "up", gap: 40, exits: { Loop: "left" }, name: "Base", away: ({ W, H }) => [-1, 1].map((s) => rod(1.65, 40, "z", [s * (W / 2 - 20), -H / 2 + 14, 0], 20)) }); const a = -c.W / 2 + 20, b = c.W / 2 - 20, y0 = -c.H / 2 + 14, path = smooth([[a, y0, -20], [a, y0, 30], [a, y0, 62], [a + 8, y0 + 4, 112], [a + 44, y0 + 12, 168], [a + 74, y0 + 2, 118], [a + 96, y0 - 4, 84], [a + 122, y0 + 8, 138], [a + 150, y0 + 16, 206], [a + 182, y0 + 4, 168], [b - 2, y0, 104], [b, y0, 62], [b, y0, 30], [b, y0, -20]], 8);
      k.buy(c.link, { ...part("rod-brass-3", "Brass rod, 3 mm, 1 m", 0.06, 4, [metal(bent(path, 1.5, { round: false, n: 10 }), "#d8b25a")], { size: "⌀3 × about 700 mm", search: "3 mm brass rod" }), fix: "each end through a hole in the top, bent over inside and soldered to its wire" }, [0, 0, 0]);
      for (const x of [a, b]) k.made(c.link, x < 0 ? "post" : "post-far", x < 0 ? "Start post" : "Finish post", cut(join(rod(8, 34, "z", [0, 0, 17], 32), rod(12, 3, "z", [0, 0, 1.5], 40)), rod(1.65, 90, "z", [0, 0, 0], 20)), "pla", { at: [x, y0, 0.02], color: x < 0 ? "#2fa35a" : "#d8301f", size: "⌀24 × 34 mm", note: "Print it standing up", fix: "superglue. It keeps the loop off the wire at each end" });
      k.buy(c.link, part("ring-brass", "Brass washer for the finish", 0.002, 0.3, [metal(cut(rod(7, 1.2, "z", [0, 0, 0.6], 32), rod(1.9, 9)), "#d8b25a")], { size: "M4 × 14 mm", search: "M4 brass washer 14 mm", fix: "glued on the finish post, clear of the wire, with its own wire down inside the post" }), [b, y0, 34]);
      const LAY = 10.15, hx = a + 26; k.made(c.link, "handle", "Loop and handle", join(cut(rod(9, 104, "x", [hx + 58, y0, LAY], 32), rod(1.6, 300, "x", [hx, y0, LAY], 16)), ...[0, 1, 2, 3].map((i) => cut(rod(10, 4, "x", [hx + 26 + i * 14, y0, LAY], 32), rod(8.8, 9, "x", [hx + 26 + i * 14, y0, LAY], 32)))), "pla", { color: look.accent, size: "⌀20 × 104 mm", note: "Print it standing on end", fix: "the loop's tail is glued into it" });
      const ringPts = Array.from({ length: 27 }, (_, i): Vec => { const q = (i / 26) * 2 * PI * 0.985; return [a - 19 * cos(PI + q), y0 - 19 * sin(PI + q) * 0.99, LAY]; }); k.buy(c.link, part("wire-loop", "Brass wire for the loop, 2 mm, 300 mm", 0.008, 1, [metal(join(bent(ringPts, 1.1, { round: false, n: 8 }), rod(1.1, 30, "x", [a + 19 + 15, y0, LAY], 12)), "#d8b25a")], { size: "⌀2 mm", search: "2 mm brass wire", fix: "bent round a jar, its tail glued into the handle" }), [0, 0, 0]);
      const e = c.exits.Loop, he = c.world([hx + 110, y0, LAY]); lead(k, "Soft lead, 600 mm", [[e.at[0] - e.d[0] * 8, e.at[1] - e.d[1] * 8, e.at[2]], [e.at[0] + e.d[0] * 12, e.at[1] + e.d[1] * 12, e.at[2]], [e.at[0] + 40, e.at[1] - 22, 2.4], [c.H / 2 + 46, -20, 2], [c.H / 2 + 34, he[1] + 60, 2.2], [he[0] + 30, he[1] + 44, c.D + 10], [he[0], he[1] + 10, he[2]], [he[0], he[1] - 8, he[2]]], 1.6, INKY, { price: 1, search: "22 AWG silicone wire" });
      finds.push(finding({ id: "touch", name: "Volts on the wire", value: 3.3, limit: 25, unit: "V", better: "less", says: "The bare wire carries 3.3 V behind a big resistor, far too little for anybody to feel.", how: "The pin's own voltage, through a pull-up of tens of thousands of ohms", source: "IEC 61201: 25 V touches nobody, even in the wet" }), heard("speaker", 2, 60, "people talking")); use_ = "Pick up the handle and take the loop from the green post to the red one. Touch the wire and you lose a life. Touch the brass washer at the end and you've won.";
    } else if (kind === "pong") {
      const wide = 65, tall = 130, half = (q: Lights, y: number) => q.module.buy.bits.map((b) => ({ ...b, s: put(b.s, [0, y, 0]) })), face: Fit = { as: "Court", seat: { w: wide + 6, h: tall + 6, deep: 6, proud: 0, hole: box(wide - 1, tall - 1, 14), fix: "hot glue round its edge" }, buy: { ...l[0].module.buy, type: "ledstrip-court", name: "Two WS2812 panels, 8 × 8", kg: l[0].module.buy.kg * 2, price: 18, size: "65 × 65 mm each", bits: [...half(l[0], 32.45), ...half(l[1], -32.45)] }, wires: 3, sunk: WALL + 2.7 }; c = box_({ rows: [["Left 1", "Right 1"], [face], ["Left 2", "Right 2"]], gap: 6, r: 14, sides: [{ as: "Speaker", side: "right" }], port: "left" }); const [x, y] = c.spots.Court;
      k.made(c.link, "window", "Smoked window", box(wide - 1.6, tall - 1.6, 2, [x, y, -1.2]), "acrylic", { color: "#22262a", size: `${wide - 2} × ${tall - 2} × 2 mm`, note: "Smoked acrylic, or clear with dark film", fix: "sits on the lights, with a thin line of clear glue" }).bits[0].shine = "clear"; finds.push(heard("speaker", 1, 60, "people talking")); use_ = "Lay it on a table between you, one at each end. Two buttons move your bat. First to five.";
    } else if (kind === "strength") {
      const bw = 95, bt = 18, zb = 18, zs = zb + 150, side = -30; k.made(k.root, "tower", "Tower", box(bt, bw, tower + 190, [0, 0, zb + (tower + 190) / 2], 1), "pine", { size: `${tower + 190} × ${bw} × ${bt} mm`, color: look.color, note: "Paint it before the lights go on", fix: "three screws up through the base and two steel brackets", more: [["CHAMPION", 0.88], ["STRONG", 0.64], ["NOT BAD", 0.4], ["FEATHER", 0.16]].map(([w, f]) => bit(put(lettered(String(w), 11, 0.5, { stroke: 1.9, wide: 56 }).solid!, [bt / 2 + 0.2, 14, zs + tower * Number(f)], [90, 0, 90]), look.accent)).concat([bit(join(...Array.from({ length: 11 }, (_, i) => box(0.5, i % 5 ? 7 : 11, 2.4, [bt / 2 + 0.2, side + 7 + (i % 5 ? 3.5 : 5.5), zs + (tower * i) / 10]))), INKY)]) });
      k.made(k.root, "base", "Base", box(420, 300, zb, [40, 0, zb / 2], 6), "ply", { size: `420 × 300 × ${zb} mm`, color: "#d9b88a", note: "Birch ply" }); for (const s of [-1, 1]) k.buy(k.root, part("bracket-50", "Steel corner bracket, 50 × 50 mm", 0.04, 1, [metal(join(box(2, 18, 50, [-1, 0, 25]), box(50, 18, 2, [-25, 0, 1])))], { size: "50 × 50 × 18 mm", search: "50 mm steel corner bracket", fix: "four 4 × 16 mm wood screws" }), [-bt / 2, s * 28, zb]); k.extra("4 × 16 mm and 4 × 45 mm wood screws", 11, 0.06, "Hold the tower to its base");
      k.buy(k.root, { ...l[0].module.buy, fix: "its own sticky back, down one side" }, [bt / 2, side, zs]); const star = Array.from({ length: 10 }, (_, i): V2 => [(i % 2 ? 22 : 52) * sin((i * PI) / 5), (i % 2 ? 22 : 52) * cos((i * PI) / 5)]); k.made(k.root, "star", "Star", join(plate(star, 8, [], [0, 0, 0], [90, 0, 90]), box(8, 26, 40, [4, 0, -44])), "pla", { at: [bt / 2, 0, zb + tower + 190 + 24], color: "#e8b62c", size: "104 × 104 × 8 mm", note: "Print it flat", fix: "two 3 × 16 mm screws into the top of the tower" });
      c = box_({ hold: "wall", rows: [[spk]], r: 8, least: [80, 84], port: "left", exits: { Pad: "down" }, leads: ["Lights"], at: ({ D, H }) => [bt / 2 + D, 0, zb + 14 + H / 2] }); const px = 170; k.made(k.root, "pad", "Pad", join(rod(62, 12, "z", [0, 0, 16], 64)), "ply", { at: [px, 0, zb], color: "#d8301f", size: "⌀124 × 12 mm", note: "Round the edge over and paint it", fix: "contact glue to the rubber under it" }); k.made(k.root, "pad-foam", "Rubber under the pad", cut(rod(58, 10, "z", [0, 0, 5], 64), rod(16, 30)), "rubber", { at: [px, 0, zb], color: INKY, size: "⌀116 × 10 mm, with a 32 mm hole", note: "Cut it from a gym mat", fix: "contact glue to the base" }); k.buy(k.root, { ...SHELF.piezo.buy, fix: "superglue, flat against the underside of the pad" }, [px, 0, zb + 9.6], [180, 0, 0]);
      const e = c.exits.Pad; lead(k, "Lead (comes with the pad's sensor)", [[e.at[0], e.at[1], e.at[2] + 9], [e.at[0], e.at[1], e.at[2] - 6], [e.at[0] + 16, e.at[1], zb + 2], [px - 80, 6, zb + 1.6], [px - 58, 0, zb + 2]], 1.4, INKY); const f = c.exits.Lights; lead(k, "Three-core lead, 200 mm", [[f.at[0], f.at[1] - f.d[1] * 8, f.at[2]], [f.at[0], f.at[1] + f.d[1] * 10, f.at[2]], [bt / 2 + 6, f.at[1] + f.d[1] * 13, f.at[2] + 40], [bt / 2 + 4, side - 6, zs - 8], [bt / 2 + 2, side, zs + 2]], 1.6, INKY, { price: 0.3, search: "3 core JST SM lead 22 AWG" });
      finds.push(far(1, 60, most, 5, 1), heard("speaker", 6, 60, "a busy fair")); o = { from: [1, -0.55, 0.4], far: 0.9 }; use_ = "Hit the pad with your fist or a rubber mallet, never a steel hammer. A good blow rings the bell at the top."; k.note("warn", "Mind your fingers", "Hold nothing on the pad while somebody else swings, and use a soft mallet.");
    } else if (kind === "fortune") {
      c = box_({ hold: "hand", round: true, rows: [["Screen"]], r: 14, name: "Body", least: [92, 0], port: "down", marks: ({ W }): Mark[] => [{ c: look.accent, s: (t) => cut(rod(W / 2 - 6, t, "z", [0, 0, t / 2], 96), rod(W / 2 - 8.4, 9, "z", [0, 0, 0], 96)) }, ...Array.from({ length: 12 }, (_, i): Mark => ({ c: look.accent, s: (t) => put(box(i % 3 ? 2 : 4.4, i % 3 ? 2 : 4.4, t, [0, W / 2 - 13, t / 2], i % 3 ? 0.9 : 0.4), [0, 0, 0], [0, 0, i * 30]) }))] }); finds.push(readable(4.4, 0.4)); use_ = "Ask it something out loud, shake it, and turn it face up.";
    } else {
      const face: Fit = { as: "Lights", seat: { w: 70, h: 70, deep: 7, proud: 0, hole: box(65, 65, 14), fix: "hot glue round its edge" }, buy: l[0].module.buy, wires: 3, sunk: WALL + 2.7 }; c = box_({ hold: "desk", tilt: 14, rows: [[face], [spk, "Joystick"]], gap: 7, r: 3, panel: INKY, least: [92, 150], port: "left" }); const [x, y] = c.spots.Lights; k.made(c.link, "window", "Smoked window", box(64.4, 64.4, 2, [x, y, -1.2]), "acrylic", { color: "#22262a", size: "64 × 64 × 2 mm", note: "Smoked acrylic, or clear with dark film", fix: "sits on the lights, with a thin line of clear glue" }).bits[0].shine = "clear"; cabinet(k, c, look.label && look.label !== "TEST" ? look.label.toUpperCase() : "ARCADE", look.accent); finds.push(heard("speaker", 1, 60, "people talking")); use_ = "Push the stick to steer. Eat the red dots, and don't run into yourself.";
    }
    const lies = c.round || ["dice", "fortune"].includes(kind);
    return g.done({ boxes: [c], finds, ...(lies ? { loose: true } : {}), use: use_, from: [1, -0.5, 0.75], far: 0.95, ...o });
  },
  ready: [{ ask: "One of those games where you copy the colours, with four big buttons, for my nephew", name: "Copy the colours", blurb: "Four big buttons light up in a row that gets one longer every time.", set: { kind: "memory", players: 1, level: "easy", power: "battery" }, look: { color: "#e9e2d2", accent: "#ff501d", label: "COPY" } }],
};
