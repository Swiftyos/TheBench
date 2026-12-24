// Things a person rides: a go-kart, a kit that makes their own bicycle electric, a scooter and a skateboard.
// The person, the tube frames and the motor sums here are shared with the boats, posts and braces.
// The parts are in ride/. They load in this order, which is the order their kinds are listed in.
export { type Machine } from "../model";
export { buyBox } from "../shelf";
export { cone } from "../solid";
export { creep } from "../play";
export { line as pole } from "./ride/common";
export { slopeAt } from "./ride/frames";
export { unturned } from "../../sim/engine";
export { aside, within, past, boxed, THINKS, warms, kept, named, retold, bores, lots, screwed, bolted, easy, vesc, G, DARK, RUB, STEEL, BONE, SKIN, JEANS, type Spot } from "./ride/common";
export { LIMB, HEFT, bend, limb, legOf, shoeOf, armOf, trunkOf, headOf, hipsOf, upper, figureLegs, figure, reachLeg, legs, type Clothes, type Pose } from "./ride/person";
export { rewire, bolt, weld, slab, TUBES, sizeRig, pipes, smooth, rigShape, cutList, rigTest, give, drag, topOf, climbOf, thirst, sprint, motorShape, hilly, FUSES, type Pins, type Tube, type Rig, type Sized, type Spin, type Car } from "./ride/frames";
import "./ride/kart";
import "./ride/bicycle";
export { tek } from "./ride/scooter";
export { sinks, reachOf } from "./ride/skateboard";
export { ride } from "./ride/recipe";
