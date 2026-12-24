// What the box suggests typing, made from the design's own settings, so it's always something that can really be done.
import { othersFor } from "../studio/pieces";
import { say, type Knob, type Plan } from "../studio/plan";
import { nextSold, soldBy, type Seen } from "../things/any/edit";

const low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), a = (w: string) => `${/^(?!uk|uni|us[ei]|eu)[aeiou]/i.test(w) ? "an" : "a"} ${w}`, one = (w: string) => /^an? /.test(w), many = (w: string) => /[^s]s$/.test(w) || / or /.test(w);
/** What there's some of and not one of: cheese, slime, soap. */
const MASS = /(beer|cider|wine|soda|kombucha|coffee|vinegar|yoghurt|kefir|butter|ghee|mozzarella|cheese|dough|slime|sand|oobleck|mix|plastic|powder|ink|paint|dye|soap|balm|kraut|kimchi|sauce|jam|chutney|syrup|cordial|mayonnaise|dressing|vinaigrette|pesto|hummus|brittle|honeycomb|fudge|toffee|cress|felt|paper)$/;
/** "A glider", but "slippers with a heel" and "ginger beer". */
const some = (is: string) => { const head = is.split(/ (?:with|for|in|on|of|from|that|at|to) /)[0]; return many(head) || many(is) || MASS.test(head) ? is : a(is); };
/** The next sensible size up, or down if that would be too big, in a round number. */
function next(k: Knob): number | undefined { if (!("max" in k)) return; const now = Number(k.now), by = /'s height$/.test(k.name) ? 1.1 : 1.33, /* People don't come a third taller. */ up = now * by <= k.max, raw = up ? now * by : now / by, step = Math.max(10 ** Math.floor(Math.log10(Math.max(1e-6, raw))) / 2, k.step); const v = Math.min(k.max, Math.max(k.min, Math.round(raw / step) * step)); return v === now ? Math.min(k.max, now + k.step) : v; }
const size = (v: number, unit = "") => (unit === "mm" && v >= 1000 ? say(v / 1000, "m") : say(v, unit));
function bigger(k: Knob): string { const v = next(k)!, unit = "unit" in k ? k.unit : undefined, name = low(k.name), much = size(v, unit), how = /^how (\w+)$/.exec(name)?.[1];
  if (how === "many") return `make ${v}`; if (name === "heaviest") return `make it hold ${much}`; const does = /^what it (\w+)s$/.exec(name)?.[1]; if (does) return `make it ${does.replace(/ie$/, "y")} ${much}`; if (how) return `make it ${much} ${how}`; if (name === "people") return `make it for ${v} people`; if (new RegExp(`\\bit ${name}\\b`).test(k.says)) return `make it ${name.replace(/ies$/, "y").replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1")} ${much}`; return unit || !many(name) ? `make the ${name} ${much}` : `make it ${v} ${name}`; }
/** Another of the choices, said the way its own description says it: "make it a paper boat that floats". */
function other(k: Knob): string | undefined { if (!("pick" in k)) return; const /* "A clear pyramid that sits on a phone and seems to hold a floating picture" is a clear pyramid. */ first = (t: string) => { const s = t.split(/[,:.(]/)[0].trim(); const cut = s.length > 40 ? s.replace(/^(\S+ \S+.*?) (?:that|which|with|for|and|to)\b.*$/, "$1") : s; return / \S$/.test(cut) ? s : cut; }, was = first(k.pick[String(k.now)] ?? ""), name = low(k.name), rest = Object.keys(k.pick).filter((x) => x !== k.now);
  // What it reads or notices is a phrase of its own, so it has to be one that goes into a sentence whole.
  if (name === "reads" || name === "notices") { const l = rest.map((x) => k.pick[x].split(/:|, with/)[0].trim()).filter((t) => !t.includes(",")), w = l.find((t) => /^how /.test(t)) ?? l[0]; return w && `make it ${name.slice(0, -1)} ${w}`; }
  // A choice that starts with its own name, "water: a drinks bottle part full of water", says too little by itself.
  const told = rest.filter((x) => first(k.pick[x]) !== x || many(x)), /* "A quick one of a few folds" doesn't say what you'd get, so one that does goes first. */ id = told.find((x) => !/^(?:an? )?(?:[\w-]+ )?ones?\b/.test(first(k.pick[x]))) ?? told[0]; if (!id) return; const is = first(k.pick[id]), word = id.replace(/[-_]/g, " "); if (name === "how") return `have it ${is}`; if (/^(stands|hangs|sits|clamps|clips|leans|lies)\b/.test(is)) return `make it one that ${is}`;
  if (name === "for") return `make it for ${is}`; if (/^(material|wood|stuff)$/.test(name)) return `make it out of ${low(is.length < 24 ? is : word)}`; if (/^made (of|from)$/.test(name)) return `make it ${/of$/.test(name) ? "out of" : "from"} ${word}`; if (/^made\b/.test(name)) return `have it ${word}`; if (!/^(kind|what|game)$/.test(name)) return `give it ${some(`${word} ${name}`)}`;
  // Where the choices are named by a feature, "a flap over the top", it's the short name that says what it is: "a messenger bag".
  if (one(is) && (one(was) || name === "game" || is.split(" ").length <= 5)) return `make it ${is}`; if (!one(is) && is.split(" ").length <= 4) return `make it ${some(is)}`; return `make it ${a(word)}${one(was) ? "" : ` ${low(k.of)}`}`; }
/** A setting named by a whole phrase, "how stiff the lock is", doesn't go into a sentence like this. */
const sayable = (k: Knob) => !/^how \w+ |,/.test(low(k.name));
/** Something it could really be told: "Make it hold 1,000 ml, or give it double walls". */
export function hintOf(ks: Knob[], thing: boolean): string {
  const n = ks.find((k) => "max" in k && typeof k.now === "number" && sayable(k)), p = thing ? ks.find((k) => "pick" in k && Object.keys(k.pick).length > 1) : undefined, out = [n && bigger(n), p && other(p)].filter((x): x is string => !!x);
  if (out.length < 2) out.push(out.length ? "make it blue" : "make it bigger, or make it blue"); const all = out.join(", or "); return all.charAt(0).toUpperCase() + all.slice(1);
}
/** For something that's mixed: "Make 12, or use less yeast". What goes in last is what people change first. */
export function mixHint(ks: Knob[], /** Why it mustn't be made, if it mustn't, and what's in it. */ no?: string, has: string[] = []): string { const out = no && has.filter((x) => no.toLowerCase().includes(x.toLowerCase())).at(-1); if (out) return `Leave out the ${low(out)}`; const n = ks.find((k) => k.key === "n" && "max" in k), last = ks.filter((k) => k.key.startsWith("g-")).at(-1), many = n && next(n); return `Make ${many && many > Number(n.now) ? many : "twice as much"}${last ? `, or use less ${low(last.name)}` : ""}`; }
/** The same for one piece of it: "Make it 27 mm thick, or make it out of oak". */
export function pieceHint(p: Plan, s: Seen): string {
  const it = s.n > 1 ? "them" : "it"; if (s.own || s.shape === "bought") return `Take ${it} out, or add another one`; const t = soldBy(s) ? nextSold(s.of, Math.min(...s.size), true) : undefined, of = othersFor(p, s.id)[0]; return `Make ${it} ${t ? `${t} mm thick` : "thicker"}${of ? `, or make ${it} out of ${of}` : ""}`;
}
