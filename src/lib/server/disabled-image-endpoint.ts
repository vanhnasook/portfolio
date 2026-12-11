import type { APIRoute } from 'astro';

/**
 * SEC-A mitigation: replaces Astro's runtime image optimisation endpoint (`/_image`) in production builds.
 * Every image on the site is pre-built AVIF/WebP, so no request may trigger on-demand sharp/libvips processing.
 */
export const prerender = false;

const notFound = (): Response =>
  new Response('Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });

export const GET: APIRoute = () => notFound();
export const HEAD: APIRoute = () => notFound();
export const ALL: APIRoute = () => notFound();
