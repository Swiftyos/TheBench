"""Draw labels on a render. Needs Pillow (run with a normal Python, not Blender's).

python annotate.py render.png anchors.json labels.json out.png
anchors: {"key": [x, y]}           image fractions, from studio.project()
labels:  {"key": ["Text", x, y]}   where each label box is centred
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

src, anchors_file, labels_file, out = sys.argv[1:5]
if Path(out).exists():
    sys.exit("Choose a new output file")
img = Image.open(src).convert("RGBA")
W, H = img.size
with open(anchors_file) as a, open(labels_file) as b:
    anchors, labels = json.load(a), json.load(b)

for path in ("/System/Library/Fonts/Helvetica.ttc", "DejaVuSans-Bold.ttf", "arialbd.ttf"):
    try:
        font = ImageFont.truetype(path, round(H * 0.026))
        break
    except OSError:
        continue
else:
    font = ImageFont.load_default(round(H * 0.026))

layer = Image.new("RGBA", img.size)
d = ImageDraw.Draw(layer)
lw, pad = max(2, round(H * 0.0022)), H * 0.012
items = []
for key, (text, fx, fy) in labels.items():
    centre = (fx * W, fy * H)
    left, top, right, bottom = d.textbbox(centre, text, font=font, anchor="mm")
    box = (left - pad, top - pad, right + pad, bottom + pad)
    items.append((key, box, text, centre, (anchors[key][0] * W, anchors[key][1] * H)))

for _, _, _, centre, point in items:  # leaders first, so boxes sit on top
    d.line([centre, point], fill=(0, 0, 0, 150), width=lw * 3)
    d.line([centre, point], fill="white", width=lw)
    r = lw * 3
    d.ellipse([point[0] - r, point[1] - r, point[0] + r, point[1] + r], fill="white", outline="black", width=lw)
for i, (key, box, text, centre, _) in enumerate(items):
    d.rounded_rectangle(box, radius=H * 0.01, fill=(15, 17, 22, 235))
    d.text(centre, text, font=font, fill="white", anchor="mm")
    if box[0] < 0 or box[1] < 0 or box[2] > W or box[3] > H:
        print("label off the image:", key)
    for other, b, *_ in items[i + 1:]:
        if box[0] < b[2] and b[0] < box[2] and box[1] < b[3] and b[1] < box[3]:
            print("overlapping labels:", key, other)

Image.alpha_composite(img, layer).convert("RGB").save(out)
print("wrote", out)
