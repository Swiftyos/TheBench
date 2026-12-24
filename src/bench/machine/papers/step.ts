// Writes a FreeCAD script that rebuilds every part from the shapes it was designed with and saves true STEP files: real cylinders,
// arcs and smooth curves, not triangles. FreeCAD is free and the script needs nothing else.
import type { Kernel, Shape } from "../../geometry";
import type { Vec } from "../../sim/engine";
import { saidOf, settled, shapeOf, type Solid, type V2 } from "../solid";
import type { Which } from "../edges";
import { named, shadow, trace } from "./outline";
import { angles } from "./made";
import { fileOf, prism, volumeOf } from "./part";
import { boxOf, corners, leaves, paths, type Leaf } from "./read";
import { shaped, solidOf, type Scene } from "./scene";

/** A piece of outline: straight, an arc through three points, a whole circle, or a smooth curve through many, open or closed. */
type Edge = ["line" | "arc" | "curve" | "loop", number[][]] | ["circle", number[][], number];
/** A round, a bevel or a hollow is made by FreeCAD's own tools, so it can still be changed there. `share` is how much of the solid our own modeller says it takes off or fills in, and `plain` is what that came to, in flat faces, for when FreeCAD can't do it. */
type Worked = { of: [Node]; share: number; plain?: Node; /** The most our own modeller could fit, if that was less than asked. */ fits?: number };
type Node = { at?: Vec; turn?: Vec; /** Stretched by this much along x, y and z before it's turned. Less than nought mirrors it. */ by?: Vec } & (({ k: "edge"; how: "round" | "bevel"; r: number; b: number; pick: Which[]; up: Vec } & Worked) | ({ k: "shell"; t: number; open: Vec[] } & Worked) | { k: "slab"; from: number; t: number; rings: Edge[][] } | { k: "rod"; r: number; r2: number; len: number } | { k: "ball"; r: number; squash?: Vec } | { k: "spin"; ring: Edge[] } | { k: "loft"; rings: (Edge[] | number[])[] } | { k: "pill"; a: Vec; b: Vec; ra: number; rb: number } | { k: "faces"; p: number[][]; f: number[][] } | { k: "tube"; pts: Vec[]; /** Radius of the bend at each corner, 0 for a mitre. */ bends: number[]; r: number; wall: number } | { k: "join" | "cut" | "both" | "bodies"; of: Node[]; main?: true });
const HEAD = `# Makes STEP files of every part made for this machine, and one of the whole machine. Made with Protoran Bench.
#
# 1. Install FreeCAD (free, freecad.org).
# 2. Open this file in FreeCAD and press the green play button.
#    Or, in Terminal: /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd make-step.py
#
# The STEP files land next to this script. Units are mm.
import json, math, os
import FreeCAD as App
import Part

V = App.Vector
SMOOTH = True
NOTES = []


def wire(ring, put, up):
    """Joins lines, arcs and curves into one closed outline."""
    out = []
    for e in ring:
        k, p = e[0], [put(*q) for q in e[1]]
        if k == "line":
            out.append(Part.makeLine(p[0], p[1]))
        elif k == "arc":
            out.append(Part.Arc(*p).toShape())
        elif k == "circle":
            out.append(Part.makeCircle(e[2], p[0], up))
        elif not SMOOTH:
            out += [Part.makeLine(a, b) for a, b in zip(p, p[1:] + (p[:1] if k == "loop" else []))]
        elif k == "loop":
            # In four, because a face that closes on itself upsets later cuts.
            c = Part.BSplineCurve()
            c.interpolate(Points=p, PeriodicFlag=True)
            at = [c.FirstParameter] + [c.parameter(p[len(p) * i // 4]) for i in (1, 2, 3)] + [c.LastParameter]
            out += [c.toShape(a, b) for a, b in zip(at, at[1:])]
        else:
            c = Part.BSplineCurve()
            c.interpolate(Points=p)
            out.append(c.toShape())
    return Part.Wire(out)


def pill(a, b, ra, rb):
    """Two balls and the smooth skin round them."""
    long = (b - a).Length
    if long <= abs(ra - rb) + 1e-9:
        return Part.makeSphere(max(ra, rb), a if ra >= rb else b)
    s = (ra - rb) / long
    c = math.sqrt(1 - s * s)
    p = lambda r, at, i, j: V(r * i, 0, at + r * j)
    half = lambda r, at, lo, hi: Part.Arc(*[p(r, at, math.cos(t), math.sin(t)) for t in (lo, (lo + hi) / 2, hi)]).toShape()
    t = math.asin(s)
    ends = [half(ra, 0, -math.pi / 2, t), Part.makeLine(p(ra, 0, c, s), p(rb, long, c, s)), half(rb, long, t, math.pi / 2), Part.makeLine(V(0, 0, long + rb), V(0, 0, -ra))]
    out = Part.Face(Part.Wire(ends)).revolve(V(0, 0, 0), V(0, 0, 1), 360)
    out = Part.Solid(out) if out.ShapeType != "Solid" else out
    out.Placement = App.Placement(a, App.Rotation(V(0, 0, 1), b - a))
    return out


def pipe(p, bends, r):
    """A round bar along a path, with true bends and mitred corners."""
    if len(p) == 2:
        return Part.makeCylinder(r, (p[1] - p[0]).Length, p[0], p[1] - p[0])
    out, at = [], p[0]
    for i, bend in enumerate(bends, 1):
        a, b = (p[i - 1] - p[i]).normalize(), (p[i + 1] - p[i]).normalize()
        half = (math.pi - a.getAngle(b)) / 2
        if bend:
            back, mid = bend * math.tan(half), (a + b).normalize()
            out += [Part.makeLine(at, p[i] + a * back), Part.Arc(p[i] + a * back, p[i] + mid * (bend / math.cos(half) - bend), p[i] + b * back).toShape()]
            at = p[i] + b * back
        else:
            out.append(Part.makeLine(at, p[i]))
            at = p[i]
    out.append(Part.makeLine(at, p[-1]))
    ring = Part.Wire(Part.makeCircle(r, p[0], p[1] - p[0]))
    return Part.Wire(out).makePipeShell([ring], True, False, 1)


def flat(p):
    """A face through points that ought to be in one plane. If they're a hair out, it's made of triangles."""
    try:
        return [Part.Face(Part.makePolygon(p + [p[0]]))]
    except Exception:
        return [Part.Face(Part.makePolygon([p[0], p[i], p[i + 1], p[0]])) for i in range(1, len(p) - 1)]


def clean(s):
    """One solid without the lines left over from joining it up."""
    t = s.removeSplitter()
    s = t if t.isValid() and abs(t.Volume - s.Volume) < 1e-3 * abs(s.Volume) + 0.01 else s
    return s.Solids[0] if s.ShapeType != "Solid" and len(s.Solids) == 1 else s


def ridges(body):
    """Every sharp edge of a solid: points along it, which way it runs there, its two faces and which way those look, and whether it sticks out."""
    out, inner = [], {e.hashCode() for f in body.Faces for w in f.Wires if not w.isSame(f.OuterWire) for e in w.Edges}
    for e in body.Edges:
        faces = body.ancestorsOfType(e, Part.Face)
        if len(faces) != 2 or e.Length < 1e-6:
            continue
        n = 5 if isinstance(e.Curve, Part.Line) else 49
        at = [e.FirstParameter + (e.LastParameter - e.FirstParameter) * i / (n - 1) for i in range(n)]
        p, way = [e.valueAt(t) for t in at], [e.tangentAt(t) for t in at]
        look = [[f.normalAt(*f.Surface.parameter(q)) for q in p] for f in faces]
        m = sorted(range(n), key=lambda i: look[0][i].dot(look[1][i]))[n // 2]
        # Under 35.5 degrees it's part of a smooth face.
        if look[0][m].dot(look[1][m]) < 0.814:
            over = p[m] + (look[0][m] - look[1][m]) * 0.01
            out.append({"e": e, "p": p, "way": way, "look": look, "f": [f.hashCode() for f in faces], "m": m, "out": not any(s.isInside(over, 1e-7, False) for s in body.Solids), "rim": e.hashCode() in inner})
    return out


def outermost(faces, d, size):
    """The faces that look this way and stand out furthest. Each comes as its name and pairs of a point and which way it looks there."""
    for least in (0.9, 0.6):
        far = {}
        for f, spots in faces:
            for p, n in spots:
                if n.dot(d) > least:
                    far[f] = max(far.get(f, -1e99), p.dot(d))
        if far:
            top = max(far.values()) - 0.02 - 2e-4 * size
            return least, top, {f for f, v in far.items() if v > top}
    return 2, 1e99, set()


def pick(body, rules):
    """The edges that answer to any of the rules, with whatever carries on smoothly from them."""
    b, out = ridges(body), []
    size = max(body.BoundBox.XLength, body.BoundBox.YLength, body.BoundBox.ZLength)
    faces = [(r["f"][k], list(zip(r["p"], r["look"][k]))) for r in b for k in (0, 1)]
    for w in rules:
        l = [r for r in b if "bend" not in w or r["out"] == (w["bend"] == "outside")]
        l = [r for r in l if "rim" not in w or (r["rim"] and r["out"]) == (w["rim"] == "holes")]
        l = [r for r in l if "along" not in w or any(abs(t.dot(V(*w["along"]))) > 0.985 for t in r["way"])]
        l = [r for r in l if "across" not in w or any(abs(t.dot(V(*w["across"]))) < 0.17 for t in r["way"])]
        if w.get("on"):
            top = [(V(*d), outermost(faces, V(*d), size)) for d in w["on"]]
            fits = lambda r, k, t: r["f"][k] in t[1][2] and any(n.dot(t[0]) > t[1][0] and p.dot(t[0]) > t[1][1] - 0.02 * size for p, n in zip(r["p"], r["look"][k]))
            had = l
            l = [r for r in had if all(fits(r, 0, t) or fits(r, 1, t) for t in top) and (len(top) < 2 or (fits(r, 0, top[0]) and fits(r, 1, top[1])) or (fits(r, 1, top[0]) and fits(r, 0, top[1])))]
            # Nothing flat looks that way: then it's the ridge itself.
            if not l and not any(t[1][2] for t in top):
                l = [r for r in had if all(min(p.dot(d) for p in r["p"]) > max(p.dot(d) for q in b for p in q["p"]) - 0.02 - 2e-4 * size for d, _ in top)]
        if "near" in w and l:
            spot = Part.Vertex(V(*w["near"]))
            l = [min(l, key=lambda r: r["e"].distToShape(spot)[0])]
        out += [r for r in l if r not in out]
    ends = lambda r: [] if (r["p"][0] - r["p"][-1]).Length < 1e-6 else [(r["p"][0], r["way"][0] * -1), (r["p"][-1], r["way"][-1])]
    for r in out:  # grows as it goes
        for at, on in ends(r):
            go = [q for q in b if q is not r and q["out"] == r["out"] and any((v - at).Length < 1e-5 and t.dot(on) < -0.814 for v, t in ends(q))]
            if len(go) == 1 and go[0] not in out:
                out.append(go[0])
    return out


def trimmed(body, o):
    """Rounds or bevels some of the edges of a solid."""
    body = clean(body)
    up = V(*o["up"])
    for k in [o.get("fits", o["r"]) / o["r"], 1, 0.97, 0.9, 0.8, 0.65, 0.5, 0.35]:  # as big as asked, or as big as fits
        try:
            l, s = pick(body, o["pick"]), body
            if o["how"] == "round":
                s = body.makeFillet(o["r"] * k, [r["e"] for r in l])
            elif o["r"] == o["b"]:
                s = body.makeChamfer(o["r"] * k, [r["e"] for r in l])
            else:
                # The first length goes on the face that looks most the way that was asked for.
                for flip in (False, True):
                    mids = [r["p"][r["m"]] for r in l if (r["look"][0][r["m"]].dot(up) < r["look"][1][r["m"]].dot(up)) == flip]
                    if mids:
                        s = s.makeChamfer(*[o[q] * k for q in ("br" if flip else "rb")], [min(s.Edges, key=lambda e: e.distToShape(Part.Vertex(p))[0]) for p in mids])
            if s.isValid() and s.Solids and 0.8 < (s.Volume / body.Volume - 1) / o["share"] < 1.2:
                return s
        except Exception:
            pass
    return None


def hollowed(body, o):
    """Hollows a solid out, open on some sides."""
    body = clean(body)
    try:
        faces = [(i, [(v.Point, f.normalAt(*f.Surface.parameter(v.Point))) for v in f.Vertexes]) for i, f in enumerate(body.Faces)]
        size = max(body.BoundBox.XLength, body.BoundBox.YLength, body.BoundBox.ZLength)
        open = {i for d in o["open"] for i in outermost(faces, V(*d), size)[2]}
        s = body.makeThickness([body.Faces[i] for i in sorted(open)], -o["t"], 1e-3) if open else body.cut(body.makeOffsetShape(-o["t"], 1e-3))
        if s.Volume < 0:
            s.reverse()
        if s.isValid() and s.Solids and abs((s.Volume / body.Volume - 1) / o["share"] - 1) < 0.06:
            return s
    except Exception:
        pass
    return None


def stretched(s, by):
    """Stretched along x, y and z, and mirrored where that's less than nought. True curves stay true unless it's more one way than another."""
    for v, way in zip(by, (V(1, 0, 0), V(0, 1, 0), V(0, 0, 1))):
        s = s.mirror(V(0, 0, 0), way) if v < 0 else s
    by = [abs(v) for v in by]
    if max(by) - min(by) < 1e-6 * max(by):
        return s if abs(by[0] - 1) < 1e-9 else s.scaled(by[0])
    m = App.Matrix()
    m.scale(V(*by))
    return s.transformGeometry(m)


def make(o):
    k = o["k"]
    if k == "slab":
        rings = [wire(r, lambda x, y: V(x, y, o["from"]), V(0, 0, 1)) for r in o["rings"]]
        out = Part.makeFace(rings, "Part::FaceMakerBullseye").extrude(V(0, 0, o["t"]))
    elif k == "rod":
        low = V(0, 0, -o["len"] / 2)
        out = Part.makeCylinder(o["r"], o["len"], low) if o["r"] == o["r2"] else Part.makeCone(o["r"], o["r2"], o["len"], low)
    elif k == "ball":
        out = Part.makeSphere(o["r"])
        if o.get("squash"):
            m = App.Matrix()
            m.scale(V(*o["squash"]))
            out = out.transformGeometry(m)
    elif k == "spin":
        out = Part.Face(wire(o["ring"], lambda x, y: V(x, 0, y), V(0, 1, 0))).revolve(V(0, 0, 0), V(0, 0, 1), 360)
        out = Part.Solid(out) if out.ShapeType != "Solid" else out
    elif k == "loft":
        out = Part.makeLoft([Part.Vertex(V(*r)) if not isinstance(r[0], list) else wire(r, V, V(1, 0, 0)) for r in o["rings"]], True, True)
    elif k == "pill":
        out = pill(V(*o["a"]), V(*o["b"]), o["ra"], o["rb"])
    elif k == "faces":
        p = [V(*q) for q in o["p"]]
        out = Part.Solid(Part.Shell([q for f in o["f"] for q in flat([p[i] for i in f])]))
    elif k == "tube":
        p = [V(*q) for q in o["pts"]]
        out = pipe(p, o["bends"], o["r"])
        if o["wall"]:
            out = out.cut(pipe(p, o["bends"], o["r"] - o["wall"]))
    elif k == "bodies":
        out = Part.Compound([make(q) for q in o["of"]])
    elif k in ("edge", "shell"):
        body = make(o["of"][0])
        out = (trimmed if k == "edge" else hollowed)(body, o)
        if out is None:
            NOTES.append(("rounds" if o.get("how") == "round" else "bevels" if k == "edge" else "hollow inside") + (" made of flat faces" if o.get("plain") else " LEFT OUT"))
            out = make(o["plain"]) if o.get("plain") else body
    else:
        l = [make(q) for q in o["of"]]
        out = l[0]
        # One at a time. All at once is quicker, and now and then wrong.
        for q in l[1:]:
            out = out.fuse(q) if k == "join" else out.cut(q) if k == "cut" else out.common(q)
        if o.get("main") and len(out.Solids) > 1:
            # Crumbs the cutting leaves beside the main lump are swept up.
            l = [q for q in out.Solids if q.Volume > 0.12 * max(r.Volume for r in out.Solids)]
            out = l[0] if len(l) == 1 else Part.Compound(l)
    if out.ShapeType != "Compound" and out.Volume < 0:
        out.reverse()
    if "by" in o:
        out = stretched(out, o["by"])
        if out.ShapeType != "Compound" and out.Volume < 0:
            out.reverse()
    if "at" in o or "turn" in o:
        x, y, z = o.get("turn", (0, 0, 0))
        out.Placement = App.Placement(V(*o.get("at", (0, 0, 0))), App.Rotation(z, y, x)).multiply(out.Placement)
    return out

`;
const TAIL = `
here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
shapes = {}
for p in PARTS:
    # Smooth curves first. If FreeCAD makes a mess of them, straight-sided slices instead.
    for SMOOTH in (True, False):
        good, off, s, why = False, 0, None, ""
        NOTES.clear()
        try:
            s = make(p["shape"])
            t = s.removeSplitter()
            s = t if t.isValid() and abs(t.Volume - s.Volume) < 1e-3 * abs(s.Volume) + 0.01 else s
            # Tubes are coarse in the model and run into each other at the joints, so their volume says nothing.
            off = 100 * (s.Volume / p["volume"] - 1) if p["volume"] else 0
            good = s.isValid() and bool(s.Solids) and abs(off) < 5
        except Exception as x:
            why = str(x)
        if good:
            break
    if s is None:
        print("%s: BROKEN, %s" % (p["name"], why))
        continue
    shapes[p["name"]] = s
    if p["made"]:
        s.exportStep(os.path.join(here, p["name"] + ".step"))
        print("%s: %s, %.1f mm3%s, %d %s" % (p["name"], "ok" if good else "BROKEN", s.Volume, ", %+.1f%% from the model's triangles" % off if p["volume"] else "", len(s.Solids), ("solid" if len(s.Solids) == 1 else "solids") + ("" if SMOOTH else ", straight-sided") + "".join(", " + n for n in dict.fromkeys(NOTES))))

doc = App.newDocument("machine")
for name, which, m in PLACED:
    if which in shapes:
        o = doc.addObject("Part::Feature", "part")
        o.Label = name
        o.Shape = shapes[which]
        o.Placement = App.Placement(App.Matrix(*m)).multiply(shapes[which].Placement)
try:
    import Import
    Import.export(doc.Objects, os.path.join(here, "whole-machine.step"))
    print("whole-machine: %d parts" % len(doc.Objects))
except Exception as x:
    print("whole-machine: BROKEN, %s" % x)
`;
const O: Vec = [0, 0, 0], same = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] ?? 0) - (b[2] ?? 0)) < 1e-6;
/** Lines, arcs and circles of a flat outline. */
export function edges(line: V2[]): Edge[] {
  const ring = named(line), runs = trace(line); if (ring.k === "circle") return [["circle", [ring.c], ring.r]];
  return runs.map((q): Edge => { if (!q.arc) return ["line", [q.a, q.b]]; const { c, r, sweep } = q.arc, a = Math.atan2(q.a[1] - c[1], q.a[0] - c[0]) + sweep / 2; return ["arc", [q.a, [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], q.b]]; });
}
/** Slices of a body, each cut at the same corners so the skin between them runs true. Nothing if a slice folds onto itself. */
function rungs(rings: Vec[][]): (Edge[] | number[])[] | null {
  const n = rings[0].length, dot = rings.map((r) => r.every((p) => Math.hypot(p[0] - r[0][0], p[1] - r[0][1], p[2] - r[0][2]) < 0.02)), solid = rings.filter((_, i) => !dot[i]); if (!solid.length || dot.slice(1, -1).some((x) => x) || solid.some((r) => r.length !== n || r.some((p, i) => same(p, r[(i + 1) % n])))) return null;
  const bends = Array.from({ length: n }, (_, i) => solid.some((r) => { const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - b[k]); return (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (Math.hypot(...u) * Math.hypot(...w)) < 0.8; })), at = bends.flatMap((x, i) => (x || n < 12 ? [i] : []));
  return rings.map((r, i) => (dot[i] ? r[0] : !at.length ? [["loop", r]] : at.map((a, k): Edge => { const b = at[(k + 1) % at.length], m = (b - a + n) % n || n, pts = Array.from({ length: m + 1 }, (_, j) => r[(a + j) % n]); return [pts.length > 2 ? "curve" : "line", pts]; })));
}
/** A shape with flat faces only, from its triangles. Triangles in one plane of a convex shape are one face. */
function faces(s: Shape, convex: boolean): Node {
  const p: number[][] = [], ids = new Map<string, number>(), id = (i: number) => { const v = [0, 1, 2].map((k) => s.positions[i * 3 + k]), key = v.map((x) => Math.round(x * 2e3)).join(); let n = ids.get(key); if (n === undefined) { n = p.length; ids.set(key, n); p.push(v); } return n; }, tri: number[][] = []; for (let i = 0; i < s.triangles.length; i += 3) { const t = [id(s.triangles[i]), id(s.triangles[i + 1]), id(s.triangles[i + 2])]; if (new Set(t).size === 3) tri.push(t); } if (!convex) return { k: "faces", p, f: tri };
  const cross = (t: number[]): Vec => { const [a, b, c] = t.map((i) => p[i]), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; }, planes: { n: Vec; d: number; v: Set<number> }[] = [];
  for (const { t, c, l } of tri.map((t) => { const c = cross(t); return { t, c, l: Math.hypot(...c) }; }).filter((q) => q.l > 1e-6).sort((a, b) => b.l - a.l)) { const n = c.map((x) => x / l) as Vec, d = n[0] * p[t[0]][0] + n[1] * p[t[0]][1] + n[2] * p[t[0]][2], had = planes.find((q) => q.n[0] * n[0] + q.n[1] * n[1] + q.n[2] * n[2] > 0.99999 && Math.abs(q.d - d) < 2e-3); if (had) t.forEach((i) => had.v.add(i)); else planes.push({ n, d, v: new Set(t) }); }
  const f = planes.map(({ n, v }) => { const l = [...v], c = [0, 1, 2].map((k) => l.reduce((a, i) => a + p[i][k], 0) / l.length), a = p[l[0]].map((x, k) => x - c[k]), m = Math.hypot(...a), u = a.map((x) => x / m), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], ang = (i: number) => { const q = p[i].map((x, k) => x - c[k]); return Math.atan2(q[0] * w[0] + q[1] * w[1] + q[2] * w[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]); }; return l.sort((i, j) => ang(i) - ang(j)); });
  return { k: "faces", p, f };
}
const axis = (R: number[]): Vec => [R[2], R[5], R[8]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Discs and cones on one axis, wrapped: something you could turn on a lathe. */
function turnedOn(l: Leaf[]): Node | null {
  const at = l[0].at, d = axis(l[0].R), pts: V2[] = []; for (const q of l) { const { s } = q, w = less(q.at, at), z = dot(w, d), way = dot(axis(q.R), d); if (s.k !== "rod" || (s.n ?? 24) < 12 || Math.abs(Math.abs(way) - 1) > 1e-6 || Math.hypot(...less(w, d.map((v) => v * z) as Vec)) > 1e-3) return null; for (const [e, r] of [[-1, s.r], [1, s.r2 ?? s.r]]) pts.push([r, z + (e * way * s.len) / 2]); }
  // Outer side of the profile: the bends that stick out, from the bottom to the top.
  pts.sort((a, b) => a[1] - b[1] || a[0] - b[0]); const lo = pts[0][1], hi = pts.at(-1)![1], out: V2[] = []; for (const p of [[Math.max(...pts.filter((q) => q[1] === lo).map((q) => q[0])), lo] as V2, ...pts.filter((q) => q[1] > lo && q[1] < hi), [Math.max(...pts.filter((q) => q[1] === hi).map((q) => q[0])), hi] as V2]) { while (out.length > 1) { const [a, b] = out.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break; out.pop(); } out.push(p); }
  const ring = [[0, lo] as V2, ...out, [0, hi] as V2].filter((p, i, m) => !same(p, m[(i + 1) % m.length])); return { k: "spin", ring: ring.map((p, i): Edge => ["line", [p, ring[(i + 1) % ring.length]]]), at, turn: angles(l[0].R) };
}
/** Round-cornered boxes one inside another on one axis, wrapped: a box with its edges chamfered. */
function stacked(l: Leaf[]): Node | null {
  if (l.length !== 2 || l.some((q) => q.s.k !== "box" || !q.s.r) || l[0].R.some((v, i) => Math.abs(v - l[1].R[i]) > 1e-6)) return null; const d = axis(l[0].R), w = less(l[1].at, l[0].at), z = dot(w, d); if (Math.hypot(...less(w, d.map((v) => v * z) as Vec)) > 1e-3) return null;
  const [p, q] = l.map((x, i) => { const { size, r } = x.s as { size: Vec; r?: number }; return { a: size[0] / 2, b: size[1] / 2, r: Math.min(r!, size[0] / 2, size[1] / 2), z: i ? z : 0, h: size[2] / 2 }; }), g = p.a - q.a; if (Math.abs(p.b - q.b - g) > 1e-3 || Math.abs(p.r - q.r - g) > 1e-3 || Math.abs(g) < 1e-6 || Math.min(p.a - p.r, p.b - p.r) < 1e-3) return null;
  const big = g > 0 ? p : q, small = g > 0 ? q : p, levels = [[small, small.z - small.h], [big, big.z - big.h], [big, big.z + big.h], [small, small.z + small.h]] as const; if (levels.some(([, v], i) => i && v - levels[i - 1][1] < 1e-3)) return null;
  const ring = ({ a, b, r }: typeof p, h: number): Edge[] => { const k = r * (1 - Math.SQRT1_2), c = [[[a - r, -b], [a - k, -b + k], [a, -b + r]], [[a, b - r], [a - k, b - k], [a - r, b]], [[-a + r, b], [-a + k, b - k], [-a, b - r]], [[-a, -b + r], [-a + k, -b + k], [-a + r, -b]]].map((m) => m.map((x) => [...x, h])); return c.flatMap((m, i): Edge[] => [["line", [c[(i + 3) % 4][2], m[0]]], ["arc", m]]); };
  return { k: "loft", rings: levels.map(([m, h]) => ring(m, h)), at: l[0].at, turn: angles(l[0].R) };
}
/** Frames and bent wire, each length a body of its own, the way they're made. */
function welded(kernel: Kernel, solid: Solid): Node | null {
  const got = paths(solid); if (!got || (got.list.length < 2 && got.list.every((p) => p.pts.length < 3)) || got.rest.some((l) => l.inside === "both")) return null; const put = (l: Leaf): Solid => ({ k: "join", of: [{ ...l.s, at: undefined, turn: undefined } as Solid], at: l.at, turn: angles(l.R) }), bore = (l: Leaf) => l.s.k === "ball" || (l.s.k === "rod" && got.list.some((p) => p.wall && Math.abs(p.r - p.wall - (l.s as { r: number }).r) < 0.01));
  const all = [...got.list.map((p): Node => { const c = corners(p), hard = p.wall === undefined ? 1.05 : 1.5; return { k: "tube", pts: c.map((q) => q.at), bends: c.slice(1, -1).map((q, i) => { const back = q.r * Math.tan((q.turn * Math.PI) / 360), room = (a: Vec, b: Vec) => Math.hypot(...less(a, b)); return q.r > p.r * hard && back < Math.min(room(q.at, c[i].at), room(c[i + 2].at, q.at)) * 0.999 ? q.r : 0; }), r: p.r, wall: p.wall ?? 0 }; }), ...got.rest.flatMap((l): Node[] => { if (l.spared) return []; const q = toStep(kernel, put(l)), by = (l.by ?? []).filter((c) => !bore(c)).map((c) => toStep(kernel, put(c))); return [by.length ? { k: "cut", of: [q, ...by] } : q]; })];
  return { k: "bodies", of: all };
}
/** Turns that lay something drawn along z along x, or along y, keeping the outline's own two directions in order. */
const LAID: (Vec | undefined)[] = [[90, 0, 90], [-90, -90, 0], undefined];
/** One of our shapes in the words the script understands. */
export function toStep(kernel: Kernel, s: Solid): Node {
  if (s.k === "face") return toStep(kernel, settled(kernel, s)); if ("by" in s && s.by) { const { by, at, turn, ...q } = s as Solid & { by: Vec }; return { k: "join", of: [toStep(kernel, q as Solid)], by, ...(at ? { at } : {}), ...(turn ? { turn } : {}) }; }
  const place = { ...(s.at?.some((v) => v) ? { at: s.at } : {}), ...(s.turn?.some((v) => v) ? { turn: s.turn } : {}) }, bare = () => shapeOf(kernel, { ...s, at: O, turn: O } as Solid), many = (n: number, r: number): V2[] => Array.from({ length: n }, (_, i): V2 => [r * Math.cos((i * 2 * Math.PI) / n), r * Math.sin((i * 2 * Math.PI) / n)]);
  if (s.k === "box") { const [w, d, h] = s.size, r = Math.min(s.r ?? 0, w / 2, d / 2), k = r * (1 - Math.SQRT1_2), a = w / 2, b = d / 2, c: [V2, V2, V2][] = [[[a - r, -b], [a - k, -b + k], [a, -b + r]], [[a, b - r], [a - k, b - k], [a - r, b]], [[-a + r, b], [-a + k, b - k], [-a, b - r]], [[-a, -b + r], [-a + k, -b + k], [-a + r, -b]]]; return { k: "slab", from: -h / 2, t: h, rings: [r > 0 ? c.flatMap((q, i): Edge[] => { const p = c[(i + 3) % 4][2]; return [...(same(p, q[0]) ? [] : [["line", [p, q[0]]] as Edge]), ["arc", q]]; }) : edges([[-a, -b], [a, -b], [a, b], [-a, b]])], ...place }; }
  if (s.k === "rod") { if ((s.n ?? 24) >= 12) return { k: "rod", r: s.r, r2: s.r2 ?? s.r, len: s.len, ...place }; if ((s.r2 ?? s.r) === s.r) { const l = many(s.n!, s.r); return { k: "slab", from: -s.len / 2, t: s.len, rings: [l.map((p, i): Edge => ["line", [p, l[(i + 1) % l.length]]])], ...place }; } return { ...faces(bare(), true), ...place }; }
  if (s.k === "ball") return { k: "ball", r: s.r, ...(s.squash ? { squash: s.squash } : {}), ...place };
  if (s.k === "plate") return { k: "slab", from: 0, t: s.t, rings: [s.line, ...(s.holes ?? [])].map(edges).filter((l) => l.length), ...place };
  if (s.k === "spin") return (s.n ?? 24) >= 12 ? { k: "spin", ring: edges(s.line), ...place } : { ...faces(bare(), false), ...place };
  if (s.k === "loft") { const r = rungs(s.rings); return r ? { k: "loft", rings: r, ...place } : { ...faces(bare(), false), ...place }; }
  if (s.k === "mesh") return { ...faces(bare(), false), ...place };
  if (s.k === "hull") {
    const l = leaves({ k: "join", of: s.of }), told = turnedOn(l) ?? stacked(l); if (told) return Object.keys(place).length ? { k: "join", of: [told], ...place } : told; if (l.length === 2 && l.every((q) => q.s.k === "ball" && !q.s.squash)) return { k: "pill", a: l[0].at, b: l[1].at, ra: (l[0].s as { r: number }).r, rb: (l[1].s as { r: number }).r, ...place };
    const m = bare(), axis = prism(m); if (axis >= 0) { const { lo, hi } = boxOf(m), u = (axis + 1) % 3, v = (axis + 2) % 3, line = shadow(kernel, m, (p) => (axis === 2 ? p : [p[u], p[v], p[axis]]))[0], slab: Node = { k: "slab", from: lo[axis], t: hi[axis] - lo[axis], rings: [edges(line)], ...(LAID[axis] ? { turn: LAID[axis] } : {}) }; return Object.keys(place).length ? { k: "join", of: [slab], ...place } : slab; } return { ...faces(m, true), ...place };
  }
  if (s.k === "edge" || s.k === "shell") {
    // Flat faces are the way out when FreeCAD can't do it. A skin of very many of them would only choke it.
    const own = { ...s, at: O, turn: O } as Solid, m = shapeOf(kernel, own), less = /^Only ([\d.]+) mm fits/.exec(saidOf(own).at(-1) ?? "")?.[1], was = volumeOf(shapeOf(kernel, s.of[0])), share = volumeOf(m) / was - 1, of: [Node] = [toStep(kernel, s.of[0])]; if (Math.abs(share) < 1e-7) return { k: "join", of, ...place };
    const worked = { of, share, ...(m.triangles.length < 9000 * 3 ? { plain: coarse(faces(m, false)) } : {}) }; return s.k === "shell" ? { k: "shell", t: s.t, open: s.open, ...worked, ...place } : { k: "edge", ...(less ? { fits: +less } : {}), how: s.how, r: s.r, b: s.how === "bevel" ? (s.b ?? s.r) : s.r, pick: s.pick, up: s.pick[0]?.on?.[0] ?? s.up ?? [0, 0, 1], ...worked, ...place };
  }
  return { k: s.k, of: s.of.map((q) => toStep(kernel, q)), ...(s.main ? { main: true } : {}), ...place };
}
/** Triangles are flat wherever their corners are, so a tenth of a micron does for those. */
const coarse = (n: Node): Node => (n.k === "faces" ? { ...n, p: n.p.map((q) => q.map((v) => Math.round(v * 1e4) / 1e4)) } : n);
/** The script for one machine. `volume` tells it how much there is of a shape, so it can check itself. */
export function stepScript(s: Scene, volume: (shape: Shape) => number): string {
  // Eight places, because FreeCAD only takes points for flat if they are flat to a ten-millionth.
  const tidy = (_: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1e8) / 1e8 : v), seen = new Set<string>(), parts: unknown[] = [], placed: unknown[] = [];
  s.b.m.items.forEach((item, i) => { const part = s.of[i], was = shaped(item), name = `${part ? fileOf(part) : item.type.replace(/[^\w.-]+/g, "-")}${was ? "-before-shaping" : ""}`, made = item.how !== "buy" && !item.own; if (!seen.has(name)) { seen.add(name); const solid = solidOf(item), frame = made ? welded(s.kernel, solid) : null; parts.push({ name, made, volume: made && !frame && !was ? volume(s.bodies[i].s) : 0, shape: frame ?? toStep(s.kernel, solid) }); } const { R, at } = s.place[i]; placed.push([item.name, name, [R[0], R[1], R[2], at[0], R[3], R[4], R[5], at[1], R[6], R[7], R[8], at[2], 0, 0, 0, 1]]); });
  return `${HEAD}\nPARTS = json.loads(r"""${JSON.stringify(parts, tidy)}""")\nPLACED = json.loads(r"""${JSON.stringify(placed, tidy)}""")\n${TAIL}`;
}
