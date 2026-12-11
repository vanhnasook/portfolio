"""Build a face-locked, seamless portrait transition reel.

Every scene keeps the face at the exact same pixel position, so only the
"world" around it changes: real photo -> cutout on cream grid -> warm studio
-> CMYK halftone -> riso duotone -> broadcast noir -> back to the real photo
(seamless loop). Scenes are rendered as stills, then ffmpeg joins them with
xfade transitions and one continuous "breathing" camera push.

Usage:
    python tools/portrait/build-transition-reel.py [output_dir]
"""

from __future__ import annotations

import math
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PORTRAIT_DIR = ROOT / "public" / "portrait"
SOURCE_PHOTO = ROOT.parent / "portfolio" / "portrait.jpg"
DEFAULT_OUT = ROOT.parent / "portrait-transition"

CREAM = (255, 253, 243)
VERMILION = (255, 99, 0)
MARIGOLD = (255, 199, 0)
ESPRESSO = (42, 31, 26)

FPS = 30
HOLD = 1.6  # seconds each look stays fully visible
FADE = 0.9  # seconds per transition

# (scene file stem, xfade transition INTO the next scene)
SEQUENCE = [
    ("01-real", "fade"),  # background dissolves away, face stays put
    ("02-cream-grid", "circleopen"),  # warm light blooms out from the face
    ("03-warm-studio", "pixelize"),  # pixels re-form as halftone dots
    ("04-halftone", "radial"),  # clock-wipe like a riso drum turning
    ("05-duotone", "fadegrays"),  # colour drains into broadcast noir
    ("06-noir", "fadewhite"),  # studio flash returns to the real photo
]


def require(path: Path) -> Path:
    if not path.exists():
        raise FileNotFoundError(f"Missing required asset: {path}")
    return path


def find_offset(cutout: Image.Image, full: Image.Image) -> tuple[int, int]:
    """Locate the cutout crop inside the 800x800 source (coarse-to-fine SSD on opaque pixels)."""
    cw, ch = cutout.size
    fw, fh = full.size
    if cw > fw or ch > fh:
        raise ValueError("Cutout is larger than the source photo; cannot align.")

    c_arr = np.asarray(cutout.convert("RGBA"), dtype=np.float32)
    f_gray = np.asarray(full.convert("L"), dtype=np.float32)
    mask = c_arr[..., 3] > 230
    c_gray = 0.299 * c_arr[..., 0] + 0.587 * c_arr[..., 1] + 0.114 * c_arr[..., 2]

    def score(x: int, y: int, step: int) -> float:
        win = f_gray[y : y + ch : step, x : x + cw : step]
        m = mask[::step, ::step]
        diff = win[m] - c_gray[::step, ::step][m]
        diff -= diff.mean()  # ignore the cutout's global warm grade
        return float(np.mean(diff * diff))

    best = (0, 0)
    best_s = math.inf
    for y in range(0, fh - ch + 1, 2):
        for x in range(0, fw - cw + 1, 2):
            s = score(x, y, 4)
            if s < best_s:
                best_s, best = s, (x, y)
    bx, by = best
    for y in range(max(0, by - 2), min(fh - ch, by + 2) + 1):
        for x in range(max(0, bx - 2), min(fw - cw, bx + 2) + 1):
            s = score(x, y, 1)
            if s < best_s:
                best_s, best = s, (x, y)
    print(f"[align] cutout offset in source = {best}, residual = {best_s:.1f}")
    return best


def cream_grid(size: tuple[int, int]) -> Image.Image:
    w, h = size
    img = Image.new("RGB", size, CREAM)
    draw = ImageDraw.Draw(img)
    step = 46
    for gx in range(0, w, step):
        draw.line([(gx, 0), (gx, h)], fill=(255, 214, 180), width=1)
    for gy in range(0, h, step):
        draw.line([(0, gy), (w, gy)], fill=(255, 214, 180), width=1)
    return img


def warm_studio(size: tuple[int, int]) -> Image.Image:
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = w * 0.5, h * 0.36
    d = np.sqrt(((xx - cx) / w) ** 2 + ((yy - cy) / h) ** 2) / 0.75
    t = np.clip(d, 0.0, 1.0)[..., None]
    inner = np.array(MARIGOLD, dtype=np.float32)
    mid = np.array(VERMILION, dtype=np.float32)
    outer = np.array(ESPRESSO, dtype=np.float32) * 1.6
    rgb = np.where(t < 0.55, inner + (mid - inner) * (t / 0.55), mid + (outer - mid) * ((t - 0.55) / 0.45))
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def dot_field(size: tuple[int, int]) -> Image.Image:
    """Marigold print sheet with vermilion halftone dots that grow toward the edges."""
    w, h = size
    img = Image.new("RGB", size, MARIGOLD)
    draw = ImageDraw.Draw(img)
    step = 18
    cx, cy = w * 0.5, h * 0.38
    max_d = math.hypot(w * 0.5, h * 0.62)
    for gy in range(0, h + step, step):
        shift = (gy // step) % 2 * step / 2
        for gx in range(0, w + step, step):
            px = gx + shift
            r = 1.0 + 6.5 * min(1.0, math.hypot(px - cx, gy - cy) / max_d)
            draw.ellipse([px - r, gy - r, px + r, gy + r], fill=VERMILION)
    return img


def soft_shadow(cutout: Image.Image, offset: tuple[int, int], blur: int, opacity: float) -> Image.Image:
    alpha = cutout.getchannel("A").filter(ImageFilter.GaussianBlur(blur))
    alpha = alpha.point(lambda v: int(v * opacity))
    shadow = Image.new("RGBA", cutout.size, (*ESPRESSO, 0))
    shadow.putalpha(alpha)
    layer = Image.new("RGBA", cutout.size, (0, 0, 0, 0))
    layer.paste(shadow, offset, shadow)
    return layer


def on_background(bg: Image.Image, cutout: Image.Image, shadow_opacity: float) -> Image.Image:
    base = bg.convert("RGBA")
    base = Image.alpha_composite(base, soft_shadow(cutout, (10, 14), 18, shadow_opacity))
    base = Image.alpha_composite(base, cutout)
    return base.convert("RGB")


def build_scenes(work: Path) -> list[Path]:
    cutout = Image.open(require(PORTRAIT_DIR / "vanhnasook-cutout.png")).convert("RGBA")
    full = Image.open(require(PORTRAIT_DIR / "vanhnasook-cutout-full.png")).convert("RGBA")
    photo = Image.open(require(SOURCE_PHOTO)).convert("RGB")
    if photo.size != full.size:
        photo = photo.resize(full.size, Image.Resampling.LANCZOS)

    x, y = find_offset(cutout, full)
    size = cutout.size
    real = photo.crop((x, y, x + size[0], y + size[1]))

    scenes = {
        "01-real": real,
        "02-cream-grid": on_background(cream_grid(size), cutout, 0.28),
        "03-warm-studio": on_background(warm_studio(size), cutout, 0.45),
        "04-halftone": on_background(
            dot_field(size), Image.open(require(PORTRAIT_DIR / "vanhnasook-halftone.png")).convert("RGBA"), 0.35
        ),
        "05-duotone": on_background(
            Image.new("RGB", size, ESPRESSO), Image.open(require(PORTRAIT_DIR / "vanhnasook-duotone.png")).convert("RGBA"), 0.0
        ),
        "06-noir": on_background(
            Image.new("RGB", size, (18, 16, 15)), Image.open(require(PORTRAIT_DIR / "vanhnasook-noir.png")).convert("RGBA"), 0.0
        ),
    }

    paths: list[Path] = []
    for stem, _ in SEQUENCE:
        img = scenes[stem]
        if img.size != size:
            raise ValueError(f"Scene {stem} is {img.size}, expected {size}; faces would not line up.")
        if img.mode == "RGBA":
            img = on_background(Image.new("RGB", size, ESPRESSO), img, 0.0)
        out = work / f"{stem}.png"
        img.convert("RGB").save(out)
        paths.append(out)
    return paths


def contact_sheet(paths: list[Path], out: Path) -> None:
    thumbs = [Image.open(p).resize((338, 391), Image.Resampling.LANCZOS) for p in paths]
    sheet = Image.new("RGB", (338 * len(thumbs), 391), CREAM)
    for i, t in enumerate(thumbs):
        sheet.paste(t, (338 * i, 0))
    sheet.save(out)


def run_ffmpeg(args: list[str]) -> None:
    exe = shutil.which("ffmpeg")
    if exe is None:
        raise RuntimeError("ffmpeg is not on PATH.")
    result = subprocess.run([exe, "-y", "-hide_banner", "-loglevel", "error", *args], capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg failed:\n{result.stderr}")


def render(paths: list[Path], out: Path, width: int, height: int, crf: int) -> None:
    """Join scenes (+ first scene again for a seamless loop) with xfade and a continuous camera push."""
    clips = paths + [paths[0]]
    seg = HOLD + FADE
    inputs: list[str] = []
    for i, p in enumerate(clips):
        dur = seg if i < len(clips) - 1 else HOLD
        inputs += ["-loop", "1", "-t", f"{dur + FADE:.3f}", "-framerate", str(FPS), "-i", str(p)]

    # Pre-scale each still to 2x target so the later push stays sharp, face centred.
    pre_w, pre_h = width * 2, height * 2
    filters = []
    for i in range(len(clips)):
        filters.append(
            f"[{i}:v]scale={pre_w}:{pre_h}:force_original_aspect_ratio=increase,"
            f"crop={pre_w}:{pre_h}:(iw-{pre_w})/2:0,setsar=1,format=yuv420p[s{i}]"
        )

    prev = "s0"
    offset = 0.0
    for i in range(1, len(clips)):
        transition = SEQUENCE[i - 1][1]
        offset += seg if i == 1 else seg
        label = f"x{i}"
        filters.append(
            f"[{prev}][s{i}]xfade=transition={transition}:duration={FADE}:offset={offset - FADE + 0.0:.3f}[{label}]"
        )
        prev = label

    total = seg * (len(clips) - 1) + HOLD
    frames = int(total * FPS)
    # One unbroken "breathing" push across every cut: zooms in and settles back to 1.0 at the loop point.
    zoom = f"1+0.06*sin(PI*on/{frames})"
    filters.append(
        f"[{prev}]zoompan=z='{zoom}':d=1:x='iw/2-(iw/zoom/2)':y='ih*0.40-(ih/zoom*0.40)':"
        f"s={width}x{height}:fps={FPS},noise=alls=2:allf=t,format=yuv420p[v]"
    )

    run_ffmpeg(
        [
            *inputs,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[v]",
            "-t",
            f"{total:.3f}",
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            str(crf),
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(out),
        ]
    )
    print(f"[render] {out.name} {width}x{height} {total:.1f}s")


def main() -> None:
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT
    work = out_dir / "scenes"
    work.mkdir(parents=True, exist_ok=True)

    paths = build_scenes(work)
    contact_sheet(paths, out_dir / "scenes-contact-sheet.png")
    render(paths, out_dir / "portrait-transition-4x5-1080.mp4", 1080, 1350, 20)
    render(paths, out_dir / "portrait-transition-web-720.mp4", 720, 900, 26)


if __name__ == "__main__":
    main()
