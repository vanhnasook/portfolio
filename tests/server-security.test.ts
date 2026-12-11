import { describe, expect, it } from 'vitest';
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  getRequestPathname,
  hashInlineScripts,
  isBlockedPath,
  normalizeIp,
  parseTrustedProxies,
  resolveClientIp,
  sanitizeForwardingHeaders,
} from '../server/security.mjs';
import {
  UNVERIFIED_CLIENT_KEY,
  contactPayloadSchema,
  isSecureEdgeActive,
  resolveRateLimitKey,
  SECURE_EDGE_MARKER,
} from '../src/lib/contact-schema';
import { describeContactError } from '../src/lib/contact-messages';

describe('SEC-B: client IP resolution', () => {
  it('normalizes IPv4-mapped IPv6, brackets and ports, and rejects junk', () => {
    expect(normalizeIp('::ffff:127.0.0.1')).toBe('127.0.0.1');
    expect(normalizeIp('[2001:db8::1]:443')).toBe('2001:db8::1');
    expect(normalizeIp('203.0.113.7:51000')).toBe('203.0.113.7');
    expect(normalizeIp('not-an-ip')).toBeNull();
    expect(normalizeIp(undefined)).toBeNull();
  });

  it('ignores a client-supplied X-Forwarded-For when no proxy is trusted', () => {
    const ip = resolveClientIp({
      remoteAddress: '::ffff:198.51.100.20',
      forwardedFor: '1.2.3.4',
      trustedProxies: parseTrustedProxies(''),
    });
    expect(ip).toBe('198.51.100.20');
  });

  it('ignores X-Forwarded-For from an untrusted peer even when proxies are configured', () => {
    const ip = resolveClientIp({
      remoteAddress: '198.51.100.20',
      forwardedFor: '1.2.3.4',
      trustedProxies: parseTrustedProxies('10.0.0.5'),
    });
    expect(ip).toBe('198.51.100.20');
  });

  it('reads X-Forwarded-For right-to-left behind a trusted proxy, so prepended spoofed values are skipped', () => {
    const ip = resolveClientIp({
      remoteAddress: '10.0.0.5',
      forwardedFor: '6.6.6.6, 203.0.113.9',
      trustedProxies: parseTrustedProxies('10.0.0.5, 10.0.0.6'),
    });
    expect(ip).toBe('203.0.113.9');

    const chained = resolveClientIp({
      remoteAddress: '10.0.0.5',
      forwardedFor: ['6.6.6.6, 203.0.113.9', '10.0.0.6'],
      trustedProxies: parseTrustedProxies('10.0.0.5,10.0.0.6'),
    });
    expect(chained).toBe('203.0.113.9');
  });

  it('falls back to the proxy address when the forwarded chain is malformed', () => {
    const ip = resolveClientIp({
      remoteAddress: '10.0.0.5',
      forwardedFor: 'garbage',
      trustedProxies: parseTrustedProxies('10.0.0.5'),
    });
    expect(ip).toBe('10.0.0.5');
  });

  it('pins X-Forwarded-For to the resolved IP and strips spoofable forwarding headers', () => {
    const headers: Record<string, string | string[] | undefined> = {
      'x-forwarded-for': '1.2.3.4',
      'x-real-ip': '5.6.7.8',
      'x-forwarded-host': 'evil.example.com',
      forwarded: 'for=9.9.9.9',
      host: 'localhost:4321',
    };
    sanitizeForwardingHeaders(headers, { clientIp: '198.51.100.20', fromTrustedProxy: false });
    expect(headers['x-forwarded-for']).toBe('198.51.100.20');
    expect(headers['x-real-ip']).toBeUndefined();
    expect(headers['x-forwarded-host']).toBeUndefined();
    expect(headers.forwarded).toBeUndefined();
    expect(headers.host).toBe('localhost:4321');
  });

  it('uses Astro clientAddress only behind the hardened server, otherwise one shared bucket', () => {
    expect(resolveRateLimitKey('198.51.100.20', true)).toBe('ip:198.51.100.20');
    expect(resolveRateLimitKey('198.51.100.20', false)).toBe(UNVERIFIED_CLIENT_KEY);
    expect(resolveRateLimitKey(undefined, true)).toBe(UNVERIFIED_CLIENT_KEY);

    const scope = {};
    expect(isSecureEdgeActive(scope)).toBe(false);
    Reflect.set(scope, SECURE_EDGE_MARKER, true);
    expect(isSecureEdgeActive(scope)).toBe(true);
  });
});

describe('SEC-A: runtime image endpoint block', () => {
  it('blocks /_image in every encoding and casing', () => {
    for (const url of ['/_image?href=x', '/_image/', '/%5Fimage?href=x', '/_IMAGE', '//_image', '/_image/foo']) {
      const pathname = getRequestPathname(url);
      expect(pathname).not.toBeNull();
      expect(isBlockedPath(pathname ?? '')).toBe(true);
    }
  });

  it('does not block normal pages and pre-built assets', () => {
    for (const url of ['/', '/portrait/vanhnasook-cutout.avif', '/_astro/index.js', '/_images-gallery']) {
      expect(isBlockedPath(getRequestPathname(url) ?? '')).toBe(false);
    }
  });

  it('returns null for undecodable paths', () => {
    expect(getRequestPathname('/%E0%A4%A')).toBeNull();
  });
});

describe('SEC-C: security headers', () => {
  it('hashes only inline executable scripts', () => {
    const html =
      '<script>window.a=1</script><script type="module">import "x"</script>' +
      '<script type="application/json">{"a":1}</script><script src="/x.js"></script>';
    const hashes = hashInlineScripts(html);
    expect(hashes).toHaveLength(2);
    expect(hashes.every((hash) => hash.startsWith("'sha256-"))).toBe(true);
  });

  it('builds a strict CSP that still allows the Google Drive player', () => {
    const csp = buildContentSecurityPolicy({
      scriptHashes: ["'sha256-abc'"],
      frameSources: ['https://drive.google.com'],
    });
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'sha256-abc'");
    expect(csp).toContain('frame-src https://drive.google.com');
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('returns the required header set, with HSTS only when enabled', () => {
    const headers = buildSecurityHeaders({ contentSecurityPolicy: "default-src 'self'", permissionsPolicy: 'camera=()' });
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toBe('camera=()');
    expect(headers['Strict-Transport-Security']).toBeUndefined();
    expect(
      buildSecurityHeaders({ contentSecurityPolicy: '', permissionsPolicy: '', enableHsts: true })['Strict-Transport-Security']
    ).toContain('max-age=');
  });
});

describe('SEC-D / SEC-F: honest contact feedback and shared schema', () => {
  it('never reports success for SERVICE_UNAVAILABLE, in both languages', () => {
    expect(describeContactError('SERVICE_UNAVAILABLE', undefined, 'en')).toContain('NOT sent');
    expect(describeContactError('SERVICE_UNAVAILABLE', undefined, 'lo')).toContain('ຍັງບໍ່ໄດ້ຖືກສົ່ງ');
    expect(describeContactError('SERVICE_UNAVAILABLE', undefined, 'lo')).not.toContain('ສຳເລັດ');
  });

  it('localizes rate-limit errors and falls back safely', () => {
    expect(describeContactError('TOO_MANY_REQUESTS', 'Too many requests.', 'lo')).toContain('ລໍຖ້າ');
    expect(describeContactError('UNKNOWN', 'Server said no', 'en')).toBe('Server said no');
    expect(describeContactError(undefined, undefined, 'lo')).toContain('vanhnasook@gmail.com');
  });

  it('rejects CR/LF header injection in the name', () => {
    const parsed = contactPayloadSchema.safeParse({
      name: 'Attacker\r\nBcc: victim@example.com',
      email: 'a@example.la',
      projectType: 'other',
      message: 'Trying to inject an extra header line.',
      website: '',
    });
    expect(parsed.success).toBe(false);
  });
});
