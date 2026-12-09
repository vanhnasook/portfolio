/**
 * Pull-based scroll store with section-anchored journey keyframes (fixes F5).
 * Reading scroll state inside the master clock avoids jitter and keeps the
 * 3D camera journey stable across pagination, filters, and live language switches.
 */
import { EVENTS } from 'app/core/bus.js';

const KEYFRAMES = [
  { id: 'top', journey: 0.0 },
  { id: 'work', journey: 0.2 },
  { id: 'video', journey: 0.56 },
  { id: 'experience', journey: 0.75 },
  { id: 'contact', journey: 1.0 },
];

const DARK_SECTIONS = new Set(['video', 'experience']);
const IDLE_SCROLL_MS = 200;
const PAGE_REFRESH_DELAY_MS = 240;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createScrollStore({ bus, clock }) {
  let anchors = [];
  let sections = [];
  let heroHeight = Math.max(1, window.innerHeight);
  let maxScroll = 1;
  let scrollTrigger = null;
  let modalOpen = false;
  let pendingRefresh = false;
  let pendingForceSt = false;
  let refreshTimer = 0;
  let lastScrollAt = 0;
  let deferRefreshUntil = 0;
  let lastStHeight = 0;
  let isRefreshingSt = false;

  const state = {
    y: window.scrollY || 0,
    vy: 0,
    journey: 0,
    heroExit: 0,
    section: 'top',
    darkScene: false,
  };

  let prevY = state.y;

  function measure() {
    const docEl = document.documentElement;
    maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    const heroEl = document.querySelector('.hero');
    heroHeight = Math.max(
      240,
      heroEl ? heroEl.getBoundingClientRect().height : window.innerHeight
    );

    const measured = [];
    for (let i = 0; i < KEYFRAMES.length; i += 1) {
      const kf = KEYFRAMES[i];
      if (kf.id === 'top') {
        measured.push({ y: 0, journey: 0 });
        continue;
      }
      if (kf.id === 'contact') {
        measured.push({ y: maxScroll, journey: 1 });
        continue;
      }
      const el = document.getElementById(kf.id);
      if (!el) continue;
      const top = Math.max(0, Math.min(maxScroll, el.getBoundingClientRect().top + window.scrollY));
      measured.push({ y: top, journey: kf.journey });
    }

    // Ensure strictly non-decreasing y anchors
    measured.sort((a, b) => a.journey - b.journey);
    for (let i = 1; i < measured.length; i += 1) {
      if (measured[i].y < measured[i - 1].y + 1) {
        measured[i].y = measured[i - 1].y + 1;
      }
    }
    anchors = measured;

    sections = [...document.querySelectorAll('main section[id]')].map((el) => {
      const rect = el.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      return { id: el.id, top, bottom: top + rect.height };
    });

    sample(0);
  }

  function computeJourney(y) {
    if (anchors.length < 2) {
      return clamp(y / maxScroll, 0, 1);
    }
    if (y <= anchors[0].y) return anchors[0].journey;
    const last = anchors[anchors.length - 1];
    if (y >= last.y) return last.journey;

    for (let i = 0; i < anchors.length - 1; i += 1) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (y >= a.y && y <= b.y) {
        const span = Math.max(1, b.y - a.y);
        const t = (y - a.y) / span;
        return a.journey + (b.journey - a.journey) * t;
      }
    }
    return clamp(y / maxScroll, 0, 1);
  }

  function detectSection(y) {
    const probe = y + window.innerHeight * 0.42;
    let active = 'top';
    for (let i = 0; i < sections.length; i += 1) {
      const s = sections[i];
      if (probe >= s.top && probe <= s.bottom) {
        active = s.id;
        break;
      }
      if (probe >= s.top) {
        active = s.id;
      }
    }
    return active;
  }

  function applySceneAttr(sectionId) {
    const dark = DARK_SECTIONS.has(sectionId);
    if (dark !== state.darkScene) {
      state.darkScene = dark;
      if (dark) {
        document.documentElement.dataset.scene = 'dark';
      } else {
        delete document.documentElement.dataset.scene;
      }
    }
  }

  function sample(dt) {
    if (modalOpen) return;
    const y = window.scrollY || 0;
    const rawVy = y - prevY;
    prevY = y;
    state.y = y;
    state.vy = dt > 0 ? state.vy * 0.75 + rawVy * 0.25 : 0;
    state.journey = computeJourney(y);
    state.heroExit = clamp(y / heroHeight, 0, 1);
    state.section = detectSection(y);
    applySceneAttr(state.section);
  }

  function getScrollWaitMs() {
    const now = performance.now();
    const waitScroll = lastScrollAt > 0 ? IDLE_SCROLL_MS - (now - lastScrollAt) : 0;
    const waitDefer = deferRefreshUntil - now;
    return Math.max(waitScroll, waitDefer, 0);
  }

  function runScrollTriggerRefresh(force = true) {
    if (!scrollTrigger || typeof scrollTrigger.refresh !== 'function') return;
    const docHeight = document.documentElement.scrollHeight;
    if (!force && lastStHeight > 0 && Math.abs(docHeight - lastStHeight) <= 1) {
      return;
    }
    if (modalOpen) {
      pendingRefresh = true;
      if (force) pendingForceSt = true;
      return;
    }
    const waitMs = getScrollWaitMs();
    if (waitMs > 0) {
      scheduleRefresh(Math.max(50, Math.ceil(waitMs)), { forceScrollTrigger: force });
      return;
    }
    lastStHeight = docHeight;
    isRefreshingSt = true;
    try {
      scrollTrigger.refresh();
    } finally {
      isRefreshingSt = false;
    }
  }

  function refresh(options = {}) {
    const force =
      options.forceScrollTrigger !== undefined ? Boolean(options.forceScrollTrigger) : true;
    window.clearTimeout(refreshTimer);
    refreshTimer = 0;
    const shouldForce = force || pendingForceSt;
    pendingForceSt = false;
    measure();
    runScrollTriggerRefresh(shouldForce);
  }

  function scheduleRefresh(delayMs = 100, options = {}) {
    const force =
      options.forceScrollTrigger !== undefined ? Boolean(options.forceScrollTrigger) : true;
    if (force) {
      pendingForceSt = true;
    }
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      const waitMs = getScrollWaitMs();
      if (waitMs > 0) {
        scheduleRefresh(Math.max(50, Math.ceil(waitMs)), { forceScrollTrigger: false });
        return;
      }
      // Clear refreshTimer BEFORE running refresh() so any scroll event emitted
      // by ScrollTrigger.refresh() sees refreshTimer === 0 and cannot loop.
      refreshTimer = 0;
      const shouldForce = pendingForceSt;
      pendingForceSt = false;
      measure();
      runScrollTriggerRefresh(shouldForce);
    }, delayMs);
  }

  // Passive priority-0 subscriber: runs before gl/bg when animations tick,
  // without keeping rAF alive when reduced/nogl/paused.
  const clockHandle = clock.onFrame(({ dt }) => sample(dt), {
    priority: 0,
    fps: 60,
    passive: true,
    id: 'scroll',
  });

  const onNativeScroll = () => {
    if (isRefreshingSt) return;
    lastScrollAt = performance.now();
    sample(0);
    if (refreshTimer) {
      scheduleRefresh(IDLE_SCROLL_MS, { forceScrollTrigger: false });
    }
  };
  const onResize = () => scheduleRefresh(120, { forceScrollTrigger: true });

  window.addEventListener('scroll', onNativeScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  const offLayout = bus.on(EVENTS.LAYOUT_CHANGE, (detail) => {
    if (detail && detail.reason === 'page') {
      deferRefreshUntil = Math.max(
        deferRefreshUntil,
        performance.now() + PAGE_REFRESH_DELAY_MS
      );
      scheduleRefresh(PAGE_REFRESH_DELAY_MS, { forceScrollTrigger: false });
    } else {
      scheduleRefresh(120, { forceScrollTrigger: true });
    }
  });
  const offLang = bus.on(EVENTS.LANG_CHANGE, () =>
    scheduleRefresh(120, { forceScrollTrigger: true })
  );
  const offModal = bus.on(EVENTS.MODAL_CHANGE, (detail) => {
    modalOpen = Boolean(detail && detail.open);
    if (!modalOpen) {
      sample(0);
      if (pendingRefresh) {
        pendingRefresh = false;
        const shouldForce = pendingForceSt;
        pendingForceSt = false;
        measure();
        runScrollTriggerRefresh(shouldForce);
      }
    }
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => scheduleRefresh(80, { forceScrollTrigger: true }));
  }

  measure();

  return {
    get y() {
      return state.y;
    },
    get vy() {
      return state.vy;
    },
    get journey() {
      return state.journey;
    },
    get heroExit() {
      return state.heroExit;
    },
    get section() {
      return state.section;
    },
    get darkScene() {
      return state.darkScene;
    },
    attachScrollTrigger(st) {
      scrollTrigger = st;
      refresh();
    },
    refresh,
    dispose() {
      window.clearTimeout(refreshTimer);
      clockHandle.remove();
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('resize', onResize);
      offLayout();
      offLang();
      offModal();
    },
  };
}
