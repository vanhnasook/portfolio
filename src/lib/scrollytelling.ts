export interface PortraitStagePose {
  /** Horizontal offset relative to viewport center, in percent of portrait width (-50..50). */
  xPercent: number;
  /** Vertical offset relative to anchor top, in pixels. */
  yPx: number;
  /** Uniform scale multiplier. */
  scale: number;
  /** Editorial rotation tilt in degrees. */
  rotateDeg: number;
  /** Visibility alpha (0..1). */
  opacity: number;
}

export interface Tilt3DPose {
  rotateX: number;
  rotateY: number;
  shiftX: number;
  shiftY: number;
}

export interface ChapterBounds {
  id: string;
  startRatio: number;
  endRatio: number;
}

export const STORY_CHAPTER_BOUNDS: readonly ChapterBounds[] = [
  { id: 'hero', startRatio: 0.0, endRatio: 0.15 },
  { id: 'story', startRatio: 0.15, endRatio: 0.30 },
  { id: 'recipe', startRatio: 0.30, endRatio: 0.48 },
  { id: 'works', startRatio: 0.48, endRatio: 0.72 },
  { id: 'why', startRatio: 0.72, endRatio: 0.88 },
  { id: 'contact', startRatio: 0.88, endRatio: 1.0 },
] as const;

export const SEVEN_SLIDE_BOUNDS: readonly ChapterBounds[] = [
  { id: 'hero', startRatio: 0.0, endRatio: 0.14 },
  { id: 'story', startRatio: 0.14, endRatio: 0.28 },
  { id: 'recipe', startRatio: 0.28, endRatio: 0.43 },
  { id: 'works', startRatio: 0.43, endRatio: 0.59 },
  { id: 'video-reels', startRatio: 0.59, endRatio: 0.74 },
  { id: 'why', startRatio: 0.74, endRatio: 0.88 },
  { id: 'contact', startRatio: 0.88, endRatio: 1.0 },
] as const;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function lerp(start: number, end: number, t: number): number {
  const clamped = clamp(t, 0, 1);
  return start + (end - start) * clamped;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Compute editorial floating portrait pose along the Ch.1 -> Ch.2 glide (progress 0..1).
 * When reducedMotion is true, returns a completely neutral static pose (zero rotation/shift).
 */
export function computePortraitGlidePose(progress: number, reducedMotion = false): PortraitStagePose {
  if (reducedMotion) {
    return {
      xPercent: 0,
      yPx: 0,
      scale: 1,
      rotateDeg: 0,
      opacity: 1,
    };
  }

  const p = clamp(progress, 0, 1);
  const eased = easeInOutCubic(p);

  // Bell curve peak at midpoint (p = 0.5) for organic floating tilt during transit.
  const midArc = Math.sin(p * Math.PI);

  return {
    xPercent: lerp(0, -18, eased),
    yPx: lerp(0, 12, eased) - midArc * 10,
    scale: lerp(1, 1.06, eased) + midArc * 0.02,
    rotateDeg: lerp(0, -1.5, eased) - midArc * 4.0,
    opacity: 1,
  };
}

/**
 * Compute smooth 3D pointer-driven parallax tilt for interactive portrait stages.
 * normX and normY are normalized pointer positions in [-1, 1] relative to the stage center.
 */
export function computeTilt3D(
  normX: number,
  normY: number,
  maxDeg = 9,
  reducedMotion = false
): Tilt3DPose {
  if (reducedMotion || !Number.isFinite(normX) || !Number.isFinite(normY)) {
    return { rotateX: 0, rotateY: 0, shiftX: 0, shiftY: 0 };
  }

  const nx = clamp(normX, -1, 1);
  const ny = clamp(normY, -1, 1);
  const safeMax = clamp(maxDeg, 0, 20);

  return {
    rotateX: Number((-ny * safeMax).toFixed(3)),
    rotateY: Number((nx * safeMax).toFixed(3)),
    shiftX: Number((nx * 14).toFixed(2)),
    shiftY: Number((ny * 10).toFixed(2)),
  };
}

/**
 * Compute clamped kinetic typography skew angle from instantaneous scroll velocity.
 */
export function computeKineticVelocitySkew(
  velocityPxPerSec: number,
  maxSkewDeg = 5.5,
  reducedMotion = false
): number {
  if (reducedMotion || !Number.isFinite(velocityPxPerSec)) {
    return 0;
  }
  const scaled = velocityPxPerSec / 450;
  return Number(clamp(scaled, -maxSkewDeg, maxSkewDeg).toFixed(3));
}

/**
 * Determine which of the 6 core storytelling chapters corresponds to normalized document scroll progress (0..1).
 */
export function resolveActiveChapter(scrollProgress: number): string {
  const p = clamp(scrollProgress, 0, 1);
  for (const chapter of STORY_CHAPTER_BOUNDS) {
    if (p >= chapter.startRatio && p < chapter.endRatio) {
      return chapter.id;
    }
  }
  return STORY_CHAPTER_BOUNDS[STORY_CHAPTER_BOUNDS.length - 1].id;
}

/**
 * Determine which of the 7 visual slides corresponds to normalized scroll progress (0..1).
 */
export function resolveActiveSlide(scrollProgress: number): string {
  const p = clamp(scrollProgress, 0, 1);
  for (const slide of SEVEN_SLIDE_BOUNDS) {
    if (p >= slide.startRatio && p < slide.endRatio) {
      return slide.id;
    }
  }
  return SEVEN_SLIDE_BOUNDS[SEVEN_SLIDE_BOUNDS.length - 1].id;
}

/**
 * Resolve the index (0..6) of a slide by its DOM id, safely clamping to 0 if unknown.
 */
export function resolveSlideIndexById(slideId: string): number {
  const idx = SEVEN_SLIDE_BOUNDS.findIndex((slide) => slide.id === slideId);
  return idx >= 0 ? idx : 0;
}
