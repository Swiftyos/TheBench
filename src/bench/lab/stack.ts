// Will it still fit when every part comes out a little wrong? What each way of making things holds, limits and fits, chains of sizes, and a walk through a real machine.
// Sizes are millimetres. "Nominal" marks a fair guess for the process, not a figure somebody published.
// The parts are in stack/. They load in this order, which is the order their kinds are listed in.
export { dice, below, miss, sizeUp, oneIn, HOLDS, holds, wayOf, GENERAL, general, grade, gradeSum, limits, pair, FITS, fitUp, SCREW, type Scatter, type Way, type What, type Printer, type Holds, type Pair } from "./stack/sizes";
export { stack, stackUp, testPiece, TEST_PRINT, tune, type Size, type Chain, type Fix, type Stack, type Measured } from "./stack/chains";
export { type Verdict, type Fit, type Look } from "./stack/shapes";
export { fits, making } from "./stack/fits";
