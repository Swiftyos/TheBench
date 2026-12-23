// Plain single-line letters for signs, stencils, stamps, badges and name plates. Each is strokes on a grid 4 wide and 6 tall, turned into bars of any width.
import { plate, type Solid, type V2 } from "../machine/solid";
import { join } from "../machine/solid";
const L: Record<string, string> = {
  A: "00 26 40|12 32", B: "00 06 36 45 44 33 03|33 42 41 30 00", C: "45 36 16 05 01 10 30 41", D: "00 06 26 44 42 20 00", E: "46 06 00 40|03 33", F: "46 06 00|03 33", G: "45 36 16 05 01 10 30 41 43 23", H: "00 06|40 46|03 43", I: "20 26", J: "36 31 20 10 01", K: "00 06|46 03 40", L: "06 00 40", M: "00 06 23 46 40", N: "00 06 40 46", O: "10 01 05 16 36 45 41 30 10", P: "00 06 36 45 44 33 03", Q: "10 01 05 16 36 45 41 30 10|22 40", R: "00 06 36 45 44 33 03|23 40", S: "45 36 16 05 04 13 33 42 41 30 10 01", T: "06 46|26 20", U: "06 01 10 30 41 46", V: "06 20 46", W: "06 10 23 30 46", X: "00 46|06 40", Y: "06 23 46|23 20", Z: "06 46 00 40",
  "0": "10 01 05 16 36 45 41 30 10|11 35", "1": "05 26 20|10 30", "2": "05 16 36 45 44 00 40", "3": "05 16 36 45 44 33 23|33 42 41 30 10 01", "4": "30 36 02 42", "5": "46 06 03 33 42 41 30 00", "6": "36 16 04 01 10 30 41 42 33 03", "7": "06 46 10", "8": "13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33", "9": "10 30 42 45 36 16 05 04 13 43",
  "-": "13 33", "+": "13 33|21 25", ".": "20 20", ",": "20 1-1", "!": "26 22|20 20", "?": "05 16 36 45 44 22|20 20", "'": "26 25", "&": "40 05 16 25 01 10 20 42", "/": "00 46", ":": "24 24|21 21", "#": "10 16|30 36|02 42|04 44", "=": "12 32|14 34", "♭": "06 01 23 24 14 03",
};
/** The strokes of some words, `h` tall, starting at 0,0: each is a run of points. Letters it doesn't know are left as a space. */
export function strokes(words: string, h: number, gap = 1.6): { lines: V2[][]; wide: number } {
  const u = h / 6, lines: V2[][] = []; let x = 0; for (const ch of words.toUpperCase()) { const g = L[ch]; if (!g) { x += 3 * u; continue; } const runs = g.split("|").map((r) => (r.replace(/ /g, "").match(/-?\d/g) ?? []).map(Number)).map((n) => Array.from({ length: n.length >> 1 }, (_, i): V2 => [n[2 * i], n[2 * i + 1]])), lo = Math.min(...runs.flat().map((p) => p[0])), hi = Math.max(...runs.flat().map((p) => p[0])); for (const r of runs) lines.push(r.map(([a, b]): V2 => [x + (a - lo) * u, b * u])); x += (hi - lo + gap) * u; }
  return { lines, wide: Math.max(0, x - gap * u) };
}
/** One stroke as an outline, round at both ends. */
const bar = (a: V2, b: V2, r: number): V2[] => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), out: V2[] = []; for (let i = 0; i <= 8; i++) { const f = t + Math.PI / 2 + (i * Math.PI) / 8; out.push([a[0] + r * Math.cos(f), a[1] + r * Math.sin(f)]); } for (let i = 0; i <= 8; i++) { const f = t - Math.PI / 2 + (i * Math.PI) / 8; out.push([b[0] + r * Math.cos(f), b[1] + r * Math.sin(f)]); } return out; };
/** Words as solid letters lying in x and y with their middle at 0,0, `t` thick upwards from z = 0. `wide` squeezes them to fit. */
export function lettered(words: string, h: number, t: number, o: { stroke?: number; wide?: number } = {}): { solid: Solid | null; wide: number; h: number } {
  let s = strokes(words, h); if (o.wide && s.wide > o.wide) { h *= o.wide / s.wide; s = strokes(words, h); } const r = (o.stroke ?? h * 0.16) / 2, bars = s.lines.flatMap((l) => (l.length < 2 ? [] : l.slice(1).map((b, i) => plate(bar(l[i], b, r), t, [], [-s.wide / 2, -h / 2, 0])))); return { solid: bars.length ? join(...bars) : null, wide: s.wide + 2 * r, h: h + 2 * r };
}
