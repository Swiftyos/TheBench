// The studies a design can be put through: one list, whatever the machine. Each says in plain words what it tells you.
import { safe, scratch, stand } from "../lab/any";
import { boxed, type Sheet } from "../lab/heat";
import { checkBoard, STRANGERS, strangers } from "../lab/board";
import { jointsOf, loopsOf } from "../lab/control";
import { frame as frameTest, part, type Block } from "../lab/strength";
import { bondOf } from "../lab/pressed";
import { finding, type Finding } from "../lab/finding";
import { life } from "../lab/life";
import { clashes, recorded } from "../lab/clash";
import { faultTree, fmea, hazards, outing, trees } from "../lab/risk";
import { fits } from "../lab/stack";
import { whole } from "../lab/whole";
import { blow, blowSoon, type Blown } from "../lab/wind";
import { seen, WAYS, waysFor, type Breeze } from "../air/shown";
import { asked } from "../machine/inside";
import { BED, cutUp, printed } from "../machine/papers/bed";
import { read } from "../machine/papers/read";
import { Sim } from "../machine/play";
import type { Built, Test } from "../machine/model";
import type { Kernel } from "../geometry";
import { ChipTunnel, lately } from "../sim/chip";
import { euler, Tunnel, type Cubes, type Engine, type Vec } from "../sim/engine";

export type Group = "strength" | "air" | "heat" | "making" | "life" | "power" | "control" | "risk" | "space" | "cost";
export type Study = { id: string; group: Group; name: string; says: string; /** Rough seconds. */ takes: number; /** Things to do before or while building it, not something that gives way. */ advice?: boolean };
export type { Sheet };
export type Plot = { name: string; x: string; y: string; lines: { name: string; pts: [number, number][] }[] };
export type Result = { findings: Finding[]; /** Colours for one part. */ block?: Block; sheet?: Sheet; plots?: Plot[]; /** The air round it, to look at. */ flow?: Breeze };
export type Tell = (share: number, says: string) => void;

export function studies(b: Built): Study[] {
  /** Nothing in it moves by itself or carries a current, like a bottle or a shelf. */ const idle = !b.m.drives.length && !b.m.comps.length && !b.m.legs && !b.m.rotors.length && !b.m.wheels.length;
  const own: Study[] = b.m.finds ? [{ id: "own", group: b.m.mix ? "making" : "strength", name: "Doing its job", says: "The things this one has to manage that nothing else does", takes: 0.1 }] : [], out: Study[] = own.concat(b.m.tests.map((t): Study => ({ id: t.id, group: t.kind === "tunnel" ? "air" : t.kind === "warm" ? "heat" : "strength", name: t.name, says: t.says, takes: t.kind === "frame" ? 0.1 : t.kind === "block" ? 2 : t.kind === "warm" ? 2 : 25 })));
  for (const w of waysFor(b)) out.push({ id: `flow-${w}`, group: "air", name: WAYS[w][0], says: `${WAYS[w][1]}. Real air worked out all round it, with the wing bending and the tail holding it level`, takes: w === "side" ? 18 : 12 });
  if (b.m.items.some((i) => i.how === "print")) out.push({ id: "making", group: "making", name: "Printing it", says: "Which way up each part prints best, thin walls, and what's too big for the bed", takes: 4 });
  if (!b.m.only && !b.m.mix && b.m.items.length > 1 && b.m.items.some((i) => i.how !== "buy" && !i.own)) out.push({ id: "fit", group: "making", name: "Going together", says: "Looks for parts drawn in the same place, in loose bits or held by nothing, then tries every screw, bearing, tube, servo and board in the hole drawn for it, with the errors a home printer or saw really makes", takes: 1 });
  if (!b.m.only && /* followed through every one of its jobs already, when it was proved */ !b.m.proof && b.m.links.some((l) => l.parent >= 0 && l.joint !== "fixed" && l.joint !== "free")) out.push({ id: "room", group: "making", name: "Room to move", says: "Swings every joint through its whole travel, then follows every part through a run of its own job, to find anything that hits", takes: 4 });
  if (b.m.tests.some(wears)) out.push({ id: "wear", group: "life", name: "Wearing out", says: "Does its own job while its loads are recorded, then adds up the harm each one does over five years", takes: 5 });
  if (b.m.comps.length) out.push({ id: "wiring", group: "power", name: "The wiring", says: "Works out every supply, wire and signal with the whole machine flat out, then jammed", takes: 0.2 });
  if (jointsOf(b).length) out.push({ id: "steady", group: "control", name: "Holding steady", says: "Plays every motor and its control program through a sudden move, to see if it overshoots, hums or runs short of push", takes: 0.2 });
  if (scratch(b) && stand(b).length) out.push({ id: "stand", group: "strength", name: "Standing up", says: "Tilts it every way until it tips: empty, with what goes on it, with everything open, and in the wind if it lives outside", takes: 0.2 });
  if (scratch(b) && safe(b).length) out.push({ id: "safe", group: "risk", name: "Safe for what it's for", says: "Looks at what it's for and what each piece is made of: fire and hot things, food, small children, people's weight, the mains", takes: 0.1 });
  // With nothing in it to break down, only what really can go wrong or hurt somebody is worth a look.
  if (!b.m.only) { if (!idle || fmea(b).length) out.push({ id: "wrong", group: "risk", name: "What could go wrong", says: "Goes through what each part can do to let you down, how bad it would be, how often, and whether you'd notice in time", takes: 0.5, advice: true }); if (!idle || hazards(b).length) out.push({ id: "harm", group: "risk", name: "What could hurt somebody", says: "The ways it could hurt a person, how likely each one is, and what makes it safer", takes: 0.2, advice: true }); if (!idle) out.push({ id: "lasts", group: "risk", name: "How often it breaks down", says: "Adds up how often parts like these fail, for the chance of getting through a day out", takes: 0.2, advice: true }); } return out;
}
export function study(e: Engine, b: Built, id: string, tell: Tell = () => {}, kernel?: Kernel): Result {
  if (id === "own") return { findings: b.m.finds?.(b, e) ?? [] }; if (id.startsWith("flow-")) return seen(e, b, id.slice(5), tell);
  if (id === "making") return { findings: printing(e, b, tell, kernel) }; if (id === "wear") return { findings: wear(e, b, tell) };
  if (id === "wiring") { const o = { awg: b.m.wiring?.awg }, odd = strangers(b.m.comps as never, o); return { findings: [...checkBoard(b.m.comps as never, o), ...(odd ? [finding({ id: "strangers", name: STRANGERS, value: 1, limit: 0, unit: "", better: "less", advice: true, says: odd, how: "Every part looked up by its name, then by its pins." })] : [])] }; } if (id === "steady") return { findings: loopsOf(b) };
  if (id === "fit") { tell(0.1, "Looking for parts in the same place, loose bits and parts held by nothing"); const w = whole(b, kernel); tell(0.6, "Trying every joint"); return { findings: [...w.filter((f) => !f.ok), ...gathered(fits(b), "Everything else goes together", (n) => `${n === 1 ? "The one kind of joint in it goes" : `All ${n} kinds of joint in it go`} together`), ...w.filter((f) => f.ok)] }; } if (id === "room") { if (!kernel) return { findings: [] }; tell(0.1, "Doing its job, with every part followed"); const poses = recorded(e, b); tell(0.6, "Swinging every joint"); return { findings: clashes(kernel, b, poses) }; }
  if (id === "safe") return { findings: safe(b) }; if (id === "stand") return { findings: stand(b) };
  if (id === "wrong") return { findings: gathered(fmea(b), "The rest could wait", () => "Nothing in it is likely to let you down badly without you noticing") }; if (id === "harm") return { findings: gathered(hazards(b), "The rest is as safe as it needs to be", () => "Nothing in it is likely to hurt anybody") }; if (id === "lasts") return { findings: [outing(b), ...trees(b).map((t) => faultTree(t.tree, t))] };
  const t = b.m.tests.find((x) => x.id === id); if (!t) return { findings: [] };
  if (t.kind === "frame") return { findings: [frameTest(e, t)] }; if (t.kind === "block") { const { block, pa: _, layers: __, ...f } = part(e, b, t); return { findings: [f], block }; } if (t.kind === "warm") { const { finding: f, sheet } = boxed(e, t); return { findings: [f], sheet }; } return air(e, b, t, tell);
}

/** One study that somebody asked for and is waiting on. The same as `study`, except that a wind tunnel goes on the graphics chip when there is one. */
export async function studySoon(e: Engine, b: Built, id: string, tell: Tell = () => {}, kernel?: Kernel): Promise<Result> { const t = b.m.tests.find((x) => x.id === id); return t?.kind === "tunnel" ? airSoon(e, b, t, tell) : study(e, b, id, tell, kernel); }

/** Long lists read better as the ones to act on, worst first, and one line for all the others. */
function gathered(all: Finding[], rest: string, none: (n: number) => string): Finding[] {
  const bad = all.filter((f) => !f.ok).sort((p, q) => p.margin - q.margin), good = all.filter((f) => f.ok).sort((p, q) => p.margin - q.margin); if (!good.length) return bad; const near = good[0], cut = (s: string) => (s.length > 130 ? `${s.slice(0, 127).replace(/\s+\S*$/, "")}…` : s);
  return [...bad.slice(0, 8), { ...near, id: "rest", name: bad.length ? "Everything else" : near.name, says: `${bad.length ? rest : none(good.length)}. Closest: ${near.name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}.`, sums: good.slice(0, 16).map((f) => [f.name, cut(f.says)]) }];
}

// ---- wearing out ----
type Worn = Test & { kind: "frame" | "block" };
const wears = (t: Test): t is Worn => (t.kind === "frame" || t.kind === "block") && !!t.felt;
/** A stress that's safe once can still crack a part after a million times. Records what each part really feels on the job, then counts the harm. */
function wear(e: Engine, b: Built, tell: Tell): Finding[] {
  const tests = b.m.tests.filter(wears); if (!tests.length) return []; const dt = 0.01, secs = 40, rec = tests.map(() => [] as number[]), s = new Sim(e, b), t0 = Date.now();
  try { s.run(b.m.play.self); while (s.w.t < secs && !s.broke && Date.now() - t0 < 9000) { s.go(dt); tests.forEach((t, k) => rec[k].push(t.felt!(s))); if (rec[0].length % 100 === 0) tell((s.w.t / secs) * 0.7, s.doing || "Doing its job"); } } finally { s.free(); }
  return tests.flatMap((t, k): Finding[] => { tell(0.7 + (0.3 * k) / tests.length, t.name); try {
    let mpa = 0, mat = t.mat, across = false; if (t.kind === "frame") { const a = e.frame({ ...t.frame, cases: [t.frame.cases[0]], modes: 0 }); mpa = Math.max(...a.cases[0].stress.map(Math.abs)) / 1e6; } else { const r = part(e, b, t, true); mpa = (r.pa ?? 0) / 1e6; mat ??= b.m.items.find((x) => x.key === t.item)?.mat; /* That number already counts the layers' weaker hold, and this one wants the pull itself. */ if (r.layers && mat) { across = true; mpa *= bondOf(mat); } }
    if (!mat || !(mpa > 0)) return []; const f = life(rec[k], { mat, dt, per: mpa, hours: 1, years: 5, name: t.name, ...(across ? { way: "across" as const } : {}) }), most = Math.max(...rec[k]);
    const yrs = f.n.years; return [{ ...f, id: `wear-${t.id}`, name: t.name, ...(f.ok ? { says: `${yrs >= 50 ? "It shouldn't wear out" : `It should last about ${yrs >= 10 ? Math.round(yrs) : yrs.toFixed(1)} years`}, used for an hour a day. The hardest moment was ${Math.round(most * 100)}% of the load it was tested with.` } : {}), how: `${Math.round(rec[k].length * dt)} seconds of doing its job, recorded and counted. An hour of that a day`, sums: f.sums }]; } catch (x) { return [finding({ id: `wear-${t.id}`, name: t.name, value: 1, limit: 0, unit: "", better: "less", says: `This one couldn't be worked out: ${x instanceof Error ? x.message : x}`, how: "Recorded loads" })]; } });
}

// ---- printing ----
/** The thinnest wall of a part, mm. The engine starts each ray a millionth of a millimetre inside the face, so a wall drawn at 0.8 measures 0.799999: that bit goes back on. */
export const wallOf = (e: Engine, s: Built["shapes"][number][number]) => Math.round((e.thinnest(s, 40).mm + 1e-6) * 1e4) / 1e4;
/** Turns every printed part the way its drawing asks, or the way it prints best, and cuts up the ones that are too big, exactly as the drawings and files do. */
function printing(e: Engine, b: Built, tell: Tell, kernel?: Kernel): Finding[] {
  const seen = new Set<string>(), all = b.m.items.map((x, i) => ({ x, i })).filter(({ x }) => x.how === "print" && !x.own && !seen.has(x.type) && seen.add(x.type)), out: Finding[] = [], split: [string, string][] = [], misfit: string[] = [], bare: string[] = []; let thin = { mm: 1e9, name: "" }, prop = { cm3: 0, name: "" };
  all.forEach(({ x, i }, n) => { tell(n / all.length, x.name); const shape = b.shapes[i][0]; if (shape.triangles.length > 240000) return;
    try { const mm = wallOf(e, shape); if (mm > 0.05 && mm < thin.mm) thin = { mm, name: x.name }; const ask = asked(x.note), w = printed(e, shape, ask); if (w.prop / 1000 > prop.cm3) prop = { cm3: w.prop / 1000, name: x.name }; if (!w.big || !kernel) return;
      const cut = cutUp(kernel, shape, read(x.bits[0].s, shape).list, w.up); if (cut.shapes.length < 2 || cut.shapes.some((s) => printed(e, s, ask, shape).big)) misfit.push(x.name); else { split.push([x.name, `${cut.shapes.length} pieces, ${cut.pins} pins`]); if (cut.bare) bare.push(x.name); } } catch { /* a shape too odd to slice is left out */ } });
  if (thin.mm < 1e8) out.push(finding({ id: "thin", name: "Thinnest wall", value: thin.mm, limit: 0.8, unit: "mm", better: "more", says: thin.mm < 0.8 ? `${thin.name} has a wall ${thin.mm.toFixed(1)} mm thick. A 0.4 mm nozzle needs two passes, 0.8 mm, or it comes out weak.` : `The thinnest wall is ${thin.mm.toFixed(1)} mm, on the ${thin.name.toLowerCase()}. Two passes of a 0.4 mm nozzle need 0.8.`, how: "Rays through every face of every printed part" }));
  const bed = `${BED.w} × ${BED.w} mm bed`, n = split.length; if (all.length) out.push(finding({ id: "bed", name: "Fits a usual printer", value: all.length - misfit.length, limit: Math.max(1, all.length), unit: "parts", better: "more", says: misfit.length ? `${misfit.slice(0, 3).join(", ")} can't be cut into pieces that fit a ${bed}. Make ${misfit.length > 1 ? "them" : "it"} smaller, or use a bigger printer.` : n ? `${n === 1 ? `${split[0][0]} is` : `${n} of the ${all.length} printed parts are`} bigger than a ${bed}, so the files come in pieces that do fit, with holes for pins of filament where they join. Glue them.${bare.length ? ` ${bare[0]} is too thin for a pin at one joint: glue a strip across the inside.` : ""}` : `${all.length === 1 ? "The one printed part fits" : all.length === 2 ? "Both printed parts fit" : `All ${all.length} printed parts fit`} a ${bed}.`, how: "Each part turned the way it prints best, and cut up only if it's still too big", ...(n ? { sums: split } : {}), ...(prop.cm3 > 1 ? { limits: `The ${prop.name.toLowerCase()} needs the most support, about ${Math.round(prop.cm3)} cm³ of it.` } : {}) }));
  return out;
}

// ---- a wind tunnel ----
/** What the wind meets, as one grid of little cubes with nothing hollow in it. Most skins are thinner than a cube, so the skin is marked on a grid three times finer, holes narrower than about three cubes are closed, and whatever's inside is filled in. Wind blows along +x. */
export function filled(tris: { positions: ArrayLike<number>; triangles: ArrayLike<number> }[], h: number, pad: (box: Vec) => { before: Vec; after: Vec } = () => ({ before: [1, 1, 1], after: [1, 1, 1] })): Cubes & { frontal: number } {
  const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (const t of tris) for (let q = 0; q < t.positions.length; q++) { lo[q % 3] = Math.min(lo[q % 3], t.positions[q]); hi[q % 3] = Math.max(hi[q % 3], t.positions[q]); }
  const f = h / 3, r = 4, rim = 3 * Math.ceil((r + 2) / 3), box = lo.map((v, k) => Math.max(1, Math.ceil((hi[k] - v) / h))) as Vec, at = lo.map((v, k) => (v + hi[k]) / 2 - (box[k] * h) / 2) as Vec, n = box.map((v) => v * 3 + rim * 2) as Vec, [X, Y, Z] = n, N = X * Y * Z, step = [1, X, X * Y], skin = new Uint8Array(N);
  for (const { positions: p, triangles: t } of tris) for (let q = 0; q < t.length; q += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const v = t[q + k] * 3; return [0, 1, 2].map((m) => (p[v + m] - at[m]) / f + rim); }), far = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])), m = Math.max(1, Math.ceil(far / 0.7));
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const w = m - u - v; let i = 0; for (let k = 0; k < 3; k++) i += Math.min(n[k] - rim - 1, Math.max(rim, Math.floor((a[k] * u + b[k] * v + c[k] * w) / m))) * step[k]; skin[i] = 1; }
  }
  /** Spreads what's marked by `r` cells each way. */ const spread = (from: Uint8Array) => { let a = from; for (let k = 0; k < 3; k++) { const o = new Uint8Array(N), s = step[k], L = n[k], [p, q] = [0, 1, 2].filter((x) => x !== k); for (let u = 0; u < n[p]; u++) for (let v = 0; v < n[q]; v++) { const base = u * step[p] + v * step[q]; let last = -1e9, next = -1; for (let x = 0; x < L; x++) { if (next < x) { next = x; while (next < L && !a[base + next * s]) next++; } if (a[base + x * s]) last = x; if (x - last <= r || next - x <= r && next < L) o[base + x * s] = 1; } } a = o; } return a; };
  const shut = spread(skin), out = new Uint8Array(N), todo = new Int32Array(N); let k = 1; out[0] = 1; for (let g = 0; g < k; g++) { const i = todo[g], x = i % X, y = Math.floor(i / X) % Y, z = Math.floor(i / (X * Y)); const go = (o: number) => { if (!out[o] && !shut[o]) { out[o] = 1; todo[k++] = o; } }; if (x) go(i - 1); if (x < X - 1) go(i + 1); if (y) go(i - X); if (y < Y - 1) go(i + X); if (z) go(i - X * Y); if (z < Z - 1) go(i + X * Y); }
  /** A body with its motor, wing or hatch left out has big openings. A spot is still inside when there's skin on both sides of it along two of the three ways through, or on three of the four sides across the wind. One bit for each side. */ const held = new Uint8Array(N); for (let k = 0; k < 3; k++) { const s = step[k], L = n[k], [p, q] = [0, 1, 2].filter((x) => x !== k); for (let u = 0; u < n[p]; u++) for (let v = 0; v < n[q]; v++) { const base = u * step[p] + v * step[q]; let a = 0, b = L - 1; while (a < L && !skin[base + a * s]) a++; while (b >= 0 && !skin[base + b * s]) b--; for (let x = 0; x < L; x++) held[base + x * s] |= ((x > a ? 1 : 0) | (x < b ? 2 : 0)) << (k * 2); } }
  const shutIn = Uint8Array.from({ length: 64 }, (_, m) => { const on = [0, 1, 2, 3, 4, 5].map((i) => (m >> i) & 1), both = [0, 2, 4].filter((i) => on[i] && on[i + 1]).length; return both > 1 || on[2] + on[3] + on[4] + on[5] > 2 ? 1 : 0; });
  const open = spread(out), { before, after } = pad(box), T = box.map((v, m) => v + before[m] + after[m]) as Vec, on = new Uint8Array(T[0] * T[1] * T[2]); let count = 0, frontal = 0;
  for (let z = 0; z < box[2]; z++) for (let y = 0; y < box[1]; y++) { let any = false; for (let x = 0; x < box[0]; x++) { let full = 0; for (let c = 0; c < 27; c++) { const i = rim + x * 3 + (c % 3) + X * (rim + y * 3 + (Math.floor(c / 3) % 3)) + X * Y * (rim + z * 3 + Math.floor(c / 9)); if (skin[i] || !open[i] || shutIn[held[i]]) full++; } if (full > 13) { on[x + before[0] + T[0] * (y + before[1] + T[1] * (z + before[2]))] = 1; count++; any = true; } } if (any) frontal++; }
  return { n: T, h, lo: at.map((v, m) => v - before[m] * h) as Vec, count, on, frontal };
}
/** Every part of a machine as one solid grid, nose into the wind. `nose` is the way it points, along x or up. The cubes are as small as `work` allows: cells, times the steps to settle. */
export function solids(b: Built, keep: (type: string) => boolean, nose: Vec = [1, 0, 0], work = 3e9): Cubes & { frontal: number } {
  const up = nose[2] > 0.5, picked = b.m.items.map((x, i) => ({ x, i })).filter(({ x, i }) => keep(x.type) && b.bulk[i].hi.some((v, k) => v - b.bulk[i].lo[k] > 14)), tris = picked.map(({ x, i }) => { const L = b.rest[x.link], m = euler(x.turn); return b.shapes[i].filter((_, n) => x.bits[n].shine !== "glow").map((s) => { const p = new Float32Array(s.positions.length); for (let q = 0; q < p.length; q += 3) { const v = [s.positions[q], s.positions[q + 1], s.positions[q + 2]], u = [0, 1, 2].map((r) => x.at[r] + m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2]), g = [0, 1, 2].map((r) => L.at[r] + L.turn[r * 3] * u[0] + L.turn[r * 3 + 1] * u[1] + L.turn[r * 3 + 2] * u[2]); p[q] = up ? -g[2] : -g[0]; p[q + 1] = -g[1]; p[q + 2] = up ? -g[0] : g[2]; } return { positions: p, triangles: s.triangles }; }); }).flat();
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of tris) for (let q = 0; q < t.positions.length; q++) { lo[q % 3] = Math.min(lo[q % 3], t.positions[q]); hi[q % 3] = Math.max(hi[q % 3], t.positions[q]); } const size = hi.map((v, k) => v - lo[k]);
  // A rough go first, to see how wide it is to the wind. The tunnel's edges move as open air would, so they can sit close: under two widths off, and a bit more behind.
  const rough = filled(tris, Math.max(size[0] / 80, Math.cbrt((size[0] * size[1] * size[2]) / 60000))), wide = Math.sqrt(rough.frontal) * rough.h, room = (h: number) => { const c = wide / h, side = Math.ceil(c * 1.75) + 2; return { before: [Math.ceil(c * 1.6) + 2, side, side] as Vec, after: [Math.ceil(c * 1.6 + Math.min(size[0] / h, c * 2)) + 2, side, side] as Vec }; };
  const cost = (h: number) => { const { before, after } = room(h), [x, y, z] = size.map((v, k) => Math.ceil(v / h) + before[k] + after[k]); return x * y * z * (x / 0.08) * 2.5; }; let small = wide / 40, big = wide; for (let i = 0; i < 40; i++) { const mid = Math.sqrt(small * big); if (cost(mid) > work) small = mid; else big = mid; }
  return filled(tris, big, () => room(big));
}
const BODY = /fuselage|canopy|hatch|cowl|nose-?cone|hull|skin|body/, /** Thinner than a cube of the tunnel, which would make a brick of it. */ THIN = /^(fin|wing|tail|rudder|elevator)\b/;
/** Air rubbing along a body: the drag on this much surface, over the wind's pressure, in the units of the area. Turbulent from the nose (Prandtl and Schlichting: 0.455 / (log Re)^2.58), as it is on something printed or built up from sheet. The tunnel lets air slide, so it leaves this out. */
export function rubbing(wet: number, long: number, speed: number) { const re = Math.max(1000, (speed * long) / 1.5e-5); return (0.455 / Math.log10(re) ** 2.58) * wet; }
/** The outside of a solid made of cubes, in cube faces. Steps make a smooth surface look bigger, by a quarter on a tube and a half on a ball, so it's cut down by a quarter. */
export function outside(c: Cubes) { const [X, Y, Z] = c.n; let n = 0; for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (c.on[i]) { if (!x || !c.on[i - 1]) n++; if (x === X - 1 || !c.on[i + 1]) n++; if (!y || !c.on[i - X]) n++; if (y === Y - 1 || !c.on[i + X]) n++; if (!z || !c.on[i - X * Y]) n++; if (z === Z - 1 || !c.on[i + X * Y]) n++; } return n * 0.75; }
type Windy = Test & { kind: "tunnel" };
/** What goes in the tunnel. */
function placed(b: Built, t: Windy) {
  const some = b.m.items.some((x) => BODY.test(x.type)), bare = !some && b.m.items.some((x) => THIN.test(x.type)), up = (t.toward?.[2] ?? 0) > 0.5, c = solids(b, (type) => (some ? BODY.test(type) : !THIN.test(type)), t.toward); return { c, some, bare, up };
}
/** Speed, stickiness and stirring, in the tunnel's units. */
const WIND = [0.08, 2e-5, 0.12] as const, trip = (c: Cubes) => Math.ceil(c.n[0] / WIND[0]), telling = (tell: Tell) => ({ tell: (x: number) => tell(x, x < 0.4 ? "The wind is settling" : "Measuring") });
/** Somebody waiting for one study would rather wait this long than get a number that's 8% out by luck. In milliseconds. A slow tunnel is past it after the four trips it always makes. */
const PATIENCE = 30000;
function air(e: Engine, b: Built, t: Windy, tell: Tell, p = placed(b, t), wait = 0): Result {
  const { c } = p, tun = new Tunnel(e, c, ...WIND); try { return shown(t, p, blow((n) => tun.run(n, c.frontal), trip(c), { ...telling(tell), wait }), tun.wind(1)); } finally { tun.free(); }
}
/** The same on the graphics chip. If the chip can't, or stops part way, the whole run is done again without it. */
async function airSoon(e: Engine, b: Built, t: Windy, tell: Tell): Promise<Result> {
  const p = placed(b, t), { c } = p; let tun: ChipTunnel | undefined, got: [Blown, Float32Array] | undefined;
  try { const on = (tun = await ChipTunnel.on(e, c, ...WIND)); got = [await blowSoon((n) => on.run(n, c.frontal), trip(c), { ...telling(tell), wait: PATIENCE }), await on.wind()]; lately.how = "chip"; lately.why = ""; }
  catch (x) { lately.how = "engine"; lately.why = x instanceof Error ? x.message : String(x); } finally { tun?.free(); }
  return got ? shown(t, p, ...got) : air(e, b, t, tell, p, PATIENCE);
}
/** Turns what the tunnel measured into an answer and a picture. */
function shown(t: Windy, { c, some, bare, up }: ReturnType<typeof placed>, { drag, lift, shake, ...r }: Blown, wind: ArrayLike<number>): Result {
  const area = (c.frontal * c.h * c.h) / 1e6, q = 0.5 * 1.225 * t.speed ** 2; let first = c.n[0], last = 0; for (let i = 0; i < c.on.length; i++) if (c.on[i]) { const x = i % c.n[0]; first = Math.min(first, x); last = Math.max(last, x); }
  const rub = rubbing((outside(c) * c.h * c.h) / 1e6, ((last + 1 - first) * c.h) / 1000, t.speed) * q, push = drag * q * area, N = push + rub, [nx, ny, nz] = [Math.ceil(c.n[0] / 4) * 4, c.n[1], c.n[2]], y = Math.floor(ny / 2), [w, tall] = up ? [nz, nx] : [nx, nz], data = new Float32Array(w * tall), hole = new Uint8Array(w * tall), flow = new Float32Array(w * tall * 2);
  // A rocket stands on its tail, so its wind comes down from above and the picture is turned to match.
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = (x + nx * (y + ny * z)) * 3, k = up ? z + w * (nx - 1 - x) : x + w * z; data[k] = Math.hypot(wind[i], wind[i + 1], wind[i + 2]) * t.speed; flow[k * 2] = wind[up ? i + 2 : i]; flow[k * 2 + 1] = up ? -wind[i] : wind[i + 2]; hole[k] = x < c.n[0] && c.on[x + c.n[0] * (y + c.n[1] * z)] ? 1 : 0; }
  const newtons = (k: number) => { const v = k * q * area; return v < 1 ? v.toFixed(2) : v.toFixed(1); }, /** Only the pushing part wobbles. The rubbing is a sum. */ off = Math.max(1, Math.ceil(((r.give * Math.abs(push)) / N) * 100)), give = `${off}%`, limit = t.allow ?? N * 1.5, f = finding({ id: `air-${t.id}`, name: t.name, value: N, limit, unit: "N", better: "less", says: `${some ? "The body" : bare ? "Without its fins it" : "It"} drags ${N < 1 ? N.toFixed(2) : N.toFixed(1)} N, give or take ${give}, at ${Math.round(t.speed * 3.6)} km/h.${t.allow ? (N <= t.allow ? ` The flying sums allow ${t.allow.toFixed(1)}${N > t.allow * 0.8 ? ". This tunnel reads up to 20% low on anything with sharp edges, so it may really be over" : ""}.` : ` The flying sums allow only ${t.allow.toFixed(1)}${N <= t.allow * 1.15 ? ". This tunnel can be 15% out, so that may be all it is" : ", so it will be slower than they say"}.`) : ""}${off <= 5 ? "" : ` The wind behind it hadn't evened out when time ran out. Another design has to beat this one by more than ${give} before that means anything.`}`, how: `A wind tunnel made of ${(nx * ny * nz).toLocaleString("en-GB")} cubes of ${c.h.toFixed(1)} mm`, sums: [["Drag number", (N / q / area).toFixed(2)], ["Pushing the air aside", `${push.toFixed(2)} N`], ["Air rubbing along it", `${rub.toFixed(2)} N`], ["Seen from the front", `${(area * 1e4).toFixed(0)} cm²`], ["Lift", `${(lift * q * area).toFixed(2)} N`], ["How steady", `within ${give} of its long average, 9 times in 10, after ${Math.round(r.trips)} trips of the wind through the tunnel`], ["Pushed about sideways", `up to ${newtons(shake)} N most of the time, as it sheds swirls`]], limits: "Boxes, discs and other sharp-edged shapes read within about 20% of what's been measured, mostly low, and cones about 30% low. Smooth, slender bodies read low drag, as they should. A plain ball reads as it does in fast or rough air, when a smooth one in slower air drags about three times as much. The body is taken as solid, so air that goes in and cools things, or feeds an engine, isn't counted. Wings are worked out another way." });
  return { findings: [f], sheet: { w, h: tall, data, hole, flow, lo: 0, hi: t.speed * 1.4, unit: "m/s", name: "Air speed through the middle, from the side", size: [w * c.h, tall * c.h], place: { at: up ? [-(c.lo[2] + (nz * c.h) / 2), -(c.lo[1] + (y + 0.5) * c.h), -(c.lo[0] + (nx * c.h) / 2)] : [-(c.lo[0] + (nx * c.h) / 2), -(c.lo[1] + (y + 0.5) * c.h), c.lo[2] + (nz * c.h) / 2], flip: true } } };
}
