---
name: engineering-web-gif
description: Turn a product video or CRT teaser into small looping website GIFs with a static JPEG fallback and byte budget.
---
# Website loops

Optional after engineering-video or standalone with a local video. Never overwrite the master. Use Python 3, Pillow and FFmpeg with palettegen and paletteuse. **Paths.** In a project, run from the active revision root; standalone, use a fresh delivery folder as that root and identify the supplied source instead of inventing a revision. Paths below are relative to that root. Set `SKILL` to the absolute directory containing this SKILL.md before running commands. Keep a separate entry per pass in `media/notes.md`; preserve upstream files and use fresh names for reruns.

1. Inspect the video with ffprobe and watch it. Choose one action with similar start and end poses and velocity. Prefer the clean master; CRT noise consumes a new palette budget on every frame. Avoid glitches, flashes, power-on/collapse and cropped disclosures. Confirm public-use rights. Do not invent an action by reversing irreversible motion.
2. Start with a 2 s segment, 360 px wide, 500 KiB maximum per GIF. For small cards try 240 px and 200 KiB. Use a unique output stem for each product/view. Width is a cap, not a target.

```sh
python3 "$SKILL/scripts/web_gif.py" media/clean.mp4 media/sweep.gif --start 1 --seconds 2 --width 360 --max-kib 500
```

3. The script tries progressively fewer colors, frames per second and pixels. It checks decoded duration, loop metadata and size, then saves a midpoint JPEG. If over budget, shorten the shot, reduce noise or simplify the background. Never quietly increase the limit. Consider muted MP4/WebM instead if GIF quality suffers.
4. Inspect the poster and watch three repeats at intended size. Check the seam, banding, text, flicker and whether the motion communicates the feature. If the poster is unclear, select a better frame from the master. For integration check total page bytes, not only individual files.

## Required artifacts and acceptance checks

- **Source:** retain the master or a resolvable reference, input probe, script version or hash and exact start, length, width cap and KiB budget. Record any replacement poster extraction command and timestamp.
- **Outputs:** deliver `media/sweep.gif` and the matching midpoint JPEG (record its actual filename), plus descriptive alt text per view. Retain the encoder output and independently verify the saved pair with Pillow:

```sh
python3 - media/sweep.gif media/sweep.jpg <<'PY' > media/sweep.check.txt
import os, sys
from PIL import Image, ImageSequence
for path, fmt in zip(sys.argv[1:], ('GIF', 'JPEG')):
    with Image.open(path) as im:
        size = os.path.getsize(path)
        print(path, im.format, im.size, size, 'bytes')
        assert im.format == fmt
        if fmt == 'GIF':
            loop = im.info.get('loop')
            delays = [f.info['duration'] for f in ImageSequence.Iterator(im)]
            print(len(delays), 'frames', sum(delays), 'ms', 'loop', loop)
            assert len(delays) > 1 and loop == 0
        else:
            im.load()
PY
```

Substitute the actual pair paths. Save the report per view. Compare measured GIF width and bytes to the caps (KiB × 1024), decoded duration to the selected segment allowing frame rounding, and poster framing to the animation. Record the three-repeat review and poster inspection.

List actual artifact paths, source identity (revision or file and SHA-256), tool versions, exact rerun commands, measured results and visual checks in that entry. Mark **BLOCKED** if a required artifact or check is missing, failed or unverified; state what exists, what was not checked and the next fix. Mark **READY** only after all required checks pass. Don't edit or publish the website unless requested.

For integration, default to the JPEG, use an accessible Play/Stop button to swap GIF and poster, respect prefers-reduced-motion, set intrinsic width and height, and lazy-load offscreen media. Do not load both variants eagerly. Keep important text outside animation. For continuous automatic motion provide a pause/stop mechanism; avoid flashing content entirely. Check keyboard operation and mobile layout.
