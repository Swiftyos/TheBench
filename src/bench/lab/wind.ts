// When is a wind tunnel done? A blunt shape sheds one swirl after another, so the push on it never holds still. What has to settle is its average, and it has to say how far off that average may be, or two designs can't be compared.

/** Averages over some steps of the tunnel, as force numbers, and how far the sideways and upward push strayed from their own averages. */
export type Push = { drag: number; side: number; lift: number; shake: number };
/** One go of the tunnel, that many steps long. */
export type Go = (steps: number) => Push;
export type How = { /** Sure enough: the drag is within this share of the truth. */ near?: number; /** Never more trips than this. */ most?: number; /** How long it may go on past the first four trips, in milliseconds. */ wait?: number; tell?: (share: number) => void; clock?: () => number };
export type Blown = {
  /** Averages, with the start left out. */ drag: number; lift: number;
  /** How far off the drag may be, as a share of it, nine times in ten. */ give: number; /** That's as near as was asked for. */ sure: boolean;
  /** How hard it's pushed about sideways and up, as a force number: it stays within this about two thirds of the time. */ shake: number;
  /** Trips it took in all. */ trips: number };
const N = 10, mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length, vary = (a: number[]) => { const m = mean(a); return a.reduce((p, q) => p + (q - m) ** 2, 0) / (a.length - 1); };
/** How far the average of these may be from the truth, nine times in ten. The worst of three guesses, since each alone is too sure of itself.
 *  Two cut the run into four and six parts and see how far apart those are (Student's t for so few). The third knows how slowly a wake evens out: swirls come in long spells, so four times the wind doesn't halve the error, as it would for dice. Over a hundred trips past our plane and rocket the error fell with the wind to the power 0.3. The 3 was set on twenty other runs of those two: 2.5 was right too seldom. */
export function astray(a: number[]): number {
  const parts = ([[4, 3.18], [6, 2.57]] as const).map(([k, t]) => { const n = Math.floor(a.length / k), from = a.length - n * k; return t * Math.sqrt(vary(Array.from({ length: k }, (_, i) => mean(a.slice(from + i * n, from + (i + 1) * n)))) / k); }), twos = a.slice(1).map((x, i) => (x + a[i]) / 2); return Math.max(...parts, (3 * Math.sqrt(vary(twos))) / (a.length / 2) ** 0.3);
}
/** What to own up to while the start is still felt, as a share of the drag. A flat plate face on read 19% low then, and none of eight shapes was further out. */
const START = 0.2;
/** How many trips the start lasted, going by how hard the shape shakes sideways, a tenth of a trip at a time. `over` says whether it has ended.
 *  At first the wake is the same on every side. Nothing shakes, and the drag holds so steady that it looks finished when it isn't. Then the shaking grows about ten times over with each trip, until the wake swings. So the start ends with the first trip that shakes a quarter as hard as the hardest, and it takes three trips from there to be sure of that. Over eight shapes from a standing start, 17 claims in 18 were then right. */
export function started(shakes: number[]): { trips: number; over: boolean } {
  const each = Array.from({ length: Math.floor(shakes.length / N) }, (_, i) => mean(shakes.slice(i * N, (i + 1) * N))), most = Math.max(...each), trips = each.findIndex((x) => x >= most / 4);
  return { trips, over: each.length - trips >= 3 };
}
/** Blows until the average drag is sure to within `near`, or it's out of time. A trip is the steps the wind takes to go through the tunnel once. The first half of the run is left out, up to five trips: until then the start is still felt, and the drag of our rocket read 12% high on average over trips three and four.
 *  It only looks now and then, each time after half as much again. Stopping the first moment it seems sure would mostly catch it at a lucky one. */
export function blow(go: Go, trip: number, how?: How): Blown { const w = blowing(trip, how); let r = w.next(); while (!r.done) r = w.next(go(r.value)); return r.value; }
/** The same, for a tunnel that lets other things happen while it's busy. */
export async function blowSoon(go: (steps: number) => Promise<Push>, trip: number, how?: How): Promise<Blown> { const w = blowing(trip, how); let r = w.next(); while (!r.done) r = w.next(await go(r.value)); return r.value; }
/** The waiting itself. It asks for a number of steps, and is handed what they came to. */
export function* blowing(trip: number, { near = 0.05, most = 40, wait = 0, tell = () => {}, clock = () => performance.now() }: How = {}): Generator<number, Blown, Push> {
  const all: Push[] = [], from = clock(); let look = Math.min(4, most) * N;
  for (;;) {
    // The first four trips fill most of the bar. How many more it takes nobody knows, so it creeps after that.
    tell(all.length < N * 4 ? (all.length / N / 4) * 0.8 : 0.8 + (0.19 * (all.length - N * 4)) / Math.max(1, N * (most - 4))); const r = yield Math.ceil(trip / N); if (!Number.isFinite(r.drag)) throw new Error("The air in the tunnel broke up, so there's no answer for this shape."); all.push(r);
    const late = clock() - from >= wait && all.length >= Math.min(4, most) * N; if (all.length < look && !late) continue;
    const start = started(all.map((x) => x.shake)), l = all.slice(Math.max(start.over ? start.trips * N : 0, Math.min(N * 5, all.length >> 1))), d = l.map((x) => x.drag), drag = mean(d), off = astray(d), give = Math.max(off ? off / Math.abs(drag) : 0, start.over ? 0 : START), sure = give <= near; if (!sure && !late && all.length < N * most) { look = Math.min(N * most, Math.ceil(all.length * 1.5)); continue; }
    // Its own wobble inside each tenth, and how far the tenths stray from each other, come to one spread.
    return { drag, lift: mean(l.map((x) => x.lift)), give, sure, shake: Math.sqrt(mean(l.map((x) => x.shake ** 2)) + vary(l.map((x) => x.side)) + vary(l.map((x) => x.lift))), trips: all.length / N };
  }
}
