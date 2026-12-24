// A plain round rod for things that stand in one straight line: a metal rod, a wooden dowel, a tube, or a threaded rod with nuts on. It goes through their round holes, or cord gets tied round it.
// Every size that shops sell is tried on paper, by sums from any book on beams, and the cheapest that holds goes on to the engine's frame for its proof.
// How well a thing holds on to a rod is for the thing itself to say. Where nothing stops it from sliding or turning, or nobody says how well it holds, the answer is no.
import { finding, type Finding } from "../../lab/finding";
import { cut, rod as bar, tube, type Solid } from "../../machine/solid";
import { MAINS } from "../../materials/main";
import { add, cross, dot, len, mul, sub, unit, type Vec } from "../../sim/engine";
import { proveSticks, type SticksProof } from "../../sim/sticks";
import { pads } from "../pads";
import { called, cost, cuts, section, sized, stock, bears } from "../shop";
import { gone, itself, presses, RUBS, woody } from "../shop/carries";
import { facing, holder, METRIC, nut, SIZES, washer, type Size } from "../shop/fixings";
import { isNo, type Ask, type Cut, type Gear, type Join, type Made, type No, type Piece, type PortKinds, type Stock, type Way, type Workshop } from "../types";
import { bare, big, low, named, no, r1, r2, runsInto, says, stood, sum } from "./flat";
import { further, inWay, momentsOf, NEAR, sawing, skinOf, stuffed, stuffOf, told, weak, type Why } from "./sawn";
import { across, circle, squareTo, worked, type Straight } from "./straight";

// ---- what's on sale ----
/** Something round that a shop sells, and the saw that cuts it. A thread only bends as well as what's left inside it: its crests carry nothing. */
export type Round = { of: Stock; saw: Cut; /** Minutes for one cut. */ cut: number; core: number; wall: number; size?: Size };
/** How deep a thread is cut, both sides together, for each mm of its pitch (DIN 13). */ const DEEP = 1.22687;
export function roundIn(shop: Workshop): Round[] {
  return stock(shop, { form: ["dowel", "rod", "thread", "tube"] }).flatMap((of) => {
    // This tube is square.
    const c = of.stuff === "boxsteel" ? no("") : cuts(shop, of.stuff, of.w), size = SIZES.find((s) => METRIC[s].d === of.w), thread = of.form === "thread"; if (isNo(c) || (thread && !size)) return []; const saw = [...c].sort((x, y) => sawing(x, of.w) - sawing(y, of.w))[0], core = thread ? of.w - DEEP * METRIC[size!].pitch : of.w; return [{ of, saw, cut: sawing(saw, of.w), core, wall: of.form === "tube" ? of.t : core / 2, ...(thread ? { size } : {}) }];
  });
}
const kindOf = (b: Round) => (b.size ? "threaded rod" : `${called(b.of.stuff)} ${b.of.form}`), nameOf = (b: Round) => (b.size ? `${b.size} ${kindOf(b)}` : `${r2(b.of.w)} mm ${kindOf(b)}`), oneOf = (b: Round) => `${/^(M|8|11 |18 )/.test(nameOf(b)) ? "an" : "a"} ${nameOf(b)}`;

// ---- where it runs ----
/** What no rod does, whatever it holds. */
function never(a: Ask): No | null {
  if (a.cover) return no("A rod doesn't close anything in.", { do: "split", says: "A case could, with this part inside it." }); if (a.hum) return no(`It mustn't ring under ${a.hum} Hz, and nobody has worked that out for rods yet.`); if (a.holds.some((h) => h.kind === "foot")) return no("A rod can't stand on the floor by itself.");
  const odd = a.holds.findIndex((h) => !bare(h) && h.kind !== "bore" && h.kind !== "eye" && h.kind !== "hand"); if (odd >= 0) return no(`A rod goes through round holes or has cord tied round it, and ${named(a, odd)} needs something else.`, { do: "thing", says: "Something with a round hole in it would do.", hold: a.holds[odd].id });
  const flat = a.holds.findIndex((h) => h.kind === "bore" && "wh" in (h.is as object)); if (flat >= 0) return no(`${big(named(a, flat))} runs on a flat rail, not on a round rod.`); if (!a.holds.some((h) => h.kind === "bore" || h.kind === "eye")) return no("There's nothing here that goes on a rod."); if (!a.cases.length) return no("Nobody has worked out yet what pushes on it, so there's nothing to test it with.");
  const lost = a.holds.findIndex((h, n) => bare(h) && (a.still.some((z) => z.a === n || z.b === n) || a.cases.some((c) => c.on.some((q) => q.hold === n && len(q.f) + len(q.m) * 1000 > 0.01)))); return lost < 0 ? null : no(`Something leans on the opening for ${named(a, lost)}, and there's nothing there to lean on.`);
}
/** One straight line, and how far out of it a hole or a cord may be, mm. */
type Line = { at: Vec; u: Vec }; const OUT = { bore: 0.2, eye: 1 };
const boreOf = (h: Ask["holds"][number]) => h.is as PortKinds["bore"];
function lineOf(a: Ask): Line | No {
  const bore = a.holds.find((h) => h.kind === "bore"), l = a.holds.flatMap((h, n) => (h.kind === "bore" || h.kind === "eye" ? [n] : [])), far = a.holds.filter((h) => !bare(h)).flatMap((p, i, all) => all.slice(0, i).map((q) => sub(p.at, q.at))).sort((x, y) => len(y) - len(x))[0], way = bore ? bore.out : far && len(far) > 2 ? far : a.holds[l[0]].out;
  let u = unit(way); if (u.reduce((m, x) => (Math.abs(x) > Math.abs(m) + 1e-9 ? x : m), 0) < 0) u = mul(u, -1); const at = (bore ?? a.holds[l[0]]).at;
  for (const n of l) { const h = a.holds[n]; if (h.kind === "bore" && Math.abs(dot(unit(h.out), u)) < 0.9998) return no(`${big(named(a, n))} faces another way than the rest, so no one straight rod goes through them all.`, { do: "port", says: "Turned the same way as the others, it would do.", hold: h.id }); const by = squareTo(sub(at, h.at), u), mm = r1(Math.ceil(len(by) * 10) / 10); if (len(by) > OUT[h.kind as "bore" | "eye"]) return no(`${big(named(a, n))} is ${mm} mm out of line with the rest, so no one straight rod goes through them all.`, { do: "port", says: `Moved ${mm} mm, it would be in line with the others.`, hold: h.id, by: by.map(r2) as Vec }); }
  const lost = a.holds.findIndex((h) => h.kind === "hand" && len(squareTo(sub(h.at, at), u)) > NEAR); return lost < 0 ? { at, u } : no(`${big(named(a, lost))} is nowhere near a straight rod that goes through the rest.`, { do: "port", says: "Nearer the line of the others would do.", hold: a.holds[lost].id });
}
/** The same question with every push on a hole taken about the middle of the hole, where the rod really feels it, rather than about its mouth. */
const midOf = (h: Ask["holds"][number]): Vec => (h.kind === "bore" ? add(h.at, mul(unit(h.out), boreOf(h).long / 2)) : h.at);
const middled = (a: Ask): Ask => ({ ...a, holds: a.holds.map((h) => ({ ...h, at: midOf(h) })), cases: a.cases.map((c) => ({ ...c, on: c.on.map((o) => ({ ...o, m: sub(o.m, mul(cross(sub(midOf(a.holds[o.hold]), a.holds[o.hold].at), o.f), 1e-3)) })) })) });

// ---- how each thing sits on it ----
/** How much thinner than its hole a rod may be, mm: enough to go in, and no more than what grips it can take up. A looser one would rattle. */
const PLAY: Record<PortKinds["bore"]["grip"], number> = { press: 0.03, screw: 0.15, clamp: 0.3, turns: 0.6, slides: 0.6 };
/** What has to run along a rod that nobody ground true needs this much air, mm. */ const RUNS = 0.15;
/** Less than this along a rod or round it, N and N·m, and its own rubbing holds it. */ const STRAY = { along: 0.5, twist: 0.005 };
/** A clove hitch goes round nearly twice and pulls itself tight. One turn that rubs as little as 0.15 would already hold 0.9 of the cord's pull from sliding along (two pi times that). A quarter is counted on. */ const HITCH = 0.25;
/** A thing or a cord on the rod. `may`: what stops it from sliding along, going sideways and turning. Nought: nothing does. Null: nobody says. */
type Spot = { n: number; from: number; to: number; may: { along: number | null; across: number; twist: number | null }; /** How much of the rod's own skin a sideways push and a tipping one use up: the share for each N and each N·m. */ skin: [push: number, tip: number]; kit: Piece[]; minutes: number; grip: Omit<Join, "id" | "holds" | "parts"> };
function spotOn(a: Ask, shop: Workshop, L: Line, b: Round, n: number): Spot | No {
  const h = a.holds[n], w = b.of.w, s = dot(sub(h.at, L.at), L.u), me = named(a, n), { stuff } = b.of, long = a.cases.some((c) => c.long), press = presses(stuff, { wet: a.wet, warm: a.warm, long }) * (woody(stuff) ? 3 : 1);
  if (h.kind === "eye") { const d = (h.is as PortKinds["eye"]).d, past = Math.max(8, 3 * d); if (b.size) return no(`A thread would wear the cord of ${me} through.`); return { n, from: s - past, to: s + past, may: { along: -HITCH, across: Infinity, twist: 0 }, skin: [1 / (press * d * w), 0], kit: [], minutes: 2, grip: { how: "knot", at: [{ at: h.at, out: h.out }], undo: "hand", says: "The cord is tied round it with a clove hitch and two half hitches." } }; }
  const is = boreOf(h), out = unit(h.out), dir = Math.sign(dot(out, L.u)), play = is.d - w, slides = !!h.free?.includes("slides"), turns = !!h.free?.includes("turns"), own = is.grip === "screw" || is.grip === "press" || is.grip === "clamp", hole = sized(is.d);
  if (play < -0.05 || play > PLAY[is.grip] + 0.01) return no(`Nothing round that shops sell fits ${hole} the way ${me} needs it.`, { do: "thing", says: "Something with a hole of another size would do.", hold: h.id }); if (is.grip === "press" && b.size) return no("A thread doesn't sit tight in a plain hole.");
  if (slides && (b.size || play < RUNS)) return no(b.size ? `${big(me)} has to slide along it, and a thread would stop that.` : `${big(me)} has to slide along it, and a plain rod from a shop isn't smooth or true enough for that in ${hole}.`, { do: "thing", says: "A ground steel shaft would do.", hold: h.id });
  const skin: Spot["skin"] = [1 / (press * w * is.long), 6000 / (press * w * is.long ** 2)], may = (along: number | null, twist: number | null) => ({ along, across: h.may?.across ?? Infinity, twist }), ends = (more: number): [number, number] => { const e = [s - dir * more, s + dir * (is.long + more)]; return [Math.min(...e), Math.max(...e)]; }, free = turns && slides ? "turn and slide" : turns ? "turn" : "slide";
  if (own) { const [from, to] = ends(0); return { n, from, to, may: may(slides ? Infinity : (h.may?.along ?? null), turns ? Infinity : (h.may?.twist ?? null)), skin, kit: [], minutes: is.grip === "press" ? 2 : 1, grip: is.grip === "screw" ? { how: "grub", at: [{ at: h.at, out: mul(out, -1) }], undo: "tool", says: `It goes all the way through ${hole}, and the little screw at the side is done up on it.` } : is.grip === "clamp" ? { how: "clip", at: [{ at: h.at, out: mul(out, -1) }], undo: "tool", says: `It goes all the way through ${hole}, and the clamp is pulled tight on it.` } : { how: "press", at: [{ at: h.at, out: mul(out, -1) }], undo: "tool", says: `It's tapped all the way into ${hole}, with a bit of wood between it and the hammer.` } }; }
  // A plain hole. On a thread, nuts and washers either side stop the thing from sliding: tight if it mustn't turn, just short of it if it must.
  const t = b.size && !slides ? holder(shop, b.size, true) : null; if (b.size && t) {
    const m = METRIC[b.size], kind = turns ? ("lock" as const) : ("nut" as const), gap = turns ? 0.5 : 0, [, high] = m[kind], [, wide, thick] = m.washer, pull = itself(m).pull * 0.5, [from, to] = ends(gap + thick + high + 1.5 * m.pitch), sides = [-1, 1].map((k) => ({ way: mul(out, k), at: add(h.at, mul(out, k < 0 ? -gap : is.long + gap)) }));
    const kit = sides.flatMap(({ way, at }, i): Piece[] => [{ ...washer(b.size!), id: `${h.id}-washer-${i + 1}`, pose: { at, turn: facing(way) } }, { ...nut(b.size!, kind), id: `${h.id}-nut-${i + 1}`, pose: { at: add(at, mul(way, thick)), turn: facing(way) } }]); return { n, from, to, may: may(Math.min(pull, h.may?.along ?? Infinity), turns ? Infinity : Math.min((RUBS * pull * wide) / 3000, h.may?.twist ?? Infinity)), skin, kit, minutes: 3, grip: { how: "nut", at: sides.map(({ way, at }) => ({ at: add(at, mul(way, thick + high)), out: way })), undo: "tool", tool: t, size: m[kind][0], stays: true, says: turns ? `An ${b.size} lock nut and a washer on each side of it, stopping just short, so that it can turn.` : `An ${b.size} nut and a washer on each side of it, done up tight.` } };
  }
  const [from, to] = ends(0); return { n, from, to, may: may(slides ? Infinity : 0, turns ? Infinity : 0), skin, kit: [], minutes: 0.5, grip: { how: "pin", at: [{ at: h.at, out: mul(out, -1) }], undo: "hand", says: `It goes through ${hole}${turns || slides ? `, loose enough to ${free}` : ""}.` } };
}
/** How much of what it may carry one thing on the rod gets, at worst, and when. Nothing there to stop it: infinity. */
function loadOn(a: Ask, L: Line, p: Spot): { share: number; when: string; way: "along" | "across" | "twist" | "skin" } {
  let best: ReturnType<typeof loadOn> = { share: 0, when: "", way: "across" }; for (const c of a.cases) for (const o of c.on) if (o.hold === p.n) {
    const along = Math.abs(dot(o.f, L.u)), aside = len(squareTo(o.f, L.u)), twist = Math.abs(dot(o.m, L.u)), tip = len(squareTo(o.m, L.u)), of = (v: number, may: number | null, stray: number) => (v <= stray ? 0 : may === null || may === 0 ? Infinity : v / (may < 0 ? Math.max(1e-9, -may * aside) : may));
    for (const [way, share] of [["along", of(along, p.may.along, STRAY.along)], ["twist", of(twist, p.may.twist, STRAY.twist)], ["across", aside / p.may.across], ["skin", aside * p.skin[0] + tip * p.skin[1]]] as const) if (share > best.share) best = { share, when: c.says, way };
  } return best;
}
/** Why a thing won't stay where it is on the rod. */
function comesOff(a: Ask, p: Spot, x: ReturnType<typeof loadOn>, b: Round): No {
  const me = named(a, p.n), when = says(x.when), hold = a.holds[p.n].id, none = x.way === "along" ? p.may.along : p.may.twist, verb = x.way === "twist" ? "turning on" : "sliding along"; if (!Number.isFinite(x.share)) return none === null ? no(`Nobody says how well ${me} holds on to a rod, and when ${when} it has to.`, { do: "thing", says: "Something whose maker says so would do.", hold }) : no(`Nothing would stop ${me} from ${verb} the rod when ${when}.`, { do: "thing", says: "A collar beside it, held by a little screw, would do.", hold });
  const k = r1(Math.max(1.1, x.share)); if (x.way === "along" && (p.may.along ?? 0) < 0) return no(`The cord of ${me} would slide along the rod when ${when}.`, { do: "port", says: "Pulled more squarely to the rod, it would stay.", hold }); return x.way === "skin" ? no(`When ${when}, ${me} would press into ${low(oneOf(b))} ${k} times as hard as it may.`, { do: "thing", says: "Something with a longer hole would do.", hold }) : no(`When ${when}, ${me} would carry ${k} times what it may.`, { do: "job", says: `${k} times less push would do.`, hold });
}

// ---- a rod where it goes ----
type Laid = { b: Round; L: Line; mid: Vec; long: number; spots: Spot[] };
function laid(a: Ask, shop: Workshop, L: Line, b: Round): Laid | No {
  const damp = gone(b.of.stuff, { wet: a.wet, warm: a.warm }); if (damp) return no(damp); const spots: Spot[] = []; for (const [n, h] of a.holds.entries()) if (h.kind === "bore" || h.kind === "eye") { const p = spotOn(a, shop, L, b, n); if (isNo(p)) return p; spots.push(p); }
  // Two things can't have the same bit of it.
  const row = [...spots].sort((x, y) => x.from - y.from), tight = row.findIndex((p, i) => i > 0 && row[i - 1].to > p.from + 0.05 && (row[i - 1].kit.length > 0 || p.kit.length > 0)); if (tight > 0) return no(`There's no room for nuts between ${named(a, row[tight - 1].n)} and ${named(a, row[tight].n)}.`, { do: "port", says: `${r1(row[tight - 1].to - row[tight].from)} mm further apart would do.`, hold: a.holds[row[tight].n].id });
  // Somebody measures it, so it's whole millimetres, and never longer than the way from one end hole to the other.
  const hands = a.holds.filter((h) => h.kind === "hand").map((h) => dot(sub(h.at, L.at), L.u)), from = Math.min(...spots.map((p) => p.from), ...hands), to = Math.max(...spots.map((p) => p.to), ...hands), long = Math.floor(to - from + 1e-6); if (long < 5) return no("It would be too short to saw."); return long > b.of.long ? no(`It would be ${long} mm long, and the longest that shops sell is ${b.of.long}.`) : { b, L, mid: add(L.at, mul(L.u, (from + to) / 2)), long, spots };
}
const straight = (x: Laid): Straight => { const [v, w] = across(x.L.u); return { u: x.L.u, v, w, mid: x.mid, long: x.long, sec: circle(x.b.core, x.b.wall), gaps: [] }; };
const heavy = (x: Laid) => section(x.b.of) * x.long * bears(x.b.of.stuff).rho * 1e-9;
/** Filing or sanding both of its ends, minutes. */ const ENDS = 2;
const costOf = (a: Ask, shop: Workshop, x: Laid) => { const kits = x.spots.flatMap((p) => p.kit); return cost({ buy: x.b.of.price + sum(kits.map((k) => k.price)), hands: (x.long < x.b.of.long ? x.b.cut + ENDS : 0) + sum(x.spots.map((p) => p.minutes)), machine: 0, kg: heavy(x) + sum(kits.map((k) => k.kg)) }, shop, a.gram); };
/** The rod in its own directions: along z, its middle at nought. A thread is drawn a little thin, so that a nut can be round it. */
const solid = (x: Laid): Solid => { const r = (x.b.of.w / 2) * (x.b.size ? 0.95 : 1); return x.b.wall < x.b.core / 2 - 1e-6 ? tube(r, r - x.b.wall, x.long, "z", [0, 0, 0], 48) : bar(r, x.long, "z", [0, 0, 0], 48); };
/** What it runs into, nuts and all. Its own holes are cut out of whatever has them, since a drawn hole has corners. */
function meets(a: Ask, shop: Workshop, g: Gear, x: Laid): string | null {
  const holes = a.holds.flatMap((h) => (h.kind === "bore" ? [stood(bar(x.b.of.w / 2 + 0.6, boreOf(h).long + 2, "z"), { at: midOf(h), turn: facing(h.out) })] : [])), open = a.holds.flatMap((h, n) => { if (!bare(h)) return []; const p = pads(h, x.b.of.stuff, shop, "rod", n); return isNo(p) ? [] : p[0].room(0); }), own = [stood(solid(x), { at: x.mid, turn: facing(x.L.u) })];
  const keep = [...inWay(a, g, 0), ...open].map((k) => ({ says: k.says, s: cut(stood(k.s, k.pose), ...holes), pose: { at: [0, 0, 0] as Vec, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] as Piece["pose"]["turn"] } })).filter((k) => skinOf(g, k.s)), nuts = x.spots.flatMap((p) => p.kit.map((k) => stood(k.bits[0].s, k.pose))); for (const s of [...own, ...nuts]) { const q = runsInto(g, s, keep); if (q) return q.says; } return null;
}
const outside = (a: Ask, x: Laid): boolean => { const w = a.within; return !!w && x.mid.some((c, k) => { const e = Math.abs(x.L.u[k]), half = (e * x.long) / 2 + (x.b.of.w / 2) * Math.sqrt(Math.max(0, 1 - e * e)); return c - half < w.lo[k] - 0.05 || c + half > w.hi[k] + 0.05; }); };
/** The proof: the frame, with the rod cut in four or more, then what each thing on it carries. */
function sure(a: Ask, g: Gear, x: Laid): { proof: Finding[]; set: Made["set"] } {
  const m = middled(a), wide = 1e5, { of, core, wall } = x.b, [v, w] = across(x.L.u), p: SticksProof = proveSticks(g.e, { stuff: stuffOf(a, of.stuff), sold: [{ w: core, t: core, long: of.long, price: of.price, cut: 0, wall }], fix: () => [], holds: m.holds.map((h) => ({ at: h.at, hand: true as const })), moments: momentsOf(m), still: m.still, keep: [], lo: [-wide, -wide, -wide], hi: [wide, wide, wide], gram: a.gram, kerf: x.b.saw.kerf }, { sticks: [{ at: x.mid, turn: [x.L.u, v, w], long: x.long, sold: 0 }], joints: [], on: m.holds.map(() => ({ stick: 0, pad: 0 })), feet: [], bought: [{ sold: 0, cuts: [x.long] }] });
  const { proof, set } = told(m, { stuff: of.stuff, seats: [] }, p, "The rod cut in four or more. Every push on it, one moment at a time."); for (const q of x.spots) { const l = loadOn(m, x.L, q); if (l.share <= 0) continue; const some = Number.isFinite(l.share) ? l.share : 99; proof.push(finding({ id: `${a.id}-grip-${a.holds[q.n].id}`, name: `${a.name}, how it holds ${named(a, q.n)}`, value: Math.round(some * 1000) / 1000, limit: 1, unit: "of what it may carry", better: "less", says: Number.isFinite(l.share) ? `When ${says(l.when)}, ${named(a, q.n)} carries ${r1(l.share * 100)}% of what it may.` : comesOff(a, q, l, x.b).no, how: q.grip.says ?? "" })); set.push({ by: "strength", share: some, says: `what holds ${named(a, q.n)}` }); } return { proof, set: set.sort((s, t) => t.share - s.share) };
}

// ---- picking one ----
/** Every rod that goes through everything, the cheapest first, and why none does if there isn't one. */
function tries(a: Ask, shop: Workshop, pick: (b: Round) => boolean): { l: { x: Laid; total: number }[]; why: Why | null } {
  const L = lineOf(a); if (isNo(L)) return { l: [], why: { rank: 2, no: L } }; let why: Why | null = null; const m = middled(a), l: { x: Laid; total: number }[] = []; for (const b of roundIn(shop)) { if (!pick(b)) continue; const x = laid(a, shop, L, b); if (isNo(x)) { why = further(why, { rank: /^Nothing round/.test(x.no) ? 1 : 1.5, no: x }); continue; } const off = x.spots.map((p) => ({ p, q: loadOn(m, L, p) })).sort((p, q) => q.q.share - p.q.share)[0]; if (off.q.share > 1) { why = further(why, { rank: 3 + 1 / off.q.share, no: comesOff(a, off.p, off.q, b) }); continue; } l.push({ x, total: costOf(a, shop, x).total }); }
  return { l: l.map((q, i) => ({ q, i })).sort((p, q) => p.q.total - q.q.total || p.i - q.i).map((p) => p.q), why };
}
const paper = (a: Ask, x: Laid) => { const m = middled(a), r = worked(straight(x), m.holds.map((h) => h.at), m.cases, stuffed(a, x.b.of.stuff), a.still); return { r, most: Math.max(r.share, r.bows, ...a.still.map((z, i) => r.far[i] / z.mm)) }; };
/** How much of a limit the sums on paper may use. The proof looks more closely. */ const LIGHT = 0.995;
/** The cheapest rod that holds everything, or why none does. `pick` leaves out what somebody doesn't want. */
export function best(a: Ask, shop: Workshop, g: Gear, pick: (b: Round) => boolean = () => true): Made | No {
  const n = never(a); if (n) return n; const { l, why: none } = tries(a, shop, pick); let why = none; for (const { x } of l) {
    const { r, most } = paper(a, x); if (most > LIGHT) { why = further(why, weak(a, big(oneOf(x.b)), r)); continue; } if (outside(a, x)) { why = further(why, { rank: 6, no: no("It would stick out of the room there is for it.", { do: "room", says: "A little more room round it would do." }) }); continue; }
    const hit = meets(a, shop, g, x); if (hit) { why = further(why, { rank: 6, no: no(`It would run into ${low(hit)}.`, { do: "room", says: "A little more room there would do." }) }); continue; } const p = sure(a, g, x), bad = p.proof.find((f) => !f.ok); if (bad) { why = further(why, { rank: 7, no: no(bad.says) }); continue; } return writeUp(a, shop, x, p);
  } return (why ?? { no: no("No rod that shops sell does it.") }).no;
}
function writeUp(a: Ask, shop: Workshop, x: Laid, p: { proof: Finding[]; set: Made["set"] }): Made {
  const { of, saw, size } = x.b, id = `${a.id}-rod`, wood = woody(of.stuff), whole = x.long >= of.long, has = (t: Workshop["tools"][number]) => shop.tools.includes(t), what = nameOf(x.b), all = costOf(a, shop, x), kits = x.spots.flatMap((s) => s.kit), seat = new Map(x.spots.map((s) => [s.n, s]));
  const piece: Piece = { id, name: a.name, bits: [{ s: solid(x), c: MAINS[of.stuff].color ?? "#b9bec5", ...(wood ? {} : { shine: "metal" as const }) }], pose: { at: x.mid, turn: facing(x.L.u) }, kg: heavy(x), price: of.price, how: "rod", stuff: of.stuff, look: wood ? "pine" : "steel", size: `${what}, ${x.long} mm long`, search: `${what} ${of.long} mm`, from: of.from, blank: { way: "rod", d: of.w, long: x.long, ...(size ? { thread: size } : {}) } };
  const grips = a.holds.map((h, n): Omit<Join, "id"> => { const s = seat.get(n); return s ? { ...s.grip, holds: [id], parts: s.kit.map((k) => k.id) } : { how: "rests", holds: [id], parts: [], at: [{ at: h.at, out: h.out }], undo: "hand" }; });
  const smooth = wood ? "Sand its ends round" : has("files") ? "File its ends round" : has("sandblock") ? "Rub its ends round on sandpaper" : "Take the sharp edge off its ends", steps: Made["steps"] = [{ title: whole ? `Get the ${low(a.name)} ready` : `Saw the ${low(a.name)}`, pieces: [id], text: `${whole ? `It's one whole length of ${what}, ${of.long} mm long.` : `From one length of ${what}, ${of.long} mm long, saw a piece of ${x.long} mm. ${size ? "Wind a nut on past the mark first: taking it off again over the sawn end puts the thread right. " : ""}${has("clamps") ? "Clamp it down close to the mark." : "Hold it down hard on the edge of a table, close to the mark."}`} ${smooth}, so that nothing catches.` }];
  // The same way of holding on, at several places of one thing, is one step.
  const done = new Map<string, Made["steps"][number]>(); for (const s of x.spots) { const title = `Put the ${low(a.name)} through ${named(a, s.n)}`, tie = s.grip.how === "knot" ? `Tie ${named(a, s.n)} to the ${low(a.name)}` : title, k = `${tie} ${s.grip.says}`, had = done.get(k), on = [id, ...s.kit.map((q) => q.id)]; done.set(k, had ? { ...had, text: `${s.grip.says} It's the same at every place on it.`, pieces: [...new Set([...had.pieces, ...on])] } : { title: tie, text: s.grip.says ?? "", pieces: on }); } steps.push(...done.values());
  return { way: "rod", says: `${big(oneOf(x.b))}, ${x.long} mm long.`, pieces: [piece, ...kits], joins: [], grips, cost: all, proof: p.proof, steps, set: p.set, tools: whole ? [] : [{ tool: saw.tool }, ...(!wood && has("files") ? [{ tool: "files" as const }] : has("sandblock") ? [{ tool: "sandblock" as const }] : [])] };
}

export const rod: Way = {
  id: "rod", name: "Plain rod",
  can: (shop) => { if (roundIn(shop).length) return true; const c = cuts(shop, "steel", 8); return isNo(c) ? c : no("Nothing round that shops sell can be cut with the tools you've ticked."); },
  guess(a, shop) { const c = never(a) ?? this.can(shop); if (c !== true) return c; const { l, why } = tries(a, shop, () => true); let last = why; for (const { x, total } of l) { const { r, most } = paper(a, x); if (most <= LIGHT) return { total, kg: heavy(x) }; last = further(last, weak(a, big(oneOf(x.b)), r)); } return (last ?? { no: no("No rod that shops sell does it.") }).no; },
  bid(a, shop, g) { const c = this.can(shop); if (c !== true) return c; const m = best(a, shop, g); return isNo(m) ? m : [m]; },
  prove(m, a, shop, g) {
    const lost = (says: string): Finding[] => [finding({ id: `${a.id}-strength`, name: `${a.name}, strength`, value: 1, limit: 0, unit: "times what it may", better: "less", says, how: "The finished rod, with the new pushes on it." })], n = never(a); if (n) return lost(n.no); const p = m.pieces.find((q) => q.how === "rod"), k = p?.blank; if (!p || k?.way !== "rod") return lost("There's no rod here to try.");
    // The rod there is, where it is. Its things have to be on it still, held the same way.
    const b = roundIn(shop).find((q) => q.of.stuff === p.stuff && q.of.w === k.d && q.size === k.thread && q.of.from === p.from), t = p.pose.turn, L = lineOf(a); if (!b) return lost("What it's made of can't be bought or sawn any more."); if (isNo(L)) return lost(L.no); const x0 = laid(a, shop, L, b); if (isNo(x0)) return lost(x0.no); const x: Laid = { ...x0, mid: p.pose.at, long: k.long }, off = sub(x.mid, x0.mid), along = Math.abs(dot(off, L.u));
    if (Math.abs(dot([t[2], t[5], t[8]], L.u)) < 0.9998 || len(squareTo(off, L.u)) > OUT.bore || x0.long / 2 + along > x.long / 2 + 0.55 || x.spots.some((s) => s.grip.says !== m.grips[s.n]?.says)) return lost("It has to be held another way now, so it has to be made again."); if (outside(a, x)) return lost("It sticks out of the room there is for it now."); const hit = meets(a, shop, g, x); return hit ? lost(`${big(hit)} is in its way now.`) : sure(a, g, x).proof;
  },
};
