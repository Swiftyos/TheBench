// What the server says about itself. A client's model reads it before it picks a tool, whether the Node program or the Mac app is answering.
import { VERSION } from "../version";
import type { Info } from "./wire";
export const INFO: Info = { name: "bench", title: "Protoran Bench", version: VERSION, says: "The Bench designs things to make: machines, furniture, computer chips, antennas, radio transmitters, and everyday things such as bottles, bags and bread. It runs on this computer, works out whether they hold up, and draws them. Sizes are in millimetres, angles in degrees and weights in kilograms. For a machine, x is forward, y is left and z is up. When an answer is too long to send whole, it ends by saying how to read on." };
/** How the tools go together. */
export const HOW = "To make something: start_design with the person's own words, then check_design. If anything fails, find_fixes shows changes that were tried and work; make one with change_design and check again. A design is finished only when check_design says it works. Then improve_design can look for a better version, and make_files writes everything needed to build it. Never do the sums yourself: the tools do them.";
