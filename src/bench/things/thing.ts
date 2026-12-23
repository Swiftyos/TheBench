// Everyday things, from water bottles to bread. Each is a family like the aircraft are: a few choices a person or a small model can make, and code that works out the rest.
// Import only from the machine model, the shapes, the shelf, the lab and this folder. Never from `machine/blocks`, which reads this one.
import type { Family, Set } from "../machine/family";
import { Maker, type Built, type Machine } from "../machine/model";
import type { Finding } from "../lab/finding";
import type { Engine } from "../sim/engine";
import { rest, type Resting } from "./rest";

/** How something gets made. This is the first question the small model answers, and it answers it well. */
export const HOWS = {
  gadget: "electronics: a circuit, sensor, light, sound, display, Arduino or Raspberry Pi thing, or a hacked electronic item",
  machine: "something with motors that moves, drives, flies, floats or works on things: robot, vehicle, drone, printer, machine tool",
  rigid: "a solid thing with no electronics: made from wood, metal, plastic, glass or 3D printed. Bottle, tool, stand, box, toy, holder, model, mechanism",
  furniture: "furniture, shelving, shed, bed, garden structure, big wooden thing",
  sewn: "sewn, glued fabric or leather: clothes, bags, soft toys",
  yarn: "knitted, crocheted, woven, knotted, embroidered",
  paper: "folded or cut paper or card, books, prints on paper",
  food: "food or drink to eat, or a cooking method",
  mix: "mixed, melted, cast or grown from chemicals or powders: soap, candle, concrete, slime, resin, dye, science experiment",
  garden: "plants, soil, watering, animals",
  instrument: "a musical instrument without electronics",
  costume: "mask, prop, costume, make-up, decoration for a party",
  photo: "camera, photo or film technique or rig",
  skill: "a lesson, technique, repair, software or how-to: nothing in particular is built",
} as const;
export type How = keyof typeof HOWS;
export type Look = { color: string; accent: string; label: string };
/** One kind of thing the bench can make. `what` is the line the small model picks it by: what it is, then two or three examples. */
export type Recipe = Family & { how: How[]; /** Other names and near relations, for finding it: "flask canteen thermos". */ like: string; /** Words that mean it isn't this, whatever else matches. */ not?: RegExp; /** Choices their own words settle, so the model is never asked: "insulated" means two walls. */ hears?: [RegExp, Set][] };

/** Starts one. Draw it, then finish with `t.done({ … })`, which gives it a test bench, a floor to stand on and its own checks. */
export function make(id: string, name: string, look: Look) {
  const m = new Maker(id, name, look.color, look.accent, { places: ["bench"], start: () => ({ at: [0, 0, 0] }), dt: 0.001, every: 5, sticks: [], skills: [], hint: "", self: [], brain: () => ({ tick() {} }) }), root = m.link("it");
  return Object.assign(m, { root, done(o: Resting & { finds?: (b: Built, e: Engine) => Finding[] } = {}): Machine { const { finds, ...how } = o; rest(m.m, how); if (finds) m.m.finds = finds; return m.m; } });
}
export type Thing = ReturnType<typeof make>;
