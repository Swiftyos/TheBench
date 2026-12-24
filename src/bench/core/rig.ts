// Puts a design in the simulator, and so in the app. Every bought thing and every made part is a body of its own. Whatever is bolted together moves as one, and joints sit between.
// Every body stands square to the design's own directions when nothing has moved yet, so a place on it is only ever a shift away.
import { eulerOf } from "../machine/limbs";
import { Maker, type Item, type Machine } from "../machine/model";
import type { Sim } from "../machine/play";
import { ball, join, strut } from "../machine/solid";
import { add, cross, dot, EYE, len, mul, sub, times, turned, unit, unturned, type Vec } from "../sim/engine";
import type { Finding } from "../lab/finding";
import { strung } from "./blocks/strung";
import type { Act, Answer, Brain, Go, Handle, Joint, Made, Mate, Me, Member, Motion, No, Piece, Port, Pose, Thing } from "./types";

export type Placed = { thing: Thing; pose: Pose; free?: true };
/** A design while it's still being worked out. */
export type Draft = { name: string; things: Placed[]; mates: Mate[]; members: Member[]; /** How each member turned out. Without it, it's a stick figure of about the right weight. */ made: Record<string, Made | undefined>; brains?: Brain[]; acts?: Act[]; files?: Answer["files"]; /** Sums the blocks did about themselves, and what they have to say. */ checks?: Finding[]; says?: string[]; /** Held in place rather than stood on the ground. */ held?: boolean; /** How well its feet grip what they stand on. */ floor?: number; place?: string; /** Seconds a step, and how many between two looks from its program. */ dt?: number; every?: number; look?: { color: string; accent: string } };
/** Something with ports, as it stands in the design. mm. */
export type Spot = { thing: Thing; port: Port; at: Vec; out: Vec; up: Vec };
export const HOME: Pose = { at: [0, 0, 0], turn: EYE };
export const under = (a: Pose, b: Pose): Pose => ({ at: add(a.at, turned(a.turn, b.at)), turn: times(a.turn, b.turn) });
export function spotOf(d: Pick<Draft, "things">, [t, p]: [string, string]): Spot {
  const q = d.things.find((x) => x.thing.id === t); if (!q) throw new Error(`nothing here is called ${t}`); const port = q.thing.ports.find((x) => x.id === p); if (!port) throw new Error(`${t} has no port called ${p}. It has ${q.thing.ports.map((x) => x.id).join(", ")}`);
  return { thing: q.thing, port, at: add(q.pose.at, turned(q.pose.turn, port.at)), out: turned(q.pose.turn, port.out), up: turned(q.pose.turn, port.up) };
}
/** The design with one thing gone, and everything that met it left as it was. For finding out what each one is for. */
export function without(d: Draft, id: string): Draft { const off = (r: [string, string]) => r[0] === id; return { ...d, things: d.things.filter((t) => t.thing.id !== id), mates: d.mates.filter((m) => !off(m.a) && !off(m.b)), members: d.members.map((m) => ({ ...m, holds: m.holds.filter((h) => !off(h.port)), still: undefined })) }; }
/** Several blocks' answers as one design. Members with the same id are the same part. */
export function compose(name: string, answers: Answer[], o: Omit<Partial<Draft>, "name" | "things" | "mates" | "members"> = {}): Draft {
  const members = new Map<string, Member>(); for (const m of answers.flatMap((a) => a.members)) { const h = members.get(m.id); members.set(m.id, h ? { ...h, ...m, name: h.name, holds: [...h.holds, ...m.holds], own: [...(h.own ?? []), ...(m.own ?? [])], keep: [...(h.keep ?? []), ...(m.keep ?? [])], still: [...(h.still ?? []), ...(m.still ?? []).map((x) => ({ ...x, a: x.a + h.holds.length, b: x.b + h.holds.length }))], cover: h.cover ?? m.cover, within: h.within ?? m.within } : m); }
  const puts: Record<string, Pose> = Object.assign({}, ...answers.map((a) => a.puts ?? {})), runs: Record<string, Vec[]> = Object.assign({}, ...answers.map((a) => a.runs ?? {})), things = answers.flatMap((a) => a.things).map((t) => (t.free && runs[t.thing.id] ? { ...t, pose: { at: runs[t.thing.id][0], turn: EYE }, thing: strung(t.thing, runs[t.thing.id]) } : t.free && puts[t.thing.id] ? { ...t, pose: puts[t.thing.id] } : t)), files = answers.flatMap((a) => a.files ?? []), checks = answers.flatMap((a) => a.checks ?? []), says = answers.flatMap((a) => a.says ?? []);
  return { made: {}, ...o, name, ...(files.length ? { files } : {}), ...(checks.length ? { checks } : {}), ...(says.length ? { says } : {}), things, mates: answers.flatMap((a) => a.mates), members: [...members.values()], brains: [...(o.brains ?? []), ...answers.flatMap((a) => (a.brain ? [a.brain] : []))], acts: [...(o.acts ?? []), ...answers.flatMap((a) => a.acts ?? [])] };
}

// ---- what moves as one ----
/** A place where two bodies meet. With `how` they can move on each other: `axis` is the way `b` goes, seen from `a`. mm. */
export type Meet = Omit<Joint, "on" | "how"> & { id: string; a: string; b: string; how?: Joint["how"]; /** The port it's at, and which member holds it there, if it's one. */ spot?: Spot; member?: { id: string; hold: number } };
const firstOf = (t: Thing) => t.bodies?.[0]?.id ?? ""; export const nodeOf = (t: Thing, body?: string) => (!body || body === firstOf(t) ? t.id : `${t.id}/${body}`), memberNode = (id: string) => `#${id}`;
/** Every body there is, and every place two of them meet. */
export function meetings(d: Draft): { nodes: string[]; meets: Meet[] } {
  const nodes: string[] = [], meets: Meet[] = [], at = (r: [string, string]) => { const s = spotOf(d, r); return { s, n: nodeOf(s.thing, s.port.body) }; };
  for (const m of d.members) nodes.push(memberNode(m.id)); for (const { thing: t } of d.things) for (const b of t.bodies ?? [{ id: "" }]) nodes.push(nodeOf(t, b.id)); const twice = nodes.find((n, i) => nodes.indexOf(n) !== i); if (twice) throw new Error(`two things are called ${twice}`);
  for (const { thing: t, pose } of d.things) for (const b of t.bodies ?? []) if (b.joint) meets.push({ ...b.joint, id: nodeOf(t, b.id), a: nodeOf(t, b.joint.on), b: nodeOf(t, b.id), at: add(pose.at, turned(pose.turn, b.joint.at)), axis: unit(turned(pose.turn, b.joint.axis)) });
  for (const m of d.mates) { if (m.loose) continue; const a = at(m.a), b = at(m.b), /* A bearing on a long bar holds it where the bearing is. */ s = a.s.port.kind === "shaft" && b.s.port.kind !== "shaft" ? b.s : a.s; meets.push({ ...m.joint, id: `${m.a.join(".")}+${m.b.join(".")}`, a: a.n, b: b.n, at: s.at, axis: a.s.out, spot: s }); }
  for (const m of d.members) m.holds.forEach((h, i) => { if (h.loose) return; const p = at(h.port); meets.push({ ...h.joint, id: `${m.id}.${h.port.join(".")}`, a: p.n, b: memberNode(m.id), at: p.s.at, axis: p.s.out, spot: p.s, member: { id: m.id, hold: i } }); });
  return { nodes, meets };
}
/** Several places where the same two lumps meet let through only what all of them do: two rods side by side let a carriage slide and not turn. */
function agree(hs: Meet[], named: (n: string) => string): Meet | No {
  const [h] = hs, same = (x: Meet) => Math.abs(dot(x.axis, h.axis)) > 0.99985, line = (x: Meet) => same(x) && len(cross(sub(x.at, h.at), h.axis)) < 0.6; if (hs.length === 1) return h;
  const stuck = (why: string): No => ({ no: `${named(h.b)} and ${named(h.a).replace(/^T/, "t")} meet in ${hs.length} places that ${why}, so neither can move.` }), sum = (k: "rubs" | "drag" | "heft") => hs.reduce((a, x) => a + (x[k] ?? 0), 0), turn = hs.some((x) => x.how === "turns"), slide = hs.some((x) => x.how === "slides"); if (!hs.every(same)) return stuck("don't point the same way"); const inline = hs.every(line);
  const how = turn ? (inline && !slide ? "turns" : null) : slide || !inline ? "slides" : "both"; if (!how) return stuck(slide ? "only turn at one and only slide at the other" : "aren't in line"); const along = (x: Meet) => dot(x.axis, h.axis) > 0;
  return { ...h, how, lo: Math.max(...hs.map((x) => (along(x) ? (x.lo ?? -1e9) : -(x.hi ?? 1e9)))), hi: Math.min(...hs.map((x) => (along(x) ? (x.hi ?? 1e9) : -(x.lo ?? -1e9)))), rubs: sum("rubs"), drag: sum("drag"), heft: sum("heft") };
}

// ---- the machine ----
/** One body: which one it hangs on, and every place where it does. The first body of a lump that can move has `how`. */
export type Bone = { node: string; link: number; on: number; /** Its own nought in the design, mm. */ at: Vec; how?: Joint["how"]; axis?: Vec; /** Which link the slide of a slide-and-turn is. */ along?: number; /** Where it meets the one it hangs on. For a lump that can move, every place where its lump meets the other. */ meets: Meet[] };
export type Rig = { m: Machine; draft: Draft; bones: Bone[]; /** The body of a node, by name: a thing's id, `thing/body` or `#member`. */ bone(node: string): Bone; /** Where belts really pull, link by link. m and N. */ pulls: { train: number; link: number; /** The body its place and ways are given on. */ seen: number; at: Vec; way: Vec; twist: Vec; rest: Vec }[]; me: (thing: string) => Me; /** What a thing handed back when this run of it started. */ got<T>(s: Sim, thing: string): T };
/** About what a member weighs before anybody knows what it is: the shortest lot of sticks that joins its places, each about as thick as a thumb. */
const guess = (d: Draft, m: Member): { bits: Item["bits"]; kg: number; at: Vec } => {
  const ps = [...m.holds.map((h) => spotOf(d, h.port).at), ...(m.own ?? []).map((o) => o.at)], at = mul(ps.reduce((a, p) => add(a, p), [0, 0, 0] as Vec), 1 / Math.max(1, ps.length)), bars: [Vec, Vec][] = [], far = ps.map((p) => ({ to: 0, d: len(sub(p, ps[0])) })), left = new Set(ps.keys()); left.delete(0);
  while (left.size) { const k = [...left].reduce((a, i) => (far[i].d < far[a].d ? i : a)); left.delete(k); if (far[k].d > 1) bars.push([ps[far[k].to], ps[k]]); for (const i of left) { const x = len(sub(ps[i], ps[k])); if (x < far[i].d) far[i] = { to: k, d: x }; } }
  return { at, kg: 0.01 + bars.reduce((a, [p, q]) => a + len(sub(p, q)), 0) * 1.5e-4, bits: [{ s: join(...(bars.length ? bars.map(([p, q]) => strut(sub(p, at), sub(q, at), 5)) : [ball(6)])), c: "#c9c2b0" }] };
};
/** How the app calls each way of making, and what it looks like until its real material is known. */
const HOW: Record<Exclude<Piece["how"], "buy">, Item["how"] & string> = { stick: "saw", sheet: "cut", print: "print", cover: "print", fit: "saw", rod: "saw", bend: "fold", turn: "turn", sew: "sew" }, LOOK: Record<Exclude<Piece["how"], "buy">, NonNullable<Item["mat"]>> = { stick: "pine", sheet: "ply", print: "pla", cover: "pla", fit: "asa", rod: "steel", bend: "al", turn: "al", sew: "cotton" };
type Live = { steps: ((t: number, dt: number) => void)[]; got: Record<string, Handle>; run(b: Brain): ReturnType<Brain> };

/** `go` makes this one a little different from the drawing. */
export function rig(d: Draft, go?: Go): Rig | No {
  const { nodes, meets } = meetings(d), up = new Map(nodes.map((n) => [n, n])), root = (n: string): string => { const p = up.get(n)!; if (p === n) return n; const r = root(p); up.set(n, r); return r; }, rub = go?.rub ?? 1, heft = go?.heft ?? 1;
  const nameOf = (n: string) => (n[0] === "#" ? d.members.find((m) => m.id === n.slice(1))!.name : d.things.find((t) => t.thing.id === n.split("/")[0])!.thing.name), named = (n: string) => `The ${nameOf(n).toLowerCase()}`, small = (n: string) => named(n).replace(/^T/, "t");
  for (const x of meets) if (!x.how) up.set(root(x.b), root(x.a)); const pairs = new Map<string, Meet[]>();
  for (const x of meets) if (x.how) { const [a, b] = [root(x.a), root(x.b)]; if (a === b) return { no: `${named(x.b)} should be able to move on ${small(x.a)}, but something holds the two fast.` }; const k = a < b ? `${a}|${b}` : `${b}|${a}`; pairs.set(k, [...(pairs.get(k) ?? []), a < b ? x : { ...x, a: x.b, b: x.a, axis: mul(x.axis, -1) }]); }
  // Which lump hangs on which, starting from what stands on the ground. Whatever nothing hangs is loose.
  const lumps = [...new Set(nodes.map(root))], stands = d.members.find((m) => m.own?.some((o) => o.kind === "foot")) ?? d.members[0], first = stands ? memberNode(stands.id) : nodes[0], hung = new Map<string, { h: Meet; all: Meet[] }>(), order = [root(first)], used = new Set<string>(), loose = new Set<string>();
  const spread = (): No | undefined => { for (let i = 0; i < order.length; i++) for (const [k, hs] of pairs) { if (used.has(k)) continue; const [a, b] = k.split("|"), other = a === order[i] ? b : b === order[i] ? a : null; if (other === null || order.includes(other)) continue; used.add(k); const all = other === b ? hs : hs.map((x) => ({ ...x, a: x.b, b: x.a, axis: mul(x.axis, -1) })), h = agree(all, named); if ("no" in h) return h; hung.set(other, { h, all }); order.push(other); } };
  let bad = spread(); if (bad) return bad; for (const r of lumps) if (!order.includes(r)) { loose.add(r); order.push(r); if ((bad = spread())) return bad; } const ring = [...pairs].find(([k]) => !used.has(k)); if (ring) return { no: `${named(ring[1][0].b)} and ${small(ring[1][0].a)} are joined in a ring, and I can't work out rings of joints yet.` };
  const brains: ((s: Sim) => ReturnType<Brain>)[] = [], look = d.look ?? { color: "#ff501d", accent: "#ceff35" };
  const mk = new Maker("core", d.name, look.color, look.accent, { places: [d.place ?? "bench"], start: () => ({ at: [0, 0, 0], held: d.held }), dt: d.dt ?? 1e-3, every: d.every ?? 1, sticks: [], skills: (d.acts ?? []).map((a) => ({ id: a.id, name: a.name, says: a.says, ...(a.unit ? { needs: "number" as const, unit: a.unit, min: a.min, max: a.max, usual: a.usual } : {}) })), hint: "", self: (d.acts ?? []).slice(0, 1).map((a) => ({ do: a.id, n: a.usual })),
    brain: (s) => { const all = brains.map((b) => b(s)), { steps } = liveOf(s), acts: NonNullable<ReturnType<Brain>["acts"]> = Object.assign({}, ...all.map((a) => a.acts ?? {})); return { tick: (dt) => { const t = s.w.t; for (const a of all) a.tick?.(t, dt); for (const f of steps) f(t, dt); }, skills: Object.fromEntries(Object.entries(acts).map(([k, f]) => [k, (a) => f(a.n, a.text)])), hud: () => all.flatMap((a) => a.hud?.() ?? []) }; } }), m = mk.m;
  const bones: Bone[] = [], byNode = new Map<string, Bone>(), poseOf = (n: string): Vec => { if (n[0] === "#") return [0, 0, 0]; const [id, b] = n.split("/"), { thing, pose } = d.things.find((t) => t.thing.id === id)!, at = (b ? thing.bodies?.find((x) => x.id === b) : thing.bodies?.[0])?.at; return at ? add(pose.at, turned(pose.turn, at)) : pose.at; }, put = (b: Omit<Bone, "link"> & { link?: number }) => { const x = { ...b, link: b.link ?? m.links.length - 1 }; bones.push(x); byNode.set(x.node, x); return x; };
  for (const r of order) {
    const hang = hung.get(r), here = nodes.filter((n) => root(n) === r), start = hang ? hang.h.b : here.includes(first) ? first : (here.find((n) => n[0] === "#") ?? here[0]);
    if (hang) { const { h, all } = hang, on = byNode.get(h.a)!, si = h.how === "turns" ? Math.PI / 180 : 1e-3, lim = (v: number | undefined, none: number) => (v === undefined || Math.abs(v) > 1e8 ? none : v * si), spot = { axis: h.axis, at: sub(h.at, on.at) }, rubs = (h.rubs ?? 0) * rub;
      if (h.how === "both") { const along = mk.link(`${nameOf(start)}, along`, { on: on.link, joint: "slide", ...spot, lo: lim(h.lo, -1e9), hi: lim(h.hi, 1e9), friction: rubs, damping: h.drag ?? 0, bare: true }); mk.link(nameOf(start), { on: along, joint: "hinge", axis: h.axis, friction: rubs * 0.004 }); put({ node: start, on: on.link, at: h.at, how: "both", axis: h.axis, along, meets: all }); }
      else { mk.link(nameOf(start), { on: on.link, joint: h.how === "turns" ? "hinge" : "slide", ...spot, lo: lim(h.lo, -1e9), hi: lim(h.hi, 1e9), friction: rubs, damping: h.drag ?? 0, armature: h.heft ?? 0 }); put({ node: start, on: on.link, at: h.at, how: h.how, axis: h.axis, meets: all }); } }
    else { const at = loose.has(r) ? poseOf(start) : ([0, 0, 0] as Vec); mk.link(nameOf(start), { joint: "free", at, ...(loose.has(r) ? { loose: true } : {}) }); put({ node: start, on: -1, at, meets: [] }); }
    // The rest of the lump, each on whatever it's fixed to.
    for (let q = [start], i = 0; i < q.length; i++) { const on = byNode.get(q[i])!; for (const x of meets) { if (x.how) continue; const o = x.a === q[i] ? x.b : x.b === q[i] ? x.a : null; if (o === null) continue; const had = byNode.get(o); if (had) { if (had.on === on.link && !had.how && !had.meets.includes(x)) had.meets.push(x); continue; } const at = o[0] === "#" ? on.at : poseOf(o); mk.link(nameOf(o), { on: on.link, joint: "fixed", at: sub(at, on.at), bare: true }); put({ node: o, on: on.link, at, meets: [x] }); q.push(o); } }
  }
  const bone = (n: string) => { const b = byNode.get(n); if (!b) throw new Error(`nothing here is called ${n}`); return b; }, pulls: Rig["pulls"] = [], count: Record<string, number> = {};
  // What each thing and member is made of.
  const own = (node: string) => heft * (go?.of?.[node.slice(1)] ?? 1), item = (node: string, p: Piece, pose: Pose) => { const b = bone(node), n = (count[p.id] = (count[p.id] ?? 0) + 1), turn = eulerOf(pose.turn), at = sub(pose.at, b.at); m.items.push({ key: `${p.id}-${n}`, type: p.id, name: p.name, piece: p.id, link: b.link, at, turn, bits: p.bits, ...(p.how === "buy" ? { how: "buy" as const } : { how: HOW[p.how], mat: p.look ?? LOOK[p.how] }), price: p.price, kg: p.kg * (node[0] === "#" ? own(node) : 1), ...(p.search ? { search: p.search } : {}), ...(p.size ? { size: p.size } : {}), ...(p.cut ? { cut: { long: p.cut, ...(p.whole ? { whole: p.whole } : {}) } } : {}), ...(p.hangs ? { hangs: unturned(pose.turn, sub(b.at, pose.at)) } : {}), ...(p.own ? { own: true } : {}), ...(p.soft ? { soft: true } : {}), ...(p.count ? { count: p.count } : {}) }); };
  for (const { thing: t, pose } of d.things) for (const p of t.pieces) item(nodeOf(t, p.body), p, under(pose, p.pose));
  for (const x of d.members) { const made = d.made[x.id], b = bone(memberNode(x.id)); if (made) for (const p of made.pieces) item(b.node, p, p.pose); else { const s = guess(d, x); m.items.push({ key: `${x.id}-1`, type: x.id, name: x.name, piece: x.id, link: b.link, at: sub(s.at, b.at), turn: [0, 0, 0], bits: s.bits, how: "print", mat: "pla", kg: s.kg * own(b.node) }); } for (const f of made?.feet ?? (x.own ?? []).filter((o) => o.kind === "foot").map((o) => o.at)) mk.foot(b.link, sub(add(f, [0, 0, 3]), b.at), 3, (d.floor ?? 0.4) * rub); }
  // The things say what else they do: once to write it down, and once more each time it runs.
  const mover = (l: number): number => { while (m.links[l].joint === "fixed" && m.links[l].parent >= 0) l = m.links[l].parent; return l; };
  const me = (id: string): Me => { const q = d.things.find((x) => x.thing.id === id)!, t = q.thing, body = (b?: string) => bone(nodeOf(t, b)).link; return { id, port: (p) => { const s = spotOf(d, [id, p]), b = bone(nodeOf(t, s.port.body)); return [b.link, mul(sub(s.at, b.at), 1e-3)]; }, to: (p) => d.mates.flatMap((x) => { const r = x.a[0] === id && x.a[1] === p ? x.b : x.b[0] === id && x.b[1] === p ? x.a : null; if (!r) return []; const s = spotOf(d, r), b = bone(nodeOf(s.thing, s.port.body)); return [{ thing: r[0], port: s.port, on: [b.link, mul(sub(s.at, b.at), 1e-3)] as [number, Vec], out: s.out, up: s.up, joint: mover(b.link) }]; }).concat(d.members.flatMap((x) => x.holds.flatMap((h) => { if (!h.loose || h.port[0] !== id || h.port[1] !== p) return []; const s = spotOf(d, h.port), b = bone(memberNode(x.id)); return [{ thing: memberNode(x.id), port: s.port, on: [b.link, mul(sub(s.at, b.at), 1e-3)] as [number, Vec], out: mul(s.out, -1), up: s.up, joint: mover(b.link) }]; }))), body, way: (v) => turned(q.pose.turn, v), joint: (b) => mover(body(b)) }; };
  const lives = new WeakMap<Sim, Live>(), liveOf = (s: Sim): Live => { let x = lives.get(s); if (!x) { x = write(s); lives.set(s, x); } return x; };
  function write(s: Sim | null): Live {
    const n = { motor: 0, drive: 0, cord: 0, grip: 0 }, steps: Live["steps"] = [], got: Live["got"] = {}, need = (): Sim => { if (!s) throw new Error("it isn't running yet"); return s; };
    const w: Motion = {
      motor(l, o) { const i = n.motor++; if (!s) m.drives.push({ name: `m${i}`, link: l, mode: o.mode, kp: o.kp ?? 0, kd: o.kd ?? 0, max: o.max, top: o.top ?? 0, rest: 0, open: o.mode === "steps" }); return { set: (v) => need().w.motor(i, v), read: () => need().w.joint(i) }; },
      gauge(l) { const i = n.motor++; if (!s) m.drives.push({ name: `m${i}`, link: l, mode: "push", kp: 0, kd: 0, max: 0, top: 0, rest: 0, open: false }); return () => need().w.joint(i); },
      drive(of, o) { const i = n.drive++; if (!s) { m.trains = [...(m.trains ?? []), { name: `d${i}`, of, k: o.k, c: o.c, slack: o.slack, max: o.max, tooth: o.tooth }]; for (const p of o.pulls ?? []) pulls.push({ train: i, link: p.at[0], seen: p.seen ?? p.at[0], at: p.at[1], way: p.way, twist: p.twist ?? [0, 0, 0], rest: p.rest ?? [0, 0, 0] }); } return () => need().w.drive(i); },
      cord(places, o) { const i = n.cord++; if (!s) m.cords = [...(m.cords ?? []), { name: `c${i}`, at: places.map(([l, p]) => [l, mul(p, 1e3)]), len: o.len * 1000, k: o.k, c: o.c, both: o.both, pin: o.pin && { way: o.pin.way, mu: o.pin.mu * rub } }]; return { read: () => need().w.cord(i), drop: () => need().w.cut(i) }; },
      lies(a, b) { const i = n.grip++; if (!s) m.grips.push({ a: a[0], b: b[0], at: mul(a[1], 1e3), to: mul(b[1], 1e3), on: true }); return { drop: () => need().w.weld(i, false) }; },
      touch(nose, solid) { if (s) return; const mu = (nose.mu ?? 0.4) * rub; m.feet.push({ link: nose.on[0], at: mul(nose.on[1], 1e3), r: nose.r * 1000, mu, k: nose.k, c: nose.c }); if (!solid) return; mk.hit(solid.on[0], { at: mul(solid.on[1], 1e3), ...(solid.turn ? { turn: eulerOf(solid.turn) } : {}), mu: solid.mu === undefined ? mu : solid.mu * rub, ...(solid.box ? { box: mul(solid.box, 1e3) } : { rod: [solid.rod![0] * 1000, solid.rod![1] * 2000] as [number, number] }) }); m.meets = [...(m.meets ?? []), [m.feet.length - 1, m.hits.length - 1]]; },
      drag(p, cda) { if (!s) m.drags.push({ link: p[0], at: mul(p[1], 1e3), cda }); },
      hand(p, force) { if (s) steps.push(() => { const f = force(); if (f[0] || f[1] || f[2]) s.w.push(p[0], p[1], f); }); },
      place: ([l, p]) => { const q = need().w; return add(q.place(l), turned(q.turn(l), p)); }, speed: (l) => need().w.speed(l), turned: (l, v) => turned(need().w.turn(l), v),
    };
    for (const { thing: t } of d.things) { const h = t.moves?.(w, me(t.id)); if (h) { got[t.id] = h; if (h.step) steps.push((a, b) => h.step!(a, b)); } }
    return { steps, got, run: (b) => b(<T,>(id: string) => { if (!(id in got)) throw new Error(`${id} does nothing in the simulator`); return got[id] as T; }, w) };
  }
  write(null); for (const b of d.brains ?? []) brains.push((s) => liveOf(s).run(b));
  return { m, draft: d, bones, bone, pulls, me, got: <T,>(s: Sim, id: string) => liveOf(s).got[id] as T };
}
