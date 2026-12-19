import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  Building2,
  Edit3,
  Check,
  X,
  Bell,
  RotateCcw,
  Sliders,
  ShieldCheck,
  Layers,
  Trash2,
  Award,
  Crown,
  Upload,
  Image as ImageIcon,
  Boxes,
  Factory,
  Cpu,
  Palette,
  ShieldAlert,
  LogOut,
  Zap,
  FileSpreadsheet,
  Barcode,
  ChevronDown,
  Play,
  BookOpen,
  Moon,
} from 'lucide-react';
import { useStock } from '../context/StockContext';
import { useDeviceType } from '../context/DeviceContext';
import { ConfirmModal } from './common/ConfirmModal';
import { RibbonButton, RibbonTone } from './common/RibbonButton';
import { SystemBackupModal } from './backup/SystemBackupModal';
import { SubscriptionModal } from './subscription/SubscriptionModal';
import { UserProfileModal } from './auth/UserProfileModal';
import { EmailVerificationModal } from './auth/EmailVerificationModal';
import { SystemConfigModal } from './common/SystemConfigModal';
import { BarcodeScannerModal } from './common/BarcodeScannerModal';
import { TutorialVideosModal } from './common/TutorialVideosModal';
import { PWAInstallButton } from './common/PWAInstallButton';
import { ApexStoxLogo } from './common/ApexStoxLogo';
import { getThemeConfig, APP_THEMES } from '../utils/themeUtils';
import {
  compressLogoOrSignatureBlob,
  deleteImageAssetFromR2,
  uploadImageAssetToR2,
} from '../utils/r2AssetUploader';

const SystemUserGuideView = lazy(() =>
  import('./landing/SystemUserGuideView').then((m) => ({ default: m.SystemUserGuideView }))
);
import {
  isCentralOrAllSiteAdmin,
  isSuperAdmin,
  isUserAllSites,
  getUserAssignedSiteIds,
  getSubscriptionStatusSummary,
  formatActorDisplayName,
  stripSuperAdminSuffix,
  isGenericSuperAdminName,
  normalizeTutorialVideos,
} from '../types';

interface HeaderProps {
  onOpenPendingRequests?: () => void;
  onOpenRecycleBin?: () => void;
  onReturnToGateway?: () => void;
}

const PRESET_ICONS = [
  { id: 'building', name: 'Building', icon: Building2 },
  { id: 'boxes', name: 'Warehouse / Boxes', icon: Boxes },
  { id: 'factory', name: 'Factory / Yard', icon: Factory },
  { id: 'shield', name: 'Shield / Security', icon: ShieldCheck },
  { id: 'sparkles', name: 'Executive / Award', icon: Award },
  { id: 'cpu', name: 'Industrial / IoT', icon: Cpu },
  { id: 'layers', name: 'Logistics Layers', icon: Layers },
];

const MONOGRAM_COLORS = [
  { id: 'sapphire', bgClass: 'bg-blue-800', borderClass: 'border-amber-400', label: 'Sapphire & Gold' },
  { id: 'emerald', bgClass: 'bg-emerald-700', borderClass: 'border-emerald-400', label: 'Deep Emerald' },
  { id: 'teal', bgClass: 'bg-teal-700', borderClass: 'border-teal-400', label: 'Abyssal Teal' },
  { id: 'indigo', bgClass: 'bg-indigo-700', borderClass: 'border-indigo-400', label: 'Deep Indigo' },
  { id: 'midnight', bgClass: 'bg-[#162b45]', borderClass: 'border-sky-400', label: 'Midnight Obsidian' },
  { id: 'forest', bgClass: 'bg-[#144036]', borderClass: 'border-emerald-400', label: 'Deep Forest Moss' },
  { id: 'velvet', bgClass: 'bg-[#3d1b42]', borderClass: 'border-purple-400', label: 'Deep Velvet Plum' },
  { id: 'espresso', bgClass: 'bg-[#452b1b]', borderClass: 'border-amber-400', label: 'Dark Espresso Bronze' },
  { id: 'rose', bgClass: 'bg-rose-800', borderClass: 'border-rose-400', label: 'Deep Burgundy' },
  { id: 'slate', bgClass: 'bg-slate-700', borderClass: 'border-slate-500', label: 'Titanium' },
  { id: 'matt-black', bgClass: 'bg-[#141416]', borderClass: 'border-zinc-500', label: 'Matt Black' },
];

export const Header: React.FC<HeaderProps> = React.memo(({ onOpenPendingRequests, onOpenRecycleBin, onReturnToGateway }) => {
  const {
    config,
    updateConfig,
    currentUser,
    authUser,
    setViewAsUser,
    logout,
    activeUsers,
    activeSites,
    pendingRequestsCount,
    recycleBinCount,
    firebaseConnected,
    isFirebaseSyncing,
    syncWithFirebaseNow,
    firebaseDbUrl,
    currentTenant,
    superAdminOperatorName,
    setSuperAdminOperatorName,
    actorDisplayName,
    superAdminDisplayLabel,
    needsSuperAdminIdentity,
    platformPricing,
  } = useStock();
  const { isMobileDevice } = useDeviceType();

  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [suggestedExtraSiteSlots, setSuggestedExtraSiteSlots] = useState<number | undefined>(undefined);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showEmailVerifyModal, setShowEmailVerifyModal] = useState(false);
  const [dismissedIdentityPrompt, setDismissedIdentityPrompt] = useState(false);
  const [identityInput, setIdentityInput] = useState('');
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [showTutorialVideosModal, setShowTutorialVideosModal] = useState(false);
  const [isTutorialMinimized, setIsTutorialMinimized] = useState(false);
  const [showUserGuideModal, setShowUserGuideModal] = useState(false);
  const [userGuideModalLang, setUserGuideModalLang] = useState<'en' | 'si'>('en');
  const tutorialVideosCount = normalizeTutorialVideos(platformPricing?.tutorialVideos).length;

  const isAdmin = isCentralOrAllSiteAdmin(currentUser?.role) || currentUser?.username === 'admin' || authUser?.username === 'admin';

  const [isEditingNames, setIsEditingNames] = useState(false);
  const [tempCompanyName, setTempCompanyName] = useState(config.companyName);
  const [tempSystemName, setTempSystemName] = useState(config.systemName);

  const [showLogoModal, setShowLogoModal] = useState(false);
  const [modalCompanyName, setModalCompanyName] = useState(config.companyName);
  const [modalSystemName, setModalSystemName] = useState(config.systemName);
  const [modalLogoType, setModalLogoType] = useState<'icon' | 'image' | 'monogram'>(
    config.logoType || (config.logoImage ? 'image' : 'icon')
  );
  const [modalLogoImage, setModalLogoImage] = useState<string>(config.logoImage || '');
  const [modalLogoIcon, setModalLogoIcon] = useState<string>(config.logoIcon || 'building');
  const [modalLogoMonogram, setModalLogoMonogram] = useState<string>(
    config.logoMonogram || config.companyName.slice(0, 2).toUpperCase()
  );
  const [modalLogoColor, setModalLogoColor] = useState<string>(config.logoColor || 'sapphire');
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const unsavedLogoUrlsRef = useRef<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showBarcodeLookupModal, setShowBarcodeLookupModal] = useState(false);
  const [showToneMenu, setShowToneMenu] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const toneMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTempCompanyName(config.companyName);
    setTempSystemName(config.systemName);
    setModalCompanyName(config.companyName);
    setModalSystemName(config.systemName);
    setModalLogoType(config.logoType || (config.logoImage ? 'image' : 'icon'));
    setModalLogoImage(config.logoImage || '');
    setModalLogoIcon(config.logoIcon || 'building');
    setModalLogoMonogram(config.logoMonogram || config.companyName.slice(0, 2).toUpperCase());
    setModalLogoColor(config.logoColor || 'sapphire');

    if (typeof document !== 'undefined') {
      document.title = `${config.companyName} | ${config.systemName}`;
    }
  }, [config]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const currentTheme = getThemeConfig(config.glassTone);
  const currentThemeId = currentTheme.id;
  const isCentralAdmin = isSuperAdmin(authUser?.role) || authUser?.username === 'admin';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--theme-primary', currentTheme.accentHex);
      document.documentElement.setAttribute('data-theme', currentThemeId);
      document.documentElement.classList.toggle('dark', Boolean(currentTheme.isDark));
    }
  }, [currentTheme, currentThemeId]);

  useEffect(() => {
    const handleOpenSub = (e: Event) => {
      const detail = (e as CustomEvent<{ suggestedExtraSiteSlots?: number }>)?.detail;
      setSuggestedExtraSiteSlots(
        typeof detail?.suggestedExtraSiteSlots === 'number' ? detail.suggestedExtraSiteSlots : undefined
      );
      setShowSubscriptionModal(true);
    };
    window.addEventListener('open-subscription-modal', handleOpenSub);
    return () => window.removeEventListener('open-subscription-modal', handleOpenSub);
  }, []);

  useEffect(() => {
    if (!needsSuperAdminIdentity) {
      setIdentityInput('');
      setIdentityError(null);
    }
  }, [needsSuperAdminIdentity]);

  const handleSaveSuperAdminIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = stripSuperAdminSuffix(identityInput);
    if (!clean || isGenericSuperAdminName(clean)) {
      setIdentityError(
        'Please enter your actual personal Full Name (e.g. Sasith Dissanayake). Generic labels like "System Super Admin" cannot be used for audit logs.'
      );
      return;
    }
    setSuperAdminOperatorName(clean, true);
    setIdentityError(null);
    setDismissedIdentityPrompt(false);
    showStatus(`Signed in for audit logs as: ${clean} (as Super Admin)`);
  };

  useEffect(() => {
    if (!showToneMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (toneMenuRef.current && !toneMenuRef.current.contains(e.target as Node)) {
        setShowToneMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowToneMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showToneMenu]);

  const handleSaveInlineNames = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCentralAdmin) {
      showStatus('Access restricted: Only Super Admin Central can edit company names.');
      setIsEditingNames(false);
      return;
    }
    if (tempCompanyName.trim() && tempSystemName.trim()) {
      updateConfig({
        companyName: tempCompanyName.trim(),
        systemName: tempSystemName.trim(),
      });
      setIsEditingNames(false);
      showStatus('Company & System Name updated and applied.');
    }
  };

  const discardUnsavedLogoUploads = (keepUrl?: string) => {
    const activeTenantId = currentTenant?.id || 'tenant-apex-main';
    unsavedLogoUrlsRef.current.forEach((url) => {
      if (url && url !== keepUrl) {
        void deleteImageAssetFromR2(url, activeTenantId);
      }
    });
    unsavedLogoUrlsRef.current.clear();
  };

  useEffect(() => {
    return () => {
      discardUnsavedLogoUploads();
    };
  }, []);

  const handleCloseLogoModal = () => {
    discardUnsavedLogoUploads();
    setModalLogoImage(config.logoImage || '');
    setModalLogoType(config.logoType || (config.logoImage ? 'image' : 'icon'));
    setShowLogoModal(false);
  };

  const handleOpenLogoModal = () => {
    if (!isCentralAdmin) {
      showStatus('Access restricted: Only Super Admin Central can change Company Identity & Logo.');
      return;
    }
    setShowLogoModal(true);
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      showStatus('Please select a valid image file (WebP, PNG, or JPEG).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showStatus('Selected image exceeds 5MB. Please choose a smaller logo file.');
      return;
    }

    setIsUploadingLogo(true);
    try {
      const activeTenantId = currentTenant?.id || 'tenant-apex-main';
      const compressed = await compressLogoOrSignatureBlob(file, {
        maxWidth: 600,
        maxHeight: 600,
        preserveTransparency: true,
      });
      const uploaded = await uploadImageAssetToR2({
        fileOrBlob: compressed.blob,
        tenantId: activeTenantId,
        category: 'logo',
      });
      if (modalLogoImage && unsavedLogoUrlsRef.current.has(modalLogoImage) && modalLogoImage !== uploaded.url) {
        unsavedLogoUrlsRef.current.delete(modalLogoImage);
        void deleteImageAssetFromR2(modalLogoImage, activeTenantId);
      }
      unsavedLogoUrlsRef.current.add(uploaded.url);
      setModalLogoImage(uploaded.url);
      setModalLogoType('image');
      showStatus(`Company logo optimized (${compressed.sizeKb} KB) & uploaded to cloud storage.`);
    } catch (err) {
      showStatus(err instanceof Error ? err.message : 'Failed to upload company logo.');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalCompanyName.trim()) return;

    const finalLogoImage = modalLogoType === 'image' ? modalLogoImage : '';
    const updatedConfig = {
      companyName: modalCompanyName.trim(),
      systemName: modalSystemName.trim() || 'ApexStox Stock & Site Management System',
      logoType: modalLogoType,
      logoImage: finalLogoImage,
      logoIcon: modalLogoIcon,
      logoMonogram: modalLogoMonogram.trim().toUpperCase(),
      logoColor: modalLogoColor,
    };

    updateConfig(updatedConfig);
    discardUnsavedLogoUploads(finalLogoImage || undefined);
    setShowLogoModal(false);
    showStatus('Company name & logo updated and applied successfully.');
  };

  const assignedHeaderSiteIds = getUserAssignedSiteIds(currentUser, activeSites);
  const assignedHeaderSiteNames = assignedHeaderSiteIds
    .map((sid) => activeSites.find((s) => s.id === sid)?.name)
    .filter((n): n is string => Boolean(n));
  const activeSiteName = isUserAllSites(currentUser)
    ? 'Central HQ / All Sites'
    : assignedHeaderSiteNames.length > 1
    ? `${assignedHeaderSiteNames[0]} +${assignedHeaderSiteNames.length - 1} more`
    : assignedHeaderSiteNames[0] || 'Branch Site';

  return (
    <>
      <div className={`sticky top-0 ${showToneMenu ? 'z-50' : 'z-40'} no-print pt-3 pb-1 px-4 sm:px-5 lg:px-5`}>
        <header className="glass-waterfall-shell main-header-lowpoly relative max-w-[1680px] w-full mx-auto rounded-[22px] text-white border border-white/45 transition-all duration-150">
          {/* Main Top Frosted Glass Row — Synchronized to Active Glass Tone Waterfall */}
          <div className={`glass-waterfall-header rounded-t-[22px] ${currentTheme.waterfallHeaderRow} px-4 sm:px-5 lg:px-6 py-2 min-h-[64px] flex flex-wrap items-center justify-between gap-3 xl:gap-4 transition-colors duration-200`}>
            {/* Zone 1: Theme-Blended ApexStox Wordmark + Stacked Company & System Identity */}
            <div className="relative z-10 flex flex-col justify-center min-w-[190px] sm:min-w-[230px] flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <ApexStoxLogo intervalMs={60_000} />
              </div>

              {!isEditingNames ? (
                <div className="flex flex-col min-w-0 mt-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isCentralAdmin ? (
                      <>
                        <span
                          onClick={handleOpenLogoModal}
                          className="font-bold text-white tracking-tight text-[13.5px] sm:text-[14px] leading-tight whitespace-nowrap cursor-pointer hover:text-amber-100 transition-colors drop-shadow-[0_1px_2px_rgba(10,30,60,0.28)]"
                          title="Click to customize Company Name & Identity"
                        >
                          {config.companyName}
                        </span>
                        <button
                          type="button"
                          onClick={handleOpenLogoModal}
                          className="p-0.5 rounded-md text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                          aria-label="Edit Company Name"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <span className="font-bold text-white tracking-tight text-[13.5px] sm:text-[14px] leading-tight whitespace-nowrap drop-shadow-[0_1px_2px_rgba(10,30,60,0.28)]">
                        {config.companyName}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-amber-100/95 font-semibold truncate leading-tight mt-0.5 drop-shadow-[0_1px_1px_rgba(10,30,60,0.25)]">
                    {config.systemName}
                  </span>
                </div>
            ) : (
              <form onSubmit={handleSaveInlineNames} className={`flex items-center gap-2 ${currentTheme.headerPillBg} p-1.5 rounded-2xl border shadow-lg`}>
                <div className="flex flex-col gap-1">
                  <input
                    type="text"
                    value={tempCompanyName}
                    onChange={(e) => setTempCompanyName(e.target.value)}
                    placeholder="Company Name"
                    className={`${currentTheme.headerInputBg} border border-white/20 rounded-lg px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:outline-none w-48 sm:w-60`}
                    autoFocus
                  />
                  <input
                    type="text"
                    value={tempSystemName}
                    onChange={(e) => setTempSystemName(e.target.value)}
                    placeholder="System Name"
                    className={`${currentTheme.headerInputBg} border border-white/20 rounded-lg px-2.5 py-1 text-[11px] ${currentTheme.accentText} placeholder-slate-400 focus:outline-none w-48 sm:w-60`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <button type="submit" className={`p-1.5 rounded-lg ${currentTheme.primaryCtaBg} text-xs flex items-center justify-center cursor-pointer`} title="Save">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => setIsEditingNames(false)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs flex items-center justify-center cursor-pointer" title="Cancel">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Zone 2: Theme-Synchronized Gradient Triangle-Pill Action Buttons (Always visible on Desktop PC/Laptop) */}
          {!isMobileDevice && (
          <div className="relative z-10 flex flex-wrap items-center justify-end gap-1.5 xl:gap-2 text-xs min-w-0">
            {onReturnToGateway && authUser.username === 'admin' && (
              <RibbonButton
                surface="header"
                size="sm"
                tone="amber"
                icon={Zap}
                active={false}
                onClick={onReturnToGateway}
                title="Return to Developer Portal Gateway"
              >
                Portal Gateway
              </RibbonButton>
            )}

            {/* Subscription Trial Badge & Verify Email Badge (Admin Only) */}
            {isAdmin && currentTenant && (() => {
              const subSummary = getSubscriptionStatusSummary(currentTenant.subscription);
              const ribbonTone: RibbonTone =
                subSummary.isExpired || subSummary.isCanceled
                  ? 'rose'
                  : subSummary.isTrial || subSummary.daysLeft <= 3
                  ? 'amber'
                  : 'emerald';

              return (
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone={ribbonTone}
                  icon={Crown}
                  active={subSummary.isExpired || subSummary.isCanceled || subSummary.daysLeft <= 3}
                  onClick={() => setShowSubscriptionModal(true)}
                  title={
                    subSummary.isCanceled
                      ? `Subscription: ${subSummary.planLabel} (Suspended). Click to view details.`
                      : subSummary.isExpired
                      ? `Subscription: ${subSummary.planLabel} (Expired). Click to renew or upgrade.`
                      : `Subscription: ${subSummary.planLabel} (${subSummary.daysLeft} ${
                          subSummary.daysLeft === 1 ? 'day' : 'days'
                        } remaining). Click to view details.`
                  }
                >
                  {subSummary.badgeText}
                </RibbonButton>
              );
            })()}

            {isAdmin && currentTenant && (
              !currentTenant.emailVerified ? (
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone="orange"
                  icon={ShieldCheck}
                  onClick={() => setShowEmailVerifyModal(true)}
                  title="Verify Email"
                >
                  Verify Email
                </RibbonButton>
              ) : (
                <RibbonButton
                  asDiv
                  surface="header"
                  size="sm"
                  tone="teal"
                  icon={ShieldCheck}
                  active={false}
                  title="Email Verified"
                >
                  Verified
                </RibbonButton>
              )
            )}

            {pendingRequestsCount > 0 && (
              <RibbonButton
                surface="header"
                size="sm"
                tone="orange"
                icon={Bell}
                badge={pendingRequestsCount}
                onClick={onOpenPendingRequests}
                title="Open Pending Stock Requisitions"
              >
                Pending
              </RibbonButton>
            )}

            <PWAInstallButton variant="header-ribbon" />

            {recycleBinCount > 0 && (
              <RibbonButton
                surface="header"
                size="sm"
                tone="rose"
                icon={Trash2}
                active={false}
                badge={recycleBinCount}
                onClick={onOpenRecycleBin}
                title="Open Recycle Bin"
              >
                in Bin
              </RibbonButton>
            )}

            {/* Backup/Flush & Settings - Restricted to Central Admin */}
            {isCentralAdmin && (
              <>
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone="rose"
                  icon={ShieldAlert}
                  active={false}
                  onClick={() => setShowBackupModal(true)}
                  title="Backup & Flush"
                >
                  Backup &amp; Flush
                </RibbonButton>
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone="theme"
                  icon={Sliders}
                  active={false}
                  onClick={() => setShowConfigModal(true)}
                  title="System Settings (Main Admin Only)"
                >
                  Settings
                </RibbonButton>
              </>
            )}

            {/* Tutorial Videos Play Button & Bilingual User Guides (Available to All System Users) */}
            <div className="flex flex-wrap items-center gap-2">
              <RibbonButton
                surface="header"
                size="sm"
                tone="emerald"
                icon={Play}
                iconFill
                badge={tutorialVideosCount > 0 ? tutorialVideosCount : undefined}
                onClick={() => {
                  setShowTutorialVideosModal(true);
                  setIsTutorialMinimized(false);
                }}
                title={
                  showTutorialVideosModal && isTutorialMinimized
                    ? 'Restore Minimized Tutorial Video Window'
                    : 'Watch Step-by-Step System Tutorial Videos'
                }
              >
                {showTutorialVideosModal && isTutorialMinimized ? 'Tutorial (Docked)' : 'Tutorial Videos'}
              </RibbonButton>

              <RibbonButton
                surface="header"
                size="sm"
                tone="sky"
                icon={BookOpen}
                active={false}
                onClick={() => {
                  setUserGuideModalLang('en');
                  setShowUserGuideModal(true);
                }}
                title="Open Complete System User Guide (English)"
              >
                User Guide (EN)
              </RibbonButton>

              <RibbonButton
                surface="header"
                size="sm"
                tone="amber"
                icon={BookOpen}
                active={false}
                onClick={() => {
                  setUserGuideModalLang('si');
                  setShowUserGuideModal(true);
                }}
                title="සිංහල පරිශීලක අත්පොත විවෘත කරන්න (Sinhala User Guide)"
              >
                සිංහල Guide
              </RibbonButton>
            </div>
          </div>
          )}
          </div>

          {/* Row 2: Frosted Theme-Synchronized Sub-Bar matching Navigation Menu Stack */}
          <div className={`glass-waterfall-band rounded-b-[22px] ${currentTheme.waterfallSubBarRow} border-t border-white/25 transition-colors duration-200`}>
            <div className="relative z-10 px-4 sm:px-5 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-2 xl:gap-3 text-xs text-white/90">
              {/* Active User Controls (Left-aligned with Logo & Sidebar) */}
              <div className="flex items-center gap-2 min-w-0 max-w-full flex-wrap">
                <div className="h-8 flex items-center gap-2 bg-slate-950/32 border border-white/30 rounded-xl px-2.5 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] max-w-full min-w-0">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className={`w-6 h-6 rounded-lg ${currentTheme.logoBadgeBg} ${currentTheme.logoBadgeText} font-extrabold text-[10px] flex items-center justify-center shrink-0 cursor-pointer shadow-2xs`}
                  title="Click to edit account profile & email"
                >
                  {(() => {
                    const opName =
                      currentUser?.id === authUser?.id && stripSuperAdminSuffix(superAdminOperatorName)
                        ? stripSuperAdminSuffix(superAdminOperatorName)
                        : stripSuperAdminSuffix(currentUser?.fullName || '');
                    const source = opName || currentUser?.username || 'U';
                    return source.split(/\s+/).filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'U';
                  })()}
                </button>
                <div className="flex items-center gap-1.5 min-w-0">
                  {isCentralAdmin ? (
                    <select
                      value={currentUser.id}
                      onChange={(e) => setViewAsUser(activeUsers.find((u) => u.id === e.target.value)!)}
                      className="bg-transparent text-white font-bold text-xs focus:outline-none cursor-pointer truncate max-w-[230px] sm:max-w-[290px] xl:max-w-[340px]"
                      title={
                        currentUser.id === authUser.id
                          ? superAdminDisplayLabel
                          : formatActorDisplayName(currentUser)
                      }
                    >
                      {activeUsers.map((u) => (
                        <option key={u.id} value={u.id} className="bg-[#09132c] text-white">
                          {u.id === authUser.id
                            ? `★ ${superAdminDisplayLabel}`
                            : isSuperAdmin(u.role) || u.username === 'admin'
                            ? formatActorDisplayName(u)
                            : u.fullName}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="font-bold text-white text-xs truncate max-w-[210px] sm:max-w-[270px]">
                      {actorDisplayName} ({currentUser?.role})
                    </span>
                  )}
                  <span className="text-white/25">·</span>
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(true)}
                    className={`text-[11px] ${currentTheme.accentText} ${currentTheme.accentHoverText} font-bold cursor-pointer hover:underline whitespace-nowrap shrink-0`}
                  >
                    Edit Profile
                  </button>
                  {needsSuperAdminIdentity && (
                    <>
                      <span className="text-white/25">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIdentityError(null);
                          setDismissedIdentityPrompt(false);
                        }}
                        className="text-[11px] bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 border border-amber-400/45 px-2 py-0.5 rounded-lg font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition"
                        title="Confirm your personal name so actions don't appear as generic System Super Admin"
                      >
                        Set Admin Name
                      </button>
                    </>
                  )}
                </div>
              </div>

              <RibbonButton
                surface="header"
                size="sm"
                tone="rose"
                icon={LogOut}
                active={false}
                onClick={logout}
                title="Log Out"
              >
                Log Out
              </RibbonButton>
            </div>

            {/* Status, Scope & Developer Credit */}
            <div className="flex flex-wrap items-center justify-start sm:justify-end gap-2 min-w-0 max-w-full">
              {config.barcodeEnabled !== false && (
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone="theme"
                  icon={Barcode}
                  onClick={() => setShowBarcodeLookupModal(true)}
                  title="Scan Barcode via USB Gun or Mobile Phone Camera to check live stock"
                >
                  Scan Barcode
                </RibbonButton>
              )}

              <div
                className="scope-ui-glass h-8 flex items-center gap-2 xl:gap-2.5 rounded-xl px-3 xl:px-3.5 text-white/95 min-w-0 max-w-full whitespace-nowrap"
                title={`Scope: ${activeSiteName} · Role: ${currentUser.role}`}
              >
                {/* Subtle technical glass accent nodes on left edge */}
                <span
                  aria-hidden="true"
                  className="relative z-10 flex flex-col items-center justify-center gap-0.5 shrink-0 opacity-85"
                >
                  <span className="w-1 h-1 rounded-full bg-white shadow-[0_0_5px_rgba(255,255,255,0.95)]" />
                  <span className="w-[1px] h-2 bg-gradient-to-b from-white/90 to-cyan-200/40" />
                  <span className="w-1 h-1 rounded-full bg-cyan-200/90" />
                </span>

                <Layers className="relative z-10 w-3.5 h-3.5 text-cyan-200 drop-shadow-[0_0_6px_rgba(165,243,252,0.85)] shrink-0" />

                <span className="relative z-10 truncate max-w-[145px] 2xl:max-w-[220px] text-xs tracking-wide drop-shadow-[0_1px_2px_rgba(15,23,42,0.45)]">
                  <span className="text-sky-100/85 font-medium">Scope:</span>{' '}
                  <strong className="text-white font-extrabold tracking-wide">{activeSiteName}</strong>
                </span>

                <span
                  aria-hidden="true"
                  className="relative z-10 w-px h-3.5 bg-gradient-to-b from-transparent via-white/65 to-transparent shrink-0"
                />

                <span className="relative z-10 truncate max-w-[125px] 2xl:max-w-none text-xs tracking-wide drop-shadow-[0_1px_2px_rgba(15,23,42,0.45)]">
                  <span className="text-sky-100/85 font-medium">Role:</span>{' '}
                  <strong className="text-amber-300 font-extrabold">{currentUser.role}</strong>
                </span>
              </div>

              {/* Interactive Glass Tone Color Palette Picker */}
              <div className="relative z-40" ref={toneMenuRef}>
                <RibbonButton
                  surface="header"
                  size="sm"
                  tone="theme"
                  icon={currentTheme.isDark ? Moon : Palette}
                  active={false}
                  onClick={() => setShowToneMenu((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={showToneMenu}
                  title="Switch Glass Tone / Dark Mode Theme"
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      currentTheme.id === 'matt-black'
                        ? 'bg-[#111113] ring-1 ring-zinc-400/70'
                        : `bg-gradient-to-br ${currentTheme.swatchGradient} ring-1 ring-slate-400/60 shadow-xs`
                    } shrink-0`}
                  />
                  <span className="text-[11px] opacity-70 font-semibold hidden 2xl:inline">Theme:</span>
                  <span className="font-bold max-w-[120px] truncate">{currentTheme.name}</span>
                  <ChevronDown className={`w-3.5 h-3.5 opacity-75 transition-transform duration-150 shrink-0 ${showToneMenu ? 'rotate-180' : ''}`} />
                </RibbonButton>

                {showToneMenu && (
                  <div
                    role="listbox"
                    aria-label="Glass Tone Themes"
                    className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-[#070f23]/[0.97] border border-white/25 shadow-[0_24px_54px_-12px_rgba(2,6,18,0.88)] p-2 z-[90]"
                  >
                    <div className="px-2.5 py-1.5 mb-1 border-b border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-200">
                        <Palette className={`w-3.5 h-3.5 ${currentTheme.accentText}`} />
                        <span>Select Workspace Theme</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400">Live Workspace</span>
                    </div>
                    <div className="space-y-1 max-h-96 overflow-y-auto pr-0.5">
                      {Object.values(APP_THEMES).map((t) => {
                        const isSelected = t.id === currentThemeId;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              updateConfig({ glassTone: t.id, themeId: t.id, logoColor: t.id });
                              setShowToneMenu(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                              isSelected
                                ? 'bg-white/14 border border-white/25 text-white shadow-xs'
                                : 'border border-transparent text-slate-200 hover:bg-white/[0.08] hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-full ${
                                  t.id === 'matt-black'
                                    ? 'bg-[#111113] ring-1 ring-zinc-400/70'
                                    : `bg-gradient-to-br ${t.swatchGradient} ring-1 ring-white/45 shadow-xs`
                                } shrink-0 flex items-center justify-center`}
                              >
                                {t.isDark && (
                                  <Moon
                                    className={`w-3 h-3 ${
                                      t.id === 'matt-black' ? 'text-zinc-200' : 'text-purple-200'
                                    }`}
                                  />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-tight truncate flex items-center gap-1.5">
                                  <span>{t.name}</span>
                                  {t.id === 'sapphire' && (
                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                                      Default
                                    </span>
                                  )}
                                  {t.id === 'matt-black' ? (
                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-600">
                                      Matte Dark
                                    </span>
                                  ) : t.isDark ? (
                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/40">
                                      Full Dark
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[10.5px] text-slate-400 leading-tight truncate mt-0.5">
                                  {t.tagline}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className={`w-4 h-4 shrink-0 ${t.accentText}`} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div
                className="flex min-h-8 items-center gap-1.5 bg-slate-950/32 border border-white/30 rounded-xl px-2.5 xl:px-3 py-1 text-[11px] font-bold text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] max-w-full"
                title="Apex Developer | Registration No:"
              >
                <span className="text-amber-300 shrink-0">◆</span>
                <span className="leading-tight break-words sm:whitespace-nowrap">
                  Apex Developer | Registration No:
                </span>
              </div>
            </div>
          </div>
          </div>
        </header>
      </div>

      {/* Modals rendered outside <header> so fixed positioning covers 100% of the screen */}
      {showLogoModal && isCentralAdmin && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="font-bold text-lg text-slate-900">Company Identity & Logo</h3>
              <button type="button" onClick={handleCloseLogoModal} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveBranding} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
                <input type="text" required value={modalCompanyName} onChange={(e) => setModalCompanyName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Application / System Subtitle</label>
                <input
                  type="text"
                  value={modalSystemName}
                  onChange={(e) => currentTenant?.id === 'tenant-apex-main' && setModalSystemName(e.target.value)}
                  readOnly={currentTenant?.id !== 'tenant-apex-main'}
                  className={`w-full px-3 py-2 border border-slate-300 rounded-xl text-sm ${currentTenant?.id !== 'tenant-apex-main' ? 'bg-slate-100 text-slate-500' : ''}`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Logo Image (Optional • Stored on Cloud R2)</label>
                <div className="flex items-center gap-3">
                  {modalLogoImage ? (
                    <div className="relative h-12 w-12 rounded-xl border border-slate-200 bg-slate-50 p-1 flex items-center justify-center shrink-0">
                      <img src={modalLogoImage} alt="Company logo preview" className="max-h-full max-w-full object-contain" />
                      <button
                        type="button"
                        onClick={() => {
                          if (unsavedLogoUrlsRef.current.has(modalLogoImage)) {
                            unsavedLogoUrlsRef.current.delete(modalLogoImage);
                            void deleteImageAssetFromR2(modalLogoImage, currentTenant?.id || 'tenant-apex-main');
                          }
                          setModalLogoImage('');
                          setModalLogoType('icon');
                        }}
                        className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white rounded-full p-0.5 hover:bg-rose-700 cursor-pointer"
                        title="Remove logo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : null}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/webp,image/png,image/jpeg,image/*"
                    onChange={handleLogoFileChange}
                    disabled={isUploadingLogo}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingLogo}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingLogo ? 'Optimizing & Uploading...' : modalLogoImage ? 'Change Logo Image' : 'Upload Logo Image'}</span>
                  </button>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={handleCloseLogoModal} className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={isUploadingLogo} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold">Save & Apply Identity</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showConfigModal && <SystemConfigModal isOpen={showConfigModal} onClose={() => setShowConfigModal(false)} />}
      {showBackupModal && <SystemBackupModal isOpen={showBackupModal} onClose={() => setShowBackupModal(false)} />}
      {showSubscriptionModal && (
        <SubscriptionModal
          isOpen={showSubscriptionModal}
          initialExtraSiteSlots={suggestedExtraSiteSlots}
          onClose={() => {
            setShowSubscriptionModal(false);
            setSuggestedExtraSiteSlots(undefined);
          }}
        />
      )}
      {showProfileModal && <UserProfileModal isOpen={showProfileModal} onClose={() => setShowProfileModal(false)} />}
      {showEmailVerifyModal && <EmailVerificationModal isOpen={showEmailVerifyModal} onClose={() => setShowEmailVerifyModal(false)} />}
      {showBarcodeLookupModal && (
        <BarcodeScannerModal
          isOpen={showBarcodeLookupModal}
          onClose={() => setShowBarcodeLookupModal(false)}
          mode="lookup"
          title="Live Inventory Barcode Lookup (USB & Mobile)"
          subtitle="Scan any item via USB Barcode Gun or Mobile Phone Camera to inspect stock balances"
        />
      )}
      <TutorialVideosModal
        isOpen={showTutorialVideosModal}
        isMinimized={isTutorialMinimized}
        onMinimizeChange={setIsTutorialMinimized}
        onClose={() => {
          setShowTutorialVideosModal(false);
          setIsTutorialMinimized(false);
        }}
      />
      {showUserGuideModal && (
        <div
          className="fixed inset-0 z-[120] bg-gradient-to-br from-[#060f26] via-[#0b1a3d] to-[#060f26] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="System User Guide"
        >
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center text-white/80 text-sm font-semibold">
                Loading ApexStox User Guide...
              </div>
            }
          >
            <SystemUserGuideView
              initialLanguage={userGuideModalLang}
              isInsideWorkspaceModal={true}
              onBackToOverview={() => setShowUserGuideModal(false)}
            />
          </Suspense>
        </div>
      )}

      {/* Personal Super Admin Identity Prompt for already-signed-in generic sessions */}
      {needsSuperAdminIdentity && !dismissedIdentityPrompt && (
        <div className="fixed inset-0 z-[110] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 leading-tight">
                    Confirm Personal Super Admin Identity
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Individual accountability for audit logs &amp; approvals
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedIdentityPrompt(true)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Dismiss for now"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSuperAdminIdentity} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                Currently your actions are recorded under the generic label{' '}
                <strong>"System Super Admin"</strong>. Enter your personal name so all logs, approvals, and vouchers clearly record you individually.
              </div>

              {identityError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {identityError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Acting Super Admin Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={identityInput}
                  onChange={(e) => setIdentityInput(e.target.value)}
                  placeholder="e.g. Sasith Dissanayake / Kamal Perera"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Header &amp; Audit Attribution Preview
                </div>
                <div className="font-extrabold text-slate-900">
                  {stripSuperAdminSuffix(identityInput) && !isGenericSuperAdminName(identityInput)
                    ? `${stripSuperAdminSuffix(identityInput)} (as Super Admin)`
                    : 'Your Name (as Super Admin)'}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDismissedIdentityPrompt(true)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Remind Later
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-800 hover:bg-blue-900 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-amber-300" />
                  <span>Confirm My Name</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
});
