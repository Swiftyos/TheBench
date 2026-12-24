// When is a wind tunnel done? A blunt shape sheds one swirl after another, so the push on it never holds still. What has to settle is its average.

/** One go of the tunnel: averages over that many steps, as force numbers, and how far the sideways and upward push strayed from their own averages. */
export type Go = (steps: number) => { drag: number; side: number; lift: number; shake: number };
export type Blown = {
  /** Averages over the last half trip of the wind through the tunnel. */ drag: number; lift: number;
  /** The lowest and highest the drag stood at in that time, a tenth of a trip at a time. */ low: number; high: number;
  /** How far the average still moved from the half trip before, as a share of it. */ drift: number; settled: boolean;
  /** How hard it's pushed about sideways and up, as a force number: it stays within this about two thirds of the time. */ shake: number;
  /** Trips it took in all. */ trips: number };
/** Blows until the average over half a trip is within `near` of the half trip before, or `most` trips are up. A trip is the steps the wind takes to go through the tunnel once, and the first one only fills it. */
export function blow(go: Go, trip: number, { near = 0.02, most = 4, tell = () => {} }: { near?: number; most?: number; tell?: (share: number) => void } = {}): Blown {
  const N = 10, H = N / 2, d: number[] = [], y: number[] = [], z: number[] = [], s: number[] = [], mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
  for (;;) {
    // Most shapes are done after two trips, so the bar fills over those and creeps after that.
    tell(d.length < N * 2 ? (d.length / N / 2) * 0.8 : 0.8 + (0.19 * (d.length - N * 2)) / Math.max(1, N * (most - 2))); const r = go(Math.ceil(trip / N)); if (!Number.isFinite(r.drag)) throw new Error("The air in the tunnel broke up, so there's no answer for this shape."); d.push(r.drag); y.push(r.side); z.push(r.lift); s.push(r.shake); if (d.length < N * 2) continue;
    const now = mean(d.slice(-H)), was = mean(d.slice(-2 * H, -H)), drift = Math.abs(now / was - 1), settled = drift <= near; if (!settled && d.length < N * most) continue;
    // Its own wobble inside each tenth, and how far the tenths stray from each other, come to one spread. That's looked at over a whole trip.
    const spread = (a: number[]) => { const l = a.slice(-N), m = mean(l); return mean(l.map((x) => (x - m) ** 2)); }, last = d.slice(-H); return { drag: now, lift: mean(z.slice(-H)), low: Math.min(...last), high: Math.max(...last), drift, settled, shake: Math.sqrt(mean(s.slice(-N).map((x) => x * x)) + spread(y) + spread(z)), trips: d.length / N };
  }
}
