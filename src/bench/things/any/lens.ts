// Light going along a line, through holes, lenses and curved mirrors: where a picture is sharp, how big it is, how bright, and how wide each thing has to be so that nothing is cut off. For anything somebody looks through, takes pictures with or shines at a wall.
const { abs, max, min, atan, atan2, tan, sqrt, PI } = Math, RAD = PI / 180;
/** Something a long way off. */
export const FAR = -Infinity;
/** One thing on the line. `at` is mm along it. A curved mirror's focal length is half its radius; a flat one only bends the line, so it counts as a hole. */
export type Stop = { name: string; at: number; /** Focal length, mm. */ f?: number; /** Half its clear width, mm. */ r?: number };
export type Light = { /** What lets the least through. */ stop: string; /** How wide a dot comes out at the end, mm. */ blur: number; /** Times as big at the end; less than 0 is upside down. */ size: number; /** How wide each thing has to be so nothing's cut off, mm. */ needs: number[]; /** Half the angle of the light that arrives, radians. */ cone: number; /** Times nearer it looks, for something far off. */ power: number; /** How hard an eye at the end has to work, dioptres. Up to 3 or so is easy. */ strain: number; /** How much of the world is in sight from the end, degrees across. */ sees: number; /** How far from the line the light from the middle is when it gets to the end: 0 when it's sharp. */ miss: number };
/** Follows two rays from the first thing to the last. `half` is half the size of what's looked at: mm, or radians when it's far off. */
export function light(list: Stop[], half = 0): Light {
  const far = list[0].at === FAR, end = list.length - 1, run = (y: number, u: number) => { const at: [number, number][] = [[y, u]]; for (let i = 1; i <= end; i++) { if (!(far && i === 1)) y += u * (list[i].at - list[i - 1].at); if (list[i].f) u -= y / list[i].f!; at.push([y, u]); } return at; };
  // From the middle of the thing every ray is so many times this one. What lets least of it through is the stop.
  const one = far ? run(1, 0) : run(0, 1), lets = list.map((p, i) => (i && p.r && abs(one[i][0]) > 1e-9 ? p.r / abs(one[i][0]) : Infinity)), k = min(...lets), stop = max(0, lets.indexOf(k)), rim = one.map(([y, u]): [number, number] => (k === Infinity ? [y, u] : [y * k, u * k]));
  // From its edge, through the middle of the stop.
  const base = far ? run(0, half) : run(half, 0), s = one[stop][0] ? -base[stop][0] / one[stop][0] : 0, main = base.map(([y, u], i): [number, number] => [y + s * one[i][0], u + s * one[i][1]]), last = list.findLastIndex((p) => p.f);
  // Backwards from the eye or the film: the widest slope that gets out past everything.
  let y = 0, u = 1, sees = Infinity; for (let i = end; i > 0; i--) if (i < end) { y += u * (list[i + 1].at - list[i].at); if (list[i].r) sees = min(sees, list[i].r! / abs(y)); if (list[i].f) u -= y / list[i].f!; }
  return { stop: list[stop].name, blur: 2 * abs(rim[end][0]), size: half && !far ? main[end][0] / half : 0, needs: list.map((_, i) => 2 * (abs(main[i][0]) + abs(rim[i][0]))), cone: abs(atan(rim[end][1])), power: far && half ? main[end][1] / half : 0, strain: last > 0 && rim[last][0] ? (1000 * rim[last][1]) / rim[last][0] : 0, sees: (2 * atan(sees)) / RAD, miss: one[end][0] };
}
/** Slides one of them along, by its place in the list, until the picture at the end is sharp. */
export function focus(list: Stop[], i: number, lo: number, hi: number): number { const miss = (x: number) => light(list.map((p, n) => (n === i ? { ...p, at: x } : p))).miss, s = Math.sign(miss(lo)); for (let q = 0; q < 60; q++) { const m = (lo + hi) / 2; if (Math.sign(miss(m)) === s) lo = m; else hi = m; } return (lo + hi) / 2; }
/** Two lenses that make far things look nearer, for a tube this long from one to the other: the front one's focal length, how many times, and how wide each is. Eyepieces come as 25, 20, 15 and 10 mm; plain magnifier lenses do for the front. */
export function spyglass(long: number, clear: number, o: { times?: number; eye?: number } = {}): { front: number; eye: number; times: number; beam: number; needs: [number, number] } { const eye = o.eye ?? (o.times ? max(8, long / (o.times + 1)) : clampTo(long / 9, [10, 15, 20, 25, 35, 50])), front = long - eye, times = front / eye, p = light([{ name: "sky", at: FAR }, { name: "front lens", at: 0, f: front, r: clear / 2 }, { name: "eyepiece", at: long, f: eye }, { name: "eye", at: long + eye }], 0.5 * RAD); return { front, eye, times, beam: p.blur, needs: [clear, p.needs[2]] }; }
const clampTo = (v: number, list: number[]) => list.reduce((a, b) => (abs(b - v) < abs(a - v) ? b : a));
/** Something small thrown big on a wall, or a scene thrown small on film: how far the lens is from each for this many times, and from one to the other. */
export const thrown = (f: number, times: number): { near: number; far: number; all: number } => ({ near: f * (1 + 1 / times), far: f * (1 + times), all: f * (2 + times + 1 / times) });
/** Where the picture of something `away` from a lens is sharp, mm behind it. Nothing nearer than its focal length has one. */
export const sharpAt = (f: number, away: number): number => (away <= f ? Infinity : away === Infinity ? f : (f * away) / (away - f));
/** The best size for a pinhole this far from the film, mm across: small enough to be sharp, big enough that light doesn't spread at its edge. Rayleigh's rule, for green light. */
export const pinhole = (deep: number): number => 1.9 * sqrt(deep * 0.00055);
/** How much of the world is in sight through a straight tube or box with nothing in it, degrees. */
export const throughTube = (wide: number, long: number): number => (2 * atan2(wide / 2, long)) / RAD;
/** How big a flat mirror has to be to fill a tube this wide with light at 45°: along the slope, and across. */
export const mirrorFor = (wide: number): [number, number] => [wide * Math.SQRT2, wide];
/** How long a hood can be before it shows in the corners of the picture, for a lens this wide that sees this many degrees, and a hood this wide. */
export const hoodFor = (lens: number, sees: number, hood: number): number => max(0, (hood - lens) / 2 / tan((sees / 2) * RAD));
