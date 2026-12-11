"""Render native 9:16 key frames (1080x1920) for Google Flow 3D transitions.

Every frame keeps the face at the same pixel position so Flow's start/end
frames line up. Reuses the scene backgrounds from build-transition-reel.py.

Usage:
    python tools/portrait/build-flow-frames.py [output_dir]
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("reel", HERE / "build-transition-reel.py")
if spec is None or spec.loader is None:
    raise ImportError("Cannot load build-transition-reel.py")
reel = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reel)

W, H = 1080, 1920
SCALE = 1.6875  # 800px source -> 1350px, face width fills ~half the frame
SRC_X = -135  # centre the 1350px source horizontally
SRC_Y = H - int(800 * SCALE)  # source bottom sits on the frame bottom


def place(layer: Image.Image, offset: tuple[int, int]) -> tuple[Image.Image, tuple[int, int]]:
    w, h = layer.size
    scaled = layer.resize((round(w * SCALE), round(h * SCALE)), Image.Resampling.LANCZOS)
    return scaled, (SRC_X + round(offset[0] * SCALE), SRC_Y + round(offset[1] * SCALE))


def compose(bg: Image.Image, cutout: Image.Image, offset: tuple[int, int], shadow: float) -> Image.Image:
    layer, pos = place(cutout, offset)
    base = bg.convert("RGBA")
    if shadow > 0:
        sh = reel.soft_shadow(layer, (0, 0), 30, shadow)
        base.alpha_composite(sh, (pos[0] + 16, pos[1] + 22))
    base.alpha_composite(layer, pos)
    return base.convert("RGB")


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else reel.DEFAULT_OUT / "flow-3d" / "frames"
    out.mkdir(parents=True, exist_ok=True)
    d = reel.PORTRAIT_DIR
    cutout = Image.open(reel.require(d / "vanhnasook-cutout.png")).convert("RGBA")
    full = Image.open(reel.require(d / "vanhnasook-cutout-full.png")).convert("RGBA")
    photo = Image.open(reel.require(reel.SOURCE_PHOTO)).convert("RGB").resize(full.size, Image.Resampling.LANCZOS)
    offset = reel.find_offset(cutout, full)

    real = Image.new("RGB", (W, H), (255, 255, 255))
    p, pos = place(photo, (0, 0))
    real.paste(p, pos)

    size = (W, H)
    frames = {
        "01-real": real,
        "02-cream-grid": compose(reel.cream_grid(size), cutout, offset, 0.28),
        "03-warm-studio": compose(reel.warm_studio(size), cutout, offset, 0.45),
        "04-halftone": compose(reel.dot_field(size), Image.open(d / "vanhnasook-halftone.png").convert("RGBA"), offset, 0.35),
        "05-duotone": compose(Image.new("RGB", size, reel.ESPRESSO), Image.open(d / "vanhnasook-duotone.png").convert("RGBA"), offset, 0.0),
        "06-noir": compose(Image.new("RGB", size, (18, 16, 15)), Image.open(d / "vanhnasook-noir.png").convert("RGBA"), offset, 0.0),
    }
    for name, img in frames.items():
        path = out / f"{name}-9x16.png"
        img.save(path)
        print(f"[frame] {path}")


if __name__ == "__main__":
    main()
