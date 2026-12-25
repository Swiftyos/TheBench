// The Bench as a set of tools, for any model that can call them. The model says what it wants; the sums, the rules, the checks and the simulator are the page's own. Every answer says what failed, what would put it right and what to do next, so a small model can work through it.
import { autofix, type Issue, issuesOf, outLoud } from "./autofix";
import { jobFor } from "./droneJob";
import { danger } from "../design";
import { changed } from "../draw/check";
import { HEAVIEST, loadsOf } from "../draw/idea";
import { draw } from "../draw/shape";
import type { Kernel } from "../geometry";
import { sum as work, SUMS as METHODS } from "../lab/book";
import { craftOf } from "../machine/xplane";
import { grounded } from "../machine/xplane/can";
import { EXTRAS, flown, heard as heardIn, ruledOut, said, SORTS, type Extra, type Question, type Sort, type SortId } from "../machine/blocks/interview";
import { partsOf } from "../machine/families/cobot-goal";
import { partTools } from "../parts/tools";
import type { Value } from "../machine/family";
import { papersOf } from "../machine/papers";
import { SKIES, weatherOf } from "../machine/weather";
import { PLACES } from "../machine/place";
import { Sim, type Task } from "../machine/play";
import { base64, FROM, live, png, shoot, type Angle, type Picture } from "../machine/shoot";
import type { Engine, Vec } from "../sim/engine";
import { COLORS } from "../spec";
import { NONE as EMPTY, type Piece, type Said, type Schema, type Tool } from "../tools/tool";
import { thingOf } from "../things";
import { NONE, type What } from "../things/ask";
import { HOWS, type How } from "../things/thing";
import { mustSays, wishes } from "./brief";
import { change } from "./change";
import { assumed, byNeeds, impossible, isCraft, leaner } from "./crafting";
import { CHIP_WAYS, card as chipCard, chipTool, chipWays, keepChip, startChip } from "./chipTools";
import { isChip, saidChip, wrongChip, type ChipPlan } from "./chips";
import { DRAWS, howToDraw, saysWrong, showDrawing } from "./drawTool";
import { needCore, stale } from "../core/kept";
import { WORDS } from "../core/measures/words";
import { START, TOOLS, TOOL_IDS, type ToolId } from "../materials/tools";
import { mixPlan, needMix } from "../things/any/mix-idea";
import { firmPlan, handsFor, known as ownThings, pinned, usedIn } from "./anything";
import { programIn } from "./drawn";
import { same } from "./known";
import { drewOf, piecesOf } from "./pieces";
import { reprogrammed, written } from "./redraw";
import { between } from "./remake";
import { DRAW, keepRadio, RADIO_WAYS, radioCard, radioTool, radioWays, startRadio } from "./radioTools";
import { isRadio, saidRadio, wrongRadio, type RadioPlan } from "./radios";
import { reportOf } from "../radio/report";
import { all as whole } from "../radio/solve";
import { misfit, missed, off, quick, sofar, strong, trial, worst, type Check, type State } from "./checks";
import { babyIn, between as inTheFeed, circuitKind, noBaby, noCircuit, saidCircuit } from "./notyet";
import { changeSays, fixes, nudges, sideEffects, type Fix } from "./fixes";
import { AIMS, aimed, nothingFor, ONE_AT_A_TIME } from "./aims";
import { scriptTool } from "./script";
import { free as turnable, improving, laden, unsure } from "./improve";
import { decodeChip, decodePlan, decodeRadio, encodePlan } from "./keep";
import "./pay";
import { firmed } from "./prints";
import { bared, build, hasPart, knobs, measures, partName, partsFor, say, turn, WAY, wayWords, whyNot, withPart, type Entry, type Knob, type Made, type Measure, type Must, type Plan } from "./plan";
import { boxy, byWords, needsCircuit, OTHER, stills, weigh } from "./route";
import { BARE, firstLook, hears, likeOf, numbers, place, refuses, short, settleDown, sizeIn, trueLine, type Bench } from "./studio";
import { studies, study, type Sheet } from "./study";
import { colorsIn, named, resized, SIZES } from "./talk";
import { isShop, type ShopPlan } from "../shop/plan";
import { changeShop, checkShop, findShopFixes, makeShopPack, readShopDesign, recordShopQuote, scheduleShopRun, shopIn, startShop, studyShop } from "../shop/tools";
import { SHOP_VIEWS, shopView } from "../shop/views";

/** A design as it's kept. */
export type Kept = { id: string; name: string; says: string; at: string };
/** Where designs live between calls: files on this machine, or a map in a test. */
export type Store = { list(): Kept[]; read(id: string): Plan | ChipPlan | RadioPlan | ShopPlan | null; write(id: string, p: Plan | ChipPlan | RadioPlan | ShopPlan, picture?: () => Uint8Array): void };
export type Shop = {
  k: Kernel;
  e: Engine;
  store: Store /** The page that opens shared links. */;
  site: string /** What the person has to make things with, when that's known here. */;
  tools?: readonly ToolId[] /** Other ways of making parts than the usual ones, for a test. */;
  ways?: Bench["ways"] /** Puts files in a folder and says where they went. */;
  save?(name: string, files: Record<string, Uint8Array>, folder?: string): string /** Where bench.py is, for scripts, when that's known here. */;
  python?: string;
};

/** Keeps designs in memory. Good enough for a test. */
export const memory = (m = new Map<string, Plan | ChipPlan | RadioPlan | ShopPlan>()): Store => ({ list: () => [...m].map(([id, p]) => ({ id, name: p.name, says: p.ask, at: "" })), read: (id) => m.get(id) ?? null, write: (id, p) => void m.set(id, p) });

const list = (xs: string[], and = "and") => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`),
  low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1),
  breathe = () => new Promise((r) => setTimeout(r));
/** Every way of doing every sort of thing, as one flat list. Where two sorts share a word, the second gets a name of its own. */
const TWINS: Record<string, string> = { "worn/arm": "arm brace", "thing/launcher": "toy launcher" },
  WAYS: Record<string, { sort: SortId; way: string; says: string }> = {};
for (const sort of Object.keys(SORTS) as SortId[]) for (const [way, says] of Object.entries(SORTS[sort].ways as Record<string, string>)) WAYS[TWINS[`${sort}/${way}`] ?? (Object.hasOwn(WAYS, way) ? `${sort} ${way}` : way)] = { sort, way, says };
/** Everything that can be started, chips and radios too. */
const KINDS = [...Object.keys(WAYS), ...Object.keys(CHIP_WAYS), ...Object.keys(RADIO_WAYS)];
/** A small model puts the right word in the wrong place: "machine" for the kind, "hat" for how it's made, "gold" for a colour that isn't here. A list of names in the schema got such a call turned away, which cost a turn, and 150 of them slowed every other call. So each word is read for what it is, and one that means nothing here is left out. */
const bare = (x: unknown) =>
    String(x ?? "")
      .trim()
      .toLowerCase()
      .replace(/^(?:an?|the) /, "")
      .replace(/[\s_-]+/g, " "),
  kindNamed = (x: unknown): string | undefined => {
    const t = bare(x);
    return !t ? undefined : /^(?:other|none|none of (?:these|them)|something else)$/.test(t) ? OTHER : (KINDS.find((k) => bare(k) === t) ?? KINDS.find((k) => `${bare(k)}s` === t || bare(k) === `${t}s`));
  },
  howNamed = (x: unknown): How | undefined => {
    const t = bare(x);
    return Object.hasOwn(HOWS, t) ? (t as How) : undefined;
  },
  shade = (x: unknown) => colorsIn(String(x ?? ""))[0];
const partNamed = (x: string): string => (Object.hasOwn(EXTRAS, bare(x)) ? bare(x) : (heardIn(x)[0] ?? x)),
  WORD = { type: "string", maxLength: 60 },
  PARTS = { type: "array", items: WORD, maxItems: 8 };
const nameOf = (p: Pick<Plan, "sort" | "way">) => Object.keys(WAYS).find((k) => WAYS[k].sort === p.sort && WAYS[k].way === p.way) ?? p.way;
const input = (properties: Record<string, unknown>, required: string[] = []): Schema => ({ type: "object", properties, required, additionalProperties: false }),
  ID = { type: "string", maxLength: 60, description: "The design's id, as start_design gave it. list_designs has them all." },
  SHADES = Object.keys(COLORS);
const no = (words: string): Said => ({ say: words, failed: true });

// ---- saying what a design is ----
const facts = (ms: Measure[]) => ms.map((m) => `${m.label}: ${say(m.value, m.unit)}`).join("\n");
const allowed = (k: Knob) =>
    "pick" in k
      ? Object.entries(k.pick)
          .map(([id, w]) => (w === id ? id : `${id} (${w})`))
          .join(" | ")
      : "min" in k
        ? `${k.min} to ${k.max}${k.unit ? ` ${k.unit}` : ""}`
        : "true | false",
  now = (k: Knob) => ("pick" in k ? String(k.now) : typeof k.now === "number" ? say(k.now, (k as { unit?: string }).unit ?? "") : String(k.now));
const settings = (ks: Knob[]) =>
  ks
    .filter((k) => !("pick" in k) || Object.keys(k.pick).length > 1)
    .map((k) => `- ${k.key} = ${now(k)}: ${low(k.says)}. ${allowed(k)}${k.locked ? ". Held where the person asked" : ""}`)
    .join("\n");
const mark = { ok: "OK", note: "Note", warn: "Careful", stop: "FAILS" } as const;
/** Failures first and in full. What passed is only counted. */
const report = (cs: Check[]) => {
  const bad = cs.filter((c) => c.state === "stop" || c.state === "warn"),
    good = cs.filter((c) => c.state === "ok");
  return [
    ...bad.sort((a, b) => Number(b.id === "undone") - Number(a.id === "undone") || Number(b.state === "stop") - Number(a.state === "stop")).map((c) => `${mark[c.state]}. ${c.name}: ${c.says}`),
    ...cs.filter((c) => c.state === "note").map((c) => `Note. ${c.name}: ${c.says}`),
    ...good.filter((c) => c.group === "asked" || c.group === "works").map((c) => `OK. ${c.name}: ${c.says}`),
    ...(good.filter((c) => c.group === "strength").length ? [`OK. Strength: ${good.filter((c) => c.group === "strength").length} parts hold, the weakest with ${Math.min(...good.map((c) => c.finding?.margin ?? 99)).toFixed(1)} times what it needs.`] : []),
    ...(good.some((c) => c.group === "wiring") && !bad.some((c) => c.group === "wiring") ? [`OK. Wiring: every supply, wire and signal ${cs.some((c) => c.id === "wiring:strangers") ? "the Bench has figures for " : ""}is inside its limits with everything flat out.`] : []),
  ].join("\n");
};
const plainChecks = (cs: Check[]) => cs.map(({ id, group, name, state, says, at, finding: f }) => ({ id, group, name, state, says, ...(at !== undefined ? { at } : {}), ...(f ? { value: f.value, limit: f.limit, unit: f.unit, margin: Math.round(f.margin * 100) / 100 } : {}) }));
/** Finds something measured by its id, its label, or a word in people's own way of putting it. */
const named1 = (ms: Measure[], say: string) => {
  const t = say.trim().toLowerCase();
  return (
    ms.find((m) => m.id === t) ??
    ms.find((m) => m.label.toLowerCase() === t) ??
    (/^(weight|mass)$/.test(t)
      ? ms.find((m) => m.id === "kg")
      : /^(cost|budget)$/.test(t)
        ? ms.find((m) => m.id === "price")
        : /^(height)$/.test(t)
          ? ms.find((m) => m.id === "tall")
          : /^(time|runtime|run time|flight time|battery( life)?|runs)$/.test(t)
            ? ms.find((m) => m.id === "minutes")
            : ms.find((m) => m.label.toLowerCase().startsWith(t) && t.length > 3))
  );
};
const table = (ms: Measure[]) => ms.map(({ id, label, value, unit, better }) => ({ id, label, value: Math.round(value * 1000) / 1000, unit, ...(better ? { better } : {}) }));
/** Blue for the least, through green and yellow, to red for the most. */
function heat(s: Sheet): Picture {
  const up = Math.max(1, Math.round(640 / s.w)),
    w = s.w * up,
    h = s.h * up,
    rgba = new Uint8Array(w * h * 4),
    hot = (v: number) => {
      const t = Math.min(1, Math.max(0, v)) * 4,
        c = (k: number) => Math.min(1, Math.max(0, 1.5 - Math.abs(t - k)));
      return [c(3), c(2), c(1)].map((x) => Math.round(x * 235 + 10));
    };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = Math.floor(x / up) + s.w * (s.h - 1 - Math.floor(y / up)),
        c = s.hole?.[i] ? [30, 31, 33] : hot((s.data[i] - s.lo) / Math.max(1e-9, s.hi - s.lo));
      rgba.set([...c, 255], (x + w * y) * 4);
    }
  return { rgba, w, h };
}

export function toolbox(from: () => Promise<Shop>): Tool[] {
  /** Mixtures, and what's worked out from its job, each need a part of the Bench that only comes when it's asked for. It takes a moment once, and then any design can be opened. */
  const open = async (): Promise<Shop> => {
    const s = await from();
    await Promise.all([needMix(), needCore()]);
    return s;
  };
  const built = new Map<string, Made>();
  /** Builds a design, or hands back the one it built a moment ago. */
  const make = (s: Shop, p: Plan) => {
    const key = JSON.stringify([p.sort, p.way, p.extras, p.tune, p.look, p.name, p.like, p.prints, p.reshape, p.adjust, p.made, p.mix, p.core]),
      had = built.get(key);
    if (had) return had;
    const m = build(s.k, s.e, p);
    built.set(key, m);
    if (built.size > 8) built.delete(built.keys().next().value!);
    return m;
  };
  const photo = (b: Made, o: Partial<Angle> = {}): Piece => ({ type: "image", mimeType: "image/png", data: base64(png(shoot(b, { w: 800, h: 560, close: 1.1, ...o }))) });
  const keep = (s: Shop, id: string, p: Plan) => s.store.write(id, p, () => png(shoot(make(s, p), { w: 640, h: 440, close: 1.1, back: "#2a2c2f" })));
  const find = (s: Shop, id: unknown): Plan | Said => {
      const p = s.store.read(String(id));
      return p && !isChip(p) && !isRadio(p) && !isShop(p) ? p : lost(s, id);
    },
    lost = (s: Shop, id: unknown) =>
      no(
        ((l) =>
          l.length
            ? `There's no design called "${id}". There ${l.length > 1 ? "are" : "is"}: ${l
                .slice(0, 20)
                .map((x) => x.id)
                .join(", ")}.`
            : `There's no design called "${id}", and none has been started. Call start_design first.`)(s.store.list()),
      );
  const free = (s: Shop, name: string) => {
    const base =
      name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 30) || "design";
    let id = base;
    for (let n = 2; s.store.read(id); n++) id = `${base}-${n}`;
    return id;
  };
  /** Everything that's checked without running it, and whether what the load is on can take it. The page goes by the first two only, and says the rest on the part's own sheet. */
  const tested = (s: Shop, p: Plan, b: Made, ms?: Measure[]): Check[] => [...quick(p, b, ms), ...strong(s.e, b), ...laden(b, { e: s.e, p })],
    ofLoad = (c: Check) => c.id.startsWith("bears"),
    tooWeak = (cs: Check[]) => cs.find((c) => ofLoad(c) && c.state === "stop");
  /** Only the changes that leave the load no worse off than it is, and never one that leaves nobody knowing. */
  const holding = (s: Shop, p: Plan, b: Made, l: Fix[]): Fix[] => {
    if (!b.m.bears) return l;
    const had = laden(b, { e: s.e, p }),
      was = tooWeak(had);
    return l.flatMap((f) => {
      const now = laden(make(s, f.plan), { e: s.e, p: f.plan }),
        c = tooWeak(now);
      return dimmer(had, now) ? [] : !c ? [f] : was && c.over <= was.over + 1e-6 ? [{ ...f, cures: false }] : [];
    });
  };
  /** Whether some load can't be worked out any more that could be before. */
  const dimmer = (was: Check[], now: Check[]) => now.some((c) => unsure(c) && !was.some((x) => x.id === c.id && unsure(x)));
  /** The changes that help with whatever fails. A part that's too weak for its load says how thick it has to be, so any size in the drawing that is its thickness gets turned to that, and built. */
  const mends = (s: Shop, p: Plan, b: Made, cs: Check[], not?: Set<string>): Fix[] => {
    const rest = cs.filter((c) => !ofLoad(c)),
      out = worst(rest) === "stop" || rest.some((c) => c.state === "warn" && c.over > 0) ? holding(s, p, b, fixes(s.k, s.e, p, { made: b, checks: rest }, { not })) : [],
      weak = cs.filter((c) => ofLoad(c) && c.state === "stop");
    if (weak.length && !drewOf(p)) return [...eased(s, p, b, cs, weak[0], not), ...out];
    return [
      ...weak
        .flatMap((c) => {
          const thin = Number(/\bAt ([\d.]+) mm/.exec(c.says)?.[1]),
            to = Number(/\b(?:draw|make) it ([\d.]+) mm thick|has to be ([\d.]+) mm thick/.exec(c.says)?.slice(1).find(Boolean));
          if (!thin || !to) return [];
          return knobs(p).flatMap((k): Fix[] => {
            if (k.locked || !("min" in k) || k.unit !== "mm" || Math.abs(Number(k.now) - thin) > 0.05) return [];
            const v = Math.round((k.min + Math.ceil((to - k.min) / k.step - 1e-6) * k.step) * 1000) / 1000;
            if (v > k.max || not?.has(`${k.key}=${v}`)) return [];
            const plan = turn(p, { [k.key]: v }),
              now = make(s, plan),
              all = tested(s, plan, now);
            return all.some((x) => x.id === c.id && x.state !== "ok") || dimmer(cs, all) || off(all) >= off(cs) ? [] : [{ key: k.key, from: k.now, to: v, says: changeSays(k, v), gives: `Fixes ${low(c.name)}`, cures: worst(all) !== "stop", left: off(all), plan, costs: sideEffects(measures(b), measures(now)) }];
          });
        })
        .sort((x, y) => x.left - y.left),
      ...out,
    ];
  };
  /** A design with no drawing has no thickness to turn. What it has is less on it, a smaller size, or other stuff, so this finds how little of each does it. */
  const eased = (s: Shop, p: Plan, b: Made, cs: Check[], weak: Check, not?: Set<string>): Fix[] => {
    const good = (k: Knob, v: Value): Fix[] => {
      if (v === k.now || not?.has(`${k.key}=${v}`)) return [];
      const plan = turn(p, { [k.key]: v }),
        now = make(s, plan),
        all = tested(s, plan, now);
      return tooWeak(all) || dimmer(cs, all) || off(all) >= off(cs) ? [] : [{ key: k.key, from: k.now, to: v, says: changeSays(k, v), gives: `Fixes ${low(weak.name)}`, cures: worst(all) !== "stop", left: off(all), plan, costs: sideEffects(measures(b), measures(now)) }];
    };
    const less = (k: Knob): Fix[] => {
      if (!("min" in k)) return [];
      for (let part = 9; part > 3; part--) {
        const v = Math.round((k.min + Math.floor(((Number(k.now) * part) / 10 - k.min) / k.step + 1e-6) * k.step) * 1000) / 1000;
        if (v < k.min || v <= 0) break;
        const f = good(k, v);
        if (f.length) return f;
      }
      return [];
    };
    const ks = knobs(p).filter((k) => !k.locked),
      of = ks.find((k) => k.key === "of"),
      firm = ["wood", "plywood", "hardwood", "steel", "aluminium"];
    return [
      ...ks.filter((k) => ["wide", "deep"].includes(k.key)).flatMap(less),
      ...(of && "pick" in of
        ? firm
            .filter((v) => Object.hasOwn(of.pick, v))
            .flatMap((v) => good(of, v))
            .slice(0, 2)
        : []),
      ...ks.filter((k) => k.key === "load").flatMap(less),
    ];
  };
  /** The state of a design in one answer: what it is, what it measures, what's wrong and what to do next. */
  const card = (s: Shop, id: string, p: Plan, first: string, cs?: Check[], was?: Measure[]): Said => {
    const b = make(s, p),
      ms = measures(b),
      checks = cs ?? tested(s, p, b, ms),
      state = worst(checks),
      ran = checks.some((c) => c.group === "works"),
      moved = was
        ? ms.flatMap((m) => {
            const x = was.find((y) => y.id === m.id);
            return x && Math.abs(x.value - m.value) > Math.abs(x.value) * 0.005 + 1e-9 ? [`${m.label}: ${say(m.value, m.unit)}, was ${say(x.value, x.unit)}`] : [];
          })
        : [];
    const next =
      state === "stop"
        ? p.core
          ? `Next: change_design with "words", to ask less of it or make it with other tools.`
          : sofar(checks) === "stop"
            ? `Next: find_fixes tries every nearby change and says which ones help.`
            : `It isn't finished, and no change of size or parts will finish it. Tell the person what's missing, in plain words.`
        : !ran
          ? `Next: check_design runs it in the simulator.`
          : `${state === "warn" ? (missed(checks).length ? "It works, but it misses a number they gave. Tell them which one and by how much, and ask if that will do. find_fixes may get there." : "It works, with something to be careful about.") : checks.some(unsure) ? "Everything that was checked is met, but not every weight on it was. Tell the person which wasn't, and to load the real thing bit by bit before they trust it." : "Everything checked is met."} It's finished. ${p.core ? `change_design with "words" gives it another job, other tools or a colour, and works it out again.` : "If the person wants it better, improve_design searches for lighter, cheaper or longer-lasting versions."}`;
    return {
      say: [first, was ? (moved.length ? `What moved:\n${moved.join("\n")}` : "Nothing it measures moved.") : facts(ms), report(checks), next].filter(Boolean).join("\n\n"),
      data: { id, name: p.name, kind: nameOf(p), parts: p.extras, finished: ran && state !== "stop", measures: table(ms), checks: plainChecks(checks) },
    };
  };
  /** Drawings that don't hold together yet, by the id they'll have. */ const drafts = new Map<string, { ask: string; thing: string; works: string; prog: string }>();
  /** What was tried on each design and didn't last, so nobody is sent back to it. */ const tried = new Map<string, Set<string>>();
  /** The short list each ask got. Whatever is picked from it is taken, and a word that isn't on it is told so instead of being handed the whole list again. */ const listed = new Map<string, string[]>(),
    /** Something with a shape, so it could be drawn. */ drawable = (w: What) => !["food", "mix", "photo", "skill"].includes(w.how),
    /** Asks that have been turned down. Asking again under another name doesn't change that. */ turned = new Set<string>();
  /** Words that have had the question about a circuit, and words whose owner has said it isn't for a small child. */ const heardOnce = new Set<string>(),
    grownUp = new Set<string>(),
    CIRCUIT = /^(?:(?:electronic|printed|just the|only the) )*(?:circuits?(?: boards?)?|electronics|pcbs?|(?:electronics? |circuit )?modules?)$/;
  /** What the Bench can't design yet, said before anything gets drawn. A connected model hears for itself whether they want the circuit or a finished thing, so it says which. When it didn't and their words name a circuit, it gets asked, once. */
  const notYet = (t: string, thing: string, call_: string, o: { circuit?: boolean; who?: unknown /** The connected model says it holds or guards one. It hears that better than any list of names. */; baby?: boolean } = {}): string | null => {
    const who = String(o.who ?? "").trim(),
      baby = o.baby ? "sure" : grownUp.has(t) ? null : babyIn(t, thing, who);
    if (baby) return `${noBaby(t, thing)}\n\n${baby === "sure" ? "That's settled, so there's nothing more to call. Tell the person." : `Ask the person who it's for, and how old they are. Only if it isn't for a child under three, call ${call_} again with the same words, and say who it's for in "who".`}`;
    if (who) grownUp.add(t);
    const is = saidCircuit(t) ?? (thing ? saidCircuit(thing) : null);
    if (!o.circuit && (!is || heardOnce.has(t))) return null;
    heardOnce.add(t);
    return `${noCircuit(is ?? circuitKind(`${t} ${thing}`))}\n\nTell the person that. Only if what they want is a finished thing with a case round it, call ${call_} again with the same words${o.circuit ? ' and another "how"' : ""}.`;
  };
  /** What the fix button offered for each design, by the name it was offered under. */ const offered = new Map<string, Map<string, Plan>>();
  /** The same button the page has: puts right what it can, and offers what would work if something gave. `same` keeps how it looks. */
  const mended = async (s: Shop, id: string, p: Plan, b: Made, same: boolean, progress?: (share: number, says: string) => void) => {
    const r = await autofix({ k: s.k, e: s.e, plan: p, made: b }, { wall: 20000, build: (q) => make(s, q), ...(same ? { same: true as const } : {}), tell: (_, says) => progress?.(0.6, says) }),
      near = r.left.flatMap((l) => l.near.map((n) => ({ ...n, for: l.issue })));
    offered.set(id, new Map([...(r.did.length ? [["all", r.plan] as const] : []), ...near.map((n) => [n.key, n.plan] as const)]));
    return { ...r, near, plan: { ...r.plan, log: [...p.log, ...r.did.map((d): Entry => ({ who: "bench", what: "Fixed", pick: outLoud(d.fix), because: d.issue.name }))] } };
  };
  /** What the closer look found that the design's own checks don't say, in the same words as on the page. */
  const closer = (l: Issue[], cs: Check[]): Check[] => l.filter((i) => i.on !== "card" && !cs.some((c) => c.id === i.id || c.finding?.id === i.id)).map((i) => ({ id: i.id, group: "rules" as const, name: i.name, state: "warn" as const, says: i.says, over: i.bad, ...(i.finding ? { finding: i.finding } : {}) }));
  /** Every check, a run in the simulator, and the changes that would put right whatever fails, all in one answer. A small model working alone took five calls to get here, and lost its way between them. */
  const full = async (s: Shop, id: string, p: Plan, first: string | ((state: State, checks: Check[]) => string), was?: Measure[], progress?: (share: number, says: string) => void, run?: Check[], fresh = false, /** Only looks, and changes nothing. */ still = false): Promise<Said> => {
    let b = make(s, p),
      cs = run ? [...run, ...laden(b, { e: s.e, p })] : tested(s, p, b),
      also = "";
    // Printed parts that come up short get more walls and filling, as they do in the studio: a few grams, and it looks the same.
    const f = !still && cs.some((c) => c.group === "strength" && c.state === "stop" && !misfit(c)) ? firmed(s.e, p, b) : null;
    if (f) {
      const q: Plan = { ...f.plan, log: [...p.log, ...f.did.map((d): Entry => ({ who: "bench", ...d }))] },
        now = make(s, q),
        all = tested(s, q, now);
      if (off(all) < off(cs) - 1e-6) {
        p = q;
        b = now;
        cs = all;
        run = undefined;
        keep(s, id, p);
        also = ` ${f.did.map((d) => `${d.what}: ${d.pick}. ${d.because}.`).join(" ")}`;
      }
    }
    let nearly: Awaited<ReturnType<typeof mended>>["near"] = [];
    if (!p.core && !p.mix && !cs.some((c) => c.open)) {
      progress?.(0.4, "Putting right what doesn't fit");
      await breathe();
      const had = run ? cs.filter((c) => c.group === "works") : [];
      if (still) cs = [...cs, ...closer(issuesOf({ k: s.k, e: s.e, plan: p, made: b }, { run: false }), cs)];
      else {
        const r = await mended(s, id, p, b, !fresh, progress);
        nearly = r.near;
        if (r.did.length) {
          p = r.plan;
          b = r.made;
          cs = [...quick(p, b), ...strong(s.e, b)];
          run = undefined;
          keep(s, id, p);
          also += ` The Bench put right: ${r.did.map((d) => outLoud(d.fix)).join("; ")}.`;
        }
        cs = [
          ...cs,
          ...closer(
            r.left.map((l) => l.issue),
            cs,
          ),
          ...(run ? had.filter((x) => !cs.includes(x)) : []),
        ];
      }
    }
    if (!run && sofar(cs) !== "stop") {
      progress?.(0.5, "Running it in the simulator");
      await breathe();
      cs.push(trial(s.e, b, { wall: 20000 }).check);
    }
    const state = worst(cs),
      c = card(s, id, p, (typeof first === "string" ? first : first(state, cs)) + also, cs, was);
    const gives = nearly.map((n) => ({ says: n.says, cures: true, less: n.less, change: { id, set: { fix: n.key } } })),
      give = gives.length ? `\n\nNothing fixes the rest as it was asked. These would, if the person agrees to what each gives up:\n${gives.map((g, i) => `${i + 1}. ${g.says}: ${g.less}.\n   change_design ${JSON.stringify(g.change)}`).join("\n")}` : "";
    if (state !== "stop")
      return {
        ...c,
        say: `${c.say}\nIn plain words, for the person: ${trueLine(p, b)}${give}${still && cs.some((x) => x.state === "warn" && x.over > 0) ? `\nTo have the Bench put right what it can: change_design ${JSON.stringify({ id, set: { fix: "all" } })}` : ""}`,
        data: { ...(c.data as object), ...(gives.length ? { fixes: gives } : {}) },
      };
    if (sofar(cs) !== "stop") return c;
    progress?.(0.7, "Trying changes");
    await breathe();
    const rows = mends(s, p, b, cs, tried.get(id)).map((f) => ({ says: ways(f), cures: f.cures, ...looksOf(f), change: asCall(id, p, f) }));
    return { ...c, say: `${c.say.slice(0, c.say.lastIndexOf("\n\nNext: "))}\n\n${rows.length ? offer(rows, fresh) : tooWeak(cs) ? stuck(p) : `Nothing nearby puts it right. Tell the person what fails, or try fewer parts, a different kind, or a smaller ask.`}`, data: { ...(c.data as object), fixes: rows } };
  };
  const REDRAW = "No one setting makes that part strong enough. It has to be drawn thicker, or have something more under it. Or ask the person if it can hold less. To draw it again, call draw_design with this id to see the drawing, then once more with the lines that change.",
    /** One that was never drawn can't be drawn again. */ stuck = (p: Plan) =>
      drewOf(p)
        ? REDRAW
        : `No one setting makes that part strong enough: not a smaller size, not other stuff, and not less on it. Tell the person it's too weak for that. Then ask what may change. change_design can turn more than one setting at once, or call draw_design without an id to draw a new one with thicker parts.`;
  /** Somebody who has seen a design they like doesn't want it to come back with a different body, so that's theirs to say yes to. `fresh` is one nobody has seen yet. */
  const offer = (rows: { says: string; cures: boolean; looks?: string; less?: true; change: object }[], fresh = false) =>
    `${rows.length > 1 ? "Changes that help. Each was built and checked. Pick the one that suits the person best:" : "One change helps. It was built and checked:"}\n${rows.map((r, i) => `${i + 1}. ${r.says}.${r.cures ? "" : " It helps but doesn't cure it."}${r.looks ? ` It won't look the same: ${r.looks.replace(/[.\s]+$/, "")}.` : ""}\n   ${r.less ? "Ask the person first if that's enough for them. Only if they say yes: " : r.looks && !fresh ? "Ask the person first. Only if they say yes: " : ""}change_design ${JSON.stringify(r.change)}`).join("\n")}`;
  /** The studio's own first step, with the connected model as its mind. What it called the thing is the evidence, and code weighs every kind against that. A question it hasn't answered yet goes back to it as a short list. */
  const sorted = async (s: Shop, ask: string, what: What, kind?: string, goesIn?: string[]): Promise<{ is: Pick<Plan, "sort" | "way" | "extras" | "works" | "made" | "mix">; log: Entry[] } | { no: string } | { /** It's mixed, and nobody has said from what. */ asks: "in" } | null> => {
    const stop = new AbortController(),
      log: Entry[] = [],
      w = kind && Object.hasOwn(WAYS, kind) ? WAYS[kind] : undefined;
    let asks = false;
    const known = (q: Question): Record<string, unknown> | null => {
      const can = (q.schema as { properties: { pick?: { enum?: string[] } } }).properties.pick?.enum ?? [];
      if (q.id === "what") return what;
      if (q.id === "in") {
        /* Most of what's made for a garden is built. Only what sounds mixed is worth asking about. */ if (goesIn || w || (what.how === "garden" && !/\b(?:mix|soil|compost|feed|food|fertili[sz]er|spray|mulch)\b/i.test(what.thing))) return { in: goesIn ?? [] };
        asks = true;
        return null;
      }
      if (q.id === "notice" || q.id === "tell") return { pick: "nothing" };
      /* Their own words already say what sort it is, so there's only one answer to give. */ const one = (q.schema as { properties: { picks?: { items?: { enum?: string[] } } } }).properties.picks?.items?.enum ?? [];
      if (q.id === "sort" && one.length === 1) return { picks: one, works: what.works };
      if (!w) return null;
      if (q.id === "shop" || q.id === "which") return w.sort === "thing" ? (can.includes(w.way) ? { pick: w.way } : null) : { pick: can.includes("machine") ? "machine" : q.id === "shop" ? OTHER : NONE };
      return q.id === "sort" && w.sort !== "thing" ? { picks: [w.sort], works: what.works } : q.id === "way" && can.includes(w.way) ? { pick: w.way } : null;
    };
    const mind = {
      name: "a connected model",
      ask: async (q: Question) => {
        const a = known(q);
        if (a) return { because: "", ...a };
        stop.abort();
        throw new Error("It hasn't said");
      },
      /* Which size a number is for: it can't be asked in the middle of this, so the number is left over and said. */ odds: async () => ({}),
    };
    /* Only what goes by the very name comes from the drawings. Anything near is for the model to say. */ const library = (await ownThings().catch(() => [])).filter((k) => same(what.thing, k));
    try {
      const run = place({ kernel: s.k, e: s.e, mind, signal: stop.signal, library, parts: false }, ask, (who, what, pick, because) => {
        const entry: Entry = { who, what, pick, because };
        log.push(entry);
        return { kind: "settled", entry };
      });
      for (;;) {
        const r = await run.next();
        if (r.done) return "no" in r.value ? r.value : { is: r.value.is, log };
      }
    } catch (x) {
      if (stop.signal.aborted) return asks ? { asks: "in" } : null;
      throw x;
    }
  };
  /** What a person says plainly needs no settings named: colours, sizes, numbers, parts, lighter or cheaper. Code reads it the way the page does, and only what it can't tell goes back to the model. */
  const byEar = async (s: Shop, id: string, was: Plan, words: string, progress?: (share: number, says: string) => void): Promise<Said> => {
    const stop = new AbortController(),
      did: string[] = [],
      old = make(s, was),
      before = measures(old);
    let open: Question | undefined,
      last: Plan | null = null,
      run: Check[] | undefined,
      refused = "",
      want = false;
    const it = change(
      {
        kernel: s.k,
        e: s.e,
        ways: s.ways,
        improve: false,
        signal: stop.signal,
        mind: {
          name: "a connected model",
          ask: async (q) => {
            open = q;
            stop.abort();
            throw new Error("It hasn't said");
          },
        },
      },
      was,
      words,
    );
    try {
      for (;;) {
        const r = await it.next();
        if (r.done) {
          last = r.value;
          break;
        }
        const v = r.value;
        if (v.kind === "draft") last = v.plan;
        else if (v.kind === "done") run = v.checks;
        else if (v.kind === "refused") refused = v.says;
        else if (v.kind === "settled") did.push(`${v.entry.what}: ${v.entry.pick}`);
        else if (v.kind === "busy") {
          progress?.(0.4, v.says);
          if (/^Looking for ways to make it/.test(v.says)) {
            want = true;
            await it.return(null);
            break;
          }
        }
      }
    } catch (x) {
      if (!stop.signal.aborted) throw x;
    }
    const wish = want ? wishes(words, before)[0] : undefined;
    if (wish) {
      const rows = holding(s, was, old, nudges(s.k, s.e, was, { made: old, checks: [...quick(was, old, before), ...strong(s.e, old)] }, wish)).map((f) => ({ says: ways(f), cures: true, ...looksOf(f), change: asCall(id, was, f) })),
        m = before.find((x) => x.id === wish.id)!;
      return rows.length ? { say: `${m.label} is ${say(m.value, m.unit)} now. ${offer(rows)}`, data: { fixes: rows } } : no(`Nothing nearby makes that better without breaking something else, so it stays as it is: ${low(m.label)} ${say(m.value, m.unit)}. Tell the person that.`);
    }
    if (refused) return no(`${refused} Nothing was changed.`);
    if (open && open.id !== "fix")
      return no(
        open.id === "fit"
          ? `I couldn't tell what that number is about. Send it in "must". What's measured: ${before.map((m) => m.id).join(", ")}. Nothing was changed.`
          : "thing" in (open.schema as { properties: object }).properties
            ? "That sounds like a different thing. Start it with start_design. Nothing was changed."
            : `I couldn't tell which setting that's about. Send it in "set". Nothing was changed. The settings are:\n${settings(knobs(was))}`,
      );
    if (!last || !did.length) return no(`Nothing changed: it already is that way. The settings are:\n${settings(knobs(was))}`);
    keep(s, id, last);
    const c = await full(s, id, last, `Changed ${last.name}. ${did.join(". ")}.`, before, progress, open ? undefined : run);
    return { ...c, pieces: [photo(make(s, last))] };
  };
  /** Something with a job that can be measured, such as throwing a ball so far, is worked out from that job for the tools they have. Null when it isn't one of those. */
  const fromJob = async (s: Shop, t: string, have: readonly ToolId[] | undefined, /** Another name for it, from the model. */ thing?: string, progress?: (share: number, says: string) => void, signal?: AbortSignal): Promise<{ plan: Plan; checks?: Check[] } | { no: string } | null> => {
    const { designWorked, jobIn } = await import("./worked"),
      log: Entry[] = [],
      mind = {
        name: "a connected model",
        ask: async (): Promise<never> => {
          throw new Error("Nobody to ask");
        },
      },
      it = (await jobIn({ mind }, t)) ?? (thing ? await jobIn({ mind }, thing) : null);
    if (!it) return null;
    const run = designWorked(
      { kernel: s.k, e: s.e, mind, signal, ways: s.ways, ...(have ? { tools: [...have] } : {}) },
      t,
      log,
      (who, what, pick, because) => {
        const entry: Entry = { who, what, pick, because };
        log.push(entry);
        return { kind: "settled", entry };
      },
      it,
    );
    let refused = "",
      checks: Check[] | undefined,
      n = 0;
    for (;;) {
      const r = await run.next();
      if (r.done) return r.value ? { plan: r.value, checks } : r.value === null ? { no: refused } : null;
      const v = r.value;
      if (v.kind === "busy") progress?.(1 - 0.97 ** ++n, v.says);
      else if (v.kind === "refused") refused = v.says;
      else if (v.kind === "done") checks = v.checks;
    }
  };
  /** The tools somebody named, or what most people have. The words nothing is known by come back, so they can be put another way. */
  const toolsOf = async (s: Shop, said: unknown): Promise<{ have?: readonly ToolId[]; lost: string[] }> => {
    const l = ((said as string[] | undefined) ?? []).map((x) => String(x).trim()).filter(Boolean);
    if (!l.length) return { have: s.tools, lost: [] };
    const { toolsIn } = await import("./worked"),
      lost: string[] = [],
      got = new Set<ToolId>();
    for (const x of l) {
      const id = TOOL_IDS.find((t) => t === x.toLowerCase().replace(/[\s_-]+/g, "")),
        all = /^(?:usual |basic |ordinary )?hand ?tools$/i.test(x) ? START.filter((t) => t !== "printer" && t !== "drill") : id ? [id] : toolsIn(`with ${x}`).map((t) => t.id);
      if (all.length) for (const t of all) got.add(t);
      else lost.push(x);
    }
    return { have: TOOL_IDS.filter((t) => got.has(t)), lost };
  };
  /** Every tool by name, since a connected model has to know which ones to add or leave out. */ const made = (l: readonly ToolId[]) => list(l.map((t) => low(TOOLS[t].name)));
  /** An aircraft whose job has to shape all of it. The words say what it has to do, the sums do the designing, and whatever nobody said comes back as a guess to ask about. */
  const fromNeeds = async (s: Shop, t: string, is: Pick<Plan, "sort" | "way" | "works">, said1: Entry[], progress?: (share: number, says: string) => void, signal?: AbortSignal): Promise<{ plan: Plan; checks?: Check[] } | { no: string }> => {
    const { designCraft } = await import("./crafting"),
      log: Entry[] = [...said1],
      mind = {
        name: "a connected model",
        ask: async (): Promise<never> => {
          throw new Error("Nobody to ask");
        },
      },
      run = designCraft({ kernel: s.k, e: s.e, mind, signal, ways: s.ways }, t, is, log, (who, what, pick, because) => {
        const entry: Entry = { who, what, pick, because };
        log.push(entry);
        return { kind: "settled", entry };
      });
    let refused = "",
      checks: Check[] | undefined,
      n = 0;
    for (;;) {
      const r = await run.next();
      if (r.done) return r.value ? { plan: r.value, checks } : { no: refused || "The Bench couldn't work one out for that." };
      if (r.value.kind === "refused") refused = r.value.says;
      else if (r.value.kind === "done") checks = r.value.checks;
      else if (r.value.kind === "busy") progress?.(Math.min(0.9, 0.1 + 0.15 * n++), r.value.says);
    }
  };
  /** One that was worked out has no settings to turn. */ const byJob = (p: Plan) => {
    const say = WORDS[p.core?.jobs[0].measure ?? ""]?.hint;
    return `It was worked out from what it has to do, so there's nothing on it to turn by hand. Send change_design "words" instead: what it should do now${say ? `, such as "${low(say)}"` : ""}, which tools there are, or a colour.`;
  };
  /** There's no nearby change to try: the sums have been through them all. Only asking less of it makes it lighter. */
  const easing = (id: string, p: Plan, m: Made): Said => {
    const l = leaner(p, m.kg),
      rows = l.map((o) => ({ says: `${o.name}. ${o.says}`, cures: false, change: { id, set: { [o.id]: o.plan.tune[o.id] } } }));
    return {
      say: `${byNeeds(p)}\n\n${rows.length ? `It's already the lightest the Bench can find for that job. Asking a bit less of it is what makes it lighter:\n${rows.map((r) => `- ${r.says} change_design ${JSON.stringify(r.change)}`).join("\n")}\nAsk the person before giving any of these up.` : "It's already the lightest the Bench can find for that job, and asking a bit less of it hardly helps."}`,
      data: { fixes: rows, versions: [] },
    };
  };
  const about = (id: string, p: Plan) =>
    p.core
      ? `${p.name} (id: ${id}). It was worked out from what it has to do:\n${p.core.jobs.map((j) => `- ${j.says}`).join("\n")}\nIt was made for somebody with these tools: ${made(p.core.shop.tools)}.`
      : `${p.name} (id: ${id}). ${SORTS[p.sort].says.charAt(0).toUpperCase()}${SORTS[p.sort].says.slice(1)}: ${low(wayWords(p))}.${p.extras.length ? ` It has: ${list(p.extras.map((x) => EXTRAS[x]))}.` : ""}`;
  /** Reads the numbers and named things out of somebody's words, with no model to ask. */
  const listen = async (s: Shop, p: Plan, words: string): Promise<{ plan: Plan; open: string[] }> => {
    const put = (who: Entry["who"], what: string, pick: string, because: string) => {
        p = { ...p, log: [...p.log, { who, what, pick, because }] };
        return { kind: "settled" as const, entry: { who, what, pick, because } };
      },
      run = numbers(
        {
          kernel: s.k,
          e: s.e,
          mind: {
            name: "",
            ask: async () => {
              throw new Error("Nobody to ask");
            },
          },
        } as Bench,
        p,
        measures(make(s, p)),
        words,
        put,
      );
    for (;;) {
      const r = await run.next();
      if (r.done) {
        p = { ...r.value, log: p.log };
        break;
      }
    }
    return { plan: { ...p, brief: { ...p.brief, loose: [] } }, open: p.brief.loose };
  };
  /** Numbers that nobody could place are told to the connected model, which can ask. They aren't left on the design. */ const unplaced = (open: string[]) => (open.length ? `\n\nI couldn't tell what ${list(open.map((x) => `"${x}"`))} is about. Say so with change_design and "must".` : ""),
    clear = (p: Plan): Plan => (p.brief.loose.length ? { ...p, brief: { ...p.brief, loose: [] } } : p);
  const paint = (p: Plan, color: unknown, accent: unknown): Plan => {
    const c = COLORS[String(color ?? "")] ?? p.look.color;
    let a = COLORS[String(accent ?? "")] ?? p.look.accent;
    if (a === c) a = c === COLORS.orange ? COLORS.black : COLORS.orange;
    return { ...p, look: { ...p.look, color: c, accent: a } };
  };
  const call = (p: Plan, name: unknown): Plan => {
    const n = String(name ?? "")
      .replace(/[\u0000-\u001f]+/g, " ")
      .trim()
      .slice(0, 24)
      .replace(/[\ud800-\udbff]$/, /* half an emoji */ "");
    return n ? { ...p, name: n, look: { ...p.look, label: n.toUpperCase().slice(0, 14) } } : p;
  };
  const wrongParts = (p: Pick<Plan, "sort" | "way">, xs: string[]) => {
    const can = partsFor(p),
      bad = xs.filter((x) => !can.includes(x as Extra));
    return bad.length ? `This can't have ${list(bad, "or")}. It can have: ${can.map((x) => `${x} (${partName(p, x)})`).join(", ") || "nothing extra"}.` : "";
  };
  const must = {
    type: "array",
    maxItems: 8,
    description: "Numbers it's held to. Every check from then on says whether they're met.",
    items: {
      type: "object",
      required: ["measure", "is", "value"],
      additionalProperties: false,
      properties: { measure: { type: "string", description: "The id of something measured, such as kg, minutes, price, long, wide or tall. read_design lists them." }, is: { type: "string", enum: ["at least", "at most", "about"] }, value: { type: "number", description: "In the unit it's shown in." } },
    },
  };
  /** What would look different, or what it would be for, if a change does that. */ const looksOf = (f: { looks?: string; key?: string }): { looks?: string; less?: true } => ({
    ...(f.looks ? { looks: f.looks } : {}),
    /** How much it has to hold isn't for a model to settle. */ ...(f.key === "load" ? { less: true as const } : {}),
  });
  const ways = (f: Fix) => `${f.says}. ${f.gives}${f.costs.length ? `. What else moves: ${f.costs.map((c) => `${c.label.toLowerCase()} ${c.by}`).join(", ")}` : ""}`,
    asCall = (id: string, was: Plan, f: Fix) => {
      const gone = was.extras.filter((x) => !f.plan.extras.includes(x)),
        set = Object.fromEntries(Object.entries(f.plan.tune).filter(([k, v]) => was.tune[k] !== v));
      if (JSON.stringify(f.plan.prints) !== JSON.stringify(was.prints)) set.prints = "stronger";
      return { id, ...(Object.keys(set).length ? { set } : {}), ...(gone.length ? { take_off: gone } : {}) };
    };

  const tools: Tool[] = [
    {
      name: "catalogue",
      title: "See what can be made",
      reads: true,
      description: "Lists every kind of thing the Bench can design. Give a kind to see what parts can be added to it. Use it before start_design when you aren't sure which kind fits.",
      input: input({ kind: { ...WORD, description: "Leave it out to see them all." } }),
      run({ kind: kind0 }) {
        if (kind0 === "shop")
          return {
            say: "shop: A workshop, designed as modules in bays with power, air, a production run, a safety case and a cost roll-up. It has shop studies rather than parts.\n\nNext: start_shop with words.",
            data: { kind: "shop", says: "A workshop with layout, power, air, run, safety and cost studies.", parts: {} },
          };
        const kind = kindNamed(kind0);
        if (kind0 && (!kind || kind === OTHER)) return no(`There's no kind called "${kind0}". There are: ${KINDS.join(", ")}.`);
        if (kind && Object.hasOwn(RADIO_WAYS, String(kind))) return { say: `${kind}: ${RADIO_WAYS[String(kind)].says}. It has settings rather than parts; start_design lists them. draw_antenna takes a shape of your own.\n\nNext: start_design with kind "${kind}".`, data: { kind, says: RADIO_WAYS[String(kind)].says } };
        if (kind && Object.hasOwn(CHIP_WAYS, String(kind))) return { say: `${kind}: ${CHIP_WAYS[String(kind)].says}. It has settings rather than parts; start_design lists them.\n\nNext: start_design with kind "${kind}".`, data: { kind, says: CHIP_WAYS[String(kind)].says } };
        if (kind) {
          const w = WAYS[kind as string],
            s = SORTS[w.sort] as Sort,
            can = partsFor(w);
          return {
            say: `${kind}: ${w.says}. It's ${s.says}.\n\n${can.length ? `Parts it can have:\n${can.map((x) => `- ${x}: ${partName(w, x)}`).join("\n")}` : "It has settings rather than parts. read_design lists them."}\n\nNext: start_design with kind "${kind}".`,
            data: { kind, sort: w.sort, says: w.says, parts: Object.fromEntries(can.map((x) => [x, partName(w, x)])) },
          };
        }
        return {
          say: `${(Object.keys(SORTS) as SortId[])
            .map(
              (id) =>
                `${SORTS[id].says.charAt(0).toUpperCase()}${SORTS[id].says.slice(1)}, like: ${SORTS[id].like}\n${Object.keys(WAYS)
                  .filter((k) => WAYS[k].sort === id)
                  .map((k) => `- ${k}: ${WAYS[k].says}`)
                  .join("\n")}`,
            )
            .join("\n\n")}\n\n${chipWays()}\n\n${radioWays()}\n\nshop: A workshop with layout, power, air, run, safety and cost studies.\n\nNext: start_design with one of these as the kind.`,
          data: { kinds: Object.fromEntries([...Object.entries(WAYS), ...Object.entries(CHIP_WAYS), ...Object.entries(RADIO_WAYS)].map(([k, w]) => [k, w.says])) },
        };
      },
    },

    {
      name: "start_design",
      title: "Start a design",
      description:
        'Starts designing something from what a person asked for, in their own words. The Bench works out every size, motor, battery, board and wire, builds it in 3D, runs every check and tries it in the simulator. The answer says whether it\'s finished or which changes would put it right. Numbers in the words, such as "under 2 kg" or "runs for 20 minutes", are picked up and held to.',
      input: input(
        {
          words: { type: "string", minLength: 3, maxLength: 1000, description: "What the person asked for, word for word. Add nothing: numbers and parts are read from it." },
          thing: { type: "string", minLength: 2, maxLength: 200, description: 'The thing that gets made, in one to four plain words, such as "soil moisture alarm".' },
          works: { type: "string", maxLength: 600, description: "One plain sentence on how the real thing does its job." },
          how: {
            ...WORD,
            description: `How it's made, in one word. ${Object.entries({
              ...HOWS,
              gadget: "a finished thing with electronics in it: a sensor, light, sound or display, an Arduino or Raspberry Pi thing, or a hacked electronic item",
              circuit: "only the electronics: a circuit, a board or a module that goes inside or between other equipment",
            })
              .map(([k, v]) => `${k}: ${v}`)
              .join("; ")}.`,
          },
          who: { type: "string", maxLength: 120, description: 'Who it\'s for, only if the person said, such as "my mother" or "a boy of six".' },
          for_baby: { type: "boolean", description: "True if a baby or a child under three will be in it, on it, carried by it or kept safe by it, or if it's a child's seat for a car or a bike. Leave it out for toys, clothes and things that only stand nearby." },
          kind: { ...WORD, description: "Leave it out at first: the Bench works out the kind from the rest. If it can't tell, it answers with a few names, and this is where the right one goes." },
          tools: { type: "array", items: WORD, maxItems: 40, description: 'What the person has to make it with, such as "hand tools", "drill" or "laser cutter". Leave it out unless they said: it goes by the tools they\'ve ticked in the Bench, or by hand tools, a drill and a 3D printer if they haven\'t ticked any.' },
          goes_in: { type: "array", items: WORD, maxItems: 14, description: "Only for food and mixtures: what gets weighed out and mixed in, in plain shop names, the one there's most of first." },
          name: { type: "string", maxLength: 80, description: "A short name for it." },
          color: { ...WORD, description: "Leave it out: colours are read from the words. Yours is used only if they name none." },
          accent: { ...WORD, description: "The second colour, the same way." },
        },
        ["words"],
      ),
      async run({ words, thing: thing0, works, how: how0, kind: kind0, tools: have0, goes_in, who, for_baby, name, color, accent }, { progress, signal }) {
        const how = howNamed(how0) ?? howNamed(kind0),
          kind = howNamed(kind0) && kindNamed(kind0) === undefined ? undefined : (kindNamed(kind0) ?? (how0 && !howNamed(how0) ? kindNamed(how0) : undefined)),
          thing = thing0 ?? (kind0 && !kind && !howNamed(kind0) ? kind0 : undefined);
        const t = String(words),
          stop = refuses(t);
        if (stop) return no(stop);
        const not = notYet(t, String(thing ?? ""), "start_design", { circuit: [how0, kind0].some((x) => CIRCUIT.test(bare(x))), who, baby: for_baby === true });
        if (not) return no(not);
        /* An amplifier or a filter for an antenna isn't an antenna. */ const air = inTheFeed(t) || (thing && inTheFeed(String(thing))) ? null : (saidRadio(t) ?? (thing ? saidRadio(String(thing)) : null) ?? (kind && !thing && Object.hasOwn(RADIO_WAYS, String(kind)) ? { radio: RADIO_WAYS[String(kind)].radio } : null)),
          unfit = air?.radio === "antenna" ? wrongRadio(t) : null;
        if (unfit) return no(`${unfit}\n\nTell the person that.`);
        if (air) {
          const s = await open();
          progress?.(0.05, "Reading the words");
          return startRadio(s, t, (n) => free(s, n), { name, color: shade(color), accent: shade(accent), tell: progress });
        }
        const chip = saidChip(t),
          hit = kind && Object.hasOwn(CHIP_WAYS, String(kind)) && (chip || !thing) ? { kind: CHIP_WAYS[String(kind)].chip } : chip;
        if (hit) {
          const none = wrongChip(t);
          if (none) return no(`${none}\n\nTell the person that, and ask whether a gadget would do.`);
          if (!hit.kind)
            return no(
              `Say what kind of chip it is, and call this again with one of these as "kind":\n${Object.entries(CHIP_WAYS)
                .map(([k, w]) => `- ${k}: ${w.says}`)
                .join("\n")}`,
            );
          const s = await open();
          progress?.(0.3, "Laying it out");
          return startChip(s, t, hit.kind, (n) => free(s, n), { name, color: shade(color), accent: shade(accent), picked: !!kind });
        }
        /* What it's for can be measured, so nothing has to be guessed: it's worked out, part by part, for the tools they have. */ if (!kind) {
          const s = await open(),
            { have, lost } = await toolsOf(s, have0);
          if (lost.length)
            return no(
              `There's no tool called ${list(
                lost.map((x) => `"${x}"`),
                "or",
              )} here. Say it another way, such as "coping saw", "drill" or "laser cutter".`,
            );
          const j = await fromJob(s, t, have, thing ? String(thing) : undefined, progress, signal);
          if (j && "no" in j) return no(`${j.no}\n\nTell the person that. Other tools or an easier job can be sent with start_design.`);
          if (j) {
            let p = clear(call(j.plan, name));
            if (shade(color) || shade(accent)) p = paint(p, shade(color), shade(accent));
            const id = free(s, p.name);
            keep(s, id, p);
            const c = await full(s, id, p, about(id, p), undefined, progress, p === j.plan ? j.checks : undefined, true);
            return { ...c, say: c.say + unplaced(j.plan.brief.loose), pieces: [photo(make(s, p))] };
          }
        }
        const told = said(t),
          near = byWords(t),
          what: What | null = thing
            ? {
                thing: String(thing).trim().slice(0, 48),
                works: String(works ?? "")
                  .trim()
                  .slice(0, 200),
                how: how ?? "rigid",
              }
            : null,
          forced = kind && !what && Object.hasOwn(WAYS, String(kind)) ? WAYS[String(kind)] : undefined;
        let w: { sort: SortId; way: string } | undefined = forced ?? near.sure,
          said1: Entry[] | null = null,
          had: Extra[] | null = null,
          does = "";
        const lines = (ks: string[]) => ks.map((k) => `- ${k}: ${WAYS[k].says}`).join("\n"),
          cannot = (x: string, ks: string[]) => `The Bench can't design ${/^(an?|the|some) /i.test(x) || /[^s]s$/.test(x) ? x : `${/^[aeiou]/i.test(x) ? "an" : "a"} ${x}`} yet.${ks[0] ? ` The nearest it can make is "${ks[0]}": ${WAYS[ks[0]].says}.` : ""}`,
          tellThem = "\n\nThat's settled, so there's nothing more to call. Tell the person in a sentence or two, and ask whether something else would do.",
          drawIt = `\n\nIf you can write a drawing as a short program, call draw_design with the same "words" and "thing". When it can't be made here, tell the person that, and ask whether something else would do.`;
        const s = await open();
        if (what) {
          const still = stills(t, what),
            few = ((x) => {
              const near = [...still.slice(0, 2), ...x.recipes.slice(0, 4), ...x.machines.filter((m, i) => !i || (x.motor && m.score >= 0.6 * x.machines[0].score)).slice(0, 3)]; /* A small electronic box can always be made, when there's something for it to notice or to say. */
              return [...new Set([...near, ...(boxy(what.how, `${t} ${what.works}`) && !near.some((m) => m.sort === "device") ? [x.machines.find((m) => m.sort === "device") ?? { sort: "device" as const, way: "desk box" }] : [])].map(nameOf))];
            })(weigh(t, what));
          if (kind === OTHER) return no(cannot(what.thing, few) + (drawable(what) ? drawIt : tellThem));
          const r = await sorted(s, t, still.some((x) => nameOf(x) === kind) ? { ...what, how: thingOf(still.find((x) => nameOf(x) === kind)!.way)!.how[0] } : what, kind ? String(kind) : undefined, goes_in as string[] | undefined);
          if (r && "asks" in r)
            return no(
              `${what.thing.charAt(0).toUpperCase()}${what.thing.slice(1)} is made by mixing, so say what goes in. Call start_design again with the same "words", "thing", "works" and "how", and put in "goes_in" what gets weighed out and mixed in: plain shop names, the one there's most of first, no amounts. If it's built and not mixed, send an empty list.`,
            );
          const shown = listed.get(t),
            mine = kind && Object.hasOwn(WAYS, String(kind)) ? String(kind) : undefined;
          /* Turned down for good, unless it came with a real kind that nobody has seen on a list yet. */ if (r && "no" in r && (!mine || turned.has(t) || /^That sounds like a skill/.test(r.no))) {
            turned.add(t);
            return no(r.no + (/^The Bench can't design/.test(r.no) && drawable(what) ? drawIt : tellThem));
          }
          /* Drawn from one of the things the Bench knows, or worked out from what goes in. Its sizes and its colours came with it. */ if (r && "is" in r && (r.is.made || r.is.mix)) {
            if (r.is.mix) await needMix();
            const log = [...r.log],
              put = (who: Entry["who"], what_: string, pick: string, because: string) => {
                const entry: Entry = { who, what: what_, pick, because };
                log.push(entry);
                return { kind: "settled" as const, entry };
              },
              by = "a connected model",
              at = { kernel: s.k, e: s.e },
              p0 = call({ ...(r.is.mix ? pinned(at, mixPlan(t, r.is.mix, { works: r.is.works, log, by }), put, ["money", "time"]) : firmPlan(at, t, r.is.made!, { log, by }, put)).plan, log }, name),
              p = clear(p0),
              id = free(s, p.name);
            progress?.(0.4, "Checking it");
            keep(s, id, p);
            const c = await full(s, id, p, about(id, p), undefined, progress, undefined, true),
              left = log.filter((x) => x.what === "Left off");
            return { ...c, say: c.say + (left.length ? `\n\nLeft off: ${left.map((x) => `${x.pick}. ${x.because}`).join(". ")}. Tell the person.` : "") + unplaced(p0.brief.loose), pieces: [photo(make(s, p))] };
          }
          if (r && "is" in r) {
            w = r.is;
            said1 = r.log;
            had = r.is.extras;
            does = r.is.works;
          } else if (mine && shown?.includes(mine)) {
            w = WAYS[mine];
            said1 = [{ who: "model", what: "What it is", pick: wayWords(w), because: what.works || "Picked by the connected model" }];
            does = what.works;
          } else {
            /* A real kind that code wouldn't have thought of goes on the list too, so it's seen with what it means before it's taken. */ const ks = [
                ...(mine && !few.includes(mine) ? [mine] : []),
                ...(few.length || mine ? few : (Object.keys(SORTS) as SortId[]).filter((x) => x !== "thing").map((sort) => nameOf({ sort, way: Object.keys(SORTS[sort].ways)[0] }))),
              ],
              again = !!shown;
            listed.set(t, ks);
            return no(
              again
                ? `${kind0 ? `"${kind0}" isn't a name on the list.` : `"kind" was left out.`} "kind" has to be one of these, exactly as it's written here: ${ks.join(", ")}, ${OTHER}. Which of them is ${/^(an?|the|some) /i.test(what.thing) ? "" : "the "}${what.thing}? If none of them is, send "${OTHER}".`
                : `Can the Bench make that very thing? Which line does it belong on?\n${lines(ks)}\n- ${OTHER}: it isn't any of these\n\nA bench that makes guitar stands can't make a guitar, so it's "${OTHER}" unless one of them is the thing itself.\n\nNext: call start_design again with the same "words", "thing" and "how", and put the name at the start of that line in "kind".`,
            );
          }
        }
        // Only the nearest few, because a small model lost its way in a list of eighty.
        if (!w) {
          const few = near.list.length > 1 ? near.list.map(nameOf) : Object.keys(WAYS).filter((k) => WAYS[k].sort === told.sort);
          return no(
            few.length
              ? `Say what kind of thing it is, and call this again with one of these as "kind":\n${lines(few)}\n\nThese come nearest. If it's none of them, "catalogue" lists everything the Bench can make.`
              : `The Bench has nothing that goes by that name. Call this again and say what it is with "thing", "works" and "how". If one of these would do, send it as "kind": ${Object.keys(WAYS).join(", ")}. "catalogue" says what each one is.`,
          );
        }
        if (isCraft(w)) {
          const r = await fromNeeds(
            s,
            t,
            { ...w, works: does },
            (said1 ?? []).filter((x) => x.what !== "Left off"),
            progress,
            signal,
          );
          if ("no" in r) return no(`${r.no}\n\nTell the person that. Which of those they'd give up is for them to say. Then call start_design again with the new words.`);
          let p = call(r.plan, name);
          if (shade(color) || shade(accent)) p = paint(p, shade(color), shade(accent));
          const id = free(s, p.name);
          keep(s, id, p);
          const c = await full(s, id, p, about(id, p), undefined, progress, p === r.plan ? r.checks : undefined, true),
            open = assumed(p);
          return { ...c, say: `${c.say}\n\n${byNeeds(p)}${open.length ? `\n\nNobody said these, so the Bench took them for granted. Tell the person, and ask whether they're right:\n${open.map((x) => `- ${x}`).join("\n")}` : ""}`, pieces: [photo(make(s, p))] };
        }
        const can = partsFor(w),
          heardParts = had ?? (w.sort === "aircraft" ? flown(t, told.extras) : w.way === "work arm" ? partsOf(t, told.extras) : told.extras);
        progress?.(0.1, `Building it: ${w.sort}/${w.way}`);
        // A small model asked which parts it needs always names more than were asked for, so nobody asks it. What the words call for goes on, and change_design adds the rest.
        const extras = heardParts.filter((x) => can.includes(x)),
          like = likeOf(t);
        let p: Plan = {
          v: 1,
          ask: t,
          name: "New design",
          blurb: "",
          sort: w.sort,
          way: w.way,
          extras,
          ...(like ? { like } : {}),
          works: does,
          tune: {},
          locked: [],
          look: { ...BARE, label: "" },
          brief: { musts: [], goals: [], loose: [] },
          log: said1 ?? [{ who: forced ? "model" : "you", what: "What it is", pick: wayWords(w), because: forced ? "Picked by the connected model" : "The words settle it" }],
          by: "a connected model",
        };
        const ear = hears(p, t),
          /* Nobody has said what the drone is for. */ use = p.sort === "aircraft" && p.way === "drone" ? await jobFor({}, t, ear.told) : null,
          own = { ...named(t, knobs(p)), ...Object.fromEntries(Object.entries({ ...use?.told, ...ear.told }).map(([k, h]) => [k, h.v])), ...(can.includes("gps") && w.sort === "aircraft" && ruledOut(t).includes("gps") ? { gps: false } : {}) };
        if (Object.keys(own).length) p = { ...turn(p, own), locked: Object.keys(own) };
        p = call(p, name || (what ? what.thing : short(t)).replace(/^./, (c) => c.toUpperCase()));
        p = { ...p, brief: { ...p.brief, musts: [...p.brief.musts, ...ear.musts] } }; /* A tray on something that rocks from foot to foot: it goes on without, and says why. */
        const fit = bared(s.e, p, make(s, p));
        if (fit.lost.length) p = { ...fit.plan, log: [...p.log, ...fit.lost.map((x): Entry => ({ who: "bench", what: "Left off", pick: low(x.name), because: x.why }))] };
        const heard = await listen(s, p, ear.rest),
          dress = firstLook(make(s, p), p, t, { color: shade(color), accent: shade(accent) });
        p = { ...heard.plan, look: dress.look };
        const word = ear.jobs || use ? null : sizeIn(t);
        if (word && word !== "usual") p = turn(p, resized(knobs(p), SIZES[word]));
        const id = free(s, p.name);
        progress?.(0.4, "Checking it");
        keep(s, id, p);
        const c = await full(s, id, p, about(id, p), undefined, progress, undefined, true);
        const cant = [...(said1 ?? []).filter((x) => x.what === "Left off"), ...fit.lost.map((x) => ({ pick: low(x.name), because: x.why.replace(/\.$/, "") })), ...dress.lost.map((pick) => ({ pick, because: "It has no part by that name to colour" }))]; // Asked for, and this kind can't have it.
        const others =
            forced || what || (told.sort && told.way)
              ? []
              : near.list
                  .filter((x) => x !== near.sure)
                  .slice(0, 2)
                  .map(nameOf),
          meant = what && kind && kind !== nameOf(p) && Object.hasOwn(WAYS, String(kind)) ? String(kind) : "";
        return {
          ...c,
          say:
            c.say +
            (use && !use.like ? `\n\nThe words don't say what the drone is for, so this is a folding camera drone. If it's for another job, such as spraying crops, looking at roofs or carrying something, call change_design with the job in "words".` : "") +
            (cant.length ? `\n\nLeft off: ${cant.map((x) => `${x.pick}. ${x.because}`).join(". ")}. Tell the person.` : "") +
            (meant ? `\n\nGoing by the words this is "${nameOf(p)}", not "${meant}". Only if the person says otherwise: change_design ${JSON.stringify({ id, kind: meant })}` : "") +
            (others.length
              ? `\n\nThe words didn't come with a kind, so I took it as "${nameOf(p)}". If that's wrong, call this again with a kind, such as ${list(
                  others.map((x) => `"${x}"`),
                  "or",
                )}.`
              : "") +
            unplaced(heard.open),
          pieces: [photo(make(s, p))],
        };
      },
    },

    {
      name: "read_design",
      title: "Read a design",
      reads: true,
      description: "Shows everything about a design: what it measures, every setting that can be changed with the values it allows, the jobs it can do in the simulator, and who decided what. Use it before change_design.",
      input: input({ id: ID }, ["id"]),
      async run({ id }) {
        const s = await open(),
          sp = shopIn(s.store, id);
        if (sp) return readShopDesign(String(id), sp);
        const p = find(s, id);
        if ("say" in p) return p;
        const b = make(s, p),
          ms = measures(b),
          ks = knobs(p),
          pl = b.m.play;
        return {
          say: `${about(String(id), p)}\nAsked for: "${p.ask}"\n\nMeasures\n${ms.map((m) => `- ${m.id}: ${m.label.toLowerCase()}, ${say(m.value, m.unit)}`).join("\n")}\n${p.brief.musts.length ? `\nHeld to\n${p.brief.musts.map((m) => `- ${mustSays(m)}`).join("\n")}\n` : ""}${p.core ? "" : `\nSettings\n${settings(ks)}\n`}\nJobs it can do\n${pl.skills.map((k) => `- ${k.id}: ${low(k.says)}${k.needs ? ` (needs ${k.needs === "number" ? `n${k.unit ? `, in ${k.unit}` : ""}` : `at, a ${k.needs}`})` : ""}`).join("\n") || "- none"}\n\n${
            p.core
              ? byJob(p)
              : isCraft(p)
                ? byNeeds(p)
                : `Parts that can be added: ${
                    partsFor(p)
                      .filter((x) => !hasPart(p, x))
                      .join(", ") || "none"
                  }`
          }`,
          data: {
            id,
            name: p.name,
            kind: nameOf(p),
            asked: p.ask,
            parts: p.extras,
            measures: table(ms),
            musts: p.brief.musts,
            settings: ks.map((k) => ({ key: k.key, name: k.name, now: k.now, held: k.locked, ...("pick" in k ? { pick: Object.keys(k.pick) } : "min" in k ? { min: k.min, max: k.max, step: k.step, unit: k.unit } : {}) })),
            jobs: pl.skills.map((k) => ({ do: k.id, says: k.says, needs: k.needs })),
            places: pl.places,
            decisions: p.log,
          },
        };
      },
    },

    {
      name: "change_design",
      title: "Change a design",
      description:
        'Changes a design. Send what the person said as "words" and the Bench reads colours, sizes, numbers, parts and wishes such as "lighter" from it. Or send exact settings, parts, or numbers it\'s held to. Everything else is worked out again to suit, and every check is run. The answer says what moved, and whether it\'s finished or which changes would put it right.',
      input: input(
        {
          id: ID,
          set: { type: "object", additionalProperties: { type: ["number", "string", "boolean", "null"] }, description: 'Settings and their new values, such as {"prop": "7"}. read_design lists them.' },
          add: { ...PARTS, description: "Parts to add, such as camera or lights." },
          take_off: { ...PARTS, description: "Parts to take off." },
          kind: { ...WORD, description: "Do the same job a different way. Its settings start again." },
          must,
          words: { type: "string", maxLength: 600, description: "What the person said, in their own words, when they asked for this change. It can be sent alone." },
          name: { type: "string", maxLength: 80 },
          color: WORD,
          accent: WORD,
          room: {
            type: "object",
            additionalProperties: false,
            properties: { length: { type: "number", exclusiveMinimum: 0 }, width: { type: "number", exclusiveMinimum: 0 }, height: { type: "number", exclusiveMinimum: 0 } },
            description: "Shop only: room inside length, width and height in metres. Values left out stay as they are.",
          },
          supply: { type: "object", additionalProperties: false, properties: { type: { type: "string", enum: ["3ph-400", "3ph-230", "custom"] }, volts: { type: "number", exclusiveMinimum: 0 }, amps: { type: "number", exclusiveMinimum: 0 } }, description: "Shop only: site supply type, volts and amps." },
          doors: { type: "array", maxItems: 30, items: { type: "object", additionalProperties: true }, description: "Shop only: the whole door list; each with id (keep existing ids), name, wall (north, east, south or west), at in metres along the wall, width and height in metres. Send [] to remove all doors." },
          windows: { type: "array", maxItems: 60, items: { type: "object", additionalProperties: true }, description: "Shop only: the whole window list; each with id, name, wall, at, width, height and sill in metres. Send [] to remove all windows." },
          sockets: { type: "array", maxItems: 80, items: { type: "object", additionalProperties: true }, description: "Shop only: the whole socket list; each with id, name, wall, at in metres, kind (single, commando16, commando32 or commando63), amps and phase (L1, L2, L3 or 3ph). Send [] to remove all sockets." },
          modules: {
            type: "array",
            maxItems: 200,
            items: { type: "object", additionalProperties: true },
            description: "Shop only: machine blocks to add or change by id. A new one needs id, type, w, d, h, kg and optionally bay (for example AL04), name, pieces, connectedKw, diversifiedKw, phase, starter, cableMm2, lengthM, estop, isolator, meter. An existing id changes only the fields sent.",
          },
          remove_modules: { type: "array", maxItems: 200, items: { type: "string" }, description: "Shop only: module ids to take out of the plan." },
        },
        ["id"],
      ),
      async run(a, { progress }) {
        const s = await open(),
          sp = shopIn(s.store, a.id);
        if (sp) {
          const r = changeShop(String(a.id), sp, { set: a.set, name: a.name, room: a.room, supply: a.supply, doors: a.doors, windows: a.windows, sockets: a.sockets, modules: a.modules, remove_modules: a.remove_modules });
          if (r.plan) s.store.write(String(a.id), r.plan);
          return r.said;
        }
        const was = find(s, a.id);
        if ("say" in was) return was;
        const some = (v: unknown) => v !== undefined && v !== "" && (typeof v !== "object" || v === null || Object.keys(v).length > 0);
        if (a.words && !["set", "add", "take_off", "kind", "must", "name", "color", "accent"].some((k) => some(a[k]))) return byEar(s, String(a.id), was, String(a.words), progress);
        const spent: string[] = [];
        let p: Plan = { ...was, log: [...was.log] };
        const id = String(a.id),
          before = measures(make(s, was)),
          did: string[] = [],
          put = (what: string, pick: string) => {
            did.push(`${what}: ${pick}`);
            p = { ...p, log: [...p.log, { who: "model", what, pick, because: a.words ? String(a.words).slice(0, 160) : "Asked for by the connected model" }] };
          };
        if (was.core && ["set", "add", "take_off", "kind", "must"].some((k) => some(a[k]))) return no(`${byJob(was)} Nothing was changed.`);
        const pale = [a.color, a.accent].filter((x) => x && !shade(x));
        if (pale.length)
          return no(
            `There's no colour called ${list(
              pale.map((x) => `"${x}"`),
              "or",
            )} here. There are: ${SHADES.join(", ")}. Nothing was changed.`,
          );
        if (a.kind) {
          const k = kindNamed(a.kind),
            w = k ? WAYS[k] : undefined;
          if (!w) return no(`There's no kind called "${a.kind}". ${a.words ? "" : `Send what the person said as "words". `}"catalogue" lists them all. Nothing was changed.`);
          if (w.sort !== p.sort || w.way !== p.way) {
            p = { ...p, sort: w.sort, way: w.way, extras: p.extras.filter((x) => partsFor(w).includes(x)), tune: {}, locked: [], prints: undefined };
            put("What it is", wayWords(p));
          }
        }
        const add = ((a.add as string[] | undefined) ?? []).map(partNamed) as Extra[],
          off = ((a.take_off as string[] | undefined) ?? []).map(partNamed) as Extra[],
          bad = wrongParts(p, add);
        if (bad) return no(bad);
        const fresh = add.filter((x) => !hasPart(p, x)),
          gone = off.filter((x) => hasPart(p, x));
        if (fresh.length || gone.length) {
          for (const x of gone) p = withPart(p, x, false);
          for (const x of fresh) {
            const cant = whyNot(s.e, p, x);
            if (cant) return no(`${cant.name} can't go on this one. ${cant.why} Nothing was changed.`);
            p = withPart(p, x, true);
          }
          if (fresh.length) put("Added", list(fresh.map((x) => partName(p, x))));
          if (gone.length) put("Taken off", list(gone.map((x) => partName(p, x))));
        }
        let lost = false;
        const wrong: string[] = [],
          theirs = (k: Knob) => {
            if (!was.locked.includes(k.key)) return false;
            const last = was.log.filter((l) => l.what === k.name || (l.who === "model" && l.what === "Has to be")).at(-1);
            return !last || last.who === "you";
          };
        for (const [key, v] of Object.entries((a.set as Record<string, Value> | undefined) ?? {})) {
          if (key === "fix") {
            const ready = offered.get(id)?.get(String(v));
            if (ready && String(v) !== "all") {
              p = { ...ready, log: p.log };
              put("Fixed", "The way you picked");
              continue;
            }
            const r = await mended(s, id, p, make(s, p), !a.words, progress);
            if (!r.did.length) {
              wrong.push(r.left.length ? `Nothing the Bench can change puts this right: ${r.left[0].issue.says}` : "Nothing is wrong with it.");
              continue;
            }
            const { log } = p;
            p = { ...r.plan, log };
            for (const d of r.did) put("Fixed", outLoud(d.fix));
            continue;
          }
          if (key === "prints") {
            const f = firmed(s.e, p, make(s, p));
            if (!f) {
              wrong.push("Its printed parts are already as strong as they have to be.");
              continue;
            }
            p = { ...f.plan, log: p.log };
            for (const d of f.did) put(d.what, d.pick);
            continue;
          }
          const ks = knobs(p),
            k = ks.find((x) => x.key === key) ?? ks.find((x) => x.key.toLowerCase() === key.toLowerCase() || x.key.endsWith(`.${key}`) || x.name.toLowerCase() === key.toLowerCase());
          if (!k) {
            lost = true;
            wrong.push(`There's no setting called "${key}".`);
            continue;
          }
          const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v,
            to: Value | undefined =
              "pick" in k
                ? Object.hasOwn(k.pick, String(v))
                  ? String(v)
                  : undefined
                : "min" in k
                  ? typeof n === "number" && n >= k.min && n <= k.max
                    ? Math.round((Math.round((n - k.min) / k.step) * k.step + k.min) * 1e6) / 1e6
                    : undefined
                  : typeof v === "boolean"
                    ? v
                    : /^(true|yes)$/i.test(String(v))
                      ? true
                      : /^(false|no)$/i.test(String(v))
                        ? false
                        : undefined;
          if (to === undefined) {
            wrong.push(`${k.key} can't be ${JSON.stringify(v)}. It can be: ${allowed(k)}.`);
            continue;
          }
          if (to === k.now) continue;
          if (WAY.test(k.key)) {
            wrong.push(`${k.key} goes with what kind of thing it is, and this is ${JSON.stringify(nameOf(p))}. Use "kind" to change that, if the person wants something else.`);
            continue;
          }
          if (theirs(k) && !a.words) {
            wrong.push(`${k.key} is ${now(k)} because the person asked for it: "${p.ask}". If they've changed their mind, send what they said as "words".`);
            continue;
          }
          spent.push(`${k.key}=${k.now}`);
          p = { ...turn(p, { [k.key]: to }), locked: [...new Set([...p.locked, k.key])] };
          put(k.name, now({ ...k, now: to } as Knob));
        }
        // The words often say plainly what a made-up setting was meant to do.
        if (wrong.length && a.words && !did.length) {
          const r = await byEar(s, id, was, String(a.words), progress);
          if (!r.failed) return { ...r, say: `${r.say}\n\nI went by the person's words. ${wrong[0]}` };
        }
        if (did.length && isCraft(p)) {
          const cant = await impossible(p);
          if (cant) return no(`${cant}\nNothing was changed.`);
        }
        if (wrong.length) return no(`${wrong.join("\n")}\nNothing was changed.${lost ? ` The settings are:\n${settings(knobs(p))}` : ""}`);
        if (a.must) {
          const ms = measures(make(s, p)),
            lost = (a.must as { measure: string }[]).filter((m) => !named1(ms, m.measure));
          if (lost.length)
            return no(
              `Nothing measures ${list(
                lost.map((m) => `"${m.measure}"`),
                "or",
              )} on this. What's measured: ${ms.map((m) => m.id).join(", ")}. Nothing was changed.`,
            );
          for (const m of a.must as { measure: string; is: string; value: number }[]) {
            const x = named1(ms, m.measure)!,
              one: Must = { id: x.id, label: x.label, op: m.is === "at least" ? ">=" : m.is === "at most" ? "<=" : "~", value: m.value, unit: x.unit, words: `${m.is} ${say(m.value, x.unit)}` };
            p = { ...p, brief: { ...p.brief, musts: [...p.brief.musts.filter((y) => y.id !== x.id), one] } };
            put("Has to be", mustSays(one));
            // Some of these are settings too, such as running time, so the setting goes there as well.
            const k = knobs(p).find((y) => "min" in y && (y.key === x.id || y.key.endsWith(`.${x.id}`)));
            if (k && "min" in k && (one.op === "~" || (one.op === ">=" ? Number(k.now) < m.value : Number(k.now) > m.value)))
              p = { ...turn(p, { [k.key]: Math.min(k.max, Math.max(k.min, Math.round((Math.ceil((m.value - k.min) / k.step - 1e-6) * k.step + k.min) * 1e6) / 1e6)) }), locked: [...new Set([...p.locked, k.key])] };
          }
        }
        if (a.name) {
          p = call(p, a.name);
          put("Name", p.name);
        }
        if (a.color || a.accent) {
          p = paint(p, shade(a.color), shade(a.accent));
          put("Colours", list([a.color, a.accent].filter(Boolean).map((x) => shade(x)!)));
        }
        if (!did.length) return a.words ? byEar(s, id, was, String(a.words), progress) : no("Nothing changed: it already is that way, or no change was given.");
        tried.set(id, new Set([...(tried.get(id) ?? []), ...spent]));
        keep(s, id, p);
        const c = await full(s, id, p, `Changed ${p.name}. ${did.join(". ")}.`, before, progress);
        return { ...c, pieces: [photo(make(s, p))] };
      },
    },

    {
      name: "check_design",
      title: "Check a design",
      reads: true,
      description: "Runs every check on a design again: the numbers it was asked for, the rules, the strength of its parts, and a run in the simulator doing its own job. start_design and change_design already do this, so it's for a design from another day.",
      input: input({ id: ID }, ["id"]),
      async run({ id }, { progress }) {
        const s = await open(),
          sp = shopIn(s.store, id);
        if (sp) return checkShop(s.e, sp, { progress });
        const p = find(s, id);
        if ("say" in p) return p;
        return full(
          s,
          String(id),
          p,
          (state, cs) =>
            `${p.name} ${state === "ok" || state === "note" ? (cs.some(unsure) ? "works, as far as it was checked." : "works: everything checked is met.") : state === "warn" ? (missed(cs).length ? "works, but it isn't quite what they asked for." : "works, with something to be careful about.") : "isn't right yet."}`,
          undefined,
          progress,
          undefined,
          false,
          true,
        );
      },
    },

    {
      name: "find_fixes",
      title: "Find what would fix it",
      reads: true,
      description: "When a check fails, tries every nearby change to the design and says which ones help, by how much, and what else they cost. Give a measure and a direction instead to look for ways of making a working design better, such as lighter or cheaper. Pick one and make it with change_design.",
      input: input({ id: ID, measure: { type: "string", description: "Leave it out to fix what fails. Or the id of something measured, such as kg or price." }, better: { type: "string", enum: ["less", "more"], description: "Which way to move that measure." } }, ["id"]),
      async run({ id, measure, better }, { progress }) {
        const s = await open(),
          shop = shopIn(s.store, id);
        if (shop) return findShopFixes(String(id), shop, s.e);
        const p = find(s, id);
        if ("say" in p) return p;
        if (p.core) return { say: `${byJob(p)}\n${report([...quick(p, make(s, p)), ...strong(s.e, make(s, p)), trial(s.e, make(s, p)).check])}`, data: { fixes: [] } };
        if (isCraft(p)) return easing(String(id), p, make(s, p));
        const b = make(s, p),
          ms = measures(b),
          cs = tested(s, p, b, ms),
          m = measure ? named1(ms, String(measure)) : undefined;
        if (measure && !m) return no(`Nothing measures "${measure}" on this. What's measured: ${ms.map((x) => x.id).join(", ")}.`);
        progress?.(0.1, "Trying changes");
        await breathe();
        if (worst(cs) !== "stop") cs.push(trial(s.e, b).check);
        const gap = cs.find((c) => c.open);
        if (gap && !m && sofar(cs) !== "stop") return { say: `${gap.name}. ${gap.says} No change of size or parts will mend that. Tell the person.`, data: { fixes: [] }, failed: true };
        if (!m && !p.mix) {
          const r = await mended(s, String(id), p, b, true, progress),
            rows = [...(r.did.length ? [{ says: r.did.map((d) => outLoud(d.fix)).join("; "), cures: r.gone === r.had, change: { id, set: { fix: "all" } } }] : []), ...r.near.map((n) => ({ says: `${n.says}. It gives something up: ${n.less}`, cures: true, less: true as const, change: { id, set: { fix: n.key } } }))];
          if (rows.length) return { say: `What's wrong:\n${[...r.did.map((d) => d.issue), ...r.left.map((l) => l.issue)].map((i) => `- ${i.name}: ${i.says}`).join("\n")}\n\n${offer(rows)}`, data: { fixes: rows } };
        }
        const found = m ? holding(s, p, b, nudges(s.k, s.e, p, { made: b, checks: cs.filter((c) => !ofLoad(c)) }, { id: m.id, better: (better as "less" | "more" | undefined) ?? m.better ?? "more" })) : worst(cs) === "stop" || cs.some((c) => c.state === "warn" && c.over > 0) ? mends(s, p, b, cs) : null;
        if (!found)
          return {
            say: `Nothing fails on ${p.name}, so there's nothing to fix. To make it lighter, cheaper or longer-lasting, give a measure: ${ms
              .filter((x) => x.better)
              .map((x) => x.id)
              .join(", ")}.`,
            data: { fixes: [] },
          };
        if (!found.length) return { say: m ? `Nothing nearby makes that better without breaking something else.` : `Nothing nearby puts it right. ${report(cs.filter((c) => c.state === "stop"))}\n${tooWeak(cs) ? stuck(p) : "Try a different kind, fewer parts, or ask for less."}`, data: { fixes: [] }, failed: !m };
        const rows = found.map((f) => ({ says: ways(f), cures: f.cures, ...looksOf(f), change: asCall(String(id), p, f) }));
        return { say: `${m ? `${m.label} is ${say(m.value, m.unit)} now.` : `What's wrong:\n${report(cs.filter((c) => c.state !== "ok" && c.state !== "note"))}`}\n\n${offer(rows)}`, data: { fixes: rows } };
      },
    },

    {
      name: "improve_design",
      title: "Search for a better version",
      reads: true,
      description:
        "Builds a hundred or so versions of a design that already works, learning from each, and gives back the best few with what they gain and what they cost. Say what should get better, or leave it to what matters most to the person. For a search of your own, say which settings may vary, what should get better and what has to hold: it works on anything, a drawing's own sizes too. Pick one and make it with change_design.",
      input: input(
        {
          id: ID,
          measure: { type: "string", description: "The id of what should get better, such as kg, price or minutes. Leave it out to go by the design's own goals." },
          better: { type: "string", enum: ["less", "more"], description: "Which way. Leave it out for the usual way: less weight and cost, more running time and speed." },
          seconds: { type: "number", minimum: 3, maximum: 60, default: 10, description: "How long to look." },
          ...AIMS,
        },
        ["id"],
      ),
      async run({ id, measure, better, seconds, ...own }, { signal, progress }) {
        const s = await open(),
          p = find(s, id);
        if ("say" in p) return p;
        if (p.core) return { say: `Every part of ${p.name} is already the cheapest that holds, out of every way of making it with these tools. ${byJob(p)}`, data: { versions: [] } };
        if (isCraft(p)) return easing(String(id), p, make(s, p));
        const b = make(s, p),
          ms = measures(b),
          cs = tested(s, p, b, ms),
          m = measure ? named1(ms, String(measure)) : undefined;
        if (measure && !m) return no(`Nothing measures "${measure}" on this. What's measured: ${ms.map((x) => x.id).join(", ")}.`);
        const aim = aimed(p, ms, own, named1);
        if ("wrong" in aim) return no(aim.wrong);
        const { vary } = aim.search;
        if (worst(cs) === "stop" && (!vary || cs.some((c) => c.open)))
          return no(sofar(cs) === "stop" ? `${p.name} doesn't work yet, so put that right first with find_fixes.\n${report(cs.filter((c) => c.state === "stop"))}` : `${p.name} isn't finished, so there's nothing to improve on yet. ${cs.find((c) => c.open)!.says} Tell the person.`);
        if (!vary && !turnable(p, !!m).length) return { say: `Everything that could be turned on ${p.name} is held where the person asked, or it has nothing to turn.`, data: { versions: [] } };
        const run = improving(s.k, s.e, p, { made: b, checks: cs }, { wall: Number(seconds ?? 10) * 1000, wide: !!m || !!aim.search.goals, ...(m ? { goals: [{ id: m.id, better: (better as "less" | "more" | undefined) ?? m.better ?? "more" }] } : {}), ...aim.search });
        let r = run.next();
        for (let last = 0; !r.done; r = run.next())
          if (Date.now() - last > 200) {
            last = Date.now();
            progress?.(r.value.share, r.value.says);
            await breathe();
            if (signal?.aborted) return no("Stopped.");
          }
        const f = r.value,
          rows = f.list.map((v) => ({ name: v.name, says: v.says, ...looksOf(v), change: asCall(String(id), p, v as unknown as Fix) })),
          turns = f.matters.length
            ? ` What matters most: ${f.matters
                .slice(0, 3)
                .map((x) => `${low(x.name)} (${Math.round(x.share * 100)}%)`)
                .join(", ")}.`
            : "";
        return {
          say: rows.length
            ? `Built ${f.tried} versions of ${p.name}. ${f.worked} worked.${turns}\n\nThe best, each checked and run in the simulator. Pick one:\n${rows.map((x, i) => `${i + 1}. ${x.name}. ${x.says}.\n   ${"looks" in x ? "Ask the person first. Only if they say yes: " : ""}change_design ${JSON.stringify(x.change)}`).join("\n")}${aim.notes.map((n) => `\n\n${n}`).join("")}`
            : `Built ${f.tried} versions of ${p.name}${f.nearest?.ran ? `. ${f.worked} passed the sums, but ${f.nearest.ran === 1 ? "the one that was" : `none of the ${f.nearest.ran} that were`} run in the simulator ${f.nearest.ran === 1 ? "didn't get" : "got"} through it.${nothingFor(f)}` : f.nearest ? ` and ${f.worked} worked.${nothingFor(f)}` : !f.worked ? ", but none of them worked." : ` and ${f.worked} worked, but none is clearly better than what you have.${turns}`}${aim.notes.map((n) => `\n\n${n}`).join("")}`,
          data: { versions: rows, tried: f.tried, worked: f.worked, matters: f.matters, asFarAsItGoes: f.stuck, ...(f.nearest ? { nearest: f.nearest } : {}) },
        };
      },
    },

    {
      name: "run_in_simulator",
      title: "Run it in the simulator",
      reads: true,
      description: "Runs a design in a simulated place, with real weight, friction, motors and battery, and says what it did, second by second, with a picture. Give it jobs to do, or leave them out and it does its own.",
      input: input(
        {
          id: ID,
          jobs: {
            type: "array",
            maxItems: 8,
            items: {
              type: "object",
              required: ["do"],
              additionalProperties: false,
              properties: { do: { type: "string", description: "A job from read_design." }, at: { type: "string", description: "The thing or spot it's about, if the job needs one." }, n: { type: "number", description: "The number it needs, if it needs one." } },
            },
          },
          place: { type: "string", enum: Object.keys(PLACES), description: "Where to run it." },
          weather: {
            type: "string",
            enum: Object.keys(SKIES),
            description: `The weather, for something that flies out of doors. ${Object.entries(SKIES)
              .map(([id, w]) => `${id}: ${w.says}`)
              .join("; ")}. Leave it out for the usual wind there. The wind is gusty and swirls, as real wind does.`,
          },
          seconds: { type: "number", minimum: 1, maximum: 180, default: 20 },
          pictures: { type: "integer", minimum: 0, maximum: 4, default: 1, description: "How many pictures to take on the way." },
        },
        ["id"],
      ),
      async run({ id, jobs, place, weather, seconds, pictures }, { signal, progress }) {
        const s = await open(),
          p = find(s, id);
        if ("say" in p) return p;
        const b = make(s, p),
          pl = b.m.play;
        if (place && !pl.places.includes(place as string)) return no(`It can't be run there. It can be run in: ${pl.places.join(", ")}.`);
        if (weather && !pl.blown) return no("Only things that fly are tested in weather so far.");
        const sim = new Sim(s.e, b, place as string | undefined, { weather: weatherOf(weather as string | undefined) }),
          tasks = (jobs as Task[] | undefined) ?? pl.self,
          things = [...sim.place.things.filter((t) => t.kg || t.moves || t.hits.length).map((t) => t.id), ...Object.keys(sim.place.spots)],
          long = Number(seconds ?? 20),
          many = Number(pictures ?? 1);
        try {
          const wrong = tasks.flatMap((t) => {
            const k = pl.skills.find((x) => x.id === t.do);
            return !k ? [`It can't do "${t.do}".`] : (k.needs === "spot" || k.needs === "thing") && !things.includes(String(t.at)) ? [`"${t.do}" needs "at": one of ${[...new Set(things)].join(", ")}.`] : k.needs === "number" && typeof t.n !== "number" ? [`"${t.do}" needs "n"${k.unit ? `, in ${k.unit}` : ""}.`] : [];
          });
          if (wrong.length) return no(`${wrong.join("\n")}\nJobs it can do: ${pl.skills.map((k) => `${k.id} (${low(k.says)})`).join("; ") || "none"}.`);
          sim.run(tasks);
          const t0 = sim.w.t,
            start = sim.at,
            log: { t: number; says: string }[] = [],
            shots: Piece[] = [],
            place0 = sim.place.name;
          let went = 0,
            top = 0,
            high = 0,
            lean = 0,
            blew = 0,
            hits = 0,
            was = start,
            said_ = "",
            next = performance.now(),
            fell = "";
          while (sim.w.t - t0 < long && !sim.broke && !fell) {
            const knocks = sim.bumps;
            sim.go(0.05);
            const at = sim.at;
            if (!at.every(Number.isFinite)) {
              sim.broke ||= "It flew apart";
              break;
            }
            const t = sim.w.t - t0,
              d = Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2]);
            went += d;
            if (pl.blown) {
              lean = Math.max(lean, (Math.acos(Math.min(1, sim.turn[8])) * 180) / Math.PI);
              blew = Math.max(blew, Math.hypot(...sim.w.air));
              if (sim.bumps > knocks && at[2] - start[2] > 0.5) hits++;
            }
            top = Math.max(top, d / 0.05);
            high = Math.max(high, at[2] - start[2]);
            was = at;
            fell = sim.brain.down?.() ?? "";
            if (sim.doing && sim.doing !== said_) {
              said_ = sim.doing;
              if (log[log.length - 1]?.says !== said_) log.push({ t, says: said_ });
            }
            if (shots.length < many && t >= (long * (shots.length + 1)) / many - 0.06) shots.push(photo(b, live(sim)));
            if (performance.now() > next) {
              next = performance.now() + 60;
              progress?.(t / long, sim.doing || "Running");
              await breathe();
              if (signal?.aborted) return no("Stopped.");
            }
          }
          const t = sim.w.t - t0,
            bad = (sim.broke || fell).replace(/[.\s]+$/, ""),
            few = log.length > 16 ? [...log.slice(0, 8), { t: -1, says: `(${log.length - 15} more)` }, ...log.slice(-7)] : log,
            hud = sim.brain.hud?.() ?? [];
          if ((bad || !shots.length) && many) shots.push(photo(b, live(sim)));
          return {
            say: `${p.name}, in ${low(place0)}, for ${t.toFixed(0)} s.\n${few.map((x) => (x.t < 0 ? x.says : `${x.t.toFixed(1)} s: ${low(x.says)}`)).join("\n") || "It did nothing."}\n\n${bad ? `It failed: ${low(bad)} after ${t.toFixed(1)} s.` : "Nothing went wrong."} ${went < 0.05 ? "It stayed where it was" : `It moved ${went.toFixed(1)} m`}${high > 0.3 ? `, went ${high.toFixed(1)} m up` : ""}${top > 0.05 ? `, and reached ${top.toFixed(1)} m/s` : ""}.${pl.blown ? ` The strongest gust was ${blew.toFixed(1)} m/s. It leaned ${lean.toFixed(0)}° at most and ${hits ? "touched something in the air" : "touched nothing in the air"}.` : ""}${hud.length ? `\nAt the end: ${hud.map(([k, v]) => `${k.toLowerCase()} ${v}`).join(", ")}.` : ""}${sim.left ? `\n${sim.left} job${sim.left > 1 ? "s were" : " was"} still to do. Give it more seconds.` : ""}`,
            data: { seconds: t, metres: went, up: high, fastest: top, ended: bad || "running", log, readings: Object.fromEntries(hud), left: sim.left, at: was, ...(pl.blown ? { gust: blew, lean, touched: hits > 0 } : {}) },
            pieces: shots.slice(-Math.max(1, many)),
            failed: !!bad,
          };
        } finally {
          sim.free();
        }
      },
    },

    {
      name: "study_design",
      title: "Analyse a design",
      reads: true,
      description: "Works out how a design holds up: stress, stiffness, shaking, heat, air drag, wear, circuits, how parts fit, room to move, printing, what could go wrong and what could hurt somebody, whichever suit it. Leave the study out to run every quick one.",
      input: input(
        {
          id: ID,
          study: { type: "string", description: "One study's id. Leave it out to run the quick ones and list the rest." },
          maturity: { type: "string", enum: ["L1", "L2", "L3"], description: "For shop-cost: design maturity, which sets the contingency rate." },
          buildCeilingUsd: { type: ["number", "null"], minimum: 0, description: "For shop-cost: a temporary build cost ceiling in USD, or null to unset it. Not saved." },
          season: { type: "string", enum: ["winter", "summer"], description: "For shop-air: which season to check. Leave it out for both." },
          serviceAmps: { type: "number", minimum: 1, description: "For shop-power: a temporary site supply in amps. Not saved." },
          jobs: { type: "array", maxItems: 200, items: { type: "object", additionalProperties: true }, description: "For shop-run: a temporary list of jobs. Not saved." },
          trays: { type: "number", minimum: 0, description: "For shop-run: trays available. Not saved." },
          runHours: { type: "number", minimum: 0, description: "For shop-run: hours in the shift. Not saved." },
          transferSec: { type: "number", minimum: 0, description: "For shop-run: seconds per transfer. Not saved." },
          modules: { type: "array", maxItems: 200, items: { type: "object", additionalProperties: true }, description: "For shop-layout: a temporary module list. Not saved." },
        },
        ["id"],
      ),
      async run({ id, study: which, maturity, buildCeilingUsd, ...shopArgs }, { signal, progress }) {
        const s = await open(),
          shop = shopIn(s.store, id);
        if (shop) return studyShop(s.e, shop, which === undefined || which === null ? undefined : String(which), { ...shopArgs, maturity, buildCeilingUsd }, { signal, progress });
        const p = find(s, id);
        if ("say" in p) return p;
        const b = make(s, p),
          all = studies(b),
          one = which ? all.find((x) => x.id === which) : undefined;
        if (which && !one) return no(`There's no study called "${which}" for this. There are: ${all.map((x) => `${x.id} (${low(x.name)})`).join(", ")}.`);
        const go = one ? [one] : all.filter((x) => x.takes <= 5),
          out: Said["data"][] = [],
          text: string[] = [],
          pieces: Piece[] = [];
        let failed = 0,
          todo = 0;
        for (const [i, x] of go.entries()) {
          progress?.(i / go.length, x.name);
          await breathe();
          if (signal?.aborted) return no("Stopped.");
          try {
            const r = study(s.e, b, x.id, (share, says) => progress?.((i + share) / go.length, says), s.k);
            const few = x.advice && !one ? r.findings.slice(0, 3) : r.findings,
              rest = r.findings.length - few.length;
            for (const f of r.findings) if (!f.ok) x.advice || f.advice ? todo++ : failed++;
            for (const f of few) {
              text.push(`${f.ok ? "OK" : x.advice || f.advice ? "DO FIRST" : "FAILS"}. ${f.name}: ${f.says}${one && f.how ? `\n  How: ${f.how}.` : ""}${one && f.limits ? `\n  Not counted: ${f.limits}` : ""}${f.fixes?.length ? `\n  Would help: ${f.fixes.map((y) => y.says).join("; ")}` : ""}`);
              out.push({ study: x.id, id: f.id, name: f.name, value: f.value, limit: f.limit, unit: f.unit, ok: f.ok, margin: Math.round(f.margin * 100) / 100, says: f.says, ...(x.advice || f.advice ? { advice: true } : {}) });
            }
            if (rest) text.push(`${rest} more under "${x.id}".`);
            if (r.sheet && one) pieces.push({ type: "image", mimeType: "image/png", data: base64(png(heat(r.sheet))) });
          } catch (e) {
            text.push(`Couldn't do ${low(x.name)}: ${(e as Error).message}`);
          }
        }
        const slow = one ? [] : all.filter((x) => x.takes > 5);
        return {
          say: `${one ? one.says : `${p.name}: ${text.length} answers, ${failed ? `${failed} below what's needed` : "nothing gives way"}${todo ? `, and ${todo} ${todo > 1 ? "things" : "thing"} to do before using it` : ""}.`}\n\n${text.join("\n") || "This has nothing to analyse yet."}${slow.length ? `\n\nSlower ones, run by name: ${slow.map((x) => `${x.id} (${low(x.name)}, about ${Math.round(x.takes)} s)`).join(", ")}.` : ""}`,
          data: { findings: out, slower: slow.map((x) => x.id) },
          pieces,
        };
      },
    },

    {
      name: "work_out",
      title: "Work something out by hand",
      reads: true,
      description:
        "Does the sums from an engineer's data book. Parts: beams, shafts, bolts, screws, welds, gears, bearings, springs, press fits, glue, snap hooks, legs, wearing out, sagging over years, cracks and drops. Moving: belts, chains, ropes, clutches, brakes, cams, couplings, balancing, shaking and noise. Water and air: pipes, pumps, jets, fans, drag, wind and wings. Heat and pressure: tanks, seals, insulation, heat pumps, boiling and engines. Making and lasting: rust, paint, welding, finding faults, test loads, order of work, batches, spares and units. Leave out the inputs to see what a sum needs.",
      input: input({ sum: { type: "string", enum: METHODS.map((m) => m.id) }, inputs: { type: "object", additionalProperties: { type: ["number", "string", "boolean"] }, description: 'What the sum needs, by name, such as {"mat": "petg", "wide": 20}.' } }, ["sum"]),
      run({ sum, inputs }) {
        const m = METHODS.find((x) => x.id === sum)!,
          /* The words it knows, wherever its own text doesn't name them all. */ words = (k: string, v: string) => {
            const t = m.takes?.[k],
              l = t && typeof t === "object" ? Object.keys(t) : [];
            return l.every((w) => v.toLowerCase().includes(w.toLowerCase())) ? "" : `. One of: ${l.join(", ")}`;
          },
          lines = (o: Record<string, string>) =>
            Object.entries(o)
              .map(([k, v]) => `- ${k}: ${v}${words(k, v)}`)
              .join("\n"),
          needs = `${m.name}: ${low(m.tells)}.\nIt needs:\n${lines(m.needs)}\nIt can also take:\n${lines(m.may) || "- nothing else"}\nNot counted: ${low(m.cannot)}.\nFor example: ${JSON.stringify(m.usual)}`;
        if (!inputs || !Object.keys(inputs as object).length) return { say: needs, data: { needs: m.needs, may: m.may, example: m.usual } };
        try {
          const f = work(m.id, inputs as Record<string, unknown>); /* The changes that do it alone, apart from the ones that only help. */
          const list = (head: string, l: typeof f.fixes = []) => (l.length ? `\n${head}:\n${l.map((x) => `- ${x.says} ${JSON.stringify(x.change)}`).join("\n")}` : ""),
            cures = f.fixes?.filter((x) => x.margin >= 1),
            helps = f.fixes?.filter((x) => !(x.margin >= 1));
          return {
            say: `${f.ok ? "OK" : "FAILS"}. ${f.name}: ${f.says}\n${(f.sums ?? []).map(([k, v]) => `- ${k}: ${v}`).join("\n")}\nHow: ${f.how}.${f.limits ? `\nNot counted: ${f.limits}` : ""}${list("Would put it right", cures)}${list("Would help, but not enough by itself", helps)}`,
            data: { ok: f.ok, margin: f.margin, value: f.value, limit: f.limit, unit: f.unit, numbers: f.n, fixes: f.fixes, source: f.source },
          };
        } catch (e) {
          return no(`Sorry, ${(e as Error).message}.\n\n${needs}`);
        }
      },
    },

    {
      name: "look_at_design",
      title: "Look at a design",
      reads: true,
      description: "Takes a picture of a design. Name one of its parts to go right up to it, or open it up to see inside.",
      input: input(
        {
          id: ID,
          from: { type: "string", enum: Object.keys(FROM), default: "corner" },
          open: { type: "number", minimum: 0, maximum: 1, default: 0, description: "Pulls the parts away from each other: 1 is far apart." },
          part: { type: "string", description: "A part to go up to, by its name." },
          view: { type: "string", enum: [...SHOP_VIEWS], description: "For a shop: the view to draw. cross_section, rack_elevation, reach_envelope, single_line, air_balance or run_chart." },
          season: { type: "string", enum: ["winter", "summer"], description: "For a shop air_balance view: which season." },
        },
        ["id"],
      ),
      async run({ id, from, open: apart, part, view, ...shopArgs }) {
        const s = await open(),
          sp = shopIn(s.store, id);
        if (sp) return view ? shopView(sp, s.e, String(view), shopArgs) : no(`Name a shop view: ${SHOP_VIEWS.join(", ")}.`);
        const p = find(s, id);
        if ("say" in p) return p;
        const b = make(s, p),
          names = [...new Set(b.m.items.map((i) => i.name))],
          hit = part ? (b.m.items.find((i) => i.name.toLowerCase() === String(part).toLowerCase() || i.type === part) ?? b.m.items.find((i) => i.name.toLowerCase().includes(String(part).toLowerCase()))) : undefined;
        if (part && !hit) return no(`It has no part called "${part}". It has: ${names.slice(0, 60).join(", ")}.`);
        const size = b.hi.map((v, i) => Math.round(v - b.lo[i]));
        return {
          say: `${p.name} from ${from === "above" || from === "below" ? from : `the ${from ?? "corner"}`}${hit ? `, close to the ${hit.name.toLowerCase()}` : ""}. It's ${size[0]} mm long, ${size[1]} wide and ${size[2]} tall, and made of ${b.m.items.length} pieces: ${names.slice(0, 40).join(", ")}${names.length > 40 ? ` and ${names.length - 40} more kinds` : ""}.`,
          data: { size, parts: names },
          pieces: [photo(b, { from: FROM[(from as keyof typeof FROM) ?? "corner"] as Vec, open: Number(apart ?? 0), ...(hit ? { close: hit.type } : {}) })],
        };
      },
    },

    {
      name: "start_shop",
      title: "Start a shop",
      description:
        'Starts a workshop from what a person asked for in words. It begins from the reference chopshop (or the dimensioned t6 workshop with basedOn "t6") and any room, supply, doors, windows, sockets, service amps, module list or job list given replaces those defaults. Modules replace the starter list when given; use change_design to add or change blocks one at a time. Returns an id, a plain summary and the ledger of seven budgets. Then call read_design and check_design.',
      input: input(
        {
          words: { type: "string", minLength: 3, maxLength: 1000, description: "What the shop is for and any limits, in the person's words." },
          basedOn: { type: "string", enum: ["reference", "t6"], description: 'Which starter to copy: "reference" (default, the 37-module power schedule) or "t6" (the dimensioned 51-module workshop with bays, reachable sizes, safety types and costing, best for laying out a space).' },
          container: { type: "string", maxLength: 80, description: "Container size or kind, if given." },
          serviceAmps: { type: "number", minimum: 1, description: "Site supply in amps, if given." },
          room: { type: "object", additionalProperties: false, properties: { length: { type: "number", exclusiveMinimum: 0 }, width: { type: "number", exclusiveMinimum: 0 }, height: { type: "number", exclusiveMinimum: 0 } }, description: "Room inside length, width and height in metres, if given." },
          supply: { type: "object", additionalProperties: false, properties: { type: { type: "string", enum: ["3ph-400", "3ph-230", "custom"] }, volts: { type: "number", exclusiveMinimum: 0 }, amps: { type: "number", exclusiveMinimum: 0 } }, description: "Site supply type, volts and amps, if given." },
          doors: { type: "array", maxItems: 30, items: { type: "object", additionalProperties: true }, description: "Doors, if given: each with wall (north, east, south or west), at in metres along it, width and height in metres, and optionally id and name." },
          windows: { type: "array", maxItems: 60, items: { type: "object", additionalProperties: true }, description: "Windows, if given: each with wall, at, width, height and sill in metres, and optionally id and name." },
          sockets: { type: "array", maxItems: 80, items: { type: "object", additionalProperties: true }, description: "Power sockets, if given: each with wall, at in metres, kind (single, commando16, commando32 or commando63), and optionally id, name, amps and phase." },
          modules: { type: "array", maxItems: 200, items: { type: "object", additionalProperties: true }, description: "The shop's machine blocks, if given; this list replaces the starter's modules. Each needs id, type, w, d, h, kg and optionally bay, pieces, power fields." },
          jobs: { type: "array", maxItems: 200, items: { type: "object", additionalProperties: true }, description: "Jobs the shop makes, if given." },
        },
        ["words"],
      ),
      async run(args) {
        const s = await open(),
          r = startShop(args);
        if (r.plan) s.store.write(r.id, r.plan);
        return r.said;
      },
    },

    {
      name: "schedule_run",
      title: "Try another production run",
      reads: true,
      description: "Tries another job list or shift setting on a shop without changing the saved design: jobs, runHours, transferSec, trays, changeoverSwap or copy. Says when the run finishes and which run checks pass or need work.",
      input: input(
        {
          id: ID,
          jobs: { type: "array", maxItems: 200, items: { type: "object", additionalProperties: true }, description: "Jobs to make, each with an id, a product and its steps. Leave it out for the shop's own list." },
          runHours: { type: "number", minimum: 0, description: "Hours in the shift." },
          transferSec: { type: "number", minimum: 0, description: "Seconds for each transfer." },
          trays: { type: "number", minimum: 0, description: "Trays available." },
          changeoverSwap: { type: "string", enum: ["parallel", "serial"], description: "How stations swap over between product families." },
          copy: { type: "object", additionalProperties: { type: "number" }, description: "How many of each station type there are." },
        },
        ["id"],
      ),
      async run({ id, ...rest }) {
        const s = await open(),
          shop = shopIn(s.store, id);
        if (!shop) return lost(s, id);
        return scheduleShopRun(shop, rest);
      },
    },

    {
      name: "record_quote",
      title: "Record a supplier quote",
      description:
        "Records a real supplier quote against priced lines in a shop plan, marks those lines as quote-backed with their source, and re-runs the shop cost roll-up. Refuses unknown line ids, negative prices, ranges out of order and lines without a source. Use this after checking the dated supplier evidence and unit basis; never overwrite a line without a lineId.",
      input: input(
        {
          id: ID,
          lines: {
            type: "array",
            minItems: 1,
            maxItems: 200,
            items: {
              type: "object",
              properties: { lineId: { type: "string", minLength: 1, maxLength: 120 }, low: { type: "number", minimum: 0 }, expected: { type: "number", minimum: 0 }, high: { type: "number", minimum: 0 }, source: { type: "string", minLength: 1, maxLength: 500 } },
              required: ["lineId", "low", "expected", "high", "source"],
              additionalProperties: false,
            },
          },
        },
        ["id", "lines"],
      ),
      async run({ id, lines }) {
        const s = await open(),
          shop = shopIn(s.store, id);
        if (!shop) return lost(s, id);
        const r = recordShopQuote(String(id), shop, lines);
        if (r.plan) s.store.write(String(id), r.plan);
        return r.said;
      },
    },

    {
      name: "make_files",
      title: "Make the files to build it",
      description: "Writes everything needed to build a finished design into a folder: a guide with a picture for each step, the shopping list, drawings, what to print and cut, the circuit and the code. It runs every check first, and makes nothing for a design that fails one.",
      input: input({ id: ID, folder: { type: "string", maxLength: 400, description: "Where to put them. Leave it out for Documents/Bench." } }, ["id"]),
      async run({ id, folder }, { progress }) {
        const s = await open(),
          shop = shopIn(s.store, id);
        if (shop) {
          if (!s.save) return no("Files can't be saved from here. Use share_design, then download them from the page.");
          return makeShopPack(shop, s.e, folder ? String(folder) : undefined, s.save);
        }
        const p = find(s, id);
        if ("say" in p) return p;
        if (!s.save) return no("Files can't be saved from here. Use share_design, then download them from the page.");
        const b = make(s, p),
          cs = tested(s, p, b);
        if (b.m.only) return no(`There are no files to build ${p.name} from. ${b.m.only}${grounded(b.m) ? "" : " make_xplane turns it into a folder that X-Plane can fly."}`);
        if (worst(cs) !== "stop") {
          progress?.(0.1, "Running it in the simulator");
          await breathe();
          cs.push(trial(s.e, b).check);
        }
        if (worst(cs) === "stop") return no(`${p.name} fails a check, so no files were made.\n\n${report(cs)}\n\nNext: find_fixes says what would put it right.`);
        const uri = `${s.site}#m=${encodePlan(p)}`,
          papers = papersOf(b, { kernel: s.k, engine: s.e, ask: p.ask, why: p.log, findings: cs.flatMap((c) => (c.finding ? [c.finding] : [])), picture: `data:image/png;base64,${base64(png(shoot(b, { w: 900, h: 620, close: 1.1 })))}`, link: uri }),
          all = papers.files(),
          files: Record<string, Uint8Array> = {};
        for (const [i, f] of all.entries()) {
          files[f.path] = f.make();
          if (i % 8 === 7) {
            progress?.(0.25 + (0.7 * i) / all.length, f.about);
            await breathe();
          }
        }
        let at: string;
        try {
          at = s.save(p.name, files, folder ? String(folder) : undefined);
        } catch (x) {
          return no(`The files couldn't be saved. ${(x as Error).message}`);
        }
        const count = (re: RegExp) => Object.keys(files).filter((f) => re.test(f)).length,
          bits = [
            [count(/^drawings\//), "drawings"],
            [count(/^print\/.*\.stl$/), "parts to print"],
            [count(/\.dxf$/), "cutting files"],
            [count(/^code\//), "code files"],
          ]
            .filter(([n]) => n)
            .map(([n, w]) => `${n} ${n === 1 ? String(w).replace(/s( to |$)/, "$1") : w}`);
        return { say: `Saved ${Object.keys(files).length} files for ${p.name} in ${at}. Open START-HERE.html first: it has what to buy and every step.${bits.length ? ` There are ${list(bits)}.` : ""}\n${papers.docs().decision}`, data: { folder: at, files: Object.keys(files) } };
      },
    },
    {
      name: "make_xplane",
      title: "Make it for X-Plane",
      description: "Turns a finished drone, plane, jet, VTOL or helicopter into a folder X-Plane 11 can fly, with its own cockpit. It takes the same shape, weight, wings and motors as the design. Rockets, jetpacks and things that don't fly can't go.",
      input: input({ id: ID, folder: { type: "string", maxLength: 400, description: "Where to put it, such as X-Plane 11/Aircraft. Leave it out for Documents/Bench." } }, ["id"]),
      async run({ id, folder }, { progress }) {
        const s = await open(),
          p = find(s, id);
        if ("say" in p) return p;
        if (!s.save) return no("Files can't be saved from here. Use share_design, then save it from the page, under Make it.");
        const b = make(s, p),
          why = grounded(b.m);
        if (why) return no(`${p.name} can't go to X-Plane. ${why}`);
        progress?.(0.2, "Shaping it for X-Plane");
        await breathe();
        const c = craftOf(b, s.e),
          files = Object.fromEntries(Object.entries(c.files).map(([path, d]) => [`${c.folder}/${path}`, d]));
        let at: string;
        try {
          at = s.save(`${p.name} for X-Plane`, files, folder ? String(folder) : undefined);
        } catch (x) {
          return no(`The files couldn't be saved. ${(x as Error).message}`);
        }
        return { say: `Saved ${p.name} for X-Plane 11 in ${at}. Copy the "${c.folder}" folder inside it into X-Plane 11/Aircraft, then pick it under New Flight. README.txt says how to fly it.`, data: { folder: at, files: Object.keys(files) } };
      },
    },
    {
      name: "share_design",
      title: "Share a design",
      reads: true,
      description: "Makes a link that opens this design in anyone's browser. The whole design is inside the link, so nothing is uploaded.",
      input: input({ id: ID }, ["id"]),
      async run({ id }) {
        const s = await open(),
          p = find(s, id);
        if ("say" in p) return p;
        const uri = `${s.site}#m=${encodePlan(p)}`;
        return { say: `Anyone with this link can open ${p.name}, change it and make it:\n${uri}`, data: { link: uri }, pieces: [{ type: "link", uri, name: p.name }] };
      },
    },
    {
      name: "open_shared",
      title: "Open a shared design",
      description: "Opens a design from a link somebody shared, and keeps a copy to work on.",
      input: input({ link: { type: "string", maxLength: 30000 } }, ["link"]),
      async run({ link }, { progress, signal }) {
        const q = decodeChip(/[#&]c=([\w-]+)/.exec(String(link))?.[1] ?? "");
        if (q) {
          const s = await open(),
            id = free(s, q.name);
          keepChip(s, id, q);
          return chipCard(id, q, `${q.name} (id: ${id}), a chip.`, true);
        }
        const air = decodeRadio(/[#&]r=([\w-]+)/.exec(String(link))?.[1] ?? "");
        if (air) {
          const s = await open(),
            id = free(s, air.name);
          await keepRadio(s, id, air);
          return radioCard(id, air, whole(reportOf(s.e, air)), `${air.name} (id: ${id}). ${air.blurb}`);
        }
        const got = decodePlan(/[#&]m=([\w-]+)/.exec(String(link))?.[1] ?? String(link).trim());
        if (!got) return no("That isn't a link to a Bench design, or part of it is missing.");
        const s = await open();
        let p = got;
        if (got.core && stale(got.core)) {
          /* A link only says what it's for. It's worked out here, so nobody can send one that just claims to be tested. */ const run = settleDown(
            {
              kernel: s.k,
              e: s.e,
              ways: s.ways,
              signal,
              improve: false,
              mind: {
                name: "",
                ask: async (): Promise<never> => {
                  throw new Error("Nobody to ask");
                },
              },
            },
            got,
          );
          let refused = "",
            n = 0;
          for (;;) {
            const r = await run.next();
            if (r.done) {
              p = r.value;
              break;
            }
            if (r.value.kind === "busy") progress?.(1 - 0.97 ** ++n, r.value.says);
            else if (r.value.kind === "refused") refused = r.value.says;
          }
          if (refused) return no(refused);
        }
        const id = free(s, p.name),
          c = card(s, id, p, about(id, p));
        keep(s, id, p);
        return { ...c, pieces: [photo(make(s, p))] };
      },
    },
    {
      name: "list_designs",
      title: "List designs",
      reads: true,
      description: "Lists the designs kept on this machine, newest first.",
      input: EMPTY,
      async run() {
        const l = (await open()).store.list();
        return { say: l.length ? l.map((x) => `- ${x.id}: ${x.name}. "${x.says}"${x.at ? `, changed ${x.at.slice(0, 10)}` : ""}`).join("\n") : "There are no designs yet. Call start_design.", data: { designs: l } };
      },
    },
    {
      name: "draw_design",
      ...DRAWS,
      async run({ id: given, words, thing, works, who, for_baby, program, lines, name }, { progress }) {
        const s = await open(),
          draft = given === undefined ? undefined : drafts.get(String(given)),
          found = given === undefined || draft ? undefined : find(s, given);
        if (found && "say" in found) return found;
        const was = found as Plan | undefined,
          drew = was && drewOf(was);
        if (was && !drew) return no(`${was.name} wasn't drawn. change_design changes it.`);
        const ask = String(words ?? draft?.ask ?? was?.ask ?? thing ?? "").trim(),
          w = {
            thing: String(thing ?? draft?.thing ?? drew?.thing ?? "")
              .trim()
              .slice(0, 60),
            works: String(works ?? draft?.works ?? drew?.works ?? "")
              .trim()
              .slice(0, 300),
          },
          stop = danger(`${ask} ${w.thing}`);
        if (stop) return no(stop);
        if (!w.thing) return no(`Say what it is: send what the person asked for as "words" and its name as "thing".`);
        const not = given === undefined ? notYet(ask, w.thing, "draw_design", { who, baby: for_baby === true }) : null;
        if (not) return no(not);
        const from = draft?.prog ?? (drew ? written(drew.draw) : undefined);
        if (!program && !lines) return { say: from ? showDrawing(String(given), was?.name ?? w.thing, from) : howToDraw(w.works ? `${w.thing}. ${w.works}` : w.thing) };
        if (!program && !from) return no(`There's no drawing to change yet. Send the whole of it as "program".`);
        const prog = program ? programIn(String(program)) : changed(from!, String(lines));
        if (!prog) return no(program ? `There's no drawing in that. It has to be a program with at least one piece("name", "material") in it. Send "words" and "thing" without a program to see how.` : `Those lines change nothing. Write each one as its number, a colon and the new line.`);
        progress?.(0.2, "Building it");
        await breathe();
        const id = given === undefined ? free(s, String(name ?? w.thing)) : String(given),
          hands = handsFor(
            {
              kernel: s.k,
              e: s.e,
              mind: {
                name: "",
                ask: async () => {
                  throw new Error("Nobody to ask");
                },
              },
            },
            ask,
            w,
            was && ((q) => reprogrammed(was, q)),
          ),
          at = hands.build(prog);
        if (at.broke || at.faults.length) {
          drafts.set(id, { ask, ...w, prog });
          const b = at.broke ? undefined : hands.made(prog);
          return { say: saysWrong(id, prog, at), data: { id, finished: false, faults: at.faults }, ...(b ? { pieces: [photo(b)] } : {}) };
        }
        const log: Entry[] = [
            ...(was?.log ?? []),
            { who: "model", what: was ? "Changed the drawing" : "Drew it", pick: was ? between(piecesOf(was), piecesOf(reprogrammed(was, prog))) || "Small things" : w.thing, because: words ? `They said "${ask.length > 60 ? `${ask.slice(0, 57)}…` : ask}"` : "Drawn by the connected model" },
          ],
          put = (who: Entry["who"], what: string, pick: string, because: string) => {
            const entry: Entry = { who, what, pick, because };
            log.push(entry);
            return { kind: "settled" as const, entry };
          };
        const next = was ? reprogrammed(was, prog) : firmPlan({ kernel: s.k, e: s.e }, ask, { ...usedIn(ask, w.thing, hands.idea(prog), prog), ...(needsCircuit(ask, w) ? { electric: true } : {}) }, { log, by: "a connected model" }, put).plan,
          p = clear(call({ ...next, log }, name));
        drafts.delete(id);
        keep(s, id, p);
        const c = await full(s, id, p, was ? `Changed ${p.name}. ${log.at(-1)!.pick}.` : about(id, p), was && measures(make(s, was)), progress, undefined, !was);
        const asked = loadsOf(draw(prog))[0]?.kg,
          held = p.tune.load ?? p.made?.bears?.kg;
        return { ...c, say: c.say + (was ? "" : unplaced(next.brief.loose)), data: { ...(c.data as object), ...(asked ? { load: { drawing: asked, held, most: HEAVIEST } } : {}) }, pieces: [photo(make(s, p))] };
      },
    },
    {
      name: "draw_antenna",
      ...DRAW,
      async run({ words, name, shape }, { progress }) {
        const t = String(words),
          stop = danger(t);
        if (stop) return no(stop);
        const s = await open();
        return startRadio(s, t, (n) => free(s, n), { name, told: { shape }, tell: progress });
      },
    },
    scriptTool(async () => (await open()).python),
    ...partTools(),
  ];
  // A chip or a radio answers to the same tools in its own way.
  return tools.map((t) => {
    const p = t.input.properties as Record<string, unknown> | undefined;
    if (!p?.id) return t;
    const go = t.run;
    return {
      ...t,
      async run(a, ctx) {
        const s = await open(),
          c = s.store.read(String(a.id));
        if (c && t.name === "improve_design" && (isRadio(c) || isChip(c)) && (a.vary || a.goals || a.keep)) return no(ONE_AT_A_TIME);
        return c && isRadio(c) ? radioTool(s, t.name, String(a.id), c, a, ctx.progress) : c && isChip(c) ? chipTool(s, t.name, String(a.id), c, a) : go(a, ctx);
      },
    };
  });
}
export { sideEffects };
