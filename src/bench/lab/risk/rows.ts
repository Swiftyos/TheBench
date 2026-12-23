// The whole list of failures, worst first, and rows from somebody else.
import type { Built } from "../../machine/model";
import { finding, type Finding } from "../finding";
import { fits, type Fit } from "../stack";
import { cap, say, r0, list, slug } from "./common";
import { type Priority, whole, mostOften, type Score, type Row, type Ranked, rank, worst } from "./scores";
import { look, type Seen } from "./machine";
import { beginDraft } from "./drafting";
import { inTheAir, itsBattery } from "./flying";
import { onTheGround, itsBlades, onTheWater } from "./ground";
import { onSomebody, withPeopleOn } from "./people";
import { inTheHouse, thatThrows, carriedAbout } from "./home";
import { onAPole, heatAndFit } from "./outdoors";
import { onAnArm } from "./arms";

function draft(b: Built, s: Seen, joints: Fit[]): Row[] {
  const c = beginDraft(b, s, joints); inTheAir(c); itsBattery(c); onSomebody(c); onTheGround(c); itsBlades(c); onTheWater(c); withPeopleOn(c); inTheHouse(c); thatThrows(c); carriedAbout(c); onAnArm(c); onAPole(c); heatAndFit(c);
  const { out } = c;
  return out;
}
const BANDS = "Our own scales, once a week for one machine. The handbook's are for fleets of cars", MEANS: Record<Priority, string> = { high: "Act on it, or write down why not", medium: "Worth doing", low: "Could wait" };
/** Failure modes and effects: what in this machine can let you down, worst first. Extra rows, from a person or a small model, go through `checkRows` before they count. */
export function fmea(b: Built, extras: unknown = []): (Finding & { row: Ranked })[] {
  const s = look(b), mine = s.real ? draft(b, s, fits(b).map((f) => f.fit)) : [], { good } = checkRows(extras, mine, b), swap = new Map(good.filter((r) => mine.some((x) => x.id === r.id)).map((r) => [r.id, r]));
  return [...mine.map((r) => swap.get(r.id) ?? r), ...good.filter((r) => !swap.has(r.id))].map(rank).sort(worst).map((r) => {
    const top = mostOften(r.s.n, r.d.n), left = r.after ?? [r.s.n, r.o.n, r.d.n];
    return { ...finding({ advice: true, id: `risk-${r.id}`, name: `${r.part}: ${r.fails[0].toLowerCase()}${r.fails.slice(1)}`, value: r.o.n, limit: top, unit: "of 10 for how often", better: "less", says: `${MEANS[r.priority]}. ${r.leads}. ${r.why.replace(/\.$/, "")}.`, how: "Failure modes and effects, scored from 1 to 10 for how bad, how often and how hidden",
      sums: [["What it's for", r.job], ["How bad", `${r.s.n}. ${r.s.why}`], ["How often", `${r.o.n}. ${r.o.why}`], ["How hidden", `${r.d.n}. ${r.d.why}`], ["What you'd notice", r.notice], ["Priority", `${cap(r.priority)}${r.left && r.left !== r.priority ? `, ${r.left} once it's done` : ""}`], ["Old risk number", `${r.rpn} of 1,000`], ...(r.by ? [["Written by", "A language model. The scores are its own guess"] as [string, string]] : [])],
      fixes: [{ says: r.todo, change: r.after ? { bad: left[0], often: left[1], hidden: left[2] } : {}, margin: mostOften(left[0], left[2]) / left[1] }], source: "Priorities from the AIAG and VDA FMEA Handbook, 2019, as two papers print them", limits: BANDS }), row: r };
  });
}
// ---- rows from somebody else ----
const WORDS = ["part", "job", "fails", "leads", "why", "notice", "todo"] as const, SCORES = ["s", "o", "d"] as const, SCORED = { s: "how bad it is", o: "how often it happens", d: "how hidden it is" };
/** What a small model is held to when it writes rows. It says why before it scores, because it scores better that way. Give it the ids of rows it may reword. */
export const rowSchema = (ids: string[] = []) => {
  const text = (max: number) => ({ type: "string", minLength: 4, maxLength: max }), words = Object.fromEntries(WORDS.map((k) => [k, text(k === "part" ? 60 : 160)])), score = { type: "object", additionalProperties: false, required: ["why", "n"], properties: { why: text(120), n: { type: "integer", minimum: 1, maximum: 10 } } };
  const fresh = { type: "object", additionalProperties: false, required: [...WORDS, ...SCORES], properties: { ...words, ...Object.fromEntries(SCORES.map((k) => [k, score])) } }, again = { type: "object", additionalProperties: false, required: ["id"], properties: { id: { type: "string", enum: ids }, ...words } };
  return { type: "object", additionalProperties: false, required: ["rows"], properties: { rows: { type: "array", maxItems: 6, items: ids.length ? { anyOf: [fresh, again] } : fresh } } };
};
// Words that mean the same thing here, by their first five letters, so that "pack" and "LiPo" both count as the battery.
const SAME: Record<string, string> = { lipo: "batte", pack: "batte", cell: "batte", li: "batte", liion: "batte", prop: "prope", edf: "fan", exhau: "tailp", fligh: "air", sky: "air", midai: "air", fail: "stop", failu: "stop", stopp: "stop", quit: "stop", die: "stop", cut: "stop", burn: "fire", ignit: "fire", gearm: "motor", wirin: "wire", cable: "wire", lead: "wire", break: "snap", broke: "snap", crack: "snap", softw: "progr", code: "progr", firmw: "progr", compu: "progr" }, stem = (w: string) => w.replace(/(?<=[a-z]{2}[^su])s$/, "").slice(0, 5);
const DULL = new Set("a an the it its is are be been was of in on at to and or for from by with while when that this one any so as out off up down into them they their there then than not no can could may might will would get gets goes go most likely all too very during after before if has have had v ah mah mm kg g w wh".split(" ").map(stem));
const gist = (t: string) => new Set((t.toLowerCase().match(/[a-z]+[a-z0-9]*|\d+[a-z]+/g) ?? []).map(stem).filter((w) => !DULL.has(w)).map((w) => SAME[w] ?? w)), alike = (a: Set<string>, b: Set<string>) => (a.size && b.size ? [...a].filter((x) => b.has(x)).length / Math.min(a.size, b.size) : 0);
const HURTS = /hurt|injur|burn|cut|blind|eye|kill|death|dies|deadly|fire|crush|scald|toes?\b|finger|hand|face|bone|somebody|people|person|child|kid|law|illegal|road|traffic|lung|shock/i, GRAVE = /\b(kills?|killed|death|dies|fatal|fire|injur\w+|blinds?|blinded|electrocut\w+|sever(s|ed)? a|loses? (a|an) (eye|finger|toe|hand))\b/i;
const EMPTY = /^(n\/?a|none|nothing|unknown|tbd|todo|example|string|text|lorem.*|various|general|etc|see above|same|[-.?…\s]*)$/i, LAZY = /^(be (more )?careful|take care|(do |perform )?(regular|routine|periodic)(ly)? |use (better|good|high|proper)|ensure |improve |test (it )?(thoroughly|well|properly)|follow (the )?(instructions|best)|inspect regularly|check regularly|maintain)/i, VAGUE = new Set(["stop", "malfu", "error", "probl", "issue", "defec", "fault", "worki", "work", "doesn", "wrong", "bad"]);
const LOOSE = "part parts drawing eyes program software code wiring wire cable plug connector solder joint screw screws nut washer glue hinge bearing frame body case lid shell battery charger settings radio motor wheel leg arm wing tail hand person pilot owner weather paint seal gasket spring belt gear label manual";
/** Strict checks on rows written by a person or a small model. A row with an id that's already there only rewords it: its scores were worked out from the machine, so they stay. */
export function checkRows(input: unknown, had: Row[] = [], b?: Built): { good: Row[]; wrong: { /** Which row, counting from 1. */ n: number; says: string }[] } {
  const rows = Array.isArray(input) ? input : input && typeof input === "object" && Array.isArray((input as { rows?: unknown }).rows) ? (input as { rows: unknown[] }).rows : undefined, good: Row[] = [], wrong: { n: number; says: string }[] = []; if (!rows) return { good, wrong: [{ n: 0, says: "Send a list of rows." }] };
  // Everything the machine is made of, in words and in numbers.
  const own = b ? [...b.m.items.flatMap((i) => [i.name, i.type]), ...b.m.comps.map((c) => c.value), ...b.m.drives.map((d) => d.name), ...b.m.links.map((l) => l.name), ...b.m.extras.map((e) => e.name)].join(" ") : "", known = b && gist(`${own} ${LOOSE} ${had.map((r) => r.part).join(" ")}`), figures = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/,(?=\d{3})/g, "")).map((x) => (Number.isNaN(Number(x)) ? x : String(Number(x)))); // 5.0 is 5
  const sums = b && new Set(figures(`${own} ${b.m.notes.map((n) => `${n.title} ${n.detail}`).join(" ")} ${b.m.steps.map((x) => x.text).join(" ")} ${b.m.facts.flatMap((f) => [say(f.value), r0(f.value), Number(f.value.toFixed(1))]).join(" ")} ${say(b.kg)} ${JSON.stringify(had)}`));
  const same = rows.length > 2 && rows.every((r) => r && typeof r === "object" && !("id" in r)) && new Set(rows.map((r) => JSON.stringify(SCORES.map((k) => (r as Record<string, { n?: unknown }>)[k]?.n)))).size === 1;
  rows.forEach((raw, at) => {
    const no = (says: string) => { wrong.push({ n: at + 1, says }); }, r = raw as Record<string, unknown>; if (!raw || typeof raw !== "object" || Array.isArray(raw)) return no("This isn't a row.");
    const tidy = (v: string) => v.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").replace(/!+/g, ".").replace(/\s+/g, " ").trim().replace(/\.+$/, ""), old = typeof r.id === "string" ? had.find((x) => x.id === r.id) : undefined, odd = Object.keys(r).filter((k) => !["id", "by", ...WORDS, ...SCORES].includes(k)); if (odd.length) return no(`There's no place for ${list(odd.map((k) => `"${k}"`))}.`);
    if (old && good.some((x) => x.id === old.id)) return no(`"${old.id}" is already reworded above.`);
    if (old && SCORES.some((k) => k in r)) return no("Its scores were worked out from the machine, so leave them out.");
    if (typeof r.id === "string" && !old) return no(`There's no row called "${r.id}" to reword. Leave the id out to add a new one.`);
    const text = {} as Record<(typeof WORDS)[number], string>;
    for (const k of WORDS) { if (old && !(k in r)) { text[k] = old[k]; continue; } const v = r[k]; if (typeof v !== "string") return no(`"${k}" is missing.`); const t = tidy(v); if (t.length < 4 || EMPTY.test(t)) return no(`"${k}" doesn't say anything.`); if (t.length > 220) return no(`"${k}" is too long. One or two short sentences will do.`); text[k] = t; }
    // Numbers have to come from somewhere. A small model is quick to make them up.
    const from = old ? new Set(figures(JSON.stringify(old))) : sums, made = from ? figures(WORDS.map((k) => text[k]).join(" ")).filter((x) => !from.has(x)) : []; if (made.length) return no(`Where ${new Set(made).size > 1 ? "do" : "does"} ${list([...new Set(made)].slice(0, 3))} come from? Leave out any number that isn't in the machine's own figures.`);
    if (LAZY.test(text.todo) && (!old || "todo" in r)) return no(`"${text.todo}" fits any machine. Say what to do to this one.`);
    if (old) { good.push({ ...old, ...text }); return; }
    const told = gist(text.fails); if (![...told].some((w) => !VAGUE.has(w))) return no("Say how it fails, not just that it does.");
    if (known && ![...gist(text.part)].some((w) => known.has(w))) return no(`There's nothing called "${text.part}" in this machine.`);
    const marks = {} as Record<"s" | "o" | "d", Score>;
    for (const k of SCORES) { const v = r[k] as Score | undefined; if (!v || typeof v !== "object") return no(`It needs a score and a reason for ${SCORED[k]}.`); if (!whole(v.n)) return no(`${JSON.stringify(v.n) ?? "Nothing"} isn't a score for ${SCORED[k]}. Use a whole number from 1 to 10.`); const why = typeof v.why === "string" ? tidy(v.why) : ""; if (why.length < 8 || EMPTY.test(why) || /^(it'?s |the )?(severity|occurrence|detection|score)?\s*(is |of )?\d+\W*$/i.test(why)) return no(`Give a reason for ${SCORED[k]}.`); marks[k] = { n: v.n, why }; }
    if (new Set(SCORES.map((k) => marks[k].why.toLowerCase())).size < 3) return no("The three scores need three different reasons.");
    if (same) return no("Every row has the same three scores. Score each one on its own.");
    if (marks.s.n >= 9 && !HURTS.test(`${text.leads} ${marks.s.why}`)) return no(`${marks.s.n} for how bad is for people getting hurt, fire, or breaking the law. Nothing here says that.`);
    if (marks.s.n < 9 && GRAVE.test(`${text.fails} ${text.leads}`)) return no(`If it can hurt somebody or start a fire, how bad is 9 or 10, not ${marks.s.n}.`);
    if (marks.d.n <= 3 && /^(nothing|no (sign|warning|way|clue))/i.test(text.notice)) return no(`It says there's nothing to notice, so how hidden can't be ${marks.d.n}.`);
    const twin = [...had, ...good].find((x) => { const p = alike(gist(x.part), gist(text.part)), f = alike(gist(x.fails), told); return (p >= 0.5 && f >= 0.6) || (p >= 0.3 && f >= 0.6 && alike(gist(x.leads), gist(text.leads)) >= 0.6); }); if (twin) return no(`That's already there: "${twin.part}: ${twin.fails[0].toLowerCase()}${twin.fails.slice(1)}".`);
    let id = `x-${slug(`${text.part} ${text.fails}`).split("-").slice(0, 6).join("-")}`; while (good.some((x) => x.id === id)) id += "-2"; good.push({ id, ...text, ...marks, by: "model" });
  });
  return { good, wrong };
}
