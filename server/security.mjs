// @ts-check
/**
 * Pure, unit-tested security helpers for the hardened production server (`server/index.mjs`).
 *
 * - SEC-A: block Astro's on-demand image endpoint (`/_image`), every image is pre-built AVIF/WebP.
 * - SEC-B: resolve the client IP from the TCP socket, trusting `X-Forwarded-For` only from configured proxies.
 * - SEC-C: build the security response headers, including a hash-based Content-Security-Policy.
 */
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';

/** Marker read by `src/lib/contact-schema.ts#isSecureEdgeActive` inside the Astro server bundle. */
export const SECURE_EDGE_MARKER = Symbol.for('portfolio.secureEdge');

/** Paths that must never reach Astro in production. */
export const BLOCKED_PATH_PREFIXES = ['/_image'];

/** Forwarding headers that only a trusted reverse proxy may set. */
export const PROXY_HEADERS = ['x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port', 'x-real-ip', 'forwarded'];

/**
 * Normalizes an IP literal (strips brackets, an IPv4 port suffix and the IPv4-mapped IPv6 prefix).
 * @param {string | undefined | null} value
 * @returns {string | null} the normalized IP, or null when the value is not a valid IP address
 */
export function normalizeIp(value) {
  if (typeof value !== 'string') return null;
  let candidate = value.trim();
  if (!candidate) return null;

  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(candidate);
  if (bracketed?.[1]) {
    candidate = bracketed[1];
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.slice(0, candidate.lastIndexOf(':'));
  }

  if (candidate.toLowerCase().startsWith('::ffff:')) {
    const mapped = candidate.slice(7);
    if (isIP(mapped) === 4) candidate = mapped;
  }

  return isIP(candidate) ? candidate.toLowerCase() : null;
}

/**
 * Parses the comma separated `TRUSTED_PROXY_IPS` value.
 * @param {string | undefined} raw
 * @returns {Set<string>}
 */
export function parseTrustedProxies(raw) {
  const trusted = new Set();
  for (const part of (raw ?? '').split(',')) {
    const ip = normalizeIp(part);
    if (ip) trusted.add(ip);
  }
  return trusted;
}

/**
 * Resolves the real client IP.
 * The socket address is authoritative. `X-Forwarded-For` is only read when the socket peer is a trusted proxy,
 * and then from right to left, so values a visitor prepends themselves are never used.
 * @param {{ remoteAddress: string | undefined, forwardedFor: string | string[] | undefined, trustedProxies: Set<string> }} input
 * @returns {string}
 */
export function resolveClientIp({ remoteAddress, forwardedFor, trustedProxies }) {
  const socketIp = normalizeIp(remoteAddress) ?? 'unknown';
  if (trustedProxies.size === 0 || !trustedProxies.has(socketIp)) {
    return socketIp;
  }

  const headerValue = Array.isArray(forwardedFor) ? forwardedFor.join(',') : (forwardedFor ?? '');
  const hops = headerValue.split(',').map((hop) => hop.trim()).filter(Boolean);
  for (let index = hops.length - 1; index >= 0; index -= 1) {
    const hopIp = normalizeIp(hops[index]);
    if (!hopIp) return socketIp;
    if (!trustedProxies.has(hopIp)) return hopIp;
  }
  return socketIp;
}

/**
 * Removes forwarding headers that were not written by a trusted proxy and pins `X-Forwarded-For` to the resolved IP,
 * so Astro's `context.clientAddress` can no longer be spoofed.
 * @param {import('node:http').IncomingHttpHeaders} headers mutable request headers
 * @param {{ clientIp: string, fromTrustedProxy: boolean }} options
 */
export function sanitizeForwardingHeaders(headers, { clientIp, fromTrustedProxy }) {
  for (const name of PROXY_HEADERS) {
    if (name === 'x-forwarded-for') continue;
    if (!fromTrustedProxy || name === 'x-real-ip' || name === 'forwarded') {
      delete headers[name];
    }
  }
  headers['x-forwarded-for'] = clientIp;
}

/**
 * Returns the decoded, lower-cased pathname of a request URL, or null when it cannot be decoded.
 * @param {string | undefined} rawUrl
 * @returns {string | null}
 */
export function getRequestPathname(rawUrl) {
  const url = rawUrl ?? '/';
  const withoutQuery = url.split(/[?#]/, 1)[0] ?? '/';
  try {
    const decoded = decodeURIComponent(withoutQuery).replaceAll('\\', '/').replace(/\/{2,}/g, '/');
    return decoded.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * @param {string} pathname decoded pathname from `getRequestPathname`
 * @returns {boolean}
 */
export function isBlockedPath(pathname) {
  return BLOCKED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname === `${prefix}/` || pathname.startsWith(`${prefix}/`)
  );
}

const INLINE_SCRIPT_PATTERN = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const NON_EXECUTABLE_TYPE_PATTERN = /\btype\s*=\s*["']?(?:application\/(?:ld\+)?json|importmap|text\/template)/i;

/**
 * Returns CSP hash sources for every inline executable `<script>` in an HTML document.
 * @param {string} html
 * @returns {string[]}
 */
export function hashInlineScripts(html) {
  /** @type {string[]} */
  const hashes = [];
  for (const match of html.matchAll(INLINE_SCRIPT_PATTERN)) {
    const attributes = match[1] ?? '';
    const body = match[2] ?? '';
    if (/\bsrc\s*=/i.test(attributes) || NON_EXECUTABLE_TYPE_PATTERN.test(attributes) || body.length === 0) {
      continue;
    }
    const digest = createHash('sha256').update(body, 'utf8').digest('base64');
    hashes.push(`'sha256-${digest}'`);
  }
  return hashes;
}

/**
 * Walks the built client directory and collects CSP hashes for all inline scripts in `.html` files.
 * @param {string} clientDir absolute path to `dist/client`
 * @returns {Promise<string[]>}
 */
export async function collectInlineScriptHashes(clientDir) {
  const hashes = new Set();
  /** @param {string} dir */
  const walk = async (dir) => {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        for (const hash of hashInlineScripts(await readFile(fullPath, 'utf8'))) {
          hashes.add(hash);
        }
      }
    }
  };
  await walk(clientDir);
  return [...hashes].sort();
}

/**
 * @typedef {object} CspOptions
 * @property {string[]} [scriptHashes] CSP hash sources for inline scripts
 * @property {string[]} [frameSources] origins allowed in `<iframe>`
 * @property {string[]} [imageSources] extra origins allowed for images
 * @property {boolean} [upgradeInsecureRequests] only enable when the site is served over HTTPS
 */

/**
 * @param {CspOptions} options
 * @returns {string}
 */
export function buildContentSecurityPolicy({
  scriptHashes = [],
  frameSources = [],
  imageSources = [],
  upgradeInsecureRequests = false,
} = {}) {
  const directives = [
    ["default-src", "'self'"],
    ['base-uri', "'self'"],
    ['object-src', "'none'"],
    ['script-src', ["'self'", ...scriptHashes].join(' ')],
    ['style-src', "'self' 'unsafe-inline' https://fonts.googleapis.com"],
    ['font-src', "'self' data: https://fonts.gstatic.com"],
    ['img-src', ["'self'", 'data:', 'blob:', ...imageSources].join(' ')],
    ['media-src', "'self' blob:"],
    ['connect-src', "'self'"],
    ['frame-src', frameSources.length > 0 ? frameSources.join(' ') : "'none'"],
    ['worker-src', "'self' blob:"],
    ['manifest-src', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
  ];
  if (upgradeInsecureRequests) {
    directives.push(['upgrade-insecure-requests', '']);
  }
  return directives.map(([name, value]) => (value ? `${name} ${value}` : name)).join('; ');
}

/**
 * @typedef {object} SecurityHeaderOptions
 * @property {string} contentSecurityPolicy
 * @property {string} permissionsPolicy
 * @property {boolean} [enableHsts] send `Strict-Transport-Security` (only behind HTTPS)
 */

/**
 * @param {SecurityHeaderOptions} options
 * @returns {Record<string, string>}
 */
export function buildSecurityHeaders({ contentSecurityPolicy, permissionsPolicy, enableHsts = false }) {
  /** @type {Record<string, string>} */
  const headers = {
    'Content-Security-Policy': contentSecurityPolicy,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': permissionsPolicy,
    'Cross-Origin-Opener-Policy': 'same-origin',
    'X-Permitted-Cross-Domain-Policies': 'none',
  };
  if (enableHsts) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}
