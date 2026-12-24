// What can go wrong with this machine, how badly, how you'd notice, and what to do first. Every row is about something really in it, with its own numbers in the reasons.
// Chances are for one outing: one flight, one mow, one clean of the floor. Scores run from 1 to 10, and 10 is always the bad end.
// The parts are in risk/. They load in this order, which is the order their kinds are listed in.
export { SCALE, often, actionPriority, rank, type Priority, type Score, type Row, type Ranked } from "./risk/scores";
export { fall, HARMLESS, look, parts, type Seen, type Part } from "./risk/machine";
export { fmea, rowSchema, checkRows } from "./risk/rows";
export { riskLevel, hazards, type Level, type Harm, type Step, type Risk, type Hazard } from "./risk/hazards";
export { solve, faultTree, trees, type Tree, type Solved } from "./risk/trees";
export { weibull, medianRank, weibullFit, wearOut, outing, spread, sumOf, type Outing, type Input, type Spread } from "./risk/lasting";
export { METHODS, type Method } from "./risk/methods";
