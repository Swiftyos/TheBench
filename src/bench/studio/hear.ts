// What somebody says about the pieces of a design made from scratch, read by plain rules and done at once: "make the hooks thicker", "take the dividers out", "add a drawer under the top". Nothing is guessed. If any of it isn't plain, all of it is left for the model.
import { wholeOf } from "../things/any";
import { became, dims, named, nextSold, nudged, resize, restuff, sizeSays, soldBy, STEP, type Dim, type Seen } from "../things/any/edit";
import type { Of, Side, Spot } from "../things/pieces";
import { figures } from "./brief";
import { addPiece, countPiece, dropPiece, ideaOf, movePiece, piecesOf, sizePiece, stuffPiece, type Turned } from "./pieces";
import { fromScratch, knobs, turn, type Plan } from "./plan";

/** Which way a size goes. `all` is every way at once. */
type Way = "all" | "wide" | "deep" | "tall" | "long" | "thick" | "across";
type Place = { on?: string; side?: Side; spot?: Spot; /** Worked out from which side it's on now. */ to?: "left" | "right" | "front" | "back" };
type Do = { k: "out" } | { k: "count"; to?: number; by?: number; times?: number } | { k: "size"; way?: Way; to?: number; by?: number; times?: number; /** Only if it isn't at least that, or at most. */ if?: "least" | "most" } | { k: "stuff"; of: Of; loose?: boolean } | ({ k: "move" } & Place) | ({ k: "in"; name: string; n: number } & Place) | { k: "cant"; says: string };
type Op = { ids: string[]; /** They said "the whole thing", or its name. */ whole?: boolean; do: Do };

const STUFFS: [RegExp, Of][] = [[/\b(?:acrylic|perspex|plexiglass|(?:clear|transparent|see-through) plastic)\b/, "clear plastic"], [/\bglass\b/, "glass"], [/\bmirror(?:ed)?\b/, "mirror"], [/\b(?:plywood|ply)\b/, "plywood"], [/\b(?:oak|walnut|maple|beech|mahogany|teak|hardwood)\b/, "hardwood"], [/\bbamboo\b/, "bamboo"], [/\bcork\b/, "cork"], [/\b(?:softwood|wooden|wood|timber|pine|cedar|spruce|birch)\b/, "wood"], [/\b(?:steel|iron|metal)\b/, "steel"], [/\balumini?um\b/, "aluminium"], [/\bcopper\b/, "copper"], [/\bbrass\b/, "brass"], [/\bpvc(?: pipe)?\b/, "PVC pipe"], [/\b(?:3d[- ])?printed(?: plastic)?\b|\bplastic\b|\bpla\b/, "printed plastic"],
  [/\bcardboard\b/, "cardboard"], [/\bpapier[- ]m[aâ]ch[eé]/, "papier-mâché"], [/\bcard(?:stock)?\b/, "card"], [/\bpaper\b/, "paper"], [/\b(?:cloth|fabric|canvas|cotton|linen)\b/, "cloth"], [/\bfelt\b/, "felt"], [/\bleather\b/, "leather"], [/\brubber\b/, "rubber"], [/\bfoam\b/, "foam"], [/\b(?:rope|string|twine)\b/, "rope"], [/\b(?:concrete|cement)\b/, "concrete"], [/\b(?:stone|marble|granite|slate)\b/, "stone"], [/\b(?:clay|ceramic|terracotta)\b/, "clay"], [/\bplaster\b/, "plaster"], [/\bwax\b/, "wax"]];
/** "Thicker", and which way that goes. */
const MORE: Record<string, [Way, 1 | -1]> = { bigger: ["all", 1], larger: ["all", 1], smaller: ["all", -1], tinier: ["all", -1], thicker: ["thick", 1], fatter: ["thick", 1], chunkier: ["thick", 1], sturdier: ["thick", 1], beefier: ["thick", 1], thinner: ["thick", -1], slimmer: ["thick", -1], finer: ["thick", -1], wider: ["wide", 1], broader: ["wide", 1], narrower: ["wide", -1], longer: ["long", 1], shorter: ["long", -1], taller: ["tall", 1], deeper: ["deep", 1], shallower: ["deep", -1] };
/** "Thick", as in "too thick" and "30 mm thick". */
const PLAIN: Record<string, [Way, 1 | -1]> = { big: ["all", 1], large: ["all", 1], small: ["all", -1], tiny: ["all", -1], thick: ["thick", 1], thin: ["thick", -1], wide: ["wide", 1], narrow: ["wide", -1], long: ["long", 1], short: ["long", -1], tall: ["tall", 1], high: ["tall", 1], low: ["tall", -1], deep: ["deep", 1], shallow: ["deep", -1] }, NOUN: Record<string, Way> = { size: "all", thickness: "thick", width: "wide", length: "long", height: "tall", depth: "deep", diameter: "across", across: "across" };
const or = (o: object) => Object.keys(o).join("|"), more = or(MORE), adj = or(PLAIN), noun = or(NOUN), way = (w: string): Way => MORE[w]?.[0] ?? PLAIN[w]?.[0] ?? NOUN[w];
const N = String.raw`(\d+(?:\.\d+)?)`, LEN = String.raw`${N}\s?(mm|millimet(?:re|er)s?|cm|centimet(?:re|er)s?|m|met(?:re|er)s?|inch(?:es)?|in(?= (?:${more}|${adj}|${noun})\b)|in$|"|ft|foot|feet)(?![a-z])`, mm = (v: string, u: string) => Number(v) * (/^mm|^milli/.test(u) ? 1 : /^c/.test(u) ? 10 : /^(?:i|")/.test(u) ? 25.4 : /^f/.test(u) ? 304.8 : 1000);
/** A piece, or several, in place of the words for it: {p3} or {p3,p5}. {p3|p5} could be either, and {} is all of it. */
const T = String.raw`\{([^{}]*)\}`, re = (t: string) => new RegExp(t);
const IDLE = /\b(?:the|an?|some|make|makes?|made|to|be|become|of|out|it's|is|are|should|must|want|wants|needs?|i|i'd|we|you|would|like|have|has|with|all|both|each|every|my|your|its|their|just|that|now|change|turn|set|give|use|let|put|get|got|go|instead|by|about|around|roughly|exactly|please|can|could|one|ones|into|from|in|on|at|for|as|pieces?|parts?|bit|still|only|even|here|there|rather|than|how|what|if|were|was)\b/g;
/** What's left of a sentence once everything that's been understood is taken out of it. */
const rest = (t: string, ...had: (RegExp | string)[]) => had.reduce<string>((s, x) => s.replace(x, " "), t).replace(new RegExp(T, "g"), " ").replace(IDLE, " ").replace(/[^a-z0-9%]+/g, " ").trim();

// ---- who it's about ----
const ODD: Record<string, string> = { shelves: "shelf", leaves: "leaf", feet: "foot", halves: "half", knives: "knife" }, single = (w: string) => ODD[w] ?? (w.length < 4 ? w : w.replace(/(ch|sh|x|ss)es$/, "$1").replace(/([^aeiou])ies$/, "$1y").replace(/([^su])s$/, "$1"));
/** Words for a side as often as for a piece. */
const SIDED = /^(?:left|right|front|back|top|bottom|sides?|middle|inside|outside|cent(?:re|er)|edge|end)$/, NEAR = /^(?:to|on|at|near|towards?|from|under|in|of|onto|by|along)$/;
/** Puts the pieces' numbers in place of their names, longest first. A name that fits two of them, when only one can be meant, could be either. */
function marked(t: string, all: Seen[], thing: string[], about?: string): string {
  const w = t.replace(/([,;:!?]|\.(?!\d))/g, " $1 ").trim().split(/\s+/), key = (l: string[]) => l.map(single).join(""), full = new Map<string, Set<string>>(), put = (k: string, id: string) => full.set(k, (full.get(k) ?? new Set()).add(id)), exact = new Set<string>();
  for (const s of all) { const l = s.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" "); exact.add(key(l)); l.forEach((_, i) => put(key(l.slice(i)), s.id)); if (l.length > 1 && SIDED.test(l[0])) put(key(l.slice(0, 1)), s.id); }
  /* A custom wooden bench is "the bench" too, unless there's a piece called that. */ const whole = new Set(thing.flatMap((x) => { const l = x.toLowerCase().split(/[,;:(]|\b(?:with|for|that|which|from|of|in|on)\b/)[0].replace(/[^a-z0-9]+/g, " ").trim().split(" "); return l.map((_, i) => key(l.slice(i))); }).filter((k) => k && !full.has(k))), out: string[] = []; let last = false;
  for (let i = 0; i < w.length; i++) {
    let hit = ""; for (let n = Math.min(5, w.length - i); n && !hit; n--) {
      const l = w.slice(i, i + n); if (!l.every((x) => /^[a-z][a-z'-]*$/.test(x))) continue; const k = key(l), ids = full.get(k); if (n === 1 && SIDED.test(l[0]) && !(w[i - 1] === "the" && !NEAR.test(w[i - 2] ?? "") && w[i + 1] !== "of")) continue;
      if (ids) { /* "The shelf", when there's a top shelf and a bottom shelf and neither is simply called that. */ const several = l.at(-1) !== single(l.at(-1)!), one = [...ids].filter((id) => key(all.find((s) => s.id === id)!.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ")) === k), l_ = one.length ? one : [...ids]; hit = `{${l_.join(several || l_.length < 2 ? "," : "|")}}`; }
      else if (whole.has(k)) hit = "{}"; if (hit) i += n - 1;
    }
    const x = w[i]; if (!hit) { if (x === "everything" || (x === "whole" && /^(?:thing|lot|design)$/.test(w[i + 1] ?? ""))) { hit = "{}"; if (x === "whole") i++; } else if (/^(?:it|them|these|those|this|that)$/.test(x) && !(x === "that" && last)) hit = about ? `{${about}}` : "{it}"; }
    out.push(hit || x); last = !!hit;
  }
  return out.join(" ").replace(/\bwhole \{/g, "{").replace(new RegExp(`${T} (?:one|ones|piece|pieces)\\b`, "g"), "{$1}");
}
const whose = (t: string): string[] => [...new Set([...t.matchAll(new RegExp(T, "g"))].flatMap((m) => m[1].split(",")).filter((x) => x && x !== "it"))];

// ---- what they want done ----
const FACE = String.raw`(left|right|front|back|top|bottom|middle|cent(?:re|er))(?: (?:side|edge|end|face))?`, INTO: [RegExp, Side][] = [[/^(?:on top of|onto|on the top of)$/, "top"], [/^(?:under|underneath|below|beneath)$/, "underneath"], [/^(?:inside|in|into|within)$/, "inside"], [/^(?:around|round)$/, "around"], [/^between$/, "between"], [/^behind$/, "back"], [/^in front of$/, "front"], [/^(?:hanging )?from$/, "hanging below"], [/^through$/, "through"]], INS = String.raw`(on top of|on the top of|onto|on|to|underneath|under|below|beneath|inside|into|in front of|in|within|around|round|between|behind|hanging from|from|through)`;
const towards = (w: string): Place => (/^(?:up|higher|top)$/.test(w) ? { spot: "near the top" } : /^(?:down|lower|bottom)$/.test(w) ? { spot: "near the bottom" } : /^(?:middle|cent)/.test(w) ? { spot: "middle" } : { to: (/^for/.test(w) ? "front" : /^back/.test(w) ? "back" : w) as Place["to"] });
/** Where they want it, if that's all the words say. */
function placed(t: string): Place | undefined {
  const s = t.trim().replace(/^(?:go|be|sit|stand|hang|further|a bit|a little|more|closer|nearer|right|over|out|and)\s+/g, "").replace(/^(?:further|a bit|a little|more|closer|nearer)\s+/, ""); let m;
  if ((m = re(`^(?:to|towards|on|at|near|by|along|in|into) (?:the |its )?${FACE}(?: of (?:the )?${T})?$`).exec(s))) { const on = m[2] && whose(`{${m[2]}}`)[0]; return m[2]?.includes("|") ? undefined : on ? { on, ...(/^top/.test(m[1]) ? { side: "top" } : /^bottom/.test(m[1]) ? { side: "underneath" } : /^(?:mid|cen)/.test(m[1]) ? { side: "top", spot: "middle" } : { side: m[1] as Side }) } : towards(m[1]); }
  if ((m = /^(up|down|higher|lower|left|right|forwards?|backwards?|back)(?: (?:a )?(?:bit|little))?$/.exec(s))) return towards(m[1]); if (/^(?:in|to|into|at) (?:the |its )?corners$/.test(s)) return { spot: "corners" }; if (/^in (?:a )?(?:row|line)$/.test(s)) return { spot: "in a row" }; if (/^in (?:a )?(?:ring|circle)$/.test(s)) return { spot: "in a ring" };
  if ((m = re(`^${INS} (?:the )?${T}$`).exec(s)) && !m[2].includes("|") && !m[2].includes(",")) { const on = whose(`{${m[2]}}`)[0], side = INTO.find(([r]) => r.test(m![1]))?.[1]; return { ...(on ? { on } : {}), ...(side ? { side } : {}) }; } return undefined;
}
const ALONG = "Pieces go to a place, not so many millimetres along. Say which: near the top, to the left, on the base.";
/** One thing to do, if all the words in it are accounted for. */
function read(t: string): Op | null {
  const ids = whose(t), whole = /\{\}/.test(t) && !ids.length, op = (d: Do, who = ids): Op => ({ ids: who, ...(whole ? { whole } : {}), do: d }); let m: RegExpExecArray | null; if (/\{[^{}]*\|/.test(t)) return op({ k: "cant", says: /\{([^{}]*\|[^{}]*)\}/.exec(t)![1] });
  // ---- out ----
  const OUT = [/\b(?:remove|delete|drop|lose|scrap|ditch|omit|skip|bin|get rid of|do(?:es)? without|(?:leave|take|cut|pull|strip) (?:out|off|away)|without|no more|no)\b/, /\b(?:don't|do not|doesn't|does not|no longer) (?:want|need|like|have)\b/, /\b(?:can|should|must|has to|have to) go(?: away)?$/, /\b(?:isn't|aren't|is not|are not) needed\b/, /\b(?:take|pull|leave|strip|get)\b(?=.*\b(?:out|off|away)$)/];
  for (const o of OUT) if (o.test(t)) { if ((m = re(`\\b(\\d+|one|an?) (?:of )?(?:the )?${T}`).exec(t))) { if (!rest(t, o, m[0], /\b(?:out|off|away)\b/)) return op({ k: "count", by: -(Number(m[1]) || 1) }); } if (ids.length && !rest(t, o, /\b(?:out|off|away|altogether|completely)\b/)) return op({ k: "out" }); }
  // ---- where ----
  if ((m = re(`^(?:(?:i )?(?:want|would like|like) )?(?:(move|put|place|shift|slide|bring|set|hang|mount|attach|stick|fix) )?(?:the )?${T} (?:(?:should|must|needs to|has to|have to) )?(?:goes |belongs |sits )?(.+)$`).exec(t))) { const who = whose(`{${m[2]}}`), at = placed(m[3]); if (who.length && at && !(at.on && who.includes(at.on))) return op({ k: "move", ...at }, who); if (m[1] && who.length && re(LEN).test(m[3]) && !rest(m[3], re(LEN), /\b(?:up|down|higher|lower|left|right|forwards?|back(?:wards?)?|over|along)\b/)) return op({ k: "cant", says: ALONG }, who); }
  if (re(`^${LEN} (?:up|down|higher|lower|(?:to the )?(?:left|right)|forwards?|back(?:wards?)?)$`).test(t)) return op({ k: "cant", says: ALONG });
  // ---- one more, or fewer ----
  const adds = /\b(?:add|put|fit|include|attach|mount|give|plus|needs?|want|have|has|with)\b/, some = (x: string) => Number(x) || 1;
  if ((m = re(`\\b(\\d+|one|an?|some) (more|extra|additional|fewer|less)\\b`).exec(t)) && !rest(t, m[0], /\b(?:add|include|plus|remove|take)\b/)) return op({ k: "count", by: some(m[1]) * (/fewer|less/.test(m[2]) || /\b(?:remove|take)\b/.test(t) ? -1 : 1) });
  if ((m = re(`\\b(\\d+|one|an?) ${T} (more|fewer|less|extra)$`).exec(t)) && !rest(t, m[0], /\b(?:add|include|plus)\b/)) return op({ k: "count", by: some(m[1]) * (/^[fl]/.test(m[3]) ? -1 : 1) });
  if ((m = re(`\\banother(?: (\\d+|one))?\\b`).exec(t)) && ids.length <= 1 && !rest(t, m[0], /\b(?:add|include|plus)\b/) && (ids.length || !re("another (?!one\\b)[a-z]").test(t))) return op({ k: "count", by: some(m[1]) });
  if ((m = /\b(twice|double|half|3 times) (?:as many|the number(?: of)?)\b/.exec(t)) && !rest(t, m[0])) return op({ k: "count", times: m[1] === "half" ? 0.5 : m[1] === "3 times" ? 3 : 2 });
  if ((m = re(`\\b(more|fewer|less) ${T}`).exec(t)) && !rest(t, m[0], /\badd\b/)) return op({ k: "count", times: m[1] === "more" ? 1.25 : 0.75 });
  if ((m = re(`\\b(?:just |only )?(\\d+|one|an?|a single) (?:of )?(?:the )?${T}`).exec(t)) && ids.length === 1 && !rest(t, m[0], /\b(?:add|include|plus|fit|attach|mount)\b/)) return op(/\b(?:add|plus|fit|attach|mount|include)\b/.test(t) || (/^an?$/.test(m[1]) && adds.test(t)) ? { k: "count", by: some(m[1]) } : { k: "count", to: some(m[1]) });
  if ((m = re(`${T} (?:to |be )?(\\d+)(?: of ${T})?$`).exec(t)) && ids.length === 1 && !rest(t, m[0])) return op({ k: "count", to: Number(m[2]) }); if ((m = /^(\d+)(?: instead(?: of \d+)?)?$/.exec(t.replace(/^(?:make|have|use|only|just) /, "")))) return op({ k: "count", to: Number(m[1]) });
  // ---- one that isn't there yet ----
  if ((m = re(`^(?:.*?\\b)?(add|put|fit|include|attach|mount|install|give|needs?|want|have|has|with|plus)\\b(?: (?:the )?${T})? (?:an?|some|another|one|(\\d+))? ?([a-z][a-z' -]*?)(?: (${INS} (?:the |its |each )?(?:${T}|${FACE}(?: of (?:the )?${T})?)))?(?: too| as well)?$`).exec(t)) && !/\{/.test(m[4])) {
    const [, , on, n, name, where] = m, bare = name.trim(), at = where ? placed(where.replace(/\b(?:its|each) /, "")) : {}, before = t.slice(0, t.indexOf(m[1])); if (bare && at && !rest(before) && bare.split(" ").length < 5 && !new RegExp(`^(?:${INS}|of|at|by|near)\\b`).test(bare) && !new RegExp(`\\b(?:${more}|${adj}|than|to|that|which|so|for|if|when|like|not?|less|better|very|too|look|looks)\\b`).test(bare) && !STUFFS.some(([r]) => r.test(bare) && !bare.replace(r, "").trim())) return op({ k: "in", name: bare, n: Number(n) || 1, ...(on && on !== "it" && !on.includes(",") ? { on } : {}), ...at }, []);
  }
  // ---- how big ----
  const size = (d: Omit<Extract<Do, { k: "size" }>, "k">, ...had: (RegExp | string)[]): Op | null => (rest(t, ...had) ? null : op({ k: "size", ...d })), least = /\b(?:at least|no (?:less|thinner|shorter|narrower|smaller|shallower) than|minimum|a minimum)\b/, most = /\b(?:at most|no (?:more|thicker|longer|wider|bigger|taller|deeper|larger) than|not (?:more|thicker|longer|wider|bigger|taller|deeper) than|under|below|less than|up to|max(?:imum)?)\b/;
  if ((m = re(LEN).exec(t))) {
    const v = mm(m[1], m[2]); let q; if ((q = re(`${LEN} (${more})\\b|\\b(${more}) by ${LEN}`).exec(t))) { const w = q[3] ?? q[4]; return size({ way: MORE[w][0], by: MORE[w][1] * v }, q[0]); }
    const lim = least.exec(t) ?? most.exec(t), said = lim && re(`\\b(${more})\\b`).exec(lim[0])?.[1], as = lim ? { if: least.test(t) ? "least" as const : "most" as const } : {}; q = re(`${LEN}(?: in)? (${adj}|${noun})\\b`).exec(t) ?? re(`\\b(${adj}|${noun})\\b(?: (?:of|to|at|is|be))* (?:${lim ? `${lim[0]} ` : ""})?${LEN}`).exec(t); const w = said ?? (q && [...q].slice(1).find((x) => x && (x in PLAIN || x in NOUN)));
    return size({ to: v, ...(w ? { way: way(w) } : {}), ...as }, ...(lim ? [lim[0]] : []), re(LEN), re(`\\b(?:${adj}|${noun})\\b`));
  }
  if ((m = re(`${N} ?(?:%|per ?cent) (${more})\\b|\\b(${more}) by ${N} ?(?:%|per ?cent)`).exec(t))) { const w = m[2] ?? m[3], v = Number(m[1] ?? m[4]) / 100; return size({ way: MORE[w][0], times: Math.max(0.1, 1 + MORE[w][1] * v) }, m[0]); }
  if ((m = re(`\\b(twice|half|\\d+(?:\\.\\d+)? times) (?:as (${adj})|the (${noun}))\\b(?: as)?|\\b(double|halve) (?:the (${noun})|(?=(?:the )?\\{))`).exec(t))) { const k = m[1] ?? m[4], w = m[2] ?? m[3] ?? m[5]; return size({ way: w ? way(w) : "all", times: /^hal/.test(k) ? 0.5 : /^(?:twice|double)$/.test(k) ? 2 : parseFloat(k) }, m[0]); }
  if ((m = re(`\\b(?:(a (?:little |tiny |wee )?bit|a little|slightly|a touch|a tad)|(much|a lot|lots|way|far))? ?\\b(${more})\\b`).exec(t))) { const [w, s] = MORE[m[3]], k = m[1] ? 1.08 : m[2] ? 1.4 : STEP; return size({ way: w, times: s > 0 ? k : 1 / k }, m[0]); }
  if ((m = re(`\\btoo (${adj})\\b`).exec(t))) { const [w, s] = PLAIN[m[1]]; return size({ way: w, times: s > 0 ? 0.8 : 1.25 }, m[0], /\b(?:look|looks|feel|feels|seem|seems)\b/); } if ((m = re(`\\b(?:make|want|be) .*\\b(${adj})$`).exec(t))) { const [w, s] = PLAIN[m[1]]; return size({ way: w, times: s > 0 ? 1.25 : 0.8 }, re(`\\b${m[1]}$`)); }
  // ---- what of ----
  const swap = /\b(?:swap|switch|replace|change)\b.*\b(?:for|to|with|into)\b(.*)$/.exec(t), named_ = (x: string) => { const l: typeof STUFFS = []; for (const y of STUFFS) if (y[0].test(x)) { l.push(y); x = x.replace(y[0], " "); } return l; }, said = named_(swap ? swap[1] : t); if (said.length === 1) { const [r, of] = said[0], had = swap ? named_(t).map(([x]) => x) : []; if (!rest(t, r, ...had, /\b(?:swap|switch|replace|build|cut|print)\b/)) return op({ k: "stuff", of, ...(/^\s*(?:metal|plastic|wood|wooden)\s*$/.test(r.exec(t)?.[0] ?? "") ? { loose: true } : {}) }); }
  return null;
}
const HELLO = /^(?:(?:please|could you|can you|would you|i(?:'d| would) like you to|i want you to|i(?:'d| would) like to|i want to|let's|ok(?:ay)?|now|then|and|also|maybe|actually|no wait|hmm|how about|what if)[ ,]+)+/, WHY = / (?:so(?: that)?|because|since) .*$/;
/** The jobs in a sentence, in order, or nothing if any part of it isn't plain. "Make the legs and the rails thicker" is one job about two pieces, and "make the legs thicker and longer" is two about one. */
function jobs(t: string): Op[] | null {
  const out: Op[] = []; let held = ""; for (const s0 of t.split(/\s*[,;:.!?]+(?:\s|$)|\s(?:and|then|also|but|plus|&)\s/)) {
    const s = s0.trim().replace(HELLO, "").replace(WHY, "").trim(); if (!s) continue; const all = held ? `${held} ${s}` : s, last = out.at(-1), got = read(all) ?? (last?.do.k === "in" ? read(`add ${all}`) : null); if (got) { out.push(got); held = ""; } else if (!held && last && last.ids.length && whose(s).length && !rest(s)) last.ids.push(...whose(s)); else held = all;
  } return held || !out.length ? null : out;
}

// ---- doing it ----
const AX = ["deep", "wide", "tall"] as const;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), num = (v: number) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("en-GB"), and = (l: string[], w = "and") => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} ${w} ${l.at(-1)}`);
/** The size a word means for this piece: a post's "wider" is how thick it is, and a board's "longer" is its longest side. */
function which(d: Dim[], w: Way): Dim | undefined {
  const by = (n: Dim["name"]) => d.find((x) => x.name === n), big = [...d].filter((x) => x.name !== "Thick" || d.length < 2).sort((a, b) => b.mm - a.mm)[0]; if (w === "thick") return by("Thick") ?? by("Across") ?? [...d].sort((a, b) => a.mm - b.mm)[0]; if (w === "across") return by("Across") ?? by("Thick") ?? d.find((x) => x.sets.includes("wide")); if (w === "long") return by("Long") ?? big; return d.find((x) => x.sets.includes(w as "wide"));
}
function sized(p: Plan, s: Seen, o: Extract<Do, { k: "size" }>): Turned {
  const no = (says: string): Turned => ({ plan: p, says }), d = dims(s.shape, s.size); if (!d.length || s.shape === "bought") return no(`${cap(named(s))} ${s.n > 1 ? "come" : "comes"} ready made, in the size ${s.n > 1 ? "they are" : "it is"}.`); if (o.way === "all" && o.times) return sizePiece(p, s.id, o.times);
  /* Twenty-five millimetres of a shelf can only be how thick it is. */ const thin = d.find((x) => x.name === "Thick"), x = o.way && o.way !== "all" ? which(d, o.way) : d.length < 2 ? d[0] : thin && o.to !== undefined && o.to <= 0.35 * Math.min(...d.filter((y) => y !== thin).map((y) => y.mm)) ? thin : undefined; if (!x) return no(`${num(o.to ?? 0)} mm which way? Say ${and(d.map((y) => y.name.toLowerCase()), "or")}.`);
  if (o.if && o.to !== undefined && (o.if === "least" ? x.mm >= o.to - 0.05 : x.mm <= o.to + 0.05)) return no(`${cap(named(s))} ${s.n > 1 ? "are" : "is"} ${num(x.mm)} mm ${x.name.toLowerCase()} already.`);
  let to = o.to ?? (o.by !== undefined ? x.mm + o.by : nudged(x.mm, o.times ?? STEP)); if (!(to > 0.4)) return no(`${cap(named(s))} ${s.n > 1 ? "are" : "is"} only ${num(x.mm)} mm ${x.name.toLowerCase()}.`);
  // Boards come in the thicknesses shops sell, so thicker is the next one up and never nothing.
  if (x.name === "Thick" && o.to === undefined && soldBy(s)) { const up = to > x.mm, next = nextSold(s.of, x.mm, up); if (next === undefined) return no(`${cap(s.of)} isn't sold ${up ? "thicker" : "thinner"} than ${num(x.mm)} mm.${s.of === "wood" && !up ? " Plywood is." : ""}`); to = up ? Math.max(next, to) : Math.min(next, to); }
  const t = sizePiece(p, s.id, Object.fromEntries(x.sets.map((k) => [k, to]))); if (t.plan !== p || x.sets.length > 1 || x.name === "Thick") return t;
  // The height of the whole thing says how long a coat stand's post is, so that's what has to change.
  const k = AX.indexOf(x.sets[0]), W = ideaOf(p).W[k]; if (x.mm < 0.55 * W) return t; const all = wholly(p, { k: "size", way: x.sets[0], to: W + to - x.mm }); if (!all || all.plan === p) return t; const q = piecesOf(all.plan).get(s.id), now = q && dims(q.shape, q.size).find((y) => y.name === x.name)?.mm; if (!q || !now || Math.abs(now - to) > Math.max(2, 0.04 * to)) return t; return { plan: all.plan, says: `${became(piecesOf(p), piecesOf(all.plan), s.id)} For that the whole thing went to ${num(W + to - x.mm)} mm ${AX[k]}.` };
}
/** The whole of it: how big it is and what it's made of are settings, and a size past where they go is written into the idea. */
function wholly(p: Plan, o: Extract<Do, { k: "size" | "stuff" }>): Turned & { what: string; pick: string } | null {
  const idea = ideaOf(p), ks = knobs(p); if (o.k === "stuff") { const e = restuff(idea, "", o.of); if (e.idea === idea) return { plan: p, says: e.says, what: "", pick: "" }; const k = ks.find((x) => x.key === "of"), plan = k && "pick" in k && o.of in k.pick ? turn(p, { of: o.of }) : { ...p, made: { ...p.made!, of: o.of }, tune: Object.fromEntries(Object.entries(p.tune).filter(([x]) => x !== "of")) }; return { plan: { ...plan, locked: [...new Set([...p.locked, "of"])] }, says: e.says, what: "Made of", pick: cap(o.of) }; }
  const W = idea.W, long = W[0] > W[1] ? 0 : 1, l = !o.way ? undefined : o.way === "all" ? [0, 1, 2] : o.way === "across" ? [0, 1] : o.way === "long" ? [long] : o.way === "thick" ? [W.indexOf(Math.min(...W))] : [AX.indexOf(o.way as "deep")]; if (!l) return { plan: p, says: `${num(o.to ?? 0)} mm which way? Say wide, deep or tall.`, what: "", pick: "" }; if (o.way === "all" && o.to !== undefined) return { plan: p, says: `${num(o.to)} mm which way? Say wide, deep or tall.`, what: "", pick: "" };
  const to = l.map((a) => Math.min(8000, Math.max(5, o.to ?? (o.by !== undefined ? W[a] + o.by : nudged(W[a], o.times ?? STEP))))); if (o.if && l.every((a, i) => (o.if === "least" ? W[a] >= to[i] : W[a] <= to[i]))) return { plan: p, says: `It's ${and(l.map((a) => `${num(W[a])} mm ${AX[a]}`))} already.`, what: "", pick: "" };
  let plan = p; const e = resize(idea, "", Object.fromEntries(l.map((a, i) => [AX[a], to[i]]))); if (e.idea === idea) return { plan: p, says: e.says, what: "", pick: "" }; for (const [i, a] of l.entries()) { const key = AX[a], k = ks.find((x) => x.key === key), fits = k && "min" in k && to[i] >= k.min && to[i] <= k.max; plan = fits ? turn(plan, { [key]: to[i] }) : { ...plan, tune: Object.fromEntries(Object.entries(plan.tune).filter(([x]) => x !== key)), made: { ...plan.made!, W: plan.made!.W.map((v, n) => (n === a ? to[i] : v)) as typeof W } }; } return { plan: { ...plan, locked: [...new Set([...p.locked, ...l.map((a) => AX[a])])] }, says: e.says, what: l.length > 1 ? "Size" : ["Depth", "Width", "Height"][l[0]], pick: `${l.map((_, i) => num(to[i])).join(" × ")} mm` };
}
/** Does what's plainly said about the pieces of it, and says what became of it. The plan is the very same one when they were understood and it can't be done, and `says` is why. Nothing at all means it's for the model to work out. `about` is the piece they're looking at, which is what "it" is. */
export function hear(p: Plan, words: string, about?: string): Turned | null {
  if (!fromScratch(p) || !words.trim()) return null; const all = piecesOf(p), here = about && all.has(about) ? about : undefined, list = jobs(marked(figures(words.replace(/[’‘]/g, "'")).t, [...all.values()], [p.name, p.made!.thing, p.made!.name], here)); if (!list) return null; let plan = p, last: { ids: string[]; whole?: boolean } | undefined; const says: string[] = [], because = `You said "${words.length > 60 ? `${words.slice(0, 57)}…` : words}"`, note = (what: string, pick: string) => { plan = { ...plan, log: [...plan.log, { who: "you", what, pick, because }] }; };
  for (const { ids, whole, do: o } of list) {
    if (o.k === "cant") { const l = o.says.includes("|") ? o.says.split("|").flatMap((i) => { const s = all.get(i); return s ? [named(s)] : []; }) : undefined; return { plan: p, says: l ? `Which one: ${and(l, "or")}?` : o.says }; }
    if (o.k === "in") { const on = o.on ? piecesOf(plan).get(o.on)?.name : undefined, made = { name: o.name, ...(o.n > 1 ? { count: o.n } : {}), ...(on ? { on } : {}), ...(o.side || o.to ? { side: o.side ?? o.to } : {}), ...(o.spot ? { spot: o.spot } : {}) }; if (wholeOf({ ...ideaOf(plan), parts: [...ideaOf(plan).parts, made] }).unknown.some((x) => x.toLowerCase() === o.name)) return null; const t = addPiece(plan, made); says.push(t.says); if (t.plan !== plan) { plan = t.plan; note(cap(o.name), "Put in"); if (t.id) last = { ids: [t.id] }; } continue; }
    const who = ids.length ? { ids } : whole ? { ids: [], whole } : (last ?? (here ? { ids: [here] } : { ids: [], whole: true })); last = who;
    if (who.whole) { if (o.k !== "size" && o.k !== "stuff") return null; const t = wholly(plan, o); if (!t) return null; says.push(t.says); if (t.plan !== plan) { plan = t.plan; note(t.what, t.pick); } continue; }
    for (const id of who.ids) {
      const s = piecesOf(plan).get(id); if (!s) continue; const of = o.k === "stuff" && o.loose && o.of === "printed plastic" && s.of === "glass" ? "clear plastic" : o.k === "stuff" ? o.of : s.of, side = o.k === "move" && o.to ? (new Set<Side>(o.to === "left" || o.to === "right" ? ["left", "right"] : ["front", "back"]).has(s.side) ? { side: o.to as Side } : { spot: `near the ${o.to}` as Spot }) : {};
      const t = o.k === "out" ? dropPiece(plan, id) : o.k === "count" ? countPiece(plan, id, o.to ?? (o.by !== undefined ? s.n + o.by : o.times! > 1 ? Math.max(s.n + 1, Math.round(s.n * o.times!)) : Math.min(s.n - 1, Math.round(s.n * o.times!)))) : o.k === "size" ? sized(plan, s, o) : o.k === "stuff" ? stuffPiece(plan, id, of) : movePiece(plan, id, { ...(o.on ? { on: o.on } : {}), ...(o.side ? { side: o.side } : {}), ...(o.spot ? { spot: o.spot } : {}), ...side });
      says.push(t.says); if (t.plan === plan) continue; plan = t.plan; const q = piecesOf(plan).get(id); note(cap(s.name), !q ? "Taken out" : o.k === "count" ? `${q.n} of them` : o.k === "size" ? sizeSays(q.shape, q.size) : o.k === "stuff" ? cap(q.of) : "Moved");
    }
  }
  return says.length ? { plan, says: [...new Set(says)].join(" ") } : null;
}
/** What to send on to the model when a piece is picked: its name in place of "it", so nobody has to know what was being looked at. */
export function spelled(p: Plan, words: string, about?: string): string { const s = about ? piecesOf(p).get(about) : undefined; if (!s) return words; const name = `the ${s.name.charAt(0).toLowerCase()}${s.name.slice(1)}`, t = words.replace(/\b(?:it|them|this|these|those)\b(?! (?:up|down) to\b)/i, name); return t.toLowerCase().includes(s.name.toLowerCase()) ? t : `${words.replace(/[.!?]+$/, "")}. It's about ${name}.`; }
