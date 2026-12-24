// How big something has to be to sound a note. What it is, how it's held and what sets it going pick the rule; one search finds the size that's free. Chimes, xylophone bars, thumb-piano tines, pan pipes, slapped pipes, strings, drum skins, and the hum of a box with a hole in it.
import { STUFF, type Mat } from "../../machine/stuff";
import { OF, type Of } from "../pieces";

const { PI, sqrt, hypot, round, log2, floor, sin, cos, tan, atan2 } = Math, NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
/** Speed of sound in air at 20 °C, m/s, and what a cubic metre of it weighs, kg. */
export const SOUND = 343.2, AIR = 1.204;
/** Notes by number: 60 is middle C and 69 the A everybody tunes to, 440 cycles a second. */
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12), noteName = (n: number) => `${NAMES[((n % 12) + 12) % 12]}${floor(n / 12) - 1}`, numberOf = (f: number) => 69 + 12 * log2(f / 440), cents = (f: number, want: number) => 1200 * log2(f / want);
/** "C5", "F#4", "Bb3", "440 Hz": the number of the note, in halves of a semitone or finer when it was said in cycles. */
export function noteIn(text: string): number | undefined { const f = /(\d+(?:\.\d+)?)\s*(?:hz|hertz|cycles)/i.exec(text); if (f) return numberOf(Number(f[1])); const m = /\b([A-G])\s?(#|♯|b|♭|sharp|flat)?\s?(\d)\b/.exec(text); if (!m) return undefined; const k = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as "C"]!; return 12 * (Number(m[3]) + 1) + k + (/#|♯|sharp/.test(m[2] ?? "") ? 1 : /b|♭|flat/.test(m[2] ?? "") ? -1 : 0); }
export const SCALES = { five: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], all: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } as const; export type Scale = keyof typeof SCALES;
export const step = (s: Scale, i: number) => 12 * floor(i / SCALES[s].length) + SCALES[s][i % SCALES[s].length];

/** What sounds, how it's held and what sets it going. Sizes in mm. `wide` is across the outside and `thick` a bar's thickness or a tube's wall. */
export type Sounds = { what: "bar" | "tube" | "string" | "skin" | "box"; by: "struck" | "plucked" | "blown" | "slapped"; of: Of; wide: number; thick: number; /** Held at one end only: a tine, a ruler on a desk. */ oneEnd?: boolean; /** A tube shut at the far end. */ shut?: boolean; /** A string's length, or its weight in kilograms a metre when that isn't its size times its material. */ long?: number; kgm?: number; /** Litres inside a box. */ litres?: number };
const matOf = (of: Of): Mat => OF[of] ?? "pine", quick = (m: Mat) => sqrt(STUFF[m].e / STUFF[m].rho);
/** How many times stiffer a material is to stretch than to shear. Wood shears easily, so short fat bars sound flat. Nominal, from the usual tables. */
const SHEAR: Partial<Record<Mat, number>> = { oak: 12, pine: 14, bamboo: 14, ply: 14, al: 2.66, steel: 2.6, copper: 2.7, brass: 2.7 };
/** Where a bar or a tube that rings stays still, as a share of its length from each end: hold it there and nowhere else. */
export const STILL = 0.2242;
type Rule = { free: "long" | "pull" | "hole"; /** More of it sounds higher. */ up?: true; at: (s: Sounds, x: number) => number; hold: string };
const inside = (s: Sounds) => Math.max(1, s.wide - 2 * s.thick);
const RULES: [(s: Sounds) => boolean, Rule][] = [
  // A strip held at one end: 0.1615 × thickness ÷ length² × the speed of sound in it.
  [(s) => (s.what === "bar" || s.what === "tube") && !!s.oneEnd, { free: "long", hold: "clamp it hard at one end", at: (s, x) => (s.what === "tube" ? (559.5 * quick(matOf(s.of)) * hypot(s.wide, inside(s))) / 4 / (x * x) : (161.54 * s.thick * quick(matOf(s.of))) / (x * x)) }],
  // A bar on its two still points: 1.028 in place of 0.1615, and less a bit because short bars also shear (Goens' sum).
  [(s) => s.what === "bar", { free: "long", hold: "still", at: (s, x) => (1028 * s.thick * quick(matOf(s.of))) / (x * x) / sqrt(1 + ((s.thick / x) ** 2 / 12) * (49.48 + 1.2 * (SHEAR[matOf(s.of)] ?? 3) * 12.3)) }],
  [(s) => s.what === "tube" && s.by === "struck", { free: "long", hold: "still", at: (s, x) => (3560.8 * quick(matOf(s.of)) * (hypot(s.wide, inside(s)) / 4)) / (x * x) }],
  // Air in a tube: half a wave when both ends are open, a quarter when one is shut. An open end counts as 0.6133 of its radius longer.
  [(s) => s.what === "tube", { free: "long", hold: "anywhere: it's the air that sounds", at: (s, x) => (s.shut ? (SOUND * 1000) / (4 * (x + 0.3067 * inside(s))) : (SOUND * 1000) / (2 * (x + 0.6133 * inside(s)))) }],
  // A string: the square root of its pull over its weight, by twice its length.
  [(s) => s.what === "string", { free: "pull", up: true, hold: "at both ends", at: (s, x) => sqrt(x / (s.kgm ?? (STUFF[matOf(s.of)].rho * PI * s.wide * s.wide) / 4e6)) / (2 * ((s.long ?? 600) / 1000)) }],
  // A skin over an open rim, pulled this many newtons a metre. The air it shoves about counts too.
  [(s) => s.what === "skin", { free: "pull", up: true, hold: "all round its rim", at: (s, x) => (2.405 / (PI * (s.wide / 1000))) * sqrt(x / ((STUFF[matOf(s.of)].rho * s.thick) / 1000 + 0.85 * AIR * (s.wide / 2000))) }],
  // A box of air with a round hole in it: Helmholtz's sum.
  [(s) => s.what === "box", { free: "hole", up: true, hold: "anywhere", at: (s, x) => (SOUND / (2 * PI)) * sqrt((PI * (x / 2) ** 2) / (s.thick + 0.85 * x) / (s.litres ?? 1)) }],
];
export type Sized = { /** Which size this is: how long, how hard it's pulled (N, or N a metre), or how wide its hole. */ free: Rule["free"]; x: number; note: number; name: string; /** Hundredths of a semitone out once it's rounded to what somebody can mark. */ off: number; hold: string; /** mm from each end, where it has to be held or hung. */ from?: number };
/** The size that sounds this note. */
export function sizeFor(s: Sounds, note: number): Sized { const [, r] = RULES.find(([is]) => is(s))!, want = hz(note); let lo = r.free === "pull" ? 0.01 : 2, hi = r.free === "pull" ? 1e5 : 2e4; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (r.at(s, m) > want === !!r.up) hi = m; else lo = m; } const x = r.free === "long" ? round(lo * 2) / 2 : r.free === "hole" ? round(lo * 10) / 10 : lo; return { free: r.free, x, note, name: noteName(round(note)), off: cents(r.at(s, x), want), hold: r.hold === "still" ? `${round(x * STILL)} mm from each end` : r.hold, ...(r.hold === "still" ? { from: x * STILL } : {}) }; }
/** The note something that size sounds. */
export const noteOf = (s: Sounds, x: number) => numberOf(RULES.find(([is]) => is(s))![1].at(s, x));
/** So many of them up a scale, the longest first and no longer than there's room for, unless somebody has said which note it starts on. */
export function ladder(s: Sounds, n: number, most: number, o: { scale?: Scale; from?: number } = {}): Sized[] { const scale = o.scale ?? "five", from = o.from ?? Math.ceil(noteOf(s, most) - 0.02); return Array.from({ length: n }, (_, i) => sizeFor(s, from + step(scale, i))); }

// ---- pipes with finger holes ----
type Air = { long: number; hole?: { d: number; deep: number; open: boolean } };
/** How far through its wave a note is when it reaches the end you blow, in half turns, for a pipe open at both ends: it sounds when that's 1. A finger hole counts as its depth and three quarters of its width: Benade's figures. */
function waves(f: number, bore: number, air: Air[], mouth: number): number { const w = (2 * PI * f) / (SOUND * 1000); let at = (w * 0.6133 * bore) / 2; for (const { long, hole } of air) { at += w * long; if (hole) { const a = (hole.d / bore) ** 2, c = cos(at) / sin(at) + (hole.open ? a / tan(w * (hole.deep + 0.75 * hole.d)) : -a * tan(w * hole.deep)); at = atan2(1, c) + floor(at / PI) * PI; } } return (at + w * mouth) / PI; }
const seek = (lo: number, hi: number, over: (x: number) => boolean) => { for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2; if (over(m)) hi = m; else lo = m; } return (lo + hi) / 2; };
/** Where to drill a flute, mm from the middle of the hole you blow, the far end's first; and how long it is from there. Each hole is moved until its note is right with everything below it open. One that comes out too near its neighbour is made smaller, which moves it up. */
export function drill(notes: number[], pipe: { bore: number; wall: number; /** How much longer the blowing hole makes it seem. */ mouth?: number }, d0: number, least = 18): { long: number; at: number[]; d: number[] } {
  const { bore, wall } = pipe, mouth = pipe.mouth ?? 42, d = notes.slice(1).map(() => d0); let long = (SOUND * 500) / hz(notes[0]) - mouth, at = notes.slice(1).map((x) => (SOUND * 500) / hz(x) - mouth - 10); const air = (open: number): Air[] => { const a: Air[] = []; let from = long; at.forEach((x, i) => { a.push({ long: from - x, hole: { d: d[i], deep: wall, open: i < open } }); from = x; }); return [...a, { long: from }]; };
  for (let k = 0; k < 14; k++) { long = seek((at[0] ?? 0) + 5, 2500, (x) => { long = x; return waves(hz(notes[0]), bore, air(0), mouth) > 1; }); at.forEach((_, i) => { at[i] = seek((at[i + 1] ?? 10) + 2, (i ? at[i - 1] : long) - 5, (x) => { at[i] = x; return waves(hz(notes[i + 1]), bore, air(i + 1), mouth) > 1; }); }); if (k < 10) at.forEach((x, i) => { if (i && at[i - 1] - x < least && d[i] > 4) d[i] -= 0.5; }); }
  return { long: round(long * 2) / 2, at: at.map((x) => round(x * 2) / 2), d };
}
