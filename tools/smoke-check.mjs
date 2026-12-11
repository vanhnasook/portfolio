/**
 * Live HTTP smoke test against the hardened production server (server/index.mjs wrapping dist/server/entry.mjs).
 * Verifies SSR HTML across all 7 slides (each containing Vanhnasook's real portrait),
 * all stylized portrait art variants, real portfolio media assets, Contact Action security,
 * and the QA Phase 4 fixes SEC-A (/_image blocked), SEC-B (spoof-proof rate limit), SEC-C (security headers),
 * SEC-D (honest "not sent" without RESEND_API_KEY) and SEC-F (shared schema on the live action).
 */

import { spawn } from 'node:child_process';
import process from 'node:process';

const PORT = 4399;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for server at ${BASE_URL}`);
}

async function runChecks() {
  const results = [];
  const check = async (name, fn) => {
    await fn();
    results.push({ name, ok: true });
    console.log(`  [PASS] ${name}`);
  };

  await check('GET / renders all 7 creative slides, portrait variants & real assets (200)', async () => {
    const res = await fetch(`${BASE_URL}/`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    for (const needle of [
      'VANHNASOOK',
      'SLIDE 01/07',
      'SLIDE 02/07',
      'SLIDE 03/07',
      'SLIDE 04/07',
      'SLIDE 05/07',
      'SLIDE 06/07',
      'SLIDE 07/07',
      'data-slide-section="hero"',
      'data-slide-section="story"',
      'data-slide-section="recipe"',
      'data-slide-section="works"',
      'data-slide-section="video-reels"',
      'data-slide-section="why"',
      'data-slide-section="contact"',
      '/portrait/vanhnasook-cutout.avif',
      '/portrait/vanhnasook-halftone.avif',
      '/portrait/vanhnasook-duotone.avif',
      '/portrait/vanhnasook-noir.avif',
      '/portrait/vanhnasook-badge.avif',
      '/media/videos/sticky-rice-reel-2026.mp4',
      '/media/certificates/gemini-student.png',
      'vanhnasook@gmail.com',
      'href="/landing"',
    ]) {
      if (!html.includes(needle)) {
        throw new Error(`Missing expected marker in rendered HTML: ${needle}`);
      }
    }

    // Verify every single one of the 7 slide sections renders at least one Vanhnasook portrait image!
    const slideIds = ['hero', 'story', 'recipe', 'works', 'video-reels', 'why', 'contact'];
    for (let i = 0; i < slideIds.length; i += 1) {
      const currentMarker = `data-slide-section="${slideIds[i]}"`;
      const startIdx = html.indexOf(currentMarker);
      if (startIdx < 0) throw new Error(`Slide marker missing: ${currentMarker}`);
      const nextMarker = i + 1 < slideIds.length ? `data-slide-section="${slideIds[i + 1]}"` : '</body>';
      const endIdx = html.indexOf(nextMarker, startIdx + 1);
      const slideChunk = html.slice(startIdx, endIdx > startIdx ? endIdx : undefined);
      if (!slideChunk.includes('/portrait/vanhnasook-')) {
        throw new Error(`Slide "${slideIds[i]}" does not contain a Vanhnasook portrait image!`);
      }
    }
  });

  for (const portraitFile of [
    '/portrait/vanhnasook-cutout.avif',
    '/portrait/vanhnasook-halftone.avif',
    '/portrait/vanhnasook-duotone.avif',
    '/portrait/vanhnasook-noir.avif',
    '/portrait/vanhnasook-badge.avif',
    '/portrait/vanhnasook-cutout.webp',
  ]) {
    await check(`GET ${portraitFile} returns 200`, async () => {
      const res = await fetch(`${BASE_URL}${portraitFile}`);
      if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    });
  }

  await check('GET /media/artwork/full/drive-health.webp returns 200', async () => {
    const res = await fetch(`${BASE_URL}/media/artwork/full/drive-health.webp`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  await check('GET /media/videos/sticky-rice-reel-2026.mp4 returns 200/206', async () => {
    const res = await fetch(`${BASE_URL}/media/videos/sticky-rice-reel-2026.mp4`, {
      headers: { Range: 'bytes=0-1023' },
    });
    if (res.status !== 200 && res.status !== 206) {
      throw new Error(`Expected 200 or 206, got ${res.status}`);
    }
  });

  await check('GET /media/certificates/gemini-educator.png returns 200', async () => {
    const res = await fetch(`${BASE_URL}/media/certificates/gemini-educator.png`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  });

  await check('GET /landing renders 3D landing route with bilingual copy, WhatsApp, form, and no SSR autoplay (200)', async () => {
    const res = await fetch(`${BASE_URL}/landing`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const html = await res.text();
    for (const needle of [
      'VANHNASOOK',
      'id="l3d-video"',
      '/media/videos/portrait-3d-loop-poster.webp',
      'https://wa.me/8562077707052',
      'action="/_actions/contact"',
      'data-lang-btn="lo"',
      'data-lang-btn="en"',
      'data-landing-enquire="video-editing"',
      'data-landing-enquire="brand-identity"',
      'data-landing-enquire="graphic-design"',
      'href="/"',
      'id="l3d-menu-toggle"',
      'id="l3d-mobile-drawer"',
      'l3d-sec-head',
    ]) {
      if (!html.includes(needle)) {
        throw new Error(`Missing expected marker on /landing: ${needle}`);
      }
    }
    const videoTagMatch = html.match(/<video[^>]*id="l3d-video"[^>]*>/);
    if (!videoTagMatch) throw new Error('Missing #l3d-video tag on /landing');
    if (/\bautoplay\b/i.test(videoTagMatch[0])) {
      throw new Error('SSR #l3d-video must not carry autoplay attribute (reduced-motion safety)');
    }
    const csp = res.headers.get('content-security-policy') ?? '';
    if (!csp.includes("frame-ancestors 'none'")) {
      throw new Error(`Expected security headers on /landing, got CSP: ${csp}`);
    }
  });

  await check('GET /media/videos/portrait-3d-loop-mobile.mp4 returns 200 and stays under 3 MB', async () => {
    const res = await fetch(`${BASE_URL}/media/videos/portrait-3d-loop-mobile.mp4`);
    if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
    const buf = await res.arrayBuffer();
    if (buf.byteLength >= 3 * 1024 * 1024) {
      throw new Error(`Mobile hero video exceeds 3 MB budget: ${buf.byteLength} bytes`);
    }
  });

  await check('GET /media/videos/portrait-3d-loop.mp4 & poster return 200/206', async () => {
    const [vidRes, posterRes] = await Promise.all([
      fetch(`${BASE_URL}/media/videos/portrait-3d-loop.mp4`, { headers: { Range: 'bytes=0-1023' } }),
      fetch(`${BASE_URL}/media/videos/portrait-3d-loop-poster.webp`),
    ]);
    if (vidRes.status !== 200 && vidRes.status !== 206) {
      throw new Error(`Expected 200/206 for desktop loop video, got ${vidRes.status}`);
    }
    if (posterRes.status !== 200) {
      throw new Error(`Expected 200 for poster, got ${posterRes.status}`);
    }
  });

  await check('SEC-C: GET / sends CSP, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy', async () => {
    const res = await fetch(`${BASE_URL}/`);
    const expected = {
      'content-security-policy': "frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
    };
    for (const [name, fragment] of Object.entries(expected)) {
      const value = res.headers.get(name) ?? '';
      if (!value.includes(fragment)) {
        throw new Error(`Header ${name} missing "${fragment}", got "${value}"`);
      }
    }
    const csp = res.headers.get('content-security-policy') ?? '';
    if (!csp.includes('frame-src https://drive.google.com')) {
      throw new Error(`CSP must allow the Google Drive video player, got "${csp}"`);
    }
  });

  await check('SEC-C: static assets and action responses also carry security headers', async () => {
    const asset = await fetch(`${BASE_URL}/portrait/vanhnasook-cutout.avif`);
    if (asset.headers.get('x-content-type-options') !== 'nosniff') {
      throw new Error('Static asset is missing X-Content-Type-Options');
    }
    const action = await fetch(`${BASE_URL}/_actions/contact`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' },
      body: new FormData(),
    });
    if (!action.headers.get('content-security-policy')) {
      throw new Error('Action response is missing Content-Security-Policy');
    }
  });

  for (const imagePath of [
    '/_image?href=%2Fportrait%2Fvanhnasook-cutout.avif&w=64&f=avif',
    '/_image/',
    '/%5Fimage?href=%2Fportrait%2Fvanhnasook-cutout.avif',
    '/_IMAGE?href=%2Fportrait%2Fvanhnasook-cutout.avif',
  ]) {
    await check(`SEC-A: GET ${imagePath} is blocked (404)`, async () => {
      const res = await fetch(`${BASE_URL}${imagePath}`);
      if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`);
    });
  }

  await check('SEC-D: without RESEND_API_KEY the action reports NOT sent (503), never success', async () => {
    const form = new FormData();
    form.set('name', 'Smoke Test Client');
    form.set('email', 'smoke@example.la');
    form.set('projectType', 'video-editing');
    form.set('message', 'We would like a 60-second brand launch film and poster pack.');
    form.set('website', '');

    const res = await fetch(`${BASE_URL}/_actions/contact`, {
      method: 'POST',
      headers: { Origin: BASE_URL },
      body: form,
    });
    const text = await res.text();
    if (res.status !== 503) {
      throw new Error(`Expected 503, got ${res.status}: ${text}`);
    }
    if (!text.includes('SERVICE_UNAVAILABLE') || !text.includes('NOT sent')) {
      throw new Error(`Expected an honest "not sent" error payload, got: ${text}`);
    }
    if (!serverLog().includes('NOT DELIVERED')) {
      throw new Error('Expected a server-side "NOT DELIVERED" log line');
    }
  });

  await check('SEC-F: live action applies the shared schema (CRLF in name rejected, 400)', async () => {
    const form = new FormData();
    form.set('name', 'Header\r\nBcc: victim@example.com');
    form.set('email', 'smoke@example.la');
    form.set('projectType', 'other');
    form.set('message', 'Checking that control characters in the name are rejected.');
    form.set('website', '');

    const res = await fetch(`${BASE_URL}/_actions/contact`, {
      method: 'POST',
      headers: { Origin: BASE_URL },
      body: form,
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  });

  await check('POST /_actions/contact rejects filled honeypot field (400)', async () => {
    const form = new FormData();
    form.set('name', 'Spam Bot');
    form.set('email', 'bot@spam.test');
    form.set('projectType', 'other');
    form.set('message', 'Buy cheap links right now at this shady website!');
    form.set('website', 'https://spam.example');

    const res = await fetch(`${BASE_URL}/_actions/contact`, {
      method: 'POST',
      headers: { Origin: BASE_URL },
      body: form,
    });
    if (res.status !== 400) {
      throw new Error(`Expected 400 for honeypot trigger, got ${res.status}`);
    }
  });

  await check('POST /_actions/contact blocks cross-origin CSRF requests (403)', async () => {
    const form = new FormData();
    form.set('name', 'Cross Origin');
    form.set('email', 'csrf@example.test');
    form.set('projectType', 'other');
    form.set('message', 'Attempting cross-origin submission to verify CSRF guard.');
    form.set('website', '');

    const res = await fetch(`${BASE_URL}/_actions/contact`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' },
      body: form,
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 for cross-origin CSRF, got ${res.status}`);
    }
  });

  await check('SEC-B: rotating a spoofed X-Forwarded-For cannot bypass the 5 req/min limit (429)', async () => {
    // One valid request was already counted by the SEC-D check above.
    const statuses = [];
    for (let i = 0; i < 6; i += 1) {
      const form = new FormData();
      form.set('name', 'Rate Limit Probe');
      form.set('email', `probe${i}@example.la`);
      form.set('projectType', 'other');
      form.set('message', 'Rotating X-Forwarded-For to verify the limiter ignores it.');
      form.set('website', '');
      const res = await fetch(`${BASE_URL}/_actions/contact`, {
        method: 'POST',
        headers: { Origin: BASE_URL, 'X-Forwarded-For': `203.0.113.${10 + i}`, 'X-Real-IP': `198.51.100.${10 + i}` },
        body: form,
      });
      await res.text();
      statuses.push(res.status);
    }
    const expected = [503, 503, 503, 503, 429, 429];
    if (statuses.join(',') !== expected.join(',')) {
      throw new Error(`Expected statuses ${expected.join(',')}, got ${statuses.join(',')}`);
    }
  });

  console.log(`\nSmoke checks complete: ${results.length}/${results.length} passed.`);
}

let stdout = '';
let stderr = '';
const serverLog = () => `${stdout}\n${stderr}`;

async function main() {
  // Smoke-test the real production entry (`pnpm start`), not the bare Astro handler.
  const server = spawn(process.execPath, ['./server/index.mjs'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(PORT),
      RESEND_API_KEY: '',
      TRUSTED_PROXY_IPS: '',
      ENABLE_HSTS: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  server.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  server.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  try {
    await waitForServer();
    await runChecks();
  } catch (error) {
    console.error('\n[FAIL] Smoke test failed:', error);
    if (stderr.trim()) {
      console.error('Server stderr:\n', stderr);
    }
    process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
    await sleep(300);
    if (!server.killed) {
      server.kill('SIGKILL');
    }
  }
}

await main();
