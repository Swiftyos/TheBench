// A bigger model draws the thing itself, as a short program whose sizes and pieces have names. The bench builds it, says what's wrong in plain words with the move that would cure each, and the model changes those lines. Then, if it can see, it's shown the picture without being told what it should be: what it calls it says whether anybody would know it.
import { changed, numbered, told } from "../draw/check";
import type { Fault } from "../draw/build";
import type { Vec } from "../sim/engine";
import { shortName } from "../localServer";

export type Bit = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type Turn = { role: "system" | "user" | "assistant"; content: string | Bit[] };
/** A model that writes, given what's been said so far. `most` is how many words it may use, more or less. */
export type Writer = (messages: Turn[], o: { most: number; signal?: AbortSignal }) => Promise<string>;
/** A model that draws. */
export type Pen = { /** What to call it. */ name: string; write: Writer; /** It can look at a picture. */ sees?: boolean };
/** How a drawing is asked for. The words, and the four finished drawings after them, are what was measured: 11 of 14 things nobody had tuned for were recognisable at the first go from a 35B model. */
export const DRAW = `You design things people can build at home, and you draw them as short OpenSCAD programs. The program draws the finished thing, as it stands, hangs or lies when it's used, with doors and drawers shut.
Millimetres, real sizes. z is up and the ground is z = 0. The front faces you, so it's at negative y. x is left to right.
Start with place("..."): where it's used, one of desk, floor, wall, hung, hand, body, outside, water.
Then the sizes somebody might want to change, one to a line, each with a few words after // that say what it is. Work every other size and place out from those, so that pieces meet exactly: nothing floats, and nothing runs through something else unless it sits in a hole made for it.
If weight rests, sits or hangs on it, say how much and on which piece: holds(kilograms, "what", "piece");
Then one piece() for every real piece somebody makes or buys:
  piece("name", "material", "#colour") shape
Use the plain name of the piece. For several alike, put piece() in a for loop. Never put two different pieces in one piece().
Materials: wood, plywood, hardwood, bamboo, cork, cardboard, card, paper, steel, aluminium, copper, brass, PVC pipe, printed plastic, clear plastic, glass, mirror, clay, brick, concrete, stone, plaster, cloth, felt, leather, rubber, foam, rope, wax, soil, water, plants, and "bought" for motors, bulbs, circuit boards, switches, jars and anything else that's bought ready made.
Pieces that move go together inside one of these:
  turns([x, y, z], [axis]) { ... }           spins round a line through that point: wheels with their axle, blades, a crank
  opens([x, y, z], [axis], by = degrees) { ... }   on a hinge at that point: a door, a lid
  slides([direction], by = millimetres) { ... }    a drawer, a bolt
You may use: cube, cylinder (d, or d1 and d2), sphere, translate, rotate, scale, mirror, hull, union, difference, intersection, linear_extrude, rotate_extrude, circle, square, polygon, offset, text, for, if, and your own variables, functions and modules.
Somebody who sees only the picture must know at once what it is. So draw the shapes that make it what it is, with the right curves, holes, cut-outs and thickness, not just boxes. 5 to 25 lines of pieces. Something worn is drawn the right way up, the way it sits on the body, without the body.
No screws, nails, glue or explanations. Reply with the program only.`;
/** Four finished drawings that have nothing to do with each other: a piece of furniture, a machine, a toy and something to wear. */
export const DRAWN: [ask: string, prog: string][] = [["bedside table with a drawer", `place("floor");
width = 420;          // how wide it is
depth = 360;          // how far it comes out from the wall
height = 520;         // how high the top is
board = 18;           // how thick the wood is
drawer_height = 130;  // how high the drawer's front is
gap = 2;              // room round the drawer, so it runs
inner = width - 2*board;
under = height - board;                                   // the underside of the top
shelf_z = under - drawer_height - 2*gap - board/2;
holds(15, "a lamp and books", "top");
module block(x, y, z) cube([x, y, z], center = true);
piece("top", "wood", "#c79a63") translate([0, 0, height - board/2]) block(width + 30, depth + 20, board);
for (s = [-1, 1]) piece("side", "wood", "#d9b382") translate([s*(width - board)/2, 0, under/2]) difference() {
  block(board, depth, under);
  translate([0, 0, -under/2]) scale([1, 1, 0.45]) rotate([0, 90, 0]) cylinder(d = depth*0.7, h = board + 2, center = true);
}
piece("back", "plywood", "#d9b382") translate([0, depth/2 - board/2, (under + 120)/2]) block(inner, board, under - 120);
piece("shelf", "wood", "#d9b382") translate([0, -board/2, shelf_z]) block(inner, depth - board, board);
box_w = inner - 2*gap; box_d = depth - board - 10; box_z = under - gap - drawer_height/2; front_y = -depth/2;
slides([0, -1, 0], by = box_d*0.75) {
  piece("drawer front", "wood", "#e3c48f") translate([0, front_y + board/2, box_z]) block(box_w, board, drawer_height);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#d9b382") translate([s*(box_w/2 - 6), front_y + board + (box_d - board)/2, box_z]) block(12, box_d - board, drawer_height - 10);
  piece("drawer back", "plywood", "#d9b382") translate([0, front_y + box_d - 6, box_z]) block(box_w - 24, 12, drawer_height - 10);
  piece("drawer bottom", "plywood", "#d9b382") translate([0, front_y + board + (box_d - board - 12)/2, box_z - drawer_height/2 + 8]) block(box_w - 24, box_d - board - 12, 6);
  piece("knob", "brass", "#c9a227") translate([0, front_y, box_z]) rotate([90, 0, 0]) { cylinder(d = 10, h = 14); translate([0, 0, 12]) cylinder(d1 = 16, d2 = 26, h = 12); }
}`],
["desk fan: A motor turns blades to blow air.", `place("desk");
height = 230;     // how high the middle of the blades is
across = 210;     // how wide the guard is
base = 160;       // how wide the foot is
blades = 5;       // how many blades
motor_d = 46; motor_l = 60; front_y = -30;   // the motor's front face
piece("base", "printed plastic", "#f0ede4") cylinder(d1 = base, d2 = base*0.8, h = 22);
piece("stem", "aluminium", "#b9bcc0") translate([0, 0, 22]) cylinder(d = 16, h = height - motor_d/2 - 22);
piece("motor", "bought", "#3a3d40") translate([0, front_y, height]) rotate([-90, 0, 0]) cylinder(d = motor_d, h = motor_l);
turns([0, front_y, height], [0, 1, 0]) {
  piece("hub", "printed plastic", "#3a3d40") translate([0, front_y, height]) rotate([90, 0, 0]) cylinder(d1 = 40, d2 = 26, h = 18);
  for (i = [0 : blades - 1]) piece("blade", "printed plastic", "#7fc4d9")
    translate([0, front_y - 9, height]) rotate([0, i*360/blades, 0]) translate([0, 0, 17]) rotate([0, 0, 28]) hull() {
      cube([14, 3, 1], center = true);
      translate([0, 0, across*0.3]) rotate([90, 0, 0]) cylinder(d = across*0.19, h = 3, center = true);
    }
}
module hoop(d, w) rotate([90, 0, 0]) rotate_extrude() translate([d/2, 0]) circle(d = w);
piece("guard", "steel", "#b9bcc0") translate([0, front_y - 9, height]) {
  for (y = [-22, 22]) translate([0, y, 0]) hoop(across, 5);
  for (k = [0.4, 0.7]) translate([0, -22, 0]) hoop(across*k, 3);
  for (a = [0 : 30 : 330]) rotate([0, a, 0]) translate([0, -22, 0]) cylinder(d = 3, h = across/2);
  for (a = [0 : 60 : 300]) rotate([0, a, 0]) translate([0, 0, across/2]) rotate([90, 0, 0]) cylinder(d = 3, h = 44, center = true);
  for (a = [90, 270]) rotate([0, a, 0]) translate([0, 22, motor_d/2 - 2]) cylinder(d = 5, h = across/2 - motor_d/2 + 2);
}
piece("switch", "bought", "#d13b2e") translate([0, -base*0.36, 20]) cylinder(d = 14, h = 8);`],
["pull-along duck: A toy duck on wheels that a child pulls along by a string.", `place("floor");
wide = 60;        // how wide the body is
wheel_d = 50;     // how big the wheels are
wheel_t = 14;     // how thick the wheels are
apart = 38;       // how far each axle is from the middle
belly = wheel_d/2 - 6;   // the underside of the body
piece("body", "wood", "#f2c230") translate([0, 0, belly]) difference() {
  rotate([90, 0, 0]) linear_extrude(height = wide, center = true) hull() { translate([0, 34]) scale([1.5, 0.8]) circle(d = 80); translate([62, 52]) circle(d = 16); }
  for (x = [-apart, apart]) translate([x, 0, wheel_d/2 - belly]) rotate([90, 0, 0]) cylinder(d = 9, h = wide + 2, center = true);
}
head_x = -48; head_z = belly + 96;
piece("head", "wood", "#f2c230") hull() { translate([head_x, 0, head_z]) sphere(d = 52); translate([head_x + 12, 0, head_z - 34]) cylinder(d = 36, h = 4); }
piece("beak", "wood", "#e2742b") translate([head_x - 23, 0, head_z - 4]) rotate([0, -90, 0]) scale([0.45, 1, 1]) cylinder(d1 = 34, d2 = 20, h = 30);
for (s = [-1, 1]) piece("eye", "wood", "#222222") translate([head_x - 12, s*21, head_z + 8]) sphere(d = 9);
for (x = [-apart, apart]) turns([x, 0, wheel_d/2], [0, 1, 0]) {
  piece("axle", "steel", "#b9bcc0") translate([x, 0, wheel_d/2]) rotate([90, 0, 0]) cylinder(d = 8, h = wide + 2*wheel_t + 6, center = true);
  for (s = [-1, 1]) piece("wheel", "wood", "#d13b2e") translate([x, s*(wide/2 + wheel_t/2 + 1), wheel_d/2]) rotate([90, 0, 0]) difference() {
    cylinder(d = wheel_d, h = wheel_t, center = true);
    cylinder(d = 8, h = wheel_t + 2, center = true);
  }
}
piece("string", "rope", "#efe6d2") hull() { translate([-64, 0, belly + 24]) sphere(d = 3); translate([-215, 0, 2]) sphere(d = 3); }`],
["baseball cap", `place("body");
head = 180;       // across the head, side to side
crown = 105;      // how high the crown is
peak = 75;        // how far the peak sticks out
cloth = 3;        // how thick the cloth is, sewn
long = 1.18;      // a head is longer than it's wide
module dome(more) intersection() { scale([1, long, crown/(head/2)]) sphere(d = head + 2*more); translate([0, 0, head]) cube(2*head, center = true); }
piece("crown", "cloth", "#2f4b8f") difference() { dome(cloth); dome(0); }
piece("peak", "cloth", "#24396d") translate([0, -head*long/2 + 30, 2]) rotate([10, 0, 0]) difference() {
  scale([1, (peak + 30)/(head*0.42), 1]) cylinder(d = head*0.84, h = 4);
  translate([0, head*long/2 - 30, -20]) scale([1, long, 1]) cylinder(d = head + 2, h = 60);
}
piece("button", "cloth", "#24396d") translate([0, 0, crown + cloth - 1]) scale([1, 1, 0.5]) sphere(d = 14);
for (a = [0 : 60 : 300]) piece("eyelet", "brass", "#c9a227") rotate([0, 0, a + 30]) translate([0, head*long*0.36, crown*0.72]) rotate([-38, 0, 0]) difference() { cylinder(d = 11, h = 3, center = true); cylinder(d = 6, h = 5, center = true); }`]];
export type Wanted = { thing: string; works?: string; /** Its other names. */ also?: string[] };
const asking = (ask: string, w: Wanted) => { const own = ask.replace(/\s+/g, " ").trim().slice(0, 400); return `${w.thing}${w.works ? `: ${w.works}` : ""}${own && own.toLowerCase() !== w.thing.toLowerCase() ? `\nTheir words: ${own}` : ""}`; };
/** The question, with what they want at the end of it. */
export const askDrawing = (ask: string, w: Wanted): Turn[] => [{ role: "system", content: DRAW }, ...DRAWN.flatMap(([q, a]): Turn[] => [{ role: "user", content: q }, { role: "assistant", content: a }]), { role: "user", content: asking(ask, w) }];
/** The program in what it wrote, without the fence or the chat round it. Null when there's no drawing in it. */
export function programIn(text: string): string | null {
  const said = text.replace(/<think>[\s\S]*?<\/think>/g, ""), fence = said.match(/```[a-z]*\s*\n([\s\S]*?)(?:```|$)/i), t = (fence ? fence[1] : said).trim(), from = fence ? 0 : t.search(/^(?:place\s*\(|[a-z_$][\w$]*\s*=|\/\/|module\b|function\b|piece\s*\()/im); return /\bpiece\s*\(/.test(t) ? t.slice(Math.max(0, from)).trim() : null;
}

// ---- what it's told, word for word as it was measured ----
/** Only the lines that change: five to ten times quicker than the whole program again, and it mends as well. */
const HOW = "Put that right. Reply with only the lines that change, each with its number, like\n12: the new line 12\nTo add a line after line 12, write 12+: and the line. To drop line 12, write 12: with nothing after it. Nothing else.";
const askMend = (prog: string, l: Fault[]) => `I built that. This is what's wrong:\n${told(prog, l)}\n\nYour program with its line numbers:\n${numbered(prog)}\n\n${HOW}`;
const WHERE: Record<string, string> = { desk: "stands on a table", floor: "stands on the floor", wall: "is fixed to a wall", hung: "hangs", hand: "is held in the hand", body: "is worn", outside: "stands outside", water: "is used in water" };
const far = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} m` : v >= 30 ? `${Math.max(1, Math.round(v / 10))} cm` : `${Math.round(v)} mm`), text = (t: string): Bit => ({ type: "text", text: t }), image = (url: string): Bit => ({ type: "image_url", image_url: { url } });
/** Never "what's wrong with this picture": it finds something wrong with nearly everything, and spoils good drawings. */
const askWhatsThis = (pic: string, at: Seen): Turn[] => [{ role: "user", content: [image(pic), text(`This is a drawing of something people make. ${at.size ? `It's ${far(at.size[2])} high, ${far(at.size[1])} wide and ${far(at.size[0])} deep, and it ${WHERE[at.where ?? ""] ?? "is used somewhere"}. ` : ""}What is it? Answer with its everyday name only, one to four words.`)] }];
const askSame = (w: Wanted, said: string): Turn[] => [{ role: "user", content: `Somebody saw a drawing of a ${w.thing}${w.works ? ` (${w.works.replace(/\.+$/, "")})` : ""} and called it "${said}". Did they recognise it: is that the same thing, or just a broader or narrower name for it? Answer yes or no.` }];
const askPlainer = (pic: string, prog: string, w: Wanted, said: string): Bit[] => [image(pic), text(`This is a picture of what your program draws, seen from the front, a little to the right and above. Somebody who saw only this picture took it for a ${said}. What gives a ${w.thing} away at a glance, and why can't they see it here? Say that in one short sentence on a line that starts with WRONG: and then change the shape, the size or the place of what matters so it's plain. Keep what's right.\n\nYour program with its line numbers:\n${numbered(prog)}\n\n${HOW}`)];
const askWhichOf = (a: string, z: string, w: Wanted): Turn[] => [{ role: "user", content: [text("Picture 1:"), image(a), text("Picture 2:"), image(z), text(`Which picture looks more like a real ${w.thing}? Answer 1 or 2.`)] }];
const FILLER = new Set("a an the of for with and to in on from small large mini simple homemade home made wooden metal plastic toy model kit set style type vintage modern classic decorative handmade diy".split(" ")), bare = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((x) => x && !FILLER.has(x)).map((x) => x.replace(/(?<=[a-z]{3})(ies|es|s)$/, (m) => (m === "ies" ? "y" : "")));
/** Whether what somebody called it is a name for it, by its words alone. */
export const knows = (said: string, w: Wanted): boolean => { const a = bare(said); return !!a.length && [w.thing, ...(w.also ?? [])].some((n) => { const z = bare(n), end = a.at(-1) === z.at(-1); return !!z.length && (z.every((x) => a.includes(x)) || (end && (a.every((x) => z.includes(x)) || z.at(-1)!.length > 2)) || a.join("") === z.join("")); }); };

// ---- drawing it, putting it right, and looking at it ----
/** What came of building a program. */
export type Seen = { faults: Fault[]; /** It couldn't be put together at all. */ broke?: boolean; /** Front to back, left to right, up, mm. */ size?: Vec; where?: string };
/** What the bench does with a program: it builds it, and takes a picture of it. */
export type Hands = { build(prog: string): Seen; /** As an address with the picture in it. */ picture?(prog: string): string | undefined };
export type Step = { says: string } | { /** One worth showing already. */ prog: string } | { did: [what: string, pick: string, because: string] };
export type Drew = { prog: string; /** What's still wrong with it. Nothing with one of these counts as finished. */ faults: Fault[]; broke?: boolean; /** What somebody who saw only the picture called it, and whether that's what it is. Neither when nobody looked. */ called?: string; seen?: boolean; /** How many times the model was asked. */ asked: number };
const MENDS = 3, LOOKS = 2, low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), /** How bad it is: nothing's worse than not going together at all. */ bad = (s: Seen) => (s.broke ? 1000 : 0) + s.faults.length;
/** The first thing that's wrong, short enough for a line on the screen. */
export const inShort = (f: Fault): string => { const t = low(f.says.split(/: |\. /)[0].replace(/[.:\s]+$/, "")); return t.length > 80 ? `${t.slice(0, 80).replace(/\s+\S*$/, "")}…` : t; };
/** Has the model draw it, puts right what the bench finds, and sees whether anybody would know what it is. Gives back the best it got, or null when it never drew anything. */
export async function* drawIt(ask: string, w: Wanted, pen: Pen, hands: Hands, signal?: AbortSignal): AsyncGenerator<Step, Drew | null> {
  const talk = askDrawing(ask, w), sum = { asked: 0, gone: false }; let best: { prog: string; at: Seen } | null = null;
  /** Once there's a drawing, a model that goes away only means it gets no better. */ const write = async (m: Turn[], most: number): Promise<string> => { if (sum.gone) return ""; sum.asked++; try { return await pen.write(m, { most, signal }); } catch (x) { if (signal?.aborted || !best) throw x; sum.gone = true; return ""; } };
  yield { says: "Drawing it" }; let first: string | null = null; for (let go = 0, said = ""; go < 2 && !first; go++) { said = await write(go ? [...talk, { role: "assistant", content: said.slice(0, 400) || "(nothing)" }, { role: "user", content: "That isn't a program. Reply with the program only, starting with place(\"...\")." }] : talk, 3000); first = programIn(said); } if (!first) return null;
  /** Puts right what the bench found. Each go has to leave less wrong than there was. */
  const mend = async function* (at0: { prog: string; at: Seen }): AsyncGenerator<Step, { prog: string; at: Seen }> {
    let now = at0; for (let go = 0; go < MENDS && now.at.faults.length; go++) {
      yield { says: `Putting something right: ${inShort(now.at.faults[0])}` }; const next = changed(now.prog, await write([...talk, { role: "assistant", content: now.prog }, { role: "user", content: askMend(now.prog, now.at.faults) }], 2500)); signal?.throwIfAborted(); if (!next) break;
      const at = hands.build(next); if (bad(at) >= bad(now.at)) break; const cured = now.at.faults.filter((f) => !at.faults.some((q) => q.says === f.says)); if (cured.length) yield { did: ["Put right", inShort(cured[0]), cured.length > 1 ? `And ${cured.length - 1} more like it` : "The bench built it and found that"] }; now = { prog: next, at }; if (!at.broke) yield { prog: next };
    } return now;
  };
  yield { says: "Putting it together" }; best = { prog: first, at: hands.build(first) }; if (!best.at.broke) yield { prog: first }; best = yield* mend(best);
  let called: string | undefined, seen: boolean | undefined; const end = (): Drew => ({ prog: best!.prog, faults: best!.at.faults, ...(best!.at.broke ? { broke: true } : {}), ...(called ? { called, seen: !!seen } : {}), asked: sum.asked }), pic = (prog: string) => (pen.sees && !sum.gone ? hands.picture?.(prog) : undefined);
  /** What it is, to somebody who hasn't been told. */ const guess = async (p: string, at: Seen): Promise<[string, boolean]> => { const said = (await write(askWhatsThis(p, at), 20)).trim().split("\n")[0].replace(/^[\s"'*]+|[\s"'*.]+$/g, "").slice(0, 60); return [low(said), !!said && (knows(said, w) || /^\W*yes/i.test(await write(askSame(w, said), 3)))]; };
  if (best.at.broke) return end(); let shot = pic(best.prog); if (!shot) return end(); yield { says: "Looking at it" }; const [a, ok] = await guess(shot, best.at); if (!a) return end(); [called, seen] = [a, ok];
  yield { says: `Looking at it: somebody would call this ${an(a)}` };
  for (let go = 0; go < LOOKS && !seen && !sum.gone; go++) {
    yield { says: `Somebody would take it for ${an(called!)}, so it's being made plainer` }; const said = await write([{ role: "system", content: DRAW }, { role: "user", content: asking(ask, w) }, { role: "assistant", content: best.prog }, { role: "user", content: askPlainer(shot, best.prog, w, called!) }], 2500); signal?.throwIfAborted();
    const next = changed(best.prog, said.replace(/^\W*WRONG:.*$/gim, "")); if (!next) break; let now: { prog: string; at: Seen } = { prog: next, at: hands.build(next) }; if (!now.at.broke) now = yield* mend(now); if (now.at.broke || now.at.faults.length > best.at.faults.length) break;
    const two = pic(now.prog); if (!two) break; const [c, yes] = await guess(two, now.at); if (sum.gone) break;
    /* One that still isn't recognised has to look more like it than the last one did, whichever of the two is shown first. */ if (!yes && !((await write(askWhichOf(shot, two, w), 3)).includes("2") && (await write(askWhichOf(two, shot, w), 3)).includes("1"))) break; best = now; shot = two; [called, seen] = [c, yes]; yield { prog: now.prog }; if (yes) yield { says: `Looking at it: somebody would call this ${an(c)}` };
  }
  return end();
}
const an = (t: string) => (/^(an?|the|some|two|three) /i.test(t) || /[^s]s$/.test(t) ? t : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t}`);

// ---- who can draw ----
/** What a server says about one of its models. */
type Listed = { id: string; status?: { value?: string }; meta?: { n_params?: number } | null; architecture?: { input_modalities?: string[] } };
const BIG = 24, sizeIn = (name: string) => Math.max(0, ...[...name.matchAll(/(\d+(?:\.\d+)?)\s?b(?![a-z])/gi)].map((m) => Number(m[1])));
/** Only a big model draws well enough to be worth the wait: a 35B did, a 3B can't. Goes by the size in its name, and by the biggest when there are two ("35b-a3b"). */
export const canDraw = (model: string): boolean => sizeIn(model) >= BIG;
/** Its name the way a person would say it: "Qwen4 35B". */
export const callIt = (id: string): string => { const t = shortName(id.replace(/:[^/:]*$/, "")).replace(/[-_.]((?:UD-)?(?:I?Q\d\w*|BF16|F16|F32))$/i, ""); return (/^(.*?\d+(?:\.\d+)?b)(?![a-z])/i.exec(t)?.[1] ?? t).replace(/[-_\s]+/g, " ").trim(); };
export type Drawer = { model: string; name: string; sees: boolean };
/** Which of a server's models can draw: one that's in memory now, and one that isn't but could be. Nothing is loaded by asking. */
export function drawers(list: Listed[]): { now?: Drawer; could?: Drawer } {
  const l = list.filter((m) => typeof m?.id === "string" && !/embed|rerank/i.test(m.id) && ((m.meta?.n_params ?? 0) >= BIG * 1e9 || canDraw(m.id))).map((m) => ({ model: m.id, name: callIt(m.id), sees: !!m.architecture?.input_modalities?.includes("image"), up: !m.status || m.status.value === "loaded" })).sort((a, b) => Number(b.sees) - Number(a.sees)), of = (up: boolean) => { const m = l.find((x) => x.up === up); return m && { model: m.model, name: m.name, sees: m.sees }; }, now = of(true), could = now ? undefined : of(false); return { ...(now ? { now } : {}), ...(could ? { could } : {}) };
}
type Server = { baseUrl: string; model: string; apiKey?: string; disableThinking?: boolean };
export async function whoDraws(baseUrl: string, send: typeof fetch = (...a) => fetch(...a)): Promise<{ now?: Drawer; could?: Drawer }> { try { const { data } = await (await send(`${baseUrl.replace(/\/+$/, "")}/models`, { signal: AbortSignal.timeout(3000), credentials: "omit", cache: "no-store" })).json(); return drawers(Array.isArray(data) ? data : []); } catch { return {}; } }
/** A writer on any server that speaks the usual way. */
export const writerFrom = (s: Server, send: typeof fetch = (...a) => fetch(...a)): Writer => async (messages, { most, signal }) => {
  const r = await send(`${s.baseUrl.replace(/\/+$/, "")}/chat/completions`, { method: "POST", signal, headers: { "content-type": "application/json", ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}) }, body: JSON.stringify({ model: s.model, messages, temperature: 0, max_tokens: most, ...(s.disableThinking === false ? {} : { chat_template_kwargs: { enable_thinking: false } }) }) }); if (!r.ok) throw new Error(`The model's server answered ${r.status}.`);
  return ((await r.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
};
/** The same, with its name and whether it can see. */
export const penFrom = (baseUrl: string, d: Drawer, o: Pick<Server, "apiKey" | "disableThinking"> = {}, send?: typeof fetch): Pen => ({ name: d.name, sees: d.sees, write: writerFrom({ baseUrl, model: d.model, ...o }, send) });
