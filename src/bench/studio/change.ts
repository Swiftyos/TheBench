// Changes in the person's own words, to a design that's already there. Code reads what it can, the model places what's left, and wishes such as "faster" become options with real numbers.
import { danger } from "../design";
import { askWay, called, EXTRAS, flown, heard as partsIn, ruledOut, said, SORTS, wayIn, type Extra, type Question, type Sort } from "../machine/blocks/interview";
import { again, cobotGoal, promised, spare } from "../machine/families/cobot-goal";
import { droneGoal, heldTo, jobbed, kindOf, leftOver } from "../machine/families/goal";
import type { Value } from "../machine/family";
import type { Job, Play, Task } from "../machine/play";
import type { Place } from "../machine/place";
import { mustSays, wishes } from "./brief";
import { judged } from "./leftout";
import { isWorked } from "../core/kept";
import { quick, strong } from "./checks";
import { nudges, type Fix } from "./fixes";
import { dyes, tinted } from "./dye";
import { babyToo } from "./notyet";
import { build, familyOf, hasPart, knobs, measures, partName, partsFor, say, turn, wayWords, whyNot, withPart, type Entry, type Knob, type Plan } from "./plan";
import { answer, design, numbers, searched, settleDown, type Bench, type Event } from "./studio";
import { askSetting, orders, vague } from "./which";
import { amount, around, askAbout, askBest, askFix, askJob, heardJobs, letter, named, resized, SIZES, type SizeWord, sizeWord } from "./talk";

const NO = /\b(no|not|without|remove|removing|lose|get rid of|(take|leave) (off|away|out)|drop|delete|don'?t (want|need)|doesn'?t need|fewer)\b/, INSTEAD = /\binstead\b|turn (it|this) into|make (it|this) (a|an) |change (it|this) (in)?to (a|an) |swap .* for/;
const APART = /\b(?:take|taking|leave|leaving|strip|pull)\b.{1,60}?\b(?:off|out|away)\b(?! of)/, VERB = /\b(?:add|put|fit|give|with|want|need|have|make|keep|include|install|mount|attach|use|swap|change)\b/;
/** The bits of a sentence that each ask for one thing, and whether it's to go. "Remove the lights and the camera" is one wish about two parts, and so is "take the lights and the camera off". */
const clauses = (t: string): { c: string; off: boolean }[] => t.split(/[.;]|\b(?:but|also|then)\b/).flatMap((s) => {
  const cs = s.split(/,|\band\b/).map((x) => x.trim()).filter(Boolean), over = APART.test(s) && !cs.some((c) => APART.test(c)) ? cs.findIndex((c) => /\b(?:off|out|away)\b/.test(c)) : -1; let off = false;
  return cs.map((c, i) => { off = NO.test(c) || APART.test(c) || i <= over || (off && !VERB.test(c)); return { c, off }; });
});
const shown = (k: Knob) => ("pick" in k ? k.pick[String(k.now)] ?? String(k.now) : typeof k.now === "number" ? say(k.now, (k as { unit?: string }).unit ?? "") : k.now ? "yes" : "no");
const MORE = { "much less": -2.2, "a bit less": -1, "a bit more": 1, "much more": 2.2 } as const;
/** Words for what a thing works on as often as for a part of it: "the wardrobe doors". */
const SEEN: Extra[] = ["doors", "shelves", "drawers", "rail", "mirror", "enclosure", "seat", "remote", "tray", "motion", "camera", "clock"], list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const BIGNESS = "very small|tiny|miniature|small(?:er)?|mini|little|compact|huge|giant|massive|enormous|big(?:ger)?|larger?", ITSELF = /^(?:one|version|size|sized|thing|model|and|or|but|for|to|enough|than|please|again|now|so|as|in|on|if|too|overall|all|like|because|though|still|with|when|at|by|of|is|it|this|that|then|instead|would|will|can|could|should|design|scale|format)$/;
/** Leaves out words of size that say how big something else is: "it has to take my big cookbooks" isn't about the shelf's own size. */
const sized = (t: string, p: Plan) => { const own = new Set(["it", "this", "that", "thing", "one", "size", "design", ...`${p.name} ${p.ask} ${p.made?.thing ?? ""} ${p.way}`.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2)]); return t.replace(new RegExp(`\\b([a-z]+)(?:'s| is| are| looks?| seems?) (?:(?:a bit|rather|quite|really|very|pretty|just|too|so|still) )*(?:${BIGNESS})\\b`, "g"), (m, who: string) => (own.has(who) ? m : " ")).replace(new RegExp(`\\b(?:${BIGNESS})\\s+(?=([a-z]+)\\b)`, "g"), (m, next: string) => (ITSELF.test(next) || own.has(next) || own.has(next.replace(/s$/, "")) || new RegExp(`^(?:${BIGNESS})$`).test(next) ? m : " ")); };
/** Which way they want its size to go. "It's too big" and "not so big" want it smaller, "it isn't big enough" wants it bigger, and "it's huge" only says what they see, so somebody has to ask. */
const grown = (t: string): SizeWord | null => {
  const word = sizeWord(t); if (!word) return null; const up = SIZES[word] > 1, all = `(?:${BIGNESS})`;
  if (new RegExp(`\\b(?:not|isn't|wasn't|aren't|never|hardly)\\b[^.,;]{0,16}\\b${all} enough\\b`).test(t)) return up ? "bigger" : "smaller";
  if (new RegExp(`\\b(?:too|so|less) (?:very )?${all}\\b`).test(t) || new RegExp(`\\b(?:not|isn't|don't|doesn't|shouldn't|never)\\b[^.,;]{0,24}\\b${all}\\b`).test(t)) return up ? "smaller" : "bigger";
  return new RegExp(`\\b(?:it's|it is|its|looks|this is|that's)\\s+(?:a bit |rather |quite |really |very |pretty |just |a )?(?:very small|tiny|miniature|small|mini|little|huge|giant|massive|enormous|big|large)\\s*[.!?]*$`).test(t) ? null : word;
};
/** Which of the design's own knobs is it about? */
const askWhat = (p: Plan, ks: Knob[], words: string): Question => ({ id: "what", messages: [{ role: "user", content: `${p.name}: ${p.works || p.blurb}\nIt has these settings:\n${ks.map((k) => `- ${k.key}: ${k.name.toLowerCase()}, ${k.says}. Now ${shown(k)}`).join("\n")}\n- part: add a part or take one off\n- way: do the job a different way\n- none: nothing here fits\n\nThe person says: "${words}"\n\nWhich one do they want changed?\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: [...ks.map((k) => k.key), "part", "way", "none"] } } } });
const askHow = (p: Plan, k: Knob, words: string): Question => { const list = "pick" in k ? Object.entries(k.pick).filter(([id]) => id !== k.now) : "min" in k ? Object.keys(MORE).map((x) => [x, ""]) : [["yes", ""], ["no", ""]]; return { id: "how", messages: [{ role: "user", content: `${p.name} has ${k.name.toLowerCase()} (${k.says}), now ${shown(k)}.\nThe person says: "${words}"\n\nWhat should ${k.name.toLowerCase()} become?\n${list.map(([id, s]) => `- ${id}${s ? `: ${s}` : ""}`).join("\n")}\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: list.map(([id]) => id) } } } }; };
/** Said when a setting has nowhere else to go: a folding frame comes with four propellers and no other number. If another setting would open it up, it names that one. */
const stuck = (p: Plan, k: Knob): string => {
  const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1), only = `${k.name} can only be ${small(shown(k))} on this one.`;
  for (const o of knobs(p)) if ("pick" in o && o.key !== k.key) for (const [id, label] of Object.entries(o.pick)) { if (id === o.now) continue; const then = knobs(turn(p, { [o.key]: id })).find((x) => x.key === k.key), more = then && "pick" in then ? Object.entries(then.pick).filter(([x]) => x !== k.now).map(([, s]) => small(s)) : []; if (more.length) return `${only} With the ${o.name.toLowerCase()} "${small(label)}" it could also be ${more.length < 2 ? more[0] : `${more.slice(0, -1).join(", ")} or ${more.at(-1)}`}.`; }
  return only;
};
const askPart = (p: Plan, open: Extra[], words: string): Question => ({ id: "part", messages: [{ role: "user", content: `${p.name}: ${p.works || p.blurb}\nThe person says: "${words}"\n\nWhich part is that?\n${open.map((x) => `- ${x}: ${EXTRAS[x]}`).join("\n")}\n- none: it isn't here\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: [...open, "none"] } } } });

export async function* change(b: Bench, was: Plan, whole: string, /** The piece or the part they're pointing at. */ piece?: string): AsyncGenerator<Event, Plan | null> {
  const no = danger(whole) ?? babyToo(whole, was.ask); if (no) { yield { kind: "refused", says: no }; return null; }
  /* What code looks up in lists is only the part that says what to do. With nobody there to ask, that's all of it, as ever. */ const words = b.person && b.mind.odds ? await orders(b.mind.odds, whole, b.signal) : whole;
  const t = words.toLowerCase(), S = SORTS[was.sort] as Sort, other = INSTEAD.test(t) ? words.replace(/^.*?\b(into|make (it|this)|to) /i, "").replace(/\binstead\b/i, "").trim() : "", told = said(other); if (told.sort && told.sort !== was.sort && told.way) /* A new design is the Bench's to work out, whoever decides about it afterwards. */ return yield* design({ ...b, only: undefined }, other);
  /* A part is picked, so "make it thicker" is about that. Words that plainly name something else go on from here. */ if (piece && !was.made && !isWorked(was)) { const to = yield* (await import("./about")).aboutPart(b, was, words, piece); if (to !== undefined) return to; }
  let plan: Plan = { ...was, log: [...was.log] }, heard = 0; const put = (who: Entry["who"], what: string, pick: string, because = `You said "${whole.length > 60 ? whole.slice(0, 57) + "…" : whole}"`): Event => { const entry = { who, what, pick, because }; plan = { ...plan, log: [...plan.log, entry] }; heard++; return { kind: "settled", entry }; };
  // ---- name and colours ----
  const name = words.match(/\b(?:call|name|rename) (?:it|this)(?: to)? ["“']?([^"”'.,]{2,24})/i)?.[1]?.trim(); if (name) { plan = { ...plan, name: name.charAt(0).toUpperCase() + name.slice(1), look: { ...plan.look, label: name.toUpperCase().slice(0, 14) } }; yield put("you", "Name", plan.name); }
  const tint = tinted(t) ? dyes(build(b.kernel, b.e, was, { kg: 0, price: 0 }), plan, words) : null; if (tint) { plan = { ...plan, look: tint.look }; yield put("you", "Colours", tint.pick); }
  if (was.made) { /* Made from scratch, so it's the pieces that change and not settings. */ const { remake } = await import("./remake"), left = tint?.only ? "" : (!heard ? whole : name ? words.replace(/\b(?:call|name|rename) (?:it|this)(?: to)? ["“']?[^"”'.,]{2,24}["”']?/i, "") : words).split(tint ? /\s*(?:[,;]|\.(?=\s|$)|\band\b)\s*/ : /$^/).filter((c) => !tint || !tinted(c)).join(" and ").replace(/^[\s,.;]*(?:and\b)?[\s,.;]*/i, ""); return yield* remake(b, plan, left, { ...(piece ? { about: piece } : {}), heard: heard > 0 }); }
  /* Worked out from its jobs, so it's those that change, and the tools it's made with. */ if (isWorked(plan)) return yield* (await import("./worked")).changeWorked(b, plan, whole, put, () => plan.log, heard > 0);
  /* An aircraft that came from what it has to do: the words change that, and then all of it is worked out again. */ if (familyOf(plan)?.holds) return yield* (await import("./crafting")).changeCraft(b, plan, words, put, () => plan.log, heard > 0);
  // ---- parts on and off, and another way of doing it ----
  const way = NO.test(t) ? undefined : wayIn(t, was.sort); if (way && way !== was.way && !(was.way === "work arm" && way === "jointed arm" && !/hobby|servos/.test(t)) /* a full-size one is a robot arm too */) { plan = { ...plan, way, tune: {}, locked: [], prints: undefined }; yield put("you", S.ask.replace(/\?$/, ""), wayWords(plan)); }
  const can = partsFor(plan), cant: Extra[] = [], barred: { name: string; why: string }[] = [];
  for (const { c, off } of clauses(t)) { const said = plan.sort === "aircraft" ? flown(c, partsIn(c)) : partsIn(c); for (const x of off ? [...new Set([...ruledOut(c), ...said])] : said) { if (plan.way === "work arm" && ["camera", "ai", "grip"].includes(x)) continue; /* heard below, with where each camera goes */ if (!can.includes(x)) { if (!off && !SEEN.includes(x)) cant.push(x); continue; } const on = hasPart(plan, x); if (off && on) { plan = withPart(plan, x, false); yield put("you", "Taken off", partName(plan, x)); } else if (!off && !on) { const no = whyNot(b.e, plan, x); if (no) { barred.push(no); continue; } plan = withPart(plan, x, true); yield put("you", "Added", partName(plan, x)); } } }
  // ---- numbers, sizes and named choices ----
  let rest = words; if (plan.sort === "arm" && plan.way === "work arm") {
    const told = cobotGoal(again(whole), true); if (Object.keys(told).length) rest = spare(again(whole), told); for (const [id, h] of Object.entries(told)) { const k = knobs(plan).find((y) => y.key === id); if (!k || (k.now === h.v && !["payload", "reach"].includes(id))) continue; plan = { ...turn(plan, { [id]: h.v }), locked: [...new Set([...plan.locked, id])] }; yield put("you", k.name, "pick" in k ? k.pick[String(h.v)] ?? String(h.v) : "yes" in k ? (h.v ? "yes" : "no") : say(Number(h.v), (k as { unit?: string }).unit ?? "")); }
    const held = promised(told); if (held.length) plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts.filter((m) => !held.some((y) => y.id === m.id)), ...held] } };
  }
  if (plan.sort === "aircraft" && plan.way === "drone") {
    /* A drone's new job can call for another kind of drone, so what followed from the old one is worked out afresh. Only what they asked for stays, and a new load outranks an old frame. Somebody who sets every number keeps the ones they set, whatever the load. */
    const told = Object.fromEntries(Object.entries(droneGoal(whole)).filter(([id]) => id !== "camera" && id !== "minutes")) as ReturnType<typeof droneGoal>, loaded = !b.only && ("kit" in told || "payload" in told);
    if (Object.keys(told).length) {
      if (jobbed(told) || loaded || "prop" in told) { const goes = (id: string) => (["frame", "prop", "rotors", "sense"].includes(id) && (loaded || !plan.locked.includes(id))) || (["kit", "eye", "limit"].includes(id) && loaded) || (id === "minutes" && !plan.locked.includes(id)); plan = { ...plan, tune: Object.fromEntries(Object.entries(plan.tune).filter(([id]) => !goes(id))), locked: plan.locked.filter((id) => !goes(id)), brief: { ...plan.brief, musts: plan.brief.musts.filter((m) => !(m.id === "kg" && loaded)) } }; }
      plan = { ...turn(plan, Object.fromEntries(Object.entries(told).map(([id, h]) => [id, h.v]))), locked: [...new Set([...plan.locked, ...Object.keys(told)])] }; for (const [id, h] of Object.entries(told)) { const k = knobs(plan).find((y) => y.key === id); if (k) yield put("you", k.name, "pick" in k ? k.pick[String(h.v)] ?? String(h.v) : say(Number(h.v), (k as { unit?: string }).unit ?? "")); }
      const held = heldTo(told); if (Object.keys(told).length) rest = leftOver(whole, told); plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts.filter((m) => !held.some((y) => y.id === m.id)), ...held] } };
    }
  }
  yield { kind: "busy", says: "Working out what that changes" }; let made = build(b.kernel, b.e, plan), ms = measures(made);
  const r = yield* numbers(b, plan, ms, rest, (who, what, pick, because) => put(who, what, pick, because)); plan = { ...r, log: plan.log };
  const own = named(t, knobs(plan)); for (const [key, v] of Object.entries(own)) { const k = knobs(plan).find((y) => y.key === key)!; if (k.now === v) continue; plan = { ...turn(plan, { [key]: v }), locked: [...new Set([...plan.locked, key])] }; yield put("you", k.name, (k as Knob & { pick: Record<string, string> }).pick[String(v)]); }
  const word = grown(sized(t, plan)), about = knobs(plan).some((k) => k.name.toLowerCase().split(/\W+/).some((w) => w.length > 3 && t.includes(w.replace(/s$/, "")))) || Object.values(EXTRAS).length === 0; if (word && !about && !/batter|wheel|leg|wing|prop|screen|motor|arm|head|tray|basket/.test(t)) { plan = turn(plan, resized(knobs(plan), SIZES[word])); const s0 = made.hi.map((v, i) => v - made.lo[i]), i = s0.indexOf(Math.max(...s0)), grow = SIZES[word] > 1; // and no later fix may undo it
    plan = { ...plan, brief: { ...plan.brief, musts: [...plan.brief.musts.filter((m) => !m.size), { id: ["long", "wide", "tall"][i], label: ["Length", "Width", "Height"][i], op: grow ? ">=" : "<=", value: Math.round(s0[i] * (1 + (SIZES[word] - 1) * 0.4)), unit: "mm", words: word, size: true }] } }; yield put("you", "Size", `${word} than it was`); }
  // Asked for by name and there's no place for it. Everyday things have settings with those words in them, so there it's left to the questions below.
  if (barred.length) { if (!heard) { yield { kind: "refused", says: `${barred[0].name} can't go on this one. ${barred[0].why}` }; return null; } for (const x of barred) yield put("bench", "Left off", x.name.toLowerCase(), x.why); }
  if (cant.length && plan.sort !== "thing") { const what = list([...new Set(cant)].map((x) => partName(plan, x))); if (!heard) { yield { kind: "refused", says: `The Bench can't fit ${what} to ${called(plan.sort, plan.way)} yet.` }; return null; } yield put("bench", "Left off", what, `The Bench can't fit that to ${called(plan.sort, plan.way)} yet`); }
  // ---- wishes: options that code has measured ----
  if (!heard) {
    const want = wishes(t, ms)[0]; if (want) { yield { kind: "busy", says: `Looking for ways to make it ${t.match(/\b\w+er\b/)?.[0] ?? "better"}` }; await new Promise((go) => setTimeout(go, 0)); const checks = [...quick(plan, made, ms), ...strong(b.e, made, false)];
      // Settings pull against each other, so first they're all turned together. If that finds nothing, one at a time, with those about the job itself as well.
      const best = yield* searched(b, plan, made, checks, { goals: [want], wide: true }), found = best.list.filter((v) => v.gain[0].by > 0.03), good = found.filter((v) => !v.looks) /* one that changes how it looks is said, and never just done */, odd = found.find((v) => v.looks); if (good.length) { const list = good.map((v) => ({ id: v.id, name: v.name, says: v.says, plan: { ...v.plan, log: plan.log } })), a = list.length > 1 ? await answer(b, askBest({ ...plan, ask: `${plan.ask}. Now they say: ${words}` }, list), (z) => { const i = letter(z.pick); return i >= 0 && i < list.length ? i : null; }) : { v: 0, because: "" }, i = a.v ?? 0; yield { kind: "options", title: words, list, picked: i, because: a.because }; plan = list[i].plan; yield put("model", list[i].name, list[i].says, a.because || undefined); yield put("bench", "Searched", `${best.tried} versions built, ${best.worked} worked`, `Looking for ${say(ms.find((m) => m.id === want.id)!.value, ms.find((m) => m.id === want.id)!.unit)} or better`); }
      const near: Fix[] = good.length ? [] : nudges(b.kernel, b.e, plan, { made, checks }, want), ways = near.filter((f) => !f.looks), other = near.find((f) => f.looks);
      if (good.length) { /* settled above */ } else if (ways.length) { const a = ways.length > 1 ? await answer(b, askFix({ ...plan, ask: `${plan.ask}. Now they say: ${words}` }, [`${want.label} is ${say(ms.find((m) => m.id === want.id)!.value, ms.find((m) => m.id === want.id)!.unit)}`], ways), (z) => { const i = letter(z.pick); return i >= 0 && i < ways.length ? i : null; }) : { v: 0, because: "" }, i = a.v ?? 0; yield { kind: "options", title: words, list: ways.map((y, j) => ({ id: String(j), name: y.says, says: [y.gives, ...y.costs.map((c) => `${c.label} ${c.by}`)].join(". "), plan: { ...y.plan, log: plan.log } })), picked: i, because: a.because }; plan = { ...ways[i].plan, log: plan.log }; yield put("model", ways[i].says, ways[i].gives, a.because || undefined); }
      else { const at = (l: typeof ms) => { const m = l.find((y) => y.id === want.id)!; return say(m.value, m.unit); }; yield { kind: "refused", says: `Nothing nearby makes that better without ${odd || other ? "changing how it looks" : "breaking something else"}, so it stays as it is: ${want.label.charAt(0).toLowerCase()}${want.label.slice(1)} ${at(ms)}.${odd ? ` What would help: ${odd.looks}. That gives ${at(odd.ms)}. Ask for it and it's done.` : other ? ` What would help: ${other.looks}. ${other.gives.replace(/^Changes how it looks: .*?\. (?=[A-Z])/, "")}. Ask for it and it's done.` : ""}` }; return null; } }
  }
  // ---- anything else: the model finds the setting it's about ----
  let likely: string[] = [];
  if (!heard) {
    const ks = knobs(plan).filter((k) => !/\.(at|of)$/.test(k.key)), which = (l: Knob[]) => answer(b, askWhat(plan, l, whole), (z) => String(z.pick)), odds = b.person && b.mind.odds;
    /* With somebody there to ask, it only goes ahead when they said what they want, and the model names the same setting whichever way round it's asked. */ const [first, again, dim] = await Promise.all([which(ks), odds ? which([...ks].reverse()) : null, odds ? vague(odds, whole, b.signal).catch((x) => { if (b.signal?.aborted) throw x; return 0; }) : 0]); likely = [first.v, again?.v].filter((x) => x !== null && x !== undefined); const w = again && (dim >= 0.5 || again.v !== first.v) ? { v: null, because: "" } : first; const k = ks.find((y) => y.key === w.v);
    if (k && "pick" in k && !Object.keys(k.pick).some((x) => x !== k.now)) { yield { kind: "refused", says: stuck(plan, k) }; return null; }
    if (k) { const h = await answer(b, askHow(plan, k, whole), (z) => String(z.pick)), v: Value | undefined = h.v === null ? undefined : "min" in k ? (() => { const n = k as Knob & { min: number; max: number; step: number }, s = Math.max(n.step, Math.abs(Number(n.now)) * 0.2, (n.max - n.min) * 0.05) * (MORE[h.v as keyof typeof MORE] ?? 0), x = Math.min(n.max, Math.max(n.min, Number(n.now) + s)); return Math.round((Math.round((x - n.min) / n.step) * n.step + n.min) * 1e6) / 1e6; })() : "pick" in k ? h.v : h.v === "yes"; if (v !== undefined && v !== k.now) { plan = { ...turn(plan, { [k.key]: v }), locked: [...new Set([...plan.locked, k.key])] }; yield put("model", k.name, "pick" in k ? k.pick[String(v)] : typeof v === "number" ? say(v, (k as { unit?: string }).unit ?? "") : v ? "yes" : "no", h.because || w.because); } }
    else if (w.v === "part") { const off = NO.test(t), open = off ? can.filter((x) => hasPart(plan, x)) : can.filter((x) => !hasPart(plan, x)), h = open.length ? await answer(b, askPart(plan, open, whole), (z) => String(z.pick)) : { v: null, because: "" }; if (h.v && h.v !== "none") { const x = h.v as Extra; plan = withPart(plan, x, !off); yield put("model", off ? "Taken off" : "Added", partName(plan, x), h.because); } }
    else if (w.v === "way") { const h = await answer(b, askWay(`${plan.ask}. Now they say: ${whole}`, plan.works, plan.sort), (z) => (String(z.pick) in S.ways ? String(z.pick) : null)); if (h.v && h.v !== plan.way) { plan = { ...plan, way: h.v, tune: {}, locked: [] }; yield put("model", S.ask.replace(/\?$/, ""), wayWords(plan), h.because); } }
  }
  /* Nobody could tell, so ask. What's typed goes the same way as any other words, safety check and all, and nobody is asked twice. */
  if (!heard && b.person) {
    const a = await askSetting({ ...b, person: b.person }, plan, knobs(plan).filter((k) => !/\.(at|of)$/.test(k.key)), whole, likely); if (!a) { yield { kind: "refused", says: "Nothing was changed." }; return null; }
    if ("words" in a) return yield* change({ ...b, person: undefined }, was, a.words, piece);
    plan = { ...turn(plan, { [a.knob.key]: a.v }), locked: [...new Set([...plan.locked, a.knob.key])] }; yield put("you", a.knob.name, a.says, "You were asked");
  }
  if (!heard) { yield { kind: "refused", says: "I couldn't tell which part of it that's about. Try naming a part, a size, a number or a colour." }; return null; }
  /* One setting can move others along with it: a weight limit asks for another frame. What they asked for stands, and somebody who sets every number is told which others went along, and which one wouldn't go where they wanted it. */
  if (b.only) {
    const had = new Map(knobs(was).map((k) => [k.key, k.now])), said = new Set(plan.log.slice(was.log.length).map((x) => x.what)), every = familyOf(plan)?.slots ?? [];
    for (const k of knobs(plan)) {
      const x = k.key as Extra, on = plan.extras.includes(x), v = plan.tune[x], want = v !== undefined && (v !== was.tune[x] || said.has(k.name)) ? v : on !== was.extras.includes(x) ? on : undefined;
      if (want === undefined ? had.has(x) && had.get(x) !== k.now : "min" in k ? Math.abs(Number(k.now) - Number(want)) > k.step : String(k.now) !== String(want)) yield put("bench", k.name, shown({ ...k, ...every.find((s) => s.id === x) } as Knob), want === undefined ? "It goes with what you asked for" : "It can't be what you asked for with the rest as it is");
    }
  }
  made = build(b.kernel, b.e, plan); if (plan.sort === "aircraft" && plan.way === "drone") { const kind = (p: Plan, kg: number) => kindOf(Object.fromEntries(knobs(p).map((k) => [k.key, k.now])), new Set(Object.keys(p.tune)), kg), now = kind(plan, made.kg); if (now && now.pick !== kind(was, made.kg)?.pick) yield put("bench", "Kind of drone", now.pick, now.why); }
  /* Another kind, or other parts: whether it does what they first asked for is an open question again. */ if (plan.way !== was.way || [...plan.extras].sort().join() !== [...was.extras].sort().join()) plan = await judged(b, plan);
  return yield* settleDown({ ...b, improve: false }, plan, made);
}
/** Plain words to jobs the machine can do, for the simulator. Code reads what's plainly said, and the model is only asked about the rest, one short question at a time. */
export async function jobs(b: Pick<Bench, "mind" | "signal">, words: string, name: string, play: Play, place: Place): Promise<Task[]> {
  if (!play.skills.length) return []; const all = around(place), { steps, open } = heardJobs(words, play.skills, all), out: Task[] = [], one = { mind: b.mind, signal: b.signal } as Bench;
  for (let i = 0; i <= steps.length; i++) { for (const o of open.filter((x) => x.at === i)) {
    /* One that cleans is told to clean. Words that ask for a look round have been read by now. */ const can = play.skills.some((x) => x.id === "clean") ? play.skills.filter((x) => x.id !== "patrol") : play.skills, r = await answer(one, askJob(words, o.clause, name, can), (a) => (a.pick === "none" || play.skills.some((s) => s.id === a.pick) ? String(a.pick) : null)), s = play.skills.find((x) => x.id === r.v); if (!s) continue; if (s.needs !== "spot" && s.needs !== "thing") { const n = s.needs === "number" ? amount(o.clause, s) : undefined; out.push({ do: s.id, ...(n !== undefined ? { n } : {}) }); continue; }
    const list = (s.id === "pick" ? all.filter((x) => x.loose) : s.needs === "thing" && s.id !== "place" ? [...all.filter((x) => x.moves || x.loose), ...all.filter((x) => !x.moves && !x.loose)] : all).slice(0, 12), q = list.length ? await answer(one, askAbout(words, s, list), (a) => (a.pick === "none" || list.some((x) => x.id === a.pick) ? String(a.pick) : null)) : { v: "none" }; if (q.v && q.v !== "none") out.push({ do: s.id, at: q.v });
  } if (steps[i]) out.push(steps[i]); }
  return out.filter((t, i) => !i || JSON.stringify(t) !== JSON.stringify(out[i - 1])); /* the same thing said twice */
}
export type { Job }; export { mustSays };
