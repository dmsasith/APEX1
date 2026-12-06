import 'dotenv/config';
import express from 'express';
import { handleApiRequest } from './apiCore';
import { getNodeRuntimeEnv } from './firebaseWorkerAuth';

export { handleApiRequest };

/**
 * Node.js / Express adapter that bridges all /api/* routes into the exact same Fetch-native
 * `handleApiRequest` core used by Cloudflare Workers (`server/worker.ts`), ensuring 100%
 * identical auth, CSRF, caching, and payment security across local dev, Node, Vercel, and Cloudflare.
 */
export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers for static assets and SPA responses served through Express
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production' || req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Preserve raw body bytes for ALL /api/* routes (including HMAC-signed /api/payments/webhook)
  app.use(
    '/api',
    express.raw({
      type: '*/*',
      limit: '10mb',
    }),
    async (req, res) => {
      try {
        const protocol = req.protocol || 'http';
        const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
        const fullUrl = `${protocol}://${host}${req.originalUrl}`;

        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers)) {
          if (value === undefined) continue;
          if (Array.isArray(value)) {
            value.forEach((v) => headers.append(key, v));
          } else {
            headers.set(key, value);
          }
        }
        if (req.ip && !headers.has('x-forwarded-for')) {
          headers.set('x-forwarded-for', req.ip);
        }

        const method = req.method.toUpperCase();
        const hasBody = !['GET', 'HEAD'].includes(method);
        let body: BodyInit | undefined;
        if (hasBody && req.body !== undefined) {
          if (Buffer.isBuffer(req.body)) {
            body = new Uint8Array(req.body);
          } else if (typeof req.body === 'string') {
            body = req.body;
          } else if (Object.keys(req.body).length > 0) {
            body = JSON.stringify(req.body);
          }
        }

        const webRequest = new Request(fullUrl, {
          method,
          headers,
          body,
        });

        const webResponse = await handleApiRequest(webRequest, getNodeRuntimeEnv());
        res.status(webResponse.status);
        webResponse.headers.forEach((val, key) => {
          res.setHeader(key, val);
        });
        const responseBuf = Buffer.from(await webResponse.arrayBuffer());
        res.send(responseBuf);
      } catch (err) {
        console.error('[API Express Bridge Error]:', err);
        res.status(500).json({ error: 'Internal server error.' });
      }
    }
  );

  return app;
}
