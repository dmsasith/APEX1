import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'og-share-card.jpg'],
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
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /\/[^/?]+\.[^/]+$/],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          // Precache index.html atomically alongside its exact matching hashed JS/CSS chunks
          // so cached HTML can never reference deleted chunks from a previous deployment.
          globPatterns: ['**/*.{html,js,css,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/standalone*.html', '**/index-standalone.html'],
          runtimeCaching: [
            {
              urlPattern: ({ url, request }) =>
                url.origin === self.location.origin &&
                url.pathname.startsWith('/assets/') &&
                request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'hashed-images-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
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
