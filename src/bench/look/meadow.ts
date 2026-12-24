// Everything that grows on the ground besides grass: daisies, clover, poppies, ferns, tussocks, reeds, fallen leaves. Where each one stands comes from its spot on the ground alone, so nothing has to be stored: the ones near the view are planted as it moves, and they're always the same ones. You'd go straight through any of them. Metres, z up.
import * as THREE from "three";
import { cross, dice, unit, type V } from "./grow";
import { madeOf, type Shared } from "./skin";

/** One plant, drawn from little flat pieces with a colour of their own. */
class Plant {
  pos: number[] = [];
  nor: number[] = [];
  hue: number[] = [];
  /** How much each spot gives in the wind, and how much sun gets through it. */ give: number[] = [];
  ix: number[] = [];
  private c = new THREE.Color();
  /** A strip that bends over: from `at`, out along `way` as it climbs. `wide` is given at even steps up it. */
  blade(at: V, way: number, long: number, bend: number, wide: number[], color: string, o: { rise?: number; tip?: string; thin?: number; fold?: number } = {}) {
    const n = wide.length - 1,
      c = Math.cos(way),
      s = Math.sin(way),
      base = this.pos.length / 3,
      side: V = [-s, c, 0];
    let p: V = [...at],
      a = o.rise ?? 1.35;
    for (let i = 0; i <= n; i++) {
      const w = wide[i] / 2,
        nn = unit(cross(side, [c * Math.cos(a), s * Math.cos(a), Math.sin(a)])),
        up = nn[2] < 0 ? -1 : 1;
      this.c.set(color);
      if (o.tip) this.c.lerp(new THREE.Color(o.tip), i / n);
      for (const q of [-1, 1]) {
        this.pos.push(p[0] + side[0] * w * q, p[1] + side[1] * w * q, p[2] + side[2] * w * q + (o.fold ?? 0) * w);
        this.nor.push(...unit([nn[0] * up * 0.6 + side[0] * q * 0.3, nn[1] * up * 0.6 + side[1] * q * 0.3, nn[2] * up * 0.6 + 0.55]));
        const k = 0.62 + 0.38 * Math.min(1, i / Math.max(1, n * 0.6));
        this.hue.push(this.c.r * k, this.c.g * k, this.c.b * k);
        this.give.push(p[2], o.thin ?? 0.8);
      }
      if (i < n) this.ix.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3);
      const l = long / n;
      p = [p[0] + c * Math.cos(a) * l, p[1] + s * Math.cos(a) * l, p[2] + Math.sin(a) * l];
      a -= bend / n;
    }
    return p;
  }
  stem(at: V, way: number, long: number, bend: number, wide: number, color: string) {
    this.blade(at, way + 1.57, 0, 0, [0, 0], color);
    return this.blade(at, way, long, bend, [wide, wide * 0.9, wide * 0.75, wide * 0.6], color, { thin: 0.2 });
  }
  /** Petals round a middle. `cup` is how far they stand up. */
  flower(at: V, r: number, petals: number, color: string, middle: string, cup = 0.25, wide = 1, tip?: string) {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * 6.283,
        w = ((6.283 * r) / petals) * wide;
      this.blade([at[0], at[1], at[2]], a, r, 0.25, [w * 0.25, w * 0.9, w * 0.55], color, { rise: cup, tip, thin: 0.9 });
    }
    this.knob([at[0], at[1], at[2] + r * 0.06], r * 0.3, middle);
  }
  /** A small round thing: a bud, or the middle of a flower. */
  knob(at: V, r: number, color: string, tall = 0.7) {
    const base = this.pos.length / 3,
      n = 6;
    this.c.set(color);
    for (const [q, z] of [
      [0, tall],
      [0.85, tall * 0.35],
      [0.7, -tall * 0.5],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283,
          x = Math.cos(a) * q,
          y = Math.sin(a) * q;
        this.pos.push(at[0] + x * r, at[1] + y * r, at[2] + z * r);
        this.nor.push(...unit([x, y, z + 0.25]));
        const k = 0.75 + 0.25 * (z > 0 ? 1 : 0);
        this.hue.push(this.c.r * k, this.c.g * k, this.c.b * k);
        this.give.push(at[2], 0.3);
      }
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n; i++) {
        const a = base + j * n + i,
          b = base + j * n + ((i + 1) % n);
        this.ix.push(a, a + n, b, b, a + n, b + n);
      }
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.hue, 3));
    g.setAttribute("give", new THREE.Float32BufferAttribute(this.give, 2));
    g.setIndex(this.ix);
    return g;
  }
}
type Kind = {
  id: string;
  /** Most there can be in a square metre, where it likes it best. */ thick: number;
  /** How far off it's still drawn, m. */ far: number;
  /** Grows in patches about this wide, m, and over what share of the ground. */ patch: number;
  share: number;
  /** In a kept lawn, in rough grass, under trees, at the edge of water, or round the foot of anything that stands in the grass, where no mower gets to. */ likes: ("lawn" | "rough" | "shade" | "shore" | "foot")[];
  /** How much one may be bigger or smaller than another. */ vary: number;
  make(p: Plant, r: () => number): void;
};
const G = ["#4f7f2c", "#5c8a35", "#3f6f2a"];
/** A clover leaf: three round ones on a stalk. */
const clover = (p: Plant, at: V, way: number, long: number) => {
  const t = p.stem(at, way, long, 0.5, 0.0018, "#6b9440");
  for (let i = 0; i < 3; i++) p.blade(t, way + i * 2.094, 0.013, 0.3, [0.003, 0.013, 0.014, 0.006], "#3f7a30", { rise: 0.25, tip: "#5d9544" });
};
export const KINDS: Kind[] = [
  {
    id: "daisy",
    thick: 9,
    far: 15,
    patch: 3.5,
    share: 0.34,
    likes: ["lawn", "rough"],
    vary: 0.4,
    make(p, r) {
      for (let i = 0; i < 6; i++) p.blade([0, 0, 0.004], i * 1.05 + r(), 0.034, 0.5, [0.004, 0.011, 0.013, 0.006], G[0], { rise: 0.45 });
      const t = p.stem([0, 0, 0], r() * 6, 0.075, 0.3, 0.0022, "#6d8f45");
      p.flower(t, 0.0125, 13, "#f6f4ee", "#eebd1f", 0.22, 0.95);
    },
  },
  {
    id: "dandelion",
    thick: 3,
    far: 18,
    patch: 6,
    share: 0.4,
    likes: ["lawn", "rough"],
    vary: 0.4,
    make(p, r) {
      for (let i = 0; i < 8; i++) p.blade([0, 0, 0.004], i * 0.79 + r() * 0.5, 0.1, 0.9, [0.008, 0.017, 0.02, 0.027, 0.02, 0.004], G[i % 3], { rise: 0.7 });
      const t = p.stem([0, 0, 0], r() * 6, 0.13, 0.25, 0.004, "#8a9a5a");
      p.flower(t, 0.02, 14, "#f2c21a", "#e0a80c", 0.35, 1.2);
      p.flower([t[0], t[1], t[2] + 0.003], 0.0125, 11, "#f7cf2c", "#e8b414", 0.7, 1.2);
    },
  },
  {
    id: "clover",
    thick: 8,
    far: 11,
    patch: 2.6,
    share: 0.3,
    likes: ["lawn", "rough"],
    vary: 0.35,
    make(p, r) {
      for (let i = 0; i < 6; i++) clover(p, [(r() - 0.5) * 0.07, (r() - 0.5) * 0.07, 0], r() * 6.28, 0.045 + r() * 0.03);
      const t = p.stem([0, 0, 0], r() * 6, 0.085, 0.3, 0.0022, "#6d8f45");
      p.knob(t, 0.0095, "#eedfe2", 0.95);
    },
  },
  {
    id: "buttercup",
    thick: 4,
    far: 26,
    patch: 9,
    share: 0.36,
    likes: ["rough"],
    vary: 0.4,
    make(p, r) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + r(),
          t = p.stem([0, 0, 0], a, 0.26 + r() * 0.12, 0.5, 0.0028, "#6b8f3e");
        p.flower(t, 0.0135, 5, "#f6cd1c", "#d9b416", 0.55, 1.15);
        p.blade([0, 0, 0.02], a + 1, 0.12, 0.8, [0.004, 0.03, 0.016, 0.003], G[1], { rise: 0.9 });
      }
    },
  },
  {
    id: "poppy",
    thick: 0.8,
    far: 40,
    patch: 13,
    share: 0.2,
    likes: ["rough"],
    vary: 0.35,
    make(p, r) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2.2 + r(),
          t = p.stem([0, 0, 0], a, 0.34 + r() * 0.16, 0.45, 0.003, "#7c9150");
        if (i < 2) p.flower(t, 0.036, 5, "#d32618", "#201a18", 0.95, 1.5, "#e8432a");
        else p.knob(t, 0.009, "#7f9a58", 1.3);
        p.blade([0, 0, 0.02], a + 1.2, 0.17, 0.8, [0.006, 0.017, 0.02, 0.013, 0.002], "#5f8542", { rise: 1.1 });
      }
    },
  },
  {
    id: "cornflower",
    thick: 1.8,
    far: 32,
    patch: 11,
    share: 0.16,
    likes: ["rough"],
    vary: 0.3,
    make(p, r) {
      for (let i = 0; i < 3; i++) {
        const t = p.stem([0, 0, 0], i * 2.1 + r(), 0.32 + r() * 0.16, 0.4, 0.0028, "#7f9a72");
        p.flower(t, 0.021, 9, "#3f62d8", "#3a2a72", 0.5, 1.05, "#6d8cf0");
      }
      for (let i = 0; i < 4; i++) p.blade([0, 0, 0.01], i * 1.7 + r(), 0.2, 0.7, [0.004, 0.008, 0.002], "#7f9a72", { rise: 1.2 });
    },
  },
  {
    id: "parsley",
    thick: 1.1,
    far: 55,
    patch: 16,
    share: 0.26,
    likes: ["rough", "shade"],
    vary: 0.3,
    make(p, r) {
      const t = p.stem([0, 0, 0], r() * 6, 0.62, 0.2, 0.007, "#73944a");
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          q = 0.022 * Math.sqrt(i),
          e: V = [t[0] + Math.cos(a) * q * 2.2, t[1] + Math.sin(a) * q * 2.2, t[2] + 0.055 - q * 0.35];
        p.blade(t, a, Math.hypot(q * 2.2, 0.055), 0.1, [0.002, 0.0015], "#86a45c", { rise: Math.atan2(0.055 - q * 0.35, q * 2.2 + 1e-4) });
        p.flower(e, 0.019, 7, "#f2f1e6", "#dfe3c4", 0.12, 1.1);
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1 + r(),
          at: V = [0, 0, 0.03 + i * 0.05];
        for (let j = -2; j <= 2; j++) p.blade(at, a + j * 0.32, 0.2 - Math.abs(j) * 0.04, 1, [0.004, 0.009, 0.011, 0.008, 0.002], G[i % 3], { rise: 0.9 });
      }
    },
  },
  {
    id: "tussock",
    thick: 1.5,
    far: 60,
    patch: 7,
    share: 0.42,
    likes: ["rough", "shade"],
    vary: 0.55,
    make(p, r) {
      for (let i = 0; i < 46; i++) {
        const a = r() * 6.28,
          q = r() * 0.06;
        p.blade([Math.cos(a) * q, Math.sin(a) * q, 0], a + (r() - 0.5), 0.24 + r() * 0.24, 1.1 + r() * 0.9, [0.0045, 0.0055, 0.004, 0.001], r() < 0.25 ? "#a89a58" : G[i % 3], { rise: 1.45, tip: r() < 0.5 ? "#b3a868" : "#7d9a48" });
      }
      for (let i = 0; i < 5; i++) {
        const t = p.stem([0, 0, 0], r() * 6.28, 0.5 + r() * 0.14, 0.5, 0.002, "#a99c60");
        for (let j = 0; j < 5; j++) p.blade([t[0], t[1], t[2] - 0.04 + j * 0.016], j * 2.4, 0.035, 0.5, [0.003, 0.006, 0.001], "#b7a56a", { rise: 0.9 });
      }
    },
  },
  {
    id: "dock",
    thick: 0.2,
    far: 34,
    patch: 6,
    share: 0.3,
    likes: ["rough"],
    vary: 0.4,
    make(p, r) {
      for (let i = 0; i < 9; i++) p.blade([0, 0, 0.01], i * 0.7 + r() * 0.4, 0.2 + r() * 0.1, 1.2, [0.012, 0.038, 0.05, 0.04, 0.006], G[i % 3], { rise: 1.1, tip: i % 4 ? undefined : "#8a5a34" });
    },
  },
  {
    id: "fern",
    thick: 1.6,
    far: 48,
    patch: 5,
    share: 0.6,
    likes: ["shade"],
    vary: 0.4,
    make(p, r) {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698 + r() * 0.3,
          long = 0.42 + r() * 0.14,
          c = Math.cos(a),
          s = Math.sin(a);
        let at: V = [c * 0.015, s * 0.015, 0.01],
          up = 1.25;
        for (let j = 0; j < 11; j++) {
          const l = long / 11,
            k = j / 10,
            wide = 0.12 * Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.12));
          for (const q of [-1, 1]) p.blade(at, a + q * 1.25, wide, 0.55, [0.022, 0.024, 0.003], j % 2 ? "#4d8433" : "#5c933c", { rise: 0.12, tip: "#79aa4c" });
          at = [at[0] + c * Math.cos(up) * l, at[1] + s * Math.cos(up) * l, at[2] + Math.sin(up) * l];
          up -= 0.155;
        }
      }
    },
  },
  {
    id: "bluebell",
    thick: 6,
    far: 26,
    patch: 5,
    share: 0.42,
    likes: ["shade"],
    vary: 0.3,
    make(p, r) {
      for (let i = 0; i < 5; i++) p.blade([0, 0, 0], i * 1.26 + r(), 0.19, 1.2, [0.007, 0.01, 0.007, 0.001], "#3f7434", { rise: 1.35 });
      const w = r() * 6,
        t = p.stem([0, 0, 0], w, 0.24, 1.1, 0.003, "#5f7f50");
      for (let i = 0; i < 6; i++) p.knob([t[0] - Math.cos(w) * i * 0.012, t[1] - Math.sin(w) * i * 0.012, t[2] - 0.012 + i * -0.004 + (i % 2) * 0.006], 0.0075, i % 2 ? "#5d62c8" : "#7074d8", 1.3);
    },
  },
  {
    id: "litter",
    thick: 20,
    far: 16,
    patch: 2,
    share: 0.8,
    likes: ["shade"],
    vary: 0.4,
    make(p, r) {
      const hues = ["#8a6234", "#a5793a", "#6f4c2a", "#b08f45"];
      for (let i = 0; i < 4; i++) p.blade([(r() - 0.5) * 0.22, (r() - 0.5) * 0.22, 0.012 + r() * 0.03], r() * 6.28, 0.07, 0.5 - r(), [0.006, 0.036, 0.03, 0.004], hues[Math.floor(r() * 4)], { rise: (r() - 0.5) * 0.7, thin: 0.3 });
    },
  },
  {
    id: "tuft",
    thick: 1,
    far: 46,
    patch: 1,
    share: 1,
    likes: ["foot"],
    vary: 0.45,
    make(p, r) {
      for (let i = 0; i < 24; i++) {
        const a = r() * 6.28,
          q = r() * 0.05;
        p.blade([Math.cos(a) * q, Math.sin(a) * q, -0.01], a + (r() - 0.5), 0.09 + r() * 0.13, 0.7 + r() * 0.9, [0.005, 0.006, 0.0045, 0.001], r() < 0.12 ? "#a89a58" : G[i % 3], { rise: 1.45, tip: "#86a449" });
      }
    },
  },
  {
    id: "moss",
    thick: 1,
    far: 26,
    patch: 1,
    share: 1,
    likes: ["foot"],
    vary: 0.5,
    make(p, r) {
      for (let i = 0; i < 9; i++) clover(p, [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0], r() * 6.28, 0.025 + r() * 0.03);
    },
  },
  {
    id: "reed",
    thick: 14,
    far: 90,
    patch: 14,
    share: 0.5,
    likes: ["shore"],
    vary: 0.3,
    make(p, r) {
      for (let i = 0; i < 4; i++) {
        const a = r() * 6.28,
          x = (r() - 0.5) * 0.16,
          y = (r() - 0.5) * 0.16,
          t = p.stem([x, y, -0.3], a, 1.55 + r() * 0.4, 0.16, 0.009, "#8c9a56");
        for (let j = 0; j < 4; j++) p.blade([x + (t[0] - x) * (0.25 + j * 0.17), y + (t[1] - y) * (0.25 + j * 0.17), -0.3 + (t[2] + 0.3) * (0.25 + j * 0.17)], a + j * 2.6, 0.42, 1.3, [0.016, 0.019, 0.012, 0.002], "#74904a", { rise: 1.25, tip: "#a5a562" });
        if (i % 2) for (let j = 0; j < 9; j++) p.blade([t[0], t[1], t[2] - 0.12 + j * 0.02], j * 2.4, 0.09, 0.9, [0.003, 0.01, 0.002], "#8d7355", { rise: 1.15 });
        else p.knob([t[0], t[1], t[2] - 0.08], 0.013, "#5b3c22", 6);
      }
    },
  },
];

/** A number from 0 to 1 that always comes out the same for the same square. */
const spin = (x: number, y: number, k: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** The same, but changing smoothly from place to place. Its middle half is about even, so a share of it is a share of the ground. */
export const patchy = (x: number, y: number, k: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    s = (t: number) => t * t * (3 - 2 * t),
    u = s(x - i),
    v = s(y - j);
  return (spin(i, j, k) * (1 - u) + spin(i + 1, j, k) * u) * (1 - v) + (spin(i, j + 1, k) * (1 - u) + spin(i + 1, j + 1, k) * u) * v;
};

export type Ground = {
  much: number;
  /** A kept lawn: nothing tall. */ tidy: boolean;
  /** Trees: where each stands and how tall it is. */ stems: [number, number, number][];
  /** Spots round the bottom of trees, posts, walls and sheds. */ feet?: [number, number][];
  high(x: number, y: number): number;
  /** 0 where nothing grows, 1 where grass does. */ grows(x: number, y: number): number;
  /** 1 in the middle of what's kept short, down to 0 outside it. */ clear(x: number, y: number): number;
  /** Height above the water, where there is any. */ wet?(x: number, y: number): number;
};
export type Planted = { x: number; y: number; z: number; turn: number; size: number };
/** Puts them in no order, but always the same one. */
const mixed = (l: Planted[], most: number) => l.sort((a, b) => ((a.turn * 977) % 1) - ((b.turn * 977) % 1)).slice(0, most);
/** Every plant of one kind within `far` of a spot. */
export function planted(kind: Kind, k: number, g: Ground, cx: number, cy: number, most: number): Planted[] {
  const out: Planted[] = [],
    cell = 1 / Math.sqrt(kind.thick * Math.min(1.4, 0.3 + 0.7 * g.much)),
    n = Math.ceil(kind.far / cell),
    ci = Math.round(cx / cell),
    cj = Math.round(cy / cell),
    lawn = kind.likes.includes("lawn"),
    rough = kind.likes.includes("rough"),
    shade = kind.likes.includes("shade");
  if (kind.likes[0] === "foot") {
    (g.feet ?? []).forEach(([x, y], i) => {
      const luck = spin(i, k, 1);
      if (out.length < most && luck < 0.45 + 0.4 * g.much && (x - cx) ** 2 + (y - cy) ** 2 < kind.far ** 2 && g.grows(x + (spin(i, k, 6) - 0.5) * 0.5, y + (spin(i, k, 7) - 0.5) * 0.5) > 0.12)
        out.push({ x: x + (spin(i, k, 2) - 0.5) * 0.12, y: y + (spin(i, k, 3) - 0.5) * 0.12, z: g.high(x, y), turn: spin(i, k, 4) * 6.283, size: 1 + (spin(i, k, 5) - 0.5) * 2 * kind.vary });
    });
    return out;
  }
  for (let j = cj - n; j <= cj + n; j++)
    for (let i = ci - n; i <= ci + n; i++) {
      const x = (i + spin(i, j, k * 5 + 1) - 0.5) * cell,
        y = (j + spin(i, j, k * 5 + 2) - 0.5) * cell;
      if ((x - cx) ** 2 + (y - cy) ** 2 > kind.far ** 2) continue;
      const luck = spin(i, j, k * 5 + 3),
        here = (patchy(x / kind.patch + k * 13.7, y / kind.patch, k) - 0.5) * 1.5 + 0.5;
      if (here > kind.share + 0.2) continue;
      if (kind.likes[0] === "shore") {
        const up = g.wet?.(x, y);
        if (up === undefined || up < -0.45 || up > 0.12 || luck > (kind.share + 0.2 - here) * 5) continue;
      } else {
        if (g.grows(x, y) < 0.6) continue;
        const up = g.wet?.(x, y);
        if (up !== undefined && up < 0.25) continue;
        let under = 0;
        for (const [sx, sy, tall] of g.stems) {
          const d = Math.hypot(x - sx, y - sy);
          if (d < tall * 0.42 && d > tall * 0.035 + 0.12) under = Math.max(under, 1 - d / (tall * 0.42));
          else if (d <= tall * 0.035 + 0.12) under = -9;
        }
        if (under < 0) continue;
        const wild = g.tidy ? 0 : Math.min(1, Math.max(0, 1 - g.clear(x, y) * 1.6)),
          want = Math.max(lawn ? 0.8 : 0, rough ? wild : 0, shade && !(g.tidy && kind.id !== "litter") ? Math.min(1, under * 2.6) : 0);
        if (luck > want * Math.min(1, (kind.share + 0.2 - here) * 5)) continue;
      }
      out.push({ x, y, z: g.high(x, y), turn: spin(i, j, k * 5 + 4) * 6.283, size: 1 + (spin(i, j, k * 5 + 5) - 0.5) * 2 * kind.vary });
      if (out.length >= most * 3) return mixed(out, most);
    }
  return mixed(out, most);
}

export class Meadow {
  readonly group = new THREE.Group();
  private beds: { kind: Kind; k: number; mesh: THREE.InstancedMesh /** How many stand near the view. */; many: number; at?: [number, number] }[] = [];
  private paint: THREE.MeshStandardMaterial;
  constructor(
    all: Shared,
    private g: Ground,
  ) {
    this.paint = madeOf(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), all, {
      key: "meadow",
      own: { uKey: all.uKey },
      vars: "varying float vThin; varying vec3 vUp_;",
      vertexVars: "attribute vec2 give; attribute float far;",
      // They come up out of the ground at the edge of what's drawn, so none of them pop into sight.
      vertex:
        "{ vec3 root = whole[3].xyz; float d = distance(root, cameraPosition), grown_ = 1. - smoothstep(far * .72, far * .97, d); transformed *= grown_; vec2 to = root.xy; float t = uTime * 1.6 + dot(to, vec2(.9, .7)), puff_ = .5 + .5 * sin(uTime * .8 - dot(to, uWind) * .12), h = give.x * grown_; vec3 blow = vec3(uWind * (.03 + .07 * puff_) + vec2(sin(t * 2.3), cos(t * 1.9)) * .035 * (.4 + length(uWind)), 0.) * h * min(1., h * 3.); transformed += (transpose(mat3(whole)) * blow) / dot(whole[0].xyz, whole[0].xyz); vThin = give.y; vUp_ = normalize(mat3(whole) * normal); }",
      vars2: "uniform vec3 uKey;",
      color: "if (!gl_FrontFacing) diffuseColor.rgb *= .92;",
      normal: "normal = normalize((viewMatrix * vec4(normalize(vUp_ + vec3(0., 0., .35)), 0.)).xyz);",
      after: "{ vec3 dir = normalize(vWorld - cameraPosition); float t = pow(max(dot(dir, uSunTo), 0.), 3.) * .8 + .16; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.08, .7) * uKey * t * lit * .3183 * vThin; reflectedLight.indirectSpecular *= .4; }",
    });
    KINDS.forEach((kind, k) => {
      if ((kind.likes[0] === "shore") !== !!g.wet && kind.likes[0] === "shore") return;
      if (g.tidy && !["lawn", "foot"].some((x) => kind.likes.includes(x as "lawn")) && kind.id !== "litter") return;
      const p = new Plant();
      kind.make(p, dice(k * 17 + 5));
      const geo = p.done(),
        most = Math.min(4200, Math.ceil(Math.PI * kind.far ** 2 * kind.thick * 0.6)),
        mesh = new THREE.InstancedMesh(geo, this.paint, most);
      geo.setAttribute("far", new THREE.InstancedBufferAttribute(new Float32Array(most).fill(kind.far), 1));
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.receiveShadow = true;
      // Too thin to throw a shade that would show.
      mesh.userData.unseen = true;
      this.beds.push({ kind, k, mesh, many: 0 });
      this.group.add(mesh);
    });
  }
  /** Plants what's near the view. One kind at a time, so no single picture has to wait for all of them. */
  update(eye: THREE.Vector3, share: number) {
    let done = 0;
    for (const b of this.beds) {
      b.mesh.visible = eye.z - this.g.high(eye.x, eye.y) < b.kind.far * 0.9;
      // The list is in no order, so the first part of it is a thinner patch of the same plants.
      b.mesh.count = Math.round(b.many * Math.min(1, share * 1.15));
      if (!b.mesh.visible || (b.at && Math.hypot(eye.x - b.at[0], eye.y - b.at[1]) < b.kind.far * 0.09) || (b.at && done >= 2)) continue;
      done++;
      b.at = [eye.x, eye.y];
      const list = planted(b.kind, b.k, this.g, eye.x, eye.y, b.mesh.instanceMatrix.count),
        m = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        at = new THREE.Vector3(),
        size = new THREE.Vector3(),
        up = new THREE.Vector3(0, 0, 1);
      list.forEach((p, i) => b.mesh.setMatrixAt(i, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.turn), size.setScalar(p.size))));
      b.many = list.length;
      b.mesh.count = Math.round(b.many * Math.min(1, share * 1.15));
      b.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    for (const b of this.beds) {
      b.mesh.geometry.dispose();
      b.mesh.dispose();
    }
    this.paint.dispose();
    this.group.removeFromParent();
  }
}
