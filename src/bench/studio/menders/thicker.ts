// A printed part that can't take its load however solidly it's printed. Plastic lets go most easily between its layers, so first it's laid another way on the printer. If that isn't enough it gets thicker. How much is worked out by putting every load it has on it, a bit thicker each time.
import { bondOf, cubed, madeOf, okFor, pressed } from "../../lab/pressed";
import { spotOf } from "../../lab/spot";
import { upOf, type Way } from "../../lab/strength";
import { insideOf, LINE, madeWith, pairOf } from "../../machine/inside";
import { restOf } from "../../machine/model";
import { printed as laid } from "../../machine/papers/bed";
import { canLay, LIES, type Lie } from "../../machine/reshape";
import { shapeOf } from "../../machine/solid";
import { canThicken, thicker as grown } from "../../machine/thicken";
import { dot, type Vec } from "../../sim/engine";
import { alike, growable, loadOf } from "../grown";
import { printed } from "../prints";
import { withShape } from "./holes";
import type { Case, Issue, Mender, Remedy } from "./kinds";

/** Millimetres more all round, least first. */
const MORE = [0.8, 1.2, 1.6, 2, 2.5, 3, 4, 5];
/** Ways to print it, the lightest that does it first. The same ones "more walls" goes through, with the ends of that list. */
const FIRM: ([number, number] | null)[] = [null, [5, 0.5], [6, 1]];
/** Enough little cubes to tell one thickness from the next. The check itself uses more. */
const CUBES = 6e4;
const SPARE = 1.15;
/** Cubic millimetres of supports it's worth breaking off to have the layers lie the right way: a few minutes' work and a few pence. */
const PROPS = 5000;

/** Which part an issue is about, and everything it has to take. */
function partOf(i: Issue, c: Case): { n: number; ways: Way[] } | undefined {
  const { m } = c.made;
  if (i.on.startsWith("load-")) {
    const g = growable(c.made).find((x) => `load-${alike(x.kind)}` === i.on),
      l = g && loadOf(c.made, g.i);
    return l ? { n: g.i, ways: [...l.cases, ...l.back].filter((_, k) => !l.told || k < l.told) } : undefined;
  }
  const t = m.tests.find((x) => x.kind === "block" && `strength-${x.id}` === i.id);
  if (t?.kind !== "block") return undefined;
  const n = m.items.findIndex((x) => x.key === t.item),
    kind = n >= 0 && pairOf(m.items[n].type);
  return n < 0 ? undefined : { n, ways: m.tests.flatMap((x) => (x.kind === "block" && pairOf(m.items.find((y) => y.key === x.item)?.type ?? "") === kind && x.item === t.item ? [{ held: x.held, push: x.push, sag: x.sag, rare: x.rare }] : [])) };
}
type Way3 = { up: Vec /** What to say so it's printed that way. Nothing for the way it is now. */; lay?: Lie };
/** The other ways up it prints well: in one piece, steady on the bed, and without a heap of supports. */
function others(c: Case, n: number): Way3[] {
  const { e, made } = c,
    { items } = made.m,
    kind = pairOf(items[n].type),
    all = items.flatMap((y, q) => (y.how === "print" && pairOf(y.type) === kind ? [q] : [])),
    s = made.shapes[n][0];
  if (!all.every((q) => canLay(items[q], kind))) return [];
  const now = laid(e, s),
    out: Way3[] = [];
  for (const lay of Object.keys(LIES) as Lie[]) {
    const w = laid(e, s, { lay });
    if (!w.kept || w.big || (w.slim && !now.slim) || w.prop > now.prop * 1.5 + PROPS || [now, ...out].some((y) => dot(y.up, w.up) > 0.99)) continue;
    // A left one is the mirror image of the right one, and the same words have to turn it the same way.
    if (all.every((q) => same(laid(e, made.shapes[q][0], { lay }).up, w.up))) out.push({ up: w.up, lay });
  }
  return out;
}
const same = (a: Vec, b: Vec) => a.reduce((t, v, k) => t + Math.abs(v * b[k]), 0) > 0.99;
export const thicker: Mender = {
  id: "thicker",
  knows: (i, c) => {
    if (c.plan.core || !/^(load|strength)-/.test(i.id)) return false;
    const p = partOf(i, c),
      x = p && c.made.m.items[p.n];
    return !!x && x.how === "print" && !x.own;
  },
  *tries(i, c) {
    const p = partOf(i, c);
    if (!p) return;
    const { e, k, made, plan } = c,
      x = made.m.items[p.n],
      mat = x.mat!,
      kind = pairOf(x.type),
      name = x.name.split(",")[0].replace(/^[A-Z](?=[a-z])/, (q) => q.toLowerCase()),
      had = plan.reshape?.flatMap((y) => (y.do === "thicken" && y.on === kind ? [y.mm] : []))[0] ?? 0,
      size = made.bulk[p.n].hi.map((v, q) => v - made.bulk[p.n].lo[q]).sort((a, b) => a - b)[1],
      ups = [{ up: upOf(e, x, made.shapes[p.n][0]) }, ...others(c, p.n)] as Way3[];
    for (const mm of [0, ...MORE]) {
      if (mm && !canThicken(x.bits[0].s)) return;
      yield null;
      const s = mm ? shapeOf(k, grown(k, made, p.n, mm, restOf)) : made.shapes[p.n][0];
      for (const f of FIRM) {
        const now = insideOf(x);
        if (f && f[0] * LINE <= now.skin + 0.01 && f[1] <= now.fill + 0.01) continue;
        const inside = f ? { walls: f[0], skin: f[0] * LINE, fill: f[1] } : madeOf(x),
          spare = (w: Way, r: { worst: number; far: number }) => Math.min(okFor(mat, w.rare) / Math.max(1, r.worst), w.sag ? w.sag / Math.max(1e-6, r.far * 1000) : 1e9),
          // The hard sum is the same whichever way it was printed. Only what its layers can hold is different.
          each = pressed(e, cubed(e, s, inside, CUBES), mat, p.ways, (q, wrong, w) => ups.map(({ up }) => (wrong ? 0 : spare(p.ways[w], q.across(bondOf(mat), spotOf(mat), up))))),
          to = ups.findIndex((_, q) => (mm || q) && Math.min(...each.map((l) => l[q])) >= SPARE);
        yield null;
        if (to < 0) continue;
        const { lay } = ups[to],
          all = Math.round((had + mm) * 10) / 10,
          how = [lay && LIES[lay], f && (f[1] === 1 ? "solid" : `with ${madeWith(inside!)}`)].filter(Boolean).join(" and ");
        let re = plan.reshape;
        if (mm) re = withShape(re, { do: "thicken", on: kind, mm: all });
        if (lay) re = withShape(re, { do: "lay", on: kind, lay });
        const next = { ...plan, reshape: re };
        // Under a tenth more either way isn't something anybody would notice across a room.
        yield {
          key: `thicken-${kind}-${all}-${lay ?? ""}-${f ?? ""}`,
          says: mm ? `Make the ${name} ${all} mm thicker all round${how && `, and print it ${how}`}` : `Print the ${name} ${how}`,
          plan: f ? printed(next, kind, ...f) : next,
          ...(mm * 2 > size * 0.1 ? { looks: `the ${name} is ${all} mm thicker all round` } : {}),
        } satisfies Remedy;
        break;
      }
    }
  },
};
