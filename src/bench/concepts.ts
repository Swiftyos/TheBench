// Four genuinely different ways to build the same idea. Every one is built by the same modeller and scored on the
// same fixed scale, so the comparison is arithmetic, not opinion. The weights are written down before any score exists.
import { PART, type PartId } from "./catalogue";
import { bom, check, powerBudget, total, wiring } from "./engine";
import { signalsOf } from "./firmware";
import { build, type Build, type Kernel } from "./geometry";
import { sanitize, type Rule, type Spec } from "./spec";

type Move = { name: string; bet: string; risk: string; /** Share of the original job it still does, 0 to 1. */ keeps: number; spec: Spec };
export type Score = { cost: number; easy: number; job: number; small: number; thrift: number };
export type Concept = Move & { id: "C1" | "C2" | "C3" | "C4"; build: Build; cost: number; wires: number; litres: number; grams: number; mA: number; stops: string[]; score: Score; total: number };
export const WEIGHTS: Score = { job: 0.35, easy: 0.2, cost: 0.2, small: 0.1, thrift: 0.15 };
export const CRITERIA: Record<keyof Score, { label: string; best: number; worst: number; unit: string }> = {
  job: { label: "Does the job", best: 1, worst: 0, unit: "share of what was asked" },
  easy: { label: "Easy to wire", best: 4, worst: 34, unit: "connections" },
  cost: { label: "Low cost", best: 15, worst: 65, unit: "USD" },
  thrift: { label: "Low power", best: 30, worst: 330, unit: "mA on average" },
  small: { label: "Small", best: 0.1, worst: 1.4, unit: "litres" },
};

const drop = (spec: Spec, id: PartId, rules: Rule[]) => sanitize({ ...spec, parts: spec.parts.filter((p) => p !== id), rules });
const uses = (r: Rule, id: PartId) => [r.if, r.and?.if, r.do].some((s) => s?.startsWith(id + "."));
const lower = (id: PartId) => PART[id].name.toLowerCase();

function outputs(spec: Spec): Move[] {
  const out: Move[] = [], has = (id: PartId) => spec.parts.includes(id);
  const swap = (from: PartId, to: PartId, map: (r: Rule) => Rule, bet: string, risk: string, keeps: number) => {
    if (!has(from) || has(to) || !spec.rules.some((r) => r.do.startsWith(from + "."))) return;
    const rules = spec.rules.map((r) => (r.do.startsWith(from + ".") ? map(r) : r));
    out.push({ name: `${PART[to].name} instead`, bet, risk, keeps, spec: drop(spec, from, rules) });
  };
  swap("buzzer", "lights", (r) => ({ ...r, do: "lights.red", to: 100 }), "Tells you with light, so it never wakes anyone.", "You have to be looking at it.", 0.8);
  swap("lights", "lamp", (r) => ({ ...r, do: "lamp.glow" }), "One small light in place of eight. Cheaper, and it sips power.", "One colour only, so it can't tell you which thing happened.", 0.6);
  swap("lamp", "lights", (r) => ({ ...r, do: "lights.amber" }), "Eight bright LEDs you can see from across the room.", "Costs more and needs more current.", 1);
  swap("screen", "lamp", (r) => ({ ...r, do: "lamp.glow", to: 100 }), "A light says yes or no. Nothing to read.", "You lose the number.", 0.7);
  swap("lights", "buzzer", (r) => ({ ...r, do: "buzzer.beep", to: 1200 }), "Tells you with sound, so you don't need to look.", "Annoying if it goes off often.", 0.6);
  return out;
}
function senses(spec: Spec): Move[] {
  const out: Move[] = [], has = (id: PartId) => spec.parts.includes(id);
  const swap = (from: PartId, to: PartId, at: (r: Rule["and"] & {}) => { op: "above" | "below"; at: number }, bet: string, risk: string, keeps: number) => {
    if (!has(from) || has(to) || spec.form === "rover" || spec.screen?.startsWith(from + ".") || spec.rules.some((r) => r.follow && r.if.startsWith(from + ".")) || !spec.rules.some((r) => uses({ ...r, do: "" }, from))) return;
    const sig = PART[to].signals![0].id, turn = <T extends { if: string; op: "above" | "below"; at: number }>(c: T): T => (c.if.startsWith(from + ".") ? { ...c, if: sig, ...at(c) } : c);
    out.push({ name: `${PART[to].name} instead`, bet, risk, keeps, spec: drop(spec, from, spec.rules.map((r) => ({ ...turn(r), ...(r.and ? { and: turn(r.and) } : {}) }))) });
  };
  swap("motion", "distance", (c) => ({ op: c.op === "above" ? "below" : "above", at: 100 }), "Measures how far away something is, so you choose exactly where it triggers.", "Only sees straight ahead, not the whole room.", 0.8);
  swap("button", "distance", (c) => ({ op: c.op === "above" ? "below" : "above", at: 8 }), "Wave a hand in place of pressing. Nothing to touch or wear out.", "Can go off when something passes close by.", 0.9);
  swap("distance", "motion", (c) => ({ op: c.op === "below" ? "above" : "below", at: 0.5 }), "Notices anyone nearby, from any side. Cheaper and tiny.", "Can't tell how far away they are.", 0.5);
  return out;
}

/** The design as it stands, then three alternatives that change how it works, not just how it looks. */
export function moves(spec: Spec): Move[] {
  const out: Move[] = [{ name: "As designed", bet: "Exactly what you asked for.", risk: "Nothing given up.", keeps: 1, spec }];
  const offer = (m?: Move) => { if (m && out.length < 4 && !out.some((x) => JSON.stringify({ ...x.spec, blurb: "" }) === JSON.stringify({ ...m.spec, blurb: "" }))) out.push({ ...m, spec: { ...m.spec, name: spec.name } }); };
  const rover = spec.form === "rover", [o, s] = [outputs(spec), senses(spec)];
  if (!rover) offer({ keeps: 1, name: spec.form === "desk" ? "Stand it upright" : "Lean it back", bet: spec.form === "desk" ? "A plain box. Hangs on a wall or stands on a shelf." : "Leans 15° so you read it from a chair.", risk: spec.form === "desk" ? "Harder to see from above on a low desk." : "Can't hang flat on a wall.", spec: sanitize({ ...spec, form: spec.form === "desk" ? "box" : "desk" }) });
  offer(o[0]); offer(s[0]);
  if (!rover) offer({ keeps: 1, name: spec.power === "usb" ? "Cut the cord" : "Plug it in", bet: spec.power === "usb" ? "Runs on three AA cells, so it goes anywhere." : "Runs from USB, so there are no batteries to change.", risk: spec.power === "usb" ? "You'll be changing batteries." : "Needs a socket nearby.", spec: sanitize({ ...spec, power: spec.power === "usb" ? "battery" : "usb" }) });
  offer(o[1]); offer(s[1]);
  // Still short: say more, or do less.
  const sig = signalsOf(spec)[0];
  if (sig && !spec.parts.includes("screen")) offer({ keeps: 1, name: "Show the number", bet: `A small screen shows ${sig.label.toLowerCase()} all the time, so you can see why it acts.`, risk: "Four more wires and a bigger case.", spec: sanitize({ ...spec, parts: [...spec.parts, "screen"], screen: sig.id }) });
  if (!spec.parts.includes("buzzer") && spec.rules.some((r) => r.if !== "always")) { const r = spec.rules.find((x) => x.if !== "always")!; offer({ keeps: 1, name: "Give it a voice", bet: "Beeps as it acts, so you know without looking.", risk: "One more noise in the house.", spec: sanitize({ ...spec, rules: [...spec.rules, { if: r.if, op: r.op, at: r.at, and: r.and, do: "buzzer.beep", to: 1200 }] }) }); }
  for (const id of spec.parts.filter((p) => PART[p].kind === "act" && p !== "wheels")) {
    const left = drop(spec, id, spec.rules.filter((r) => !uses(r, id)));
    if (left.rules.length) offer({ keeps: 0.6, name: `Without the ${lower(id)}`, bet: "Fewer parts, less to go wrong.", risk: `No ${lower(id)}.`, spec: left });
  }
  offer({ keeps: 1, name: "Room to work", bet: "20 mm more space inside, so big fingers can reach the wires.", risk: "A bigger box on your shelf.", spec: sanitize({ ...spec, look: { ...spec.look, room: Math.min(30, spec.look.room + 20) } }) });
  offer({ keeps: 1, name: "Built to be dropped", bet: "4 mm walls and round corners.", risk: "Slower print, more plastic.", spec: sanitize({ ...spec, look: { ...spec.look, wall: 4, corner: 12 } }) });
  return out;
}

const mark = (k: keyof Score, v: number) => { const { best, worst } = CRITERIA[k]; return Math.min(1, Math.max(0, (v - worst) / (best - worst))); };
export function concepts(kernel: Kernel, spec: Spec, made: Build): Concept[] {
  return moves(spec).map((m, i): Concept => {
    const b = i ? build(kernel, m.spec) : made, L = b.layout, cost = total(bom(m.spec, b.grams)), wires = wiring(m.spec).length, mA = powerBudget(m.spec).average, litres = (L.w * L.h * (L.d + L.panel)) / 1e6;
    const score: Score = { job: mark("job", m.keeps), easy: mark("easy", wires), cost: mark("cost", cost), thrift: mark("thrift", mA), small: mark("small", litres) };
    return { ...m, id: `C${i + 1}` as Concept["id"], build: b, cost, wires, litres, grams: b.grams, mA, score, stops: check(m.spec, { w: L.w, h: L.h, d: L.d + L.panel }, b.watertight).filter((c) => c.level === "stop").map((c) => c.title),
      total: (Object.keys(WEIGHTS) as (keyof Score)[]).reduce((n, k) => n + WEIGHTS[k] * score[k], 0) };
  });
}
/** Highest score among those that pass every hard check. The original wins a near tie: 0.02 is inside the noise of these guesses. */
export function pick(list: Concept[]): Concept | undefined {
  const fit = list.filter((c) => !c.stops.length), top = [...fit].sort((a, b) => b.total - a.total)[0];
  return top && fit[0]?.id === "C1" && top.total - fit[0].total < 0.02 ? fit[0] : top;
}
