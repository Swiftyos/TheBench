// Finding something in the library by what somebody calls it. The best comes first: by its name, then by its other names, then by what it says about itself.
import type { Listed } from "../studio/work";

const SMALL = new Set("a an the my our your some of for with to and or in on that which i want make".split(" "));
const cut = (t: string) => t.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter(Boolean), one = (w: string) => (w.length < 4 ? w : w.replace(/(ss|sh|ch|x|z)es$/, "$1").replace(/([^s'u])s$/, "$1"));
/** What a kind is called on the page. */
export const kindName = (k: string) => ({ rc: "Radio control" })[k] ?? k.replace(/^./, (c) => c.toUpperCase());
type Word = [as: string, one: string]; type Words = { names: Word[][]; /** Each name as a whole. */ whole: string[]; rest: Word[] }; const had = new WeakMap<Listed, Words>();
/** Its names and what's said about it, cut into words once. */
const wordsOf = (k: Listed): Words => { let w = had.get(k); if (!w) { const both = (t: string) => cut(t).map((x): Word => [x, one(x)]), names = [k.name, ...k.also].map(both); had.set(k, (w = { names, whole: names.map((n) => n.map((x) => x[1]).join(" ")), rest: [...both(kindName(k.kind)), ...both(k.works)] })); } return w; };
/** Every one with all of those words in it. Nothing typed is everything, as it lies. */
export function find(l: Listed[], q: string): Listed[] {
  const all = cut(q), said = all.filter((w) => !SMALL.has(w)), want = (said.length ? said : all).map(one), as = want.join(" "); if (!want.length) return l;
  /* A whole word counts for more than the beginning of one: "car" is a car before it's a card. */ const has = (words: Word[], w: string) => (words.some((x) => x[1] === w) ? 1 : words.some((x) => x[0].startsWith(w)) ? 0.75 : 0);
  return l.flatMap((k) => { const { names, whole, rest } = wordsOf(k); let sum = whole.includes(as) ? 20 : 0; for (const w of want) { const hit = Math.max(4 * has(names[0], w), 2.5 * Math.max(0, ...names.slice(1).map((n) => has(n, w))), has(rest, w)); if (!hit) return []; sum += hit; } return [{ k, sum }]; }).sort((a, b) => b.sum - a.sum || a.k.name.length - b.k.name.length || a.k.name.localeCompare(b.k.name)).map((x) => x.k);
}
