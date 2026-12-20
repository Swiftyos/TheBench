"""Give a folder of 4:3 frames (0000.png, ...) an analogue CRT look.

python crt.py FRAMES_DIR OUT.mp4 [text.json]
python crt.py FRAMES_DIR STILLS_DIR [text.json] --stills 20,100,180
"""

import json
import subprocess
import sys
import tempfile
import wave
from functools import partial
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FPS = 24
W, H = 1440, 1080
def mono(size):
    for path, index in (("/System/Library/Fonts/Menlo.ttc", 1), ("DejaVuSansMono-Bold.ttf", 0), ("consola.ttf", 0)):
        try:
            return ImageFont.truetype(path, size, index=index)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def osd(img, f, cfg):
    """On-screen display text, as a camcorder or TV would burn it in."""
    layer = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(layer)
    big, small = mono(46), mono(32)
    t = f / FPS
    end_at = cfg["frames"] / FPS - 1.8
    if t > 0.7:
        d.text((90, 72), "PLAY \u25b6", font=big, fill=(225, 255, 225))
        d.text((W - 90, 72), cfg.get("channel", "CH 03"), font=big, fill=(225, 255, 225), anchor="ra")
        if cfg.get("readout"):
            text = cfg["readout"][min(f, len(cfg["readout"]) - 1)]
            d.text((90, H - 110), text, font=small, fill=(225, 255, 225))
        d.text((W - 90, H - 110), f"0:00:{int(t):02d}:{f % FPS:02d}", font=small, fill=(225, 255, 225), anchor="ra")
    shown = cfg.get("title", "")[: max(0, int((t - 1.2) * 18))]  # types itself out
    if shown and t < min(4.6, end_at):
        d.text((90, H - 190), shown, font=big, fill=(255, 255, 255))
    lines = cfg.get("end", [])
    if lines and t > end_at:
        d.text((90, H - 232), lines[0], font=big, fill=(255, 255, 255))
        for line in lines[1:2]:
            d.text((90, H - 174), line, font=small, fill=(255, 200, 90))
    a = np.asarray(layer, np.float32) / 255
    return 1 - (1 - img) * (1 - a * 0.92)


def sample(img, x, y):
    return img[np.clip(y, 0, H - 1).astype(np.int32), np.clip(x, 0, W - 1).astype(np.int32)]


def process(f, cfg):
    rng = np.random.default_rng(f)
    src = Image.open(Path(cfg["source"]) / f"{f:04d}.png").convert("RGB").resize((W, H), Image.LANCZOS)
    img = np.asarray(src, np.float32) / 255
    img = osd(img, f, cfg)

    # limited analogue bandwidth: soft luma, much softer and late chroma
    im = Image.fromarray((img * 255).astype(np.uint8)).convert("YCbCr")
    y, cb, cr = im.split()
    y = y.resize((W // 2, H), Image.BILINEAR).resize((W, H), Image.BICUBIC)
    cb, cr = (c.resize((W // 7, H // 2), Image.BILINEAR).resize((W, H), Image.BILINEAR) for c in (cb, cr))
    img = np.asarray(Image.merge("YCbCr", (y, cb, cr)).convert("RGB"), np.float32) / 255
    img[:, :, 0] = np.roll(img[:, :, 0], 4, axis=1)
    img[:, :, 2] = np.roll(img[:, :, 2], -4, axis=1)

    # tracking faults and line jitter
    shift = rng.normal(0, 0.6, H)
    for start, length in cfg["glitches"]:
        if start <= f / FPS < start + length:
            top = int(rng.uniform(0.2, 0.75) * H)
            band = slice(top, top + 110)
            shift[band] += rng.normal(34, 14, len(shift[band]))
            img[band] += rng.random((len(shift[band]), W, 1)) ** 6 * 0.7
    xx, yy = np.meshgrid(np.arange(W), np.arange(H))
    img = sample(img, xx + shift[:, None], yy)

    # bloom: bright areas spill into their surroundings
    glow = Image.fromarray((np.clip(img - 0.45, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))
    img = 1 - (1 - img) * (1 - np.asarray(glow, np.float32) / 255 * 0.9)
    ghost = np.roll(img, 22, axis=1)
    img = img + ghost * 0.05

    # noise, rolling bar, scanlines, phosphor stripes, mains flicker
    img += rng.normal(0, 0.028, (H, W, 1))
    bar = (f / FPS * 0.23) % 1.3 - 0.15
    img *= (1 + 0.09 * np.exp(-(((yy / H) - bar) / 0.06) ** 2))[:, :, None]
    img *= (0.77 + 0.23 * np.sin(np.pi * ((yy % 4) + 0.5) / 4))[:, :, None] * 1.1
    mask = np.full((W, 3), 0.86, np.float32)
    for c in range(3):
        mask[c::3, c] = 1.14
    img *= mask[None] * (1.04 + 0.025 * np.sin(f * 2.4))

    # curved glass with dark corners
    nx, ny = xx / W * 2 - 1, yy / H * 2 - 1
    bx, by = nx * (1 + 0.045 * ny * ny), ny * (1 + 0.065 * nx * nx)
    inside = (np.abs(bx) <= 1) & (np.abs(by) <= 1)
    img = sample(img, (bx + 1) / 2 * W, (by + 1) / 2 * H)
    edge = np.clip((1 - np.abs(bx) ** 12) * (1 - np.abs(by) ** 12), 0, 1)
    img *= (edge * (1 - 0.28 * (nx * nx + ny * ny) / 2) * inside)[:, :, None]

    # the tube warms up at the start and collapses at the end
    t, end = f / FPS, (cfg["frames"] - 1 - f) / FPS
    open_ = min(np.clip((t - 0.08) / 0.5, 0, 1), np.clip(end / 0.35, 0, 1))
    if open_ < 1:
        half_h = max(2, int(H / 2 * open_ ** 2))
        squeezed = np.zeros_like(img)
        small = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((W, half_h * 2))
        squeezed[H // 2 - half_h: H // 2 + half_h] = np.asarray(small, np.float32) / 255
        line = np.exp(-(((yy - H / 2) / (half_h + 3)) ** 2)) * np.exp(-(nx / 0.8) ** 8)
        img = squeezed * (0.3 + 0.7 * open_) + (line * (1 - open_) * (t > 0.04))[:, :, None]

    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))


def write(f, cfg, out):
    process(f, cfg).save(Path(out) / f"{f:04d}.png", compress_level=1)


def soundtrack(path, frames, glitches, rate=48000):
    """Quiet mains hum and hiss, a power-on thump, static on the tracking faults."""
    rng = np.random.default_rng(1)
    t = np.arange(int(frames / FPS * rate)) / rate
    a = 0.035 * np.sin(2 * np.pi * 50 * t) + 0.015 * np.sin(2 * np.pi * 150 * t) + rng.normal(0, 0.006, t.size)
    a += 0.5 * np.sin(2 * np.pi * 70 * t) * np.exp(-((t - 0.12) / 0.06) ** 2)
    for start, length in [*glitches, (frames / FPS - 0.38, 0.12)]:
        a += rng.normal(0, 0.09, t.size) * ((t >= start) & (t < start + length))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


def main():
    args = sys.argv[1:]
    stills = []
    if "--stills" in args:
        i = args.index("--stills")
        stills = [int(n) for n in args[i + 1].split(",")]
        args = args[:i]
    source, target = Path(args[0]), Path(args[1])
    cfg = json.loads(Path(args[2]).read_text()) if len(args) > 2 else {}
    cfg["source"] = str(source)
    files = [p for p in source.glob("*.png") if p.stem.isdecimal()]
    count = cfg.get("frames", 192 if stills else len(files))
    if not isinstance(count, int) or count < 1 or (not stills and count != len(files)):
        sys.exit("Check frame count and numbered PNGs")
    cfg["frames"] = count
    if cfg.get("readout") and len(cfg["readout"]) != count:
        sys.exit("Provide exactly one readout per frame or omit readout")
    if target.exists():
        sys.exit("Choose a fresh output path")
    size = None
    for f in stills or range(count):
        path = source / f"{f:04d}.png"
        if not 0 <= f < count or not path.is_file():
            sys.exit(f"Missing or out-of-range frame: {path}")
        with Image.open(path) as im:
            if im.width * 3 != im.height * 4 or (size and im.size != size):
                sys.exit(f"Expected consistent 4:3 frames: {path}")
            size = im.size
    cfg.setdefault("glitches", [[2.55, 0.25], [5.9, 0.2]])

    with tempfile.TemporaryDirectory() as tmp, Pool(2) as pool:
        out = target if stills else Path(tmp)
        out.mkdir(parents=True, exist_ok=True)
        pool.map(partial(write, cfg=cfg, out=str(out)), stills or range(cfg["frames"]))
        if stills:
            return
        audio = out / "audio.wav"
        soundtrack(audio, cfg["frames"], cfg["glitches"])
        subprocess.run(["ffmpeg", "-n", "-loglevel", "error", "-framerate", str(FPS),
                        "-i", str(out / "%04d.png"), "-i", str(audio),
                        "-c:v", "libx264", "-crf", "20", "-preset", "slow", "-pix_fmt", "yuv420p",
                        "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart",
                        str(target)], check=True)
        print("wrote", target)


if __name__ == "__main__":
    main()
