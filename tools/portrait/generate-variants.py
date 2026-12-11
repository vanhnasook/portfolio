"""Generate studio editorial portrait variants from the clean transparent cutout.

Creates 100% authentic, art-directed treatments of Vanhnasook's real face so every
storytelling slide has a distinct graphic-design & broadcast personality without
altering facial likeness:

1. vanhnasook-duotone.{png,webp}  - 3-stop Risograph Print (Espresso -> Vermilion -> Cream)
2. vanhnasook-halftone.{png,webp} - Swiss Magazine Pop-Art (Warm Color + 45deg Halftone Screen)
3. vanhnasook-noir.{png,webp}     - 35mm Broadcast Silver-Gelatin Monochrome
4. vanhnasook-badge.{png,webp}    - Tight 240x240 head-and-collar avatar for Slide Rail & Seals
5. tools/portrait/variants-qa.png - Visual contact sheet to verify every variant cleanly
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance


def parse_args() -> argparse.Namespace:
    root = Path(__file__).resolve().parents[2]
    parser = argparse.ArgumentParser(description="Generate editorial portrait art variants.")
    parser.add_argument(
        "--cutout",
        type=Path,
        default=root / "public" / "portrait" / "vanhnasook-cutout.png",
        help="Input transparent bust cutout PNG.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=root / "public" / "portrait",
        help="Output directory for generated variants.",
    )
    parser.add_argument(
        "--qa",
        type=Path,
        default=Path(__file__).resolve().parent / "variants-qa.png",
        help="Output path for visual inspection contact sheet.",
    )
    return parser.parse_args()


def compute_luminance(rgb: np.ndarray) -> np.ndarray:
    """Rec.709 perceptual luminance normalized to [0, 1]."""
    return (0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]) / 255.0


def build_duotone_risograph(img: Image.Image) -> Image.Image:
    """3-stop editorial Risograph duotone: Espresso (#2A1F1A) -> Vermilion (#FF6300) -> Cream (#FFFDF3)."""
    arr = np.array(img, dtype=np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3]

    luma = compute_luminance(rgb)
    # Gentle S-curve for graphic clarity while preserving facial micro-detail
    luma = np.clip((luma - 0.04) / 0.90, 0.0, 1.0)
    luma = np.power(luma, 0.92)

    # 3 editorial color stops
    c_dark = np.array([42.0, 31.0, 26.0], dtype=np.float32)      # #2A1F1A Espresso
    c_mid = np.array([255.0, 99.0, 0.0], dtype=np.float32)       # #FF6300 Vermilion
    c_light = np.array([255.0, 248.0, 224.0], dtype=np.float32)  # Warm Cream Highlight

    # Piecewise linear interpolation with smooth pivot at 0.52
    pivot = 0.52
    t_low = np.clip(luma / pivot, 0.0, 1.0)[..., None]
    t_high = np.clip((luma - pivot) / (1.0 - pivot), 0.0, 1.0)[..., None]

    low_rgb = c_dark * (1.0 - t_low) + c_mid * t_low
    high_rgb = c_mid * (1.0 - t_high) + c_light * t_high
    mapped = np.where(luma[..., None] < pivot, low_rgb, high_rgb)

    # Subtle deterministic risograph ink grain
    rng = np.random.default_rng(202601)
    grain = rng.normal(0.0, 4.2, size=luma.shape).astype(np.float32)[..., None]
    mapped = np.clip(mapped + grain, 0.0, 255.0)

    out = np.zeros_like(arr)
    out[..., :3] = mapped
    out[..., 3] = alpha
    return Image.fromarray(out.astype(np.uint8), mode="RGBA")


def build_halftone_magazine(img: Image.Image) -> Image.Image:
    """Swiss magazine pop-art halftone: crisp authentic portrait blended with a 45deg print screen."""
    rgb_img = img.convert("RGB")
    alpha = img.getchannel("A")

    # Punchy print-magazine contrast and saturation
    rgb_img = ImageEnhance.Contrast(rgb_img).enhance(1.16)
    rgb_img = ImageEnhance.Color(rgb_img).enhance(1.14)
    rgb_img = ImageEnhance.Sharpness(rgb_img).enhance(1.18)

    rgb = np.array(rgb_img, dtype=np.float32)
    h, w, _ = rgb.shape
    luma = compute_luminance(rgb)

    # Build a crisp 45-degree rotated circular halftone dot screen (cell spacing ~7px)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    angle = np.deg2rad(38.0)
    cos_a, sin_a = np.cos(angle), np.sin(angle)
    u = xx * cos_a - yy * sin_a
    v = xx * sin_a + yy * cos_a

    cell = 6.5
    cu = (u / cell) - np.floor(u / cell) - 0.5
    cv = (v / cell) - np.floor(v / cell) - 0.5
    dist = np.sqrt(cu * cu + cv * cv)

    # Larger dots in darker regions, vanishing cleanly in bright skin highlights
    darkness = np.clip(1.0 - luma, 0.0, 1.0)
    radius = 0.52 * np.power(darkness, 0.72)
    dot_mask = np.clip((radius - dist) / 0.09, 0.0, 1.0)[..., None]

    # Blend Espresso/Vermilion ink dots gently (stronger on suit & shadow contours, delicate on face)
    ink_color = np.array([48.0, 28.0, 20.0], dtype=np.float32)
    # Keep facial highlight regions ultra clean; emphasize print screen on shadows & midtones
    screen_strength = np.where(luma[..., None] > 0.68, 0.14, 0.28)
    halftoned = rgb * (1.0 - dot_mask * screen_strength) + ink_color * (dot_mask * screen_strength)

    # Subtle warm marigold paper tint on brightest speculars
    hi = np.clip((luma - 0.78) / 0.22, 0.0, 1.0)[..., None]
    halftoned[..., 0] = np.clip(halftoned[..., 0] + hi[..., 0] * 10.0, 0, 255)
    halftoned[..., 1] = np.clip(halftoned[..., 1] + hi[..., 0] * 6.0, 0, 255)
    halftoned[..., 2] = np.clip(halftoned[..., 2] - hi[..., 0] * 6.0, 0, 255)

    out_img = Image.fromarray(np.clip(halftoned, 0, 255).astype(np.uint8), mode="RGB")
    out_img.putalpha(alpha)
    return out_img


def build_broadcast_noir(img: Image.Image) -> Image.Image:
    """35mm Broadcast silver-gelatin monochrome with warm editorial cream highlights."""
    arr = np.array(img, dtype=np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3]

    # Slightly red-weighted portrait B&W mix for smooth, flattering skin luminance
    bw = (0.34 * rgb[..., 0] + 0.56 * rgb[..., 1] + 0.10 * rgb[..., 2]) / 255.0

    # Cinematic S-curve contrast
    bw = np.clip((bw - 0.03) / 0.94, 0.0, 1.0)
    bw = bw * bw * (3.0 - 2.0 * bw) * 0.35 + bw * 0.65

    # Warm silver-gelatin split tone: deep charcoal (#1E1917) to warm studio cream (#FFF8EB)
    c_shadow = np.array([30.0, 25.0, 23.0], dtype=np.float32)
    c_highlight = np.array([255.0, 248.0, 234.0], dtype=np.float32)
    toned = c_shadow * (1.0 - bw[..., None]) + c_highlight * bw[..., None]

    # Fine 35mm cinema grain
    rng = np.random.default_rng(202602)
    grain = rng.normal(0.0, 3.6, size=bw.shape).astype(np.float32)[..., None]
    toned = np.clip(toned + grain, 0.0, 255.0)

    out = np.zeros_like(arr)
    out[..., :3] = toned
    out[..., 3] = alpha
    return Image.fromarray(out.astype(np.uint8), mode="RGBA")


def build_face_badge(img: Image.Image, size: int = 240) -> Image.Image:
    """Create a tight square head-and-collar cutout ideal for Slide Rail & Curator Seals."""
    w, h = img.size
    # Focus tightly on the head & collar (upper 78% of bust height), centered horizontally
    crop_side = int(min(w, h * 0.78))
    x0 = max(0, (w - crop_side) // 2)
    y0 = 0
    x1 = min(w, x0 + crop_side)
    y1 = min(h, y0 + crop_side)

    cropped = img.crop((x0, y0, x1, y1)).resize((size, size), Image.Resampling.LANCZOS)

    # Apply crisp circular mask with 2px anti-aliased edge so it sits cleanly inside circular stamps
    arr = np.array(cropped, dtype=np.float32)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = (size - 1) * 0.5
    cy = (size - 1) * 0.5
    r = size * 0.49
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    circle_mask = np.clip((r - dist) / 1.5, 0.0, 1.0)
    arr[..., 3] = arr[..., 3] * circle_mask
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")


def build_qa_sheet(
    original: Image.Image,
    halftone: Image.Image,
    duotone: Image.Image,
    noir: Image.Image,
    badge: Image.Image,
    out_path: Path,
) -> None:
    """Create a 4-panel visual QA sheet on real site backdrop colors."""
    pw, ph = 380, 440
    canvas = Image.new("RGB", (pw * 4, ph), (255, 253, 243))
    draw = ImageDraw.Draw(canvas)

    panels = [
        ("WARM STUDIO", original, (255, 253, 243)),
        ("CMYK HALFTONE", halftone, (255, 199, 0)),
        ("RISO DUOTONE", duotone, (255, 253, 243)),
        ("BROADCAST NOIR", noir, (42, 31, 26)),
    ]

    for idx, (label, pic, bg) in enumerate(panels):
        x_start = idx * pw
        draw.rectangle([x_start, 0, x_start + pw, ph], fill=bg)
        # Hairline grid
        grid_color = (255, 99, 0) if bg != (42, 31, 26) else (90, 74, 66)
        for gx in range(x_start, x_start + pw, 48):
            draw.line([(gx, 0), (gx, ph)], fill=grid_color, width=1)
        for gy in range(0, ph, 48):
            draw.line([(x_start, gy), (x_start + pw, gy)], fill=grid_color, width=1)

        fitted = pic.copy()
        fitted.thumbnail((pw - 52, ph - 82), Image.Resampling.LANCZOS)
        ox = x_start + (pw - fitted.width) // 2
        oy = 46 + (ph - 82 - fitted.height) // 2
        canvas.paste(fitted, (ox, oy), fitted)

        text_color = (255, 253, 243) if bg == (42, 31, 26) else (42, 31, 26)
        draw.text((x_start + 16, 14), label, fill=text_color)

    # Paste mini circular badge on bottom-right corner of Panel 1
    mini = badge.resize((72, 72), Image.Resampling.LANCZOS)
    draw.ellipse([pw - 92, ph - 92, pw - 16, ph - 16], fill=(255, 199, 0), outline=(42, 31, 26), width=2)
    canvas.paste(mini, (pw - 90, ph - 90), mini)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")


def main() -> int:
    args = parse_args()
    if not args.cutout.exists():
        print(f"[variants] ERROR: cutout not found: {args.cutout}", file=sys.stderr)
        return 1

    args.out_dir.mkdir(parents=True, exist_ok=True)
    base = Image.open(args.cutout).convert("RGBA")

    duotone = build_duotone_risograph(base)
    halftone = build_halftone_magazine(base)
    noir = build_broadcast_noir(base)
    badge = build_face_badge(base, size=240)

    outputs = [
        ("vanhnasook-duotone", duotone),
        ("vanhnasook-halftone", halftone),
        ("vanhnasook-noir", noir),
        ("vanhnasook-badge", badge),
    ]

    for stem, image in outputs:
        png_path = args.out_dir / f"{stem}.png"
        webp_path = args.out_dir / f"{stem}.webp"
        image.save(png_path, format="PNG", optimize=True)
        image.save(webp_path, format="WEBP", quality=90, method=6)
        print(
            f"[variants] Saved {stem}: PNG {png_path.stat().st_size:,} B | "
            f"WebP {webp_path.stat().st_size:,} B"
        )

    build_qa_sheet(base, halftone, duotone, noir, badge, args.qa)
    print(f"[variants] Saved QA sheet: {args.qa}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
