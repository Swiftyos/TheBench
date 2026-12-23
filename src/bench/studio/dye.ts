// Colours in somebody's own words: "make it navy", "blue legs and a white head", "the lid #3a7f21". Code reads all of it, so no model is asked and it's done at once.
import { dyed, meant, nameOf, rowsOf, SWATCHES, type Paints, type Row } from "../machine/paint";
import { COLORS } from "../spec";
import type { Made, Plan } from "./plan";

const NAMES: Record<string, string> = { ...Object.fromEntries(SWATCHES.map(([n, c]) => [n.toLowerCase(), c])), ...COLORS, gray: COLORS.grey, cream: "#ece5cf", beige: "#d8c294", gold: "#c9a24b", silver: "#c4c6c8", turquoise: "#1f8f8a", violet: "#6c42b5", maroon: "#7d2233", tan: "#d8c294", "dark-blue": "#22335f", "light-blue": "#8cc8f2", "dark-red": "#7d2233", "dark-green": "#1f5a3a", "light-green": "#8fcf8a", "dark-grey": "#4a4a47", "light-grey": "#c2c1ba" };
const STOP = new Set(", and with but then plus or while".split(" ")), LINK = new Set("to be in is are a an the its my all of for on at should painted coloured colored made".split(" ")), TRIM = /^(?:accents?|trims?|stripes?|details?|edges?|highlights?|second)$/, EVERY = /\b(?:everything|all over|all of it|the whole (?:thing|lot))\b/;
/** Words that can stand round a colour and still say nothing else. */
const FILL = new Set("make turn paint colour color colours colors dye print give have has had want wants i i'd id like would should could can you we let lets let's keep instead now just also please it it's its the this that a an to be in is are and with but all over of on my one thing whole lot everything get do change set put version bright then painted coloured colored for me so".split(" "));
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const tokens = (words: string) => words.toLowerCase().replace(/\b(dark|light) (blue|red|green|gr[ea]y)\b/g, (_, a, b) => `${a}-${b === "gray" ? "grey" : b}`).replace(/[^a-z0-9#'\-,;.]+/g, " ").replace(/[,;.](?=\s|$)/g, " , ").split(/\s+/).filter(Boolean);

const hex = (w: string) => (Object.hasOwn(NAMES, w) ? NAMES[w] : /^#[0-9a-f]{6}$/.test(w) ? w : null);
/** Is there a colour in it at all? */
export const tinted = (words: string) => tokens(words).some((w) => hex(w) !== null);
export type Dyes = { look: Plan["look"]; /** What was changed, in a few words. */ pick: string; /** They said nothing about anything else. */ only: boolean };
/** Null when no colour is meant, so "a rack for red wine" stays as it is. */
export function dyes(b: Made, p: Plan, words: string): Dyes | null {
  const T = tokens(words), at = T.flatMap((w, i) => (hex(w) ? [i] : [])); if (!at.length) return null;
  const rows = rowsOf(b, p.look), used = new Set(at), own = new Set(`${p.name} ${p.ask} ${p.works} ${p.sort} ${p.way}`.toLowerCase().split(/[^a-z]+/)), hits: { rows: Row[]; c: string }[] = [], whole: string[] = [], trims: string[] = [];
  /** The part named by the few words before a colour, or after it. The longest name that fits. */
  const by = (i: number, d: 1 | -1): { rows: Row[]; l: number[] } | null => { const l: number[] = []; for (let j = i + d; T[j] && l.length < 3 && !STOP.has(T[j]) && !used.has(j); j += d) { if (!LINK.has(T[j])) l.push(j); else if (l.length) break; } for (let n = l.length; n; n--) { const k = l.slice(0, n).sort((x, y) => x - y), r = meant(k.map((x) => T[x]).join(" "), rows); if (r.length) return { rows: r, l: k }; } return null; };
  at.forEach((i, n) => {
    const c = hex(T[i])!, after = by(i, 1), next = at[n + 1]; if (after && next !== undefined && !by(next, 1) && by(next, -1)?.l.some((x) => after.l.includes(x))) return; // "The blue legs red": the second one's the one they want.
    const got = by(i, -1) ?? after, to = T[i + 1], from = T[i - 1]; if (got) { got.l.forEach((x) => used.add(x)); hits.push({ rows: got.rows, c }); return; }
    if (to && TRIM.test(to)) { used.add(i + 1); trims.push(c); } else if (from && TRIM.test(from)) { used.add(i - 1); trims.push(c); }
    // On its own it's for all of it. In front of something else it's probably about that: red wine, a white wall.
    else if (!to || STOP.has(to) || FILL.has(to) || hex(to) || own.has(to)) { if (to && own.has(to)) used.add(i + 1); whole.push(c); } else used.delete(i);
  });
  if (!hits.length && !whole.length && !trims.length) return null; const look = { ...p.look }, main = whole[0], second = whole[1] ?? trims[0]; let parts: Paints = { ...p.look.parts };
  /** Something that takes the new main colour stops having one of its own. */
  const loose = (was: string) => { for (const r of rows) if (r.was === was.toLowerCase()) for (const k of r.keys) delete parts[k]; };
  if (main && EVERY.test(words.toLowerCase())) for (const r of rows) parts = dyed(parts, r, main); else if (main) { loose(p.look.color); look.color = main; if (!second && look.accent.toLowerCase() === main) { loose(p.look.accent); look.accent = p.look.color; } } if (second) { loose(p.look.accent); look.accent = second; }
  for (const h of hits) for (const r of h.rows) if (main || second) for (const k of r.keys) parts[k] = h.c; else parts = dyed(parts, r, h.c);
  if (Object.keys(parts).length) look.parts = parts; else delete look.parts; const say = (c: string) => low(nameOf(c)), told = [...(main ? [[say(main), ...(second ? [say(second)] : [])].join(" with ")] : second ? [`${say(second)} trim`] : []), ...hits.map((h) => `${and(h.rows.map((r) => low(r.name)))} ${say(h.c)}`)];
  return { look, pick: cap(told.join(", ")), only: T.every((w, i) => used.has(i) || w === "," || FILL.has(w)) };
}
