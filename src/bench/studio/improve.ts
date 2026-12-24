// Looks for better versions of a design that already works. It sets the numbers, builds the whole thing, measures it, learns from what came out and tries again. What the thing is for never changes, only how it does it.
import type { Kernel } from "../geometry";
import type { Value } from "../machine/family";
import { searching, type Found, type Goal, type Trial, type Var, type X } from "../machine/search";
import type { Engine } from "../sim/engine";
import { miss } from "./brief";
import { quick, strong, trial, wired, worst, type Check } from "./checks";
import { changeSays, sideEffects, spent } from "./fixes";
import { build, familyOf, knobs, measures, say, trimOf, turn, type Knob, type Made, type Measure, type Plan } from "./plan";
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

export type Version = { id: string; name: string; says: string; plan: Plan; ms: Measure[]; checks: Check[]; /** How much better it is at each goal, as a share. */ gain: { id: string; by: number }[]; /** What it does to the look of it: "shape from swept wing to delta wing". Only there when nothing that looks the same was any better. */ looks?: string };
type Search = { goals?: Goal[]; tries?: number; /** Milliseconds. On a busy Mac it takes longer than this, up to four times, until it has made a quarter of its tries. */ wall?: number; most?: number; run?: boolean; seed?: number; /** Somebody asked for more of something, so settings that are partly about the job may move too. */ wide?: boolean; /** False stops at versions that look the same, even if none of them is better. */ bold?: boolean };
export type Better = { list: Version[]; tried: number; worked: number; /** What the numbers turn on most. */ matters: { key: string; name: string; share: number }[]; /** Settings already as far as they go. */ stuck: { name: string; at: "min" | "max" }[]; goals: string[]; ms: number };

/** Works a slice at a time: every step is one whole machine built and measured. Versions that look the same come first. Only when none of those is better does it go on to ones that don't, and each of those says so. */
export function* improving(kernel: Kernel, e: Engine, p: Plan, was: { made: Made; checks?: Check[] }, o: Search = {}): Generator<{ share: number; says: string }, Better> {
  const all = free(p, o.wide), own = drawn(p, knobs(p)), same = within(all, own, false), more = within(all, own, true), further = o.bold !== false && JSON.stringify(more) !== JSON.stringify(same), part = further && same.length ? 0.65 : 1;
  const run = function* (ks: Knob[], w: Search, from: number, to: number) { const g = turning(kernel, e, p, was, ks, own, w); for (;;) { const r = g.next(); if (r.done) return r.value; yield { ...r.value, share: from + (to - from) * r.value.share }; } };
  const a = yield* run(same, o, 0, part); if (a.list.length || !further) return a; const b = yield* run(more, { ...o, wall: (o.wall ?? 10000) * 0.6, tries: Math.round((o.tries ?? 150) * 0.6) }, same.length ? part : 0, 1);
  return { ...b, tried: a.tried + b.tried, worked: a.worked + b.worked, ms: a.ms + b.ms };
}
/** One search over these settings. */
function* turning(kernel: Kernel, e: Engine, p: Plan, was: { made: Made; checks?: Check[] }, ks: Knob[], own: boolean, o: Search): Generator<{ share: number; says: string }, Better> {
  const t0 = Date.now(), wall = o.wall ?? 10000, /* fewer than this and it has only looked round, not improved on anything */ least = Math.round((o.tries ?? 150) / 4), trim = trimOf(kernel, e, p, was.made), now = measures(was.made), by = (ms: Measure[], id: string) => ms.find((m) => m.id === id), none: Better = { list: [], tried: 0, worked: 0, matters: [], stuck: [], goals: [], ms: 0 };
  const wants = (o.goals ?? p.brief.goals).filter((g) => by(now, g.id)).slice(0, 2).map((g): Goal => ({ id: g.id, better: g.better })), goals = [...wants, ...(["price", "kg"] as const).filter((id) => !wants.some((g) => g.id === id) && by(now, id)).slice(0, wants.length ? 1 : 2).map((id): Goal => ({ id, better: "less" }))]; if (!ks.length || !goals.length) return none;
  // A size somebody chose stays as it is, near enough. Otherwise it may drift by about a third.
  const held = p.log.some((l) => l.what === "Size" && l.who !== "bench") ? [0.88, 1.12] : [0.7, 1.4];
  // Everything it's good at now has to stay good, so a lighter one can't be one that hardly flies.
  const keep = now.filter((m) => m.better && !goals.some((g) => g.id === m.id) && !["parts", "motor"].includes(m.id) && Math.abs(m.value) > 1e-9), size = (["long", "wide", "tall"] as const).map((id) => by(now, id)!).filter(Boolean), slack = (id: string) => (id === "price" || id === "kg" ? 1.35 : 1.15);
  const seen = new Map<string, { plan: Plan; ms: Measure[]; made: Made }>(), planOf = (x: X): Plan => turn(p, Object.fromEntries(ks.map((k) => [k.key, x[k.key] as Value])));
  // Turning one thing can quietly turn another: with a smaller propeller a farm drone needs eight motors instead of four. When nobody asked for that, it isn't a better version of the same thing.
  const wide = (q: Plan) => knobs(q).filter((k) => WIDE[k.kind ?? ""]?.includes(k.key.split(".").pop()!) && !ks.some((x) => x.key === k.key)).map((k) => `${k.key} ${k.now}`).join(), same = wide(p);
  const job = searching({
    vars: ks.map(varOf), goals, limits: [...p.brief.musts.map((m) => `ask-${m.id}`), "rules", "strength", "wiring", "character", "what matters", "the job"], start: [Object.fromEntries(ks.map((k) => [k.key, k.now as number | string]))], budget: o.tries ?? 150, seed: o.seed ?? 1,
    try: (x) => {
      const plan = planOf(x), made = build(kernel, e, plan, trim), ms = measures(made), g = goals.map((z) => by(ms, z.id)?.value ?? NaN), rules = quick(plan, made, ms).filter((c) => c.group === "rules" && (c.state === "stop" || c.state === "warn")).length * 0.4;
      const asked = p.brief.musts.map((m) => { const v = by(ms, m.id)?.value ?? by(ms, m.id.split(".").pop()!)?.value ?? (typeof plan.tune[m.id] === "number" ? (plan.tune[m.id] as number) : undefined); return v === undefined ? 0 : miss(m, v); }), hold = strong(e, made, false).map((c) => 1 / Math.max(1e-6, c.finding?.margin ?? 1) - 1), /* A note, such as "no figures for that part", isn't a fault, and the one it started from has it too. */ wires = wired(made).filter((c) => c.state === "stop" || c.state === "warn").length * 0.4;
      const odd = Math.max(0, ...keep.map((m) => { const v = by(ms, m.id)?.value; if (v === undefined) return 0; return m.better === "more" ? (m.value / slack(m.id) - v) / (m.value / slack(m.id)) : (v - m.value * slack(m.id)) / (m.value * slack(m.id)); }), ...size.map((m) => { const r = (by(ms, m.id)?.value ?? m.value) / m.value; return Math.max(r / held[1] - 1, held[0] / Math.max(r, 1e-6) - 1); }));
      // It may never get worse at what matters most, however much cheaper it is.
      const lost = Math.max(-1, ...wants.map((w) => { const a = by(now, w.id)!.value, b = by(ms, w.id)?.value ?? a; return (w.better === "more" ? a - b : b - a) / Math.max(1e-9, Math.abs(a)) - 0.02; }));
      seen.set(JSON.stringify(x), { plan, ms, made }); if (seen.size > 40) seen.delete(seen.keys().next().value!); return { goals: g, limits: [...asked, rules, Math.max(-1, ...hold), wires, odd, lost, wide(plan) === same ? 0 : 1] };
    },
  });
  let step = job.next(), found: Found | undefined; for (;;) { if (step.done) { found = step.value; break; } const v = step.value, t = Date.now() - t0; yield { share: Math.min(0.9, Math.max(v.tried / v.budget, Math.min(t / wall, v.tried / least), t / (wall * 4)) * 0.9), says: `Trying other versions: ${v.tried} built, ${v.ok} ${v.ok === 1 ? "works" : "work"}` }; step = (job as Generator<typeof v, Found, boolean | undefined>).next(spent(t0, wall, v.tried, least) || (v.since > 45 && v.ok > 10)); }
  // Only ones that beat what's there on something asked for, hold together, are wired right and still do their job.
  const gainOf = (ms: Measure[]) => goals.map((g) => { const a = by(now, g.id)!.value, b = by(ms, g.id)!.value; return { id: g.id, by: ((g.better === "more" ? b - a : a - b) / Math.max(1e-9, Math.abs(a))) }; }), list: Version[] = [], told = new Set<string>();
  const offer = (t: Trial, name: string) => {
    if (list.length >= (o.most ?? 3) || !t.ok) return; const plan = planOf(t.x), had = seen.get(JSON.stringify(t.x))?.made, made = had && !had.trim ? had : build(kernel, e, plan), ms = measures(made), gain = gainOf(ms), key = JSON.stringify(plan.tune); if (told.has(key)) return; told.add(key); if (Math.max(...gain.slice(0, Math.max(1, wants.length)).map((g) => g.by)) < 0.03 && Math.max(...gain.map((g) => g.by)) < 0.05) return;
    const checks = [...quick(plan, made, ms), ...strong(e, made)]; if (worst(checks) === "stop") return; if (o.run !== false) { const r = trial(e, made, { seconds: 20, wall: 5000, starts: made.m.legs ? 2 : 1 }).check; if (r.state === "stop") return; checks.push(r); }
    const was2 = knobs(p), diff = ks.filter((k) => plan.tune[k.key] !== undefined && plan.tune[k.key] !== k.now).map((k) => changeSays(was2.find((y) => y.key === k.key)!, plan.tune[k.key])), numbers = goals.map((g) => { const a = by(now, g.id)!, b = by(ms, g.id)!; return `${b.label} ${say(b.value, b.unit)}, was ${say(a.value, a.unit)}`; }), looks = ks.filter((k) => "pick" in k && plan.tune[k.key] !== undefined && String(plan.tune[k.key]) !== String(k.now) && may(k, plan.tune[k.key], own) === "last").map((k) => alters(k, plan.tune[k.key])).join("; "), other = sideEffects(now, ms).filter((c) => !goals.some((g) => by(now, g.id)!.label === c.label)).map((c) => `${c.label} ${c.by}`);
    list.push({ id: String(list.length), name, says: (looks ? `It won't look the same: ${looks}. ` : "") + [...numbers, ...other].join(". ") + (diff.length ? `. Changed: ${diff.map(lower).join("; ")}` : ""), plan, ms, checks, gain, ...(looks ? { looks } : {}) });
  };
  const names = (t: Trial) => { const w = (t.why ?? []).find((y) => y !== "all" && y !== "other"); return t.why?.includes("all") ? "Best all round" : w ? BEST[w] ?? `Best ${lower(by(now, w)?.label ?? w)}` : "Another way"; };
  let n = 0; for (const t of found.best) { yield { share: 0.9 + 0.1 * (n++ / Math.max(1, found.best.length)), says: "Testing the best ones" }; offer(t, names(t)); }
  return { list, tried: found.tried, worked: found.ok, matters: found.matters.filter((m) => m.share > 0.04).map((m) => ({ key: m.id, name: ks.find((k) => k.key === m.id)!.name, share: m.share })), stuck: found.stuck.map((s) => ({ name: ks.find((k) => k.key === s.id)!.name, at: s.at })), goals: goals.map((g) => g.id), ms: Date.now() - t0 };
}
/** Runs it to the end in one go. */
export function improve(...a: Parameters<typeof improving>): Better { const g = improving(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
