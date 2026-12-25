// A piece that nothing holds: brought up to what it should touch and stuck there, stood on something solid instead of over a hole, or swapped for one that comes with its own fixing.
import { glueFor, slack } from "../../lab/any/hold";
import { named, swap } from "../../things/any/edit";
import { firm, read } from "../../lab/any/words";
import { ALIKE, stuckBy } from "../../things/any/stuck";
import { HOLLOW, type Shape } from "../../things/pieces";
import { addPiece, drewOf, nudgePiece, onIdea, piecesOf, reformPiece, stickPiece, type Turned } from "../pieces";
import { build, fromScratch, knobs, turn, type Plan } from "../plan";
import { badness } from "./gauge";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { nudge } from "./nudge";
import { boutOf } from "./settings";
import { list, low } from "./toll";

/** A ring or a frame has nothing in the middle to stand on. */
const SOLID: Partial<Record<Shape, Shape>> = { ring: "disc", frame: "board" };

export const held: Mender = {
  id: "held",
  knows: (i, c) => i.id.startsWith("hold-") && !!i.finding?.piece && fromScratch(c.plan) && !drewOf(c.plan),
  *tries(i: Issue, c: Case) {
    const id = i.finding!.piece!,
      all = piecesOf(c.plan),
      one = all.get(id),
      logged = (p: Plan, what: string, pick: string): Plan => ({ ...p, log: [...p.log, { who: "bench", what, pick, because: `${i.name}. ${i.says}` }] });
    if (!one) return;
    const name = low(one.name),
      many = named(one),
      done = (t: Turned) => t.plan !== c.plan,
      l = slack(c.made).filter((s) => s.parts.some((n) => c.made.m.items[n].piece === id));
    // Some of them are screwed on and the rest were missed. Screws hold a hook better than glue, and one way of doing it is easier than two.
    const mine = c.made.m.items.filter((x) => x.piece === id),
      good = mine.filter((x) => {
        const h = read(x.fix);
        return !!h && firm(h);
      });
    if (good[0]?.fix && good.length < mine.length && !l.some((s) => s.why === "floats")) {
      const t = stickPiece(c.plan, id, ALIKE);
      if (done(t)) yield { key: `alike-${id}`, says: `Fix ${many} on the same way: ${low(good[0].fix)}`, plan: logged(t.plan, one.name, `All fixed the same way: ${low(good[0].fix)}`) };
    }
    const up: Remedy[] = [];
    if (l.some((s) => s.why === "floats")) {
      const n = nudge(c.made, id, (x) => all.get(x)?.n ?? 1);
      yield null;
      if (n) {
        const t = nudgePiece(c.plan, id, n.moves, n.way),
          looks = n.far > 5 ? { looks: `${many} ${one.n > 1 ? "are" : "is"} ${n.way.replace(/, to.*/, "")} from where ${one.n > 1 ? "they were" : "it was"}` } : {},
          by = stuckBy(n.glue);
        if (done(t)) {
          up.push({ key: `up-${id}`, says: `Move ${many} ${n.way}`, plan: logged(t.plan, one.name, `Moved ${n.way}`), ...looks });
          const u = by && stickPiece(t.plan, id, by);
          if (u && u.plan !== t.plan) up.push({ key: `up-${id}-${by}`, says: `Move ${many} ${n.way}, and ${by === "sewn" ? "sew it on" : `stick ${one.n > 1 ? "them" : "it"} on with ${by}`}`, plan: logged(u.plan, one.name, `Moved ${n.way}, and ${by === "sewn" ? "sewn on" : `stuck on with ${by}`}`), ...looks });
          yield* up;
        }
      }
      // Something hollow over a thin post has nothing to rest on. A bar across the end of the post gives it that.
      const under = all.get(one.on[0]) ?? [...all.values()].find((q) => q.id !== id && !q.circuit && q.hi[2] < one.lo[2] + 1 && q.hi[2] > one.lo[2] - 25);
      if (under && HOLLOW.has(one.shape) && !under.circuit) {
        const wide = Math.round(Math.min(one.size[0], one.size[1]) * 0.98),
          t = addPiece(c.plan, { name: "cross bar", shape: "board", of: "steel", size: [Math.max(12, Math.min(30, Math.round(wide / 8))), wide, 3], on: under.name, side: "top", does: `holds up the ${name}` });
        yield null;
        if (done(t)) yield { key: `bar-${id}`, says: `Put a steel bar across the end of the ${low(under.name)}, for the ${name} to rest on`, plan: logged(t.plan, "Cross bar", "Put in"), looks: `a bar under the ${name}` };
      }
      // It may stand right over a hole: the middle of a ring, or of a frame.
      for (const q of all.values()) {
        const to = SOLID[q.shape];
        if (!to || q.circuit) continue;
        const t = reformPiece(c.plan, q.id, to),
          says = `Make the ${low(q.name)} solid, not open in the middle`;
        yield null;
        if (done(t)) yield { key: `solid-${q.id}`, says, plan: logged(t.plan, q.name, "Solid"), looks: low(says) } satisfies Remedy;
      }
    }
    // Held at last, but it tips or gives with all that on it? Then with less on it.
    const load = knobs(c.plan).find((k) => k.key === "load"),
      g = up.length ? boutOf(c, i)?.g : undefined;
    if (load && g && typeof load.now === "number")
      for (const by of [0.8, 0.65, 0.5, 0.35, 0.25]) {
        const kg = Number((load.now * by).toPrecision(2)),
          fits = up.find((r) => {
            const s = g(turn(r.plan, { load: kg }));
            return s && badness(s) <= 1e-9;
          });
        yield null;
        if (!fits) continue;
        yield { key: `${fits.key}-${kg}`, says: `${fits.says}, and load it with ${kg} kg at most`, plan: turn(fits.plan, { load: kg }), less: `it's for ${kg} kg, not ${load.now} kg` };
        break;
      }
    // One thing that floats is often what the next one hangs on, so then they're all put right together.
    let plan = c.plan;
    const did: string[] = [],
      loose: string[] = [];
    let far = 0;
    for (let n = 0; n < 6; n++) {
      const b = n ? build(c.k, c.e, plan) : c.made,
        s = slack(b)[0],
        q = s && b.m.items[s.parts.reduce((x, y) => (b.bulk[y].kg > b.bulk[x].kg ? y : x))].piece,
        p = q ? piecesOf(plan).get(q) : undefined;
      yield null;
      if (!s && n > 1 && did.length > 1) yield { key: "hold-all", says: list(did.map((x, k) => (k ? low(x) : x))), plan: logged(plan, "What nothing held", list(did.map(low))), ...(far > 5 ? { looks: `${list(did.map(low))}` } : {}), ...(loose.length ? { less: `the ${list(loose)} can't be lifted off` } : {}) };
      if (!s || !q || !p) break;
      const name_ = low(p.name),
        go = s.why === "floats" ? nudge(b, q, (x) => piecesOf(plan).get(x)?.n ?? 1) : undefined,
        by = go || s.why === "floats" || s.to < 0 ? undefined : stuckBy(glueFor(b.m.items[s.parts[0]].mat, b.m.items[s.to].mat)),
        t = go ? nudgePiece(plan, q, go.moves, go.way) : by ? stickPiece(plan, q, by) : undefined;
      if (!t || t.plan === plan) break;
      far = Math.max(far, go?.far ?? 0);
      if (by && /\b(loose|lifts)\b/.test(b.m.items[s.parts[0]].fix ?? "")) loose.push(name_);
      did.push(go ? `Move the ${name_} ${go.way}` : `${by === "sewn" ? "Sew" : "Stick"} the ${name_} on${by === "sewn" ? "" : ` with ${by}`}`);
      plan = t.plan;
    }
    if (one.shape === "wheel" && !one.circuit) {
      const t = onIdea(c.plan, (x) => swap(x, id, "castor"));
      yield null;
      if (done(t)) yield { key: `castor-${id}`, says: `Use ${one.n > 1 ? `${one.n} castors` : "a castor"} that ${one.n > 1 ? "screw" : "screws"} on, not ${many}`, plan: logged(t.plan, one.name, "Castors that screw on"), looks: `castors, not ${many}` };
    }
  },
};
