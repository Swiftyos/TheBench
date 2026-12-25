// Runs the wind tunnel on the graphics chip and holds it to what it should say. check.mjs builds this and opens it in a hidden browser.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { loadKernel } from "../../src/bench/geometry";
import { FAMILIES } from "../../src/bench/machine";
import { settle } from "../../src/bench/machine/family";
import { assemble, type Built } from "../../src/bench/machine/model";
import { ChipTunnel, lately } from "../../src/bench/sim/chip";
import { Engine, Tunnel, type Cubes } from "../../src/bench/sim/engine";
import { study, studySoon } from "../../src/bench/studio/study";
type Three = [number, number, number];
type Edge = "open" | "wrap" | "road";
type Inside = (x: number, y: number, z: number) => boolean;
const say = (m: object) => (postMessage as (m: unknown) => void)(m),
  ROUND = Math.PI / 4,
  f = Math.fround;
const shape = (n: Three, inside: Inside): Cubes => {
  const on = new Uint8Array(n[0] * n[1] * n[2]);
  let count = 0;
  for (let z = 0, i = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++, i++)
        if (inside(x + 0.5, y + 0.5, z + 0.5)) {
          on[i] = 1;
          count++;
        }
  return { n, h: 1, lo: [0, 0, 0], count, on };
};
const front = (c: Cubes) => {
  const [X, Y, Z] = c.n;
  let n = 0;
  for (let k = 0; k < Y * Z; k++) {
    for (let x = 0; x < X; x++)
      if (c.on[x + X * k]) {
        n++;
        break;
      }
  }
  return Math.max(1, n);
};

// ---- side by side with Rust ----
type Case = [name: string, c: Cubes, speed: number, thick: number, eddy: number, sides: "open" | "wrap", floor: Edge];
const block = (n: Three, x: number, y: number, z: number, r: number): Cubes => shape(n, (a, b, c) => Math.abs(a - x) < r && Math.abs(b - y) < r && Math.abs(c - z) < r),
  ball = (n: Three, x: number, y: number, z: number, r: number) => shape(n, (a, b, c) => (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2 < r * r);
const CASES: Case[] = [
  ["a block in open air", block([64, 40, 40], 22, 20, 20, 5), 0.08, 2e-5, 0.12, "open", "open"],
  ["a round bar, floor wraps", shape([90, 60, 1], (x, y) => Math.hypot(x - 28, y - 30.4) < 6), 0.1, 0.012, 0, "open", "wrap"],
  ["a block, sides wrap, off the middle", block([60, 24, 32], 20, 4, 15, 5), 0.08, 1e-4, 0.12, "wrap", "open"],
  ["a ball, everything wraps", ball([60, 24, 24], 20, 3, 21, 5.3), 0.08, 1e-3, 0.12, "wrap", "wrap"],
  ["a ball over a road", ball([64, 40, 32], 22, 20, 12, 5), 0.08, 0.016, 0, "open", "road"],
  ["a block standing on the road", shape([64, 40, 24], (x, y, z) => Math.abs(x - 24) < 6 && Math.abs(y - 20) < 6 && z < 4), 0.08, 1e-5, 0.12, "open", "road"],
  ["a smooth body that slides", shape([100, 40, 40], (x, y, z) => ((x - 36) / 1.5) ** 2 + (y - 20) ** 2 + (z - 20) ** 2 < 64), 0.08, 1e-5, 0.12, "open", "open"],
  ["length not a multiple of four, touching the sides", shape([58, 30, 26], (x, y, z) => x > 16 && x < 26 && y < 9 && z > 18), 0.08, 1e-3, 0.12, "open", "open"],
];
/** Steps side by side, then how far apart the wind is after a few hundred. */
async function same(e: Engine, [name, c, ...rest]: Case, first = 48, all = 300) {
  const rust = new Tunnel(e, c, ...rest),
    chip = await ChipTunnel.on(e, c, ...rest),
    k = 0.5 * rest[0] ** 2,
    a = await chip.push(all),
    b = new Float64Array(all * 3);
  for (let i = 0; i < all; i++) {
    const r = rust.run(1, 1);
    b.set([r.drag * k, r.side * k, r.lift * k], i * 3);
  }
  const off = (to: number) => {
      let far = 0,
        big = 0;
      for (let i = 0; i < to * 3; i++) {
        far = Math.max(far, Math.abs(a[i] - b[i]));
        big = Math.max(big, Math.abs(b[i]));
      }
      return far / big;
    },
    wind = await chip.wind(),
    w = rust.wind();
  let d = 0,
    s = 0;
  for (let i = 0; i < w.length; i++) {
    d += (w[i] - wind[i]) ** 2;
    s += w[i] ** 2;
  }
  rust.free();
  chip.free();
  const size = (l: Float64Array) => Math.max(...l.slice(first * 3 - 3, first * 3).map(Math.abs));
  return { name, first: off(first), all: off(all), wind: Math.sqrt(d / s), push: [size(a), size(b)] };
}

// ---- published answers, the same tunnels and the same limits as engine/tests/fluid.rs ----
const blowOn = async (e: Engine, c: Cubes, speed: number, thick: number, eddy: number, floor: Edge, steps: number, then: (t: ChipTunnel, x: (i: number, a?: number) => number) => Promise<void> | void) => {
  const t = await ChipTunnel.on(e, c, speed, thick, eddy, "open", floor);
  try {
    const p = await t.push(steps);
    await then(t, (i, a = 0) => p[i * 3 + a] / (0.5 * f(speed) ** 2));
  } finally {
    t.free();
  }
};
const mean = (from: number, to: number, g: (i: number) => number) => {
  let s = 0;
  for (let i = from; i < to; i++) s += g(i);
  return s / (to - from);
};
const known = (name: string, got: number, want: number, allow: number) => say({ row: { name, got, want: String(want), limit: `±${Math.round(allow * 100)}%`, ok: Math.abs(got / want - 1) <= allow } }),
  between = (name: string, got: number, lo: number, hi: number) => say({ row: { name, got, want: `${lo} to ${hi}`, limit: "inside", ok: got > lo && got < hi } });
async function fast(e: Engine, d: number, half: number, area: number, inside: Inside) {
  const w = Math.floor(Math.floor(d * 4.5) / 2) * 2,
    n: Three = [Math.floor(Math.floor(d * (half * 4 + 3.2)) / 4) * 4, w, w],
    cx = Math.round(d * (half + 1.6)),
    c = w / 2,
    all = Math.floor((55 * d) / 0.08);
  let out = 0;
  await blowOn(
    e,
    shape(n, (x, y, z) => inside((x - cx) / d, (y - c) / d, (z - c) / d)),
    0.08,
    1e-5,
    0.12,
    "open",
    all,
    (_, x) => {
      out = mean(Math.floor(all / 3) + 1, all, x) / (area * d * d);
    },
  );
  return out;
}
const BOOKS: Record<string, (e: Engine) => Promise<void>> = {
  async bar(e) {
    const d = 14,
      u = 0.1;
    await blowOn(
      e,
      shape([304, 210, 1], (x, y) => Math.hypot(x - 84, y - 105.4) < d / 2),
      u,
      (u * d) / 100,
      0,
      "wrap",
      14000,
      (_, x) => {
        known("round bar, Re 100: drag", mean(9001, 14000, x) / d, 1.34, 0.03);
        const up: number[] = [];
        for (let i = 9002; i < 14000; i++) if (x(i - 1, 1) < 0 && x(i, 1) >= 0) up.push(i);
        known("round bar, Re 100: swings", d / (((up[up.length - 1] - up[0]) / (up.length - 1)) * u), 0.1645, 0.02);
      },
    );
  },
  async ball(e) {
    const d = 12,
      u = 0.08;
    await blowOn(e, ball([100, 76, 76], 32, 38, 38, d / 2), u, (u * d) / 100, 0, "open", 4500, (_, x) => known("ball, Re 100: drag", mean(4000, 4500, x) / (ROUND * d * d), 1.09, 0.07));
  },
  /** The Rust test averages steps 3,000 to 12,000, and reads the front's pressure once, at the end. The wake is still settling then: the drag comes out at 0.84 to 0.85, right by the limit of 0.84, where every 9,000 steps after that give 0.88 to 0.89. One reading of the pressure says little too: Rust's own falls to 0.76 a few hundred steps earlier. So the same limits are held to here over the next 9,000 steps, all averaged, and what the Rust test would have seen is shown beside them. */
  async cube(e) {
    const t = await ChipTunnel.on(e, block([96, 68, 68], 30, 34, 34, 6), 0.08, 1e-5, 0.12),
      front = async () => (await t.look())[(23 + 96 * (34 + 68 * 34)) * 4 + 3];
    await t.push(3000);
    const early = (await t.run(9000, 144)).drag,
      once = await front(),
      drag: number[] = [],
      on: number[] = [];
    for (let i = 0; i < 36; i++) {
      drag.push((await t.run(250, 144)).drag);
      on.push(await front());
    }
    t.free();
    const mid = (l: number[]) => mean(0, l.length, (i) => l[i]);
    known("cube: drag, once settled", mid(drag), 1.05, 0.2);
    between("cube: pressure on its front, on average", mid(on), 0.8, 1.3);
    say({ note: `as the Rust test looks at it: drag ${early.toFixed(4)}, and ${once.toFixed(3)} on the front at step 12,000` });
  },
  async corner(e) {
    known("cube, corner first: drag", await fast(e, 12, 1, Math.SQRT2, (x, y, z) => Math.abs(x) + Math.abs(y) < Math.sqrt(0.5) && Math.abs(z) < 0.5), 0.8, 0.2);
  },
  async rod(e) {
    known("rod, end first: drag", await fast(e, 12, 1, ROUND, (x, y, z) => Math.abs(x) < 1 && y * y + z * z < 0.25), 0.85, 0.2);
  },
  async body(e) {
    between("streamlined body: drag", await fast(e, 18, 1.5, ROUND, (x, y, z) => (x / 1.5) ** 2 + 4 * (y * y + z * z) < 1), 0, 0.1);
  },
  async road(e) {
    const go = async (high: number, floor: Edge, at: number[]) => {
        let o = [0, 0];
        await blowOn(
          e,
          shape([72, 48, high], (x, y, z) => at.some((h) => (x - 24) ** 2 + (y - 24) ** 2 + (z - h) ** 2 < 16)),
          0.08,
          (0.08 * 8) / 40,
          0,
          floor,
          6000,
          async (t, x) => {
            const a = await t.look();
            o = [x(5999) / (64 * ROUND), a[(24 + 72 * (24 + 48 * (floor === "road" ? 0 : high / 2))) * 4]];
          },
        );
        return o;
      },
      one = await go(32, "road", [8]),
      two = await go(64, "open", [24, 40]);
    known("ball over a road, against one of a pair: drag", one[0], two[0] / 2, 0.02);
    known("the same: wind half-way between", one[1], two[1], 0.02);
    await blowOn(e, block([80, 54, 54], 23, 27, 27, 6), 0.08, 1e-5, 0.12, "road", 6000, async (t) => {
      const a = await t.look();
      let least = 9;
      for (let x = 0; x < 80; x += 4) least = Math.min(least, a[(x + 80 * 27) * 4]);
      between("slowest wind along the road", least, 0.7, 2);
    });
    await blowOn(e, CASES[5][1], 0.08, 1e-5, 0.12, "road", 4000, (_, x) => between("flat block on the road: lift", mean(1501, 4000, (i) => x(i, 2)) / 144, -1.5, 1.5));
  },
};
/** The same forty odd lumps as odd_shapes_never_blow_up, made by the same dice. */
function odd(seed: number): Case {
  const M = (1n << 64n) - 1n;
  let r = ((BigInt(seed) * 0x9e3779b97f4a7c15n) & M) | 1n;
  const go = () => {
      r ^= (r << 13n) & M;
      r ^= r >> 7n;
      r ^= (r << 17n) & M;
      return Number(r >> 11n) / 2 ** 53;
    },
    flat = seed % 5 === 4,
    n: Three = flat ? [120, 70, 1] : [60, 36, 34],
    lumps: number[][] = [],
    many = 1 + Math.floor(go() * 5);
  for (let k = 0; k < many; k++) {
    const a = 20 + go() * 14,
      b = n[1] * (0.3 + 0.4 * go()),
      c = n[2] * (seed % 3 === 0 ? 0.2 * go() : 0.3 + 0.4 * go());
    lumps.push([a, b, c, 0.5 + go() * 8, 0.5 + go() * 5, 0.5 + go() * 5, go()]);
  }
  const c = shape(n, (x, y, z) =>
    lumps.some((l) => {
      const q = [(x - l[0]) / l[3], (y - l[1]) / l[4], flat ? 0 : (z - l[2]) / l[5]];
      return l[6] < 0.5 ? q.every((v) => Math.abs(v) < 1) : q.reduce((a, v) => a + v * v, 0) < 1;
    }),
  );
  const thick = 10 ** (-5.5 + 4.2 * go()),
    eddy = seed % 2 === 0 ? 0.12 : 0,
    u = [0.04, 0.08, 0.1][Math.floor(go() * 3) % 3];
  return [`lumps ${seed}`, c, u, thick, eddy, !flat && seed % 3 !== 0 && seed % 7 === 1 ? "wrap" : "open", flat ? "wrap" : seed % 3 === 0 ? "road" : "open"];
}

// ---- whole studies ----
const made = (e: Engine, k: Awaited<ReturnType<typeof loadKernel>>, id: string): [Built, string] => {
  const F = FAMILIES[id],
    b = assemble(k, e, F.build(settle(F, F.ready[0].set), { color: "#ff501d", accent: "#ceff35", label: "TEST" }, e));
  return [b, b.m.tests.find((t) => t.kind === "tunnel")!.id];
};
const real = GPUAdapterOf();
function GPUAdapterOf() {
  const g = (globalThis as { GPUAdapter?: { prototype: GPUAdapter } }).GPUAdapter?.prototype;
  return g && { g, request: g.requestDevice as (...a: unknown[]) => Promise<GPUDevice> };
}
const JOBS: Record<string, (e: Engine) => Promise<void>> = {
  async card() {
    const a = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
    say({ note: a ? `chip: ${[a.info?.vendor, a.info?.architecture, a.info?.description].filter(Boolean).join(" ")}, biggest buffer ${Math.round(a.limits.maxStorageBufferBindingSize / 2 ** 20)} MB${a.info?.isFallbackAdapter ? ", PRETEND" : ""}` : "no WebGPU here" });
    if (!a) say({ row: { name: "WebGPU", got: 0, want: "there", limit: "", ok: false } });
  },
  /** No pushes may differ by more than rounding at first. Later a shaky wake may part, so only the steady ones are held to a limit there. */
  async same(e) {
    for (const c of [...CASES, odd(42), odd(44), odd(50), odd(51)]) {
      const r = await same(e, c);
      say({ same: { ...r, ok: r.first < 1e-3 && r.wind < 0.02 } });
    }
  },
  ...Object.fromEntries(Object.entries(BOOKS).map(([k, g]) => [k, g])),
  async odd(e) {
    const bad: string[] = [];
    for (let seed = 40; seed < 80; seed++) {
      const [name, c, ...rest] = odd(seed),
        t = await ChipTunnel.on(e, c, ...rest),
        p = await t.push(3500),
        k = 0.5 * rest[0] ** 2 * front(c);
      t.free();
      for (let i = 0; i < 3500; i++) {
        const n = Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) / k;
        if (!Number.isFinite(n) || (i > 1500 && n > 40)) {
          bad.push(`${name}: ${n} at step ${i}`);
          break;
        }
      }
    }
    if (bad.length) say({ note: bad.join("; ") });
    say({ row: { name: "odd lumps that blew up, of 40", got: bad.length, want: "0", limit: "none", ok: !bad.length } });
  },
  /** Times a whole study. The two answers are shown, not judged: change the air's stickiness by 1% and Rust's own answer for the plane moves by 8%. `same` and `long` are what hold the sums to Rust. */
  ...Object.fromEntries(
    ["rocket", "plane"].map((id) => [
      id,
      async (e: Engine) => {
        const k = await loadKernel(wasmUrl),
          [b, t] = made(e, k, id);
        say({ watch: `${id}, chip` });
        let at = performance.now();
        const q = await studySoon(e, b, t),
          chip = performance.now() - at,
          how = lately.how,
          why = lately.why;
        say({ watch: "" });
        await new Promise((go) => setTimeout(go, 300));
        say({ watch: `${id}, WebAssembly` });
        at = performance.now();
        const w = study(e, b, t),
          wasm = performance.now() - at;
        say({ watch: "" });
        const [x, y] = [q.findings[0].value, w.findings[0].value];
        say({ time: { name: id, cells: "", chip, wasm, by: how, why, N: x, was: y, ok: how === "chip" } });
      },
    ]),
  ),
  /** A shaky wake never does the same thing twice, so there the two can only be held to each other over a long time. A hundred and sixty trips of the wind past a block, cut into tens: the averages must agree within what the tens themselves stray by. */
  async long(e) {
    const c = block([48, 24, 24], 17, 12, 12, 3),
      trip = 600,
      parts = 160,
      chip = await ChipTunnel.on(e, c, 0.08, 2e-5, 0.12),
      rust = new Tunnel(e, c, 0.08, 2e-5, 0.12),
      a: number[] = [],
      b: number[] = [];
    await chip.run(trip * 2, 36);
    rust.run(trip * 2, 36);
    for (let i = 0; i < parts; i++) {
      a.push((await chip.run(trip, 36)).drag);
      b.push(rust.run(trip, 36).drag);
    }
    chip.free();
    rust.free();
    const mid = (l: number[]) => l.reduce((p, q) => p + q, 0) / l.length,
      sure = (l: number[]) => {
        const tens = Array.from({ length: l.length / 10 }, (_, k) => mid(l.slice(k * 10, k * 10 + 10))),
          m = mid(tens);
        return Math.sqrt(tens.reduce((p, q) => p + (q - m) ** 2, 0) / (tens.length - 1) / tens.length);
      },
      x = mid(a),
      y = mid(b),
      give = 3 * Math.hypot(sure(a), sure(b));
    say({ row: { name: "a block's drag over 160 trips, chip against Rust", got: x, want: y.toFixed(4), limit: `±${give.toFixed(4)}, three times its own scatter`, ok: Math.abs(x - y) <= give && give / y < 0.05 } });
  },
  /** Every way it can go wrong, and that Rust then does the whole run. Real answers from Rust take a minute, so the last one only is real. */
  async falls(e) {
    const k = await loadKernel(wasmUrl),
      [b, t] = made(e, k, "rocket"),
      run = Tunnel.prototype.run;
    let begun = 0,
      asked = 0;
    Tunnel.prototype.run = function (n: number) {
      if (!this.steps) begun++;
      asked++;
      this.steps += n;
      return { drag: 0.5 + 0.2 / asked, side: 0, lift: 0, shake: 0 };
    };
    const plain = () => {
        asked = 0;
        begun = 0;
        return study(e, b, t).findings[0].value;
      },
      want = plain(),
      soon = async (name: string, why: RegExp, tell = (_: number) => {}) => {
        asked = begun = 0;
        lately.how = "";
        const got = (await studySoon(e, b, t, tell)).findings[0].value;
        say({ row: { name: `falls back: ${name} (${lately.why})`, got, want: String(want), limit: "the same", ok: got === want && lately.how === "engine" && begun === 1 && why.test(lately.why) } });
      };
    try {
      const nav = Object.getPrototypeOf(navigator),
        gpu = Object.getOwnPropertyDescriptor(nav, "gpu")!;
      Object.defineProperty(nav, "gpu", { configurable: true, get: () => undefined });
      await soon("no WebGPU", /no WebGPU/);
      Object.defineProperty(nav, "gpu", { configurable: true, get: () => ({ requestAdapter: async () => null }) });
      await soon("no chip", /no graphics chip/);
      Object.defineProperty(nav, "gpu", gpu);
      const lim = Object.getOwnPropertyDescriptor(real!.g, "limits")!;
      Object.defineProperty(real!.g, "limits", {
        configurable: true,
        get() {
          const l = lim.get!.call(this);
          return { maxBufferSize: 2 ** 20, maxStorageBufferBindingSize: 2 ** 20, maxComputeWorkgroupsPerDimension: l.maxComputeWorkgroupsPerDimension };
        },
      });
      await soon("not enough room", /too big/);
      Object.defineProperty(real!.g, "limits", lim);
      let dev: GPUDevice | undefined;
      real!.g.requestDevice = async function (...a: unknown[]) {
        return (dev = await real!.request.apply(this, a));
      };
      let hit = 0;
      await soon("lost part way", /./, (x) => {
        if (x > 0.2 && !hit++) dev!.destroy();
      });
      if (!hit) say({ note: "the chip was never lost" });
    } finally {
      Tunnel.prototype.run = run;
      if (real) real.g.requestDevice = real.request;
    }
  },
};
addEventListener("message", async (m: MessageEvent<{ jobs: string[] }>) => {
  try {
    const e = await Engine.load("engine.wasm");
    for (const j of m.data.jobs) {
      const at = performance.now();
      try {
        if (!JOBS[j]) throw new Error("no such job");
        await JOBS[j](e);
      } catch (x) {
        say({ row: { name: j, got: NaN, want: "an answer", limit: "", ok: false } });
        say({ note: `${j}: ${x instanceof Error ? (x.stack ?? x.message) : x}` });
      }
      say({ note: `${j} took ${((performance.now() - at) / 1000).toFixed(1)} s` });
    }
  } catch (x) {
    say({ note: `failed: ${x}` });
  }
  say({ done: true });
});
