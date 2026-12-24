// Whole chips, made of the parts, and the world each one is tried out in: a monitor, a Pico, a loudspeaker, somebody at the serial port. The chip is printed as Verilog; the world is only simulated.
import { cat, module, wide, type Bits, type Mod } from "./hdl";
import { computer, type Computer, type Core } from "./cpu";
import { gpu, type Gpu, type Look } from "./gpu";
import { beat, pico, reader, spi, wake } from "./serial";
import { amp, buzz, ear, i2s, period, player, synth, type Voices } from "./sound";
import { dvi, monitor, PINS } from "./video";

/** How the picture leaves: 4 bits a colour for a VGA socket, the same with a pixel clock for a DVI chip, or 10 bits a colour for the board's own serialisers. */
export type Video = "vga" | "rgb" | "tmds";
/** How sound leaves: one fast-switching pin, or three wires to an amplifier board. */
export type Audio = "pin" | "i2s";
export type Plan =
  | { kind: "gpu"; hz: number; gpu: Gpu; video: Video; look: Look }
  | { kind: "cpu"; hz: number; core: Core; ram: number; words: number[]; keys: number; low: boolean }
  | { kind: "sound"; hz: number; voices: Voices["voices"]; audio: Audio; tune: number[] }
  | { kind: "console"; hz: number; gpu: Gpu; video: Video; look: Look; ram: number; words: number[]; keys: number; low: boolean; voices: Voices["voices"]; audio: Audio };
export const TOPS = { gpu: "gpu_chip", cpu: "cpu_chip", sound: "sound_chip", console: "console_chip" } as const;
export const perSample = (p: { hz: number; audio: Audio }) => period(p.hz, p.audio === "i2s");
export const program = (p: Extract<Plan, { words: number[] }>): Computer => ({ core: p.kind === "cpu" ? p.core : "rv32", ram: p.ram, hz: p.hz, keys: p.keys, low: p.low, console: p.kind === "console" });

type Make = Parameters<Parameters<typeof module>[2]>[0];
const picture = (m: Make, video: Video, g: Record<string, Bits>) => {
  if (video === "tmds") { const t = m.use("dvi", dvi(), { hsync: g.hsync, vsync: g.vsync, de: g.de, red: g.red, green: g.green, blue: g.blue }); for (const c of ["red", "green", "blue"]) m.out(`tmds_${c}`, t[`tmds_${c}`], "sent lowest bit first"); return; }
  m.out("hsync", g.hsync, "low between lines"); m.out("vsync", g.vsync, "low between pictures"); if (video === "rgb") m.out("de", g.de, "high while the picture is visible"); for (const c of ["red", "green", "blue"]) m.out(c, g[c], PINS[c]);
};
const noise = (m: Make, p: { hz: number; audio: Audio }, sample: Bits) => { if (p.audio === "pin") m.out("speaker", m.use("buzz", buzz(), { sample }).pin, "one fast pin whose average is the sound"); else { const o = m.use("i2s", i2s(perSample(p)), { sample }); m.out("bclk", o.bclk, "one tick for every bit of sound"); m.out("lrclk", o.lrclk, "low for the left side"); m.out("din", o.din, "the bits of the sound, highest first"); } };
/** The chip itself: everything that ends up inside the FPGA apart from the clock generator and the pin drivers. */
export const chip = (p: Plan): Mod => {
  const wired = (m: Make) => { const s = m.use("spi", spi(), { sck: m.in("sck", 1, "from the Pico"), mosi: m.in("mosi", 1, "data from the Pico, one bit at each rise of sck"), cs: m.in("cs", 1, "low while words are being sent") }); return s; }, awake = (m: Make) => m.use("wake", wake(), { steady: m.in("steady", 1, "the clock has settled") }).on;
  if (p.kind === "gpu") return module(TOPS.gpu, "A small graphics chip: drawing commands come in by SPI, a picture goes out.", (m) => { const on = awake(m), s = wired(m), g = m.use("gpu", gpu(p.gpu, p.look), { on, w: s.w, push: s.push, stop: s.stop }); picture(m, p.video, g); m.out("ready", g.ready, "tells the Pico there is room for 128 more words"); m.out("late", g.late, "too much was asked for in one row"); });
  if (p.kind === "cpu") return module(TOPS.cpu, "A small computer with its program built in.", (m) => { const on = awake(m), c = m.use("computer", computer(program(p), p.words), { on, rx: m.in("rx", 1, "serial in"), keys: m.in("keys", p.keys, "the buttons, 1 while pressed") }); m.out("tx", c.tx, "serial out"); m.out("leds", c.leds, "the lights, 1 for lit"); m.out("stopped", c.stopped, "the program has ended"); m.out("fault", c.fault, "it met something it couldn't do"); });
  if (p.kind === "sound") return module(TOPS.sound, "A small synthesiser. It plays its own tune until a Pico sends it something.", (m) => { const on = awake(m), s = wired(m), t = m.use("player", player(p.tune, p.hz), { on, w_in: s.w, push_in: s.push }), v = m.use("synth", synth({ voices: p.voices, per: perSample(p) }), { on, w: t.w, push: t.push }); noise(m, p, v.sample); });
  return module(TOPS.console, "A games console: a processor, graphics, sound and buttons.", (m) => {
    const on = awake(m), room = m.later("room"), frame = m.later("frame", 1, "a new picture starts"), c = m.use("computer", computer(program(p), p.words), { on, rx: m.in("rx", 1, "serial in"), keys: m.in("keys", p.keys, "the buttons, 1 while pressed"), room, frame }), g = m.use("gpu", gpu(p.gpu, p.look), { on, w: c.word, push: c.push, stop: 0 }), was = m.reg("was", 1, 1); m.clock(() => was.set(g.vsync)); room.is(g.ready); frame.is(was.and(g.vsync.not()));
    const v = m.use("synth", synth({ voices: p.voices, per: perSample(p) }), { on, w: cat(c.snd_at, c.word.low(12)), push: c.snd_we }); picture(m, p.video, g); noise(m, p, v.sample); m.out("tx", c.tx, "serial out"); m.out("leds", c.leds, "the lights, 1 for lit"); m.out("late", g.late, "too much was asked for in one row"); m.out("stopped", c.stopped, "the program has ended");
  });
};
/** The chip on an imaginary bench. Everything outside it only touches its pins. */
export const world = (p: Plan, top = chip(p)): Mod => module("world", "The chip and what is plugged into it.", (m) => {
  const ins: Record<string, Bits | number> = { steady: 1 }, ready = p.kind === "gpu" ? m.later("ready") : undefined; if (p.kind === "gpu" || p.kind === "sound") Object.assign(ins, m.use("pico", pico(128), { ready: ready ?? 1 })); if (p.kind === "cpu" || p.kind === "console") Object.assign(ins, { rx: m.in("typed", 1, "serial line into the chip"), keys: m.in("keys", p.keys) });
  const c = m.use("chip", top, ins); ready?.is(c.ready);
  if (p.kind === "gpu" || p.kind === "console") m.use("monitor", monitor(p.video === "tmds" ? "dvi" : "vga"), Object.fromEntries((p.video === "tmds" ? ["tmds_red", "tmds_green", "tmds_blue"] : ["hsync", "vsync", "red", "green", "blue"]).map((k) => [k, c[k]])));
  if (p.kind === "cpu" || p.kind === "console") m.use("reader", reader(beat(p.hz)), { tx: c.tx });
  if (p.kind === "sound" || p.kind === "console") { if (p.audio === "pin") m.use("ear", ear(perSample(p), p.hz > 18e6 ? 8 : 7), { pin: c.speaker }); else m.use("amp", amp(), { bclk: c.bclk, lrclk: c.lrclk, din: c.din }); }
});
/** The chip, something to feed it, and a running total of everything its pins do. A Verilog simulator has to end on the same total as this one. */
export const trial = (p: Plan, words: number[], ticks: number): Mod => module("trial", "The chip, something to feed it, and a running total of everything its pins do.", (m) => {
  const ready = p.kind === "gpu" ? m.later("ready") : undefined, c = m.use("chip", chip(p), { steady: 1, ...(ready ? m.use("pico", pico(128, words), { ready }) : p.kind === "sound" ? { sck: 0, mosi: 0, cs: 1 } : { rx: 1, keys: 0 }) }); ready?.is(c.ready);
  const t = m.reg("t", wide(ticks), 0, "ticks so far"), sum = m.reg("sum", 32, 1), done = m.wire("over", t.eq(ticks)); let at = 0; const next = Object.values(c).reduce((s, b) => { const k = at; at = (at + b.w) % 22; return s.xor(b.zx(32).shl(k)); }, cat(sum.low(31), sum.top().xor(sum.at(21)).xor(sum.at(1)).xor(sum.at(0))));
  m.clock(() => m.when(done.not(), () => { t.set(t.add(1)); sum.set(next); }), "turn the total a step and mix in the pins"); m.out("total", sum); m.out("done", done);
});
