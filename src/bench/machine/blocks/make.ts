// Machines with a bed and a tool that moves over it: a 3D printer, a milling machine and a pen plotter. Lengths are millimetres, z = 0 is the table.
// The parts are in make/. They load in this order, which is the order their kinds are listed in.
export { STEPPERS, corner, pull, coil, coils, PULLEY, tug, shove, give, beam, ride, fine, follow, slides, offLine, laid, letters, starts, lit, bolts, feet, loop, idler, pulley, supplies, feeds, extrasOn, BENCHED, tuned, CUTS, cutting, bedmachine, type Step, type Ride } from "./make/common";
export { inlet } from "./make/printer";
export { bends } from "./make/mill";
import "./make/plotter";
