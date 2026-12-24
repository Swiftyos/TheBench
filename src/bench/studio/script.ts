// For a very capable model with a shell of its own: how to write a design as a Python script. The script runs over there, with python/bench.py, and what comes here is a drawing like any other. Nothing in the Bench runs Python.
import type { Said, Tool } from "../tools/tool";

/** One short script that shows most of it. tests/benchPython.test.ts runs it. */
export const SCRIPT = `d = b.Design("pen tray", "a tray for my pens with a lid", place="desk")
long = d.size("long", 200, "how long it is", low=150, high=300)
deep = d.size("deep", 80, "how deep it is from front to back", low=60, high=140)
high = d.size("high", 40, "how high the tray is", low=25, high=70)
wall = d.size("wall", 3, "how thick the walls are", low=2, high=6)

def section(t):                     # the tray is widest at its rim, on a curve
    k = 0.82 + 0.18 * b.sin(90 * t)
    return b.rect(long * k, deep * k).fillet(14).translate(0, 0, high * t)

d.part("tray", "printed plastic", b.skin(section, n=16).shell(wall, open="top"), colour="#4f7d8c")
with d.hinge(at=(0, deep / 2, high), axis=(-1, 0, 0), by=100):
    lid = b.rect(long, deep).fillet(14).extrude(wall).translate(0, 0, high)
    d.part("lid", "printed plastic", lid + b.sphere(d=14).translate(0, -deep / 2 + 16, high + wall + 4), colour="#e8dcc0")
d.load(2, "a book", "lid")

made = d.build()
print(made)
if made:
    d.look("tray.png")
    print(d.optimise(vary={"wall": (2, 5)}, goals={"kg": "less"}, keep=["tall >= 30"]))`;

const guide = (at?: string) => `Write the design as a Python script and run it in your own shell. ${at ? `The file it uses is ${at}.` : `The file it uses is bench.py. It's beside bench-mcp.mjs, and in the python folder of the Bench's code. This Bench can't tell where that is on this computer, so look for it, or ask the person.`} It needs Python 3.9 and nothing else. The Bench never sees or runs any Python: the file turns the script into a drawing, starts the Bench's tools on this computer and hands it over. What comes out is a design like any other, with sliders, checks, studies and files, and its id works with every other tool here. The script itself can do whatever your shell lets it, and nothing here holds it in, so keep to the design.

Use a script when the exact shape matters: a surface from a formula, a wing, a skin over many sections, parts that have to fit each other, or a shape you want to work out. For something made of boards, bars and boxes, draw_design is quicker. For a kind of thing the Bench already knows, start_design is quicker still, and does more of the sums.

Start with:
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, ${JSON.stringify(at ? at.replace(/[\\/][^\\/]*$/, "") : "the folder bench.py is in")})
import bench as b

An example:
${SCRIPT}

Millimetres, degrees and kilograms. z is up, the ground is z = 0, the front looks towards -y and x runs from left to right. A shape stands on z = 0 with its middle on the z line. box and cylinder take center=True to put their middle at 0, 0, 0.

Sizes: d.size(name, value, what it is, low=, high=) gives a live number. Sums on it stay formulas, so the slider and the search still move everything that hangs on it. Give low and high: a search stays between them. Only the first 14 can be turned. Use b.sin, b.cos (in degrees), b.sqrt, b.min, b.max, b.floor and b.when(test, this, that). Python's own math, if and min fix the size there and then, and build() names the line where that happened. d.let(name, value) names something you worked out.
Solids: b.box(x, y, z), b.cylinder(h, d=), b.cone(h, bottom=, top=), b.sphere(d=), b.polyhedron(points, faces), b.hull(...).
Flat shapes: b.rect(x, y), b.circle(d=), b.polygon(points), b.smooth(points) through the points, b.spline(points) near them, b.aerofoil("2412", chord), b.slot(l, d), b.text(words, size). Then .extrude(h, twist=, scale=, draft=), .revolve(angle), .offset(r).
Surfaces: b.skin(f) where f(t) gives a flat shape turned and moved into its place, for t from 0 to 1; or b.skin([outline, outline, ...]). b.loft(outlines, heights). b.surface(f, x=(0, 100), y=(0, 100), thick=3) for z = f(x, y), or floor=0 to fill it in. b.tube(points, d, wall=) and b.sweep(outline, points, smooth=True) along a line in space. b.curve(f, start, stop, n), b.through(points) and b.near(points) give points for any of these. Functions made of plain sums and b.sin go into the drawing as a formula, which is short. Others go in point by point.
Every shape: .translate(x, y, z), .rotate(x, y, z), .scale, .mirror, + to join, - to cut, & for what they share. .fillet(r, "top"), .chamfer(c, "bottom front"), .shell(wall, open="top"), .hole(d or "M4", at=[(x, y)], side="front", deep=), .cut(flat shape, deep, side), .boss(flat shape, h, side). .row(n, step), .ring(n, r), .grid(nx, ny, dx, dy), .mirrored(1, 0, 0) for copies.
Parts: d.part(name, material, shape, colour="#rrggbb"), one for each thing somebody makes or buys. Parts have to touch, and mustn't run through each other. with d.hinge(at, axis, by), d.slide(way, by) or d.spin(at, axis): the parts inside it move. Draw them shut. A hinge turns the way the fingers of your right hand curl when your thumb points along the axis: (-1, 0, 0) lifts a lid that's hinged along its back. d.load(kg, what, part) is weight it has to hold.
Then: d.build() says what's wrong, each with its line of your script. Put that right and run it again: the same name and words go on with the same design. d.check(), d.study(which), d.simulate(), d.fixes(), d.look("a.png", side="front", open=0.5, part=). Look at the picture before you say it's right. found = d.optimise(vary, goals, keep, seconds=) and d.take(found.versions[0]). d.files(folder). d.program() is the drawing itself. b.tools() lists every tool, and b.call(name, ...) uses any of them.

The drawing may be ${(24000).toLocaleString("en-GB")} characters long, because a link to a design holds all of it. d.build() says which lines take the most.`;

/** `python` finds out where bench.py is, when this Bench can tell. */
export const scriptTool = (python: () => Promise<string | undefined>): Tool => ({ name: "script_design", title: "Design with a Python script", reads: true, input: { type: "object", properties: {}, additionalProperties: false },
  description: "For a very capable model that can run programs in a shell of its own. Says how to write a design as a Python script with exact shapes: smooth outlines, aerofoils, skins over sections, surfaces from a formula, tubes in space, live sizes, joints and loads. It only tells you how, and runs nothing.",
  run: async (): Promise<Said> => { const at = await python(); return { say: guide(at), data: { ...(at ? { file: at } : {}), example: SCRIPT } }; } });
