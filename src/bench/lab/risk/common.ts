// What the others in this folder share.
import type { Item } from "../../machine/model";

export const G = 9.80665, AIR = 1.225, r0 = Math.round, say = (v: number) => Number(v.toPrecision(Math.abs(v) >= 100 ? 3 : 2)).toLocaleString("en-GB"), cap = (t: string) => t.replace(/^./, (x) => x.toUpperCase()), list = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
export const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], many = (n: number) => NUM[n] ?? String(n), slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const plainName = (i: Item) => { const n = i.name.replace(/\s*\(.*$/, "").split(",")[0] || i.name; return /^[A-Z][a-z]+( [a-z0-9]|$)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n; };
// ---- how long things last ----
/** Gamma function, by Lanczos. */
export const gamma = (x: number): number => { if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x)); const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7], t = x + 6.5; return Math.sqrt(2 * Math.PI) * t ** (x - 0.5) * Math.exp(-t) * g.reduce((a, c, i) => a + c / (x + i), 0.99999999999980993); };
