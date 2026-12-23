// More asks nobody has tuned for, about shelves, racks, boxes, stands and trays, with what a fair judge would accept. Written on 23 December when those recipes arrived, after reading what each recipe says it's for and before any of these were tried or the words for them were changed. Use them once, with benchUnseen.ts.
import type { Unseen } from "./benchUnseen";
const at = (ask: string, ...kind: string[]): Unseen => ({ ask, kind });
export const UNSEEN2: Unseen[] = [
  at("somewhere by the front door to hang four coats and two school bags", "thing/rack"),
  at("a long thin shelf over the radiator for photos", "thing/rack"),
  at("something to keep my clamps off the workshop floor", "thing/rack"),
  at("a hook for my bike on the garage wall", "thing/rack", "thing/metalpart", "thing/print"),
  at("a prop for my tablet while I follow a recipe", "thing/stand"),
  at("a perch for my headphones", "thing/stand"),
  at("bookends shaped like cats", "thing/stand"),
  at("dividers so the cutlery drawer stops being a mess", "thing/tray"),
  at("a thing for carrying six cups of tea out to the garden", "thing/tray"),
  at("a case for my dominoes with a sliding lid", "thing/box"),
  at("a crate for my records", "thing/box"),
  at("a chest for the dressing-up clothes", "thing/box", "furniture/cabinet"),
  // These still have to be proper furniture.
  at("a low bookcase for the kids' room", "furniture/cabinet"),
  at("a tall cupboard for the brooms and the ironing board", "furniture/cabinet"),
];
