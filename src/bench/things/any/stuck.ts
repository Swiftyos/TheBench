// A piece somebody settled the fixing of: glue it, or sew it. It's written into the idea, and from there it goes on the drawing of the piece, into the steps and onto the shopping list.
import type { Glue, Join } from "../joins";
import type { Laid } from "../lay";
import { firm, read } from "../../lab/any/words";

/** What it's stuck with, as it's said on the piece, what somebody does about it, and what they need to have in. */
export const STUCK = {
  "wood glue": { how: "Sand both pieces where they touch, spread wood glue on one, clamp them together and leave them overnight.", uses: ["wood"] },
  epoxy: { how: "Roughen both pieces where they touch with sandpaper and wipe off the dust. Mix the epoxy, spread it on both, and hold them together until it sets.", uses: ["epoxy"] },
  "epoxy, after firing": { how: "Do this once the clay is fired. Mix the epoxy, spread it where they touch, and hold them together until it sets.", uses: ["epoxy"] },
  "a line of clear silicone": { how: "Clean both pieces where they touch, run a line of clear silicone along the join, and leave it a day before anything pulls on it.", uses: ["silicone"] },
  "construction adhesive": { how: "Brush off the dust, squeeze a line of construction adhesive where they touch, press them together and leave them a day.", uses: ["build"] },
  "craft glue": { how: "Spread craft glue thinly where they touch, and hold them flat under a book until it's dry.", uses: ["pva"] },
  "contact adhesive": { how: "Spread contact adhesive thinly on both pieces, wait until it's dry to the touch, then press them together hard. They can't be moved after that.", uses: ["contact"] },
  /** However the others of its kind are held: some of them were found to touch, and the rest are just the same. */
  "the same fixing as the others": { how: "", uses: [] },
  sewn: { how: "Sew it on with strong thread, small stitches all the way along where they touch.", uses: ["thread"] },
} as const satisfies Record<string, { how: string; uses: readonly Glue[] }>;
export type Stuck = keyof typeof STUCK;
export const ALIKE = "the same fixing as the others" satisfies Stuck;
const firmly = (fix: string | undefined) => {
  const h = read(fix);
  return !!h && firm(h);
};
/** The one a finding means by its words, or nothing if it isn't one of these. */
export const stuckBy = (words: unknown): Stuck | undefined => (words === "sew it on" ? "sewn" : typeof words === "string" && Object.hasOwn(STUCK, words) ? (words as Stuck) : undefined);

/** Fixes those pieces the way it was settled, whatever the plain rules make of how they touch. */
export function stick(l: Laid, held: (Join | undefined)[], by: Record<string, Stuck>): void {
  l.copies.forEach((c, n) => {
    const p = l.pieces[c.p],
      s = by[p.id];
    if (!s) return;
    if (s === ALIKE) {
      const like = held.find((h, m) => !!h && l.copies[m].p === c.p && firmly(h.fix));
      if (!like) return;
      p.held = { fix: like.fix, how: like.how };
      if (!held[n] || !firmly(held[n].fix)) held[n] = { ...like, drawn: [] };
      return;
    }
    p.held = { fix: s, how: STUCK[s].how };
    held[n] = { fix: s, how: STUCK[s].how, uses: [...STUCK[s].uses], drawn: [], area: held[n]?.area ?? 0 };
  });
}
