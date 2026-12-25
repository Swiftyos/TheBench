// Something inside gets too hot. A bigger box loses more heat, and one with room for it gets slots and a fan by itself.
import { settled } from "../../lab/heat";
import { build, type Knob, type Made, type Plan } from "../plan";
import type { Case, Issue, Mender } from "./kinds";
import { differs, made, numbersOf, patience, takenBack, type Turned, turned, without } from "./tries";

/** How near the worst part gets to its limit, by the quick sums: 1 is at it. The study does it properly afterwards. */
export function hottest(b: Made, id?: string): number {
  let most = 0;
  for (const t of b.m.tests) {
    if (t.kind !== "warm" || (id && t.id !== id)) continue;
    const warm = settled(
      { size: t.size, skin: t.skin, wall: t.wall, fan: t.blown ? t.vent : undefined, ...(!t.blown && t.vent ? { slots: (b as Made).kit?.gear.cool as { mm2: number; high: number } | undefined } : {}) },
      t.watts.map((w) => ({ w: w.w, area: w.area ?? (2 * (w.size[0] * w.size[1] + w.size[1] * w.size[2] + w.size[0] * w.size[2])) / 1e6, at: w.at, size: w.size, max: w.max, name: w.name }) as never),
      t.room,
    );
    warm.forEach((x, i) => (most = Math.max(most, (x - t.room) / (t.watts[i].max - t.room))));
  }
  return most;
}
const rough = { kg: 0, price: 0 };
/** Its number in the study is "heat-" and the name of the box it's about. */
const testOf = (i: Issue, c: Case) => c.made.m.tests.find((t) => t.kind === "warm" && i.id === `heat-${t.id}`)?.id;
export const heat: Mender = {
  id: "heat",
  knows: (i, c) => testOf(i, c) !== undefined || i.id === "note-No room for the fan",
  *tries(i, c) {
    const id = testOf(i, c),
      now = hottest(c.made, id),
      sizes = numbersOf(c.plan, /(^|\.)(long|wide|tall|deep|height|width|depth|size)$/),
      body = sizes.filter((k) => /^body\./.test(k.key)),
      l = body.length ? body : sizes.slice(0, 4),
      late = patience(40000, 8),
      good: { t: Turned; fan: boolean }[] = [];
    const cool = (k: Knob, share: number) => {
      const t = turned(c.plan, k, Number(k.now) * share),
        b = t && t.share > 1.01 ? made(() => build(c.k, c.e, t.plan, rough)) : undefined;
      if (!t || !b) return undefined;
      const hot = hottest(b, id);
      return hot < 0.96 && hot < now ? { t, fan: !!(b.kit?.gear.cool as { fan?: number } | undefined)?.fan } : undefined;
    };
    // A third bigger, one way at a time. If that does it, less may do as well.
    for (const share of [1.35, 1.6])
      for (const k of l) {
        if (good.length >= 2 || late()) break;
        const one = good.some((g) => g.t.knob.key === k.key) ? undefined : cool(k, share);
        if (one) good.push([1.1, 1.2].reduce<typeof one | undefined>((had, less) => had ?? cool(k, less), undefined) ?? one);
      }
    good.sort((a, b) => a.t.share - b.t.share);
    for (const g of good) yield { key: `cool-${g.t.knob.key}`, says: `${g.t.says}${g.fan ? ", which leaves room for a small fan" : ", so its heat gets out"}`, looks: differs(g.t), plan: g.t.plan };
    if (good.length) return;
    // Less of something that isn't the box: a smaller screen may do with a smaller computer.
    const coolFor = (late: () => boolean) => (p: Plan) => {
        const b = late() ? undefined : made(() => build(c.k, c.e, p, rough));
        return !!b && hottest(b, id) < 0.96;
      },
      cooler = coolFor(patience(40000, 10));
    for (const u of takenBack(c.plan, cooler)) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
    for (const k of numbersOf(c.plan, /./)) {
      if (k.key in c.plan.tune || l.some((x) => x.key === k.key)) continue;
      const g = [0.75, 0.5].map((x) => turned(c.plan, k, Number(k.now) * x)).find((t) => t && cooler(t.plan));
      if (g) yield { key: `less-${k.key}`, says: `${g.says}, which needs less inside`, plan: g.plan, less: differs(g) };
    }
    // Or whatever makes the heat has to go. However long the others took, there's time left for this.
    const bare = coolFor(patience(40000, 8));
    for (const w of without(c.plan)) if (bare(w.plan)) yield { key: `without-${w.part}`, says: w.says, plan: w.plan, less: w.less };
  },
};
