/**
 * Device tier detection, WebGL capability probe, tier budgets, and FPS governor.
 * Precedence strictly follows Architecture Spec §3.1.
 */
const TIER_ORDER = ['high', 'balanced', 'reduced', 'nogl'];

function releaseContext(gl) {
  if (!gl) return;
  try {
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
  } catch {
    // Ignore probe cleanup errors
  }
}

export function probeWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl');

    if (!gl) {
      return { available: false, majorCaveat: true };
    }
    releaseContext(gl);

    const strictCanvas = document.createElement('canvas');
    const strictGl =
      strictCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
      strictCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: true });

    const majorCaveat = !strictGl;
    releaseContext(strictGl);
    return { available: true, majorCaveat };
  } catch {
    return { available: false, majorCaveat: true };
  }
}

export function isMobileViewport() {
  return (
    window.matchMedia('(max-width: 759px)').matches ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export function detectTier(flags) {
  const prefersReduced =
    flags.reduced ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = isMobileViewport();

  // 1. URL forced tier (?tier=, ?nogl, ?reduced=1)
  if (flags.nogl || flags.tier === 'nogl') {
    return {
      tier: 'nogl',
      forced: true,
      prefersReduced,
      mobile,
      glAvailable: false,
      majorCaveat: false,
    };
  }

  if (flags.tier) {
    const probe = probeWebGL();
    if (!probe.available) {
      return {
        tier: 'nogl',
        forced: true,
        prefersReduced,
        mobile,
        glAvailable: false,
        majorCaveat: true,
      };
    }
    return {
      tier: flags.tier,
      forced: true,
      prefersReduced: flags.tier === 'reduced' ? true : prefersReduced,
      mobile,
      glAvailable: true,
      majorCaveat: probe.majorCaveat,
    };
  }

  // 2. prefers-reduced-motion: reduce -> reduced (still probes WebGL so hero/bg know if GL exists)
  const probe = probeWebGL();
  if (!probe.available) {
    return {
      tier: 'nogl',
      forced: false,
      prefersReduced,
      mobile,
      glAvailable: false,
      majorCaveat: true,
    };
  }

  if (prefersReduced) {
    return {
      tier: 'reduced',
      forced: false,
      prefersReduced: true,
      mobile,
      glAvailable: true,
      majorCaveat: probe.majorCaveat,
    };
  }

  // 4. Data-saver connection -> reduced
  if (navigator.connection && navigator.connection.saveData === true) {
    return {
      tier: 'reduced',
      forced: false,
      prefersReduced: false,
      mobile,
      glAvailable: true,
      majorCaveat: probe.majorCaveat,
    };
  }

  // 5. Software GPU caveat -> reduced
  if (probe.majorCaveat) {
    return {
      tier: 'reduced',
      forced: false,
      prefersReduced: false,
      mobile,
      glAvailable: true,
      majorCaveat: true,
    };
  }

  // 6. Hardware score
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 4;
  let tier = 'reduced';
  if (cores >= 8 && mem >= 8 && !mobile) {
    tier = 'high';
  } else if (cores >= 4 && mem >= 4) {
    tier = 'balanced';
  }

  return {
    tier,
    forced: false,
    prefersReduced: false,
    mobile,
    glAvailable: true,
    majorCaveat: false,
  };
}

export function getTierConfig(tier, mobile = isMobileViewport(), prefersReduced = false) {
  switch (tier) {
    case 'high':
      return {
        tier: 'high',
        heroDpr: 2,
        bgDpr: 1.5,
        bgGrid: [170, 210],
        lanterns: 120,
        bgFps: 60,
        heroFps: 60,
        heroAuto: true,
        craftDetail: 'full',
        heroAA: true,
        bgAA: true,
        dust: mobile ? 140 : 360,
        gsapMode: 'full',
        tilt: !mobile,
      };
    case 'balanced':
      return {
        tier: 'balanced',
        heroDpr: 1.5,
        bgDpr: 1,
        bgGrid: mobile ? [90, 130] : [120, 150],
        lanterns: 60,
        bgFps: mobile ? 30 : 60,
        heroFps: 60,
        heroAuto: true,
        craftDetail: 'simple',
        heroAA: true,
        bgAA: false,
        dust: mobile ? 140 : 240,
        gsapMode: mobile ? 'light' : 'full',
        tilt: !mobile,
      };
    case 'reduced':
      return {
        tier: 'reduced',
        heroDpr: 1.5,
        bgDpr: 1,
        bgGrid: [90, 130],
        lanterns: 0,
        bgFps: 0,
        heroFps: 0,
        heroAuto: false,
        craftDetail: 'static',
        heroAA: true,
        bgAA: false,
        dust: 120,
        gsapMode: 'reduced',
        tilt: false,
      };
    case 'nogl':
    default:
      return {
        tier: 'nogl',
        heroDpr: 0,
        bgDpr: 0,
        bgGrid: [0, 0],
        lanterns: 0,
        bgFps: 0,
        heroFps: 0,
        heroAuto: false,
        craftDetail: 'none',
        heroAA: false,
        bgAA: false,
        dust: 0,
        gsapMode: prefersReduced ? 'reduced' : 'nogl',
        tilt: !prefersReduced && !mobile,
      };
  }
}

export function nextLowerTier(tier) {
  const idx = TIER_ORDER.indexOf(tier);
  if (idx < 0 || idx >= TIER_ORDER.length - 2) return null; // high->balanced, balanced->reduced
  return TIER_ORDER[idx + 1];
}

/**
 * Runtime FPS governor (High/Balanced only, disabled when URL tier is forced).
 * If avg frame time > 22ms (< 45fps) for 3 consecutive 2s windows:
 *   Step 1: lower DPR cap.
 *   Step 2: downgrade tier by 1 step (never upgrades back in same session).
 */
export function createFpsGovernor({ getTier, isForced, onLowerDpr, onDowngrade }) {
  let windowMs = 0;
  let frameCount = 0;
  let slowWindows = 0;
  let dprLowered = false;
  let stopped = false;

  function sample(dtSec) {
    if (stopped || isForced) return;
    const tier = getTier();
    if (tier !== 'high' && tier !== 'balanced') {
      stopped = true;
      return;
    }
    if (document.hidden || dtSec <= 0 || dtSec > 0.25) return;

    windowMs += dtSec * 1000;
    frameCount += 1;

    if (windowMs >= 2000) {
      const avgMs = windowMs / Math.max(1, frameCount);
      windowMs = 0;
      frameCount = 0;

      if (avgMs > 22) {
        slowWindows += 1;
        if (slowWindows >= 3) {
          slowWindows = 0;
          if (!dprLowered) {
            dprLowered = true;
            onLowerDpr();
          } else {
            const next = nextLowerTier(tier);
            if (next) {
              dprLowered = false;
              onDowngrade(tier, next);
            } else {
              stopped = true;
            }
          }
        }
      } else {
        slowWindows = 0;
      }
    }
  }

  return {
    sample,
    stop() {
      stopped = true;
    },
  };
}
