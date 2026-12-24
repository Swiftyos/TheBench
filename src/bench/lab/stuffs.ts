// Every material in the library, for the sums. The rows the Bench draws with come first, and only those are listed. The rest are there for whoever asks for one by its name, worked out from the library the first time.
import { MAINS, short } from "../materials/main";
import { STUFF as OWN, type Mat, type Stuff } from "../machine/stuff";

const rest: Record<string, Stuff> = {};
for (const id of Object.keys(MAINS) as (keyof typeof MAINS)[]) if (!Object.hasOwn(OWN, id)) { let row: Stuff | undefined; Object.defineProperty(rest, id, { get: () => (row ??= short(id)), enumerable: true }); }
export const STUFF: typeof OWN = Object.setPrototypeOf({ ...OWN }, rest);
/** The Bench's own, then everything else in the library. */
export const EVERY = [...Object.keys(OWN), ...Object.keys(rest)] as Mat[];
/** Its name, also for one that no sum can be done with. */
export const named = (m: Mat) => (m in MAINS ? MAINS[m as keyof typeof MAINS] : OWN[m]).name;
/** Printed in layers, which come apart sooner than the plastic breaks. */
export const isPrint = (m: Mat) => m in MAINS && MAINS[m as keyof typeof MAINS].in === "print";
