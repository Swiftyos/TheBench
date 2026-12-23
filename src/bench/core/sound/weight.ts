// How a sound is weighed: the A curve, which copies how poorly ears hear low notes, and how far off a class 2 meter may be.
// IEC 61672-1:2002 is open to read as IS 15575-1:2005 (law.resource.org): equation 7, Tables 2, 3 and A.1.

const [F1, F2, F3, F4] = [20.6, 107.7, 737.9, 12194];
/** The corners of the A curve, Hz: two at the first and two at the last. */ export const CORNERS = [F1, F2, F3, F4] as const;
/** The A curve as a share of the pressure, 1 at 1 kHz. Equation 7. */
const raw = (f: number) => (F4 ** 2 * f ** 4) / ((f * f + F1 ** 2) * Math.sqrt((f * f + F2 ** 2) * (f * f + F3 ** 2)) * (f * f + F4 ** 2)), AT_1K = raw(1000);
export const share = (f: number): number => raw(f) / AT_1K;
/** The A curve in dB. */ export const A = (f: number): number => (f > 0 ? 20 * Math.log10(share(f)) : -Infinity);

/** Table 2: the name of the note, the A curve to a tenth of a dB, and how far under and over a class 2 meter may read. */
export const TABLE: readonly (readonly [hz: number, a: number, under: number, over: number])[] = [
  [20, -50.5, 3.5, 3.5], [25, -44.7, 3.5, 3.5], [31.5, -39.4, 3.5, 3.5], [40, -34.6, 2.5, 2.5], [50, -30.2, 2.5, 2.5], [63, -26.2, 2.5, 2.5], [80, -22.5, 2.5, 2.5], [100, -19.1, 2, 2], [125, -16.1, 2, 2], [160, -13.4, 2, 2],
  [200, -10.9, 2, 2], [250, -8.6, 1.9, 1.9], [315, -6.6, 1.9, 1.9], [400, -4.8, 1.9, 1.9], [500, -3.2, 1.9, 1.9], [630, -1.9, 1.9, 1.9], [800, -0.8, 1.9, 1.9], [1000, 0, 1.4, 1.4], [1250, 0.6, 1.9, 1.9], [1600, 1, 2.6, 2.6],
  [2000, 1.2, 2.6, 2.6], [2500, 1.3, 3.1, 3.1], [3150, 1.2, 3.1, 3.1], [4000, 1, 3.6, 3.6], [5000, 0.5, 4.1, 4.1], [6300, -0.1, 5.1, 5.1], [8000, -1.1, 5.6, 5.6], [10000, -2.5, Infinity, 5.6], [12500, -4.3, Infinity, 6], [16000, -6.6, Infinity, 6]];
/** Names like 63 and 31.5 are rounded. This is the note that is really played, 1000 × 10^(n/10). */ export const exact = (hz: number): number => 1000 * 10 ** (Math.round(10 * Math.log10(hz / 1000)) / 10);
/** Those limits leave room for the test lab's own error. Taking it off (Table A.1) gives the tighter ones used here. The 2013 edition does the same, but its table wasn't open to read. */
const lab = (hz: number) => (hz <= 200 ? 0.5 : hz <= 1250 ? 0.4 : hz <= 10000 ? 0.6 : 1);
export const limit = (hz: number): [under: number, over: number] => { const t = TABLE.reduce((a, b) => (Math.abs(Math.log(b[0] / hz)) < Math.abs(Math.log(a[0] / hz)) ? b : a)); return [t[2] - lab(t[0]), t[3] - lab(t[0])]; };
/** The same way: 1.4 less 0.3 for loud against quiet, and Table 3 less 0.3 for a short burst. dB. */
export const LINEAR = 1.1, BURST = 1;
/** What a burst of 4 kHz this long, s, should reach against the same note held. Equation 15. */ export const burst = (long: number, tau: number): number => 10 * Math.log10(1 - Math.exp(-long / tau));
export const FAST = 0.125, SLOW = 1, P0 = 20e-6;
export const db = (power: number): number => 10 * Math.log10(Math.max(1e-30, power)), power = (d: number): number => 10 ** (d / 10);
