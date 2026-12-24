// Takes real aircraft, asks for each by the job it does, and holds the finished design to it. Shared by the airGoals tests, which are split up so they can run side by side.
import { describe, expect, it } from "vitest";
import type { Shape } from "../src/bench/air/shape";
import { missionFrom, type Worked, worked } from "../src/bench/machine/families/craft";
import { papersOf } from "../src/bench/machine/papers";
import { grounded } from "../src/bench/machine/xplane/can";
import { trial } from "../src/bench/studio/checks";
import { type Made, type Plan, setOf } from "../src/bench/studio/plan";
import { REAL, type RealAir } from "./airReal";
import { ask, does, faults, type Talk } from "./airTalk";
import { tools } from "./machineKit";

const SLOW = 900_000;
export const real = (...names: string[]): RealAir[] =>
  names.map((n) => {
    const r = REAL.find((x) => x.name.includes(n));
    if (!r) throw new Error(`No real aircraft here is called ${n}`);
    return r;
  });

/** What would hit something: the ground, or another blade. */
export function knocks(h: Shape): string[] {
  const out: string[] = [],
    floor = Math.min(...h.feet.map((f) => f[2])),
    crewed = h.s.crewed,
    mains = h.feet.filter((f) => f[1] > 0.01),
    front = h.feet.find((f) => Math.abs(f[1]) < 0.01);
  for (const p of h.pods) if (!p.inside && p.at[2] - p.d / 2 - floor < 0.1) out.push(`${p.name} is ${(p.at[2] - p.d / 2 - floor).toFixed(2)} m off the ground`);
  // Light planes' propellers have to clear by 7 inches: CFR 23.925.
  for (const d of h.discs) if (d.axis[0] > 0.7 && d.at[2] - d.d / 2 - floor < (crewed ? 0.177 : 0.03)) out.push(`${d.name} is ${(d.at[2] - d.d / 2 - floor).toFixed(2)} m off the ground`);
  h.discs.forEach((a, i) => {
    for (const b of h.discs.slice(i + 1)) {
      if (Math.abs(a.axis[2] - b.axis[2]) > 0.1 || Math.abs(a.axis[0] - b.axis[0]) > 0.1) continue;
      const along = Math.abs(a.at.reduce((q, v, k) => q + (v - b.at[k]) * a.axis[k], 0)),
        apart = Math.sqrt(Math.max(0, a.at.reduce((q, v, k) => q + (v - b.at[k]) ** 2, 0) - along ** 2));
      if (along < a.d * 0.03 && apart < (a.d + b.d) / 2) out.push(`Two of ${a.name.toLowerCase()} overlap by ${((a.d + b.d) / 2 - apart).toFixed(2)} m`);
    }
  });
  if (front && mains.length === 1) {
    const share = (h.com[0] - mains[0][0]) / (front[0] - mains[0][0]);
    // Raymer: a twentieth of the weight at least, or it can't steer, and a fifth at most, or it can't lift its nose.
    if (share < 0.05 || share > 0.22) out.push(`Its nose wheel carries ${(share * 100).toFixed(0)}% of it`);
    for (const r of h.body) {
      const back = mains[0][0] - r[0] / 1000,
        up = ((r[3] ?? 0) - r[2] / 2) / 1000 - floor;
      if (back > 0 && Math.atan2(up, back) * (180 / Math.PI) < 8) out.push(`Its tail touches at ${(Math.atan2(up, back) * (180 / Math.PI)).toFixed(1)} degrees`);
    }
  }
  return [...new Set(out)];
}
const kindOf = (w: Worked): string => (w.big ? w.big.s : w.small.draft.sized).layout.id;
/** Every number they gave, and what it does of each. */
export function kept(t: Talk): string[] {
  const out: string[] = [];
  for (const m of t.plan?.brief.musts ?? []) {
    const got = does(t, m.slot as string);
    if (m.op === "<=" ? got > m.value * 1.005 : got < m.value * 0.995) out.push(`${m.label}: asked for ${m.value} and it does ${got}`);
  }
  return out;
}
/** Drawings of a full-size one, and the folder it flies from. */
async function drawn(t: Talk, words: string): Promise<string[]> {
  const { k, e } = await tools(),
    made = t.made as Made,
    files = papersOf(made, { kernel: k, engine: e, ask: words }).files(),
    sheets = files.filter((f) => /\.svg$/.test(f.path)),
    out: string[] = [];
  if (sheets.length !== 1) out.push(`${sheets.length} drawings`);
  for (const f of sheets) if (/NaN|undefined|Infinity/.test(new TextDecoder().decode(f.make()))) out.push(`${f.path} has a number missing`);
  if (!grounded(made.m) !== files.some((f) => f.path.startsWith("xplane/"))) out.push("the X-Plane folder is missing");
  return out;
}

export async function holds(r: RealAir): Promise<void> {
  const t = await ask(r.ask);
  expect(t.no).toBe("");
  expect(faults(t)).toEqual([]);
  expect(kept(t)).toEqual([]);
  const { e } = await tools(),
    made = t.made as Made,
    w = worked(e, missionFrom(setOf(t.plan as Plan))),
    [lo, hi] = r.near ?? [0.7, 1.3];
  expect(r.layout.split(" "), `it's a ${kindOf(w)}`).toContain(kindOf(w));
  expect(made.kg / r.kg, `${made.kg.toFixed(1)} kg, and the real one is ${r.kg}`).toBeGreaterThan(lo);
  expect(made.kg / r.kg, `${made.kg.toFixed(1)} kg, and the real one is ${r.kg}`).toBeLessThan(hi);
  if (w.big) {
    expect(w.big.ok).toBe(true);
    expect(knocks(w.big.shape)).toEqual([]);
    expect(await drawn(t, r.ask)).toEqual([]);
  } else {
    // Something to make has to fly its whole job, not only the first few seconds.
    const all = trial(e, made, { seconds: 60, wall: 240_000 });
    expect(all.check.state, all.check.says).toBe("ok");
    expect(all.seconds).toBeGreaterThan(59);
  }
}
export const goals = (title: string, list: RealAir[]): void => {
  describe(title, () => {
    for (const r of list) it(`${r.name}: ${r.ask}`, { timeout: SLOW }, () => holds(r));
  });
};
