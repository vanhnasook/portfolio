import { SITE } from '../data/site';
import { initContactForm } from './contact-form';
import { initI18n } from './i18n';
import {
  LANDING_MOBILE_QUERY,
  computePointerTiltOffset,
  computeSectionAnchors,
  computeShadowScaleX,
  computeTargetPose,
  lerp,
  parsePose,
  resolveHeroVideoSrc,
  stepSmoothedPose,
  type LandingPose,
  type PointerTiltOffset,
} from './landing-3d-math';
import { initMediaModal, type LightboxItem } from './modal-manager';

function createModalScrollLock() {
  return {
    pauseScroll() {
      document.documentElement.style.overflow = 'hidden';
    },
    resumeScroll() {
      document.documentElement.style.overflow = '';
    },
  };
}

function initHeroVideoController(
  video: HTMLVideoElement,
  rig: HTMLElement,
  mobileMq: MediaQueryList,
  reduceMq: MediaQueryList
): void {
  let activeSrc = '';

  const markPlaying = () => {
    if (!reduceMq.matches) {
      video.dataset.playing = 'true';
    }
  };

  video.addEventListener('playing', markPlaying);
  video.addEventListener('canplay', () => {
    if (!reduceMq.matches && video.paused) {
      void video.play().catch(() => {
        // Keep the crisp poster visible if autoplay is blocked by browser policy.
      });
    }
  });

  const syncVideoState = () => {
    if (reduceMq.matches) {
      rig.dataset.motion = 'reduced';
      video.dataset.playing = 'false';
      video.autoplay = false;
      video.removeAttribute('autoplay');
      video.pause();
      return;
    }

    rig.dataset.motion = 'full';
    const desiredSrc = resolveHeroVideoSrc(mobileMq.matches);
    if (activeSrc !== desiredSrc) {
      activeSrc = desiredSrc;
      video.dataset.playing = 'false';
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.src = desiredSrc;
      video.load();
    }

    void video.play().catch(() => {
      // Poster image stays visible underneath if playback is deferred.
    });
  };

  mobileMq.addEventListener('change', syncVideoState);
  reduceMq.addEventListener('change', syncVideoState);
  syncVideoState();
}

function initScrollRig(mobileMq: MediaQueryList, reduceMq: MediaQueryList): void {
  const rig = document.getElementById('l3d-rig');
  const phone = document.getElementById('l3d-phone');
  const shadow = document.getElementById('l3d-shadow');
  const video = document.getElementById('l3d-video') as HTMLVideoElement | null;
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-pose]'));
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-l3d-nav-link]'));

  if (!rig || !phone || !shadow || sections.length === 0) return;

  if (video) {
    initHeroVideoController(video, rig, mobileMq, reduceMq);
  }

  let anchors: number[] = [];
  let poses: LandingPose[] = [];
  let currentPose: LandingPose | null = null;
  let pointerNorm = { x: 0, y: 0 };
  let currentTilt: PointerTiltOffset = { rx: 0, ry: 0, shiftX: 0, shiftY: 0 };
  let lastTs = 0;
  let rafId = 0;

  const measure = () => {
    const metrics = sections.map((section) => ({
      offsetTop: section.offsetTop,
      offsetHeight: section.offsetHeight,
    }));
    anchors = computeSectionAnchors(
      metrics,
      window.innerHeight,
      document.documentElement.scrollHeight
    );
    poses = sections.map((section) =>
      parsePose(mobileMq.matches ? section.dataset.poseM : section.dataset.pose)
    );
  };

  const renderPose = (ts: number) => {
    const reduced = reduceMq.matches;
    const isMobile = mobileMq.matches;
    const target = computeTargetPose(window.scrollY, anchors, poses, reduced);
    const dt = lastTs > 0 ? ts - lastTs : 16.7;
    lastTs = ts;

    currentPose = stepSmoothedPose(currentPose, target, dt, reduced);
    const tiltTarget = computePointerTiltOffset(pointerNorm.x, pointerNorm.y, isMobile, reduced);
    const tiltFactor = 1 - Math.pow(1 - 0.14, Math.min(100, Math.max(0, dt)) / 16.7);
    if (reduced || isMobile) {
      currentTilt = { rx: 0, ry: 0, shiftX: 0, shiftY: 0 };
    } else {
      currentTilt = {
        rx: currentTilt.rx + (tiltTarget.rx - currentTilt.rx) * tiltFactor,
        ry: currentTilt.ry + (tiltTarget.ry - currentTilt.ry) * tiltFactor,
        shiftX: currentTilt.shiftX + (tiltTarget.shiftX - currentTilt.shiftX) * tiltFactor,
        shiftY: currentTilt.shiftY + (tiltTarget.shiftY - currentTilt.shiftY) * tiltFactor,
      };
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const px = currentPose.x * width + currentTilt.shiftX;
    const py = currentPose.y * height + currentTilt.shiftY;
    const rx = currentPose.rx + currentTilt.rx;
    const ry = currentPose.ry + currentTilt.ry;

    phone.style.transform = `translate(-50%, -50%) translate3d(${px}px, ${py}px, 0) scale(${currentPose.s}) rotateX(${rx}deg) rotateY(${ry}deg)`;

    const phoneHeight = phone.offsetHeight * currentPose.s;
    const shadowScaleX = computeShadowScaleX(ry, currentPose.s);
    shadow.style.transform = `translate(-50%, -50%) translate3d(${px}px, ${py + phoneHeight / 2 + 18}px, 0) scale(${shadowScaleX}, ${currentPose.s})`;

    const activeSection = sections[target.activeIndex];
    const activeId = activeSection?.id ?? 'hero';
    rig.dataset.activeSection = activeId;

    navLinks.forEach((link) => {
      const isCurrent = link.getAttribute('href') === `#${activeId}`;
      if (isCurrent) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const tick = (ts: number) => {
    renderPose(ts);
    if (!reduceMq.matches) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  const startOrSync = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
    if (reduceMq.matches) {
      renderPose(performance.now());
    } else {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  window.addEventListener('resize', () => {
    measure();
    if (reduceMq.matches) {
      renderPose(performance.now());
    }
  });

  window.addEventListener(
    'scroll',
    () => {
      if (reduceMq.matches) {
        renderPose(performance.now());
      }
    },
    { passive: true }
  );

  mobileMq.addEventListener('change', () => {
    measure();
    renderPose(performance.now());
  });

  reduceMq.addEventListener('change', () => {
    currentPose = null;
    pointerNorm = { x: 0, y: 0 };
    startOrSync();
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      if (reduceMq.matches || mobileMq.matches || window.innerWidth <= 0 || window.innerHeight <= 0) {
        return;
      }
      pointerNorm = {
        x: event.clientX / window.innerWidth - 0.5,
        y: event.clientY / window.innerHeight - 0.5,
      };
    },
    { passive: true }
  );

  const resetPointer = () => {
    pointerNorm = { x: 0, y: 0 };
  };
  document.addEventListener('pointerleave', resetPointer);
  window.addEventListener('blur', resetPointer);

  const contactForm = document.getElementById('landing-contact-form');
  if (contactForm) {
    contactForm.addEventListener('focusin', () => {
      rig.dataset.formFocused = 'true';
    });
    contactForm.addEventListener('focusout', () => {
      window.requestAnimationFrame(() => {
        rig.dataset.formFocused = contactForm.contains(document.activeElement) ? 'true' : 'false';
      });
    });
  }

  const applyQueryJump = () => {
    const atParam = new URLSearchParams(window.location.search).get('at');
    if (atParam === null || anchors.length === 0) return;
    const value = Number(atParam);
    if (!Number.isFinite(value)) return;
    const clampedIndex = Math.max(0, Math.min(anchors.length - 1, value));
    const floorIndex = Math.floor(clampedIndex);
    const ceilIndex = Math.min(anchors.length - 1, Math.ceil(clampedIndex));
    const y = lerp(anchors[floorIndex], anchors[ceilIndex], clampedIndex - floorIndex);
    window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    currentPose = null;
    renderPose(performance.now());
  };

  measure();
  startOrSync();

  const remeasureAfterFonts = async () => {
    if ('fonts' in document) {
      await document.fonts.ready;
    }
    measure();
    applyQueryJump();
    renderPose(performance.now());
  };

  if (document.readyState === 'complete') {
    void remeasureAfterFonts();
  } else {
    window.addEventListener('load', () => void remeasureAfterFonts(), { once: true });
  }
}

function initServiceShortcuts(): void {
  const selectEl = document.getElementById('landing-contact-type') as HTMLSelectElement | null;
  const nameEl = document.getElementById('landing-contact-name');
  const contactSection = document.getElementById('contact');

  document.querySelectorAll<HTMLElement>('[data-landing-enquire]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      event.preventDefault();
      const projectType = trigger.dataset.landingEnquire;
      if (selectEl && projectType) {
        selectEl.value = projectType;
      }
      contactSection?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
      window.setTimeout(() => {
        nameEl?.focus({ preventScroll: true });
      }, 350);
    });
  });
}

function initWorkLightbox(getLocale: () => 'lo' | 'en'): void {
  const workButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-landing-work]')
  );
  if (workButtons.length === 0) return;

  const modal = initMediaModal(createModalScrollLock(), getLocale);
  const lightboxItems: LightboxItem[] = workButtons.map((btn) => ({
    id: btn.dataset.id ?? '',
    src: btn.dataset.fullSrc ?? '',
    titleLo: btn.dataset.titleLo ?? '',
    titleEn: btn.dataset.titleEn ?? '',
    subtitleLo: btn.dataset.subLo ?? '',
    subtitleEn: btn.dataset.subEn ?? '',
    sourceUrl: btn.dataset.sourceUrl || undefined,
  }));

  workButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
      modal.openImageList(lightboxItems, index, btn);
    });
  });
}

function initLandingMobileDrawer(mobileMq: MediaQueryList): void {
  const toggleBtn = document.getElementById('l3d-menu-toggle') as HTMLButtonElement | null;
  const drawer = document.getElementById('l3d-mobile-drawer');
  if (!toggleBtn || !drawer) return;

  const setOpen = (open: boolean) => {
    drawer.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
  };

  toggleBtn.addEventListener('click', () => {
    setOpen(drawer.hidden);
  });

  drawer.querySelectorAll<HTMLAnchorElement>('[data-l3d-mobile-link]').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.hidden) {
      setOpen(false);
      toggleBtn.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (drawer.hidden) return;
    const target = event.target as Node | null;
    if (target && !drawer.contains(target) && !toggleBtn.contains(target)) {
      setOpen(false);
    }
  });

  mobileMq.addEventListener('change', (event) => {
    if (!event.matches && !drawer.hidden) {
      setOpen(false);
    }
  });
}

export function bootLanding3D(): void {
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }

  const i18n = initI18n(SITE.landing.title);
  const mobileMq = window.matchMedia(LANDING_MOBILE_QUERY);
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  initLandingMobileDrawer(mobileMq);
  initScrollRig(mobileMq, reduceMq);
  initServiceShortcuts();
  initWorkLightbox(i18n.getLocale);
  initContactForm(i18n.getLocale, undefined, {
    formId: 'landing-contact-form',
    statusId: 'landing-contact-status',
    submitBtnId: 'landing-contact-submit-btn',
    submitLabelId: 'landing-contact-submit-label',
    nameInputId: 'landing-contact-name',
    emailInputId: 'landing-contact-email',
    messageInputId: 'landing-contact-message',
    successStatusClass: 'l3d-status l3d-status-success',
    errorStatusClass: 'l3d-status l3d-status-error',
  });
}
