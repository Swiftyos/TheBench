// Sound of a known loudness, a microphone as its data sheet has it, and a chip that runs the program's own text. What it shows can then be held against what was played.
// Sounds are made as a list of notes, so how loud one is comes from the standard's own curve and never from the meter's sums.
import { python, type Value } from "../../things/electric-python";
import { FULL, RATE } from "./design";
import { isModule, turns } from "./code";
import { along, type Chip, type Mic, type Module } from "./parts";
import { A, db, FAST, P0, power, share } from "./weight";

export type Sound = { kind: "tone" | "pink" | "talk" | "clap" | "burst" | "quiet"; /** dB(A). For a clap it's the highest fast reading; for a burst, the note it is cut from. */ dba: number; /** For a tone. */ hz?: number; /** For a burst, s. */ long?: number; /** How long to play, s. */ seconds?: number; seed?: number };
/** How this one differs from an ordinary one, dB. */
export type Unit = { sens?: number; low?: number; high?: number; /** Every note but those near 1 kHz, the shape of the INMP441 sheet's figure 4. */ mid?: number; hiss?: number; /** The module's own error. */ off?: number; /** The chip's voltage input: how much of its error it has, -1 to 1. */ input?: number; dead?: boolean; /** Joined to the wrong side: its L/R pin is up. */ wrongSide?: boolean };
export type Played = { sound: Sound; /** Samples as the chip gets them, 32 bits each. */ words: Int32Array; /** Volts out of a module, one for each. */ volts?: Float32Array;
  /** What a perfect meter would show for the part between two samples. */ truth(from: number, to: number): { average: number; loudest: number } };

const dice = (seed: number) => { let a = (seed * 0x9e3779b1) | 0; const one = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { one, bell: () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(2 * Math.PI * one()) }; };
/** Splits a sound into its notes, or puts it together again. */
function notes(re: Float64Array, im: Float64Array, back = false): void {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  const c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { c[i] = Math.cos((2 * Math.PI * i) / n); s[i] = (back ? 1 : -1) * Math.sin((2 * Math.PI * i) / n); }
  for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, by = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const u = i + k, v = u + h, a = c[k * by], b = s[k * by], x = re[v] * a - im[v] * b, y = re[v] * b + im[v] * a; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** What a perfect meter's fast needle does, from the weighed pressure at each sample. */
const needle = (p: Float64Array, q = 0): Float32Array => { const out = new Float32Array(p.length), k = 1 - Math.exp(-1 / RATE / FAST); for (let i = 0; i < p.length; i++) out[i] = q += (p[i] * p[i] - q) * k; return out; };
const FINE = 2 * RATE; // sounds are made at twice the rate, so the truth has the notes the microphone misses

/** Pressure in Pa as it reaches the microphone's own numbers, and the same sound weighed by the A curve for the truth. */
function make(s: Sound, hears: (hz: number) => number): { heard: Float64Array; weighed: Float64Array } {
  const secs = s.seconds ?? (s.kind === "talk" ? 4 : s.kind === "tone" ? 1.6 : 3), rnd = dice(s.seed ?? 1);
  if (s.kind === "tone") { const f = s.hz ?? 1000, n = Math.round(secs * RATE), top = P0 * 10 ** (s.dba / 20) * Math.SQRT2, mic = 10 ** (hears(f) / 20) / share(f), heard = new Float64Array(n), weighed = new Float64Array(n); for (let i = 0; i < n; i++) { const v = top * Math.sin((2 * Math.PI * f * i) / RATE); weighed[i] = v; heard[i] = v * mic; } return { heard, weighed }; }
  const n = 2 ** Math.ceil(Math.log2(secs * FINE)), re = new Float64Array(n), im = new Float64Array(n), at = Math.round(1.5 * FINE);
  if (s.kind === "burst") { const len = Math.round((s.long ?? 0.2) * FINE); for (let i = 0; i < len; i++) re[at + i] = Math.sin((2 * Math.PI * 4000 * i) / FINE); }
  else if (s.kind === "clap") for (let i = 0; i < 0.5 * FINE; i++) { const t = i / FINE; re[at + i] = rnd.bell() * (1 - Math.exp(-t / 0.0004)) * (Math.exp(-t / 0.004) + 0.05 * Math.exp(-t / 0.06)); } // the hands, then the room
  else for (let i = 0; i < n; i++) re[i] = rnd.bell();
  notes(re, im);
  // Each kind of noise by how strong its notes are. Talking: level to 500 Hz and then falling 9 dB for each doubling, which is roughly what long recordings of speech average to.
  const tilt = (f: number): number => (s.kind === "burst" ? 1 : f < 20 || f > 20000 ? 0 : s.kind === "clap" ? Math.sqrt(1 / (1 + (900 / f) ** 4) / (1 + (f / 3500) ** 2)) : s.kind === "talk" ? (f < 90 ? 0 : 1 / Math.sqrt(1 + (f / 500) ** 3)) : 1 / Math.sqrt(f));
  for (let i = 0; i < n; i++) { const f = (Math.min(i, n - i) * FINE) / n, g = tilt(f); re[i] *= g; im[i] *= g; }
  if (s.kind === "talk") { notes(re, im, true); for (let i = 0; i < n; i++) { const t = i / FINE, word = Math.max(0, Math.sin(2 * Math.PI * 0.6 * t + 1) + 0.75); re[i] *= 0.02 + word * (0.5 - 0.5 * Math.cos(2 * Math.PI * 4 * t)) ** 1.5; im[i] = 0; } notes(re, im); } // four syllables a second, with gaps between the words
  const wr = new Float64Array(n), wi = new Float64Array(n), half = n / 2, hr = new Float64Array(half), hi = new Float64Array(half);
  for (let i = 0; i < n; i++) { const f = (Math.min(i, n - i) * FINE) / n, a = f ? share(f) : 0; wr[i] = re[i] * a; wi[i] = im[i] * a; }
  for (let i = 0; i < half; i++) { const j = i < half / 2 ? i : i + half, f = (Math.min(i, half - i) * RATE) / half, g = i === half / 2 || !f ? 0 : 10 ** (hears(f) / 20) / 2; hr[i] = re[j] * g; hi[i] = im[j] * g; }
  notes(wr, wi, true); notes(hr, hi, true); const weighed = new Float64Array(half); let sum = 0; for (let i = 0; i < n; i++) sum += wr[i] * wr[i];
  for (let i = 0; i < half; i++) weighed[i] = wr[2 * i]; // every other one: only where it peaks matters here, and `sum` sets the loudness
  const now = s.kind === "clap" ? needle(weighed).reduce((a, b) => Math.max(a, b), 0) : s.kind === "burst" ? 0.5 * share(4000) ** 2 : sum / n, by = P0 * 10 ** (s.dba / 20) / Math.sqrt(now);
  // The average square of every other sample isn't quite that of them all, so the truth is put right by what's missing.
  let kept = 0; for (const v of weighed) kept += v * v; const fix = Math.sqrt(sum / 2 / Math.max(1e-300, kept)); for (let i = 0; i < half; i++) { weighed[i] *= by * (s.kind === "burst" || s.kind === "clap" ? 1 : fix); hr[i] *= by; } return { heard: hr, weighed };
}
/** Hiss of this many dB(A), spread evenly over the notes as a microphone's is: its size for each sample, Pa. */
const hissing = (() => { let all = 0; for (let f = 20; f < 20000; f += 5) all += share(f) ** 2 * 5; return (d: number) => P0 * Math.sqrt((power(d) * (RATE / 2)) / all); })();

/** Plays a sound to a microphone or a module, and hands back exactly what the chip would get. */
export function play(s: Sound, mic: Mic | Module, u: Unit = {}): Played {
  const bend = (hz: number) => (u.low ?? 0) * Math.max(0, Math.min(1, Math.log(200 / hz) / Math.log(200 / 63))) + (u.high ?? 0) * Math.max(0, Math.min(1, Math.log(hz / 1000) / Math.log(8))) + (u.mid ?? 0) * Math.max(0, Math.min(1, hz < 1000 ? (1000 - hz) / 100 : (hz - 1000) / 300)), curve = isModule(mic) ? () => 0 : (hz: number) => along(mic.hears, hz) + bend(hz);
  const { heard, weighed } = make(s, curve), n = heard.length, rnd = dice((s.seed ?? 1) + 99), q = needle(weighed, s.kind === "clap" || s.kind === "burst" ? 0 : P0 ** 2 * power(s.dba)), words = new Int32Array(n);
  const truth = (from: number, to: number) => { let sum = 0, most = 0; for (let i = Math.max(0, from); i < Math.min(n, to); i++) { sum += weighed[i] * weighed[i]; most = Math.max(most, q[i]); } return { average: db(sum / Math.max(1, to - from) / P0 ** 2), loudest: db(most / P0 ** 2) }; };
  // The module: the true fast level, its own error, and never outside the voltages it can give.
  if (isModule(mic)) { const volts = new Float32Array(n); for (let i = 0; i < n; i++) volts[i] = u.dead ? 0 : Math.min(mic.volts[1], Math.max(mic.volts[0], (db(q[i] / P0 ** 2) + (u.off ?? 0)) / mic.perVolt)); return { sound: s, words, volts, truth }; }
  const full = FULL(mic.sens + (u.sens ?? 0)), hiss = hissing(mic.hiss + (u.hiss ?? 0)) / FULL(mic.sens) , top = 2 ** 23 - 1;
  for (let i = 0; i < n; i++) {
    const junk = (rnd.one() * 256) | 0; if (u.dead || u.wrongSide || i < mic.wakes) { words[i] = u.wrongSide ? junk : 0; continue; } // nobody drives the wire for the last 8 bits, so they are anything
    const v = Math.max(-mic.clip, Math.min(mic.clip, heard[i] / full)) + hiss * rnd.bell() + 0.002; words[i] = (Math.max(-top - 1, Math.min(top, Math.round(v * top))) << 8) | junk; // the 0.002 is a small steady lean, which these have and their sheets don't mention: a guess
  } return { sound: s, words, truth };
}

/** What came of running the program. */
export type Ran = { /** Everything it showed, with when, s. */ shown: { at: number; words: string }[]; /** The numbers it showed at the end, averaged over the last half second. Nothing if it showed none. */ number: number | null; /** What each of its own functions says at the end. */ says: { fast?: number; slow?: number; average?: number; loudest?: number }; /** It showed that it was too loud, or too quiet to tell. */ loud: boolean; quiet: boolean; truth: { average: number; loudest: number }; /** Samples that were lost. */ lost: number; /** Why it stopped, if that wasn't the end of the sound. */ broke?: string };
/** Something else joined to the chip while it runs, such as a screen. It gets the chip's clock in millionths of a second, a way to hold the chip up, and a way to say what somebody would read on it. It hands back modules, and words that need no import. Once one is joined, only what it shows counts as shown: nobody sees what a chip prints. */
export type Joined = (t: { now(): number; held(us: number): void; shows(words: string, at?: number): void }) => { modules: Record<string, Record<string, Value>>; words?: Record<string, Value>; /** Once the sound is over. */ over?(): void };
class Over extends Error { constructor() { super("the sound is over"); } }
/** The longest a small screen holds the program up in one go, s. A picture of 128 × 64 dots is 1,025 bytes of 9 bits, 23 thousandths of a second at 400,000 bits a second. */ export const STUCK = 0.025;
/** Runs the text of a main.py on this chip with that sound playing. `draws` is how long the screen takes in all, s, and `stuck` how much of that is one go. */
export function run(text: string, chip: Chip, p: Played, o: { draws?: number; stuck?: number; input?: number; /** Where the part's wires really go. Left out, they go wherever the program looks. */ pins?: Partial<Chip["pins"]>; also?: Joined } = {}): Ran {
  let now = 0, inside = false; const clocks: { every: number; next: number; go: (t: Value) => Value }[] = [];
  /** Lets time go by, µs. A clock the program has set goes off on the way, but never inside itself. */
  const pass = (us: number) => { const till = now + us; while (!inside) { const c = clocks.reduce<(typeof clocks)[number] | undefined>((a, b) => (!a || b.next < a.next ? b : a), undefined); if (!c || c.next > till) break; now = Math.max(now, c.next); c.next += c.every; inside = true; try { c.go(null); } finally { inside = false; } } now = Math.max(now, till); };
  /** The same, but all in one go, as when a whole picture is sent to the screen. MicroPython only runs a clock's function between two steps of the program, so they wait. Eight can wait, and the rest are dropped. */
  const held = (us: number) => { now += us; if (inside) return; for (const c of clocks) { const due = c.next > now ? 0 : Math.floor((now - c.next) / c.every) + 1; c.next += due * c.every; inside = true; try { for (let i = 0; i < Math.min(8, due); i++) c.go(null); } finally { inside = false; } } };
  const n = p.words.length, frames = () => Math.floor((now * RATE) / 1e6), shown: Ran["shown"] = [], work = (() => { try { return (turns(text, chip).piece / chip.hz) * 1e6; } catch { return 0; } })();
  let lost = 0, filled = 0, count = 0, end = 0; const queue: [number, number][] = [], used: number[] = [];
  const I2S = Object.assign((_: number, w: Record<string, Value>) => {
    if (w.rate !== RATE || w.bits !== 32 || w.mode !== 1 || w.format !== 10) throw new Error("the sound port is set up for another microphone"); const room = Math.floor(w.ibuf / 8), on = [w.sck, w.ws, w.sd].map((x) => x?.pin as number), j = o.pins;
    if (chip.input.kind === "pico" && on[1] !== on[0] + 1) throw new Error("a Pico needs WS on the pin right after SCK"); const joined = !j || (on[0] === j.SCK && on[1] === j.WS && on[2] === j.SD); // with a wire in the wrong place nothing comes in
    const catchUp = () => { const t = Math.min(n, frames()), had = queue.reduce((a, [x, y]) => a + y - x, 0), take = Math.min(t - filled, room - had); if (take > 0) queue.push([filled, filled + take]); lost += Math.max(0, t - filled - take); filled = Math.max(filled, t); return had + Math.max(0, take); };
    return { readinto: (b: Uint8Array) => { const want = b.byteLength >> 2, out = new Int32Array(b.buffer, b.byteOffset, want); let got = catchUp(); while (got < want) { if (filled >= n) throw new Over(); now += ((want - got) * 1e6) / RATE + 1; got = catchUp(); } let i = 0; while (i < want) { const q = queue[0], k = Math.min(want - i, q[1] - q[0]); if (joined) out.set(p.words.subarray(q[0], q[0] + k), i); i += k; q[0] += k; if (q[0] === q[1]) queue.shift(); end = q[0]; } count++; used.push(end); now += 400; return b.byteLength; } }; // moving them out of the waiting room takes a while too
  }, { RX: 1, MONO: 10, STEREO: 11 });
  let range = 1, joined = true; const lean = o.input ?? 0, volts = () => { const i = frames(); if (i >= n) throw new Over(); now += 40; end = i; return p.volts && joined ? p.volts[i] : 0; };
  // A Pico measures against its own supply, less what it loses on the way. An ESP32-S3 is put right in the factory to so many thousandths of a volt.
  const seen = () => { const v = volts(), r = chip.input.ranges; if (chip.input.kind === "pico") return Math.min(3.3, (v * (1 + (lean * r[0].off) / r[0].to) + 0.0008 * Math.sin(v * 40)) * (3.3 / 3.27)); const top = r[range]; return Math.min(top.to + 0.1, v + lean * top.off); };
  const ADC = Object.assign((at: Value) => { joined = !o.pins || at?.pin === o.pins.A; return { read_u16: () => { if (chip.input.kind !== "pico") throw new Error("this chip's voltage input needs read_uv"); return Math.round((seen() / 3.3) * 4095) * 16; }, read_uv: () => { if (chip.input.kind !== "s3") throw new Error("this chip has no read_uv"); return Math.round(seen() * 1000) * 1000; }, atten: (a: number) => { range = a === 3 ? 1 : 0; return null; } }; }, { ATTN_0DB: 0, ATTN_6DB: 2, ATTN_11DB: 3 });
  const given: Record<string, Value> = { print: (...w: Value[]) => { shown.push({ at: now / 1e6, words: w.map(String).join(" ") }); const all = (o.draws ?? 0.1) * 1e6, once = Math.min(all, (o.stuck ?? STUCK) * 1e6); held(once); pass(all - once); return null; }, bytearray: (k: number) => new Uint8Array(k) };
  // Kept apart from the rest: a program that forgets to import one of these stops on the chip, so it has to stop here.
  const ticks = 2 ** 30, shelf: Record<string, Value> = {
    array: { array: (_: string, l: number[]) => Int32Array.from(l) }, micropython: { viper: (f: (...a: Value[]) => Value) => (...a: Value[]) => { now += work; return f(...a); }, native: (f: Value) => f, const: (v: Value) => v },
    time: { ticks_ms: () => { now += 10; return Math.floor(now / 1000) % ticks; }, ticks_us: () => { now += 10; return Math.floor(now) % ticks; }, ticks_diff: (a: number, b: number) => ((a - b + ticks / 2 + ticks) % ticks) - ticks / 2, ticks_add: (a: number, b: number) => (a + b) % ticks, sleep_us: (t: number) => { pass(t); return null; }, sleep_ms: (t: number) => { pass(t * 1000); return null; } },
    machine: { I2S, ADC, Timer: Object.assign(() => ({ init: (w: Record<string, Value>) => { clocks.push({ every: w.period * 1000, next: now + w.period * 1000, go: w.callback }); return null; } }), { PERIODIC: 1, ONE_SHOT: 0 }), Pin: Object.assign((k: number) => ({ pin: k, value: () => 0 }), { IN: 0, OUT: 1 }) } };
  const more = o.also?.({ now: () => now, held, shows: (words, at = now) => shown.push({ at: at / 1e6, words }) }); if (more) { given.print = () => { now += 100; return null; }; Object.assign(given, more.words); for (const [k, m] of Object.entries(more.modules)) shelf[k] = Object.assign({}, shelf[k], m); }
  // The program goes round for ever, so its names are kept as it makes them and asked once the sound is over.
  let broke: string | undefined; const names: Record<string, Value> = {}; try { python(text, given, names, shelf); if (!frames()) broke = "it stopped by itself"; } catch (x) { if (!/the sound is over$/.test(String((x as Error)?.message))) broke = (x as Error).message; } more?.over?.();
  const ask = (id: string): number | undefined => { try { const v = names[id]?.(); return typeof v === "number" && Number.isFinite(v) ? v : undefined; } catch { return undefined; } };
  const last = shown.filter((w) => w.at > n / RATE - 0.6).map((w) => /^([\d.]+) dB/.exec(w.words)?.[1]).filter((x): x is string => !!x).map(Number), words = shown.at(-1)?.words ?? "", pieces = Number(names.count ?? 0), from = p.volts ? 0 : used[Math.max(0, used.length - pieces - 1)] ?? 0;
  return { shown, number: last.length ? last.reduce((a, b) => a + b, 0) / last.length : null, says: { fast: ask("fast"), slow: ask("slow"), average: ask("average"), loudest: ask("loudest") }, loud: shown.some((w) => /too loud/i.test(w.words)), quiet: /^under/.test(words), truth: p.truth(from, end), lost, broke };
}
