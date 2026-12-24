// Puts a part in the solver as it's really made: solid if it's cut or cast, and with its walls and its part-empty middle if it's printed. Every look at how one solid part bears a load goes through here, so they can't disagree.
import type { Shape } from "../geometry";
import { coreOf, insideOf, type Inside } from "../machine/inside";
import type { Item } from "../machine/model";
import { STUFF, type Mat, type Stuff } from "../machine/stuff";
import { Field, Press, type Engine, type Grip, type Room, type Vec } from "../sim/engine";

const O: Vec = [0, 0, 0], clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Sharp corners read higher the finer you look, for ever, so a spot has to be this wide to count, metres. Printed PLA shrugs off anything sharper: its critical distance is 0.9 to 4.6 mm. */
export const SPOT = 0.002;
/** How well a print's layers hold on to each other, next to the plastic itself: 0.26 to 0.82 across the studies in Fayazbakhsh, Movahedi and Kalman 2019, and each plastic's own number here. 1 for anything that has no layers. */
export const bondOf = (mat: Mat) => (STUFF[mat] as Stuff).across ?? 1;
/** Where it's held and pushed, in the part's own millimetres. Newtons. */
export type Loads = { held: Grip[]; push: (Grip & { force: Vec })[] };
/** What a part may carry, Pa. A load that only comes when something jams may use a third more, as ASME B31.3 lets pipes have for loads that come now and then. */
export const okFor = (mat: Mat, rare?: boolean) => STUFF[mat].ok * (rare ? 4 / 3 : 1);
export type Cubed = { r: Room; /** How stiff each cube is next to a solid one, and how much of it there is at all. */ stiff: Float32Array; share: Float32Array; /** Cubes with something in them. */ count: number };

/** Five cubes across its usual wall, or as many as there's time for: any fewer and the bending of a thin strut averages out and doesn't show. A whole number of them across its thinnest way, so flat faces land on the faces of cubes. */
export function cubed(e: Engine, s: Shape, inside: Inside | null, most = 2e5, want?: number): Cubed {
  const { volume: V, area, lo, hi } = e.bulk(s), size = hi.map((v, k) => v - lo[k]) as Vec, wall = (2 * V) / area, slim = Math.min(...size); let h = want ?? wall / 5; if (!want) while ((V / h ** 3) * (1 + h / wall) > most || (size[0] * size[1] * size[2]) / h ** 3 > most * 12) h *= 1.04;
  h = slim / Math.max(1, Math.round(slim / h)); const r: Room = { n: size.map((v) => Math.max(1, Math.ceil(v / h - 1e-6))) as Vec, h, lo }, share = e.share(s, r); let count = 0; /* Next to nothing in it: a lump hanging on by one is as good as loose, and takes the solver an age to place. */ for (let i = 0; i < share.length; i++) if (share[i] < 0.04) share[i] = 0; else count++;
  if (!inside || inside.fill >= 0.995) return { r, stiff: share, share, count };
  // How far under the surface each cube lies says how much of it is wall and how much is filling.
  const f = Field.of(e, s, Math.max(0.5, h), 3), deep = f.sample(r); f.free(); const core = coreOf(inside.fill), stiff = new Float32Array(share.length); for (let i = 0; i < share.length; i++) if (share[i]) { const w = clamp((inside.skin + deep[i]) / h + 0.5, 0, 1); stiff[i] = share[i] * (w + (1 - w) * core); }
  return { r, stiff, share, count };
}
/** How it's made inside, or nothing where it's one solid piece. */
export const madeOf = (x: Pick<Item, "how" | "mat" | "fill" | "note">): Inside | null => (x.how === "print" ? insideOf(x) : null);
/** Bends a part under one load after another. `see` gets the solver while each is on, for whatever it wants to look at. `wrong` says why the answer means nothing, if it does. */
export function pressed<T>(e: Engine, c: Cubed, mat: Mat, ways: Loads[], see: (p: Press, wrong: string, way: number) => T, tol = 1e-4, rounds = 250): T[] {
  const { r } = c, M = (g: Grip) => ({ ...g, lo: g.lo.map((v, k) => (v - r.lo[k]) / 1000) as Vec, hi: g.hi.map((v, k) => (v - r.lo[k]) / 1000) as Vec });
  return ways.map(({ held, push }, k) => { const p = new Press(e, { n: r.n, h: r.h / 1000, lo: O }, STUFF[mat], c.stiff); try { if (c.stiff !== c.share) p.there(c.share); const on = held.map((g) => p.hold(M(g))).every((n) => n > 0); p.loose(); const met = push.map((q) => p.push(M(q), q.force)).every((n) => n > 0);
    return see(p, !on ? "It isn't held where it should be." : !met ? "There's nothing solid between where it's held and where it's pushed." : p.solve(tol, rounds).left < 1e-3 ? "" : "Some of it hangs by next to nothing.", k); } finally { p.free(); } });
}
/** Which way a print's layers are stacked, in words. `up` points up from the bed, in the part's own frame. */
export const laid = (up: Vec) => (up[2] > 0.95 ? "the right way up" : up[2] < -0.95 ? "upside down" : Math.abs(up[1]) > 0.95 ? "on its side" : up[0] < -0.95 ? "on its front" : up[0] > 0.95 ? "on its back" : "at a slant");
