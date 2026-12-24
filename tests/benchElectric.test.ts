// The electronics kit: every part wired right on every kind of power, the chip and the simulator running the same program to the same end, each sensor's sums against its maker's own example, and the lab's sums against published answers.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { checkBoard } from "../src/bench/lab/board";
import { settle, type Set } from "../src/bench/machine/family";
import type { Machine } from "../src/bench/machine/model";
import { euler, times, unturned, type Engine, type Vec } from "../src/bench/sim/engine";
import { beamed, bright, CHIPS, DB, eaten, far, firmware, heard, lights, LOOK, lumens, ohmsUp, plan, program, reaches, readable, reading, rehearse, ring, SHELF, Stage, STRIP, use, WHEN, type Feed, type Plan, type Use, works } from "../src/bench/things/electric";
import { onPi } from "../src/bench/things/electric-pi";
import { ELECTRIC } from "../src/bench/things/recipes/electric";
import { make } from "../src/bench/things/thing";
import { tools } from "./machineKit";
vi.setConfig({ testTimeout: 90000 }); // the machine is shared, and slow when it is busy
let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
const LOOKS = { color: "#ece5cf", accent: "#ff501d", label: "TEST" }, { ONLY } = process.env, /* recipes that aren't in the list yet, by file name */ more = await Promise.all((process.env.TRY ?? "").split(",").filter(Boolean).map(async (f) => ((await import(`../src/bench/things/recipes/${f}.ts`)) as Record<string, (typeof ELECTRIC)[number]>)[f])), LIST = [...ELECTRIC.filter((t) => !ONLY || new RegExp(ONLY).test(t.id)), ...more];
const wrongIn = (p: Plan) => { const k = make("x", "X", LOOKS); p.draw(k); return { comps: k.m.comps, bad: checkBoard(k.m.comps as never, { awg: p.wiring.awg }).filter((x) => !x.ok).map((x) => `${x.id}: ${x.says}`) }; };

describe("the shelf", () => {
  it("has at least sixty things people really buy, each with a size, a price and words to search for", () => { const all = Object.values(SHELF); expect(all.length).toBeGreaterThanOrEqual(60); for (const m of all) { expect(m.name.length, m.id).toBeGreaterThan(3); expect(m.price, m.id).toBeGreaterThan(0); expect(m.buy.bits.length, m.id).toBeGreaterThan(0); expect(m.volts[1], m.id).toBeGreaterThanOrEqual(m.volts[0]); expect(m.ma[1], m.id).toBeGreaterThanOrEqual(m.ma[0]); } });
  it("wires every one of them safely, on a charger, a cell and ordinary batteries", () => {
    const wrong: string[] = []; for (const m of Object.values(SHELF)) for (const feed of ["usb", "cell", "aa"] as Feed[]) { const p = plan({ uses: [use(m.id)], feed, ...(/^(camera|hdmi)/.test(m.id) ? { can: ["linux"] } : {}) }); if (feed !== "usb" && /^(camera|hdmi)/.test(m.id)) continue; if (/came closest/.test(p.why)) { wrong.push(`${m.id} on ${feed}: ${p.why}`); continue; } wrong.push(...wrongIn(p).bad.map((x) => `${m.id} on ${feed}: ${x}`)); }
    expect(wrong).toEqual([]);
  });
  it("never lets the sound board's input go without its 1 kΩ", () => { for (const feed of ["usb", "cell", "aa"] as Feed[]) { const { comps } = wrongIn(plan({ uses: [use("player"), use("button")], feed })), box = comps.find((c) => /DFPlayer/.test(c.value))!, rx = box.pins.find((q) => q.name === "RX")!.net, on = comps.filter((c) => c !== box && c.pins.some((q) => q.net === rx)); expect(on.map((c) => c.value)).toEqual(["1 kΩ"]); } });
  it("gives no pin to two parts", () => { const wrong: string[] = []; const sets: string[][] = [["oled13", "bme280", "button", "ear", "beeper"], ["tft", "scd40", "knob", "beeper"], ["keypad", "oled", "beeper"], ["tft", "stick", "arcade", "beeper", "ldr"], ["paper", "soil"], ["player", "pir", "light"], ["gps", "lora", "oled"], ["knob", "digits", "clockchip", "beeper", "button"]]; for (const s of sets) for (const feed of ["usb", "cell"] as Feed[]) { const p = plan({ uses: s.map((id, i) => use(id, `${id} ${i}`)), lights: [ring(12)], feed }), own = p.got.flatMap((g) => g.use.m.pins.filter(([, w]) => !["sda", "scl", "sck", "mosi", "miso", "bclk", "ws"].includes(w)).map(([pad]) => g.pins[pad].replace(/^A(\d)$/, "D$1"))).concat(p.lit.map((l) => l.pin)), bus = new Set(p.got.flatMap((g) => g.use.m.pins.filter(([, w]) => ["sda", "scl", "sck", "mosi", "miso"].includes(w)).map(([pad]) => g.pins[pad]))); if (/came closest/.test(p.why)) wrong.push(`${s} on ${feed}: ${p.why}`); if (new Set(own).size !== own.length || own.some((x) => bus.has(x) || x === "?")) wrong.push(`${s} on ${feed}: ${own} and ${[...bus]}`); wrong.push(...wrongIn(p).bad.map((x) => `${s} on ${feed}: ${x}`)); } expect(wrong).toEqual([]); });
  it("picks a computer it can justify", () => { const pick = (ids: string[], feed: Feed, more = {}) => plan({ uses: ids.map((i) => use(i)), feed, ...more }); expect(pick(["bme280", "oled"], "usb").chip!.id).toBe("c3"); expect(pick(["bme280", "oled"], "aa").chip!.id).toBe("pico"); expect(pick(["button"], "usb", { can: ["usb"] }).chip!.id).toBe("pico"); expect(pick(["camera"], "usb", { can: ["camera"] }).chip!.id).toBe("zero"); expect(plan({ uses: [], leds: [{ tint: "red", n: 2, lamp: "a", as: "Lights" }], feed: "coin", plain: true }).chip).toBeNull(); expect(ohmsUp(151)).toBe(180); expect(Object.keys(CHIPS)).toHaveLength(6); });
});

// ---- the same program, on a make-believe chip in real Python ----
const HARD = String.raw`
import json, math, re, sys, types
class Stop(BaseException): pass
now, reads, sent, pins_used, spots = [0.0], {}, [], {}, []
def pass_(ms):
    assert ms >= 0, ms
    now[0] += ms
class Pin:
    OUT, IN, PULL_UP, PULL_DOWN, IRQ_FALLING, IRQ_RISING = range(6)
    ok = None
    def __init__(self, n, mode=None, pull=None, value=0):
        assert isinstance(n, int) and (Pin.ok is None or n in Pin.ok), "no pin %s" % n
        assert n not in pins_used, "pin %d is used twice" % n
        pins_used[n] = self
        self.n, self.v = n, value
    def value(self, v=None):
        if v is None: return reads.get("pin%d" % self.n, self.v)
        assert v in (0, 1, True, False); self.v = v
    __call__ = value
    def irq(self, handler=None, trigger=0): self.hit = handler
class PWM:
    all = {}
    def __init__(self, pin, freq=1000, duty_u16=0): self.pin, self.duty = pin, 0; PWM.all[pin.n] = self; self.freq(freq); self.duty_u16(duty_u16)
    def freq(self, n): assert isinstance(n, int) and 8 <= n <= 40_000_000, n; self.hz = n
    def duty_u16(self, n=None):
        if n is None: return self.duty
        assert isinstance(n, int) and 0 <= n <= 65535, n; self.duty = n
    def duty_ns(self, n): assert isinstance(n, int) and 500_000 <= n <= 2_500_000, n; self.duty = n
class ADC:
    ATTN_0DB, ATTN_11DB = 0, 3
    def __init__(self, pin, atten=None): self.pin, self.most = pin, None if atten is None else 0.95 if atten == 0 else 3.3; assert Pin.ok is None or 28 in Pin.ok or atten == 3, "this chip sees 1 V at most like that"
    def volts(self): pass_(0.05); v = reads.get("adc", 1.5); return v if not isinstance(v, list) else v.pop(0) if len(v) > 1 else v[0]
    def read_u16(self): assert self.most is None; return int(min(1, self.volts() / 3.3) * 65535)
    def read_uv(self): assert self.most; return int(min(self.volts(), self.most) * 1000) * 1000
class I2C:
    def __init__(self, n, sda=None, scl=None, freq=0): assert n in (0, 1)
    def writeto(self, a, d): sent.append((a, bytes(d)))
    def writeto_mem(self, a, r, d): sent.append((a, bytes([r]) + bytes(d)))
    def readfrom(self, a, n): d = reads["%d" % a] if "soft" not in reads or "%d" % a in reads else [0] * n; assert len(d) >= n; return bytes(d[:n])
    def readfrom_mem(self, a, r, n): d = reads["%d:%d" % (a, r)] if "soft" not in reads or "%d:%d" % (a, r) in reads else [1] * n; assert len(d) >= n, (a, r, n); return bytes(d[:n])
class Off(BaseException): pass
def off(n): assert isinstance(n, int) and n > 0, n; pass_(n); raise Off()
class RTC:
    kept = b""
    def memory(self, b=None):
        if b is None: return RTC.kept
        RTC.kept = b.encode() if isinstance(b, str) else bytes(b); assert len(RTC.kept) <= 2048
class SPI:
    def __init__(self, n, baudrate=0, sck=None, mosi=None, miso=None): self.asked, self.regs, self.off_at = 0, {}, None
    def write(self, d):
        sent.append(("spi", bytes(d[:8])))
        if len(d) == 1: self.asked = d[0]
        if len(d) == 2 and d[0] & 0x80: self.regs[d[0] & 0x7F] = d[1]; self.off_at = now[0] + 370 if tuple(d) == (0x81, 0x83) else self.off_at  # a radio told to send says so when it's done, a third of a second later
    def read(self, n):
        if "spi" not in reads: return bytes([(8 if self.off_at is not None and now[0] >= self.off_at else 0) if self.asked == 0x12 else self.regs.get(self.asked, 0)] * n)
        d = reads["spi"]; return bytes(d.pop(0) if d and isinstance(d[0], list) else d[:n])
class UART:
    def __init__(self, n, baud, rx=None, tx=None): assert n in (1, 2)
    def read(self): return bytes(reads["uart"]) if "uart" in reads else None
    def write(self, d): sent.append(("uart", bytes(d)))
class FrameBuffer:
    def __init__(self, buf, w, h, f): self.w, self.h, self.boxes = w, h, []; need = {0: w * h // 8, 1: w * h // 2, 2: w * h // 8}[f]; assert len(buf) == need, (len(buf), need)
    def fill(self, c): self.boxes = []
    def text(self, s, x, y, c=1):
        assert isinstance(s, str); assert self.w == 32 or 0 <= x and x + 8 * len(s) <= self.w and 0 <= y and y + 8 <= self.h, ("off the screen", s, x, y, self.w, self.h); self.boxes.append((s, x, y, 8 * len(s), 8))
    def pixel(self, x, y, c=None): return 1
    def rect(self, x, y, w, h, c, f=False): assert x >= 0 and y >= 0 and x + w <= self.w and y + h <= self.h
    def fill_rect(self, x, y, w, h, c): assert all(isinstance(v, int) for v in (x, y, w, h)), (x, y, w, h); assert x >= 0 and y >= 0 and x + w <= self.w and y + h <= self.h, ("off the screen", x, y, w, h, self.w, self.h)
    def hline(self, x, y, w, c): self.fill_rect(x, y, w, 1, c)
    def vline(self, x, y, h, c): self.fill_rect(x, y, 1, h, c)
class NeoPixel:
    all = []
    def __init__(self, pin, n): self.c, self.out = [(0, 0, 0)] * n, [(0, 0, 0)] * n; NeoPixel.all.append(self)
    def __len__(self): return len(self.c)
    def __setitem__(self, i, c): assert len(c) == 3 and all(isinstance(v, int) and 0 <= v <= 255 for v in c), c; assert 0 <= i < len(self.c); self.c[i] = tuple(c)
    def write(self): self.out = list(self.c)
class WLAN:
    def __init__(self, n): self.on = False
    def active(self, v): pass
    def isconnected(self): return self.on
    def status(self): return 0
    def connect(self, a, b): self.on = True
class Reply:
    status_code = 200
    def close(self): pass
    text = '{"id":"a1","event":"message","message":"hello"}\n'
class Guest:
    def settimeout(self, n): pass
    def recv(self, n): return b""
    def send(self, s): sent.append(("web", s))
    def close(self): pass
class Door:
    n = 0
    def bind(self, a): pass
    def listen(self, n): pass
    def setblocking(self, v): pass
    def accept(self):
        Door.n += 1
        if Door.n % 7: raise OSError(11)
        return Guest(), None
class I2S:
    TX, RX, MONO, STEREO = range(4)
    def __init__(self, n, **k): assert k["rate"] > 0; self.soon = None
    def irq(self, f): self.soon = f
    def write(self, b):
        assert len(b) % 2 == 0
        if not self.soon: pass_(1000 * len(b) / 2 / 16000)
        return len(b)
    def readinto(self, b): pass_(1000 * len(b) / 4 / 16000); return len(b)
class Board:
    all = []
    def __init__(self): self.did = []; Board.all.append(self)
    def is_open(self): return True
    def send_keys(self, l): assert all(isinstance(k, int) for k in l); self.did.append(l); return True
    def note_on(self, c, n, v=64): assert 0 <= n < 128; self.did.append((144, n))
    def note_off(self, c, n, v=64): assert 0 <= n < 128; self.did.append((128, n))
    def control_change(self, c, n, v): assert 0 <= v < 128 and isinstance(v, int); self.did.append((176, n, v))
class Mouse:
    def is_open(self): return True
    def move_by(self, x, y): assert all(isinstance(v, int) and -127 <= v <= 127 for v in (x, y)), (x, y)
    def click_left(self, on=True): assert on is True or on is False, on
class Hid:
    def __init__(self, d, **k):  # reads what it says it is, the way a computer does: how many bits it sends, and every bracket shut
        i, self.bits, deep, size, count = 0, 0, 0, 0, 0
        while i < len(d):
            n = (0, 1, 2, 4)[d[i] & 3]; v, item = int.from_bytes(d[i + 1:i + 1 + n], "little"), d[i] & 0xFC; i += 1 + n
            if item == 0x74: size = v
            elif item == 0x94: count = v
            elif item == 0x80: self.bits += size * count
            elif item == 0xA0: deep += 1
            elif item == 0xC0: deep -= 1
        assert i == len(d) and deep == 0 and self.bits, "a computer would not make sense of that"
    def is_open(self): return True
    def send_report(self, d, timeout_ms=100): assert len(d) * 8 == self.bits, (d, self.bits); return True
KeyCode = types.SimpleNamespace(LEFT_CTRL=-1, LEFT_SHIFT=-2, LEFT_ALT=-4, LEFT_UI=-8, RIGHT_CTRL=-16, RIGHT_SHIFT=-32, RIGHT_ALT=-64, RIGHT_UI=-128, ENTER=40, ESCAPE=41, BACKSPACE=42, TAB=43, SPACE=44, MINUS=45, EQUAL=46, OPEN_BRACKET=47, CLOSE_BRACKET=48, BACKSLASH=49, HASH=50, SEMICOLON=51, QUOTE=52, GRAVE=53, COMMA=54, DOT=55, SLASH=56, CAPS_LOCK=57, PRINTSCREEN=70, SCROLL_LOCK=71, PAUSE=72, INSERT=73, RIGHT=79, LEFT=80, DOWN=81, UP=82, HOME=74, END=77, PAGEUP=75, PAGEDOWN=78, DELETE=76, **{chr(65 + i): 4 + i for i in range(26)}, **{"N%d" % ((i + 1) % 10): 30 + i for i in range(10)}, **{"F%d" % (i + 1): 58 + i for i in range(12)})
def mod(name, **k): m = types.ModuleType(name); m.__dict__.update(k); sys.modules[name] = m; return m
clock = dict(ticks_ms=lambda: int(now[0]), ticks_us=lambda: (pass_(0.002), int(now[0] * 1000))[1], ticks_add=lambda a, b: a + b, ticks_diff=lambda a, b: a - b, sleep_ms=pass_, sleep_us=lambda n: pass_(n / 1000), sleep=lambda n: rest(n), monotonic_ns=lambda: int(round(now[0] * 1e6)), strftime=lambda f: "2025-06-17 09:30:05,", time=lambda: int(now[0] / 1000), localtime=lambda s=0: (2025, 6, 17, 9, 30, 5, 1, 168))
MODS = dict(time=mod("time_", **clock), machine=mod("machine", Pin=Pin, PWM=PWM, ADC=ADC, I2C=I2C, SPI=SPI, UART=UART, I2S=I2S, time_pulse_us=lambda p, v, t: reads.get("pulse", 1160), lightsleep=lambda n: (pass_(n), None)[1], deepsleep=off, RTC=RTC), neopixel=mod("neopixel", NeoPixel=NeoPixel), framebuf=mod("framebuf", FrameBuffer=FrameBuffer, MONO_VLSB=0, GS4_HMSB=1, MONO_HLSB=2), network=mod("network", WLAN=WLAN, STA_IF=0, STAT_CONNECTING=1, hostname=lambda n: None), requests=mod("requests", post=lambda u, **k: (sent.append(("post", u, k)), Reply())[1], get=lambda u, **k: (sent.append(("get", u, k)), Reply())[1]), socket=mod("socket_", socket=Door), ntptime=mod("ntptime", settime=lambda: None), onewire=mod("onewire", OneWire=lambda p: p), ds18x20=mod("ds18x20", DS18X20=lambda o: types.SimpleNamespace(scan=lambda: [b"x"], convert_temp=lambda: None, read_temp=lambda r: reads["dallas"] if "dallas" in reads else 20.0)))
class Words:  # what a viper pointer sees: 16 bits without a sign, or 32 with one
    def __init__(self, b, f): self.f, self.m = f, memoryview(b).cast("B").cast(f)
    def __getitem__(self, i): assert 0 <= i < len(self.m), i; return self.m[i]
    def __setitem__(self, i, v): assert 0 <= i < len(self.m), i; self.m[i] = v & 0xFFFF if self.f == "H" else v
def viper(f):
    kinds = [f.__annotations__.get(n) for n in f.__code__.co_varnames[:f.__code__.co_argcount]]
    return lambda *a: f(*[Words(x, "H") if k == "ptr16" else Words(x, "i") if k == "ptr32" else x for x, k in zip(a, kinds)])
MODS["micropython"] = mod("micropython", viper=viper, native=lambda f: f)
usb = mod("usb"); usb.device = mod("usb.device", get=lambda: types.SimpleNamespace(init=lambda *a, builtin_driver=False: [x.is_open() for x in a])); MODS.update({"usb.device": usb, "usb.device.keyboard": mod("usb.device.keyboard", KeyboardInterface=Board, KeyCode=KeyCode), "usb.device.midi": mod("usb.device.midi", MIDIInterface=Board), "usb.device.mouse": mod("usb.device.mouse", MouseInterface=Mouse), "usb.device.hid": mod("usb.device.hid", HIDInterface=Hid)})
# A make-believe Raspberry Pi: its pins, camera, screen, card and phone line, as gpiozero, picamera2, pygame, os and requests show them.
files, disk, beside, stop_after, said_to = [], {}, [], [None], []
def rest(n):
    pass_(round(n * 1000, 6))
    if stop_after[0] is not None:
        stop_after[0] -= 1
        if stop_after[0] < 0: raise Stop
class Wire:
    is_pressed, steps, _value = False, 0, 0
    def __init__(self, *n, **k):
        for x in n: assert isinstance(x, int) and x in Pin.ok, "no pin %s" % x; assert x not in pins_used, "pin %d is used twice" % x; pins_used[x] = self
    @property
    def value(self): return self._value
    @value.setter
    def value(self, v): assert 0 <= v <= 1, v; self._value = v; self.duty = int(v * 65025 + 0.5) * 65535 // 65025
    @property
    def frequency(self): return 100
    @frequency.setter
    def frequency(self, v): assert isinstance(v, int) and v > 0, v
    duty = 0
class Page:  # a sheet of dots, or a word drawn on one
    def __init__(self, size=(1024, 600), *a): assert len(size) == 2 and all(isinstance(v, int) and v > 0 for v in size), size; self.size = size; self.under = (0, 0, 0)
    def get_width(self): return self.size[0]
    def get_height(self): return self.size[1]
    def get_size(self): return self.size
    def get_rect(self, center): return (center[0] - self.size[0] / 2, center[1] - self.size[1] / 2)
    def fill(self, c): assert len(c) == 3; self.under = tuple(c)
    def get_at(self, at): assert all(isinstance(v, int) for v in at) and 0 <= at[0] < self.size[0] and 0 <= at[1] < self.size[1], at; return (*self.under, 255)
    def blit(self, one, at): assert at[0] >= -1 and at[1] >= -1 and at[0] + one.size[0] <= self.size[0] + 1 and at[1] + one.size[1] <= self.size[1] + 1, ("off the screen", at, one.size, self.size); self.under = (0, 0, 0) if one.size == self.size else self.under
    def convert(self): return self
    def set_alpha(self, v): assert isinstance(v, int) and 0 <= v <= 255, v
class Letters:
    def __init__(self, name, tall): assert isinstance(tall, int) and tall > 0; self.tall = tall
    def render(self, words, smooth, ink): assert isinstance(words, str), words; return Page((max(1, int(0.38 * self.tall * len(words))), max(1, int(0.7 * self.tall))))
class Bad(Exception): pass
base = lambda p: p.split("/")[-1]
def loaded(p):
    if base(p) not in files: raise FileNotFoundError(p)
    return Page((2304, 1296))
def box(on, c, r): assert r[0] >= 0 and r[1] >= 0 and r[0] + r[2] <= on.size[0] + 1 and r[1] + r[3] <= on.size[1] + 1, ("off the screen", r)
class Lens:
    going = False
    def create_video_configuration(self, main): assert main["format"] == "BGR888"; return main
    def create_still_configuration(self, main, controls): assert set(controls) <= {"ExposureTime", "AnalogueGain", "AfMode", "LensPosition"} and all(v is not None for v in controls.values()); return main
    def configure(self, c): pass
    def start(self): self.going = True
    def set_controls(self, c): assert self.going
    def switch_mode_and_capture_file(self, how, p): assert self.going; files.append(base(p))
    def capture_file(self, p): assert self.going; files.append(base(p))
    def capture_array(self): assert self.going; return types.SimpleNamespace(shape=(576, 1024, 3), tobytes=lambda: b"\0" * (576 * 1024 * 3))
    def start_recording(self, how, to): assert to.write(b"jpeg") == 4
class Line:
    def __init__(self): self.l = []
    def put(self, x): self.l.append(x)
    def get(self):
        if not self.l: raise Stop
        return self.l.pop(0)
class Helper:
    def __init__(self, target, daemon=False): assert daemon; self.f = target
    def start(self): beside.append(self.f)
class Sheet_(__import__("io").StringIO):
    def __init__(self, p, had=""): super().__init__(); self.p = p; self.write(had)
    def close(self): disk[self.p] = self.getvalue(); super().close()
def opened_(p, mode="r"):
    import io
    if "b" in mode: assert base(p) in files, p; return io.BytesIO(b"jpeg")
    if mode in "wa": return Sheet_(p, disk.get(p, "") if mode == "a" else "")
    if p not in disk: raise FileNotFoundError(p)
    return io.StringIO(disk[p])
def ran(l, **k):
    assert all(isinstance(x, str) for x in l), l; said_to.append(" ".join(l))
    if l[0] == "ffmpeg" and float(l[l.index("-ss") + 1]) < 5400 and base(l[-1]) not in files: files.append(base(l[-1]))
    return types.SimpleNamespace(stdout="", returncode=0)
class Asked:
    def __init__(self, u): self.u = u
    def __enter__(self): return self
    def __exit__(self, *a): pass
    def iter_lines(self): yield b""; yield b'{"event":"open"}'; yield json.dumps(dict(event="message", message="hello")).encode()
    def json(self): return dict(current=dict(temperature_2m=11.4, weather_code=3), daily=dict(temperature_2m_max=[14.0], temperature_2m_min=[7.0], precipitation_probability_max=[30]))
def web(u, data=None, headers={}, **k): assert u.startswith("https://"); assert all(isinstance(v, bytes) or v.isascii() for v in headers.values()), headers; said_to.append(u); assert data is None or isinstance(data, bytes) or data.read(); return Asked(u)
def path_(): return types.SimpleNamespace(join=lambda a, b: a + "/" + b, expanduser=lambda p: p.replace("~", "/home/pi"), exists=lambda p: base(p) in files)
PI = dict(gpiozero=mod("gpiozero", **{n: Wire for n in ("Button", "DigitalInputDevice", "RotaryEncoder", "PWMOutputDevice", "DigitalOutputDevice", "PWMLED")}), picamera2=mod("picamera2", Picamera2=Lens), libcamera=mod("libcamera", controls=types.SimpleNamespace(AfModeEnum=types.SimpleNamespace(Manual=0, Continuous=2))), queue=mod("queue_", Queue=Line), threading=mod("threading_", Thread=Helper, Condition=__import__("threading").Condition), subprocess=mod("subprocess_", run=ran), requests=mod("requests_", get=web, put=web, post=web), http=mod("http_"), os=mod("os_", path=path_(), makedirs=lambda p, exist_ok=False: None, listdir=lambda p: [f for f in files if f != "frame.png"], remove=lambda p: files.remove(base(p))))
PI.update({"picamera2.encoders": mod("picamera2.encoders", MJPEGEncoder=object), "picamera2.outputs": mod("picamera2.outputs", FileOutput=lambda f: f), "http.server": types.SimpleNamespace(server=types.SimpleNamespace(BaseHTTPRequestHandler=object, ThreadingHTTPServer=lambda at, how: types.SimpleNamespace(serve_forever=lambda: None)))})
class Pen_:
    def __init__(self, on): pass
    def text(self, at, words, fill=0, font=None, anchor=""): assert isinstance(words, str) and anchor == "mm" and 0 <= at[1] - font / 2 and at[1] + font / 2 <= 65, ("off the screen", words, at, font)
    def rectangle(self, r, outline=None, fill=None): assert 0 <= r[0] <= r[2] < 128 and 0 <= r[1] <= r[3] < 64, r
class Wired:
    def __enter__(self): return self
    def __exit__(self, *a): pass
    def connect(self, p): pass
    def sendall(self, b): said_to.append(json.loads(b)["command"][1])
class Tune:
    def __init__(self, l): assert all(isinstance(x, str) for x in l), l; said_to.append(l[-1])
    def terminate(self): pass
    def wait(self): pass
PI["subprocess"].Popen = Tune
PI.update(PIL=mod("PIL_", Image=types.SimpleNamespace(new=lambda how, size: Page(size)), ImageDraw=types.SimpleNamespace(Draw=Pen_), ImageFont=types.SimpleNamespace(truetype=lambda name, n: n)), socket=mod("socket_", socket=lambda how: Wired(), AF_UNIX=1))
PI.update({"luma.core.interface.serial": mod("luma_i2c", i2c=lambda port, address: address), "luma.oled.device": mod("luma_oled", **{n: lambda bus: types.SimpleNamespace(display=lambda sheet: None) for n in ("sh1106", "ssd1306")})})
PI["pygame"] = mod("pygame", init=lambda: None, error=Bad, FULLSCREEN=1, Surface=Page, mouse=types.SimpleNamespace(set_visible=lambda v: None), display=types.SimpleNamespace(set_mode=lambda size, how: Page(), flip=lambda: None), font=types.SimpleNamespace(Font=Letters), draw=types.SimpleNamespace(rect=box), event=types.SimpleNamespace(pump=lambda: None), image=types.SimpleNamespace(load=loaded, frombuffer=lambda b, size, how: (len(b) == size[0] * size[1] * 3 and how == "RGB" and Page(size)) or 1 / 0), transform=types.SimpleNamespace(scale=lambda one, size: Page(size), smoothscale=lambda one, size: Page(size), flip=lambda one, x, y: one))
def helpers():  # what runs beside the program gets a turn with whatever is waiting for it
    for f in list(beside):
        stop_after[0] = 2
        try: f()
        except Stop: pass
        finally: stop_after[0] = None
real, linux, ALBUM = __import__, [False], ["00001.jpg", "00002.jpg", "00003.jpg"]
def imports(name, g=None, l=None, f=(), n=0): return PI[name] if linux[0] and name in PI else MODS[name] if name in MODS else real(name, g, l, f, n)
def fresh(ok, again=False, pi=False):  # again: it only switched itself off, so the time goes on and its scrap of memory is still there
    if not again: now[0] = 0.0; RTC.kept = b""
    reads.clear(); sent.clear(); pins_used.clear(); PWM.all.clear(); NeoPixel.all.clear(); Board.all.clear(); Pin.ok = ok; Door.n = 0; linux[0] = pi; disk.clear(); disk["/proc/asound/cards"] = " 0 [vc4hdmi        ]: vc4-hdmi\\n 1 [MAX98357A      ]: simple-card\\n"; beside.clear(); said_to.clear(); files[:] = ALBUM if pi else []
    import builtins
    return {"__name__": "bench", "__builtins__": {**vars(builtins), "__import__": imports, "open": opened_ if pi else lambda *a: (_ for _ in ()).throw(OSError(28)), "ptr16": "ptr16", "ptr32": "ptr32"}}
def luck(s):
    M = 0xFFFFFFFF
    def r():
        nonlocal s
        s = (s + 0x6d2b79f5) & M
        t = (s ^ (s >> 15)) * (1 | s) & M
        t = (t + ((t ^ (t >> 7)) * (61 | t) & M) & M) ^ t
        return ((t ^ (t >> 14)) & M) / 4294967296
    return types.SimpleNamespace(random=r, randrange=lambda a, b=None: math.floor(r() * a) if b is None else a + math.floor(r() * (b - a)), randint=lambda a, b: a + math.floor(r() * (b - a + 1)), choice=lambda l: l[math.floor(r() * len(l))], uniform=lambda a, b: a + r() * (b - a))
def tidy(v): return None if v is None else "%.9f" % v if isinstance(v, (int, float)) and not isinstance(v, bool) else [tidy(x) for x in v] if isinstance(v, (list, tuple)) else v
`;
const RUN = HARD + String.raw`
job = json.load(sys.stdin); out = []
for case in job["cases"]:
    pi = "Raspberry Pi OS" in case["code"]; g = fresh(set(case["pins"]), pi=pi); reads["soft"] = 1; w = dict(job["world"]); top, loop = case["code"].split("# ---- round and round ----"); got = []
    try:
        import ast
        had = {}
        for name, text in [*zip(("numbers", "parts", "program"), re.split(r"# ---- .* ----\n", top)[1:]), ("loop", loop)]:  # no two pieces may use the same name for different things
            tree = ast.parse(text)
            mine = [n.name for n in tree.body if isinstance(n, (ast.FunctionDef, ast.ClassDef))] + sorted({t.id for n in tree.body if isinstance(n, (ast.Assign, ast.AugAssign)) for t in ast.walk(ast.Tuple([*(n.targets if isinstance(n, ast.Assign) else [n.target])], ast.Load())) if isinstance(t, ast.Name)})
            for x in mine:
                assert x not in had, "%s is used by both the %s and the %s" % (x, had[x], name); had[x] = name
        did = dict(rows={}, big="", bar=None, roll=None, keys="", beams=[], knobs={}, kept={}, hz=0, phone=[], web="", notes=0, typed=[], held=[], clips=[], hits=[], looped=0, volume=0.67, sent=[], pics=0, on={}, photos=[]); page = dict(rows={}, big="", bar=None, roll=None, photos=[]); state = dict(n=0, clock=9 * 3600, day=0, t=None, read="")
        dice = luck(7)
        def boot(g):
            parts, says = top.split("# ---- what it does ----"); exec(compile(parts, "main.py", "exec"), g)
            if "random" in g: g["random"] = dice  # the simulator's own luck, from the program's first line on
            exec(compile("\n" * parts.count("\n") + says, "main.py", "exec"), g)
            warm = g.get("WARMTH", 0); get = lambda k: (lambda: w[k])
            def day():
                s = math.floor(state["clock"]); return s // 3600 % 24, s // 60 % 60, s % 60, (2 + state["day"]) % 7 + 1, 17 + state["day"], 6
            def once():  # each message is handed over once
                was, state["read"] = state["read"], w["inbox"]; return "" if was == w["inbox"] else w["inbox"]
            GIVEN = dict(random=dice, pressed=lambda i=0: i < len(w["press"]) and w["press"][i], touched=lambda i=None: w["touch"] if i is None else i < len(w["pads"]) and w["pads"][i], clicks=get("clicks"), dial=get("dial"), pushed=get("pushed"), stick=lambda: (w["across"], w["up"]), key=get("key"), lux=get("lux"), uv=get("uv"), colour=lambda: (w["red"], w["green"], w["blue"]), loud=get("loud"), temp=lambda: w["temp"] + warm, damp=get("damp"), hpa=get("hpa"), hot=get("hot"), co2=get("co2"), voc=get("voc"), dust=get("dust"), gas=get("gas"), soil=get("soil"), wet=get("wet"), full=get("full"), cm=get("cm"), moving=get("move"), push=get("push"), tilt=get("tilt"), slope=lambda: (w["right"], w["dip"]), north=get("north"), opened=get("open"), grams=get("grams"), pulse=get("pulse"), amps=get("amps"), wind=get("wind"), knock=get("knock"), card=get("card"), place=lambda: (51.5, -0.12, w["kmh"], True), now=day, inbox=lambda: w["inbox"], mail=once, listen=lambda: (w["remote"], w.__setitem__("remote", None))[0], kept=lambda n, v: json.loads(did["kept"][n]) if n in did["kept"] else v, core=get("core"), weather=lambda: (*w["outside"], ["clear", "some cloud", "showers", "rain"][min(3, w["outside"][3] // 25)]))
            body = top.split("# ---- what it does ----")[1]
            for k, f in GIVEN.items():
                if k == "random" or k in g: g[k] = f
            def hear(name, does):
                was = g.get(name)
                if was is None: return
                def go(*a):  # noted last: a driver may call another on its way, as playing something new first stops the old
                    r = was(*a); does(*a); return r
                g[name] = go
            def over(): page["rows"], page["big"], page["bar"], page["roll"], page["photos"] = {}, "", None, None, []
            def shown():
                did.update(rows=dict(page["rows"]), big=page["big"], bar=page["bar"], roll=page["roll"], photos=list(page["photos"]))
            hear("wipe", over); hear("say", lambda r, s: page["rows"].__setitem__(str(r), str(s))); hear("big", lambda s: page.__setitem__("big", str(s))); hear("bar", lambda v: page.__setitem__("bar", v)); hear("roll", lambda s, x: page.__setitem__("roll", [str(s), x])); hear("done", shown)
            hear("tone", lambda hz: did.__setitem__("hz", hz)); hear("tell", lambda s, *a: did["phone"].append(str(s))); hear("page", lambda s: did.__setitem__("web", str(s))); hear("log", lambda s: did.__setitem__("notes", did["notes"] + 1)); hear("beam", lambda l: did["beams"].append(list(l))); hear("control", lambda n, v: did["knobs"].__setitem__(str(n), v)); hear("keep", lambda n, v: did["kept"].__setitem__(n, json.dumps(v)))
            def press(k, tap):
                if tap or k != did["keys"]:
                    if k: did["typed"].append(k)
                did["keys"] = "" if tap else k
            real_hold = g.get("hold"); hear("tap", lambda k: press(k, True)) if real_hold else None
            if real_hold and "tap(" not in body: hear("hold", lambda k: press(k, False))
            hear("clip", lambda n: (did["clips"].append(n), did.__setitem__("looped", 0))); hear("repeat", lambda n: (did["clips"].append(n), did.__setitem__("looped", n))); hear("hush", lambda: (did["clips"].clear(), did.__setitem__("looped", 0))); hear("loudness", lambda v: did.__setitem__("volume", v)); hear("hit", lambda n: did["hits"].append(n)); hear("send", lambda s: did["sent"].append(str(s))); hear("snap", lambda *a: did.__setitem__("pics", did["pics"] + 1)); hear("picture", lambda n, share=1: page["photos"].append(["frame" if "frame" in n else n, tidy(share)])); hear("view", lambda *a: page["photos"].append(["live", tidy(1)])); hear("watch", lambda: did.__setitem__("web", "what it sees now")); hear("play", lambda s: did["on"].__setitem__("air", s)); hear("silence", lambda: did["on"].__setitem__("air", "")); hear("halt", lambda: did["on"].__setitem__("halt", True))
            def hold(n, v):
                if v and n not in did["held"]: did["held"].append(n)
                if not v and n in did["held"]: did["held"].remove(n)
            hear("note", hold); on = did["on"]
            hear("media", lambda k: did["typed"].append(k)); hear("point", lambda x, y: on.update(x=on.get("x", 0) + x, y=on.get("y", 0) + y)); hear("click", lambda v: on.update(clicks=on.get("clicks", 0) + (1 if v and not on.get("click") else 0), click=bool(v)) if v or "clicks" in on else on.update(click=bool(v)))
            hear("glow", lambda v: did["on"].__setitem__("glow", v)); hear("swing", lambda v, i=0: did["on"].__setitem__("swing%d" % (i + 1) if i else "swing", v))
            for k in ("spin", "buzz", "power", "plug"): hear(k, lambda v, k=k: did["on"].__setitem__(k, bool(v)))
            real_step = g["step"]
            def step(t):
                for at, change in job["script"]:
                    if at == state["n"]: w.update(change)
                state["clock"] += (t - (state["t"] or 0)) / 1000; state["t"] = t
                while state["clock"] >= 86400: state["clock"] -= 86400; state["day"] += 1
                r = real_step(t); state["n"] += 1
                lit = [c for s in NeoPixel.all for c in s.out] if NeoPixel.all else [p.duty for p in g["leds"]] if "leds" in g else []
                got.append(json.dumps([t, tidy(lit), did["rows"], did["big"], tidy(did["bar"]), tidy(did["roll"]), tidy(did["beams"][-1:]), {k: tidy(v) for k, v in sorted(did["knobs"].items())}, len(did["kept"]), tidy(did["hz"]), did["phone"][-1:], len(did["phone"]), did["web"], did["notes"], did["typed"][-1:], len(did["typed"]), tidy(sorted(did["held"])), did["clips"][-1:], len(did["clips"]), did["hits"][-1:], len(did["hits"]), did["looped"], tidy(did["volume"]), did["sent"][-1:], did["pics"], {k: tidy(v) for k, v in sorted(did["on"].items())}, did["photos"]], sort_keys=True, ensure_ascii=False, separators=(",", ":")))
                if state["n"] >= job["steps"]: raise Stop
                return r
            g["step"] = step
            exec(compile(loop, "main.py", "exec"), g)
        while True:
            try: boot(g); break
            except Off: g = fresh(set(case["pins"]), True); reads["soft"] = 1
            except Stop: helpers(); raise
    except Stop: out.append(dict(ok=True, got=got))
    except Exception as x:
        import traceback
        tb = traceback.extract_tb(x.__traceback__)[-1]; out.append(dict(ok=False, got=got, why="%s: %s, line %s: %s" % (type(x).__name__, x, tb.lineno, tb.line)))
print(json.dumps(out, ensure_ascii=False))
`;
/** What happens to it, step by step: somebody presses, claps, walks past, warms it, tips it over. */
const SCRIPT: [number, Record<string, unknown>][] = [[5, { press: [true] }], [9, { press: [] }], [20, { lux: 2 }], [40, { move: true }], [60, { move: false }], [70, { press: [false, true] }], [74, { press: [] }], [76, { press: [false, false, true] }], [80, { press: [] }], [82, { press: [false, false, false, true] }], [86, { press: [] }], [90, { loud: 0.95 }], [91, { loud: 0.03 }], [101, { loud: 0.95 }], [102, { loud: 0.03 }], [110, { loud: 0.7 }], [118, { loud: 0.2 }], [126, { loud: 0.55 }], [150, { loud: 0.03 }], [160, { touch: true, pads: [false, false, true] }], [164, { touch: false, pads: [] }], [170, { temp: 31, damp: 88, co2: 1900, soil: 9, gas: 62, dust: 95, voc: 1500, wet: 70, cm: 14, hot: 152, uv: 7.2, amps: 9.6, grams: 940, wind: 9, knock: 0.8, hpa: 1002 }], [230, { temp: 21, damp: 48, co2: 620, soil: 45, gas: 6, dust: 6, voc: 120, wet: 0, cm: 180, hot: 21, uv: 0, amps: 0.3, grams: 0, wind: 0, knock: 0 }], [240, { tilt: 175, push: 2.9 }], [250, { tilt: 0, push: 1 }], [260, { open: true }], [262, { right: 22, dip: -14 }], [280, { open: false }], [284, { right: 0, dip: 0 }], [290, { clicks: 4, dial: 0.9, across: 0.8, up: -0.7, key: "5" }], [296, { key: "" }], [300, { pushed: true }], [304, { pushed: false, across: 0, up: 0 }], [310, { card: "04 A1 B2 C3" }], [316, { card: "" }], [312, { remote: [9000, 4500, 560, 560, 560, 1690, 560, 1690, 560] }], [318, { inbox: "2 7 Tea is ready" }], [330, { inbox: "" }], [320, { full: false }], [340, { full: true }], [345, { lux: 180 }]], STEPS = 360;
const ROOMS = JSON.parse(JSON.stringify(new Stage(program("x", [], ["def step(t):\n    pass"]), 1).world)) as Record<string, unknown>;
/** The numbers and the program, cut out of a finished main.py. */
const parted = (code: string) => { const between = (a: string, b: string) => code.split(a)[1].split(b)[0], count = [...(/for p, n in \((.*)\)\]/.exec(code)?.[1] ?? "").matchAll(/\(\d+, (\d+)\)/g)].reduce((s, m) => s + Number(m[1]), 0) || Number(/NeoPixel\(Pin\(\d+\), (\d+)\)/.exec(code)?.[1] ?? 0) || (/leds = \[.*for n in \(([^)]*)\)/.exec(code)?.[1].split(",").filter((x) => x.trim()).length ?? 0); return { nums: between("# ---- numbers to change ----", "# ----"), says: between("# The Bench ran exactly these lines in its simulator.", "# ----"), every: Number(/ or (\d+)\n/.exec(code)?.[1] ?? /max\(1, (\d+) - /.exec(code)?.[1]), count, most: Number(/^MOST = ([\d.]+)/m.exec(code)?.[1] ?? 1), warmth: Number(/^WARMTH = ([\d.]+)/m.exec(code)?.[1] ?? NaN), leds: /^leds = /m.test(code) }; };
/** The same steps in the simulator's own Python, written down the same way. It goes by the chip's own clock, and says so if the chip came round too soon, or later than its parts can explain. */
function ours(code: string, at: number[]): string[] {
  const p = parted(code), s = new Stage({ title: "x", nums: Number.isNaN(p.warmth) ? [] : [["WARMTH", p.warmth, ""]], code: `${p.nums}\n${p.says}`, every: p.every, album: ["00001.jpg", "00002.jpg", "00003.jpg"] }, p.count), out: string[] = [], slack = /^def reg\(/m.test(code) ? 400 : 100 /* ms. A radio takes a third of a second to send, and each of four keys is held for 20 ms */, num = (v: unknown): unknown => (v === null || v === undefined ? null : typeof v === "number" ? v.toFixed(9) : Array.isArray(v) ? v.map(num) : v), sorted = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([a, b]) => [a, sorted(b)])) : v); let wait = 0;
  for (let n = 0; n < STEPS; n++) { for (const [when, c] of SCRIPT) if (when === n) Object.assign(s.world, c); const late = (at[n] ?? 0) - s.ms - wait; if (late < 0 || late > slack) { out.push(`the simulator's next look is ${wait} ms after ${s.ms}, and the chip's was at ${at[n]}`); break; } s.step(wait + late); wait = Math.max(1, s.wait); const lit = !p.count ? [] : p.leds ? s.shown.map((c) => Math.floor((Math.max(...c) ** 2 * 65535) / 65025)) : s.shown.map((c) => c.map((v) => Math.trunc(v * p.most))); out.push(JSON.stringify([s.ms, num(lit), sorted(Object.fromEntries(s.sheet.rows)), s.sheet.big, num(s.sheet.bar), num(s.sheet.roll), num(s.beams.slice(-1)), sorted(Object.fromEntries(Object.entries(s.knobs).map(([k, v]) => [k, num(v)]))), s.memory.size, num(s.hz), s.phone.slice(-1), s.phone.length, s.web, s.notes.length, s.typed.slice(-1), s.typed.length, num([...s.held].sort((a, b) => a - b)), s.clips.slice(-1), s.clips.length, s.hits.slice(-1), s.hits.length, s.looped, num(s.volume), s.sent.slice(-1), s.pics, sorted(Object.fromEntries(Object.entries(s.on).map(([k, v]) => [k, num(v)]))), (s.sheet.photos ?? []).map(([n, a]) => [n.replace(/^frame.*/, "frame"), num(a)])])); }
  return out;
}
const PINS: Record<string, number[]> = { c3: [2, 3, 4, 5, 6, 7, 21, 20, 8, 9, 10], s3: [1, 2, 3, 4, 5, 6, 43, 44, 7, 8, 9], pico: Array.from({ length: 23 }, (_, i) => i).concat([26, 27, 28]), pi: Array.from({ length: 26 }, (_, i) => i + 2) }, chipOf = (code: string) => (/with Raspberry Pi OS/.test(code) ? "pi" : /Runs on XIAO ESP32-C3/.test(code) ? "c3" : /Runs on XIAO ESP32-S3/.test(code) ? "s3" : "pico");
/** Runs each on the make-believe chip and in the simulator, and says where they part company. */
function compare(cases: { name: string; code: string }[]): string[] {
  const dir = mkdtempSync(join(tmpdir(), "electric-")), wrong: string[] = []; writeFileSync(join(dir, "run.py"), RUN);
  for (let i = 0; i < cases.length; i += 40) { const some = cases.slice(i, i + 40), back = JSON.parse(execFileSync("python3", ["-I", join(dir, "run.py")], { input: JSON.stringify({ world: ROOMS, script: SCRIPT, steps: STEPS, cases: some.map((c) => ({ code: c.code, pins: PINS[chipOf(c.code)] })) }), encoding: "utf8", maxBuffer: 1 << 30, timeout: 55000 })) as { ok: boolean; got: string[]; why?: string }[]; some.forEach((c, j) => { if (!back[j].ok) { wrong.push(`${c.name}: on the chip: ${back[j].why}`); return; } let mine: string[]; try { mine = ours(c.code, back[j].got.map((l) => JSON.parse(l)[0] as number)); } catch (x) { wrong.push(`${c.name}: in the simulator: ${x instanceof Error ? x.message : x}`); return; } const at = mine.findIndex((l, n) => l !== back[j].got[n]); if (at >= 0) wrong.push(`${c.name}: step ${at}: simulator ${mine[at].slice(0, 300)} but chip ${back[j].got[at]?.slice(0, 300)}`); }); }
  return wrong;
}

/** Runs a bit of Python after a finished main.py has started up, and hands back what it prints. */
function chipSays(code: string, more: string): string { const dir = mkdtempSync(join(tmpdir(), "electric-")); writeFileSync(join(dir, "one.py"), `${HARD}\ncode = json.load(sys.stdin)\ng = fresh(None); reads["soft"] = 1\nexec(compile(code.split("# ---- round and round ----")[0], "main.py", "exec"), g)\n${more}`); return execFileSync("python3", ["-I", join(dir, "one.py")], { input: JSON.stringify(code), encoding: "utf8", timeout: 55000 }).trim(); }

describe("the sound that comes out", () => {
  const code = firmware(plan({ uses: [use("speaker")], feed: "usb" }), program("Synth", [], ["def step(t):\n    tone(440)\n    hit(0)"]), { about: "" });
  it("is the note it was asked for, starts without a click, and stops", () => {
    const got = JSON.parse(chipSays(code, String.raw`
def heard(blocks):
    out = []
    for _ in range(blocks): g["more"](0); out += memoryview(g["block"]).cast("h").tolist()
    return out
res = {}
for hz in (55, 220, 261.63, 440, 1760, 3520):
    g["tone"](hz); a = heard(4); b = heard(50); ups = [i for i in range(1, len(b)) if b[i - 1] < 0 <= b[i]]; res[str(hz)] = [(len(ups) - 1) * 16000 / (ups[-1] - ups[0]), max(b), max(abs(a[i] - a[i - 1]) for i in range(1, len(a)))]; g["tone"](0); heard(20)
res["quiet"] = max(map(abs, heard(5)))
g["hit"](0); boom = heard(12); res["boom"] = [max(map(abs, boom)), max(map(abs, boom[-320:]))]
print(json.dumps(res))`)) as { quiet: number; boom: number[] }, of = got as unknown as Record<string, number[]>;
    for (const [hz, v] of Object.entries(of)) if (Number(hz)) { expect(Math.abs(v[0] / Number(hz) - 1), hz).toBeLessThan(0.002); expect(v[1], hz).toBeGreaterThan(11000); expect(v[1], hz).toBeLessThan(12500); }
    expect(got.quiet).toBeLessThanOrEqual(1); expect(got.boom[0]).toBeGreaterThan(5000); expect(got.boom[1]).toBeLessThan(400);
  });
});

describe("the program on the chip and the one in the simulator", () => {
  const TONE: [string, number[], string] = ["COLOUR", [255, 150, 60], "red, green and blue"], PART: Record<string, string> = { press: "push", touch: "touch", loud: "ear", lux: "light", move: "pir", tilt: "motion", shake: "motion", cm: "sonar", open: "reed", temp: "bme280" };
  it("agree on everything that switches a light on, and every way it can look", () => {
    const cases = [...Object.values(WHEN).map((w) => ({ w, l: LOOK.steady })), ...Object.values(LOOK).filter((l) => l.id !== "picture").map((l) => ({ w: WHEN.always, l }))].map(({ w, l }) => { const ids = [...new Set([...w.needs, ...l.needs].map((n) => PART[n]))], prog = lights("Lamp", w, l, [TONE], 12); return { name: `${w.id}, ${l.id}`, code: firmware(plan({ uses: ids.map((i) => use(i)), lights: [ring(12)], feed: "usb" }), prog, { about: "", most: 0.6 }) }; });
    expect(compare(cases)).toEqual([]);
  });
  it("agree on a meter with every kind of screen, warning and log", () => {
    const g = { fn: "temp()", name: "Room, deg C", unit: "°C", dp: 1, span: [10, 35] as [number, number], ok: [17, 27] as [number, number], low: "Cold", high: "Hot", good: "Comfortable", every: 2, also: ["%d%% damp, %d hPa", "(damp(), hpa())"] as [string, string], self: true }, cases = ["oled", "oled13", "tft", "paper", "digits", ""].flatMap((s) => [0, 1].map((n) => { const uses: Use[] = [use("bme280"), use("beeper"), ...(s ? [use(s)] : [])], bar = !s; return { name: `${s || "lights"}${n ? ", dozing" : ""}`, code: firmware(plan({ uses, lights: bar ? [ring(12)] : [], feed: n ? "cell" : "usb" }), reading("Meter", g, { screen: !!s, still: s === "paper", bar, count: 12, beep: true, tell: true, web: !s, log: true, doze: !!n && s !== "" }), { about: "", most: 0.3 }) }; }));
    expect(compare(cases)).toEqual([]);
  });
  it("agree on everything a Raspberry Pi can do", () => {
    const all = (id: string, says: string, more: string[] = []) => { const p = plan({ uses: ["camera", id, "pir", "reed", "knob", "beeper", "fan", "button"].map((i) => use(i)), leds: [{ tint: "warm", n: 1, lamp: "dot0", as: "Lamp" }], feed: "usb", can: ["linux", "camera", "wifi"], only: ["zero"] }); expect(p.chip?.id).toBe("zero"); return { name: `${id}${more.join("")}`, code: onPi(p, program("Everything", [["LATITUDE", 51.5, "where you live"], ["LONGITUDE", -0.12, "east is more than nothing"]], [says]), { about: "" }).main }; };
    const does = (web: boolean) => `turns = 0
def step(t):
    global turns
    turns += 1
    wipe()
    say(0, "row %d" % turns)
    say(4, "a very long line of words that will not fit on the screen as it is")
    big("%d" % clicks())
    bar(turns % 5 / 4)
    now_down = pressed()
    dot(0, (255, 180, 90) if now_down else (0, 0, 0))
    show()
    tone(440 if moving() else 0)
    spin(core() > 50 or pushed())
    if now_down:
        tell("Somebody", snap(${web ? "" : "5"}))
        tell("No picture")
        keep("last", t)
    view(True)
    picture(pictures()[-1], 0.5)
    picture(still(t / 100))
    done()
    if turns % 40 == 0:
        log("%d, %d" % (kept("last", 0), now()[1]))
        play("https://example.org/radio.mp3")
        loudness(0.4)
    if opened():
        silence()
    if weather() and inbox() == "off":
        halt()${web ? "\n    watch()" : ""}`;
    expect(compare([all("hdmi7", does(false)), all("hdmi35", does(false), [" small"]), all("hdmi7", does(true), [" on the web"]), all("oled13", does(false).split("\n").filter((l) => !/picture\(|view\(/.test(l)).join("\n"))])).toEqual([]);
  });
  it("changes its clocks on the right days", () => {
    // Europe: last Sundays of March and October at 01:00 in London's winter time. America: second Sunday of March and first of November, 2 o'clock on the wall. Days in 2025 and 2026 from timeanddate.com.
    const days: [string, number, number, number, number, number, boolean][] = [["europe", 0, 3, 29, 0, 6, false], ["europe", 0, 3, 29, 1, 6, true], ["europe", 1, 3, 28, 23, 5, false], ["europe", 0, 3, 31, 12, 1, true], ["europe", 0, 10, 25, 0, 6, true], ["europe", 0, 10, 25, 1, 6, false], ["europe", 0, 10, 24, 12, 5, true], ["europe", 0, 10, 31, 12, 5, false], ["europe", 0, 1, 5, 12, 0, false], ["europe", 0, 7, 1, 12, 2, true], ["america", -5, 3, 8, 6, 6, false], ["america", -5, 3, 8, 7, 6, true], ["america", -8, 3, 8, 9, 6, false], ["america", -8, 3, 8, 10, 6, true], ["america", -5, 3, 7, 23, 5, false], ["america", -5, 11, 1, 5, 6, true], ["america", -5, 11, 1, 6, 6, false], ["america", -5, 11, 2, 12, 0, false], ["america", -5, 10, 31, 12, 5, true], ["", 0, 7, 1, 12, 2, false]];
    const code = firmware(plan({ uses: [], lights: [ring(7)], feed: "usb", can: ["wifi"] }), program("x", [], ["def step(t):\n    now()"]), { about: "" }).split("# ---- round and round ----")[0], back = JSON.parse(execFileSync("python3", ["-I", "-c", `${HARD}\njob = json.load(sys.stdin); g = fresh(None); exec(compile(job["code"], "main.py", "exec"), g); out = []\nfor kind, hours, month, day, hour, weekday, _ in job["days"]:\n    g["SUMMER"], g["HOURS"] = kind, hours; out.append(bool(g["summer"](month, day, hour, weekday)))\nprint(json.dumps(out))`], { input: JSON.stringify({ code, days }), encoding: "utf8", timeout: 20000 })) as boolean[];
    expect(days.filter((d, i) => back[i] !== d[6]).map((d) => d.join(" "))).toEqual([]);
  });
  it("has working words for every part on the shelf", () => {
    const TRY = { pressed: "()", touched: "()", clicks: "()", pushed: "()", dial: "()", stick: "()", key: "()", lux: "()", uv: "()", colour: "()", loud: "()", temp: "()", damp: "()", hpa: "()", hot: "()", co2: "()", voc: "()", dust: "()", gas: "()", soil: "()", wet: "()", full: "()", cm: "()", moving: "()", push: "()", tilt: "()", north: "()", opened: "()", grams: "()", pulse: "()", amps: "()", wind: "()", knock: "()", card: "()", place: "()", listen: "()", inbox: "()", mail: "()", now: "()", wipe: "()", say: "(0, 'Room')", big: "('12.5')", bar: "(0.4)", roll: "('Hello', -9)", done: "()", tone: "(440)", hit: "(0)", clip: "(1)", repeat: "(1)", hush: "()", loudness: "(0.5)", swing: "(90)", spin: "(True)", buzz: "(True)", power: "(True)", plug: "(True)", glow: "(1)", beam: "((9000, 4500, 560, 560))", send: "('hello')", media: "('LOUDER')", point: "(3.4, -200)", click: "(True)", slope: "()", tap: "('CTRL+C')", hold: "('LEFT+SPACE')", note: "(60, True)", control: "(1, 0.5)", tell: "('hi')", page: "('hi')", log: "('1')", keep: "('best', 3)", kept: "('best', 0)", dot: "(0, (1, 2, 3))", show: "()" };
    const words = "media point click tap hold note control tell page log keep kept send inbox mail now".split(" "), some = Object.values(SHELF).filter((m) => !/^(camera|hdmi)/.test(m.id)).map((m) => ({ name: m.id, uses: [use(m.id)], says: m.id === "plug" ? "plug(1)" : "pass" })), all = [...some, ...words.map((w) => ({ name: w, uses: [] as Use[], says: `${w}${(TRY as Record<string, string>)[w]}` })), { name: "lora", uses: [use("lora")], says: "send('a'); inbox()" }, { name: "two servos", uses: [use("servo", "Left"), use("servo", "Right")], says: "pass" }];
    const cases = all.flatMap((c) => (["c3", "pico"] as const).flatMap((only) => { const p = plan({ uses: c.uses, lights: [ring(7)], feed: "usb", only: [only] }); return /came closest/.test(p.why) ? [] : [{ name: `${c.name} on ${only}`, pins: PINS[only], code: firmware(p, program("x", [], [`def step(t):\n    ${c.says}`]), { about: "" }).split("# ---- round and round ----")[0] }]; }));
    const back = JSON.parse(execFileSync("python3", ["-I", "-c", `${HARD}\njob = json.load(sys.stdin); out = []\nfor c in job["cases"]:\n    g = fresh(set(c["pins"])); reads["soft"] = 1; did = []\n    try:\n        exec(compile(c["code"], "main.py", "exec"), g)\n        for turn in range(4):\n            for name, how in job["try"].items():\n                if callable(g.get(name)): eval(name + how, g); did.append(name)\n            now[0] += 9000\n        out.append(sorted(set(did)))\n    except Exception as x:\n        import traceback\n        out.append("%s: %s, line %s" % (type(x).__name__, x, traceback.extract_tb(x.__traceback__)[-1].lineno))\nprint(json.dumps(out))`], { input: JSON.stringify({ cases, try: TRY }), encoding: "utf8", maxBuffer: 1 << 28, timeout: 40000 })) as (string[] | string)[];
    const own = back.map((b) => (typeof b === "string" ? b : b.filter((f) => f !== "dot" && f !== "show"))), wrong = cases.flatMap((c, i) => (typeof own[i] === "string" ? [`${c.name}: ${own[i]}`] : own[i].length ? [] : [`${c.name}: nothing a program can call`])); expect(wrong).toEqual([]); expect(cases.length).toBeGreaterThan(120);
  });
  // Each number is the example printed in the chip's own data sheet, except where it says otherwise.
  const SEEN: [id: string, call: string, reads: Record<string, unknown>, answer: number | number[], near: number, from: string][] = [
    ["sht31", "(temp(), damp())", { 68: [0x66, 0x66, 0, 0x80, 0, 0] }, [25, 50], 0.01, "SHT3x sheet, −45 + 175 S / 65535"],
    ["bme280", "(temp(), hpa())", { "118:136": [27504, 26435, 65536 - 1000, 36477, 65536 - 10685, 3024, 2855, 140, 65536 - 7, 15500, 65536 - 14600, 6000].flatMap((v) => [v & 255, v >> 8]), "118:161": [75], "118:225": [0x6a, 1, 0, 0x14, 0x2e, 3, 30], "118:247": [415148 >> 12, (415148 >> 4) & 255, (415148 & 15) << 4, 519888 >> 12, (519888 >> 4) & 255, (519888 & 15) << 4, 0x6b, 0x80] }, [25.08, 1006.5327], 0.006, "BMP280 sheet, worked example: 25.08 °C and 100653.27 Pa"],
    ["irtemp", "hot()", { "90:7": [0xad, 0x27, 0] }, -70.01, 0.001, "MLX90614 sheet: 0x27AD is −70.01 °C"], ["irtemp", "hot()", { "90:7": [0xff, 0x7f, 0] }, 382.19, 0.001, "MLX90614 sheet: 0x7FFF is 382.19 °C"],
    ["oven", "hot()", { spi: [0x0c, 0x80] }, 100, 0.001, "MAX6675 sheet: a quarter of a degree a step, from bit 3"], ["scd40", "(co2(), temp(), damp())", { 98: [0x01, 0xf4, 0x33, 0x66, 0x67, 0xa2, 0x5e, 0xb9, 0x3c] }, [500, 25, 37], 0.01, "SCD4x sheet, read_measurement example: 500 ppm, 25 °C, 37%"],
    ["light", "lux()", { 35: [0b10000011, 0b10010000] }, 28067, 0.5, "BH1750 sheet, worked example: 28067 lux"], ["probe", "temp()", { dallas: 25.0625 }, 25.0625, 0, "handed over by MicroPython's own driver"],
    ["sonar", "cm()", { pulse: 1160 }, 20, 0.001, "58 µs a centimetre, there and back"], ["motion", "(push(), tilt())", { "104:59": [0, 0, 0, 0, 0xc0, 0] }, [1, 180], 0.001, "MPU-6050 sheet: 16384 to a g, here upside down"], ["motion", "slope()", { "104:59": [0xe0, 0, 0x20, 0, 0x2d, 0x41] }, [35.264, 35.264], 0.01, "the same sheet's axes go right-handed, so leaning right lifts y and dipping its front lowers x"],
    ["compass", "north()", { "13:0": [0, 0, 100, 0, 0, 0] }, 90, 0.001, "straight along y"], ["voc", "voc()", { "83:34": [0x2c, 0x01] }, 300, 0, "ENS160 sheet: low byte first"], ["clockchip", "now()", { "104:0": [0x56, 0x34, 0x12, 5, 0x23, 0x12, 0x26] }, [12, 34, 56, 5, 23, 12], 0, "DS3231 sheet: two digits to a byte"],
    ["gps", "place()[:3]", { uart: [...Buffer.from("$GPRMC,123519,A,4807.038,N,01131.000,E,022.4,084.4,230394,003.1,W*6A\r\n")] }, [48.1173, 11.516667, 41.4848], 0.0001, "NMEA 0183, the usual RMC example"], ["dust", "dust()", { uart: [0x42, 0x4d, 0, 28, 0, 5, 0, 8, 0, 9, 0, 6, 0, 12, 0, 14, ...Array(16).fill(0)] }, 12, 0, "PMS5003 sheet: fine dust in ordinary air is the fifth number"],
    ["sharp", "cm()", { adc: 0.65 }, 20.6, 0.2, "GP2Y0A21 sheet: about 1.3 V at 20 cm"], ["sharp", "cm()", { adc: 0.2 }, 80, 0.5, "GP2Y0A21 sheet: about 0.4 V at 80 cm"], ["pot", "dial()", { adc: 2.4812 }, 1, 0.003, "10 kΩ under 3.3 kΩ: 3.3 V × 10 / 13.3 at the top"], ["stick", "stick()", { adc: 1.65 }, [0, 0], 0.001, "in the middle: half of 3.3 V"], ["stick", "stick()", { adc: 0 }, [-1, -1], 0.001, "hard over one way"], ["stick", "stick()", { adc: 2.7 }, [1, 1], 0.001, "hard over the other, as far as an ESP32 can see"], ["uv", "uv()", { adc: 0.7 }, 7, 0.02, "GUVA-S12SD board: 0.1 V a step"], ["clampmeter", "amps()", { adc: 1.179 }, 0, 0.001, "no current, so it stays in the middle"],
    ["card", "card()", { "36": [1, 0, 0, 0xff, 9, 0xf7, 0xd5, 0x4b, 1, 1, 0, 4, 8, 4, 0xde, 0xad, 0xbe, 0xef, 0x5e, 0, ...Array(12).fill(0)] }, "DE AD BE EF" as never, 0, "PN532 manual: InListPassiveTarget's answer, a four-byte number"],
    ["scale", "grams()", { pin: 0 }, -200, 0.001, "nothing but noughts, less the zero in the program"], ["tint", "colour()", { "41:180": [0x00, 0x04, 0x00, 0x02, 0x00, 0x01, 0x00, 0x01] }, [178, 89, 89], 1, "each colour over the clear reading"], ["ldr", "lux()", { adc: 1.65 }, 16, 0.6, "GL5528 sheet: about 14 kΩ at 10 lux, falling 0.7 decades a decade"],
  ];
  it("knows which way is up however its sensor is turned inside", () => {
    const wrong: string[] = [], leans: [number, number][] = [[0, 0], [16, 0], [0, -14], [-10, 8], [0, 120]]; for (const sit of [[0, 0, 0], [0, 0, 90], [90, 0, 90], [20, 0, 90], [180, 0, -90]] as Vec[]) {
      const p = plan({ uses: [use("motion")], feed: "usb", only: ["c3"] }); p.got[0].sits = euler(sit); const code = firmware(p, program("x", [], ["def step(t):\n    slope()"]), { about: "" });
      const up = leans.map(([right, dip]) => unturned(times(euler([0, dip, 0]), euler([right, 0, 0])), [0, 0, 1])), feels = up.map((f) => unturned(euler(sit), f).flatMap((g) => { const n = Math.round(g * 16384) & 0xffff; return [n >> 8, n & 255]; })), want = up.map((f) => [Math.atan2(f[1], f[2]), Math.atan2(-f[0], f[2]), Math.acos(f[2])].map((a) => (a * 180) / Math.PI));
      const got = JSON.parse(chipSays(code, `out = []\nfor d in ${JSON.stringify(feels)}:\n    reads["104:59"] = d; now[0] += 100; out.append([*g["slope"](), g["tilt"]()])\nprint(json.dumps(out))`)) as number[][]; got.forEach((g, i) => { if (g.some((v, j) => Math.abs(((v - want[i][j] + 540) % 360) - 180) > 0.15)) /* half a turn one way is half a turn the other way */ wrong.push(`turned ${sit}, leaning ${leans[i]}: ${g.map((v) => v.toFixed(1))}, not ${want[i].map((v) => v.toFixed(1))}`); });
    } expect(wrong).toEqual([]);
  });
  it("read their sensors the way the makers say", () => {
    const cases = SEEN.map(([id, call, reads]) => ({ call, reads, pins: PINS.c3, code: firmware(plan({ uses: [use(id)], feed: "usb", only: ["c3"] }), program("x", [], [`def step(t):\n    return ${call}`]), { about: "" }).split("# ---- round and round ----")[0] }));
    const back = JSON.parse(execFileSync("python3", ["-I", "-c", `${HARD}\nout = []\nfor c in json.load(sys.stdin):\n    g = fresh(set(c["pins"]))\n    reads.update(c["reads"])\n    if "pin" in reads: reads.update({"pin%d" % n: reads["pin"] for n in range(48)})\n    try:\n        exec(c["code"], g); out.append(eval(c["call"], g))\n    except Exception as x: out.append(repr(x))\nprint(json.dumps(out))`], { input: JSON.stringify(cases), encoding: "utf8" })) as (number | number[] | string)[];
    const wrong = SEEN.flatMap(([id, , , want, near, from], i) => { const got = back[i], a = [got].flat(), b = [want].flat(); if (typeof want === "string") return got === want ? [] : [`${id}: got ${got}, wanted ${want}. ${from}`]; return typeof got !== "string" && a.length === b.length && a.every((v, j) => Math.abs(Number(v) - b[j]) <= near) ? [] : [`${id}: got ${JSON.stringify(got)}, wanted ${want}. ${from}`]; }); expect(wrong).toEqual([]);
  });
});

describe("the sums", () => {
  it("say how bright, how far, how loud and how long", () => {
    expect(bright(4 * Math.PI, "mood").value).toBeCloseTo(1, 6); /* one candela all round is 1 lux at a metre, by definition */ expect(lumens(1)).toBeCloseTo(((405 + 690 + 190) / 1000) * Math.PI, 6); expect(readable(4.654, 1).value).toBeCloseTo(1, 3); /* 16 minutes of arc at a metre */ expect(heard("beeper", 2).value).toBeCloseTo(DB.beeper - 6.02, 2);
    // Candela for each lumen in the middle of a beam, against Carclo's own sheets: 36.3 at 8.2°, 20.5 at 11.3° and 16.7 at 12.4°.
    for (const [deg, cd] of [[8.2, 36.3], [11.3, 20.5], [12.4, 16.7]]) expect(Math.abs(beamed(1, deg) / cd - 1), `${deg}°`).toBeLessThan(0.05); expect(works(Math.PI, 1, 1, "Reading", "").value).toBeCloseTo(1, 6); /* a flat lamp that gives π lumens is one candela straight ahead */ expect(reaches(100, 10, 1).value).toBeCloseTo(Math.sqrt(beamed(100, 10) * 4), 6);
    // A metre of 60 LEDs in white, light by light, against the sum used here.
    const per = 60, amps = (3 * 12 + 0.9) / 1000, ohm = STRIP / per; let v = 5; for (let i = 0; i < per; i++) v -= (per - i) * amps * ohm; expect(far(1, per, 1).value).toBeCloseTo(v, 1); expect(Math.abs(far(1, per, 1).value - v)).toBeLessThan(0.01);
  });
  it("take what a program uses from running it", () => { const always = lights("x", WHEN.always, LOOK.steady, [["COLOUR", [255, 255, 255], ""]], 12), off = lights("x", WHEN.dusk, LOOK.steady, [["COLOUR", [255, 255, 255], ""]], 12); expect(rehearse(always, 12).share).toBeGreaterThan(0.98); expect(rehearse(off, 12).share).toBeLessThan(0.02); const p = plan({ uses: [], lights: [ring(12)], feed: "usb" }), full = eaten(p, always, rehearse(always, 12)); expect(full.lights).toBeCloseTo(12 * (0.9 + 36), -1); expect(full.chip).toBe(CHIPS.c3.ma[0]); });
});

describe.runIf(LIST.length)("every recipe", () => {
  /** The usual one, each other choice, and both ends of each number. */ const ways = (t: (typeof ELECTRIC)[number]): [string, Set][] => [["usual", settle(t, {})], ...t.slots.flatMap((s): [string, Set][] => ("pick" in s ? Object.keys(s.pick) : "yes" in s ? [true, false] : [s.min, s.max]).map((v) => [`${s.id}-${v}`, settle(t, { [s.id]: v })])), ...t.ready.map((r, i): [string, Set] => [`ready-${i + 1}`, settle(t, r.set)])];
  it.each(LIST.map((t) => [t.id, t] as const))("%s is wired right and does on the chip what it does here", (id, t) => {
    const wrong: string[] = [], seen = new Map<string, string>(); for (const [name, set] of ways(t)) { let m: Machine; try { m = t.build(set, LOOKS, e); } catch (x) { wrong.push(`${name}: ${x instanceof Error ? x.message : x}`); continue; } wrong.push(...checkBoard(m.comps as never, { awg: m.wiring?.awg }).filter((x) => !x.ok).map((x) => `${name}: ${x.says}`)); const code = m.code["main.py"]; if (code && !seen.has(code)) seen.set(code, `${id}, ${name}`); }
    const micro = [...seen].map(([code, name]) => ({ code, name })).filter((c) => /with MicroPython|with Raspberry Pi OS/.test(c.code) && !/micro:bit/.test(c.code)); wrong.push(...compare(micro)); expect(wrong).toEqual([]);
  }, 60000);
});
