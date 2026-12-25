// When it can't be had as it was asked for, the nearest that can: "Load it with 8 kg at most, not 12". Each offer gives up one thing and keeps the rest. None is ever done without asking.
import { miss } from "../brief";
import { wanted } from "../fixes";
import { type Knob, knobs, type Must, type Plan, partName, say, turn } from "../plan";
import { may } from "../style";
import { badness, type Seen } from "./gauge";
import { along, empty, further, hunt, isNum, type Num, type Purse, purse, snap, told, turned } from "./hunt";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { type Bout, boutOf, isGiven, mirrors, reads, remedyOf, settings, touchable } from "./settings";
import { instead, list, low, shown, swap, swaps } from "./toll";

const last = (key: string) => key.split(".").pop()!;
/** A round number this design still keeps to: 8.37 kg becomes 8.3 if it's to hold at least that, and 8.4 if it may weigh that at most. */
export function round(v: number, op: Must["op"]): number {
  if (!v) return v;
  const by = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1),
    fine = [1, 2, 5].map((k) => (by * k) / 10).find((s) => s >= Math.abs(v) * 0.004) ?? by,
    n = v / fine;
  return Number(((op === ">=" ? Math.floor(n + 1e-6) : op === "<=" ? Math.ceil(n - 1e-6) : Math.round(n)) * fine).toPrecision(4));
}
/** The same wish with a number it can keep to. */
const settled = (m: Must, v: number): Must => ({ ...m, value: v, words: `${say(v, m.unit)}${m.op === ">=" ? " or more" : m.op === "<=" ? " at most" : ""}` });
const withMusts = (p: Plan, musts: Must[]): Plan => ({ ...p, brief: { ...p.brief, musts } });
/** A wish about a setting goes with it when it's turned, except the one that's being seen to. */
const keeping = (p: Plan, i: Issue): Plan => {
  const ks = knobs(p);
  return withMusts(
    p,
    p.brief.musts.map((m) => {
      const k = ks.find((x) => isNum(x) && (x.key === m.id || last(x.key) === last(m.id)) && (x.unit ?? "") === m.unit),
        v = Number(k?.now);
      return k && `ask-${m.id}` !== i.id && miss(m, v) > 0.001 ? settled(m, v) : m;
    }),
  );
};
/** `gives` is how much of what was given it takes away, as a share. */
type Offer = { r: Remedy; gives: number; s?: Seen };
const LOAD = /carr|load|lift|hold|heaviest|the most/i;
/** The same thing is only said once, however it was measured: "pages 116, not 160" says it. */
const both = (a: string, b?: string) => {
  const what = (t: string) => t.replace(/ [\d$−-].*$/, "");
  return [a, ...(b && !a.includes(b) && !b.includes(a) && what(a) !== what(b) ? [b] : [])].filter(Boolean).join(", and ");
};
/** An offer in words, from the settings it turns: which of them were given, and what else it does. */
function said(b: Bout, c: Case, s: Seen): Remedy {
  const l = turned(c.plan, s.plan),
    [one] = l,
    r = remedyOf(b, c, s),
    less = list(l.filter(({ k }) => isGiven(k, b.spare)).map(({ k, to }) => low(swap(k, to).replace(":", "")))),
    load = l.length === 1 && isNum(one.k) && one.k.unit === "kg" && Number(one.to) < Number(one.k.now) && LOAD.test(`${one.k.name} ${one.k.says}`);
  return { ...r, says: load ? `Load it with ${shown(one.k, one.to)} at most, not ${shown(one.k, one.k.now)}` : r.says, less: both(less, r.less) || r.says };
}

function* offers(i: Issue, c: Case, b: Bout, p: Purse): Generator<null, Offer[]> {
  const out: Offer[] = [],
    { musts } = c.plan.brief,
    mine = musts.find((m) => `ask-${m.id}` === i.id),
    from = b.best === b.start ? [b.start] : [b.start, b.best],
    /** Settles for another number where they gave one. */
    settle = (s: Seen, m: Must, v: number) => {
      const to = settled(m, round(v, m.op)),
        plan = withMusts(
          s.plan,
          musts.map((x) => (x === m ? to : x)),
        ),
        did = swaps(c.plan, s.plan),
        r = remedyOf(b, c, { ...s, plan }),
        short = instead(to.value, m.value, m.unit);
      out.push({ r: { ...r, key: `less-${m.id}-${to.value}`, says: `${m.label}: ${short}${did ? `. ${did}` : ""}`, less: both(`${low(m.label)} ${short}`, r.less) }, gives: Math.abs(to.value / m.value - 1) + (r.less ? 0.1 : 0) });
    };
  // The number itself, as near as the best version gets to it, and as near as it is already.
  if (mine)
    for (const s of from) {
      const v = reads(s.plan, s.ms, mine),
        // Getting only a little nearer isn't worth changing anything for, and nor is half the size it was.
        worth = s === b.start || (badness(s) < badness(b.start) * 0.75 && turned(c.plan, s.plan).every(({ k, to }) => !isNum(k) || Math.abs(Number(to) - Number(k.now)) <= Math.abs(Number(k.now)) / 2));
      if (v !== undefined && s.rest <= 1e-3 && worth) settle(s, mine, v);
    }
  // It's made for that number, so how far can it be turned before something else gives?
  for (const { m, k, to } of mirrors(i, c, b.was)) {
    let [ok, no] = [Number(k.now), to],
      top: Seen | undefined;
    while (Math.abs(no - ok) > Math.max(k.step * 1.01, Math.abs(ok) * 0.03) && !empty(p)) {
      const v = snap(k, (ok + no) / 2);
      if (v === ok || v === no) break;
      const s = b.g(turn(c.plan, { [k.key]: v }));
      p.goes++;
      yield null;
      if (s && s.rest <= 1e-9 && s.over < b.start.over) {
        ok = v;
        top = s;
      } else no = v;
    }
    const v = top && reads(top.plan, top.ms, m);
    if (top && v !== undefined) settle(top, m, v);
  }
  // Another wish that stands in the way, given up only as far as it has to be.
  for (const m of musts) {
    if (m === mine || empty(p)) continue;
    const bare = b.g(
      withMusts(
        c.plan,
        musts.filter((x) => x !== m),
      ),
    );
    p.goes++;
    yield null;
    if (!bare) continue;
    const { cures } = badness(bare) <= 1e-9 ? { cures: [bare] } : yield* hunt(b.g, bare, i, { knob: (k) => touchable(k) && !isGiven(k, b.spare), pick: (k, to) => may(k, to, b.own) !== "no" && b.fits(k, to) }, b.was, p, 2),
      [s] = cures,
      v = s && reads(s.plan, s.ms, m);
    if (v !== undefined && miss(m, v) > 0) settle(s, m, v);
  }
  // An animal or a person in another shape of body is another look altogether. Nobody would call that a fix, but it may be what works.
  for (const k of b.own ? knobs(c.plan) : [])
    if ("pick" in k && touchable(k))
      for (const to of Object.keys(k.pick)) {
        if (to === String(k.now) || empty(p) || may(k, to, true) !== "no" || may(k, to) === "no") continue;
        const s = b.g(turn(c.plan, { [k.key]: to }));
        p.goes++;
        yield null;
        if (s && badness(s) <= 1e-9) out.push({ r: { ...said(b, c, s), key: `less-${k.key}=${to}` }, gives: 0.6 });
      }
  // "Reaches 62 km/h, not 65 km/h" is about the setting that says 65.
  const titled = new Set((i.name.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replace(/,/g, "")))),
    named = (k: Knob) => isNum(k) && titled.has(Number(k.now));
  // Each thing that was given, on its own: from how it is now, then from the best version there was.
  for (const k of knobs(c.plan)
    .filter((x) => touchable(x) && isGiven(x, b.spare))
    .sort((x, y) => Number(named(y)) - Number(named(x)) || Number(y.locked) - Number(x.locked) || told(i, i.finding, y) - told(i, i.finding, x))) {
    if (empty(p)) break;
    if (isNum(k))
      for (const at of from) {
        const now = knobs(at.plan).find((x) => x.key === k.key);
        if (!now || !isNum(now)) continue;
        const s = yield* along(b.g, at, now, p, (q, v) => keeping(turn(q, { [k.key]: v }), i));
        if (!s || badness(s) > 1e-9) continue;
        const v = Number(knobs(s.plan).find((x) => x.key === k.key)?.now);
        out.push({ r: { ...said(b, c, s), key: `less-${k.key}` }, gives: Math.abs(v - Number(k.now)) / Math.max(k.step, k.max - k.min) + (turned(c.plan, s.plan).length - 1) * 0.1, s });
        break;
      }
    else if ("pick" in k)
      for (const to of Object.keys(k.pick)) {
        if (to === String(k.now) || empty(p) || may(k, to, b.own) === "no" || !b.fits(k, to)) continue;
        const s = b.g(turn(c.plan, { [k.key]: to }));
        p.goes++;
        yield null;
        if (s && badness(s) <= 1e-9) out.push({ r: { ...said(b, c, s), key: `less-${k.key}=${to}` }, gives: 0.5 });
      }
  }
  // Pushed a long way from what it was drawn at, in several ways at once. Then all of them go back together, no further than they have to. It comes after every other offer.
  const off = knobs(c.plan).filter((k): k is Num => touchable(k) && isNum(k) && typeof k.usual === "number" && Math.abs(Number(k.now) - k.usual) >= k.step);
  let back = 0;
  if (off.length > 1)
    for (const by of [0.25, 0.5, 0.75, 1]) {
      const s = b.g(keeping(turn(c.plan, Object.fromEntries(off.map((k) => [k.key, snap(k, Number(k.now) + (Number(k.usual) - Number(k.now)) * by)]))), i));
      yield null;
      if (!s || badness(s) > 1e-9) continue;
      const l = turned(c.plan, s.plan).map(({ k, to }) => low(swap(k, to).replace(":", ""))),
        few = l.length > 3 ? `${l.slice(0, 2).join(", ")} and ${l.length - 2} more like that` : list(l);
      out.push({ r: { key: `less-usual-${by}`, says: by === 1 ? `Go back to its usual sizes: ${few}` : `Go part of the way back to its usual sizes: ${few}`, plan: s.plan, less: few }, gives: 2 + by });
      // All the way back is there as well, in case the smaller step upsets something only the full checks see.
      if (++back > 1) break;
    }
  // Last, a part they asked for.
  for (const x of wanted(c.plan)) {
    if (empty(p) || out.length > 2) break;
    const s = b.g({ ...c.plan, extras: c.plan.extras.filter((y) => y !== x) }),
      name = partName(c.plan, x);
    p.goes++;
    yield null;
    if (s && badness(s) <= 1e-9) out.push({ r: { ...remedyOf(b, c, s), key: `less-no-${x}`, says: `Take off the ${name}`, less: `no ${name}` }, gives: 1 });
  }
  return out;
}

export const asked: Mender = {
  id: "asked",
  knows: settings.knows,
  *tries(i, c) {
    const b = boutOf(c, i);
    if (!b) return;
    // Less time than the loop ever gives one issue, or its time would be up before there's anything to offer.
    const mine = b.later.map(({ r, pain }): Offer => ({ r, gives: pain })),
      all = [...mine, ...(yield* offers(i, c, b, purse(5000, 18)))].sort((x, y) => x.gives - y.gives),
      had = new Set<string>();
    for (const { r, s } of all) {
      if (had.has(r.less ?? "")) continue;
      had.add(r.less ?? "");
      yield r;
      // The smallest step back may upset something only the full checks see. A bigger one may not.
      for (const by of s ? [0.25, 0.8] : []) {
        const t = further(b.g, c.plan, s!, by, (q) => keeping(q, i));
        yield null;
        if (t) yield { ...said(b, c, t), key: r.key };
      }
    }
  },
};
