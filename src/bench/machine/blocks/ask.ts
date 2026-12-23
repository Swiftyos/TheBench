// How a small model is asked for a machine: it names the blocks and what each one sits on. It never works out a position, a motor or a sum.
import type { ChatTurn } from "../../../lib/localModel";
import { BY, KIND_IDS, KINDS, MOVES, SIDES, SPOTS, STANDS } from "./kinds";

export const TREE_SCHEMA = {
  type: "object", additionalProperties: false, required: ["works", "stands", "name", "blocks"],
  properties: {
    // Said first on purpose: small models choose better blocks after saying how the thing works.
    works: { type: "string", maxLength: 260 }, stands: { type: "string", enum: Object.keys(STANDS) }, name: { type: "string", maxLength: 24 },
    blocks: { type: "array", minItems: 2, maxItems: 16, items: {
      type: "object", additionalProperties: false, required: ["name", "kind", "on", "side", "spot", "size"],
      properties: { name: { type: "string", pattern: "^[a-z][a-z ]{1,18}$" }, kind: { type: "string", enum: KIND_IDS }, on: { type: "string", pattern: "^[a-z][a-z ]{1,18}$" }, side: { type: "string", enum: [...SIDES] }, spot: { type: "string", enum: [...SPOTS] },
        size: { type: "array", minItems: 3, maxItems: 3, items: { type: "integer", minimum: 1, maximum: 4000 } }, count: { type: "integer", minimum: 1, maximum: 104 },
        moves: { type: "string", enum: Object.keys(MOVES) }, far: { type: "integer", minimum: 0, maximum: 3000 }, by: { type: "string", enum: Object.keys(BY) }, load: { type: "integer", minimum: 0, maximum: 150000 } },
    } },
  },
};
const list = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join("\n");
export const SYSTEM = `You design real machines that people build at home. You choose the blocks and how they join. The workbench picks the motors, battery, screws and wiring, so leave those out. Reply with one JSON object.

KINDS OF BLOCK
${list(Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.what])))}

JOINING THEM
The first block is the main body, "on" is "world". Every other block says which earlier block it is on, which side of it, and the spot on that side.
Things stack: an arm is a turning disc on a box, a beam on top of that, another beam on top of that one, then the gripper on top.
size is [long, wide, tall] in millimetres. Long is front to back, wide is left to right, tall is up.
count makes copies: spot "both sides" for a left and right one, "corners" for four, "ring" for a circle.
moves is only for blocks that move against the block they are on:
${list(MOVES)}
far is how far it moves: degrees for turns and tilts, millimetres for slides, feeds and lifts. by is motor, hand or free.
load is the grams it has to lift, push or carry.

stands is where it lives:
${list(STANDS)}

ANSWER IN THIS ORDER
works: one or two sentences. What it does, step by step, and which block does each step.
stands, name, then blocks. Use every block the job needs and nothing decorative. Give each block a short plain name. Use the person's own numbers.`;

type B = [name: string, kind: string, on: string, side: string, spot: string, size: [number, number, number], more?: { count?: number; moves?: string; far?: number; by?: string; load?: number }];
const tree = (works: string, stands: string, name: string, blocks: B[]) => JSON.stringify({ works, stands, name, blocks: blocks.map(([name, kind, on, side, spot, size, more]) => ({ name, kind, on, side, spot, size, ...more })) });
/** None of these are things the Bench is scored on. */
export const EXAMPLES: [string, string][] = [
  ["a toy crane for my desk with buttons to work it", tree("The turntable swings the crane round, the boom tilts up and down, and the winch at its tip lowers a hook. Buttons on the base work all three.", "table", "Desk Crane", [["base", "box", "world", "top", "middle", [160, 160, 60]], ["turntable", "disc", "base", "top", "middle", [120, 120, 14], { moves: "turns", far: 270, by: "motor", load: 200 }], ["mast", "beam", "turntable", "top", "middle", [30, 30, 140]], ["boom", "beam", "mast", "top", "middle", [30, 30, 220], { moves: "tilts", far: 80, by: "motor", load: 200 }], ["winch", "winch", "boom", "top", "middle", [40, 40, 40], { load: 200 }], ["hook", "hook", "winch", "front", "middle", [20, 12, 30]], ["panel", "buttons", "base", "front", "middle", [12, 90, 14], { count: 6 }]])],
  ["a trolley that carries my shopping and follows me", tree("The camera finds the person and the wheels steer after them. The basket carries the shopping and distance sensors stop it bumping into things.", "ground", "Shopping Mule", [["body", "box", "world", "top", "middle", [600, 420, 120]], ["wheels", "wheels", "body", "bottom", "corners", [200, 50, 200], { count: 4, load: 25000 }], ["basket", "bowl", "body", "top", "middle", [560, 400, 380], { load: 20000 }], ["push bar", "handle", "body", "back", "top", [60, 400, 500]], ["eyes", "camera", "body", "front", "top", [12, 25, 24]], ["bump sensors", "distance", "body", "front", "both sides", [10, 45, 20], { count: 2 }], ["stop button", "buttons", "push bar", "top", "middle", [30, 30, 25], { count: 1 }]])],
  ["a machine that draws pictures on paper", tree("The bridge runs front to back over the paper, the carriage runs left and right along the bridge, and the pen drops to touch the paper.", "table", "Scribbler", [["bed", "slab", "world", "top", "middle", [420, 420, 12]], ["bridge", "beam", "bed", "top", "middle", [40, 420, 40], { moves: "feeds", far: 300, by: "motor" }], ["carriage", "slab", "bridge", "front", "middle", [8, 70, 70], { moves: "slides", far: 300, by: "motor" }], ["pen", "pen", "carriage", "front", "middle", [20, 20, 120], { moves: "lifts", far: 15, by: "motor" }], ["start button", "buttons", "bed", "front", "right", [12, 20, 12], { count: 1 }]])],
  ["a cat flap that only opens for my cat", tree("The tag reader sees the cat's collar tag, the latch pulls back and the cat pushes the flap open. The flap swings shut by itself.", "door", "Cat Pass", [["surround", "slab", "world", "front", "bottom", [30, 260, 300]], ["flap", "slab", "surround", "inside", "top", [5, 180, 200], { moves: "tilts", far: 80, by: "free" }], ["latch", "hook", "surround", "inside", "bottom", [12, 20, 30], { moves: "lifts", far: 15, by: "motor", load: 300 }], ["reader", "tag", "surround", "front", "top", [6, 43, 41]], ["light", "lights", "surround", "front", "right", [6, 10, 10], { count: 1 }]])],
];
export const treeMessages = (ask: string): ChatTurn[] => [{ role: "system", content: SYSTEM }, ...EXAMPLES.flatMap(([q, a]): ChatTurn[] => [{ role: "user", content: q }, { role: "assistant", content: a }]), { role: "user", content: ask }];
