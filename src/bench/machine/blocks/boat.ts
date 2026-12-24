// Things that float, and one that dives. The waterline, the drag, the propeller and how far each can tip before it goes over are all worked out from the shape that gets built.
// The parts are in boat/. They load in this order, which is the order their kinds are listed in.
export { settles, arms, survives, skin, waves, boat, type Slice, type Screw } from "./boat/common";
export { screwOf } from "./boat/single";
export { worstLean } from "./boat/twin";
export { crush } from "./boat/sub";
