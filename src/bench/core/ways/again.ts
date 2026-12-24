// A finished part made of sheet, looked at again: other pushes on it, or something new in its way. Everything that takes is read back from the part itself, so one that was kept can be tried just the same.
// It has to hold every place just where that is now, with the stuff and the holes that are there already. Then it goes through the same sums as when it was made: the whole of it as plates, and every panel cut into cubes.
import { finding, type Finding } from "../../lab/finding";
import { add, cross, dot, len, mul, sub, unit, type Vec } from "../../sim/engine";
import { type Fixed } from "../joins";
import { isNo, type Ask, type Gear, type Join, type Made, type Piece, type Workshop } from "../types";
import { around, balance, bare, big, boxOf, Crowd, eats, felt, finer, firm, FLAT, gripsTold, heftOf, heldBy, Ink, jammed, lapOf, lasts, lift, linedOf, low, lowOf, named, near, onFeet, onPaper, picks, placeOf, proofOf, proven, roomIn, soleJob, solidIn, SPIN, spoilt, standing, stoodTold, stuffOf, sum, thingOf, type Finished, type Job, type Loop, type Place, type Plane, type Seat, type Shown, type Thing } from "./flat";
import { bracket, glued, jobIn, jointAt, jointsOf, most, reachOf, spotsOn, toldOf, whole, type Bond, type Part, type Stand } from "./panels";

/** How far a place may have moved and still be the same place, mm. A hole is drilled no truer than that. */ const SAME = 0.25;
/** A hole that's a circle: its middle, and how wide it is. */
const circle = (l: Loop): { at: Loop[number]; d: number } | null => { const c: Loop[number] = [sum(l.map((p) => p[0])) / l.length, sum(l.map((p) => p[1])) / l.length], r = l.map((p) => near(p, c)), R = sum(r) / r.length; return l.length > 15 && Math.max(...r) - Math.min(...r) < 0.02 * R + 0.01 ? { at: c, d: 2 * R } : null; };
/** One panel as it was cut: all of its layers, and every round hole in it. */
type Slice = { ids: string[]; id: string; name: string; F: Plane; line: Loop; cuts: Loop[]; bits: { at: Loop[number]; d: number }[]; kg: number };
const LAYERS = /-layers$/;
/** The panels a part is made of, in the order they were made in. */
function slices(m: Made): { l: Slice[]; one: Piece; n: number } | null {
  const cut = new Map(m.pieces.filter((p) => p.how === "sheet" && p.blank?.way === "sheet").map((p) => [p.id, p])), stacks = m.joins.filter((j) => LAYERS.test(j.id)), inside = new Set(stacks.flatMap((j) => j.holds)), piles = [...cut.keys()].flatMap((id) => { const j = stacks.find((x) => x.holds[0] === id); return j ? [{ id: j.id.replace(LAYERS, ""), of: j.holds.map((x) => cut.get(x)) }] : inside.has(id) ? [] : [{ id, of: [cut.get(id)] }]; });
  const one = piles[0]?.of[0]; if (!one || piles.some((p) => p.of.length !== piles[0].of.length || p.of.some((x) => !x || x.stuff !== one.stuff || (x.blank as { t: number }).t !== (one.blank as { t: number }).t))) return null;
  return { one, n: piles[0].of.length, l: piles.map(({ id, of }): Slice => { const p = of as Piece[], b = p.map((x) => x.blank as Extract<Piece["blank"], { way: "sheet" }>), t = p[0].pose.turn, F: Plane = { at: p[0].pose.at, u: [t[0], t[3], t[6]], v: [t[1], t[4], t[7]], n: [t[2], t[5], t[8]] }; return { ids: p.map((x) => x.id), id, name: p[0].name.replace(/, layer 1$/, ""), F, line: b[0].line, cuts: b[0].holes, bits: b.flatMap((x) => [...x.drill.map((q) => ({ at: q.at, d: q.d })), ...x.holes.flatMap((h) => circle(h) ?? [])]), kg: sum(p.map((x) => x.kg)) }; }) };
}
/** A joint, read back from what it says about itself: where each screw is, and which way it goes in. */
function bondOf(q: Join, f: Fixed, a: number, b: number, P: readonly Slice[], T: number, reach: number): Bond {
  const z = mul(q.at[0].out, bracket(f) ? 1 : -1), p = q.at.map((x) => (glued(f) || bracket(f) ? x.at : add(x.at, mul(z, T)))), [s, e] = [p[0], p.at(-1)!], long = len(sub(e, s)), y0 = long > 1 ? unit(sub(e, s)) : unit(cross(z, P[b].F.n)), top = y0.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0), y = long > 1 || top > 0 ? y0 : mul(y0, -1), mid = mul(add(s, e), 0.5), half = glued(f) ? long / 2 : long / 2 + f.room[0];
  const at = (flip: 1 | -1): Bond => ({ a, b, f, mid, y, z, half, flip, spots: glued(f) ? spotsOn(f, [-half, half], most(f, 2 * half)).map((v) => add(mid, mul(y, v))) : p }), there = (l: Place["holes"], s1: Slice) => l.every((h) => s1.bits.some((x) => near(x.at, h.at) < SAME)); return bracket(f) && !there(jointAt(P[a].F, T, at(1), true, reach).holes, P[a]) ? at(-1) : at(1);
}

/** Tries other pushes on a finished part, however many panels it has. */
export function again(m: Made, ask: Ask, shop: Workshop, g: Gear): Finding[] {
  const a = onFeet(ask), lost = (says: string): Finding[] => [finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, value: 1, limit: 0, unit: "times what it may", better: "less", says, how: "The finished part, with the new pushes on it." })], ANEW = "It has to be held another way now, so it has to be made again.";
  const S = slices(m), all = picks(a, shop); if (!S) return lost("There are no panels here to try."); if (!lasts(a, S.one.stuff!)) return lost(spoilt(a, S.one.stuff!)); if (isNo(all)) return lost(all.no); const { l: P, one, n } = S, t = (one.blank as { t: number }).t, same = all.filter((p) => p.stuff === one.stuff && Math.abs(p.t - t) < 0.01 && p.n === n), pick0 = same.find((p) => m.tools?.some((x) => x.tool === p.cut.tool)) ?? same[0]; if (!pick0) return lost("What it's made of won't do any more, or the tools for it are gone."); const lap = n > 1 ? lapOf(pick0, a, shop) : null, pick = lap ? { ...pick0, lap } : pick0, { T } = pick;
  // Which panel holds what, and whether that's still where it was.
  const each = heldBy(a, shop, pick), seats = P.map((): Seat[] => []); let foot = 0; if (m.grips.length !== a.holds.length) return lost(ANEW);
  for (const [i, h] of a.holds.entries()) {
    const stands = h.kind === "foot" ? m.feet?.[foot++] : undefined, l = each[i]; if (bare(h)) { if (isNo(l)) return lost(l.no); continue; } const grip = m.grips[i], on = P.findIndex((p) => p.ids.some((id) => grip.holds.includes(id))); if (on < 0) return lost(`Nothing holds ${named(a, i)}.`); if (isNo(l)) return lost(l.no);
    const { F, bits } = P[on], drilled = (q: Place) => q.holes.every((x) => bits.some((y) => near(y.at, x.at) < SAME && Math.abs(y.d - x.d) < 0.15));
    // The same screws or pin as before, in the holes that are there.
    const seat = l.filter((p) => p.grip.how === grip.how && p.grip.says === grip.says).map((p) => (stands ? lift(p, sub(stands, p.from)) : p)).flatMap((p): Seat[] => { const s = lowOf(p, F.n, T); return s ? (Math.abs(s.low - dot(F.at, F.n)) < 0.3 ? [{ hold: i, p, side: s.side }] : []) : !p.holes.length && Math.abs(dot(p.out, F.n)) < FLAT ? [{ hold: i, p, side: 0 }] : []; }).find((s) => { const q = placeOf(a, F, T, s, pick.cut.web); return !isNo(q) && drilled(q); }); if (!seat) return lost(ANEW); seats[on].push(seat);
  }
  const ink = new Ink(g.k); try {
    let bonds: Bond[] = [], reach = 0; if (P.length > 1) {
      const kinds = jointsOf(a, shop, pick); if (isNo(kinds)) return lost(kinds.no); const find = (id: string) => P.findIndex((p) => p.ids.includes(id));
      for (const q of m.joins) { if (LAYERS.test(q.id)) continue; const [A, B] = [find(q.holds[0]), find(q.holds.at(-1)!)], f = kinds.find((x) => x.says === q.says); if (A < 0 || B < 0 || A === B) continue; if (!f) return lost("Its joints won't do any more."); reach = reachOf(g, f, T); bonds = [...bonds, bondOf(q, f, A, B, P, T, reach)]; }
    }
    // The stuff and the holes that every place wants have to be there already.
    const D: Finished[] = []; for (const [i, s] of P.entries()) {
      const places = [...seats[i].map((q) => placeOf(a, s.F, T, q, pick.cut.web) as Place), ...bonds.flatMap((b) => (b.a === i || b.b === i ? [jointAt(s.F, T, b, b.a === i, reach)] : []))], want = places.flatMap((p) => p.holes), bitten = seats[i].findIndex((_, k) => places.some((p, n) => n !== k && eats(p, places[k]))), round = s.cuts.map(circle), holes = s.cuts.filter((_, k) => !want.some((h) => round[k] && near(h.at, round[k]!.at) < SAME)), b = boxOf(s.line), shape = ink.keep(new g.k.m.CrossSection([s.line, ...holes]));
      if (bitten >= 0) return lost(`Another hole goes through what holds ${named(a, seats[i][bitten].hold)}.`);
      if (!want.every((h) => s.bits.some((x) => near(x.at, h.at) < SAME && Math.abs(x.d - h.d) < 0.15))) return lost(ANEW); /* What its slots take away was allowed when it was drawn. */ const gone = places.flatMap((p) => p.minus ?? []), all1 = ink.fill(seats[i].flatMap((_, k) => places[k].must)), must = gone.length ? ink.less(all1, ink.fill(gone)) : all1; if (seats[i].length && ink.less(must, shape).area() > Math.max(1, 0.01 * must.area())) return lost(ANEW); if (a.within && ink.less(shape, roomIn(ink, s.F, T, a.within)).area() > 1) return lost("It sticks out of the room there is for it now.");
      D.push({ shape, line: s.line, holes, F: s.F, lined: linedOf([s.line, ...holes]), size: [b.w, b.h], kg: s.kg });
    }
    const way0 = around(a, g, T); for (const s of seats.flat()) { const q = jammed(a, g, s.p, T, way0); if (q) return lost(`What holds ${named(a, s.hold)} would ${q} now.`); }
    const keep = [...way0, ...a.holds.flatMap((h, i) => { const l = each[i]; return bare(h) && !isNo(l) ? l[0].room(T) : []; }), ...seats.flat().flatMap((s) => (s.side ? s.p.room(T) : []))];
    /** Tries all of them, and then the one that works hardest on finer cubes. */ const tryAll = (jobs: Job[]): Shown[] | string => {
      const out: { s: Shown; squeeze: number[] }[] = []; for (const [i, j] of jobs.entries()) { const at = j.make.map((f) => f(D[i].F)), feet = at.flatMap((x, k) => (x.feel.foot === undefined ? [] : [k])), { squeeze } = onPaper(at, feet, j.cases.map((c) => SPIN(D[i].F, c)), T, stuffOf(a, pick, D[i].lined), j.still, Math.max(5, pick.cut.web), typeof j.base === "number"), s = proven(j, D[i], squeeze, jobs.length > 1 ? 1 : 0, undefined, true); if (isNo(s)) return s.no; out.push({ s, squeeze }); }
      const top = out.reduce((k, x, i) => (x.s.over > out[k].s.over ? i : k), 0); if (!out[top].s.first && out[top].s.over <= 1 && finer(jobs[top], D[top], out[top].s)) { const s = felt(jobs[top], D[top], out[top].squeeze, out[top].s); if (isNo(s)) return s.no; out[top] = { ...out[top], s }; } return out.map((x) => x.s); };
    // What holds its panels together has to be clear of everything as well, and none of it may go under the floor.
    const bought = m.joins.filter((q) => !LAYERS.test(q.id)).flatMap((q) => q.parts.flatMap((id) => m.pieces.filter((p) => p.id === id))).map((p) => thingOf(p));
    const hit = (jobs: Job[]) => {
      const flat1 = jobs.map((j, i): Thing => ({ s: solidIn(D[i], j.make.map((f) => f(D[i].F)), T), pose: { at: P[i].F.at, turn: m.pieces.find((p) => p.id === P[i].ids[0])!.pose.turn }, says: `the ${low(P[i].name)}` })), what = (x: { says: string }) => big(low(x.says)), crowd = new Crowd(g); try {
        for (const x of flat1) { const q = crowd.hit(x, keep); if (q) return `${what(q)} is in its way now.`; } for (const x of bought) { const q = crowd.hit(x, keep); if (q) return `${what(q)} is in the way of ${x.says} now.`; }
        const past = crowd.outside(a, bought); if (past) return `${what(past)} sticks out of the room there is for it now.`; const q = crowd.sunk(a, [...flat1, ...bought]); return q ? `${what(q)} would be under the floor now.` : ""; } finally { crowd.free(); } };
    const own = new Set(P.flatMap((p) => p.ids)), heft = balance([...D.map((d) => heftOf(d, T)), ...m.pieces.filter((p) => !own.has(p.id)).map((p) => ({ kg: p.kg, at: p.pose.at }))]), up = standing(a, new Map(seats.flat().flatMap((s): [number, Vec][] => (a.holds[s.hold].kind === "foot" ? [[s.hold, s.p.from]] : []))), heft.kg, heft.at);
    if (P.length === 1) { const j = soleJob({ a, g, shop, ink, pick }, P[0].F, seats[0], D[0].shape, { price: 0, minutes: 0, kg: 0 }), way = hit([j]); if (way) return lost(way); const s = tryAll([j]); return typeof s === "string" ? lost(s) : [...proofOf(j, s[0], "panel").proof, ...(up ? stoodTold(a, up).proof : []), ...gripsTold(a, seats[0]).proof]; }
    const y: Part = { a, g, shop, ink, p: pick, T, reach }, holds = new Map(seats.flatMap((l, on) => l.map((s): [number, Stand] => [s.hold, { on, at: s.p.from, r: Math.max(2, (placeOf(a, P[on].F, T, s, pick.cut.web) as Place).wide / 2), firm: firm(a.holds[s.hold], s.p) }]))), plain = D.every((d) => d.line.length === 4 && !d.holes.length), w = whole(g.e, T, stuffOf(a, pick, 0.75), D.map((d) => ({ F: d.F, size: d.size, ...(plain ? {} : { line: d.line, holes: d.holes }) })), bonds, holds, a, plain ? 20 : 12, true); if (isNo(w)) return lost(w.no);
    const jobs = P.map((p, i) => jobIn(y, i, p.id, p.name, seats[i], bonds, w, p.F, D[i].shape)), way = hit(jobs); if (way) return lost(way); const s = tryAll(jobs); return typeof s === "string" ? lost(s) : toldOf(a, T, P.map((p, i) => ({ name: low(p.name.slice(a.name.length + 2)), j: jobs[i], shown: s[i], seats: seats[i] })), bonds, w, up).proof;
  } finally { ink.free(); }
}
