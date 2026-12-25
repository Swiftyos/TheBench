// The fix button. Every issue goes to the menders who know its kind. Whatever they suggest is built and put through the same checks the issue came from, and it only counts as a fix when the issue is gone and nothing else is new or worse.
import { cleanAdjust } from "../machine/adjust";
import { cleanReshape } from "../machine/reshape";
import { quick, sofar, strong, trial, type Check } from "./checks";
import { isCraft } from "./crafting";
import { spent, unfinished } from "./fixes";
import { loadStudies, loadStudy } from "./grown";
import { asked } from "./menders/asked";
import { unsold } from "./menders/bought";
import { clearing } from "./menders/clearing";
import { craft } from "./menders/craft";
import { fillers } from "./menders/fillers";
import { heat } from "./menders/heat";
import { held } from "./menders/held";
import { holes } from "./menders/holes";
import type { Case, Issue, Mender, Remedy } from "./menders/kinds";
import { turned } from "./menders/hunt";
import { room, stands, steady } from "./menders/motion";
import { asItLay } from "./menders/laying";
import { moves } from "./menders/moves";
import { openings } from "./menders/openings";
import { pegs } from "./menders/pegs";
import { prints } from "./menders/prints";
import { rooms } from "./menders/rooms";
import { scratch } from "./menders/scratch";
import { settings } from "./menders/settings";
import { thicker } from "./menders/thicker";
import { tooLate, waitTill } from "./menders/tries";
import { instead, list, low, swap, toll } from "./menders/toll";
import { unfit } from "./menders/unfit";
import { walls } from "./menders/walls";
import { wiring } from "./menders/wiring";
import { worn } from "./menders/worn";
import { young } from "./menders/young";
import { build, type Made, type Measure, measures, type Plan, say } from "./plan";
import { studies, study } from "./study";

export type { Case, Issue, Mender, Remedy } from "./menders/kinds";
/** Who gets asked, in this order. */
export const MENDERS: Mender[] = [young, holes, openings, fillers, moves, pegs, clearing, rooms, walls, wiring, steady, heat, room, stands, worn, unfit, prints, thicker, held, scratch, settings, asked];
/** Every part of an aircraft worked out from its job follows from that job, so nothing is changed on its own. */
const CRAFT: Mender[] = [craft];
/** What was done, what couldn't be, and for those what would work if they gave something up. */
export type Mended = {
  plan: Plan;
  made: Made;
  did: { issue: Issue; fix: Remedy }[];
  left: { issue: Issue; near: Remedy[] /** Why each thing tried was no good. */; why: string[] /** Its time was up before everything had been tried, so nobody can say that nothing works. */; short?: true }[];
  tried: number /** How many issues there were, and how many are gone. */;
  had: number;
  gone: number;
};

/** Studies the page runs by itself. The slow ones only when somebody opens them. */
const QUICK = 6;
/** A warning in a design's own notes, such as "About 12 minutes, not 45", has no number for how far over it is. The card shows it as a fault all the same. */
const wrong = (c: Check) => !c.open && (c.state === "stop" || (c.state === "warn" && (c.over > 0 || c.id.startsWith("note-"))));
/** An issue's number goes up and down with how many others there are, so it's known by its name. So is a note with a number in its title. What a thing says about its own job is shown on the card and as a study, and that's one issue. */
export const keyOf = (on: string, id: string, name: string) => (id.startsWith("fit-") ? `fit|${name}` : /^(same|bits|slack|idle|loose|bare|heat|safe|hold|stand|drawn)-/.test(id) ? id : `${on === "own" ? "card" : on}|${id.startsWith("note-") ? id.replace(/\d[\d.,]*/g, "#") : id}`);
/** A part that differs from its kind since a change goes by a name of its own, "Lip B". What's wrong with it isn't new for that, so it's known by its kind's name. */
const kinned = (made: Made) => {
  const l = made.m.items.filter((i) => i.kin);
  return (key: string): string => {
    if (key.startsWith("same-"))
      return `same-${key
        .slice(5)
        .split("-x-")
        .map((t) => l.find((i) => i.type === t)?.kin ?? t)
        .join("-x-")}`;
    if (!key.startsWith("fit|")) return key;
    return l.reduce((k, i) => {
      const own = i.name.split(",")[0],
        at = k.toLowerCase().indexOf(own.toLowerCase()),
        end = at + own.length;
      return at < 0 || /[a-z]/i.test(k[end] ?? "") ? k : k.slice(0, at) + k.slice(at, end).replace(/ \S+$/, "") + k.slice(end);
    }, key);
  };
};
/** What one study finds. How hard each printed arm and leg works is looked at by itself, and the page runs those too. */
const found = (c: Case, id: string) => (id.startsWith("load-") ? loadStudy(c.e, c.made, c.made, id) : study(c.e, c.made, id, () => {}, c.k)).findings;
/** Everything the page would show as wrong, once each. `run` also puts it through its job in the simulator. */
export function issuesOf(c: Case, o: { run?: boolean; also?: string[] } = {}): Issue[] {
  const { k, e, plan, made } = c,
    out = new Map<string, Issue>(),
    kin = kinned(made),
    put = (x: Issue) => {
      const i = { ...x, key: kin(x.key) };
      const had = out.get(i.key);
      if (!had || i.bad > had.bad) out.set(i.key, { ...had, ...i });
    };
  const list = [...quick(plan, made, measures(made)), ...unfinished(k, plan), ...strong(e, made)];
  if (o.run !== false && sofar(list) !== "stop") {
    const x = trial(e, made).check;
    list.push(x);
    unseen.set(made, failed(x));
  }
  for (const x of list) if (wrong(x)) put({ key: keyOf("card", x.id, x.name), on: "card", id: x.id, name: x.name, says: x.says, bad: Math.max(0.05, x.over), check: x, finding: x.finding });
  for (const s of [...loadStudies(made, made), ...studies(made)]) {
    if (s.advice || !(s.takes <= QUICK || o.also?.includes(s.id))) continue;
    for (const f of found(c, s.id)) if (!f.ok && !f.advice) put({ key: keyOf(s.id, f.id, f.name), on: s.id, id: f.id, name: f.name, says: f.says, bad: 1 / Math.max(0.02, f.margin) - 1, finding: f });
  }
  return [...out.values()].sort((p, q) => q.bad - p.bad);
}
/** What's wrong with a drawing has no name of its own, only a place in a list, and the next one moves up when it's gone. */
const listed = (i: Issue) => i.id.startsWith("drawn-");
/** Whether an issue is still there, by running only what found it. `now` is everything that was wrong before. */
function still(c: Case, i: Issue, now: Issue[]): boolean {
  const kin = kinned(c.made);
  if (listed(i)) return unfinished(c.k, c.plan).length >= now.filter(listed).length;
  if (i.on === "card") {
    const list = /^(ask|note|cannot|young)-/.test(i.id) ? quick(c.plan, c.made) : i.id === "works" ? [trial(c.e, c.made).check] : strong(c.e, c.made);
    return list.some((x) => wrong(x) && kin(keyOf("card", x.id, x.name)) === i.key);
  }
  return found(c, i.on).some((f) => !f.ok && !f.advice && kin(keyOf(i.on, f.id, f.name)) === i.key);
}
/** A design that already fails a check isn't put through its job as well, so what would have gone wrong there isn't in the list. It isn't a fix's fault when it comes to light. */
const unseen = new WeakMap<Made, Issue[]>();
const failed = (x: Check): Issue[] => (wrong(x) ? [{ key: keyOf("card", x.id, x.name), on: "card", id: x.id, name: x.name, says: x.says, bad: Math.max(0.05, x.over), check: x }] : []);
function behind(c: Case): Issue[] {
  const had = unseen.get(c.made);
  if (had) return had;
  let l: Issue[] = [];
  try {
    l = failed(trial(c.e, c.made).check);
  } catch {
    /* It can't be put through it at all, so there's nothing to say. */
  }
  unseen.set(c.made, l);
  return l;
}
/** Nothing new, and nothing that was there already got worse. */
export const noWorse = (was: Issue[], now: Issue[]) => now.every((n) => was.some((w) => w.key === n.key && n.bad <= w.bad * 1.02 + 0.01));

/** The plan as it is once it's been saved and opened again. A change that gets lost on the way hasn't cured anything. */
const asKept = (p: Plan): Plan => ({ ...p, ...(p.reshape ? { reshape: cleanReshape(p.reshape) } : {}), ...(p.adjust ? { adjust: cleanAdjust(p.adjust) } : {}) });
/** What a fix does, in one line. If it changes how the design looks, or what it costs, it says so there: nobody should find that out from the picture or in the shop. */
export const outLoud = (r: Pick<Remedy, "says" | "looks" | "costs">) => `${r.says}${r.looks && !r.says.toLowerCase().includes(r.looks.toLowerCase()) ? `, which changes how it looks: ${r.looks}` : ""}${r.costs ? `. ${cap(r.costs)}` : ""}`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Dearer or heavier by enough to matter to somebody, if not by so much that they have to be asked. */
function dearer(was: Measure[], now: Measure[]): string {
  const up = (id: string, least: number) => {
    const [a, b] = [was, now].map((l) => l.find((m) => m.id === id)?.value ?? 0);
    return a > 0 && b - a > Math.max(least, a * 0.15) ? [b, a] : undefined;
  };
  const price = up("price", 5),
    kg = up("kg", 0.2);
  return list([...(price ? [`its parts cost ${say(price[0], "$")}, not ${say(price[1], "$")}`] : []), ...(kg ? [`it weighs ${instead(kg[0], kg[1], "kg")}`] : [])]);
}
/** What a change comes to for whoever asked for the design, whoever thought of it. Several small ones add up, so what's lost is counted from the design they pressed the button on. A setting they locked is theirs, so turning one is always giving something up. */
function costs(first: Case, c: Case, next: Case, r: Remedy): Remedy {
  const [a, b, z] = [first, c, next].map((x) => measures(x.made)),
    dear = dearer(b, z),
    /* An offer says all it costs as well. */ also = (t: string) => (dear && !/ cost | weighs /.test(` ${t} `) ? `${t}, and ${dear}` : t);
  if (r.less) return { ...r, less: also(r.less) };
  const locked = turned(first.plan, next.plan).filter(({ k }) => first.plan.locked.includes(k.key)),
    /* It was said already, when it was done. */ had = c === first ? undefined : toll(first.plan, c.plan, a, b).less,
    all = had ? toll(c.plan, next.plan, b, z) : toll(first.plan, next.plan, a, z),
    looks = r.looks ?? toll(c.plan, next.plan, b, z).looks,
    less = locked.length ? locked.map(({ k, to }) => low(swap(k, to).replace(":", ""))).join(", ") : all.less;
  // "Make the leg deeper" may turn how deep the whole seat is. Then that's said as well, unless it's the same number and only another name for it.
  const words = `${r.says} ${looks ?? ""} ${less ?? ""}`.toLowerCase(),
    figures = (t: string) => t.match(/\d[\d.,]*\d|\d/g) ?? [],
    there = new Set(figures(words)),
    more = turned(c.plan, next.plan).flatMap(({ k, to }) => {
      const t = low(swap(k, to).replace(":", "")),
        n = figures(t);
      return words.includes(k.name.toLowerCase()) || (n.length > 0 && n.every((x) => there.has(x))) ? [] : [t];
    }),
    says = `${r.says}${more.length ? `, with the ${list(more)}` : ""}`,
    is = { ...r, says, ...(looks ? { looks } : {}) };
  // What it needs to be safe isn't held back for what it costs.
  if (less && (!r.told || locked.length)) return { ...is, less: also(less) };
  const paid = less ? also(less) : dear;
  return { ...is, ...(paid ? { costs: paid } : {}) };
}

/** Puts right what it can, worst first, and carries on until there's nothing left that anybody knows a cure for. */
export async function autofix(
  start: Case,
  o: {
    /** Only these, by key. */ only?: string[];
    tell?: (share: number, says: string) => void;
    stop?: () => boolean;
    wall?: number;
    menders?: Mender[] /** Slower studies somebody has opened. */;
    also?: string[] /** Only one change for each issue, never two that need each other. */;
    once?: true;
    build?: (p: Plan) => Made /** It has to go on looking the same. */;
    same?: true;
  } = {},
): Promise<Mended> {
  const t0 = Date.now(),
    wall = o.wall ?? 60000,
    make = o.build ?? ((p: Plan) => build(start.k, start.e, p)),
    only = o.only?.map(kinned(start.made)),
    menders = o.menders ?? (isCraft(start.plan) ? CRAFT : MENDERS),
    did: Mended["did"] = [],
    left: Mended["left"] = [],
    given = new Set<string>(),
    /** Those that ran out of time. */ short = new Set<string>(),
    /** What looked free until it was built and priced. Then it's only an offer. */ dear = new Set<string>(),
    breath = () => new Promise<void>((go) => setTimeout(go));
  // Each search has a time of its own, and a busy computer gets longer. All of it together may still not keep anybody waiting for minutes. One inside another ends no later than the one it's in.
  const before = waitTill(Number.POSITIVE_INFINITY);
  waitTill(Math.min(before, t0 + wall * 1.5));
  let c = start,
    now = issuesOf(c, { also: o.also });
  const first = now;
  let tried = 0;
  /** One that cured it and upset something else, with what that was. */
  type Half = { r: Remedy; next: Case; upset: string[] };
  type Asked = { it: Iterator<Remedy | null>; held?: Remedy }[];
  const ask = (i: Issue): Asked => {
    const all = menders.filter((m) => m.knows(i, c)),
      own = all.filter((m) => m.alone);
    return (own.length ? own : all).map((m) => ({ it: m.tries(i, c)[Symbol.iterator]() }));
  };
  /** What a change does to everything else: nothing (`then` is what's left), or what it upsets, or that it can't be bought. */
  const judge = (next: Case, i: Issue): { then: Issue[]; upset: Issue[]; no?: string } => {
    const then = issuesOf(next, { also: [...(o.also ?? []), i.on] }),
      was = then.some((x) => x.id === "works" && !now.some((y) => y.id === "works")) ? [...now, ...behind(c)] : now,
      upset = then.filter((x) => (x.key === i.key && !listed(i)) || !noWorse(was, [x]));
    if (upset.length) return { then, upset };
    // A number that's still missed keeps it from being run at all. So it's run here, or a fix could break it and nobody would hear.
    const falls = [...now, ...then].some((x) => x.id === "works") ? [] : behind(next);
    if (falls.length && !behind(c).length) return { then, upset: falls };
    const no = unsold(c.made, next.made);
    return { then, upset, ...(no ? { no } : {}) };
  };
  /** Takes it, or keeps it as an offer if it turns out to give something up. A mended print goes on lying the way it did, if it would need far more supports the other way. */
  const take = (i: Issue, r: Remedy, next: Case, then: Issue[], near: Remedy[]): "done" | "offer" | string => {
    const is = costs(start, c, next, r);
    if (is.less) {
      near.push(is);
      dear.add(r.key);
      return "offer";
    }
    if (o.same && is.looks) return `then it looks different, ${is.looks}`;
    const lies = asItLay(c, next);
    did.push({ issue: i, fix: is });
    c = next;
    now = then;
    if (!lies) return "done";
    const laid: Case = { ...next, plan: lies, made: make(lies) },
      after = issuesOf(laid, { also: [...(o.also ?? []), i.on] });
    if (noWorse(then, after)) {
      c = laid;
      now = after;
    }
    return "done";
  };
  /** Tries what they come up with for one issue, until it's cured, there are three offers or its time is up. Each thing to try is worked out only when it's wanted: finding the next one may take a search. */
  const work = async (i: Issue, asked: Asked, levels: number[], near: Remedy[], why: string[], share: number, halves: Half[] = []): Promise<boolean> => {
    const t1 = Date.now();
    let cured = false,
      goes = 0;
    // One hard one can't have all the time there is, or the easy ones after it are never looked at.
    const slow = () => !!o.stop?.() || tooLate() || Date.now() - t1 > share * 2 || spent(t1, share, goes, 6),
      done = () => cured || (levels.includes(2) && near.length >= 3) || slow();
    /** Builds it and puts it through everything. */
    const attempt = async (of: Remedy) => {
      if (near.some((x) => x.key === of.key)) return;
      // Only somebody who sets a number by hand locks it. A fix that turns one hasn't been told to keep it. And only what's still there when it's saved and opened again counts.
      const r = { ...of, plan: asKept({ ...of.plan, locked: of.plan.locked.filter((x) => c.plan.locked.includes(x)) }) };
      o.tell?.(0, r.says);
      await breath();
      tried++;
      goes++;
      try {
        const next: Case = { ...c, plan: r.plan, made: make(r.plan) };
        if (still(next, i, now)) {
          why.push(`${r.says}: it's still there`);
          return;
        }
        const { then, upset, no } = judge(next, i),
          [worse] = upset;
        if (worse) {
          if (!r.less && !listed(i) && upset.length < 3 && halves.length < 3) halves.push({ r, next, upset: upset.map((x) => x.key) });
          why.push(`${r.says}: then ${worse.name}: ${worse.says}`);
          return;
        }
        if (no) {
          why.push(`${r.says}: ${no}`);
          return;
        }
        const end = take(i, r, next, then, near);
        if (end === "done") cured = true;
        else if (end !== "offer") why.push(`${r.says}: ${end}`);
      } catch (x) {
        why.push(`${r.says}: ${x instanceof Error ? x.message : x}`);
      }
    };
    // Offers come from whoever has one ready, then from the last of them, who does nothing else. The others may still be in the middle of a long search for something better.
    const ready = (a: Asked[number]) => Number(!!a.held && (!!a.held.less || dear.has(a.held.key))),
      row = levels[0] < 2 ? asked : [...asked].reverse().sort((a, b) => ready(b) - ready(a));
    for (const level of levels)
      for (const a of row)
        while (!done()) {
          const r = a.held ?? a.it.next().value,
            is = !r || r.less || dear.has(r.key) ? 2 : r.looks ? 1 : 0;
          a.held = undefined;
          if (r === undefined) break;
          if (r === null) await breath();
          else if (o.same && r.looks) continue;
          else if (is > level) {
            a.held = r;
            break;
          } else if (levels.includes(is)) await attempt(r);
        }
    if (!cured && slow()) short.add(i.key);
    else short.delete(i.key);
    return cured;
  };
  /** A fair share of the time that's left, so one stubborn issue can't use up everybody's. */
  const share = (n: number) => Math.max(6000, (t0 + wall - Date.now()) / Math.max(1, n)),
    open = () => now.filter((x) => !given.has(x.key) && (!only || only.includes(x.key)));
  // What keeps both its looks and what was asked for comes first, from everybody, then what changes its looks.
  let stuck: { issue: Issue; asked: Asked; at: Case; near: Remedy[]; why: string[]; halves: Half[] }[] = [];
  const late = () => !!o.stop?.() || tooLate() || spent(t0, wall, tried, 14);
  /** What couldn't be put right while something else was still wrong may go now that it isn't. */
  const again = () => {
    const l = late() ? [] : stuck.filter((s) => s.at !== c && now.some((x) => x.key === s.issue.key));
    for (const s of l) given.delete(s.issue.key);
    stuck = stuck.filter((s) => !l.includes(s));
    return open();
  };
  try {
    for (let l = open(); l.length && !late(); l = open().length ? open() : again()) {
      const [issue] = l,
        asked = ask(issue),
        near: Remedy[] = [],
        why: string[] = [],
        halves: Half[] = [];
      given.add(issue.key);
      if (!(await work(issue, asked, [0, 1], near, why, share(l.length + stuck.length), halves))) stuck.push({ issue, asked, at: c, near, why, halves });
      else if (listed(issue)) {
        // The rest of that list has moved up, so each of them is looked at afresh.
        for (const x of now) if (listed(x)) given.delete(x.key);
        stuck = stuck.filter((x) => !listed(x.issue));
      }
    }
    // One change that cures it may upset something else that has a cure of its own. Then it takes both, or neither.
    if (!o.once)
      for (const s of stuck) {
        const issue = now.find((x) => x.key === s.issue.key);
        if (!issue || s.at !== c) continue;
        for (const h of s.halves) {
          if (late()) break;
          const r = await autofix(h.next, { ...o, only: h.upset, wall: share(2 * stuck.length), once: true }),
            together = (d: string[]) => [h.r.says, ...d.map(low)].join(", and "),
            looks = [h.r.looks, ...r.did.map((d) => d.fix.looks)].filter(Boolean).join(", and "),
            whole = (says: string, plan: Plan): Remedy => ({ key: h.r.key, says, plan, ...(looks ? { looks } : {}) }),
            passes = (x: Case) => {
              const j = judge(x, issue);
              return j.no || j.upset.length || j.then.some((y) => y.key === issue.key) ? null : j.then;
            };
          tried += r.tried;
          if (!r.left.length) {
            const next: Case = { ...c, plan: r.plan, made: r.made },
              then = passes(next);
            if (then && take(issue, whole(together(r.did.map((d) => d.fix.says)), r.plan), next, then, s.near) === "done") break;
          }
          // Or the second one gives something up, and that's an offer.
          else if (r.left.length === 1)
            for (const n of r.left[0].near)
              try {
                const next: Case = { ...c, plan: n.plan, made: make(n.plan) };
                if (passes(next)) s.near.push(costs(start, c, next, { ...whole(together([...r.did.map((d) => d.fix.says), n.says]), n.plan), key: `${h.r.key}+${n.key}`, less: n.less }));
              } catch {
                /* It can't be built like that, so it isn't offered. */
              }
        }
      }
    // What gives something up is only ever offered. It's worked out last, on the design as it is by then, or taking the offer would undo what was put right after it.
    for (const [n, s] of stuck.entries()) {
      const issue = now.find((x) => x.key === s.issue.key),
        // Offers found on the way still hold if nothing has changed since.
        near = s.at === c ? s.near.slice(0, 3) : [];
      if (!issue) continue;
      const cut = short.has(issue.key);
      if (!o.stop?.() && !tooLate()) await work(issue, s.at === c ? s.asked : ask(issue), [2], near, s.why, share(stuck.length - n));
      if (tooLate()) s.why.push("There was no time left to look any further");
      left.push({ issue, near, why: s.why, ...(cut || short.has(issue.key) || tooLate() ? { short: true as const } : {}) });
    }
    for (const issue of open()) left.push({ issue, near: [], why: ["There was no time left to look"], short: true });
  } finally {
    waitTill(before);
  }
  // Curing one thing can take another with it that nobody had a cure for.
  const wanted = first.filter((x) => !only || only.includes(x.key));
  return { plan: c.plan, made: c.made, did, left: left.filter((l) => now.some((n) => n.key === l.issue.key)), tried, had: wanted.length, gone: wanted.filter((x) => !now.some((y) => y.key === x.key)).length };
}
