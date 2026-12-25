// A bigger model draws the thing itself, as a short program whose sizes and pieces have names. The bench builds it, says what's wrong in plain words with the move that would cure each, and the model changes those lines. Then, if it can see, it's shown the picture without being told what it should be: what it calls it says whether anybody would know it.
import { changed, numbered, told } from "../draw/check";
import type { Fault } from "../draw/build";
import { draw, spread, type Placed } from "../draw/shape";
import { put } from "../machine/solid";
import { euler, turned, type Vec } from "../sim/engine";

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
Inside a piece's braces you can go on working on what's drawn so far, one step after another:
  piece("lid", "wood") { cube([120, 80, 18]); fillet(8, "upright"); chamfer(2, "top"); hole(5, [[10, 40], [110, 40]]); cut(3, "top") translate([60, 40]) circle(d = 50); }
  hole(d, [x, y], from = "top", depth = 10)   without a depth it goes right through. d may be "M4". head = "flat" sinks a screw's head
  cut(depth, "front") flat shape    a pocket from that side, or right through without a depth. cut() solid shape takes that away
  extrude(height, "front") flat shape    builds it up on that side
  fillet(r, edges), chamfer(c, edges)    rounds or bevels edges by name: "top", "bottom front", "upright", "holes", "inside", "outside", "all"
  shell(wall, open = "top")    hollows it out
On top and bottom a place is [x, y], on front and back [x, z], on left and right [y, z].
Also: sweep([points], d = 8) for a bent rod, tube or wire, loft([heights]) { flat shapes } from one outline to the next, and row(n, step), ring(n, r) and grid([nx, ny], [dx, dy]) in front of a shape for copies.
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
/** What the first line of a program can be, in small letters as they're written there: "Color (walnut) is up to you" is chat. A program may start with a part of its own, which it only says how to draw further down. Any other call that ends as code does is code too: a slip in it gets named, where cutting it off would lose a part without a word. */
const FIRST = "place|holds|piece|opens|slides|turns|for|if|let|translate|rotate|scale|mirror|multmatrix|resize|color|union|difference|intersection|hull|minkowski|group|render|cube|sphere|cylinder|polyhedron|linear_extrude|rotate_extrude|sweep|loft|row|ring|grid|both", begins = (t: string) => new RegExp(`^(?:[A-Za-z_$][\\w$]*\\s*=(?!=)|/[/*]|(?:module|function)\\s+\\w+\\s*\\(|\\{\\s*$|[{#%!]?[ \\t]*(?:${[FIRST, ...[...t.matchAll(/\bmodule\s+([A-Za-z_]\w*)/g)].map((m) => m[1])].join("|")})\\s*\\(|[{#%!]?[ \\t]*[A-Za-z_]\\w*[ \\t]*\\([^\\n]*[;{}][ \\t]*(?://[^\\n]*)?$)`, "m");
/** The program in what it wrote, without the fence or the chat round it. Null when there's no drawing in it. Nothing is cut off one that can be read as it is. */
export function programIn(text: string): string | null {
  const said = text.replace(/<think>[\s\S]*?<\/think>/g, ""), fence = said.match(/```[a-z]*\s*\n([\s\S]*?)(?:```|$)/i), t = (fence ? fence[1] : said).trim(); if (!/\bpiece\s*\(/.test(t)) return null; if (fence) return t;
  try { draw(t); return t; } catch { return t.slice(Math.max(0, t.search(begins(t)))).trim(); }
}

// ---- what it's told, word for word as it was measured ----
/** Only the lines that change: five to ten times quicker than the whole program again, and it mends as well. */
const HOW = "Put that right. Reply with only the lines that change, each with its number, like\n12: the new line 12\nTo add a line after line 12, write 12+: and the line. To drop line 12, write 12: with nothing after it. Nothing else.";
/** The middles of the two ends of anything long, in the program's own x, y and z. */
function tips(p: Placed): [Vec, Vec] | null { const { lo, hi } = spread(p.s), size = hi.map((v, k) => v - lo[k]), long = size.indexOf(Math.max(...size)); if (size[long] < 4 * Math.max(...size.filter((_, k) => k !== long))) return null; const R = euler(p.turn); return [lo[long], hi[long]].map((v): Vec => { const [a, b, c] = turned(R, lo.map((m, k) => (k === long ? v : (m + hi[k]) / 2)) as Vec); return [b + p.at[1], -a - p.at[0], c + p.at[2]].map((x) => Math.round(x) || 0) as Vec; }) as [Vec, Vec]; }
/** Where the pieces a fault is about are now, in the program's own x, y and z: both ends of anything long, and how far anything else reaches. "849 mm further back" doesn't show that a leg leans the wrong way. Its two ends do. */
export function whereabouts(prog: string, l: Fault[]): string {
  let all: Placed[]; try { all = draw(prog).pieces; } catch { return ""; } const says = l.map((f) => f.says.toLowerCase()).join(" "), by = new Map<string, Placed[]>(); for (const p of all) { const n = p.name.toLowerCase(); if (l.some((f) => f.line === p.line) || new RegExp(`\\b${n.replace(/[^a-z0-9 ]/g, ".")}(?:e?s)?\\b`).test(says)) by.set(n, [...(by.get(n) ?? []), p]); }
  const one = (p: Placed): string => {
    const two = tips(p); if (two) return `from [${two[0].join(", ")}] to [${two[1].join(", ")}]`; const { lo, hi } = spread(p.s), R = euler(p.turn), at = (q: number[]) => { const [a, b, c] = turned(R, q as Vec); return [b + p.at[1], -a - p.at[0], c + p.at[2]].map((v) => Math.round(v) || 0); };
    const c = [lo[0], hi[0]].flatMap((x) => [lo[1], hi[1]].flatMap((y) => [lo[2], hi[2]].map((z) => at([x, y, z])))); return ["x", "y", "z"].map((n, k) => `${n} ${Math.min(...c.map((q) => q[k]))} to ${Math.max(...c.map((q) => q[k]))}`).join(", ");
  };
  /* "It can't stand" says nothing about what it stands on, and that's often something nobody meant to be lowest: a sled's curled nose, 98 mm below its board. */ let feet = ""; if (l.some((f) => /can't stand|falls? (?:over|forwards|backwards|sideways|to the)/i.test(f.says))) { const low1 = [...all].map((p) => ({ p, z: boxOf(p).lo[2] })).sort((a, z) => a.z - z.z), first = new Map<string, number>(); for (const { p, z } of low1) if (!first.has(p.name)) first.set(p.name, Math.round(z)); const [a, ...rest] = [...first]; if (a) { by.set(a[0].toLowerCase(), all.filter((p) => p.name === a[0])); feet = `\n- What it stands on is the ${low(a[0])}, whose lowest point is at z ${a[1]}.${rest.length ? ` Next lowest: ${rest.slice(0, 3).map(([n, z]) => `${low(n)}, z ${z}`).join("; ")}.` : ""}`; } }
  return [...by].slice(0, 8).map(([n, ps]) => `- ${n}${ps.length > 1 ? `, ${ps.length} of them` : ""}: ${ps.slice(0, 4).map(one).join("; ")}${ps.length > 4 ? "; and so on" : ""}`).join("\n") + feet;
}
/** Long pieces a fault is about that stand at a slant. Turned by an angle they miss what they should meet; drawn from one end to the other they can't. */
export function slanted(prog: string, l: Fault[]): string {
  let all: Placed[]; try { all = draw(prog).pieces; } catch { return ""; } const says = l.map((f) => f.says.toLowerCase()).join(" "), names = new Set<string>(); let thick = 0;
  for (const p of all) { const n = p.name.toLowerCase(); if (names.has(n) || (!l.some((f) => f.line === p.line) && !new RegExp(`\\b${n.replace(/[^a-z0-9 ]/g, ".")}(?:e?s)?\\b`).test(says))) continue; const { lo, hi } = spread(p.s), size = hi.map((v, k) => v - lo[k]), long = size.indexOf(Math.max(...size)), wide = Math.max(...size.filter((_, k) => k !== long)), way = turned(euler(p.turn), [0, 1, 2].map((k) => Number(k === long)) as Vec); if (size[long] < 4 * wide || Math.max(...way.map(Math.abs)) > 0.996) continue; names.add(n); thick ||= Math.round(wide) || 1; }
  const [a, ...more] = [...names]; return a ? `\n\nThe ${a}${more.length ? ` and the ${more[0]} stand` : " stands"} at a slant. The surest way to draw something like that is from one end to the other, with each end where it has to meet something:\nhull() { translate([x1, y1, z1]) sphere(d = ${thick}); translate([x2, y2, z2]) sphere(d = ${thick}); }` : "";
}
/** The bench's words, made fit for whoever has to change the drawing. A loose piece may be on the middle line, with what should hold it on either side. The way to one of those takes it off the middle, and a small slip becomes a big one: a swing's bar went 849 mm back to meet a leg that leaned the wrong way. So it stays, and the others come in to it. */
export function kept(prog: string, f: Fault): Fault {
  /* What it was worked out for is one line of the drawing. */ if (/\bwas only worked out to carry\b/.test(f.says)) { const l = prog.split("\n"), i = l.findIndex((x) => /^\s*holds\s*\(/.test(x)), on = i < 0 ? "the piece they're on" : /"([^"]+)"\s*\)\s*;/.exec(l[i])?.[1] ?? "the piece they're on", line = `holds(100, "a person", "${on}");`; return { ...f, ...(i < 0 ? {} : { line: i + 1 }), says: `${f.says} ${i < 0 ? `That's a line after the sizes: ${line}` : `That's this line: ${line}`}` }; }
  /* Cut away altogether. Without the two sizes a model wrote the same line again. */ const gone = /^Nothing is left of the (.+?): what's cut out/.exec(f.says); if (gone) { let p: Placed | undefined; try { p = draw(prog).pieces.find((q) => q.line === f.line && low(q.name) === gone[1]); } catch { /* Said elsewhere. */ } const s = p?.s; if (!p || s?.k !== "cut" || s.of.length < 2) return f; const [own, ...cuts] = s.of.map((x) => spread(put({ ...s, k: "join", of: [x] }, p.at, p.turn))), size = (b: { lo: Vec; hi: Vec }) => [1, 0, 2].map((i) => Math.round(b.hi[i] - b.lo[i])).join(" × "), all = cuts.find((c) => c.lo.every((v, i) => v <= own.lo[i] + 0.5) && c.hi.every((v, i) => v >= own.hi[i] - 0.5)); return { ...f, says: `Nothing is left of the ${gone[1]}. It's ${size(own)} mm along x, y and z before anything is cut out of it, and ${all ? `one thing that's cut out of it is ${size(all)} mm, so all of it goes. Make the ${gone[1]} reach past that, so some of it is left round the hole, or make the hole smaller` : `the ${cuts.length} things that are cut out of it take all of that between them. Make it bigger, or cut less away`}.` }; }
  /* Several, on either side of what they should meet: one move can't suit them all. */ const many = /^(\d+) of the (.+?) touch nothing\. The first is about ([\d.]+) mm from the nearest piece, the ([^.]+)\./.exec(f.says); if (many && f.move) { const k = [0, 1].find((i) => Math.abs(f.move![i]) > 0.98 * Math.hypot(...f.move!)); let l: Placed[] = []; try { l = draw(prog).pieces; } catch { /* Said elsewhere. */ } const i = k ? 0 : 1, sign = k ? -1 : 1, target = l.filter((p) => low(p.name) === many[4]).map((p) => p.at[i] * sign), mid = target.length ? (Math.min(...target) + Math.max(...target)) / 2 : 0, at = l.filter((p) => p.line === f.line).map((p) => p.at[i] * sign - mid), less = at.filter((v) => v < -2).length, more = at.filter((v) => v > 2).length; if (k !== undefined && less && more && Math.abs(less - more) < 2) { const { move: _, ...rest } = f; return { ...rest, says: `${many[1]} of the ${many[2]} touch nothing: some are ${k ? "in front of" : "to the left of"} the ${many[4]} and some ${k ? "behind it" : "to the right of it"}, each about ${many[3]} mm away. Bring each one in to meet it.` }; } }
  const to = / [\d.]+ mm further (?:to the \w+(?: \w+)?|[a-z]+) it would meet the ([^.]+)\./.exec(f.says), own = /^The (.+?)(?:, with .+? on it,)? touches nothing: it's about ([\d.]+) mm from the nearest piece, the ([^.]+)\./.exec(f.says); if (own && own[1] === own[3]) { const { move: _, ...rest } = f; return { ...rest, says: `Nothing joins the ${own[1]} here to the other ${own[1]}, ${own[2]} mm away. Don't move it: something has to reach from one to the other.` }; }
  const k = f.move && [0, 1].find((i) => Math.abs(f.move![i]) > 0.98 * Math.hypot(...f.move!)); if (!to || k === undefined || !/^The /.test(f.says)) return f;
  let l: Placed[]; try { l = draw(prog).pieces; } catch { return f; } const side = (p: Placed) => { const { lo, hi } = boxOf(p), i = k ? 0 : 1; return { mid: (lo[i] + hi[i]) / 2, lo: lo[i], hi: hi[i] }; }, whole = Math.max(...l.map((p) => side(p).hi)) - Math.min(...l.map((p) => side(p).lo)), its = l.filter((p) => p.line === f.line), others = l.filter((p) => low(p.name) === to[1] && p.line !== f.line).map((p) => side(p).mid);
  if (its.length !== 1 || Math.abs(side(its[0]).mid) > 0.02 * whole || !others.some((m) => m > 0.05 * whole) || !others.some((m) => m < -0.05 * whole)) return f; const { move: _, ...rest } = f, z = its[0].at[2], sloped = l.flatMap((p) => { const two = low(p.name) === to[1] && p.line !== f.line ? tips(p) : null; return two ? [two.sort((a, b) => Math.abs(a[2] - z) - Math.abs(b[2] - z))] : []; }), /* They meet, but at the other end: a frame drawn upside down. The model never sees that by itself. */ over = sloped.length > 1 && sloped.every(([a, b]) => Math.abs(b[k ? 1 : 0]) < 0.3 * Math.abs(a[k ? 1 : 0])) ? sloped[0] : null;
  return { ...rest, says: `${f.says.replace(to[0], "").replace(" All of it has to move together.", "")} It's on the middle line, with a ${to[1]} on either side of it. So leave it where it is, and bring those in to meet it.${over ? ` They're the wrong way up: they come together at z ${over[1][2]} and stand apart at z ${over[0][2]}. Swap that, so that they stand apart at z ${over[1][2]} and come together at z ${over[0][2]}, where the ${/^The (.+?),? (?:touch|with)/.exec(f.says)?.[1] ?? its[0].name} is.` : ""}` };
}
/** What's said to whoever has to mend it: the real faults, put so that they can be cured. A size that nothing uses can wait until nothing else is wrong: told both, a model mended only that. And a piece that's there but loose isn't one nobody has drawn. */
export function heard(prog: string, s: Seen): Fault[] { let names = new Set<string>(); try { names = new Set(draw(prog).pieces.map((p) => p.name.toLowerCase())); } catch { /* It says so itself. */ } const real = s.faults.filter((f) => { const m = /^Nothing is called "([^"]+)"/.exec(f.says); return !m || !names.has(m[1].toLowerCase()); }), l = real.length ? real : s.faults; return [...l, ...(s.odd ?? []).filter((f) => !l.length || !/^Nothing in the drawing uses/.test(f.says))].map((f) => kept(prog, f)); }
const askMend = (prog: string, l: Fault[], wish = "") => `${wish ? `They asked for this: "${wish}". Keep that, and what you changed for it.\n` : ""}I built that. This is what's wrong:\n${told(prog, l)}${((t) => (t && `\n\nWhere those are now, in mm, a long one by the middle of its two ends:\n${t}`))(whereabouts(prog, l))}${slanted(prog, l)}\n\nYour program with its line numbers:\n${numbered(prog)}\n\n${HOW}`;
const askChange = (prog: string, words: string, about?: { name: string; line?: number }) => `They've seen it, and now they say: "${words}"${about ? `\nThey're pointing at the ${about.name}${about.line ? `, line ${about.line}` : ""}.` : ""}\nChange the drawing to suit. Leave alone what they didn't mention, and let every piece still touch the one that holds it.\n\nYour program with its line numbers:\n${numbered(prog)}\n\n${HOW.slice(HOW.indexOf("Reply"))}`;
/** After an answer that cured nothing: what came of it, and another way please. */
const askOther = (tried: string, l: Fault[]) => `With those changes this is what's wrong:\n${told(tried, l)}\n\nLeave them out. Start from the numbered program above and put it right another way. ${HOW.slice(HOW.indexOf("Reply"))}`;
const askAgain = (l: Fault[]) => `An earlier drawing of this couldn't be put right:\n${l.slice(0, 5).map((f) => `- ${f.says}`).join("\n")}\nDraw it again from the start, in a simpler way, with every piece touching the one that holds it.`;
const WHERE: Record<string, string> = { desk: "stands on a table", floor: "stands on the floor", wall: "is fixed to a wall", hung: "hangs", hand: "is held in the hand", body: "is worn", outside: "stands outside", water: "is used in water" };
const far = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} m` : v >= 30 ? `${Math.max(1, Math.round(v / 10))} cm` : `${Math.round(v)} mm`), text = (t: string): Bit => ({ type: "text", text: t }), image = (url: string): Bit => ({ type: "image_url", image_url: { url } });
/** Never "what's wrong with this picture": it finds something wrong with nearly everything, and spoils good drawings. */
const askWhatsThis = (pic: string, at: Seen): Turn[] => [{ role: "user", content: [image(pic), text(`This is a drawing of something people make. ${at.size ? `It's ${far(at.size[2])} high, ${far(at.size[1])} wide and ${far(at.size[0])} deep, and it ${WHERE[at.where ?? ""] ?? "is used somewhere"}. ` : ""}What is it? Answer with its everyday name only, one to four words.`)] }];
const askSame = (w: Wanted, said: string): Turn[] => [{ role: "user", content: `Somebody saw a drawing of a ${w.thing}${w.works ? ` (${w.works.replace(/\.+$/, "")})` : ""} and called it "${said}". Did they recognise it: is that the same thing, or just a broader or narrower name for it? Answer yes or no.` }];
/** Two names side by side: the one it was taken for, and what it should be. */
const askBetween = (pic: string, a: string, z: string): Turn[] => [{ role: "user", content: [image(pic), text(`This is a drawing of one of these:\n1. ${a}\n2. ${z}\nWhich is it? Answer 1 or 2.`)] }];
const askPlainer = (pic: string, prog: string, w: Wanted, said: string): Bit[] => [image(pic), text(`This is a picture of what your program draws, seen from the front, a little to the right and above. Somebody who saw only this picture took it for a ${said}. What gives a ${w.thing} away at a glance, and why can't they see it here? Say that in one short sentence on a line that starts with WRONG: and then change the shape, the size or the place of what matters so it's plain. Keep what's right.\n\nYour program with its line numbers:\n${numbered(prog)}\n\n${HOW}`)];
const askWhichOf = (a: string, z: string, w: Wanted): Turn[] => [{ role: "user", content: [text("Picture 1:"), image(a), text("Picture 2:"), image(z), text(`Which picture looks more like a real ${w.thing}? Answer 1 or 2.`)] }];
const FILLER = new Set("a an the of for with and to in on from small large mini simple homemade home made wooden metal plastic toy model kit set style type vintage modern classic decorative handmade diy".split(" ")), bare = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((x) => x && !FILLER.has(x)).map((x) => x.replace(/(?<=[a-z]{3})(ies|es|s)$/, (m) => (m === "ies" ? "y" : "")));
/** Whether what somebody called it is a name for it, by its words alone. */
export const knows = (said: string, w: Wanted): boolean => { const a = bare(said); return !!a.length && [w.thing, ...(w.also ?? [])].some((n) => { const z = bare(n), end = a.at(-1) === z.at(-1); return !!z.length && (z.every((x) => a.includes(x)) || (end && (a.every((x) => z.includes(x)) || z.at(-1)!.length > 2)) || a.join("") === z.join("")); }); };

// ---- drawing it, putting it right, and looking at it ----
const boxOf = (p: Placed) => spread(put(p.s, p.at, p.turn)), space = (a: { lo: Vec; hi: Vec }) => a.hi.reduce((v, h, k) => v * Math.max(0, h - a.lo[k]), 1);
/** One piece as it's written: from its line to the end of what's drawn there. */
const piecesText = (prog: string, line = 1): string => { const t = prog.split("\n").slice(line - 1).join("\n").replace(/\/\/[^\n]*/g, ""); let deep = 0; for (let i = 0; i < t.length; i++) { if ("([{".includes(t[i])) deep++; else if (")]}".includes(t[i])) deep--; if (!deep && (t[i] === ";" || t[i] === "}")) return t.slice(0, i + 1); } return t; };
/** The drawing with a loose piece moved by as much as the bench says it's out. Only a short way, and only when that line draws that piece and nothing else: a handle that would have to cross the whole door is somebody's to think about. When whoever drew it has had its goes and it's still loose, `any` moves it however far it is, and all of its kind with it when they only have to go up or down. */
export function shifted(prog: string, f: Fault, size?: Vec, any = false): string | null {
  const far = f.move && Math.hypot(...f.move), gap = Number(/\babout ([\d.]+) mm from the nearest/.exec(f.says)?.[1]); if (!f.line || !f.move || !far || !(far <= 2 * gap + 1) || (!any && size && far > 0.15 * Math.max(...size))) return null;
  if (any && (/^\d+ of the /.test(f.says) ? Math.abs(f.move[2]) > 0.98 * far : /^The /.test(f.says))) { const l = prog.split("\n"), at = l[f.line - 1] ?? "", bare = at.replace(/\/\/.*$/, ""), one = bare.match(/\bpiece\s*\(/g)?.length === 1; if (one) { l[f.line - 1] = at.replace(/\bpiece\s*\(/, (m) => `translate([${f.move!.join(", ")}]) ${m}`); return l.join("\n"); } }
  if (!/^The /.test(f.says)) return null;
  let at = 0, deep = 0, line = 1, from = 1; for (let i = 0; i <= prog.length; i++) {
    const c = prog[i]; if (c === "/" && prog[i + 1] === "/") { while (i + 1 < prog.length && prog[i + 1] !== "\n") i++; continue; } if (c === '"') { for (i++; i < prog.length && prog[i] !== '"'; i++) if (prog[i] === "\\") i++; continue; } if (c === "\n") line++;
    if (c !== undefined && "([{".includes(c)) deep++; else if (c !== undefined && ")]}".includes(c)) deep--; if (deep || (c !== ";" && c !== "}" && i < prog.length)) continue;
    const whole = prog.slice(at, i + 1), lead = /^(?:\s|\/\/[^\n]*(?:\n|$))*/.exec(whole)![0], said = whole.slice(lead.length); from = prog.slice(0, at + lead.length).split("\n").length;
    if (from <= f.line && f.line <= line) return (said.replace(/\/\/[^\n]*/g, "").match(/\bpiece\s*\(/g)?.length ?? 0) === 1 && !/^(?:module|function|place|holds)\b/.test(said) ? `${prog.slice(0, at + lead.length)}translate([${f.move.join(", ")}]) ${prog.slice(at + lead.length)}` : null; at = i + 1;
  } return null;
}
/** The same, and what rested on that piece comes along: a lid's vent goes where the lid goes. Null when it can't be done, or leaves no less wrong. */
export function brought(prog: string, f: Fault, at: Seen, build: (prog: string) => Seen, any = false): { prog: string; at: Seen } | null {
  let next = shifted(prog, f, at.size, any), now = next && build(next); const had = new Set(at.faults.map((x) => x.says.split(":")[0])); for (let n = 0; n < 4 && next && now && bad(now) >= bad(at); n++) { const left = now.faults.find((x) => /^The .+? touches nothing/.test(x.says) && x.line !== f.line && !had.has(x.says.split(":")[0])), more = left && shifted(next, { ...left, says: f.says, move: f.move }, at.size, any); if (!more) break; next = more; now = build(more); } return next && now && bad(now) < bad(at) ? { prog: next, at: now } : null;
}
/** What nobody can have meant, though it builds: a size that nothing uses, one piece drawn twice in the same place, and a box that stands with its corner on the middle line while all the rest is centred on it. Headphones came out as a helmet, and the width of the headband was used nowhere; a robot's body stood beside its own head. Of the library's first 66 drawings four have one of these. */
export function oddIn(prog: string): Fault[] {
  const bare = prog.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""'), out: Fault[] = []; let l: ReturnType<typeof draw>["pieces"] = [];
  prog.split("\n").forEach((line, i) => { const m = /^\s*([A-Za-z_]\w*)\s*=\s*[^=;][^;]*;\s*(?:\/\/\s*(.*))?$/.exec(line); if (m && m[2] && (bare.match(new RegExp(`\\b${m[1]}\\b`, "g"))?.length ?? 0) < 2) out.push({ says: `Nothing in the drawing uses "${m[1]}", ${m[2].trim().replace(/\.$/, "")}. Use it in the piece it's about.`, line: i + 1 }); });
  try { l = draw(prog).pieces; } catch { return out; } const at = l.map((p) => ({ p, ...boxOf(p) })), told = new Set<string>();
  at.forEach((a, i) => { for (const b of at.slice(0, i)) { if (a.p.name !== b.p.name || a.p.line === b.p.line || told.has(a.p.name) || /* A pair of bars that cross. */ a.p.turn.some((v, k) => Math.abs(((v - b.p.turn[k]) % 180) + 0) > 5)) continue; const both = space({ lo: a.lo.map((v, k) => Math.max(v, b.lo[k])) as Vec, hi: a.hi.map((v, k) => Math.min(v, b.hi[k])) as Vec }); if (both > 0.2 * Math.min(space(a), space(b))) { told.add(a.p.name); out.push({ says: `The ${low(a.p.name)} is drawn twice, in line ${b.p.line} and here, partly in the same place. If that's one piece, draw it once. If it's two, move this one to where it belongs.`, line: a.p.line }); } } });
  /* A cube is drawn from its corner unless it says otherwise, and that's the slip that spoils most. `k` is 1 from side to side and 0 from front to back; the drawing's own y runs the other way from the bench's. */
  type Set_ = { p: Placed; lo: Vec; hi: Vec; w: Vec; n: number }; const sets = new Map<string, Set_>(); for (const a of at) { const key = `${a.p.line} ${a.p.name}`, was = sets.get(key), w = a.hi.map((v, k) => v - a.lo[k]) as Vec; if (!was) sets.set(key, { p: a.p, lo: [...a.lo], hi: [...a.hi], w, n: 1 }); else { was.n++; for (const k of [0, 1, 2]) { was.lo[k] = Math.min(was.lo[k], a.lo[k]); was.hi[k] = Math.max(was.hi[k], a.hi[k]); /* Turned or cut differently, so they aren't copies. */ if (Math.abs(was.w[k] - w[k]) > 0.5) was.w[k] = NaN; } } }
  /* All that one line draws counts as one: a pair of legs stands as evenly as a single post does. A slip shows as half the width of one, for one or for a pair. */ const l_ = [...sets.values()], whole = (k: number) => Math.max(...l_.map((a) => a.hi[k])) - Math.min(...l_.map((a) => a.lo[k])), faces = (a: Set_) => (a.hi[1] - a.lo[1] + a.hi[0] - a.lo[0]) * (a.hi[2] - a.lo[2] + 1), corner = (a: Set_) => { const text = piecesText(prog, a.p.line); return /\bcube\s*\(/.test(text) && !/center\s*=\s*true/.test(text.split(/\bcube\s*\(/)[1]); };
  const even = (a: Set_, k: number, W: number) => l_.some((b) => Math.max(Math.abs(b.lo[k] + a.hi[k]), Math.abs(b.hi[k] + a.lo[k])) < 0.03 * W), slip = (a: Set_, k: number) => { const m = (a.lo[k] + a.hi[k]) / 2, w = a.w[k]; return w > 0 && Math.abs(Math.abs(m) - w / 2) < 0.02 * w ? -m : 0; };
  const off = (a: Set_, k: number): number => { const W = whole(k), by = slip(a, k); if (!by || (a.n === 1 && a.w[k] < 0.15 * W) || even(a, k, W)) return 0; /* Another one drawn from its corner may be a slip too, so it says nothing about where the middle is. */ const rest = l_.filter((b) => b.p.name !== a.p.name && (!corner(b) || even(b, k, W))), sum = rest.reduce((s, b) => s + faces(b), 0); return rest.length < 2 || rest.reduce((s, b) => s + (even(b, k, W) ? faces(b) : 0), 0) < 0.95 * sum ? 0 : by; };
  for (const a of l_) { if (told.has(a.p.name) || !corner(a)) continue; const x = off(a, 1), y = -off(a, 0); /* One piece at the back is natural. A pair that's half its own depth too far back isn't. */ if (!x && !(y && a.n > 1)) continue; told.add(a.p.name); const r = (v: number) => Math.round(v * 10) / 10, side = x ? (x < 0 ? "the right" : "the left") : y < 0 ? "the back" : "the front"; out.push({ says: a.n > 1 ? `The ${low(a.p.name)}s stand ${r(Math.abs(x || y))} mm too far to ${side}, half as much as one of them is wide, while everything else is centred. A cube is drawn from its corner unless it says center = true.` : `The ${low(a.p.name)} starts at the middle line and sticks out to ${side}, while everything else is centred on it. A cube is drawn from its corner unless it says center = true.`, line: a.p.line, move: [r(x), r(y) + 0, 0] }); }
  return out;
}
/** What came of building a program. */
export type Seen = { faults: Fault[]; /** What builds but can't have been meant. It counts for less, and never stops anything. */ odd?: Fault[]; /** It couldn't be put together at all. */ broke?: boolean; /** Front to back, left to right, up, mm. */ size?: Vec; where?: string };
/** What the bench does with a program: it builds it, and takes a picture of it. */
export type Hands = { build(prog: string): Seen; /** As an address with the picture in it. */ picture?(prog: string): string | undefined };
export type Step = { says: string } | { /** One worth showing already. */ prog: string } | { did: [what: string, pick: string, because: string] };
export type Drew = { prog: string; /** What's still wrong with it. Nothing with one of these counts as finished. */ faults: Fault[]; broke?: boolean; /** What somebody who saw only the picture called it, and whether that's what it is. Neither when nobody looked. */ called?: string; /** "told": it called it something else, and picked the right name out of the two. */ seen?: boolean | "told"; /** How many times the model was asked. */ asked: number };
/** What keeps it from being one thing. Whether it stands and does its job is only looked at after that, so a drawing with none of these is further on, however much is said against it. */
const LOOSE = /\btouch(?:es)? nothing\b|\bin the same place\b|\bhidden inside\b|^Nothing is left of\b|\bin each other's way\b/, loose = (s: Seen) => s.faults.some((f) => LOOSE.test(f.says));
const MENDS = 4, /** How often an answer may cure nothing before a drawing is given up. */ SLIPS = 1, LOOKS = 2, low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)), /** How bad it is: nothing's worse than not going together at all. */ bad = (s: Seen) => (s.broke ? 1000 : 0) + (loose(s) ? 20 : 0) + s.faults.length + 0.1 * (s.odd?.length ?? 0), all = (s: Seen) => [...s.faults, ...(s.odd ?? [])];
/** Whether one drawing has more wrong with it than another. */
export const worse = (a: Seen, b: Seen): boolean => bad(a) > bad(b);
/** The first thing that's wrong, short enough for a line on the screen. */
/** What's wrong in a few words, for whoever is watching. They never see the program, so what's wrong in there is told by what it does. */
export const inShort = (f: Fault): string => { const idle = /^Nothing in the drawing uses "[^"]+", (.+)\. Use it in the piece/.exec(f.says); if (idle) return `changing ${idle[1].length > 60 ? "one of its sizes" : idle[1]} would change nothing`; if (/isn't a (?:material I know|side)\b|doesn't (?:name an edge|close)|is not defined|^expected |never ends|for ever|^(?:the program (?:is|takes) )?too (?:long|many)|too many|can't (?:bring in|be part of|slope)|goes after the shape|needs (?:a direction|a line|two or more)|at once, and that was left out/i.test(f.says)) return "something the bench can't read"; const t = low(f.says.split(/: |\. /)[0].replace(/[.:\s]+$/, "")); return t.length > 80 ? `${t.slice(0, 80).replace(/\s+\S*$/, "")}…` : t; };
type Go = { prog: string; at: Seen };
type Ask = (m: Turn[], most: number) => Promise<string>;
/** Puts right what the bench found. Each go has to leave less wrong than there was. `wish` is what they asked to have changed, so that putting it right doesn't undo it. */
async function* mended(at0: Go, talk: Turn[], write: Ask, hands: Hands, wish = ""): AsyncGenerator<Step, Go> {
  let now = at0, slips = 0, more: Turn[] = []; for (let go = 0; go < MENDS && all(now.at).length; go++) {
    yield { says: `Putting something right: ${inShort(all(now.at)[0])}` }; const said = await write([...talk, { role: "assistant", content: now.prog }, { role: "user", content: askMend(now.prog, heard(now.prog, now.at), wish) }, ...more], 2500), next = changed(now.prog, said);
    const at = next ? hands.build(next) : null; if (!next || !at || bad(at) >= bad(now.at)) { /* The model fumbled it. A piece that's only a little way out can go where the bench said. */ const put = now.at.faults.flatMap((f) => { const x = brought(now.prog, kept(now.prog, f), now.at, hands.build); return x ? [{ ...x, f }] : []; }).sort((a, b) => bad(a.at) - bad(b.at))[0]; if (!put && next && at && now.at.faults.length && slips++ < SLIPS) { more = [{ role: "assistant", content: said }, { role: "user", content: askOther(next, heard(next, at)) }]; continue; } if (!put) break; more = []; yield { did: ["Moved", `${/^The (.+?),? (?:touch|with)/.exec(put.f.says)?.[1] ?? "a piece"}, ${Math.round(Math.hypot(...put.f.move!))} mm`, "It touched nothing where it was drawn"] }; now = put; if (!put.at.broke) yield { prog: put.prog }; continue; }
    const cured = all(now.at).filter((f) => !all(at).some((q) => q.says === f.says)); if (cured.length) yield { did: ["Put right", inShort(cured[0]), cured.length > 1 ? `And ${cured.length - 1} more like it` : "The bench built it and found that"] }; more = []; now = { prog: next, at }; if (!at.broke) yield { prog: next };
  } return now;
}
/** Has the model draw it, puts right what the bench finds, and sees whether anybody would know what it is. Gives back the best it got, or null when it never drew anything. */
export async function* drawIt(ask: string, w: Wanted, pen: Pen, hands: Hands, signal?: AbortSignal): AsyncGenerator<Step, Drew | null> {
  const talk = askDrawing(ask, w), sum = { asked: 0, gone: false }; let best: Go | null = null;
  /** Once there's a drawing, a model that goes away only means it gets no better. */ const write: Ask = async (m, most) => { if (sum.gone) return ""; sum.asked++; try { const said = await pen.write(m, { most, signal }); signal?.throwIfAborted(); return said; } catch (x) { if (signal?.aborted || !best) throw x; sum.gone = true; return ""; } };
  yield { says: "Drawing it" }; let first: string | null = null; for (let go = 0, said = ""; go < 2 && !first; go++) { said = await write(go ? [...talk, { role: "assistant", content: said.slice(0, 400) || "(nothing)" }, { role: "user", content: "That isn't a program. Reply with the program only, starting with place(\"...\")." }] : talk, 3000); first = programIn(said); } if (!first) return null;
  const mend = (from: Go) => mended(from, talk, write, hands);
  yield { says: "Putting it together" }; best = { prog: first, at: hands.build(first) }; if (!best.at.broke) yield { prog: first }; best = yield* mend(best);
  /* What mending didn't cure, a fresh start often does: most first drawings are sound. It's told what went wrong, and it only counts if it leaves less wrong. */
  if (best.at.faults.length && !sum.gone) {
    yield { says: `Starting again, because ${inShort(best.at.faults[0])}` }; const again = programIn(await write([...talk.slice(0, -1), { role: "user", content: `${asking(ask, w)}\n\n${askAgain(best.at.faults)}` }], 3000)); signal?.throwIfAborted();
    if (again) { const other = yield* mend({ prog: again, at: hands.build(again) }); if (bad(other.at) < bad(best.at)) { best = other; if (!other.at.broke) yield { prog: other.prog }; yield { did: ["Started again", "a simpler drawing", "The first one couldn't be put right"] }; } }
  }
  /* It's still in bits, and it has been drawn twice. Better that each loose piece goes where the bench says, however far, than to hand over something in bits. Whoever looks at the picture then says whether it still looks right. */
  let put_ = false; for (let n = 0; n < 6 && !best.at.broke && loose(best.at); n++) { const now: Go = best, put = now.at.faults.flatMap((f) => { const x = brought(now.prog, kept(now.prog, f), now.at, hands.build, true); return x ? [{ ...x, f }] : []; }).sort((a, b) => bad(a.at) - bad(b.at))[0]; if (!put) break; put_ = true; best = { prog: put.prog, at: put.at }; yield { did: ["Moved", `${/^(?:The|\d+ of the) (.+?),? (?:touch|with)/.exec(put.f.says)?.[1] ?? "a piece"}, ${Math.round(Math.hypot(...put.f.move!))} mm`, "It touched nothing where it was drawn"] }; if (!put.at.broke) yield { prog: put.prog }; }
  /* Only now that it's in one piece can the bench say whether it stands and does its job. */ if (put_ && best.at.faults.length && !sum.gone) best = yield* mend(best);
  let called: string | undefined, seen: Drew["seen"]; const end = (): Drew => ({ prog: best!.prog, faults: best!.at.faults, ...(best!.at.broke ? { broke: true } : {}), ...(called ? { called, seen: seen ?? false } : {}), asked: sum.asked }), pic = (prog: string) => (pen.sees && !sum.gone ? hands.picture?.(prog) : undefined);
  /** What it is, to somebody who hasn't been told. If they say something else, it still counts when they pick its name out of the two, whichever comes first. */ const guess = async (p: string, at: Seen): Promise<[string, Drew["seen"]]> => {
    const said = (await write(askWhatsThis(p, at), 20)).trim().split("\n")[0].replace(/^[\s"'*]+|[\s"'*.]+$/g, "").slice(0, 60); if (!said) return ["", false]; if (knows(said, w) || /^\W*yes/i.test(await write(askSame(w, said), 3))) return [low(said), true];
    return [low(said), (await write(askBetween(p, said, w.thing), 3)).includes("2") && (await write(askBetween(p, w.thing, said), 3)).includes("1") ? "told" : false];
  };
  /* Something that's still in bits isn't worth looking at. */ if (best.at.broke || best.at.faults.length) return end(); let shot = pic(best.prog); if (!shot) return end(); yield { says: "Looking at it" }; const [a, ok] = await guess(shot, best.at); if (!a) return end(); [called, seen] = [a, ok];
  yield { says: `Looking at it: somebody would call this ${an(ok === "told" ? w.thing : a)}` };
  for (let go = 0; go < LOOKS && !seen && !sum.gone; go++) {
    yield { says: `Somebody would take it for ${an(called!)}, so it's being made plainer` }; const said = await write([{ role: "system", content: DRAW }, { role: "user", content: asking(ask, w) }, { role: "assistant", content: best.prog }, { role: "user", content: askPlainer(shot, best.prog, w, called!) }], 2500); signal?.throwIfAborted();
    const next = changed(best.prog, said.replace(/^\W*WRONG:.*$/gim, "")); if (!next) break; let now: { prog: string; at: Seen } = { prog: next, at: hands.build(next) }; if (!now.at.broke) now = yield* mend(now); if (now.at.broke || now.at.faults.length > best.at.faults.length) break;
    const two = pic(now.prog); if (!two) break; const [c, yes] = await guess(two, now.at); if (sum.gone) break;
    /* One that still isn't recognised has to look more like it than the last one did, whichever of the two is shown first. */ if (!yes && !((await write(askWhichOf(shot, two, w), 3)).includes("2") && (await write(askWhichOf(two, shot, w), 3)).includes("1"))) break; best = now; shot = two; [called, seen] = [c, yes]; yield { prog: now.prog }; if (yes) yield { says: `Looking at it: somebody would call this ${an(yes === "told" ? w.thing : c)}` };
  }
  return end();
}
/** What somebody wants changed in a drawing that's there already, in their own words. Null when the model changed nothing. Whoever asked decides whether it left too much wrong. */
export async function* changeIt(ask: string, w: Wanted, from: string, words: string, about: { name: string; line?: number } | undefined, pen: Pen, hands: Hands, signal?: AbortSignal): AsyncGenerator<Step, Drew | null> {
  const talk = askDrawing(ask, w); let asked = 0; const write: Ask = async (m, most) => { asked++; const said = await pen.write(m, { most, signal }); signal?.throwIfAborted(); return said; };
  yield { says: "Changing the drawing" }; const next = changed(from, await write([...talk, { role: "assistant", content: from }, { role: "user", content: askChange(from, words, about) }], 2500)); if (!next) return null;
  const now = yield* mended({ prog: next, at: hands.build(next) }, talk, write, hands, words); return { prog: now.prog, faults: now.at.faults, ...(now.at.broke ? { broke: true } : {}), asked };
}
const an = (t: string) => (/^(an?|the|some|two|three) /i.test(t) || /[^s]s$/.test(t) ? t : `${/^[aeiou]/i.test(t) ? "an" : "a"} ${t}`);
