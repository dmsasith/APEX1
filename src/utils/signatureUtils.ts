import { DigitalSignature } from '../types';

export function matchDigitalSignature(
  signatures: DigitalSignature[] | undefined,
  signerName?: string,
  rolePreference?: 'prepared' | 'approved' | 'reviewed',
  explicitId?: string
): DigitalSignature | undefined {
  if (!signatures || signatures.length === 0) return undefined;
  if (explicitId === '__OFF__') return undefined;
  if (explicitId) {
    const exact = signatures.find((s) => s.id === explicitId);
    if (exact) return exact;
  }

  const clean = (signerName || '')
    .replace(/\s*\(?\s*as\s+super\s+admin\s*\)?/gi, '')
    .trim()
    .toLowerCase();
  if (clean) {
    const byFull = signatures.find((s) => s.name.toLowerCase().includes(clean));
    if (byFull) return byFull;
    const firstToken = clean.split(/\s+/)[0];
    if (firstToken && firstToken.length >= 2) {
      const byFirst = signatures.find((s) => s.name.toLowerCase().includes(firstToken));
      if (byFirst) return byFirst;
    }
  }

  if (rolePreference === 'approved') {
    return signatures[0];
  }
  return signatures[1] || signatures[0];
}

export interface ResolvedSignerInfo {
  signature?: DigitalSignature;
  displayName: string;
  designation?: string;
}

const stripAdminSuffix = (value?: string): string =>
  (value || '').replace(/\s*\(?\s*as\s+super\s+admin\s*\)?/gi, '').trim();

export function resolveSignerInfo(
  signatures: DigitalSignature[] | undefined,
  preferredName: string | undefined,
  rolePreference: 'prepared' | 'approved' | 'reviewed',
  offDigitalSignature: boolean,
  fallbackName?: string,
  explicitId?: string
): ResolvedSignerInfo {
  const matched = matchDigitalSignature(signatures, preferredName, rolePreference, explicitId);
  const cleanPreferred = stripAdminSuffix(preferredName);
  const cleanFallback = stripAdminSuffix(fallbackName);

  // When a digital signature image is rendered, always show the exact owner's name
  // from that signature so the handwritten signature and printed name match.
  // When in hand-sign mode (offDigitalSignature) or no signature exists, use the
  // configured officer/user name, falling back to the matched registry name or fallback.
  const displayName =
    (!offDigitalSignature && matched?.name?.trim()) ||
    cleanPreferred ||
    matched?.name?.trim() ||
    cleanFallback ||
    '';

  return {
    signature: !offDigitalSignature ? matched : undefined,
    displayName,
    designation: matched?.role?.trim() || undefined,
  };
}

