// What the server says about itself. A client's model reads it before it picks a tool, whether the Node program or the Mac app is answering.
import { VERSION } from "../version";
import type { Info } from "./wire";
export const INFO: Info = {
  name: "bench",
  title: "The Bench",
  version: VERSION,
  says: "The Bench designs things to make: machines, furniture, computer chips, antennas, radio transmitters, everyday things such as bottles, bags and bread, and workshops with their bays, power, air, production run, safety case and cost. It runs on this computer, works out whether they hold up, and draws them. Sizes are in millimetres, angles in degrees and weights in kilograms. For a machine, x is forward, y is left and z is up. When an answer is too long to send whole, it ends by saying how to read on.",
  scripts: "For something whose exact shape matters, such as a curved body, a wing or parts that fit each other, call script_design first. It says how to write it as a Python script, which you run in your own shell. Name each size that somebody may want to change, then let improve_design vary those sizes.",
};
/** How the tools go together. */
export const HOW =
  "To make something: start_design with the person's own words, then check_design. If anything fails, find_fixes shows changes that were tried and work; make one with change_design and check again. A design is finished only when check_design says it works. Then improve_design can look for a better version. make_files writes everything needed to build it. For a shop: start_shop, then check_design, find_fixes, schedule_run and make_files. Never do the sums yourself: the tools do them.";
