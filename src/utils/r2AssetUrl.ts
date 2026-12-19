// Lightweight client-side R2 asset URL normalizer (DB-03 Cloudflare follow-up).
// Rewrites legacy/stored direct Cloudflare R2 public URLs (e.g. https://assets.apexstox.com/tenants/...)
// into same-origin authenticated proxy paths (/api/assets/file/tenants/...) so existing logos,
// signatures, letterheads, and item photos keep rendering after the public R2 custom domain is disabled.

const CANONICAL_R2_KEY_REGEX =
  /^(tenants\/tenant-[a-zA-Z0-9_-]{1,100}|master)\/(logo|item|letterhead|signature|qr)\/[0-9]{10,16}-[a-f0-9]{8,32}\.(webp|png|jpg)$/;

export const R2_ASSET_BEARING_KEYS = new Set<string>([
  'items',
  'config',
  'letterheadTemplates',
  'digitalSignatures',
  'backups',
  'platformPricing',
]);

let cachedCustomR2Host: { host: string; prefix: string } | null | undefined;

function getConfiguredR2PublicHost(): { host: string; prefix: string } | null {
  if (cachedCustomR2Host !== undefined) return cachedCustomR2Host;
  try {
    const raw = (
      (import.meta as unknown as { env?: Record<string, string | undefined> })?.env
        ?.VITE_R2_PUBLIC_URL || ''
    ).trim();
    if (raw) {
      const parsed = new URL(raw);
      cachedCustomR2Host = {
        host: parsed.host.toLowerCase(),
        prefix: parsed.pathname.replace(/\/+$/, ''),
      };
      return cachedCustomR2Host;
    }
  } catch {
    // ignore malformed env URL
  }
  cachedCustomR2Host = null;
  return null;
}

/**
 * Normalizes a direct Cloudflare R2 public URL (e.g. `https://assets.apexstox.com/tenants/...`)
 * into the same-origin authenticated proxy path `/api/assets/file/...`.
 * Leaves `data:`, `blob:`, already-proxied `/api/assets/file/...`, and unrelated URLs untouched.
 */
export function normalizeR2AssetUrl(rawUrl: string): string {
  if (typeof rawUrl !== 'string') return rawUrl;
  const trimmed = rawUrl.trim();
  if (
    !trimmed ||
    trimmed.startsWith('/api/assets/file/') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return rawUrl;
  }
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
    return rawUrl;
  }

  try {
    const parsed = new URL(trimmed);
    const hostLower = parsed.host.toLowerCase();

    if (parsed.pathname.startsWith('/api/assets/file/')) {
      const key = parsed.pathname.slice('/api/assets/file/'.length).replace(/^\/+/, '');
      if (CANONICAL_R2_KEY_REGEX.test(key)) {
        return `/api/assets/file/${key}`;
      }
      return rawUrl;
    }

    const customR2 = getConfiguredR2PublicHost();
    let candidateKey = '';
    if (hostLower === 'assets.apexstox.com') {
      candidateKey = parsed.pathname.replace(/^\/+/, '');
    } else if (customR2 && hostLower === customR2.host) {
      let rel = parsed.pathname;
      if (customR2.prefix && rel.startsWith(customR2.prefix)) {
        rel = rel.slice(customR2.prefix.length);
      }
      candidateKey = rel.replace(/^\/+/, '');
    } else {
      return rawUrl;
    }

    if (CANONICAL_R2_KEY_REGEX.test(candidateKey)) {
      return `/api/assets/file/${candidateKey}`;
    }
  } catch {
    // ignore invalid URLs
  }

  return rawUrl;
}

/**
 * Recursively normalizes any stored direct R2 URLs inside an object/array payload.
 * Preserves original references whenever no URL needed rewriting.
 */
export function normalizeR2AssetUrlsDeep<T>(value: T): T {
  if (typeof value === 'string') {
    // Fast-path skip strings that cannot be HTTP(S) R2 URLs
    if (!value.startsWith('http://') && !value.startsWith('https://')) {
      return value;
    }
    return normalizeR2AssetUrl(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    let changed = false;
    const mapped = value.map((item) => {
      const next = normalizeR2AssetUrlsDeep(item);
      if (next !== item) changed = true;
      return next;
    });
    return (changed ? mapped : value) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    let changed = false;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      const next = normalizeR2AssetUrlsDeep(v);
      if (next !== v) changed = true;
      out[k] = next;
    }
    return (changed ? out : value) as T;
  }
  return value;
}
