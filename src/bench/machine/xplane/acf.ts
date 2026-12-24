// X-Plane 11's aircraft file: a long list of named settings, one a line, in plain byte order. Feet, pounds, degrees, knots and horsepower.
import { mul, type Vec } from "../../sim/engine";

export const FT = 1 / 304.8, LB = 2.2046226218, LBF = 0.2248089431, HP = 1 / 745.699872, KT = 1.9438444924, DEG = 180 / Math.PI;
/** The bench has x ahead, y left and z up. X-Plane has x right, y up and z behind. Both are right-handed, so nothing comes out mirrored. */
export const axes = ([x, y, z]: Vec): Vec => [-y, z, -x];
export const feet = (mm: Vec): Vec => axes(mul(mm, FT));
export type Value = number | string | boolean;
/** Six decimals in feet is a third of a micron. A minus nought would only confuse. */
const said = (v: Value) => (typeof v === "string" ? v.replace(/[\r\n]+/g, " ") : typeof v === "boolean" ? (v ? "1" : "0") : (() => { if (!Number.isFinite(v)) throw new Error("A number for X-Plane didn't work out."); return Number.isInteger(v) ? String(v || 0) : v.toFixed(9).replace(/0+$/, "").replace(/\.$/, "").replace(/^-0$/, "0"); })());

export class Acf {
  private all = new Map<string, Value>();
  set(at: string, v: Record<string, Value | readonly Value[]>) { for (const [k, x] of Object.entries(v)) if (Array.isArray(x)) this.list(at + k, x); else this.all.set(at + k, x as Value); return this; }
  list(at: string, v: readonly Value[]) { v.forEach((x, i) => this.all.set(`${at}/${i}`, x)); this.all.set(`${at}/count`, v.length); return this; }
  /** Rows of threes: places, one after another. */
  grid(at: string, v: readonly (readonly Value[])[]) { v.forEach((r, i) => r.forEach((x, j) => this.all.set(`${at}/${i},${j}`, x))); this.all.set(`${at}/i_count`, v.length); this.all.set(`${at}/j_count`, v[0]?.length ?? 0); return this; }
  get(k: string) { return this.all.get(k); }
  text() { return ["I", "1100 Version", "ACF", "", "PROPERTIES_BEGIN", ...[...this.all.keys()].sort((a, b) => (a < b ? -1 : 1)).map((k) => `P ${k} ${said(this.all.get(k)!)}`), "PROPERTIES_END", "PANEL_2D_BEGIN", "PANEL_2D_END", "PANEL_3D_BEGIN", "PANEL_3D_END", ""].join("\n"); }
}

/** Sizes of a part's drawn shape: rings along it, points round each. */
const RINGS = 20, ROUND = 18;
function mesh(a: Acf, at: string, rings: Vec[][]) {
  const n = rings[0].length; for (let i = 0; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { const p = rings[i]?.[j] ?? [0, 0, 0]; a.set(`${at}/_geo_xyz/${i},${j}`, { ",0": p[0], ",1": p[1], ",2": p[2] }); a.set(`${at}/_locked/${i},${j}`, { "": 0 }); }
  a.set(at, { "/_geo_xyz/i_count": RINGS, "/_geo_xyz/j_count": ROUND, "/_geo_xyz/k_count": 3, "/_locked/i_count": RINGS, "/_locked/j_count": ROUND, "/_r_dim": n, "/_s_dim": rings.length });
}
/** What every part has. The shapes you see come from the object file, so X-Plane's own stay hidden. */
const part = (a: Acf, n: number, at: Vec, o: { cd?: number; rad?: number; up?: number; right?: number; on?: boolean } = {}) => a.set(`_part/${n}/`, { _part_x: at[0], _part_y: at[1], _part_z: at[2], _part_cd: o.cd ?? 0, _part_phi: 0, _part_psi: o.right ?? 0, _part_the: o.up ?? 0, _part_rad: o.rad ?? 0, _part_specs_eq: o.on ? 1 : 0, _part_specs_invis: 1, _part_tex: 0, _patt_con: 0, _patt_prt: 0, _patt_rat: 0, _aero_x_os: 0, _aero_y_os: 0, _aero_z_os: 0, _damp: 0, _scon: 0, _top_s1: 0, _top_s2: 0, _top_t1: 0, _top_t2: 0, _bot_s1: 0, _bot_s2: 0, _bot_t1: 0, _bot_t2: 0 });

export const PIECES = 10;
const FLAGS = ["ailn1", "ailn2", "elev1", "elev2", "flap1", "flap2", "rudd1", "rudd2", "slat1", "slat2", "spoi1", "spoi2", "sbrk1", "sbrk2", "yawbr", "inc_ailn1", "inc_ailn2", "inc_elev1", "inc_elev2", "inc_rudd1", "inc_rudd2", "inc_trim", "inc_vect"];
/** Lengths in feet, angles in degrees. `root` is a quarter of the way back along the root. `twist` has one number for each of the ten pieces. */
export type Blade = { root: Vec; chord: [number, number]; long: number; sweep: number; rise: number; right: boolean; twist: number[]; foil: string | [string, string]; thick: number; /** At its tip, where that's not the same. */ thin?: number; /** Which pieces have which flap. */ flap?: { is: "ailn1" | "elev1" | "rudd1"; on: boolean[] }; /** Which pieces have flaps that lower it for landing. */ lower?: boolean[]; /** Each rib's share of the straight-line chord. */ shape?: number[] };
/** The ribs of a wing, as X-Plane works them out: the same sums, so its own editor finds nothing to correct. */
export function ribs(w: Blade): { at: Vec; chord: number }[] { const s = w.right ? 1 : -1, k = Math.PI / 180, cs = Math.cos(w.sweep * k), out = Array.from({ length: PIECES + 1 }, (_, i) => { const t = i / PIECES; return { at: [w.root[0] + s * w.long * t * cs * Math.cos(w.rise * k), w.root[1] + w.long * t * cs * Math.sin(w.rise * k), w.root[2] + w.long * t * Math.sin(w.sweep * k)] as Vec, chord: (w.chord[0] + (w.chord[1] - w.chord[0]) * t) * (w.shape?.[i] ?? 1) }; }); return out; }
const wingKeys = (a: Acf, n: number, w: Blade) => { const r = ribs(w), [root, tip] = typeof w.foil === "string" ? [w.foil, w.foil] : w.foil; a.set(`_wing/${n}/`, { _Croot: w.chord[0], _Ctip: w.chord[1], _semilen_SEG: w.long, _semilen_JND: 0, _sweep_design: w.sweep, _dihed_design: w.rise, _els: PIECES, _is_right_mult: w.right ? 1 : -1, _afl_file_R0: root, _afl_file_R1: root, _afl_file_T0: tip, _afl_file_T1: tip, _foil_interp_power: 1, _incidence: w.twist, _c_off_for_RIB: r.map(() => 0), _c_rat_for_RIB: r.map((_, i) => w.shape?.[i] ?? 1), _chord_for_RIB: r.map((x) => x.chord), _crib_x_arm: r.map((x) => x.at[0]), _crib_y_arm: r.map((x) => x.at[1]), _crib_z_arm: r.map((x) => x.at[2]), _dihed_full_up: 0, _dihed_root_inc: 0, _incid_chrd_inc: 0, _incid_full_up: 0, _retract_max: 0, _sweep_full_aft: 0, _sweep_root_inc: 0, _sweep_rotation_span_os: 0, _var_dihed: 0, _var_incid: 0, _var_retract: 0, _var_sweep: 0 }); for (const f of FLAGS) a.list(`_wing/${n}/_${f}`, Array.from({ length: PIECES }, (_, i) => ((w.flap?.is === f && w.flap.on[i]) || (f === "flap1" && w.lower?.[i]) ? 1 : 0))); return r; };
/** Back along the top from the front edge, then forward underneath: shares of the chord. */
const LINE = [0, 0.05, 0.15, 0.3, 0.5, 0.75, 1], fat = (x: number) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
export function wing(a: Acf, n: number, w: Blade) {
  const r = wingKeys(a, n, w), k = Math.PI / 180, s = w.right ? 1 : -1, up: Vec = [-s * Math.sin(w.rise * k), Math.cos(w.rise * k), 0]; part(a, n, w.root, { on: true });
  const ring = (i: number, piece: number): Vec[] => { const { at, chord } = r[i], t = w.twist[piece] * k, go = (x: number, side: number): Vec => { const back = (x - 0.25) * chord, h = side * fat(x) * (w.thick + ((w.thin ?? w.thick) - w.thick) * (i / PIECES)) * chord, u = h * Math.cos(t) - back * Math.sin(t), z = back * Math.cos(t) + h * Math.sin(t); return [at[0] + up[0] * u, at[1] + up[1] * u, at[2] + z]; }; return [...LINE.map((x) => go(x, 1)), ...LINE.slice().reverse().map((x) => go(x, -1))]; };
  mesh(a, `_part/${n}`, Array.from({ length: PIECES }, (_, i) => [ring(i, i), ring(i + 1, i)]).flat());
}
/** A propeller, or a jet's place, in slots 0 to 7. `up` and `right` turn the way it pulls. */
export const spinner = (a: Acf, n: number, w: Blade, o: { up: number; right: number }) => { wingKeys(a, n, w); part(a, n, w.root, o); mesh(a, `_part/${n}`, Array.from({ length: PIECES * 2 }, () => Array.from({ length: 14 }, (): Vec => [0, 0, 0]))); };
/** A rounded body, for its drag: half sizes in feet, long axis along z. */
export function body(a: Acf, n: number, at: Vec, half: Vec, cd: number) {
  const ends = [0, 0.02, 0.07, 0.15, 0.27, 0.42, 0.58, 0.73, 0.85, 0.93, 0.98, 1], rings = ends.map((t) => { const z = t * 2 - 1, r = Math.sqrt(Math.max(0, 1 - Math.abs(z) ** 2.5)); return Array.from({ length: ROUND }, (_, j): Vec => { const b = j < 9 ? (j * Math.PI) / 8 : Math.PI + ((j - 9) * Math.PI) / 8; return [half[0] * r * Math.sin(b), half[1] * r * Math.cos(b), half[2] * z]; }); });
  part(a, n, at, { on: true, cd, rad: Math.max(half[0], half[1]) }); mesh(a, `_part/${n}`, rings);
}
