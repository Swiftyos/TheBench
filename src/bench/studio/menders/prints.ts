// A printed part that isn't strong enough gets more walls and more filling: it costs a few grams, and nobody can see it.
import { firmed, firmer } from "../prints";
import type { Mender } from "./kinds";

export const prints: Mender = {
  id: "prints",
  knows: (i, c) => !c.plan.core && (/^strength-/.test(i.id) || !!i.finding?.fixes?.some((x) => typeof x.change.walls === "number")),
  *tries(i, c) {
    const told = i.finding && firmer(c.plan, i.finding);
    if (told) yield { key: `${told.key}-${told.to}`, says: told.says, plan: told.plan };
    const all = firmed(c.e, c.plan, c.made);
    if (all) yield { key: "print", says: all.did.map((d) => `Print the ${d.what.replace(/ print$/, "").toLowerCase()} ${d.pick === "solid" ? "" : "with "}${d.pick}`).join(". "), plan: all.plan };
  },
};
