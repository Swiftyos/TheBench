// What things are made of. Every row but food and dough comes from the material library (../materials), which says where each number is from. `ok` is a working limit, well under what the thing breaks at.
import { short } from "../materials/main";
export type Stuff = { name: string; rho: number; e: number; nu: number; /** Pa it may carry when the load comes and goes. */ ok: number; /** Pa it may carry when the load never comes off: a shelf, a hook, a hanging basket. */ steady?: number; /** Pa that's left once it has been brazed, welded or made red hot. */ heated?: number; hot: number; color: string; how: Process; /** $ a kilogram. */ cost: number; /** Skin of a print, mm, and how full it is inside. */ skin?: number; fill?: number; /** How much of a print's strength holds one layer to the next. Tests of pulled bars, cut down as `ok` is. */ across?: number; note?: string; shine?: "metal" | "wood" | "rubber" | "carbon" | "cloth" };
export type Process = "print" | "cut" | "saw" | "turn" | "weld" | "sew" | "fold" | "knit" | "cast" | "shape" | "cook";
export const STUFF = {
  pla: short("pla"), petg: short("petg"), asa: short("asa"), nylon: short("nylon"), lwpla: short("lwpla"), tpu: short("tpu"),
  ply: short("ply"), mdf: short("mdf"), pine: short("pine"), al: short("al"), extrusion: short("extrusion"), steel: short("steel"),
  stainless: short("stainless"), carbon: short("carbon"), carbontube: short("carbontube"), epp: short("epp"), sheeted: short("sheeted"), balsa: short("balsa"),
  acrylic: short("acrylic"), poly: short("poly"), hdpe: short("hdpe"), nylonskirt: short("nylonskirt"),
  // For things with no motor in them.
  oak: short("oak"), walnut: short("walnut"), bamboo: short("bamboo"), cork: short("cork"), cardboard: short("cardboard"), card: short("card"),
  paper: short("paper"), mache: short("mache"), canvas: short("canvas"), cotton: short("cotton"), felt: short("felt"), fleece: short("fleece"),
  leather: short("leather"), yarn: short("yarn"), clay: short("clay"), glass: short("glass"), concrete: short("concrete"), plaster: short("plaster"),
  resin: short("resin"), wax: short("wax"), soap: short("soap"), rubber: short("rubber"), eva: short("eva"), copper: short("copper"),
  brass: short("brass"), pvc: short("pvc"), softwood: short("softwood"), cedar: short("cedar"), firebrick: short("firebrick"), brick: short("brick"), stone: short("stone"),
  rope: short("rope"),
  bread: { name: "Baked dough", rho: 270, e: 1e4, nu: 0.2, ok: 1e4, hot: 200, color: "#c98f4a", how: "cook", cost: 2 },
  mixture: { name: "The mixture on the card", rho: 1100, e: 1e6, nu: 0.45, ok: 1e5, hot: 45, color: "#d9cfae", how: "shape", cost: 0 },
  silicone: short("silicone"), pewter: short("pewter"), porcelain: short("porcelain"),
  food: { name: "Food", rho: 1000, e: 1e5, nu: 0.4, ok: 1e4, hot: 100, color: "#e8d9b0", how: "cook", cost: 6 },
} satisfies Record<string, Stuff>;
export type Mat = keyof typeof STUFF;
export const PRINTED: Mat[] = ["pla", "petg", "asa", "nylon", "lwpla", "tpu"];
