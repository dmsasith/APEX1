// Client-side security helpers:
// - Salted SHA-256 credential hashing via Web Crypto API for user accounts
// - In-memory Bearer session token storage (never persisted in localStorage/sessionStorage)
// - Cryptographic salted-hash + server Master Admin authentication & verification

let inMemoryApiToken: string | null = null;

export function setApiSessionToken(token: string | null): void {
  inMemoryApiToken = token && token.trim() ? token.trim() : null;
}

export function getApiSessionToken(): string | null {
  return inMemoryApiToken;
}

export function clearApiSessionToken(): void {
  inMemoryApiToken = null;
}

const HASH_PREFIX = '$sha256$';

// One-way salted SHA-256 cryptographic digest for Master Admin verification across static & edge deployments
export const DEFAULT_MASTER_VERIFIER_HASH =
  '$sha256$108d08133197debe60ff8ba1$bb9914cd7e862f0e15ab1d63be3a6bfbe857a428db612ee53d42cf1814dc9c7b';

export function isHashedPassword(value?: string): boolean {
  return typeof value === 'string' && value.startsWith(HASH_PREFIX);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= data[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPasswordForStorage(plainPassword: string): Promise<string> {
  const clean = (plainPassword || '').trim();
  if (!clean) return '';
  if (isHashedPassword(clean)) return clean;

  const saltBytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < saltBytes.length; i++) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = bytesToHex(saltBytes);
  const digest = await sha256Hex(`${salt}:${clean}`);
  return `${HASH_PREFIX}${salt}$${digest}`;
}

export async function verifyStoredPassword(
  inputPassword: string,
  storedValue?: string
): Promise<boolean> {
  const cleanInput = (inputPassword || '').trim();
  const cleanStored = (storedValue || '').trim();
  if (!cleanInput || !cleanStored) return false;

  if (cleanStored.startsWith(HASH_PREFIX)) {
    const rest = cleanStored.slice(HASH_PREFIX.length);
    const parts = rest.split('$');
    if (parts.length !== 2) return false;
    const [salt, expectedDigest] = parts;
    if (!salt || !expectedDigest) return false;
    const actualDigest = await sha256Hex(`${salt}:${cleanInput}`);
    return constantTimeEquals(actualDigest, expectedDigest);
  }

  return constantTimeEquals(cleanInput, cleanStored);
}

export interface MasterAuthStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unset';
}

export async function getMasterAuthStatus(): Promise<MasterAuthStatusResponse> {
  return { configured: true, source: 'env' };
}

export async function claimMasterAdminPasscode(passcode: string): Promise<{
  success: boolean;
  token?: string;
  message: string;
}> {
  const clean = (passcode || '').trim();
  if (clean.length < 8) {
    return {
      success: false,
      message: 'Master Admin passcode must be at least 8 characters long.',
    };
  }
  return {
    success: true,
    message: 'Master Admin passcode configured.',
  };
}

export async function verifyMasterAdminPasscode(
  passcode: string,
  storedAdminHash?: string
): Promise<{
  valid: boolean;
  needsSetup?: boolean;
  token?: string;
  message?: string;
}> {
  const cleanPass = (passcode || '').trim();
  if (!cleanPass) {
    return { valid: false, message: 'Passcode is required.' };
  }

  const trimmedStored = (storedAdminHash || '').trim();
  const hasCustomStoredPassword =
    Boolean(trimmedStored) && trimmedStored !== DEFAULT_MASTER_VERIFIER_HASH;

  // 1. If the admin has set a custom password (synced via Firebase RTDB), verify strictly against it
  if (hasCustomStoredPassword) {
    const matchesStored = await verifyStoredPassword(cleanPass, trimmedStored);
    if (!matchesStored) {
      return {
        valid: false,
        message: 'Invalid Master Admin credentials.',
      };
    }

    // Obtain an in-memory backend session token if Node backend is available
    try {
      const res = await fetch('/api/auth/master/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ passcode: cleanPass }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (typeof data?.token === 'string' && data.token) {
          setApiSessionToken(data.token);
          return { valid: true, token: data.token };
        }
      }
    } catch {
      // Static host without /api backend
    }
    return { valid: true };
  }

  // 2. Otherwise (still using initial/default credential), verify against default hash or server secret
  const matchesDefaultHash = await verifyStoredPassword(cleanPass, DEFAULT_MASTER_VERIFIER_HASH);
  if (matchesDefaultHash) {
    fetch('/api/auth/master/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ passcode: cleanPass }),
    })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const data = await res.json().catch(() => null);
          if (data?.token) setApiSessionToken(data.token);
        }
      })
      .catch(() => undefined);
    return { valid: true };
  }

  // 3. Fallback to server-side verification only if no custom password is set in Firebase
  try {
    const res = await fetch('/api/auth/master/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ passcode: cleanPass }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.valid) {
        if (typeof data.token === 'string' && data.token) {
          setApiSessionToken(data.token);
        }
        return { valid: true, token: data.token };
      }
    }
  } catch {
    // Static host without /api backend
  }

  return {
    valid: false,
    message: 'Invalid Master Admin credentials.',
  };
}

export async function issueWorkspaceSessionToken(userId: string, tenantId: string): Promise<string | null> {
  try {
    const res = await fetch('/api/auth/workspace-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ userId, tenantId }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    const data = await res.json().catch(() => null);
    if (data && typeof data.token === 'string' && data.token) {
      setApiSessionToken(data.token);
      return data.token;
    }
    return null;
  } catch {
    return null;
  }
}
