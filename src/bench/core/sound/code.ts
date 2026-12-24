// The program that goes on the chip, in MicroPython. The Bench runs this very text against its own microphone, see `world.ts`.
import { parse, type Node } from "../../things/electric-python";
import { design, HALF, lowest, MANY, RATE } from "./design";
import type { Chip, Mic, Module } from "./parts";
import { FAST, SLOW } from "./weight";

const r = String.raw, n = (x: number, dp = 2) => String(Number(x.toFixed(dp)));
export type Wants = { /** Which pins, by the name on the microphone. */ pins?: Partial<Chip["pins"]>; /** dB to add, from setting it against a good meter. */ cal?: number; /** Show the slow number instead of the quick one. */ slow?: boolean;
  /** Lines that define `show(words)`. It prints them if nothing is said. With a module that gives a voltage, no one step in it may take over 0.03 s: that is a small screen at 400,000 bits a second, but not at 100,000. Nothing else runs until such a step is over. */ show?: string; /** Leave out the part that goes round for ever, for a program that has its own. It must call `listen()` at least every 0.12 s. */ bare?: boolean };
export type Program = { /** main.py, all of it. */ text: string; /** What it gives the rest of a program. */ gives: Record<string, string>; pins: Partial<Chip["pins"]> };
export const isModule = (m: Mic | Module): m is Module => "perVolt" in m;
const GIVES = { "listen()": "takes in the sound since last time; call it at least every 0.12 s", "fast()": "dB(A) over about the last eighth of a second", "slow()": "dB(A) over about the last second", "average()": "dB(A) over all the time since restart()", "loudest()": "the highest fast() since restart()", "too_loud()": "True when the microphone can't keep up", "too_quiet()": "True when it mostly hears its own hiss", "alive()": "False when no sound at all comes in, not even hiss", "restart()": "starts the average and the loudest again", "words()": "what to show" };

/** The part both programs share: the two speeds, the average and the words. `each` is how long one piece of sound is, s. */
const levels = (each: number, second: number, zero: string, low: string, hush: string) => r`FOLLOW = (${n(1 - Math.exp(-each / FAST), 5)}, ${n(1 - Math.exp(-each / SLOW), 6)})  # how far fast and slow move towards each new piece
quick = lazy = top = part = 0.0
whole = count = over = 0
dead = False
fresh = True

def restart():  # starts the average and the loudest again
    global top, part, whole, count
    top = part = 0.0
    whole = count = 0
def take(p):  # one more piece of sound, as its average square
    global quick, lazy, top, part, whole, count, fresh
    if fresh:
        quick = lazy = p
        fresh = False
    quick += (p - quick) * FOLLOW[0]
    lazy += (p - lazy) * FOLLOW[1]
    top = max(top, quick)
    part += p
    count += 1
    if count % ${second} == 0:  # once a second into a whole number, which never loses the small ones
        whole += int(part)
        part = 0.0
def db(p):
    return 10 * math.log10(max(p, 0.001)) + ${zero}
def fast():
    return db(quick)
def slow():
    return db(lazy)
def average():
    return db((whole + int(part)) / max(1, count))
def loudest():
    return db(top)
def too_loud():
    return over > 0
def too_quiet():
    return fast() < ${low}
def alive():
    return not dead and not fresh
def words():
    if fresh:
        return "listening"
    if dead:
        return "${hush}"
    now = slow() if SLOW else fast()
    if over:  # the tops of the waves are cut off, so it was louder than this
        return "TOO LOUD, over %d dB(A)" % int(now)
    if now < ${low}:
        return "under %d dB(A)" % int(${low} + 0.999)
    return "%.1f dB(A)" % now
`;
const loop = (show?: string) => r`
${show ?? `def show(words):
    print(words)`}

# ---- round and round ----
def run():
    shown = time.ticks_ms()
    while True:
        listen()
        if time.ticks_diff(time.ticks_ms(), shown) >= 250:
            shown = time.ticks_ms()
            show(words())
run()
`;
const top = (cal: number, slow: boolean) => r`# ---- numbers to change ----
CAL = ${cal === 0 ? "0.0" : n(cal)}  # dB to add, once you've held it beside a meter you trust
SLOW = ${slow ? "True" : "False"}  # True shows a steadier number, over a second instead of an eighth
`;

/** Where it changes from the fine sum to the rough one. A piece just under this has a fine sum of at most 65536 × (16384 + 2 × 2048 + 256) = 1.36 thousand million, and 32 bits hold 2.15. The rough one stays under a third of that even when the microphone sends nothing but full up and full down. */
const CROSS = 16384;
/** For a microphone that sends numbers. */
function numbers(mic: Mic, chip: Chip, w: Wants): Program {
  const pins = { SCK: w.pins?.SCK ?? chip.pins.SCK, WS: w.pins?.WS ?? chip.pins.WS, SD: w.pins?.SD ?? chip.pins.SD }; if (chip.input.kind === "pico" && pins.WS !== pins.SCK + 1) throw new Error("On a Pico, WS has to be on the pin right after SCK.");
  if (!mic.rates.some(([a, b]) => RATE >= a && RATE <= b)) throw new Error(`The ${mic.name} can't be read ${RATE} times a second.`);
  const d = design(mic), names = ["a", "b", "c", "d"], wait = 40000, skip = Math.ceil((mic.wakes / RATE + 0.35) / (MANY / RATE));
  const step = (s: (typeof d.slow)[number], i: number) => { const q = names[i]; return s.g === undefined ? r`        y = x - (${q} >> 12)  # ${s.hz} Hz
        ${q} += y * ${s.k}
        x = y
` : r`        u = ${q} >> 12  # ${s.hz} Hz, and it gives back the low notes this microphone loses
        ${q} += (x - u) * ${s.k}
        x += u * ${s.g} >> 11
`; };
  const text = r`${top(w.cal ?? 0, !!w.slow)}
# ---- the sound ----
# ${mic.name} on ${chip.name}. Join its L/R pin to GND.
import array, math, micropython, time
from machine import I2S, Pin

ZERO = ${n(d.zero)}  # turns the sums below into dB(A), for a microphone that is just what its sheet says
LOW = ${n(lowest(d.hush), 1)}  # under this, more than 1 dB of the number is the microphone's own hiss
ears = I2S(0, sck=Pin(${pins.SCK}), ws=Pin(${pins.WS}), sd=Pin(${pins.SD}), mode=I2S.RX, bits=32, format=I2S.MONO, rate=${RATE}, ibuf=${wait})
heard = bytearray(${MANY * 4})  # ${MANY} samples, ${(MANY / RATE) * 1000} thousandths of a second
keep = array.array("i", [0] * 8)

@micropython.viper
def weigh(raw: ptr32, keep: ptr32, many: int) -> int:  # makes low and very high notes count less, as ears do
    a = keep[0]
    b = keep[1]
    c = keep[2]
    d = keep[3]
    x1 = keep[4]
    x2 = keep[5]
    fine = 0
    rough = 0
    most = raw[0] >> 13
    least = most
    i = 0
    while i < many:
        x = raw[i] >> 13
        i += 1
        if x > most:
            most = x
        if x < least:
            least = x
${d.slow.map(step).join("")}        y = x + (x1 * ${d.late[0]} + x2 * ${d.late[1]} >> 11)  # the high notes
        x2 = x1
        x1 = x
        fine += y * y  # right for quiet sound, and too big to fit for loud
        y = y >> 8
        rough += y * y  # the other way round
    keep[0] = a
    keep[1] = b
    keep[2] = c
    keep[3] = d
    keep[4] = x1
    keep[5] = x2
    keep[6] = fine
    keep[7] = rough
    if most == least:
        return 0  # not even hiss, so nothing is there
    if 0 - least > most:
        return 0 - least
    return most

${levels(MANY / RATE, RATE / MANY, "ZERO + CAL", "LOW + CAL", "no sound from the microphone")}
skip = ${skip}  # pieces to weigh and not count, while the microphone wakes up
before = time.ticks_ms()
missed = 0
def listen():  # takes in all the sound since last time. Call it at least every 0.12 s
    global skip, before, missed, over, dead
    if time.ticks_diff(time.ticks_ms(), before) > ${Math.floor((wait / 8 / RATE) * 1000 * 0.9)}:  # some was lost, and the join would sound like a click
        skip = max(skip, 25)
        missed += 1
    for _ in range(40):
        began = time.ticks_us()
        ears.readinto(heard)
        waited = time.ticks_diff(time.ticks_us(), began)
        high = weigh(heard, keep, ${MANY})
        if skip:
            skip -= 1
        else:
            dead = high == 0
            over = ${RATE / MANY} if high > ${Math.round(0.7 * HALF)} else max(0, over - 1)  # stays up for a second
            take(keep[6] / ${MANY} if keep[7] < ${CROSS} else keep[7] * ${(65536 / MANY).toFixed(1)})
        if waited > 1500:  # it had to wait, so this is the newest there is
            break
    before = time.ticks_ms()
${w.bare ? "" : loop(w.show)}`;
  return { text, gives: GIVES, pins };
}

/** For a module that gives a voltage. It looks this often, ms. */
const LOOK = 5;
function voltage(m: Module, chip: Chip, w: Wants): Program {
  const pin = w.pins?.A ?? chip.pins.A, s3 = chip.input.kind === "s3"; if (!s3 && (pin < 26 || pin > 28)) throw new Error("On a Pico, the voltage has to go to GP26, GP27 or GP28.");
  const text = r`${top(w.cal ?? 0, !!w.slow)}
# ---- the sound ----
# ${m.name} on ${chip.name}. Its A goes to GP${pin}, + to 3V3 and - to GND.
import math, time
from machine import ADC, Pin, Timer

LOW = ${m.range[0] + 1}  # the module's maker promises nothing under ${m.range[0]}
ear = ADC(Pin(${pin})${s3 ? ", atten=ADC.ATTN_11DB" : ""})
${levels(0.02, 50, "CAL", "LOW", "no sound module")}
looks = one = two = 0
${s3 ? "lean = last = 0.0\n" : ""}before = time.ticks_ms()
def look(t):  # ${1000 / LOOK} times a second, and between the steps of drawing, if none takes over 0.03 s. The module has already weighed the sound and averaged it over an eighth of a second
    global looks, one, two
${s3 ? r`    ear.atten(ADC.ATTN_11DB)
    one += ear.read_uv()
    ear.atten(ADC.ATTN_6DB)
    two += ear.read_uv()` : "    one += ear.read_u16()"}
    looks += 1
    if looks == ${20 / LOOK}:  # a fiftieth of a second of them, so the hum of the mains cancels out
        piece(${s3 ? `volts(one / ${20 / LOOK * 1000000}, two / ${20 / LOOK * 1000000})` : `one / ${20 / LOOK} / 65535 * 3.27`})${s3 ? "" : "  # 3.3 V, less the 30 mV the Pico loses on the way to its own ruler"}
        looks = one = two = 0
${s3 ? r`def volts(rough, fine):  # this chip is five times more exact up to 1.6 V, so it looks both ways and takes the better one
    global lean, last
    steady = abs(rough - last) < 0.02
    last = rough
    if rough + lean > 1.55:
        return rough + lean
    if rough > 1.2 and steady:  # both ways work here, so learn how far the rough one is out
        lean += (fine - rough - lean) * 0.1
    return fine
` : ""}def piece(v):
    global over, dead, FOLLOW, before
    now = time.ticks_ms()
    FOLLOW = (1, 1 - math.exp(-time.ticks_diff(now, before) / 1000))
    before = now
    dead = v < ${n(m.volts[0] - 0.15)}
    over = 50 if v > ${n(m.volts[1] - 0.04)} else max(0, over - 1)
    take(10 ** (v * ${m.perVolt / 10}))
clock = Timer(${s3 ? 0 : -1})
clock.init(period=${LOOK}, mode=Timer.PERIODIC, callback=look)
def listen():  # the clock does the listening, so this only passes the time
    time.sleep_ms(5)
${w.bare ? "" : loop(w.show)}`;
  return { text, gives: GIVES, pins: { A: pin } };
}
/** The program for this microphone or module on this chip. */
export const code = (mic: Mic | Module, chip: Chip, wants: Wants = {}): Program => (isModule(mic) ? voltage(mic, chip, wants) : numbers(mic, chip, wants));

/** Counts the chip's turns for one sample and one piece of sound, from the text itself. Every value goes from memory to a register and back, which is what MicroPython's own source shows, with a turn for each move between registers. */
export function turns(text: string, chip: Chip): { sample: number; piece: number; share: number } {
  const t = chip.turns, fast = parse(text).find((n) => n[0] === "def" && (n[6] as Node | undefined)?.[2] === "viper"); if (!fast) return { sample: 0, piece: 0, share: 0 };
  const big = (v: number) => (v > 255 ? 3 : 1) * t.sum; // a big number is put together in three goes
  const get = (n: Node): number => n[0] === "is" ? big(Math.abs(n[1])) : n[0] === "name" ? t.load + t.sum : n[0] === "at" ? get(n[2]) + get(n[1]) + 5 * t.sum + t.load : n[0] === "bin" ? get(n[2]) + get(n[3]) + (n[1] === "*" ? t.times : t.sum) + 2 * t.sum + (n[3][0] === "bin" || n[2][0] === "bin" ? t.store + t.load : 0) : n[0] === "cmp" ? get(n[1]) + get(n[2][0][1]) + 4 * t.sum + t.jump : t.load;
  const put = (n: Node): number => (n[0] === "at" ? get(n[2]) + get(n[1]) + 5 * t.sum + t.store : t.store + t.sum), run = (b: Node[]): number => b.reduce((s, n) => s + (n[0] === "set" ? get(n[2]) + put(n[1][0]) : n[0] === "aug" ? get(["bin", n[1], n[2], n[3]]) + put(n[2]) : n[0] === "if" ? (n[1] as [Node, Node[]][]).reduce((q, [c, inside]) => q + get(c) + 2 * t.sum + 2 * t.jump + run(inside), 0) : n[0] === "return" ? get(n[1]) + t.jump : 0), 0);
  const round = (fast[4] as Node[]).find((n) => n[0] === "while")!, sample = get(round[1]) + 2 * t.sum + 2 * t.jump + run(round[2]), piece = sample * MANY + run((fast[4] as Node[]).filter((n) => n !== round)); return { sample, piece, share: piece / (chip.hz * (MANY / RATE)) };
}
