// The studies a design can be put through: one list, whatever the machine. Each says in plain words what it tells you.
import { areaOf, BLOWN, carries, FILM, OUT, STILL } from "../lab/heat";
import { checkBoard } from "../lab/board";
import { jointsOf, loopsOf } from "../lab/control";
import { frame as frameTest, part, type Block } from "../lab/strength";
import { finding, type Finding } from "../lab/finding";
import { life } from "../lab/life";
import { clashes, recorded } from "../lab/clash";
import { faultTree, fmea, hazards, outing, trees } from "../lab/risk";
import { fits } from "../lab/stack";
import { BED, cutUp, printed } from "../machine/papers/bed";
import { read } from "../machine/papers/read";
import { Sim } from "../machine/play";
import type { Built, Test } from "../machine/model";
import type { Kernel } from "../geometry";
import { euler, Tunnel, type Cubes, type Engine, type Vec } from "../sim/engine";

export type Group = "strength" | "air" | "heat" | "making" | "life" | "power" | "control" | "risk";
export type Study = { id: string; group: Group; name: string; says: string; /** Rough seconds. */ takes: number; /** Things to do before or while building it, not something that gives way. */ advice?: boolean };
/** A picture through the middle of something: rows of numbers, lowest row first. `hole` marks cells that are solid. */
export type Sheet = { w: number; h: number; data: Float32Array; hole?: Uint8Array; lo: number; hi: number; unit: string; name: string; size: [number, number]; flow?: Float32Array; /** Where the sheet's middle sits, in the machine's own frame, mm. `flip` when the wind comes from the front. */ place?: { at: Vec; flip?: boolean } };
export type Plot = { name: string; x: string; y: string; lines: { name: string; pts: [number, number][] }[] };
export type Result = { findings: Finding[]; /** Colours for one part. */ block?: Block; sheet?: Sheet; plots?: Plot[] };
export type Tell = (share: number, says: string) => void;

export function studies(b: Built): Study[] {
  const out: Study[] = b.m.tests.map((t): Study => ({ id: t.id, group: t.kind === "tunnel" ? "air" : t.kind === "warm" ? "heat" : "strength", name: t.name, says: t.says, takes: t.kind === "frame" ? 0.1 : t.kind === "block" ? 2 : t.kind === "warm" ? 2 : 25 }));
  if (b.m.items.some((i) => i.how === "print")) out.push({ id: "making", group: "making", name: "Printing it", says: "Which way up each part prints best, thin walls, and what's too big for the bed", takes: 4 });
  if (!b.m.only && b.m.items.some((i) => i.how !== "buy" && !i.own)) out.push({ id: "fit", group: "making", name: "Going together", says: "Tries every screw, bearing, tube, servo and board in the hole drawn for it, with the errors a home printer or saw really makes", takes: 1 });
  if (!b.m.only && b.m.links.some((l) => l.parent >= 0 && l.joint !== "fixed" && l.joint !== "free")) out.push({ id: "room", group: "making", name: "Room to move", says: "Swings every joint through its whole travel, then follows every part through a run of its own job, to find anything that hits", takes: 4 });
  if (b.m.tests.some(wears)) out.push({ id: "wear", group: "life", name: "Wearing out", says: "Does its own job while its loads are recorded, then adds up the harm each one does over five years", takes: 5 });
  if (b.m.comps.length) out.push({ id: "wiring", group: "power", name: "The wiring", says: "Works out every supply, wire and signal with the whole machine flat out, then jammed", takes: 0.2 });
  if (jointsOf(b).length) out.push({ id: "steady", group: "control", name: "Holding steady", says: "Plays every motor and its control program through a sudden move, to see if it overshoots, hums or runs short of push", takes: 0.2 });
  if (!b.m.only) out.push({ id: "wrong", group: "risk", name: "What could go wrong", says: "Goes through what each part can do to let you down, how bad it would be, how often, and whether you'd notice in time", takes: 0.5, advice: true }, { id: "harm", group: "risk", name: "What could hurt somebody", says: "The ways it could hurt a person, how likely each one is, and what makes it safer", takes: 0.2, advice: true }, { id: "lasts", group: "risk", name: "How often it breaks down", says: "Adds up how often parts like these fail, for the chance of getting through a day out", takes: 0.2, advice: true }); return out;
}
export function study(e: Engine, b: Built, id: string, tell: Tell = () => {}, kernel?: Kernel): Result {
  if (id === "making") return { findings: printing(e, b, tell, kernel) }; if (id === "wear") return { findings: wear(e, b, tell) };
  if (id === "wiring") return { findings: checkBoard(b.m.comps as never, { awg: b.m.wiring?.awg }) }; if (id === "steady") return { findings: loopsOf(b) };
  if (id === "fit") return { findings: gathered(fits(b), "Everything else goes together", (n) => `${n === 1 ? "The one kind of joint in it goes" : `All ${n} kinds of joint in it go`} together`) }; if (id === "room") { if (!kernel) return { findings: [] }; tell(0.1, "Doing its job, with every part followed"); const poses = recorded(e, b); tell(0.6, "Swinging every joint"); return { findings: clashes(kernel, b, poses) }; }
  if (id === "wrong") return { findings: gathered(fmea(b), "The rest could wait", () => "Nothing in it is likely to let you down badly without you noticing") }; if (id === "harm") return { findings: gathered(hazards(b), "The rest is as safe as it needs to be", () => "Nothing in it is likely to hurt anybody") }; if (id === "lasts") return { findings: [outing(b), ...trees(b).map((t) => faultTree(t.tree, t))] };
  const t = b.m.tests.find((x) => x.id === id); if (!t) return { findings: [] };
  if (t.kind === "frame") return { findings: [frameTest(e, t)] }; if (t.kind === "block") { const { block, ...f } = part(e, b, t); return { findings: [f], block }; } return t.kind === "warm" ? warm(e, t) : air(e, b, t, tell);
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
    let mpa = 0, mat = t.mat; if (t.kind === "frame") { const a = e.frame({ ...t.frame, cases: [t.frame.cases[0]], modes: 0 }); mpa = Math.max(...a.cases[0].stress.map(Math.abs)) / 1e6; } else { const r = part(e, b, t).block; if (!r) return []; const all = [...r.stress].filter((x) => x > 0).sort((p, q) => p - q); mpa = (all[Math.floor(all.length * 0.995)] ?? 0) / 1e6; mat ??= b.m.items.find((x) => x.key === t.item)?.mat; }
    if (!mat || !(mpa > 0)) return []; const f = life(rec[k], { mat, dt, per: mpa, hours: 1, years: 5, name: t.name }), most = Math.max(...rec[k]);
    const yrs = f.n.years; return [{ ...f, id: `wear-${t.id}`, name: t.name, ...(f.ok ? { says: `${yrs >= 50 ? "It shouldn't wear out" : `It should last about ${yrs >= 10 ? Math.round(yrs) : yrs.toFixed(1)} years`}, used for an hour a day. The hardest moment was ${Math.round(most * 100)}% of the load it was tested with.` } : {}), how: `${Math.round(rec[k].length * dt)} seconds of doing its job, recorded and counted. An hour of that a day`, sums: f.sums }]; } catch (x) { return [finding({ id: `wear-${t.id}`, name: t.name, value: 1, limit: 0, unit: "", better: "less", says: `This one couldn't be worked out: ${x instanceof Error ? x.message : x}`, how: "Recorded loads" })]; } });
}

// ---- printing ----
/** Turns every printed part the way it prints best, and cuts up the ones that are too big, exactly as the drawings and files do. */
function printing(e: Engine, b: Built, tell: Tell, kernel?: Kernel): Finding[] {
  const seen = new Set<string>(), all = b.m.items.map((x, i) => ({ x, i })).filter(({ x }) => x.how === "print" && !seen.has(x.type) && seen.add(x.type)), out: Finding[] = [], split: [string, string][] = [], misfit: string[] = [], bare: string[] = []; let thin = { mm: 1e9, name: "" }, prop = { cm3: 0, name: "" };
  all.forEach(({ x, i }, n) => { tell(n / all.length, x.name); const shape = b.shapes[i][0]; if (shape.triangles.length > 240000) return;
    try { const t = e.thinnest(shape, 40); if (t.mm > 0.05 && t.mm < thin.mm) thin = { mm: t.mm, name: x.name }; const w = printed(e, shape); if (w.prop / 1000 > prop.cm3) prop = { cm3: w.prop / 1000, name: x.name }; if (!w.big || !kernel) return;
      const cut = cutUp(kernel, shape, read(x.bits[0].s, shape).list, w.up); if (cut.shapes.length < 2 || cut.shapes.some((s) => printed(e, s).big)) misfit.push(x.name); else { split.push([x.name, `${cut.shapes.length} pieces, ${cut.pins} pins`]); if (cut.bare) bare.push(x.name); } } catch { /* a shape too odd to slice is left out */ } });
  if (thin.mm < 1e8) out.push(finding({ id: "thin", name: "Thinnest wall", value: thin.mm, limit: 0.8, unit: "mm", better: "more", says: thin.mm < 0.8 ? `${thin.name} has a wall ${thin.mm.toFixed(1)} mm thick. A 0.4 mm nozzle needs two passes, 0.8 mm, or it comes out weak.` : `The thinnest wall is ${thin.mm.toFixed(1)} mm, on the ${thin.name.toLowerCase()}. Two passes of a 0.4 mm nozzle need 0.8.`, how: "Rays through every face of every printed part" }));
  const bed = `${BED.w} × ${BED.w} mm bed`, n = split.length; out.push(finding({ id: "bed", name: "Fits a usual printer", value: all.length - misfit.length, limit: Math.max(1, all.length), unit: "parts", better: "more", says: misfit.length ? `${misfit.slice(0, 3).join(", ")} can't be cut into pieces that fit a ${bed}. Make ${misfit.length > 1 ? "them" : "it"} smaller, or use a bigger printer.` : n ? `${n === 1 ? `${split[0][0]} is` : `${n} of the ${all.length} printed parts are`} bigger than a ${bed}, so the files come in pieces that do fit, with holes for pins of filament where they join. Glue them.${bare.length ? ` ${bare[0]} is too thin for a pin at one joint: glue a strip across the inside.` : ""}` : `All ${all.length} printed parts fit a ${bed}.`, how: "Each part turned the way it prints best, and cut up only if it's still too big", ...(n ? { sums: split } : {}), ...(prop.cm3 > 1 ? { limits: `The ${prop.name.toLowerCase()} needs the most support, about ${Math.round(prop.cm3)} cm³ of it.` } : {}) }));
  return out;
}

// ---- heat in a closed case ----
const ROOM = 25;
function warm(e: Engine, t: Test & { kind: "warm" }): Result {
  const S = t.size, h = Math.max(2, Math.cbrt((S[0] * S[1] * S[2]) / 50000)), n = S.map((v) => Math.max(5, Math.round(v / h))) as Vec, at = (x: number, y: number, z: number) => x + n[0] * (y + n[1] * z), total = n[0] * n[1] * n[2], k = new Float64Array(total), w = new Float64Array(total), sink = new Float64Array(total), skin = t.skin ?? 1, step = [1, -1, n[0], -n[0], n[0] * n[1], -n[0] * n[1]];
  // The wall, then a film of slow air inside it, then air that stirs itself. The shape's own skin is smaller than the box's, so each square passes that much less.
  const wall = (skin * h) / 1000 / (t.wall ?? 0.012), film = (FILM * skin * h) / 1000, AIR = 1.5; let air = 0;
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) { const d = Math.min(x, y, z, n[0] - 1 - x, n[1] - 1 - y, n[2] - 1 - z); k[at(x, y, z)] = d === 0 ? wall : d === 1 ? film : AIR; if (d) air++; }
  const cells = t.watts.map((s) => { const lo = s.at.map((v, i) => Math.min(n[i] - 2, Math.max(1, Math.floor((v - s.size[i] / 2 + (i < 2 ? S[i] / 2 : 0)) / h)))), hi = s.at.map((v, i) => Math.min(n[i] - 1, Math.max(lo[i] + 1, Math.ceil((v + s.size[i] / 2 + (i < 2 ? S[i] / 2 : 0)) / h)))), out: number[] = []; for (let z = lo[2]; z < hi[2]; z++) for (let y = lo[1]; y < hi[1]; y++) for (let x = lo[0]; x < hi[0]; x++) out.push(at(x, y, z)); return out; }), solid = new Uint8Array(total); for (const c of cells.flat()) solid[c] = 1;
  // Round each board, a film of its own. The cubes make it a little bigger than it is, so the film passes that much less.
  cells.forEach((list, i) => { const s = t.watts[i], round = list.flatMap((c) => step.map((d) => c + d)).filter((c) => !solid[c] && k[c] !== wall), seen = (round.length * h * h) / 1e6, by = ((t.blown ? BLOWN : STILL) * Math.min(3, (s.area ?? areaOf(s.size)) / Math.max(1e-9, seen)) * h) / 1000; for (const c of round) k[c] = k[c] === AIR ? by : Math.min(k[c], by) === by ? by : k[c]; for (const c of list) { k[c] = 3; w[c] += s.w / list.length; } });
  const carried = carries(t.vent, t.blown); if (carried) for (let c = 0; c < total; c++) if (k[c] !== wall && !solid[c]) sink[c] = carried / Math.max(1, air - cells.flat().length);
  const rise = e.warm(n, h / 1000, OUT * skin, k, w, sink), hot = t.watts.map((s, i) => ({ s, c: ROOM + Math.max(...cells[i].map((c) => rise[c])) })), worst = hot.reduce((p, q) => ((q.c - ROOM) / (q.s.max - ROOM) > (p.c - ROOM) / (p.s.max - ROOM) ? q : p)), y = Math.min(n[1] - 1, Math.max(0, Math.round((worst.s.at[1] + S[1] / 2) / h))), data = new Float32Array(n[0] * n[2]); for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) data[x + n[0] * z] = ROOM + rise[at(x, y, z)];
  let mean = 0, count = 0; for (let c = 0; c < total; c++) if (k[c] === AIR) { mean += rise[c]; count++; } const inside = ROOM + (count ? mean / count : t.rise);
  const f = finding({ id: `heat-${t.id}`, name: t.name, value: worst.c, limit: worst.s.max, unit: "°C", better: "less", says: worst.c > worst.s.max ? `The ${worst.s.name} would settle at ${Math.round(worst.c)} °C and shouldn't pass ${worst.s.max}. ${t.blown ? "Use a bigger case or a stronger fan." : "It needs a small fan, or a bigger case."}` : `The hottest thing inside is the ${worst.s.name}, at ${Math.round(worst.c)} °C. It can take ${worst.s.max}.`, how: `${t.says}. Heat worked out in ${total.toLocaleString("en-GB")} cubes of ${h.toFixed(1)} mm, in a ${ROOM} °C room. The walls pass what makers of closed plastic boxes publish, 3.5 W a square metre for each degree`, sums: [["Air inside", `${Math.round(inside)} °C`], ...(t.vent ? [["Fresh air", `${t.vent.toFixed(2)} litres a second, ${t.blown ? "from the fan" : "drawn up by its own warmth"}`] as [string, string]] : []), ...hot.map(({ s, c }): [string, string] => [s.name, `${s.w.toFixed(s.w < 0.95 ? 2 : 1)} W, settles at ${Math.round(c)} °C`])], limits: "Sun on the case and heat soaking in from motors outside it aren't counted. On a 35 °C day add 10 to everything." });
  return { findings: [{ ...f, margin: (worst.s.max - ROOM) / Math.max(0.1, worst.c - ROOM), ok: worst.c <= worst.s.max }], sheet: { w: n[0], h: n[2], data, lo: ROOM, hi: Math.max(...data), unit: "°C", name: "Through the hottest part, from the side", size: [S[0], S[2]] } };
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
    // Two trips through the tunnel to settle, then average over the next one.
    const trip = Math.ceil(c.n[0] / 0.08), settle = Math.round(trip * 1.3), read = Math.round(trip * 0.6), pieces = 20; for (let i = 0; i < pieces; i++) { tell((i / pieces) * 0.68, "The wind is settling"); tun.run(Math.ceil(settle / pieces), c.frontal); } let drag = 0, lift = 0, shake = 0; for (let i = 0; i < 10; i++) { tell(0.68 + i * 0.032, "Measuring"); const r = tun.run(Math.ceil(read / 10), c.frontal); drag += r.drag / 10; lift += r.lift / 10; shake = Math.max(shake, r.shake); }
    const area = (c.frontal * c.h * c.h) / 1e6, q = 0.5 * 1.225 * t.speed ** 2, N = drag * q * area, wind = tun.wind(1), [nx, ny, nz] = [tun.n[0], c.n[1], c.n[2]], y = Math.floor(ny / 2), data = new Float32Array(nx * nz), hole = new Uint8Array(nx * nz), flow = new Float32Array(nx * nz * 2); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = (x + nx * (y + ny * z)) * 3, j = x + nx * z; data[j] = Math.hypot(wind[i], wind[i + 1], wind[i + 2]) * t.speed; flow[j * 2] = wind[i]; flow[j * 2 + 1] = wind[i + 2]; hole[j] = x < c.n[0] && c.on[x + c.n[0] * (y + c.n[1] * z)] ? 1 : 0; }
    const limit = t.allow ?? N * 1.5, f = finding({ id: `air-${t.id}`, name: t.name, value: N, limit, unit: "N", better: "less", says: `${some ? "The body" : "It"} drags ${N < 1 ? N.toFixed(2) : N.toFixed(1)} N at ${Math.round(t.speed * 3.6)} km/h.${t.allow ? (N <= t.allow ? ` The flying sums allow ${t.allow.toFixed(1)}.` : ` The flying sums allow only ${t.allow.toFixed(1)}, so it will be slower than they say.`) : ""}`, how: `A wind tunnel made of ${(nx * ny * nz).toLocaleString("en-GB")} cubes of ${c.h.toFixed(1)} mm`, sums: [["Drag number", drag.toFixed(2)], ["Seen from the front", `${(area * 1e4).toFixed(0)} cm²`], ["Lift", `${(lift * q * area).toFixed(2)} N`], ["Shakes by", `${Math.round((shake / Math.max(0.01, drag)) * 100)}% of the drag`]], limits: "Round shapes read about 15% high in this tunnel, square ones about 2% low. Wings are worked out another way." });
    return { findings: [f], sheet: { w: nx, h: nz, data, hole, flow, lo: 0, hi: t.speed * 1.4, unit: "m/s", name: "Air speed through the middle, from the side", size: [nx * c.h, nz * c.h], place: { at: [-(c.lo[0] + (nx * c.h) / 2), -(c.lo[1] + (y + 0.5) * c.h), c.lo[2] + (nz * c.h) / 2], flip: true } } };
  } finally { tun.free(); }
}
