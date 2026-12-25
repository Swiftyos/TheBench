// The shopping list: what to ask a shop for, line by line. It's read off the same two tables that go in the kit, so it always adds up to the price on the card.
import type { Row } from "../docs";
import { say } from "../studio/plan";

/** `no` is its number on the drawings, `n` how many or how much. */
export type Line = { no: string; n: string; what: string; notes: string[]; price: number; /** Its price is set by the supplier, so it stays out of totals. */ varies?: true; /** Where the price is from, if it's a shop's or worked out from one. */ from?: { says: string; why?: string; page?: string } };
export type List = { /** Boards, lengths, cloth and filament for the parts made at home. */ stuff: Line[]; buy: Line[]; /** On top of the total, because it isn't needed for it to work. */ paint: Line[]; /** What it comes to, paint left out. */ sum: number; /** Months the shops' prices were seen in, as 2026-12. */ seen: string[] };
const num = (v: unknown) => Number(v) || 0, text = (v: unknown) => String(v ?? ""), stop = (t: string) => t.replace(/\.?$/, "."), and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const WHY: Record<string, string> = { "worked out": "Worked out from another size", "by weight": "Reckoned by weight" };
const weight = (g: number) => (g >= 1000 ? say(g / 1000, "kg") : `${Math.max(1, Math.round(g))} g`);
/** "2" and "boards of 2440 × 1220" as "2 boards", with the size to go in the small print. */
function amount(n: unknown, unit: string): { n: string; size: string; more: string } {
  const whole = /^(boards?|sheets?|lengths?) of (.+)$/.exec(unit), roll = /^m, (.+) wide$/.exec(unit); if (whole) return { n: `${n} ${whole[1]}`, size: `${whole[2]} mm`, more: "" }; if (roll) return { n: `${n} m`, size: `${roll[1]} mm wide`, more: "" };
  if (unit === "g") return { n: weight(num(n)), size: "", more: "" }; if (unit === "m²") return { n: `${n} m²`, size: "", more: "" }; return { n: text(n), size: "", more: unit === "whole" ? "" : `, ${unit}` };
}
/** `parts` and `mats` are the kit's parts.csv and materials.csv. */
export function shopping(parts: Row[], mats: Row[]): List {
  const name = new Map(parts.map((r) => [num(r.item), text(r.part)])), of = (r: Row) => text(r.for_items).match(/\d+/g)?.map(Number) ?? [], paints = mats.filter((r) => /\bcoats?$/.test(text(r.note))), rest = mats.filter((r) => !paints.includes(r)), had = new Set(rest.filter((r) => num(r.usd_total)).flatMap(of));
  /** Two shelves of different lengths are "the shelf" here: the drawings tell them apart. */
  const each = (l: string[]) => { const s = [...new Set(l.filter(Boolean).map((t) => low(t).replace(/, [\d.]+ mm$/, "").replace(/, (.+)$/, " ($1)")))]; return l.length > 3 || !s.length ? `For ${l.length} parts` : `For the ${and(s)}`; };
  const line = (r: Row): Line => { const a = amount(r.amount, text(r.unit)), l = of(r), on = l.length ? each(l.map((i) => name.get(i) ?? "")) : "", buy = text(r.buy), sure = text(r.price_is), from = r.how_priced ? { from: { ...(WHY[sure] ? { says: WHY[sure], why: text(r.how_priced) } : { says: text(r.how_priced) }), ...(r.page ? { page: text(r.page) } : {}) } } : {};
    return { no: "", n: a.n, what: text(r.material) + (r.colour ? `, ${text(r.colour)}` : "") + a.more, notes: [[buy || a.size, on && (buy || a.size ? low(on) : on)].filter(Boolean).join(", ")].filter(Boolean).map(stop), price: num(r.usd_total), ...from }; };
  // Carved out of a block, bent up or sewn from an offcut: it has a price, by weight, but nothing on the papers' list to buy it as.
  const loose = new Map<string, { kg: number; price: number; l: string[] }>(); for (const r of parts) if (r.how !== "Buy" && num(r.usd_total_nominal) > 0 && !had.has(num(r.item))) { const k = text(r.material) || text(r.part), g = loose.get(k) ?? { kg: 0, price: 0, l: [] }; loose.set(k, g); g.kg += (num(r.grams_each) * num(r.qty)) / 1000; g.price += num(r.usd_total_nominal); g.l.push(text(r.part)); }
  // One of the papers' own lines may ask for a whole one of something and not know what it costs. What the parts cut from it are reckoned at is already in the lines above.
  const stuff = [...rest.map(line), ...[...loose].map(([what, g]): Line => ({ no: "", n: weight(g.kg * 1000), what, notes: [`${each(g.l)}, with nothing over for waste.`], price: g.price, from: { says: WHY["by weight"] } }))].sort((p, q) => q.price - p.price);
  // What's cut from the same length of something is one line: a whole one, and what comes out of it.
  const cut = new Map<string, Row[]>(); for (const r of parts) if (r.how === "Buy" && r.cut_from) cut.set(text(r.cut_from), [...(cut.get(text(r.cut_from)) ?? []), r]);
  const off = [...cut].map(([from, l]): Line => { const m = /^(\d+)(?: ×|( m) of) (.+)$/.exec(from), what = m?.[3] ?? from; return { no: l.map((r) => text(r.item)).join(", "), n: `${m?.[1] ?? 1}${m?.[2] ?? ""}`, what: what[0].toUpperCase() + what.slice(1), notes: [`Search for ${text(l[0].search_for)}`, `Cut ${and(l.map((r) => `the ${low(text(r.part).split(/[,:]/)[0])} (${text(r.size)})`))} from it`], price: l.reduce((a, r) => a + num(r.usd_total_nominal), 0) }; });
  const buy = [...off, ...parts.filter((r) => r.how === "Buy" && !r.cut_from).map((r): Line => { const varies = /varies/i.test(text(r.usd_total_nominal)) || /price varies/i.test(text(r.note)); return { no: text(r.item), n: text(r.qty), what: text(r.part), notes: [r.search_for && r.search_for !== r.part ? `Search for ${text(r.search_for)}` : "", text(r.note).replace(/^./, (c) => c.toUpperCase())].filter(Boolean), price: varies ? 0 : num(r.usd_total_nominal), ...(varies ? { varies: true } : {}) }; })].sort((p, q) => q.price - p.price);
  return { stuff, buy, paint: paints.map((r) => ({ ...line(r), notes: [stop(text(r.note).replace(/^./, (c) => c.toUpperCase()))] })), sum: [...stuff, ...buy].reduce((a, r) => a + r.price, 0), seen: [...new Set(rest.map((r) => text(r.seen)).filter(Boolean))].sort() };
}
/** "December 2026", or the first and the last of several. */
export const months = (l: string[]) => { const say1 = (t: string) => { const [y, m] = t.split("-").map(Number); return new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); }; return l.length < 2 ? l.map(say1).join("") : `${say1(l[0])} to ${say1(l.at(-1)!)}`; };
/** The list as plain words, to paste into a message or take to the shop. */
export const listed = ({ stuff, buy, paint }: List) => [...stuff, ...buy, ...paint].map((r) => `${/^\d+$/.test(r.n) ? `${r.n} ×` : `${r.n} of`} ${r.what}${r.notes[0] ? ` (${r.notes[0].replace(/^Search for /, "").replace(/\.$/, "")})` : ""}`).join("\n");
