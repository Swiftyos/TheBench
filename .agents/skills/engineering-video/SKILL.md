---
name: engineering-video
description: Animate CAD or renders and make a short product video with a CRT / analogue TV / VHS look, from a 3D model or from existing frames. Use whenever the user wants a retro, analogue, CRT, VHS, scanline, glitch or old-television style video, teaser or animation of a product, part or render, or asks to animate a product render with a vintage effect.
---

# CRT-style product video

Render clean frames first, then add the analogue look in post. The two stages
are separate so the look can be retuned in minutes without rendering 3D again.

Optional after engineering-render or standalone. **Paths.** In a project, run from the active revision root; standalone, use a fresh delivery folder as that root and identify the supplied source instead of inventing a revision. Paths below are relative to that root. Set `SKILL` to the absolute directory containing this SKILL.md before running commands. Keep a separate entry per pass in `media/notes.md`; preserve upstream files and use fresh names for reruns.

For an existing clip, check permission, duration, rotation and pixel aspect first. Extract a clean 24 fps sequence with FFmpeg, preserving framing:

```sh
mkdir -p media/frames && ffmpeg -n -i input.mp4 -an -vf "fps=24,scale=720:540:force_original_aspect_ratio=decrease,pad=720:540:(ow-iw)/2:(oh-ih)/2,setsar=1" -start_number 0 media/frames/%04d.png
```

## 1. Plan the clip

About 8 s at 24 fps, 4:3. A shape that works: tube powers on (0-0.6 s), product
moves while the camera drifts 40-50 degrees, title types out, one or two brief
tracking glitches, end card, tube collapses.

Animate motion the product can really do (here, the firmware's sweep range and
speed), so an on-screen readout is honest. Label renders of unbuilt things as
prototype or concept.

## 2. Render the frames

Use the `engineering-render` skill for lighting and materials. For video:

- Render low (720x540, about 20 samples, denoised). The effect hides detail.
- Set `scene.render.use_persistent_data = True`.
- Use a dark backdrop and keep the subject large; small detail vanishes.
- Animate an empty that parents every moving part, and move the camera per frame.
- Write `media/frames/0000.png`, `0001.png`, ... Test three frames spread across the
  clip, through the effect, and look at them before rendering them all.

## 3. Apply the effect

```sh
python3 "$SKILL/scripts/crt.py" media/frames media/stills media/text.json --stills 20,100,180
python3 "$SKILL/scripts/crt.py" media/frames media/out.mp4 media/text.json
```

Needs FFmpeg with libx264, NumPy and Pillow 10.1+. Run with ordinary Python 3. Use a new target for each pass. For sparse previews set frames to the planned total (default 192); choose indices inside that clip. Full input must be contiguous 4:3 RGB PNGs from 0000. All fields of `media/text.json` are optional:

```json
{"title": "ACME  WIDGET", "end": ["ONE JOINT.", "PROTOTYPE RENDER"],
 "channel": "CH 03", "frames": 192,
 "glitches": [[2.55, 0.25], [5.9, 0.2]]}
```

Optional `readout` needs one sourced string per frame. Never invent telemetry. Use an empty glitches list to suppress tracking faults. For a clean, silent master or seamless website loop, skip CRT post and encode separately:

```sh
ffmpeg -n -framerate 24 -start_number 0 -i media/frames/%04d.png -an -c:v libx264 -crf 17 -pix_fmt yuv420p -movflags +faststart media/clean.mp4
```

For a loop sample N distinct poses over one period, not a duplicated endpoint. Keep tube transitions, noise, cut titles and glitch flashes out of that range.

What sells the look, in order: soft luma with much softer chroma, scanlines and
phosphor stripes, curved glass with dark corners, bloom, noise, then faults
(colour fringing, jitter, tracking bands). Faults should be brief; constant
glitching hides the product. Audio is mains hum, hiss and a power-on thump.

## 4. Check and deliver

For **each** delivered MP4, save a probe report and inspect a contact sheet. Substitute `clean` for `out` for the clean master. Adjust sampling and tile count to cover the actual clip.

```sh
ffprobe -v error -count_frames -show_streams -show_format -of json media/out.mp4 > media/out.probe.json
ffmpeg -n -i media/out.mp4 -vf "select='not(mod(n,32))',scale=480:360,tile=3x2" -frames:v 1 media/out.sheet.png
```

Stills do not prove motion or sound are right, so say what you did not check.

## Keep the machine usable

Renders and solvers can take several GB each. Run one Blender job at a time,
use two effect workers, and run long jobs in the background. If you stop a
script on a time limit, check that the programs it launched stopped too.

## Required artifacts and acceptance checks

- **Source:** retain the shot plan, animation driver and scene with assets or original clip/sequence reference and extraction settings. Keep the complete clean sequence in `media/frames/`. Verify zero-based numbering without gaps, count N, consistent dimensions and RGB mode. For CRT retain `media/text.json`, readout sources if used, helper version or hash and preview stills in `media/stills/`.
- **Outputs:** deliver `media/out.mp4` for CRT, `media/clean.mp4` for clean or loop requests, both when requested. Include each probe JSON and sheet PNG. Compare decoded video count to N, fps to 24, duration to N/24 (within one frame), dimensions to the intended output and streams to the soundtrack plan (clean is silent).
- **Playback:** watch each export at normal speed; check motion against the design, concept disclosures, drift, aliasing, flashes and readable text. Listen for sync and clipping when audio is present. For loops check repeated playback across the seam. Record a usable loop range or explain why none exists.

List actual artifact paths, source identity (revision or file and SHA-256), tool versions, exact rerun commands, measured results and visual checks in that entry. Mark **BLOCKED** if a required artifact or check is missing, failed or unverified; state what exists, what was not checked and the next fix. Mark **READY** only after all required checks pass. Pass the clean master or selected CRT segment to engineering-web-gif. Do not publish automatically.
