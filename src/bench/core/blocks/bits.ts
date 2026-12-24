// Small helpers for writing down things and where they go. They know nothing about what anything is for.
import type { Bit } from "../../machine/model";
import type { Solid } from "../../machine/solid";
import { add, cross, EYE, mul, unit, type Mat, type Vec } from "../../sim/engine";
import type { Num, Piece, Port, PortKind, PortKinds, Pose, Sizes } from "../types";

export const O: Vec = [0, 0, 0], X: Vec = [1, 0, 0], Y: Vec = [0, 1, 0], Z: Vec = [0, 0, 1], HERE: Pose = { at: O, turn: EYE }, STEEL = "#b9bec4", DEG = Math.PI / 180;
export const back = (v: Vec): Vec => mul(v, -1);
/** So far along a way from a place. */
export const from = (at: Vec, way: Vec, far: number): Vec => add(at, mul(way, far));
/** Turned so that its own z points `out` and its own y points `up`, as a port has it. */
export const facing = (out: Vec, up: Vec): Mat => { const z = unit(out), x = unit(cross(up, z)), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
/** A number out of what a block kept. A missing one is a mistake in the block, so it stops. */
export const num = (s: Sizes, k: string): number => { const v = s[k]; if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`there's no number called ${k} here: ${v}`); return v; };
export const port = <K extends PortKind>(id: string, kind: K, is: PortKinds[K], at: Vec, out: Vec, up: Vec, o: Partial<Omit<Port, "id" | "kind" | "is" | "at" | "out" | "up">> = {}): Port => ({ id, kind, is, at, out, up, ...o }) as unknown as Port;
export const metal = (s: Solid, c = STEEL): Bit => ({ s, c, shine: "metal" });
/** One of the smallest list of sold sizes that's at least this much. */
export const sold = (l: readonly number[], least: number): number | undefined => l.find((v) => v >= least - 1e-9);

/** What's bought for these blocks and what it weighs, until the shelf of bought parts has it. mm, kg, $. A price is about what a shop asks. */
export const SHOP: Record<string, { name: string; kg: Num; price: Num; size: string; search: string; /** How long a whole one is, mm. */ whole?: number }> = {
  "rod-m8": { name: "M8 threaded rod", kg: { v: 0.000319, from: "https://fasten.it/norms/norm/din_976", sure: "maker" }, price: { v: 0.0037, from: "https://toolstation.com/p69124", sure: "usual" }, size: "a millimetre", search: "M8 threaded rod 1 m", whole: 1000 },
  "nyloc-m8": { name: "M8 nyloc nut", kg: { v: 0.0051, from: "https://www.aspenfasteners.com/content/pdf/Metric_DIN_985_spec.pdf", sure: "maker" }, price: { v: 0.06, from: "https://toolstation.com/screws-fixings/nuts-washers/c77", sure: "usual" }, size: "M8", search: "M8 nyloc nuts" },
  "nut-m8": { name: "M8 nut", kg: { v: 0.0052, from: "https://www.aspenfasteners.com/content/pdf/Metric_DIN_934_spec.pdf", sure: "maker" }, price: { v: 0.06, from: "https://toolstation.com/screws-fixings/nuts-washers/c77", sure: "usual" }, size: "M8", search: "M8 nuts" },
  "washer-m8": { name: "M8 washer", kg: { v: 0.00183, from: "https://www.aspenfasteners.com/content/pdf/Metric_DIN_125_spec.pdf", sure: "maker" }, price: { v: 0.04, from: "https://toolstation.com/screws-fixings/nuts-washers/c77", sure: "usual" }, size: "M8", search: "M8 washers" },
  "wide-washer-m8": { name: "M8 wide washer", kg: { v: 0.00623, from: "https://www.aspenfasteners.com/content/pdf/Metric_DIN_9021_spec.pdf", sure: "maker" }, price: { v: 0.1, from: "about what they cost", sure: "usual" }, size: "M8 x 24 mm", search: "M8 penny washers 24 mm" },
  "penny-washer-m8": { name: "M8 penny washer, 30 mm", kg: { v: 0.00767, from: "steel, worked out from its size", sure: "usual" }, price: { v: 0.06, from: "https://bolts.co.uk/m8-x-30mm-repair-penny-washer-bzp-pack-of-200-p-FWRMZP08030, 4.56 GBP for 100", sure: "usual" }, size: "M8 x 30 x 1.5 mm", search: "M8 penny washers 30 mm" },
  "plate-m12": { name: "Square plate washer, 40 mm", kg: { v: 0.0457, from: "https://fasten.it/en/norms/norm/din_436", sure: "maker" }, price: { v: 0.4, from: "about what they cost", sure: "usual" }, size: "M12, 40 x 40 x 4 mm", search: "M12 square plate washers 40 x 40 x 4 mm DIN 436" },
  "nail-50": { name: "Wire nail, 50 mm", kg: { v: 0.0022, from: "its size in steel", sure: "sum" }, price: { v: 0.02, from: "about what they cost", sure: "usual" }, size: "50 x 2.65 mm", search: "round wire nails 50 x 2.65 mm" },
  "nail-150": { name: "Wire nail, 150 mm", kg: { v: 0.0343, from: "its size in steel", sure: "sum" }, price: { v: 0.15, from: "about what they cost", sure: "usual" }, size: "150 x 6 mm", search: "round wire nails 150 x 6 mm" },
  "cord-2": { name: "Braided polyester cord, 2 mm", kg: { v: 0.0000022, from: "https://gleistein.com/en/applications/defence/single-product/geoone-polyester/pdf/", sure: "maker" }, price: { v: 0.0006, from: "about what it costs", sure: "usual" }, size: "a millimetre", search: "2 mm braided polyester cord" },
  "felt-3": { name: "Wool felt, 3 mm", kg: { v: 0.84e-6, from: "840 g a square metre", sure: "usual" }, price: { v: 0.00017, from: "about what it costs", sure: "usual" }, size: "a square millimetre", search: "3 mm wool felt sheet" },
};
/** Something bought, standing on its thing. `much` is how many millimetres of it, or how much, when it's sold that way. */
export function buy(id: string, bits: Bit[], o: { much?: number; pose?: Pose; body?: string; name?: string; count?: number; as?: string } & Partial<Piece> = {}): Piece {
  const x = SHOP[id]; if (!x) throw new Error(`nothing called ${id} is sold here`); const { much = 1, pose = HERE, as, ...rest } = o;
  return { id: as ?? id, name: x.name, bits, pose, kg: x.kg.v * much, price: x.price.v * much, how: "buy", size: much === 1 ? x.size : `${Math.round(much)} mm`, search: x.search, ...(x.size === "a millimetre" && much > 1 ? { cut: Math.round(much), ...(x.whole ? { whole: x.whole } : {}) } : {}), ...rest };
}
