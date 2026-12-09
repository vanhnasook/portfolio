/**
 * Motion choreography module (GSAP + ScrollTrigger + 3D Depth Cards + Magnetic Buttons).
 * Receives GSAP/ScrollTrigger via Dependency Injection (no static bare imports).
 *
 * Strict invariants:
 * - Never splits text into char/word spans (preserves Lao clusters & i18n TreeWalker).
 * - Never writes el.style.transform directly (all transforms driven by CSS custom properties).
 * - Never uses ScrollTrigger pin or transforms on html/body/main.
 * - Stats count-up uses data-count attribute overlay so DOM textContent stays exact ("10+", "55+", "3").
 */
import { EVENTS } from 'app/core/bus.js';

function revealElementImmediately(el) {
  if (!el) return;
  el.style.setProperty('--rv', '1');
  el.classList.add('in');
}

function revealAllVisibleWorkCards() {
  document.querySelectorAll('#artworkGrid .card:not([hidden])').forEach((card) => {
    revealElementImmediately(card);
  });
}

function revealAllImmediately() {
  document.querySelectorAll('.reveal, .head, .hero-foot > *').forEach(revealElementImmediately);
  document.querySelectorAll('.skills').forEach((el) => el.classList.add('in'));
  document.querySelectorAll('.stats dt').forEach((dt) => {
    delete dt.dataset.count;
  });
}

export function init({ gsap, ScrollTrigger, tier, mode, flags, scroll, bus }) {
  const cleanups = [];
  const triggers = [];
  const tweens = [];
  let modalOpen = false;
  let tiltEnabled = false;
  let activeMode = mode;

  const isFinePointer = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function addListener(target, type, fn, opts) {
    if (!target) return;
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  // Track modal open state so pointer tilt/parallax pauses behind modals
  cleanups.push(
    bus.on(EVENTS.MODAL_CHANGE, (detail) => {
      modalOpen = Boolean(detail && detail.open);
    })
  );

  // Reduced or freeze mode: keep everything immediately visible, zero continuous animations
  if (activeMode === 'reduced' || flags.freeze) {
    document.documentElement.classList.remove('motion-ready');
    revealAllImmediately();
    return {
      pause() {},
      resume() {},
      refresh() {
        revealAllVisibleWorkCards();
      },
      setTier() {},
      dispose() {
        cleanups.forEach((fn) => fn());
        cleanups.length = 0;
      },
    };
  }

  // Attach interactive 3D card tilt + specular spotlight + magnetic buttons (CSS vars only)
  function setupInteractiveDepth() {
    if (!isFinePointer()) return;
    tiltEnabled = true;

    const cards = document.querySelectorAll('.card, .vcard, .cert, .svc article');
    cards.forEach((el) => {
      el.classList.add('tilt');
      const onMove = (e) => {
        if (!tiltEnabled || modalOpen) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        const rx = ((0.5 - y) * 13).toFixed(2) + 'deg'; // max +-6.5deg
        const ry = ((x - 0.5) * 17).toFixed(2) + 'deg'; // max +-8.5deg
        el.classList.add('hovering');
        el.style.setProperty('--rx', rx);
        el.style.setProperty('--ry', ry);
        el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      };
      const onLeave = () => {
        el.classList.remove('hovering');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      };
      addListener(el, 'pointermove', onMove, { passive: true });
      addListener(el, 'pointerleave', onLeave, { passive: true });
    });

    // Magnetic tactile pull on buttons (max +-4px via --mx / --my)
    const buttons = document.querySelectorAll('.btn, .bgtoggle');
    buttons.forEach((btn) => {
      btn.classList.add('mag');
      const onMove = (e) => {
        if (!tiltEnabled || modalOpen) return;
        const r = btn.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 8;
        btn.style.setProperty('--mx', dx.toFixed(2) + 'px');
        btn.style.setProperty('--my', dy.toFixed(2) + 'px');
      };
      const onLeave = () => {
        btn.style.setProperty('--mx', '0px');
        btn.style.setProperty('--my', '0px');
      };
      addListener(btn, 'pointermove', onMove, { passive: true });
      addListener(btn, 'pointerleave', onLeave, { passive: true });
    });

    // Subtle hero headline tilt parallax via --hx / --hy
    const heroTitle = document.getElementById('heroTitle');
    const heroSec = document.querySelector('.hero');
    if (heroTitle && heroSec) {
      const onHeroMove = (e) => {
        if (!tiltEnabled || modalOpen) return;
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        heroTitle.style.setProperty('--hx', (x * 7).toFixed(2) + 'deg');
        heroTitle.style.setProperty('--hy', (-y * 5).toFixed(2) + 'deg');
      };
      const onHeroLeave = () => {
        heroTitle.style.setProperty('--hx', '0deg');
        heroTitle.style.setProperty('--hy', '0deg');
      };
      addListener(heroSec, 'pointermove', onHeroMove, { passive: true });
      addListener(heroSec, 'pointerleave', onHeroLeave, { passive: true });
    }
  }

  setupInteractiveDepth();

  // CSS / IntersectionObserver fallback when GSAP did not load
  if (!gsap || !ScrollTrigger || activeMode === 'css') {
    document.documentElement.classList.add('motion-ready');
    // Immediately reveal hero footer and any element already in the initial viewport
    document.querySelectorAll('.hero-foot > *').forEach(revealElementImmediately);
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealElementImmediately(entry.target);
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    document.querySelectorAll('.reveal, section .head, .skills').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.95 && r.bottom > 0) {
        revealElementImmediately(el);
      } else {
        io.observe(el);
      }
    });
    cleanups.push(() => io.disconnect());

    // Keep newly filtered/paginated artwork cards visible immediately
    cleanups.push(
      bus.on(EVENTS.LAYOUT_CHANGE, () => {
        revealAllVisibleWorkCards();
      })
    );

    return {
      pause() {
        tiltEnabled = false;
      },
      resume() {
        if (activeMode !== 'reduced') tiltEnabled = isFinePointer();
      },
      refresh() {
        revealAllVisibleWorkCards();
      },
      setTier(nextTier) {
        if (nextTier === 'reduced') {
          activeMode = 'reduced';
          tiltEnabled = false;
          document.documentElement.classList.remove('motion-ready');
          revealAllImmediately();
        }
      },
      dispose() {
        tiltEnabled = false;
        cleanups.forEach((fn) => fn());
        cleanups.length = 0;
      },
    };
  }

  // Full / Light / NoGL GSAP + ScrollTrigger choreography
  document.documentElement.classList.add('motion-ready');

  // 1. Hero line-level entrance (Lao cluster & i18n safe: animates .l1 and .l2 directly)
  const heroLines = document.querySelectorAll('#heroTitle .l1, #heroTitle .l2');
  if (heroLines.length) {
    tweens.push(
      gsap.fromTo(
        heroLines,
        {
          opacity: 0,
          '--line-y': '44px',
          clipPath: 'inset(-16% -4% 100% -4%)',
        },
        {
          opacity: 1,
          '--line-y': '0px',
          clipPath: 'inset(-16% -4% -20% -4%)',
          duration: 0.88,
          stagger: 0.12,
          ease: 'power3.out',
          clearProps: 'clipPath',
        }
      )
    );
  }

  // 2. Hero footer entrance + non-destructive Stats count-up (via data-count ::after overlay)
  const heroFootEls = document.querySelectorAll('.hero-foot .lead, .hero-foot .ctas, .hero-foot .stats');
  if (heroFootEls.length) {
    tweens.push(
      gsap.fromTo(
        heroFootEls,
        { '--rv': 0 },
        {
          '--rv': 1,
          duration: 0.72,
          stagger: 0.08,
          delay: 0.2,
          ease: 'power2.out',
        }
      )
    );
  }

  document.querySelectorAll('.stats dt').forEach((dt) => {
    const raw = dt.textContent.trim();
    const match = raw.match(/^(\d+)(\+?)$/);
    if (!match) return;
    const target = Number.parseInt(match[1], 10);
    const suffix = match[2] || '';
    const counter = { val: 0 };
    dt.dataset.count = '0' + suffix;
    tweens.push(
      gsap.to(counter, {
        val: target,
        duration: 1.05,
        delay: 0.22,
        ease: 'power2.out',
        onUpdate() {
          dt.dataset.count = Math.round(counter.val) + suffix;
        },
        onComplete() {
          delete dt.dataset.count;
        },
      })
    );
  });

  // 3. Section Headers reveal
  document.querySelectorAll('section .head').forEach((head) => {
    const tw = gsap.fromTo(
      head,
      { '--rv': 0 },
      {
        '--rv': 1,
        duration: 0.7,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: head,
          start: 'top 88%',
          once: true,
        },
      }
    );
    tweens.push(tw);
    if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
  });

  let workRevealTween = null;
  let workRevealTrigger = null;

  // 4. Grouped staggered reveals (cards, services, certs, principles, timeline, about aside)
  function bindRevealGroup(containerSelector, itemSelector, { stagger = 0.06, duration = 0.65, isWork = false } = {}) {
    const container = document.querySelector(containerSelector);
    if (!container) return;
    const items = [...container.querySelectorAll(itemSelector)].filter((el) => !el.hidden);
    if (!items.length) return;
    const tw = gsap.fromTo(
      items,
      { '--rv': 0 },
      {
        '--rv': 1,
        duration,
        stagger,
        ease: 'power3.out',
        onComplete() {
          items.forEach((el) => el.classList.add('in'));
        },
        scrollTrigger: {
          trigger: container,
          start: 'top 86%',
          once: true,
        },
      }
    );
    tweens.push(tw);
    if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
    if (isWork) {
      workRevealTween = tw;
      workRevealTrigger = tw.scrollTrigger || null;
    }
  }

  bindRevealGroup('#artworkGrid', '.card', { stagger: 0.06, duration: 0.65, isWork: true });
  bindRevealGroup('.vgrid', '.vcard', { stagger: 0.05, duration: 0.65 });
  bindRevealGroup('#about', '.reveal', { stagger: 0.08, duration: 0.7 });
  bindRevealGroup('#services .svc', 'article.reveal', { stagger: 0.08, duration: 0.7 });
  bindRevealGroup('#certificates .certs', '.cert.reveal', { stagger: 0.09, duration: 0.7 });
  bindRevealGroup('#experience .timeline', 'li.reveal', { stagger: 0.12, duration: 0.75 });

  // 5. Skills bars width fill
  const skillsGrid = document.querySelector('#skills .skills');
  if (skillsGrid) {
    const bars = [...skillsGrid.querySelectorAll('.bar i')];
    const st = ScrollTrigger.create({
      trigger: skillsGrid,
      start: 'top 82%',
      once: true,
      onEnter() {
        skillsGrid.classList.add('in');
        bars.forEach((bar, i) => {
          const targetW = bar.style.getPropertyValue('--v') || '0%';
          tweens.push(
            gsap.fromTo(
              bar,
              { width: '0%' },
              {
                width: targetW,
                duration: 1.05,
                delay: i * 0.04,
                ease: 'power2.out',
                clearProps: 'width',
              }
            )
          );
        });
      },
    });
    triggers.push(st);
  }

  // 6. Subtle inner-layer parallax (Desktop full tier only — no pin, CSS var --py only)
  if (activeMode === 'full' && tier === 'high' && window.innerWidth >= 1024) {
    const aboutImg = document.querySelector('#about figure img');
    if (aboutImg) {
      const tw = gsap.fromTo(
        aboutImg,
        { '--py': '-10px' },
        {
          '--py': '10px',
          ease: 'none',
          scrollTrigger: {
            trigger: '#about',
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        }
      );
      tweens.push(tw);
      if (tw.scrollTrigger) triggers.push(tw.scrollTrigger);
    }
  }

  // Attach ScrollTrigger to scroll store so layoutchange/langchange refreshes cleanly
  if (scroll && typeof scroll.attachScrollTrigger === 'function') {
    scroll.attachScrollTrigger(ScrollTrigger);
  }

  const unlockWorkCards = () => {
    if (workRevealTrigger) {
      try {
        workRevealTrigger.kill();
      } catch {
        // Ignore teardown errors
      }
      workRevealTrigger = null;
    }
    if (workRevealTween) {
      try {
        workRevealTween.kill();
      } catch {
        // Ignore teardown errors
      }
      workRevealTween = null;
    }
    gsap.killTweensOf('#artworkGrid .card');
    document.querySelectorAll('#artworkGrid .card').forEach(revealElementImmediately);
  };

  // Critical: whenever work category filter or pagination changes, show cards immediately
  cleanups.push(
    bus.on(EVENTS.LAYOUT_CHANGE, (detail) => {
      if (detail && (detail.reason === 'filter' || detail.reason === 'page')) {
        unlockWorkCards();
      } else {
        revealAllVisibleWorkCards();
      }
    })
  );

  // Keep ScrollTrigger synced after live language switch
  cleanups.push(
    bus.on(EVENTS.LANG_CHANGE, () => {
      revealAllVisibleWorkCards();
    })
  );

  function killAllGsap() {
    tweens.forEach((tw) => {
      try {
        tw.kill();
      } catch {
        // Ignore teardown errors
      }
    });
    tweens.length = 0;
    triggers.forEach((st) => {
      try {
        st.kill();
      } catch {
        // Ignore teardown errors
      }
    });
    triggers.length = 0;
  }

  return {
    pause() {
      tiltEnabled = false;
    },
    resume() {
      if (activeMode !== 'reduced') tiltEnabled = isFinePointer();
    },
    refresh() {
      revealAllVisibleWorkCards();
      if (ScrollTrigger && typeof ScrollTrigger.refresh === 'function') {
        ScrollTrigger.refresh();
      }
    },
    setTier(nextTier) {
      if (nextTier === 'reduced') {
        activeMode = 'reduced';
        tiltEnabled = false;
        killAllGsap();
        document.documentElement.classList.remove('motion-ready');
        revealAllImmediately();
      }
    },
    dispose() {
      tiltEnabled = false;
      killAllGsap();
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
    },
  };
}
