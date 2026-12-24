// Looks for better versions of a design that already works. It sets the numbers, builds the whole thing, measures it, learns from what came out and tries again. What the thing is for never changes, only how it does it.
import type { Kernel } from "../geometry";
import type { Value } from "../machine/family";
import type { Solid } from "../machine/solid";
import { searching, type Found, type Goal, type Trial, type Var, type X } from "../machine/search";
import type { Engine } from "../sim/engine";
import { drawnOf } from "../draw/idea";
import { miss, mustSays } from "./brief";
import { quick, strong, trial, wired, worst, type Check } from "./checks";
import { changeSays, sideEffects, spent, unfinished } from "./fixes";
import { drewOf } from "./pieces";
import { build, familyOf, knobs, measures, say, trimOf, turn, WAY, type Knob, type Made, type Measure, type Must, type Plan } from "./plan";
import { alters, drawn, may } from "./style";

/** Settings the search may turn: how a thing does its job, never the job itself. Anything not named here is left alone. */
const FREE: Record<string, string[]> = {
  /* More motors is rarely the answer: a bigger, slower propeller nearly always is. */ drone: ["prop", "minutes"], plane: ["span", "minutes", "skin"], jet: ["span", "fuel", "shape"], vtol: ["span", "minutes"], heli: ["size", "long"], jetpack: ["minutes"], rocket: ["tube", "fins"], launcher: ["stages", "fuel", "tube"], cobot: ["speed"],
  legs: ["tall", "servo"], wheels: ["size", "speed"], cushion: ["speed"], arm: ["joints", "speed"], pantilt: ["speed"], turntable: ["speed"], solar: ["watts"], suntop: ["watts"], head: ["size"], arms: ["long"],
  cabinet: ["of"], table: ["of", "legs"], liftdesk: ["of"], "own-bike": ["watts"], "scooter-frame": ["wheel"], "board-frame": ["long", "wheel"], "boat-hull": ["long"], "twin-hull": ["long"], "wind-rotor": ["span"], "sun-tracker": ["axes"],
};
/** Also about the job, so these only move when somebody asks for more of something. A style is a matter of taste, so it isn't here at all. */
const WIDE: Record<string, string[]> = {
  drone: ["rotors"], jet: ["engine"], cobot: ["payload", "reach"], arm: ["reach"], post: ["tall"], "kart-frame": ["speed"], "sub-hull": ["speed"], sorter: ["speed"], plotter: ["speed"], folder: ["pace"], "own-bike": ["range", "speed"], "scooter-frame": ["range", "speed"], "board-frame": ["range", "speed"], "boat-hull": ["speed"], "twin-hull": ["speed"], printer: ["speed"], mill: ["feed"], curtain: ["fast"], blind: ["fast"], launcher: ["far"],
};
/** The case round the works is only as big as it has to be, so its size is free unless it's the thing itself. */
const CASE = ["long", "wide", "tall", "of"];
export const free = (p: Plan, wide = false): Knob[] => { const f = familyOf(p); return knobs(p).filter((k) => { const id = k.key.split(".").pop()!, kind = k.kind ?? ""; return !k.locked && !("yes" in k) && (FREE[kind]?.includes(id) || (wide && WIDE[kind]?.includes(id)) || (!f && k.key.startsWith("case.") && CASE.includes(id))); }).filter((k) => ("pick" in k ? Object.keys(k.pick).length > 1 : "max" in k && k.max > k.min)); };
/** The same settings with only the choices a search may make. What it looks like is somebody's choice, so anything that changes that is only there when `bold`. */
const within = (ks: Knob[], own: boolean, bold: boolean): Knob[] => ks.flatMap((k): Knob[] => { if (!("pick" in k)) return [k]; const to = Object.keys(k.pick).filter((v) => { const m = v === String(k.now) ? "yes" : may(k, v, own); return m === "yes" || (bold && m === "last"); }); return to.length > 1 ? [{ ...k, pick: Object.fromEntries(to.map((v) => [v, k.pick[v]])) }] : []; });
const varOf = (k: Knob): Var => ("pick" in k ? { id: k.key, pick: Object.keys(k.pick) } : { id: k.key, min: (k as { min: number }).min, max: (k as { max: number }).max, step: (k as { step: number }).step });
/** One word for being best at something. */
const BEST: Record<string, string> = { kg: "Lightest", price: "Cheapest", minutes: "Runs longest", speed: "Fastest", top: "Fastest flat out", cruise: "Fastest cruise", range: "Goes furthest", long: "Shortest", wide: "Narrowest", tall: "Lowest", lift: "Most lift", thrust: "Most push", load: "Carries most", payload: "Carries most", stall: "Gentlest", watts: "Thriftiest", parts: "Fewest parts" };
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

// ---- when somebody says what may change ----
/** A setting the search may change, by its id or its name, and how far. Without `low` and `high` it stays in a sensible band round what it is now. `among` is for a setting that's a choice. */
export type Vary = { key: string; low?: number; high?: number; among?: string[] };
/** Something measured that has to stay on the right side of a number. `~` is about that number, within 8%. */
export type Hold = { id: string; op: ">=" | "<=" | "~"; value: number };
/** What can be varied, for a page or a model to choose from: where it is now, and how far the search would take it if nobody said. */
export type Range = { key: string; name: string; says: string; now: Value; unit?: string; low?: number; high?: number; step?: number; among?: string[] };
const tidy = (v: number) => Math.round(v * 1e6) / 1e6, /** The job itself, which is held and never varied. */ JOB = /^load$|(^|\.)limit$/;
const canTurn = (k: Knob) => !("yes" in k) && !WAY.test(k.key) && !JOB.test(k.key) && ("pick" in k ? Object.keys(k.pick).length > 1 : "max" in k && k.max > k.min);
/** The same setting with less room: whole steps between these two, or only these choices. Nothing when that leaves no choice. */
function narrowed(k: Knob, low?: number, high?: number, among?: string[]): Knob | null {
  if ("pick" in k) { const to = Object.keys(k.pick).filter((v) => !among || among.includes(v) || v === String(k.now)); return to.length > 1 ? { ...k, pick: Object.fromEntries(to.map((v) => [v, k.pick[v]])) } : null; } if (!("min" in k)) return null;
  const s = k.step, up = Math.max(0, Math.ceil(((low ?? k.min) - k.min) / s - 1e-6)), down = Math.floor((Math.min(high ?? k.max, k.max) - k.min) / s + 1e-6), min = tidy(k.min + up * s), max = tidy(k.min + down * s); return max > min ? { ...k, min, max } : null;
}
/** How far to go when nobody says. A setting of the bench's own already has a sensible range, and so has a size whoever drew it gave one. Any other size in a drawing goes from about two thirds of what it is to half as much again. */
function band(p: Plan, k: Knob): Knob | null {
  if (!("min" in k) || !k.key.startsWith("s-")) return narrowed(k); const d = drewOf(p), said = d && drawnOf(d).knobs.find((x) => `s-${x.name}` === k.key); if (!said || said.range) return narrowed(k);
  const v = Number(k.now), room = k.step === 1 && !k.unit ? Math.max(1, Math.round(v / 2)) : 0; return narrowed(k, room ? v - room : v * 0.65, room ? v + room : v * 1.5);
}
/** Everything that could be varied on this one. What the person asked for stays put, so it isn't here. */
export const ranges = (p: Plan): Range[] => knobs(p).flatMap((k): Range[] => { const b = !k.locked && canTurn(k) ? band(p, k) : null; return b ? [{ key: b.key, name: b.name, says: b.says, now: b.now, ...("pick" in b ? { among: Object.keys(b.pick) } : "min" in b ? { ...(b.unit ? { unit: b.unit } : {}), low: b.min, high: b.max, step: b.step } : {}) }] : []; });
/** The settings somebody named, each with the room it was given. `held` are ones that stay as the person asked, and `wrong` says in words what's the matter with the rest. */
export function varying(p: Plan, vary: Vary[]): { ks: Knob[]; held: string[]; wrong: string[] } {
  const all = knobs(p), ks = new Map<string, Knob>(), held: string[] = [], wrong: string[] = []; for (const v of vary) {
    const t = v.key.trim().toLowerCase(), k = all.find((x) => x.key.toLowerCase() === t) ?? all.find((x) => x.key.toLowerCase() === `s-${t}`) ?? all.find((x) => x.name.toLowerCase() === t || x.key.toLowerCase().endsWith(`.${t}`)); if (!k) { wrong.push(`There's no setting called "${v.key}".`); continue; }
    if (k.locked) { held.push(k.name); continue; } if (!canTurn(k)) { wrong.push(`${k.name} is part of the job, so the search leaves it alone.`); continue; } const odd = "pick" in k ? v.among?.find((x) => !Object.hasOwn(k.pick, x)) : undefined; if (odd !== undefined) { wrong.push(`${k.name} can't be "${odd}". It can be: ${Object.keys((k as { pick: object }).pick).join(", ")}.`); continue; }
    if (v.low !== undefined && v.high !== undefined && !(v.high > v.low)) { wrong.push(`${k.name} can't go from ${v.low} to ${v.high}. The first has to be the smaller.`); continue; } const b = v.low === undefined && v.high === undefined && !v.among ? band(p, k) : narrowed(k, v.low, v.high, v.among); if (b) ks.set(k.key, b); else wrong.push(`${k.name} has no room to move there.${"min" in k ? ` It can be ${tidy(k.min)} to ${tidy(k.max)}${k.unit ? ` ${k.unit}` : ""}.` : ""}`);
  } return { ks: [...ks.values()], held, wrong };
}
/** The numbers it's held to while this search runs, on top of the ones it's always held to. */
const holding = (p: Plan, ms: Measure[], keep: Hold[] = []): Plan => { const more = keep.flatMap((h): Must[] => { const m = ms.find((x) => x.id === h.id); return m && !p.brief.musts.some((x) => x.id === h.id && x.op === h.op && x.value === h.value) ? [{ id: m.id, label: m.label, op: h.op, value: h.value, unit: m.unit, words: `${h.op === ">=" ? "at least" : h.op === "<=" ? "at most" : "about"} ${say(h.value, m.unit)}` }] : []; }); return more.length ? { ...p, brief: { ...p.brief, musts: [...p.brief.musts, ...more] } } : p; };
const WEAK = /\b(?:sags too far|isn't strong (?:or stiff )?enough|so slender it would bow)\b/;
/** Whether each piece of a drawing is thick enough for what's on it and how far it reaches. The bench works that out as it picks what to cut the piece from. */
export const borne = (b: Made): Check[] => Object.entries(b.m.stock ?? {}).flatMap(([piece, s]): Check[] => { const name = b.m.items.find((i) => i.piece === piece)?.name ?? piece, base = { id: `bears-${piece}`, group: "strength" as const, name: `${name}, under its load` }; if (s.but && WEAK.test(s.but)) { const was = Number(/^At ([\d.]+) mm/.exec(s.but)?.[1]); return [{ ...base, state: "stop", over: was > 0 && s.thick > was ? s.thick / was - 1 : 0.5, says: `${name}. ${s.but}` }]; } return b.m.bears?.on === piece ? [{ ...base, state: "ok", over: 0, says: s.why }] : []; });
/** Whether it's a straight board, bar, tube or box, whatever is cut out of it. That's what the simple sums take every piece for. */
const straight = (s: Solid): boolean => { if (s.k === "plate") { const x = s.line.map((p) => p[0]), y = s.line.map((p) => p[1]), area = Math.abs(s.line.reduce((a, [u, v], i) => { const [p, q] = s.line[(i + 1) % s.line.length]; return a + u * q - p * v; }, 0)) / 2; return area > 0.7 * (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)); } return s.k === "box" || (s.k === "rod" && (s.r2 ?? s.r) === s.r) || (s.k === "hull" && s.of.every(straight)) || ((s.k === "cut" || s.k === "edge" || s.k === "shell" || s.k === "face") && straight(s.of[0])); };
/** What came of the piece the load is on, for whoever has to say that the thing is finished. The push on any other piece is only the bench's guess, so none of those is stopped for it here. Where nothing was worked out, it says that. */
export function laden(b: Made): Check[] {
  const l = b.m.bears, on = l?.on, s = on ? b.m.stock?.[on] : undefined; if (!l?.kg || !b.m.stock || b.m.proof) return []; const kg = say(l.kg, "kg"), base = { group: "asked" as const, over: 0 };
  if (!on) return [{ ...base, id: "bears", name: "What it has to hold", state: "note", says: `Nothing says which part takes the ${kg}, ${l.says}, so no part was checked for it.` }];
  const c = borne(b).find((x) => x.id === `bears-${on}`), it = b.m.items.find((i) => i.piece === on); if (c?.state === "stop") return [{ ...c, group: "asked", says: s!.but! }];
  if (c && s && !s.but && it && !straight(it.bits[0].s)) return [{ ...c, ...base, state: "note", says: `The sums take it for a straight piece as big, and one of those is strong enough for the ${kg} on it. It's another shape, so load the real thing bit by bit before you trust it.` }];
  return c && s && !s.but ? [{ ...c, ...base, says: /^It carries /.test(s.why) ? s.why : `Simple sums say it's strong enough for the ${kg} on it.` }] : [{ ...base, id: `bears-${on}`, name: `${it?.name ?? on}, under its load`, state: "note", says: `Nothing here has worked out whether it holds the ${kg} on it${it?.how === "buy" ? ", because it's bought. Get one that's made for that much" : s?.but ? `. ${s.but.replace(/\.$/, "")}` : ""}.` }];
}

export type Version = { id: string; name: string; says: string; plan: Plan; ms: Measure[]; checks: Check[]; /** How much better it is at each goal, as a share. */ gain: { id: string; by: number }[]; /** What it does to the look of it: "shape from swept wing to delta wing". Only there when nothing that looks the same was any better. */ looks?: string };
export type Search = { /** Only these settings move, each as far as it's told. With this, how big the thing is and what else it's good at may change too, unless `keep` holds them. Without it the search picks for itself, and keeps the thing much as it is. */ vary?: Vary[]; /** What has to hold as well, for this search only. It's never let off what it's held to already. */ keep?: Hold[]; goals?: Goal[]; tries?: number; /** Milliseconds. On a busy Mac it takes longer than this, up to four times, until it has made a quarter of its tries. */ wall?: number; most?: number; run?: boolean; seed?: number; /** Somebody asked for more of something, so settings that are partly about the job may move too. */ wide?: boolean; /** False stops at versions that look the same, even if none of them is better. */ bold?: boolean };
export type Better = { list: Version[]; tried: number; worked: number; /** What the numbers turn on most. */ matters: { key: string; name: string; share: number }[]; /** Settings already as far as they go. */ stuck: { name: string; at: "min" | "max" }[]; goals: string[]; ms: number; /** When nothing it was told to vary would do: the nearest it came, and what was still wrong with that. */ nearest?: { says: string; wrong: string[]; /** How many went into the simulator, when that's where they failed. */ ran?: number } };

/** Works a slice at a time: every step is one whole machine built and measured. Versions that look the same come first. Only when none of those is better does it go on to ones that don't, and each of those says so. */
export function* improving(kernel: Kernel, e: Engine, p: Plan, was: { made: Made; checks?: Check[] }, o: Search = {}): Generator<{ share: number; says: string }, Better> {
  if (o.vary) { const { ks } = varying(p, o.vary); return yield* turning(kernel, e, p, was, ks, true, o); }
  const all = free(p, o.wide), own = drawn(p, knobs(p)), same = within(all, own, false), more = within(all, own, true), further = o.bold !== false && JSON.stringify(more) !== JSON.stringify(same), part = further && same.length ? 0.65 : 1;
  const run = function* (ks: Knob[], w: Search, from: number, to: number) { const g = turning(kernel, e, p, was, ks, own, w); for (;;) { const r = g.next(); if (r.done) return r.value; yield { ...r.value, share: from + (to - from) * r.value.share }; } };
  const a = yield* run(same, o, 0, part); if (a.list.length || !further) return a; const b = yield* run(more, { ...o, wall: (o.wall ?? 10000) * 0.6, tries: Math.round((o.tries ?? 150) * 0.6) }, same.length ? part : 0, 1);
  const nearest = b.list.length ? undefined : (b.nearest ?? a.nearest); return { ...b, ...(nearest ? { nearest } : {}), tried: a.tried + b.tried, worked: a.worked + b.worked, ms: a.ms + b.ms };
}
/** One search over these settings. */
function* turning(kernel: Kernel, e: Engine, theirs: Plan, was: { made: Made; checks?: Check[] }, ks: Knob[], own: boolean, o: Search): Generator<{ share: number; says: string }, Better> {
  const told = !!o.vary, p = holding(theirs, measures(was.made), o.keep), /* What else could be wrong with one that was drawn: a piece that touches nothing, or one too thin for its load. */ drawnRight = (q: Plan, m: Made): Check[] => (told ? [...unfinished(kernel, q), ...borne(m)] : []);
  const t0 = Date.now(), wall = o.wall ?? 10000, /* fewer than this and it has only looked round, not improved on anything */ least = Math.round((o.tries ?? 150) / 4), trim = trimOf(kernel, e, p, was.made), now = measures(was.made), by = (ms: Measure[], id: string) => ms.find((m) => m.id === id), none: Better = { list: [], tried: 0, worked: 0, matters: [], stuck: [], goals: [], ms: 0 };
  const wants = (o.goals ?? p.brief.goals).filter((g) => by(now, g.id)).slice(0, told ? 3 : 2).map((g): Goal => ({ id: g.id, better: g.better })), goals = told && wants.length ? wants : [...wants, ...(["price", "kg"] as const).filter((id) => !wants.some((g) => g.id === id) && by(now, id)).slice(0, wants.length ? 1 : 2).map((id): Goal => ({ id, better: "less" }))]; if (!ks.length || !goals.length) return none;
  // A size somebody chose stays as it is, near enough. Otherwise it may drift by about a third.
  const held = p.log.some((l) => l.what === "Size" && l.who !== "bench") ? [0.88, 1.12] : [0.7, 1.4];
  // Everything it's good at now has to stay good, so a lighter one can't be one that hardly flies.
  const keep = now.filter((m) => m.better && !goals.some((g) => g.id === m.id) && !["parts", "motor"].includes(m.id) && Math.abs(m.value) > 1e-9), size = (["long", "wide", "tall"] as const).map((id) => by(now, id)!).filter(Boolean), slack = (id: string) => (id === "price" || id === "kg" ? 1.35 : 1.15);
  const seen = new Map<string, { plan: Plan; ms: Measure[]; made: Made }>(), planOf = (x: X): Plan => turn(p, Object.fromEntries(ks.map((k) => [k.key, x[k.key] as Value])));
  // Turning one thing can quietly turn another: with a smaller propeller a farm drone needs eight motors instead of four. When nobody asked for that, it isn't a better version of the same thing.
  const wide = (q: Plan) => knobs(q).filter((k) => WIDE[k.kind ?? ""]?.includes(k.key.split(".").pop()!) && !ks.some((x) => x.key === k.key)).map((k) => `${k.key} ${k.now}`).join(), same = wide(p);
  const first = told ? [...(was.checks ?? [...quick(p, was.made, now), ...strong(e, was.made)]), ...quick(p, was.made, now), ...drawnRight(p, was.made)] : o.keep?.length ? quick(p, was.made, now).filter((c) => c.group === "asked") : [], broken = worst(first) === "stop", warned = new Set(first.filter((c) => c.state === "warn").map((c) => c.id)); /* The careful strength checks run on every try, unless they turn out to be slow. The best ones always get them. */ let careful = told;
  const good: Trial[] = [], job = searching({
    vars: ks.map(varOf), goals, limits: [...p.brief.musts.map((m) => `ask-${m.id}`), "rules", "strength", "wiring", "character", "what matters", "the job", ...(told ? ["put together", "its load"] : [])], start: [Object.fromEntries(ks.map((k) => [k.key, k.now as number | string]))], budget: o.tries ?? 150, seed: o.seed ?? 1,
    try: (x) => {
      const plan = planOf(x), made = build(kernel, e, plan, trim), ms = measures(made), g = goals.map((z) => by(ms, z.id)?.value ?? NaN), rules = quick(plan, made, ms).filter((c) => c.group === "rules" && (c.state === "stop" || (c.state === "warn" && !warned.has(c.id)))).length * 0.4;
      const asked = p.brief.musts.map((m) => { const v = by(ms, m.id)?.value ?? by(ms, m.id.split(".").pop()!)?.value ?? (typeof plan.tune[m.id] === "number" ? (plan.tune[m.id] as number) : undefined); return v === undefined ? 0 : miss(m, v); }), t1 = performance.now(), hold = strong(e, made, careful).map((c) => 1 / Math.max(1e-6, c.finding?.margin ?? 1) - 1), /* A note, such as "no figures for that part", isn't a fault, and the one it started from has it too. */ wires = wired(made).filter((c) => c.state === "stop" || c.state === "warn").length * 0.4;
      if (careful && performance.now() - t1 > 200) careful = false; const more = drawnRight(plan, made).filter((c) => c.state === "stop"), odd = told ? 0 : Math.max(0, ...keep.map((m) => { const v = by(ms, m.id)?.value; if (v === undefined) return 0; return m.better === "more" ? (m.value / slack(m.id) - v) / (m.value / slack(m.id)) : (v - m.value * slack(m.id)) / (m.value * slack(m.id)); }), ...size.map((m) => { const r = (by(ms, m.id)?.value ?? m.value) / m.value; return Math.max(r / held[1] - 1, held[0] / Math.max(r, 1e-6) - 1); }));
      // It may never get worse at what matters most, however much cheaper it is.
      const lost = broken ? 0 : Math.max(-1, ...wants.map((w) => { const a = by(now, w.id)!.value, b = by(ms, w.id)?.value ?? a; return (w.better === "more" ? a - b : b - a) / Math.max(1e-9, Math.abs(a)) - 0.02; }));
      seen.set(JSON.stringify(x), { plan, ms, made }); if (seen.size > 40) seen.delete(seen.keys().next().value!); const limits = [...asked, rules, Math.max(-1, ...hold), wires, odd, lost, wide(plan) === same ? 0 : 1, ...(told ? [more.filter((c) => !c.id.startsWith("bears-")).length * 0.5, Math.max(0, ...more.filter((c) => c.id.startsWith("bears-")).map((c) => c.over))] : [])]; if ([...g, ...limits].every(Number.isFinite) && limits.every((v) => v <= 1e-9)) good.push({ x: { ...x }, goals: g, limits, ok: true, over: 0 }); return { goals: g, limits };
    },
  });
  let step = job.next(), found: Found | undefined; for (;;) { if (step.done) { found = step.value; break; } const v = step.value, t = Date.now() - t0; yield { share: Math.min(0.9, Math.max(v.tried / v.budget, Math.min(t / wall, v.tried / least), t / (wall * 4)) * 0.9), says: `Trying other versions: ${v.tried} built, ${v.ok} ${v.ok === 1 ? "works" : "work"}` }; step = (job as Generator<typeof v, Found, boolean | undefined>).next(spent(t0, wall, v.tried, least) || (v.since > 45 && v.ok > 10)); }
  // Only ones that beat what's there on something asked for, hold together, are wired right and still do their job.
  const gainOf = (ms: Measure[]) => goals.map((g) => { const a = by(now, g.id)!.value, b = by(ms, g.id)!.value; return { id: g.id, by: ((g.better === "more" ? b - a : a - b) / Math.max(1e-9, Math.abs(a))) }; }), worth = (gain: Version["gain"]) => broken || Math.max(...gain.slice(0, Math.max(1, wants.length)).map((g) => g.by)) >= 0.03 || Math.max(...gain.map((g) => g.by)) >= 0.05, list: Version[] = [], shown = new Set<string>(); let fell: { t: Trial; says: string } | undefined, ran = 0;
  const offer = (t: Trial, name: string) => {
    if (list.length >= (o.most ?? 3) || !t.ok) return; const plan = planOf(t.x), had = seen.get(JSON.stringify(t.x))?.made, made = had && !had.trim ? had : build(kernel, e, plan), ms = measures(made), gain = gainOf(ms), key = JSON.stringify(plan.tune); if (shown.has(key)) return; shown.add(key); if (!worth(gain)) return;
    const checks = [...quick(plan, made, ms), ...strong(e, made), ...drawnRight(plan, made)]; if (worst(checks) === "stop") return; if (o.run !== false) { const r = trial(e, made, { seconds: 20, wall: 5000, starts: made.m.legs ? 2 : 1 }).check; ran++; if (r.state === "stop") { fell ??= { t, says: r.says }; return; } checks.push(r); }
    const was2 = knobs(p), diff = ks.filter((k) => plan.tune[k.key] !== undefined && plan.tune[k.key] !== k.now).map((k) => changeSays(was2.find((y) => y.key === k.key)!, plan.tune[k.key])), numbers = goals.map((g) => { const a = by(now, g.id)!, b = by(ms, g.id)!; return `${b.label} ${say(b.value, b.unit)}, was ${say(a.value, a.unit)}`; }), looks = ks.filter((k) => "pick" in k && plan.tune[k.key] !== undefined && String(plan.tune[k.key]) !== String(k.now) && may(k, plan.tune[k.key], own) === "last").map((k) => alters(k, plan.tune[k.key])).join("; "), other = sideEffects(now, ms).filter((c) => !goals.some((g) => by(now, g.id)!.label === c.label)).map((c) => `${c.label} ${c.by}`);
    list.push({ id: String(list.length), name, says: (looks ? `It won't look the same: ${looks}. ` : "") + [...numbers, ...other].join(". ") + (diff.length ? `. Changed: ${diff.map(lower).join("; ")}` : ""), plan: { ...plan, brief: theirs.brief }, ms, checks, gain, ...(looks ? { looks } : {}) });
  };
  const names = (t: Trial) => { const w = (t.why ?? []).find((y) => y !== "all" && y !== "other"); return t.why?.includes("all") ? "Best all round" : w ? BEST[w] ?? `Best ${lower(by(now, w)?.label ?? w)}` : "Another way"; };
  let n = 0; for (const t of found.best) { yield { share: 0.9 + 0.1 * (n++ / Math.max(1, found.best.length)), says: "Testing the best ones" }; offer(t, names(t)); }
  // The very best often sit right on the edge, and fall over when they're run. Then the next best goes in, one that isn't nearly the same as any that failed, until one gets through or the time is up.
  if (fell && !list.length) {
    const failed = [...found.best], until = Math.max(t0 + wall, Date.now() + wall / 3), gains = (t: Trial) => goals.map((g, i) => { const a = by(now, g.id)!.value; return { id: g.id, by: (g.better === "more" ? t.goals[i] - a : a - t.goals[i]) / Math.max(1e-9, Math.abs(a)) }; }), sum = (t: Trial) => gains(t).reduce((n, g) => n + g.by, 0);
    const apart = (a: Trial, b: Trial) => Math.max(...ks.map((k) => ("min" in k ? Math.abs(Number(a.x[k.key]) - Number(b.x[k.key])) / (k.max - k.min || 1) : a.x[k.key] === b.x[k.key] ? 0 : 1))), left = good.filter((t) => worth(gains(t))).sort((a, b) => sum(b) - sum(a)), far = (d: number) => left.find((t) => failed.every((q) => apart(t, q) >= d));
    while (!list.length && Date.now() < until) { const t = far(0.05) ?? far(0.01); if (!t) break; yield { share: 0.99, says: "The best ones fell short when they were run. Testing the next best" }; offer(t, "Best all round"); failed.push(t); }
  }
  /* Nothing would do. Whoever asked can only ask better if they hear how near it came, and what stopped it. */ let nearest: Better["nearest"]; const near = !list.length && (told || fell || o.keep?.length) ? fell?.t ?? found.best[0] : undefined; if (near) { const plan = planOf(near.x), made = build(kernel, e, plan), wrong = [...quick(plan, made), ...strong(e, made), ...drawnRight(plan, made)].filter((c) => c.state === "stop").map((c) => c.says); if (fell) wrong.push(fell.says); if (wrong.length) nearest = { says: ks.map((k) => changeSays(k, near.x[k.key])).join("; "), wrong: [...new Set(wrong)].slice(0, 4), ...(fell ? { ran } : {}) }; }
  return { ...(nearest ? { nearest } : {}), list, tried: found.tried, worked: found.ok, matters: found.matters.filter((m) => m.share > 0.04).map((m) => ({ key: m.id, name: ks.find((k) => k.key === m.id)!.name, share: m.share })), stuck: found.stuck.map((s) => ({ name: ks.find((k) => k.key === s.id)!.name, at: s.at })), goals: goals.map((g) => g.id), ms: Date.now() - t0 };
}
/** Runs it to the end in one go. */
export function improve(...a: Parameters<typeof improving>): Better { const g = improving(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
