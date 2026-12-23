// Things that stand outside on a post: weather instruments, a small wind turbine and a solar panel that follows the sun. The blades, the cups, the pole and the sums for a year all come from the same few laws of wind and sun.
// The parts are in post/. They load in this order, which is the order their kinds are listed in.
export { ideal, section, carve, rotor, lean, sunAt, airMass, beam, lit, blow, rotorPlan, liftFor, facing, trackPlan, station, type Station, type Blade, type Crown, type RotorPlan, type Lift, type TrackPlan } from "./post/common";
export { sizePole, footing, type Pole } from "./post/pole";
export { cupTwist, cupFactor, pool, perch, sunHours } from "./post/weather";
export { BETZ, often, MEASURED, yearOf, FIELD } from "./post/windmill";
import "./post/tracker";
