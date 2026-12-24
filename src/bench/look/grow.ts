// Grows trees from a number, so no two are alike. A tree's crown starts as a cloud of spots where there's light. Branches grow towards the nearest ones and use them up, which is how a real tree fills its room without crossing itself (Runions, Lane and Prusinkiewicz, "Modeling Trees with a Space Colonization Algorithm", 2007). A branch is as thick as it has to be for all the twigs it feeds. Everything here is for a tree one metre tall, z up.

export type V = [number, number, number];
export type Sort = "broad" | "ash" | "tall" | "poplar" | "pine" | "thorn";
export const unit = (v: V): V => {
  const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dice = (seed: number) => {
  let s = (seed * 48271 + 11) % 2147483647 || 1;
  for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** A stretch of branch: the spots it goes through and how thick it is at each. */
export type Limb = { at: V[]; r: number[] };
/** Where a spray of leaves goes. */
export type Spray = { at: V /** The way its twig grows. */; grow: V /** The way the leaves face. */; face: V /** The way the whole bough bulges here, so it's lit as one soft mass. */; bulge: V; size: number /** 0 is deep in the shade of the rest, 1 is out in the light. */; light: number; hue: number };
export type Grown = { limbs: Limb[] /** Roots that run along the top of the ground before they go under. */; roots: Limb[] /** In no order, so any share of them is a thinner tree of the same shape. */; sprays: Spray[] };

type Shape = {
  /** Where the crown is and half its size. It stays inside the ball the simulator bumps into, or close to it. */ mid: number;
  wide: number;
  high: number;
  /** Height of the first fork. */ fork: number;
  /** Half the width of the trunk. */ trunk: number;
  /** How much branches would rather go up than out. Below nothing, twigs hang. */ up: number;
  /** Bare gaps between boughs, 0 to 1. */ gaps: number;
  /** Width of a spray, against the height of the tree. */ spray: number;
  sprays: number;
  /** More than one stem out of the ground. */ stems?: number;
  /** How far a spray droops. */ droop: number;
};
const SHAPES: Record<Exclude<Sort, "pine">, Shape> = {
  broad: { mid: 0.63, wide: 0.31, high: 0.34, fork: 0.22, trunk: 0.026, up: 0.05, gaps: 0.1, spray: 0.056, sprays: 7600, droop: 0.15 },
  ash: { mid: 0.66, wide: 0.25, high: 0.32, fork: 0.31, trunk: 0.02, up: 0.16, gaps: 0.14, spray: 0.058, sprays: 6200, droop: 0.4 },
  tall: { mid: 0.62, wide: 0.185, high: 0.37, fork: 0.24, trunk: 0.0135, up: 0.22, gaps: 0.14, spray: 0.043, sprays: 6400, droop: 0.95 },
  poplar: { mid: 0.55, wide: 0.115, high: 0.44, fork: 0.1, trunk: 0.02, up: 0.75, gaps: 0.25, spray: 0.04, sprays: 5200, droop: 0 },
  thorn: { mid: 0.52, wide: 0.5, high: 0.46, fork: 0.04, trunk: 0.022, up: 0.05, gaps: 0.3, spray: 0.1, sprays: 1500, stems: 5, droop: 0.1 },
};
/** How thick a branch is, against the ones it splits into. Leonardo's rule would be 2; real trees come out a little over. */
const SPLIT = 2.3;

/** A crown isn't one ball. It's a heap of boughs that each reached for their own patch of light, so its outline is all bumps and dents. */
function boughs(s: Shape, r: () => number) {
  const n = s.wide / s.high < 0.4 ? 13 : 16;
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.4 + r() * 0.9,
      h = ((i + 0.5) / n) * 2 - 1,
      out = Math.sqrt(1 - h * h) * (0.5 + 0.22 * r()),
      big = 0.36 + 0.2 * r();
    return { at: [Math.cos(a) * out, Math.sin(a) * out, h * (0.62 + 0.12 * r())] as V, big };
  });
}
/** Lumpy, from 0 to 1, for bare gaps. */
function lumps(r: () => number) {
  const w = Array.from({ length: 9 }, () => ({ k: [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1].map((x) => x * 19) as V, p: r() * 6.283 }));
  return (p: V) => 0.5 + (w.reduce((a, q) => a + Math.sin(p[0] * q.k[0] + p[1] * q.k[1] + p[2] * q.k[2] + q.p), 0) / w.length) * 1.5;
}

/** The wood of a leafy tree. Each knot knows the one below it. */
function wood(s: Shape, r: () => number) {
  const at: V[] = [],
    from: number[] = [],
    lean: V = [(r() - 0.5) * 0.08, (r() - 0.5) * 0.08, 0],
    step = 0.016,
    kill = 0.025,
    see = 0.16,
    lump = lumps(r),
    heap = boughs(s, r);
  const light: V[] = [];
  for (let tries = 0; light.length < 1500 && tries < 40000; tries++) {
    const p: V = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1],
      d = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]);
    // More of them near the outside, where the light is. The underside is flatter than the top.
    if (d > 1 || r() > 0.25 + 0.75 * d * d || !heap.some((b) => (p[0] - b.at[0]) ** 2 + (p[1] - b.at[1]) ** 2 + (p[2] - b.at[2]) ** 2 < b.big * b.big)) continue;
    const q: V = [lean[0] + p[0] * s.wide, lean[1] + p[1] * s.wide, s.mid + p[2] * s.high * (p[2] < 0 ? 0.82 : 1)];
    if (lump(q) < s.gaps * (0.6 + 0.5 * d)) continue;
    light.push(q);
  }
  for (let k = 0; k < (s.stems ?? 1); k++) {
    const a = k * 2.4 + r(),
      out = s.stems ? 0.05 + 0.05 * r() : 0,
      n = Math.max(2, Math.round(s.fork / step)),
      bend = r() * 6.28;
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const z = (i / n) * s.fork,
        w = Math.sin((i / n) * 3) * 0.006;
      at.push([lean[0] * (z / s.mid) + Math.cos(a) * out * (1 + z * 3) + Math.cos(bend) * w, lean[1] * (z / s.mid) + Math.sin(a) * out * (1 + z * 3) + Math.sin(bend) * w, z]);
      from.push(last);
      last = at.length - 1;
    }
  }
  const best = new Int32Array(light.length).fill(-1),
    far = new Float32Array(light.length).fill(1e9),
    alive = new Uint8Array(light.length).fill(1);
  const look = (first: number) => {
    for (let j = 0; j < light.length; j++) {
      if (!alive[j]) continue;
      const [lx, ly, lz] = light[j];
      let least = far[j] * far[j];
      for (let i = first; i < at.length; i++) {
        const p = at[i],
          x = lx - p[0],
          y = ly - p[1],
          z = lz - p[2],
          d = x * x + y * y + z * z;
        if (d < least) {
          least = d;
          best[j] = i;
        }
      }
      far[j] = Math.sqrt(least);
      if (far[j] < kill) alive[j] = 0;
    }
  };
  look(0);
  for (let round = 0; round < 90; round++) {
    const pull = new Map<number, V>();
    // To begin with everything's far off, so the trunk heads for the middle of the crown.
    for (const reach of [see, 9]) {
      for (let j = 0; j < light.length; j++) {
        if (!alive[j] || far[j] > reach) continue;
        const i = best[j],
          v = pull.get(i) ?? [0, 0, 0],
          d = far[j];
        for (let k = 0; k < 3; k++) v[k] += (light[j][k] - at[i][k]) / d;
        pull.set(i, v);
      }
      if (pull.size) break;
    }
    if (!pull.size) break;
    const first = at.length;
    for (const [i, v] of pull) {
      const n = unit(v),
        was = from[i] >= 0 ? unit([at[i][0] - at[from[i]][0], at[i][1] - at[from[i]][1], at[i][2] - at[from[i]][2]]) : ([0, 0, 1] as V);
      const g = unit([n[0] + was[0] * 0.35 + (r() - 0.5) * 0.35, n[1] + was[1] * 0.35 + (r() - 0.5) * 0.35, n[2] + was[2] * 0.35 + s.up + (r() - 0.5) * 0.25]);
      at.push([at[i][0] + g[0] * step, at[i][1] + g[1] * step, at[i][2] + g[2] * step]);
      from.push(i);
    }
    look(first);
  }
  return { at, from, lean };
}
/** How thick every stretch is: enough for all the tips beyond it. */
function thick(from: number[], trunk: number, stems: number) {
  const n = from.length,
    sum = new Float64Array(n),
    kids = new Uint16Array(n);
  for (const f of from) if (f >= 0) kids[f]++;
  for (let i = n - 1; i >= 0; i--) {
    if (!kids[i]) sum[i] = 1;
    if (from[i] >= 0) sum[from[i]] += sum[i];
  }
  const most = Math.max(...from.map((f, i) => (f < 0 ? sum[i] : 0))),
    k = trunk / Math.sqrt(stems) / most ** (1 / SPLIT);
  return { r: Array.from(sum, (x) => k * x ** (1 / SPLIT)), kids };
}

function leafyTree(sort: Exclude<Sort, "pine">, seed: number): Grown {
  const s = SHAPES[sort],
    r = dice(seed * 7 + sort.length * 31 + sort.charCodeAt(0)),
    { at, from, lean } = wood(s, r),
    { r: fat, kids } = thick(from, s.trunk, s.stems ?? 1),
    n = at.length;
  // The thickest way on from each knot carries on the same limb. The others start new ones.
  const main = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (from[i] >= 0 && (main[from[i]] < 0 || fat[i] > fat[main[from[i]]])) main[from[i]] = i;
  const limbs: Limb[] = [];
  for (let i = 0; i < n; i++) {
    if (from[i] >= 0 && main[from[i]] === i) continue;
    const l: Limb = { at: [], r: [] };
    if (from[i] >= 0) {
      l.at.push(at[from[i]]);
      l.r.push(Math.min(fat[i] * 1.25, fat[from[i]]));
    }
    for (let k = i; k >= 0; k = main[k]) {
      l.at.push(at[k]);
      l.r.push(kids[k] ? fat[k] : fat[k] * 0.5);
    }
    // The trunk spreads out where it meets the ground.
    if (from[i] < 0) {
      l.r = l.r.map((x, k) => x * (1 + 0.85 * Math.exp(-l.at[k][2] / 0.026)));
      l.at.unshift([l.at[0][0], l.at[0][1], -0.03]);
      l.r.unshift(l.r[0] * 1.2);
    }
    if (l.at.length > 1) limbs.push(l);
  }
  limbs.sort((a, b) => b.r[0] - a.r[0]);
  // Leaves grow on the thinnest wood.
  const twig = [...fat].sort((a, b) => a - b)[Math.floor(n * 0.74)];
  const thin = fat.map((_, i) => i).filter((i) => fat[i] <= twig && from[i] >= 0 && at[i][2] > s.fork * 1.1),
    sprays: Spray[] = [],
    mid: V = [lean[0], lean[1], s.mid - s.high * 0.25];
  const back = (i: number, k: number) => {
    while (k-- && from[i] >= 0) i = from[i];
    return i;
  };
  if (thin.length)
    for (let i = 0; i < s.sprays; i++) {
      const k = thin[Math.floor(r() * thin.length)],
        a = at[k],
        b = at[from[k]],
        bough = at[back(k, 7)],
        w = s.spray * 0.55,
        p: V = [a[0] + (r() - 0.5) * w, a[1] + (r() - 0.5) * w, a[2] + (r() - 0.5) * w];
      const way = unit([a[0] - b[0], a[1] - b[1], a[2] - b[2]]),
        out: V = [(p[0] - mid[0]) / s.wide, (p[1] - mid[1]) / s.wide, (p[2] - mid[2]) / s.high],
        far = Math.hypot(...out),
        o = unit(out),
        tip = unit([p[0] - bough[0], p[1] - bough[1], p[2] - bough[2] + 0.01]);
      const grow = unit([way[0] * 0.7 + o[0] * 0.5 + (r() - 0.5) * 1.1, way[1] * 0.7 + o[1] * 0.5 + (r() - 0.5) * 1.1, way[2] * 0.7 + o[2] * 0.3 + (r() - 0.5) * 0.8 - s.droop]);
      const face = unit([o[0] * 0.5 + (r() - 0.5) * 1.2, o[1] * 0.5 + (r() - 0.5) * 1.2, 0.75 + (r() - 0.5) * 0.9]);
      const bulge = unit([o[0] * 0.55 + tip[0] * 0.7, o[1] * 0.55 + tip[1] * 0.7, o[2] * 0.55 + tip[2] * 0.7 + 0.18]);
      const deep = Math.min(1, Math.max(0, (far - 0.35) / 0.6)),
        high = Math.min(1, Math.max(0, (p[2] - s.mid + s.high) / (2 * s.high))),
        under = Math.min(1, Math.max(0, (tip[2] + 0.9) / 1.5));
      sprays.push({ at: p, grow, face, bulge, size: s.spray * (0.75 + 0.5 * r()), light: (0.3 + 0.7 * deep) * (0.6 + 0.4 * high) * (0.55 + 0.45 * under), hue: r() });
    }
  return { limbs, sprays, roots: s.stems ? [] : roots(s.trunk, r) };
}
/** Five to eight of them, each wandering off a different way and sinking as it goes. */
function roots(trunk: number, r: () => number): Limb[] {
  const n = 5 + Math.floor(r() * 4),
    first = r() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    let a = first + ((i + (r() - 0.5) * 0.6) / n) * 6.283;
    const long = trunk * (3.4 + 3.2 * r()),
      big = trunk * (0.42 + 0.2 * r()),
      l: Limb = { at: [], r: [] };
    let x = Math.cos(a) * trunk * 0.7,
      y = Math.sin(a) * trunk * 0.7;
    for (let k = 0; k <= 7; k++) {
      const t = k / 7,
        fat = big * (1 - t) ** 0.8 + trunk * 0.05;
      // Its back stays a little above the ground, dips under now and then, and goes under for good at the end.
      l.at.push([x, y, trunk * 1.5 * (1 - t) ** 5 + fat * (0.35 - 1.7 * t * t) + (k ? (r() - 0.5) * fat * 0.5 : 0)]);
      l.r.push(fat);
      a += (r() - 0.5) * 0.7;
      x += (Math.cos(a) * long) / 7;
      y += (Math.sin(a) * long) / 7;
    }
    return l;
  });
}
/** A spruce: one straight stem, with rings of branches that dip and then lift at the tips. */
function spruce(seed: number): Grown {
  const r = dice(seed * 5 + 90),
    lean: V = [(r() - 0.5) * 0.03, (r() - 0.5) * 0.03, 0],
    limbs: Limb[] = [
      {
        at: [
          [0, 0, -0.03],
          [0, 0, 0.02],
          [lean[0] * 0.4, lean[1] * 0.4, 0.4],
          [lean[0], lean[1], 0.985],
        ],
        r: [0.026, 0.0185, 0.0115, 0.0012],
      },
    ],
    sprays: Spray[] = [],
    rings = 25;
  for (let i = 0; i < rings; i++) {
    const h = i / (rings - 1),
      z = 0.085 + 0.885 * h ** 0.9,
      long = 0.205 * (1 - h) ** 0.82 * (0.85 + 0.3 * r()) + 0.012,
      many = Math.round(8 - 3 * h),
      first = r() * 6.28;
    for (let j = 0; j < many; j++) {
      const a = first + ((j + (r() - 0.5) * 0.5) / many) * 6.283,
        L = long * (0.78 + 0.34 * r()),
        c = Math.cos(a),
        s = Math.sin(a),
        dip = 0.42 * (1 - h) ** 1.4 - 0.28 * h,
        zz = z + (r() - 0.5) * 0.018;
      const spot = (t: number): V => [lean[0] * zz + c * L * t, lean[1] * zz + s * L * t, zz - L * (dip * t - 0.3 * t * t)];
      limbs.push({ at: [spot(0), spot(0.35), spot(0.7), spot(1)], r: [0.0036, 0.0027, 0.0016, 0.0006].map((x) => x * (0.4 + (0.6 * L) / 0.2)) });
      const n = Math.max(3, Math.round(L * 84));
      for (let k = 0; k < n; k++) {
        const t = 0.16 + 0.84 * ((k + r()) / n),
          p = spot(t),
          side = k % 2 ? 1 : -1,
          turn = side * (t > 0.93 ? 0.1 : 0.85 - 0.3 * t),
          ga = a + turn,
          size = (0.034 + 0.03 * (1 - h)) * (1.2 - 0.5 * t) * (0.85 + 0.3 * r());
        sprays.push({
          at: [p[0] + Math.cos(ga) * size * 0.42, p[1] + Math.sin(ga) * size * 0.42, p[2] - 0.003 - size * 0.1],
          grow: unit([Math.cos(ga), Math.sin(ga), -0.32 + 0.3 * t]),
          face: unit([c * 0.25 + (r() - 0.5) * 0.35, s * 0.25 + (r() - 0.5) * 0.35, 1]),
          bulge: unit([c * 0.8, s * 0.8, 0.62]),
          size,
          light: (0.3 + 0.7 * t ** 1.5) * (0.72 + 0.28 * h),
          hue: r(),
        });
      }
    }
  }
  for (let i = sprays.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [sprays[i], sprays[j]] = [sprays[j], sprays[i]];
  }
  return { limbs, sprays, roots: roots(0.0185, r) };
}
const kept = new Map<string, Grown>();
export function grow(sort: Sort, seed: number): Grown {
  const id = `${sort} ${seed}`;
  let g = kept.get(id);
  if (!g) kept.set(id, (g = sort === "pine" ? spruce(seed) : leafyTree(sort, seed)));
  return g;
}
