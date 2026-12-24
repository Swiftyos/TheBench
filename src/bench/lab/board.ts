// Turns the Bench's list of components into a circuit, uses it and abuses it the way people do, and says what burns out or misbehaves.
// What a part eats and bears comes from its data sheet where a source is given. Everything else is nominal: a fair guess for the usual shop version, and it's marked.
// The parts are in board/. They load in this order, which is the order their kinds are listed in.
export { voltsIn, ampsIn, ampHours, type Comp, type Options, type Brain, type Board, type Change, type Check } from "./board/common";
export { ohmsIn, faradsIn, nextUp, showOhm, BRAINS, MODULES, DRIVERS, packIn } from "./board/parts";
export { boardOf, transistorIn, mend } from "./board/circuit";
export { CHECKS, checkBoard, STRANGERS, strangers } from "./board/checks";
export { ledResistor, CIRCUIT_METHODS, type Method } from "./board/methods";
