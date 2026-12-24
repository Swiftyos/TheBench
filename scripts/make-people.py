"""Makes the people who stand about in the test places: src/bench/look/people/*.glb

They come from MakeHuman, whose bodies, clothes, hair and skins are all CC0: free to use, change and share.
  https://static.makehumancommunity.org/about/license.html

To run it, unpack these two into one folder, as `pack` and `body`:
  pack  https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
  body  from https://github.com/makehumancommunity/mpfb2, in src/mpfb/data: 3dobjs/base.obj,
        rigs/standard/rig.game_engine.json and weights.game_engine.json, and in a folder called t,
        the files of targets/macrodetails that this asks for
Then: python3 scripts/make-people.py <that folder>       (needs numpy and pillow)

Everything is turned to face +x with z up, in metres. No bone is turned at rest, so a pose is just turns about x, y and z.
"""

import gzip
import io
import json
import re
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent.parent
FROM = Path(sys.argv[1])
TO = HERE / "src/bench/look/people"

# Who they are.
PEOPLE = {
    "sam": dict(sex="male", tall=1.79, old=0.12, races=dict(african=0.75, caucasian=0.25), height=0.35, skin="young_african_male/young_darkskinned_male_diffuse", suit="male_casualsuit06", shoes="shoes01", hair="short01", brow="eyebrow001", eyes="brown"),
    "robin": dict(sex="female", tall=1.68, old=0.1, races=dict(caucasian=0.55, asian=0.45), height=0.2, skin="young_caucasian_female2/young_lightskinned_female_diffuse2", suit="female_casualsuit01", shoes="shoes04", hair="ponytail01", brow="eyebrow001", eyes="brownlight"),
    "lee": dict(sex="male", tall=1.74, old=0.5, races=dict(asian=0.6, caucasian=0.4), height=0.1, skin="middleage_asian_male/middleage_lightskinned_male_diffuse2", suit="male_worksuit01", shoes="shoes03", hair="short04", brow="eyebrow001", eyes="brown"),
}


def read_obj(path):
    """Points, picture points and faces, with every face cut into triangles. Also which faces are in which group."""
    v, vt, f, group, now = [], [], [], [], ""
    for line in open(path):
        w = line.split()
        if not w:
            continue
        if w[0] == "v":
            v.append([float(x) for x in w[1:4]])
        elif w[0] == "vt":
            vt.append([float(x) for x in w[1:3]])
        elif w[0] == "g":
            now = w[1]
        elif w[0] == "f":
            c = [[int(x) - 1 if x else -1 for x in (p.split("/") + [""])[:2]] for p in w[1:]]
            for i in range(1, len(c) - 1):
                f.append([c[0], c[i], c[i + 1]])
                group.append(now)
    return np.array(v), np.array(vt), np.array(f), np.array(group)


def body_shape(base, who):
    v, sex = base.copy(), who["sex"]

    def push(name, k):
        if k < 1e-6:
            return
        for line in gzip.open(FROM / "body/t" / (name + ".target.gz"), "rt"):
            w = line.split()
            if len(w) == 4 and w[0] != "#":
                v[int(w[0])] += k * np.array([float(x) for x in w[1:]])

    for age, a in (("young", 1 - who["old"]), ("old", who["old"])):
        for race, k in who["races"].items():
            push(f"{race}-{sex}-{age}", a * k)
        push(f"universal-{sex}-{age}-averagemuscle-averageweight", a)
        push(f"{sex}-{age}-averagemuscle-averageweight-maxheight", a * who["height"])
    return v


def read_clothes(path, body):
    """Where each point of a piece of clothing goes on this body, which body points carry it, and which it hides."""
    scale, rows, hide, part = np.ones(3), [], [], ""
    for line in open(path):
        w = line.split()
        if not w or w[0].startswith("#"):
            continue
        if w[0] in ("x_scale", "y_scale", "z_scale"):
            k = "xyz".index(w[0][0])
            scale[k] = abs(body[int(w[1]), k] - body[int(w[2]), k]) / float(w[3])
        elif w[0] == "delete_verts":
            part = w[0]
        elif not part and re.match(r"^\d+$", w[0]):
            rows.append([float(x) for x in w] if len(w) == 9 else [float(w[0])] * 3 + [1, 0, 0, 0, 0, 0])
        elif part == "delete_verts":
            t = " ".join(w).replace(" - ", "-").split()
            for x in t:
                a, _, b = x.partition("-")
                hide += range(int(a), int(b or a) + 1)
    r = np.array(rows)
    on, k = r[:, :3].astype(int), r[:, 3:6]
    return (body[on] * k[..., None]).sum(1) + r[:, 6:9] * scale, on, k, hide


def pieces(f, n):
    """Which separate piece each face belongs to: a shirt and trousers don't touch."""
    up = np.arange(n)

    def top(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    for a, b, c in f:
        x = top(a)
        up[top(b)] = x
        up[top(c)] = x
    return np.array([top(a) for a in f[:, 0]])


def smooth(v, f):
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3):
        np.add.at(n, f[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def picture(path, size, mode="RGB"):
    return Image.open(path).convert(mode).resize((size, size), Image.LANCZOS)


def webp(im, q=82):
    b = io.BytesIO()
    im.save(b, "WEBP", quality=q, method=6)
    return b.getvalue()


def drawn_on(uv, f, size):
    """Which dots of a picture the faces use, with a little to spare. The rest can be left plain, so it packs small."""
    from PIL import ImageDraw

    m = Image.new("L", (size, size))
    d = ImageDraw.Draw(m)
    for t in uv[f]:
        d.polygon([(x * size, y * size) for x, y in t], fill=255)
    return m.filter(ImageFilter.MaxFilter(9))


def blurred(a, r):
    """Each dot becomes the middle value of the square that reaches `r` dots each way."""
    for k in (0, 1):
        s = np.cumsum(np.pad(a, [(r + 1, r) if i == k else (0, 0) for i in (0, 1)], mode="edge"), axis=k)
        n = a.shape[k]
        a = (s.take(range(2 * r + 1, 2 * r + 1 + n), k) - s.take(range(n), k)) / (2 * r + 1)
    return a


def plain_shirt(im, mask):
    """Takes the badge and the colour off a shirt, and leaves its folds and seams, so it can be any colour."""
    a = np.asarray(im).astype(float)
    on = np.asarray(mask) > 0
    grey = a @ [0.25, 0.5, 0.25]
    usual = np.median(a[on], axis=0)
    # A badge is another colour from the cloth, not just a darker shade of it.
    unit = a / np.maximum(np.linalg.norm(a, axis=2, keepdims=True), 1)
    odd = (unit @ (usual / np.linalg.norm(usual)) < 0.975) & on
    # Or it's far darker or lighter than the cloth just round it. No fold is as sharp as that.
    round_ = np.asarray(Image.fromarray(grey.astype("uint8")).filter(ImageFilter.MedianFilter(41))).astype(float)
    odd |= (np.abs(grey - round_) > 16) & on
    odd = np.asarray(Image.fromarray((odd * 255).astype("uint8")).filter(ImageFilter.MaxFilter(7))) > 0
    soft, w = np.where(on & ~odd, grey, 0), (on & ~odd).astype(float)
    # Fill it in from the cloth round it, a little further each time.
    fill, got = soft.copy(), w.copy()
    for r in (4, 8, 16, 32, 64):
        s, t = blurred(soft, r), blurred(w, r)
        take = (got == 0) & (t > 0.02)
        fill[take] = (s / np.maximum(t, 1e-6))[take]
        got[take] = 1
    mid = np.median(fill[on])
    out = np.clip(fill / max(mid, 1) * 205, 30, 255)
    a[on] = out[on][:, None]
    return Image.fromarray(a.astype("uint8"))


class Glb:
    def __init__(self):
        self.bin, self.views, self.acc, self.images, self.mats, self.prims = bytearray(), [], [], [], [], []

    def view(self, raw, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.views.append({"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(raw), **({"target": target} if target else {})})
        self.bin += raw
        return len(self.views) - 1

    def put(self, a, kind, code, norm=False, target=34962):
        d = {"bufferView": self.view(a.tobytes(), target), "componentType": code, "count": len(a), "type": kind}
        if norm:
            d["normalized"] = True
        self.acc.append(d)
        return len(self.acc) - 1

    def paint(self, name, color=None, bumps=None, see_through=False):
        m = {"name": name, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.8}}
        for raw, slot in ((color, "baseColorTexture"), (bumps, "normalTexture")):
            if raw is None:
                continue
            self.images.append({"bufferView": self.view(raw), "mimeType": "image/webp"})
            t = {"index": len(self.images) - 1}
            if slot == "normalTexture":
                m[slot] = t
            else:
                m["pbrMetallicRoughness"][slot] = t
        if see_through:
            m.update(alphaMode="MASK", alphaCutoff=0.4, doubleSided=True)
        self.mats.append(m)
        return len(self.mats) - 1


def turned(v):
    """From MakeHuman's way round, y up and facing z, to ours: z up and facing x."""
    return v[:, [2, 0, 1]]


def make(name, who):
    base, buv, bf, group = read_obj(FROM / "body/base.obj")
    body = body_shape(base, who)
    rig = json.load(open(FROM / "body/rig.game_engine.json"))
    names = ["Root"]
    while len(names) < len(rig):  # parents first
        names += [b for b in sorted(rig) if b not in names and rig[b]["parent"] in names]
    w = np.zeros((len(base), len(names)))
    for b, rows in json.load(open(FROM / "body/weights.game_engine.json"))["weights"].items():
        for i, k in rows:
            w[int(i), names.index(b)] = k

    parts, hide = [], set()
    suit, hair = FROM / "pack/clothes" / who["suit"], FROM / "pack/hair" / who["hair"]
    sources = [("cloth", suit / who["suit"]), ("shoes", FROM / "pack/clothes" / who["shoes"] / who["shoes"]), ("hair", hair / who["hair"]), ("brow", FROM / "pack/eyebrows" / who["brow"] / who["brow"]), ("lash", FROM / "pack/eyelashes/eyelashes01/eyelashes01"), ("eyes", FROM / "pack/eyes/low-poly/low-poly")]
    for kind, path in sources:
        _, uv, f, _ = read_obj(f"{path}.obj")
        v, on, k, gone = read_clothes(f"{path}.mhclo", body)
        parts.append((kind, v, uv, f, (w[on] * k[..., None]).sum(1)))
        hide |= set(gone)
    gone = np.zeros(len(base), bool)
    gone[list(hide)] = True
    skin = (group == "body") & ~gone[bf[:, :, 0]].all(1)
    # Skin near a hem is tucked in by up to a centimetre, or it pokes through the sleeve when an arm goes up.
    worn = np.concatenate([p[1][np.unique(p[3][:, :, 0])] for p in parts if p[0] == "cloth"])
    near = np.concatenate([np.sqrt(((c[:, None] - worn[None]) ** 2).sum(2).min(1)) for c in np.array_split(body, 400)])
    tucked = body - smooth(body, bf[group == "body"][:, :, 0]) * (0.1 * np.clip(1.3 - near / 0.35, 0, 1))[:, None]
    parts.insert(0, ("skin", tucked, buv, bf[skin], w))

    # Socks end just inside the trousers, or they'd poke through.
    hem = next(p[1][np.unique(p[3][:, :, 0]), 1].min() for p in parts if p[0] == "cloth")
    parts = [(kind, v, uv, f[v[f[:, :, 0], 1].min(1) < hem + 0.45], ww) if kind == "shoes" else (kind, v, uv, f, ww) for kind, v, uv, f, ww in parts]

    # Stand them on the ground, as tall as they should be.
    seen = np.concatenate([p[1][np.unique(p[3][:, :, 0])] for p in parts])
    low, high = seen[:, 1].min(), body[np.unique(bf[group == "body"][:, :, 0]), 1].max()
    size, mid = who["tall"] / (high - low), np.array([0, low, body[bf[group == "joint-pelvis"][:, :, 0]].mean((0, 1))[2]])
    fit = lambda v: turned((v - mid) * size)
    joints = np.array([fit(body[np.unique(bf[group == rig[b]["head"]["cube_name"]][:, :, 0])]).mean(0) for b in names])

    g, reach, count = Glb(), 2.0, 0
    skins = webp(plain_out(picture(FROM / "pack/skins" / (who["skin"] + ".png"), 2048), buv, parts[0][3]), 80)
    prim = []
    for kind, v, uv, f, ww in parts:
        v, uv = fit(v), np.column_stack([uv[:, 0], 1 - uv[:, 1]])
        full = bf[group == "body"][:, :, 0] if kind == "skin" else f[:, :, 0]
        n = smooth(v, full)
        cuts = {kind: np.ones(len(f), bool)}
        if kind == "cloth":
            # What's worn above the hips can take any colour.
            p = pieces(f[:, :, 0], len(v))
            hips = joints[names.index("pelvis")][2]
            above = np.zeros(len(f), bool)
            for q in np.unique(p):
                z = v[f[p == q][:, :, 0]][..., 2]
                above[p == q] = z.min() > hips - 0.28 and z.mean() > hips + 0.05
            if above.any():
                cuts = {"top": above, "cloth": ~above}
            color = picture(suit / f"{who['suit']}_diffuse.png", 1024)
            shade = np.asarray(picture(suit / f"{who['suit']}_ao.png", 1024, "L")) / 255
            if above.any():
                color = plain_shirt(color, drawn_on(uv, f[above][:, :, 1], 1024))
            color = Image.fromarray((np.asarray(color) * (0.35 + 0.65 * shade)[..., None]).astype("uint8"))
            mat = [webp(color), webp(picture(suit / f"{who['suit']}_normal.png", 1024), 80), False]
        elif kind == "skin":
            mat = [skins, None, False]
        elif kind == "shoes":
            mat = [webp(picture(next((FROM / "pack/clothes" / who["shoes"]).glob("*_diffuse.png")), 512)), None, False]
        elif kind == "eyes":
            mat = [webp(picture(FROM / f"pack/eyes/materials/{who['eyes']}_eye.png", 256)), None, False]
        else:
            file = next(hair.glob("*_diffuse.png")) if kind == "hair" else (FROM / "pack/eyebrows" / who["brow"] / (who["brow"] + ".png") if kind == "brow" else FROM / "pack/eyelashes/eyelashes01/eyelashes01.png")
            mat = [webp(picture(file, 1024 if kind == "hair" else 256, "RGBA")), None, True]
        first = None
        for label, take in cuts.items():
            both, back = np.unique(f[take].reshape(-1, 2), axis=0, return_inverse=True)
            i, j = both[:, 0], both[:, 1]
            order = np.argsort(-ww[i], axis=1)[:, :4]
            k = np.take_along_axis(ww[i], order, 1)
            k = k / np.maximum(k.sum(1, keepdims=True), 1e-9)
            kb = np.floor(k * 255 + 0.5).astype(int)
            kb[:, 0] += 255 - kb.sum(1)
            pos = np.column_stack([np.round(v[i] / reach * 32767), np.zeros(len(i))]).astype("<i2")
            a = {}
            # Three numbers of two bytes each need two bytes to spare, so every point starts on a fourth byte.
            g.acc.append({"bufferView": g.view(pos.tobytes(), 34962), "componentType": 5122, "normalized": True, "count": len(pos), "type": "VEC3", "min": [int(x) for x in pos[:, :3].min(0)], "max": [int(x) for x in pos[:, :3].max(0)]})
            g.views[-1]["byteStride"] = 8
            a["POSITION"] = len(g.acc) - 1
            nb = np.column_stack([np.round(n[i] * 127), np.zeros(len(i))]).astype("i1")
            g.acc.append({"bufferView": g.view(nb.tobytes(), 34962), "componentType": 5120, "normalized": True, "count": len(nb), "type": "VEC3"})
            g.views[-1]["byteStride"] = 4
            a["NORMAL"] = len(g.acc) - 1
            a["TEXCOORD_0"] = g.put(np.round(np.clip(uv[j], 0, 1) * 65535).astype("<u2"), "VEC2", 5123, True)
            a["JOINTS_0"] = g.put(order.astype("u1"), "VEC4", 5121)
            a["WEIGHTS_0"] = g.put(kb.astype("u1"), "VEC4", 5121, True)
            if first is None:
                first = len(g.images)
                m = g.paint(label, *mat)
            else:  # the same pictures, under another name
                m = len(g.mats)
                g.mats.append({**g.mats[-1], "name": label})
            ix = g.put(back.reshape(-1).astype("<u2"), "SCALAR", 5123, target=34963)
            prim.append({"attributes": a, "indices": ix, "material": m})
            count += int(take.sum())

    # A point is stored as a share of `reach`, so taking a bone's place away also has to make it full size again.
    undo = np.array([[[reach, 0, 0, 0], [0, reach, 0, 0], [0, 0, reach, 0], [*(-j), 1]] for j in joints], dtype="<f4")
    bind = len(g.acc)
    g.acc.append({"bufferView": g.view(undo.tobytes()), "componentType": 5126, "count": len(names), "type": "MAT4"})
    up = [names.index(rig[b]["parent"]) if rig[b]["parent"] else -1 for b in names]
    nodes = [{"name": b, "translation": [round(float(x), 5) for x in joints[i] - (joints[up[i]] if up[i] >= 0 else 0)], **({"children": [j for j in range(len(names)) if up[j] == i]} if i in up else {})} for i, b in enumerate(names)]
    # One mesh for each piece, so that a loader makes one of each and no groups.
    meshes = [{"name": g.mats[p["material"]]["name"], "primitives": [p]} for p in prim]
    n = len(nodes)
    nodes += [{"name": m["name"], "mesh": i, "skin": 0} for i, m in enumerate(meshes)]
    doc = {"asset": {"version": "2.0", "generator": "scripts/make-people.py", "copyright": "CC0. Body, clothes, hair and skin from MakeHuman (makehumancommunity.org)"}, "extensionsUsed": ["KHR_mesh_quantization", "EXT_texture_webp"], "extensionsRequired": ["KHR_mesh_quantization", "EXT_texture_webp"], "scene": 0, "scenes": [{"nodes": [0, *range(n, len(nodes))]}], "nodes": nodes, "meshes": meshes, "skins": [{"joints": list(range(len(names))), "inverseBindMatrices": bind, "skeleton": 0}], "materials": g.mats, "textures": [{"extensions": {"EXT_texture_webp": {"source": i}}} for i in range(len(g.images))], "images": g.images, "accessors": g.acc, "bufferViews": g.views, "buffers": [{"byteLength": 0}]}
    while len(g.bin) % 4:
        g.bin.append(0)
    doc["buffers"][0]["byteLength"] = len(g.bin)
    head = json.dumps(doc, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    TO.mkdir(parents=True, exist_ok=True)
    out = TO / f"{name}.glb"
    out.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(g.bin)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(g.bin), b"BIN\0") + bytes(g.bin))
    print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB, {count} triangles, {who['tall']} m, pieces {[m['name'] for m in meshes]}")


def plain_out(im, uv, f):
    """Leaves only the skin that shows."""
    size = im.size[0]
    m = drawn_on(np.column_stack([uv[:, 0], 1 - uv[:, 1]]), f[:, :, 1], size)
    flat = Image.new("RGB", im.size, tuple(int(x) for x in np.median(np.asarray(im)[np.asarray(m) > 0], axis=0)))
    flat.paste(im, mask=m)
    return flat


for who, how in PEOPLE.items():
    if len(sys.argv) < 3 or who in sys.argv[2:]:
        make(who, how)
