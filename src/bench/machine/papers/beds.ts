// Where everything is made: the print plates and the boards, laid out just as the files for the printer and the cutter have them.
import type { Shape } from "../../geometry";
import type { V2 } from "../solid";
import { STUFF } from "../stuff";
import { BED } from "./bed";
import { lying, spun, type Cutting } from "./nest";
import type { Prints } from "./prints";

/** One printer bed or one board, with what lies on it. Millimetres, with its near left corner at nought. */
export type Bed = { kind: "print" | "cut"; /** "Plate 2" or "Board 1". */ name: string; /** What it's printed in or cut from. */ of: string; w: number; d: number; /** How thick the board is. A printer's bed has none. */ t: number;
  prints: { name: string; color: string; shape: Shape }[]; cuts: { name: string; color: string; loops: V2[][] }[] };

export function beds(p: Prints, c: Cutting, colour: (type: string) => string | undefined): Bed[] {
  const plates = p.plates.map((q, i): Bed => ({ kind: "print", name: `Plate ${i + 1}`, of: q.says, w: BED.w, d: BED.w, t: 0, cuts: [], prints: q.put.map(({ p: one, x, y, turn }) => {
    const [w, h] = one.size, at = one.shape.positions, out = new Float32Array(at.length); for (let i = 0; i < at.length; i += 3) { const [[[u, v]]] = spun([[[at[i], at[i + 1]]]], w, h, turn); out[i] = u + x; out[i + 1] = v + y; out[i + 2] = at[i + 2]; } return { name: one.name, color: one.color, shape: { positions: out, triangles: one.shape.triangles } };
  }) }));
  const boards = c.boards.map((b, i): Bed => ({ kind: "cut", name: `Board ${i + 1}`, of: `${STUFF[b.mat].name}, ${Math.round(b.t * 10) / 10} mm thick`, w: b.L, d: b.W, t: b.t, prints: [], cuts: lying(b).map(({ q, loops }) => ({ name: q.b.name, color: colour(q.b.part.type) ?? STUFF[b.mat].color, loops })) }));
  return [...plates, ...boards];
}
