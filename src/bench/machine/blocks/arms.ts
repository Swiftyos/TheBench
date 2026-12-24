// Things that reach, point, turn and tap: a jointed arm, a pan and tilt, a turntable and a row of beaters.
// An arm's leaning joints all read 0 when it points straight up, and a positive turn leans it forward. Sums are in metres and radians, parts in millimetres.
// The parts are in arms/. They load in this order, which is the order their kinds are listed in.
export { chain, reachFor, poseAt, colourOf, fit, handDown, type Bones, type Six, type Span, type Pose, type Heft, type Hand } from "./arms/common";
export { search, holding, quarter } from "./arms/reach";
export { ramp, handOf } from "./arms/act";
import "./arms/jointed";
export { SKY, MOON, skyAt, gearError, mover } from "./arms/telescope";
import "./arms/turntable";
export { TUNES, score } from "./arms/beaters";
export { arm } from "./arms/recipe";
