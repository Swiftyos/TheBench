// What a fix may touch. A design is kept because somebody likes it, so putting a fault right changes how it works and leaves what it looks like, and what it's for, alone.
import type { Value } from "../machine/family";
import { STUFF, type Mat } from "../machine/stuff";
import type { Knob, Plan } from "./plan";

/** Choices that are only about how it works. */
const WORKS = /^(servo|prop|bolt|tube|fins|engine|fuel|stages|axes|walls)$/;
/** Choices that change its shape, so they're only for when nothing else will do. Anything in neither list says what it's for, or is a matter of taste, and no fix goes near it. */
const SHAPE = /^(shape|form|frame|rotors|legs|sides|base|blades|skin|of|mat|made|stuff|wood|metal)$/;
const last = (k: Knob) => k.key.split(".").pop()!, name = (k: Knob, v: Value) => ("pick" in k ? (k.pick[String(v)] ?? String(v)).split(/[:,(]/)[0].trim() : String(v));
/** An animal, a person or a droid is drawn round one shape of body. In any other it's a different robot. */
export const drawn = (p: Plan, ks: Knob[]) => p.sort === "robot" && ks.some((k) => k.key === "head.like" && /^(dog|duck|person|droid|sprout)$/.test(String(k.now))) && ks.some((k) => k.key === "legs.legs" && String(k.now) !== "6");
/** Whether a fix may turn this setting to that: freely, only when nothing else helps, or never. */
export function may(k: Knob, to: Value, own = false): "yes" | "last" | "no" {
  if (!("pick" in k)) return "yes"; const id = last(k), a = STUFF[String(k.now) as Mat], b = STUFF[String(to) as Mat]; if (WORKS.test(id) || (a && b && a.how === b.how)) return "yes";
  return !SHAPE.test(id) || (own && k.key.startsWith("body.")) ? "no" : "last";
}
/** What it does to the look of it: "shape from box to drum". */
export const alters = (k: Knob, to: Value) => `${k.name.charAt(0).toLowerCase()}${k.name.slice(1)} from ${name(k, k.now)} to ${name(k, to)}`;
