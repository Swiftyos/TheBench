// An aircraft worked out from its job. Its settings are what it has to do: who and what it carries, how far, how fast, and what it has to land on. Everything else follows from the sums in `air/`.
// Every layout is sized for the job and the lightest that does it all wins. So the answer changes in kind as the job grows: foam wings and batteries, then engines, then turbines, then jets.
// One small enough to make at home comes out as real parts with drawings. A bigger one, or one with people in it, is a study to learn from and fly in the simulator.
import { conceive, type Concept } from "../../air/concept";
import { detail, type Detail } from "../../air/draft";
import { LAYOUTS, type Id } from "../../air/layouts";
import { filled, missionOf, PERSON, pilots, type Mission, type Power } from "../../air/mission";
import { heldTo } from "../../air/needs";
import { study, type Study } from "../../air/prove";
import type { Engine } from "../../sim/engine";
import { EYES } from "../airparts";
import type { Family, Set, Slot, Value } from "../family";
import type { Machine } from "../model";
import { drafted } from "./drafted";
import { grand } from "./grand";

/** The heaviest the Bench gives parts and drawings for, kg. Past this it needs an engine, a proper runway or a licence nearly everywhere, and it does real harm if it falls. */
export const HOME = 8;
const N = (v: Value) => Number(v), KMH = 3.6, bodies = (n: number) => n * (n > 9 ? 95 : PERSON);
const LAYOUT: Record<string, string> = { best: "whatever does the job for the least weight", ...Object.fromEntries(LAYOUTS.map((l) => [l.id, l.name.charAt(0).toLowerCase() + l.name.slice(1)])) };
const START: Record<string, string> = { runway: "along a runway or a field", up: "straight up, and lands the same way", thrown: "thrown by hand, or flung off a rail" };
const POWER: Record<string, string> = { any: "whatever suits the job", battery: "electric motors and batteries", petrol: "a piston engine", turboprop: "a turbine turning a propeller or a rotor", jet: "jet engines" };
/** Who has to be aboard when nobody said: nobody flies a load that big, a jet that turns that hard or a thing back from space from the ground. */
const crew = (s: Set) => pilots(N(s.payload) - 2 * PERSON, { pull: N(s.pull), power: String(s.power) }) * Number(N(s.payload) > 150 || (N(s.pull) >= 5 && s.power === "jet") || (s.glide === true && (N(s.payload) > 60 || !N(s.payload))));

const slots: Slot[] = [
  { id: "people", name: "People aboard", says: "seats, with the pilot's. 0 if nobody rides in it", min: 0, max: 400, step: 1, usual: 0, usually: crew },
  { id: "payload", name: "Carries", says: "everything it carries, people and their bags included. A camera is counted by itself", unit: "kg", min: 0, max: 60000, step: 0.05, usual: 0, usually: (s) => bodies(N(s.people)) },
  { id: "range", name: "Goes", says: "how far it goes on one battery or tank", unit: "km", min: 0, max: 16000, step: 1, usual: 0 },
  { id: "loiter", name: "Stays up", says: "minutes going round and round somewhere, besides the distance. With no distance either, the Bench picks", unit: "min", min: 0, max: 2880, step: 1, usual: 0 },
  { id: "hover", name: "Hovers", says: "seconds held still in the air. 0 leaves it to the Bench", unit: "s", min: 0, max: 3600, step: 5, usual: 0 },
  { id: "from", name: "Takes off", says: "what it leaves the ground from", pick: START, usual: "runway" },
  { id: "runway", name: "Longest runway", says: "metres of ground it may use. 0 means as much as it likes", unit: "m", min: 0, max: 5000, step: 10, usual: 0 },
  { id: "cruise", name: "Cruises at least", says: "0 lets it fly at whatever speed goes furthest", unit: "km/h", min: 0, max: 2600, step: 1, usual: 0 },
  { id: "top", name: "Flat out at least", says: "0 if it doesn't matter", unit: "km/h", min: 0, max: 2600, step: 1, usual: 0 },
  { id: "stall", name: "Can fly as slowly as", says: "0 lets the Bench pick what's safe", unit: "km/h", min: 0, max: 300, step: 1, usual: 0 },
  { id: "height", name: "Cruising height", says: "0 lets the Bench pick what's usual", unit: "m", min: 0, max: 18000, step: 10, usual: 0 },
  { id: "pull", name: "Turns as hard as", says: "how many times its own weight the wing pulls in a turn. 0 for ordinary flying", unit: "g", min: 0, max: 9, step: 0.5, usual: 0 },
  { id: "span", name: "Widest it may be", says: "0 if there's room for anything", unit: "m", min: 0, max: 80, step: 0.05, usual: 0 },
  { id: "kg", name: "Heaviest it may be", says: "with everything aboard. 0 if it doesn't matter", unit: "kg", min: 0, max: 500000, step: 0.05, usual: 0 },
  { id: "empty", name: "Heaviest it may be empty", says: "0 if it doesn't matter", unit: "kg", min: 0, max: 300000, step: 0.05, usual: 0 },
  { id: "power", name: "Driven by", says: "what turns it into flight", pick: POWER, usual: "any" },
  { id: "layout", name: "Shape", says: "how it's laid out", pick: LAYOUT, usual: "best", can: (s) => ["best", ...LAYOUTS.filter((l) => !l.no(filled(missionFrom({ ...s, layout: "best" })).m) && (s.power === "any" || l.power.includes(s.power as Power))).map((l) => l.id)] },
  { id: "camera", name: "Camera", says: "carries a camera", yes: true, usual: false },
  { id: "eye", name: "Which camera", says: "what it looks with", pick: Object.fromEntries(Object.entries(EYES).map(([id, x]) => [id, x.name])), usual: "cam-twin", usually: (s) => (N(s.range) > 30 || N(s.loiter) > 40 ? "cam-heat" : "cam-twin") },
  { id: "glide", name: "No engine", says: "dropped, or back from space, and glides down to a runway", yes: true, usual: false },
  { id: "kit", name: "Built from a kit", says: "plain inside and light, for its owner to put together", yes: true, usual: false },
  { id: "wings", name: "Must have wings", says: "leaves out anything held up only by rotors", yes: true, usual: false },
];

/** The settings, as the job the sums read. */
export function missionFrom(s: Set): Mission {
  const said: Mission["said"] = {}, people = N(s.people), up = s.from === "up", none = (v: Value) => N(v) || Infinity, eye = s.camera === true && !people ? String(s.eye) : undefined;
  for (const id of ["payload", "range", "loiter", "hover", "cruise", "top", "stall", "height", "pull"] as const) if (N(s[id])) said[id] = "your setting"; if (people) said.people = "your setting"; if (eye) said.eye = "your setting";
  return {
    people, payload: N(s.payload) + (eye ? EYES[eye].g / 1000 : 0), range: N(s.range) * 1000, loiter: N(s.loiter) * 60, hover: N(s.hover) || (up ? (people ? 90 : 60) : 0), reserve: 0, cruise: N(s.cruise) / KMH, top: N(s.top) / KMH, stall: N(s.stall) / KMH,
    runway: none(s.runway), up, thrown: s.from === "thrown", height: N(s.height), span: none(s.span), kg: none(s.kg), empty: none(s.empty), pull: N(s.pull), glide: s.glide === true, wings: s.wings === true, kit: s.kit === true, said,
    ...(s.power !== "any" ? { power: s.power as Power } : {}), ...(eye ? { eye } : {}), ...(s.layout !== "best" ? { like: String(s.layout) } : {}),
  };
}
type Told = Record<string, { v: Value; said: string }>;
/** What somebody's words settle about it. */
export function craftGoal(ask: string): Told {
  const m = missionOf(ask), t: Told = {}, w = m.said, eye = m.eye && EYES[m.eye] ? EYES[m.eye].g / 1000 : 0, put = (id: string, v: Value, said: string | undefined) => { if (said) t[id] = { v: typeof v === "number" ? Math.round(v * 100) / 100 : v, said }; }, far = (v: number) => (Number.isFinite(v) ? v : 0);
  put("people", m.people, m.people ? w.people : undefined); put("payload", m.payload - eye + (!m.people && !w.people && m.payload - eye > 150 ? pilots(m.payload - eye, m) * PERSON : 0), w.payload); put("range", m.range / 1000, w.range); put("loiter", m.loiter / 60, w.loiter); put("hover", m.hover, w.hover); put("cruise", m.cruise * KMH, w.cruise); put("top", m.top * KMH, w.top); put("stall", m.stall * KMH, w.stall);
  put("runway", far(m.runway), w.runway); put("height", m.height, w.height); put("pull", m.pull, w.pull); put("span", far(m.span), w.span); put("kg", far(m.kg), w.kg); put("empty", far(m.empty), w.empty); put("power", m.power ?? "any", w.power); put("glide", true, w.glide); put("kit", true, w.kit); put("wings", true, w.wings); if (m.up) put("from", "up", w.up); else if (m.thrown) put("from", "thrown", w.thrown);
  if (m.eye) { put("camera", true, w.eye); put("eye", m.eye, w.eye); }
  if (m.like) put("layout", m.like === "flying-wing" ? (m.power === "jet" || m.payload >= 3000 || m.cruise > 190 ? "wing-jet" : "wing-only") : m.like, w.like); return t;
}

/** Why nothing does the job: the layout that came nearest, and what stopped it. */
export function nothing(c: Concept): string {
  const near = c.tries.filter((t) => t.sized).sort((a, b) => over(a) - over(b))[0], usual = new Map<string, number>(); for (const t of c.tries) usual.set(t.why, (usual.get(t.why) ?? 0) + 1); const most = [...usual].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  return `No kind of aircraft the Bench knows can do all of that. ${near ? `The nearest is "${LAYOUT[near.layout.id]}". ${dot(near.why)}` : most ? `What rules most of them out: ${lower(dot(most))}` : ""}`.trim();
}
/** How far it is from doing all of it. */
const over = (t: Concept["tries"][number]) => t.sized!.limits.reduce((a, y) => a + Math.min(4, y.over), t.sized!.why ? 9 : 0);
const thought = new Map<string, Concept>();
/** Every layout tried on the job, once for each job. */
export function conceived(m: Mission): Concept { const key = JSON.stringify({ ...m, said: Object.keys(m.said) }); let c = thought.get(key); if (!c) { if (thought.size > 60) thought.clear(); thought.set(key, (c = conceive(m))); } return c; }
/** Whether it's something to make at home, from the sums alone: small, electric, with nobody in it and laid out in one of the ways the Bench has parts for. */
export const atHome = (c: Concept, m: Mission): boolean => { const s = c.best; return !!s && !c.m.people && s.power === "battery" && s.kg <= HOME && !!s.wing && (!m.like || ["lift-and-cruise", "pusher"].includes(m.like)); };
export type Worked = { small: Detail; big?: undefined } | { small?: undefined; big: Study };
/** The whole way from the job to something to draw. */
export function worked(e: Engine, m: Mission): Worked {
  const c = conceived(m); if (!c.best) throw new Error(nothing(c));
  // Rising straight up takes the lifting rotors. Anything else this small gets thrown or runs along the grass, and the propeller behind keeps the view ahead clear and fingers out of it.
  if (atHome(c, m)) { const small = detail(e, m, c.m.up ? "lift-and-cruise" : "pusher"); if (small.ok || small.draft.kg <= HOME * 1.25) return { small }; }
  const big = study(e, m, c.best.layout.id as Id); if (!big) throw new Error(nothing(c)); return { big: { ...big, concept: c } };
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1), listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`), dot = (t: string) => t.replace(/([^.!?])$/, "$1.");
/** Why it came out like this, from the sums that chose it: which kinds were tried, what holds it back, what testing changed, and what nobody said. */
export function reasons(set: Set, e: Engine): { what: string; pick: string; because: string }[] {
  const w = worked(e, missionFrom(set)), c = w.small ? w.small.concept : w.big.concept, is = w.small ? w.small.draft.sized.layout : w.big.s.layout, kinds = new Map<string, Concept["tries"][number]>(); for (const t of c.tries) if (!kinds.has(t.layout.id)) kinds.set(t.layout.id, t);
  const all = [...kinds.values()], can = all.filter((t) => t.ok), top = all[0], next = all.find((t) => t.layout.id !== is.id && t !== top) ?? all[1], own = kinds.get(is.id), out: { what: string; pick: string; because: string }[] = [];
  out.push({ what: "Kind of aircraft", pick: lower(is.name), because: `${all.length} kinds were looked at for this job, and ${can.length === 1 ? "only this one" : can.length} can do it. ${top.layout.id === is.id ? `${dot(top.why)}${w.small ? ` That's by the first sums. Its real parts come to ${w.small.draft.kg.toFixed(1)} kg.` : ""}` : `"${top.layout.name}" came out lightest, but the Bench has no parts for one, and this comes next that it can make${own?.sized ? "" : " at home"}.`}${next && next.layout.id !== is.id ? ` "${next.layout.name}": ${lower(dot(next.why))}` : ""}` });
  const holds = c.holds.map((y) => lower(y.name)); if (holds.length) out.push({ what: "What shapes it", pick: listed(holds.slice(0, 3)), because: "It's right up against these. Ask for less of what's behind them and it gets lighter" });
  const n = w.small ? w.small.rounds.length : w.big.rounds.length, says = w.small ? w.small.rounds.slice(0, -1).map((r) => r.says) : w.big.rounds.slice(0, -1).flatMap((r) => r.says); out.push({ what: "Worked out", pick: `${c.runs.toLocaleString("en-GB")} sizes tried, then ${n} ${n > 1 ? "rounds" : "round"} of testing`, because: says.length ? dot([...new Set(says)].slice(0, 2).join(". ")).replace(/\.\./g, ".") : "It passed its flight and strength sums first time" });
  for (const g of c.guessed) out.push({ what: g.what, pick: g.v, because: `${g.why.replace(/\.$/, "")}. Say otherwise and it's worked out again` }); return out;
}
/** What nobody said, on the design itself. A study says it already. */
const granted = (m: Machine, c: Concept): Machine => { if (c.guessed.length) m.notes.push({ level: "ok", title: "What it took for granted", detail: c.guessed.map((g) => `${g.what}: ${g.v}. ${dot(g.why)}`).join(" ") }); return m; };

export const CRAFT: Family = {
  id: "craft", name: "Aircraft from its job", what: "an aircraft worked out from what it has to do: how far, how fast, how much it carries and who rides in it", slots,
  build(set, look, e): Machine { const m = missionFrom(set), w = worked(e, m), title = { family: "craft", name: "Aircraft" }; return w.small ? granted(drafted(w.small, look, e, title), w.small.concept) : grand(w.big, look, e, title); },
  holds: heldTo, whys: reasons,
  ready: [
    { ask: "Make a camera drone that has wings so it can fly 100km and land vtol all on battery", name: "Longwing", blurb: "Four motors lift it, then it flies off on its wings and films for 100 km.", set: { range: 100, from: "up", power: "battery", camera: true, wings: true }, look: { color: "white", accent: "orange", label: "LONGWING" } },
    { ask: "An electric plane with a camera that films for 2 hours, thrown by hand", name: "Lookout", blurb: "Throw it, and it films for two hours.", set: { loiter: 120, from: "thrown", power: "battery", camera: true }, look: { color: "white", accent: "blue", label: "LOOKOUT" } },
    { ask: "A four-seat light airplane that flies 1,200 km at 230 km/h", name: "Weekender", blurb: "Four seats, one propeller and a grass strip. A study to fly in the simulator.", set: { people: 4, range: 1200, cruise: 230 }, look: { color: "white", accent: "red", label: "WEEKENDER" } },
    { ask: "An electric air taxi for a pilot and four passengers", name: "Hop", blurb: "Lifts off a rooftop and crosses a city. A study to fly in the simulator.", set: { people: 5, range: 100, cruise: 240, from: "up", power: "battery" }, look: { color: "white", accent: "teal", label: "HOP" } },
    { ask: "An airliner for 165 passengers that flies 6,300 km", name: "Longhaul", blurb: "A tube, two wings and two fans, with the reasons why. A study to fly in the simulator.", set: { people: 165, range: 6300, cruise: 830, power: "jet" }, look: { color: "white", accent: "blue", label: "LONGHAUL" } },
  ],
};

