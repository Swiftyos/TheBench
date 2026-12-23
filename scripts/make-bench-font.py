"""Convert the brand font into the small glyph file Bench engraves with. Run: uv run --with fonttools scripts/make-bench-font.py"""
import json
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen, decomposeQuadraticSegment

class Pen(BasePen):
    def __init__(self, glyphs): super().__init__(glyphs); self.o = []
    def put(self, k, *pts): self.o += [k] + [str(round(v)) for p in pts for v in p]
    def _moveTo(self, p): self.put("m", p)
    def _lineTo(self, p): self.put("l", p)
    def _qCurveToOne(self, c, p): self.put("q", p, c)
    def _curveToOne(self, a, b, p): self.put("b", p, a, b)

font = TTFont("public/assets/barlowcondensed.ttf")
shapes, cmap = font.getGlyphSet(), font.getBestCmap()
glyphs = {}
for code in [*range(0x20, 0x7F), *range(0xC0, 0x180)]:
    if code in cmap:
        pen = Pen(shapes); shapes[cmap[code]].draw(pen)
        glyphs[chr(code)] = {"ha": shapes[cmap[code]].width, "o": " ".join(pen.o)}
head, hhea = font["head"], font["hhea"]
data = {"glyphs": glyphs, "familyName": "Barlow Condensed", "ascender": hhea.ascent, "descender": hhea.descent, "underlinePosition": 0, "underlineThickness": 0,
        "boundingBox": {"xMin": head.xMin, "xMax": head.xMax, "yMin": head.yMin, "yMax": head.yMax}, "resolution": head.unitsPerEm}
json.dump(data, open("src/bench/font.json", "w"), separators=(",", ":"), ensure_ascii=False)
print(len(glyphs), "glyphs")
