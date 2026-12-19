// Cloudflare Workers & Node.js compatible Firebase Auth + RTDB REST helper
// Uses standard Web Crypto API (crypto.subtle) exclusively — zero firebase-admin dependency.

export interface WorkerAssetsBinding {
  fetch(input: Request | string | URL, init?: RequestInit): Promise<Response>;
}

export interface R2HttpMetadata {
  contentType?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  cacheControl?: string;
  cacheExpiry?: Date;
}

export interface R2PutOptions {
  httpMetadata?: R2HttpMetadata | Headers;
  customMetadata?: Record<string, string>;
}

export interface R2ObjectBodyBinding {
  key: string;
  size: number;
  etag?: string;
  httpEtag?: string;
  httpMetadata?: R2HttpMetadata;
  body: ReadableStream<Uint8Array> | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2BucketBinding {
  put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: R2PutOptions
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectBodyBinding | null>;
  head?(key: string): Promise<{ key: string; size: number; httpEtag?: string; httpMetadata?: R2HttpMetadata } | null>;
  delete?(keys: string | string[]): Promise<void>;
}

export interface RuntimeEnv {
  NODE_ENV?: string;
  ENVIRONMENT?: string;
  APP_URL?: string;
  VERCEL_URL?: string;
  GEMINI_API_KEY?: string;
  SESSION_SIGNING_SECRET?: string;
  SESSION_SECRET?: string;
  MASTER_ADMIN_PASSCODE?: string;
  FIREBASE_DATABASE_URL?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  PAYMENTS_LK_SECRET_KEY?: string;
  PAYMENTS_LK_WEBHOOK_SECRET?: string;
  R2_PUBLIC_URL?: string;
  ASSETS?: WorkerAssetsBinding;
  ASSETS_BUCKET?: R2BucketBinding;
  [key: string]: unknown;
}

export interface FirebaseCustomTokenClaims {
  tenantId: string;
  role: string;
  isMasterOwner: boolean;
}

export interface VerifiedFirebaseIdToken {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  tenantId?: string;
  role?: string;
  isMasterOwner?: boolean;
}

export function getNodeRuntimeEnv(): RuntimeEnv {
  if (typeof process !== 'undefined' && process.env) {
    return process.env as unknown as RuntimeEnv;
  }
  return {};
}

export function isProductionRuntime(env: RuntimeEnv): boolean {
  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  const cfEnv = String(env.ENVIRONMENT || '').trim().toLowerCase();
  if (nodeEnv === 'development' || nodeEnv === 'test' || cfEnv === 'development') {
    return false;
  }
  if (nodeEnv === 'production' || cfEnv === 'production') {
    return true;
  }
  // Cloudflare Workers production deployments bind env.ASSETS
  if (env.ASSETS) {
    return true;
  }
  return false;
}

export function resolveFirebaseDatabaseUrl(env: RuntimeEnv): string {
  let raw = String(env.FIREBASE_DATABASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw && hasFirebaseServiceAccountCredentials(env)) {
    const derivedProjectId = resolveFirebaseProjectId(env);
    if (derivedProjectId) {
      raw = `https://${derivedProjectId}-default-rtdb.firebaseio.com`;
    }
  }
  if (!raw) {
    if (isProductionRuntime(env)) {
      throw new Error('FIREBASE_DATABASE_URL runtime secret is not configured.');
    }
    return '';
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('FIREBASE_DATABASE_URL is not a valid URL.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== 'https:' ||
    (!host.endsWith('.firebaseio.com') && !host.endsWith('.firebasedatabase.app'))
  ) {
    throw new Error('FIREBASE_DATABASE_URL must be an HTTPS Firebase Realtime Database URL.');
  }

  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function hasFirebaseServiceAccountCredentials(env: RuntimeEnv): boolean {
  return Boolean(
    String(env.FIREBASE_CLIENT_EMAIL || '').trim() &&
      String(env.FIREBASE_PRIVATE_KEY || '').trim()
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function stringToBase64Url(input: string): string {
  return bytesToBase64Url(new TextEncoder().encode(input));
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function normalizePrivateKeyPem(rawKey: string): string {
  // Cloudflare secrets / env vars frequently store escaped literal \n sequences
  return rawKey
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n');
}

function pemToPkcs8Bytes(rawKey: string): Uint8Array {
  const normalized = normalizePrivateKeyPem(rawKey);
  const base64Body = normalized
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  if (!base64Body) {
    throw new Error('FIREBASE_PRIVATE_KEY PEM body is empty.');
  }
  return base64ToBytes(base64Body);
}

let cachedSigningKey: { keyFingerprint: string; cryptoKey: CryptoKey } | null = null;

async function importServiceAccountSigningKey(rawPrivateKey: string): Promise<CryptoKey> {
  const normalized = normalizePrivateKeyPem(rawPrivateKey);
  // Fingerprint length + slice without ever logging key material
  const fingerprint = `${normalized.length}:${normalized.slice(26, 58)}:${normalized.slice(-48, -24)}`;
  if (cachedSigningKey && cachedSigningKey.keyFingerprint === fingerprint) {
    return cachedSigningKey.cryptoKey;
  }

  const pkcs8Bytes = pemToPkcs8Bytes(normalized);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes as BufferSource,
    {
      name: 'RSASSA-PKCS1-v1_5',
      hash: 'SHA-256',
    },
    false,
    ['sign']
  );

  cachedSigningKey = { keyFingerprint: fingerprint, cryptoKey };
  return cryptoKey;
}

async function signJwtRs256(
  payload: Record<string, unknown>,
  rawPrivateKey: string
): Promise<string> {
  const headerB64 = stringToBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payloadB64 = stringToBase64Url(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;

  const cryptoKey = await importServiceAccountSigningKey(rawPrivateKey);
  const signatureBuffer = await globalThis.crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const signatureB64 = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signatureB64}`;
}

// In-memory Google OAuth2 access token cache (refreshed 2 minutes before expiry)
let cachedOAuthToken: {
  clientEmail: string;
  accessToken: string;
  expiresAtMs: number;
} | null = null;

const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FIREBASE_RTDB_SCOPES =
  'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
const FIREBASE_CUSTOM_TOKEN_AUD =
  'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';

/**
 * Signs a Google Service Account JWT (RS256) using Web Crypto and exchanges it for a
 * short-lived Google OAuth2 Access Token to authenticate backend Firebase RTDB REST calls.
 */
export async function getGoogleAccessToken(env: RuntimeEnv): Promise<string> {
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = String(env.FIREBASE_PRIVATE_KEY || '').trim();

  if (!clientEmail || !privateKey) {
    throw new Error(
      'Firebase Service Account credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not configured.'
    );
  }

  const nowMs = Date.now();
  if (
    cachedOAuthToken &&
    cachedOAuthToken.clientEmail === clientEmail &&
    cachedOAuthToken.expiresAtMs - nowMs > 120_000
  ) {
    return cachedOAuthToken.accessToken;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const assertion = await signJwtRs256(
    {
      iss: clientEmail,
      scope: FIREBASE_RTDB_SCOPES,
      aud: GOOGLE_OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    },
    privateKey
  );

  const formBody = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const tokenRes = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
    signal: AbortSignal.timeout(8000),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => '');
    throw new Error(
      `Failed to obtain Google OAuth2 access token (HTTP ${tokenRes.status}): ${errText.slice(0, 200)}`
    );
  }

  const json = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!json?.access_token) {
    throw new Error('Google OAuth2 token response did not include access_token.');
  }

  const expiresInSec = Math.max(300, Number(json.expires_in || 3600));
  cachedOAuthToken = {
    clientEmail,
    accessToken: json.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000,
  };

  return json.access_token;
}

/**
 * Mints a signed Firebase Custom Auth Token (RS256 JWT) so the frontend can call
 * `signInWithCustomToken(auth, customToken)` and receive verified `auth.token` claims
 * (`tenantId`, `role`, `isMasterOwner`) enforced by Firebase RTDB security rules.
 */
export async function mintFirebaseCustomToken(
  env: RuntimeEnv,
  uid: string,
  claims: FirebaseCustomTokenClaims
): Promise<string | null> {
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = String(env.FIREBASE_PRIVATE_KEY || '').trim();

  if (!clientEmail || !privateKey) {
    return null;
  }

  const cleanUid = String(uid || '').trim().slice(0, 128);
  if (!cleanUid) {
    throw new Error('A non-empty uid is required to mint a Firebase Custom Auth Token.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    iss: clientEmail,
    sub: clientEmail,
    aud: FIREBASE_CUSTOM_TOKEN_AUD,
    iat: nowSec,
    exp: nowSec + 3600,
    uid: cleanUid,
    claims: {
      tenantId: String(claims.tenantId || '').trim(),
      role: String(claims.role || 'Staff').trim(),
      isMasterOwner: Boolean(claims.isMasterOwner),
    },
  };

  return signJwtRs256(payload, privateKey);
}

/**
 * Performs an authenticated Firebase Realtime Database REST call using the Service Account
 * OAuth2 access token (`?access_token=...`), working cleanly even after database.rules.json
 * locks down all paths to authenticated users.
 */
export async function firebaseRtdbFetch<T = unknown>(
  env: RuntimeEnv,
  relativePath: string,
  options?: {
    method?: 'GET' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    timeoutMs?: number;
    headers?: Record<string, string>;
  }
): Promise<{ ok: boolean; status: number; data: T | null; etag?: string | null }> {
  const baseUrl = resolveFirebaseDatabaseUrl(env);
  if (!baseUrl) {
    return { ok: false, status: 503, data: null, etag: null };
  }

  const cleanPath = relativePath.replace(/^\/+/, '').replace(/\.json$/, '');
  const method = options?.method || 'GET';
  const timeoutMs = options?.timeoutMs ?? 5000;

  let accessToken: string | null = null;
  if (hasFirebaseServiceAccountCredentials(env)) {
    accessToken = await getGoogleAccessToken(env);
  } else if (isProductionRuntime(env)) {
    throw new Error(
      'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be configured in production for backend RTDB access.'
    );
  }

  const url = accessToken
    ? `${baseUrl}/${cleanPath}.json?access_token=${encodeURIComponent(accessToken)}`
    : `${baseUrl}/${cleanPath}.json`;

  const reqHeaders: Record<string, string> = {
    ...(options?.headers || {}),
  };

  const init: RequestInit = {
    method,
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (options?.body !== undefined && method !== 'GET') {
    reqHeaders['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }

  if (Object.keys(reqHeaders).length > 0) {
    init.headers = reqHeaders;
  }

  const res = await fetch(url, init);
  const etag = res.headers.get('etag');
  if (!res.ok) {
    return { ok: false, status: res.status, data: null, etag };
  }
  const text = await res.text().catch(() => '');
  if (!text) {
    return { ok: true, status: res.status, data: null, etag };
  }
  try {
    return { ok: true, status: res.status, data: JSON.parse(text) as T, etag };
  } catch {
    return { ok: true, status: res.status, data: null, etag };
  }
}

// Cached Google public JWKs for verifying Firebase ID Tokens in Cloudflare Workers
interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedSecureTokenJwks: {
  keys: Map<string, GoogleJwk>;
  expiresAtMs: number;
} | null = null;

const GOOGLE_SECURETOKEN_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

async function getFirebaseIdTokenJwks(): Promise<Map<string, GoogleJwk>> {
  const now = Date.now();
  if (cachedSecureTokenJwks && cachedSecureTokenJwks.expiresAtMs > now) {
    return cachedSecureTokenJwks.keys;
  }

  const res = await fetch(GOOGLE_SECURETOKEN_JWKS_URL, {
    method: 'GET',
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Google Firebase public JWKs (HTTP ${res.status}).`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.min(21600, Math.max(300, Number(maxAgeMatch[1]))) : 3600;

  const body = (await res.json()) as { keys?: GoogleJwk[] };
  const map = new Map<string, GoogleJwk>();
  if (Array.isArray(body?.keys)) {
    for (const k of body.keys) {
      if (k && typeof k.kid === 'string') {
        map.set(k.kid, k);
      }
    }
  }

  cachedSecureTokenJwks = {
    keys: map,
    expiresAtMs: now + ttlSec * 1000,
  };
  return map;
}

const DEFAULT_FIREBASE_PROJECT_ID = 'apexdevoloper-31068';

function resolveFirebaseProjectId(env: RuntimeEnv): string {
  const explicit = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (explicit) return explicit;
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || '').trim();
  const match = clientEmail.match(/@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/i);
  if (match && match[1]) return match[1];
  const dbUrl = String(env.FIREBASE_DATABASE_URL || '').trim();
  const dbMatch = dbUrl.match(/^https:\/\/([a-z0-9-]+)-default-rtdb\./i);
  if (dbMatch && dbMatch[1]) return dbMatch[1];
  return DEFAULT_FIREBASE_PROJECT_ID;
}

/**
 * Verifies a Firebase Auth ID Token (RS256) against Google's SecureToken JWKs using Web Crypto.
 */
export async function verifyFirebaseIdToken(
  env: RuntimeEnv,
  idToken: string
): Promise<VerifiedFirebaseIdToken | null> {
  if (!idToken || typeof idToken !== 'string') return null;
  const parts = idToken.trim().split('.');
  if (parts.length !== 3) return null;

  const projectId = resolveFirebaseProjectId(env);
  if (!projectId) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerB64))) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64))) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      tenantId?: string;
      role?: string;
      isMasterOwner?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    const jwks = await getFirebaseIdTokenJwks();
    const jwk = jwks.get(header.kid);
    if (!jwk) return null;

    const publicKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      {
        kty: jwk.kty,
        n: jwk.n,
        e: jwk.e,
        alg: 'RS256',
        ext: true,
      },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const sigBytes = base64UrlToBytes(sigB64);
    const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const valid = await globalThis.crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      sigBytes as BufferSource,
      signedData
    );
    if (!valid) return null;

    const inferredIsMaster = Boolean(payload.isMasterOwner || payload.sub === 'usr-admin-1');
    let resolvedTenantId = typeof payload.tenantId === 'string' && payload.tenantId.trim()
      ? payload.tenantId.trim()
      : undefined;
    if (!resolvedTenantId && payload.sub.includes('__')) {
      const prefix = payload.sub.split('__')[0].trim();
      if (/^tenant-[a-zA-Z0-9_-]{1,100}$/.test(prefix)) {
        resolvedTenantId = prefix;
      }
    }
    if (!resolvedTenantId && inferredIsMaster) {
      resolvedTenantId = 'tenant-apex-main';
    }

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : undefined,
      emailVerified: Boolean(payload.email_verified),
      tenantId: resolvedTenantId,
      role: typeof payload.role === 'string' ? payload.role : undefined,
      isMasterOwner: inferredIsMaster,
    };
  } catch {
    return null;
  }
}
