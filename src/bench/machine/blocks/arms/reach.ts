// Where an arm's hand goes, and how big and strong the arm has to be.
import { add, clamp, cross, sub, turned, type Vec } from "../../../sim/engine";
import { shortest, sizesOf } from "../../limbs";
import type { Built } from "../../model";
import { SERVOS, type Servo } from "../../shelf";
import { STUFF } from "../../stuff";
import { crown, kind, KINDS, type Kind, type Kit, type Spot } from "../kit";
import { BIRD, neckAt } from "../head";
import { G, type Bones, type Six, type Span, chain, type Heft, type Choice, type Ask, type Plan, topOf, onEnd, RING, FOLD, MOST, LEAN, beltsOf, footOf, handDown } from "./common";

/** Straight out, where everything is hardest to hold. */
export const OUT = (b: Bones): Six => [0, Math.PI / 2, 0, 0, b.joints < 4 ? Math.PI / 2 : 0, 0];
/** Damped least squares: moves the joints downhill until `miss` is as small as it gets, never past a stop. For aims with no neat sum, such as a camera that sits beside the hand. */
export function search(miss: (q: Six) => number[], from: Six, lim: Span[], rounds = 60): { q: Six; left: number } {
  let q = from.map((v, i) => clamp(v, lim[i][0], lim[i][1])) as Six, e = miss(q), left = Math.hypot(...e), damp = 0.02;
  for (let n = 0; n < rounds && left > 1e-7; n++) {
    const J = q.map((v, j) => { const up = [...q] as Six; up[j] = v + 1e-6; return miss(up).map((x, i) => (x - e[i]) / 1e-6); }), g = J.map((c) => -c.reduce((a, x, i) => a + x * e[i], 0)), stuck = q.map((v, j) => lim[j][1] - lim[j][0] < 1e-9 || (v <= lim[j][0] + 1e-9 && g[j] < 0) || (v >= lim[j][1] - 1e-9 && g[j] > 0)), A = J.map((c, i) => [...J.map((d, j) => (stuck[i] || stuck[j] ? Number(i === j) : c.reduce((a, x, k) => a + x * d[k], 0) + (i === j ? damp * damp : 0))), stuck[i] ? 0 : g[i]]);
    for (let i = 0; i < 6; i++) { let p = i; for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < 6; k++) if (k !== i) { const f = A[k][i] / (A[i][i] || 1e-12); for (let c = i; c < 7; c++) A[k][c] -= f * A[i][c]; } }
    const next = q.map((v, i) => clamp(v + clamp(A[i][6] / (A[i][i] || 1e-12), -0.4, 0.4), lim[i][0], lim[i][1])) as Six, ne = miss(next), nl = Math.hypot(...ne); if (nl < left) { q = next; e = ne; left = nl; damp = Math.max(1e-6, damp * 0.4); } else { damp *= 4; if (damp > 1e3) break; }
  } return { q, left };
}
/** Newton metres each joint has to hold against gravity. */
export function holding(b: Bones, h: Heft, q: Six, load = 0): Six {
  const c = chain(b, q), list = h.map((x) => ({ j: x.j, kg: x.kg, at: add(c.joints[x.j].at, turned(c.joints[x.j].R, x.at)) })); if (load) list.push({ j: 5, kg: load, at: c.at });
  return c.joints.map((o, j) => G * list.reduce((a, x) => (x.j < j ? a : a + x.kg * cross(o.axis, sub(x.at, o.at))[2]), 0)) as Six;
}
/** A square thing looks the same every quarter turn, so no jaw ever has to turn more than an eighth. */
export const quarter = (a: number) => a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
/** The gripper's servo stands this far off its back plate, clear of the screws under it. */
export const behind = (v: Servo) => Math.max(5.3, 3.7 + (v.under ?? 0));
/** Circle for the four screws that hold a cradle up, just outside its bearing. */
export const ROUND = (v: Servo) => RING(v).D / 2 + 4;
/** How thick the skin is where a joint stands on it. */
export const printed = (k: Kit) => STUFF[String(k.sets[k.o.blocks[0].id].of ?? "petg") as keyof typeof STUFF]?.how === "print", skinOf = (k: Kit) => (printed(k) ? k.wall : Number(k.sets[k.o.blocks[0].id].long) > 400 ? 9 : 6);
/** Half the deck one of these arms needs clear round it. The post of the level belts sweeps wider than the turret does. */
export const girth = (p: Plan) => { if (p.joints > 3) return ROUND(p.v) + 5.5; const F = footOf(p); return Math.hypot(F.x + 6.5, beltsOf(p).far + 13.3); };
/** How far in from a body's outside anything that hangs under its lid has to stay. A wooden box has thicker sides, and its inside is bevelled just below the lid. */
const inset = (k: Kit) => (printed(k) ? 6 : skinOf(k) + 5.5);
/** The sides of the shoulder that a balance spring can sit on, each good for about 2 N·m. A 3-joint arm's level belts run where the right one would go. */
export const coils = (p: { joints: number }): (1 | -1)[] => (p.joints < 4 ? [1] : [1, -1]);
/** Lengths that follow from the servo, and roughly what each piece weighs. The real weights replace these on the next pass. */
function sized(w: Ask, c: Choice, fix = 1): Omit<Plan, "pick" | "can" | "aside"> {
  const { v } = c, f = sizesOf(v), small = v.size[1] < 22, three = w.joints < 4, h0 = topOf(v), twistAt = w.joints > 4 ? onEnd(v) : h0, palm = behind(v) + f.h + v.rise + (small ? 12.4 : 15), hand = Math.round(twistAt + (w.tool === "grip" ? palm + clamp(w.open * 0.5, 22, 34) : 50)), least = shortest(v, FOLD), mid = w.joints > 5 ? onEnd(v) : 0, foreMin = mid ? Math.ceil(mid + 5 + f.F) : least;
  const long = Math.max(w.reach - (three ? 0 : hand), least + foreMin), fore = Math.max(foreMin, Math.round(long * (three && c.sprung ? 0.45 : 0.5))) /* one servo is all its elbow can have, so a long one carries the shorter bone out there */, up = Math.max(least, Math.round(long - fore)), reach = up + fore + (three ? 0 : hand), high = 14.3 + f.F, m = (n: number) => n / 1000, g = v.g / 1000, s = small ? 0.5 : 1;
  const bones: Bones = { high: m(high), up: m(up), fore: m(fore), hand: m(hand), joints: w.joints }, bone = (long: number, wide: number) => s * (0.026 + 0.012 * (wide - 1) + 0.00034 * Math.max(0, long - least)) * fix, heft: Heft = [
    { j: 1, kg: bone(up, c.n[0] + c.n[1] - 1), at: [0, 0, m(up) * 0.5] }, { j: 1, kg: g * c.n[1], at: [0, 0, m(up - f.l / 2 + f.near)] }, ...(mid ? [{ j: 2, kg: g + 0.03 * s, at: [0, 0, m(h0 + f.h / 2)] as Vec }] : []), { j: 2, kg: bone(fore, c.n[1]), at: [0, 0, m(fore) * 0.55] }, ...(three ? [{ j: 2, kg: 0.03 * s, at: [0, 0, 0] as Vec }, { j: 2, kg: 0.005, at: [0, 0, m(fore)] as Vec }] : [{ j: 2, kg: g, at: [0, 0, m(fore - f.l / 2 + f.near)] as Vec }]),
    ...(w.joints > 4 ? [{ j: 4, kg: g + 0.03 * s * fix, at: [0, 0, m(h0 + f.h / 2)] as Vec }] : []), ...(w.tool === "grip" ? [{ j: 5, kg: g + (0.055 * s + 0.0003 * w.open) * fix, at: [0, 0, m(twistAt + palm * 0.6)] as Vec }, { j: 5, kg: (0.02 * s + 0.0002 * w.open) * fix, at: [0, 0, m(hand - 12)] as Vec }] : [{ j: 5, kg: 0.012 * s, at: [0, 0, m(twistAt + 20)] as Vec }]), ...(w.eye ? [{ j: 5, kg: 0.014, at: [m(-22), 0, m(twistAt + palm * 0.8)] as Vec }] : [])];
  const flat = OUT(bones), hold = holding(bones, heft, flat, w.lift), empty = holding(bones, heft, flat), most = v.stall, spring = c.sprung ? Math.min(-(hold[1] + empty[1] * 0.4) / 2, MOST * most * c.n[0] - empty[1] * 0.4, coils(w).length * 2) : 0, share: [number, number, number] = [Math.max(Math.abs(hold[1] + spring), c.sprung ? Math.abs(empty[1] * 0.4 + spring) : 0) / (most * c.n[0]), Math.abs(hold[2]) / (most * c.n[1]), three ? 0 : Math.abs(hold[4]) / most];
  const lim: Span[] = three ? [[-2.85, 2.85], [-0.9, LEAN], [0, FOLD], [0, 0], [0.1, 1.95], [0, 0]] : [[-2.85, 2.85], [-1.2, 1.9], [-0.3, FOLD], w.joints > 5 ? [-2.85, 2.85] : [0, 0], [w.joints > 4 ? -1.75 : 0.1 - FOLD, w.joints < 5 ? FOLD - 0.1 : fore < 110 ? FOLD - 0.08 : FOLD], w.joints > 4 ? [-2.6, 2.6] : [0, 0]];
  return { ...w, ...c, up, fore, mid, hand, twistAt, palm, high, lt: 0, lim, bones, heft, hold, spring, share, fix, reach, grow: reach > w.reach + 2 };
}
/** What one pass found, kept for the next one. */
const passes = new WeakMap<object, Plan>();
/** Grams of screws, nuts and inserts on each moving piece with the big servos, most of them close to its joint. The small ones' come to about half. */
const PINNED: Record<string, number> = { "arm-shoulder": 5.7, "arm-elbow": 5.9, "arm-roll": 3.3, "arm-wrist": 5.9, "arm-twist": 7.8 }, pinsOn = (p: Plan, n: string): number => ((n === "arm-wrist" && p.joints < 5 ? 10.5 : n === "arm-elbow" && p.joints < 4 ? 2.4 : PINNED[n] ?? 0) * (p.v.size[1] < 22 ? 0.48 : 1)) / 1000;
/** Real weights of a finished arm, in the frames the sums use. A draft has no screws in it yet, so theirs are added. */
export function weighed(b: Built, p: Plan, draft = false): Heft { const at = (n: string) => b.m.links.findIndex((l) => l.name === n), one = (n: string, j: number, up: number): Heft => { const i = at(n); if (i < 0) return []; const l = b.links[i]; return [{ j, kg: l.kg, at: [l.com[0], l.com[1], l.com[2] + up / 1000] }, ...(draft ? [{ j, kg: pinsOn(p, n), at: [0, 0, up / 1000 + 0.015] as Vec }] : [])]; }; return [...one("arm-turn", 0, 0), ...one("arm-shoulder", 1, 0), ...one("arm-elbow", 2, 0), ...one("arm-roll", 3, p.mid), ...one("arm-wrist", 4, 0), ...one("arm-twist", 5, p.twistAt), ...["jaw-l", "jaw-r"].flatMap((n) => one(n, 5, p.twistAt))]; }
/** Share of what each servo can give that the arm needs, straight out with its load. */
export const shares = (p: Plan, h: Heft, load: number): [number, number, number] => { const t = holding(p.bones, h, OUT(p.bones), load), e = holding(p.bones, h, OUT(p.bones))[1]; return [Math.max(Math.abs(t[1] + p.spring), p.spring ? Math.abs(e * 0.4 + p.spring) : 0) / (p.v.stall * p.n[0]), Math.abs(t[2]) / (p.v.stall * p.n[1]), p.joints < 4 ? 0 : Math.abs(t[4]) / p.v.stall]; };
/** The servos this machine can use, weakest first. A robot's joints already have a supply, so these have to live on it. A little under their proper voltage they're that much weaker. */
export const servosFor = (k: Kit): Servo[] => { const bus = k.needs.wires!.find((w) => w.as === "bus" && w.part), every: Servo[] = [SERVOS.xl330, SERVOS.sts3215, SERVOS.sts3215x], live = bus ? every.filter((s) => Math.abs(s.volts - (bus.volts ?? 7.4)) < 0.65).map((s) => ({ ...s, stall: s.stall * Math.min(1, (bus.volts ?? 7.4) / s.volts) })) : every; return live.length ? live : [SERVOS.sts3215x]; };
/** What else stands on top of a robot, as where its middle is along the deck and half its length. The kit puts anything nobody has placed in the middle, and the head of a dog, cat or bird at the front. */
const upThere = (k: Kit): { x: number; r: number; kind: string }[] => { const L = (k.gear.size?.[0] as number | undefined) ?? 200, base = k.o.blocks[0]; return k.o.blocks.slice(1).filter((x) => !MINE.includes(x.kind) && !x.on && (x.side ?? KINDS[x.kind].likes ?? "top") === "top" && (KINDS[x.kind].foot || x.kind === "head")).map((x) => { const v = k.sets[x.id]; if (x.kind === "head") return { x: BIRD.includes(String(v.like)) ? neckAt(k, v, L) : ((x.at?.[0] ?? 0) * L) / 2, r: Number(v.size) / 2 + 8, kind: x.kind }; const w = KINDS[x.kind].foot!(v, k)[0]; return { x: ((x.at?.[0] ?? 0) * Math.max(0, L - w)) / 2, r: w / 2, kind: x.kind }; }).filter((x) => x.r > 0); };
/** The things up there with a place of their own: a head, and whatever somebody put somewhere. The kit sets everything else out round the arm. */
const rooted = (k: Kit) => upThere(k).filter((x) => x.kind === "head" || k.o.blocks.some((b) => b.kind === x.kind && b.at));
/** Where along the deck of a robot one of these stands: clear of those, as near to `want` as it can get and rather behind than in front. `half` is half the deck it needs. */
export function berthAt(k: Kit, L: number, half: number, want: number, wide = half): number { const edge = Math.max(0, L / 2 - half - inset(k)), all = rooted(k); const room = (x: number) => Math.min(0, ...all.map((q) => Math.abs(x - q.x) - q.r - wide - 4)); let best = 0, least = 1e9; for (let x = -edge; x <= edge + 1e-6; x += Math.max(0.5, edge / 200)) { const cost = Math.abs(x - want) + (x > 0 && all.length ? 30 : 0) - room(x) * 50; if (cost < least) { least = cost; best = x; } } return best; }
export function berth(k: Kit, s: Spot, id: string, half: number, want: number, wide = half): Spot { const [L, , H] = k.gear.size as Vec; if (!k.has("wheels", "legs") || k.o.blocks.find((x) => x.kind === id)?.at) return s; const x = berthAt(k, L, half, want, wide); return { ...s, at: [x, s.at[1], (k.home?.at[2] ?? 0) + crown(String(k.gear.shape), L, H, x)] }; }
/** How long a robot's deck has to be for a block to stand clear of what's in the middle of it. */
export const deckFor = (k: Kit, half: number, heavy = false): number => { const mid = k.has("wheels", "legs") ? rooted(k).filter((x) => x.x === 0).reduce((a, x) => Math.max(a, x.r), 0) : 0; return mid && Math.max(2 * (mid + 2 * half + 4.5 + inset(k)), heavy && k.has("wheels") && k.sets[k.of("wheels")[0].id].plan === "two" ? (mid + half + 4 + 19) / 0.3 : 0); };
const MINE = ["arm", "pantilt", "turntable", "beaters"], CALLED: Record<string, string> = { arm: "an arm", pantilt: "a pan and tilt head", turntable: "a turntable", beaters: "beaters" };
/** Why one of these can't go on this robot, if it can't. */
function unfit(k: Kit, id: string): [string, string] | undefined {
  const what = CALLED[id], no = `No ${what.replace(/^an? /, "")} on this one`, two = k.of("legs").some((b) => k.sets[b.id].legs === "2"); if (k.has("cushion")) return [no, "Its fans fill the deck, and anything that moves about up there would meet them."];
  if (id === "arm" && two) return [no, "An arm is about a quarter of the weight and swings about at the top. On two legs it falls over. Give it four legs or wheels, or arms at its sides."]; if (id === "arm" && k.of("wheels").some((b) => k.sets[b.id].plan === "balance")) return [no, "It stays up by rolling under its own weight. An arm that reaches out moves that weight further than it can roll. Give it a third wheel."];
  const big = k.has("wheels", "legs") && upThere(k).find((x) => x.kind === "tray" || x.r > 62 || id === "beaters" || id === "turntable" || (two && x.kind === "head")); if (big) { const name = KINDS[big.kind].name.toLowerCase(); return [`No room for ${what} as well as the ${name}`, `The ${name} takes up the deck, and there has to be a clear place to stand ${what} on it. Take one of them off.`]; }
}
/** A block that leaves itself out, and says why, on a robot with no place for it. */
export const fitted = (id: string, d: Kind): void => kind(id, { ...d, feet: true, tops: d.tops && ((v, k, size) => (!k.has("wheels", "legs") || k.o.blocks.find((x) => x.kind === id)?.at || unfit(k, id) ? [] : d.tops!(v, k, size))), foot: (v, k) => (unfit(k, id) ? [0, 0, 0] : d.foot!(v, k)), takes: d.takes && ((v, k) => (unfit(k, id) ? {} : d.takes!(v, k))), least: (v, k) => (unfit(k, id) ? [0, 0, 0] : d.least!(v, k)), need: (v, k) => (unfit(k, id) ? {} : d.need!(v, k)), build(k, s, v, b) { const no = unfit(k, id); if (!no) return d.build(k, s, v, b); k.m.note("stop", no[0], no[1]); k.log(d.name, "Left out", no[1]); } });
/** Smallest body with room under its lid for a servo that stands a joint on it. */
export const bed = (k: Kit, v: Servo): Vec => { const f = sizesOf(v), L = 2 * f.far + 42, round = k.sets[k.o.blocks[0].id].shape === "drum"; return round ? [L * 1.12, L * 1.12, 0] : [Math.max(L, 2 * (ROUND(v) + 5 + inset(k))), Math.max(2 * ROUND(v) + 20, 2 * (ROUND(v) + 5 + inset(k))), 0]; };
/** Tries the parts on the shelf from lightest to strongest and stops at the first that does it with a bit in hand. */
export function planOf(k: Kit): Plan {
  if (k.gear.armPlan) return k.gear.armPlan; const b = k.of("arm")[0], v = k.sets[b.id], base = k.sets[k.o.blocks[0].id], rides = k.has("wheels", "legs", "cushion"), was = k.was && passes.get(k.was.m);
  // On a robot it has to get its hand to the floor clear of the wheels or feet: down from the deck, out past the edge, with the hand hanging straight.
  const aside = rides && k.has("head", "map", "tray"), legs = k.of("legs")[0], deck = was?.deck ?? (legs ? Number(k.sets[legs.id].tall) + 30 : 30) + Number(base.tall ?? 80), out_ = was?.out ?? Number((aside ? base.wide : base.long) ?? 160) / 2, hand = was?.hand ?? 150, need = Math.hypot(out_ + 75, Math.max(0, deck + 50 - hand - 15)) * 1.06 + (Number(v.joints) < 4 ? 0 : hand);
  const family = servosFor(k), w: Ask = { reach: Number(v.reach), lift: rides && b.set?.lift === undefined ? 0.1 : Number(v.lift), joints: Number(v.joints), open: Number(v.open), tool: String(v.tool), eye: v.eye === true && !(rides && k.has("camera")), speed: Number(v.speed) };
  // That's only a first guess. Its joints can't fold right back on themselves, so it takes the shortest arm that really covers the floor in front, with the robot standing a little high or a little low.
  const covers = (reach: number) => { const s = sized({ ...w, reach }, { v: was?.v ?? family.at(-1)!, n: [1, 1], sprung: false }), out = out_ / 1000; return [12, 28].every((z) => { const [a, b] = [0.2, 0.6].map((lean) => handDown(s.bones, s.lim, (z - deck) / 1000, lean)); return !!a && !!b && a[1] > out + 0.075 && b[1] > out + 0.12 && b[0] < out + 0.04; }); };
  if (rides && b.set?.reach === undefined) { w.reach = clamp(Math.ceil((need * 0.94) / 5) * 5, 240, 700); while (w.reach < 700 && !covers(w.reach)) w.reach += 5; }
  const strong = family.filter((s) => s.id !== "xl330"), twins = strong.length ? strong : family;
  const list: Choice[] = [...family.map((s): Choice => ({ v: s, n: [1, 1], sprung: false })), ...twins.map((s): Choice => ({ v: s, n: [2, 1], sprung: false })), ...twins.map((s): Choice => ({ v: s, n: [2, 2], sprung: false })), ...twins.map((s): Choice => ({ v: s, n: [2, 1], sprung: true })), ...twins.map((s): Choice => ({ v: s, n: [2, 2], sprung: true }))].filter((c) => !(c.v.id === "xl330" && w.open > 70) && !(w.joints < 4 && c.n[1] > 1)); // the level belts can only get past one elbow servo
  // The last pass weighed a real one. If that still does the job, keep it; if not, carry on from the next one up with the weights put right. If it was far too strong, start again.
  const real = was && k.was ? weighed(k.was, was, true) : undefined, sum = (h: Heft, p: Plan) => Math.abs(holding(p.bones, h, OUT(p.bones))[1]), fix = real && was ? clamp((was.fix * sum(real, was)) / Math.max(1e-6, sum(was.heft, was)), 0.6, 1.8) : 1, last = was ? list.findIndex((c) => c.v.id === was.v.id && c.sprung === was.sprung && c.n.every((n, i) => n === was.n[i])) : -1, easy = real && Math.max(...shares(was!, real, w.lift)) < MOST * 0.65; let out: Plan | undefined;
  for (let i = easy ? 0 : Math.max(0, last); i < list.length && !out; i++) { const s = sized(w, list[i], fix), share = i === last && real && was!.reach === s.reach ? shares({ ...s, pick: i, can: 0, aside }, real, w.lift) : s.share; if (Math.max(...share) <= MOST || i === list.length - 1) out = { ...s, share, pick: i, can: 0, aside, deck: was?.deck, out: was?.out }; }
  out!.lt = skinOf(k); k.gear.armPlan = out!; passes.set(k.m.m, out!); return out!;
}
