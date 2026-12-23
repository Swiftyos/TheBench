// Writes a FreeCAD script that rebuilds every printed piece from the same shape operations and saves true STEP files:
// real cylinders and flat faces, not triangles. FreeCAD is free; the script needs nothing else.
import type { Tree } from "./shape";

const HEAD = `# Makes STEP files of every printed piece. Made with Protoran Bench.
#
# 1. Install FreeCAD (free, freecad.org).
# 2. Open this file in FreeCAD and press the green play button.
#    Or, in Terminal: /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd make-step.py
#
# The STEP files land next to this script. Units are mm.
import json, os
import FreeCAD as App
import Part

V = App.Vector
AXIS = {"x": V(1, 0, 0), "y": V(0, 1, 0), "z": V(0, 0, 1)}


def ring(points):
    return Part.makePolygon([V(*p) for p in points] + [V(*points[0])])


def rounded(w, h, r, x, y, z):
    """Rectangle with true arc corners."""
    a, b, k = w / 2, h / 2, r * (1 - 2 ** -0.5)
    p = lambda i, j: V(x + i, y + j, z)
    edges = []
    for (p1, p2), arc in [
        ((p(-a + r, -b), p(a - r, -b)), (p(a - r, -b), p(a - k, -b + k), p(a, -b + r))),
        ((p(a, -b + r), p(a, b - r)), (p(a, b - r), p(a - k, b - k), p(a - r, b))),
        ((p(a - r, b), p(-a + r, b)), (p(-a + r, b), p(-a + k, b - k), p(-a, b - r))),
        ((p(-a, b - r), p(-a, -b + r)), (p(-a, -b + r), p(-a + k, -b + k), p(-a + r, -b))),
    ]:
        if p1.distanceToPoint(p2) > 1e-6:
            edges.append(Part.LineSegment(p1, p2).toShape())
        edges.append(Part.Arc(*arc).toShape())
    return Part.Wire(edges)


def make(o):
    k = o["k"]
    if k == "slab":
        return Part.Face(rounded(o["w"], o["h"], o["r"], *o["at"])).extrude(V(0, -o["lean"] * o["d"], o["d"]))
    if k == "box":
        (w, h, d), (x, y, z) = o["size"], o["at"]
        return Part.makeBox(w, h, d, V(x - w / 2, y - h / 2, z - d / 2))
    if k == "rod":
        at, way = V(*o["at"]), AXIS[o["axis"]]
        return Part.makeCylinder(o["r"], o["len"], at, way) if o["r"] == o["r2"] else Part.makeCone(o["r"], o["r2"], o["len"], at, way)
    if k == "ball":
        return Part.makeSphere(o["r"], V(*o["at"]))
    if k == "wedge":
        sides = [ring([(q["x"] + a * q["w"] / 2, q["y"] + b * q["h"] / 2, q["z"]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) for q in (o["from"], o["to"])]
        return Part.makeLoft(sides, True, True)
    if k == "ink":
        wires = [ring([(x, y, o["z"]) for x, y in r]) for r in o["rings"]]
        return Part.makeFace(wires, "Part::FaceMakerBullseye").extrude(V(0, 0, o["d"]))
    raise ValueError(k)


def fuse(ops):
    shapes = [make(o) for o in ops]
    return shapes[0].fuse(shapes[1:]) if len(shapes) > 1 else shapes[0]


def build(t):
    base = make(t["base"])
    out = base.cut(make(t["hollow"])) if t.get("hollow") else base
    if t["grown"]:
        out = out.fuse(fuse(t["grown"]).common(base))
    if t["also"]:
        out = out.fuse(fuse(t["also"]))
    for o in t["cuts"]:
        out = out.cut(make(o))
    return out.removeSplitter()

`;
const TAIL = `
here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
for piece in PIECES:
    shape = build(piece)
    path = os.path.join(here, piece["name"] + ".step")
    shape.exportStep(path)
    print("%s: %s, %.1f mm3, %d solid" % (piece["name"], "ok" if shape.isValid() else "BROKEN", shape.Volume, len(shape.Solids)))
`;
/** The corner radius is settled here, so the script needs no rules of its own. */
export function stepScript(trees: Tree[], corner: (w: number, h: number, r: number) => number): string {
  const tidy = (_: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1e5) / 1e5 : v);
  const settled = trees.map((t) => JSON.parse(JSON.stringify(t, (k, v) => (v && typeof v === "object" && v.k === "slab" ? { ...v, r: corner(v.w, v.h, v.r) } : tidy(k, v)))));
  return `${HEAD}\nPIECES = json.loads(r"""${JSON.stringify(settled)}""")\n${TAIL}`;
}
