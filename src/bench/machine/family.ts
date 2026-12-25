// What a family of machines is: a few choices a person (or a small model) can make, and code that works out the rest.
import type { Kernel } from "../geometry";
import type { Engine } from "../sim/engine";
import type { Must } from "../studio/plan";
import type { Machine } from "./model";
import type { Shop } from "../materials/shop";
export type Value = number | string | boolean;
export type Set = Record<string, Value>;
/** The choices somebody made, as against the ones left to follow from them. */
export type Given = ReadonlySet<string>;
export type Slot = { id: string; name: string; says: string } & ({ min: number; max: number; step: number; unit?: string; usual: number; /** Its usual when that hangs on the other choices: a pouch isn't as big as a tote bag. */ usually?: (now: Set, given?: Given) => number; /** Most it can be with the other choices as they are. */ most?: (now: Set, given?: Given) => number } | { pick: Record<string, string>; usual: string; /** Its usual when that hangs on the other choices: a heavier load wants another kind of frame. */ usually?: (now: Set, given?: Given) => string; /** Which of them make sense with the other choices as they are. */ can?: (now: Set, given?: Given) => string[] } | { yes: true; usual: boolean });
export type Ready = { ask: string; name: string; blurb: string; set: Set; look: { color: string; accent: string; label: string } };
export type Family = { id: string; name: string; /** For the small model: what this is, in a few words. */ what: string; slots: Slot[]; build(set: Set, look: { color: string; accent: string; label: string }, e: Engine, /** The solid modeller, for a design that has to see what's left of a piece. */ kernel?: Kernel, /** Their workshop, when the design should go by it. */ shop?: Shop): Machine; ready: Ready[]; /** Only ever simulated, with the reason. */ only?: string; /** Its settings are what it has to do, so nothing but the person may change them: no search, and no fix. This gives the promises they come to, from the ones somebody chose. */ holds?: (now: Set, said: Iterable<string>, was: Must[]) => Must[]; /** Why it came out as it did, for the log. */ whys?: (now: Set, e: Engine) => { what: string; pick: string; because: string }[] };
/** Which choices were really made: there, and something this family knows. */
export const givenIn = (f: Pick<Family, "slots">, from: Record<string, unknown>): Given => new Set(f.slots.filter((s) => { const v = from[s.id]; return "pick" in s ? v !== undefined && Object.hasOwn(s.pick, String(v)) : "yes" in s ? v !== undefined : typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && !!v.trim() && Number.isFinite(Number(v)); }).map((s) => s.id));
/** Makes any set of choices valid: right types, in range, nothing extra. */
export function settle(f: Pick<Family, "slots">, raw: unknown): Set {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, out: Set = {}, given = givenIn(f, from);
  for (const s of f.slots) { const v = from[s.id]; if ("yes" in s) out[s.id] = typeof v === "boolean" ? v : typeof v === "string" ? /^(true|yes|1)$/i.test(v) : s.usual; else if ("pick" in s) out[s.id] = v !== undefined && Object.hasOwn(s.pick, String(v)) ? String(v) : s.usual; else { const n = typeof v === "string" && v.trim() ? Number(v) : v; out[s.id] = typeof n === "number" && Number.isFinite(n) ? Math.round((Math.min(s.max, Math.max(s.min, n)) - s.min) / s.step) * s.step + s.min : s.usual; if (typeof out[s.id] === "number") out[s.id] = Math.round((out[s.id] as number) * 1e6) / 1e6; } }
  const step = (s: { min: number; max: number; step: number }, n: number) => Math.round((Math.round((Math.min(s.max, Math.max(s.min, n)) - s.min) / s.step) * s.step + s.min) * 1e6) / 1e6;
  for (const s of f.slots) if ("pick" in s && (s.can || s.usually)) { const ok = s.can?.(out, given) ?? Object.keys(s.pick); if (s.usually && (!given.has(s.id) || !ok.includes(String(out[s.id])))) out[s.id] = s.usually(out, given); if (!ok.includes(String(out[s.id]))) out[s.id] = ok[0]; }
  for (const s of f.slots) if ("min" in s && s.usually) { const v = from[s.id]; if (!(typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && v.trim() && Number.isFinite(Number(v)))) out[s.id] = step(s, s.usually(out, given)); }
  for (const s of f.slots) if ("min" in s && s.most) out[s.id] = step(s, Math.min(Number(out[s.id]), s.most(out)));
  return out;
}
