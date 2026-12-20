// Cloudflare Worker Entrypoint (configured via wrangler.jsonc `main: "server/worker.ts"`)
// Routes all /api/* requests to the Web-Crypto-native backend API handler with runtime secrets (`env`),
// and serves static frontend assets from `env.ASSETS` with SPA fallback to /index.html.

import { handleApiRequest } from './apiCore';
import type { RuntimeEnv } from './firebaseWorkerAuth';

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export default {
  async fetch(
    request: Request,
    env: RuntimeEnv,
    _ctx?: WorkerExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // 1. Route all backend API endpoints through the Workers-native handler with runtime secrets
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    // 2. Serve built static SPA assets via Cloudflare ASSETS binding
    if (!env.ASSETS) {
      return new Response('Static assets binding (ASSETS) is not configured.', { status: 500 });
    }

    const isNoCachePath = (pathname: string): boolean =>
      pathname === '/' ||
      pathname === '/index.html' ||
      pathname === '/sw.js' ||
      pathname === '/registerSW.js' ||
      pathname === '/manifest.webmanifest' ||
      pathname === '/version.json' ||
      pathname.startsWith('/workbox-') ||
      pathname.endsWith('.html');

    const applyCacheHeaders = (resp: Response, pathname: string): Response => {
      const headers = new Headers(resp.headers);
      const isNoCacheEntry = isNoCachePath(pathname);

      if (resp.status >= 400) {
        headers.set('Cache-Control', 'no-store');
      } else if (isNoCacheEntry) {
        headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
        headers.set('CDN-Cache-Control', 'no-store');
        headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
        headers.set('Pragma', 'no-cache');
        headers.set('Expires', '0');
        headers.delete('ETag');
        headers.delete('Last-Modified');
        if (pathname === '/sw.js') {
          headers.set('Service-Worker-Allowed', '/');
        }
      } else if (pathname.startsWith('/assets/')) {
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      }
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers,
      });
    };

    const buildUnconditionalAssetRequest = (targetUrl: string): Request => {
      const reqHeaders = new Headers(request.headers);
      reqHeaders.delete('If-None-Match');
      reqHeaders.delete('If-Modified-Since');
      return new Request(targetUrl, {
        method: request.method,
        headers: reqHeaders,
      });
    };

    const assetRequest = isNoCachePath(url.pathname)
      ? buildUnconditionalAssetRequest(request.url)
      : request;
    const assetResponse = await env.ASSETS.fetch(assetRequest);

    // 3. SPA fallback to /index.html ONLY for extensionless client-side routes (never for /assets/* or file requests)
    if (
      assetResponse.status === 404 &&
      request.method.toUpperCase() === 'GET' &&
      !url.pathname.startsWith('/assets/') &&
      !url.pathname.includes('.')
    ) {
      const indexUrl = new URL('/index.html', url.origin);
      const fallbackResp = await env.ASSETS.fetch(
        buildUnconditionalAssetRequest(indexUrl.toString())
      );
      return applyCacheHeaders(fallbackResp, '/index.html');
    }

    return applyCacheHeaders(assetResponse, url.pathname);
  },
};
