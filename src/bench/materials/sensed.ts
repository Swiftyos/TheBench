// What each material does to the light, sound and radio that sensors send out, and how it glows to a heat camera. It's on its own because the test flight needs it and doesn't need the rest of the library.
// A property nobody we could find prints is left out, and the simulator says "not known" instead of guessing.
import { IDS, MAINS, type MaterialId } from "./main";
import type { Num, Prop } from "./types";

type Sensed = Partial<Record<"laser" | "through" | "echo" | "eps" | "sigma" | "glow", readonly Num[]>>;
/** The frequency the figures for radio are worked out at, GHz. Small radars for drones and cars use this band. */ export const GHZ = 24;
/** ITU-R P.2040-4, table 3: permittivity a·f^b and conductivity c·f^d, f in GHz. */
const radio = (a: number, c: number, d: number, of: string): Sensed => ({ eps: [[a, "b", "itu2040", `${of}, up to 40 GHz or more`]], sigma: [[Number((c * GHZ ** d).toPrecision(3)), "w", "itu2040", `${of}: ${c} × ${GHZ}^${d}, at ${GHZ} GHz`]] });
const ITU = {
  concrete: radio(5.24, 0.0462, 0.7822, "concrete"),
  brick: radio(3.91, 0.0238, 0.16, "brick"),
  plaster: radio(2.73, 0.0085, 0.9395, "plasterboard"),
  wood: radio(1.99, 0.0047, 1.0718, "wood"),
  glass: radio(6.31, 0.0036, 1.3394, "glass"),
  chip: radio(2.58, 0.0217, 0.78, "chipboard"),
  ply: radio(2.71, 0.33, 0, "plywood"),
  marble: radio(7.074, 0.0055, 0.9262, "marble"),
  asphalt: radio(4.83, 0.0108, 1.3969, "asphalt"),
  vinyl: radio(3.62, 0.0051, 0.8422, "vinyl tile"),
  carpet: radio(2.08, 0.0009, 0.82, "carpet tile"),
  metal: radio(1, 1e7, 0, "metal"),
};
const glow = (v: number, from: "raytek" | "etglow" | "optris" | "leafglow" | "roofglow", of: string, ...more: Num[]): Sensed => ({ glow: [[v, "b", from, of], ...more] }),
  laser = (v: number, from: "riegl" | "sicklrs", of: string, ...more: Num[]): Sensed => ({ laser: [[v, "m", from, of], ...more] });
/** Clear, polished and lossless: what comes back off both faces, and what goes through, from how much it bends light. */
const pane = (n: number): Sensed => {
  const r = ((n - 1) / (n + 1)) ** 2,
    back = (2 * r) / (1 + r),
    f = (v: number) => Math.round(v * 1000) / 10;
  return { laser: [[f(back), "w", "", `square on only. Both faces, from a refractive index of ${n}`]], through: [[f(1 - back), "w", "", `one clean pane, square on, from a refractive index of ${n}`]] };
};
const all = (ids: string, s: Sensed) => Object.fromEntries(ids.split(" ").map((id) => [id, s])),
  PLASTIC = glow(0.95, "raytek", "plastic you can't see through, over half a millimetre thick, 8 to 14 µm"),
  RUBBER = glow(0.95, "raytek", "rubber, 8 to 14 µm"),
  CLOTH = glow(0.95, "raytek", "cloth, 8 to 14 µm");
const LISTS: Record<string, Sensed>[] = [
  all("pla petg asa nylon tpu abs pc pa petgcf placf hdpe pom pa6bar hips abssheet pvcfoam", PLASTIC),
  all("pine softwood c24 cedar larch douglas oak walnut beech ash maple sapele lime tulipwood balsa bamboo", { ...ITU.wood, ...glow(0.9, "raytek", "wood, 0.90 to 0.95, 8 to 14 µm") }),
  all("ply mdf marineply softply laserply osb chipboard hardboard mdfmr bambooboard", glow(0.9, "raytek", "wood, 0.90 to 0.95, 8 to 14 µm")),
  all("ply marineply softply laserply", ITU.ply),
  all("chipboard", ITU.chip),
  { pine: { ...laser(94, "riegl", "planed pine, clean and dry, about 0.9 µm") }, c24: laser(94, "riegl", "planed pine, clean and dry, about 0.9 µm"), oak: glow(0.885, "etglow", "planed oak"), beech: glow(0.935, "etglow", "planed beech") },
  all("al extrusion al5083 al1050 al7075 steel boxsteel galv stainless stainless316 springsteel pianowire silversteel tinplate copper coppertube brass brassrod bronze bearingbronze pewter lowmelt titanium", ITU.metal),
  all("al al5083 al1050 al7075", { ...laser(110, "sicklrs", "black anodised, square on. 110 to 150, where matt white is 100"), ...glow(0.05, "optris", "polished, 0.04 to 0.06", [0.77, "b", "etglow", "anodised"], [0.2, "b", "etglow", "gone dull in the air, 0.2 to 0.31"]) }),
  all("extrusion", { ...laser(110, "sicklrs", "black anodised, square on. 110 to 150, where matt white is 100"), ...glow(0.77, "etglow", "anodised") }),
  all("steel boxsteel springsteel pianowire silversteel", { ...laser(140, "sicklrs", "high gloss, square on. 140 to 200, where matt white is 100"), ...glow(0.74, "optris", "with a skin of oxide", [0.07, "b", "etglow", "polished"], [0.61, "b", "etglow", "rusty iron"]) }),
  all("galv", glow(0.23, "etglow", "new", [0.88, "b", "etglow", "old"])),
  all("stainless stainless316", { ...laser(120, "sicklrs", "shiny, square on. 120 to 150, where matt white is 100"), ...glow(0.075, "etglow", "polished", [0.85, "b", "etglow", "weathered"]) }),
  all("copper coppertube", glow(0.02, "optris", "polished", [0.78, "b", "etglow", "gone dark with oxide"])),
  all("brass brassrod", glow(0.03, "etglow", "polished")),
  {
    acrylic: { ...pane(1.48), ...PLASTIC },
    acrylicx: { ...pane(1.48), ...PLASTIC },
    poly: { ...pane(1.57), ...PLASTIC },
    glass: { ...pane(1.51), ...ITU.glass, ...glow(0.92, "etglow", "smooth glass") },
    toughglass: { ...pane(1.51), ...ITU.glass, ...glow(0.92, "etglow", "smooth glass") },
    mirror: glow(0.92, "etglow", "smooth glass, which is all a heat camera sees of it"),
  },
  all("pvc pvcsheet", { ...laser(50, "sicklrs", "grey PVC"), ...glow(0.91, "etglow", "PVC, 0.91 to 0.93") }),
  {
    pp: glow(0.97, "etglow", "polypropylene"),
    ptfe: glow(0.92, "etglow", "PTFE"),
    hdpe: glow(0.92, "etglow", "black polyethylene"),
    hips: { ...laser(110, "riegl", "white plastic with a shine, square on, about 0.9 µm"), ...PLASTIC },
    fr4: glow(0.91, "optris", "glass-fibre board"),
    grpsheet: glow(0.91, "optris", "glass-fibre board"),
  },
  all("rubber naturalrubber nitrilerubber siliconesheet silicone", RUBBER),
  { rubber: { ...laser(2, "riegl", "black tyre wall, about 0.9 µm"), ...RUBBER }, neoprene: { ...laser(5, "riegl", "black neoprene, about 0.9 µm"), ...RUBBER } },
  all("cotton canvas denim linen jersey fleece yarn nylonskirt cordura pes plush fur velvet satin hessian tweed terry lycra felt craftfelt", CLOTH),
  all("leather chromeleather", glow(0.75, "optris", "tanned, 0.75 to 0.80")),
  all("cardboard doublecard card paper kraftpaper greycard mountcard washipaper mache", glow(0.95, "raytek", "paper, any colour, 8 to 14 µm")),
  {
    paper: { ...laser(80, "sicklrs", "white and matt"), ...glow(0.95, "raytek", "paper, any colour, 8 to 14 µm") },
    greycard: { ...laser(20, "sicklrs", "grey cardboard"), ...glow(0.95, "raytek", "paper, any colour, 8 to 14 µm") },
    sofafoam: { echo: [[90, "p", "pleban", "open-cell polyurethane foam, 90 to 100 from 4 to 40 kHz, square on"]] },
  },
  {
    clay: glow(0.95, "raytek", "ceramic, 8 to 14 µm"),
    earthenware: glow(0.95, "raytek", "clay, 8 to 14 µm"),
    porcelain: glow(0.92, "etglow", "glazed porcelain"),
    plaster: { ...laser(100, "sicklrs", "white plaster"), ...ITU.plaster, ...glow(0.91, "etglow", "plaster, 0.91 up") },
    hardplaster: { ...laser(100, "sicklrs", "white plaster"), ...ITU.plaster, ...glow(0.91, "etglow", "plaster, 0.91 up") },
    concrete: { ...laser(24, "riegl", "smooth concrete, about 0.9 µm"), ...ITU.concrete, ...glow(0.95, "raytek", "concrete, 8 to 14 µm") },
    brick: { ...ITU.brick, ...glow(0.93, "etglow", "rough red brick") },
    stone: glow(0.59, "etglow", "sandstone", [0.98, "b", "raytek", "limestone, 8 to 14 µm"]),
    granite: glow(0.96, "etglow", "granite"),
    marble: { ...ITU.marble, ...glow(0.95, "etglow", "white marble") },
  },
];
/** Solid right through, near enough, so sound can only get in by shaking it. */ const DENSE = new Set(["print", "timber", "board", "metal", "softmetal", "plastic", "stone", "clay", "cast"]);
/** The share of a sound that gets into something solid from air: 4·z/Z, where Z is the root of stiffness times density and air's is 413. It's always tiny, which is why a sonar hears glass and steel alike. */
const solid = (id: MaterialId): Sensed => {
  const m = MAINS[id];
  if (!m.e || m.e[0] < 0.5 || !DENSE.has(m.in)) return {};
  return { echo: [[Number(((400 * 413) / Math.sqrt(m.e[0] * 1e9 * m.rho[0])).toPrecision(2)), "w", "", "from its stiffness and weight, as if it had no pores"]] };
};
export const SENSED = Object.fromEntries(IDS.map((id) => [id, LISTS.reduce<Sensed>((a, l) => ({ ...a, ...l[id] }), solid(id))])) as Record<MaterialId, Sensed>;
/** Which ones are smooth enough to act as a mirror to light, so a laser comes back only when it hits them square on. */
export const MIRRORS = new Set<string>("al al5083 al1050 al7075 extrusion galv stainless stainless316 springsteel pianowire silversteel tinplate copper coppertube brass brassrod acrylic acrylicx poly petgsheet petfilm glass toughglass mirror water".split(" "));

/** Things out in the world that nobody builds with, but that sensors look at. */
export const OUTSIDE: Record<string, { name: string } & Sensed> = {
  grass: { name: "grass", ...glow(0.983, "roofglow", "grass, 8 to 14 µm") },
  leaves: { name: "leaves", ...laser(60, "riegl", "broad-leaved trees, about 0.9 µm. Conifers are 30"), ...glow(0.958, "leafglow", "broad-leaved trees, 8 to 14 µm") },
  soil: { name: "bare earth", ...glow(0.92, "optris", "dry soil, 0.95 when it's wet") },
  sand: { name: "dry sand", ...laser(50, "riegl", "beach sand, about 0.9 µm"), ...glow(0.9, "raytek", "sand, 8 to 14 µm") },
  snow: { name: "snow", ...laser(80, "riegl", "80 to 90, about 0.9 µm"), ...glow(0.9, "raytek", "snow, 8 to 14 µm") },
  asphalt: { name: "tarmac", ...laser(17, "riegl", "asphalt with pebbles, about 0.9 µm"), ...ITU.asphalt, ...glow(0.95, "raytek", "asphalt, 8 to 14 µm"), echo: [[0.1, "n", "", "a hard surface. Its pores aren't counted"]] },
  carpet: { name: "carpet", ...ITU.carpet, ...glow(0.95, "raytek", "cloth, 8 to 14 µm") },
  tile: { name: "floor tiles", ...ITU.vinyl, ...glow(0.95, "raytek", "ceramic, 8 to 14 µm"), echo: [[0.1, "n", "", "a hard surface"]] },
  water: { name: "water", laser: [[2, "w", "", "square on only, from a refractive index of 1.33"]], ...glow(0.93, "raytek", "water, 8 to 14 µm"), echo: [[0.11, "w", "", "4 × 413 over 1.48 million"]] },
  paint: { name: "paint", ...glow(0.9, "raytek", "paint, 0.90 to 0.95, 8 to 14 µm") },
  clothes: { name: "clothes", ...CLOTH },
  skin: { name: "skin", ...glow(0.98, "optris", "human skin") },
};
export const SENSES = ["laser", "through", "echo", "eps", "sigma", "glow"] as const satisfies readonly Prop[];
/** One figure for a material or something out of doors, or NaN when nobody prints it. What lets no light through needs no page to say so. */
export const senseOf = (id: string, p: (typeof SENSES)[number]): number => ((SENSED as Record<string, Sensed>)[id] ?? OUTSIDE[id])?.[p]?.[0][0] ?? (p === "through" ? 0 : NaN);
