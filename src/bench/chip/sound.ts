// A small synthesiser. All voices share one multiplier and take turns: there are hundreds of ticks between samples and each voice needs eight.
import { both, cat, choose, either, module, num, rep, wide, type Bits, type Mod } from "./hdl";

export type Voices = { voices: 1 | 2 | 4 | 8; /** Ticks between samples. */ per: number };
/** Words are a register number in the top 4 bits and a value in the other 12. */
export const KNOBS = { voice: 0, low: 1, high: 2, shape: 3, pace: 4, strike: 5, hold: 6, cutoff: 7, filter: 8, rest: 14, again: 15 } as const;
export const WAVES = ["sine", "triangle", "saw", "pulse", "noise"] as const; export type Wave = (typeof WAVES)[number];
export const FILTERS = ["off", "low", "band", "high"] as const; export type Filter = (typeof FILTERS)[number];
/** Sixteen speeds for the envelope, in seconds, each about 1.6 times the last. */
export const PACES = Array.from({ length: 16 }, (_, i) => 0.006 * 1.62 ** i);
/** Ticks between samples that come nearest 48,000 a second. The I2S signal has 32 bits a sample of two halves each, so there it must be a multiple of 64. */
export const period = (hz: number, i2s: boolean) => (i2s ? Math.max(1, Math.round(hz / 48000 / 64)) * 64 : Math.round(hz / 48000));
/** How fast a voice's counter must step for this pitch. */
export const pitch = (f: number, rate: number) => Math.round((f / rate) * 2 ** 24);

/** Notes by name, A4 being 440 Hz. */
export const note = (n: string): number => { const q = /^([A-G])(#?)(\d)$/.exec(n); if (!q) throw new Error(`${n} isn't a note`); return 440 * 2 ** (("C D EF G A B".indexOf(q[1]) + (q[2] ? 1 : 0) - 9) / 12 + Number(q[3]) - 4); };

/** The words for each thing the sound part can be told. The Pico program has the same functions. */
export const tell = (rate: number) => ({
  voice: (v: number) => [(KNOBS.voice << 12) | v], tone: (f: number) => { const p = Math.min(2 ** 24 - 1, pitch(f, rate)); return [(KNOBS.low << 12) | (p & 4095), (KNOBS.high << 12) | (p >> 12)]; }, shape: (w: Wave, width = 0.5) => [(KNOBS.shape << 12) | (WAVES.indexOf(w) << 8) | Math.round(width * 255)],
  /** Seconds to rise, to fall to the held level, and to die away. */ pace: (rise: number, fall: number, end: number) => [(KNOBS.pace << 12) | [rise, fall, end].reduce((s, t) => s * 16 + PACES.reduce((b, p, i) => (Math.abs(Math.log(p / t)) < Math.abs(Math.log(PACES[b] / t)) ? i : b), 0), 0)],
  hold: (level: number) => [(KNOBS.hold << 12) | Math.round(level * 255)], strike: (loud: number) => [(KNOBS.strike << 12) | 256 | Math.round(loud * 255)], stop: () => [KNOBS.strike << 12],
  /** Where the filter works, up to a sixth of the sample rate, and how sharply: 0.7 is smooth, 4 whistles. */ filter: (kind: Filter, f = 2000, sharp = 0.7) => [(KNOBS.cutoff << 12) | Math.min(4095, Math.round(2 * Math.sin(Math.PI * Math.min(f / rate, 1 / 6)) * 4096)), (KNOBS.filter << 12) | (FILTERS.indexOf(kind) << 8) | Math.min(255, Math.max(32, Math.round(128 / sharp)))],
  rest: (ms: number) => [(KNOBS.rest << 12) | Math.min(4095, Math.max(1, Math.round(ms)))], again: () => [KNOBS.again << 12],
});

export const synth = (o: Voices): Mod => module("synth", `${o.voices} voice${o.voices > 1 ? "s" : ""} with envelopes and one filter, a sample every ${o.per} ticks.`, (m) => {
  const V = o.voices, vb = wide(V - 1), on = m.in("on", 1, "low until the chip is ready"), w = m.in("w", 16, "a register number and a value"), push = m.in("push", 1, "a word is there"), reg = m.wire("knob", w.top(4)), val = m.wire("val", w.low(12)), at = (k: keyof typeof KNOBS) => push.and(reg.eq(KNOBS[k]));
  m.note("What each voice should do. Written from outside, read by the voices in turn.");
  const cur = m.reg("cur", vb, 0, "the voice being set"), low = m.reg("low_half", 12), gate = m.reg("gate", V, 0, "voices held down"), hit = m.reg("hit", V, 0, "voices just struck"), k = m.reg("k", 4, 0, "step within a voice"), v = m.reg("v", vb, 0, "voice being worked out"), run = m.reg("run_", 1), filt = m.reg("filt", 1, 0, "the filter's turn"), go = both(run, filt.not()), step = (n: number) => m.wire("step" + n, go.and(k.eq(n))), S = [0, 1, 2, 3, 4, 5, 6, 7].map(step), bit = (x: Bits) => cat(...Array.from({ length: V }, (_, i) => x.eq(V - 1 - i)));
  const pitches = m.mem("pitches", 24, V, { apart: true, data: [0] }), shapes = m.mem("shapes", 11, V, { apart: true, data: [0] }), paces = m.mem("paces", 12, V, { apart: true, data: [0] }), levels = m.mem("levels", 16, V, { apart: true, data: [0], lane: 8, says: "how loud to strike, and where to hold" });
  const cut = m.reg("cut", 12, 4095, "where the filter works"), soft = m.reg("soft", 8, 181, "how smoothly"), mode = m.reg("mode", 2, 0, "0 off, 1 low, 2 band, 3 high"); m.clock(() => {
    m.when(at("voice"), () => cur.set(val.low(vb))); m.when(at("low"), () => low.set(val)); m.when(at("high"), () => m.store(pitches, cur, cat(val, low))); m.when(at("shape"), () => m.store(shapes, cur, val.low(11))); m.when(at("pace"), () => m.store(paces, cur, val)); m.when(either(at("strike").and(val.at(8)), at("hold")), () => m.store(levels, cur, cat(val.low(8), val.low(8)), cat(at("strike"), at("hold"))));
    m.when(at("cutoff"), () => cut.set(val)); m.when(at("filter"), () => { mode.set(val.at(9, 8)); soft.set(val.low(8)); });
    const me = bit(cur), done = S[7].sx(V).and(bit(v)).not(); hit.set(hit.and(done).or(at("strike").and(val.at(8)).sx(V).and(me))); m.when(at("strike"), () => gate.set(gate.and(me.not()).or(val.at(8).sx(V).and(me))));
  });
  m.note("What each voice is doing now.");
  const tones = m.mem("tones", 32, V, { apart: true, data: [0], says: "a counter that wraps round once per wave, with a held bit of noise on top" }), louds = m.mem("louds", 25, V, { apart: true, data: [0], says: "how loud, with a flag while rising on top" }), inc = m.read("inc", pitches, v, S[0]), shape = m.read("shape", shapes, v, S[0]), pace = m.read("pace", paces, v, S[0]), level = m.read("level", levels, v, S[0]), tone = m.read("tone", tones, v, S[0]), loud = m.read("loud", louds, v, S[0]);
  const ph = m.reg("ph", 24, 0, "where along the wave"), fuzz = m.reg("fuzz", 8), dice = m.reg("dice", 23, 1, "a shift register that never repeats for eight million steps"), next = m.wire("next", tone.low(24).add(inc)); m.clock(() => { m.when(S[1], () => { ph.set(next); fuzz.set(next.at(20).xor(tone.at(20)).pick(dice.low(8), tone.top(8))); }); dice.set(cat(dice.low(22), dice.at(22).xor(dice.at(17)))); });
  const table = m.mem("sines", 16, 256, { data: Array.from({ length: 256 }, (_, i) => Math.round(32767 * Math.sin(((i + 0.5) * Math.PI) / 512))), apart: true, says: "a quarter of a sine wave" }), quarter = m.read("quarter", table, ph.at(21, 14).xor(rep(ph.at(22), 8)), S[2]), wave = m.reg("wave", 16), kind = shape.top(3);
  m.clock(() => m.when(S[3], () => wave.set(choose(kind, [quarter.xor(rep(ph.top(), 16)), cat(ph.at(22).xor(ph.top()).not(), ph.at(21, 7).xor(rep(ph.top(), 15))), cat(ph.top().not(), ph.at(22, 8)), ph.top(8).lt(shape.low(8)).pick(num(0x6000, 16), num(-0x6000, 16)), cat(fuzz, fuzz)]))));
  m.note("The envelope: up in a straight line, then towards the held level or silence, slower the nearer it gets.");
  const held = m.reg("held", 1, 0, "this voice is held down"), struck = m.reg("struck", 1, 0, "and was just struck"), rising = m.wire("rising", loud.top().or(struck)), now = loud.low(24), C = PACES.map((t) => Math.min(32767, Math.round(2 ** 23 / (t * 48000)))), slow = m.wire("slow", choose(rising.pick(pace.top(4), held.pick(pace.at(7, 4), pace.low(4))), C.map((c) => num(c, 15))), "how much of the way to go in a sample"), aim = m.wire("aim", held.pick(cat(level.low(8), num(0, 16)), num(0, 24))), far = now.zx(25).sub(aim.zx(25)).top(16), ma = m.reg("ma", 16), mb = m.reg("mb", 16), prod = m.reg("prod", 32), up = m.wire("up", now.zx(25).add(cat(mb.low(15), num(0, 1)).zx(25)), "mb still holds how much"), full = m.wire("full", level.top(8).zx(9).lt(up.top(9)), "as loud as it was struck"), near = m.wire("near", either(ma.none(), ma.all()), "ma still holds how far there is to go"), soon = m.reg("soon", 25, 0, "the new loudness");
  m.clock(() => { m.when(S[1], () => { held.set(gate.and(bit(v)).any()); struck.set(hit.and(bit(v)).any()); }); m.when(S[4], () => soon.set(rising.pick(full.pick(cat(num(0, 1), level.top(8), num(0xffff, 16)), cat(num(1, 1), up.low(24))), cat(num(0, 1), near.pick(aim, now.sub(cat(prod.at(30).sx(7), prod.at(30, 15), prod.at(14).or(1)))))))); m.when(S[7], () => { m.store(tones, v, cat(fuzz, ph)); m.store(louds, v, soon); }); });
  m.note("The filter keeps two running totals, so it can give the low, middle or high part of the sound.");
  const mix = m.reg("mix", 16 + vb, 0, "the voices added up"), lo = m.reg("lo", 24), mid = m.reg("mid", 24), hi = m.reg("hi", 24), t = m.reg("t", wide(o.per - 1)), F = (n: number) => filt.and(k.eq(n)), input = V > 1 ? mix.top(16) : mix.at(15, 0), out = m.reg("out", 16), tick = m.reg("tick_"), part = m.wire("part", choose(mode, [cat(input.sx(18), num(0, 6)), lo, mid, hi])), over = m.wire("over", part.top(3).eq(rep(part.top(), 3)).not()), share = prod.at(30, 9).sx(24);
  m.clock(() => {
    m.when(S[2], () => { ma.set(far); mb.set(slow.zx(16)); }); m.when(S[5], () => { ma.set(wave); mb.set(cat(num(0, 1), soon.at(23, 9))); }); m.when(either(F(0), F(5)), () => mb.set(cat(num(0, 1), cut, num(0, 3)))); m.when(F(0), () => ma.set(mid.top(16))); m.when(F(2), () => mb.set(cat(num(0, 1), soft, num(0, 7)))); m.when(F(5), () => ma.set(hi.top(16)));
    prod.set(ma.muls(mb)); m.when(F(2), () => lo.set(lo.add(share.shl(2)))); m.when(F(4), () => hi.set(cat(input.sx(18), num(0, 6)).sub(lo).sub(share.shl(3)))); m.when(F(7), () => mid.set(mid.add(share.shl(2)))); m.when(F(8), () => out.set(over.pick(cat(part.top(), rep(part.top().not(), 15)), part.at(21, 6))));
    tick.set(F(8)); m.when(t.eq(o.per - 1), () => { t.set(0); run.set(on); mix.set(0); v.set(0); k.set(0); filt.set(0); }, () => { t.set(t.add(1)); m.when(run, () => m.when(filt, () => m.when(k.eq(8), () => { run.set(0); filt.set(0); k.set(0); }, () => k.set(k.add(1))), () => m.when(k.eq(7), () => { k.set(0); mix.set(mix.add(prod.at(30, 15).sx(16 + vb))); m.when(v.eq(V - 1), () => filt.set(1), () => v.set(v.add(1))); }, () => k.set(k.add(1))))); });
  });
  m.out("sample", out, "the sound, 16 bits signed"); m.out("tick", tick, "a new sample is ready");
});

/** One pin, switched so fast that its average is the sound. A resistor and a capacitor do the averaging. */
export const buzz = (): Mod => module("buzz", "Turns samples into one fast-switching pin whose average is the sound.", (m) => { const s = m.in("sample", 16, "the sound, 16 bits signed"), sum = m.reg("sum", 17, 0, "what is owed; the top bit is the pin"); m.clock(() => sum.set(sum.low(16).zx(17).add(cat(s.top().not(), s.low(15)).zx(17)))); m.out("pin", sum.top(), "on for as much of the time as the sound is high"); });
/** Three wires for an amplifier board: the bits start one clock after the side changes, highest first. */
export const i2s = (per: number): Mod => module("i2s", "Sends samples to an amplifier by I2S, the same to both sides.", (m) => {
  const s = m.in("sample", 16, "the sound, 16 bits signed"), half = per / 64, t = m.reg("t", wide(half - 1)), n = m.reg("n", 6, 0, "half bits: the lowest is the clock"), bits = m.reg("bits", 16), last = m.wire("last", half > 1 ? t.eq(half - 1) : num(1, 1)); m.clock(() => m.when(last, () => { t.set(0); n.set(n.add(1)); m.when(n.at(0), () => bits.set(n.low(5).eq(1).pick(s, cat(bits.low(15), num(0, 1))))); }, () => t.set(t.add(1))));
  m.out("bclk", n.at(0), "one tick for every bit"); m.out("lrclk", n.at(5), "low for the left side"); m.out("din", bits.top(), "the bits, highest first");
});

/** Plays a list of words with rests between them, until somebody sends words from outside. */
export const player = (tune: number[], hz: number): Mod => module("player", "Plays the built-in tune by itself, and gives way as soon as a Pico sends something.", (m) => {
  const on = m.in("on", 1, "low until the chip is ready"), w = m.in("w_in", 16, "a word from the Pico"), push = m.in("push_in", 1, "it is there"), depth = Math.max(2, 2 ** Math.ceil(Math.log2(tune.length))), notes = m.mem("tune", 16, depth, { data: tune, says: "register words, rests and a jump back to the start" }), at = m.reg("at", wide(depth - 1)), ready = m.reg("ready"), left = m.reg("left", 12, 0, "thousandths of a second to rest"), ms = Math.round(hz / 1000), t = m.reg("t", wide(ms - 1)), mute = m.reg("mute", 1, 0, "somebody else is playing"), word = m.read("word", notes, at), op = word.top(4), rest = op.eq(KNOBS.rest), again = op.eq(KNOBS.again), play = m.wire("play", both(on, ready, left.none(), mute.not()));
  m.clock(() => { m.when(push, () => mute.set(1)); m.when(t.eq(ms - 1), () => { t.set(0); m.when(left.any(), () => left.set(left.sub(1))); }, () => t.set(t.add(1))); ready.set(play.not().and(on)); m.when(play, () => { at.set(again.pick(0, at.add(1))); m.when(rest, () => left.set(word.low(12))); }); });
  m.out("w", mute.or(push).pick(w, word), "a word for the synth"); m.out("push", push.or(both(play, rest.not(), again.not())), "it is there");
});

// The two below stand in for the outside world: simulated, never printed.
/** Records samples, whichever way they come. The tape goes round after 65,536. */
const tape = (m: Parameters<Parameters<typeof module>[2]>[0], s: Bits, keep: Bits) => { const mem = m.mem("tape", 16, 65536), n = m.reg("n", 32, 0, "samples so far"); m.clock(() => m.when(keep, () => { m.store(mem, n.low(16), s); n.set(n.add(1)); })); };
/** A resistor and a capacitor on the fast-switching pin, looked at once a sample. shift sets the time it takes: 2^shift ticks. */
export const ear = (per: number, shift: number): Mod => module("ear", "A resistor and a capacitor, then a listener.", (m) => { const pin = m.in("pin"), y = m.reg("y", 24, 0x800000), t = m.reg("t", wide(per - 1)), last = t.eq(per - 1); m.clock(() => { y.set(y.sub(y.shr(shift)).add(pin.pick(num(Math.floor((2 ** 24 - 1) / 2 ** shift), 24), num(0, 24)))); t.set(last.pick(num(0, t.w), t.add(1))); }); tape(m, y.top(16).xor(0x8000), last); });
/** An I2S amplifier: takes a bit at each rise of the clock. The first bit after the side changes is the last one of the word before. */
export const amp = (): Mod => module("amp", "An amplifier board listening to the three I2S wires.", (m) => {
  const bclk = m.in("bclk"), lr = m.in("lrclk"), din = m.in("din"), was = m.reg("was"), side = m.reg("side"), bits = m.reg("bits", 16), n = m.reg("count", 6), rise = bclk.and(was.not()), turn = rise.and(lr.ne(side)), more = cat(bits.low(15), din), word = m.wire("word", n.lt(16).pick(more, bits), "sixteen bits, however many clocks a side gets"); m.clock(() => { was.set(bclk); m.when(rise, () => { side.set(lr); bits.set(word); m.when(turn, () => n.set(0), () => m.when(n.ne(63), () => n.set(n.add(1)))); }); }); tape(m, word, turn.and(side.not()));
});
export const recorder = (): Mod => module("recorder", "Keeps every sample.", (m) => tape(m, m.in("sample", 16), m.in("tick")));
