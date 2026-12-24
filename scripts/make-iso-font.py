"""Subset osifont (ISO 3098 style drawing lettering) for the Bench's drawing sheets.

Run: uv run --with fonttools python scripts/make-iso-font.py /path/to/osifont-lgpl3fe.ttf
Font: https://github.com/hikikomori82/osifont, GNU LGPL 3 or GPL 2/3, each with the font exception,
which lets documents embed it. FreeCAD ships a copy in Mod/TechDraw/Resources/fonts.
"""
import base64, io, json, sys
from fontTools import subset
from fontTools.ttLib import TTFont

CHARS = "".join(map(chr, range(32, 127))) + "×°±⌀Ωµ−–·é…²³½"
font = TTFont(sys.argv[1])
have = font.getBestCmap()
missing = [c for c in CHARS if ord(c) not in have]
opts = subset.Options(layout_features=["kern"], hinting=False, name_IDs=[0, 1, 2, 13])
s = subset.Subsetter(opts)
s.populate(text=CHARS)
s.subset(font)
upm, cmap, hmtx, glyf = font["head"].unitsPerEm, font.getBestCmap(), font["hmtx"], font["glyf"]
widths = {chr(c): round(hmtx[g][0] / upm, 4) for c, g in cmap.items()}
cap = glyf[cmap[ord("H")]].yMax / upm
font.flavor = "woff"
out = io.BytesIO()
font.save(out)
with open("src/bench/isofont.ts", "w") as f:
    f.write("// Made by scripts/make-iso-font.py from osifont (LGPL 3 with font exception). Don't edit.\n")
    f.write(f"export const ISO_CAP = {cap:.4f};\n")
    f.write("export const ISO_WIDTHS: Record<string, number> = " + json.dumps(widths, ensure_ascii=False) + ";\n")
    f.write('export const ISO_FONT = "' + base64.b64encode(out.getvalue()).decode() + '";\n')
print("cap height", round(cap, 4), "| bytes", len(out.getvalue()), "| missing", missing)
