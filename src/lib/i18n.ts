export type Locale = 'lo' | 'en';

export const DEFAULT_LOCALE: Locale = 'lo';
export const LOCALE_STORAGE_KEY = 'story-portfolio-lang';

export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const cleaned = value.trim().toLowerCase();
  if (cleaned === 'lo' || cleaned === 'en') {
    return cleaned;
  }
  return null;
}

export function resolveInitialLocale(search: string, saved: string | null): Locale {
  try {
    const params = new URLSearchParams(search);
    const fromQuery = normalizeLocale(params.get('lang'));
    if (fromQuery) return fromQuery;
  } catch {
    // Ignore malformed query strings and fall through to saved/default locale.
  }

  const fromStorage = normalizeLocale(saved);
  if (fromStorage) return fromStorage;

  return DEFAULT_LOCALE;
}

export function toggleLocale(current: Locale): Locale {
  return current === 'lo' ? 'en' : 'lo';
}

export function applyLocaleToDocument(locale: Locale, metaTitles?: { lo: string; en: string }): void {
  if (typeof document === 'undefined') return;

  document.documentElement.lang = locale;
  document.documentElement.dataset.lang = locale;

  // Update inline bilingual text nodes.
  document.querySelectorAll<HTMLElement>('[data-lo][data-en]').forEach((el) => {
    const nextText = locale === 'lo' ? el.dataset.lo : el.dataset.en;
    if (typeof nextText === 'string' && el.textContent !== nextText) {
      el.textContent = nextText;
    }
  });

  // Update bilingual placeholders.
  document
    .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-placeholder-lo][data-placeholder-en]')
    .forEach((el) => {
      const nextPlaceholder = locale === 'lo' ? el.dataset.placeholderLo : el.dataset.placeholderEn;
      if (typeof nextPlaceholder === 'string') {
        el.placeholder = nextPlaceholder;
      }
    });

  // Update bilingual aria-label attributes.
  document.querySelectorAll<HTMLElement>('[data-aria-lo][data-aria-en]').forEach((el) => {
    const nextLabel = locale === 'lo' ? el.dataset.ariaLo : el.dataset.ariaEn;
    if (typeof nextLabel === 'string') {
      el.setAttribute('aria-label', nextLabel);
    }
  });

  // Update bilingual alt attributes on images.
  document.querySelectorAll<HTMLImageElement>('img[data-alt-lo][data-alt-en]').forEach((img) => {
    const nextAlt = locale === 'lo' ? img.dataset.altLo : img.dataset.altEn;
    if (typeof nextAlt === 'string') {
      img.alt = nextAlt;
    }
  });

  // Update language toggle button pressed states.
  document.querySelectorAll<HTMLButtonElement>('[data-lang-btn]').forEach((btn) => {
    const isSelected = btn.dataset.langBtn === locale;
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.dataset.active = String(isSelected);
  });

  if (metaTitles) {
    document.title = locale === 'lo' ? metaTitles.lo : metaTitles.en;
  }

  window.dispatchEvent(new CustomEvent<Locale>('story:langchange', { detail: locale }));
}

export function initI18n(metaTitles: { lo: string; en: string }): {
  getLocale: () => Locale;
  setLocale: (next: Locale) => void;
} {
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    saved = null;
  }

  let currentLocale = resolveInitialLocale(window.location.search, saved);

  const setLocale = (next: Locale) => {
    currentLocale = next;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures in restricted browsing contexts.
    }
    applyLocaleToDocument(next, metaTitles);
  };

  document.querySelectorAll<HTMLButtonElement>('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = normalizeLocale(btn.dataset.langBtn);
      if (target) {
        setLocale(target);
      }
    });
  });

  applyLocaleToDocument(currentLocale, metaTitles);

  return {
    getLocale: () => currentLocale,
    setLocale,
  };
}
