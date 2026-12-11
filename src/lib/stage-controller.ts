import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { STORY_SLIDE_META, type Locale } from '../data/site';
import {
  clamp,
  computeKineticVelocitySkew,
  computePortraitGlidePose,
  computeTilt3D,
  resolveSlideIndexById,
} from './scrollytelling';

export interface StageController {
  pauseScroll: () => void;
  resumeScroll: () => void;
  scrollToHash: (hash: string) => void;
  refresh: () => void;
  destroy: () => void;
}

export function initStageController(getLocale: () => Locale = () => 'lo'): StageController {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const prefersReduced = reducedMotionQuery.matches;

  let lenis: Lenis | null = null;
  let rafCallback: ((time: number) => void) | null = null;
  let ctx: gsap.Context | null = null;
  let savedScrollY = 0;
  let isLocked = false;
  let activeSlideIndex = 0;

  const progressBar = document.getElementById('scroll-progress-bar');
  const navSlideIndicator = document.getElementById('nav-slide-indicator');
  const companionBox = document.getElementById('director-companion');
  const companionCode = document.getElementById('companion-slide-code');
  const companionTitle = document.getElementById('companion-slide-title');
  const companionQuip = document.getElementById('companion-quip');
  const railAvatar = document.getElementById('slide-rail-avatar');
  const railNextBtn = document.getElementById('slide-rail-next-btn');

  const updateScrollProgressBar = () => {
    if (!progressBar) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = clamp(window.scrollY / maxScroll, 0, 1);
    progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  };

  window.addEventListener('scroll', updateScrollProgressBar, { passive: true });
  updateScrollProgressBar();

  // Sync top nav, 7-slide right rail, and bottom-left Director Companion Pill.
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-nav-target]'));
  const railLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-slide-rail-link]'));
  const slideSections = Array.from(document.querySelectorAll<HTMLElement>('[data-slide-section]'));

  const syncSlideHud = (slideId: string) => {
    const idx = resolveSlideIndexById(slideId);
    activeSlideIndex = idx;
    const meta = STORY_SLIDE_META[idx] ?? STORY_SLIDE_META[0];
    const locale = getLocale();

    navLinks.forEach((link) => {
      const target = link.dataset.navTarget;
      const active = target === slideId || (target === 'story' && slideId === 'why');
      link.dataset.active = String(active);
    });

    railLinks.forEach((link) => {
      link.dataset.active = String(link.dataset.slideRailLink === slideId);
    });

    if (navSlideIndicator) {
      navSlideIndicator.textContent = `SLIDE ${meta.number} / 07`;
    }
    if (companionBox) {
      const showCompanion = idx > 0;
      companionBox.classList.toggle('opacity-0', !showCompanion);
      companionBox.classList.toggle('pointer-events-none', !showCompanion);
      companionBox.classList.toggle('translate-y-3', !showCompanion);
    }
    if (companionCode) {
      companionCode.textContent = `${meta.number} / 07`;
    }
    if (companionTitle) {
      companionTitle.dataset.lo = meta.label.lo;
      companionTitle.dataset.en = meta.label.en;
      companionTitle.textContent = locale === 'lo' ? meta.label.lo : meta.label.en;
    }
    if (companionQuip) {
      companionQuip.dataset.lo = meta.quip.lo;
      companionQuip.dataset.en = meta.quip.en;
      companionQuip.textContent = locale === 'lo' ? meta.quip.lo : meta.quip.en;
    }
    if (railAvatar && !prefersReduced) {
      const angle = (idx % 2 === 0 ? -1 : 1) * (idx === 0 ? 0 : 7);
      railAvatar.style.transform = `rotate(${angle}deg)`;
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const slideId = (entry.target as HTMLElement).dataset.slideSection ?? entry.target.id;
        if (slideId) {
          syncSlideHud(slideId);
        }
      }
    },
    { rootMargin: '-28% 0px -48% 0px', threshold: 0.01 }
  );

  slideSections.forEach((sec) => observer.observe(sec));

  const onLangChange = () => {
    const currentMeta = STORY_SLIDE_META[activeSlideIndex] ?? STORY_SLIDE_META[0];
    syncSlideHud(currentMeta.id);
  };
  window.addEventListener('story:langchange', onLangChange);

  // Pointer-driven 3D parallax tilt on Hero Magazine Cover Stage (desktop + non-reduced-motion)
  const heroTiltStage = document.getElementById('hero-tilt-stage');
  const heroPortrait = document.getElementById('hero-portrait-figure');

  const handleHeroPointerMove = (event: PointerEvent) => {
    if (prefersReduced || !heroTiltStage || !heroPortrait || !desktopQuery.matches) return;
    const rect = heroTiltStage.getBoundingClientRect();
    const normX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const normY = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    const tilt = computeTilt3D(normX, normY, 8.5, prefersReduced);

    gsap.to(heroPortrait, {
      rotateX: tilt.rotateX,
      rotateY: tilt.rotateY,
      duration: 0.45,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  const handleHeroPointerLeave = () => {
    if (prefersReduced || !heroPortrait) return;
    gsap.to(heroPortrait, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.65,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  };

  if (heroTiltStage && !prefersReduced) {
    heroTiltStage.addEventListener('pointermove', handleHeroPointerMove);
    heroTiltStage.addEventListener('pointerleave', handleHeroPointerLeave);
  }

  // Only engage Lenis & GSAP ScrollTrigger choreography when reduced motion is OFF.
  if (!prefersReduced) {
    gsap.registerPlugin(ScrollTrigger);

    lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.4,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    lenis.on('scroll', () => {
      ScrollTrigger.update();
      updateScrollProgressBar();
    });

    rafCallback = (time: number) => {
      lenis?.raf(time * 1000);
    };
    gsap.ticker.add(rafCallback);
    gsap.ticker.lagSmoothing(0);

    ctx = gsap.context(() => {
      const heroSection = document.getElementById('hero');
      const storySection = document.getElementById('story');

      // Slide 01: Editorial Cover Entrance + Scroll Glide
      if (heroPortrait && heroSection && storySection && desktopQuery.matches) {
        gsap.fromTo(
          heroPortrait,
          { y: 24, opacity: 0.01, scale: 0.94 },
          { y: 0, opacity: 1, scale: 1, duration: 0.85, ease: 'power3.out' }
        );

        ScrollTrigger.create({
          trigger: heroSection,
          start: 'top top',
          endTrigger: storySection,
          end: 'center center',
          scrub: 0.65,
          onUpdate: (self) => {
            const pose = computePortraitGlidePose(self.progress, false);
            gsap.set(heroPortrait, {
              xPercent: pose.xPercent * 0.32,
              y: pose.yPx,
              scale: pose.scale,
              rotate: pose.rotateDeg,
              force3D: true,
            });
          },
        });
      }

      // Slide 02: 35mm Filmstrip Portrait Glide-In
      const storyPortrait = document.getElementById('story-portrait-figure');
      if (storyPortrait && storySection) {
        gsap.fromTo(
          storyPortrait,
          { y: 22, rotate: -3.5, scale: 0.95 },
          {
            y: 0,
            rotate: 0,
            scale: 1.02,
            ease: 'none',
            scrollTrigger: {
              trigger: storySection,
              start: 'top 85%',
              end: 'center 52%',
              scrub: 0.65,
            },
          }
        );
      }

      // Slide 03: Creative Brain Portrait Pop-In + Recipe Meter Pips & Bars
      const brainPortrait = document.getElementById('recipe-brain-portrait');
      if (brainPortrait) {
        gsap.from(brainPortrait, {
          scale: 0.84,
          rotate: -6,
          opacity: 0,
          duration: 0.75,
          ease: 'back.out(1.6)',
          scrollTrigger: {
            trigger: brainPortrait,
            start: 'top 85%',
            once: true,
          },
        });
      }

      document.querySelectorAll<HTMLElement>('[data-recipe-card]').forEach((card) => {
        const activePips = card.querySelectorAll<HTMLElement>('[data-meter-pip="filled"]');
        const bars = card.querySelectorAll<HTMLElement>('[data-tool-bar]');
        if (activePips.length > 0) {
          gsap.from(activePips, {
            scale: 0.55,
            opacity: 0.2,
            stagger: 0.08,
            duration: 0.45,
            ease: 'back.out(1.7)',
            scrollTrigger: {
              trigger: card,
              start: 'top 84%',
              once: true,
            },
          });
        }
        if (bars.length > 0) {
          gsap.from(bars, {
            scaleX: 0,
            transformOrigin: 'left center',
            stagger: 0.06,
            duration: 0.65,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 84%',
              once: true,
            },
          });
        }
      });

      // Slide 04: Curator Wax-Seal Portrait Reveal
      const curatorPortrait = document.getElementById('works-curator-portrait');
      if (curatorPortrait) {
        gsap.from(curatorPortrait, {
          scale: 0.88,
          rotate: -5,
          opacity: 0,
          duration: 0.65,
          ease: 'back.out(1.6)',
          scrollTrigger: {
            trigger: curatorPortrait,
            start: 'top 86%',
            once: true,
          },
        });
      }

      // Slide 05: Broadcast Noir Viewfinder Camera Focus Settle
      const broadcastPortrait = document.getElementById('broadcast-portrait-figure');
      if (broadcastPortrait) {
        gsap.from(broadcastPortrait, {
          scale: 1.12,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: broadcastPortrait,
            start: 'top 86%',
            once: true,
          },
        });
      }

      // Slide 06: 3D Kinetic Statement Face Sandwich (Track A Behind, Portrait Center, Track B Front)
      const kineticSection = document.getElementById('why');
      const kineticTrackA = document.getElementById('kinetic-track-a');
      const kineticTrackB = document.getElementById('kinetic-track-b');
      const whyPortrait = document.getElementById('why-manifesto-portrait');

      if (kineticSection && kineticTrackA && kineticTrackB) {
        gsap.fromTo(
          kineticTrackA,
          { xPercent: 4 },
          {
            xPercent: -12,
            ease: 'none',
            scrollTrigger: {
              trigger: kineticSection,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.55,
              onUpdate: (self) => {
                const skew = computeKineticVelocitySkew(self.getVelocity(), 4.5, false);
                gsap.set(kineticTrackA, { skewX: skew });
              },
            },
          }
        );

        gsap.fromTo(
          kineticTrackB,
          { xPercent: -10 },
          {
            xPercent: 8,
            ease: 'none',
            scrollTrigger: {
              trigger: kineticSection,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.55,
            },
          }
        );

        if (whyPortrait) {
          gsap.fromTo(
            whyPortrait,
            { y: 28, scale: 0.92, rotate: -3 },
            {
              y: -12,
              scale: 1.06,
              rotate: 2,
              ease: 'none',
              scrollTrigger: {
                trigger: kineticSection,
                start: 'top bottom',
                end: 'center center',
                scrub: 0.7,
              },
            }
          );
        }
      }

      // Slide 07: Grand Finale Footer Portrait Peek Rise
      const footerPortrait = document.getElementById('footer-loop-portrait');
      if (footerPortrait) {
        gsap.fromTo(
          footerPortrait,
          { y: 36, scale: 0.92 },
          {
            y: 0,
            scale: 1.03,
            ease: 'none',
            scrollTrigger: {
              trigger: footerPortrait,
              start: 'top 95%',
              end: 'bottom 85%',
              scrub: 0.6,
            },
          }
        );
      }

      // Parallax Floating Stickers across Slides
      document.querySelectorAll<HTMLElement>('[data-parallax-speed]').forEach((sticker) => {
        const speed = Number(sticker.dataset.parallaxSpeed ?? '0');
        if (!Number.isFinite(speed) || speed === 0) return;
        const baseTilt = Number(sticker.dataset.baseTilt ?? '0');
        gsap.fromTo(
          sticker,
          { y: speed * -18, rotate: baseTilt - 2 },
          {
            y: speed * 26,
            rotate: baseTilt + 3,
            ease: 'none',
            scrollTrigger: {
              trigger: sticker.closest('section') ?? sticker,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      });

      // Crisp editorial card reveals
      document.querySelectorAll<HTMLElement>('[data-editorial-reveal]').forEach((el) => {
        gsap.from(el, {
          y: 22,
          opacity: 0,
          duration: 0.55,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    });
  }

  const pauseScroll = () => {
    if (isLocked) return;
    isLocked = true;
    savedScrollY = window.scrollY;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  };

  const resumeScroll = () => {
    if (!isLocked) return;
    isLocked = false;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    if (lenis) {
      lenis.start();
      lenis.scrollTo(savedScrollY, { immediate: true });
    } else {
      window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
    }
  };

  const scrollToHash = (hash: string) => {
    const cleanId = hash.replace(/^#/, '');
    const target = cleanId ? document.getElementById(cleanId) : null;
    if (!target) return;

    if (lenis && !prefersReduced) {
      lenis.scrollTo(target, { offset: -64, duration: 1.0 });
    } else {
      const top = target.getBoundingClientRect().top + window.scrollY - 64;
      window.scrollTo({ top: Math.max(0, top), behavior: prefersReduced ? 'auto' : 'smooth' });
    }
  };

  // Next-Slide step button in Right-Edge Story Rail
  const handleNextSlideClick = () => {
    const nextIdx = (activeSlideIndex + 1) % STORY_SLIDE_META.length;
    const nextMeta = STORY_SLIDE_META[nextIdx];
    if (nextMeta) {
      scrollToHash(`#${nextMeta.id}`);
    }
  };
  railNextBtn?.addEventListener('click', handleNextSlideClick);

  // Intercept internal anchor links for smooth Lenis navigation.
  const handleAnchorClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const href = anchor.getAttribute('href');
    if (!href || href === '#') return;
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    event.preventDefault();
    scrollToHash(href);
  };

  document.addEventListener('click', handleAnchorClick);

  return {
    pauseScroll,
    resumeScroll,
    scrollToHash,
    refresh: () => {
      if (!prefersReduced) {
        ScrollTrigger.refresh();
      }
    },
    destroy: () => {
      observer.disconnect();
      window.removeEventListener('story:langchange', onLangChange);
      railNextBtn?.removeEventListener('click', handleNextSlideClick);
      heroTiltStage?.removeEventListener('pointermove', handleHeroPointerMove);
      heroTiltStage?.removeEventListener('pointerleave', handleHeroPointerLeave);
      document.removeEventListener('click', handleAnchorClick);
      window.removeEventListener('scroll', updateScrollProgressBar);
      if (rafCallback) {
        gsap.ticker.remove(rafCallback);
      }
      ctx?.revert();
      lenis?.destroy();
    },
  };
}
