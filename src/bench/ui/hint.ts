// What the box suggests typing, made from the design's own settings, so it's always something that can really be done.
import { say, type Knob } from "../studio/plan";

const low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), a = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`, one = (w: string) => /^an? /.test(w), many = (w: string) => /[^s]s$/.test(w) || / or /.test(w);
/** The next sensible size up, or down if that would be too big, in a round number. */
function next(k: Knob): number | undefined { if (!("max" in k)) return; const now = Number(k.now), by = /'s height$/.test(k.name) ? 1.1 : 1.33, /* People don't come a third taller. */ up = now * by <= k.max, raw = up ? now * by : now / by, step = Math.max(10 ** Math.floor(Math.log10(Math.max(1e-6, raw))) / 2, k.step); const v = Math.min(k.max, Math.max(k.min, Math.round(raw / step) * step)); return v === now ? Math.min(k.max, now + k.step) : v; }
const size = (v: number, unit = "") => (unit === "mm" && v >= 1000 ? say(v / 1000, "m") : say(v, unit));
function bigger(k: Knob): string { const v = next(k)!, unit = "unit" in k ? k.unit : undefined, name = low(k.name), much = size(v, unit), how = /^how (\w+)$/.exec(name)?.[1];
  if (how === "many") return `make ${v}`; if (name === "heaviest") return `make it hold ${much}`; const does = /^what it (\w+)s$/.exec(name)?.[1]; if (does) return `make it ${does.replace(/ie$/, "y")} ${much}`; if (how) return `make it ${much} ${how}`; if (name === "people") return `make it for ${v} people`; if (new RegExp(`\\bit ${name}\\b`).test(k.says)) return `make it ${name.replace(/ies$/, "y").replace(/(ss|sh|ch|x)es$/, "$1").replace(/([^s])s$/, "$1")} ${much}`; return unit ? `make the ${name} ${much}` : `make it ${v} ${name}`; }
/** Another of the choices, said the way its own description says it: "make it a paper boat that floats". */
function other(k: Knob): string | undefined { if (!("pick" in k)) return; const first = (t: string) => t.split(/[,:.(]/)[0].trim(), was = first(k.pick[String(k.now)] ?? ""), name = low(k.name), rest = Object.keys(k.pick).filter((x) => x !== k.now);
  // What it reads or notices is a phrase of its own, so it has to be one that goes into a sentence whole.
  if (name === "reads" || name === "notices") { const l = rest.map((x) => k.pick[x].split(/:|, with/)[0].trim()).filter((t) => !t.includes(",")), w = l.find((t) => /^how /.test(t)) ?? l[0]; return w && `make it ${name.slice(0, -1)} ${w}`; }
  // A choice that starts with its own name, "water: a drinks bottle part full of water", says too little by itself.
  const id = rest.find((x) => first(k.pick[x]) !== x || many(x)); if (!id) return; const is = first(k.pick[id]), word = id.replace(/[-_]/g, " "); if (name === "how") return `have it ${is}`; if (/^(stands|hangs|sits|clamps|clips|leans|lies)\b/.test(is)) return `make it one that ${is}`;
  if (name === "for") return `make it for ${is}`; if (!/^(kind|what)$/.test(name)) { const w = `${word} ${name}`; return `give it ${many(w) ? w : a(w)}`; }
  // Where the choices are named by a feature, "a flap over the top", it's the short name that says what it is: "a messenger bag".
  if (one(is) && (one(was) || is.split(" ").length <= 5)) return `make it ${is}`; if (!one(is) && is.split(" ").length <= 4) return `make it ${many(is) ? is : a(is)}`; return `make it ${a(word)}${one(was) ? "" : ` ${low(k.of)}`}`; }
/** A setting named by a whole phrase, "how stiff the lock is", doesn't go into a sentence like this. */
const sayable = (k: Knob) => !/^how \w+ |,/.test(low(k.name));
/** Something it could really be told: "Make it hold 1,000 ml, or give it double walls". */
export function hintOf(ks: Knob[], thing: boolean): string {
  const n = ks.find((k) => "max" in k && typeof k.now === "number" && sayable(k)), p = thing ? ks.find((k) => "pick" in k && Object.keys(k.pick).length > 1) : undefined, out = [n && bigger(n), p && other(p)].filter((x): x is string => !!x);
  if (out.length < 2) out.push(out.length ? "make it blue" : "make it bigger, or make it blue"); const all = out.join(", or "); return all.charAt(0).toUpperCase() + all.slice(1);
}
