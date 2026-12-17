import {
  DEFAULT_LANDING_TESTIMONIALS,
  normalizeLandingTestimonials,
  type LandingTestimonial,
  type TestimonialStatus,
} from '../types';
import { getCurrentFirebaseIdToken } from '../firebase';
import { getApiSessionToken } from './securityUtils';

const LOCAL_TESTIMONIALS_CACHE_KEY = 'apex_landing_testimonials_cache_v2';

export interface SubmitTestimonialPayload {
  authorName: string;
  roleTitle: string;
  companyName: string;
  industry: string;
  location?: string;
  rating: number;
  quote: string;
  submittedByEmail?: string;
  submittedByTenantId?: string;
}

export interface AdminUpdateTestimonialPayload {
  id: string;
  authorName?: string;
  roleTitle?: string;
  companyName?: string;
  industry?: string;
  location?: string;
  rating?: number;
  quote?: string;
  status?: TestimonialStatus;
  featured?: boolean;
}

export function readCachedApprovedTestimonials(): LandingTestimonial[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(LOCAL_TESTIMONIALS_CACHE_KEY);
      if (raw !== null) {
        const json = JSON.parse(raw);
        if (Array.isArray(json)) {
          const parsed = normalizeLandingTestimonials(json);
          return parsed.filter((t) => t.status === 'approved');
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANDING_TESTIMONIALS;
}

export function writeCachedApprovedTestimonials(list: LandingTestimonial[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LOCAL_TESTIMONIALS_CACHE_KEY, JSON.stringify(list));
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchWithMasterAuth(
  url: string,
  init: RequestInit
): Promise<Response> {
  const firebaseToken = await getCurrentFirebaseIdToken();
  const sessionToken = getApiSessionToken();
  const primaryToken = firebaseToken || sessionToken || null;

  const buildHeaders = (token: string | null): Record<string, string> => ({
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  let res = await fetch(url, {
    ...init,
    headers: buildHeaders(primaryToken),
  });

  // Fallback to verified HMAC session token if Firebase ID token fails in local dev
  if ((res.status === 401 || res.status === 403) && sessionToken && sessionToken !== primaryToken) {
    res = await fetch(url, {
      ...init,
      headers: buildHeaders(sessionToken),
    });
  }

  return res;
}

/**
 * Public fetch of Master-Admin-approved testimonials for the Landing Page
 */
export async function fetchPublicApprovedTestimonials(): Promise<LandingTestimonial[]> {
  try {
    const res = await fetch('/api/testimonials', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return readCachedApprovedTestimonials();
    }
    const data = (await res.json().catch(() => null)) as {
      testimonials?: LandingTestimonial[];
    } | null;
    if (data && Array.isArray(data.testimonials)) {
      const normalized = normalizeLandingTestimonials(data.testimonials).filter(
        (t) => t.status === 'approved'
      );
      writeCachedApprovedTestimonials(normalized);
      return normalized;
    }
  } catch {
    // fallback cleanly to cached/default approved testimonials
  }
  return readCachedApprovedTestimonials();
}

/**
 * Public / New Tenant testimonial submission (strictly enters 'pending' moderation queue)
 */
export async function submitPublicTestimonial(
  payload: SubmitTestimonialPayload
): Promise<{
  success: boolean;
  message: string;
  testimonial?: LandingTestimonial;
}> {
  const res = await fetch('/api/testimonials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
    error?: string;
    testimonial?: LandingTestimonial;
  } | null;

  if (!res.ok || !data?.success) {
    throw new Error(data?.error || data?.message || `Submission failed (HTTP ${res.status}).`);
  }

  return {
    success: true,
    message:
      data.message ||
      'Thank you! Your testimonial has been submitted for Master Admin review and will appear on the landing page once approved.',
    testimonial: data.testimonial,
  };
}

/**
 * Master Admin: Fetch all testimonials (pending, approved, rejected)
 */
export async function fetchAdminTestimonials(): Promise<{
  testimonials: LandingTestimonial[];
  counts: { total: number; pending: number; approved: number; rejected: number };
}> {
  const res = await fetchWithMasterAuth('/api/testimonials/admin', {
    method: 'GET',
  });
  const data = (await res.json().catch(() => null)) as {
    testimonials?: LandingTestimonial[];
    counts?: { total: number; pending: number; approved: number; rejected: number };
    error?: string;
  } | null;

  if (!res.ok || !data?.testimonials) {
    throw new Error(data?.error || `Failed to load testimonials (HTTP ${res.status}).`);
  }

  const normalized = normalizeLandingTestimonials(data.testimonials);
  const approvedOnly = normalized.filter((t) => t.status === 'approved');
  writeCachedApprovedTestimonials(approvedOnly);

  return {
    testimonials: normalized,
    counts: data.counts || {
      total: normalized.length,
      pending: normalized.filter((t) => t.status === 'pending').length,
      approved: approvedOnly.length,
      rejected: normalized.filter((t) => t.status === 'rejected').length,
    },
  };
}

/**
 * Master Admin: Create a testimonial directly (optionally pre-approved)
 */
export async function createAdminTestimonial(
  payload: SubmitTestimonialPayload & { status?: TestimonialStatus; featured?: boolean }
): Promise<LandingTestimonial> {
  const res = await fetchWithMasterAuth('/api/testimonials/admin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    testimonial?: LandingTestimonial;
    error?: string;
  } | null;
  if (!res.ok || !data?.testimonial) {
    throw new Error(data?.error || `Failed to add testimonial (HTTP ${res.status}).`);
  }
  return data.testimonial;
}

/**
 * Master Admin: Approve, reject, feature, or edit a testimonial
 */
export async function updateAdminTestimonial(
  payload: AdminUpdateTestimonialPayload
): Promise<LandingTestimonial> {
  const res = await fetchWithMasterAuth('/api/testimonials/admin', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    testimonial?: LandingTestimonial;
    error?: string;
  } | null;
  if (!res.ok || !data?.testimonial) {
    throw new Error(data?.error || `Failed to update testimonial (HTTP ${res.status}).`);
  }
  return data.testimonial;
}

/**
 * Master Admin: Permanently delete a testimonial
 */
export async function deleteAdminTestimonial(id: string): Promise<void> {
  const res = await fetchWithMasterAuth('/api/testimonials/admin', {
    method: 'DELETE',
    body: JSON.stringify({ id }),
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    error?: string;
  } | null;
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Failed to delete testimonial (HTTP ${res.status}).`);
  }
}
