// A small screen of light dots: the lines of Python that draw on it, and the same screen made up here, with an eye that reads what its dots show. So what gets tested is what somebody would see, not what the program meant.
import type { Value } from "../../things/electric-python";
import type { Joined } from "../sound/world";

/** Where a screen of 128 × 64 dots is joined on: its two wires and the number it answers to. Every maker's 0.96 inch one of this kind listens at 0x3C: https://wiki.dfrobot.com/dfr0650/ */
export type Wired = { sda: number; scl: number; addr?: number; /** The pin of a button that joins it to ground. A press puts the lot to sleep, and the next one wakes it. */ button?: number; /** Something to say for a moment each time it starts. */ first?: string };
const W = 128, H = 64, r = String.raw, hex = (v: number) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`;
/** What it takes, mA: this much with every dot dark, and this much more with every dot lit. The maker of one like it says 2 and 24. Somebody measured 0.5 and 20.7 on another, and 11 with half of it lit, so it goes by the dots: https://bitbanksoftware.blogspot.com/2019/06/how-much-current-do-oled-displays-use.html */
export const GLOW = { dark: 2, lit: 22 };
export const glows = (share: number): number => GLOW.dark + GLOW.lit * share;
/** Asleep, an ESP32-S3 holds each pin by a pull of its own, and forgets the one its program set. There's one word for each of the pins 0 to 14, and it starts out pulling down: https://github.com/espressif/esp-idf/blob/v5.5.1/components/soc/esp32s3/register/soc/rtc_io_reg.h */
const PULL = { first: 0x60008484, down: 28, up: 27, last: 14 }, pullOf = (pin: number): number => PULL.first + 4 * pin;
/** The only chip that anybody has worked out here how to put to sleep and wake again. */ const SLEEPER = "esp32-s3";
/** Can a button on this pin wake it again? Only if the pin can be held up while it sleeps. */
export const wakes = (pin: number, chip = SLEEPER): boolean => chip === SLEEPER && Number.isInteger(pin) && pin >= 0 && pin <= PULL.last;

/** The Python that sets the screen up and defines `show(words)`: a number as big as it goes, and any other words small, above and below it. It sends one strip of eight dots at a time, 3 thousandths of a second each, so whatever listens never waits long. */
export const showing = ({ sda, scl, addr = 0x3c, button, first }: Wired): string => { if (button !== undefined && !wakes(button)) throw new Error(`a button on pin ${button} can't wake this chip`); return r`# ---- the screen ----
import framebuf${button === undefined ? "" : ", esp32, machine"}
from machine import I2C

TURNED = False  # True if the picture is upside down
i2c = I2C(0, sda=Pin(${sda}), scl=Pin(${scl}), freq=400000)
paper = bytearray(1024)
canvas = framebuf.FrameBuffer(paper, 128, 64, framebuf.MONO_VLSB)
DOTS = bytes((0x40,))  # what comes after this byte is dots
for order in (0xAE, 0x20, 0x02, 0x40, 0xA0 if TURNED else 0xA1, 0xA8, 0x3F, 0xC0 if TURNED else 0xC8, 0xD3, 0x00, 0xDA, 0x12, 0xD5, 0x80, 0xD9, 0xF1, 0xDB, 0x30, 0x81, 0xFF, 0xA4, 0xA6, 0x8D, 0x14, 0xAF):
    i2c.writeto(${hex(addr)}, bytes((0x80, order)))
BARS = (119, 36, 93, 109, 46, 107, 123, 37, 127, 111)  # which of a figure's seven bars are lit, from 0 to 9
def figure(n, x):  # 24 dots wide and 40 high
    for i, (a, b, wide, high) in enumerate(((0, 0, 24, 5), (0, 0, 5, 22), (19, 0, 5, 22), (0, 17, 24, 5), (0, 18, 5, 22), (19, 18, 5, 22), (0, 35, 24, 5))):
        if BARS[n] >> i & 1:
            canvas.rect(x + a, 12 + b, wide, high, 1, True)
def line(words, y):
    canvas.text(words, 64 - 4 * len(words), y, 1)
${button === undefined ? "" : r`button = Pin(${button}, Pin.IN, Pin.PULL_UP)
def off():  # sleeps until the button is pressed again, and then starts from the top
    while button.value() == 0:
        time.sleep_ms(20)
    time.sleep_ms(50)
    i2c.writeto(${hex(addr)}, bytes((0x80, 0xAE)))  # the screen goes dark
    pull = ${hex(pullOf(button))}  # asleep, this chip pulls the button's pin down unless it's told to hold it up, and that would wake it at once
    machine.mem32[pull] = machine.mem32[pull] & ~(1 << ${PULL.down}) | 1 << ${PULL.up}
    esp32.wake_on_ext0(button, esp32.WAKEUP_ALL_LOW)
    machine.deepsleep()
while button.value() == 0:  # still held down from waking it
    time.sleep_ms(20)
`}def show(words):
${button === undefined ? "" : `    if button.value() == 0:
        off()
`}    above, big, below = [], "", []
    for word in words.split():
        if "0" <= word[0] <= "9":
            big = word
        elif big:
            below.append(word)
        else:
            above.append(word)
    canvas.fill(0)
    x = 66 - sum([5 if c == "." else 14.5 for c in big])
    for c in big:
        if c == ".":
            canvas.rect(int(x), 47, 5, 5, 1, True)
            x += 10
        else:
            figure(ord(c) - 48, int(x))
            x += 29
    line(" ".join(above), 0 if big else 28)
    line(" ".join(below), 56)
    for strip in range(8):
        i2c.writeto(${hex(addr)}, bytes((0x00, 0xB0 + strip, 0x00, 0x10)))
        i2c.writevto(${hex(addr)}, (DOTS, paper[strip * 128:strip * 128 + 128]))${first ? r`
show("${first}")
time.sleep_ms(1000)` : ""}`; };

// ---- the same screen, made up ----
/** The chip's own small letters aren't drawn here as they really look. Each gets a pattern of its own with about as many dots as a letter has. That's enough to see whether it's all on the screen with nothing over it. Eight bytes, one for each column. */
const letter = (c: number): number[] => Array.from({ length: 8 }, (_, i) => { const mix = (s: number) => { let h = Math.imul(c * 8 + i + 1, 0x9e3779b1) ^ s; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return (h ^ (h >>> 13)) & 255; }; return i === 7 ? 0 : (mix(1) & mix(2)) | (mix(3) & mix(4) & 0x5a) | (i === 0 || i === 6 ? 1 : 0); });
const LETTERS = new Map(Array.from({ length: 94 }, (_, i) => 33 + i).map((c) => [letter(c).join(), String.fromCharCode(c)]));
/** What's on it, read the way an eye does: small letters wherever there are any, and big figures made of bars. `dots` is a row at a time. */
export function read(dots: Uint8Array): string {
  const on = (x: number, y: number) => (x >= 0 && x < W && y >= 0 && y < H ? dots[y * W + x] : 0), left = dots.slice(), small: { x: number; y: number; c: string }[] = [], at = (x: number, y: number): string => { const l: number[] = []; for (let i = 0; i < 8; i++) { let b = 0; for (let k = 0; k < 8; k++) b |= on(x + i, y + k) << k; l.push(b); } return l.join(); };
  for (let y = 0; y <= H - 8; y++) for (let x = 0; x <= W - 8; x++) { if (!on(x, y)) continue; const c = LETTERS.get(at(x, y)); if (!c) continue; small.push({ x, y, c }); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) left[(y + k) * W + x + i] = 0; }
  // Big figures: whatever is left, cut where a column is empty.
  const col = Array.from({ length: W }, (_, x) => { let lo = H, hi = -1; for (let y = 0; y < H; y++) if (left[y * W + x]) { lo = Math.min(lo, y); hi = y; } return { lo, hi }; }), lumps: { a: number; b: number; lo: number; hi: number }[] = []; let open = -1; for (let x = 0; x <= W; x++) { const lit = x < W && col[x].hi >= 0; if (lit && open < 0) open = x; if (!lit && open >= 0) { const l = col.slice(open, x); lumps.push({ a: open, b: x, lo: Math.min(...l.map((c) => c.lo)), hi: Math.max(...l.map((c) => c.hi)) + 1 }); open = -1; } }
  const tall = Math.max(0, ...lumps.map((l) => l.hi - l.lo)), one = (l: (typeof lumps)[number]): string => {
    const w = l.b - l.a, h = l.hi - l.lo; if (h < tall / 3) return w < tall / 3 && l.hi === Math.max(...lumps.map((q) => q.hi)) ? "." : "?"; if (h < tall - 1) return "?"; if (w < tall / 3) return "1";
    const is = (x: number, y: number) => left[Math.floor(l.lo + y * h) * W + Math.floor(l.a + x * w)], bars = [is(0.5, 0.05), is(0.08, 0.28), is(0.92, 0.28), is(0.5, 0.49), is(0.08, 0.72), is(0.92, 0.72), is(0.5, 0.95)].reduce((s, v, i) => s + (v << i), 0), n = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111].indexOf(bars); return n < 0 ? "?" : String(n); };
  const big = tall > 12 ? lumps.map(one).join("") : lumps.length ? "?" : "", mid = tall > 12 ? lumps[0].lo : H, words = (l: typeof small) => { let s = "", was: (typeof small)[number] | undefined; for (const q of [...l].sort((a, b) => a.y - b.y || a.x - b.x)) { if (was && (q.y !== was.y || q.x > was.x + 8)) s += " "; s += q.c; was = q; } return s; };
  return [words(small.filter((q) => q.y < mid)), big, words(small.filter((q) => q.y >= mid))].filter(Boolean).join(" ");
}

/** A screen joined to a chip that's running a program, and the button beside it. Without `at` there's none, and nothing answers. `hidden` are the dots nobody can see, `press` is when a finger holds the button down, s, and `chip` which one it is: any other than the one that's known here has nothing to sleep with. */
export type Screen = { also: Joined; /** The share of its dots that were lit, over all the time it was on. */ lit(): number; /** The share of that time the chip spent on drawing and sending it. */ busy(): number; /** The dots as they are now, a row at a time, dark if it isn't switched on. */ dots(): Uint8Array; /** It has put itself to sleep. */ asleep(): boolean };
export function screen(at: Wired | null, o: { hidden?: Uint8Array; press?: { from: number; to: number }; chip?: string } = {}): Screen {
  const ram = new Uint8Array(1024); let spent = 0, sleeps = false, on = false, pump = false, all = false, dark = false, page = 0, x = 0, mode = 2, sum = 0, from = 0, was = 0, fresh = false, need: ((v: number) => void) | null = null, skip = 0;
  const dots = () => { const o = new Uint8Array(W * H); if (on && pump) for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) o[y * W + i] = all ? 1 : ((ram[(y >> 3) * W + i] >> (y & 7)) & 1) ^ (dark ? 1 : 0); return o; };
  const lit = () => { if (!on || !pump) return 0; if (all) return 1; let n = 0; for (const b of ram) for (let v = b; v; v &= v - 1) n++; return dark ? 1 - n / (W * H) : n / (W * H); };
  // What its data sheet has for each order. One that isn't here is a mistake in the program.
  const order = (c: number) => { if (need) { const f = need; need = null; f(c); return; } if (skip) { skip--; return; }
    if (c === 0xae || c === 0xaf) on = c === 0xaf; else if (c === 0x8d) need = (v) => { pump = (v & 4) > 0; }; else if (c === 0x20) need = (v) => { mode = v; }; else if (c === 0xa4 || c === 0xa5) all = c === 0xa5; else if (c === 0xa6 || c === 0xa7) dark = c === 0xa7; else if (c >= 0xb0 && c <= 0xb7) page = c - 0xb0; else if (c <= 0x0f) x = (x & 0x70) | c; else if (c <= 0x1f) x = ((c & 7) << 4) | (x & 15);
    else if ([0x81, 0xa8, 0xd3, 0xda, 0xd5, 0xd9, 0xdb].includes(c)) skip = 1; else if (!((c >= 0x40 && c <= 0x7f) || [0xa0, 0xa1, 0xc0, 0xc8, 0xe3].includes(c))) throw new Error(`the screen doesn't know the order ${hex(c)}`); };
  return { lit: () => sum / Math.max(1e-9, was - from), busy: () => spent / Math.max(1e-9, was - from), dots, asleep: () => sleeps, also: (t) => {
    /** The chip can do nothing else for so many millionths of a second. */ const held = (us: number) => { spent += us; t.held(us); };
    const count = () => { const now = t.now(); sum += lit() * (now - was); was = now; }, look = () => { if (fresh) { const l = dots(); if (o.hidden) for (let i = 0; i < l.length; i++) if (o.hidden[i]) l[i] = 0; t.shows(read(l), was); } fresh = false; }; from = was = t.now();
    /** One go on the two wires: the screen's number, then the bytes, nine bits each. */
    const send = (addr: number, l: Uint8Array, speed: number) => {
      if (!at || addr !== (at.addr ?? 0x3c)) throw new Error("no screen answers on those two wires"); const now = t.now(); if (now - was > 20000) look(); count(); held((((l.length + 1) * 9 + 2) * 1e6) / speed);
      for (let i = 0; i < l.length; ) { const c = l[i++]; if (c & 0x80) { if (c & 0x40) { ram[page * W + x] = l[i++]; x = (x + 1) % W; } else order(l[i++]); continue; } for (; i < l.length; i++) if (c & 0x40) { ram[page * W + x] = l[i]; fresh = true; if (++x >= W) { x = 0; if (mode === 0) page = (page + 1) & 7; } } else order(l[i]); } count(); };
    const bus = (_: Value, w: Record<string, Value>) => { const mine = !!at && w.sda?.pin === at.sda && w.scl?.pin === at.scl, speed = Math.min(400000, w.freq ?? 400000), go = (a: number, l: Uint8Array) => { if (!mine) throw new Error("no screen answers on those two wires"); send(a, l, speed); return l.length; }; return { writeto: go, writevto: (a: number, l: Uint8Array[]) => go(a, Uint8Array.from(l.flatMap((b) => [...b]))), scan: () => (mine ? [at!.addr ?? 0x3c] : []) }; };
    // Drawing takes the chip a moment too: about a tenth of a thousandth of a second a shape. A guess.
    const sheet = (buf: Uint8Array, w: number, h: number, kind: number) => { if (kind !== 0) throw new Error("that isn't how this screen keeps its dots"); if (buf.length < (w * h) / 8) throw new Error("the picture is bigger than its paper"); const dot = (px: number, py: number, c: number) => { if (px < 0 || py < 0 || px >= w || py >= h) return; const i = (py >> 3) * w + px, b = 1 << (py & 7); buf[i] = c ? buf[i] | b : buf[i] & ~b; }, slab = (a: number, b: number, wide: number, high: number, c = 1) => { held(100); if (![a, b, wide, high].every(Number.isInteger)) throw new Error("a shape on the screen needs whole numbers"); for (let j = b; j < b + high; j++) for (let i = a; i < a + wide; i++) dot(i, j, c); return null; };
      return { fill: (c: number) => { held(50); buf.fill(c ? 255 : 0); return null; }, fill_rect: slab, rect: (a: number, b: number, wide: number, high: number, c = 1, full = false) => { if (!full) throw new Error("only filled shapes are tried here"); return slab(a, b, wide, high, c); }, hline: (a: number, b: number, n: number, c = 1) => slab(a, b, n, 1, c), vline: (a: number, b: number, n: number, c = 1) => slab(a, b, 1, n, c), pixel: (a: number, b: number, c?: number) => { if (c === undefined) return (buf[(b >> 3) * w + a] >> (b & 7)) & 1; dot(a, b, c); return null; },
        text: (s: string, a: number, b: number, c = 1) => { held(100); if (![a, b].every(Number.isInteger)) throw new Error("words on the screen need whole numbers"); [...s].forEach((q, n) => { if (q !== " ") letter(q.charCodeAt(0)).forEach((v, i) => { for (let k = 0; k < 8; k++) if ((v >> k) & 1) dot(a + n * 8 + i, b + k, c); }); }); return null; } }; };
    // A pin that's held up reads 1 until the button joins it to ground. Any other pin reads whatever the air makes of it.
    const Pin = Object.assign((k: number, way?: number, pull?: number) => ({ pin: k, value: () => { held(2); if (k !== at?.button || way !== 1 || pull !== 2) throw new Error("nothing holds that pin up or down"); const s = t.now() / 1e6; return o.press && s >= o.press.from && s < o.press.to ? 0 : 1; } }), { IN: 1, OUT: 3, PULL_DOWN: 1, PULL_UP: 2 });
    // Asleep, only the chip's own word for a pin holds it. A button joins its pin to ground, so with nothing to hold that up it counts as pressed, and the chip starts again the moment it has gone to sleep.
    const mem32 = new Map(Array.from({ length: PULL.last + 1 }, (_, i) => [pullOf(i), 1 << PULL.down])); let armed = false; const esp32 = { WAKEUP_ALL_LOW: false, WAKEUP_ANY_HIGH: true, wake_on_ext0: (p: Value, level: boolean) => { if (p?.pin !== at?.button || level !== false) throw new Error("that would never wake it"); armed = true; return null; } }, deepsleep = () => { if (!armed) throw new Error("nothing would wake it"); const w = mem32.get(pullOf(at!.button!)) ?? 0; if (w & (1 << PULL.down) || !(w & (1 << PULL.up))) throw new Error("it wakes again the moment it goes to sleep, because nothing holds its button's pin up"); count(); sleeps = true; throw new Error("asleep"); };
    return { modules: { framebuf: { FrameBuffer: sheet, MONO_VLSB: 0, MONO_HLSB: 3, MONO_HMSB: 4 }, machine: { I2C: bus, SoftI2C: bus, Pin, ...((o.chip ?? SLEEPER) === SLEEPER ? { deepsleep, mem32 } : {}) }, ...((o.chip ?? SLEEPER) === SLEEPER ? { esp32 } : {}) }, words: { bytes: (l: Value) => (typeof l === "number" ? new Uint8Array(l) : Uint8Array.from(l)) }, over: () => { look(); count(); } }; } };
}
