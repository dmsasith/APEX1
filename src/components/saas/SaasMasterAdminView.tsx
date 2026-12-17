import React, { useCallback, useState } from 'react';
import {
  Building2,
  Users2,
  DollarSign,
  Calendar,
  Crown,
  TrendingUp,
  Zap,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  ArrowRight,
  Search,
  Lock,
  Globe,
  RefreshCw,
  Eye,
  Ban,
  ShieldCheck,
  CreditCard,
  FileText,
  Trash2,
  QrCode,
  Upload,
  Check,
  X,
  Edit3,
  Link2,
  Sliders,
  RotateCcw,
  Video,
  Play,
  ArrowUp,
  ArrowDown,
  MessageSquareQuote,
} from 'lucide-react';
import { useStock } from '../../context/StockContext';
import {
  Tenant,
  TenantSubscription,
  DEFAULT_PLATFORM_PRICING,
  computePlatformPricingMetrics,
  getSubscriptionStatusSummary,
  LandingVideoTab,
  normalizeLandingVideos,
  extractYouTubeVideoInfo,
  TutorialVideoItem,
  normalizeTutorialVideos,
  resolveTutorialVideoSource,
  resolveGlobalBankConfig,
} from '../../types';
import {
  SUPPORTED_SUBSCRIPTION_CURRENCIES,
  type FxRatesMap,
  convertUsdToCurrency,
  fetchLiveMultiCurrencyRates,
  formatConvertedCurrency,
  normalizePaymentCurrency,
  readCachedFxSnapshot,
} from '../../utils/subscriptionCurrencyUtils';
import { formatDateTime } from '../../utils/exportUtils';
import { copyTextToClipboard } from '../../utils/clipboardUtils';
import { ConfirmModal } from '../common/ConfirmModal';
import { TenantWorkspaceInspectorModal } from './TenantWorkspaceInspectorModal';
import { TenantPackageEditModal } from './TenantPackageEditModal';
import { TenantWorkspaceEditModal } from './TenantWorkspaceEditModal';
import {
  MasterTestimonialsModerationPanel,
  type TestimonialCounts,
} from './MasterTestimonialsModerationPanel';
import { TablePaginationBar, usePagination, DEFAULT_PAGE_SIZE } from '../common/TablePaginationBar';
import {
  compressQrImageBlob,
  deleteImageAssetFromR2,
  uploadImageAssetToR2,
} from '../../utils/r2AssetUploader';
import {
  resolveTenantIndustry,
  getIndustryBadgeClasses,
} from '../../config/industryProfiles';

export const SaasMasterAdminView: React.FC = () => {
  const {
    tenants,
    currentTenant,
    switchTenant,
    switchToMasterStock,
    updateTenantSubscription,
    updateTenantDetails,
    deleteTenant,
    refreshTenantsFromCloud,
    config,
    updateConfig,
    platformPricing,
    updatePlatformPricing,
  } = useStock();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'trialing' | 'active' | 'expired'>('all');
  const [isSyncingTenants, setIsSyncingTenants] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmDeleteTenant, setConfirmDeleteTenant] = useState<Tenant | null>(null);
  const [inspectingTenant, setInspectingTenant] = useState<Tenant | null>(null);
  const [editingPackageTenant, setEditingPackageTenant] = useState<Tenant | null>(null);
  const [editingWorkspaceTenant, setEditingWorkspaceTenant] = useState<Tenant | null>(null);
  const [showBankSetupModal, setShowBankSetupModal] = useState(false);
  const [isUploadingQr, setIsUploadingQr] = useState(false);
  const unsavedQrUrlsRef = React.useRef<Set<string>>(new Set());
  const [showPricingPanel, setShowPricingPanel] = useState(true);
  const [showVideosPanel, setShowVideosPanel] = useState(true);
  const [showTestimonialsPanel, setShowTestimonialsPanel] = useState(true);
  const [testimonialCounts, setTestimonialCounts] = useState<TestimonialCounts>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });

  const handleTestimonialCountsChange = useCallback((next: TestimonialCounts) => {
    setTestimonialCounts((prev) =>
      prev.total === next.total &&
      prev.pending === next.pending &&
      prev.approved === next.approved &&
      prev.rejected === next.rejected
        ? prev
        : next
    );
  }, []);

  const updatePlatformPricingRef = React.useRef(updatePlatformPricing);
  updatePlatformPricingRef.current = updatePlatformPricing;
  const handleSyncTestimonialsMirror = useCallback(
    (allTestimonials: Parameters<typeof updatePlatformPricing>[0]['landingTestimonials']) => {
      updatePlatformPricingRef.current({ landingTestimonials: allTestimonials }, false);
    },
    []
  );

  const landingVideos = normalizeLandingVideos(platformPricing.landingVideos);
  const [newVideoTabName, setNewVideoTabName] = useState('');
  const [newVideoYoutubeUrl, setNewVideoYoutubeUrl] = useState('');
  const [newVideoSubtitle, setNewVideoSubtitle] = useState('');
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editVideoTabName, setEditVideoTabName] = useState('');
  const [editVideoYoutubeUrl, setEditVideoYoutubeUrl] = useState('');
  const [editVideoSubtitle, setEditVideoSubtitle] = useState('');

  // In-App Header Tutorial Videos Manager State
  const [showTutorialVideosPanel, setShowTutorialVideosPanel] = useState(true);
  const tutorialVideos = normalizeTutorialVideos(platformPricing.tutorialVideos);
  const [newTutTitle, setNewTutTitle] = useState('');
  const [newTutUrl, setNewTutUrl] = useState('');
  const [newTutSubtitle, setNewTutSubtitle] = useState('');
  const [editingTutId, setEditingTutId] = useState<string | null>(null);
  const [editTutTitle, setEditTutTitle] = useState('');
  const [editTutUrl, setEditTutUrl] = useState('');
  const [editTutSubtitle, setEditTutSubtitle] = useState('');

  const pricingMetrics = computePlatformPricingMetrics(platformPricing);

  const [editMonthlyPrice, setEditMonthlyPrice] = useState<string>(
    String(pricingMetrics.monthlyPrice)
  );
  const [editAnnualPrice, setEditAnnualPrice] = useState<string>(
    String(pricingMetrics.annualPrice)
  );
  const [editTrialDays, setEditTrialDays] = useState<string>(
    String(pricingMetrics.trialDays)
  );
  const [editIncludedSiteBranches, setEditIncludedSiteBranches] = useState<string>(
    String(pricingMetrics.includedSiteBranches)
  );
  const [editExtraSiteMonthlyPrice, setEditExtraSiteMonthlyPrice] = useState<string>(
    String(pricingMetrics.extraSiteMonthlyPrice)
  );
  const [syncExistingTenantsOnSave, setSyncExistingTenantsOnSave] = useState<boolean>(true);

  React.useEffect(() => {
    setEditMonthlyPrice(String(pricingMetrics.monthlyPrice));
    setEditAnnualPrice(String(pricingMetrics.annualPrice));
    setEditTrialDays(String(pricingMetrics.trialDays));
    setEditIncludedSiteBranches(String(pricingMetrics.includedSiteBranches));
    setEditExtraSiteMonthlyPrice(String(pricingMetrics.extraSiteMonthlyPrice));
  }, [
    pricingMetrics.monthlyPrice,
    pricingMetrics.annualPrice,
    pricingMetrics.trialDays,
    pricingMetrics.includedSiteBranches,
    pricingMetrics.extraSiteMonthlyPrice,
  ]);

  const draftPricingMetrics = computePlatformPricingMetrics({
    monthlyPrice: parseFloat(editMonthlyPrice) || pricingMetrics.monthlyPrice,
    annualPrice: parseFloat(editAnnualPrice) || pricingMetrics.annualPrice,
    trialDays: parseInt(editTrialDays, 10) || pricingMetrics.trialDays,
    includedSiteBranches: parseInt(editIncludedSiteBranches, 10) || pricingMetrics.includedSiteBranches,
    extraSiteMonthlyPrice:
      editExtraSiteMonthlyPrice !== '' && !Number.isNaN(parseFloat(editExtraSiteMonthlyPrice))
        ? parseFloat(editExtraSiteMonthlyPrice)
        : pricingMetrics.extraSiteMonthlyPrice,
  });

  const resolvedBankConfig = resolveGlobalBankConfig(platformPricing, config);

  const [bankName, setBankName] = useState(resolvedBankConfig.bankName);
  const [bankAccountName, setBankAccountName] = useState(resolvedBankConfig.bankAccountName);
  const [bankAccountNumber, setBankAccountNumber] = useState(resolvedBankConfig.bankAccountNumber);
  const [bankBranchSwift, setBankBranchSwift] = useState(resolvedBankConfig.bankBranchSwift);
  const [bankQrImage, setBankQrImage] = useState(resolvedBankConfig.bankQrImage);
  const [usdToLkrRate, setUsdToLkrRate] = useState<number | ''>(resolvedBankConfig.usdToLkrRate);
  const [liveFxRates, setLiveFxRates] = useState<FxRatesMap>(
    () => readCachedFxSnapshot(resolvedBankConfig.usdToLkrRate || 300).rates
  );
  const [isFetchingRate, setIsFetchingRate] = useState(false);

  // Sync Bank & QR state from Firebase global config whenever the modal is closed
  React.useEffect(() => {
    if (showBankSetupModal) return;
    const latest = resolveGlobalBankConfig(platformPricing, config);
    setBankName(latest.bankName);
    setBankAccountName(latest.bankAccountName);
    setBankAccountNumber(latest.bankAccountNumber);
    setBankBranchSwift(latest.bankBranchSwift);
    setBankQrImage(latest.bankQrImage);
    setUsdToLkrRate(latest.usdToLkrRate);
  }, [
    showBankSetupModal,
    platformPricing.bankUpdatedAt,
    platformPricing.bankName,
    platformPricing.bankAccountName,
    platformPricing.bankAccountNumber,
    platformPricing.bankBranchSwift,
    platformPricing.bankQrImage,
    platformPricing.usdToLkrRate,
    config.bankName,
    config.bankAccountName,
    config.bankAccountNumber,
    config.bankBranchSwift,
    config.bankQrImage,
    config.usdToLkrRate,
  ]);

  const showNotification = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleSaveSubscription = (
    tenantId: string,
    updates: Partial<TenantSubscription>,
    isQueued: boolean
  ) => {
    const targetTenant = tenants.find((t) => t.id === tenantId);
    updateTenantSubscription(tenantId, updates);
    if (isQueued) {
      showNotification(
        `Scheduled upcoming package for ${targetTenant?.companyName || 'tenant'}. Will activate automatically when current plan finishes!`
      );
    } else {
      showNotification(`Subscription package updated and locked for ${targetTenant?.companyName || 'tenant'}!`);
    }
  };

  const handleClearQueuedSubscription = (tenantId: string) => {
    const targetTenant = tenants.find((t) => t.id === tenantId);
    updateTenantSubscription(tenantId, { queuedSubscription: undefined });
    showNotification(`Cancelled scheduled queued package for ${targetTenant?.companyName || 'tenant'}.`);
  };

  // KPI Calculations
  const totalTenants = tenants.length;
  const activePaidTenants = tenants.filter((t) => {
    const s = getSubscriptionStatusSummary(t.subscription);
    return s.isPaidPlan && !s.isExpired;
  });
  const activeMonthlyTenants = activePaidTenants.filter((t) => t.subscription.plan !== 'pro_annual');
  const activeAnnualTenants = activePaidTenants.filter((t) => t.subscription.plan === 'pro_annual');
  const activeTrialTenants = tenants.filter((t) => {
    const s = getSubscriptionStatusSummary(t.subscription);
    return s.isTrial && !s.isExpired;
  });
  const expiredTenants = tenants.filter((t) => getSubscriptionStatusSummary(t.subscription).isExpired);

  const mrr = activePaidTenants.reduce((sum, t) => {
    const extraAddonMonthly =
      Math.max(0, t.subscription.extraSiteSlots || 0) * pricingMetrics.extraSiteMonthlyPrice;
    if (t.subscription.plan === 'pro_annual') {
      const annualVal = t.subscription.annualPrice || pricingMetrics.annualPrice;
      return sum + annualVal / 12 + extraAddonMonthly;
    }
    return sum + (t.subscription.monthlyPrice || pricingMetrics.monthlyPrice) + extraAddonMonthly;
  }, 0);

  const arr = mrr * 12;

  const filteredTenants = tenants.filter((t) => {
    const query = searchQuery.toLowerCase();
    const resolvedIndustry = resolveTenantIndustry(t);
    const matchesSearch =
      (t.companyName || '').toLowerCase().includes(query) ||
      (t.contactEmail || '').toLowerCase().includes(query) ||
      (t.slug || '').toLowerCase().includes(query) ||
      resolvedIndustry.industryLabel.toLowerCase().includes(query);

    const subSummary = getSubscriptionStatusSummary(t.subscription);

    if (filterStatus === 'trialing') {
      return matchesSearch && subSummary.isTrial && !subSummary.isExpired;
    }
    if (filterStatus === 'active') {
      return matchesSearch && subSummary.isPaidPlan && !subSummary.isExpired;
    }
    if (filterStatus === 'expired') {
      return matchesSearch && subSummary.isExpired;
    }
    return matchesSearch;
  });

  const tenantsPagination = usePagination(
    filteredTenants,
    DEFAULT_PAGE_SIZE,
    `${searchQuery}|${filterStatus}`
  );

  const handleExtendTrial = (tenant: Tenant) => {
    const currentExpiryMs = getSubscriptionStatusSummary(tenant.subscription).expiryMs;
    const daysToAdd = pricingMetrics.trialDays || 7;
    const newExpiry = new Date(
      Math.max(Date.now(), currentExpiryMs) + daysToAdd * 24 * 60 * 60 * 1000
    ).toISOString();

    updateTenantSubscription(tenant.id, {
      status: 'trialing',
      trialEndsAt: newExpiry,
    });
    showNotification(`Extended ${daysToAdd}-Day Free Trial for ${tenant.companyName}.`);
  };

  const handleActivatePro = (tenant: Tenant) => {
    const nextBilling = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    updateTenantSubscription(tenant.id, {
      plan: 'pro_monthly',
      status: 'active',
      monthlyPrice: pricingMetrics.monthlyPrice,
      billingCycle: 'monthly',
      paymentMethodStatus: 'active',
      lastBillingDate: new Date().toISOString(),
      nextBillingDate: nextBilling,
      trialEndsAt: nextBilling,
    });
    showNotification(
      `Activated Monthly Pro Subscription ($${pricingMetrics.monthlyPriceFormatted}/mo) for ${tenant.companyName}!`
    );
  };

  const handleActivateAnnual = (tenant: Tenant) => {
    const nextBilling = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    updateTenantSubscription(tenant.id, {
      plan: 'pro_annual',
      status: 'active',
      monthlyPrice: pricingMetrics.annualMonthlyEquivalent,
      annualPrice: pricingMetrics.annualPrice,
      billingCycle: 'annual',
      paymentMethodStatus: 'active',
      lastBillingDate: new Date().toISOString(),
      nextBillingDate: nextBilling,
      trialEndsAt: nextBilling,
    });
    showNotification(
      `Activated Annual Pro Subscription ($${pricingMetrics.annualPriceFormatted}/yr) for ${tenant.companyName}!`
    );
  };

  const handleToggleActive = (tenant: Tenant) => {
    updateTenantSubscription(tenant.id, {
      status: tenant.subscription.status === 'canceled' ? 'active' : 'canceled',
    });
    showNotification(
      `Workspace for ${tenant.companyName} has been ${
        tenant.subscription.status === 'canceled' ? 'Re-activated' : 'Suspended'
      }.`
    );
  };

  const pendingBankSlipsTenants = tenants.filter(
    (t) => t.subscription.pendingBankPayment && t.subscription.pendingBankPayment.status === 'pending'
  );

  const handleApproveBankSlip = (tenant: Tenant) => {
    const pending = tenant.subscription.pendingBankPayment;
    if (!pending) return;

    const isAnnual = pending.planRequested === 'pro_annual' || pending.billingCycle === 'annual';
    const plan = isAnnual ? 'pro_annual' : 'pro_monthly';
    const resolvedExtraSiteSlots =
      typeof pending.extraSiteSlotsRequested === 'number'
        ? Math.max(0, Math.round(pending.extraSiteSlotsRequested))
        : Math.max(0, tenant.subscription.extraSiteSlots || 0);

    const existingExpiryIso =
      tenant.subscription.nextBillingDate || tenant.subscription.trialEndsAt || '';
    const existingExpiryMs = existingExpiryIso ? new Date(existingExpiryIso).getTime() : NaN;
    const isProratedAddonApproval =
      pending.paymentType === 'extra_site_addon' &&
      tenant.subscription.status === 'active' &&
      Number.isFinite(existingExpiryMs) &&
      existingExpiryMs > Date.now();

    const nextBilling = isProratedAddonApproval
      ? existingExpiryIso
      : new Date(Date.now() + (isAnnual ? 365 : 30) * 24 * 60 * 60 * 1000).toISOString();

    updateTenantSubscription(tenant.id, {
      plan,
      status: 'active',
      monthlyPrice: isAnnual ? pricingMetrics.annualMonthlyEquivalent : pricingMetrics.monthlyPrice,
      annualPrice: isAnnual ? pricingMetrics.annualPrice : undefined,
      billingCycle: isAnnual ? 'annual' : 'monthly',
      extraSiteSlots: resolvedExtraSiteSlots,
      paymentMethodStatus: 'active',
      ...(isProratedAddonApproval
        ? {}
        : {
            lastBillingDate: new Date().toISOString(),
            nextBillingDate: nextBilling,
            trialEndsAt: nextBilling,
          }),
      ...(pending.currency
        ? {
            preferredPaymentCurrency: normalizePaymentCurrency(pending.currency),
            lastPaymentCurrency: normalizePaymentCurrency(pending.currency),
          }
        : {}),
      ...(typeof pending.paidAmount === 'number'
        ? { lastPaymentCurrencyAmount: pending.paidAmount }
        : {}),
      ...(typeof pending.exchangeRateUsed === 'number'
        ? { lastPaymentFxRate: pending.exchangeRateUsed }
        : {}),
      pendingBankPayment: {
        ...pending,
        status: 'approved',
        approvedAt: new Date().toISOString(),
      },
    });

    showNotification(
      isProratedAddonApproval
        ? `Approved Prorated Extra Branch Bank Slip for ${tenant.companyName}! Unlocked ${resolvedExtraSiteSlots} total extra site(s) until ${formatDateTime(nextBilling)}.`
        : `Approved Bank Deposit Slip for ${tenant.companyName}! ${
            isAnnual
              ? `Pro Annual ($${pricingMetrics.annualPriceFormatted}/yr)`
              : `Pro Monthly ($${pricingMetrics.monthlyPriceFormatted}/mo)`
          }${resolvedExtraSiteSlots > 0 ? ` + ${resolvedExtraSiteSlots} Extra Site(s)` : ''} subscription activated.`
    );
  };

  const handleRejectBankSlip = (tenant: Tenant) => {
    updateTenantSubscription(tenant.id, {
      pendingBankPayment: undefined,
    });
    showNotification(`Bank slip request rejected for ${tenant.companyName}.`);
  };

  const fetchLiveRate = async () => {
    setIsFetchingRate(true);
    try {
      const snap = await fetchLiveMultiCurrencyRates({
        forceRefresh: true,
        fallbackLkrRate: Number(usdToLkrRate || 300),
      });
      setLiveFxRates(snap.rates);
      setUsdToLkrRate(snap.rates.LKR);
      if (snap.isLive) {
        showNotification(`Synced live FX rates: $1 USD = Rs. ${snap.rates.LKR} LKR · €${snap.rates.EUR} · £${snap.rates.GBP}`);
      }
    } catch (err) {
      console.warn('Failed to fetch live rate:', err);
    } finally {
      setIsFetchingRate(false);
    }
  };

  React.useEffect(() => {
    fetchLiveRate();
  }, []);

  const discardUnsavedQrUploads = (keepUrl?: string) => {
    unsavedQrUrlsRef.current.forEach((url) => {
      if (url && url !== keepUrl) {
        void deleteImageAssetFromR2(url, 'master');
      }
    });
    unsavedQrUrlsRef.current.clear();
  };

  React.useEffect(() => {
    return () => {
      discardUnsavedQrUploads();
    };
  }, []);

  const handleCloseBankSetupModal = () => {
    discardUnsavedQrUploads();
    const savedBank = resolveGlobalBankConfig(platformPricing, config);
    setBankQrImage(savedBank.bankQrImage || '');
    setShowBankSetupModal(false);
  };

  const handleSaveBankSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const bankUpdatedAt = new Date().toISOString();
    const previousSavedQr = resolveGlobalBankConfig(platformPricing, config).bankQrImage || '';
    const nextQr = bankQrImage.trim();
    const bankData = {
      bankName: bankName.trim(),
      bankAccountName: bankAccountName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankBranchSwift: bankBranchSwift.trim(),
      bankQrImage: nextQr,
      usdToLkrRate: Number(usdToLkrRate) || 332.64,
    };

    // 1. Save globally to Firebase RTDB via platformPricing so ALL tenants & devices stay in sync permanently
    updatePlatformPricing(
      {
        ...bankData,
        bankUpdatedAt,
      },
      false
    );

    // 2. Save to global localStorage cache & Master tenant config
    try {
      localStorage.setItem(
        'apex_master_bank_config_v1',
        JSON.stringify({ ...bankData, bankUpdatedAt })
      );
    } catch (err) {
      console.warn('Failed to save master bank config locally:', err);
    }

    updateConfig(bankData);
    discardUnsavedQrUploads(nextQr || undefined);
    if (previousSavedQr && previousSavedQr !== nextQr) {
      void deleteImageAssetFromR2(previousSavedQr, 'master');
    }
    setShowBankSetupModal(false);
    showNotification('SaaS Payment QR & Bank Transfer Details saved to Cloud and synced across all tenants!');
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!file.type.startsWith('image/')) {
      showNotification('Please select a valid QR image file (PNG, WebP, or JPEG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showNotification('Selected QR image exceeds 5MB limit. Please choose a smaller image.');
      return;
    }

    setIsUploadingQr(true);
    try {
      const compressed = await compressQrImageBlob(file);
      const uploaded = await uploadImageAssetToR2({
        fileOrBlob: compressed.blob,
        tenantId: 'master',
        category: 'qr',
      });
      if (bankQrImage && unsavedQrUrlsRef.current.has(bankQrImage) && bankQrImage !== uploaded.url) {
        unsavedQrUrlsRef.current.delete(bankQrImage);
        void deleteImageAssetFromR2(bankQrImage, 'master');
      }
      unsavedQrUrlsRef.current.add(uploaded.url);
      setBankQrImage(uploaded.url);
      showNotification(`Bank QR optimized (${compressed.sizeKb} KB) & uploaded to Cloud R2!`);
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Failed to upload Bank QR image.');
    } finally {
      setIsUploadingQr(false);
    }
  };

  const handleSavePricingPlans = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMonthly = parseFloat(editMonthlyPrice);
    const parsedAnnual = parseFloat(editAnnualPrice);
    const parsedTrialDays = parseInt(editTrialDays, 10);
    const parsedIncludedBranches = parseInt(editIncludedSiteBranches, 10);
    const parsedExtraSitePrice = parseFloat(editExtraSiteMonthlyPrice);

    if (Number.isNaN(parsedMonthly) || parsedMonthly <= 0) {
      showNotification('Please enter a valid Pro Monthly price greater than $0.');
      return;
    }
    if (Number.isNaN(parsedAnnual) || parsedAnnual <= 0) {
      showNotification('Please enter a valid Pro Annual price greater than $0.');
      return;
    }
    if (Number.isNaN(parsedTrialDays) || parsedTrialDays < 1) {
      showNotification('Please enter a valid Free Trial duration (at least 1 day).');
      return;
    }
    if (Number.isNaN(parsedIncludedBranches) || parsedIncludedBranches < 1) {
      showNotification('Included Site Branches must be at least 1.');
      return;
    }
    if (Number.isNaN(parsedExtraSitePrice) || parsedExtraSitePrice < 0) {
      showNotification('Extra Site Branch monthly price cannot be negative.');
      return;
    }

    updatePlatformPricing(
      {
        monthlyPrice: Number(parsedMonthly.toFixed(2)),
        annualPrice: Number(parsedAnnual.toFixed(2)),
        trialDays: Math.round(parsedTrialDays),
        includedSiteBranches: Math.round(parsedIncludedBranches),
        extraSiteMonthlyPrice: Number(parsedExtraSitePrice.toFixed(2)),
      },
      syncExistingTenantsOnSave
    );

    showNotification(
      `Subscription Plan Prices & Branch Quotas updated globally ($${parsedMonthly.toFixed(2)}/mo · $${parsedAnnual.toFixed(2)}/yr · ${Math.round(parsedIncludedBranches)} Base Sites + $${parsedExtraSitePrice.toFixed(2)}/mo extra)!`
    );
  };

  const handleAddLandingVideo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newVideoTabName.trim();
    const cleanUrl = newVideoYoutubeUrl.trim();
    const cleanSubtitle = newVideoSubtitle.trim();

    if (!cleanName) {
      showNotification('Please enter a Tab Name (e.g. Work Flow, Site Dispatch Guide).');
      return;
    }
    if (!extractYouTubeVideoInfo(cleanUrl)) {
      showNotification('Please enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...).');
      return;
    }

    const newEntry: LandingVideoTab = {
      id: `vid-${Date.now().toString(36)}`,
      tabName: cleanName,
      youtubeUrl: cleanUrl,
      subtitle: cleanSubtitle,
      createdAt: new Date().toISOString(),
    };

    const nextVideos = [...landingVideos, newEntry];
    updatePlatformPricing({ landingVideos: nextVideos }, false);
    setNewVideoTabName('');
    setNewVideoYoutubeUrl('');
    setNewVideoSubtitle('');
    showNotification(`Added new Landing Page video tab "${cleanName}" and synced live!`);
  };

  const handleStartEditVideo = (video: LandingVideoTab) => {
    setEditingVideoId(video.id);
    setEditVideoTabName(video.tabName);
    setEditVideoYoutubeUrl(video.youtubeUrl);
    setEditVideoSubtitle(video.subtitle || '');
  };

  const handleSaveEditVideo = (videoId: string) => {
    const cleanName = editVideoTabName.trim();
    const cleanUrl = editVideoYoutubeUrl.trim();
    const cleanSubtitle = editVideoSubtitle.trim();

    if (!cleanName) {
      showNotification('Tab Name cannot be empty.');
      return;
    }
    if (cleanUrl && !extractYouTubeVideoInfo(cleanUrl)) {
      showNotification('Entered URL is not a valid YouTube link. Leave blank or paste a valid YouTube link.');
      return;
    }

    const nextVideos = landingVideos.map((v) =>
      v.id === videoId
        ? { ...v, tabName: cleanName, youtubeUrl: cleanUrl, subtitle: cleanSubtitle }
        : v
    );
    updatePlatformPricing({ landingVideos: nextVideos }, false);
    setEditingVideoId(null);
    showNotification(`Updated Landing Page video tab "${cleanName}"!`);
  };

  const handleMoveVideoTab = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= landingVideos.length) return;
    const nextVideos = [...landingVideos];
    const [moved] = nextVideos.splice(index, 1);
    nextVideos.splice(targetIdx, 0, moved);
    updatePlatformPricing({ landingVideos: nextVideos }, false);
    showNotification(`Moved "${moved.tabName}" tab ${direction === -1 ? 'up' : 'down'}.`);
  };

  const handleDeleteLandingVideo = (video: LandingVideoTab) => {
    if (landingVideos.length <= 1) {
      showNotification('At least one video tab must remain on the Landing Page.');
      return;
    }
    const nextVideos = landingVideos.filter((v) => v.id !== video.id);
    updatePlatformPricing({ landingVideos: nextVideos }, false);
    if (editingVideoId === video.id) {
      setEditingVideoId(null);
    }
    showNotification(`Removed "${video.tabName}" tab from Landing Page.`);
  };

  // ==================== IN-APP TUTORIAL VIDEOS CRUD HANDLERS ====================
  const handleAddTutorialVideo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTutTitle.trim();
    const cleanUrl = newTutUrl.trim();
    const cleanSubtitle = newTutSubtitle.trim();

    if (!cleanTitle) {
      showNotification('Please enter a Tutorial Video Name / Title.');
      return;
    }
    const resolved = resolveTutorialVideoSource(cleanUrl);
    if (resolved.kind === 'invalid') {
      showNotification('Please paste a valid Video Link (YouTube, Vimeo, Google Drive, or MP4 URL).');
      return;
    }

    const newItem: TutorialVideoItem = {
      id: `tut-${Date.now().toString(36)}`,
      title: cleanTitle,
      videoUrl: cleanUrl,
      subtitle: cleanSubtitle,
      createdAt: new Date().toISOString(),
    };

    const nextList = [...tutorialVideos, newItem];
    updatePlatformPricing({ tutorialVideos: nextList }, false);
    setNewTutTitle('');
    setNewTutUrl('');
    setNewTutSubtitle('');
    showNotification(`Added Tutorial Video #${nextList.length}: "${cleanTitle}" and synced to all workspaces!`);
  };

  const handleStartEditTutorialVideo = (vid: TutorialVideoItem) => {
    setEditingTutId(vid.id);
    setEditTutTitle(vid.title);
    setEditTutUrl(vid.videoUrl);
    setEditTutSubtitle(vid.subtitle || '');
  };

  const handleSaveEditTutorialVideo = (vidId: string) => {
    const cleanTitle = editTutTitle.trim();
    const cleanUrl = editTutUrl.trim();
    const cleanSubtitle = editTutSubtitle.trim();

    if (!cleanTitle) {
      showNotification('Tutorial Video Name cannot be empty.');
      return;
    }
    if (resolveTutorialVideoSource(cleanUrl).kind === 'invalid') {
      showNotification('Please enter a valid Video Link.');
      return;
    }

    const nextList = tutorialVideos.map((v) =>
      v.id === vidId
        ? { ...v, title: cleanTitle, videoUrl: cleanUrl, subtitle: cleanSubtitle }
        : v
    );
    updatePlatformPricing({ tutorialVideos: nextList }, false);
    setEditingTutId(null);
    showNotification(`Updated Tutorial Video "${cleanTitle}"!`);
  };

  const handleMoveTutorialVideo = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tutorialVideos.length) return;
    const nextList = [...tutorialVideos];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIdx, 0, moved);
    updatePlatformPricing({ tutorialVideos: nextList }, false);
    showNotification(`Moved "${moved.title}" to #${targetIdx + 1}.`);
  };

  const handleDeleteTutorialVideo = (vid: TutorialVideoItem) => {
    const nextList = tutorialVideos.filter((v) => v.id !== vid.id);
    updatePlatformPricing({ tutorialVideos: nextList }, false);
    if (editingTutId === vid.id) setEditingTutId(null);
    showNotification(`Removed Tutorial Video "${vid.title}".`);
  };

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <Crown className="w-3 h-3" />
                <span>Platform Owner Control Panel</span>
              </span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              SaaS Multi-Tenant Master Management
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Monitor registered company workspaces, customize subscription plan prices, verify bank payment slips, manage trials, and track MRR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPricingPanel((prev) => !prev)}
              className={`px-3.5 py-2.5 font-bold rounded-xl text-xs transition border flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer ${
                showPricingPanel
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-emerald-500/30'
              }`}
              title="Customize Pro Monthly, Pro Annual & Free Trial Pricing Across the Entire Platform"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Subscription Plans &amp; Pricing (${pricingMetrics.monthlyPriceFormatted} / ${pricingMetrics.annualPriceClean})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVideosPanel((prev) => !prev)}
              className={`px-3.5 py-2.5 font-bold rounded-xl text-xs transition border flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer ${
                showVideosPanel
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-sky-300 border-sky-500/30'
              }`}
              title="Manage YouTube Video Tabs Shown on the Landing Page"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Landing Page Videos ({landingVideos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTutorialVideosPanel((prev) => !prev)}
              className={`px-3.5 py-2.5 font-bold rounded-xl text-xs transition border flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer ${
                showTutorialVideosPanel
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-emerald-500/30'
              }`}
              title="Manage In-App Tutorial Videos Shown in Workspace Header"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Tutorial Videos ({tutorialVideos.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTestimonialsPanel((prev) => !prev)}
              className={`px-3.5 py-2.5 font-bold rounded-xl text-xs transition border flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer ${
                showTestimonialsPanel
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border-amber-500/35'
              }`}
              title="Review & Approve Tenant Testimonials for the Landing Page"
            >
              <MessageSquareQuote className="w-3.5 h-3.5" />
              <span>Testimonials ({testimonialCounts.approved})</span>
              {testimonialCounts.pending > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                  {testimonialCounts.pending} Pending
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowBankSetupModal(true)}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold rounded-xl text-xs transition border border-amber-500/30 flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
              title="Configure Bank Account Details & Scan QR Image"
            >
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <span>Configure Bank &amp; QR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                switchToMasterStock();
                window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'dashboard' }));
                showNotification('Switched directly to Apex Developer Master Stock.');
              }}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
              title="Go directly to Apex Developer Master Stock Manager"
            >
              <Zap className="w-3.5 h-3.5 fill-white" />
              <span>Open My ApexStox</span>
            </button>

            <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-right">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                Current Active Workspace
              </div>
              <div className="text-xs font-bold text-emerald-400 flex items-center justify-end gap-1 mt-0.5">
                <Building2 className="w-3.5 h-3.5" />
                <span>{currentTenant.companyName}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-700/80 rounded-xl text-emerald-300 text-xs font-bold flex items-center gap-2 shadow-lg animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== PLATFORM SUBSCRIPTION PLANS & PRICING CONTROL PANEL ==================== */}
      {showPricingPanel && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-500/60 rounded-2xl p-5 sm:p-6 text-white shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white">
                    Global Subscription Plans &amp; Dynamic Pricing Control
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Live Real-Time Sync
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Any price or trial duration change saved here automatically updates the <strong>Landing Page Pricing Cards</strong>, <strong>Global 34-Feature Comparison Matrix</strong>, <strong>Signup Modal</strong>, <strong>Tenant Billing &amp; QR Modal</strong>, and <strong>Official Invoices</strong>.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSavePricingPlans} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Pro Monthly Price Input */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" />
                    <span>Pro Monthly Plan Price (USD)</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">Per Month</span>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-black text-emerald-400 font-mono">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.50"
                    required
                    value={editMonthlyPrice}
                    onChange={(e) => setEditMonthlyPrice(e.target.value)}
                    className="w-full pl-8 pr-16 py-2.5 bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-xl text-base font-black font-mono text-white focus:outline-none"
                  />
                  <span className="absolute right-3 text-xs font-bold text-slate-400">/ month</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                  <span>12 Months at Monthly Rate:</span>
                  <strong className="text-slate-200 font-mono">${draftPricingMetrics.fullYearAtMonthlyRate.toFixed(2)}/yr</strong>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>LKR Equivalent (@ Rs.{Number(usdToLkrRate || 332.64).toFixed(2)}):</span>
                  <strong className="text-emerald-300 font-mono">
                    Rs. {Math.round(draftPricingMetrics.monthlyPrice * (Number(usdToLkrRate) || 332.64)).toLocaleString()}/mo
                  </strong>
                </div>
              </div>

              {/* 2. Pro Annual VIP Price Input */}
              <div className="bg-slate-950/90 border border-amber-500/40 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-amber-400 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Pro Annual VIP Price (USD)</span>
                  </label>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black border border-amber-500/30">
                    Save {draftPricingMetrics.annualSavingsPercent}%
                  </span>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-black text-amber-400 font-mono">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1.00"
                    required
                    value={editAnnualPrice}
                    onChange={(e) => setEditAnnualPrice(e.target.value)}
                    className="w-full pl-8 pr-16 py-2.5 bg-slate-900 border border-amber-500/50 focus:border-amber-400 rounded-xl text-base font-black font-mono text-amber-300 focus:outline-none"
                  />
                  <span className="absolute right-3 text-xs font-bold text-slate-400">/ year</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1">
                  <span>Monthly Breakdown &amp; Savings:</span>
                  <strong className="text-amber-300 font-mono">
                    ~${draftPricingMetrics.annualMonthlyEquivalentFormatted}/mo (Save ${draftPricingMetrics.annualSavingsFormatted})
                  </strong>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>LKR Equivalent (@ Rs.{Number(usdToLkrRate || 332.64).toFixed(2)}):</span>
                  <strong className="text-amber-300 font-mono">
                    Rs. {Math.round(draftPricingMetrics.annualPrice * (Number(usdToLkrRate) || 332.64)).toLocaleString()}/yr
                  </strong>
                </div>
              </div>

              {/* 3. Free Trial Days & Live Preview */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Free Trial Period Duration</span>
                    </label>
                    <span className="text-[10px] font-mono text-slate-400">$0 Risk-Free</span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      step="1"
                      min="1"
                      max="90"
                      required
                      value={editTrialDays}
                      onChange={(e) => setEditTrialDays(e.target.value)}
                      className="w-full pl-3.5 pr-16 py-2.5 bg-slate-900 border border-slate-700 focus:border-sky-400 rounded-xl text-base font-black font-mono text-white focus:outline-none"
                    />
                    <span className="absolute right-3.5 text-xs font-bold text-slate-400">Days</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 space-y-1">
                  <div className="font-bold text-white flex items-center justify-between">
                    <span>Landing Page &amp; Comparison Preview:</span>
                    <span className="text-emerald-400 font-mono">LIVE</span>
                  </div>
                  <div>
                    • Card 1: <strong>{draftPricingMetrics.trialDays}-Day Free Trial ($0)</strong>
                  </div>
                  <div>
                    • Card 2: <strong>${draftPricingMetrics.monthlyPriceFormatted}/mo</strong>
                  </div>
                  <div>
                    • Card 3: <strong>${draftPricingMetrics.annualPriceFormatted}/yr (Save {draftPricingMetrics.annualSavingsPercent}%)</strong>
                  </div>
                  <div>
                    • Branch Limit: <strong>{draftPricingMetrics.includedSiteBranches} Sites (+${draftPricingMetrics.extraSiteMonthlyPriceClean}/mo extra)</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Branch Quota & Extra Site Add-On Pricing */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-teal-400 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Included Base Site Branches (Per Tenant)</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">+1 Central HQ Free</span>
                </div>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max="500"
                    required
                    value={editIncludedSiteBranches}
                    onChange={(e) => setEditIncludedSiteBranches(e.target.value)}
                    className="w-full pl-3.5 pr-24 py-2.5 bg-slate-900 border border-slate-700 focus:border-teal-400 rounded-xl text-base font-black font-mono text-white focus:outline-none"
                  />
                  <span className="absolute right-3.5 text-xs font-bold text-slate-400">Site Branches</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Users &amp; Field Teams stay <strong>100% Unlimited</strong>; regional site branches beyond{' '}
                  <strong className="text-white">{draftPricingMetrics.includedSiteBranches}</strong> require paid extra-site slots.
                </div>
              </div>

              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Extra Site Branch Add-On Price (USD)</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">Per Additional Branch / Mo</span>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-black text-emerald-400 font-mono">$</span>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    required
                    value={editExtraSiteMonthlyPrice}
                    onChange={(e) => setEditExtraSiteMonthlyPrice(e.target.value)}
                    className="w-full pl-8 pr-28 py-2.5 bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-xl text-base font-black font-mono text-emerald-300 focus:outline-none"
                  />
                  <span className="absolute right-3.5 text-xs font-bold text-slate-400">/ site / month</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>Annual Billing Equivalent (12 months):</span>
                  <strong className="text-emerald-300 font-mono">
                    +${draftPricingMetrics.extraSiteAnnualPriceFormatted}/yr per extra site
                  </strong>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={syncExistingTenantsOnSave}
                  onChange={(e) => setSyncExistingTenantsOnSave(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                />
                <span>
                  Also sync updated plan prices to existing tenant workspace records &amp; MRR calculations
                </span>
              </label>

              <button
                type="submit"
                className="px-5 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save &amp; Publish Pricing Everywhere</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== LANDING PAGE YOUTUBE VIDEO TABS MANAGER ==================== */}
      {showVideosPanel && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-sky-500/50 rounded-2xl p-5 sm:p-6 text-white shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white">
                    Landing Page Video Tabs &amp; YouTube Links
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">
                    Synced to Landing Page
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Manage the video tabs displayed above the Landing Page video showcase (e.g., <strong>Introduction</strong>, <strong>Work Flow</strong>) or click <strong>Add New Video</strong> to create new YouTube tabs instantly.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Add New Video Form */}
            <form
              onSubmit={handleAddLandingVideo}
              className="lg:col-span-5 bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3.5"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="text-xs font-extrabold text-sky-400 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>Add New Video Tab</span>
                </h3>
                <span className="text-[10px] font-mono text-slate-400">YouTube Link</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Tab Name *
                </label>
                <input
                  type="text"
                  required
                  value={newVideoTabName}
                  onChange={(e) => setNewVideoTabName(e.target.value)}
                  placeholder="e.g. Site Stock Return Guide"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-sky-400 rounded-lg text-xs font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  YouTube Video Link *
                </label>
                <input
                  type="text"
                  required
                  value={newVideoYoutubeUrl}
                  onChange={(e) => setNewVideoYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-sky-400 rounded-lg text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
                />
                {newVideoYoutubeUrl.trim() && (() => {
                  const preview = extractYouTubeVideoInfo(newVideoYoutubeUrl);
                  return preview ? (
                    <div className="mt-2 p-2 rounded-lg bg-slate-900 border border-emerald-500/40 flex items-center gap-2.5">
                      <img
                        src={preview.fallbackThumbnailUrl}
                        alt="YouTube preview"
                        className="w-16 h-10 rounded object-cover shrink-0 border border-slate-700"
                      />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-emerald-400">Valid YouTube Video Ready</div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">ID: {preview.videoId}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[11px] font-semibold text-amber-400">
                      Paste a full YouTube URL (youtube.com/watch?v=..., youtu.be/..., or Shorts link)
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Short Subtitle (Optional)
                </label>
                <input
                  type="text"
                  value={newVideoSubtitle}
                  onChange={(e) => setNewVideoSubtitle(e.target.value)}
                  placeholder="Brief description shown next to title on Landing Page"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-sky-400 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Video</span>
              </button>
            </form>

            {/* Existing Video Tabs List */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300 pb-1">
                <span className="font-bold">Active Landing Page Video Tabs ({landingVideos.length})</span>
                <span className="text-[11px] text-slate-400">Tab #1 opens by default on Landing Page</span>
              </div>

              {landingVideos.map((v, vIdx) => {
                const ytInfo = extractYouTubeVideoInfo(v.youtubeUrl);
                const isEditing = editingVideoId === v.id;

                return (
                  <div
                    key={v.id}
                    className={`rounded-xl border p-3.5 transition-all ${
                      isEditing
                        ? 'bg-slate-900 border-sky-400'
                        : 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 mb-1">Tab Name *</label>
                            <input
                              type="text"
                              value={editVideoTabName}
                              onChange={(e) => setEditVideoTabName(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-sky-400 rounded-lg text-xs font-bold text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 mb-1">Subtitle</label>
                            <input
                              type="text"
                              value={editVideoSubtitle}
                              onChange={(e) => setEditVideoSubtitle(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-sky-400 rounded-lg text-xs text-white focus:outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">YouTube Video Link</label>
                          <input
                            type="text"
                            value={editVideoYoutubeUrl}
                            onChange={(e) => setEditVideoYoutubeUrl(e.target.value)}
                            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                            className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-sky-400 rounded-lg text-xs font-mono text-white focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingVideoId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEditVideo(v.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save Tab</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {ytInfo ? (
                            <div className="relative w-20 h-12 rounded-lg overflow-hidden border border-slate-700 shrink-0 bg-slate-900">
                              <img
                                src={ytInfo.fallbackThumbnailUrl}
                                alt={v.tabName}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                <Play className="w-4 h-4 fill-white text-white" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-20 h-12 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 flex flex-col items-center justify-center text-amber-300 shrink-0">
                              <Video className="w-4 h-4" />
                              <span className="text-[9px] font-bold mt-0.5">No Link</span>
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[10px] font-mono font-bold text-sky-400">
                                Tab #{vIdx + 1}
                              </span>
                              <span className="text-xs font-extrabold text-white truncate">
                                {v.tabName}
                              </span>
                              {!ytInfo && (
                                <span className="text-[10px] font-bold text-amber-300">
                                  · Click Edit to paste YouTube link
                                </span>
                              )}
                            </div>
                            {v.subtitle && (
                              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                {v.subtitle}
                              </div>
                            )}
                            <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                              {v.youtubeUrl || 'No YouTube URL assigned yet'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={vIdx === 0}
                            onClick={() => handleMoveVideoTab(vIdx, -1)}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title="Move tab left / up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={vIdx === landingVideos.length - 1}
                            onClick={() => handleMoveVideoTab(vIdx, 1)}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title="Move tab right / down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditVideo(v)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            title="Edit Tab Name or YouTube Link"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          {landingVideos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLandingVideo(v)}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                              title="Remove Tab"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== WORKSPACE TUTORIAL VIDEOS MANAGER ==================== */}
      {showTutorialVideosPanel && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-emerald-500/50 rounded-2xl p-5 sm:p-6 text-white shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <Play className="w-5 h-5 fill-emerald-400 ml-0.5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white">
                    System Header Tutorial Videos Manager
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Synced to All Workspaces
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Add numbered tutorial videos (<strong>1, 2, 3...</strong>) with a name and video link. Every user can open and play them from the <strong>Tutorial Videos</strong> button in the header.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Add New Tutorial Video Form */}
            <form
              onSubmit={handleAddTutorialVideo}
              className="lg:col-span-5 bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3.5"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>Add Tutorial Video</span>
                </h3>
                <span className="text-[10px] font-mono text-slate-400">YouTube / Drive / MP4</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Video Name / Title *
                </label>
                <input
                  type="text"
                  required
                  value={newTutTitle}
                  onChange={(e) => setNewTutTitle(e.target.value)}
                  placeholder="e.g. How to Issue Stock to Field Teams"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs font-semibold text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Video Link (URL) *
                </label>
                <input
                  type="text"
                  required
                  value={newTutUrl}
                  onChange={(e) => setNewTutUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or Vimeo / Drive / MP4"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none"
                />
                {newTutUrl.trim() && (() => {
                  const preview = resolveTutorialVideoSource(newTutUrl);
                  return preview.kind !== 'invalid' ? (
                    <div className="mt-2 p-2 rounded-lg bg-slate-900 border border-emerald-500/40 flex items-center gap-2.5">
                      {preview.thumbnailUrl ? (
                        <img
                          src={preview.thumbnailUrl}
                          alt="Tutorial preview"
                          className="w-16 h-10 rounded object-cover shrink-0 border border-slate-700"
                        />
                      ) : (
                        <div className="w-12 h-10 rounded bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                          <Play className="w-4 h-4 fill-emerald-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-emerald-400">
                          {preview.provider} Video Ready
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {preview.directUrl}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[11px] font-semibold text-amber-400">
                      Paste a valid YouTube, Vimeo, Google Drive, or MP4 video URL
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Short Description (Optional)
                </label>
                <input
                  type="text"
                  value={newTutSubtitle}
                  onChange={(e) => setNewTutSubtitle(e.target.value)}
                  placeholder="Brief description shown under the video title"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Add Tutorial Video</span>
              </button>
            </form>

            {/* Existing Tutorial Videos Numbered List (1, 2, 3...) */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300 pb-1">
                <span className="font-bold">
                  Published Tutorial Videos ({tutorialVideos.length})
                </span>
                <span className="text-[11px] text-slate-400">
                  Shown as 1, 2, 3... inside Tutorial Videos window
                </span>
              </div>

              {tutorialVideos.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-700 bg-slate-950/70 text-center space-y-1.5">
                  <Play className="w-6 h-6 text-slate-500 mx-auto" />
                  <div className="text-xs font-bold text-slate-300">
                    No Tutorial Videos Added Yet
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Use the form on the left to add video names and links for your users.
                  </p>
                </div>
              ) : (
                tutorialVideos.map((vid, vIdx) => {
                  const srcInfo = resolveTutorialVideoSource(vid.videoUrl);
                  const isEditing = editingTutId === vid.id;

                  return (
                    <div
                      key={vid.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        isEditing
                          ? 'bg-slate-900 border-emerald-400'
                          : 'bg-slate-950/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1">
                                Video Name *
                              </label>
                              <input
                                type="text"
                                value={editTutTitle}
                                onChange={(e) => setEditTutTitle(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs font-bold text-white focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1">
                                Short Description
                              </label>
                              <input
                                type="text"
                                value={editTutSubtitle}
                                onChange={(e) => setEditTutSubtitle(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs text-white focus:outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 mb-1">
                              Video Link (URL) *
                            </label>
                            <input
                              type="text"
                              value={editTutUrl}
                              onChange={(e) => setEditTutUrl(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 focus:border-emerald-400 rounded-lg text-xs font-mono text-white focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingTutId(null)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditTutorialVideo(vid.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Save Video</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-xs flex items-center justify-center shrink-0 tabular-nums">
                              {vIdx + 1}
                            </div>

                            {srcInfo.thumbnailUrl ? (
                              <div className="relative w-16 h-11 rounded-lg overflow-hidden border border-slate-700 shrink-0 bg-slate-900">
                                <img
                                  src={srcInfo.thumbnailUrl}
                                  alt={vid.title}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                  <Play className="w-3.5 h-3.5 fill-white text-white" />
                                </div>
                              </div>
                            ) : (
                              <div className="w-14 h-11 rounded-lg border border-slate-700 bg-slate-900 flex flex-col items-center justify-center text-emerald-400 shrink-0">
                                <Play className="w-4 h-4 fill-emerald-400" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-extrabold text-white truncate">
                                  {vid.title}
                                </span>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                                  {srcInfo.provider}
                                </span>
                              </div>
                              {vid.subtitle && (
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {vid.subtitle}
                                </div>
                              )}
                              <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                                {vid.videoUrl}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={vIdx === 0}
                              onClick={() => handleMoveTutorialVideo(vIdx, -1)}
                              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              title="Move up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={vIdx === tutorialVideos.length - 1}
                              onClick={() => handleMoveTutorialVideo(vIdx, 1)}
                              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              title="Move down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditTutorialVideo(vid)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Edit Video Name or Link"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTutorialVideo(vid)}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-400 cursor-pointer"
                              title="Delete Tutorial Video"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== LANDING PAGE TESTIMONIALS & TENANT REVIEW QUEUE ==================== */}
      <MasterTestimonialsModerationPanel
        isOpen={showTestimonialsPanel}
        onCountsChange={handleTestimonialCountsChange}
        onSyncMirror={handleSyncTestimonialsMirror}
        onNotify={showNotification}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Workspaces */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
            <span>Total Workspaces</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-black text-slate-900">{totalTenants}</div>
          <p className="text-[11px] text-slate-500 mt-1">Registered tenant companies</p>
        </div>

        {/* Active Pro Members */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
            <span>Paid Pro Clients</span>
            <Zap className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-600">{activePaidTenants.length}</div>
          <p className="text-[11px] text-emerald-700 font-semibold mt-1">
            {activeMonthlyTenants.length} Monthly (${pricingMetrics.monthlyPriceFormatted}) · {activeAnnualTenants.length} Annual (${pricingMetrics.annualPriceClean})
          </p>
        </div>

        {/* Active Free Trials */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold mb-2">
            <span>Active {pricingMetrics.trialDays}-Day Trials</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-black text-amber-600">{activeTrialTenants.length}</div>
          <p className="text-[11px] text-amber-700 font-semibold mt-1">Testing platform features</p>
        </div>

        {/* Estimated MRR & ARR */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-2">
            <span>Monthly Revenue (MRR)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-emerald-400">${mrr.toFixed(2)}</div>
          <p className="text-[11px] text-slate-400 mt-1">
            ARR: <strong className="text-white">${arr.toFixed(0)}/yr</strong> · Cashflow Optimized
          </p>
        </div>
      </div>

      {/* PENDING BANK PAYMENT SLIPS APPROVAL QUEUE */}
      {pendingBankSlipsTenants.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-50/80 to-amber-100/50 border-2 border-amber-400 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                  <span>Pending Bank Deposit Slip Verification Queue</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white animate-pulse">
                    {pendingBankSlipsTenants.length} Action Required
                  </span>
                </h3>
                <p className="text-xs text-slate-600">
                  Tenants have deposited funds via Lankapay / Bank Transfer and uploaded slip references. Verify slip details to activate Pro subscriptions.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingBankSlipsTenants.map((t) => {
              const p = t.subscription.pendingBankPayment!;
              const isAnnual = p.planRequested === 'pro_annual' || p.billingCycle === 'annual';

              return (
                <div key={t.id} className="bg-white border border-amber-200 rounded-xl p-4 shadow-2xs space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-extrabold text-slate-900 text-sm">{t.companyName}</div>
                      <div className="text-xs text-slate-500">{t.contactEmail}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      {isAnnual
                        ? `Annual Pro ($${pricingMetrics.annualPriceFormatted}/yr)`
                        : `Monthly Pro ($${pricingMetrics.monthlyPriceFormatted}/mo)`}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Bank Name:</span>
                      <strong className="text-slate-800">{p.bankName || 'Commercial Bank / Sampath Bank'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Paid Amount &amp; Currency:</span>
                      <strong className="text-emerald-700 font-mono">
                        {p.currency && typeof p.paidAmount === 'number'
                          ? `${formatConvertedCurrency(p.paidAmount, normalizePaymentCurrency(p.currency), true)} ($${Number(p.amount || 0).toFixed(2)} USD)`
                          : `$${Number(p.amount || 0).toFixed(2)} USD`}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Deposit Slip Reference:</span>
                      <strong className="text-slate-900 font-mono bg-amber-100 px-1.5 py-0.5 rounded">{p.referenceNo}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Receipt Image / File:</span>
                      <strong className="text-indigo-700 font-semibold">{p.slipFileName || p.slipName || 'Deposit_Receipt.png'}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Branch Slots Requested:</span>
                      <strong className="text-emerald-700 font-semibold">
                        {pricingMetrics.includedSiteBranches} Included
                        {p.extraSiteSlotsRequested ? ` + ${p.extraSiteSlotsRequested} Extra Site(s)` : ''}
                      </strong>
                    </div>
                    {p.paymentType === 'extra_site_addon' && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Billing Type:</span>
                        <strong className="text-indigo-700 font-semibold">
                          Prorated Add-On (+{p.addedExtraSiteSlots || 1} Site · {p.proratedDays}/{p.totalPeriodDays} days)
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-500">Submitted At:</span>
                      <span className="text-slate-600 font-medium">{formatDateTime(p.submittedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApproveBankSlip(t)}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {p.paymentType === 'extra_site_addon'
                          ? `Approve & Unlock +${p.addedExtraSiteSlots || 1} Branch`
                          : 'Approve & Activate Pro'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectBankSlip(t)}
                      className="px-3 py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-300 rounded-lg text-xs font-semibold transition cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* REVENUE & TENANT DISTRIBUTION CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Plan Revenue Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <span>Revenue Distribution &amp; Plan Composition</span>
            </h3>
            <span className="text-xs text-slate-500 font-mono">Monthly Total: ${mrr.toFixed(2)}</span>
          </div>

          <div className="space-y-3">
            {/* Pro Monthly Bar */}
            <div>
              <div className="flex justify-between text-xs mb-1 font-semibold">
                <span className="text-slate-700 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                  Pro Monthly (${pricingMetrics.monthlyPriceFormatted}/mo)
                </span>
                <span className="text-slate-900 font-bold">
                  {activeMonthlyTenants.length} clients (${(activeMonthlyTenants.length * pricingMetrics.monthlyPrice).toFixed(2)}/mo)
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-2.5 rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      totalTenants > 0 ? (activeMonthlyTenants.length / totalTenants) * 100 : 0
                    }%`,
                  }}
                ></div>
              </div>
            </div>

            {/* Pro Annual Bar */}
            <div>
              <div className="flex justify-between text-xs mb-1 font-semibold">
                <span className="text-slate-700 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span>
                  Pro Annual (${pricingMetrics.annualPriceFormatted}/yr)
                </span>
                <span className="text-slate-900 font-bold">
                  {activeAnnualTenants.length} clients (${(activeAnnualTenants.length * pricingMetrics.annualMonthlyEquivalent).toFixed(2)}/mo equiv)
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-amber-500 h-2.5 rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      totalTenants > 0 ? (activeAnnualTenants.length / totalTenants) * 100 : 0
                    }%`,
                  }}
                ></div>
              </div>
            </div>

            {/* Free Trial Bar */}
            <div>
              <div className="flex justify-between text-xs mb-1 font-semibold">
                <span className="text-slate-700 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block"></span>
                  Active {pricingMetrics.trialDays}-Day Free Trial
                </span>
                <span className="text-slate-900 font-bold">{activeTrialTenants.length} clients</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-blue-500 h-2.5 rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      totalTenants > 0 ? (activeTrialTenants.length / totalTenants) * 100 : 0
                    }%`,
                  }}
                ></div>
              </div>
            </div>

            {/* Expired / Canceled Bar */}
            <div>
              <div className="flex justify-between text-xs mb-1 font-semibold">
                <span className="text-slate-700 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block"></span>
                  Expired Trials / Suspended
                </span>
                <span className="text-slate-900 font-bold">{expiredTenants.length} clients</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-rose-400 h-2.5 rounded-full transition-all duration-500"
                  style={{
                    width: `${
                      totalTenants > 0 ? (expiredTenants.length / totalTenants) * 100 : 0
                    }%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Subscription Quick Summary Box */}
        <div className="lg:col-span-5 bg-slate-900 text-white border border-slate-800 rounded-2xl p-5 shadow-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                SaaS Revenue Metrics
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Monthly Recurring Revenue (MRR):</span>
                <span className="text-lg font-black text-emerald-400">${mrr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Annual Run Rate (ARR):</span>
                <span className="text-lg font-black text-white">${arr.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Paid Conversion Rate:</span>
                <span className="text-sm font-bold text-amber-400">
                  {totalTenants > 0
                    ? ((activePaidTenants.length / totalTenants) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-400">Bank Transfer Payment Slips:</span>
                <span className="text-sm font-bold text-teal-300">
                  {pendingBankSlipsTenants.length} pending
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Platform Developer Engine</span>
            <strong className="text-emerald-400 font-mono">Apex Developer v3.5</strong>
          </div>
        </div>
      </div>

      {/* Tenants Management Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users2 className="w-4 h-4 text-teal-600" />
              <span>Client Workspaces Directory</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage subscriptions, grant free trial extensions, and switch workspaces.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search company or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {/* Status Filter */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs bg-white font-semibold focus:outline-none"
            >
              <option value="all">All Workspaces ({tenants.length})</option>
              <option value="active">Pro Active ({activePaidTenants.length})</option>
              <option value="trialing">Testing Free Trial ({activeTrialTenants.length})</option>
              <option value="expired">Trial Expired ({expiredTenants.length})</option>
            </select>

            {/* Manual Cloud Sync Button */}
            <button
              type="button"
              disabled={isSyncingTenants}
              onClick={async () => {
                setIsSyncingTenants(true);
                try {
                  const res = await refreshTenantsFromCloud(true);
                  if (res.cloudConnected) {
                    showNotification(`Synced ${res.count} workspace(s) from Cloud Database.`);
                  } else {
                    showNotification(
                      'Cloud database credentials are not active on this preview server — showing local workspaces only.'
                    );
                  }
                } finally {
                  setIsSyncingTenants(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 transition cursor-pointer disabled:opacity-50"
              title="Refresh registered client workspaces from Firebase Cloud"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-teal-600 ${isSyncingTenants ? 'animate-spin' : ''}`} />
              <span>{isSyncingTenants ? 'Syncing...' : 'Sync Cloud'}</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <th className="p-3">Company / Workspace</th>
                <th className="p-3">Admin Email & Phone</th>
                <th className="p-3">Plan Status</th>
                <th className="p-3">Registered Date</th>
                <th className="p-3">Trial Expiry / Billing</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 text-xs">
                    No matching client workspaces found.
                  </td>
                </tr>
              ) : (
                tenantsPagination.paginatedItems.map((tenant) => {
                  const isCurrent = tenant.id === currentTenant.id;
                  const subSummary = getSubscriptionStatusSummary(tenant.subscription);
                  const resolvedIndustry = resolveTenantIndustry(tenant);

                  return (
                    <tr
                      key={tenant.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isCurrent ? 'bg-emerald-50/40' : ''
                      }`}
                    >
                      {/* Company Name */}
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-slate-900 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                            {tenant.companyName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                              <span>{tenant.companyName}</span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-md border font-bold ${getIndustryBadgeClasses(
                                  resolvedIndustry.industryType
                                )}`}
                                title={
                                  resolvedIndustry.isLegacyInferred
                                    ? `Auto-detected industry (${resolvedIndustry.industryLabel}) — click Edit to change`
                                    : `Selected industry: ${resolvedIndustry.industryLabel}`
                                }
                              >
                                {resolvedIndustry.industryLabel}
                              </span>
                              {isCurrent && (
                                <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-bold">
                                  Current Workspace
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                🔗 {window.location.origin}/?workspace={tenant.slug}
                              </span>
                              <button
                                onClick={() => {
                                  const link = `${window.location.origin}/?workspace=${tenant.slug}`;
                                  void copyTextToClipboard(link);
                                  showNotification(`Copied workspace login link for ${tenant.companyName}!`);
                                }}
                                className="text-[10px] bg-slate-900 hover:bg-slate-800 text-emerald-400 font-bold px-2 py-0.5 rounded transition cursor-pointer"
                                title="Copy direct login link for this tenant"
                              >
                                Copy Link
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Admin Email */}
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{tenant.contactEmail}</div>
                        <div className="text-[10px] text-slate-500">
                          {tenant.contactPhone || 'No phone recorded'}
                        </div>
                      </td>

                      {/* Plan Status */}
                      <td className="p-3">
                        {subSummary.isCanceled ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300 inline-flex items-center gap-1">
                            <Ban className="w-3 h-3 text-slate-500" />
                            <span>Suspended</span>
                          </span>
                        ) : subSummary.isExpired ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 inline-flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 text-rose-600" />
                            <span>{subSummary.planLabel} Expired</span>
                          </span>
                        ) : tenant.subscription.plan === 'pro_annual' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1 shadow-2xs">
                            <Crown className="w-3 h-3 text-amber-600" />
                            <span>
                              Pro Annual (${pricingMetrics.annualPriceClean}/yr
                              {tenant.subscription.extraSiteSlots ? ` · +${tenant.subscription.extraSiteSlots} Sites` : ''} · {subSummary.shortDaysLabel})
                            </span>
                          </span>
                        ) : tenant.subscription.status === 'active' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1">
                            <Zap className="w-3 h-3 text-emerald-600" />
                            <span>
                              Pro Monthly (${pricingMetrics.monthlyPriceFormatted}/mo
                              {tenant.subscription.extraSiteSlots ? ` · +${tenant.subscription.extraSiteSlots} Sites` : ''} · {subSummary.shortDaysLabel})
                            </span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>
                              {pricingMetrics.trialDays}-Day Trial
                              {tenant.subscription.extraSiteSlots ? ` · +${tenant.subscription.extraSiteSlots} Sites` : ''} ({subSummary.longDaysLabel})
                            </span>
                          </span>
                        )}
                      </td>

                      {/* Registration Date */}
                      <td className="p-3 text-slate-600 text-[11px]">
                        {formatDateTime(tenant.createdAt)}
                      </td>

                      {/* Expiry Date */}
                      <td className="p-3 text-slate-600 text-[11px]">
                        {subSummary.expiryDateIso ? formatDateTime(subSummary.expiryDateIso) : '—'}
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {/* Locked Package Edit Button */}
                          <button
                            type="button"
                            onClick={() => setEditingPackageTenant(tenant)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                              tenant.subscription.queuedSubscription
                                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border border-amber-400 animate-pulse'
                                : 'bg-slate-900 hover:bg-slate-800 text-amber-300 border border-slate-700'
                            }`}
                            title="Package locked to prevent accidental single-click changes. Click to edit or schedule package."
                          >
                            <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>
                              {tenant.subscription.queuedSubscription ? '✨ Queued (Edit)' : 'Edit Package'}
                            </span>
                          </button>

                          {/* Edit Workspace Details (Name, Admin Email, Phone, Currency) */}
                          <button
                            type="button"
                            onClick={() => setEditingWorkspaceTenant(tenant)}
                            className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Edit workspace profile, contact email, phone, currency and slug"
                          >
                            <Edit3 className="w-3 h-3 text-teal-600" />
                            <span>Edit Details</span>
                          </button>

                          {/* Copy Workspace Direct Login Link */}
                          <button
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}${window.location.pathname}?workspace=${tenant.slug}`;
                              void copyTextToClipboard(url);
                              showNotification(`Copied direct staff login link for "${tenant.companyName}"!`);
                            }}
                            className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Copy direct workspace login link for staff members"
                          >
                            <Link2 className="w-3 h-3 text-indigo-600" />
                            <span>Login Link</span>
                          </button>

                          {/* Inspect Client Workspace Modal */}
                          <button
                            onClick={() => setInspectingTenant(tenant)}
                            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                            title="Inspect workspace items, sites, users, and transactions"
                          >
                            <Eye className="w-3 h-3 text-emerald-400" />
                            <span>Inspect</span>
                          </button>

                          {/* Delete Tenant */}
                          {tenant.id !== 'tenant-apex-main' && (
                            <button
                              onClick={() => setConfirmDeleteTenant(tenant)}
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                              title="Delete workspace permanently"
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePaginationBar
          currentPage={tenantsPagination.currentPage}
          totalPages={tenantsPagination.totalPages}
          totalItems={tenantsPagination.totalItems}
          startIndex={tenantsPagination.startIndex}
          endIndex={tenantsPagination.endIndex}
          pageSize={tenantsPagination.pageSize}
          onPageChange={tenantsPagination.setCurrentPage}
          onPageSizeChange={tenantsPagination.setPageSize}
          itemLabel="workspaces"
        />
      </div>

      {/* Tenant Workspace Inspector Modal (Isolated from Gateway) */}
      <TenantWorkspaceInspectorModal
        tenant={inspectingTenant}
        isOpen={!!inspectingTenant}
        onClose={() => setInspectingTenant(null)}
        onExtendTrial={handleExtendTrial}
        onActivateProMonthly={handleActivatePro}
        onActivateProAnnual={handleActivateAnnual}
        onToggleActive={handleToggleActive}
      />

      {/* Delete Tenant Confirmation Modal */}
      {confirmDeleteTenant && (
        <ConfirmModal
          isOpen={!!confirmDeleteTenant}
          title={`Delete Workspace: ${confirmDeleteTenant.companyName}?`}
          message={`Are you sure you want to permanently delete the workspace "${confirmDeleteTenant.companyName}" (app/${confirmDeleteTenant.slug}) and all its associated items, teams, and stock records? This action cannot be undone.`}
          confirmLabel="Permanently Delete Workspace"
          isDestructive={true}
          onConfirm={() => {
            const deletedId = confirmDeleteTenant.id;
            const name = confirmDeleteTenant.companyName;
            deleteTenant(deletedId);
            if (inspectingTenant?.id === deletedId) setInspectingTenant(null);
            if (editingPackageTenant?.id === deletedId) setEditingPackageTenant(null);
            if (editingWorkspaceTenant?.id === deletedId) setEditingWorkspaceTenant(null);
            setConfirmDeleteTenant(null);
            showNotification(`Workspace "${name}" was permanently deleted.`);
          }}
          onClose={() => setConfirmDeleteTenant(null)}
        />
      )}

      {/* Configure Bank & QR Payment Modal */}
      {showBankSetupModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden relative my-auto">
            <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-base text-white">
                  Configure Master Owner Bank & QR Payment Details
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseBankSetupModal}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBankSettings} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Bank Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Commercial Bank PLC / Sampath Bank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Account Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Developer (Pvt) Ltd"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Account Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 1000 4829 5012"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Branch / SWIFT Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mulleriyawa / CCBLLKLX"
                    value={bankBranchSwift}
                    onChange={(e) => setBankBranchSwift(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-800">
                    USD to LKR Exchange Rate (Rs. per $1.00 USD) *
                  </label>
                  <button
                    type="button"
                    onClick={fetchLiveRate}
                    disabled={isFetchingRate}
                    className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200"
                  >
                    <RefreshCw className={`w-3 h-3 ${isFetchingRate ? 'animate-spin' : ''}`} />
                    <span>Auto-Fetch Live Rate</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">$1 USD = Rs.</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="332.64"
                    value={usdToLkrRate}
                    onChange={(e) =>
                      setUsdToLkrRate(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Live market rate: <strong className="text-slate-800">Rs. {Number(usdToLkrRate || 0).toFixed(2)}</strong>. Pro Monthly (${pricingMetrics.monthlyPriceFormatted}) ≈ <strong>Rs. {Math.round(pricingMetrics.monthlyPrice * (Number(usdToLkrRate) || 300)).toLocaleString()}</strong> | Pro Annual (${pricingMetrics.annualPriceFormatted}) ≈ <strong>Rs. {Math.round(pricingMetrics.annualPrice * (Number(usdToLkrRate) || 300)).toLocaleString()}</strong>
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2">
                  {SUPPORTED_SUBSCRIPTION_CURRENCIES.map((cur) => {
                    const effectiveRates: FxRatesMap = { ...liveFxRates, LKR: Number(usdToLkrRate) || liveFxRates.LKR };
                    const annualAmt = convertUsdToCurrency(pricingMetrics.annualPrice, cur.code, effectiveRates);
                    return (
                      <div key={cur.code} className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-mono tabular-nums">
                        <div className="font-black text-slate-800">{cur.code}</div>
                        <div className="text-emerald-700 font-bold">
                          {formatConvertedCurrency(annualAmt, cur.code)}/yr
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Upload QR Image */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-800">
                    Upload Bank QR Image (LANKAPAY / Custom QR)
                  </label>
                  {bankQrImage && (
                    <button
                      type="button"
                      onClick={() => {
                        if (unsavedQrUrlsRef.current.has(bankQrImage)) {
                          unsavedQrUrlsRef.current.delete(bankQrImage);
                          void deleteImageAssetFromR2(bankQrImage, 'master');
                        }
                        setBankQrImage('');
                      }}
                      className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer"
                    >
                      Clear QR Image
                    </button>
                  )}
                </div>

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrFileChange}
                  disabled={isUploadingQr}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-900 file:text-white hover:file:bg-slate-800 disabled:opacity-60 cursor-pointer"
                />
                {isUploadingQr && (
                  <p className="text-[11px] font-semibold text-indigo-700">
                    Optimizing QR &amp; uploading to Cloud R2...
                  </p>
                )}

                {bankQrImage && (
                  <div className="mt-2 text-center p-2 bg-white rounded-lg border border-slate-200">
                    <img src={bankQrImage} alt="QR Preview" className="w-28 h-28 object-contain mx-auto" />
                    <span className="text-[10px] text-emerald-700 font-bold mt-1 block">Custom Bank QR Loaded ✓</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleCloseBankSetupModal}
                  disabled={isUploadingQr}
                  className="px-4 py-2 border border-slate-300 rounded-xl font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploadingQr}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isUploadingQr ? 'Uploading QR...' : 'Save Bank & QR Details'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tenant Package Lock & Edit Modal */}
      <TenantPackageEditModal
        tenant={editingPackageTenant}
        isOpen={!!editingPackageTenant}
        onClose={() => setEditingPackageTenant(null)}
        onSaveSubscription={handleSaveSubscription}
        onClearQueuedSubscription={handleClearQueuedSubscription}
      />

      {/* Tenant Workspace Details Edit Modal */}
      <TenantWorkspaceEditModal
        tenant={editingWorkspaceTenant}
        isOpen={!!editingWorkspaceTenant}
        onClose={() => setEditingWorkspaceTenant(null)}
        onSave={(tenantId, updates) => {
          updateTenantDetails(tenantId, updates);
          showNotification('Workspace profile details & admin email updated successfully!');
        }}
      />
    </div>
  );
};
