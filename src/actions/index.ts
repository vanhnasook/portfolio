import { ActionError, defineAction } from 'astro:actions';
import {
  PROJECT_TYPE_LABELS,
  SlidingWindowRateLimiter,
  contactPayloadSchema,
  escapeHtml,
  isSecureEdgeActive,
  resolveRateLimitKey,
} from '../lib/contact-schema';

const limiter = new SlidingWindowRateLimiter(5, 60_000);
const DIRECT_EMAIL = 'vanhnasook@gmail.com';

let warnedAboutUnverifiedEdge = false;

/** Returns the first non-empty value: runtime `process.env` first, then the build-time `import.meta.env` value. */
function pickEnv(runtimeValue: unknown, buildValue: unknown): string {
  for (const value of [runtimeValue, buildValue]) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

export const server = {
  contact: defineAction({
    accept: 'form',
    // SEC-F: the exact schema covered by tests/contact-schema.test.ts validates the live action.
    input: contactPayloadSchema,
    handler: async (input, context) => {
      const secureEdge = isSecureEdgeActive();
      if (!secureEdge && import.meta.env.PROD && !warnedAboutUnverifiedEdge) {
        warnedAboutUnverifiedEdge = true;
        console.warn(
          '[story-contact] Not running behind server/index.mjs: client IPs cannot be verified, so every contact request shares one rate-limit bucket. Start production with `pnpm start`.'
        );
      }

      // SEC-B: the key never comes from a raw client header; server/index.mjs sanitizes the address first.
      const clientKey = resolveRateLimitKey(context.clientAddress, secureEdge);
      const rate = limiter.check(clientKey);

      if (!rate.allowed) {
        throw new ActionError({
          code: 'TOO_MANY_REQUESTS',
          message: `Too many requests. Please wait ${rate.retryAfterSec}s before trying again.`,
        });
      }

      const apiKey = pickEnv(process.env.RESEND_API_KEY, import.meta.env.RESEND_API_KEY);
      const recipient =
        pickEnv(process.env.CONTACT_TO_EMAIL, import.meta.env.CONTACT_TO_EMAIL) || DIRECT_EMAIL;
      const sender =
        pickEnv(process.env.CONTACT_FROM_EMAIL, import.meta.env.CONTACT_FROM_EMAIL) ||
        'Story Portfolio <onboarding@resend.dev>';
      const projectLabel = PROJECT_TYPE_LABELS[input.projectType].en;

      if (!apiKey) {
        // SEC-D: be honest. Nothing was delivered, so the visitor must not see a success state.
        console.warn(
          `[story-contact] NOT DELIVERED: RESEND_API_KEY is not set. Inquiry from=${input.email} type=${input.projectType} messageChars=${input.message.length} was rejected with 503 and the visitor was asked to email ${DIRECT_EMAIL} directly.`
        );
        throw new ActionError({
          code: 'SERVICE_UNAVAILABLE',
          message: `Your message was NOT sent: email delivery is not configured on this server yet. Please email ${DIRECT_EMAIL} directly.`,
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: sender,
            to: [recipient],
            reply_to: input.email,
            subject: `[Story Portfolio] ${projectLabel} — ${input.name}`,
            html: `
              <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #2A1F1A; background: #FFFDF3; padding: 24px; border: 1px solid #FF6300;">
                <h2 style="margin: 0 0 12px; color: #FF6300;">New Portfolio Inquiry</h2>
                <p><strong>Name:</strong> ${escapeHtml(input.name)}</p>
                <p><strong>Email:</strong> ${escapeHtml(input.email)}</p>
                <p><strong>Project Type:</strong> ${escapeHtml(projectLabel)}</p>
                <hr style="border: 0; border-top: 1px solid #FF6300; margin: 16px 0;" />
                <p style="white-space: pre-wrap;">${escapeHtml(input.message)}</p>
              </div>
            `,
            text: `New Portfolio Inquiry\nName: ${input.name}\nEmail: ${input.email}\nType: ${projectLabel}\n\n${input.message}`,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          console.error(`[story-contact] Resend API error (${response.status}): ${detail}`);
          throw new ActionError({
            code: 'BAD_GATEWAY',
            message: `Email provider rejected the request. Please try again or email ${DIRECT_EMAIL} directly.`,
          });
        }

        return {
          ok: true,
          mode: 'live' as const,
          recipient,
          messageEn: 'Thank you for reaching out. Your inquiry has been received, and I will respond within 1–2 business days.',
          messageLo: 'ຂອບໃຈສຳລັບການຕິດຕໍ່. ໄດ້ຮັບຂໍ້ມູນໂຄງການຂອງທ່ານຮຽບຮ້ອຍແລ້ວ ແລະ ຈະຕິດຕໍ່ກັບພາຍໃນ 1–2 ວັນເຮັດວຽກ.',
        };
      } catch (error) {
        if (error instanceof ActionError) {
          throw error;
        }
        console.error('[story-contact] Network failure:', error);
        throw new ActionError({
          code: 'INTERNAL_SERVER_ERROR',
          message: `Unable to reach the email service right now. Please email ${DIRECT_EMAIL} directly.`,
        });
      } finally {
        clearTimeout(timeout);
      }
    },
  }),
};
