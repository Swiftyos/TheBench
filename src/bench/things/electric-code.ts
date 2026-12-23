// The chip's side of it: short MicroPython for each part on the shelf, giving the plain functions the programs in `electric-acts.ts` call.
// Nothing to install unless a line says so. Written for MicroPython 1.24 or newer. The register numbers are from each chip's own sheet.
import { numbers, type Program } from "./electric-acts";
import { TINTS } from "./electric-shelf";
import type { Got, Plan } from "./electric-wiring";
import { EYE } from "../sim/engine";

const r = String.raw;
/** What a sensor's own x, y and z come to along the finished thing's front (0), its left (1) or up (2), in Python. */
const mixed = (g: Got, way: number): string => { const m = g.sits ?? EYE, some = ["x", "y", "z"].map((n, j): [number, string] => [Math.round(m[way * 3 + j] * 1000) / 1000, n]).filter(([c]) => c); return some.map(([c, n], i) => `${i ? (c < 0 ? " - " : " + ") : c < 0 ? "-" : ""}${Math.abs(c) === 1 ? n : `${Math.abs(c)} * ${n}`}`).join("") || "0"; };
type Pins = (pad: string) => string;
/** What a part needs before it, then its own lines. `p` gives the pin number by the name on the board. */
type Driver = { from?: string[]; bus?: "i2c" | "spi"; wifi?: boolean; code: (p: Pins, g: Got, /** Every one of its kind. */ all: Pins[]) => string };
const pin = (n: string, way = "OUT") => `Pin(${n}, Pin.${way})`;
/** A screen gives wipe, say, big, bar and done. */
const LETTERS = r`def scaled(words, left, top, n, put):  # the built-in letters are 8 dots tall: this draws them n times bigger
    small = framebuf.FrameBuffer(bytearray(8 * len(words)), 8 * len(words), 8, framebuf.MONO_VLSB)
    small.text(words, 0, 0)
    for x in range(8 * len(words)):
        for y in range(8):
            if small.pixel(x, y):
                put(left + x * n, top + y * n, n, n)
`;
const mono = (w: number, h: number, on = 1) => r`
def wipe():
    canvas.fill(${1 - on})
def say(row, words):
    canvas.text(words[:${w >> 3}], (${w} - 8 * len(words[:${w >> 3}])) // 2, ${h === 64 ? "row * 11" : "4 + row * 20"}, ${on})
def big(words):
    words = words[:${w >> 3}] or " "
    n = min(${h === 64 ? 3 : 7}, ${w} // (8 * len(words)))
    scaled(words, (${w} - 8 * n * len(words)) // 2, ${h === 64 ? "14 + (24 - 8 * n) // 2" : "28 + (56 - 8 * n) // 2"}, n, lambda x, y, a, b: canvas.fill_rect(x, y, a, b, ${on}))
def bar(share):
    canvas.rect(4, ${h === 64 ? 43 : 94}, ${w - 8}, ${h === 64 ? 7 : 8}, ${on})
    canvas.fill_rect(6, ${h === 64 ? 45 : 96}, int(${w - 12} * min(1, max(0, share))), ${h === 64 ? 3 : 4}, ${on})`;
const oled = (kind: "ssd" | "sh") => () => r`paper = bytearray(1024)
canvas = framebuf.FrameBuffer(paper, 128, 64, framebuf.MONO_VLSB)
for c in (0xAE, 0x20, 0x00, 0x40, 0xA1, 0xA8, 0x3F, 0xC8, 0xD3, 0x00, 0xDA, 0x12, 0xD5, 0x80, 0xD9, 0xF1, 0xDB, 0x30, 0x81, 0xCF, 0xA4, 0xA6, ${kind === "ssd" ? "0x8D, 0x14" : "0xAD, 0x8B"}, 0xAF):
    i2c.writeto(0x3C, bytes((0x80, c)))
${LETTERS}${mono(128, 64)}
shown = b""
def done():  # only sends the picture when it has changed
    global shown
    new = bytes(paper)
    if new != shown:
        shown = new
        for row in range(8):
            for c in (0xB0 + row, ${kind === "ssd" ? "0x00" : "0x02"}, 0x10):
                i2c.writeto(0x3C, bytes((0x80, c)))
            i2c.writeto(0x3C, b"\x40" + new[row * 128:row * 128 + 128])`;
const TFT = (w: number, h: number) => (p: Pins) => r`paper = bytearray(${w} * ${h} // 2)  # sixteen colours, so it fits in memory
canvas = framebuf.FrameBuffer(paper, ${w}, ${h}, framebuf.GS4_HMSB)
cs, dc, rst = ${pin(p("CS"))}, ${pin(p("DC"))}, ${pin(p("RST"))}
def order(c, data=b""):
    cs.value(0)
    dc.value(0)
    spi.write(bytes((c,)))
    dc.value(1)
    if data:
        spi.write(data)
    cs.value(1)
rst.value(0)
time.sleep_ms(20)
rst.value(1)
time.sleep_ms(150)
for c, data, wait in ((0x01, b"", 150), (0x11, b"", 150), (0x3A, b"\x55", 0), (0x36, b"\x28", 0), (0x29, b"", 50)):
    order(c, data)
    time.sleep_ms(wait)
INK = (0x0000, 0xFFDF, 0xCFE6, 0xFA83, 0x9CD1)  # black, bone, lime, orange, grey
${LETTERS}
def wipe():
    canvas.fill(0)
def say(row, words):  # smaller letters for a long line
    words = words[:${w >> 3}]
    n = 2 if len(words) <= ${w >> 4} else 1
    scaled(words, (${w} - 8 * n * len(words)) // 2, 16 - 4 * n + row * ${Math.floor((h - 20) / 6)}, n, lambda x, y, a, b: canvas.fill_rect(x, y, a, b, 4 if row else 1))
def big(words):
    words = words[:${w >> 3}] or " "
    n = min(10, ${w} // (8 * len(words)))
    scaled(words, (${w} - 8 * n * len(words)) // 2, ${Math.round(h * 0.42)} - 4 * n, n, lambda x, y, a, b: canvas.fill_rect(x, y, a, b, 1))
def bar(share):
    canvas.fill_rect(12, ${Math.round(h * 0.72)}, ${w - 24}, 8, 4)
    canvas.fill_rect(12, ${Math.round(h * 0.72)}, int(${w - 24} * min(1, max(0, share))), 8, 2)
shown = None
line = bytearray(${w} * 2)
def done():
    global shown
    if shown == paper:
        return
    shown = bytes(paper)
    order(0x2A, bytes((0, 0, ${(w - 1) >> 8}, ${(w - 1) & 255})))
    order(0x2B, bytes((0, 0, 0, ${h - 1})))
    order(0x2C)
    cs.value(0)
    for y in range(${h}):
        for x in range(${w}):
            c = INK[canvas.pixel(x, y)]
            line[x * 2] = c >> 8
            line[x * 2 + 1] = c & 255
        spi.write(line)
    cs.value(1)`;

export const DRIVERS: Record<string, Driver> = {
  // ---- things to press and turn ----
  touch: { code: (p) => r`pad = ${pin(p("SIG"), "IN")}
def touched():
    return pad.value() == 1` },
  pads: { bus: "i2c", code: () => r`for reg, v in ((0x80, 0x63), (0x5E, 0), *((0x41 + i, 12 if i % 2 == 0 else 6) for i in range(24)), (0x2B, 1), (0x2C, 1), (0x2D, 14), (0x2E, 0), (0x2F, 1), (0x30, 5), (0x31, 1), (0x32, 0), (0x5C, 0x10), (0x5D, 0x20), (0x5E, 0x8F)):
    i2c.writeto_mem(0x5A, reg, bytes((v,)))
def touched(i=0):  # is a finger on this lead?
    low, high = i2c.readfrom_mem(0x5A, 0, 2)
    return (high << 8 | low) >> i & 1 == 1` },
  knob: { code: (p) => r`clk, dt, knock_in = Pin(${p("CLK")}, Pin.IN, Pin.PULL_UP), Pin(${p("DT")}, Pin.IN, Pin.PULL_UP), Pin(${p("SW")}, Pin.IN, Pin.PULL_UP)
clicked = 0
def click(_):
    global clicked
    clicked += 1 if dt.value() else -1
clk.irq(click, Pin.IRQ_FALLING)
def clicks():  # how far it has been turned, right is more
    return clicked
def pushed():
    return knock_in.value() == 0` },
  pot: { code: (p, _, all) => (all.length < 2 ? r`pot = analog(${p("SIG")})
def dial():  # 0 to 1. Its resistor keeps it under 2.5 V, where the chip reads straight
    return min(1, pot() / 0.75)` : r`pots = [analog(n) for n in (${all.map((q) => q("SIG")).join(", ")})]
def dial(i=0):  # 0 to 1. Its resistor keeps it under 2.5 V, where the chip reads straight
    return min(1, pots[i]() / 0.75)`) },
  stick: { code: (p) => r`vrx, vry, vrb = analog(${p("VRX")}), analog(${p("VRY")}), Pin(${p("SW")}, Pin.IN, Pin.PULL_UP)
def stick():  # across and up, -1 to 1, with a dead spot in the middle
    x, y = vrx() * 2 - 1, vry() * 2 - 1
    x, y = min(1, x / 0.6) if x > 0 else x, min(1, y / 0.6) if y > 0 else y  # some chips see nothing past 2.6 V
    return (0 if abs(x) < 0.1 else x, 0 if abs(y) < 0.1 else y)
def pushed():
    return vrb.value() == 0` },
  keypad: { code: (p) => r`rows = [Pin(n, Pin.OUT, value=1) for n in (${["R1", "R2", "R3", "R4"].map(p).join(", ")})]
cols = [Pin(n, Pin.IN, Pin.PULL_UP) for n in (${["C1", "C2", "C3"].map(p).join(", ")})]
def key():  # the one that's down, or nothing
    for row, names in zip(rows, ("123", "456", "789", "*0#")):
        row.value(0)
        for col, name in zip(cols, names):
            if not col.value():
                row.value(1)
                return name
        row.value(1)
    return ""` },
  // ---- heat, air and water ----
  sht31: { bus: "i2c", code: () => r`def climate():
    i2c.writeto(0x44, b"\x24\x00")
    time.sleep_ms(16)
    d = i2c.readfrom(0x44, 6)
    return -45 + 175 * (d[0] << 8 | d[1]) / 65535, 100 * (d[3] << 8 | d[4]) / 65535
def temp():
    return slowly("climate", 1000, climate, (20, 50))[0]
def damp():
    return slowly("climate", 1000, climate, (20, 50))[1]` },
  bme280: { from: ["struct"], bus: "i2c", code: () => r`T = struct.unpack("<HhhHhhhhhhhh", i2c.readfrom_mem(0x76, 0x88, 24))
H1 = i2c.readfrom_mem(0x76, 0xA1, 1)[0]
H2, H3, h4, h5, h6, H6 = struct.unpack("<hBbBbb", i2c.readfrom_mem(0x76, 0xE1, 7))
H4, H5 = h4 << 4 | h5 & 15, h6 << 4 | h5 >> 4
i2c.writeto_mem(0x76, 0xF2, b"\x01")
i2c.writeto_mem(0x76, 0xF5, b"\xA0")  # one reading a second, and asleep in between
i2c.writeto_mem(0x76, 0xF4, b"\x27")
time.sleep_ms(20)
def weather():  # Bosch's own sums
    d = i2c.readfrom_mem(0x76, 0xF7, 8)
    p, c, h = d[0] << 12 | d[1] << 4 | d[2] >> 4, d[3] << 12 | d[4] << 4 | d[5] >> 4, d[6] << 8 | d[7]
    f = (c / 16384 - T[0] / 1024) * T[1] + (c / 131072 - T[0] / 8192) ** 2 * T[2]
    a = f / 2 - 64000  # from here to q is the pressure
    b = (a * a * T[8] / 32768 + a * T[7] * 2) / 4 + T[6] * 65536
    a = (1 + (T[5] * a * a / 524288 + T[4] * a) / 524288 / 32768) * T[3]
    q = (1048576 - p - b / 4096) * 6250 / a
    q += (T[11] * q * q / 2147483648 + q * T[10] / 32768 + T[9]) / 16
    w = f - 76800
    w = (h - (H4 * 64 + H5 / 16384 * w)) * (H2 / 65536 * (1 + H6 / 67108864 * w * (1 + H3 / 67108864 * w)))
    return f / 5120, min(100, max(0, w * (1 - H1 * w / 524288))), q / 100
def temp():
    return slowly("weather", 1000, weather, (20, 50, 1013))[0]
def damp():
    return slowly("weather", 1000, weather, (20, 50, 1013))[1]
def hpa():
    return slowly("weather", 1000, weather, (20, 50, 1013))[2]` },
  probe: { from: ["onewire", "ds18x20"], code: (p) => r`probe = ds18x20.DS18X20(onewire.OneWire(Pin(${p("DATA")})))
roms = probe.scan()
probe.convert_temp()
time.sleep_ms(750)
def dip():  # takes the last reading and starts the next, which needs three quarters of a second
    c = probe.read_temp(roms[0])
    probe.convert_temp()
    return c
def temp():
    return slowly("probe", 1000, dip, 20)` },
  oven: { bus: "spi", code: (p) => r`hot_cs = Pin(${p("CS")}, Pin.OUT, value=1)
def furnace():
    hot_cs.value(0)
    d = spi.read(2)
    hot_cs.value(1)
    return (d[0] << 8 | d[1]) // 8 * 0.25
def hot():
    return slowly("furnace", 300, furnace, 20)` },
  irtemp: { bus: "i2c", code: () => r`def glance():
    d = i2c.readfrom_mem(0x5A, 0x07, 3)
    return (d[1] << 8 | d[0]) * 0.02 - 273.15
def hot():
    return slowly("glance", 200, glance, 20)` },
  scd40: { bus: "i2c", code: () => r`time.sleep_ms(1000)
i2c.writeto(0x62, b"\x21\xB1")  # a reading every five seconds
def air():
    i2c.writeto(0x62, b"\xEC\x05")
    time.sleep_ms(2)
    d = i2c.readfrom(0x62, 9)
    return d[0] << 8 | d[1], -45 + 175 * (d[3] << 8 | d[4]) / 65535, 100 * (d[6] << 8 | d[7]) / 65535
def co2():
    return slowly("air", 5000, air, (420, 20, 50))[0]
def temp():
    return slowly("air", 5000, air, (420, 20, 50))[1]
def damp():
    return slowly("air", 5000, air, (420, 20, 50))[2]` },
  voc: { bus: "i2c", code: () => r`i2c.writeto_mem(0x53, 0x10, b"\x02")
def sniff():
    d = i2c.readfrom_mem(0x53, 0x22, 2)
    return d[1] << 8 | d[0]
def voc():  # parts in a thousand million of paint, polish, cooking and the like
    return slowly("sniff", 1000, sniff, 0)` },
  dust: { code: (p) => r`dusty = UART(1, 9600, rx=Pin(${p("TX")}), tx=Pin(${p("spare")}))
def sweep():
    d = dusty.read() or b""
    i = d.rfind(b"\x42\x4D", 0, max(0, len(d) - 30))
    if i < 0:
        raise OSError
    return d[i + 12] << 8 | d[i + 13]
def dust():  # micrograms of fine dust in a cubic metre
    return slowly("sweep", 1200, sweep, 0)` },
  gas: { code: (p) => r`fumes = analog(${p("AO")})
def gas():  # 0 to 100. Clean air sits near the bottom once it has warmed up
    return min(100, fumes() * 132)` },
  soil: { code: (p) => r`DRY, WET = 0.76, 0.36  # what earth() gives in dry air and in a glass of water: hold it in each and change these
earth = analog(${p("AOUT")})
def soil():  # 0 is dust, 100 is mud
    return min(100, max(0, (DRY - earth()) / (DRY - WET) * 100))` },
  leak: { code: (p) => r`puddle = analog(${p("AO")})
def wet():  # 0 to 100
    return min(100, puddle() * 130)` },
  // ---- light and sound ----
  light: { bus: "i2c", code: () => r`i2c.writeto(0x23, b"\x10")  # keep on measuring
def daylight():
    d = i2c.readfrom(0x23, 2)
    return (d[0] << 8 | d[1]) / 1.2
def lux():
    return slowly("daylight", 180, daylight, 100)` },
  ldr: { code: (p) => r`eye = analog(${p("SIG")})
def lux():  # rough: about right in a room, and it runs out in daylight
    v = min(0.999, max(0.001, eye()))
    return 10 * (14000 / (10000 * (1 - v) / v)) ** 1.43` },
  uv: { code: (p) => r`sunny = analog(${p("OUT")})
def uv():  # the UV index. A tenth of a volt for each step
    return sunny() * 33` },
  tint: { bus: "i2c", code: () => r`for reg, v in ((0x80, 0x03), (0x81, 0xEB), (0x8F, 0x01)):
    i2c.writeto_mem(0x29, reg, bytes((v,)))
def colour():  # red, green and blue, 0 to 255
    d = i2c.readfrom_mem(0x29, 0xB4, 8)
    c, *rgb = [d[i] | d[i + 1] << 8 for i in (0, 2, 4, 6)]
    return tuple(min(255, int(v / max(1, c) * 255 * 1.4)) for v in rgb)` },
  ear: { code: (p) => r`ear = analog(${p("OUT")})
def loud():  # how far the sound swings in 15 thousandths of a second, 0 to 1
    lo, hi, stop = 1, 0, time.ticks_add(time.ticks_ms(), 15)
    while time.ticks_diff(stop, time.ticks_ms()) > 0:
        v = ear()
        lo, hi = min(lo, v), max(hi, v)
    return min(1, max(0, (hi - lo - 0.02) / 0.6))` },
  // ---- where things are and how they move ----
  pir: { code: (p) => r`mover = ${pin(p("OUT"), "IN")}
def moving():
    return mover.value() == 1` },
  sharp: { code: (p) => r`ray = analog(${p("OUT")})
def cm():  # Sharp's own curve, good from 10 to 80 cm. It jumps about, so this is the middle one of nine
    v = sorted(ray() for _ in range(9))[4] * 6.6  # two resistors halve it on the way
    return min(90, 27.86 * max(0.36, v) ** -1.15)` },
  mic: { from: ["struct", "machine:I2S"], code: (p) => r`ears = I2S(0, sck=Pin(${p("SCK")}), ws=Pin(${p("WS")}), sd=Pin(${p("SD")}), mode=I2S.RX, bits=16, format=I2S.MONO, rate=8000, ibuf=2000)
heard_now = bytearray(240)
def loud():  # how far the sound swings in 15 thousandths of a second, 0 to 1
    ears.readinto(heard_now)
    v = struct.unpack("<120h", heard_now)
    return min(1, max(0, (max(v) - min(v) - 300) / 30000))` },
  card: { bus: "i2c", code: () => r`def nfc(*data):  # a message to the reader, wrapped the way its maker wants
    body = b"\xD4" + bytes(data)
    i2c.writeto(0x24, b"\x00\x00\xFF" + bytes((len(body), -len(body) & 255)) + body + bytes((-sum(body) & 255, 0)))
    time.sleep_ms(4)
    i2c.readfrom(0x24, 7)  # it says it understood
def reply(wait):
    for _ in range(wait):
        if i2c.readfrom(0x24, 1)[0] & 1:
            return i2c.readfrom(0x24, 30)[8:]  # past the wrapping: how many cards, then the first
        time.sleep_ms(2)
nfc(0x14, 1, 20, 0)  # wake up and look for cards
reply(50)
nfc(0x32, 5, 255, 1, 2)  # give up quickly when there's none
reply(50)
on_reader, asked_it = "", False
def card():  # the number of the card that's there, or nothing
    global on_reader, asked_it
    if not asked_it:
        nfc(0x4A, 1, 0)
        asked_it = True
    d = reply(1)
    if d:
        asked_it = False
        on_reader = " ".join("%02X" % b for b in d[6:6 + d[5]]) if d[0] else ""
    return on_reader` },
  irin: { code: (p) => r`flashes, flash_at = [], 0
def flash(_):
    global flash_at
    us = time.ticks_us()
    flashes.append(time.ticks_diff(us, flash_at))
    del flashes[:-120]
    flash_at = us
ir_in = Pin(${p("OUT")}, Pin.IN)
ir_in.irq(flash, Pin.IRQ_FALLING | Pin.IRQ_RISING)
def listen():  # what a remote sent, as times on and off in millionths of a second, once it has finished
    if len(flashes) < 20 or time.ticks_diff(time.ticks_us(), flash_at) < 40000:
        return None
    got = flashes[1:]  # the first is only the wait before it
    flashes.clear()
    return got` },
  sonar: { from: ["machine:time_pulse_us"], code: (p) => r`trig, echo = ${pin(p("TRIG"))}, ${pin(p("ECHO"), "IN")}
def ping():  # sound takes 58 millionths of a second to go a centimetre and come back
    trig.value(1)
    time.sleep_us(10)
    trig.value(0)
    us = time_pulse_us(echo, 1, 25000)
    return us / 58 if us > 0 else 400
def cm():
    return slowly("ping", 60, ping, 400)` },
  motion: { bus: "i2c", code: (_, g) => { const a = g.use.as.includes("0x69") ? "0x69" : "0x68"; return r`i2c.writeto_mem(${a}, 0x6B, b"\x00")  # wake it up
def lean():  # in g, along its front, its left and up. That last line knows how the sensor is turned in there: change it if yours sits differently
    d = i2c.readfrom_mem(${a}, 0x3B, 6)
    x, y, z = [(v - 65536 if v > 32767 else v) / 16384 for v in (d[0] << 8 | d[1], d[2] << 8 | d[3], d[4] << 8 | d[5])]
    return ${[0, 1, 2].map((q) => mixed(g, q)).join(", ")}
def slope():  # degrees: how far it leans to its right, and how far its front dips
    front, left, up = slowly("lean", 20, lean, (0, 0, 1))
    return math.degrees(math.atan2(left, up)), math.degrees(math.atan2(-front, up))
def push():  # 1 when it's still
    front, left, up = slowly("lean", 20, lean, (0, 0, 1))
    return math.sqrt(front * front + left * left + up * up)
def tilt():  # degrees from the right way up
    front, left, up = slowly("lean", 20, lean, (0, 0, 1))
    return math.degrees(math.atan2(math.sqrt(front * front + left * left), up))`; } },
  compass: { from: ["struct"], bus: "i2c", code: (_, g) => r`i2c.writeto_mem(0x0D, 0x0B, b"\x01")
i2c.writeto_mem(0x0D, 0x09, b"\x1D")
def needle():
    x, y, z = struct.unpack("<hhh", i2c.readfrom_mem(0x0D, 0x00, 6))
    return math.degrees(math.atan2(${mixed(g, 1)}, ${mixed(g, 0)})) % 360
def north():  # which way its front points, in degrees round from north
    return slowly("needle", 100, needle, 0)` },
  scale: { code: (p) => r`ZERO, PER_GRAM = 84000, 420  # weigh nothing, then something you know, and change these
hx_dt, hx_sck = ${pin(p("DT"), "IN")}, Pin(${p("SCK")}, Pin.OUT, value=0)
def weigh():
    if hx_dt.value():
        raise OSError  # not ready yet
    n = 0
    for _ in range(24):
        hx_sck.value(1)
        hx_sck.value(0)
        n = n << 1 | hx_dt.value()
    hx_sck.value(1)
    hx_sck.value(0)
    return n - (1 << 24) if n & 0x800000 else n
def grams():
    return (slowly("weigh", 100, weigh, ZERO) - ZERO) / PER_GRAM` },
  gps: { code: (p) => r`sat = UART(1, 9600, rx=Pin(${p("TX")}), tx=Pin(${p("spare")}))
spot = (0.0, 0.0, 0.0, False)
heard_sat = b""
def degrees(v, side):
    n = int(float(v) / 100)
    return (n + (float(v) - n * 100) / 60) * (-1 if side in "SW" else 1)
def place():  # north, east, km/h, and whether it knows yet
    global spot, heard_sat
    heard_sat = (heard_sat + (sat.read() or b""))[-400:]
    for line in heard_sat.split(b"\n")[:-1]:
        f = line.decode().split(",")
        if f[0][3:] == "RMC" and len(f) > 7:
            spot = (degrees(f[3], f[4]), degrees(f[5], f[6]), float(f[7] or 0) * 1.852, True) if f[2] == "A" else spot[:3] + (False,)
    return spot` },
  piezo: { code: (p) => r`disc = analog(${p("SIG")})
def knock():  # the hardest tap in the last few thousandths of a second, 0 to 1
    return min(1, max(disc() for _ in range(60)) / 0.76)` },
  pulse: { code: (p) => r`beat = analog(${p("SIG")})
def pulse():  # rises and falls with each heartbeat. A toy, not a medical instrument
    return beat()` },
  clampmeter: { code: (p) => r`clamp = analog(${p("OUT")})
def swing_in_wire():  # 200 looks across two rounds of the mains
    v = []
    for _ in range(200):
        v.append(clamp() * 3.3)
        time.sleep_us(180)
    mid = sum(v) / 200
    return math.sqrt(sum((x - mid) ** 2 for x in v) / 200) * 30  # 1 volt is 30 amps
def amps():
    return slowly("amps", 1000, swing_in_wire, 0)` },
  // ---- screens ----
  lcd: { bus: "i2c", code: () => r`def nibble(v):  # four wires carry the letters, half a letter at a time
    i2c.writeto(0x27, bytes((v | 0x0C, v | 0x08)))
def letter(v, on=0):
    nibble(v & 0xF0 | on)
    nibble(v << 4 & 0xF0 | on)
for v in (0x30, 0x30, 0x30, 0x20):
    nibble(v)
    time.sleep_ms(5)
for v in (0x28, 0x0C, 0x06, 0x01):
    letter(v)
    time.sleep_ms(2)
lines, on_it = ["", ""], ["", ""]
def wipe():
    lines[0] = lines[1] = ""
def say(row, words):  # two lines of sixteen: the top one, and beside the big number if there's room
    if row:
        lines[1] = (lines[1] + "  " + words).strip()
    else:
        lines[0] = words
def big(words):
    lines[1] = words
def bar(share):
    pass
def done():
    for n in (0, 1):
        words = "%-16s" % lines[n][:16]
        if words != on_it[n]:
            on_it[n] = words
            letter(0xC0 if n else 0x80)
            for ch in words:
                letter(ord(ch), 1)` },
  ticker: { from: ["framebuf"], bus: "spi", code: (p) => r`paper = bytearray(32)
canvas = framebuf.FrameBuffer(paper, 32, 8, framebuf.MONO_HLSB)
led_cs = Pin(${p("CS")}, Pin.OUT, value=1)
def order(*pairs):  # one pair for each of the four squares, the far one first
    led_cs.value(0)
    spi.write(bytes(pairs))
    led_cs.value(1)
for a, v in ((0x0F, 0), (0x09, 0), (0x0B, 7), (0x0A, 1), (0x0C, 1)):
    order(*(a, v) * 4)
FIGURES = {"0": (62, 81, 73, 69, 62), "1": (0, 66, 127, 64, 0), "2": (66, 97, 81, 73, 70), "3": (33, 65, 69, 75, 49), "4": (24, 20, 18, 127, 16), "5": (39, 69, 69, 69, 57), "6": (60, 74, 73, 73, 48), "7": (1, 113, 9, 5, 3), "8": (54, 73, 73, 73, 54), "9": (6, 73, 73, 41, 30), ":": (36,), ".": (64,), "-": (8, 8, 8), " ": (0, 0)}
def wipe():
    canvas.fill(0)
def big(words):  # figures, in the middle
    cols = [c for ch in words for c in FIGURES.get(ch, (127,)) + (0,)][:32]
    for x, c in enumerate(cols):
        for y in range(8):
            canvas.pixel(x + (33 - len(cols)) // 2, y, c >> y & 1)
def roll(words, left):  # words, starting so many dots from the left edge
    canvas.text(words, left, 0)
def say(row, words):
    pass
def bar(share):
    pass
def done():
    for y in range(8):
        order(*(v for x in range(4) for v in (y + 1, paper[y * 4 + x])))` },
  oled: { from: ["framebuf"], bus: "i2c", code: oled("ssd") }, oled13: { from: ["framebuf"], bus: "i2c", code: oled("sh") }, tft: { from: ["framebuf"], bus: "spi", code: TFT(320, 240) }, tft28: { from: ["framebuf"], bus: "spi", code: TFT(320, 240) },
  paper: { from: ["framebuf"], bus: "spi", code: (p) => r`paper = bytearray(4736)
canvas = framebuf.FrameBuffer(paper, 296, 128, framebuf.MONO_VLSB)
cs, dc, rst, busy = Pin(${p("CS")}, Pin.OUT, value=1), ${pin(p("DC"))}, Pin(${p("RST")}, Pin.OUT, value=1), ${pin(p("BUSY"), "IN")}
def order(c, data=b""):
    cs.value(0)
    dc.value(0)
    spi.write(bytes((c,)))
    dc.value(1)
    if data:
        spi.write(data)
    cs.value(1)
def ready_yet():
    for _ in range(500):
        if not busy.value():
            return
        time.sleep_ms(10)
${LETTERS}${mono(296, 128, 0)}
shown = b""
def done():  # wakes it, sends the picture if it's a new one, and puts it back to sleep. The picture stays
    global shown
    if paper == shown:
        return
    shown = bytes(paper)
    rst.value(0)
    time.sleep_ms(10)
    rst.value(1)
    time.sleep_ms(10)
    order(0x12)
    ready_yet()
    for c, data in ((0x01, b"\x27\x01\x00"), (0x11, b"\x06"), (0x44, b"\x0F\x00"), (0x45, b"\x00\x00\x27\x01"), (0x3C, b"\x05"), (0x21, b"\x00\x80"), (0x18, b"\x80"), (0x4E, b"\x0F"), (0x4F, b"\x00\x00"), (0x24, paper), (0x22, b"\xF7"), (0x20, b"")):
        order(c, data)
    ready_yet()
    order(0x10, b"\x01")` },
  digits: { bus: "i2c", code: () => r`SEGMENTS = {"0": 63, "1": 6, "2": 91, "3": 79, "4": 102, "5": 109, "6": 125, "7": 7, "8": 127, "9": 111, "-": 64, " ": 0, "C": 57, "E": 121, "F": 113, "H": 118, "L": 56, "P": 115, "o": 92, "d": 94, "n": 84, "r": 80, "t": 120, "u": 28}
for c in (0x21, 0x81, 0xE8):  # wake, light up, half brightness
    i2c.writeto(0x70, bytes((c,)))
def big(words):  # four signs, with a colon in the middle or points after any of them
    out, places = bytearray(11), (1, 3, 7, 9)
    if ":" in words:
        out[5] = 2
    n = 0
    for ch in reversed(words.replace(":", "")):
        if ch == ".":
            out[places[3 - n]] = 128
            continue
        if n < 4:
            out[places[3 - n]] |= SEGMENTS.get(ch, 0)
            n += 1
    i2c.writeto(0x70, out)
def say(row, words):
    pass
def bar(share):
    pass
def wipe():
    pass
def done():
    pass` },
  // ---- sound ----
  beeper: { from: ["machine:PWM"], code: (p) => r`buzzer = PWM(Pin(${p("SIG")}), freq=1000, duty_u16=0)
playing = 0
def tone(hz):  # 0 is quiet
    global playing
    if hz != playing:
        playing = hz
        if hz:
            buzzer.freq(int(hz))
        buzzer.duty_u16(32768 if hz else 0)` },
  speaker: { from: ["machine:I2S", "array", "micropython"], code: (p) => r`LOUDNESS = 12  # 0 to 30
speaker = I2S(0, sck=Pin(${p("BCLK")}), ws=Pin(${p("LRC")}), sd=Pin(${p("DIN")}), mode=I2S.TX, bits=16, format=I2S.MONO, rate=16000, ibuf=2000)
table = array.array("h", [int(LOUDNESS * 1000 * sum([v * math.sin(2 * math.pi * (k + 1) * i / 256) for k, v in enumerate(VOICE)]) / sum(VOICE)) for i in range(256)])
voice = array.array("i", (0, 0, 0, 0, 0))  # where it is in the wave, its step, how loud now, how loud it should be, how far into a drum
block, drum = bytearray(640), array.array("h", (0,))
@micropython.viper
def fill(out: ptr16, wave: ptr16, hits: ptr16, v: ptr32, long: int):  # the next 20 thousandths of a second
    at = v[0]
    loud = v[2]
    into = v[4]
    for i in range(320):
        x = wave[at >> 16]
        if x > 32767:
            x -= 65536
        loud += (v[3] - loud) >> 4
        x = x * loud >> 12
        if into < long:
            y = hits[into]
            if y > 32767:
                y -= 65536
            x += y
            into += 1
        if x > 32767:
            x = 32767
        if x < -32768:
            x = -32768
        out[i] = x
        at = (at + v[1]) & 0xFFFFFF
    v[0] = at
    v[2] = loud
    v[4] = into
def more(_):  # called whenever the last piece has gone
    fill(block, table, drum, voice, len(drum))
    speaker.write(block)
speaker.irq(more)
more(0)
def tone(hz):  # 0 is quiet
    if hz:
        voice[1] = int(hz * 1048.576)
    voice[3] = 4096 if hz else 0` },
  player: { code: (p) => r`LOUDNESS = 20  # 0 to 30
sounds = UART(1, 9600, tx=Pin(${p("RX")}), rx=Pin(${p("TX")}))
errands, sent_off = [], 0
def ask(c, n):
    errands.append((c, n))
def pass_on():  # it misses an order that comes too soon after the last, so they go one at a time
    global sent_off
    if errands and time.ticks_diff(time.ticks_ms(), sent_off) > 120:
        c, n = errands.pop(0)
        sounds.write(bytes((0x7E, 0xFF, 6, c, 0, n >> 8, n & 255, 0xEF)))
        sent_off = time.ticks_ms()
time.sleep_ms(1500)  # it takes a moment to read its card
ask(0x06, LOUDNESS)
def clip(n):  # plays 0001.mp3, 0002.mp3 and so on from a folder called mp3
    ask(0x12, n)
def repeat(n):  # the same, over and over
    ask(0x12, n)
    ask(0x19, 0)
def hush():
    ask(0x16, 0)
def loudness(share):  # 0 to 1
    global LOUDNESS
    if int(share * 30) != LOUDNESS:
        LOUDNESS = int(share * 30)
        ask(0x06, LOUDNESS)` },
  // ---- movement and power ----
  servo: { from: ["machine:PWM"], code: (_, __, all) => r`arms = [PWM(Pin(n), freq=50) for n in (${all.map((p) => p("SIG")).join(", ")}${all.length === 1 ? "," : ""})]
def swing(deg, i=0):  # 0 to 180
    arms[i].duty_ns(int(500000 + min(180, max(0, deg)) / 180 * 1900000))` },
  irout: { from: ["machine:PWM"], code: (p) => r`ir_out = PWM(Pin(${p("SIG")}), freq=38000, duty_u16=0)
def beam(times):  # flashes an infrared light on and off, for so many millionths of a second each
    end = time.ticks_us()
    for i, us in enumerate(times):
        ir_out.duty_u16(0 if i % 2 else 22000)
        end = time.ticks_add(end, us)
        while time.ticks_diff(end, time.ticks_us()) > 0:
            pass
    ir_out.duty_u16(0)` },
  lora: { bus: "spi", code: (p) => r`MHZ = 868.1  # for Europe. Make it 915.0 in the Americas
lora_cs, lora_rst = Pin(${p("CS")}, Pin.OUT, value=1), Pin(${p("RST")}, Pin.OUT, value=0)
def reg(a, v=None):  # reads or writes one of the radio's settings
    lora_cs.value(0)
    if v is None:
        spi.write(bytes((a,)))
        v = spi.read(1)[0]
    else:
        spi.write(bytes((a | 0x80, v)))
    lora_cs.value(1)
    return v
time.sleep_ms(10)
lora_rst.value(1)
time.sleep_ms(10)
steps = int(MHZ * 1000000 / 61.03515625)
for a, v in ((0x01, 0x80), (0x06, steps >> 16), (0x07, steps >> 8 & 255), (0x08, steps & 255), (0x09, 0x8C), (0x0E, 0), (0x0F, 0), (0x1D, 0x72), (0x1E, 0xA4), (0x26, 0x04), (0x01, 0x85)):
    reg(a, v)
def send(words):  # takes about a third of a second, and goes a kilometre or more in the open
    data = words.encode()[:60]
    reg(0x01, 0x81)
    reg(0x0D, 0)
    for b in data:
        reg(0x00, b)
    reg(0x22, len(data))
    reg(0x12, 255)
    reg(0x01, 0x83)
    for _ in range(300):
        if reg(0x12) & 8:
            break
        time.sleep_ms(10)
    reg(0x12, 255)
    reg(0x01, 0x85)
came_in = ""
def inbox():  # the newest message from the other one
    global came_in
    flags = reg(0x12)
    if flags & 0x40:
        reg(0x12, 255)
        if not flags & 0x20:
            reg(0x0D, reg(0x10))
            try:
                came_in = bytes(reg(0x00) for _ in range(reg(0x13))).decode()
            except UnicodeError:
                pass
    return came_in` },
  vibe: { code: (p) => r`shaker = ${pin(p("IN"))}
def buzz(on):
    shaker.value(1 if on else 0)` },
  motor: { code: (p) => r`turner = ${pin(p("IN"))}
def spin(on):
    turner.value(1 if on else 0)` },
  pump: { code: (p) => r`load = ${pin(p("IN"))}
def power(on):
    load.value(1 if on else 0)` },
  laser: { code: (p) => r`dot_of_light = ${pin(p("SIG"))}
def glow(share):
    dot_of_light.value(1 if share > 0.5 else 0)` },
  plug: { from: ["requests"], wifi: true, code: () => r`PLUG = "192.168.1.50"  # the plug's address on your Wi-Fi: its own app shows it
plugged = None
def plug(on):  # asks the plug over Wi-Fi. This is how a Shelly plug listens
    global plugged
    if on != plugged and online():
        try:
            requests.get("http://%s/rpc/Switch.Set?id=0&on=%s" % (PLUG, "true" if on else "false"), timeout=3).close()
            plugged = on
        except OSError:
            pass` },
  clockchip: { bus: "i2c", code: () => r`def two(b):
    return (b >> 4) * 10 + (b & 15)
def tick():
    d = i2c.readfrom_mem(0x68, 0x00, 7)
    return two(d[2] & 63), two(d[1]), two(d[0] & 127), d[3] & 7, two(d[4]), two(d[5] & 31)
def now():  # hour, minute, second, day of the week from Monday as 1, day, month
    return slowly("tick", 200, tick, (0, 0, 0, 1, 1, 1))
def set_clock(year, month, day, weekday, hour, minute):  # type this once in Thonny to put it right
    i2c.writeto_mem(0x68, 0x00, bytes(v // 10 << 4 | v % 10 for v in (0, minute, hour, weekday, day, month, year % 100)))` },
};
for (const [id, same] of [["pir2", "pir"], ["radar", "pir"], ["lock", "pump"], ["relay", "pump"], ["fan", "motor"]]) DRIVERS[id] = DRIVERS[same];

/** Reads a pin's level. The XIAOs see 1 V at most unless they're told, and even then they're only straight up to about 2.5 V. */
const ANALOG = (pico: boolean) => (pico ? r`def analog(n):  # a way to read a pin: 0 to 1 is 0 to 3.3 V
    a = ADC(Pin(n))
    return lambda: a.read_u16() / 65535` : r`def analog(n):  # a way to read a pin: 0 to 1 is 0 to 3.3 V
    a = ADC(Pin(n), atten=ADC.ATTN_11DB)
    return lambda: a.read_uv() / 3300000`);
/** What it is to the computer it's plugged into: a keyboard, a mouse, volume keys, a MIDI instrument, or a few of them at once. Each is a small package of its own, and they have to start together. */
const PLUGS: { calls: string[]; pack: string; from: string; name: string; make: string; as: string; code: string }[] = [
  { calls: ["tap", "hold"], pack: "usb-device-keyboard", from: "usb.device.keyboard import KeyboardInterface, KeyCode", name: "board", make: "KeyboardInterface()", as: "a keyboard", code: r`SHORT = {"CTRL": "LEFT_CTRL", "SHIFT": "LEFT_SHIFT", "ALT": "LEFT_ALT", "CMD": "LEFT_UI", "WIN": "LEFT_UI"}
def code_of(name):
    return getattr(KeyCode, SHORT.get(name, "N" + name if name in "0123456789" else name))
down = ""
def hold(names):  # these keys are down now, like "CTRL+C" or "LEFT+SPACE". An empty one lets go of them all
    global down
    if names != down and board.is_open():
        down = names
        board.send_keys([code_of(n) for n in names.split("+")] if names else [])
def tap(names):  # down and up again
    hold(names)
    time.sleep_ms(20)
    hold("")` },
  { calls: ["point", "click"], pack: "usb-device-mouse", from: "usb.device.mouse import MouseInterface", name: "mouse", make: "MouseInterface()", as: "a mouse", code: r`over_x, over_y, holding = 0, 0, False
def point(x, y):  # moves the pointer so many dots across and down. Parts of a dot add up
    global over_x, over_y
    over_x, over_y = over_x + x, over_y + y
    dots_x, dots_y = max(-127, min(127, int(over_x))), max(-127, min(127, int(over_y)))
    if (dots_x or dots_y) and mouse.is_open():
        over_x, over_y = over_x - dots_x, over_y - dots_y
        mouse.move_by(dots_x, dots_y)
def click(on):  # the left button, down or up
    global holding
    if on != holding and mouse.is_open():
        holding = on
        mouse.click_left(on)` },
  { calls: ["media"], pack: "usb-device-hid", from: "usb.device.hid import HIDInterface", name: "tunes", make: r`HIDInterface(b"\x05\x0c\x09\x01\xa1\x01\x15\x00\x26\xff\x03\x19\x00\x2a\xff\x03\x75\x10\x95\x01\x81\x00\xc0", interface_str="Volume keys")`, as: "volume keys", code: r`TUNES = {"LOUDER": 0xE9, "QUIETER": 0xEA, "MUTE": 0xE2, "PLAY": 0xCD, "NEXT": 0xB5, "BACK": 0xB6}
def media(name):  # the keys beside the volume on a big keyboard
    if tunes.is_open():
        tunes.send_report(bytes((TUNES[name], 0)))
        tunes.send_report(b"\x00\x00")` },
  { calls: ["note", "control"], pack: "usb-device-midi", from: "usb.device.midi import MIDIInterface", name: "midi", make: "MIDIInterface()", as: "a MIDI instrument", code: r`def note(n, on):  # 60 is middle C
    if midi.is_open():
        (midi.note_on if on else midi.note_off)(0, n)
def control(n, share):  # a slider in your music program, 0 to 1
    if midi.is_open():
        midi.control_change(0, n, int(127 * share))` },
];
const spoken = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
/** The packages it needs to be a keyboard, a mouse and so on. */
export const packsFor = (code: string) => PLUGS.filter((p) => p.calls.some((f) => new RegExp(`\\b${f}\\(`).test(code))).map((p) => p.pack);
const asUSB = (code: string): string => { const packs = packsFor(code), on = PLUGS.filter((p) => packs.includes(p.pack)); return `import usb.device  # in Thonny: Tools, Manage packages, and install ${spoken(packs)}
${on.map((p) => `from ${p.from}\n`).join("")}${on.map((p) => `${p.name} = ${p.make}\n`).join("")}usb.device.get().init(${on.map((p) => p.name).join(", ")}, builtin_driver=True)  # ${spoken(on.map((p) => p.as))}, and Thonny can still see it
${on.map((p) => p.code).join("\n")}`; };
const KEEP = r`def keep(name, value):  # remembers it when the power's off
    try:
        with open(name + ".json", "w") as f:
            f.write(json.dumps(value))
    except OSError:
        pass
def kept(name, start):
    try:
        with open(name + ".json") as f:
            return json.loads(f.read())
    except (OSError, ValueError):
        return start`;
/** Things a program may call that no part gives: the net, the phone, the file it writes to. */
const NET = (naps: boolean) => r`WIFI, SECRET = "your network", "its password"
net = network.WLAN(network.STA_IF)
net.active(True)
def online():  # joins by itself, and tries again whenever it drops
    if not net.isconnected() and net.status() != network.STAT_CONNECTING:
        try:
            net.active(True)
            net.connect(WIFI, SECRET)
        except OSError:
            pass
${naps ? "    for _ in range(40):  # it dozes in between, so it has to join again each time\n        if net.isconnected():\n            break\n        time.sleep_ms(200)\n" : ""}    return net.isconnected()`;
const TELL = r`TOPIC = "choose-a-long-secret-name"  # put the free ntfy app on your phone and join this same name
post = []
def tell(words):
    post.append(words)
    del post[:-5]
def deliver():  # a message waits here until the Wi-Fi is there to take it
    if post and online():
        try:
            requests.post("https://ntfy.sh/" + TOPIC, data=post[0], timeout=5).close()
            post.pop(0)
        except OSError:
            pass`;
const SEND = r`def send(words):  # to the other one, which joins the same name
    post.append(words)
    sent.append(words)
    del sent[:-5]`;
const INBOX = (own: boolean) => r`since, came_in, sent = "latest", "", []
def fetch():
    global since, came_in
    if not online():
        raise OSError
    r = requests.get("https://ntfy.sh/%s/json?poll=1&since=%s" % (TOPIC, since), timeout=5)
    for line in r.text.split("\n"):
        m = json.loads(line) if line else {}
        if m.get("event") == "message":
            since = m["id"]
            ${own ? `if m["message"] in sent:  # its own
                sent.remove(m["message"])
            else:
                came_in = m["message"]` : 'came_in = m["message"]'}
    r.close()
    return came_in
def inbox():  # the newest message, looked for every ten seconds
    return slowly("fetch", 10000, fetch, "")`;
const MAIL = r`def mail():  # a new message, once. After that it's empty till the next one
    global came_in
    inbox()
    words, came_in = came_in, ""
    return words`;
const PAGE = (host: string) => r`network.hostname("${host}")  # look at it from a phone or a computer on the same Wi-Fi: http://${host}.local
door = socket.socket()
door.bind(("", 80))
door.listen(2)
door.setblocking(False)
words_now = ""
def page(words):
    global words_now
    words_now = words
def answer():  # shows the page to anybody who has knocked. It looks again every five seconds
    if not online():
        return
    try:
        guest, _ = door.accept()
    except OSError:
        return
    try:
        guest.settimeout(1)
        guest.recv(400)
        guest.send("HTTP/1.0 200 OK\r\nContent-Type: text/html\r\n\r\n<meta charset=utf-8><meta name=viewport content='width=device-width'><meta http-equiv=refresh content=5><body style='font:26px sans-serif;margin:2em'>" + words_now)
    except OSError:
        pass
    guest.close()`;
const LOG = r`def log(words):  # a line in log.csv on the chip itself. Open it over USB with Thonny
    try:
        with open("log.csv", "a") as f:
            f.write("%d,%s\n" % (time.ticks_ms() // 1000, words))
    except OSError:
        pass  # it's full`;
const WEBTIME = r`HOURS = 0  # your clock in winter, hours ahead of London
SUMMER = "europe"  # when your clocks change: "europe", "america", or "" for never
def summer(month, day, hour, weekday):  # London's winter date and time, with Monday as 0
    sunday = day - (weekday + 1) % 7  # the last one there was
    if weekday == 6 and hour < (1 if SUMMER == "europe" else 2 - HOURS if month == 3 else 1 - HOURS):
        sunday -= 7  # it's today, but not yet
    if SUMMER == "europe":  # from the last Sunday in March to the last in October
        return 3 < month < 10 or month == 3 and sunday > 24 or month == 10 and sunday < 25
    if SUMMER == "america":  # from the second Sunday in March to the first in November
        return 3 < month < 11 or month == 3 and sunday > 7 or month == 11 and sunday < 1
    return False
set_at = None
def now():  # hour, minute, second, day of the week from Monday as 1, day, month
    global set_at
    if (set_at is None or time.ticks_diff(time.ticks_ms(), set_at) > 40000000) and online():
        try:
            ntptime.settime()
            set_at = time.ticks_ms()
        except OSError:
            pass
    y, month, day, hour, minute, second, weekday, _ = time.localtime()
    ahead = HOURS + (1 if summer(month, day, hour, weekday) else 0)
    y, month, day, hour, minute, second, weekday, _ = time.localtime(time.time() + int(ahead * 3600))
    return hour, minute, second, weekday + 1, day, month`;
const SLOWLY = r`readings = {}
def slowly(name, every, read, blank):  # asks a part at most this often, and keeps its last answer if a wire drops out
    at, value = readings.get(name, (None, blank))
    if at is None or time.ticks_diff(time.ticks_ms(), at) >= every:
        try:
            value = read()
        except OSError:
            pass
        readings[name] = (time.ticks_ms(), value)
    return value`;

const DRUMS = r`def struck(secs, how):  # makes one drum, sample by sample, when it's switched on
    return array.array("h", [int(LOUDNESS * 700 * how(i / 16000)) for i in range(int(secs * 16000))])
DRUMS = (struck(0.22, lambda s: math.exp(-s * 16) * math.sin(2 * math.pi * (55 * s + 5 * (1 - math.exp(-s * 30))))),
         struck(0.14, lambda s: math.exp(-s * 26) * (random.random() * 1.6 - 0.8 + 0.4 * math.sin(2 * math.pi * 185 * s))),
         struck(0.05, lambda s: math.exp(-s * 90) * (random.random() * 1.6 - 0.8)),
         struck(0.2, lambda s: math.exp(-s * 18) * (0.5 * math.sin(2 * math.pi * 562 * s) + 0.5 * math.sin(2 * math.pi * 845 * s))))
def hit(n):  # 0 boom, 1 snap, 2 tick, 3 ping
    global drum
    voice[4], drum = 0, DRUMS[n]`;

/** The whole program for the chip, ready to save as main.py. */
export function firmware(p: Plan, prog: Program, o: { about: string; /** Lights never go past this, 0 to 1. */ most?: number } = { about: "" }): string {
  const chip = p.chip; if (!chip) return ""; const num = (x: string) => chip.num(x), says = prog.code, calls = (f: string) => new RegExp(`\\b${f}\\(`).test(says), names = new Set<string>(["Pin"]), mods = new Set<string>(["math", "random", "time"]), parts: string[] = []; let i2c = false, spi = false; const lora = p.got.some((g) => g.use.m.id === "lora"), gets = calls("inbox") || calls("mail"), post = calls("tell") || (!lora && (calls("send") || gets)); let wifi = post || calls("page") || calls("plug") || (calls("now") && !p.got.some((g) => g.use.m.id === "clockchip"));
  const taken = new Set([...p.got.flatMap((g) => Object.values(g.pins)), ...p.lit.map((l) => l.pin), ...p.leds.map((l) => l.pin)]), spare = () => { const x = chip.pool.free.find((f) => !taken.has(f)) ?? chip.pool.free[0]; taken.add(x); return x; };
  const buttons = p.got.filter((g) => g.use.m.volts[0] === 0 && g.use.m.pins.length && g.use.m.pins.every(([, w]) => w === "in")), presses = buttons.filter((g) => g.use.m.gives.includes("press")), ends = presses.flatMap((g) => g.use.m.pins.map(([pad]) => num(g.pins[pad]))); if (presses.length) parts.push(r`buttons = [Pin(n, Pin.IN, Pin.PULL_UP) for n in (${ends.join(", ")}${ends.length === 1 ? "," : ""})]  # ${presses.map((g) => g.use.as.toLowerCase()).join(", ")}
def pressed(i=0):
    return buttons[i].value() == 0`);
  for (const g of buttons.filter((x) => !x.use.m.gives.includes("press"))) { const id = g.use.m.id; parts.push(id === "reed" ? r`gate = Pin(${num(g.pins.SIG)}, Pin.IN, Pin.PULL_UP)
def opened():  # the magnet keeps it shut
    return gate.value() == 1` : id === "float" ? r`bobber = Pin(${num(g.pins.SIG)}, Pin.IN, Pin.PULL_UP)
def full():
    return bobber.value() == 0` : id === "vane" ? r`gusts = []
cups = Pin(${num(g.pins.SIG)}, Pin.IN, Pin.PULL_UP)
def gust(_):
    gusts.append(time.ticks_ms())
    del gusts[:-9]
cups.irq(gust, Pin.IRQ_FALLING)
def wind():  # metres a second: 2.4 km/h for one click a second
    if len(gusts) < 2 or time.ticks_diff(time.ticks_ms(), gusts[-1]) > 3000:
        return 0
    return (len(gusts) - 1) * 1000 / max(1, time.ticks_diff(gusts[-1], gusts[0])) * 0.667` : r`ball = Pin(${num(g.pins.SIG)}, Pin.IN, Pin.PULL_UP)
def push():  # the ball lets go when it's shaken or tipped
    return 3 if ball.value() else 1`); }
  const seen = new Set<string>(); for (const g of p.got) { const d = DRIVERS[g.use.m.id]; if (!d || seen.has(g.use.m.id)) continue; seen.add(g.use.m.id); if (d.bus === "i2c") i2c = true; if (d.bus === "spi") spi = true; if (d.wifi) wifi = true; const pinsOf = (x: Got): Pins => (pad) => (pad === "spare" ? num(spare()) : num(x.pins[pad])), text = d.code(pinsOf(g), g, p.got.filter((x) => x.use.m.id === g.use.m.id).map(pinsOf)); for (const f of d.from ?? []) { const [m, n] = f.split(":"); if (n) names.add(n); else mods.add(m); } if (text.includes("UART(")) names.add("UART"); parts.push(g.use.m.id !== "speaker" ? text : `${prog.nums.some(([n]) => n === "VOICE") ? "" : "VOICE = (1,)  # one clean wave. More numbers add overtones: twice as high, three times and so on\n"}${text}${calls("hit") ? `\n${DRUMS}` : ""}`); }
  if (p.lit.length) { mods.add("neopixel"); const n = p.lit.reduce((s, l) => s + l.l.n, 0), many = p.lit.length > 1; parts.push(r`MOST = ${o.most ?? 1}  # the brightest they ever go, 0 to 1. It saves the battery and your eyes
${many ? `strips = [neopixel.NeoPixel(Pin(p), n) for p, n in (${p.lit.map((l) => `(${num(l.pin)}, ${l.l.n})`).join(", ")})]` : `strip = neopixel.NeoPixel(Pin(${num(p.lit[0].pin)}), ${n})`}
def dot(i, c):${many ? `
    for strip in strips:
        if i < len(strip):
            break
        i -= len(strip)` : ""}
    strip[i] = (int(c[0] * MOST), int(c[1] * MOST), int(c[2] * MOST))
def show():
${many ? "    for strip in strips:\n        strip.write()" : "    strip.write()"}`); }
  if (p.leds.length) { names.add("PWM"); parts.push(r`leds = [PWM(Pin(n), freq=1000, duty_u16=0) for n in (${p.leds.map((l) => num(l.pin)).join(", ")}${p.leds.length === 1 ? "," : ""})]  # ${p.leds.map((l) => `${l.l.as.toLowerCase()}, ${TINTS[l.l.tint].name}`).join("; ")}
def dot(i, c):  # each LED has one colour, so only how bright matters. Squared, because eyes see small steps in the dark
    leds[i].duty_u16(max(c) * max(c) * 65535 // 65025)
def show():
    pass`); }
  if (post) { mods.add("requests"); parts.push(TELL); if (!lora && gets) { mods.add("json"); parts.push(INBOX(calls("send"))); } if (!lora && calls("send")) parts.push(gets ? SEND : SEND.replace(/\n    sent\.append.*\n.*$/, "")); } if (calls("mail")) parts.push(MAIL); if (packsFor(prog.code).length) parts.push(asUSB(prog.code)); if (calls("keep") || calls("kept")) { mods.add("json"); parts.push(KEEP); } if (calls("page")) { mods.add("socket"); parts.push(PAGE(prog.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"))); } if (calls("log")) parts.push(LOG); if (calls("now") && !seen.has("clockchip")) { mods.add("ntptime"); parts.push(WEBTIME); }
  if (i2c) { names.add("I2C"); parts.unshift(`i2c = I2C(0, sda=Pin(${num(chip.pool.sda!)}), scl=Pin(${num(chip.pool.scl!)}), freq=100000)`); } if (spi) { names.add("SPI"); parts.unshift(`spi = SPI(${chip.id === "pico" ? 0 : 1}, baudrate=20000000, sck=Pin(${num(chip.pool.sck!)}), mosi=Pin(${num(chip.pool.mosi!)}), miso=Pin(${num(chip.pool.miso!)}))`); } if (parts.some((x) => x.includes("analog("))) { names.add("ADC"); parts.unshift(ANALOG(chip.id === "pico")); } if (parts.some((x) => x.includes("slowly("))) parts.unshift(SLOWLY); const naps = !!prog.doze, off = !!prog.deep && !!chip.off, /* asleep it can't dim, so it stays awake while a single LED is lit */ dark = p.leds.length ? " and not any(one.duty_u16() for one in leds)" : ""; if (off) mods.add("json"); if (wifi) { mods.add("network"); parts.unshift(NET(naps)); }
  const order = ["array", "framebuf", "json", "machine", "math", "micropython", "neopixel", "network", "random", "requests", "socket", "struct", "time"], body = `${parts.join("\n")}\n${says}${naps ? "\nmachine.lightsleep(" : ""}${off ? "\njson.loads(" : ""}\ntime.ticks_ms()`, need = [...mods, ...(naps ? ["machine"] : [])].filter((m) => new RegExp(`\\b${m}\\.`).test(body)).sort((a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b)), wires = [...p.got.flatMap((g) => g.use.m.pins.map(([pad]) => [g.pins[pad], `${g.use.m.name}, ${pad}`] as const)), ...p.lit.map((l) => [l.pin, `${l.l.module.name}, data in, through ${l.up ? "the level shifter and " : ""}330 Ω`] as const), ...p.leds.map((l) => [l.pin, `${l.l.as}: ${l.l.n} × ${TINTS[l.l.tint].name} LED${l.far ? ", through the transistor switch" : ""}`] as const)], gathered = [...new Set(wires.map((w) => w[0]))].map((x) => `# ${x.padEnd(6)} ${wires.filter((w) => w[0] === x).map((w) => w[1]).join("; ")}`);
  return `# ${prog.title}${o.about ? `. ${o.about}` : ""}
# Runs on ${chip.name} with MicroPython. Save it on the board as main.py with Thonny, and it starts by itself.
#
${gathered.join("\n")}
import ${need.join(", ")}
from machine import ${[...names].filter((n) => n === "Pin" || new RegExp(`\\b${n}\\(`).test(body)).sort().join(", ")}

# ---- numbers to change ----
${numbers(prog.nums)}

# ---- the parts, and how to talk to them ----
${parts.join("\n\n")}

# ---- what it does ----
# The Bench ran exactly these lines in its simulator.
${says}

# ---- round and round ----
${off ? `memory = machine.RTC()  # it switches itself off between looks. This scrap of memory stays on
def run():
${prog.deep!.length ? `    global ${prog.deep!.join(", ")}\n` : ""}    t = 0
    if memory.memory():
        [${["t", ...prog.deep!].join(", ")}] = json.loads(memory.memory())
    else:
        time.sleep(4)  # time to press Stop in Thonny. Once it's off, the USB lead goes quiet
    while True:
        began = time.ticks_ms()
        wait = step(t) or ${prog.every}
${post ? "        deliver()\n" : ""}${seen.has("player") ? "        pass_on()\n" : ""}        left = max(1, wait - time.ticks_diff(time.ticks_ms(), began))
        if wait > 20000${dark}:
            memory.memory(json.dumps([${["t + wait", ...prog.deep!].join(", ")}]))
            machine.deepsleep(left)  # it wakes at the top of this program
        time.sleep_ms(left)
        t += time.ticks_diff(time.ticks_ms(), began)
run()
` : `def run():
${naps ? "    time.sleep(4)  # time to press Stop in Thonny. Once it dozes, the USB lead goes quiet\n" : ""}    t, before = 0, time.ticks_ms()
    while True:
        began = time.ticks_ms()
        t += time.ticks_diff(began, before)
        before = began
        ${naps ? "wait = " : ""}step(t)${naps ? ` or ${prog.every}` : ""}
${post ? "        deliver()\n" : ""}${seen.has("player") ? "        pass_on()\n" : ""}${calls("page") ? "        answer()\n" : ""}${naps ? `        wait = max(1, wait - time.ticks_diff(time.ticks_ms(), began))
        (machine.lightsleep if wait > 200${dark} else time.sleep_ms)(wait)  # a long wait is a doze, on a hundredth of the current` : `        time.sleep_ms(max(1, ${prog.every} - time.ticks_diff(time.ticks_ms(), began)))`}
run()
`}`;
}
