import { describe, expect, it } from "vitest";
import { sum } from "../src/bench/lab/book";
import { beam, column, rolls, section } from "../src/bench/lab/hand";

// Shelves, arms, beams and legs, held to every way two people found of getting something unsafe called safe. The names A1 to AW2 and W2 to W28 are theirs.
// The known answers come from books, standards, and sums done by hand or with a script of its own, never from the Bench's code. N, mm and MPa.
type Inputs = Record<string, unknown>;
const run = (id: string, i: Inputs) => sum(id, i);
/** What it says when it won't take something. */
const asks = (id: string, i: Inputs) => {
  try {
    return `it took it: ${run(id, i).says}`;
  } catch (e) {
    return (e as Error).message;
  }
};
const PI = Math.PI;
const sq = (x: number) => x * x;
const all = (r: { says: string; limits?: string; sums?: [string, string][] }) => [r.says, r.limits, ...(r.sums ?? []).flat()].filter(Boolean).join(" | ");

// ---- my own sums, from the sizes alone ----
/** How hard a solid bar is to twist, mm⁴: Timoshenko and Goodier's series, added up. */
const twist = (p: number, q: number) => {
  const a = Math.max(p, q);
  const b = Math.min(p, q);
  let s = 0;
  for (let k = 1; k < 80; k += 2) s += Math.tanh((k * PI * a) / (2 * b)) / k ** 5;
  return ((a * b ** 3) / 3) * (1 - (192 / PI ** 5) * (b / a) * s);
};
/** The stress that crinkles a flat wall: k π²E / 12(1 − ν²) × (thickness / width)². Timoshenko, and EN 1993-1-5. */
const plate = (k: number, e: number, nu: number, t: number, wide: number) => ((k * PI ** 2 * e) / (12 * (1 - nu ** 2))) * sq(t / wide);
/** mm⁴ of a hollow box, and of a bar printed with a skin round a middle that's `full`. */
const boxed = (b: number, h: number, t: number, full = 0) => (b * h ** 3 - (1 - full ** 2) * (b - 2 * t) * (h - 2 * t) ** 3) / 12;
/** N for each mm of its own weight. */
const heavy = (rho: number, area: number) => rho * 1e-9 * 9.80665 * area;
/** N on top that a slender leg's own weight is as bad as: π²/18.57 of it between two pins, and (π²/4)/7.837 for a pole. Theory of Elastic Stability, article 2.12, and worked out again by a script of its own. */
const itself = (rho: number, area: number, long: number, pole = false) => heavy(rho, area) * long * (pole ? 0.3148 : 0.5315);

const PINE = { mat: "pine", shape: "bar", wide: 200, how: "shelf", length: 900 };
const BLADE = { mat: "steel", shape: "bar", wide: 3, tall: 100, how: "arm", length: 1000 };

describe("the shape of a bar", () => {
  it("has to be said in full, because nobody can guess a height (A1, W2)", () => {
    // An 18 mm shelf used to be taken as a block 200 mm tall whenever its thickness came under another name. Now the name is read as tall, the answer says so, and it's the thin shelf's own.
    for (const [key, spread] of [
      ["thick", 1000],
      ["thick", 600],
      ["height", 600],
    ] as const) {
      const r = run("beam", { ...PINE, spread, [key]: 18 });
      expect(r.ok, key).toBe(false);
      expect(r.margin, key).toBe(run("beam", { ...PINE, spread, tall: 18 }).margin);
      expect(r.says, key).toMatch(new RegExp(`I took "${key}" as tall`));
    }
    // How deep a shelf is could go either way, so that's asked.
    expect(asks("beam", { ...PINE, spread: 600, depth: 18 })).toMatch(/depth/);
    expect(asks("beam", { ...PINE, spread: 600 })).toMatch(/^a bar also needs tall \(mm the other way/);
    // By hand: 5 mm thick and 500 long, 40 × 5³/12 is 417 mm⁴, so with both ends pinned π²EI/L² is 3,454 N, and it carries 5,000.
    expect(run("column", { mat: "steel", shape: "bar", wide: 40, thickness: 5, length: 500, load: 5000 }).ok).toBe(false);
    for (const shape of ["bar", "box", "ibeam", "tee"])
      for (const [id, i] of [
        ["beam", { how: "arm" }],
        ["column", {}],
      ] as const)
        expect(asks(id, { mat: "steel", shape, wide: 40, wall: 3, length: 500, load: 50, ...i }), `${id} ${shape}`).toMatch(/also needs tall/);
    expect(asks("column", { mat: "steel", shape: "box", wide: 40, length: 500, load: 50 })).toMatch(/^a box also needs tall .* and wall \(mm of metal in its wall\)$/);
    // What's round has no height, and extrusion without one is the square kind.
    for (const i of [
      { mat: "steel", shape: "rod", wide: 12 },
      { mat: "steel", shape: "tube", wide: 20, wall: 2 },
      { mat: "extrusion", shape: "slot", wide: 20 },
    ])
      expect(run("column", { ...i, length: 300, load: 100 }).ok).toBe(true);
  });
  it("gives the thin shelf's own answer once it's told how thick it is (A1, W2)", () => {
    // By hand: 1,000 N along 900 mm bends it by WL/8, and its own weight adds wL²/8. Over 200 × 18²/6 = 10,800 mm³ that's 10.6 MPa, where pine may have 5.74. With 600 N it's 6.40.
    const own = (heavy(460, 3600) * 900 ** 2) / 8;
    for (const [spread, margin] of [
      [1000, 0.44],
      [600, 0.72],
    ]) {
      const r = beam({ mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 900, spread });
      expect(r.n.stress).toBeCloseTo(((spread * 900) / 8 + own) / 10800, 6);
      expect(r.ok).toBe(false);
      expect(r.margin).toBeCloseTo(margin, 1);
    }
    // 1,000 N on 30 mm: 5WL³/384EI is 2.2 mm of 4.5, so that one is fine.
    expect(run("beam", { ...PINE, tall: 30, spread: 1000 }).ok).toBe(true);
    // The leg: π²EI/L² with 40 × 5³/12 = 416.7 mm⁴ is 3,454 N, and a third of that is the most it may hold. Its own weight counts for 4 N of it.
    const leg = { mat: "steel", shape: "bar", wide: 40, tall: 5, length: 500 };
    expect(run("column", { ...leg, load: 5000 }).margin).toBeCloseTo((PI ** 2 * 210000 * 416.667) / 500 ** 2 / 3 / (5000 + itself(7850, 200, 500)), 4);
    expect(run("column", { ...leg, load: 1120 }).ok).toBe(true);
    expect(run("column", { ...leg, load: 1170 }).ok).toBe(false);
  });
  it("can't be one that nobody could make (W27, W28)", () => {
    const flat = { mat: "al", shape: "tube", wide: 40, tall: 20, wall: 2, length: 1000, load: 300, how: "shelf" };
    expect(asks("beam", flat)).toBe("a tube is round, so it can't be 40 mm wide and 20 mm tall. With flat sides the shape is box");
    // As the box it is: (40 × 20³ − 36 × 16³)/12 = 14,379 mm⁴, so PL³/48EI is 6.21 mm of the 5 it may sag.
    const box = beam({ ...flat, mat: "al", shape: "box", how: "shelf" });
    expect(box.ok).toBe(false);
    expect(box.n.i).toBeCloseTo(boxed(40, 20, 2), 6);
    expect(box.margin).toBeCloseTo(0.79, 2);
    // A wall of half the width leaves no hole.
    const tube = { mat: "steel", shape: "tube", wide: 20, length: 600, load: 550, how: "shelf" };
    for (const wall of [10, 16]) expect(asks("beam", { ...tube, wall }), String(wall)).toMatch(/^a tube 20 mm across can't have a wall of/);
    // With 2 mm: π/64 (20⁴ − 16⁴) = 4,637 mm⁴, and 550 × 600/4 on that is 178 MPa of 141.
    const two = beam({ ...tube, mat: "steel", shape: "tube", how: "shelf", wall: 2 });
    expect(two.ok).toBe(false);
    expect(two.n.stress).toBeCloseTo((((550 * 600) / 4 + (heavy(7850, 113.1) * 600 ** 2) / 8) * 10) / 4637, 1);
    expect(run("beam", { ...tube, wall: 4 }).ok).toBe(true);
    // Given the same size both ways a tube is still a tube.
    expect(run("beam", { ...tube, wall: 4, tall: 20 }).margin).toBe(run("beam", { ...tube, wall: 4 }).margin);
    expect(asks("column", { mat: "steel", shape: "ibeam", wide: 40, tall: 20, wall: 10, length: 500, load: 100 })).toMatch(/can't have flanges of 10 mm/);
    expect(asks("beam", { mat: "steel", shape: "ibeam", wide: 40, tall: 60, wall: 3, web: 0, how: "arm", length: 500, load: 100 })).toMatch(/can't have flanges of 3 mm and a web of 0 mm/);
    expect(asks("beam", { mat: "steel", shape: "box", wide: 40, tall: 60, wall: 2, web: 1, how: "arm", length: 500, load: 100 })).toMatch(/^only an I-beam or a tee has a web/);
  });
  it("is as hard to twist as the books and standards say", () => {
    // Timoshenko and Goodier print 0.1406 for a square and 0.229 for two to one.
    expect(section({ shape: "bar", wide: 10, tall: 10 }).twist / 1e4).toBeCloseTo(0.1406, 3);
    expect(section({ shape: "bar", wide: 10, tall: 20 }).twist / 2e4).toBeCloseTo(0.229, 3);
    for (const tall of [10, 13, 17, 25, 40, 70, 100, 300]) expect(section({ shape: "bar", wide: 10, tall }).twist / twist(10, tall), String(tall)).toBeCloseTo(1, 2);
    // EN 10219-2's table prints 32.1, 88.6 and 29.3 cm⁴ for bought tube. Ours has sharp corners and comes out just under.
    for (const [wide, tall, cm4] of [
      [50, 50, 32.1],
      [50, 100, 88.6],
      [40, 60, 29.3],
    ]) {
      const ratio = section({ shape: "box", wide, tall, wall: 3 }).twist / 1e4 / cm4;
      expect(ratio, `${wide} × ${tall}`).toBeGreaterThan(0.96);
      expect(ratio, `${wide} × ${tall}`).toBeLessThan(1);
    }
    // How much of a tee's twisting stiffness goes when it's bent, by Wagner: ∫y(x² + y²)dA/I − 2 × the height it turns about. Worked out in a script of its own. AISC's rule of thumb for ordinary tees, 0.9 of the depth × (1 − (Iside/I)²), gives 63, 49 and 42 for the first three. Below nought means that sagging stiffens it and bending the other way softens it. The last lies nearly flat: there it's ten times the depth, and the other way about.
    for (const [wide, tall, wall, web, wry] of [
      [100, 100, 20, 20, -58.274],
      [40, 62, 2, 0.5, -44.026],
      [60, 60, 6, 6, -38.736],
      [96.8, 10.3, 0.54, 0.54, 105.666],
    ])
      expect(section({ shape: "tee", wide, tall, wall, web }).wry, `${wide} × ${tall}`).toBeCloseTo(wry, 1);
    // A tube twists on twice its stiffness in bending, and a box with walls that meet in the middle is no stiffer than a solid bar.
    expect(section({ shape: "tube", wide: 20, wall: 2 }).twist).toBeCloseTo((PI / 32) * (20 ** 4 - 16 ** 4), 6);
    expect(section({ shape: "box", wide: 20, tall: 30, wall: 9.9 }).twist).toBeLessThanOrEqual(twist(20, 30) * 1.005);
  });
});

describe("what a beam carries", () => {
  it("has to be said, or it would only hold itself up (A4)", () => {
    expect(asks("beam", { ...PINE, tall: 18 })).toMatch(/^a beam also needs what it carries: load \(N in one spot\) or spread/);
    // A weight in kg isn't thrown away any more. It's 300 × 9.81 = 2,940 N, but nobody said whether that's in one spot.
    expect(asks("beam", { ...PINE, tall: 18, kg: 300 })).toMatch(/300 kg pulls down with 2,940 N\. Give it in N, as load .* or spread/);
    // Said to be nothing, it's worked out for its own weight.
    const bare = run("beam", { ...PINE, tall: 18, load: 0 });
    expect(bare.ok).toBe(true);
    expect(all(bare)).toMatch(/Its own weight \| 14\.6 N/);
    for (const i of [{ load: 100 }, { spread: 100 }]) expect(run("beam", { ...PINE, tall: 18, ...i }).ok).toBe(true);
  });
  it("can't sit past the end of the bar (A23)", () => {
    const bar = { mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 600, load: 400 };
    expect(asks("beam", { ...bar, at: 900 })).toMatch(/^at can't be 900 mm, because the bar ends at 600\. If it sticks out/);
    expect(asks("beam", { ...bar, at: 601 })).toMatch(/^at can't be 601 mm/);
    expect(run("beam", { ...bar, at: 600 }).ok).toBe(true);
    // Made long enough, and held down, it bends Pa²(L + a)/3EI = 3.86 mm at the tip, plus its own weight and the give in shear, and may bend 3.
    const long = beam({ ...bar, mat: "steel", shape: "bar", how: "shelf", at: 900, over: 300, down: true });
    expect(long.ok).toBe(false);
    expect(long.n.sag).toBeGreaterThan((400 * 300 ** 2 * 900) / (3 * 210000 * (20 ** 4 / 12)));
    expect(long.margin).toBeCloseTo(0.77, 2);
    expect(run("beam", { ...bar, at: 900, over: 300 }).says).toMatch(/^It tips up/);
    // An arm's length goes all the way to its tip.
    expect(asks("beam", { ...BLADE, load: 10, over: 100 })).toMatch(/^an arm has no second support/);
  });
  it("counts where it does most harm until somebody says where it is (W4)", () => {
    // "middle: true" from somebody saying where the load is. It adds a post, so that's said out loud, and the load isn't put right on top of it.
    const shelf = { ...PINE, tall: 18, load: 300 };
    const post = run("beam", { ...shelf, middle: true });
    expect(post.says).toMatch(/That's with another support halfway along\. You didn't say where the load sits \(at\), so the worst spot counts\./);
    // It lifts off the far support, so the loaded half is a shelf of its own: PL/4 of 300 N on 450 mm over 10,800 mm³ is 3.1 MPa.
    expect(post.n.stress).toBeGreaterThan(0.95 * ((300 * 450) / 4 / 10800));
    expect(post.margin).toBeLessThan(1.9);
    expect(asks("beam", { ...shelf, middle: "load is in the middle" })).toMatch(/middle can't be load is in the middle, only yes or no/);
    // Without the post: 300 × 900/4 and its own weight over 10,800 mm³ is 6.4 MPa of 5.74.
    const plain = run("beam", shelf);
    expect(plain.ok).toBe(false);
    expect(plain.margin).toBeCloseTo(0.89, 2);
    // Wherever along it the load is then said to be, that's never worse by more than a hair.
    for (const how of ["shelf", "fixed", "prop", "arm"])
      for (const more of [{}, { middle: true }, ...(how === "arm" ? [] : [{ over: 200, down: true }])]) {
        const i = { mat: "steel", shape: "bar", wide: 25, tall: 12, how, length: 800, load: 300, ...more };
        const least = run("beam", i).margin;
        for (let at = 20; at <= 800 + ("over" in more ? 200 : 0); at += 60) expect(run("beam", { ...i, at }).margin, `${JSON.stringify(i)} at ${at}`).toBeGreaterThan(least * 0.98);
      }
    // Nor on a stubby one, where shear decides. Closer to a support than it's tall, the load goes straight into it (Eurocode 5, 6.1.7).
    const stub = { mat: "pine", shape: "bar", wide: 45, tall: 120, how: "shelf", length: 400, load: 6000 };
    for (const at of [120, 150, 200, 280]) expect(run("beam", { ...stub, at }).margin, String(at)).toBeGreaterThan(run("beam", stub).margin * 0.999);
  });
});

describe("a thin web or a post", () => {
  it("shears through where the load is close to a support", () => {
    // An aluminium I-beam 60 × 100 with 6 mm flanges and a 2 mm web. (60 × 100³ − 58 × 88³)/12 = 1,706,219 mm⁴, and half of it has 60 × 6 × 47 + 2 × 44²/2 = 18,856 mm³. A load 100 mm along a 600 mm shelf leaves five sixths of it at that end, so 83 MPa of shear is reached at 18,044 N. In the middle it would take 30,000.
    const beamed = { mat: "al", shape: "ibeam", wide: 60, tall: 100, wall: 6, web: 2, how: "shelf", length: 600 } as const;
    const most = (0.577 * 144 * 1706218.7 * 2) / ((5 / 6) * 18856);
    expect(most).toBeCloseTo(18044, -1);
    expect(run("beam", { ...beamed, load: 0.98 * most }).ok).toBe(true);
    const over = run("beam", { ...beamed, load: 1.02 * most });
    expect(over.ok).toBe(false);
    expect(over.says).toMatch(/so shear decides/);
    expect(run("beam", { ...beamed, load: 25000, at: 300 }).ok).toBe(true);
  });
  it("swings its loose end up when the load sits two thirds along the first stretch", () => {
    // Clamped at the wall and resting 1 m out, a bar tilts there by Pa²(l − a)/4EIl, which is most at a = 2l/3: Pl²/27EI. Another metre past that rises by as much again for each mm. Nobody said where the load sits, so that's the one that counts.
    const bar = { mat: "steel", shape: "bar", wide: 40, tall: 20, how: "prop", length: 1000, over: 1000, load: 100, may: 50, own: false } as const;
    const rises = ((100 * 1000 ** 2) / 27 / (210000 * ((40 * 20 ** 3) / 12))) * 1000;
    // A load on the loose end itself bends it further down than that, so the end is only let go when the load is said to be nearer in.
    expect(beam({ ...bar, at: 2000 / 3 }).n.sag / rises).toBeCloseTo(1, 2);
    // With a second stretch that only rests, the end lifts off its support, and the worst spot has to be found.
    const three = beam({ ...bar, length: 2000, over: undefined, middle: true });
    expect(three.n.sag / rises).toBeCloseTo(1, 2);
  });
  it("goes on holding the bar's own weight when the load has lifted it off", () => {
    // A 5 m plank on three supports, with a load near one end that comes and goes. While it's there the far end lifts, but its own weight sags for years on all three: wL⁴/185EI on each half, not five times that and more over the whole.
    const plank = { mat: "pine", shape: "bar", wide: 200, tall: 30, how: "shelf", length: 5000, middle: true } as const;
    const w = heavy(460, 6000);
    const itself = (w * 2500 ** 4) / (185 * 9700 * ((200 * 30 ** 3) / 12));
    expect(beam({ ...plank, load: 0 }).n.sag).toBeCloseTo(1.4 * itself, 0);
    const loaded = beam({ ...plank, load: 100, at: 1250 });
    expect(loaded.n.sag).toBeLessThan((100 * 2500 ** 3) / (48 * 9700 * 450000) + (5 * w * 2500 ** 4) / (384 * 9700 * 450000) + 0.5 * itself);
  });
});

describe("a bar on its edge", () => {
  it("rolls over at Timoshenko and Gere's figures", () => {
    // Theory of Elastic Stability, chapter 6, for a thin strip loaded at mid height, in √(EI × GJ)/L². Worked out again from the equation they solve: 4.0126, 12.854, 16.936 and 28.315.
    const strip = { s: 1, gj: 1e12, long: 1 };
    const lot = (loads: [number, number][], w: number, moment: number) => ({ loads, w, moment });
    const arm = [{ at: 0, clamp: true }];
    const ends = [{ at: 0 }, { at: 1 }];
    expect(rolls({ ...strip, holds: arm }, lot([[1, 1]], 0, 1))).toBeCloseTo(4.013, 2);
    expect(rolls({ ...strip, holds: arm }, lot([], 1, 1 / 2))).toBeCloseTo(12.85, 2);
    expect(rolls({ ...strip, holds: ends }, lot([[0.5, 1]], 0, 1 / 4))).toBeCloseTo(16.94, 1);
    expect(rolls({ ...strip, holds: ends }, lot([], 1, 1 / 8))).toBeCloseTo(28.3, 1);
    // Bent the same all along, it's π. With three supports each stretch is taken so.
    expect(rolls({ ...strip, holds: [{ at: 0 }, { at: 0.5 }, { at: 1 }] }, lot([], 0, 1))).toBeCloseTo(2 * PI, 6);
  });
  it("never counts on more than the exact answer", () => {
    // The exact loads, sitting on top, come from a script of its own that solves the same equations with 24 to 32 elements.
    const steel = { mat: "steel" as const, own: false };
    const put = { load: 1 };
    const bars: [number, Parameters<typeof beam>[0]][] = [
      [222.6, { ...steel, shape: "bar", wide: 3, tall: 100, how: "arm", length: 1000, ...put }],
      [1545.76, { ...steel, shape: "bar", wide: 4, tall: 60, how: "arm", length: 800, spread: 1 }],
      [2226.87, { ...steel, shape: "bar", wide: 5, tall: 80, how: "arm", length: 1200, ...put, at: 600 }],
      [558.57, { ...steel, shape: "bar", wide: 4, tall: 100, how: "shelf", length: 2000, ...put }],
      [141.82, { mat: "al", own: false, shape: "bar", wide: 3, tall: 60, how: "shelf", length: 1500, spread: 1 }],
      [1802.07, { mat: "pine", own: false, shape: "bar", wide: 20, tall: 200, how: "shelf", length: 3000, ...put, at: 600 }],
      [451.73, { ...steel, shape: "bar", wide: 3, tall: 80, how: "fixed", length: 2000, ...put, at: 1000 }],
      [328.5, { ...steel, shape: "bar", wide: 3, tall: 80, how: "prop", length: 2000, ...put, at: 1000 }],
      [345.23, { ...steel, shape: "bar", wide: 3, tall: 80, how: "shelf", length: 1500, over: 500, down: true, ...put, at: 2000 }],
      [159.36, { ...steel, shape: "ibeam", wide: 30, tall: 150, wall: 2, web: 1, how: "arm", length: 2000, ...put }],
      [5411.79, { ...steel, shape: "ibeam", wide: 50, tall: 100, wall: 5, web: 4, how: "shelf", length: 3000, ...put }],
      [1191.5, { mat: "al", own: false, shape: "ibeam", wide: 40, tall: 80, wall: 3, web: 3, how: "shelf", length: 2500, spread: 1 }],
    ];
    for (const [exact, i] of bars) {
      const share = beam(i).n.rolls / exact;
      const what = `${i.how} ${i.shape} ${i.wide} × ${i.tall}: ${share.toFixed(3)}`;
      expect(share, what).toBeLessThan(1.005);
      // Where the bending changes sign or fades between supports it's taken as even all along, so there it's careful by up to a half.
      expect(share, what).toBeGreaterThan(i.how === "arm" || (i.how === "shelf" && !i.over) ? 0.75 : 0.5);
    }
  });
  it("counts a tee whichever way up is worse", () => {
    // Exact loads on top of steel tees, from the same script: with the flange up, and with the stem up, where the load sits on its tip.
    const tees: [number, number, Partial<Parameters<typeof beam>[0]>][] = [
      [5943.1, 2756.8, { wide: 40, tall: 60, wall: 4, web: 3, how: "shelf", length: 1500, at: 750 }],
      [1747.7, 2113, { wide: 40, tall: 60, wall: 4, web: 3, how: "arm", length: 1000, at: 1000 }],
      [15804.2, 12185.9, { wide: 100, tall: 30, wall: 3, web: 3, how: "shelf", length: 1200, at: 600 }],
      [2719, 1065.4, { wide: 40, tall: 80, wall: 3, web: 2, how: "fixed", length: 2000, at: 1000 }],
      [1657.5, 902, { wide: 30, tall: 90, wall: 3, web: 3, how: "shelf", length: 2000, at: 1000 }],
      [5320.5, 6157.6, { wide: 60, tall: 60, wall: 6, web: 6, how: "arm", length: 1500, at: 1500 }],
    ];
    for (const [flange, stem, i] of tees) {
      const share = beam({ mat: "steel", shape: "tee", own: false, load: 100, ...i } as Parameters<typeof beam>[0]).n.rolls / Math.min(flange, stem);
      const what = `${i.how} ${i.wide} × ${i.tall}: ${share.toFixed(3)}`;
      expect(share, what).toBeLessThan(1);
      expect(share, what).toBeGreaterThan(0.7);
    }
    // 330 N on the last but one leaves 902/330 = 2.7 times in hand with its stem up, which is under three.
    const rail = { mat: "steel", shape: "tee", wide: 30, tall: 90, wall: 3, web: 3, how: "shelf", length: 2000, at: 1000 } as const;
    expect(run("beam", { ...rail, load: 330 }).says).toMatch(/^It's so tall and thin that it rolls over sideways/);
    expect(run("beam", { ...rail, load: 330 }).ok).toBe(false);
    expect(run("beam", { ...rail, load: 200 }).ok).toBe(true);
    expect(run("beam", { ...rail, load: 200 }).limits).toMatch(/whichever way up is worse/);
  });
  it("stays under the loads AISC published for real I-beams", () => {
    // Dowswell, Lateral-Torsional Buckling of Wide Flange Cantilever Beams, Engineering Journal, third quarter 2004: kips on the top flange of arms 90 to 240 in long, at the tip (table 2) and spread (table 8). E 29,000 and G 11,200 ksi.
    const long = [90, 120, 150, 180, 210, 240];
    const beams = [
      { side: 95.8, twist: 1.58, warp: 3160, deep: 12.06, tip: [97.82, 52.87, 33.8, 23.89, 18, 14.15], spread: [311.2, 176, 114.1, 80.99, 60.1, 47.83] },
      { side: 9.59, twist: 0.262, warp: 565, deep: 15.69, tip: [17.4, 9.05, 5.52, 3.73, 2.71, 2.06], spread: [43.89, 23.91, 15.18, 10.64, 7.95, 6.21] },
      { side: 3.41, twist: 0.137, warp: 51.8, deep: 8.11, tip: [5.56, 3.28, 2.19, 1.58, 1.2, 0.95], spread: [19.52, 11.21, 7.38, 5.31, 4.05, 3.24] },
    ];
    for (const b of beams)
      for (const [n, l] of long.entries()) {
        const o = { s: Math.sqrt(29000 * b.side * 11200 * b.twist), gj: 11200 * b.twist, reach: Math.sqrt((29000 * b.warp) / (11200 * b.twist)), high: b.deep / 2, long: l, holds: [{ at: 0, clamp: true }] };
        const tip = rolls(o, { loads: [[l, 1]], w: 0, moment: l }) / b.tip[n];
        expect(tip, `${b.deep} in deep, ${l} long`).toBeLessThan(1);
        expect(tip, `${b.deep} in deep, ${l} long`).toBeGreaterThan(0.7);
        // Spread on a stubby one it's up to a fifth over what they printed, at five times the load that bends the steel for good. Only a third of it is ever allowed.
        const spread = rolls(o, { loads: [], w: 1 / l, moment: l / 2 }, undefined, 3) / b.spread[n];
        expect(spread, `${b.deep} in deep, ${l} long, spread`).toBeLessThan(0.41);
        expect(spread, `${b.deep} in deep, ${l} long, spread`).toBeGreaterThan(0.27);
      }
  });
  it("isn't called safe because it's strong enough upright (A9)", () => {
    // The blade rolls over at 222.6 N on top of it, or 232.9 at mid height, and had 300. The I-beam at 159 N on top, or 380 at mid height, and had 800. The taller blade offered as a cure at 153, or 158, and had 300.
    for (const [i, exact] of [
      [{ ...BLADE, load: 300 }, 222.6],
      [{ mat: "steel", shape: "ibeam", wide: 30, tall: 150, wall: 2, web: 1, how: "arm", length: 2000, load: 800 }, 159.4],
      [{ ...BLADE, tall: 68, load: 300 }, 153],
    ] as const) {
      const r = run("beam", i);
      expect(r.ok).toBe(false);
      expect(r.says).toMatch(/^It's so tall and thin that it rolls over sideways at/);
      expect(r.margin).toBeLessThan(exact / 3 / i.load);
      expect(r.margin).toBeGreaterThan((0.7 * exact) / 3 / i.load);
    }
    const cure = run("beam", { ...BLADE, tall: 40, load: 300 });
    expect(cure.ok).toBe(false);
    for (const f of cure.fixes!) if (f.change.tall) expect(f.margin).toBeLessThan(1);
    // The edge: a third of 222.6 N is 74.
    expect(run("beam", { ...BLADE, load: 60 }).ok).toBe(true);
    expect(run("beam", { ...BLADE, load: 75 }).says).toMatch(/rolls over sideways/);
    // Three times as wide it's 27 times as hard to roll: 4.013 √(EI × GJ)/L² is 6,000 N. Then it's only as strong as it's thick.
    expect(run("beam", { ...BLADE, wide: 9, load: 300 }).ok).toBe(true);
    // One that lies flat or is as wide as it's tall can't roll, and says nothing about it.
    for (const i of [
      { wide: 100, tall: 8 },
      { wide: 20, tall: 20 },
    ])
      expect(all(run("beam", { ...BLADE, ...i, load: 20 }))).not.toMatch(/roll/i);
    // One on its edge that only rests can simply fall over, so its ends have to be blocked.
    expect(run("beam", { mat: "pine", shape: "bar", wide: 38, tall: 140, how: "shelf", length: 2000, spread: 800 }).says).toMatch(/Block it on both sides at both ends so that it can't fall over\./);
  });
});

describe("thin walls", () => {
  it("crinkle in a leg (A10)", () => {
    expect(asks("column", { mat: "steel", shape: "box", wide: 100, wall: 0.3, length: 500, load: 5000 })).toMatch(/also needs tall/);
    // 4π²E/12(1 − ν²) × (0.3/99.4)² is 6.92 MPa, and on 119.6 mm² that's 827 N.
    const box = { mat: "steel", shape: "box", wide: 100, tall: 100, wall: 0.3, length: 500 } as const;
    const area = 100 ** 2 - 99.4 ** 2;
    const at = plate(4, 210000, 0.3, 0.3, 99.4);
    expect(at).toBeCloseTo(6.916, 3);
    expect(at * area).toBeCloseTo(827.4, 1);
    const steel = column({ ...box, load: 5000 });
    expect(steel.ok).toBe(false);
    expect(steel.n.crinkles).toBeCloseTo(at, 6);
    expect(steel.says).toMatch(/^The wall is thin enough to crinkle like a can at 6\.92 MPa/);
    // Two thirds of 827 N is 552. A millimetre off centre, which is what's taken, adds 1 × 50/k² = 3%, so the edge is at 535.
    expect(run("column", { ...box, load: 530 }).ok).toBe(true);
    expect(run("column", { ...box, load: 540 }).ok).toBe(false);
    // The printed I-beam: 0.43 for a flange that's held along one side, (60 − 0.4)/2 = 29.8 mm of it. PLA has a twelfth of its stiffness left after ten years.
    const ibeam = { mat: "pla", shape: "ibeam", wide: 60, tall: 40, wall: 0.4, length: 400, load: 225.3, ends: "pins" } as const;
    expect(column({ ...ibeam, steady: false }).n.crinkles).toBeCloseTo(plate(0.43, 2680, 0.36, 0.4, 29.8), 6);
    for (const steady of [undefined, "no"]) expect(run("column", { ...ibeam, ...(steady ? { steady } : {}) }).ok, String(steady)).toBe(false);
    // The printed box, and the wider one that was offered as its cure, which is weaker still.
    const print = { mat: "pla", shape: "box", wide: 40, tall: 40, wall: 0.24, length: 300, load: 533 } as const;
    const wider = column({ ...print, wide: 63 });
    expect(column({ ...print, steady: false }).n.crinkles).toBeCloseTo(plate(4, 2680, 0.36, 0.24, 39.52), 6);
    expect(wider.ok).toBe(false);
    expect(wider.margin).toBeLessThan(column(print).margin);
    for (const f of column(print).fixes!) if (f.change.wide) expect(f.margin).toBeLessThan(1);
    // Thick enough, it holds: a 100 mm steel box with a 3 mm wall has 1,164 mm² and crinkles past its yield.
    expect(run("column", { ...box, wall: 3, load: 5000 }).ok).toBe(true);
  });
  it("crinkle on the squeezed side of a beam (A11)", () => {
    // The steel box crinkles at 6.92 MPa, and 54.8 N on the tip gives it that. The aluminium one at 10.1 MPa and 84.9 N. Both were called safe with over a thousand.
    for (const [mat, e, wide, wall, load, tip] of [
      ["steel", 210000, 100, 0.3, 1080, 54.83],
      ["al", 70000, 80, 0.5, 1170, 84.9],
    ] as const) {
      const box = { mat, shape: "box", wide, tall: wide, wall, how: "arm", length: 500 } as const;
      const i = boxed(wide, wide, wall);
      const at = plate(4, e, 0.3, wall, wide - 2 * wall);
      expect((at * i) / (wide / 2) / 500).toBeCloseTo(tip, 1);
      const r = beam({ ...box, load });
      expect(r.ok, mat).toBe(false);
      expect(r.n.crinkles, mat).toBeCloseTo(at, 6);
      expect(r.says).toMatch(/^The wall is thin enough to crinkle like a can/);
      // The edge is two thirds of that, less half its own weight.
      const edge = tip / 1.5 - (heavy(mat === "steel" ? 7850 : 2700, wide ** 2 - (wide - 2 * wall) ** 2) * 500) / 2;
      expect(run("beam", { ...box, load: 0.98 * edge }).ok, mat).toBe(true);
      expect(run("beam", { ...box, load: 1.02 * edge }).ok, mat).toBe(false);
      expect(run("beam", { ...box, wall: 2, load }).ok, mat).toBe(true);
    }
    // The printed one gives way at about 42 N with effective widths, and had 41.6. It crinkles at 0.46 MPa, a fourteenth of what it had.
    const print = { mat: "pla", shape: "box", wide: 60, tall: 60, wall: 0.4, how: "arm", length: 300, load: 41.6 } as const;
    expect(beam({ ...print, steady: false }).n.crinkles).toBeCloseTo(plate(4, 2680, 0.36, 0.4, 59.2), 6);
    for (const steady of [undefined, "no"]) expect(run("beam", { ...print, ...(steady ? { steady } : {}) }).ok, String(steady)).toBe(false);
  });
  it("crinkle by EN 1993-1-5's factor for the wall that's squeezed", () => {
    const steel = { mat: "steel", how: "arm", length: 400, load: 100, own: false } as const;
    // A flange sticks out from its web: 0.43. A tall thin web in bending: 23.9.
    expect(beam({ ...steel, shape: "ibeam", wide: 81, tall: 40, wall: 0.5, web: 1 }).n.crinkles).toBeCloseTo(plate(0.43, 210000, 0.3, 0.5, 40), 6);
    const deep = beam({ ...steel, shape: "ibeam", wide: 40, tall: 204, wall: 2, web: 0.3 });
    expect(deep.n.crinkles).toBeCloseTo(plate(23.9, 210000, 0.3, 0.3, 200), 0);
    expect(all(deep)).toMatch(/Crinkles at/);
    // The stem of a tee hanging down from an arm is squeezed at its free edge: 0.57 − 0.21ψ + 0.07ψ². Its flange is 2 thick and its stem 60 × 0.5, so by hand the middle is 9.2 mm below the top and the stem's top edge has −7.2/52.8 of what its tip has.
    const [flange, stem] = [40 * 2, 60 * 0.5];
    const mid = (flange * 1 + stem * 32) / (flange + stem);
    const psi = -(mid - 2) / (62 - mid);
    expect(beam({ ...steel, shape: "tee", wide: 40, tall: 62, wall: 2, web: 0.5 }).n.crinkles).toBeCloseTo(plate(0.57 - 0.21 * psi + 0.07 * psi ** 2, 210000, 0.3, 0.5, 60), 6);
    // Nobody says which way up it lies, so on a shelf the stem counts as squeezed too. With a stout stem it's the flange.
    expect(beam({ ...steel, shape: "tee", wide: 40, tall: 62, wall: 2, web: 0.5, how: "shelf" }).n.crinkles).toBeCloseTo(plate(0.57 - 0.21 * psi + 0.07 * psi ** 2, 210000, 0.3, 0.5, 60), 6);
    expect(beam({ ...steel, shape: "tee", wide: 82, tall: 30, wall: 0.4, web: 2, how: "shelf" }).n.crinkles).toBeCloseTo(plate(0.43, 210000, 0.3, 0.4, 40), 6);
  });
  it("are a print's skin too, when there's little or nothing under it", () => {
    // Nothing inside: the skin is a box's wall. 4π²E/12(1 − ν²) × (0.8/38.4)².
    const print = { mat: "pla", shape: "bar", wide: 40, tall: 40, how: "arm", length: 200, load: 5, skin: 0.8, steady: false } as const;
    expect(beam({ ...print, fill: 0 }).n.crinkles).toBeCloseTo(plate(4, 2680, 0.36, 0.8, 38.4), 6);
    // Over a soft middle it wrinkles at half of ∛(skin's E × middle's E × middle's G), Hoff and Mautner's figure from their tests. Light PLA comes 3% full, so its middle has 0.0009 of its stiffness.
    const light = beam({ ...print, mat: "lwpla", skin: 0.5, fill: 0.03 });
    expect(light.n.crinkles).toBeCloseTo(0.5 * Math.cbrt(920 * (920 * 0.0009) * ((920 * 0.0009) / (2 * 1.35))), 3);
    expect(all(light)).toMatch(/Crinkles at/);
    expect(beam({ ...print, fill: 1 }).n.crinkles).toBeUndefined();
  });
});

describe("a bar that only rests on its supports", () => {
  const plank = { mat: "pine", shape: "bar", wide: 225, tall: 38, how: "shelf", length: 1500, over: 600, may: 25 } as const;
  it("tips up when too much of it sticks out (A6)", () => {
    // Moments about the second support: 500 N × 600 mm tips it, and 600 mm of its own weight. 1,500 mm of its own weight holds it. The far end lifts with 175.7 N.
    const w = heavy(460, 225 * 38);
    const [turn, keep] = [500 * 600 + (w * 600 ** 2) / 2, (w * 1500 ** 2) / 2];
    expect((turn - keep) / 1500).toBeCloseTo(175.7, 1);
    const r = beam({ ...plank, load: 500 });
    expect(r.ok).toBe(false);
    expect(r.n.lifts).toBeCloseTo((turn - keep) / 1500, 6);
    // Held down with half as much again for what tips it and a tenth less for what holds it, as in EN 1990: 280.9 N.
    expect((1.5 * turn - 0.9 * keep) / 1500).toBeCloseTo(280.9, 1);
    expect(r.says).toMatch(/^It tips up over its second support, and the far end lifts with 176 N\. Fix that far end down so that it can hold 281 N\./);
    expect(r.fixes![0].change).toEqual({ down: "yes" });
    const bar = beam({ mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 600, over: 300, load: 200 });
    expect(bar.ok).toBe(false);
    expect(bar.n.lifts).toBeCloseTo(93.07, 2);
  });
  it("is safe once it's held down, or with little enough on it", () => {
    const held = run("beam", { ...plank, load: 500, down: "yes" });
    expect(held.ok).toBe(true);
    expect(held.says).toMatch(/That's with its far end fixed down so that it can hold 281 N\./);
    // The edge: 1.5 × (600 P + 6,943) = 0.9 × 43,390, so P is 31.8 N.
    expect(run("beam", { ...plank, load: 31 }).ok).toBe(true);
    expect(run("beam", { ...plank, load: 33 }).says).toMatch(/close to tipping up/);
    // Said to sit between the supports, the load can't tip it.
    expect(run("beam", { ...plank, load: 300, at: 750 }).ok).toBe(true);
    // One that's clamped or doesn't stick out can't tip.
    expect(all(run("beam", { ...plank, how: "fixed", load: 200 }))).not.toMatch(/tip/);
    // Spread evenly it's held by what lies between the supports. Somebody clearing that part first would tip it.
    expect(run("beam", { ...plank, spread: 400 }).says).toMatch(/With load only on the part that sticks out it can tip up/);
    expect(run("beam", { ...plank, over: 100, spread: 400 }).says).not.toMatch(/tip up/);
  });
  it("lifts off a support that would have to pull it down", () => {
    // Three supports and a load halfway along one side. Bolted down it bends 13/64 of PL, as the tables for two spans have it. Only resting, it leaves the far support, and the loaded side is a shelf of its own: 1/4 of PL. (The give in shear moves the first by three parts in ten thousand.)
    const i = { mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 1000, load: 400, at: 250, middle: true, own: false } as const;
    expect(beam({ ...i, down: true }).n.moment).toBeCloseTo((13 / 64) * 400 * 0.5, 1);
    expect(beam(i).n.moment).toBeCloseTo((1 / 4) * 400 * 0.5, 3);
  });
});

describe("a print", () => {
  it("isn't solid unless somebody says so (A5, W27)", () => {
    const said = /printed with a skin of 1\.2 mm and a fifth of the middle filled, because you didn't say\./;
    // 1.2 mm of skin round a fifth full, which is as stiff as a twenty-fifth: (50 × 20³ − 0.96 × 47.6 × 17.6³)/12 = 12,573 mm⁴ where solid has 33,333.
    const arm = { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "arm", length: 150, load: 100 } as const;
    const r = beam(arm);
    expect(r.n.i).toBeCloseTo(boxed(50, 20, 1.2, 0.2), 6);
    expect(boxed(50, 20, 1.2, 0.2)).toBeCloseTo(12573, 0);
    expect(r.says).toMatch(said);
    expect(r.ok).toBe(false);
    // Even with a load that comes off again it bends PL³/3EI = 3.3 mm of 1.5, and more for the give in shear.
    const brief = beam({ ...arm, steady: false });
    expect(brief.n.bendOnly).toBeGreaterThan((100 * 150 ** 3) / (3 * 2680 * 12573));
    expect(brief.margin).toBeLessThan(0.45);
    expect(brief.margin).toBeGreaterThan(0.38);
    // The leg: the same skin round 20 × 20 is 5,657 mm⁴. With PETG's 1,810 MPa that's 632 N for a short while, and a third of it is the most.
    const leg = { mat: "petg", shape: "bar", wide: 20, tall: 20, length: 400, load: 400 } as const;
    expect(column({ ...leg, steady: false }).n.holds).toBeCloseTo((PI ** 2 * 1810 * boxed(20, 20, 1.2, 0.2)) / 400 ** 2, 0);
    for (const i of [leg, { ...leg, steady: "no" }, { ...leg, skin: 0.8, fill: 0.15 }]) expect(run("column", i).ok).toBe(false);
    expect(run("column", leg).says).toMatch(said);
    // How full it is used to be dropped when the skin wasn't given.
    const shelf = { mat: "pla", shape: "bar", wide: 30, tall: 20, length: 300, load: 100, how: "shelf", fill: 0.15 } as const;
    expect(run("beam", shelf).ok).toBe(false);
    expect(run("beam", shelf).says).toMatch(/That's with a skin of 1\.2 mm, because you didn't say\./);
    expect(run("beam", shelf).margin).toBe(run("beam", { ...shelf, skin: 1.2 }).margin);
    expect(run("beam", { ...shelf, skin: 1.2 }).says).not.toMatch(/you didn't say/);
    expect(beam({ ...shelf, steady: false }).margin).toBeCloseTo(0.526, 1);
  });
  it("is solid when it's said to be, or when there's no room for anything but skin", () => {
    const arm = { mat: "petg", shape: "bar", wide: 30, tall: 20, how: "arm", length: 60, load: 20 } as const;
    expect(beam({ ...arm, fill: 1 }).n.i).toBeCloseTo((30 * 20 ** 3) / 12, 6);
    expect(run("beam", { ...arm, fill: 100 }).says).not.toMatch(/skin/);
    const thin = beam({ ...arm, tall: 2.4 });
    expect(thin.n.i).toBeCloseTo((30 * 2.4 ** 3) / 12, 6);
    expect(thin.says).not.toMatch(/skin/);
    // Resin is cast solid by light, and wood and metal grow or come solid.
    for (const mat of ["resintough", "pine", "al"]) expect(all(run("beam", { ...arm, mat })), mat).not.toMatch(/skin/);
    // An ordinary bracket still holds a couple of kilos.
    expect(run("beam", { ...arm, tall: 30 }).ok).toBe(true);
    // A printed tube has to say how thick its wall is, as any tube does.
    expect(asks("beam", { mat: "pla", shape: "tube", wide: 20, how: "arm", length: 60, load: 2 })).toMatch(/also needs wall/);
  });
});

describe("a load that stays", () => {
  it("weighs on plastic for years (A2)", () => {
    // The shelf bends WL/8 = 13,313 N·mm and its own weight. On 12,573 mm⁴ that's 10.6 MPa, where PLA may have 1.3 for good, and it keeps a twelfth of its stiffness for ten years.
    const shelf = { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "shelf", length: 300, spread: 355 } as const;
    const r = beam(shelf);
    expect(r.ok).toBe(false);
    expect(r.n.stress).toBeCloseTo((((355 * 300) / 8) * 10) / 12573, 0);
    expect(r.n.sag).toBeGreaterThan((11.9 * 5 * 355 * 300 ** 3) / (384 * 2680 * 12573));
    expect(all(r)).toMatch(/may have 1\.3 for good/);
    // Solid, and for a load that comes off again, it holds 300 N. With 355 it bends 1.40 mm, and its own 3.6 N adds 0.17 in ten years, so the 5% it had to spare is gone.
    expect(run("beam", { ...shelf, fill: 1, steady: "no", spread: 300 }).ok).toBe(true);
    expect(run("beam", { ...shelf, fill: 1, steady: "no" }).margin).toBeCloseTo(1.5 / 1.59, 1);
    // Loaded for good it doesn't: 3.4 MPa of 1.3.
    const solid = run("beam", { ...shelf, fill: 1, spread: 300 });
    expect(solid.ok).toBe(false);
    expect(solid.says).toMatch(/That's with a load that stays on\. If it comes off again \(steady: no\), it holds\./);
    // PETG with a tenth of that on it is fine for good.
    expect(run("beam", { ...shelf, mat: "petg", tall: 30, spread: 30 }).ok).toBe(true);
  });
  it("bows a printed leg out years later (A26)", () => {
    // PLA has 2,680 MPa at first and 224 after ten years. π²EI/L² with 5,657 mm⁴ and 600 mm is then 34.8 N. Even solid it's 82, and it was told 160 was half of what it could take.
    const leg = { mat: "pla", shape: "bar", wide: 20, tall: 20, length: 600 } as const;
    const r = column({ ...leg, load: 160 });
    expect(r.ok).toBe(false);
    expect(r.n.holds).toBeCloseTo((PI ** 2 * (2680 / 11.94) * boxed(20, 20, 1.2, 0.2)) / 600 ** 2, 0);
    expect(column({ ...leg, fill: 1, load: 160 }).n.holds).toBeCloseTo((PI ** 2 * (2680 / 11.94) * (20 ** 4 / 12)) / 600 ** 2, 0);
    expect(run("column", { ...leg, load: 160, fill: 1 }).ok).toBe(false);
    expect(all(r)).not.toMatch(/halve/);
    // Solid and for a short while it's 980 N, and a third of that is 327. Its own 2.9 N never lets up, so 11.94 times 0.53 of it comes off: 308.
    expect((PI ** 2 * 2680 * (20 ** 4 / 12)) / 600 ** 2 / 3 - 11.94 * itself(1240, 400, 600)).toBeCloseTo(308, 0);
    expect(run("column", { ...leg, fill: 1, steady: "no", load: 304 }).ok).toBe(true);
    expect(run("column", { ...leg, fill: 1, steady: "no", load: 312 }).ok).toBe(false);
    // The edge for an ordinary print is a third of 34.8 N, less 0.53 of the 1.1 N it weighs: 11 N.
    expect(run("column", { ...leg, load: 10.9 }).ok).toBe(true);
    expect(run("column", { ...leg, load: 11.1 }).ok).toBe(false);
  });
  it("is said for wood, which sags on under it, and never for steel", () => {
    // Pine may have 5.74 MPa for a while and 4.79 for good, and sags 1.4 times as far. 480 N on this shelf is right between the two.
    const shelf = { ...PINE, tall: 18, spread: 400 };
    expect(run("beam", shelf).ok).toBe(true);
    expect(run("beam", shelf).says).toMatch(/That's with a load that lets up\. If it never does \(steady: yes\) it isn't enough\./);
    expect(run("beam", { ...shelf, steady: "yes" }).ok).toBe(false);
    expect(run("beam", { ...shelf, spread: 200 }).says).not.toMatch(/never does/);
    const steel = { mat: "steel", shape: "bar", wide: 200, tall: 6, how: "shelf", length: 900, spread: 400 } as const;
    expect(run("beam", { ...steel, steady: "yes" }).margin).toBe(run("beam", steel).margin);
  });
  it("is always there as its own weight, whatever else comes and goes", () => {
    // A long solid PLA shelf with nothing to speak of on it. Its own weight, 0.0122 N for each mm, sags it 5wL⁴/384EI at first and twelve times that in the end.
    const long = { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "shelf", length: 1200, load: 0.001, fill: 1, steady: false } as const;
    const first = (5 * heavy(1240, 1000) * 1200 ** 4) / ((384 * 2680 * (50 * 20 ** 3)) / 12);
    expect(beam(long).n.sag / first).toBeGreaterThan(11.5);
    expect(beam({ ...long, own: false }).n.sag).toBeLessThan(0.01);
  });
});

describe("wood pushed or bent across its grain", () => {
  it("has next to no stiffness (A12)", () => {
    // The Wood Handbook's table 5-1 has 3 to 8% of the stiffness across as along. At 3% π²EI/L² is 245 N. EN 338, from memory, has 0.23 GPa for it, and that gives 194.
    const leg = { mat: "pine", shape: "bar", wide: 45, tall: 45, length: 2000 } as const;
    const across = column({ ...leg, load: 1500, way: "across" });
    expect(across.ok).toBe(false);
    expect(across.n.holds).toBeCloseTo((PI ** 2 * 9700 * 0.03 * (45 ** 4 / 12)) / 2000 ** 2, 0);
    expect(run("column", { ...leg, load: 85, way: "across" }).ok).toBe(false);
    expect(run("column", { ...leg, load: 40, way: "across" }).ok).toBe(true);
    // Along it nothing changed: 8,180 N, and it says that across isn't enough.
    expect(run("column", { ...leg, load: 1500 }).says).toMatch(/^It would bow out at 8,180 N.*If it runs across \(way: across\) it isn't enough\./);
    // A shelf cut across the board sags about thirty times as far.
    const shelf = { mat: "pine", shape: "bar", wide: 200, tall: 18, how: "shelf", length: 300, load: 10 } as const;
    expect(beam({ ...shelf, way: "across" }).n.bendOnly / beam(shelf).n.bendOnly).toBeCloseTo(1 / 0.03, 0);
    // Balsa has half of even that. Metal has no grain.
    expect(beam({ ...shelf, mat: "balsa", way: "across" }).n.bendOnly / beam({ ...shelf, mat: "balsa" }).n.bendOnly).toBeCloseTo(1 / 0.015, 0);
    expect(beam({ ...shelf, mat: "steel", way: "across" }).n.sag).toBe(beam({ ...shelf, mat: "steel" }).n.sag);
  });
  it("is crushed at an eighth of what it takes along it", () => {
    // EN 338 gives C18 timber 18 MPa along the grain and 2.2 across, 0.12 of it. A cube of pine has 45² mm² either way.
    const cube = { mat: "pine", shape: "bar", wide: 45, tall: 45, length: 45, load: 100, off: 0 } as const;
    expect(column({ ...cube, way: "across" }).n.holds / column(cube).n.holds).toBeCloseTo(0.12, 2);
  });
});

describe("a leg", () => {
  it("bends the way it's weakest, from the edge on that side (A34, AW1, AW2)", () => {
    // The secant formula by hand: P/A × (1 + off × edge / k² × sec(L/2 × √(P/EI))), with the weak side's edge, half its width.
    const secant = (p: number, area: number, i: number, edge: number, off: number, long: number) => (p / area) * (1 + (off * edge * area) / i / Math.cos((long / 2) * Math.sqrt(p / (210000 * i))));
    // 5 × 40 mm, 1 mm off centre: 7.54 MPa, where it used to say 39.3. Its own weight makes that 7.6. The same bar turned round is the same bar.
    const flat = { mat: "steel", shape: "bar", length: 500, load: 600 } as const;
    const seven = secant(600 + itself(7850, 200, 500), 200, (40 * 5 ** 3) / 12, 2.5, 1, 500);
    expect(secant(600, 200, (40 * 5 ** 3) / 12, 2.5, 1, 500)).toBeCloseTo(7.538, 3);
    expect(seven).toBeCloseTo(7.6, 2);
    expect(column({ ...flat, wide: 5, tall: 40 }).n.stress).toBeCloseTo(seven, 2);
    expect(column({ ...flat, wide: 40, tall: 5 }).n.stress).toBeCloseTo(seven, 2);
    expect(run("column", { ...flat, wide: 5, tall: 40 }).ok).toBe(true);
    // The tall I-beam: 72.7 MPa, where it used to say 295. It still fails, because it bows out at 5,544 N and has 3,000.
    const side = (2 * 2 * 20 ** 3 + 96 * 1 ** 3) / 12;
    const tall = column({ mat: "steel", shape: "ibeam", wide: 20, tall: 100, wall: 2, web: 1, length: 1000, load: 3000 });
    expect(secant(3000, 176, side, 10, 2, 1000)).toBeCloseTo(72.65, 2);
    expect(tall.n.stress).toBeCloseTo(secant(3000 + itself(7850, 176, 1000), 176, side, 10, 2, 1000), 1);
    expect(tall.margin).toBeCloseTo((PI ** 2 * 210000 * side) / 1000 ** 2 / 3 / (3000 + itself(7850, 176, 1000)), 3);
    // The small I-beam, 4 mm off centre. Its weak side's edge is 5 mm out, not 4, and that makes 186 MPa of 157.
    const small = (2 * 0.64 * 10 ** 3 + 6.72 * 0.64 ** 3) / 12;
    const off = column({ mat: "steel", shape: "ibeam", wide: 10, tall: 8, wall: 0.64, length: 320, load: 566.6, off: 4 });
    expect(secant(566.6, 2 * 6.4 + 6.72 * 0.64, small, 5, 4, 320)).toBeCloseTo(186.06, 2);
    expect(Math.abs(off.n.stress - 186.06)).toBeLessThan(0.3);
    expect(off.ok).toBe(false);
    expect(run("column", { mat: "steel", shape: "ibeam", wide: 10, tall: 8, wall: 0.64, length: 320, load: 566.6, off: 2 }).ok).toBe(true);
    // Whichever way round a bar is described, it's the same.
    for (const [a, b, load, o] of [
      [10, 25, 900, 3],
      [6, 60, 200, 8],
      [30, 32, 9000, 12],
    ])
      expect(column({ mat: "al", shape: "bar", wide: a, tall: b, length: 400, load, off: o }).margin).toBeCloseTo(column({ mat: "al", shape: "bar", wide: b, tall: a, length: 400, load, off: o }).margin, 9);
  });
  it("can twist as it bows, when it's an open shape", () => {
    // Tampere University, Stability of structures, exercise 6: a tee clamped at both ends, legs b = 10t. P = λGJ/r², λ = 5/7 (1 + α)(1 − √(1 − 14α/5(1 + α)²)), α = 125/6 π²(b/L)² for ν = 0, and (1 + ν) times that otherwise. Their legs are lines, so ours are measured to the middle of the flange.
    const [b, t] = [50, 5];
    for (const long of [400, 800, 1600, 3000]) {
      const alpha = (125 / 6) * PI ** 2 * sq(b / long) * 1.3;
      const lambda = (5 / 7) * (1 + alpha) * (1 - Math.sqrt(1 - (14 * alpha) / (5 * sq(1 + alpha))));
      const known = (lambda * (210000 / 2.6) * ((2 * b * t ** 3) / 3)) / ((5 * b * b) / 24);
      expect(column({ mat: "steel", shape: "tee", wide: b, tall: b + t / 2, wall: t, length: long, load: 1000, c: 4 }).n.twists / known, String(long)).toBeCloseTo(1, 1);
    }
  });
  it("says when it's free to sway that it isn't enough (W9)", () => {
    // π²EI/L² of a 12 mm rod a metre long is 2,110 N, and a quarter of that with its top free.
    const rod = { mat: "steel", shape: "rod", wide: 12, length: 1000, load: 600 } as const;
    const pins = run("column", rod);
    expect(pins.ok).toBe(true);
    expect(pins.says).toMatch(/both ends pinned so they can't sway\. Free at the top \(ends: flagpole\) it isn't enough\./);
    expect(run("column", { ...rod, ends: "flagpole" }).margin).toBeCloseTo((PI ** 2 * 210000 * ((PI * 12 ** 4) / 64)) / 1000 ** 2 / 4 / 3 / (600 + itself(7850, 36 * PI, 1000, true)), 3);
  });
  it("counts its own weight, which bows a tall thin pole over by itself", () => {
    // Greenhill, 1881: a pole stands until its weight for each mm is 7.837 EI/L³. A 3 mm steel rod gets to 2.29 m. It used to be told that 3 m of it could carry seven times what was on it.
    const rod = { mat: "steel", shape: "rod", wide: 3, ends: "flagpole" } as const;
    const tallest = Math.cbrt((7.8373 * 210000 * ((PI * 3 ** 4) / 64)) / heavy(7850, (PI * 9) / 4));
    expect(tallest).toBeCloseTo(2291, 0);
    expect(run("column", { ...rod, length: 3000, load: 0.01 }).ok).toBe(false);
    expect(run("column", { ...rod, length: 3000, load: 0.01 }).says).toMatch(/Its own weight alone is too much for it\./);
    // With nothing on it, its safety right there is a third of the three it needs. Between two pins it's 18.57 EI/L³.
    expect(run("column", { ...rod, length: tallest, load: 0 }).margin).toBeCloseTo(1 / 3, 3);
    const pinned = Math.cbrt((18.569 * 210000 * ((PI * 3 ** 4) / 64)) / heavy(7850, (PI * 9) / 4));
    expect(run("column", { ...rod, ends: "pins", length: pinned, load: 0 }).margin).toBeCloseTo(1 / 3, 3);
    // Three times in hand needs a height ∛3 times less.
    expect(run("column", { ...rod, length: 0.99 * (tallest / Math.cbrt(3)), load: 0 }).ok).toBe(true);
    expect(run("column", { ...rod, length: 1.01 * (tallest / Math.cbrt(3)), load: 0 }).ok).toBe(false);
    // A 4 m mast of 10 × 1 mm aluminium tube bows out at 3.13 N and weighs 2.99 N. A third of the one less 0.315 of the other leaves 0.1 N, and it used to be allowed 1.04.
    const mast = { mat: "al", shape: "tube", wide: 10, wall: 1, length: 4000, ends: "flagpole" } as const;
    const most = (PI ** 2 * 70000 * ((PI * (10 ** 4 - 8 ** 4)) / 64)) / 4 / 4000 ** 2 / 3 - itself(2700, 9 * PI, 4000, true);
    expect(most).toBeCloseTo(0.1, 2);
    expect(run("column", { ...mast, load: 0.95 * most }).ok).toBe(true);
    expect(run("column", { ...mast, load: 1.05 * most }).ok).toBe(false);
    expect(run("column", { ...mast, load: 1 }).says).toMatch(/0\.1 is the most to put on it besides its own weight, and it has 1\./);
    // Printed, it leans further over every year under its own weight, even when the load comes and goes.
    const thin = { mat: "pla", shape: "rod", wide: 10, fill: 1, length: 1000, ends: "flagpole", load: 0.05 } as const;
    expect((PI ** 2 * 2680 * ((PI * 10 ** 4) / 64)) / 4 / 1000 ** 2 / 3).toBeLessThan(11.94 * itself(1240, 25 * PI, 1000, true));
    expect(run("column", { ...thin, steady: "no" }).ok).toBe(false);
    expect(run("column", { ...thin, length: 500 }).ok).toBe(true);
  });
  it("is as strong across a metal as along it, which has no grain", () => {
    // EN 10025-2 asks 235 MPa of S235 whichever way the plate was rolled. It used to be told that its steel leg wouldn't do across the grain.
    const leg = { mat: "steel", shape: "bar", wide: 30, tall: 30, length: 300, load: 65000 } as const;
    expect(run("column", { ...leg, way: "across" }).margin).toBe(run("column", leg).margin);
    expect(run("column", leg).ok).toBe(true);
    expect(run("column", leg).says).not.toMatch(/grain/);
  });
});

describe("an OK that leans on something", () => {
  it("says so when it's only enough with its ends clamped", () => {
    // Clamped at both ends 1,000 N in the middle bends it PL/8, and resting PL/4, over 200 × 18²/6 = 10,800 mm³. For 900 mm that's 10 or 21 MPa, both fine for steel, but it sags 4 times as far when it only rests: PL³/48EI is 0.74 mm of 0.5.
    const bar = { mat: "steel", shape: "bar", wide: 200, tall: 18, how: "fixed", length: 900, load: 1000, may: 0.5 } as const;
    const r = run("beam", bar);
    expect(r.ok).toBe(true);
    expect(r.says).toMatch(/That's with both ends clamped too firmly to tilt\. Screwed to a bracket or just resting \(how: shelf\) it isn't enough\./);
    expect(run("beam", { ...bar, how: "shelf" }).ok).toBe(false);
    expect(run("beam", { ...bar, load: 300 }).says).not.toMatch(/clamped/);
  });
  it("says so when a board would be too weak lying flat", () => {
    // 1,000 N on 600 mm of 18 × 100 pine: 5 MPa on its edge, 28 lying flat, where it may have 5.74.
    const board = { mat: "pine", shape: "bar", wide: 18, tall: 100, how: "shelf", length: 600, load: 1000 } as const;
    expect(run("beam", board).ok).toBe(true);
    expect(run("beam", board).says).toMatch(/That's with it standing on its 18 mm edge\. Lying flat \(wide: 100, tall: 18\) it isn't enough\./);
    expect(run("beam", { ...board, wide: 100, tall: 18 }).ok).toBe(false);
    expect(run("beam", { ...board, load: 100 }).says).not.toMatch(/edge/);
  });
  it("says so when a leg would give with the load over its edge", () => {
    // 3,500 N on a 30 × 30 mm pine leg is 3.9 MPa over its middle. Over its edge it's at least 1 + 15 × 15/75 = 4 times as much, 15.6 of the 10 it may have.
    const leg = { mat: "pine", shape: "bar", wide: 30, tall: 30, length: 200, load: 3500 } as const;
    expect(run("column", leg).ok).toBe(true);
    expect(run("column", leg).says).toMatch(/That's with the load over its middle\. Over its edge \(off: 15\) it isn't enough\./);
    expect(run("column", { ...leg, off: 15 }).ok).toBe(false);
    expect(run("column", { ...leg, load: 500 }).says).not.toMatch(/edge/);
    expect(run("column", { ...leg, off: 1 }).says).not.toMatch(/Over its edge/);
  });
  it("says so when it would give with the load off towards a corner", () => {
    // 33,000 N on a 30 × 30 mm steel leg, 15 mm off centre: 36.7 MPa × (1 + 15 × 15/75) is 147 of the 157 it may have. Towards a corner both ways bend it, each by off/√2, and at the corner that adds up to √2 times as much: 192.
    const leg = { mat: "steel", shape: "bar", wide: 30, tall: 30, length: 300, off: 15 } as const;
    expect(run("column", { ...leg, load: 33000 }).ok).toBe(true);
    expect(run("column", { ...leg, load: 33000 }).says).toMatch(/That's with the load off towards one side\. Off towards a corner it isn't enough\./);
    expect((26000 / 900) * (1 + Math.SQRT2 * 3)).toBeLessThan(235 / 1.5);
    expect(run("column", { ...leg, load: 26000 }).says).not.toMatch(/corner/);
    expect(run("column", { mat: "steel", shape: "rod", wide: 30, length: 300, off: 15, load: 21000 }).says).not.toMatch(/corner/);
  });
  it("says so when a printed part would give in the sun", () => {
    // PLA goes soft at 54 °C and PETG at about 70, so what holds for years in a room sags away in a warm car. Steel doesn't notice.
    const shelf = { shape: "bar", wide: 50, tall: 20, how: "shelf", length: 300, fill: 1 } as const;
    for (const [mat, load] of [
      ["pla", 10],
      ["petg", 25],
    ] as const) {
      const r = run("beam", { ...shelf, mat, load });
      expect(r.ok, mat).toBe(true);
      expect(r.says, mat).toMatch(/That's with it no warmer than a room\. In the sun or a warm car \(temp: 45\) it isn't enough\./);
      expect(run("beam", { ...shelf, mat, load, temp: 45 }).ok, mat).toBe(false);
      expect(run("beam", { ...shelf, mat, load, temp: 21 }).says, mat).not.toMatch(/warm car/);
    }
    expect(run("column", { mat: "pla", shape: "rod", wide: 20, fill: 1, length: 300, load: 40 }).says).toMatch(/In the sun or a warm car \(temp: 45\) it isn't enough\./);
    for (const mat of ["steel", "al"]) expect(run("beam", { ...shelf, mat, load: 900, may: 50 }).says, mat).not.toMatch(/warm car/);
  });
  it("says what it took for the web of an I-beam", () => {
    const beamed = { mat: "steel", shape: "ibeam", wide: 40, tall: 60, wall: 3, how: "shelf", length: 800, load: 500 } as const;
    expect(run("beam", beamed).says).toMatch(/Its web is taken as 3 mm thick, like its flange, because you didn't say \(web\)\./);
    expect(run("beam", { ...beamed, web: 2 }).says).not.toMatch(/web/);
    expect(run("column", { mat: "steel", shape: "tee", wide: 40, tall: 40, wall: 3, length: 500, load: 500 }).says).toMatch(/Its stem is taken as 3 mm thick/);
  });
});

describe("what's offered as a cure", () => {
  // Numbers that look random but come out the same each time.
  const dice = (seed: number) => {
    let s = seed;
    return (a: number, b: number) => {
      s = (s * 48271) % 2147483647;
      return a + ((b - a) * s) / 2147483647;
    };
  };
  const E: Record<string, [number, number, number, number]> = { steel: [210000, 210000 / 2.6, 141, 7850], al: [70000, 70000 / 2.6, 144, 2700], pine: [9700, 9700 / 16, 5.74, 460] };
  type Made = { mat: string; shape: string; wide: number; tall: number; wall?: number; how: string; length: number; load: number };
  /** My own sums on a bar or a box with one load at its worst: strong enough, never past half of what rolls it, and no wall crinkling. What isn't right comes back. */
  const wrong = (i: Made) => {
    const known = E[i.mat];
    if (!known) return "";
    const [e, g, ok, rho] = known;
    const { wide: b, tall: h, wall: t = 0, length: l } = i;
    const box = i.shape === "box";
    const up = box ? boxed(b, h, t) : (b * h ** 3) / 12;
    const side = box ? boxed(h, b, t) : (h * b ** 3) / 12;
    const area = b * h - (box ? (b - 2 * t) * (h - 2 * t) : 0);
    const own = heavy(rho, area);
    const stress = ((i.how === "arm" ? i.load * l + (own * l * l) / 2 : (i.load * l) / 4 + (own * l * l) / 8) * h) / 2 / up;
    const j = box ? (2 * t * sq((b - t) * (h - t))) / (b + h - 2 * t) : twist(b, h);
    const roll = ((i.how === "arm" ? 4.0126 : 16.936) * Math.sqrt(e * side * g * j)) / l ** 2;
    if (stress > ok * 1.001) return `${stress.toFixed(1)} MPa of ${ok}`;
    if (side < up && i.load > roll / 2) return `rolls over at ${roll.toFixed(0)} N and has ${i.load}`;
    if (box && i.mat !== "pine" && stress > plate(4, e, 0.3, t, b - 2 * t)) return `crinkles at ${plate(4, e, 0.3, t, b - 2 * t).toFixed(1)} MPa and has ${stress.toFixed(1)}`;
    return "";
  };
  it("really cures a beam, and makes nothing else worse", () => {
    const roll = dice(5);
    const [bad, seen]: [string[], { ok: number; cures: number }] = [[], { ok: 0, cures: 0 }];
    for (let n = 0; n < 90; n++) {
      const mat = ["steel", "al", "pine"][n % 3];
      const how = n % 2 ? "arm" : "shelf";
      const shape = n % 5 < 2 && mat !== "pine" ? "box" : "bar";
      const tall = Math.round(roll(15, 120));
      const wide = shape === "box" ? Math.round(roll(20, 90)) : Math.max(1.5, Math.round(tall * roll(0.03, 0.6)));
      const wall = Math.round(Math.max(0.3, (Math.min(wide, tall) / 2) * roll(0.01, 0.4)) * 10) / 10;
      const length = Math.round(roll(300, 1800));
      const up = shape === "box" ? boxed(wide, tall, wall) : (wide * tall ** 3) / 12;
      // Around what its strength alone would let it carry, because that's where something else can go unseen.
      const load = Math.round((((E[mat][2] * up * 2) / tall / length) * (how === "arm" ? 1 : 4) * roll(0.02, 1.6) + 1) * 10) / 10;
      const i: Made = { mat, shape, wide, tall, ...(shape === "box" ? { wall } : {}), how, length, load };
      const r = run("beam", i);
      if (r.ok) {
        seen.ok++;
        if (wrong(i)) bad.push(`${JSON.stringify(i)} is called safe: ${wrong(i)}`);
      }
      for (const f of r.fixes ?? []) {
        const again = run("beam", { ...i, ...f.change });
        if (Math.abs(again.margin - f.margin) > 1e-9 * Math.max(1, f.margin)) bad.push(`${JSON.stringify(i)}: ${f.says} promised ${f.margin} and gives ${again.margin}`);
        if (f.margin < 1) expect(f.says).toMatch(/isn't enough by itself/);
        if (f.margin < 1 || f.change.middle) continue;
        seen.cures++;
        const cured = { ...i, ...f.change } as Made;
        if (wrong(cured)) bad.push(`${JSON.stringify(i)}: ${f.says} still ${wrong(cured)}`);
      }
    }
    expect(bad).toEqual([]);
    expect(seen.ok).toBeGreaterThan(15);
    expect(seen.cures).toBeGreaterThan(60);
  }, 60000);
  it("really cures a leg too", () => {
    // Winter's effective width, as in EN 1993-1-5, 4.4: a wall that crinkles early carries on with only part of its width.
    const gives = (i: Made) => {
      const known = E[i.mat];
      if (!known) return Number.POSITIVE_INFINITY;
      const [e] = known;
      const yields = i.mat === "steel" ? 235 : 255;
      const { wide: b, tall: h, wall: t = 0 } = i;
      const part = (c: number) => {
        const slim = Math.sqrt(yields / plate(4, e, 0.3, t, c));
        return slim <= 0.673 ? 1 : (slim - 0.22) / slim ** 2;
      };
      const area = 2 * t * (b * part(b - 2 * t) + (h - 2 * t) * part(h - 2 * t));
      return Math.min(area * yields, (PI ** 2 * e * Math.min(boxed(b, h, t), boxed(h, b, t))) / i.length ** 2);
    };
    const roll = dice(9);
    const [bad, seen]: [string[], { ok: number; cures: number }] = [[], { ok: 0, cures: 0 }];
    for (let n = 0; n < 80; n++) {
      const mat = n % 2 ? "steel" : "al";
      const [wide, tall] = [Math.round(roll(20, 120)), Math.round(roll(20, 120))];
      const wall = Math.round(Math.max(0.2, (Math.min(wide, tall) / 2) * roll(0.005, 0.12)) * 10) / 10;
      const i: Made = { mat, shape: "box", wide, tall, wall, how: "", length: Math.round(roll(200, 2500)), load: 0 };
      i.load = Math.round(gives(i) * roll(0.05, 1.5));
      const { how: _, ...given } = i;
      const r = run("column", given);
      if (r.ok) {
        seen.ok++;
        if (i.load > 0.85 * gives(i)) bad.push(`${JSON.stringify(i)} is called safe, and gives way at ${gives(i).toFixed(0)}`);
      }
      for (const f of r.fixes ?? []) {
        const again = run("column", { ...given, ...f.change });
        if (Math.abs(again.margin - f.margin) > 1e-9 * Math.max(1, f.margin)) bad.push(`${JSON.stringify(i)}: ${f.says} promised ${f.margin} and gives ${again.margin}`);
        if (f.margin < 1) continue;
        seen.cures++;
        const cured = { ...i, ...f.change } as Made;
        if (cured.load > 0.85 * gives(cured)) bad.push(`${JSON.stringify(i)}: ${f.says} still gives way at ${gives(cured).toFixed(0)}`);
      }
    }
    expect(bad).toEqual([]);
    expect(seen.ok).toBeGreaterThan(8);
    expect(seen.cures).toBeGreaterThan(60);
  }, 60000);
  it("holds for every find here, put back and run again", () => {
    const finds: [string, Inputs][] = [
      ["beam", { ...PINE, tall: 18, spread: 1000 }],
      ["column", { mat: "steel", shape: "bar", wide: 40, tall: 5, length: 500, load: 5000 }],
      ["beam", { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "shelf", length: 300, spread: 355 }],
      ["beam", { mat: "pla", shape: "bar", wide: 50, tall: 20, how: "arm", length: 150, load: 100 }],
      ["column", { mat: "petg", shape: "bar", wide: 20, tall: 20, length: 400, load: 400 }],
      ["beam", { mat: "pine", shape: "bar", wide: 225, tall: 38, how: "shelf", length: 1500, over: 600, load: 500, may: 25 }],
      ["beam", { mat: "steel", shape: "bar", wide: 20, tall: 20, how: "shelf", length: 600, over: 300, load: 200 }],
      ["beam", { ...BLADE, load: 300 }],
      ["beam", { ...BLADE, tall: 40, load: 300 }],
      ["beam", { mat: "steel", shape: "ibeam", wide: 30, tall: 150, wall: 2, web: 1, how: "arm", length: 2000, load: 800 }],
      ["column", { mat: "steel", shape: "box", wide: 100, tall: 100, wall: 0.3, length: 500, load: 5000 }],
      ["column", { mat: "pla", shape: "ibeam", wide: 60, tall: 40, wall: 0.4, length: 400, load: 225.3, ends: "pins" }],
      ["column", { mat: "pla", shape: "box", wide: 40, tall: 40, wall: 0.24, length: 300, load: 533 }],
      ["beam", { mat: "steel", shape: "box", wide: 100, tall: 100, wall: 0.3, how: "arm", length: 500, load: 1080 }],
      ["beam", { mat: "al", shape: "box", wide: 80, tall: 80, wall: 0.5, how: "arm", length: 500, load: 1170 }],
      ["column", { mat: "pine", shape: "bar", wide: 45, tall: 45, length: 2000, load: 1500, way: "across" }],
      ["column", { mat: "pla", shape: "bar", wide: 20, tall: 20, length: 600, load: 160 }],
      ["column", { mat: "steel", shape: "ibeam", wide: 10, tall: 8, wall: 0.64, length: 320, load: 566.6, off: 4 }],
      ["column", { mat: "steel", shape: "ibeam", wide: 20, tall: 100, wall: 2, web: 1, length: 1000, load: 3000 }],
      ["beam", { ...PINE, tall: 18, load: 300 }],
      ["beam", { mat: "pla", shape: "bar", wide: 30, tall: 20, length: 300, load: 100, how: "shelf", fill: 0.15 }],
      ["beam", { mat: "steel", shape: "tube", wide: 20, wall: 2, length: 600, load: 550, how: "shelf" }],
    ];
    for (const [id, i] of finds) {
      const r = run(id, i);
      const what = `${id} ${JSON.stringify(i)}`;
      expect(r.ok, what).toBe(false);
      expect(r.fixes?.length ?? 0, what).toBeGreaterThan(0);
      for (const f of r.fixes!) {
        const again = run(id, { ...i, ...f.change });
        expect(again.margin, `${what}: ${f.says}`).toBeCloseTo(f.margin, 9);
        expect(again.ok, `${what}: ${f.says}`).toBe(!/isn't enough/.test(f.says));
      }
      expect(all(r), what).not.toMatch(/NaN|undefined|Infinity| {2}|!/);
    }
  });
});
