"""Make a small, silent, looping website GIF and a static poster from local footage."""
import argparse
import math
import subprocess
import tempfile
from pathlib import Path

from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('output', type=Path, help='new .gif path; also writes a sibling .jpg')
    parser.add_argument('--start', type=float, default=0)
    parser.add_argument('--seconds', type=float, default=2)
    parser.add_argument('--width', type=int, default=360)
    parser.add_argument('--max-kib', type=int, default=500)
    args = parser.parse_args()
    dest = args.output.resolve()
    poster = dest.with_suffix('.jpg')
    if not args.video.is_file() or dest.suffix.lower() != '.gif' or dest.exists() or poster.exists():
        parser.error('Provide a local video and unused .gif and .jpg paths')
    if not (0 <= args.start < math.inf and 0.5 <= args.seconds <= 6 and 120 <= args.width <= 960 and args.max_kib > 0):
        parser.error('Use nonnegative start, 0.5–6 seconds, 120–960 px and positive budget')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        clip = Path(tmp) / 'clip.gif'
        for scale, fps, colors in [(1, 12, 128), (1, 10, 80), (.85, 10, 64), (.7, 8, 48), (.55, 8, 32)]:
            width = max(120, int(args.width * scale))
            filters = (f"fps={fps},scale='min(iw,{width})':-2:flags=lanczos,split[a][b];"
                       f"[a]palettegen=max_colors={colors}:reserve_transparent=0[p];"
                       "[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle")
            subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-ss', str(args.start),
                            '-t', str(args.seconds), '-i', str(args.video.resolve()), '-an',
                            '-vf', filters, '-loop', '0', str(clip)], check=True)
            size = clip.stat().st_size
            print(f'{width}px cap, {fps} fps, {colors} colors: {size} bytes')
            if size > args.max_kib * 1024:
                continue
            with Image.open(clip) as image:
                if image.n_frames < 2 or image.info.get('loop') != 0:
                    parser.error('No looping animation; check input range')
                duration = 0
                for i in range(image.n_frames):
                    image.seek(i)
                    image.load()
                    duration += image.info.get('duration', 0)
                if abs(duration / 1000 - args.seconds) > 1 / fps + .02:
                    parser.error('Clip duration mismatch; check source length and start')
                image.seek(image.n_frames // 2)
                with poster.open('xb') as stream:
                    image.convert('RGB').save(stream, format='JPEG', quality=88, optimize=True)
                print(f'{image.width}x{image.height}, {image.n_frames} frames, {duration} ms')
            with dest.open('xb') as stream:
                stream.write(clip.read_bytes())
            print('Wrote', dest, 'and', poster)
            return
    parser.error('Over budget: shorten the clip or use cleaner footage without CRT noise')


if __name__ == '__main__':
    main()
