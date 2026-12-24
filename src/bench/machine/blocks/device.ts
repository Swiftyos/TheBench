// Things in a case: clocks, radios, key pads, photo frames, games consoles, cyberdecks, field computers and doorbells. Each has its own shape, but they share the parts a hand or an eye meets: knobs that turn, keys that press, and screens that show the right thing.
// The parts are in device/. They load in this order, which is the order their kinds are listed in.
export { inset } from "./device/outlines";
export { gridOf } from "./device/hands";
import "./device/desk";
import "./device/wall";
import "./device/held";
import "./device/lid";
import "./device/door";
export { device } from "./device/recipe";
