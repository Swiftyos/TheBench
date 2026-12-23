// What anyone may send, and how strongly. These are facts looked up and written down with where they came from, not worked out. They're a guide to designing within the law, not legal advice, and they change: check before you sell anything or turn the power up.
import { hzSay, wattSay } from "./sums";

export type Where = "EU" | "US";
export type Band = {
  id: string; name: string; from: number; to: number; where: Where; /** Most it may send towards its strongest side, watts EIRP. For the US's limits set as volts a metre at 3 m, turned into the same thing. */ eirp: number; /** Most into the antenna's socket, watts, where that's limited too. */ out?: number;
  /** Share of the time it may be on. */ duty?: number; /** Widest signal, hertz, and the narrowest where there is one. */ widest?: number; narrowest?: number; /** Only on these exact frequencies. */ only?: number[]; note?: string; from2: string;
};
const erp = (w: number) => w * 1.64, field = (volts: number, metres = 3) => (volts * metres) ** 2 / 30, M = 1e6;
const SRD = "ERC Recommendation 70-03", P = "47 CFR ";
/** Bands anyone may use without a licence. */
export const OPEN: Band[] = [
  { id: "eu27", name: "27 MHz", from: 26.957 * M, to: 27.283 * M, where: "EU", eirp: erp(0.01), from2: `${SRD}, annex 1` },
  { id: "eu40", name: "40 MHz", from: 40.66 * M, to: 40.7 * M, where: "EU", eirp: erp(0.01), from2: `${SRD}, annex 1` },
  { id: "eu433", name: "433 MHz", from: 433.05 * M, to: 434.79 * M, where: "EU", eirp: erp(0.01), duty: 0.1, from2: `${SRD}, annex 1` },
  { id: "eu433n", name: "433 MHz, narrow", from: 434.04 * M, to: 434.79 * M, where: "EU", eirp: erp(0.0099), widest: 25000, note: "At any time, as long as it's no wider than 25 kHz.", from2: `${SRD}, annex 1` },
  { id: "eu863", name: "863 to 865 MHz", from: 863 * M, to: 865 * M, where: "EU", eirp: erp(0.025), duty: 0.001, from2: `${SRD}, annex 1` },
  { id: "eufm", name: "FM radio, tiny", from: 87.5 * M, to: 108 * M, where: "EU", eirp: erp(50e-9), widest: 200000, note: "Only for sound, to a radio in the same room.", from2: `${SRD}, annex 13` },
  { id: "eupmr", name: "446 MHz walkie-talkies", from: 446 * M, to: 446.2 * M, where: "EU", eirp: erp(0.5), widest: 12500, note: "Only for hand-held radios with a built-in antenna.", from2: "ECC Decision (15)05" },
  { id: "eu865", name: "865 to 868 MHz", from: 865 * M, to: 868 * M, where: "EU", eirp: erp(0.025), duty: 0.01, from2: `${SRD}, annex 1` },
  { id: "eu868", name: "868 MHz", from: 868 * M, to: 868.6 * M, where: "EU", eirp: erp(0.025), duty: 0.01, from2: `${SRD}, annex 1` },
  { id: "eu8687", name: "868.7 to 869.2 MHz", from: 868.7 * M, to: 869.2 * M, where: "EU", eirp: erp(0.025), duty: 0.001, from2: `${SRD}, annex 1` },
  { id: "eu8694", name: "869.4 to 869.65 MHz", from: 869.4 * M, to: 869.65 * M, where: "EU", eirp: erp(0.5), duty: 0.1, from2: `${SRD}, annex 1` },
  { id: "eu8697", name: "869.7 to 870 MHz", from: 869.7 * M, to: 870 * M, where: "EU", eirp: erp(0.005), from2: `${SRD}, annex 1` },
  { id: "eu24w", name: "2.4 GHz, wide or hopping", from: 2400 * M, to: 2483.5 * M, where: "EU", eirp: 0.1, narrowest: 5e5, note: "No more than 10 mW in any one megahertz unless it hops.", from2: `${SRD}, annex 3, and EN 300 328` },
  { id: "eu24", name: "2.4 GHz", from: 2400 * M, to: 2483.5 * M, where: "EU", eirp: 0.01, from2: `${SRD}, annex 1` },
  { id: "eu58", name: "5.8 GHz", from: 5725 * M, to: 5875 * M, where: "EU", eirp: 0.025, from2: `${SRD}, annex 1` },
  { id: "us27", name: "27 MHz", from: 26.96 * M, to: 27.28 * M, where: "US", eirp: field(0.01), from2: `${P}15.227` },
  { id: "usfm", name: "FM radio, tiny", from: 88 * M, to: 108 * M, where: "US", eirp: field(2.5e-4), widest: 200000, note: "To a radio in the same room.", from2: `${P}15.239` },
  { id: "us433", name: "433 MHz remote controls", from: 420 * M, to: 445 * M, where: "US", eirp: field(0.011), note: "Only for something you press, such as a remote control. Sensors that send by themselves get less than half the volts, and long gaps.", from2: `${P}15.231` },
  { id: "usmurs", name: "MURS", from: 151.81 * M, to: 154.61 * M, only: [151.82, 151.88, 151.94, 154.57, 154.6].map((x) => x * M), where: "US", eirp: 2 * 1.64, out: 2, widest: 20000, note: "Only on its five channels.", from2: `${P}95 subpart J` },
  { id: "us915w", name: "915 MHz, wide or hopping", from: 902 * M, to: 928 * M, where: "US", eirp: 4, out: 1, narrowest: 5e5, note: "At least 500 kHz wide, or hopping over 50 channels.", from2: `${P}15.247` },
  { id: "us915", name: "915 MHz", from: 902 * M, to: 928 * M, where: "US", eirp: field(0.05), from2: `${P}15.249` },
  { id: "us24w", name: "2.4 GHz, wide or hopping", from: 2400 * M, to: 2483.5 * M, where: "US", eirp: 4, out: 1, narrowest: 5e5, note: "At least 500 kHz wide, or hopping over 75 channels.", from2: `${P}15.247` },
  { id: "us24", name: "2.4 GHz", from: 2400 * M, to: 2483.5 * M, where: "US", eirp: field(0.05), from2: `${P}15.249` },
  { id: "us58w", name: "5.8 GHz, wide or hopping", from: 5725 * M, to: 5850 * M, where: "US", eirp: 4, out: 1, narrowest: 5e5, note: "At least 500 kHz wide, or hopping over 75 channels.", from2: `${P}15.247` },
];
/** Bands for people with an amateur licence. The edges are the narrower ones, so they hold in most countries; the power is what a full licence usually allows. */
export const HAM: [name: string, from: number, to: number][] = [["160 m", 1.81, 2], ["80 m", 3.5, 3.8], ["40 m", 7, 7.2], ["30 m", 10.1, 10.15], ["20 m", 14, 14.35], ["17 m", 18.068, 18.168], ["15 m", 21, 21.45], ["12 m", 24.89, 24.99], ["10 m", 28, 29.7], ["6 m", 50, 52], ["2 m", 144, 146], ["70 cm", 430, 440], ["23 cm", 1240, 1300], ["13 cm", 2400, 2450], ["6 cm", 5725, 5850], ["3 cm", 10000, 10500]].map(([n, a, b]) => [n as string, (a as number) * M, (b as number) * M]);
/** Where people mostly listen. Sending there can hurt somebody. */
export const LISTEN: [name: string, from: number, to: number, why: string][] = [["broadcast radio", 87.5 * M, 108 * M, "People listen to the radio there"], ["aircraft voice and navigation", 108 * M, 137 * M, "Pilots and controllers talk and navigate there"], ["weather satellites", 137 * M, 138 * M, "Satellites send pictures down there"], ["distress beacons", 406 * M, 406.1 * M, "Rescue beacons use it"], ["aircraft beacons", 1030 * M, 1090.5 * M, "Aircraft tell each other where they are there"], ["satellite navigation", 1164 * M, 1300 * M, "GPS and its like are heard there"], ["satellite navigation", 1559 * M, 1610 * M, "GPS and its like are heard there"], ["radio telescopes", 1400 * M, 1427 * M, "It's kept quiet for radio telescopes, everywhere"]];
export const listening = (hz: number) => LISTEN.find(([, a, b]) => hz >= a && hz <= b);
export type Allowed = { ok: boolean; /** Most EIRP, watts. */ most: number; band?: Band; ham?: string; says: string };
/** What may be sent here. With an amateur licence there's far more room in some bands. */
export function allowed(hz: number, wide: number, where: Where, ham = false): Allowed {
  const l = listening(hz), h = HAM.find(([, a, b]) => hz >= a && hz <= b), inside = OPEN.filter((b) => b.where === where && hz - wide / 2 >= b.from - 1 && hz + wide / 2 <= b.to + 1 && wide <= (b.widest ?? Infinity) && wide >= (b.narrowest ?? 0) && (!b.only || b.only.some((c) => Math.abs(c - hz) < 2500))).sort((a, b) => b.eirp - a.eirp), b = inside[0];
  if (ham && h) return { ok: true, most: 400, ham: h[0], says: `The ${h[0]} amateur band. Your licence sets the power.` }; if (b) return { ok: true, most: b.eirp, band: b, says: `${b.name}: up to ${wattSay(b.eirp)} from the antenna without a licence${b.duty ? `, on no more than ${b.duty * 100}% of the time` : ""}.${b.note ? ` ${b.note}` : ""}` };
  return { ok: false, most: 0, says: l ? `${l[3]}. Nobody may send there without permission.` : h ? `Only people with an amateur licence may send on ${hzSay(hz)}.` : `There's no band at ${hzSay(hz)} that anyone may send on without a licence.` };
}
/** The nearest band anyone may use, for a frequency that isn't in one. */
export const nearest = (hz: number, where: Where): Band | undefined => OPEN.filter((b) => b.where === where).sort((a, b) => Math.abs(Math.log((a.from + a.to) / 2 / hz)) - Math.abs(Math.log((b.from + b.to) / 2 / hz)))[0];
/** The most that may leak out at some other frequency, dBm EIRP. */
export function stray(hz: number, where: Where, ham = false, watts = 0, own = hz): { dbm: number; from: string } {
  if (ham && where === "US") { const p = 10 * Math.log10(Math.max(watts, 1e-9)) + 30; return { dbm: own < 30 * M ? p - 43 : watts <= 25 ? Math.min(p - 40, -16) : p - 60, from: `${P}97.307` }; }
  if (ham) { const p = 10 * Math.log10(Math.max(watts, 1e-9)) + 30, off = Math.min(43 + 10 * Math.log10(Math.max(watts, 1e-3)), own < 30 * M ? 50 : 70); return { dbm: p - Math.max(off, 0), from: "ITU Radio Regulations, appendix 3" }; }
  if (where === "US") return hz > 960 * M ? { dbm: 10 * Math.log10(field(5e-4)) + 30, from: `${P}15.209` } : { dbm: 10 * Math.log10(field(hz > 216 * M ? 2e-4 : hz > 88 * M ? 1.5e-4 : 1e-4)) + 30, from: `${P}15.209` };
  return [[47, 74], [87.5, 118], [174, 230], [470, 790]].some(([a, b]) => hz >= a * M && hz <= b * M) ? { dbm: -54, from: "EN 300 220" } : { dbm: hz < 1000 * M ? -36 : -30, from: "EN 300 220" };
}
/** The strongest it may be where people are, watts a square metre, for anyone and all day. */
export const safe = (hz: number): number => { const f = hz / M; return f < 30 ? Math.min((300 / f ** 0.7) ** 2, 83 ** 2 * 4) / 377 : f < 400 ? 2 : f < 2000 ? f / 200 : 10; };
/** How far to stay from it, metres. */
export const keepOff = (eirp: number, hz: number) => Math.sqrt(eirp / (4 * Math.PI * safe(hz)));
export const SAFE_FROM = "ICNIRP 2020, whole body, general public";
