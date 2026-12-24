// The core of the Bench: what a design is, before it looks like anything.
// A wish becomes jobs, each with a number and a test. Blocks do the jobs, with bought things that meet at ports. Whatever has to be held together, and moves as one, is a member:
// nobody draws it, it's a part problem, and every way of making that the owner's tools allow bids for it. The simulator says what pushes on it.
// Rules for this file: it names no product. Code that meets a word it doesn't know says no, it never skips it. Nothing is assumed: no case, no battery, no table to stand on. The same input gives the same answer.
// mm, kg, N, N·m, s, degrees and dollars, unless a name says otherwise.
import type { Kernel } from "../geometry";
import type { Finding } from "../lab/finding";
import type { Bit, Item } from "../machine/model";
import type { Solid, V2 } from "../machine/solid";
import type { MaterialId } from "../materials";
import type { ToolId } from "../materials/tools";
import type { Sim } from "../machine/play";
import type { Engine, Mat, Vec } from "../sim/engine";
import type { Rig } from "./rig";

/** Where something stands and how it's turned, against whatever holds it. */
export type Pose = { at: Vec; turn: Mat };
/** A number, and where it came from. */
export type Num = { v: number; from: string; /** Read off the maker's page, measured by somebody, or what's usual. */ sure: "maker" | "tested" | "usual" | "sum" };
/** What the sums run on: the solid modeller and the engine. */
export type Gear = { k: Kernel; e: Engine };
/** Pushes along x, y and z, then twists about them. N and N·m. */
export type Six = [number, number, number, number, number, number];
/** Why not, in words a person can read. */
export type No = { /** One plain sentence: which part, which limit, by how much. */ no: string; /** A tool that would change that. */ buy?: ToolId; /** What would put it right, smallest change first. */ would?: Would[] };
export type Would = { do: "port" | "split" | "room" | "thing" | "tool" | "send" | "job"; says: string; hold?: string; /** How much more room, or how much less to ask. */ by?: Vec; tool?: ToolId; /** $. */ cost?: number };
/** How far a cord that's tied to a part, or to something on it, may lie against the part before it leaves, mm. It's soft: over so short a way it bends round an edge without anybody noticing. */
export const ALONG = 40;
export const isNo = (x: unknown): x is No => typeof x === "object" && x !== null && "no" in x;

// ---- ports: the only places where things meet ----
/** Each kind of port and its sizes. Spots are in the port's own plane: x along `up` turned a quarter, y along `up`. */
export type PortKinds = {
  /** A pattern of screw holes in a flat face. */ holes: { spots: V2[]; /** Threaded in the thing, or clear right through it. */ thread?: string; d: number; /** How much thread there is, or how thick the thing is there. */ deep: number; face: V2[] };
  /** A round bar sticking out. */ shaft: { d: number; long: number; /** Depth of its flat. */ flat?: number };
  /** A round hole that takes a shaft. */ bore: { d: number; long: number; /** Holds on by a small screw, a tight fit or a clamp, or lets it turn or slide. */ grip: "screw" | "press" | "clamp" | "turns" | "slides" };
  /** A round outside that wants holding all round: a bearing, a rod's end, a pen. */ seat: { d: number; long: number; /** Mustn't slide out along itself. */ kept?: boolean; /** Has to come out again without a tool. */ quick?: boolean };
  /** A flat face to rest on, stick to or strap down. */ face: { line: V2[]; mu?: number };
  /** Cord goes through or round it. Where a member has to take the cord, it runs right through, along `out`, and `at` is the middle of its hole, as with a pin. It comes out where the thing is, and lies along that side before it leaves. */ eye: { d: number };
  /** A plain round pin across a member: it's drilled for it and the pin turns or stays. */ pin: { d: number; /** How much of it is inside. `at` is the middle of that. */ long: number; /** The part may be up to this thick there, still in the middle of `at`, and then the pin is made for that. If this isn't said, `long` is the most. */ most?: number; /** A threaded rod with nuts of its own. They squeeze the member between washers this wide. If the member turns on it, they only lie beside it and keep it from tipping. */ nuts?: number };
  /** Has to be seen, heard, pressed or plugged in from outside. */ window: { line: V2[]; for: "seen" | "heard" | "pressed" | "plugged"; /** How far behind the outside it may sit. */ back: number };
  /** An electric plug or a row of pins. */ plug: { type: string; pins: { name: string; net?: string; volts?: number; amps?: number }[] };
  /** Stands on the floor or a table. */ foot: { r: number; mu: number };
};
export type PortKind = keyof PortKinds;
export type Port<K extends PortKind = PortKind> = { [P in K]: {
  id: string; kind: P; is: PortKinds[P]; /** On the thing. */ at: Vec; /** Straight out of the thing. */ out: Vec; /** Across `out`. */ up: Vec; /** Which of the thing's bodies it's on. The first if it doesn't say. */ body?: string;
  /** Kept clear all the way out: a plug, a finger, a line of sight, a pen's reach. */ clear?: number; /** Gets this hot, °C. */ hot?: number;
  /** The most it may be pushed along `out`, pushed across it and twisted about it, N and N·m. */ may?: { along?: number; across?: number; twist?: number }; /** How exactly it has to sit: mm, and degrees. */ true?: [number, number];
  /** Bought fittings that hold it and are easier to hold themselves: a flange bearing with two screw holes, where nobody can bore a 22 mm seat. `takes` is the fitting's port for this one, `gives` the one left to hold. */ or?: { thing: Thing; takes: string; gives: string }[] } }[K];

// ---- things ----
/** One physical piece, bought or made. */
export type Piece = {
  id: string; name: string; bits: Bit[]; pose: Pose; body?: string; kg: number; /** One of them, $. */ price: number;
  /** `buy`, or the way it's made. */ how: "buy" | WayId; stuff?: MaterialId; /** How it looks: the nearest of the materials the app draws. */ look?: Item["mat"]; /** How many it stands for, when it's a bag of screws. */ count?: number; /** What its way needs to make it: an outline, a length, a shape. */ blank?: Blank;
  /** Bought: what to ask for, and words to search. */ size?: string; search?: string; from?: string; /** Sold by the metre: cut this long, mm. */ cut?: number; /** How long a whole one is in a shop, mm. Without it, it comes off a reel by the metre. */ whole?: number; /** Bends out of its own shape: cord, belt, cloth, cable. Never in the way when something is taken out. */ soft?: boolean; /** Tied on at its body's own middle and loose past that, so that's where it weighs. */ hangs?: boolean; /** They have it already, or it's what's being thrown or drawn on. */ own?: boolean; /** Shops sell it on another piece, so it goes on together with that one: a carriage on its rail. That piece's id. */ soldOn?: string };
/** What holds pieces together. */
export type JoinId = "screw" | "woodscrew" | "bolt" | "insert" | "nut" | "grub" | "press" | "pin" | "glue" | "plug" | "knot" | "clip" | "rests";
export type Join = {
  id: string; how: JoinId; /** Pieces it holds together. */ holds: string[]; /** Its own screws, nuts and washers. */ parts: string[]; /** Where each one is done up, and the way the tool comes in from. */ at: { at: Vec; out: Vec }[]; /** Undone, it's only loose: a nut on a long rod can stay on it till the rod is drawn out. */ stays?: true;
  undo: "hand" | "tool" | "never"; tool?: ToolId; /** The size that tool needs: a hex key's or a drill bit's, mm. */ size?: number;
  /** What each one may carry, N, not what breaks it. */ may?: { pull: number; shear: number }; says?: string };
/** How one body can move on another. */
export type Joint = { on: string; /** `both`: a round bar in a plain hole. */ how: "turns" | "slides" | "both"; at: Vec; axis: Vec; lo?: number; hi?: number; /** Rubbing, N or N·m, and drag that grows with speed. */ rubs?: number; drag?: number; /** What the turning bits inside add, kg·m² or kg. */ heft?: number };
export type Body = { id: string; joint?: Joint; /** Its own middle, when that isn't the thing's: a sling's pouch hangs a long way from its knot. */ at?: Vec };
/** Something with ports. Bought, made for this design, or lent by the world for a test (a ball, a sheet of paper, a hand). */
export type Danger = { what: string; so: string; harm: string };
export type Thing = {
  id: string; name: string; from: "bought" | "made" | "given"; ports: Port[]; /** The first is the one the others move on. One body if it doesn't say. */ bodies?: Body[]; pieces: Piece[]; joins?: Join[];
  /** What it does in the simulator besides having weight. Called once to write it down and once more each time it runs, so it has to do the same things in the same order. */ moves?: (w: Motion, me: Me) => Handle | void;
  /** What has to stay empty round it, on one of its bodies: its own travel, air, a hand. */ clear?: { s: Solid; body?: string; for: string }[];
  /** Has to come out again later without breaking anything. */ keeps?: string[]; checks?: Finding[]; /** How somebody could get hurt: what happens, what to do about it, and what it does to them. */ dangers?: (string | Danger)[]; /** What whoever runs it has to know: millimetres a turn, how far it goes, amps. */ facts?: Record<string, number>; /** What to do with it, for the build guide, once it's fitted, or `first`: before it goes in. `"measure"` comes before anything is cut or printed: the drawing only guessed a size, so the real one has to be looked at. `last`: how to use it, once it's all together. */ says?: { title: string; text: string; first?: true | "measure"; /** A number says how late: 1 is what `true` is, and what has to be switched on and working first comes after that. */ last?: true | number; /** It says how the thing is fixed, in place of the words of whoever makes what it's fixed to: thin tape, and not the usual foam. */ fixes?: true; /** What it takes: of each lot, any one would do, the best first. */ takes?: ToolId[][] }[]; /** What to buy to use it with, for something it's lent: balls to throw, paper to draw on. Or what it takes to put it on and isn't a part of it: tape. */ get?: Get | Get[] };
export type Get = { name: string; price: number; why: string };
/** What a thing hands back for a brain to use. `step` runs before every step by itself. */
export type Handle = { step?(t: number, dt: number): void; [name: string]: unknown };
/** How a thing gives and finds places when it's in the simulator. */
export type Me = { id: string; /** The simulator's number for the body a port is on, and where the port is on it, in metres. */ port(id: string): [body: number, at: Vec]; /** The same for whatever meets that port: the other side of each mate, held fast or not, and any member that only lies against it. A lead finds what it's plugged into. */ to(id: string): { thing: string; port: Port; on: [body: number, at: Vec]; out: Vec; up: Vec; /** The joint that moves it: a belt finds the wheel it goes round and what it pulls along. */ joint: number }[]; body(id?: string): number; /** A way on the thing, turned into its body's own directions. */ way(v: Vec, body?: string): Vec; joint(body: string): number };

// ---- a design ----
/** Two ports that meet. A `joint` says what they still let each other do. */
export type Mate = { a: [thing: string, port: string]; b: [thing: string, port: string]; join: Omit<Join, "id" | "holds"> | null; joint?: Omit<Joint, "on" | "at" | "axis">; /** Tied on, hooked over or lying against it. Nothing holds the two in line, only what one of them does in the simulator: a cord, a ball in a pouch, a pin that stops an arm. */ loose?: true };
/** Something that has to be made to hold these ports together. Everything on it moves as one. */
export type Member = {
  id: string; name: string; holds: { port: [thing: string, port: string]; /** What it still lets it do. Left out: held fast. */ joint?: Omit<Joint, "on" | "at" | "axis">; /** It only lies against it, or bumps into it: a ball on a board, a pin that stops an arm. There has to be stuff to push on, and nothing holds the two together. */ loose?: true; /** Has to be in line with another hold, this well, mm. */ line?: { with: number; mm: number } }[];
  /** Holds of its own that aren't a port of anything: feet on the floor, a handle. */ own?: { id: string; kind: "foot" | "hand"; at: Vec; may?: { x?: [number, number]; y?: [number, number] } }[];
  /** Closes something in: fingers, dust, rain. */ cover?: { against: ("fingers" | "dust" | "rain")[]; over: { lo: Vec; hi: Vec } };
  /** Where it can't be, on top of what its things and their travel take up. */ keep?: { s: Solid; says: string }[]; /** The most room it may take. */ within?: { lo: Vec; hi: Vec };
  /** How far one hold may move against another, mm, and when it's asked: under every load, or just this one. */ still?: { a: number; b: number; mm: number }[]; /** What a gram of it costs the job, $: a light arm throws further. Left out, the loop finds it by running the job with a heavier one. */ gram?: number;
  /** It's the same on both sides of this plane. */ mirror?: { at: Vec; out: Vec }; /** The lowest note it may ring at, Hz. */ hum?: number };
/** A place where a block can stand, or something it can take hold of, on a member. Blocks are joined by naming the same place: a bridge rides on one belt and carries the other. */
export type Stand = { member: string; at: Pose; /** How far out to each side its neighbours begin, mm: the gap an arm swings in. */ wide?: number; /** How hard it leans there while it waits, N. */ push?: number; /** How thick the stuff is there, mm, when something has settled that already. */ thick?: number };
/** What a block worked out, as plain numbers and names. It's all that's kept of it: its things are laid out from these again and again, and a mistake in building is one of these, a little wrong. */
export type Sizes = Record<string, number | string>;
/** What a block hands back: things standing where they go, how they meet, and what still has to be made or found. Members of several blocks with the same id are one member. */
export type Answer = { things: { thing: Thing; pose: Pose; /** It may stand anywhere, turned any way. Whichever block closes it in decides. */ free?: true }[]; mates: Mate[]; members: Member[]; /** Places it has for others: "top", "hook". */ gives?: Record<string, Stand>; /** Passed on to somebody else: power, a program. */ needs?: Need[]; facts?: Record<string, number>; /** What it picked and why, for the person. */ says?: string[]; checks?: Finding[]; /** Its program, and what a person can do with it. */ brain?: Brain; acts?: Act[]; /** Where it puts things that other blocks left free, by name. */ puts?: Record<string, Pose>; /** The way a lead runs once everything has its place, from its first plug to its last, mm. It's drawn along that, not straight as it comes out of its bag. */ runs?: Record<string, Vec[]>; /** What has to be put on its computer: a program, its settings. */ files?: { name: string; text: string; says: string; /** It goes on before anything is put together: once it's shut in, nobody gets at the computer's own buttons. */ first?: true; /** Among the last steps, how late it goes on. Without it, after all of them. */ last?: number }[] };
/** Runs the thing: what its code does, and what a person's hands do. Nothing in here may move a part by itself. `acts` are jobs done one after another, a step at a time. */
export type Brain = (get: <T>(thing: string) => T, w: Motion) => { tick?(t: number, dt: number): void; acts?: Record<string, (n?: number, text?: string) => Generator<string | void, void, void>>; hud?(): [string, string][] };
export type Act = { id: string; name: string; says: string; unit?: string; min?: number; max?: number; usual?: number };
/** One job from the wish. */
export type Job = { id: string; /** "Throws a foam ball (42 mm, 4.5 g) at least 5 m." */ says: string; measure: string; least?: number; most?: number; unit: string; with: Sizes; /** They said it, it's usual, or it always comes with another. */ set: "said" | "usual" | "rule" };
/** One thing a job needs done. Drawing needs something that slides, something that slides on that, something that holds a pen on that, and something that runs the motors. */
export type Need = { /** What a block has to do: "throws", "slides", "stands". */ does: string; with: Sizes; /** What it stands on: the base, whatever the one before it moves, or a place by name. The base if it doesn't say. */ on?: string; /** What to call it, when the test has to find it. */ as?: string };
/** One kind of job: what it takes, and how it's tested. */
export type Measure = {
  id: string; /** For the small model's list: "throw something a set distance". */ says: string; /** Words that give it away. */ hears: RegExp; unit: string; better: "more" | "less"; /** What to take when nobody gave a number, and what the job works on. */ usual: { want: number; with: Sizes }; /** Its number in a list: "Throws", "Runs for". */ fact?: string; /** Jobs that always come with it: whatever throws must also wait until it's told. */ also?: string[];
  /** What it takes, in the order it's stacked. */ needs(j: Job): Need[]; /** "Throws a foam ball (42 mm, 4.5 g) at least 5 m." */ line(j: Job): string; /** What they'd look at to try it, for a heading: "how far it throws". */ sees?: string; /** What's wrong when it isn't done: "it doesn't throw 5 m". */ fails?(j: Job): string; /** For the last page of the build guide: how somebody tries it out, what they should see, and what to look at when they don't. `got` is what it did as drawn, `worst` with everything a bit out. */ tries?(j: Job, o: { got: number; worst: number }): string;
  /** Uses the finished thing the way a person would, standing on its own feet, and gives back the number it reached. It never moves a part itself. Not getting there is Infinity the wrong way, never nought. */ run(t: Trial): number; /** What else the runs showed that has to stay in bounds: how hard it hits, how loud it is. `most` is the most of everything they noted, over every run with everything a bit out. */ finds?(j: Job, most: Record<string, number>): Finding[]; /** What to show while somebody tries it on screen, called on after every step: how far the ball came. */ shows?(t: Pick<Trial, "s" | "rig" | "job" | "get">): { look(t: number): void; says(): [string, string][] }; /** How often it's done in its life. A thousand times if it doesn't say. */ times?: number };
export type Trial = { s: Sim; rig: Rig; job: Job; /** What a thing hands back: a motor to set, a cord to read. */ get<T>(thing: string): T; /** Starts one of its acts. */ act(id: string, n?: number): void; /** Runs on for at most so many seconds, with a look every `each`, until the test has seen enough. True if it did. A run that breaks throws, so it can never pass. */ until(most: number, each: number, look: () => boolean | void): boolean; /** Remembers a number from this run besides the one it's for: how fast something went. The most it came to is kept. */ note(what: string, n: number): void };
/** A number the runs may turn until the job is done with every slip in it. `sold`: only these sizes exist. `trim`: somebody sets it by hand once it's built, and the guide says how: a hook's angle, a belt's pull. `does`: which way to change it when the thing isn't quite right. */
export type Dial = { says: string; unit: string; lo: number; hi: number; sold?: number[]; trim?: boolean; does?: string };
/** How one go differs from the drawing: rubbing and weights are never just what the list says. 1 is as listed. `heft` is for whatever gets made, `of` for one member on top of that. */
export type Go = { rub: number; heft: number; of?: Record<string, number> };
export type Choice = { id: string; ask: string; of: Record<string, string>; usual: string };
/** Does one sort of thing. Engineered once, used in anything. */
export type Block = { id: string; name: string; /** For the model's list, when two blocks could do it: "a weight falls, whips an arm round and lets a ball go". */ says: string; does: string[]; gives?: string[];
  /** Places it has to have, by name, and what for. `fixed` is what it stands on. Any other is the last place of that name that some block gave: a `hook` to hold back. */ on: Record<string, string>; picks?: Choice[];
  /** The sums. `around` is what already stands on the base, `kg` what a member came to last time round. */ size(n: Need, o: { shop: Workshop; picked: Record<string, string>; g: Gear; on: Record<string, Stand>; around?: { lo: Vec; hi: Vec }; kg?(member: string): number | undefined; /** Everything the blocks before it laid down: every plug that still has to go somewhere, everything that has to be closed in. */ so: Pick<Answer, "things" | "mates" | "members" | "files"> }): Sizes | No;
  /** Goes in after the rest: 1 when it has to see every plug, 2 when it has to see everything. */ after?: 1 | 2;
  /** Numbers into things. Nothing here may be left to chance, or remember anything. */ lay(as: string, s: Sizes, on: Record<string, Stand>): Answer; dials?: Record<string, Dial>;
  /** Its own numbers that never come out quite as drawn, and how far out they get: a bent hook, rubbing, a ball that weighs more. Every job has to stand all of them. */ slips?: Record<string, { says: string; by: [less: number, more: number] }>;
  /** Numbers that have to be as thick as a member came out where one of these ports goes through it: `{ up: "axle.left" }`. The nuts on a rod sit against real wood, not against what somebody guessed. */ thick?: Record<string, string>;
  /** Numbers that have to be how hard a member came out pulling round one of these ports by its own weight, as it's drawn, N·m, whichever way: `{ falls: "hinge.arm" }`. What comes down by its own weight comes down with its real weight, where that really is, not with what somebody guessed. */ falls?: Record<string, string>;
  /** Numbers that only say where something touches a part, guessed before anybody knew what that part would be. If it could be made, or made for less, with one of these a bit different, the loop changes it. */ guessed?: string[];
  /** Sums that need the whole design, with everything in its place: does every lead reach, does every pin meet the right one? What `lay` hands back in `checks` can only be about the block itself. */ checks?(d: Pick<Answer, "things" | "mates" | "members">): Finding[];
  /** Its own test, by itself, against a sum or a data sheet. */ bench?: { says: string; run(g: Gear): Finding }[] };

// ---- part problems ----
/** One moment, frozen: everything on the member, its own weight and swing with it, adds up to nothing. Where a member stands on the floor, what's left over is what the floor gives back at its feet: up, never down, and sideways only by rubbing. When the member turns out heavier or lighter than it was in the run, work `g` and `spinup` out again from the pushes: whatever is left over speeds it up. */
export type Case = { says: string; /** On each hold, N and N·m, in the design's directions. Never on a foot. */ on: { hold: number; f: Vec; m: Vec }[]; own: { /** Weight and its own speeding up together, m/s², at `about`. */ g: Vec; /** Rad/s and rad/s². */ spin: Vec; spinup: Vec; about: Vec }; /** How often in its life. */ times: number; /** Stays on for days: the lower, long-load limit counts. */ long?: boolean; /** A job's run, ordinary life (a hand, a knock, being lifted), or always there. */ from: "run" | "life" | "always" };
/** What a member has to hold, worked out in the design's own directions. `out` points from the member's own stuff towards the thing it holds. Feet and places for a hand are holds too. */
export type Hold = { id: string; kind: PortKind | "hand"; is: unknown; at: Vec; out: Vec; up: Vec; line?: { with: number; mm: number }; /** It only lies against it. Put stuff there to push on: there's nothing to fasten. */ loose?: true; /** The thing it holds, for the guide, and which of its ports. Empty for a foot or a hand. */ thing: string; port: string; /** From the port. */ may?: { along?: number; across?: number; twist?: number }; true?: [number, number]; or?: { thing: Thing; takes: string; gives: string }[]; /** It can still turn about `out`, or slide along it, so nothing is asked of it that way. */ free?: ("turns" | "slides")[]; /** It needn't be just there: a foot may stand anywhere in this much of x and y. */ roam?: { x?: [number, number]; y?: [number, number] } };
export type Ask = { id: string; name: string; holds: Hold[]; cases: Case[]; still: { a: number; b: number; mm: number }[]; keep: { s: Solid; pose: Pose; says: string }[]; within?: { lo: Vec; hi: Vec }; cover?: Member["cover"]; /** $ a gram. */ gram: number; mirror?: Member["mirror"]; hum?: number; /** Hottest it gets, °C, and whether it gets wet. */ warm: number; wet: boolean };
/** One way of fixing a hold, and what it asks of the stuff round it. The port's own rule works it out, so a way of making never has to know what a bearing is: it puts stuff at `line`, `thick` deep, keeps it out of `holes` and `empty`, and lets the pad carry no more than `may`. */
export type Pad = { hold: number; join: JoinId; says: string; /** The flat face the thing sits against: its middle, straight out of the stuff, and up. */ at: Vec; out: Vec; up: Vec; /** Has to be stuff inside this line, in the face's own plane as for a port, and this deep behind it: the least and the most. */ line: V2[]; thick: [number, number]; holes: { at: V2; d: number; /** Right through if it doesn't say. */ deep?: number; sink?: { d: number; deg: number } }[]; /** A hand, a head, a tool has to fit here. */ empty: { s: Solid; pose: Pose; says: string }[]; /** Screws, nuts and washers, standing where they go once the stuff is `thick` deep. Longer ones for thicker stuff. */ parts(thick: number): Piece[] | No; grip: Omit<Join, "id" | "parts" | "at">; may: { along: number; across: number; twist: number }; minutes: number };
/** One way of holding two pieces of the same part together, flat on each other or edge to face, with what each screw carries and where it may go. */
export type Fix = { join: JoinId; says: string; how: "lap" | "edge"; /** N each may carry, sideways and straight out, and how much it gives, N/m and N·m/rad. */ shear: number; pull: number; stiff: { shear: number; pull: number; turn: number }; /** mm: from an end, from a side, from each other. */ room: [end: number, side: number, apart: number]; /** Drill this in the first piece and in the second. Nought: no hole. */ drill: [number, number]; parts: Omit<Piece, "pose">[]; /** How the parts stand against the face the screw goes in at: along its own way, mm. */ sits: number[]; undo: Join["undo"]; tool?: ToolId; minutes: number };
/** `cover` closes things in, `fit` is something bought that does it as it is or with a few holes drilled. */
export type WayId = "stick" | "sheet" | "print" | "cover" | "fit" | "rod" | "bend" | "turn" | "sew";
export type Blank =
  | { way: "stick"; /** Section as sold. */ w: number; t: number; long: number; /** Degrees off square at each end, seen on the wide face. */ ends: [number, number]; holes: { at: number; across: number; d: number; deep?: number; face: "wide" | "thin" }[] }
  | { way: "sheet"; line: V2[]; holes: V2[][]; /** Round ones, to drill. */ drill: { at: V2; d: number; sink?: number }[]; t: number }
  | { way: "print"; /** Up, on the bed. */ up: Vec; walls: number; fill: number }
  | { way: "rod"; d: number; long: number; thread?: string };
export type Cost = { /** What gets bought for it, $. */ buy: number; /** Minutes of somebody's work, and minutes a machine runs by itself. */ hands: number; machine: number; kg: number; /** All of it as one number of dollars. */ total: number };
/** A way's answer: one or more pieces, how they're joined, how each hold is held, and every case checked from scratch on the finished shape. */
export type Made = { way: WayId; says: string; pieces: Piece[]; joins: Join[]; /** How each hold is fixed to it, by hold. */ grips: Omit<Join, "id">[]; cost: Cost; proof: Finding[]; steps: { title: string; text: string; pieces: string[] }[];
  /** What set its size, tightest first: "the 8 mm hole, not the load". `share` is how much of the limit is used. */ set: { by: "strength" | "sag" | "buckling" | "hole edge" | "narrowest cut" | "stock" | "a hand's push" | "screws"; share: number; says: string }[]; /** Where its feet ended up, mm, for the simulator. */ feet?: Vec[]; /** What it takes to make it, with the sizes of drill, key or spanner, mm. The tools for putting it together come from the joints. */ tools?: { tool: ToolId; sizes?: number[] }[] };
/** Every way works the same: what can these tools do, about what would it cost (by formula, in milliseconds), and a real answer. It says no to anything it doesn't know, and never passes itself: `proof` is worked out from scratch on the finished shape, holes and all. */
export type Way = { id: WayId; name: string; can(shop: Workshop): No | true; guess(a: Ask, shop: Workshop): { total: number; kg: number } | No; bid(a: Ask, shop: Workshop, g: Gear, had?: Made): Made[] | No; /** A finished part against other pushes: does it still hold, now that something else has changed? */ prove?(m: Made, a: Ask, shop: Workshop, g: Gear): Finding[] };

// ---- the workshop ----
export type Workshop = { tools: ToolId[]; /** $ for an hour of their own time, against money. */ hour: number; /** The most they'd spend on a tool, $, and whether a part may be sent out to be made. */ spend?: number; send?: boolean; /** Their own machine, where it isn't the usual one. */ mine?: Partial<Record<ToolId, Record<string, number>>> };

/** What one tool does to one stuff at one thickness. mm, mm a minute, minutes. */
export type Cut = { tool: ToolId; /** Straight across only, straight either way, or any line. */ line: "across" | "straight" | "any"; most: number; kerf: number; /** Narrowest strip it can leave, and the tightest inside corner. */ web: number; corner: number; /** How far an edge may be out. */ off: number; bed?: V2; speed: number; ready: number; sure: Num["sure"] };
export type Drill = { tool: ToolId; d: number; /** Comes out this much wider than asked. Below nought: tighter. */ over: number; /** How far its place may be out, and how far it may lean, degrees. */ place: number; lean: number; minutes: number };
export type Printer = { tool: ToolId; bed: Vec; nozzle: number; /** Thinnest wall that holds, steepest lean without help, widest bridge. */ wall: number; lean: number; bridge: number; /** How much smaller a hole comes out, and how far anything may be out. */ hole: number; off: number; /** Grams an hour, really. */ rate: number; ready: number };
export type Stock = { id: string; stuff: MaterialId; form: "strip" | "board" | "dowel" | "rod" | "thread" | "tube" | "angle" | "sheet" | "spool"; /** Wide and thick, or across and wall. */ w: number; t: number; long: number; price: number; kg: number; from: string; sure: Num["sure"] };

// ---- the simulator, as a thing sees it ----
/** Writes a design down for the engine. Metres, newtons, radians. */
export type Motion = {
  motor(joint: number, m: { mode: "push" | "angle" | "speed" | "steps"; kp?: number; kd?: number; max: number; top?: number }): { set(v: number): void; read(): { q: number; v: number; push: number } };
  /** How far a joint has gone and how fast, without touching it. */ gauge(joint: number): () => { q: number; v: number };
  drive(of: [joint: number, ratio: number][], o: { k?: number; c?: number; slack?: number; max?: number; tooth?: number; /** Where it really pulls, for each newton it passes on, and what it pulls all the time, N. All of them together come to nothing, as they do on a real belt. */ pulls?: { at: [body: number, at: Vec]; way: Vec; twist?: Vec; rest?: Vec; /** On a wheel that goes round, the belt still leaves it on the same side. So its place and ways are given on the body the wheel turns on, and this names that body. */ seen?: number }[] }): () => { force: number; slips: number };
  cord(at: [body: number, at: Vec][], o: { len: number; k?: number; c?: number; both?: boolean; pin?: { way: Vec; mu: number } }): { read(): { pull: number; long: number; on: boolean }; /** Cut or let go. */ drop(): void };
  /** Two things lying in each other, a ball in its pouch, until something lets go. */ lies(a: [number, Vec], b: [number, Vec]): { drop(): void };
  /** A round nose on one body, a solid on another, and that they meet. */ touch(nose: { on: [number, Vec]; r: number; mu?: number; /** N/m and N·s/m. A knock against something hard gives a push that depends on the time step, so give it the give it really has. */ k?: number; c?: number }, solid?: { on: [number, Vec]; box?: Vec; rod?: [r: number, half: number]; turn?: Mat; mu?: number }): void;
  drag(on: [number, Vec], cda: Vec): void; /** Everything a person's hand may do: pull or push on a port. Nothing else moves by itself. */ hand(on: [number, Vec], force: () => Vec): void;
  place(on: [number, Vec]): Vec; speed(body: number): Vec; /** A way on a body, in the world's directions. */ turned(body: number, v: Vec): Vec };

// ---- what comes out ----
export type Solved = { member: Member; ask: Ask; made: Made; /** Every way that bid, what it came to, or why it couldn't. */ tried: { way: WayId; total?: number; no?: string }[] };
export type Status = {
  ready: boolean; jobs: Finding[]; /** Each working piece taken away, and what was wrong then: "it doesn't throw 5 m". None means it does nothing, or the test is blind. */ cuts: { piece: string; fails: string | null }[];
  apart: { /** In the order they come off. Backwards, it's the order to build in. */ order: { pieces: string[]; way: Vec; undo: string[] }[]; stuck?: string }; /** Whatever is still open, in plain words. */ open: string[] };
/** One block in a design: what it's called there, what it stands on, and its numbers. */
export type Use = { as: string; block: string; need: Need; on: Record<string, string>; sizes: Sizes };
/** A design. Everything but `solved` and `status` is numbers and names, so it can be kept, sent and built again. */
export type Design = { wish: string; jobs: Job[]; shop: Workshop; picks: Record<string, string>; uses: Use[]; solved: Solved[]; /** Each time round: weight, the worst margin, and what changed. */ rounds: { kg: number; worst: number; says: string }[]; status: Status };
