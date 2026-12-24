// Which materials can do a job, best first, and why. Code decides what's strong, warm or safe enough; nobody guesses.
import { STUFF, type Process } from "../machine/stuff";
import { IDS, MATERIALS, isSoft, left, type GroupId, type Material, type MaterialId } from "./index";
import { START, type ToolId } from "./tools";
import type { WayId } from "./types";
import { canMake, type Can } from "./workshop";
export type Need = {
  /** Stress it has to carry, MPa. `always` if that load never comes off. */ load?: number; always?: boolean; /** At least this stiff, GPa. */ stiff?: number; /** How hot it gets while it works, °C. */ heat?: number;
  outdoors?: boolean; food?: boolean; clear?: boolean; /** Carries electricity, or must not. */ conducts?: boolean; magnetic?: boolean; /** Can be folded or bent to shape at home. */ bends?: boolean; /** Gives when you press it: cloth, rubber, foam. */ soft?: boolean;
  /** Put light ones first, or cheap ones. */ light?: boolean; cheap?: boolean; /** How it'll be made, and the tools to do it with. With tools given, only what they can do counts. */ process?: Process | WayId; tools?: readonly ToolId[];
  /** Choose only among these. */ among?: readonly MaterialId[]; groups?: readonly GroupId[]; /** Only the ones the Bench can design with today. */ bench?: boolean;
};
export type Fit = { id: MaterialId; m: Material; /** One plain line. */ why: string; can: Can; score: number };
/** The Bench can draw, weigh and test parts made of these. The others are here to read about. */
export const inBench = (id: string): id is MaterialId & keyof typeof STUFF => Object.hasOwn(STUFF, id);
/** For the ones with no row of their own: the row that weighs, holds and stands heat most like it, first in each lot. Never one that's more than a quarter stronger, soft foams aside. The ones left out have no such relative. */
const STAND = Object.fromEntries("asa abs pc|tpu tpusoft|bamboo bambooboard|petg petgcf|pine c24 douglas lime tulipwood|cedar larch|oak beech ash maple sapele|mdf mdfmr hardboard|extrusion al5083|al al7075|steel boxsteel springsteel pianowire silversteel wirerope|stainless stainless316|copper coppertube|brass brassrod bronze|poly petfilm|hdpe pp pa6bar hips abssheet|pvc pvcsheet pom|rope nylonrope pesrope pprope dyneema paracord cottoncord thread waxthread|rubber shockcord neoprene nitrilerubber|silicone siliconesheet latex|epp xps eps eppblock pufoam|eva sofafoam pefoam|sheeted foamcard|canvas denim linen cordura pes webbing|leather chromeleather|felt craftfelt|fleece wadding plush|cotton satin|paper kraftpaper|card mountcard|plaster airclay ovenclay hardplaster|glass toughglass mirror|stone granite marble slate|resin lamepoxy upr|wax soywax beeswax".split("|").flatMap((t) => { const [row, ...l] = t.split(" "); return l.map((id) => [id, row]); })) as Partial<Record<MaterialId, keyof typeof STUFF>>;
/** Which row of the Bench's table draws, weighs and tests it: its own, or its nearest relative's. Null if nothing there is like it. */
export const standIn = (id: MaterialId): keyof typeof STUFF | null => (inBench(id) ? id : STAND[id] ?? null);
const BENDY: readonly WayId[] = ["fold", "bend", "heatbend", "steam", "vacuum"], VERB: Partial<Record<WayId, string>> = { fold: "folds", bend: "bends cold", heatbend: "bends with heat", steam: "bends when steamed", vacuum: "forms over a mould with heat" };
export { isSoft };
const two = (v: number) => (v >= 10 ? String(Number(v.toPrecision(2))) : String(Math.floor(v * 10) / 10)), times = (r: number) => (r >= 100 ? "carries far more than you need" : r >= 1.95 ? `carries ${two(r)} times what you need` : r >= 1.25 ? "carries it with a bit to spare" : "only just carries it"), first = (t: string) => t.split(/(?<=[.])\s/)[0].replace(/\.$/, "");
/** Every material that can do the job, best first: enough of what was asked for, then the ones they can make, then the cheap ones. A number nobody prints counts as a no. */
export function fits(need: Need): Fit[] {
  const out: Fit[] = [], among = need.among ?? IDS;
  for (const id of among) {
    const m = MATERIALS[id], says: string[] = []; let score = inBench(id) ? 0.3 : 0; if (!m || (need.groups && !need.groups.includes(m.in)) || (need.bench && !inBench(id))) continue;
    const c = need.heat ?? 20, keeps = left(id, c), lim = need.always ? m.limit.long : m.limit.day;
    if (need.heat !== undefined) { if (!m.hot || c > m.hot[0] || !keeps) continue; says.push(c > 25 ? `good to ${m.hot[0]} °C` : "fine at that heat"); }
    if (need.load !== undefined) { if (lim === null || lim * keeps < need.load || (need.always && m.rule === "plaprint" && c > 25)) continue; const r = (lim * keeps) / Math.max(need.load, 1e-9); says.unshift(`${times(r)}${need.always ? ", for good" : ""}`); score += Math.min(1, Math.log2(r) * 0.3); }
    if (need.stiff !== undefined) { if (!m.e || m.e[0] < need.stiff) continue; const r = m.e[0] / need.stiff; says.push(r >= 1.95 ? `${two(r)} times as stiff as it need be` : "stiff enough"); score += Math.min(1, Math.log2(r) * 0.3); }
    if (need.outdoors) { const [o] = m.outdoors; if (o === "no" || o === "short") continue; says.push(o === "yes" ? "lasts outdoors as it is" : "lasts outdoors once it's finished"); score += o === "yes" ? 1 : 0.3; }
    if (need.food) { const [f, t] = m.food; if (f === "no") continue; says.push(f === "yes" ? "safe with food" : `food with care: ${first(t)[0].toLowerCase()}${first(t).slice(1)}`); score += f === "yes" ? 1.2 : 0; }
    if (need.clear) { if (!m.clear) continue; says.push("clear"); } if (need.conducts !== undefined) { if (!!m.conducts !== need.conducts) continue; says.push(need.conducts ? "carries electricity" : "doesn't carry electricity"); } if (need.magnetic !== undefined) { if (!!m.magnetic !== need.magnetic) continue; says.push(need.magnetic ? "a magnet sticks to it" : "magnets don't stick to it"); }
    if (need.bends) { const w = m.ways.find((x) => BENDY.includes(x.way) && !x.away); if (!w && !isSoft(m)) continue; says.push(w ? VERB[w.way]! : "gives as you bend it"); } if (need.soft) { if (!isSoft(m)) continue; says.push("soft"); }
    const can = canMake(id, need.process ?? m.how, need.tools ?? START); if (need.process && can.can === "no") continue; if (need.tools && can.can !== "yes") continue; score += { yes: 1.5, buy: -0.3 - can.cost / 400, send: -1.6, no: -2.5 }[can.can]; if (need.process && can.can !== "yes") says.push(can.can === "buy" ? "though you'd need a tool" : "though it's a job to send out");
    // Cloth, paper and rope are strong for their size, but nobody makes a bracket of them unless they asked for something like that.
    if ((["paper", "cloth", "leather"].includes(m.in) || m.rule === "rope" || m.rule === "wire") && !need.soft && !need.bends && !need.process && !need.groups && !need.among) score -= 1.3;
    // The part is the size it is, so what counts is the price and the weight of a litre.
    const litre = m.cost ? (m.cost[0] * m.rho[0]) / 1000 : 60; score -= (need.cheap ? 1.8 : 0.6) * Math.log10(litre + 0.1); if (need.cheap) says.push(m.cost ? `about $${two(litre)} a litre` : "nobody prints its price");
    if (need.light) { score -= 1.8 * Math.log10(m.rho[0] / 500); says.push(m.rho[0] < 1000 ? "lighter than water" : m.rho[0] < 3000 ? "light" : "heavy"); }
    const line = says.length ? says.join(", ") : first(m.what); out.push({ id, m, can, score, why: `${line[0].toUpperCase()}${line.slice(1)}.` });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** A piece people can picture and what it may carry, in kilograms: a bar 10 mm square, a strip of cloth, a rope, a pad of foam. `kg` is null when nobody prints a strength. */
export function sample(m: Material, always?: boolean): { piece: string; kg: number | null; squeezed?: true } {
  const lim = always ? m.limit.long : m.limit.day, of = (piece: string, mm2: number, squeezed?: true) => ({ piece, kg: lim === null ? null : (lim * mm2) / 9.81, ...(squeezed ? { squeezed } : {}) }), thick = m.num.thick?.[0][0] ?? (m.num.weight ? m.num.weight[0][0] / m.rho[0] : undefined);
  if (m.rule === "rope" || m.rule === "wire" || (m.rule === "none" && m.num.breaks)) { const r = [...(m.num.breaks ?? [])].filter((x) => typeof x[4] === "number").sort((a, b) => Math.abs((a[4] as number) - 8) - Math.abs((b[4] as number) - 8))[0], d = r?.[4] as number | undefined; if (d) return { piece: d < 1 ? "one strand" : `${d} mm ${m.rule === "wire" ? "wire rope" : m.id === "paracord" || d < 5 ? "cord" : "rope"}`, kg: lim === null || !m.pulled ? null : (r[0] * (lim / m.pulled[0])) / 9.81 }; }
  if (m.rule === "foam" || m.rule === "squash") return of("a pad 100 mm square", 10000, true); if (m.rule === "rubber") return of("a pad 50 mm square", 2500, true);
  if (m.in === "paper" && m.squeezed && !m.pulled && thick) return of("100 mm of it on edge", 100 * thick, true);
  if (m.rule === "strap" && thick) return of("a 25 mm strap", 25 * thick); if ((m.rule === "cloth" || m.rule === "leather" || m.rule === "paper") && thick) return of("a strip 50 mm wide", 50 * thick);
  return of("a bar 10 mm square", 100);
}
/** How far the end drops, in mm, when 100 mm of a bar 10 mm square sticks out with a kilo on its end. Null when nobody prints a stiffness or it isn't something you'd make a bar of. */
export const droop = (m: Material): number | null => (m.e && sample(m).piece === "a bar 10 mm square" ? (9.81 * 100 ** 3) / (3 * m.e[0] * 1000 * (10 ** 4 / 12)) : null);
/** Stress in MPa when so many kilograms hang from a bar 10 mm square: what "strong enough for" means in a list. */
export const barLoad = (kg: number) => (kg * 9.81) / 100;
