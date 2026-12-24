// Every fit in a machine, judged.
import type { Built } from "../../machine/model";
import { STUFF } from "../../machine/stuff";
import { finding, remember, type Finding } from "../finding";
import { oneIn, type Way, HOLDS, wayOf, mm2 } from "./sizes";
import { stack } from "./chains";
import { type Verdict, type Fit, lower, cap, type Look } from "./shapes";
import { beginWalk } from "./walk";
import { boughtInMade, samePlace, lidsAndShelves, throughEachOther, forksAndPosts } from "./search";
import { screwHoles } from "./screws";

/** Goes through a machine and finds the fits that matter, from its real shapes. What the drawing doesn't show is left out, not guessed. */
export function fits(b: Built, o: Look = {}): (Finding & { fit: Fit })[] { const had = o.printer ? undefined : WALKED.get(b); if (had) return had; const f = b.m.only ? [] : walk(b, o); return o.printer ? f : WALKED.set(b, f); }
/** The walk takes a moment and several analyses want it, so it's kept for as long as the build is. */
const WALKED = remember<(Finding & { fit: Fit })[]>();
function walk(b: Built, o: Look): (Finding & { fit: Fit })[] {
  const c = beginWalk(b, o); boughtInMade(c); samePlace(c); lidsAndShelves(c); throughEachOther(c); forksAndPosts(c); screwHoles(c);
  const { out } = c;
  const RANK: Verdict[] = ["won't go", "hits", "needs sanding", "may rub", "rattles", "goes in by hand", "turns freely"], ids = new Map<string, number>();
  return [...out.values()].sort((p, q) => RANK.indexOf(p.verdict) - RANK.indexOf(q.verdict) || q.count - p.count).map(({ spin, say, told, cures: own, ...f }) => {
    const st = stack(f.chain, { tries: 0 }), { least = 0, most = Infinity } = f.chain, slug = `fit-${f.what.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, n = (ids.get(slug) ?? 0) + 1; ids.set(slug, n); void spin;
    const whole = lower(f.b.split(",")[0]), where = f.b && !f.what.toLowerCase().includes(whole.toLowerCase()) ? `, ${whole}` : "", odds = told ? "" : f.verdict === "needs sanding" ? ` ${cap(oneIn(f.tight))} come out too tight.` : f.verdict === "rattles" && f.loose < 0.995 ? ` ${cap(oneIn(f.loose))} come out loose.` : "";
    return { ...finding({ id: n > 1 ? `${slug}-${n}` : slug, name: `${f.what}${where}`, ...(told ?? { value: 1.645 * st.sd, limit: Math.min(st.mean - least, most - st.mean), unit: "mm", better: "less" as const }), says: [`${cap(f.verdict)}.`, f.count > 1 ? `${f.count} of them.` : "", say ?? "", told || f.verdict === "hits" ? "" : Math.abs(f.drawn) < 0.005 ? `Drawn the same size, with nothing to spare. It lands between ${mm2(f.likely[0])} and ${mm2(f.likely[1])}.${odds}` : f.drawn < 0 ? (f.verdict === "goes in by hand" ? `Drawn ${mm2(-f.drawn)} mm under size, so a light press holds it.` : `Drawn ${mm2(-f.drawn)} mm too tight.`) : `Drawn with ${mm2(f.drawn)} mm to spare, it lands between ${mm2(f.likely[0])} and ${mm2(f.likely[1])}.${odds}`, f.todo ? `${f.todo}.` : ""].filter(Boolean).join(" "),
      how: told ? "Read off the real shapes and the build steps" : "Measured between the real shapes, then spread by what each way of making things holds", sums: [["Parts", `${f.a}${f.b ? ` and ${lower(f.b)}` : ""}`], ...(told ? [] : ([["Room as drawn", `${mm2(f.drawn)} mm`], ["Likely room", `${mm2(f.likely[0])} to ${mm2(f.likely[1])} mm`], ["Wanted", `${mm2(least)}${most === Infinity ? " mm or more" : ` to ${mm2(most)} mm`}`], ...f.chain.sizes.map((s): [string, string] => [cap(s.name), `${mm2(s.mm)} mm ±${s.plus.toFixed(2)}${s.off ? `, usually ${mm2(Math.abs(s.off))} ${s.off < 0 ? "small" : "big"}` : ""}`])] as [string, string][]))],
      ...((own ?? st.fixes).length && !told && !["goes in by hand", "turns freely"].includes(f.verdict) ? { fixes: own ?? st.fixes } : {}), limits: "Bought parts are drawn from their catalogue size. Measure yours before you make anything to fit round it." }), fit: f };
  });
}
/** What the materials in a machine hold, one line each, for the making notes. */
export const making = (b: Built): string[] => [...new Set(b.m.items.filter((i) => i.how !== "buy" && i.how !== "sew" && !i.own).map((i) => `${wayOf(i)}|${i.mat}`))].map((k) => { const [w, m] = k.split("|") as [Way, keyof typeof STUFF]; return `${STUFF[m].name}, ${HOLDS[w].name.toLowerCase()}: ${HOLDS[w].says}`; });
