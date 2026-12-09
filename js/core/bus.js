/**
 * Typed window CustomEvent helpers bridging classic scripts (main.js, i18n.js)
 * and ES modules (boot.js, scroll.js, motion.js, gl.js, bg.js).
 */
export const EVENTS = Object.freeze({
  LANG_CHANGE: 'langchange',
  MODAL_CHANGE: 'modalchange',
  LAYOUT_CHANGE: 'layoutchange',
  TIER_CHANGE: 'tierchange',
  PORTFOLIO_READY: 'portfolio:ready',
});

export function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on(name, handler) {
  const wrapped = (event) => handler(event.detail, event);
  window.addEventListener(name, wrapped);
  return () => window.removeEventListener(name, wrapped);
}
