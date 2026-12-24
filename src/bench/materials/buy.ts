// Turns a cut list into whole things a shop sells, with what they cost. Nothing is priced by the kilo if somebody sells it by the piece, and a price we scaled says so.
import { dollars, material, priced, type Material, type MaterialId, type Size, type SourceId } from "./index";

/** `shop` is a real price for the very thing. `worked out` is a real price scaled to a size no shop had a price for. `by weight` is the roughest. */
export type Sure = "shop" | "worked out" | "by weight";
export type Buy = { mat: string; name: string; /** The line for the shopping list, with how many. */ what: string; n: number; /** Dollars for one, and for them all. */ each: number; cost: number; sure: Sure; /** How the price was come by, in a sentence or two. */ says: string; from: SourceId | ""; shop?: string; month?: string; /** How much of it gets used, from 0 to 1, if it's a whole sheet, bar or spool. */ part?: number };
/** Papers' boards, sticks and layouts of cloth fit these as they are. `kilos` is for prints, castings and anything carved from a lump. */
export type Wants = { boards?: readonly { mat: string; t: number; L: number; W: number }[]; sticks?: readonly { mat: string; section: string; cuts: readonly { long: number }[]; kerf?: number }[]; cloth?: readonly { mat: string; /** Width of the roll and length of it, in mm. */ W: number; need: number }[]; kilos?: readonly { mat: string; kg: number }[] };

type Shop = Size & { mm: readonly number[]; price: number; buys: string };
/** The same stuff sold as pipe, box or bar has an entry of its own. */
const KIN: Partial<Record<MaterialId, MaterialId[]>> = { copper: ["coppertube"], steel: ["boxsteel"], brass: ["brassrod"], softwood: ["c24"] };
const n1 = (v: number) => String(Math.round(v * 10) / 10), long = (v: number) => (v >= 1000 && v % 100 === 0 ? `${v / 1000} m` : `${n1(v)} mm`), grams = (kg: number) => (kg < 1 ? `${Math.max(1, Math.round(kg * 1000))} g` : `${n1(kg)} kg`);
const usd = (s: Size) => dollars(s.price!, s.cur ?? "GBP", s.noTax), least = (s: Size) => +(/minimum order (\d+)/.exec(s.buys ?? "")?.[1] ?? 1), at = (s: Size) => (s.shop ? ` at ${s.shop}` : "");
const pieces = (m: Material) => [m.id, ...(KIN[m.id] ?? [])].flatMap((id) => material(id)!.sizes).filter((s): s is Shop => s.price !== undefined && !!s.mm && !!s.buys), byMetre = (s: Shop) => /^one metre/.test(s.buys);
const flat = (s: Shop) => s.mm.length === 3 && s.mm[1] >= 90 && s.mm[1] > s.mm[2] * 2.5;
/** Two thicknesses a shop would call the same. */
const same = (a: number, b: number) => !a || !b || Math.abs(a - b) <= Math.max(Math.min(0.6, b * 0.12), b * 0.08), close = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.6, b * 0.13); // so an 89 mm post is a 100 mm one
const name = (s: Size) => (s.buys ?? s.size).replace(/^(?:one|a) /, "").replace(/, minimum order \d+| \(on offer[^)]*\)| \(usually[^)]*\)|, on offer.*$/g, "").split(". ")[0];
/** "One sheet, 2440 × 1220 × 18 mm", "5 sheets, …" or "3 × 1 kg spool of …". */
const count = (n: number, t: string) => { const w = /^(sheet|piece|board|bar|length|beam|post|block|tube|coil|strip|slab|tile|brick|rod|mirror),? (.*)$/.exec(t); return w ? `${n === 1 ? "One" : n} ${w[1]}${n === 1 ? "" : "s"}, ${w[2]}` : n === 1 ? `One ${t}` : `${n} × ${t}`; }, metres = (n: number, s: Shop) => `${n1(n)} m ${name(s).replace(/^metre,? ?/, "").replace(/^(?=\d+ cm wide)/, "off a roll ")}`;
const row = (m: Material, s: Size | null, x: Omit<Buy, "mat" | "name" | "cost" | "from" | "shop" | "month">): Buy => ({ mat: m.id, name: m.name, ...x, cost: x.n * x.each, from: s?.from ?? "", ...(s?.shop ? { shop: s.shop } : {}), ...(s?.month ? { month: s.month } : {}) });
const best = <T extends Buy>(l: T[]): T => l.sort((a, b) => a.cost - b.cost)[0], nearest = (l: Shop[], far: (s: Shop) => number) => [...l].sort((a, b) => far(a) - far(b))[0], none = (what: string, s: Shop) => `No shop we know sells ${what}, so this is worked out from another size: ${name(s)}, ${priced(s)}.`;

/** Real sheets with a price, smallest first, so parts can be laid on what the shop has. Empty if there's no price for that thickness. */
export const stock = (mat: string, t: number): { L: number; W: number; t: number; each: number }[] => { const m = material(mat); return m ? pieces(m).filter((s) => flat(s) && !byMetre(s) && same(t, s.mm[2])).map((s) => ({ L: s.mm[0], W: s.mm[1], t: s.mm[2], each: usd(s) / (s.n ?? 1) })).sort((a, b) => a.L * a.W - b.L * b.W) : []; };

/** How many sheets of A by B hold these boards, laid in rows, widest first, and how much of the last one they take. Infinity if one is too big. */
function laid(list: readonly { L: number; W: number }[], A: number, B: number, turns: boolean): { n: number; last: number } {
  const all: { left: number; used: number; rows: { w: number; left: number }[] }[] = []; for (const b of [...list].sort((a, b) => b.W - a.W || b.L - a.L)) {
    const ways = (turns ? [[b.L, b.W], [b.W, b.L]] : [[b.L, b.W]]).filter(([l, w]) => l <= A + 1 && w <= B + 1); if (!ways.length) return { n: Infinity, last: 0 };
    const put = () => { for (const s of all) for (const [l, w] of ways) { const r = s.rows.find((r) => r.w + 1 >= w && r.left + 1 >= l); if (r) { r.left -= l; s.used += l * w; return true; } if (s.left + 1 >= w) { s.left -= w; s.used += l * w; s.rows.push({ w, left: A - l }); return true; } } return false; };
    if (!put()) { const [l, w] = ways[0]; all.push({ left: B - w, used: l * w, rows: [{ w, left: A - l }] }); }
  } return { n: all.length, last: (all[all.length - 1]?.used ?? 0) / (A * B) };
}
/** Whole ones and a bit: the same with the last sheet as an offcut, when hardly any of it gets used. */
type Whole = Buy & { end?: { what: string; cost: number; says: string } };
/** All the boards of one thickness, from whichever shop does the lot for least. Wood isn't turned, because its grain has to run along. */
function sheets(m: Material, t: number, list: readonly { L: number; W: number }[]): Whole {
  const turns = m.in !== "timber" && m.in !== "board", all = pieces(m).filter(flat), big = Math.max(...list.map((b) => b.W)), top = Math.max(...list.map((b) => b.L)), area = list.reduce((a, b) => a + b.L * b.W, 0), holds = (s: Shop) => (byMetre(s) ? laid(list, Math.max(top, 1e5), s.mm[1], turns) : laid(list, s.mm[0], s.mm[1], turns));
  const whole = (s: Shop, k = 1): Whole | null => { const { n: h, last } = holds(s); if (!Number.isFinite(h)) return null; const sure: Sure = k === 1 ? "shop" : "worked out", size = `${n1(s.mm[0])} × ${n1(s.mm[1])} × ${n1(t)} mm`; if (byMetre(s)) { const n = Math.max(1, Math.ceil((area * 1.1) / (s.mm[1] * 1000))); return row(m, s, { what: k === 1 ? metres(n, s) : ["timber", "board", "metal"].includes(m.in) ? `${n} m of ${n1(s.mm[1])} × ${n1(t)} mm` : `${n} m, ${n1(t)} mm thick, off a roll ${n1(s.mm[1])} mm wide`, n, each: usd(s) * k, sure, part: area / (s.mm[1] * 1000 * n), says: k === 1 ? `Sold by the metre, at ${priced(s)}${at(s)}.` : none(`${n1(t)} mm`, s) }); } const n = Math.max(least(s), Math.ceil(h / (s.n ?? 1))), label = k === 1 ? name(s) : `${m.in === "timber" ? "board" : "sheet"}, ${size}`, each = (usd(s) / (k === 1 ? 1 : s.n ?? 1)) * k, bit = last < 0.13 ? 1 / 6 : last < 0.2 ? 1 / 4 : 1 / 3, end = n > 1 && n === h && last < 0.27 ? { what: `${count(n - 1, label)}, and an offcut ${bit < 0.2 ? "a sixth" : bit < 0.3 ? "a quarter" : "a third"} that size`, cost: each * (n - 1 + bit), says: `${k === 1 ? `${priced(s)} each${at(s)}.` : none(`${n1(t)} mm`, s)} The offcut is priced as its share of one.` } : undefined, r = row(m, s, { what: count(n, label), n, each, sure, part: area / (s.mm[0] * s.mm[1] * (k === 1 ? s.n ?? 1 : 1) * n), says: k === 1 ? `${priced(s)}${n > 1 ? " each" : ""}${at(s)}.` : none(`${n1(t)} mm`, s) }); return end ? { ...r, end } : r; };
  const right = all.filter((s) => same(t, s.mm[2])), ok = right.flatMap((s) => whole(s) ?? []); if (ok.length) return best(ok);
  // No shop had it. Scale the nearest thickness, then a smaller sheet, by how much is in it.
  const far = (s: Shop) => Math.abs(Math.log((t || 1) / (s.mm[2] || 1))), near = nearest(all.filter((s) => s.mm[2] && Number.isFinite(holds(s).n)), far), k = near ? t / near.mm[2] : 0; /* A thick block of wood is glued up from thick planks, not from layers of wide furniture board. */ const planks = m.in === "timber" && k > 1.5 ? pieces(m).filter((s) => sectionOf(s).wall === 0 && !sectionOf(s).round && s.mm[2] > near!.mm[2]) : []; if (near && !right.length && t && !planks.length) return whole(near, k === 1 ? 1.0001 : k)!;
  const small = nearest(right.length ? right : planks.length ? planks : all, (s) => far(s) * 10 - Math.log(s.mm[0] * s.mm[1])); if (small) return row(m, small, { what: list.length === 1 ? `One ${m.in === "timber" ? "board" : "sheet"}, ${n1(top)} × ${n1(big)} × ${n1(t)} mm` : `${list.length} ${m.in === "timber" ? "boards" : "sheets"} up to ${n1(top)} × ${n1(big)} mm, ${n1(t)} mm thick`, n: 1, each: ((usd(small) / (small.n ?? 1)) * area * (right.length || !t || !small.mm[2] ? 1 : t / small.mm[2])) / (small.mm[0] * small.mm[1]), sure: "worked out", says: none(`a ${m.in === "timber" ? "board" : "sheet"} that big`, small) });
  return weight(m, (area * (t || 1) * m.rho[0]) / 1e9);
}

/** "⌀10" is "⌀10 mm", and "20 × 20 × 2 tube" is "20 × 20 × 2 mm tube". */
const sized = (want: string) => want.replace(/ pole$/, "").replace(/ tube$/, " mm tube").replace(/(\d)$/, "$1 mm");
type Section = { a: number; b: number; /** 0 is solid, and null is a tube whose wall nobody says. */ wall: number | null; round: boolean };
/** "45 × 45", "⌀12 pole" or "20 × 20 × 2 tube", as Papers writes them. */
export const section = (s: string): Section | null => { const v = (s.replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) ?? []).map(Number), round = /^[⌀Ø]/.test(s), tube = /tube/.test(s); if (!v.length) return null; return round ? { a: v[0], b: v[0], wall: tube ? v[1] ?? null : 0, round } : { a: Math.max(v[0], v[1] ?? v[0]), b: Math.min(v[0], v[1] ?? v[0]), wall: tube ? v[2] ?? null : 0, round }; };
const inside = (s: Section) => { const w = s.wall ?? Math.max(0.7, s.a * 0.04), f = s.round ? Math.PI / 4 : 1; return f * (s.a * s.b - (w ? Math.max(0, s.a - 2 * w) * Math.max(0, s.b - 2 * w) : 0)); };
const sectionOf = (s: Shop): Section => { const t = `${s.form} ${s.size} ${s.buys}`, pipe = /tube|pipe/i.test(t); return { a: s.mm[1], b: s.mm[2], wall: s.mm[3] ?? (pipe ? null : 0), round: s.mm[1] === s.mm[2] && (pipe || /\bround|\brod\b|across|cane|dowel|coil|rope|cord|manila|sisal|jute|wire/i.test(t)) && !/box|square/i.test(t) }; };
/** Whole bars, longest cuts first, each into the first bar with room. */
const packed = (cuts: number[], bar: number, kerf: number) => { const left: number[] = []; for (const c of [...cuts].sort((a, b) => b - a)) { const i = left.findIndex((r) => r + 1 >= c); if (i < 0) left.push(bar - c - kerf); else left[i] -= c + kerf; } return left.length; };
function bars(m: Material, want: string, cuts: number[], kerf: number): Buy {
  const sec = section(want), total = cuts.reduce((a, c) => a + c + kerf, 0), top = Math.max(...cuts); if (!sec) return weight(m, 0); const all = pieces(m).filter((s) => s.mm[1] > 0 && s.mm[2] > 0 && s.mm[0] >= s.mm[1] * 2.5 && s.mm[1] < 260), hollow = sec.wall !== 0;
  const like = all.filter((s) => { const x = sectionOf(s); return close(sec.a, x.a) && close(sec.b, x.b) && x.round === sec.round && (x.wall !== 0) === hollow && (!x.wall || !sec.wall || close(sec.wall, x.wall)); }), off = (s: Shop) => (Math.abs(s.mm[1] - sec.a) > 0.6 || Math.abs(s.mm[2] - sec.b) > 0.6 ? ` It measures about ${n1(s.mm[1])} × ${n1(s.mm[2])} mm, not ${n1(sec.a)} × ${n1(sec.b)}, so allow for that.` : "");
  const whole = like.filter((s) => byMetre(s) || s.mm[0] + 1 >= top).map((s): Buy => { if (byMetre(s)) { const n = Math.ceil(total / 1000); return row(m, s, { what: metres(n, s), n, each: usd(s), sure: "shop", part: total / (n * 1000), says: `Sold by the metre, at ${priced(s)}${at(s)}.${off(s)}` }); } const n = Math.max(least(s), Math.ceil(packed(cuts, s.mm[0], kerf) / (s.n ?? 1))); return row(m, s, { what: count(n, name(s)), n, each: usd(s), sure: "shop", part: total / (n * (s.n ?? 1) * s.mm[0]), says: `${priced(s)}${n > 1 ? " each" : ""}${at(s)}.${off(s)}` }); });
  if (whole.length) return best(whole);
  // The nearest section, by how much is in it: a tube from a tube, a bar from a bar, and a strip from a board only if there's no bar.
  const kind = all.filter((s) => (sectionOf(s).wall !== 0) === hollow), pool = like.length ? like : kind.some((s) => sectionOf(s).round === sec.round) ? kind.filter((s) => sectionOf(s).round === sec.round) : hollow || sec.round ? [] : [...kind, ...pieces(m).filter(flat)], near = nearest(pool, (s) => { const x = sectionOf(s); return Math.abs(Math.log(inside(sec) / inside(x))) + /* A strip planed to 6 mm costs far more for the wood that's in it, so it says little about a thicker one. */ (Math.abs(Math.log(Math.min(sec.a, sec.b) / Math.min(x.a, x.b))) > 0.5 ? 2 : 0); });
  if (near) { const n = Math.ceil(total / 100) / 10; return row(m, near, { what: `${n1(n)} m of ${sized(want)}`, n, each: ((usd(near) / (near.n ?? 1)) * inside(sec) * 1000) / (inside(sectionOf(near)) * near.mm[0]), sure: "worked out", says: none(like.length ? `one longer than ${long(near.mm[0])}` : "this size", near) }); }
  return weight(m, (inside(sec) * total * m.rho[0]) / 1e9);
}

/** Whole spools, bags or bottles if it's sold that way. If not, a price by weight with a third over for what's cut away. */
function weight(m: Material, kg: number): Buy {
  const b = m.sizes.find((s) => s.price !== undefined && s.mm?.length === 3 && /\bbrick\b/.test(s.buys ?? "")); if (b && kg > 0) { const [l, w, h] = b.mm!, n = Math.ceil((kg * 1e9) / m.rho[0] / ((l + 10) * w * (h + 10)) - 0.02); return row(m, b, { what: `${n} ${n === 1 ? "brick" : "bricks"}, ${n1(l)} × ${n1(w)} × ${n1(h)} mm`, n, each: usd(b) / (b.n ?? 1), sure: "shop", says: `${priced(b)}${(b.n ?? 1) > 1 ? ` for ${b.n}` : " each"}${at(b)}. Counted with 10 mm of mortar round them, and none over for breakages.` }); }
  const packs = m.sizes.filter((s) => s.price !== undefined && s.kg && s.buys && !/^one kilo, the shop/.test(s.buys)); if (packs.length && kg > 0) return best(packs.map((s) => { const n = Math.max(least(s), Math.ceil(kg / s.kg!)); return row(m, s, { what: count(n, name(s)), n, each: usd(s), sure: "shop", part: kg / (n * s.kg!), says: `${priced(s)}${n > 1 ? " each" : ""}${at(s)}. It takes about ${grams(kg)}.` }); }));
  const per = m.cost?.[0] ?? 0, over = kg * 1.35; return row(m, null, { what: `About ${grams(over)}`, n: 1, each: over * per, sure: "by weight", says: per ? `There's no shop price for this size. It's reckoned by weight, at about $${n1(per)} a kilo, with a third over for waste.` : "There's no price for this one." });
}
/** Cloth off the roll in tenths of a metre, or whole hides with a third over. A narrower roll takes more of it. */
function cloth(m: Material, list: readonly { W: number; need: number }[]): Buy {
  const m2 = list.reduce((a, c) => a + c.W * c.need, 0) / 1e6, roll = pieces(m).filter((s) => byMetre(s) && s.mm[1] >= 300), hides = m.sizes.filter((s) => s.m2 && s.price !== undefined);
  if (hides.length) return best(hides.map((s) => { const n = Math.ceil((m2 * 1.35) / s.m2!); return row(m, s, { what: count(n, name(s)), n, each: usd(s), sure: "shop", part: m2 / (n * s.m2!), says: `${priced(s)}${n > 1 ? " each" : ""}${at(s)}. That leaves a third over, because hides aren't square.` }); }));
  if (!roll.length) return weight(m, (m2 * (m.num.weight?.[0]?.[0] ?? 300)) / 1000);
  return best(roll.map((s) => { const w = s.mm[1], n = Math.ceil(list.reduce((a, c) => a + (w + 20 >= c.W ? c.need : (c.need * c.W) / w), 0) / 100) / 10; return row(m, s, { what: metres(n, s), n, each: usd(s), sure: "shop", says: `${priced(s)} a metre${at(s)}.` }); }));
}

/** A small piece of a big sheet goes in at its share of one: that's an offcut, and nobody buys eight feet of plywood to make a toy. The same goes for 40 g off a spool. */
const few = ({ end, ...b }: Whole, what: string): Buy => (b.part === undefined || b.part >= 0.3 ? (end ? { ...b, ...end, n: 1, each: end.cost, sure: "worked out" } : b) : { ...b, what, n: 1, each: b.cost * b.part, cost: b.cost * b.part, sure: "worked out", says: `Priced as its share of a whole one: ${b.what.replace(/^O/, "o")}. ${b.says}` });
/** Everything to buy for a cut list, dearest first, and what it comes to in dollars. `missing` names any material the library doesn't hold. With `offcuts`, something small isn't charged a whole sheet. */
export function basket(w: Wants, offcuts = false): { list: Buy[]; total: number; missing: string[] } {
  const list: Buy[] = [], missing = new Set<string>(), each = <T extends { mat: string }>(rows: readonly T[] | undefined, key: (r: T) => string, make: (m: Material, rows: T[]) => Buy) => { const by = new Map<string, T[]>(); for (const r of rows ?? []) { const k = `${r.mat}|${key(r)}`; by.set(k, [...(by.get(k) ?? []), r]); } for (const rs of by.values()) { const m = material(rs[0].mat); if (m) list.push(make(m, rs)); else missing.add(rs[0].mat); } };
  const cut = (b: Whole, what: () => string): Buy => { if (offcuts) return few(b, what()); const { end: _end, ...whole } = b; return whole; }, off = (k: number) => (k === 1 ? "An offcut" : `${k} offcuts`), broad = <T extends { L: number; W: number }>(r: readonly T[]) => r.reduce((a, b) => (b.L * b.W > a.L * a.W ? b : a));
  each(w.boards, (b) => String(b.t), (m, r) => cut(sheets(m, r[0].t, r), () => `${off(r.length)} of ${n1(broad(r).L)} × ${n1(broad(r).W)} mm or more${r[0].t ? `, ${n1(r[0].t)} mm thick` : ""}`));
  each(w.sticks, (s) => s.section, (m, r) => { const l = r.flatMap((s) => s.cuts.map((c) => c.long)); return cut(bars(m, r[0].section, l, r[0].kerf ?? 3), () => `${off(l.length)} of ${sized(r[0].section)}, ${n1(Math.max(...l))} mm or longer`); });
  each(w.cloth, () => "", (m, r) => cut(cloth(m, r), () => `${off(r.length)} of ${n1(Math.max(...r.map((c) => c.need)))} × ${n1(Math.max(...r.map((c) => c.W)))} mm or more`));
  each(w.kilos, () => "", (m, r) => { const kg = r.reduce((a, k) => a + k.kg, 0), b = weight(m, kg); return cut(b, () => `${grams(kg)}, out of ${b.what.replace(/^O/, "o")}`); });
  list.sort((a, b) => b.cost - a.cost); return { list, total: list.reduce((a, b) => a + b.cost, 0), missing: [...missing] };
}
