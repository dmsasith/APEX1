// Shared Web Crypto PBKDF2-SHA256 password hashing & verification
// Works identically in browsers, Cloudflare Workers, and Node.js 19+ without native addons.

export const PBKDF2_PREFIX = '$pbkdf2$';
export const LEGACY_SHA256_PREFIX = '$sha256$';
export const PBKDF2_ITERATIONS = 600_000;
export const PBKDF2_MIN_ITERATIONS = 100_000;
const PBKDF2_KEY_BITS = 256; // 32 bytes
const SALT_BYTES = 16; // 128-bit random salt

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.trim().toLowerCase();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis === 'undefined' || !globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is required for password cryptography.');
  }
  return globalThis.crypto.subtle;
}

async function derivePbkdf2Hex(
  plainPassword: string,
  saltBytes: Uint8Array,
  iterations: number
): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(plainPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_KEY_BITS
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

async function legacySha256Hex(input: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const data = new TextEncoder().encode(input);
  const digest = await subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function isStrongPbkdf2Hash(value?: string): boolean {
  if (typeof value !== 'string') return false;
  if (!value.startsWith(PBKDF2_PREFIX)) return false;
  const parts = value.slice(PBKDF2_PREFIX.length).split('$');
  if (parts.length !== 3) return false;
  const iterations = Number(parts[0]);
  return (
    Number.isInteger(iterations) &&
    iterations >= PBKDF2_MIN_ITERATIONS &&
    parts[1].length >= 16 &&
    parts[2].length === 64
  );
}

export function isLegacySaltedSha256Hash(value?: string): boolean {
  if (typeof value !== 'string') return false;
  if (!value.startsWith(LEGACY_SHA256_PREFIX)) return false;
  const parts = value.slice(LEGACY_SHA256_PREFIX.length).split('$');
  return parts.length === 2 && parts[0].length > 0 && parts[1].length === 64;
}

/**
 * Returns true if the stored value is already a strong PBKDF2 password hash.
 * Legacy $sha256$ hashes return false so callers transparently upgrade them to PBKDF2 on next sign-in.
 */
export function isHashedPassword(value?: string): boolean {
  return isStrongPbkdf2Hash(value);
}

/**
 * Hashes a plaintext password using PBKDF2-HMAC-SHA256 (600,000 iterations, 16-byte random salt).
 */
export async function hashPasswordPbkdf2(plainPassword: string): Promise<string> {
  const clean = (plainPassword || '').trim();
  if (!clean) return '';
  if (isStrongPbkdf2Hash(clean)) return clean;

  const saltBytes = new Uint8Array(SALT_BYTES);
  globalThis.crypto.getRandomValues(saltBytes);
  const derivedHex = await derivePbkdf2Hex(clean, saltBytes, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}${PBKDF2_ITERATIONS}$${bytesToHex(saltBytes)}$${derivedHex}`;
}

/**
 * Verifies a plaintext password against a stored hash.
 * Supports:
 * - Current stretched PBKDF2 format: $pbkdf2$<iterations>$<saltHex>$<derivedHex>
 * - Legacy salted SHA-256 format (for seamless migration on login): $sha256$<salt>$<digestHex>
 * Plaintext password equality is strictly rejected.
 */
export async function verifyPasswordHash(
  inputPassword: string,
  storedValue?: string
): Promise<boolean> {
  const cleanInput = (inputPassword || '').trim();
  const cleanStored = (storedValue || '').trim();
  if (!cleanInput || !cleanStored) return false;

  if (cleanStored.startsWith(PBKDF2_PREFIX)) {
    const parts = cleanStored.slice(PBKDF2_PREFIX.length).split('$');
    if (parts.length !== 3) return false;
    const [iterStr, saltHex, expectedHex] = parts;
    const iterations = Number(iterStr);
    if (!Number.isInteger(iterations) || iterations < PBKDF2_MIN_ITERATIONS || iterations > 2_000_000) {
      return false;
    }
    const saltBytes = hexToBytes(saltHex);
    if (!saltBytes || saltBytes.length < 8 || !expectedHex || expectedHex.length !== 64) {
      return false;
    }
    try {
      const actualHex = await derivePbkdf2Hex(cleanInput, saltBytes, iterations);
      return constantTimeEqualStrings(actualHex, expectedHex.toLowerCase());
    } catch {
      return false;
    }
  }

  if (cleanStored.startsWith(LEGACY_SHA256_PREFIX)) {
    const parts = cleanStored.slice(LEGACY_SHA256_PREFIX.length).split('$');
    if (parts.length !== 2) return false;
    const [salt, expectedDigest] = parts;
    if (!salt || !expectedDigest) return false;
    try {
      const actualDigest = await legacySha256Hex(`${salt}:${cleanInput}`);
      return constantTimeEqualStrings(actualDigest, expectedDigest.toLowerCase());
    } catch {
      return false;
    }
  }

  // Plaintext password fallback is intentionally removed (Audit C4)
  return false;
}
