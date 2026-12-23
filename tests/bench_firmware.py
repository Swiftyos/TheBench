"""Runs generated main.py files against fake Pico hardware and compares them with the browser simulator."""
import json, sys, time, types

clock = [0]
time.ticks_ms = lambda: clock[0]
time.ticks_add = lambda a, b: a + b
time.ticks_diff = lambda a, b: a - b
time.sleep_ms = lambda n: None
time.sleep_us = lambda n: None

class Pin:
    OUT, IN, PULL_UP, PULL_DOWN = range(4)
    made = {}
    def __init__(self, n, mode=None, pull=None, value=0): self.n, self.v = n, value; Pin.made[n] = self
    def value(self, v=None):
        if v is None: return self.v
        self.v = v
class PWM:
    made = {}
    def __init__(self, pin): self.duty = 0; PWM.made[pin.n] = self
    def freq(self, n): assert 8 <= n <= 62_500_000 and isinstance(n, int)
    def duty_u16(self, n): assert isinstance(n, int) and 0 <= n <= 65535, n; self.duty = n
    def duty_ns(self, n): assert isinstance(n, int) and 500_000 <= n <= 2_500_000, n; self.duty = n
class ADC:
    def __init__(self, n): pass
    def read_u16(self): return 30000
class I2C:
    def __init__(self, *a, **k): self.sent = []
    def writeto(self, addr, data): self.sent.append((addr, bytes(data)))
    def readfrom(self, addr, n): return bytes([0x66, 0x66, 0, 0x80, 0, 0])
class FrameBuffer:
    def __init__(self, buf, w, h, f): self.w, self.h = w, h
    def fill(self, c): pass
    def text(self, s, x, y, c): assert isinstance(s, str) and x >= 0
    def pixel(self, x, y): return 1
    def fill_rect(self, x, y, w, h, c): assert 0 <= x and x + w <= 128 and y + h <= 64, (x, y)
class NeoPixel:
    def __init__(self, pin, n): self.c = None
    def fill(self, c): assert all(isinstance(x, int) and 0 <= x <= 90 for x in c); self.c = c
    def write(self): pass

sys.modules["machine"] = types.SimpleNamespace(Pin=Pin, PWM=PWM, ADC=ADC, I2C=I2C, time_pulse_us=lambda p, v, t: 1160)
sys.modules["framebuf"] = types.SimpleNamespace(FrameBuffer=FrameBuffer, MONO_VLSB=0)
sys.modules["neopixel"] = types.SimpleNamespace(NeoPixel=NeoPixel)

cases = json.load(open(sys.argv[1]))
for n, case in enumerate(cases):
    clock[0] = 0
    g = {"__name__": "bench"}
    exec(compile(case["code"], f"case{n}.py", "exec"), g)
    real = g["read"]()
    keys = set(case["frames"][0]["readings"])
    assert set(real) == keys, (n, set(real) ^ keys)
    if "distance.cm" in real: assert real["distance.cm"] == 20
    if "climate.temperature" in real: assert abs(real["climate.temperature"] - 25) < 0.1 and abs(real["climate.humidity"] - 50) < 0.1
    for f in case["frames"]:
        clock[0] = f["now"]
        got = {k: {"verb": v[0], "value": v[1]} for k, v in g["decide"](f["readings"], f["now"]).items()}
        want = f["want"]
        assert got.keys() == want.keys() and all(got[k]["verb"] == want[k]["verb"] and abs(got[k]["value"] - want[k]["value"]) < 1e-6 for k in want), (n, f, got)
        g["apply"](g["decide"](f["readings"], f["now"]), f["readings"], f["now"])
    if "pump" in g:  # a dose must stop on time and then rest, even if the rule keeps firing
        g["pump_off_at"] = g["pump_ready_at"] = None
        on = []
        for t in range(0, 80_000, 50):
            g["apply"]({"pump": ("dose", 3)}, real, t); on.append(g["pump"].v)
        assert sum(on) * 50 == 3000 * (1 + (80_000 > 63_000)), sum(on) * 50
    g["safe"]()
    if "motors" in g: assert all(m.duty == 0 for m in g["motors"])
    if "pump" in g: assert g["pump"].v == 0
print(len(cases), "programs ok")
