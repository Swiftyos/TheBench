// Where every part of a design holds on to things. A finished part is only right as long as these haven't moved.
import type { Vec } from "../sim/engine";
import { holdsOf } from "./asks";
import type { Draft } from "./rig";
/** Hundredths of a millimetre are as fine as anybody makes things. */
export const spotsOf = (d: Pick<Draft, "things" | "members">): Record<string, Vec[]> => Object.fromEntries(d.members.map((m) => [m.id, holdsOf(d as Draft, m).map((h) => h.at.map((v) => Math.round(v * 100) / 100) as Vec)]));
