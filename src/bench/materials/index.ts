// The material library: every material the Bench may choose, with its real grade, its numbers and the page each came from, what shops sell, how to work it, what holds it and what can hurt you.
// It's about a megabyte of facts, so load it when somebody opens it: `await import("./materials")`. STUFF needs only main.ts, which is small.
import { GROUPS, IDS, MAINS, left, type GroupId, type Main, type MaterialId } from "./main";
import { RULES, limits } from "./rules";
import { HAZARDS } from "./safety";
import { SENSED, SENSES } from "./sensed";
import { SOURCES, type SourceId } from "./sources";
import { KINDS, PROPS, type Cur, type More, type Num, type Prop, type Size } from "./types";
import { job } from "./usual";
import { PRINTS } from "./prints"; import { WOODS } from "./woods"; import { BOARDS } from "./boards"; import { METALS } from "./metals"; import { SOFTMETALS } from "./softmetals"; import { PLASTICS } from "./plastics"; import { FIBRES } from "./fibres"; import { FOAMS } from "./foams"; import { RUBBERS } from "./rubbers"; import { CLOTHS } from "./cloths"; import { LEATHERS } from "./leathers"; import { PAPERS } from "./papers"; import { CLAYS } from "./clays"; import { STONES } from "./stones"; import { CASTS } from "./casts";
export { GROUPS, IDS, left, leftFrom, short, type GroupId, type MaterialId } from "./main";
export { SOURCES, type SourceId } from "./sources";
export { KINDS, PROPS, WAYS, type Num, type Prop, type Size, type Way, type WayId } from "./types";
export { RULES } from "./rules";
export { TOOLS, type ToolId } from "./tools";
export { HAZARDS, type HazardId } from "./safety";
export { usual } from "./usual";

/** `limit` is what it may carry in MPa: `day` for a load that comes and goes, `long` for one that never comes off. Null when nobody prints a strength to work from. */
export type Material = Main & More & { id: MaterialId; limit: { day: number | null; long: number | null } };
const MORE: Record<string, More> = { ...PRINTS, ...WOODS, ...BOARDS, ...METALS, ...SOFTMETALS, ...PLASTICS, ...FIBRES, ...FOAMS, ...RUBBERS, ...CLOTHS, ...LEATHERS, ...PAPERS, ...CLAYS, ...STONES, ...CASTS };
export const MATERIALS = Object.fromEntries(IDS.map((id) => [id, { id, ...MAINS[id], ...MORE[id], num: { ...MORE[id].num, ...SENSED[id] }, gaps: [...MORE[id].gaps, ...SENSES.filter((p) => p !== "through" && !SENSED[id][p])], limit: limits(MAINS[id]) }])) as unknown as Readonly<Record<MaterialId, Material>>;
export const isMaterial = (id: string): id is MaterialId => Object.hasOwn(MATERIALS, id);
export const material = (id: string): Material | undefined => (isMaterial(id) ? MATERIALS[id] : undefined);
export const groups: readonly { id: GroupId; name: string; list: readonly Material[] }[] = (Object.keys(GROUPS) as GroupId[]).map((id) => ({ id, name: GROUPS[id], list: IDS.filter((i) => MAINS[i].in === id).map((i) => MATERIALS[i]) }));

const MAINKEYS = ["rho", "e", "nu", "gives", "pulled", "bent", "squeezed", "hot"] as const satisfies readonly Prop[];
/** Every row printed for a property. The first is the one the Bench uses. */
export const rows = (m: Material, p: Prop): readonly Num[] => { const first = (MAINKEYS as readonly Prop[]).includes(p) ? m[p as (typeof MAINKEYS)[number]] : undefined, rest = m.num[p] ?? []; return first ? [first, ...rest] : rest; };
/** Title and link of a page, or nothing for a number we set ourselves. */
export const source = (id: SourceId | ""): { title: string; url: string } | undefined => (id ? { title: SOURCES[id][0], url: SOURCES[id][1] } : undefined);
/** What we wrote about it in our own words. {key} in any of it stands for a page. */
export const own = (m: Material): string[] => [m.small ?? "", ...m.joins, ...m.wont, ...m.finish, ...m.never, ...m.danger, m.outdoors[1], m.food[1], m.frays?.[1] ?? ""];
/** Every page an entry leans on, once each: the main numbers first, then the rest, the shops, the ways to work it, its dangers and our own words. */
export function sourcesOf(m: Material): SourceId[] {
  const all: (SourceId | "")[] = [...(["rho", "e", "nu", "gives", "pulled", "bent", "squeezed", "day", "long", "heated", "hot", "cost"] as const).flatMap((k) => (m[k] ? [m[k][2]] : [])), ...RULES[m.rule].from, ...Object.values(m.num).flatMap((l) => l.map((r) => r[2])), ...m.facts, ...(m.frays ? [m.frays[2]] : []), ...m.sizes.map((s) => s.from), ...m.ways.flatMap((w) => [w.from, ...(w.also ?? [])]), ...(m.urgent ?? []).map((u) => u[1]), ...m.hazards.flatMap((h) => HAZARDS[h].from), ...[...own(m).join(" ").matchAll(/\{(\w+)\}/g)].map((x) => x[1] as SourceId)];
  return [...new Set(all.filter((x): x is SourceId => !!x))];
}
/** How sure we are of its strength, in a few words. */
export const sureOf = (m: Material): string => { const r = m.day ?? m.gives ?? m.pulled ?? m.bent ?? m.squeezed; return r ? KINDS[r[1]] : "nobody prints one"; };

// ---- money ----
/** Dollars for one of each, from the European Central Bank's rates for 22 December 2026: a euro bought 1.069 dollars, 0.83609 pounds, 7.4757 kroner and 1.5345 Canadian dollars. */
export const RATES: Record<Cur, number> = { USD: 1, GBP: 1.2786, EUR: 1.069, DKK: 0.143, CAD: 0.6966 };
/** A shop's price in dollars, tax added where the page left it off. */
export const dollars = (price: number, cur: Cur, noTax?: boolean) => price * RATES[cur] * (noTax ? 1.2 : 1);
/** What one shop piece costs, the way its page prints it. */
export const priced = (s: Pick<Size, "price" | "cur" | "noTax">): string => (s.price === undefined ? "" : `${{ GBP: "£", EUR: "€", USD: "$", CAD: "C$", DKK: "kr " }[s.cur ?? "GBP"]}${s.price >= 100 && s.price % 1 === 0 ? s.price.toLocaleString("en-GB") : s.price.toFixed(2)}${s.noTax ? " before tax" : ""}`);

// ---- strength in kilograms ----
/** Kilograms that may hang from so many square millimetres of it, or null if nobody prints a strength. `always` is for a load that never comes off, `c` for how hot it gets. */
export function hangs(m: Material, mm2: number, o: { always?: boolean; c?: number } = {}): number | null { const lim = o.always ? m.limit.long : m.limit.day; return lim === null ? null : (lim * mm2 * (o.c === undefined ? 1 : left(m.id, o.c))) / 9.81; }
export type Shelf = { /** mm between the ends it rests on, front to back, and thick. */ span: number; deep: number; thick: number; kg: number; always?: boolean; c?: number };
/** A plank resting on both ends with the weight spread along it. Stress in MPa, sag in mm, and the share of its limit that uses. Its own weight is counted. The sag is the first day's: wood and plastic go on sagging. */
export function shelf(m: Material, s: Shelf): { mpa: number; sag: number | null; used: number | null } {
  const own = (s.span * s.deep * s.thick * m.rho[0]) / 1e9, F = (s.kg + own) * 9.81, mpa = (F * s.span) / 8 / ((s.deep * s.thick ** 2) / 6), lim = s.always ? m.limit.long : m.limit.day;
  return { mpa, sag: m.e ? (5 * F * s.span ** 3) / (384 * m.e[0] * 1000 * ((s.deep * s.thick ** 3) / 12)) : null, used: lim === null ? null : lim === 0 ? Infinity : mpa / (lim * left(m.id, s.c ?? 20)) };
}

// ---- finding one by name ----
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), cut = (t: string) => plain(t).split(/[^a-z0-9]+/).filter(Boolean), stem = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1") : w);
const SMALL = new Set("a an the of for to and or in on with my some any what is that made from out material stuff something".split(" "));
type Entry = { m: Material; whole: Set<string>; at: Map<string, number> };
let book: Entry[] | null = null;
/** Each word an entry is known by, and how much it counts. Its own name counts most, then what shops call it, then its grade and what it's for. */
const index = (): Entry[] => (book ??= IDS.map((id) => { const m = MATERIALS[id], names = [m.name, ...(m.words ?? "").split(","), m.uk ?? "", m.eu ?? "", m.us ?? ""], at = new Map<string, number>(), put = (t: string, v: number) => cut(t).forEach((w) => { const s = stem(w); if (!SMALL.has(w)) at.set(s, Math.max(at.get(s) ?? 0, v)); }); put(m.what, 0.6); put(GROUPS[m.in], 1); put(m.grade, 2); put([m.uk, m.eu, m.us].join(" "), 2.5); put(m.words, 3); put(id, 3); put(m.name, 5); return { m, whole: new Set(names.map((n) => cut(n).map(stem).join(" ")).filter(Boolean)), at }; }));
/** One letter wrong, missing, extra or swapped with its neighbour. */
const near = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1 || a === b) return a === b; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); };
/** Words that mean a whole family rather than one thing. */
const BROAD: Record<string, GroupId[]> = { wood: ["timber", "board"], timber: ["timber"], lumber: ["timber"], hardwood: ["timber"], softwood: ["timber"], board: ["board"], metal: ["metal", "softmetal"], plastic: ["plastic", "print"], filament: ["print"], fabric: ["cloth"], cloth: ["cloth"], textile: ["cloth"], foam: ["foam"], rubber: ["rubber"], paper: ["paper"], rope: ["fibre"], clay: ["clay"], ceramic: ["clay"], stone: ["stone"], leather: ["leather"], fibre: ["fibre"], fiber: ["fibre"] };
/** Cloth, leather, rubber, soft foam, rope, and prints that bend like them. Foam board is light but stiff, so it isn't one. */
export const isSoft = (m: Material) => ["cloth", "rubber", "leather"].includes(m.in) || ["squash", "rope"].includes(m.rule) || (m.in === "print" && !!m.e && m.e[0] < 0.1);
/** What people ask for by what it does, a test for it, and the ones most people mean. The numbers decide, because no entry has to say "see-through" in its text to be so. */
const WISH: [RegExp, (m: Material) => boolean, string][] = [
  [/\b(see|seeing)[ -]?(through|thru)\b|\btransparent\b|\btranslucent\b|\bclear\b/, (m) => !!m.clear, "acrylic poly petgsheet petfilm glass"], [/\bbendy\b|\bflexible\b|\bfloppy\b|\bsquashy\b|\bsquishy\b|\bsoft\b/, isSoft, "rubber tpu silicone eva leather felt cotton"], [/\bstretchy\b|\belastic\b/, (m) => m.in === "rubber" || ["jersey", "shockcord", "tpusoft", "tpu"].includes(m.id), "rubber latex shockcord jersey tpusoft"],
  [/\bmagnetic\b/, (m) => !!m.magnetic, "steel galv tinplate"], [/\bconductive\b|\bconducts\b/, (m) => !!m.conducts, "copper al brass"], [/\b(weather|rot)[ -]?proof\b|\boutdoors?\b|\boutside\b/, (m) => m.outdoors[0] === "yes", "cedar al galv stainless asa"], [/\bfood[ -]?safe\b/, (m) => m.food[0] === "yes", "stainless beech glass"],
  [/\b(heat|fire|flame)[ -]?proof\b|\bheat[ -]?resistant\b/, (m) => (m.hot?.[0] ?? 0) >= 200, "firebrick insulbrick steel"], [/\bfloats?\b|\bfloating\b/, (m) => m.rho[0] < 950, "xps pine balsa"], [/\blightweight\b/, (m) => m.rho[0] < 500, "balsa xps foamcard"],
];
/** Materials by any name, best first: "perspex", "2x4", "S235", "bendy plastic", or by what they're for: "bird box". Forgives a slip of the finger. */
export function find(words: string): Material[] {
  // "Clear plastic" is a wish and a family. "Clear pine" is a name, so if nothing fits the wish it's read as one.
  const said = plain(words), wish = WISH.filter(([r]) => r.test(said));
  if (wish.length) { const rest = wish.reduce((t, [r]) => t.replace(new RegExp(r, "g"), " "), said), fit = (m: Material) => wish.every(([, ok]) => ok(m)), named = byName(words), others = cut(rest).some((w) => !SMALL.has(w)), l = others ? byUse(rest).filter(fit) : IDS.map((id) => MATERIALS[id]).filter(fit); if (l.length) { if (others && job(rest)) return l; const usual = wish[0][2].split(" "), order: string[] = others ? named.map((m) => m.id) : usual, at = (m: Material) => { const i = order.indexOf(m.id); return i < 0 ? order.length : i; }; return l.sort((a, b) => at(a) - at(b)); } }
  return byUse(words);
}
/** "Bird box" is a thing to make, so it means what those are made of. "Oak table" names a wood as well, and then the oak comes first. */
function byUse(words: string): Material[] {
  const j = job(words); if (!j) return byName(words); const all = cut(words).filter((w) => !SMALL.has(w)).map(stem).join(" "), left = cut(plain(words).replace(j.said, " ")).filter((w) => !SMALL.has(w)).map(stem), known = !left.length ? [] : index().filter(({ whole }) => whole.has(all) || left.some((w) => !BROAD[w] && whole.has(w))).map((x) => x.m), named = known.length ? byName(words).filter((m) => known.includes(m)) : [];
  return [...new Set([...named, ...j.ids.map((id) => MATERIALS[id])])];
}
function byName(words: string): Material[] {
  const asked = cut(words).filter((w) => !SMALL.has(w)).map(stem); if (!asked.length) return []; const all = asked.join(" ");
  const wide = asked.length === 1 ? BROAD[all] ?? [] : [];
  const list = index().map(({ m, whole, at }) => { let hits = 0, score = (whole.has(all) ? 12 : 0) + (wide.includes(m.in) ? 20 - wide.indexOf(m.in) * 5 : 0); for (const w of asked) { let best = at.get(w) ?? 0; if (!best) for (const [k, v] of at) { const part = w.length > 2 && k.startsWith(w) ? 0.7 : w.length > 3 && k.includes(w) ? 0.4 : w.length > 4 && k.length > 4 && near(w, k) ? 0.5 : 0; best = Math.max(best, part * v); } if (best) hits++; score += best; } return { m, hits, score }; });
  const most = Math.max(...list.map((x) => x.hits)); return !most && !wide.length ? [] : list.filter((x) => (x.hits === most || x.score >= 12) && x.score > 0.9).sort((a, b) => b.score - a.score).map((x) => x.m);
}
