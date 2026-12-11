import { FILTER_DIRECTOR_QUIPS, type Locale } from '../data/site';
import type { WorkFilterKey } from './portfolio-filter';

export interface CreativeInteractionsApi {
  onFilterChange: (filterKey: WorkFilterKey) => void;
  onFaqOpen: (trigger: HTMLButtonElement) => void;
  onContactSent: () => void;
}

function pulseElement(el: HTMLElement | null): void {
  if (!el) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate(
    [
      { transform: 'scale(1) rotate(0deg)' },
      { transform: 'scale(1.045) rotate(-2deg)' },
      { transform: 'scale(1) rotate(0deg)' },
    ],
    { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  );
}

/**
 * Slide 01: Interactive 4-Lens Portrait Switcher (Warm Studio / CMYK Halftone / Riso / 35mm Noir)
 */
function initHeroLensSwitcher(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-hero-lens-btn]'));
  const layers = Array.from(document.querySelectorAll<HTMLElement>('[data-hero-lens-layer]'));
  const portraitStack = document.getElementById('hero-portrait-stack');
  if (buttons.length === 0 || layers.length === 0) return;

  const activateLens = (lensKey: string) => {
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.heroLensBtn === lensKey;
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    layers.forEach((layer) => {
      const isMatch = layer.dataset.heroLensLayer === lensKey;
      layer.classList.toggle('opacity-100', isMatch);
      layer.classList.toggle('z-10', isMatch);
      layer.classList.toggle('opacity-0', !isMatch);
      layer.classList.toggle('pointer-events-none', !isMatch);
      layer.classList.toggle('z-0', !isMatch);
    });

    pulseElement(portraitStack);
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const lens = btn.dataset.heroLensBtn;
      if (lens) activateLens(lens);
    });
  });
}

/**
 * Slide 02: 35mm Cinema Filmstrip Era Switcher synchronized with Career Timeline cards
 */
function initStoryFilmstrip(getLocale: () => Locale): void {
  const eraButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-story-era-btn]'));
  const eraLayers = Array.from(document.querySelectorAll<HTMLElement>('[data-story-era-layer]'));
  const careerCards = Array.from(document.querySelectorAll<HTMLElement>('[data-career-era-card]'));
  const timecodeEl = document.getElementById('story-film-timecode');
  const frameEl = document.getElementById('story-film-frame');
  const stockEl = document.getElementById('story-film-stock');
  const captionEl = document.getElementById('story-era-caption');

  if (eraButtons.length === 0 || eraLayers.length === 0) return;

  let activeIdx = 0;

  const selectEra = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(eraButtons.length - 1, idx));
    activeIdx = safeIdx;
    const btn = eraButtons[safeIdx];
    const locale = getLocale();

    eraButtons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === safeIdx));
    });

    eraLayers.forEach((layer, i) => {
      const active = i === safeIdx;
      layer.classList.toggle('opacity-100', active);
      layer.classList.toggle('scale-100', active);
      layer.classList.toggle('z-10', active);
      layer.classList.toggle('opacity-0', !active);
      layer.classList.toggle('scale-95', !active);
      layer.classList.toggle('pointer-events-none', !active);
      layer.classList.toggle('z-0', !active);
    });

    if (timecodeEl && btn.dataset.timecode) timecodeEl.textContent = btn.dataset.timecode;
    if (frameEl && btn.dataset.frame) frameEl.textContent = btn.dataset.frame;
    if (stockEl && btn.dataset.stock) stockEl.textContent = btn.dataset.stock;

    if (captionEl) {
      const lo = btn.dataset.captionLo ?? '';
      const en = btn.dataset.captionEn ?? '';
      captionEl.dataset.lo = lo;
      captionEl.dataset.en = en;
      captionEl.textContent = locale === 'lo' ? lo : en;
    }

    careerCards.forEach((card) => {
      const cardEra = Number(card.dataset.careerEraCard ?? '-1');
      const isLinked = cardEra === safeIdx;
      card.classList.toggle('ring-2', isLinked);
      card.classList.toggle('ring-vermilion', isLinked);
    });
  };

  eraButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => selectEra(idx));
  });

  careerCards.forEach((card) => {
    const idx = Number(card.dataset.careerEraCard ?? '0');
    card.addEventListener('click', () => selectEra(idx));
    card.addEventListener('mouseenter', () => selectEra(idx));
  });

  window.addEventListener('story:langchange', () => selectEra(activeIdx));
}

/**
 * Slide 03: "Inside My Head" Creative Brain Circuit Hub linked to 4 Recipe Cards
 */
function initCreativeBrain(getLocale: () => Locale): void {
  const nodes = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-brain-node]'));
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-recipe-card]'));
  const signalEl = document.getElementById('recipe-brain-signal');
  const brainPortrait = document.getElementById('recipe-brain-portrait');
  if (nodes.length === 0) return;

  let activeId = nodes[0].dataset.brainNode ?? '';

  const activateDiscipline = (id: string, animate = true) => {
    activeId = id;
    const locale = getLocale();
    let activeLo = '';
    let activeEn = '';

    nodes.forEach((node) => {
      const isMatch = node.dataset.brainNode === id;
      node.setAttribute('aria-pressed', String(isMatch));
      if (isMatch) {
        activeLo = node.dataset.noteLo ?? '';
        activeEn = node.dataset.noteEn ?? '';
      }
    });

    cards.forEach((card) => {
      const isMatch = card.dataset.recipeCard === id;
      card.dataset.brainActive = String(isMatch);
    });

    if (signalEl && (activeLo || activeEn)) {
      signalEl.dataset.lo = activeLo;
      signalEl.dataset.en = activeEn;
      signalEl.textContent = locale === 'lo' ? activeLo : activeEn;
    }

    if (animate) {
      pulseElement(brainPortrait);
    }
  };

  nodes.forEach((node) => {
    const id = node.dataset.brainNode ?? '';
    node.addEventListener('click', () => activateDiscipline(id, true));
    node.addEventListener('mouseenter', () => activateDiscipline(id, false));
  });

  cards.forEach((card) => {
    const id = card.dataset.recipeCard ?? '';
    card.addEventListener('mouseenter', () => activateDiscipline(id, false));
    card.addEventListener('focusin', () => activateDiscipline(id, false));
  });

  window.addEventListener('story:langchange', () => activateDiscipline(activeId, false));
}

/**
 * Slide 05: Live Broadcast CAM-A Viewfinder Telemetry on Video Card hover/focus
 */
function initBroadcastMonitor(getLocale: () => Locale): void {
  const cards = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-video-card]'));
  const titleEl = document.getElementById('broadcast-monitor-title');
  const metaEl = document.getElementById('broadcast-monitor-meta');
  if (cards.length === 0 || !titleEl || !metaEl) return;

  let lastCard: HTMLButtonElement | null = cards[0] ?? null;

  const syncMonitor = (card: HTMLButtonElement) => {
    lastCard = card;
    const locale = getLocale();
    const titleLo = card.dataset.titleLo ?? '';
    const titleEn = card.dataset.titleEn ?? '';
    const metaLo = card.dataset.metaLo ?? card.dataset.subLo ?? '';
    const metaEn = card.dataset.metaEn ?? card.dataset.subEn ?? '';

    titleEl.dataset.lo = titleLo;
    titleEl.dataset.en = titleEn;
    titleEl.textContent = locale === 'lo' ? titleLo : titleEn;

    metaEl.dataset.lo = metaLo;
    metaEl.dataset.en = metaEn;
    metaEl.textContent = locale === 'lo' ? metaLo : metaEn;
  };

  cards.forEach((card) => {
    card.addEventListener('mouseenter', () => syncMonitor(card));
    card.addEventListener('focus', () => syncMonitor(card));
  });

  window.addEventListener('story:langchange', () => {
    if (lastCard) syncMonitor(lastCard);
  });
}

export function initCreativeInteractions(getLocale: () => Locale): CreativeInteractionsApi {
  initHeroLensSwitcher();
  initStoryFilmstrip(getLocale);
  initCreativeBrain(getLocale);
  initBroadcastMonitor(getLocale);

  let lastFilterKey: WorkFilterKey = 'featured';
  let lastFaqTrigger: HTMLButtonElement | null = null;

  const updateFilterQuip = (filterKey: WorkFilterKey, animate: boolean) => {
    lastFilterKey = filterKey;
    const quipEl = document.getElementById('works-director-quip');
    const curatorPortrait = document.getElementById('works-curator-portrait');
    const quip = FILTER_DIRECTOR_QUIPS[filterKey] ?? FILTER_DIRECTOR_QUIPS.featured;
    if (quipEl) {
      quipEl.dataset.lo = quip.lo;
      quipEl.dataset.en = quip.en;
      quipEl.textContent = getLocale() === 'lo' ? quip.lo : quip.en;
    }
    if (animate) {
      pulseElement(curatorPortrait);
    }
  };

  const updateFaqHost = (trigger: HTMLButtonElement) => {
    lastFaqTrigger = trigger;
    const tagEl = document.getElementById('faq-host-tag');
    const bubbleEl = document.getElementById('faq-host-bubble');
    const tagLo = trigger.dataset.tagLo ?? 'FAQ';
    const tagEn = trigger.dataset.tagEn ?? 'FAQ';
    const qLo = trigger.dataset.qLo ?? '';
    const qEn = trigger.dataset.qEn ?? '';
    const locale = getLocale();

    if (tagEl) {
      tagEl.dataset.lo = `ຫົວຂໍ້: ${tagLo}`;
      tagEl.dataset.en = `TOPIC: ${tagEn}`;
      tagEl.textContent = locale === 'lo' ? tagEl.dataset.lo : tagEl.dataset.en;
    }
    if (bubbleEl && (qLo || qEn)) {
      bubbleEl.dataset.lo = `“${qLo}”`;
      bubbleEl.dataset.en = `“${qEn}”`;
      bubbleEl.textContent = locale === 'lo' ? bubbleEl.dataset.lo : bubbleEl.dataset.en;
    }
  };

  const celebrateContact = () => {
    const bubbleEl = document.getElementById('contact-portrait-bubble');
    const stampCard = document.getElementById('contact-stamp-card');
    const duotoneLayer = stampCard?.querySelector<HTMLElement>('[data-stamp-duotone]');
    const colorLayer = stampCard?.querySelector<HTMLElement>('[data-stamp-color]');

    if (duotoneLayer && colorLayer) {
      duotoneLayer.classList.add('opacity-0');
      colorLayer.classList.remove('opacity-0');
      colorLayer.classList.add('opacity-100');
    }
    pulseElement(stampCard);

    if (bubbleEl) {
      bubbleEl.dataset.lo = '“ຂອບໃຈສຳລັບຂໍ້ມູນໂຄງການ — ຂ້າພະເຈົ້າຈະກວດສອບ ແລະ ຕິດຕໍ່ກັບໂດຍໄວ.”';
      bubbleEl.dataset.en = '“Thank you for sharing your project details — I will review and respond shortly.”';
      bubbleEl.textContent = getLocale() === 'lo' ? bubbleEl.dataset.lo : bubbleEl.dataset.en;
    }
  };

  window.addEventListener('story:langchange', () => {
    updateFilterQuip(lastFilterKey, false);
    if (lastFaqTrigger) updateFaqHost(lastFaqTrigger);
  });

  return {
    onFilterChange: (filterKey) => updateFilterQuip(filterKey, true),
    onFaqOpen: (trigger) => updateFaqHost(trigger),
    onContactSent: () => celebrateContact(),
  };
}
