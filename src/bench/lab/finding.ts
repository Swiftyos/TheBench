// What every analysis hands back, whatever it worked out. One shape, so one screen can show them all and a small model can read any of them.
import type { Built } from "../machine/model";

export type Finding = {
  id: string; /** What was looked at: "Shoulder bracket, fatigue". */ name: string; /** The piece of a from-scratch design it's about, `Item.piece`, when it's about one, so the page can show it there. */ piece?: string;
  value: number; limit: number; unit: string; /** Is more of it good or bad? */ better: "less" | "more";
  ok: boolean; /** How many times better than it has to be. Under 1 fails. */ margin: number;
  /** One plain sentence with the answer in it. */ says: string;
  /** How it was worked out, in a few words, and the sums line by line for anyone who wants them. */ how: string; sums?: [string, string][];
  /** Things to change that would help most, already worked out by code. */ fixes?: { says: string; change: Record<string, number | string>; margin: number }[];
  /** Only a suggestion: something to do before or while building it. Nothing about the design has failed, whatever `ok` says, so don't count it with the checks. */ advice?: true;
  /** Where the method or the numbers came from. */ source?: string; /** What this doesn't cover. */ limits?: string;
  /** True when the run could not be assessed because its input was invalid. */ unchecked?: true;
  /** For parts that hit each other: which, by their keys, the worst first. And how far each joint can go before they do, radians, or metres for a slide. */ pairs?: [string, string][]; room?: { joint: string; lo: number; hi: number }[];
  /** Lines to plot: named, with units on both axes. */ plots?: { name: string; x: string; y: string; log?: "x" | "y" | "both"; lines: { name: string; at: [number, number][] }[]; marks?: { x?: number; y?: number; says: string }[] }[];
};
export const margin = (value: number, limit: number, better: "less" | "more") => (better === "less" ? limit / Math.max(1e-12, value) : value / Math.max(1e-12, limit));
export const finding = (f: Omit<Finding, "ok" | "margin">): Finding => { const m = margin(f.value, f.limit, f.better); return { ...f, margin: m, ok: m >= 1 }; };
/** Remembers what was worked out about a machine for as long as its shapes last. New colours make a new build with the same shapes, and the answer still stands; new joints, steps, shopping or ways of holding things ask for a new one. */
export const remember = <T>() => { const had = new WeakMap<Built["shapes"], { m: Built["m"]; it: T }>(); return { get: (b: Built): T | undefined => { const h = had.get(b.shapes); return h && (["links", "steps", "extras", "slack"] as const).every((k) => h.m[k] === b.m[k]) ? h.it : undefined; }, set: (b: Built, it: T): T => { had.set(b.shapes, { m: b.m, it }); return it; } }; };
