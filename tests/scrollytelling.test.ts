import { describe, expect, it } from 'vitest';
import { PORTRAIT_VARIANTS, STORY_SLIDE_META } from '../src/data/site';
import {
  DEFAULT_LOCALE,
  normalizeLocale,
  resolveInitialLocale,
  toggleLocale,
} from '../src/lib/i18n';
import {
  clamp,
  computeKineticVelocitySkew,
  computePortraitGlidePose,
  computeTilt3D,
  easeInOutCubic,
  resolveActiveChapter,
  resolveActiveSlide,
  resolveSlideIndexById,
} from '../src/lib/scrollytelling';

describe('scrollytelling portrait glide & 7-slide choreography math', () => {
  it('computes neutral starting pose at progress 0 and left-glided pose at progress 1', () => {
    const start = computePortraitGlidePose(0, false);
    expect(start.xPercent).toBe(0);
    expect(start.scale).toBeCloseTo(1, 5);
    expect(start.rotateDeg).toBeCloseTo(0, 5);

    const mid = computePortraitGlidePose(0.5, false);
    expect(mid.rotateDeg).toBeLessThan(-3);
    expect(mid.scale).toBeGreaterThan(1.03);

    const end = computePortraitGlidePose(1, false);
    expect(end.xPercent).toBeCloseTo(-18, 5);
    expect(end.scale).toBeCloseTo(1.06, 5);
    expect(end.rotateDeg).toBeCloseTo(-1.5, 5);
  });

  it('returns completely static zero-motion pose when reducedMotion is enabled', () => {
    for (const progress of [0, 0.25, 0.5, 0.85, 1]) {
      const pose = computePortraitGlidePose(progress, true);
      expect(pose).toEqual({
        xPercent: 0,
        yPx: 0,
        scale: 1,
        rotateDeg: 0,
        opacity: 1,
      });
    }
  });

  it('computes clamped 3D pointer tilt and disables motion under reducedMotion', () => {
    const rightDown = computeTilt3D(1, 1, 8, false);
    expect(rightDown.rotateY).toBeCloseTo(8, 3);
    expect(rightDown.rotateX).toBeCloseTo(-8, 3);

    const clamped = computeTilt3D(5, -5, 10, false);
    expect(clamped.rotateY).toBe(10);
    expect(clamped.rotateX).toBe(10);

    expect(computeTilt3D(0.5, 0.5, 8, true)).toEqual({
      rotateX: 0,
      rotateY: 0,
      shiftX: 0,
      shiftY: 0,
    });
    expect(computeTilt3D(Number.NaN, 0.2, 8, false)).toEqual({
      rotateX: 0,
      rotateY: 0,
      shiftX: 0,
      shiftY: 0,
    });
  });

  it('computes clamped kinetic scroll velocity skew and returns 0 under reducedMotion', () => {
    expect(computeKineticVelocitySkew(900, 5, false)).toBeCloseTo(2, 3);
    expect(computeKineticVelocitySkew(99999, 5, false)).toBe(5);
    expect(computeKineticVelocitySkew(-99999, 5, false)).toBe(-5);
    expect(computeKineticVelocitySkew(2000, 5, true)).toBe(0);
    expect(computeKineticVelocitySkew(Number.NaN, 5, false)).toBe(0);
  });

  it('resolves all 6 core chapters and all 7 visual slides across 0..1 progress', () => {
    expect(resolveActiveChapter(0.0)).toBe('hero');
    expect(resolveActiveChapter(0.22)).toBe('story');
    expect(resolveActiveChapter(0.38)).toBe('recipe');
    expect(resolveActiveChapter(0.60)).toBe('works');
    expect(resolveActiveChapter(0.80)).toBe('why');
    expect(resolveActiveChapter(0.95)).toBe('contact');

    expect(resolveActiveSlide(0.02)).toBe('hero');
    expect(resolveActiveSlide(0.20)).toBe('story');
    expect(resolveActiveSlide(0.35)).toBe('recipe');
    expect(resolveActiveSlide(0.50)).toBe('works');
    expect(resolveActiveSlide(0.66)).toBe('video-reels');
    expect(resolveActiveSlide(0.80)).toBe('why');
    expect(resolveActiveSlide(0.96)).toBe('contact');

    expect(resolveSlideIndexById('video-reels')).toBe(4);
    expect(resolveSlideIndexById('unknown-slide')).toBe(0);
  });

  it('guarantees every one of the 7 slides maps to a valid portrait variant and bilingual metadata', () => {
    expect(STORY_SLIDE_META).toHaveLength(7);
    STORY_SLIDE_META.forEach((slide, idx) => {
      expect(slide.number).toBe(String(idx + 1).padStart(2, '0'));
      expect(PORTRAIT_VARIANTS[slide.portraitVariant]).toBeDefined();
      expect(slide.label.lo.length).toBeGreaterThan(2);
      expect(slide.label.en.length).toBeGreaterThan(2);
      expect(slide.quip.lo.length).toBeGreaterThan(5);
      expect(slide.quip.en.length).toBeGreaterThan(5);
    });
  });

  it('clamps NaN and out-of-bounds values cleanly', () => {
    expect(clamp(Number.NaN, 0, 1)).toBe(0);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(3.2, 0, 1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 5);
  });
});

describe('bilingual i18n locale resolution', () => {
  it('prioritizes query param over saved storage and defaults to Lao', () => {
    expect(resolveInitialLocale('?lang=en', 'lo')).toBe('en');
    expect(resolveInitialLocale('?lang=lo', 'en')).toBe('lo');
    expect(resolveInitialLocale('', 'en')).toBe('en');
    expect(resolveInitialLocale('', null)).toBe(DEFAULT_LOCALE);
    expect(resolveInitialLocale('?lang=fr', 'invalid')).toBe('lo');
  });

  it('normalizes and toggles locales cleanly', () => {
    expect(normalizeLocale(' EN ')).toBe('en');
    expect(normalizeLocale('LO')).toBe('lo');
    expect(normalizeLocale('th')).toBeNull();
    expect(toggleLocale('lo')).toBe('en');
    expect(toggleLocale('en')).toBe('lo');
  });
});
