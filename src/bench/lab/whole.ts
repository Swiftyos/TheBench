// Put together properly: no two parts drawn in the same place, no made part in loose bits, and nothing held by nothing. The studies, the guardrail and the toolbox all say it in these words.
import type { Kernel } from "../geometry";
import { fasten, type Slack } from "../machine/fasten";
import type { Built, Item } from "../machine/model";
import { hold, scratch } from "./any";
import { crowded, plain, shattered, travels, type Hit } from "./clash";
import { finding, remember, type Finding } from "./finding";
import { holds } from "./held";

const SAME = "Parts in the same place", ONE = "Every part in one piece", HELD = "Everything is held by something";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), count = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] ?? String(n), size = (mm3: number) => (mm3 < 1000 ? `${Math.max(1, Math.round(mm3))} mm³` : `${(mm3 / 1000).toFixed(1)} cm³`), long = (mm: number) => `${mm < 10 ? Math.max(0.1, mm).toFixed(1) : Math.round(mm)} mm`;
const bad = (f: Finding, i?: Item): Finding => ({ ...f, ...(i?.piece ? { piece: i.piece } : {}), ok: false, margin: Math.min(f.margin, 0.99) }), made = (i: Item) => i.how !== "buy" && !i.own;

const still = remember<Hit[]>();
/** Parts on either side of a joint that are already in each other's way before anything moves. */
export const atRest = (kernel: Kernel, b: Built): Hit[] => still.get(b) ?? still.set(b, travels(kernel, b, { rest: true }).still);
/** What the fastening pass found no way to hold. A rough build leaves its screws out, so there the pass is tried on a copy. Undefined where the pass doesn't run: then nobody knows. */
export function loose(b: Built): Slack[] | undefined {
  if (b.m.slack || !b.m.fasten) return b.m.slack; return fasten({ ...b, m: { ...b.m, items: b.m.items.map((i) => ({ ...i })), steps: b.m.steps.map((s) => ({ ...s, items: s.items && [...s.items] })), extras: b.m.extras.map((x) => ({ ...x })) } }).slack;
}
/** What would put a loose part right, going by why the pass gave up on it. */
const cure = (why: string): string => /doesn't touch/.test(why) ? "Move it up against something, or give it a bracket." : /below the feet/.test(why) ? "Lift it off the floor, or make the wall there thick enough to sink the heads." : /comes round/.test(why) ? "Make the wall there thick enough for an insert, or move the holes further from what turns." : /has to come off/.test(why) ? "Draw screw holes for it." : /along an edge/.test(why) ? "Give it a flat tab with room for two screws." : /too thin/.test(why) ? "Make the wall behind it thicker." : /screw's head/.test(why) ? "Clear a space in front of its holes." : /room for a nut/.test(why) ? "Clear a space behind it for a nut, or make the wall thick enough for an insert." : /right length/.test(why) ? "Change how thick the wall behind it is." : /horn/.test(why) ? "Put a flat face up against its horn." : /screw holes?/.test(why) ? "Put something solid behind its holes." : "Give it a flat tab with room for two screws.";

function same(b: Built, hits: { a: number; b: number; deep: number }[]): Finding[] {
  if (b.m.items.length < 2) return []; const { items } = b.m, how = "Every part is checked against its neighbours, with nothing moving. Two that share more than 6 mm³ and 0.12 mm count", limits = "Screws in their holes, shafts in their hubs, cables and soft parts are meant to touch, so they're left out.", /* by name: a left one and a right one are the same fault twice */ kinds = new Map<string, { a: number; b: number; deep: number; n: number }>();
  for (const h of hits) { const key = [plain(items[h.a]), plain(items[h.b])].sort().join(" × "), had = kinds.get(key); if (!had) kinds.set(key, { a: h.a, b: h.b, deep: h.deep, n: 1 }); else { had.n++; if (h.deep > had.deep) Object.assign(had, { a: h.a, b: h.b, deep: h.deep }); } }
  if (!kinds.size) return [finding({ id: "same", name: SAME, value: items.length, limit: Math.max(1, items.length), unit: "parts", better: "more", says: `None. ${items.length === 2 ? "Both" : `All ${items.length}`} parts have their place to themselves.`, how, limits })];
  return [...kinds].sort((p, q) => q[1].deep - p[1].deep).map(([, h]) => { const [p, q] = [items[h.a], items[h.b]], [x, y] = [plain(p), plain(q)], [mine, theirs] = made(q) && !made(p) ? [y, x] : [x, y], one = made(p) !== made(q);
    return bad(finding({ id: `same-${[p.type, q.type].sort().join("-x-")}`, name: SAME, value: h.deep, limit: 0.12, unit: "mm", better: "less", says: `${x === y ? `Two of the same, ${/s$/.test(x) ? x : `${x}s`},` : `The ${x} and the ${y}`} are drawn about ${long(h.deep)} into each other${h.n > 1 ? `, in ${count(h.n)} places` : ""}. ${one ? `Cut room for the ${theirs} in the ${mine}, or move one of them.` : made(p) ? "Move one of them, or cut one to go round the other." : "Move one of them."}`, how, limits }), made(q) && !made(p) ? q : p); });
}
function pieces(kernel: Kernel, b: Built): Finding[] {
  const { items } = b.m, seen = new Set<string>(), list = shattered(kernel, b).filter((l) => !seen.has(plain(items[l.i])) && seen.add(plain(items[l.i]))), n = new Set(items.filter(made).map((i) => i.type)).size, how = "Every part you make is checked for bits that aren't joined to the rest of it";
  if (!list.length) return n ? [finding({ id: "bits", name: ONE, value: n, limit: n, unit: "parts", better: "more", says: n === 1 ? "The one part you make is a single solid piece." : `${n === 2 ? "Both" : `All ${n}`} kinds of part you make are a single solid piece each.`, how })] : [];
  return list.map(({ i, bits }) => { const it = items[i]; return bad(finding({ id: `bits-${it.type}`, name: ONE, value: bits.length + 1, limit: 1, unit: "pieces", better: "less", says: `The ${plain(it)} is drawn as ${count(bits.length + 1)} separate pieces. ${bits.length === 1 ? `The loose one is ${size(bits[0].mm3)}` : bits.length < 4 ? `The loose ones are ${bits.map((p) => size(p.mm3)).join(", ").replace(/, ([^,]*)$/, " and $1")}` : `The ${bits.length} loose ones are ${size(bits.at(-1)!.mm3)} to ${size(bits[0].mm3)}`}. ${it.how === "print" ? "It would come off the printer in bits." : "It can't be made as one part."} Join them up, or take the loose ${bits.length === 1 ? "one" : "ones"} away.`, how }), it); });
}
function hung(kernel: Kernel | undefined, b: Built, hits: { a: number; b: number }[]): Finding[] {
  // A part drawn into another has no face against it for a screw to pull on. That's one fault, not two: the overlap is the one to put right.
  const sunk = new Set(hits.flatMap((h) => [h.a, h.b])), whole = loose(b), list = whole?.filter((s) => !(/doesn't touch/.test(s.why) && [s.i, ...(s.with ?? [])].some((i) => sunk.has(i)))); if (!whole || !list) return []; const { items } = b.m, how = "Every part is looked at for screws, inserts, glue or tape that reach something solid, the way you'd put it together by hand", seen = new Set<string>(), rows: Finding[] = [], known = new Set(whole.flatMap((s) => [s.i, ...(s.with ?? [])]));
  for (const s of list) { const it = items[s.i], half = /^only /.test(s.why), horn = /^nothing is screwed/.test(s.why), id = `${horn ? "idle" : "slack"}-${it.type}`, kind = `${horn}${plain(it)}`; if (seen.has(kind)) continue; seen.add(kind); const all = list.filter((x) => plain(items[x.i]) === plain(it) && /^nothing is screwed/.test(x.why) === horn), others = [...new Set((s.with ?? []).map((i) => plain(items[i])))], n = all.length, name = plain(it);
    rows.push(bad(finding({ id, name: HELD, value: n, limit: 0, unit: "parts", better: "less", says: `${half ? `The ${name} is only half held` : horn ? `The ${name} turns nothing` : `Nothing holds the ${name}`}${n > 1 ? ` (${count(n)} of them)` : ""}: ${s.why}. ${cure(s.why)}${others.length ? ` ${cap(others.length === 1 ? `the ${others[0]} hangs` : `the ${others[0]} and ${count(others.length - 1)} more ${others.length === 2 ? "part hang" : "parts hang"}`)} on it.` : ""}`, how }), it)); }
  // What the pass doesn't look at: parts that say for themselves how they're held, and joints with nothing to turn on. A rough build hasn't got its posts and tape yet, so there it would only mislead.
  if (kernel && b.m.slack) for (const f of holds(kernel, b)) if (!f.ok && !(f.id.startsWith("loose-") && [...known].some((i) => `loose-${items[i].type}` === f.id))) rows.push(bad({ ...f, name: HELD }));
  return rows.length || list.length < whole.length ? rows : [finding({ id: "slack", name: HELD, value: items.length, limit: Math.max(1, items.length), unit: "parts", better: "more", says: `All ${items.length} parts are fixed to something, and every joint has something to turn or slide on.`, how })];
}
const done = remember<{ full: boolean; list: Finding[] }>();
/** One row for each thing that's wrong, or one for each check that finds nothing. Without the solid modeller only what's loose can be told. Nobody ever builds a machine that's only for the simulator, so there's nothing to say about one. */
export function whole(b: Built, kernel?: Kernel): Finding[] {
  if (b.m.only) return []; const had = done.get(b); if (had && (had.full || !kernel)) return had.list; const hits = kernel && b.m.items.length > 1 ? [...crowded(kernel, b), ...atRest(kernel, b)] : [], list = [...(kernel ? [...same(b, hits), ...pieces(kernel, b)] : []), ...(/* the fastening pass doesn't know what a design made from scratch says about itself */ scratch(b) ? hold(b) : hung(kernel, b, hits))]; done.set(b, { full: !!kernel, list }); return list;
}
