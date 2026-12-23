// Sticks between points: posts, rafters, ties and braces, each as thick as what it carries asks for and no thinner than a shop sells. What stops a frame leaning over, and what keeps it on the ground when the wind gets under it.
import { barFor, matOf, type Of, type Piece, type Seat, type Table, type Vec } from "./way";

const G = 9.81, WOODEN = new Set<Of>(["wood", "plywood", "hardwood"]);
/** Sawn wood and strip, tube, pipe and cane, mm, at sizes shops keep. Nominal. */
const SAWN: [number, number][] = [[3, 3], [4, 4], [6, 6], [8, 8], [10, 10], [12, 12], [15, 15], [19, 19], [19, 38], [38, 38], [38, 64], [38, 89], [89, 89], [89, 140], [140, 140], [190, 190]], TUBES = [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 32, 40, 48, 60, 76, 89, 114], PVC = [21.3, 26.7, 33.4, 42.2, 48.3, 60.3, 88.9, 114.3], CANE = [3, 5, 8, 12, 16, 20, 25, 32, 40, 50, 65, 80, 100], DOWEL = [3, 4, 5, 6, 8, 10, 12, 15, 18, 22, 25, 28, 35, 44, 50, 60, 75, 100, 125, 150];
/** Wood that's round by its name: poles, sticks and branches. The rest is sawn. */
export const isPole = (p: Piece) => /\b(?:poles?|sticks?|branch(?:es)?|dowels?|rods?|logs?|canes?|twigs?|stakes?)\b/i.test(p.name);
/** What weather does to something: wind on a wall and under a roof (Pa), and snow on a flat roof (Pa). Low down among houses and trees a gust of 25 m/s, 90 km/h; cloth comes down before a gale, so 14. Snow as in lowland Britain, 0.6 kN/m²: go by your own if it's more. */
export function weather(t: Table, cloth = false): { out: boolean; wind: number; snow: number } { const out = t.idea.where === "outside" || !!t.idea.out || (t.idea.where === "desk" && t.W[2] > 1500), v = cloth ? 14 : 25; return { out, wind: out ? 0.613 * v * v : 0, snow: out ? (cloth ? 100 : 600) : 0 }; }
/** The stick to use: stiff enough that `push` newtons across it bend it by no more than a hundredth of its length, held at both ends unless it's free at one, and stiff enough to stand under `down` newtons with three to spare. On edge, a rafter only has to be deep. Front to back and side to side, as if it stood up. */
export function stickFor(of: Of, long: number, o: { push?: number; down?: number; free?: boolean; edge?: boolean; share?: number; round?: boolean }): [number, number] {
  const L = long / 1000, m = matOf(of), pipe = !WOODEN.has(of), bend = barFor(of, long, Math.max(o.push ?? 0, 0.02 * long * 0.01), { both: !o.free, share: o.share ?? 0.01, pipe, least: 2 }), bow = ((64 * 3 * (o.free ? 4 : 1) * (o.down ?? 0) * L * L) / (Math.PI ** 3 * m.e * (pipe ? 0.6 : 1))) ** 0.25 * 1000, d = Math.max(bend, bow, long / 90);
  // A square stick 0.88 as wide as a round one bends the same.
  if (WOODEN.has(of) && !o.round) { const I = (0.876 * d) ** 4, hit = SAWN.find(([a, b]) => (o.edge ? a * b ** 3 >= I && b <= 5 * a : Math.min(a, b) ** 3 * Math.max(a, b) >= I * 0.98)) ?? SAWN.at(-1)!; return o.edge ? [hit[1], hit[0]] : hit; }
  const list = of === "PVC pipe" ? PVC : of === "bamboo" ? CANE : WOODEN.has(of) ? DOWEL : TUBES, k = list.find((x) => x >= d) ?? Math.ceil(d); return [k, k];
}
/** Runs a piece from one point to another. Wood is square, the rest is round. */
export function stick(t: Table, p: Piece, a: Vec, b: Vec, thick: [number, number], o: Partial<Seat> = {}): Seat[] { const want = WOODEN.has(p.of) ? (isPole(p) ? "rod" : "block") : ["bamboo", "rope"].includes(p.of) ? "rod" : "tube"; if (p.shape !== want) t.turnInto(p, want); return t.bar(p, a, b, [p.given?.[0] ?? thick[0], p.given?.[1] ?? thick[1]], o); }

type Pair = [number, number];
/** How many ways a frame of loose joints can still lean or fold. `held` are the points that can't move. It's the number of free directions less the number of separate stretches the sticks forbid. */
export function floppy(at: Vec[], sticks: Pair[], held: number[]): number {
  const free = at.map((_, i) => i).filter((i) => !held.includes(i)), col = new Map(free.map((i, k) => [i, 3 * k])), rows = sticks.map(([i, j]) => { const r = new Array(3 * free.length).fill(0), d = [0, 1, 2].map((a) => at[j][a] - at[i][a]), L = Math.hypot(...d) || 1; for (const a of [0, 1, 2]) { if (col.has(i)) r[col.get(i)! + a] = -d[a] / L; if (col.has(j)) r[col.get(j)! + a] = d[a] / L; } return r as number[]; });
  let rank = 0; for (let c = 0; c < 3 * free.length && rank < rows.length; c++) { let best = rank; for (let r = rank; r < rows.length; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r; if (Math.abs(rows[best][c]) < 1e-7) continue; [rows[rank], rows[best]] = [rows[best], rows[rank]]; for (let r = rank + 1; r < rows.length; r++) { const k = rows[r][c] / rows[rank][c]; if (k) for (let x = c; x < 3 * free.length; x++) rows[r][x] -= k * rows[rank][x]; } rank++; } return 3 * free.length - rank;
}
/** Which of these braces it needs, in the order they're offered: every one that stops a way of leaning nothing else has stopped. */
export function missing(at: Vec[], sticks: Pair[], held: number[], offer: Pair[]): Pair[] { const all = [...sticks], out: Pair[] = []; let left = floppy(at, all, held); for (const p of offer) { if (!left) break; const now = floppy(at, [...all, p], held); if (now < left) { all.push(p); out.push(p); left = now; } } return out; }

/** What keeps it on the ground when a gust gets under the roof and pushes on its biggest side at once: how hard each foot is pulled up, N, and how somebody would hold it. A peg holds about 250 N, a screw-in ground anchor 2,000 N, and concrete poured in a hole 15 kN for every square metre of its side: all nominal. */
export function footing(t: Table, o: { feet: number; roof: number; wind: number; kg: number; thick: number; /** Its biggest side that catches the wind, m². */ side: number; /** How far apart its feet are the way that pushes it over, mm. */ apart: number; cloth?: boolean; floor?: Piece }): { lift: number; how: "stands" | "pegs" | "ground" | "floor" } {
  if (!o.wind) return { lift: 0, how: "stands" }; const n = Math.max(2, o.feet), net = 1.3 * o.wind * o.roof - 0.9 * o.kg * G, lean = (1.5 * o.wind * o.side * t.W[2]) / 2000, edge = Math.max(0, net / 2 + lean / (o.apart / 1000)), lift = edge / (n / 2), km = `${o.cloth ? 50 : 90} km/h`;
  if (o.cloth) { const k = Math.max(1, Math.ceil(lift / 250)); t.hold("ground"); t.say(`Pegs: ${k * n} of them, ${k === 1 ? "one" : k} at each foot, ${lift > 1 ? `because a gust of ${km} lifts it by ${Math.round(lift)} N there` : "so the wind can't push it along"}`); return { lift, how: "pegs" }; }
  if (o.floor) { t.say(`${o.floor.name}: the posts are bolted down to it${edge > 1 ? `. Hold it down with ${Math.max(2, Math.ceil(edge / 2000))} ground anchors along the front and as many along the back, because a gust of ${km} lifts that edge with ${Math.round(edge / 10) * 10} N` : ""}`); return { lift, how: "floor" }; }
  // Each foot is a block of concrete too heavy to lever over, the soil's help not counted, and rough enough not to be pulled out. Nobody digs deeper than 900 mm by hand, so after that it only gets wider.
  const M = lean / n, cube = ((2 * M) / (2400 * G)) ** 0.25, a = Math.max(0.25, (3 * o.thick) / 1000, cube > 0.9 ? Math.sqrt(M / (1200 * G * 0.9)) : cube), deep = Math.min(0.9, Math.max(0.3, cube, (t.W[2] * 0.2) / 1000, (lift * 1.5) / (15000 * 4 * a))), up = (v: number) => Math.ceil(v * 20 - 1e-6) * 50; t.hold("ground"); t.say(`Posts: ${up(deep)} mm longer than drawn, each in a hole ${up(a)} mm across filled with concrete, against a gust of ${km}`); return { lift, how: "ground" };
}
/** How many sticks side by side cross a length when they stand no further apart than this. */
export const across = (long: number, apart: number): number[] => { const n = Math.max(2, Math.ceil(long / apart) + 1); return Array.from({ length: n }, (_, i) => (i / (n - 1) - 0.5) * long); };
