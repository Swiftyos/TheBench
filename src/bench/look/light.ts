// The studio a design is photographed in: big soft lamps in a dark room, described once and used by both the live view and the photograph. Also the skies its tests happen under. z is up.
import type { Vec } from "../sim/engine";

/** A flat lamp a long way off. Half its width and height are as seen from the middle: 1 is 45 degrees. */
type Lamp = { to: Vec; wide: number; tall: number; /** Share of its size that fades out at the edge. */ soft: number; c: Vec; /** How bright, where white paper lit from everywhere is 1. */ k: number; /** Leans its long side over, in degrees. */ lean?: number };
export type Sky = { id: string; lamps: Lamp[]; /** Which lamp throws the shadows. */ key: number; /** Straight up, level, straight down. */ up: Vec; mid: Vec; down: Vec; /** Out of doors: haze a metre, the height it thins out over, and how much of the sky is cloud. */ air?: { haze: number; thins: number; cloud: number }; /** Half the width of the sun or moon as shadows see it, as a slope. The lamp itself is drawn wider, so shiny things show it. The real one is 0.0046; a little more hides the steps in the shadow. */ disc?: number; /** How brightly the sky glows round the sun, against the usual. The moon hardly does. */ glare?: number; /** How well the stars show, 0 to 1. */ stars?: number; /** How much a little lamp shows up against the rest of the light. */ shine?: number };
const unit = (v: Vec): Vec => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const WARM: Vec = [1, 0.955, 0.89], COOL: Vec = [0.86, 0.94, 1.06], DAYLIGHT: Vec = [1, 0.96, 0.9];
export const SKIES: Record<string, Sky> = {
  // Everything's usual side faces +x and is looked at from +x, -y. The big lamp is over the viewer's left shoulder, and two tall ones behind draw a bright line down each side so dark parts stand out from a dark room.
  studio: { id: "studio", key: 0, up: [0.2, 0.205, 0.215], mid: [0.1, 0.104, 0.112], down: [0.1, 0.1, 0.104], lamps: [
    { to: [-0.32, -0.62, 0.92], wide: 0.5, tall: 0.36, soft: 0.16, c: WARM, k: 15 }, { to: [0.25, 0.42, 1], wide: 0.95, tall: 0.42, soft: 0.3, c: [1, 1, 1], k: 2.3 },
    { to: [-0.98, 0.3, 0.2], wide: 0.14, tall: 0.75, soft: 0.3, c: COOL, k: 12 }, { to: [-0.12, 0.99, 0.24], wide: 0.16, tall: 0.7, soft: 0.3, c: COOL, k: 9 }, { to: [1, 0.42, 0.3], wide: 0.5, tall: 0.7, soft: 0.5, c: [1, 1, 1], k: 1.15 } ] },
  // The sun is over to the right and a little ahead, so things have a bright side and a dark one, throw a shadow you can see, and grass glows where it shines through.
  day: { id: "day", key: 0, up: [0.07, 0.205, 0.62], mid: [0.52, 0.73, 1], down: [0.13, 0.15, 0.09], air: { haze: 0.00044, thins: 900, cloud: 0.5 }, lamps: [{ to: [0.42, -0.86, 0.66], wide: 0.075, tall: 0.075, soft: 0.5, c: [1, 0.92, 0.77], k: 650 }], disc: 0.009 },
  // Rain or thick fog in the day: cloud from edge to edge, light from everywhere and hardly a shadow.
  grey: { id: "grey", key: 0, up: [0.62, 0.66, 0.72], mid: [0.5, 0.54, 0.58], down: [0.12, 0.13, 0.1], air: { haze: 0.0012, thins: 600, cloud: 0.9 }, lamps: [{ to: [0.3, -0.5, 1], wide: 0.7, tall: 0.7, soft: 0.8, c: [0.96, 0.98, 1], k: 1.6 }], glare: 0.3 },
  // Late sun through a window behind the viewer, and the glow of the room itself.
  indoors: { id: "indoors", key: 0, up: [0.4, 0.39, 0.375], mid: [0.33, 0.315, 0.295], down: [0.15, 0.125, 0.1], lamps: [{ to: [-0.42, -0.86, 0.66], wide: 0.075, tall: 0.075, soft: 0.4, c: [1, 0.9, 0.74], k: 590 }, { to: [0.7, 0.8, 0.7], wide: 0.7, tall: 0.5, soft: 0.5, c: [0.9, 0.95, 1], k: 0.7 }, { to: [-0.45, -0.5, 0.95], wide: 0.5, tall: 0.42, soft: 0.3, c: [1, 0.98, 0.95], k: 2.2 }] },
  dusk: { id: "dusk", key: 0, up: [0.07, 0.1, 0.3], mid: [0.78, 0.46, 0.34], down: [0.07, 0.065, 0.06], air: { haze: 0.0011, thins: 500, cloud: 0.55 }, lamps: [{ to: [-0.75, -0.55, 0.32], wide: 0.12, tall: 0.09, soft: 0.5, c: [1, 0.58, 0.32], k: 115 }], disc: 0.014, shine: 0.012 },
  // A clear night with a bright moon. An eye that's used to the dark sees more than this, and a camera less.
  night: { id: "night", key: 0, up: [0.0055, 0.0085, 0.021], mid: [0.017, 0.024, 0.041], down: [0.007, 0.008, 0.008], air: { haze: 0.0007, thins: 500, cloud: 0.26 }, lamps: [{ to: [-0.45, -0.72, 0.62], wide: 0.075, tall: 0.075, soft: 0.5, c: [0.74, 0.86, 1], k: 24 }], glare: 0.035, stars: 1, disc: 0.009, shine: 0.1 },
};
// The same lamps the other way round, for looking into a machine that's been opened from the front.
SKIES.opened = { ...SKIES.studio, id: "opened", lamps: SKIES.studio.lamps.map((l, i) => (i ? l : { ...l, to: [0.62, -0.6, 0.86] as Vec })) };
type Set_ = { d: Vec; x: Vec; y: Vec; l: Lamp };
const rigs = new WeakMap<Sky, Set_[]>(), rig = (s: Sky): Set_[] => { let r = rigs.get(s); if (!r) { r = s.lamps.map((l) => { const d = unit(l.to), x0 = unit(cross(Math.abs(d[2]) > 0.98 ? [0, 1, 0] : [0, 0, 1], d)), y0 = cross(d, x0), a = ((l.lean ?? 0) * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return { d, x: [0, 1, 2].map((i) => x0[i] * c + y0[i] * n) as Vec, y: [0, 1, 2].map((i) => y0[i] * c - x0[i] * n) as Vec, l }; }); rigs.set(s, r); } return r; };

/** Light arriving from one direction. `but` leaves a lamp out. */
export function arriving(s: Sky, d: Vec, but = -1): Vec {
  const h = d[2], up = Math.max(0, h), low = Math.max(0, -h), a = up ** 0.55, b = low ** 0.4, o: Vec = [0, 1, 2].map((i) => (h >= 0 ? s.mid[i] + (s.up[i] - s.mid[i]) * a : s.mid[i] + (s.down[i] - s.mid[i]) * b)) as Vec;
  rig(s).forEach(({ d: q, x, y, l }, i) => { if (i === but) return; const f = dot(d, q); if (f <= 0.05) return; const u = Math.abs(dot(d, x)) / f / l.wide, v = Math.abs(dot(d, y)) / f / l.tall; if (u > 1 || v > 1) return; const k = l.k * (1 - step(1 - l.soft, 1, u)) * (1 - step(1 - l.soft, 1, v)) * (1 - 0.28 * (u * u + v * v)); o[0] += l.c[0] * k; o[1] += l.c[1] * k; o[2] += l.c[2] * k; }); return o;
}
/** The whole surroundings unrolled into a picture, with the ground in the bottom half. Across is all the way round from the back of x; the same way 3D libraries unroll it, so it needs no turning. */
export function unrolled(s: Sky, w: number, h: number, but = -1): Float32Array {
  const o = new Float32Array(w * h * 4); for (let j = 0; j < h; j++) { const v = ((j + 0.5) / h - 0.5) * Math.PI, y = Math.sin(v), c = Math.cos(v); for (let i = 0; i < w; i++) { const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, e = arriving(s, [c * Math.cos(a), y, c * Math.sin(a)], but), k = (j * w + i) * 4; o[k] = e[0]; o[k + 1] = e[1]; o[k + 2] = e[2]; o[k + 3] = 1; } } return o;
}
/** Where each of 65,536 light rays should be sent so that bright places get more of them, and how many each place got. Rows and columns as in `unrolled`. */
export function aimed(s: Sky, w = 256, h = 128): { w: number; h: number; to: Uint32Array; share: Float32Array } {
  const k = new Float64Array(w * h); let sum = 0; for (let j = 0; j < h; j++) { const v = ((j + 0.5) / h - 0.5) * Math.PI, y = Math.sin(v), c = Math.cos(v); for (let i = 0; i < w; i++) { const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, e = arriving(s, [c * Math.cos(a), y, c * Math.sin(a)]); sum += k[j * w + i] = (0.2126 * e[0] + 0.7152 * e[1] + 0.0722 * e[2]) * c; } }
  const N = 65536, to = new Uint32Array(N), share = new Float32Array(w * h); let at = 0, run = k[0]; for (let i = 0; i < N; i++) { const want = ((i + 0.5) / N) * sum; while (run < want && at < k.length - 1) run += k[++at]; to[i] = at; share[at] += 1 / N; } return { w, h, to, share };
}
/** Soft light from all round as nine colours, for shading matt things quickly, and what the shadow-casting lamp adds by itself: which way it is, and how much falls on a card held square to it. */
export function ambient(s: Sky): { sh: number[]; key: { d: Vec; c: Vec; /** Tangent of half its width, for how soft its shadows are. */ wide: number } } {
  const w = 128, h = 64, sh = new Array<number>(27).fill(0), key: Vec = [0, 0, 0], main = rig(s)[s.key]; for (let j = 0; j < h; j++) { const v = ((j + 0.5) / h - 0.5) * Math.PI, z = Math.sin(v), c = Math.cos(v), da = ((2 * Math.PI) / w) * (Math.PI / h) * c; for (let i = 0; i < w; i++) {
    const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI, d: Vec = [c * Math.cos(a), c * Math.sin(a), z], e = arriving(s, d, s.key), all = arriving(s, d), f = Math.max(0, dot(d, main.d)), b = [0.282095, 0.488603 * d[1], 0.488603 * d[2], 0.488603 * d[0], 1.092548 * d[0] * d[1], 1.092548 * d[1] * d[2], 0.315392 * (3 * d[2] * d[2] - 1), 1.092548 * d[0] * d[2], 0.546274 * (d[0] * d[0] - d[1] * d[1])];
    for (let n = 0; n < 9; n++) for (let q = 0; q < 3; q++) sh[n * 3 + q] += e[q] * b[n] * da; for (let q = 0; q < 3; q++) key[q] += (all[q] - e[q]) * f * da; } }
  return { sh, key: { d: main.d, c: key, wide: Math.sqrt(main.l.wide * main.l.tall) } };
}
