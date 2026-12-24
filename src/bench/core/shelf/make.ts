// Turns a row of the table into something the core can use: its ports in the contract's own form, the bits it's drawn with, and the helper that stands one part on another, port to port.
// A shaft, a rod's end and a bearing's outside are counted from their root: `at` is where whatever goes round them starts, and they run `long` on along `out`. A bore is counted from its mouth: `out` points out of it, and it runs `long` back in.
// So a shaft and a bore meet with the two places together, pushed all the way home. A pin is counted from its middle. In a port's own plane x is up × out and y is up.
import type { Bit } from "../../machine/model";
import { box, cone, cut, disc, hull, plate, put, rod, spin, type Axis, type Solid, type V2 } from "../../machine/solid";
import type { MaterialId } from "../../materials";
import { add, cross, dot, EYE, flip, mul, sub, times, turned, type Mat, type Vec } from "../../sim/engine";
import type { Joint, Port, PortKind, PortKinds, Pose, Thing } from "../types";
import type { Outline, Row, Sizes, Spec, Way } from "./facts";

export const WAY: Record<Way, Vec> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], "-x": [-1, 0, 0], "-y": [0, -1, 0], "-z": [0, 0, -1] };
const axisOf = (w: Way) => w.slice(-1) as Axis;
/** The part's own two ways across `out`: y and z, x and z, or x and y. */
export const across = (w: Way): [Vec, Vec] => (axisOf(w) === "x" ? [WAY.y, WAY.z] : axisOf(w) === "y" ? [WAY.x, WAY.z] : [WAY.x, WAY.y]);
export const area = (l: readonly V2[]) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** The line of a face, in the part's own two ways, counted from where the port is. */
export const outline = (o: Outline): V2[] => {
  if (typeof o === "number") return disc(o / 2, 32); if ("six" in o) return disc(o.six / Math.sqrt(3), 6); if ("line" in o) return [...o.line];
  const [w, h, x = 0, y = 0] = o; return [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
};
/** A spot of a port, on the part, so far in from the face. */
export const place = ([, , at, w]: Spec, [p, q]: V2, deep = 0): Vec => { const [a, b] = across(w); return add(add(at, add(mul(a, p), mul(b, q))), mul(WAY[w], -deep)); };

/** A port as the contract has it. */
export function portOf([id, kind, at, w, s]: Spec): Port {
  const out = WAY[w], [a, b] = across(w), up = s.up ? WAY[s.up] : b, x = cross(up, out), flat = ([p, q]: V2): V2 => { const v = add(mul(a, p), mul(b, q)); return [dot(v, x) + 0, dot(v, up) + 0]; };
  // Seen from outside some faces are the other way round, so the line has to be turned back to run anticlockwise.
  const line = (o: Outline | undefined) => { const l = outline(o ?? 1).map(flat); return area(l) < 0 ? l.reverse() : l; };
  const sizes: { [K in PortKind]: (s: Sizes) => PortKinds[K] } = {
    holes: (s) => ({ spots: s.spots!.map(flat), ...(s.thread ? { thread: s.thread } : {}), d: s.d!, deep: s.deep!, face: line(s.face) }),
    shaft: (s) => ({ d: s.d!, long: s.long!, ...(s.flat ? { flat: s.flat } : {}), ...(s.wh ? { wh: s.wh } : {}) }), bore: (s) => ({ d: s.d!, long: s.long!, grip: s.grip!, ...(s.wh ? { wh: s.wh } : {}) }),
    seat: (s) => ({ d: s.d!, long: s.long!, ...(s.kept ? { kept: true } : {}), ...(s.quick ? { quick: true } : {}) }),
    face: (s) => ({ line: line(s.line), ...(s.mu !== undefined ? { mu: s.mu } : {}) }), eye: (s) => ({ d: s.d! }), pin: (s) => ({ d: s.d!, long: s.long! }), window: (s) => ({ line: line(s.line), for: s.for!, back: s.back! }),
    plug: (s) => ({ type: s.type!, pins: (s.pins ?? []).map(([name, net, volts, amps]) => ({ name, ...(net ? { net } : {}), ...(volts !== null ? { volts } : {}), ...(amps !== null ? { amps } : {}) })) }), foot: (s) => ({ r: s.r!, mu: s.mu! }) };
  return { id, kind, is: sizes[kind](s), at, out, up, ...(s.on ? { body: s.on } : {}), ...(s.clear !== undefined ? { clear: s.clear } : {}), ...(s.hot !== undefined ? { hot: s.hot } : {}), ...(s.may ? { may: s.may } : {}) } as Port;
}
/** Where a spot of a port is on the thing. */
export const spotAt = (p: Pick<Port, "at" | "out" | "up">, [x, y]: V2): Vec => add(p.at, add(mul(cross(p.up, p.out), x), mul(p.up, y)));

/** The turn that lays z along `out` and y along `up`. */
export const looking = (out: Vec, up: Vec): Mat => { const x = cross(up, out); return [x[0], up[0], out[0], x[1], up[1], out[1], x[2], up[2], out[2]]; };
/** Where the second thing stands when its port `b` meets port `a` of a thing that stands at `on`: face to face, `up` with `up`. `slide` moves it that far out along `a`, `turn` turns it about `a`, in degrees. */
export function meet(a: Port, b: Port, o: { on?: Pose; slide?: number; turn?: number } = {}): Pose {
  const on = o.on ?? { at: [0, 0, 0], turn: EYE }, spot = (p: Port, q: Port): Vec => (p.kind === "bore" && q.kind === "pin" ? sub(p.at, mul(p.out, p.is.long / 2)) : p.at), out = turned(on.turn, a.out), t = ((o.turn ?? 0) * Math.PI) / 180, u = turned(on.turn, a.up), up = add(mul(u, Math.cos(t)), mul(cross(out, u), Math.sin(t)));
  const turn = times(looking(mul(out, -1), up), flip(looking(b.out, b.up))), at = add(on.at, turned(on.turn, spot(a, b))); return { at: sub(add(at, mul(out, o.slide ?? 0)), turned(turn, spot(b, a))), turn };
}

// ---- drawing ----
/** Something that turns or slides on the rest: a piece and a body of its own. It comes with the part, so it costs nothing. */
export type Extra = { id: string; name: string; bits: Bit[]; joint: Omit<Joint, "on">; kg: number; stuff: MaterialId };
export type Look = { bits: Bit[]; /** What the body that holds still is called, when something moves on it. */ still?: string; moves?: Extra[]; /** Ports that depend on how long it is. */ ports?: Spec[]; clear?: Thing["clear"]; stuff?: MaterialId };
export type Draw = (r: Row, o: { long: number; wide: number }) => Look;
/** A number out of the row, and a port of it. */
export const N = (r: Row, k: string): number => { const v = r.n?.[k]?.[0]; if (v === undefined) throw new Error(`${r.name} has no ${k}`); return v; };
export const P = (r: Row, id: string): Spec => { const p = r.ports.find((x) => x[0] === id); if (!p) throw new Error(`${r.name} has no port ${id}`); return p; };
/** A port whose place is worked out from its length. It's as sure as the part's own sizes. */
export const at = (r: Row, id: string, kind: PortKind, where: Vec, out: Way, is: Sizes): Spec => [id, kind, where, out, is, r.sized[0], r.sized[1]];
export const DARK = "#1b1c1e", STEEL = "#c9ccce", ALU = "#b9bdc0", ZINC = "#b9bec5", BLACK = "#3b3f45", BRASS = "#d0a840", WHITE = "#f2efe4", GREEN = "#1f7a4d", BLUE = "#1f4e8c", RED = "#c93a2b", COPPER = "#c47a3d", GOLD = "#d9b65a", IRON = "#34373b", BEECH = "#d8b98a";
export const metal = (s: Solid, c = STEEL): Bit => ({ s, c, shine: "metal" }), dull = (s: Solid, c = DARK): Bit => ({ s, c }), wood = (s: Solid, c = BEECH): Bit => ({ s, c, shine: "wood" }), rubber = (s: Solid, c = DARK): Bit => ({ s, c, shine: "rubber" }), cloth = (s: Solid, c: string): Bit => ({ s, c, shine: "cloth" }), glass = (s: Solid, c = "#10151c"): Bit => ({ s, c, shine: "glass" });
/** The two sides of a face that's written as a rectangle. */
export const sides = (o: Outline | undefined): readonly number[] => { if (typeof o !== "object" || !("length" in o)) throw new Error("that face isn't a rectangle"); return o; };
const wider = (d: number, n: number) => d / 2 / Math.cos(Math.PI / n);
/** A round hole to cut away. Its flat sides lie at the radius, not its corners, so a bar of the same size goes in. */
export const bored = (d: number, long: number, axis: Axis, where: Vec, n = 20): Solid => rod(wider(d, n), long, axis, where, n);
/** The same as a line, for a plate. */
export const holed = (d: number, x = 0, y = 0, n = 20): V2[] => disc(wider(d, n), n, x, y);
/** A box from one corner to the other. */
export const span = (a: Vec, b: Vec, r = 0): Solid => box(b[0] - a[0], b[1] - a[1], b[2] - a[2], mul(add(a, b), 0.5), r);
/** A flat shape drawn in y and z and pushed along x, or drawn in x and z and pushed along y. */
export const alongX = (line: V2[], x0: number, x1: number, holes: V2[][] = []): Solid => put(plate(line, x1 - x0, holes), [x0, 0, 0], [90, 0, 90]), alongY = (line: V2[], y0: number, y1: number, holes: V2[][] = []): Solid => put(plate(line, y1 - y0, holes), [0, y1, 0], [90, 0, 0]);
/** A straight round bar between two heights. */
export const bar = (d: number, z0: number, z1: number, n = 24): Solid => rod(d / 2, z1 - z0, "z", [0, 0, (z0 + z1) / 2], n);
/** A ring of wire. */
export const hoop = (inside: number, wire: number, axis: Axis, where: Vec): Solid => spin(disc(wire / 2, 10, (inside + wire) / 2, 0), where, axis, 28);
/** Everything a port's holes take away, so the holes are always where the port says. `beyond` is how far past the bottom. */
export function drill(s: Spec, beyond = s[4].thread ? 0 : 0.5): Solid[] {
  const [, , , w, { spots = [], d = 0, deep = 0, slot, sunk }] = s, ax = axisOf(w), [a, b] = across(w), inwards = WAY[w].some((v) => v < 0);
  return spots.flatMap((q): Solid[] => {
    const c = place(s, q, (deep + beyond - 0.5) / 2), one = (by: Vec) => bored(d, deep + beyond + 0.5, ax, add(c, by)), by = slot ? add(mul(a, slot[0] / 2), mul(b, slot[1] / 2)) : null, out: Solid[] = [by ? hull(one(by), one(mul(by, -1))) : one([0, 0, 0])];
    if (sunk === "cone") { const h = Math.min(2.5, deep - 0.1), r = wider(d, 20), R = r + h + 0.3; out.push(inwards ? cone(r, R, h + 0.3, ax, place(s, q, deep - h / 2 + 0.15), 20) : cone(R, r, h + 0.3, ax, place(s, q, deep - h / 2 + 0.15), 20)); }
    else if (sunk) out.push(bored(sunk[0], sunk[1] + 0.5, ax, place(s, q, deep + (sunk[1] + 0.5) / 2)));
    return out;
  });
}
/** A solid with the holes of these ports in it. */
export const drilled = (s: Solid, ...ports: Spec[]): Solid => cut(s, ...ports.flatMap((p) => drill(p)));
/** A block with a pocket in it: a socket. `out` is the way it opens, `wall` how thick its sides are. */
export function socket(lo: Vec, hi: Vec, out: Way, wall = 0.8, deep = 5): Solid {
  const i = "xyz".indexOf(axisOf(out)), a = [...lo] as Vec, b = [...hi] as Vec, minus = out[0] === "-"; for (let k = 0; k < 3; k++) if (k !== i) { a[k] += wall; b[k] -= wall; } if (minus) { a[i] = lo[i] - 1; b[i] = lo[i] + deep; } else { a[i] = hi[i] - deep; b[i] = hi[i] + 1; } return cut(span(lo, hi), span(a, b));
}
