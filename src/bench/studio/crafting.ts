// Aircraft from what they have to do. Somebody's words only ever set the job: how far, how much, how fast, and what it leaves the ground from. Whatever they leave out is a guess, and the log says which guess, so they can put it right.
// The design comes from the job and nothing else. Every kind of aircraft is sized for it, the lightest that does all of it is set out in parts, and flight and strength sums send it round again until it passes.
// A later message changes the job, never the shape. Then the whole aircraft is worked out again, and it may come out as another kind altogether.
import { LAYOUTS } from "../air/layouts";
import { PERSON, plainly } from "../air/mission";
import { LEANER, type Move, moves, NEEDS, step } from "../air/needs";
import type { Value } from "../machine/family";
import { conceived, craftGoal, missionFrom, nothing } from "../machine/families/craft";
import type { Heard } from "../machine/families/goal";
import { amounts, per } from "./brief";
import { changeIn, OTHER, takenFor } from "./craftJob";
import { judged } from "./leftout";
import { build, type Entry, knobs, type Made, measures, type Plan, say, setOf, turn } from "./plan";
import { BARE, type Bench, dressed, type Event, numbers, type Option, settleDown } from "./studio";

type Put = (who: Entry["who"], what: string, pick: string, because: string) => Event;
const pause = () => new Promise<void>((go) => setTimeout(go, 0)),
  quoted = (w: string) => `You said "${w.length > 60 ? `${w.slice(0, 57)}…` : w}"`,
  low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1),
  list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`);
/** A setting as somebody would say it: "at least 100 km", "straight up, and lands the same way". */
function shown(p: Plan, key: string, v: Value): string {
  const k = knobs(p).find((x) => x.key === key),
    n = NEEDS[key];
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (k && "pick" in k) return k.pick[String(v)] ?? String(v);
  return n && Number(v) ? `${n.op === ">=" ? "at least" : "at most"} ${key === "pull" ? `${v} g, which is ${v} times its weight` : say(Number(v), n.unit)}` : "doesn't matter";
}
/** What a setting is called. Something with no engine doesn't cruise at a height, it's let go from one. */
const titled = (p: Plan, key: string) => (key === "height" && setOf(p).glide ? "Let go from" : (knobs(p).find((x) => x.key === key)?.name ?? key));
/** The kind they named, when nothing of that kind could do the rest. Asking for it changes nothing, so it's said out loud. */
function unlikely(p: Plan, asked: Value | undefined): string | undefined {
  if (asked === undefined || asked === "best" || setOf(p).layout === asked) return undefined;
  const l = LAYOUTS.find((x) => x.id === asked),
    m = conceived(missionFrom(setOf(p))).m,
    no = l?.no(m) ?? "It can't be driven that way";
  return `${low(l?.name ?? "that kind")} can't do this job. ${no.replace(/\.$/, "")}.`;
}
/** Numbers that aren't about the job, such as a price. They're held to like any others, or said out loud if nothing measures them. */
function spare(words: string, said: string[]): string {
  const used = said.map((w) => plainly(w).replace(/\s+/g, ""));
  let t = plainly(words);
  for (const w of said) t = t.replace(plainly(w), " ");
  for (const a of amounts(t)) if (used.some((u) => u.includes(a.raw.toLowerCase().replace(/\s+/g, "")))) t = t.replace(a.raw, " ");
  return t;
}
/** Settles it. There's nothing to try along the way: every size there is has been tried already. */
const settled = (b: Bench, plan: Plan, made: Made) => settleDown({ ...b, improve: false }, plan, made, { fresh: true, rounds: 0 });

export async function* designCraft(b: Bench, ask: string, is: Pick<Plan, "sort" | "way" | "works"> & { full?: boolean }, log: Entry[], put: Put): AsyncGenerator<Event, Plan | null> {
  const told: Heard = craftGoal(ask),
    given = Object.fromEntries(Object.entries(told).map(([id, h]) => [id, h.v]));
  yield { kind: "busy", says: "Reading what it has to do" };
  // The sums only know wings that something pushes along, so they'd put an engine in it without a word.
  if (/\b(?:hang[- ]?|para)?gliders?\b|\bsailplanes?\b/i.test(ask) && told.people && !/lifting body/i.test(ask)) {
    yield { kind: "refused", says: "The Bench can't design a glider to sit in yet. Ask for a light plane with an engine, or a model glider." };
    return null;
  }
  let plan: Plan = { v: 1, ask, name: "New project", blurb: "", sort: is.sort, way: is.way, extras: [], works: is.works, tune: {}, locked: [], look: { ...BARE, label: "" }, brief: { musts: [], goals: [], loose: [] }, log, by: b.mind.name };
  plan = { ...turn(plan, given), locked: Object.keys(given) };
  plan = { ...plan, brief: { ...plan.brief, musts: plan.brief.musts.map((m) => ({ ...m, words: told[m.slot ?? ""]?.said ?? m.words })) } };
  for (const [id, h] of Object.entries(told))
    if (id !== "eye" && !(id === "layout" && setOf(plan).layout !== h.v)) yield put("you", titled(plan, id), shown(plan, id, h.v), id === "payload" && !told.people && Number(setOf(plan).people) ? `${quoted(h.said)}, and a pilot on top of that weighs about ${PERSON} kg` : quoted(h.said));
  if (!told.people && Number(setOf(plan).people)) yield put("bench", titled(plan, "people"), shown(plan, "people", setOf(plan).people), "Nobody said, and one like this isn't flown without a pilot aboard");
  const not = unlikely(plan, told.layout?.v);
  if (not) yield put("bench", "Left off", not, quoted(told.layout.said));
  // ---- what they left out ----
  const took = await takenFor({ odds: b.mind.odds, signal: b.signal }, ask, told, is.full);
  for (const t of took) {
    /* Settings, and no promises: nobody asked for these. */ if (Object.keys(t.set).length) plan = { ...turn(plan, t.set), brief: plan.brief };
    yield put("model", t.what, t.is, t.why);
  }
  /* Without this it would be a full-size one with nobody in it. */ if (is.full && !Number(setOf(plan).people) && !Number(setOf(plan).payload)) {
    plan = { ...turn(plan, { people: 4 }), brief: plan.brief };
    yield put("bench", "Aboard", "four people, the pilot among them", "Nobody said how many. Say how many to change it");
  }
  if (setOf(plan).from === "runway" && !["from", "runway", "hover", "layout", "glide"].some((k) => k in told) && !took.some((x) => "from" in x.set)) yield put("bench", titled(plan, "from"), shown(plan, "from", "runway"), "Nobody said. Say it has to rise straight up, or be thrown by hand, to change it");
  if (told.eye && setOf(plan).camera) yield put("bench", "Which camera", low(shown(plan, "eye", told.eye.v)), `${quoted(told.eye.said)}. Name another, such as a thermal one, to change it`);
  // ---- the design ----
  yield { kind: "busy", says: "Sizing every kind of aircraft for that" };
  await pause();
  const c = conceived(missionFrom(setOf(plan)));
  if (!c.best) {
    yield* stuck(b, plan, ask, false);
    return null;
  }
  b.signal?.throwIfAborted();
  yield { kind: "busy", says: "Setting out the best one and testing it" };
  await pause();
  const made = build(b.kernel, b.e, plan);
  yield { kind: "draft", plan, made, checks: [] };
  for (const w of made.why ?? []) yield put("bench", w.what, w.pick, w.because);
  const rest = spare(
      ask,
      Object.values(told).map((h) => h.said),
    ),
    does = judged(b, plan);
  plan = yield* numbers(b, plan, measures(made), rest, put);
  plan = yield* dressed(b, ask, plan, made, put);
  const undone = took.some((t) => t.answer === OTHER) ? { way: plan.way, extras: plan.extras } : (await does).brief.undone;
  if (undone) {
    plan = { ...plan, brief: { ...plan.brief, undone } };
    yield put("model", "The main job", "it can't do that yet", "Nothing on it does what you asked for");
  }
  return yield* settled(b, { ...plan, log }, build(b.kernel, b.e, plan));
}

// ---- when they change their mind ----
/** Two figures, the way somebody would say it. */
const round = (v: number) => Number(v.toPrecision(2));
/** What a wish such as "further" comes to: so much more than it does now. "Less far" goes from what was asked of it, or from what it does if nobody asked. */
export function wished(p: Plan, made: Made, m: Move): Value {
  const n = NEEDS[m.slot],
    now = Number(setOf(p)[m.slot]) || 0,
    by = m.by ?? 1,
    harder = by > 1 === (n.op === ">="),
    ms = measures(made),
    f = n.of.map((id) => ms.find((x) => x.id === id)).find((x) => x),
    does = f ? f.value * per(f.unit, n.unit) : 0;
  if (m.slot === "people") return Math.max(0, by >= 2 ? now * 2 : now + (by > 1 ? 1 : -1));
  /* Circling comes on top of the distance, so with none yet it starts from the time in the air. */ if (m.slot === "loiter" && !now && setOf(p).range) return harder ? Math.max(5, round(does * (by - 1))) : 0;
  const from = harder ? (now && does ? (n.op === ">=" ? Math.max(now, does) : Math.min(now, does)) : now || does) : now || does;
  return round(from * by);
}
/** What was only taken for granted makes way for what they say now: half an hour round the field goes once they've said how far. */
const REPLACES: Record<string, string[]> = { range: ["loiter"], loiter: ["range"], hover: ["range", "loiter"], people: ["payload"], payload: ["people"] };
/** Their words as new settings, with what each line of the log should say. */
export function reread(p: Plan, made: Made, words: string, more: Move[] = []): { set: Record<string, Value>; said: Record<string, string> } {
  const { moves: found, left } = moves(words),
    now = setOf(p),
    told = craftGoal(left),
    set: Record<string, Value> = {},
    said: Record<string, string> = {},
    put = (slot: string, v: Value, w: string) => {
      set[slot] = v;
      said[slot] = w;
    };
  for (const m of [...found, ...more]) if (!(m.slot in told)) put(m.slot, m.by === undefined ? (m.to as Value) : wished(p, made, m), m.said);
  for (const [id, h] of Object.entries(told)) put(id, h.v, h.said);
  /* From a runway now, so nothing that rises by itself stays named. */ if (set.from === "runway" && !told.layout && LAYOUTS.find((l) => l.id === now.layout)?.rises) put("layout", "best", said.from);
  /* Named a kind that rises, or wants it to hold still in the air: then it isn't thrown or rolled any more. */ if (set.from === undefined && now.from !== "up" && (Number(set.hover) > 0 || LAYOUTS.find((l) => l.id === set.layout)?.rises)) put("from", "up", said.hover ?? said.layout);
  /* More people weigh more, on top of whatever else goes along. */ if (set.people !== undefined && set.payload === undefined && p.tune.payload !== undefined) put("payload", Math.max(0, Number(now.payload) + (Number(set.people) - Number(now.people)) * PERSON), said.people);
  for (const slot of Object.keys(set)) for (const x of REPLACES[slot] ?? []) if (Number(set[slot]) && !(x in set) && p.tune[x] !== undefined && !p.locked.includes(x)) put(x, 0, said[slot]);
  return { set, said };
}
/** Asking a bit less of it, one thing at a time, and what each would save. There's no other way to make it lighter: the sizing has been after the least weight all along. */
export function leaner(p: Plan, /** What the finished one weighs. */ kilos: number): Option[] {
  const set = setOf(p),
    now = conceived(missionFrom(set)).best?.kg ?? 0,
    /* The first sums leave some of the real parts out, so what they say goes up by as much as this one did. */ grown = now ? kilos / now : 1,
    kg = (v: number) => say(v < 1 ? v * 1000 : v, v < 1 ? "g" : "kg");
  return Object.entries(NEEDS)
    .flatMap(([slot, n]): (Option & { kg: number })[] => {
      const v = Number(set[slot]);
      if (!v || ["people", "kg", "empty"].includes(slot)) return [];
      const to = round(v * (n.op === ">=" ? 0.8 : 1.25)),
        next = turn(p, { [slot]: to }),
        c = conceived(missionFrom(setOf(next)));
      if (!c.best || c.best.kg > now * 0.97) return [];
      const kind = c.best.layout.id === conceived(missionFrom(set)).best?.layout.id ? "" : ` It would be another kind: ${low(c.best.layout.name)}.`;
      return [
        {
          id: slot,
          name: `${n.label}: ${say(to, n.unit)}, not ${say(v, n.unit)}`,
          says: `It would weigh about ${kg(c.best.kg * grown)} and not ${kg(kilos)}.${kind}`,
          plan: { ...next, locked: [...new Set([...p.locked, slot])], log: [...p.log, { who: "you", what: titled(p, slot), pick: shown(next, slot, to), because: "You picked it, to make it lighter" }] },
          kg: c.best.kg,
        },
      ];
    })
    .sort((x, y) => x.kg - y.kg)
    .slice(0, 4)
    .map(({ kg: _, ...o }) => o);
}
/** Nothing does all of it. This finds what would have to give, one thing at a time, and by how little. */
export async function gives(p: Plan, till = Date.now() + 9000, signal?: AbortSignal): Promise<Option[]> {
  const set = setOf(p),
    works = (to: Record<string, Value>) => {
      const next = turn(p, to);
      return conceived(missionFrom(setOf(next))).best ? next : undefined;
    },
    out: Option[] = [],
    add = (slot: string, name: string, plan: Plan) => out.push({ id: slot, name, says: "Then it can be done", plan: { ...plan, locked: [...new Set([...p.locked, slot])] } });
  /* The ones that rule the most out come first, because time is short. */
  for (const slot of ["range", "power", "layout", "cruise", "from", "payload", "people", "loiter", "kg", "empty", "span", "runway", "top", "hover", "stall", "pull", "height"]) {
    if (Date.now() > till) break;
    await pause();
    signal?.throwIfAborted();
    const n = NEEDS[slot],
      v = set[slot];
    if (!p.locked.includes(slot)) continue;
    if (!n) {
      const free = slot === "from" ? "runway" : slot === "power" ? "any" : "best",
        next = v === free || (slot === "from" && v === "thrown") ? undefined : works({ [slot]: free });
      if (!next) continue;
      const best = conceived(missionFrom(setOf(next))).best;
      add(slot, slot === "from" ? "Use a runway or a field" : slot === "layout" ? `Make it another kind: ${low(best?.layout.name ?? "")}` : `Use ${{ battery: "electric motors", petrol: "a piston engine", turboprop: "a turbine", jet: "jet engines" }[best?.power ?? "petrol"]}`, next);
      continue;
    }
    if (!Number(v)) continue;
    const at = (f: number) => (slot === "people" ? Math.max(1, Math.floor(Number(v) * f)) : round(n.op === ">=" ? Number(v) * f : Number(v) / f));
    /* A tenth of it or nothing. If even that's no help, this isn't what stops it. */ let lo = 0.1,
      hi = 1,
      found = works({ [slot]: at(lo) });
    if (!found) continue;
    for (let i = 0; i < 4 && Date.now() < till; i++) {
      const f = (lo + hi) / 2,
        next = works({ [slot]: at(f) });
      if (next) {
        lo = f;
        found = next;
      } else hi = f;
    }
    add(slot, `${n.label}: ${say(at(lo), n.unit)}, not ${say(Number(v), n.unit)}`, found);
  }
  return out;
}
/** Says why nothing does it, and what would. */
async function* stuck(b: Bench, p: Plan, title: string, show: boolean): AsyncGenerator<Event> {
  yield { kind: "busy", says: "Looking for what would have to give" };
  const l = await gives(p, undefined, b.signal),
    why = nothing(conceived(missionFrom(setOf(p))));
  if (show && l.length) yield { kind: "options", title, list: l, picked: -1, because: "Any one of these would do" };
  yield {
    kind: "refused",
    says: `${why} ${
      l.length
        ? `${l.length > 1 ? "Any one of these would do" : "This would do"}: ${l
            .slice(0, 4)
            .map((o) => low(o.name))
            .join("; ")}.`
        : "Easing any one thing isn't enough. Ask it to carry less and go less far as well."
    }`,
  };
}
const CAN = 'You can change what it has to do: how far or how fast it goes, how long it stays up, what it carries, where it takes off, and how wide it may be. Say, for example, "make it go 150 km". You can change its name and its colours too.';
export async function* changeCraft(b: Bench, was: Plan, words: string, put: Put, log: () => Entry[], /** Its name or its colours have changed already. */ heard = false): AsyncGenerator<Event, Plan | null> {
  const old = build(b.kernel, b.e, was),
    ears = reread(was, old, words);
  let { set, said } = ears;
  const lean = LEANER.test(words.toLowerCase());
  if (!Object.keys(set).length && lean) {
    const l = leaner(was, old.kg);
    if (l.length) yield { kind: "options", title: words, list: l, picked: -1, because: "Each of these asks a bit less of it" };
    yield { kind: "refused", says: `It's already the lightest the Bench can find that does all of that${l.length ? ". To make it lighter, ask less of it. Pick one of these" : ", and asking a bit less of it hardly helps"}.` };
    return null;
  }
  if (!Object.keys(set).length && !heard && b.mind.odds) {
    yield { kind: "busy", says: "Working out what should change" };
    const c = await changeIn({ odds: b.mind.odds, signal: b.signal }, words);
    if (c) {
      const f = step(words.toLowerCase());
      ({ set, said } = reread(was, old, "", [{ slot: c.slot, by: c.harder === (NEEDS[c.slot].op === ">=") ? f : 1 / f, said: words }]));
    }
  }
  const rest = spare(words, Object.values(said));
  let next: Plan = { ...turn(was, set), locked: [...new Set([...was.locked, ...Object.keys(set)])] };
  /* Whatever they've stopped wanting is free again. */ next = { ...next, locked: next.locked.filter((k) => !(k in set) || !(set[k] === 0 || set[k] === "any" || set[k] === "best")) };
  const not = unlikely(next, set.layout);
  if (not) {
    yield { kind: "refused", says: not.charAt(0).toUpperCase() + not.slice(1) };
    return null;
  }
  const same = JSON.stringify(missionFrom(setOf(next))) === JSON.stringify(missionFrom(setOf(was)));
  if (same) {
    const priced = yield* numbers(b, was, measures(old), rest, put);
    if (heard || priced.brief.musts.length > was.brief.musts.length) return yield* settled(b, { ...priced, log: log() }, build(b.kernel, b.e, priced));
    yield { kind: "refused", says: Object.keys(set).length ? "That's what it does already." : `The Bench couldn't tell what that changes about its job. ${CAN}` };
    return null;
  }
  yield { kind: "busy", says: "Sizing every kind of aircraft for that" };
  await pause();
  const c = conceived(missionFrom(setOf(next))),
    before = conceived(missionFrom(setOf(was))).best;
  if (!c.best) {
    yield* stuck(b, next, words, true);
    return null;
  }
  next = { ...next, brief: { ...next.brief, musts: next.brief.musts.map((m) => (m.slot && m.slot in said ? { ...m, words: said[m.slot] } : m)) } };
  for (const slot of Object.keys(set)) {
    const from = setOf(was)[slot],
      to = setOf(next)[slot];
    if (from !== to) yield put("you", slot === "eye" ? "Which camera" : titled(next, slot), slot === "eye" ? low(shown(next, slot, to)) : shown(next, slot, to), said[slot] === words ? `The Bench took "${words.slice(0, 60)}" to mean that. Say a number to set it yourself` : quoted(said[slot]));
  }
  if (before && c.best.layout.id !== before.layout.id) yield put("bench", "Another kind of aircraft", low(c.best.layout.name), `It was ${low(before.layout.name)}. With this asked of it, that isn't the lightest that does it all any more`);
  yield { kind: "busy", says: "Setting out the best one and testing it" };
  await pause();
  const made = build(b.kernel, b.e, next);
  next = yield* numbers(b, next, measures(made), rest, put);
  return yield* settled(b, { ...next, log: log() }, build(b.kernel, b.e, next));
}
/** Why nothing can do what these settings ask, and what would work, or nothing if it can be done. */
export async function impossible(p: Plan, signal?: AbortSignal): Promise<string | undefined> {
  const c = conceived(missionFrom(setOf(p)));
  if (c.best) return undefined;
  const l = await gives(p, undefined, signal);
  return `${nothing(c)}${l.length ? ` ${l.length > 1 ? "Any one of these would do" : "This would do"}: ${l.map((o) => low(o.name)).join("; ")}.` : ""}`;
}
/** Whether it came from what it has to do, so that its settings are the job and not the design. */
export const isCraft = (p: Pick<Plan, "sort" | "way">): boolean => p.sort === "aircraft" && p.way === "aircraft";
/** What nobody said, one line each, for whoever has to ask about it. */
export const assumed = (p: Plan): string[] => p.log.filter((x) => x.who === "model" && x.what !== "Name and colours" && x.what !== "It also needs" && x.what !== "The main job").map((x) => `${x.what}: ${x.pick}`);
/** What the tools say, so that whoever is on the other end talks about the job and leaves the design to the sums. */
export const byNeeds = (p: Plan): string =>
  `This aircraft was worked out from what it has to do. Every setting is part of that job, not of the design: change one and the whole aircraft is designed again. ${p.locked.length ? `The person asked for: ${list(p.locked.filter((k) => k in NEEDS || k === "from").map((k) => low(titled(p, k)))) || "nothing with a number"}.` : ""} The log says what the Bench took for granted. Ask the person about those rather than picking for them.`;
