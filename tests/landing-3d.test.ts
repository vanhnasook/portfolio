import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { withBase } from '../src/lib/base-url';
import {
  DEFAULT_POSE,
  HERO_VIDEO_DESKTOP,
  HERO_VIDEO_MOBILE,
  HERO_VIDEO_POSTER,
  computePointerTiltOffset,
  computeSectionAnchors,
  computeShadowScaleX,
  computeTargetPose,
  parsePose,
  resolveHeroVideoSrc,
  stepSmoothedPose,
} from '../src/lib/landing-3d-math';

describe('landing 3D scroll rig math & media budgets', () => {
  it('parses valid pose tuples and falls back cleanly on invalid strings', () => {
    expect(parsePose('0.25, 0.04, 1, 4, -16')).toEqual({
      x: 0.25,
      y: 0.04,
      s: 1,
      rx: 4,
      ry: -16,
    });
    expect(parsePose(undefined)).toEqual(DEFAULT_POSE);
    expect(parsePose('0.2,bad,1,0,0')).toEqual(DEFAULT_POSE);
    expect(parsePose('0.2,0.1')).toEqual(DEFAULT_POSE);
  });

  it('locks tall sections to offsetTop so headings never hide under the fixed nav', () => {
    const anchors = computeSectionAnchors(
      [
        { offsetTop: 0, offsetHeight: 900 },
        { offsetTop: 900, offsetHeight: 1200 }, // taller than 900px viewport -> lock at 900
        { offsetTop: 2100, offsetHeight: 700 }, // shorter than 900px viewport -> center at 2000
      ],
      900,
      3200
    );
    expect(anchors).toEqual([0, 900, 2000]);
  });

  it('spins 360 degrees between sections under full motion and 0 under reduced motion', () => {
    const anchors = [0, 1000, 2000];
    const poses = [
      { x: 0.25, y: 0, s: 1, rx: 0, ry: -10 },
      { x: -0.25, y: 0, s: 0.9, rx: 0, ry: 10 },
      { x: 0.25, y: 0, s: 0.8, rx: 0, ry: -10 },
    ];

    const midFull = computeTargetPose(500, anchors, poses, false);
    expect(midFull.x).toBeCloseTo(0, 5);
    expect(midFull.ry).toBeCloseTo(180, 5);
    expect(midFull.activeIndex).toBe(0);

    const midReduced = computeTargetPose(500, anchors, poses, true);
    expect(midReduced.x).toBeCloseTo(0, 5);
    expect(midReduced.ry).toBeCloseTo(0, 5);

    const secondSpanMid = computeTargetPose(1500, anchors, poses, false);
    expect(secondSpanMid.ry).toBeCloseTo(-180, 5);

    const pastMidpoint = computeTargetPose(600, anchors, poses, false);
    expect(pastMidpoint.activeIndex).toBe(1);
  });

  it('snaps immediately on first frame or reduced motion and smooths over time otherwise', () => {
    const start = { x: 0, y: 0, s: 1, rx: 0, ry: 0 };
    const target = { x: 1, y: -0.2, s: 0.5, rx: 4, ry: 20 };

    expect(stepSmoothedPose(null, target, 16.7, false)).toEqual(target);
    expect(stepSmoothedPose(start, target, 16.7, true)).toEqual(target);

    const stepped = stepSmoothedPose(start, target, 16.7, false);
    expect(stepped.x).toBeCloseTo(0.14, 3);
    expect(stepped.s).toBeLessThan(1);
  });

  it('computes floor shadow horizontal scale cleanly across rotation angles', () => {
    expect(computeShadowScaleX(0, 1)).toBeCloseTo(1, 5);
    expect(computeShadowScaleX(90, 1)).toBeCloseTo(0.35, 5);
    expect(computeShadowScaleX(180, 0.5)).toBeCloseTo(0.5, 5);
  });

  it('selects the mobile encode below 3 MB and ships all required 3D hero assets', () => {
    expect(resolveHeroVideoSrc(true)).toBe(HERO_VIDEO_MOBILE);
    expect(resolveHeroVideoSrc(false)).toBe(HERO_VIDEO_DESKTOP);

    const publicDir = path.resolve(process.cwd(), 'public');
    const mobileFile = path.join(publicDir, HERO_VIDEO_MOBILE.slice(1));
    const desktopFile = path.join(publicDir, HERO_VIDEO_DESKTOP.slice(1));
    const posterFile = path.join(publicDir, HERO_VIDEO_POSTER.slice(1));

    expect(fs.existsSync(mobileFile)).toBe(true);
    expect(fs.existsSync(desktopFile)).toBe(true);
    expect(fs.existsSync(posterFile)).toBe(true);

    const mobileBytes = fs.statSync(mobileFile).size;
    expect(mobileBytes).toBeGreaterThan(100_000);
    expect(mobileBytes).toBeLessThan(3 * 1024 * 1024);
  });

  it('computes clamped desktop pointer tilt and zeroes out on mobile, reduced motion, or NaN', () => {
    expect(computePointerTiltOffset(0, 0, false, false)).toEqual({
      rx: -0,
      ry: 0,
      shiftX: 0,
      shiftY: 0,
    });

    const edge = computePointerTiltOffset(0.5, -0.5, false, false);
    expect(edge.rx).toBeCloseTo(5, 5);
    expect(edge.ry).toBeCloseTo(7, 5);
    expect(edge.shiftX).toBeCloseTo(8, 5);
    expect(edge.shiftY).toBeCloseTo(-6, 5);

    const clamped = computePointerTiltOffset(2, -3, false, false);
    expect(clamped).toEqual(edge);

    expect(computePointerTiltOffset(0.4, 0.4, true, false)).toEqual({
      rx: 0,
      ry: 0,
      shiftX: 0,
      shiftY: 0,
    });
    expect(computePointerTiltOffset(0.4, 0.4, false, true)).toEqual({
      rx: 0,
      ry: 0,
      shiftX: 0,
      shiftY: 0,
    });
    expect(computePointerTiltOffset(Number.NaN, 0.2, false, false)).toEqual({
      rx: 0,
      ry: 0,
      shiftX: 0,
      shiftY: 0,
    });
  });

  it('resolves subpath base URLs cleanly without double-prefixing', () => {
    expect(withBase('/landing', '/')).toBe('/landing');
    expect(withBase('/', '/portfolio/')).toBe('/portfolio/');
    expect(withBase('/landing', '/portfolio/')).toBe('/portfolio/landing');
    expect(withBase('/#works', '/portfolio')).toBe('/portfolio/#works');
    expect(withBase('/portfolio/landing', '/portfolio/')).toBe('/portfolio/landing');
    expect(withBase('https://wa.me/8562077707052', '/portfolio/')).toBe('https://wa.me/8562077707052');
    expect(resolveHeroVideoSrc(true, '/portfolio/')).toBe(`/portfolio${HERO_VIDEO_MOBILE}`);
  });
});
