import type { Site, SystemConfig } from '../types';

export const DEFAULT_MAP_CENTER: { lat: number; lng: number } = {
  lat: 7.8731,
  lng: 80.7718, // Sri Lanka center fallback
};

export const SITE_LOCATION_GPS_GUIDANCE = {
  sinhala:
    'GPS හරහා හරියටම ස්ථානය සොයාගැනීමට නොහැකි නම්, සිතියම මත ක්ලික් කර හෝ ඉහත සෙවුම් තීරුවෙන් (Search) ආසන්නතම හඳුනාගත හැකි ස්ථානය / නගරය තෝරා Pin කරන්න.',
  english:
    'If exact GPS coordinates are unavailable, search or click directly on the map to pin the nearest recognizable landmark or town.',
};

export interface SiteMapLocationValue {
  latitude?: number;
  longitude?: number;
  mapUrl?: string;
  placeId?: string;
}

export function getGoogleMapsApiKey(): string {
  const key = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY;
  return typeof key === 'string' ? key.trim() : '';
}

export function isValidCoordinatePair(lat?: number | null, lng?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export function buildGoogleMapsLocationUrl(
  lat: number,
  lng: number,
  placeId?: string
): string {
  const roundedLat = Number(lat.toFixed(6));
  const roundedLng = Number(lng.toFixed(6));
  const params = new URLSearchParams({
    api: '1',
    query: `${roundedLat},${roundedLng}`,
  });
  if (placeId && placeId.trim()) {
    params.set('query_place_id', placeId.trim());
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function hasSiteMapCoordinates(
  site?: Pick<Site, 'latitude' | 'longitude'> | null
): boolean {
  if (!site) return false;
  return isValidCoordinatePair(site.latitude, site.longitude);
}

export function resolveSiteMapUrl(
  site?: Pick<Site, 'latitude' | 'longitude' | 'mapUrl' | 'placeId'> | null
): string {
  if (!site) return '';
  if (site.mapUrl && site.mapUrl.trim()) {
    return site.mapUrl.trim();
  }
  if (isValidCoordinatePair(site.latitude, site.longitude)) {
    return buildGoogleMapsLocationUrl(site.latitude!, site.longitude!, site.placeId);
  }
  return '';
}

export function resolveHqMapUrl(
  config?: Pick<SystemConfig, 'hqLatitude' | 'hqLongitude' | 'hqMapUrl' | 'hqPlaceId'> | null,
  sites?: Site[]
): string {
  if (config?.hqMapUrl && config.hqMapUrl.trim()) {
    return config.hqMapUrl.trim();
  }
  if (config && isValidCoordinatePair(config.hqLatitude, config.hqLongitude)) {
    return buildGoogleMapsLocationUrl(
      config.hqLatitude!,
      config.hqLongitude!,
      config.hqPlaceId
    );
  }
  const mainWarehouse = sites?.find((s) => s.isMainWarehouse && !s.isDeleted);
  return resolveSiteMapUrl(mainWarehouse);
}

export function formatCoordinatesLabel(lat?: number, lng?: number): string {
  if (!isValidCoordinatePair(lat, lng)) return '';
  return `${lat!.toFixed(5)}, ${lng!.toFixed(5)}`;
}
