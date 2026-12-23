// Things a person wears that take some of the load: an elbow brace, a pair of knee braces and a frame for the back.
// The wearer's own muscles are in the simulation, so what a brace saves them is read off, not claimed. The brace pushes on the limbs through its cuffs and straps, never on the joint itself.
// The parts are in worn/. They load in this order, which is the order their kinds are listed in.
import "./worn/elbow";
export { legAt, middleOf, hipFor, bare, massesOf, glide, movesFor } from "./worn/body";
import "./worn/knee";
export { wireBreaks, coilFor, stoopFor, type Coil } from "./worn/back";
export { worn } from "./worn/recipe";
