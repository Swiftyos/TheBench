// For testing the core before, and without, the ways of making parts: a stand-in for them, and a design taken once round without tuning anything.
import { tools } from "./machineKit";
import { finding } from "../src/bench/lab/finding";
import { assemble } from "../src/bench/machine/model";
import { box, cut, hull, strut, type Solid } from "../src/bench/machine/solid";
import { START } from "../src/bench/materials/tools";
import { askFor, type Heard } from "../src/bench/core/asks";
import { listen, type Ear } from "../src/bench/core/cases";
import { lay, plan } from "../src/bench/core/lay";
import { HOME, rig } from "../src/bench/core/rig";
import { run } from "../src/bench/core/runs";
import { AS_DRAWN, jobsOf, offs, spare, type Now, type Worked } from "../src/bench/core/solve";
import { isNo, type Ask, type Gear, type Made, type Way, type Workshop } from "../src/bench/core/types";
import { add, cross, len, mul, sub, type Vec } from "../src/bench/sim/engine";

export const SHOP: Workshop = { tools: [...START], hour: 15 };

/** Bars between a middle and each place, all as thick as they're deep. 20 MPa and 500 kg a cubic metre, $4 a kilo and ten minutes. */
export const bars: Way = { id: "stick", name: "Square bars", can: () => true, guess: (a) => { const m = work(a); return "no" in m ? m : { total: m.cost.total, kg: m.cost.kg }; }, bid: (a) => { const m = work(a); return "no" in m ? m : [m]; }, prove: (m, a) => proof(a, Number(m.says.match(/(\d+) mm/)![1])) };
const needs = (a: Ask) => Math.max(...a.cases.map((c) => { const at = a.holds.map((h) => h.at), mid = mul(at.reduce((s, p) => add(s, p), [0, 0, 0] as Vec), 1 / at.length); return c.on.reduce((s, o) => s + (len(o.f) * len(sub(at[o.hold], mid))) / 2 + len(o.m) * 1000, 0); }));
const proof = (a: Ask, w: number) => [finding({ id: "bars", name: a.name, says: "Bent as if every push came at half its distance from the middle.", how: "A square bar's bending.", value: (6 * needs(a)) / w ** 3, limit: 20, unit: "MPa", better: "less" })];
function work(a: Ask): Made | { no: string } {
  const w = [12, 15, 18, 21].find((x) => proof(a, x)[0].ok && a.holds.every((h) => { const p = h.is as { d: number; long: number; most?: number }; return h.kind !== "pin" || p.d < 4 || x <= (p.most ?? p.long); })); if (!w) return { no: "No bar here is thick enough." }; const at = a.holds.map((h) => h.at), feet = a.holds.filter((h) => h.kind === "foot"), bar = (p: Vec, q: Vec): Solid => ({ k: "hull", of: [p, q].map((v) => box(w, w, w, v)) }) as Solid, parts: [Vec, Vec][] = [];
  if (feet.length) for (const s of [1, -1]) { const mine = a.holds.filter((h) => h.kind !== "foot" && h.at[1] * s > 0).map((h) => h.at), y = Math.min(...mine.map((p) => Math.abs(p[1]))) * s, low = feet.filter((f) => f.at[1] * s > 0).map((f): Vec => [f.at[0], y, w / 2]); for (const p of mine) for (const f of low) parts.push([p, f]); parts.push([low[0], low[1]]); if (s > 0) for (const f of low) parts.push([[f[0], -Math.max(...feet.map((x) => x.at[1])), w / 2], [f[0], Math.max(...feet.map((x) => x.at[1])), w / 2]]); }
  else { let far = 0, ends: [Vec, Vec] = [at[0], at[0]]; for (const p of at) for (const q of at) if (len(sub(p, q)) > far) { far = len(sub(p, q)); ends = [p, q]; } parts.push(ends); }
  const pins = a.holds.filter((h) => h.kind === "pin" || h.kind === "eye"), wide = (h: Ask["holds"][number]) => (h.is as { d: number }).d, one = { k: "join", of: parts.map(([p, q]) => bar(p, q)) } as Solid, faces = a.holds.filter((h) => h.kind === "face").map((h) => hull(...[0, 40].flatMap((z) => [-20, 20].flatMap((x) => [-20, 20].map((y) => box(0.02, 0.02, 0.02, add(add(h.at, mul(h.out, z)), add(mul(cross(h.up, h.out), x), mul(h.up, y))))))))), s = pins.length ? cut(one, ...faces, ...pins.map((h) => strut(add(h.at, mul(h.out, -30)), add(h.at, mul(h.out, 30)), wide(h) / 2 + (h.kind === "pin" && wide(h) < 4 ? 0 : 0.2)))) : one, kg = parts.reduce((x, [p, q]) => x + (len(sub(p, q)) + w) * w * w * 5e-7, 0), buy = kg * 4;
  return { way: "stick", says: `bars ${w} mm thick`, pieces: [{ id: a.id, name: a.name, bits: [{ s, c: "#c9a06a" }], pose: HOME, kg, price: buy, how: "stick" }], joins: [], grips: a.holds.map((h) => ({ holds: h.thing ? [h.thing] : [], parts: [], at: [], ...(h.kind === "eye" ? { how: "knot" as const, undo: "hand" as const } : h.kind === "pin" && wide(h) < 4 ? { how: "press" as const, undo: "never" as const } : { how: "rests" as const, undo: "hand" as const }) })), cost: { buy, hands: 10, machine: 0, kg, total: buy + 2.5 + kg * 1000 * a.gram }, proof: proof(a, w), steps: [], set: [], ...(feet.length ? { feet: feet.map((f) => f.at) } : {}) };
}

/** One time round: every block as its own sums make it, every part a stand-in, and every job done as drawn and with everything a bit out if asked. */
export async function once(jobs: Parameters<typeof jobsOf>[0], o: { all?: boolean; ways?: Way; dt?: number } = {}): Promise<Worked & { g: Gear }> {
  const { k, e } = await tools(), g = { k, e }, list = jobsOf(jobs), dt = o.dt ?? 1e-3; if (isNo(list)) throw new Error(list.no); const uses = plan(list, SHOP, g); if (isNo(uses)) throw new Error(uses.no); const now: Now = { uses, made: {} }, solved: Worked["design"]["solved"] = [];
  const d = lay("t", uses, { dt }), r = rig(d); if (isNo(r)) throw new Error(r.no); const b = assemble(k, e, r.m, { rough: true });
  const heard = list.map((job): Heard => { let ear!: Ear; const x = run(g, d, job, { watch: (s, q) => { ear = listen(q, s.b); return () => ear.hear(s, 0); } }); if (isNo(x)) throw new Error(x.no); return { says: job.says, from: "run", times: 100, ear }; });
  for (const member of d.members) { const ask = askFor(g, r, b, heard, member.id, { gram: 0.02, rooms: heard.map((h) => h.ear) }), made = (o.ways ?? bars).bid(ask, SHOP, g); if (isNo(made)) throw new Error(made.no); now.made[member.id] = made[0]; solved.push({ member, ask, made: made[0], tried: [] }); }
  const seen = list.flatMap((job) => (o.all ? offs(uses) : [AS_DRAWN]).map((off) => { const x = run(g, lay("t", uses, { made: now.made, dt, ...(off.slip ? { off: off.slip } : {}) }), job, off.go ? { go: off.go } : {}); if (isNo(x)) throw new Error(x.no); return { job, off, got: x.got, spare: spare(job, x.got) }; }));
  return { g, now, dt, seen, design: { wish: "t", jobs: list, shop: SHOP, picks: {}, uses, solved, rounds: [], status: { ready: false, jobs: [], cuts: [], apart: { order: [] }, open: [] } } };
}
