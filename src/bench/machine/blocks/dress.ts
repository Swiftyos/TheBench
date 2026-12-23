// Which robot is drawn by whom. Each one's own file says what it brings, and whatever it leaves out is drawn the ordinary way in move.ts and head.ts. Those files may not import this one, move.ts, head.ts or compose.ts, or the imports go round in a circle.
import type { Set } from "../family";
import type { Servo } from "../shelf";
import { DROID } from "./droid";
import { DUCK } from "./duck";
import type { Kit } from "./kit";
import { FORMS, SHAPES } from "./lid";
import { bay, boxy, dressDog, endCap, snout, snouted, styleOf, ventDog, type Dress, type Style } from "./looks";
import { mindOf } from "./parts";
import { PERSON, SPROUT } from "./people";

/** A robot dog: a snout instead of a neck, and covers over a slim square body. */
const DOG: Dress = {
  fits: boxy, look: { color: "#ffcb2e", accent: "#23221f" }, how: "Slide both servos into the upper leg first, then screw its cover on from the inner side, where the screws don't show.",
  body(k, s) { const clear = (k.gear.size as number[])[0] - 2 * (bay(s.v, k.wall) - k.wall); if (!snouted(k)) endCap(k, s.v, 1); endCap(k, s.v, -1); k.airs.push((full, mine) => ventDog(k, clear, full, mine)); k.last.push(() => dressDog(k, clear)); },
  head: { takes: () => ({}), tops: () => [], need: () => ({ watts: 0.3, brain: 1, wires: [{ as: "led", name: "status lights", part: "8 × WS2812B" }] }), build(k, _, v, b) { k.act((sim) => ({ tick() { const q = mindOf(sim).mood; sim.lamps.eyes = q === "asleep" ? "#1f3a20" : q === "busy" ? "#ffc23d" : "#59e65a"; } })); return snout(k, v, b, k.gear.hip as Servo); } },
};
export const DRESS: Partial<Record<Style, Dress>> = { dog: DOG, duck: DUCK, person: PERSON, sprout: SPROUT, droid: DROID };
for (const d of Object.values(DRESS)) if (d.shape) { FORMS[d.shape.id] = d.shape.form; SHAPES[d.shape.id] = d.shape.says; }
/** What the robot being drawn brings of its own. */
export const dressOf = (k: Kit): Dress | undefined => { const s = styleOf(k), d = s && DRESS[s]; return d && (d.fits?.(k) ?? true) ? d : undefined; };
/** Its own head, if the head it has is the kind it's drawn with. */
export const headOf = (k: Kit, v: Set): Dress["head"] => (String(v.like) === styleOf(k) ? dressOf(k)?.head : undefined);
/** Who a robot on two legs is drawn as, from what it was asked to be like. */
export const biped = (like?: string): Style => (like === "droid" || like === "sprout" ? like : like === "duck" || like === "dinosaur" ? "duck" : "person");
