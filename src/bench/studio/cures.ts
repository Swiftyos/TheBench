// What might put right something a check found in a design made from scratch: first what the finding itself says would cure it, then small changes to the pieces it's about. These are only things to try. Nobody is offered one before it has been built and checked.
import { exactly } from "../draw/build";
import { drawnOf } from "../draw/idea";
import type { Kernel } from "../geometry";
import type { Value } from "../machine/family";
import { couldBe, dims, named, nextSold, sizeSays, soldBy, STEP, swap, type Seen } from "../things/any/edit";
import { stuckBy } from "../things/any/stuck";
import { ROUND, SHEETS, thin, type Given, type Of, type Side } from "../things/pieces";
import type { Check } from "./checks";
import { shifted } from "./drawn";
import { addPiece, countPiece, drewOf, dropPiece, loaded, movePiece, numbers, onIdea, piecesOf, sizePiece, stickPiece, stuffPiece, type Turned } from "./pieces";
import { fromScratch, knobs, turn, type Plan } from "./plan";
import { reprogrammed, solve, spanOf, written } from "./redraw";

/** One thing to try. `says` goes on a button, `did` is what became of it, and `log` is how it's remembered. */
export type Try = { key: string; from: Value; to: Value; says: string; did: string; log: { what: string; pick: string }; plan: Plan; /** The finding itself asked for it, so it may cost something. */ told?: true };
type Idea = { key: string; to: Value; says: string; what: string; pick: string | ((s?: Seen) => string); id?: string; make: () => Turned & { /** What it's called when that's only known once it's worked out. */ as?: { says: string; what: string; pick: string } } };

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1), plain = (t: string) => t.replace(/\.$/, "");
/** Someone who set a size or a material by hand meant it, so that piece is left as it is unless the finding itself says otherwise. */
const theirs = (p: Plan, s: Seen) => p.log.some((x) => x.who === "you" && x.what.toLowerCase() === s.name.toLowerCase());
/** The pieces it's about: the one the finding names and, for two in the same place, the other one too. Its id has both. */
export function about(c: Check, all: Map<string, Seen>): Seen[] {
  const ids = [c.finding?.piece, ...(c.id.startsWith("same-") ? c.id.slice(5).split("-x-") : [])].flatMap((t) => { if (!t) return []; const k = all.has(t) ? t : [...all.keys()].filter((x) => t.startsWith(`${x}-`)).sort((a, b) => b.length - a.length)[0]; return k ? [k] : []; }); return [...new Set(ids)].map((k) => all.get(k)!);
}

type Way = "wide" | "deep" | "tall"; const WAYS: Record<Way, string> = { wide: "Width", deep: "Depth", tall: "Height" }, AXIS: Record<Way, 0 | 1 | 2> = { deep: 0, wide: 1, tall: 2 };
/** How big the whole of it is now: a setting of its own, or for one that was drawn whatever the drawing comes to. */
const span = (p: Plan, key: Way): number => { const d = drewOf(p); return d ? spanOf(d)[AXIS[key]] : Number(knobs(p).find((x) => x.key === key)?.now); };
/** Whether everything somebody set by hand is still what they set it to. */
const untouched = (p: Plan, next: Plan): boolean => { if (!p.locked.length || !drewOf(p)) return true; const was = new Map(knobs(p).map((k) => [k.key, k.now])); return knobs(next).every((k) => !p.locked.includes(k.key) || was.get(k.key) === k.now); };
/** The whole of it wider, deeper or lower, unless somebody set that by hand. */
function whole(p: Plan, key: Way, to: number): Idea[] {
  // One that was drawn has no width of its own, only numbers in the drawing that make it wider. The one that does it is called by its name, and goes to the next mark of its slider.
  const d = drewOf(p); if (d) return Math.abs(to - span(p, key)) > 0.5 ? [{ key: `whole-${key}`, to: Math.round(to), says: "", what: WAYS[key], pick: "", make: () => {
    const none = { plan: p, says: "" }, n = solve(d, null, AXIS[key], to), k = n && knobs(p).find((x) => x.key === n.key); if (!n || !k || !("min" in k) || p.locked.includes(k.key)) return none; const was = Number(k.now), at = (n.to - k.min) / k.step, v = Math.round(Math.min(k.max, Math.max(k.min, k.min + (n.to > was ? Math.ceil(at - 1e-6) : Math.floor(at + 1e-6)) * k.step)) * 1000) / 1000; if (v === was || v < was !== n.to < was) return none;
    const mm = (x: number) => `${x.toLocaleString("en-GB")}${k.unit === "°" ? "°" : k.unit ? ` ${k.unit}` : ""}`; return { plan: numbers(p, { [k.key]: v }, true), says: `The ${low(k.name)} is ${mm(v)} now, ${v > was ? "up" : "down"} from ${mm(was)}.`, as: { says: `Make the ${low(k.name)} ${mm(v)}`, what: k.name, pick: mm(v) } }; } }] : [];
  const k = knobs(p).find((x) => x.key === key), now = Number(k?.now), v = k && "min" in k ? Math.min(k.max, Math.max(k.min, Math.round(to / k.step) * k.step)) : NaN; if (!k || k.locked || p.locked.includes(key) || !(Math.abs(v - now) > 0.5)) return []; const mm = (x: number) => `${Math.round(x).toLocaleString("en-GB")} mm`;
  return [{ key: `whole-${key}`, to: v, says: `Make it ${mm(v)} ${key}`, what: WAYS[key], pick: mm(v), make: () => ({ plan: turn(p, { [key]: v }), says: `It's ${mm(v)} ${key} now, ${v > now ? "up" : "down"} from ${Math.round(now).toLocaleString("en-GB")}.` }) }];
}
/** What the finding says would cure it, as changes. What code can't do by itself, such as "keep it dry", isn't among them. */
function advised(p: Plan, c: Check, all: Map<string, Seen>): Idea[] {
  return (c.finding?.fixes ?? []).flatMap((f, i): Idea[] => {
    const x = f.change, id = String(x.piece ?? ""), s = all.get(id), it = { key: `told-${c.id}-${i}`, to: i, says: plain(f.says) }, of = x.of as Of | undefined;
    const mm = (k: Way) => (typeof x[k] === "number" ? (x[k] as number) : undefined), ground = all.get(String(x.to ?? ""));
    // A plate under the bottom piece, as big as asked for, or as thick as its weight takes.
    if (x.add === "foot") return [{ ...it, what: "Foot", pick: "Put in", make: () => addPiece(p, { name: "foot", shape: "board", size: [mm("deep") ?? null, mm("wide") ?? null, null], ...(ground ? { on: ground.name } : {}), side: "underneath" }) }];
    if (x.add === "weight" && typeof x.kg === "number") { const [a, b] = (ground?.size ?? [150, 150]).map((v) => v * 0.9), round = !!ground && ROUND.has(ground.shape), t = Math.max(2, Math.ceil(x.kg / (7.85e-6 * a * b * (round ? 0.785 : 1)))); return t > 60 ? [] : [{ ...it, what: "Weight", pick: `${x.kg} kg of steel`, make: () => addPiece(p, { name: "weight", shape: round ? "disc" : "board", of: "steel", size: [a, b, t] as Given, ...(ground ? { on: ground.name } : {}), side: "underneath" }) }]; }
    if (x.add === "wall bracket") return [{ ...it, what: "Wall brackets", pick: "2 put in", make: () => addPiece(p, { name: "wall bracket", of: "steel", count: 2, ...(ground ? { on: ground.name } : {}), side: "back", spot: "near the top" }) }];
    if (typeof x.out === "number") { const key: Way = mm("wide") ? "wide" : "deep", size = mm(key) ?? 0, k = span(p, key); return size > 2 * x.out ? whole(p, key, (k * size) / (size - 2 * x.out)) : []; }
    if (typeof x.back === "number") return whole(p, "deep", span(p, "deep") + x.back);
    if (x.add) { const name = String(x.add), to = String(x.to ?? ""), on = all.get(to)?.name, /* What it's to catch or keep off stands on the new piece from now on, not beside it. */ over = /\bcup$/.test(name) ? [...all.values()].find((q) => q.on.includes(to) && /\bcandles?$/i.test(q.name)) : undefined, side = over ? undefined : /\b(?:liner|lining|cup|sleeve)$/.test(name) ? ("inside" as Side) : undefined;
      return [{ ...it, what: cap(name), pick: "Put in", make: () => { const t = addPiece(p, { name, ...(of ? { of } : {}), ...(on ? { on } : {}), ...(over && over.n > 1 ? { count: over.n } : {}), ...(side ? { side } : {}) }); return over && t.id ? { plan: movePiece(t.plan, over.id, { on: t.id, side: "inside" }).plan, says: t.says } : t; } }]; }
    if (x.where === "outside" && p.made) { const made = { ...p.made, where: "outside" as const }; return [{ ...it, what: "Used", pick: "Outdoors only", make: () => ({ plan: { ...p, made }, says: "It's for outdoors only now." }) }]; }
    if (x.bears === "a person") return [{ ...it, what: "The most it has to hold", pick: "120 kg: a person", make: () => ({ plan: loaded(p, 120, "a person"), says: "It's sized to hold a person now, 120 kg." }) }];
    if (!s) return []; const one = { ...it, id, what: cap(s.name) };
    if (of) return [{ ...one, pick: cap(of), make: () => stuffPiece(p, id, of) }];
    if (x.swap || x.spec) { const name = x.swap ? String(x.swap) : `${x.spec} ${low(s.name)}`; return [{ ...one, pick: cap(name), make: () => onIdea(p, (i) => swap(i, id, name, !x.swap)) }]; }
    const by = stuckBy(x.fix); if (by) return [{ ...one, pick: by === "sewn" ? "Sewn on" : `Stuck on with ${by}`, says: `${by === "sewn" ? "Sew" : "Stick"} ${named(s)} on${by === "sewn" ? "" : ` with ${by}`}`, make: () => stickPiece(p, id, by) }];
    if (typeof x.count === "number") { const n = x.count; return [{ ...one, pick: `${n} of them`, make: () => countPiece(p, id, n) }]; }
    if (x.gap === 0 && ground) return [...new Set<Side>([s.side, "top"])].map((side): Idea => ({ ...one, key: `place-${id}`, to: `${side} ${ground.id}`, pick: "Moved", make: () => movePiece(p, id, { on: ground.id, side }) }));
    if (mm("wide") || mm("deep") || mm("tall")) return [{ ...one, pick: (q) => (q ? sizeSays(q.shape, q.size) : "Another size"), make: () => sizePiece(p, id, Object.fromEntries((["wide", "deep", "tall"] as const).flatMap((k) => (mm(k) ? [[k, mm(k)!]] : [])))) }];
    // Every piece big enough not to be swallowed, or a cord too short to go round a neck.
    if (typeof x.least === "number") { const k = Math.max(1.02, x.least / [...s.size].sort((a, b) => a - b)[1]); return [{ ...one, pick: (q) => (q ? sizeSays(q.shape, q.size) : "Bigger"), make: () => sizePiece(p, id, k) }]; }
    if (typeof x.most === "number") { const d = dims(s.shape, s.size).reduce((a, b) => (b.mm > a.mm ? b : a)), to = x.most - 5; return [{ ...one, pick: `${to} mm long`, make: () => sizePiece(p, id, Object.fromEntries(d.sets.map((k) => [k, to]))) }]; }
    return [];
  });
}

const PLACES: [Side, string][] = [["top", "on top"], ["left", "on the left"], ["right", "on the right"], ["front", "on the front"], ["back", "on the back"], ["underneath", "underneath"]], STRONG: Of[] = ["plywood", "hardwood", "aluminium", "steel"];
/** Small changes to one piece, the gentlest first. */
function nearby(p: Plan, c: Check, s: Seen): Idea[] {
  const id = s.id, who = named(s), what = cap(s.name), set = theirs(p, s), of = (q?: Seen) => (q ? sizeSays(q.shape, q.size) : "Another size"), size = (by: number, says: string): Idea => ({ key: `size-${id}`, to: Math.round(by * 100) / 100, says: `Make ${who} ${says}`, what, pick: of, id, make: () => sizePiece(p, id, by) }), put = PLACES.filter(([to]) => to !== s.side).map(([side, says]): Idea => ({ key: `place-${id}`, to: side, says: `Put ${who} ${says}`, what, pick: cap(says), id, make: () => movePiece(p, id, { side }) }));
  const bit = size(STEP, "a bit bigger"), less = size(1 / STEP, "a bit smaller"), third = size(STEP ** 2, "a third bigger"), quarter = size(1 / STEP ** 2, "a quarter smaller");
  // Two in the same place, or one that nothing holds: it may only be a millimetre out.
  if (/^(?:same|bits|slack|idle|loose|bare|hold)-/.test(c.id)) return [...(set || s.shape === "bought" ? [] : [less, bit]), ...put, ...(set || s.shape === "bought" ? [] : [quarter, third])];
  if (c.group !== "strength" || s.shape === "bought") return [];
  // Too weak, or it bends too far. A board gets the next thickness a shop has.
  const t = thin(s.size), next = SHEETS.has(s.shape) || soldBy(s) ? nextSold(s.of, s.size[t], true) : undefined, thick = next && next < s.size[t] * 2.5 ? [{ key: `thick-${id}`, to: next, says: `Make ${who} ${next} mm thick`, what, pick: of, id, make: () => sizePiece(p, id, { [(["deep", "wide", "tall"] as const)[t]]: next }) }] : [], stuff = STRONG.filter((o) => o !== s.of && couldBe(s).includes(o)).map((o): Idea => ({ key: `stuff-${id}`, to: o, says: `Make ${who} ${o}`, what, pick: cap(o), id, make: () => stuffPiece(p, id, o) })), more: Idea[] = s.n > 1 ? [{ key: `count-${id}`, to: s.n + 1, says: `Use ${s.n + 1} of them`, what, pick: `${s.n + 1} of them`, id, make: () => countPiece(p, id, s.n + 1) }] : [];
  return set ? [...more] : [...thick, ...(thick.length ? [] : [bit]), ...more, ...stuff, third];
}
/** A piece that touches nothing. If that's because the one it was on has been taken out, it can go as well. If it was drawn that way, the bench knows how far out it is and which way, so its line in the drawing gets that move in front of it. */
export function* drawnIn(kernel: Kernel, p: Plan, c: Check): Generator<Try> {
  const d = drewOf(p); if (!d || !/^drawn-/.test(c.id)) return; const all = drawnOf(d), f = exactly(kernel, all).exact.faults.find((x) => x.says === c.says), it = f && all.pieces.find((x) => x.line === f.line); if (!f?.move || !it) return;
  const over = d.draw.over ?? {}, gone = Object.keys(over).filter((id) => over[id].out); if (gone.length) { const whole = drawnOf({ ...d, draw: { ...d.draw, over: Object.fromEntries(Object.entries(over).filter(([id]) => !gone.includes(id))) } }); if (!exactly(kernel, whole).exact.faults.some((x) => x.move && x.line === f.line)) { const t = dropPiece(p, it.id); if (t.plan !== p) yield { key: `out-${it.id}`, from: true, to: false, says: `Take out the ${low(it.name)} as well`, did: `Took out the ${low(it.name)} as well.`, log: { what: cap(it.name), pick: "Taken out" }, plan: t.plan, told: true }; } }
  const next = shifted(written(d.draw), f, spanOf(d)); if (!next) return;
  // The drawing's own axes: x to the right as you face it, y away from you, z up.
  const [x, y, z] = f.move, l = [[x, "to the right", "to the left"], [y, "back", "forward"], [z, "up", "down"]] as const, go = l.filter(([v]) => Math.abs(v) > 0.05), way = `${Math.round(Math.hypot(x, y, z) * 10) / 10} mm${go.length === 1 ? ` ${go[0][0] > 0 ? go[0][1] : go[0][2]}` : ", to where it touches"}`, name = low(it.name); yield { key: `drawn-${it.id}`, from: 0, to: way, says: `Move the ${name} ${way}`, did: `The ${name} moved ${way}.`, log: { what: cap(it.name), pick: `Moved ${way}` }, plan: reprogrammed(p, next), told: true };
}
/** Where a piece really went, for the button and for the log: asked to go on top, it may have ended up on the left. */
const went = (did: string): { says: string; pick: string } | undefined => { const sat = /^(The .+?) sits? (.+?) now\./.exec(did), slid = /^(The .+?) moved (.+?)\.(?: |$)/.exec(did); return sat ? { says: `Put ${low(sat[1])} ${sat[2]}`, pick: cap(sat[2]) } : slid ? { says: `Move ${low(slid[1])} ${slid[2]}`, pick: `Moved ${slid[2]}` } : undefined; };
/** Things to try for one fault, the likeliest first, each worked out only when it's asked for. Nothing for a design that isn't made piece by piece, or for a fault no change of size or place could cure. */
export function* toTry(p: Plan, c: Check, /** Only for what's wrong with a drawing itself. */ kernel?: Kernel): Generator<Try> {
  if (!fromScratch(p)) return; if (/^drawn-/.test(c.id)) { if (kernel) yield* drawnIn(kernel, p, c); return; } const all = piecesOf(p), l = about(c, all).filter((s) => !s.circuit), rows = /^(?:safe|stand)-/.test(c.id) ? [] : l.map((s) => nearby(p, c, s)), deep = Math.max(0, ...rows.map((r) => r.length)), list = [...advised(p, c, all)];
  for (let i = 0; i < deep; i++) for (const r of rows) if (r[i]) list.push(r[i]);
  // It falls over too easily: a wider or a lower one doesn't.
  if (/^stand-/.test(c.id)) { const now = (k: Way) => span(p, k); for (const by of [STEP, STEP ** 2]) list.push(...whole(p, "deep", now("deep") * by), ...whole(p, "wide", now("wide") * by), ...whole(p, "tall", now("tall") / by)); }
  const seen = new Set<string>(); for (const x of list) { let t: ReturnType<Idea["make"]>; try { t = x.make(); } catch { continue; } if (t.plan === p || seen.has(t.says) || (!x.key.startsWith("told-") && !untouched(p, t.plan))) continue; seen.add(t.says); const s = x.id ? piecesOf(t.plan).get(x.id) : undefined, to = x.key.startsWith("place-") ? went(t.says) : undefined; yield { key: x.key, from: 0, to: x.to, says: to?.says ?? t.as?.says ?? x.says, did: t.says, log: { what: t.as?.what ?? x.what, pick: to?.pick ?? t.as?.pick ?? (typeof x.pick === "string" ? x.pick : x.pick(s)) }, plan: t.plan, ...(x.key.startsWith("told-") ? { told: true } : {}) }; }
}
