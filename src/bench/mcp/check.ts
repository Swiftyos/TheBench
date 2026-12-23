// Checks what a model sent against a tool's schema. Mistakes come back all at once, in words a small model can act on, and harmless ones ("5" for 5) are put right.
type S = Record<string, any>;
const has = Object.hasOwn, KINDS = ["object", "array", "string", "number", "integer", "boolean", "null"], KNOWN = new Set("type enum const minimum maximum exclusiveMinimum exclusiveMaximum multipleOf minLength maxLength pattern items minItems maxItems uniqueItems properties required additionalProperties anyOf default title description examples format".split(" "));
export const plain = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const kinds = (s: S): string[] => (s.type === undefined ? [] : [s.type].flat()), is = (v: unknown, k: string) => (k === "object" ? plain(v) : k === "array" ? Array.isArray(v) : k === "null" ? v === null : k === "integer" ? Number.isInteger(v) : k === "number" ? typeof v === "number" && Number.isFinite(v) : typeof v === k);

/** Refuses a schema with a word in it that isn't checked below, so a tool never believes it's guarded when it isn't. */
export function vet(s: unknown, at = "the input"): void {
  if (!plain(s)) throw new Error(`${at} needs a schema.`); for (const k of Object.keys(s)) if (!KNOWN.has(k)) throw new Error(`${at} uses "${k}", which nothing here checks.`); for (const k of kinds(s)) if (!KINDS.includes(k)) throw new Error(`${at} has the type "${k}", which isn't one.`);
  for (const [k, v] of Object.entries(s.properties ?? {})) vet(v, `${at}, ${k}`); if (s.items) vet(s.items, `${at}, its items`); if (plain(s.additionalProperties)) vet(s.additionalProperties, `${at}, its other names`); s.anyOf?.forEach((x: unknown) => vet(x, at)); for (const k of s.required ?? []) if (!has(s.properties ?? {}, k)) throw new Error(`${at} requires "${k}" but doesn't describe it.`);
}

const some = (list: unknown[], most = 40) => list.slice(0, most).map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join(", ") + (list.length > most ? ` and ${list.length - most} more` : "");
const seen = (v: unknown) => { const t = JSON.stringify(v) ?? "nothing"; return t.length > 60 ? t.slice(0, 57) + "..." : t; };
/** What a schema wants, to finish the sentence "it must be ...". */
export function wants(s: S, deep = 0): string {
  if (has(s, "const")) return JSON.stringify(s.const); if (s.enum) return `one of: ${some(s.enum)}`; if (s.anyOf) return s.anyOf.map((x: S) => wants(x, deep + 1)).join(", or ");
  const lo = s.minimum, hi = s.maximum, over = s.exclusiveMinimum, under = s.exclusiveMaximum, range = [lo !== undefined && hi !== undefined ? ` from ${lo} to ${hi}` : lo !== undefined ? `, ${lo} or more` : hi !== undefined ? `, ${hi} or less` : "", over !== undefined ? `, above ${over}` : "", under !== undefined ? `, below ${under}` : "", s.multipleOf && s.multipleOf !== 1 ? `, in steps of ${s.multipleOf}` : ""].join(""), a = s.minItems, b = s.maxItems, few = a !== undefined && a === b ? `${a} ` : "", span = few ? "" : a && b !== undefined ? `, ${a} to ${b} of them` : a ? `, at least ${a}` : b !== undefined ? `, at most ${b}` : "";
  return kinds(s).map((k) => {
    if (k === "number" || k === "integer") return (k === "integer" ? "a whole number" : "a number") + range; if (k === "boolean") return "true or false"; if (k === "null") return "null";
    if (k === "string") return "text" + (s.minLength && s.maxLength !== undefined ? ` of ${s.minLength} to ${s.maxLength} characters` : s.minLength > 1 ? ` of at least ${s.minLength} characters` : s.minLength ? " that isn't empty" : s.maxLength !== undefined ? ` of at most ${s.maxLength} characters` : "") + (s.pattern ? (s.examples ? ` like ${JSON.stringify(s.examples[0])}` : ` matching ${s.pattern}`) : "");
    if (k === "array") { const t = s.items && kinds(s.items)[0]; return `a list${few || t ? " of " : ""}${few}${!s.items ? (few ? "things" : "") : s.items.enum || s.items.anyOf ? `things, each ${wants(s.items, deep + 1)}` : t === "number" || t === "integer" ? `${t === "integer" ? "whole " : ""}numbers` : t === "string" ? "texts" : t === "object" && deep < 3 ? `things like ${wants(s.items, deep + 1)}` : "things"}${span}${s.uniqueItems ? ", all different" : ""}`; }
    const p = Object.entries((s.properties ?? {}) as Record<string, S>); return p.length && deep < 3 ? `{ ${p.map(([n, v]) => `${n}${s.required?.includes(n) ? "" : "?"}: ${wants(v, deep + 1)}`).join(", ")} }` : "a set of named values";
  }).join(", or ") || "anything";
}
/** The one in the list that was probably meant. */
export function near(word: string, list: string[]): string | undefined {
  // Counts the letters to add, drop, change or swap with their neighbour.
  const a = word.toLowerCase(), far = (b: string) => { let old: number[] = [], row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1); } old = row; row = next; } return row[b.length]; };
  if (!a || a.length > 80) return; const [best] = list.map((l) => { const b = l.toLowerCase(); return { l, n: b.length > 2 && a.length > 2 && (b.includes(a) || a.includes(b)) ? 1 : far(b) }; }).sort((x, y) => x.n - y.n); return best && best.n < a.length && best.n <= Math.max(1, Math.min(3, a.length / 3)) ? best.l : undefined;
}
const maybe = (word: unknown, list: unknown[]) => { const n = typeof word === "string" ? near(word, list.filter((x): x is string => typeof x === "string")) : undefined; return n ? ` Did you mean ${n}?` : ""; };
/** Turns a near miss into the real thing where nothing is lost by it. */
function mend(v: unknown, to: string[]): unknown {
  if (typeof v === "string") { const t = v.trim(); for (const k of to) { if ((k === "number" || k === "integer") && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) && is(Number(t), k)) return Number(t); if (k === "boolean" && /^(true|false)$/i.test(t)) return t.toLowerCase() === "true"; if ((k === "array" && t[0] === "[") || (k === "object" && t[0] === "{")) try { const x = JSON.parse(t); if (is(x, k)) return x; } catch { /* not that, then */ } } }
  else if ((typeof v === "number" || typeof v === "boolean") && to.includes("string")) return String(v); return v;
}
const same = (v: unknown) => String(v).toLowerCase().replace(/[\s_-]+/g, "");
function fix(s: S, v: unknown, at: string, wrong: string[]): unknown {
  const no = (more = "") => { wrong.push(`\`${at}\` must be ${wants(s)}. You sent ${seen(v)}.${more}`); return v; };
  if (s.anyOf) { for (const x of s.anyOf as S[]) { const miss: string[] = [], out = fix(x, v, at, miss); if (!miss.length) return out; } return no(); }
  if (has(s, "const")) return same(v) === same(s.const) ? s.const : no(); if (s.enum) { if (s.enum.includes(v)) return v; const hits = s.enum.filter((x: unknown) => same(x) === same(v)); return hits.length === 1 ? hits[0] : no(maybe(v, s.enum)); }
  const to = kinds(s); if (to.length && !to.some((k) => is(v, k))) { const m = mend(v, to); if (!to.some((k) => is(m, k))) return no(typeof v === "string" && /^\s*[-+]?[\d.]+\s*\S+\s*$/.test(v) && to.some((k) => k === "number" || k === "integer") ? " Leave the units off." : ""); v = m; }
  if (typeof v === "number") { const step = s.multipleOf ? v / s.multipleOf : 0; if (v < (s.minimum ?? -Infinity) || v > (s.maximum ?? Infinity) || v <= (s.exclusiveMinimum ?? -Infinity) || v >= (s.exclusiveMaximum ?? Infinity) || Math.abs(step - Math.round(step)) > 1e-9 * Math.max(1, Math.abs(step))) return no(); }
  if (typeof v === "string") { const n = (s.minLength ?? s.maxLength) === undefined ? 0 : [...v].length; if (n < (s.minLength ?? 0) || n > (s.maxLength ?? Infinity) || (s.pattern && !new RegExp(s.pattern, "u").test(v))) return no(); }
  if (Array.isArray(v)) { if (v.length < (s.minItems ?? 0) || v.length > (s.maxItems ?? Infinity) || (s.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size < v.length)) return no(` That has ${v.length}.`); return s.items ? v.map((x, i) => fix(s.items, x, `${at}[${i}]`, wrong)) : v; }
  if (plain(v) && (s.properties || s.required || s.additionalProperties !== undefined)) return named(s, v, at ? at + "." : "", wrong); return v;
}
function named(s: S, v: Record<string, unknown>, at: string, wrong: string[]): Record<string, unknown> {
  const p = (s.properties ?? {}) as Record<string, S>, must = (s.required ?? []) as string[], out: [string, unknown][] = [];
  for (const [k, x] of Object.entries(v)) { if (has(p, k)) { if (x === null && !must.includes(k) && !kinds(p[k]).includes("null")) continue; out.push([k, fix(p[k], x, at + k, wrong)]); } else if (plain(s.additionalProperties)) out.push([k, fix(s.additionalProperties, x, at + k, wrong)]); else if (s.additionalProperties === false) wrong.push(`\`${at}${k}\` isn't something it takes.${maybe(k, Object.keys(p))}`); else out.push([k, x]); }
  for (const k of must) if (!has(v, k)) wrong.push(`\`${at}${k}\` is missing: it must be ${wants(p[k])}.`); for (const [k, x] of Object.entries(p)) if (!has(v, k) && has(x, "default")) out.push([k, structuredClone(x.default)]);
  return Object.fromEntries(out); // Made this way because a plain copy would let a name like __proto__ change the object itself.
}
/** The arguments with small slips put right and defaults filled in, and everything that's still wrong. */
export function check(schema: S, args: Record<string, unknown>): { args: Record<string, unknown>; wrong: string[] } { const wrong: string[] = []; return { args: named(schema, args, "", wrong), wrong }; }
/** One line on what a tool takes, to go under a list of mistakes. */
export function takes(schema: S): string { const p = Object.entries((schema.properties ?? {}) as Record<string, S>), must = schema.required ?? []; return p.length ? "It takes " + p.sort((a, b) => +must.includes(b[0]) - +must.includes(a[0])).map(([k, v]) => `\`${k}\` (${wants(v)}${must.includes(k) ? "" : "; you can leave it out"})`).join(", ") + "." : "It takes no arguments."; }
