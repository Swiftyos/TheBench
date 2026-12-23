// Plain stand-ins for the bought parts, placed where the layout puts them. Used by the drawings, never printed.
import { PART, type PartId } from "./catalogue";
import { AA, AXLE, PICO, WHEEL, type Build, type Layout } from "./geometry";
import { facet, faceForward, shift, type Mesh } from "./lines";
import { box, rod, type Op, type PieceName, type V3 } from "./shape";
import type { Spec } from "./spec";

export type GhostId = PartId | "pico" | "battery" | PieceName;
/** `layer` orders the exploded view: 0 case, 1 boards inside, 2 panel parts, 3 panel. */
export type Ghost = { id: GhostId; mesh: Mesh; layer: 0 | 1 | 2 | 3; push?: V3 };

/** z = 0 is the back of the panel, +z points at the person. */
const SHAPES: Record<PartId, Op[]> = {
  distance: [box([45, 20.5, 1.6], [0, 0, -0.9]), rod(8, 10, [-13, 0, 0]), rod(8, 10, [13, 0, 0]), box([10, 2.5, 8], [0, -9, -5])],
  climate: [box([14, 13, 1.6], [0, 0, -1]), box([4, 4, 1], [0, 0, 0.4])],
  light: [rod(2.5, 3, [0, 0, 0]), rod(0.4, 7, [-1.3, 0, -7]), rod(0.4, 7, [1.3, 0, -7])],
  motion: [box([10, 11, 1.4], [0, 0, -5]), rod(5, 5, [0, 0, -4.4]), { k: "ball", r: 5, at: [0, 0, 1.2] }],
  button: [rod(5.9, 20, [0, 0, -18]), rod(7.5, 2, [0, 0, 2.4]), rod(5.2, 3.6, [0, 0, 4.4])],
  knob: [box([17, 17, 8], [0, 0, -4.2]), rod(3, 14, [0, 0, 0]), rod(8, 12, [0, 0, 4])],
  soil: [], pump: [],
  screen: [box([27, 27, 1.4], [0, 0, -1]), box([26.7, 19, 1.5], [0, 1.5, 0.5]), box([10, 2.5, 7], [0, 12, -5])],
  lamp: [rod(2.5, 5, [0, 0, 0]), { k: "ball", r: 2.5, at: [0, 0, 5] }, rod(0.4, 9, [-1.3, 0, -9]), rod(0.4, 9, [1.3, 0, -9])],
  lights: [box([52, 10.5, 1.6], [0, 0, -1]), ...Array.from({ length: 8 }, (_, i) => box([5, 5, 1.6], [-22.4 + i * 6.4, 0, 0.6]))],
  buzzer: [rod(6, 8, [0, 0, -8.2]), rod(0.4, 4, [-3, 0, -12]), rod(0.4, 4, [3, 0, -12])],
  servo: [box([22.6, 12.2, 22.5], [0, 0, -7]), box([32.4, 12.2, 2.4], [0, 0, -1.3]), rod(5.8, 5, [5.5, 0, 4.2]), rod(2.4, 3, [5.5, 0, 9.2]), box([5, 32, 1.8], [5.5, 12, 12.4])],
  wheels: [],
};
export const join = (list: Mesh[]): Mesh => {
  const positions: number[] = [], triangles: number[] = [];
  for (const m of list) { const at = positions.length / 3; for (let i = 0; i < m.positions.length; i++) positions.push(m.positions[i]); for (let i = 0; i < m.triangles.length; i++) triangles.push(m.triangles[i] + at); }
  return { positions, triangles };
};

export function ghosts(spec: Spec, build: Build): Ghost[] {
  const L: Layout = build.layout, out: Ghost[] = [];
  const lid: V3 = [0, -L.tan * L.d, L.d];
  const piece = (n: PieceName) => build.pieces.find((p) => p.name === n);
  const make = (ops: Op[], at: V3 = [0, 0, 0]) => shift(join(ops.map(facet)), at);
  out.push({ id: "body", mesh: piece("body")!.shape, layer: 0 }, { id: "panel", mesh: shift(piece("panel")!.shape, lid), layer: 3 });
  out.push({ id: "pico", layer: 1, mesh: make([box([PICO.w, PICO.h, 1], [0, 0, 0]), box([7.5, 6, 2.6], [PICO.w / 2 - 2.5, 0, 1.8]), box([7, 7, 1], [0, 0, 1]), box([48, 2.5, 8.5], [0, 8.9, 4.7]), box([48, 2.5, 8.5], [0, -8.9, 4.7])], [L.pico.x, L.pico.y, L.wall + PICO.lift + 0.5]) });
  if (L.battery) out.push({ id: "battery", layer: 1, mesh: make([box([AA.w, AA.h, 3], [0, 0, 0]), ...[-1, 0, 1].map((i) => rod(7, 50, [-25, i * 15, 8], "x"))], [L.battery.x, L.battery.y, L.wall + 1.6]) });
  for (const e of L.extras) { const s = PART[e.id].inside!; if (e.id !== "wheels") out.push({ id: e.id, layer: 1, mesh: make([box([s.w, s.h, 1.6], [0, 0, 0]), box([s.w * 0.3, s.h * 0.7, s.depth - 3], [-s.w * 0.3, 0, (s.depth - 3) / 2 + 0.8]), box([8, 9, 3], [s.w * 0.15, 0, 2.2])], [e.x, e.y, L.wall + 1]) }); }
  for (const s of L.spots) {
    const local = make(SHAPES[s.id]);
    if (s.wall === "panel") out.push({ id: s.id, layer: 2, mesh: shift(local, [s.x + lid[0], s.y + lid[1], lid[2]]) });
    else out.push({ id: s.id, layer: 1, push: [0, 42, 0], mesh: shift(faceForward(local), [s.x, L.h / 2 - L.wall, L.wall + s.y]) });
  }
  if (L.axleY != null) {
    const driver = L.extras.find((e) => e.id === "wheels")!, y = L.axleY, z = L.wall + AXLE;
    out.push({ id: "wheels", layer: 1, mesh: join([make([box([20, 18, 1.6], [driver.x, driver.y, L.wall + 1])]), make([-1, 1].flatMap((s) => [box([24, 12, 10], [s * (L.inner.w / 2 - 12.5), y, z]), rod(1.5, 12, [s * (L.inner.w / 2) + (s < 0 ? -12 : 0), y, z], "x")]))]) });
    for (const s of [-1, 1]) out.push({ id: "wheels", layer: 0, push: [s * 26, 0, 0], mesh: make([rod(WHEEL.d / 2, WHEEL.w, [s * (L.w / 2 + 1.5) - (s < 0 ? WHEEL.w : 0), y, z], "x"), rod(6, WHEEL.w + 2, [s * (L.w / 2 + 1.5) - (s < 0 ? WHEEL.w + 1.5 : 0.5), y, z], "x")]) });
    const skid = piece("skid")!.shape;
    out.push({ id: "skid", layer: 0, push: [0, -(L.w / 2 + 31), -40], mesh: { triangles: skid.triangles, positions: Float64Array.from(skid.positions, (v, i) => (i % 3 === 0 ? v : i % 3 === 1 ? -v - L.h / 2 + 14 : -v)) } });
  }
  return out;
}

/** Pulls the layers apart along the assembly direction. The panel goes far enough not to hide what is behind it. */
export function explode(list: Ghost[], L: Layout): Ghost[] {
  const range = (n: number) => { let lo = Infinity, hi = -Infinity; for (const g of list) if (g.layer === n && !g.push) for (let i = 2; i < g.mesh.positions.length; i += 3) { lo = Math.min(lo, g.mesh.positions[i]); hi = Math.max(hi, g.mesh.positions[i]); } return { lo, hi }; };
  const lift = [0, 0, 0, 0];
  let top = range(0).hi;
  for (const n of [1, 2, 3]) { const r = range(n); if (r.hi > r.lo) { lift[n] = top + (n === 3 ? Math.max(14, (L.w + L.h) * 0.2) : 12) - r.lo; top = r.hi + lift[n]; } }
  return list.map((g) => ({ ...g, mesh: shift(g.mesh, g.push ? [g.push[0], g.push[1], g.push[2]] : [0, 0, lift[g.layer]]) }));
}
