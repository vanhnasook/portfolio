// `astro/zod` re-exports the exact Zod instance that Astro Actions use for `instanceof` checks while parsing
// FormData, so this single schema is shared by `src/actions/index.ts` and the unit tests (SEC-F).
import { z } from 'astro/zod';

export const PROJECT_TYPES = [
  'video-editing',
  'graphic-design',
  'brand-identity',
  'ai-workflow',
  'other',
] as const;

export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_TYPE_LABELS: Record<ProjectType, { lo: string; en: string }> = {
  'video-editing': { lo: 'ຕັດຕໍ່ວິດີໂອ ແລະ ໂມຊັນກຣາຟິກ', en: 'Video Editing & Motion Graphics' },
  'graphic-design': { lo: 'ອອກແບບສື່ສິ່ງພິມ, ບັນຈຸພັນ ແລະ ບູດ 3D', en: 'Print, Packaging & 3D Exhibition' },
  'brand-identity': { lo: 'ອອກແບບໂລໂກ້ ແລະ ອັດຕະລັກແບຣນ', en: 'Brand Identity & Logo System' },
  'ai-workflow': { lo: 'ວາງລະບົບ AI ສຳລັບວຽກອອກແບບ', en: 'AI Creative Workflow & Training' },
  other: { lo: 'ປຶກສາໂຄງການທົ່ວໄປ / ອື່ນໆ', en: 'General Project Consultation' },
};

export const contactPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter your name (at least 2 characters).')
    .max(100, 'Name must be 100 characters or fewer.')
    // Reject CR/LF and other control characters so the name cannot inject extra email header lines.
    .regex(/^[^\u0000-\u001F\u007F]*$/, 'Name must not contain line breaks or control characters.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(200, 'Email must be 200 characters or fewer.'),
  projectType: z.enum(PROJECT_TYPES).default('other'),
  message: z
    .string()
    .trim()
    .min(10, 'Please share a brief overview (at least 10 characters).')
    .max(5000, 'Message must be 5,000 characters or fewer.'),
  // Honeypot field: real visitors leave this empty (Astro form parser sends empty strings as null).
  website: z
    .string()
    .max(0, 'Spam submission rejected.')
    .nullish()
    .transform((val) => val ?? ''),
});

export type ContactPayload = z.infer<typeof contactPayloadSchema>;

/**
 * Global marker set by the production server (`server/index.mjs`) once it has replaced any client-supplied
 * `X-Forwarded-For` with an address taken from the TCP socket or from a configured trusted proxy (SEC-B).
 */
export const SECURE_EDGE_MARKER = Symbol.for('portfolio.secureEdge');

/** Shared rate-limit bucket used when the request did not pass through the hardened production server. */
export const UNVERIFIED_CLIENT_KEY = 'unverified-client';

export function isSecureEdgeActive(scope: object = globalThis): boolean {
  return Reflect.get(scope, SECURE_EDGE_MARKER) === true;
}

/**
 * Builds the rate-limit key for a contact submission.
 * Astro's `clientAddress` is only trustworthy behind `server/index.mjs`; any other entry point (for example running
 * `dist/server/entry.mjs` directly) could let a visitor spoof `X-Forwarded-For`, so those requests share one strict bucket.
 */
export function resolveRateLimitKey(clientAddress: string | undefined, secureEdgeActive: boolean): string {
  const address = clientAddress?.trim();
  if (secureEdgeActive && address) {
    return `ip:${address}`;
  }
  return UNVERIFIED_CLIENT_KEY;
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface RateLimitEntry {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 5, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const entry = this.store.get(key) ?? { timestamps: [] };
    const recent = entry.timestamps.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, this.windowMs - (now - oldest));
      this.store.set(key, { timestamps: recent });
      return {
        allowed: false,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
        remaining: 0,
      };
    }

    recent.push(now);
    this.store.set(key, { timestamps: recent });

    // Prevent unbounded memory growth across long server uptimes.
    if (this.store.size > 2000) {
      for (const [storedKey, storedEntry] of this.store.entries()) {
        if (storedEntry.timestamps.every((ts) => ts <= cutoff)) {
          this.store.delete(storedKey);
        }
      }
    }

    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxRequests - recent.length),
    };
  }
}
