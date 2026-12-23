// From answers to a brace.
import { block as b, type Block } from "../kit";
import type { Draft, Recipe } from "../recipe";

// ---- recipe ----
export const worn: Recipe = (a, has): Draft => {
  // Whatever has to be read or pressed goes on the side of the box that faces up, towards the wearer's eyes. The light goes on the lid, facing away.
  const hung = a.way === "back", up = hung ? "back" as const : "right" as const, both_ = has("screen") && has("buttons"), blocks: Block[] = [b("case", hung ? { long: 112, wide: 108, tall: 58, of: "petg" } : { long: 124, wide: 84, tall: 36, of: "petg" }, { id: "box", on: "body", side: "top" })];
  if (has("screen")) blocks.push(b("screen", { inch: hung ? 0.96 : 2, shows: "panel" }, { on: "box", side: up, at: [both_ ? -0.8 : 0, 0] })); if (has("buttons")) blocks.push(b("buttons", { n: 2 }, { on: "box", side: up, at: [both_ ? 0.8 : 0, 0] })); if (has("lights")) blocks.push(b("lights", { tint: "white" }, { on: "box", side: "top", at: [0, 0] }));
  // The back frame has no motors, so it only gets a box if there's something to put in it.
  if (hung) return { body: {}, root: "back-frame", blocks: blocks.length > 1 ? blocks : [], lives: "outside", plug: blocks.length < 2, minutes: a.minutes ?? 480, done: ["buttons", "lights", "screen"] };
  return { body: {}, root: a.way === "leg" ? "knee-brace" : "elbow-brace", blocks, lives: "outside", plug: false, minutes: a.minutes ?? 180, done: ["buttons", "lights", "screen"] };
};
