// What's wrong with a drawing, in words whoever drew it can act on. A model that draws gets these back, with the line and the move that would cure each, until there's nothing left to say.
import type { Kernel } from "../geometry";
import { crowded } from "../lab/clash";
import { sound } from "../lab/any/index";
import { assemble, type Built } from "../machine/model";
import type { Engine } from "../sim/engine";
import { design } from "../things/free";
import { exactly, type Fault } from "./build";
import { drawnOf, type Drawing } from "./idea";
import type { Idea } from "../things/any/way";
import { Wrong } from "./read";

export type Tried = { faults: Fault[]; /** The whole thing put together, unless it couldn't be. */ b?: Built };
const LOOK = { color: "#e9e2cc", accent: "#ff501d", label: "" };
/** Builds a drawn design and says everything that's wrong with it. What the bench cures by itself, like a screw too few, isn't in here. */
export function tried(kernel: Kernel, e: Engine, idea: Idea & { draw: Drawing }): Tried {
  try {
    const d = drawnOf(idea), w = exactly(kernel, d), { m } = design(w, LOOK, { name: idea.name, kernel, known: { ask: idea.ask, works: idea.works, where: idea.where } }), b = assemble(kernel, e, m), faults: Fault[] = [...w.exact.faults], lines = new Map(d.pieces.map((p) => [p.id, p.line])), at = (i: number) => lines.get(m.items[i].piece ?? "");
    for (const c of crowded(kernel, b).slice(0, 4)) if (c.mm3 > 30) faults.push({ says: `The ${m.items[c.a].name.toLowerCase()} and the ${m.items[c.b].name.toLowerCase()} are in each other's way.`, line: at(c.a) });
    // Whether it stands and whether it's safe only mean something once it's all in one piece.
    if (!faults.length) for (const f of sound(b)) if (!f.ok && !(f as { advice?: true }).advice) faults.push({ says: f.says, ...(f.piece && lines.has(f.piece) ? { line: lines.get(f.piece) } : {}) });
    return { faults, b };
  } catch (x) { if (x instanceof Wrong) return { faults: [{ says: `${x.message.charAt(0).toUpperCase()}${x.message.slice(1)}.`.replace(/\.\.$/, "."), ...(x.line ? { line: x.line } : {}) }] }; if (/page should stand still/.test(String(x))) throw x; return { faults: [{ says: x instanceof Error ? x.message : String(x) }] }; }
}
/** One line for each, the way the model is told. */
export const told = (prog: string, l: Fault[], most = 7): string => { const n = prog.split("\n").length; return l.slice(0, most).map((f) => `- ${f.line && f.line <= n ? `Line ${f.line}: ` : ""}${f.says}${f.move ? ` That's translate([${f.move.join(", ")}]) from where it is now.` : ""}`).join("\n"); };
/** The program with a number in front of every line. */
export const numbered = (prog: string): string => prog.split("\n").map((l, i) => `${i + 1}: ${l}`).join("\n");
/** Puts in the lines a model sent back: `12: new text` instead of line 12, `12+: text` after it, and `12:` with nothing after it to drop it. Null when nothing changed. */
export function changed(prog: string, said: string): string | null {
  const fence = said.match(/```[a-z]*\s*\n([\s\S]*?)(?:```|$)/i), lines = prog.split("\n"), now = new Map<number, string>(), more = new Map<number, string[]>(), add = (n: number, t: string) => more.set(n, [...(more.get(n) ?? []), t]); let last = 0;
  for (const l of (fence ? fence[1] : said).split("\n")) { const m = /^\s*(\d+)(\+?)\s*:\s?(.*)$/.exec(l); if (m) { const n = Number(m[1]); last = n; if (m[2] || now.has(n) || n > lines.length) add(n, m[3]); else now.set(n, m[3]); } else if (last && l.trim()) add(last, l); }
  const out = lines.flatMap((l, i) => [now.get(i + 1) ?? l, ...(more.get(i + 1) ?? [])]).concat([...more].filter(([n]) => n > lines.length).sort((a, b) => a[0] - b[0]).flatMap(([, t]) => t)).join("\n").trim(); return out === prog.trim() ? null : out;
}
