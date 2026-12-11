// @ts-check
/**
 * Hardened production entry for the story portfolio (`pnpm start`).
 *
 * Wraps the Astro `@astrojs/node` standalone handler and adds:
 * - SEC-A: `/_image` returns 404 before reaching Astro (all images are pre-built AVIF/WebP).
 * - SEC-B: the client IP comes from the socket; `X-Forwarded-For` is trusted only from `TRUSTED_PROXY_IPS`.
 * - SEC-C: CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy (+ optional HSTS).
 *
 * Environment: HOST (default localhost), PORT (default 4321), TRUSTED_PROXY_IPS (comma list of proxy IPs),
 * ENABLE_HSTS=true (only when the site is served over HTTPS), SERVER_CERT_PATH + SERVER_KEY_PATH (optional TLS).
 */
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  SECURE_EDGE_MARKER,
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  collectInlineScriptHashes,
  getRequestPathname,
  isBlockedPath,
  normalizeIp,
  parseTrustedProxies,
  resolveClientIp,
  sanitizeForwardingHeaders,
} from './security.mjs';

const DRIVE_FRAME_SOURCES = ['https://drive.google.com', 'https://docs.google.com'];
const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'autoplay=(self "https://drive.google.com")',
  'camera=()',
  'display-capture=()',
  'fullscreen=(self "https://drive.google.com")',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'payment=()',
  'usb=()',
].join(', ');

const clientDir = fileURLToPath(new URL('../dist/client/', import.meta.url));
const entryUrl = new URL('../dist/server/entry.mjs', import.meta.url);

if (!fs.existsSync(fileURLToPath(entryUrl))) {
  console.error('[story-server] dist/server/entry.mjs not found. Run `pnpm build` first.');
  process.exit(1);
}

// The Astro entry must not open its own unprotected listener; this wrapper owns the HTTP server.
process.env.ASTRO_NODE_AUTOSTART = 'disabled';
/** @type {{ handler: (req: http.IncomingMessage, res: http.ServerResponse) => void }} */
const { handler } = await import(entryUrl.href);

const trustedProxies = parseTrustedProxies(process.env.TRUSTED_PROXY_IPS);
const enableHsts = process.env.ENABLE_HSTS === 'true';
const scriptHashes = await collectInlineScriptHashes(clientDir);
const securityHeaders = buildSecurityHeaders({
  contentSecurityPolicy: buildContentSecurityPolicy({
    scriptHashes,
    frameSources: DRIVE_FRAME_SOURCES,
    upgradeInsecureRequests: enableHsts,
  }),
  permissionsPolicy: PERMISSIONS_POLICY,
  enableHsts,
});

Reflect.set(globalThis, SECURE_EDGE_MARKER, true);

/**
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
function handleRequest(req, res) {
  try {
    for (const [name, value] of Object.entries(securityHeaders)) {
      res.setHeader(name, value);
    }

    const pathname = getRequestPathname(req.url);
    if (pathname === null) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request.');
      return;
    }
    if (isBlockedPath(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Not Found');
      return;
    }

    const socketIp = normalizeIp(req.socket.remoteAddress) ?? 'unknown';
    const fromTrustedProxy = trustedProxies.has(socketIp);
    const clientIp = resolveClientIp({
      remoteAddress: req.socket.remoteAddress,
      forwardedFor: req.headers['x-forwarded-for'],
      trustedProxies,
    });
    sanitizeForwardingHeaders(req.headers, { clientIp, fromTrustedProxy });

    handler(req, res);
  } catch (error) {
    console.error(`[story-server] Unhandled error for ${req.method} ${req.url}:`, error);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal Server Error');
  }
}

const certPath = process.env.SERVER_CERT_PATH;
const keyPath = process.env.SERVER_KEY_PATH;
const server =
  certPath && keyPath
    ? https.createServer({ cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }, handleRequest)
    : http.createServer(handleRequest);

const host = process.env.HOST ?? 'localhost';
const port = Number(process.env.PORT ?? 4321);

server.on('error', (error) => {
  console.error('[story-server] Server error:', error);
  process.exit(1);
});

server.listen(port, host, () => {
  const protocol = certPath && keyPath ? 'https' : 'http';
  console.log(`[story-server] Listening on ${protocol}://${host}:${port}`);
  console.log(
    `[story-server] Security headers on, /_image blocked, inline script hashes: ${scriptHashes.length}, trusted proxies: ${trustedProxies.size === 0 ? 'none (socket address only)' : [...trustedProxies].join(', ')}`
  );
});

/** @param {NodeJS.Signals} signal */
function shutdown(signal) {
  console.log(`[story-server] ${signal} received, closing server.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
