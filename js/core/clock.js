/**
 * Master animation clock.
 * Runs on gsap.ticker when GSAP is active, or falls back to requestAnimationFrame.
 * Stops ticking automatically when all subscribers are paused (zero idle cost).
 */
export function createClock({ freeze = false } = {}) {
  const subscribers = [];
  let gsapTicker = null;
  let rafId = 0;
  let running = false;
  let lastNow = performance.now();
  let elapsed = 0;
  let fpsSmooth = 60;
  let tickerBound = false;

  function sortSubscribers() {
    subscribers.sort((a, b) => a.priority - b.priority);
  }

  function hasActiveSubscriber() {
    return subscribers.some((sub) => !sub.paused && !sub.passive);
  }

  function step(now) {
    const rawDt = (now - lastNow) / 1000;
    lastNow = now;
    const dt = freeze ? 0 : Math.min(Math.max(rawDt, 0), 0.05);
    if (!freeze) {
      elapsed += dt;
      if (rawDt > 0 && rawDt < 0.25) {
        const instFps = 1 / rawDt;
        fpsSmooth = fpsSmooth * 0.9 + instFps * 0.1;
      }
    }

    for (let i = 0; i < subscribers.length; i += 1) {
      const sub = subscribers[i];
      if (sub.paused) continue;
      if (sub.minInterval > 0) {
        sub.acc += dt;
        if (sub.acc < sub.minInterval) continue;
        const subDt = Math.min(sub.acc, 0.1);
        sub.acc = 0;
        sub.fn({ now, dt: subDt, elapsed });
      } else {
        sub.fn({ now, dt, elapsed });
      }
    }
  }

  function onRaf(now) {
    rafId = 0;
    if (!running) return;
    step(now);
    if (running && hasActiveSubscriber() && !freeze) {
      rafId = window.requestAnimationFrame(onRaf);
    } else {
      running = false;
    }
  }

  function onGsapTick() {
    if (!running) return;
    step(performance.now());
    if (!hasActiveSubscriber() || freeze) {
      stopLoop();
    }
  }

  function startLoop() {
    if (freeze || running || !hasActiveSubscriber()) return;
    running = true;
    lastNow = performance.now();
    if (gsapTicker) {
      if (!tickerBound) {
        gsapTicker.add(onGsapTick);
        tickerBound = true;
      }
    } else if (!rafId) {
      rafId = window.requestAnimationFrame(onRaf);
    }
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (gsapTicker && tickerBound) {
      gsapTicker.remove(onGsapTick);
      tickerBound = false;
    }
  }

  function attachGsap(gsap) {
    if (!gsap || !gsap.ticker) return;
    const wasRunning = running;
    stopLoop();
    gsapTicker = gsap.ticker;
    gsapTicker.lagSmoothing(500, 33);
    if (wasRunning && !freeze && hasActiveSubscriber()) {
      startLoop();
    }
  }

  function onFrame(fn, { priority = 10, fps = 60, paused = false, passive = false, id = '' } = {}) {
    const sub = {
      id,
      fn,
      priority,
      paused: Boolean(paused),
      passive: Boolean(passive),
      minInterval: fps > 0 && fps < 58 ? 1 / fps : 0,
      acc: 0,
    };
    subscribers.push(sub);
    sortSubscribers();
    if (!sub.paused && !sub.passive && !freeze) {
      startLoop();
    }

    return {
      pause() {
        sub.paused = true;
        if (!hasActiveSubscriber()) stopLoop();
      },
      resume() {
        sub.paused = false;
        sub.acc = 0;
        if (!freeze) startLoop();
      },
      setFps(nextFps) {
        sub.minInterval = nextFps > 0 && nextFps < 58 ? 1 / nextFps : 0;
        sub.acc = 0;
      },
      isPaused() {
        return sub.paused;
      },
      remove() {
        const idx = subscribers.indexOf(sub);
        if (idx >= 0) subscribers.splice(idx, 1);
        if (!hasActiveSubscriber()) stopLoop();
      },
    };
  }

  function tickOnce(targetId = null) {
    const now = performance.now();
    for (let i = 0; i < subscribers.length; i += 1) {
      const sub = subscribers[i];
      if (targetId && sub.id !== targetId) continue;
      sub.fn({ now, dt: 0, elapsed: freeze ? 0 : elapsed });
    }
  }

  return {
    attachGsap,
    onFrame,
    tickOnce,
    getFps() {
      return Math.round(fpsSmooth);
    },
    isRunning() {
      return running;
    },
    isFrozen() {
      return freeze;
    },
    dispose() {
      stopLoop();
      subscribers.length = 0;
    },
  };
}
