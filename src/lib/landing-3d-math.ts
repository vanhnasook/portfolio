import { withBase } from './base-url';
import { clamp, easeInOutCubic } from './scrollytelling';

export const HERO_VIDEO_DESKTOP = '/media/videos/portrait-3d-loop.mp4';
export const HERO_VIDEO_MOBILE = '/media/videos/portrait-3d-loop-mobile.mp4';
export const HERO_VIDEO_POSTER = '/media/videos/portrait-3d-loop-poster.webp';
export const LANDING_MOBILE_QUERY = '(max-width: 900px)';

export interface LandingPose {
  x: number;
  y: number;
  s: number;
  rx: number;
  ry: number;
}

export interface PointerTiltOffset {
  rx: number;
  ry: number;
  shiftX: number;
  shiftY: number;
}

export interface TargetPose extends LandingPose {
  activeIndex: number;
}

export interface SectionMetric {
  offsetTop: number;
  offsetHeight: number;
}

export const DEFAULT_POSE: LandingPose = {
  x: 0,
  y: 0,
  s: 1,
  rx: 0,
  ry: 0,
};

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Parses a "x,y,scale,rotateX,rotateY" pose string from a section's data attribute.
 * Falls back to default pose if the string is missing or malformed.
 */
export function parsePose(
  raw: string | undefined,
  fallback: LandingPose = DEFAULT_POSE
): LandingPose {
  if (!raw) return { ...fallback };
  const parts = raw.split(',').map((part) => Number(part.trim()));
  if (parts.length !== 5 || parts.some((n) => !Number.isFinite(n))) {
    return { ...fallback };
  }
  return {
    x: parts[0],
    y: parts[1],
    s: parts[2],
    rx: parts[3],
    ry: parts[4],
  };
}

/**
 * Computes scroll anchor positions where each section owns the 3D video rig.
 * Sections shorter than the viewport center cleanly; taller sections lock at their top
 * so headings never sink beneath the fixed navigation bar.
 */
export function computeSectionAnchors(
  sections: readonly SectionMetric[],
  viewportHeight: number,
  documentHeight: number
): number[] {
  const vh = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 1;
  const docH = Number.isFinite(documentHeight) ? documentHeight : vh;
  const maxScroll = Math.max(0, docH - vh);

  return sections.map((section, index) => {
    if (index === 0) return 0;
    const raw = section.offsetTop + Math.min(0, (section.offsetHeight - vh) / 2);
    return clamp(raw, 0, maxScroll);
  });
}

/**
 * Computes the interpolated target pose for a given scrollY across section anchors.
 * Normal motion spins the 3D frame 360 degrees between sections; reduced motion keeps spin at 0.
 */
export function computeTargetPose(
  scrollY: number,
  anchors: readonly number[],
  poses: readonly LandingPose[],
  reducedMotion: boolean
): TargetPose {
  if (poses.length === 0) {
    return { ...DEFAULT_POSE, activeIndex: 0 };
  }

  const y = Number.isFinite(scrollY) ? scrollY : 0;
  let index = 0;
  while (index < anchors.length - 1 && y >= anchors[index + 1]) {
    index += 1;
  }

  const currentPose = poses[Math.min(index, poses.length - 1)];
  const nextPose = poses[Math.min(index + 1, poses.length - 1)];
  const startAnchor = anchors[index] ?? 0;
  const endAnchor = anchors[index + 1] ?? startAnchor;
  const span = endAnchor - startAnchor;
  const progress = span > 0 ? clamp((y - startAnchor) / span, 0, 1) : 0;
  const eased = easeInOutCubic(progress);
  const spin = reducedMotion ? 0 : (index % 2 === 1 ? -360 : 360) * eased;
  const activeIndex = progress > 0.5 ? Math.min(index + 1, poses.length - 1) : index;

  return {
    x: lerp(currentPose.x, nextPose.x, eased),
    y: lerp(currentPose.y, nextPose.y, eased),
    s: lerp(currentPose.s, nextPose.s, eased),
    rx: lerp(currentPose.rx, nextPose.rx, eased),
    ry: lerp(currentPose.ry, nextPose.ry, eased) + spin,
    activeIndex,
  };
}

/**
 * Time-normalized exponential smoothing so follow speed stays consistent across 30/60/120 Hz screens.
 * Snaps immediately on the first frame or when reduced motion is enabled.
 */
export function stepSmoothedPose(
  current: LandingPose | null,
  target: LandingPose,
  dtMs: number,
  reducedMotion: boolean
): LandingPose {
  if (!current || reducedMotion) {
    return {
      x: target.x,
      y: target.y,
      s: target.s,
      rx: target.rx,
      ry: target.ry,
    };
  }

  const clampedDt = clamp(dtMs, 0, 100);
  const factor = 1 - Math.pow(1 - 0.14, clampedDt / 16.7);

  return {
    x: current.x + (target.x - current.x) * factor,
    y: current.y + (target.y - current.y) * factor,
    s: current.s + (target.s - current.s) * factor,
    rx: current.rx + (target.rx - current.rx) * factor,
    ry: current.ry + (target.ry - current.ry) * factor,
  };
}

export function computeShadowScaleX(rotateYDeg: number, scale: number): number {
  const safeRotate = Number.isFinite(rotateYDeg) ? rotateYDeg : 0;
  const safeScale = Number.isFinite(scale) ? scale : 1;
  return safeScale * Math.max(0.35, Math.abs(Math.cos((safeRotate * Math.PI) / 180)));
}

/**
 * Selects the < 3 MB mobile encode on <= 900px viewports and the 720p master on desktop,
 * prefixed with Astro's BASE_URL when deployed under a subpath such as /portfolio.
 */
export function resolveHeroVideoSrc(isMobile: boolean, baseUrl?: string): string {
  return withBase(isMobile ? HERO_VIDEO_MOBILE : HERO_VIDEO_DESKTOP, baseUrl);
}

/**
 * Computes subtle desktop pointer-reactive 3D tilt & parallax offsets.
 * Disabled on mobile viewports, under reduced motion, or for non-finite inputs.
 */
export function computePointerTiltOffset(
  normX: number,
  normY: number,
  isMobile: boolean,
  reducedMotion: boolean
): PointerTiltOffset {
  if (isMobile || reducedMotion || !Number.isFinite(normX) || !Number.isFinite(normY)) {
    return { rx: 0, ry: 0, shiftX: 0, shiftY: 0 };
  }
  const nx = clamp(normX, -0.5, 0.5);
  const ny = clamp(normY, -0.5, 0.5);
  return {
    rx: -ny * 10,
    ry: nx * 14,
    shiftX: nx * 16,
    shiftY: ny * 12,
  };
}
