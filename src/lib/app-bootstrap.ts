import { SITE } from '../data/site';
import { initContactForm } from './contact-form';
import { initCreativeInteractions } from './creative-interactions';
import { initI18n } from './i18n';
import { initMediaModal, type LightboxItem, type VideoModalItem } from './modal-manager';
import {
  filterArtworks,
  isWorkFilterKey,
  paginateItems,
  type ArtworkCategory,
  type WorkFilterKey,
} from './portfolio-filter';
import { initStageController } from './stage-controller';

interface DomArtworkEntry {
  id: string;
  category: ArtworkCategory;
  featured: boolean;
  el: HTMLButtonElement;
  lightbox: LightboxItem;
}

function initMobileDrawer(): void {
  const toggleBtn = document.getElementById('mobile-menu-toggle') as HTMLButtonElement | null;
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!toggleBtn || !drawer) return;

  const setOpen = (open: boolean) => {
    drawer.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
  };

  toggleBtn.addEventListener('click', () => {
    setOpen(drawer.hidden);
  });

  drawer.querySelectorAll<HTMLAnchorElement>('[data-mobile-nav-link]').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !drawer.hidden) {
      setOpen(false);
      toggleBtn.focus();
    }
  });
}

function initFaqAccordion(
  onLayoutChange: () => void,
  onOpenTrigger: (trigger: HTMLButtonElement) => void
): void {
  const triggers = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-faq-trigger]'));
  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const panelId = trigger.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      const icon = trigger.querySelector<HTMLElement>('[data-faq-icon]');
      if (!panel) return;

      const isCurrentlyOpen = trigger.getAttribute('aria-expanded') === 'true';
      const nextOpen = !isCurrentlyOpen;

      trigger.setAttribute('aria-expanded', String(nextOpen));
      panel.hidden = !nextOpen;
      if (icon) {
        icon.textContent = nextOpen ? '−' : '+';
      }

      if (nextOpen) {
        onOpenTrigger(trigger);
      }
      onLayoutChange();
    });
  });
}

function initEnquireShortcuts(scrollToHash: (hash: string) => void): void {
  const selectEl = document.getElementById('contact-type') as HTMLSelectElement | null;
  document.querySelectorAll<HTMLButtonElement>('[data-enquire-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const projectType = btn.dataset.enquireType;
      if (selectEl && projectType) {
        selectEl.value = projectType;
      }
      scrollToHash('#contact');
      window.setTimeout(() => {
        document.getElementById('contact-name')?.focus({ preventScroll: true });
      }, 450);
    });
  });
}

export function bootStoryPortfolio(): void {
  const i18n = initI18n(SITE.title);
  const stage = initStageController(i18n.getLocale);
  const modal = initMediaModal(stage, i18n.getLocale);
  const creative = initCreativeInteractions(i18n.getLocale);

  initMobileDrawer();
  initFaqAccordion(() => stage.refresh(), (trigger) => creative.onFaqOpen(trigger));
  initEnquireShortcuts(stage.scrollToHash);
  initContactForm(i18n.getLocale, () => creative.onContactSent());

  // Wire Artwork Filter, Pagination, Director Quip, and Lightbox
  const filterButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-work-filter]'));
  const countStatus = document.getElementById('artwork-count-status');
  const pager = document.getElementById('artwork-pager');
  const prevPageBtn = document.getElementById('artwork-prev-btn') as HTMLButtonElement | null;
  const nextPageBtn = document.getElementById('artwork-next-btn') as HTMLButtonElement | null;
  const pageLabel = document.getElementById('artwork-page-label');

  const artworkEntries: DomArtworkEntry[] = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-artwork-card]')
  ).map((el) => ({
    id: el.dataset.id ?? '',
    category: (el.dataset.category as ArtworkCategory) ?? 'corporate',
    featured: el.dataset.featured === 'true',
    el,
    lightbox: {
      id: el.dataset.id ?? '',
      src: el.dataset.fullSrc ?? '',
      titleLo: el.dataset.titleLo ?? '',
      titleEn: el.dataset.titleEn ?? '',
      subtitleLo: el.dataset.subLo ?? '',
      subtitleEn: el.dataset.subEn ?? '',
      sourceUrl: el.dataset.sourceUrl || undefined,
    },
  }));

  let activeFilter: WorkFilterKey = 'featured';
  let currentPage = 1;
  let activeMatches: DomArtworkEntry[] = [];

  const renderArtworkGrid = (refreshTriggers = false) => {
    activeMatches = filterArtworks(artworkEntries, activeFilter);
    const pageSize = activeFilter === 'featured' ? 10 : 9;
    const paged = paginateItems(activeMatches, currentPage, pageSize);
    currentPage = paged.page;

    const visibleIds = new Set(paged.slice.map((item) => item.id));
    artworkEntries.forEach((entry) => {
      entry.el.hidden = !visibleIds.has(entry.id);
    });

    if (countStatus) {
      countStatus.textContent =
        paged.totalItems === 0
          ? '0 / 0'
          : `${paged.startIndex}–${paged.endIndex} / ${paged.totalItems}`;
    }

    if (pager && prevPageBtn && nextPageBtn && pageLabel) {
      pager.hidden = paged.totalPages <= 1;
      prevPageBtn.disabled = paged.page <= 1;
      nextPageBtn.disabled = paged.page >= paged.totalPages;
      pageLabel.textContent = `${paged.page} / ${paged.totalPages}`;
    }

    filterButtons.forEach((btn) => {
      const isSelected = btn.dataset.workFilter === activeFilter;
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (refreshTriggers) {
      stage.refresh();
    }
  };

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.workFilter;
      if (!isWorkFilterKey(key)) return;
      activeFilter = key;
      currentPage = 1;
      renderArtworkGrid(true);
      creative.onFilterChange(key);
    });
  });

  prevPageBtn?.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage -= 1;
      renderArtworkGrid(true);
    }
  });

  nextPageBtn?.addEventListener('click', () => {
    currentPage += 1;
    renderArtworkGrid(true);
  });

  // Keep cover previews independent of the gallery's current filter and page.
  const highlights = artworkEntries.filter((entry) => entry.featured).map((entry) => entry.lightbox);
  document.querySelectorAll<HTMLButtonElement>('[data-cover-art]').forEach((button) => {
    const index = highlights.findIndex((item) => item.id === button.dataset.coverArt);
    if (index >= 0) {
      button.addEventListener('click', () => modal.openImageList(highlights, index, button));
    }
  });

  artworkEntries.forEach((entry) => {
    entry.el.addEventListener('click', () => {
      const list = activeMatches.map((m) => m.lightbox);
      const idx = Math.max(
        0,
        activeMatches.findIndex((m) => m.id === entry.id)
      );
      modal.openImageList(list, idx, entry.el);
    });
  });

  renderArtworkGrid(false);

  // Wire Video Cards -> Video Player Modal
  const videoCards = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-video-card]'));
  const videoModalList: VideoModalItem[] = videoCards.map((el) => ({
    id: el.dataset.id ?? '',
    kind: el.dataset.kind === 'local-mp4' ? 'local-mp4' : 'drive-embed',
    videoSrc: el.dataset.videoSrc || undefined,
    driveId: el.dataset.driveId || undefined,
    posterSrc: el.dataset.posterSrc ?? '',
    aspect: el.dataset.aspect === 'landscape' ? 'landscape' : 'vertical',
    titleLo: el.dataset.titleLo ?? '',
    titleEn: el.dataset.titleEn ?? '',
    subtitleLo: el.dataset.subLo ?? '',
    subtitleEn: el.dataset.subEn ?? '',
    descriptionLo: el.dataset.descLo ?? '',
    descriptionEn: el.dataset.descEn ?? '',
  }));

  videoCards.forEach((el, index) => {
    el.addEventListener('click', () => {
      modal.openVideoList(videoModalList, index, el);
    });
  });

  // Wire Google Gemini Certificates -> Image Lightbox
  const certCards = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cert-card]'));
  const certLightboxList: LightboxItem[] = certCards.map((el) => ({
    id: el.dataset.id ?? '',
    src: el.dataset.fullSrc ?? '',
    titleLo: el.dataset.titleLo ?? '',
    titleEn: el.dataset.titleEn ?? '',
    subtitleLo: el.dataset.subLo ?? '',
    subtitleEn: el.dataset.subEn ?? '',
  }));

  certCards.forEach((el, index) => {
    el.addEventListener('click', () => {
      modal.openImageList(certLightboxList, index, el);
    });
  });
}
