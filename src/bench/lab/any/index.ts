// The checks for a design made from scratch. Nobody wrote its tests down, so everything here is worked out from the pieces alone: what each is made of, where it is, what it's for and what holds it.
import type { Built } from "../../machine/model";
import type { Finding } from "../finding";
import { safe, scratch } from "./safe";
import { stand } from "./stand";

export { hold } from "./hold";
export { dangers, safe, scratch, type Use } from "./safe";
export { stand } from "./stand";
/** Whether it's safe for what it's for, and whether it stays up. What holds each piece is told with loose bits and overlaps, in lab/whole.ts. A finding marked `advice` never stops a design. */
export const sound = (b: Built): Finding[] => (scratch(b) ? [...safe(b), ...stand(b)] : []);
