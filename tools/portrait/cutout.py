"""Generate clean transparent portrait cutouts from portfolio/portrait.jpg.

Pipeline:
1. Run rembg neural matting (u2net_human_seg / u2net fallback) with alpha matting.
2. Perform white-background color decontamination (un-premultiply light fringe pixels)
   so hair strands and suit shoulders sit crisply on both Cream (#FFFDF3) and Vermilion (#FF6300).
3. Apply a subtle warm editorial color harmony (gentle warmth + micro contrast) matching
   the drinkhumo.it paper-cream & vermilion palette while keeping skin tones authentic.
4. Export:
   - public/portrait/vanhnasook-cutout-full.png : full transparent silhouette
   - public/portrait/vanhnasook-cutout.png      : floating bust cutout with smooth organic
     lower-shoulder contour so it tilts and glides over the grid with zero harsh cropped corners
   - public/portrait/vanhnasook-cutout.webp     : web-optimized WebP
   - tools/portrait/preview-check.png           : QA contact sheet on Cream, Vermilion, and Grid
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from rembg import new_session, remove


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create clean transparent portrait cutouts.")
    parser.add_argument(
        "--source",
        type=Path,
        default=Path(r"E:\Workspace\SoftwareDevelopment\portfolio\portrait.jpg"),
        help="Input portrait JPEG/PNG path.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "public" / "portrait",
        help="Output directory for transparent cutouts.",
    )
    parser.add_argument(
        "--preview",
        type=Path,
        default=Path(__file__).resolve().parent / "preview-check.png",
        help="Output path for visual edge-quality QA contact sheet.",
    )
    return parser.parse_args()


def load_matting_session():
    for model_name in ("isnet-general-use", "u2net_human_seg", "u2net"):
        try:
            print(f"[portrait] Loading rembg model: {model_name}")
            return new_session(model_name), model_name
        except Exception as exc:
            print(f"[portrait] Model {model_name} unavailable ({exc}), trying fallback...")
    raise RuntimeError("No rembg segmentation model could be loaded.")


def defringe_white_halo(rgba: np.ndarray) -> np.ndarray:
    """Remove white studio background bleed from semi-transparent edge pixels."""
    arr = rgba.astype(np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3] / 255.0

    # Identify semi-transparent fringe band (0.04 < alpha < 0.96).
    fringe = (alpha > 0.04) & (alpha < 0.96)
    safe_alpha = np.where(fringe, np.maximum(alpha, 0.15), 1.0)[..., None]

    # Solve C_observed = alpha * C_fg + (1 - alpha) * 255 for C_fg.
    decontaminated = (rgb - (1.0 - alpha[..., None]) * 255.0) / safe_alpha
    decontaminated = np.clip(decontaminated, 0.0, 255.0)

    # Blend decontaminated RGB smoothly into fringe pixels, leaving interior untouched.
    blend_weight = np.where(fringe, np.clip((0.96 - alpha) / 0.72, 0.0, 1.0), 0.0)[..., None]
    out_rgb = rgb * (1.0 - blend_weight) + decontaminated * blend_weight

    # Tighten near-zero alpha noise so background is 100% pure alpha=0.
    clean_alpha = np.where(alpha < 0.05, 0.0, alpha)
    # Slightly firm up soft interior holes (>0.94 -> 1.0) while keeping edge anti-aliasing.
    clean_alpha = np.where(clean_alpha > 0.94, 1.0, clean_alpha)

    result = np.zeros_like(arr)
    result[..., :3] = np.clip(out_rgb, 0.0, 255.0)
    result[..., 3] = np.clip(clean_alpha * 255.0, 0.0, 255.0)
    return result.astype(np.uint8)


def apply_warm_editorial_grade(img: Image.Image) -> Image.Image:
    """Subtle warm paper-magazine finish without altering skin authenticity."""
    rgb = img.convert("RGB")
    alpha = img.getchannel("A")

    # Gentle micro-contrast & color vitality.
    rgb = ImageEnhance.Contrast(rgb).enhance(1.04)
    rgb = ImageEnhance.Color(rgb).enhance(1.05)

    # Subtle warm highlight lift (+4 R, +1.5 G, -3 B on mid/high tones) for cream harmony.
    arr = np.array(rgb, dtype=np.float32)
    luma = (0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]) / 255.0
    warm_mask = np.clip((luma - 0.12) / 0.88, 0.0, 1.0)
    arr[..., 0] = np.clip(arr[..., 0] + 4.0 * warm_mask, 0, 255)
    arr[..., 1] = np.clip(arr[..., 1] + 1.5 * warm_mask, 0, 255)
    arr[..., 2] = np.clip(arr[..., 2] - 3.0 * warm_mask, 0, 255)

    graded = Image.fromarray(arr.astype(np.uint8), mode="RGB")
    graded.putalpha(alpha)
    return graded


def sculpt_floating_bust(img: Image.Image) -> Image.Image:
    """Create a sleek floating editorial bust contour from a frame-cropped shoulders portrait.

    Because the source suit shoulders extend to x=0, x=w-1, and y=h-1, rotating the raw cutout
    in open space would expose flat rectangular photo borders. Sculpting a smooth elliptical
    lower-bust curve removes those flat edge cuts cleanly while keeping head, ears, collar,
    tie, and shoulders 100% crisp and authentic.
    """
    w, h = img.size
    arr = np.array(img, dtype=np.float32)
    alpha = arr[..., 3] / 255.0

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = w * 0.50
    # Center the lower bust ellipse so the upper 62% (entire head/hair/neck/collar) is 100% untouched,
    # and the lower shoulders curve smoothly inward before touching the side/bottom image edges.
    cy = h * 0.56
    rx = w * 0.482
    ry = h * 0.422

    # Normalized ellipse distance in lower hemisphere only.
    dx = (xx - cx) / rx
    dy = np.maximum(0.0, (yy - cy) / ry)
    dist = np.sqrt(dx * dx + dy * dy)

    # Smooth anti-aliased edge transition across ~6px.
    bust_mask = np.clip((1.0 - dist) / 0.018, 0.0, 1.0)
    # Keep upper region completely untouched (head, ears, hair).
    bust_mask = np.where(yy < cy, 1.0, bust_mask)

    # Also add a gentle safety taper within 8px of left/right edges below y=0.62h
    edge_dist = np.minimum(xx, (w - 1) - xx)
    side_guard = np.where(yy > h * 0.60, np.clip((edge_dist - 4.0) / 14.0, 0.0, 1.0), 1.0)

    combined_alpha = alpha * bust_mask * side_guard
    arr[..., 3] = np.clip(combined_alpha * 255.0, 0.0, 255.0)

    # Crop tight around non-transparent pixels with generous breathing padding.
    sculpted = Image.fromarray(arr.astype(np.uint8), mode="RGBA")
    bbox = sculpted.getbbox()
    if bbox is None:
        raise RuntimeError("Sculpted portrait alpha channel is unexpectedly empty.")

    pad = 16
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(w, bbox[2] + pad)
    y1 = min(h, bbox[3] + pad)
    return sculpted.crop((x0, y0, x1, y1))


def build_qa_preview(cutout: Image.Image, out_path: Path) -> None:
    """Render side-by-side edge inspection sheet on Cream Grid, Vermilion, and Dark Espresso."""
    panel_w, panel_h = 460, 520
    canvas = Image.new("RGB", (panel_w * 3, panel_h), (255, 253, 243))
    draw = ImageDraw.Draw(canvas)

    # Panel 1: Cream #FFFDF3 + 1px Vermilion #FF6300 Swiss Grid
    draw.rectangle([0, 0, panel_w, panel_h], fill=(255, 253, 243))
    for gx in range(0, panel_w, 46):
        draw.line([(gx, 0), (gx, panel_h)], fill=(255, 99, 0), width=1)
    for gy in range(0, panel_h, 46):
        draw.line([(0, gy), (panel_w, gy)], fill=(255, 99, 0), width=1)

    # Panel 2: Vermilion #FF6300
    draw.rectangle([panel_w, 0, panel_w * 2, panel_h], fill=(255, 99, 0))

    # Panel 3: Espresso #2A1F1A (extreme test for white halo!)
    draw.rectangle([panel_w * 2, 0, panel_w * 3, panel_h], fill=(42, 31, 26))

    fitted = cutout.copy()
    fitted.thumbnail((panel_w - 60, panel_h - 60), Image.Resampling.LANCZOS)
    ox = (panel_w - fitted.width) // 2
    oy = (panel_h - fitted.height) // 2

    for idx in range(3):
        canvas.paste(fitted, (idx * panel_w + ox, oy), fitted)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")


def main() -> int:
    args = parse_args()
    if not args.source.exists():
        print(f"[portrait] ERROR: source image not found: {args.source}", file=sys.stderr)
        return 1

    args.out_dir.mkdir(parents=True, exist_ok=True)
    source_img = Image.open(args.source).convert("RGBA")
    session, model_name = load_matting_session()

    print(f"[portrait] Running background removal ({model_name}) on {source_img.size}...")
    raw_cut = remove(
        source_img,
        session=session,
        alpha_matting=True,
        alpha_matting_foreground_threshold=245,
        alpha_matting_background_threshold=15,
        alpha_matting_erode_size=8,
        post_process_mask=True,
    )
    if not isinstance(raw_cut, Image.Image):
        raise RuntimeError("rembg did not return a PIL Image.")

    raw_cut = raw_cut.convert("RGBA")
    # Remove any residual white studio halo around dark hair & suit lapel.
    defringed_arr = defringe_white_halo(np.array(raw_cut))
    defringed = Image.fromarray(defringed_arr, mode="RGBA")

    # Smooth alpha slightly (0.45px radius) to avoid jagged pixels without blurring hair.
    a = defringed.getchannel("A").filter(ImageFilter.GaussianBlur(radius=0.45))
    defringed.putalpha(a)

    graded_full = apply_warm_editorial_grade(defringed)
    floating_bust = sculpt_floating_bust(graded_full)

    full_png = args.out_dir / "vanhnasook-cutout-full.png"
    bust_png = args.out_dir / "vanhnasook-cutout.png"
    bust_webp = args.out_dir / "vanhnasook-cutout.webp"

    graded_full.save(full_png, format="PNG", optimize=True)
    floating_bust.save(bust_png, format="PNG", optimize=True)
    floating_bust.save(bust_webp, format="WEBP", quality=92, method=6)
    build_qa_preview(floating_bust, args.preview)

    print(f"[portrait] Saved full cutout : {full_png} ({graded_full.size}, {full_png.stat().st_size:,} bytes)")
    print(f"[portrait] Saved bust PNG    : {bust_png} ({floating_bust.size}, {bust_png.stat().st_size:,} bytes)")
    print(f"[portrait] Saved bust WebP   : {bust_webp} ({floating_bust.size}, {bust_webp.stat().st_size:,} bytes)")
    print(f"[portrait] Saved QA preview  : {args.preview}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
