// What shops really sell for a design to be cut from, out of the material library: sheets and planks with a price on them, and the cheapest way to make up a piece of solid wood that's wider or thicker than any of them.
import { dollars, material } from "../../materials";
import { basket, stock, type Buy, type Wants } from "../../materials/buy";
import { STUFF, type Mat } from "../stuff";

/** What a piece is really cut from: its id in the material library, and what shops call it. */
export type Real = { id: string; name: string };
/** What it says on the shelf. PVC pipe that's flat is PVC sheet. */
export const shopName = (q: { mat: Mat; real?: Real }, flat = false): string => { const n = q.real?.name ?? STUFF[q.mat].name; return flat ? n.replace(/ pipe$/, " sheet") : n; };
/** A whole sheet or wide board, and its price in dollars. */
export type Sheet = { L: number; W: number; t: number; each: number };
/** Whether the real stuff comes as planks and posts. A design may say "pine" and get plywood. */
export const isTimber = (id: string) => material(id)?.in === "timber";
/** Only a piece of the sheet a shop sells. */
export const isOffcut = (b: { L: number; W: number; of?: Sheet; craft?: true }) => !!b.of && !b.craft && b.L * b.W < b.of.L * b.of.W * 0.95;
export type Plank = { long: number; w: number; t: number; each: number; /** It comes as the saw left it, so it has to be planed before it's glued or shown indoors. */ rough?: true };
/** One piece of solid wood out of planks: how many side by side, how many on top of each other, which plank, how many pieces come out of its width, and what that much of it costs. `long` is the piece's own length on the cutting plan. */
export type Glue = { side: number; up: number; p: Plank; across: number; cost: number; long?: number };
const kept = new Map<string, unknown>(), once = <T>(k: string, make: () => T): T => { if (!kept.has(k)) kept.set(k, make()); return kept.get(k) as T; };
/** Squared timber with a price, whatever a shop calls it. Treated softwood and the graded sort come off the same rack. */
export const planksOf = (id: string): Plank[] => once(`p ${id}`, () => (id === "softwood" ? [id, "c24"] : [id]).flatMap((k) => { const m = material(k); return m?.in === "timber" ? m.sizes : []; }).flatMap((s) => (s.price !== undefined && s.mm?.length === 3 && s.mm[1] < 200 && s.mm[0] >= s.mm[1] * 2.5 && Math.min(s.mm[1], s.mm[2]) > 8 && !/dowel|cane|pole|across|\bround\b/i.test(`${s.form} ${s.size} ${s.buys}`) ? [{ long: s.mm[0], w: Math.max(s.mm[1], s.mm[2]), t: Math.min(s.mm[1], s.mm[2]), each: dollars(s.price, s.cur ?? "GBP", s.noTax) / (s.n ?? 1), ...(/\bsawn\b/i.test(`${s.form} ${s.size} ${s.buys}`) ? { rough: true as const } : {}) }] : [])));
/** Sheets and wide boards this thick with a price, smallest first. A plank is neither. */
export const sheetsOf = (id: string, t: number): Sheet[] => once(`s ${id} ${t}`, () => { const solid = planksOf(id).length > 0; return stock(id, t).filter((s) => !solid || s.W >= 200); });

/** Taken off a plank's width when its edges are planed straight to be glued, and added to a glued piece's length so its ends can be trimmed. */
const EDGES = 5, ENDS = 20, /** Taken off a rough board to get both faces flat. Out of doors a single one is used as it comes. */ FACES = 3, GARDEN = /^(softwood|c24|cedar)$/, /** Timber is sold up to this thick in any width. Beyond it there are only posts. */ THICKEST = 45;
/** Nobody glues up what can be bought in one piece. Timber yards keep planed boards up to 45 thick and 220 wide, and posts up to 150 square: howarth-timber.co.uk/timber/PSE, bendreybros.co.uk/150-x-150mm-posts. */
export const inOne = (wide: number, thick: number) => Math.max(wide, thick) <= (Math.min(wide, thick) <= THICKEST ? 220 : 150);
/** How much too thick a plank may be and still go in as it is, mm. Nobody planes the studs of a shed. */
export const slack = (id: string, p: Plank) => (GARDEN.test(id) ? 4 : p.rough ? 0.6 : 1.5);
/** It comes as the saw left it, and shouldn't be seen like that. */
export const raw = (id: string, p: Plank) => !!p.rough && !GARDEN.test(id);
/** The cheapest planks for a piece of solid wood so long, wide and thick, or nothing if no plank with a price will do, or it's better bought in one piece. A joint costs a little: glue, clamps and an evening. */
export const fromPlanks = (id: string, long: number, wide: number, thick: number): Glue | null => once(`g ${id} ${Math.round(long)} ${Math.round(wide * 2)} ${Math.round(thick * 10)}`, () => {
  let best: (Glue & { score: number }) | null = null; for (const p of planksOf(id)) {
    const side = wide <= p.w + 0.6 ? 1 : Math.ceil((wide - 0.6) / (p.w - EDGES)), flat = p.rough ? p.t - FACES : p.t, up = thick <= (side === 1 && GARDEN.test(id) ? p.t : flat) + 0.6 ? 1 : Math.ceil((thick - 0.6) / flat), n = side * up, need = long + (n > 1 ? ENDS : 0); if (n > 1 && (inOne(wide, thick) || (up > 1 && thick <= THICKEST))) continue;
    // Nobody planes a 38 mm plank down to 18. A narrow strip can be sawn both ways instead.
    if (need > p.long + 1 || (up === 1 && p.t > Math.max(thick * 1.35 + 3, wide <= 60 ? 24 : 0))) continue;
    const across = side === 1 ? Math.max(1, Math.floor((p.w + 3) / (wide + 3))) : 1, cost = (n * (need + 3) * p.each) / across / p.long, score = cost * (1 + 0.03 * (n - 1)) + 0.3 * (n - 1); if (!best || score < best.score) best = { side, up, p, across, cost, score };
  }
  return best && { side: best.side, up: best.up, p: best.p, across: best.across, cost: best.cost };
});
/** How long each strip is for a piece made up from planks. */
export const cutLong = (g: Glue, long: number) => long + (g.side * g.up > 1 ? ENDS : 0);
export const sectionOf = (g: Glue) => `${tidy(g.p.w)} × ${tidy(g.p.t)}`; const tidy = (v: number) => String(Math.round(v * 10) / 10);
/** "It's wider than any plank. Glue 3 lengths of 95 × 20, each 520 long, edge to edge…", for a piece's own sheet. */
export function gluing(g: Glue, long: number, thick: number): string {
  const each = Math.ceil(cutLong(g, long)), rough = g.p.rough ? ` These boards come rough from the saw, so plane both faces of each flat first, which takes off about ${FACES} mm.` : "", plane = (g.p.t - (g.p.rough ? FACES : 0)) * g.up > thick + 0.6 ? `, and plane it down to ${tidy(thick)} mm` : "", size = `${sectionOf(g)}, each ${each} mm long`;
  return g.side > 1 && g.up > 1 ? `No plank is this wide or thick. Glue ${g.up} layers, each of ${g.side} lengths of ${size}, edge to edge. Keep the joints of one layer clear of the next, with all the grain one way${plane}.${rough}` : g.side > 1 ? `It's wider than any plank. Glue ${g.side} lengths of ${size}, edge to edge with their grain the same way${plane}, then cut it out.${rough}` : g.up > 1 ? `No plank is this thick. Glue ${g.up} lengths of ${size}, on top of each other with their grain the same way, then trim it to size.${rough}` : "";
}
/** What a cut list comes to in dollars, the way the shopping list will say it, or Infinity if there's no price. */
export const billFor = (w: Wants): number => { const { list, total, missing } = basket(w, true); return missing.length || !list.length || !Number.isFinite(total) || list.some((b) => b.sure === "by weight") ? Infinity : total; };
/** How long the bars are that a shop would sell for these cuts, or nothing if it has none. */
export function barsFor(id: string, section: string, cuts: number[], kerf: number): number | null {
  const b: Buy | undefined = basket({ sticks: [{ mat: id, section, kerf, cuts: cuts.map((long) => ({ long })) }] }).list[0]; if (!b || b.sure !== "shop" || !b.part) return null;
  const all = cuts.reduce((a, c) => a + c + kerf, 0) / b.part; return /^[\d.]+ m\b/.test(b.what) ? Math.round(all) : Math.round(all / b.n);
}
