// What pushes on each part. The jobs get run, and at every step the engine says what pushes on every body and how each one speeds up. This turns that into what each hold of each member has to carry.
// Things bolted together move as one, and the engine has one joint where there may be two bolts. So every lump is worked out as rigid pieces on springs: where there's only one way for a push to go it's exact, and where there are several they share it the way stiff bolts would.
// Everything is in the design's own directions, as if nothing had turned. Metres in here, millimetres where it goes out.
import type { Built } from "../machine/model";
import type { Sim } from "../machine/play";
import { add, cross, dot, mul, sub, turned, unturned, type Mat, type Vec } from "../sim/engine";
import { meetings, memberNode, type Bone, type Meet, type Rig } from "./rig";
import type { Case, Port, PortKinds, Six } from "./types";

const ZERO = (): Six => [0, 0, 0, 0, 0, 0], M = (v: Vec): Vec => mul(v, 1e-3);
/** How far apart the places are where a port really holds, m: that's what lets it pass on a twist. A cord can't. */
export function spread(p: Port): number {
  const is = p.is as never as PortKinds[keyof PortKinds], bar = (long: number) => Math.max(2, long / Math.sqrt(12));
  const mm = p.kind === "holes" ? (() => { const s = (is as PortKinds["holes"]).spots, c = [0, 1].map((k) => s.reduce((a, q) => a + q[k], 0) / s.length); return Math.max(2, Math.sqrt(s.reduce((a, q) => a + (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2, 0) / s.length)); })() : p.kind === "eye" ? 0.3 : p.kind === "face" ? (() => { const l = (is as PortKinds["face"]).line, c = [0, 1].map((k) => l.reduce((a, q) => a + q[k], 0) / l.length); return Math.max(2, Math.sqrt(l.reduce((a, q) => a + (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2, 0) / l.length)); })() : "long" in is ? bar((is as { long: number }).long) : 5;
  return mm / 1000;
}
/** Turns a square table round, or null if it can't be. Gauss and Jordan's way. */
function inverse(a: number[][]): number[][] | null { const n = a.length, m = a.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r; if (Math.abs(m[p][c]) < 1e-14) return null; [m[c], m[p]] = [m[p], m[c]]; const d = m[c][c]; for (let j = c; j < 2 * n; j++) m[c][j] /= d; for (let r = 0; r < n; r++) if (r !== c && m[r][c]) { const f = m[r][c]; for (let j = c; j < 2 * n; j++) m[r][j] -= f * m[c][j]; } } return m.map((r) => r.slice(n)); }
/** What a push at a place comes to about the middle of everything: six rows for its six numbers, a twist counted in pushes `far` apart. */
const columns = (at: Vec, far: number): number[][] => { const [x, y, z] = at; return [[1, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, -z, y, far, 0, 0], [z, 0, -x, 0, far, 0], [-y, x, 0, 0, 0, far]]; };
/** Shares one push and twist, given about nought, between several places, as stiff bolts would. `slides` and `turns` say which way none of them can hold: what goes that way is rubbing, and each takes its part. */
export function share(w: Six, places: { at: Vec; far: number }[], axis?: Vec, free: { slides?: boolean; turns?: boolean } = {}): Six[] {
  const n = places.length, cols = places.map((p) => columns(p.at, p.far)), ban = (v: number[], k: 0 | 3) => { if (!axis) return v; const d = v[k] * axis[0] + v[k + 1] * axis[1] + v[k + 2] * axis[2]; const o = [...v]; for (let i = 0; i < 3; i++) o[k + i] -= d * axis[i]; return o; }, held = (v: number[]) => { let o = v; if (free.slides) o = ban(o, 0); if (free.turns) o = ban(o, 3); return o; };
  // The rubbing comes off first: the push along the line, the same on each at its own place, and the twist about it. Left in, the holes would be asked to hold the push's twist about nought without the push itself.
  const f: Vec = [w[0], w[1], w[2]], c = mul(places.reduce((a, p) => add(a, p.at), [0, 0, 0] as Vec), 1 / n), along: Vec = free.slides && axis ? mul(axis, dot(axis, f)) : [0, 0, 0], f1 = sub(f, along), m1 = sub([w[3], w[4], w[5]], cross(c, along)), about: Vec = free.turns && axis ? mul(axis, dot(axis, sub(m1, cross(c, f1)))) : [0, 0, 0], r = [...f1, ...sub(m1, about)];
  const k = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => { let s = i === j ? 1e-9 : 0; for (const c of cols) { const a = held(c[i]), b = c[j]; for (let q = 0; q < 6; q++) s += a[q] * b[q]; } return s; })), inv = inverse(k)!, y = inv.map((q) => q.reduce((a, v, i) => a + v * r[i], 0));
  const out = places.map((p, i) => { const x = [0, 1, 2, 3, 4, 5].map((q) => cols[i].reduce((a, r, j) => a + r[q] * y[j], 0)), h = held(x); return [h[0] + along[0] / n, h[1] + along[1] / n, h[2] + along[2] / n, h[3] * p.far + about[0] / n, h[4] * p.far + about[1] / n, h[5] * p.far + about[2] / n] as Six; });
  // The little that the sums leave over goes on the same way, so that it all adds up.
  const got = ZERO(); out.forEach((o) => { for (let q = 0; q < 3; q++) got[q] += o[q]; }); for (const o of out) for (let q = 0; q < 3; q++) o[q] += (w[q] - got[q]) / n;
  const now: Vec = [0, 0, 0]; out.forEach((o, i) => { const m = cross(places[i].at, [o[0], o[1], o[2]]); for (let q = 0; q < 3; q++) now[q] += o[q + 3] + m[q]; }); for (const o of out) for (let q = 0; q < 3; q++) o[q + 3] += (w[q + 3] - now[q]) / n; return out;
}

/** How far one turn is from another, rad. */
export const away = (a: Mat, b: Mat) => { let t = 0; for (let i = 0; i < 9; i++) t += a[i] * b[i]; return Math.acos(Math.min(1, Math.max(-1, (t - 1) / 2))); };
/** One moment on one member: six numbers a hold, then its weight and speeding up, its spin, and how that changes. */
export type Moment = { v: Float64Array; t: number; run: number };
type Fixed = { a: number; b: number; at: Vec; far: number; meet: Meet };
type Lump = { bones: Bone[]; at: Vec; ties: Fixed[]; /** From what pushes on every body but the first to what each tie passes on. */ sums: Float64Array[]; hangs?: { on: number; meets: { a: number; b: number; at: Vec; mine: boolean; far: number; meet: Meet }[]; axis: Vec; slides: boolean; turns: boolean } };

/** Listens to a rig while it runs. Call `hear` after every single step. */
export type Ear = { hear(s: Sim, run: number): void; moments: Record<string, Moment[]>; /** What moves as one: its bodies, and where the first of them stands in the design, mm. */ lumps: { links: number[]; at: Vec }[]; /** Where each of those got to, m, a look every few millimetres or degrees, and which cords were still on. */ trail: { at: Vec[]; turn: Mat[]; cords: boolean[] }[]; /** The most any lump's pushes failed to add up to nothing, as a share of the biggest one. It should be next to nought. */ loose: number };
export function listen(r: Rig, b: Built, o: { /** Skips a moment that's this much like the last one. */ like?: number } = {}): Ear {
  const { nodes, meets } = meetings(r.draft), like = o.like ?? 0.02, lumps: Lump[] = [], lumpOf = new Map<number, [lump: number, bone: number]>(), byNode = new Map(r.bones.map((x) => [x.node, x])); void nodes;
  for (const x of r.bones) { const up = x.how || x.on < 0 ? undefined : lumpOf.get(x.on); if (up) { lumpOf.set(x.link, [up[0], lumps[up[0]].bones.push(x) - 1]); } else { lumpOf.set(x.link, [lumps.length, 0]); lumps.push({ bones: [x], at: M(x.at), ties: [], sums: [] }); } }
  const spot = (n: string) => lumpOf.get(byNode.get(n)!.link)!, farOf = (x: Meet) => (x.spot ? spread(x.spot.port) : 0.005);
  for (const x of meets) if (!x.how) { const [l, a] = spot(x.a), [, c] = spot(x.b); lumps[l].ties.push({ a, b: c, at: M(x.at), far: farOf(x), meet: x }); }
  for (const l of lumps) {
    const h = l.bones[0]; if (h.how) { const [on] = lumpOf.get(h.on)!; l.hangs = { on, axis: h.axis!, slides: h.how !== "turns", turns: h.how !== "slides", meets: h.meets.map((x) => { const b1 = spot(x.b)[1], a1 = spot(x.a)[1], /* The place stays where the hole is: on the member that holds it, or on the thing with the hole. */ mine = x.member ? x.b === memberNode(x.member.id) : !x.spot || x.b.split("/")[0] === x.spot.thing.id; return { a: a1, b: b1, at: M(x.at), mine, far: farOf(x), meet: x }; }) }; }
    // Every body but the first has to be in balance. The least pushes in the ties that do it is what stiff ties of the same kind would carry.
    const n = l.bones.length - 1; if (!n) continue; const g: number[][] = Array.from({ length: 6 * n }, () => new Array(6 * l.ties.length).fill(0)); l.ties.forEach((t, j) => { const c = columns(t.at, t.far); for (const [who, sign] of [[t.b, 1], [t.a, -1]] as const) if (who > 0) for (let i = 0; i < 6; i++) for (let q = 0; q < 6; q++) g[6 * (who - 1) + i][6 * j + q] += sign * c[i][q]; });
    const k = g.map((p) => g.map((q) => p.reduce((s, v, i) => s + v * q[i], 0))), inv = inverse(k); if (!inv) throw new Error("something in this design isn't tied to the rest");
    l.sums = l.ties.flatMap((t, j) => [0, 1, 2, 3, 4, 5].map((q) => { const row = new Float64Array(6 * n); for (let c = 0; c < 6 * n; c++) { let s = 0; for (let i = 0; i < 6 * n; i++) s += g[i][6 * j + q] * inv[i][c]; row[c] = -s * (q > 2 ? t.far : 1); } return row; }));
  }
  // Where each hold's push is found.
  const members = r.draft.members.map((m) => { const node = memberNode(m.id), [lump, bone] = spot(node); return { m, lump, bone, link: byNode.get(node)!.link, holds: m.holds.map((h, i) => { const s = meets.find((x) => x.member?.id === m.id && x.member.hold === i); if (h.loose) { const p = r.draft.things.find((t) => t.thing.id === h.port[0])!, q = p.thing.ports.find((x) => x.id === h.port[1])!; return { loose: M(add(p.pose.at, turned(p.pose.turn, q.at))) }; } if (!s) throw new Error(`${m.id} has a hold nobody knows`); const tie = lumps[lump].ties.findIndex((t) => t.meet === s); return tie >= 0 ? { tie, at: M(s.at) } : { id: s.id, at: M(s.at) }; }) }; });
  const ear: Ear = { moments: Object.fromEntries(members.map((m) => [m.m.id, []])), lumps: lumps.map((l) => ({ links: l.bones.map((x) => x.link), at: mul(l.at, 1e3) })), trail: [], loose: 0, hear }, was = new Map<number, Mat>(), last = new Map<string, Float64Array>(), top = new Map<string, number>(), G: Vec = [0, 0, -9.80665];
  const stand = (s: Sim) => ({ at: lumps.map((l) => s.w.place(l.bones[0].link)), turn: lumps.map((l) => s.w.turn(l.bones[0].link)), cords: (r.m.cords ?? []).map((_, i) => s.w.cord(i).on) });
  const under = r.bones.map((x) => { const l: number[] = [x.link]; for (const y of r.bones) if (l.includes(y.on) || (y.along !== undefined && l.includes(y.on))) l.push(y.link); return [x.link, new Set(l)] as const; }), below = new Map(under);
  const turnNow = (s: Sim) => { for (const l of lumps) was.set(l.bones[0].link, s.w.turn(l.bones[0].link)); };
  /** How far a lump turns between two looks, rad. Everything else is looked at from the parts somebody makes, so those are followed more closely: at one degree, something 300 mm away from it is 5 mm further on. */ const fine = lumps.map((_, i) => (members.some((m) => m.lump === i) ? 0.018 : 0.075));
  function hear(s: Sim, run: number) {
    // The engine's pushes are for where everything stood when the step began.
    if (!was.size || run !== ran) { ran = run; for (const m of members) last.delete(m.m.id); s.w.feel(true); turnNow(s); ear.trail.push(stand(s)); return; }
    const felt = s.w.felt(), origin = new Map<number, Vec>(), joint = new Map<number, { f: Vec; m: Vec; at: Vec }>(), pair = new Map<number, number>(); for (const q of felt.on) { if (q.kind === "joint") { origin.set(q.body, q.at); joint.set(q.body, { f: q.force, m: q.twist, at: q.at }); } else if (q.kind === "touch") pair.set(q.id, (pair.get(q.id) ?? 0) + 1); }
    const E = lumps.map((l) => l.bones.map(ZERO)), extra = new Map<number, { f: Vec; at: Vec; m: Vec }[]>(), R = lumps.map((l) => was.get(l.bones[0].link)!), O = lumps.map((l) => origin.get(l.bones[0].link)!), home = (l: number, x: Vec): Vec => add(lumps[l].at, unturned(R[l], sub(x, O[l])));
    const onto = (l: number, k: number, f: Vec, m: Vec, at: Vec) => { const e = E[l][k], c = cross(at, f); for (let i = 0; i < 3; i++) { e[i] += f[i]; e[i + 3] += m[i] + c[i]; } }, world = (link: number, f: Vec, m: Vec, x: Vec) => { const p = lumpOf.get(link); if (p) onto(p[0], p[1], unturned(R[p[0]], f), unturned(R[p[0]], m), home(p[0], x)); }, touching: { link: number; f: Vec; at: Vec }[] = []; let big = 1e-6;
    for (const q of felt.on) { if (q.kind === "joint" || q.kind === "child") continue; world(q.body, q.force, q.twist, q.at); big = Math.max(big, Math.hypot(...q.force)); if (q.kind === "touch" && pair.get(q.id) === 2) touching.push({ link: q.body, f: q.force, at: q.at }); }
    // Belts pull where they really go round, not through the joint they move.
    for (const p of r.pulls) { const n = s.w.drive(p.train).force, Rb = turnOf(p.seen), at = add(origin.get(p.seen)!, turned(Rb, p.at)), f = turned(Rb, add(mul(p.way, n), p.rest)), m = turned(Rb, mul(p.twist, n)); world(p.link, f, m, at); extra.set(p.link, [...(extra.get(p.link) ?? []), { f, m, at }]); }
    function turnOf(link: number): Mat { const p = lumpOf.get(link); return p ? R[p[0]] : was.get(link)!; }
    // Weight, and what it takes to speed each one up.
    lumps.forEach((l, i) => l.bones.forEach((x, k) => { const w = b.links[x.link], go = felt.rush[x.link], u = (v: Vec) => unturned(R[i], v), f = mul(sub(u(G), u(go.a)), w.kg), sp = u(go.w), ds = u(go.dw), I = (v: Vec): Vec => [w.spin[0] * v[0] + (w.spin[3] ?? 0) * v[1] + (w.spin[4] ?? 0) * v[2], (w.spin[3] ?? 0) * v[0] + w.spin[1] * v[1] + (w.spin[5] ?? 0) * v[2], (w.spin[4] ?? 0) * v[0] + (w.spin[5] ?? 0) * v[1] + w.spin[2] * v[2]], m = mul(add(I(ds), cross(sp, I(sp))), -1); onto(i, k, f, m, add(M(x.at), w.com)); big = Math.max(big, Math.hypot(...f)); }));
    // Joints between lumps: the engine gives one push for each. Every place where the two meet takes its share.
    const shares = new Map<string, { f: Vec; m: Vec; mine: boolean }>();
    lumps.forEach((l, i) => { const h = l.hangs; if (!h) return; const first = l.bones[0], j = joint.get(first.link)!; let f = j.f, m = add(j.m, [0, 0, 0]); const at0 = j.at; for (const [link, list] of extra) if (below.get(first.link)!.has(link)) for (const q of list) { f = sub(f, q.f); m = sub(m, add(q.m, cross(sub(q.at, at0), q.f))); }
      const A = h.on, u = (v: Vec) => unturned(R[i], v), fb = u(f), at = home(i, at0), mb = add(u(m), cross(at, fb)), places = h.meets.map((x) => ({ far: x.far, at: x.mine ? x.at : home(i, add(O[A], turned(R[A], sub(x.at, lumps[A].at)))) })), got = share([...fb, ...mb] as Six, places, h.axis, h);
      h.meets.forEach((x, k) => { const w = got[k], fk: Vec = [w[0], w[1], w[2]], mk: Vec = [w[3], w[4], w[5]]; onto(i, x.b, fk, mk, places[k].at); const fa = mul(turned(R[i], fk), -1), ma = mul(turned(R[i], mk), -1), xw = add(O[i], turned(R[i], sub(places[k].at, l.at))), pa = home(A, xw), ua = (v: Vec) => unturned(R[A], v); onto(A, x.a, ua(fa), ua(ma), pa); shares.set(x.meet.id, x.meet.b === l.bones[x.b].node && x.meet.member && x.meet.b === memberNode(x.meet.member.id) ? { f: fk, m: mk, mine: true } : { f: ua(fa), m: ua(ma), mine: false }); }); });
    lumps.forEach((l, i) => { if (r.draft.held && !l.hangs && l.bones[0].link === 0) return; /* Something else holds that one. */ const sum = ZERO(); for (const e of E[i]) for (let k = 0; k < 6; k++) sum[k] += e[k]; ear.loose = Math.max(ear.loose, Math.hypot(sum[0], sum[1], sum[2]) / big); });
    for (const m of members) {
      const l = lumps[m.lump], e = E[m.lump], n = l.bones.length - 1, v = new Float64Array(m.holds.length * 6 + 9), Rl = R[m.lump];
      m.holds.forEach((h, k) => {
        if ("loose" in h) { for (const q of touching) { if (q.link !== m.link) continue; const at = home(m.lump, q.at); if (Math.hypot(...sub(at, h.loose!)) > 0.02) continue; const f = unturned(Rl, q.f), t = cross(sub(at, h.loose!), f); for (let c = 0; c < 3; c++) { v[k * 6 + c] += f[c]; v[k * 6 + 3 + c] += t[c]; } } return; }
        if (h.tie === undefined) { const q = shares.get(h.id!)!; for (let c = 0; c < 3; c++) { v[k * 6 + c] = q.f[c]; v[k * 6 + 3 + c] = q.m[c]; } return; }
        for (let c = 0; c < 6; c++) { const row = l.sums[6 * h.tie + c]; let sum = 0; for (let j = 0; j < n; j++) for (let q = 0; q < 6; q++) sum += row[6 * j + q] * e[j + 1][q]; v[k * 6 + c] = sum; }
      });
      const go = felt.rush[m.link], at = m.holds.length * 6, u = (x: Vec) => unturned(Rl, x), own = [...sub(u(G), u(go.a)), ...u(go.w), ...u(go.dw)]; for (let c = 0; c < 9; c++) v[at + c] = own[c];
      const w = last.get(m.m.id); let most = 0, off = 0; for (let c = 0; c < at; c++) { most = Math.max(most, Math.abs(v[c])); if (w) off = Math.max(off, Math.abs(v[c] - w[c])); } for (let c = 0; c < 9; c++) { const s = c < 3 ? 1 : c < 6 ? 2 : 0.1, k = b.links[m.link].kg; most = Math.max(most, Math.abs(own[c]) * k * s); if (w) off = Math.max(off, Math.abs(own[c] - w[at + c]) * k * s); }
      // Of moments that are much alike, the hardest one is kept.
      const kept = ear.moments[m.m.id]; if (!w || off > like * most) { last.set(m.m.id, v); top.set(m.m.id, most); kept.push({ v, t: s.w.t, run }); } else if (most > top.get(m.m.id)!) { top.set(m.m.id, most); kept[kept.length - 1] = { v, t: s.w.t, run }; }
    }
    turnNow(s); const at = stand(s), old = ear.trail.at(-1)!; if (at.at.some((p, i) => Math.hypot(...sub(p, old.at[i])) > 0.004) || at.turn.some((t, i) => away(t, old.turn[i]) > fine[i])) ear.trail.push(at);
  }
  let ran = -1; return ear;
}
/** A member's own middle, where its weight and speeding up were taken. mm. */
export const middleOf = (r: Rig, b: Built, member: string): Vec => { const x = r.bone(memberNode(member)); return add(x.at, mul(b.links[x.link].com, 1e3)); };
/** One moment as a case for whoever makes the part. */
export function caseOf(m: Moment, holds: number, about: Vec, o: Pick<Case, "says" | "times" | "from"> & { long?: boolean }): Case { const at = holds * 6, v = (i: number): Vec => [m.v[i], m.v[i + 1], m.v[i + 2]]; return { ...o, on: Array.from({ length: holds }, (_, hold) => ({ hold, f: v(hold * 6), m: v(hold * 6 + 3) })).filter((q) => q.f.some((x) => Math.abs(x) > 1e-6) || q.m.some((x) => Math.abs(x) > 1e-9)), own: { g: v(at), spin: v(at + 3), spinup: v(at + 6), about } }; }

/** The few moments that matter. Whatever a shape feels is a sum of what each push does to it, so a moment that's a mixture of others can never hurt it more than they do. Keeps enough of them that, whichever way you look, nothing left out goes further than they do by more than `out` of the most there is that way. */
export function few(all: Moment[], holds: number, o: { kg: number; size: number; out?: number; most?: number; looks?: number }): Moment[] {
  if (all.length <= 3) return all; const n = holds * 6 + 12, { out = 0.02, most = 24, looks = 400 } = o, far = Math.max(0.01, o.size / 4000);
  // Everything in newtons: a twist as a push a quarter of its size away, and weight and swing as what they do to the whole of it.
  const list = all.map((m) => { const x = new Float64Array(n), at = holds * 6; for (let h = 0; h < holds; h++) for (let c = 0; c < 3; c++) { x[h * 6 + c] = m.v[h * 6 + c]; x[h * 6 + 3 + c] = m.v[h * 6 + 3 + c] / far; } for (let c = 0; c < 3; c++) { x[at + c] = m.v[at + c] * o.kg; x[at + 3 + c] = m.v[at + 6 + c] * o.kg * far; } const s = [0, 1, 2].map((c) => m.v[at + 3 + c]); [[0, 0], [1, 1], [2, 2], [0, 1], [0, 2], [1, 2]].forEach(([a, b], k) => (x[at + 6 + k] = s[a] * s[b] * o.kg * far)); return x; });
  let seed = 12345; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, ways: Float64Array[] = []; for (let c = 0; c < holds * 6; c++) for (const s of [1, -1]) { const w = new Float64Array(n); w[c] = s; ways.push(w); }
  while (ways.length < looks + holds * 12) { const w = new Float64Array(n); for (let c = 0; c < n; c++) w[c] = Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()); ways.push(w, w.map((x) => -x)); }
  const reach = ways.map((w) => list.map((x) => { let s = 0; for (let c = 0; c < n; c++) s += w[c] * x[c]; return s; })), need = reach.map((r) => { let hi = 0, big = 0; for (const x of r) { hi = Math.max(hi, x); big = Math.max(big, Math.abs(x)); } return hi - out * big; }), left = new Set(ways.map((_, i) => i).filter((i) => need[i] > 1e-6)), pick: number[] = [];
  while (left.size && pick.length < most) { let best = -1, n0 = 0; for (let i = 0; i < list.length; i++) { let c = 0; for (const w of left) if (reach[w][i] >= need[w]) c++; if (c > n0) { n0 = c; best = i; } } if (best < 0) break; pick.push(best); for (const w of [...left]) if (reach[w][best] >= need[w]) left.delete(w); }
  // A few hundred looks can miss a narrow peak. So it looks from many more sides, and whatever sticks out there is kept as well.
  const has = new Set(pick), w = new Float64Array(n); for (let t = 0; t < 4 * looks && pick.length < most; t++) { for (let c = 0; c < n; c++) w[c] = Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()); let hi = 0, big = 0, top = -1, got = 0; for (let i = 0; i < list.length; i++) { const x = list[i]; let s = 0; for (let c = 0; c < n; c++) s += w[c] * x[c]; if (s > hi) { hi = s; top = i; } if (Math.abs(s) > big) big = Math.abs(s); if (s > got && has.has(i)) got = s; } if (top >= 0 && hi - got > 2 * out * big) { pick.push(top); has.add(top); } }
  return pick.sort((a, c) => a - c).map((i) => all[i]);
}
export { dot };
