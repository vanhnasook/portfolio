import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

const allowedDomains = [
  { hostname: 'localhost' },
  { hostname: '127.0.0.1' },
];

const siteHost = process.env.SITE_HOST?.trim();
if (siteHost) {
  allowedDomains.push({ hostname: siteHost });
}

/**
 * SEC-A mitigation (no major Astro upgrade): production builds replace the runtime `/_image` optimisation endpoint
 * with a stub that always returns 404. `astro dev` keeps the normal endpoint so local image previews still work,
 * and build-time image generation is unaffected because it calls the image service directly.
 */
function disableRuntimeImageEndpoint() {
  return {
    name: 'portfolio:disable-runtime-image-endpoint',
    hooks: {
      'astro:config:setup': ({ command, updateConfig, logger }) => {
        if (command !== 'build') return;
        updateConfig({
          image: {
            endpoint: {
              route: '/_image',
              entrypoint: './src/lib/server/disabled-image-endpoint.ts',
            },
          },
        });
        logger.info('Runtime /_image endpoint replaced with a 404 stub (SEC-A).');
      },
    },
  };
}

export default defineConfig({
  site: process.env.SITE_URL?.trim() || 'https://vanhnasook.github.io',
  base: process.env.BASE_PATH?.trim() || '/',
  output: 'static',
  adapter: node({
    mode: 'standalone',
  }),
  integrations: [disableRuntimeImageEndpoint()],
  vite: {
    plugins: [tailwindcss()],
  },
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
    },
  },
  security: {
    checkOrigin: true,
    allowedDomains,
  },
});
