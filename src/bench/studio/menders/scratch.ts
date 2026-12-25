// A design made from scratch, or drawn, is mended piece by piece: what the finding itself says would do it, then small changes to the piece it's about, then two of those together.
import { exactly } from "../../draw/build";
import { drawnOf } from "../../draw/idea";
import { type Check, strong } from "../checks";
import { toTry, type Try } from "../cures";
import { unfinished } from "../fixes";
import { dropPiece, drewOf, piecesOf } from "../pieces";
import { build, fromScratch, type Made, type Plan } from "../plan";
import { badness, type Seen } from "./gauge";
import { empty, purse, turned } from "./hunt";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { type Bout, boutOf } from "./settings";
import { list, swap, toll } from "./toll";

/** Whether anybody would see it. A thicker board, or one more bolt, they wouldn't. Another material, another place or a new piece, they would. */
const plain = (t: Try) => /^(thick|count|drawn|out)-/.test(t.key) || /^(Stuck|Sewn) on/.test(t.log.pick) || t.log.what === "The most it has to hold";
const sayLow = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** "Make the base 230 mm deep. It's 156 mm" is a finding's way to put it. On a button it's "Make the base 230 mm deep, not 156 mm". Made deeper twice over, it's only said once. */
function told(l: Try[]): string {
  const all: { says: string; not?: string; about: string }[] = [];
  for (const t of l) {
    const [, says, not] = /^(.*\d.*)\. It's (.+)$/.exec(t.says) ?? [undefined, t.says],
      about = says.replace(/\d[\d.,]*/g, "#"),
      had = not ? all.find((x) => x.about === about) : undefined;
    if (had) had.says = says;
    else all.push({ says, ...(not ? { not } : {}), about });
  }
  return all.map((x, n) => (n ? sayLow(x.says) : x.says) + (x.not ? `, not ${x.not}` : "")).join(", and ");
}
/** What they set by hand that it changes. A finding may ask for a piece to be bigger when its size is one of those, and then it's theirs to say. */
const theirs = (from: Plan, to: Plan): string | undefined => {
  const l = turned(from, to).filter(({ k }) => k.locked || from.locked.includes(k.key));
  return l.length ? list(l.map(({ k, to: v }) => sayLow(swap(k, v)).replace(":", ""))) : undefined;
};
/** What it costs. What the finding itself asked for may cost something, because without it the thing isn't safe. */
function cost(b: Bout, c: Case, l: Try[], s: Seen): Pick<Remedy, "looks" | "less" | "told"> {
  const t = toll(c.plan, s.plan, b.was, s.ms, b.own),
    seen = l.filter((x) => !plain(x)),
    looks = seen.length ? sayLow(told(seen)) : t.looks,
    less = l.some((x) => x.log.pick === "Outdoors only") ? "it's for outdoors only" : (theirs(c.plan, s.plan) ?? (l.every((x) => x.told) ? undefined : t.less));
  return { ...(looks ? { looks } : {}), ...(less ? { less } : l.every((x) => x.told) ? { told: true } : {}) };
}
const logged = (i: Issue, l: Try[], p: Plan): Plan => ({ ...p, log: [...p.log, ...l.map((t) => ({ who: "bench" as const, what: t.log.what, pick: t.log.pick, because: `${i.name}. ${i.says}` }))] });

/** Pieces that touch nothing are moved to where they touch: all of them together, since moving one can leave another behind, and then one at a time. */
function* drawnBack(i: Issue, c: Case): Generator<Remedy | null> {
  let plan = c.plan;
  const did: Try[] = [],
    seen = new Set<string>();
  for (let n = 0; n < 12; n++) {
    const next = unfinished(c.k, plan).flatMap((x) => {
      const [t] = seen.has(x.says) ? [] : [...toTry(plan, x, c.k)];
      seen.add(x.says);
      return t ? [t] : [];
    })[0];
    yield null;
    if (!next) break;
    did.push(next);
    plan = next.plan;
  }
  const remedy = (l: Try[], p: Plan): Remedy => {
    const less = theirs(c.plan, p);
    return { key: l.map((t) => `${t.key}=${t.to}`).join("+"), says: list(l.map((t, n) => (n ? sayLow(t.says) : t.says))), plan: logged(i, l, p), ...(less ? { less } : {}) };
  };
  if (did.length > 1) yield remedy(did, plan);
  if (i.check) for (const t of toTry(c.plan, i.check, c.k)) yield remedy([t], t.plan);
  // Several of a kind that each want to go another way can't be moved in one go. It can be made without them.
  const d = drewOf(c.plan);
  if (!d) return;
  const all = drawnOf(d),
    adrift = exactly(c.k, all).exact.faults.flatMap((f) => all.pieces.filter((x) => x.line === f.line && /touch(?:es)? nothing/.test(f.says)).slice(0, 1)),
    names = [...new Map(adrift.map((x) => [x.id, x.name.toLowerCase()])).entries()];
  let bare = c.plan;
  for (const [id] of names) bare = dropPiece(bare, id).plan;
  if (names.length && bare !== c.plan) yield { key: "out", says: `Make it without the ${list(names.map(([, n]) => n))}`, plan: bare, less: `no ${list(names.map(([, n]) => n))}` };
}

export const scratch: Mender = {
  id: "scratch",
  knows: (i, c) => fromScratch(c.plan) && !!(i.check ?? i.finding) && !/^(ask|note|cannot|works|fit)(-|$)/.test(i.id),
  *tries(i, c) {
    if (/^drawn-/.test(i.id)) return yield* drawnBack(i, c);
    const b = boutOf(c, i);
    if (!b) return;
    const check = i.check ?? ({ id: i.id, group: "strength", name: i.name, state: "stop", says: i.says, over: i.bad, finding: i.finding } satisfies Check),
      p = purse(9000, 24),
      half: { s: Seen; l: Try[] }[] = [],
      later: Remedy[] = [];
    // Pieces that nothing holds in one version, and that something held before.
    const adrift = (m: Made) => strong(c.e, m, "fit").filter((x) => x.state === "stop" && x.id.startsWith("hold-")),
      before = new Set(adrift(c.made).map((x) => x.id)),
      fresh = (plan: Plan) => adrift(build(c.k, c.e, plan)).find((x) => !before.has(x.id));
    const look = function* (plan: Plan, x: Check, had: Try[]): Generator<Remedy | null> {
      for (const t of toTry(plan, x, c.k)) {
        if (empty(p)) return;
        p.goes++;
        const s = b.g(t.plan),
          l = [...had, t];
        yield null;
        if (!s) continue;
        if (badness(s) > 1e-9) {
          if (badness(s) < badness(b.start) * 0.97) half.push({ s, l });
          if (badness(s) < badness(b.best) - 1e-6 && !had.length) b.best = s;
          continue;
        }
        // Moving one piece may leave the next with nothing to hold it. Putting that right belongs to the same cure.
        const next = i.id.startsWith("hold-") ? fresh(s.plan) : undefined;
        if (next) {
          if (had.length < 2) yield* look(s.plan, next, l);
          continue;
        }
        const r: Remedy = { key: l.map((y) => `${y.key}=${y.to}`).join("+"), says: told(l), plan: logged(i, l, s.plan), ...cost(b, c, l, s) };
        if (r.less || r.looks) later.push(r);
        else yield r;
      }
    };
    yield* look(c.plan, check, []);
    yield* later.splice(0).sort((x, y) => Number(!!x.less) - Number(!!y.less));
    for (const { s, l } of half
      .splice(0)
      .sort((x, y) => badness(x.s) - badness(y.s))
      .slice(0, 3)) {
      if (empty(p)) break;
      yield* look(s.plan, s.check ?? check, l);
      yield* later.splice(0).sort((x, y) => Number(!!x.less) - Number(!!y.less));
    }
    // What nothing holds up can always be left out, if nothing else needs it.
    const spare = i.id.startsWith("hold-") && i.finding?.piece ? piecesOf(c.plan).get(i.finding.piece) : undefined;
    if (spare) {
      const bare = dropPiece(c.plan, spare.id).plan,
        name = sayLow(spare.name);
      if (bare !== c.plan) yield { key: `out-${spare.id}`, says: `Make it without the ${name}`, plan: logged(i, [], bare), less: `no ${name}` };
    }
  },
};
