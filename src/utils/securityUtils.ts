// Client-side security helpers:
// - Stretched PBKDF2-SHA256 (600,000 iterations, 16-byte random salt) credential hashing via Web Crypto API
// - Backward-compatible verification for legacy $sha256$ hashes with ZERO plaintext fallback
// - In-memory Bearer session token storage (never persisted in localStorage/sessionStorage)
// - Server-verified Master Admin & Workspace authentication + Firebase Custom Token sign-in

import {
  isHashedPassword,
  isStrongPbkdf2Hash,
  hashPasswordPbkdf2,
  verifyPasswordHash,
} from './passwordCrypto';
import { signInToFirebaseWithCustomToken } from '../firebase';
import type { Tenant, User } from '../types';

export { isHashedPassword, isStrongPbkdf2Hash };

let inMemoryApiToken: string | null = null;

export function setApiSessionToken(token: string | null): void {
  inMemoryApiToken = token && token.trim() ? token.trim() : null;
}

export function getApiSessionToken(): string | null {
  return inMemoryApiToken;
}

export function clearApiSessionToken(): void {
  inMemoryApiToken = null;
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => {});
  }
}

export async function hashPasswordForStorage(plainPassword: string): Promise<string> {
  return hashPasswordPbkdf2(plainPassword);
}

export async function verifyStoredPassword(
  inputPassword: string,
  storedValue?: string
): Promise<boolean> {
  return verifyPasswordHash(inputPassword, storedValue);
}

export interface MasterAuthStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unset';
  claimDisabled?: boolean;
}

export async function getMasterAuthStatus(): Promise<MasterAuthStatusResponse> {
  try {
    const res = await fetch('/api/auth/master/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json().catch(() => null);
      if (data && typeof data.configured === 'boolean') {
        return {
          configured: data.configured,
          source: data.source === 'env' || data.source === 'claimed' ? data.source : 'unset',
          claimDisabled: Boolean(data.claimDisabled),
        };
      }
    }
  } catch {
    // Offline or non-API host
  }
  return { configured: true, source: 'env', claimDisabled: true };
}

export async function claimMasterAdminPasscode(passcode: string): Promise<{
  success: boolean;
  token?: string;
  firebaseCustomToken?: string;
  message: string;
}> {
  const clean = (passcode || '').trim();
  if (clean.length < 8) {
    return {
      success: false,
      message: 'Master Admin passcode must be at least 8 characters long.',
    };
  }
  try {
    const res = await fetch('/api/auth/master/claim', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ passcode: clean }),
    });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;
    if (res.ok && data?.success) {
      if (typeof data.token === 'string' && data.token) {
        setApiSessionToken(data.token);
      }
      if (typeof data.firebaseCustomToken === 'string' && data.firebaseCustomToken) {
        await signInToFirebaseWithCustomToken(data.firebaseCustomToken);
      }
      return {
        success: true,
        token: data.token,
        firebaseCustomToken: data.firebaseCustomToken,
        message: data.message || 'Master Admin passcode configured.',
      };
    }
    return {
      success: false,
      message:
        data?.message ||
        'Master Admin claim is disabled in production. Configure MASTER_ADMIN_PASSCODE as a runtime secret.',
    };
  } catch {
    return {
      success: false,
      message: 'Could not reach authentication server to configure Master Admin passcode.',
    };
  }
}

export async function verifyMasterAdminPasscode(
  passcode: string,
  storedAdminHash?: string
): Promise<{
  valid: boolean;
  needsSetup?: boolean;
  token?: string;
  firebaseCustomToken?: string;
  message?: string;
}> {
  const cleanPass = (passcode || '').trim();
  if (!cleanPass) {
    return { valid: false, message: 'Passcode is required.' };
  }

  // Always verify Master Admin credentials on the backend server first so we obtain
  // both an HMAC-signed Bearer session token and a Firebase Custom Auth Token (isMasterOwner: true).
  try {
    const res = await fetch('/api/auth/master/verify', {
      method: 'POST',
      credentials: 'same-origin',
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
        if (typeof data.firebaseCustomToken === 'string' && data.firebaseCustomToken) {
          await signInToFirebaseWithCustomToken(data.firebaseCustomToken);
        }
        return {
          valid: true,
          token: data.token,
          firebaseCustomToken: data.firebaseCustomToken,
        };
      }
      // Server responded authoritatively with 401/403/429/500 — never bypass with client fallback
      return {
        valid: false,
        needsSetup: Boolean(data?.needsSetup),
        message: data?.message || 'Invalid Master Admin credentials.',
      };
    }
  } catch {
    // Only if offline / backend unreachable AND the admin already has a locally stored strong custom hash
    const trimmedStored = (storedAdminHash || '').trim();
    if (trimmedStored && isHashedPassword(trimmedStored)) {
      const offlineMatch = await verifyStoredPassword(cleanPass, trimmedStored);
      if (offlineMatch) {
        return { valid: true };
      }
    }
  }

  return {
    valid: false,
    message: 'Invalid Master Admin credentials.',
  };
}

export interface WorkspaceSessionRequest {
  userId?: string;
  username?: string;
  tenantId?: string;
  workspaceSlug?: string;
  password?: string;
  firebaseIdToken?: string;
}

export interface WorkspaceSessionResult {
  token: string | null;
  firebaseCustomToken?: string | null;
  tenant?: Tenant;
  user?: User;
  collisionCompanies?: Array<{ id: string; name: string; slug: string }>;
  error?: string;
  status?: number;
  backendAvailable: boolean;
}

export async function issueWorkspaceSessionToken(
  params: WorkspaceSessionRequest
): Promise<WorkspaceSessionResult> {
  try {
    const existingBearer = getApiSessionToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (existingBearer) {
      headers.Authorization = `Bearer ${existingBearer}`;
    }

    const res = await fetch('/api/auth/workspace-session', {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify(params),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { token: null, status: res.status, backendAvailable: false };
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        token: null,
        status: res.status,
        error: typeof data?.error === 'string' ? data.error : 'Authentication failed.',
        collisionCompanies: Array.isArray(data?.collisionCompanies) ? data.collisionCompanies : undefined,
        backendAvailable: true,
      };
    }

    const token = typeof data?.token === 'string' && data.token ? data.token : null;
    const firebaseCustomToken =
      typeof data?.firebaseCustomToken === 'string' && data.firebaseCustomToken
        ? data.firebaseCustomToken
        : null;

    if (token) {
      setApiSessionToken(token);
    }
    if (firebaseCustomToken) {
      await signInToFirebaseWithCustomToken(firebaseCustomToken);
    }

    return {
      token,
      firebaseCustomToken,
      tenant: data?.tenant as Tenant | undefined,
      user: data?.user as User | undefined,
      status: res.status,
      backendAvailable: true,
    };
  } catch {
    return { token: null, backendAvailable: false };
  }
}

export async function registerTenantWithServer(payload: {
  tenant: Tenant;
  adminUser: User;
  initialSite: unknown;
  config: unknown;
  initialAuditLog: unknown;
  initialTemplate: unknown;
}): Promise<{
  success: boolean;
  token?: string;
  firebaseCustomToken?: string;
  message?: string;
  backendAvailable: boolean;
}> {
  try {
    const res = await fetch('/api/auth/register-tenant', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { success: false, backendAvailable: false };
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        message: data?.message || data?.error || 'Failed to register workspace on server.',
        backendAvailable: true,
      };
    }

    if (typeof data.token === 'string' && data.token) {
      setApiSessionToken(data.token);
    }
    if (typeof data.firebaseCustomToken === 'string' && data.firebaseCustomToken) {
      await signInToFirebaseWithCustomToken(data.firebaseCustomToken);
    }

    return {
      success: true,
      token: data.token,
      firebaseCustomToken: data.firebaseCustomToken,
      backendAvailable: true,
    };
  } catch {
    return { success: false, backendAvailable: false };
  }
}
