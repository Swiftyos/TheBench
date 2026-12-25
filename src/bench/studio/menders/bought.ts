// Whether a shop sells the board or sheet that a change asks for. Plywood 11 mm thick would put a lot of things right, but nobody can buy it.
import { material } from "../../materials";
import { comesIn } from "../../materials/forms";
import type { Made } from "../plan";

/** Sold by the sheet, and used as thick as it comes. Solid wood can be planed down and a print is any size at all. */
const SHEETS = new Set(["board", "plastic", "metal", "softmetal"]);
/** Two thicknesses a shop would call the same, mm. */
const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.3, b * 0.05);
/** The sheets in a design that no shop has, by what they are and how thick. */
function odd(b: Made): Map<string, string> {
  const out = new Map<string, string>();
  b.m.items.forEach((x, n) => {
    const m = x.mat && !x.own && !/^(buy|print|knit|cook|fold)$/.test(x.how) ? material(x.mat) : undefined;
    if (!m || !SHEETS.has(m.in)) return;
    const { lo, hi, volume } = b.bulk[n],
      [t, w, l] = hi.map((v, k) => v - lo[k]).sort((p, q) => p - q);
    // Flat, and not something hollow or bent that only looks thick.
    if (w < 60 || w < t * 2.5 || volume < t * w * l * 0.4) return;
    const all = comesIn(m, "sheet");
    // Two or three layers glued together are as good as one.
    if (all.length && !all.some((v) => [1, 2, 3].some((k) => same(t, v * k)))) out.set(`${x.mat} ${Math.round(t * 10)}`, `there's no ${m.name.toLowerCase()} ${Math.round(t * 10) / 10} mm thick to buy`);
  });
  return out;
}
/** What a change would need that nobody can buy, in words. What the design asked for before the change isn't the change's fault. */
export function unsold(was: Made, now: Made): string | undefined {
  const l = odd(now);
  if (!l.size) return undefined;
  const had = odd(was);
  return [...l].find(([k]) => !had.has(k))?.[1];
}
