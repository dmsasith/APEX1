import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  Search,
  Crosshair,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Layers,
  Loader2,
  Navigation,
} from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  SITE_LOCATION_GPS_GUIDANCE,
  buildGoogleMapsLocationUrl,
  formatCoordinatesLabel,
  getGoogleMapsApiKey,
  isValidCoordinatePair,
  type SiteMapLocationValue,
} from '../../utils/googleMapsUtils';

export interface SelectedMapLocationResult {
  latitude: number;
  longitude: number;
  mapUrl: string;
  placeId?: string;
  formattedAddress?: string;
}

interface AutocompleteSuggestionState {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  resetSession: () => void;
}

function usePlaceAutocompleteSuggestions(inputString: string): AutocompleteSuggestionState {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSuggestions([]);
  }, []);

  useEffect(() => {
    const trimmed = inputString.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const response = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
        });
        if (!cancelled) {
          setSuggestions(response.suggestions || []);
        }
      } catch (err) {
        console.warn('[GoogleMapLocationPicker] Places autocomplete lookup failed:', err);
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, inputString]);

  return { suggestions, isLoading, resetSession };
}

interface MapViewportControllerProps {
  panTarget: { lat: number; lng: number; zoom?: number; seq: number } | null;
}

const MapViewportController: React.FC<MapViewportControllerProps> = ({ panTarget }) => {
  const map = useMap();
  const lastSeqRef = useRef<number>(-1);

  useEffect(() => {
    if (!map || !panTarget || panTarget.seq === lastSeqRef.current) return;
    lastSeqRef.current = panTarget.seq;
    map.panTo({ lat: panTarget.lat, lng: panTarget.lng });
    if (typeof panTarget.zoom === 'number') {
      map.setZoom(panTarget.zoom);
    }
  }, [map, panTarget]);

  return null;
};

interface PlaceSearchBarProps {
  onSelectPlace: (placeData: {
    lat: number;
    lng: number;
    placeId?: string;
    formattedAddress?: string;
  }) => void;
}

const PlaceSearchBar: React.FC<PlaceSearchBarProps> = ({ onSelectPlace }) => {
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const { suggestions, isLoading, resetSession } = usePlaceAutocompleteSuggestions(query);

  const handleSuggestionClick = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const prediction = suggestion.placePrediction;
    if (!prediction) return;
    const predId = prediction.placeId || prediction.text?.text || 'place';
    setSelectingId(predId);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      });
      const loc = place.location;
      if (loc) {
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const label = place.formattedAddress || place.displayName || prediction.text?.text || '';
        setQuery(label);
        setDropdownOpen(false);
        resetSession();
        onSelectPlace({
          lat,
          lng,
          placeId: place.id || prediction.placeId || undefined,
          formattedAddress: label || undefined,
        });
      }
    } catch (err) {
      console.warn('[GoogleMapLocationPicker] Failed to fetch place details:', err);
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <div className="relative flex-1 min-w-0">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
          }}
          onFocus={() => setDropdownOpen(true)}
          placeholder="Search city, town, road, or nearest landmark..."
          className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-800 placeholder:text-slate-400"
        />
        {(isLoading || selectingId) && (
          <Loader2 className="w-4 h-4 text-blue-600 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
        {!isLoading && !selectingId && query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              resetSession();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Clear place search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {dropdownOpen && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((item, idx) => {
            const pred = item.placePrediction;
            if (!pred) return null;
            const mainText = pred.mainText?.text || pred.text?.text || 'Unnamed Place';
            const secondaryText = pred.secondaryText?.text || '';
            const key = pred.placeId || `${mainText}-${idx}`;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => handleSuggestionClick(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50 transition-colors flex items-start gap-2.5"
                >
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{mainText}</p>
                    {secondaryText && (
                      <p className="text-[11px] text-slate-500 truncate">{secondaryText}</p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

interface GoogleMapLocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  initialValue?: SiteMapLocationValue;
  onConfirm: (result: SelectedMapLocationResult) => void;
}

export const GoogleMapLocationPickerModal: React.FC<GoogleMapLocationPickerModalProps> = ({
  isOpen,
  onClose,
  title = 'Pin Branch Location on Google Maps',
  subtitle = 'Search, detect GPS, or tap anywhere on the map to pin the branch coordinates.',
  initialValue,
  onConfirm,
}) => {
  const apiKey = getGoogleMapsApiKey();
  const hasInitialCoords = isValidCoordinatePair(initialValue?.latitude, initialValue?.longitude);

  const [pinnedLat, setPinnedLat] = useState<number | null>(
    hasInitialCoords ? initialValue!.latitude! : null
  );
  const [pinnedLng, setPinnedLng] = useState<number | null>(
    hasInitialCoords ? initialValue!.longitude! : null
  );
  const [pinnedPlaceId, setPinnedPlaceId] = useState<string | undefined>(initialValue?.placeId);
  const [selectedAddressHint, setSelectedAddressHint] = useState<string>('');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [gpsStatus, setGpsStatus] = useState<{
    state: 'idle' | 'locating' | 'success' | 'error';
    message?: string;
  }>({ state: 'idle' });
  const [panTarget, setPanTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const panSeqRef = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    const valid = isValidCoordinatePair(initialValue?.latitude, initialValue?.longitude);
    setPinnedLat(valid ? initialValue!.latitude! : null);
    setPinnedLng(valid ? initialValue!.longitude! : null);
    setPinnedPlaceId(initialValue?.placeId);
    setSelectedAddressHint('');
    setGpsStatus({ state: 'idle' });
    if (valid) {
      panSeqRef.current += 1;
      setPanTarget({
        lat: initialValue!.latitude!,
        lng: initialValue!.longitude!,
        zoom: 16,
        seq: panSeqRef.current,
      });
    }
  }, [isOpen, initialValue?.latitude, initialValue?.longitude, initialValue?.placeId]);

  if (!isOpen) return null;

  const triggerPan = (lat: number, lng: number, zoom = 16) => {
    panSeqRef.current += 1;
    setPanTarget({ lat, lng, zoom, seq: panSeqRef.current });
  };

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail?.latLng;
    if (!latLng) return;
    setPinnedLat(Number(latLng.lat.toFixed(6)));
    setPinnedLng(Number(latLng.lng.toFixed(6)));
    setPinnedPlaceId(undefined);
    setGpsStatus({ state: 'idle' });
  };

  const handleMarkerDragEnd = (event: google.maps.MapMouseEvent) => {
    const latLng = event.latLng;
    if (!latLng) return;
    setPinnedLat(Number(latLng.lat().toFixed(6)));
    setPinnedLng(Number(latLng.lng().toFixed(6)));
    setPinnedPlaceId(undefined);
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus({
        state: 'error',
        message:
          'GPS මෙම උපාංගයේ සහාය නොදක්වයි. කරුණාකර සිතියමේ ආසන්නතම ස්ථානය Search කර හෝ ක්ලික් කර Pin කරන්න. (Geolocation unavailable — please search or tap the nearest location on the map.)',
      });
      return;
    }

    setGpsStatus({ state: 'locating', message: 'Detecting GPS location...' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setPinnedLat(lat);
        setPinnedLng(lng);
        setPinnedPlaceId(undefined);
        triggerPan(lat, lng, 17);
        setGpsStatus({
          state: 'success',
          message: `GPS location detected (${lat.toFixed(5)}, ${lng.toFixed(5)}). You can drag the pin to fine-tune.`,
        });
      },
      () => {
        setGpsStatus({
          state: 'error',
          message:
            'GPS හරහා හරියටම ස්ථානය ලබාගැනීමට නොහැකි විය. කරුණාකර ඉහත Search තීරුවෙන් හෝ සිතියම මත ක්ලික් කර ආසන්නතම ස්ථානය Pin කරන්න. (Unable to detect GPS — please search or tap the map to pin the nearest location.)',
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleConfirmSelection = () => {
    if (!isValidCoordinatePair(pinnedLat, pinnedLng)) return;
    const mapUrl = buildGoogleMapsLocationUrl(pinnedLat!, pinnedLng!, pinnedPlaceId);
    onConfirm({
      latitude: pinnedLat!,
      longitude: pinnedLng!,
      mapUrl,
      placeId: pinnedPlaceId,
      formattedAddress: selectedAddressHint || undefined,
    });
    onClose();
  };

  const initialCenter = isValidCoordinatePair(pinnedLat, pinnedLng)
    ? { lat: pinnedLat!, lng: pinnedLng! }
    : DEFAULT_MAP_CENTER;
  const initialZoom = isValidCoordinatePair(pinnedLat, pinnedLng) ? 16 : 8;
  const previewUrl = isValidCoordinatePair(pinnedLat, pinnedLng)
    ? buildGoogleMapsLocationUrl(pinnedLat!, pinnedLng!, pinnedPlaceId)
    : '';

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">{title}</h3>
              <p className="text-xs text-slate-500 truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-xl transition-colors"
            aria-label="Close Google Maps location picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          {/* Mandatory Sinhala + English GPS Fallback Guidance Banner */}
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
            <Navigation className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-0.5 leading-relaxed">
              <p className="font-bold">{SITE_LOCATION_GPS_GUIDANCE.sinhala}</p>
              <p className="text-amber-800">{SITE_LOCATION_GPS_GUIDANCE.english}</p>
            </div>
          </div>

          {!apiKey ? (
            <div className="p-6 rounded-xl bg-rose-50 border border-rose-200 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
              <p className="text-sm font-bold text-rose-800">
                Google Maps API Key is not configured
              </p>
              <p className="text-xs text-rose-700">
                Please configure <code className="font-mono font-bold">VITE_GOOGLE_MAPS_API_KEY</code> in your environment to enable interactive map selection.
              </p>
            </div>
          ) : (
            <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
              {/* Controls Bar: Place Search + GPS + Map Type */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <PlaceSearchBar
                  onSelectPlace={({ lat, lng, placeId, formattedAddress }) => {
                    const roundedLat = Number(lat.toFixed(6));
                    const roundedLng = Number(lng.toFixed(6));
                    setPinnedLat(roundedLat);
                    setPinnedLng(roundedLng);
                    setPinnedPlaceId(placeId);
                    if (formattedAddress) {
                      setSelectedAddressHint(formattedAddress);
                    }
                    setGpsStatus({ state: 'idle' });
                    triggerPan(roundedLat, roundedLng, 16);
                  }}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleUseCurrentGps}
                    disabled={gpsStatus.state === 'locating'}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    {gpsStatus.state === 'locating' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5" />
                    )}
                    Use GPS
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    title="Switch between Street Map and Satellite Hybrid View"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    {mapTypeId === 'roadmap' ? 'Satellite' : 'Map'}
                  </button>
                </div>
              </div>

              {gpsStatus.message && (
                <div
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border ${
                    gpsStatus.state === 'error'
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : gpsStatus.state === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-blue-50 text-blue-800 border-blue-200'
                  }`}
                >
                  {gpsStatus.state === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>{gpsStatus.message}</span>
                </div>
              )}

              {/* Interactive Map Canvas */}
              <div className="relative w-full h-[340px] sm:h-[390px] rounded-xl overflow-hidden border border-slate-300 shadow-inner bg-slate-100">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={initialCenter}
                  defaultZoom={initialZoom}
                  mapTypeId={mapTypeId}
                  gestureHandling="greedy"
                  streetViewControl={false}
                  fullscreenControl={true}
                  mapTypeControl={false}
                  onClick={handleMapClick}
                  style={{ width: '100%', height: '100%' }}
                >
                  <MapViewportController panTarget={panTarget} />
                  {isValidCoordinatePair(pinnedLat, pinnedLng) && (
                    <AdvancedMarker
                      position={{ lat: pinnedLat!, lng: pinnedLng! }}
                      draggable={true}
                      onDragEnd={handleMarkerDragEnd}
                      title="Selected Branch Location (Drag to adjust)"
                    >
                      <Pin
                        background="#2563eb"
                        borderColor="#1e3a8a"
                        glyphColor="#ffffff"
                        scale={1.15}
                      />
                    </AdvancedMarker>
                  )}
                </GoogleMap>

                {!isValidCoordinatePair(pinnedLat, pinnedLng) && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-slate-900/85 text-white text-xs font-semibold shadow-lg pointer-events-none">
                    Click anywhere on the map to drop the branch pin
                  </div>
                )}
              </div>
            </APIProvider>
          )}

          {/* Selected Pin Readout */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {isValidCoordinatePair(pinnedLat, pinnedLng) ? (
              <>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Pinned Coordinates: {formatCoordinatesLabel(pinnedLat!, pinnedLng!)}</span>
                  </div>
                  {selectedAddressHint && (
                    <p className="text-[11px] text-slate-600 truncate">
                      Detected place: {selectedAddressHint}
                    </p>
                  )}
                </div>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-700 text-xs font-semibold text-slate-700 shrink-0 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview Google Maps Link
                </a>
              </>
            ) : (
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No location pinned yet. Click on the map or search a place above.</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isValidCoordinatePair(pinnedLat, pinnedLng)}
            onClick={handleConfirmSelection}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Confirm Map Location
          </button>
        </div>
      </div>
    </div>
  );
};

interface SiteMapLocationPickerFieldProps {
  value: SiteMapLocationValue;
  onChange: (result: SelectedMapLocationResult) => void;
  required?: boolean;
  label?: string;
  modalTitle?: string;
  compact?: boolean;
}

export const SiteMapLocationPickerField: React.FC<SiteMapLocationPickerFieldProps> = ({
  value,
  onChange,
  required = true,
  label = 'Google Maps Pin Location',
  modalTitle = 'Select Branch Location on Google Maps',
  compact = false,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const isPinned = isValidCoordinatePair(value.latitude, value.longitude);
  const mapUrl =
    value.mapUrl ||
    (isPinned ? buildGoogleMapsLocationUrl(value.latitude!, value.longitude!, value.placeId) : '');

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        {required && (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
              isPinned
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            {isPinned ? 'Pinned' : 'Required'}
          </span>
        )}
      </div>

      <div
        className={`rounded-xl border transition-colors ${
          isPinned
            ? 'bg-emerald-50/70 border-emerald-200'
            : 'bg-slate-50 border-slate-200'
        } ${compact ? 'p-2.5' : 'p-3'}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-start gap-2">
            <MapPin
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isPinned ? 'text-emerald-600' : 'text-slate-400'
              }`}
            />
            <div className="min-w-0">
              {isPinned ? (
                <>
                  <p className="text-xs font-bold text-emerald-800">
                    GPS Pin Locked: {formatCoordinatesLabel(value.latitude, value.longitude)}
                  </p>
                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline mt-0.5"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Pinned Google Map Link
                    </a>
                  )}
                </>
              ) : (
                <p className="text-xs font-semibold text-slate-600">
                  No map location pinned yet. Click to select on Google Maps.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 shadow-sm transition-colors cursor-pointer ${
              isPinned
                ? 'bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {isPinned ? 'Change Map Pin' : 'Select on Google Map'}
          </button>
        </div>

        {/* Sinhala + English nearest-location fallback guidance */}
        <p className="text-[11px] text-slate-600 mt-2 pt-2 border-t border-slate-200/70 leading-relaxed">
          <span className="font-semibold text-amber-800">GPS සටහන:</span>{' '}
          {SITE_LOCATION_GPS_GUIDANCE.sinhala}{' '}
          <span className="text-slate-500">({SITE_LOCATION_GPS_GUIDANCE.english})</span>
        </p>
      </div>

      <GoogleMapLocationPickerModal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={modalTitle}
        initialValue={value}
        onConfirm={onChange}
      />
    </div>
  );
};
