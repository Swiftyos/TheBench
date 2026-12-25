// Things that move: motors that swing past the mark or hum, parts that run into each other, and machines that fall over or hardly move.
import { jointOf, jointsOf, loopOf } from "../../lab/control";
import { jointName, type Pose, recorded, used as usedOf } from "../../lab/clash";
import { type Adjust, between, isGroove, roomOf, runsInto, type Span } from "../../machine/adjust";
import type { Item } from "../../machine/model";
import { add, euler, flip, mul, sub, times, turned as spun, unturned, type Vec } from "../../sim/engine";
import { trial } from "../checks";
import { build, type Made, type Plan } from "../plan";
import { study } from "../study";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { adjusted, called, differs, list, made, numbersOf, patience, takenBack, turned, volumeOf, without } from "./tries";

// ---- loops ----
/** A motor that hums or swings past the mark needs other gains. The loop's own sums say which, for every joint that has the trouble, so they're all put right at once. */
export const steady: Mender = {
  id: "steady",
  knows: (i) => /^loop:(?!all)/.test(i.id),
  *tries(_, c) {
    const first: Remedy[] = [];
    // As firm as it was, or with more damping, or halfway between: walking on it, one of them may stand better than another.
    for (const share of [0, 1, 0.5]) {
      const set: Adjust[] = [],
        names: string[] = [];
      for (const j of jointsOf(c.made)) {
        const d = j.drive,
          own = loopOf(jointOf(d, j.inertia, { rub: j.rub, damp: j.damp, load: j.load }), { name: d.name }),
          bad = own.findings.filter((f) => !f.ok).sort((a, b) => a.margin - b.margin)[0],
          fixes = (bad?.fixes ?? []).filter((f) => Object.keys(f.change).length && Object.keys(f.change).every((k) => k === "kp" || k === "kd")),
          [a, b] = [fixes[0], fixes[Math.min(1, fixes.length - 1)]].map((f) => f && { kp: Number(f.change.kp ?? d.kp), kd: Number(f.change.kd ?? d.kd) });
        if (!a || !b) continue;
        set.push({ do: "gains", on: d.name, kp: a.kp + (b.kp - a.kp) * share, kd: a.kd + (b.kd - a.kd) * share });
        names.push(jointName(d.name));
      }
      if (!set.length) continue;
      const how = share === 0 ? "as firmly, without the swing" : share === 1 ? "with more damping" : "a little more firmly, with some more damping";
      first.push({ key: `gains-${share}`, says: `Set the ${names.length > 3 ? `${names.length} joints that swing past the mark` : list(names)} to hold ${how}`, plan: adjusted(c.plan, ...set) });
      yield first[first.length - 1];
    }
    // Held better, it stands a little differently, and that can bring two parts too near each other. So that's put right along with it.
    for (const r of first) yield* cleared(c, r);
  },
};

// ---- parts that run into each other ----
/** One change, with whatever it brings too close put right as well. */
function* cleared(c: Case, first: Remedy): Generator<Remedy> {
  const b = made(() => build(c.k, c.e, first.plan));
  if (!b) return;
  const close = (x: Made) => study(c.e, x, "room", () => {}, c.k).findings.filter((f) => !f.ok && !f.advice),
    was = new Set(close(c.made).map((f) => f.id)),
    fresh = close(b).filter((f) => !was.has(f.id));
  if (fresh.length !== 1) return;
  const f = fresh[0];
  for (const r of room.tries({ key: `room|${f.id}`, on: "room", id: f.id, name: f.name, says: f.says, bad: 1, finding: f }, { ...c, plan: first.plan, made: b })) if (r && (!r.less || r.key.startsWith("stop"))) yield { ...r, key: `${first.key}+${r.key}`, says: `${first.says}. ${r.says}` };
}
/** Settings that are sizes. */
const SIZES = /(^|\.)(tall|height|wide|width|long|deep|foot|feet|base|stance|track|size|reach|step)$/;
const pairsOf = (i: Issue) => i.finding?.pairs ?? i.check?.pairs ?? [];
const canCut = (i: Item) => i.how !== "buy" && !i.own && !i.soft;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** Room for a print to swing past, mm, and for anything cut by hand. */
const spare = (i: Item) => (i.how === "print" ? 0.4 : 1);
/** Cuts room for one in the other. `far` picks which of the two is cut: the one that moves on the other, or the one it moves on. */
function clear(c: Case, pairs: [Item, Item][], far: boolean, span?: Span[], least = 2): Remedy | undefined {
  const cuts = new Map<string, { x: Adjust; on: Item; by: Item }>(),
    deep = (l: number): number => (l < 0 ? 0 : 1 + deep(c.made.m.links[l].parent));
  let share = 0;
  for (const [a, b] of pairs) {
    const l = [a, b].filter(canCut);
    if (!l.length) continue;
    l.sort((p, q) => (far ? deep(q.link) - deep(p.link) : deep(p.link) - deep(q.link)));
    const on = l[0],
      by = on === a ? b : a,
      key = `${on.type}|${by.type}`;
    if (cuts.has(key)) continue;
    const near = between(c.made.m, on.link, by.link).map((n) => c.made.m.links[n].name),
      goes = span?.filter((s) => near.includes(s.joint));
    // With more than three joints between them there's no end of ways to meet, so no notch would do.
    if (goes && (goes.length < least || goes.length > 3)) return undefined;
    const rooms = runsInto(c.k, c.made, on, by, goes),
      gone = rooms.reduce((s, r) => s + roomOf(r, spare(on)), 0);
    if (!rooms.length) return undefined;
    share = Math.max(share, gone / volumeOf(c.k, on));
    cuts.set(key, { x: { do: "clear", on: on.type, by: by.type, mm: spare(on), ...(goes ? { span: goes } : {}) }, on, by });
  }
  // More than this and it isn't a notch any more: the part has to be drawn again.
  if (!cuts.size || share > 0.15) return undefined;
  const l = [...cuts.values()],
    groove = l.some((x) => runsInto(c.k, c.made, x.on, x.by, x.x.do === "clear" ? x.x.span : undefined).some((r) => isGroove(r, spare(x.on)))),
    ons = [...new Set(l.map((x) => called(x.on)))],
    bys = [...new Set(l.map((x) => called(x.by)))];
  return {
    key: `clear-${[...cuts.keys()].join("-")}`,
    says: `Cut a ${groove ? "groove" : "notch"} in the ${list(ons)}, so the ${list(bys)} ${l.every((x) => x.on.link === x.by.link) ? (bys.length > 1 ? "fit" : "fits") : "can swing past"}`,
    plan: adjusted(c.plan, ...l.map((x) => x.x)),
    ...(share > 0.02 ? { looks: `there's a ${groove ? "groove" : "notch"} in the ${list(ons)}` } : {}),
  };
}
/** Keeps a joint from going as far as where it hits. Only where the job never takes it that far. */
export function* stop(i: Issue, c: Case, went: ([number, number] | null)[]): Generator<Remedy> {
  const room = i.finding?.room ?? [];
  const set: Adjust[] = [],
    gives: string[] = [];
  for (const r of room) {
    const n = c.made.m.links.findIndex((l) => l.name === r.joint),
      l = c.made.m.links[n],
      w = went[n];
    if (!l || !(r.hi > r.lo)) continue;
    set.push({ do: "stop", on: r.joint, lo: r.lo, hi: r.hi });
    if (w && (w[0] < r.lo - 0.01 || w[1] > r.hi + 0.01)) {
      // A lid that opens one degree doesn't open. That isn't less of what was asked for, it's none of it.
      if (r.hi - r.lo < (w[1] - w[0]) / 3) return;
      const k = l.joint === "hinge" ? 180 / Math.PI : 1000,
        u = l.joint === "hinge" ? "°" : " mm";
      gives.push(`the ${jointName(r.joint)} goes ${Math.round((r.hi - r.lo) * k)}${u} in all, not ${Math.round((l.hi - l.lo) * k)}${u}`);
    }
  }
  if (set.length) yield { key: `stop-${room.map((r) => r.joint).join("-")}`, says: `Stop the ${list(room.map((r) => jointName(r.joint)))} before it hits`, plan: adjusted(c.plan, ...set), ...(gives.length ? { less: list(gives) } : {}) };
}
/** Two that only meet when both have gone a long way, like doors on the same upright: neither goes quite so far. They still have to do most of what they did. */
function* shorter(c: Case, pairs: [Item, Item][], went: ([number, number] | null)[]): Generator<Remedy> {
  const { links } = c.made.m,
    sets = new Map<string, { joints: number[]; pair: [Item, Item] }>();
  for (const pair of pairs) {
    const joints = between(c.made.m, pair[0].link, pair[1].link).filter((n) => went[n] && went[n][1] - went[n][0] > 1e-3);
    if (joints.length !== 2) return;
    if (!sets.has(joints.join())) sets.set(joints.join(), { joints, pair });
  }
  const goes = [...new Set([...sets.values()].flatMap((x) => x.joints))];
  if (!goes.length || goes.length > 8) return;
  for (const share of [0.95, 0.9, 0.85, 0.8, 0.75, 0.7]) {
    const span = goes.map((n): Span => {
      const { q, name } = links[n],
        [lo, hi] = went[n]!;
      return { joint: name, lo: r3(q + Math.min(0, lo - q) * share), hi: r3(q + Math.max(0, hi - q) * share) };
    });
    if (
      [...sets.values()].some(
        (x) =>
          runsInto(
            c.k,
            c.made,
            x.pair[0],
            x.pair[1],
            span.filter((s) => x.joints.some((n) => links[n].name === s.joint)),
          ).length,
      )
    )
      continue;
    const far = goes.map((n, k) => {
        const u = links[n].joint === "hinge" ? 180 / Math.PI : 1000;
        return { now: (went[n]![1] - went[n]![0]) * u, to: (span[k].hi - span[k].lo) * u, unit: links[n].joint === "hinge" ? "°" : " mm" };
      }),
      most = far.reduce((a, x) => (x.to > a.to ? x : a)),
      parts = [...new Set([...sets.values()].flatMap((x) => x.pair.map(called)))],
      names = parts.length > 1 ? list(parts) : `${parts[0]}s`;
    yield {
      key: `short-${goes.join("-")}`,
      says: `Stop the ${names} after ${Math.floor(most.to)}${most.unit}, before they meet`,
      plan: adjusted(c.plan, ...span.map((s): Adjust => ({ do: "stop", on: s.joint, lo: s.lo, hi: s.hi }))),
      less: `the ${names} go ${Math.floor(most.to)}${most.unit}, not ${Math.round(most.now)}${most.unit}`,
    };
    return;
  }
}
type Box = { lo: Vec; hi: Vec };
const boxAt = (c: Case, n: number, p: Pose, on: number): Box => {
  const i = c.made.m.items[n],
    k = c.made.bulk[n],
    l = p[i.link],
    o = p[on],
    R = times(flip(o.turn), l.turn),
    t = unturned(o.turn, mul(sub(l.at, o.at), 1000)),
    Q = times(R, euler(i.turn)),
    at = add(t, spun(R, i.at)),
    all = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => add(at, spun(Q, [q & 1 ? k.hi[0] : k.lo[0], q & 2 ? k.hi[1] : k.lo[1], q & 4 ? k.hi[2] : k.lo[2]])));
  return { lo: [0, 1, 2].map((q) => Math.min(...all.map((x) => x[q]))) as Vec, hi: [0, 1, 2].map((q) => Math.max(...all.map((x) => x[q]))) as Vec };
};
const over = (a: Box, b: Box, gap: number) => [0, 1, 2].every((k) => a.lo[k] < b.hi[k] + gap && b.lo[k] < a.hi[k] + gap);
/** How far apart two boxes are. */
const apart = (a: Box, b: Box) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, a.lo[k] - b.hi[k], b.lo[k] - a.hi[k])));
/** Rubber and foam lie against things. They don't hold them up. */
const LIES = /rubber|foam|seal|felt|\bpad/;
/** Which parts hold on to each other on one link, by their boxes. One that touches nothing goes with whatever is nearest. */
function touching(c: Case, link: number, rest: Pose) {
  const { items } = c.made.m,
    n = items.flatMap((i, k) => (i.link === link && !i.own ? [k] : [])),
    boxes = new Map(n.map((k) => [k, boxAt(c, k, rest, link)])),
    near = new Map(n.map((k): [number, number[]] => [k, LIES.test(items[k].type) ? [] : n.filter((q) => q !== k && !LIES.test(items[q].type) && over(boxes.get(k)!, boxes.get(q)!, 0.3))]));
  for (const k of n) {
    if (near.get(k)!.length) continue;
    const by = n.filter((q) => q !== k && !LIES.test(items[q].type)).sort((p, q) => apart(boxes.get(k)!, boxes.get(p)!) - apart(boxes.get(k)!, boxes.get(q)!))[0];
    if (by === undefined || apart(boxes.get(k)!, boxes.get(by)!) > 20) continue;
    near.get(k)!.push(by);
    near.get(by)!.push(k);
  }
  return { near, boxes };
}
/** Moves what stands in the way, with everything that's on it, and makes the spacer behind it longer to reach. */
function* shift(c: Case, pairs: [Item, Item][]): Generator<Remedy> {
  const { items, links } = c.made.m,
    // What stays still is what's moved out of the way of what swings.
    still = new Set(pairs.map(([a, b]) => (links[a.link].parent < 0 ? a : b))),
    link = [...still][0]?.link;
  if (link === undefined || [...still].some((i) => i.link !== link)) return;
  const poses = recorded(c.e, c.made, 14).filter((_, n) => n % 2 === 0),
    { near, boxes } = touching(
      c,
      link,
      c.made.rest.map((r) => ({ at: mul(r.at, 1e-3), turn: r.turn })),
    ),
    on = [...boxes.keys()],
    main = on.reduce((a, k) => (c.made.bulk[k].volume > c.made.bulk[a].volume ? k : a), on[0]);
  /** Everything still fixed to the main part with this kind of piece gone. */
  const kept = (skip: string) => {
    const seen = new Set([main]),
      go = [main];
    while (go.length)
      for (const k of near.get(go.pop()!) ?? [])
        if (items[k].type !== skip && !seen.has(k)) {
          seen.add(k);
          go.push(k);
        }
    return seen;
  };
  const all = kept(""),
    hit = [...still].map((i) => items.indexOf(i)),
    swings = items.flatMap((i, k) => (i.link !== link && !i.own ? [k] : [])),
    paths = poses.map((p) => swings.map((k) => boxAt(c, k, p, link)));
  for (const t of new Set(on.map((k) => items[k].type))) {
    // A kind of piece that holds up everything that's in the way: without it, all of that would come off.
    const mine = on.filter((k) => items[k].type === t);
    if (t === items[main].type || !canCut(items[mine[0]]) || mine.some((k) => hit.includes(k))) continue;
    const left = kept(t),
      off = [...all].filter((k) => items[k].type !== t && !left.has(k));
    if (!hit.every((k) => off.includes(k))) continue;
    const box = boxes.get(mine[0])!,
      far = (k: number, way: number) => off.some((n) => over(boxes.get(n)!, box, 0.3) && (way > 0 ? boxes.get(n)!.lo[k] > box.hi[k] - 0.4 : boxes.get(n)!.hi[k] < box.lo[k] + 0.4));
    for (const k of [0, 1, 2])
      for (const way of [1, -1]) {
        if (!far(k, way)) continue;
        for (let mm = 5; mm <= 150; mm += 5) {
          const by = [0, 0, 0] as Vec;
          by[k] = way * mm;
          if (!off.every((n) => paths.every((l) => l.every((s) => !over({ lo: add(boxes.get(n)!.lo, by), hi: add(boxes.get(n)!.hi, by) }, s, 3))))) continue;
          const past = pairs[0].find((i) => !still.has(i))!,
            lead = pairs.map(([a, b]) => (still.has(a) ? a : b)).sort((a, b) => long(boxes.get(items.indexOf(a))!) - long(boxes.get(items.indexOf(b))!))[0],
            // By kind where every one of that kind goes, or else one by one.
            names = [...new Set([items.indexOf(lead), ...off].map((n) => (items.every((i, q) => i.type !== items[n].type || off.includes(q)) ? items[n].type : items[n].key)))];
          yield {
            key: `move-${t}-${k}${way}`,
            says: `Move the ${called(lead)} and what it stands on ${mm} mm ${WAY[k][way > 0 ? 0 : 1]}, with a longer ${called(items[mine[0]])}, so the ${called(past)} clears it`,
            plan: adjusted(c.plan, { do: "move", on: names, by, grow: t, past: past.type }),
            looks: `the ${called(lead)} stands ${mm} mm further out`,
          };
          break;
        }
      }
  }
}
const WAY = [
    ["forward", "back"],
    ["to the left", "to the right"],
    ["up", "down"],
  ],
  long = (b: Box) => Math.max(...sub(b.hi, b.lo));
export const room: Mender = {
  id: "room",
  knows: (i) => /^clash/.test(i.id) || (i.id === "works" && !!i.check?.pairs?.length),
  *tries(i, c) {
    const by = new Map(c.made.m.items.map((x) => [x.key, x])),
      seen = new Set<string>(),
      pairs = pairsOf(i).flatMap(([a, b]): [Item, Item][] => {
        const [p, q] = [by.get(a), by.get(b)];
        if (!p || !q) return [];
        const key = [p.type, q.type].sort().join("|");
        if (seen.has(key)) return [];
        seen.add(key);
        return [[p, q]];
      });
    if (!pairs.length) return;
    const went = i.finding?.room ? used(c) : [];
    yield* stop(i, c, went);
    // Two on the same piece never move against each other. One of them needs a place cut for it.
    const own = pairs.filter(([a, b]) => a.link !== b.link || i.id === "clash-still");
    let cut = false;
    for (const far of [true, false]) {
      const x = own.length ? clear(c, own, far) : undefined;
      if (!x) continue;
      cut = true;
      yield x;
    }
    // The check swings one joint and leaves the others alone. So does this, for parts that are many joints apart.
    if (own.length && !cut) {
      const one = (i.finding?.room ?? []).flatMap((r): Span[] => c.made.m.links.flatMap((l) => (l.name === r.joint && l.hi - l.lo < 20 ? [{ joint: l.name, lo: r3(l.lo), hi: r3(l.hi) }] : [])));
      for (const far of one.length ? [true, false] : []) {
        const x = clear(c, own, far, one, 1);
        if (!x) continue;
        cut = true;
        yield x;
      }
    }
    // Neither joint does it by itself: two together bring them into each other, somewhere on the job.
    if (own.length && !cut) {
      const spans = (went.length ? went : used(c)).flatMap((w, n): Span[] => {
        const l = c.made.m.links[n],
          more = w ? Math.max((w[1] - w[0]) * 0.05, l.joint === "hinge" ? 0.02 : 0.001) : 0;
        return w && l.parent >= 0 && l.lo > -20 && l.hi < 20 ? [{ joint: l.name, lo: r3(Math.max(l.lo, w[0] - more)), hi: r3(Math.min(l.hi, w[1] + more)) }] : [];
      });
      for (const far of [true, false]) {
        const x = clear(c, own, far, spans);
        if (x) yield x;
      }
    }
    if (own.length) yield* shift(c, own);
    if (own.length && !i.finding?.room) {
      const all = pairsOf(i).flatMap(([a, b]): [Item, Item][] => (by.get(a) && by.get(b) ? [[by.get(a)!, by.get(b)!]] : []));
      yield* shorter(c, all, went.length ? went : used(c));
    }
    // Or it's made a little bigger or smaller, which moves them apart. The checks say whether it does.
    for (const share of [1.12, 0.88])
      for (const k of numbersOf(c.plan, SIZES).slice(0, 2)) {
        const t = turned(c.plan, k, Number(k.now) * share);
        if (t) yield { key: `room-${k.key}-${share}`, says: `${t.says}, so they keep clear of each other`, plan: t.plan, looks: differs(t) };
      }
    for (const u of takenBack(c.plan, () => true, [0.5])) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
  },
};
/** How far each joint goes on the job. */
function used(c: Case): ([number, number] | null)[] {
  return usedOf(c.made, recorded(c.e, c.made, 14));
}

// ---- falling over, or hardly moving ----
const EASIER = /(^|\.)(speed|load|stiff)$/;
export const stands: Mender = {
  id: "stands",
  knows: (i) => i.id === "works" && !i.check?.pairs?.length,
  *tries(i, c) {
    // Just past where it went wrong tells a fall from a stand. Whatever gets through is put through its whole job afterwards.
    const seconds = Math.min(20, Math.max(6, (i.check?.at ?? 10) * 2 + 3)),
      stood = (late: () => boolean) => (p: Plan) => {
        const b = late() ? undefined : made(() => build(c.k, c.e, p));
        return !!b && trial(c.e, b, { starts: 1, seconds }).check.state === "ok";
      },
      stays = stood(patience(60000, 14)),
      why = /hardly/.test(i.says) ? "so it gets going" : "so it stays on its feet";
    let n = 0;
    // The smallest change of one size that does it.
    for (const share of [0.9, 1.1, 0.8, 1.2, 0.7, 1.35])
      for (const k of numbersOf(c.plan, SIZES)) {
        const t = n < 2 ? turned(c.plan, k, Number(k.now) * share) : undefined;
        if (!t || !stays(t.plan)) continue;
        n++;
        yield { key: `stand-${k.key}-${share}`, says: `${t.says}, ${why}`, plan: t.plan, looks: differs(t) };
      }
    if (n) return;
    const eased = stood(patience(45000, 10));
    for (const u of takenBack(c.plan, eased)) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
    for (const k of numbersOf(c.plan, EASIER)) {
      if (k.key in c.plan.tune) continue;
      const t = [0.75, 0.5].map((x) => turned(c.plan, k, Number(k.now) * x)).find((x) => x && eased(x.plan));
      if (t) yield { key: `stand-${k.key}`, says: `${t.says}, ${why}`, plan: t.plan, less: differs(t) };
    }
    // However long that took, there's time left for these.
    const lighter = stood(patience(45000, 8));
    for (const w of without(c.plan)) if (lighter(w.plan)) yield { key: `without-${w.part}`, says: w.says, plan: w.plan, less: w.less };
  },
};
