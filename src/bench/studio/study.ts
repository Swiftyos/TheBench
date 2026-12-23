// The studies a design can be put through: one list, whatever the machine. Each says in plain words what it tells you.
import { safe, scratch, stand } from "../lab/any";
import { boxed, type Sheet } from "../lab/heat";
import { checkBoard } from "../lab/board";
import { jointsOf, loopsOf } from "../lab/control";
import { frame as frameTest, part, type Block } from "../lab/strength";
import { bondOf } from "../lab/pressed";
import { finding, type Finding } from "../lab/finding";
import { life } from "../lab/life";
import { clashes, recorded } from "../lab/clash";
import { faultTree, fmea, hazards, outing, trees } from "../lab/risk";
import { fits } from "../lab/stack";
import { whole } from "../lab/whole";
import { blow } from "../lab/wind";
import { asked } from "../machine/inside";
import { BED, cutUp, printed } from "../machine/papers/bed";
import { read } from "../machine/papers/read";
import { Sim } from "../machine/play";
import type { Built, Test } from "../machine/model";
import type { Kernel } from "../geometry";
import { euler, Tunnel, type Cubes, type Engine, type Vec } from "../sim/engine";

export type Group = "strength" | "air" | "heat" | "making" | "life" | "power" | "control" | "risk";
export type Study = { id: string; group: Group; name: string; says: string; /** Rough seconds. */ takes: number; /** Things to do before or while building it, not something that gives way. */ advice?: boolean };
export type { Sheet };
export type Plot = { name: string; x: string; y: string; lines: { name: string; pts: [number, number][] }[] };
export type Result = { findings: Finding[]; /** Colours for one part. */ block?: Block; sheet?: Sheet; plots?: Plot[] };
export type Tell = (share: number, says: string) => void;

export function studies(b: Built): Study[] {
  /** Nothing in it moves by itself or carries a current, like a bottle or a shelf. */ const idle = !b.m.drives.length && !b.m.comps.length && !b.m.legs && !b.m.rotors.length && !b.m.wheels.length;
  const own: Study[] = b.m.finds ? [{ id: "own", group: b.m.mix ? "making" : "strength", name: "Doing its job", says: "The things this one has to manage that nothing else does", takes: 0.1 }] : [], out: Study[] = own.concat(b.m.tests.map((t): Study => ({ id: t.id, group: t.kind === "tunnel" ? "air" : t.kind === "warm" ? "heat" : "strength", name: t.name, says: t.says, takes: t.kind === "frame" ? 0.1 : t.kind === "block" ? 2 : t.kind === "warm" ? 2 : 25 })));
  if (b.m.items.some((i) => i.how === "print")) out.push({ id: "making", group: "making", name: "Printing it", says: "Which way up each part prints best, thin walls, and what's too big for the bed", takes: 4 });
  if (!b.m.only && !b.m.mix && b.m.items.length > 1 && b.m.items.some((i) => i.how !== "buy" && !i.own)) out.push({ id: "fit", group: "making", name: "Going together", says: "Looks for parts drawn in the same place, in loose bits or held by nothing, then tries every screw, bearing, tube, servo and board in the hole drawn for it, with the errors a home printer or saw really makes", takes: 1 });
  if (!b.m.only && b.m.links.some((l) => l.parent >= 0 && l.joint !== "fixed" && l.joint !== "free")) out.push({ id: "room", group: "making", name: "Room to move", says: "Swings every joint through its whole travel, then follows every part through a run of its own job, to find anything that hits", takes: 4 });
  if (b.m.tests.some(wears)) out.push({ id: "wear", group: "life", name: "Wearing out", says: "Does its own job while its loads are recorded, then adds up the harm each one does over five years", takes: 5 });
  if (b.m.comps.length) out.push({ id: "wiring", group: "power", name: "The wiring", says: "Works out every supply, wire and signal with the whole machine flat out, then jammed", takes: 0.2 });
  if (jointsOf(b).length) out.push({ id: "steady", group: "control", name: "Holding steady", says: "Plays every motor and its control program through a sudden move, to see if it overshoots, hums or runs short of push", takes: 0.2 });
  if (scratch(b) && stand(b).length) out.push({ id: "stand", group: "strength", name: "Standing up", says: "Tilts it every way until it tips: empty, with what goes on it, with everything open, and in the wind if it lives outside", takes: 0.2 });
  if (scratch(b) && safe(b).length) out.push({ id: "safe", group: "risk", name: "Safe for what it's for", says: "Looks at what it's for and what each piece is made of: fire and hot things, food, small children, people's weight, the mains", takes: 0.1 });
  // With nothing in it to break down, only what really can go wrong or hurt somebody is worth a look.
  if (!b.m.only) { if (!idle || fmea(b).length) out.push({ id: "wrong", group: "risk", name: "What could go wrong", says: "Goes through what each part can do to let you down, how bad it would be, how often, and whether you'd notice in time", takes: 0.5, advice: true }); if (!idle || hazards(b).length) out.push({ id: "harm", group: "risk", name: "What could hurt somebody", says: "The ways it could hurt a person, how likely each one is, and what makes it safer", takes: 0.2, advice: true }); if (!idle) out.push({ id: "lasts", group: "risk", name: "How often it breaks down", says: "Adds up how often parts like these fail, for the chance of getting through a day out", takes: 0.2, advice: true }); } return out;
}
export function study(e: Engine, b: Built, id: string, tell: Tell = () => {}, kernel?: Kernel): Result {
  if (id === "own") return { findings: b.m.finds?.(b, e) ?? [] };
  if (id === "making") return { findings: printing(e, b, tell, kernel) }; if (id === "wear") return { findings: wear(e, b, tell) };
  if (id === "wiring") return { findings: checkBoard(b.m.comps as never, { awg: b.m.wiring?.awg }) }; if (id === "steady") return { findings: loopsOf(b) };
  if (id === "fit") { tell(0.1, "Looking for parts in the same place, loose bits and parts held by nothing"); const w = whole(b, kernel); tell(0.6, "Trying every joint"); return { findings: [...w.filter((f) => !f.ok), ...gathered(fits(b), "Everything else goes together", (n) => `${n === 1 ? "The one kind of joint in it goes" : `All ${n} kinds of joint in it go`} together`), ...w.filter((f) => f.ok)] }; } if (id === "room") { if (!kernel) return { findings: [] }; tell(0.1, "Doing its job, with every part followed"); const poses = recorded(e, b); tell(0.6, "Swinging every joint"); return { findings: clashes(kernel, b, poses) }; }
  if (id === "safe") return { findings: safe(b) }; if (id === "stand") return { findings: stand(b) };
  if (id === "wrong") return { findings: gathered(fmea(b), "The rest could wait", () => "Nothing in it is likely to let you down badly without you noticing") }; if (id === "harm") return { findings: gathered(hazards(b), "The rest is as safe as it needs to be", () => "Nothing in it is likely to hurt anybody") }; if (id === "lasts") return { findings: [outing(b), ...trees(b).map((t) => faultTree(t.tree, t))] };
  const t = b.m.tests.find((x) => x.id === id); if (!t) return { findings: [] };
  if (t.kind === "frame") return { findings: [frameTest(e, t)] }; if (t.kind === "block") { const { block, pa: _, layers: __, ...f } = part(e, b, t); return { findings: [f], block }; } if (t.kind === "warm") { const { finding: f, sheet } = boxed(e, t); return { findings: [f], sheet }; } return air(e, b, t, tell);
}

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
/** Turns every printed part the way its drawing asks, or the way it prints best, and cuts up the ones that are too big, exactly as the drawings and files do. */
function printing(e: Engine, b: Built, tell: Tell, kernel?: Kernel): Finding[] {
  const seen = new Set<string>(), all = b.m.items.map((x, i) => ({ x, i })).filter(({ x }) => x.how === "print" && !seen.has(x.type) && seen.add(x.type)), out: Finding[] = [], split: [string, string][] = [], misfit: string[] = [], bare: string[] = []; let thin = { mm: 1e9, name: "" }, prop = { cm3: 0, name: "" };
  all.forEach(({ x, i }, n) => { tell(n / all.length, x.name); const shape = b.shapes[i][0]; if (shape.triangles.length > 240000) return;
    try { const t = e.thinnest(shape, 40); if (t.mm > 0.05 && t.mm < thin.mm) thin = { mm: t.mm, name: x.name }; const ask = asked(x.note), w = printed(e, shape, ask); if (w.prop / 1000 > prop.cm3) prop = { cm3: w.prop / 1000, name: x.name }; if (!w.big || !kernel) return;
      const cut = cutUp(kernel, shape, read(x.bits[0].s, shape).list, w.up); if (cut.shapes.length < 2 || cut.shapes.some((s) => printed(e, s, ask, shape).big)) misfit.push(x.name); else { split.push([x.name, `${cut.shapes.length} pieces, ${cut.pins} pins`]); if (cut.bare) bare.push(x.name); } } catch { /* a shape too odd to slice is left out */ } });
  if (thin.mm < 1e8) out.push(finding({ id: "thin", name: "Thinnest wall", value: thin.mm, limit: 0.8, unit: "mm", better: "more", says: thin.mm < 0.8 ? `${thin.name} has a wall ${thin.mm.toFixed(1)} mm thick. A 0.4 mm nozzle needs two passes, 0.8 mm, or it comes out weak.` : `The thinnest wall is ${thin.mm.toFixed(1)} mm, on the ${thin.name.toLowerCase()}. Two passes of a 0.4 mm nozzle need 0.8.`, how: "Rays through every face of every printed part" }));
  const bed = `${BED.w} × ${BED.w} mm bed`, n = split.length; out.push(finding({ id: "bed", name: "Fits a usual printer", value: all.length - misfit.length, limit: Math.max(1, all.length), unit: "parts", better: "more", says: misfit.length ? `${misfit.slice(0, 3).join(", ")} can't be cut into pieces that fit a ${bed}. Make ${misfit.length > 1 ? "them" : "it"} smaller, or use a bigger printer.` : n ? `${n === 1 ? `${split[0][0]} is` : `${n} of the ${all.length} printed parts are`} bigger than a ${bed}, so the files come in pieces that do fit, with holes for pins of filament where they join. Glue them.${bare.length ? ` ${bare[0]} is too thin for a pin at one joint: glue a strip across the inside.` : ""}` : `${all.length === 1 ? "The one printed part fits" : all.length === 2 ? "Both printed parts fit" : `All ${all.length} printed parts fit`} a ${bed}.`, how: "Each part turned the way it prints best, and cut up only if it's still too big", ...(n ? { sums: split } : {}), ...(prop.cm3 > 1 ? { limits: `The ${prop.name.toLowerCase()} needs the most support, about ${Math.round(prop.cm3)} cm³ of it.` } : {}) }));
  return out;
}

// ---- a wind tunnel ----
/** Every part of a machine as one grid of little cubes, nose into the wind. */
export function solids(e: Engine, b: Built, keep: (type: string) => boolean, along: number): Cubes & { frontal: number } {
  const picked = b.m.items.map((x, i) => ({ x, i })).filter(({ x, i }) => keep(x.type) && b.bulk[i].hi.some((v, k) => v - b.bulk[i].lo[k] > 14)), tris = picked.map(({ x, i }) => { const L = b.rest[x.link], m = euler(x.turn); return b.shapes[i].filter((_, n) => x.bits[n].shine !== "glow").map((s) => { const p = new Float32Array(s.positions.length); for (let q = 0; q < p.length; q += 3) { const v = [s.positions[q], s.positions[q + 1], s.positions[q + 2]], u = [0, 1, 2].map((r) => x.at[r] + m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2]), g = [0, 1, 2].map((r) => L.at[r] + L.turn[r * 3] * u[0] + L.turn[r * 3 + 1] * u[1] + L.turn[r * 3 + 2] * u[2]); p[q] = -g[0]; p[q + 1] = -g[1]; p[q + 2] = g[2]; } return { positions: p, triangles: s.triangles }; }); }).flat();
  const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (const t of tris) for (let q = 0; q < t.positions.length; q += 3) for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], t.positions[q + r]); hi[r] = Math.max(hi[r], t.positions[q + r]); }
  const size = hi.map((v, i) => v - lo[i]), h = Math.max(size[0] / along, size[1] / 70, size[2] / 60), body = size.map((v) => Math.ceil(v / h) + 1), pad = [Math.ceil(body[0] * 0.45 + 8), Math.ceil(Math.max(body[1], body[2]) * 1.1 + 6), Math.ceil(Math.max(body[1], body[2]) * 1.1 + 6)], n: Vec = [body[0] + pad[0] * 3, body[1] + pad[1] * 2, body[2] + pad[2] * 2], on = new Uint8Array(n[0] * n[1] * n[2]);
  for (const t of tris) { let c: Cubes; try { c = e.cubes(t, h); } catch { continue; } const o = [0, 1, 2].map((r) => Math.round((c.lo[r] - lo[r]) / h) + pad[r]); for (let z = 0; z < c.n[2]; z++) for (let y = 0; y < c.n[1]; y++) for (let x = 0; x < c.n[0]; x++) if (c.on[x + c.n[0] * (y + c.n[1] * z)]) { const X = x + o[0], Y = y + o[1], Z = z + o[2]; if (X >= 0 && Y >= 0 && Z >= 0 && X < n[0] && Y < n[1] && Z < n[2]) on[X + n[0] * (Y + n[1] * Z)] = 1; } }
  let frontal = 0, count = 0; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) { let any = false; for (let x = 0; x < n[0]; x++) if (on[x + n[0] * (y + n[1] * z)]) { any = true; count++; } if (any) frontal++; } return { n, h, lo: [lo[0] - pad[0] * h, lo[1] - pad[1] * h, lo[2] - pad[2] * h], count, on, frontal };
}
const BODY = /fuselage|canopy|hatch|cowl|nose-?cone|hull|skin|body/;
function air(e: Engine, b: Built, t: Test & { kind: "tunnel" }, tell: Tell): Result {
  const some = b.m.items.some((x) => BODY.test(x.type)), c = solids(e, b, (type) => (some ? BODY.test(type) : true), 80), tun = new Tunnel(e, c, 0.08, 2e-5, 0.12);
  try {
    const { drag, lift, shake, ...r } = blow((n) => tun.run(n, c.frontal), Math.ceil(c.n[0] / 0.08), { tell: (x) => tell(x, x < 0.4 ? "The wind is settling" : "Measuring") });
    const area = (c.frontal * c.h * c.h) / 1e6, q = 0.5 * 1.225 * t.speed ** 2, N = drag * q * area, wind = tun.wind(1), [nx, ny, nz] = [tun.n[0], c.n[1], c.n[2]], y = Math.floor(ny / 2), data = new Float32Array(nx * nz), hole = new Uint8Array(nx * nz), flow = new Float32Array(nx * nz * 2); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = (x + nx * (y + ny * z)) * 3, j = x + nx * z; data[j] = Math.hypot(wind[i], wind[i + 1], wind[i + 2]) * t.speed; flow[j * 2] = wind[i]; flow[j * 2 + 1] = wind[i + 2]; hole[j] = x < c.n[0] && c.on[x + c.n[0] * (y + c.n[1] * z)] ? 1 : 0; }
    const newtons = (k: number) => { const v = k * q * area; return v < 1 ? v.toFixed(2) : v.toFixed(1); }, moved = `${(r.drift * 100).toFixed(1)}%`, trips = `${r.trips.toFixed(1)} trips of the wind through the tunnel`, limit = t.allow ?? N * 1.5, f = finding({ id: `air-${t.id}`, name: t.name, value: N, limit, unit: "N", better: "less", says: `${some ? "The body" : "It"} drags ${N < 1 ? N.toFixed(2) : N.toFixed(1)} N at ${Math.round(t.speed * 3.6)} km/h.${t.allow ? (N <= t.allow ? ` The flying sums allow ${t.allow.toFixed(1)}.` : ` The flying sums allow only ${t.allow.toFixed(1)}${N <= t.allow * 1.15 ? ". This tunnel reads round shapes about 15% high, so that may be all it is" : ", so it will be slower than they say"}.`) : ""}${r.settled ? "" : ` It never quite settled: it was still running between ${newtons(r.low)} and ${newtons(r.high)} N, and this is the average.`}`, how: `A wind tunnel made of ${(nx * ny * nz).toLocaleString("en-GB")} cubes of ${c.h.toFixed(1)} mm`, sums: [["Drag number", drag.toFixed(2)], ["Seen from the front", `${(area * 1e4).toFixed(0)} cm²`], ["Lift", `${(lift * q * area).toFixed(2)} N`], ["Settled", r.settled ? `to within ${moved} after ${trips}` : `no, it still moved ${moved} after ${trips}`], ["Pushed about sideways", `up to ${newtons(shake)} N most of the time, as it sheds swirls`]], limits: "Round shapes read about 15% high in this tunnel, square ones about 2% low. Wings are worked out another way." });
    return { findings: [f], sheet: { w: nx, h: nz, data, hole, flow, lo: 0, hi: t.speed * 1.4, unit: "m/s", name: "Air speed through the middle, from the side", size: [nx * c.h, nz * c.h], place: { at: [-(c.lo[0] + (nx * c.h) / 2), -(c.lo[1] + (y + 0.5) * c.h), c.lo[2] + (nz * c.h) / 2], flip: true } } };
  } finally { tun.free(); }
}
