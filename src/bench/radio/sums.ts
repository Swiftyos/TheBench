// The everyday sums of radio: complex numbers, decibels, waves and lines. SI units, except that sizes of things are in millimetres where it says so.
export type Cx = [re: number, im: number];
export const C0 = 299792458, MU0 = 1.25663706212e-6, KB = 1.380649e-23, ETA = MU0 * C0;
export const cx = {
  add: (a: Cx, b: Cx): Cx => [a[0] + b[0], a[1] + b[1]], sub: (a: Cx, b: Cx): Cx => [a[0] - b[0], a[1] - b[1]], mul: (a: Cx, b: Cx): Cx => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], by: (a: Cx, k: number): Cx => [a[0] * k, a[1] * k],
  div: (a: Cx, b: Cx): Cx => { const d = b[0] * b[0] + b[1] * b[1] || 1e-300; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, abs: (a: Cx) => Math.hypot(a[0], a[1]), arg: (a: Cx) => Math.atan2(a[1], a[0]), at: (size: number, turn: number): Cx => [size * Math.cos(turn), size * Math.sin(turn)],
};
export const db = (x: number) => 10 * Math.log10(Math.max(x, 1e-30)), undb = (x: number) => 10 ** (x / 10), dbm = (watts: number) => db(watts) + 30, watts = (dbm: number) => undb(dbm - 30);
/** Millimetres in one wave. */
export const waveMm = (hz: number) => (C0 / hz) * 1000;

// ---- how well things fit together ----
/** What comes back from a load, against a line of so many ohms. */
export const back = (z: Cx, ohms = 50): Cx => cx.div([z[0] - ohms, z[1]], [z[0] + ohms, z[1]]);
/** Decibels that come back: 0 is all of it, -10 is a tenth. */
export const backDb = (z: Cx, ohms = 50) => 2 * db(cx.abs(back(z, ohms)));
/** Standing wave ratio: 1 is perfect, 2 loses a ninth. */
export const swr = (z: Cx, ohms = 50) => { const g = Math.min(0.99999, cx.abs(back(z, ohms))); return (1 + g) / (1 - g); };
export const swrDb = (s: number) => 20 * Math.log10((s - 1) / (s + 1));

// ---- lines ----
/** How deep current goes, metres. */
export const skin = (hz: number, sigma = 5.8e7) => 1 / Math.sqrt(Math.PI * hz * MU0 * sigma);
/** A track over a sheet of copper: ohms, and how much the board slows it. Hammerstad and Jensen, good to about 0.2%. Any unit, as long as it's the same one. */
export function track(wide: number, high: number, eps: number): { ohms: number; slows: number } {
  const u = wide / high, a = 1 + Math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) / 49 + Math.log(1 + (u / 18.1) ** 3) / 18.7, b = 0.564 * ((eps - 0.9) / (eps + 3)) ** 0.053, slows = (eps + 1) / 2 + ((eps - 1) / 2) * (1 + 10 / u) ** (-a * b), f = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528));
  return { ohms: ((ETA / (2 * Math.PI)) * Math.log(f / u + Math.sqrt(1 + (2 / u) ** 2))) / Math.sqrt(slows), slows };
}
/** How wide a track has to be for so many ohms. */
export function trackFor(ohms: number, high: number, eps: number): number { let lo = high * 0.02, hi = high * 40; for (let i = 0; i < 60; i++) { const m = Math.sqrt(lo * hi); if (track(m, high, eps).ohms > ohms) lo = m; else hi = m; } return Math.sqrt(lo * hi); }
/** Real cables: ohms, speed, and decibels lost in 100 m at 100 MHz and at 1 GHz, from their makers' sheets. */
export const CABLES = {
  rg174: { name: "RG-174", ohms: 50, speed: 0.66, lost: [27.6, 100], mm: 2.8 }, rg316: { name: "RG-316", ohms: 50, speed: 0.695, lost: [27.2, 90], mm: 2.5 }, rg58: { name: "RG-58", ohms: 50, speed: 0.66, lost: [14.8, 54], mm: 5 }, rg213: { name: "RG-213", ohms: 50, speed: 0.66, lost: [6.2, 24], mm: 10.3 },
  lmr200: { name: "LMR-200", ohms: 50, speed: 0.83, lost: [10.3, 34], mm: 5 }, lmr400: { name: "LMR-400", ohms: 50, speed: 0.85, lost: [3.9, 13.5], mm: 10.3 }, rg6: { name: "RG-6", ohms: 75, speed: 0.82, lost: [6.5, 21], mm: 6.9 },
} as const;
export type CableId = keyof typeof CABLES;
/** Decibels lost in so many metres. Losses in the skin go with the square root of frequency and those in the plastic with frequency, which two points pin down. */
export function cableLoss(id: CableId, metres: number, hz: number): number { const [a, b] = CABLES[id].lost, f = hz / 1e8, q = Math.sqrt(10), k2 = (b - q * a) / (10 - q), k1 = a - k2; return ((k1 * Math.sqrt(f) + k2 * f) * metres) / 100; }

// ---- saying it ----
export const round = (x: number, figures = 3) => (x && Number.isFinite(x) ? Number(x.toPrecision(figures)) : x);
export const hzSay = (hz: number, figures = 4): string => { const [k, u] = hz >= 1e9 ? [1e9, "GHz"] : hz >= 1e6 ? [1e6, "MHz"] : hz >= 1e3 ? [1e3, "kHz"] : [1, "Hz"]; return `${round(hz / k, figures)} ${u}`; };
export const wattSay = (w: number): string => (w >= 1000 ? `${round(w / 1000)} kW` : w >= 1 ? `${round(w)} W` : w >= 1e-3 ? `${round(w * 1e3)} mW` : w >= 1e-6 ? `${round(w * 1e6)} µW` : w >= 1e-9 ? `${round(w * 1e9)} nW` : `${round(dbm(w))} dBm`);
export const mmSay = (mm: number): string => (Math.abs(mm) >= 10000 ? `${round(mm / 1000)} m` : Math.abs(mm) >= 1000 ? `${round(mm / 1000)} m` : `${round(mm)} mm`), farSay = (m: number): string => (m >= 1000 ? `${round(m / 1000, 2)} km` : `${round(m, 2)} m`);
export const partSay = (v: number, unit: "H" | "F" | "Ω"): string => { const [k, p] = v >= 1e6 ? [1e6, "M"] : v >= 1e3 ? [1e3, "k"] : v >= 1 ? [1, ""] : v >= 1e-3 ? [1e-3, "m"] : v >= 1e-6 ? [1e-6, "µ"] : v >= 1e-9 ? [1e-9, "n"] : [1e-12, "p"]; return `${round(v / k)} ${p}${unit}`; };
/** Turns "868 MHz", "2.4GHz", "20 metres" (as in the amateur band) or a bare number into hertz. */
export function hertz(t: string | number): number | null { if (typeof t === "number") return Number.isFinite(t) && t > 0 ? t : null; const m = t.replace(/(\d),(\d{3})\b/g, "$1$2").match(/(\d+(?:\.\d+)?)\s*(g|m|k)?(?:hz|hertz)?\b/i); return m ? Number(m[1]) * ({ g: 1e9, m: 1e6, k: 1e3 }[m[2]?.toLowerCase() ?? ""] ?? 1) : null; }

// ---- a fast Fourier transform, for spectra ----
/** In place. The length has to be a power of two. */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, a = ((inverse ? 2 : -2) * Math.PI) / len, c = new Float64Array(half), s = new Float64Array(half); for (let k = 0; k < half; k++) { c[k] = Math.cos(a * k); s[k] = Math.sin(a * k); } for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) { const p = i + k, q = p + half, x = re[q] * c[k] - im[q] * s[k], y = re[q] * s[k] + im[q] * c[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** The same numbers in the same order every time, so an answer never changes between runs. */
export function dice(seed: number) { let a = seed >>> 0; const one = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { one, bell: () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(2 * Math.PI * one()), bit: () => (one() < 0.5 ? 0 : 1) }; }
/** Finds the lowest point of something bumpy without needing its slope: Nelder and Mead's walking triangle. */
export function lowest(f: (x: number[]) => number, from: number[], o: { step?: number; most?: number; near?: number; stop?: () => boolean } = {}): { x: number[]; is: number; goes: number } {
  const n = from.length, { step = 0.08, most = 60 * n + 60, near = 1e-6 } = o; let goes = 0; const at = (x: number[]) => { goes++; const v = f(x); return { x, v: Number.isFinite(v) ? v : 1e12 }; }, s = [at(from), ...from.map((_, i) => at(from.map((v, j) => (i === j ? v + step : v))))], mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
  while (goes < most && !o.stop?.()) { s.sort((a, b) => a.v - b.v); if (Math.abs(s[n].v - s[0].v) < near * (Math.abs(s[0].v) + near)) break; const mid = from.map((_, i) => s.slice(0, n).reduce((t, p) => t + p.x[i], 0) / n), r = at(mix(mid, s[n].x, -1)); if (r.v < s[0].v) { const e = at(mix(mid, s[n].x, -2)); s[n] = e.v < r.v ? e : r; } else if (r.v < s[n - 1].v) s[n] = r; else { const c = at(mix(mid, r.v < s[n].v ? r.x : s[n].x, 0.5)); if (c.v < Math.min(r.v, s[n].v)) s[n] = c; else for (let i = 1; i <= n; i++) s[i] = at(mix(s[0].x, s[i].x, 0.5)); } }
  s.sort((a, b) => a.v - b.v); return { x: s[0].x, is: s[0].v, goes };
}
/** Hours, in whatever a person would say. */
export const timeSay = (h: number): string => { const s = (v: number, one: string, d = 2) => { const x = round(v, d); return `${x} ${one}${x === 1 ? "" : "s"}`; }; return h > 24 * 340 ? s(h / 8766, "year") : h > 72 ? s(h / 24, "day", 3) : h >= 1 ? s(h, "hour") : h >= 1 / 60 ? s(h * 60, "minute") : s(h * 3600, "second"); };
