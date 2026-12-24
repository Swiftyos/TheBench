// Turns a build into printable solids. Units are mm. The body prints on its back; z points out of the front panel.
import Module, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { box, cornerOf, lettering, rod, type Op, type PieceName, type Tree, type V3 } from "./shape";
import { PART, type PartId } from "./catalogue";
import type { Spec } from "./spec";

export const TILT = 15; // degrees a desk build leans back
const GAP = 4, POST = 9, REAR = 22, FLOOR_GAP = 0.6;
export const PICO = { w: 51, h: 21, lift: 3 };
export const AA = { w: 63, h: 48, depth: 16 };
const MOTOR = { w: 25, h: 12.4 };
export const WHEEL = { d: 43, w: 19 };
export const AXLE = 5.2; // above the inside floor

export type Spot = { id: PartId; x: number; y: number; wall: "panel" | "front" };
export type Layout = {
  w: number; h: number; d: number; wall: number; panel: number; tan: number;
  inner: { w: number; h: number; d: number };
  spots: Spot[]; label?: { x: number; y: number; w: number; h: number };
  pico: { x: number; y: number }; battery?: { x: number; y: number }; extras: { id: PartId; x: number; y: number }[];
  axleY?: number; cableY?: number; posts: [number, number][];
};

/** Shelf-pack parts into rows no wider than `width`. */
function rows(ids: PartId[], width: number) {
  const out: { ids: PartId[]; w: number; h: number }[] = [];
  for (const id of ids) {
    const f = PART[id].face!;
    const row = out.find((r) => r.w + GAP + f.w <= width);
    if (row) { row.ids.push(id); row.w += GAP + f.w; row.h = Math.max(row.h, f.h); }
    else out.push({ ids: [id], w: f.w, h: f.h });
  }
  return out;
}

export function layout(spec: Spec): Layout {
  const { wall, room, label } = spec.look;
  const rover = spec.form === "rover", battery = spec.power === "battery";
  const tan = spec.form === "desk" ? Math.tan((TILT * Math.PI) / 180) : 0;
  const faced = spec.parts.filter((id) => PART[id].face);
  const front = rover ? faced.filter((id) => PART[id].forward) : [];
  const panel = faced.filter((id) => !front.includes(id)).sort((a, b) => PART[b].face!.w * PART[b].face!.h - PART[a].face!.w * PART[a].face!.h);
  const extras = spec.parts.filter((id) => PART[id].inside);
  const depthOf = (ids: PartId[]) => Math.max(0, ...ids.map((id) => PART[id].face!.depth));
  const labelH = label ? 9 : 0;

  // Rear zone, bottom to top: Pico row (USB through the side), battery, then motors on a rover.
  const extraW = extras.reduce((n, id) => n + PART[id].inside!.w + 3, 0);
  const extraH = Math.max(0, ...extras.map((id) => PART[id].inside!.h));
  const beside = extraW > 0 && extraW <= 40;
  const minW = Math.max(PICO.w + 3 + (beside ? extraW : 0), battery ? AA.w + 3 : 0, extraW, rover ? 2 * MOTOR.w + 16 : 0, front.reduce((n, id) => n + PART[id].face!.w + GAP, 0));
  const picoRow = Math.max(PICO.h, beside ? extraH : 0) + 3;
  const rearH = picoRow + (!beside && extraW ? extraH + 3 : 0) + (battery ? AA.h + 3 : 0) + (rover ? MOTOR.h + 8 : 0);

  const frontZone = Math.max(12, depthOf(panel) + 2);
  const innerD = Math.max(REAR + frontZone, rover && front.length ? 40 : 0);
  // A leaning case drifts sideways with depth, so parts need that much extra headroom.
  const lean = tan * frontZone;

  let best = { score: Infinity, w: 0, h: 0, rows: [] as ReturnType<typeof rows> };
  const widest = Math.max(20, ...panel.map((id) => PART[id].face!.w));
  for (let w = widest; w <= widest + 160; w += 4) {
    const packed = rows(panel, w);
    const h = packed.reduce((n, r) => n + r.h + GAP, 0) + labelH + 6 + (front.length ? 36 : 0); // keep clear of the forward sensors
    const W = Math.max(w + 2 * POST + 2, minW), H = Math.max(h + lean, rearH + tan * REAR + 2, rover ? 0 : 34);
    const score = W * H * (1 + 0.5 * Math.abs(Math.log(W / H / (rover ? 0.8 : 1.25))));
    if (score < best.score) best = { score, w: W, h: H, rows: packed };
  }
  const iw = best.w + room, ih = best.h + room * 0.75;
  const w = iw + 2 * wall, h = ih + 2 * wall, d = innerD + wall;

  const spots: Spot[] = [];
  const used = best.rows.reduce((n, r) => n + r.h + GAP, -GAP);
  let y = (labelH + lean + used) / 2;
  if (!best.rows.length) y = 0;
  for (const row of best.rows) {
    let x = -row.w / 2;
    for (const id of row.ids) { const f = PART[id].face!; spots.push({ id, x: x + f.w / 2, y: y - row.h / 2, wall: "panel" }); x += f.w + GAP; }
    y -= row.h + GAP;
  }
  let fx = -(front.reduce((n, id) => n + PART[id].face!.w + GAP, -GAP)) / 2;
  for (const id of front) { const f = PART[id].face!; spots.push({ id, x: fx + f.w / 2, y: innerD - 13, wall: "front" }); fx += f.w + GAP; }

  // Rear items sit on the inside floor and stack upwards from the bottom edge.
  let ry = -ih / 2 + 1.5;
  const pico = { x: iw / 2 - PICO.w / 2 - FLOOR_GAP, y: ry + picoRow / 2 };
  const placed: Layout["extras"] = [];
  let ex = beside ? iw / 2 - PICO.w - 5 : iw / 2 - 2;
  const extraY = beside ? pico.y : ry + picoRow + extraH / 2 + 1;
  for (const id of extras) { const e = PART[id].inside!; placed.push({ id, x: ex - e.w / 2, y: extraY }); ex -= e.w + 3; }
  ry += picoRow + (!beside && extraW ? extraH + 3 : 0);
  const pack = battery ? { x: 0, y: ry + AA.h / 2 } : undefined;
  const px = iw / 2 - 4, py = ih / 2 - 4;
  return {
    w, h, d, wall, panel: 2.4, tan, inner: { w: iw, h: ih, d: innerD }, spots, pico, battery: pack, extras: placed,
    label: label ? { x: 0, y: -ih / 2 + 3 + labelH / 2 + 0.5, w: iw - 2 * POST - 6, h: 7 } : undefined,
    axleY: rover ? ih / 2 - MOTOR.h / 2 - 4 : undefined,
    cableY: spec.parts.some((id) => PART[id].cable) ? ih / 2 - 12 - tan * REAR : undefined,
    posts: [[-px, -py], [px, -py], [-px, py], [px, py]],
  };
}

export type Shape = { positions: Float32Array; normals?: undefined; triangles: Uint32Array };
export type Piece = { name: PieceName; shape: Shape; volume: number; watertight: boolean; tree: Tree };
export type Build = { layout: Layout; pieces: Piece[]; grams: number; watertight: boolean };
export type Kernel = { m: ManifoldToplevel; /** Picks a real material for every piece of a design: see materials/real.ts. */ reals?: typeof import("./materials/real").reals };

export async function loadKernel(wasmUrl?: string): Promise<Kernel> {
  const [m, { reals }] = await Promise.all([Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined), import("./materials/real")]);
  m.setup();
  return { m, reals };
}

/** Every printed piece as shape operations. Tagged ones become rows in the drawings' feature tables. */
export function pieces(spec: Spec, L: Layout): Tree[] {
  const { corner } = spec.look, { wall, tan } = L;
  const drop = -tan * L.d; // where the leaning walls end up at the panel
  const body: Tree = {
    name: "body", also: [],
    base: { k: "slab", w: L.w, h: L.h, r: corner, d: L.d, at: [0, 0, 0], lean: tan },
    hollow: { k: "slab", w: L.inner.w, h: L.inner.h, r: Math.max(1, corner - wall), d: L.d, at: [0, -tan * wall, wall], lean: tan },
    grown: [], cuts: [],
  };
  // Screw posts grow out of the corners at a slope so they print without supports.
  for (const [x, y] of L.posts) {
    // On a leaning case the top wall climbs away behind the panel, so the top posts reach up into it. The case outline trims them.
    const up = y > 0 ? tan * 19 : 0, cy = y + drop + up / 2;
    body.grown.push(box([8, 8 + up, 10], [x, cy, L.d - 5]), { k: "wedge", from: { x: x + Math.sign(x) * 3.8, y: cy + Math.sign(y) * 3.8, w: 0.4, h: 0.4 + up, z: L.d - 18.2 }, to: { x, y: cy, w: 8, h: 8 + up, z: L.d - 10 } });
    body.cuts.push(rod(1.3, 12, [x, y + drop, L.d - 11], "z", { tag: "Panel screw", note: "11 deep, in a post 8 × 8 × 10" }));
  }
  for (const [dx, dy] of [[-23.5, -5.7], [23.5, -5.7], [-23.5, 5.7], [23.5, 5.7]]) {
    body.grown.push(rod(2.3, PICO.lift + 0.2, [L.pico.x + dx, L.pico.y + dy, wall - 0.2]));
    body.cuts.push(rod(0.85, 4, [L.pico.x + dx, L.pico.y + dy, wall + 0.4], "z", { tag: "Pico screw", note: `${(PICO.lift - 0.4).toFixed(1)} deep, in a post ⌀4.6 × ${PICO.lift}` }));
  }
  const through = wall * 4 + 4;
  body.cuts.push(box([through, 12.5, 8], [L.w / 2, L.pico.y, wall + PICO.lift + 2.4], "USB socket", "right wall"));
  if (L.cableY != null) body.cuts.push(rod(3.5, through, [-L.w / 2 - through / 2, L.cableY, wall + 18], "x", { tag: "Cable", note: "left wall" }));
  if (L.axleY != null) for (const side of [-1, 1]) {
    for (const rail of [-1, 1]) body.grown.push(box([20, 2.2, 8.2], [side * (L.inner.w / 2 - 11), L.axleY + rail * (MOTOR.h / 2 + 1.1), wall + 3.9], "Motor rail", "8 high, inside the back"));
    body.cuts.push(rod(2.4, through, [(side * L.w) / 2 - through / 2, L.axleY, wall + AXLE], "x", { tag: "Motor shaft", note: side < 0 ? "left wall" : "right wall" }));
  }
  for (const s of L.spots) if (s.wall === "front") for (const c of PART[s.id].face!.cuts)
    body.cuts.push(c.shape === "circle" ? rod(c.d / 2, wall * 4, [s.x + (c.x ?? 0), L.h / 2 - wall * 2, wall + s.y + (c.y ?? 0)], "y", { tag: PART[s.id].name, note: "front wall" }) : box([c.w, wall * 4, c.h], [s.x + (c.x ?? 0), L.h / 2, wall + s.y + (c.y ?? 0)], PART[s.id].name, "front wall"));
  if (spec.power === "battery") body.cuts.push(box([through, 13.5, 8.5], [-L.w / 2, L.pico.y, wall + 14.5], "On/off switch", "left wall")); // above the boards

  const plate = (name: PieceName, d: number): Tree => ({
    name, grown: [], also: [], base: { k: "slab", w: L.w, h: L.h, r: corner, d, at: [0, 0, 0], lean: 0 },
    cuts: [
      ...L.posts.map(([x, y]) => rod(1.7, d + 2, [x, y, -1], "z", { tag: "Panel screw", note: "clears M3" })),
      ...L.spots.filter((s) => s.wall === "panel").flatMap((s) => PART[s.id].face!.cuts.map((c) => {
        const x = s.x + (c.x ?? 0), y = s.y + (c.y ?? 0);
        return c.shape === "circle" ? rod(c.d / 2, d + 2, [x, y, -1], "z", { tag: PART[s.id].name }) : box([c.w, c.h, d + 2], [x, y, d / 2], PART[s.id].name);
      })),
    ],
  });
  const panel = plate("panel", L.panel);
  const rings = L.label ? lettering(spec.look.label, L.label.x, L.label.y, L.label.w, L.label.h) : [];
  if (rings.length) panel.cuts.push({ k: "ink", rings, d: 2, z: L.panel - 0.7 });
  const out = [body, panel, plate("fit-test", 0.8)];
  if (L.axleY != null) {
    // Holds the back end level: wheel radius below the axle, minus the floor and axle height.
    const tall = WHEEL.d / 2 - AXLE - wall;
    out.push({ name: "skid", base: rod(9, 2.4, [0, 0, 0]), grown: [], cuts: [], also: [rod(9, tall - 6, [0, 0, 2], "z", { r2: 4 }), { k: "ball", r: 4, at: [0, 0, tall - 4] }] });
  }
  return out;
}

/** WASM objects are not garbage collected, so everything made inside `job` is tracked and freed. */
function forge<T>({ m }: Kernel, job: (solid: (tree: Tree) => Manifold, keep: <X extends { delete(): void }>(x: X) => X) => T): T {
  const junk = new Set<{ delete(): void }>();
  const t = <X extends { delete(): void }>(x: X) => { junk.add(x); return x; };
  const make = (o: Op): Manifold => {
    if (o.k === "slab") {
      const c = cornerOf(o.w, o.h, o.r);
      const flat = t(t(t(m.CrossSection.square([o.w - 2 * c, o.h - 2 * c], true)).offset(c, "Round", 2, 48)).extrude(o.d));
      return t(t(o.lean ? flat.transform([1, 0, 0, 0, 0, 1, 0, 0, 0, -o.lean, 1, 0, 0, 0, 0, 1]) : flat).translate(o.at));
    }
    if (o.k === "box") return t(t(m.Manifold.cube(o.size, true)).translate(o.at));
    if (o.k === "ball") return t(t(m.Manifold.sphere(o.r, 32)).translate(o.at));
    if (o.k === "rod") {
      const up = t(m.Manifold.cylinder(o.len, o.r, o.r2, o.r > 4 ? 48 : 32));
      return t((o.axis === "z" ? up : t(o.axis === "x" ? up.rotate(0, 90, 0) : up.rotate(-90, 0, 0))).translate(o.at));
    }
    if (o.k === "wedge") return t(m.Manifold.hull([o.from, o.to].flatMap((r) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): V3 => [r.x + (a * r.w) / 2, r.y + (b * r.h) / 2, r.z]))));
    return t(t(t(m.CrossSection.evenOdd(o.rings)).extrude(o.d)).translate(0, 0, o.z));
  };
  const union = (ops: Op[]) => t(m.Manifold.union(ops.map(make)));
  const solid = (tree: Tree) => {
    const base = make(tree.base);
    let out = tree.hollow ? t(base.subtract(make(tree.hollow))) : base;
    if (tree.grown.length) out = t(out.add(t(union(tree.grown).intersect(base))));
    if (tree.also.length) out = t(out.add(union(tree.also)));
    return tree.cuts.length ? t(out.subtract(union(tree.cuts))) : out;
  };
  try { return job(solid, t); } finally { for (const j of junk) j.delete(); }
}
const meshOf = (solid: Manifold): Shape => {
  const mesh = solid.getMesh(), n = mesh.numProp, count = mesh.vertProperties.length / n;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = mesh.vertProperties[i * n + k];
  return { positions, triangles: new Uint32Array(mesh.triVerts) };
};

export function build(kernel: Kernel, spec: Spec): Build {
  const L = layout(spec);
  return forge(kernel, (solid) => {
    const out = pieces(spec, L).map((tree): Piece => {
      const s = solid(tree);
      return { name: tree.name, tree, volume: s.volume(), watertight: s.status() === "NoError" && !s.isEmpty(), shape: meshOf(s) };
    });
    const grams = out.filter((p) => p.name !== "fit-test").reduce((g, p) => g + (p.volume / 1000) * 1.24, 0);
    return { layout: L, pieces: out, grams, watertight: out.every((p) => p.watertight) };
  });
}

/** Saws a piece at x and keeps the left part. `face` is the cut surface as [z, y] outlines, for hatching. */
export function section(kernel: Kernel, tree: Tree, x: number): { shape: Shape; face: [number, number][][] } {
  return forge(kernel, (solid, keep) => {
    const whole = solid(tree);
    const cut = keep(keep(whole.rotate(0, -90, 0)).slice(x));
    return { shape: meshOf(keep(whole.trimByPlane([-1, 0, 0], -x))), face: cut.toPolygons().map((r) => r.map(([a, b]): [number, number] => [-a, b])) };
  });
}

/** Binary STL. The panel is flipped so its face sits on the bed. */
export function toSTL(piece: Piece): Uint8Array {
  const { positions: p, triangles: tri } = piece.shape;
  const flip = piece.name === "panel" ? -1 : 1;
  const bytes = new Uint8Array(84 + (tri.length / 3) * 50);
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("Protoran Bench " + piece.name));
  view.setUint32(80, tri.length / 3, true);
  let zMin = Infinity;
  for (let i = 2; i < p.length; i += 3) zMin = Math.min(zMin, p[i] * flip);
  const at = (v: number) => [p[v * 3], p[v * 3 + 1] * flip, p[v * 3 + 2] * flip - zMin];
  for (let i = 0, o = 84; i < tri.length; i += 3, o += 50) {
    const [a, b, c] = [at(tri[i]), at(tri[i + 1]), at(tri[i + 2])];
    const u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]);
    const nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...nrm) || 1;
    [...nrm.map((x) => x / len), ...a, ...b, ...c].forEach((x, k) => view.setFloat32(o + k * 4, x, true));
  }
  return bytes;
}
