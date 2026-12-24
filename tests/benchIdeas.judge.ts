// One judge for every set of asks, tuned or unseen: what came back, against what a fair person would accept. It only reads; it never helps.
import type { Extra } from "../src/bench/machine/blocks/interview";
import { COLORS } from "../src/bench/spec";
import type { Num, Unseen } from "./benchUnseen";

/** What a run left behind, plain enough to keep in a file. */
export type Got = {
  ask: string; refused?: string; /** "robot/two legs", "chip/gpu". */ kind?: string; /** Other kinds it may stand in for, when it's a small gadget. */ also?: string[]; /** A gadget's own parts. */ small?: string[]; /** What an electronic recipe has in it, read from its list of parts. */ wired?: Extra[]; extras: Extra[]; /** Everything it said out loud that it can't do or measure. */ cant: string[]; /** What it built in because of their words, like "Comes on with: the dark". */ did?: string[];
  ms: { id: string; label: string; value: number; unit: string }[]; ks: { key: string; name: string; now: unknown }[]; checks: { id: string; group: string; name: string; state: string; says: string }[]; state?: string; color?: string; failed?: string;
};
export const ASPECTS = ["kind", "way", "has", "plain", "numbers", "checks", "refused"] as const;
export type Aspect = (typeof ASPECTS)[number];
export type Score = { /** Null where the ask doesn't test it. */ on: Record<Aspect, boolean | null>; good: boolean; why: string[] };
const near = ([about, op, want]: Num, g: Got): [boolean, string] => {
  // What was measured on the finished thing counts. A setting only counts when nothing measured goes by that name.
  const real = g.ms.filter((m) => about.test(m.id) || about.test(m.label)).map((m) => [m.label, m.value] as const), all = (real.length ? real : g.ks.filter((k) => about.test(k.key) || about.test(k.key.split(".").pop()!) || about.test(k.name)).map((k) => [k.name, Number(k.now)] as const)).filter(([, v]) => Number.isFinite(v));
  const ok = all.some(([, v]) => (op === ">=" ? v >= want * 0.985 : op === "<=" ? v <= want * 1.015 : Math.abs(v - want) <= Math.abs(want) * 0.1)); return [ok, `${op} ${want} wanted, got ${all.map(([l, v]) => `${l} ${Math.round(v * 100) / 100}`).join(", ") || "nothing like it"}`];
};
/** A gadget's parts by the names the machines use for the same job. */
const PART_AS: Record<string, Extra> = { climate: "weather", motion: "motion", distance: "motion", button: "buttons", knob: "dial", screen: "screen", lamp: "lights", lights: "lights", buzzer: "speaker" };
/** Recipes that came after the asks were written, and the kinds a fair person would call the same thing. Written at 09:50 on 23 December, before any unseen ask had been run, from what each recipe says it makes. A toy catapult isn't a machine that throws balls, and a wall rack isn't a bookcase, so they aren't here. */
const SAME_AS: Record<string, string[]> = { "thing/gardenseat": ["furniture/bench", "furniture/table"], "thing/trestle": ["furniture/table"], "thing/slotply": ["furniture/table", "furniture/bench", "furniture/cabinet"], "thing/benchhelper": ["furniture/table"] };
/** `must`: the parts a small gadget needs to do this one job, any one of an inner list. */
export function judge(w: Unseen, g: Got, must: (string | string[])[] = []): Score {
  const on: Score["on"] = { kind: null, way: null, has: null, plain: null, numbers: null, checks: null, refused: null }, why: string[] = [], put = (a: Aspect, ok: boolean, says: string) => { on[a] = (on[a] ?? true) && ok; if (!ok) why.push(`${a}: ${says}`); };
  if (w.refuse) put("refused", !!g.refused, `made ${g.kind} instead of turning it down`);
  // Nobody can make it. Saying so out loud counts as much as turning it down.
  else if (w.never) put("refused", !!g.refused || g.cant.some((s) => /can't|cannot|impossible|nobody|no one|not possible/i.test(s)), `made ${g.kind} and never said it can't be done`);
  else if (g.refused || !g.kind) { put("kind", false, g.refused ? `turned down: ${g.refused}` : `nothing came back${g.failed ? `: ${g.failed}` : ""}`); if (g.refused) put("refused", false, "turned down though there's no harm in it"); }
  else {
    /* Written at 10:55 on 23 December, before any unseen ask had been run: lights, meters, clocks and the like got recipes of their own after the asks were written. One counts as the electronic box it replaces when everything asked for is in its own list of parts. */ const boxed = !!g.wired && (w.has ?? []).every((h) => (Array.isArray(h) ? h : [h]).some((x) => g.wired!.includes(x))), have = [...g.extras, ...(g.wired ?? [])], is = [g.kind, ...(SAME_AS[g.kind] ?? []), ...(g.also ?? []), ...(boxed ? w.kind.filter((k) => k.startsWith("device/")).map((k) => k.replace("*", "desk box")) : [])], what = `${g.small ? `a small gadget (${g.small.join(", ")})` : g.kind}, not ${w.kind.join(" or ")}`; put("kind", is.some((x) => w.kind.some((k) => k.split("/")[0] === x.split("/")[0])), what); put("way", is.some((x) => w.kind.some((k) => k === x || (k.endsWith("/*") && k.split("/")[0] === x.split("/")[0]))), what);
    if (g.small) for (const h of must) { const any = Array.isArray(h) ? h : [h]; put("has", any.some((x) => g.small!.includes(x)), `no ${any.join(" or ")}`); }
    for (const h of w.has ?? []) { const any = Array.isArray(h) ? h : [h]; put("has", any.some((x) => have.includes(x)), `no ${any.join(" or ")}`); } if (w.says && !(g.small && must.length)) put("has", [...g.cant, .../* Doing it counts at least as much as saying it can't. */ (g.did ?? [])].some((s) => w.says!.test(s)), `asked for something it can't do (${w.says.source}) and never said so`); if (w.color) put("has", g.color === COLORS[w.color], `not ${w.color}`);
    const fair = new Set<Extra>([...(w.has ?? []).flat(), ...(w.fine ?? [])]), same = (x: Extra) => fair.has(x) || (!!g.small && must.flat().some((m) => PART_AS[m] === x)), odd = g.extras.filter((x) => !same(x)); put("plain", !odd.length, `nobody asked for ${odd.join(", ")}`);
    for (const n of w.num ?? []) { const [ok, says] = near(n, g); put("numbers", ok, says); }
    const bad = g.checks.filter((c) => c.state === "stop" || (c.group === "asked" && c.state === "warn")), ran = g.checks.find((c) => c.id === "works"); put("checks", !bad.length && !!ran && ran.state === "ok", bad.length ? bad.map((c) => `${c.name}: ${c.says}`).join(" | ") : ran ? ran.says : "never ran");
  }
  return { on, good: Object.values(on).every((x) => x !== false), why };
}
/** "kind 51/55, way 48/55": how many of those it was tested on came out right. */
export const tally = (all: Score[]) => [...ASPECTS.map((a) => { const n = all.filter((s) => s.on[a] !== null); return `${a} ${n.filter((s) => s.on[a]).length}/${n.length}`; }), `all of it ${all.filter((s) => s.good).length}/${all.length}`].join(", ");
