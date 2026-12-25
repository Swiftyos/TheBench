// Runs the load cases a design carries with it: frames of bars and tubes, solid parts as little cubes, and shakes that must not line up.
import type { Shape } from "../geometry";
import { asked, LINE, madeWith, plasticIn, pairOf, type Inside } from "../machine/inside";
import type { Built, Item, Test } from "../machine/model";
import { printed } from "../machine/papers/bed";
import { STUFF } from "../machine/stuff";
import type { Engine, Room, Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";
import { bondOf, cubed, laid, madeOf, okFor, pressed, type Cubed, type Loads } from "./pressed";
import { spotOf } from "./spot";
import { angled, stands } from "./tips";

export type Block = { /** The cubes it was cut into, in the part's own frame, mm. */ cubes: Room; /** Pa at every corner of them, x first, one more each way than there are cubes. Nothing where there's no part. A print's layers are counted in. */ stress: Float32Array; item: number };
export const mpa = (pa: number) => (pa / 1e6 >= 10 ? String(Math.round(pa / 1e6)) : (pa / 1e6).toFixed(1));
const times = (m: number) => (m >= 10 ? String(Math.round(m)) : m.toFixed(1));
/** One frame test: worst stress, sag, buckling and shaking, whichever is closest to its limit. */
export function frame(e: Engine, t: Test & { kind: "frame" }): Finding {
  const a = e.frame(t.frame), tips = angled(t.frame), notes: string[] = [], worst: { m: number; says: string; v: number; lim: number; unit: string; better: "less" | "more" }[] = [], sums: [string, string][] = [["Bars and tubes", String(t.frame.members.length)], ["Weight of the frame", `${(a.kg * 1000).toFixed(0)} g`]];
  a.cases.forEach((c, i) => {
    let m = 1e9, pa = 0, ok = 1; c.stress.forEach((s, j) => { const lim = t.ok[a.members[j].from] ?? t.ok[0], q = Number.isFinite(s) ? lim / Math.max(1, Math.abs(s)) : 0; if (q < m) { m = q; pa = Math.abs(s); ok = lim; } }); const name = t.cases[i] ?? `Case ${i + 1}`; worst.push({ m, v: pa / 1e6, lim: ok / 1e6, unit: "MPa", better: "less", says: `${name}: ${mpa(pa)} MPa where it may have ${mpa(ok)}, so ${times(m)} times stronger than it has to be.` }); sums.push([`${name}, hardest worked`, `${mpa(pa)} of ${mpa(ok)} MPa`]);
    let far = 0; for (let n = 0; n < a.nodes.length; n++) far = Math.max(far, Math.hypot(c.move[n * 6], c.move[n * 6 + 1], c.move[n * 6 + 2]) * 1000); sums.push([`${name}, bends by`, `${far.toFixed(1)} mm`]); if (t.sag) worst.push({ m: t.sag / Math.max(1e-6, far), v: far, lim: t.sag, unit: "mm", better: "less", says: `${name}: it bends ${far.toFixed(1)} mm and may bend ${t.sag.toFixed(1)}.` });
    if (c.buckle > 0 && c.buckle < 1e6) { const most = stands(t.frame, c.buckle); sums.push([`${name}, would buckle at`, `${times(most)} times the load`]); worst.push({ m: most / 2, v: most, lim: 2, unit: "times the load", better: "more", says: `${name}: it would buckle at ${times(most)} times this load. Two is the least to accept.` }); }
  });
  if (t.shakes?.length && a.modes.length) for (const s of t.shakes) { const near = a.modes.reduce((p, q) => (Math.abs(q.hz - s.hz) < Math.abs(p.hz - s.hz) ? q : p)), gap = Math.abs(near.hz - s.hz) / s.hz; sums.push([`Rings at ${Math.round(near.hz)} Hz`, `${s.from} shake it at ${Math.round(s.hz)} Hz`]); worst.push({ m: gap / 0.2, v: gap * 100, lim: 20, unit: "%", better: "more", says: gap < 0.2 ? `It rings at ${Math.round(near.hz)} Hz, too close to ${s.from} at ${Math.round(s.hz)} Hz. It would hum and shake.` : `It rings at ${Math.round(near.hz)} Hz, clear of ${s.from} at ${Math.round(s.hz)} Hz.` }); }
  else if (a.modes.length) sums.push(["Rings at", `${Math.round(a.modes[0].hz)} Hz`]);
  if (a.unheard) sums.push(["Rings at", a.unheard]);
  if (tips && a.cases.some((c) => c.buckle > 0 && c.buckle < 1e6)) notes.push("Bars that meet at an angle can roll over sideways sooner than this sum says, so we've taken about a third off how much it stands before it buckles. In one test a frame gave way at two thirds of the plain figure.");
  if (a.modes.some((m) => m.soft > 0.01)) notes.push("If its corners are only welded tube, with no plate inside, it may ring lower than this.");
  const w = worst.reduce((p, q) => (q.m < p.m ? q : p)); return finding({ id: `strength-${t.id}`, name: t.name, value: w.v, limit: w.lim, unit: w.unit, better: w.better, says: w.says, how: `${t.says}. Beam finite elements, ${t.frame.members.reduce((n, m) => n + (m.pieces ?? 4), 0)} of them`, sums, limits: ["Joints are taken as firm. Bolts, glue and dents aren't in this one.", ...notes].join(" ") });
}
/** Shapes that have been cut into cubes, for as many loads as they get. */
const cut = new WeakMap<Shape, Map<string, Cubed>>();
const cubes = (e: Engine, s: Shape, inside: Inside | null, most: number, want?: number): Cubed => { let m = cut.get(s); if (!m) cut.set(s, (m = new Map())); const k = JSON.stringify([inside && [inside.skin, inside.fill], most, want]), had = m.get(k); if (had) return had; /* The cubes of one part are plenty to keep. */ if (m.size > 3) m.clear(); const c = cubed(e, s, inside, most, want); m.set(k, c); return c; };
/** Which way up a part prints, as its drawing says. Its layers lie across this. */
export const upOf = (e: Engine, x: Pick<Item, "how" | "note">, s: Shape): Vec => (x.how === "print" ? printed(e, s, asked(x.note)).up : [0, 0, 1]);
/** How many cubes for a quick look, and for one that gets drawn. */
const QUICK = 3e4, FULL = 1.6e5;
/** Ways to print it stronger, lightest first. */
const STRONGER: [number, number][] = [[4, 0.35], [4, 0.5], [5, 0.5], [5, 0.6], [6, 0.6], [6, 0.8], [6, 1]];
export type Way = Loads & { sag?: number; rare?: boolean };
/** How many times better than it has to be, for strength and for how far it bends. */
const spareOf = (ok: number, r: { worst: number; far: number }, sag?: number) => Math.min(ok / Math.max(1, r.worst), sag ? sag / Math.max(1e-6, r.far * 1000) : 1e9);
/** The lightest way to print a part so it carries all its loads with a bit over, or the best there is if that only just does. Nothing if plastic alone won't do it. `now` is how many times stronger than it has to be it is already, from a careful look. */
export function sturdier(e: Engine, x: Item, s: Shape, ways: Way[], now: number, over = 1.15): { walls: number; fill: number; margin: number; /** More plastic in each one. */ grams: number } | null {
  const had = madeOf(x); if (!had || !x.mat || had.fill >= 0.995 || !ways.length) return null; const mat = x.mat, { rho } = STUFF[mat], bond = bondOf(mat), up = upOf(e, x, s), { volume, area } = e.bulk(s);
  const left = (y: Inside) => Math.min(...pressed(e, cubes(e, s, y, QUICK), mat, ways, (p, wrong, k) => (wrong ? 0 : spareOf(okFor(mat, ways[k].rare), p.across(bond, spotOf(mat), up), ways[k].sag)))), base = left(had); if (!base) return null; let best: ReturnType<typeof sturdier> = null;
  for (const [walls, fill] of STRONGER) { const y = { walls, skin: walls * LINE, fill }; if (y.skin < had.skin - 0.01 || fill < had.fill - 0.01 || (y.skin < had.skin + 0.01 && fill < had.fill + 0.01)) continue; const m = (now * left(y)) / base; if (m < 1.02 || m <= (best?.margin ?? 0)) continue; best = { walls, fill, margin: m, grams: Math.max(1, Math.round((plasticIn(y, volume, area) - plasticIn(had, volume, area)) * rho * 1e-6)) }; if (m >= over) break; }
  return best;
}
/** The printed parts that have tests, a kind at a time: all their loads, and how many times stronger than it has to be the worst of them leaves it. */
export function tested(e: Engine, b: Built): { kind: string; item: Item; shape: Shape; ways: Way[]; margin: number }[] {
  const by = new Map<string, { kind: string; item: Item; shape: Shape; ways: Way[]; margin: number }>(); for (const t of b.m.tests) { if (t.kind !== "block") continue; const i = b.m.items.findIndex((x) => x.key === t.item), item = b.m.items[i]; if (!item?.mat || item.how !== "print") continue; const kind = pairOf(item.type), g = by.get(kind) ?? { kind, item, shape: b.shapes[i][0], ways: [], margin: 1e9 }; try { g.margin = Math.min(g.margin, part(e, b, t, true).margin); g.ways.push({ held: t.held, push: t.push, sag: t.sag, rare: t.rare }); by.set(kind, g); } catch { /* It says so where it's shown. */ } } return [...by.values()];
}
/** The change that would make a printed part strong enough, for a finding to carry. */
export function firmly(e: Engine, x: Item, s: Shape, ways: Way[], now: number): Finding["fixes"] {
  const f = sturdier(e, x, s, ways, now), had = madeOf(x); if (!f || !had) return undefined; const { walls, fill, margin: m, grams } = f;
  return [{ says: `Print it ${fill === 1 ? "solid" : `with ${madeWith({ walls, skin: walls * LINE, fill })}`}. That makes it ${times(m)} times stronger than it has to be, and it looks the same.`, margin: m, change: { print: pairOf(x.type), part: x.name.split(",")[0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), walls, fill, was: madeWith(had), grams } }];
}
/** Two numbers side by side, with enough figures to tell which is bigger. */
export const sideBySide = (a: number, b: number): [string, string] => (mpa(a) === mpa(b) && a !== b ? [(a / 1e6).toFixed(1), (b / 1e6).toFixed(1)] : [mpa(a), mpa(b)]);
/** One solid part as it's really made, cut into cubes and loaded. The colours on screen come from `block`. `quick` takes a rough look first, and a careful one if it's anywhere near its limit. `pa` is what its hardest-worked spot feels, and `layers` says it's the pull between them. */
export function part(e: Engine, b: Built, t: Test & { kind: "block" }, quick = false): Finding & { block?: Block; pa?: number; layers?: boolean } {
  const i = b.m.items.findIndex((x) => x.key === t.item), item = b.m.items[i], base = { id: `strength-${t.id}`, name: t.name, better: "less" as const, ...(item?.piece ? { piece: item.piece } : {}) }; if (!item?.mat) return finding({ ...base, value: 1, limit: 0, unit: "", says: "There is no such part to test.", how: t.says });
  const s = b.shapes[i][0], mat = item.mat, stuff = STUFF[mat], ok = okFor(mat, t.rare), once = t.rare ? " for something that hardly ever happens" : "", inside = madeOf(item), bond = inside ? bondOf(mat) : 1, up = upOf(e, item, s), job: Loads = { held: t.held, push: t.push };
  const { volume, area } = e.bulk(s), want = Math.min((2 * volume) / area / 5, t.h / 2), look = (most: number, draw = false) => { const c = cubes(e, s, inside, most, want), [r] = pressed(e, c, mat, [job], (p, wrong) => { if (wrong) throw new Error(wrong); return { ...p.across(bond, spotOf(mat), up), paint: draw ? p.paint(bond, up) : undefined }; }, quick ? 1e-4 : 1e-5, 400); return { ...r, c }; };
  const left = (r: { worst: number; far: number }) => spareOf(ok, r, t.sag); let r = look(quick ? QUICK : FULL, !quick); if (quick && left(r) > 0.75 && left(r) < 1.35) r = look(FULL);
  const pa = r.worst, bend = r.far * 1000, strong = ok / Math.max(1, pa), weak = strong <= (t.sag ? t.sag / Math.max(1e-6, bend) : 1e9), made = inside && madeWith(inside), as = made ? ` ${made === "solid" ? "printed solid" : `printed with ${made}`}` : "", [is, may] = sideBySide(pa, ok);
  // Too weak as it's printed: more walls and more filling cost a few grams and change nothing about how it looks. It has to do for every other load on the same kind of part too.
  const kin = !quick && inside && left(r) < 1 ? tested(e, b).find((g) => g.kind === pairOf(item.type)) : undefined, fixes = kin && firmly(e, item, s, kin.ways, Math.min(kin.margin, left(r)));
  return { ...finding({ ...base, value: weak ? pa / 1e6 : bend, limit: weak ? ok / 1e6 : t.sag!, unit: weak ? "MPa" : "mm", says: weak ? `${is} MPa at its hardest-worked spot${as ? `,${as}` : ""}. ${stuff.name} may have ${may}${once}, so ${strong >= 1 ? `it's ${times(strong)} times stronger than it has to be` : `it would have to be ${times(Math.max(1.1, 1 / strong))} times stronger`}.` : `It bends ${bend.toFixed(1)} mm and may bend ${t.sag!.toFixed(1)}.`, how: `${t.says}. ${r.c.count.toLocaleString("en-GB")} cubes of ${r.c.r.h.toFixed(1)} mm`,
    sums: [["Material", stuff.name], ...(made ? ([["Printed", `${made === "solid" ? "solid" : `with ${made}`}, ${laid(up)}`]] as [string, string][]) : []), ["Stress it may carry", `${may} MPa${t.rare ? ", a third more than every day" : ""}`], ["Hardest-worked spot", `${is} MPa${r.layers ? ", from the pull between its layers" : ""}`], ["Bends by", `${bend.toFixed(2)} mm`]], ...(fixes ? { fixes } : {}),
    limits: inside ? `Counts its walls, its infill and the way its layers lie. They hold on to each other with ${bond === 0.5 ? "half" : `${Math.round(bond * 100)}% of`} the strength of the plastic itself. Real prints vary, so try one before you trust it.` : "Treated as one solid piece." }), pa, layers: r.layers, ...(r.paint ? { block: { cubes: r.c.r, stress: r.paint, item: i } } : {}) };
}
/** Every quick strength job in a design. Air and heat take longer and are run when asked for. */
export const strength = (e: Engine, b: Built, solid = true): (Finding & { block?: Block })[] => b.m.tests.flatMap((t) => { try { return t.kind === "frame" ? [frame(e, t)] : t.kind === "block" && solid ? [part(e, b, t, true)] : []; } catch (x) { return [finding({ id: `strength-${t.id}`, name: t.name, value: 1, limit: 0, unit: "", better: "less", says: `This one couldn't be worked out. ${x instanceof Error ? x.message : x}`, how: t.says })]; } });
