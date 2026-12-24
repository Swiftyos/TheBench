// The drones in the DJI primer, each asked for by its goal and never by its name, with what the real one is and weighs ready to fly (with its load, for the ones that carry). Makers' own figures.
import { appendFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { CRUISE } from "../src/bench/machine/families/flying";
import { build, knobs, measures } from "../src/bench/studio/plan";
import { type Built } from "../src/bench/machine/model";
import { quick } from "../src/bench/studio/checks";
import { design } from "../src/bench/studio/studio";
import type { Side } from "../src/bench/lab/seen";
import { comesOut, swings, views, wiring } from "./droneFit";
import { faults, tools } from "./machineKit";
export type Real = { name: string; ask: string; frame: string; rotors: string; /** kg */ kg: number; /** Minutes the maker claims, where the goal asks for them. */ minutes?: number; /** Things in it that the goal needs. */ has?: Record<string, unknown>; /** The kinds of sensor the real one has, by the start of their type here, with how many where it matters. */ senses: Record<string, number>; /** The ways it can see. */ sides: Side[]; /** How many batteries it carries. */ packs?: number };
const ROUND: Side[] = ["ahead", "behind", "left", "right", "below"], /** Round cameras at the corners, two below, and an infrared sensor below. */ EYES = { "vision-eye": 4, "vision-flat": 2, "infrared-down": 1, gps: 1 }, LASER = { ...EYES, "lidar-front": 1 }, /** Two pairs of cameras, two below, a computer, and radars front, back and below. */ WORKER = { "cam-pair": 2, "vision-flat": 4, "gps-rtk": 1, "sense-computer": 1, "radar-down": 1, "cam-wide": 1 }, FARM = { ...WORKER, radar: 3 }, SCAN = { ...FARM, "lidar-round": 1 };
export const POCKET: Real[] = [
  { name: "Neo 2", ask: "a tiny flying camera that films me and follows me around, about 151 g, with propeller guards, 4K at 60", frame: "guarded", rotors: "4", kg: 0.151, senses: { ...LASER, "vision-flat": 1 }, sides: ["ahead", "behind", "below"] },
  { name: "Flip", ask: "a beginner's camera drone under 249 g that folds, with full propeller guards and about 31 minutes of flight", frame: "guarded", rotors: "4", kg: 0.249, minutes: 31, senses: { "vision-flat": 1, "infrared-down": 1, "infrared-front": 1, gps: 1 }, sides: ["below"] },
  { name: "Lito", ask: "a low-cost first drone for aerial photos, 249 g, folding", frame: "folding", rotors: "4", kg: 0.249, senses: EYES, sides: ROUND },
  { name: "Mini 5 Pro", ask: "the most camera in a drone under 250 g for travelling, with a 1-inch 50 MP sensor", frame: "folding", rotors: "4", kg: 0.25, senses: LASER, sides: ROUND },
  { name: "Avata 2", ask: "a first-person drone for newcomers, flown with goggles, with propeller guards", frame: "guarded", rotors: "4", kg: 0.377, senses: { "vision-eye": 2, "vision-flat": 1, "infrared-down": 1, gps: 1 }, sides: ["behind", "below"] },
  { name: "Avata 360", ask: "a drone that captures 360 degree 8K video all at once, so I can choose the framing afterwards, with a single-lens mode for FPV footage. It weighs about 455 g", frame: "guarded", rotors: "4", kg: 0.455, has: { eye: "cam-round" }, senses: { ...LASER, "vision-flat": 1 }, sides: ["ahead", "behind", "below"] },
];
export const CAMERA: Real[] = [
  { name: "Air 3S", ask: "an all-rounder folding camera drone with a 1-inch wide camera and a 70 mm medium telephoto", frame: "folding", rotors: "4", kg: 0.724, senses: LASER, sides: ROUND },
  { name: "Mavic 4 Pro", ask: "a folding flagship camera drone with a 4/3 100 MP camera and 70 and 168 mm telephotos", frame: "folding", rotors: "4", kg: 1.063, senses: LASER, sides: ROUND },
  { name: "Matrice 4E", ask: "a drone for mapping and surveying land", frame: "folding", rotors: "4", kg: 1.219, senses: { ...EYES, "gps-rtk": 1 }, sides: ROUND },
  { name: "Matrice 4T", ask: "a drone with a thermal camera and laser rangefinder for search and rescue", frame: "folding", rotors: "4", kg: 1.219, senses: { ...EYES, "gps-rtk": 1 }, sides: ROUND },
  { name: "Inspire 3", ask: "a cinema drone for film sets with a full-frame 8K camera and two operators", frame: "tube-arms", rotors: "4", kg: 3.995, senses: { "cam-pair": 2, "vision-flat": 5, "infrared-down": 1, "gps-rtk": 1 }, sides: ROUND },
  { name: "Matrice 5T", ask: "a folding thermal drone for harsher conditions, with lidar for thin obstacles and up to 59 minutes of flight", frame: "folding", rotors: "4", kg: 1.219, minutes: 59, has: { eye: "cam-heat", sense: "lidar" }, senses: { ...LASER, "gps-rtk": 1 }, sides: ROUND },
  { name: "Matrice 400", ask: "a heavy-lift drone for large sensors on long inspection jobs. It carries up to 6 kg and flies up to 59 minutes", frame: "tube-arms", rotors: "4", kg: 15.8, minutes: 59, has: { kit: "sensor-mount", camera: true }, senses: { "cam-pair": 2, "vision-flat": 4, "gps-rtk": 1, "sense-computer": 1, "cam-wide": 1, "radar-side": 6, "lidar-round": 1, "lidar-up": 1, "infrared-down": 1 }, sides: ROUND },
];
export const WORK: Real[] = [
  { name: "Agras T25P", ask: "a drone that sprays 20 litres on crops", frame: "big-arms", rotors: "4", kg: 53, has: { kit: "spray-tank" }, senses: FARM, sides: ROUND },
  { name: "Agras T70P", ask: "a farm drone with a 70 litre spray tank, radar and vision", frame: "big-arms", rotors: "4", kg: 130, has: { kit: "spray-tank", sense: "radar" }, senses: FARM, sides: ROUND },
  { name: "Agras T100", ask: "a farm drone that sprays 100 litres", frame: "big-arms", rotors: "4x2", kg: 177, has: { kit: "spray-tank" }, senses: SCAN, sides: ROUND },
  { name: "Agras T70P, spreading", ask: "a drone that spreads 50 kg of fertiliser", frame: "big-arms", rotors: "4", kg: 115, senses: FARM, sides: ROUND },
  { name: "FlyCart 30", ask: "a cargo drone that delivers 30 kg in a cargo box", frame: "big-arms", rotors: "4x2", kg: 95, has: { kit: "cargo-box" }, senses: FARM, sides: ROUND, packs: 2 },
  { name: "FlyCart 100", ask: "a drone that lifts 85 kg on a winch, with lidar", frame: "big-arms", rotors: "4x2", kg: 170, has: { kit: "on-winch" }, senses: SCAN, sides: ROUND, packs: 2 },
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
    expect(d.b.kg / r.kg, `${d.b.kg} kg`).toBeGreaterThan(0.7); expect(d.b.kg / r.kg, `${d.b.kg} kg`).toBeLessThan(1.3); if (r.minutes) expect(quoted(d.minutes) / r.minutes).toBeGreaterThan(0.85);
    const { k, e } = t, b = d.b as unknown as Built, count = (at: string) => b.m.items.filter((i) => (i.sees || /^(gps-|sense-computer)/.test(i.type)) && (i.type === at || i.type.startsWith(at + "-"))).length;
    expect(Object.fromEntries(Object.entries(r.senses).filter(([at, n]) => count(at) < n).map(([at, n]) => [at, `${count(at)} of ${n}`])), "sensors missing").toEqual({}); expect(views(b, e, r.sides), "what it sees").toEqual([]); expect(wiring(k, e, b), "wiring").toEqual([]);
    expect(comesOut(k, b), "battery").toEqual([]); if (r.packs) expect(b.m.items.filter((i) => i.type === "batt-lid").length, "batteries").toBe(r.packs); expect(swings(k, e, b), "gimbal").toEqual([]);
  }, 180000);
});
