// The program for a Raspberry Pi Pico that goes with each chip, in MicroPython. Drawing functions have the same names and make the same words as draw in scene.ts.
import { SCENES, type Scene } from "./scene";
import { TUNES, type Tune } from "./tunes";
import { KNOBS, PACES } from "./sound";

/** Pico pin for each wire. */
export const PICO = { sck: "GP18", mosi: "GP19", cs: "GP17", ready: "GP20", text: "GP1", left: "GP14", right: "GP15" } as const;
const gp = (k: keyof typeof PICO) => PICO[k].slice(2);
const DRAW = `

def near(v):
    return floor(v + 0.5)


def whole(v):
    return near(v) & 0xFFFF


def quarter(v):
    return near(v * 4) & 0xFFFF


# A colour is its number times 16, plus how many sixteenths of the next one to mix in.
def clear(c):
    return [0x1000 | c]


def rect(c, x, y, w, h):
    return [0x2000 | c, whole(x), whole(y), whole(x + w - 1), whole(y + h - 1)]


def line(c, x0, y0, x1, y1):
    steep = abs(near(y1) - near(y0)) > abs(near(x1) - near(x0))
    return [0x3000 | (0x200 if steep else 0) | c, whole(x0), whole(y0), whole(x1), whole(y1)]


def face(c, *p):
    """A triangle, only drawn if its corners run clockwise: that hides the far side of a solid."""
    return [0x4000 | c] + [quarter(v) for v in p]


def tri(c, *p):
    """A triangle, whichever way round."""
    back = (p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]) < 0
    return [0x4000 | (0x100 if back else 0) | c] + [quarter(v) for v in p]


def sprite(t, x, y, flip=0):
    """One tile anywhere. flip: 1 left to right, 2 upside down, 8 twice the size."""
    return [0x5000 | flip << 8 | t, whole(x), whole(y)]


def text(c, x, y, s, big=BIG):
    b = s.upper().encode()[:64]
    n = len(b)
    b += b" " * (n & 1)
    return [0x6000 | (c >> 4) << 8 | (128 if big else 0) | (n - 1), whole(x), whole(y)] + [b[i] | b[i + 1] << 8 for i in range(0, len(b), 2)]


def tiles(x, y, big=BIG):
    """Covers the screen with the tile map, scrolled to here."""
    return [0x7000 | (0x800 if big else 0), whole(x), whole(y)]


def show():
    return [0x8000]


def load(at, words):
    """New tiles (from 0, 16 words each) or a new map (from 0x800, a word a tile)."""
    return [0x9000 | len(words), at] + words


def ink(i, rgb):
    """Changes one of the sixteen colours, 4 bits each of red, green and blue."""
    return [0xA000 | i, rgb]
`;
const PICTURES: Record<Scene, string> = {
  cube: `
# The corners of each side, clockwise as seen from outside.
SIDES = ((0, 1, 3, 2), (5, 4, 6, 7), (4, 0, 2, 6), (1, 5, 7, 3), (4, 5, 1, 0), (2, 3, 7, 6))


def picture(n):
    k = W / 320
    cell = 16 if BIG else 8
    a = n * 0.03
    b = 0.55 + 0.25 * sin(n * 0.017)
    ca, sa, cb, sb = cos(a), sin(a), cos(b), sin(b)
    at = []
    see = []
    for i in range(8):
        x = 1 if i & 1 else -1
        y = 1 if i & 2 else -1
        z = 1 if i & 4 else -1
        x1 = x * ca + z * sa
        z1 = z * ca - x * sa
        y1 = y * cb - z1 * sb
        z2 = z1 * cb + y * sb
        far = 4.2 + z2
        at.append((x1, y1, z2))
        see.append((W / 2 + (x1 * 230 * k) / far, H / 2 + 8 * k + (y1 * 230 * k) / far))
    out = clear(0x80) + text(0x90, cell, cell, "12 TRIANGLES")
    for f in SIDES:
        p, q, r, s = [see[i] for i in f]
        if (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) <= 0:
            continue  # facing away
        m = [(at[f[0]][i] + at[f[2]][i]) / 2 for i in range(3)]
        light = max(0, -0.45 * m[0] - 0.65 * m[1] - 0.61 * m[2])
        c = floor(12 + 98 * light)
        out += face(c, *(p + q + r)) + face(c, *(p + r + s))
    return out + text(0x60, cell, H - 2 * cell, "PICTURE %05d" % n) + show()
`,
  scroll: `

def picture(n):
    # The map is 64 tiles by 32. A big screen shows it at the bottom, and the copy above it is painted over.
    out = clear(0x50) + tiles(-n, H - 240, False)
    if BIG:
        out += rect(0x50, 0, 0, W, 240)
        for i in range(5):
            x = (i * 167 - n // 2) % 656 - 16
            y = 40 + i * 71 % 170
            out += sprite(6, x, y) + sprite(7, x + 8, y)
    y = H * 0.42 + near(18 * (W // 320) * sin(n * 0.05))
    for t, dx, dy in ((96, 0, 0), (97, 8, 0), (98, 0, 8), (99, 8, 8)):
        out += sprite(t, W / 2 - 8 + dx, y + dy)
    return out + text(0x80, 8, 8, "SCORE %06d" % (n * 10), False) + show()
`,
  lines: `

def picture(n):
    k = W / 320
    cell = 16 if BIG else 8
    out = clear(0x80)
    for i in range(24):
        t = i * pi / 12 + n * 0.02
        c, s = cos(t), sin(t)
        out += line((1 + i % 7) << 4, W / 2 + 22 * k * c, H / 2 + 22 * k * s, W / 2 + 105 * k * c, H / 2 + 105 * k * s)
    return out + text(0x90, cell, cell, "24 LINES") + show()
`,
};
export const drawPy = (w: 320 | 640, scene: Scene): string => `# Draws on the graphics chip from a Raspberry Pi Pico. Save this on the Pico as main.py.
# Wires: ${PICO.sck} to sck, ${PICO.mosi} to mosi, ${PICO.cs} to cs, ${PICO.ready} to ready, GND to GND.
# The scene is "${SCENES[scene].name}": ${SCENES[scene].says}.
from machine import Pin, SPI
from math import sin, cos, pi, floor
from struct import pack

W, H = ${w}, ${(w * 3) / 4}
BIG = ${w === 640 ? "True" : "False"}  # letters and tiles twice the size

spi = SPI(0, baudrate=5_000_000, polarity=0, phase=0, sck=Pin(${gp("sck")}), mosi=Pin(${gp("mosi")}), miso=Pin(16))
cs = Pin(${gp("cs")}, Pin.OUT, value=1)
ready = Pin(${gp("ready")}, Pin.IN)


def send(words):
    """The chip raises ready while it has room for 128 more words. A command must not be cut in two by letting go of cs."""
    data = pack(">%dH" % len(words), *words)
    cs.value(0)
    for i in range(0, len(data), 256):
        while not ready.value():
            pass
        spi.write(data[i:i + 256])
    cs.value(1)
${DRAW}${PICTURES[scene]}

n = 0
while True:
    send(picture(n))
    n += 1
`;
export const soundPy = (rate: number, tune: Tune): string => `# Plays the sound chip from a Raspberry Pi Pico. Save this on the Pico as main.py.
# Wires: ${PICO.sck} to sck, ${PICO.mosi} to mosi, ${PICO.cs} to cs, GND to GND.
# The chip plays "${TUNES[tune].name}" by itself until the first word arrives.
from machine import Pin, SPI
from math import sin, pi, log
from struct import pack
from time import sleep_ms

RATE = ${rate}  # samples a second
WAVES = ("sine", "triangle", "saw", "pulse", "noise")
FILTERS = ("off", "low", "band", "high")
PACES = [0.006 * 1.62 ** i for i in range(${PACES.length})]  # the speeds the chip knows, in seconds

spi = SPI(0, baudrate=1_000_000, polarity=0, phase=0, sck=Pin(${gp("sck")}), mosi=Pin(${gp("mosi")}), miso=Pin(16))
cs = Pin(${gp("cs")}, Pin.OUT, value=1)


def put(*words):
    cs.value(0)
    spi.write(pack(">%dH" % len(words), *words))
    cs.value(1)


def voice(v):
    """Picks the voice that what follows is meant for."""
    put(${KNOBS.voice} << 12 | v)


def tone(hz):
    p = min(2 ** 24 - 1, int(hz / RATE * 2 ** 24 + 0.5))
    put(${KNOBS.low} << 12 | p & 4095, ${KNOBS.high} << 12 | p >> 12)


def shape(wave, width=0.5):
    put(${KNOBS.shape} << 12 | WAVES.index(wave) << 8 | int(width * 255 + 0.5))


def pace(rise, fall, end):
    """Seconds to rise, to fall to the held level, and to die away."""
    near = [min(range(${PACES.length}), key=lambda i: abs(log(PACES[i] / t))) for t in (rise, fall, end)]
    put(${KNOBS.pace} << 12 | near[0] << 8 | near[1] << 4 | near[2])


def hold(level):
    put(${KNOBS.hold} << 12 | int(level * 255 + 0.5))


def strike(loud=1):
    put(${KNOBS.strike} << 12 | 256 | int(loud * 255 + 0.5))


def stop():
    put(${KNOBS.strike} << 12)


def sieve(kind, hz=2000, sharp=0.7):
    """The filter. sharp: 0.7 is smooth, 4 whistles."""
    put(${KNOBS.cutoff} << 12 | min(4095, int(2 * sin(pi * min(hz / RATE, 1 / 6)) * 4096 + 0.5)),
        ${KNOBS.filter} << 12 | FILTERS.index(kind) << 8 | min(255, max(32, int(128 / sharp + 0.5))))


voice(0)
shape("saw")
pace(0.01, 0.4, 0.3)
hold(0.5)
while True:
    # The same eight notes over and over, while the filter opens and shuts.
    for sweep in range(300, 4001, 370):
        for step in (0, 3, 7, 12, 15, 12, 7, 3):
            sieve("low", sweep, 2)
            tone(110 * 2 ** (step / 12))
            strike()
            sleep_ms(110)
            stop()
            sleep_ms(15)
`;
export const listenPy = (): string => `# Shows what the processor says on its serial line. Save this on the Pico as main.py, or run it from Thonny.
# Wires: tx_too to ${PICO.text}, GND to GND.
from machine import Pin, UART

line = UART(0, baudrate=115200, tx=Pin(0), rx=Pin(${gp("text")}))
while True:
    if line.any():
        print(line.read().decode(), end="")
`;
export const stickPy = (): string => `# A thumb stick for the console: the Pico reads the stick and pulls the left or right wire low.
# Wires: ${PICO.left} to pad[0], ${PICO.right} to pad[1], GND to GND, and the stick's middle pin to GP26, its ends to 3V3 and GND.
from machine import ADC, Pin
from time import sleep_ms

stick = ADC(26)
left = Pin(${gp("left")}, Pin.OPEN_DRAIN, value=1)
right = Pin(${gp("right")}, Pin.OPEN_DRAIN, value=1)
while True:
    x = stick.read_u16()
    left.value(0 if x < 22000 else 1)
    right.value(0 if x > 43000 else 1)
    sleep_ms(5)
`;
