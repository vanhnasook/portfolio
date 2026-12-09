/**
 * Dynamic ESM loader: tries pinned CDN via importmap first, then falls back
 * to same-origin ./vendor/ copy on timeout or network failure.
 * Uses standard ES dynamic import() exclusively.
 */
const VENDOR_PATHS = Object.freeze({
  three: './vendor/three@0.170.0/three.module.min.js',
  gsap: './vendor/gsap@3.12.7/index.js',
  'gsap/ScrollTrigger': './vendor/gsap@3.12.7/ScrollTrigger.js',
});

function withTimeout(promise, ms) {
  let timer = 0;
  return new Promise((resolve, reject) => {
    timer = window.setTimeout(() => {
      reject(new Error(`Module load timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function loadLib(name, { timeoutMs = 8000 } = {}) {
  const vendorRel = VENDOR_PATHS[name];
  if (!vendorRel) {
    throw new Error(`Unknown library specifier: ${name}`);
  }

  try {
    return await withTimeout(import(name), timeoutMs);
  } catch {
    const localUrl = new URL(vendorRel, document.baseURI).href;
    return await withTimeout(import(localUrl), timeoutMs);
  }
}
