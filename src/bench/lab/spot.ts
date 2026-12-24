// How big a spot of high stress has to be before a material feels it.
//
// Right at a hole or a corner the sums give a high peak. Whether that breaks the part depends on what it's made of. Acrylic and glass crack from a peak too small to see. Mild steel gives a little there and carries on.
// Taylor's theory of critical distances turns that into one rule for everything: take the average over twice the material's critical distance, L. L is measured on notched bars, or it's (toughness ÷ strength)² ÷ π.
//   Taylor 2006, https://file.techscience.com/files/sdhm/2006/v2n1/sdhm.2006.002.001.pdf
// Where labs disagree, the smallest answer counts. Where nobody has measured one, the peak itself counts. It's never more than 2 mm: past that a small part has no room for it.
import type { MaterialId } from "../materials/main";
import type { Mat } from "../machine/stuff";

/** The most it's ever averaged over, mm. */
const MOST = 2;
/** L in mm, and where it's from. K is toughness in MPa√m. */
const LONG: Partial<Record<MaterialId, readonly [L: number, from: string]>> = {
  // Prints. For PLA, two labs measured 0.15 to 0.67 and 2.4 to 4.6.
  pla: [0.15, "https://www.mdpi.com/1996-1944/17/21/5207"], lwpla: [0.15, "as PLA"], placf: [0.15, "as PLA"], abs: [0.46, "https://www.mdpi.com/1996-1944/13/21/4716"], asa: [1.29, "https://www.mdpi.com/1996-1944/17/21/5207"], petg: [1, "K 1.81, 32 MPa, https://www.mdpi.com/2073-4360/11/7/1220"], pc: [0.046, "as the sheet"],
  // Plastic sheet and bar
  acrylic: [0.045, "K 1.0 and up, https://eprints.whiterose.ac.uk/102866"], acrylicx: [0.045, "as acrylic"], poly: [0.046, "https://www.mdpi.com/1996-1944/17/21/5207"], hdpe: [3.6, "K 3.5, 33 MPa, MIT 3.91 property table"], pp: [1.4, "K 3.0, 45 MPa, MIT 3.91 property table"], pvc: [0.026, "K 0.54, 60 MPa, MIT 3.91 property table"], pvcsheet: [0.026, "as PVC pipe"], pa6bar: [0.95, "K 3.0, 55 MPa, MIT 3.91 property table"],
  // Tough metals. Under a steady load a peak only makes them give a little: Eurocode 3 checks bolted plates on the average over what's left beside the holes. Repeated loads are another matter, and the fatigue sum counts the peak for those.
  al: [1.9, "K 25, 320 MPa, https://eprints.whiterose.ac.uk/102866"], extrusion: [1.37, "measured on 6063, https://eprints.whiterose.ac.uk/90841"], al5083: [1.9, "softer than 6082, so at least that"], al1050: [1.9, "softer than 6082, so at least that"], al7075: [0.77, "K 28, 570 MPa, MIT 3.91 property table"],
  steel: [1.03, "measured on Q460, a stronger steel, https://eprints.whiterose.ac.uk/103333"], boxsteel: [1.03, "as steel"], galv: [1.03, "as steel"], tinplate: [1.03, "as steel"], stainless: [2.3, "K 50, 590 MPa, MIT 3.91 property table"], stainless316: [2.3, "as 304"],
  springsteel: [0.21, "K 33, 1285 MPa, a hard steel, https://eprints.whiterose.ac.uk/102866"], pianowire: [0.21, "as spring steel"], silversteel: [0.21, "as spring steel, since it's sold to be hardened"],
  copper: [5.4, "K 94, 720 MPa, MIT 3.91 property table"], coppertube: [5.4, "as copper"], brass: [19, "K 80, 325 MPa, MIT 3.91 property table"], brassrod: [19, "as brass"],
  // Glass fibre and carbon, on plates with holes
  carbon: [1.3, "half of 2.6, https://www.icas.org/icas_archive/ICAS2018/data/papers/ICAS2018_0677_paper.pdf"], carbontube: [1.3, "as the plate"], grpsheet: [1.8, "K 40, 530 MPa, MIT 3.91 property table"], fr4: [1.8, "as glass fibre sheet"],
  // Hard and brittle
  glass: [0.13, "K 0.71, 35 MPa, MIT 3.91 property table"], mirror: [0.13, "as glass"], granite: [0.5, "https://www.mdpi.com/2076-3263/14/7/176"], marble: [1.1, "https://www.mdpi.com/2076-3263/14/7/176"], stone: [0.4, "sandstone, https://www.mdpi.com/2076-3263/14/7/176"], concrete: [2.4, "the least of three labs, https://shura.shu.ac.uk/35453"], resin: [0.039, "K 0.50, 45 MPa, MIT 3.91 property table"], lamepoxy: [0.039, "as resin"],
};
/** Wood is still sprung the same every way in the cube solver, so its peaks beside a hole aren't true ones yet. Until they are, wood keeps the 2 mm it had. */
const WOOD = new Set<string>(["pine", "softwood", "c24", "cedar", "larch", "douglas", "oak", "walnut", "beech", "ash", "maple", "sapele", "lime", "tulipwood", "balsa", "bamboo", "ply", "mdf", "marineply", "softply", "laserply", "osb", "chipboard", "melamine", "hardboard", "mdfmr", "bambooboard"]);
/** How wide a spot of high stress has to be to count in this material, metres. Nought where the peak itself counts. */
export const spotOf = (mat: Mat): number => (WOOD.has(mat) ? MOST : Math.min(MOST, 2 * (LONG[mat as MaterialId]?.[0] ?? 0))) / 1000;
/** Where its critical distance comes from, if anybody has measured one. */
export const spotFrom = (mat: Mat): string | undefined => LONG[mat as MaterialId]?.[1];
