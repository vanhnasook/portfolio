import { describe, expect, it } from 'vitest';
import {
  PROJECT_TYPES,
  SlidingWindowRateLimiter,
  contactPayloadSchema,
  escapeHtml,
} from '../src/lib/contact-schema';

describe('contactPayloadSchema', () => {
  it('accepts a valid bilingual project inquiry with empty honeypot', () => {
    const parsed = contactPayloadSchema.safeParse({
      name: 'Somsack',
      email: 'client@example.la',
      projectType: 'video-editing',
      message: 'We need a 60s launch film and poster set for our new app.',
      website: '',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Somsack');
      expect(parsed.data.website).toBe('');
      expect(parsed.data.projectType).toBe('video-editing');
    }
  });

  it('normalizes nullish honeypot sent by Astro FormData parser', () => {
    const parsed = contactPayloadSchema.safeParse({
      name: 'Noy',
      email: 'noy@brand.la',
      projectType: 'brand-identity',
      message: 'Looking for logo redesign and packaging templates.',
      website: null,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.website).toBe('');
    }
  });

  it('rejects non-empty honeypot spam payloads', () => {
    const parsed = contactPayloadSchema.safeParse({
      name: 'Bot',
      email: 'bot@spam.test',
      projectType: 'other',
      message: 'Cheap SEO backlinks available right now!',
      website: 'https://spam.example.com',
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects invalid email and too-short messages', () => {
    const badEmail = contactPayloadSchema.safeParse({
      name: 'A',
      email: 'not-an-email',
      projectType: PROJECT_TYPES[0],
      message: 'Short',
    });

    expect(badEmail.success).toBe(false);
  });
});

describe('SlidingWindowRateLimiter', () => {
  it('allows up to maxRequests inside window and blocks the next', () => {
    const limiter = new SlidingWindowRateLimiter(3, 60_000);
    const t0 = 1_700_000_000_000;

    expect(limiter.check('127.0.0.1', t0).allowed).toBe(true);
    expect(limiter.check('127.0.0.1', t0 + 1000).allowed).toBe(true);
    expect(limiter.check('127.0.0.1', t0 + 2000).allowed).toBe(true);

    const blocked = limiter.check('127.0.0.1', t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP stays unaffected
    expect(limiter.check('10.0.0.2', t0 + 3000).allowed).toBe(true);

    // Window expiry restores quota
    expect(limiter.check('127.0.0.1', t0 + 61_000).allowed).toBe(true);
  });
});

describe('escapeHtml', () => {
  it('escapes angle brackets, quotes, and ampersands safely', () => {
    expect(escapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
    );
  });
});
