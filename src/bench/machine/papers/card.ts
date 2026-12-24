// A recipe card: what goes in, how to make it, how hot, how long it keeps and who shouldn't eat it. For food, and for anything else that's mixed by weight.
import type { Row } from "../../docs";
import type { Finding } from "../../lab/finding";
import type { Machine, Mix } from "../model";
import { failed, num, plain, table, verdict } from "./brief";
import { byHand } from "./guide";
import { clip, figure, label, Page, stop, THIN, wide, WIDE, wrap, type Drawing, type Head, type Setup } from "./page";
import { finished } from "./pattern";
import { lower, tallOf, wideOf, type Scene } from "./scene";

type Bare = Omit<Head, "id" | "title" | "type" | "about">;
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase()), and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));
/** Weights the way a scale shows them. */
const grams = (v: number) => String(Number(v.toFixed(v >= 20 ? 0 : v >= 1 ? 1 : 2)));
export const lasting = (v: number) => (v < 100 ? `${Math.round(v)} ${Math.round(v) === 1 ? "minute" : "minutes"}` : v < 2880 ? `${Math.floor(v / 60)} h${Math.round(v % 60) ? ` ${Math.round(v % 60)} min` : ""}` : `${Math.round(v / 144) / 10} days`);
const usd = (v: number) => `$${v.toFixed(2)}`, SIZES: [string, number][] = [["Half", 0.5], ["Double", 2], ["Four times", 4]];
const makes = (x: Mix) => `Makes ${stop(plain(x.makes))}${x.serves ? ` Serves ${x.serves}.` : ""}`, takes = (x: Mix) => `${cap(lasting(x.work))} of work${x.wait ? ` and ${lasting(x.wait)} of waiting` : ""}.`, base = (x: Mix) => x.lines.find((l) => l.share !== undefined && Math.abs(l.share - 100) < 0.01), heats = (x: Mix) => (x.heat ?? []).map((h) => `${h.c} °C: ${plain(h.of)}${h.minutes ? `, ${lasting(h.minutes)}` : ""}.`), priced = (x: Mix) => x.lines.reduce((a, l) => a + (l.price ?? 0), 0);
const allergens = (x: Mix, food: boolean) => (x.allergens.length ? `Contains ${and(x.allergens.map(lower))}.` : food ? "No common allergen is on the list." : ""), food = (m: Machine) => m.items.some((i) => i.how === "cook" && !i.own);
/** One lemon, or lemons. */
const one = (t: string) => t.toLowerCase().trim().replace(/(?<=[a-z]{3})s$/, "");
/** Made to eat, or mixed by weight with nothing else to make, so it gets a card and not a build. A table top cast in a mould has the mould and the legs to cut as well, and those want drawings. A lemon in a lemon battery is weighed out, not made. */
export const onlyCard = (m: Machine) => m.paper === "card" && !!m.mix && !m.items.some((i) => !i.own && /^(print|cut|saw|turn|weld|sew|fold)$/.test(i.how) && !m.mix!.lines.some((l) => one(l.name) === one(i.name)));
/** What it takes besides the mixture: the jar, the wick, a thermometer. */
const besides = (s: Scene): string[] => s.parts.flatMap((q) => { const { extra: x, row } = q; if (x ? / g$/.test(x.name) && s.b.m.mix!.lines.some((l) => x.name.startsWith(`${l.name}, `)) : row?.how !== "buy") return []; const why = x ? plain(x.why ?? "") : "", name = plain(q.name), size = row?.size && !/\d/.test(name) ? `, ${row.size}` : ""; return [stop(`${q.qty > 1 ? `${q.qty} × ` : ""}${q.qty > 1 && !/^[A-Z]{2}/.test(name) ? lower(name) : name}${size}${why ? `: ${lower(why)}` : ""}`)]; });
/** The thing itself: goggles, in "Goggles that seal: for the lye". */
const thingIn = (t: string) => t.replace(/^\d+ × /, "").split(/[,:(.]|\s(?:that|with|to|for|kept|of|in)\s/)[0].trim().toLowerCase().split(" ").pop()!;
/** What's left of a line of tools once what's on the list already is taken out of it. Only a plain row of things is taken apart. */
const unsaid = (t: string, list: string[]): string[] => { const had = new Set(list.map(thingIn)), l = t.replace(/\.$/, "").split(/,\s+|\s+and\s+/); return had.has(thingIn(t)) ? [] : /[.:]\s|, (and|not|with)\s|\b(that|which)\b/.test(t) || !l.some((q) => had.has(thingIn(q))) ? [t] : [cap(and(l.filter((q) => !had.has(thingIn(q)))))]; };
/** The facts that aren't on the card already. */
const others = (m: Machine) => m.facts.filter((f) => !/^(serves|makes|ready in)\b/i.test(f.label)).map((f) => `${label(plain(f.label))}: ${figure(f.value, f.unit, num)}`);
/** Things to know before starting: the design's own warnings and any check that failed. A plain list of allergens is on the card already. */
const first = (m: Machine, findings: Finding[]) => [...m.notes.filter((n) => n.level !== "ok" && !/^allergens?$/i.test(n.title)).map((n) => [plain(n.title), stop(plain(n.detail))]), ...findings.filter((x) => failed(x) || x.advice).map((x) => [plain(x.name), stop(plain(x.says))])] as [string, string][];
const sets = (m: Machine) => m.items.some((i) => i.how === "cast" && !i.own) || m.steps.some((q) => /\b(hardens?|cures?|goes off|before it (sets|dries)|sets (in|within|hard))\b/i.test(q.text ?? ""));
/** What changes, and what doesn't, when somebody makes more. */
const advice = (m: Machine, x: Mix) => (x.heat?.length && x.heat.every((h) => h.c < 10) ? "More of it takes longer to get cold." : x.heat?.length ? (x.heat.some((h) => /middle|centre|inside|thickest/i.test(h.of)) ? "The heat stays the same whatever the amount. A bigger piece takes longer, so go by the middle and not by the clock." : "The heat stays the same whatever the amount. More of it takes longer to warm.") : sets(m) && !food(m) ? "Mix no more than you can handle before it sets or dries." : "");

const A4 = { w: 210, h: 297, x: 16, r: 194, end: 279 };
/** The card on A4, and a second sheet if the method is a long one. `heads` gives each its number, so ask how many first with none. */
export function cardSheets(s: Scene, set: Setup, heads: Bare[], findings: Finding[], id = "recipe"): Drawing[] {
  // Nobody wants a second page with one line on it, so then the lines move closer together.
  const a = spreadOut(s, set, heads, findings, id, 1); if (a.sheets.length < 2 || a.over > 40) return a.sheets; const b = spreadOut(s, set, heads, findings, id, 0.86); return b.sheets.length < a.sheets.length ? b.sheets : a.sheets;
}
function spreadOut(s: Scene, set: Setup, heads: Bare[], findings: Finding[], id: string, k0: number): { sheets: Drawing[]; /** How much of the last page is used. */ over: number } {
  const { m } = s.b, x = m.mix!, name = plain(m.name), room = A4.r - A4.x, sheets: Page[] = []; let p = new Page(A4.w, A4.h), y = 0;
  const fresh = () => { p = new Page(A4.w, A4.h); p.rect(10, 10, 190, 277, WIDE); sheets.push(p); }, next = (h: number) => { if (y + h <= A4.end) return false; fresh(); p.text(A4.x, 19, clip(name, 3.5, 120), 3.5); y = 28; return true; }, head = (t: string, need = 14) => { next(need + 8); y += k0 < 1 ? 3 : 5; p.text(A4.x, y, t, 4.2); p.line(A4.x, y + 1.8, A4.r, y + 1.8, THIN); y += 6.2; };
  fresh(); const l = finished(s), k = Math.min(56 / wideOf(l.box), 44 / tallOf(l.box)), left = room - 62; p.show(l, A4.r - 28, 38, k, { near: 0.3, neighbour: (i) => !!m.items[i].own }); const size = [10, 8, 7, 5].find((h) => wide(name, h) <= left) ?? 5; y = 26; for (const t of wrap(name, size, left).slice(0, 2)) { p.text(A4.x, y, t, size); y += size * 1.4; }
  y += 1; y = p.para(A4.x, y, makes(x), left, 3.5); y = p.para(A4.x, y, takes(x), left, 3.5); for (const t of others(m).slice(0, 3)) y = p.para(A4.x, y, stop(t), left, 3); const who = allergens(x, food(m)); if (who) { y += 1.5; y = p.para(A4.x, y, who, left, 3.5); } y = Math.max(y, 62);
  // One table does for every size of batch, if it isn't too wide. Otherwise the bigger batches get their own.
  const ref = base(x), share = x.lines.some((q) => q.share !== undefined), all = x.lines.map((q) => [plain(q.name), grams(q.g), q.measure ?? "-", ...(share ? [q.share === undefined ? "-" : `${num(q.share)}%`] : []), plain(q.role)]), sum = x.lines.reduce((a, q) => a + q.g, 0), more = [...x.lines.map((q) => SIZES.map(([, n]) => grams(q.g * n))), SIZES.map(([, n]) => grams(sum * n))], heads1 = ["Ingredient", "Grams", "Measure", ...(share ? ["Share"] : []), "What it's for"], total = ["All of it", grams(sum), "", ...(share ? [""] : []), ""], row = 5.4 * k0;
  const wideOne = Page.size([...heads1, ...SIZES.map(([t]) => t)], [...all, total].map((r, i) => [...r, ...more[i]]), row).w <= room, body = all.length > 1 ? [...all, total] : all; head("What goes in", 20);
  const put = (h: string[], rows: string[][]) => { for (let i = 0; i < rows.length;) { next(row * 3); const n = Math.max(2, Math.min(rows.length - i, Math.floor((A4.end - y) / row) - 1)), over = Page.size(h, rows, row).w > room; p.table(A4.x, y, h, rows.slice(i, i + n), { row, width: room, ...(over ? { flex: h.length - 1 } : {}) }); y += row * (Math.min(n, rows.length - i) + 1); i += n; } y += 4.5; };
  if (wideOne) put([...heads1, ...SIZES.map(([t]) => t)], body.map((r, i) => [...r, ...more[i]])); else { put(heads1, body); head("Making more or less, in grams", 20); put(["Ingredient", "Half", "As it is", "Double", "Four times"], x.lines.map((q, i) => [plain(q.name), more[i][0], grams(q.g), more[i][1], more[i][2]])); }
  const said = [...(ref ? [`Share is each thing's weight against the ${lower(plain(ref.name))}.`] : []), advice(m, x), ...(priced(x) ? [`About ${usd(priced(x))} for what's in it, at rough shop prices.`] : [])].filter(Boolean).join(" "); if (said) { next(8); y = p.para(A4.x, y, said, room, 2.5); }
  const warn = first(m, findings); if (warn.length) { head("Before you start"); for (const [t, d] of warn) { const both = `${/[?!]$/.test(t) ? t : `${t}:`} ${d}`; next(wrap(both, 3, room).length * 5.1); y = p.para(A4.x, y, both, room, 3) + 1; } }
  const also = besides(s); if (also.length) { head("You also need"); for (const t of also) { const l = wrap(t, 3, room - 4), lead = 4.8 * (k0 < 1 ? 0.93 : 1); next(l.length * lead); p.text(A4.x, y, "-", 3); for (const q of l) { p.text(A4.x + 4, y, q, 3); y += lead; } } y += 0.6; }
  head("How to make it", 18); m.steps.forEach((q, i) => { const text = stop(plain(q.text)), lead = 4.8 * (k0 < 1 ? 0.93 : 1), h = 5.6 + wrap(text, 3, room - 9).length * lead; next(h); p.text(A4.x, y, `${i + 1}.`, 3.5).text(A4.x + 9, y, plain(q.title).replace(/[.:]+$/, ""), 3.5); y += 5.4; for (const t of wrap(text, 3, room - 9)) { p.text(A4.x + 9, y, t, 3); y += lead; } y += k0 < 1 ? 0.8 : 1.2; });
  // Heat and keeping sit side by side, so the card stays on one page if it can.
  const hot = heats(x), half = (room - 10) / 2, keep = stop(cap(plain(x.keeps))), tall = Math.max(hot.reduce((a, t) => a + wrap(t, 3, half).length * 5.1, 0), wrap(keep, 3, hot.length ? half : room).length * 5.1); next(tall + 9); y += 5; const top = y, x2 = A4.x + half + 10; if (hot.length) { p.text(A4.x, top, "How hot", 4.2).line(A4.x, top + 1.8, A4.x + half, top + 1.8, THIN); y = top + 6.2; for (const t of hot) y = p.para(A4.x, y, t, half, 3); } const kx = hot.length ? x2 : A4.x; p.text(kx, top, "Keeping it", 4.2).line(kx, top + 1.8, A4.r, top + 1.8, THIN); p.para(kx, top + 6.2, keep, hot.length ? half : room, 3);
  return { over: y - 28, sheets: sheets.map((q, i) => { const h = heads[i] ?? { number: "", at: 1, of: 1 }, title = sheets.length > 1 ? `Recipe card, ${i + 1} of ${sheets.length}` : "Recipe card"; q.text(A4.x, 283, `${h.number}  Revision ${set.history.at(-1)?.rev ?? "A"}  ${set.date}`, 2.5).text(A4.r, 283, `DRAFT. Worked out by computer, never made for real. ${i + 1}/${sheets.length}`, 2.5, { at: "end" }); return { id: sheets.length > 1 ? `${id}-${i + 1}` : id, number: h.number, title, about: `${makes(x)} ${takes(x)}`, svg: q.svg(`${name}: ${title}`), words: q.words, lines: q.lines, framed: q.framed }; }) };
}
/** A line drawing of the finished thing, for the page and the kit. */
export function portrait(s: Scene): string { const l = finished(s), p = new Page(170, 110), k = Math.min(150 / wideOf(l.box), 98 / tallOf(l.box)); p.show(l, 85, 55, k, { near: 0.3, neighbour: (i) => !!s.b.m.items[i].own }); return p.svg(plain(s.b.m.name)); }
const mixTables = (x: Mix) => { const ref = base(x), share = x.lines.some((q) => q.share !== undefined); return [table(["Ingredient", "Grams", "Kitchen measure", ...(share ? ["Share"] : []), "What it's for"], x.lines.map((q) => [plain(q.name), grams(q.g), q.measure ?? "", ...(share ? [q.share === undefined ? "" : `${num(q.share)}%`] : []), plain(q.role)])), ref ? `Share is each thing's weight against the ${lower(plain(ref.name))}.` : ""]; };
const batches = (m: Machine, x: Mix) => [table(["Grams of", "Half", "As it is", "Double", "Four times"], [...x.lines, ...(x.lines.length > 1 ? [{ name: "All of it", g: x.lines.reduce((a, q) => a + q.g, 0) }] : [])].map((q) => [plain(q.name), grams(q.g / 2), grams(q.g), grams(q.g * 2), grams(q.g * 4)])), advice(m, x)].filter(Boolean);
/** What goes into it, for the guide of something that has more papers than a card. */
export const mixed = (m: Machine, x = m.mix!) => [makes(x), ...mixTables(x), ...batches(m, x), ...heats(x).map((t) => `- ${t}`), `Keeping it: ${stop(plain(x.keeps))}`];
/** The card as Markdown, with everything the sheet has and the checks as well. */
export function cardMd(s: Scene, o: { rev: string; date: string; ask: string; findings: Finding[]; sheet?: string; picture?: string }): string {
  const { m } = s.b, x = m.mix!, out: string[] = [], say = (...l: string[]) => { out.push(...l.filter(Boolean)); }, list = (l: string[]) => say(l.map((t) => `- ${t}`).join("\n")), warn = first(m, o.findings), hot = heats(x), extra = others(m), tips = m.notes.filter((n) => n.level === "ok" && !/^allergens?$/i.test(n.title)), tools = byHand(new Set(m.items.filter((i) => !i.own && i.how !== "buy").map((i) => i.how as never)), new Set(m.items.map((i) => i.mat)), x);
  say(`# ${plain(m.name)}`, `${makes(x)} ${takes(x)}`, o.picture ? `![${plain(m.name)}](${o.picture})` : "", allergens(x, food(m)) ? `**${allergens(x, food(m))}** Read the packets too: some are packed where nuts and milk are.` : "", o.ask ? `Asked for: "${plain(o.ask)}"` : "");
  if (warn.length) { say("## Before you start"); list(warn.map(([t, d]) => `**${stop(t)}** ${d}`)); }
  say("## What goes in", ...mixTables(x), priced(x) ? `About ${usd(priced(x))} for what's in it, at rough shop prices, not quotes.` : ""); const also = besides(s), kept = tools.flatMap((t) => unsaid(t, also)); if (kept.length + also.length) { say("## What you need"); list([...also, ...kept.map(stop)]); }
  say("## How to make it"); m.steps.forEach((q, i) => say(`### ${i + 1}. ${plain(q.title)}`, stop(plain(q.text)))); if (hot.length) { say("## How hot"); list(hot); } say("## Keeping it", stop(cap(plain(x.keeps)))); say("## Making more or less", ...batches(m, x));
  if (extra.length) { say("## What it comes to", "Worked out from tables, not measured."); list(extra.map(stop)); } if (tips.length) { say("## Good to know"); list(tips.map((n) => `**${stop(plain(n.title))}** ${stop(plain(n.detail))}`)); }
  if (o.findings.length) say("## Checks", table(["Check", "Result", "Answer"], o.findings.map((f) => [plain(f.name), verdict(f), plain(f.says)])));
  say(`Revision ${o.rev}, ${o.date}. DRAFT: worked out by computer, and nobody has made it from this card yet.${o.sheet ? ` The card to print is ${o.sheet}.` : ""}`); return out.join("\n\n") + "\n";
}
export const mixRows = (x: Mix): Row[] => x.lines.map((q) => ({ ingredient: plain(q.name), grams: q.g, kitchen_measure: q.measure ?? "", share_percent: q.share ?? "", what_for: plain(q.role), half_g: Number(grams(q.g / 2)), double_g: Number(grams(q.g * 2)), four_times_g: Number(grams(q.g * 4)), price_usd_nominal: q.price ?? "" }));
