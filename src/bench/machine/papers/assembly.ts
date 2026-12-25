// One sheet for each step of putting it together. Each looks from the side where the new parts show best, leaves off whatever hides them, and draws them in a heavier line.
import { times, turned, type Mat, type Vec } from "../../sim/engine";
import { clip, fitted, meets, NEIGHBOUR, open, Page, pieces, SPACE, THIN, wide, wrap, type Box2, type Drawing, type Head, type Map2, type Point, type Setup } from "./page";
import { inWords, joints } from "./joints";
import { holdsOn, LATE, stages, standing, type Stage, type Standing } from "./order";
import { ISO, lower, nameHere, shorter, tallOf, view, wideOf, type Scene, type View } from "./scene";
import { shadow } from "./outline";
import { plain } from "./brief";
import { part, see, type Body, type Crossing, type Picture, type Piece } from "./see";

/** Places to look from, the usual one first. `like` is how much better another has to be before it's worth turning the machine round. */
const WAYS: { v: View; from: string; like: number }[] = [
  { v: ISO, from: "Seen from the front right", like: 0.12 },
  { v: view([1, 1, 0.8165], [0, 0, 1]), from: "Seen from the front left", like: 0.08 },
  { v: view([-1, -1, 0.8165], [0, 0, 1]), from: "Seen from behind, right side", like: 0 },
  { v: view([-1, 1, 0.8165], [0, 0, 1]), from: "Seen from behind, left side", like: 0 },
  { v: view([1, -1, 2.6], [0, 0, 1]), from: "Seen from high at the front", like: 0.02 },
  { v: view([-1, -1, 2.6], [0, 0, 1]), from: "Seen from high behind", like: -0.02 },
  { v: view([1, -1, -0.8165], [0, 0, 1]), from: "Seen from below, at the front", like: -0.22 },
  { v: view([-1, -1, -0.8165], [0, 0, 1]), from: "Seen from below, behind", like: -0.24 },
];
type Mass = { id: number; w: Float32Array; t: Uint32Array };
const placed = (b: Body): Mass => {
  const p = b.s.positions,
    w = new Float32Array(p.length),
    { R, at } = b;
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) w[i + k] = R[k * 3] * p[i] + R[k * 3 + 1] * p[i + 1] + R[k * 3 + 2] * p[i + 2] + at[k];
  return { id: b.id, w, t: b.s.triangles };
};
const flat = (m: Mass, v: View): Box2 => {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity },
    { w } = m,
    { r, u } = v;
  for (let i = 0; i < w.length; i += 3) {
    const x = r[0] * w[i] + r[1] * w[i + 1] + r[2] * w[i + 2],
      y = u[0] * w[i] + u[1] * w[i + 1] + u[2] * w[i + 2];
    if (x < b.x0) b.x0 = x;
    if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y;
    if (y > b.y1) b.y1 = y;
  }
  return b;
};
const both = (l: Box2[]): Box2 => ({ x0: Math.min(...l.map((q) => q.x0)), x1: Math.max(...l.map((q) => q.x1)), y0: Math.min(...l.map((q) => q.y0)), y1: Math.max(...l.map((q) => q.y1)) });

/** What shows of the new parts from one side, and what stands in front of them, on a small grid laid over just those parts. */
function glance(all: Mass[], fresh: Set<number>, v: View, px = 130) {
  const boxes = all.map((m) => flat(m, v)),
    b = both(boxes.filter((_, i) => fresh.has(all[i].id))),
    cell = Math.max(wideOf(b), tallOf(b)) / px || 1,
    W = Math.ceil(wideOf(b) / cell) + 1,
    H = Math.ceil(tallOf(b) / cell) + 1,
    za = new Float32Array(W * H).fill(-Infinity),
    zf = new Float32Array(W * H).fill(-Infinity),
    who = new Int32Array(W * H).fill(-1),
    mine = new Int32Array(W * H).fill(-1),
    mark = new Int32Array(W * H).fill(-1),
    full = new Map<number, number>(),
    seen = new Map<number, number>(),
    hides = new Map<number, number>(),
    { r, u, t } = v;
  all.forEach((m, n) => {
    if (!meets(boxes[n], b)) return;
    const own = fresh.has(m.id),
      k = m.w.length / 3,
      X = new Float32Array(k),
      Y = new Float32Array(k),
      Z = new Float32Array(k),
      { w } = m;
    let count = 0;
    for (let i = 0; i < k; i++) {
      const a = w[i * 3],
        c = w[i * 3 + 1],
        d = w[i * 3 + 2];
      X[i] = (r[0] * a + r[1] * c + r[2] * d - b.x0) / cell;
      Y[i] = (u[0] * a + u[1] * c + u[2] * d - b.y0) / cell;
      Z[i] = t[0] * a + t[1] * c + t[2] * d;
    }
    for (let i = 0; i < m.t.length; i += 3) {
      const p = m.t[i],
        q = m.t[i + 1],
        s = m.t[i + 2],
        ax = X[p],
        ay = Y[p],
        bx = X[q],
        by = Y[q],
        cx = X[s],
        cy = Y[s],
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area < 1e-9) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
        x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)),
        y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
        y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const fx = x + 0.5,
            fy = y + 0.5,
            e0 = (bx - ax) * (fy - ay) - (by - ay) * (fx - ax),
            e1 = (cx - bx) * (fy - by) - (cy - by) * (fx - bx),
            e2 = (ax - cx) * (fy - cy) - (ay - cy) * (fx - cx);
          if (e0 < 0 || e1 < 0 || e2 < 0) continue;
          const z = (e1 * Z[p] + e2 * Z[q] + e0 * Z[s]) / area,
            j = y * W + x;
          if (z > za[j]) {
            za[j] = z;
            who[j] = m.id;
          }
          if (own) {
            if (z > zf[j]) {
              zf[j] = z;
              mine[j] = m.id;
            }
            if (mark[j] !== m.id) {
              mark[j] = m.id;
              count++;
            }
          }
        }
    }
    if (own) full.set(m.id, count);
  });
  for (let j = 0; j < who.length; j++) {
    if (mine[j] < 0) continue;
    if (who[j] === mine[j]) seen.set(mine[j], (seen.get(mine[j]) ?? 0) + 1);
    else hides.set(who[j], (hides.get(who[j]) ?? 0) + 1 / full.get(mine[j])!);
  }
  return { full, seen, hides };
}
/** One way of looking at a step. `off` lists the kinds of part left off so the new ones show. */
export type Shot = {
  v: View;
  from: string;
  off: string[];
  fresh: Set<number>;
  bodies: Body[] /** The things left off. Their outlines are drawn thin, so nothing seems to float. */;
  ghosts: Body[] /** Things still to come that these will hang from. */;
  later: Body[];
  cross: () => Crossing[];
  way: number /** Its lines, kept because the sheet and the guide both draw them. */;
  lines?: Picture /** The same up close, by window. */;
  near: Map<string, { l: Picture; spots: ReturnType<Picture["spots"]> }>;
};
function aim(s: Scene, { bodies, cross, later }: Pick<Standing, "bodies" | "cross" | "later">, fresh: Set<number>, was = -1, /** Leave nothing off. */ whole = false): Shot {
  if (!fresh.size) return { v: ISO, from: WAYS[0].from, off: [], fresh, cross, later, way: 0, bodies, ghosts: [], near: new Map() };
  const all = bodies.map(placed),
    type = (id: number) => s.b.m.items[id % LATE].type,
    size = Math.hypot(...s.b.hi.map((v, k) => v - s.b.lo[k])),
    dear = new Map<string, number>(),
    kinds = new Map<string, number[]>();
  for (const id of fresh) kinds.set(type(id), [...(kinds.get(type(id)) ?? []), id]);
  const mark = (g: ReturnType<typeof glance>) => {
    let sum = 0;
    for (const ids of kinds.values()) sum += Math.min(1, Math.max(...ids.map((i) => (g.seen.get(i) ?? 0) / (g.full.get(i) || 1))) * 1.4);
    return sum / kinds.size;
  };
  // Taking off a lid costs little. Taking off the frame everything hangs on costs a lot.
  for (const m of all) {
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < m.w.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], m.w[i]);
      hi[i % 3] = Math.max(hi[i % 3], m.w[i]);
    }
    dear.set(type(m.id), Math.max(dear.get(type(m.id)) ?? 0, 0.04 + (0.5 * Math.hypot(...hi.map((v, k) => v - lo[k]))) / size));
  }
  const cost = (off: string[]) => 0.6 * (1 - Math.exp(-off.reduce((a, t) => a + dear.get(t)!, 0) / 0.6)),
    worth = (m: number, i: number, off: string[] = []) => Math.min(1.5 * m, 0.5 + 0.5 * m) + WAYS[i].like + (i === was ? 0.05 : 0) - cost(off),
    first = WAYS.map((w, i) => {
      const g = glance(all, fresh, w.v),
        m = mark(g);
      return { i, g, m, off: [] as string[], score: worth(m, i) };
    }).sort((a, b) => b.score - a.score);
  // Things sit inside things, so several covers may have to come off before anything shows. The cheapest set that does the job wins.
  if (!whole)
    for (const q of first.slice(0, 5)) {
      let rest = all,
        { g, m } = q;
      const off: string[] = [];
      while (m < 0.72 && off.length < 5) {
        const by = new Map<string, number>();
        for (const [id, n] of g.hides) if (!fresh.has(id)) by.set(type(id), (by.get(type(id)) ?? 0) + n);
        const worst = [...by].sort((a, b) => b[1] / (dear.get(b[0])! + 0.1) - a[1] / (dear.get(a[0])! + 0.1))[0];
        if (!worst || /* something has to be left to put them on */ !all.some((x) => !fresh.has(x.id) && !off.includes(type(x.id)) && type(x.id) !== worst[0])) break;
        off.push(worst[0]);
        rest = rest.filter((x) => fresh.has(x.id) || type(x.id) !== worst[0]);
        g = glance(rest, fresh, WAYS[q.i].v);
        m = mark(g);
        const score = worth(m, q.i, off);
        if (score > q.score) {
          q.score = score;
          q.m = m;
          q.off = [...off];
        }
      }
    }
  const best = first.slice(0, 5).reduce((a, q) => (q.score > a.score ? q : a)),
    w = WAYS[best.i];
  return { v: w.v, from: w.from, off: best.off, fresh, cross, later, way: best.i, near: new Map(), bodies: bodies.filter((b) => fresh.has(b.id) || !best.off.includes(type(b.id))), ghosts: bodies.filter((b) => !fresh.has(b.id) && best.off.includes(type(b.id))) };
}
const shots = new WeakMap<Stage, Shot>(),
  stood = new WeakMap<Stage, Standing>(),
  here = (s: Scene, q: Stage) => {
    let on = stood.get(q);
    if (!on) stood.set(q, (on = standing(s, q)));
    return on;
  };
/** The same look is wanted again whenever a sheet is laid out smaller, and once more for the guide. */
const looks = new WeakMap<Standing, Map<string, Shot>>(),
  again = (on: Standing, key: string, make: () => Shot): Shot => {
    let l = looks.get(on);
    if (!l) looks.set(on, (l = new Map()));
    let q = l.get(key);
    if (!q) l.set(key, (q = make()));
    return q;
  };
/** What a step adds that shows on the machine: not what it puts into parts that go on later, nor a set of bolts with nothing to hold yet. */
const there = (on: Standing, q: Stage) => {
  const off = new Set(on.into.flatMap((h) => h.items)),
    got = new Set(on.bodies.map((b) => b.id));
  return q.adds.filter((i) => !off.has(i) && got.has(i));
};
/** How a step is looked at. It leans towards the way the step before was, so the machine isn't turned round for nothing. */
function shotOf(s: Scene, q: Stage): Shot {
  let shot = shots.get(q);
  if (!shot) shots.set(q, (shot = aim(s, here(s, q), new Set(there(here(s, q), q)), q.prior && shotOf(s, q.prior).way)));
  return shot;
}
/** The outline of something that isn't there, as pieces of line. */
const ghost = (s: Scene, b: Body, v: View): Piece[] => {
  const at = [v.r, v.u].map((q) => q[0] * b.at[0] + q[1] * b.at[1] + q[2] * b.at[2]),
    M = times([...v.r, ...v.u, ...v.t] as Mat, b.R),
    l = shadow(s.kernel, b.s, (q) => turned(M, q));
  return pieces(l.map((r) => r.map(([x, y]): Point => [x + at[0], y + at[1]])));
};
/** Everything outside a window cut away. */
function windowed(l: Picture, b: Box2): Picture {
  const cut = (list: Piece[]) =>
    list.flatMap((q): Piece[] => {
      const [x0, y0, x1, y1] = q.p,
        c = q.c ? [x0, y0, ...q.c, x1, y1] : null,
        n = c ? 24 : 1,
        at = (t: number): Point => (c ? [part(c, 0, t)[6], part(c, 0, t)[7]] : [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]),
        out: Piece[] = [];
      let from = -1,
        to = 0;
      const put = () => {
        if (from < 0 || to - from < 1e-6) return;
        const ends: [number, number] = [from <= 1e-9 ? q.ends[0] : -1, to >= 1 - 1e-9 ? q.ends[1] : -1];
        if (c) {
          const k = part(c, from, to);
          out.push({ id: q.id, p: [k[0], k[1], k[6], k[7]], c: [k[2], k[3], k[4], k[5]], ends });
        } else out.push({ id: q.id, p: [...at(from), ...at(to)], ends });
        from = -1;
      };
      for (let i = 0; i < n; i++) {
        const [ax, ay] = at(i / n),
          [bx, by] = at((i + 1) / n),
          dx = bx - ax,
          dy = by - ay;
        let lo = 0,
          hi = 1,
          ok = true;
        for (const [p, r] of [
          [-dx, ax - b.x0],
          [dx, b.x1 - ax],
          [-dy, ay - b.y0],
          [dy, b.y1 - ay],
        ]) {
          if (Math.abs(p) < 1e-12) {
            if (r < 0) ok = false;
          } else if (p < 0) lo = Math.max(lo, r / p);
          else hi = Math.min(hi, r / p);
        }
        if (!ok || lo >= hi) {
          put();
          continue;
        }
        const f = (i + lo) / n,
          t = (i + hi) / n;
        if (from < 0) from = f;
        else if (f > to + 1e-6) {
          put();
          from = f;
        }
        to = t;
      }
      put();
      return out;
    });
  return { ...l, box: b, seen: cut(l.seen), hidden: cut(l.hidden) };
}
const EASY = [10, 8, 6.3, 5, 4, 3.2, 2.5, 2, 1.6, 1.25, 1, 0.8, 0.63, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.125, 0.1, 0.08, 0.063, 0.05, 0.04, 0.032, 0.025, 0.02, 0.016, 0.0125, 0.01];
const LIGHT = 0.25,
  STRONG = 0.6;
type Drawn = {
  map: Map2;
  k: number /** Where its paper ends, and its middle. */;
  right: number;
  foot: number;
  mid: number;
  said: Set<number> /** The one of each kind that its number points at. */;
  ids: Map<number, number> /** Kinds that show, but too small to make out. */;
  small: { no: number; box: Box2 }[];
  unseen: number[];
  box: Box2 /** Puts the numbers on, leaving out those shown better elsewhere and keeping clear of the rings round the closer looks. */;
  number(skip?: Set<number>, rings?: Ring[]): void;
};
type Ring = { at: Point; r: number; name: string };
/** Draws one look at a step in the biggest clear space, with balloons for the new parts. Null if there's nothing to see from there, undefined if there's no paper for it. */
function draw(
  p: Page,
  s: Scene,
  shot: Shot,
  nos: Set<number>,
  from: Point,
  o: {
    label: string;
    room?: Box2;
    window?: Box2;
    most?: number;
    r?: number /** Smallest scale worth drawing it at. */;
    least?: number /** Where it first fits, instead of in the middle of the clear paper. */;
    tight?: boolean /** The only one that goes under this picture, so it sits in the middle. */;
    under?: Drawn /** Nothing on the other pictures says where this one is, so the window opens until something round the new parts shows. */;
    lost?: boolean;
  },
): Drawn | null | undefined {
  const of = (id: number) => s.of[id]!.no,
    gone = [...shot.ghosts, ...shot.later].flatMap((b) => ghost(s, b, shot.v)),
    look = (win?: Box2) => {
      const key = win ? [win.x0, win.x1, win.y0, win.y1].map((v) => v.toFixed(2)).join() : "",
        had = shot.near.get(key),
        whole =
          had?.l ??
          (win
            ? see(
                shot.bodies.filter((b) => meets(flat(placed(b), shot.v), win)),
                shot.v,
                { least: 0.2, cross: shot.cross() },
              )
            : (shot.lines ??= see(shot.bodies, shot.v, { least: 0.5, cross: shot.cross() }))),
        spots = had?.spots ?? whole.spots();
      if (!had) shot.near.set(key, { l: whole, spots });
      const out: Picture = { ...whole, hidden: gone, box: gone.length ? both([whole.box, { x0: Math.min(...gone.map((q) => q.p[0])), x1: Math.max(...gone.map((q) => q.p[0])), y0: Math.min(...gone.map((q) => q.p[1])), y1: Math.max(...gone.map((q) => q.p[1])) }]) : whole.box };
      return { spots, l: win ? windowed(out, win) : out };
    };
  let { spots, l } = look(o.window);
  if (o.lost && o.window)
    for (let n = 0, b = o.window; n < 3; n++) {
      const round = [...l.seen, ...l.hidden].reduce((a, q) => a + (q.id >= 0 && shot.fresh.has(q.id) && nos.has(of(q.id)) ? 0 : Math.hypot(q.p[2] - q.p[0], q.p[3] - q.p[1])), 0),
        g = Math.max(wideOf(b), tallOf(b)) * 0.4;
      if (round > (wideOf(b) + tallOf(b)) * 0.8) break;
      b = { x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g };
      ({ spots, l } = look(b));
    }
  const w = wideOf(l.box),
    t = tallOf(l.box),
    best = new Map<number, { no: number; at: Point; room: number; id: number }>();
  for (const [id, q] of spots) {
    if (!shot.fresh.has(id) || !nos.has(of(id))) continue;
    if (q.x < l.box.x0 || q.x > l.box.x1 || q.y < l.box.y0 || q.y > l.box.y1) continue;
    const had = best.get(of(id));
    if (!had || q.room > had.room) best.set(of(id), { no: of(id), at: [q.x, q.y], room: q.room, id });
  }
  const r = o.r ?? 5,
    row = o.label ? 11 : 3,
    list = [...best.values()].sort((a, b) => b.room - a.room),
    side = Math.ceil(list.length / 2) * (r * 2 + 1.6),
    spot = p.biggest(
      EASY.filter((k) => (!o.most || Math.max(w, t) * k <= o.most) && k >= (o.least ?? 0) && (!o.window || Math.max(w, t) * k > 13)).map((k) => ({ w: Math.max(w * k + (r + 5) * 4 - 2, wide(o.label, 3.5) + 4), h: Math.max(t * k, side) + row, k })),
      from,
      o.room,
    );
  if (!spot) return undefined;
  const long = (id: number) => {
      const b = flat(placed(shot.bodies.find((x) => x.id === id)!), shot.v);
      return { b, by: Math.max(wideOf(b), tallOf(b)) * spot.k };
    },
    /* A thin ring is easy to make out, though there's hardly any of it to point at. */ said = list.filter((q) => q.room * spot.k > 0.15 || (q.room * spot.k > 0.04 && long(q.id).by > 12));
  if (o.r && !said.length) return null;
  const got = new Set(said.map((q) => q.no)),
    unseen = [...nos].filter((n) => !got.has(n)),
    small = said.flatMap((q) => {
      const { b, by } = long(q.id);
      return q.room * spot.k < 1.3 && by < 11 ? [{ no: q.no, box: b }] : [];
    });
  const at = o.tight || (!o.window && (small.length || unseen.length)) ? spot.at : p.settle({ x0: spot.at[0], y0: spot.at[1], x1: spot.at[0] + spot.w, y1: spot.at[1] + spot.h }, o.room),
    cx = (at[0] = o.under && at[1] >= o.under.foot ? Math.max((o.room ?? SPACE).x0 + 4, Math.min((o.room ?? SPACE).x1 - 3 - spot.w, o.under.mid - spot.w / 2)) : at[0]) + spot.w / 2,
    low = at[1] + spot.h - row + 2,
    map = p.show({ ...l, hidden: [] }, cx, (at[1] + low) / 2, spot.k, { near: 0.3, heavy: (id) => shot.fresh.has(id) || id >= LATE, width: LIGHT, strong: STRONG }),
    area = p.frameOf(l, map);
  p.ink(l.hidden, map, THIN, NEIGHBOUR);
  if (o.window) p.rect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0, THIN);
  p.text(cx, at[1] + spot.h - 2, o.label, 3.5, { at: "middle" });
  p.take({ x0: at[0], y0: at[1], x1: at[0] + spot.w, y1: at[1] + spot.h }, true);
  return {
    map,
    k: spot.k,
    right: at[0] + spot.w,
    foot: at[1] + spot.h,
    mid: cx,
    said: got,
    ids: new Map(said.map((q) => [q.no, q.id])),
    box: l.box,
    unseen,
    small,
    number: (skip = new Set(), rings = []) =>
      void p.balloons(
        said.filter((q) => !skip.has(q.no)).map((q) => ({ no: q.no, p: map(...q.at) })),
        area,
        { y0: at[1], y1: low, r, rings, out: [at[0] - 2, at[0] + spot.w + 2] },
      ),
  };
}
/** Windows round the small things. Neighbours share one. When there are too many, the ones with most to show stay: a window over half the machine is no closer look. */
function windows(small: Drawn["small"], whole: Box2, most: number): { nos: Set<number>; box: Box2 }[] {
  const size = Math.max(wideOf(whole), tallOf(whole)),
    side = (b: Box2) => Math.max(wideOf(b), tallOf(b)),
    fat = (b: Box2): Box2 => {
      const g = Math.max(side(b) * 0.6, size * 0.012);
      return { x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g };
    };
  let l = small.map((q) => ({ nos: new Set([q.no]), box: q.box }));
  for (;;) {
    let pair: [number, number] | null = null,
      least = Infinity;
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const d = side(both([l[i].box, l[j].box]));
        if (d < least) {
          least = d;
          pair = [i, j];
        }
      }
    if (!pair || least > size * (l.length > most ? 0.2 : 0.12)) break;
    const [i, j] = pair;
    l = [...l.filter((_, k) => k !== i && k !== j), { nos: new Set([...l[i].nos, ...l[j].nos]), box: both([l[i].box, l[j].box]) }];
  }
  return l
    .sort((a, b) => b.nos.size - a.nos.size || side(a.box) - side(b.box))
    .slice(0, most)
    .map((q) => ({ ...q, box: fat(q.box) }));
}
const LETTERS = "ABCDEF";
/** What a picture leaves out, by number and by kind, and what it draws though it isn't there yet. `bare` is what only a look from another side leaves off. */
type Shown = { hidden: number[]; off: string[]; bare: { from: string; types: string[] }[]; later: string[] /** A picture is missing for want of paper. */; cramped: boolean /** Of the first picture, mm. */; size: number };
/** The pictures of one step: the machine as it stands, then a closer look at anything small and another side for anything hidden. Returns the numbers that never show. */
function pictures(p: Page, s: Scene, stage: Stage, o: { from: Point; room?: Box2 /** Where the closer looks can go. */; more?: Box2; label: string; most?: number /** Side by side, with no paper to spare. */; tight?: boolean /** The most the first picture can take, mm. */; big?: number }): Shown {
  const on = here(s, stage),
    { bodies } = on,
    fresh = new Set(there(on, stage)),
    nos = new Set([...fresh].map((i) => s.of[i]!.no)),
    shot = shotOf(s, stage),
    later = [...new Set(on.later.map((b) => s.b.m.items[b.id].type))],
    all = bodies.map(placed),
    whole = both(shot.bodies.map((b) => flat(all.find((m) => m.id === b.id)!, shot.v)));
  const main = draw(p, s, shot, nos, o.from, { label: shot.way ? shot.from : o.label, room: o.room, tight: o.tight, most: o.big });
  if (!main) return { hidden: [...new Set(stage.adds.map((i) => s.of[i]!.no))], off: shot.off, bare: [], later, cramped: true, size: 0 };
  let hidden = main.unseen,
    cramped = false;
  const better = new Set<number>(),
    off = new Set(shot.off),
    bare = new Map<string, Set<string>>(),
    most = o.most ?? 78,
    rings: Ring[] = [],
    next: Point = o.tight ? [main.right + 3, o.from[1]] : [300, 120],
    close = windows(main.small, whole, 2),
    under = o.tight && close.length + (hidden.length ? 1 : 0) + on.into.length < 2 ? main : undefined;
  for (const w of close) {
    if ([...w.nos].every((n) => better.has(n))) continue;
    const name = LETTERS[rings.length],
      closer = (most: number) => draw(p, s, shot, nos, next, { label: `Detail ${name}`, window: w.box, room: o.more, most, r: 4, least: main.k * 1.8, tight: o.tight, under }),
      /* On something long and thin the small things can be far apart, so the look at them needs more paper. */ d = closer(most) ?? (o.tight ? undefined : closer(most * 1.7));
    if (!d) {
      cramped ||= d === undefined;
      continue;
    }
    // Each number goes on once: on the closer look if most of the part is in it, otherwise on the whole machine.
    const mostly = (n: number) => {
        const b = flat(all.find((m) => m.id === d.ids.get(n))!, shot.v),
          across = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / Math.max(1e-6, a1 - a0);
        return across(b.x0, b.x1, w.box.x0, w.box.x1) * across(b.y0, b.y1, w.box.y0, w.box.y1) > 0.6;
      },
      skip = new Set([...d.said].filter((n) => better.has(n) || (!w.nos.has(n) && main.said.has(n) && !mostly(n))));
    d.number(skip);
    for (const n of d.said) if (!skip.has(n)) better.add(n);
    rings.push({ at: main.map((w.box.x0 + w.box.x1) / 2, (w.box.y0 + w.box.y1) / 2), r: Math.max(3.2, (Math.max(wideOf(w.box), tallOf(w.box)) / 2) * main.k * 1.1), name });
  }
  hidden = hidden.filter((n) => !better.has(n));
  // Each look takes in everything still hidden, for as long as that finds something. Things far apart are too small in one picture, so then it's a group at a time, and tighter groups if that's still too wide.
  const mids = new Map(
      all
        .filter((m) => fresh.has(m.id))
        .map((m) => {
          const lo = [Infinity, Infinity, Infinity],
            hi = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < m.w.length; i++) {
            lo[i % 3] = Math.min(lo[i % 3], m.w[i]);
            hi[i % 3] = Math.max(hi[i % 3], m.w[i]);
          }
          return [m.id, { at: lo.map((v, k) => (v + hi[k]) / 2), r: Math.max(...hi.map((v, k) => v - lo[k])) / 2 }];
        }),
    ),
    span = Math.hypot(...s.b.hi.map((v, k) => v - s.b.lo[k])),
    reach = [1, 0.12, 0.03],
    tried = new Set<number>();
  let apart = 0;
  for (let n = 0; n < 12; n++) {
    const want = new Set(hidden.filter((q) => !tried.has(q))),
      ids = [...fresh].filter((i) => want.has(s.of[i]!.no));
    if (!ids.length) break;
    const kindsOf = (l: number[]) => new Set(l.map((i) => s.of[i]!.no)),
      group = ids
        .map((a) =>
          ids.filter((b) => {
            const A = mids.get(a)!,
              B = mids.get(b)!;
            return Math.hypot(...A.at.map((v, k) => v - B.at[k])) < span * reach[apart] + A.r + B.r;
          }),
        )
        .reduce((a, l) => (kindsOf(l).size > kindsOf(a).size || (kindsOf(l).size === kindsOf(a).size && l.length < a.length) ? l : a));
    const other = again(on, group.join(), () => aim(s, on, new Set(group))),
      box = both(other.bodies.filter((b) => other.fresh.has(b.id)).map((b) => flat(all.find((m) => m.id === b.id)!, other.v))),
      out = both(other.bodies.map((b) => flat(all.find((m) => m.id === b.id)!, other.v))),
      g = Math.max(wideOf(box), tallOf(box)) * 0.3,
      near = { x0: box.x0 - g, x1: box.x1 + g, y0: box.y0 - g, y1: box.y1 + g },
      small = Math.max(wideOf(near), tallOf(near)) < Math.max(wideOf(out), tallOf(out)) * 0.7;
    other.fresh = fresh;
    const d = draw(p, s, other, want, next, { label: small ? `${other.from}, closer` : other.from, window: small ? near : undefined, lost: small, room: o.more, most, r: 4, tight: o.tight, under });
    if (!d) {
      cramped ||= d === undefined;
      if (apart < reach.length - 1) apart++;
      else for (const q of kindsOf(group)) tried.add(q);
      continue;
    }
    d.number();
    hidden = hidden.filter((q) => !d.said.has(q));
    const from = lower(other.from);
    for (const t of other.off) if (!off.has(t)) bare.set(from, (bare.get(from) ?? new Set()).add(t));
  }
  // Inserts go into the lid while it's still on the bench, so that's where they're shown: all at once if they're big enough to see, otherwise one of each up close.
  const into = new Map<string, { of: number; items: number[]; n: number }>();
  for (const q of on.into) {
    const key = [q.of, ...q.items].map((i) => s.of[i]?.no).join(),
      had = into.get(key);
    if (had) had.n++;
    else into.set(key, { ...q, n: 1 });
  }
  for (const { of, items, n: alike } of into.values()) {
    const look = again(on, `into ${of}`, () => aim(s, { bodies: [of, ...items].map((i) => s.bodies[i]), cross: s.cross, later: [] }, new Set(items), -1, true)),
      l = (look.lines ??= see(look.bodies, look.v, { least: 0.5, cross: look.cross() })),
      spots = l.spots(),
      size = Math.max(wideOf(l.box), tallOf(l.box)),
      label = `${fitted(s.of[of]?.name ?? "", 3.5, 40)}${alike > 1 && alike === s.of[of]?.items.length ? `, one of ${alike}` : ""}, ${lower(look.from).split(",")[0]}`;
    const one = [...new Set(items.map((i) => s.of[i]!.no))].map((no) => {
        const id = items.filter((i) => s.of[i]!.no === no).reduce((a, i) => ((spots.get(i)?.room ?? 0) > (spots.get(a)?.room ?? 0) ? i : a)),
          b = flat(placed(s.bodies[id]), look.v),
          g = Math.max(Math.max(wideOf(b), tallOf(b)) * 3, size * 0.1);
        return { nos: new Set([no]), box: { x0: b.x0 - g, x1: b.x1 + g, y0: b.y0 - g, y1: b.y1 + g } as Box2 | undefined };
      }),
      looks = one.some((q) => wideOf(q.box!) > size * 0.6) ? [{ nos: new Set(one.flatMap((q) => [...q.nos])), box: undefined }] : one;
    for (const q of looks) {
      const as = { label, window: q.box, room: o.more, most: most * (into.size * looks.length > 1 ? 0.6 : 0.8), r: 4, tight: o.tight, under: looks.length < 2 ? under : undefined }; /* A whole part under an inch across says nothing. */
      let d = draw(p, s, look, q.nos, next, q.box ? as : { ...as, least: 24 / size });
      if (d === undefined && !q.box) {
        cramped = true;
        d = draw(p, s, look, q.nos, next, as);
      }
      cramped ||= d === undefined;
      d?.number();
      for (const no of q.nos)
        if (d?.said.has(no)) hidden = hidden.filter((n) => n !== no);
        else if (!main.said.has(no) && !hidden.includes(no)) hidden.push(no);
    }
  }
  // The numbers go on first, so the rings and their letters can keep clear of them.
  main.number(better, rings);
  for (const { at, r, name } of rings) {
    const e = p.ringed(at, r, o.room);
    p.ring(...at, e, THIN);
    p.tag(...at, e, name, { h: 5, room: o.room });
  }
  return { hidden, off: [...off], bare: [...bare].map(([from, l]) => ({ from, types: [...l] })), later, cramped, size: Math.max(wideOf(main.box), tallOf(main.box)) * main.k };
}
/** Steps that fit something, each with the words of the steps round it that don't. */
export type Task = { stage: Stage; also: { no: number; title: string; text: string; first: boolean }[] };
/** One step of the build as the 3D view fits it: the items that go on, in order, and the words for the step. A long step is cut into a few of these, four parts each plus their screws. */
export type Fitting = { no: number; title: string; text: string; adds: number[] };
/** The most parts a step of the 3D build fits at once. Screws, nuts, inserts and ties go with them and don't count. */
const AT_ONCE = 4;
/** Every step that fits something, in order, cut into steps that each fit about four parts plus their screws. A step that only tries something out fits nothing and is left out. */
export function putting(s: Scene): Fitting[] {
  const { m } = s.b,
    out: Fitting[] = [];
  for (const q of stages(s)) {
    if (!q.adds.length) continue;
    // What holds things on goes with what it holds. Everything else is a part, and only four of them go on at once.
    const small = (i: number) => holdsOn(m.items[i]) || !!m.items[i].through?.length,
      fixed = q.adds.filter(small),
      parts = q.adds.filter((i) => !small(i));
    // A step that only adds screws goes on the end of the one before, so a step never starts with screws.
    if (!parts.length && out.length) {
      out.at(-1)!.adds = [...out.at(-1)!.adds, ...fixed];
      continue;
    }
    const lots: number[][] = [];
    for (const i of parts) {
      if (!lots.length || lots.at(-1)!.length >= AT_ONCE) lots.push([]);
      lots.at(-1)!.push(i);
    }
    if (!lots.length) lots.push([]);
    const where = new Map<number, number>(lots.flatMap((l, k) => l.map((i): [number, number] => [i, k]))),
      along = new Map<number, number[]>(lots.map((_, k): [number, number[]] => [k, []]));
    for (const i of fixed) {
      // A fastener goes on with the last part it holds. One that holds nothing here goes with the part just before it.
      const held = (m.items[i].through ?? []).flatMap((j) => where.get(j) ?? []),
        near = parts.filter((j) => q.adds.indexOf(j) < q.adds.indexOf(i)).at(-1),
        k = held.length ? Math.max(...held) : near !== undefined ? (where.get(near) ?? lots.length - 1) : lots.length - 1;
      along.get(k)!.push(i);
    }
    const title = plain(q.step.title),
      text = plain(q.step.text),
      several = lots.length > 1;
    // Parts go on first, then the screws that hold them.
    lots.forEach((l, k) => out.push({ no: out.length + 1, title: several ? `${title} (${k + 1} of ${lots.length})` : title, text, adds: [...l, ...along.get(k)!] }));
  }
  return out;
}
export function tasks(list: Stage[]): Task[] {
  const out: Task[] = [];
  let early: Task["also"] = [];
  for (const q of list) {
    const said = { no: q.no, title: q.step.title, text: q.step.text, first: !out.length };
    if (q.adds.length) {
      out.push({ stage: q, also: early });
      early = [];
    } else if (out.length) out.at(-1)!.also.push({ ...said, first: false });
    else early.push(said);
  }
  return out;
}
const names = (s: Scene, types: string[]) => {
  const l = [...new Set(types.map((t) => shorter(lower(s.parts.find((q) => q.type === t)?.name ?? t), 32)))];
  return l.join(l.some((n) => n.includes(",")) ? "; " : ", ");
};
/** How to read a step's pictures. */
const legend = (s: Scene, stage: Stage, got: Shown): string[] => [
  ...(stage.before.length ? ["Heavy lines are what this step adds."] : []),
  ...(got.off.length ? [`Left off so you can see in, and drawn as a chain outline: ${names(s, got.off)}.`] : []),
  ...got.bare.map((q) => `Left off where it's ${q.from}, and drawn as a chain outline: ${names(s, q.types)}.`),
  ...(got.later.length ? [`Fitted later, and drawn as a chain outline: ${names(s, got.later)}.`] : []),
];

export const stepTitle = ({ no, step }: Stage) => `Step ${no}, ${step.title.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`;
/** The sheet for one step. `sheet` says which drawing shows a part. */
export function stepSheet(s: Scene, t: Task, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">, sheet: (no: number) => string | undefined = () => undefined): Drawing {
  // A smaller main picture leaves more paper for the others. A washer or a nut nobody can see isn't worth another go.
  const short = (q: ReturnType<typeof stepTry>) => q.got.hidden.length + (q.told ? 0 : 1),
    worth = (q: Shown) => q.cramped && q.hidden.some((no) => !holdsOn(s.b.m.items[s.parts[no - 1].items[0]]));
  let best = stepTry(s, t, set, h, sheet);
  const { size } = best.got;
  for (const f of [0.8, 0.64, 0.5]) {
    if (best.told && !worth(best.got)) break;
    const again = stepTry(s, t, set, h, sheet, size * f);
    if (short(again) < short(best)) best = again;
  }
  return best.done();
}
function stepTry(s: Scene, t: Task, set: Setup, h: Omit<Head, "id" | "title" | "type" | "about">, sheet: (no: number) => string | undefined, big?: number): { got: Shown /** Whether there was room for the notes. */; told: boolean; done: () => Drawing } {
  const { stage } = t,
    { step } = stage,
    { s: p, done } = open(set, { ...h, id: `step-${stage.no}`, title: stepTitle(stage), type: "Assembly drawing", scale: null, about: step.text }),
    x = 236,
    w = 168;
  let y = 31;
  const say = (no: number, title: string, text: string, big: boolean, h = 3.5) => {
    const y0 = y - 5;
    y = p.para(x, y, `${no}. ${title}`, w, big ? 5 : 3.5) - (big ? 1.5 : h < 3 ? 1.2 : 0.6);
    y = p.para(x, y, text, w, h) + (big ? 1 : 2.5);
    p.take({ x0: x, x1: x + w, y0, y1: y - 4 });
  };
  for (const q of t.also.filter((a) => a.first)) say(q.no, q.title, q.text, false);
  if (t.also.some((a) => a.first)) y += 2;
  say(stage.no, step.title, step.text, true);
  // How each part is held, in small letters: which screws, how many and where their heads are. How a part holds on by itself is left to the guide.
  const held = joints(s, stage).filter((j) => j.kind !== "own");
  if (held.length) {
    const y0 = y - 4;
    y -= 1.5;
    for (const j of held) y = p.para(x, y, inWords(j), w) + 0.5;
    y += 2.5;
    p.take({ x0: x, x1: x + w, y0, y1: y - 4 });
  }
  // The steps that follow on from this one go under the table, in smaller letters if it's long. A table too long for what's left carries on at the bottom left.
  const parts = new Map<number, number>();
  for (const i of stage.adds) {
    const { no } = s.of[i]!;
    parts.set(no, (parts.get(no) ?? 0) + (s.b.m.items[i].count ?? 1));
  }
  const rows = [...parts]
    .sort((a, b) => a[0] - b[0])
    .map(([no, n]) => {
      const q = s.parts[no - 1];
      return [
        no,
        n,
        nameHere(
          s,
          q,
          stage.adds.filter((i) => s.of[i] === q),
        ),
        q.row?.how === "buy" ? "Bought" : (sheet(no) ?? "Made"),
      ];
    });
  const after = t.also.filter((a) => !a.first),
    long = (h: number) => after.reduce((a, q) => a + wrap(`${q.no}. ${q.title}`, 3.5, w).length * 5.95 + wrap(q.text, h, w).length * h * 1.7 + 2, 0),
    small = after.length && y + 3.9 * (rows.length + 1) + 9 + long(3.5) > 222 ? 2.5 : 3.5,
    end = after.length ? 215 - long(small) : 221,
    tight = Math.min(5, Math.max(4, (end - 4 - y) / (rows.length + 1))),
    top = y,
    most = Math.floor((end - y) / tight) - 1,
    fits = most < 3 ? 0 : most,
    over = rows.slice(fits),
    easy = fits ? tight : Math.min(5, Math.max(4, 90 / (rows.length + 1))),
    left = 283 - easy * (over.length + 1);
  const table = (hidden: Set<number>) =>
    [rows.slice(0, fits), over].forEach((l, i) => {
      if (l.length)
        p.table(
          i ? 25 : x,
          i ? left : top,
          ["Item", "Qty", "Fit in this step", "Drawing"],
          l.map((r) => [r[0], r[1], clip(String(r[2]), 2.5, 104) + (hidden.has(r[0] as number) ? " *" : ""), r[3]]),
          { width: w, flex: 2, row: i ? easy : tight },
        );
    });
  if (over.length) p.take({ x0: 25, x1: 25 + w, y0: left, y1: 284 });
  if (fits) {
    y = top + tight * (Math.min(fits, rows.length) + 1);
    p.take({ x0: x, x1: x + w, y0: top, y1: y + 4 });
  }
  const foot = y + 4;
  y += fits ? 10 : 2;
  for (const q of after) say(q.no, q.title, q.text, false, small);
  const got = pictures(p, s, stage, { from: [24, 14], label: "Not to scale", big });
  table(new Set(got.hidden));
  if (got.hidden.length) p.text(fits ? x : 25, fits ? foot : left - 1.5, "* Out of sight in these pictures.", 2.5);
  const notes = legend(s, stage, got),
    jot = (l: string[]) => p.jot(l, [236, 205], [168, 130, 100, 80, 60, 48]) !== null,
    told = !notes.length || jot(notes) || jot([...(stage.before.length ? ["Heavy lines are what this step adds."] : []), ...(notes.length > 1 || !stage.before.length ? ["Chain outlines are left off so you can see in, or fitted later."] : [])]);
  return { got, told, done };
}
/** The same pictures without the frame, for the build guide, and what to say under them. */
export function stepPicture(s: Scene, stage: Stage): { svg: string; says: string } {
  const room = { x0: 22, x1: 208, y0: 12, y1: 142 },
    set = (deep: number) => {
      const p = new Page();
      p.words.push({ x0: -9, x1: -9, y0: -9, y1: -9, s: "" });
      p.framed = 1;
      return { p, got: pictures(p, s, stage, { from: [26, 15], room, more: { ...room, y1: deep }, label: "", most: 58, tight: true }) };
    };
  // A page has no bottom, so when something has no room the picture gets deeper.
  let best = set(180);
  if (best.got.hidden.length && best.got.cramped) {
    const again = set(250);
    if (again.got.hidden.length < best.got.hidden.length) best = again;
  }
  const { p, got } = best;
  const l = [...p.lines, ...p.words.slice(1)],
    b = l.length ? both(l) : room,
    g = 2,
    box = [b.x0 - g, b.y0 - g, wideOf(b) + g * 2, tallOf(b) + g * 2].map((v) => Math.round(v * 10) / 10),
    out = got.hidden.map((no) => s.parts[no - 1].type),
    svg = p
      .svg(`Step ${stage.no}: ${stage.step.title}`)
      .replace(/width="420mm" height="297mm" viewBox="0 0 420 297"/, `width="${box[2]}mm" height="${box[3]}mm" style="max-width:${Math.round(box[2] * 4.6)}px" viewBox="${box.join(" ")}"`)
      .replace(/<rect width="420" height="297" fill="#fff"\/>/, `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#fff"/>`);
  return { svg, says: [...legend(s, stage, got), ...(out.length ? [`Out of sight here: ${names(s, out)}.`] : [])].join(" ") };
}
export { SPACE };
export type { Vec };
