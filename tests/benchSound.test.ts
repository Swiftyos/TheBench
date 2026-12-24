// The sound level meter: the program that goes on the chip, run here against sounds of a known loudness. Limits are from IEC 61672-1, and Python itself gives a second opinion on the sums.
import { execFileSync } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import { calibrate, check, CHIPS, code, design, MICS, MODULES, NOTES, play, run, sums, turns, weight, type Mic, type Sound, type Unit } from "../src/bench/core/sound";
import { along } from "../src/bench/core/sound/parts";
import { python } from "../src/bench/things/electric-python";
vi.setConfig({ testTimeout: 90000 });
const { A, burst, exact, limit, TABLE } = weight, PICO = CHIPS.rp2040, BOTH = Object.values(MICS), MOD = MODULES.sen0232, failed = (f: { id: string; ok: boolean }[]) => f.filter((x) => !x.ok).map((x) => x.id);
const hear = (m: Mic, s: Sound, u: Unit = {}, more = {}) => run(code(m, PICO, more).text, PICO, play(s, m, u));

describe("the A curve", () => {
  it("matches the standard's table to a tenth of a dB", () => { for (const [hz, a] of TABLE) expect(Math.abs(A(exact(hz)) - a), `${hz} Hz`).toBeLessThan(0.051); });
  it("is drawn by the whole numbers on the chip, with the microphone's own fading in it, well inside class 2", () => { for (const m of BOTH) for (const [hz] of TABLE.filter(([h]) => h >= 25 && h <= 12500)) { const off = design(m).off(exact(hz)), [under, over] = limit(hz); expect(off, `${m.id} ${hz} Hz`).toBeGreaterThan(-under / 2); expect(off, `${m.id} ${hz} Hz`).toBeLessThan(over / 2); } });
});

describe("the program against sound of a known loudness", () => {
  it("shows every note from 63 Hz to 8 kHz right, from 40 to 110 dB(A), or says it's too loud", () => {
    const wrong: string[] = []; let numbers = 0, signs = 0;
    for (const m of BOTH) for (const hz of NOTES) for (let dba = 40; dba <= 110; dba += 10) { const f = exact(hz), x = hear(m, { kind: "tone", hz: f, dba, seconds: 1.2 }), real = dba - A(f), [under, over] = limit(hz), at = `${m.id} ${hz} Hz ${dba}`; // `real` is the loudness before the A curve
      if (x.loud) { signs++; if (real < 115) wrong.push(`${at}: said too loud at ${real.toFixed(0)} dB`); } else { numbers++; if (real > 121) wrong.push(`${at}: didn't say too loud`); if (x.number === null || x.number < dba - under || x.number > dba + over) wrong.push(`${at}: ${x.number} ${x.broke ?? ""}`); } }
    expect(wrong).toEqual([]); expect(numbers).toBeGreaterThan(100); expect(signs).toBeGreaterThan(5); // low notes that loud are past what the microphone takes
  });
  it("passes its own check with every microphone and module on every chip", () => { for (const m of [...BOTH, MOD]) for (const c of m.id === "ics43434" ? [PICO] : Object.values(CHIPS)) expect(check(m, c).filter((x) => !x.ok).map((x) => `${m.id} ${c.id}: ${x.says}`)).toEqual([]); });
  it("moves its needle at the right speed: slow for a short beep, and both when a note stops", () => {
    const m = MICS.inmp441, base = code(m, PICO, { bare: true }).text, watch = (say: string, s: Sound) => run(`${base}\nhigh = 0.0\ndef go():\n    global high\n    n = 0\n    while True:\n        listen()\n        high = max(high, lazy)\n        n += 1\n        if n % 10 == 0:\n            print("%.3f dB" % ${say})\ngo()\n`, PICO, play(s, m), { draws: 0 }).shown.map((x) => ({ at: x.at, v: parseFloat(x.words) }));
    for (const long of [0.05, 0.2, 0.5, 1]) { const v = watch("db(high)", { kind: "burst", dba: 95, long, seconds: 4 }).at(-1)!.v; expect(Math.abs(v - 95 - burst(long, 1)), `${long} s`).toBeLessThan(1); }
    const rate = (say: string, a: number, b: number) => { const l = watch(say, { kind: "burst", dba: 95, long: 1, seconds: 4 }), at = (t: number) => l.reduce((x, y) => (Math.abs(y.at - t) < Math.abs(x.at - t) ? y : x)), p = at(a), q = at(b); return (p.v - q.v) / (q.at - p.at); };
    expect(rate("fast()", 2.6, 3)).toBeGreaterThan(25); const slow = rate("slow()", 2.7, 3.8); expect(slow).toBeGreaterThan(3.4); expect(slow).toBeLessThan(5.3); // the standard's own limits
  });
  it("is within 1 dB for hiss and talk until their peaks are too much, and then says so", () => { for (const m of BOTH) for (const kind of ["pink", "talk"] as const) for (const dba of [50, 90, 96, 102, 108, 114]) { const x = hear(m, { kind, dba }), d = Math.abs(x.says.average! - x.truth.average); if (!x.loud) expect(d, `${m.id} ${kind} ${dba}`).toBeLessThan(1); if (dba > m.most - 6) expect(x.loud, `${m.id} ${kind} ${dba}`).toBe(true); if (dba <= m.most - 21) expect(x.loud, `${m.id} ${kind} ${dba}`).toBe(false); } });
  it("doesn't give a number that is mostly its own hiss", () => { for (const m of BOTH) for (const dba of [10, 25, 30]) { const x = hear(m, { kind: "quiet", dba }); expect(x.number, `${m.id} ${dba}`).toBeNull(); expect(x.quiet).toBe(true); } });
});

describe("the test can tell", () => {
  const m = MICS.inmp441;
  it("when it's set wrong", () => { for (const cal of [-2, 2]) expect(failed(check(m, PICO, { wants: { cal } })), `${cal} dB`).toEqual(expect.arrayContaining(["sound-notes", "sound-levels", "sound-real"])); });
  it("when the microphone is dead or joined to the wrong side", () => { for (const unit of [{ dead: true }, { wrongSide: true }]) expect(failed(check(m, PICO, { unit }))).toEqual(expect.arrayContaining(["sound-notes", "sound-levels", "sound-real", "sound-quick", "sound-honest"])); });
  it("when it has another part's program", () => {
    expect(failed(check(m, PICO, { text: code(MICS.ics43434, PICO).text }))).toContain("sound-fits"); expect(failed(check(m, PICO, { text: code(MOD, PICO).text }))).toContain("sound-notes"); expect(failed(check(MOD, PICO, { text: code(m, PICO).text }))).toContain("sound-notes"); expect(failed(check(MOD, PICO, { text: code(MOD, CHIPS["esp32-s3"]).text }))).toContain("sound-notes");
  });
  it("when it's the old way, highest less lowest as a share of full", () => {
    const old = `import array, math, time\nfrom machine import ADC, Pin\near = ADC(Pin(28))\ndef loud():\n    lo, hi, stop = 1, 0, time.ticks_add(time.ticks_ms(), 15)\n    while time.ticks_diff(stop, time.ticks_ms()) > 0:\n        v = ear.read_u16() / 65535\n        lo, hi = min(lo, v), max(hi, v)\n    return min(1, max(0, (hi - lo - 0.02) / 0.6))\nwhile True:\n    print("%d%%" % (loud() * 100))\n`;
    for (const part of [m, MOD]) expect(failed(check(part, PICO, { text: old }))).toEqual(expect.arrayContaining(["sound-notes", "sound-levels", "sound-real", "sound-quick", "sound-honest"]));
  });
  it("when it listens on the wrong pins, or forgets an import", () => {
    const t = code(m, PICO).text, q = code(MOD, PICO).text, all = ["sound-notes", "sound-levels", "sound-real", "sound-quick"];
    for (const text of [t.replace("sd=Pin(15)", "sd=Pin(16)"), t.replace("ws=Pin(14)", "ws=Pin(16)"), t.replace("sck=Pin(13), ws=Pin(14)", "sck=Pin(10), ws=Pin(11)"), t.replace(/^import .*\n/m, ""), t.replace(/^from machine .*\n/m, "")]) { expect(text).not.toBe(t); expect(failed(check(m, PICO, { text }))).toEqual(expect.arrayContaining(all)); }
    for (const text of [q.replace("Pin(28)", "Pin(27)"), q.replace(/^import .*\n/m, "")]) { expect(text).not.toBe(q); expect(failed(check(MOD, PICO, { text }))).toEqual(expect.arrayContaining(all)); }
    expect(failed(check(m, PICO, { wants: { pins: { SCK: 10, WS: 11, SD: 12 } } }))).toEqual([]); // other pins are fine if the wires go there too
  });
  it("when one step of drawing holds a module's clock up too long to catch a clap", () => {
    // Nothing runs until the screen is done, so a clap can start and fade meanwhile. Tried at 20 moments, 18 thousandths of a second apart.
    const t = code(MOD, PICO).text, p = play({ kind: "clap", dba: 85 }, MOD), worst = (stuck: number) => Math.min(...Array.from({ length: 20 }, (_, i) => run(t.replace("\nLOW =", `\ntime.sleep_ms(${i * 18})\nLOW =`), PICO, p, { stuck }).says.loudest! - 85));
    expect(worst(0.025)).toBeGreaterThan(-1); expect(worst(0.1)).toBeLessThan(-2.5); expect(failed(check(MOD, PICO, { stuck: 0.1 }))).toContain("sound-quick");
  });
  it("when the screen takes so long that sound is lost", () => { expect(failed(check(m, PICO, { draws: 0.12 }))).toEqual([]); expect(failed(check(m, PICO, { draws: 0.2 }))).toContain("sound-keeps"); });
});

describe("how far off it may be", () => {
  it("covers every microphone its maker would sell, and one number puts it right", () => { for (const m of BOTH) for (const sens of [-m.spread, m.spread]) { const x = hear(m, { kind: "tone", dba: 74 }, { sens }), off = x.number! - 74, { bought } = sums(m, PICO).off; expect(Math.abs(off)).toBeLessThan(bought); expect(Math.abs(off)).toBeGreaterThan(m.spread - 0.2); expect(failed(check(m, PICO, { unit: { sens }, wants: { cal: calibrate(74, x.number!) } })), `${m.id} ${sens}`).toEqual(m.id === "inmp441" && sens < 0 ? ["sound-levels"] : []); /* a dull INMP441 has more hiss for its sound, so it only starts at 44 dB(A), and says so */ } });
  it("covers the module and the worst the chip's voltage input does", () => { for (const c of Object.values(CHIPS)) for (const input of [-1, 1]) for (const dba of [40, 60, 72, 90, 110]) { const x = run(code(MOD, c).text, c, play({ kind: "tone", dba }, MOD, { off: input * MOD.spread }), { input }), { off, more } = sums(MOD, c); expect(Math.abs(x.number! - dba), `${c.id} ${dba}`).toBeLessThan(off.bought + (dba > 72 ? more.loud : 0) + 0.1); } });
  it("is honest that a microphone at the edge of its sheet can be just outside class 2 at 63 Hz", () => { const { more } = sums(MICS.inmp441, PICO), x = hear(MICS.inmp441, { kind: "tone", hz: exact(63), dba: 68 }, { low: -more.low }); expect(x.number! - 68).toBeLessThan(-1.8); expect(x.number! - 68).toBeGreaterThan(-2.5); });
  it("says an INMP441 can be 2 dB out at any note that isn't near 1 kHz, as figure 4 of its sheet has it", () => {
    const { more, says } = sums(MICS.inmp441, PICO); expect(more.mid).toBe(2); expect(says[0]).toContain("any note that isn't near 1 kHz");
    for (const hz of [250, 4000]) for (const mid of [-2, 2]) expect(Math.abs(hear(MICS.inmp441, { kind: "tone", hz: exact(hz), dba: 74 }, { mid }).number! - 74 - mid), `${hz} Hz`).toBeLessThan(0.3); expect(hear(MICS.inmp441, { kind: "tone", dba: 74 }, { mid: 2 }).number! - 74).toBeLessThan(0.1);
  });
  it("takes a small part of the chip's time, by the count", () => { for (const m of BOTH) for (const c of Object.values(CHIPS)) { const t = turns(code(m, c).text, c); expect(t.sample).toBeGreaterThan(200); expect(t.share).toBeLessThan(0.2); } });
});

describe("the same text in Python itself", () => {
  // Python's whole numbers never run out of room. So if the 32 bits here overflowed anywhere that matters, the two would differ.
  const SHIM = `import sys, json, base64, array as A, math
job = json.load(sys.stdin); words = A.array("i"); words.frombytes(base64.b64decode(job["words"])); at = [0]; said = []
class M: pass
def mod(n, **k):
    m = M(); m.__dict__.update(k); sys.modules[n] = m
class Done(Exception): pass
class I2S:
    RX, MONO, STEREO = 1, 10, 11
    def __init__(self, n, sck, ws, sd, mode, bits, format, rate, ibuf): assert (bits, rate, format) == (32, 32000, 10)
    def readinto(self, b):
        n = len(b) // 4
        if at[0] + n > len(words): raise Done()
        b[:] = words[at[0]:at[0] + n].tobytes(); at[0] += n
def viper(f):
    def go(raw, keep, n): return f(A.array("i", bytes(raw)), keep, n)
    return go
ms = lambda: at[0] * 1000 // 32000
mod("machine", I2S=I2S, Pin=lambda n: n); mod("micropython", viper=viper); mod("array", array=lambda t, l: list(l)); mod("time", ticks_ms=ms, ticks_us=lambda: at[0] * 1000000 // 32000, ticks_diff=lambda a, b: a - b)
g = {"ptr32": int, "print": said.append}
try: exec(job["text"], g)
except Done: pass
print(json.dumps([g["fast"](), g["slow"](), g["average"](), g["loudest"](), said[-1]]))`;
  it("gives the same answers, for quiet sound and for sound far past full", () => {
    for (const m of BOTH) for (const s of [{ kind: "pink", dba: 45, seconds: 1.5 }, { kind: "tone", hz: 2500, dba: 135 }, { kind: "tone", dba: 125 }, { kind: "tone", hz: 63, dba: 110 }, { kind: "pink", dba: 130, seconds: 1.5 }, { kind: "tone", hz: 8000, dba: 130 }] as Sound[]) {
      const p = play(s, m), { text } = code(m, PICO), here = run(text, PICO, p, { draws: 0 }), back = JSON.parse(execFileSync("python3", ["-I", "-c", SHIM], { input: JSON.stringify({ text, words: Buffer.from(p.words.buffer).toString("base64") }), encoding: "utf8" })) as [number, number, number, number, string], at = `${m.id} ${JSON.stringify(s)}`;
      [here.says.fast, here.says.slow, here.says.average, here.says.loudest].forEach((v, i) => expect(Math.abs(v! - (back[i] as number)), at).toBeLessThan(1e-9)); expect(/^TOO LOUD/.test(back[4]), at).toBe(here.loud);
    }
  });
});

describe("sound that fills the numbers right up", () => {
  // The virtual microphone flattens its peaks a little under full. A real one might not, so these samples are made here: full up, then full down.
  it("never runs out of room", () => {
    for (const m of BOTH) for (const hz of [63, 250, 1000, 2000, 2500, 3150, 4000]) {
      const words = Int32Array.from({ length: 32000 }, (_, i) => (i < 4096 ? 0 : (Math.sin((2 * Math.PI * hz * i) / 32000 + 0.3) >= 0 ? 2 ** 23 - 1 : -(2 ** 23)) << 8)), p = { sound: { kind: "tone", dba: 0 } as Sound, words, truth: () => ({ average: 0, loudest: 0 }) }, x = run(code(m, PICO).text, PICO, p, { draws: 0 });
      // A square wave is its odd notes: 4/π of full, then a third of that, a fifth, and so on. The microphone's own curve is already taken off here, so add back what the sums allow for it.
      let all = 0; for (let n = 1; n * hz < 16000; n += 2) all += 10 ** ((A(n * hz) + design(m).off(n * hz) - along(m.hears, n * hz) + along(m.hears, 1000)) / 10) * (4 / Math.PI / n) ** 2; const want = 94 - m.sens + 10 * Math.log10(all);
      expect(x.loud, `${m.id} ${hz}`).toBe(true); expect(Math.abs(x.says.average! - want), `${m.id} ${hz} Hz: ${x.says.average} for ${want}`).toBeLessThan(1);
    }
  });
});

describe("the small Python's fast part", () => {
  const fast = (body: string, head = "a: int, p: ptr32") => python(`import micropython\n@micropython.viper\ndef f(${head}) -> int:\n${body.split("\n").map((l) => `    ${l}`).join("\n")}\n`, { micropython: { viper: (f: unknown) => f } });
  it("wraps round at 32 bits, as the chip does", () => { const p = Int32Array.from([5, 6]); expect(fast("return a * a").call("f", 70000, p)).toBe(Math.imul(70000, 70000)); expect(fast("x = a + 1\nreturn x >> 1").call("f", 2 ** 31 - 1, p)).toBe(-(2 ** 30)); expect(fast("p[1] = p[0] - a\nreturn p[1]").call("f", 9, p)).toBe(-4); expect(p[1]).toBe(-4); });
  it("refuses what the chip would refuse", () => { for (const [body, head] of [["return a * 1.5"], ["x = [1]\nreturn 0"], ["return b"], ["return p + 1"], ["a, x = 1, 2\nreturn x"], ["return a", "a"], ["return a", "a: int = 1"], ["return a", "a: int, b: int, c: int, d: int, e: int"], ["return a >> 40"], ["return 9999999999"]]) expect(() => fast(body, head), body).toThrow(); expect(() => fast("return p[a]").call("f", 7, new Int32Array(2))).toThrow(/place 7 of 2/); });
  it("knows import, named values and @", () => { const p = python("from box import two\ndef add(a, b=1):\n    return a - b\nx = add(b=2, a=9)\ny = two(3, by=4)\n@twice\ndef g(n):\n    return n + 1\nz = g(1)\n", { box: { two: (a: number, o: { by: number }) => a * o.by }, twice: (f: (n: number) => number) => (n: number) => 2 * f(n) }); expect([p.get("x"), p.get("y"), p.get("z")]).toEqual([7, 12, 4]); expect(() => python("import nothing_like_it\n")).toThrow(/no nothing_like_it to import/); });
});
