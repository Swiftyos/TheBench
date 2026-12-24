// Parts cut out of flat stuff: plywood, MDF, hardboard, acrylic. Whatever has a face to lie on asks for a panel square to it, so a part whose places all lie in one flat slab is one panel (flat.ts), and anything else is several, joined to each other (panels.ts). again.ts tries a finished one with other pushes.
import type { V2 } from "../../machine/solid";
import { finding } from "../../lab/finding";
import { len, unit } from "../../sim/engine";
import { cost, cuts, stock } from "../shop";
import { isNo, type Ask, type Gear, type Made, type No, type Way, type Workshop } from "../types";
import { again } from "./again";
import { bare, boxOf, fitting, flat, got, into, minutesOf, named, near, nearer, nearest, no, on2, oneSlab, onPaper, picks, planeOf, sheetsFor, SPIN, stuffOf, sum, WORK, type Pick, type Spend } from "./flat";
import { hopeless, planned, roughly, type Planned } from "./panels";

/** What no sheet does, whatever it holds. */
function never(a: Ask): No | null {
  if (a.cover) return no("One flat panel doesn't close anything in.", { do: "split", says: "A case could, with this part inside it." }); if (a.hum) return no(`It mustn't ring under ${a.hum} Hz, and nobody has worked that out for sheet yet.`); if (!a.holds.some((h) => !bare(h))) return no("There's nothing here to hold.");
  const lost = a.holds.findIndex((h, n) => bare(h) && (a.still.some((z) => z.a === n || z.b === n) || a.cases.some((c) => c.on.some((q) => q.hold === n && len(q.f) + len(q.m) * 1000 > 0.01)))); return lost < 0 ? null : no(`Something leans on the opening for ${named(a, lost)}, and there's nothing there to lean on.`);
}
type Rough = { p: Pick; total: number; kg: number; /** It takes more than one panel. */ many: boolean; /** The hardest any of those would work, next to what it may, as far as anybody can say yet. */ hard?: number; /** What it would come to if that were no trouble. */ low?: number };
/** What each sheet would come to on paper if all of it were one panel. */
function onList(a: Ask, shop: Workshop): Rough[] | No {
  const l = picks(a, shop); if (isNo(l)) return l; const h = a.holds.filter((x) => !bare(x)), idx = a.holds.flatMap((x, i) => (bare(x) ? [] : [i])), n0 = h.find((x) => x.kind !== "foot" && x.kind !== "hand") ?? h[0], F = planeOf(unit(n0.out), n0.at), P = h.map((x) => ({ at: on2(F, x.at), hold: into(F, x.at) })), feet = h.flatMap((x, i) => (x.kind === "foot" ? [i] : [])), at = new Map(idx.map((v, i) => [v, i])), cases = a.cases.map((c) => SPIN(F, { ...c, on: c.on.flatMap((o) => (at.has(o.hold) ? [{ ...o, hold: at.get(o.hold)! }] : [])) })), still = a.still.flatMap((z) => (at.has(z.a) && at.has(z.b) ? [{ a: at.get(z.a)!, b: at.get(z.b)!, mm: z.mm }] : [])), b = boxOf(P.map((p) => p.at));
  /* Sheets that only differ in what they're sold as, or what cuts them, come to the same sums. */ const sums = new Map<string, ReturnType<typeof onPaper>>(); return l.map((p): Rough => { const s = stuffOf(a, p, 0.75), least = Math.max(15, p.cut.web), k = JSON.stringify([p.T, least, s]), q = sums.get(k) ?? onPaper(P, feet, cases, p.T, s, still, least, !feet.length); sums.set(k, q); const wide = Math.max(q.wide, 15), area = sum(q.edges.map((e) => (near(P[e.a].at, P[e.b].at) + e.w) * e.w)) || 900, box: V2 = [Math.max(b.w + 25, wide), Math.max(b.h + 25, wide)], sheets = sheetsFor(p, Array.from({ length: p.n }, () => box)), mm2 = p.any ? Math.min(area * 1.15, box[0] * box[1]) : box[0] * box[1], kg = mm2 * p.T * s.rho * 1e-9, m = minutesOf(p.cut, p.n * 2 * (box[0] + box[1])); return { p, kg, many: false, total: sheets && wide < 400 ? cost({ buy: sheets.price, hands: m.hands + 2 + (p.n - 1) * 4, machine: m.machine, kg }, shop, a.gram).total : Infinity }; });
}
const small = no("No sheet that shops sell is big enough for it.");
/** What one of those comes to with everything held on, as one panel or as several. Or why it won't do. */
function whole(a: Ask, shop: Workshop, x: Rough): Rough | No {
  const one = oneSlab(a, shop, x.p, true), q = isNo(one) ? ((got.get(one) ?? 0) >= 2 ? roughly(a, shop, x.p) : one) : x.total < Infinity ? { total: x.total, kg: x.kg } : small; if (isNo(q)) return q;
  const on = fitting(a, shop, x.p, true); return { p: x.p, kg: q.kg, total: q.total + on, many: isNo(one), ...("hard" in q ? { hard: q.hard, low: q.low + on } : {}) };
}
/** Why none of them will do: what the one that got furthest says. Those were quick looks, so that one gets a full one, for its reasons and what would help. */
function whyNot(a: Ask, shop: Workshop, l: readonly { p: Pick; q: No }[]): No { let why: No | null = null, first: Pick | null = null; for (const { p, q } of l) { const w = nearer(why, q); if (w !== why) { why = w; first = p; } } const full = first ? oneSlab(a, shop, first) : null; return full && isNo(full) && (got.get(full) ?? 0) < 2 ? full : (why ?? small); }
/** Every sheet that could do, as one panel or as several, and what that would come to on paper, the cheapest first. Or why none of them will. */
function could(a: Ask, shop: Workshop): Rough[] | No {
  const n = never(a); if (n) return n; const l = onList(a, shop); if (isNo(l)) return l; const out: Rough[] = [], nos: { p: Pick; q: No }[] = []; for (const x of l) { const q = whole(a, shop, x); if (isNo(q)) nos.push({ p: x.p, q }); else out.push(q); }
  return out.length ? out.sort((x, y) => x.total - y.total || x.kg - y.kg) : whyNot(a, shop, nos);
}
/** How many sheets get worked out as one panel, at most, and how many with several panels get planned once there's a price to beat, and drawn once one holds. */ const TRIES = 12, DRAWN = 3;
/** Once something holds, another plan only gets drawn if it would save this much of the price. */ const SAVES = 0.03; /** How much dearer than the cheapest plan in hand another one may be. */ const SPARE = 1.2;

/** Whoever has a laser has a saw as well, and rectangles take far less working out than what goes round curves. So until something holds, sheets that only get sawn go first, for up to this much of the time. The other way round, thin sheets that never held used all of it up, and a stand came out a third dearer for having a laser. */ const SAWN = 0.6;

/** The cheapest part in several panels. Whichever sheet looks cheapest on paper gets planned next, until the cheapest plan there is beats what's left on paper. That one gets drawn. If it doesn't come through with everything drawn, the sheets it had pushed out get their go after all. */
function cheapest(a: Ask, shop: Workshop, g: Gear, l: readonly Rough[], spend: Spend, best: Made | null, why: No | null): Made | No {
  const plans: Planned[] = [], first = (l: Planned[]) => l.reduce<Planned | null>((p, q) => (!p || q.total < p.total || (q.total === p.total && q.kg < p.kg) ? q : p), null), drop = (p: Planned) => { plans.splice(plans.indexOf(p), 1); p.free(); };
  let rest = l.map((x) => ({ ...x, /** What it had to beat the last time it was planned. */ had: -1 })), told: Spend["asks"], bent: number | undefined, drawn = 0, after = 0, misses = 0; try {
    for (;;) {
      // Once one of them has been looked at, what its joints pass on says more about the others than the first guess did.
      if (spend.asks !== told || spend.bends !== bent) { told = spend.asks; bent = spend.bends; rest = rest.map((x) => { const r = roughly(a, shop, x.p, spend); return isNo(r) ? x : { ...x, kg: r.kg, hard: r.hard, total: r.total + fitting(a, shop, x.p, true), low: r.low + fitting(a, shop, x.p, true) }; }).sort((p, q) => p.total - q.total || p.kg - q.kg); }
      const kept = (1 - SAWN) * WORK, due = !best && spend.work > kept && rest.some((x) => x.p.any) && rest.some((x) => !x.p.any && x.had < 0), now = best?.cost.total ?? Infinity, worth = now * (1 - SAVES), top = first(plans.filter((p) => !p.stale)), late = first(plans.filter((p) => p.stale)), under = Math.min(worth, top?.total ?? Infinity);
      // A plan with nothing but rectangles gets drawn as soon as it's the cheapest: that's quick, and it shows what the others have to bear.
      const more = top?.plain && top.total < worth ? false : under < Infinity ? after < TRIES && spend.work > 0.3 * WORK : spend.work > 0;
      // A sheet that was turned down when it had something cheaper to beat gets another go only when it may cost a good deal more, and after those nobody has looked at. And once two have been turned down and nothing holds yet, one with plenty to spare goes first.
      const open = more ? rest.filter((x) => (x.low ?? x.total * 0.8) < under && x.had < 0.85 * under && !(due && x.p.any)) : [], fresh = open.filter((q) => q.had < 0), x = (under === Infinity && misses > 1 ? fresh.find((q) => (q.hard ?? 1) < 0.5) : undefined) ?? fresh[0], y = open.find((q) => q.had >= 0), next = x && y ? (y.total * 1.5 < x.total ? y : x) : (x ?? y);
      if (next) { /* A plan that isn't drawn yet may still be turned down, so one that costs a little more is worth having in hand. */ const cap = Math.min(worth, (top?.total ?? Infinity) * SPARE), p = planned(a, shop, g, next.p, Object.assign(spend, { keep: due ? kept : 0 }), cap); if (under < Infinity) after++; if (!isNo(p)) plans.push(p); else { why = nearer(why, p); misses++; } if (!isNo(p) || cap === Infinity || hopeless.has(p)) rest.splice(rest.indexOf(next), 1); else next.had = cap; continue; }
      /** Whether there's time for one that comes to this. The more it saves, the longer it may take. */ const time = (total: number) => total < worth && spend.work > (best ? total / now - 0.8 : drawn ? -0.25 : -1) * WORK;
      // One whose drawing was turned down gets its second look when nothing in hand is cheaper, or there's plenty of time.
      if (late && late.total < under && time(late.total) && (!top || spend.work > 0.4 * WORK)) { if (!late.look(under)) drop(late); continue; }
      if (!top || !time(top.total) || (best && !top.plain && drawn >= DRAWN)) break;
      if (!top.plain) drawn++; const m = top.draw(); if (isNo(m)) { why = nearer(why, m); top.miss(m); } else { if (m.cost.total < now) best = m; drop(top); }
    }
  } finally { plans.forEach((p) => p.free()); }
  return best ?? why ?? no("No sheet that shops sell is big enough for it.");
}

export const sheet: Way = {
  id: "sheet", name: "Cut from sheet",
  can(shop) { const l = stock(shop, { form: "sheet" }); if (l.length) return true; const c = cuts(shop, "softply", 5, "straight"); return isNo(c) ? c : no("Nothing flat that shops sell fits the tools you've ticked."); },
  guess(a, shop) {
    const c = this.can(shop); if (isNo(c)) return c; const n = never(a); if (n) return n; const l = onList(a, shop); if (isNo(l)) return l; let best: Rough | null = null; const nos = new Map<Pick, No>();
    // Holding things on only adds to a price. So once one panel does, a sheet that's dearer than that before anything is held on needn't be looked at.
    for (const x of [...l].sort((x, y) => x.total - y.total)) { if (best && !best.many && x.total > best.total) break; const q = whole(a, shop, x); if (isNo(q)) nos.set(x.p, q); else if (!best || q.total < best.total || (q.total === best.total && q.kg < best.kg)) best = q; }
    return best ? { total: best.total, kg: best.kg } : whyNot(a, shop, l.map(({ p }) => ({ p, q: nos.get(p)! })));
  },
  bid(a, shop, g) {
    const c = this.can(shop); if (isNo(c)) return c; const l = could(a, shop); if (isNo(l)) return l; const spend: Spend = { work: WORK }; let best: Made | null = null, why: No | null = null, tries = 0;
    for (const x of l) { if (x.many) continue; if ((best && x.total * 0.8 >= best.cost.total) || tries++ >= TRIES || spend.work <= 0) break; const m = flat(a, shop, g, x.p, spend, best?.cost.total ?? Infinity); if (isNo(m)) why = nearer(why, m); else if (!best || m.cost.total < best.cost.total) best = m; }
    const m = cheapest(a, shop, g, l.filter((x) => x.many), spend, best, why), q = isNo(m) ? nearest(a, shop, g, spend) : null; return q ? [q] : isNo(m) ? m : [m];
  },
  prove(m, a, shop, g) { const n = never(a); return n ? [finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, value: 1, limit: 0, unit: "times what it may", better: "less", says: n.no, how: "The finished part, with the new pushes on it." })] : again(m, a, shop, g); },
};
