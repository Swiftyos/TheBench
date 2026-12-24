// Machines that sort, drop, throw and fold: a belt with gates, drums that measure out food for pets and for fish, a wheel that hands out pills, a ball launcher and a shirt folder. Lengths are millimetres, z = 0 is the table.
// The parts are in feed/. They load in this order, which is the order their kinds are listed in.
export { flight, handler } from "./feed/common";
import "./feed/sorter";
import "./feed/feeder";
import "./feed/fishfeeder";
import "./feed/pillbox";
import "./feed/launcher";
import "./feed/folder";
