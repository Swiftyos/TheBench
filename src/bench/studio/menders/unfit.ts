// A part somebody asked for that this design has no place for: a solar panel on a hovercraft, a tray on two legs. Something has to go, so it's only ever offered.
import { quick } from "../checks";
import { build } from "../plan";
import type { Mender } from "./kinds";
import { made, patience, without } from "./tries";

export const unfit: Mender = {
  id: "unfit",
  knows: (i) => i.on === "card" && i.id.startsWith("note-"),
  *tries(i, c) {
    const enough = patience(30000, 6),
      words = `${i.name} ${i.says}`.toLowerCase(),
      about = (what: string) => (what.split(" ").some((w) => w.length > 3 && words.includes(w)) ? 0 : 1);
    const all = without(c.plan).map((w) => ({ w, off: about(w.says.replace("Leave out the ", "")) })),
      near = all.some((x) => !x.off);
    // The parts it speaks of, or any of them when it doesn't say.
    for (const { w, off } of all) {
      if (near && off) continue;
      if (enough()) break;
      const b = made(() => build(c.k, c.e, w.plan, { kg: 0, price: 0 }));
      if (b && !quick(w.plan, b).some((x) => x.id === i.id && x.state !== "ok")) yield { key: `without-${w.part}`, says: w.says, plan: w.plan, less: w.less };
    }
  },
};
