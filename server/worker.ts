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

    const assetResponse = await env.ASSETS.fetch(request);

    // 3. SPA fallback to /index.html for client-side navigation paths when asset is not found
    if (
      assetResponse.status === 404 &&
      request.method.toUpperCase() === 'GET' &&
      !url.pathname.includes('.')
    ) {
      const indexUrl = new URL('/index.html', url.origin);
      return env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET', headers: request.headers }));
    }

    return assetResponse;
  },
};
