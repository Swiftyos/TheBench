// The drones in the DJI primer, each asked for by its goal and never by its name, with what the real one is and weighs ready to fly (with its load, for the ones that carry). Makers' own figures.
import { appendFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { CRUISE } from "../src/bench/machine/families/flying";
import { build, knobs, measures } from "../src/bench/studio/plan";
import { quick } from "../src/bench/studio/checks";
import { design } from "../src/bench/studio/studio";
import { faults, tools } from "./machineKit";
export type Real = { name: string; ask: string; frame: string; rotors: string; /** kg */ kg: number; /** How many times the real weight it may come to, 1.3 if it isn't said. */ most?: number; /** Minutes the maker claims, where the goal asks for them. */ minutes?: number; /** Things in it that the goal needs. */ has?: Record<string, unknown> };
export const POCKET: Real[] = [
  { name: "Neo 2", ask: "a tiny flying camera that films me and follows me around, about 151 g, with propeller guards, 4K at 60", frame: "guarded", rotors: "4", kg: 0.151 },
  { name: "Flip", ask: "a beginner's camera drone under 249 g that folds, with full propeller guards and about 31 minutes of flight", frame: "guarded", rotors: "4", kg: 0.249, minutes: 31 },
  { name: "Lito", ask: "a low-cost first drone for aerial photos, 249 g, folding", frame: "folding", rotors: "4", kg: 0.249 },
  { name: "Mini 5 Pro", ask: "the most camera in a drone under 250 g for travelling, with a 1-inch 50 MP sensor", frame: "folding", rotors: "4", kg: 0.25 },
  { name: "Avata 2", ask: "a first-person drone for newcomers, flown with goggles, with propeller guards", frame: "guarded", rotors: "4", kg: 0.377 },
  { name: "Avata 360", ask: "a drone that captures 360 degree 8K video all at once, so I can choose the framing afterwards, with a single-lens mode for FPV footage. It weighs about 455 g", frame: "guarded", rotors: "4", kg: 0.455, has: { eye: "cam-round" } },
];
export const CAMERA: Real[] = [
  { name: "Air 3S", ask: "an all-rounder folding camera drone with a 1-inch wide camera and a 70 mm medium telephoto", frame: "folding", rotors: "4", kg: 0.724 },
  { name: "Mavic 4 Pro", ask: "a folding flagship camera drone with a 4/3 100 MP camera and 70 and 168 mm telephotos", frame: "folding", rotors: "4", kg: 1.063 },
  { name: "Matrice 4E", ask: "a drone for mapping and surveying land", frame: "folding", rotors: "4", kg: 1.219 },
  { name: "Matrice 4T", ask: "a drone with a thermal camera and laser rangefinder for search and rescue", frame: "folding", rotors: "4", kg: 1.219 },
  { name: "Inspire 3", ask: "a cinema drone for film sets with a full-frame 8K camera and two operators", frame: "tube-arms", rotors: "4", kg: 3.995 },
  { name: "Matrice 5T", ask: "a folding thermal drone for harsher conditions, with lidar for thin obstacles and up to 59 minutes of flight", frame: "folding", rotors: "4", kg: 1.219, minutes: 59, has: { eye: "cam-heat", sense: "lidar" } },
  /* Bought tube, clamps and round cells come to more than DJI's moulded airframe, so this one is about half as heavy again. */
  { name: "Matrice 400", ask: "a heavy-lift drone for large sensors on long inspection jobs. It carries up to 6 kg and flies up to 59 minutes", frame: "tube-arms", rotors: "4", kg: 15.8, most: 1.5, minutes: 59, has: { kit: "sensor-mount", camera: true } },
];
export const WORK: Real[] = [
  { name: "Agras T25P", ask: "a drone that sprays 20 litres on crops", frame: "big-arms", rotors: "4", kg: 53, has: { kit: "spray-tank" } },
  { name: "Agras T70P", ask: "a farm drone with a 70 litre spray tank, radar and vision", frame: "big-arms", rotors: "4", kg: 130, has: { kit: "spray-tank", sense: "radar" } },
  { name: "Agras T100", ask: "a farm drone that sprays 100 litres", frame: "big-arms", rotors: "4x2", kg: 177, has: { kit: "spray-tank" } },
  { name: "Agras T70P, spreading", ask: "a drone that spreads 50 kg of fertiliser", frame: "big-arms", rotors: "4", kg: 115 },
  { name: "FlyCart 30", ask: "a cargo drone that delivers 30 kg in a cargo box", frame: "big-arms", rotors: "4x2", kg: 95, has: { kit: "cargo-box" } },
  { name: "FlyCart 100", ask: "a drone that lifts 85 kg on a winch, with lidar", frame: "big-arms", rotors: "4x2", kg: 170, has: { kit: "on-winch" } },
];
/** Types the goal in, with no model to help, and hands back what the Bench makes of it. */
export async function made({ k, e }: Awaited<ReturnType<typeof tools>>, ask: string) {
  let refused = ""; const g = design({ kernel: k, e, mind: { name: "silent", ask: async () => ({}) } } as never, ask); let r = await g.next(); while (!r.done) { if (r.value.kind === "refused") refused = r.value.says; r = await g.next(); }
  const p = r.value; if (!p) throw new Error(`Refused: ${refused}`); const b = build(k, e, p), ms = measures(b); return { p, b, set: Object.fromEntries(knobs(p).map((x) => [x.key.split(".").pop()!, x.now])) as Record<string, unknown>, stops: quick(p, b, ms).filter((c) => c.state === "stop").map((c) => c.says), minutes: ms.find((m) => m.id === "minutes")!.value };
}
/** The maker's way of counting: a flat battery, in slow cruise. The Bench keeps a fifth of the battery back and hovers. */
export const quoted = (minutes: number) => (minutes / 0.8) * CRUISE;
/** The same goal for every group, so each group can run on its own. */
export const group = (title: string, list: Real[]) => describe(title, () => {
  let t: Awaited<ReturnType<typeof tools>>; beforeAll(async () => { t = await tools(); }, 60000);
  it.each(list.map((r) => [r.name, r] as const))("%s", async (_, r) => {
    const d = await made(t, r.ask); if (process.env.OUT) appendFileSync(process.env.OUT, `${r.name}: ${d.b.kg.toFixed(3)} kg against ${r.kg}, ${d.minutes.toFixed(1)} min, ${quoted(d.minutes).toFixed(1)} the maker's way, ${JSON.stringify(d.set)}\n`);
    expect(d.p.sort).toBe("aircraft"); expect(d.set).toMatchObject({ frame: r.frame, rotors: r.rotors, ...r.has }); expect(d.stops).toEqual([]); expect(faults(d.b)).toEqual([]);
    expect(d.b.kg / r.kg, `${d.b.kg} kg`).toBeGreaterThan(0.7); expect(d.b.kg / r.kg, `${d.b.kg} kg`).toBeLessThan(r.most ?? 1.3); if (r.minutes) expect(quoted(d.minutes) / r.minutes).toBeGreaterThan(0.85);
  }, 180000);
});
