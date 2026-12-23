// Cloth, leather, yarn, costumes and things to wear.
import type { Recipe } from "../thing";
import { bag } from "./bag";
import { softcase } from "./case";
import { costume } from "./costume";
import { cushion } from "./cushion";
import { hat } from "./hat";
import { jewellery } from "./jewellery";
import { knots } from "./knots";
import { mask } from "./mask";
import { prop } from "./prop";
import { printed } from "./printed";
import { softtoy } from "./softtoy";
import { yarn } from "./yarn";
export const SOFT: Recipe[] = [bag, cushion, softtoy, yarn, printed, jewellery, costume, softcase, knots, prop, hat, mask];
