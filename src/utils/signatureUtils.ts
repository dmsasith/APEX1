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
    const byFull = signatures.find((s) => {
      const sigClean = s.name.trim().toLowerCase();
      return sigClean === clean || sigClean.includes(clean) || clean.includes(sigClean);
    });
    if (byFull) return byFull;
    const firstToken = clean.split(/\s+/)[0];
    if (firstToken && firstToken.length >= 2) {
      const byFirst = signatures.find((s) => {
        const sigFirst = s.name.trim().toLowerCase().split(/\s+/)[0];
        return sigFirst === firstToken;
      });
      if (byFirst) return byFirst;
    }
    // ISO 9001 compliance: never stamp another person's signature over a named officer who has no saved signature.
    return undefined;
  }

  return undefined;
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

