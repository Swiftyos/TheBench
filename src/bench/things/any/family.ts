// A design made from scratch, treated like every other kind of thing on the bench: it has a few settings (how big, what it's made of, how many of each part), it builds, it saves, and it travels in a link.
import type { Family, Set, Slot } from "../../machine/family";
import type { Vec } from "../../sim/engine";
import { exactly } from "../../draw/build";
import { drawnOf, drawnWith, isDrawn, slotsOf, type Drawing, type Over } from "../../draw/idea";
import { design, type Known } from "../free";
import { MOVES, OF, SHAPES, SIDES, SPOTS, type Given, type Of } from "../pieces";
import type { Named } from "../words";
import { partById } from "../../parts/catalog";
import { stuckBy } from "./stuck";
import { unwired } from "./live";
import { wholeOf } from "./index";
import { WAYS, type Holds, type Idea, type Where } from "./way";

/** The way a plan is marked when its design isn't one of the ready-made kinds. */
export const SCRATCH = "one-off";
const SMALLEST = 5, BIGGEST = 8000, WHERE: Where[] = ["desk", "floor", "wall", "hung", "outside", "hand", "body", "water"];
/** What a whole thing can be made of, and what somebody choosing would want to know about each. */
const STUFFS: Partial<Record<Of, string>> = { wood: "pine boards: cheap, light and easy to work", plywood: "plywood: flat, strong and good for cutting shapes", hardwood: "oak: hard, heavy and handsome", bamboo: "bamboo: light and stiff", cardboard: "cardboard: nearly free, cut with a knife", card: "thin card: folds and glues", paper: "paper", "papier-mâché": "papier-mâché: any shape, light", "printed plastic": "3D printed plastic: any shape", "clear plastic": "clear acrylic sheet", steel: "steel: strong and heavy", aluminium: "aluminium: light metal that doesn't rust", brass: "brass", copper: "copper", glass: "glass, cut by a shop", clay: "clay, fired in a kiln", concrete: "cast concrete: heavy, lives outdoors", stone: "stone", plaster: "cast plaster", foam: "foam sheet: light and soft", felt: "wool felt", cloth: "cloth", leather: "leather", rubber: "rubber", cork: "cork", wax: "wax" };
const step = (v: number) => (v < 100 ? 1 : v < 1000 ? 5 : 10), few = (p: Named) => (p.count ?? 1) > 1 && (p.count ?? 1) <= 24, idOf = (p: Named, i: number) => p.id ?? `p${i + 1}`;
const known = new WeakMap<Idea, Family>();

/** What the checks want to know about it, besides its pieces. */
export const knownOf = (i: Idea): Known => ({ ask: i.ask, thing: i.thing, works: i.works, where: i.where, ...(i.bears ? { bears: i.bears } : {}), ...(i.hot === undefined ? {} : { hot: i.hot }), ...(i.out || i.where === "outside" ? { out: true } : {}), ...(i.wet || i.where === "water" ? { wet: true } : {}), ...(i.food ? { food: true } : {}), ...(i.child ? { child: true } : {}) });
/** The idea with a set of choices filled in. */
export function chosen(idea: Idea, v: Set): Idea {
  if (isDrawn(idea)) return drawnWith(idea, v);
  const of = String(v.of) in OF ? (v.of as Of) : idea.of, W: Vec = [Number(v.deep), Number(v.wide), Number(v.tall)], by = W.map((x, a) => x / idea.W[a]), grew = by.some((k) => Math.abs(k - 1) > 1e-6), parts = idea.parts.map((p, i) => { const n = v[`n-${idOf(p, i)}`], q = grew && p.like ? { ...p, like: p.like.map((x, a) => x * by[a]) as Vec } : p; return typeof n === "number" && n !== p.count ? { ...q, count: n } : q; }), kg = typeof v.load === "number" ? v.load : undefined;
  return { ...idea, W, of, parts, ...(kg === undefined || !idea.bears ? {} : { bears: { ...idea.bears, kg, ...(kg === idea.bears.kg ? {} : { guess: undefined }) } }) };
}
/** The family of one: everything the bench does with a kind of thing works on this one design. */
export function scratch(idea: Idea): Family {
  const had = known.get(idea); if (had) return had; const size = (id: string, name: string, says: string, v: number): Slot => { const s = step(v), usual = Math.max(SMALLEST, Math.round(v / s) * s); return { id, name, says, unit: "mm", min: Math.max(SMALLEST, Math.round((usual * 0.3) / s) * s), max: Math.min(BIGGEST, Math.round((usual * 3) / s) * s), step: s, usual }; };
  const made: Slot = { id: "of", name: "Made of", says: "what most of it is made of", pick: { ...STUFFS, ...(idea.of in STUFFS ? {} : { [idea.of]: idea.of }) } as Record<string, string>, usual: idea.of }, load: Slot[] = idea.bears ? [{ id: "load", name: "Holds", says: `the most weight on it: ${idea.bears.says}`, unit: "kg", min: 0, max: Math.max(20, Math.round(idea.bears.kg * 4)), step: idea.bears.kg < 5 ? 0.1 : 1, usual: idea.bears.kg }] : [];
  const slots: Slot[] = isDrawn(idea) ? [/* Whatever they said about its size is where its sliders start. */ ...slotsOf(idea.draw.prog).map((x) => { const said = idea.draw.set?.[x.id.slice(2)]; return said === undefined || !("min" in x) ? x : { ...x, usual: said, min: Math.min(x.min, said), max: Math.max(x.max, said) }; }), made, ...load] : [size("tall", "Height", "how tall the whole thing is", idea.W[2]), size("wide", "Width", "how wide it is, left to right", idea.W[1]), size("deep", "Depth", "how deep it is, front to back", idea.W[0]), made, ...load,
    ...idea.parts.flatMap((p, i): Slot[] => (few(p) ? [{ id: `n-${idOf(p, i)}`, name: p.name.charAt(0).toUpperCase() + p.name.slice(1), says: `how many: ${p.name}`, min: 1, max: Math.max(8, p.count! * 2), step: 1, usual: p.count! }] : [])).slice(0, 8)];
  const f: Family = { id: SCRATCH, name: idea.thing.charAt(0).toUpperCase() + idea.thing.slice(1), what: idea.thing, slots, ready: [], build(v, look, _, kernel, shop) { const now = chosen(idea, v), o = { id: SCRATCH, name: idea.name, kernel, known: knownOf(now), ...(shop ? { shop } : {}) }; if (isDrawn(now) && !kernel) throw new Error("The solid modeller isn't loaded yet."); const { m } = isDrawn(now) ? design(exactly(kernel!, drawnOf(now)), look, { ...o, kernel: kernel! }) : design(wholeOf(now), look, o), todo = unwired(!!now.electric, m.items.flatMap((i) => (i.how === "buy" ? [i.name] : []))); if (todo) m.notes.push(todo); return m; } }; known.set(idea, f); return f;
}

// ---- nothing that comes in from a link or a file is trusted ----
const text = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most) : ""), num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v), held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), one = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list.includes(v as T) ? (v as T) : undefined), stuff = (v: unknown) => (typeof v === "string" && Object.hasOwn(OF, v) ? (v as Of) : undefined);
const three = (v: unknown): Vec | undefined => (Array.isArray(v) && v.length === 3 && v.every((x) => num(x) && x > 0) ? (v.map((x) => held(x as number, 0.3, BIGGEST)) as Vec) : undefined);
function part(raw: unknown): Named[] {
  const r = raw as Record<string, unknown> | null, name = text(r?.name, 48); if (!r || !name) return []; const size = Array.isArray(r.size) && r.size.length === 3 && r.size.some(num) ? (r.size.map((x) => (num(x) && x > 0 ? held(x, 0.3, BIGGEST) : null)) as Given) : undefined, id = typeof r.id === "string" && /^[a-z][a-z0-9-]{0,48}$/.test(r.id) ? r.id : undefined;
  const p: Named = { name, count: num(r.count) ? held(Math.round(r.count), 1, 60) : undefined, on: text(r.on, 48) || undefined, side: one(r.side, SIDES), does: text(r.does, 160) || undefined, id, size, like: three(r.like), of: stuff(r.of), shape: typeof r.shape === "string" && Object.hasOwn(SHAPES, r.shape) ? (r.shape as Named["shape"]) : undefined, spot: one(r.spot, SPOTS), moves: one(r.moves, MOVES), color: typeof r.color === "string" && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color.toLowerCase() : undefined, role: typeof r.role === "string" && /^[a-z][a-z-]{0,30}$/.test(r.role) ? r.role : undefined, says: text(r.says, 60) || undefined, part: typeof r.part === "string" ? partById(r.part)?.id : undefined, stuck: stuckBy(r.stuck), shift: Array.isArray(r.shift) ? r.shift.slice(0, 60).map((v): Vec => (Array.isArray(v) && v.length === 3 && v.every(num) ? (v.map((x) => held(x as number, -BIGGEST, BIGGEST)) as Vec) : [0, 0, 0])) : undefined };
  return [Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as Named];
}
/** A drawing is run by the bench's own reader, which can only draw. So its words stay as they are, apart from what no drawing needs, and it can't be longer than the reader takes. */
function drawing(raw: unknown): Drawing | undefined {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object" || typeof r.prog !== "string" || !r.prog.trim() || r.prog.length > 24000) return undefined; const prog = r.prog.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " "), pairs = (v: unknown): [string, any][] => (v && typeof v === "object" ? Object.entries(v).slice(0, 80) : []);
  const set = Object.fromEntries(pairs(r.set).filter(([k, v]) => /^[A-Za-z_][A-Za-z0-9_]{0,40}$/.test(k) && num(v)).map(([k, v]) => [k, held(v, -BIGGEST * 2, BIGGEST * 2)])), over = Object.fromEntries(pairs(r.over).flatMap(([k, v]): [string, Over][] => { if (!/^[a-z][a-z0-9-]{0,48}$/.test(k) || !v || typeof v !== "object") return []; const o: Over = { ...(stuff(v.of) ? { of: stuff(v.of) } : {}), ...(typeof v.color === "string" && /^#[0-9a-f]{6}$/i.test(v.color) ? { color: v.color.toLowerCase() } : {}), ...(v.out === true ? { out: true as const } : {}) }; return Object.keys(o).length ? [[k, o]] : []; }));
  return { prog, ...(Object.keys(set).length ? { set } : {}), ...(Object.keys(over).length ? { over } : {}) };
}
/** Every field checked, whatever isn't known left off. Nothing at all if there's nothing in it to build. */
export function cleanIdea(raw: unknown): Idea | undefined {
  const r = raw as Record<string, any> | null; if (!r || typeof r !== "object") return undefined; const drew = drawing(r.draw), parts = (Array.isArray(r.parts) ? r.parts.slice(0, 60) : []).flatMap(part), W = three(r.W), of = stuff(r.of); if ((!parts.length && !drew) || !W || !of) return undefined; const thing = text(r.thing, 80) || parts[0]?.name || "thing", flag = (k: string) => (r[k] === true ? { [k]: true } : {}), size = three(r.holds?.size);
  const holds: Holds | undefined = size && text(r.holds.name, 60) ? { name: text(r.holds.name, 60), size, kg: num(r.holds.kg) ? held(r.holds.kg, 0, 2000) : 0.1, n: num(r.holds.n) ? held(Math.round(r.holds.n), 1, 200) : 1, ...(r.holds.round === true ? { round: true } : {}) } : undefined;
  return { name: text(r.name, 40) || thing, ask: text(r.ask, 1000), thing, works: text(r.works, 240), ...(text(r.shows, 60) ? { shows: text(r.shows, 60) } : {}), way: typeof r.way === "string" && Object.hasOwn(WAYS, r.way) ? (r.way as Idea["way"]) : "case", of, W, where: one(r.where, WHERE) ?? "desk", parts: drew ? [] : parts, ...(drew ? { draw: drew } : {}), ...(holds ? { holds } : {}), ...(num(r.bears?.kg) && r.bears.kg > 0 ? { bears: { kg: held(r.bears.kg, 0, 5000), says: text(r.bears.says, 60) || "what goes on it", ...(r.bears.always === true ? { always: true } : {}), ...(r.bears.guess === true ? { guess: true } : {}) } } : {}), ...(num(r.hot) ? { hot: held(r.hot, -80, 2000) } : {}), ...flag("out"), ...flag("wet"), ...flag("food"), ...flag("child"), ...flag("electric"), ...(num(r.next) ? { next: held(Math.round(r.next), 1, 9999) } : {}) };
}
