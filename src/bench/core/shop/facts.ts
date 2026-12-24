// What each tool really does, as numbers: how thick it cuts, how narrow a strip it leaves, how far out it may be, how long it takes. Every row says how sure it is and which page it came from.
// Only facts in here. What they mean for a part is worked out in index.ts. A tool with no row makes nothing, and MAKES_NOTHING says why.
import type { MaterialId } from "../../materials/main";
import type { ToolId } from "../../materials/tools";
import type { Num } from "../types";

/** What a row is about. A material is looked up as itself first, then as its family, then as "any". So one material's own row beats its family's: outdoor ply isn't laser ply, and spring steel isn't mild steel. */
export type Family = "softwood" | "hardwood" | "ply" | "mdf" | "acrylic" | "card" | "foam" | "cloth" | "steel" | "aluminium" | "pla" | "petg" | "printed" | "resin" | "any";
/** `thick` the most it goes through, `thin` the least it cuts cleanly, `wide` the widest piece it takes, `throat` how far in from an edge it reaches, `kerf` how much the cut eats, `web` the narrowest strip it leaves, `radius` the tightest inside corner, `off` how far out an edge may be, `place` how far out a hole's middle may be, `square` how far it leans, all mm or degrees.
 * `speed` is mm a minute for a cut, seconds for a hole, cm³ an hour for a printer and mm³ a minute for a file. `setup` and `pierce` are minutes. `bits` are the sizes in the usual set, `sizes` what a key or a spanner fits, `hole_off` how much wider than asked a hole comes out. `overhang` is degrees from upright. */
export type Key = "thick" | "thin" | "wide" | "throat" | "kerf" | "web" | "radius" | "off" | "place" | "place_worst" | "square" | "lean" | "speed" | "setup" | "pierce" | "bits" | "sizes" | "hole_most" | "hole_least" | "hole_deep" | "hole_off" | "bed_x" | "bed_y" | "bed_z" | "nozzle" | "wall" | "overhang" | "bridge" | "gap_slide" | "gap_loose" | "gap_snug";
/** What it's about, what's measured, how much, how sure, which page (nothing: common knowledge, or worked out from the other rows), and the size it was measured at: how thick, or how wide a hole, mm. */
export type Row = readonly [stuff: Family | MaterialId, key: Key, v: number | readonly number[], sure: Num["sure"], from?: PageId | "", at?: number];
/** Where the rows come from. `tool` is the page the tool's own row in materials/tools.ts names. */
export const PAGES = {
  tool: "../../materials/tools.ts",
  ukworkshop: "https://ukworkshop.co.uk/threads/hand-rip-sawing.105358/page-2",
  guilds: "https://cityandguilds.com/-/media/productdocuments/construction_and_the_built_environment/construction/6706/6706_level_1/assessment_materials/6706-13_practical_task_manual_v1-1-pdf.ashx",
  bahcoHack: "https://www.cromwell.co.uk/shop/hand-tools/hand-saws/317-hacksaw-300mm-blade-bi-metal/p/BAH5382144G",
  dewalt: "https://www.toolstation.com/dewalt-dcd709d2t-gb-18v-xr-brushless-compact-combi-drill/p60545",
  bitSet: "https://www.toolstation.com/hss-metric-drill-bit-set/p63041",
  flatBits: "https://www.screwfix.com/p/erbauer-hex-shank-flat-wood-drill-bit-set-8-pieces/184ph",
  engineersEdge: "https://www.engineersedge.com/manufacturing/drill-mechanical-tolerances.htm",
  machinery: "https://online.flippingbook.com/view/954192180/1065",
  jlcDrill: "https://www.jlconline.com/products-tools/power-tools/dewalt-20v-max-xr-compact-drill-driver_o/",
  jlcDrills: "https://www.jlconline.com/tools/fastening-tools/power-tools/tool-test-heavy-duty-18-volt-drill-drivers_o/",
  follansbee: "https://peterfollansbeejoinerswork.substack.com/p/how-long-does-that-take",
  ptrBits: "https://www.protoolreviews.com/tools/power/accessories/milwaukee-red-helix-drill-bits/18480/",
  bambuA1: "https://cdn.shopify.com/s/files/1/0635/8247/0318/files/A1_Spec_EN_1.pdf",
  fabTechworks: "https://fabacademy.org/2026/labs/techworks/week5/week5.html",
  prusa: "https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135",
  prusaPetg: "https://help.prusa3d.com/article/petg_2059",
  ufl: "https://makerspace.uflib.ufl.edu/services/3dprocess/recommended-software-for-3d-printing/designing-for-3d-printing-tolerances-on-the-mk4-and-xl/",
  radarA1: "https://www.techradar.com/pro/bambu-labs-a1-review",
  mitCba: "https://fab.cba.mit.edu/classes/863.25/CBA/group_assignments/week4",
  fabSingapore: "https://fabacademy.org/2025/labs/singapore/group.assignments/wk05_group.html",
  h2dOwner: "https://forum.bambulab.com/t/h2d-geometric-accuracy/172678/38",
  flowOwners: "https://forum.bambulab.com/t/understanding-maximum-volumetric-speed-in-3d-printing/154093",
  falconA1: "https://www.creality.com/products/creality-falcon-a1-laser-engraver",
  falcon10W: "https://cdn.shopify.com/s/files/1/0799/8714/7049/files/Recommended_parameters_for_10W.pdf",
  lightburnPly: "https://forum.lightburnsoftware.com/t/longer-ray5-10w-not-cutting/175663",
  lightburnKerf: "https://forum.lightburnsoftware.com/t/diode-laser-module-recommendation-for-thin-kerf/110000",
  oakKerf: "https://bioresources.cnr.ncsu.edu/resources/influence-of-diode-laser-cutting-parameters-on-kerf-and-heat-affected-zone-in-oak-and-walnut/",
  sculpteo: "https://info.sculpteo.com/hubfs/Material%20comparisons/Laser%20cutting%20materials%20design%20guidelines.pdf",
  gweikeCloud: "https://www.boxford.co.uk/gweike-cloud-desktop-laser-cutter-co2-product-detail/",
  gweike: "https://www.gwklaser.com/co2-laser-cutting-parameters-guide.html",
  delvies: "https://delviesplastics.com/blogs/laser-cutting-settings/omtech-acrylic-laser-cutting-settings",
  martin: "https://stephen-martin-cd9f.squarespace.com/laser-cutter-setting",
  ponoko: "https://help.ponoko.com/en/articles/4442594-how-much-material-does-the-laser-burn-away",
  ponokoBirch: "https://www.ponoko.com/materials/birch-plywood",
  pololu: "https://www.pololu.com/docs/0J24/all",
  testixSaw: "https://testix.co.uk/test/best-hand-saw",
  bahcoCoping: "https://www.toolstation.com/bahco-coping-saw/p98940",
  pegas: "https://www.leevalley.com/en-gb/shop/tools/hand-tools/saws/coping/72682-pegas-coping-saw-blades",
  olson: "https://www.mcfeelys.com/media/files/McFeelys_Olson_How_Tos.pdf",
  draperJig: "https://www.toolstation.com/draper-jigsaw-710w/p52134",
  testixJig: "https://testix.co.uk/test/best-jigsaw",
  jlcCorded: "https://www.jlconline.com/tools/fastening-tools/power-tools/jig-saws_o",
  jlcCordless: "https://www.jlconline.com/tools/fastening-tools/power-tools/18-volt-cordless-jigsaws_o/",
  bobvila: "https://www.bobvila.com/articles/how-to-cut-plexiglass.md",
  marples: "https://www.toolstation.com/irwin-marples-m373-chisel-set/p96259",
  draperPress: "https://drapertools.com/product/38255/5-speed-bench-drill-350w",
  fwwPress: "https://www.finewoodworking.com/membership/pdf/9051/011192068.pdf",
  pineHoles: "https://bioresources.cnr.ncsu.edu/wp-content/uploads/2021/06/BioRes_16_3_5407_Sydor_ML_Effective_Diams_Drilled_Holes_Pinewood_Changes_Humidity_19031.pdf",
  boardHoles: "https://www.drewno-wood.pl/Effect-of-Wood-based-Material-Type-on-Drilled-Hole-Diameter",
  fwwForstner: "https://www.finewoodworking.com/2008/03/01/tool-test-forstner-bits",
  ptrBits2: "https://www.protoolreviews.com/?p=109845",
  trend: "https://www.rapidonline.com/trend-t4ek-1-4in-variable-speed-router-850w-240v-97-4691",
  radarTtc: "https://www.techradar.com/pro/twotrees-ttc450-pro-cnc-router-machine-review",
  draperBand: "https://drapertools.com/product/82756/bandsaw-with-steel-table-200mm-250w",
  modulor: "https://www.modulor.de/en/birch-aircraft-plywood.html",
  glowforge: "https://community.glowforge.com/t/inspecting-thin-plywood-for-voids-and-glue/26922",
  atomm: "https://www.atomm.com/materials-lab/official",
} as const;
export type PageId = keyof typeof PAGES;

export const REACH: Readonly<Partial<Record<ToolId, readonly Row[]>>> = {
  // Saws that go straight.
  handsaw: [
    ["softwood", "thick", 75, "usual"], ["hardwood", "thick", 50, "tested", "ukworkshop"], ["ply", "thick", 25, "usual"], ["mdf", "thick", 25, "usual"], ["acrylic", "thick", 0, "usual"], ["any", "kerf", 1.4, "sum"],
    ["any", "radius", 300, "usual"], ["softwood", "web", 10, "usual"], ["ply", "web", 15, "usual"], ["mdf", "web", 15, "usual"], ["any", "off", 2, "usual", "guilds"], ["any", "place", 1, "usual", "guilds"],
    ["any", "square", 2, "usual"], ["softwood", "speed", 550, "sum", "", 18], ["softwood", "speed", 260, "sum", "", 38], ["hardwood", "speed", 163, "tested", "ukworkshop", 51], ["ply", "speed", 670, "sum", "", 9],
    ["ply", "speed", 330, "sum", "", 18], ["any", "setup", 3, "usual"],
  ],
  // Spring steel and piano wire are harder than any saw, snip or drill here. Only a grinding disc goes through them.
  hacksaw: [
    ["springsteel", "thick", 0, "usual"], ["pianowire", "thick", 0, "usual"], ["steel", "thick", 25, "usual"], ["aluminium", "thick", 40, "usual"], ["steel", "thin", 3, "usual"], ["any", "throat", 110, "usual", "bahcoHack"], ["any", "kerf", 1, "sum"], ["any", "radius", 150, "usual"],
    ["any", "web", 3, "usual"], ["any", "off", 1, "usual"], ["any", "square", 2, "usual"], ["steel", "speed", 80, "sum", "", 3], ["aluminium", "speed", 230, "sum", "", 3], ["any", "setup", 3, "usual"],
    ["any", "place", 0.5, "usual"],
  ],
  drill: [
    ["springsteel", "hole_most", 0, "usual"], ["pianowire", "hole_most", 0, "usual"], ["softwood", "hole_most", 30, "usual", "dewalt"], ["hardwood", "hole_most", 30, "usual", "dewalt"], ["ply", "hole_most", 30, "usual", "dewalt"], ["mdf", "hole_most", 30, "usual", "dewalt"],
    ["steel", "hole_most", 13, "usual", "dewalt"], ["aluminium", "hole_most", 13, "usual", "dewalt"], ["any", "hole_least", 1, "usual", "bitSet"], ["acrylic", "hole_most", 10, "usual"], ["pla", "hole_most", 10, "usual"], ["petg", "hole_most", 10, "usual"], ["printed", "hole_most", 10, "usual"], ["resin", "hole_most", 10, "usual"],
    ["any", "bits", [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10], "usual", "bitSet"], ["softwood", "bits", [12, 16, 18, 20, 22, 25, 28, 32], "usual", "flatBits"],
    ["hardwood", "bits", [3, 4, 5, 6, 7, 8, 9, 10], "usual"], ["any", "hole_deep", 33, "usual", "", 3], ["any", "hole_deep", 52, "usual", "", 5], ["any", "hole_deep", 57, "usual", "", 6], ["any", "hole_deep", 75, "usual", "", 8],
    ["any", "hole_deep", 87, "usual", "", 10], ["softwood", "hole_deep", 120, "usual", "", 25], ["any", "square", 5, "usual"], ["any", "place", 1, "usual", "engineersEdge"], ["any", "place_worst", 2, "usual", "guilds"],
    ["steel", "hole_off", 0.11, "tested", "machinery", 3.2], ["steel", "hole_off", 0.17, "tested", "machinery", 6.4], ["steel", "hole_off", 0.2, "tested", "machinery", 12.7], ["aluminium", "hole_off", 0.2, "usual", "", 6],
    ["softwood", "hole_off", 0.2, "usual", "", 8], ["softwood", "hole_off", 0.5, "usual", "", 25], ["softwood", "speed", 5, "tested", "jlcDrill", 25], ["softwood", "speed", 12, "tested", "jlcDrills", 38],
    ["softwood", "speed", 4, "usual", "", 6], ["hardwood", "speed", 30, "usual", "follansbee", 51], ["steel", "speed", 10, "tested", "ptrBits", 3.2], ["aluminium", "speed", 8, "usual", "", 5], ["any", "setup", 1, "usual"],
  ],
  printer: [
    ["any", "bed_x", 256, "maker", "bambuA1"], ["any", "bed_y", 256, "maker", "bambuA1"], ["any", "bed_z", 256, "maker", "bambuA1"], ["any", "nozzle", 0.4, "maker", "bambuA1"], ["pla", "wall", 0.8, "tested", "fabTechworks"],
    ["petg", "wall", 0.9, "maker", "prusa"], ["pla", "overhang", 45, "tested", "fabTechworks"], ["petg", "overhang", 45, "maker", "prusa"], ["pla", "bridge", 15, "tested", "fabTechworks"],
    ["petg", "bridge", 10, "usual", "prusaPetg"], ["any", "gap_slide", 0.25, "usual", "ufl"], ["any", "gap_loose", 0.35, "usual", "ufl"], ["any", "gap_snug", 0.15, "usual", "ufl"], ["pla", "off", 0.1, "tested", "radarA1"],
    ["petg", "off", 0.1, "usual", "mitCba"], ["any", "place", 0.1, "usual"], ["any", "square", 0.3, "usual"], ["any", "hole_off", -0.3, "tested", "fabSingapore", 10], ["pla", "hole_off", -0.11, "tested", "h2dOwner", 3],
    ["petg", "hole_off", -0.04, "tested", "mitCba", 10], ["petg", "hole_off", 0.15, "tested", "mitCba", 3], ["any", "hole_least", 1, "usual"], ["pla", "speed", 22, "usual", "flowOwners"], ["petg", "speed", 16, "usual"],
    ["any", "setup", 10, "usual"], ["any", "web", 1.2, "usual"], ["any", "radius", 0.2, "sum"],
  ],
  // Outdoor glue stops either laser in spots, so ply and strand board made with it don't count. A diode laser's blue light goes straight through clear acrylic. The same maker says black goes up to 4.5 mm, but nobody can say yet that theirs is black.
  diodelaser: [
    ["marineply", "thick", 0, "usual", "glowforge"], ["softply", "thick", 0, "usual", "glowforge"], ["osb", "thick", 0, "usual", "glowforge"], ["bambooboard", "thick", 0, "usual"], ["any", "bed_x", 381, "maker", "falconA1"], ["any", "bed_y", 305, "maker", "falconA1"], ["any", "bed_z", 20, "usual"], ["softwood", "speed", 350, "maker", "falcon10W", 2], ["softwood", "speed", 200, "maker", "falcon10W", 4],
    ["softwood", "speed", 150, "maker", "falcon10W", 5], ["softwood", "speed", 77, "sum", "falcon10W", 8], ["softwood", "speed", 275, "sum", "falcon10W", 3], ["ply", "speed", 160, "sum", "lightburnPly", 3],
    ["hardwood", "speed", 77, "sum", "falcon10W", 5], ["card", "speed", 3500, "maker", "falcon10W", 0.2], ["card", "speed", 1000, "usual", "", 2],
    ["mdf", "speed", 100, "usual", "", 3], ["softwood", "thick", 8, "maker", "falcon10W"], ["ply", "thick", 4, "usual"], ["mdf", "thick", 3, "usual"], ["acrylic", "thick", 0, "usual", "atomm"],
    ["aluminium", "thick", 0, "usual"], ["steel", "thick", 0, "usual"], ["any", "kerf", 0.15, "usual", "lightburnKerf"], ["hardwood", "kerf", 0.23, "tested", "oakKerf", 2.5], ["any", "lean", 1.5, "usual"],
    ["any", "off", 0.2, "usual"], ["any", "place", 0.1, "usual"], ["any", "radius", 0.1, "sum"], ["any", "web", 3, "sum", "sculpteo", 3], ["any", "setup", 10, "usual"], ["any", "pierce", 0.05, "usual"],
    ["any", "hole_least", 0.5, "usual"],
  ],
  co2laser: [
    ["marineply", "thick", 0, "usual", "glowforge"], ["softply", "thick", 0, "usual", "glowforge"], ["osb", "thick", 0, "usual", "glowforge"], ["bambooboard", "thick", 5, "usual"], ["any", "bed_x", 510, "usual", "gweikeCloud"], ["any", "bed_y", 300, "usual", "gweikeCloud"], ["any", "bed_z", 50, "usual", "gweikeCloud"], ["acrylic", "speed", 600, "maker", "gweike", 3],
    ["acrylic", "speed", 300, "maker", "gweike", 5], ["mdf", "speed", 420, "maker", "gweike", 3], ["mdf", "speed", 210, "maker", "gweike", 5], ["ply", "speed", 240, "usual", "gweike", 3],
    ["ply", "speed", 180, "usual", "gweike", 5], ["softwood", "speed", 480, "sum", "gweike", 3], ["softwood", "speed", 330, "sum", "gweike", 5], ["acrylic", "speed", 240, "usual", "delvies", 6.35],
    ["softwood", "speed", 300, "usual", "martin", 6], ["hardwood", "speed", 180, "usual", "martin", 6], ["card", "speed", 2100, "usual", "martin", 2], ["softwood", "thick", 12, "usual", "gweikeCloud"], ["ply", "thick", 9, "usual"],
    ["mdf", "thick", 6, "usual"], ["acrylic", "thick", 12.7, "usual", "delvies"], ["aluminium", "thick", 0, "usual"], ["steel", "thick", 0, "usual"], ["any", "kerf", 0.2, "maker", "ponoko"],
    ["ply", "kerf", 0.2, "maker", "ponokoBirch", 3], ["acrylic", "kerf", 0.2, "maker", "ponoko", 3], ["any", "lean", 1.5, "maker", "pololu"], ["any", "off", 0.13, "maker", "ponoko"], ["any", "place", 0.13, "maker", "ponoko"],
    ["any", "hole_off", 0.2, "maker", "ponoko"], ["any", "hole_least", 0.25, "maker", "pololu"], ["ply", "web", 3, "maker", "sculpteo", 3], ["acrylic", "web", 3, "maker", "sculpteo", 3], ["mdf", "web", 3, "maker", "sculpteo", 3],
    ["ply", "web", 5, "maker", "sculpteo", 5], ["mdf", "web", 6, "maker", "sculpteo", 6], ["any", "radius", 0.13, "sum", "pololu"], ["any", "setup", 10, "usual"], ["any", "pierce", 0.05, "usual"],
  ],
  copingsaw: [
    ["softwood", "thick", 20, "usual"], ["ply", "thick", 12, "usual"], ["mdf", "thick", 12, "tested", "testixSaw"], ["acrylic", "thick", 5, "usual"], ["any", "throat", 130, "usual", "bahcoCoping"],
    ["any", "kerf", 0.71, "usual", "pegas"], ["any", "radius", 5, "sum", "olson"], ["any", "web", 5, "usual"], ["any", "off", 2, "usual", "guilds"], ["any", "square", 3, "usual"], ["any", "place", 1, "usual"],
    ["ply", "speed", 100, "usual", "", 3], ["ply", "speed", 50, "usual", "", 6], ["softwood", "speed", 30, "usual", "", 18], ["any", "setup", 3, "usual"], ["any", "pierce", 3, "usual"],
  ],
  jigsaw: [
    ["springsteel", "thick", 0, "usual"], ["pianowire", "thick", 0, "usual"], ["softwood", "thick", 80, "usual", "draperJig"], ["steel", "thick", 10, "usual", "draperJig"], ["hardwood", "thick", 40, "tested", "testixJig"], ["ply", "thick", 25, "usual"], ["mdf", "thick", 25, "usual"],
    ["any", "kerf", 1.5, "usual"], ["any", "radius", 12, "usual"], ["any", "web", 10, "usual"], ["any", "off", 2, "usual", "guilds"], ["hardwood", "square", 2.4, "sum", "jlcCorded", 38],
    ["softwood", "square", 1, "usual", "jlcCorded", 38], ["ply", "speed", 1600, "sum", "jlcCordless", 19], ["any", "setup", 5, "usual"], ["any", "pierce", 2, "usual"], ["any", "place", 1, "usual"],
  ],
  craftknife: [
    ["card", "thick", 3, "usual"], ["ply", "thick", 0.8, "usual", "modulor"], ["balsa", "thick", 5, "usual"], ["acrylic", "thick", 3, "usual", "bobvila"], ["any", "kerf", 0, "usual"], ["card", "radius", 3, "usual"],
    ["card", "web", 2, "usual"], ["card", "off", 0.5, "usual"], ["card", "place", 0.5, "usual"], ["card", "square", 2, "usual"], ["card", "speed", 300, "usual", "", 2], ["any", "speed", 40, "usual", "", 3],
    ["any", "setup", 1, "usual"], ["card", "pierce", 0.5, "usual"],
  ],
  chisels: [
    ["any", "bits", [6.35, 9.5, 12.7, 19, 25.4, 31.8], "usual", "marples"], ["any", "off", 1, "usual", "guilds"], ["any", "radius", 0, "usual"], ["any", "web", 6, "usual"], ["any", "hole_least", 6.35, "usual"],
    ["softwood", "hole_deep", 40, "usual"], ["hardwood", "speed", 5700, "sum", "follansbee"], ["any", "setup", 10, "usual"], ["any", "place", 0.5, "usual"], ["any", "square", 2, "usual"],
  ],
  files: [
    ["steel", "off", 0.2, "usual"], ["aluminium", "off", 0.2, "usual"], ["any", "square", 1, "usual"], ["any", "radius", 4, "usual"], ["steel", "speed", 150, "usual"], ["aluminium", "speed", 450, "usual"],
    ["any", "setup", 2, "usual"], ["any", "web", 2, "usual"],
  ],
  sandblock: [
    ["softwood", "off", 0.5, "usual"], ["any", "square", 1.5, "usual"], ["softwood", "speed", 1500, "usual"], ["mdf", "speed", 2000, "usual"], ["any", "setup", 1, "usual"],
  ],
  drillpress: [
    ["springsteel", "hole_most", 0, "usual"], ["pianowire", "hole_most", 0, "usual"], ["any", "hole_most", 13, "maker", "draperPress"], ["softwood", "hole_most", 35, "usual"], ["any", "hole_least", 1.5, "maker", "draperPress"], ["any", "hole_deep", 50, "maker", "draperPress"],
    ["any", "throat", 104, "maker", "draperPress"], ["any", "bed_x", 162, "maker", "draperPress"], ["any", "bed_y", 162, "maker", "draperPress"], ["any", "square", 0.5, "tested", "fwwPress"],
    ["any", "place", 0.5, "usual", "engineersEdge"], ["steel", "hole_off", 0.08, "tested", "machinery", 3.2], ["steel", "hole_off", 0.1, "tested", "machinery", 6.4], ["steel", "hole_off", 0.13, "tested", "machinery", 12.7],
    ["softwood", "hole_off", -0.15, "tested", "pineHoles", 12], ["mdf", "hole_off", -0.05, "sum", "boardHoles", 12], ["ply", "hole_off", -0.14, "sum", "boardHoles", 12], ["hardwood", "hole_off", 0.13, "tested", "fwwForstner"],
    ["hardwood", "speed", 23, "tested", "fwwPress", 51], ["steel", "speed", 18, "tested", "ptrBits2", 9.5], ["any", "setup", 5, "usual"],
  ],
  router: [
    ["any", "hole_deep", 35, "usual", "trend"], ["any", "kerf", 6.35, "usual"], ["any", "radius", 3.2, "sum"], ["any", "web", 6, "usual"], ["any", "off", 1, "usual", "guilds"], ["any", "place", 1, "usual", "guilds"],
    ["softwood", "speed", 1500, "usual", "", 3], ["ply", "speed", 500, "sum", "", 9], ["any", "setup", 10, "usual"], ["any", "pierce", 1, "usual"], ["softwood", "thick", 18, "usual"], ["hardwood", "thick", 18, "usual"], ["ply", "thick", 18, "usual"], ["mdf", "thick", 18, "usual"], ["acrylic", "thick", 6, "usual"], ["any", "square", 0.5, "usual"],
  ],
  cncrouter: [
    ["any", "bed_x", 460, "usual", "radarTtc"], ["any", "bed_y", 460, "usual", "radarTtc"], ["any", "bed_z", 80, "usual", "radarTtc"], ["any", "off", 0.2, "usual"], ["any", "place", 0.1, "usual"],
    ["any", "kerf", 3.175, "usual"], ["any", "radius", 1.6, "sum"], ["any", "web", 3, "usual"], ["any", "speed", 50, "sum", "", 3], ["any", "speed", 17, "sum", "", 9], ["aluminium", "speed", 13, "sum", "", 2],
    ["any", "setup", 20, "usual", "radarTtc"], ["any", "pierce", 0.2, "usual"], ["softwood", "thick", 12, "usual"], ["hardwood", "thick", 9, "usual"], ["ply", "thick", 9, "usual"], ["mdf", "thick", 9, "usual"], ["acrylic", "thick", 6, "usual"], ["aluminium", "thick", 2, "usual"], ["any", "square", 0.3, "usual"],
  ],
  bandsaw: [
    ["softwood", "thick", 80, "maker", "draperBand"], ["hardwood", "thick", 80, "maker", "draperBand"], ["ply", "thick", 80, "maker", "draperBand"], ["mdf", "thick", 80, "maker", "draperBand"], ["any", "throat", 200, "maker", "draperBand"], ["any", "bed_x", 290, "maker", "draperBand"], ["any", "bed_y", 290, "maker", "draperBand"], ["any", "radius", 8, "usual", "olson"],
    ["any", "radius", 4.8, "usual", "olson", 3.2], ["any", "radius", 16, "usual", "olson", 6.4], ["any", "kerf", 1, "usual"], ["any", "web", 3, "usual"], ["any", "off", 1, "usual"], ["any", "square", 0.5, "usual"],
    ["softwood", "speed", 1000, "usual", "", 18], ["softwood", "speed", 400, "usual", "", 45], ["any", "setup", 5, "usual"], ["any", "place", 0.5, "usual"],
  ],
  // Off each tool's own row in materials/tools.ts. The widths of cut and the times are common knowledge.
  circularsaw: [
    ["springsteel", "thick", 0, "usual"], ["pianowire", "thick", 0, "usual"], ["softwood", "thick", 64, "maker", "tool"], ["hardwood", "thick", 64, "maker", "tool"], ["ply", "thick", 64, "maker", "tool"], ["mdf", "thick", 64, "maker", "tool"], ["steel", "thick", 6, "maker", "tool"], ["any", "kerf", 2, "usual"], ["any", "web", 20, "usual"],
    ["any", "off", 1, "usual"], ["any", "square", 1, "usual"], ["any", "place", 1, "usual"], ["any", "speed", 2000, "usual", "", 18], ["any", "setup", 5, "usual"],
  ],
  mitresaw: [
    ["softwood", "thick", 55, "maker", "tool"], ["hardwood", "thick", 55, "maker", "tool"], ["ply", "thick", 55, "maker", "tool"], ["mdf", "thick", 55, "maker", "tool"], ["any", "wide", 120, "maker", "tool"], ["any", "kerf", 2.5, "usual"], ["any", "web", 5, "usual"],
    ["any", "off", 0.5, "usual"], ["any", "square", 0.5, "usual"], ["any", "place", 0.5, "usual"], ["any", "speed", 1500, "usual", "", 18], ["any", "setup", 3, "usual"],
  ],
  tablesaw: [
    ["softwood", "thick", 85, "maker", "tool"], ["hardwood", "thick", 85, "maker", "tool"], ["ply", "thick", 85, "maker", "tool"], ["mdf", "thick", 85, "maker", "tool"], ["any", "kerf", 2.8, "usual"], ["any", "web", 5, "usual"],
    ["any", "off", 0.5, "usual"], ["any", "square", 0.5, "usual"], ["any", "place", 0.5, "usual"], ["any", "speed", 2500, "usual", "", 18], ["any", "setup", 5, "usual"],
  ],
  grinder: [["steel", "thick", 20, "usual"], ["any", "kerf", 1.2, "usual"], ["any", "web", 5, "usual"], ["any", "off", 1.5, "usual"], ["any", "square", 3, "usual"], ["any", "place", 1, "usual"], ["steel", "speed", 150, "usual", "", 3], ["any", "setup", 5, "usual"]],
  snips: [["springsteel", "thick", 0, "usual"], ["pianowire", "thick", 0, "usual"], ["steel", "thick", 1.2, "maker", "tool"], ["aluminium", "thick", 1.2, "usual"], ["any", "kerf", 0, "usual"], ["any", "radius", 40, "usual"], ["any", "web", 5, "usual"], ["any", "off", 1, "usual"], ["any", "square", 2, "usual"], ["any", "place", 1, "usual"], ["any", "speed", 500, "usual", "", 1], ["any", "setup", 2, "usual"]],
  scissors: [["card", "thick", 1, "usual"], ["cloth", "thick", 3, "usual"], ["any", "kerf", 0, "usual"], ["any", "radius", 5, "usual"], ["any", "web", 3, "usual"], ["any", "off", 1, "usual"], ["any", "square", 0, "usual"], ["any", "place", 1, "usual"], ["any", "speed", 1500, "usual", "", 1], ["any", "setup", 1, "usual"]],
  hotwire: [["foam", "thick", 140, "maker", "tool"], ["foam", "throat", 350, "maker", "tool"], ["any", "kerf", 1, "usual"], ["any", "radius", 1, "usual"], ["any", "web", 5, "usual"], ["any", "off", 1, "usual"], ["any", "square", 1, "usual"], ["any", "place", 1, "usual"], ["foam", "speed", 300, "usual", "", 50], ["any", "setup", 5, "usual"], ["any", "pierce", 2, "usual"]],
  vinylcutter: [["card", "thick", 1.5, "maker", "tool"], ["cloth", "thick", 1.5, "maker", "tool"], ["any", "bed_x", 596, "maker", "tool"], ["any", "bed_y", 292, "maker", "tool"], ["any", "kerf", 0, "usual"], ["any", "radius", 0.5, "usual"], ["any", "web", 1.5, "usual"], ["any", "off", 0.2, "usual"], ["any", "square", 0, "usual"], ["any", "place", 0.2, "usual"], ["card", "speed", 500, "usual", "", 1], ["any", "setup", 5, "usual"], ["any", "pierce", 0.02, "usual"]],
  closedprinter: [
    ["any", "bed_x", 256, "maker", "tool"], ["any", "bed_y", 256, "maker", "tool"], ["any", "bed_z", 256, "maker", "tool"], ["any", "nozzle", 0.4, "maker", "tool"],
  ],
  resinprinter: [
    ["resin", "bed_x", 153.4, "maker", "tool"], ["resin", "bed_y", 87, "maker", "tool"], ["resin", "bed_z", 165, "maker", "tool"], ["resin", "nozzle", 0.017, "maker", "tool"], ["resin", "wall", 1, "usual"], ["resin", "overhang", 60, "usual"], ["resin", "bridge", 5, "usual"], ["resin", "hole_off", -0.1, "usual"], ["resin", "off", 0.15, "usual"], ["resin", "place", 0.1, "usual"], ["resin", "speed", 20, "usual"], ["resin", "setup", 25, "usual"],
  ],
  // What does screws and nuts up. The sizes are what the set holds.
  screwdrivers: [["any", "sizes", [0, 1, 2], "maker", "tool"]],
  hexkeys: [["any", "sizes", [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10], "maker", "tool"]],
  spanners: [["any", "sizes", [8, 9, 10, 12, 13, 16, 17, 19], "maker", "tool"]],
  pliers: [["any", "sizes", [4, 5, 5.5, 7], "usual"]],
  clamps: [["any", "wide", 300, "maker", "tool"]],
  taps: [["any", "sizes", [3, 4, 5, 6, 8, 10, 12], "maker", "tool"]],
  rivetgun: [["any", "sizes", [3.2, 4, 4.8], "maker", "tool"]],
  solderingiron: [["any", "sizes", [2, 2.5, 3, 4, 5, 6], "usual"]],
};

/** Every other tool, and why no way of making asks for it. A tool in neither list is a mistake, and tests/coreShop.test.ts says so. */
export const MAKES_NOTHING: Readonly<Partial<Record<ToolId, string>>> = {
  rule: "It marks and measures.", tape: "It measures.", caliper: "It measures.", marking: "It marks.", scales: "They weigh.", multimeter: "It measures.",
  vice: "It holds a piece still.", hammer: "It drives pins and nails into holes that something else has made.", bonefolder: "It presses folds flat.", clothesiron: "It presses cloth flat.", vacuumpump: "It takes the air out of poured resin.", mixingkit: "It's for mixing resin.", curelamp: "It hardens resin prints. The resin printer makes the part.",
  sander: "It smooths what's cut already.", mixer: "It mixes.", vacuum: "It takes the dust away.", compressor: "It blows air.",
  glasses: "They keep you safe.", goggles: "They keep you safe.", faceshield: "It keeps you safe.", ffp3: "It keeps you safe.", respirator: "It keeps you safe.", earmuffs: "They keep you safe.", nitrile: "They keep you safe.", cutgloves: "They keep you safe.", heatgloves: "They keep you safe.", weldhelmet: "It keeps you safe.", apron: "It keeps you safe.", extinguisher: "It keeps you safe.", fireblanket: "It keeps you safe.",
  plane: "It takes thin shavings off wood. Sizes here come as they're sold, so nothing needs it.", planer: "It makes boards thinner. Sizes here come as they're sold, so nothing needs it.",
  glasscutter: "Nothing here is made of glass.", tilesaw: "Nothing here is made of tile.", claytools: "Nothing here is made of clay.", kiln: "Nothing here is made of clay.", oven: "Nothing here is baked.", leatherkit: "Nothing here is made of leather.", knittingneedles: "Nothing here is knitted.",
  hotglue: "Its glue lets go when it's warm, so nothing that carries a load is held with it.", welder: "No way of making here welds yet.", blowtorch: "No way of making here brazes yet.", heatgun: "No way of making here bends plastic yet.", stripheater: "No way of making here bends plastic yet.", vacuumformer: "No way of making here forms sheet over a mould yet.",
  lathe: "No way of making here turns metal yet.", woodlathe: "No way of making here turns wood yet.", mill: "No way of making here mills metal yet.", rotarytool: "It's for trimming by eye, so no size can be promised.",
  rotarycutter: "No way of making here cuts cloth yet.", sewingkit: "No way of making here sews yet.", sewingmachine: "No way of making here sews yet.", heavysewing: "No way of making here sews yet.",
};
