// Shared Client-Side Image Compression & Cloudflare R2 Upload Helper
// Uploads compressed binary image assets to POST /api/assets/upload (backed by Cloudflare R2 `apexstox-assets`)
// so Firebase RTDB only stores lightweight HTTPS URLs while keeping legacy Base64 images 100% readable.

import { getCurrentFirebaseIdToken } from '../firebase';
import { getApiSessionToken } from './securityUtils';
export { normalizeR2AssetUrl, normalizeR2AssetUrlsDeep } from './r2AssetUrl';

export type R2AssetCategory = 'logo' | 'item' | 'letterhead' | 'signature' | 'qr';

export interface UploadR2AssetParams {
  fileOrBlob: File | Blob;
  tenantId?: string;
  category: R2AssetCategory;
  idToken?: string | null;
  masterPasscode?: string;
}

export interface UploadR2AssetResult {
  url: string;
  fallbackUrl?: string;
  key?: string;
  sizeKb: number;
  contentType: string;
}

export interface CompressedBlobResult {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  sizeKb: number;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB strict server limit

/**
 * Converts a `data:image/...;base64,...` Data URL directly into a binary Blob.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid Data URL format.');
  }
  const meta = dataUrl.slice(0, commaIdx);
  const b64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = meta.match(/^data:([^;]+);base64$/i);
  const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/png';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Failed to encode image as ${mimeType}.`));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function supportsCanvasWebp(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 2;
    testCanvas.height = 2;
    return testCanvas.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

/**
 * Compresses and resizes a logo or signature image client-side via Canvas.
 * - Defaults to max 600px width/height.
 * - Preserves alpha transparency for PNG/WebP logos and signatures.
 * - Guarantees output is strictly WebP/PNG/JPEG and well below the 2 MB R2 upload limit.
 */
export async function compressLogoOrSignatureBlob(
  fileOrBlob: File | Blob,
  options?: {
    maxWidth?: number;
    maxHeight?: number;
    preserveTransparency?: boolean;
    preferPng?: boolean;
    maxBytes?: number;
  }
): Promise<CompressedBlobResult> {
  const maxWidth = options?.maxWidth ?? 600;
  const maxHeight = options?.maxHeight ?? 600;
  const preserveTransparency = options?.preserveTransparency ?? true;
  const preferPng = options?.preferPng ?? false;
  const maxBytes = Math.min(options?.maxBytes ?? 450 * 1024, MAX_UPLOAD_BYTES);

  const img = await loadImageFromBlob(fileOrBlob);
  const srcW = img.naturalWidth || img.width || 600;
  const srcH = img.naturalHeight || img.height || 600;

  const canWebp = supportsCanvasWebp();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable for image optimization.');
  }

  const scaleFactors = [1, 0.82, 0.65, 0.5];
  let bestBlob: Blob | null = null;
  let bestW = srcW;
  let bestH = srcH;
  let bestMime = 'image/png';

  for (const factor of scaleFactors) {
    const limitW = Math.max(120, Math.round(maxWidth * factor));
    const limitH = Math.max(120, Math.round(maxHeight * factor));
    let targetW = srcW;
    let targetH = srcH;

    if (targetW > limitW || targetH > limitH) {
      const ratio = Math.min(limitW / targetW, limitH / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);

    if (!preserveTransparency) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Choose optimal encoding order while respecting transparency requirements
    const attempts: Array<{ mime: string; quality?: number }> = [];
    if (preserveTransparency) {
      if (preferPng) {
        attempts.push({ mime: 'image/png' });
        if (canWebp) {
          attempts.push({ mime: 'image/webp', quality: 0.9 }, { mime: 'image/webp', quality: 0.78 });
        }
      } else {
        if (canWebp) {
          attempts.push({ mime: 'image/webp', quality: 0.88 }, { mime: 'image/webp', quality: 0.75 });
        }
        attempts.push({ mime: 'image/png' });
      }
    } else {
      if (canWebp) {
        attempts.push({ mime: 'image/webp', quality: 0.86 }, { mime: 'image/webp', quality: 0.72 });
      }
      attempts.push({ mime: 'image/jpeg', quality: 0.85 }, { mime: 'image/jpeg', quality: 0.72 });
    }

    for (const attempt of attempts) {
      try {
        const candidate = await canvasToBlob(canvas, attempt.mime, attempt.quality);
        const actualMime = candidate.type || attempt.mime;
        bestBlob = candidate;
        bestW = targetW;
        bestH = targetH;
        bestMime = actualMime;
        if (candidate.size <= maxBytes) {
          return {
            blob: candidate,
            mimeType: actualMime,
            width: targetW,
            height: targetH,
            sizeKb: Math.max(0.1, Math.round((candidate.size / 1024) * 10) / 10),
          };
        }
      } catch {
        // try next encoding
      }
    }
  }

  if (!bestBlob) {
    throw new Error('Failed to optimize image.');
  }

  return {
    blob: bestBlob,
    mimeType: bestMime,
    width: bestW,
    height: bestH,
    sizeKb: Math.max(0.1, Math.round((bestBlob.size / 1024) * 10) / 10),
  };
}

/**
 * Optimizes a Bank QR image onto a crisp white canvas (sharp edges for camera scanning, max 900px).
 */
export async function compressQrImageBlob(fileOrBlob: File | Blob): Promise<CompressedBlobResult> {
  const img = await loadImageFromBlob(fileOrBlob);
  const maxDim = 900;
  let targetW = img.naturalWidth || 600;
  let targetH = img.naturalHeight || 600;
  if (targetW > maxDim || targetH > maxDim) {
    const scale = Math.min(maxDim / targetW, maxDim / targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable for QR optimization.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let outBlob = await canvasToBlob(canvas, 'image/png');
  if (outBlob.size > 350 * 1024 && supportsCanvasWebp()) {
    outBlob = await canvasToBlob(canvas, 'image/webp', 0.92);
  }
  if (outBlob.size > 350 * 1024) {
    outBlob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
  }

  return {
    blob: outBlob,
    mimeType: outBlob.type || 'image/png',
    width: targetW,
    height: targetH,
    sizeKb: Math.max(0.1, Math.round((outBlob.size / 1024) * 10) / 10),
  };
}

function extFromMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower === 'image/webp') return 'webp';
  if (lower === 'image/png') return 'png';
  return 'jpg';
}

async function performUploadRequest(
  fileOrBlob: File | Blob,
  tenantId: string | undefined,
  category: R2AssetCategory,
  bearerToken: string | null,
  masterPasscode?: string
): Promise<Response> {
  const mime = (fileOrBlob.type || 'image/webp').toLowerCase();
  const ext = extFromMime(mime);
  const formData = new FormData();
  formData.append('file', fileOrBlob, `${category}.${ext}`);
  if (tenantId) {
    formData.append('tenantId', tenantId);
  }
  formData.append('category', category);

  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  if (masterPasscode) {
    headers['X-Master-Passcode'] = masterPasscode;
  }

  return fetch('/api/assets/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: formData,
  });
}

/**
 * Uploads an image File or Blob to Cloudflare R2 via POST /api/assets/upload
 * and returns the resulting public HTTPS asset URL.
 */
export async function uploadImageAssetToR2({
  fileOrBlob,
  tenantId,
  category,
  idToken,
  masterPasscode,
}: UploadR2AssetParams): Promise<UploadR2AssetResult> {
  if (!fileOrBlob || fileOrBlob.size === 0) {
    throw new Error('Cannot upload an empty image file.');
  }
  if (fileOrBlob.size > MAX_UPLOAD_BYTES) {
    throw new Error('Optimized image still exceeds the 2 MB upload limit. Please select a smaller image.');
  }

  const firebaseToken = idToken !== undefined ? idToken : await getCurrentFirebaseIdToken();
  const sessionToken = getApiSessionToken();
  const primaryToken = firebaseToken || sessionToken || null;

  let res = await performUploadRequest(fileOrBlob, tenantId, category, primaryToken, masterPasscode);

  // If Firebase ID token returned 401/403, retry with verified HMAC session token or a force-refreshed Firebase token
  if ((res.status === 401 || res.status === 403) && sessionToken && sessionToken !== primaryToken) {
    res = await performUploadRequest(fileOrBlob, tenantId, category, sessionToken, masterPasscode);
  }
  if (res.status === 401 && idToken === undefined) {
    const refreshedFbToken = await getCurrentFirebaseIdToken(true);
    if (refreshedFbToken && refreshedFbToken !== primaryToken) {
      res = await performUploadRequest(fileOrBlob, tenantId, category, refreshedFbToken, masterPasscode);
    }
  }

  const data = (await res.json().catch(() => null)) as {
    url?: string;
    fallbackUrl?: string;
    key?: string;
    contentType?: string;
    sizeBytes?: number;
    error?: string;
  } | null;

  if (!res.ok || !data?.url) {
    if (res.status === 401) {
      throw new Error(
        'Upload session expired. Please log out and sign in again to continue uploading images.'
      );
    }
    throw new Error(data?.error || `Image upload failed (HTTP ${res.status}).`);
  }

  if (!data.url.startsWith('https://') && !data.url.startsWith('/api/assets/file/')) {
    throw new Error('Received unexpected asset URL format from server.');
  }

  return {
    url: data.url,
    fallbackUrl: data.fallbackUrl,
    key: data.key,
    contentType: data.contentType || fileOrBlob.type || 'image/webp',
    sizeKb: Math.max(0.1, Math.round(((data.sizeBytes || fileOrBlob.size) / 1024) * 10) / 10),
  };
}

/**
 * Checks whether a stored URL points to an ApexStox Cloudflare R2 asset
 * (and is NOT empty or a legacy `data:image/...` Base64 string).
 */
export function isR2AssetUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || /^data:/i.test(trimmed)) return false;
  if (trimmed.startsWith('/api/assets/file/')) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.pathname.startsWith('/api/assets/file/')) return true;
    const host = parsed.host.toLowerCase();
    if (host === 'assets.apexstox.com') return true;
    // Also support custom configured R2 domains with our canonical object key paths
    const cleanPath = parsed.pathname.replace(/^\/+/, '');
    return /^(tenants\/tenant-[a-zA-Z0-9_-]{1,100}|master)\/(logo|item|letterhead|signature|qr)\//.test(
      cleanPath
    );
  } catch {
    return false;
  }
}

async function performDeleteRequest(
  url: string,
  tenantId: string | undefined,
  bearerToken: string | null,
  masterPasscode?: string
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  if (masterPasscode) {
    headers['X-Master-Passcode'] = masterPasscode;
  }

  return fetch('/api/assets/delete', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify({ url, ...(tenantId ? { tenantId } : {}) }),
  });
}

/**
 * Best-effort, non-blocking Cloudflare R2 asset deletion via POST /api/assets/delete.
 * Quietly skips legacy Base64 strings and catches/logs any errors so UI save/delete actions are never blocked.
 */
export async function deleteImageAssetFromR2(
  url: string | undefined,
  tenantId?: string,
  options?: { idToken?: string | null; masterPasscode?: string }
): Promise<void> {
  if (!url || !isR2AssetUrl(url)) return;

  try {
    const firebaseToken =
      options?.idToken !== undefined ? options.idToken : await getCurrentFirebaseIdToken();
    const sessionToken = getApiSessionToken();
    const primaryToken = firebaseToken || sessionToken || null;

    let res = await performDeleteRequest(url, tenantId, primaryToken, options?.masterPasscode);

    if (res.status === 401 && sessionToken && sessionToken !== primaryToken) {
      res = await performDeleteRequest(url, tenantId, sessionToken, options?.masterPasscode);
    }

    if (!res.ok) {
      console.warn(`[R2 Cleanup] Skipping asset cleanup (HTTP ${res.status}) for ${url}`);
    }
  } catch (err) {
    console.warn('[R2 Cleanup] Non-blocking asset deletion notice:', err);
  }
}

