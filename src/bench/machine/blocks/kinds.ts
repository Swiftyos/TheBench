// The vocabulary. Anything the Bench builds from scratch is a tree of these blocks, stacked on each other's faces.
// `what` is written for a small model: short, concrete, and saying when to use it.
export type Field = "size" | "count" | "load" | "moves";
export type KindInfo = { what: string; group: "body" | "move" | "tool" | "sense" | "show" | "power" | "place"; /** Usual size in mm: long (front to back), wide (left to right), tall. */ usual: [number, number, number]; /** Smallest and largest side that makes sense. */ span?: [number, number]; count?: [number, number] };
export const KINDS = {
  // ---- what it stands on or is fixed to ----
  // ---- bodies: things you make ----
  box: { group: "body", what: "hollow case. Holds the electronics and battery", usual: [160, 120, 70], span: [30, 2000] },
  shell: { group: "body", what: "rounded body or head of a robot or animal", usual: [180, 120, 90], span: [30, 900] },
  slab: { group: "body", what: "flat board, panel, shelf, table top, tray or door", usual: [300, 200, 12], span: [2, 3000] },
  beam: { group: "body", what: "straight bar: post, rail, arm section, finger or handlebar", usual: [30, 30, 200], span: [6, 4000] },
  disc: { group: "body", what: "round plate, turntable, wheel-shaped base or drum", usual: [140, 140, 20], span: [10, 2000] },
  tube: { group: "body", what: "hollow pipe or barrel", usual: [50, 50, 200], span: [8, 3000] },
  frame: { group: "body", what: "open box made of metal bars, for big machines", usual: [500, 500, 500], span: [150, 3000] },
  cabinet: { group: "body", what: "furniture box, count is how many shelves", usual: [500, 800, 1800], span: [150, 3000], count: [0, 10] },
  bowl: { group: "body", what: "open container: pot, bin, basket or hopper", usual: [120, 120, 90], span: [20, 1200] },
  tank: { group: "body", what: "closed container for water", usual: [120, 120, 150], span: [30, 1000] },
  seat: { group: "body", what: "seat for a person who rides it", usual: [420, 400, 500], span: [200, 900] },
  handle: { group: "body", what: "to carry, push or pull it", usual: [30, 120, 40], span: [40, 700] },
  hull: { group: "body", what: "boat hull or float", usual: [600, 200, 120], span: [80, 3000] },
  fin: { group: "body", what: "thin blade: tail fin, sail, rudder, ear or feather", usual: [80, 4, 100], span: [2, 1500] },
  // ---- what makes it travel ----
  wheels: { group: "move", what: "driven wheels, count 1 to 6. Two alone must balance", usual: [70, 26, 70], span: [20, 700], count: [1, 6] },
  caster: { group: "move", what: "small free wheel so a two-wheeled thing doesn't tip", usual: [25, 20, 30], span: [12, 150], count: [1, 4] },
  tracks: { group: "move", what: "pair of tank tracks for rough ground", usual: [220, 45, 70], span: [80, 900] },
  legs: { group: "move", what: "walking legs, count 2, 4 or 6. Tall is the leg length", usual: [40, 40, 180], span: [90, 900], count: [2, 6] },
  propeller: { group: "move", what: "fan that pushes air to fly, blow or push it along", usual: [120, 120, 20], span: [30, 900], count: [1, 8] },
  screw: { group: "move", what: "boat propeller under water", usual: [30, 40, 40], span: [15, 300], count: [1, 2] },
  skirt: { group: "move", what: "hovercraft air cushion under the body", usual: [400, 260, 40], span: [100, 2500] },
  // ---- tools ----
  gripper: { group: "tool", what: "hand that opens and closes to pick things up", usual: [60, 80, 80], span: [30, 300] },
  brush: { group: "tool", what: "spinning brush that sweeps dirt", usual: [40, 160, 40], span: [30, 500], count: [1, 2] },
  suction: { group: "tool", what: "vacuum fan and dust box", usual: [120, 110, 60], span: [40, 400] },
  blade: { group: "tool", what: "spinning cutting disc for grass", usual: [180, 180, 15], span: [60, 500] },
  spindle: { group: "tool", what: "milling motor with a cutter", usual: [52, 52, 200], span: [30, 300] },
  nozzle: { group: "tool", what: "3D printer hot end that lays down plastic", usual: [40, 50, 70], span: [20, 150] },
  pen: { group: "tool", what: "pen holder that lifts, for drawing", usual: [20, 20, 120], span: [10, 200] },
  hook: { group: "tool", what: "hook, latch, bolt or clip that holds something", usual: [30, 20, 40], span: [8, 200] },
  belt: { group: "tool", what: "conveyor belt that carries things along", usual: [500, 120, 60], span: [100, 3000] },
  pump: { group: "tool", what: "moves water through a tube", usual: [40, 30, 40], span: [20, 150] },
  winch: { group: "tool", what: "winds in a cord, rope or curtain", usual: [50, 50, 40], span: [20, 300] },
  auger: { group: "tool", what: "turning screw or drum that drops a measured portion", usual: [60, 60, 60], span: [20, 300] },
  // ---- sensing ----
  camera: { group: "sense", what: "sees. Finds people, colours and objects", usual: [12, 25, 24], span: [8, 120], count: [1, 4] },
  lidar: { group: "sense", what: "spinning laser that maps the room", usual: [55, 55, 40], span: [30, 100] },
  distance: { group: "sense", what: "how far away something is", usual: [10, 45, 20], count: [1, 6] },
  linesensor: { group: "sense", what: "sees a dark line on the floor", usual: [12, 80, 8] },
  motion: { group: "sense", what: "notices a person moving", usual: [25, 32, 24] },
  brightness: { group: "sense", what: "how light or dark it is", usual: [10, 14, 4] },
  weather: { group: "sense", what: "temperature, damp and air pressure", usual: [15, 12, 4] },
  windcups: { group: "sense", what: "cups that spin to measure wind speed", usual: [160, 160, 70] },
  windvane: { group: "sense", what: "arrow that shows wind direction", usual: [160, 20, 70] },
  raingauge: { group: "sense", what: "measures how much rain fell", usual: [110, 60, 100] },
  scale: { group: "sense", what: "weighs what sits on it", usual: [80, 80, 13] },
  touch: { group: "sense", what: "bumper or pad that feels contact", usual: [10, 120, 20] },
  tag: { group: "sense", what: "reads a key card or tag held near it", usual: [6, 43, 41] },
  gps: { group: "sense", what: "knows where it is outdoors", usual: [25, 25, 9] },
  microphone: { group: "sense", what: "hears sounds and speech", usual: [30, 65, 6] },
  // ---- telling people things, and being told ----
  screen: { group: "show", what: "display for words, pictures or a face", usual: [8, 120, 80], span: [20, 900] },
  lights: { group: "show", what: "lamp or strip of coloured lights", usual: [10, 100, 10], span: [5, 3000], count: [1, 12] },
  speaker: { group: "show", what: "plays sound, music or speech", usual: [35, 65, 65], span: [20, 320], count: [1, 4] },
  buttons: { group: "show", what: "push buttons, count is how many", usual: [12, 40, 12], span: [6, 200], count: [1, 24] },
  keyboard: { group: "show", what: "keys for typing, count is how many", usual: [110, 280, 25], span: [40, 460], count: [3, 104] },
  knob: { group: "show", what: "dial to turn by hand", usual: [22, 22, 18], span: [10, 80], count: [1, 6] },
  joystick: { group: "show", what: "thumbstick or steering wheel to drive it", usual: [25, 25, 25], span: [15, 400], count: [1, 2] },
  // ---- power ----
  solar: { group: "power", what: "solar panel that charges the battery", usual: [200, 150, 5], span: [40, 1700], count: [1, 4] },
} satisfies Record<string, KindInfo>;
export type KindId = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as KindId[];
/** Where the finished thing lives. This decides what holds it up and where it's tried out. */
export const STANDS = { floor: "on the floor indoors", ground: "on grass or a road outdoors", table: "on a desk or table", wall: "fixed to a wall", door: "fixed to a door", window: "over a window", ceiling: "hanging from a ceiling", post: "on a post outdoors", water: "floating on water", hand: "held in the hands", worn: "worn on the body", bike: "fitted to a bicycle", air: "flying" } as const;
export type Stand = keyof typeof STANDS;
export const SIDES = ["top", "bottom", "front", "back", "left", "right", "inside"] as const;
export type Side = (typeof SIDES)[number];
/** Where on that face. */
export const SPOTS = ["middle", "front", "back", "left", "right", "top", "bottom", "both sides", "corners", "ring", "row"] as const;
export type Spot = (typeof SPOTS)[number];
export const MOVES = { no: "fixed in place", turns: "swivels like a turntable", tilts: "bends like an elbow or a lid", slides: "runs left and right", feeds: "runs front to back", lifts: "goes up and down", spins: "turns round and round" } as const;
export type Moves = keyof typeof MOVES;
export const BY = { motor: "a motor does it", hand: "a person does it", free: "it swings by itself" } as const;
export type By = keyof typeof BY;
export type Block = { name: string; kind: KindId; on: string; side: Side; spot: Spot; size: [number, number, number]; count: number; moves: Moves; far: number; by: By; load: number };
export type Tree = { stands: Stand; blocks: Block[] };
