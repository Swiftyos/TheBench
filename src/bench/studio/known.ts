// Things everybody knows, each drawn as a short program whose sizes and pieces have names. A small model is poor at inventing what a thing is made up of, and good at saying which of five it's most like. So the bench looks up what's near by its names, the model picks one or none, and theirs starts from a drawing that's known to come out right. What they said about it is read in code; the model only answers what's left, one narrow question at a time.
import type { ChatTurn } from "../../lib/localModel";
import { run, type Knob, type Node } from "../draw/read";
import { draw, spread } from "../draw/shape";
import type { Question } from "../machine/blocks/interview";
import { SWATCHES } from "../machine/paint";
import { put } from "../machine/solid";
import type { Vec } from "../sim/engine";
import { COLORS } from "../spec";
import { KNOWN, knownIn } from "../things/sizes";
import { amounts } from "./brief";
import { plainly, said, UNIT_NAMES, type Said, type Unit } from "./meant";
import { oddsOf, type Asked } from "./odds";
import { features, headOf, stuffAt } from "./ways";

/** One thing everybody knows. Its program says where it's used, how big it is, what it's made up of and what moves. */
export type KnownThing = { id: string; name: string; /** What else people call it. */ also: string[]; works: string; kind: string; prog: string };
export type Wanted = { thing: string; works?: string; /** How it's made, or that it has electronics in it. */ how?: string };
/** A known thing made into theirs: which one, its sizes by name, and what's another material, another colour or left out. `more` is what they asked for that it hasn't got, in their words. */
export type Theirs = { from: string; set: Record<string, number>; of?: Record<string, string>; color?: Record<string, string>; out?: string[]; more?: string[]; /** The whole drawing this many times as big, for one whose sizes don't drive all of it. */ by?: number; /** The numbers of theirs that went into it, as they said them. */ heard?: string[]; /** What their sizes were read in, when they didn't say. */ unit?: { is: Unit; raw: string }; name: string; says: string };

// ---- what's in a program ----
export type Bit = { name: string; of: string; color: string; n: number; /** How much of them there is to see, all together, in mm². */ big: number; /** How deep, how wide and how high the biggest of them is. */ size: Vec; /** Pieces with the same number move as one: a drawer and its knob. */ group?: number };
export type Inside = { knobs: Knob[]; bits: Bit[]; place: string; /** How deep, how wide and how high it is altogether, without the cord it hangs by. */ W: Vec; /** Somebody sits, stands or rides on it. */ sat: boolean };
const had = new WeakMap<KnownThing, Inside>(), NOTHING: Inside = { knobs: [], bits: [], place: "desk", W: [0, 0, 0], sat: false };
/** Its pieces and its sizes as drawn, with any of its numbers turned up or down. */
export function drawnAt(k: KnownThing, set: Record<string, number> = {}): Inside {
  const d = draw(k.prog, set), bits = new Map<string, Bit>(), alike = new Map<string, Map<string, number>>(), named = new Map<string, number>(), count = (l: Node[]) => l.forEach((x) => { if (x.op === "piece") named.set(String(x.p.name), (named.get(String(x.p.name)) ?? 0) + 1); count(x.of); }); count(run(k.prog, set).nodes);
  /** Whatever a moving piece rides on moves with it. */ const top = (i: number): number => { const u = d.moves[i]?.up; return u === undefined ? i : top(u); };
  const all = d.pieces.map((p) => { const s = spread(put(p.s, p.at, p.turn)), [, b, a] = [...p.size].sort((x, y) => x - y); return { p, lo: s.lo, hi: s.hi, area: a * b * (p.of === "rope" ? 0.1 : 1), loose: /^hung|^hang/.test(d.where ?? "") && p.of === "rope" }; });
  for (const { p, lo, hi, area } of all) { const size = [0, 1, 2].map((a) => hi[a] - lo[a]) as Vec, was = bits.get(p.name), key = p.size.map((v) => Math.round(v)).join("x"), l = alike.get(p.name) ?? new Map<string, number>(); l.set(key, (l.get(key) ?? 0) + 1); alike.set(p.name, l); if (was) { was.big += area; if (size[0] * size[1] * size[2] > was.size[0] * was.size[1] * was.size[2]) was.size = size; } else bits.set(p.name, { name: p.name, of: p.of, color: p.color ?? "", n: 1, big: area, size, ...(p.on === undefined ? {} : { group: top(p.on) }) }); }
  /** One drawn in two lumps is still one, and four legs drawn in one go are four. */ for (const b of bits.values()) b.n = Math.max(named.get(b.name) ?? 1, ...alike.get(b.name)!.values());
  const still = all.filter((x) => !x.loose), use = still.length ? still : all, at = (a: number) => Math.max(...use.map((x) => x.hi[a])) - Math.min(...use.map((x) => x.lo[a]));
  return { knobs: d.knobs, bits: [...bits.values()], place: d.where || "desk", W: (use.length ? [at(0), at(1), at(2)] : [0, 0, 0]) as Vec, sat: d.holds.some((h) => /\b(?:person|people|somebody|someone|adult|child|children|kid|rider|baby|toddler|you|sitter|man|woman)\b/i.test(h.says)) };
}
/** The same as it comes, worked out once. One that doesn't run has nothing to offer. */
export function inside(k: KnownThing): Inside { const was = had.get(k); if (was) return was; let out = NOTHING; try { out = drawnAt(k); } catch { /* Nothing in it. */ } had.set(k, out); return out; }

// ---- finding what's near ----
const EMPTY = new Set("a an the my our your his her their its some for of to with and or in on at from by as into over under that which who it is are be was make made making build building diy homemade own new old small big large little giant mini tiny great simple easy cheap quick custom personal real good best nice cool project kit version set pair piece thing things device system like looks everyday ordinary".split(" "));
const ODD: Record<string, string> = { shelves: "shelf", leaves: "leaf", knives: "knife", wolves: "wolf", feet: "foot", mice: "mouse", geese: "goose", lenses: "lens", glasses: "glasses", scissors: "scissors", pyjamas: "pyjamas", trousers: "trousers", pants: "pants", shorts: "shorts", headphones: "headphones", sunglasses: "sunglasses", goggles: "goggles" };
const one = (w: string) => ODD[w] ?? w.replace(/(ss|sh|ch|x|z)es$/, "$1").replace(/ies$/, "y").replace(/([^s'u])s$/, "$1");
const cut = (t: string) => t.toLowerCase().replace(/[’']s\b/g, "").replace(/[’']/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !/^(?:an|the|my|our|your|his|her|their|its|some)$/.test(w)), words = (t: string) => cut(t).filter((w) => !EMPTY.has(w)).map(one);
/** A name of ours, in words. When a plain word is half of it, it keeps that: a "cool box" isn't just any box, nor an "in tray" any tray. */
const nameWords = (n: string): string[] => { const w = words(n), all = cut(n); return w.length === 1 && all.length > 1 ? all.map(one) : w; };
/** British and American spellings of a word come to the same. Only for holding two names side by side. */
const SPELT: Record<string, string> = { jewellery: "jewelry", armour: "armor", colour: "color", harbour: "harbor", tyre: "tire", mould: "mold", centre: "center", fibre: "fiber", theatre: "theater", grey: "gray", aluminium: "aluminum", pyjamas: "pajamas", moustache: "mustache", plough: "plow", doughnut: "donut", sceptre: "scepter", sabre: "saber" }, spelt = (w: string) => SPELT[w] ?? w.replace(/is(e|er|ed|ing)$/, "iz$1");
/** What it is, without what it's for: "nest box for blue tits" is a nest box. The last word of that says most. */
const mainWord = (t: string, one = (l: string[]) => l) => one(words(t.toLowerCase().split(/\b(?:for|with|of|that|which|to|from|in|on|made|like)\b/)[0] || t)).at(-1) ?? "";
type Sheet = { k: KnownThing; names: { w: string[]; head: string }[]; more: Set<string> };
type Sheets = { rows: Sheet[]; /** Plain words that are part of a name, each with the word it goes in front of. */ pairs: Set<string>; rare: (w: string) => number; /** Its words, with the ones some people join and others split written one way. */ one: (w: string[]) => string[] };
const made = new WeakMap<KnownThing[], Sheets>();
/** Every name in the list cut into words, once, and how much each word tells: "box" is in fifty names and "periscope" in one. */
function sheetOf(lib: KnownThing[]): Sheets {
  const had = made.get(lib); if (had) return had; /* "Nightlight" is a night light, and a book shelf is a bookshelf. */ const all = lib.flatMap((k) => [k.name, ...k.also].map((n) => nameWords(n).map(spelt))), split = new Map(all.flatMap((l) => l.slice(1).map((b, i): [string, [string, string]] => [l[i] + b, [l[i], b]]))), whole = new Set(all.flat()), one = (l: string[]) => l.map(spelt).flatMap((w) => split.get(w) ?? [w]).reduce((o: string[], w) => { const j = `${o.at(-1) ?? ""}${w}`; return o.length && whole.has(j) && !split.has(j) ? [...o.slice(0, -1), j] : [...o, w]; }, []);
  const count = new Map<string, number>(), rows = lib.map((k): Sheet => { const names = [k.name, ...k.also].map((n) => ({ w: one(nameWords(n)), head: mainWord(n, one) })); for (const w of new Set(names.flatMap((n) => n.w))) count.set(w, (count.get(w) ?? 0) + 1); return { k, names, more: new Set([...words(k.works), ...[...k.prog.matchAll(/\bpiece\(\s*"([^"]+)"/g)].flatMap((m) => words(m[1]))]) }; });
  const pairs = new Set(all.flatMap((l) => l.slice(1).flatMap((b, i) => (EMPTY.has(l[i]) ? [`${l[i]} ${b}`] : [])))), out: Sheets = { rows, one, pairs, rare: (w: string) => Math.log(1 + lib.length / (1 + (count.get(w) ?? 0))) }; made.set(lib, out); return out;
}
export type Near = { k: KnownThing; /** How near its name is: 1 is the very same words. */ s: number };
/** The known things whose names are nearest to any of these ways of saying it, nearest first. The first way of saying it counts most. */
export function nearest(says: string[], lib: KnownThing[], n = 5): Near[] {
  const { rows, rare, one: joined, pairs } = sheetOf(lib), own = (t: string) => { const l = cut(t).map(one); return l.filter((w, i) => !EMPTY.has(w) || pairs.has(`${w} ${l[i + 1]}`)); }, asks = says.filter(Boolean).map((t, i) => ({ w: [...new Set(joined(own(t)))], head: mainWord(t, joined), g: i ? 0.9 : 1 })).filter((q) => q.w.length), all = new Set(asks.flatMap((q) => q.w));
  return rows.map(({ k, names, more }): Near => {
    let s = 0; for (const q of asks) for (const m of names) { if (!m.w.length) continue; const both = q.w.filter((w) => m.w.includes(w)); if (!both.length) continue; const v = (w: string, h: string) => rare(w) * (w === h ? 2 : 1), hit = both.reduce((t, w) => t + v(w, q.head) + v(w, m.head), 0), sum = q.w.reduce((t, w) => t + v(w, q.head), 0) + m.w.reduce((t, w) => t + v(w, m.head), 0); s = Math.max(s, (hit / sum) * q.g * (q.head === m.head ? 1 : 0.75)); }
    /* What it's made up of and how it works settle a tie, and find it when no name is shared. */ let extra = 0; for (const w of all) if (more.has(w)) extra += rare(w); return { k, s: s + 0.02 * Math.min(6, extra) };
  }).filter((r) => r.s > 0.03).sort((a, b) => b.s - a.s).reduce((l: Near[], r) => (l.length < n && !l.some((x) => same(r.k.name, x.k) || same(x.k.name, r.k)) ? [...l, r] : l), []);
}
/** The plainest things we know, for what has no name of its own, with the words that say which would do. `wired`: it has electronics in it. */
const PLAINS: [name: string, when: RegExp, wired: boolean][] = [
  ["wrist gadget", /\b(?:wrists?|watch(?:es)?|bracelets?|wristbands?)\b/, true], ["clip-on gadget", /\b(?:clip(?:s|ped)?|badges?|brooch(?:es)?|belts?|collars?|hats?|caps?|jackets?|cloth(?:es|ing)|wear(?:s|ing|able)?|worn|bikes?|bicycles?|helmets?|key ?(?:rings?|chains?))\b/, true],
  ["weatherproof sensor box", /\b(?:outside|outdoors?|gardens?|weather|rain|roof|gate|greenhouse|soil|pond|field|(?:bee)?hives?|chickens?|street|balcony)\b/, true], ["wall panel", /\b(?:walls?|doors?|hallway|light switch|thermostat)\b/, true],
  ["handheld gadget", /\b(?:hand ?-?held|in (?:your|the|one) hand|hold|carry|pocket|remote|controller|scanner|detector|tester|game|walkie)\b/, true], ["plain gadget box", /(?:)/, true], ["wall bracket", /\b(?:walls?|brackets?|hang(?:s|ing)?|hooks?|holders?|mounts?|racks?)\b/, false],
];
/** Closer than this, and it's among what was found already. */
const CLOSE = 0.6;
/** The plain ones that suit it, the likeliest first: chosen by whether there's anything electronic in theirs, and by where it's used. */
const plainOnes = (ask: string, w: Wanted, lib: KnownThing[]): KnownThing[] => { const wired = w.how === "gadget" || w.how === "machine", t = `${w.thing} ${w.works ?? ""} ${ask}`.toLowerCase(); return PLAINS.filter(([, when, on]) => on === wired && when.test(t)).flatMap(([n]) => lib.find((k) => same(n, k)) ?? []); };
/** What was found, with a plain thing or two in the last places when none of it is close: chosen by whether there's anything electronic in theirs, and by where it's used. */
export function withPlain(near: Near[], ask: string, w: Wanted, lib: KnownThing[]): Near[] {
  if (near[0]?.s >= CLOSE) return near; const wired = w.how === "gadget" || w.how === "machine", fit = plainOnes(ask, w, lib), l = [...new Set([fit[0], ...(wired ? [fit.at(-1)] : [])])].filter((k): k is KnownThing => !!k && !near.slice(0, 5).some((x) => x.k === k));
  return l.length ? [...near.slice(0, 5 - l.length), ...l.map((k) => ({ k, s: 0 }))] : near;
}
/** Whether somebody named the very thing, so there's nothing to ask. */
export function same(thing: string, k: KnownThing): boolean { const said = (l: string[]) => l.map(spelt).join(""), t = said(words(thing)), whole = said(cut(thing).map(one)); return !!t && [k.name, ...k.also].some((n) => { const w = said(nameWords(n)); return w === t || w === whole; }); }

// ---- what it's like ----
const saying = (ask: string, w: Wanted) => `Someone wants to make: "${ask.replace(/\s+/g, " ").trim().slice(0, 240)}"\nIt is: ${w.thing}.${w.works ? ` ${w.works}` : ""}`;
const LIKES: [ask: string, thing: string, works: string, like: string[]][] = [
  ["a satchel with lights for cycling home", "light-up satchel", "LEDs on the flap glow so drivers see you.", ["satchel", "messenger bag", "school bag"]],
  ["something that waters my tomatoes while I'm away", "automatic plant waterer", "A pump sends water through thin tubes.", ["bucket with a tap", "water tank", "watering can"]],
  ["a box that beeps when the freezer door is left open", "freezer alarm", "A sensor notices the warm air and a buzzer sounds.", ["kitchen timer", "smoke alarm", "small plastic box"]],
  ["a periscope for looking over the fence", "periscope", "Two mirrors in a tall box bend the light.", ["periscope", "tall box", "drainpipe"]],
  ["a cannon that shoots potatoes", "potato cannon", "Air pressure pushes a potato out of a pipe.", ["toy cannon", "drainpipe", "bazooka"]],
];
/** Three ordinary things that look the most like it: how to find a "BeagleBone audio looper" is to look for a guitar pedal. */
export const askLike = (ask: string, w: Wanted): Question => ({ id: "like", messages: [{ role: "system", content: "Name three ordinary things everybody has seen that look the most like the finished thing, the nearest first. If it is an ordinary thing itself, say that first. Plain names of one to three words. Reply with JSON." }, ...LIKES.flatMap(([ask, thing, works, like]): ChatTurn[] => [{ role: "user", content: saying(ask, { thing, works }) }, { role: "assistant", content: JSON.stringify({ like }) }]), { role: "user", content: saying(ask, w) }], schema: { type: "object", additionalProperties: false, required: ["like"], properties: { like: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", maxLength: 30 } } } } });
export const readLike = (a: Record<string, unknown>): string[] => (Array.isArray(a.like) ? a.like.map((x) => String(x).trim()).filter(Boolean).slice(0, 3) : []);

const NONE = "none of these";
/** Worked examples, two of the seven with nothing near, because that happens. Each thing comes with how it works: by names alone a 3B goes by the subject, and starts a fabric speaker from slippers. */
const PICKS: [ask: string, thing: string, works: string, list: [name: string, works: string][], answer: string][] = [
  ["a copper pipe lamp for my desk", "pipe lamp", "A bulb sits at the end of bent pipes.", [["floor lamp", "A tall post on a foot holds a shaded bulb."], ["candle holder", "A small dish with a cup in it for a candle."], ["desk lamp", "A bulb on an arm over a heavy base."], ["torch", "A tube with a bulb at one end and batteries inside."], ["garden sprinkler", "It throws water over the lawn."]], "desk lamp"],
  ["a wolf mask for the school play", "wolf mask", "It covers the face and has ears.", [["fox mask", "A shell over the face with a snout and ears."], ["bobble hat", "A knitted hat with a bobble on top."], ["glove puppet", "A cloth body with a head that fits over a hand."], ["picture frame", "Four sides round a picture."], ["lion", "A big cat with a mane."]], "fox mask"],
  ["a machine that peels garlic", "garlic peeler", "Rollers rub the skins off.", [["wall clock", "Hands turn on a round dial."], ["bar stool", "A round seat on tall legs."], ["bread knife", "A long blade with teeth and a handle."], ["kite", "The wind lifts a cloth sail on two sticks."], ["fruit bowl", "A wide round dish."]], NONE],
  ["a satchel with lights for cycling home", "light-up satchel", "LEDs on the flap glow.", [["tool belt", "Pockets on a belt hold tools."], ["lantern", "A light in a case with glass sides."], ["bicycle", "Pedals drive the back wheel through a chain."], ["messenger bag", "A wide bag with a flap and a shoulder strap."], ["tote bag", "An open bag with two handles."]], "messenger bag"],
  ["a bass amp in an old suitcase", "suitcase amp", "A speaker sits behind holes in the lid.", [["ukulele", "Four strings over a small hollow body."], ["suitcase", "A flat box with a hinged lid and a handle."], ["bookshelf", "Shelves between two sides."], ["drum", "A skin stretched over a round shell."], ["trumpet", "A long bent brass tube with a bell."]], "suitcase"],
  ["something that throws balls for my dog", "ball thrower", "A sprung arm flings a tennis ball.", [["tennis racket", "Strings in a frame on a handle."], ["dog bed", "A cushion with a raised edge."], ["dog house", "A small hut with a roof."], ["lead", "A strap with a clip and a loop."], ["football", "A round ball to kick."]], NONE],
  ["a stool with storage for the hall", "storage stool", "The seat lifts off a box.", [["three-legged stool", "A round seat on three legs."], ["blanket box", "A long box with a hinged lid."], ["coat stand", "A post with hooks at the top."], ["umbrella", "Cloth on folding ribs over a handle."], ["door mat", "A flat mat to wipe your feet on."]], "blanket box"],
];
const letter = (i: number) => String.fromCharCode(65 + i), listed = (l: [name: string, works: string][]) => [...l.map(([n, w]) => `${n}: ${w.length > 110 ? w.slice(0, 110).replace(/\s\S*$/, "") : w}`), NONE].map((t, i) => `${letter(i)}. ${t}`).join("\n");
export type Picked = { near?: KnownThing; /** How sure, up to 1. */ p: number; /** How likely it is that none of them will do. */ none: number; /** All of them, the likeliest first. */ all?: { k: KnownThing; p: number }[] };
/** What it does, after the other names it goes by. On 60 asks that took the wrong picks from 10 to 7, and the ones it should have picked and didn't from 5 to 3. */
const alsoCalled = (k: KnownThing) => (k.also.length ? `Also called ${k.also.slice(0, 2).join(" or ")}. ${k.works}` : k.works);
/** Which of these the thing could start from, or none. Asked forwards and backwards, because the order pulls. */
export async function pickNear(ask: string, w: Wanted, list: KnownThing[], model: Asked, signal?: AbortSignal): Promise<Picked> {
  if (!list.length) return { p: 0, none: 1 }; const odds = oddsOf(model), sum = new Map<string, number>(); let none = 0;
  for (const l of [list, [...list].reverse()]) {
    const marks = [...l, NONE].map((_, i) => letter(i)), got = await odds({ id: "near", marks, messages: [{ role: "system", content: "Somebody wants to make something, and there is a list of things we know how to build. Say which of them is nearest to theirs in shape and in pieces, so that theirs can start from it. If none of them looks anything like it, say so.\nAnswer with one letter only." }, ...PICKS.flatMap(([a, thing, works, names, ans]): ChatTurn[] => [{ role: "user", content: `${saying(a, { thing, works })}\n${listed(names)}` }, { role: "assistant", content: letter([...names.map((x) => x[0]), NONE].indexOf(ans)) }]), { role: "user", content: `${saying(ask, w)}\n${listed(l.map((k) => [k.name, alsoCalled(k)]))}` }] }, signal), all = marks.reduce((s, m) => s + (got[m] ?? 0), 0) || 1;
    l.forEach((k, i) => sum.set(k.id, (sum.get(k.id) ?? 0) + (got[letter(i)] ?? 0) / all / 2)); none += (got[letter(l.length)] ?? 0) / all / 2;
  }
  const all = [...list].map((k) => ({ k, p: sum.get(k.id) ?? 0 })).sort((a, b) => b.p - a.p), p = all[0].p; return { ...(p > none ? { near: all[0].k } : {}), p, none, all };
}

// ---- its sizes, in words ----
type Dir = "wide" | "deep" | "high" | "long" | "thick" | "round" | "apart";
const DIR: [Dir, RegExp][] = [["wide", /\b(?:wide|width|across|breadth|side to side|left to right)\b/], ["deep", /\b(?:deep|depth|front to back|(?:comes?|sticks?|stands?) out|out from)\b/], ["high", /\b(?:high|height|tall|up)\b/], ["long", /\b(?:long|length|end to end)\b/], ["thick", /\b(?:thick|thickness)\b/], ["round", /\b(?:across|diameter|round|big|size)\b/], ["apart", /\b(?:apart|between|spacing)\b/]];
const dirsIn = (t: string): Dir[] => DIR.filter(([, re]) => re.test(t)).map(([d]) => d), noun = (w: string) => headOf(w), list = (t: string) => t.toLowerCase().split(/[^a-z]+/).filter(Boolean);
type Kind = "count" | "angle" | "gap" | "share" | "thick" | "length";
/** One of its sizes: what sort of number it is, which way it goes, and which pieces it's about. */
export type Size = Knob & { kind: Kind; dirs: Dir[]; on: string[]; /** What it measures, in words: "how wide the bottom of the shade is" measures the bottom, and the shade. */ about: string[]; /** It's about the whole thing, or nothing in it is called that. */ whole: boolean; /** Its own words say it's about the whole thing. */ it: boolean; /** The everyday thing it's made to fit, as "how wide the phone is". */ fits?: keyof typeof KNOWN };
const ABOUT = /^(?:how (?:\w+)(?: up| out| apart)?|the \w+ (?:between|of|across|round)|across|around|round|outside diameter of|inside diameter of)\s+(?:the |each |every |one |a |an |its )?(.+?)(?:\s+(?:is|are|stands?|sits?|sticks?|runs?|comes?|reach\w*|goes|lifts?|rises?|tops?|turns?|leans?|hangs?|has|have|there)\b|,|$)/;
export function sizesOf(k: KnownThing): Size[] {
  const { knobs, bits } = inside(k), own = new Set([k.name, ...k.also].map((n) => mainWord(n))), told = knobs.filter((q) => q.says && q.value > 0 && !/_[xyz]$/.test(q.name));
  return (told.length ? told : knobs.filter((q) => q.value > 0)).map((q) => {
    const t = `${q.says} ${q.name.replace(/_/g, " ")}`.toLowerCase(), about = list(q.says.toLowerCase().match(ABOUT)?.[1] ?? "").map(noun).filter((x) => !/^(?:of|the|it|its|and)$/.test(x)), w = about.length ? [...about, ...list(q.name).map(noun)] : list(t).map(noun), on = bits.filter((b) => w.includes(headOf(b.name))).map((b) => b.name), fits = knownIn(q.says), number = /\bhow many\b|\bnumber of\b/.test(t);
    const kind: Kind = number ? "count" : /\b(?:angles?|degrees?|tilt\w*|lean\w*|slopes?|steep)\b/.test(t) ? "angle" : Math.abs(q.value) < 12 && /\b(?:gap|clearance|room (?:round|for)|play|so (?:it|they) (?:runs?|slides?|fits?|turns?))\b/.test(t) ? "gap" : /\b(?:ratio|than it's|than they're|share|times as)\b/.test(t) ? "share" : /\b(?:thick|thickness)\b/.test(t) ? "thick" : !Number.isInteger(q.value) && Math.abs(q.value) < 3 ? "share" : "length";
    return { ...q, kind, dirs: dirsIn(t), on, about, it: /\bit(?:'s| is| comes| stands| sticks)\b|\b(?:whole|overall)\b/.test(t) || w.some((x) => own.has(x)), whole: /\bit(?:'s| is| comes| stands| sticks)\b|\b(?:whole|overall)\b/.test(t) || w.some((x) => own.has(x)) || !on.length, ...(fits && KNOWN[fits].size.some((z) => q.value > 0.5 * z && q.value < 2 * z) && !own.has(headOf(KNOWN[fits].name)) && !KNOWN[fits].like.test(k.name.toLowerCase().split(/\b(?:stand|holder|rack|case|dock|mount|box)\b/)[1] ?? "") ? { fits } : {}) };
  });
}
const lengths = (l: Size[]) => l.filter((s) => s.kind === "length" || s.kind === "thick");
const near10 = (v: number) => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 2) / 2 : Math.round(v * 10) / 10);
const DRIVEN = 0.7, drives = new WeakMap<KnownThing, number>();
/** How much of the drawing hangs on its sizes, up to 1: with every length half as big again, the big numbers in it should be too, all but those of what's bought. A duck whose body has its curves written in as figures would come apart. */
export function driven(k: KnownThing): number {
  const was = drives.get(k); if (was !== undefined) return was; let all = 0, moved = 0; const F = 1.5, turns = new Set(["rotate", "mirror", "scale", "color", "for"]);
  const nums = (v: unknown): number[] => (typeof v === "number" ? [v] : Array.isArray(v) ? v.flatMap(nums) : []), walk = (a: Node[], b: Node[]) => a.forEach((x, i) => { const y = b[i]; if (x.op === "piece" && x.p.of === "bought") return; if (!y || y.op !== x.op) { all += 50; return; } if (!turns.has(x.op)) for (const [key, v] of Object.entries(x.p)) { if (/^\$|^(?:center|angle|twist|scale|slices|module|axis)$/.test(key)) continue; const p = nums(v), q = nums(y.p[key]); p.forEach((u, j) => { all += Math.abs(u); if (Math.abs((q[j] ?? 0) / u - F) < 0.15) moved += Math.abs(u); }); } walk(x.of, y.of); });
  try { walk(run(k.prog).nodes, run(k.prog, Object.fromEntries(sizesOf(k).filter((s) => s.kind === "length" || s.kind === "thick").map((s) => [s.name, s.value * F]))).nodes); } catch { all = 1; moved = 0; } const share = all > 0 ? moved / all : 0; drives.set(k, share); return share;
}

// ---- which size moves what ----
type Axis = 0 | 1 | 2;
const longest = (W: Vec, but: Axis[] = []): Axis => ([0, 1, 2] as const).filter((a) => !but.includes(a)).reduce<Axis>((a, b) => (W[b] > W[a] ? b : a), ([0, 1, 2] as const).find((a) => !but.includes(a)) ?? 0);
/** Which way a direction goes: 0 is front to back, 1 side to side and 2 up. The long way of what stands on its own feet is along the ground, and of the rest whichever is longest. */
const axis = (d: Dir[], W: Vec, stands: boolean): Axis | undefined => (d.includes("high") ? 2 : d.includes("deep") ? 0 : d.includes("wide") || d.includes("round") ? 1 : d.includes("long") ? (stands ? longest(W, [2]) : longest(W)) : undefined);
/** What's measured: the whole thing, or one of its pieces, one way across. */
type Look = (i: Inside) => number;
const overall = (a: Axis): Look => (i) => i.W[a], ofPiece = (name: string, d: Dir[]): Look => (i) => { const z = i.bits.find((b) => b.name === name)?.size ?? [0, 0, 0]; return d.includes("high") ? z[2] : d.includes("deep") ? z[0] : d.includes("wide") || d.includes("round") ? Math.max(z[0], z[1]) : d.includes("thick") ? Math.min(...z) : Math.max(...z); };
const measured = (k: KnownThing, set: Record<string, number>, see: Look): number => { try { return see(drawnAt(k, set)); } catch { return 0; } };
/** How far it grows when this size does: 1 is in step with it, 0 is not at all. */
const pull = (k: KnownThing, s: Size, set: Record<string, number>, see: Look): number => { const v = set[s.name] ?? s.value, up = s.kind === "count" ? 1 + 1 / Math.max(1, v) : 1.15, a = measured(k, set, see); return a ? (measured(k, { ...set, [s.name]: v * up }, see) / a - 1) / (up - 1) : 0; };
/** The size that moves it the most, for when none says that it does. A long row of pickets gets longer by more of them, not by wider ones. */
function mover(k: KnownThing, sizes: Size[], set: Record<string, number>, see: Look): Size | undefined {
  const l = sizes.filter((s) => (s.kind === "length" || s.kind === "thick" || (s.kind === "count" && s.value > 4)) && !s.fits && !(s.name in set)).map((s) => ({ s, e: pull(k, s, set, see) })).sort((a, b) => b.e - a.e); return (l.find((x) => x.s.kind === "count" && x.e > 0.7) ?? (l[0]?.e > 0.35 ? l[0] : undefined))?.s;
}
/** What this size has to be for it to measure that much, or null when it can't get there. */
function bring(k: KnownThing, s: Size, set: Record<string, number>, see: Look, want: number): number | null {
  let v = set[s.name] ?? s.value; if (s.kind === "count") { const n = Math.round((s.value * want) / (measured(k, { ...set, [s.name]: s.value }, see) || want)); return [-2, -1, 0, 1, 2].map((d) => Math.max(1, n + d)).map((x) => [Math.abs(measured(k, { ...set, [s.name]: x }, see) - want), x]).sort((a, b) => a[0] - b[0])[0][1]; }
  for (let i = 0; i < 6; i++) { const a = measured(k, { ...set, [s.name]: v }, see); if (!a) return null; if (Math.abs(a / want - 1) < 0.008) return v; const up = (measured(k, { ...set, [s.name]: v * 1.1 }, see) - a) / (0.1 * v); if ((up * v) / a < 0.05) return null; const to = v + (want - a) / up; v = to > 0.05 * v ? to : v / 4; } return Math.abs(measured(k, { ...set, [s.name]: v }, see) / want - 1) < 0.05 ? v : null;
}
/** Things whose width, depth and height have nothing to do with each other. A taller bookcase isn't wider; a taller teddy is. */
const FREE = /furniture|shelves|bookcase|box|chest|mirror|frame|sign|planter|garden bed|shed|greenhouse|coop|hutch|fence|gate|ladder|steps|storage|workbench|cushion|blanket|rug|stands?\b|hallway|kitchen|bathroom|watering|bags|wallet|handle/i;
/** Whether all of it goes along when it's made this many times as big one way. */
const OFF = 1.4, alongs = (k: KnownThing, r: number) => (!k.kind ? r > 1.8 || r < 0.55 : FREE.test(k.kind) ? r > 3 || r < 0.34 : r > 1.3 || r < 0.77);

// ---- what they said about it ----
const AFTER = /^[\s,-]*(?:in\s+|of\s+)?(wide|width|across|breadth|tall|high|height|deep|depth|long|length|thick|thickness|diameter|round|apart|square|cubed?)\b/, BEFORE = /\b(width|breadth|height|depth|length|thickness|diameter|wide|tall|high|deep|long|thick|(?:sticks?|comes?|stands?|reach(?:es)?) out)\b[\s:,-]*(?:(?:of|is|to be|should be|must be|at|about|around|roughly|up to|under|at most|at least|exactly|=)\s+)*$/;
/** What holds it together is the bench's own business, so nobody is told that it's missing. */
const FIXINGS = /^(?:nail|screw|bolt|nut|glue|rivet|staple|tape|solder|paint|varnish|fastener|fixing)s?$/;
const ENDS = /[,;.!?()]|\b(?:with|without|and|plus|but|for|to|so|that|which|when|where|because|on|in|at|from|of|by|as|using|if|or|made|has|have|having|under|over|is|are)\b/;
const words3 = (t: string) => (t.replace(/^[\s-]+/, "").split(ENDS)[0].match(/^(?:[a-z]+[\s-]?){1,3}/)?.[0] ?? "").trim();
/** The piece, or the size, that these words name: its last word is what it is. */
const namesOne = (t: string, bits: Bit[], sizes: Size[]): string | undefined => { const w = list(t).map(noun).reverse(); for (const x of w) { if (stuffAt(x).length) continue; const b = bits.find((q) => headOf(q.name) === x) ?? bits.find((q) => list(q.name).map(noun).includes(x)); if (b) return x; if (sizes.some((s) => list(`${s.says} ${s.name}`).map(noun).includes(x) && !DIR.some(([, re]) => re.test(x)) && !/^(?:how|it|the|is|are|of|a|an|thing|many|far|whole|out|from|round|so|each|every|one|inside|outside)$/.test(x))) return x; } return undefined; };
export type Loose = { raw: string; value: number; dirs: Dir[]; what?: string; /** How they put it, when that's shorter. */ said?: string; /** It's how big something of theirs is, so it isn't how big this is. */ theirs?: true };
const TIMES: [RegExp, (m: RegExpMatchArray) => number][] = [[/\b(?:twice|double|two times)\b(?:\s+(?:as|the))?\s*(\w+)?/, () => 2], [/\bhalf[- ](?:as|the|its)?\s*(\w+)/, () => 0.5], [/\ba (?:third|quarter) (?:bigger|larger|longer|taller|wider)\b/, () => 1.3], [/\b(\d+(?:\.\d+)?) times\b(?:\s+(?:as|the))?\s*(\w+)?/, (m) => Number(m[1])], [/\b1\s?[:/]\s?(\d+)(?:th)?\s?(?:scale)?\b/, (m) => 1 / Number(m[1])]];
const BIG: Record<string, number> = { tiny: 0.45, miniature: 0.35, mini: 0.5, small: 0.75, little: 0.75, compact: 0.8, big: 1.3, large: 1.3, bigger: 1.3, larger: 1.3, smaller: 0.75, huge: 1.8, giant: 2.5, enormous: 2.5, oversized: 1.6 }, WAY_BIG: Record<string, [Dir[], number]> = { tall: [["high"], 1.35], taller: [["high"], 1.3], low: [["high"], 0.7], lower: [["high"], 0.75], short: [["long", "high"], 0.7], shorter: [["long", "high"], 0.75], wide: [["wide"], 1.35], wider: [["wide"], 1.3], narrow: [["wide"], 0.7], narrower: [["wide"], 0.75], slim: [["wide"], 0.7], long: [["long", "wide"], 1.4], longer: [["long", "wide"], 1.3], deep: [["deep"], 1.35], deeper: [["deep"], 1.3], shallow: [["deep"], 0.65], thick: [["thick"], 1.5], thicker: [["thick"], 1.4], chunky: [["thick"], 1.5], thin: [["thick"], 0.65], thinner: [["thick"], 0.7] };
const ADJ = new RegExp(`\\b(${[...Object.keys(BIG), ...Object.keys(WAY_BIG)].join("|")})\\b`, "g");
/** Who it's for, and how much smaller or bigger that makes a chair, and a hat. */
const WHO: [RegExp, number, number][] = [[/\b(?:bab(?:y|ies)|newborns?|infants?)\b/, 0.45, 0.8], [/\b(?:toddlers?|(?:1|2|3|one|two|three)[- ]years?[- ]olds?)\b/, 0.55, 0.87], [/\b(?:4|5|6|four|five|six)[- ]years?[- ]olds?\b/, 0.65, 0.91], [/\b(?:(?:7|8|9|seven|eight|nine)[- ]years?[- ]olds?|kids?|child(?:ren)?|(?:grand)?(?:sons?|daughters?|child|kids?)|nephews?|nieces?|pupils?)\b/, 0.76, 0.94], [/\b(?:1[0-4]|ten|eleven|twelve|thirteen|fourteen)[- ]years?[- ]olds?\b/, 0.87, 0.97], [/\b(?:very |really |quite )?tall (?:person|people|man|men|woman|women|husband|wife|friend|adult|dad|mum|guy)\b|\b(?:i'm|i am|he's|he is|she's|she is|we're) (?:very |really |quite |so )?tall\b/, 1.08, 1.03]], SAT = /\b(?:chair|stool|table|desk|bench|bed|sofa|armchair|easel|work ?bench|kitchen|swing|scooter|bike|kart|sledge|sled|steps?|ladder|lectern|broom|rake|spade|shovel|guitar)\b/;
/** Colours in words. The five that are things too only count after "in". */
const TINTS: Record<string, string> = { ...Object.fromEntries(SWATCHES.map(([n, c]) => [n.toLowerCase(), c])), ...COLORS, gray: COLORS.grey, cream: "#ece5cf", beige: "#d8c294", gold: "#c9a24b", golden: "#c9a24b", silver: "#c4c6c8", turquoise: "#1f8f8a", violet: "#6c42b5", maroon: "#7d2233" }, TINT = new RegExp(`(?:\\b(dark|deep|light|pale)[ -])?\\b(${Object.keys(TINTS).join("|")})\\b|(#[0-9a-f]{6})\\b`, "g");
const shaded = (c: string, k: number) => `#${[1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(k < 1 ? v * k : 255 - (255 - v) / k).toString(16).padStart(2, "0"); }).join("")}`;
const FAMILY: string[][] = [["wood", "plywood", "hardwood", "bamboo", "cork"], ["cardboard", "card", "paper", "papier-mâché"], ["steel", "aluminium", "copper", "brass"], ["printed plastic", "PVC pipe"], ["cloth", "felt", "leather"], ["clay", "brick", "concrete", "stone", "plaster"], ["glass", "mirror", "clear plastic"], ["foam", "rubber"], ["rope"], ["wax"]], kin = (of: string) => FAMILY.findIndex((f) => f.includes(of));
/** What most of it is made of, by how much of it there is to see, and those pieces: what "out of steel" is about. */
export function mainly(bits: Bit[]): Bit[] { const n = new Map<number, number>(); bits.forEach((b, i) => { const f = kin(b.of); if (f >= 0) n.set(f, (n.get(f) ?? 0) + b.big * (i ? 1 : 1.5)); }); const top = [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; return top === undefined ? [] : bits.filter((b) => kin(b.of) === top); }
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (c: string) => /^#[0-9a-f]{6}$/.test(c);
/** The same paint, near enough: a lighter or a darker shade counts, and another colour doesn't. */
const alike = (a: string, b: string): boolean => { const p = rgb(a), q = rgb(b); if (Math.hypot(...p.map((v, i) => v - q[i])) < 75) return true; const hsv = (c: number[]) => { const m = Math.max(...c), d = m - Math.min(...c), h = !d ? 0 : m === c[0] ? ((c[1] - c[2]) / d) * 60 : m === c[1] ? 120 + ((c[2] - c[0]) / d) * 60 : 240 + ((c[0] - c[1]) / d) * 60; return [(h + 360) % 360, m ? d / m : 0, m / 255]; }, [h, s, v] = hsv(p), [h2, s2, v2] = hsv(q), turn = Math.min(Math.abs(h - h2), 360 - Math.abs(h - h2)); return Math.abs(v - v2) < 0.32 && ((s < 0.25 && s2 < 0.25) || (turn < 22 && Math.abs(s - s2) < 0.35)); };
/** The pieces that give it its colour: the biggest one, and those in the same paint. An eye or a wheel in another colour stays as it is. */
const body = (bits: Bit[]): Bit[] => { const m = mainly(bits).filter((b) => hex(b.color)), l = m.length ? m : bits.filter((b) => hex(b.color)), face = (b: Bit) => { const z = [...b.size].sort((x, y) => y - x); return z[0] * z[1]; }, first = [...l].sort((a, b) => face(b) - face(a))[0]; return first ? l.filter((b) => alike(b.color, first.color)) : []; };
export type Read = Omit<Theirs, "from" | "name" | "says"> & { /** Numbers code couldn't place. */ loose: Loose[]; /** What was changed, a few words each. */ did: string[] };
/** So much bigger all over: thin things don't get as much thicker, and how many there are, how steep it is and what it has to fit stay as they are. */
const grow = (k: KnownThing, l: Size[], f: number, set: Record<string, number>, whole: { by: number }, only?: Dir[]) => { if (!only && driven(k) < DRIVEN) { whole.by *= f; return; } for (const s of l) if (!(s.name in set) && !s.fits && (s.kind === "length" || (s.kind === "thick" && !only)) && (!only || s.dirs.some((d) => only.includes(d)))) set[s.name] = near10(s.kind === "thick" ? s.value * Math.sqrt(f) : s.value * f); };
/** A comma between two words for the same thing: "bigger, red wheels". */
const LISTED = new RegExp(`\\b(${[...Object.keys(BIG), ...Object.keys(WAY_BIG), ...Object.keys(TINTS), "wooden", "round", "square"].join("|")}),\\s+(?=[a-z])`, "gi"), PLAIN = /^(?:wood|wooden|timber|metal|fabric|cloth|plastic|paper|card|(?:lolly|popsicle) sticks?)$/;
/** Everything about it that's in their own words. No model is asked. */
export function readFor(ask: string, w: Wanted, k: KnownThing): Read {
  const { bits, place, W, sat } = inside(k), sizes = sizesOf(k), /* What every number is about. Figures with no unit get the one that makes sense for a thing this big. */ plain = plainly(ask, said(ask, [w.thing, k.name, ...k.also]), { wide: W[1], deep: W[0], tall: W[2] }), t = ` ${plain.text.toLowerCase().replace(/\s+/g, " ").trim()} `.replace(LISTED, "$1 "), own = new Set([w.thing, k.name, ...k.also].map((n) => mainWord(n))), set: Record<string, number> = {}, of: Record<string, string> = {}, color: Record<string, string> = {}, out: string[] = [], more: string[] = [], loose: Loose[] = [], did: string[] = [], heard: string[] = [], whole_ = { by: 1 };
  const give = (s: Size, v: number, raw: string) => { set[s.name] = s.kind === "count" ? Math.max(0, Math.round(v)) : near10(v); if (raw) did.push(`${raw}: ${s.says || s.name}`); }, say = (n: string) => bits.filter((b) => headOf(b.name) === n || list(b.name).map(noun).includes(n));
  /** What the whole thing should measure: which way, how much, and the size that sees to it, if there's one. `means`: that size says something of its own, as the height of a seat does, and theirs is that. */ const aims: { s?: Size; a: Axis; want: number; means?: true }[] = [], stands = /floor|outside|desk|ground/.test(place) && sizes.some((s) => s.dirs.includes("high") && s.kind === "length"), worn = place === "body";
  const wholeWay = (d: Dir[], want: number, raw: string, twin = false): boolean => {
    if (d.includes("thick")) { const s = sizes.filter((x) => x.kind === "thick" && !(x.name in set)).sort((x, y) => Number(y.whole) - Number(x.whole) || y.value - x.value)[0]; if (s) give(s, want, raw); return !!s; }
    const front = axis(d, W, stands) ?? longest(W, aims.map((x) => x.a)), open = sizes.filter((s) => s.kind === "length" && !s.fits && !(s.name in set)),
      /* A duck is drawn from the side, so what its drawing calls wide goes from the front to the back. Its own word counts, if that's the only size with that name. */ mine = d.includes("wide") || d.includes("deep") ? open.filter((s) => s.dirs.some((x) => d.includes(x))) : [], side = mine.length === 1 && W[front] && pull(k, mine[0], set, overall(front)) < 0.1 ? ([0, 1] as const).find((x) => x !== front && pull(k, mine[0], set, overall(x)) > 0.4) : undefined, a = side ?? front, goes = (s: Size) => (d.length ? s.dirs.some((x) => d.includes(x)) : axis(s.dirs, W, stands) === a), far = (s: Size) => W[a] / s.value;
    /* One that says it's about the whole, if the whole isn't far bigger still. Then one that measures about as much as the whole and moves it. Then, for what can grow one way by itself, whatever moves it most. */ const told = side !== undefined ? mine[0] : open.filter((s) => s.it && goes(s) && (!W[a] || (far(s) < 3 && far(s) > 0.6))).sort((x, y) => y.value - x.value)[0], like = told || !W[a] ? undefined : open.filter((s) => goes(s) && far(s) < 1.35 && far(s) > 0.75 && pull(k, s, set, overall(a)) > 0.6).sort((x, y) => Math.abs(Math.log(far(x))) - Math.abs(Math.log(far(y))))[0], s = told ?? like ?? (W[a] && (!k.kind || FREE.test(k.kind)) ? mover(k, sizes, set, overall(a)) : undefined);
    if (!s) { if (!W[a] || (!d.length && worn)) return false; aims.push({ a, want }); did.push(raw); return true; } give(s, s.kind === "count" ? s.value : want, told || like ? raw : ""); if (!told && !like) did.push(raw); if (W[a]) aims.push({ s, a, want, ...((told && far(s) > OFF) || /\b(?:inside|room|seat|between)\b/.test(s.says) ? { means: true as const } : {}) });
    /* A round pot, or a square cushion, keeps its two sides the same. */ if (twin && s.kind !== "count") for (const o of open) if (o !== s && !(o.name in set) && o.value === s.value) { const b = axis(o.dirs, W, stands); give(o, want, ""); if (b !== undefined && b !== a && W[b]) aims.push({ s: o, a: b, want }); } return true;
  };
  /** How plainly a size is about the piece, or the word, they named. */ const rank = (s: Size, n: string) => (list(s.name).some((x) => noun(x) === n || (x.length > 3 && n.startsWith(x))) ? 3 : s.about.includes(n) ? 2 : list(s.says).map(noun).includes(n) ? 1 : 0);
  const sizesFor = (n: string, d: Dir[], piece: boolean) => { const c = lengths(sizes).map((s) => ({ s, r: rank(s, n) })).filter((x) => x.r > (piece ? 1 : 0) && !(x.s.name in set) && (d.length ? x.s.dirs.some((q) => d.includes(q)) : x.s.kind === "length" || !piece)), top = Math.max(0, ...c.map((x) => x.r)); return c.filter((x) => x.r === top).map((x) => x.s).sort((x, y) => y.value - x.value); };
  /** One piece of it this big: by the size that says so, or else by whichever size turns out to move it. */ const partWay = (n: string, d: Dir[], want: number | ((now: number) => number), raw: string): boolean => {
    const piece = say(n)[0], s = sizesFor(n, d, !!piece)[0]; if (s) { give(s, typeof want === "number" ? want : want(s.value), raw); return true; } if (!piece) return false;
    const see = ofPiece(piece.name, d), to = typeof want === "number" ? want : want(measured(k, set, see)), m = mover(k, sizes, set, see), v = m && bring(k, m, set, see, to); if (!m || !v) return false; give(m, v, raw); return true;
  };
  // Three numbers in a row are how wide, how deep and how high. Two are how wide, and then how deep for what stands on the ground or how high for the rest.
  let rest = t; const by = t.match(/(\d+(?:\.\d+)?)\s*(mm|cm|m|inch(?:es)?|in|ft|feet|foot|")?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|inch(?:es)?|in|ft|feet|foot|")?(?:\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|inch(?:es)?|in|ft|feet|foot|")?)?(?![a-z])/);
  const row = by && plain.list.find((x) => x.dim === "length" && x.dirs.length && Math.abs(x.value - Number(by[1]) * ({ mm: 1, cm: 10, m: 1000, ft: 304.8, fe: 304.8, fo: 304.8, '"': 25.4, in: 25.4 }[(by[2] ?? by[4] ?? by[6] ?? "mm").slice(0, 2)] ?? 1)) < 0.5);
  if (by && row?.role === "part") rest = t.replace(by[0], " ");
  else if (by && (row || !plain.list.some((x) => x.role === "stuff" || x.dim === "count"))) {
    const UNIT: Record<string, number> = { mm: 1, cm: 10, m: 1000, in: 25.4, inch: 25.4, inches: 25.4, '"': 25.4, ft: 304.8, feet: 304.8, foot: 304.8 }, last = UNIT[by[6] ?? by[4] ?? by[2] ?? "mm"], v = [[by[1], by[2]], [by[3], by[4]], [by[5], by[6]]].flatMap(([n, u]) => (n ? [Number(n) * (u ? UNIT[u] : last)] : [])), deep = pickSize(sizes, ["deep"]), ways: Dir[][] = v.length > 2 ? [["wide"], ["deep"], ["high"]] : [["wide"], stands && deep ? ["deep"] : pickSize(sizes, ["high"]) ? ["high"] : ["deep"]];
    /* "For a 50 x 70 cm print" is how big the print is, not the frame. */ const next = words3(t.slice(by.index! + by[0].length)), held = row?.role === "theirs" || (/\bfor (?:an?|my|the|some|one|\d+)?\s*$/.test(t.slice(0, by.index)) && next && !own.has(headOf(next)));
    /* A size that says "how wide it is" is never for something of theirs: the box isn't as wide as one card. */ let put = 0; v.forEach((x, i) => { const raw = i ? "" : by[0].trim(); if (held) { const s = pickSize(sizes.filter((q) => !(q.name in set) && !q.it), i ? ways[i] : ["wide", "long", "round"]); if (s) { give(s, x, raw); put++; } } else { wholeWay(ways[i], x, raw); put++; } }); rest = t.replace(by[0], " "); if (row) { if (put) heard.push(row.raw); else loose.push({ raw: row.raw, value: v[0], dirs: [], theirs: true, said: row.raw }); }
  }
  // Each amount, which way it goes and what it's about.
  const people = /^(?:year|person|people|hour|day|week|month|time|side|part|corner|of|kid|child(?:ren)?|adult|friend|guest|toddler|bab(?:y|ie)|boy|girl|son|daughter|rider|passenger|player|user|seater)s?$/, bitsAt = (s: Record<string, number>, n: string) => { try { return drawnAt(k, s).bits.find((b) => b.name === n)?.n ?? 0; } catch { return 0; } };
  const open = [...plain.list], state = () => JSON.stringify([set, aims.length, whole_.by]); for (const a of amounts(rest)) {
    const at = rest.indexOf(a.raw.toLowerCase()), before = rest.slice(0, Math.max(0, at)), after = rest.slice(at + a.raw.length); if (at < 0) continue;
    const i = open.findIndex((x) => Math.abs(x.value - a.value) < 0.01 * Math.max(1, a.value) && (x.dim === a.dim || a.dim === "count")), x = i < 0 ? undefined : open.splice(i, 1)[0], had = state(), kept = loose.length; take(a, at, before, after, x); if (x && state() !== had) heard.push(x.raw); for (const l of loose.slice(kept)) if (x) l.said = x.raw;
  }
  function take(a: ReturnType<typeof amounts>[number], at: number, before: string, after: string, x: Said | undefined): void {
    if (x && (x.role === "idle" || x.role === "hour")) return;
    if (a.dim === "count") {
      const n = headOf(a.noun.split(" ")[0]), h = [n, headOf(a.noun)], s = sizes.filter((q) => q.kind === "count"), hit = s.find((q) => h.some((x) => rank(q, x) > 0)), b = h.flatMap(say)[0];
      /** The number that gives as many of that piece as they said: twenty-four pieces of a puzzle are six rows of four. */ const gives = (q: Size): number | undefined => { if (!b || bitsAt({ ...set, [q.name]: a.value }, b.name) === a.value) return a.value; for (let i = 1; i <= Math.min(30, a.value); i++) if (bitsAt({ ...set, [q.name]: i }, b.name) === a.value) return i; return undefined; };
      if (hit) { give(hit, gives(hit) ?? a.value, a.raw); return; } if (people.test(n)) return; if (b && b.n === a.value) return; const other = b && s.map((q) => [q, gives(q)] as const).find(([, v]) => v !== undefined); if (other) { give(other[0], other[1]!, a.raw); return; }
      if (s.length) loose.push({ raw: a.raw, value: a.value, dirs: [], what: a.noun }); else if (b || !own.has(n)) more.push(`${a.value} ${a.noun}`); return;
    }
    if (a.dim === "angle") { const s = sizes.filter((q) => q.kind === "angle"); if (s.length === 1) give(s[0], a.value, a.raw); else if (s.length) loose.push({ raw: a.raw, value: a.value, dirs: [] }); return; }
    if (a.dim === "volume") { const r = pickSize(sizes, ["round", "wide"]), h = pickSize(sizes, ["high"]), d = pickSize(sizes, ["deep"]); if (r && h && r !== h) { const f = Math.cbrt(a.value / ((r.dirs.includes("round") && !d ? (Math.PI / 4) * r.value ** 2 : r.value * (d?.value ?? r.value)) * h.value * 0.00085)); if (f > 0.1 && f < 12) { for (const s of [r, h, ...(d ? [d] : [])]) set[s.name] = near10(s.value * f); did.push(`${a.raw}: how much it holds`); } } return; }
    if (a.dim !== "length" || a.goes === "yes") return;
    const da = after.match(AFTER), db = da ? null : before.match(BEFORE), way = da?.[1] ?? db?.[1] ?? "", dirs = dirsIn(way), raw = `${a.raw}${da ? da[0] : ""}`.trim(), next = words3(after.slice(da?.[0].length ?? 0)), chunk = before.slice(0, db?.index).split(/[,;.]|\b(?:with|and|plus|but|has|have)\b/).at(-1) ?? "", n = namesOne(next, bits, sizes), m = own.has(headOf(next)) ? undefined : namesOne(chunk.split(/\s+/).slice(-6).join(" "), bits, sizes);
    /* After the number a piece is a piece, even when it's what the thing is named after: "10 mm beads". */ const what = n && (!own.has(n) || say(n).length) ? n : !n && m && !own.has(m) ? m : undefined;
    const here = dirs.length ? dirs : (x?.dirs ?? []).flatMap((d) => dirsIn(d)); if (x?.role === "stuff") { if (what) partWay(what, ["thick"], a.value, raw); else wholeWay(["thick"], a.value, raw); return; }
    /* The room it has, or what it has to clear. When the usual one does that already there's nothing to change. */ if ((x?.role === "room" && !x.fills) || x?.role === "over") { const c = axis(here, W, stands), v = c === undefined ? 0 : W[c]; if (v && (x.role === "room" ? v <= a.value : v >= a.value)) return; wholeWay(here, a.value, raw); return; }
    if (x?.role === "theirs" && !what) { const s = pickSize(sizes.filter((q) => q.fits && !(q.name in set)).map((q) => ({ ...q, fits: undefined })), here); if (s) give(s, a.value, raw); else loose.push({ raw, value: a.value, dirs, theirs: true }); return; }
    if (x && (x.role === "person" || x.of === "folded")) return;
    if (/\b(?:screen|monitor|display|drill|wire|nozzle|cable|strip|tape)$/.test(next) && !what) return;
    if (!(what ? partWay(what, dirs, a.value, raw) : wholeWay(dirs, a.value, raw, /^(?:across|diameter|round|square|cube)/.test(way)))) loose.push({ raw, value: a.value, dirs, ...(what ? { what } : {}) });
  }
  // As big as they said, all the way round: some things keep their shape and some don't. Whatever a size says of itself, what comes out is measured, and it's their number that has to come out.
  const now = (a: Axis) => measured(k, set, overall(a)) * whole_.by, there = (a: Axis, want: number) => Math.abs(now(a) / want - 1) < 0.03, allOf = (a: Axis, want: number): void => { const was = { ...set }, by = whole_.by; if (driven(k) >= DRIVEN) { let f = want / (now(a) || want); for (let i = 0; i < 5; i++) { for (const n of Object.keys(set)) delete set[n]; Object.assign(set, was); grow(k, sizes, f, set, whole_); if (there(a, want)) return; f *= want / (now(a) || want); } for (const n of Object.keys(set)) delete set[n]; Object.assign(set, was); whole_.by = by; } whole_.by *= want / (now(a) || want); };
  const one = aims.length === 1 ? aims[0] : undefined; if (one && alongs(k, one.means ? one.want / one.s!.value : one.want / W[one.a])) { if (one.s) delete set[one.s.name]; allOf(one.a, one.means ? W[one.a] * (one.want / one.s!.value) : one.want); }
  else for (const last of [false, true]) for (const { s, a, want, means } of aims) {
    if (means || there(a, want)) continue; let ok = false; const tries = [...(s ? [s] : []), ...(!k.kind || FREE.test(k.kind) ? sizes.filter((x) => x !== s && (x.kind === "length" || (x.kind === "count" && x.value > 4)) && !x.fits && !(x.name in set)).map((x) => ({ x, e: pull(k, x, set, overall(a)) })).filter((x) => x.e > 0.35).sort((x, y) => y.e - x.e).slice(0, 3).map((x) => x.x) : [])];
    for (const x of tries) { const was = set[x.name], v = bring(k, x, set, overall(a), want / whole_.by); if (v !== null && v > 0.3 * x.value && v < 3.4 * x.value) { set[x.name] = x.kind === "count" ? v : near10(v); if (there(a, want) || (x.kind === "count" && Math.abs(now(a) / want - 1) < 0.12)) { if (s && x !== s) delete set[s.name]; ok = true; break; } } if (x === s || was === undefined) delete set[x.name]; else set[x.name] = was; }
    /* No size of its own does it, so all of it gets bigger. */ if (!ok && !last) allOf(a, want);
  }
  // "Twice as big", "a small one", "for my five-year-old".
  const known = ` ${[k.name, ...k.also].join(" ").toLowerCase()} `; if (!aims.length && whole_.by === 1 && !Object.keys(set).some((n) => sizes.find((s) => s.name === n)?.kind === "length")) {
    const times = TIMES.flatMap(([re, by_]) => { const m = t.match(re); return m ? [{ f: by_(m), d: dirsIn(m[m.length - 1] ?? "").filter((d) => d !== "round"), raw: m[0].trim() }] : []; })[0];
    if (times) { grow(k, sizes, times.f, set, whole_, times.d.length ? times.d : undefined); did.push(times.raw); }
    const who = (worn || sat || SAT.test(known)) && WHO.find(([re]) => re.test(t)); if (who) { grow(k, sizes, worn ? who[2] : who[1], set, whole_, who[1] > 1 ? ["high"] : undefined); did.push(`for ${t.match(who[0])![0].trim()}`); }
  }
  for (const m of t.matchAll(ADJ)) {
    const adj = m[1], next = words3(t.slice(m.index + m[0].length)), v = (adj in BIG ? BIG[adj] : WAY_BIG[adj]) as number | [Dir[], number]; if (known.includes(` ${adj} `) || /\b(?:how|as|too|not|than|cm|mm|m|inch|inches|ft|feet) $/.test(t.slice(0, m.index))) continue;
    const what = next ? namesOne(next, bits, sizes) : undefined, piece = what && !own.has(what) ? what : undefined, mine = piece ? lengths(sizes).filter((s) => rank(s, piece) > 1) : []; if (piece && !mine.length) { if (!partWay(piece, typeof v === "number" ? [] : v[0].slice(0, 1), (now) => now * (typeof v === "number" ? v : v[1]), `${adj} ${next}`)) more.push(`${adj} ${next}`); continue; }
    if (!piece && next && !list(next).some((x) => own.has(noun(x)))) continue; if (!piece && Object.keys(set).length && typeof v === "number") continue; const dirs = typeof v === "number" ? undefined : v[0].filter((d) => (piece ? mine : sizes).some((s) => s.kind !== "count" && s.dirs.includes(d))).slice(0, 1), f = typeof v === "number" ? v : v[1]; let did_ = false;
    // One piece of it: the size that goes that way, or the only one there is.
    if (piece) { const l = dirs?.length ? mine.filter((s) => s.dirs.includes(dirs[0])) : mine.filter((s) => s.kind === "length"); for (const s of l.length ? l : mine.slice(0, 1)) if (!(s.name in set)) { set[s.name] = near10(s.value * f); did_ = true; } }
    else if (!dirs) { grow(k, sizes, f, set, whole_); did_ = true; } else if (dirs.length) { const l = dirs[0] === "thick" ? sizes.filter((s) => s.kind === "thick") : [pickSize(sizes, dirs)]; for (const s of l) if (s && !(s.name in set)) { set[s.name] = near10(s.value * f); did_ = true; } }
    if (did_) did.push(`${adj}${piece ? ` ${next}` : ""}`);
  }
  // Made to fit something else than ours does.
  const theirs = knownIn(t); if (theirs) for (const s of sizes) if (s.fits && s.fits !== theirs && !(s.name in set) && s.kind !== "count") { const z = KNOWN[theirs].size, d = s.dirs; set[s.name] = near10(d.includes("thick") ? Math.min(...z) : d.includes("wide") || d.includes("round") ? z[0] : d.includes("deep") ? z[1] : d.includes("high") ? z[2] : Math.max(...z)); if (!did.some((x) => x.startsWith("fits"))) did.push(`fits ${/^[aeiou]/i.test(KNOWN[theirs].name) ? "an" : "a"} ${KNOWN[theirs].name.toLowerCase()}`); }
  // What it's made of, and its colours: of the piece they name, or of all that's mostly the same.
  const about = (from: number, to: number, paint = false): Bit[] | "all" | null => {
    const next = words3(t.slice(to)), last = next ? headOf(next) : "", first = list(next)[0], hit = last ? say(last).filter((b) => !(paint && own.has(last) && /glass|mirror|clear/.test(b.of))) : []; if (hit.length) return hit; if (last && own.has(last)) return "all";
    const n = next && namesOne(next, bits, []); if (n && !own.has(n)) return say(n); const back = t.slice(0, from).match(/((?:[a-z-]+ ){1,3})(?:(?:is|are|in|of|out of|made of|made from|made out of|painted|coloured|colored|all|from) ){1,3}$/)?.[1], m = back && namesOne(back, bits, []); if (m && !own.has(m)) return say(m);
    return !next || !first || own.has(headOf(first)) || list(next).some((x) => own.has(noun(x))) || back !== undefined ? "all" : null;
  };
  for (const m of stuffAt(t)) { const on = about(m.from, m.to), l = on === "all" || on === null ? mainly(bits) : on; if (on === null && m.sure < 1.2) continue; const said = t.slice(m.from, m.to), loosely = (b: Bit) => (PLAIN.test(said) && kin(b.of) === kin(m.of)) || (m.of === "rope" && kin(b.of) === kin("cloth")); for (const b of l) if (b.of !== m.of && b.of !== "bought" && !loosely(b) && !(on === "all" && of[b.name])) of[b.name] = m.of; if (l.some((b) => of[b.name] === m.of)) did.push(on === "all" || on === null ? m.of : `${m.of} ${l[0].name}`); }
  let whole = 0; for (const m of t.matchAll(TINT)) {
    const word = m[2] ?? m[3], c0 = m[3] ?? TINTS[word], c = m[1] ? shaded(c0, /dark|deep/.test(m[1]) ? 0.62 : 1.7) : c0, to = m.index + m[0].length, on = about(m.index, to, true); if (known.includes(` ${word} `) || (/^(?:bone|sand|sky|lime|olive)$/.test(word) && !/\bin (?:\w+ )?$/.test(t.slice(0, m.index)))) continue; const next = t.slice(to); const free = /^(?:\s*(?:$|[,.;!?)]))|^\s+(?:and|with|or|all|please|ones?|paint|colou?r)\b/.test(next); if (on === null && !free) continue;
    if (on !== "all" && on !== null) { for (const b of on) color[b.name] = c; if (on.length) did.push(`${m[0]} ${on[0].name}`); continue; } const main = body(bits), l = whole ? bits.filter((b) => !main.includes(b) && b.of !== "bought" && kin(b.of) >= 0).slice(0, 2) : main; if (l.length) { for (const b of l) color[b.name] ??= c; did.push(m[0]); } whole++;
  }
  // What they don't want, and what they do that isn't there.
  for (const m of t.matchAll(/\b(?:without|no|not? any|minus|leave out|skip)\s+(?:an?\s+|any\s+|the\s+)?([a-z-]+(?: [a-z-]+)?)/g)) { const b = [headOf(m[1]), headOf(m[1].split(" ")[0])].flatMap(say).filter((x) => x !== bits[0]); for (const x of b) if (!out.includes(x.name)) out.push(x.name); if (b.length) did.push(m[0].trim()); }
  for (const g of new Set(bits.flatMap((b) => (b.group === undefined ? [] : [b.group])))) { const l = bits.filter((b) => b.group === g), gone = l.filter((b) => out.includes(b.name)); if (gone.length * 3 >= l.length * 2) for (const b of l) if (!out.includes(b.name)) out.push(b.name); }
  for (const n of out) { delete of[n]; delete color[n]; }
  for (const f of features(ask.replace(LISTED, "$1 "))) { const h = headOf(f.name), there = say(h); if (people.test(h) || FIXINGS.test(h)) continue; if (/^(?:mm|cm|m|inch(?:es)?|in|ft|foot|feet|kg|g|ml|l|lit(?:re|er)s?|v|volts?|w|watts?)\b/.test(f.name)) continue; if (!h || own.has(h) || out.some((o) => headOf(o) === h) || there.length || sizes.some((s) => list(s.says).map(noun).includes(h)) || TINTS[h] || dirsIn(f.name).length || /\d/.test(f.name)) { if (there.length && f.n && f.n !== there[0].n && !sizes.some((s) => s.kind === "count" && list(s.says).map(noun).includes(h)) && !loose.some((l) => l.what && headOf(l.what) === h) && !more.some((x) => headOf(x) === h)) loose.push({ raw: `${f.n} ${f.name}`, value: f.n, dirs: [], what: f.name }); continue; } const phrase = `${f.n && f.n > 1 ? `${f.n} ` : ""}${f.name}`; if (!more.some((x) => headOf(x) === h)) more.push(phrase); }
  return { set, ...(Object.keys(of).length ? { of } : {}), ...(Object.keys(color).length ? { color } : {}), ...(out.length ? { out } : {}), ...(more.length ? { more } : {}), ...(whole_.by !== 1 ? { by: Math.round(whole_.by * 1000) / 1000 } : {}), ...(heard.length ? { heard: [...new Set(heard)] } : {}), ...(plain.unit ? { unit: plain.unit } : {}), loose, did };
}
/** The size that goes this way for the whole of it: one that says so first, and then the biggest. */
function pickSize(l: Size[], dirs: Dir[]): Size | undefined { for (const d of dirs) { const c = l.filter((s) => s.kind === "length" && s.dirs.includes(d) && !s.fits); if (c.length) return c.sort((a, b) => Number(b.whole) - Number(a.whole) || b.value - a.value)[0]; } return undefined; }

// ---- what theirs has of it ----
const HAS: [ask: string, thing: string, works: string, from: string, part: string, has: boolean][] = [
  ["a satchel with lights for cycling home", "light-up satchel", "LEDs on the flap glow so drivers see you.", "messenger bag", "shoulder strap", true],
  ["a stool with storage for the hall", "storage stool", "The seat lifts off a box.", "step stool", "lower step", false],
  ["a box that beeps when the freezer door is left open", "freezer alarm", "A sensor notices the warm air and a buzzer sounds.", "kitchen timer", "body", true],
  ["a wolf mask for the school play", "wolf mask", "It covers the face and has ears.", "clown mask", "red nose", false],
  ["a machine to dry apple slices", "food dryer", "A fan blows warm air over trays.", "hair dryer", "fan", true],
  ["a copper pipe lamp for my desk", "pipe lamp", "A bulb sits at the end of bent pipes.", "lava lamp", "wax", false],
];
const an = (t: string) => (/^(?:the|some|a|an) /i.test(t) || /[^su]s$/i.test(t) ? t.toLowerCase() : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t.toLowerCase()}`);
/** How likely it is that theirs has this piece of the thing it starts from too, up to 1. Asked without what it starts from, a fan's "blade" is taken for a knife's; asked with it, it's too kind. So a piece only goes when both say no. */
export async function has(ask: string, w: Wanted, part: string, from: string, model: Asked, signal?: AbortSignal): Promise<number> {
  const q = (a: string, x: Wanted, f: string, p: string) => (from ? `${saying(a, x)}\n${an(f).replace(/^./, (c) => c.toUpperCase())} has ${an(p)}. Does theirs have one too?` : `${saying(a, x)}\nDoes it have ${an(p)}?`), got = await oddsOf(model)({ id: "has", marks: ["yes", "no"], messages: [{ role: "system", content: from ? "Somebody wants to make something, and we start from a thing we know how to build. Say whether theirs has a certain piece of it too, or something that does the same job. Answer yes or no." : "You know what things are made up of. Say whether the finished thing has a certain piece. Answer yes or no." }, ...HAS.flatMap(([a, thing, works, f, p, y]): ChatTurn[] => [{ role: "user", content: q(a, { thing, works }, f, p) }, { role: "assistant", content: y ? "yes" : "no" }]), { role: "user", content: q(ask, w, from, part) }] }, signal); return (got.yes ?? 0) / ((got.yes ?? 0) + (got.no ?? 0) || 1);
}
/** Turning one thing into another: what theirs has that ours hasn't. A lot, a little and nothing. */
const TURNS: [ask: string, thing: string, works: string, from: string, has: string[], put: string[]][] = [
  ["a satchel with lights for cycling home", "light-up satchel", "LEDs on the flap glow so drivers see you.", "messenger bag", ["bag body", "flap", "shoulder strap", "laptop sleeve", "buckle"], ["LED strip", "battery pack", "switch"]],
  ["a plain pine bookcase for the spare room", "bookcase", "Shelves between two sides hold books.", "small bookcase", ["sides", "shelves", "top", "back panel"], []],
  ["a wolf mask for the school play", "wolf mask", "It covers the face and has ears.", "clown mask", ["mask shell", "eye holes", "red nose", "curly hair", "elastic strap"], ["ears", "snout", "fangs"]],
  ["a box that beeps when the freezer door is left open", "freezer alarm", "A sensor notices the warm air and a buzzer sounds.", "kitchen timer", ["body", "dial", "bell", "feet"], ["temperature sensor", "buzzer", "battery"]],
  ["a stool with storage for the hall", "storage stool", "The seat lifts off a box.", "step stool", ["legs", "seat", "lower step"], ["box", "hinges"]],
];
/** What theirs has that the thing it starts from hasn't, in a few names. */
export const askMore = (ask: string, w: Wanted, from: string, has: string[]): Question => { const says = (a: string, x: Wanted, f: string, h: string[]) => `${saying(a, x)}\nWe start from: ${f}. It has: ${h.join(", ")}.`; return { id: "more", messages: [{ role: "system", content: "Somebody wants to make something, and we start from a thing we know how to build. Say which pieces theirs has and ours hasn't, the ones that make it what it is, five at most. Often there are none. Plain names of one to three words for what each one is. Only pieces of the finished thing. No tools, screws, glue or paint. Reply with JSON." }, ...TURNS.flatMap(([a, thing, works, f, h, put]): ChatTurn[] => [{ role: "user", content: says(a, { thing, works }, f, h) }, { role: "assistant", content: JSON.stringify({ put }) }]), { role: "user", content: says(ask, w, from, has) }], schema: { type: "object", additionalProperties: false, required: ["put"], properties: { put: { type: "array", maxItems: 5, items: { type: "string", maxLength: 32 } } } } }; };
/** Of those, the ones their own words or how it works really speak of. A small model always adds a few more: on 35 things, 59 of the 98 it named were its own invention. */
export function readMore(a: Record<string, unknown>, ask: string, w: Wanted, k: KnownThing): string[] {
  const said = new Set(list(`${ask} ${w.thing} ${w.works ?? ""}`).map(noun)), own = new Set([w.thing, k.name, ...k.also].map((n) => mainWord(n))), has = new Set(inside(k).bits.map((b) => headOf(b.name))); return (Array.isArray(a.put) ? a.put : []).map((x) => String(x).replace(/\s+/g, " ").trim()).filter((x, i, l) => { const h = headOf(x); return h && !FIXINGS.test(h) && said.has(h) && !own.has(h) && !has.has(h) && l.findIndex((y) => headOf(y) === h) === i; }).slice(0, 5);
}

// ---- which of its sizes a number is for ----
const NUMBERS: [ask: string, from: string, sizes: string[], said: string, answer: number][] = [
  ["a bookcase with shelves 35 cm apart", "bookcase", ["how wide it is: 800 mm", "how high it is: 1800 mm", "how much room there is from one board to the next: 300 mm", "how thick the boards are: 18 mm"], "35 cm", 2],
  ["a kite with a 5 metre tail", "kite", ["how wide the sail is: 700 mm", "how high the sail is: 900 mm", "how thick the sticks are: 6 mm"], "5 metre", 3],
  ["a plant stand to lift the pot 40 cm off the floor", "plant stand", ["how wide the top is: 300 mm", "how far the top is from the ground: 600 mm", "how thick the legs are: 25 mm"], "40 cm", 1],
  ["a rack for eight mugs", "mug rack", ["how many hooks in a row: 3", "how many rows: 2"], "eight mugs", 0],
  ["a birdhouse with a 32 mm way in", "bird box", ["how wide it is: 160 mm", "how high it is: 320 mm", "how big the entrance is: 28 mm", "how thick the wood is: 15 mm"], "32 mm", 2],
  ["a rug 2 metres across, 1 cm thick, that weighs 4 kilos", "round rug", ["how big it is across: 1500 mm", "how thick it is: 8 mm"], "4 kilos", 2],
];
/** Which of these a number of theirs is for, and how sure the model is of it. `null` when it's for none of them. */
async function numberFor(ask: string, from: string, sizes: string[], said: string, model: Asked, signal?: AbortSignal): Promise<{ i: number; p: number } | null> {
  const says = (a: string, f: string, list: string[], raw: string) => `Someone wants to make: "${a}"\nWe start from: ${f}. Its sizes:\n${[...list, "none of these"].map((s, i) => `${letter(i)}. ${s}`).join("\n")}\nThey said "${raw}". Which size is that?`, marks = [...sizes, ""].map((_, i) => letter(i));
  const got = await oddsOf(model)({ id: "which", marks, messages: [{ role: "system", content: "Somebody wants to make a thing, and we start from a drawing of one. Each of its sizes has a letter. Say which size their number is for, or that it's for none of them.\nAnswer with one letter only." }, ...NUMBERS.flatMap(([a, f, list, raw, n]): ChatTurn[] => [{ role: "user", content: says(a, f, list, raw) }, { role: "assistant", content: letter(n) }]), { role: "user", content: says(ask.replace(/\s+/g, " ").trim().slice(0, 240), from, sizes, said) }] }, signal), all = marks.reduce((s, m) => s + (got[m] ?? 0), 0) || 1, i = marks.map((m) => got[m] ?? 0).reduce((b, v, j, a) => (v > a[b] ? j : b), 0); return i < sizes.length ? { i, p: (got[letter(i)] ?? 0) / all } : null;
}
/** The size a number of theirs is for, when the words round it don't say. `null` when it's for none of them. */
export async function sizeFor(ask: string, k: KnownThing, l: Loose, model: Asked, signal?: AbortSignal): Promise<{ size: Size; p: number } | null> {
  const count = Number.isInteger(l.value) && !/\d\s*(?:mm|cm|m|in|inch|inches|ft|feet|foot|")/.test(l.raw), can = sizesOf(k).filter((s) => !(l.theirs && s.whole && !s.fits) && (count ? s.kind === "count" : s.kind === "length" || s.kind === "thick")).slice(0, 9); if (!can.length) return null;
  const r = await numberFor(ask, k.name, can.map((s) => `${s.says || s.name.replace(/_/g, " ")}: ${s.value}${s.kind === "count" ? "" : " mm"}`), l.raw, model, signal); return r ? { size: can[r.i], p: r.p } : null;
}

// ---- all of it ----
export type Start = { /** Theirs, made from a known thing. None when nothing near is known. */ theirs?: Theirs; /** What it could have started from, nearest first. */ near: KnownThing[]; /** How sure the model was of the one it picked, and how much of it theirs has too, both up to 1. */ p: number; fit: number; /** How many times the model was asked. */ asked: number };
/** Below this, too little of what it picked is on theirs for it to be any use. */
const FITS = 0.4, GONE = 0.2;
const bare = (n: string) => n.replace(/ (?:for|with|of) .*$/, "");
/** From what somebody asks for to a known thing made into theirs. Their own words are read in code. The model is asked what's near, what theirs has too, what it has besides, and which size a stray number is for. */
export async function startFrom(ask: string, w: Wanted, lib: KnownThing[], model: Asked, signal?: AbortSignal, /** Whether it's a box with works in it. Only asked when nothing else is near. */ boxed?: () => Promise<boolean>): Promise<Start> {
  let asked = 0; const counted: Asked = { ask: (q, s) => (asked++, model.ask(q, s)), ...(model.odds ? { odds: (q, s) => (asked++, model.odds!(q, s)) } : {}) }, first = nearest([w.thing, ask.split(/[.!?]\s/)[0]], lib), exact = first.find((n) => same(w.thing, n.k))?.k;
  /** Theirs, made from one we know. Nothing when too little of it would be on theirs. */
  const from = async (k: KnownThing, how: "same" | "near" | "plain"): Promise<{ theirs?: Theirs; fit: number }> => {
    const read = readFor(ask, w, k), { bits } = inside(k), out = new Set(read.out ?? []), more = [...(read.more ?? [])]; let fit = 1;
    if (how !== "same") {
      const ps: [string, number, number][] = []; for (const b of bits) ps.push([b.name, await has(ask, w, b.name, bare(k.name), counted, signal), 1]); fit = ps.reduce((s, p) => s + p[1], 0) / (ps.length || 1); if (how === "near" && fit < FITS) return { fit };
      for (const p of ps.slice(1)) if (p[1] < 2 * GONE) p[2] = await has(ask, w, p[0], "", counted, signal); for (const [n, a, b] of ps.slice(1)) if ((a + b) / 2 < GONE) out.add(n);
      for (const x of readMore(await counted.ask(askMore(ask, w, bare(k.name), bits.map((b) => b.name)), signal), ask, w, k)) if (!more.some((y) => headOf(y) === headOf(x))) more.push(x);
    }
    for (const l of read.loose) { const s = await sizeFor(ask, k, l, counted, signal); if (s && s.p >= 0.5 && !(s.size.name in read.set)) { read.set[s.size.name] = s.size.kind === "count" ? Math.round(l.value) : near10(l.value); read.did.push(`${l.raw}: ${s.size.says || s.size.name}`); if (l.said) read.heard = [...(read.heard ?? []), l.said]; } else if (l.what && !more.some((x) => headOf(x) === headOf(l.what!))) more.push(l.raw); }
    const left = [...out].filter((n) => bits.some((b) => b.name === n)), name = w.thing.charAt(0).toUpperCase() + w.thing.slice(1), some = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
    const says = [`${how === "same" ? "It's" : "It starts from"} the bench's ${low1(k.name)}${read.did.length ? `, with what you said: ${some([...new Set(read.did)].slice(0, 6))}` : ""}.`, ...(left.length && how !== "same" ? [`Left out, because yours wouldn't have ${left.length > 1 ? "them" : "it"}: ${some(left.map((n) => `the ${n}`))}.`] : []), ...(more.length ? [`Not in it yet: ${some(more)}.`] : [])].join(" ");
    const { loose: _, did: __, out: ___, more: ____, ...rest } = read; return { theirs: { from: k.id, ...rest, ...(left.length ? { out: left } : {}), ...(more.length ? { more } : {}), name, says }, fit };
  };
  if (exact) return { ...(await from(exact, "same")), near: first.map((n) => n.k), p: 1, asked };
  const near = withPlain(nearest([w.thing, ...readLike(await counted.ask(askLike(ask, w), signal)), ask.split(/[.!?]\s/)[0]], lib), ask, w, lib).map((n) => n.k), got = await pickNear(ask, w, near, counted, signal), one = got.near ? await from(got.near, "near") : { fit: 0 }; if ("theirs" in one && one.theirs) return { ...one, near, p: got.p, asked };
  /* A gadget that nothing is like is still a gadget: a plain case with a board in it, and with those of the knobs and lights that theirs would have. */ const plain = w.how === "gadget" ? plainOnes(ask, w, lib)[0] : undefined; if (plain && plain !== got.near && (await boxed?.())) return { ...(await from(plain, "plain")), near, p: got.p, asked };
  return { near, p: got.p, fit: one.fit, asked };
}
const low1 = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
