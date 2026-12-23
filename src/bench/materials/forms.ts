// What shape a piece really is, what real materials come as, and how one is got from the other.
import type { Shape } from "../things/pieces";
import type { GroupId, Material, MaterialId } from "./index";
import type { WayId } from "./types";

/** flat: a board or a panel. long: a leg, a beam or an axle. lump: solid all through. walls: a box. vessel: one curved wall, such as a cup or a shade. bent: a hook or a handle. coil: a spring. */
export type Kind = "flat" | "long" | "lump" | "walls" | "vessel" | "thin" | "line" | "strap" | "soft" | "coil" | "bent";
export type Size3 = readonly [wide: number, deep: number, tall: number];
export type Body = { kind: Kind; shape: Shape; size: Size3; /** Longest, middle and least, mm. A round bar or a pipe has its length first, then how far it is across, twice. */ L: number; W: number; T: number; /** Its broad side is up, or it's long and lies down. */ lies: boolean; /** A straight saw won't do its outline. */ curved: boolean; /** Round in section. */ round: boolean; /** How much of its box it fills. */ share: number; /** How many lengths of it there are, for a frame made of bars. */ n?: number; /** The rest is only for something drawn exactly: what's in it, cubic mm, the sheet that's in it if it's thin all over, square mm, how thick its walls are if it's hollow, how long a bent bar is when it's straight, and how wide the four strips of a frame are. */ mm3?: number; sheet?: number; wall?: number; run?: number; rail?: number };

const CURVED: ReadonlySet<Shape> = new Set(["disc", "ring", "wheel", "ball", "dome", "bowl", "cup", "cone", "funnel", "arch", "handle", "hook"]), ROUND: ReadonlySet<Shape> = new Set(["rod", "tube", "cord", "wheel", "disc", "ball"]);
const FILLS: Partial<Record<Shape, number>> = { disc: 0.785, wheel: 0.6, arch: 0.5, ball: 0.524, cone: 0.262, wedge: 0.5 };
/** How wide the rim of a ring or a frame is drawn, mm. It's the designer's own rule, barOf in things/lay.ts. */
export const rim = (shape: Shape, least: number) => (shape === "ring" ? Math.min(30, Math.max(1.5, 0.16 * least)) : Math.min(60, Math.max(2, 0.12 * least)));
const open = (shape: Shape, l: number, w: number) => { const r = 2 * rim(shape, w); return (1 - Math.max(0, 1 - r / l) * Math.max(0, 1 - r / w)) * (shape === "ring" ? 0.785 : 1); };
/** `skin` is for a cone, a ball or a block that's a shell round something, not solid. */
export function bodyOf(shape: Shape, size: Size3, skin = false): Body {
  const [T, W, L] = [...size].map((v) => Math.max(0.1, Number.isFinite(v) ? v : 0.1)).sort((a, b) => a - b), up = Math.max(0.1, size[2]), of = (kind: Kind, l = L, w = W, t = T, lies = up <= t * 1.01): Body => ({ kind, shape, size, L: l, W: w, T: t, lies, curved: CURVED.has(shape), round: ROUND.has(shape), share: shape === "ring" || shape === "frame" ? open(shape, l, w) : FILLS[shape] ?? 1 });
  // A deep frame is made of bars, and a thin board bends like a sheet.
  if (shape === "frame" && T > 0.35 * W) { const s = Math.min(45, Math.max(8, 0.06 * L)); return { ...of("long", L, s, s, true), curved: false, n: (4 * (L + W + T)) / L }; } if (shape === "board" && T <= 1.2) return of("thin");
  if (shape === "tube") { const wide = L - W < W - T ? (L + W) / 2 : (W + T) / 2, long = L - W < W - T ? T : L; return wide > 60 || wide > 0.6 * long ? of("vessel", Math.max(long, wide), wide, Math.min(long, wide)) : of("long", long, wide, wide, up < long * 0.99); }
  if (shape === "rod") return L < 1.5 * W ? of("lump") : of("long", L, (W + T) / 2, (W + T) / 2, up < L * 0.99); if (shape === "cord") return W >= 3 * T && W >= 8 ? of("strap") : of("line", L, (W + T) / 2, (W + T) / 2);
  if (shape === "sheet") return T > 4 ? of("flat") : of("thin"); if (shape === "cushion") return of("soft"); if (shape === "spring") return of("coil"); if (shape === "handle" || shape === "hook") return of("bent");
  if ((shape === "box" || shape === "tray") && T <= 4) return of("flat"); // no room inside for anything
  if (["box", "tray", "roof"].includes(shape) || (skin && (shape === "block" || shape === "wedge") && T > 25)) return of("walls"); if (["dome", "bowl", "cup", "funnel"].includes(shape) || (skin && (shape === "cone" || shape === "ball" || (shape === "disc" && T > 0.3 * L)))) return of("vessel"); if (shape === "ball" || shape === "cone" || shape === "wedge") return of("lump");
  if (shape === "disc" || shape === "ring" || shape === "wheel") return of(T <= 0.4 * L ? "flat" : "lump", L, Math.max(W, 0.95 * L), T); if ((shape === "board" || shape === "block") && L >= 4 * W && W <= 3.5 * T) return of("long", L, W, T, up < L * 0.99); return of(T <= 0.35 * W ? "flat" : "lump");
}

/** A solid somebody drew, read from what's in it and its surface. Twice the one over the other is how thick its stuff is: all of a plate, the wall of a cup, half of a round bar. The box round it only says how far it reaches. `bends` is for metal, which gets bent where wood gets sawn. */
export function bodyIn(shape: Shape, size: Size3, mm3: number, mm2: number, bends: boolean, hook = shape === "hook"): Body {
  const [T, W, L] = [...size].map((v) => Math.max(0.1, v)).sort((a, b) => a - b), t = (2 * mm3) / Math.max(1e-6, mm2), full = (t / T) * (1 + T / W + T / L), share = Math.min(1, mm3 / (T * W * L)), sheet = mm3 / t, reach = Math.hypot(L, W, T), of = (b: Body, more: Partial<Body> = {}): Body => ({ ...b, share, mm3, sheet, ...more });
  // A bar that leans or is bent into a hook has only a little in a big box.
  const bar = (d: number): Body | null => { const run = mm3 / (0.785 * d * d); return run < 2.5 * d ? null : run > 1.15 * reach ? of({ ...bodyOf(hook ? "hook" : "handle", size), T: d, round: true }, { run }) : of(bodyOf("rod", size[2] > 0.5 * reach ? [d, d, run] : [d, run, d]), { share: 0.785 }); };
  if (T > 3.2 * t && full < 0.5 && sheet < 0.75 * L * T) { const b = bends ? bar(2 * t) : null; if (b) return b; } if (bends && T > 1.85 * t && T < 2.6 * t && mm3 / (0.785 * T * T) > 1.15 * reach) return bar(T)!;
  // A long hollow bar of metal is a pipe or a box section, whatever it was drawn as.
  if (bends && T > 3.2 * t && full < 0.36 && L >= 2.5 * W && W < 1.1 * T && W <= 92) { const square = sheet > 3.5 * W * L; return of({ ...bodyOf(square ? "board" : "tube", size), kind: "long", shape: square ? "board" : "tube", L, W: (W + T) / 2, T: (W + T) / 2, round: !square, lies: size[2] < 0.99 * L }, { wall: t }); }
  // Mostly air, and far thinner than its box: it's hollow, or folded up from a sheet.
  if (T > 3.2 * t && full < 0.36) return shape === "ring" || shape === "wheel" ? of({ ...bodyOf("ring", size), kind: "strap", L: sheet / T, W: T, T: t, lies: true }, { wall: t }) : of(bodyOf(["box", "tray", "tube", "bowl", "cup", "dome", "funnel", "cone", "ball", "roof"].includes(shape) ? shape : "box", size, true), { wall: t });
  // Solid. A cup with next to nothing taken out of it is a lump, and what fills three quarters of a square is round.
  const even = L - W < 0.03 * L, end = W - T < 0.03 * W, was = ["box", "tray", "tube", "bowl", "cup", "dome", "funnel", "roof"].includes(shape), turned = share < 0.82 && (was || shape === "block" || shape === "board"), strip = T > 1.05 * t ? (t * T) / (T - t) : W, framed = share < 0.6 && L >= 250 && Math.abs(Math.log(mm3 / (strip * T) / (2 * (L + W) - 4 * strip))) < 0.15; return of(bodyOf(framed ? "frame" : turned && end ? (L > 1.15 * W ? "rod" : "ball") : turned && even ? "disc" : was || ((shape === "hook" || shape === "handle") && share > 0.6) ? "block" : shape, size), framed ? { rail: strip } : {});
}

// ---- what materials come as ----
export type Form = "sheet" | "plank" | "bar" | "tube" | "print" | "pour" | "clay" | "roll" | "line" | "strap" | "block" | "yarn" | "brick";
const COMES: Record<GroupId, readonly Form[]> = { print: ["print"], timber: ["plank"], board: ["sheet"], metal: ["sheet"], softmetal: ["sheet"], plastic: ["sheet"], fibre: ["line"], foam: ["sheet", "block"], rubber: ["sheet", "strap"], cloth: ["roll", "strap"], leather: ["roll", "strap"], paper: ["roll"], clay: ["clay"], stone: ["sheet"], cast: ["pour"] };
/** The ones that come as something else than the rest of their family. Expanded foam is only sold moulded into aeroplanes, and mortar only goes between bricks. */
const OTHER: Partial<Record<MaterialId, readonly Form[]>> = {
  pine: ["plank", "bar"], oak: ["plank", "bar"], beech: ["plank", "bar"], balsa: ["sheet", "bar"], bamboo: ["tube"], al: ["sheet", "bar", "tube"], extrusion: ["bar"], steel: ["sheet", "bar", "tube"], boxsteel: ["tube"], stainless: ["sheet", "bar"], stainless316: ["sheet", "bar"], springsteel: ["sheet"], pianowire: ["bar"], silversteel: ["bar"], copper: ["sheet", "bar"], coppertube: ["tube"], brassrod: ["bar"], bronze: ["sheet", "bar"], bearingbronze: ["bar"], pewter: ["pour"], lowmelt: ["pour"], titanium: ["sheet", "bar"],
  petfilm: ["roll"], pvc: ["tube"], pom: ["sheet", "bar"], pa6bar: ["sheet", "bar"], ptfe: ["sheet", "bar"], carbon: ["sheet"], carbontube: ["tube"], grpsheet: ["bar"], epp: [], sheeted: ["sheet"], foamcard: ["sheet"], eppblock: ["sheet"], pufoam: ["block"], eps: ["sheet", "block"], eva: ["sheet", "roll", "block"], pefoam: ["sheet", "block"], sofafoam: ["block"], silicone: ["pour"], latex: ["pour"],
  yarn: ["yarn"], webbing: ["strap"], thread: ["line"], waxthread: ["line"], wadding: ["block"], craftfelt: ["roll"], felt: ["roll", "block"], cardboard: ["sheet"], doublecard: ["sheet"], greycard: ["sheet"], mountcard: ["sheet"], mache: ["clay"], porcelain: ["clay", "pour"], plaster: ["pour"], hardplaster: ["pour"], concrete: ["pour"], mortar: [], firebrick: ["brick"], insulbrick: ["brick"], brick: ["brick"],
};
export const comesAs = (m: Material): readonly Form[] => OTHER[m.id] ?? COMES[m.in];
/** Which of a shop's sizes are which. */
const WHICH: Partial<Record<Form, RegExp>> = { sheet: /sheet|panel|plate|board|roll|mill|tile|slab|slate|flat bar|strip|mirror/, plank: /board|batten|strip|sawn|studwork|post|beam|cladding|block/, bar: /round bar|rod|dowel|lengths/, roll: /roll|metre|sheet|shoulder|hide|side|film/, block: /block|pad|board|sheet|roll|quilt/, strap: /strap|roll|sheet|shoulder|hide|side/ };
/** Sizes every such shop has, for which the library has no page. They're nominal. */
const NOMINAL: Partial<Record<MaterialId, Partial<Record<Form, readonly number[]>>>> = {
  steel: { sheet: [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20], bar: [1, 1.6, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100] }, stainless: { sheet: [0.5, 1, 1.5, 2, 3, 5, 6], bar: [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50] }, stainless316: { sheet: [1, 1.5, 2, 3, 5] }, al: { sheet: [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20], bar: [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100] }, silversteel: { bar: [2, 3, 4, 5, 6, 8, 10, 12, 16, 20] }, springsteel: { sheet: [0.25, 0.5, 1, 1.5, 2, 2.4, 3, 3.2] }, bronze: { bar: [0.5, 0.8, 1, 1.5, 2, 3, 6, 8, 10, 12.7, 16, 20] }, titanium: { bar: [3, 4, 5, 6, 8, 10, 12, 16] }, copper: { sheet: [0.5, 0.7, 0.9, 1.2, 1.5, 2, 3], bar: [0.5, 0.8, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12] }, brassrod: { bar: [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 30, 40, 50] },
  pine: { bar: [6, 8, 9, 12, 15, 18, 21, 25, 28, 34, 44] }, oak: { plank: [15, 18, 22, 27, 32, 44], bar: [6, 8, 9, 12, 15, 18, 25, 30, 35, 40] }, beech: { plank: [20, 27, 32, 45], bar: [6, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 50] }, ash: { plank: [20, 27, 32, 44] }, walnut: { plank: [15, 20, 27, 32] }, sapele: { plank: [15, 20, 27, 44] }, cedar: { plank: [18, 27, 44] }, larch: { plank: [20, 28, 44, 70] }, softwood: { plank: [22, 47, 75, 100] }, douglas: { plank: [22, 50, 100, 120] }, c24: { plank: [47, 75] }, balsa: { sheet: [1.5, 2, 3, 5, 6, 10, 12, 20], bar: [3, 5, 6, 8, 10, 12] }, lime: { plank: [20, 27, 50, 80] },
  pom: { bar: [5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100] }, pa6bar: { bar: [6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100] }, ptfe: { bar: [4, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50] }, extrusion: { bar: [20, 30, 40] }, grpsheet: { bar: [50] }, glass: { sheet: [2, 3, 4, 6, 10] }, toughglass: { sheet: [4, 6, 8, 10, 12] }, slate: { sheet: [6, 10, 20] }, stone: { sheet: [18, 22, 40] }, marble: { sheet: [10, 20] }, sheeted: { sheet: [12, 15, 18, 20, 25] }, yarn: { yarn: [2.85] },
};
/** Pipes and hollow bars: how far across, and the wall. The ones for bamboo, aluminium and round steel up to 40 mm with a thin wall are nominal. */
export const PIPES: Partial<Record<MaterialId, readonly (readonly [across: number, wall: number])[]>> = { steel: [[12, 1], [16, 1.5], [20, 1.5], [25, 1.5], [26.9, 3], [30, 1.5], [33.7, 3], [40, 1.5], [42.4, 3], [48.3, 3], [60.3, 3], [76.1, 3], [88.9, 3]], boxsteel: [[20, 2], [25, 2], [30, 2], [40, 2], [50, 2]], pvc: [[32, 1.8], [40, 1.9], [50, 2]], coppertube: [[15, 0.7], [22, 0.9], [28, 0.9]], carbontube: [[5, 1], [6, 1], [8, 1], [10, 1], [12, 1], [16, 1], [20, 1.5], [25, 1.5], [30, 1.5], [40, 1.5]], bamboo: [[8, 2], [12, 2.5], [16, 3], [20, 3.5], [25, 4], [40, 5]], al: [[10, 1], [12, 1], [16, 1.5], [20, 1.5], [25, 1.5], [30, 2], [40, 2], [50, 2]] };
/** The widest a thin board is sold, mm. The thinnest are only strips. */
const STRIP: Partial<Record<MaterialId, Readonly<Record<number, number>>>> = { pine: { 4: 36, 6: 36 }, oak: { 10.5: 36 } };
export const widest = (m: Material, form: Form, t: number) => (form === "plank" ? STRIP[m.id]?.[t] ?? Infinity : Infinity);
/** Glass is cut from sheets this big, mm. The mirror's is a glazier's own limit, the others are nominal. */
const PANE: Partial<Record<MaterialId, readonly [number, number]>> = { mirror: [3000, 1500], glass: [2400, 1200], toughglass: [2400, 1200] };
/** The longest bars, pipes and canes, mm, where the library's own prices are for shorter ones. Brass, copper pipe and carbon tube are from their pages, the rest are nominal. */
const LONG: Partial<Record<MaterialId, number>> = { bamboo: 2400, brassrod: 3000, coppertube: 3000, carbontube: 2000, boxsteel: 6000, stainless: 3000, silversteel: 2000 };
/** Square ones. The rest are round. */
export const SQUARE: ReadonlySet<MaterialId> = new Set(["boxsteel", "extrusion"]);
/** Ropes and cords by how thick shops sell them, mm. */
const LINES: Partial<Record<MaterialId, readonly number[]>> = { rope: [6, 8, 10, 12, 16, 20, 24, 30, 40], nylonrope: [6, 8, 10, 12, 16, 20, 24], pesrope: [4, 6, 8, 10, 12, 14, 16], pprope: [4, 6, 8, 10, 12, 16, 20], dyneema: [3, 4, 6, 8, 10, 12], paracord: [4], shockcord: [4, 6, 8], wirerope: [1, 1.5, 2, 2.5, 3, 4, 5, 6], cottoncord: [3, 4, 5, 6, 8, 10], thread: [0.3], waxthread: [0.6, 0.8, 1, 1.4] };
/** The thinnest wall worth making by hand or in a mould, mm. Ours. */
export const LEAST: Partial<Record<MaterialId, number>> = { concrete: 20, plaster: 8, hardplaster: 6, clay: 5, earthenware: 6, porcelain: 3, mache: 3, airclay: 5, ovenclay: 3, resin: 3, lamepoxy: 3, upr: 3, pucast: 2.5, silicone: 2, latex: 0.8, pewter: 2, lowmelt: 2, wax: 15, soywax: 20, beeswax: 10, soap: 20 };
/** What a printer lays down, and how much thicker than the thinnest a mould can be. */
const LAYERS = [1.2, 1.6, 2, 2.4, 3.2, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 30], TIMES = [1, 1.25, 1.6, 2, 2.5, 3, 4, 5, 6.5, 8, 10];
const SEEN = new Map<string, readonly number[]>();
/** The thicknesses it comes in, thinnest first: the shops' own from the library, and the nominal ones above. */
export function comesIn(m: Material, form: Form): readonly number[] {
  const key = `${m.id} ${form}`, had = SEEN.get(key); if (had) return had; const r = WHICH[form], shop = form === "bar" && m.id === "extrusion" ? [] : m.sizes.filter((s) => r?.test(s.form) && !(form === "sheet" && /round bar|rod|tube/.test(s.form)) && !(form === "plank" && /dowel/.test(s.form))).flatMap((s) => s.t ?? (s.mm && s.mm[2] > 0 ? [s.mm[2]] : [])), own = m.num.thick?.[0]?.[0];
  const l = form === "print" ? LAYERS : form === "pour" || form === "clay" ? TIMES.map((k) => k * (LEAST[m.id] ?? 3)) : form === "line" ? LINES[m.id] ?? [] : form === "tube" ? (PIPES[m.id] ?? []).map(([d]) => d) : form === "brick" ? (m.id === "brick" ? [65, 102.5, 215] : [64, 114]) : [...shop, ...(NOMINAL[m.id]?.[form] ?? []), ...(!shop.length && !NOMINAL[m.id]?.[form] && own ? [own] : [])], out = [...new Set(l)].sort((a, b) => a - b); SEEN.set(key, out); return out;
}
/** How big a piece shops sell, mm: the longest, and how wide without a joint. */
export function biggest(m: Material, form: Form): [long: number, wide: number] {
  if (form === "print") return /^resin/.test(m.id) ? [160, 120] : [250, 220]; if (form === "line" || form === "strap") return [1e6, form === "strap" && m.id !== "webbing" ? 1200 : 50]; if (form === "roll" || form === "yarn") return [1e5, m.in === "paper" ? 700 : 1500]; if (form === "pour" || form === "clay" || form === "brick") return form === "clay" ? [400, 400] : [2000, 2000];
  if (PANE[m.id] && form === "sheet") return [...PANE[m.id]!]; const l = m.sizes.filter((s) => form !== "sheet" || !/\b(tube|pipe|round bar)\b/.test(s.form)).flatMap((s) => (s.mm?.length ? [[...s.mm].sort((a, b) => b - a)] : [])), long = Math.max(0, ...l.map((x) => x[0])), wide = Math.max(0, ...l.map((x) => x[1])); return form === "sheet" && (m.in === "metal" || m.in === "softmetal" || m.in === "plastic") ? [Math.max(long, 2000), Math.max(wide, 1000)] : form === "sheet" && m.in === "foam" ? [Math.max(long, 1200), Math.max(wide, 600)] : form === "plank" ? [Math.max(long, 2400), Math.max(wide, 190)] : form === "sheet" ? [Math.max(long, 500), Math.max(wide, 250)] : [Math.max(long, LONG[m.id] ?? 1000), form === "block" ? Math.max(wide, 250) : 250];
}

// ---- how a shape is got from a form ----
const FLAT: readonly WayId[] = ["knife", "saw", "laser", "hotwire", "route", "waterjet", "order"], OUTLINE: readonly WayId[] = ["knife", "curve", "laser", "hotwire", "route", "waterjet", "plasma", "order"];
/** Ways to get each kind from each form, and the extra trouble of putting it together. 1 would be a lot. */
const GOT: Record<Kind, Partial<Record<Form, readonly [readonly WayId[], number]>>> = {
  flat: { sheet: [FLAT, 0], plank: [["saw", "curve", "route"], 0], print: [["print"], 0], pour: [["cast"], 0], clay: [["shape", "cast"], 0], roll: [["knife", "fold", "sew"], 0], block: [["knife", "hotwire"], 0], brick: [["lay", "saw"], 0.2] },
  long: { sheet: [FLAT, 0.1], plank: [["saw"], 0], bar: [["saw", "knife", "bend"], 0], tube: [["saw"], 0], print: [["print"], 0], pour: [["cast"], 0.05], clay: [["shape", "cast"], 0.05], roll: [["knife", "fold"], 0.05] },
  lump: { sheet: [FLAT, 0.15], plank: [["saw", "turn"], 0.05], bar: [["saw", "turn"], 0.05], print: [["print"], 0], pour: [["cast"], 0], clay: [["shape", "cast"], 0], block: [["knife", "hotwire", "shape"], 0], brick: [["lay", "saw"], 0.2] },
  walls: { sheet: [FLAT, 0.2], plank: [["saw"], 0.25], print: [["print"], 0], pour: [["cast"], 0.3], clay: [["shape", "cast"], 0.1], roll: [["fold", "sew"], 0.1], brick: [["lay"], 0.3] },
  vessel: { sheet: [["vacuum", "heatbend", "bend"], 0.15], plank: [["turn", "shape"], 0.1], print: [["print"], 0], pour: [["cast"], 0.2], clay: [["shape", "cast"], 0], roll: [["fold", "sew", "knife"], 0.1], brick: [["lay"], 0.35] },
  thin: { roll: [["knife", "plotter", "sew", "fold", "stitch"], 0], yarn: [["knit"], 0], sheet: [FLAT, 0] }, line: { line: [["knife", "knot", "end"], 0], bar: [["bend", "saw"], 0.05] }, strap: { strap: [["knife", "sew", "stitch"], 0], roll: [["knife", "sew", "stitch"], 0.1], sheet: [["bend"], 0.05] },
  soft: { block: [["knife", "sew"], 0], roll: [["knife", "sew"], 0.1], sheet: [["knife"], 0], print: [["print"], 0], pour: [["cast"], 0.1] }, coil: { bar: [["bend"], 0], line: [["knot", "knife", "end"], 0], print: [["print"], 0.1] },
  bent: { bar: [["bend"], 0], sheet: [OUTLINE, 0.05], plank: [["curve", "saw"], 0.05], print: [["print"], 0], pour: [["cast"], 0], clay: [["shape", "cast"], 0], line: [["knot", "end", "knife"], 0.02], strap: [["knife", "sew", "stitch"], 0.02] },
};
/** The ways that would give this shape from that form, and the trouble. Null when it can't be done: a sheet doesn't become a cup, nor glass a tube. */
export function got(m: Material, b: Body, form: Form): readonly [readonly WayId[], number] | null {
  const g = GOT[b.kind][form], round = b.kind === "long" && b.round, isMetal = m.in === "metal" || m.in === "softmetal"; if (!g || (["line", "strap"].includes(form) && b.kind === "bent" && (b.shape === "hook" || (form === "line" && m.rule !== "rope"))) || (b.kind === "line" && form === "bar" && !isMetal)) return null;
  // Only metal makes a band out of a strip of sheet.
  if (b.kind === "strap" && form === "sheet" && !isMetal) return null;
  // A flat strip isn't a round bar, and only paper is rolled up into a rod.
  if (b.kind === "long" && ((form === "bar" && !b.round && b.W > 1.3 * b.T) || (form === "roll" && (m.in !== "paper" || !b.round)))) return null;
  if (b.curved && (b.kind === "flat" || b.kind === "bent") && (form === "sheet" || form === "plank")) return [form === "plank" ? ["curve", "route"] : isMetal || m.in === "plastic" ? [...OUTLINE, "saw"] : OUTLINE, g[1] + 0.02]; if (b.kind === "bent" && form === "sheet" && isMetal) return [["bend"], 0.05]; if (b.kind === "lump" && (form === "plank" ? b.curved : form === "bar" && ["ball", "cone", "dome"].includes(b.shape))) return [["turn", "shape"], g[1]]; if (b.kind === "lump" && form === "sheet" && ["ball", "cone", "dome"].includes(b.shape)) return m.in === "foam" ? [["knife", "hotwire", "shape"], g[1]] : m.in === "timber" || m.in === "board" ? [["turn", "shape"], g[1]] : null;
  if (round && (form === "sheet" || form === "plank")) return form === "plank" && b.shape === "rod" ? [["turn"], 0.1] : null; if (b.kind === "long" && (form === "tube") !== (b.shape === "tube") && form !== "print" && !(form === "tube" && !b.round && SQUARE.has(m.id))) return null; if (form === "bar" && SQUARE.has(m.id) && (round || b.kind !== "long")) return null; if (form === "bar" && b.kind === "lump" && (b.W > 100 || !["rod", "disc", "wheel", "ring", "ball", "cone"].includes(b.shape))) return null;
  // One curved wall: heat bends plastic round one way only, a mould does the rest, and thin metal and card roll up.
  if (b.kind === "vessel" && form === "sheet") { const rolls = b.shape === "tube" || b.shape === "cone" || b.shape === "funnel"; return m.in === "plastic" ? [rolls ? ["heatbend", "vacuum"] : ["vacuum"], g[1]] : isMetal && rolls ? [["bend", "fold"], g[1] + 0.1] : m.in === "paper" && rolls ? [["knife"], g[1]] : null; }
  if (b.kind === "vessel" && form === "roll" && (m.in === "paper" || m.in === "plastic") && !["tube", "cone", "funnel"].includes(b.shape)) return null; if (b.kind === "vessel" && form === "plank" && b.L > 300) return null; return g;
}
/** The thickest a way will do, mm. Where the library's page prints one it's that: tin snips 1 mm, scoring acrylic 3, a knife in thin ply 0.8, lasers 6 in board. The others are ours. */
export function upTo(way: WayId, m: Material, b: Body): number {
  if (way === "knife") return m.in === "metal" || m.in === "softmetal" ? 1 : m.id === "laserply" ? 0.8 : m.in === "plastic" ? (m.id === "petfilm" ? 1 : 3) : m.id === "balsa" ? 6 : m.id === "cork" ? 13 : m.in === "rubber" ? 15 : m.in === "stone" ? 10 : m.in === "foam" ? 100 : m.in === "leather" ? 24 : 12;
  if (way === "laser") return /^acrylic/.test(m.id) ? 10 : m.id === "petgsheet" ? 4.7 : m.id === "bambooboard" ? 5 : m.id === "laserply" || m.id === "mdf" || m.in === "paper" || m.id === "abssheet" ? 6 : 3; if (way === "bend") return b.kind === "vessel" ? 1 : b.kind === "coil" ? 3.2 : m.in === "metal" ? (/^stainless/.test(m.id) ? 6 : 8) : m.in === "softmetal" ? 6 : 4;
  return way === "fold" ? 2 : way === "sew" || way === "stitch" ? (m.id === "wadding" ? 100 : 6) : way === "heatbend" ? 6 : way === "vacuum" ? 4 : way === "saw" && (m.in === "metal" || m.in === "softmetal") && b.kind !== "long" ? (b.W <= 80 ? 25 : 10) : way === "plotter" ? 1 : way === "curve" ? 80 : 1000;
}
/** How much work each way is. 1 would be a lot. Ours. */
export const WORK: Partial<Record<WayId, number>> = { print: 0, laser: 0.02, knife: 0.05, fold: 0.05, plotter: 0.05, knot: 0.02, end: 0.05, saw: 0.1, hotwire: 0.12, bend: 0.15, route: 0.2, sew: 0.2, lay: 0.2, curve: 0.2, turn: 0.25, heatbend: 0.25, vacuum: 0.3, stitch: 0.3, waterjet: 0.35, plasma: 0.35, shape: 0.3, order: 0.4, cast: 0.45, knit: 0.5 };
/** And how much harder some stuff makes it: hard metal, glass, stone, and dust that has to be caught wet. */
const HARD: Partial<Record<GroupId, number>> = { metal: 0.14, softmetal: 0.1, stone: 0.3 }, HARDER: Partial<Record<MaterialId, number>> = { stainless: 0.28, stainless316: 0.28, titanium: 0.45, springsteel: 0.3, silversteel: 0.2, carbon: 0.35, carbontube: 0.2, fr4: 0.35, grpsheet: 0.25, al: 0.08, al5083: 0.08, al1050: 0.04, extrusion: 0.04, al7075: 0.12 };
export const hard = (m: Material) => HARDER[m.id] ?? HARD[m.in] ?? 0;
