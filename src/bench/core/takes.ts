// The small jobs that aren't making a part: sawing a rod to length, cutting a cord, bending a nail, doing up a nut. They take tools as well. A design that asks for one nobody has ticked can't be built, however good its parts are.
import { TOOLS, type ToolId } from "../materials/tools";
import { toolCost } from "../materials/workshop";
import type { Answer, Join, JoinId, No, Workshop } from "./types";

/** Any one of these does it, the best first. */
export const SAWS: ToolId[] = ["hacksaw", "grinder", "rotarytool"], SMOOTHS: ToolId[] = ["files", "grinder", "rotarytool", "sandblock"], SNIPS: ToolId[] = ["scissors", "craftknife", "pliers"], RULES: ToolId[] = ["tape", "rule", "caliper"];
/** One thing to do by hand, and the tools that could each do it. */
export type Takes = { /** "saw the M8 threaded rod" */ to: string; any: readonly ToolId[]; /** The size of key, bit or spanner, mm. */ size?: number };

const DO: Partial<Record<JoinId, string>> = { screw: "drive its screws", woodscrew: "drive its screws", bolt: "do up its bolts", nut: "do up its nuts", grub: "do up its set screws", insert: "melt its brass inserts in", press: "press its parts home" };
const low = (t: string) => (/^[A-Z][a-z]/.test(t) || /^A /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t), big = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const an = (t: ToolId) => { const n = low(TOOLS[t].name); return /s$/.test(n) && !/^set /.test(n) ? n : `${/^[aeiou]/.test(n) ? "an" : "a"} ${n}`; };

/** Everything the blocks themselves ask somebody to do with a tool. What it takes to make the parts comes from whoever works those out. */
export function takes(d: Pick<Answer, "things" | "mates">): Takes[] {
  const out: Takes[] = [], put = (x: Takes) => { if (!out.some((y) => y.to === x.to && y.size === x.size && y.any.join() === x.any.join())) out.push(x); };
  const join = (j?: Pick<Join, "how" | "tool" | "undo" | "size"> | null) => { if (j?.tool && j.undo !== "hand") put({ to: DO[j.how] ?? "put it together", any: [j.tool], ...(j.size ? { size: j.size } : {}) }); };
  for (const { thing: t } of d.things) {
    for (const p of t.pieces) if (p.cut && !p.own) {
      const what = low((p.search ?? p.name).replace(/ \d+(\.\d+)? m$/, "")); put({ to: `measure the ${what}`, any: RULES }); put({ to: `${p.soft ? "cut" : "saw"} the ${what}`, any: p.soft ? SNIPS : SAWS }); if (!p.soft) put({ to: `file the ends of the ${what}`, any: SMOOTHS });
    }
    for (const s of t.says ?? []) for (const any of s.takes ?? []) put({ to: low(s.title), any });
    for (const j of t.joins ?? []) join(j);
  }
  for (const m of d.mates) join(m.join); return out;
}
/** The one of theirs they'd use for each, with the sizes it takes. */
export const theirs = (l: Takes[], shop: Pick<Workshop, "tools">): { tool: ToolId; sizes?: number[] }[] => l.flatMap((x) => { const tool = x.any.find((t) => shop.tools.includes(t)); return tool ? [{ tool, ...(x.size ? { sizes: [x.size] } : {}) }] : []; });
/** Says no when there's something that nothing they've ticked can do, and names the cheapest tools that could. */
export function lacks(d: Pick<Answer, "things" | "mates">, shop: Workshop): No | undefined {
  const l = takes(d).filter((x) => !x.any.some((t) => shop.tools.includes(t))); if (!l.length) return undefined;
  const get: ToolId[] = []; for (const x of l) if (!x.any.some((t) => get.includes(t))) get.push([...x.any].sort((a, b) => toolCost(a) - toolCost(b))[0]);
  const cost = Math.round(get.reduce((s, t) => s + toolCost(t), 0)), dos = [...new Set(l.map((x) => x.to))].filter((x, _, all) => !all.some((y) => y.startsWith("saw the ") && x === y.replace("saw", "file the ends of"))), said = dos.length > 3 ? [...dos.slice(0, 2), `do ${dos.length - 2} more things`] : dos;
  return { no: `You'd have to ${and(said)}, and nothing you've ticked can do that.`, ...(get.length === 1 ? { buy: get[0] } : {}), would: [{ do: "tool", says: `${big(and(get.map(an)))} would do it, about $${cost}.`, tool: get[0], cost }] };
}
