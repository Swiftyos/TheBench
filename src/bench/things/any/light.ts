// A light somebody can fit: a bulb in its holder, and what keeps the shade round it. For anything that lights up, whichever way it's put together.
import { join, put, rod, tube } from "../../machine/solid";
import type { Vec } from "../../sim/engine";
import { wallOf } from "../pieces";
import type { Piece, Table } from "./way";

/** The ordinary screw-in bulb and the small one, with the holder each needs, mm. Usual sizes. */
const BULBS = { big: { bulb: [60, 60, 88] as Vec, holder: [40, 40, 46] as Vec }, small: { bulb: [45, 45, 62] as Vec, holder: [30, 30, 50] as Vec } };
/** Is there a bulb in it, by whatever name? */
export const bulbOf = (t: Table): Piece | undefined => t.pieces.find((p) => p.n === 1 && /\b(?:light ?bulb|led bulb|lamp bulb|edison bulb|filament bulb|bulb|light source)$/i.test(p.name));
/** How much of a shade's height goes above the end of the post it stands on. */
export const riseOf = (shade: Vec) => shade[2] - Math.min(20, shade[2] * 0.12);
const bulbFor = (S: Vec) => (Math.min(S[0], S[1]) < 200 ? BULBS.small : BULBS.big);
/** A shade this size, or bigger where it has to be: air round the bulb, and tall enough to go over it and its holder. */
export function shadeFor(z: Vec, hangs = false): Vec { const x = Math.max(z[0], 95), y = Math.max(z[1], 95), k = bulbFor([x, y, z[2]]), need = k.holder[2] + (hangs ? k.bulb[2] * 0.7 : k.bulb[2] + 34); return [x, y, Math.max(z[2], need)]; }
/**
 * Puts a bulb in its holder in the middle of a shade that opens downwards. `end` is where the post or the cord stops. Standing, the holder is on the end of the post and a wire carrier keeps the shade round it. Hanging, or at the end of an arm, the holder is bolted up inside the top of the shade; `tip` leans the lot forward.
 */
export function lamp(t: Table, o: { shade: Piece; bulb: Piece; size: Vec; end: Vec; on?: Piece; hangs?: boolean; tip?: number }): void {
  const { size: S, end, on } = o, k = bulbFor(S), tip = o.tip ?? 0, u: Vec = [Math.sin((tip * Math.PI) / 180), 0, Math.cos((tip * Math.PI) / 180)], back = (d: number): Vec => [end[0] - u[0] * d, end[1], end[2] - u[2] * d], lean = tip ? { tip } : {}, by = on ? [on] : [];
  const ring = t.named(/\b(?:shade (?:carrier|ring|holder|support|frame|mount)|lamp harp|harp|carrier(?: ring)?)$/i)[0], holder = t.named(/\b(?:socket|holder|fitting)s?$/i).find((p) => p !== ring) ?? t.add({ name: "Bulb holder", shape: "bought", of: "electronics", does: "holds the bulb and its wires", why: "a bulb needs a holder" });
  if (o.hangs || tip) { t.put(o.shade, { at: back(S[2] / 2), size: S, on: by, ...lean }); t.put(holder, { at: back(4 + k.holder[2] / 2), size: k.holder, on: [o.shade], as: "rod", ...lean }); t.put(o.bulb, { at: back(4 + k.holder[2] + k.bulb[2] / 2), size: k.bulb, on: [holder], ...lean }); return; }
  const low = end[2] - Math.min(20, S[2] * 0.12), z = end[2] + 6, /* The carrier reaches the inside of the shade where it sits, or the shade has nothing to rest on. A dome is nearly as wide there as at its rim. */ thick = Math.min(wallOf(o.shade.of, S), S[2] / 2), up = (z + 1.5 - low) / (S[2] - thick), wide = Math.min(S[0], S[1]) * (["dome", "tube"].includes(o.shade.shape) ? (o.shade.shape === "dome" ? Math.sqrt(Math.max(0.2, 1 - up * up)) : 1) * (1 - (2 * thick + 0.4) / Math.min(S[0], S[1])) : 0.9); t.put(holder, { at: [end[0], end[1], end[2] + k.holder[2] / 2], size: k.holder, on: by, as: "rod" }); t.put(o.bulb, { at: [end[0], end[1], end[2] + k.holder[2] + k.bulb[2] / 2], size: k.bulb, on: [holder] });
  if (ring) ring.name = "Shade carrier"; const carrier = t.add({ name: "Shade carrier", shape: "ring", of: "steel", does: "holds the shade round the bulb", why: "the shade has to rest on something", form: (s) => [{ id: "", name: "", s: join(tube(k.holder[0] / 2 + 3, k.holder[0] / 2 + 0.2, 3), tube(s[0] / 2, s[0] / 2 - 3, 3), ...[0, 120, 240].map((a) => put(rod(1.5, s[0] / 2 - k.holder[0] / 2 - 2, "x", [s[0] / 4 + k.holder[0] / 4, 0, 0]), [0, 0, 0], [0, 0, a]))) }] });
  t.put(carrier, { at: [end[0], end[1], z], size: [wide, wide, 3], on: [holder], by: "around" }); t.put(o.shade, { at: [end[0], end[1], low + S[2] / 2], size: S, on: [carrier] });
}
