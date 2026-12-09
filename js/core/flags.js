/**
 * URL test and diagnostic flags parser.
 * Never reads or writes localStorage/sessionStorage so runs stay isolated.
 */
const VALID_TIERS = new Set(['high', 'balanced', 'reduced', 'nogl']);

export function parseFlags(search = window.location.search) {
  const params = new URLSearchParams(search);
  const rawTier = (params.get('tier') || '').toLowerCase();
  const explicitTier = VALID_TIERS.has(rawTier) ? rawTier : null;

  const noglParam = params.get('nogl');
  const nogl = params.has('nogl') && noglParam !== '0' && noglParam !== 'false';

  const reducedParam = params.get('reduced');
  const reduced = reducedParam === '1' || reducedParam === 'true';

  const freezeParam = params.get('freeze');
  const freeze = freezeParam === '1' || freezeParam === 'true';

  const debugPerf = (params.get('debug') || '').toLowerCase() === 'perf';

  let seed = null;
  if (params.has('seed')) {
    const parsed = Number.parseInt(params.get('seed'), 10);
    if (Number.isFinite(parsed)) seed = parsed >>> 0;
  }

  let forcedTier = explicitTier;
  if (!forcedTier) {
    if (nogl) forcedTier = 'nogl';
    else if (reduced) forcedTier = 'reduced';
  }

  return Object.freeze({
    tier: forcedTier,
    tierForced: Boolean(forcedTier),
    nogl: nogl || forcedTier === 'nogl',
    reduced: reduced || forcedTier === 'reduced',
    seed,
    freeze,
    debugPerf,
  });
}

/**
 * Deterministic PRNG (Mulberry32) when a numeric seed is provided;
 * falls back to Math.random otherwise.
 */
export function createRng(seed) {
  if (seed === null || seed === undefined) {
    return () => Math.random();
  }
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
