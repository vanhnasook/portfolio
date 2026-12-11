import type { Locale } from './i18n';
import { stepCircularIndex } from './portfolio-filter';
import type { StageController } from './stage-controller';

export interface LightboxItem {
  id: string;
  src: string;
  titleLo: string;
  titleEn: string;
  subtitleLo: string;
  subtitleEn: string;
  sourceUrl?: string;
}

export interface VideoModalItem {
  id: string;
  kind: 'local-mp4' | 'drive-embed';
  videoSrc?: string;
  driveId?: string;
  posterSrc: string;
  titleLo: string;
  titleEn: string;
  subtitleLo: string;
  subtitleEn: string;
  descriptionLo: string;
  descriptionEn: string;
  aspect: 'vertical' | 'landscape';
}

export interface ModalController {
  openImageList: (items: LightboxItem[], index: number, opener?: HTMLElement | null) => void;
  openVideoList: (items: VideoModalItem[], index: number, opener?: HTMLElement | null) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function initMediaModal(
  stage: Pick<StageController, 'pauseScroll' | 'resumeScroll'>,
  getLocale: () => Locale
): ModalController {
  const root = document.getElementById('media-modal');
  const backdrop = document.getElementById('media-modal-backdrop');
  const closeBtn = document.getElementById('media-modal-close') as HTMLButtonElement | null;
  const prevBtn = document.getElementById('media-modal-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('media-modal-next') as HTMLButtonElement | null;

  const imageStage = document.getElementById('media-modal-image-stage');
  const imgEl = document.getElementById('media-modal-img') as HTMLImageElement | null;

  const videoStage = document.getElementById('media-modal-video-stage');
  const videoEl = document.getElementById('media-modal-video') as HTMLVideoElement | null;
  const iframeEl = document.getElementById('media-modal-iframe') as HTMLIFrameElement | null;
  const externalLink = document.getElementById('media-modal-external') as HTMLAnchorElement | null;
  const errorBox = document.getElementById('media-modal-error');

  const eyebrowEl = document.getElementById('media-modal-eyebrow');
  const titleEl = document.getElementById('media-modal-title');
  const descEl = document.getElementById('media-modal-desc');
  const counterEl = document.getElementById('media-modal-counter');

  let mode: 'image' | 'video' | null = null;
  let imageItems: LightboxItem[] = [];
  let videoItems: VideoModalItem[] = [];
  let activeIndex = 0;
  let lastTrigger: HTMLElement | null = null;

  const hideError = () => {
    if (errorBox) errorBox.hidden = true;
  };

  const showError = () => {
    if (errorBox) errorBox.hidden = false;
  };

  const stopPlayback = () => {
    if (videoEl) {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
      videoEl.hidden = true;
    }
    if (iframeEl) {
      iframeEl.src = 'about:blank';
      iframeEl.hidden = true;
    }
  };

  const renderActive = () => {
    const locale = getLocale();
    hideError();

    if (mode === 'image') {
      const item = imageItems[activeIndex];
      if (!item || !imgEl || !imageStage || !videoStage) return;

      stopPlayback();
      videoStage.hidden = true;
      imageStage.hidden = false;

      imgEl.src = item.src;
      imgEl.alt = locale === 'lo' ? item.titleLo : item.titleEn;

      if (eyebrowEl) eyebrowEl.textContent = locale === 'lo' ? item.subtitleLo : item.subtitleEn;
      if (titleEl) titleEl.textContent = locale === 'lo' ? item.titleLo : item.titleEn;
      if (descEl) {
        descEl.textContent = '';
        descEl.hidden = true;
      }
      if (counterEl) {
        counterEl.textContent = `${activeIndex + 1} / ${imageItems.length}`;
      }
      if (externalLink) {
        if (item.sourceUrl) {
          externalLink.href = item.sourceUrl;
          externalLink.hidden = false;
        } else {
          externalLink.hidden = true;
        }
      }

      const showNav = imageItems.length > 1;
      if (prevBtn) prevBtn.hidden = !showNav;
      if (nextBtn) nextBtn.hidden = !showNav;
      return;
    }

    if (mode === 'video') {
      const item = videoItems[activeIndex];
      if (!item || !imageStage || !videoStage) return;

      imageStage.hidden = true;
      videoStage.hidden = false;
      videoStage.dataset.aspect = item.aspect;
      stopPlayback();

      if (item.kind === 'local-mp4' && item.videoSrc && videoEl) {
        videoEl.poster = item.posterSrc;
        videoEl.src = item.videoSrc;
        videoEl.hidden = false;
        videoEl.load();
      } else if (item.kind === 'drive-embed' && item.driveId && iframeEl) {
        iframeEl.src = `https://drive.google.com/file/d/${encodeURIComponent(item.driveId)}/preview`;
        iframeEl.title = locale === 'lo' ? item.titleLo : item.titleEn;
        iframeEl.hidden = false;
      } else {
        showError();
      }

      if (eyebrowEl) eyebrowEl.textContent = locale === 'lo' ? item.subtitleLo : item.subtitleEn;
      if (titleEl) titleEl.textContent = locale === 'lo' ? item.titleLo : item.titleEn;
      if (descEl) {
        descEl.textContent = locale === 'lo' ? item.descriptionLo : item.descriptionEn;
        descEl.hidden = false;
      }
      if (counterEl) {
        counterEl.textContent = `${activeIndex + 1} / ${videoItems.length}`;
      }
      if (externalLink) {
        if (item.kind === 'drive-embed' && item.driveId) {
          externalLink.href = `https://drive.google.com/file/d/${encodeURIComponent(item.driveId)}/view`;
          externalLink.hidden = false;
        } else if (item.videoSrc) {
          externalLink.href = item.videoSrc;
          externalLink.hidden = false;
        } else {
          externalLink.hidden = true;
        }
      }

      const showNav = videoItems.length > 1;
      if (prevBtn) prevBtn.hidden = !showNav;
      if (nextBtn) nextBtn.hidden = !showNav;
    }
  };

  const openModalShell = (opener?: HTMLElement | null) => {
    if (!root) return;
    lastTrigger = opener ?? (document.activeElement as HTMLElement | null);
    stage.pauseScroll();
    root.hidden = false;
    root.setAttribute('aria-hidden', 'false');
    renderActive();
    requestAnimationFrame(() => {
      closeBtn?.focus({ preventScroll: true });
    });
  };

  const close = () => {
    if (!root || root.hidden) return;
    stopPlayback();
    root.hidden = true;
    root.setAttribute('aria-hidden', 'true');
    mode = null;
    stage.resumeScroll();
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  };

  const step = (delta: number) => {
    if (mode === 'image' && imageItems.length > 1) {
      activeIndex = stepCircularIndex(activeIndex, delta, imageItems.length);
      renderActive();
    } else if (mode === 'video' && videoItems.length > 1) {
      activeIndex = stepCircularIndex(activeIndex, delta, videoItems.length);
      renderActive();
    }
  };

  imgEl?.addEventListener('error', showError);
  videoEl?.addEventListener('error', showError);

  closeBtn?.addEventListener('click', close);
  backdrop?.addEventListener('click', close);
  prevBtn?.addEventListener('click', () => step(-1));
  nextBtn?.addEventListener('click', () => step(1));

  document.addEventListener('keydown', (event) => {
    if (!root || root.hidden) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
      return;
    }

    // Keep keyboard focus trapped inside the open dialog.
    if (event.key === 'Tab') {
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([hidden]):not([disabled]), a[href]:not([hidden]), video:not([hidden]), iframe:not([hidden])'
        )
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('story:langchange', () => {
    if (root && !root.hidden) {
      renderActive();
    }
  });

  return {
    openImageList: (items, index, opener) => {
      if (items.length === 0) return;
      mode = 'image';
      imageItems = items;
      activeIndex = Math.min(Math.max(0, index), items.length - 1);
      openModalShell(opener);
    },
    openVideoList: (items, index, opener) => {
      if (items.length === 0) return;
      mode = 'video';
      videoItems = items;
      activeIndex = Math.min(Math.max(0, index), items.length - 1);
      openModalShell(opener);
    },
    close,
    isOpen: () => Boolean(root && !root.hidden),
  };
}
