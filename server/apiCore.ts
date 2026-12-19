// Pure Fetch-native API core compatible with BOTH Cloudflare Workers (edge runtime) and Node.js/Express.
// Uses Web Crypto API (crypto.subtle) exclusively — zero Express or firebase-admin dependencies.

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  resolveSmartSystemSupportAnswer,
  type SupportWorkspaceContext,
} from '../src/utils/supportKnowledgeEngine';
import {
  constantTimeEqualStrings,
  hashPasswordPbkdf2,
  isStrongPbkdf2Hash,
  verifyPasswordHash,
} from '../src/utils/passwordCrypto';
import { SYSTEM_KNOWLEDGE_PROMPT, detectSuggestedModule } from './supportShared';
import {
  firebaseRtdbFetch,
  getNodeRuntimeEnv,
  isProductionRuntime,
  mintFirebaseCustomToken,
  verifyFirebaseIdToken,
  type RuntimeEnv,
} from './firebaseWorkerAuth';
import {
  createBillingPortalForTenant,
  createRecurringSubscriptionForTenant,
  formatPaymentsLkApiError,
  getConfiguredMode,
  getLiveMultiCurrencyRates,
  isSecretKeyConfigured,
  isWebhookSecretConfigured,
  normalizeServerPaymentCurrency,
  processPaymentsLkWebhook,
  submitBankTransferForTenant,
  updateAutoRenewForTenant,
  verifyAndSyncTenantSubscription,
} from './paymentsLkService';
import {
  DEFAULT_LANDING_TESTIMONIALS,
  normalizeLandingTestimonials,
  type LandingTestimonial,
  type Tenant,
  type TestimonialStatus,
  type User,
} from '../src/types';
import { validateIndustrySelection } from '../src/config/industryProfiles';

interface SessionTokenPayload {
  sub: string;
  scope: 'master' | 'workspace';
  tenantId: string;
  role?: string;
  isMasterOwner?: boolean;
  exp: number;
}

interface CacheEntry {
  reply: string;
  suggestedTab?: string;
  modelUsed: string;
  timestamp: number;
}

// Non-production dev-only ephemeral signing fallback (NEVER used in production — Audit C3)
let devEphemeralSigningSecret: string | null = null;
// Non-production dev-only first-run claimed master passcode hash (NEVER used or claimable in production — Audit C2/C3)
let devClaimedMasterHash: string | null = null;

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

function base64UrlToString(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(digest));
}

async function hmacSha256Base64Url(secret: string, data: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return bytesToBase64Url(new Uint8Array(sig));
}

/**
 * Resolves the HMAC session signing secret strictly from runtime env.
 * In production, returns null if SESSION_SIGNING_SECRET is missing so auth endpoints fail fast with HTTP 500.
 */
function resolveSessionSigningSecret(env: RuntimeEnv): string | null {
  const explicit = String(env.SESSION_SIGNING_SECRET || env.SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  if (isProductionRuntime(env)) {
    return null;
  }
  if (!devEphemeralSigningSecret) {
    const rnd = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rnd);
    devEphemeralSigningSecret = bytesToHex(rnd);
  }
  return devEphemeralSigningSecret;
}

async function signSessionToken(
  env: RuntimeEnv,
  payload: Omit<SessionTokenPayload, 'exp'>,
  ttlMs = 24 * 60 * 60 * 1000
): Promise<string | null> {
  const secret = resolveSessionSigningSecret(env);
  if (!secret) return null;
  const fullPayload: SessionTokenPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = stringToBase64Url(JSON.stringify(fullPayload));
  const sig = await hmacSha256Base64Url(secret, encoded);
  return `${encoded}.${sig}`;
}

async function verifySessionToken(
  env: RuntimeEnv,
  token: string | undefined
): Promise<SessionTokenPayload | null> {
  if (!token || typeof token !== 'string') return null;
  const secret = resolveSessionSigningSecret(env);
  if (!secret) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  const expectedSig = await hmacSha256Base64Url(secret, encoded);
  if (!constantTimeEqualStrings(providedSig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(base64UrlToString(encoded)) as SessionTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (!parsed.sub || !parsed.tenantId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(request: Request): string | undefined {
  const auth = request.headers.get('authorization');
  if (!auth || !auth.toLowerCase().startsWith('bearer ')) return undefined;
  return auth.slice(7).trim();
}

const ASSET_SESSION_COOKIE_NAME = 'apex_asset_session';

function extractCookieValue(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const rawPart of parts) {
    const eqIdx = rawPart.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = rawPart.slice(0, eqIdx).trim();
    if (key === name) {
      const val = rawPart.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return undefined;
}

function buildAssetSessionCookieHeader(
  request: Request,
  env: RuntimeEnv,
  token: string,
  maxAgeSeconds = 86400
): string {
  const url = new URL(request.url);
  const forwardedProto = (request.headers.get('x-forwarded-proto') || '').toLowerCase();
  const isHttps =
    isProductionRuntime(env) ||
    url.protocol === 'https:' ||
    forwardedProto.includes('https');
  const attrs = [
    `${ASSET_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/api',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    attrs.push('Secure', 'Partitioned');
  }
  return attrs.join('; ');
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'unknown';
}

async function verifyEnvPasscode(plain: string, envPasscode: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256Hex(plain), sha256Hex(envPasscode)]);
  return constantTimeEqualStrings(a, b);
}

const authAttemptMap = new Map<string, { failures: number; windowStart: number }>();
function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const rec = authAttemptMap.get(ip);
  if (!rec || now - rec.windowStart > windowMs) {
    return true;
  }
  return rec.failures < 12;
}
function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const rec = authAttemptMap.get(ip);
  if (!rec || now - rec.windowStart > windowMs) {
    authAttemptMap.set(ip, { failures: 1, windowStart: now });
  } else {
    rec.failures += 1;
  }
}
function clearAuthFailures(ip: string): void {
  authAttemptMap.delete(ip);
}

const TENANT_ID_REGEX = /^tenant-[a-zA-Z0-9_-]{1,100}$/;

function normalizeRtdbList<T>(raw: unknown): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean) as T[];
  if (typeof raw === 'object') return Object.values(raw as Record<string, T>).filter(Boolean);
  return [];
}

function sanitizePublicUser(u: User): Omit<User, 'password'> {
  const { password: _omitted, ...safe } = u;
  return safe;
}

async function fetchTenantUsersFromRtdb(env: RuntimeEnv, tenantId: string): Promise<User[]> {
  if (!TENANT_ID_REGEX.test(tenantId)) return [];
  const res = await firebaseRtdbFetch<User[] | Record<string, User>>(
    env,
    `tenantsData/${tenantId}/users`,
    { timeoutMs: 4000 }
  ).catch(() => ({ ok: false, status: 0, data: null }));
  if (!res.ok || !res.data) return [];
  return normalizeRtdbList<User>(res.data);
}

async function fetchAllTenantsFromRtdbWithStatus(
  env: RuntimeEnv
): Promise<{ tenants: Tenant[]; readOk: boolean }> {
  const [saasRes, fallbackRes, deletedRes] = await Promise.all([
    firebaseRtdbFetch<Tenant[] | Record<string, Tenant>>(env, 'saasTenants', {
      timeoutMs: 4500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch<Tenant[] | Record<string, Tenant>>(
      env,
      'tenantsData/tenant-apex-main/tenants',
      { timeoutMs: 4000 }
    ).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch<Record<string, unknown>>(env, 'saasDeletedTenants', {
      timeoutMs: 3500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
  ]);

  const readOk = Boolean(saasRes.ok || fallbackRes.ok);

  const deletedIds = new Set<string>();
  if (deletedRes.ok && deletedRes.data && typeof deletedRes.data === 'object') {
    for (const [id, val] of Object.entries(deletedRes.data)) {
      if (val && id !== 'tenant-apex-main') deletedIds.add(id);
    }
  }

  const map = new Map<string, Tenant>();
  const addList = (raw: Tenant[] | Record<string, Tenant> | null) => {
    if (!raw) return;
    for (const t of normalizeRtdbList<Tenant>(raw)) {
      if (t && t.id && !deletedIds.has(t.id)) {
        map.set(t.id, t);
      }
    }
  };

  addList(fallbackRes.data);
  addList(saasRes.data);

  if (!map.has('tenant-apex-main')) {
    map.set('tenant-apex-main', {
      id: 'tenant-apex-main',
      companyName: 'Apex Developer',
      slug: 'apex-developer',
      contactEmail: 'support@apexstox.com',
      currencySymbol: 'Rs.',
      createdAt: '2025-01-01T00:00:00.000Z',
      ownerUserId: 'usr-admin-1',
      isActive: true,
      subscription: {
        plan: 'pro_annual',
        status: 'active',
        trialStartedAt: '2025-01-01T00:00:00.000Z',
        trialEndsAt: '2099-12-31T23:59:59.000Z',
        monthlyPrice: 0,
        currency: 'USD',
      },
    });
  }

  return { tenants: Array.from(map.values()), readOk };
}

async function fetchAllTenantsFromRtdb(env: RuntimeEnv): Promise<Tenant[]> {
  const { tenants } = await fetchAllTenantsFromRtdbWithStatus(env);
  return tenants;
}

interface ResolvedApiCaller {
  sub: string;
  scope: 'master' | 'workspace';
  tenantId: string;
  role?: string;
  isMasterOwner: boolean;
}

function canManageTenantBilling(caller: ResolvedApiCaller): boolean {
  if (caller.isMasterOwner || caller.scope === 'master') return true;
  const normalizedRole = String(caller.role || '').trim().toLowerCase();
  return (
    normalizedRole === 'super admin central' ||
    normalizedRole === 'all site branch admin' ||
    normalizedRole === 'central admin'
  );
}

async function resolveAuthenticatedWorkspaceCaller(
  request: Request,
  env: RuntimeEnv
): Promise<ResolvedApiCaller | null> {
  const bearer = extractBearerToken(request);
  if (!bearer) return null;

  const session = await verifySessionToken(env, bearer);
  if (session) {
    return {
      sub: session.sub,
      scope: session.scope,
      tenantId: session.tenantId,
      role: session.role,
      isMasterOwner: Boolean(session.isMasterOwner || session.scope === 'master'),
    };
  }

  if (bearer.split('.').length === 3) {
    const fbToken = await verifyFirebaseIdToken(env, bearer);
    if (fbToken && (fbToken.tenantId || fbToken.isMasterOwner)) {
      const isMaster = Boolean(fbToken.isMasterOwner);
      return {
        sub: fbToken.uid,
        scope: isMaster ? 'master' : 'workspace',
        tenantId: fbToken.tenantId || 'tenant-apex-main',
        role: fbToken.role,
        isMasterOwner: isMaster,
      };
    }
  }

  return null;
}

async function fetchSyncedMasterAdminRecord(env: RuntimeEnv): Promise<User | null> {
  const list = await fetchTenantUsersFromRtdb(env, 'tenant-apex-main');
  const adminRec = list.find(
    (u) =>
      u &&
      !u.isDeleted &&
      (u.id === 'usr-admin-1' || String(u.username || '').trim().toLowerCase() === 'admin')
  );
  return adminRec || null;
}

function buildSecurityHeaders(request: Request, env: RuntimeEnv): Headers {
  const headers = new Headers();
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  const url = new URL(request.url);
  if (isProductionRuntime(env) || url.protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return headers;
}

function jsonResponse(
  request: Request,
  env: RuntimeEnv,
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = buildSecurityHeaders(request, env);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function isLocalOrPrivateHostname(hostname: string): boolean {
  const clean = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  if (
    clean === 'localhost' ||
    clean.endsWith('.localhost') ||
    clean === '127.0.0.1' ||
    clean === '0.0.0.0' ||
    clean === '::1'
  ) {
    return true;
  }
  if (/^10\./.test(clean) || /^192\.168\./.test(clean) || /^172\.(1[6-9]|2\d|3[01])\./.test(clean)) {
    return true;
  }
  return false;
}

function getAllowedHosts(request: Request, env: RuntimeEnv): string[] {
  const url = new URL(request.url);
  const forwardedHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  let appUrlHost = '';
  if (env.APP_URL) {
    try {
      appUrlHost = new URL(String(env.APP_URL)).host.toLowerCase();
    } catch {
      appUrlHost = '';
    }
  }
  const vercelHost = String(env.VERCEL_URL || '').trim().toLowerCase();
  return Array.from(new Set([forwardedHost, url.host.toLowerCase(), appUrlHost, vercelHost].filter(Boolean)));
}

function resolveTrustedAppOrigin(request: Request, env: RuntimeEnv): string {
  const originHeader = (request.headers.get('origin') || '').trim();
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'https:' && !isLocalOrPrivateHostname(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // ignore invalid origin
    }
  }

  const url = new URL(request.url);
  const forwardedHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host || '')
    .split(',')[0]
    .trim();
  if (forwardedHost) {
    try {
      const parsed = new URL(`https://${forwardedHost}`);
      if (!isLocalOrPrivateHostname(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // ignore malformed host
    }
  }

  if (env.APP_URL) {
    try {
      const parsed = new URL(String(env.APP_URL));
      if (!isLocalOrPrivateHostname(parsed.hostname)) {
        return `https://${parsed.host}`;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  const vercelHost = String(env.VERCEL_URL || '').trim();
  if (vercelHost && !isLocalOrPrivateHostname(vercelHost.split(':')[0])) {
    return `https://${vercelHost}`;
  }

  return 'https://apexstox.com';
}

/**
 * Audit H10: Tightened CSRF/Origin check on mutating API endpoints.
 * - Rejects mismatched Origin headers immediately.
 * - Does NOT blindly bypass missing Origin headers: when Origin is absent, requires either a verified
 *   Bearer token OR a same-origin Referer + X-Requested-With header.
 */
async function enforceMutatingCsrfPolicy(
  request: Request,
  env: RuntimeEnv,
  pathname: string
): Promise<Response | null> {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())) {
    return null;
  }
  // Signed server-to-server payment gateway webhook uses HMAC signature verification instead of browser Origin
  if (pathname === '/api/payments/webhook') {
    return null;
  }

  const allowedHosts = getAllowedHosts(request, env);
  const originHeader = (request.headers.get('origin') || '').trim();

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (allowedHosts.length > 0 && !allowedHosts.includes(originHost)) {
        return jsonResponse(request, env, { error: 'Cross-origin request blocked.' }, 403);
      }
      return null;
    } catch {
      return jsonResponse(request, env, { error: 'Invalid Origin header.' }, 403);
    }
  }

  // Origin header is missing — do NOT blindly bypass!
  // 1. Allow if request carries a valid, cryptographically verified Bearer session token or Firebase ID token
  const bearer = extractBearerToken(request);
  if (bearer) {
    const validSession = await verifySessionToken(env, bearer);
    if (validSession) {
      return null;
    }
    const validFirebase = await verifyFirebaseIdToken(env, bearer);
    if (validFirebase) {
      return null;
    }
  }

  // 2. Otherwise require a same-origin Referer AND X-Requested-With header (browser CSRF defense)
  const refererHeader = (request.headers.get('referer') || '').trim();
  const xRequestedWith = (request.headers.get('x-requested-with') || '').trim();
  if (refererHeader && xRequestedWith) {
    try {
      const refHost = new URL(refererHeader).host.toLowerCase();
      if (allowedHosts.length > 0 && allowedHosts.includes(refHost)) {
        return null;
      }
    } catch {
      return jsonResponse(request, env, { error: 'Invalid Referer header.' }, 403);
    }
  }

  return jsonResponse(
    request,
    env,
    { error: 'Missing Origin header on mutating request. Valid Origin or Bearer authentication is required.' },
    403
  );
}

// Tenant-isolated AI Support Chat cache (Audit H1)
const responseCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 300;
const CACHE_TTL_MS = 30 * 60 * 1000;
const inFlightRequests = new Map<string, Promise<{ reply: string; suggestedTab?: string; modelUsed: string }>>();
let activeAiCalls = 0;
const HIGH_LOAD_THRESHOLD = 4;

const clientBurstMap = new Map<string, { count: number; windowStart: number }>();
function checkClientFairRate(clientId: string): boolean {
  const now = Date.now();
  const windowMs = 10_000;
  const maxPerWindow = 12;
  const record = clientBurstMap.get(clientId);
  if (!record || now - record.windowStart > windowMs) {
    clientBurstMap.set(clientId, { count: 1, windowStart: now });
    return true;
  }
  if (record.count >= maxPerWindow) {
    return false;
  }
  record.count += 1;
  return true;
}

/**
 * Audit H1: Strictly scope cache key by tenantId, userId, and a short SHA-256 hash of workspaceContext
 * so Tenant A's stats, user name, or branch names can NEVER leak to Tenant B.
 */
async function getNormalizedCacheKey(
  tenantId: string,
  userId: string,
  message: string,
  langPref: string,
  currentTab: string,
  userRole: string,
  workspaceContext?: SupportWorkspaceContext
): Promise<string> {
  const cleanMsg = message.trim().toLowerCase().replace(/\s+/g, ' ');
  const ctxHash = workspaceContext
    ? (await sha256Hex(JSON.stringify(workspaceContext))).slice(0, 16)
    : 'no-ctx';
  return `${tenantId}|${userId}|${ctxHash}|${langPref}|${userRole}|${currentTab}|${cleanMsg}`;
}

function hasLiveWorkspaceContext(rawContext: unknown): boolean {
  if (!rawContext || typeof rawContext !== 'object') return false;
  const c = rawContext as Record<string, unknown>;
  const hasNamedFields = Boolean(
    (typeof c.userName === 'string' && c.userName.trim() && c.userName.trim() !== 'User') ||
      (typeof c.branchName === 'string' && c.branchName.trim() && c.branchName.trim() !== 'All Branches') ||
      (Array.isArray(c.lowStockItemNames) && c.lowStockItemNames.length > 0) ||
      (Array.isArray(c.siteNames) && c.siteNames.length > 0) ||
      (Array.isArray(c.teamNames) && c.teamNames.length > 0) ||
      (Array.isArray(c.projectSectionNames) && c.projectSectionNames.length > 0)
  );
  const hasLiveCounts = Boolean(
    Number(c.activeItemsCount || 0) > 0 ||
      Number(c.lowStockItemsCount || 0) > 0 ||
      Number(c.activeSitesCount || 0) > 0 ||
      Number(c.activeTeamsCount || 0) > 0 ||
      Number(c.activeProjectsCount || 0) > 0 ||
      Number(c.activeProjectSectionsCount || 0) > 0 ||
      Number(c.pendingRequestsCount || 0) > 0
  );
  return hasNamedFields || hasLiveCounts;
}

function getCachedResponse(key: string): CacheEntry | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry;
}

function setCachedResponse(key: string, entry: CacheEntry): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, entry);
}

async function queryGeminiWithFallback(
  env: RuntimeEnv,
  userMessage: string,
  history: Array<{ role: 'user' | 'model'; text: string }>,
  context: SupportWorkspaceContext
): Promise<{ reply: string; suggestedTab?: string; modelUsed: string }> {
  const apiKey = String(env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const localAns = resolveSmartSystemSupportAnswer(userMessage, context);
    return { ...localAns, modelUsed: 'system-expert-kb' };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const recentHistory = Array.isArray(history) ? history.slice(-6) : [];
  const contextLine = `\n[Current Live User Context: User="${context.userName || 'User'}", Role="${context.userRole || 'Staff'}", ActiveScreen="${context.currentTab || 'dashboard'}", AssignedBranch="${context.branchName || 'All Branches'}", LanguagePreference="${context.language || 'en'}", ActiveItems=${context.activeItemsCount ?? 0}, LowStockItems=${context.lowStockItemsCount ?? 0}, ActiveBranches=${context.activeSitesCount ?? 0}, ActiveTeams=${context.activeTeamsCount ?? 0}, ActiveProjects=${context.activeProjectsCount ?? 0}, ActiveProjectSections=${context.activeProjectSectionsCount ?? 0}, PendingRequests=${context.pendingRequestsCount ?? 0}]`;

  const conversationTranscript = recentHistory
    .map((m) => `${m.role === 'user' ? 'User' : 'Support Agent'}: ${m.text}`)
    .join('\n');

  const fullPrompt = `${contextLine}\n${
    conversationTranscript ? `Recent Chat:\n${conversationTranscript}\n\n` : ''
  }User Question: ${userMessage}`;

  const primaryModel = activeAiCalls >= HIGH_LOAD_THRESHOLD ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
  const fallbackModel = primaryModel === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';
  const modelsToTry = [primaryModel, fallbackModel];

  activeAiCalls += 1;
  try {
    for (let i = 0; i < modelsToTry.length; i++) {
      const modelName = modelsToTry[i];
      try {
        const configObj: Record<string, unknown> = {
          systemInstruction: SYSTEM_KNOWLEDGE_PROMPT,
        };
        if (modelName === 'gemini-4-hydrogen') {
          configObj.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const response = await ai.models.generateContent({
          model: modelName,
          contents: fullPrompt,
          config: configObj,
        });

        const replyText = (response.text || '').trim();
        if (replyText) {
          return {
            reply: replyText,
            suggestedTab: detectSuggestedModule(`${userMessage} ${replyText}`),
            modelUsed: modelName,
          };
        }
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.warn(`[Chat System Support] Model ${modelName} attempt failed:`, errMsg);
        if (i < modelsToTry.length - 1) {
          await new Promise((r) => setTimeout(r, 200));
        }
      }
    }
  } finally {
    activeAiCalls = Math.max(0, activeAiCalls - 1);
  }

  const localAns = resolveSmartSystemSupportAnswer(userMessage, context);
  return { ...localAns, modelUsed: 'system-expert-kb' };
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Main Fetch API router for all /api/* endpoints.
 * Executed directly by Cloudflare Workers (`server/worker.ts`) and via Express bridge (`server/apiApp.ts`).
 */
export async function handleApiRequest(
  request: Request,
  env: RuntimeEnv = getNodeRuntimeEnv()
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  // Enforce CSRF / Origin check on all mutating endpoints (Audit H10)
  const csrfBlocked = await enforceMutatingCsrfPolicy(request, env, pathname);
  if (csrfBlocked) return csrfBlocked;

  // =========================================================================
  // 1. Health Check
  // =========================================================================
  if (method === 'GET' && pathname === '/api/health') {
    return jsonResponse(request, env, {
      status: 'ok',
      runtime: env.ASSETS ? 'cloudflare-worker' : 'node',
      activeAiCalls,
      cacheSize: responseCache.size,
      paymentsLkConfigured: isSecretKeyConfigured(env),
      paymentsLkMode: getConfiguredMode(env),
      timestamp: new Date().toISOString(),
    });
  }

  // =========================================================================
  // 2. Master Admin Auth Status, Claim (Disabled in Prod), & Verify (Audit C2/C3)
  // =========================================================================
  if (method === 'GET' && pathname === '/api/auth/master/status') {
    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      return jsonResponse(request, env, { configured: true, source: 'env' });
    }
    if (isProductionRuntime(env)) {
      return jsonResponse(request, env, { configured: false, source: 'unset', claimDisabled: true });
    }
    if (devClaimedMasterHash) {
      return jsonResponse(request, env, { configured: true, source: 'claimed' });
    }
    return jsonResponse(request, env, { configured: false, source: 'unset' });
  }

  if (method === 'POST' && pathname === '/api/auth/master/claim') {
    // Audit C3: Completely disable first-run claim endpoint in production
    if (isProductionRuntime(env)) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message:
            'Master Admin claim endpoint is disabled in production. Configure MASTER_ADMIN_PASSCODE as a runtime secret.',
        },
        403
      );
    }

    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || '').trim();
    if (envPasscode || devClaimedMasterHash) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: 'Master Admin passcode is already configured and locked.',
        },
        409
      );
    }

    const body = await parseJsonBody(request);
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (passcode.length < 8) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: 'Master Admin passcode must be at least 8 characters long.',
        },
        400
      );
    }

    devClaimedMasterHash = await hashPasswordPbkdf2(passcode);
    const token = await signSessionToken(env, {
      sub: 'usr-admin-1',
      scope: 'master',
      tenantId: 'tenant-apex-main',
      role: 'Super Admin Central',
      isMasterOwner: true,
    });
    const firebaseCustomToken = await mintFirebaseCustomToken(env, 'usr-admin-1', {
      tenantId: 'tenant-apex-main',
      role: 'Super Admin Central',
      isMasterOwner: true,
    }).catch(() => null);

    return jsonResponse(
      request,
      env,
      {
        success: true,
        token,
        ...(firebaseCustomToken ? { firebaseCustomToken } : {}),
        message: 'Master Admin security passcode claimed and PBKDF2-hashed in development memory.',
      },
      200,
      token ? { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, token) } : undefined
    );
  }

  if (method === 'POST' && pathname === '/api/auth/master/verify') {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: 'Too many failed authentication attempts. Please wait 15 minutes and try again.',
        },
        429
      );
    }

    const isProd = isProductionRuntime(env);
    const signingSecret = resolveSessionSigningSecret(env);
    const envPasscode = String(env.MASTER_ADMIN_PASSCODE || '').trim();

    // Audit C3: Fail fast with HTTP 500 in production if required secrets are missing
    if (isProd && !signingSecret) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: 'Server configuration error: SESSION_SIGNING_SECRET is not configured.',
        },
        500
      );
    }
    if (isProd && !envPasscode) {
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          message: 'Server configuration error: MASTER_ADMIN_PASSCODE is not configured.',
        },
        500
      );
    }

    const body = await parseJsonBody(request);
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';
    if (!passcode) {
      return jsonResponse(request, env, { valid: false, message: 'Passcode is required.' }, 400);
    }

    let isMatch = false;

    // 1. Check runtime secret MASTER_ADMIN_PASSCODE first (always authoritative when set)
    if (envPasscode) {
      isMatch = await verifyEnvPasscode(passcode, envPasscode);
    }

    // 2. If not matched via env passcode, check synced Master Admin custom password hash in RTDB (authenticated)
    if (!isMatch) {
      const syncedAdmin = await fetchSyncedMasterAdminRecord(env).catch(() => null);
      if (syncedAdmin?.password && syncedAdmin.password.trim()) {
        isMatch = await verifyPasswordHash(passcode, syncedAdmin.password);
      }
    }

    // 3. In non-production dev preview only, allow claimed dev hash if MASTER_ADMIN_PASSCODE wasn't set
    if (!isMatch && !isProd && devClaimedMasterHash) {
      isMatch = await verifyPasswordHash(passcode, devClaimedMasterHash);
    }

    if (!isMatch) {
      recordAuthFailure(ip);
      const needsSetup = !isProd && !envPasscode && !devClaimedMasterHash;
      return jsonResponse(
        request,
        env,
        {
          valid: false,
          needsSetup,
          message: needsSetup
            ? 'Master Admin passcode is not configured yet. Please set MASTER_ADMIN_PASSCODE or claim a development passcode.'
            : 'Invalid Master Admin credentials.',
        },
        401
      );
    }

    clearAuthFailures(ip);
    const token = await signSessionToken(env, {
      sub: 'usr-admin-1',
      scope: 'master',
      tenantId: 'tenant-apex-main',
      role: 'Super Admin Central',
      isMasterOwner: true,
    });
    if (!token) {
      return jsonResponse(
        request,
        env,
        { valid: false, message: 'Server configuration error: SESSION_SIGNING_SECRET is missing.' },
        500
      );
    }

    const firebaseCustomToken = await mintFirebaseCustomToken(env, 'usr-admin-1', {
      tenantId: 'tenant-apex-main',
      role: 'Super Admin Central',
      isMasterOwner: true,
    }).catch((err) => {
      console.warn('[Master Auth] Failed minting Firebase Custom Token:', err instanceof Error ? err.message : err);
      return null;
    });

    return jsonResponse(
      request,
      env,
      {
        valid: true,
        token,
        ...(firebaseCustomToken ? { firebaseCustomToken } : {}),
      },
      200,
      { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, token) }
    );
  }

  // =========================================================================
  // 3. Verified Workspace Session Minting (Audit C2 + C1 Custom Auth Token)
  // =========================================================================
  if (method === 'POST' && pathname === '/api/auth/workspace-session') {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        { error: 'Too many failed authentication attempts. Please wait 15 minutes and try again.' },
        429
      );
    }

    if (isProductionRuntime(env) && !resolveSessionSigningSecret(env)) {
      return jsonResponse(
        request,
        env,
        { error: 'Server configuration error: SESSION_SIGNING_SECRET is not configured.' },
        500
      );
    }

    const body = await parseJsonBody(request);
    const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
    const requestedWorkspaceSlug = typeof body?.workspaceSlug === 'string' ? body.workspaceSlug.trim().toLowerCase() : '';
    const requestedUserId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const requestedUsername = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password.trim() : '';
    const firebaseIdToken = typeof body?.firebaseIdToken === 'string' ? body.firebaseIdToken.trim() : '';

    // Never allow minting master usr-admin-1 through the workspace-session endpoint
    if (requestedUserId === 'usr-admin-1') {
      return jsonResponse(
        request,
        env,
        { error: 'Master administrator sessions must authenticate through /api/auth/master/verify.' },
        403
      );
    }

    // Require at least one real authentication proof: password, firebaseIdToken, or existing valid Bearer/Cookie session
    const existingBearer = extractBearerToken(request);
    const existingCookieToken = extractCookieValue(request, ASSET_SESSION_COOKIE_NAME);
    const existingSession =
      (existingBearer ? await verifySessionToken(env, existingBearer) : null) ||
      (existingCookieToken ? await verifySessionToken(env, existingCookieToken) : null);

    if (!password && !firebaseIdToken && !existingSession) {
      return jsonResponse(
        request,
        env,
        { error: 'Valid user credentials (password) or verified Firebase ID token is required.' },
        401
      );
    }

    // Verify Firebase ID Token if provided
    let verifiedFbToken = null as Awaited<ReturnType<typeof verifyFirebaseIdToken>>;
    if (firebaseIdToken) {
      verifiedFbToken = await verifyFirebaseIdToken(env, firebaseIdToken);
      if (!verifiedFbToken && !password && !existingSession) {
        recordAuthFailure(ip);
        return jsonResponse(request, env, { error: 'Invalid or expired Firebase ID token.' }, 401);
      }
    }

    // Resolve candidate tenant(s) using authenticated backend RTDB access
    const allTenants = await fetchAllTenantsFromRtdb(env);
    let candidateTenants: Tenant[] = [];

    if (requestedTenantId) {
      if (!TENANT_ID_REGEX.test(requestedTenantId)) {
        return jsonResponse(request, env, { error: 'Invalid tenantId format.' }, 400);
      }
      const match = allTenants.find((t) => t.id === requestedTenantId);
      candidateTenants = match
        ? [match]
        : [
            {
              id: requestedTenantId,
              companyName: requestedTenantId,
              slug: requestedTenantId,
              contactEmail: '',
              currencySymbol: '$',
              createdAt: '',
              ownerUserId: '',
              isActive: true,
              subscription: {
                plan: 'free_trial',
                status: 'trialing',
                trialStartedAt: '',
                trialEndsAt: '',
                monthlyPrice: 0,
                currency: 'USD',
              },
            },
          ];
    } else if (requestedWorkspaceSlug) {
      candidateTenants = allTenants.filter(
        (t) =>
          t.isActive !== false &&
          ((t.slug || '').trim().toLowerCase() === requestedWorkspaceSlug ||
            (t.id || '').trim().toLowerCase() === requestedWorkspaceSlug ||
            (t.companyName || '').trim().toLowerCase() === requestedWorkspaceSlug)
      );
      if (candidateTenants.length === 0) {
        return jsonResponse(
          request,
          env,
          { error: `Workspace "${requestedWorkspaceSlug}" not found.` },
          404
        );
      }
    } else if (existingSession?.tenantId) {
      const match = allTenants.find((t) => t.id === existingSession.tenantId);
      if (match) candidateTenants = [match];
    } else if (requestedUsername) {
      candidateTenants = allTenants.filter((t) => t.isActive !== false);
    }

    if (candidateTenants.length === 0) {
      return jsonResponse(request, env, { error: 'Valid tenantId or workspaceSlug is required.' }, 400);
    }

    const matchesUserIdentity = (u: User, tenant: Tenant): boolean => {
      if (!u || u.isDeleted) return false;
      if (u.id === 'usr-admin-1') return false;
      if (requestedUserId && u.id === requestedUserId) return true;
      if (requestedUsername) {
        const uName = (u.username || '').trim().toLowerCase();
        const uEmail = (u.email || '').trim().toLowerCase();
        const uFullName = (u.fullName || '').trim().toLowerCase();
        const ownerEmail =
          u.id === tenant.ownerUserId && tenant.contactEmail
            ? tenant.contactEmail.trim().toLowerCase()
            : '';
        if (
          uName === requestedUsername ||
          (uEmail && uEmail === requestedUsername) ||
          (uFullName && uFullName === requestedUsername) ||
          (ownerEmail && ownerEmail === requestedUsername)
        ) {
          return true;
        }
      }
      if (verifiedFbToken) {
        if (verifiedFbToken.email && verifiedFbToken.emailVerified === true) {
          const uName = (u.username || '').trim().toLowerCase();
          const uEmail = (u.email || '').trim().toLowerCase();
          const ownerEmail =
            u.id === tenant.ownerUserId && tenant.contactEmail
              ? tenant.contactEmail.trim().toLowerCase()
              : '';
          if (
            uEmail === verifiedFbToken.email ||
            uName === verifiedFbToken.email ||
            (ownerEmail && ownerEmail === verifiedFbToken.email)
          ) {
            return true;
          }
        }
        if (
          (!verifiedFbToken.tenantId || verifiedFbToken.tenantId === tenant.id) &&
          (verifiedFbToken.uid === `${tenant.id}__${u.id}` ||
            (verifiedFbToken.tenantId === tenant.id && verifiedFbToken.uid === u.id))
        ) {
          return true;
        }
      }
      if (existingSession && u.id === existingSession.sub) return true;
      return false;
    };

    const verifiedMatches: Array<{ tenant: Tenant; user: User }> = [];

    for (const tenant of candidateTenants) {
      if (tenant.isActive === false) continue;
      const tenantUsers = await fetchTenantUsersFromRtdb(env, tenant.id);
      for (const u of tenantUsers) {
        if (!matchesUserIdentity(u, tenant)) continue;
        // Confirm user belongs to this tenant
        if (u.tenantId && u.tenantId !== tenant.id) continue;

        let verified = false;

        // Proof 1: Password verified against stored salted hash (PBKDF2 or legacy $sha256$, NEVER plaintext)
        if (password && u.password) {
          verified = await verifyPasswordHash(password, u.password);
        }

        // Proof 2: Verified Firebase ID Token matching this user's VERIFIED email or tenant-scoped UID
        if (!verified && verifiedFbToken) {
          const uEmail = (u.email || (u.username?.includes('@') ? u.username : '')).trim().toLowerCase();
          const ownerEmail =
            u.id === tenant.ownerUserId && tenant.contactEmail
              ? tenant.contactEmail.trim().toLowerCase()
              : '';
          const hasVerifiedEmailMatch = Boolean(
            verifiedFbToken.email &&
              verifiedFbToken.emailVerified === true &&
              (verifiedFbToken.email === uEmail || (ownerEmail && verifiedFbToken.email === ownerEmail))
          );
          const hasScopedUidMatch = Boolean(
            (!verifiedFbToken.tenantId || verifiedFbToken.tenantId === tenant.id) &&
              (verifiedFbToken.uid === `${tenant.id}__${u.id}` ||
                (verifiedFbToken.tenantId === tenant.id && verifiedFbToken.uid === u.id))
          );
          if (hasVerifiedEmailMatch || hasScopedUidMatch) {
            verified = true;
          }
        }

        // Proof 3: Active, valid Bearer token refresh for the SAME user & tenant
        if (
          !verified &&
          existingSession &&
          existingSession.tenantId === tenant.id &&
          existingSession.sub === u.id
        ) {
          verified = true;
        }

        if (verified) {
          verifiedMatches.push({ tenant, user: u });
        }
      }
    }

    if (verifiedMatches.length === 0) {
      recordAuthFailure(ip);
      return jsonResponse(
        request,
        env,
        { error: 'Invalid workspace credentials or inactive user account.' },
        401
      );
    }

    if (verifiedMatches.length > 1) {
      return jsonResponse(
        request,
        env,
        {
          error: 'Multiple workspaces matched this account. Please specify your workspace code.',
          collisionCompanies: verifiedMatches.map((m) => ({
            id: m.tenant.id,
            name: m.tenant.companyName,
            slug: m.tenant.slug,
          })),
        },
        409
      );
    }

    const { tenant: matchedTenant, user: matchedUser } = verifiedMatches[0];
    clearAuthFailures(ip);

    const isMasterOwner = false;
    const token = await signSessionToken(env, {
      sub: matchedUser.id,
      scope: 'workspace',
      tenantId: matchedTenant.id,
      role: matchedUser.role,
      isMasterOwner,
    });
    if (!token) {
      return jsonResponse(
        request,
        env,
        { error: 'Server configuration error: SESSION_SIGNING_SECRET is not configured.' },
        500
      );
    }

    const firebaseUid = `${matchedTenant.id}__${matchedUser.id}`.slice(0, 128);
    const firebaseCustomToken = await mintFirebaseCustomToken(env, firebaseUid, {
      tenantId: matchedTenant.id,
      role: matchedUser.role || 'Staff',
      isMasterOwner,
    }).catch((err) => {
      console.warn(
        '[Workspace Session] Failed minting Firebase Custom Token:',
        err instanceof Error ? err.message : err
      );
      return null;
    });

    // Transparently upgrade legacy $sha256$ hash to PBKDF2 in RTDB if password was verified.
    // Uses ETag-guarded single-child update so concurrent user edits/additions are never overwritten.
    if (password && matchedUser.password && !isStrongPbkdf2Hash(matchedUser.password)) {
      hashPasswordPbkdf2(password)
        .then(async (upgradedHash) => {
          const usersPath = `tenantsData/${matchedTenant.id}/users`;
          for (let attempt = 0; attempt < 2; attempt++) {
            const listRes = await firebaseRtdbFetch<User[] | Record<string, User>>(env, usersPath, {
              timeoutMs: 4000,
            });
            if (!listRes.ok || !listRes.data) return;

            let targetKey: string | null = null;
            if (Array.isArray(listRes.data)) {
              const idx = listRes.data.findIndex((u) => u && u.id === matchedUser.id);
              if (idx >= 0) targetKey = String(idx);
            } else if (typeof listRes.data === 'object') {
              for (const [k, u] of Object.entries(listRes.data)) {
                if (u && u.id === matchedUser.id) {
                  targetKey = k;
                  break;
                }
              }
            }
            if (targetKey === null) return;

            const childPath = `${usersPath}/${encodeURIComponent(targetKey)}`;
            const liveChild = await firebaseRtdbFetch<User>(env, childPath, {
              timeoutMs: 4000,
              headers: { 'X-Firebase-ETag': 'true' },
            });
            if (!liveChild.ok || !liveChild.data || liveChild.data.id !== matchedUser.id || !liveChild.etag) {
              continue;
            }
            if (liveChild.data.password && isStrongPbkdf2Hash(liveChild.data.password)) {
              return;
            }
            const writeRes = await firebaseRtdbFetch(env, childPath, {
              method: 'PUT',
              body: {
                ...liveChild.data,
                password: upgradedHash,
                updatedAt: new Date().toISOString(),
              },
              headers: { 'If-Match': liveChild.etag },
              timeoutMs: 4000,
            });
            if (writeRes.ok) return;
            if (writeRes.status !== 412) return;
          }
        })
        .catch(() => undefined);
    }

    return jsonResponse(
      request,
      env,
      {
        token,
        ...(firebaseCustomToken ? { firebaseCustomToken } : {}),
        tenant: matchedTenant,
        user: sanitizePublicUser(matchedUser),
      },
      200,
      { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, token) }
    );
  }

  // =========================================================================
  // 4. Server-Authenticated Tenant Registration (supports locked-down RTDB rules)
  // =========================================================================
  if (method === 'POST' && pathname === '/api/auth/register-tenant') {
    const ip = getClientIp(request);
    if (!checkAuthRateLimit(ip)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'Too many registration attempts. Please try again later.' },
        429
      );
    }

    if (isProductionRuntime(env) && !resolveSessionSigningSecret(env)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'Server configuration error: SESSION_SIGNING_SECRET is not configured.' },
        500
      );
    }

    const body = await parseJsonBody(request);
    const tenant = body?.tenant as Tenant | undefined;
    const adminUser = body?.adminUser as User | undefined;
    const initialSite = body?.initialSite as Record<string, unknown> | undefined;
    const tenantConfig = body?.config as Record<string, unknown> | undefined;
    const initialAuditLog = body?.initialAuditLog as Record<string, unknown> | undefined;
    const initialTemplate = body?.initialTemplate as Record<string, unknown> | undefined;

    if (
      !tenant?.id ||
      !TENANT_ID_REGEX.test(tenant.id) ||
      tenant.id === 'tenant-apex-main' ||
      !tenant.companyName?.trim() ||
      !tenant.slug?.trim() ||
      !adminUser?.id ||
      !adminUser?.username?.trim() ||
      !adminUser?.password?.trim()
    ) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'Valid tenant, admin user, and password hash are required.' },
        400
      );
    }

    const industryValidation = validateIndustrySelection(
      tenant.industryType || '',
      tenant.industryLabel
    );
    if (!industryValidation.valid || !industryValidation.industryType || !industryValidation.industryLabel) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: industryValidation.error || 'Please select a valid business industry.',
        },
        400
      );
    }

    // Ensure stored password is ALWAYS stretched PBKDF2 (never plaintext)
    const strongPasswordHash = isStrongPbkdf2Hash(adminUser.password)
      ? adminUser.password
      : await hashPasswordPbkdf2(adminUser.password);
    const securedAdminUser: User = {
      ...adminUser,
      password: strongPasswordHash,
      tenantId: tenant.id,
      role: 'Super Admin Central',
      siteId: 'all',
      isDeleted: false,
    };

    // Prevent overwriting an existing tenant ID or duplicating an active workspace slug
    const normalizedSlug = tenant.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 100);
    if (!normalizedSlug) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'Valid workspace slug is required.' },
        400
      );
    }

    const { tenants: existingTenants, readOk } = await fetchAllTenantsFromRtdbWithStatus(env);
    if (!readOk && isProductionRuntime(env)) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message:
            'Workspace registry is temporarily unavailable. Please wait a moment and try signing up again.',
        },
        503
      );
    }
    if (existingTenants.some((t) => t.id === tenant.id)) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'This workspace ID already exists. Please retry signup.' },
        409
      );
    }
    if (
      existingTenants.some(
        (t) => t.isActive !== false && (t.slug || '').trim().toLowerCase() === normalizedSlug
      )
    ) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: `Workspace code "${normalizedSlug}" is already registered. Please choose a different company name.`,
        },
        409
      );
    }

    // Enforce server-authoritative trial subscription using configured platformPricing (default: 7-day free trial)
    let configuredTrialDays = 7;
    let configuredMonthlyPrice = 19.9;
    try {
      const pricingRes = await firebaseRtdbFetch<Record<string, unknown>>(
        env,
        'tenantsData/tenant-apex-main/platformPricing',
        { timeoutMs: 4000 }
      );
      const pricingData = pricingRes.ok ? pricingRes.data : null;
      if (pricingData && typeof pricingData === 'object') {
        const rawDays = Number(pricingData.trialDays);
        if (Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 90) {
          configuredTrialDays = Math.round(rawDays);
        }
        const rawPrice = Number(pricingData.monthlyPrice);
        if (Number.isFinite(rawPrice) && rawPrice > 0) {
          configuredMonthlyPrice = rawPrice;
        }
      }
    } catch {
      // Fall back to default 7-day free trial if platformPricing fetch fails
    }

    const nowDate = new Date();
    const trialEndsDate = new Date(
      nowDate.getTime() + configuredTrialDays * 24 * 60 * 60 * 1000
    );
    const sanitizedTenant: Tenant = {
      id: tenant.id,
      companyName: tenant.companyName.trim().slice(0, 190),
      slug: normalizedSlug,
      industryType: industryValidation.industryType,
      industryLabel: industryValidation.industryLabel.slice(0, 60),
      contactEmail: String(tenant.contactEmail || securedAdminUser.email || '').trim().slice(0, 160),
      ...(tenant.contactPhone ? { contactPhone: String(tenant.contactPhone).trim().slice(0, 40) } : {}),
      ...(tenant.country ? { country: String(tenant.country).trim().slice(0, 100) } : {}),
      currencySymbol: String(tenant.currencySymbol || '$').trim().slice(0, 12),
      createdAt: nowDate.toISOString(),
      ownerUserId: securedAdminUser.id,
      isActive: true,
      subscription: {
        plan: 'free_trial',
        status: 'trialing',
        trialStartedAt: nowDate.toISOString(),
        trialEndsAt: trialEndsDate.toISOString(),
        monthlyPrice: configuredMonthlyPrice,
        currency: 'USD',
        extraSiteSlots: 0,
      },
    };

    // Atomically reserve the new tenant ID (create-only via If-Match: null_etag) so concurrent
    // registrations can never overwrite an existing tenant, then commit all workspace collections
    // in ONE single atomic multi-path RTDB PATCH with rollback on failure (DB-07).
    const safeTenantKey = encodeURIComponent(sanitizedTenant.id);
    const reserveRes = await firebaseRtdbFetch(env, `saasTenants/${safeTenantKey}`, {
      method: 'PUT',
      body: sanitizedTenant,
      headers: { 'If-Match': 'null_etag' },
      timeoutMs: 5000,
    });
    if (reserveRes.status === 412) {
      return jsonResponse(
        request,
        env,
        { success: false, message: 'This workspace ID already exists. Please retry signup.' },
        409
      );
    }

    const provisionUpdates: Record<string, unknown> = {
      [`tenantsData/${sanitizedTenant.id}/users`]: [securedAdminUser],
      [`tenantsData/tenant-apex-main/tenants/${safeTenantKey}`]: sanitizedTenant,
    };
    if (tenantConfig) {
      provisionUpdates[`tenantsData/${sanitizedTenant.id}/config`] = {
        ...tenantConfig,
        industryType: sanitizedTenant.industryType,
        industryLabel: sanitizedTenant.industryLabel,
      };
    }
    if (initialSite) {
      provisionUpdates[`tenantsData/${sanitizedTenant.id}/sites`] = [initialSite];
    }
    if (initialAuditLog) {
      provisionUpdates[`tenantsData/${sanitizedTenant.id}/auditLogs`] = [initialAuditLog];
    }
    if (initialTemplate) {
      provisionUpdates[`tenantsData/${sanitizedTenant.id}/letterheadTemplates`] = [initialTemplate];
    }

    let patchRes: { ok: boolean; status: number } = { ok: false, status: 503 };
    if (reserveRes.ok) {
      patchRes = await firebaseRtdbFetch(env, '', {
        method: 'PATCH',
        body: provisionUpdates,
        timeoutMs: 6000,
      }).catch(() => ({ ok: false, status: 503 }));

      if (!patchRes.ok) {
        // Roll back the reserved saasTenants entry so no half-provisioned workspace remains
        await firebaseRtdbFetch(env, `saasTenants/${safeTenantKey}`, {
          method: 'DELETE',
          timeoutMs: 4000,
        }).catch(() => undefined);
      }
    }

    if (isProductionRuntime(env) && (!reserveRes.ok || !patchRes.ok)) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message:
            'Could not finish provisioning your cloud workspace right now. Please try again.',
        },
        503
      );
    }

    const token = await signSessionToken(env, {
      sub: securedAdminUser.id,
      scope: 'workspace',
      tenantId: tenant.id,
      role: 'Super Admin Central',
      isMasterOwner: false,
    });
    if (!token) {
      return jsonResponse(
        request,
        env,
        {
          success: false,
          message: 'Workspace was registered, but server session signing is not configured.',
        },
        500
      );
    }
    const firebaseUid = `${tenant.id}__${securedAdminUser.id}`.slice(0, 128);
    const firebaseCustomToken = await mintFirebaseCustomToken(env, firebaseUid, {
      tenantId: tenant.id,
      role: 'Super Admin Central',
      isMasterOwner: false,
    }).catch(() => null);

    return jsonResponse(
      request,
      env,
      {
        success: true,
        token,
        ...(firebaseCustomToken ? { firebaseCustomToken } : {}),
        tenantId: tenant.id,
      },
      200,
      { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, token) }
    );
  }

  // Clear HttpOnly asset session cookie on logout (DB-03)
  if (method === 'POST' && pathname === '/api/auth/logout') {
    return jsonResponse(
      request,
      env,
      { success: true },
      200,
      { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, '', 0) }
    );
  }

  // =========================================================================
  // 5. AI Support Chat (Audit H1: Tenant + User + WorkspaceContext Isolation)
  // =========================================================================
  if (method === 'POST' && pathname === '/api/support-chat') {
    const body = await parseJsonBody(request);
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }

      const message = body?.message;
      const history = Array.isArray(body?.history)
        ? (body.history as Array<{ role: 'user' | 'model'; text: string }>)
        : [];
      const context = (body?.context && typeof body.context === 'object'
        ? body.context
        : {}) as Record<string, unknown>;
      const clientId = typeof body?.clientId === 'string' ? body.clientId : 'anon';

      if (!message || typeof message !== 'string' || !message.trim()) {
        return jsonResponse(request, env, { error: 'Message is required.' }, 400);
      }

      const trimmedMessage = message.trim().slice(0, 1200);
      const ipOrClient = `${session.tenantId}:${session.sub}:${String(clientId || getClientIp(request))}`;
      const safeContext: SupportWorkspaceContext = {
        userName: typeof context.userName === 'string' ? context.userName : 'User',
        userRole: typeof context.userRole === 'string' ? context.userRole : 'Staff',
        currentTab: typeof context.currentTab === 'string' ? context.currentTab : 'dashboard',
        branchName: typeof context.branchName === 'string' ? context.branchName : 'All Branches',
        language: context.language === 'si' ? 'si' : 'en',
        activeItemsCount: Number(context.activeItemsCount || 0),
        lowStockItemsCount: Number(context.lowStockItemsCount || 0),
        lowStockItemNames: Array.isArray(context.lowStockItemNames)
          ? (context.lowStockItemNames as string[])
          : [],
        activeSitesCount: Number(context.activeSitesCount || 0),
        siteNames: Array.isArray(context.siteNames) ? (context.siteNames as string[]) : [],
        activeTeamsCount: Number(context.activeTeamsCount || 0),
        teamNames: Array.isArray(context.teamNames) ? (context.teamNames as string[]) : [],
        activeProjectsCount: Number(context.activeProjectsCount || 0),
        activeProjectSectionsCount: Number(context.activeProjectSectionsCount || 0),
        projectSectionNames: Array.isArray(context.projectSectionNames)
          ? (context.projectSectionNames as string[])
          : [],
        pendingRequestsCount: Number(context.pendingRequestsCount || 0),
      };

      if (!checkClientFairRate(ipOrClient)) {
        return jsonResponse(
          request,
          env,
          {
            reply:
              safeContext.language === 'si'
                ? 'ඔබ ඉතා වේගයෙන් පණිවිඩ යවමින් සිටී. කරුණාකර තත්පර කිහිපයක් රැඳී නැවත උත්සාහ කරන්න.'
                : 'You are sending messages too quickly. Please wait a few seconds and try again.',
            modelUsed: 'rate-guard',
          },
          429
        );
      }

      const hasWorkspaceCtx = hasLiveWorkspaceContext(body?.context);
      const cacheKey = await getNormalizedCacheKey(
        session.tenantId,
        session.sub,
        trimmedMessage,
        safeContext.language || 'en',
        String(safeContext.currentTab || ''),
        String(safeContext.userRole || ''),
        safeContext
      );

      // Audit H1: Bypass shared response cache completely whenever live workspaceContext is present
      if (!hasWorkspaceCtx && history.length <= 2) {
        const cached = getCachedResponse(cacheKey);
        if (cached) {
          return jsonResponse(request, env, {
            reply: cached.reply,
            suggestedTab: cached.suggestedTab,
            modelUsed: `${cached.modelUsed} (cached)`,
            cached: true,
          });
        }
      }

      let pendingPromise = inFlightRequests.get(cacheKey);
      if (!pendingPromise) {
        pendingPromise = queryGeminiWithFallback(env, trimmedMessage, history, safeContext).finally(() => {
          inFlightRequests.delete(cacheKey);
        });
        inFlightRequests.set(cacheKey, pendingPromise);
      }

      const result = await pendingPromise;

      if (!hasWorkspaceCtx) {
        setCachedResponse(cacheKey, {
          reply: result.reply,
          suggestedTab: result.suggestedTab,
          modelUsed: result.modelUsed,
          timestamp: Date.now(),
        });
      }

      return jsonResponse(request, env, result);
    } catch (error: unknown) {
      console.error('[Chat System Support Route Error]:', error);
      const rawCtx = (body?.context && typeof body.context === 'object' ? body.context : {}) as Record<
        string,
        unknown
      >;
      const fallbackCtx: SupportWorkspaceContext = {
        language: rawCtx.language === 'si' ? 'si' : 'en',
        userRole: typeof rawCtx.userRole === 'string' ? rawCtx.userRole : undefined,
        currentTab: typeof rawCtx.currentTab === 'string' ? rawCtx.currentTab : undefined,
        branchName: typeof rawCtx.branchName === 'string' ? rawCtx.branchName : undefined,
      };
      const fallback = resolveSmartSystemSupportAnswer(String(body?.message || ''), fallbackCtx);
      return jsonResponse(request, env, { ...fallback, modelUsed: 'system-expert-kb' });
    }
  }

  // =========================================================================
  // 6. Payments.lk Gateway Status, Webhook & Subscription Routes
  // =========================================================================
  if (method === 'GET' && pathname === '/api/payments/status') {
    try {
      const fx = await getLiveMultiCurrencyRates(env);
      return jsonResponse(request, env, {
        configured: isSecretKeyConfigured(env),
        webhookConfigured: isWebhookSecretConfigured(env),
        mode: getConfiguredMode(env),
        usdToLkrRate: fx.usdToLkrRate,
        fxRates: fx.rates,
        fxUpdatedAt: fx.updatedAt,
        isLiveFxRate: fx.isLive,
      });
    } catch {
      return jsonResponse(request, env, {
        configured: isSecretKeyConfigured(env),
        webhookConfigured: isWebhookSecretConfigured(env),
        mode: getConfiguredMode(env),
        usdToLkrRate: 300.0,
        fxRates: {
          USD: 1,
          LKR: 300.0,
          EUR: 0.92,
          GBP: 0.79,
          AUD: 1.53,
          SGD: 1.34,
        },
        fxUpdatedAt: new Date().toISOString(),
        isLiveFxRate: false,
      });
    }
  }

  if (method === 'POST' && pathname === '/api/payments/webhook') {
    try {
      const signatureHeader = request.headers.get('payments-signature') || undefined;
      const rawPayload = await request.text();
      const result = await processPaymentsLkWebhook(rawPayload, signatureHeader, env);
      return jsonResponse(request, env, result, 200);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      console.warn('[Payments.lk Webhook Error]:', formatted.code, formatted.message);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  if (method === 'POST' && pathname === '/api/payments/create-subscription') {
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }
      if (!canManageTenantBilling(session)) {
        return jsonResponse(
          request,
          env,
          { error: 'Only workspace Super Admins can manage subscriptions and billing.' },
          403
        );
      }

      const body = await parseJsonBody(request);
      const billingCycle = body?.billingCycle === 'monthly' ? 'monthly' : 'annual';
      const selectedCurrency = normalizeServerPaymentCurrency(body?.selectedCurrency);
      const extraSiteSlots =
        typeof body?.extraSiteSlots === 'number' && !Number.isNaN(body.extraSiteSlots)
          ? Math.min(500, Math.max(0, Math.round(body.extraSiteSlots)))
          : undefined;
      const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
      const targetTenantId =
        session.scope === 'master' && requestedTenantId ? requestedTenantId : session.tenantId;

      const result = await createRecurringSubscriptionForTenant(
        {
          tenantId: targetTenantId,
          billingCycle,
          extraSiteSlots,
          selectedCurrency,
          baseReturnUrl: resolveTrustedAppOrigin(request, env),
          fallbackCustomerEmail: typeof body?.customerEmail === 'string' ? body.customerEmail : undefined,
          fallbackCustomerName: typeof body?.customerName === 'string' ? body.customerName : undefined,
        },
        env
      );

      return jsonResponse(request, env, result);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  if (method === 'POST' && pathname === '/api/payments/verify-subscription') {
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }

      const body = await parseJsonBody(request);
      const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
      const targetTenantId =
        session.scope === 'master' && requestedTenantId ? requestedTenantId : session.tenantId;
      const subscriptionId =
        typeof body?.subscriptionId === 'string' ? body.subscriptionId.trim() : undefined;

      const result = await verifyAndSyncTenantSubscription(
        {
          tenantId: targetTenantId,
          subscriptionId,
        },
        env
      );

      return jsonResponse(request, env, result);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  if (method === 'POST' && pathname === '/api/payments/billing-portal') {
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }
      if (!canManageTenantBilling(session)) {
        return jsonResponse(
          request,
          env,
          { error: 'Only workspace Super Admins can access the Billing Portal.' },
          403
        );
      }

      const body = await parseJsonBody(request);
      const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
      const targetTenantId =
        session.scope === 'master' && requestedTenantId ? requestedTenantId : session.tenantId;

      const result = await createBillingPortalForTenant(
        {
          tenantId: targetTenantId,
          returnUrl: `${resolveTrustedAppOrigin(request, env)}/?payments_lk=portal_return`,
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  if (method === 'POST' && pathname === '/api/payments/auto-renew') {
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }
      if (!canManageTenantBilling(session)) {
        return jsonResponse(
          request,
          env,
          { error: 'Only workspace Super Admins can update subscription auto-renewal.' },
          403
        );
      }

      const body = await parseJsonBody(request);
      const action = body?.action === 'resume' ? 'resume' : 'cancel';
      const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
      const targetTenantId =
        session.scope === 'master' && requestedTenantId ? requestedTenantId : session.tenantId;

      const result = await updateAutoRenewForTenant(
        {
          tenantId: targetTenantId,
          action,
        },
        env
      );
      return jsonResponse(request, env, result);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  if (method === 'POST' && pathname === '/api/payments/submit-bank-transfer') {
    try {
      const session = await resolveAuthenticatedWorkspaceCaller(request, env);
      if (!session) {
        return jsonResponse(request, env, { error: 'Authentication session required.' }, 401);
      }
      if (!canManageTenantBilling(session)) {
        return jsonResponse(
          request,
          env,
          { error: 'Only workspace Super Admins can submit bank transfer payment slips.' },
          403
        );
      }

      const body = await parseJsonBody(request);
      const referenceNo = typeof body?.referenceNo === 'string' ? body.referenceNo.trim() : '';
      if (referenceNo.length < 3 || referenceNo.length > 120) {
        return jsonResponse(
          request,
          env,
          { error: 'Please enter a valid bank transfer reference number (3 to 120 characters).' },
          400
        );
      }

      const billingCycle = body?.billingCycle === 'monthly' ? 'monthly' : 'annual';
      const selectedCurrency = normalizeServerPaymentCurrency(body?.selectedCurrency);
      const extraSiteSlotsRequested =
        typeof body?.extraSiteSlotsRequested === 'number' && !Number.isNaN(body.extraSiteSlotsRequested)
          ? Math.min(500, Math.max(0, Math.round(body.extraSiteSlotsRequested)))
          : undefined;
      const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';
      const targetTenantId =
        session.scope === 'master' && requestedTenantId ? requestedTenantId : session.tenantId;

      const result = await submitBankTransferForTenant(
        {
          tenantId: targetTenantId,
          referenceNo,
          billingCycle,
          extraSiteSlotsRequested,
          selectedCurrency,
          notes: typeof body?.notes === 'string' ? body.notes : undefined,
          slipName: typeof body?.slipName === 'string' ? body.slipName : undefined,
        },
        env
      );

      return jsonResponse(request, env, result);
    } catch (err: unknown) {
      const formatted = formatPaymentsLkApiError(err);
      return jsonResponse(request, env, { error: formatted.message, code: formatted.code }, formatted.status);
    }
  }

  // =========================================================================
  // 7. Cloudflare R2 Asset Upload, Delete & Public Fallback Serve Routes
  // =========================================================================
  if (method === 'POST' && pathname === '/api/assets/upload') {
    return handleR2AssetUpload(request, env);
  }

  if (method === 'POST' && pathname === '/api/assets/delete') {
    return handleR2AssetDelete(request, env);
  }

  if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/api/assets/file/')) {
    return handleR2AssetServe(request, env, pathname);
  }

  // =========================================================================
  // 8. Landing Page Testimonials & Master Admin Review Queue
  // =========================================================================
  if (method === 'GET' && pathname === '/api/testimonials') {
    return handleGetPublicTestimonials(request, env);
  }

  if (method === 'POST' && pathname === '/api/testimonials') {
    return handleSubmitPublicTestimonial(request, env);
  }

  if (method === 'GET' && pathname === '/api/testimonials/admin') {
    return handleAdminGetTestimonials(request, env);
  }

  if (method === 'POST' && pathname === '/api/testimonials/admin') {
    return handleAdminCreateTestimonial(request, env);
  }

  if (method === 'PATCH' && pathname === '/api/testimonials/admin') {
    return handleAdminUpdateTestimonial(request, env);
  }

  if (method === 'DELETE' && pathname === '/api/testimonials/admin') {
    return handleAdminDeleteTestimonial(request, env);
  }

  if (method === 'GET' && pathname === '/api/tenants/admin') {
    return handleAdminGetTenants(request, env);
  }

  if (method === 'GET' && pathname === '/api/tenants/current') {
    return handleGetCurrentTenant(request, env);
  }

  return jsonResponse(request, env, { error: `API route not found: ${method} ${pathname}` }, 404);
}

// =========================================================================
// Cloudflare R2 Asset Storage Helpers (Strict MIME, Magic-Byte & Auth Guard)
// =========================================================================
const ALLOWED_ASSET_CATEGORIES = new Set(['logo', 'item', 'letterhead', 'signature', 'qr']);
const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};
const EXT_TO_SAFE_MIME: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
};
const MAX_R2_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB strict cap
const SAFE_R2_ASSET_KEY_REGEX =
  /^(tenants\/tenant-[a-zA-Z0-9_-]{1,100}|master)\/(logo|item|letterhead|signature|qr)\/[0-9]{10,16}-[a-f0-9]{8,32}\.(webp|png|jpg)$/;

// Dev-only in-memory store used ONLY in local non-production Node preview when Cloudflare R2 binding is absent
const devInMemoryR2Store = new Map<string, { bytes: Uint8Array; contentType: string; etag: string }>();

function detectImageMagicMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

function resolveR2PublicBaseUrl(env: RuntimeEnv): string {
  const configured = String(env.R2_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:') {
        return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
      }
    } catch {
      // fall through to default custom domain
    }
  }
  return 'https://assets.apexstox.com';
}

function base64PayloadToBytes(b64: string): Uint8Array | null {
  try {
    const clean = b64.includes(';base64,') ? b64.slice(b64.indexOf(';base64,') + 8) : b64;
    const stripped = clean.replace(/\s+/g, '');
    if (!stripped) return null;
    const binary = atob(stripped);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

interface VerifiedUploadCaller {
  uid: string;
  tenantId?: string;
  isMasterOwner: boolean;
}

async function verifyAssetUploadCaller(
  request: Request,
  env: RuntimeEnv,
  formMasterPasscode?: string
): Promise<VerifiedUploadCaller | null> {
  // 1. Check Authorization: Bearer <Firebase ID Token OR ApexStox HMAC Session Token>
  const bearer = extractBearerToken(request);
  if (bearer) {
    // Try Firebase ID token first (standard 3-part RS256 JWT)
    if (bearer.split('.').length === 3) {
      const fbToken = await verifyFirebaseIdToken(env, bearer);
      if (fbToken) {
        return {
          uid: fbToken.uid,
          tenantId: fbToken.tenantId,
          isMasterOwner: Boolean(fbToken.isMasterOwner),
        };
      }
    }
    // Also accept verified server-signed ApexStox HMAC Bearer session token (2-part token)
    const session = await verifySessionToken(env, bearer);
    if (session) {
      return {
        uid: session.sub,
        tenantId: session.tenantId,
        isMasterOwner: Boolean(session.isMasterOwner || session.scope === 'master'),
      };
    }
  }

  // 2. Check optional MASTER_ADMIN_PASSCODE header/field for Master Admin uploads (e.g. QR setup)
  const suppliedPasscode = (
    request.headers.get('x-master-passcode') ||
    formMasterPasscode ||
    ''
  ).trim();
  const envPasscode = String(env.MASTER_ADMIN_PASSCODE || '').trim();
  if (suppliedPasscode && envPasscode) {
    const ok = await verifyEnvPasscode(suppliedPasscode, envPasscode);
    if (ok) {
      return {
        uid: 'master-admin',
        tenantId: 'tenant-apex-main',
        isMasterOwner: true,
      };
    }
  } else if (suppliedPasscode && !isProductionRuntime(env) && devClaimedMasterHash) {
    const ok = await verifyPasswordHash(suppliedPasscode, devClaimedMasterHash);
    if (ok) {
      return {
        uid: 'master-admin',
        tenantId: 'tenant-apex-main',
        isMasterOwner: true,
      };
    }
  }

  // 3. Also accept verified HttpOnly apex_asset_session cookie for authenticated browser sessions
  const cookieToken = extractCookieValue(request, ASSET_SESSION_COOKIE_NAME);
  if (cookieToken) {
    const cookieSession = await verifySessionToken(env, cookieToken);
    if (cookieSession) {
      return {
        uid: cookieSession.sub,
        tenantId: cookieSession.tenantId,
        isMasterOwner: Boolean(cookieSession.isMasterOwner || cookieSession.scope === 'master'),
      };
    }
  }

  return null;
}

async function handleR2AssetUpload(request: Request, env: RuntimeEnv): Promise<Response> {
  try {
    const contentLengthHeader = Number(request.headers.get('content-length') || 0);
    if (contentLengthHeader > 3.5 * 1024 * 1024) {
      return jsonResponse(
        request,
        env,
        { error: 'Upload payload exceeds the strict 2 MB file size limit.' },
        400
      );
    }

    const contentTypeHeader = (request.headers.get('content-type') || '').toLowerCase();
    let fileBytes: Uint8Array | null = null;
    let declaredMime = '';
    let rawTenantId = '';
    let rawCategory = '';
    let formMasterPasscode = '';

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      const fileEntry = formData.get('file');
      rawTenantId = String(formData.get('tenantId') || '').trim();
      rawCategory = String(formData.get('category') || '').trim().toLowerCase();
      formMasterPasscode = String(formData.get('masterPasscode') || '').trim();

      if (fileEntry && typeof fileEntry !== 'string' && typeof fileEntry.arrayBuffer === 'function') {
        const ab = await fileEntry.arrayBuffer();
        fileBytes = new Uint8Array(ab);
        declaredMime = String(fileEntry.type || '').trim().toLowerCase();
      }
    } else if (contentTypeHeader.includes('application/json')) {
      const body = await parseJsonBody(request);
      rawTenantId = String(body?.tenantId || '').trim();
      rawCategory = String(body?.category || '').trim().toLowerCase();
      formMasterPasscode = String(body?.masterPasscode || '').trim();
      declaredMime = String(body?.mimeType || body?.contentType || '').trim().toLowerCase();

      const dataUrlOrB64 = String(body?.dataUrl || body?.fileBase64 || body?.file || '').trim();
      if (dataUrlOrB64) {
        if (!declaredMime && dataUrlOrB64.startsWith('data:')) {
          const semi = dataUrlOrB64.indexOf(';');
          if (semi > 5) {
            declaredMime = dataUrlOrB64.slice(5, semi).trim().toLowerCase();
          }
        }
        fileBytes = base64PayloadToBytes(dataUrlOrB64);
      }
    } else if (ALLOWED_IMAGE_MIME_TO_EXT[contentTypeHeader.split(';')[0].trim()]) {
      const ab = await request.arrayBuffer();
      fileBytes = new Uint8Array(ab);
      declaredMime = contentTypeHeader.split(';')[0].trim();
      rawTenantId = String(request.headers.get('x-tenant-id') || '').trim();
      rawCategory = String(request.headers.get('x-asset-category') || '').trim().toLowerCase();
    } else {
      return jsonResponse(
        request,
        env,
        { error: 'Unsupported upload payload. Send multipart/form-data, JSON, or image binary.' },
        400
      );
    }

    // 1. Verify authentication
    const caller = await verifyAssetUploadCaller(request, env, formMasterPasscode);
    if (!caller) {
      return jsonResponse(
        request,
        env,
        { error: 'Authentication required to upload assets.' },
        401
      );
    }

    // 2. Validate category
    if (!ALLOWED_ASSET_CATEGORIES.has(rawCategory)) {
      return jsonResponse(
        request,
        env,
        { error: 'Invalid asset category. Allowed: logo, item, letterhead, signature, qr.' },
        400
      );
    }

    // 3. Validate tenant scope / authorization
    const isMasterAsset = rawCategory === 'qr' || rawTenantId === 'master';
    if (isMasterAsset) {
      if (!caller.isMasterOwner) {
        return jsonResponse(
          request,
          env,
          { error: 'Master Admin authorization is required for platform assets.' },
          403
        );
      }
    } else {
      const effectiveTenantId = rawTenantId || caller.tenantId || '';
      if (!TENANT_ID_REGEX.test(effectiveTenantId)) {
        return jsonResponse(request, env, { error: 'Valid tenantId is required.' }, 400);
      }
      if (!caller.isMasterOwner) {
        const sanitizedCallerTenantId = String(caller.tenantId || '').trim();
        if (!sanitizedCallerTenantId || !TENANT_ID_REGEX.test(sanitizedCallerTenantId)) {
          return jsonResponse(
            request,
            env,
            { error: 'Access denied: authenticated workspace tenant claim is required to upload assets.' },
            403
          );
        }
        if (sanitizedCallerTenantId !== effectiveTenantId) {
          return jsonResponse(
            request,
            env,
            { error: 'Access denied: cannot upload assets to another workspace tenant.' },
            403
          );
        }
      }
      rawTenantId = effectiveTenantId;
    }

    // 4. Validate file presence, size, MIME, and magic bytes
    if (!fileBytes || fileBytes.byteLength === 0) {
      return jsonResponse(request, env, { error: 'No image file data provided.' }, 400);
    }
    if (fileBytes.byteLength > MAX_R2_UPLOAD_BYTES) {
      return jsonResponse(
        request,
        env,
        { error: 'File exceeds the strict 2 MB upload size limit.' },
        400
      );
    }

    const detectedMime = detectImageMagicMime(fileBytes);
    if (!detectedMime || !ALLOWED_IMAGE_MIME_TO_EXT[detectedMime]) {
      return jsonResponse(
        request,
        env,
        { error: 'Invalid image format. Only valid WebP, PNG, and JPEG images are permitted.' },
        400
      );
    }
    if (declaredMime && declaredMime !== 'image/jpg' && declaredMime !== detectedMime && !ALLOWED_IMAGE_MIME_TO_EXT[declaredMime]) {
      return jsonResponse(
        request,
        env,
        { error: 'Unsupported MIME type. Allowed: image/webp, image/png, image/jpeg.' },
        400
      );
    }

    const finalMime = detectedMime;
    const ext = ALLOWED_IMAGE_MIME_TO_EXT[finalMime];
    const randBytes = new Uint8Array(12);
    globalThis.crypto.getRandomValues(randBytes);
    const randomId = bytesToHex(randBytes);

    const sanitizedTenantId = rawTenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    const key = isMasterAsset
      ? `master/${rawCategory}/${Date.now()}-${randomId}.${ext}`
      : `tenants/${sanitizedTenantId}/${rawCategory}/${Date.now()}-${randomId}.${ext}`;

    // 5. Persist to Cloudflare R2 bucket (or local dev fallback in non-production preview)
    const isPrivateTenantCategory = !isMasterAsset && rawCategory === 'signature';
    const refreshedAssetToken = await signSessionToken(env, {
      sub: caller.uid,
      scope: caller.isMasterOwner ? 'master' : 'workspace',
      tenantId: isMasterAsset ? 'tenant-apex-main' : sanitizedTenantId,
      isMasterOwner: caller.isMasterOwner,
    }).catch(() => null);
    const assetCookieHeaders = refreshedAssetToken
      ? { 'Set-Cookie': buildAssetSessionCookieHeader(request, env, refreshedAssetToken) }
      : undefined;

    if (env.ASSETS_BUCKET) {
      await env.ASSETS_BUCKET.put(key, fileBytes, {
        httpMetadata: {
          contentType: finalMime,
          cacheControl: isPrivateTenantCategory
            ? 'private, max-age=3600'
            : 'public, max-age=31536000, immutable',
        },
        customMetadata: {
          tenantId: isMasterAsset ? 'master' : sanitizedTenantId,
          category: rawCategory,
          uploadedBy: caller.uid.slice(0, 64),
        },
      });

      const publicBase = resolveR2PublicBaseUrl(env);
      const authenticatedServeUrl = `/api/assets/file/${key}`;
      return jsonResponse(
        request,
        env,
        {
          // Private tenant digital signatures are always served via the authenticated tenant-checked endpoint (DB-03)
          url: isPrivateTenantCategory ? authenticatedServeUrl : `${publicBase}/${key}`,
          fallbackUrl: authenticatedServeUrl,
          key,
          contentType: finalMime,
          sizeBytes: fileBytes.byteLength,
        },
        200,
        assetCookieHeaders
      );
    }

    if (!isProductionRuntime(env)) {
      // Bounded dev-only preview store so local Node dev works before deploying to Cloudflare Workers
      if (devInMemoryR2Store.size >= 250) {
        const oldestKey = devInMemoryR2Store.keys().next().value;
        if (oldestKey) devInMemoryR2Store.delete(oldestKey);
      }
      devInMemoryR2Store.set(key, {
        bytes: fileBytes,
        contentType: finalMime,
        etag: `"dev-${randomId}"`,
      });
      const devUrl = `/api/assets/file/${key}`;
      return jsonResponse(
        request,
        env,
        {
          url: devUrl,
          fallbackUrl: devUrl,
          key,
          contentType: finalMime,
          sizeBytes: fileBytes.byteLength,
          storageMode: 'dev-memory-fallback',
        },
        200,
        assetCookieHeaders
      );
    }

    return jsonResponse(
      request,
      env,
      { error: 'Cloudflare R2 ASSETS_BUCKET binding is not configured.' },
      503
    );
  } catch (err) {
    console.error('[R2 Asset Upload Error]:', err);
    return jsonResponse(request, env, { error: 'Asset upload failed. Please try again.' }, 500);
  }
}

async function handleR2AssetServe(
  request: Request,
  env: RuntimeEnv,
  pathname: string
): Promise<Response> {
  const rawKey = pathname.slice('/api/assets/file/'.length);
  let decodedKey = '';
  try {
    decodedKey = decodeURIComponent(rawKey);
  } catch {
    return new Response('Invalid asset key.', { status: 400 });
  }

  if (!SAFE_R2_ASSET_KEY_REGEX.test(decodedKey)) {
    return new Response('Invalid asset key.', { status: 400 });
  }

  // Enforce authentication & tenant isolation for all tenant-scoped R2 assets (DB-03).
  // Master platform assets (e.g. master/qr/* payment QR codes) remain accessible to app clients.
  const tenantKeyMatch = decodedKey.match(/^tenants\/(tenant-[a-zA-Z0-9_-]{1,100})\//);
  const isTenantAsset = Boolean(tenantKeyMatch);
  if (tenantKeyMatch) {
    const keyTenantId = tenantKeyMatch[1];
    let caller: VerifiedUploadCaller | null = await verifyAssetUploadCaller(request, env);
    if (!caller) {
      const cookieToken = extractCookieValue(request, ASSET_SESSION_COOKIE_NAME);
      if (cookieToken) {
        const cookieSession = await verifySessionToken(env, cookieToken);
        if (cookieSession) {
          caller = {
            uid: cookieSession.sub,
            tenantId: cookieSession.tenantId,
            isMasterOwner: Boolean(cookieSession.isMasterOwner || cookieSession.scope === 'master'),
          };
        }
      }
    }
    if (!caller) {
      return new Response('Authentication required to access workspace assets.', {
        status: 401,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    }
    if (!caller.isMasterOwner && String(caller.tenantId || '').trim() !== keyTenantId) {
      return new Response('Access denied: cannot access assets belonging to another workspace tenant.', {
        status: 403,
        headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    }
  }

  const extMatch = decodedKey.match(/\.(webp|png|jpg)$/);
  const fallbackMime = extMatch ? EXT_TO_SAFE_MIME[extMatch[1]] : 'application/octet-stream';

  const buildPublicImageHeaders = (contentType: string, etag?: string): Headers => {
    const safeContentType = ALLOWED_IMAGE_MIME_TO_EXT[contentType] ? contentType : fallbackMime;
    const headers = new Headers();
    headers.set('Content-Type', safeContentType);
    headers.set(
      'Cache-Control',
      isTenantAsset ? 'private, max-age=3600' : 'public, max-age=31536000, immutable'
    );
    if (isTenantAsset) {
      headers.set('Vary', 'Cookie, Authorization');
    }
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    if (etag) {
      headers.set('ETag', etag);
    }
    return headers;
  };

  if (env.ASSETS_BUCKET) {
    const obj = await env.ASSETS_BUCKET.get(decodedKey);
    if (!obj) {
      return new Response('Asset not found.', { status: 404 });
    }
    const headers = buildPublicImageHeaders(
      obj.httpMetadata?.contentType || fallbackMime,
      obj.httpEtag || obj.etag
    );
    if (request.method.toUpperCase() === 'HEAD') {
      headers.set('Content-Length', String(obj.size));
      return new Response(null, { status: 200, headers });
    }
    return new Response(obj.body, { status: 200, headers });
  }

  if (!isProductionRuntime(env)) {
    const devObj = devInMemoryR2Store.get(decodedKey);
    if (devObj) {
      const headers = buildPublicImageHeaders(devObj.contentType, devObj.etag);
      if (request.method.toUpperCase() === 'HEAD') {
        headers.set('Content-Length', String(devObj.bytes.byteLength));
        return new Response(null, { status: 200, headers });
      }
      return new Response(devObj.bytes as BodyInit, { status: 200, headers });
    }

    // In local/preview dev mode without an R2 binding, proxy validated R2 keys server-side
    // from the configured public R2 host so same-origin PDF export never hits browser CORS blocks.
    const publicBase = resolveR2PublicBaseUrl(env);
    if (publicBase && /^https:\/\//i.test(publicBase)) {
      try {
        const upstreamUrl = `${publicBase.replace(/\/+$/, '')}/${decodedKey}`;
        const upstreamRes = await fetch(upstreamUrl, {
          method: request.method.toUpperCase() === 'HEAD' ? 'HEAD' : 'GET',
        });
        if (upstreamRes.ok) {
          const contentType =
            (upstreamRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() ||
            fallbackMime;
          const headers = buildPublicImageHeaders(
            contentType,
            upstreamRes.headers.get('etag') || undefined
          );
          if (request.method.toUpperCase() === 'HEAD') {
            const len = upstreamRes.headers.get('content-length');
            if (len) headers.set('Content-Length', len);
            return new Response(null, { status: 200, headers });
          }
          const bytes = new Uint8Array(await upstreamRes.arrayBuffer());
          return new Response(bytes as BodyInit, { status: 200, headers });
        }
      } catch (proxyErr) {
        console.warn('[R2 Asset Dev Proxy] Upstream fetch failed:', proxyErr);
      }
    }

    return new Response('Asset not found.', { status: 404 });
  }

  return new Response('Asset storage unavailable.', { status: 503 });
}

function extractR2AssetKeyFromUrl(
  rawUrl: string,
  env: RuntimeEnv,
  requestOrigin?: string
): { status: 'skip' } | { status: 'invalid'; reason: string } | { status: 'ok'; key: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || /^data:/i.test(trimmed)) {
    return { status: 'skip' };
  }

  let rawKeyCandidate: string | null = null;

  // 1. Support relative `/api/assets/file/<key>`
  if (trimmed.startsWith('/api/assets/file/')) {
    rawKeyCandidate = trimmed.slice('/api/assets/file/'.length).split(/[?#]/)[0];
  } else {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { status: 'skip' };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { status: 'skip' };
    }

    const publicBase = resolveR2PublicBaseUrl(env);
    let configuredPublicHost = '';
    let configuredPublicPathPrefix = '';
    try {
      const pubUrl = new URL(publicBase);
      configuredPublicHost = pubUrl.host.toLowerCase();
      configuredPublicPathPrefix = pubUrl.pathname.replace(/\/+$/, '');
    } catch {
      configuredPublicHost = 'assets.apexstox.com';
    }

    const hostLower = parsed.host.toLowerCase();
    const isSameOrigin = Boolean(requestOrigin && parsed.origin.toLowerCase() === requestOrigin.toLowerCase());

    if (
      parsed.pathname.startsWith('/api/assets/file/') &&
      (isSameOrigin || hostLower === 'assets.apexstox.com' || (configuredPublicHost && hostLower === configuredPublicHost))
    ) {
      rawKeyCandidate = parsed.pathname.slice('/api/assets/file/'.length);
    } else if (hostLower === 'assets.apexstox.com') {
      rawKeyCandidate = parsed.pathname.replace(/^\/+/, '');
    } else if (configuredPublicHost && hostLower === configuredPublicHost) {
      let rel = parsed.pathname;
      if (configuredPublicPathPrefix && rel.startsWith(configuredPublicPathPrefix)) {
        rel = rel.slice(configuredPublicPathPrefix.length);
      }
      rawKeyCandidate = rel.replace(/^\/+/, '');
    } else {
      // Not an ApexStox R2 asset URL (e.g. external image link) — safely skip
      return { status: 'skip' };
    }
  }

  if (!rawKeyCandidate) {
    return { status: 'invalid', reason: 'Missing R2 object key.' };
  }

  // Reject path traversal & control characters before and after URI decoding
  if (
    rawKeyCandidate.includes('..') ||
    rawKeyCandidate.includes('\\') ||
    rawKeyCandidate.includes('\0') ||
    rawKeyCandidate.startsWith('/')
  ) {
    return { status: 'invalid', reason: 'Invalid R2 object key path.' };
  }

  let decodedKey = '';
  try {
    decodedKey = decodeURIComponent(rawKeyCandidate);
  } catch {
    return { status: 'invalid', reason: 'Malformed R2 object key encoding.' };
  }

  if (
    decodedKey.includes('..') ||
    decodedKey.includes('\\') ||
    decodedKey.includes('\0') ||
    decodedKey.startsWith('/') ||
    !SAFE_R2_ASSET_KEY_REGEX.test(decodedKey)
  ) {
    return { status: 'invalid', reason: 'Invalid R2 object key format.' };
  }

  return { status: 'ok', key: decodedKey };
}

async function handleR2AssetDelete(request: Request, env: RuntimeEnv): Promise<Response> {
  try {
    const body = await parseJsonBody(request);
    const formMasterPasscode = typeof body?.masterPasscode === 'string' ? body.masterPasscode.trim() : '';

    // 1. Authenticate caller using the exact same verification as POST /api/assets/upload
    const caller = await verifyAssetUploadCaller(request, env, formMasterPasscode);
    if (!caller) {
      return jsonResponse(
        request,
        env,
        { error: 'Authentication required to delete assets.' },
        401
      );
    }

    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    const requestedTenantId = typeof body?.tenantId === 'string' ? body.tenantId.trim() : '';

    // 2. Extract and validate R2 object key from URL
    let requestOrigin = '';
    try {
      requestOrigin = new URL(request.url).origin;
    } catch {
      requestOrigin = '';
    }
    const extracted = extractR2AssetKeyFromUrl(rawUrl, env, requestOrigin);
    if (extracted.status === 'skip') {
      return jsonResponse(request, env, { deleted: false, skipped: true }, 200);
    }
    if (extracted.status === 'invalid') {
      return jsonResponse(request, env, { error: extracted.reason }, 400);
    }

    const { key } = extracted;

    // 3. Enforce strict tenant isolation & prefix authorization
    if (key.startsWith('master/')) {
      if (!caller.isMasterOwner) {
        return jsonResponse(
          request,
          env,
          { error: 'Access denied: Master Admin authorization is required to delete platform assets.' },
          403
        );
      }
    } else if (key.startsWith('tenants/')) {
      const parts = key.split('/');
      const keyTenantId = parts[1] || '';
      if (!TENANT_ID_REGEX.test(keyTenantId)) {
        return jsonResponse(request, env, { error: 'Invalid tenant prefix in asset key.' }, 400);
      }

      if (!caller.isMasterOwner) {
        const sanitizedCallerTenantId = String(caller.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '');
        if (!sanitizedCallerTenantId || !key.startsWith(`tenants/${sanitizedCallerTenantId}/`)) {
          return jsonResponse(
            request,
            env,
            { error: 'Access denied: cannot delete assets outside your workspace tenant.' },
            403
          );
        }
        if (requestedTenantId && requestedTenantId !== sanitizedCallerTenantId) {
          return jsonResponse(
            request,
            env,
            { error: 'Access denied: tenantId mismatch.' },
            403
          );
        }
      } else if (requestedTenantId && requestedTenantId !== 'master') {
        const sanitizedReqTenantId = requestedTenantId.replace(/[^a-zA-Z0-9_-]/g, '');
        if (!TENANT_ID_REGEX.test(sanitizedReqTenantId) || keyTenantId !== sanitizedReqTenantId) {
          return jsonResponse(
            request,
            env,
            { error: 'Access denied: requested tenantId does not match asset key prefix.' },
            403
          );
        }
      }
    } else {
      return jsonResponse(
        request,
        env,
        { error: 'Access denied: asset key is outside permitted storage prefixes.' },
        403
      );
    }

    // 4. Perform R2 object deletion (or dev in-memory store cleanup in non-production preview)
    if (env.ASSETS_BUCKET) {
      if (typeof env.ASSETS_BUCKET.delete === 'function') {
        await env.ASSETS_BUCKET.delete(key);
      }
      return jsonResponse(request, env, { deleted: true, key }, 200);
    }

    if (!isProductionRuntime(env)) {
      devInMemoryR2Store.delete(key);
      return jsonResponse(
        request,
        env,
        { deleted: true, key, storageMode: 'dev-memory-fallback' },
        200
      );
    }

    return jsonResponse(
      request,
      env,
      { error: 'Cloudflare R2 ASSETS_BUCKET binding is not configured.' },
      503
    );
  } catch (err) {
    console.error('[R2 Asset Delete Error]:', err);
    return jsonResponse(request, env, { error: 'Asset deletion failed.' }, 500);
  }
}

// =========================================================================
// Landing Page Testimonials & Master Admin Review Moderation Handlers
// =========================================================================
const devTestimonialsStore = new Map<string, LandingTestimonial>();
const devDeletedTestimonialIds = new Set<string>();
const testimonialSubmitRateMap = new Map<string, { count: number; windowStart: number }>();

function checkTestimonialSubmitRate(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const rec = testimonialSubmitRateMap.get(ip);
  if (!rec || now - rec.windowStart > windowMs) {
    testimonialSubmitRateMap.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (rec.count >= 6) return false;
  rec.count += 1;
  return true;
}

function sanitizePublicTestimonial(t: LandingTestimonial): Omit<LandingTestimonial, 'submittedByEmail' | 'submittedByTenantId'> {
  const { submittedByEmail: _email, submittedByTenantId: _tid, ...publicSafe } = t;
  return publicSafe;
}

function sortTestimonialsList(list: LandingTestimonial[]): LandingTestimonial[] {
  const statusWeight: Record<TestimonialStatus, number> = {
    pending: 0,
    approved: 1,
    rejected: 2,
  };
  return [...list].sort((a, b) => {
    if (a.status !== b.status) {
      return statusWeight[a.status] - statusWeight[b.status];
    }
    if (a.status === 'approved' && Boolean(a.featured) !== Boolean(b.featured)) {
      return a.featured ? -1 : 1;
    }
    const aTime = new Date(a.reviewedAt || a.submittedAt || 0).getTime() || 0;
    const bTime = new Date(b.reviewedAt || b.submittedAt || 0).getTime() || 0;
    return bTime - aTime;
  });
}

async function fetchMergedTestimonials(env: RuntimeEnv): Promise<LandingTestimonial[]> {
  const [rtdbRes, deletedRes, pricingRes] = await Promise.all([
    firebaseRtdbFetch<Record<string, LandingTestimonial> | LandingTestimonial[]>(
      env,
      'saasTestimonials',
      { timeoutMs: 4000 }
    ).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch<Record<string, unknown>>(env, 'saasDeletedTestimonials', {
      timeoutMs: 3500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch<LandingTestimonial[] | Record<string, LandingTestimonial>>(
      env,
      'tenantsData/tenant-apex-main/platformPricing/landingTestimonials',
      { timeoutMs: 3500 }
    ).catch(() => ({ ok: false, status: 0, data: null })),
  ]);

  const deletedIds = new Set<string>(devDeletedTestimonialIds);
  if (deletedRes.ok && deletedRes.data && typeof deletedRes.data === 'object') {
    for (const [id, val] of Object.entries(deletedRes.data)) {
      if (val) deletedIds.add(id);
    }
  }

  const byId = new Map<string, LandingTestimonial>();

  // 1. Seed starter testimonials unless explicitly deleted by Master Admin
  for (const seed of DEFAULT_LANDING_TESTIMONIALS) {
    if (!deletedIds.has(seed.id)) {
      byId.set(seed.id, seed);
    }
  }

  // 2. Merge legacy/mirrored platformPricing.landingTestimonials
  if (pricingRes.ok && pricingRes.data) {
    const normalizedPricing = normalizeLandingTestimonials(normalizeRtdbList<LandingTestimonial>(pricingRes.data));
    for (const item of normalizedPricing) {
      if (!deletedIds.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  // 3. Authoritative RTDB saasTestimonials node overrides starter seeds & mirror
  if (rtdbRes.ok && rtdbRes.data) {
    const normalizedRtdb = normalizeLandingTestimonials(normalizeRtdbList<LandingTestimonial>(rtdbRes.data));
    for (const item of normalizedRtdb) {
      if (!deletedIds.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  // 4. Non-production in-memory overlay (when Firebase service account isn't set locally)
  if (!isProductionRuntime(env)) {
    for (const [id, item] of devTestimonialsStore.entries()) {
      if (!deletedIds.has(id)) {
        byId.set(id, item);
      }
    }
  }

  return sortTestimonialsList(Array.from(byId.values()));
}

async function persistSingleTestimonial(
  env: RuntimeEnv,
  record: LandingTestimonial
): Promise<{ persistedToRtdb: boolean }> {
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!isProductionRuntime(env)) {
    devDeletedTestimonialIds.delete(safeId);
    devTestimonialsStore.set(safeId, record);
  }
  const rtdbWrite = await firebaseRtdbFetch(env, `saasTestimonials/${safeId}`, {
    method: 'PUT',
    body: record,
    timeoutMs: 4500,
  }).catch(() => ({ ok: false, status: 0, data: null }));

  return { persistedToRtdb: Boolean(rtdbWrite.ok) };
}

async function deleteSingleTestimonial(
  env: RuntimeEnv,
  id: string
): Promise<{ persistedToRtdb: boolean }> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!isProductionRuntime(env)) {
    devTestimonialsStore.delete(safeId);
    devDeletedTestimonialIds.add(safeId);
  }
  const [delRes, tombRes] = await Promise.all([
    firebaseRtdbFetch(env, `saasTestimonials/${safeId}`, {
      method: 'DELETE',
      timeoutMs: 4500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
    firebaseRtdbFetch(env, `saasDeletedTestimonials/${safeId}`, {
      method: 'PUT',
      body: Date.now(),
      timeoutMs: 4500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
  ]);
  return { persistedToRtdb: Boolean(delRes.ok || tombRes.ok) };
}

function validateTestimonialInput(
  body: Record<string, unknown> | null,
  options?: { allowStatus?: boolean }
): {
  valid: boolean;
  error?: string;
  fields?: {
    authorName: string;
    roleTitle: string;
    companyName: string;
    industry: string;
    location?: string;
    rating: number;
    quote: string;
    submittedByEmail?: string;
    submittedByTenantId?: string;
    status?: TestimonialStatus;
    featured?: boolean;
  };
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid JSON request payload.' };
  }
  const authorName = typeof body.authorName === 'string' ? body.authorName.trim() : '';
  const roleTitle = typeof body.roleTitle === 'string' ? body.roleTitle.trim() : '';
  const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : '';
  const industry = typeof body.industry === 'string' ? body.industry.trim() : '';
  const location = typeof body.location === 'string' ? body.location.trim() : '';
  const quote = typeof body.quote === 'string' ? body.quote.trim() : '';
  const rawEmail = typeof body.submittedByEmail === 'string' ? body.submittedByEmail.trim().toLowerCase() : '';
  const rawTenantId = typeof body.submittedByTenantId === 'string' ? body.submittedByTenantId.trim() : '';
  const rawRating = Number(body.rating);
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5;

  if (authorName.length < 2 || authorName.length > 80) {
    return { valid: false, error: 'Full Name must be between 2 and 80 characters.' };
  }
  if (roleTitle.length < 2 || roleTitle.length > 80) {
    return { valid: false, error: 'Role / Designation must be between 2 and 80 characters.' };
  }
  if (companyName.length < 2 || companyName.length > 100) {
    return { valid: false, error: 'Company Name must be between 2 and 100 characters.' };
  }
  if (industry.length < 2 || industry.length > 60) {
    return { valid: false, error: 'Please select a valid industry.' };
  }
  if (location.length > 60) {
    return { valid: false, error: 'Location must be 60 characters or fewer.' };
  }
  if (quote.length < 15 || quote.length > 600) {
    return { valid: false, error: 'Your review must be between 15 and 600 characters.' };
  }
  if (rawEmail && (rawEmail.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))) {
    return { valid: false, error: 'Please enter a valid work email address or leave it blank.' };
  }

  let status: TestimonialStatus | undefined;
  if (options?.allowStatus && typeof body.status === 'string') {
    if (body.status === 'approved' || body.status === 'rejected' || body.status === 'pending') {
      status = body.status;
    }
  }

  return {
    valid: true,
    fields: {
      authorName,
      roleTitle,
      companyName,
      industry,
      ...(location ? { location } : {}),
      rating,
      quote,
      ...(rawEmail ? { submittedByEmail: rawEmail } : {}),
      ...(rawTenantId && TENANT_ID_REGEX.test(rawTenantId) ? { submittedByTenantId: rawTenantId } : {}),
      ...(status ? { status } : {}),
      ...(typeof body.featured === 'boolean' ? { featured: body.featured } : {}),
    },
  };
}

async function handleGetPublicTestimonials(request: Request, env: RuntimeEnv): Promise<Response> {
  try {
    const all = await fetchMergedTestimonials(env);
    const approved = all
      .filter((t) => t.status === 'approved')
      .map(sanitizePublicTestimonial);
    return jsonResponse(request, env, {
      testimonials: approved,
      totalApproved: approved.length,
    });
  } catch (err) {
    console.error('[Testimonials Public GET Error]:', err);
    return jsonResponse(request, env, {
      testimonials: DEFAULT_LANDING_TESTIMONIALS.map(sanitizePublicTestimonial),
      totalApproved: DEFAULT_LANDING_TESTIMONIALS.length,
    });
  }
}

async function handleSubmitPublicTestimonial(request: Request, env: RuntimeEnv): Promise<Response> {
  const clientIp = getClientIp(request);
  if (!checkTestimonialSubmitRate(clientIp)) {
    return jsonResponse(
      request,
      env,
      { error: 'Too many review submissions from this network. Please try again in 15 minutes.' },
      429
    );
  }

  const body = await parseJsonBody(request);
  const validated = validateTestimonialInput(body, { allowStatus: false });
  if (!validated.valid || !validated.fields) {
    return jsonResponse(request, env, { error: validated.error || 'Invalid testimonial input.' }, 400);
  }

  const id = `tst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: LandingTestimonial = {
    id,
    authorName: validated.fields.authorName,
    roleTitle: validated.fields.roleTitle,
    companyName: validated.fields.companyName,
    industry: validated.fields.industry,
    ...(validated.fields.location ? { location: validated.fields.location } : {}),
    rating: validated.fields.rating,
    quote: validated.fields.quote,
    status: 'pending', // Server-authoritative: always requires Master Admin approval before appearing publicly
    featured: false,
    isDefaultSeed: false,
    ...(validated.fields.submittedByEmail ? { submittedByEmail: validated.fields.submittedByEmail } : {}),
    ...(validated.fields.submittedByTenantId ? { submittedByTenantId: validated.fields.submittedByTenantId } : {}),
    submittedAt: new Date().toISOString(),
  };

  await persistSingleTestimonial(env, record);

  return jsonResponse(
    request,
    env,
    {
      success: true,
      testimonial: sanitizePublicTestimonial(record),
      message:
        'Thank you! Your testimonial has been submitted for Master Admin review and will appear on the landing page once approved.',
    },
    201
  );
}

async function handleAdminGetTestimonials(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await verifyAssetUploadCaller(request, env);
  if (!caller || !caller.isMasterOwner) {
    return jsonResponse(
      request,
      env,
      { error: 'Master Admin authorization is required to review testimonials.' },
      403
    );
  }

  const all = await fetchMergedTestimonials(env);
  const pendingCount = all.filter((t) => t.status === 'pending').length;
  const approvedCount = all.filter((t) => t.status === 'approved').length;
  const rejectedCount = all.filter((t) => t.status === 'rejected').length;

  return jsonResponse(request, env, {
    testimonials: all,
    counts: {
      total: all.length,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
    },
  });
}

async function handleAdminGetTenants(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await verifyAssetUploadCaller(request, env);
  if (!caller || !caller.isMasterOwner) {
    return jsonResponse(
      request,
      env,
      { error: 'Master Admin authorization is required to list tenant workspaces.' },
      403
    );
  }

  const [{ tenants, readOk }, deletedRes] = await Promise.all([
    fetchAllTenantsFromRtdbWithStatus(env),
    firebaseRtdbFetch<Record<string, number>>(env, 'saasDeletedTenants', {
      timeoutMs: 3500,
    }).catch(() => ({ ok: false, status: 0, data: null })),
  ]);

  const deletedTenants =
    deletedRes.ok && deletedRes.data && typeof deletedRes.data === 'object'
      ? deletedRes.data
      : {};

  return jsonResponse(request, env, {
    tenants,
    deletedTenants,
    cloudConnected: readOk,
  });
}

async function handleGetCurrentTenant(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await resolveAuthenticatedWorkspaceCaller(request, env);
  if (!caller || !caller.tenantId) {
    return jsonResponse(
      request,
      env,
      { error: 'Authentication session required.' },
      401
    );
  }

  const { tenants, readOk } = await fetchAllTenantsFromRtdbWithStatus(env);
  if (!readOk) {
    return jsonResponse(request, env, {
      tenant: null,
      cloudConnected: false,
    });
  }

  const matched = tenants.find((t) => t.id === caller.tenantId) || null;
  return jsonResponse(request, env, {
    tenant: matched,
    cloudConnected: true,
  });
}

async function handleAdminCreateTestimonial(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await verifyAssetUploadCaller(request, env);
  if (!caller || !caller.isMasterOwner) {
    return jsonResponse(
      request,
      env,
      { error: 'Master Admin authorization is required.' },
      403
    );
  }

  const body = await parseJsonBody(request);
  const validated = validateTestimonialInput(body, { allowStatus: true });
  if (!validated.valid || !validated.fields) {
    return jsonResponse(request, env, { error: validated.error || 'Invalid testimonial fields.' }, 400);
  }

  const nowIso = new Date().toISOString();
  const targetStatus: TestimonialStatus = validated.fields.status || 'approved';
  const record: LandingTestimonial = {
    id: `tst-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    authorName: validated.fields.authorName,
    roleTitle: validated.fields.roleTitle,
    companyName: validated.fields.companyName,
    industry: validated.fields.industry,
    ...(validated.fields.location ? { location: validated.fields.location } : {}),
    rating: validated.fields.rating,
    quote: validated.fields.quote,
    status: targetStatus,
    featured: Boolean(validated.fields.featured),
    isDefaultSeed: false,
    ...(validated.fields.submittedByEmail ? { submittedByEmail: validated.fields.submittedByEmail } : {}),
    submittedAt: nowIso,
    ...(targetStatus !== 'pending' ? { reviewedAt: nowIso, reviewedBy: 'Master Admin' } : {}),
  };

  await persistSingleTestimonial(env, record);

  return jsonResponse(request, env, { success: true, testimonial: record }, 201);
}

async function handleAdminUpdateTestimonial(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await verifyAssetUploadCaller(request, env);
  if (!caller || !caller.isMasterOwner) {
    return jsonResponse(
      request,
      env,
      { error: 'Master Admin authorization is required.' },
      403
    );
  }

  const body = await parseJsonBody(request);
  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  if (!id || !/^[a-zA-Z0-9_-]{3,100}$/.test(id)) {
    return jsonResponse(request, env, { error: 'Valid testimonial id is required.' }, 400);
  }

  const all = await fetchMergedTestimonials(env);
  const existing = all.find((t) => t.id === id);
  if (!existing) {
    return jsonResponse(request, env, { error: 'Testimonial not found.' }, 404);
  }

  const nowIso = new Date().toISOString();
  const nextStatus: TestimonialStatus =
    body?.status === 'approved' || body?.status === 'rejected' || body?.status === 'pending'
      ? body.status
      : existing.status;

  const updated: LandingTestimonial = {
    ...existing,
    authorName:
      typeof body?.authorName === 'string' && body.authorName.trim().length >= 2
        ? body.authorName.trim().slice(0, 80)
        : existing.authorName,
    roleTitle:
      typeof body?.roleTitle === 'string' && body.roleTitle.trim().length >= 2
        ? body.roleTitle.trim().slice(0, 80)
        : existing.roleTitle,
    companyName:
      typeof body?.companyName === 'string' && body.companyName.trim().length >= 2
        ? body.companyName.trim().slice(0, 100)
        : existing.companyName,
    industry:
      typeof body?.industry === 'string' && body.industry.trim().length >= 2
        ? body.industry.trim().slice(0, 60)
        : existing.industry,
    location:
      typeof body?.location === 'string'
        ? body.location.trim().slice(0, 60) || undefined
        : existing.location,
    rating:
      body?.rating !== undefined && Number.isFinite(Number(body.rating))
        ? Math.min(5, Math.max(1, Math.round(Number(body.rating))))
        : existing.rating,
    quote:
      typeof body?.quote === 'string' && body.quote.trim().length >= 15
        ? body.quote.trim().slice(0, 600)
        : existing.quote,
    status: nextStatus,
    featured: typeof body?.featured === 'boolean' ? body.featured : existing.featured,
    reviewedAt: nextStatus !== existing.status ? nowIso : existing.reviewedAt || nowIso,
    reviewedBy: 'Master Admin',
  };

  await persistSingleTestimonial(env, updated);

  return jsonResponse(request, env, { success: true, testimonial: updated }, 200);
}

async function handleAdminDeleteTestimonial(request: Request, env: RuntimeEnv): Promise<Response> {
  const caller = await verifyAssetUploadCaller(request, env);
  if (!caller || !caller.isMasterOwner) {
    return jsonResponse(
      request,
      env,
      { error: 'Master Admin authorization is required.' },
      403
    );
  }

  const body = await parseJsonBody(request);
  const url = new URL(request.url);
  const id = (typeof body?.id === 'string' ? body.id : url.searchParams.get('id') || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{3,100}$/.test(id)) {
    return jsonResponse(request, env, { error: 'Valid testimonial id is required.' }, 400);
  }

  await deleteSingleTestimonial(env, id);

  return jsonResponse(request, env, { success: true, deletedId: id }, 200);
}

