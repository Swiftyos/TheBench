// Works out the few whole numbers that weigh a sound by the A curve on the chip, for one microphone.
// The microphone hears low notes poorly by itself, and the A curve wants them quieter anyway. So its own fading does part of the job, and the sums do the rest.
import { along, type Mic } from "./parts";
import { A, CORNERS, exact, P0 } from "./weight";

/** Samples a second. A microphone like these hears up to about 0.42 of it, so 13 kHz: well past the 8 kHz a class 2 meter has to get right. 16,000 would stop at 6.8 kHz and 24,000 leaves little to spare. 48,000 costs half as much work again, and fills the chip's waiting room in 100 thousandths of a second instead of 150, for notes above 13 kHz that class 2 doesn't ask for. */
export const RATE = 32000;
/** Samples weighed at a go: 8 thousandths of a second. */ export const MANY = 256;
/** The sums keep 19 of the microphone's 24 bits: the rest is under its own hiss, and this way nothing outgrows the chip's 32. */ export const BITS = 19, HALF = 2 ** (BITS - 1);
const N = 12, G = 11; // places after the point: for the slow parts, and for the shares
export type Design = {
  /** Each slow part: `k` is how fast it follows, out of 4096. With `g` it gives low notes back, out of 2048, because the microphone has already taken them. */ slow: { hz: number; k: number; g?: number }[];
  /** The last touch on high notes: shares of the last two samples, out of 2048. */ late: [number, number];
  /** dB to add to ten times the log of the average square. */ zero: number; /** How far the whole thing, microphone and all, is from the A curve, dB. */ off(hz: number): number; /** What it reads when there's only the microphone's own hiss, dB(A). A little over the sheet's figure if it lifts the notes the microphone is poor at. */ hush: number };

type C = [number, number]; const abs2 = ([a, b]: C) => a * a + b * b;
const at = (f: number, s: { k: number; g?: number }): number => { const w = (2 * Math.PI * f) / RATE, c = Math.cos(w), i = Math.sin(w), a = 1 - s.k / 2 ** N, z = s.g === undefined ? 1 : a - ((s.k / 2 ** N) * s.g) / 2 ** G; return 10 * Math.log10(abs2([1 - z * c, z * i]) / abs2([1 - a * c, a * i])); };
const touch = (f: number, [p, q]: readonly number[]): number => { const w = (2 * Math.PI * f) / RATE; return 10 * Math.log10(abs2([1 + p * Math.cos(w) + q * Math.cos(2 * w), -p * Math.sin(w) - q * Math.sin(2 * w)])); };

const had = new Map<string, Design>();
export function design(mic: Mic): Design {
  const was = had.get(mic.id); if (was) return was; const follow = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / RATE), [f1, f2, f3] = CORNERS;
  const slow = [f2, f3, f1, f1].map((hz, i) => { const k = Math.round(follow(hz) * 2 ** N), low = mic.low[i - 2]; return low === undefined ? { hz, k } : { hz, k, g: Math.round((follow(low) / (k / 2 ** N) - 1) * 2 ** G) }; });
  // What's left to put right at each note, then the two shares that come nearest: guess, see how each one moves it, solve, again.
  const notes = [250, 500, 1000, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500].map((hz) => ({ f: exact(hz), m: hz > 9000 ? 0.3 : 1 })), left = notes.map(({ f }) => A(f) - along(mic.hears, f) - slow.reduce((t, s) => t + at(f, s), 0));
  let v = [0, 0, 0]; // all louder by, then the two shares
  for (let n = 0; n < 40; n++) {
    const err = (u: number[]) => notes.map(({ f, m }, i) => m * (u[0] + touch(f, [u[1], u[2]]) - left[i])), e = err(v), J = [0, 1, 2].map((j) => { const u = [...v]; u[j] += 1e-4; return err(u).map((x, i) => (x - e[i]) / 1e-4); });
    const M = J.map((a, i) => [...J.map((b, j) => a.reduce((t, x, q) => t + x * b[q], 0) + (i === j ? 1e-6 : 0)), -a.reduce((t, x, q) => t + x * e[q], 0)]);
    for (let i = 0; i < 3; i++) for (let r = 0; r < 3; r++) if (r !== i) { const by = M[r][i] / M[i][i]; M[r] = M[r].map((x, q) => x - by * M[i][q]); } const step = M.map((r, i) => r[3] / r[i]), big = Math.max(...step.slice(1).map(Math.abs)), s = Math.min(1, 0.2 / big); v = v.map((x, i) => x + step[i] * s); if (big < 1e-7) break;
  }
  const late = [Math.round(v[1] * 2 ** G), Math.round(v[2] * 2 ** G)] as [number, number], gain = (f: number) => slow.reduce((t, s) => t + at(f, s), 0) + touch(f, late.map((x) => x / 2 ** G)) + along(mic.hears, f), one = gain(1000);
  // A steady note that just fills the numbers is 94 dB less the microphone's figure, and its average square is half of full squared.
  const zero = 94 - mic.sens - 10 * Math.log10(HALF ** 2 / 2) - one, d: Design = { slow, late, zero: Math.round(zero * 100) / 100, off: (f) => gain(f) - one - A(f), hush: 0 };
  let got = 0, sheet = 0; for (let f = 20; f < 20000; f += 20) { if (f < RATE / 2) got += 10 ** ((gain(f) - along(mic.hears, f) - one) / 10); sheet += 10 ** (A(f) / 10); } d.hush = mic.hiss + 10 * Math.log10(got / sheet); had.set(mic.id, d); return d;
}
/** Under this a meter reads more than 1 dB too much, because the microphone's hiss adds to the sound. */ export const lowest = (hiss: number): number => hiss + 10 * Math.log10(1 / (1 - 10 ** -0.1));
/** The loudest pressure the numbers can hold, Pa, at the top of a wave. */ export const FULL = (sens: number): number => P0 * 10 ** ((94 - sens) / 20) * Math.SQRT2;
