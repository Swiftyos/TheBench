// What a transmitter says and how. Each way of putting bits on a wave is made as a real signal, sample by sample, sent through whatever's in the way, and read back again. Its spectrum, its errors and its reach come from doing that.
import type { Engine } from "../sim/engine";
import { db, KB, undb, type Cx } from "./sums";

export type ModId = "cw" | "ook" | "fsk" | "gfsk" | "msk" | "bpsk" | "qpsk" | "psk8" | "qam16" | "qam64" | "ofdm" | "lora" | "am" | "fm" | "ssb";
export type Mod = { id: ModId; name: string; tells: string; like: RegExp; /** Bits in each symbol. */ bits: number; /** Its strength never changes, so an efficient, bent amplifier does it no harm. */ steady: boolean; voice?: true };
export const MODS: Mod[] = [
  { id: "ook", name: "On-off keying", tells: "The carrier goes on for a one and off for a zero. The simplest there is: doorbells and car keys use it.", like: /\book\b|on[- ]off key|\bask\b|433 ?mhz remote/, bits: 1, steady: false },
  { id: "fsk", name: "Frequency shift", tells: "Two close frequencies, one for each bit. Hard to upset, and kind to amplifiers.", like: /\b2?-?fsk\b|frequency shift/, bits: 1, steady: true },
  { id: "gfsk", name: "Smoothed frequency shift", tells: "Frequency shift with its corners rounded off, so it takes less room. Bluetooth uses it.", like: /\bgfsk\b|bluetooth|\bble\b/, bits: 1, steady: true },
  { id: "msk", name: "Minimum shift", tells: "The tightest frequency shift that still reads as well as phase shift does.", like: /\bg?msk\b|minimum shift|\bgsm\b/, bits: 1, steady: true },
  { id: "bpsk", name: "Two-phase shift", tells: "The wave flips over for each change. Slow, and it reaches furthest for its power.", like: /\bbpsk\b/, bits: 1, steady: false },
  { id: "qpsk", name: "Four-phase shift", tells: "Four turns of the wave, two bits each. Twice as fast in the same room.", like: /\bqpsk\b/, bits: 2, steady: false },
  { id: "psk8", name: "Eight-phase shift", tells: "Eight turns of the wave, three bits each.", like: /\b8-?psk\b|\bpsk8\b/, bits: 3, steady: false },
  { id: "qam16", name: "16 QAM", tells: "Four strengths by four, four bits at a time. Needs a clean amplifier.", like: /\b16-?qam\b|\bqam-?16\b/, bits: 4, steady: false },
  { id: "qam64", name: "64 QAM", tells: "Eight strengths by eight, six bits at a time. Fast, close range and fussy.", like: /\b64-?qam\b|\bqam-?64\b/, bits: 6, steady: false },
  { id: "ofdm", name: "Many carriers at once", tells: "Dozens of slow carriers side by side, as Wi-Fi does. Shrugs off echoes, but its peaks are ten times its average.", like: /\bofdm\b|wi-?fi|video link|\blte\b/, bits: 2, steady: false },
  { id: "lora", name: "LoRa", tells: "Slow sweeps across the band that can be heard well below the noise. Kilometres on a coin cell, a few bytes at a time.", like: /\blora(wan)?\b|chirp|long[- ]range/, bits: 7, steady: true },
  { id: "cw", name: "Plain carrier", tells: "One steady note. Morse is this, switched by hand.", like: /\bcw\b|morse|plain carrier|beacon/, bits: 1, steady: true },
  { id: "am", name: "AM voice", tells: "The voice changes how strong the wave is. Any receiver can hear it, and two thirds of the power says nothing.", like: /\bam (radio|transmitter|voice|broadcast)|amplitude mod/, bits: 0, steady: false, voice: true },
  { id: "fm", name: "FM voice", tells: "The voice changes the frequency. Clear and steady until it suddenly isn't.", like: /\bn?b?fm\b|walkie|two[- ]way radio|handheld radio|frequency mod/, bits: 0, steady: true, voice: true },
  { id: "ssb", name: "Single sideband voice", tells: "Only the voice itself, moved up in frequency. The furthest a voice goes for its power, and it needs a clean amplifier.", like: /\bssb\b|single[- ]side/, bits: 0, steady: false, voice: true },
];
export const modOf = (id: ModId) => MODS.find((m) => m.id === id)!;
export type Sig = { mod: ModId; /** Bits a second. */ rate: number; /** Hertz either side, for frequency shift and FM. */ dev?: number; /** How gently phases change: 0.2 is tight, 1 is loose. */ soft?: number; /** LoRa's spreading factor and band, hertz. */ sf?: number; wide?: number };

// ---- how much room and how strong ----
const sfOf = (s: Sig) => Math.min(12, Math.max(6, Math.round(s.sf ?? 9))), loraBand = (s: Sig) => s.wide ?? 125e3;
/** Bits a second LoRa really carries, with four fifths of them the message. */
export const loraRate = (sf: number, wide: number) => ((sf * wide) / 2 ** sf) * 0.8;
export const devOf = (s: Sig) => s.dev ?? (s.mod === "fm" ? 2500 : s.mod === "msk" ? s.rate / 4 : s.mod === "gfsk" ? s.rate / 4 : s.rate / 2);
/** Roughly the hertz that hold 99% of it: Carson's rule for frequency shift, symbols and their skirts for the rest. */
export function room(s: Sig): number { const sym = s.rate / Math.max(1, modOf(s.mod).bits), a = s.soft ?? 0.35; switch (s.mod) { case "cw": return 100; case "ook": return 2 * s.rate; case "fsk": case "gfsk": return 2 * devOf(s) + s.rate; case "msk": return 1.2 * s.rate; case "ofdm": return s.wide ?? s.rate * 0.65; case "lora": return loraBand(s); case "am": return 6000; case "fm": return 2 * (devOf(s) + 3000); case "ssb": return 2700; default: return sym * (1 + a * 0.75); } }
/** Hertz a receiver lets in, which sets how much noise it hears. */
export const hears = (s: Sig): number => (s.mod === "ofdm" || s.mod === "lora" || modOf(s.mod).voice || s.mod === "cw" ? Math.max(room(s), s.mod === "cw" ? 500 : 0) : s.mod === "bpsk" || s.mod === "qpsk" || s.mod === "psk8" || s.mod === "qam16" || s.mod === "qam64" ? s.rate / modOf(s.mod).bits : room(s));
const erfc = (x: number): number => { const z = Math.abs(x), t = 1 / (1 + 0.5 * z), r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? r : 2 - r; };
export const tail = (x: number) => 0.5 * erfc(x / Math.SQRT2);
/** Share of bits read wrong when each has so many decibels over the noise in one hertz. From the textbook for each kind; LoRa from Semtech's own limits. */
export function wrong(s: Sig, ebn0: number): number {
  const g = undb(ebn0); switch (s.mod) { case "bpsk": case "qpsk": case "msk": return tail(Math.sqrt(2 * g)); case "ofdm": return tail(Math.sqrt(2 * g * 0.8)); case "psk8": return (2 / 3) * tail(Math.sqrt(6 * g) * Math.sin(Math.PI / 8)); case "qam16": return 0.75 * tail(Math.sqrt(0.8 * g)); case "qam64": return (7 / 12) * tail(Math.sqrt((2 / 7) * g)); case "ook": case "fsk": return 0.5 * Math.exp(-g / 2); case "gfsk": return 0.5 * Math.exp(-g * 0.36); case "lora": { const over = ebn0 + db(s.rate / loraBand(s)) - LORA[sfOf(s)]; return Math.min(0.5, 0.5 * Math.exp(-6.2 * undb(over * 1.2))); } default: return 0; }
}
/** Decibels against the noise that LoRa needs at each spreading factor, from the SX1276 sheet. */
export const LORA: Record<number, number> = { 6: -5, 7: -7.5, 8: -10, 9: -12.5, 10: -15, 11: -17.5, 12: -20 };
/** Decibels over the noise in its own band that it needs to be read, one bit wrong in a thousand. For voice, enough to follow. */
export function needs(s: Sig): number { if (s.mod === "lora") return LORA[sfOf(s)]; if (s.mod === "ssb") return 6; if (s.mod === "am") return 10; if (s.mod === "fm") return 9; if (s.mod === "cw") return 3; let lo = -5, hi = 30; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (wrong(s, m) > 1e-3) lo = m; else hi = m; } return hi + db(s.rate / hears(s)); }
/** The weakest signal, in dBm, a receiver that adds so many decibels of its own noise can still read. */
export const faintest = (s: Sig, noise = 6) => db(KB * 290) + 30 + db(hears(s)) + noise + needs(s);

// ---- sending it ----
/** An amplifier running out of room. */
export type Bend = { /** Average watts it's asked for over what it can just manage, decibels. Minus is easy. */ drive: number; /** How suddenly it runs out: 1 is soft, 3 is abrupt. */ sharp?: number; /** Degrees the wave slips at full power. */ slip?: number };
/** What gets in its way, in the order it meets it, and what to find out at the other end. */
export type Way = { /** Symbols to send. */ count?: number; /** A different message for each. */ seed?: number; /** An oscillator that wanders: dBc in a hertz, 100 kHz from the carrier. */ wander?: number; bend?: Bend; /** Noise, as decibels each bit has over what's in one hertz. */ noise?: number; hear?: boolean; /** The most dots to bring back. */ dots?: number; spectrum?: boolean };
export type Heard = { /** Share of bits wrong, or of symbols for LoRa. */ wrong: number; of: number; /** Where each one landed, for those read by phase and strength. */ dots?: Cx[]; /** How far they land from where they should, as a share of the usual size. */ evm?: number };
export type Sent = { /** Decibels between its highest peak and its average, before anything touched it. */ peaks: number; heard: Heard; /** How its power is spread: hertz from the carrier, and how much at each. */ hz: Float64Array; power: Float64Array };
/** The engine's own order. */
const ORDER: ModId[] = ["cw", "ook", "fsk", "gfsk", "msk", "bpsk", "qpsk", "psk8", "qam16", "qam64", "ofdm", "lora", "am", "fm", "ssb"];
/** Makes the signal, sends it and reads it back, in the engine. The same message every time, so an answer never changes between runs. */
export function send(e: Engine, s: Sig, w: Way = {}): Sent {
  const { wander: o, bend: b, noise: n } = w, t = [ORDER.indexOf(s.mod), s.rate, devOf(s), s.soft ?? 0.35, sfOf(s), loraBand(s), room(s), w.count ?? 512, w.seed ?? 3, 8, o === undefined ? 0 : 1, o ?? 0, 1e5, 11, b ? 1 : 0, b?.drive ?? 0, b?.sharp ?? 2, ((b?.slip ?? 8) * Math.PI) / 180, n === undefined ? 0 : 1, n ?? 0, 5, w.hear ? 1 : 0, w.dots ?? 600, w.spectrum ? 1024 : 0];
  const r = e.lend([t], (p) => e.out((e.x as unknown as { signal_run(p: number, n: number): number }).signal_run(p, t.length))), [peaks, fs, wrong, of, evm, many] = r, from = 7 + many * 2, power = r.slice(from, from + r[from - 1]);
  return { peaks, heard: { wrong, of, ...(evm >= 0 ? { evm, dots: Array.from({ length: many }, (_, i): Cx => [r[6 + i * 2], r[7 + i * 2]]) } : {}) }, hz: power.map((_, i) => ((i - power.length / 2) * fs) / power.length), power };
}
/** Hertz that hold 99% of it, and how many decibels quieter the next channel along is. */
export function spill(s: Sig, { hz, power }: Pick<Sent, "hz" | "power">, channel = room(s) * 1.25): { wide: number; next: number } { const all = power.reduce((a, v) => a + v, 0); let lo = 0, hi = power.length - 1, t = 0; while (t + power[lo] < all * 0.005) t += power[lo++]; t = 0; while (t + power[hi] < all * 0.005) t += power[hi--]; const mid = power.reduce((a, v, i) => a + v * hz[i], 0) / all, sum = (c: number) => power.reduce((a, v, i) => a + (Math.abs(hz[i] - mid - c) <= channel / 2 ? v : 0), 0), top = Math.max(sum(channel), sum(-channel)); return { wide: hz[hi] - hz[lo], next: Math.min(90, db(sum(0) / Math.max(top, all * 1e-12))) }; }
