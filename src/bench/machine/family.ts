// What a family of machines is: a few choices a person (or a small model) can make, and code that works out the rest.
import type { Engine } from "../sim/engine";
import type { Machine } from "./model";
export type Value = number | string | boolean;
export type Set = Record<string, Value>;
export type Slot = { id: string; name: string; says: string } & ({ min: number; max: number; step: number; unit?: string; usual: number; /** Its usual when that hangs on the other choices: a pouch isn't as big as a tote bag. */ usually?: (now: Set) => number } | { pick: Record<string, string>; usual: string; /** Which of them make sense with the other choices as they are. */ can?: (now: Set) => string[] } | { yes: true; usual: boolean });
export type Ready = { ask: string; name: string; blurb: string; set: Set; look: { color: string; accent: string; label: string } };
export type Family = { id: string; name: string; /** For the small model: what this is, in a few words. */ what: string; slots: Slot[]; build(set: Set, look: { color: string; accent: string; label: string }, e: Engine): Machine; ready: Ready[]; /** Only ever simulated, with the reason. */ only?: string };
/** Makes any set of choices valid: right types, in range, nothing extra. */
export function settle(f: Pick<Family, "slots">, raw: unknown): Set {
  const from = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>, out: Set = {};
  for (const s of f.slots) { const v = from[s.id]; if ("yes" in s) out[s.id] = typeof v === "boolean" ? v : typeof v === "string" ? /^(true|yes|1)$/i.test(v) : s.usual; else if ("pick" in s) out[s.id] = v !== undefined && Object.hasOwn(s.pick, String(v)) ? String(v) : s.usual; else { const n = typeof v === "string" && v.trim() ? Number(v) : v; out[s.id] = typeof n === "number" && Number.isFinite(n) ? Math.round((Math.min(s.max, Math.max(s.min, n)) - s.min) / s.step) * s.step + s.min : s.usual; if (typeof out[s.id] === "number") out[s.id] = Math.round((out[s.id] as number) * 1e6) / 1e6; } }
  const step = (s: { min: number; max: number; step: number }, n: number) => Math.round((Math.round((Math.min(s.max, Math.max(s.min, n)) - s.min) / s.step) * s.step + s.min) * 1e6) / 1e6;
  for (const s of f.slots) if ("pick" in s && s.can) { const ok = s.can(out); if (!ok.includes(String(out[s.id]))) out[s.id] = ok[0]; }
  for (const s of f.slots) if ("min" in s && s.usually) { const v = from[s.id]; if (!(typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && v.trim() && Number.isFinite(Number(v)))) out[s.id] = step(s, s.usually(out)); }
  return out;
}
