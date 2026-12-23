// Coils and capacitors between a transmitter and an antenna: networks that turn one ohms into another, and filters that stop what shouldn't go out. Real parts throughout: values you can buy, coils that waste some, and strays that spoil them when the frequency's too high.
import { back, backDb, cx, db, dice, partSay, round, undb, type Cx } from "./sums";

export type Bit = { kind: "coil" | "cap"; /** In line with the signal, or down to ground. */ way: "along" | "down"; /** Henries or farads. */ v: number; id?: string };
/** From the transmitter's end to the antenna's. */
export type Net = Bit[];
export type Real = { /** Reactance over resistance at the frequency in question. */ coilQ?: number; capQ?: number; /** Stray farads across every coil, and henries in every capacitor. */ stray?: number; lead?: number };
export const IDEAL: Real = { coilQ: Infinity, capQ: Infinity, stray: 0, lead: 0 };
/** A coil's quality depends on what it is: little chip coils at UHF, wound ones lower down. Typical makers' figures. */
export const usual = (hz: number): Required<Real> => (hz > 2e8 ? { coilQ: Math.min(70, 28 * Math.sqrt(hz / 4e8)), capQ: 250, stray: 0.09e-12, lead: 0.35e-9 } : hz > 3e7 ? { coilQ: 90, capQ: 500, stray: 0.4e-12, lead: 1e-9 } : { coilQ: 150, capQ: 1000, stray: 1.5e-12, lead: 4e-9 });
const one: Cx = [1, 0], inv = (a: Cx) => cx.div(one, a);
/** Ohms of a real part at one frequency. Its losses are set at the frequency the network's for and grow with the root of it. */
export function ohmsOf(b: Bit, hz: number, at: number, r: Real = usual(at)): Cx {
  const w = 2 * Math.PI * hz, w0 = 2 * Math.PI * at, skin = Math.sqrt(hz / at); if (b.kind === "coil") { const z: Cx = [(w0 * b.v * skin) / (r.coilQ ?? Infinity), w * b.v]; return r.stray ? inv(cx.add(inv(z), [0, w * r.stray])) : z; } return [1 / (w0 * b.v) / (r.capQ ?? Infinity) * skin, w * (r.lead ?? 0) - 1 / (w * b.v)];
}
export type Through = { /** What the transmitter sees. */ z: Cx; /** Decibels between what the transmitter could give and what the antenna gets. */ gain: number; /** Decibels lost as heat in the parts. */ heat: number; back: number; /** Volts and amps on each part for one watt put in, peak. */ felt: { volts: number; amps: number }[] };
/** Sends a signal through a network into a load. */
export function through(net: Net, load: Cx, hz: number, at = hz, ohms = 50, real: Real = usual(at)): Through {
  // Start with one amp in the load and work back.
  let v: Cx = load, i: Cx = one; const got = load[0], felt: { v: Cx; i: Cx }[] = []; for (const b of [...net].reverse()) { const z = ohmsOf(b, hz, at, real); if (b.way === "along") { const d = cx.mul(z, i); felt.push({ v: d, i }); v = cx.add(v, d); } else { const d = cx.div(v, z); felt.push({ v, i: d }); i = cx.add(i, d); } }
  const z = cx.div(v, i), put = v[0] * i[0] + v[1] * i[1], g = cx.abs(back(z, ohms)), k = Math.sqrt(2 / Math.max(put, 1e-30)); return { z, gain: db((got / Math.max(put, 1e-30)) * (1 - g * g)), heat: -db(got / Math.max(put, 1e-30)), back: backDb(z, ohms), felt: felt.reverse().map((f) => ({ volts: cx.abs(f.v) * k, amps: cx.abs(f.i) * k })) };
}
const part = (x: number, way: Bit["way"], w: number): Bit => (x > 0 ? { kind: "coil", way, v: x / w } : { kind: "cap", way, v: -1 / (x * w) });
/** Every two-part network that turns this load into these ohms, exactly, with perfect parts. */
export function ells(load: Cx, ohms: number, hz: number): Net[] {
  const [r, x] = load, w = 2 * Math.PI * hz, out: Net[] = []; if (!(r > 0)) return [];
  // The part to ground on the transmitter's side: works when the load's ohms are below what's wanted.
  if (r < ohms) for (const s of [1, -1]) { const xs = s * Math.sqrt(r * (ohms - r)) - x, xp = (-s * ohms) / Math.sqrt((ohms - r) / r); out.push([part(xp, "down", w), ...(Math.abs(xs) > 1e-6 ? [part(xs, "along", w)] : [])]); }
  // Or on the antenna's side: works when the load let through is above it.
  const g = r / (r * r + x * x), b = -x / (r * r + x * x); if (g < 1 / ohms) for (const s of [1, -1]) { const bp = s * Math.sqrt(g / ohms - g * g) - b, total = bp + b, d = g * g + total * total, xs = total / d; out.push([...(Math.abs(xs) > 1e-6 ? [part(xs, "along", w)] : []), part(-1 / bp, "down", w)]); }
  return out.filter((n) => n.every((p) => Number.isFinite(p.v) && p.v > 0));
}
/** Three-part networks through a middle value, for a narrower band and fewer harmonics: q is how sharp. */
export function pis(load: Cx, ohms: number, hz: number, q: number): Net[] {
  const g = load[0] / (load[0] ** 2 + load[1] ** 2), rp = 1 / g, mid = Math.max(ohms, rp) / (q * q + 1); if (mid >= Math.min(ohms, rp)) return []; const out: Net[] = []; for (const a of ells([mid, 0], ohms, hz)) for (const b of ells(load, mid, hz)) { if (a.length !== 2 || b.length !== 2 || a[0].way !== "down" || b[1].way !== "down") continue; const w = 2 * Math.PI * hz, x = [a[1], b[0]].reduce((t, p) => t + (p.kind === "coil" ? w * p.v : -1 / (w * p.v)), 0); if (Math.abs(x) > 1e-6) out.push([a[0], part(x, "along", w), b[1]]); } return out;
}

// ---- parts you can buy ----
export const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
/** The nearest few values on sale, nearest first. */
export function shop(v: number, many = 1): number[] { const d = 10 ** Math.floor(Math.log10(v)), all = [d / 10, d, d * 10].flatMap((k) => E24.map((e) => round(e * k, 4))); return all.sort((a, b) => Math.abs(Math.log(a / v)) - Math.abs(Math.log(b / v))).slice(0, many); }
const able = (b: Bit, hz: number) => (b.kind === "cap" ? b.v > 0.25e-12 && b.v < (hz > 2e8 ? 1e-9 : 1e-7) : b.v > (hz > 2e8 ? 0.4e-9 : 5e-9) && b.v < (hz > 2e8 ? 4.7e-7 : 1e-3));
export type Match = { net: Net; /** Worst decibels back over the band, and what the parts lose in the middle of it. */ back: number; heat: number; /** Decibels better at getting power into the antenna than going without. */ gains: number; /** Out of a hundred built with ordinary 5% parts, how many come out good enough. */ yield: number; says: string; stops: "low" | "high" | "none" };
/** Finds real parts that fit an antenna to its transmitter over a band. The load is asked for at any frequency, so what it does either side counts too. */
export function match(load: (hz: number) => Cx, o: { hz: number; band?: number; ohms?: number; good?: number; real?: Real; many?: number }): Match[] {
  const { hz, band = 0, ohms = 50, good = -10, real = usual(hz), many = 5 } = o, fs = band ? [hz - band / 2, hz, hz + band / 2] : [hz], loads = fs.map(load), z = load(hz), none = (l: Cx) => 1 - cx.abs(back(l, ohms)) ** 2, score = (n: Net) => { let t = 0; fs.forEach((f, i) => { t += 1 - undb(through(n, loads[i], f, hz, ohms, real).gain); }); return t / fs.length; };
  const found: { net: Net; is: number }[] = [], tried = new Set<string>(); for (const raw of [...ells(z, ohms, hz), ...[2, 4].flatMap((q) => pis(z, ohms, hz, q))]) {
    if (!raw.every((b) => able(b, hz))) continue; let best: { net: Net; is: number } | null = null; const opts = raw.map((b) => shop(b.v, raw.length > 2 ? 3 : 5)), go = (i: number, n: Net) => { if (i === raw.length) { const is = score(n); if (!best || is < best.is) best = { net: n, is }; return; } for (const v of opts[i]) go(i + 1, [...n, { ...raw[i], v }]); }; go(0, []); const b = best as { net: Net; is: number } | null; if (!b) continue; const key = JSON.stringify(b.net); if (!tried.has(key)) { tried.add(key); found.push(b); }
  }
  return found.sort((a, b) => a.is + a.net.length * 0.01 - b.is - b.net.length * 0.01).slice(0, many).map(({ net }) => { const t = fs.map((f, i) => through(net, loads[i], f, hz, ohms, real)), mid = t[Math.floor(t.length / 2)], r = dice(7); let ok = 0; for (let k = 0; k < 200; k++) { const n = net.map((b) => ({ ...b, v: b.v * (1 + 0.025 * Math.max(-2, Math.min(2, r.bell()))) })); if (fs.every((f, i) => through(n, loads[i], f, hz, ohms, real).back < good)) ok++; } const down = net.filter((b) => b.way === "down"), along = net.filter((b) => b.way === "along"), stops = along.some((b) => b.kind === "coil") && down.every((b) => b.kind === "cap") ? "low" as const : along.every((b) => b.kind === "cap") && down.some((b) => b.kind === "coil") ? "high" as const : "none" as const;
    return { net, back: Math.max(...t.map((x) => x.back)), heat: mid.heat, gains: mid.gain - db(Math.max(1e-6, none(z))), yield: ok / 2, says: netSay(net), stops }; });
}
export const netSay = (n: Net): string => n.map((b) => `${partSay(b.v, b.kind === "coil" ? "H" : "F")} ${b.way === "along" ? "in line" : "to ground"}`).join(", then ");

// ---- keeping harmonics in ----
/** Chebyshev's numbers for a filter of so many parts that ripples by so many decibels. */
export function cheby(n: number, ripple: number): number[] { const b = Math.log(1 / Math.tanh((ripple * Math.LN10) / 40)), y = Math.sinh(b / (2 * n)), a = (k: number) => Math.sin(((2 * k - 1) * Math.PI) / (2 * n)), c = (k: number) => y * y + Math.sin((k * Math.PI) / n) ** 2, g = [(2 * a(1)) / y]; for (let k = 2; k <= n; k++) g.push((4 * a(k - 1) * a(k)) / (c(k - 1) * g[k - 2])); return g; }
export type Stop = { net: Net; /** Decibels it takes off at the wanted frequency, and at each multiple from the second. */ loses: number; stops: number[]; corner: number };
/** A ladder that lets everything below its corner through. Starts with a capacitor to ground, which transmitters like best. */
export function lowPass(o: { hz: number; parts: number; corner?: number; ripple?: number; ohms?: number; real?: Real; exact?: boolean }): Stop {
  const { hz, parts, corner = hz * 1.25, ripple = 0.1, ohms = 50, real = usual(hz) } = o, w = 2 * Math.PI * corner, net: Net = cheby(parts, ripple).map((g, i) => { const b: Bit = i % 2 ? { kind: "coil", way: "along", v: (g * ohms) / w } : { kind: "cap", way: "down", v: g / (ohms * w) }; return { ...b, v: o.exact ? b.v : shop(b.v)[0] }; }), at = (f: number) => through(net, [ohms, 0], f, hz, ohms, real).gain; return { net, corner, loses: -at(hz), stops: [2, 3, 4, 5].map((k) => -at(hz * k)) };
}
/** The simplest filter that takes enough off every harmonic. Its corner moves too: closer in stops more and costs more. */
export function filterFor(hz: number, need: number[], ohms = 50, band = 0): Stop | null {
  if (need.every((n) => n <= 0)) return null; let best: Stop | null = null; for (const parts of [3, 5, 7, 9]) { for (const k of [1.12, 1.2, 1.3, 1.45, 1.6]) { const s = lowPass({ hz, parts, corner: (hz + band / 2) * k, ohms }); if (!s.net.every((b) => able(b, hz))) continue; if (need.every((n, i) => s.stops[i] >= n) && (!best || s.loses < best.loses)) best = s; } if (best) return best; } return lowPass({ hz, parts: 7, ohms });
}
