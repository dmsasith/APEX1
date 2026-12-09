import React, { useState, useEffect, useMemo } from 'react';
import {
  Sliders,
  X,
  Check,
  Building2,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  Palette,
  AlertTriangle,
  Barcode,
  Usb,
  Camera,
  Volume2,
  RefreshCw,
  Database,
  ChevronDown,
  Briefcase,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import { APP_THEMES } from '../../utils/themeUtils';
import { isSuperAdmin, IndustryType } from '../../types';
import {
  INDUSTRY_OPTION_GROUPS,
  getIndustryProfile,
  validateIndustrySelection,
} from '../../config/industryProfiles';
import { playScanBeep } from '../../utils/barcodeUtils';
import { ALL_WORLD_COUNTRIES, WorldCountryEntry } from '../../utils/worldCountriesData';
import { getDefaultCurrencyForCountry } from '../../utils/countryTimezoneUtils';
import {
  detectActivePhoneCountry,
  enforceCountryPhoneInput,
  analyzeCountryPhone,
} from '../../utils/phoneCountryUtils';
import { PhoneCountryBadge } from './PhoneCountryBadge';
import { SiteMapLocationPickerField } from './GoogleMapLocationPicker';
import { resolveTenantCountry } from '../../utils/focReconciliationUtils';

interface SystemConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemConfigModal: React.FC<SystemConfigModalProps> = ({ isOpen, onClose }) => {
  const {
    config,
    updateConfig,
    currentUser,
    currentTenant,
    activeIndustryType,
    activeIndustryLabel,
    activeItems,
    activeProjects,
    activeProjectTypes,
    activeClients,
    clientFreeIssues,
    activeSites,
    autoGenerateMissingBarcodes,
    firebaseConnected,
  } = useStock();
  const isCentralAdmin = isSuperAdmin(currentUser?.role) || currentUser?.username === 'admin';
  const mainWarehouseSite = activeSites.find((s) => s.isMainWarehouse && !s.isDeleted);

  const [companyName, setCompanyName] = useState(config.companyName || '');
  const [systemName, setSystemName] = useState(config.systemName || '');
  const [industryType, setIndustryType] = useState<IndustryType>(activeIndustryType);
  const [industryLabel, setIndustryLabel] = useState<string>(activeIndustryLabel);
  const [defaultLowStockThreshold, setDefaultLowStockThreshold] = useState<number | ''>(config.defaultLowStockThreshold || 10);
  const defaultTenantCurrency = getDefaultCurrencyForCountry(currentTenant?.country);
  const [currencySymbol, setCurrencySymbol] = useState(config.currencySymbol || defaultTenantCurrency);
  const [address, setAddress] = useState(config.address || '');
  const [hqLatitude, setHqLatitude] = useState<number | undefined>(
    config.hqLatitude ?? mainWarehouseSite?.latitude
  );
  const [hqLongitude, setHqLongitude] = useState<number | undefined>(
    config.hqLongitude ?? mainWarehouseSite?.longitude
  );
  const [hqMapUrl, setHqMapUrl] = useState<string>(
    config.hqMapUrl || mainWarehouseSite?.mapUrl || ''
  );
  const [hqPlaceId, setHqPlaceId] = useState<string | undefined>(
    config.hqPlaceId || mainWarehouseSite?.placeId
  );
  const [phone, setPhone] = useState(config.phone || '');
  const [email, setEmail] = useState(config.email || '');
  const [country, setCountry] = useState<string>(() => resolveTenantCountry(config, currentTenant));
  const [mainCoordinatorName, setMainCoordinatorName] = useState(config.mainCoordinatorName || '');
  const [mainCoordinatorContact, setMainCoordinatorContact] = useState(
    config.mainCoordinatorContact || config.phone || ''
  );
  const [mainCoordinatorEmail, setMainCoordinatorEmail] = useState(
    config.mainCoordinatorEmail || config.email || ''
  );
  const [sltPresetMode, setSltPresetMode] = useState<'auto' | 'enabled' | 'disabled'>(() =>
    config.enableSltAnnex1Preset === true
      ? 'enabled'
      : config.enableSltAnnex1Preset === false
      ? 'disabled'
      : 'auto'
  );
  const [themeId, setThemeId] = useState(config.glassTone || 'sapphire');
  const [usdToLkrRate, setUsdToLkrRate] = useState<number | ''>(config.usdToLkrRate || 332.64);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Barcode & Scanner Settings
  const [barcodeEnabled, setBarcodeEnabled] = useState<boolean>(config.barcodeEnabled !== false);
  const [usbScannerEnabled, setUsbScannerEnabled] = useState<boolean>(config.usbScannerEnabled !== false);
  const [mobileCameraScannerEnabled, setMobileCameraScannerEnabled] = useState<boolean>(config.mobileCameraScannerEnabled !== false);
  const [barcodeAutoSelect, setBarcodeAutoSelect] = useState<boolean>(config.barcodeAutoSelect !== false);
  const [barcodeBeepEnabled, setBarcodeBeepEnabled] = useState<boolean>(config.barcodeBeepEnabled !== false);
  const [barcodeSymbology, setBarcodeSymbology] = useState<'CODE128' | 'CODE39' | 'EAN13'>(config.barcodeSymbology || 'CODE128');
  const [barcodePrefix, setBarcodePrefix] = useState<string>(config.barcodePrefix || 'APX-');
  const [usbScanMaxLatencyMs, setUsbScanMaxLatencyMs] = useState<number | ''>(config.usbScanMaxLatencyMs || 60);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [barcodeSyncNotice, setBarcodeSyncNotice] = useState<string | null>(null);
  const [confirmIndustrySwitch, setConfirmIndustrySwitch] = useState(false);

  const [isCurrencyDropdownOpen, setIsCurrencyDropdownOpen] = useState(false);
  const [currencySearchQuery, setCurrencySearchQuery] = useState('');

  const filteredCurrencies = useMemo(() => {
    const q = currencySearchQuery.trim().toLowerCase();
    if (!q) return ALL_WORLD_COUNTRIES;
    return ALL_WORLD_COUNTRIES.filter(
      (c) =>
        c.defaultCurrency.toLowerCase().includes(q) ||
        c.currencyLabel.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [currencySearchQuery]);

  useEffect(() => {
    if (isOpen) {
      setCompanyName(config.companyName || '');
      setSystemName(config.systemName || '');
      setIndustryType(activeIndustryType);
      setIndustryLabel(activeIndustryLabel);
      setDefaultLowStockThreshold(config.defaultLowStockThreshold || 10);
      setCurrencySymbol(config.currencySymbol || defaultTenantCurrency);
      setAddress(config.address || '');
      setHqLatitude(config.hqLatitude ?? mainWarehouseSite?.latitude);
      setHqLongitude(config.hqLongitude ?? mainWarehouseSite?.longitude);
      setHqMapUrl(config.hqMapUrl || mainWarehouseSite?.mapUrl || '');
      setHqPlaceId(config.hqPlaceId || mainWarehouseSite?.placeId);
      setPhone(config.phone || '');
      setEmail(config.email || '');
      setCountry(resolveTenantCountry(config, currentTenant));
      setMainCoordinatorName(config.mainCoordinatorName || '');
      setMainCoordinatorContact(config.mainCoordinatorContact || config.phone || '');
      setMainCoordinatorEmail(config.mainCoordinatorEmail || config.email || '');
      setSltPresetMode(
        config.enableSltAnnex1Preset === true
          ? 'enabled'
          : config.enableSltAnnex1Preset === false
          ? 'disabled'
          : 'auto'
      );
      setThemeId(config.glassTone || 'sapphire');
      setUsdToLkrRate(config.usdToLkrRate || 332.64);

      setBarcodeEnabled(config.barcodeEnabled !== false);
      setUsbScannerEnabled(config.usbScannerEnabled !== false);
      setMobileCameraScannerEnabled(config.mobileCameraScannerEnabled !== false);
      setBarcodeAutoSelect(config.barcodeAutoSelect !== false);
      setBarcodeBeepEnabled(config.barcodeBeepEnabled !== false);
      setBarcodeSymbology(config.barcodeSymbology || 'CODE128');
      setBarcodePrefix(config.barcodePrefix || 'APX-');
      setUsbScanMaxLatencyMs(config.usbScanMaxLatencyMs || 60);

      setSavedSuccess(false);
      setBarcodeSyncNotice(null);
      setPhoneError(null);
      setConfirmIndustrySwitch(false);
    }
  }, [isOpen, config, activeIndustryType, activeIndustryLabel, mainWarehouseSite?.latitude, mainWarehouseSite?.longitude, mainWarehouseSite?.mapUrl, mainWarehouseSite?.placeId]);

  if (!isOpen) return null;

  const missingBarcodesCount = activeItems.filter((i) => !i.barcode || !i.barcode.trim()).length;
  const activeCountryRule = detectActivePhoneCountry({
    phoneValue: phone,
    tenantCountry: currentTenant?.country,
    currencySymbol,
  });

  const activeFocCount = clientFreeIssues.filter((e) => !e.isDeleted).length;
  const existingDataCount =
    activeItems.length +
    activeProjects.length +
    activeProjectTypes.length +
    activeClients.length +
    activeFocCount;
  const isIndustryChanging =
    industryType !== activeIndustryType ||
    (industryType === 'custom' &&
      industryLabel.trim().toLowerCase() !== activeIndustryLabel.trim().toLowerCase());
  const requiresIndustrySwitchConfirm = isIndustryChanging && existingDataCount > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCentralAdmin) return;
    setPhoneError(null);

    const industryCheck = validateIndustrySelection(industryType, industryLabel);
    if (!industryCheck.valid || !industryCheck.industryType || !industryCheck.industryLabel) {
      setPhoneError(industryCheck.error || 'Please select a valid business industry.');
      return;
    }

    if (requiresIndustrySwitchConfirm && !confirmIndustrySwitch) {
      setPhoneError(
        'Please confirm the Safe Industry Switch checkbox to verify you want to change the workspace industry while keeping all existing records intact.'
      );
      return;
    }

    if (phone.trim()) {
      const check = analyzeCountryPhone(phone, {
        tenantCountry: currentTenant?.country,
        currencySymbol,
      });
      if (!check.isValid) {
        setPhoneError(check.error || 'Invalid phone number length for active country.');
        return;
      }
    }

    updateConfig({
      companyName: companyName.trim(),
      systemName: systemName.trim(),
      country: country.trim() || undefined,
      industryType: industryCheck.industryType,
      industryLabel: industryCheck.industryLabel,
      defaultLowStockThreshold: Math.max(1, Number(defaultLowStockThreshold) || 10),
      currencySymbol: currencySymbol.trim() || defaultTenantCurrency,
      address: address.trim(),
      hqLatitude,
      hqLongitude,
      hqMapUrl: hqMapUrl.trim() || undefined,
      hqPlaceId,
      phone: phone.trim(),
      email: email.trim(),
      mainCoordinatorName: mainCoordinatorName.trim() || undefined,
      mainCoordinatorContact: mainCoordinatorContact.trim() || undefined,
      mainCoordinatorEmail: mainCoordinatorEmail.trim() || undefined,
      enableSltAnnex1Preset:
        sltPresetMode === 'enabled' ? true : sltPresetMode === 'disabled' ? false : undefined,
      glassTone: themeId,
      themeId,
      logoColor: themeId,
      usdToLkrRate: Number(usdToLkrRate) || 332.64,
      barcodeEnabled,
      usbScannerEnabled,
      mobileCameraScannerEnabled,
      barcodeAutoSelect,
      barcodeBeepEnabled,
      barcodeSymbology,
      barcodePrefix: (barcodePrefix || 'APX-').trim().toUpperCase(),
      usbScanMaxLatencyMs: Math.max(20, Math.min(200, Number(usbScanMaxLatencyMs) || 60)),
    });

    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-5 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-white leading-tight">System Settings &amp; Operational Control</h2>
              <p className="text-xs text-slate-400">Super Admin Central Global Configuration &amp; Barcode Sync</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isCentralAdmin ? (
          <div className="p-8 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              System Settings can only be configured by the Super Admin Central.
            </p>
            <button
              onClick={onClose}
              className="mt-4 px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
            {savedSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>System &amp; Barcode settings updated and synced to Firebase!</span>
              </div>
            )}
            {phoneError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{phoneError}</span>
              </div>
            )}

            {/* Section 1: Organization & Identity */}
            <div className="space-y-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Organization Identity</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    placeholder="e.g. Apex Construction & Logistics"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">System Subtitle / Name *</label>
                  <input
                    type="text"
                    required
                    value={systemName}
                    onChange={(e) => setSystemName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    placeholder="e.g. Stock & Site Management System"
                  />
                </div>
              </div>

              {/* Workspace Industry Profile */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Workspace Industry Profile</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${getIndustryProfile(industryType).badgeClasses}`}>
                    {industryType === 'custom'
                      ? industryLabel.trim() || 'Custom Industry'
                      : getIndustryProfile(industryType).label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={industryType === 'custom' ? '' : 'sm:col-span-2'}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Business Industry *
                    </label>
                    <select
                      value={industryType}
                      onChange={(e) => {
                        const next = e.target.value as IndustryType;
                        setIndustryType(next);
                        setConfirmIndustrySwitch(false);
                        setIndustryLabel(
                          next === 'custom'
                            ? industryType === 'custom'
                              ? industryLabel
                              : ''
                            : getIndustryProfile(next).label
                        );
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    >
                      {INDUSTRY_OPTION_GROUPS.map((group) => (
                        <optgroup key={group.id} label={group.label}>
                          {group.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {industryType === 'custom' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Custom Industry Name * (2–60 chars)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={60}
                        value={industryLabel}
                        onChange={(e) => {
                          setIndustryLabel(e.target.value);
                          setConfirmIndustrySwitch(false);
                        }}
                        placeholder="e.g. Medical Supplies, Marine Engineering"
                        className="w-full px-3 py-2 border border-emerald-400 rounded-lg text-xs font-semibold bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {getIndustryProfile(industryType).description} Existing saved projects, items, and stock records are always preserved safely.
                </p>

                {requiresIndustrySwitchConfirm && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                    <div className="flex items-start gap-2 text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-[11px] leading-relaxed">
                        <div className="font-extrabold">
                          Safe Post-Data Industry Switch ({activeIndustryLabel} →{' '}
                          {industryType === 'custom'
                            ? industryLabel.trim() || 'Custom Industry'
                            : getIndustryProfile(industryType).label}
                          )
                        </div>
                        <p className="mt-0.5 text-amber-800">
                          Your workspace already has{' '}
                          <strong>
                            {activeProjects.length} project(s), {activeProjectTypes.length} section(s),{' '}
                            {activeItems.length} item(s), {activeClients.length} client(s)
                            {activeFocCount > 0 ? `, and ${activeFocCount} FOC voucher(s)` : ''}
                          </strong>
                          . Switching industry is <strong>100% non-destructive</strong> — all existing records, categories, custom sections, and FOC history stay intact and accessible. Only new template libraries &amp; default presets will update.
                        </p>
                      </div>
                    </div>
                    <label className="flex items-start gap-2 pt-1 cursor-pointer text-[11px] font-bold text-amber-950">
                      <input
                        type="checkbox"
                        checked={confirmIndustrySwitch}
                        onChange={(e) => setConfirmIndustrySwitch(e.target.checked)}
                        className="mt-0.5 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>
                        Confirm safe industry switch (preserve all existing data &amp; update templates for the new industry).
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" /> Head Office Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    placeholder="e.g. Head Office City, Country"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400" /> Contact Phone
                    </label>
                    <PhoneCountryBadge value={phone} currencyOverride={currencySymbol} />
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) =>
                      setPhone(
                        enforceCountryPhoneInput(e.target.value, {
                          tenantCountry: currentTenant?.country,
                          currencySymbol,
                        })
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    placeholder={activeCountryRule.localPlaceholder}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-slate-400" /> Support Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    placeholder="info@company.com"
                  />
                </div>
              </div>

              <SiteMapLocationPickerField
                compact
                required={false}
                label="Central Head Office / Main Warehouse Google Maps Location (Printed on Reports)"
                modalTitle="Pin Central Head Office Location on Google Maps"
                value={{
                  latitude: hqLatitude,
                  longitude: hqLongitude,
                  mapUrl: hqMapUrl,
                  placeId: hqPlaceId,
                }}
                onChange={(loc) => {
                  setHqLatitude(loc.latitude);
                  setHqLongitude(loc.longitude);
                  setHqMapUrl(loc.mapUrl);
                  setHqPlaceId(loc.placeId);
                  if (!address.trim() && loc.formattedAddress) {
                    setAddress(loc.formattedAddress);
                  }
                }}
              />

              {/* Country, Main Coordinator & Regional Reconciliation Preset */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Operating Country, Main Coordinator &amp; Client FOC Presets
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Used on Client FOC Balance &amp; Regional Reconciliation Workbooks
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Operating Country
                    </label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-900"
                    >
                      <option value="">Select Operating Country...</option>
                      {ALL_WORLD_COUNTRIES.map((c: WorldCountryEntry) => (
                        <option key={c.code} value={c.name}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      SLT Annex 1 Reconciliation Tab Visibility
                    </label>
                    <select
                      value={sltPresetMode}
                      onChange={(e) =>
                        setSltPresetMode(e.target.value as 'auto' | 'enabled' | 'disabled')
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white text-slate-900"
                    >
                      <option value="auto">Auto (Enabled for Sri Lanka · Hidden elsewhere)</option>
                      <option value="enabled">Force Enable SLT Annex 1 Tab</option>
                      <option value="disabled">Hide SLT Annex 1 Tab (Standard Global Only)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Main Coordinator Name
                    </label>
                    <input
                      type="text"
                      value={mainCoordinatorName}
                      onChange={(e) => setMainCoordinatorName(e.target.value)}
                      placeholder="e.g. Eng. Kamal Perera"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Main Coordinator Contact
                    </label>
                    <input
                      type="tel"
                      value={mainCoordinatorContact}
                      onChange={(e) => setMainCoordinatorContact(e.target.value)}
                      placeholder={activeCountryRule.localPlaceholder}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Main Coordinator Email
                    </label>
                    <input
                      type="email"
                      value={mainCoordinatorEmail}
                      onChange={(e) => setMainCoordinatorEmail(e.target.value)}
                      placeholder="coordinator@company.com"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Barcode & Scanner Control (USB HID + Mobile Camera + Firebase Sync) */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Barcode className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Barcode &amp; Scanner Settings (USB &amp; Mobile Camera)</span>
                </h3>
                <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  <span>{firebaseConnected ? 'Firebase Cloud Synced' : 'Local + Cloud Sync'}</span>
                </span>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={barcodeEnabled}
                      onChange={(e) => setBarcodeEnabled(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Barcode className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Enable System-Wide Barcode Scanning</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Activates barcode scanning across Main Stock, Requisitions, Dispatch, Returns &amp; Catalog.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={usbScannerEnabled}
                      onChange={(e) => setUsbScannerEnabled(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Usb className="w-3.5 h-3.5 text-blue-600" />
                        <span>Allow USB / Bluetooth Gun (HID Mode)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Auto-detects rapid hardware barcode gun triggers terminated by Enter/Tab.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mobileCameraScannerEnabled}
                      onChange={(e) => setMobileCameraScannerEnabled(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Allow Mobile Phone Camera Scan</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Enables live rear/front mobile camera barcode scanning.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={barcodeAutoSelect}
                      onChange={(e) => setBarcodeAutoSelect(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">
                        Instant Auto-Select / Auto-Add on Scan
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Immediately selects the matched item or increments quantity (+1) when scanned.
                      </p>
                    </div>
                  </label>
                </div>

                {/* Barcode Format, Prefix, Speed & Audio Row */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Label Symbology</label>
                    <select
                      value={barcodeSymbology}
                      onChange={(e) => setBarcodeSymbology(e.target.value as 'CODE128' | 'CODE39' | 'EAN13')}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-900"
                    >
                      <option value="CODE128">CODE-128 (Standard)</option>
                      <option value="CODE39">CODE-39 (Industrial)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Auto Barcode Prefix</label>
                    <input
                      type="text"
                      value={barcodePrefix}
                      onChange={(e) => setBarcodePrefix(e.target.value.toUpperCase())}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900"
                      placeholder="APX-"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">USB Gun Speed (ms)</label>
                    <input
                      type="number"
                      min={20}
                      max={200}
                      value={usbScanMaxLatencyMs}
                      onChange={(e) => setUsbScanMaxLatencyMs(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Laser Beep Sound</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBarcodeBeepEnabled(!barcodeBeepEnabled)}
                        className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          barcodeBeepEnabled
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-600 border-slate-300'
                        }`}
                      >
                        {barcodeBeepEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => playScanBeep('success', true)}
                        className="p-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 cursor-pointer"
                        title="Test Laser Beep Sound"
                      >
                        <Volume2 className="w-4 h-4 text-emerald-600" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* One-Click Firebase Barcode Sync for Existing Catalog Items */}
                <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Catalog Barcode Status:</span>{' '}
                    {missingBarcodesCount === 0 ? (
                      <span className="text-emerald-700 font-semibold">
                        All {activeItems.length} active items have assigned barcodes synced with Firebase.
                      </span>
                    ) : (
                      <span className="text-amber-700 font-semibold">
                        {missingBarcodesCount} of {activeItems.length} items do not have an explicit barcode yet.
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const res = autoGenerateMissingBarcodes();
                      setBarcodeSyncNotice(
                        res.updatedCount > 0
                          ? `Generated & synced ${res.updatedCount} barcode(s) to Firebase!`
                          : 'All items already have barcodes assigned & synced!'
                      );
                    }}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Sync &amp; Generate Missing Barcodes</span>
                  </button>
                </div>

                {barcodeSyncNotice && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{barcodeSyncNotice}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Stock Control & Theme Defaults */}
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-blue-600" />
                <span>Stock Control &amp; Visual Theme</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Low Stock Alert Level</label>
                  <input
                    type="number"
                    min={1}
                    value={defaultLowStockThreshold}
                    onChange={(e) => setDefaultLowStockThreshold(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-900"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Default minimum quantity for alert</span>
                </div>

                <div className="relative">
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <DollarSign className="w-3 h-3 text-slate-400" /> Currency Symbol &amp; Country
                  </label>
                  <div
                    onClick={() => setIsCurrencyDropdownOpen(!isCurrencyDropdownOpen)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-900 flex items-center justify-between cursor-pointer hover:bg-slate-50 transition"
                  >
                    <span className="truncate">
                      {currencySymbol} ({
                        currencySymbol === '$'
                          ? 'United States Dollar (USD)'
                          : currencySymbol === '€'
                          ? 'Euro (EUR)'
                          : currencySymbol === '£'
                          ? 'British Pound (GBP)'
                          : currencySymbol === 'A$'
                          ? 'Australian Dollar (AUD)'
                          : currencySymbol === 'S$'
                          ? 'Singapore Dollar (SGD)'
                          : ALL_WORLD_COUNTRIES.find((c: WorldCountryEntry) => c.defaultCurrency === currencySymbol || c.currencyLabel.includes(`(${currencySymbol}`))?.name || 'Custom / Global'
                      })
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </div>

                  {isCurrencyDropdownOpen && (
                    <div className="absolute left-0 right-0 mt-1 z-50 bg-white border border-slate-300 rounded-xl shadow-xl overflow-hidden">
                      <div className="p-2 bg-slate-50 border-b border-slate-200">
                        <input
                          type="text"
                          placeholder="Search country, currency symbol (e.g. Rs, $, €)..."
                          value={currencySearchQuery}
                          onChange={(e) => setCurrencySearchQuery(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
                        <div
                          onClick={() => {
                            setCurrencySymbol('Rs.');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇱🇰 Rs. (Sri Lankan Rupee - LKR)</span>
                          {currencySymbol === 'Rs.' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div
                          onClick={() => {
                            setCurrencySymbol('$');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇺🇸 $ (US Dollar - USD)</span>
                          {currencySymbol === '$' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div
                          onClick={() => {
                            setCurrencySymbol('€');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇪🇺 € (Euro - EUR)</span>
                          {currencySymbol === '€' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div
                          onClick={() => {
                            setCurrencySymbol('£');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇬🇧 £ (British Pound - GBP)</span>
                          {currencySymbol === '£' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div
                          onClick={() => {
                            setCurrencySymbol('A$');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇦🇺 A$ (Australian Dollar - AUD)</span>
                          {currencySymbol === 'A$' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div
                          onClick={() => {
                            setCurrencySymbol('S$');
                            setIsCurrencyDropdownOpen(false);
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer text-slate-900"
                        >
                          <span>🇸🇬 S$ (Singapore Dollar - SGD)</span>
                          {currencySymbol === 'S$' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        {filteredCurrencies.map((c) => (
                          <div
                            key={c.code}
                            onClick={() => {
                              setCurrencySymbol(c.defaultCurrency);
                              setIsCurrencyDropdownOpen(false);
                            }}
                            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs hover:bg-slate-100 cursor-pointer text-slate-900 font-medium"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className="shrink-0">{c.flag}</span>
                              <span className="font-extrabold">{c.defaultCurrency}</span>
                              <span className="text-slate-600 truncate">({c.currencyLabel} — {c.name})</span>
                            </div>
                            {currencySymbol === c.defaultCurrency && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                    <Palette className="w-3 h-3 text-slate-400" /> Application Theme
                  </label>
                  <select
                    value={themeId}
                    onChange={(e) => setThemeId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold bg-white text-slate-900"
                  >
                    {Object.entries(APP_THEMES).map(([key, t]) => (
                      <option key={key} value={key}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Exchange Rate (1 USD to LKR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={100}
                  value={usdToLkrRate}
                  onChange={(e) => setUsdToLkrRate(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full sm:w-48 px-3 py-2 border border-slate-300 rounded-lg text-xs font-bold font-mono bg-white text-slate-900"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 italic">
                Apex Developer | System Developed By Sasith Dissanayake
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Save System Settings</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
