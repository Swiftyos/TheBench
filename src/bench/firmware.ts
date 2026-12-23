// Writes main.py for a Raspberry Pi Pico running MicroPython. No libraries to install: every driver is inline.
import { ACTION, PART, SIGNAL, SIGNALS } from "./catalogue";
import { describeRule, type Condition, type Spec } from "./spec";
import { wiring } from "./engine";

const py = (v: string) => JSON.stringify(v.replace(/[^\x20-\x7e]/g, "?"));
const note = (v: string) => v.replace(/[\r\n]+/g, " ");
const cond = (c?: Condition) => (c ? `(${py(c.if)}, ${c.op === "above" ? "True" : "False"}, ${c.at}, ${SIGNAL[c.if]?.band ?? 0})` : "None");

export function firmware(spec: Spec): string {
  const has = (id: string) => spec.parts.includes(id as never);
  const out: string[] = [];
  const add = (...lines: string[]) => out.push(...lines);
  const i2c = has("climate") || has("screen");
  const adc = has("light") || has("knob") || has("soil");
  const pwm = ["lamp", "buzzer", "servo", "wheels"].some(has);

  add(`# ${note(spec.name)}`, "# Made with Protoran Bench. Runs on a Raspberry Pi Pico with MicroPython.", "#", "# WIRING");
  for (const w of wiring(spec)) add(`#   ${note(`${w.partName} ${w.pin}  ->  ${w.to} (pin ${w.physical})${w.note ? `, ${w.note}` : ""}`)}`);
  add("", `from machine import ${["Pin", pwm && "PWM", adc && "ADC", i2c && "I2C", has("distance") && "time_pulse_us"].filter(Boolean).join(", ")}`, "import time");
  if (has("screen")) add("import framebuf");
  if (has("lights")) add("import neopixel");

  add("", "# RULES: change the numbers, save, and it behaves differently.", "# (when, and also, do, value, keep going for seconds, follow)", "# A 'when' is (sensor, True for above / False for below, threshold, slack). Later rules win.", "# Slack stops flicker: once on, a rule lets go only when the reading is that far back.", "# 'follow' slides the output between two sensor values instead of switching it.", "RULES = [");
  for (const r of spec.rules) add(`    # ${note(describeRule(r))}`, `    (${cond(r)}, ${cond(r.and)}, ${py(r.do)}, ${r.to}, ${r.hold ?? 0}, ${r.follow ? `(${SIGNAL[r.if].min}, ${SIGNAL[r.if].max}, ${ACTION[r.do].min})` : "None"}),`);
  add("]");
  if (has("soil")) add("", "# Calibrate: print raw values in dry air and in a glass of water.", "DRY = 52000", "WET = 22000");
  if (has("lights")) add("LIGHT_LIMIT = 0.35  # keeps eight LEDs near 160 mA or less");
  if (has("pump")) add("PUMP_REST_MS = 60000  # let water soak in before another dose");

  add("", "# PARTS");
  if (i2c) add("i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)");
  if (has("distance")) add("trig = Pin(2, Pin.OUT, value=0)", "echo = Pin(3, Pin.IN)");
  if (has("light")) add("light = ADC(26)");
  if (has("knob")) add("knob = ADC(27)");
  if (has("soil")) add("soil = ADC(28)");
  if (has("motion")) add("motion = Pin(6, Pin.IN, Pin.PULL_DOWN)");
  if (has("button")) add("button = Pin(7, Pin.IN, Pin.PULL_UP)");
  if (has("lamp")) add("lamp = PWM(Pin(10))", "lamp.freq(1000)", "lamp.duty_u16(0)");
  if (has("buzzer")) add("buzzer = PWM(Pin(8))", "buzzer.freq(1000)", "buzzer.duty_u16(0)");
  if (has("servo")) add("servo = PWM(Pin(12))", "servo.freq(50)");
  if (has("lights")) add("lights = neopixel.NeoPixel(Pin(11), 8)");
  if (has("pump")) add("pump = Pin(9, Pin.OUT, value=0)", "pump_off_at = None", "pump_ready_at = None");
  if (has("wheels")) add("motors = [PWM(Pin(n)) for n in (16, 17, 18, 19)]", "for m in motors:", "    m.freq(20000)", "    m.duty_u16(0)");

  if (has("distance")) add("", "", "def read_distance():", "    trig.value(1)", "    time.sleep_us(10)", "    trig.value(0)", "    us = time_pulse_us(echo, 1, 25000)", "    if us == -2:", "        return None  # no signal at all: check the wiring", "    return 300 if us < 0 else max(2, min(300, us / 58))");
  if (has("climate")) add("", "", "def read_climate():", "    try:", "        i2c.writeto(0x44, b'\\x24\\x00')", "        time.sleep_ms(20)", "        d = i2c.readfrom(0x44, 6)", "        return -45 + 175 * (d[0] << 8 | d[1]) / 65535, 100 * (d[3] << 8 | d[4]) / 65535", "    except OSError:", "        return None, None");

  add("", "", "def read():", "    r = {}");
  if (has("distance")) add('    r["distance.cm"] = read_distance()');
  if (has("climate")) add('    r["climate.temperature"], r["climate.humidity"] = read_climate()');
  if (has("light")) add('    r["light.level"] = light.read_u16() / 655.35');
  if (has("motion")) add('    r["motion.detected"] = motion.value()');
  if (has("button")) add('    r["button.pressed"] = 1 - button.value()');
  if (has("knob")) add('    r["knob.level"] = knob.read_u16() / 655.35');
  if (has("soil")) add('    r["soil.moisture"] = max(0, min(100, 100 * (DRY - soil.read_u16()) / (DRY - WET)))');
  add("    return r");

  add("", "", "def met(when, r, was):", '    if when[0] == "always":', "        return True", "    v = r.get(when[0])", "    if v is None:", "        return False", "    slack = when[3] if was else 0", "    return v > when[2] - slack if when[1] else v < when[2] + slack",
    "", "", "until = [None] * len(RULES)", "was = [(False, False)] * len(RULES)", "", "", "def decide(r, now):", "    out = {}", "    for i, (when, also, do, value, hold, follow) in enumerate(RULES):",
    "        a = r.get(when[0]) is not None if follow else met(when, r, was[i][0])", "        b = also is None or met(also, r, was[i][1])", "        was[i] = (a, b)", "        on = a and b", "        if on:", "            until[i] = time.ticks_add(now, int(hold * 1000))",
    "        holding = hold and until[i] is not None and time.ticks_diff(until[i], now) > 0", "        if until[i] is not None and not on and not holding:", "            until[i] = None",
    "        if on or holding:", '            part, verb = do.split(".")', "            if follow:", "                low, high, start = follow", "                share = min(1, max(0, (r[when[0]] - low) / (high - low)))", "                out[part] = (verb, start + share * (value - start))", "            else:", "                out[part] = (verb, value)");
  if (has("wheels") && has("distance")) add('    if r["distance.cm"] is None:', '        out.pop("wheels", None)  # lost its eye: stop');
  add("    return out");

  if (has("screen")) add("", "", "class Screen(framebuf.FrameBuffer):", "    def __init__(self):", "        self.buf = bytearray(1024)", "        super().__init__(self.buf, 128, 64, framebuf.MONO_VLSB)", "        self.ok = True",
    "        self.cmd(0xAE, 0x20, 0x00, 0x40, 0xA1, 0xA8, 0x3F, 0xC8, 0xD3, 0x00, 0xDA, 0x12, 0xD5, 0x80, 0xD9, 0xF1, 0xDB, 0x30, 0x81, 0xCF, 0xA4, 0xA6, 0x8D, 0x14, 0xAF)", "",
    "    def cmd(self, *codes):", "        try:", "            for c in codes:", "                i2c.writeto(0x3C, bytes((0x80, c)))", "            self.ok = True", "        except OSError:", "            self.ok = False", "",
    "    def big(self, s, y):", "        # Draw 8 x 8 letters three times larger.", "        tiny = framebuf.FrameBuffer(bytearray(8), 8, 8, framebuf.MONO_VLSB)", "        x = max(0, (128 - 24 * len(s)) // 2)", "        for ch in s:", "            tiny.fill(0)", "            tiny.text(ch, 0, 0, 1)", "            for i in range(64):", "                if tiny.pixel(i % 8, i // 8):", "                    self.fill_rect(x + i % 8 * 3, y + i // 8 * 3, 3, 3, 1)", "            x += 24", "",
    "    def show(self, title, value, alert):", "        self.fill(0)", "        self.text(title[:16], max(0, 64 - 4 * len(title)), 6, 1)", "        self.big(value[:5], 26)", "        self.cmd(0xA7 if alert else 0xA6, 0x21, 0, 127, 0x22, 0, 7)", "        if self.ok:", "            try:", "                i2c.writeto(0x3C, b'\\x40' + self.buf)", "            except OSError:", "                self.ok = False",
    "", "", "screen = Screen()");

  if (has("wheels")) add("", "", "def drive(left, right):", "    for i, speed in enumerate((left, right)):", "        duty = int(min(100, abs(speed)) * 655.35)", "        motors[i * 2].duty_u16(duty if speed > 0 else 0)", "        motors[i * 2 + 1].duty_u16(duty if speed < 0 else 0)");

  add("", "", "def apply(out, r, now):");
  const body = out.length;
  if (has("pump")) add("    global pump_off_at, pump_ready_at");
  if (has("lamp")) add('    lamp.duty_u16(int(out.get("lamp", ("glow", 0))[1] * 655.35))');
  if (has("lights")) add('    verb, amount = out.get("lights", ("red", 0))', "    n = int(255 * LIGHT_LIMIT * amount / 100)", '    lights.fill({"red": (n, 0, 0), "green": (0, n, 0), "blue": (0, 0, n), "amber": (n, n // 2, 0)}[verb])', "    lights.write()");
  if (has("buzzer")) add('    beep = out.get("buzzer")', "    if beep and now // 250 % 2 == 0:", "        buzzer.freq(int(beep[1]))", "        buzzer.duty_u16(32768)", "    else:", "        buzzer.duty_u16(0)");
  if (has("servo")) add('    angle = out.get("servo", ("angle", 0))[1]', "    servo.duty_ns(int(500000 + angle * 2000000 / 180))");
  if (has("wheels")) add('    verb, speed = out.get("wheels", ("forward", 0))', '    drive(-speed if verb == "back" else speed, speed if verb == "forward" else -speed)');
  if (has("pump")) add('    dose = out.get("pump")', "    if pump_off_at is not None and time.ticks_diff(now, pump_off_at) >= 0:", "        pump.value(0)", "        pump_off_at = None", "        pump_ready_at = time.ticks_add(now, PUMP_REST_MS)", "    if pump_ready_at is not None and time.ticks_diff(now, pump_ready_at) >= 0:", "        pump_ready_at = None", "    if dose and pump_off_at is None and pump_ready_at is None:", "        pump.value(1)", "        pump_off_at = time.ticks_add(now, int(dose[1] * 1000))");
  if (has("screen")) {
    const s = spec.screen ? SIGNAL[spec.screen] : undefined;
    const unit = s ? (s.unit === "°C" ? "C" : s.unit) : "";
    add('    alert = "screen" in out');
    if (s) add(`    v = r.get(${py(s.id)})`, s.toggle ? '    text = "--" if v is None else "YES" if v else "NO"' : `    text = "--" if v is None else "%d${unit === "%" ? "%%" : unit}" % round(v)`, `    screen.show(${py(s.label)}, text, alert)`);
    else add(`    screen.show(${py(spec.look.label)}, "!!" if alert else "OK", alert)`);
  }
  if (out.length === body) add("    pass");

  add("", "", "def safe():", '    """Everything that moves, heats or pumps goes off."""');
  const offs: string[] = [];
  if (has("pump")) offs.push("    pump.value(0)");
  if (has("wheels")) offs.push("    drive(0, 0)");
  if (has("buzzer")) offs.push("    buzzer.duty_u16(0)");
  if (has("lamp")) offs.push("    lamp.duty_u16(0)");
  if (has("servo")) offs.push("    servo.duty_u16(0)");
  if (has("lights")) offs.push("    lights.fill((0, 0, 0))", "    lights.write()");
  add(...(offs.length ? offs : ["    pass"]));

  add("", "", "def main():", "    try:", "        shown = time.ticks_ms()", "        while True:", "            now = time.ticks_ms()", "            r = read()", "            out = decide(r, now)", "            apply(out, r, now)",
    "            if time.ticks_diff(now, shown) >= 1000:", "                shown = now", "                print(r, out)", "            time.sleep_ms(50)", "    finally:", "        safe()", "", "", 'if __name__ == "__main__":', "    main()", "");
  return out.join("\n");
}
export const signalsOf = (spec: Spec) => SIGNALS.filter((s) => spec.parts.some((id) => PART[id].signals?.includes(s)));
