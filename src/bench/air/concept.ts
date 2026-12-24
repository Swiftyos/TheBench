// Picks the kind of aircraft. Every layout is sized for the same mission, each one tuned as far as it will go, and the lightest that meets every limit wins. The losers keep their reasons, so anybody can see why it isn't one of those.
// The tuning is a pattern search: step each number up and down, keep what helps, and halve the step when nothing does. The sums are smooth and there are at most five numbers, so nothing cleverer earns its keep.
import { LAYOUTS, type Id, type Layout } from "./layouts";
import { filled, type Mission, type Power } from "./mission";
import { sizeUp, type Learnt, type Limit, type Sized, type X } from "./size";

/** One layout's best try, or why it never got one. */
export type Try = { layout: Layout; power: Power; sized?: Sized; ok: boolean; /** Weight, with a bit added for whatever is a nuisance to build or keep running. */ score: number; why: string };
export type Concept = { m: Mission; guessed: { what: string; v: string; why: string }[]; best?: Sized; tries: Try[]; /** The limits the winner is pressed up against: these are what shape it. */ holds: Limit[]; /** Sizes tried on the way. */ runs: number };

type Box = { [K in keyof X]: [number, number] };
/** How far each number may go, for a layout and a size of aircraft. */
function box(l: Layout, power: Power, m: Mission, learnt: Learnt): Box {
  if (l.id === "lifting-body") return { ws: [1300, 2300], ar: [0.9, 1.6], tc: [0.2, 0.3], v: [95, 130], dl: [100, 100] };
  if (l.keen) return { ws: [2200, 6000], ar: [2.2, 4], tc: [0.035, 0.07], v: [200, Math.max(m.cruise * 1.02, 260)], dl: [100, 100] };
  if (l.id === "regional") return { ws: [1800, 4200], ar: [8, 13], tc: [0.13, 0.18], v: [95, Math.min(175, (m.cruise || 140) * 1.06)], dl: [100, 100] };
  // Rotors on the tips shake a slender wing to bits, so a tiltrotor's is short and very thick.
  if (l.id === "tilt" && power === "turboprop") return { ws: [2000, 8600], ar: [4.5, /* the V-22's is 7: 14 m across and 28 m² */ 7], tc: [0.18, 0.23], v: [70, 160], dl: [350, 1330] };
  const crewed = m.people > 0 || m.payload > 1500, jet = power === "jet", fuel = power !== "battery", d = l.id === "delta", arMax = Math.min(learnt.ar ?? 99, jet ? (d ? 2.2 : l.id === "blended" || l.id === "wing-jet" ? 7 : 10) : crewed ? 14 : l.tail === "none" ? 9 : 16);
  return { ws: jet ? [d ? 2500 : 2000, d ? 6500 : 7200] : crewed ? [120, 2600] : [18, 330], ar: [d ? 1.4 : jet ? (m.people < 13 && m.payload < 1600 ? 7.5 : 5) : crewed ? 5 : 4.5, arMax], tc: jet ? (d ? [0.025, 0.035] : [0.09, 0.14]) : [Math.max(0.09, learnt.tc ?? 0), crewed ? 0.18 : 0.14], v: jet ? [170, m.cruise ? /* as fast as asked, and no faster: every bit nearer the speed of sound drags more */ m.cruise * 1.003 : d ? 700 : 250] : l.wing ? (crewed ? [18, fuel ? 190 : 95] : [9, 45]) : crewed ? [15, 95] : [5, 34], dl: l.id === "tilt" && fuel ? [350, 1330] : crewed ? (l.id === "multicopter" || l.id === "lift-and-cruise" || l.id === "tilt" ? [120, 740] : [95, 980]) : l.id === "helicopter" || l.id === "coaxial" ? [18, 260] : [35, 330] };
}
/** Weight if everything's met, and much worse the further off it is, so the search climbs back inside by itself. */
export const cost = (s: Sized, m: Mission) => { const over = s.limits.reduce((a, y) => a + Math.min(4, y.over) + (y.over > 5e-3 ? 0.04 : 0), 0); return (s.why ? 1e4 * (1 + m.payload) * s.gap : s.kg) * (1 + 6 * over); };

/** Tunes one layout as far as it will go. */
export function tune(l: Layout, power: Power, m: Mission, learnt: Learnt = {}, start?: X): { s: Sized; runs: number } {
  const b = box(l, power, m, learnt), keys = (Object.keys(b) as (keyof X)[]).filter((k) => (k === "dl" ? l.rises : k === "v" ? true : l.wing)), at = (f: number): X => Object.fromEntries((Object.keys(b) as (keyof X)[]).map((k) => [k, b[k][0] * (b[k][1] / b[k][0]) ** f])) as X, keep = (k: keyof X, v: number) => Math.min(b[k][1], Math.max(b[k][0], v)); let runs = 0, best: Sized | undefined, low = Infinity;
  const go = (x: X) => { runs++; const s = sizeUp(l, power, m, x, learnt); return { s, c: cost(s, m) }; };
  for (const from of start ? [start] : [at(0.3), at(0.5), at(0.7), at(0.9)]) {
    let x = Object.fromEntries((Object.keys(b) as (keyof X)[]).map((k) => [k, keep(k, k === "v" && m.cruise ? Math.max(from.v, m.cruise * 1.001) : from[k])])) as X, now = go(x);
    const till = runs + 2500; for (let step = 0.28; step > 0.004 && runs < till; ) { let moved = false; for (const k of keys) for (const way of [1, -1]) { const v = keep(k, x[k] * (1 + step) ** way); if (v === x[k]) continue; const n = go({ ...x, [k]: v }); if (n.c < now.c * (1 - 1e-5)) { x = { ...x, [k]: v }; now = n; moved = true; break; } }
      // Loading and speed pull on each other: a wing loaded more wants to fly faster. Stepping both at once gets along that ridge.
      if (l.wing) for (const way of [1, -1]) { const y = { ...x, ws: keep("ws", x.ws * (1 + step) ** (2 * way)), v: keep("v", x.v * (1 + step) ** way) }, n = go(y); if (n.c < now.c * (1 - 1e-5)) { x = y; now = n; moved = true; break; } }
      if (!moved) step /= 2; }
    if (now.c < low) { low = now.c; best = now.s; }
  }
  return { s: best!, runs };
}
/** What a nuisance is worth, as a share of the weight: gears that tilt, two heads on one mast, an engine that has to be fed and tuned. */
const fuss = (l: Layout, power: Power, m: Mission) => (l.id === "tilt" ? 1.3 : l.id === "twin" ? 1.12 : l.id === "blended" ? 1.12 : /* awkward to load, and only computers can fly it */ l.id === "wing-jet" ? 1.3 : l.id === "coaxial" ? 1.15 : l.id === "helicopter" && !m.people ? 1.2 : l.id === "tandem" ? 1.05 : l.id === "pusher" ? (m.said.eye ? 0.97 : 1.03) : l.id === "wing-only" ? 1.04 : 1) * (!m.people && power === "petrol" ? 1.6 : 1);
const nice = (kg: number) => (kg < 1 ? `${Math.round(kg * 1000)} g` : kg < 20 ? `${kg.toFixed(1)} kg` : kg < 2000 ? `${Math.round(kg)} kg` : `${(kg / 1000).toFixed(1)} t`);

/** Sizes every layout for a mission, and picks one. */
export function conceive(asked: Mission, o: { only?: Id; learnt?: Learnt } = {}): Concept {
  const { m, guessed } = filled(asked), tries: Try[] = []; let runs = 0;
  for (const l of LAYOUTS) {
    if (o.only && l.id !== o.only) continue; const no = o.only ? undefined : l.no(m), bald = !o.only && m.wings && !l.wing, powers = l.power.filter((p) => (m.power ? p === m.power : true) && !(p === "turboprop" && (m.people < 1 && m.payload < 100 || (m.people === 1 && !m.payload)))); if (no || !powers.length) { tries.push({ layout: l, power: powers[0] ?? l.power[0], ok: false, score: Infinity, why: no ?? `It would need ${l.power.map((p) => (p === "battery" ? "electric motors" : p === "jet" ? "jets" : `a ${p} engine`)).join(" or ")}` }); continue; }
    for (const p of powers) { const { s, runs: n } = tune(l, p, m, o.learnt); runs += n; const worst = s.limits.filter((y) => y.over > 5e-3).sort((a, b) => b.over - a.over)[0]; tries.push({ layout: l, power: p, sized: s, ok: s.ok && !bald, score: s.kg * fuss(l, p, m), why: bald ? `You asked for wings. It would weigh ${nice(s.kg)}` : s.ok ? "" : (s.why ?? (worst ? `${worst.name}: ${worst.value.toPrecision(3)}${worst.unit ? ` ${worst.unit}` : ""}, and it needs ${worst.better === "less" ? "no more than" : "at least"} ${worst.limit.toPrecision(3)}` : "")) }); }
  }
  tries.sort((a, b) => Number(b.ok) - Number(a.ok) || a.score - b.score); const named = m.like && tries.find((t) => t.ok && (t.layout.id === m.like || (m.like === "flying-wing" && (t.layout.id === "wing-only" || t.layout.id === "wing-jet")))), won = named || (tries[0]?.ok ? tries[0] : undefined); if (named) { tries.splice(tries.indexOf(named), 1); tries.unshift(named); }
  for (const t of tries) if (t.ok) t.why = t === won ? named ? `The one you asked for, at ${nice(t.sized!.kg)}` : `Lightest that does it all, at ${nice(t.sized!.kg)}` : t.sized!.kg > won!.sized!.kg ? `Does it, but weighs ${nice(t.sized!.kg)}` : `Does it at ${nice(t.sized!.kg)}, but ${t.power === "petrol" && won!.power === "battery" ? "an engine has to be fed, tuned and put up with" : "there's more in it to go wrong"}`;
  return { m, guessed, best: won?.sized, tries, holds: won ? won.sized!.limits.filter((y) => Number.isFinite(y.limit) && (y.better === "less" ? y.value / y.limit : y.limit / y.value) > 0.97) : [], runs };
}
