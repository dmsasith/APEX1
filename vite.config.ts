import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const APP_BUILD_ID = `${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 8)}`;

function buildVersionPlugin(buildId: string): Plugin {
  const payload = JSON.stringify({ buildId, builtAt: new Date().toISOString() });
  return {
    name: 'apexstox-build-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/version.json') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.end(payload);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      });
    },
    closeBundle() {
      // Never ship workspace chat attachment screenshots in the production dist bundle
      const aistudioAssetsDir = path.resolve('dist/assets/aistudio');
      try {
        if (fs.existsSync(aistudioAssetsDir)) {
          fs.rmSync(aistudioAssetsDir, { recursive: true, force: true });
        }
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
    },
    plugins: [
      react(),
      tailwindcss(),
      buildVersionPlugin(APP_BUILD_ID),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: '/',
          name: 'ApexStox – Multi-Site Stock & Field ERP',
          short_name: 'ApexStox',
          description:
            'Enterprise multi-site inventory, central warehouse, Client FOC reconciliation, and field team dispatch management.',
          theme_color: '#071128',
          background_color: '#071128',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // Never intercept page navigations with a stale precached index.html.
          // Online mobile loads/refreshes always hit the network first for instant updates.
          navigateFallback: null,
          // Precache ONLY lightweight app icons (< 90 KB) so mobile Service Worker installs in milliseconds
          // instead of downloading megabytes of lazy bundles or workspace attachments.
          globPatterns: ['icon.svg', 'apple-touch-icon.png', 'pwa-*.png'],
          globIgnores: [
            '**/assets/aistudio/**',
            '**/standalone*.html',
            '**/index-standalone.html',
            '**/version.json',
          ],
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === 'navigate' &&
                url.origin === self.location.origin &&
                !url.pathname.startsWith('/api/'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'apexstox-html-v1',
                networkTimeoutSeconds: 3,
                fetchOptions: {
                  cache: 'no-store',
                },
                expiration: {
                  maxEntries: 5,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                url.pathname.startsWith('/assets/') &&
                !url.pathname.startsWith('/assets/aistudio/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'apexstox-hashed-assets-v1',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          // vite-plugin-pwa's dev SW entry calls import.meta.hot.send(), which throws when HMR is disabled (DISABLE_HMR=true).
          // Production builds (`npm run build`) always generate and register the full Workbox Service Worker.
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve('.'),
      },
    },
    optimizeDeps: {
      // Pre-bundle all static & lazy-loaded client libraries upfront so Vite never triggers
      // mid-session re-optimization while DISABLE_HMR=true (which would load two React copies).
      include: [
        'react',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'firebase/app',
        'firebase/auth',
        'firebase/database',
        'xlsx',
        'jszip',
        'jspdf',
        'html2canvas',
        'html-to-image',
        'html5-qrcode',
        'jsbarcode',
      ],
    },
    build: {
      sourcemap: false,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
