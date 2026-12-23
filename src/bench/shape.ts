// Printed pieces described as short lists of shape operations. One list feeds the solid modeller, the hole tables,
// the panel DXF and the CAD script, so they can't disagree about where a hole is. Units are mm.
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import glyphs from "./font.json";

export type V3 = [number, number, number];
type Rect = { x: number; y: number; z: number; w: number; h: number };
/** `tag` names a feature for the drawings. Untagged operations are ordinary shape. */
export type Op = { tag?: string; note?: string } & (
  /** Rounded rectangle standing on `at`, `d` tall. `lean` slides it by -y per mm of height. */
  | { k: "slab"; w: number; h: number; r: number; d: number; at: V3; lean: number }
  | { k: "box"; size: V3; at: V3 }
  /** Round bar from `at` along `axis`; `r2` is the radius at the far end. */
  | { k: "rod"; r: number; r2: number; len: number; at: V3; axis: "x" | "y" | "z" }
  /** Straight-sided transition between two level rectangles. */
  | { k: "wedge"; from: Rect; to: Rect }
  | { k: "ball"; r: number; at: V3 }
  /** Engraved outlines, even-odd filled. */
  | { k: "ink"; rings: [number, number][][]; d: number; z: number }
);
export type PieceName = "body" | "panel" | "fit-test" | "skid";
/** ((base − hollow) ∪ (grown ∩ base)) − cuts */
export type Tree = { name: PieceName; base: Op; hollow?: Op; grown: Op[]; also: Op[]; cuts: Op[] };

export const rod = (r: number, len: number, at: V3, axis: "x" | "y" | "z" = "z", extra: { r2?: number; tag?: string; note?: string } = {}): Op => ({ k: "rod", r, r2: extra.r2 ?? r, len, at, axis, tag: extra.tag, note: extra.note });
export const box = (size: V3, at: V3, tag?: string, note?: string): Op => ({ k: "box", size, at, tag, note });
/** The corner radius a slab really gets: never so large that a side disappears. */
export const cornerOf = (w: number, h: number, r: number) => Math.max(0.2, Math.min(r, w / 2 - 0.5, h / 2 - 0.5));

const font = new Font(glyphs as never);
export function lettering(label: string, x: number, y: number, width: number, height: number): [number, number][][] {
  const text = [...label].filter((c) => c === " " || Object.hasOwn(glyphs.glyphs, c)).join("").trim();
  if (!text) return [];
  const rings: [number, number][][] = [];
  for (const shape of font.generateShapes(text, 10)) {
    const { shape: edge, holes } = shape.extractPoints(4);
    for (const ring of [edge, ...holes]) rings.push(ring.map((p) => [p.x, p.y]));
  }
  const xs = rings.flatMap((r) => r.map((p) => p[0])), ys = rings.flatMap((r) => r.map((p) => p[1]));
  if (!xs.length) return [];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(width / (x1 - x0), height / (y1 - y0));
  return rings.map((r) => r.map(([a, b]) => [x + (a - (x0 + x1) / 2) * k, y + (b - (y0 + y1) / 2) * k]));
}
