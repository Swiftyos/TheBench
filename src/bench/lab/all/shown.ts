// What a look at the whole machine hands back: numbers laid through all of it, ready to colour, and what they say.
import type { Room, Vec } from "../../sim/engine";

/** The ways of looking that the engine works out for the whole machine at once. */
export type Lens = "stress" | "air" | "heat" | "radio";
/** One way of using it: standing still, hovering, a wind from the side. */
export type Case = { id: string; name: string; says: string };
export type Whole = {
  lens: Lens; case: string;
  /** Little cubes over the whole machine as it stands at rest, millimetres. */ room: Room;
  /** A number for every corner of them, x first, one more each way than there are cubes. NaN where there's nothing to say. */ values: Float32Array;
  /** The ends of the colours, and what they're numbers of. */ lo: number; hi: number; unit: string; name: string;
  /** True when the numbers are powers of ten: 2 stands for 100. For things that fall away fast. */ log?: true;
  /** Parts it says nothing about, by their place in the list. They're drawn grey. */ bare: number[];
  /** The most (or for air, the furthest from none) in each part it does say something about, worst first, and where. Millimetres. */ each: { item: number; v: number; at: Vec }[];
  /** Streams through the air: x, y, z in mm and speed in m/s for every point, one stream after another, and how many points each has. */ streams?: { at: Float32Array; n: number[]; step: number; lo: number; hi: number; v: number };
  /** How strongly it sends each way: metres it could be heard, or anything else that's more or less by direction. `down` steps from straight up, `round` steps from ahead towards the left. */ ball?: { at: Vec; down: number; round: number; far: Float32Array; most: number };
  /** One plain sentence with the answer in it, then what to do about it if there's anything. */ says: string; does?: string;
  how: string; sums?: [string, string][]; /** What it leaves out. */ limits: string;
};
/** A round number at or above this one, so that a scale ends on something easy to read. */
export const nice = (v: number) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((k) => k * p >= v * 0.999) ?? 10) * p; };
/** The value that this share of them are under. Sorting a sample is plenty for a scale. */
export function under(l: ArrayLike<number>, share: number, use: (v: number) => boolean = (v) => v > 0): number { const step = Math.max(1, Math.floor(l.length / 4e5)), some: number[] = []; for (let i = 0; i < l.length; i += step) if (use(l[i])) some.push(l[i]); if (!some.length) return 0; const a = Float64Array.from(some).sort(); return a[Math.min(a.length - 1, Math.floor(a.length * share))]; }
/** The number at a place in the machine, between the corners round it. NaN where there's nothing to say. */
export function valueAt(w: Pick<Whole, "room" | "values">, at: Vec): number { const { n, h, lo } = w.room, A = n[0] + 1, B = n[1] + 1, g = at.map((v, k) => (v - lo[k]) / h), i = g.map((v, k) => Math.max(0, Math.min(n[k] - 1, Math.floor(v)))); let sum = 0, all = 0; for (let c = 0; c < 8; c++) { const s = [c & 1, (c >> 1) & 1, c >> 2], v = w.values[i[0] + s[0] + A * (i[1] + s[1] + B * (i[2] + s[2]))]; if (Number.isNaN(v)) continue; const k = s.reduce((a, b, q) => a * Math.max(0.001, b ? g[q] - i[q] : 1 - g[q] + i[q]), 1); sum += v * k; all += k; } return all ? sum / all : NaN; }
/** The strongest value on each part, and where it is. It looks at every corner of a part's boxes, since one corner alone misses the faces that turn the other way. */
export function strongest(room: Whole["room"], of: ArrayLike<number>, values: Float32Array, size: (v: number) => number = (v) => v): Map<number, { v: number; at: Vec }> {
  const { n: [X, Y, Z], h, lo } = room, A = X + 1, B = Y + 1, out = new Map<number, { v: number; at: Vec }>();
  for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) { const i = of[c]; if (i < 0) continue; for (let g = 0; g < 8; g++) { const p = x + (g & 1), q = y + ((g >> 1) & 1), r = z + (g >> 2), v = values[p + A * (q + B * r)]; if (Number.isNaN(v)) continue; const had = out.get(i); if (!had || size(v) > size(had.v)) out.set(i, { v, at: [lo[0] + p * h, lo[1] + q * h, lo[2] + r * h] }); } }
  return out;
}
