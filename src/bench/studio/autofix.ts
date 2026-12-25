// The fix button. Every issue goes to the menders who know its kind. Whatever they suggest is built and put through the same checks the issue came from, and it only counts as a fix when the issue is gone and nothing else is new or worse.
import { cleanAdjust } from "../machine/adjust";
import { cleanReshape } from "../machine/reshape";
import { quick, strong, trial, type Check, worst } from "./checks";
import { isCraft } from "./crafting";
import { spent, unfinished } from "./fixes";
import { loadStudies, loadStudy } from "./grown";
import { asked } from "./menders/asked";
import { clearing } from "./menders/clearing";
import { craft } from "./menders/craft";
import { fillers } from "./menders/fillers";
import { heat } from "./menders/heat";
import { held } from "./menders/held";
import { holes } from "./menders/holes";
import type { Case, Issue, Mender, Remedy } from "./menders/kinds";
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
import { unfit } from "./menders/unfit";
import { walls } from "./menders/walls";
import { wiring } from "./menders/wiring";
import { worn } from "./menders/worn";
import { young } from "./menders/young";
import { build, measures, type Made, type Plan } from "./plan";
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
  if (o.run !== false && worst(list) !== "stop") list.push(trial(e, made).check);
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
function behind(c: Case): Issue[] {
  const had = unseen.get(c.made);
  if (had) return had;
  let l: Issue[] = [];
  try {
    const x = trial(c.e, c.made).check;
    if (wrong(x)) l = [{ key: keyOf("card", x.id, x.name), on: "card", id: x.id, name: x.name, says: x.says, bad: Math.max(0.05, x.over), check: x }];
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
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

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
    short = new Set<string>(),
    breath = () => new Promise<void>((go) => setTimeout(go));
  let c = start,
    now = issuesOf(c, { also: o.also });
  const first = now;
  let tried = 0;
  /** One that cured it and upset something else, with what that was. */
  type Half = { r: Remedy; next: Case; upset: string[] };
  type Asked = { it: Iterator<Remedy | null>; held?: Remedy }[];
  const ask = (i: Issue): Asked => menders.filter((m) => m.knows(i, c)).map((m) => ({ it: m.tries(i, c)[Symbol.iterator]() }));
  /** Tries what they come up with for one issue, until it's cured, there are three offers or its time is up. Each thing to try is worked out only when it's wanted: finding the next one may take a search. */
  const work = async (i: Issue, asked: Asked, levels: number[], near: Remedy[], why: string[], share: number, halves: Half[] = []): Promise<boolean> => {
    const t1 = Date.now();
    let cured = false,
      goes = 0;
    const slow = () => !!o.stop?.() || spent(t1, share, goes, 6),
      done = () => cured || near.length >= 3 || slow();
    /** Builds it and puts it through everything. */
    const attempt = async (r: Remedy) => {
      if (near.some((x) => x.key === r.key)) return;
      o.tell?.(0, r.says);
      await breath();
      tried++;
      goes++;
      try {
        // Only what's still there when it's saved and opened again counts.
        const plan = asKept(r.plan),
          next: Case = { ...c, plan, made: make(plan) };
        if (still(next, i, now)) {
          why.push(`${r.says}: it's still there`);
          return;
        }
        const then = issuesOf(next, { also: [...(o.also ?? []), i.on] });
        const before = then.some((x) => x.id === "works" && !now.some((y) => y.id === "works")) ? [...now, ...behind(c)] : now,
          upset = then.filter((x) => (x.key === i.key && !listed(i)) || !noWorse(before, [x])),
          [worse] = upset;
        if (worse) {
          if (!r.less && !listed(i) && upset.length < 3 && halves.length < 3) halves.push({ r, next, upset: upset.map((x) => x.key) });
          why.push(`${r.says}: then ${worse.name}: ${worse.says}`);
          return;
        }
        if (r.less) {
          near.push({ ...r, plan });
          return;
        }
        // A mended print goes on lying the way it did, if it would need far more supports the other way.
        const lies = asItLay(c, next);
        did.push({ issue: i, fix: r });
        c = next;
        now = then;
        cured = true;
        if (!lies) return;
        const laid: Case = { ...next, plan: lies, made: make(lies) },
          also = issuesOf(laid, { also: [...(o.also ?? []), i.on] });
        if (!noWorse(then, also)) return;
        c = laid;
        now = also;
      } catch (x) {
        why.push(`${r.says}: ${x instanceof Error ? x.message : x}`);
      }
    };
    // Offers come from whoever has one ready, then from the last of them, who does nothing else. The others may still be in the middle of a long search for something better.
    const ready = (a: Asked[number]) => Number(!!a.held?.less),
      row = levels[0] < 2 ? asked : [...asked].reverse().sort((a, b) => ready(b) - ready(a));
    for (const level of levels)
      for (const a of row)
        while (!done()) {
          const r = a.held ?? a.it.next().value,
            is = !r || r.less ? 2 : r.looks ? 1 : 0;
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
  let stuck: { issue: Issue; asked: Asked; at: Case; why: string[]; halves: Half[] }[] = [];
  const late = () => !!o.stop?.() || spent(t0, wall, tried, 14);
  /** What couldn't be put right while something else was still wrong may go now that it isn't. */
  const again = () => {
    const l = late() ? [] : stuck.filter((s) => s.at !== c && now.some((x) => x.key === s.issue.key));
    for (const s of l) given.delete(s.issue.key);
    stuck = stuck.filter((s) => !l.includes(s));
    return open();
  };
  for (let l = open(); l.length && !late(); l = open().length ? open() : again()) {
    const [issue] = l,
      asked = ask(issue),
      why: string[] = [],
      halves: Half[] = [];
    given.add(issue.key);
    if (!(await work(issue, asked, [0, 1], [], why, share(l.length + stuck.length), halves))) stuck.push({ issue, asked, at: c, why, halves });
    else if (listed(issue)) {
      // The rest of that list has moved up, so each of them is looked at afresh.
      for (const x of now) if (listed(x)) given.delete(x.key);
      stuck = stuck.filter((x) => !listed(x.issue));
    }
  }
  // One change that cures it may upset something else that has a cure of its own. Then it takes both, or neither.
  const both = new Map<string, Remedy[]>();
  if (!o.once)
    for (const s of stuck) {
      const issue = now.find((x) => x.key === s.issue.key);
      if (!issue || s.at !== c) continue;
      for (const h of s.halves) {
        if (late()) break;
        const r = await autofix(h.next, { ...o, only: h.upset, wall: share(2 * stuck.length), once: true }),
          together = (d: string[]) => [h.r.says, ...d.map(low)].join(", and "),
          looks = [h.r.looks, ...r.did.map((d) => d.fix.looks)].filter(Boolean).join(", and "),
          passes = (x: Case) => {
            const then = issuesOf(x, { also: [...(o.also ?? []), issue.on] });
            return !then.some((y) => y.key === issue.key) && noWorse(now, then) ? then : null;
          };
        tried += r.tried;
        if (!r.left.length) {
          const next: Case = { ...c, plan: r.plan, made: r.made },
            then = passes(next);
          if (!then) continue;
          did.push({ issue, fix: { ...h.r, says: together(r.did.map((d) => d.fix.says)), plan: r.plan, ...(looks ? { looks } : {}) } });
          c = next;
          now = then;
          break;
        }
        // Or the second one gives something up, and that's an offer.
        if (r.left.length === 1)
          for (const n of r.left[0].near)
            try {
              if (passes({ ...c, plan: n.plan, made: make(n.plan) })) both.set(issue.key, [...(both.get(issue.key) ?? []), { ...n, key: `${h.r.key}+${n.key}`, says: together([...r.did.map((d) => d.fix.says), n.says]), ...(looks ? { looks } : {}) }]);
            } catch {
              /* It can't be built like that, so it isn't offered. */
            }
      }
    }
  // What gives something up is only ever offered. It's worked out last, on the design as it is by then, or taking the offer would undo what was put right after it.
  for (const [n, s] of stuck.entries()) {
    const issue = now.find((x) => x.key === s.issue.key),
      near: Remedy[] = s.at === c ? (both.get(s.issue.key) ?? []).slice(0, 3) : [];
    if (!issue) continue;
    const cut = short.has(issue.key);
    if (!o.stop?.()) await work(issue, s.at === c ? s.asked : ask(issue), [2], near, s.why, share(stuck.length - n));
    left.push({ issue, near, why: s.why, ...(cut || short.has(issue.key) ? { short: true as const } : {}) });
  }
  for (const issue of open()) left.push({ issue, near: [], why: ["There was no time left to look"], short: true });
  // Curing one thing can take another with it that nobody had a cure for.
  const wanted = first.filter((x) => !only || only.includes(x.key));
  return { plan: c.plan, made: c.made, did, left: left.filter((l) => now.some((n) => n.key === l.issue.key)), tried, had: wanted.length, gone: wanted.filter((x) => !now.some((y) => y.key === x.key)).length };
}
