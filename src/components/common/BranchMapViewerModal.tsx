import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  X,
  MapPin,
  ExternalLink,
  Phone,
  UserCheck,
  Building2,
  GitBranch,
  Layers,
  AlertCircle,
  Navigation,
} from 'lucide-react';
import { type Site, isSubSite } from '../../types';
import {
  DEFAULT_MAP_CENTER,
  formatCoordinatesLabel,
  getGoogleMapsApiKey,
  hasSiteMapCoordinates,
  resolveSiteMapUrl,
} from '../../utils/googleMapsUtils';

interface BranchMapViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Sites to display on the map (can be a single site or all sites). */
  sites: Site[];
  /** Optional site to focus and highlight immediately when opening. */
  focusSite?: Site | null;
  title?: string;
}

interface BranchMarkerProps {
  site: Site;
  isSelected: boolean;
  onSelect: (siteId: string) => void;
  onCloseInfo: () => void;
}

function getSiteTierStyle(site: Site): {
  label: string;
  pinBg: string;
  pinBorder: string;
  badgeClass: string;
} {
  if (site.isMainWarehouse) {
    return {
      label: 'Central Main Warehouse (HQ)',
      pinBg: '#059669',
      pinBorder: '#065f46',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  if (isSubSite(site)) {
    return {
      label: site.parentSiteName ? `Sub-Site · ${site.parentSiteName}` : 'Sub-Site Branch',
      pinBg: '#d97706',
      pinBorder: '#92400e',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'Regional Site Branch',
    pinBg: '#2563eb',
    pinBorder: '#1e3a8a',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  };
}

const BranchMarkerItem: React.FC<BranchMarkerProps> = ({
  site,
  isSelected,
  onSelect,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (!hasSiteMapCoordinates(site)) return null;

  const tier = getSiteTierStyle(site);
  const mapUrl = resolveSiteMapUrl(site);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: site.latitude!, lng: site.longitude! }}
        title={site.name}
        onClick={() => onSelect(site.id)}
      >
        <Pin
          background={tier.pinBg}
          borderColor={tier.pinBorder}
          glyphColor="#ffffff"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={300}>
          <div className="p-1 text-slate-800 space-y-2 min-w-[220px]">
            <div className="space-y-1">
              <span
                className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${tier.badgeClass}`}
              >
                {tier.label}
              </span>
              <h4 className="text-sm font-extrabold text-slate-900 leading-tight">{site.name}</h4>
            </div>

            <div className="space-y-1 text-xs text-slate-600">
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>{site.location || 'No address text'}</span>
              </div>
              {site.supervisorName && (
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{site.supervisorName}</span>
                </div>
              )}
              {site.contactNumber && (
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{site.contactNumber}</span>
                </div>
              )}
              <p className="text-[11px] font-mono text-slate-500 pt-0.5">
                GPS: {formatCoordinatesLabel(site.latitude, site.longitude)}
              </p>
            </div>

            {mapUrl && (
              <a
                href={mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                Open in Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapBoundsSyncProps {
  pinnedSites: Site[];
  selectedSiteId: string | null;
  focusOnlySingle: boolean;
}

const MapBoundsSync: React.FC<MapBoundsSyncProps> = ({
  pinnedSites,
  selectedSiteId,
  focusOnlySingle,
}) => {
  const map = useMap();

  useEffect(() => {
    if (!map || pinnedSites.length === 0) return;

    if (selectedSiteId && (focusOnlySingle || pinnedSites.length === 1)) {
      const target = pinnedSites.find((s) => s.id === selectedSiteId);
      if (target && hasSiteMapCoordinates(target)) {
        map.panTo({ lat: target.latitude!, lng: target.longitude! });
        map.setZoom(16);
        return;
      }
    }

    if (pinnedSites.length === 1) {
      const only = pinnedSites[0];
      map.panTo({ lat: only.latitude!, lng: only.longitude! });
      map.setZoom(16);
      return;
    }

    if (typeof google !== 'undefined' && google.maps?.LatLngBounds) {
      const bounds = new google.maps.LatLngBounds();
      pinnedSites.forEach((s) => {
        if (hasSiteMapCoordinates(s)) {
          bounds.extend({ lat: s.latitude!, lng: s.longitude! });
        }
      });
      map.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: 60 });
    }
  }, [map, pinnedSites, focusOnlySingle]);

  useEffect(() => {
    if (!map || !selectedSiteId || focusOnlySingle) return;
    const target = pinnedSites.find((s) => s.id === selectedSiteId);
    if (target && hasSiteMapCoordinates(target)) {
      map.panTo({ lat: target.latitude!, lng: target.longitude! });
      if ((map.getZoom() || 0) < 13) {
        map.setZoom(14);
      }
    }
  }, [map, selectedSiteId, pinnedSites, focusOnlySingle]);

  return null;
};

export const BranchMapViewerModal: React.FC<BranchMapViewerModalProps> = ({
  isOpen,
  onClose,
  sites,
  focusSite,
  title,
}) => {
  const apiKey = getGoogleMapsApiKey();
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');

  const displaySites = useMemo(() => {
    if (focusSite) {
      return [focusSite];
    }
    return sites.filter((s) => !s.isDeleted);
  }, [sites, focusSite]);

  const pinnedSites = useMemo(
    () => displaySites.filter((s) => hasSiteMapCoordinates(s)),
    [displaySites]
  );

  const unpinnedCount = displaySites.length - pinnedSites.length;

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(
    focusSite && hasSiteMapCoordinates(focusSite) ? focusSite.id : pinnedSites[0]?.id || null
  );

  useEffect(() => {
    if (!isOpen) return;
    if (focusSite && hasSiteMapCoordinates(focusSite)) {
      setSelectedSiteId(focusSite.id);
    } else if (pinnedSites.length > 0) {
      setSelectedSiteId(pinnedSites[0].id);
    } else {
      setSelectedSiteId(null);
    }
  }, [isOpen, focusSite?.id, pinnedSites.length]);

  if (!isOpen) return null;

  const selectedSite = pinnedSites.find((s) => s.id === selectedSiteId) || pinnedSites[0] || null;
  const initialCenter = selectedSite
    ? { lat: selectedSite.latitude!, lng: selectedSite.longitude! }
    : DEFAULT_MAP_CENTER;
  const headerTitle =
    title ||
    (focusSite ? `${focusSite.name} — Map Location` : 'Branch & Warehouse Network Map');

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">{headerTitle}</h3>
              <p className="text-xs text-slate-500 truncate">
                {focusSite
                  ? focusSite.location || 'Pinned branch coordinates'
                  : `${pinnedSites.length} pinned branch${pinnedSites.length === 1 ? '' : 'es'} on Google Maps${
                      unpinnedCount > 0 ? ` · ${unpinnedCount} not pinned yet` : ''
                    }`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-xl transition-colors"
              aria-label="Close map viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3.5">
          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                Central HQ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                Regional Branch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                Sub-Site Branch
              </span>
            </div>
            {selectedSite && resolveSiteMapUrl(selectedSite) && (
              <a
                href={resolveSiteMapUrl(selectedSite)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open "{selectedSite.name}" in Google Maps
              </a>
            )}
          </div>

          {!apiKey ? (
            <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
              <p className="text-sm font-bold text-rose-800">
                Google Maps API Key is not configured
              </p>
              <p className="text-xs text-rose-700">
                Set <code className="font-mono font-bold">VITE_GOOGLE_MAPS_API_KEY</code> to display interactive branch maps.
              </p>
            </div>
          ) : pinnedSites.length === 0 ? (
            <div className="p-8 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-2">
              <MapPin className="w-8 h-8 text-amber-600 mx-auto" />
              <p className="text-sm font-bold text-amber-900">
                No Google Maps coordinates saved yet
              </p>
              <p className="text-xs text-amber-800 max-w-md mx-auto">
                Edit this branch in Master Registrations (or Central HQ in System Settings) to pin its Google Maps location.
              </p>
            </div>
          ) : (
            <div className={`grid gap-4 ${!focusSite && pinnedSites.length > 1 ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
              {/* Map Container */}
              <div
                className={`${
                  !focusSite && pinnedSites.length > 1 ? 'lg:col-span-8' : 'col-span-1'
                } w-full h-[380px] sm:h-[450px] rounded-xl overflow-hidden border border-slate-300 shadow-inner bg-slate-100`}
              >
                <APIProvider apiKey={apiKey} libraries={['marker']}>
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    defaultCenter={initialCenter}
                    defaultZoom={focusSite ? 16 : 9}
                    mapTypeId={mapTypeId}
                    gestureHandling="greedy"
                    streetViewControl={false}
                    fullscreenControl={true}
                    mapTypeControl={false}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <MapBoundsSync
                      pinnedSites={pinnedSites}
                      selectedSiteId={selectedSiteId}
                      focusOnlySingle={Boolean(focusSite)}
                    />
                    {pinnedSites.map((site) => (
                      <BranchMarkerItem
                        key={site.id}
                        site={site}
                        isSelected={selectedSiteId === site.id}
                        onSelect={(id) => setSelectedSiteId(id)}
                        onCloseInfo={() => setSelectedSiteId(null)}
                      />
                    ))}
                  </GoogleMap>
                </APIProvider>
              </div>

              {/* Branch Directory Quick-Jump Sidebar (Multi-branch view) */}
              {!focusSite && pinnedSites.length > 1 && (
                <div className="lg:col-span-4 border border-slate-200 rounded-xl bg-slate-50 flex flex-col max-h-[450px] overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-200 bg-white">
                    <p className="text-xs font-bold text-slate-800">
                      Pinned Branches ({pinnedSites.length})
                    </p>
                  </div>
                  <div className="overflow-y-auto divide-y divide-slate-200/70 p-2 space-y-1.5">
                    {pinnedSites.map((site) => {
                      const active = selectedSiteId === site.id;
                      const tier = getSiteTierStyle(site);
                      return (
                        <button
                          key={site.id}
                          type="button"
                          onClick={() => setSelectedSiteId(site.id)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-blue-50 border-blue-300 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-blue-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isSubSite(site) ? (
                                <GitBranch className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              ) : (
                                <Building2
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    site.isMainWarehouse ? 'text-emerald-600' : 'text-blue-600'
                                  }`}
                                />
                              )}
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {site.name}
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {site.location}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${tier.badgeClass}`}
                            >
                              {site.isMainWarehouse
                                ? 'Central HQ'
                                : isSubSite(site)
                                ? 'Sub-Site'
                                : 'Regional'}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {formatCoordinatesLabel(site.latitude, site.longitude)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
