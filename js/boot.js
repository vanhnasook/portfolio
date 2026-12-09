/**
 * Portfolio 3D Redesign Bootstrap Entry (`js/boot.js`).
 * Orchestrates: flags -> tier -> DOM contract -> motion (GSAP) -> 3D (Three.js) -> FPS governor.
 * Guarantees graceful progressive fallback with zero uncaught rejections.
 */
import { parseFlags, createRng } from 'app/core/flags.js';
import * as bus from 'app/core/bus.js';
import { detectTier, getTierConfig, createFpsGovernor, isMobileViewport } from 'app/core/tier.js';
import { loadLib } from 'app/core/loader.js';
import { createClock } from 'app/core/clock.js';
import { createScrollStore } from 'app/core/scroll.js';
import { aggregateStats } from 'app/core/gpu.js';
import { init as initMotion } from 'app/motion.js';
import { init as initHeroGl } from 'app/gl.js';
import { init as initBgGl } from 'app/bg.js';

const { EVENTS } = bus;

function waitForWindowLoad() {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    window.addEventListener('load', () => resolve(), { once: true });
  });
}

function waitForIdle(timeout = 140) {
  if (typeof window.requestIdleCallback === 'function') {
    return new Promise((resolve) => {
      window.requestIdleCallback(() => resolve(), { timeout });
    });
  }
  return new Promise((resolve) => window.setTimeout(resolve, 16));
}

/**
 * Decision D5: CSS Layered Editorial Showcase inside #stage when WebGL is off/failed.
 * Shows 3 fanned featured artwork cards + Terracotta/Gold rings; clicking opens #lb.
 * Built strictly with safe DOM APIs (createElement/textContent).
 */
function mountStageFallback(stage) {
  if (!stage) return () => {};
  stage.classList.add('nogl');
  stage.dataset.state = 'fallback';

  let wrap = stage.querySelector('.nogl-showcase');
  if (wrap) return () => {};

  const featuredCards = [...document.querySelectorAll('#artworkGrid .card[data-featured]')].slice(0, 3);
  wrap = document.createElement('div');
  wrap.className = 'nogl-showcase';
  wrap.setAttribute('aria-label', window.__t ? window.__t('Selected work') : 'Selected work');

  const ringOuter = document.createElement('span');
  ringOuter.className = 'nogl-ring nogl-ring-outer';
  ringOuter.setAttribute('aria-hidden', 'true');

  const ringInner = document.createElement('span');
  ringInner.className = 'nogl-ring nogl-ring-inner';
  ringInner.setAttribute('aria-hidden', 'true');

  wrap.appendChild(ringOuter);
  wrap.appendChild(ringInner);

  const fan = document.createElement('div');
  fan.className = 'nogl-fan';

  const cardBindings = [];
  featuredCards.forEach((sourceCard, index) => {
    const sourceImg = sourceCard.querySelector('img');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `nogl-card nogl-card-${index}`;

    const imgWrap = document.createElement('span');
    imgWrap.className = 'nogl-media';

    const img = document.createElement('img');
    img.src = sourceImg ? sourceImg.getAttribute('src') : sourceCard.dataset.img || '';
    img.alt = sourceCard.dataset.title || '';
    img.loading = 'eager';
    img.decoding = 'async';
    imgWrap.appendChild(img);

    const caption = document.createElement('span');
    caption.className = 'nogl-meta';
    const sub = document.createElement('small');
    const title = document.createElement('strong');
    caption.appendChild(sub);
    caption.appendChild(title);

    btn.appendChild(imgWrap);
    btn.appendChild(caption);

    btn.addEventListener('click', () => {
      window.dispatchEvent(
        new CustomEvent('openlightbox', {
          detail: { card: sourceCard, opener: btn },
        })
      );
      const lb = document.getElementById('lb');
      if (lb && lb.hidden) {
        sourceCard.click();
      }
    });

    fan.appendChild(btn);
    cardBindings.push({ sourceCard, btn, img, sub, title });
  });

  const syncLabels = () => {
    wrap.setAttribute('aria-label', window.__t ? window.__t('Selected work') : 'Selected work');
    cardBindings.forEach(({ sourceCard, btn, img, sub, title }) => {
      const t = sourceCard.dataset.title || sourceCard.querySelector('h3')?.textContent?.trim() || '';
      const s = sourceCard.dataset.sub || sourceCard.querySelector('.eyebrow')?.textContent?.trim() || '';
      title.textContent = t;
      sub.textContent = s;
      img.alt = t;
      btn.setAttribute('aria-label', t);
    });
  };

  syncLabels();
  wrap.appendChild(fan);
  stage.appendChild(wrap);

  const offLang = bus.on(EVENTS.LANG_CHANGE, syncLabels);
  return () => {
    offLang();
  };
}

/**
 * Optional ?debug=perf FPS & WebGL stats HUD (data-i18n-skip).
 */
function mountPerfHud({ getTier, getMotion, getGl, getStats, clock }) {
  const hud = document.createElement('aside');
  hud.id = 'perfHud';
  hud.className = 'perf-hud';
  hud.setAttribute('data-i18n-skip', '');
  hud.setAttribute('aria-live', 'off');
  document.body.appendChild(hud);

  const update = () => {
    const s = getStats();
    const glSummary = s ? `DC:${s.drawCalls} TEX:${s.textures} GEO:${s.geometries}` : 'GL:off';
    hud.textContent = `${getTier().toUpperCase()} · ${getMotion()} · ${getGl()} · ${clock.getFps()}fps · ${glSummary}`;
  };
  update();
  const timer = window.setInterval(update, 500);
  return () => {
    window.clearInterval(timer);
    hud.remove();
  };
}

(async function boot() {
  const html = document.documentElement;
  const stage = document.getElementById('stage');
  const flags = parseFlags();
  const rng = createRng(flags.seed);
  const tierInfo = detectTier(flags);

  let currentTier = tierInfo.tier;
  let currentMotion =
    currentTier === 'reduced' || tierInfo.prefersReduced ? 'reduced' : 'full';
  let currentGl = currentTier === 'nogl' ? 'off' : 'pending';

  let motionMod = null;
  let glMod = null;
  let bgMod = null;
  let fallbackCleanup = null;

  const syncDomAttrs = () => {
    html.dataset.tier = currentTier;
    html.dataset.motion = currentMotion;
    html.dataset.gl = currentGl;
    if (flags.freeze) {
      html.dataset.freeze = '1';
    } else {
      delete html.dataset.freeze;
    }
    html.classList.toggle('nogl', currentTier === 'nogl');
  };

  syncDomAttrs();
  if (stage) {
    stage.dataset.state = currentTier === 'nogl' ? 'fallback' : 'loading';
  }

  const clock = createClock({ freeze: flags.freeze });
  const scroll = createScrollStore({ bus, clock });

  let resolveReady;
  const readyPromise = new Promise((resolve) => {
    resolveReady = resolve;
  });

  const getCombinedStats = () => {
    if (currentTier === 'nogl' || currentGl !== 'ready') return null;
    const agg = aggregateStats([glMod, bgMod]);
    if (!agg) return null;
    return {
      fps: clock.getFps(),
      drawCalls: agg.drawCalls,
      textures: agg.textures,
      geometries: agg.geometries,
    };
  };

  // Expose read-only public test contract immediately so tests can await window.__portfolio.ready
  Object.defineProperty(window, '__portfolio', {
    configurable: false,
    enumerable: true,
    value: Object.freeze({
      version: '14',
      get tier() {
        return currentTier;
      },
      get motion() {
        return currentMotion;
      },
      get gl() {
        return currentGl;
      },
      ready: readyPromise,
      scroll: Object.freeze({
        get journey() {
          return scroll.journey;
        },
        get section() {
          return scroll.section;
        },
      }),
      stats: getCombinedStats,
    }),
  });

  const activateNoGlFallback = (glState = 'off') => {
    if (glMod) {
      try {
        glMod.dispose();
      } catch {
        // Ignore dispose errors
      }
      glMod = null;
    }
    if (bgMod) {
      try {
        bgMod.dispose();
      } catch {
        // Ignore dispose errors
      }
      bgMod = null;
    }
    html.classList.remove('bg3d');
    const toggle = document.getElementById('bgToggle');
    const hint = document.getElementById('bgHint');
    if (toggle) toggle.hidden = true;
    if (hint) hint.hidden = true;

    currentTier = 'nogl';
    currentGl = glState;
    syncDomAttrs();
    if (!fallbackCleanup && stage) {
      fallbackCleanup = mountStageFallback(stage);
    }
  };

  if (currentTier === 'nogl') {
    activateNoGlFallback('off');
  }

  // Step 1: Load GSAP (unless reduced motion) and initialize motion.js
  try {
    const tierCfg = getTierConfig(currentTier, tierInfo.mobile, tierInfo.prefersReduced);
    if (currentMotion === 'reduced') {
      motionMod = initMotion({
        gsap: null,
        ScrollTrigger: null,
        tier: currentTier,
        mode: 'reduced',
        flags,
        scroll,
        bus,
      });
    } else {
      let gsap = null;
      let ScrollTrigger = null;
      try {
        const [gsapMod, stMod] = await Promise.all([
          loadLib('gsap'),
          loadLib('gsap/ScrollTrigger'),
        ]);
        gsap = gsapMod.gsap || gsapMod.default;
        ScrollTrigger = stMod.ScrollTrigger || stMod.default;
        if (gsap && ScrollTrigger) {
          gsap.registerPlugin(ScrollTrigger);
          clock.attachGsap(gsap);
        }
      } catch {
        gsap = null;
        ScrollTrigger = null;
      }

      if (gsap && ScrollTrigger) {
        currentMotion = 'full';
        syncDomAttrs();
        motionMod = initMotion({
          gsap,
          ScrollTrigger,
          tier: currentTier,
          mode: tierCfg.gsapMode,
          flags,
          scroll,
          bus,
        });
      } else {
        currentMotion = 'css';
        syncDomAttrs();
        motionMod = initMotion({
          gsap: null,
          ScrollTrigger: null,
          tier: currentTier,
          mode: 'css',
          flags,
          scroll,
          bus,
        });
      }
    }
  } catch {
    currentMotion = 'css';
    syncDomAttrs();
  }

  // Step 2: Load Three.js & initialize 3D scenes only when tier !== 'nogl'
  if (currentTier !== 'nogl') {
    await waitForWindowLoad();
    await waitForIdle(120);

    try {
      const THREE = await loadLib('three');
      const tierCfg = getTierConfig(currentTier, isMobileViewport(), tierInfo.prefersReduced);

      const handleContextLost = () => {
        activateNoGlFallback('failed');
      };

      // Hero stage first (above-the-fold priority)
      glMod = await initHeroGl({
        THREE,
        tier: currentTier,
        config: tierCfg,
        flags,
        rng,
        clock,
        scroll,
        bus,
        onContextLost: handleContextLost,
      });

      // Background spatial journey
      bgMod = initBgGl({
        THREE,
        tier: currentTier,
        config: tierCfg,
        flags,
        rng,
        clock,
        scroll,
        bus,
        onContextLost: handleContextLost,
      });

      if (!glMod && !bgMod) {
        activateNoGlFallback('failed');
      } else {
        currentGl = 'ready';
        syncDomAttrs();
        if (stage && !glMod) {
          fallbackCleanup = mountStageFallback(stage);
        }

        // Render deterministic frame once if frozen or reduced
        if (flags.freeze || currentTier === 'reduced') {
          clock.tickOnce('scroll');
          if (glMod) clock.tickOnce('gl');
          if (bgMod) clock.tickOnce('bg');
        }

        // Runtime FPS governor (High/Balanced only, disabled when URL tier is forced)
        if (!tierInfo.forced && !flags.freeze && (currentTier === 'high' || currentTier === 'balanced')) {
          const governor = createFpsGovernor({
            getTier: () => currentTier,
            isForced: tierInfo.forced,
            onLowerDpr() {
              if (glMod && typeof glMod.setDprCap === 'function') glMod.setDprCap(1);
              if (bgMod && typeof bgMod.setDprCap === 'function') bgMod.setDprCap(0.85);
            },
            onDowngrade(from, to) {
              currentTier = to;
              if (to === 'reduced') {
                currentMotion = 'reduced';
              }
              syncDomAttrs();
              const nextCfg = getTierConfig(to, isMobileViewport(), to === 'reduced');
              if (glMod && typeof glMod.setTier === 'function') glMod.setTier(to, nextCfg);
              if (bgMod && typeof bgMod.setTier === 'function') bgMod.setTier(to, nextCfg);
              if (motionMod && typeof motionMod.setTier === 'function') motionMod.setTier(to);
              bus.emit(EVENTS.TIER_CHANGE, { from, to });
            },
          });

          clock.onFrame(({ dt }) => governor.sample(dt), {
            priority: 40,
            fps: 60,
            passive: true,
            id: 'governor',
          });
        }
      }
    } catch {
      activateNoGlFallback('failed');
    }
  }

  if (flags.debugPerf) {
    mountPerfHud({
      getTier: () => currentTier,
      getMotion: () => currentMotion,
      getGl: () => currentGl,
      getStats: getCombinedStats,
      clock,
    });
  }

  scroll.refresh({ forceScrollTrigger: false });
  resolveReady();
  bus.emit(EVENTS.PORTFOLIO_READY, {
    tier: currentTier,
    motion: currentMotion,
    gl: currentGl,
  });
})();
